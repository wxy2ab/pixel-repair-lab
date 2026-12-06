import { ProgramError, PythonProgram } from './python'
import { Values } from './values'
import type { Position } from '../shared/types'
import {
  TOWER_ARC_REACH, TOWER_BRANCH_COST, TOWER_BRANCH_MAX, TOWER_LOCKED_CREDITS, TOWER_MAX_LEVEL, TOWER_RULES,
  TOWER_SLOW_TURNS, TOWER_UPGRADE_COST, availableTowerKinds, towerEnemyPosition, towerHitDamage, towerRange, towerRefund, towerResistance,
  towerRoute, towerRoutes, towerSpawnEnemy, towerSpecialRank, towerSplashRadius, towerWaveSpawnsAt,
  type Tower, type TowerAction, type TowerActionIssue, type TowerBranch, type TowerDefenseConfig, type TowerEnemy, type TowerKind,
  type TowerSoldier, type TowerState,
} from '../shared/towerDefense'

export * from '../shared/towerDefense'

export function createTowerState(config: TowerDefenseConfig): TowerState {
  return {
    turn: 0, wave: 0, health: config.core, credits: config.credits, spawned: 0, kills: 0, escaped: 0,
    status: 'playing', towers: [], soldiers: [], enemies: [], shots: [],
  }
}

const orderPattern = new RegExp('^(' + Object.keys(TOWER_RULES).join('|') + '|upgrade|sell|pierce|special):([A-Z][A-Z0-9]{0,3})$')

function isBranch(command: string): command is TowerBranch {
  return command === 'pierce' || command === 'special'
}

export function towerActionIssue(config: TowerDefenseConfig, state: TowerState, action: TowerAction): TowerActionIssue | undefined {
  if (action === 'wait') return
  const match = action.match(orderPattern)
  if (!match) return 'action'
  const [, command, pad] = match
  if (!config.pads.some(site => site.id === pad)) return 'pad'
  const tower = state.towers.find(placed => placed.pad === pad)
  if (command === 'sell') return tower ? undefined : 'empty'
  if (isBranch(command)) {
    if (!tower) return 'empty'
    if (tower.level < TOWER_MAX_LEVEL) return 'base'
    if (tower.branch && tower.branch !== command) return 'branch'
    if ((tower.branchLevel ?? 0) >= TOWER_BRANCH_MAX) return 'max'
    return state.credits < TOWER_BRANCH_COST ? 'credits' : undefined
  }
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
  } else if (command === 'sell') {
    const index = state.towers.findIndex(tower => tower.pad === pad)
    const [sold] = state.towers.splice(index, 1)
    if (sold.kind === 'barracks') state.soldiers = state.soldiers?.filter(soldier => soldier.pad !== pad)
    state.credits += towerRefund(sold)
  } else if (isBranch(command)) {
    const tower = state.towers.find(t => t.pad === pad)!
    tower.branch = command
    tower.branchLevel = (tower.branchLevel ?? 0) + 1
    state.credits -= TOWER_BRANCH_COST
  } else {
    const kind = command as TowerKind
    state.towers.push({ pad, kind, level: 1, cooldown: 0 })
    state.credits -= TOWER_RULES[kind].cost
  }
}

type Target = { enemy: TowerEnemy; at: Position; remaining: number }

function distance(a: Position, b: Position) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function canTarget(kind: TowerKind, enemy: TowerEnemy) {
  const targets = TOWER_RULES[kind].targets
  return targets === 'both' || targets === (enemy.kind === 'flier' ? 'air' : 'ground')
}

function targetsInRange(candidates: Target[], pad: Position, tower: Tower): Target[] {
  const range = towerRange(tower)
  const targets = candidates.filter(({ enemy, at }) => enemy.hp > 0 && canTarget(tower.kind, enemy) && distance(pad, at) <= range)
  return targets.sort((a, b) => (tower.kind === 'prism' ? b.enemy.hp - a.enemy.hp : 0) || a.remaining - b.remaining)
}

