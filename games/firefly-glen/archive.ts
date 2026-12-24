import { bindAnnals, readAnnals } from '../../src/web/minigames/firefly-glen/annals'
import type { Glen } from '../../src/web/minigames/firefly-glen/glen'
import type { GlenSaves, Kept, Photo } from '../../src/web/minigames/firefly-glen/save'
import { checked, pack, preferences, validPhoto, VERSION, type Bundle, type Mode, type Snapshot } from './archiveFormat'

export type { Mode } from './archiveFormat'
export type Slot = { id: string; mode: Mode; name: string; g: Glen; at: number; saves: GlenSaves }
type RecordOnDisk = Snapshot & { version: number; id: string; at: number }
type Books = Pick<Snapshot, 'album' | 'views'>
type Problem = 'temporary' | 'fallback' | 'newer' | 'damaged' | 'settings'
const OLD = 'pixel-repair-lab:firefly-glen', DB = 'firefly-glen-standalone', PREFS = DB + ':preferences', JOURNAL = DB + ':save:'
const shelf = new Map<string, Slot>(), books = new WeakMap<Slot, Books>()
const protectedIds = new Set<string>()
const suspended = new WeakSet<Slot>()
let latest = 0
let active: Slot | undefined
/** React cleans up the old valley after mounting the next one. Do not let that cleanup mark it as the latest. */
export function activateSlot(slot: Slot) {
  if (active) suspended.add(active)
  suspended.delete(slot)
  active = slot
}
const listeners = new Set<() => void>()
let warning: Problem | null = null
export const currentWarning = () => warning
export function subscribeWarning(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } }
function warn(problem: Problem) {
  if (warning === problem || warning === 'temporary') return
  if (problem === 'fallback' && warning) return
  warning = problem
  for (const fn of listeners) fn()
}
let temporaryPrefs: Kept | undefined
export function readKept(): Kept {
  if (temporaryPrefs) return preferences(temporaryPrefs)
  try { return preferences(JSON.parse(localStorage.getItem(PREFS) ?? 'null')) } catch { return preferences() }
}
export function keep(change: Partial<Kept>) {
  const prefs = preferences({ ...readKept(), ...change })
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); temporaryPrefs = undefined }
  catch { temporaryPrefs = prefs; warn('settings') }
}
function record(n: number, stars: number, days: number) {
  const { levels } = readKept(), was = levels[n]
  levels[n] = { stars: Math.max(stars, was?.stars ?? 0), days: Math.min(days, was?.days ?? Infinity) }
  keep({ levels })
}
export function mergeKept(prefs: Kept, settings: boolean) {
  const current = readKept()
  for (const [key, score] of Object.entries(prefs.levels)) {
    const was = current.levels[+key]
    current.levels[+key] = { stars: Math.max(score.stars, was?.stars ?? 0), days: Math.min(score.days, was?.days ?? Infinity) }
  }
  keep({ ...(settings ? prefs : {}), levels: current.levels, seen: [...new Set([...current.seen, ...prefs.seen])] })
}

let db: IDBDatabase | undefined
let loading: Promise<void> | undefined
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('slots', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => { request.onsuccess = () => request.result.close(); reject() }
  })
}
function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const tx = db!.transaction('slots', mode), request = run(tx.objectStore('slots'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}
function loadOne(row: RecordOnDisk, key = row?.id) {
  try {
    if (protectedIds.has(key)) return
    if (row?.version > VERSION || row?.g?.v > 2) {
      // A stale current-version journal may sit alongside a newer database record, or vice versa.
      protectedIds.add(key)
      shelf.delete(key)
      warn('newer')
      return
    }
    if (row?.version !== VERSION || !Number.isSafeInteger(row.at) || typeof key !== 'string' || key !== row.id || !/^[a-z0-9-]+$/i.test(key)) throw Error('damaged')
    if ((shelf.get(key)?.at ?? -1) > row.at) return
    register(key, checked(row), row.at)
    latest = Math.max(latest, row.at)
  } catch (e) { warn(e instanceof Error && e.message === 'newer' ? 'newer' : 'damaged') }
}
async function init() {
  try {
    db = await open()
    db.onversionchange = () => { db?.close(); db = undefined; warn('fallback') }
    const rows: RecordOnDisk[] = await transaction('readonly', store => store.getAll())
    for (const row of rows) loadOne(row)
  } catch { db = undefined; warn('fallback') }
  // A page may have closed after the synchronous write but before IndexedDB committed.
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(JOURNAL)) {
        try { loadOne(JSON.parse(localStorage.getItem(key)!), key.slice(JOURNAL.length)) } catch { warn('damaged') }
      }
    }
  } catch { warn(db ? 'settings' : 'temporary') }
}
const ready = () => loading ??= init()
export async function listSlots() { await ready(); return [...shelf.values()].sort((a, b) => b.at - a.at) }
export async function readSlot(id: string) { await ready(); return shelf.get(id) ?? null }

