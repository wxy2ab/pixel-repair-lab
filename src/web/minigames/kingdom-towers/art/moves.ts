// Skeletons on two legs and everything they can do. Each motion is worked out here once, frame by frame: feet stay where they are
// planted, hands hold on to what they carry, a blow begins in the hips and ends in the shoulders, and whatever hangs from a body
// follows a moment later. The graphics card plays the frames afterwards.
import { plus, Pose, spun, track, turn, wave, type Key, type Quat } from '../../interstellar-defense/art/pose'
import type { Vec } from './smith'

export { plus, spun, times, track, turn, wave, type Key, type Quat } from '../../interstellar-defense/art/pose'

/** A pose whose bones may also be larger or smaller than they were forged. */
export class Body extends Pose {
  readonly s: Float32Array
  constructor(bones: number) { super(bones); this.s = new Float32Array(bones).fill(1) }
  /** Hides a bone and all that is on it. */
  hide(b: number) { this.s[b] = 0; return this }
}
/** Loops: idle guard walk run air stun cheer channel work. The others are played once; the last frame of a death is held. */
export type ClipName = 'idle' | 'guard' | 'walk' | 'run' | 'air' | 'stun' | 'cheer' | 'channel' | 'work'
  | 'hit' | 'hit2' | 'hit3' | 'cast' | 'shout' | 'hurt' | 'block' | 'leap' | 'rise' | 'die' | 'die2' | 'die3'