function hitTarget(state: TowerState, tower: Tower, { enemy, at }: Pick<Target, 'enemy' | 'at'>, from?: Position) {
  const damage = towerHitDamage(tower, enemy)
  state.shots.push({ pad: tower.pad, kind: tower.kind, target: enemy.id, at, damage,
    ...(from && { from }), ...(enemy.kind === 'flier' && { airborne: true }) })
  enemy.hp -= damage
  if (tower.kind === 'frost') enemy.slow = Math.max(enemy.slow, TOWER_SLOW_TURNS + 2 * towerSpecialRank(tower))
  if (enemy.hp <= 0) {
    state.kills++
    state.credits += enemy.bounty
  }
}

function chainFrom(state: TowerState, tower: Tower, first: Target, candidates: Target[]) {
  let origin = first.at
  const hit = new Set([first.enemy.id])
  const special = towerSpecialRank(tower)
  for (let hop = 0; hop < tower.level + special; hop++) {
    // A branch continues from the last robot hit, even if it was destroyed.
    const nearest = candidates.filter(({ enemy, at }) => enemy.hp > 0 && !hit.has(enemy.id) && distance(origin, at) <= TOWER_ARC_REACH + special * .5)
      .sort((a, b) => distance(origin, a.at) - distance(origin, b.at) || a.remaining - b.remaining)[0]
    if (!nearest) break
    hitTarget(state, tower, nearest, origin)
    hit.add(nearest.enemy.id)
    origin = nearest.at
  }
}

function manBarracks(config: TowerDefenseConfig, state: TowerState, tower: Tower, pad: Position) {
  const soldiers = state.soldiers!
  const guard = soldiers.find(soldier => soldier.pad === tower.pad)
  const maxHp = 3 + tower.level + 2 * towerSpecialRank(tower)
  if (guard) {
    guard.hp += maxHp - guard.maxHp
    guard.maxHp = maxHp
    return
  }
  if (tower.cooldown > 0 && --tower.cooldown > 0) return
  let nearest = Infinity
  let rally = config.path[0]
  let route = 0
  towerRoutes(config).forEach((path, i) => {
    for (const at of path) {
      const span = distance(pad, at)
      if (span >= nearest) continue
      nearest = span
      rally = at
      route = i
    }
  })
  soldiers.push({ pad: tower.pad, route, at: rally, hp: maxHp, maxHp })
}

function fireTowers(config: TowerDefenseConfig, state: TowerState) {
  const candidates = state.enemies.map(enemy => ({ enemy, at: towerEnemyPosition(config, enemy.progress, enemy.route),
    remaining: towerRoute(config, enemy.route).length - 1 - enemy.progress }))
  // Pad order breaks ties between shots in a tick, regardless of construction order.
  for (const pad of config.pads) {
    const tower = state.towers.find(t => t.pad === pad.id)
    if (!tower) continue
    if (tower.kind === 'barracks') {
      manBarracks(config, state, tower, pad)
      continue
    }
    if (tower.cooldown > 0) {
      tower.cooldown--
      continue
    }
    const rule = TOWER_RULES[tower.kind]
    const targets = targetsInRange(candidates, pad, tower)
    const target = targets[0]
    if (!target) continue
    tower.cooldown = rule.cooldown - 1
    hitTarget(state, tower, target)
    const special = towerSpecialRank(tower)
    if (tower.kind === 'arc') chainFrom(state, tower, target, candidates)
    if (tower.kind === 'pulse' || tower.kind === 'flak') {
      for (const extra of targets.slice(1, 1 + special)) hitTarget(state, tower, extra)
    }
    const radius = towerSplashRadius(tower)
    if (radius > 0) {
      for (const other of candidates) {
        if (other !== target && other.enemy.hp > 0 && canTarget(tower.kind, other.enemy) && distance(target.at, other.at) <= radius) {
          hitTarget(state, tower, other, target.at)
        }
      }
    }
  }
}

function moveDistance(enemy: TowerEnemy) {
  return enemy.speed * (enemy.slow > 0 ? .5 : 1)
}

