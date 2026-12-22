import type { LevelMetadata, Position } from './types'
import { aimSurvivalBattery, deploySurvivalBatteries, isRangedDrone, nextRangedDrone, rangedTravel, stepSurvivalThreats, takeSurvivalHit, threatClearance,
  type RangedDrone, type SurvivalBatteryPost, type SurvivalEncounter, type SurvivalThreat } from './survivalEncounters'
export type { RangedDrone, SurvivalBatteryPost, SurvivalEncounter, SurvivalThreat } from './survivalEncounters'
import {
  advanceSurvivalItems, buySurvivalItem, buySurvivalWeapon, collectSurvivalCoins, createSurvivalInventory, fireSurvivalSpecial,
  nextSurvivalFireTick, survivalAttack, survivalCoinDrop, survivalGearStats, survivalWeaponStats, type SurvivalInventory, type SurvivalWeapon,
} from './survivalGear'
export * from './survivalGear'
import { createSurvivalSupplies, dropSurvivalChest, requestSurvivalFieldSupply, stepSurvivalSupplies, supplyRoll, survivalGrowth,
  type SurvivalSupplyState } from './survivalSupplies'
export * from './survivalSupplies'

export type SurvivalDifficulty = 'easy' | 'medium' | 'hard'
export type SurvivalUpgrade = 'pulse' | 'coil' | 'magnet' | 'hull' | 'nova'
export type SurvivalConfig = {
  width: number; height: number; durationSeconds: number; requiredTasks: number
  setting: 'harbor' | 'foundry' | 'observatory'; seed: number; encounters?: SurvivalEncounter[]; batteries?: SurvivalBatteryPost[]
}
export type SurvivalLevel = LevelMetadata & { kind: 'survival'; survival: SurvivalConfig }
export type SurvivalEnemyKind = 'scout' | 'brute' | 'dasher' | 'sentinel' | 'battery' | RangedDrone
export type SurvivalEnemy = Position & {
  id: number; kind: SurvivalEnemyKind; hp: number; maxHp: number; armor: number
  attack: number; speed: number; radius: number; hitAt: number; dashing: boolean
  charging?: boolean; chargeAngle?: number; firstChargeTick?: number; fireAt?: number; aimUntil?: number
}
export type SurvivalDrop = Position & { id: number; kind: 'part' | 'coin'; value: number }
export type SurvivalShot = { id: number; from: Position; to: Position; age: number; kind: SurvivalWeapon | 'coil' | 'nova' | 'turret'; radius?: number }
// Keep actual contacts between draws without allocating gameplay IDs or consuming combat RNG.
export type SurvivalEffect = Position & { tick: number } & (
  { kind: 'hit' | 'burst'; radius: number } | { kind: 'hurt'; blocked: boolean } | { kind: 'loot'; coins: boolean; parts: boolean }
)
export type SurvivalTask = {
  kind: 'repel' | 'salvage' | 'relay' | 'intercept' | 'hold'; difficulty: SurvivalDifficulty
  goal: number; progress: number; reward: number; target?: Position
  holdTicks?: number
}
export type SurvivalState = SurvivalInventory & SurvivalSupplyState & {
  config: SurvivalConfig; difficulty: SurvivalDifficulty; seed: number; random: number
  tick: number; elapsed: number; wave: number; status: 'running' | 'won' | 'lost'; reason?: 'damage' | 'tasks'
  player: Position & { hp: number; maxHp: number; angle: number; hitAt: number }
  enemies: SurvivalEnemy[]; drops: SurvivalDrop[]; shots: SurvivalShot[]; threats: SurvivalThreat[]
  effects: SurvivalEffect[]
  kills: number; spawned: number; parts: number; completedTasks: number; task?: SurvivalTask
  upgrades: Record<SurvivalUpgrade, number>; upgradePoints: number; xp: number; xpGoal: number; level: number
  eliteKills: number
  nextAttack: Record<Exclude<SurvivalWeapon, 'pulse'> | 'nova', number>
  nextId: number; nextSpawn: number; nextFire: number
}

