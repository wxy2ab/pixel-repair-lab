// A battle put away between two steps and taken out again, to the last bit: whoever goes on from a snapshot gets the battle that would
// have gone on without it. Nothing is listed by hand here. The walk begins at the session and takes along whatever it finds: bodies,
// shots, buildings, generals with their thoughts, the task, the books. What never changes, like units and weapons, is only named.
// Whatever a class can work out again by itself it lists in a static `fixed`, and it is left out.
import { ARMS, RACES, researchById, UNITS } from './content'
import { DOCTRINES } from './commander'
import { EDITION } from './edition'
import { LESSONS } from './levels'
import { MISSIONS } from './missions'
import { planOfEndless, planOfLevel, type Plan } from './plan'
import { Session } from './session'
import { SITES } from './sites'
import { SKIES } from './sky'
import { planOf } from './tasks'

type Flat = Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Uint32Array | Float32Array | Float64Array
type Loose = Record<string, unknown>
/** How the things of a battle are written down. Numbers, words and truths stand for themselves. */
type Kept =
  | { r: number } /** Another entry of the list. */
  | { at: string } /** One of the living parts of the session, by the way that leads to it. */
  | { def: string } /** Something that never changes, by its place in the tables. */
  | { dice: number }
type Node =
  | { a: unknown[] } | { o: Loose } | { m: [unknown, unknown][] } | { s: unknown[] }
  /** A flat list: its full length, what the rest of it is filled with, and its head. */
  | { n: number; v: number; d: Flat }
export interface Snapshot {
  v: 1
  /** Tells apart editions of the game, see `editionOf`. */
  print: string
  id: string; plan: Plan
  /** Steps of the battle. */
  t: number
  parts: Record<string, Loose>; nodes: Node[]
}

/** Everything that never changes, under the name of its table. */
const TABLES: Readonly<Record<string, unknown>> = { units: UNITS, races: RACES, arms: ARMS, sites: SITES, skies: SKIES, doctrines: DOCTRINES, research: [...researchById.values()] }
let names: Map<object, string> | null = null
function nameOf(value: object): string | undefined {
  if (!names) {
    const found = names = new Map<object, string>()
    const walk = (value: unknown, path: string) => {
      if (!value || typeof value !== 'object' || ArrayBuffer.isView(value) || found.has(value)) return
      found.set(value, path)
      for (const [key, part] of Object.entries(value)) walk(part, path + '/' + key)
    }
    for (const [name, table] of Object.entries(TABLES)) for (const [key, value] of Object.entries(table as object)) walk(value, name + '/' + key)
  }
  return names.get(value)
}
const lookUp = (path: string) => {
  const found = path.split('/').reduce<unknown>((at, key, k) => k ? (at as Loose | undefined)?.[key] : TABLES[key], undefined)
  if (!found) throw Error('This battle knows something that is no longer there: ' + path)
  return found
}
const isPlain = (value: object) => { const proto: unknown = Object.getPrototypeOf(value); return proto === Object.prototype || proto === null }
const fixedOf = (value: object) => (value.constructor as unknown as { fixed?: readonly string[] }).fixed ?? []
const isDice = (value: unknown): value is { state: number } => typeof value === 'function' && typeof (value as unknown as { state?: unknown }).state === 'number'

/** The edition of the game as far as a battle put away depends on it: the numbers of units, weapons and buildings, and what a battle, its books and every task are made of. A battle that comes back into
 * an edition with one more clock on its camps would go on with a hole in it, and nobody would notice before the camps went mad. `EDITION` is what this says; a test compares the
 * two, and `scripts/interstellar-reel.ts` writes the new word down. */
export function editionOf(): string {
  const words = [...UNITS.map(u => u.id), ARMS.length, ...RACES.flatMap(race => race.builds.map(b => b.id)), ...researchById.keys(), 'edition 2'], seen = new Set<object>()
  const walk = (value: unknown, path: string) => {
    if (!value || typeof value !== 'object' || seen.has(value) || nameOf(value)) return
    seen.add(value)
    if (ArrayBuffer.isView(value)) { words.push(`${path} ${Object.prototype.toString.call(value)} ${(value as Flat).length}`); return }
    if (Array.isArray(value) || value instanceof Set) { for (const part of value) walk(part, path + '[]'); return }
    if (value instanceof Map) { for (const part of value.values()) walk(part, path + '{}'); return }
    const fixed = isPlain(value) ? [] : fixedOf(value), keys = Object.keys(value).filter(key => !fixed.includes(key) && (value as Loose)[key] !== undefined).sort()
    words.push(path + ' ' + keys.join()); for (const key of keys) walk((value as Loose)[key], path + '.' + key)
  }
  walk(new Session(planOfLevel(1, 1)), 'session'); walk(new Session(planOfLevel(LESSONS + 1, 1)), 'session')
  for (const n of MISSIONS.keys()) walk(new Session(planOf(n, 1)).mission, 'task ' + n)
  walk(new Session(planOfEndless({ race: 'human', map: 'causeway', layout: 0, band: 'soldier' }, 1)).mission, 'endless')
  let h = 2166136261
  for (const c of [...new Set(words)].join('\n')) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0).toString(36)
}

