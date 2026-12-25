// IndexedDB's structured clone keeps typed arrays, Maps, Sets and shared references together.
// Store a fixed-step boundary, never a replay of the entire run. Only the immutable level
// (which contains functions), the pilot's backlink and already dispatched FX are left out.
import { Autopilot, AUTO_MODES } from '../../src/web/minigames/horde-rush/autopilot'
import { Battle } from '../../src/web/minigames/horde-rush/engine'
import { CAP, Crowd } from '../../src/web/minigames/horde-rush/crowd'
import { FlowField, Ground } from '../../src/web/minigames/horde-rush/ground'
import { Squads, type Squad } from '../../src/web/minigames/horde-rush/squads'
import { Rng } from '../../src/web/minigames/horde-rush/rng'
import { CRACKS } from '../../src/web/minigames/horde-rush/tactics'
import { UNITS } from '../../src/web/minigames/horde-rush/units'
import type { Grade } from '../../src/web/minigames/horde-rush/grades'
import type { LevelDef } from '../../src/web/minigames/horde-rush/levels'
import type { Point } from '../../src/web/minigames/horde-rush/ground'
import type { Tab, Tool } from '../../src/web/minigames/horde-rush/panels'
import type { AceKind, Text } from '../../src/web/minigames/horde-rush/types'
import type { EndlessOptions } from './campaign'
import type { TrackerData } from './achievements'

export type Slot = 'story' | 'side' | 'endless'
export interface SaveInfo {
  slot: Slot
  level: number
  /** How hard it is. Saves from before there was a choice have none: they are ordinary ones. */
  grade?: Grade
  title: Text
  wave: number
  cleared: number
  at: number
  seconds: number
  core: number
  coreMax: number
  endless?: EndlessOptions
}
export interface Controls {
  camera: { x: number; z: number; dist: number }
  speed: number
  map: boolean
  folded: boolean
  tutorial: number
  tab?: Tab
  roads?: boolean
  follow?: boolean
  tool?: Tool | null
  hold?: (Point & { set: boolean; a?: Point; b?: Point }) | null
  pick?: { do: 'building' | 'wall'; id: number } | { do: 'auto' } | { do: 'ace'; kind: AceKind } | null
}

// Change this when interpreting saved simulation state requires a migration. Version 1 knew neither the breath of the war horn,
// tactics and commands nor the cracks in the crystal. In version 2 troops on hold waited in front of their tower, there was no
// command tent, and the stand-in never blew the horn.
const RULES = 3

export function capture(battle: Battle, pilot: Autopilot) {
  const { level, fx: _fx, ...state } = battle
  return structuredClone({
    rules: RULES, level: level.id, grade: level.grade ?? 0, waves: level.waves.length, endless: !!level.endless,
    state, pilot: { ...pilot, b: undefined },
  })
}

export type Snapshot = ReturnType<typeof capture>
export interface StoredGame {
  info: SaveInfo
  snapshot: Snapshot
  controls: Controls
  tracker: TrackerData
}

function fill(old: object, now: object) { for (const [k, v] of Object.entries(now)) if (!(k in old)) Object.assign(old, { [k]: v }) }
/** An older battle goes on where it stopped, under the new rules: whatever it has never heard of is taken from a new one. */
function modernise(def: LevelDef, { state: s, pilot }: Snapshot) {
  const { level: _level, fx: _fx, ...fresh } = new Battle(def), { hp, max } = s.core
  fill(s.core, { cracks: CRACKS.at.filter(k => hp <= max * k).length })
  fill(s.tally, fresh.tally)
  fill(s.map, fresh.map)
  fill(s, fresh)
  const idle: Partial<Squad> = { rest: 0, tie: '', wing: 0, lurks: false, raider: false, levy: 0, fray: -9, pin: -9, dazed: 0, upset: 0, foeId: 0, foeSide: 0, foeT: -9 }
  for (const q of s.squads.list) fill(q, idle)
  // Camps on hold look for a new place, behind the tower this time.
  for (const o of s.buildings) if (o.stance === 'hold' && o.post && !o.post.pass) { o.post = null; o.posted = -1 }
  const { b: _b, ...clerk } = new Autopilot(new Battle(def)) as unknown as Record<string, unknown>
  fill(pilot, clerk)
}

