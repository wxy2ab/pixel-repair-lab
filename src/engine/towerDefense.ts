import { ProgramError, PythonProgram } from './python'
import { Values } from './values'
import type { Position } from '../shared/types'
import {
  TOWER_ARC_REACH, TOWER_BURST_RADIUS, TOWER_MAX_LEVEL, TOWER_RULES, TOWER_SLOW_TURNS, TOWER_UPGRADE_COST,
  availableTowerKinds, towerDamage, towerEnemyPosition, towerWaveSpawnsAt, type Tower, type TowerAction, type TowerActionIssue,
  type TowerDefenseConfig, type TowerEnemy, type TowerKind, type TowerState,
} from '../shared/towerDefense'

export * from '../shared/towerDefense'

export function createTowerState(config: TowerDefenseConfig): TowerState {
  return {
    turn: 0, wave: 0, health: config.core, credits: config.credits, spawned: 0, kills: 0, escaped: 0,
    status: 'playing', towers: [], enemies: [], shots: [],
  }
}

const orderPattern = new RegExp('^(' + Object.keys(TOWER_RULES).join('|') + '|upgrade):([A-Z][A-Z0-9]{0,3})$')

export function towerActionIssue(config: TowerDefenseConfig, state: TowerState, action: TowerAction): TowerActionIssue | undefined {
  if (action === 'wait') return
  const match = action.match(orderPattern)
  if (!match) return 'action'
  const [, command, pad] = match
  if (!config.pads.some(site => site.id === pad)) return 'pad'
  const tower = state.towers.find(placed => placed.pad === pad)
  if (command === 'upgrade') {
    if (!tower) return 'empty'
    if (tower.level >= TOWER_MAX_LEVEL) return 'max'
    if (state.credits < TOWER_UPGRADE_COST) return 'credits'
  } else {
    const kind = command as TowerKind
    if (!availableTowerKinds(config).includes(kind)) return 'unavailable'
    if (tower) return 'occupied'
    if (state.credits < TOWER_RULES[kind].cost) return 'credits'
  }
}

function applyOrder(config: TowerDefenseConfig, state: TowerState, action: TowerAction) {
  const issue = towerActionIssue(config, state, action)
  if (issue) {
    state.rejected = issue
    return
  }
  if (action === 'wait') return
  const [command, pad] = action.split(':')
  if (command === 'upgrade') {
    state.towers.find(tower => tower.pad === pad)!.level++
    state.credits -= TOWER_UPGRADE_COST
  } else {
    const kind = command as TowerKind
    state.towers.push({ pad, kind, level: 1, cooldown: 0 })
    state.credits -= TOWER_RULES[kind].cost
  }
}

type Target = { enemy: TowerEnemy; at: Position }

function distance(a: Position, b: Position) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function firstTarget(candidates: Target[], pad: Position, kind: TowerKind): Target | undefined {
  const targets = candidates.filter(({ enemy, at }) => enemy.hp > 0 && distance(pad, at) <= TOWER_RULES[kind].range)
  return targets.sort((a, b) => (kind === 'prism' ? b.enemy.hp - a.enemy.hp : 0) || b.enemy.progress - a.enemy.progress)[0]
}

function hitTarget(state: TowerState, tower: Tower, target: Target, from?: Position) {
  const { enemy, at } = target
  state.shots.push({ pad: tower.pad, kind: tower.kind, target: enemy.id, at, ...(from && { from }) })
  enemy.hp -= towerDamage(tower)
  if (tower.kind === 'frost') enemy.slow = TOWER_SLOW_TURNS
  if (enemy.hp <= 0) {
    state.kills++
    state.credits += enemy.bounty
  }
}

function chainFrom(state: TowerState, tower: Tower, first: Target, candidates: Target[]) {
  let origin = first.at
  const hit = new Set([first.enemy.id])
  for (let hop = 0; hop < tower.level; hop++) {
    // A branch continues from the last robot hit, even if it was destroyed.
    const nearest = candidates.filter(({ enemy, at }) => enemy.hp > 0 && !hit.has(enemy.id) && distance(origin, at) <= TOWER_ARC_REACH)
      .sort((a, b) => distance(origin, a.at) - distance(origin, b.at) || b.enemy.progress - a.enemy.progress)[0]
    if (!nearest) break
    hitTarget(state, tower, nearest, origin)
    hit.add(nearest.enemy.id)
    origin = nearest.at
  }
}

