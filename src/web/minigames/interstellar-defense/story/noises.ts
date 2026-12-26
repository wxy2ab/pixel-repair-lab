// What one hears in the long scenes besides music and voices, by scene and shot, both counted as in the scene files. Few things on purpose:
// this story is told by knocks and by the silence around them, so whoever adds something should ask first whether anybody would miss it.
import type { SignId } from '../signs'
import type { SceneId } from './types'

export interface Noise {
  sign: SignId
  /** Seconds after the picture has changed, for whatever is seen in it. */
  after?: number
  /** The line it belongs to, counted from 0. Then `after` counts from the moment its words appear, by the time it takes to read them in Chinese; where that takes longer it comes that much later. */
  line?: number
  /** Quieter, down to 0, and from left, -1, to right, 1. */
  gain?: number; pan?: number
  /** Seconds the voice of that line waits for it. Null: nobody speaks, he knocks. */
  voice?: number | null
}
/** A line that is nothing but a knock. */
const knock = (sign: SignId, more: Partial<Noise> = {}): Noise => ({ sign, line: 0, voice: null, ...more })

export const NOISES: Readonly<Partial<Record<SceneId, Readonly<Record<number, readonly Noise[]>>>>> = {
  // The gate hums all night. When it stops one can hear it, if one listens. The lamps go out all at once, and the gate a moment later.
  prologue: {
    0: [{ sign: 'hum', after: .3 }, { sign: 'hum', line: 1, after: .4 }], 1: [{ sign: 'hum', line: 0, after: .8, gain: .85 }], 2: [{ sign: 'hum', line: 0, after: .8, gain: .85 }], 3: [{ sign: 'hum', line: 0, after: .8, gain: .85 }],
    4: [{ sign: 'hum:out' }], 8: [{ sign: 'lamps:out', after: .5 }],
  },
  'open-human': { 2: [{ sign: 'door', pan: -.3 }] },
  // Two matches go out, the third one does not.
  'end-human': { 2: [{ sign: 'match', after: .2, pan: -.1 }, { sign: 'match', line: 0, after: .9, pan: -.1 }], 3: [{ sign: 'match', after: .25, pan: -.15 }, { sign: 'lamp:human', after: 1.1 }] },
  'after-human': { 1: [knock('knock')], 3: [{ sign: 'door', pan: -.4 }], 4: [{ sign: 'pen', line: 1, after: 1.2, pan: -.2 }], 6: [{ sign: 'door', after: 2, pan: -.2 }] },
  // Her last knock never comes. The one that is to stand in for it is far too high.
  'open-swarm': { 0: [{ sign: 'knock:queen', line: 0, voice: 1.3 }, knock('knock:stops', { line: 2 })], 3: [{ sign: 'eggs', after: .1, pan: -.6 }, { sign: 'eggs', after: .3, pan: .5 }, { sign: 'knock:one', line: 1, after: 1.4 }] },
  // Long enough to believe that nobody is there; then the answer comes, in time.
  'end-swarm': { 1: [knock('knock')], 2: [{ sign: 'knock:answer', after: 1.1 }], 4: [{ sign: 'gate:lit', after: .25, gain: .6 }, { sign: 'lamp:swarm', after: .7, pan: -.2 }] },
  // At first Old Mountain is half a beat late. When Xiaohui knocks he is right on it, two bars after her first one.
  'after-swarm': { 2: [knock('knock:queen')], 4: [knock('knock:stone', { gain: .8 })], 8: [knock('knock:child', { after: .38, gain: .7 })], 9: [knock('knock:stone', { gain: .8 })] },
  // As soon as the lamps shine outwards somebody answers from out there.
  finale: {
    1: [{ sign: 'lamps:turn', after: .3 }, { sign: 'ship', after: 1.8, gain: .7 }], 4: [{ sign: 'gate:lit', after: .25 }],
    11: [{ sign: 'knock:short', line: 0, after: .8, pan: -.25 }], 12: [knock('knock:stone')], 15: [knock('knock:fifth')], 16: [{ sign: 'clock', after: .35 }],
  },
  // The same moment as in the prologue, seen through a window.
  'open-radiant': { 6: [{ sign: 'lamps:out', after: .5, gain: .5 }], 11: [{ sign: 'lit', after: 3.5, gain: .8 }] },
  'end-radiant': { 5: [{ sign: 'lamp:radiant', after: 1.15 }], 9: [{ sign: 'pen', line: 0, after: .7, pan: .15 }, { sign: 'pen', line: 0, after: 1.9, pan: .15 }] },
  'open-dark': { 1: [{ sign: 'lit', after: .3, pan: -.35 }], 10: [{ sign: 'unlit', after: .6 }], 11: [{ sign: 'lit', after: .75, gain: .7 }] },
  // Somebody asks for a reason to stay, and the kettle has one.
  'end-dark': { 3: [{ sign: 'lamp:dark', after: 1.1 }], 9: [{ sign: 'kettle', line: 1, after: .5, pan: .5 }], 12: [{ sign: 'cup', after: .15 }] },
  'after-dark': { 6: [{ sign: 'door', pan: -.2 }], 7: [{ sign: 'cup', after: .1 }] },
  // She listens to the best part of it, and this time it does not come to its end. What she hums herself is not the same.
  'open-meteor': { 0: [{ sign: 'hum', after: .3 }], 1: [{ sign: 'hum', line: 0, after: .8 }], 2: [{ sign: 'hum:out', after: .3 }], 4: [{ sign: 'hum:child', line: 0, after: .8 }], 6: [{ sign: 'crack', line: 0, after: 1.15, gain: .6 }], 8: [{ sign: 'lamps:out', after: .5, gain: .6 }] },
  'end-meteor': { 1: [{ sign: 'lamp:meteor', after: 1.9 }], 2: [{ sign: 'gate:lit', after: .25, gain: .5, pan: -.3 }, { sign: 'knock:answer', line: 0, after: .8, pan: -.3 }, { sign: 'breath', line: 0, after: 2 }], 10: [knock('breath')] },
  'after-meteor': { 0: [{ sign: 'hum', line: 0, after: .9, pan: -.2 }], 4: [{ sign: 'hum', after: .4, gain: .75, pan: -.2 }], 10: [{ sign: 'pen', line: 0, after: .8 }] },
}
/** What belongs to a shot of a scene. */
export const noisesOf = (scene: SceneId, shot: number): readonly Noise[] => NOISES[scene]?.[shot] ?? []
