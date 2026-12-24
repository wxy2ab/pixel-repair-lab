// Stars, records and preferences on this device.
import type { FreeSetup } from './levels'

const key = 'pixel-repair-lab:flying-dragon-legion'
export interface LevelRecord { stars: number; seconds: number }
export interface Saved { levels: Record<number, LevelRecord>; speed: number; free: FreeSetup }
const blank = (): Saved => ({ levels: {}, speed: 1, free: { side: 0, map: 'bridges', mirror: false, twist: 'none', band: 'medium' } })
export function readSave(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Saved> | null
    return raw && typeof raw === 'object' ? { ...blank(), ...raw, levels: { ...raw.levels }, free: { ...blank().free, ...raw.free } } : blank()
  } catch { return blank() }
}
export function writeSave(change: Partial<Saved>) {
  try { localStorage.setItem(key, JSON.stringify({ ...readSave(), ...change })) } catch { /* Records then last for this visit. */ }
}
/** Keeps the most stars and the quickest win. */
export function record(n: number, stars: number, seconds: number): { best: LevelRecord; before?: LevelRecord } {
  const { levels } = readSave(), before = levels[n]
  const best = { stars: Math.max(stars, before?.stars ?? 0), seconds: Math.min(seconds, before?.seconds ?? Infinity) }
  writeSave({ levels: { ...levels, [n]: best } })
  return { best, before }
}
export const readStars = (): Record<number, number> => Object.fromEntries(Object.entries(readSave().levels).map(([n, r]) => [n, r.stars]))
