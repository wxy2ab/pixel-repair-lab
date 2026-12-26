// Parts of a battle that only some levels have: famous rivals, trick troops, wonders on the map, duels with the great bosses, the small
// people by the wayside. Each of them draws its own events and may dress enemies up for a moment; the common parts know nothing of them.
import type { GameEvent } from '../../hero-towers/engine'
import type { BattleView } from '../../hero-towers/battleView'
import type { Handlers } from './events'
import type { Foe, Guise } from './foes'
import type { World } from './world'

type Enemy = Foe['e']
export interface Extra {
  /** Events it draws. Where the common handlers know the event as well, they are not asked any more, unless it calls them. */
  readonly on?: Handlers
  /** Events it wants to hear of besides, whoever draws them. */
  readonly also?: Handlers
  /** How an enemy differs from his usual look just now, or null. */
  guise?(en: Enemy, f: Foe): Guise | null
  /** Once in a frame, when towers, enemies and soldiers stand where they stand; everything it draws goes through `w`. */
  frame?(): void
  /** What lies under the pointer: the number of a wonder, or -1. Asked twice: `first` before pads and heroes, for what stands in front of
   *  everything, and once more when no pad was there. */
  wonderAt?(ground: { x: number; z: number }, x: number, y: number, touch: number, first: boolean): number
  /** Models that will be needed soon, so that nobody waits for them. */
  soon?(wave: number): readonly (() => unknown)[]
  /** What the page calls things; the view sets it on every part that has such a field. */
  texts?: Partial<BattleView> | null
  /** The player has put on something else. */
  redress?(): void
  dispose?(): void
}
export type ExtraMaker = new (w: World) => Extra
/** Puts the handlers of several parts together: an event that two of them know goes to both. */
export function together(extras: readonly Extra[], which: 'on' | 'also' = 'on'): Handlers {
  const out: Record<string, (ev: GameEvent) => void> = {}
  for (const x of extras) for (const [t, does] of Object.entries(x[which] ?? {}) as [string, (ev: GameEvent) => void][]) { const before = out[t]; out[t] = before ? ev => { before(ev); does(ev) } : does }
  return out as Handlers
}
