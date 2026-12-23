// Everything of good omen that has come to the town: who swims, flies and floats over it, and where. Each has a layer of the
// sky to itself, so that all eight together still leave the view of the town open.
import * as THREE from 'three'
import type { Glen } from '../glen'
import { OMENS, omenLevel, type OmenId } from '../omens'
import { TREE, type LandId, type XZ } from '../world'
import { Cranes, LotusLamps, WEDGE, type Seen } from './cranes'
import { Dragon } from './dragon'
import { Goldfish } from './goldfish'
import type { Kit } from './kit'
import type { Look } from './look'
import type { Lamp, Relief } from './maps'
import { Phoenix } from './phoenix'
import type { Rock } from './routes'
import type { Town } from './town'
import { Cats, Islets, Nest, Turtle, type Puff } from './wonders'
import { clouds } from './worldtree'

export type OmenParts = { look: Look; kit: Kit; relief: Relief; direct: boolean; rich: number }
export type Sky = { now: number; dt: number; dark: number; wind: THREE.Vector3; town: Town; lands: readonly LandId[]; puff: Puff; /** A god of the seasons is in the sky. */ court: number }
type Any = { readonly group: THREE.Group; readonly seen: readonly Seen[]; tickle(n: number): void; dispose(): void }
/** What belongs in a picture of a good omen: the middle of it, and how wide and high that is. */
export type View = XZ & { y: number; wide: number; high: number; /** From how high up it is best seen, in degrees. */ tilt?: number; /** How many more there are close by. */ crowd?: number; /** Where a long one will be over the next seconds, and which way it trails behind its head, in degrees. */ ahead?: readonly (XZ & { y: number; trail: number })[] }
/** Small ones that come in numbers are best seen a few at a time. */
const FLOCK: Partial<Record<OmenId, number>> = { goldfish: 3, cranes: 4.5, lotus: 3.4 }
export class Omens {
  readonly group = new THREE.Group()
  private readonly here = new Map<OmenId, Any>(); private nest: Nest | null = null; private reef = ''; private clock = 9
  /** What stands in the way of those who swim through the town, and of those who fly round the great tree as well. */
  private low: readonly Rock[] = []; private high: readonly Rock[] = []
  constructor(private readonly o: OmenParts) {}
  private get<A extends Any>(id: OmenId, make: () => A): A { let v = this.here.get(id) as A | undefined; if (!v) { v = make(); this.here.set(id, v); this.group.add(v.group) } return v }
  update(g: Glen, s: Sky) {
    const level = (id: OmenId) => omenLevel(g, id), { relief, look, direct, kit } = this.o, ground = (x: number, z: number) => relief.at(x, z), { now, dt, dark, town } = s
    const tall = town.tree.full, key = (id: OmenId) => `${level(id)}|${this.reef}`
    // The way through the air changes only when a house does. Whoever is not looking for the crown stays clear of it.
    if ((this.clock += dt) > 1 || !dt) { this.clock = 0; const reef = `${town.shapes}|${s.lands.join()}|${g.form}`; if (reef !== this.reef) { this.reef = reef; this.low = town.reef; this.high = [...this.low, { x: TREE.x, z: TREE.z, r: 4 + tall * .3, top: 99 }] } }
    if (level('goldfish')) { const f = this.get('goldfish', () => new Goldfish(look, this.o)); f.sync({ level: level('goldfish'), lands: s.lands, rocks: this.low, tree: tall, ground }, key('goldfish')); f.update(now, dt) }
    if (level('cranes')) { const c = this.get('cranes', () => new Cranes(look, direct)); c.sync({ level: level('cranes'), granted: g.tally.grant ?? 0, rocks: this.high, ground }, key('cranes')); c.update(now, dt) }
    if (level('lotus')) { const l = this.get('lotus', () => new LotusLamps(look, direct)); l.sync(level('lotus'), g.tally.letter ?? 0); l.update(now, dt) }
    if (level('cat')) { const c = this.get('cat', () => new Cats(this.o)); c.sync(level('cat')); c.update(now, dt, dark, s.wind, ground) }
    if (level('turtle')) { const t = this.get('turtle', () => new Turtle(this.o)); t.sync(level('turtle')); t.update(now, dt, dark, s.puff) }
    if (level('dragon')) { const d = this.get('dragon', () => new Dragon(look, kit, direct)); d.sync({ level: level('dragon'), rocks: this.high, tree: tall, ground }, key('dragon')); d.update(now, dt, dark) }
    if (level('islets')) { const i = this.get('islets', () => new Islets(this.o)); i.sync(level('islets')); i.update(now, dt, dark) }
    if (level('phoenix')) {
      const p = this.get('phoenix', () => new Phoenix(look, direct)), high = Math.max(1, g.form), all = clouds(high).slice(0, -2), base = relief.at(TREE.x, TREE.z), k = town.tree.group.scale.x
      // It sits on the cloud of leaves that is highest and nearest to whoever looks at the town.
      const top = all.reduce((a, b) => b[1] + b[2] * .55 + b[0] * .15 > a[1] + a[2] * .55 + a[0] * .15 ? b : a), at = { x: TREE.x + top[0] * k, y: base + (top[1] + top[4] * .86) * k, z: TREE.z + (top[2] + top[3] * .25) * k }, crown = k * all.reduce((r, c) => c[1] > tall * .7 ? Math.max(r, Math.hypot(c[0], c[2]) + c[3]) : r, 4)
      p.court = s.court; p.sync(level('phoenix'), base + tall * k, at, crown); p.update(now, dt); if (level('phoenix') > 2) { if (!this.nest) { this.nest = new Nest(this.o); this.group.add(this.nest.group) } this.nest.sync(true, { ...at, y: at.y + .1 }); this.nest.update(now, dark) } else this.nest?.sync(false, at)
    }
    for (const [id, v] of this.here) v.group.visible = level(id) > 0
  }
  /** What a finger points at, if it is a good omen. */
  pick(near: (x: number, y: number, z: number, r: number) => number): { id: OmenId; n: number; at: XZ & { y: number } } | null {
    let best: { id: OmenId; n: number; at: XZ & { y: number } } | null = null, least = 1
    for (const o of OMENS) { const v = this.here.get(o.id); if (!v?.group.visible) continue; for (const [n, q] of v.seen.entries()) { const d = near(q.x, q.y, q.z, q.r); if (d < least) { least = d; best = { id: o.id, n, at: q } } } }
    return best
  }
  /** One that has just come begins where it is seen best. */
  enter(id: OmenId, veiled: (at: XZ & { y: number }) => number) { if (id === 'dragon') (this.here.get(id) as Dragon | undefined)?.enter(veiled) }
  /** They like being noticed. */
  tickle(id: OmenId, n: number) { this.here.get(id)?.tickle(n) }
  /** Where to look for one of them. Lamps are best seen by the landing, where no fish swims in front of them. */
  spot(id: OmenId): Seen | null { const list = this.here.get(id)?.seen.filter(q => q.y > -90) ?? [], q = id === 'lotus' ? [...list].sort((a, b) => Math.abs(a.z - 15) - Math.abs(b.z - 15))[0] : list[id === 'goldfish' ? Math.min(3, list.length - 1) : 0]; return q ? { ...q, r: Math.max(q.r, FLOCK[id] ?? 0) } : null }
  /** Everything of one kind that would make a picture: one fish, a wedge of cranes, the dragon from its head to the middle of its back. */
  views(id: OmenId, narrow: boolean): View[] {
    const seen = this.here.get(id)?.seen ?? [], q = seen[0], one = this.spot(id); if (!one) return []
    if (id === 'cranes') return Array.from({ length: Math.ceil(seen.length / WEDGE) }, (_, i) => { const all = seen.slice(i * WEDGE, i * WEDGE + WEDGE), mid = (k: 'x' | 'y' | 'z') => all.reduce((n, c) => n + c[k], 0) / all.length; return { x: mid('x'), y: mid('y'), z: mid('z'), wide: 14, high: 9, tilt: 36 } })
    if (id === 'lotus') return seen.map(a => ({ x: a.x, y: a.y, z: a.z, wide: 11, high: 11, tilt: 34, crowd: seen.filter(b => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 5).length }))
    if (id === 'goldfish') return seen.map(f => ({ x: f.x, y: f.y, z: f.z, wide: 5 * one.r, high: 5 * one.r }))
    if (id === 'dragon') { const d = this.here.get(id) as Dragon, back = seen[narrow ? 3 : 4]; const k = narrow ? .2 : .3; return [{ x: q.x + (back.x - q.x) * k, y: q.y + (back.y - q.y) * k, z: q.z + (back.z - q.z) * k, wide: d.metres * (narrow ? .22 : .52) + q.r * 4, high: q.r * 5, ahead: [0, 12, 24, 36].map(on => d.later(on)) }] }
    return [{ x: one.x, y: one.y, z: one.z, wide: 5 * one.r, high: 5 * one.r }]
  }
  /** Lights that wander over the ground at night. */
  glow(dark: number, put: (lamp: Lamp) => void) {
    if (dark < .06) return
    for (const [i, q] of (this.here.get('goldfish')?.seen ?? []).entries()) if (i % 2 === 0 && q.y < 14) put({ x: q.x, z: q.z, r: 2 + q.r * 1.3, color: [1, .55, .24], power: .3 * dark })
    for (const [i, q] of (this.here.get('lotus')?.seen ?? []).entries()) if (i % 2 === 0) put({ x: q.x, z: q.z, r: 2.4, color: [1, .5, .34], power: .34 * dark })
  }
  dispose() { for (const v of this.here.values()) v.dispose(); this.nest?.dispose() }
}
