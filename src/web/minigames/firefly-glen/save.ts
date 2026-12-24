// What this device remembers: stars, settings, the valleys in progress and the photo album.
import { annalsId } from './annals'
import { revive, type Entry, type Glen } from './glen'
import type { Eye, Quality } from './view/stage'
import type { LandId } from './world'

const KEY = 'pixel-repair-lab:firefly-glen', ALBUM = 12
export type Finish = 'auto' | Quality
export type Kept = { levels: Record<number, { stars: number; days: number }>; speed: number; autoVisits: boolean; autoWatch: boolean; finish: Finish; /** What automatic choice settled on after the picture stuttered. */ settled: Quality | ''; seen: string[] }
/** A picture and the line of the chronicle it belongs to; the player's own pictures have none. */
export type Photo = { id: number; day: number; season: number; hour: number; words: Pick<Entry, 'key' | 'who' | 'more'> | null; src: string; eye?: Eye; chapter?: number; person?: string; land?: LandId }
/** One mounted valley owns one set of callbacks. An outgoing game can never save into its successor's album. */
export type GlenSaves = {
  readKept: typeof readKept; keep: typeof keep; record: typeof record
  readValley: typeof readValley; keepValley: typeof keepValley
  readAlbum: typeof readAlbum; keepPhoto: typeof keepPhoto; dropPhoto: typeof dropPhoto
}

const blank = (): Kept => ({ levels: {}, speed: 1, autoVisits: true, autoWatch: true, finish: 'auto', settled: '', seen: [] })
const read = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } }
const write = (key: string, value: unknown): boolean => { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } }
export function readKept(): Kept { const raw = read(KEY) as Partial<Kept> | null; return raw && typeof raw === 'object' ? { ...blank(), ...raw, levels: { ...raw.levels }, seen: Array.isArray(raw.seen) ? raw.seen : [] } : blank() }
export const keep = (change: Partial<Kept>) => { write(KEY, { ...readKept(), ...change }) }
/** Keeps the most stars and the fewest days. */
export function record(n: number, stars: number, days: number) { const { levels } = readKept(), was = levels[n]; keep({ levels: { ...levels, [n]: { stars: Math.max(stars, was?.stars ?? 0), days: Math.min(days, was?.days ?? Infinity) } } }) }

/** The free valley is kept apart from the chapter somebody is in the middle of. */
const slot = (chapter: number) => KEY + (chapter ? ':chapter' : ':valley')
export function readValley(chapter: number): Glen | null {
  try { const g = revive(read(slot(chapter))); return g && g.chapter === chapter ? g : null } catch { return null }
}
export function keepValley(g: Glen) { write(slot(g.chapter), { ...g, ...(g.chapter ? {} : { annalsId: annalsId(g) }), events: [] }) }
export function dropValley(chapter: number) { try { localStorage.removeItem(slot(chapter)) } catch { /* Nothing was kept. */ } }

export function readAlbum(): Photo[] { const list = read(KEY + ':album'); return Array.isArray(list) ? (list as Photo[]).filter(p => p && typeof p.src === 'string' && p.src.startsWith('data:image/')) : [] }
/** Adds a picture. When there is no more room the oldest go first, and those the player took go last. */
export function keepPhoto(photo: Omit<Photo, 'id'>): { list: Photo[]; id: number } {
  const was = readAlbum(), id = Math.max(0, ...was.map(p => p.id)) + 1, list = [...was, { ...photo, id }], shed = () => { const i = list.findIndex(p => p.words && p.id !== id); list.splice(Math.max(0, i), 1) }
  while (list.length > ALBUM) shed(); while (list.length && !write(KEY + ':album', list)) shed()
  return { list, id }
}
export function dropPhoto(id: number): Photo[] { const list = readAlbum().filter(p => p.id !== id); write(KEY + ':album', list); return list }
