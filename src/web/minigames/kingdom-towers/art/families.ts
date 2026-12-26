// Everybody and everything that has been forged for this kingdom.
import { BEASTS } from './kin/beasts'
import { BOSSES_ } from './kin/bosses'
import { CASTLES } from './kin/castles'
import { COUNTRY } from './kin/country'
import { HEROES_ } from './kin/heroes'
import { LORDS } from './kin/lords'
import { LORDS_LATE } from './kin/lordsLate'
import { PEOPLE } from './kin/people'
import { RIVALS_ } from './kin/rivals'
import { TOWERS } from './kin/towers'
import { TRICKS_A } from './kin/tricksA'
import { TRICKS_B } from './kin/tricksB'
import { TROOPS } from './kin/troops'
import { WONDER_THINGS } from './kin/wonderThings'
import { WORKS } from './kin/works'
import type { Shelf } from '../scene/country'
import type { Families } from './roster'

export const FAMILIES: Families = { foes: { ...PEOPLE, ...BEASTS, ...RIVALS_, ...TRICKS_A, ...TRICKS_B, ...BOSSES_, ...LORDS, ...LORDS_LATE }, troops: TROOPS, towers: TOWERS, heroes: HEROES_, castles: CASTLES, things: { ...WORKS, ...WONDER_THINGS } }
/** What stands in the country, by the name the maps use: several shapes of each. */
export const SHELF: Shelf = COUNTRY
