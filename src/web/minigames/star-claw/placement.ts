// Where a building may stand: anywhere in the zone around the own core that is free. A bad spot slides to the closest
// good one, and whoever does not care can let the base plan itself.
import { CORE_ZONE } from './content'
import type { Battle } from './engine'
import { H, W } from './maps'
import type { BuildDef, Side } from './types'

/** Free ground between two buildings, wide enough for a squad to file through. */
export const GAP = 1.8
const RIM = 2.6
export type Snag = 'far' | 'rock' | 'tight' | 'edge'

export const zoneOf = (battle: Battle, side: Side) => CORE_ZONE[battle.sides[side].core.level - 1]
export function canPlace(battle: Battle, side: Side, r: number, x: number, y: number, ignore = -1): Snag | null {
  const { core } = battle.sides[side], { rock } = battle.field
  if (x < RIM || y < RIM || x > W - RIM || y > H - RIM) return 'edge'
  if (Math.hypot(x - core.x, y - core.y) > zoneOf(battle, side)) return 'far'
  for (const s of battle.structs) if (s.alive && s.id !== ignore && Math.hypot(s.x - x, s.y - y) < s.r + r + GAP) return 'tight'
  for (let cy = Math.floor(y - r - 1); cy <= y + r + 1; cy++) for (let cx = Math.floor(x - r - 1); cx <= x + r + 1; cx++) {
    if (cx >= 0 && cy >= 0 && cx < W && cy < H && rock[cy * W + cx] && Math.hypot(cx + .5 - x, cy + .5 - y) < r + 1) return 'rock'
  }
  return null
}
/** The closest free spot to a wish, or null when the base is full. */
export function settle(battle: Battle, side: Side, r: number, x: number, y: number): [number, number] | null {
  // A wish outside the zone means its rim in that direction.
  const { core } = battle.sides[side], far = Math.hypot(x - core.x, y - core.y), zone = zoneOf(battle, side) - .05
  if (far > zone) { x = core.x + (x - core.x) / far * zone; y = core.y + (y - core.y) / far * zone }
  if (!canPlace(battle, side, r, x, y)) return [x, y]
  let best: [number, number] | null = null, near = Infinity
  // Circles around the wish, a step at a time; the first ring with a hit is close enough.
  for (let d = .5; d < 60 && !best; d += .5) {
    const steps = Math.max(8, Math.ceil(d * 6.3 / .7))
    for (let k = 0; k < steps; k++) {
      const a = k / steps * Math.PI * 2, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d
      if (canPlace(battle, side, r, px, py)) continue
      const cost = Math.hypot(px - core.x, py - core.y) * .01 + d
      if (cost < near) { near = cost; best = [px, py] }
    }
  }
  return best
}
/** How far in front of the core each kind likes to stand: towers first, camps behind them, halls at the back. */
const AHEAD: Record<BuildDef['kind'], number> = { tower: .8, camp: .42, hall: -.35 }
/** A sensible free spot for a building. */
export function suggest(battle: Battle, side: Side, def: BuildDef): [number, number] | null {
  const { core } = battle.sides[side], zone = zoneOf(battle, side), [ax, ay] = battle.field.ahead[side], hand = side && battle.field.mirrored ? -1 : 1
  const own = battle.structs.filter(s => s.alive && s.side === side && s.kind !== 'turret')
  let best: [number, number] | null = null, high = -Infinity
  // Seen from the core towards the enemy, so both bases grow alike.
  for (let along = -zone; along <= zone; along += 1.1) for (let across = -zone; across <= zone; across += 1.1) {
    const x = core.x + ax * along - ay * across * hand, y = core.y + ay * along + ax * across * hand
    if (canPlace(battle, side, def.r, x, y)) continue
    const ahead = along / zone, aside = Math.abs(across) / zone
    // Spread along the front, but leave the middle road open and stay in touch with the neighbours.
    let score = -Math.abs(ahead - AHEAD[def.kind]) * 2.4 - Math.abs(aside - .45) * .5
    let close = Infinity
    for (const s of own) { const d = Math.hypot(s.x - x, s.y - y) - s.r - def.r; if (d < close) close = d; if (s.def?.kind === def.kind && d < 5) score -= .1 }
    score -= Math.min(6, Math.max(0, close - GAP)) * .06
    if (score > high) { high = score; best = [x, y] }
  }
  return best
}
