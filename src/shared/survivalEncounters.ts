import type { Position } from './types'
import type { SurvivalEnemy, SurvivalState } from './survival'
import { survivalGearStats } from './survivalGear'

export type RangedDrone = 'gunner' | 'volley' | 'bomber'
export type SurvivalEncounter = { fromWave: number; every: number; units: RangedDrone[] }
export type SurvivalBatteryPost = Position & { wave: number }
export type SurvivalThreat = Position & {
  id: number; sourceId: number; kind: 'bolt' | 'fan' | 'blast' | 'artillery'; phase: 'warning' | 'active'
  from: Position; to: Position; radius: number; startTick: number; fireTick: number; endTick: number
  damage: number; hit: boolean
}

const standard: SurvivalEncounter[] = [
  { fromWave: 2, every: 10, units: ['gunner'] },
  { fromWave: 4, every: 9, units: ['gunner', 'volley'] },
  { fromWave: 6, every: 8, units: ['gunner', 'volley', 'bomber'] },
]

const patterns = {
  gunner: { kind: 'bolt', windup: 15, duration: 30, travel: 435, radius: 6, reload: 94, standoff: 205 },
  volley: { kind: 'fan', windup: 20, duration: 33, travel: 370, radius: 5, reload: 128, standoff: 170 },
  bomber: { kind: 'blast', windup: 28, duration: 5, travel: 0, radius: 56, reload: 169, standoff: 260 },
} as const
const activeLimit = { easy: 2, medium: 3, hard: 4 } as const

export const SURVIVAL_BATTERY_RADIUS = 25

export function deploySurvivalBatteries(state: SurvivalState) {
  for (const post of state.config.batteries ?? []) {
    if (post.wave !== state.wave) continue
    const tier = { easy: 0, medium: 1, hard: 2 }[state.difficulty]
    const maxHp = 55 + state.wave * 7 + tier * 22
    state.enemies.push({
      id: ++state.nextId, kind: 'battery', x: post.x, y: post.y, hp: maxHp, maxHp, armor: 2 + tier,
      speed: 0, radius: SURVIVAL_BATTERY_RADIUS, attack: 8 + tier * 4 + Math.floor(state.wave / 3),
      hitAt: -10, dashing: false, fireAt: state.tick + 85,
    })
  }
}

/** The gun fixes the impact point at lock-on, even when the pilot is far off-screen. */
export function aimSurvivalBattery(state: SurvivalState, enemy: SurvivalEnemy) {
  if (state.tick < (enemy.fireAt ?? 0)) return
  const from = { x: enemy.x, y: enemy.y }
  const to = { x: state.player.x, y: state.player.y }
  const fireTick = state.tick + 46
  enemy.chargeAngle = Math.atan2(to.y - from.y, to.x - from.x)
  enemy.aimUntil = fireTick
  enemy.fireAt = fireTick + { easy: 300, medium: 245, hard: 205 }[state.difficulty]
  state.threats.push({ ...from, id: ++state.nextId, sourceId: enemy.id, kind: 'artillery', phase: 'warning',
    from, to, radius: 74, startTick: state.tick, fireTick, endTick: fireTick + 4, damage: enemy.attack, hit: false })
}

export function isRangedDrone(kind: SurvivalEnemy['kind']): kind is RangedDrone {
  return kind === 'gunner' || kind === 'volley' || kind === 'bomber'
}

export function nextRangedDrone(state: SurvivalState): RangedDrone | undefined {
  const schedule = state.config.encounters ?? standard
  let stage: SurvivalEncounter | undefined
  for (const entry of schedule) {
    if (entry.fromWave <= state.wave && (!stage || entry.fromWave > stage.fromWave)) stage = entry
  }
  const ordinal = state.spawned + 1
  if (!stage || ordinal % stage.every !== 0) return
  let present = 0
  for (const enemy of state.enemies) if (isRangedDrone(enemy.kind)) present++
  if (present >= activeLimit[state.difficulty]) return
  return stage.units[(ordinal / stage.every - 1) % stage.units.length]
}

