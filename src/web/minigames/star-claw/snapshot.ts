// A battle put away and taken out again, exactly as it was: every soldier, shot, building, order and die. Whoever goes on
// from a snapshot gets, step for step, the battle that would have gone on without it. Snapshots are plain data with flat
// arrays in them, so they fit into IndexedDB as they are; `pack` turns one into text for a file and `unpack` back.
import { Commander, DOCTRINES, type Deed, type Doctrine, type Duties } from './commander'
import { buildById, tacticById, UNITS } from './content'
import { CAPACITY, GUNS, SHOT_FIELDS, type ShotLog } from './crowd'
import { Battle, type Struct } from './engine'
import type { Site } from './contest'
import type { BattleConfig, Side } from './types'

type Row = Float32Array | Float64Array | Int32Array | Int8Array | Uint8Array | Uint16Array | Uint32Array
export interface CommanderState { side: Side; wit: number; doctrine: string; duties: Duties; deed: Deed | null; numbers: Record<string, unknown> }
export interface Snapshot {
  v: 1
  /** Tells apart editions of the game whose units and guns are numbered differently. */
  print: string
  config: BattleConfig; seed: number
  battle: Record<string, unknown>; structs: Record<string, unknown>[]; sides: Record<string, unknown>[]
  contest: Record<string, unknown>; sites: Record<string, unknown>[]; sky: Record<string, unknown>
  crowd: Record<string, unknown>; rows: Record<string, Row>
  /** Shots on their way, in the order in which they land. */
  hits: { slot: Uint8Array; rows: Record<string, Row> }
  generals: CommanderState[]
}

/** Changes with the list of units, buildings and guns, because troops and shots are kept by their numbers. */
export const PRINT = (() => {
  let h = 2166136261
  for (const c of [...UNITS.map(u => u.id), GUNS.length, ...buildById.keys()].join()) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0).toString(36)
})()

// Private parts are nobody's business but this file's, which is the only one that has to know all of them.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Open = any
const BODY = ['x', 'y', 'px', 'py', 'hp', 'max', 'type', 'side', 'rank', 'veiled', 'lit', 'litAt', 'alive', 'gen', 'heading', 'fired', 'aiming', 'hurtAt', 'slow', 'slowBy', 'duty', 'post', 'crew', 'special', 'lane', 'target', 'tgen', 'mark', 'cool', 'cool2', 'shoveX', 'shoveY'] as const
const HIT = ['hFoe', 'hGen', 'hGun', 'hSide', 'hDuty', 'hPost', 'hX', 'hY', 'hDamage', 'hRaze', 'hMark'] as const
const BATTLE = ['time', 'ticks', 'winner', 'front', 'guard', 'nextId', 'mission', 'colossus'] as const
const CROWD = ['top', 'firing', 'shots', 'grade', 'striker'] as const
const SIDE = ['gold', 'eco', 'frenzyUntil', 'frenzyBy', 'pulseUntil', 'pulseBy', 'edge', 'sightline', 'scrap', 'cover', 'given', 'gifted', 'arms', 'zeal', 'ward', 'salvo', 'volleyAt', 'eggs', 'heat', 'perilUntil', 'spent', 'count', 'power'] as const
const SKY = ['next', 'until', 'pods', 'bolt', 'count'] as const
const GENERAL = ['seed', 'wake', 'scout', 'full', 'output', 'bought', 'mix', 'pressed'] as const
const take = (from: Open, keys: readonly string[]) => Object.fromEntries(keys.map(key => [key, structuredClone(from[key])]))
const give = (to: Open, from: Open, keys: readonly string[]) => { for (const key of keys) to[key] = structuredClone(from[key]) }

