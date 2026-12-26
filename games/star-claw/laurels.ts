// Achievements: what the title screen needs to know of them.
import type { Locale } from '../../src/shared/types'
import { settle, worldOf } from './honours/judge'
import { waiting } from './honours/wardrobe'
import { wornItem } from './regalia'

/** Rewards that wait to be claimed, those of medals nobody has handed out yet included. Writes nothing. */
export const claims = () => waiting(settle(worldOf(), 0).world).length
/** The title the player wears. */
export const honourName = (locale: Locale): string | undefined => wornItem('title')?.name[locale]
