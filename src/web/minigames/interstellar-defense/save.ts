// Preferences and records on this device.
import { BANDS } from './bands'
import type { Duties } from './commander'
import { RACES } from './content'
import { MAPS } from './maps'
import { TASK_COUNT } from './tasks'
import type { RaceId } from './types'

const key = 'pixel-repair-lab:interstellar-defense'
export interface FreeSetup { race: RaceId; foe: RaceId; map: string; band: string }
export interface LevelRecord { stars: number; seconds: number; /** That time was reached with the chest: it only stands until there is an honest one. */ chest?: true }
export interface Saved {
  speed: number
  /** How much is drawn, once the player has chosen it. */
  quality?: number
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
export const blankSave = (): Saved => ({ speed: 1, free: { race: 'human', foe: 'swarm', map: 'causeway', band: 'cadet' }, duties: { base: false, sites: false, tactics: false, crews: false }, taught: false, best: {}, levels: {} })
const has = (list: readonly { id: string }[], id: unknown) => list.some(o => o.id === id), isMap = (raw: unknown): raw is Record<string, unknown> => !!raw && typeof raw === 'object' && !Array.isArray(raw)
/** Longer than any battle can be, in seconds. */
const LONGEST = 36_000
/** Levels of a save, whoever has written it, with everything left out that cannot be. */
export function soundLevels(raw: unknown): Record<number, LevelRecord> {
  const levels: Record<number, LevelRecord> = {}
  if (isMap(raw)) for (const [key, o] of Object.entries(raw as Record<string, Partial<LevelRecord> | null>)) {
    const n = Number(key), stars = o?.stars, seconds = o?.seconds
    if (Number.isInteger(n) && n >= 1 && n <= TASK_COUNT && Number.isInteger(stars) && stars! >= 1 && stars! <= 3 && typeof seconds === 'number' && seconds > 0 && seconds < LONGEST) levels[n] = { stars: stars!, seconds, ...o!.chest === true && { chest: true } }
  }
  return levels
}
export function soundBest(raw: unknown): Record<string, number> {
  const best: Record<string, number> = {}
  if (isMap(raw)) for (const [band, seconds] of Object.entries(raw)) if (has(BANDS, band) && typeof seconds === 'number' && seconds > 0 && seconds < LONGEST) best[band] = seconds
  return best
}
/** Of a damaged setup every part that can still be used. */
function soundFree(raw: unknown): FreeSetup {
  const { free } = blankSave()
  if (!isMap(raw)) return free
  const { race, foe, map, band, ...more } = raw
  return { ...more, race: has(RACES, race) ? race as RaceId : free.race, foe: has(RACES, foe) ? foe as RaceId : free.foe, map: has(MAPS, map) ? map as string : free.map, band: has(BANDS, band) ? band as string : free.band }
}
/** What could not be stored. It lasts for this visit. */
let loose: Partial<Saved> | null = null
export const saveTrouble = () => loose !== null
export function readSave(): Saved {
  if (loose) return { ...blankSave(), ...structuredClone(loose) }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Saved> | null, plain = blankSave()
    if (!isMap(raw)) return plain
    // A page has to open whatever it finds here. The speed goes up to three; 0 or a word would stop the battle.
    const speed = [1, 2, 3].includes(raw.speed as number) ? raw.speed as number : plain.speed, quality = [0, 1, 2, 3].includes(raw.quality as number) ? raw.quality : undefined
    return { ...plain, ...raw, speed, quality, taught: raw.taught === true, free: soundFree(raw.free), duties: { ...plain.duties, ...raw.duties }, best: soundBest(raw.best), levels: soundLevels(raw.levels) }
  } catch { return blankSave() }
}
export function writeSave(change: Partial<Saved>) {
  const all = { ...readSave(), ...change }
  try { localStorage.setItem(key, JSON.stringify(all)); loose = null } catch { loose = all }
}
/** Steps of the battle add up to something like 5.9999999. */
const tidy = (seconds: number) => Math.round(seconds * 100) / 100
/** Keeps the most stars and the quickest win of a level, which may come from two battles. Returns the record before this one. Whoever has opened the chest gets on in the
 * story all the same, but no time to be proud of. */
export function recordLevel(n: number, stars: number, seconds: number, chest = false): LevelRecord | undefined {
  const { levels } = readSave(), before = levels[n] as LevelRecord | undefined, now: LevelRecord = { stars, seconds: tidy(seconds), ...chest && { chest: true } }
  writeSave({ levels: { ...levels, [n]: before ? better(before, now) : now } })
  return before
}
/** Of two records of one level the better half of each. An honest time comes before every one that was reached with the chest. */
export function better(a: LevelRecord, b: LevelRecord): LevelRecord {
  const { seconds, chest } = !a.chest === !b.chest ? a.seconds <= b.seconds ? a : b : a.chest ? b : a
  return { stars: Math.max(a.stars, b.stars), seconds, ...chest && { chest } }
}
const GALLERY = 'pixel-repair-lab:mini-campaign:won:mini-interstellar-defense-'
/** The list of levels in the gallery keeps marks of its own, which only a battle inside the gallery would set. This sets those that are missing, for everything that has been won here. */
export function tellGallery() {
  try { for (const n of Object.keys(readSave().levels)) { const mark = GALLERY + n.padStart(2, '0'); if (localStorage.getItem(mark) === null) localStorage.setItem(mark, '1') } } catch { /* The stars are safe all the same. */ }
}
/** Takes those marks away: with the progress they stand for they have to go as well. */
export function forgetGallery() { try { for (let n = 1; n <= TASK_COUNT; n++) localStorage.removeItem(GALLERY + String(n).padStart(2, '0')) } catch { /* Then there are none. */ } }
/** Keeps the quickest win. Returns the time to beat before this one. */
export function record(band: string, seconds: number): number | undefined {
  const { best } = readSave(), before = best[band]
  if (!(before <= seconds)) writeSave({ best: { ...best, [band]: tidy(seconds) } })
  return before
}
