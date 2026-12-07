/** Recreate the same course and refills each time a numbered game starts. */
export function arcadeRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}
