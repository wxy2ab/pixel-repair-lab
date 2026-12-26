// Everybody there is, by kind.
import type { UnitKind } from '../types'
import { RIDERS } from './cavalry'
import { ENGINES } from './engines'
import { FLYERS } from './flyers'
import { HORDE } from './horde'
import { KINGDOM } from './kingdom'
import type { Model } from './wear'

export const MODELS: Record<UnitKind, Model> = { ...HORDE, ...KINGDOM, ...RIDERS, ...FLYERS, ...ENGINES } as Record<UnitKind, Model>