/** The shots that can still be seen. */
function visible(log: ShotLog, now: number) {
  const out: number[] = []
  for (let k = Math.max(0, log.count - log.size); k < log.count; k++) { const at = k % log.size * SHOT_FIELDS; if (log.data[at + 6] + log.data[at + 7] + .6 > now) out.push(...log.data.subarray(at, at + SHOT_FIELDS)) }
  return Float32Array.from(out)
}
export function capture(battle: Battle, generals: readonly Commander[] = []): Snapshot {
  const crowd: Open = battle.crowd, contest: Open = battle.contest, sky: Open = battle.sky, open: Open = battle
  // Everybody who has ever been there: a shot still remembers which life of a place in the list it was meant for.
  let high = 0
  for (let i = 0; i < CAPACITY; i++) if (crowd.gen[i]) high = i + 1
  const rows: Record<string, Row> = {}, hits: Record<string, Row> = {}, slots: number[] = [], order: number[] = []
  for (const key of BODY) rows[key] = crowd[key].slice(0, high)
  for (const key of ['kills', 'harm', 'siege', 'made', 'lost'] as const) rows['tally:' + key] = battle.crowd.tally[key].slice()
  rows.weight0 = crowd.weight[0].slice(); rows.weight1 = crowd.weight[1].slice(); rows.free = Int32Array.from(crowd.free)
  rows.log = visible(crowd.log, battle.time); rows.heavy = visible(crowd.heavy, battle.time)
  rows.coming = contest.coming.slice(); rows.calm = contest.calm.slice()
  crowd.due.forEach((first: number, slot: number) => { for (let n = first; n >= 0; n = crowd.hNext[n]) { slots.push(slot); order.push(n) } })
  for (const key of HIT) { const row = crowd[key], out = hits[key] = new row.constructor(order.length); order.forEach((n, k) => { out[k] = row[n] }) }
  return {
    v: 1, print: PRINT, config: structuredClone(battle.config), seed: battle.seed,
    battle: { ...take(open, [...BATTLE, 'pools', 'falling']), dice: battle.random.state },
    structs: battle.structs.map(({ def, ...rest }) => ({ ...structuredClone(rest), def: def?.id })),
    sides: battle.sides.map(own => ({ ...take(own, SIDE), mods: { ...own.mods }, stats: structuredClone(own.stats), core: own.core.id, done: [...own.done], tactics: own.tactics.map(o => [o.def.id, o.charge]) })),
    contest: { ...take(contest, ['raids', 'hunts', 'reserve', 'nextId']) },
    sites: battle.contest.sites.map(({ def: _, turrets, ...rest }) => ({ ...structuredClone(rest), turrets: turrets.map(s => s.id) })),
    sky: { ...take(sky, SKY), dice: sky.random.state },
    crowd: { ...take(crowd, CROWD), high, hidden: [...battle.crowd.hidden] }, rows, hits: { slot: Uint8Array.from(slots), rows: hits },
    generals: generals.map((general: Open) => ({ side: general.side, wit: general.wit, doctrine: general.doctrine.id, duties: { ...general.duties }, deed: structuredClone(general.deed), numbers: take(general, GENERAL) })),
  }
}

/** Whether this edition of the game can go on with a snapshot. */
export const fits = (shot: unknown): shot is Snapshot => { const s = shot as Snapshot | null; return !!s && s.v === 1 && s.print === PRINT && !!s.config && !!s.rows?.x && !!s.hits?.slot && Array.isArray(s.structs) && s.sides?.length === 2 }

