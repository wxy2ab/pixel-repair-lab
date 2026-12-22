import type { LevelMetadata, Localized, Position } from './types'
import { advanceFlightRadar, flightRadarEscape } from './flightRadar'

import { FLIGHT_WIDTH, FLIGHT_HEIGHT, FLIGHT_HZ as hz, FLIGHT_MAX_BOMBS } from './flightConstants'
import { addShot, enemyFire, enemyPosition, specs, isFlightBoss, type FlightEnemyKind } from './flightEnemies'
import { awardFlightBounty, buyFlightItem, createFlightLoadout, fireFlightEquipment, flightCannonTicks, flightMoveSpeed, flightPickupRadius, flightReferencePurchase,
  steerFlightMissile, type FlightLoadout, type FlightShopItemId } from './flightShop'
export { FLIGHT_WIDTH, FLIGHT_HEIGHT, FLIGHT_MAX_BOMBS, FLIGHT_SPEED } from './flightConstants'
export { flightMoveSpeed } from './flightShop'
export { isFlightBoss, type FlightEnemyKind } from './flightEnemies'
export type FlightFormation = 'vee' | 'line' | 'sweep' | 'pincer'
export type FlightWave = { at: number; formation: FlightFormation; enemy: FlightEnemyKind; count: number; lane: number; phase?: Localized }
export type FlightConfig = {
  variant?: 'plane-fight-arcade'
  airDefense?: boolean
  setting: 'coast' | 'canyon' | 'orbit'
  durationSeconds: number
  goal: { kind: 'intercept' | 'salvage' | 'commander'; count: number; holdUntil?: number }
  waves: FlightWave[]
}
export type FlightLevel = LevelMetadata & { kind: 'flight'; flight: FlightConfig }
export type FlightInput = Position & { pulse?: boolean; buy?: FlightShopItemId }
export type FlightEnemy = Position & {
  id: number; kind: FlightEnemyKind; formation: FlightFormation; hp: number; maxHp: number; radius: number
  bank: number; born: number; originX: number; originY: number; flank: number
  fireAt: number; volleys: number; hitAt: number
}
export type FlightShot = Position & {
  id: number; vx: number; vy: number; radius: number; owner: 'player' | 'enemy'
  kind?: 'wingman' | 'missile'; damage?: number; targetId?: number; expiresAt?: number
  sourceKind?: FlightEnemyKind; detonateAt?: number
}
export type FlightPickup = Position & { id: number; kind: 'core' | 'repair' | 'power' | 'bomb' | 'shield' | 'overdrive' }
type FlightSignal = 'hit' | 'pulse' | 'bomb' | 'collect' | 'shield'
export type FlightEffect = Position & { id: number; age: number } & (
  | { kind: FlightSignal }
  | { kind: 'burst'; radius: number }
  | { kind: 'impact'; missile: boolean; nx: number; ny: number }
)
export type FlightState = {
  config: FlightConfig; tick: number; elapsed: number; wave: number; score: number; kills: number; cores: number; commanderKills: number
  status: 'running' | 'won' | 'lost'; reason?: 'hull' | 'time'
  player: Position & { hp: number; maxHp: number; invulnerableUntil: number; weapon: number; bank: number }
  enemies: FlightEnemy[]; shots: FlightShot[]; pickups: FlightPickup[]; effects: FlightEffect[]
  nextId: number; fireAt: number; pulseReadyAt: number; bombs: number
  radarTrack?: Position & { since: number }
  airstrike?: Position & { radius: number; fireTick: number; endTick: number }
  loadout: FlightLoadout
}

export const FLIGHT_STEP_MS = 1000 / hz
export const FLIGHT_PULSE_RADIUS = 165
export const FLIGHT_PULSE_SECONDS = 8
export const ARCADE_WING_X = 12
export const ARCADE_WING_Y = -14
const shotSpeed = 490
export const FLIGHT_HULL_RADIUS = 9
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y)

