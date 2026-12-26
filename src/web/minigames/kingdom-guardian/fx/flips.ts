// The effects that are played from sheets of pictures, and how they were filmed. `scripts/bake-kingdom-guardian-fx.mjs` makes the
// sheets out of these numbers and `scene/flip.ts` plays them, so both always agree. Presets by SunneV (Eteru-ThreeJS-VFX).
export interface Flip {
  preset: number
  /** Which seconds of it are shown. */
  time: readonly [number, number]
  /** Columns and rows of the sheet. */
  grid: readonly [number, number]
  /** Metres that one frame shows, and how many of them lie below the spot itself. */
  size: readonly [number, number]
  low: number
  /** For light that comes down from above the picture. */
  open?: boolean
  /** How steeply the camera looked down on it. */
  pitch?: number
}
export type FlipName = 'blast' | 'inferno' | 'burst' | 'smite' | 'pillar' | 'thunder' | 'nova' | 'dark' | 'arcane' | 'slash' | 'gilded'
export const FLIPS: Record<FlipName, Flip> = {
  blast: { preset: 221, time: [.02, 1.9], grid: [6, 6], size: [9, 9], low: 2.9 },
  inferno: { preset: 381, time: [.02, 1.9], grid: [6, 6], size: [9.4, 9.4], low: 2.9 },
  burst: { preset: 327, time: [.02, 1.6], grid: [6, 6], size: [7, 7], low: 2.4 },
  smite: { preset: 701, time: [.02, 1.45], grid: [8, 4], size: [4.6, 9.2], low: 1.9, open: true },
  pillar: { preset: 409, time: [.02, 1.45], grid: [8, 4], size: [4.6, 9.2], low: 1.9, open: true },
  thunder: { preset: 501, time: [.36, 1.55], grid: [6, 6], size: [8.4, 8.4], low: 2.6, open: true },
  nova: { preset: 454, time: [1.3, 2.7], grid: [6, 6], size: [11, 11], low: 4.2 },
  dark: { preset: 333, time: [.25, 1.68], grid: [6, 6], size: [9, 9], low: 3 },
  arcane: { preset: 334, time: [.02, 1.9], grid: [6, 6], size: [5.4, 5.4], low: 1.4 },
  slash: { preset: 252, time: [.01, 1.12], grid: [6, 6], size: [8, 8], low: 3 },
  gilded: { preset: 274, time: [.01, 1.3], grid: [6, 6], size: [8, 8], low: 3 },
}
