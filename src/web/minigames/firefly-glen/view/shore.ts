// What people have put up along the water: the harbour in the east, the beach in the west, floats and lights, and the boats
// out in the bay. It is only there to be looked at, and there is more of it with every stage the town goes through.
import * as THREE from 'three'
import { SEA } from '../coast'
import { seasonOf, type Glen } from '../glen'
import { letGo } from './far'
import type { Kit, Paint } from './kit'
import type { Look } from './look'
import { loose } from './loose'
import type { Relief } from './maps'
import { D, merged, meshOf, spot, type Head, type Piece } from './pieces'

type Size = number | readonly [number, number, number]
/** `from` and `until` are ages of the harbour, see `ageOf`; `in` lists the seasons in which it is put out; `y` is given for whatever does not stand on the ground. */
type Prop = { m: string; x: number; z: number; turn?: number; size?: Size; y?: number; from?: number; until?: number; in?: string; dye?: number; /** Where its lamp is and how strong. */ lamp?: readonly [u: number, high: number, v: number, soft: number] }
/** Roof and woodwork, cloth and hulls. */
const DYES: readonly Paint[] = [{}, { roof: [.28, .5, .62], trim: [.92, .82, .6] }, { roof: [.92, .68, .32], trim: [.32, .54, .62] }, { roof: [.4, .6, .5], trim: [.9, .56, .46] }, { roof: [.88, .5, .46], trim: [.34, .52, .5] }, { roof: [.5, .46, .66], trim: [.94, .78, .5] }]
const row = (n: number, one: (i: number) => Prop) => Array.from({ length: n }, (_, i) => one(i))
const FLOAT = [0, 1.4, 0, .3] as const, PROPS: readonly Prop[] = [
  // The quay.
  ...row(5, i => ({ m: 'quaywall', x: 40.42, z: 14 + i * 2, turn: 90, y: .42 })), ...row(2, i => ({ m: 'quaywall', x: 37.6 + i * 2, z: 12.98, turn: 180, y: .42 })),
  { m: 'bollard', x: 39.9, z: 13.6 }, { m: 'bollard', x: 39.9, z: 19.9 }, { m: 'pier', x: 42.5, z: 18.7, turn: 90, y: SEA }, { m: 'pier', x: 46.5, z: 18.7, turn: 90, y: SEA, from: 3 },
  { m: 'nets', x: 36.7, z: 20.9, turn: 6 }, { m: 'crates', x: 38.4, z: 18.4, turn: 24 }, { m: 'barrel', x: 37.4, z: 18.2 }, { m: 'cart', x: 37, z: 15.4, turn: 64, until: 2 }, { m: 'crates', x: 38.6, z: 14.6, turn: -8, until: 2 },
  { m: 'fishhall', x: 36.95, z: 14.95, dye: 1, from: 2, lamp: [0, 1.86, 1.4, .8] }, { m: 'crane', x: 39.55, z: 17, turn: 90, from: 3, lamp: [0, 2.8, .4, .5] }, { m: 'crates', x: 36.2, z: 18.4, turn: 80, from: 3 }, { m: 'barrel', x: 35.6, z: 17.6, from: 3 },
  ...[[39.7, 21.4], [35.3, 17.1], [39.6, 13.2]].map(([x, z]) => ({ m: 'lantern', x, z, turn: 0, from: 2, lamp: [0, 1.46, .4, .62] as const })), { m: 'pierlight', x: 39.3, z: 22.05, from: 4, lamp: [0, 3.2, 0, 1.1] }, { m: 'lantern', x: 48.1, z: 18.1, y: .06, turn: -90, from: 3, lamp: [-.4, 1.46, 0, .7] },
  // The beach.
  { m: 'campfire', x: -37.5, z: 19.2 }, { m: 'stump', x: -36.3, z: 18.5, size: .8 }, { m: 'stump', x: -38.7, z: 18.6, size: .72 }, { m: 'picnic', x: -36.6, z: 21.2, turn: 20, from: 1.5, in: '012' },
  { m: 'beachhut', x: -35.3, z: 13.2, turn: -84, from: 2, dye: 4, lamp: [-1, 2.06, .1, .8] }, { m: 'beachhut', x: -35.2, z: 15.5, turn: -90, from: 3, dye: 1, lamp: [-1, 2.06, 0, .8] }, { m: 'beachhut', x: -35.1, z: 17.8, turn: -95, from: 4, dye: 2, lamp: [-1, 2.06, -.1, .8] },
  { m: 'parasol', x: -40.8, z: 19.9, turn: 12, from: 1.5, in: '01' }, { m: 'parasol', x: -38.7, z: 21.6, turn: -30, from: 2, in: '012', dye: 1 }, { m: 'parasol', x: -42.6, z: 21.4, turn: 34, from: 2, in: '1', dye: 2 }, { m: 'parasol', x: -38.2, z: 16.6, turn: 64, from: 3, in: '01', dye: 3 }, { m: 'parasol', x: -44.5, z: 20.4, turn: -8, from: 3, in: '1', dye: 4 },
  { m: 'sandcastle', x: -40.1, z: 17.4, turn: 30, from: 1.5, in: '01' }, { m: 'sandcastle', x: -43.3, z: 19, turn: 80, from: 4, in: '1', size: .7 }, { m: 'snowman', x: -39.6, z: 20.6, turn: -14, from: 1.5, in: '3' },
  // Rocks off the coast, with a light on the farthest.
  { m: 'seastack', x: 49.4, z: -27.2, y: SEA, turn: 40 }, { m: 'seastack', x: 44.8, z: -30.8, y: SEA, turn: 160, size: [.8, .62, .8] }, { m: 'seastack', x: -39, z: -53.6, y: SEA, turn: 90, size: [1.3, 1.5, 1.2] }, { m: 'seastack', x: -36.6, z: -57.2, y: SEA, turn: 200, size: [.9, .7, 1] }, { m: 'seastack', x: -53.4, z: -15.4, y: SEA, turn: 10, size: [.6, .5, .7] },
  { m: 'lookout', x: 34.6, z: -35.8, from: 3, dye: 5, lamp: [0, 1.4, 0, 1.5] }, { m: 'lookout', x: -30.6, z: -43.2, from: 5, dye: 1, lamp: [0, 1.4, 0, 1.5] },
  // Floats warn the boats of the edge.
  ...row(6, i => ({ m: 'buoy', x: 42.6 + i * 3.1, z: 22.3 - .16 * i * (5 - i) * .5, y: SEA, size: .52, from: i ? 2 : 1, lamp: FLOAT })), ...row(6, i => ({ m: 'buoy', x: -49 - i * 3.1, z: 22.3 - .16 * i * (5 - i) * .5, y: SEA, size: .52, from: i ? 2 : 1, lamp: FLOAT })),
]
/** Boats at their moorings. */
const MOORED: readonly Prop[] = [
  { m: 'rowboat', x: 43.1, z: 20.35, turn: 86 }, { m: 'fishboat', x: 41.75, z: 15.2, turn: 180, from: 2, dye: 1, lamp: [0, 2.88, .35, .5] }, { m: 'sailboat', x: 46.7, z: 17.1, turn: 96, from: 3 }, { m: 'fishboat', x: 45.6, z: 20.6, turn: -92, from: 4, dye: 4, lamp: [-.35, 2.88, 0, .5] },
  { m: 'sailboat', x: -48.9, z: 18.3, turn: 150, from: 2, dye: 2 }, { m: 'rowboat', x: -45.6, z: 17, turn: 30, from: 3 },
]
/** Boats that go round and round in the open water: their way, and which land must have come before there is anybody to sail them. */
type Course = { from: number; dye: number; way: readonly (readonly [number, number])[] }
const COURSES: readonly Course[] = [
  { from: 2, dye: 1, way: [[31.5, -51], [41, -53], [46, -65], [37, -78], [28.6, -76], [29.4, -62]] }, { from: 2, dye: 0, way: [[-88.6, 14], [-94, 2], [-92, -13], [-100, -20], [-104, 0], [-98, 16]] },
  { from: 3, dye: 2, way: [[-24, -62], [-36, -64], [-46, -66], [-44, -80], [-28, -84], [-16, -77]] }, { from: 3, dye: 4, way: [[88.6, 16], [92, 2], [90, -12], [98, -22], [104, -2], [98, 15]] }, { from: 6, dye: 5, way: [[-66, -20], [-77, -17.6], [-90, -16], [-95, -23], [-82, -24], [-72, -22]] },
]
const taken: readonly (readonly [number, number, number])[] = PROPS.filter(p => p.y === undefined).map(p => [p.x, p.z, p.m === 'fishhall' ? 3 : p.m === 'nets' || p.m === 'lookout' ? 1.7 : p.m === 'beachhut' || p.m === 'parasol' ? 1.5 : 1])
/** Metres to the nearest thing on the beach or the quay, for whatever wants to grow there. */
export const fromProps = (x: number, z: number) => { let best = 99; for (const [px, pz, r] of taken) best = Math.min(best, Math.hypot(x - px, z - pz) - r); return best }
/** How far harbour and beach have come: 1 on the first day, 1.5 once the tree has grown a little, then the stage of the town. */
const ageOf = (g: Glen) => g.stage > 1 ? g.stage : g.level > 2 ? 1.5 : 1