export function createFlightState(config: FlightConfig): FlightState {
  return {
    config, tick: 0, elapsed: 0, wave: 0, score: 0, kills: 0, cores: 0, commanderKills: 0,
    status: 'running', player: { x: FLIGHT_WIDTH / 2, y: 504, hp: 5, maxHp: 5, invulnerableUntil: 0, weapon: 1, bank: 0 },
    enemies: [], shots: [], pickups: [], effects: [], nextId: 1, fireAt: 0, pulseReadyAt: 0,
    bombs: config.variant === 'plane-fight-arcade' ? 2 : 0,
    loadout: createFlightLoadout(),
  }
}

export function getFlightProgress(state: FlightState) {
  switch (state.config.goal.kind) {
    case 'intercept': return state.kills
    case 'salvage': return state.cores
    case 'commander': return state.commanderKills
  }
}

function launchWave(state: FlightState, wave: FlightWave) {
  const type = specs[wave.enemy]
  const half = (wave.count - 1) / 2
  const center = clamp(56 + wave.lane * 92, 32 + half * 44, FLIGHT_WIDTH - 32 - half * 44)
  for (let index = 0; index < wave.count; index++) {
    const gap = index - half
    const x = center + gap * 44
    let y = -type.radius
    if (wave.formation === 'vee') y -= Math.abs(gap) * 23
    if (wave.formation === 'sweep') y -= index * 20
    if (wave.formation === 'pincer') y -= Math.abs(gap) * 9
    state.enemies.push({ id: state.nextId++, kind: wave.enemy, formation: wave.formation, x, y, originX: x, originY: y,
      flank: gap === 0 ? (wave.lane < 2 ? 1 : -1) : Math.sign(gap), bank: 0, born: state.tick, hp: type.hp, maxHp: type.hp,
      radius: type.radius, fireAt: state.tick + 53 + index * 6 + Math.ceil((-y / type.speed) * hz), volleys: 0, hitAt: -99 })
  }
}

function effect(state: FlightState, kind: FlightSignal, at: Position) {
  state.effects.push({ id: state.nextId++, x: at.x, y: at.y, kind, age: 0 })
}

// The swept collision has already succeeded. Locate first contact on the hull for the spark.
function impact(state: FlightState, shot: FlightShot, enemy: FlightEnemy) {
  const speed = Math.hypot(shot.vx, shot.vy) || 1
  const ux = shot.vx / speed, uy = shot.vy / speed
  const x = shot.x - enemy.x, y = shot.y - enemy.y
  const radius = enemy.radius + shot.radius
  const offset = x * uy - y * ux
  const travel = Math.max(0, -(x * ux + y * uy) - Math.sqrt(Math.max(0, radius * radius - offset * offset)))
  const dx = x + travel * ux, dy = y + travel * uy
  const length = Math.hypot(dx, dy)
  const nx = length ? dx / length : -ux, ny = length ? dy / length : -uy
  // Reuse the spent shot's ID so visual feedback cannot change subsequent combat IDs.
  state.effects.push({ id: shot.id, kind: 'impact', age: 0, missile: shot.kind === 'missile',
    x: enemy.x + nx * enemy.radius, y: enemy.y + ny * enemy.radius, nx, ny })
}

function hitEnemy(state: FlightState, enemy: FlightEnemy, damage: number) {
  enemy.hp = Math.max(0, enemy.hp - damage)
  enemy.hitAt = state.tick
  if (enemy.hp > 0) return
  state.kills++
  if (isFlightBoss(enemy.kind)) state.commanderKills++
  state.score += specs[enemy.kind].points
  awardFlightBounty(state, specs[enemy.kind].points)
  state.effects.push({ id: state.nextId++, kind: 'burst', age: 0, x: enemy.x, y: enemy.y, radius: enemy.radius })
  state.pickups.push({ id: state.nextId++, x: enemy.x, y: enemy.y, kind: 'core' })
  const bonus = state.kills % 5 === 0 ? 'repair' : state.kills % 3 === 0 ? 'power' : undefined
  if (bonus) state.pickups.push({ id: state.nextId++, x: clamp(enemy.x + 22, 12, FLIGHT_WIDTH - 12), y: enemy.y - 9, kind: bonus })
  if (state.config.variant === 'plane-fight-arcade' && state.kills % 7 === 0) {
    state.pickups.push({ id: state.nextId++, x: clamp(enemy.x - 22, 12, FLIGHT_WIDTH - 12), y: enemy.y - 9, kind: 'bomb' })
  }
  const special = state.kills % 11 === 0 ? 'shield' : state.kills % 8 === 0 ? 'overdrive' : undefined
  if (special) state.pickups.push({ id: state.nextId++, x: enemy.x, y: enemy.y + 17, kind: special })
}

