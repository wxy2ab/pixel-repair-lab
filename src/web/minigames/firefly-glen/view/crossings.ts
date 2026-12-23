// What leads over the clouds: the bridges, which grow plank by plank while people work on them, and the skyboats that
// call at the haven.
import * as THREE from 'three'
import type { Glen } from '../glen'
import { isSpan } from '../works'
import { BRIDGES, dice, mix, type WorkId } from '../world'
import { facesOf, letGo } from './far'
import type { Kit } from './kit'
import type { Relief } from './maps'
import { D, merged, meshOf, spot, type Head, type Piece } from './pieces'
import { JETTIES } from './yards'

/** A soft white heap, for the clouds a bridge rests on. */
function heap(roll: () => number): THREE.BufferGeometry {
  const from = new THREE.IcosahedronGeometry(1, 2), p = from.attributes.position, seen = new Map<string, number>(), xyz: number[] = [], normal: number[] = [], index: number[] = [], tone = .9 + roll() * .08
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); let at = seen.get(k); if (at === undefined) { at = xyz.length / 3; seen.set(k, at); xyz.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(p.getX(i), p.getY(i), p.getZ(i)) } index.push(at) }
  from.dispose(); const n = xyz.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index)
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => tone * [.8, .85, .95][i % 3]), 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => i % 3 === 2 ? 1 : 0), 3)); return g
}
type Way = typeof BRIDGES[number]
const heightOn = (b: Way, k: number) => mix(b.a.y, b.b.y, k) + Math.sin(k * Math.PI) * b.rise
type Span = { group: THREE.Group; planks: THREE.Mesh; far: THREE.Mesh; /** How many steps there are, and how many corners the faces of one take. */ n: number; one: number; whole: unknown; shown: number; heads: Head[] }