export const SURVIVAL_STEP_MS = 50
export const SURVIVAL_EFFECT_TICKS = 7
export const SURVIVAL_HOLD_RADIUS = 82
const dt = SURVIVAL_STEP_MS / 1000
const sentinelWindupTicks = 18
const sentinelDashTicks = 15
export const SURVIVAL_CHARGE_DISTANCE = 245 * dt * sentinelDashTicks
const ticksPerSecond = 1000 / SURVIVAL_STEP_MS
const waveSeconds = 60
const playerRadius = 14
const enemyLimit = 78
const dropLimit = 110
const tau = 2 * Math.PI

export const survivalDifficultyRules = {
  easy: { armor: 0, attack: 5, pack: 3, squad: 1, interval: 2.15 },
  medium: { armor: 1, attack: 8, pack: 5, squad: 2, interval: 1.62 },
  hard: { armor: 3, attack: 12, pack: 7, squad: 3, interval: 1.14 },
} as const

function random01(state: SurvivalState) {
  state.random = (Math.imul(state.random, 1664525) + 1013904223) >>> 0
  return state.random / 0x100000000
}

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

// Try other bearings near the boundary instead of spawning a contact enemy on top of the pilot.
function pointAround(config: SurvivalConfig, center: Position, radius: number, angle: number): Position {
  const reach = Math.min(radius, (Math.min(config.width, config.height) - 64) * .48)
  for (let i = 0; i < 8; i++) {
    const a = angle + i * tau * 3 / 8
    const x = center.x + Math.cos(a) * reach, y = center.y + Math.sin(a) * reach
    if (x >= 24 && x <= config.width - 24 && y >= 24 && y <= config.height - 24) return { x, y }
  }
  return { x: config.width / 2, y: config.height / 2 }
}

function spawnEnemy(state: SurvivalState) {
  // Reserve a director slot for the incoming sentinel even when the ordinary swarm is full.
  if (state.enemies.length >= enemyLimit - 1 && state.enemies.filter(enemy => enemy.kind !== 'battery').length >= enemyLimit - 1) return
  const rules = survivalDifficultyRules[state.difficulty]
  const roll = random01(state)
  const heavy = state.config.setting === 'foundry' ? .29 : .18
  const dash = state.config.setting === 'observatory' ? .39 : .23
  const kind = nextRangedDrone(state) ?? (roll < heavy ? 'brute' : roll < heavy + dash ? 'dasher' : 'scout')
  const at = pointAround(state.config, state.player, 330 + random01(state) * 95, random01(state) * tau)
  const growth = state.wave - 1
  const waveHealth = (kind === 'brute' ? 4 : 2.2) + rules.armor
  const maxHp = (kind === 'brute' ? 24 : kind === 'dasher' ? 10 : 14) + Math.floor(growth * waveHealth)
  state.enemies.push({ ...at, id: ++state.nextId, kind, radius: kind === 'brute' ? 19 : kind === 'bomber' ? 17 : kind === 'dasher' ? 11 : 13,
    hp: maxHp, maxHp, armor: rules.armor + (kind === 'brute' ? 3 : 0) + Math.floor(growth / 6),
    attack: rules.attack + (kind === 'brute' ? 4 : 0) + Math.floor(growth / 3),
    speed: (kind === 'brute' ? 52 : kind === 'bomber' ? 59 : kind === 'dasher' ? 87 : 75) + growth * 1.1, hitAt: -10, dashing: false,
    ...(isRangedDrone(kind) && { fireAt: state.tick + 20 + state.spawned % 18 }) })
  state.spawned++
}

function spawnSentinel(state: SurvivalState) {
  if (state.enemies.some(enemy => enemy.kind === 'sentinel')) return
  const rules = survivalDifficultyRules[state.difficulty]
  const at = pointAround(state.config, state.player, 390, random01(state) * tau)
  const maxHp = 150 + state.wave * (23 + rules.armor * 4) + rules.armor * 25
  state.enemies.push({ ...at, id: ++state.nextId, kind: 'sentinel', radius: 29, hp: maxHp, maxHp,
    armor: rules.armor + 4 + Math.floor(state.wave / 5), attack: rules.attack + 8 + Math.floor(state.wave / 2),
    speed: 64 + state.wave, hitAt: -10, dashing: false, firstChargeTick: state.tick + 42 })
  state.spawned++
}