function hitPilot(state: FlightState) {
  if (state.tick < state.player.invulnerableUntil || state.player.hp <= 0) return
  state.player.invulnerableUntil = state.tick + 36
  if (state.loadout.shield) {
    state.loadout.shield--
    effect(state, 'shield', state.player)
  } else {
    state.player.hp--
    effect(state, 'hit', state.player)
  }
}

function firePulse(state: FlightState) {
  if (state.tick < state.pulseReadyAt) return
  state.pulseReadyAt = state.tick + hz * FLIGHT_PULSE_SECONDS
  state.shots = state.shots.filter(shot => shot.owner === 'player')
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && distance(state.player, enemy) < FLIGHT_PULSE_RADIUS + enemy.radius) hitEnemy(state, enemy, 3)
  }
  effect(state, 'pulse', state.player)
}

function dropBomb(state: FlightState) {
  if (!state.bombs) return
  state.bombs--
  state.shots = state.shots.filter(shot => shot.owner === 'player')
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && enemy.y + enemy.radius > 0 && enemy.y - enemy.radius < FLIGHT_HEIGHT) {
      hitEnemy(state, enemy, isFlightBoss(enemy.kind) ? 16 : enemy.hp)
    }
  }
  effect(state, 'bomb', state.player)
}

function fireCannons(state: FlightState) {
  const { player } = state
  if (state.config.variant === 'plane-fight-arcade') {
    const spreads = [.012, .16, .31]
    for (const side of [-1, 1]) {
      for (let beam = 0; beam < player.weapon; beam++) {
        addShot(state, 'player', player.x + side * ARCADE_WING_X, player.y + ARCADE_WING_Y, Math.PI - side * spreads[beam], shotSpeed, 4)
      }
    }
  } else {
    const angles = player.weapon === 1 ? [Math.PI] : player.weapon === 2 ? [Math.PI - .045, Math.PI + .045] : [Math.PI - .13, Math.PI, Math.PI + .13]
    for (const angle of angles) addShot(state, 'player', player.x, player.y - 17, angle, shotSpeed, 4)
  }
  state.fireAt = state.tick + flightCannonTicks(state)
}

