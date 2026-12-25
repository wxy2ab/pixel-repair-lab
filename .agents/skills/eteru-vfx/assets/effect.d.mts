// Typed gameplay subset of Eteru's single-preset exports.
import type { Group } from 'three'

export interface EffectOptions {
  seed?: number
  colors?: [string, string, string]
  scale?: number
  height?: number
  rate?: number
  repeat?: boolean
  density?: number
  lod?: 0 | 1 | 2 | 3 | 'auto'
}

export const preset: EffectOptions & {
  id: number
  short: string
  name: string
  kind: string
  style: string
  duration: number
  energy: number
  rate: number
  repeat: boolean
}

export interface Effect {
  readonly group: Group
  readonly duration: number
  readonly repeat: boolean
  readonly lod: number
  /** Absolute elapsed seconds since spawn, optional wind in metres per second. */
  update(seconds: number, wind?: [number, number]): void
  setDistance(distance: number): void
  setLOD(level: 0 | 1 | 2 | 3): void
  setTransform(scale: number, height: number, rate: number, girth?: number, stretch?: number): void
  estimateBytes(): number
  dispose(): void
}

export function createEffect(options?: EffectOptions): Effect
export default createEffect
