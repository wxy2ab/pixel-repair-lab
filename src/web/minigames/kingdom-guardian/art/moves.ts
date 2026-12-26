// How people fight. Every motion is worked out here once, frame by frame: feet stay where they touch the ground, hands hold on
// to what they carry, a blow begins in the hips and ends in the edge of the blade. The graphics card plays the frames afterwards.
import type { Vec } from '../../interstellar-defense/art/forge'
import { plus, Pose, spun, times, track, turn, wave, type Key, type Quat } from '../../interstellar-defense/art/pose'
import { CONTACT, STROKES } from '../arms'

export type StrokeName = (typeof STROKES)[number]
export type ClipName = StrokeName | 'stomp' | 'idle' | 'ready' | 'walk' | 'run' | 'charge' | 'guard' | 'reel' | 'fly' | 'limp' | 'prone' | 'riseB' | 'riseF' | 'die0' | 'die1' | 'die2' | 'die3' | 'cower' | 'yield' | 'flee' | 'cheer' | 'cast' | 'haul' | 'strain'
export interface Clip { frames: number; loop: boolean; at(t: number): Pose }
export interface Rig {
  bones: number
  /** Which bones belong to the upper half; one bit for each. They hang on the first bone, and a blow only takes them along while the legs run. */
  upper: number
  /** The point they turn about, above the first bone. */
  waist: Vec
  /** Metres one round of `walk` and of `run` carries the body, and how large it is beside the way it was drawn. */
  walk: number; run: number; size: number
  /** Height of its middle, and how thick it is once it lies on the ground. */
  middle: number; flat: number
  /** The bone his weapon hangs on; the one after it carries the shield. Both fall out of his hands with him. */
  arms?: number
  /** Four legs lie down on their side, wings on the belly; people lie on their back or their face. */
  falls?: 'side' | 'belly'
  /** For everything in the air: how often a second its idle and its ready motion go round. */
  beat?: readonly [number, number]
  clips: Partial<Record<ClipName, Clip>>
}
export const loop = (frames: number, at: (t: number) => Pose): Clip => ({ frames, loop: true, at }), once = (frames: number, at: (t: number) => Pose): Clip => ({ frames, loop: false, at })
export const bits = (...bones: number[]) => bones.reduce((sum, b) => sum | 1 << b, 0)
export const ease = (u: number) => u * u * (3 - 2 * u), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), blend = (a: number, b: number, u: number) => a + (b - a) * u

/** Where a foot is while its owner walks on the spot: ahead, up, and how it is tilted. */
export function step(phase: number, long: number, lift: number, planted: number): [x: number, y: number, tilt: number] {
  const p = phase - Math.floor(phase)
  if (p < planted) { const u = p / planted; return [long * (.5 - u), 0, u < .2 ? (1 - u / .2) * .3 : u > .66 ? -(u - .66) / .34 * .55 : 0] }
  const u = (p - planted) / (1 - planted)
  return [long * (-.5 + ease(u)), lift * Math.sin(Math.PI * Math.min(1, u * 1.08)) * (1 - .25 * u), u < .4 ? -.55 - Math.sin(u / .4 * Math.PI) * .6 : (u - .4) / .6 * .85 - .55]
}

// ---- on two legs -----------------------------------------------------------------------------------
export const HIPS = 0, CHEST = 1, HEAD = 2, ARM_R = 3, HAND_R = 4, ARM_L = 5, HAND_L = 6, LEG_R = 7, SHIN_R = 8, FOOT_R = 9, LEG_L = 10, SHIN_L = 11, FOOT_L = 12, PROP = 13, OFF = 14, CAPE = 15, HEM = 16
/** Only archers have it: the arrow that is on the string, or the bolt that waits on the stock. */
export const ARROW = 17
/** Right and left bones of a pair by side 0 and 1. */
export const ARM = [ARM_R, ARM_L] as const, HAND = [HAND_R, HAND_L] as const, LEG = [LEG_R, LEG_L] as const, SHIN = [SHIN_R, SHIN_L] as const, FOOT = [FOOT_R, FOOT_L] as const

/** What somebody has in his hands, and therefore how he fights. */
export type Carry = 'shield' | 'sword' | 'twin' | 'great' | 'pike' | 'bow' | 'crossbow' | 'staff' | 'keg' | 'drum' | 'fists' | 'hurl' | 'spell' | 'lance'
export interface Biped {
  carry: Carry
  hip?: number; wide?: number; thigh?: number; shin?: number; ankle?: number
  waist?: number; shoulder?: Vec; neck?: Vec; arm?: number; fore?: number
  /** How far apart the feet stand, and how far the left one is ahead. */
  feet?: readonly [wide: number, ahead: number]
  walk?: number; run?: number; lift?: number; bob?: number; lean?: number
  /** Where the second hand holds on to the weapon. */
  grip?: number
  /** Heavy people take their time: 0 for the nimble, 1 for giants. */
  heavy?: number
  flat?: number
  /** Where the cape hangs on the chest. */
  cape?: Vec
  /** How far somebody bends forward all the time, the head pushed out. */
  stoop?: number
}
type Three = [yaw: number, pitch: number, roll: number]
type Six = [x: number, y: number, z: number, yaw: number, pitch: number, roll: number]
type Foot = [x: number, y: number, z: number, tilt: number, yaw: number]
interface Hold { on: 'prop' | 'off' | 'hips'; at: Vec }
/** One posture. Weapons and free hands are measured from the hips, whichever way the chest is turned. */
interface Stand {
  hips: Six; chest: Three; head: Three; right: Foot; left: Foot; prop: Six; off: Six; rh: Hold; lh: Hold; rp: Vec; lp: Vec
  /** How far the cape swings back, and its hem behind it. */
  cape: number
  /** Whether there is an arrow on the string. */
  nock: boolean
  /** The whole body tips over: the turn, the point it goes about, and where that point goes. */
  tip: Six
}
type Way = (s: Stand, t: number) => void

const put = (into: number[], values: readonly number[]) => { values.forEach((v, k) => { into[k] = v }) }, add = (into: number[], values: readonly number[]) => { values.forEach((v, k) => { into[k] += v }) }
const onProp = (x = 0): Hold => ({ on: 'prop', at: [x, 0, 0] }), onOff = (x = 0): Hold => ({ on: 'off', at: [x, 0, 0] }), free = (at: Vec): Hold => ({ on: 'hips', at })
const C = CONTACT

/** What one weapon can do: how it is carried, held ready and lowered for a charge, and all its strokes. */
interface Arms { rest: Way; ready: Way; charge: Way; guard: Way; strokes: Partial<Record<StrokeName | 'stomp', Way>> }

/** The body behind a blow: weight goes back, the hips turn in, and one foot steps through. `side` is where the weapon comes from. */
const drive = (side: 1 | -1, deep = 1, down = 0): Way => (s, t) => {
  const [hx, hy, hyaw, yaw, pitch] = track(t, [
    [0, [0, 0, 0, 0, 0]], [C * .55, [-.07 * deep, -.02, .22 * side, .6 * side, .1 + down * .24]], [C, [.23 * deep, -.09 - down * .07, -.24 * side, -.36 * side, -.22 - down * .42], 'i'],
    [C + .2, [.22 * deep, -.1 - down * .08, -.36 * side, -.8 * side, -.22 - down * .48], 'o'], [1, [0, 0, 0, 0, 0]]])
  add(s.hips, [hx, hy, 0, hyaw]); add(s.chest, [yaw, pitch])
  const [fx, fy] = track(t, [[0, [0, 0]], [C * .5, [-.02, 0]], [C * .78, [.2 * deep, .09]], [C, [.42 * deep, 0]], [.72, [.42 * deep, 0]], [.86, [.18 * deep, .06]], [1, [0, 0]]])
  const foot = side > 0 ? s.right : s.left
  foot[0] += side > 0 ? fx : fx * .5; foot[1] += fy
  s.head[0] -= yaw * .35
}