export function createSurvivalState(config: SurvivalConfig, difficulty: SurvivalDifficulty, seed = config.seed): SurvivalState {
  const state: SurvivalState = { config, difficulty, seed: seed >>> 0, random: seed >>> 0,
    status: 'running', elapsed: 0, wave: 1, tick: 0, kills: 0, parts: 0, spawned: 0, completedTasks: 0,
    player: { x: config.width / 2, y: config.height / 2, hp: 65, maxHp: 65, angle: 0, hitAt: -10 },
    enemies: [], drops: [], shots: [], threats: [], effects: [], upgrades: { pulse: 0, coil: 0, hull: 0, magnet: 0, nova: 0 },
    ...createSurvivalInventory(), ...createSurvivalSupplies(seed), level: 1, eliteKills: 0,
    nextAttack: { scatter: 0, mortar: 0, rail: 0, blade: 0, seeker: 0, nova: 0 }, upgradePoints: 0, xp: 0, xpGoal: 12,
    nextId: 0, nextSpawn: ticksPerSecond * 2, nextFire: 0 }
  for (let i = 0; i < survivalDifficultyRules[difficulty].pack; i++) spawnEnemy(state)
  return state
}

function relayPoint(state: SurvivalState, difficulty: SurvivalDifficulty, index: number) {
  const phase = ((Math.imul(state.completedTasks + 1, 0x9e3779b1) ^ state.seed) >>> 0) / 0x100000000
  const radius = { easy: 310, medium: 405, hard: 525 }[difficulty]
  return pointAround(state.config, state.player, radius, tau * (phase + index * .382))
}

/** All three difficulties describe the same work order. Repeated previews never consume encounter RNG. */
export function survivalTaskOffer(state: SurvivalState, difficulty: SurvivalDifficulty): SurvivalTask {
  const kinds = ['repel', 'salvage', 'relay'] as const
  const offset = state.seed % 3, stride = state.seed % 2 ? 1 : 2
  const slot = state.completedTasks % 5
  const kind = slot < 3 ? kinds[(offset + slot * stride) % kinds.length]
    : slot === 3 ? 'intercept' : 'hold'
  const rank = { easy: 0, medium: 1, hard: 2 }[difficulty]
  const goals = { repel: [7, 16, 29], salvage: [6, 15, 26], relay: [1, 2, 3], intercept: [1, 3, 5], hold: [6, 12, 20] }
  return { kind, difficulty, goal: goals[kind][rank], reward: [6, 14, 26][rank], progress: 0,
    ...((kind === 'relay' || kind === 'hold') && { target: relayPoint(state, difficulty, 0) }) }
}

export function acceptSurvivalTask(state: SurvivalState, difficulty: SurvivalDifficulty) {
  if (state.status !== 'running' || state.task) return false
  state.task = survivalTaskOffer(state, difficulty)
  return true
}

function gainExperience(state: SurvivalState, amount: number) {
  state.xp += amount
  while (state.xp >= state.xpGoal) {
    state.xp -= state.xpGoal
    state.level++
    const extraHull = survivalGrowth(state.level).hull - survivalGrowth(state.level - 1).hull
    state.player.maxHp += extraHull
    state.player.hp += extraHull
    state.upgradePoints++
    state.xpGoal += 7 + 2 * (state.level - 1)
  }
}

function advanceTask(state: SurvivalState, kind: SurvivalTask['kind'], amount: number) {
  const task = state.task
  if (task?.kind !== kind) return
  task.progress += amount
  if (task.progress >= task.goal) {
    gainExperience(state, task.reward)
    state.completedTasks++
    requestSurvivalFieldSupply(state)
    state.task = undefined
  } else if (kind === 'relay') {
    task.target = relayPoint(state, task.difficulty, task.progress)
  }
}

export const survivalSkillLimits: Record<SurvivalUpgrade, number> = { pulse: 10, coil: 8, magnet: 10, hull: 12, nova: 8 }

export function canLearnSurvivalSkill(state: SurvivalState, upgrade: SurvivalUpgrade) {
  return state.status === 'running' && state.upgradePoints > 0 && state.upgrades[upgrade] < survivalSkillLimits[upgrade]
}

