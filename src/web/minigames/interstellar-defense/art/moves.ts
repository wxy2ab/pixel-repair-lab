// Skeletons and what they can do. Every motion is worked out here once, frame by frame: feet are planted where they touch the
// ground, hands hold on to what they carry, and a blow begins in the hips. The graphics card plays the frames afterwards.
import type { Vec } from './forge'
import { plus, Pose, spun, STILL, times, track, turn, wave, type Key, type Quat } from './pose'

/** `aim`, `hit`, `hit2`, `cast` and `load` are for the upper half and are laid over whatever the legs are doing. `fidget` is what somebody does now and then
 *  who has been standing about for a while, `load` what he does between two slow shots, `cheer` is for the winners. */
export type ClipName = 'idle' | 'walk' | 'rush' | 'brace' | 'air' | 'lie' | 'rise' | 'stun' | 'leap' | 'aim' | 'hit' | 'hit2' | 'cast' | 'load' | 'fidget' | 'cheer'
export interface Clip { frames: number; loop: boolean; at(t: number): Pose }
/** How a body rocks on its legs, springs or cushion: swings a second, how soon it calms down (1 is at once), how far it leans for every metre a second
 *  it gets faster (minus is backwards, like a car), and how far a shot throws it back. Angles in radians. */
export interface Spring { pace: number; calm: number; lean: number; kick: number }
export interface Rig {
  bones: number
  /** Which bones turn with the weapon; one bit for each. They hang on the first bone. */
  upper: number
  /** Which other bones take part in a blow even while the legs are walking, and how much of it they take. */
  strikes: number; share: number
  spring: Spring
  /** The point they turn about, above the first bone. */
  waist: Vec
  /** Metres one round of `walk` carries the body, and how large it is compared with the way it was drawn. */
  stride: number; size: number
  /** Height of its middle, and how thick it is once it lies on the ground. */
  middle: number; flat: number
  /** Lies on its back like a beetle instead of on its side. */
  shell?: true
  clips: Partial<Record<ClipName, Clip>>
}
/** A blow or a shot falls when this share of its motion is over. */
export const STRIKE = .45
const loop = (frames: number, at: (t: number) => Pose): Clip => ({ frames, loop: true, at }), once = (frames: number, at: (t: number) => Pose): Clip => ({ frames, loop: false, at }), bits = (...bones: number[]) => bones.reduce((sum, b) => sum | 1 << b, 0)
const ease = (u: number) => u * u * (3 - 2 * u), clamp = (v: number) => Math.max(0, Math.min(1, v))

/** Where a foot is while its owner walks on the spot: ahead, up, and how it is tilted. Heavy ones hold it up for a while and set it down all at once. */
function step(phase: number, long: number, lift: number, planted: number, heavy = 0): [x: number, y: number, tilt: number] {
  const p = phase - Math.floor(phase)
  if (p < planted) { const u = p / planted; return [long * (.5 - u), 0, u < .2 ? (1 - u / .2) * .3 : u > .7 ? -(u - .7) / .3 * .45 : 0] }
  const u = (p - planted) / (1 - planted)
  const light = Math.sin(Math.PI * u) * (1 - .25 * u), held = ease(clamp(u / .45)) * (1 - clamp((u - .72) / .28) ** 2)
  return [long * (-.5 + ease(u)), lift * (light + (held - light) * heavy), u < .4 ? -.45 - Math.sin(u / .4 * Math.PI) * .5 : (u - .4) / .6 * .75 - .45]
}

// ---- on two legs -----------------------------------------------------------------------------------
export const HIPS = 0, CHEST = 1, HEAD = 2, ARM_R = 3, HAND_R = 4, ARM_L = 5, HAND_L = 6, LEG_R = 7, SHIN_R = 8, FOOT_R = 9, LEG_L = 10, SHIN_L = 11, FOOT_L = 12, PROP = 13, OFF = 14, PACK = 15
/** Right and left bones of a pair by side 0 and 1. */
export const ARM = [ARM_R, ARM_L] as const, HAND = [HAND_R, HAND_L] as const, LEG = [LEG_R, LEG_L] as const, SHIN = [SHIN_R, SHIN_L] as const, FOOT = [FOOT_R, FOOT_L] as const
export type Carry = 'rifle' | 'long' | 'launcher' | 'shield' | 'spear' | 'hammer' | 'dual' | 'blade' | 'bow' | 'throw' | 'discus' | 'staff' | 'lamp' | 'palms' | 'flames' | 'fists' | 'guns' | 'claw' | 'hook' | 'needle'
export interface Biped {
  carry: Carry
  size?: number
  hip?: number; wide?: number; thigh?: number; shin?: number; ankle?: number
  /** From the hips to the belly, from there to a shoulder and to the neck. */
  waist?: number; shoulder?: Vec; neck?: Vec; arm?: number; fore?: number
  /** -1 for knees that bend backwards. */
  knee?: 1 | -1
  /** How far apart the feet stand, and how far one is ahead. */
  feet?: readonly [wide: number, ahead: number]
  stride?: number; lift?: number; bob?: number; lean?: number
  /** Where the second hand holds on to the weapon. */
  grip?: Vec
  flat?: number
  /** From 0 to 1: how much weight there is in every step. Giants and stones have it by themselves. */
  heavy?: number
}
type Six = [x: number, y: number, z: number, yaw: number, pitch: number, roll: number]
type Foot = [x: number, y: number, z: number, tilt: number, yaw: number]
interface Hold { on: 'prop' | 'off' | 'hips'; at: Vec }
/** One posture. Weapons and free hands are measured from the hips, whichever way the chest is turned. */
interface Stand { hips: Six; chest: [yaw: number, pitch: number, roll: number]; head: [yaw: number, pitch: number, roll: number]; right: Foot; left: Foot; prop: Six; off: Six; rh: Hold; lh: Hold; rp: Vec; lp: Vec; pack: number }
type Way = (s: Stand, t: number) => void
interface Style { ready: Way; aim: Way; hit: Way; hit2?: Way; cast?: Way; /** Frames of a shot that only kicks; everything else is a whole motion. */ kick?: true; brace?: Way; load?: Way }

const vec = ([x, y, z]: readonly number[]): Vec => [x, y, z]
const put = (into: number[], values: readonly number[]) => { values.forEach((v, k) => { into[k] = v }) }
const onProp = (at: Vec = [0, 0, 0]): Hold => ({ on: 'prop', at }), onOff = (at: Vec = [0, 0, 0]): Hold => ({ on: 'off', at }), free = (at: Vec): Hold => ({ on: 'hips', at })
/** Lays a row of keys over the hips (x, y), the chest (yaw, pitch) and the weapon. */
const swing = (hips: readonly Key[], chest: readonly Key[], prop: readonly Key[] | null, off?: readonly Key[]): Way => (s, t) => {
  const [hx, hy] = track(t, hips), [yaw, pitch, roll = 0] = track(t, chest)
  s.hips[0] += hx; s.hips[1] += hy; put(s.chest, [yaw, pitch, roll])
  if (prop) put(s.prop, track(t, prop))
  if (off) put(s.off, track(t, off))
}
/** Where a hand is that holds on to something, seen from the hips. */
const handAt = (s: Stand, { on, at }: Hold): Vec => { if (on === 'hips') return at; const [x, y, z, yaw, pitch, roll] = on === 'prop' ? s.prop : s.off; return plus([x, y, z], spun(turn(yaw, pitch, roll), at)) }
/** Takes a hand from wherever it is on a way of its own, and back again. */
const roam = (s: Stand, hold: Hold, t: number, ways: readonly Key[]): Hold => { const home = handAt(s, hold); return free(vec(track(t, [[0, home], ...ways, [1, home]]))) }
/** What a shot does to whoever fires it: strongest at once, gone at the end. */
const kicked = (back: number, up: number): Way => (s, t) => { const k = (1 - t) ** 2.4; s.prop[0] -= back * k; s.prop[4] += up * k; s.chest[1] += up * .5 * k; s.hips[0] -= back * .25 * k }

