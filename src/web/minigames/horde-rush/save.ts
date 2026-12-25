// What the browser remembers: stars and records for each level, and battles that were left halfway.
import { AUTO_MODES, type AutoMode } from './autopilot'
import type { Battle, Saved } from './engine'
import { GRADES, asGrade, type Grade } from './grades'
import { MOVED, type LevelDef } from './levels'

const PLACE = 'pixel-repair-lab:minigames:horde-rush:', KEPT = 4
function read<T>(name: string, none: T): T {
  try { return JSON.parse(localStorage.getItem(PLACE + name) ?? 'null') ?? none } catch { return none }
}
function write(name: string, value: unknown) {
  try { localStorage.setItem(PLACE + name, JSON.stringify(value)) } catch { /* The visit goes on without it. */ }
}

export interface Best { stars: number; slain: number; /** Furthest wave, for free play. */ wave: number }
export type Records = { [place: string]: Best }
export const readRecords = () => read<Records>('records', {})
/** Keeps the better of the old and new result and returns it. */
export function noteRecord(place: string, now: Best): Best {
  const all = readRecords(), was = all[place]
  all[place] = was ? { stars: Math.max(was.stars, now.stars), slain: Math.max(was.slain, now.slain), wave: Math.max(was.wave, now.wave) } : now
  write('records', all)
  // Other tabs hear of it from the browser; the list of levels on this very page does not.
  try { dispatchEvent(new StorageEvent('storage', { key: PLACE + 'records' })) } catch { /* It reads them again when it is opened. */ }
  return all[place]
}

type Kept = { place: string; at: number; battle: Saved }[]
export function keepBattle(place: string, battle: Battle) {
  const rest = read<Kept>('battles', []).filter(k => k.place !== place).sort((a, b) => b.at - a.at).slice(0, KEPT - 1)
  write('battles', [{ place, at: Date.now(), battle: battle.pack() }, ...rest])
}
/** A level that has changed since cannot be taken up again: on another map the buildings would stand in lakes and on the road. */
export const goesOn = (o: Saved, def: LevelDef) =>
  o.v === 1 && o.waves === def.waves.length && o.wave > 0 && Array.isArray(o.buildings) && (o.map === undefined ? !MOVED.has(def.id) : o.map === def.map.seed)
export function keptBattle(place: string, def: LevelDef): Saved | null {
  const hit = read<Kept>('battles', []).find(k => k.place === place)?.battle
  return hit && goesOn(hit, def) ? hit : null
}
export function dropBattle(place: string) {
  const all = read<Kept>('battles', [])
  if (all.some(k => k.place === place)) write('battles', all.filter(k => k.place !== place))
}

/** The difficulty on which a level was left halfway, the latest one if there are several. */
export function keptGrade(level: number): Grade | undefined {
  const [last] = read<Kept>('battles', []).flatMap(k => GRADES.flatMap((g, i) => (k.place === level + g.mark ? [{ at: k.at, grade: i as Grade }] : []))).sort((a, b) => b.at - a.at)
  return last?.grade
}

/** What the stand-in was told to do holds for this visit, a reload in the middle of a battle included, but not for the next one. */
export function readAuto(): AutoMode {
  try { return AUTO_MODES.find(m => m === sessionStorage.getItem(PLACE + 'auto')) ?? 'off' } catch { return 'off' }
}
export function writeAuto(mode: AutoMode) {
  try { sessionStorage.setItem(PLACE + 'auto', mode) } catch { /* It holds until the page is left. */ }
}

/** Small choices that should still hold next time. */
export interface Prefs { speed: number; map: boolean; field: number; /** How hard the next level is to be. */ grade: Grade; /** The shop is folded away. */ fold: boolean }
export const readPrefs = (): Prefs => { const p = read<Partial<Prefs>>('prefs', {}); return { speed: 1, map: true, field: 1, fold: false, ...p, grade: asGrade(p.grade) } }
export const writePrefs = (p: Partial<Prefs>) => write('prefs', { ...readPrefs(), ...p })