export function applySurvivalUpgrade(state: SurvivalState, upgrade: SurvivalUpgrade) {
  if (!canLearnSurvivalSkill(state, upgrade)) return false
  state.upgradePoints--
  state.upgrades[upgrade]++
  if (upgrade === 'hull') {
    state.player.maxHp += 12
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 27)
  }
  return true
}

const rewards = {
  scout: { xp: 2, coins: 2, parts: 1 }, dasher: { xp: 3, coins: 3, parts: 1 },
  gunner: { xp: 4, coins: 4, parts: 2 }, volley: { xp: 5, coins: 5, parts: 2 }, bomber: { xp: 6, coins: 6, parts: 3 },
  brute: { xp: 5, coins: 5, parts: 3 }, sentinel: { xp: 28, coins: 30, parts: 9 },
  battery: { xp: 16, coins: 16, parts: 6 },
} as const

function dropLoot(state: SurvivalState, enemy: SurvivalEnemy, kind: SurvivalDrop['kind'], value: number) {
  if (state.drops.length >= dropLimit) {
    let nearest: SurvivalDrop | undefined
    let best = Infinity
    for (const pile of state.drops) {
      if (pile.kind !== kind) continue
      const d = distance(pile, enemy)
      if (d < best) { nearest = pile; best = d }
    }
    if (nearest && best < 90) {
      nearest.value += value
      return
    }
    // Consolidate an older pile into its nearest same-kind neighbour, leaving the new reward at the fight.
    const oldest = state.drops.find(pile => state.drops.some(other => other !== pile && other.kind === pile.kind))!
    let recipient: SurvivalDrop | undefined
    let separation = Infinity
    for (const pile of state.drops) {
      if (pile === oldest || pile.kind !== oldest.kind) continue
      const d = distance(pile, oldest)
      if (d < separation) { recipient = pile; separation = d }
    }
    recipient!.value += oldest.value
    state.drops.splice(state.drops.indexOf(oldest), 1)
  }
  const offset = kind === 'coin' ? 7 : -7
  state.drops.push({ id: ++state.nextId, kind, value, x: clamp(enemy.x + offset, 8, state.config.width - 8), y: enemy.y })
}

function strike(state: SurvivalState, enemy: SurvivalEnemy, damage: number) {
  if (enemy.hp <= 0) return
  enemy.hp = Math.round((enemy.hp - Math.max(1, damage - enemy.armor)) * 100) / 100
  enemy.hitAt = state.elapsed
  if (enemy.hp > 0) return
  const reward = rewards[enemy.kind]
  state.kills++
  if (enemy.kind === 'sentinel') state.eliteKills++
  gainExperience(state, reward.xp)
  dropLoot(state, enemy, 'part', reward.parts)
  const coins = state.items.luck ? survivalCoinDrop(state, reward.coins, supplyRoll(state)) : reward.coins
  dropLoot(state, enemy, 'coin', coins)
  dropSurvivalChest(state, enemy)
  if (enemy.kind === 'sentinel') requestSurvivalFieldSupply(state)
  advanceTask(state, 'repel', 1)
  if (enemy.kind === 'brute' || enemy.kind === 'sentinel') advanceTask(state, 'intercept', 1)
}

function traceShot(state: SurvivalState, kind: SurvivalShot['kind'], from: Position, to: Position, radius?: number) {
  state.shots.push({ id: ++state.nextId, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, kind, radius, age: 0 })
}