function styleOf({ carry, grip = [.34, .03, 0] }: Biped): Style {
  switch (carry) {
    case 'rifle': case 'long': {
      const far = carry === 'long'
      const ready: Way = (s, t) => { put(s.prop, [.2, .2 + wave(t) * .008, .13, -.5, -.42, 0]); s.lh = onProp(grip); s.chest[0] = .16 }
      const aim: Way = s => { put(s.prop, [.17, far ? .52 : .48, .07, 0, 0, 0]); s.lh = onProp(grip); put(s.chest, [.45, -.05, 0]); s.head[2] = .16; s.head[0] = -.02 }
      const kneel: Way = s => { s.hips[1] -= .36; put(s.right, [-.42, 0, .16, -.7, .1]); put(s.left, [.3, 0, -.14, 0, 0]) }
      // A long rifle wants its bolt pulled after every shot.
      const load: Way = (s, t) => { aim(s, t); const [low, roll, nose] = track(t, [[0, [0, 0, 0]], [.2, [-.05, .3, .1]], [.74, [-.05, .34, .08]], [1, [0, 0, 0]]]); s.prop[1] += low; s.prop[5] += roll; s.prop[4] += nose; s.head[1] -= nose * 1.6; s.rh = onProp(vec(track(t, [[0, [0, 0, 0]], [.2, [.06, .1, .07]], [.4, [-.13, .11, .09], 'i'], [.52, [-.13, .11, .09]], [.7, [.06, .1, .07], 'i'], [.86, [0, 0, 0]], [1, [0, 0, 0]]]))) }
      return { ready, aim, kick: true, brace: far ? kneel : undefined, ...far ? { load } : {}, hit: (s, t) => { aim(s, t); kicked(far ? .17 : .06, far ? .2 : .05)(s, t) },
        cast: (s, t) => { aim(s, t); put(s.prop, track(t, [[0, [.2, .36, .1, -.1, .1, 0]], [.4, [.2, .3, .12, 0, .62, 0]], [STRIKE, [.06, .3, .12, 0, .8, 0], 'o'], [1, [.17, .48, .07, 0, 0, 0]]])) } }
    }
    case 'launcher': {
      const ready: Way = (s, t) => { put(s.prop, [.14, .44 + wave(t) * .008, .23, -.12, .3, 0]); s.lh = onProp(grip) }, aim: Way = s => { put(s.prop, [.15, .5, .22, 0, .04, 0]); s.lh = onProp(grip); put(s.chest, [.2, -.04, 0]); s.head[2] = .1 }
      // The tube goes up, the free hand fetches the next one from the belt and pushes it in from the front.
      const load: Way = (s, t) => { aim(s, t); const [nose, yaw] = track(t, [[0, [0, 0]], [.22, [.5, .1]], [.8, [.46, .1]], [1, [0, 0]]]); s.prop[4] += nose; s.chest[0] += yaw; s.lh = roam(s, s.lh, t, [[.24, [-.08, .04, -.32]], [.36, [-.12, .02, -.3]], [.56, [.5, .82, .04]], [.72, [.36, .72, .06], 'i'], [.86, [.38, .5, .1]]]) }
      return { ready, aim, kick: true, load, hit: (s, t) => { aim(s, t); kicked(.15, .16)(s, t) } }
    }
    case 'shield': case 'spear': {
      const stab = carry === 'spear'
      const ready: Way = (s, t) => { put(s.off, [.36, .2 + wave(t) * .008, -.14, 0, 0, 0]); s.lh = onOff([-.06, 0, 0]); put(s.prop, stab ? [.06, .1, .36, 0, .5, 0] : [.12, .0, .37, .1, -.7, 0]); s.chest[0] = .12; s.hips[1] -= .04 }
      const aim: Way = (s, t) => { ready(s, t); put(s.off, [.42, .3, -.05, 0, .04, 0]); if (stab) put(s.prop, [-.08, .34, .36, 0, 0, 0]); s.chest[1] = -.12; s.hips[1] -= .06 }
      return { ready, aim, brace: s => { s.hips[1] -= .13; put(s.left, [.32, 0, -.2, 0, 0]); put(s.right, [-.34, 0, .24, 0, .35]) },
        hit: stab ? (s, t) => { aim(s, t); swing([[0, [0, 0]], [.28, [-.08, -.03]], [STRIKE, [.18, -.1], 'i'], [.62, [.16, -.1]], [1, [0, 0]]], [[0, [.12, -.1]], [.28, [.55, .02]], [STRIKE, [-.42, -.3], 'i'], [.62, [-.38, -.26]], [1, [.12, -.1]]], [[0, [-.08, .34, .36, 0, 0, 0]], [.28, [-.36, .38, .36, .04, .06, 0]], [STRIKE, [.62, .38, .16, -.03, -.06, 0], 'i'], [.6, [.58, .38, .16, 0, -.06, 0]], [1, [-.08, .34, .36, 0, 0, 0]]])(s, t) }
          : (s, t) => { aim(s, t); swing([[0, [0, 0]], [.28, [-.12, -.06]], [STRIKE, [.26, -.12], 'i'], [.65, [.22, -.12]], [1, [0, 0]]], [[0, [.12, -.12]], [.28, [-.3, .05]], [STRIKE, [.35, -.38], 'i'], [.65, [.3, -.34]], [1, [.12, -.12]]], null, [[0, [.42, .3, -.05, 0, .04, 0]], [.28, [.24, .26, -.12, .1, .12, 0]], [STRIKE, [.74, .36, -.02, 0, -.08, 0], 'i'], [.65, [.7, .36, -.02, 0, -.04, 0]], [1, [.42, .3, -.05, 0, .04, 0]]])(s, t) } }
    }
    case 'hammer': {
      const rest: Six = [.14, .3, .22, -.12, 2.2, 0], ready: Way = (s, t) => { put(s.prop, rest); s.prop[4] += wave(t) * .02; s.lh = onProp(grip); s.chest[0] = .1 }
      return { ready, aim: ready, hit: (s, t) => { ready(s, t); swing([[0, [0, 0]], [.3, [-.1, .03]], [STRIKE, [.24, -.2], 'i'], [.64, [.2, -.2]], [1, [0, 0]]], [[0, [.1, 0]], [.3, [.35, .34]], [STRIKE, [-.1, -.72], 'i'], [.64, [-.1, -.66]], [1, [.1, 0]]], [[0, rest], [.3, [-.02, .84, .14, 0, 2.55, 0]], [STRIKE, [.52, .1, .02, 0, -.62, 0], 'i'], [.64, [.52, .06, .02, 0, -.66, 0]], [1, rest]])(s, t) },
        hit2: (s, t) => { ready(s, t); swing([[0, [0, 0]], [.3, [-.06, -.06]], [STRIKE, [.16, -.12], 'i'], [.64, [.12, -.1]], [1, [0, 0]]], [[0, [.1, 0]], [.3, [.95, .05]], [STRIKE, [-.85, -.2], 'i'], [.64, [-1, -.18]], [1, [.1, 0]]], [[0, rest], [.3, [-.12, .3, .42, 1.9, .1, 0]], [STRIKE, [.5, .22, .02, -.1, -.1, 0], 'i'], [.64, [.3, .24, -.3, -1.7, .05, 0]], [1, rest]])(s, t) } }
    }
    case 'dual': case 'blade': {
      const two = carry === 'dual', r: Six = [.24, .02, .36, .25, -.35, 0], l: Six = [.24, .02, -.36, -.25, -.35, 0]
      const ready: Way = (s, t) => { put(s.prop, r); s.prop[4] += wave(t) * .04; if (two) { put(s.off, l); s.off[4] += wave(t, .3) * .04; s.lh = onOff() } else s.lh = free([.2, .08, -.32]) }
      const cut = (hand: 1 | -1): Way => (s, t) => {
        ready(s, t)
        const main: Key[] = [[0, hand > 0 ? r : l], [.26, [-.12, .66, .42 * hand, 1.35 * hand, .75, 0]], [STRIKE, [.56, .3, -.1 * hand, -.5 * hand, -.18, .3 * hand], 'i'], [.62, [.3, .14, -.4 * hand, -1.75 * hand, -.35, .3 * hand], 'o'], [1, hand > 0 ? r : l]]
        const own = track(t, main)
        if (hand > 0) put(s.prop, own)
        else if (two) put(s.off, own)
        else put(s.prop, track(t, [[0, r], [.26, [.05, .4, -.38, -1.7, .2, 0]], [STRIKE, [.55, .34, .1, .3, 0, 0], 'i'], [.62, [.2, .42, .5, 1.6, .15, 0], 'o'], [1, r]]))
        const [hx, hy, yaw, pitch] = track(t, [[0, [0, 0, 0, 0]], [.26, [-.06, -.03, .75 * hand, .08]], [STRIKE, [.2, -.1, -.45 * hand, -.25], 'i'], [.62, [.18, -.1, -.8 * hand, -.2], 'o'], [1, [0, 0, 0, 0]]])
        s.hips[0] += hx; s.hips[1] += hy; s.chest[0] = yaw; s.chest[1] = pitch
      }
      return { ready, aim: ready, hit: cut(1), hit2: cut(-1) }
    }
    case 'bow': {
      // The left hand holds the bow, the right one the string.
      const ready: Way = (s, t) => { put(s.off, [.32, .16 + wave(t) * .008, -.2, .3, -.5, .5]); s.lh = onOff(); put(s.prop, [.1, .02, .32, 0, -.6, 0]); s.rh = free([.16, .02, .3]); s.chest[0] = .15 }
      const aim: Way = s => { put(s.off, [.6, .52, -.05, 0, 0, 0]); s.lh = onOff(); put(s.prop, [.36, .52, 0, 0, 0, 0]); s.rh = onProp(); put(s.chest, [.95, 0, 0]); s.rp = [-.8, .1, .6] }
      return { ready, aim, hit: (s, t) => { aim(s, t); s.prop[0] = track(t, [[0, [.36]], [.4, [-.04]], [STRIKE, [-.04]], [STRIKE + .04, [.12], 'l'], [1, [.36]]])[0]; if (t > STRIKE) { s.off[4] = Math.sin((t - STRIKE) * 26) * .06 * (1 - t); s.rh = free(vec(track(t, [[STRIKE, [-.04, .52, 0]], [.56, [-.24, .6, .14]], [.7, [-.2, .84, .14]], [.86, [.12, .66, .1]], [1, [.36, .52, 0]]]))) } s.chest[0] = track(t, [[0, [.95]], [.4, [1.15]], [.5, [1.05]], [1, [.95]]])[0] } }
    }
    case 'throw': {
      const ready: Way = (s, t) => { const up = Math.max(0, wave(t)) * .16; put(s.prop, [.28, .12 + up, .3, 0, 0, 0]); s.rh = free([.26, .08, .3]); s.lh = free([.12, .0, -.36]) }
      const lob: Way = (s, t) => { const [x, y, z, yaw, pitch, lx, ly] = track(t, [[0, [.2, .14, .34, .2, 0, .3, .2]], [.28, [-.36, .74, .4, .95, .22, .5, .5]], [STRIKE, [.46, .84, .16, -.35, -.18, .1, .2], 'i'], [.62, [.4, .1, -.12, -.75, -.42, -.05, .05], 'o'], [1, [.2, .14, .34, .2, 0, .3, .2]]]); s.rh = free([x, y, z]); put(s.prop, t > STRIKE && t < .9 ? [0, -60, 0, 0, 0, 0] : [x + .04, y + .09, z, 0, 0, 0]); s.lh = free([lx, ly, -.36]); s.chest[0] = yaw; s.chest[1] = pitch; s.rp = [-.5, .1, .8] }
      return { ready, aim: ready, hit: lob }
    }
    case 'discus': {
      const ready: Way = (s, t) => { put(s.prop, [.14, .1 + wave(t) * .01, .42, 0, 0, .35]); s.lh = free([.2, .14, -.3]) }
      return { ready, aim: ready, hit: (s, t) => { const [x, y, z, yaw, roll] = track(t, [[0, [.14, .1, .42, 0, .35]], [.28, [-.46, .3, .44, 1.25, .1]], [STRIKE, [.5, .44, .16, -.4, 0], 'i'], [.64, [.24, .5, -.4, -1.1, -.2], 'o'], [1, [.14, .1, .42, 0, .35]]]); s.rh = free([x, y, z]); put(s.prop, t > STRIKE && t < .9 ? [0, -60, 0, 0, 0, 0] : [x + .1, y, z, 0, 0, roll]); s.chest[0] = yaw; s.lh = free([.3 + yaw * .2, .3, -.44]); s.hips[1] -= .08 * Math.sin(Math.min(1, t * 2) * Math.PI) } }
    }
    case 'staff': case 'lamp': {
      const high = carry === 'lamp', rest: Six = [.3, high ? .3 : .14, .32, 0, Math.PI / 2 - .08, 0]
      const ready: Way = (s, t) => { put(s.prop, rest); s.prop[4] += wave(t) * .02; s.lh = free([.14, .02, -.34]) }
      return { ready, aim: ready, hit: (s, t) => { ready(s, t); const [y, p, lx, ly, pitch] = track(t, [[0, [rest[1], rest[4], .14, .02, 0]], [.28, [rest[1] + .3, rest[4] + .2, .05, .3, .16]], [STRIKE, [rest[1] - .08, rest[4] - .3, .58, .5, -.22], 'i'], [.66, [rest[1] - .06, rest[4] - .26, .56, .5, -.2]], [1, [rest[1], rest[4], .14, .02, 0]]]); s.prop[1] = y; s.prop[4] = p; s.lh = free([lx, ly, -.2]); s.chest[1] = pitch; s.chest[0] = pitch * -1.2 },
        cast: (s, t) => { ready(s, t); const [y, pitch, ly, hy] = track(t, [[0, [rest[1], 0, .02, 0]], [.3, [rest[1] + .52, .26, .8, .04]], [STRIKE, [rest[1] - .16, -.4, .2, -.18], 'i'], [.7, [rest[1] - .16, -.36, .3, -.16]], [1, [rest[1], 0, .02, 0]]]); s.prop[1] = y; s.chest[1] = pitch; s.lh = free([.3, ly, -.34]); s.hips[1] += hy } }
    }
    case 'palms': case 'needle': {
      const one = carry === 'needle'
      const ready: Way = (s, t) => { const b = wave(t) * .012; s.rh = free([.3, .2 + b, one ? .22 : .07]); s.lh = free([.3, .2 + b, one ? -.26 : -.07]); put(s.prop, [.36, .3 + b * 2, 0, 0, 0, 0]) }
      const push: Way = (s, t) => { const [x, y, z, yaw, pitch, hx, hy] = track(t, [[0, [.3, .2, .08, 0, 0, 0, 0]], [.28, [.06, .32, .26, one ? .6 : 0, .14, -.1, -.06]], [STRIKE, [.66, .44, .09, one ? -.5 : 0, -.24, .16, -.12], 'i'], [.68, [.64, .44, .1, one ? -.45 : 0, -.2, .14, -.12]], [1, [.3, .2, .08, 0, 0, 0, 0]]]); s.rh = free([x, y, z]); s.lh = one ? free([.24, .16, -.32]) : free([x, y, -z]); put(s.prop, [x + .1, y + .03, one ? z : 0, 0, 0, 0]); s.chest[0] = yaw; s.chest[1] = pitch; s.hips[0] += hx; s.hips[1] += hy }
      return { ready, aim: ready, hit: push, cast: push }
    }
    case 'flames': {
      const ready: Way = (s, t) => { s.rh = free([.26, .12 + wave(t) * .02, .36]); s.lh = free([.26, .12 + wave(t, .4) * .02, -.36]) }
      const aim: Way = (s, t) => { s.rh = free([.56, .42 + wave(t) * .03, .26]); s.lh = free([.56, .42 + wave(t, .5) * .03, -.26]); s.chest[1] = -.1 }
      return { ready, aim, hit: (s, t) => { aim(s, t); const k = Math.sin(Math.PI * t); s.rh = free([.56 + .06 * k, .42 + .06 * k, .26 + .14 * k]); s.lh = free([.56 + .06 * k, .42 + .06 * k, -.26 - .14 * k]); s.chest[1] = -.1 - .08 * k } }
    }
    case 'fists': {
      const ready: Way = (s, t) => { s.rh = free([.18, -.02 + wave(t) * .01, .46]); s.lh = free([.18, -.02 + wave(t, .1) * .01, -.46]) }
      return { ready, aim: ready, hit: (s, t) => { const [x, y, z, pitch, hx, hy] = track(t, [[0, [.18, -.02, .46, 0, 0, 0]], [.3, [-.02, 1.02, .3, .36, -.08, .04]], [STRIKE, [.66, -.12, .16, -.7, .2, -.2], 'i'], [.66, [.64, -.14, .17, -.66, .18, -.2]], [1, [.18, -.02, .46, 0, 0, 0]]]); s.rh = free([x, y, z]); s.lh = free([x, y, -z]); s.chest[1] = pitch; s.hips[0] += hx; s.hips[1] += hy; s.rp = [-.3, .2, .9]; s.lp = [-.3, .2, -.9] },
        hit2: (s, t) => { const [x, y, z, yaw, hx, hy] = track(t, [[0, [.18, -.02, .46, 0, 0, 0]], [.3, [-.3, .4, .6, .85, -.06, -.04]], [STRIKE, [.7, .24, .02, -.6, .16, -.1], 'i'], [.66, [.6, .2, -.14, -.8, .14, -.1]], [1, [.18, -.02, .46, 0, 0, 0]]]); s.rh = free([x, y, z]); s.lh = free([.1 + yaw * .2, .2, -.5]); s.chest[0] = yaw; s.hips[0] += hx; s.hips[1] += hy },
        cast: (s, t) => { const [rx, ry, yaw, pitch] = track(t, [[0, [.18, -.02, 0, 0]], [.3, [-.3, 1.0, .5, .3]], [STRIKE, [.55, .9, -.4, -.3], 'i'], [.66, [.6, .2, -.6, -.4], 'o'], [1, [.18, -.02, 0, 0]]]); s.rh = free([rx, ry, .4]); s.lh = free([.3, .1, -.5]); s.chest[0] = yaw; s.chest[1] = pitch } }
    }
    case 'guns': {
      const ready: Way = (s, t) => { put(s.prop, [.3, .12 + wave(t) * .008, .54, 0, -.2, 0]); put(s.off, [.3, .12 + wave(t, .2) * .008, -.54, 0, -.2, 0]); s.rh = onProp(); s.lh = onOff() }
      const aim: Way = s => { put(s.prop, [.42, .24, .52, 0, 0, 0]); put(s.off, [.42, .24, -.52, 0, 0, 0]); s.rh = onProp(); s.lh = onOff() }
      return { ready, aim, kick: true, hit: (s, t) => { aim(s, t); const k = (1 - t) ** 2; s.prop[0] -= .06 * k; s.off[0] -= .05 * k; s.chest[1] = .03 * k; s.prop[5] = t * 2.1; s.off[5] = -t * 2.1 } }
    }
    case 'claw': {
      const r: Six = [.34, .06, .52, 0, -.3, 0], ready: Way = (s, t) => { put(s.prop, r); s.prop[1] += wave(t) * .012; put(s.off, [.3, .16, -.46, 0, -.1, 0]); s.lh = onOff() }
      return { ready, aim: (s, t) => { ready(s, t); put(s.off, [.44, .28, -.44, 0, 0, 0]) }, hit: (s, t) => { ready(s, t); swing([[0, [0, 0]], [.3, [-.08, .02]], [STRIKE, [.2, -.12], 'i'], [.65, [.16, -.12]], [1, [0, 0]]], [[0, [0, 0]], [.3, [.8, .1]], [STRIKE, [-.4, -.25], 'i'], [.65, [-.65, -.2], 'o'], [1, [0, 0]]], [[0, r], [.3, [-.1, .5, .8, 1.1, .2, 0]], [STRIKE, [.8, .06, .1, -.2, -.35, 0], 'i'], [.65, [.6, .1, -.24, -.9, -.2, 0], 'o'], [1, r]])(s, t) },
        cast: (s, t) => { ready(s, t); swing([[0, [0, 0]], [.3, [.1, -.16]], [STRIKE, [0, .02]], [.7, [-.04, .05]], [1, [0, 0]]], [[0, [0, 0]], [.3, [0, -.5]], [STRIKE, [.1, .2]], [.7, [-.3, .3]], [1, [0, 0]]], [[0, r], [.25, [.8, -.2, .3, -.2, -.6, 0]], [STRIKE, [.6, .7, .36, 0, .9, 0]], [.7, [.7, .9, .1, -.3, .5, 0], 'i'], [1, r]])(s, t) } }
    }
    case 'hook': {
      const r: Six = [.3, .16, .34, 0, -.25, 0], ready: Way = (s, t) => { put(s.prop, r); s.prop[1] += wave(t) * .01; put(s.off, [.26, .06, -.36, 0, -.4, 0]); s.lh = onOff() }
      return { ready, aim: (s, t) => { ready(s, t); put(s.prop, [.44, .42, .24, 0, 0, 0]) }, hit: (s, t) => { ready(s, t); const own = track(t, [[0, [.26, .06, -.36, 0, -.4]], [.28, [-.1, .6, -.44, -1.2, .6]], [STRIKE, [.62, .26, .06, .5, -.2], 'i'], [.64, [.4, .1, .3, 1.5, -.3], 'o'], [1, [.26, .06, -.36, 0, -.4]]]), [yaw, hx] = track(t, [[0, [0, 0]], [.28, [-.7, -.05]], [STRIKE, [.45, .18], 'i'], [.64, [.7, .16], 'o'], [1, [0, 0]]]); put(s.off, own); s.chest[0] = yaw; s.hips[0] += hx },
        cast: (s, t) => { ready(s, t); swing([[0, [0, 0]], [.2, [-.05, -.05]], [.3, [.16, -.08], 'i'], [.7, [-.1, -.12]], [1, [0, 0]]], [[0, [.3, 0]], [.2, [.7, .1]], [.3, [-.25, -.2], 'i'], [.7, [.5, .25]], [1, [0, 0]]], [[0, r], [.2, [.1, .44, .3, 0, 0, 0]], [.3, [.7, .46, .14, 0, 0, 0], 'i'], [.42, [.68, .46, .14, 0, .02, 0]], [.7, [.12, .4, .4, .2, .1, 0]], [1, r]])(s, t) } }
    }
  }
}

