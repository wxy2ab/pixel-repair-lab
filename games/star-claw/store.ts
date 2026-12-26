// Everything the game keeps on this device. Small things lie in localStorage under one versioned name each, whole battles in
// IndexedDB. The stars of the campaign and the preferences of the mini game stay where they have always been (`save.ts` of the
// battle), so both ways into the game share them.
import { fits, pack, read, unpack, write, type Snapshot } from '../../src/web/minigames/star-claw/snapshot'
import { NO_TIME, readSave, writeSave, type Saved } from '../../src/web/minigames/star-claw/save'
import type { ChronicleState, Report } from './chronicle'
import type { Order } from './war'

export const SPACE = 'star-claw:standalone:v1:'
export { NO_TIME }
/** One small thing that is kept. `read` always yields something whole: what is missing or damaged comes from `blank`. */
export interface Part<T extends object> { read: () => T; write: (change: Partial<T>) => T; clear: () => void }
/** Parts this device had no room for the last time. */
const stuck = new Set<string>()
export function part<T extends object>(name: string, blank: () => T): Part<T> {
  const key = SPACE + name
  let last: T | null = null
  const look = (): T => { if (last && stuck.has(name)) return structuredClone(last); try { const raw = JSON.parse(localStorage.getItem(key) ?? 'null'); return raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...blank(), ...raw } : last ?? blank() } catch { return last ?? blank() } }
  return {
    read: look,
    // Without room for it, it lasts for this visit, and what is stored is older.
    write: change => { last = { ...look(), ...change }; try { localStorage.setItem(key, JSON.stringify(last)); stuck.delete(name) } catch { stuck.add(name) } return last },
    clear: () => { last = null; stuck.delete(name); try { localStorage.removeItem(key) } catch { /* nothing to clear */ } },
  }
}

// ---- battles ------------------------------------------------------------------------------------
export const MANUAL = ['manual-1', 'manual-2', 'manual-3', 'manual-4'] as const
export type Slot = 'auto:level' | 'auto:free' | 'auto:expedition' | typeof MANUAL[number]
export interface Save {
  v: 1; slot: Slot; at: number; order: Order
  snapshot: Snapshot; chronicle: ChronicleState
  /** Which opening hint is on, or -1. */
  tip: number
  /** For the list of saves: seconds, both races, share of both cores, heads on the field. */
  face: { time: number; races: [string, string]; cores: [number, number]; heads: [number, number] }
  seal: string
}
const bytes = (row: ArrayBufferView) => new Uint8Array(row.buffer, row.byteOffset, row.byteLength)
/** Changes when a single number of a save does. */
export function sealOf({ order, snapshot, chronicle }: Pick<Save, 'order' | 'snapshot' | 'chronicle'>) {
  let h = 2166136261
  const add = (v: number) => { h = Math.imul(h ^ v, 16777619) }
  const { rows, hits, ...rest } = snapshot
  for (const all of [rows, hits.rows]) for (const key of Object.keys(all).sort()) for (const b of bytes(all[key])) add(b)
  for (const c of write([order, rest, chronicle])) add(c.charCodeAt(0))
  return (h >>> 0).toString(36)
}
/** Why a save cannot be used, or null. */
export function trouble(save: Save): 'broken' | 'foreign' | null {
  try { return save.v !== 1 || !save.snapshot || !save.order ? 'broken' : !fits(save.snapshot) ? 'foreign' : sealOf(save) !== save.seal ? 'broken' : null } catch { return 'broken' }
}

let base: Promise<IDBDatabase> | null = null
function open() {
  return base ??= new Promise<IDBDatabase>((done, fail) => {
    const ask = indexedDB.open('star-claw', 1)
    ask.onupgradeneeded = () => { for (const name of ['battles', 'reports']) if (!ask.result.objectStoreNames.contains(name)) ask.result.createObjectStore(name) }
    ask.onsuccess = () => done(ask.result)
    ask.onerror = ask.onblocked = () => { base = null; fail(ask.error ?? Error('No storage')) }
  })
}
async function deal<T>(store: 'battles' | 'reports', mode: IDBTransactionMode, run: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((done, fail) => { const deed = db.transaction(store, mode), ask = run(deed.objectStore(store)); deed.oncomplete = () => done(ask.result); deed.onerror = deed.onabort = () => fail(deed.error ?? ask.error) })
}
export const storeSave = (save: Save) => deal('battles', 'readwrite', o => o.put(save, save.slot))
export const removeSave = (slot: Slot) => deal('battles', 'readwrite', o => o.delete(slot))
/** Takes a battle that is over out of a slot, unless another one is kept there. */
export async function dropSave(slot: Slot, battle: string) {
  const db = await open()
  return new Promise<void>((done, fail) => {
    const deed = db.transaction('battles', 'readwrite'), all = deed.objectStore('battles'), ask = all.get(slot) as IDBRequest<Save | undefined>
    ask.onsuccess = () => { if (ask.result && ask.result.chronicle?.id === battle) all.delete(slot) }
    deed.oncomplete = () => done(); deed.onerror = deed.onabort = () => fail(deed.error)
  })
}
/** The latest first. */
export const listSaves = async () => (await deal<Save[]>('battles', 'readonly', o => o.getAll() as IDBRequest<Save[]>)).sort((a, b) => b.at - a.at)