function fireWeapon(state: SurvivalState, weapon: 'pulse' | 'scatter' | 'mortar') {
  const { player, tick } = state
  const due = weapon === 'pulse' ? state.nextFire : state.nextAttack[weapon]
  if (!state.weapons[weapon].level || tick < due) return
  const stats = survivalWeaponStats(state, weapon)
  const candidates = state.enemies.filter(enemy => enemy.hp > 0 && distance(player, enemy) <= stats.range)
  candidates.sort((a, b) => distance(player, a) - distance(player, b))
  const first = candidates[0]
  const next = first ? nextSurvivalFireTick(tick, due, stats.interval * ticksPerSecond) : tick + 2
  if (weapon === 'pulse') state.nextFire = next
  else state.nextAttack[weapon] = next
  if (!first) return
  if (weapon === 'mortar') {
    traceShot(state, weapon, player, first, stats.radius)
    for (const enemy of state.enemies) if (distance(enemy, first) <= stats.radius) strike(state, enemy, stats.damage)
  } else if (weapon === 'scatter') {
    const aim = Math.atan2(first.y - player.y, first.x - player.x)
    const halfSpread = Math.PI / 4
    let hit = 0
    for (const enemy of candidates) {
      const bearing = Math.atan2(enemy.y - player.y, enemy.x - player.x)
      if (Math.cos(bearing - aim) < Math.cos(halfSpread)) continue
      traceShot(state, weapon, player, enemy)
      strike(state, enemy, stats.damage)
      if (++hit === stats.targets) break
    }
  } else {
    let from: Position = player
    let target: SurvivalEnemy | undefined = first
    const visited = new Set<number>()
    while (target && visited.size < stats.targets) {
      const direct = !visited.size
      traceShot(state, direct ? 'pulse' : 'coil', from, target)
      strike(state, target, direct ? stats.damage : stats.chainDamage)
      visited.add(target.id)
      from = target
      target = undefined
      if (visited.size < stats.targets) {
        let nearest = 125
        for (const enemy of candidates) {
          if (visited.has(enemy.id) || enemy.hp <= 0) continue
          const d = distance(from, enemy)
          if (d < nearest) { target = enemy; nearest = d }
        }
      }
    }
  }
}

function triggerNova(state: SurvivalState) {
  const rank = state.upgrades.nova
  if (!rank || state.tick < state.nextAttack.nova) return
  const radius = 100 + rank * 14
  const targets = state.enemies.filter(enemy => enemy.hp > 0 && distance(state.player, enemy) <= radius)
  if (!targets.length) return
  traceShot(state, 'nova', state.player, state.player, radius)
  const attack = survivalAttack(state, 8 + rank * 5, Math.max(22, 65 - rank * 3))
  for (const enemy of targets) strike(state, enemy, attack.damage)
  state.nextAttack.nova = nextSurvivalFireTick(state.tick, state.nextAttack.nova, attack.ticks)
}

function moveEnemies(state: SurvivalState) {
  const player = state.player
  for (const enemy of state.enemies) {
    if (enemy.kind === 'battery') {
      aimSurvivalBattery(state, enemy)
      continue
    }
    const dx = player.x - enemy.x, dy = player.y - enemy.y
    const d = Math.hypot(dx, dy) || 1
    enemy.dashing = enemy.kind === 'dasher' && (state.tick + enemy.id * 13) % 114 < 14
    let vx = dx / d, vy = dy / d
    let leap = Math.min(d, enemy.speed * (enemy.dashing ? 2.6 : 1) * dt)
    if (isRangedDrone(enemy.kind)) leap = rangedTravel(state, enemy, enemy.kind, d, leap)
    if (enemy.kind === 'sentinel') {
      const cycle = (state.tick - (enemy.firstChargeTick ?? 0)) % 118
      enemy.charging = cycle >= 0 && cycle < sentinelWindupTicks
      enemy.dashing = cycle >= sentinelWindupTicks && cycle < sentinelWindupTicks + sentinelDashTicks
      if (enemy.chargeAngle === undefined || cycle === 0) enemy.chargeAngle = Math.atan2(dy, dx)
      if (enemy.charging) leap = 0
      if (enemy.dashing) {
        vx = Math.cos(enemy.chargeAngle)
        vy = Math.sin(enemy.chargeAngle)
        leap = SURVIVAL_CHARGE_DISTANCE / sentinelDashTicks
      }
    }
    enemy.x = clamp(enemy.x + vx * leap, enemy.radius, state.config.width - enemy.radius)
    enemy.y = clamp(enemy.y + vy * leap, enemy.radius, state.config.height - enemy.radius)
    if (distance(enemy, player) > enemy.radius + playerRadius) continue
    const chargeDamage = enemy.kind === 'sentinel' && enemy.dashing ? 4 : 0
    if (!takeSurvivalHit(state, enemy.attack + chargeDamage)) continue
    enemy.x = clamp(enemy.x - dx / d * 43, enemy.radius, state.config.width - enemy.radius)
    enemy.y = clamp(enemy.y - dy / d * 43, enemy.radius, state.config.height - enemy.radius)
  }
  // Let the director replace enemies left well behind the scrolling view.
  state.enemies = state.enemies.filter(enemy => enemy.kind === 'sentinel' || enemy.kind === 'battery' || distance(enemy, player) < 1000)
}