export function biped(build: Biped): Rig {
  const { size = 1, hip = .98, wide = .13, thigh = .48, shin = .46, ankle = .09, waist = .14, shoulder = [-.01, .4, .24], neck = [.02, .5, 0], arm = .3, fore = .37, knee = 1, feet = [.17, .1], stride = 2.3, lift = .24, bob = .035, lean = .16, flat = .26, heavy = size > 2 ? 1 : size > 1.2 ? .7 : 0 } = build
  const style = styleOf(build), giant = size > 2, rest = (): Stand => ({ hips: [0, 0, 0, 0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], right: [-feet[1], 0, feet[0], 0, .16], left: [feet[1], 0, -feet[0], 0, -.12], prop: [0, -60, 0, 0, 0, 0], off: [0, -60, 0, 0, 0, 0], rh: onProp(), lh: free([.08, -.06, -.32]), rp: [-.45, -.8, .5], lp: [-.45, -.8, -.5], pack: 0 })
  const solve = (s: Stand): Pose => {
    const pose = new Pose(16), hips: Vec = [s.hips[0], hip + s.hips[1], s.hips[2]], around = turn(s.hips[3], s.hips[4], s.hips[5])
    pose.put(HIPS, hips, around)
    pose.hang(CHEST, HIPS, [0, waist, 0], turn(s.chest[0], s.chest[1], s.chest[2]))
    pose.put(HEAD, pose.spot(CHEST, neck), turn(s.head[0], s.head[1], s.head[2]))
    pose.hang(PACK, CHEST, [-.14, .26, 0], turn(0, s.pack, 0))
    for (const [side, foot] of [[0, s.right], [1, s.left]] as const) {
      const z = side ? -1 : 1, tilt = turn(foot[4], foot[3]), heel: Vec = plus([foot[0], foot[1], foot[2]], spun(tilt, [0, ankle, 0]))
      const end = pose.limb(LEG[side], SHIN[side], pose.spot(HIPS, [0, -.02, wide * z]), heel, spun(around, [knee, .1, .14 * z]), thigh, shin)
      pose.put(FOOT[side], end, tilt)
    }
    const place = (six: Six): [Vec, Quat] => [plus(hips, [six[0], six[1], six[2]]), turn(six[3], six[4], six[5])]
    const held: [Vec, Quat][] = [place(s.prop), place(s.off)]
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1, { on, at } = side ? s.lh : s.rh, own = on === 'hips' ? plus(hips, at) : (([p, q]) => plus(p, spun(q, at)))(held[on === 'prop' ? 0 : 1])
      const end = pose.limb(ARM[side], HAND[side], pose.spot(CHEST, [shoulder[0], shoulder[1], shoulder[2] * z]), own, spun(pose.turned(CHEST), side ? s.lp : s.rp), arm, fore)
      // Whoever cannot reach his weapon has it come to his hand instead.
      if (on !== 'hips' && side === (on === 'prop' ? 0 : 1)) { const k = on === 'prop' ? 0 : 1, [p, q] = held[k]; held[k] = [plus(p, [end[0] - own[0], end[1] - own[1], end[2] - own[2]]), q] }
    }
    pose.put(PROP, ...held[0]); pose.put(OFF, ...held[1])
    return pose
  }
  const make = (...ways: (Way | undefined)[]) => (t: number) => { const s = rest(); for (const way of ways) way?.(s, t); return solve(s) }
  const breath: Way = (s, t) => { s.hips[1] += wave(t) * .008 - .012; s.hips[2] += wave(t, .25) * .012; s.chest[1] -= wave(t) * .012; s.head[0] += wave(t, .1) * .12; s.pack = wave(t) * .02 }
  /** Light feet run: both are off the ground for a moment. Whoever is heavy always has one foot down, drops onto it, and carries his weight from one side to the other. */
  const walk = (long: number, high: number, bent: number, planted: number): Way => (s, t) => {
    const r = step(t, long, high, planted, heavy), l = step(t + .5, long, high, planted, heavy), swing = Math.cos(t * Math.PI * 2), over = Math.cos((t - planted / 2) * Math.PI * 2), v = (t * 2 + .16) % 1
    const fall = v < .32 ? Math.cos(Math.PI * v / .32) : -Math.cos(Math.PI * (v - .32) / .68), jar = Math.exp(-((v - .34 + 1) % 1) * 9) * heavy
    put(s.right, [r[0], r[1], feet[0] * .8, r[2], .04]); put(s.left, [l[0], l[1], -feet[0] * .8, l[2], -.04])
    s.hips[1] += -.045 - bob * Math.cos((t - planted / 2) * Math.PI * 4) * (1 - heavy) + (fall - .7) * (bob + .022) * heavy; s.hips[2] += wave(t) * .018 * (1 - heavy) + over * wide * .3 * heavy; s.hips[3] = -(.13 + .05 * heavy) * swing; s.hips[4] = -bent * .5; s.hips[5] = wave(t) * .035 * (1 - heavy) + over * .07 * heavy
    s.chest[0] += (.24 + .08 * heavy) * swing; s.chest[1] -= bent * .5 + jar * .06; s.chest[2] -= over * .045 * heavy; s.head[0] += .02 * swing - .1 * swing * heavy; s.head[1] -= jar * .1; s.pack = Math.cos(t * Math.PI * 4) * .05 * (1 - heavy) + jar * .07
    // Free hands swing against the legs, whatever is carried nods along.
    if (s.rh.on === 'hips') s.rh = free([s.rh.at[0] - .22 * swing, s.rh.at[1] + Math.abs(swing) * .05, s.rh.at[2]])
    if (s.lh.on === 'hips') s.lh = free([s.lh.at[0] + .22 * swing, s.lh.at[1] + Math.abs(swing) * .05, s.lh.at[2]])
    const nod = Math.cos((t - .2) * Math.PI * 4)
    s.prop[1] += nod * .018 - jar * .05; s.off[1] += nod * .014 - jar * .05; s.prop[4] += nod * .025; s.prop[3] += swing * .05
  }
  const flail: Way = (s, t) => {
    s.hips[1] -= .02; s.chest[1] = .14 + wave(t) * .12; s.chest[0] = wave(t, .3) * .25; s.head[1] = -.25 + wave(t, .2) * .15
    put(s.right, [.16 + wave(t) * .3, .2 + wave(t, .25) * .12, feet[0] * 1.5, -.5, .1]); put(s.left, [.02 - wave(t, .1) * .32, .26 - wave(t, .3) * .12, -feet[0] * 1.6, -.5, -.1])
    s.rh = free([.1 + wave(t, .2) * .3, .66 + wave(t) * .22, .5]); s.lh = free([.05 - wave(t, .05) * .3, .7 + wave(t, .6) * .2, -.52]); s.rp = [-.4, -.4, .8]; s.lp = [-.4, -.4, -.8]
    if (s.prop[1] > -50) put(s.prop, [s.rh.at[0], s.rh.at[1], s.rh.at[2], .4, .5 + wave(t) * .3, 0])
    if (s.off[1] > -50) put(s.off, [s.lh.at[0], s.lh.at[1], s.lh.at[2], -.4, .3, 0])
  }
  /** Shifts his weight, looks one way and then the other; a hand goes up to the visor, or he has a look at what he carries. */
  const fidget: Way = (s, t) => {
    const [z, roll, yaw, pitch, round] = track(t, [[0, [0, 0, 0, 0, 0]], [.16, [.045, .05, .1, 0, .04]], [.3, [.05, .055, .8, .04, .16]], [.46, [.05, .055, .72, -.08, .14]], [.62, [-.03, -.03, -.65, .05, -.14]], [.82, [-.035, -.035, -.6, -.04, -.12]], [1, [0, 0, 0, 0, 0]]])
    s.hips[2] += z * (1 + heavy); s.hips[5] += roll; s.hips[1] -= Math.abs(z) * .3; s.chest[2] -= roll * .8; s.chest[0] += round; s.head[0] += yaw; s.head[1] += pitch
    const both = s.lh.on === 'off', k = Math.sin(Math.PI * clamp((t - .28) / .5))
    if (both) { s.off[1] -= .08 * k; s.off[4] -= .22 * k; s.prop[5] += Math.sin(clamp((t - .4) / .45) * Math.PI * 2) * .4; s.prop[1] += .07 * k }
    else s.lh = roam(s, s.lh, t, [[.3, [.22, waist + neck[1] - .16, -.3]], [.42, [neck[0] + .17, waist + neck[1] + .12, -.1]], [.56, [neck[0] + .17, waist + neck[1] + .13, -.09]], [.72, [.2, .2, -.36]]])
  }
  /** Everything he carries goes up, and the light ones jump. */
  const cheer: Way = (s, t) => {
    const [y, foot] = track(t, [[0, [-.02, 0]], [.16, [-.13, 0]], [.28, [.06, .02], 'o'], [.42, [.17, .15]], [.56, [.02, 0], 'i'], [.66, [-.1, 0], 'o'], [1, [-.02, 0]]]), jump = 1 - heavy, pump = Math.sin(Math.PI * clamp((t - .14) / .5)), high = waist + shoulder[1] + (arm + fore) * .62, up = high + pump * .16, other = high - .1 + Math.sin(Math.PI * clamp((t - .22) / .56)) * .2
    s.hips[1] += y * (jump + heavy * .3); s.right[1] = s.left[1] = foot * jump; s.right[3] = s.left[3] = -foot * 2.4 * jump; s.chest[1] = .1 + pump * .06; s.head[1] = .2; s.chest[0] = wave(t) * .1
    const wideR = shoulder[2] + .08, wideL = -wideR
    // A shield stays where it is, a second weapon goes up like the first.
    if (build.carry === 'shield' || build.carry === 'spear') s.off[1] += pump * .07; else if (s.lh.on === 'off') put(s.off, [.16, other, wideL, 0, build.carry === 'bow' ? .3 : 1.05, 0]); else s.lh = free([.08, other, wideL])
    if (s.rh.on === 'prop') put(s.prop, [.12, up, wideR, 0, 1.2, 0]); else { s.rh = free([.1, up, wideR]); if (s.prop[1] > -50) put(s.prop, [.14, up + .1, build.carry === 'palms' || build.carry === 'needle' ? 0 : wideR, 0, build.carry === 'bow' ? 1.2 : 0, 0]) }
    s.rp = [-.6, .1, .8]; s.lp = [-.6, .1, -.8]
  }
  /** Flat on the ground: the body itself is turned over by whoever draws it. */
  const limp: Way = s => {
    s.hips[1] += .02; s.chest[1] = .05; s.head[1] = .12; s.head[0] = .3
    put(s.right, [.02, .1, feet[0] * 1.9, -.7, .5]); put(s.left, [.26, .3, -feet[0] * 1.3, -.6, -.4])
    s.rh = free([-.06, .28, .62]); s.lh = free([-.02, .86, -.4]); s.rp = [-.8, 0, .6]; s.lp = [-.8, 0, -.6]
    if (s.prop[1] > -50) put(s.prop, [-.06, .28, .62, .6, .1, 0])
    if (s.off[1] > -50) put(s.off, [-.02, .86, -.4, -.5, .9, 0])
  }
  const blended = (a: Way, b: Way, by: (t: number) => number) => (t: number) => {
    const one = rest(), two = rest(); style.ready(one, 0); style.ready(two, 0); a(one, t); b(two, t)
    const u = by(t), mix = (x: number[], y: readonly number[]) => x.forEach((v, k) => { x[k] = v + (y[k] - v) * u }), hold = (x: Hold, y: Hold): Hold => x.on === 'hips' && y.on === 'hips' ? free(x.at.map((v, k) => v + (y.at[k] - v) * u) as unknown as Vec) : u > .5 ? y : x
    for (const key of ['hips', 'chest', 'head', 'right', 'left', 'prop', 'off'] as const) mix(one[key] as number[], two[key] as readonly number[])
    one.rh = hold(one.rh, two.rh); one.lh = hold(one.lh, two.lh)
    return solve(one)
  }
  const crouch: Way = s => { s.hips[1] -= .34; s.chest[1] = -.5; put(s.right, [-.3, 0, feet[0], -.5, .1]); put(s.left, [.24, 0, -feet[0], 0, 0]) }
  const kick = style.kick ? 8 : 20, planted = .46 + .13 * heavy, clips: Rig['clips'] = {
    idle: loop(16, make(style.ready, breath)), fidget: once(36, make(style.ready, breath, fidget)), cheer: loop(20, make(style.ready, cheer)), walk: loop(heavy ? 28 : 22, make(style.ready, walk(stride * planted, lift, lean, planted))),
    air: loop(12, make(style.ready, flail)), lie: once(1, make(style.ready, limp)),
    rise: once(14, t => t < .45 ? blended(limp, crouch, u => ease(clamp(u / .45)))(t) : blended(crouch, () => {}, u => ease(clamp((u - .45) / .55)))(t)),
    stun: loop(14, make(style.ready, (s, t) => { s.hips[2] += wave(t) * .05; s.hips[1] -= .08; s.hips[5] = wave(t) * .1; s.chest[1] = -.28 + wave(t, .25) * .08; s.chest[2] = wave(t, .1) * .14; s.head[1] = -.35; s.head[2] = wave(t, .35) * .3; s.prop[4] -= .3; s.off[1] -= .12 })),
    aim: once(1, make(style.ready, style.aim)), hit: once(kick, make(style.ready, style.hit)),
    leap: once(16, t => {
      const s = rest(); style.ready(s, 0)
      const [hy, pitch, rx, ry, lx, ly, chest] = track(t, [[0, [-.3, -.3, -.2, 0, .2, 0, -.35]], [.14, [.04, .1, -.36, .02, -.1, .12, .1], 'o'], [.5, [.04, .1, -.2, .42, .3, .5, .32]], [.86, [0, -.12, .24, .2, .36, .16, -.1]], [1, [-.3, -.2, -.2, 0, .3, 0, -.5], 'i']])
      const hold = rest(); style.ready(hold, 0); style.hit(hold, t < .86 ? Math.min(.3, t * .5) : .3 + (t - .86) / .14 * .2)
      s.prop = hold.prop; s.off = hold.off; s.rh = hold.rh; s.lh = hold.lh; s.chest[0] = hold.chest[0]
      s.hips[1] += hy; s.hips[4] = pitch; s.chest[1] = chest; put(s.right, [rx, ry, feet[0], ry > .05 ? -.5 : 0, 0]); put(s.left, [lx, ly, -feet[0], ly > .05 ? -.5 : 0, 0])
      return solve(s)
    }),
  }
  if (style.hit2) clips.hit2 = once(kick, make(style.ready, style.hit2))
  if (style.cast) clips.cast = once(20, make(style.ready, style.cast))
  if (style.brace) clips.brace = once(1, make(style.ready, style.aim, style.brace))
  if (style.load) clips.load = once(18, make(style.ready, style.load))
  const throws: Partial<Record<Carry, number>> = { rifle: .014, long: .055, launcher: .05, guns: .005, bow: .02, throw: .02, discus: .025, palms: .02, flames: .006, staff: .02 }
  return { bones: 16, upper: bits(CHEST, HEAD, ARM_R, HAND_R, ARM_L, HAND_L, PROP, OFF, PACK), strikes: bits(HIPS), share: .5, spring: { pace: giant ? 1.25 : 2.5, calm: giant ? .5 : .58, lean: giant ? .009 : .02, kick: throws[build.carry] ?? 0 }, waist: [0, waist * .5, 0], stride: stride * size, size, middle: hip * .95, flat, clips }
}