/** Consumes the copy returned by IndexedDB. Never touch the persisted entry on load failure. */
export function restore(def: LevelDef, snapshot: Snapshot) {
  const { state: s } = snapshot
  if (![1, 2, RULES].includes(snapshot.rules) || snapshot.level !== def.id || (snapshot.grade ?? 0) !== (def.grade ?? 0) || snapshot.waves !== def.waves.length ||
    snapshot.endless !== !!def.endless || s.map.spec.seed !== def.map.seed || s.map.spec.topology !== def.map.topology ||
    s.map.spec.biome !== def.map.biome || s.map.spec.gates !== def.map.gates || s.map.spec.mirror !== def.map.mirror ||
    s.phase !== 'playing' && s.phase !== 'ready' || !Number.isSafeInteger(s.wave) || s.wave < 0 ||
    !def.endless && s.wave > def.waves.length || !Number.isFinite(s.clock) || !(s.core.hp > 0) ||
    !(s.crowd.hp instanceof Float32Array) || s.crowd.hp.length !== CAP || s.crowd.n > CAP ||
    !(s.squads.byId instanceof Map) || !AUTO_MODES.includes(snapshot.pilot.mode)) throw new Error('Incompatible battle')
  if (snapshot.rules < RULES) modernise(def, snapshot)

  // Classes have no native private slots. The navigation caches and their exact ages matter
  // while a unit is turning or is waiting at a blocked entrance.
  const battle = Object.setPrototypeOf(Object.assign(s, { level: def, fx: [] }), Battle.prototype) as Battle
  Object.setPrototypeOf(s.map.ground, Ground.prototype)
  Object.setPrototypeOf(s.rng, Rng.prototype)
  Object.setPrototypeOf(s.crowd, Crowd.prototype)
  Object.setPrototypeOf(s.squads, Squads.prototype)
  Object.setPrototypeOf(s.toCore, FlowField.prototype)
  Object.setPrototypeOf(battle['spare'], FlowField.prototype)
  for (const lane of battle['lanes']) Object.setPrototypeOf(lane.field, FlowField.prototype)

  // Squads merge by reference to the unit definition, including squads spawned *after* load.
  for (const q of s.squads.list) {
    q.def = UNITS[q.def.kind]
    if (!q.def || s.squads.byId.get(q.id) !== q) throw new Error('Invalid formation')
  }
  for (let i = 0; i < s.crowd.n; i++) {
    if (s.crowd.def[i]) s.crowd.def[i] = UNITS[s.crowd.def[i].kind]
    if (s.crowd.alive[i] && !s.crowd.def[i]) throw new Error('Invalid unit')
  }
  const pilot = Object.setPrototypeOf({ ...snapshot.pilot, b: battle }, Autopilot.prototype) as Autopilot
  return { battle, pilot }
}

// Maintain one small menu index and one simulation per slot. Both stores are updated in
// a single transaction, so a failed write cannot erase the last successful save.
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('horde-rush:battles:' + (location.protocol === 'file:' ? 'offline' : 'web'), 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('index')
      open.result.createObjectStore('games')
    }
    open.onerror = () => reject(open.error)
    open.onblocked = () => { open.onsuccess = () => open.result.close(); reject(new Error('Database busy')) }
    open.onsuccess = () => resolve(open.result)
  })
}

async function transaction<T>(mode: IDBTransactionMode, run: (tx: IDBTransaction) => IDBRequest<T>) {
  const db = await database()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['index', 'games'], mode)
      tx.onabort = () => reject(tx.error)
      try {
        const request = run(tx)
        tx.oncomplete = () => resolve(request.result)
      } catch (error) { tx.abort(); reject(error) }
    })
  } finally { db.close() }
}

// Serialize writes and deletes in invocation order. In particular, an in-flight autosave
// must never resurrect a settled battle while returning to the title screen.
let pending = Promise.resolve()
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const result = pending.then(job)
  pending = result.then(() => {}, () => {})
  return result
}

export const listSaves = () => enqueue(() => transaction<SaveInfo[]>('readonly', tx => tx.objectStore('index').getAll()))
export const readSave = (slot: Slot) => enqueue(() => transaction<StoredGame | undefined>('readonly', tx => tx.objectStore('games').get(slot)))
export const writeSave = (game: StoredGame) => enqueue(() => transaction('readwrite', tx => {
  tx.objectStore('games').put(game, game.info.slot)
  return tx.objectStore('index').put(game.info, game.info.slot)
}))
export const deleteSave = (slot: Slot) => enqueue(() => transaction('readwrite', tx => {
  tx.objectStore('games').delete(slot)
  return tx.objectStore('index').delete(slot)
}))
