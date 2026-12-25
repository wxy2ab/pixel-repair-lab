import { DARK } from './dark'
import type { Model } from './figure'
import { HUMAN } from './human'
import { METEOR } from './meteor'
import { NEUTRAL_MODELS } from './neutral'
import { RADIANT } from './radiant'
import { SWARM } from './swarm'

export const MODELS: Readonly<Record<string, Model>> = { ...HUMAN, ...SWARM, ...METEOR, ...RADIANT, ...DARK, ...NEUTRAL_MODELS }