// ---- on many legs ---------------------------------------------------------------------------------
export const BODY = 0, SNOUT = 1, TAIL = 2, JAW_R = 3, JAW_L = 4, FEELER = 5, WING = [6, 7] as const, CLAW = [8, 10] as const, CLAW_TIP = [9, 11] as const
export const JAW = [JAW_R, JAW_L] as const, legBone = (pair: number, side: number) => 12 + pair * 4 + side * 2
export type Bite = 'bite' | 'gore' | 'claws' | 'flick' | 'heave' | 'sweep' | 'shove' | 'fangs'
export interface Crawler {
  bite: Bite
  size?: number
  /** Height of the body, and where head, tail and jaws hang on it. */
  high: number; head: Vec; tail: Vec; jaw?: Vec
  /** One entry for every pair of legs: where it grows, where its foot stands, and the length of both parts. */
  legs: readonly { at: Vec; foot: readonly [x: number, z: number]; a: number; b: number }[]
  claw?: { at: Vec; a: number; b: number; rest: Vec; reach: Vec }
  wing?: Vec
  stride?: number; lift?: number; bob?: number; flat?: number
}
export function crawler(build: Crawler): Rig {
  const { size = 1, high, head, tail, jaw = [.2, 0, .08], legs, claw, wing = [0, .2, .1], stride = 1.3, lift = .2, bob = .02, flat = .3, bite } = build, bones = 12 + legs.length * 4
  interface Creep { body: Six; head: number[]; tail: number[]; jaw: number; wing: number; claws: [Vec, Vec]; feet: Vec[] }
  const rest = (): Creep => ({ body: [0, 0, 0, 0, 0, 0], head: [0, 0, 0], tail: [0, 0, 0], jaw: .12, wing: 0, claws: claw ? [claw.rest, claw.rest] : [[0, 0, 0], [0, 0, 0]], feet: legs.flatMap(({ foot: [x, z] }): Vec[] => [[x, 0, z], [x, 0, -z]]) })
  const solve = (c: Creep): Pose => {
    const pose = new Pose(bones)
    pose.put(BODY, [c.body[0], high + c.body[1], c.body[2]], turn(c.body[3], c.body[4], c.body[5]))
    pose.hang(SNOUT, BODY, head, turn(c.head[0], c.head[1], c.head[2])); pose.hang(TAIL, BODY, tail, turn(c.tail[0], c.tail[1], c.tail[2]))
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1
      pose.hang(JAW[side], SNOUT, [jaw[0], jaw[1], jaw[2] * z], turn(c.jaw * z, 0, 0))
      pose.hang(WING[side], BODY, [wing[0], wing[1], wing[2] * z], turn(-c.wing * .7 * z, c.wing * .5, -c.wing * z))
      if (claw) pose.limb(CLAW[side], CLAW_TIP[side], pose.spot(BODY, [claw.at[0], claw.at[1], claw.at[2] * z]), pose.spot(BODY, [c.claws[side][0], c.claws[side][1], c.claws[side][2] * z]), spun(pose.turned(BODY), [-.4, 1, .5 * z]), claw.a, claw.b)
      legs.forEach(({ at, a, b }, k) => { const bone = legBone(k, side), foot = c.feet[k * 2 + side]; pose.limb(bone, bone + 1, pose.spot(BODY, [at[0], at[1], at[2] * z]), foot, [(foot[0] - at[0]) * .3, 1.2, z], a, b) })
    }
    pose.hang(FEELER, SNOUT, [0, .1, 0], turn(c.head[0] * .5, .1 - c.head[1] * .5, 0))
    return pose
  }
  const make = (...ways: ((c: Creep, t: number) => void)[]) => (t: number) => { const c = rest(); for (const way of ways) way(c, t); return solve(c) }
  const idle = (c: Creep, t: number) => { c.body[1] += wave(t) * .02 * high; c.head[0] = wave(t, .2) * .12; c.head[1] = wave(t) * .05; c.tail[1] = wave(t, .3) * .06; c.jaw = .14 + Math.max(0, wave(t * 2)) * .1; if (claw) c.claws = [plus(claw.rest, [0, wave(t) * .03, 0]), plus(claw.rest, [0, wave(t, .3) * .03, 0])] }
  const creep = (long: number, up: number, rush: number) => (c: Creep, t: number) => {
    legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) { const [dx, y] = step(t + ((k + side) % 2) * .5 + k * .04, long, up, .55); c.feet[k * 2 + side] = [x + dx, y, side ? -z : z] } })
    c.body[1] += Math.cos(t * Math.PI * 4) * bob - rush * .06 * high; c.body[3] = wave(t) * .06; c.body[4] = -rush * .14 + Math.cos(t * Math.PI * 4) * .02; c.body[5] = wave(t, .25) * .05
    c.head[0] = -wave(t) * .08; c.head[1] = -rush * .22; c.tail[0] = -wave(t, .1) * .14; c.jaw = .12 + rush * .2
    if (claw) c.claws = [plus(claw.rest, [wave(t) * .05, 0, 0]), plus(claw.rest, [-wave(t) * .05, 0, 0])]
  }
  const curled = (c: Creep, u: number) => { legs.forEach(({ at, foot: [x, z] }, k) => { for (const side of [0, 1]) { const s = side ? -1 : 1, tuck: Vec = [at[0] + (x - at[0]) * .45, high * .42, z * .42 * s], now = c.feet[k * 2 + side]; c.feet[k * 2 + side] = [now[0] + (tuck[0] - now[0]) * u, now[1] + (tuck[1] - now[1]) * u, now[2] + (tuck[2] - now[2]) * u] } }); c.head[1] = -.3 * u; c.jaw = .12 + .3 * u }
  const flail = (c: Creep, t: number) => { legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) c.feet[k * 2 + side] = [x + wave(t, k * .29 + side * .37) * stride * .22, high * (.3 + .28 * wave(t, k * .41 + side * .2)), (side ? -z : z) * 1.05] }); c.head[1] = .2 + wave(t) * .2; c.jaw = .4; c.tail[1] = wave(t, .4) * .3; c.wing = .5 + .4 * wave(t * 2); if (claw) c.claws = [plus(claw.rest, [.1, .3 + wave(t) * .2, .1]), plus(claw.rest, [.1, .3 + wave(t, .4) * .2, .1])] }
  /** Shakes itself from head to tail, then puts its nose to the ground and scrapes with a foot. */
  const fidget = (c: Creep, t: number) => {
    const shake = Math.sin(t * Math.PI * 12) * Math.sin(Math.PI * clamp(t / .34)), k = Math.sin(Math.PI * clamp((t - .34) / .62)), [dx, y] = track(t, [[.46, [0, 0]], [.54, [.16, .14]], [.6, [.18, 0], 'i'], [.7, [-.12, 0]], [.76, [.14, .13]], [.82, [.16, 0], 'i'], [.92, [0, 0]]]), [fx, , fz] = c.feet[0]
    c.body[5] += shake * .08; c.head[2] += shake * .28; c.tail[0] += shake * .3; c.wing += Math.abs(shake) * .6
    c.head[1] -= k * .32; c.head[0] += Math.sin(clamp((t - .4) / .5) * Math.PI * 4) * .26 * k; c.jaw += k * .12; c.body[4] -= k * .06; c.feet[0] = [fx + dx * high, y * high, fz]
  }
  /** Rears up, forefeet in the air. */
  const cheer = (c: Creep, t: number) => {
    const u = .5 - .5 * Math.cos(t * Math.PI * 2)
    c.body[4] += .16 + .16 * u; c.body[1] += (.08 + .12 * u) * high; c.head[1] += .16 + .2 * u; c.head[0] += wave(t) * .16; c.jaw = .45 + .25 * u; c.wing += .5 + .3 * wave(t * 2); c.tail[1] += .2 * u
    legs.slice(0, 1).forEach(({ foot: [x, z] }) => { for (const side of [0, 1]) c.feet[side] = [x * 1.1, high * (.62 + .24 * wave(t, side * .5)), (side ? -z : z) * 1.05] })
    if (claw) c.claws = [plus(claw.rest, [.1, .34 + wave(t) * .16, .08]), plus(claw.rest, [.1, .34 + wave(t, .5) * .16, .08])]
  }
  const bites: Record<Bite, (hand: 0 | 1) => (c: Creep, t: number) => void> = {
    bite: () => (c, t) => { const [x, y, p, j] = track(t, [[0, [0, 0, 0, .12]], [.28, [-.12, .02, .2, .75]], [STRIKE, [.22, -.02, -.12, -.05], 'i'], [.62, [.16, 0, .05, -.05]], [1, [0, 0, 0, .12]]]); c.body[0] = x * high; c.body[1] = y; c.head[1] = p; c.jaw = j },
    fangs: () => (c, t) => { const [x, p, j, h] = track(t, [[0, [0, 0, .12, 0]], [.28, [-.2, .1, .8, .25]], [STRIKE, [.32, -.16, -.1, -.3], 'i'], [.62, [.24, .1, -.1, .3]], [1, [0, 0, .12, 0]]]); c.body[0] = x * high; c.body[4] = p; c.jaw = j; c.head[1] = h },
    gore: () => (c, t) => { const [x, y, p, h] = track(t, [[0, [0, 0, 0, 0]], [.3, [-.12, -.1, -.14, -.55]], [STRIKE, [.24, .06, .2, .5], 'i'], [.62, [.18, .08, .24, .62]], [1, [0, 0, 0, 0]]]); c.body[0] = x * high; c.body[1] = y * high; c.body[4] = p; c.head[1] = h },
    sweep: () => (c, t) => { const [x, yaw, p, j] = track(t, [[0, [0, 0, 0, .2]], [.3, [-.08, .4, .16, .95]], [STRIKE, [.18, -.15, -.12, .05], 'i'], [.62, [.12, -.4, -.05, .02], 'o'], [1, [0, 0, 0, .2]]]); c.body[0] = x * high; c.head[0] = yaw; c.body[3] = yaw * .3; c.head[1] = p; c.jaw = j },
    shove: () => (c, t) => { const [x, y, p] = track(t, [[0, [0, 0, 0]], [.28, [-.24, -.06, .06]], [STRIKE, [.42, -.02, -.1], 'i'], [.64, [.34, 0, -.04]], [1, [0, 0, 0]]]); c.body[0] = x * high; c.body[1] = y * high; c.body[4] = p },
    claws: hand => (c, t) => { const u = track(t, [[0, [0, 0, 0]], [.26, [-.35, .06, .12]], [STRIKE, [1, .18, -.16], 'i'], [.6, [.8, .16, -.12]], [1, [0, 0, 0]]]), reach = (k: number): Vec => claw ? claw.rest.map((v, i) => v + (claw.reach[i] - v) * k) as unknown as Vec : [0, 0, 0]; c.claws = hand ? [reach(u[0] * .35), reach(u[0])] : [reach(u[0]), reach(u[0] * .35)]; c.body[0] = u[1] * high; c.body[4] = u[2]; c.body[3] = (hand ? 1 : -1) * u[0] * .22 },
    // The tail whips up over the back and lets go.
    flick: () => (c, t) => { const [p, y, h] = track(t, [[0, [0, 0, 0]], [.3, [-.5, -.05, -.1]], [STRIKE, [1.15, .04, .1], 'i'], [.6, [.9, .02, .08]], [1, [0, 0, 0]]]); c.tail[1] = -p; c.body[1] = y * high; c.body[4] = -p * .12; c.head[1] = h },
    // The whole body squats and throws up what it has in it.
    heave: () => (c, t) => { const [y, p, tp, j] = track(t, [[0, [0, 0, 0, .1]], [.32, [-.2, -.16, .3, .1]], [STRIKE, [.12, .22, -.35, .6], 'i'], [.62, [.04, .1, -.2, .5]], [1, [0, 0, 0, .1]]]); c.body[1] = y * high; c.body[4] = p; c.tail[1] = tp; c.jaw = j; c.head[1] = p } }
  const clips: Rig['clips'] = {
    idle: loop(16, make(idle)), fidget: once(36, make(idle, fidget)), cheer: loop(24, make(idle, cheer)), walk: loop(20, make(creep(stride * .55, lift, 0))), rush: loop(14, make(creep(stride * .55, lift * 1.2, 1))),
    air: loop(12, make(flail)), lie: once(1, make(c => curled(c, 1))), rise: once(12, make((c, t) => { curled(c, 1 - ease(t)); c.body[1] -= (1 - ease(t)) * .3 * high })),
    stun: loop(14, make((c, t) => { c.body[1] -= .14 * high; c.body[5] = wave(t) * .12; c.head[1] = -.3; c.head[2] = wave(t, .3) * .3; c.jaw = .45 })),
    aim: once(1, make(idle)), hit: once(20, make(bites[bite](0))),
    leap: once(16, make((c, t) => { const u = Math.sin(Math.PI * clamp(t)); legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) c.feet[k * 2 + side] = [x - u * stride * .3, u * high * .55, (side ? -z : z) * (1 - u * .2)] }); c.body[4] = track(t, [[0, [-.1]], [.2, [.35], 'o'], [.7, [-.1]], [1, [-.35]]])[0]; c.wing = u; if (claw) { const r = clamp(t * 1.4 - .3); c.claws = [plus(claw.rest, [r * .2, r * .45, 0]), plus(claw.rest, [r * .2, r * .45, 0])] } })),
  }
  if (bite === 'claws') clips.hit2 = once(20, make(bites.claws(1)))
  const giant = size > 1.5
  return { bones, upper: bits(SNOUT, JAW_R, JAW_L, FEELER), strikes: bits(BODY, TAIL, ...WING, ...CLAW, ...CLAW_TIP), share: .8, spring: { pace: giant ? 1.2 : high > .75 ? 1.8 : 2.6, calm: .45, lean: giant ? .006 : .014, kick: bite === 'flick' || bite === 'heave' ? .025 : 0 }, waist: head, stride: stride * size, size, middle: high, flat, shell: true, clips }
}

