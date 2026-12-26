// What the browser remembers: stars and records for each level, and battles that were left halfway.
import { AUTO_MODES, type AutoMode } from './autopilot'
import type { Battle, Saved } from './engine'
import type { LevelDef } from './levels'
import { fittingQuality } from '../interstellar-defense/quality'
import type { Quality } from '../interstellar-defense/scene/stage'
import { miniGameWasCleared } from '../../progressGeneration'

const PLACE = 'pixel-repair-lab:minigames:kingdom-guardian:', KEPT = 4
function read<T>(name: string, none: T): T {
  try { return JSON.parse(localStorage.getItem(PLACE + name) ?? 'null') ?? none } catch { return none }
}
function write(name: string, value: unknown) {
  try { localStorage.setItem(PLACE + name, JSON.stringify(value)) } catch { /* The visit goes on without it. */ }
}

export interface Best { stars: number; slain: number; /** Furthest wave, for free play. */ wave: number; /** The longest chain of feats, and the most foes to each of ours in a battle that was won. */ chain?: number; odds?: number }
export type Records = { [place: string]: Best }
export const readRecords = () => read<Records>('records', {})
/** Keeps the better of the old and new result and returns it. */
export function noteRecord(place: string, now: Best): Best {
  const all = readRecords(), was = all[place]
  all[place] = was ? { stars: Math.max(was.stars, now.stars), slain: Math.max(was.slain, now.slain), wave: Math.max(was.wave, now.wave), chain: Math.max(was.chain ?? 0, now.chain ?? 0), odds: Math.max(was.odds ?? 0, now.odds ?? 0) } : now
  write('records', all)
  return all[place]
}

type Kept = { place: string; at: number; battle: Saved }[]
/** Whoever clears his progress in the hall has the hall load itself afresh. A battle that is shown there must not come back on the way out. */
const cleared = () => window.parent !== window && miniGameWasCleared('kingdom-guardian')
export function keepBattle(place: string, battle: Battle) {
  if (cleared()) return
  const rest = read<Kept>('battles', []).filter(k => k.place !== place).sort((a, b) => b.at - a.at).slice(0, KEPT - 1)
  write('battles', [{ place, at: Date.now(), battle: battle.pack() }, ...rest])
}
/** A level that has changed since cannot be taken up again: on another map the buildings would stand in lakes and on the road. */
export const goesOn = (o: Saved, def: LevelDef) =>
  o.v === 1 && o.waves === def.waves.length && o.wave > 0 && Array.isArray(o.buildings) && o.map === def.map.seed
export function keptBattle(place: string, def: LevelDef): Saved | null {
  const hit = read<Kept>('battles', []).find(k => k.place === place)?.battle
  return hit && goesOn(hit, def) ? hit : null
}
export function dropBattle(place: string) {
  const all = read<Kept>('battles', [])
  if (all.some(k => k.place === place)) write('battles', all.filter(k => k.place !== place))
}

/** What the stand-in was told to do holds for this visit, a reload in the middle of a battle included, but not for the next one. */
export function readAuto(): AutoMode {
  try { return AUTO_MODES.find(m => m === sessionStorage.getItem(PLACE + 'auto')) ?? 'off' } catch { return 'off' }
}
export function writeAuto(mode: AutoMode) {
  try { sessionStorage.setItem(PLACE + 'auto', mode) } catch { /* It holds until the page is left. */ }
}

/** Small choices that should still hold next time. */
export interface Prefs { speed: number; map: boolean; field: number; /** The shop is folded away. */ fold: boolean; quality: Quality }
export const readPrefs = (): Prefs => ({ speed: 1, map: true, field: 1, fold: false, quality: fittingQuality(), ...read<Partial<Prefs>>('prefs', {}) })
export const writePrefs = (p: Partial<Prefs>) => write('prefs', { ...readPrefs(), ...p })