export interface Clip { frames: number; loop: boolean; at(t: number): Body }
export interface Rig {
  bones: number
  /** Bones that turn with the weapon. They hang on the first bone. */
  upper: ReadonlySet<number>
  /** Height above the first bone of the point they turn about. */
  waist: number
  /** Metres one round of `walk` and of `run` carries the body. */
  stride: number; runs: number
  /** Height of its middle, about which it tumbles through the air. */
  middle: number
  /** Blows only ever move the upper bones; the rest goes on with what it was doing. */
  split?: boolean
  clips: Partial<Record<ClipName, Clip>>
}
/** A blow or a shot falls when this share of its motion is over. */
export const STRIKE = .45
export const loop = (frames: number, at: (t: number) => Body): Clip => ({ frames, loop: true, at }), once = (frames: number, at: (t: number) => Body): Clip => ({ frames, loop: false, at })
export const ease = (u: number) => u * u * (3 - 2 * u), clamp = (v: number) => Math.max(0, Math.min(1, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Where a foot is while its owner walks on the spot: ahead, up, and how it is tilted. */
export function step(phase: number, long: number, lift: number, planted: number): [x: number, y: number, tilt: number] {
  const p = phase - Math.floor(phase)
  if (p < planted) { const u = p / planted; return [long * (.5 - u), 0, u < .2 ? (1 - u / .2) * .34 : u > .68 ? -(u - .68) / .32 * .55 : 0] }
  const u = (p - planted) / (1 - planted)
  return [long * (-.5 + ease(u)), lift * Math.sin(Math.PI * Math.min(1, u * 1.08)) * (1 - .25 * u), u < .4 ? -.55 - Math.sin(u / .4 * Math.PI) * .5 : (u - .4) / .6 * .89 - .55]
}

// ---- on two legs -----------------------------------------------------------------------------------
export const HIPS = 0, CHEST = 1, HEAD = 2, ARM_R = 3, HAND_R = 4, ARM_L = 5, HAND_L = 6, LEG_R = 7, SHIN_R = 8, FOOT_R = 9, LEG_L = 10, SHIN_L = 11, FOOT_L = 12, PROP = 13, OFF = 14, PACK = 15, TAIL = 16, JAW = 17, BIPED = 18
/** Right and left bones of a pair by side 0 and 1. */
export const ARM = [ARM_R, ARM_L] as const, HAND = [HAND_R, HAND_L] as const, LEG = [LEG_R, LEG_L] as const, SHIN = [SHIN_R, SHIN_L] as const, FOOT = [FOOT_R, FOOT_L] as const
/** What somebody has in his hands decides how he stands, walks and fights. */
export type Carry = 'sword' | 'shield' | 'bulwark' | 'spear' | 'pike' | 'great' | 'dual' | 'bow' | 'crossbow' | 'staff' | 'throw' | 'fists' | 'claws' | 'club' | 'drum' | 'banner' | 'load' | 'lantern' | 'horn' | 'tool' | 'palms' | 'flail'
export type Gait = 'stroll' | 'march' | 'scuttle' | 'stomp' | 'shamble' | 'sneak' | 'glide' | 'sit' | 'swagger'
export interface Build {
  carry: Carry; gait?: Gait
  hip?: number; wide?: number; thigh?: number; shin?: number; ankle?: number
  /** From the hips to the belly, from there to a shoulder and to the neck. */
  waist?: number; shoulder?: Vec; neck?: Vec; arm?: number; fore?: number
  /** How far apart the feet stand and how far one is ahead, in leg lengths. */
  feet?: readonly [wide: number, ahead: number]
  /** Where the second hand holds on to a long weapon, metres along it. */
  grip?: number
  hunch?: number
  /** Where a cloak or a rucksack hangs on the chest, and where a tail or a skirt hangs: on the hips, or on the lower edge of the cloak. */
  pack?: Vec; tail?: Vec; train?: Vec
  /** -1 for knees that bend backwards. */
  knee?: 1 | -1
}
export type Six = [x: number, y: number, z: number, yaw: number, pitch: number, roll: number]
type Foot = [x: number, y: number, z: number, tilt: number, yaw: number]
interface Hold { on: 'prop' | 'off' | 'body' | 'chest'; at: Vec }
/** One posture. Legs are measured in leg lengths, arms in arm lengths from the middle between the shoulders (z in half shoulder widths),
 *  so that a goblin and a giant can learn the same stroke. */
export interface Stand { hips: Six; chest: Vec3; head: Vec3; right: Foot; left: Foot; prop: Six; off: Six; rh: Hold; lh: Hold; rp: Vec; lp: Vec; pack: Vec3; tail: Vec3; jaw: number; gone: boolean; bare: boolean }
type Vec3 = [number, number, number]
type Way = (s: Stand, t: number) => void
interface Style {
  /** How it is carried along the road, and how it is held with a foe in front. */
  rest: Way; ready: Way
  hit: Way; hit2?: Way; hit3?: Way; cast?: Way
  /** A shot only kicks. */
  kick?: true
}
export const put = (into: number[], values: readonly number[]) => { values.forEach((v, k) => { into[k] = v }) }
export const onProp = (at: Vec = [0, 0, 0]): Hold => ({ on: 'prop', at }), onOff = (at: Vec = [0, 0, 0]): Hold => ({ on: 'off', at }), free = (at: Vec): Hold => ({ on: 'body', at }), limp = (at: Vec): Hold => ({ on: 'chest', at })
const AWAY: Six = [0, -60, 0, 0, 0, 0]

/** The five moments of a blow: the stance, drawn back, held for a heartbeat, landed, followed through; then back into the stance. */
type Beat<T extends readonly number[]> = readonly [stance: T, back: T, land: T, after: T]
export const beats = <T extends readonly number[]>([stance, back, land, after]: Beat<T>): Key[] => [[0, stance], [.26, back, 'o'], [.36, back], [STRIKE, land, 'i'], [.6, after, 'o'], [.72, after], [1, stance]]
/** Hips ahead and up (in leg lengths), chest turned (yaw, pitch, roll). */
const lunge = (s: Stand, t: number, hips: Beat<readonly [number, number]>, chest: Beat<readonly [number, number, number]>, stepped = .5) => {
  const [hx, hy] = track(t, beats(hips)), turned = track(t, beats(chest)); s.hips[0] += hx; s.hips[1] += hy; put(s.chest, turned)
  // The foot in front steps into the blow, the other heel comes off the ground.
  const u = track(t, [[.3, [0, 0]], [.4, [.5, 1], 'o'], [STRIKE, [1, 0], 'i'], [.74, [1, 0]], [.88, [.4, .6]], [1, [0, 0]]])
  s.left[0] += u[0] * stepped; s.left[1] += u[1] * .16; s.right[3] -= u[0] * .5 * Math.min(1, stepped * 2); s.right[0] -= u[0] * .06
}
const flash = (t: number, at: number, wide: number) => Math.max(0, 1 - Math.abs(t - at) / wide)

function styleOf({ carry, grip = -.2 }: Build): Style {
  // One hand on the blade: over the shoulder, back again, and down from above.
  const R: Six = [.36, -.5, 1.15, .1, .95, 0]
  const cutR = (off?: Way, after: Six = [.3, -.55, -1.7, -2.2, -.5, -.6]): Way => (s, t) => { put(s.prop, track(t, beats([R, [-.3, .42, 1.75, 1.9, .85, .2], [.86, -.12, -.1, -.3, -.12, -.5], after]))); lunge(s, t, [[0, 0], [-.16, .02], [.3, -.16], [.3, -.18]], [[.1, 0, 0], [.85, .12, .1], [-.4, -.26, -.06], [-.85, -.24, -.1]]); off?.(s, t) }
  const cutL = (off?: Way): Way => (s, t) => { put(s.prop, track(t, beats([R, [.25, .1, -1.3, -2.3, .45, 0], [.86, -.02, .5, -.1, .05, .2], [.1, .0, 2.0, 1.75, .3, .3]]))); lunge(s, t, [[0, 0], [-.1, -.06], [.26, -.1], [.24, -.08]], [[.1, 0, 0], [-.95, -.1, 0], [.35, -.16, 0], [.9, -.05, 0]], .35); off?.(s, t) }
  const chop = (off?: Way): Way => (s, t) => { put(s.prop, track(t, beats([R, [-.2, .92, .8, .1, 2.35, 0], [.88, -.1, .4, 0, -.35, 0], [.7, -.72, .3, 0, -.95, 0]]))); lunge(s, t, [[0, 0], [-.1, .1], [.34, -.3], [.34, -.34]], [[.1, 0, 0], [.3, .38, 0], [-.15, -.5, 0], [-.2, -.62, 0]], .7); off?.(s, t) }
  const stab = (off?: Way): Way => (s, t) => { put(s.prop, track(t, beats([R, [-.5, -.2, 1.3, .05, .06, 0], [1.05, -.02, .35, -.05, -.02, 0], [.95, -.04, .35, -.05, 0, 0]]))); lunge(s, t, [[0, 0], [-.2, -.05], [.4, -.24], [.38, -.24]], [[.1, 0, 0], [.75, 0, 0], [-.5, -.2, 0], [-.46, -.18, 0]], .8); off?.(s, t) }
  const spare: Way = (s, t) => { s.lh = free([.22 + .25 * flash(t, .32, .2), -.6 + .4 * flash(t, .34, .2), -1.35]) }
  switch (carry) {
    case 'sword': case 'club': case 'tool': case 'flail': {
      const low: Six = carry === 'club' ? [.05, -.3, 1.35, -.1, 2.3, 0] : [.08, -.85, 1.35, .1, .35, 0]
      return { rest: (s, t) => { put(s.prop, low); s.prop[4] += wave(t) * .03; s.lh = free([.06, -.9, -1.25]) }, ready: (s, t) => { put(s.prop, R); s.prop[4] += wave(t) * .08; s.prop[1] += wave(t, .1) * .03; s.lh = free([.3, -.55, -1.25]) }, hit: cutR(spare), hit2: cutL(spare), hit3: chop(spare),
        cast: (s, t) => { put(s.prop, track(t, [[0, R], [.32, [.15, 1.05, .8, 0, 1.5, 0], 'o'], [.7, [.15, 1.08, .8, 0, 1.52, 0]], [1, R]])); const k = track(t, [[0, [0]], [.3, [1], 'o'], [.7, [1]], [1, [0]]])[0]; s.chest[1] = .3 * k; s.head[1] = .35 * k; s.lh = free([.05, -.5, -1.6]); s.jaw = k * .5 } }
    }
    case 'shield': {
      const low: Six = [.34, -.5, -.95, -.35, .06, 0], up: Six = [.68, -.28, -.45, -.05, 0, 0], off: Way = (s, t) => { put(s.off, track(t, beats([up, [.6, -.2, -.7, -.2, 0, 0], [.4, -.35, -1.35, -.9, 0, 0], [.2, -.35, -1.55, -1.25, 0, 0]]))); s.lh = onOff([-.02, 0, 0]) }
      return { rest: (s, t) => { put(s.off, low); s.off[1] += wave(t) * .02; s.lh = onOff(); put(s.prop, [.05, -.85, 1.35, .1, .5, 0]) }, ready: (s, t) => { put(s.off, up); s.off[1] += wave(t) * .035; s.lh = onOff(); put(s.prop, [.0, -.25, 1.45, .3, 1.15, 0]); s.prop[4] += wave(t, .2) * .08; s.chest[0] = .3; s.hips[1] -= .06 },
        hit: cutR(off, [.78, -.5, -.55, -1.2, -.42, -.6]), hit3: stab(off),
        // The rim of the shield goes into somebody's face.
        hit2: (s, t) => { put(s.off, track(t, beats([up, [.2, -.15, -.9, -.5, .1, 0], [1.02, -.02, .1, .15, -.05, 0], [.95, -.05, .15, .15, 0, 0]]))); s.lh = onOff(); put(s.prop, [-.05, -.4, 1.6, .5, 1.1, 0]); lunge(s, t, [[0, 0], [-.2, -.08], [.42, -.2], [.4, -.2]], [[.3, 0, 0], [-.55, .06, 0], [.6, -.24, 0], [.55, -.2, 0]], .8) },
        cast: (s, t) => { const k = track(t, [[0, [0]], [.3, [1], 'o'], [.7, [1]], [1, [0]]])[0]; put(s.prop, track(t, [[0, R], [.3, [.2, 1.02, .9, 0, 1.45, 0], 'o'], [.7, [.2, 1.05, .9, 0, 1.5, 0]], [1, R]])); put(s.off, up); s.off[2] = lerp(-.45, -1.5, k); s.off[3] = -.9 * k; s.lh = onOff(); s.chest[1] = .26 * k; s.head[1] = .3 * k; s.jaw = .5 * k } }
    }
    case 'bulwark': {
      // A shield as tall as its bearer, held with both hands or with a short blade beside it.
      const at: Six = [.62, -.55, -.1, 0, .02, 0], hold: Way = s => { s.lh = onOff([0, 0, -.06]) }
      return { rest: (s, t) => { put(s.off, at); s.off[1] += wave(t) * .02; hold(s, t); put(s.prop, [.02, -.82, 1.4, .1, .4, 0]) }, ready: (s, t) => { put(s.off, at); s.off[0] += .1; hold(s, t); put(s.prop, [-.1, -.2, 1.5, .1, .5, 0]); s.hips[1] -= .14; s.chest[1] = -.12 },
        hit: (s, t) => { put(s.off, track(t, beats([at, [.7, -.3, -.06, 0, .2, 0], [1.05, -.4, 0, 0, -.12, 0], [1, -.45, 0, 0, -.08, 0]]))); hold(s, t); put(s.prop, [-.1, -.4, 1.5, .1, .5, 0]); lunge(s, t, [[0, -.12], [-.2, -.2], [.44, -.2], [.4, -.2]], [[0, -.1, 0], [-.3, .04, 0], [.25, -.3, 0], [.2, -.26, 0]], .8) },
        hit2: (s, t) => { put(s.off, at); s.off[3] = -.4 * flash(t, .5, .4); hold(s, t); put(s.prop, track(t, beats([[-.1, -.2, 1.5, .1, .5, 0], [-.45, .0, 1.5, 0, .1, 0], [1.0, .12, 1.0, -.1, -.12, 0], [.9, .1, 1.0, -.1, -.08, 0]]))); lunge(s, t, [[0, -.12], [-.12, -.12], [.26, -.2], [.24, -.2]], [[0, -.1, 0], [.5, 0, 0], [-.5, -.2, 0], [-.45, -.18, 0]], .5) } }
    }
    case 'spear': case 'pike': {
      const long = carry === 'pike', up: Six = [.22, -.72, 1.25, 0, 1.5, 0], level: Six = [-.05, -.42, .95, -.1, .12, 0], both: Way = s => { s.lh = onProp([Math.abs(grip) * 1.7, 0, 0]) }
      const sweep: Way = (s, t) => { put(s.prop, track(t, beats([level, [.05, -.1, 1.3, 1.5, .25, 0], [.45, -.3, .5, 0, -.1, 0], [.15, -.35, -.5, -1.6, -.05, 0]]))); both(s, t); lunge(s, t, [[0, 0], [-.1, -.04], [.2, -.14], [.2, -.14]], [[.35, 0, 0], [1.1, 0, 0], [-.1, -.16, 0], [-.9, -.12, 0]], .4) }
      return { rest: (s, t) => { put(s.prop, up); s.prop[4] += wave(t) * .02; s.lh = long ? onProp([Math.abs(grip) * 1.4, 0, 0]) : free([.05, -.9, -1.25]) }, ready: (s, t) => { put(s.prop, level); s.prop[1] += wave(t) * .03; both(s, t); s.chest[0] = .35; s.hips[1] -= .1 },
        hit: (s, t) => { put(s.prop, track(t, beats([level, [-.62, -.3, 1.1, -.08, .1, 0], [.62, -.18, .45, -.06, .02, 0], [.58, -.18, .45, -.06, .02, 0]]))); both(s, t); lunge(s, t, [[0, 0], [-.22, -.06], [.44, -.26], [.42, -.26]], [[.35, 0, 0], [.85, .04, 0], [-.3, -.28, 0], [-.26, -.26, 0]], .9) }, hit2: sweep,
        hit3: (s, t) => { put(s.prop, track(t, beats([level, [-.1, .6, .6, 0, 2.0, 0], [.6, -.2, .3, 0, -.25, 0], [.55, -.5, .3, 0, -.45, 0]]))); both(s, t); lunge(s, t, [[0, 0], [-.1, .06], [.3, -.26], [.3, -.28]], [[.35, 0, 0], [.4, .36, 0], [.1, -.5, 0], [.1, -.54, 0]], .7) } }
    }
    case 'great': {
      const over: Six = [.2, -.32, .9, -.15, 2.35, 0], low: Six = [.25, -.45, .85, .2, 1.05, 0], both: Way = s => { s.lh = onProp([Math.abs(grip) * (grip < 0 ? -1 : 1), 0, 0]) }
      return { rest: (s, t) => { put(s.prop, over); s.prop[4] += wave(t) * .03; both(s, t) }, ready: (s, t) => { put(s.prop, low); s.prop[4] += wave(t) * .06; s.prop[1] += wave(t, .1) * .03; both(s, t); s.chest[0] = .25; s.hips[1] -= .08 },
        hit: (s, t) => { put(s.prop, track(t, beats([low, [-.05, .82, .35, .1, 2.7, 0], [.78, -.18, .15, 0, -.2, 0], [.66, -.72, .1, 0, -.72, 0]]))); both(s, t); lunge(s, t, [[0, 0], [-.14, .12], [.36, -.34], [.36, -.4]], [[.25, 0, 0], [.3, .46, 0], [-.05, -.62, 0], [-.08, -.76, 0]], .8) },
        hit2: (s, t) => { put(s.prop, track(t, beats([low, [-.25, -.12, 1.5, 2.3, .22, 0], [.72, -.2, .3, .05, -.08, 0], [.05, -.1, -1.5, -2.3, .12, 0]]))); both(s, t); lunge(s, t, [[0, 0], [-.16, -.1], [.26, -.16], [.24, -.14]], [[.25, 0, 0], [1.25, .05, 0], [-.05, -.2, 0], [-1.15, -.14, 0]], .5) },
        hit3: (s, t) => { put(s.prop, track(t, beats([low, [-.1, -.85, 1.3, 1.9, -.5, 0], [.72, -.1, .3, .1, .3, 0], [.2, .85, -.5, -.7, 1.7, 0]]))); both(s, t); lunge(s, t, [[0, 0], [-.12, -.28], [.28, -.04], [.28, .08]], [[.25, 0, 0], [.95, -.25, 0], [-.05, .02, 0], [-.6, .3, 0]], .6) },
        cast: (s, t) => { put(s.prop, track(t, [[0, low], [.3, [.15, .95, .1, 0, 1.6, 0], 'o'], [.38, [.15, .95, .1, 0, 1.6, 0]], [STRIKE, [.55, -.5, .1, 0, 1.55, 0], 'i'], [.75, [.55, -.5, .1, 0, 1.55, 0]], [1, low]])); both(s, t); lunge(s, t, [[0, 0], [0, .12], [.1, -.42], [.1, -.42]], [[.25, 0, 0], [0, .4, 0], [0, -.4, 0], [0, -.4, 0]], 0) } }
    }
    case 'dual': {
      const r: Six = [.4, -.45, 1.1, -.15, .75, 0], l: Six = [.4, -.45, -1.1, .15, .75, 0], hold: Way = s => { s.lh = onOff() }
      const one = (hand: 1 | -1): Way => (s, t) => {
        const own: Six[] = [[-.3, .45, 1.7 * hand, 1.9 * hand, .85, 0], [.86, -.1, -.1 * hand, -.3 * hand, -.1, -.5 * hand], [.3, -.5, -1.6 * hand, -2.1 * hand, -.4, -.5 * hand]], main = hand > 0 ? r : l
        put(hand > 0 ? s.prop : s.off, track(t, beats([main, own[0], own[1], own[2]]))); put(hand > 0 ? s.off : s.prop, hand > 0 ? l : r); hold(s, t)
        lunge(s, t, [[0, 0], [-.14, -.02], [.3, -.16], [.28, -.16]], [[0, 0, 0], [.85 * hand, .1, 0], [-.4 * hand, -.24, 0], [-.85 * hand, -.2, 0]], .45)
      }
      return { rest: (s, t) => { put(s.prop, [.0, -.85, 1.35, .15, -.35, 0]); put(s.off, [.0, -.85, -1.35, -.15, -.35, 0]); s.prop[4] += wave(t) * .04; hold(s, t) }, ready: (s, t) => { put(s.prop, r); put(s.off, l); s.prop[4] += wave(t) * .1; s.off[4] += wave(t, .3) * .1; hold(s, t); s.hips[1] -= .1; s.chest[1] = -.1 }, hit: one(1), hit2: one(-1),
        // Both blades cross and tear open.
        hit3: (s, t) => { const both: readonly Six[] = [r, [-.15, .75, 1.3, .5, 2.0, 0], [.85, -.05, -.3, -.4, -.05, -.4], [.3, -.6, 1.8, 1.3, -.4, 0]]; put(s.prop, track(t, beats([both[0], both[1], both[2], both[3]]))); const [x, y, z, a, p, q] = s.prop; put(s.off, [x, y, -z, -a, p, -q]); hold(s, t); lunge(s, t, [[0, 0], [-.12, .1], [.38, -.3], [.36, -.3]], [[0, 0, 0], [0, .34, 0], [0, -.42, 0], [0, -.4, 0]], .7) } }
    }
    case 'bow': {
      const low: Six = [.42, -.55, -.85, .35, -.35, .5], aim: Way = (s, t) => { put(s.off, [.92, .02, -.28, 0, wave(t) * .01, 0]); s.lh = onOff(); put(s.prop, [.42, .05, -.1, 0, 0, 0]); s.rh = onProp(); put(s.chest, [1.05, .04, 0]); s.rp = [-.8, .15, .6]; s.head[0] = -.05 }
      return { rest: (s, t) => { put(s.off, low); s.off[1] += wave(t) * .02; s.lh = onOff(); s.rh = free([.05, -.9, 1.25]); s.bare = true }, ready: (s, t) => { aim(s, t); s.prop[0] = .55 },
        // Out of the quiver, onto the string, drawn, and gone.
        hit: (s, t) => { aim(s, t); const [x, y, z, c] = track(t, [[0, [.62, .02, -.05, .9]], [.12, [.62, .02, -.05, .9]], [.38, [-.12, .08, .25, 1.18], 'o'], [STRIKE, [-.12, .08, .25, 1.18]], [STRIKE + .03, [-.3, .12, .5, 1.05], 'l'], [.62, [-.35, .5, .9, .9]], [.82, [.2, .2, .4, .9]], [1, [.62, .02, -.05, .9]]]); put(s.prop, [x, y, z, 0, 0, 0]); s.gone = t > STRIKE && t < .8; if (t > STRIKE) s.off[4] = Math.sin((t - STRIKE) * 30) * .09 * (1 - t); s.chest[0] = c } }
    }
    case 'crossbow': {
      const low: Six = [.2, -.6, .6, -.6, -.2, 0], aim: Way = (s, t) => { put(s.prop, [.32, -.02, .38, 0, wave(t) * .012, 0]); s.lh = onProp([Math.abs(grip) * 1.5, -.02, 0]); put(s.chest, [.55, -.05, 0]); s.head[2] = .16 }
      return { rest: (s, t) => { put(s.prop, low); s.prop[1] += wave(t) * .02; s.lh = onProp([Math.abs(grip) * 1.4, -.02, 0]) }, ready: aim, kick: true, hit: (s, t) => { aim(s, t); const k = t < STRIKE ? 0 : ((1 - t) / (1 - STRIKE)) ** 2.4; s.prop[0] -= .32 * k; s.prop[4] += .32 * k; s.chest[1] += .16 * k; s.hips[0] -= .1 * k
        // Then he steps into the stirrup and draws the string again.
        const reload = clamp((t - .62) / .1) * clamp((1 - t) / .1); s.prop[4] -= .9 * reload; s.prop[1] -= .35 * reload; s.chest[1] -= .3 * reload; s.head[1] -= .3 * reload } }
    }
    case 'staff': case 'lantern': case 'banner': {
      const high = carry !== 'staff', at: Six = [.42, carry === 'banner' ? -.45 : high ? -.05 : -.5, carry === 'banner' ? .55 : 1.15, 0, Math.PI / 2 - .06, 0], other: Way = (s, t) => { s.lh = carry === 'banner' ? onProp([-Math.abs(grip), 0, 0]) : free([.12, -.8 + wave(t) * .02, -1.2]) }
      const rest: Way = (s, t) => { put(s.prop, at); s.prop[4] += wave(t) * .02; other(s, t) }
      return { rest, ready: (s, t) => { rest(s, t); if (!high) { put(s.prop, [.5, -.3, .9, 0, 1.15 + wave(t) * .04, 0]); s.lh = free([.45, -.35, -.9]) } },
        hit: (s, t) => { rest(s, t); const p = track(t, beats([at, [.05, at[1] + .55, 1.1, .1, 2.0, 0], [.85, at[1] + .2, .5, 0, .75, 0], [.8, at[1] + .15, .5, 0, .8, 0]])); put(s.prop, p); if (carry !== 'banner') { const [x, y] = track(t, beats([[.12, -.8], [.1, .1], [.9, .1], [.85, .05]])); s.lh = free([x, y, -.7]) } lunge(s, t, [[0, 0], [-.12, .02], [.2, -.12], [.18, -.12]], [[0, 0, 0], [.4, .2, 0], [-.35, -.26, 0], [-.3, -.22, 0]], .4) },
        cast: (s, t) => { rest(s, t); const [y, pitch, ly, hy, chest] = track(t, [[0, [at[1], at[4], -.8, 0, 0]], [.3, [at[1] + .85, 1.52, .75, .08, .3], 'o'], [.38, [at[1] + .88, 1.52, .78, .08, .32]], [STRIKE, [at[1] - .3, 1.5, .3, -.24, -.24], 'i'], [.72, [at[1] - .3, 1.5, .35, -.22, -.2]], [1, [at[1], at[4], -.8, 0, 0]]]); s.prop[1] = y; s.prop[4] = pitch; if (carry !== 'banner') s.lh = free([.4, ly, -1.1]); s.hips[1] += hy; s.chest[1] = chest; s.head[1] = chest * .8; s.jaw = .3 } }
    }
    case 'throw': {
      const held: Six = [.32, -.45, 1.25, 0, .2, 0]
      return { rest: (s, t) => { put(s.prop, [.12, -.8, 1.3, 0, .2, 0]); s.lh = free([.06, -.9 + wave(t) * .02, -1.25]) }, ready: (s, t) => { put(s.prop, held); s.prop[1] += Math.max(0, wave(t)) * .12; s.lh = free([.5, -.2, -1]) },
        hit: (s, t) => { const p = track(t, beats([held, [-.55, .55, 1.6, .6, .8, 0], [.85, .35, .3, -.3, -.2, 0], [.35, -.6, -1.1, -1, -.8, 0]])); put(s.prop, p); s.gone = t > STRIKE && t < .86; const [lx, ly] = track(t, beats([[.5, -.2], [.85, .3], [.1, -.4], [.0, -.5]])); s.lh = free([lx, ly, -1.1]); s.rp = [-.4, .3, .8]; lunge(s, t, [[0, 0], [-.2, .0], [.3, -.12], [.3, -.14]], [[.1, 0, 0], [1.05, .22, .1], [-.5, -.22, 0], [-.85, -.34, 0]], .8) } }
    }
    case 'fists': case 'claws': {
      const wild = carry === 'claws', out = wild ? 1.35 : 1.0, hold: Way = (s, t) => { s.rh = free([wild ? .55 : .5, (wild ? -.2 : -.18) + wave(t) * .04, out]); s.lh = free([wild ? .55 : .62, (wild ? -.2 : -.12) + wave(t, .3) * .04, -out]); s.hips[1] -= .08; s.chest[1] = -.1; s.jaw = wild ? .25 : 0 }
      const swat = (hand: 1 | -1): Way => (s, t) => {
        const [x, y, z] = track(t, beats(wild ? [[.55, -.2, out * hand], [-.3, .55, 1.9 * hand], [.95, -.05, .1 * hand], [.4, -.65, -1.2 * hand]] : [[.5, -.18, out * hand], [-.25, -.1, 1.4 * hand], [1.08, .02, .1 * hand], [1.0, .0, .12 * hand]]))
        const own = free([x, y, z]), other = free([.42, -.2, -out * .9 * hand]); if (hand > 0) { s.rh = own; s.lh = other } else { s.lh = own; s.rh = other }
        s.jaw = wild ? .3 + .5 * flash(t, .4, .25) : 0; lunge(s, t, [[0, -.08], [-.14, -.1], [.32, -.18], [.3, -.18]], [[0, -.1, 0], [.8 * hand, .06, 0], [-.6 * hand, -.24, 0], [-.7 * hand, -.24, 0]], .55)
      }
      return { rest: (s, t) => { s.rh = free([.1, -.86 + wave(t) * .02, 1.35]); s.lh = free([.1, -.86 + wave(t, .1) * .02, -1.35]) }, ready: hold, hit: swat(1), hit2: swat(-1),
        // Both hands come down like a hammer.
        hit3: (s, t) => { const [x, y, z] = track(t, beats([[.5, -.2, out], [-.05, 1.0, .5], [.8, -.35, .3], [.7, -.8, .35]])); s.rh = free([x, y, z]); s.lh = free([x, y, -z]); s.rp = [-.3, .4, .9]; s.lp = [-.3, .4, -.9]; s.jaw = .7 * flash(t, .42, .3); lunge(s, t, [[0, -.08], [-.1, .14], [.3, -.42], [.3, -.46]], [[0, -.1, 0], [0, .42, 0], [0, -.62, 0], [0, -.72, 0]], .4) },
        cast: (s, t) => { const k = track(t, [[0, [0]], [.3, [1], 'o'], [.75, [1]], [1, [0]]])[0]; s.rh = free([lerp(.5, .1, k), lerp(-.2, .15, k) + wave(t * 8) * .1 * k, lerp(out, 2, k)]); s.lh = free([lerp(.5, .1, k), lerp(-.2, .15, k) - wave(t * 8) * .1 * k, -lerp(out, 2, k)]); s.chest[1] = .35 * k; s.head[1] = .4 * k; s.jaw = k } }
    }
    case 'palms': {
      const hold: Way = (s, t) => { s.rh = free([.62, -.12 + wave(t) * .03, .35]); s.lh = free([.5, -.32 + wave(t, .2) * .03, -.35]); put(s.prop, [.95, -.05 + wave(t) * .05, 0, t * 6.28, 0, 0]) }
      return { rest: (s, t) => { s.rh = free([.3, -.6 + wave(t) * .02, .12]); s.lh = free([.3, -.6 + wave(t) * .02, -.12]); s.prop = [...AWAY] }, ready: hold,
        hit: (s, t) => { const [x, y, z] = track(t, beats([[.6, -.12, .35], [.0, -.1, 1.1], [1.05, .1, .2], [1.0, .08, .22]])); s.rh = free([x, y, z]); s.lh = free([x, y - .05, -z]); put(s.prop, [x + .25, y, 0, 0, 0, 0]); s.gone = t > STRIKE; lunge(s, t, [[0, 0], [-.16, -.06], [.34, -.2], [.32, -.2]], [[0, 0, 0], [0, .22, 0], [0, -.26, 0], [0, -.22, 0]], .7) },
        cast: (s, t) => { const k = track(t, [[0, [0]], [.35, [1], 'o'], [.75, [1]], [1, [0]]])[0]; s.rh = free([lerp(.6, .1, k), lerp(-.1, 1.02, k), lerp(.35, .7, k)]); s.lh = free([lerp(.5, .1, k), lerp(-.3, 1.02, k), -lerp(.35, .7, k)]); put(s.prop, [.15, 1.35 * k, 0, t * 9, 0, 0]); s.chest[1] = .2 * k; s.head[1] = .5 * k } }
    }
    case 'drum': {
      const beat = (hand: 1 | -1, shift: number): Way => (s, t) => { const u = (t * 2 + shift) % 1, y = u < .6 ? Math.sin(u / .6 * Math.PI / 2) * .5 : (1 - ease((u - .6) / .4)) * .5, six: Six = [.55, -.35 + y, .75 * hand, -.35 * hand, .15 + y * 1.3, 0]; if (hand > 0) put(s.prop, six); else put(s.off, six) }
      const both: Way = (s, t) => { beat(1, 0)(s, t); beat(-1, .5)(s, t); s.lh = onOff(); s.chest[1] = .1; s.head[1] = .1 * Math.cos(t * Math.PI * 4) }
      return { rest: both, ready: both, hit: (s, t) => { const p = track(t, beats([[.55, -.3, .75, -.35, .3, 0], [.2, .75, 1.1, 0, 1.6, 0], [.62, -.4, .45, -.3, -.1, 0], [.6, -.35, .45, -.3, 0, 0]])); put(s.prop, p); put(s.off, [p[0], p[1], -p[2], -p[3], p[4], 0]); s.lh = onOff(); s.jaw = .5; lunge(s, t, [[0, 0], [0, .06], [.05, -.16], [.05, -.16]], [[0, 0, 0], [0, .3, 0], [0, -.12, 0], [0, -.1, 0]], 0) } }
    }
    case 'load': {
      // Something heavy over the head: a boulder, a log, a barrel.
      const up: Six = [.05, .95, 0, 0, 0, 0], hold: Way = s => { s.rh = onProp([0, -.02, .16]); s.lh = onProp([0, -.02, -.16]); s.rp = [-.3, .1, 1]; s.lp = [-.3, .1, -1] }
      return { rest: (s, t) => { put(s.prop, up); s.prop[1] += wave(t) * .02; hold(s, t); s.chest[1] = .08 }, ready: (s, t) => { put(s.prop, up); hold(s, t); s.chest[1] = .1; s.hips[1] -= .1 },
        hit: (s, t) => { put(s.prop, track(t, beats([up, [-.5, .85, 0, 0, .5, 0], [.8, .7, 0, 0, -.3, 0], [.7, -.3, 0, 0, -.8, 0]]))); hold(s, t); s.gone = t > STRIKE && t < .88; lunge(s, t, [[0, 0], [-.22, -.12], [.3, -.12], [.3, -.2]], [[0, .1, 0], [0, .5, 0], [0, -.35, 0], [0, -.5, 0]], .9) } }
    }
    case 'horn': {
      const low: Six = [.25, -.6, .7, -.4, .1, 0], mouth: Six = [.42, .28, .12, .1, .28, 0]
      return { rest: (s, t) => { put(s.prop, low); s.prop[1] += wave(t) * .02; s.lh = free([.06, -.9, -1.25]) }, ready: (s, t) => { put(s.prop, low); s.lh = free([.3, -.5, -1.1]) }, hit: chop(spare),
        cast: (s, t) => { const k = track(t, [[0, [0]], [.25, [1], 'o'], [.8, [1]], [1, [0]]])[0]; put(s.prop, low.map((v, i) => lerp(v, mouth[i], k))); s.lh = k > .5 ? onProp([.18, 0, 0]) : free([.3, -.5, -1.1]); s.chest[1] = .34 * k; s.head[1] = .3 * k; s.hips[0] += .1 * k } }
    }
  }
}

interface Pace { long: number; high: number; planted: number; bob: number; roll: number; twist: number; lean: number; nod: number; limp?: number; wide?: number }
const PACES: Record<Exclude<Gait, 'glide' | 'sit'>, Pace> = {
  stroll: { long: .95, high: .3, planted: .6, bob: .05, roll: .04, twist: .24, lean: .06, nod: .03 }, march: { long: 1, high: .5, planted: .62, bob: .055, roll: .025, twist: .16, lean: .02, nod: .02 },
  scuttle: { long: 1.15, high: .5, planted: .5, bob: .1, roll: .12, twist: .34, lean: .3, nod: .1, wide: 1.25 }, stomp: { long: .9, high: .5, planted: .66, bob: .09, roll: .13, twist: .26, lean: .1, nod: .06, wide: 1.2 },
  shamble: { long: .72, high: .2, planted: .66, bob: .06, roll: .13, twist: .16, lean: .24, nod: .12, limp: .4 }, sneak: { long: 1.1, high: .4, planted: .6, bob: .06, roll: .05, twist: .2, lean: .42, nod: .03 },
  swagger: { long: .95, high: .32, planted: .6, bob: .07, roll: .1, twist: .36, lean: -.04, nod: .06, wide: 1.15 },
}
const cache = new Map<string, Rig>()
/** Everybody of the same build shares one skeleton and its motions. */
/** A motion that only one body knows: a stroke of the axe, a bow. It starts out from a stance: as he stands about, with a foe in front, or on
 *  the way. */
export interface Own { frames: number; seconds: number; loop?: boolean; from?: 'calm' | 'set' | 'walk' | 'run'; way(s: Stand, t: number): void }
export type Owns = Partial<Record<ClipName, Own>>
export function biped(build: Build, own?: Owns): Rig {
  if (own) return twoLegged(build, own)
  const key = JSON.stringify(build); let rig = cache.get(key)
  if (!rig) cache.set(key, rig = twoLegged(build))
  return rig
}
export const lengths = (b: Build) => ({ hip: b.hip ?? .52, wide: b.wide ?? .085, thigh: b.thigh ?? .25, shin: b.shin ?? .23, ankle: b.ankle ?? .07, waist: b.waist ?? .09, shoulder: b.shoulder ?? [0, .26, .17] as Vec, neck: b.neck ?? [.01, .33, 0] as Vec, arm: b.arm ?? .19, fore: b.fore ?? .21 })
function twoLegged(build: Build, own: Owns = {}): Rig {
  const { hip, wide, thigh, shin, ankle, waist, shoulder, neck, arm, fore } = lengths(build), { gait = 'stroll', feet = [.3, .22], hunch = 0, knee = 1, pack = [-shoulder[2] * .75, shoulder[1] * .92, 0], tail = [-wide * 1.1, -.01, 0], train } = build
  const style = styleOf(build), H = thigh + shin, L = arm + fore, S = shoulder[2], C = waist + shoulder[1], floats = gait === 'glide', sits = gait === 'sit'
  const rest = (): Stand => ({ hips: [0, 0, 0, 0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], right: [-feet[1], 0, feet[0], 0, .28], left: [feet[1], 0, -feet[0], 0, -.2], prop: [...AWAY], off: [...AWAY], rh: onProp(), lh: free([.08, -.85, -1.25]), rp: [-.5, -.7, .55], lp: [-.5, -.7, -.55], pack: [0, 0, 0], tail: [0, 0, 0], jaw: 0, gone: false, bare: false })
  const solve = (s: Stand, before?: Stand): Body => {
    const pose = new Body(BIPED), hips: Vec = [s.hips[0] * H, hip + s.hips[1] * H, s.hips[2] * H], around = turn(s.hips[3], s.hips[4], s.hips[5]), bent = turn(s.chest[0], s.chest[1] - hunch, s.chest[2])
    pose.put(HIPS, hips, around)
    pose.hang(CHEST, HIPS, [0, waist, 0], bent)
    const down = Math.abs(s.hips[4]) > .9 || Math.abs(s.hips[5]) > .9
    if (down) pose.hang(HEAD, CHEST, neck, turn(s.head[0], s.head[1], s.head[2])); else pose.put(HEAD, pose.spot(CHEST, neck), turn(s.head[0] + s.chest[0] * .12 + s.hips[3], s.head[1] + (s.chest[1] - hunch) * .22, s.head[2]))
    pose.hang(JAW, HEAD, [0, 0, 0], turn(0, -s.jaw * .55))
    // Cloak and tail come after the body: what it did a moment ago is what they do now.
    const lagY = before ? before.chest[0] + before.hips[3] - s.chest[0] - s.hips[3] : 0, lagX = before ? (s.hips[0] - before.hips[0]) * 1.8 - (s.chest[1] - before.chest[1]) * .8 : 0, lagUp = before ? (before.hips[1] - s.hips[1]) * 1.6 : 0
    pose.hang(PACK, CHEST, pack, turn(s.pack[0] + lagY * .8, s.pack[1] - Math.max(-.12, Math.min(1.1, lagX + lagUp * .6)) + (s.chest[1] - hunch) * -.55, s.pack[2]))
    if (train) pose.hang(TAIL, PACK, train, turn(s.tail[0] + lagY * .5, s.tail[1] - Math.max(-.2, Math.min(1.1, lagX * 1.3 + lagUp)), s.tail[2])); else pose.hang(TAIL, HIPS, tail, turn(s.tail[0] + lagY * .7, s.tail[1] - lagUp * .8, s.tail[2]))
    for (const [side, foot] of [[0, s.right], [1, s.left]] as const) {
      const z = side ? -1 : 1, tilt = turn(foot[4], foot[3]), heel: Vec = plus([foot[0] * H, foot[1] * H, foot[2] * H], spun(tilt, [0, ankle, 0]))
      const end = pose.limb(LEG[side], SHIN[side], pose.spot(HIPS, [0, -.02, wide * z]), heel, spun(around, [knee, .08, (sits ? .5 : .16) * z]), thigh, shin)
      pose.put(FOOT[side], end, tilt)
    }
    const middle: Vec = [hips[0], hips[1] + C, hips[2]], place = (six: Six): [Vec, Quat] => [plus(middle, [six[0] * L, six[1] * L, six[2] * S]), turn(six[3], six[4], six[5])]
    const held: [Vec, Quat][] = [place(s.prop), place(s.off)]
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1, { on, at } = side ? s.lh : s.rh
      const own = on === 'body' ? plus(middle, [at[0] * L, at[1] * L, at[2] * S]) : on === 'chest' ? pose.spot(CHEST, [at[0] * L, shoulder[1] + at[1] * L, at[2] * S]) : (([p, q]) => plus(p, spun(q, at)))(held[on === 'prop' ? 0 : 1])
      const end = pose.limb(ARM[side], HAND[side], pose.spot(CHEST, [shoulder[0], shoulder[1], S * z]), own, spun(pose.turned(CHEST), side ? s.lp : s.rp), arm, fore)
      // Whoever cannot reach his weapon has it come to his hand instead.
      if ((on === 'prop' || on === 'off') && side === (on === 'prop' ? 0 : 1)) { const k = on === 'prop' ? 0 : 1, [p, q] = held[k]; held[k] = [plus(p, [end[0] - own[0], end[1] - own[1], end[2] - own[2]]), q] }
    }
    pose.put(PROP, ...held[0]); pose.put(OFF, ...held[1])
    if (s.gone || s.prop[1] < -50) pose.hide(PROP); if (s.off[1] < -50) pose.hide(OFF)
    return pose
  }
  /** `seconds` tells how long the motion takes, so that cloaks know how far behind they are. */
  const make = (seconds: number, round: boolean, ...ways: (Way | undefined)[]) => {
    const stand = (t: number) => { const s = rest(); for (const way of ways) way?.(s, t); if (floats) hover(s, t); if (sits) astride(s); return s }
    return (t: number) => solve(stand(t), stand(round ? (t - .09 / seconds + 1) % 1 : Math.max(0, t - .09 / seconds)))
  }
  const hover: Way = (s, t) => { s.hips[1] += .16 + wave(t) * .05; put(s.right, [-.3, .34, feet[0] * .5, -.9, 0]); put(s.left, [-.36, .3, -feet[0] * .5, -.9, 0]) }
  const astride = (s: Stand) => { s.hips[1] = 0; s.hips[0] = 0; put(s.right, [.12, (hip - H * .62) / H, 1.02, .1, .3]); put(s.left, [.12, (hip - H * .62) / H, -1.02, .1, -.3]) }
  const breath: Way = (s, t) => { s.hips[1] += wave(t * 2) * .012 - .02; s.hips[2] += wave(t) * .035; s.hips[5] += wave(t) * .02; s.chest[1] -= wave(t * 2) * .025; s.chest[2] -= wave(t) * .03; s.head[0] += track(t, [[0, [0]], [.15, [0]], [.25, [.4]], [.42, [.4]], [.55, [-.3]], [.75, [-.3]], [.88, [0]], [1, [0]]])[0]; s.pack[1] += wave(t * 2) * .02; s.tail[1] += wave(t * 2, .2) * .06; s.tail[0] += wave(t, .3) * .1 }
  const brace: Way = (s, t) => { s.hips[1] += -.1 + Math.abs(wave(t)) * .035; s.hips[2] += wave(t) * .03; put(s.right, [-.34, 0, feet[0] * 1.15, 0, .45]); put(s.left, [.32, 0, -feet[0] * 1.1, 0, -.12]); s.chest[1] -= .06; s.tail[1] += wave(t) * .08 }
  const pace = PACES[gait === 'glide' || gait === 'sit' ? 'stroll' : gait]
  const going = (run: number): Way => (s, t) => {
    const { limp = 0 } = pace, long = run ? 1.75 : pace.long, high = run ? .62 : pace.high, planted = run ? .34 : pace.planted, z = feet[0] * (pace.wide ?? 1) * (run ? .7 : .85)
    const r = step(t, long, high, planted), l = step(t + .5, long * (1 - limp * .4), high * (1 - limp), planted), swing = Math.cos(t * Math.PI * 2), lean = run ? .34 + pace.lean * .4 : pace.lean, bob = run ? .11 : pace.bob
    put(s.right, [r[0], r[1], z, r[2], .06]); put(s.left, [l[0], l[1], -z, l[2], -.06])
    s.hips[1] += (run ? -.1 : -.07) - bob * Math.cos((t - planted / 2) * Math.PI * 4) - limp * .06 * (wave(t) + 1); s.hips[2] += wave(t) * (run ? .03 : .06); s.hips[3] += -(run ? .2 : pace.twist * .55) * swing; s.hips[4] -= lean * .5; s.hips[5] += wave(t) * pace.roll * (run ? .7 : 1)
    s.chest[0] += (run ? .5 : pace.twist * 1.3) * swing; s.chest[1] -= lean * .5; s.chest[2] -= wave(t) * pace.roll * 1.5; s.head[1] += lean * .4 + Math.cos((t - .1) * Math.PI * 4) * pace.nod; s.head[2] += wave(t) * pace.roll * .6
    // Free hands swing against the legs, whatever is carried nods along.
    const reach = run ? .62 : .42, lift = run ? .32 : .12
    if (s.rh.on === 'body') s.rh = free([s.rh.at[0] - reach * swing + (run ? .12 : 0), s.rh.at[1] + lift * (1 - swing) * .6 + (run ? .12 : 0), s.rh.at[2] * (run ? .95 : 1)])
    if (s.lh.on === 'body') s.lh = free([s.lh.at[0] + reach * swing + (run ? .12 : 0), s.lh.at[1] + lift * (1 + swing) * .6 + (run ? .12 : 0), s.lh.at[2] * (run ? .95 : 1)])
    const nod = Math.cos((t - .2) * Math.PI * 4), much = run ? 2 : 1
    s.prop[1] += nod * .035 * much; s.off[1] += nod * .03 * much; s.prop[4] += nod * .05 * much; s.prop[0] -= swing * .07 * much; s.off[0] += swing * .05 * much
    s.pack[1] -= (run ? .62 : .14) + Math.cos((t - .12) * Math.PI * 4) * .07 * much; s.pack[0] += swing * .1; s.tail[1] -= (run ? .3 : .08) + nod * .1 * much; s.tail[0] -= swing * .24
    if (run) s.jaw += .2
  }
  const flail: Way = (s, t) => {
    s.chest[1] = .2 + wave(t) * .2; s.chest[0] = wave(t, .3) * .4; s.head[1] = -.2 + wave(t, .2) * .25; s.jaw = .9
    put(s.right, [.3 + wave(t) * .5, .3 + wave(t, .25) * .25, feet[0] * 2, -.6, .2]); put(s.left, [.05 - wave(t, .1) * .5, .4 - wave(t, .3) * .25, -feet[0] * 2.1, -.6, -.2])
    s.rh = limp_([.3 + wave(t, .2) * .5, .55 + wave(t) * .4, 1.9]); s.lh = limp_([.2 - wave(t, .05) * .5, .6 + wave(t, .6) * .4, -1.9]); s.rp = [-.4, -.4, .8]; s.lp = [-.4, -.4, -.8]; s.pack[1] = -.9 + wave(t * 2) * .3; s.tail[1] = -.6 + wave(t * 2, .3) * .3
    if (s.prop[1] > -50) put(s.prop, [.5, .6 + wave(t) * .3, 1.9, .6 + wave(t) * .4, .5 + wave(t, .2) * .5, 0]), s.rh = onProp()
    if (s.off[1] > -50) put(s.off, [.4, .5 + wave(t, .4) * .3, -1.9, -.6, .3, .3]), s.lh = onOff()
  }
  const limp_ = limp
  /** Weapons slip out of the hands and come to lie flat on the ground. */
  const dropped = (s: Stand, t: number, x: number, z: number, from = .3) => {
    const u = clamp((t - from) / .32), fall = u * u, ground = -(hip + C + s.hips[1] * H) / L + .1
    if (s.prop[1] > -50) { const [px, py, pz, a, p, r] = s.prop; put(s.prop, [lerp(px, x, u), lerp(py, ground, fall) + Math.sin(u * Math.PI) * .25, lerp(pz, z, u), lerp(a, 1.1, u), lerp(p, 0, u) + Math.sin(u * Math.PI) * .6, lerp(r, 1.5, u)]); s.rh = limp([.3, -.7, 1.3]) }
    if (s.off[1] > -50) { const [px, py, pz, a, p, r] = s.off; put(s.off, [lerp(px, x * .4, u), lerp(py, ground, fall) + Math.sin(u * Math.PI) * .2, lerp(pz, -z - .4, u), lerp(a, -.7, u), lerp(p, 1.5, u), lerp(r, 0, u)]); s.lh = limp([.2, -.7, -1.4]) }
  }
  const low = -(hip - Math.max(.1, S * .62)) / H
  // Thrown on his back by a blow: the feet stay, the head goes back, he bounces once.
  const back: Way = (s, t) => {
    const [x, y, p, chest, head] = track(t, [[0, [0, 0, 0, 0, 0]], [.12, [-.22, .04, .3, .3, .5], 'o'], [.46, [-1.0, low, 1.5, .1, -.2], 'i'], [.56, [-1.06, low + .14, 1.42, -.12, .2], 'o'], [.68, [-1.1, low, 1.52, .06, -.1], 'i'], [1, [-1.1, low, 1.54, .05, 0]]])
    s.hips[0] = x; s.hips[1] = y; s.hips[4] = p; s.chest[1] = chest; s.head[1] = head; const u = ease(clamp(t / .5)), kick = Math.sin(clamp((t - .15) / .45) * Math.PI)
    put(s.right, [lerp(-feet[1], -.1, u) + .1, .06 + kick * .55, feet[0] * 1.5, .5 + kick, .5]); put(s.left, [lerp(feet[1], .05, u) - .18, .05 + kick * .75, -feet[0] * 1.3, .5 + kick, -.4]); s.jaw = 1 - t * .6
    s.rh = limp(track(t, [[0, [.3, -.4, 1.3]], [.3, [.7, .4, 1.6]], [.55, [-.1, .3, 2.1]], [1, [-.2, .2, 2.1]]]) as unknown as Vec); s.lh = limp(track(t, [[0, [.3, -.4, -1.3]], [.3, [.6, .6, -1.5]], [.6, [-.1, .75, -1.7]], [1, [-.2, .7, -1.8]]]) as unknown as Vec); dropped(s, t, .9, 1.8)
  }
  // The knees give way, then he falls on his face.
  const front: Way = (s, t) => {
    const knees = -(hip - shin * .5 - ankle) / H * .62, [x, y, p, chest, head] = track(t, [[0, [0, 0, 0, 0, 0]], [.1, [.02, .02, .12, .2, .4], 'o'], [.36, [-.1, knees, 0, -.25, -.5], 'i'], [.5, [-.08, knees, -.12, -.5, -.6]], [.72, [.5, low, -1.5, 0, .3], 'i'], [.8, [.52, low + .05, -1.45, .1, .2]], [1, [.52, low, -1.52, .02, .15]]])
    s.hips[0] = x; s.hips[1] = y; s.hips[4] = p; s.chest[1] = chest; s.head[1] = head; const u = ease(clamp((t - .08) / .3)); put(s.right, [lerp(-feet[1], -.72, u), .1 * u, feet[0] * 1.1, -1.35 * u, .1]); put(s.left, [lerp(feet[1], -.62, u), .1 * u, -feet[0] * 1.1, -1.35 * u, -.1]); s.jaw = .6 * (1 - t)
    s.rh = limp(track(t, [[0, [.3, -.4, 1.2]], [.36, [.2, -.8, 1.3]], [.7, [.4, .5, 1.6]], [1, [.2, .7, 1.5]]]) as unknown as Vec); s.lh = limp(track(t, [[0, [.3, -.4, -1.2]], [.36, [.4, -.3, -.4]], [.7, [.3, .2, -1.5]], [1, [.1, -.6, -1.5]]]) as unknown as Vec); dropped(s, t, 1.3, 1.5, .26)
  }
  // Spun round by a blow from the side.
  const side: Way = (s, t) => {
    const [x, y, z, yaw, roll, chest] = track(t, [[0, [0, 0, 0, 0, 0, 0]], [.14, [-.1, .06, .1, .9, -.15, .8], 'o'], [.5, [-.35, low * .9, .62, 2.5, 1.35, .3], 'i'], [.6, [-.38, low + .12, .66, 2.7, 1.45, .1]], [.72, [-.4, low, .7, 2.75, 1.5, 0], 'i'], [1, [-.4, low, .7, 2.75, 1.5, 0]]])
    put(s.hips, [x, y, z, yaw, 0, roll]); s.chest[0] = chest; s.head[1] = -.2; const c = Math.cos(yaw), n = Math.sin(yaw), u = ease(clamp(t / .55)), at = (ax: number, az: number): [number, number] => [x + ax * c - az * n, z + ax * n + az * c], [rx, rz] = at(-.15, lerp(feet[0], -.92, u)), [lx, lz] = at(.3, lerp(-feet[0], -.86, u))
    put(s.right, [rx, .06 + Math.sin(u * Math.PI) * .3, rz, -.4 * u, yaw]); put(s.left, [lx, .1 + Math.sin(u * Math.PI) * .5, lz, -.4 * u, yaw]); s.jaw = .7 * (1 - t)
    s.rh = limp(track(t, [[0, [.3, -.4, 1.2]], [.3, [.6, .3, 1.8]], [1, [.7, .1, .6]]]) as unknown as Vec); s.lh = limp(track(t, [[0, [.3, -.4, -1.2]], [.3, [.2, .5, -1.9]], [1, [.5, .3, -.9]]]) as unknown as Vec); dropped(s, t, .2, 2.4, .2)
  }
  const calm = style.rest, set = style.ready
  const clips: Rig['clips'] = {
    idle: loop(40, make(3.4, true, calm, breath)), guard: loop(16, make(.95, true, brace, set)), walk: loop(24, make(.9, true, calm, floats || sits ? undefined : going(0))), run: loop(18, make(.55, true, calm, floats || sits ? undefined : going(1))),
    air: loop(14, make(.7, true, set, flail)),
    stun: loop(28, make(1.6, true, set, (s, t) => { s.hips[2] += wave(t) * .16; s.hips[0] += wave(t * 2, .1) * .07; s.hips[1] -= .1; s.hips[5] = wave(t) * .13; s.chest[1] = -.24 + wave(t, .25) * .12; s.chest[2] = wave(t, .1) * .2; s.head[1] = -.35 + wave(t * 2) * .1; s.head[2] = wave(t, .35) * .4; s.head[0] = wave(t, .1) * .4; s.prop[4] -= .7; s.prop[1] -= .3; s.off[1] -= .25; s.off[4] += .3; if (s.rh.on === 'body') s.rh = free([.2, -.8, 1.2]); if (s.lh.on === 'body') s.lh = free([.35 + wave(t) * .1, -.05, -.7]); s.jaw = .5 })),
    cheer: loop(20, make(.8, true, set, (s, t) => { const up = Math.abs(wave(t)), hop = Math.max(0, wave(t * 2 - .1)) * .16; s.hips[1] += hop - .04; put(s.right, [-.1, hop, feet[0] * 1.2, 0, .3]); put(s.left, [.1, hop, -feet[0] * 1.2, 0, -.3]); s.chest[1] = .16 + up * .12; s.head[1] = .3; s.jaw = .4 + up * .6
      if (s.prop[1] > -50 && s.rh.on === 'prop') { put(s.prop, [.15, .75 + up * .35, .9, 0, 1.35 + wave(t) * .25, 0]); if (s.lh.on === 'prop') s.lh = free([.1, .7 + up * .3, -1.1]) } else s.rh = free([.1, .65 + up * .4, 1.1])
      if (s.off[1] > -50) { put(s.off, [.1, .6 + Math.abs(wave(t, .25)) * .3, -1.2, -.4, .3, 0]); s.lh = onOff() } else if (s.lh.on === 'body') s.lh = free([.1, .6 + Math.abs(wave(t, .25)) * .4, -1.1]) })),
    hit: once(style.kick ? 24 : 26, make(.8, false, brace, set, style.hit)),
    hurt: once(14, make(.4, false, set, (s, t) => { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * Math.PI / 2); s.hips[0] -= .22 * k; s.hips[1] -= .12 * k; s.chest[1] += .42 * k; s.chest[0] += .5 * k; s.head[1] += .5 * k; s.head[0] -= .4 * k; s.jaw = k; s.left[0] -= .12 * k; s.right[0] -= .2 * k; s.prop[4] += .5 * k; s.prop[1] -= .15 * k; if (s.rh.on === 'body') s.rh = free([.2, -.3, 1.6]); if (s.lh.on === 'body') s.lh = free([.2, -.2, -1.7]) })),
    block: once(12, make(.4, false, brace, set, (s, t) => { const k = Math.sin(Math.min(1, t * 1.15) * Math.PI) ** .6; s.hips[1] -= .14 * k; s.hips[0] -= .12 * k; s.chest[1] -= .1 * k; if (s.off[1] > -50) { s.off[0] += .1 * k; s.off[1] += .34 * k; s.off[4] += .2 * k } else if (s.prop[1] > -50) put(s.prop, s.prop.map((v, i) => lerp(v, [.62, .2, .6, -1.3, .35, 0][i], k))) })),
    shout: once(28, make(1.1, false, brace, set, (s, t) => { const k = track(t, [[0, [0]], [.2, [-.4]], [.36, [1], 'o'], [.8, [1]], [1, [0]]])[0], shake = wave(t * 9) * .05 * Math.max(0, k); s.hips[1] += .06 * k; s.chest[1] = .32 * k + shake; s.head[1] = .42 * k + shake; s.jaw = Math.max(0, k); if (s.prop[1] > -50 && s.rh.on === 'prop' && s.lh.on !== 'prop') put(s.prop, s.prop.map((v, i) => lerp(v, [.0, .1, 1.95, .9, .5, 0][i], Math.max(0, k)))); else if (s.rh.on === 'body') s.rh = free([lerp(.3, -.05, k), lerp(-.5, .0, k), lerp(1.2, 1.9, k)]); if (s.lh.on === 'body') s.lh = free([lerp(.3, -.05, k), lerp(-.5, .0, k), -lerp(1.2, 1.9, k)]) })),
    leap: once(20, make(.7, false, set, (s, t) => {
      const [hy, pitch, rx, ry, lx, ly, chest] = track(t, [[0, [-.32, -.3, -.3, 0, .25, 0, -.4]], [.14, [.06, .1, -.6, .05, -.2, .2, .15], 'o'], [.5, [.08, .06, -.25, .6, .4, .7, .3]], [.84, [0, -.12, .3, .3, .5, .2, -.1]], [.92, [-.46, -.2, -.3, 0, .45, 0, -.55], 'i'], [1, [-.14, -.05, -.3, 0, .35, 0, -.15]]])
      const swung = rest(); set(swung, 0); (style.hit3 ?? style.hit)(swung, t < .84 ? Math.min(.35, t * .5) : .35 + (t - .84) / .16 * .3); s.prop = swung.prop; s.off = swung.off; s.rh = swung.rh; s.lh = swung.lh; s.chest[0] = swung.chest[0]
      s.hips[1] += hy; s.hips[4] = pitch; s.chest[1] = chest; put(s.right, [rx, ry, feet[0], ry > .05 ? -.6 : 0, 0]); put(s.left, [lx, ly, -feet[0], ly > .05 ? -.6 : 0, 0]); s.jaw = .7; s.pack[1] = track(t, [[0, [0]], [.2, [.1]], [.6, [-1.1]], [1, [0]]])[0]
    })),
    rise: once(22, make(.8, false, set, (s, t) => { const lying = rest(); set(lying, 0); back(lying, 1); const u = ease(clamp(t / .55)), crouch = track(t, [[0, [low, 1.5]], [.5, [-.45, -.2]], [.7, [-.42, -.3]], [1, [0, 0]]]); s.hips[1] = crouch[0]; s.hips[4] = crouch[1]; s.hips[0] = lerp(-1.1, 0, u); s.chest[1] = -.35 * Math.sin(clamp(t) * Math.PI); for (const k of ['right', 'left'] as const) s[k] = s[k].map((v, i) => lerp(lying[k][i], v, u)) as Foot; if (t < .5) { s.lh = limp([-.3, -.6, -1.5]); if (s.rh.on === 'body') s.rh = limp([-.3, -.6, 1.5]) } })),
    die: once(26, make(.95, false, set, back)), die2: once(30, make(1.15, false, set, front)), die3: once(28, make(1, false, set, side)),
    channel: loop(20, make(1.2, true, style.cast ? (s, t) => { set(s, t); style.cast!(s, .33 + .02 * wave(t)) } : set, (s, t) => { s.hips[1] += wave(t) * .02; s.head[1] += .1 })),
    work: loop(18, make(.8, true, (s, t) => { set(s, t); (style.hit3 ?? style.hit)(s, t); s.hips[0] *= .4; s.left[0] = feet[1] })),
  }
  if (style.hit2) clips.hit2 = once(26, make(.8, false, brace, set, style.hit2))
  if (style.hit3) clips.hit3 = once(28, make(.9, false, brace, set, style.hit3))
  if (style.cast) clips.cast = once(28, make(1, false, brace, set, style.cast))
  for (const [name, { frames, seconds, loop: round = true, from = 'calm', way }] of Object.entries(own) as [ClipName, Own][]) clips[name] = (round ? loop : once)(frames, make(seconds, round, from === 'set' ? set : calm, from === 'walk' ? going(0) : from === 'run' ? going(1) : undefined, way))
  return { bones: BIPED, upper: new Set([CHEST, HEAD, JAW, ARM_R, HAND_R, ARM_L, HAND_L, PROP, OFF, PACK, ...train ? [TAIL] : []]), waist: waist * .5, stride: pace.long / pace.planted * H, runs: 1.75 / .34 * H, middle: hip + waist * .8, clips }
}
