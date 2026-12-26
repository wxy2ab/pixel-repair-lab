// Everything built that stands about in the battle, by the names the battle asks for.
import type { Kin } from '../kin'
import { GATEWAYS } from './gateways'
import { RAMPARTS } from './ramparts'
import { RELICS } from './relics'

export const WORKS: Kin = { ...RAMPARTS, ...GATEWAYS, ...RELICS }
