// Everything the full game keeps on this device beyond the stars, best times and switches, which stay where they have always been
// (`save.ts`). Small things lie in localStorage, each under a name of its own; battles and tapes lie in IndexedDB. Nothing leaves the
// device unless the player takes it along himself.
import { BANDS } from './bands'
import { RACES, UNITS } from './content'
import { MAPS } from './maps'
import type { Given, Order } from './orders'
import type { Plan, Purpose } from './plan'
import { soundStamps, type Stamps } from './rota'
import { better, blankSave, forgetGallery, readSave, saveTrouble, soundBest, soundLevels, tellGallery, writeSave, type LevelRecord, type Saved } from './save'
import type { End, Session } from './session'
import { capture, fits, pack, restore, seal, unpack, type Snapshot } from './snapshot'
import { TASK_COUNT } from './tasks'
import type { Tape } from './tape'
import type { RaceId } from './types'

export const SPACE = 'pixel-repair-lab:interstellar-defense:'

// ---------------------------------------------------------------- small things
/** One small thing that is kept. `read` always yields something whole: what is missing or damaged comes from its blank form. */
export interface Part<T extends object> { readonly name: string; read: () => T; write: (change: Partial<T>) => T; clear: () => void }
/** Parts this device had no room for the last time they were written. */
const stuck = new Set<string>()
const parts = new Map<string, { part: Part<object>; sound: (raw: Record<string, unknown>) => object | null; progress: boolean }>()
/** Whether the last battle that was to be put away is lost as soon as the page is closed. */
let adrift = false
/** Whether every small thing has found its place on this device. */
const settledHere = () => !stuck.size && !saveTrouble()
/** Whether everything will still be there tomorrow. Says no when the device has no room for something, or does not let us store anything. */
export const lasting = () => settledHere() && !adrift

/** `sound` looks at what comes from outside, a parcel for example: it returns only what it knows and can use, or null. */
export function part<T extends { v: number }>(name: string, blank: () => T, sound: (raw: Record<string, unknown>) => T | null, progress = true): Part<T> {
  const key = SPACE + name
  let last: T | null = null
  const read = (): T => {
    if (last && stuck.has(name)) return structuredClone(last)
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...blank(), ...sound(raw as Record<string, unknown>) } : blank()
    } catch { return last ? structuredClone(last) : blank() }
  }
  const own: Part<T> = {
    name, read,
    write: change => {
      last = { ...read(), ...change }
      try { localStorage.setItem(key, JSON.stringify(last)); stuck.delete(name) } catch { stuck.add(name) }
      return structuredClone(last)
    },
    clear: () => { last = null; stuck.delete(name); try { localStorage.removeItem(key) } catch { /* Then there is nothing to clear. */ } },
  }
  parts.set(name, { part: own as unknown as Part<object>, sound, progress })
  return own
}
const words = (raw: unknown, known: (word: string) => boolean = () => true, most = 400) => Array.isArray(raw) ? [...new Set(raw.filter((o): o is string => typeof o === 'string' && o.length < 60 && known(o)))].slice(-most) : []
const amount = (raw: unknown, most = 1e6) => typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.min(most, raw) : 0
const whole = (raw: unknown, most = 1e6) => Math.floor(amount(raw, most))

/** What has been seen of the story, and where the player was last. */
export interface Tale { v: 1; /** Long scenes that have been shown, each once by itself. */ scenes: string[]; /** Tasks whose briefing has been read to the end. */ briefs: string[]; /** The task that was looked at last. */ last: number }
export const tale = part<Tale>('tale', () => ({ v: 1, scenes: [], briefs: [], last: 0 }), raw => ({ v: 1, scenes: words(raw.scenes), briefs: words(raw.briefs), last: whole(raw.last, TASK_COUNT) }))

