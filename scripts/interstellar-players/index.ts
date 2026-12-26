import { LEVEL_COUNT } from '../../src/web/minigames/interstellar-defense/levels'
import { DARK } from './dark'
import { FINALE } from './finale'
import { GENERALS } from './general'
import { HUMAN } from './human'
import { METEOR } from './meteor'
import { RADIANT } from './radiant'
import { SWARM } from './swarm'
import { aide, nobody, wrecker, type Player, type Players } from './player'

const OWN: Players = { ...HUMAN, ...SWARM, ...RADIANT, ...DARK, ...METEOR, ...FINALE }
/** Everybody who can play a task, by name. */
export const playersOf = (n: number): Record<string, Player> => ({ aide, nobody, wrecker, ...n <= LEVEL_COUNT ? GENERALS : undefined, ...OWN[n] })
