// How large a tower stands on the field, by how far it has come. Every upgrade adds to its body as well as to its fire. This is only
// a look: reach, range and the point the rules shoot from stay with the engine.
import type { Tower } from './engine'

export interface Size { wide: number; high: number; pad: number }
/** Levels one to four, then a specialised tower. */
export const TOWER_RANKS = 5
const WIDE = [1.18, 1.25, 1.31, 1.38, 1.47]
const HIGH = [1.2, 1.3, 1.4, 1.5, 1.62]
/** The footing grows along, or the walls would hang over its rim. */
const PAD = [1.04, 1.09, 1.14, 1.2, 1.28]
/** Tops of spires stay below this, in metres: any higher and they would hide the road behind them. */
export const TALLEST = 4.5
/** A slim tower may still not get broader without getting taller: it would look squashed. */
const SLIM = .92

export const rankOf = (t: Pick<Tower, 'level' | 'spec'>) => (t.spec ? TOWER_RANKS : t.level) - 1
/** top: height of the model at this rank, as it was sculpted. */
export function towerSize(rank: number, top: number): Size {
  const r = Math.max(0, Math.min(TOWER_RANKS - 1, rank)), wide = WIDE[r]
  return { wide, high: Math.max(wide * SLIM, Math.min(HIGH[r], TALLEST / top)), pad: PAD[r] }
}
export const mixSize = (a: Size, b: Size, k: number): Size =>
  ({ wide: a.wide + (b.wide - a.wide) * k, high: a.high + (b.high - a.high) * k, pad: a.pad + (b.pad - a.pad) * k })
