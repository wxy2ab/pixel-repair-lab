// The Tower of Years, stacked from sculpted pieces: the ground floor, a course for every season somebody carved, a gallery
// above every fourth, and the lantern room on top. Each floor is a little smaller than the one it stands on, so that the
// tower may grow for ever, and everybody can see it grow, without ever passing the great tree.
import { FLOOR } from '../works'

const FOOT = 1.9, DECK = .14, SHRINK = .94, JOINTS = ['spring', 'summer', 'autumn', 'winter'] as const
export const COURSE = .42
/** Below this size nobody can see what is written on a course, so it is left out. */
const FINE = .45
/** Where course number `i` lies, counted from 0: how high above the ground, and how large. The roof sits where the next one would. */
export function courseAt(i: number): { y: number; s: number } { const s = SHRINK ** Math.floor(i / FLOOR); return { y: FOOT + (FLOOR * COURSE + DECK) * (1 - s) / (1 - SHRINK) + i % FLOOR * COURSE * s, s } }
export type Layer = { j: string; y: number; s: number; turn: number }
/** One course in the colours of its season. Each is turned a little further, so that windows and writing wind upwards. */
export function course(i: number, season: number): Layer[] { const { y, s } = courseAt(i), j = JOINTS[season] ?? JOINTS[0], turn = i % 8 * 45; return [{ j, y, s, turn }, ...s < FINE ? [] : [{ j: j + '2', y, s, turn }]] }
/** Everything but the roof. `seasons` has a digit for every course, the lowest first. */
export function layers(seasons: string): Layer[] {
  const list: Layer[] = [{ j: 'foot', y: 0, s: 1, turn: 0 }]
  for (let i = 0; i < seasons.length; i++) {
    list.push(...course(i, +seasons[i])); if (i % FLOOR < FLOOR - 1) continue
    const { y, s } = courseAt(i), top = y + COURSE * s; list.push({ j: 'deck', y: top, s, turn: 0 }); if (new Set(seasons.slice(i - FLOOR + 1, i + 1)).size === FLOOR) list.push({ j: 'gala', y: top, s, turn: 0 })
  }
  return list
}