function advanceShots(state: FlightState) {
  const detonations: FlightShot[] = []
  state.shots = state.shots.filter(shot => {
    if (shot.detonateAt !== undefined && shot.detonateAt <= state.tick) {
      detonations.push(shot)
      return false
    }
    if (shot.kind === 'missile') {
      if (shot.expiresAt !== undefined && state.tick >= shot.expiresAt) return false
      steerFlightMissile(state, shot)
    }
    const dx = shot.vx / hz, dy = shot.vy / hz
    // Project the target onto this step's segment, including grazing hits between frames.
    const touches = (target: Position, radius: number) => {
      const t = clamp(((target.x - shot.x) * dx + (target.y - shot.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      return Math.hypot(target.x - shot.x - dx * t, target.y - shot.y - dy * t) <= radius + shot.radius
    }
    if (shot.owner === 'player') {
      const enemy = state.enemies.find(candidate => candidate.hp > 0 && candidate.y >= 0 && touches(candidate, candidate.radius))
      if (enemy) {
        if (state.config.variant === 'plane-fight-arcade') impact(state, shot, enemy)
        hitEnemy(state, enemy, shot.damage ?? 1)
        return false
      }
    } else if (touches(state.player, FLIGHT_HULL_RADIUS)) {
      hitPilot(state)
      return false
    }
    shot.x += dx
    shot.y += dy
    return shot.x > -12 && shot.x < FLIGHT_WIDTH + 12 && shot.y > -12 && shot.y < FLIGHT_HEIGHT + 12
  })
  for (const mine of detonations) {
    for (let i = 0; i < 6; i++) addShot(state, 'enemy', mine.x, mine.y, i * Math.PI / 3, 152, 4.5).sourceKind = 'bomber'
  }
}

function advancePickups(state: FlightState) {
  state.pickups = state.pickups.filter(pickup => {
    pickup.y += 83 / hz
    const dist = distance(pickup, state.player)
    if (dist <= 20) {
      if (pickup.kind === 'core') state.cores++
      if (pickup.kind === 'repair') state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1)
      if (pickup.kind === 'power') state.player.weapon = Math.min(3, state.player.weapon + 1)
      if (pickup.kind === 'bomb') state.bombs = Math.min(FLIGHT_MAX_BOMBS, state.bombs + 1)
      if (pickup.kind === 'shield') state.loadout.shield = Math.min(state.loadout.shieldCapacity, state.loadout.shield + 1)
      if (pickup.kind === 'overdrive') {
        state.loadout.overdriveUntil = state.tick + 8 * hz
        state.fireAt = Math.min(state.fireAt, state.tick + flightCannonTicks(state))
      }
      state.score += pickup.kind === 'core' ? 40 : 65
      effect(state, 'collect', pickup)
      return false
    }
    if (dist < flightPickupRadius(state)) {
      pickup.x += (state.player.x - pickup.x) / dist * 220 / hz
      pickup.y += (state.player.y - pickup.y) / dist * 220 / hz
    }
    return pickup.y < FLIGHT_HEIGHT + 16
  })
}

/** Advance one 30 Hz tick. Menus and rendering never advance combat on their own. */
export function stepFlight(state: FlightState, input: FlightInput): FlightState {
  if (state.status !== 'running') return state
  state.tick++
  state.elapsed = state.tick / hz
  if (input.buy) buyFlightItem(state, input.buy)
  const { player, config } = state
  const magnitude = Math.hypot(input.x, input.y)
  if (Number.isFinite(magnitude)) {
    const scale = 1 / Math.max(1, magnitude)
    const speed = flightMoveSpeed(state)
    player.x = clamp(player.x + input.x * scale * speed / hz, 15, FLIGHT_WIDTH - 15)
    player.y = clamp(player.y + input.y * scale * speed / hz, 28, FLIGHT_HEIGHT - 22)
    player.bank += (input.x * scale - player.bank) * .28
  }
  state.effects = state.effects.filter(item => (item.age += 1 / hz) < (item.kind === 'pulse' || item.kind === 'bomb' ? .55 : .4))
  while (state.wave < config.waves.length && config.waves[state.wave].at <= state.elapsed) {
    launchWave(state, config.waves[state.wave++])
  }
  for (const enemy of state.enemies) {
    const next = enemyPosition(enemy, state.tick)
    enemy.bank = clamp((next.x - enemy.x) / 4, -1, 1)
    enemy.x = next.x
    enemy.y = next.y
    if (state.tick >= enemy.fireAt && enemy.y > 0 && enemy.y < FLIGHT_HEIGHT - 52) enemyFire(state, enemy)
  }
  if (input.pulse) {
    if (config.variant === 'plane-fight-arcade') dropBomb(state)
    else firePulse(state)
  }
  if (state.tick >= state.fireAt) fireCannons(state)
  fireFlightEquipment(state)
  advanceShots(state)
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && distance(enemy, player) < FLIGHT_HULL_RADIUS + enemy.radius) hitPilot(state)
  }
  state.enemies = state.enemies.filter(enemy => enemy.hp > 0 && enemy.y < FLIGHT_HEIGHT + enemy.radius)
  if (advanceFlightRadar(state)) hitPilot(state)
  if (player.hp > 0) advancePickups(state)
  if (player.hp <= 0) { state.status = 'lost'; state.reason = 'hull' }
  else if (getFlightProgress(state) >= config.goal.count && state.elapsed >= (config.goal.holdUntil ?? 0)) state.status = 'won'
  else if (state.elapsed >= config.durationSeconds) { state.status = 'lost'; state.reason = 'time' }
  return state
}

function course(dx: number, dy: number, braking = 1): Position {
  const scale = Math.max(braking, Math.hypot(dx, dy))
  return { x: dx / scale, y: dy / scale }
}

