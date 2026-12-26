// The lords of the chapters. Each of them comes twice: `a` is how people know him, `b` what is left when that has been broken.
import type { Kin } from '../kin'
import { LORDS_A } from './lordsA'
import { LORDS_B } from './lordsB'
import { LORDS_C } from './lordsC'
import { LORDS_D } from './lordsD'
import { LORDS_E } from './lordsE'
import { LORDS_F } from './lordsF'
import { LORDS_G } from './lordsG'
import { LORDS_H } from './lordsH'
import { LORDS_I } from './lordsI'
import { LORDS_J } from './lordsJ'

export const LORDS: Kin = { ...LORDS_A, ...LORDS_B, ...LORDS_C, ...LORDS_D, ...LORDS_E, ...LORDS_F, ...LORDS_G, ...LORDS_H, ...LORDS_I, ...LORDS_J }
