// Preferences and records on this device.
import type { Duties } from './commander'
import type { RaceId } from './types'

const key = 'pixel-repair-lab:star-claw'
/** Stands for a level that was won without an official time: in the standalone edition, with the hidden chest open. */
export const NO_TIME = 5999
export interface FreeSetup { race: RaceId; foe: RaceId; map: string; band: string }
export interface LevelRecord { stars: number; seconds: number }
export interface Saved {
  speed: number
  free: FreeSetup
  /** What the steward looks after. */
  duties: Duties
  /** Whether the opening hints are done with. */
  taught: boolean
  /** Quickest win per difficulty of a free battle, in seconds. */
  best: Record<string, number>
  /** Most stars and quickest win of every level. */
  levels: Record<number, LevelRecord>
}
const blank = (): Saved => ({ speed: 1, free: { race: 'human', foe: 'swarm', map: 'rift', band: 'cadet' }, duties: { base: false, sites: false, tactics: false }, taught: false, best: {}, levels: {} })
export function readSave(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Saved> | null, plain = blank()
    return raw && typeof raw === 'object' ? { ...plain, ...raw, free: { ...plain.free, ...raw.free }, duties: { ...plain.duties, ...raw.duties }, best: { ...raw.best }, levels: { ...raw.levels } } : plain
  } catch { return blank() }
}
export function writeSave(change: Partial<Saved>) {
  try { localStorage.setItem(key, JSON.stringify({ ...readSave(), ...change })) } catch { /* Then they last for this visit. */ }
}
/** Steps of the battle add up to something like 5.9999999. */
const tidy = (seconds: number) => Math.round(seconds * 100) / 100
/** Keeps the most stars and the quickest win of a level, which may come from two battles. Returns the record before this one. */
export function recordLevel(n: number, stars: number, seconds: number): LevelRecord | undefined {
  const { levels } = readSave(), before = levels[n] as LevelRecord | undefined
  writeSave({ levels: { ...levels, [n]: { stars: Math.max(stars, before?.stars ?? 0), seconds: Math.min(tidy(seconds), before?.seconds ?? Infinity) } } })
  return before
}
/** Keeps the quickest win. Returns the time to beat before this one. */
export function record(band: string, seconds: number): number | undefined {
  const { best } = readSave(), before = best[band]
  if (!(before <= seconds)) writeSave({ best: { ...best, [band]: tidy(seconds) } })
  return before
}
