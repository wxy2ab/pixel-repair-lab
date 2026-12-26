// The second half of the newcomers of tricks.ts: everybody whose art can be told from his gear and from the way he moves.
import type { Kin } from '../kin'
import { TRICKS_B1 } from './tricksB1'
import { TRICKS_B2 } from './tricksB2'
import { TRICKS_B3 } from './tricksB3'
import { TRICKS_B4 } from './tricksB4'
import { TRICKS_B5 } from './tricksB5'
import { TRICKS_B6 } from './tricksB6'

export const TRICKS_B: Kin = { ...TRICKS_B1, ...TRICKS_B2, ...TRICKS_B3, ...TRICKS_B4, ...TRICKS_B5, ...TRICKS_B6 }
