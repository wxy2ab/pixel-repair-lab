// Who there is: finds the model for every name the rules know.
import type { HeroId } from '../../hero-towers/hero'
import type { CastleStyle, TowerKind } from '../../hero-towers/types'
import type { Model } from '../scene/cast'
import type { Branch, HeroMaker, Kin, Skin, TowerKin, TowerMaker } from './kin'

export interface Families { foes: Kin; troops: Kin; towers: Readonly<Record<TowerKind, TowerMaker>>; heroes: Readonly<Record<HeroId, HeroMaker>>; things: Kin; castles: Readonly<Record<CastleStyle, CastleMaker>> }
export type CastleMaker = (level: 1 | 2 | 3 | 4, skin?: Skin) => TowerKin
export class Roster {
  private readonly kept = new Map<string, unknown>()
  /** Names nobody has forged. A test sees to it that there are none; if there were, somebody known would stand in, for a battle must not have holes. */
  readonly missing = new Set<string>()
  constructor(readonly kin: Families) {}
  private lent(name: string, model: Model) { this.missing.add(name); return model }
  /** An enemy, or a second look or a loose part of one: `boulderer:ball`. */
  foe(name: string): Model { return this.kin.foes[name] ?? this.lent(name, this.kin.foes.grunt) }
  has(name: string) { return !!(this.kin.foes[name] ?? this.kin.troops[name] ?? this.kin.things[name]) }
  /** Somebody of one's own. Who has no look of his own there looks like his cousin on the other side. */
  troop(name: string): Model { return this.kin.troops[name] ?? this.kin.foes[name] ?? this.lent(name, this.kin.troops.footman) }
  hero(id: HeroId, skin?: Skin): Model { return this.keep('hero ' + id + (skin ? JSON.stringify(skin) : ''), () => this.kin.heroes[id](skin)) }
  tower(kind: TowerKind, level: 1 | 2 | 3 | 4 | 5, branch: Branch, skin?: Skin): TowerKin { return this.keep(`tower ${kind} ${level} ${branch}` + (skin ? JSON.stringify(skin) : ''), () => this.kin.towers[kind](level, branch, skin)) }
  /** The castle a map has, with everything the player has added to it. */
  castle(style: CastleStyle, level: 1 | 2 | 3 | 4, skin?: Skin): TowerKin { return this.keep(`castle ${style} ${level}` + (skin ? JSON.stringify(skin) : ''), () => this.kin.castles[style](level, skin)) }
  thing(name: string): Model { return this.kin.things[name] ?? this.lent(name, this.kin.things.flag) }
  private keep<T>(key: string, make: () => T): T { let v = this.kept.get(key) as T | undefined; if (v === undefined) this.kept.set(key, v = make()); return v }
}
