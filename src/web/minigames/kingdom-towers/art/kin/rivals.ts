// The famous rivals: each of them undoes the work of one kind of tower.
import type { Kin } from '../kin'
import { mound, WILD } from './rivalsBeast'
import { FOOTMEN } from './rivalsFoot'
import { WISE } from './rivalsLore'

export const RIVALS_: Kin = { ...FOOTMEN, ...WILD, ...WISE, 'sapper:mound': mound }
