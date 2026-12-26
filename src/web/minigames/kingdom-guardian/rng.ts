// Seeded randomness and small number helpers. The engine never calls Math.random, so a level replays the same way.
export class Rng {
  private a: number
  constructor(seed: number) { this.a = seed >>> 0 }
  /** A number in [0, 1). */
  next() {
    this.a = (this.a + 0x6d2b79f5) >>> 0
    let t = this.a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(a: number, b: number) { return a + (b - a) * this.next() }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)) }
  pick<T>(list: readonly T[]): T { return list[Math.min(list.length - 1, Math.floor(this.next() * list.length))] }
  /** The generator's place in its sequence, for saved games. */
  get state() { return this.a }
  set state(v: number) { this.a = v >>> 0 }
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export function hash2(ix: number, iz: number, seed: number) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1274126177) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth value noise in [0, 1). */
export function noise2(x: number, z: number, seed: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed)
  const top = a + (b - a) * sx
  return top + (c + (d - c) * sx - top) * sz
}