/** Throws when the snapshot is damaged or comes from another edition. */
export function restore(shot: Snapshot, known: (doctrine: string) => Doctrine | undefined = id => DOCTRINES.find(d => d.id === id)): { battle: Battle; generals: Commander[] } {
  if (!fits(shot)) throw Error('This battle was saved by another edition of the game')
  const battle = new Battle(structuredClone(shot.config), shot.seed), open: Open = battle, crowd: Open = battle.crowd, contest: Open = battle.contest, sky: Open = battle.sky, { rows } = shot, high = shot.crowd.high as number
  // ---- buildings, by their numbers
  give(open, shot.battle, [...BATTLE, 'pools', 'falling']); battle.random.state = shot.battle.dice as number
  battle.structs = shot.structs.map(({ def, ...rest }): Struct => {
    if (def && !buildById.has(def as string)) throw Error('Unknown building ' + def)
    return { ...structuredClone(rest) as unknown as Struct, def: def ? buildById.get(def as string) : undefined }
  })
  open.byId.clear(); for (const s of battle.structs) open.byId.set(s.id, s)
  shot.sides.forEach((from: Open, k) => {
    const own = battle.sides[k]
    give(own, from, [...SIDE, 'mods', 'stats']); own.done = new Set(from.done); own.core = battle.structById(from.core)!
    if (!own.core) throw Error('A core is missing')
    own.tactics = from.tactics.map(([id, charge]: [string, number]) => ({ def: tacticById.get(id)!, charge }))
  })
  open.survey()
  // ---- places
  give(contest, shot.contest, ['raids', 'nextId'])
  for (const side of [0, 1] as const) { contest.hunts[side].splice(0, 99, ...(shot.contest.hunts as number[][])[side]); contest.reserve[side] = (shot.contest.reserve as number[])[side] }
  contest.coming.set(rows.coming); contest.calm.set(rows.calm)
  shot.sites.forEach(({ turrets, ...rest }, k) => { Object.assign(battle.contest.sites[k] as Site, structuredClone(rest)); battle.contest.sites[k].turrets = (turrets as number[]).map(id => battle.structById(id)!).filter(Boolean) })
  give(sky, shot.sky, SKY); sky.random.state = shot.sky.dice as number
  // ---- troops
  crowd.gen.fill(0); crowd.alive.fill(0)
  for (const key of BODY) crowd[key].set(rows[key])
  for (const key of ['kills', 'harm', 'siege', 'made', 'lost'] as const) battle.crowd.tally[key].set(rows['tally:' + key])
  crowd.free = [...rows.free]
  crowd.top = high; crowd.index()
  give(crowd, shot.crowd, CROWD); crowd.weight[0].set(rows.weight0); crowd.weight[1].set(rows.weight1)
  ;(shot.crowd.hidden as number[]).forEach((n, k) => { crowd.hidden[k] = n })
  for (const key of ['log', 'heavy'] as const) { crowd[key].data.set(rows[key]); crowd[key].count = rows[key].length / SHOT_FIELDS }
  // ---- shots on their way; the last of a slot goes in first, because every new one is put in front
  const { slot, rows: hits } = shot.hits
  crowd.due.fill(-1); crowd.hLeft = crowd.hFree.length
  for (let i = 0; i < crowd.hFree.length; i++) crowd.hFree[i] = crowd.hFree.length - 1 - i
  for (let k = slot.length - 1; k >= 0; k--) {
    const n = crowd.hFree[--crowd.hLeft]
    for (const key of HIT) crowd[key][n] = hits[key][k]
    crowd.hNext[n] = crowd.due[slot[k]]; crowd.due[slot[k]] = n
  }
  const generals = shot.generals.map(({ side, wit, doctrine, duties, deed, numbers }) => {
    const general = new Commander(battle, side, { wit, doctrine: known(doctrine), duties: { ...duties } })
    give(general, numbers, GENERAL); general.deed = structuredClone(deed)
    return general
  })
  return { battle, generals }
}

// ---- as text ------------------------------------------------------------------------------------
const KINDS = { f4: Float32Array, f8: Float64Array, i4: Int32Array, i1: Int8Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array } as const
const bytesToText = (bytes: Uint8Array) => { let out = ''; for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(out) }
const textToBytes = (text: string) => { const raw = atob(text), out = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out }
/** Any plain data with flat arrays and infinities in it as JSON. */
export const write = (data: unknown) => JSON.stringify(data, (_, value) => {
  if (value === Infinity) return { $: 'inf' }
  if (ArrayBuffer.isView(value)) { const [kind] = Object.entries(KINDS).find(([, type]) => value instanceof type)!; return { $: kind, d: bytesToText(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) } }
  return value
})
export const read = (text: string): unknown => JSON.parse(text, (_, value) => {
  if (!value || typeof value !== 'object' || !('$' in value)) return value
  if (value.$ === 'inf') return Infinity
  const type = KINDS[value.$ as keyof typeof KINDS]
  return type ? new type(textToBytes(value.d).buffer) : value
})
const through = async (data: BlobPart, stream: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, BufferSource>)).arrayBuffer())
/** Small enough for a file: squeezed and written with letters. */
export const pack = async (data: unknown) => bytesToText(await through(write(data), new CompressionStream('gzip')))
export const unpack = async (text: string): Promise<unknown> => read(new TextDecoder().decode(await through(textToBytes(text), new DecompressionStream('gzip'))))