/** How many reviews of battles are kept. */
const KEPT = 24
export async function storeReport(report: Report) {
  await deal('reports', 'readwrite', o => o.put(report, report.id))
  const all = await listReports()
  for (const { id } of all.slice(KEPT)) await deal('reports', 'readwrite', o => o.delete(id))
}
export const listReports = async () => (await deal<Report[]>('reports', 'readonly', o => o.getAll() as IDBRequest<Report[]>)).sort((a, b) => b.at - a.at)

// ---- moving house -------------------------------------------------------------------------------
interface Parcel { game: 'star-claw'; v: 1; at: number; shared: Saved; parts: Record<string, unknown>; battles: Save[]; reports: Report[] }
/** The whole game as one line of text: for the way from the website to the offline edition and back. */
export async function exportAll(): Promise<string> {
  const kept: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i)!; if (key.startsWith(SPACE)) try { kept[key.slice(SPACE.length)] = JSON.parse(localStorage.getItem(key)!) } catch { /* damaged, not worth taking along */ } }
  const parcel: Parcel = { game: 'star-claw', v: 1, at: Date.now(), shared: readSave(), parts: kept, battles: await listSaves().catch(() => []), reports: await listReports().catch(() => []) }
  return 'SCL1.' + await pack(parcel)
}
/** Looks into a parcel without touching anything. Throws when it is not one of ours. */
export async function openParcel(text: string): Promise<Parcel> {
  const trimmed = text.trim()
  if (!trimmed.startsWith('SCL1.')) throw Error('Not a save of Star Claw Legion')
  const parcel = await unpack(trimmed.slice(5)) as Parcel
  if (parcel?.game !== 'star-claw' || parcel.v !== 1 || !parcel.shared || typeof parcel.shared.levels !== 'object') throw Error('Damaged')
  return parcel
}
type Levels = Saved['levels']
/** Of two records the better half of each: nobody loses a star or a time by moving. */
export function bestOf(a: Levels, b: Levels): Levels {
  const out: Levels = { ...a }
  for (const [n, theirs] of Object.entries(b)) { const mine = out[+n]; if (typeof theirs?.stars !== 'number' || !(theirs.seconds > 0)) continue; out[+n] = mine ? { stars: Math.max(mine.stars, theirs.stars), seconds: Math.min(mine.seconds, theirs.seconds) } : { stars: theirs.stars, seconds: theirs.seconds } }
  return out
}
/** Joins two histories of the same kind: numbers keep the larger one, lists and records are united, everything else is taken over. */
export function join(mine: unknown, theirs: unknown): unknown {
  if (theirs === undefined || theirs === null) return mine
  if (typeof mine === 'number' && typeof theirs === 'number') return Math.max(mine, theirs)
  if (typeof mine === 'boolean' && typeof theirs === 'boolean') return mine || theirs
  if (Array.isArray(mine) && Array.isArray(theirs)) return [...new Map([...mine, ...theirs].map(o => [JSON.stringify(o), o])).values()]
  if (mine && typeof mine === 'object' && typeof theirs === 'object' && !Array.isArray(mine)) { const out: Record<string, unknown> = { ...mine }; for (const [key, value] of Object.entries(theirs)) out[key] = key in out ? join(out[key], value) : value; return out }
  return theirs
}
/** Parts that are a state and not a history: the one from the parcel replaces the one that is here. */
const STATES = new Set(['options', 'expedition', 'league', 'rules', 'watch'])
export async function importAll(parcel: Parcel) {
  const mine = readSave(), theirs = parcel.shared
  stuck.clear()
  const best = { ...theirs.best }
  for (const [band, seconds] of Object.entries(mine.best)) best[band] = Math.min(seconds, best[band] ?? Infinity)
  writeSave({ levels: bestOf(mine.levels, theirs.levels), best, taught: mine.taught || theirs.taught })
  for (const [name, value] of Object.entries(parcel.parts)) {
    const key = SPACE + name, here = localStorage.getItem(key)
    localStorage.setItem(key, JSON.stringify(here && !STATES.has(name) ? join(JSON.parse(here), value) : value))
  }
  for (const save of parcel.battles ?? []) if (!trouble(save)) await storeSave(save)
  for (const report of parcel.reports ?? []) await storeReport(report)
}
export { read, write }