// ---- on wheels, on tracks and on nothing at all --------------------------------------------------------
export const HULL = 0, TURRET = 1, BARREL = 2, SPADE = [3, 4] as const, DISH = 5, WHEEL = 6
export interface Tank {
  size?: number
  turret: Vec
  /** Where the barrel turns up and down, seen from the turret. */
  barrel: Vec
  /** Wheels on the right side, the left one has the same. */
  wheels?: readonly { at: Vec; r: number }[]
  /** Legs that a gun puts out before it fires. */
  spade?: Vec
  /** Floats so high above the ground instead of rolling. */
  hover?: number
  /** How far the barrel jumps back, and how high it points once the gun is set up. */
  kick?: number; raise?: number
  flat?: number; middle?: number
}
export function tank({ size = 1, turret, barrel, wheels = [], spade = [0, 0, 0], hover = 0, kick = .25, raise = 0, flat = .8, middle = 1 }: Tank): Rig {
  const bones = WHEEL + wheels.length * 2, r = wheels[0]?.r ?? .4, pose = (o: { y?: number; pitch?: number; roll?: number; back?: number; up?: number; roll2?: number; spades?: number; look?: number; dish?: number }) => {
    const p = new Pose(bones)
    p.put(HULL, [0, hover + (o.y ?? 0), 0], turn(0, o.pitch ?? 0, o.roll ?? 0)); p.hang(TURRET, HULL, turret, turn(o.look ?? 0)); p.hang(BARREL, TURRET, barrel, turn(0, o.up ?? 0)); p.put(BARREL, plus(p.spot(TURRET, barrel), spun(p.turned(BARREL), [-(o.back ?? 0), 0, 0])), p.turned(BARREL))
    for (const side of [0, 1] as const) p.hang(SPADE[side], HULL, [spade[0], spade[1], spade[2] * (side ? -1 : 1)], turn(0, 0, (1 - (o.spades ?? 0)) * (side ? -1.9 : 1.9)))
    p.hang(DISH, TURRET, [0, .3, 0], turn(o.dish ?? 0))
    wheels.forEach(({ at }, k) => { for (const side of [0, 1]) p.put(WHEEL + k * 2 + side, [at[0], at[1], side ? -at[2] : at[2]], turn(0, -(o.roll2 ?? 0) * Math.PI * 2)) })
    return p
  }
  const float = (t: number) => hover ? wave(t) * .07 : 0, set = raise ? 1 : 0
  // A car dips when it brakes and sits back when it starts; what floats leans into its way instead, and takes its time.
  const spring: Spring = hover ? { pace: .9, calm: .36, lean: .02, kick: kick * .2 } : { pace: 1.7, calm: .28, lean: -.019, kick: kick * .14 }
  // A gun that has been set up lowers its barrel to be loaded.
  const loading: Rig['clips'] = raise ? { load: once(18, t => { const [up, back] = track(t, [[0, [raise, 0]], [.3, [raise * .22, 0]], [.46, [raise * .2, .09], 'i'], [.6, [raise * .2, 0]], [1, [raise, 0]]]); return pose({ up, back: back * kick, spades: 1 }) }) } : {}
  return { bones, upper: bits(TURRET, BARREL, DISH), strikes: 0, share: 0, spring, waist: turret, stride: Math.PI * 2 * r * size, size, middle, flat, clips: {
    idle: loop(16, t => pose({ y: float(t) + wave(t * 4) * .003, look: wave(t) * .06, up: wave(t, .3) * .02, dish: t * Math.PI * 2 })),
    walk: loop(24, t => pose({ y: float(t) + wave(t * 3) * .012, pitch: wave(t) * .012, roll: wave(t * 2) * .01, roll2: t, dish: t * Math.PI * 2 })),
    fidget: once(36, t => { const [look, up] = track(t, [[0, [0, 0]], [.26, [.75, .1]], [.4, [.8, 0]], [.68, [-.6, .14]], [.8, [-.62, 0]], [1, [0, 0]]]); return pose({ y: float(t) + wave(t * 9) * .003, look, up, dish: t * Math.PI * 4 }) }),
    cheer: loop(24, t => pose({ y: float(t) + Math.abs(wave(t)) * .05, pitch: wave(t) * .035, look: wave(t) * .4, up: .28 + wave(t * 2) * .14, dish: t * Math.PI * 4 })), ...loading,
    brace: once(1, () => pose({ spades: 1, up: raise })), air: loop(12, t => pose({ look: wave(t) * .5, up: wave(t, .2) * .3, roll2: t })), lie: once(1, () => pose({ look: .5, up: -.12 })), rise: once(8, () => pose({})),
    stun: loop(14, t => pose({ look: wave(t) * .25, up: -.15 + wave(t, .3) * .06, y: float(t) * .3 })), aim: once(1, () => pose({ up: raise * .999, spades: set })),
    hit: once(12, t => { const k = t < .12 ? t / .12 : (1 - (t - .12) / .88) ** 1.8; return pose({ back: kick * k, up: raise + kick * .16 * k, pitch: kick * .1 * k, spades: set }) }), leap: once(1, () => pose({})) } }
}

