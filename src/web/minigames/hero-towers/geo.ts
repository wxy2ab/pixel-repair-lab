// Small geometry helpers shared by the map builder, the scene planner and the engine.
import type { EdgeLine, Point } from './types'

export const ROAD_HALF = 1.2
export const PAD_RADIUS = 1.1

/** Small deterministic generator for map layouts and wave plans. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dz = b.z - a.z
  const len = dx * dx + dz * dz
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t)
}
export function distanceToPaths(p: Point, paths: Point[][]) {
  let best = Infinity
  for (const path of paths) for (let i = 1; i < path.length; i++) best = Math.min(best, distanceToSegment(p, path[i - 1], path[i]))
  return best
}

/** Height of a line sampled along x, interpolated between samples and held level past its ends. */
export function edgeAt(line: EdgeLine, x: number) {
  const f = (x - line.x0) / line.step, n = line.z.length
  if (f <= 0) return line.z[0]
  if (f >= n - 1) return line.z[n - 1]
  const i = Math.floor(f)
  return line.z[i] + (line.z[i + 1] - line.z[i]) * (f - i)
}

/** Smooth value noise in [0, 1). */
export function noise2(x: number, z: number, seed: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed)
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sz
}
export function hash2(ix: number, iz: number, seed: number) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1274126177) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
