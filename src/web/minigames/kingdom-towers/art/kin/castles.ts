// The four castles, by the names the maps use. Each grows through four levels.
import type { CastleStyle } from '../../../hero-towers/types'
import type { CastleMaker } from '../roster'
import { citadel } from './castlecitadel'
import { greatgate } from './castlegate'
import { keep } from './castlekeep'
import { palace } from './castlepalace'

export const CASTLES: Readonly<Record<CastleStyle, CastleMaker>> = { keep, citadel, palace, greatgate }