export function takeSurvivalHit(state: SurvivalState, damage: number) {
  const pilot = state.player
  if (pilot.hp <= 0 || state.elapsed - pilot.hitAt < 1) return false
  const incoming = Math.max(1, damage - survivalGearStats(state).armor)
  const absorbed = state.buffs.barrier > state.tick ? Math.min(state.shield, incoming) : 0
  state.shield -= absorbed
  if (absorbed && state.shield === 0) state.buffs.barrier = 0
  pilot.hp = Math.max(0, pilot.hp - (incoming - absorbed))
  pilot.hitAt = state.elapsed
  state.effects.push({ kind: 'hurt', tick: state.tick, x: pilot.x, y: pilot.y, blocked: absorbed === incoming })
  return true
}

/** Ranged drones stop for their windup. Every ray or impact marker locks its aim at the start. */
export function rangedTravel(state: SurvivalState, enemy: SurvivalEnemy, kind: RangedDrone, distance: number, step: number) {
  const pattern = patterns[kind]
  if (state.tick < (enemy.aimUntil ?? 0)) return 0
  if (distance <= (kind === 'bomber' ? 350 : pattern.travel - 28) && state.tick >= (enemy.fireAt ?? 0)
    && state.threats.length <= 9) {
    enemy.aimUntil = state.tick + pattern.windup
    enemy.fireAt = enemy.aimUntil + pattern.reload
    const angle = Math.atan2(state.player.y - enemy.y, state.player.x - enemy.x)
    const from = { x: enemy.x, y: enemy.y }
    for (const spread of kind === 'volley' ? [-.26, 0, .26] : [0]) {
      const to = kind === 'bomber' ? { x: state.player.x, y: state.player.y } : {
        x: from.x + Math.cos(angle + spread) * pattern.travel, y: from.y + Math.sin(angle + spread) * pattern.travel,
      }
      state.threats.push({ ...from, id: ++state.nextId, sourceId: enemy.id, kind: pattern.kind, phase: 'warning',
        from, to, radius: pattern.radius, startTick: state.tick, fireTick: enemy.aimUntil, endTick: enemy.aimUntil + pattern.duration,
        damage: Math.max(2, Math.round(enemy.attack * (kind === 'bomber' ? 1 : .67))), hit: false })
    }
    return 0
  }
  // Stay in firing range but allow a pursuing pilot to catch and defeat the shooter.
  if (distance < pattern.standoff - 55) return -step * .4
  return Math.max(0, Math.min(step, distance - pattern.standoff))
}

function distanceToSegment(point: Position, x: number, y: number, end: Position) {
  const dx = end.x - x, dy = end.y - y
  const fraction = Math.max(0, Math.min(1, ((point.x - x) * dx + (point.y - y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(point.x - x - fraction * dx, point.y - y - fraction * dy)
}

export function threatClearance(point: Position, threat: SurvivalThreat) {
  if (threat.kind === 'blast' || threat.kind === 'artillery') return Math.hypot(point.x - threat.to.x, point.y - threat.to.y) - threat.radius
  return distanceToSegment(point, threat.x, threat.y, threat.to) - threat.radius
}

export function stepSurvivalThreats(state: SurvivalState, pilotRadius: number) {
  state.threats = state.threats.filter(threat => {
    if (state.tick > threat.endTick) return false
    if (threat.phase === 'warning') {
      if (!state.enemies.some(enemy => enemy.id === threat.sourceId && enemy.hp > 0)) return false
      if (state.tick < threat.fireTick) return true
      threat.phase = 'active'
    }
    const reach = threat.radius + pilotRadius
    if (threat.kind === 'blast' || threat.kind === 'artillery') {
      threat.x = threat.to.x
      threat.y = threat.to.y
      if (!threat.hit && Math.hypot(state.player.x - threat.x, state.player.y - threat.y) <= reach) {
        takeSurvivalHit(state, threat.damage)
        threat.hit = true
      }
    } else {
      const x = threat.x, y = threat.y
      const fraction = (state.tick - threat.fireTick) / (threat.endTick - threat.fireTick)
      threat.x = threat.from.x + (threat.to.x - threat.from.x) * fraction
      threat.y = threat.from.y + (threat.to.y - threat.from.y) * fraction
      if (distanceToSegment(state.player, x, y, threat) <= reach) {
        takeSurvivalHit(state, threat.damage)
        return false
      }
    }
    return true
  })
}
