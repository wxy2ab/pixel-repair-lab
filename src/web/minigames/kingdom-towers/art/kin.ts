// What the battle asks of the models: who there is, and what belongs to a tower or to a hero.
import type { Model } from '../scene/cast'
import type { Vec } from './smith'

/** Models by the name the rules use for them. A second look of the same being is called `name:part`: the shut shell, the empty saddle. */
export type Kin = Record<string, Model>
/** The colours of a dress somebody has earned, and which of its forms it is. */
export interface Skin { main: number; edge: number; light: number; variant: number }

/** Somebody who works on a tower. He is a body of his own that stands on it. */
export interface Crew {
  model: Model
  /** Where his feet are, in metres of the tower's own model, and which way he looks when nobody comes (0 is straight ahead). */
  at: Vec; yaw?: number; size?: number
  /** Stands on a part of the tower that turns with the aim. */
  rides?: boolean
  /** What he does when the tower fires; while nothing happens he just stands about. `gun` is no man at all but the gun of a castle: it
   *  turns towards its target by itself and has a `hit` clip and a `muzzle`. */
  does: 'shoot' | 'cast' | 'load' | 'watch' | 'work' | 'gun'
}
/** The id of the specialisation a tower has taken (`specs` in the rules' `towers.ts`: every kind has three to choose from), or null. */
export type Branch = string | null
export interface TowerKin {
  model: Model; crew: readonly Crew[]
  /** The head looks where the enemy is. `tilt` is how far it also nods up and down. */
  aims?: boolean; tilt?: number
  /** Seconds one round of its idle motion takes, and seconds before a shot at which it begins to draw. */
  round?: number; windup?: number
}
/** Level 1 to 4, and 5 for a tower that has taken one of its three specialisations. Rank 1 to 3 of the drawn body tells how far their
 *  skills have been trained. */
export type TowerMaker = (level: 1 | 2 | 3 | 4 | 5, branch: Branch, skin?: Skin) => TowerKin
/** Growth of a hero: 0 to 3 are drawn by rank, so one model serves all of them. */
export type HeroMaker = (skin?: Skin) => Model