export interface Tally { fought: number; won: number }
export interface Watch { wave: number; seconds: number; at: number; map: string }
/** Counts of battles, best watches at the gate, and whom the player has met. */
export interface Records {
  v: 1; task: Tally; free: Tally; custom: Tally; endless: number
  /** By race and difficulty, `human|cadet`: most waves that were held to the end. */
  watches: Record<string, Watch>
  /** Kinds of soldiers that have been in a battle of the player, on either side. */
  met: string[]
  /** Battles that have been settled, the latest last, so that none counts twice. */
  settled: string[]
  /** Watches of the night rota that have been stamped. */
  rota: Stamps
}
const tallyOf = (raw: unknown): Tally => { const o = raw as Partial<Tally> | undefined, fought = whole(o?.fought); return { fought, won: Math.min(fought, whole(o?.won)) } }
const raceIds = new Set<string>(RACES.map(o => o.id)), bandIds = new Set(BANDS.map(o => o.id)), unitIds = new Set(UNITS.map(o => o.id)), mapIds = new Set<string>(MAPS.map(o => o.id))
const SETTLED = 1000
export const records = part<Records>('records', () => ({ v: 1, task: { fought: 0, won: 0 }, free: { fought: 0, won: 0 }, custom: { fought: 0, won: 0 }, endless: 0, watches: {}, met: [], settled: [], rota: {} }), raw => {
  const watches: Record<string, Watch> = {}
  if (raw.watches && typeof raw.watches === 'object') for (const [key, o] of Object.entries(raw.watches as Record<string, Partial<Watch>>)) {
    const [race, band] = key.split('|')
    if (raceIds.has(race) && bandIds.has(band) && whole(o?.wave, 9999)) watches[key] = { wave: whole(o.wave, 9999), seconds: amount(o.seconds), at: amount(o.at, 1e14), map: mapIds.has(o.map ?? '') ? o.map! : MAPS[0].id }
  }
  return { v: 1, task: tallyOf(raw.task), free: tallyOf(raw.free), custom: tallyOf(raw.custom), endless: whole(raw.endless), watches, met: words(raw.met, id => unitIds.has(id)), settled: words(raw.settled, undefined, SETTLED), rota: soundStamps(raw.rota) }
})

/** A mark that goes when all progress is cleared from outside. Battles from before are not offered any more, and are there again if the progress is brought back. */
export const house = part<{ v: 1; era: string }>('house', () => ({ v: 1, era: '' }), raw => ({ v: 1, era: typeof raw.era === 'string' && raw.era.length < 40 ? raw.era : '' }))
export function era() {
  const { era } = house.read()
  return era || house.write({ era: Date.now().toString(36) + Math.floor(Math.random() * 2 ** 30).toString(36) }).era
}

/** Preferences. They stay when progress is cleared, and they do not travel. */
export interface Options {
  v: 1
  /** Loudness from 0 to 1. */
  music: number; effects: number
  /** No moving picture behind the menu. */
  still: boolean
  /** Whether long scenes come by themselves. */
  scenes: boolean
  /** Whether the short calls during a battle are shown. */
  calls: boolean
  lang?: 'zh' | 'en'
}
const share = (raw: unknown, plain: number) => typeof raw === 'number' && raw >= 0 && raw <= 1 ? raw : plain
export const options = part<Options>('options', () => ({ v: 1, music: .6, effects: .9, still: false, scenes: true, calls: true }), raw => ({ v: 1, music: share(raw.music, .6), effects: share(raw.effects, .9), still: raw.still === true, scenes: raw.scenes !== false, calls: raw.calls !== false, ...raw.lang === 'zh' || raw.lang === 'en' ? { lang: raw.lang } : {} }), false)