function blockRoads(config: TowerDefenseConfig, state: TowerState): Set<number> {
  const blocked = new Set<number>()
  const guards = state.soldiers!
  if (!guards.length) return blocked
  const held = new Map<TowerSoldier, number>()
  // A fast unit may cross multiple rally points in a turn. It meets the first available guard on its own route.
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || enemy.kind === 'flier') continue
    const route = towerRoute(config, enemy.route)
    const end = Math.min(route.length - 1, Math.floor(enemy.progress + moveDistance(enemy)))
    for (let index = Math.ceil(enemy.progress); index <= end; index++) {
      const tile = route[index]
      const guard = guards.find(soldier => {
        if (soldier.hp <= 0 || soldier.at.x !== tile.x || soldier.at.y !== tile.y) return false
        const tower = state.towers.find(t => t.pad === soldier.pad)!
        return (held.get(soldier) ?? 0) < 1 + towerSpecialRank(tower)
      })
      if (!guard) continue
      const tower = state.towers.find(t => t.pad === guard.pad)!
      blocked.add(enemy.id)
      held.set(guard, (held.get(guard) ?? 0) + 1)
      enemy.progress = index
      hitTarget(state, tower, { enemy, at: tile }, guard.at)
      if (enemy.hp > 0 && --guard.hp === 0) tower.cooldown = TOWER_RULES.barracks.cooldown
      break
    }
  }
  state.soldiers = guards.filter(soldier => soldier.hp > 0)
  return blocked
}

export function stepTowerDefense(config: TowerDefenseConfig, before: TowerState, action: TowerAction): TowerState {
  if (before.status !== 'playing') return before
  const state: TowerState = {
    ...before, turn: before.turn + 1, towers: before.towers.map(t => ({ ...t })),
    enemies: before.enemies.map(e => ({ ...e })), soldiers: (before.soldiers ?? []).map(soldier => ({ ...soldier })), shots: [],
  }
  delete state.rejected
  applyOrder(config, state, action)
  config.waves.forEach((wave, index) => {
    if (!towerWaveSpawnsAt(wave, state.turn)) return
    state.wave = Math.max(state.wave, index + 1)
    state.enemies.push(towerSpawnEnemy(wave, index, state.turn, ++state.spawned))
  })
  fireTowers(config, state)
  const blocked = blockRoads(config, state)
  if (state.creditsLocked) state.credits = TOWER_LOCKED_CREDITS
  state.enemies = state.enemies.filter(enemy => {
    if (enemy.hp <= 0) return false
    if (!blocked.has(enemy.id)) enemy.progress += moveDistance(enemy)
    enemy.slow = Math.max(0, enemy.slow - 1)
    if (blocked.has(enemy.id) || enemy.progress < towerRoute(config, enemy.route).length - 1) return true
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
  const branches: Record<string, string> = {}
  const branchLevels: Record<string, number> = {}
  for (const pad of config.pads) {
    const tower = state.towers.find(t => t.pad === pad.id)
    pads[pad.id] = tower?.level ?? 0
    towers[pad.id] = tower?.kind ?? ''
    branches[pad.id] = tower?.branch ?? ''
    branchLevels[pad.id] = tower?.branchLevel ?? 0
  }
  return {
    turn: state.turn, wave: state.wave, health: state.health, credits: state.credits, kills: state.kills,
    escaped: state.escaped, remaining: totalEnemies(config) - state.spawned, pads, towers, branches, branch_levels: branchLevels,
    routes: towerRoutes(config).map(route => route.map(({ x, y }) => [x, y])),
    soldiers: (state.soldiers ?? []).map(({ pad, route, hp, maxHp, at }) => ({ pad, route, x: at.x, y: at.y, hp, max_hp: maxHp })),
    available_towers: [...availableTowerKinds(config)],
    enemies: state.enemies.map(({ id, wave, hp, progress, slow, kind = 'scout', route = 0 }) => ({
      id, wave, hp, ...towerEnemyPosition(config, progress, route), slow, kind, route, flying: kind === 'flier',
      physical_resistance: towerResistance(kind, 'physical'), magic_resistance: towerResistance(kind, 'magic'),
    })),
  }
}

export function compileTowerPolicy(source: string): (config: TowerDefenseConfig, state: TowerState) => TowerAction {
  const values = new Values()
  // A full map can expose eight 96-tile routes, 24 garrisons and 96 robots at once.
  const inputSnapshotLimit = 4_096
  const program = new PythonProgram(source, values, (name, _args, line) => {
    throw new ProgramError({ code: 'unknownName', detail: name, line })
  }, { stepBudget: 2_000, inputSnapshotLimit })
  const decide = program.preparePureFunction('decide')
  return (config, state) => {
    let line = 1
    const value = decide([values.fromJson(towerObservation(config, state), inputSnapshotLimit)], current => { line = current })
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