function collectLoot(state: SurvivalState) {
  const { player, upgrades } = state
  const { pickupRange } = survivalGearStats(state)
  let collected = 0
  let coins = false
  state.drops = state.drops.filter(part => {
    const dx = player.x - part.x, dy = player.y - part.y, d = Math.hypot(dx, dy)
    if (d > pickupRange) return true
    const travel = (285 + 20 * upgrades.magnet) * dt
    if (d > playerRadius + travel) {
      part.x += dx / d * travel
      part.y += dy / d * travel
      return true
    }
    if (part.kind === 'coin') {
      collectSurvivalCoins(state, part.value)
      coins = true
    } else collected += part.value
    return false
  })
  if (coins || collected) state.effects.push({ kind: 'loot', tick: state.tick, x: player.x, y: player.y, coins, parts: collected > 0 })
  if (collected) {
    state.parts += collected
    advanceTask(state, 'salvage', collected)
  }
}

/** Advance exactly one fixed simulation tick. Rendering and menus may have a separate clock. */
export function stepSurvival(state: SurvivalState, input: Position): SurvivalState {
  if (state.status !== 'running') return state
  const { config, player } = state
  state.tick++
  if (state.effects.length) state.effects = state.effects.filter(effect => state.tick - effect.tick < SURVIVAL_EFFECT_TICKS)
  if (state.buffs.barrier <= state.tick) state.shield = 0
  state.elapsed = state.tick / ticksPerSecond
  state.wave = Math.ceil(state.elapsed / waveSeconds)
  const magnitude = Math.hypot(input.x, input.y)
  if (magnitude > 0 && Number.isFinite(magnitude)) {
    const scale = survivalGearStats(state).moveSpeed * dt / Math.max(1, magnitude)
    player.x = clamp(player.x + input.x * scale, playerRadius, config.width - playerRadius)
    player.y = clamp(player.y + input.y * scale, playerRadius, config.height - playerRadius)
    player.angle = Math.atan2(input.y, input.x)
  }
  const waveTick = (state.tick - 1) % (waveSeconds * ticksPerSecond)
  if (waveTick === 0) deploySurvivalBatteries(state)
  if (waveTick === 0 && state.wave % 3 === 0) spawnSentinel(state)
  if (state.tick >= state.nextSpawn && waveTick < 52 * ticksPerSecond) {
    const rules = survivalDifficultyRules[state.difficulty]
    const surge = state.wave > 2 && waveTick >= 30 * ticksPerSecond ? 1 : 0
    const group = waveTick === 0 ? rules.pack : rules.squad + surge
    for (let i = 0; i < group; i++) spawnEnemy(state)
    state.nextSpawn = state.tick + Math.round(rules.interval * ticksPerSecond * Math.max(.53, 1 - (state.wave - 1) * .035))
  }
  for (const shot of state.shots) shot.age += dt
  state.shots = state.shots.filter(shot => shot.age < .2)
  moveEnemies(state)
  stepSurvivalThreats(state, playerRadius)
  if (player.hp === 0) {
    state.status = 'lost'
    state.reason = 'damage'
    return state
  }
  for (const weapon of state.equipped) {
    if (weapon === 'pulse' || weapon === 'scatter' || weapon === 'mortar') fireWeapon(state, weapon)
    else fireSurvivalSpecial(state, weapon, strike, traceShot)
  }
  advanceSurvivalItems(state, strike, traceShot)
  triggerNova(state)
  state.enemies = state.enemies.filter(enemy => {
    // Resolve a whole volley to one hit or one destruction per target.
    if (enemy.hitAt === state.elapsed) state.effects.push({
      kind: enemy.hp > 0 ? 'hit' : 'burst', tick: state.tick, x: enemy.x, y: enemy.y, radius: enemy.radius,
    })
    return enemy.hp > 0
  })
  collectLoot(state)
  stepSurvivalSupplies(state)
  const task = state.task
  if (task?.target) {
    const range = distance(player, task.target)
    if (task.kind === 'relay' && range < 38) advanceTask(state, 'relay', 1)
    if (task.kind === 'hold' && range <= SURVIVAL_HOLD_RADIUS) {
      task.holdTicks = (task.holdTicks ?? 0) + 1
      if (task.holdTicks % ticksPerSecond === 0) advanceTask(state, 'hold', 1)
    }
  }
  if (state.elapsed >= config.durationSeconds) {
    state.status = state.completedTasks >= config.requiredTasks ? 'won' : 'lost'
    if (state.status === 'lost') state.reason = 'tasks'
  }
  return state
}

