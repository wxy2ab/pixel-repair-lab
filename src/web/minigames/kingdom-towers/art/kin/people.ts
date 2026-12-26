// Everybody of the enemy's host who goes on two legs, and one winged beast of stone, by the names the rules use.
import type { Kin } from '../kin'
import { ARMOUR } from './peopleArmour'
import { BRUTES } from './peopleBrutes'
import { CAMP } from './peopleCamp'
import { LORDS } from './peopleLords'
import { NIGHT } from './peopleNight'
import { RANKS } from './peopleRanks'
import { SMALL_FOLK } from './peopleSmall'
import { SPELL } from './peopleSpell'

export const PEOPLE: Kin = { ...SMALL_FOLK, ...BRUTES, ...RANKS, ...ARMOUR, ...CAMP, ...SPELL, ...LORDS, ...NIGHT }