export class Crossings {
  readonly group = new THREE.Group(); readonly heads: Head[] = []; private readonly spans = new Map<WorkId, Span>(); private readonly own: THREE.BufferGeometry[] = []
  private readonly boat = new THREE.Group(); private prop: THREE.Mesh | null = null; private flight = 0; private here: boolean | null = null; private readonly nose = new THREE.Vector3()
  private readonly rest = { x: JETTIES[1].x + .4, y: 0, z: JETTIES[1].z + 5.75 }; private readonly comes: THREE.CatmullRomCurve3; private readonly goes: THREE.CatmullRomCurve3
  constructor(private readonly o: { kit: Kit; relief: Relief; thing: THREE.Material; night: { value: number } }) {
    this.group.add(this.boat); this.boat.visible = false
    const r = this.rest; r.y = .75; const line = (list: readonly (readonly [number, number, number])[]) => new THREE.CatmullRomCurve3(list.map(p => new THREE.Vector3(...p)))
    /* Round the front of the great tree, however large it has grown. */ this.comes = line([[-128, 46, -84], [-62, 34, -8], [2, 26, 13], [38, 15, -3], [54, 8, -15], [r.x - 5, r.y + .6, r.z - .1], [r.x, r.y, r.z]]); this.goes = line([[r.x, r.y, r.z], [r.x + 6, r.y + .8, r.z + .6], [98, 9, -26], [138, 26, -58], [210, 48, -128]])
  }
  /** Builds bridges that have been begun and shows how far they have come. */
  sync(g: Glen) {
    const { kit } = this.o; if (!kit.has('spanstep')) return; let changed = false
    for (const b of BRIDGES) {
      const work = b.plot; if (!work || !isSpan(work)) continue; const site = g.sites.find(s => s.work === work), done = g.works.includes(work); if (!site && !done) continue
      let s = this.spans.get(work); if (!s) { s = this.raise(b, work); changed = true }
      const share = done ? 1 : Math.max(.04, site!.done / site!.need); if (share === s.shown) continue
      const { n } = s; if ((s.shown === 1) !== (share === 1)) changed = true; s.shown = share; const planks = s.planks.geometry, part = [0, Math.ceil(n * share) * s.one]; planks.userData.steps = share === 1 ? s.whole : [part, part, part]; planks.setDrawRange(0, part[1]); s.far.visible = share === 1
    }
    if (changed) { this.heads.length = 0; for (const s of this.spans.values()) this.heads.push(...s.shown === 1 ? s.heads : s.heads.slice(0, 2)) }
  }
  private raise(b: Way, work: WorkId): Span {
    const { kit, relief, thing } = this.o, dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, len = Math.hypot(dx, dz), n = Math.ceil(len), turn = Math.atan2(dx, dz) / D, roll = dice(work.length * 71 + work.charCodeAt(4)), group = new THREE.Group(), list: Piece[] = [], step = kit.build([{ m: 'spanstep' }], { split: 2, key: 'spanstep' }), soft = heap(roll); this.own.push(soft)
    const a = turn * D, c = Math.cos(a), s = Math.sin(a), quat = new THREE.Quaternion(), way = new THREE.Euler()
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n, x = mix(b.a.x, b.b.x, k), z = mix(b.a.z, b.b.z, k), y = heightOn(b, k), steep = Math.atan2(heightOn(b, (i + 1) / n) - heightOn(b, i / n), len / n)
      const planks: Piece[] = [{ g: step, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat.clone().setFromEuler(way.set(-steep, a, 0, 'YXZ')), new THREE.Vector3(1, 1, len / n / Math.cos(steep))) }]
      // The cloud is thickest in the middle and thins out towards the land.
      const thick = .45 + .75 * Math.sin(k * Math.PI); for (const side of [-1, 1]) { const u = side * (.35 + roll() * .55), v = (roll() - .5) * .5, r = thick * (.62 + roll() * .4); planks.push({ g: soft, m: new THREE.Matrix4().compose(new THREE.Vector3(x + u * c + v * s, y - .16 - r * .62, z - u * s + v * c), quat.clone().setFromEuler(way.set(0, roll() * 6, 0)), new THREE.Vector3(r * 1.15, r * .62, r * 1.05)) }) }
      list.push({ g: merged(planks), m: spot(0, 0, 0) })
    }
    const all = letGo(merged(list)), planks = meshOf(all, thing); this.own.push(all); group.add(planks)
    const gate = (end: Way['a'], out: number) => { const x = end.x + s * out, z = end.z + c * out, m = meshOf(kit.build([{ m: 'spangate' }], { split: 2, key: 'spangate' }), thing), y = Math.max(relief.at(x, z), end.y - .3); m.position.set(x, y, z); m.rotation.y = turn * D; group.add(m); return { m, heads: [-1, 1].map(q => ({ x: x + q * 1.22 * c, y: y + 1.92, z: z - q * 1.22 * s, soft: .75 })) } }
    const near = gate(b.a, -.35), far = gate(b.b, .35), span: Span = { group, planks, far: far.m, n, one: facesOf(all)[1] / n, whole: all.userData.steps, shown: -1, heads: [...near.heads, ...far.heads] }; this.group.add(group); this.spans.set(work, span); return span
  }
  /** Where the skyboat lies, for a tap; null while there is none. */
  get moored() { return this.boat.visible && this.here && this.flight >= 1 ? { x: this.boat.position.x, y: this.boat.position.y + 1.6, z: this.boat.position.z } : null }
  update(g: Glen, s: { now: number; dt: number; seen: boolean }) {
    const here = !!g.boat && s.seen; if (this.here === null) { this.here = here; this.flight = 1; if (here) this.fit() }
    if (here !== this.here) { this.here = here; this.flight = 0; if (here) this.fit() }
    if (!this.boat.children.length) return
    this.flight = Math.min(1, this.flight + s.dt / (here ? 17 : 14)); this.boat.visible = here || this.flight < 1; if (!this.boat.visible) return
    // It slows down before the jetty and gathers speed when it leaves.
    const t = here ? 1 - (1 - this.flight) ** 2.2 : this.flight ** 2, path = here ? this.comes : this.goes, p = path.getPointAt(t), way = path.getTangentAt(t, this.nose), bob = Math.sin(s.now * .8) * .07; this.boat.position.set(p.x, p.y + bob, p.z)
    this.boat.rotation.set(.02 * Math.sin(s.now * .7), Math.atan2(-way.z, way.x), Math.max(-.3, Math.min(.3, way.y * .5)) + .015 * Math.sin(s.now * .9), 'YXZ'); if (this.prop) this.prop.rotation.x += s.dt * (this.flight < 1 ? 16 : 1.2)
  }
  private fit() {
    const { kit, thing } = this.o; if (this.boat.children.length || !kit.has('skyboat')) return
    this.boat.add(meshOf(kit.build([{ m: 'skyboat', j: ['hull', 'glow'] }], { key: 'skyboat', ground: false }), thing)); this.prop = meshOf(kit.build([{ m: 'skyboat', j: ['prop'], at: [2.1, -.5, 0] }], { key: 'skyboat:prop', ground: false }), thing); this.prop.position.set(-2.1, .5, 0); this.boat.add(this.prop)
  }
  dispose() { for (const g of this.own) g.dispose() }
}
