import { runArena } from '../engine/arena'
import { runRunnerProgram } from '../shared/runner'
import { runSurvivalReference } from '../shared/survival'
import { getFlightProgress, runFlightReference } from '../shared/flight'
import { runVaultReference } from '../shared/pinRescue'
import { runTowerProgram, towerOrderIssues } from '../engine/towerDefense'
import { ProgramError } from '../engine/python'
import { runFerryRace } from '../engine/ferryRace'
import { runMirrorRace } from '../engine/mirrorRace'
import { runProgram } from '../engine/run'
import { cardsToPython } from '../shared/cards'
import { createEnhancedState, enhancedActions, isEnhancedSolved, stepEnhanced } from '../shared/enhancedWarehouse'
import { solveEnhancedWarehouse } from '../shared/enhancedWarehouseSolver'
import { resolveCourseHelpers } from '../shared/courseHelpers'
import type { Issue, Level, RunIssue } from '../shared/types'

export type ReferenceSummary = { path: string; passedCases?: number; totalCases?: number }
type ReferenceResult = {
  won: boolean; passedCases: number; totalCases: number; issue?: RunIssue
  failure?: { turn: number; issue?: RunIssue }
}

export function recordReference(summary: ReferenceSummary, result: ReferenceResult, field: string): Issue[] {
  summary.passedCases = result.passedCases
  summary.totalCases = result.totalCases
  if (result.won) return []
  const issue = result.issue
  const cause = result.failure?.issue ?? issue
  const map = result.passedCases + 1
  return [{
    path: summary.path + field,
    code: issue?.code ?? 'solution',
    message: 'The reference cleared ' + result.passedCases + ' of ' + result.totalCases + ' cases.'
      + (result.failure ? ' It stopped on map ' + map + ', turn ' + result.failure.turn + '.' : ''),
    messageZh: '参考方案通过了 ' + result.passedCases + '/' + result.totalCases + ' 组测试。'
      + (result.failure ? '在地图 ' + map + ' 的第 ' + result.failure.turn + ' 回合停下了。' : ''),
    ...(cause && { cause }),
  }]
}

