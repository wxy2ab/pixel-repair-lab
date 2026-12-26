// Repeatable chance: the same seed always gives the same battle, land and clouds.
export interface Dice { (): number; /** Where it stands. Put back, it goes on with the same numbers. */ state: number }
export function seeded(seed: number): Dice {
  let a = seed >>> 0
  const roll = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let k = Math.imul(a ^ (a >>> 15), 1 | a)
    k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k
    return ((k ^ (k >>> 14)) >>> 0) / 4294967296
  }
  return Object.defineProperty(roll, 'state', { get: () => a, set: (v: number) => { a = v >>> 0 } }) as Dice
}
/** Soft hills between 0 and 1, one per unit of length. */
export function noiseField(seed: number) {
  const random = seeded(seed), table = Float32Array.from({ length: 4096 }, random)
  const at = (x: number, y: number) => table[(x & 63) + (y & 63) * 64]
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx, b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
    return a + (b - a) * sy
  }
}
