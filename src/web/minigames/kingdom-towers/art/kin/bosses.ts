// The nineteen bodies that only bosses have.
import type { Kin } from '../kin'
import { OGRE } from './bossesA'
import { BRUTES } from './bossesB'
import { FIENDS } from './bossesC'
import { CROWNED } from './bossesD'
import { ELDERS } from './bossesE'
import { WARLORD } from './bossesF'
import { MANY } from './bossesG'
import { CRAWLERS } from './bossesH'
import { JELLY } from './bossesI'
import { OLDEST } from './bossesJ'
import { WYRMS } from './bossesK'
import { FIREBIRD } from './bossesL'
import { VIXEN } from './bossesM'

export const BOSSES_: Kin = { ...OGRE, ...BRUTES, ...FIENDS, ...CROWNED, ...ELDERS, ...WARLORD, ...MANY, ...CRAWLERS, ...JELLY, ...OLDEST, ...WYRMS, ...FIREBIRD, ...VIXEN }