// ---------------------------------------------------------------- battles and tapes
/** A battle in two lines, for lists. */
export interface Face { purpose: Purpose; task?: number; trial?: true; /** The chest behind the core has been opened. */ chest?: true; races: [RaceId, RaceId]; map: string; seconds: number; cores: [number, number]; heads: [number, number]; /** Waves held to the end, of a watch at the gate. */ held?: number }
export function faceOf(session: Session): Face {
  const { plan, battle } = session, [a, b] = battle.sides, left = (k: 0 | 1) => { const { hp, max } = battle.sides[k].core; return Math.max(0, hp / max) }, held = (session.mission as { held?: unknown } | null)?.held
  return { purpose: plan.purpose, ...plan.task && { task: plan.task }, ...plan.trial && { trial: true }, ...session.chest && { chest: true }, races: [a.race.id, b.race.id], map: plan.config.map, seconds: battle.time, cores: [left(0), left(1)], heads: [a.count, b.count], ...plan.purpose === 'endless' && typeof held === 'number' && { held } }
}
export const MANUAL = ['manual-1', 'manual-2', 'manual-3', 'manual-4', 'manual-5', 'manual-6'] as const
/** `auto` is the battle that goes on by itself, `endless` the watch at the gate; both have a place of their own. */
export type Slot = 'auto' | 'endless' | typeof MANUAL[number]
export interface Save { v: 1; slot: Slot; era: string; at: number; face: Face; shot: Snapshot; /** Words for the state of the battle so far, for its tape. */ seals: string[]; /** The hint that was on, or -1. */ tip: number; /** The word for the state it was put away in. */ seal: string }
/** A battle that is over, or that was left: the way to its tape, and what the list says about it. */
export interface Reel { id: string; era: string; at: number; face: Face; end: End | null; /** Kept until the player lets it go. */ dear: boolean; bytes: number }

