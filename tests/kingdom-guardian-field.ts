// A small battlefield for the tests of Kingdom Guardian: just these blocks, a rich player and whatever a test puts there.
import assert from 'node:assert/strict'
import { ALLY, FOE } from '../src/web/minigames/kingdom-guardian/crowd'
import { Battle, DT, type Fx } from '../src/web/minigames/kingdom-guardian/engine'
import type { Form } from '../src/web/minigames/kingdom-guardian/formations'
import { nearestOn, straightRoute } from '../src/web/minigames/kingdom-guardian/ground'
import { levelDef, type Group, type LevelDef } from '../src/web/minigames/kingdom-guardian/levels'
import type { Squad } from '../src/web/minigames/kingdom-guardian/squads'
import { BUILDS, MINES, WALLS, type BuildKind } from '../src/web/minigames/kingdom-guardian/tech'
import type { UnitKind } from '../src/web/minigames/kingdom-guardian/types'
import { UNITS, worth } from '../src/web/minigames/kingdom-guardian/units'

export type Block = Partial<Group> & Pick<Group, 'kind' | 'count'>
/** A rich player on the map of a level who faces just these blocks, all in one wave after `prep` seconds. */
export function field(groups: Block[], o: Partial<LevelDef> = {}, level = 2) {
  return new Battle({
    ...levelDef(level), prep: .5, gold: 1e5, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true, commands: undefined, knows: {},
    waves: [groups.map(g => ({ at: 0, files: 10, gate: 0, lane: 0, ...g }))], ...o,
  })
}
/** Lets a battle run until something is true or the time is up, and hands over whatever happens in it. */
export function run(b: Battle, seconds: number, done?: () => boolean, hear?: (e: Fx) => void) {
  if (b.phase === 'ready') b.start()
  for (let i = 0; i < seconds / DT && b.phase === 'playing'; i++) { b.step(); if (hear) b.fx.forEach(hear); b.fx.length = 0; if (done?.()) return true }
  return !done
}
/** Takes the hero out of the picture, so that only what a test puts there does any harm. */
export function alone(b: Battle) { if (b.hero.i >= 0) { b.crowd.remove(b.hero.i); b.hero.i = -1 } b.hero.away = 1e9; return b }
export const roadside = (b: Battle, x: number, z: number) => Math.min(...b.roads.map(r => nearestOn(r, x, z).distance))
/** Puts up a building at the free spot closest to a point of the road, at least so far from its middle. */
export function raise(b: Battle, kind: BuildKind, along: number, off: number, level = 1) {
  const road = b.roads[0], i = Math.round(road.n * along), spots: { x: number; z: number; d: number }[] = []
  for (let z = 6; z < b.map.h - 3; z++) for (let x = 3; x < b.map.w - 3; x++) {
    const p = b.snap(x, z)
    if (roadside(b, p.x, p.z) >= off && b.canPlace(kind, p.x, p.z).ok) spots.push({ ...p, d: Math.hypot(p.x - road.x[i], p.z - road.z[i]) })
  }
  spots.sort((p, q) => p.d - q.d)
  const made = b.build(kind, spots[0].x, spots[0].z)!
  assert.ok(made, kind)
  // Nothing can be upgraded while it is still being built.
  for (let l = 1; l < level; l++) { made.raise = 0; assert.ok(b.upgrade(made.id), `${kind} at level ${l + 1}`) }
  return made
}
export const bodies = (b: Battle, layer: number, kind?: string) => Array.from({ length: b.crowd.n }, (_, i) => i).filter(i => b.crowd.alive[i] && b.crowd.layer[i] === layer && (!kind || b.crowd.def[i].kind === kind))

// ---- skirmishes on open ground -------------------------------------------------------------------------------------------

/** Where the two sides of a skirmish meet: a wide meadow without a road in the way. */
export const PLAIN = { x: 14, z: 43 }
/** A meadow where only those fight whom a test draws up there: no waves, no hero, no gold. */
export function plain(seed = 0) {
  const b = alone(new Battle(levelDef(7)))
  b.phase = 'playing'
  // The last wave never comes, so nothing is decided before a test says so.
  b.wave = b.level.waves.length - 1
  b.nextIn = 1e9
  b.gold = 0
  b.studies = {}
  for (let k = 0; k < seed * 7; k++) b.rng.next()
  return b
}
/** Draws up a block: ours look up the meadow, the horde comes down it. */
export function draw(b: Battle, kind: UnitKind, count: number, x: number, z: number, o: { form?: Form; trio?: boolean; cover?: 'shields' | 'ward'; files?: number } = {}): Squad {
  const def = UNITS[kind], dir = def.side ? -1 : 1, c = b.crowd
  const files = o.files ?? Math.max(1, Math.min(def.big ? 2 : def.r > .5 ? 7 : 10, Math.round(Math.sqrt(count * 2))))
  const q = b.squads.make(def, x, z, 0, dir, straightRoute(x, z, x, z + dir * 46), files, def.side ? { mode: 'charge', rem: 1e5, tie: 'post' } : { back: -20, rem: 1e5 })
  for (let k = 0; k < count; k++) {
    const i = c.add(def, x, z, dir < 0 ? Math.PI : 0, q.id)
    b.boonAtk[i] = b.boonHp[i] = b.boonBack[i] = b.covered[i] = b.doom[i] = 0
    if (def.wild) c.rest[i] = b.rng.range(.4, 3)
    b.squads.join(q, i)
  }
  // Bands have to be learnt before anybody keeps to them.
  if (o.trio && def.side) b.studies['tac-trio'] ||= 1
  if (o.form || o.trio) b.squads.shape(q, o.form ?? 'block', undefined, !!o.trio)
  b.squads.settle(q)
  if (o.cover) { const hp = count * def.hp * .95; q.cover = { kind: o.cover, hp, max: hp, hit: 9 } }
  return q
}
/** What is left of a side, as the worth of everybody who still stands. */
export const strength = (b: Battle, side: 0 | 1) => [...bodies(b, side ? ALLY : FOE)].reduce((n, i) => n + b.crowd.hp[i] / b.crowd.maxHp[i] * worth(b.crowd.def[i]), 0)
