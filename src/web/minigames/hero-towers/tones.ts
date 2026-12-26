// The colour a specialised tower fights in, so that two towers of one kind can be told apart by their shots and not by their roofs
// alone. This is only a look: damage, reach and pace stay with the table of towers.
import { TOWERS } from './towers'
import type { TowerKind } from './types'

/** Shots whose colour differs from the roof: some roofs share a colour with a sister, others are too dark to see in flight. */
const SHOTS: Partial<Record<TowerKind, Record<string, string>>> = {
  archer: { marksman: '#ffd166', ranger: '#a5e6d4', venom: '#b0c23c' },
  mage: { arcane: '#a866ff', chrono: '#63d0f0', shadow: '#5d49d6' },
  cannon: { siege: '#d8965a', gatling: '#ffc266', cluster: '#f0824a' },
  binding: { thorns: '#86b25a', chains: '#b8c0cc', gravity: '#8f78e8' },
  lightning: { storm: '#6ad0ff', static: '#ffdf7a', thunderlord: '#ab96ff' },
  ballista: { breaker: '#c2d2e4', repeater: '#e6c07e', sniper: '#f0675f' },
  fire: { inferno: '#ff5a12', phoenix: '#ffa81c', magma: '#cf2a12' },
  rocket: { doomsday: '#ff5a3c', swarm: '#ffb347', seeker: '#86c8f5' },
}
/** Colour of a tower's shots, or nothing while it has not specialised. */
export function toneOf(kind?: TowerKind, spec?: string | null): string | undefined {
  if (!kind || !spec) return undefined
  return SHOTS[kind]?.[spec] ?? TOWERS[kind]?.specs.find(s => s.id === spec)?.color
}