function armsOf({ carry, grip = .3 }: Biped): Arms {
  const cutR = (rest: Six, high = 0): readonly Key[] => [[0, rest], [C * .55, [-.13, .42 + high, .4, 1.75, .55, 1.1]], [C, [.36, .26 + high * .4, .04, .05, -.05, 1.45], 'i'], [C + .2, [.12, .1, -.3, -1.85, -.3, 1.5], 'o'], [1, rest]]
  const cutL = (rest: Six, high = 0): readonly Key[] => [[0, rest], [C * .55, [.1, .36 + high, -.27, -2.1, .4, -1.2]], [C, [.36, .28 + high * .4, .1, -.1, -.02, -1.5], 'i'], [C + .2, [.06, .24, .42, 1.75, .1, -1.5], 'o'], [1, rest]]
  const down = (rest: Six): readonly Key[] => [[0, rest], [C * .6, [-.1, .7, .2, .12, 2.25, 0]], [C, [.38, .2, .08, 0, -.3, 0], 'i'], [C + .18, [.32, -.06, .04, 0, -.85, 0], 'o'], [1, rest]]
  const stab = (rest: Six, long = 0): readonly Key[] => [[0, rest], [C * .6, [-.2 - long, .2, .3, -.05, .03, 0]], [C, [.42, .28, .06, 0, -.02, 0], 'i'], [C + .16, [.4, .27, .07, 0, -.04, 0]], [1, rest]]
  const pierce = (rest: Six): readonly Key[] => [[0, rest], [C * .62, [.16, .62, .14, 0, -1.35, 0]], [C, [.3, .02, .06, 0, -1.5, 0], 'i'], [C + .24, [.3, -.02, .06, 0, -1.5, 0]], [1, rest]]
  const move = (body: Way, keys: readonly Key[], more?: Way): Way => (s, t) => { body(s, t); put(s.prop, track(t, keys)); more?.(s, t) }
  /** Lunging with the left foot, for a stab. */
  const lunge: Way = (s, t) => {
    const [hx, hy, yaw, pitch, fx] = track(t, [[0, [0, 0, 0, 0, 0]], [C * .6, [-.1, -.02, .55, .04, -.04]], [C, [.2, -.12, -.42, -.18, .2], 'i'], [C + .18, [.19, -.12, -.4, -.18, .2]], [1, [0, 0, 0, 0, 0]]])
    add(s.hips, [hx, hy]); add(s.chest, [yaw, pitch]); s.left[0] += fx; s.head[0] -= yaw * .4
  }
  /** Down onto somebody who lies there. */
  const stoop: Way = (s, t) => { const [hx, hy, pitch] = track(t, [[0, [0, 0, 0]], [C * .62, [.02, .05, .18]], [C, [.12, -.17, -.62], 'i'], [C + .24, [.12, -.18, -.64]], [1, [0, 0, 0]]]); add(s.hips, [hx, hy]); add(s.chest, [0, pitch]); s.right[0] += hx * 1.4; s.head[1] += pitch * .5 }
  switch (carry) {
    case 'shield': case 'spell': case 'hurl': case 'sword': {
      const shield = carry === 'shield', spell = carry === 'spell'
      const low: Six = [.13, -.04, .31, .12, shield ? .75 : .55, 0], high: Six = [.17, .12, .31, -.1, .85, .15]
      const left = (s: Stand, t: number, up = 0) => {
        if (shield) { put(s.off, [.25 + up * .1, .1 + up * .13 + wave(t) * .008, -.21 + up * .05, -.3 + up * .22, 0, 0]); s.lh = onOff(-.05) }
        else if (spell) s.lh = free([.24 + up * .08, .16 + up * .1 + wave(t, .3) * .02, -.26])
        else s.lh = free([.14 + up * .1, .02 + up * .14, -.32])
      }
      const rest: Way = (s, t) => { put(s.prop, low); s.prop[4] += wave(t) * .02; left(s, t); s.chest[0] += .05 }
      const ready: Way = (s, t) => { put(s.prop, high); s.prop[4] += wave(t) * .05; left(s, t, 1); s.chest[0] += shield ? .22 : .12; s.chest[1] -= .1; s.hips[1] -= .045 }
      const covered = (w: Way): Way => (s, t) => { left(s, t, 1); w(s, t); if (shield) { const [k] = track(t, [[0, [0]], [C, [1]], [.7, [1]], [1, [0]]]); s.off[0] -= .16 * k; s.off[2] -= .1 * k; s.off[3] -= .5 * k } else { const [k] = track(t, [[0, [0]], [C, [1]], [1, [0]]]); s.lh = free([.1 - .22 * k, .1 + .1 * k, -.34 - .06 * k]) } }
      return { rest, ready,
        charge: (s, t) => { if (shield) { put(s.off, [.33, .2, -.13, -.1, .02, 0]); s.lh = onOff(-.05); put(s.prop, [-.06, .3, .38, .1, .55, 0]) } else { put(s.prop, [-.05, .46, .36, .2, 1.1, .3]); s.prop[4] += wave(t * 2) * .1; s.lh = free([.24, .1, -.28]) } s.chest[1] -= .16 },
        guard: (s, t) => { if (shield) { put(s.off, [.33, .26, -.03, .02, .1, 0]); s.lh = onOff(-.05); put(s.prop, [-.08, .1, .36, .2, .4, 0]); s.chest[0] = .5 } else { put(s.prop, [.26, .38, .2, -1.25, .35, 0]); s.lh = free([.2, .34, -.2]); s.chest[0] = -.1 } s.chest[1] -= .1; s.hips[1] -= .11 + wave(t * 2) * .004; s.hips[0] -= .05 },
        strokes: {
          slash: covered(move(drive(1), cutR(high))), backhand: covered(move(drive(-1), cutL(high))), chop: covered(move(drive(1, 1, .7), down(high))), thrust: covered(move(lunge, stab(high))), finish: covered(move(stoop, pierce(high))),
          spin: covered(move((s, t) => { const [k] = track(t, [[0, [0]], [C * .4, [1]], [.7, [1]], [1, [0]]]); s.hips[1] -= .08 * k; s.chest[1] -= .1 * k }, [[0, high], [C * .45, [.1, .3, .44, 1.45, .05, 1.5]], [.72, [.1, .28, .44, 1.45, 0, 1.5]], [1, high]])),
          bash: (s, t) => {
            ready(s, t); const [hx, hy, yaw, pitch, fx] = track(t, [[0, [0, 0, 0, 0, 0]], [C * .6, [-.17, -.1, -.5, .06, -.08]], [C, [.36, -.11, .66, -.38, .32], 'i'], [C + .18, [.34, -.11, .6, -.36, .32]], [1, [0, 0, 0, 0, 0]]])
            add(s.hips, [hx, hy]); add(s.chest, [yaw, pitch]); s.left[0] += fx
            if (shield) put(s.off, track(t, [[0, [.35, .23, -.16, -.08, 0, 0]], [C * .6, [.14, .2, -.26, -.4, 0, 0]], [C, [.56, .36, .04, .16, .26, 0], 'i'], [C + .18, [.54, .36, .04, .14, .24, 0]], [1, [.35, .23, -.16, -.08, 0, 0]]]))
            else { const [x, y, z] = track(t, [[0, [.24, .16, -.32]], [C * .6, [-.02, .2, -.36]], [C, [.44, .34, .02], 'i'], [1, [.24, .16, -.32]]]); s.lh = free([x, y, z]) }
          },
          shot: (s, t) => {
            // Thrown overhead, or a bolt of light that leaves the point of the blade.
            left(s, t, 1); drive(1, 1.1, .35)(s, t)
            put(s.prop, track(t, [[0, high], [C * .6, [-.2, .66, .3, .1, 2.3, 0]], [C, [.4, .46, .1, 0, .12, 0], 'i'], [C + .18, [.32, .06, -.06, -.2, -.7, 0], 'o'], [1, high]]))
          },
        } }
    }
    case 'twin': {
      const r: Six = [.18, .03, .33, .3, .35, 0], l: Six = [.2, .05, -.33, -.3, .35, 0], both = (s: Stand) => { s.lh = onOff() }
      const ready: Way = (s, t) => { both(s); put(s.prop, r); put(s.off, l); s.prop[1] += .1; s.off[1] += .1; s.prop[4] += .3 + wave(t) * .08; s.off[4] += .3 + wave(t, .3) * .08; s.hips[1] -= .06; s.chest[1] -= .14 }
      const cross = (hand: 1 | -1): Way => (s, t) => {
        ready(s, t); drive(hand, 1.1)(s, t)
        if (hand > 0) { const from: Six = [...s.prop]; put(s.prop, track(t, cutR(from))) }
        else { const from: Six = [...s.off]; put(s.off, track(t, [[0, from], [C * .55, [-.13, .42, -.4, -1.75, .55, -1.1]], [C, [.36, .26, -.04, -.05, -.05, -1.45], 'i'], [C + .2, [.12, .1, .3, 1.85, -.3, -1.5], 'o'], [1, from]])) }
      }
      return { rest: (s, t) => { both(s); put(s.prop, r); put(s.off, l); s.prop[4] -= .5 - wave(t) * .03; s.off[4] -= .5 - wave(t, .4) * .03 }, ready,
        charge: (s, t) => { both(s); put(s.prop, [-.26, .22, .4, .5, 2.7 + wave(t * 2) * .1, 0]); put(s.off, [-.26, .22, -.4, -.5, 2.7 + wave(t * 2, .5) * .1, 0]); s.chest[1] -= .3 },
        guard: s => { both(s); put(s.prop, [.32, .34, .14, -.7, 1, 0]); put(s.off, [.32, .34, -.14, .7, 1, 0]); s.hips[1] -= .1; s.hips[0] -= .05 },
        strokes: {
          slash: cross(1), backhand: cross(-1), thrust: (s, t) => { ready(s, t); lunge(s, t); const from: Six = [...s.prop]; put(s.prop, track(t, stab(from))) },
          chop: (s, t) => { ready(s, t); drive(1, 1.1, .7)(s, t); const a: Six = [...s.prop], b: Six = [...s.off]; put(s.prop, track(t, down(a))); put(s.off, track(t, [[0, b], [C * .6, [-.1, .68, -.2, -.12, 2.2, 0]], [C, [.36, .2, -.1, 0, -.3, 0], 'i'], [C + .18, [.3, -.06, -.06, 0, -.85, 0], 'o'], [1, b]])); s.chest[0] *= .2 },
          spin: (s, t) => { ready(s, t); const a: Six = [...s.prop], b: Six = [...s.off]; put(s.prop, track(t, [[0, a], [C * .45, [.05, .28, .46, 1.5, .02, 1.5]], [.72, [.05, .26, .46, 1.5, 0, 1.5]], [1, a]])); put(s.off, track(t, [[0, b], [C * .45, [.05, .28, -.46, -1.5, .02, -1.5]], [.72, [.05, .26, -.46, -1.5, 0, -1.5]], [1, b]])) },
          finish: (s, t) => { ready(s, t); stoop(s, t); const a: Six = [...s.prop], b: Six = [...s.off]; put(s.prop, track(t, pierce(a))); put(s.off, track(t, [[0, b], [C * .62, [.16, .6, -.16, 0, -1.35, 0]], [C, [.28, .04, -.08, 0, -1.5, 0], 'i'], [C + .24, [.28, 0, -.08, 0, -1.5, 0]], [1, b]])) },
        } }
    }
    case 'great': case 'staff': {
      // Both hands on one shaft. The right one is at its end, the left one further up.
      const staff = carry === 'staff', rest: Six = staff ? [.14, -.12, .27, 0, 1.45, 0] : [.17, .1, .26, .1, 2.3, 0], high: Six = staff ? [.04, .06, .25, -.35, 1.15, 0] : [.06, .08, .22, .5, 1.05, 0]
      const two = (s: Stand, x = grip) => { s.lh = onProp(x) }, loose: Vec = [.12, .02, -.3]
      const ready: Way = (s, t) => { put(s.prop, high); s.prop[4] += wave(t) * .04; two(s); s.chest[0] += .16; s.chest[1] -= .08; s.hips[1] -= .05 }
      const wide = (side: 1 | -1): readonly Key[] => side > 0
        ? [[0, high], [C * .55, [-.16, .3, .34, 2.05, .4, 1.3]], [C, [.26, .2, .1, .05, -.04, 1.55], 'i'], [C + .22, [.06, .14, -.2, -2, -.12, 1.6], 'o'], [1, high]]
        : [[0, high], [C * .55, [.02, .28, -.14, -2.2, .35, -1.3]], [C, [.24, .22, .12, -.05, 0, -1.55], 'i'], [C + .22, [.02, .22, .36, 1.9, .1, -1.6], 'o'], [1, high]]
      return { rest: (s, t) => { put(s.prop, rest); s.prop[4] += wave(t) * .012; s.lh = free(loose) }, ready,
        charge: (s, t) => { put(s.prop, staff ? [-.1, .18, .3, -.1, .5, 0] : [-.14, .4, .3, .15, 2.1 + wave(t * 2) * .06, 0]); two(s, grip * .8); s.chest[1] -= .2 },
        guard: s => { put(s.prop, [.27, .24, .26, -1.4, .28, 0]); two(s, grip * 1.5); s.chest[0] = 0; s.hips[1] -= .1; s.hips[0] -= .06; s.chest[1] += .04 },
        strokes: {
          slash: (s, t) => { two(s); drive(1, 1.15)(s, t); put(s.prop, track(t, wide(1))) }, backhand: (s, t) => { two(s); drive(-1, 1.1)(s, t); put(s.prop, track(t, wide(-1))) },
          chop: (s, t) => { two(s); drive(1, 1.2, 1)(s, t); put(s.prop, track(t, [[0, high], [C * .62, [-.06, .6, .16, .05, 2.5, 0]], [C, [.3, .12, .09, 0, -.22, 0], 'i'], [C + .24, [.26, -.02, .07, 0, -.5, 0], 'o'], [1, high]])); s.chest[0] *= .35 },
          thrust: (s, t) => { two(s); lunge(s, t); put(s.prop, track(t, [[0, high], [C * .6, [-.3, .16, .3, -.1, .05, 0]], [C, [.24, .24, .16, -.04, 0, 0], 'i'], [C + .18, [.22, .23, .17, -.04, 0, 0]], [1, high]])) },
          spin: (s, t) => { two(s, grip * .7); const [k] = track(t, [[0, [0]], [C * .4, [1]], [.7, [1]], [1, [0]]]); s.hips[1] -= .1 * k; put(s.prop, track(t, [[0, high], [C * .45, [.2, .2, .3, 1.3, -.04, 1.55]], [.72, [.2, .18, .3, 1.3, -.06, 1.55]], [1, high]])) },
          finish: (s, t) => { two(s); stoop(s, t); put(s.prop, track(t, [[0, high], [C * .62, [-.02, .62, .14, 0, 2.4, 0]], [C, [.3, .04, .07, 0, -.62, 0], 'i'], [C + .24, [.3, .03, .07, 0, -.66, 0]], [1, high]])) },
          bash: (s, t) => { two(s, grip * 1.6); lunge(s, t); put(s.prop, track(t, [[0, high], [C * .6, [.1, .26, .28, -1.35, .3, 0]], [C, [.36, .3, .28, -1.4, .2, 0], 'i'], [C + .18, [.34, .3, .28, -1.4, .2, 0]], [1, high]])) },
          // A spell: the staff goes up, and down it comes. Whoever has a hammer leaves it on his shoulder and throws with the other hand.
          shot: !staff ? (s, t) => {
            put(s.prop, rest); drive(-1, 1.2, .5)(s, t)
            const [x, y, z] = track(t, [[0, loose], [C * .3, [.2, -.36, -.3]], [C * .75, [-.24, .78, -.42]], [C, [.56, .5, -.1], 'i'], [C + .2, [.4, .02, .12], 'o'], [1, loose]]); s.lh = free([x, y, z])
            const [dip] = track(t, [[0, [0]], [C * .3, [1]], [C * .7, [0]], [1, [0]]]); s.chest[1] -= .5 * dip; s.hips[1] -= .08 * dip
          } : (s, t) => { const [hy, pitch, up] = track(t, [[0, [0, 0, 0]], [C * .7, [.03, .2, 1]], [C, [-.06, -.22, 1], 'i'], [.7, [-.05, -.18, .8]], [1, [0, 0, 0]]]); s.hips[1] += hy; s.chest[1] += pitch; put(s.prop, track(t, [[0, high], [C * .7, [.1, .42, .2, 0, 1.5, 0]], [C, [.3, .3, .12, 0, .75, 0], 'i'], [.7, [.28, .3, .12, 0, .8, 0]], [1, high]])); s.lh = free([.2 + up * .12, .16 + up * .3, -.3]) },
        } }
    }
    case 'lance': {
      // One hand has a pole as long as a horse, the other one the shield.
      const up: Six = [.12, -.12, .34, -.04, 1.38, 0], half: Six = [.02, .1, .33, -.06, .42, 0], level: Six = [-.06, .1, .3, -.05, -.05, 0]
      const cover = (s: Stand, t: number, high = 0) => { put(s.off, [.26 + high * .06, .08 + high * .12 + wave(t) * .008, -.22 + high * .06, -.35 + high * .25, 0, 0]); s.lh = onOff(-.05) }
      const ready: Way = (s, t) => { put(s.prop, half); s.prop[4] += wave(t) * .04; cover(s, t, 1); s.chest[0] += .15; s.chest[1] -= .06 }
      const jab = (keys: readonly Key[], yaw: number, bow_ = .2): Way => (s, t) => { cover(s, t, 1); const [y, p] = track(t, [[0, [.15, -.06]], [C * .6, [yaw, .1]], [C, [-.4 * Math.sign(yaw), -bow_], 'i'], [C + .2, [-.5 * Math.sign(yaw), -bow_], 'o'], [1, [.15, -.06]]]); s.chest[0] += y; s.chest[1] += p; put(s.prop, track(t, keys)) }
      return { rest: (s, t) => { put(s.prop, up); s.prop[4] += wave(t) * .012; cover(s, t) }, ready,
        charge: (s, t) => { put(s.prop, level); s.prop[1] += wave(t * 2) * .012; cover(s, t, 1); s.chest[1] -= .24; s.chest[0] += .2 }, guard: (s, t) => { put(s.prop, half); put(s.off, [.33, .26, -.03, .02, .1, 0]); s.lh = onOff(-.05); s.chest[0] = .3 + wave(t) * 0 },
        strokes: {
          thrust: jab([[0, half], [C * .6, [-.36, .18, .36, -.04, -.1, 0]], [C, [.36, .06, .2, -.02, -.24, 0], 'i'], [C + .16, [.34, .06, .2, -.02, -.24, 0]], [1, half]], .55),
          slash: jab([[0, half], [C * .55, [-.1, .3, .4, 1.25, .1, 0]], [C, [.2, .12, .24, .12, -.24, 0], 'i'], [C + .2, [.14, .12, .1, -.95, -.18, 0], 'o'], [1, half]], .7), backhand: jab([[0, half], [C * .55, [.16, .26, .06, -1.15, .1, 0]], [C, [.22, .14, .26, .02, -.24, 0], 'i'], [C + .2, [.06, .14, .4, 1.1, -.16, 0], 'o'], [1, half]], -.6),
          chop: jab([[0, half], [C * .6, [-.06, .46, .3, 0, 1.3, 0]], [C, [.2, .16, .22, 0, -.3, 0], 'i'], [C + .2, [.2, .12, .22, 0, -.36, 0]], [1, half]], .4, .3), finish: jab([[0, half], [C * .6, [-.1, .52, .3, 0, -.3, 0]], [C, [.12, .2, .24, 0, -.7, 0], 'i'], [C + .24, [.12, .18, .24, 0, -.72, 0]], [1, half]], .3, .4),
        } }
    }
    case 'pike': {
      const up: Six = [.04, -.06, .27, 0, 1.38, 0], level: Six = [-.26, .13, .24, -.03, .03, 0], two = (s: Stand, x = grip) => { s.lh = onProp(x) }
      const ready: Way = (s, t) => { put(s.prop, level); s.prop[1] += wave(t) * .008; two(s); s.chest[0] += .45; s.head[0] -= .1; s.hips[1] -= .08; s.left[0] += .07; s.right[0] -= .07 }
      const jab = (high: number, reach = 1): Way => (s, t) => {
        ready(s, t); const [hx, hy, yaw, pitch, fx] = track(t, [[0, [0, 0, 0, 0, 0]], [C * .6, [-.09, .01, .22, .05, 0]], [C, [.2 * reach, -.06, -.5, -.16, .16], 'i'], [C + .16, [.18 * reach, -.06, -.46, -.15, .16]], [1, [0, 0, 0, 0, 0]]])
        add(s.hips, [hx, hy]); add(s.chest, [yaw, pitch]); s.left[0] += fx
        put(s.prop, track(t, [[0, level], [C * .6, [-.44, .14 + high * .1, .28, -.02, .02 + high * .1, 0]], [C, [.2, .2 + high * .1, .14, 0, -.03 + high * .16, 0], 'i'], [C + .16, [.17, .19 + high * .1, .15, 0, -.03 + high * .16, 0]], [1, level]]))
      }
      return { rest: (s, t) => { put(s.prop, up); s.prop[4] += wave(t) * .012; s.lh = free([.12, .02, -.3]) }, ready, charge: (s, t) => { ready(s, t); s.prop[0] += .1; s.prop[1] += wave(t * 2) * .02; s.chest[1] -= .14 }, guard: (s, t) => { ready(s, t); s.prop[4] = .5; s.prop[1] += .1; s.hips[1] -= .06 },
        strokes: { thrust: jab(0), slash: jab(1), backhand: jab(-1), chop: (s, t) => { ready(s, t); drive(1, .7, .8)(s, t); put(s.prop, track(t, [[0, level], [C * .62, [-.12, .3, .24, 0, 1.1, 0]], [C, [.02, .16, .18, 0, -.16, 0], 'i'], [C + .2, [.02, .12, .18, 0, -.2, 0]], [1, level]])) },
          bash: (s, t) => { ready(s, t); lunge(s, t); put(s.prop, track(t, [[0, level], [C * .6, [.1, .18, .3, -1.2, .5, 0]], [C, [.36, .28, .3, -1.35, .3, 0], 'i'], [C + .18, [.34, .28, .3, -1.35, .3, 0]], [1, level]])) },
          finish: (s, t) => { ready(s, t); stoop(s, t); put(s.prop, track(t, [[0, level], [C * .62, [-.2, .5, .22, 0, -.6, 0]], [C, [0, .22, .16, 0, -.72, 0], 'i'], [C + .24, [0, .2, .16, 0, -.72, 0]], [1, level]])) } } }
    }
    case 'bow': case 'crossbow': {
      // The left hand holds the bow, the right one the string. Close by they reach for a dagger, which hangs on the right hand.
      const cross = carry === 'crossbow', dagger: Six = [.2, .06, .3, 0, .4, 0]
      const rest: Way = (s, t) => { if (cross) { put(s.off, [.24, .02, .04, -.6, -.35, 0]); s.lh = onOff(.1); s.rh = { on: 'off', at: [-.14, -.04, 0] } } else { put(s.off, [.2, -.02 + wave(t) * .006, -.3, .2, -.5, .3]); s.lh = onOff(); s.rh = free([.1, -.02, .31]) } s.nock = cross; s.chest[0] += .05 }
      const aimed = (s: Stand, pull: number) => {
        if (cross) { put(s.off, [.3, .3, .1, 0, .16, 0]); s.lh = onOff(.14); s.rh = { on: 'off', at: [-.16, -.05, 0] }; s.chest[0] += .25; s.head[2] = .14 }
        else { put(s.off, [.4, .32, -.12, 0, .3, .12]); s.lh = onOff(); s.chest[0] += .85; s.head[0] = .05; s.rh = free([.36 - .4 * pull, .32 + .04 * pull, -.06 + .1 * pull]); s.rp = [-.5, .1, .9] }
        s.hips[1] -= .03; s.right[0] -= .06; s.left[0] += .06
      }
      const ready: Way = (s, t) => { rest(s, t); s.hips[1] -= .04; if (!cross) put(s.off, [.32, .12, -.24, .1, -.1, .2]) }
      const cut = (keys: readonly Key[], body: Way): Way => (s, t) => { rest(s, t); if (cross) put(s.off, [.02, .1, -.36, -.8, .4, 0]); s.lh = onOff(); body(s, t); s.rh = onProp(); put(s.prop, track(t, keys)) }
      return { rest, ready, charge: (s, t) => { rest(s, t); s.chest[1] -= .12 }, guard: (s, t) => { rest(s, t); if (!cross) put(s.off, [.34, .34, -.02, -1.1, .5, 0]); s.rh = free([.24, .4, .16]); s.hips[1] -= .1; s.hips[0] -= .06 },
        strokes: { slash: cut(cutR(dagger), drive(1)), backhand: cut(cutL(dagger), drive(-1)), thrust: cut(stab(dagger), lunge), chop: cut(down(dagger), drive(1, 1, .6)), finish: cut(pierce(dagger), stoop),
          bash: (s, t) => { rest(s, t); lunge(s, t) },
          // Out of the quiver, onto the string, drawn, gone.
          shot: (s, t) => {
            if (cross) { const [k] = track(t, [[0, [0]], [C * .5, [1]], [.74, [1]], [1, [0]]]), a = rests(rest, t), b = rests((q: Stand) => aimed(q, 1), t); mixed(s, a, b, k); s.nock = t < C || t > .82; const kick = t > C ? Math.exp(-(t - C) * 16) : 0; s.off[0] -= .1 * kick; s.off[4] += .24 * kick; s.chest[1] += .12 * kick; return }
            const [lift, pull] = track(t, [[0, [0, 0]], [C * .42, [1, 0]], [C * .96, [1, 1]], [C, [1, 1]], [C + .03, [1, .2], 'l'], [.7, [1, .25]], [1, [0, 0]]])
            const a = rests(rest, t), b = rests((q: Stand) => aimed(q, pull), t); mixed(s, a, b, lift); s.nock = t > C * .22 && t <= C + .012; if (t < C * .4) { const u = t / (C * .4); s.rh = free([blend(.1, -.16, Math.sin(u * Math.PI)), blend(-.02, .62, Math.sin(u * Math.PI)), .3]) }
          } } }
    }
    case 'keg': {
      // Hugged with both arms.
      const hug = (s: Stand, x: number, y: number) => { put(s.prop, [x, y, 0, 0, 0, 0]); s.rh = { on: 'prop', at: [0, -.05, .2] }; s.lh = { on: 'prop', at: [0, -.05, -.2] }; s.rp = [-.4, -.3, .9]; s.lp = [-.4, -.3, -.9] }
      const carryIt: Way = (s, t) => { hug(s, .3, .16 + wave(t * 2) * .012); s.chest[1] += .12 }
      return { rest: carryIt, ready: carryIt, charge: (s, t) => { hug(s, .06, .86 + wave(t * 2) * .03); s.chest[1] -= .02; s.head[1] -= .1 }, guard: carryIt, strokes: { bash: (s, t) => { const [x, y] = track(t, [[0, [.06, .86]], [C * .6, [-.06, .84]], [C, [.36, .4], 'i'], [1, [.3, .16]]]); hug(s, x, y); drive(1, 1, .8)(s, t) } } }
    }
    case 'drum': {
      const sticks = (s: Stand, r: number, l: number) => { s.lh = onOff(); put(s.prop, [.22, .1 + r * .34, .26, -.35, .2 + r * 1.3, 0]); put(s.off, [.22, .1 + l * .34, -.26, .35, .2 + l * 1.3, 0]) }
      const beat: Way = (s, t) => { sticks(s, Math.max(0, wave(t)) ** .7, Math.max(0, -wave(t)) ** .7); s.chest[2] += wave(t) * .08; s.chest[1] += Math.cos(t * Math.PI * 4) * .05 }
      const ready: Way = (s, t) => { sticks(s, .35 + wave(t) * .05, .35 + wave(t, .5) * .05) }
      return { rest: beat, ready: beat, charge: beat, guard: (s, t) => { ready(s, t); s.hips[1] -= .08 }, strokes: { chop: (s, t) => { ready(s, t); drive(1, 1, .5)(s, t); const a: Six = [...s.prop]; put(s.prop, track(t, down(a))) }, slash: (s, t) => { ready(s, t); drive(1)(s, t); const a: Six = [...s.prop]; put(s.prop, track(t, cutR(a))) } } }
    }
    case 'fists': {
      const r: Vec = [.24, .02, .36], l: Vec = [.24, .02, -.36], hand = (s: Stand, a: readonly number[], b: readonly number[]) => { s.rh = free([a[0], a[1], a[2]]); s.lh = free([b[0], b[1], b[2]]) }
      const ready: Way = (s, t) => { hand(s, [.3, .16 + wave(t) * .02, .32], [.34, .2 + wave(t, .4) * .02, -.28]); s.chest[1] -= .12; s.hips[1] -= .05 }
      const punch = (side: 1 | -1): Way => (s, t) => {
        ready(s, t); drive(side, 1.2, .2)(s, t); const at = track(t, [[0, [.3, .16, .32]], [C * .6, [-.22, .26, .44]], [C, [.62, .3, .02], 'i'], [C + .2, [.55, .24, -.08], 'o'], [1, [.3, .16, .32]]])
        if (side > 0) s.rh = free([at[0], at[1], at[2]]); else s.lh = free([at[0], at[1], -at[2]])
      }
      const slam: Way = (s, t) => { drive(1, 1.2, 1.1)(s, t); s.chest[0] = 0; s.hips[3] = 0; const [x, y, z] = track(t, [[0, [.3, .16, .3]], [C * .7, [-.04, .84, .2]], [C, [.5, -.26, .16], 'i'], [C + .26, [.5, -.28, .16]], [1, [.3, .16, .3]]]); hand(s, [x, y, z], [x, y, -z]) }
      return { rest: (s, t) => { hand(s, [r[0], r[1] + wave(t) * .012, r[2]], [l[0], l[1] + wave(t, .4) * .012, l[2]]) }, ready, charge: (s, t) => { hand(s, [.1, .2, .42], [.3, .24, -.3]); s.chest[1] -= .2 + wave(t * 2) * .02 }, guard: s => { hand(s, [.36, .4, .1], [.36, .36, -.12]); s.hips[1] -= .1 },
        strokes: { punch: punch(1), claw: punch(-1), slash: punch(1), backhand: punch(-1), pound: slam, chop: slam, finish: slam, bash: punch(-1),
          shot: (s, t) => { drive(1, 1, .4)(s, t); const [x, y, z] = track(t, [[0, [.3, .16, .32]], [C * .7, [-.3, .7, .34]], [C, [.5, .56, .1], 'i'], [C + .2, [.4, .1, -.1], 'o'], [1, [.3, .16, .32]]]); hand(s, [x, y, z], [.3, .2, -.3]) } } }
    }
  }
}
/** Two postures, and something between them. */
const rests = (way: Way, t: number) => { const s = blank(); way(s, t); return s }
const blank = (): Stand => ({ hips: [0, 0, 0, 0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], right: [0, 0, 0, 0, 0], left: [0, 0, 0, 0, 0], prop: [0, -60, 0, 0, 0, 0], off: [0, -60, 0, 0, 0, 0], rh: onProp(), lh: free([.1, -.04, -.3]), rp: [-.55, -.6, .5], lp: [-.55, -.6, -.5], cape: 0, nock: false, tip: [0, 0, 0, 0, 0, 0] })
function mixed(into: Stand, a: Stand, b: Stand, u: number, whole = false) {
  for (const key of ['hips', 'chest', 'head', 'prop', 'off', 'tip', ...whole ? ['right', 'left'] as const : []] as const) { const x = a[key] as number[], y = b[key] as number[], to = into[key] as number[]; x.forEach((v, k) => { const w = (key === 'prop' || key === 'off') && (v < -50) !== (y[k] < -50) ? u > .5 ? y[k] : v : v + (y[k] - v) * u; if (whole || key === 'prop' || key === 'off') to[k] = w; else to[k] += w }) }
  const hold = (p: Hold, q: Hold): Hold => p.on === q.on ? { on: p.on, at: p.at.map((v, k) => v + (q.at[k] - v) * u) as unknown as Vec } : u > .5 ? q : p
  into.rh = hold(a.rh, b.rh); into.lh = hold(a.lh, b.lh)
  into.rp = a.rp.map((v, k) => v + (b.rp[k] - v) * u) as unknown as Vec; into.lp = a.lp.map((v, k) => v + (b.lp[k] - v) * u) as unknown as Vec; into.cape = a.cape + (b.cape - a.cape) * u; into.nock = u > .5 ? b.nock : a.nock
}