export function capture(session: Session): Snapshot {
  const parts: Record<string, Loose> = {}, nodes: Node[] = [], known = new Map<object, Kept>()
  const keep = (value: unknown, path: string): unknown => {
    if (value === null || typeof value !== 'object') {
      if (typeof value !== 'function') return value
      if (isDice(value)) return { dice: value.state }
      throw Error('A function has no place in a snapshot: ' + path)
    }
    const before = known.get(value)
    if (before) return before
    if (ArrayBuffer.isView(value)) return point(value, flat(value as Flat))
    const name = nameOf(value)
    if (name) { const ref = { def: name }; known.set(value, ref); return ref }
    if (Array.isArray(value)) { const list: unknown[] = [], ref = point(value, { a: list }); for (let k = 0; k < value.length; k++) list.push(keep(value[k], path + '.' + k)); return ref }
    if (value instanceof Map) { const list: [unknown, unknown][] = [], ref = point(value, { m: list }); for (const [key, part] of value as Map<unknown, unknown>) list.push([keep(key, path + '.key'), keep(part, path + '.value')]); return ref }
    if (value instanceof Set) { const list: unknown[] = [], ref = point(value, { s: list }); for (const part of value) list.push(keep(part, path + '.entry')); return ref }
    if (isPlain(value)) { const o: Loose = {}, ref = point(value, { o }); for (const [key, part] of Object.entries(value)) o[key] = keep(part, path + '.' + key); return ref }
    // A living part: the new session has the same one in the same place.
    const own: Loose = {}, ref = { at: path }, fixed = fixedOf(value)
    known.set(value, ref); parts[path] = own
    for (const key of Object.keys(value)) if (!fixed.includes(key)) own[key] = keep((value as Loose)[key], path ? path + '.' + key : key)
    return ref
  }
  const point = (value: object, node: Node): Kept => { const ref = { r: nodes.push(node) - 1 }; known.set(value, ref); return ref }
  keep(session, '')
  return { v: 1, print: EDITION, id: session.id, plan: structuredClone(session.plan), t: session.battle.ticks, parts, nodes }
}
/** Leaves out the end of a list as far as it is all the same. */
function flat(list: Flat): Node {
  const v = list.length ? list[list.length - 1] : 0
  let n = list.length
  while (n > 0 && Object.is(list[n - 1], v)) n--
  return { n: list.length, v, d: list.slice(0, n) }
}

/** Whether this edition of the game can go on with a snapshot. */
export const fits = (shot: unknown): shot is Snapshot => { const s = shot as Partial<Snapshot> | null; return !!s && s.v === 1 && s.print === EDITION && typeof s.id === 'string' && !!s.plan && !!s.parts?.['']?.battle && Array.isArray(s.nodes) }