export const CORE = 0, BALL = 1, FIST = [2, 3] as const, MOTE = [4, 5] as const
export interface Roller { size?: number; r: number; fist: Vec; /** A wheel spins by itself, a rock only as fast as it rolls. */ blade?: true; flat?: number }
export function roller({ size = 1, r, fist, blade, flat = .5 }: Roller): Rig {
  const pose = (roll: number, y: number, reach: readonly [number, number, number], round: number, lean = 0) => {
    const p = new Pose(6); p.put(CORE, [0, r + y, 0], turn(0, lean)); p.hang(BALL, CORE, [0, 0, 0], turn(0, -roll * Math.PI * 2))
    for (const side of [0, 1] as const) { const z = side ? -1 : 1; p.hang(FIST[side], CORE, [fist[0] + (side ? reach[1] : reach[0]), fist[1] + reach[2], fist[2] * z], turn(-.2 * z)); const a = round * Math.PI * 2 + side * Math.PI; p.hang(MOTE[side], CORE, [Math.cos(a) * r * 1.35, .25 * r + Math.sin(a * 2) * .1, Math.sin(a) * r * 1.35], turn(a)) }
    return p
  }
  const strike = (k: number) => (t: number) => { const [x, y, l] = track(t, [[0, [0, 0, 0]], [.28, [-.3, .18, .08]], [STRIKE, [.62, 0, -.14], 'i'], [.62, [.5, 0, -.1]], [1, [0, 0, 0]]]); return pose(blade ? t * 2 : 0, 0, k ? [0, x, y] : [x, 0, y], t, l) }
  return { bones: 6, upper: bits(2, 3), strikes: bits(CORE), share: .8, spring: { pace: 1.9, calm: .34, lean: .022, kick: 0 }, waist: [0, 0, 0], stride: Math.PI * 2 * r * size, size, middle: r, flat, clips: {
    idle: loop(16, t => pose(blade ? t * 2 : wave(t) * .02, wave(t) * .02, [0, 0, wave(t, .2) * .05], t)), walk: loop(24, t => pose(blade ? t * 2 : t, Math.abs(wave(t * 2)) * .03, [wave(t) * .16, -wave(t) * .16, 0], t, -.08)),
    fidget: once(36, t => { const [turned, y, up, l] = track(t, [[0, [0, 0, 0, 0]], [.2, [-.12, 0, 0, .1]], [.55, [1, .06, .1, -.08], 's'], [.7, [1, 0, .3, 0]], [.82, [1, 0, -.1, .06], 'i'], [1, [1, 0, 0, 0]]]); return pose(blade ? t * 5 : turned, y, [0, 0, up], t, l) }),
    cheer: loop(20, t => pose(blade ? t * 3 : t, Math.abs(wave(t * .5)) * r * .4, [0, 0, r * (.5 + .3 * wave(t))], t * 2)), rush: loop(12, t => pose(blade ? t * 3 : t, Math.abs(wave(t * 2)) * .05, [-r * .5, -r * .5, -.1], t, -.2)), air: loop(12, t => pose(t, 0, [wave(t) * .3, wave(t, .4) * .3, .2], t)), lie: once(1, () => pose(.1, -r * .1, [-.1, .2, -r * .7], 0)), rise: once(8, t => pose(0, 0, [0, 0, -(1 - t) * r * .6], 0)),
    stun: loop(14, t => pose(wave(t) * .04, 0, [0, 0, -r * .4], t, wave(t, .3) * .12)), aim: once(1, () => pose(0, 0, [0, 0, 0], 0)), hit: once(20, strike(0)), hit2: once(20, strike(1)), leap: once(1, () => pose(0, 0, [0, 0, 0], 0)) } }
}