/** Lengths nobody has asked to be different: small, sturdy people with large heads. */
export const BUILD = { hip: .52, wide: .13, thigh: .25, shin: .23, ankle: .075, waist: .1, shoulder: [0, .265, .262] as Vec, neck: [.01, .35, 0] as Vec, arm: .205, fore: .215, feet: [.165, .13] as readonly [number, number], walk: 1.05, run: 2, lift: .2, bob: .035, lean: .2, grip: .3, heavy: 0, flat: .17, cape: [-.19, .3, 0] as Vec, stoop: 0 }

export function biped(build: Biped): Rig {
  const B = { ...BUILD, ...build }, { hip, wide, thigh, shin, ankle, waist, shoulder, neck, arm, fore, feet, walk, run, lift, bob, lean, heavy, flat, cape, stoop } = B, arms = armsOf(B)
  const rest = (): Stand => ({ ...blank(), hips: [-stoop * .12, -stoop * .06, 0, 0, 0, 0], chest: [0, -stoop, 0], head: [0, stoop * .72, 0], right: [-feet[1], 0, feet[0], 0, .3], left: [feet[1], 0, -feet[0], 0, -.1] })
  // Limbs of a giant are longer than what the weapons were measured for.
  const far = (arm + fore) / (BUILD.arm + BUILD.fore), high = (waist + shoulder[1]) / (BUILD.waist + BUILD.shoulder[1]), broad = shoulder[2] / BUILD.shoulder[2]
  const reach = (v: readonly number[]): Vec => [v[0] * far, (v[1] - .37) * far + .37 * high, v[2] * (far + broad) / 2]
  const bowed = B.carry === 'bow' || B.carry === 'crossbow', many = bowed ? 18 : 17
  const solve = (s: Stand): Pose => {
    const pose = new Pose(many), hips: Vec = [s.hips[0] * far, hip + s.hips[1] * hip / BUILD.hip, s.hips[2] * broad], around = turn(s.hips[3], s.hips[4], s.hips[5])
    pose.put(HIPS, hips, around)
    pose.hang(CHEST, HIPS, [0, waist, 0], turn(s.chest[0], s.chest[1], s.chest[2]))
    pose.put(HEAD, pose.spot(CHEST, neck), turn(s.head[0] + (s.hips[3] + s.chest[0]) * .22, s.head[1] + (s.hips[4] + s.chest[1]) * .35, s.head[2] + s.chest[2] * .4))
    pose.hang(CAPE, CHEST, cape, turn(0, s.cape - s.chest[1] * .8, 0))
    pose.hang(HEM, CAPE, [0, -.3, 0], turn(0, s.cape * .5, 0))
    for (const [side, foot] of [[0, s.right], [1, s.left]] as const) {
      const z = side ? -1 : 1, tilt = turn(foot[4], foot[3]), k = hip / BUILD.hip, heel: Vec = plus([foot[0] * k, foot[1] * k, foot[2] * (wide / BUILD.wide)], spun(tilt, [0, ankle, 0]))
      const end = pose.limb(LEG[side], SHIN[side], pose.spot(HIPS, [0, -.01, wide * z]), heel, spun(around, [1, .1, .22 * z]), thigh, shin)
      pose.put(FOOT[side], end, tilt)
    }
    const place = (six: Six): [Vec, Quat] => [plus(hips, reach(six)), turn(six[3], six[4], six[5])]
    const held: [Vec, Quat][] = [place(s.prop), place(s.off)]
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1, { on, at } = side ? s.lh : s.rh, own = on === 'hips' ? plus(hips, reach(at)) : (([p, q]) => plus(p, spun(q, [at[0] * far, at[1] * far, at[2] * far])))(held[on === 'prop' ? 0 : 1])
      const end = pose.limb(ARM[side], HAND[side], pose.spot(CHEST, [shoulder[0], shoulder[1], shoulder[2] * z]), own, spun(pose.turned(CHEST), side ? s.lp : s.rp), arm, fore)
      // Whoever cannot reach his weapon has it come to his hand instead.
      if (on !== 'hips' && side === (on === 'prop' ? 0 : 1)) { const k = on === 'prop' ? 0 : 1, [p, q] = held[k]; held[k] = [plus(p, [end[0] - own[0], end[1] - own[1], end[2] - own[2]]), q] }
    }
    pose.put(PROP, ...held[0]); pose.put(OFF, ...held[1])
    if (bowed) {
      if (!s.nock) pose.put(ARROW, [0, -60, 0])
      else if (B.carry === 'crossbow') pose.hang(ARROW, OFF, [-.02, .052, 0])
      else { const h = pose.spot(HAND_R, [0, -fore, 0]), g = pose.spot(OFF, [.03, .02, .02]), x = g[0] - h[0], y = g[1] - h[1], z = g[2] - h[2]; pose.put(ARROW, h, turn(Math.atan2(z, x), Math.atan2(y, Math.hypot(x, z)))) }
    }
    const [tx, ty, tz, yaw, pitch, roll] = s.tip
    if (tx || ty || tz || yaw || pitch || roll) {
      const q = turn(yaw, pitch, roll), at: Vec = [0, hip, 0], to: Vec = [tx * hip / BUILD.hip, hip + ty * hip / BUILD.hip, tz]
      for (let b = 0; b < many; b++) { const p = spun(q, [pose.p[b * 3] - at[0], pose.p[b * 3 + 1] - at[1], pose.p[b * 3 + 2] - at[2]]); pose.put(b, plus(p, to), times(q, pose.turned(b))) }
    }
    return pose
  }
  const make = (...ways: (Way | undefined)[]) => (t: number) => { const s = rest(); for (const way of ways) way?.(s, t); return solve(s) }
  const still: Way = (s, t) => { s.hips[1] += wave(t) * .008 - .012; s.hips[2] += wave(t, .25) * .014; s.chest[1] -= wave(t) * .014; s.head[0] += wave(t, .1) * .22 * Math.max(0, wave(t, .3)); s.cape = -.06 - wave(t) * .02 }
  const alert: Way = (s, t) => { s.hips[1] += Math.abs(wave(t)) * .018 - .02; s.hips[2] += wave(t) * .02; s.chest[1] -= wave(t * 2) * .012; s.cape = -.12 - Math.abs(wave(t)) * .05 }
  const stepped = (long: number, up: number, bent: number, planted: number, hop: number, back: number): Way => (s, t) => {
    const r = step(t, long, up, planted), l = step(t + .5, long, up, planted), swing = Math.cos(t * Math.PI * 2)
    put(s.right, [r[0], r[1], feet[0] * .72, r[2], .06]); put(s.left, [l[0], l[1], -feet[0] * .72, l[2], -.06])
    s.hips[1] += -.05 - hop * Math.cos((t - planted / 2) * Math.PI * 4); s.hips[2] += wave(t) * (.02 + heavy * .03); s.hips[3] -= .16 * swing; s.hips[4] -= bent * .5; s.hips[5] += wave(t) * (.04 + heavy * .05)
    s.chest[0] += .3 * swing; s.chest[1] -= bent * .5; s.head[1] += bent * .3; s.cape = -back - Math.cos(t * Math.PI * 4) * .1
    // Free hands swing against the legs, whatever is carried nods along.
    if (s.rh.on === 'hips') s.rh = free([s.rh.at[0] - .2 * swing, s.rh.at[1] + Math.abs(swing) * .08, s.rh.at[2]])
    if (s.lh.on === 'hips') s.lh = free([s.lh.at[0] + .2 * swing, s.lh.at[1] + Math.abs(swing) * .08, s.lh.at[2]])
    const nod = Math.cos((t - .2) * Math.PI * 4)
    s.prop[1] += nod * .02; s.off[1] += nod * .016; s.prop[4] += nod * .04; s.prop[0] -= swing * .03; s.off[0] += swing * .03; s.prop[3] += swing * .06
  }
  const walking = stepped(walk * .5, lift * .7, lean * .4, .56, bob * .8, .22), running = stepped(run * .42, lift * 1.25, lean, .36, bob * 1.3, .75)
  /** Thrown through the air. */
  const flail: Way = (s, t) => {
    s.chest[1] = .16 + wave(t) * .14; s.chest[0] = wave(t, .3) * .3; s.head[1] = -.25 + wave(t, .2) * .2
    put(s.right, [.14 + wave(t) * .24, .16 + wave(t, .25) * .1, feet[0] * 1.5, -.5, .1]); put(s.left, [.02 - wave(t, .1) * .26, .2 - wave(t, .3) * .1, -feet[0] * 1.6, -.5, -.1])
    s.rh = free([.1 + wave(t, .2) * .24, .56 + wave(t) * .16, .4]); s.lh = free([.05 - wave(t, .05) * .24, .58 + wave(t, .6) * .16, -.42]); s.rp = [-.4, -.4, .8]; s.lp = [-.4, -.4, -.8]; s.cape = -.8
    if (s.prop[1] > -50) put(s.prop, [s.rh.at[0], s.rh.at[1], s.rh.at[2], .4, .5 + wave(t) * .3, 0])
    if (s.off[1] > -50) put(s.off, [s.lh.at[0], s.lh.at[1], s.lh.at[2], -.4, .3, .6])
  }
  /** Lying there: the body itself is turned over by whoever draws it, or by `tip`. */
  const spread = (k: number): Way => s => {
    const [a, b, c] = [[.02, .26, .5], [.2, .04, -.3], [-.1, .18, .9]][k % 3]
    s.hips[1] += .01; s.chest[1] = .04; s.chest[0] = a * .3; s.head[1] = .08; s.head[0] = .3 - b
    put(s.right, [.02 + b * .3, .02, feet[0] * (1.4 + a), -.75, .5]); put(s.left, [.12, .1 + b * .5, -feet[0] * (1.2 + b), -.7, -.4])
    s.rh = free([-.04 + a * .2, .12 + b, .42]); s.lh = free([-.02, .5 + a * .4, -.36]); s.rp = [-.8, 0, .6]; s.lp = [-.8, 0, -.6]; s.cape = -.05
    if (s.prop[1] > -50) put(s.prop, [k === 1 ? .08 : -.08, s.rh.at[1], s.rh.at[2], Math.PI / 2, .75 - c * 1.1, 0])
    if (s.off[1] > -50) put(s.off, [k === 1 ? .1 : -.1, s.lh.at[1], s.lh.at[2] - .06, .1, .12, .5])
  }
  const lying = flat - hip, onBack: Six = [-.42, lying, 0, 0, Math.PI / 2, 0], onFace: Six = [.42, lying, 0, 0, -Math.PI / 2, 0]
  const between = (a: Way[], b: Way[], by: (t: number) => number, tips?: readonly Key[], more?: Way) => (t: number) => {
    const one = rest(), two = rest(), into = rest(); for (const w of a) w(one, t); for (const w of b) w(two, t)
    mixed(into, one, two, by(t), true)
    if (tips) put(into.tip, track(t, tips)); more?.(into, t)
    return solve(into)
  }
  const kneel: Way = s => { s.hips[1] -= .25; s.hips[0] -= .04; s.chest[1] = -.12; put(s.right, [-.32, .0, feet[0] * .8, -1.2, .1]); put(s.left, [.2, 0, -feet[0], 0, 0]) }
  const knees: Way = s => { s.hips[1] -= .29; s.hips[0] -= .02; put(s.right, [-.3, .01, feet[0] * .9, -1.3, .1]); put(s.left, [-.3, .01, -feet[0] * .9, -1.3, -.1]) }
  const push: Way = s => { s.hips[1] -= .2; s.chest[1] = -.8; s.head[1] = .5; put(s.right, [-.24, 0, feet[0], -.9, .2]); put(s.left, [.12, 0, -feet[0], -.2, 0]); s.rh = free([.34, -.18, .24]); s.lh = free([.34, -.18, -.24]); if (s.prop[1] > -50) put(s.prop, [.34, -.18, .24, .5, 0, 1.4]); if (s.off[1] > -50) put(s.off, [.34, -.14, -.24, -.4, .6, 0]) }
  /** Both hands are needed for a rope: the weapon hangs across the back, the shield on top of it. */
  const slung: Way = s => {
    const { carry } = B, pole = carry === 'pike' || carry === 'lance' || carry === 'staff'
    if (carry !== 'bow' && carry !== 'fists' && carry !== 'keg' && carry !== 'drum') put(s.prop, pole ? [-.2, -.12, .06, .5, 1.36, 0] : carry === 'great' ? [-.21, -.02, -.16, 1.5, .98, 0] : [-.2, .5, .17, 1.5, -1.02, 0])
    if (carry === 'shield' || carry === 'lance') put(s.off, [-.27, .2, 0, Math.PI, 0, 0]); else if (carry === 'twin') put(s.off, [-.23, .5, -.17, -1.5, -1.02, 0]); else if (bowed) put(s.off, [-.21, .2, 0, Math.PI - .2, .5, 0])
  }
  /** Two hands on the rope, one before the other. */
  const grab = (s: Stand, x: number, y: number) => { s.rh = free([x - .1, y - .02, .07]); s.lh = free([x + .07, y + .03, -.05]); s.rp = [-.5, -.7, .5]; s.lp = [-.5, -.7, -.5] }
  const { strokes } = arms, long = Math.round(20 + heavy * 8)
  const clips: Rig['clips'] = {
    idle: loop(24, make(arms.rest, still)), ready: loop(16, make(arms.ready, alert)),
    walk: loop(18, make(arms.ready, walking)), run: loop(18, make(arms.rest, running)), charge: loop(18, make(arms.charge, stepped(run * .44, lift * 1.4, lean * 1.7, .34, bob * 1.4, 1))),
    guard: once(1, make(arms.guard, s => { s.left[0] += .05; s.right[0] -= .07; s.cape = -.1 })),
    // A blow that throws him off balance: back, one foot after the other, arms up.
    reel: once(14, make(arms.ready, (s, t) => {
      const [hx, hy, pitch, chest, rx, ry, lx, ly, arm_] = track(t, [[0, [0, 0, 0, 0, 0, 0, 0, 0, 0]], [.22, [-.15, -.03, .24, .4, -.06, 0, 0, .05, 1], 'o'], [.5, [-.22, -.07, .16, .3, -.3, 0, .02, .02, .8]], [.78, [-.18, -.08, 0, -.1, -.3, 0, -.12, 0, .3]], [1, [0, 0, 0, 0, 0, 0, 0, 0, 0]]])
      add(s.hips, [hx, hy, 0, 0, pitch]); s.chest[1] += chest; s.head[1] -= pitch; s.right[0] += rx; s.right[1] += ry; s.left[0] += lx; s.left[1] += ly
      if (s.lh.on === 'hips') s.lh = free([blend(s.lh.at[0], .02, arm_), blend(s.lh.at[1], .5, arm_), blend(s.lh.at[2], -.42, arm_)]); else if (s.lh.on === 'off') { s.off[0] -= .16 * arm_; s.off[1] += .14 * arm_; s.off[2] -= .1 * arm_; s.off[3] -= .5 * arm_ }
      if (s.prop[1] > -50) { s.prop[0] -= .2 * arm_; s.prop[1] += .22 * arm_; s.prop[2] += .08 * arm_; s.prop[4] += .4 * arm_ }
    })),
    fly: loop(12, make(arms.rest, flail)), limp: once(1, make(arms.rest, spread(0))), prone: once(1, make(arms.rest, spread(1))),
    riseB: once(18, t => t < .4
      ? between([arms.rest, spread(0)], [arms.rest, kneel], u => ease(clamp(u / .4)), [[0, onBack], [.16, [-.34, lying + .05, .04, .3, 1.25, .5]], [.4, [0, 0, 0, 0, 0, 0]]])(t)
      : between([arms.rest, kneel], [arms.ready], u => ease(clamp((u - .4) / .6)))(t)),
    riseF: once(18, t => t < .5
      ? between([arms.rest, spread(1)], [arms.rest, push], u => ease(clamp(u / .5)), [[0, onFace], [.2, [.3, lying + .06, 0, 0, -1.1, 0]], [.5, [0, 0, 0, 0, 0, 0]]])(t)
      : between([arms.rest, push], [arms.ready], u => ease(clamp((u - .5) / .5)))(t)),
    // Four ways to go down for good: backwards, onto the face, turning, and onto the knees first.
    die0: once(20, between([arms.ready], [arms.rest, spread(0)], t => ease(clamp(t / .7)), [[0, [0, 0, 0, 0, 0, 0]], [.24, [-.1, -.03, 0, 0, .28, 0]], [.6, [-.42, lying + .01, 0, .1, 1.5, .05], 'i'], [.72, [-.44, lying + .05, 0, .1, 1.45, .08], 'o'], [.86, [-.45, lying, 0, .1, Math.PI / 2, .06]], [1, [-.45, lying, 0, .1, Math.PI / 2, .06]]], (s, t) => { const [k] = track(t, [[0, [0]], [.2, [1]], [.6, [0]], [1, [0]]]); s.chest[1] += .4 * k; s.head[1] += .3 * k })),
    die1: once(20, between([arms.ready], [arms.rest, spread(1)], t => ease(clamp((t - .1) / .6)), [[0, [0, 0, 0, 0, 0, 0]], [.2, [.04, -.05, 0, 0, -.12, .05]], [.62, [.4, lying + .01, 0, 0, -1.5, 0], 'i'], [.74, [.42, lying + .04, 0, 0, -1.5, 0], 'o'], [.86, [.43, lying, 0, 0, -Math.PI / 2, 0]], [1, [.43, lying, 0, 0, -Math.PI / 2, 0]]], (s, t) => { const [k] = track(t, [[0, [0]], [.2, [1]], [.55, [.3]], [1, [0]]]); s.chest[1] -= .5 * k; s.hips[1] -= .1 * k })),
    die2: once(22, between([arms.ready], [arms.rest, spread(2)], t => ease(clamp((t - .05) / .65)), [[0, [0, 0, 0, 0, 0, 0]], [.3, [-.04, -.05, .06, 1.7, .1, .2]], [.68, [-.26, lying + .02, .2, 3.3, 1.35, .5], 'i'], [.8, [-.28, lying + .04, .22, 3.5, 1.4, .4], 'o'], [.9, [-.28, lying, .22, 3.5, Math.PI / 2, .3]], [1, [-.28, lying, .22, 3.5, Math.PI / 2, .3]]])),
    die3: once(26, t => t < .42
      ? between([arms.ready], [arms.rest, knees, s => { s.chest[1] = -.3; s.head[1] = -.4; s.rh = free([.06, -.12, .3]); s.lh = free([.06, -.1, -.3]); if (s.prop[1] > -50) put(s.prop, [.06, -.12, .3, .3, -.2, 1.4]); if (s.off[1] > -50) put(s.off, [.06, -.1, -.34, -.4, .5, 0]) }], u => ease(clamp(u / .34)))(t)
      : between([arms.rest, knees, s => { s.chest[1] = -.3; s.head[1] = -.4; s.rh = free([.06, -.12, .3]); s.lh = free([.06, -.1, -.3]); if (s.prop[1] > -50) put(s.prop, [.06, -.12, .3, .3, -.2, 1.4]); if (s.off[1] > -50) put(s.off, [.06, -.1, -.34, -.4, .5, 0]) }], [arms.rest, spread(1)], u => ease(clamp((u - .46) / .36)), [[.42, [0, 0, 0, 0, 0, 0]], [.5, [.02, 0, 0, 0, -.1, .05]], [.8, [.26, lying + .01, 0, 0, -1.5, .1], 'i'], [.88, [.27, lying + .03, 0, 0, -1.5, .1], 'o'], [1, [.27, lying, 0, 0, -Math.PI / 2, .1]]])(t)),
    // No way out: down, with the arms over the head.
    cower: loop(12, make(s => { kneel(s, 0) }, (s, t) => { s.hips[1] -= .02; s.chest[1] = -.55 + wave(t * 2) * .02; s.head[1] = -.45; s.head[0] = wave(t) * .15; s.hips[2] += wave(t * 3) * .008; s.rh = free([.2, .52, .16]); s.lh = free([.2, .52, -.16]); s.rp = [.3, .2, .9]; s.lp = [.3, .2, -.9] })),
    yield: loop(16, make(s => { knees(s, 0) }, (s, t) => { s.chest[1] = -.06 + wave(t) * .03; s.head[1] = -.3 + wave(t) * .04; s.rh = free([.06, .62 + wave(t) * .02, .34]); s.lh = free([.06, .62 + wave(t, .5) * .02, -.34]); s.rp = [-.2, .1, .9]; s.lp = [-.2, .1, -.9] })),
    flee: loop(16, make(stepped(run * .42, lift * 1.5, lean * .4, .34, bob * 1.6, 1), (s, t) => { s.chest[1] += .1; s.head[1] += .05; s.head[0] = wave(t) * .5; s.rh = free([.06 + wave(t) * .12, .7 + wave(t * 2) * .06, .36 + wave(t, .2) * .08]); s.lh = free([.06 - wave(t) * .12, .7 + wave(t * 2, .5) * .06, -.36 - wave(t, .6) * .08]); s.rp = [-.4, .2, .9]; s.lp = [-.4, .2, -.9] })),
    cheer: loop(18, make(arms.rest, (s, t) => {
      const k = Math.max(0, wave(t)), up = .5 + .5 * wave(t, .05); s.hips[1] += k * .13 - .06 * (1 - k); s.chest[1] += .16; s.head[1] += .22; s.cape = -.1 - k * .3
      if (k > 0) { s.right[1] += k * .12; s.left[1] += k * .1; s.right[3] = -.4 * k; s.left[3] = -.4 * k }
      if (s.prop[1] > -50) { const b = s.prop; put(b, [.1, .52 + up * .14, .3, .1, 1.45 + wave(t) * .15, 0]); s.rh = onProp() } else s.rh = free([.1, .6 + up * .14, .3])
      if (s.lh.on !== 'off') s.lh = free([.1, .5 + (1 - up) * .16, -.34])
    })),
    // The rope goes round once over the head and flies.
    cast: once(12, make(slung, (s, t) => {
      const [x, y, z, pitch, yaw, hx, fx] = track(t, [[0, [.1, .3, .34, .02, -.2, 0, 0]], [.34, [-.3, .68, .3, .2, -.62, -.09, 0]], [.56, [.42, .56, .06, -.24, .5, .12, .22], 'i'], [.76, [.44, .3, 0, -.26, .52, .12, .22], 'o'], [1, [.3, .2, .05, -.02, .1, 0, 0]]])
      s.hips[0] += hx; s.hips[1] -= .04; s.chest[0] = yaw; s.chest[1] += pitch; s.head[0] -= yaw * .5; s.right[0] += fx; s.rh = free([x, y, z]); s.lh = free([.3, .16, -.16]); s.cape = -.2
    })),
  }
  // Giants tug at the ropes on their arms and neck, now to this side and now to that; everybody else leans back and pulls, all at once.
  if (heavy > .6) clips.strain = loop(24, make(arms.ready, (s, t) => {
    const a = wave(t), b = wave(t * 2, .15), up = Math.max(0, wave(t, .3)), down_ = Math.max(0, wave(t, .8)); s.hips[2] += a * .07; s.hips[1] -= .07 + Math.abs(b) * .02; s.hips[3] = a * .2; s.hips[5] = a * .05; s.chest[0] = a * .42; s.chest[1] = -.16 + b * .12; s.chest[2] = a * .16; s.head[0] = -a * .3; s.head[1] = .12 + b * .16; s.cape = -.2 - Math.abs(a) * .2
    put(s.right, [-.12, up * .1, feet[0] * 1.35, -up * .4, .35]); put(s.left, [.1, down_ * .1, -feet[0] * 1.35, -down_ * .4, -.35])
    s.rh = free([.06 + a * .16, .3 + b * .1, .5 - a * .08]); s.lh = free([.06 - a * .16, .34 - b * .1, -.5 - a * .08]); s.rp = [-.6, -.4, .6]; s.lp = [-.6, -.4, -.6]
    if (s.prop[1] > -50) put(s.prop, [s.rh.at[0], s.rh.at[1], s.rh.at[2], .5 + a * .3, .75 + b * .25, 0])
    if (s.off[1] > -50) put(s.off, [s.lh.at[0], s.lh.at[1], s.lh.at[2], -.5, .3, .2])
  }))
  else clips.haul = loop(20, make(slung, (s, t) => {
    // Three beats of pulling, one of taking hold again further along.
    const [k, foot] = track(t, [[0, [0, 0]], [.3, [1, 0]], [.55, [.86, 0]], [.78, [.1, 1]], [1, [0, 0]]])
    s.hips[0] -= .1 + .14 * k; s.hips[1] -= .1 + .03 * k; s.hips[4] += .12 + .16 * k; s.chest[1] += .06 + .2 * k; s.chest[0] = .22 - .1 * k; s.head[0] = -.1; s.head[1] -= .14 + .16 * k; s.cape = .02
    put(s.right, [-.2, 0, feet[0] * 1.05, -.1, .5]); put(s.left, [.3 - foot * .06, foot * .05, -feet[0] * .95, .16, -.1]); grab(s, .36 - .14 * k, .2 + .02 * k)
  }))
  for (const name of STROKES) { const way = strokes[name]; if (way) clips[name] = once(long, make(way)) }
  // One foot up, and the whole weight down on it.
  if (heavy > .6) clips.stomp = once(long, make(arms.ready, (s, t) => { const [y, pitch, foot, x] = track(t, [[0, [0, 0, 0, 0]], [C * .75, [.09, .34, .56, .2]], [C, [-.17, -.42, 0, .34], 'i'], [.66, [-.16, -.4, 0, .34]], [1, [0, 0, 0, 0]]]), k = foot / .56; s.hips[1] += y; s.hips[0] += x * .4; s.hips[2] -= k * .1; s.hips[5] -= k * .2; s.chest[1] += pitch; s.chest[2] -= k * .12; s.right[1] += foot; s.right[0] += x + .1; s.right[3] = k * .4 }))
  // Whatever a weapon has no stroke of its own for is done with the one that comes closest.
  for (const [name, like] of [['slash', 'thrust'], ['backhand', 'slash'], ['chop', 'slash'], ['thrust', 'slash'], ['bash', 'chop'], ['spin', 'slash'], ['finish', 'chop'], ['shot', 'chop'], ['punch', 'bash'], ['claw', 'slash'], ['pound', 'chop']] as const) clips[name] ??= clips[like] ?? clips.chop ?? clips.bash
  return { bones: many, upper: bits(CHEST, HEAD, ARM_R, HAND_R, ARM_L, HAND_L, PROP, OFF, CAPE, HEM, ...bowed ? [ARROW] : []), waist: [0, waist * .5, 0], walk, run, size: 1, middle: hip * 1.18, flat, arms: PROP, clips }
}
