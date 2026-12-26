// Everything a player can decide in a battle, as plain data. A battle is told in full by its plan and the list of its orders:
// that is what saves, replays and the proofs that every task can be won are made of.
import type { Duties } from './commander'

/** Who gives an order. `advice` is the player again, who has pressed a suggestion of the radar. */
export type Hand = 'player' | 'advice' | 'aide' | 'enemy' | 'mission'
export type Order =
  | { k: 'build'; id: string; x?: number; y?: number; crew?: number }
  | { k: 'upgrade' | 'sell'; s: number }
  | { k: 'dedicate'; s: number; on: boolean }
  | { k: 'retool'; s: number; crew: number }
  | { k: 'research'; s: number; id: string }
  | { k: 'cast'; id: string; x?: number; y?: number }
  /** To a place: raise a troop of this strength, let it march now, call it back, hunt with the main army, fortify, keep the garrison. */
  | { k: 'send'; site: number; force: number }
  | { k: 'launch' | 'recall'; raid: number }
  | { k: 'hunt' | 'fortify'; site: number }
  | { k: 'keep'; site: number; on: boolean }
  /** What the aide looks after from now on. */
  | { k: 'duty'; duties: Duties }
  /** The chest behind eleven knocks on the own core. What is done in a battle in which it has been opened counts for no achievement; its stars do. */
  | { k: 'chest' }
  /** Something of the task itself: whom to repair first, where to send the light, which of three gifts to take between two waves. */
  | { k: 'mission'; act: string; a?: number; b?: number }
/** An order, the step before which it was given, and by whom. */
export interface Given { t: number; by: Hand; o: Order }