export const HULK = 0, PINION = [1, 3] as const, PINION_TIP = [2, 4] as const, STERN = 5, NOSE = 6, POD = [7, 8] as const, SPIN = 9
export interface Flyer {
  size?: number
  /** Where a wing grows and where it bends; how far it beats, how often in one round, and how it is held. */
  wing?: { at: Vec; mid: Vec; beat: number; often: number; held?: number; /** The outer part is no wing but turns like a fan, so many times in one round. */ fan?: number }
  tail?: Vec; head?: Vec; pod?: Vec; spin?: Vec
  /** How the spinning part turns: around the upright axis, or around the way ahead. */
  axis?: 'up' | 'ahead'
  /** Tail whips instead of guns that kick. */
  sting?: true
  flat?: number
}
export function flyer({ size = 1, wing, tail = [-.4, 0, 0], head = [.4, 0, 0], pod = [.1, -.1, .3], spin = [0, 0, 0], axis = 'up', sting, flat = .3 }: Flyer): Rig {
  const pose = (t: number, o: { beat?: number; tail?: number; kick?: number; pitch?: number; fold?: number }) => {
    const p = new Pose(10), fan = wing?.fan ?? 0; p.put(HULK, [0, (wing ? -Math.sin(t * Math.PI * 2 * wing.often) * wing.beat * .05 : wave(t) * .03), 0], turn(0, o.pitch ?? 0))
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1, a = wing ? (wing.held ?? .1) + Math.sin(t * Math.PI * 2 * wing.often) * wing.beat * (o.beat ?? 1) - (o.fold ?? 0) : 0, b = wing ? Math.sin(t * Math.PI * 2 * wing.often - 1.1) * wing.beat * .7 * (o.beat ?? 1) - (o.fold ?? 0) * .7 : 0
      if (wing) { p.hang(PINION[side], HULK, [wing.at[0], wing.at[1], wing.at[2] * z], turn(0, 0, -a * z)); p.hang(PINION_TIP[side], PINION[side], [wing.mid[0], wing.mid[1], wing.mid[2] * z], fan ? turn(t * Math.PI * 2 * fan * z) : turn(0, 0, -b * z)) }
      p.hang(POD[side], HULK, [pod[0] - (o.kick ?? 0), pod[1], pod[2] * z])
    }
    p.hang(STERN, HULK, tail, turn(wave(t, .2) * .06, (o.tail ?? 0) + wave(t, .1) * .05)); p.hang(NOSE, HULK, head, turn(0, wave(t, .4) * .04)); p.hang(SPIN, HULK, spin, axis === 'up' ? turn(t * Math.PI * 2) : turn(0, 0, t * Math.PI * 2))
    return p
  }
  const fly = loop(24, t => pose(t, {}))
  return { bones: 10, upper: bits(POD[0], POD[1]), strikes: sting ? bits(HULK, STERN) : 0, share: 1, spring: { pace: 1.3, calm: .4, lean: .02, kick: .02 }, waist: [0, 0, 0], stride: 3, size, middle: 0, flat, clips: { idle: fly, walk: fly, cheer: loop(24, t => pose(t * 2, { pitch: .16 + wave(t) * .16, beat: 1.15 })), air: loop(12, t => pose(t, { beat: .4, fold: .4, pitch: .1 })), lie: once(1, () => pose(0, { beat: 0, fold: .5 })), rise: once(8, t => pose(t, { fold: .5 * (1 - t) })), stun: loop(14, t => pose(t, { beat: .3 })), leap: fly,
    aim: once(1, () => pose(0, {})), hit: once(10, t => pose(t * .4, sting ? { tail: track(t, [[0, [0]], [.2, [-.45]], [STRIKE, [1.05], 'i'], [.6, [.9]], [1, [0]]])[0], pitch: Math.sin(Math.PI * t) * .3 } : { kick: .12 * (1 - t) ** 2 })) } }
}
void times; void STILL
