// Skeletons with all their motions. Whoever is built alike and fights with the same weapon shares one, whatever his size.
import type { UnitKind } from '../types'
import { UNITS } from '../units'
import { biped, type Biped, type Rig } from './moves'
import type { Smith } from './smith'
import { type Model, tailored } from './wear'

/** Units high somebody on two legs is drawn who is as tall as the table says. */
const DRAWN = 1.42
const shared = new Map<string, Rig>()
export const scaled = (rig: Rig, size: number): Rig => ({ ...rig, size, walk: rig.walk * size, run: rig.run * size })
export function onFoot(kind: UnitKind, build: Biped, by = 1): Rig {
  const key = JSON.stringify(build)
  let rig = shared.get(key)
  if (!rig) shared.set(key, rig = biped(build))
  return scaled(rig, UNITS[kind].height / DRAWN * by)
}
/** Somebody on two legs: his build, what else there is to know about him, and what he wears. `by` makes him taller than the table does. */
export const person = (kind: UnitKind, build: Biped, { by, ...rest }: Omit<Model, 'rig' | 'build'> & { by?: number }, work: (f: Smith) => void): Model => ({ rig: onFoot(kind, build, by), ...rest, build: tailored(build, work) })
