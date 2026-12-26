// Half of the enemies who have a trick of their own; a second body or a loose part is called `name:part`.
import type { Kin } from '../kin'
import { TRICKS_A1 } from './tricksA1'
import { TRICKS_A2 } from './tricksA2'
import { TRICKS_A3 } from './tricksA3'
import { TRICKS_A4 } from './tricksA4'
import { TRICKS_A5 } from './tricksA5'
import { TRICKS_A6 } from './tricksA6'

export const TRICKS_A: Kin = { ...TRICKS_A1, ...TRICKS_A2, ...TRICKS_A3, ...TRICKS_A4, ...TRICKS_A5, ...TRICKS_A6 }