/** Public controls only: line up with a target, recover reachable supplies and break off for incoming fire. */
export function flightReferenceInput(state: FlightState): FlightInput {
  const { player } = state
  let target: Position = { x: FLIGHT_WIDTH / 2, y: 480 }
  let priority = -Infinity
  for (const enemy of state.enemies) {
    if (enemy.y > player.y - 25) continue
    const lead = Math.max(0, player.y - enemy.y - 17) / (shotSpeed + (isFlightBoss(enemy.kind) ? 0 : specs[enemy.kind].speed))
    const aim = enemyPosition(enemy, state.tick + lead * hz)
    const value = (isFlightBoss(enemy.kind) && state.config.goal.kind === 'commander' ? 900 : 0)
      + enemy.y * .36 - Math.abs(aim.x - player.x) * .4 - enemy.hp * .6
    if (value > priority) {
      priority = value
      const escortRun = isFlightBoss(enemy.kind) && (state.loadout.wingmen > 0 || state.loadout.missiles > 0)
      target = { x: aim.x, y: escortRun ? Math.max(300, Math.min(450, enemy.y + 250)) : 480 }
    }
  }
  let nearest = Infinity
  for (const pickup of state.pickups) {
    let wanted: boolean
    switch (pickup.kind) {
      case 'core': wanted = state.config.goal.kind === 'salvage'; break
      case 'power': wanted = player.weapon < 3; break
      case 'repair': wanted = player.hp < player.maxHp; break
      case 'bomb': wanted = state.bombs < FLIGHT_MAX_BOMBS; break
      case 'shield': wanted = state.loadout.shield < state.loadout.shieldCapacity; break
      case 'overdrive': wanted = state.loadout.overdriveUntil < state.tick + hz; break
    }
    const gap = distance(player, pickup)
    if (wanted && gap < nearest && (gap < 225 || state.config.goal.kind === 'salvage')) {
      nearest = gap
      target = { x: pickup.x, y: Math.min(580, pickup.y + 45) }
    }
  }
  const speed = flightMoveSpeed(state)
  const intended = course(target.x - player.x, target.y - player.y, speed / hz)
  const hazards = state.shots.filter(shot => shot.owner === 'enemy' && distance(shot, player) < 225)
  const traffic = state.enemies.filter(enemy => distance(enemy, player) < 190)
  const pulse = hazards.some(shot => distance(shot, player) < 52) || traffic.some(enemy => distance(enemy, player) < 45)
  const buy = flightReferencePurchase(state)
  const escape = flightRadarEscape(state)
  if (escape) return { ...escape, pulse, buy }
  if ((!hazards.length && !traffic.length) || state.tick + 6 < player.invulnerableUntil) return { ...intended, pulse, buy }
  // Evaluate a short horizon; a stationary pilot can choose a precise dodge even when already on target.
  let best = intended, bestCost = Infinity
  const choices = [intended, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
    course(1, 1), course(-1, 1), course(1, -1), course(-1, -1)]
  for (const next of choices) {
    let cost = distance(next, intended) * 10
    for (let i = 1; i <= 6; i++) {
      const seconds = i * .1
      const pos = { x: clamp(player.x + next.x * seconds * speed, 15, FLIGHT_WIDTH - 15),
        y: clamp(player.y + next.y * seconds * speed, 28, FLIGHT_HEIGHT - 22) }
      for (const shot of hazards) {
        const gap = Math.hypot(shot.x + shot.vx * seconds - pos.x, shot.y + shot.vy * seconds - pos.y)
        cost += Math.max(0, FLIGHT_HULL_RADIUS + shot.radius + 12 - gap) * (7 - i)
      }
      for (const enemy of traffic) {
        const gap = distance(enemyPosition(enemy, state.tick + seconds * hz), pos)
        cost += Math.max(0, enemy.radius + FLIGHT_HULL_RADIUS + 12 - gap) * (7 - i)
      }
    }
    if (cost < bestCost) { bestCost = cost; best = next }
  }
  return { ...best, pulse, buy }
}

export function runFlightReference(config: FlightConfig): FlightState {
  const state = createFlightState(config)
  while (state.status === 'running') stepFlight(state, flightReferenceInput(state))
  return state
}
