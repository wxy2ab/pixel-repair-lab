// What the binding tower throws round its foes: iron chains, or briars once it has specialised in thorns. A tether runs out to its
// target in a tenth of a second, holds it taut for a moment and is pulled back in; a briar withers where it lies. A coil of it stays
// round the victim for as long as he is held, so one sees at a glance who cannot walk.
// All links of the whole battle are drawn in two batches.
import * as THREE from 'three'
import { Batch } from './batches'

export type TetherKind = 'chain' | 'briar'
interface Coil { kind: TetherKind; x: number; y: number; z: number; r: number; tall: number; seed: number; tint: THREE.Color }
interface Tether { kind: TetherKind; ax: number; ay: number; az: number; bx: number; by: number; bz: number; long: number; t: number; seed: number; size: number; tint: THREE.Color }
const DUR = .52, OUT = .2, BACK = .74
/** Metres from link to link. */
const GAP: Record<TetherKind, number> = { chain: .2, briar: .27 }
const MOST = 26

function painted(parts: [THREE.BufferGeometry, string][]) {
  const xyz: number[] = [], rgb: number[] = [], c = new THREE.Color()
  for (const [part, color] of parts) {
    const g = part.index ? part.toNonIndexed() : part, at = g.getAttribute('position')
    c.set(color)
    for (let i = 0; i < at.count; i++) { xyz.push(at.getX(i), at.getY(i), at.getZ(i)); rgb.push(c.r, c.g, c.b) }
    if (g !== part) g.dispose()
    part.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  out.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  out.computeVertexNormals()
  return out
}
/** Both lie along z, so that a link can be turned towards the next one. */
const LINKS: Record<TetherKind, () => THREE.BufferGeometry> = {
  chain: () => painted([[new THREE.TorusGeometry(.085, .027, 4, 8).rotateY(Math.PI / 2).scale(1, 1, 1.55), '#ffffff']]),
  briar: () => painted([
    [new THREE.CylinderGeometry(.036, .046, .34, 5, 1, true).rotateX(Math.PI / 2), '#5a6f38'],
    [new THREE.ConeGeometry(.026, .15, 4).translate(0, .1, 0).rotateZ(.5), '#cdbb90'],
    [new THREE.ConeGeometry(.026, .15, 4).translate(0, .1, 0).rotateZ(2.7).translate(0, 0, .11), '#cdbb90'],
    [new THREE.OctahedronGeometry(.085).scale(.32, 1, .62).translate(0, .1, -.09).rotateZ(-1.5), '#7f9c4c'],
  ]),
}
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _roll = new THREE.Quaternion(), _m = new THREE.Matrix4()
const AHEAD = new THREE.Vector3(0, 0, 1)

export class Tethers {
  readonly group = new THREE.Group()
  private readonly live: Tether[] = []
  private readonly coils: Coil[] = []
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  private readonly batches: Partial<Record<TetherKind, Batch>> = {}

  cast(kind: TetherKind, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, tint: THREE.ColorRepresentation, size = 1) {
    const long = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
    if (long < .4) return
    if (this.live.length >= MOST) this.live.shift()
    this.live.push({ kind, ax: from.x, ay: from.y, az: from.z, bx: to.x, by: to.y, bz: to.z, long, t: 0, seed: Math.random() * 9, size, tint: new THREE.Color(tint) })
  }
  /** A coil round a foe who is held: `r` half his width, `tall` his height. It lasts one picture, so it is asked for again in each. */
  wrap(kind: TetherKind, x: number, y: number, z: number, r: number, tall: number, seed: number, tint: THREE.Color) {
    if (this.coils.length < MOST) this.coils.push({ kind, x, y, z, r, tall, seed, tint })
  }
  private batch(kind: TetherKind) { return this.batches[kind] ??= new Batch(LINKS[kind](), this.material, this.group, 128) }
  private link(batch: Batch, kind: TetherKind, q: number, seed: number, size: number, tint: THREE.Color) {
    _d.subVectors(_n, _p)
    const l = _d.length()
    if (l > 1e-4) {
      _q.setFromUnitVectors(AHEAD, _d.divideScalar(l)).multiply(_roll.setFromAxisAngle(AHEAD, kind === 'chain' ? q % 2 * Math.PI / 2 : q * 2.2 + seed))
      batch.push(_m.compose(_s.addVectors(_p, _n).multiplyScalar(.5), _q, _d.setScalar(Math.max(.01, size))), tint)
    }
    _p.copy(_n)
  }
  /** Two loops of chain, each hanging a little askew, or a briar climbing up from the feet. */
  private coil(o: Coil) {
    const batch = this.batch(o.kind), size = Math.min(2.6, Math.max(.8, o.r / .42)), chain = o.kind === 'chain', turns = chain ? 1 : 2.3
    const n = Math.max(8, Math.round(Math.PI * 2 * o.r * turns / (GAP[o.kind] * size)))
    for (let loop = 0; loop < (chain ? 2 : 1); loop++) for (let q = 0; q <= n; q++) {
      const s = q / n, a = o.seed + loop * 2 + s * turns * Math.PI * 2, reach = o.r * (chain ? 1 : 1.12 - s * .3)
      const up = chain ? o.tall * (loop ? .52 : .3) + Math.sin(a + loop * 2.4) * o.r * .22 : .06 + s * o.tall * .62
      _n.set(o.x + Math.sin(a) * reach, o.y + up, o.z + Math.cos(a) * reach)
      if (q) this.link(batch, o.kind, q, o.seed, size, o.tint)
      else _p.copy(_n)
    }
  }
  /** Where the tether is, `s` of the way from the tower to its target. */
  private along(o: Tether, s: number, slack: number, out: THREE.Vector3) {
    const bow = Math.sin(s * Math.PI), dx = (o.bx - o.ax) / o.long, dz = (o.bz - o.az) / o.long
    const side = o.kind === 'briar' ? Math.sin(s * o.long * 1.7 + o.seed) * .26 * bow : Math.sin(s * 9 + o.t * 34 + o.seed) * .1 * slack * bow
    const down = o.kind === 'briar' ? .55 * bow - Math.cos(s * o.long * 2.1 + o.seed) * .12 * bow : (.1 + .5 * slack) * bow * Math.min(1, o.long / 5)
    return out.set(o.ax + (o.bx - o.ax) * s - dz * side, Math.max(.1, o.ay + (o.by - o.ay) * s - down), o.az + (o.bz - o.az) * s + dx * side)
  }
  update(dt: number) {
    for (const b of Object.values(this.batches)) b.begin()
    for (let i = 0; i < this.live.length; i++) {
      const o = this.live[i], k = (o.t += dt) / DUR
      if (k >= 1) { this.live.splice(i--, 1); continue }
      const batch = this.batch(o.kind)
      const out = Math.min(1, k / OUT), reach = 1 - (1 - out) * (1 - out), gone = Math.max(0, (k - BACK) / (1 - BACK))
      // A chain is reeled in by the tower, a briar shrivels all along.
      const end = o.kind === 'chain' ? reach * (1 - gone * gone) : reach, size = o.size * (o.kind === 'briar' ? 1 - gone : 1)
      const slack = Math.max(1 - out, gone), gap = GAP[o.kind] * o.size, n = Math.min(90, Math.floor(o.long * end / gap))
      this.along(o, 0, slack, _p)
      for (let q = 0; q < n; q++) {
        this.along(o, (q + 1) * gap / o.long, slack, _n)
        this.link(batch, o.kind, q, o.seed, size, o.tint)
      }
    }
    for (const o of this.coils) this.coil(o)
    this.coils.length = 0
    for (const b of Object.values(this.batches)) b.end()
  }
  clear() { this.live.length = this.coils.length = 0; for (const b of Object.values(this.batches)) { b.begin(); b.end() } }
  dispose() { this.clear(); for (const b of Object.values(this.batches)) b.dispose(); this.material.dispose() }
}
