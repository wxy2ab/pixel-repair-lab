// Written by scripts/interstellar-score.ts from score.ts; change the score and play it again instead of editing this list.
import front0 from './front-0.ogg?url'
import front1 from './front-1.ogg?url'
import human0 from './human-0.ogg?url'
import human1 from './human-1.ogg?url'
import swarm0 from './swarm-0.ogg?url'
import swarm1 from './swarm-1.ogg?url'
import radiant0 from './radiant-0.ogg?url'
import radiant1 from './radiant-1.ogg?url'
import dark0 from './dark-0.ogg?url'
import dark1 from './dark-1.ogg?url'
import meteor0 from './meteor-0.ogg?url'
import meteor1 from './meteor-1.ogg?url'
import finale0 from './finale-0.ogg?url'
import finale1 from './finale-1.ogg?url'
import scene0 from './scene-0.ogg?url'
import won0 from './won-0.ogg?url'
import lost0 from './lost-0.ogg?url'
import type { PieceId } from './score'

/** Seconds of the end of a loop that a file has before its start, and of its start after its end. */
export const LEAD = 0.25
export interface Recording { /** Without what comes before and after. */ seconds: number; /** Seconds of a beat. */ beat: number; /** Played once and not in a loop. */ once?: true; layers: readonly string[] }
export const FILES: Readonly<Record<PieceId, Recording>> = {
  front: { seconds: 80, beat: 0.8333333333333334, layers: [front0, front1] },
  human: { seconds: 64, beat: 0.5, layers: [human0, human1] },
  swarm: { seconds: 64, beat: 0.2857142857142857, layers: [swarm0, swarm1] },
  radiant: { seconds: 60, beat: 0.625, layers: [radiant0, radiant1] },
  dark: { seconds: 60.5, beat: 0.5, layers: [dark0, dark1] },
  meteor: { seconds: 80, beat: 1.25, layers: [meteor0, meteor1] },
  finale: { seconds: 100, beat: 0.625, layers: [finale0, finale1] },
  scene: { seconds: 64, beat: 1, layers: [scene0] },
  won: { seconds: 9.523076923076923, beat: 0.5769230769230769, once: true, layers: [won0] },
  lost: { seconds: 9.356521739130434, beat: 0.8695652173913043, once: true, layers: [lost0] },
}