type Boat = { o: THREE.Object3D; turn: number; own: number; head?: Head }
type Sailing = Boat & { path: THREE.CatmullRomCurve3; length: number; at: number }
export class Waterside {
  readonly group = new THREE.Group(); readonly heads: Head[] = []
  private readonly still = new THREE.Group(); private readonly moored: Boat[] = []; private readonly sailing: Sailing[] = []; private readonly own: THREE.BufferGeometry[] = []; private signature = ''; private readonly wake: THREE.Mesh; private readonly p = new THREE.Vector3(); private readonly q = new THREE.Vector3()
  constructor(private readonly o: { look: Look; kit: Kit; relief: Relief; thing: THREE.Material; direct: boolean }) {
    this.group.add(this.still)
    // Two lines of foam that part behind a boat.
    const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2)
    this.wake = new THREE.Mesh(flat, loose(o.look, { direct: o.direct, vertex: 'varying vec2 vAt; varying vec3 vW; void main() { vAt = vec2(position.x * 2., .5 - position.z); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragment: 'varying vec2 vAt; varying vec3 vW; void main() { float back = vAt.y, wide = .16 + back * .62, line = smoothstep(.16, .02, abs(abs(vAt.x) - wide)) * (1. - back) + smoothstep(.3, 0., abs(vAt.x)) * smoothstep(.5, 0., back) * .7, a = line * smoothstep(.3, .62, nz(vW.xz * .19).r * .5 + nz(vW.xz * .43 + uTime * .02).g * .5 + .1) * smoothstep(0., .05, back) * .7; if (a < .01) discard; lay(uSunCol * .34 + uSky * .8, a, 0.); }' }))
  }
  private shape(p: Prop, joints?: readonly string[]) { const { kit } = this.o, key = `shore:${p.m}`, g = kit.build([{ m: p.m, j: joints }], { split: 2, key }); return p.dye ? kit.painted(g, DYES[p.dye], key + p.dye) : g }
  /** Returns true when lamps have been added or taken away. */
  sync(g: Glen): boolean {
    const age = ageOf(g), season = String(seasonOf(g)), now = `${age}|${season}|${this.o.kit.size}`; if (now === this.signature) return false; this.signature = now
    for (const q of this.own) q.dispose(); this.own.length = 0; this.still.clear(); this.heads.length = 0; this.moored.length = 0
    const { relief, thing, kit } = this.o, here = (p: Prop) => (p.from ?? 1) <= age && age < (p.until ?? 99) && (!p.in || p.in.includes(season)) && kit.has(p.m)
    const lamp = (p: Prop, y: number, high = false) => { if (!p.lamp) return; const [u, h, v, soft] = p.lamp, k = typeof p.size === 'number' ? p.size : 1, head: Head = { x: p.x + u, y: y + h * k, z: p.z + v, soft, high }; this.heads.push(head); return head }
    // One shape for the west and one for the east, so that what is out of the picture is not drawn.
    for (const side of [-1, 1]) {
      const list: Piece[] = []; for (const p of PROPS) { if (Math.sign(p.x) !== side || !here(p)) continue; const y = p.y ?? relief.at(p.x, p.z) - (p.m === 'lookout' ? .3 : .02); list.push({ g: this.shape(p), m: spot(p.x, y, p.z, p.turn ?? 0, p.size ?? 1) }); lamp(p, y) }
      if (list.length) { const all = letGo(merged(list)); this.own.push(all); this.still.add(meshOf(all, thing)) }
    }
    for (const [i, p] of MOORED.entries()) { if (!here(p)) continue; const o = meshOf(this.shape(p, p.m === 'rowboat' ? ['hull'] : undefined), thing); o.position.set(p.x, SEA, p.z); this.still.add(o); this.moored.push({ o, turn: p.turn ?? 0, own: i, head: lamp(p, SEA) }) }
    for (const [i, c] of COURSES.entries()) {
      if (c.from > age || this.sailing.some(s => s.own === i) || !kit.has('sailboat')) continue
      const o = new THREE.Group(), path = new THREE.CatmullRomCurve3(c.way.map(([x, z]) => new THREE.Vector3(x, SEA, z)), true), wake = this.wake.clone(); o.add(meshOf(this.shape({ m: 'sailboat', x: 0, z: 0, dye: c.dye }), thing), wake); wake.scale.set(3.4, 1, 7.5); wake.position.set(0, .03, -4.4); o.scale.setScalar(1.25); this.group.add(o)
      this.sailing.push({ o, turn: 0, own: i, path, length: path.getLength(), at: i * .37 % 1, head: { x: 0, y: SEA + 1.4, z: 0, soft: .7, high: true } })
    }
    for (const s of this.sailing) this.heads.push(s.head!); return true
  }
  update(now: number, dt: number, wind: number) {
    const heave = (b: Boat, y: number, by: number) => { b.o.position.y = y + .035 * Math.sin(now * 1.05 + b.own * 2.1); b.o.rotation.set(.025 * Math.sin(now * .9 + b.own), b.o.rotation.y, by + .035 * Math.sin(now * 1.2 + b.own * 3), 'YXZ') }
    for (const b of this.moored) { b.o.rotation.y = (b.turn + 3 * Math.sin(now * .21 + b.own)) * D; heave(b, SEA, 0) }
    for (const s of this.sailing) {
      s.at = (s.at + dt * (.75 + wind * .9) / s.length) % 1; s.path.getPointAt(s.at, this.p); s.path.getTangentAt(s.at, this.q); s.o.position.x = this.p.x; s.o.position.z = this.p.z; s.o.rotation.y = Math.atan2(this.q.x, this.q.z); heave(s, SEA, .07 + wind * .08); s.head!.x = this.p.x; s.head!.z = this.p.z
    }
  }
  dispose() { for (const g of this.own) g.dispose(); this.wake.geometry.dispose(); (this.wake.material as THREE.Material).dispose() }
}
