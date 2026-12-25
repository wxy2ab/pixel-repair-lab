import type { Battle } from '../../src/web/minigames/horde-rush/engine'
import { GRADES, type Grade, type Marks } from '../../src/web/minigames/horde-rush/grades'
import { marksIn, type AchievementBook } from './achievements'
import { isTrial } from './trials'

export interface Report {
  stars: number
  slain: number
  seconds: number
  corePercent: number
  autoUsed: boolean
  goldUsed: boolean
  at: number
}

// Keep the figures of one real victory together, separate from campaign unlocks. Every difficulty has its own.
const key = (id: number, grade: Grade) => 'horde-rush:' + (globalThis.location?.protocol === 'file:' ? 'offline' : 'web') + ':report:' + id + GRADES[grade].mark

export function readReport(id: number, grade: Grade = 0): Report | undefined {
  try {
    const r: Report | null = JSON.parse(localStorage.getItem(key(id, grade)) ?? 'null')
    if (r && Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 3 &&
        Number.isInteger(r.slain) && r.slain >= 0 && Number.isFinite(r.seconds) && r.seconds >= 0 &&
        Number.isFinite(r.corePercent) && r.corePercent > 0 && r.corePercent <= 100 &&
        Number.isFinite(r.at) && r.at > 0 && typeof r.autoUsed === 'boolean' && r.goldUsed === false) return r
  } catch { /* Missing storage and unreadable reports should never lock a mission. */ }
}

/** The stars won at a stop of the map on each difficulty. Trials keep them in their reports, missions in the book. */
export const marksAt = (book: AchievementBook, id: number): Marks =>
  isTrial(id) ? [readReport(id)?.stars ?? 0, readReport(id, 1)?.stars ?? 0, readReport(id, 2)?.stars ?? 0] : marksIn(book, id)

export function improves(next: Report, best?: Report) {
  if (!next.stars || next.goldUsed) return false
  if (!best) return true
  if (next.stars !== best.stars) return next.stars > best.stars
  if (next.corePercent !== best.corePercent) return next.corePercent > best.corePercent
  if (next.autoUsed !== best.autoUsed) return !next.autoUsed
  if (next.seconds !== best.seconds) return next.seconds < best.seconds
  return next.slain > best.slain
}

export function recordReport(b: Battle, flags: Pick<Report, 'autoUsed' | 'goldUsed'>) {
  const { id, grade = 0 } = b.level
  const previous = b.level.endless ? undefined : readReport(id, grade)
  const current: Report = {
    stars: b.stars, slain: b.tally.slain, seconds: Math.round(b.clock),
    corePercent: Math.ceil(Math.max(0, b.core.hp) / b.core.max * 100),
    autoUsed: flags.autoUsed, goldUsed: flags.goldUsed, at: Date.now(),
  }
  let improved = false
  if (b.phase === 'won' && !b.level.endless && improves(current, previous)) {
    try { localStorage.setItem(key(id, grade), JSON.stringify(current)); improved = true }
    catch { if (typeof window !== 'undefined') window.dispatchEvent(new Event('horde-rush-storage-error')) }
  }
  return { current, previous, improved }
}