function fireTowers(config: TowerDefenseConfig, state: TowerState) {
  const candidates = state.enemies.map(enemy => ({ enemy, at: towerEnemyPosition(config, enemy.progress) }))
  // Pad order breaks ties between shots in a tick, regardless of construction order.
  for (const pad of config.pads) {
    const tower = state.towers.find(t => t.pad === pad.id)
    if (!tower) continue
    if (tower.cooldown > 0) {
      tower.cooldown--
      continue
    }
    const rule = TOWER_RULES[tower.kind]
    const target = firstTarget(candidates, pad, tower.kind)
    if (!target) continue
    tower.cooldown = rule.cooldown - 1
    hitTarget(state, tower, target)
    if (tower.kind === 'arc') chainFrom(state, tower, target, candidates)
    if (tower.kind === 'burst') {
      for (const other of candidates) {
        if (other !== target && other.enemy.hp > 0 && distance(target.at, other.at) <= TOWER_BURST_RADIUS) {
          hitTarget(state, tower, other, target.at)
        }
      }
    }
  }
}

export function stepTowerDefense(config: TowerDefenseConfig, before: TowerState, action: TowerAction): TowerState {
  if (before.status !== 'playing') return before
  const state: TowerState = {
    ...before, turn: before.turn + 1, towers: before.towers.map(t => ({ ...t })),
    enemies: before.enemies.map(e => ({ ...e })), shots: [],
  }
  delete state.rejected
  applyOrder(config, state, action)
  config.waves.forEach((wave, index) => {
    if (!towerWaveSpawnsAt(wave, state.turn)) return
    const { hp, speed, bounty } = wave
    state.wave = Math.max(state.wave, index + 1)
    state.enemies.push({ id: ++state.spawned, wave: index + 1, progress: 0, hp, maxHp: hp, speed, bounty, slow: 0 })
  })
  fireTowers(config, state)
  state.enemies = state.enemies.filter(enemy => {
    if (enemy.hp <= 0) return false
    enemy.progress += enemy.speed * (enemy.slow > 0 ? 0.5 : 1)
    enemy.slow = Math.max(0, enemy.slow - 1)
    if (enemy.progress < config.path.length - 1) return true
    state.escaped++
    if (state.health > 0 && --state.health === 0) state.failedWave = enemy.wave
    return false
  })
  if (state.health === 0) state.status = 'lost'
  else if (state.enemies.length === 0 && state.spawned === totalEnemies(config)) state.status = 'won'
  return state
}

function totalEnemies(config: TowerDefenseConfig) {
  return config.waves.reduce((count, wave) => count + wave.count, 0)
}

export function towerWavesCleared(config: TowerDefenseConfig, state: TowerState) {
  return config.waves.filter((wave, index) => state.turn >= wave.start + (wave.count - 1) * wave.interval
    && state.failedWave !== index + 1 && !state.enemies.some(enemy => enemy.wave === index + 1)).length
}

export function towerObservation(config: TowerDefenseConfig, state: TowerState) {
  const pads: Record<string, number> = {}
  const towers: Record<string, string> = {}
  for (const pad of config.pads) {
    const tower = state.towers.find(t => t.pad === pad.id)
    pads[pad.id] = tower?.level ?? 0
    towers[pad.id] = tower?.kind ?? ''
  }
  return {
    turn: state.turn, wave: state.wave, health: state.health, credits: state.credits, kills: state.kills,
    escaped: state.escaped, remaining: totalEnemies(config) - state.spawned, pads, towers,
    available_towers: [...availableTowerKinds(config)],
    enemies: state.enemies.map(({ id, wave, hp, progress, slow }) => ({
      id, wave, hp, ...towerEnemyPosition(config, progress), slow,
    })),
  }
}

export function compileTowerPolicy(source: string): (config: TowerDefenseConfig, state: TowerState) => TowerAction {
  const values = new Values()
  const program = new PythonProgram(source, values, (name, _args, line) => {
    throw new ProgramError({ code: 'unknownName', detail: name, line })
  }, { stepBudget: 2_000 })
  const decide = program.preparePureFunction('decide')
  return (config, state) => {
    let line = 1
    const value = decide([values.fromJson(towerObservation(config, state))], current => { line = current })
    if (typeof value.data === 'string' && (value.data === 'wait' || orderPattern.test(value.data))) return value.data
    throw new ProgramError({ code: 'wrongAnswer', detail: 'decide', line })
  }
}

export function runTowerProgram(config: TowerDefenseConfig, source: string): TowerState {
  const decide = compileTowerPolicy(source)
  let state = createTowerState(config)
  // Match automatic play: a rejected order pauses the controller on that turn.
  while (state.status === 'playing' && !state.rejected) state = stepTowerDefense(config, state, decide(config, state))
  return state
}
