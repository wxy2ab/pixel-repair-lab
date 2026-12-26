// All scripts, by the number of their task, and all long scenes by their names.
import { DARK } from './dark'
import { FINALE } from './finale'
import { HUMAN } from './human'
import { LESSONS } from './lessons'
import { METEOR } from './meteor'
import { RADIANT } from './radiant'
import { SCENES as FIRST } from './scenes-first'
import { SCENES as LATER } from './scenes-later'
import { DARK_SIDE } from './side/dark'
import { HUMAN_SIDE } from './side/human'
import { METEOR_SIDE } from './side/meteor'
import { RADIANT_SIDE } from './side/radiant'
import { SWARM_SIDE } from './side/swarm'
import { SWARM } from './swarm'
import type { Scene, SceneId, Script } from './types'

export const SCRIPTS: ReadonlyMap<number, Script> = new Map([...LESSONS, ...HUMAN, ...SWARM, ...RADIANT, ...DARK, ...METEOR, ...HUMAN_SIDE, ...SWARM_SIDE, ...RADIANT_SIDE, ...DARK_SIDE, ...METEOR_SIDE, ...FINALE].map(script => [script.n, script]))
export const SCENES: ReadonlyMap<SceneId, Scene> = new Map([...FIRST, ...LATER].map(scene => [scene.id, scene]))
