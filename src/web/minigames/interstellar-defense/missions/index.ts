// All tasks beyond the original 55 battles, by their numbers.
import { DARK } from './dark'
import { FINALE } from './finale'
import { HUMAN } from './human'
import type { MissionDef } from './kit'
import { METEOR } from './meteor'
import { RADIANT } from './radiant'
import { SWARM } from './swarm'

export const MISSIONS: ReadonlyMap<number, MissionDef> = new Map([...HUMAN, ...SWARM, ...RADIANT, ...DARK, ...METEOR, ...FINALE].map(def => [def.n, def]))