type Store = 'battles' | 'reels' | 'tapes' | 'attic'
/** One thing that is put into a place, or without a value taken out of it. */
export interface Change { store: Store; key: string; value?: unknown }
/** Where whole battles are kept. `swap` makes all of its changes, or none of them. */
export interface Shelf { put(store: Store, key: string, value: unknown): Promise<void>; get<T>(store: Store, key: string): Promise<T | undefined>; all<T>(store: Store): Promise<T[]>; drop(store: Store, key: string): Promise<void>; swap(changes: readonly Change[]): Promise<void>; readonly lasts: boolean }
/** For this visit only: where a device does not let us store anything, and for tests. */
export function memoryShelf(): Shelf {
  const all = new Map<string, unknown>(), name = (store: Store, key: string) => store + '/' + key
  return { lasts: false, put: async (store, key, value) => { all.set(name(store, key), structuredClone(value)) }, get: async <T>(store: Store, key: string) => structuredClone(all.get(name(store, key))) as T | undefined,
    all: async <T>(store: Store) => [...all].filter(([key]) => key.startsWith(store + '/')).map(([, value]) => structuredClone(value) as T), drop: async (store, key) => { all.delete(name(store, key)) },
    swap: async changes => { for (const { store, key, value } of changes) if (value === undefined) all.delete(name(store, key)); else all.set(name(store, key), structuredClone(value)) } }
}
function diskShelf(db: IDBDatabase): Shelf {
  const deal = <T>(store: Store, mode: IDBTransactionMode, run: (o: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((done, fail) => {
    const deed = db.transaction(store, mode), ask = run(deed.objectStore(store))
    deed.oncomplete = () => done(ask.result)
    deed.onerror = deed.onabort = () => fail(deed.error ?? ask.error ?? Error('No room'))
    // Nothing else belongs to it. Said out loud, it is written also when the page is just being closed.
    if (mode === 'readwrite') deed.commit?.()
  })
  const swap = (changes: readonly Change[]) => new Promise<void>((done, fail) => {
    if (!changes.length) { done(); return }
    const deed = db.transaction([...new Set(changes.map(o => o.store))], 'readwrite')
    deed.oncomplete = () => done()
    deed.onerror = deed.onabort = () => fail(deed.error ?? Error('No room'))
    try { for (const { store, key, value } of changes) { const o = deed.objectStore(store); if (value === undefined) o.delete(key); else o.put(value, key) } } catch (error) { fail(error); deed.abort() }
  })
  return { lasts: true, put: async (store, key, value) => { await deal(store, 'readwrite', o => o.put(value, key)) }, get: <T>(store: Store, key: string) => deal<T | undefined>(store, 'readonly', o => o.get(key) as IDBRequest<T | undefined>),
    all: <T>(store: Store) => deal<T[]>(store, 'readonly', o => o.getAll() as IDBRequest<T[]>), drop: async (store, key) => { await deal(store, 'readwrite', o => o.delete(key) as IDBRequest<undefined>) }, swap }
}
let shelf: Promise<Shelf> | null = null
const readers = new Set<() => void>()
/** Calls back whenever something has been put on the shelf or taken off it. */
export function onShelf(read: () => void) { readers.add(read); return () => { readers.delete(read) } }
const changed = () => { for (const read of readers) read() }
/** Tests bring their own. */
export const useShelf = (own: Shelf | null) => { shelf = own && Promise.resolve(own) }
export function openShelf(): Promise<Shelf> {
  return shelf ??= new Promise<Shelf>(done => {
    const instead = () => done(memoryShelf())
    try {
      const ask = indexedDB.open('interstellar-defense', 1)
      ask.onupgradeneeded = () => { for (const name of ['battles', 'reels', 'tapes', 'attic'] satisfies Store[]) if (!ask.result.objectStoreNames.contains(name)) ask.result.createObjectStore(name) }
      // The browser may close it by itself, for example when the player clears the data of a page. The next one who asks opens it again.
      ask.onsuccess = () => { const db = ask.result; db.onversionchange = () => { db.close(); shelf = null }; db.onclose = () => { shelf = null }; done(diskShelf(db)) }
      ask.onerror = ask.onblocked = instead
    } catch { instead() }
  })
}

/** Where a battle is put away by itself, or null for one that is only looked at or practised. */
export const autoOf = ({ purpose, trial }: Pick<Plan, 'purpose' | 'trial'>): Slot | null => trial ? null : purpose === 'endless' ? 'endless' : purpose === 'task' || purpose === 'free' ? 'auto' : null
/** Puts the battle as it stands now into a place. Says whether it is really there, and whether it will still be there tomorrow. */
export async function keepBattle(slot: Slot, session: Session, { seals = [], tip = -1 }: { seals?: readonly string[]; tip?: number } = {}, at = Date.now()): Promise<boolean> {
  // Everything about the battle is written down before anything is waited for.
  const save: Save = { v: 1, slot, era: era(), at, face: faceOf(session), shot: capture(session), seals: [...seals], tip, seal: seal(session) }
  // Without the mark of this player it would be nobody's battle on the next visit.
  try { const place = await openShelf(); await place.put('battles', slot, save); adrift = !place.lasts || stuck.has(house.name) } catch { adrift = true }
  changed()
  return !adrift
}
/** Whatever lies there and belongs to this player, the latest first. Throws when nobody can look. */
const own = async <T extends { era: string; at: number }>(store: Store): Promise<T[]> => { const now = era(); return (await (await openShelf()).all<T>(store)).filter(o => o?.era === now).sort((a, b) => b.at - a.at) }
const battlesHere = async () => (await own<Save>('battles')).filter(o => o.v === 1)
/** Saves of this player, the latest first. */
export async function listBattles(): Promise<Save[]> { try { return await battlesHere() } catch { return [] } }
/** Whether a stored battle comes from this version of the game. All others are listed, but cannot be taken up again. */
export const current = (save: Pick<Save, 'shot'>) => fits(save.shot)
export async function battleIn(slot: Slot): Promise<Save | undefined> { return (await listBattles()).find(o => o.slot === slot) }
/** Takes a battle out of a place. With `id` only if it is still that one. */
export async function dropBattle(slot: Slot, id?: string) {
  try { const place = await openShelf(); if (id === undefined || (await place.get<Save>('battles', slot))?.shot.id === id) { await place.drop('battles', slot); changed() } } catch { /* Then there is nothing to drop. */ }
}
/** Takes a stored battle up again, exactly where it was. Throws when it is damaged or from another version. */
export function resume(save: Pick<Save, 'shot' | 'seal'>): Session {
  const session = restore(save.shot)
  if (seal(session) !== save.seal) throw Error('This battle has been damaged')
  return session
}
/** Why a stored battle cannot be taken up, or null. */
export function troubleOf(save: Pick<Save, 'shot' | 'seal'>): 'foreign' | 'broken' | null {
  if (!fits(save.shot)) return 'foreign'
  try { resume(save); return null } catch { return 'broken' }
}

/** How many battles are kept by themselves, and how many the player may keep. */
export const KEPT = 6, DEAR = 24
/** Of the snapshots on a tape only every other one is stored, of a very long one even fewer, and the last one: it holds the books. The rest is played again. */
const thin = (tape: Tape): Tape => { const { length } = tape.keys, step = Math.max(2, Math.ceil(length / 40)); return { ...tape, keys: tape.keys.filter((_, k) => k === length - 1 || k % step === 0) } }
const gone = (id: string): Change[] => [{ store: 'reels', key: id }, { store: 'tapes', key: id }]
/** Puts a battle that is over on the shelf, as it stands now, at its end. The oldest one that nobody has asked to keep makes room for it. */
export async function keepTape(tape: Tape, session: Session): Promise<Reel | null> {
  const whole = thin({ ...tape, keys: [...tape.keys, capture(session)] }), face = faceOf(session)
  try {
    const place = await openShelf(), here = await own<Reel>('reels')
    // A battle that is loaded again and ends another way is another tape: the one that is there may be a favourite.
    const id = here.some(o => o.id === tape.id) ? `${tape.id}-${tape.at.toString(36)}` : tape.id, packed = await pack({ ...whole, id })
    const reel: Reel = { id, era: era(), at: tape.at, face, end: tape.end, dear: false, bytes: packed.length }
    // Never the one that has just come, whatever the clock of this device says.
    const old = here.filter(o => !o.dear && o.id !== id).slice(KEPT - 1).flatMap(o => gone(o.id))
    await place.swap([...old, { store: 'tapes', key: id, value: packed }, { store: 'reels', key: id, value: reel }])
    changed()
    return reel
  } catch { return null }
}
/** The latest first. */
export async function listReels(): Promise<Reel[]> { try { return await own<Reel>('reels') } catch { return [] } }
export async function tapeOf(id: string): Promise<Tape | null> {
  try { const packed = await (await openShelf()).get<string>('tapes', id); return packed ? soundTape(await unpack(packed)) : null } catch { return null }
}
/** Returns false when there are already as many as fit. */
export async function holdDear(id: string, dear: boolean): Promise<boolean> {
  const all = await listReels(), reel = all.find(o => o.id === id)
  if (!reel || dear && all.filter(o => o.dear).length >= DEAR) return false
  try { await (await openShelf()).put('reels', id, { ...reel, dear }); changed(); return true } catch { return false }
}
export async function dropTape(id: string) { try { await (await openShelf()).swap(gone(id)); changed() } catch { /* Then there is nothing to drop. */ } }

// ---------------------------------------------------------------- what may come in from outside
const number = (raw: unknown) => raw === undefined || typeof raw === 'number' && Number.isFinite(raw), word = (raw: unknown) => typeof raw === 'string' && raw.length < 40
/** Whether something is an order this game knows, with everything it needs. Whether it can be carried out only the battle knows. */
export function soundOrder(raw: unknown): raw is Order {
  const o = raw as Record<string, unknown> | null
  if (!o || typeof o !== 'object') return false
  switch (o.k) {
    case 'build': return word(o.id) && number(o.x) && number(o.y) && number(o.crew)
    case 'upgrade': case 'sell': return typeof o.s === 'number'
    case 'dedicate': return typeof o.s === 'number' && typeof o.on === 'boolean'
    case 'retool': return typeof o.s === 'number' && typeof o.crew === 'number'
    case 'research': return typeof o.s === 'number' && word(o.id)
    case 'cast': return word(o.id) && number(o.x) && number(o.y)
    case 'send': return typeof o.site === 'number' && typeof o.force === 'number'
    case 'launch': case 'recall': return typeof o.raid === 'number'
    case 'hunt': case 'fortify': return typeof o.site === 'number'
    case 'keep': return typeof o.site === 'number' && typeof o.on === 'boolean'
    case 'duty': return !!o.duties && typeof o.duties === 'object' && Object.values(o.duties).every(v => typeof v === 'boolean')
    case 'chest': return true
    case 'mission': return word(o.act) && number(o.a) && number(o.b)
    default: return false
  }
}
const HANDS = new Set(['player', 'advice', 'aide', 'enemy', 'mission'])
const soundGiven = (raw: unknown): raw is Given[] => Array.isArray(raw) && raw.length < 50_000 && raw.every((o: Partial<Given>, k) => !!o && Number.isInteger(o.t) && o.t! >= (k ? (raw[k - 1] as Given).t : 0) && HANDS.has(o.by ?? '') && soundOrder(o.o))
const soundPlan = (raw: unknown): raw is Plan => { const o = raw as Partial<Plan> | null; return !!o && o.v === 1 && Number.isFinite(o.battleSeed) && !!o.config && mapIds.has(o.config.map) && Array.isArray(o.config.sides) && o.config.sides.length === 2 && o.config.sides.every(side => raceIds.has(side?.race)) && Array.isArray(o.leads) && !!o.aide }
/** Half a day: a watch has no end of its own, and nobody stands it any longer. */
const LONGEST = 12 * 3600 * 30
export function soundTape(raw: unknown): Tape | null {
  const o = raw as Partial<Tape> | null
  return o && o.v === 1 && word(o.id) && soundPlan(o.plan) && soundGiven(o.given) && Number.isInteger(o.ticks) && o.ticks! >= 0 && o.ticks! <= LONGEST && Array.isArray(o.seals) && Array.isArray(o.keys) && o.keys.every(key => fits(key)) ? o as Tape : null
}

// ---------------------------------------------------------------- moving house
const HEAD = 'IDL1.'
/** As text. All the tapes there can be, each of half an hour, stay below it. */
export const HEAVIEST = 200e6
export interface Parcel { game: 'interstellar-defense'; v: 1; at: number; shared: Saved; parts: Record<string, unknown>; battles: Save[]; tapes: { reel: Reel; tape: string }[] }
/** All progress as one line of text: for the way from the website to the offline edition and back, or to another device. Throws when something cannot be read, rather than leaving it out. */
export async function exportAll({ tapes = true }: { tapes?: boolean } = {}): Promise<string> {
  const kept: Record<string, unknown> = {}
  for (const [name, { part, progress }] of parts) if (progress) kept[name] = part.read()
  const parcel: Parcel = { game: 'interstellar-defense', v: 1, at: Date.now(), shared: readSave(), parts: kept, battles: await battlesHere(), tapes: [] }
  if (tapes) for (const reel of await own<Reel>('reels')) { const tape = await (await openShelf()).get<string>('tapes', reel.id); if (tape) parcel.tapes.push({ reel, tape }) }
  return HEAD + await pack(parcel)
}
export type Refused = 'empty' | 'foreign' | 'heavy' | 'damaged' | 'newer'
export class ParcelError extends Error { constructor(readonly why: Refused) { super(why) } }
/** Looks into a parcel without touching anything on this device. What is damaged or comes from another edition stays out, and is counted. */
export async function openParcel(text: string): Promise<{ parcel: Parcel; left: number }> {
  const line = text.trim()
  if (!line) throw new ParcelError('empty')
  if (!line.startsWith(HEAD)) throw new ParcelError(/^IDL\d+\./.test(line) ? 'newer' : 'foreign')
  if (line.length > HEAVIEST) throw new ParcelError('heavy')
  let raw: Partial<Parcel>
  try { raw = await unpack(line.slice(HEAD.length), HEAVIEST * 2) as Partial<Parcel> } catch { throw new ParcelError('damaged') }
  if (!raw || typeof raw !== 'object' || raw.game !== 'interstellar-defense') throw new ParcelError('foreign')
  if (raw.v !== 1) throw new ParcelError('newer')
  if (!raw.shared || typeof raw.shared !== 'object' || !raw.parts || typeof raw.parts !== 'object') throw new ParcelError('damaged')
  let left = 0
  const kept: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(raw.parts)) { const known = parts.get(name), sound = known?.progress && value && typeof value === 'object' ? known.sound(value as Record<string, unknown>) : null; if (sound) kept[name] = sound; else left++ }
  const battles = (Array.isArray(raw.battles) ? raw.battles : []).filter(save => { const fine = save?.v === 1 && ['auto', 'endless', ...MANUAL].includes(save.slot) && Number.isFinite(save.at) && !!save.face && fits(save.shot) && soundPlan(save.shot.plan) && troubleOf(save) === null; if (!fine) left++; return fine })
  const tapes: Parcel['tapes'] = []
  for (const o of Array.isArray(raw.tapes) ? raw.tapes.slice(0, KEPT + DEAR) : []) { const tape = typeof o?.tape === 'string' && o.reel?.face && word(o.reel.id) ? await unpack(o.tape).then(soundTape, () => null) : null; if (tape && tape.id === o.reel.id) tapes.push(o); else left++ }
  const shared: Saved = { ...blankSave(), taught: raw.shared.taught === true, levels: soundLevels(raw.shared.levels), best: soundBest(raw.shared.best) }
  return { parcel: { game: 'interstellar-defense', v: 1, at: amount(raw.at, 1e14), shared, parts: kept, battles, tapes }, left }
}
/** Of two records the better half of each: nobody loses a star or a time by moving. */
export function bestOf(a: Saved['levels'], b: Saved['levels']): Saved['levels'] {
  const out: Saved['levels'] = { ...a }
  for (const [n, theirs] of Object.entries(b)) { const mine = out[+n] as LevelRecord | undefined; out[+n] = mine ? better(mine, theirs) : theirs }
  return out
}
/** How two histories of one part become one, where a larger number or a longer list is not the answer. */
const joins = new Map<string, (mine: never, theirs: never) => object>()
export const joinsAs = <T extends object>(part: Part<T>, join: (mine: T, theirs: T) => T) => { joins.set(part.name, join as (mine: never, theirs: never) => object) }
const larger = (a: Tally, b: Tally): Tally => b.fought > a.fought ? b : a
joinsAs(tale, (a, b): Tale => ({ v: 1, scenes: words([...a.scenes, ...b.scenes]), briefs: words([...a.briefs, ...b.briefs]), last: a.last || b.last }))
joinsAs(records, (a, b): Records => {
  const watches = { ...a.watches }
  for (const [key, o] of Object.entries(b.watches)) { const mine = watches[key] as Watch | undefined; if (!mine || o.wave > mine.wave || o.wave === mine.wave && o.seconds < mine.seconds) watches[key] = o }
  return { v: 1, task: larger(a.task, b.task), free: larger(a.free, b.free), custom: larger(a.custom, b.custom), endless: Math.max(a.endless, b.endless), watches, met: words([...a.met, ...b.met]), settled: words([...b.settled, ...a.settled], undefined, SETTLED), rota: { ...b.rota, ...a.rota } }
})
// The mark of this device stays: whatever comes in is stored under it.
joinsAs(house, a => a)

export interface Attic { at: number; text: string; /** What is in it, to tell one from another. */ stars?: number; battles?: number; tapes?: number }
/** What was here before something came in, the latest first. */
export async function listBackups(): Promise<Attic[]> { try { return (await (await openShelf()).all<Attic>('attic')).sort((a, b) => b.at - a.at) } catch { return [] } }
const BACKUPS = 3
async function backUp() {
  const text = await exportAll(), place = await openShelf(), stars = Object.values(readSave().levels).reduce((sum, o) => sum + o.stars, 0), battles = (await battlesHere()).length, tapes = (await own<Reel>('reels')).length, at = Date.now(), old = (await place.all<Attic>('attic')).filter(o => o.at !== at).sort((a, b) => b.at - a.at)
  // Never the one that has just been made, whatever the clock of this device says.
  await place.swap([...old.slice(BACKUPS - 1).map((o): Change => ({ store: 'attic', key: String(o.at) })), { store: 'attic', key: String(at), value: { at, text, stars, battles, tapes } satisfies Attic }])
}
/** What becomes of the battles of a parcel. `left` counts those of either side for which there was no place. */
function moved(theirs: readonly Save[], here: ReadonlyMap<Slot, Save>, era: string): { changes: Change[]; left: number } {
  const now = new Map(here), room = () => MANUAL.find(slot => !now.has(slot)), changes = new Map<Slot, Save>()
  let left = 0
  const put = (slot: Slot, save: Save) => { const stored = { ...save, slot, era }; now.set(slot, stored); changes.set(slot, stored) }
  for (const save of theirs) {
    const there = now.get(save.slot)
    if (!there) { put(save.slot, save); continue }
    // The same battle at two moments: the one that was put away last is the one that is meant.
    if (there.shot.id === save.shot.id) { if (save.at > there.at) put(save.slot, save); continue }
    // Two battles for one place: a slot of its own is left as it is, elsewhere the newer one stays. The other one moves into a free slot.
    const wins = !save.slot.startsWith('manual') && save.at > there.at, other = wins ? there : save, free = room()
    if (wins) put(save.slot, save)
    // Whoever takes in the same parcel twice does not get everything twice.
    if ([...now.values()].some(o => o.shot.id === other.shot.id && o.seal === other.seal)) continue
    if (free) put(free, other); else left++
  }
  return { changes: [...changes].map(([slot, value]) => ({ store: 'battles', key: slot, value })), left }
}
/** `join` keeps the better of both; `replace` puts the parcel in the place of everything that is here. Either way what was here goes to the attic first.
 * Returns how many battles found no place, or null when this device has no room for the parcel; then nothing has changed. */
export async function importAll(parcel: Parcel, how: 'join' | 'replace'): Promise<{ left: number } | null> {
  try { await backUp() } catch { return null }
  const before = new Map([...parts].filter(([, o]) => o.progress).map(([name, { part }]) => [name, part.read()])), saved = readSave(), { shared } = parcel, join = how === 'join'
  const undo = () => { writeSave(saved); for (const [name, value] of before) parts.get(name)!.part.write(value); return null }
  const best = { ...shared.best }
  if (join) for (const [band, seconds] of Object.entries(saved.best)) best[band] = Math.min(seconds, best[band] ?? Infinity)
  writeSave({ levels: join ? bestOf(saved.levels, shared.levels) : shared.levels, best, taught: join ? saved.taught || shared.taught : shared.taught })
  for (const [name, { part, progress }] of parts) {
    if (!progress || name === house.name) continue
    const theirs = parcel.parts[name] as object | undefined, mine = part.read(), as = joins.get(name)
    if (join) { if (theirs) part.write(as ? as(mine as never, theirs as never) : { ...mine, ...theirs }) } else { part.clear(); if (theirs) part.write(theirs) }
  }
  if (!settledHere()) return undo()
  const mark = era()
  try {
    const battles = await battlesHere(), reels = await own<Reel>('reels'), known = new Set(join ? reels.map(o => o.id) : [])
    const { changes, left } = moved(parcel.battles, new Map(join ? battles.map(save => [save.slot, save]) : []), mark)
    // Everything in one go: whoever loses power in the middle has either the old or the new.
    await (await openShelf()).swap([
      ...join ? [] : [...battles.map(({ slot }): Change => ({ store: 'battles', key: slot })), ...reels.flatMap(o => gone(o.id))], ...changes,
      ...parcel.tapes.filter(o => !known.has(o.reel.id)).flatMap(({ reel, tape }): Change[] => [{ store: 'tapes', key: reel.id, value: tape }, { store: 'reels', key: reel.id, value: { ...reel, era: mark } }]),
    ])
    if (!join) forgetGallery()
    tellGallery(); changed()
    return { left }
  } catch { return undo() }
}
/** Everything back to how it was at the time of a backup. What is here now is backed up first. */
export async function restoreBackup({ text }: Attic): Promise<boolean> { try { return !!await importAll((await openParcel(text)).parcel, 'replace') } catch { return false } }
/** Clears all progress of this game and nothing else. Says no when it could not be backed up; then nothing has been cleared. */
export async function startOver(): Promise<boolean> {
  try {
    await backUp()
    await (await openShelf()).swap([...(await battlesHere()).map(({ slot }): Change => ({ store: 'battles', key: slot })), ...(await own<Reel>('reels')).flatMap(o => gone(o.id))])
  } catch { return false }
  writeSave({ levels: {}, best: {}, taught: false })
  for (const { part, progress } of parts.values()) if (progress) part.clear()
  forgetGallery(); changed()
  return true
}
