// Ways through the air. Whoever flies or swims above the town takes one of these loops: it bends round whatever is tall and
// rises over whatever is low, the way fish pass over a reef.
import * as THREE from 'three'
import type { XZ } from '../world'

/** Something that stands in the way: its middle, how wide it is, and how high it reaches. */
export type Rock = XZ & { r: number; top: number }
const STEP = .8
export class Route {
  readonly long: number; private readonly n: number; private readonly at: Float32Array
  /** `low` is how far a swimmer stays above the ground, `room` how much space it wants round itself, `over` the height of rocks it swims over instead of round. */
  constructor(points: readonly XZ[], rocks: readonly Rock[], ground: (x: number, z: number) => number, options: { low: number; room: number; over: number; /** Height of the loop above the sea of clouds, for those who do not care about the ground. Only a mountain lifts them. */ high?: (t: number) => number; /** How gently it bends: 1 for a fish, more for somebody long. */ soft?: number }) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p.x, 0, p.z)), true, 'centripetal'), n = Math.max(24, Math.round(curve.getLength() / STEP)), x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n), v = new THREE.Vector3()
    for (let i = 0; i < n; i++) { curve.getPointAt(i / n, v); x[i] = v.x; z[i] = v.z }
    const next = (i: number, by: number) => ((i + by) % n + n) % n, { low, room, over, high, soft = 1 } = options, tall = rocks.filter(q => q.top - ground(q.x, q.z) > over), flat = rocks.filter(q => !tall.includes(q))
    for (let round = 0; round < 40; round++) {
      const far = round % 2 ? soft : Math.ceil(soft / 2)
      for (const q of tall) for (let i = 0; i < n; i++) { const dx = x[i] - q.x, dz = z[i] - q.z, d = Math.hypot(dx, dz), want = q.r + room; if (d < want && d > .01) { x[i] += dx / d * (want - d) * .6; z[i] += dz / d * (want - d) * .6 } }
      const px = x.slice(), pz = z.slice(); for (let i = 0; i < n; i++) { x[i] = px[i] * .5 + (px[next(i, -far)] + px[next(i, far)]) * .25; z[i] = pz[i] * .5 + (pz[next(i, -far)] + pz[next(i, far)]) * .25 }
    }
    for (let i = 0; i < n; i++) { const base = Math.max(0, ground(x[i], z[i])); let h = high ? Math.max(high(i / n), base + low * .85) : base + low; for (const q of flat) { const d = Math.hypot(x[i] - q.x, z[i] - q.z); if (d < q.r + room) h = Math.max(h, q.top + room * .75) } y[i] = h }
    // Rises early and comes down late.
    const reach = 7, up = y.slice(); for (let i = 0; i < n; i++) for (let k = -reach; k <= reach; k++) up[i] = Math.max(up[i], y[next(i, k)] - Math.max(0, Math.abs(k) - 2) * .34)
    for (let round = 0; round < 10; round++) { const p = up.slice(), far = round % 2 ? soft : Math.ceil(soft / 2); for (let i = 0; i < n; i++) up[i] = p[i] * .4 + (p[next(i, -far)] + p[next(i, far)]) * .3 }
    this.at = new Float32Array(n * 3); for (let i = 0; i < n; i++) this.at.set([x[i], up[i], z[i]], i * 3)
    let sum = 0; for (let i = 0; i < n; i++) { const k = next(i, 1); sum += Math.hypot(x[k] - x[i], up[k] - up[i], z[k] - z[i]) } this.long = sum; this.n = n
  }
  /** The place after so many metres. */
  spot(metres: number, into: THREE.Vector3) {
    const t = ((metres / this.long) % 1 + 1) % 1 * this.n, i = Math.floor(t) % this.n, k = (i + 1) % this.n, f = t - Math.floor(t), a = this.at
    return into.set(a[i * 3] + (a[k * 3] - a[i * 3]) * f, a[i * 3 + 1] + (a[k * 3 + 1] - a[i * 3 + 1]) * f, a[i * 3 + 2] + (a[k * 3 + 2] - a[i * 3 + 2]) * f)
  }
}