/** CLI walkthrough uses the same public inputs, equipment choices and elapsed time as a player. */
export function runSurvivalReference(config: SurvivalConfig, difficulty: SurvivalDifficulty = 'medium'): SurvivalState {
  const state = createSurvivalState(config, difficulty)
  const contractTiers = ['easy', 'medium', 'hard'] as const
  const build: SurvivalUpgrade[] = ['pulse', 'magnet', 'coil', 'hull', 'nova', 'pulse', 'magnet']
  const armory: SurvivalWeapon[] = ['scatter', 'mortar', 'pulse', 'scatter', 'mortar', 'pulse', 'scatter', 'mortar']
  let purchases = 0
  let weaponPurchases = 0
  let heading = { x: 0, y: 0 }
  while (state.status === 'running') {
    if (!state.task && state.completedTasks < config.requiredTasks) {
      acceptSurvivalTask(state, contractTiers[state.completedTasks % contractTiers.length])
    }
    while (state.upgradePoints) {
      const preferred = state.player.hp < state.player.maxHp * .55 ? 'hull' : build[purchases % build.length]
      const next = canLearnSurvivalSkill(state, preferred) ? preferred : build.find(skill => canLearnSurvivalSkill(state, skill))
      if (!next) break
      applySurvivalUpgrade(state, next)
      purchases++
    }
    // Inspect the local field four times a second. Head for scrap or the relay, steering around the swarm.
    if (state.tick % 5 === 0) {
      if (weaponPurchases >= 2 && !state.items.repair) buySurvivalItem(state, 'repair')
      if (weaponPurchases >= 2 && state.items.armor < 2) buySurvivalItem(state, 'armor')
      if (weaponPurchases < armory.length) {
        const weapon = armory[weaponPurchases]
        const branch = state.weapons[weapon].level === 2 ? (weapon === 'mortar' ? 'power' : 'rapid') : undefined
        if (buySurvivalWeapon(state, weapon, branch)) weaponPurchases++
      }
      const pilot = state.player, a = state.elapsed / 6
      let target = state.task?.target
      if (!target) {
        let nearest = 260
        for (const part of state.drops) {
          const d = distance(pilot, part)
          if (d < nearest) { nearest = d; target = part }
        }
      }
      target ??= { x: config.width / 2 + Math.cos(a) * config.width * .22,
        y: config.height / 2 + Math.sin(a) * config.height * .22 }
      const length = distance(pilot, target) || 1
      let best = -Infinity
      for (let i = 0; i < 12; i++) {
        const dir = { x: Math.cos(i * tau / 12), y: Math.sin(i * tau / 12) }
        const ahead = { x: pilot.x + dir.x * 95, y: pilot.y + dir.y * 95 }
        const edge = Math.min(ahead.x, ahead.y, config.width - ahead.x, config.height - ahead.y)
        let score = (dir.x * (target.x - pilot.x) + dir.y * (target.y - pilot.y)) / length
        score -= Math.max(0, 24 - edge) / 18
        for (const enemy of state.enemies) score -= Math.max(0, 122 - distance(ahead, enemy)) / 36
        for (const threat of state.threats) score -= Math.max(0, 32 - threatClearance(ahead, threat)) / 14
        if (score > best) { best = score; heading = dir }
      }
    }
    stepSurvival(state, heading)
  }
  return state
}