/** Throws when the snapshot is damaged or comes from another edition. With `plan` it is taken up for another purpose, for practice for example. */
export function restore(shot: Snapshot, plan: Plan = shot.plan, id = shot.id): Session {
  if (!fits(shot)) throw Error('This battle was saved by another edition of the game')
  const session = new Session(structuredClone(plan), id), made: unknown[] = [], living = new Map<string, Loose>()
  const partAt = (path: string): Loose => {
    let part = living.get(path)
    if (!part) {
      part = (path ? path.split('.').reduce<unknown>((at, key) => (at as Loose | undefined)?.[key], session) : session) as Loose
      if (!part || typeof part !== 'object') throw Error('This battle has a part that is no longer there: ' + path)
      living.set(path, part)
    }
    return part
  }
  // The living parts are looked up before anything in the new session changes.
  for (const path of Object.keys(shot.parts)) partAt(path)
  const give = (kept: unknown): unknown => {
    if (kept === null || typeof kept !== 'object') return kept
    if ('at' in kept) return partAt((kept as { at: string }).at)
    if ('def' in kept) return lookUp((kept as { def: string }).def)
    if (!('r' in kept)) throw Error('Damaged snapshot')
    const { r } = kept as { r: number }
    if (r in made) return made[r]
    const node = shot.nodes[r]
    if (!node) throw Error('Damaged snapshot')
    if ('d' in node) return made[r] = unfold(node, new (node.d.constructor as new (n: number) => Flat)(node.n))
    if ('a' in node) { const list: unknown[] = made[r] = []; for (const part of node.a) list.push(give(part)); return list }
    if ('m' in node) { const map = made[r] = new Map<unknown, unknown>(); for (const [key, part] of node.m) map.set(give(key), give(part)); return map }
    if ('s' in node) { const set = made[r] = new Set<unknown>(); for (const part of node.s) set.add(give(part)); return set }
    const o: Loose = made[r] = {}
    for (const [key, part] of Object.entries(node.o)) o[key] = give(part)
    return o
  }
  for (const [path, own] of Object.entries(shot.parts)) {
    // Whatever the books have learned to count since then is not in the snapshot; it stays as it is at the start of a battle.
    const part = partAt(path)
    for (const [key, kept] of Object.entries(own)) {
      const now = part[key]
      if (kept && typeof kept === 'object' && 'dice' in kept) { if (!isDice(now)) throw Error('Damaged snapshot'); now.state = (kept as { dice: number }).dice; continue }
      // Flat lists stay where they are: others may hold on to them.
      if (kept && typeof kept === 'object' && 'r' in kept && ArrayBuffer.isView(now)) {
        const { r } = kept as { r: number }, node = shot.nodes[r]
        if (node && 'd' in node && node.n === (now as Flat).length && node.d.constructor === now.constructor && !(r in made)) { made[r] = unfold(node, now as Flat); continue }
      }
      part[key] = give(kept)
    }
  }
  session.battle.resurvey()
  return session
}
const unfold = ({ v, d }: { v: number; d: Flat }, into: Flat) => { into.fill(v); into.set(d as never); return into }

// ---- as text ------------------------------------------------------------------------------------
const KINDS = { i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, i4: Int32Array, u4: Uint32Array, f4: Float32Array, f8: Float64Array } as const
const bytesToText = (bytes: Uint8Array) => { let out = ''; for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(out) }
const textToBytes = (text: string) => { const raw = atob(text), out = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out }
/** Any plain data, with flat lists and numbers that JSON does not know. */
export const write = (data: unknown) => JSON.stringify(data, (_, value: unknown) => {
  if (value === undefined) return { $: 'none' }
  if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0))) return { $: Object.is(value, -0) ? '-0' : String(value) }
  if (ArrayBuffer.isView(value)) { const [kind] = Object.entries(KINDS).find(([, type]) => value instanceof type)!; return { $: kind, d: bytesToText(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) } }
  return value
})
export const read = (text: string): unknown => {
  const free = (value: unknown): unknown => {
    if (!value || typeof value !== 'object') return value
    if ('$' in value) {
      const { $, d } = value as { $: string; d?: string }
      if ($ === 'none') return undefined
      const type = KINDS[$ as keyof typeof KINDS] as (typeof KINDS)[keyof typeof KINDS] | undefined
      return type ? new type(textToBytes(d ?? '').buffer) : Number($)
    }
    for (const key of Object.keys(value)) (value as Loose)[key] = free((value as Loose)[key])
    return value
  }
  return free(JSON.parse(text))
}
const through = async (data: BlobPart, stream: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, BufferSource>)).arrayBuffer())
/** Small enough for a file: squeezed, and written in letters. */
export const pack = async (data: unknown) => bytesToText(await through(write(data), new CompressionStream('gzip')))
/** Stops at `most` bytes, so that a broken or a wicked file cannot fill the memory. */
export async function unpack(text: string, most = 120e6): Promise<unknown> {
  const reader = new Blob([textToBytes(text)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), parts: Uint8Array[] = []
  for (let size = 0; ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); if ((size += value.length) > most) { await reader.cancel(); throw Error('Too large') } }
  return read(await new Blob(parts as BlobPart[]).text())
}
/** A short word for the state of a battle: the same battle has the same one on every device. */
export function seal(session: Session): string {
  const { battle: { crowd, sides, structs, ticks, random } } = session, bits = new DataView(new ArrayBuffer(8))
  let h = 2166136261
  const add = (v: number) => { bits.setFloat64(0, v); for (let k = 0; k < 8; k++) h = Math.imul(h ^ bits.getUint8(k), 16777619) }
  add(ticks); add(random.state); add(crowd.top)
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) { add(crowd.type[i]); add(crowd.side[i]); add(crowd.x[i]); add(crowd.y[i]); add(crowd.hp[i]) }
  for (const s of structs) { add(s.id); add(s.hp); add(s.level) }
  for (const own of sides) { add(own.gold); add(own.core.hp) }
  return (h >>> 0).toString(36)
}
