// Where somebody stands in the campaigns: stars, what was played last and what comes next. Nothing is ever locked.
import type { LevelRecord } from '../../../src/web/minigames/star-claw/save'
import { LEVEL_COUNT } from '../../../src/web/minigames/star-claw/levels'
import { part } from '../store'
import { CHAPTERS, chapterOf, type Chapter, type ChapterId } from './stories'

export type Levels = Record<number, LevelRecord>
export const journey = part<{ last: number; seen: ChapterId[] }>('campaign', () => ({ last: 0, seen: [] }))
/** The battle that was begun last, or 0. */
export const lastPlayed = () => { const { last } = journey.read(); return Number.isInteger(last) && last > 0 && last <= LEVEL_COUNT ? last : 0 }
export const setOut = (n: number) => { journey.write({ last: n }) }
export const heard = (id: ChapterId) => { const { seen } = journey.read(); return Array.isArray(seen) && seen.includes(id) }
export const hear = (id: ChapterId) => { if (!heard(id)) { const { seen } = journey.read(); journey.write({ seen: [...Array.isArray(seen) ? seen : [], id] }) } }

export const range = ({ from, to }: Pick<Chapter, 'from' | 'to'>) => Array.from({ length: to - from + 1 }, (_, k) => from + k)
export function tally(levels: Levels, chapter: Pick<Chapter, 'from' | 'to'> = { from: 1, to: LEVEL_COUNT }) {
  const all = range(chapter)
  return { stars: all.reduce((sum, n) => sum + (levels[n]?.stars ?? 0), 0), most: all.length * 3, won: all.filter(n => levels[n]).length, battles: all.length }
}
/** What to play next: the last battle until it is won, then on along its own chapter, then whatever is open elsewhere, and in the end wherever a star is missing. */
export function recommended(levels: Levels, last = 0): number | null {
  if (last && !levels[last]) return last
  const here = chapterOf(last || 1), k = CHAPTERS.indexOf(here), own = range(here)
  const order = [...own.filter(n => n > last), ...own.filter(n => n <= last), ...[...CHAPTERS.slice(last ? k + 1 : 1), ...CHAPTERS.slice(0, last ? k : 0)].flatMap(range)]
  return order.find(n => !levels[n]) ?? order.find(n => levels[n].stars < 3) ?? null
}