function snapshot(slot: Slot): Snapshot {
  const { mode, name, g } = slot
  return { mode, name, g: { ...g, events: [] }, ...books.get(slot)! }
}
/** A single record includes both albums. Journal synchronously for pagehide, then commit atomically. */
async function save(slot: Slot, markRecent = true): Promise<boolean> {
  if (shelf.get(slot.id) !== slot) return false
  if (markRecent) latest = slot.at = Math.max(Date.now(), latest + 1)
  const row: RecordOnDisk = { ...snapshot(slot), version: VERSION, id: slot.id, at: slot.at }
  const key = JOURNAL + slot.id
  let journal = ''
  try {
    const text = JSON.stringify(row)
    localStorage.setItem(key, text)
    journal = text
  } catch { /* A full localStorage need not prevent the larger IndexedDB write. */ }
  if (db) {
    try {
      await transaction('readwrite', store => store.put(row))
      try { if (journal && localStorage.getItem(key) === journal) localStorage.removeItem(key) } catch { /* The redundant copy is harmless. */ }
      return true
    } catch { /* Keep the synchronous copy and the previous successful database transaction. */ }
  }
  warn(journal ? 'fallback' : 'temporary')
  return !!journal
}
function register(id: string, data: Snapshot, at = 0) {
  const { mode, name, g } = data, book = { album: data.album, views: data.views }
  const slot: Slot = {
    id, mode, name, g, at,
    saves: {
      readKept, keep, record,
      readValley: chapter => g.chapter === chapter ? g : null,
      keepValley: town => { if (town === g) void save(slot, !suspended.has(slot)) },
      readAlbum: () => book.album,
      keepPhoto(photo) {
        const id = Math.max(0, ...book.album.map(p => p.id)) + 1
        const list = [...book.album, { ...photo, id }]
        if (list.length > 12) {
          // Prefer to keep the six year-end portraits when routine snapshots arrive.
          const routine = list.findIndex(p => p.words && !p.words.key.startsWith('life:wind') && p.id !== id)
          const oldest = list.findIndex(p => !p.words?.key.startsWith('life:wind') && p.id !== id)
          list.splice(routine >= 0 ? routine : Math.max(0, oldest), 1)
        }
        book.album = list
        void save(slot)
        return { list, id }
      },
      dropPhoto(id) {
        book.album = book.album.filter(p => p.id !== id)
        void save(slot)
        return book.album
      },
    },
  }
  shelf.set(id, slot)
  books.set(slot, book)
  bindAnnals(g, id, book.views, views => { book.views = views; return save(slot) })
  return slot
}
async function add(data: Snapshot) {
  await ready()
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  const slot = register(id, data)
  await save(slot)
  return slot
}
export async function newSlot(mode: Mode, g: Glen, name = '', source?: Slot) {
  const album = source ? structuredClone(books.get(source)!.album) : []
  if ([...shelf.values()].some(s => s.g === g)) g = structuredClone(g)
  return add({ mode, g, name: name.trim().slice(0, 64), album, views: [] })
}
export async function advanceSlot(slot: Slot, g: Glen) {
  if (shelf.get(slot.id) !== slot || slot.mode !== 'story' || !g.chapter) throw Error('stale')
  const next = register(slot.id, { ...snapshot(slot), g }, slot.at)
  await save(next)
  return next
}
export async function copySlot(slot: Slot, name: string) {
  return add({ ...structuredClone(snapshot(slot)), name: name.trim().slice(0, 64) })
}
export async function renameSlot(slot: Slot, name: string) {
  slot.name = name.trim().slice(0, 64)
  return save(slot)
}
export async function deleteSlot(slot: Slot) {
  if (shelf.get(slot.id) !== slot) return
  shelf.delete(slot.id)
  try {
    if (db) await transaction('readwrite', store => store.delete(slot.id))
    try { localStorage.removeItem(JOURNAL + slot.id) } catch (e) { if (!db) throw e }
    if (active === slot) active = undefined
  } catch (e) {
    shelf.set(slot.id, slot)
    throw e
  }
}
export const exportSlot = (slot: Slot) => pack({ ...snapshot(slot), kept: readKept() })
export async function restoreSlot(bundle: Bundle, settings = false) {
  const slot = await add(checked(structuredClone(bundle)))
  mergeKept(bundle.kept, settings)
  return slot
}

export function legacyAvailable() {
  try { return ['', ':chapter', ':valley', ':album'].some(suffix => localStorage.getItem(OLD + suffix) !== null) } catch { return false }
}
/** The old album was shared by both games. Import a copy with each chosen town, never relabel its photos. */
export async function readLegacy() {
  const read = (suffix = '') => JSON.parse(localStorage.getItem(OLD + suffix) ?? 'null')
  const candidates: Snapshot[] = [], errors: string[] = []
  let kept = preferences()
  try { kept = preferences(read()) } catch { errors.push('damaged') }
  const album: Photo[] = []
  try {
    const photos = read(':album') ?? []
    if (!Array.isArray(photos)) throw Error('album')
    for (const p of photos.slice(-12)) {
      try {
        if (!validPhoto(p) || album.some(other => other.id === p.id)) throw Error('album')
        album.push(p)
      } catch { if (!errors.includes('album')) errors.push('album') }
    }
  } catch { errors.push('album') }
  for (const mode of ['story', 'endless'] as const) {
    try {
      const g = read(mode === 'story' ? ':chapter' : ':valley')
      if (!g) continue
      const portrait = mode === 'endless' && typeof g.annalsId === 'string' ? await readAnnals(g) : null
      if (portrait?.temporary) errors.push('annals')
      candidates.push(checked({ mode, name: '', g, album, views: portrait?.views ?? [] }))
    } catch (e) { errors.push(e instanceof Error && e.message === 'newer' ? 'newer' : 'damaged') }
  }
  return { kept, candidates, errors, album }
}
