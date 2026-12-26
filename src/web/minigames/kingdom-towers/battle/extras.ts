// Every part of the battle that only some levels have, in the order in which they are drawn.
import { Deeds } from './deeds'
import { Duels } from './duels'
import type { ExtraMaker } from './extra'
import { Honours } from './honours'
import { Rivals } from './rivals'
import { Tricks } from './tricks'
import { Wayside } from './wayside'
import { Wonders } from './wonders'

export const EXTRAS: readonly ExtraMaker[] = [Deeds, Honours, Rivals, Tricks, Duels, Wayside, Wonders]
