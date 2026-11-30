import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { scanLevels } from '../src/server/catalog'
import type { RunnerLevel } from '../src/shared/types'
import { validateLevel } from '../src/shared/validate'
import { replayRunner, runnerActions, runnerTrackKey, runRunnerProgram } from '../src/shared/runner'

function readCourse(filename: string): RunnerLevel {
  return JSON.parse(readFileSync(new URL('../levels/' + filename + '.json', import.meta.url), 'utf8'))
}

test('the runner catalog offers over 120 distinct challenges with advanced and expert courses in both styles', async () => {
  const { entries } = await scanLevels()
  const runners = entries.map(entry => entry.level).filter((level): level is RunnerLevel => level.kind === 'runner')
  assert.ok(runners.length > 120)
  const geometry = new Set<string>()
  for (const style of ['horizontal', 'vertical']) {
    const group = runners.filter(level => level.tracks.some(track => (track.orientation ?? 'horizontal') === style))
    assert.ok(group.some(level => level.difficulty === 'intermediate'))
    const experts = group.filter(level => level.difficulty === 'expert')
    assert.ok(group.filter(level => level.difficulty === 'advanced').length >= 12, style + ' advanced courses')
    assert.ok(experts.length >= 12, style + ' expert courses')

    // Courses with different scenery or extra running time can still ask for the same moves.
    const maneuvers = new Set<string>()
    for (const level of experts) {
      const track = level.tracks.find(track => (track.orientation ?? 'horizontal') === style)!
      const lap = runRunnerProgram(track, level.solutionCode)
      assert.equal(lap.state.status, 'finished', level.id)
      assert.equal(lap.state.hits, 0, level.id)
      maneuvers.add(runnerActions(lap.frames).map(move => move.action).join(','))
    }
    assert.ok(maneuvers.size >= 8, style + ' expert maneuver sequences')
  }
  for (const level of runners) {
    for (const track of level.tracks) {
      // A translated or uniformly stretched layout still has the same obstacle pattern.
      const first = Math.min(...track.obstacles.map(item => item.x))
      const span = Math.max(...track.obstacles.map(item => item.x + item.width)) - first
      const pattern = track.obstacles.map(o => [(o.x - first) / span, o.width / span, o.kind, 'lane' in o ? o.lane : 'side'].join(':')).sort()
      const key = JSON.stringify(pattern)
      assert.ok(!geometry.has(key), level.id + '/' + track.id)
      geometry.add(key)
      assert.equal(runnerTrackKey(track), runnerTrackKey({ ...track, setting: 'alpine' }))
    }
  }
})

test('runner imports reject duplicate layout IDs and objects beyond the finish', () => {
  const level = readCourse('7903-runner-skybridge-relay')
  assert.deepEqual(validateLevel(level).issues, [])
  const [outer, inner] = level.tracks
  inner.id = outer.id
  outer.obstacles[0].x = outer.length - 1
  inner.cells[0].x = inner.length
  const paths = validateLevel(level).issues.map(issue => issue.path)
  assert.ok(paths.includes('/tracks/1/id'))
  assert.ok(paths.includes('/tracks/0/obstacles/0'))
  assert.ok(paths.includes('/tracks/1/cells/0'))
})

test('both skybridge layouts offer a safe low route and a jump for the extra cell before a beam', () => {
  const level = readCourse('7903-runner-skybridge-relay')
  const bonusJumps = [{ tick: 153, cell: 2 }, { tick: 105, cell: 2 }]
  for (const [index, track] of level.tracks.entries()) {
    const baseline = runRunnerProgram(track, level.solutionCode).state
    assert.equal(baseline.status, 'finished', track.id)
    assert.equal(baseline.hits, 0)
    const bonus = bonusJumps[index]
    assert.ok(!baseline.cells.includes(bonus.cell))
    const bonusStrategy = level.solutionCode.replace('def decide(state):',
      'def decide(state):\n    if state["tick"] == ' + bonus.tick + ':\n        return "jump"')
    const collected = runRunnerProgram(track, bonusStrategy).state
    assert.equal(collected.status, 'finished', track.id)
    assert.equal(collected.hits, 0)
    assert.equal(collected.cells.length, baseline.cells.length + 1)
    assert.ok(collected.cells.includes(bonus.cell))
  }
})

test('both Coil Crown layouts let a runner jump for the high cells and still slide under the next beam', () => {
  const level = readCourse('8135-runner-coil-crown')
  const bonusJumps: Record<string, number[]> = { 'coil-crown': [83, 187], 'coil-crown-return': [63, 193] }
  for (const track of level.tracks) {
    const safe = runRunnerProgram(track, level.solutionCode)
    assert.equal(safe.state.status, 'finished', track.id)
    assert.equal(safe.state.hits, 0, track.id)
    assert.equal(safe.state.cells.length, track.cells.length - 2, track.id)
    const inputs = runnerActions(safe.frames)
    const detour = replayRunner(track, [...inputs, ...bonusJumps[track.id].map(tick => ({ tick, action: 'jump' as const }))])
    assert.equal(detour.state.status, 'finished', track.id)
    assert.equal(detour.state.hits, 0, track.id)
    assert.equal(detour.state.cells.length, track.cells.length, track.id)
  }
})

test('either lane at the first open tollbooth fork leads to a safe finish and different pickups', () => {
  const level = readCourse('8130-runner-pocket-toll')
  for (const track of level.tracks) {
    const usual = runRunnerProgram(track, level.solutionCode)
    const fork = usual.frames.find(({ sensors: { state }, executed }) => state.lane === 1 && state.front_blocked &&
      !state.left_blocked && !state.right_blocked && (executed === 'left' || executed === 'right'))
    assert.ok(fork, track.id)
    const otherLane = fork.executed === 'left' ? 'right' : 'left'
    const detour = level.solutionCode.replace('def decide(state):',
      'def decide(state):\n    if state["tick"] == ' + fork.before.tick + ':\n        return "' + otherLane + '"')
    const alternate = runRunnerProgram(track, detour)
    for (const lap of [usual, alternate]) {
      assert.equal(lap.state.status, 'finished', track.id)
      assert.equal(lap.state.hits, 0, track.id)
    }
    assert.notDeepEqual(usual.state.cells, alternate.state.cells, track.id)
  }
})
