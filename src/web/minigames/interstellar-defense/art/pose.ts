// How a body stands: a turn and a spot for every bone, in the space of the body (+x ahead, +y up, +z to its right).
import type { Vec } from './forge'

export type Quat = readonly [x: number, y: number, z: number, w: number]
export const STILL: Quat = [0, 0, 0, 1]
export const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
/** To the right, nose up, lean to the right, in this order from outside to inside. */
export function turn(yaw: number, pitch = 0, roll = 0): Quat {
  const y: Quat = [0, -Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], p: Quat = [0, 0, Math.sin(pitch / 2), Math.cos(pitch / 2)], r: Quat = [Math.sin(roll / 2), 0, 0, Math.cos(roll / 2)]
  return times(times(y, p), r)
}
export function spun([x, y, z, w]: Quat, v: Vec): Vec {
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
}
export const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const less = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (a: Vec) => Math.hypot(a[0], a[1], a[2])
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], scaled = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s]
/** The turn that brings the three axes to where they are given. */
function basis(x: Vec, y: Vec): Quat {
  const z: Vec = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], t = x[0] + y[1] + z[2]
  let q: [number, number, number, number]
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4] }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s] }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s] }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s] }
  return q
}

export class Pose {
  readonly q: Float32Array; readonly p: Float32Array
  constructor(readonly bones: number) { this.q = new Float32Array(bones * 4); this.p = new Float32Array(bones * 3); for (let b = 0; b < bones; b++) this.q[b * 4 + 3] = 1 }
  turned(b: number): Quat { return [this.q[b * 4], this.q[b * 4 + 1], this.q[b * 4 + 2], this.q[b * 4 + 3]] }
  /** From the space of a bone to that of the body. */
  spot(b: number, at: Vec): Vec { return plus([this.p[b * 3], this.p[b * 3 + 1], this.p[b * 3 + 2]], spun(this.turned(b), at)) }
  put(b: number, at: Vec, q: Quat = STILL) { this.p.set(at, b * 3); this.q.set(q, b * 4) }
  /** Hangs a bone on another one. */
  hang(b: number, on: number, at: Vec, q: Quat = STILL) { this.put(b, this.spot(on, at), times(this.turned(on), q)) }
  /** Two bones that reach from one spot to another, the joint between them bent towards `pole`. Both point down in their own space. */
  limb(upper: number, lower: number, from: Vec, to: Vec, pole: Vec, a: number, b: number) {
    const way = less(to, from), far = Math.max(1e-4, long(way)), d = Math.max(Math.abs(a - b) + .01, Math.min(a + b - .002, far)), dir = scaled(way, 1 / far)
    let out = less(pole, scaled(dir, dot(pole, dir)))
    if (long(out) < 1e-3) out = less([1, 0, .01], scaled(dir, dir[0]))
    out = scaled(out, 1 / long(out))
    const cos = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sin = Math.sqrt(1 - cos * cos), knee = plus(from, plus(scaled(dir, a * cos), scaled(out, a * sin))), end = plus(from, scaled(dir, d))
    for (const [bone, at, tip, size] of [[upper, from, knee, a], [lower, knee, end, b]] as const) {
      const up = scaled(less(at, tip), 1 / size)
      let ahead = less(out, scaled(up, dot(out, up)))
      ahead = long(ahead) < 1e-3 ? less(scaled(dir, -1), scaled(up, -dot(dir, up))) : ahead
      this.put(bone, at, basis(scaled(ahead, 1 / long(ahead)), up))
    }
    return end
  }
  /** Lays the poses of one bone over those of another body. */
  copy(from: Pose) { this.q.set(from.q); this.p.set(from.p) }
}

// ---- how things change over time -----------------------------------------------------------------
type Ease = 's' | 'i' | 'o' | 'l'
export type Key = readonly [at: number, values: readonly number[], ease?: Ease]
/** Values between two of a row of keys. A key says how it is reached: smoothly, ever faster (`i`), braking (`o`) or at one pace (`l`). */
export function track(t: number, keys: readonly Key[]): number[] {
  if (t <= keys[0][0]) return [...keys[0][1]]
  for (let k = 1; k < keys.length; k++) {
    const [at, values, ease = 's'] = keys[k]
    if (t > at) continue
    const [from, before] = keys[k - 1], u = (t - from) / (at - from || 1), v = ease === 's' ? u * u * (3 - 2 * u) : ease === 'i' ? u * u * u : ease === 'o' ? 1 - (1 - u) ** 3 : u
    return values.map((value, i) => before[i] + (value - before[i]) * v)
  }
  return [...keys[keys.length - 1][1]]
}
export const wave = (t: number, shift = 0) => Math.sin((t + shift) * Math.PI * 2)
