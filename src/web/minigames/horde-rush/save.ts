// What the browser remembers: stars and records for each level, and battles that were left halfway.
import { AUTO_MODES, type AutoMode } from './autopilot'
import type { Battle, Saved } from './engine'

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
  return all[place]
}

type Kept = { place: string; at: number; battle: Saved }[]
export function keepBattle(place: string, battle: Battle) {
  const rest = read<Kept>('battles', []).filter(k => k.place !== place).sort((a, b) => b.at - a.at).slice(0, KEPT - 1)
  write('battles', [{ place, at: Date.now(), battle: battle.pack() }, ...rest])
}
export function keptBattle(place: string, waves: number): Saved | null {
  const hit = read<Kept>('battles', []).find(k => k.place === place)?.battle
  // A level that has changed since cannot be taken up again.
  return hit?.v === 1 && hit.waves === waves && hit.wave > 0 && Array.isArray(hit.buildings) ? hit : null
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
export interface Prefs { speed: number; map: boolean; field: number }
export const readPrefs = (): Prefs => ({ speed: 1, map: true, field: 1, ...read<Partial<Prefs>>('prefs', {}) })
export const writePrefs = (p: Partial<Prefs>) => write('prefs', { ...readPrefs(), ...p })