export function checkGameReference(
  level: Extract<Level, { kind: 'grid' | 'arena' | 'runner' | 'tower-defense' | 'survival' | 'flight' | 'pin-rescue' }>, summary: ReferenceSummary, catalog: Level[],
): Issue[] {
  const { path } = summary
  switch (level.kind) {
    case 'pin-rescue': {
      const vault = runVaultReference(level.pinRescue)
      summary.totalCases = 1
      summary.passedCases = Number(vault.status === 'won')
      return summary.passedCases ? [] : [{ path: path + '/pinRescue/solution', code: 'pin-rescue-reference',
        message: 'The reference pin sequence must cool all lava and deliver the gold before time runs out.' }]
    }
    case 'flight': {
      const result = runFlightReference(level.flight)
      summary.totalCases = 1
      summary.passedCases = result.status === 'won' ? 1 : 0
      if (result.status === 'won') return []
      const progress = getFlightProgress(result) + '/' + level.flight.goal.count
      const seconds = Math.floor(result.elapsed)
      return [{ path: path + '/flight', code: 'flight-reference',
        message: `The reference pilot ran out of ${result.reason === 'hull' ? 'hull' : 'time'} at ${seconds}s with mission progress ${progress}.`,
        messageZh: `参考驾驶在第 ${seconds} 秒${result.reason === 'hull' ? '耗尽耐久' : '超时'}，任务进度为 ${progress}。` }]
    }
    case 'survival': {
      const difficulties = [['easy', '简单'], ['medium', '中等'], ['hard', '困难']] as const
      const errors: Issue[] = []
      for (const [difficulty, label] of difficulties) {
        const result = runSurvivalReference(level.survival, difficulty)
        if (result.status !== 'won' || result.elapsed !== level.survival.durationSeconds || result.completedTasks < level.survival.requiredTasks) {
          errors.push({ path: path + '/survival', code: 'survival-reference',
            message: `The ${difficulty} patrol ended at ${result.elapsed}s with ${result.completedTasks}/${level.survival.requiredTasks} contracts.`,
            messageZh: `${label}难度的巡防在第 ${result.elapsed} 秒结束，完成了 ${result.completedTasks}/${level.survival.requiredTasks} 份工单。` })
        }
      }
      summary.totalCases = difficulties.length
      summary.passedCases = difficulties.length - errors.length
      return errors
    }
    case 'tower-defense': {
      summary.totalCases = 1
      summary.passedCases = 0
      try {
        const state = runTowerProgram(level.defense, level.solutionCode)
        if (state.rejected) {
          const [zh, en] = towerOrderIssues[state.rejected]
          return [{ path: path + '/solutionCode', code: 'tower-reference',
            message: 'Turn ' + state.turn + ' · ' + en, messageZh: '第 ' + state.turn + ' 回合 · ' + zh }]
        }
        if (state.status === 'won') {
          summary.passedCases = 1
          return []
        }
        const wave = state.failedWave ?? state.wave
        return [{ path: path + '/solutionCode', code: 'tower-reference',
          message: 'Wave ' + wave + ' reached the core on turn ' + state.turn + '.',
          messageZh: '第 ' + wave + ' 波机器人在第 ' + state.turn + ' 回合突破了核心。' }]
      } catch (error) {
        if (!(error instanceof ProgramError)) throw error
        return [{ path: path + '/solutionCode', code: error.issue.code, message: 'The defense program stopped.',
          messageZh: '塔防程序停下来了。', cause: error.issue }]
      }
    }
    case 'runner': {
      summary.totalCases = level.tracks.length
      const errors: Issue[] = []
      for (const track of level.tracks) {
        try {
          const { state, frames } = runRunnerProgram(track, level.solutionCode)
          if (state.status === 'finished' && state.hits === 0) continue
          const hit = frames.find(frame => frame.collision)
          const tick = hit?.after.tick ?? state.tick
          const obstacle = hit?.collision
          const zh = obstacle === 'gap' ? '掉进了断桥' : obstacle === 'beam' ? '撞到了横梁' : obstacle === 'crate' ? '撞到了矮箱' : '未能顺利完成赛道'
          const en = obstacle === 'gap' ? 'fell into a gap' : obstacle === 'beam' ? 'hit a beam' : obstacle === 'crate' ? 'hit a crate' : 'did not clear the track'
          const line = hit?.decision.line
          errors.push({ path: path + '/solutionCode', code: 'runner-reference',
            message: track.label.en + ' (' + track.id + ') · Sprout ' + en + ' on tick ' + tick + '.' + (line ? ' Check line ' + line + '.' : ''),
            messageZh: track.label.zh + '（' + track.id + '）· 芽芽在第 ' + tick + ' 拍' + zh + '。' + (line ? '看看程序第 ' + line + ' 行。' : '') })
        } catch (error) {
          if (!(error instanceof ProgramError)) throw error
          errors.push({ path: path + '/solutionCode', code: error.issue.code, cause: error.issue,
            message: 'The program stopped on ' + track.label.en + ' (' + track.id + ').',
            messageZh: '程序在' + track.label.zh + '（' + track.id + '）停下来了。' })
        }
      }
      summary.passedCases = level.tracks.length - errors.length
      return errors
    }
    case 'grid':
    case 'arena': {
      const course = resolveCourseHelpers(level, catalog)
      const missing = (level.helpers ?? []).flatMap((name, index) => typeof course[name] !== 'string'
        ? [{ path: path + '/helpers/' + index, code: 'missing-helper', message: 'Could not find a unique course exercise defining ' + name + '.',
          messageZh: '课程里找不到唯一提供 ' + name + ' 的函数练习。' }]
        : [])
      if (missing.length) return missing
      if (level.kind === 'grid') {
        const enhanced = level.warehouse?.enhanced
        if (enhanced) {
          let state = createEnhancedState(enhanced.design)
          const route = enhanced.solution ?? solveEnhancedWarehouse(state).actions
          let valid = true
          for (const letter of route) {
            const action = enhancedActions.find(candidate => candidate === letter)
            if (!action || isEnhancedSolved(state)) { valid = false; break }
            const step = stepEnhanced(state, action)
            if (!step.ok || step.state.fallen) { valid = false; break }
            state = step.state
          }
          const won = valid && isEnhancedSolved(state) && state.steps <= (level.turnLimit ?? Infinity)
          if (!won || !level.solutionCards.length) {
            return recordReference(summary, { won, passedCases: Number(won), totalCases: 1 }, '/warehouse/enhanced/solution')
          }
        }
        const source = cardsToPython(level.cards, level.solutionCards)
        if (level.laserTrial?.kind === 'race') {
          const { won } = runMirrorRace(level, level.laserTrial.solutionMirrors, source)
          return recordReference(summary, { won, passedCases: Number(won), totalCases: 1 }, '/solutionCards')
        }
        if (level.ferry?.kind === 'race') {
          const { won } = runFerryRace(level, level.ferry.solutionLayout, source)
          return recordReference(summary, { won, passedCases: Number(won), totalCases: 1 }, '/solutionCards')
        }
        return recordReference(summary, runProgram(level, source, undefined, course), '/solutionCards')
      }
      return recordReference(summary, runArena(level, level.solutionCode, undefined, course), '/solutionCode')
    }
  }
}
