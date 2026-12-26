// Every tower there is, by its kind.
import type { TowerKind } from '../../../hero-towers/types'
import type { TowerMaker } from '../kin'
import { archer, barracks, cannon, mage } from './towers1'
import { binding, bomb, fire, quake } from './towers2'
import { ballista, cavalry, lightning, necro } from './towers3'
import { balloon, elemental, elves, rocket } from './towers4'
import { outriders, ratnest, sentinel, watchtower } from './towers5'

export const TOWERS: Record<TowerKind, TowerMaker> = { archer, barracks, mage, cannon, binding, bomb, quake, fire, lightning, necro, cavalry, ballista, elves, elemental, rocket, balloon, ratnest, outriders, sentinel, watchtower }
