// Giants on two legs. They have the bones of everybody else and a few more, but another way to move: a blow is drawn back for long, the
// foot in front comes down with it, the whole weight goes into it and has to be caught again afterwards. A belly swings a moment later
// than the body it hangs on, and shoulder pieces go half the way with the arm.
import type { Model } from '../../scene/cast'
import { ARM, BIPED, Body, type Build, CHEST, clamp, type ClipName, ease, FOOT, HAND, HEAD, HIPS, JAW, type Key, LEG, lengths, lerp, loop, OFF, once, PACK, plus, PROP, type Quat, type Rig, SHIN, spun, step, STRIKE, TAIL, times, track, turn, wave } from '../moves'
import { type Smith, Tailor, type Vec } from '../wear'
import type { Net } from './loom'

export const BELLY = BIPED, CAP = [BIPED + 1, BIPED + 2] as const, GIANT = BIPED + 3
export type Six = [x: number, y: number, z: number, yaw: number, pitch: number, roll: number]
export type Three = [number, number, number]
export type Foot = [x: number, y: number, z: number, tilt: number, yaw: number]
/** Where a hand is. While it lets go of something, only a share `much` of it is still there and the rest at its `other` place beside the body. */
export interface Hold { on: 'prop' | 'off' | 'body' | 'chest'; at: Vec; much?: number; other?: Vec }
/** One posture. Legs are measured in leg lengths, arms in arm lengths from the middle between the shoulders (z in half shoulder widths). */
export interface Stand { hips: Six; chest: Three; head: Three; right: Foot; left: Foot; prop: Six; off: Six; rh: Hold; lh: Hold; rp: Vec; lp: Vec; pack: Three; tail: Three; belly: Three; shrug: [right: number, left: number]; jaw: number; /** How large the thing in his hands is: fire grows between them. */ size: number }
export type Way = (s: Stand, t: number) => void
export type Act = Way | readonly [way: Way, frames: number, seconds: number]
export interface Pace { long: number; high: number; planted: number; sink: number; sway: number; roll: number; twist: number; lean: number; nod: number; limp: number; wide: number }
export interface Habits {
  pace?: Partial<Pace>
  /** How he carries his weapon along the road, and how he holds it before a foe. */
  rest: Way; ready: Way
  /** What he does while he stands about, on top of breathing, and what is his own about his walk and his charge. */
  idle?: Way; walk?: Way; run?: Way
  /** How much his belly swings. */
  fat?: number
  /** How high his hips are when he lies on his back and on his face. */
  lie?: readonly [number, number]
  floats?: boolean
  /** On horseback: his legs hang down at its sides, and the beast does all the walking and falling. */
  sits?: boolean
  acts: Partial<Record<ClipName, Act>>
}
export const onProp = (at: Vec = [0, 0, 0]): Hold => ({ on: 'prop', at }), onOff = (at: Vec = [0, 0, 0]): Hold => ({ on: 'off', at }), free = (at: Vec): Hold => ({ on: 'body', at }), limp = (at: Vec): Hold => ({ on: 'chest', at })
/** The left hand reaches for the shaft and lets go of it again: `k` tells how much it holds. */
export const joins = (s: Stand, at: number, k: number) => { if (k <= 0) return; s.lh = { on: 'prop', at: [at, 0, 0], much: k, other: s.lh.on === 'body' ? s.lh.at : s.lh.other ?? [.3, -.4, -1] } }
/** A hand that stands on the ground like a foot, `x` ahead of the hips; `thick` is how far its wrist is from what it stands on. */
export const planted = (build: Build, thick: number) => { const { hip, thigh, shin, waist, shoulder, arm, fore } = lengths(build), L = arm + fore; return (s: Stand, x: number, z: number, up = 0): Hold => free([x, (thick - hip - waist - shoulder[1] - s.hips[1] * (thigh + shin)) / L + up, z]) }
const put = (into: number[], values: readonly number[]) => { values.forEach((v, k) => { into[k] = v }) }

// ---- how a motion is written down ------------------------------------------------------------------------------
type Part = 'hips' | 'chest' | 'head' | 'right' | 'left' | 'prop' | 'off' | 'rh' | 'lh' | 'jaw' | 'pack' | 'tail' | 'belly' | 'shrug'
/** Keys for the parts of a body. The hips are moved by them, everything else is put where they say. */
export const act = (keys: Partial<Record<Part, readonly Key[]>>, more?: Way): Way => (s, t) => {
  for (const [part, row] of Object.entries(keys) as [Part, readonly Key[]][]) {
    const v = track(t, row)
    if (part === 'hips') v.forEach((n, i) => { s.hips[i] += n }); else if (part === 'rh' || part === 'lh') s[part] = free(v as unknown as Vec); else if (part === 'jaw') s.jaw = v[0]; else put(s[part], v)
  }
  more?.(s, t)
}
type Moments = readonly [stance: readonly number[], back: readonly number[], land: readonly number[], after: readonly number[]]
const further = (a: readonly number[], b: readonly number[], by: number) => a.map((v, i) => v + (b[i] - v) * by)
/** A heavy blow: the stance, drawn back and a little further still, landed, buried in the ground, pulled out again. */
export const heavy = ([stance, back, land, after]: Moments): Key[] => [[0, stance], [.27, further(stance, back, .93), 'o'], [.39, back], [STRIKE, land, 'i'], [.53, after, 'o'], [.7, further(after, stance, .05)], [.86, further(after, stance, .7)], [1, stance]]
/** Power that is gathered slowly and let go all at once: the stance, bent over it, held up high, thrown, and what is left of it. */
export const gather = ([stance, low, high, land, after]: readonly [...Moments, readonly number[]]): Key[] => [[0, stance], [.12, low], [.33, further(low, high, .93)], [.45, high], [.52, land, 'i'], [.6, after, 'o'], [.78, after], [1, stance]]
const each = <T>(parts: Partial<Record<Part, T>>, keys: (v: T) => Key[]) => Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, keys(v as T)])) as Partial<Record<Part, Key[]>>
export const blow = (parts: Partial<Record<Part, Moments>>, more?: Way): Way => act(each(parts, heavy), more)
export const spell = (parts: Partial<Record<Part, readonly [...Moments, readonly number[]]>>, more?: Way): Way => act(each(parts, gather), (s, t) => { const k = Math.min(1, t / .3) * (t < .45 ? 1 : 0), w = wave(t * 19) * .012 * k; s.chest[1] += w; s.hips[1] += w; s.head[1] += w * 2; more?.(s, t) })
/** His feet go round with him when he spins, one after the other. */
export const turning = (s: Stand, lift = .12) => { const a = s.hips[3], c = Math.cos(a), n = Math.sin(a), up = Math.abs(Math.sin(a)); for (const f of [s.right, s.left]) { const [x, , z] = f; f[0] = x * c - z * n; f[2] = x * n + z * c; f[4] += a } s.right[1] += up * lift; s.left[1] += Math.abs(Math.sin(a * 1.5)) * lift }
/** Turns all of him around on the spot, with whatever he holds: for tails, coats and two arms full of steel. */
export const whirl = (build: Build) => {
  const { shoulder, arm, fore } = lengths(build), L = arm + fore, S = shoulder[2]
  return (s: Stand, a: number) => {
    const c = Math.cos(a), n = Math.sin(a), round = (v: number[]) => { const x = v[0] * L, z = v[2] * S; v[0] = (x * c - z * n) / L; v[2] = (x * n + z * c) / S }, hand = (h: Hold): Hold => { if (h.on !== 'body') return h; const at: number[] = [...h.at]; round(at); return free(at as unknown as Vec) }
    s.hips[3] += a; turning(s); for (const six of [s.prop, s.off]) if (six[1] > -50) { round(six); six[3] += a } s.rh = hand(s.rh); s.lh = hand(s.lh)
  }
}
/** Bones that leave the body: they fall from where they were at `start`, hop, roll and come to lie at `to`. Those that ride on the first one go with it. */
export const comesOff = (rig: Rig, names: readonly ClipName[], [bone, ...riders]: readonly number[], start: number, to: Vec, lie: Quat, rolls = 1): Rig => {
  const clips = { ...rig.clips }
  for (const name of names) { const clip = clips[name]; if (clip) clips[name] = { ...clip, at: t => {
    const pose = clip.at(t), u = clamp((t - start) / (.94 - start)); if (!u) return pose
    const then = clip.at(start), from = then.spot(bone, [0, 0, 0]), q = then.turned(bone), hop = u < .42 ? 0 : Math.abs(Math.sin((u - .42) / .58 * Math.PI * 2)) * .22 * (1 - u), drop = u < .42 ? (u / .42) ** 2 : 1, k = ease(u), over = turn(0, -(1 - k) * Math.PI * 2 * rolls * Math.min(1, u * 3))
    pose.put(bone, [lerp(from[0], to[0], 1 - (1 - u) ** 1.6), lerp(from[1], to[1], drop) + hop, lerp(from[2], to[2], u)], times(half(q, lie, clamp(u * 1.6)), u > .02 ? over : turn(0)))
    for (const r of riders) { const p = then.spot(r, [0, 0, 0]), b: Quat = [-q[0], -q[1], -q[2], q[3]]; pose.hang(r, bone, spun(b, [p[0] - from[0], p[1] - from[1], p[2] - from[2]]), times(b, then.turned(r))) }
    return pose
  } } }
  return { ...rig, clips }
}
/** One foot is lifted while the arm goes back, and comes down with the blow. */
export const tread = (s: Stand, t: number, { long = .5, high = .3, right = false, at = STRIKE }: { long?: number; high?: number; right?: boolean; at?: number } = {}) => {
  const [x, y] = track(t, [[at - .33, [0, 0]], [at - .09, [.35, 1], 'o'], [at, [1, 0], 'i'], [.74, [1, 0]], [.87, [.45, .5]], [1, [0, 0]]]), f = right ? s.right : s.left, o = right ? s.left : s.right
  f[0] += x * long; f[1] += y * high; f[3] += y * .35; o[3] -= x * .45 * Math.min(1, long * 2)
}
export const flash = (t: number, at: number, wide: number) => Math.max(0, 1 - Math.abs(t - at) / wide)
/** Up for a while: 0 to 1 between the first two moments, back to 0 between the last two. */
export const swell = (t: number, a: number, b: number, c: number, d: number) => ease(clamp((t - a) / (b - a))) * (1 - ease(clamp((t - c) / (d - c))))

// ---- the skeleton ---------------------------------------------------------------------------------------------
const PACE: Pace = { long: .92, high: .34, planted: .66, sink: .075, sway: .1, roll: .09, twist: .26, lean: .1, nod: .06, limp: 0, wide: 1 }
const half = (a: Quat, b: Quat, t: number): Quat => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * t), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l] }
/** The turn of the chest that would lift its shoulder the way the arm is lifted, without the arm's own spin. */
function levelled(pose: Body, side: 0 | 1): Quat {
  const chest = pose.turned(CHEST), z = side ? -1 : 1, back: Quat = [-chest[0], -chest[1], -chest[2], chest[3]], [x, y, w] = spun(back, spun(pose.turned(ARM[side]), [0, -1, 0]))
  // Hanging down is [0, -1, 0]; ahead it is pitched up, to the side it is rolled up.
  return times(chest, turn(0, Math.atan2(x, Math.max(.35, -y)) * .8, -Math.atan2(w * z, Math.max(.35, -y)) * z * .9))
}
export function giant(build: Build, h: Habits): Rig {
  const { hip, wide, thigh, shin, ankle, waist, shoulder, neck, arm, fore } = lengths(build), { feet = [.3, .22], hunch = 0, knee = 1, pack = [-shoulder[2] * .75, shoulder[1] * .92, 0], tail = [-wide * 1.1, -.01, 0], train } = build
  const H = thigh + shin, L = arm + fore, S = shoulder[2], C = waist + shoulder[1], { rest: calm, ready: set, floats = false, sits = false, fat = 0, acts } = h, pace = { ...PACE, ...h.pace }, [onBack, onFace] = h.lie ?? [S * .62, S * .62]
  const rest = (): Stand => ({ hips: [0, 0, 0, 0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], right: [-feet[1], 0, feet[0], 0, .28], left: [feet[1], 0, -feet[0], 0, -.24], prop: [0, -60, 0, 0, 0, 0], off: [0, -60, 0, 0, 0, 0], rh: free([.08, -.85, 1.25]), lh: free([.08, -.85, -1.25]), rp: [-.5, -.7, .55], lp: [-.5, -.7, -.55], pack: [0, 0, 0], tail: [0, 0, 0], belly: [0, 0, 0], shrug: [0, 0], jaw: 0, size: 1 })
  const solve = (s: Stand, before?: Stand): Body => {
    const pose = new Body(GIANT), hips: Vec = [s.hips[0] * H, hip + s.hips[1] * H, s.hips[2] * H], around = turn(s.hips[3], s.hips[4], s.hips[5]), bent = turn(s.chest[0], s.chest[1] - hunch, s.chest[2])
    pose.put(HIPS, hips, around); pose.hang(CHEST, HIPS, [0, waist, 0], bent)
    if (Math.abs(s.hips[4]) > .9 || Math.abs(s.hips[5]) > .9) pose.hang(HEAD, CHEST, neck, turn(s.head[0], s.head[1], s.head[2])); else pose.put(HEAD, pose.spot(CHEST, neck), turn(s.head[0] + s.chest[0] * .14 + s.hips[3], s.head[1] + (s.chest[1] - hunch) * .22, s.head[2]))
    pose.hang(JAW, HEAD, [0, 0, 0], turn(0, -s.jaw * .55))
    // Whatever hangs from him does now what he did a moment ago.
    const b = before ?? s, lagY = Math.max(-.5, Math.min(.5, b.chest[0] + b.hips[3] - s.chest[0] - s.hips[3])), lagX = (s.hips[0] - b.hips[0]) * 1.8 - (s.chest[1] - b.chest[1]) * .8, lagUp = (b.hips[1] - s.hips[1]) * 1.6, lagZ = b.hips[2] - s.hips[2]
    pose.hang(PACK, CHEST, pack, turn(s.pack[0] + lagY * .8, s.pack[1] - Math.max(-.12, Math.min(1.1, lagX + lagUp * .6)) + (s.chest[1] - hunch) * -.55, s.pack[2]))
    if (train) pose.hang(TAIL, PACK, train, turn(s.tail[0] + lagY * .5, s.tail[1] - Math.max(-.2, Math.min(1.1, lagX * 1.3 + lagUp)), s.tail[2])); else pose.hang(TAIL, HIPS, tail, turn(s.tail[0] + lagY * .7, s.tail[1] - lagUp * .8, s.tail[2]))
    const q = half(around, pose.turned(CHEST), .55), drop = Math.max(-.06, Math.min(.06, lagUp * .5 * fat)); pose.put(BELLY, plus(pose.spot(HIPS, [0, waist, 0]), spun(q, [Math.max(-.04, Math.min(.04, -lagX * .06 * fat)), drop, Math.max(-.05, Math.min(.05, lagZ * .5 * fat))])), times(q, turn(s.belly[0] + lagY * .45 * fat, s.belly[1] + lagUp * .7 * fat, s.belly[2] + lagZ * fat)))
    for (const [side, foot] of [[0, s.right], [1, s.left]] as const) {
      const z = side ? -1 : 1, tilt = turn(foot[4], foot[3]), heel: Vec = plus([foot[0] * H, foot[1] * H, foot[2] * H], spun(tilt, [0, ankle, 0]))
      pose.put(FOOT[side], pose.limb(LEG[side], SHIN[side], pose.spot(HIPS, [0, -.02, wide * z]), heel, spun(around, [knee, .08, .22 * z]), thigh, shin), tilt)
    }
    const middle: Vec = [hips[0], hips[1] + C, hips[2]], place = (six: Six): [Vec, Quat] => [plus(middle, [six[0] * L, six[1] * L, six[2] * S]), turn(six[3], six[4], six[5])], held: [Vec, Quat][] = [place(s.prop), place(s.off)]
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1, { on, at, much = 1, other } = side ? s.lh : s.rh, root = pose.spot(CHEST, [shoulder[0], shoulder[1] + s.shrug[side] * L, S * z])
      const there = on === 'body' ? plus(middle, [at[0] * L, at[1] * L, at[2] * S]) : on === 'chest' ? pose.spot(CHEST, [at[0] * L, shoulder[1] + at[1] * L, at[2] * S]) : (([p, r]) => plus(p, spun(r, at)))(held[on === 'prop' ? 0 : 1]), own: Vec = other && much < 1 ? [0, 1, 2].map(q => lerp(middle[q] + other[q] * (q === 2 ? S : L), there[q], much)) as unknown as Vec : there
      const end = pose.limb(ARM[side], HAND[side], root, own, spun(pose.turned(CHEST), side ? s.lp : s.rp), arm, fore)
      // Whoever cannot reach his weapon has it come to his hand instead.
      if ((on === 'prop' || on === 'off') && side === (on === 'prop' ? 0 : 1)) { const k = on === 'prop' ? 0 : 1, [p, r] = held[k]; held[k] = [plus(p, [end[0] - own[0], end[1] - own[1], end[2] - own[2]]), r] }
      // The shoulder piece lies on the chest while the arm hangs, and is lifted by it.
      pose.put(CAP[side], root, half(pose.turned(CHEST), levelled(pose, side), .42))
    }
    pose.put(PROP, ...held[0]); pose.put(OFF, ...held[1]); pose.s[PROP] = s.size; for (const [b, six] of [[PROP, s.prop], [OFF, s.off]] as const) if (six[1] < -50) { pose.put(b, pose.spot(CHEST, [0, 0, 0])); pose.hide(b) }
    return pose
  }
  const hover = (s: Stand, t: number, dying: boolean) => { if (dying) { const k = 1 - ease(clamp(t / .4)); s.hips[1] += .16 * k; return } s.hips[1] += .16 + wave(t) * .05; put(s.right, [-.3, .34, feet[0] * .5, -.9, 0]); put(s.left, [-.36, .3, -feet[0] * .5, -.9, 0]) }
  const saddle = (s: Stand) => { const [x, y, z, yaw, pitch, roll] = s.hips; s.chest[0] += yaw * .6; s.chest[1] += pitch * .3; put(s.hips, [x * .16, y * .2, z * .15, yaw * .16, pitch * .3, roll * .3]); put(s.right, [.36, .04, feet[0], .12, .22]); put(s.left, [.36, .04, -feet[0], .12, -.22]) }
  /** `seconds` tells how long the motion takes, so that cloaks and bellies know how far behind they are. */
  const make = (seconds: number, round: boolean, dying: boolean, ...ways: (Way | undefined)[]) => {
    const stand = (t: number) => { const s = rest(); for (const way of ways) way?.(s, t); if (floats) hover(s, t, dying); if (sits) saddle(s); return s }
    return (t: number) => solve(stand(t), stand(round ? (t - .1 / seconds + 1) % 1 : Math.max(0, t - .1 / seconds)))
  }

  // ---- what every giant does ------------------------------------------------------------------------------------
  const breath: Way = (s, t) => {
    const air = wave(t), look = track(t, [[0, [0, 0]], [.12, [0, 0]], [.24, [.42, .04]], [.44, [.42, .02]], [.58, [-.34, -.04]], [.78, [-.34, 0]], [.9, [0, 0]], [1, [0, 0]]])
    s.hips[1] += air * .012 - .03; s.hips[2] += wave(t, .2) * .05; s.hips[5] += wave(t, .2) * .03; s.chest[1] += air * .045; s.chest[2] -= wave(t, .2) * .045; s.chest[0] += look[0] * .12; s.head[0] += look[0]; s.head[1] += look[1] - air * .03; s.shrug[0] += air * .035; s.shrug[1] += air * .035; s.belly[1] += air * .07; s.pack[1] += air * .03; s.tail[1] += wave(t, .2) * .08; s.tail[0] += wave(t, .3) * .14
  }
  const brace: Way = (s, t) => { s.hips[1] += -.12 + wave(t * 2) * .02; s.hips[2] += wave(t) * .06; s.hips[5] += wave(t) * .03; put(s.right, [-.36, 0, feet[0] * 1.15, 0, .5]); put(s.left, [.36, 0, -feet[0] * 1.1, 0, -.14]); s.chest[1] -= .08 - wave(t * 2, .1) * .02; s.shrug[0] += .03 + wave(t * 2) * .02; s.shrug[1] += .03 + wave(t * 2) * .02; s.tail[1] += wave(t) * .08; s.belly[1] += wave(t * 2, -.1) * .03 }
  const going = (run: boolean): Way => (s, t) => {
    const { limp } = pace, long = run ? 1.7 : pace.long, high = run ? .6 : pace.high, planted = run ? .36 : pace.planted, z = feet[0] * pace.wide * (run ? .8 : .95), r = step(t, long, high, planted), l = step(t + .5, long * (1 - limp * .4), high * (1 - limp), planted), swing = Math.cos(t * Math.PI * 2), lean = run ? .32 + pace.lean * .5 : pace.lean
    put(s.right, [r[0], r[1], z, r[2] * .7, .12]); put(s.left, [l[0], l[1], -z, l[2] * .7, -.12])
    // The ground is reached with a jolt, then the weight is slowly lifted over the standing leg.
    const p = (t * 2) % 1, jolt = track(p, [[0, [.1]], [.17, [-1], 'o'], [.62, [.75]], [1, [.1], 'i']])[0], side = Math.sin((t - planted / 2 + .25) * Math.PI * 2), much = run ? 1.5 : 1
    s.hips[1] += (run ? -.12 : -.09) + pace.sink * much * jolt - limp * .07 * (wave(t) + 1); s.hips[2] += side * pace.sway * (run ? .4 : 1); s.hips[3] -= (run ? .2 : pace.twist * .55) * swing; s.hips[4] -= lean * .5; s.hips[5] += side * pace.roll * (run ? .6 : 1)
    s.chest[0] += (run ? .5 : pace.twist * 1.35) * swing; s.chest[1] -= lean * .5 - jolt * .05 * much; s.chest[2] -= side * pace.roll * 1.6; s.head[1] += lean * .42 + jolt * pace.nod * much; s.head[2] += side * pace.roll * .5; s.head[0] -= swing * .05; s.shrug[0] += jolt * .03; s.shrug[1] += jolt * .03
    const reach = run ? .55 : .36, lift = run ? .3 : .1, swung = (hold: Hold, by: number): Hold => hold.on === 'body' ? free([hold.at[0] - reach * by + (run ? .14 : 0), hold.at[1] + lift * (1 - by) * .6 + (run ? .12 : 0) + jolt * .03, hold.at[2]]) : hold
    s.rh = swung(s.rh, swing); s.lh = swung(s.lh, -swing)
    s.prop[1] += jolt * .045 * much; s.off[1] += jolt * .04 * much; s.prop[4] -= jolt * .06 * much; s.prop[0] -= swing * .06 * much; s.off[0] += swing * .05 * much; s.pack[1] -= (run ? .55 : .14) - jolt * .07 * much; s.pack[0] += swing * .1; s.tail[1] -= (run ? .3 : .08) - jolt * .1 * much; s.tail[0] -= swing * .26; if (run) s.jaw += .3
  }
  const drops = (s: Stand, t: number, x: number, z: number, from: number) => {
    const u = clamp((t - from) / .26), fall = u * u, ground = -(hip + C + s.hips[1] * H) / L + .1; if (!u) return
    if (s.prop[1] > -50) { const [px, py, pz, a, p, r] = s.prop; put(s.prop, [lerp(px, x, u), lerp(py, ground, fall) + Math.sin(u * Math.PI) * .2, lerp(pz, z, u), lerp(a, 1.0, u), lerp(p, 0, u) + Math.sin(u * Math.PI) * .5, lerp(r, 1.5, u)]); if (s.rh.on === 'prop') s.rh = limp([.3, -.7, 1.3]); if (s.lh.on === 'prop') s.lh = limp([.3, -.7, -1.3]) }
    if (s.off[1] > -50) { const [px, py, pz, a, p, r] = s.off; put(s.off, [lerp(px, x * .4, u), lerp(py, ground, fall) + Math.sin(u * Math.PI) * .2, lerp(pz, -z - .4, u), lerp(a, -.7, u), lerp(p, 0, u), lerp(r, 1.5, u)]); s.lh = limp([.2, -.7, -1.4]) }
  }
  const arms = (s: Stand, t: number, right: readonly Key[], left: readonly Key[], until = 9) => { if (s.rh.on === 'body' || t > until) s.rh = limp(track(t, right) as unknown as Vec); if (s.lh.on === 'body' || t > until) s.lh = limp(track(t, left) as unknown as Vec) }
  // He staggers, his knees give way and hit the ground, he sways, and then all of him comes down on his face.
  const face: Way = (s, t) => {
    const kneel = -(hip - thigh * .92 - ankle * .7) / H, low = -(hip - onFace) / H
    const [x, y, p, chest, head, z] = track(t, [[0, [0, 0, 0, 0, 0, 0]], [.07, [-.12, .03, .14, .3, .5, 0], 'o'], [.2, [-.2, -.06, .06, .1, .2, .1]], [.4, [-.02, kneel, .02, -.12, -.3, .02], 'i'], [.46, [-.02, kneel + .05, -.04, -.3, -.6, 0], 'o'], [.6, [-.04, kneel, .08, .12, .35, -.03]], [.78, [.6, low, -1.45, .06, .5], 'i'], [.84, [.63, low + .07, -1.4, .16, .3], 'o'], [.91, [.64, low, -1.5, .02, .2], 'i'], [1, [.64, low, -1.5, 0, .12]]])
    s.hips[0] = x; s.hips[1] = y; s.hips[2] = z ?? 0; s.hips[4] = p; s.chest[1] = chest; s.head[1] = head; s.jaw = Math.max(.15, .9 - t); const u = ease(clamp((t - .16) / .24)), v = ease(clamp((t - .6) / .2)), wob = Math.sin(clamp((t - .05) / .3) * Math.PI)
    put(s.right, [lerp(-feet[1], -.74, u) - wob * .1, .08 * u + wob * .12, feet[0] * 1.15, -1.3 * u, .15]); put(s.left, [lerp(feet[1], -.66, u), .08 * u, -feet[0] * 1.15, -1.3 * u, -.15]); for (const f of [s.right, s.left]) f[0] += v * .12
    arms(s, t, [[0, [.3, -.4, 1.2]], [.1, [.5, .2, 1.7]], [.4, [.1, -.85, 1.35]], [.6, [.0, -.8, 1.4]], [.78, [.35, .55, 1.7]], [1, [.3, .7, 1.7]]], [[0, [.3, -.4, -1.2]], [.1, [.4, .1, -1.8]], [.4, [.3, -.5, -.5]], [.6, [.25, -.4, -.4]], [.78, [.2, .3, -1.7]], [1, [-.1, -.7, -1.6]]], .3); drops(s, t, 1.2, 1.7, .2)
  }
  // Or he is felled like a tree: he leans back too far, his arms go round, and the ground shakes.
  const felled: Way = (s, t) => {
    const low = -(hip - onBack) / H, [x, y, p, chest, head] = track(t, [[0, [0, 0, 0, 0, 0]], [.08, [-.14, .02, .16, .34, .5], 'o'], [.2, [.02, -.05, -.06, -.1, -.2]], [.36, [-.34, .05, .3, .22, .3]], [.62, [-1.15, low, 1.5, .1, .1], 'i'], [.7, [-1.2, low + .11, 1.42, -.14, .4], 'o'], [.79, [-1.24, low, 1.54, .04, -.1], 'i'], [1, [-1.24, low, 1.54, 0, 0]]])
    s.hips[0] = x; s.hips[1] = y; s.hips[4] = p; s.chest[1] = chest; s.head[1] = head; s.jaw = 1 - t * .7; const u = ease(clamp((t - .3) / .32)), kick = Math.sin(clamp((t - .34) / .36) * Math.PI)
    put(s.right, [lerp(-feet[1], -.2, u), .05 * u + kick * .42, feet[0] * 1.4, .5 * u + kick * .9, .5]); put(s.left, [lerp(feet[1], -.35, u), .05 * u + kick * .6, -feet[0] * 1.35, .5 * u + kick * .9, -.4])
    arms(s, t, [[0, [.3, -.4, 1.3]], [.1, [.6, .1, 1.8]], [.22, [.2, .7, 1.7]], [.34, [-.3, .1, 1.9]], [.46, [.5, .3, 1.8]], [.62, [.1, .5, 2]], [1, [-.12, .32, 2.1]]], [[0, [.3, -.4, -1.3]], [.1, [.5, .3, -1.7]], [.22, [-.2, .2, -1.8]], [.34, [.4, .7, -1.7]], [.46, [.2, .1, -1.9]], [.62, [.1, .7, -1.8]], [1, [-.12, .74, -1.8]]], .16); drops(s, t, .7, 2, .16)
  }
  const spread = (s: Stand, k: number, x = .05, y = .2, z = 1.95) => { const to = (hold: Hold, side: number): Hold => hold.on === 'body' ? free([lerp(hold.at[0], x, k), lerp(hold.at[1], y, k), lerp(hold.at[2], z * side, k)]) : hold; s.rh = to(s.rh, 1); s.lh = to(s.lh, -1) }
  const basic: Partial<Record<ClipName, Act>> = {
    // All the air he can get, then out with it.
    shout: [(s, t) => { const [k, c] = track(t, [[0, [0, 0]], [.24, [-.25, 1]], [.38, [1, 0], 'o'], [.8, [1, 0]], [1, [0, 0]]]), up = Math.max(0, k), shake = wave(t * 9) * .035 * up; s.hips[1] += .06 * up - .12 * c; s.hips[0] -= .08 * up; s.chest[1] = .36 * up - .34 * c + shake; s.head[1] = .5 * up - .3 * c + shake; s.jaw = up; s.shrug[0] += c * .1 + up * .04; s.shrug[1] += c * .1 + up * .04; if (s.prop[1] > -50 && s.rh.on === 'prop' && s.lh.on !== 'prop') put(s.prop, s.prop.map((v, i) => lerp(v, [.0, .15, 1.95, .9, .6, 0][i], up))); spread(s, up, -.05, .05, 2); spread(s, c * .8, .5, -.35, .5) }, 40, 1.6],
    hurt: [(s, t) => { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * Math.PI / 2); s.hips[0] -= .16 * k; s.hips[1] -= .1 * k; s.chest[1] += .3 * k; s.chest[0] += .4 * k; s.head[1] += .4 * k; s.head[0] -= .4 * k; s.jaw = k; s.right[0] -= .16 * k; s.prop[4] += .4 * k; s.prop[1] -= .1 * k; spread(s, k * .5, .2, -.2, 1.7) }, 16, .5],
    stun: [(s, t) => { s.hips[2] += wave(t) * .2; s.hips[0] += wave(t * 2, .1) * .08; s.hips[1] -= .12; s.hips[5] = wave(t) * .14; s.chest[1] = -.26 + wave(t, .25) * .12; s.chest[2] = wave(t, .1) * .2; s.head[1] = -.35 + wave(t * 2) * .1; s.head[2] = wave(t, .35) * .42; s.head[0] = wave(t, .1) * .45; s.prop[4] -= .6; s.prop[1] -= .25; s.off[1] -= .25; s.off[4] += .3; if (s.lh.on === 'body') s.lh = free([.3 + wave(t) * .08, .0, -.62]); if (s.rh.on === 'body') s.rh = free([.1 + wave(t) * .1, -.85, 1.3]); s.jaw = .5 }, 40, 2.1],
    // He comes on the scene bent over, one fist on the ground; then he grows, stamps and shows what he is.
    rise: [(s, t) => {
      const [y, p, head, jaw, up] = track(t, [[0, [-.52, -.72, -.5, 0, 0]], [.18, [-.54, -.78, -.55, 0, 0]], [.5, [-.1, -.1, 0, .1, .1]], [.62, [-.24, -.34, .1, .2, 0], 'i'], [.74, [.03, .34, .42, 1, 1], 'o'], [.9, [.02, .32, .4, .9, 1]], [1, [0, 0, 0, 0, 0]]]), low = 1 - ease(clamp((t - .15) / .35)), lift = Math.sin(clamp((t - .46) / .16) * Math.PI)
      s.hips[1] += y; s.chest[1] = p; s.head[1] = head; s.jaw = jaw; s.left[1] += lift * .34; s.left[3] += lift * .3; s.chest[0] = low * -.3
      if (s.lh.on === 'body') s.lh = free([lerp(s.lh.at[0], .55, low), lerp(s.lh.at[1], -(hip + C - .52 * H) / L + .16, low), lerp(s.lh.at[2], -.5, low)]); spread(s, up, -.05, .1, 2); if (s.prop[1] > -50 && s.lh.on !== 'prop') put(s.prop, s.prop.map((v, i) => lerp(v, [.0, .2, 1.95, .9, .8, 0][i], up)))
    }, 46, 1.9],
    die: [face, 52, 2], die2: [felled, 46, 1.7],
    cheer: [(s, t) => { const up = Math.abs(wave(t)); s.hips[1] += up * .05 - .08; s.chest[1] = .16 + up * .1; s.head[1] = .3; s.jaw = .4 + up * .6; spread(s, 1, .1, .55 + up * .4, 1.2) }, 24, 1.1],
    air: [(s, t) => { s.chest[1] = .2 + wave(t) * .15; s.head[1] = -.1; s.jaw = .9; put(s.right, [.3 + wave(t) * .4, .3 + wave(t, .25) * .2, feet[0] * 1.7, -.6, .2]); put(s.left, [.05 - wave(t, .1) * .4, .4 - wave(t, .3) * .2, -feet[0] * 1.8, -.6, -.2]); spread(s, 1, .3 + wave(t, .2) * .3, .5 + wave(t) * .3, 1.8) }, 16, .8],
    block: [(s, t) => { const k = Math.sin(Math.min(1, t * 1.15) * Math.PI) ** .6; s.hips[1] -= .14 * k; s.hips[0] -= .12 * k; s.chest[1] -= .14 * k; if (s.prop[1] > -50) put(s.prop, s.prop.map((v, i) => lerp(v, [.6, .15, .6, -1.3, .35, 0][i], k))); else spread(s, k, .55, .05, .35) }, 14, .5],
    leap: [(s, t) => { const [y, p, rx, ry, lx, ly, chest] = track(t, [[0, [-.4, -.3, -.3, 0, .25, 0, -.45]], [.16, [.06, .1, -.6, .05, -.2, .2, .15], 'o'], [.5, [.08, .06, -.25, .5, .4, .6, .3]], [.84, [0, -.12, .3, .3, .5, .2, -.1]], [.92, [-.5, -.2, -.3, 0, .45, 0, -.55], 'i'], [1, [-.14, -.05, -.3, 0, .35, 0, -.15]]]); s.hips[1] += y; s.hips[4] = p; s.chest[1] = chest; put(s.right, [rx, ry, feet[0], ry > .05 ? -.6 : 0, 0]); put(s.left, [lx, ly, -feet[0], ly > .05 ? -.6 : 0, 0]); s.jaw = .7; spread(s, Math.sin(t * Math.PI), .2, .7, 1.4) }, 24, .9],
    channel: [(s, t) => { const w = wave(t); s.hips[1] += w * .03 - .1; s.chest[1] = .22 + w * .05 + wave(t * 7) * .012; s.head[1] = .38 + w * .04; s.jaw = .35 + w * .12; s.shrug[0] += .05; s.shrug[1] += .05; spread(s, 1, .28, .3 + w * .06, 1.55) }, 30, 1.6],
  }
  if (sits) {
    // He sinks on the neck of his horse, or backwards on its croup.
    const slumps = (back: number): Way => (s, t) => { const u = ease(clamp(t / .5)), k = Math.sin(clamp(t / .3) * Math.PI); s.chest[1] = back * u + .3 * k; s.chest[2] = .25 * u; s.head[1] = back * .5 * u + .3 * k; s.head[2] = .4 * u; s.jaw = .8 - t * .5; s.rh = limp([lerp(.3, .25, u), lerp(-.3, -.85, u), 1.35 + .4 * k]); s.lh = limp([lerp(.3, .3, u), lerp(-.3, -.8, u), -1.3 - .5 * k]) }
    Object.assign(basic, { die: [slumps(-.75), 30, 1.1], die2: [slumps(-1.15), 30, 1.1], rise: [(s: Stand, t: number) => { const u = 1 - ease(clamp(t / .5)); s.chest[1] -= .6 * u; s.head[1] -= .6 * u }, 40, 1.5] })
  }
  const jog: Way = (s, t) => { s.hips[1] += Math.abs(wave(t)) * .1; s.chest[1] += wave(t * 2, .1) * .05; s.head[1] -= wave(t * 2, .1) * .04; s.prop[1] += wave(t * 2, .15) * .03 }
  const clips: Rig['clips'] = {
    idle: loop(60, make(3.2, true, false, calm, breath, h.idle)), guard: loop(30, make(1.4, true, false, brace, set)), walk: loop(36, make(1.15, true, false, calm, floats ? undefined : sits ? jog : going(false), h.walk)), run: loop(24, make(.7, true, false, calm, floats ? undefined : sits ? jog : going(true), h.run)),
  }
  const round: ReadonlySet<ClipName> = new Set(['stun', 'cheer', 'air', 'channel', 'work']), hit: ReadonlySet<ClipName> = new Set(['hit', 'hit2', 'hit3', 'cast', 'shout', 'block', 'rise'])
  for (const [name, own] of Object.entries({ ...basic, ...acts }) as [ClipName, Act][]) {
    if (clips[name] && !(name in acts)) continue
    const [way, frames, seconds] = typeof own === 'function' ? [own, name === 'cast' ? 44 : 38, name === 'cast' ? 1.6 : 1.2] as const : own
    clips[name] = (round.has(name) ? loop : once)(frames, make(seconds, round.has(name), name.startsWith('die'), hit.has(name) ? brace : undefined, name === 'idle' || name === 'walk' || name === 'run' ? calm : set, way))
  }
  return { bones: GIANT, upper: new Set([CHEST, HEAD, JAW, ...ARM, ...HAND, PROP, OFF, PACK, BELLY, ...CAP, ...train ? [TAIL] : []]), waist: waist * .5, stride: pace.long / pace.planted * H, runs: 1.7 / .36 * H, middle: hip + waist * .8, clips }
}

// ---- a little more of everything ----------------------------------------------------------------------------------
/** Turns a bone in its joint, together with everything that hangs on it. */
export const bends = (pose: Body, [bone, ...riders]: readonly number[], by: Quat) => {
  const p = pose.spot(bone, [0, 0, 0]), q = pose.turned(bone), to = times(q, by), back: Quat = [-q[0], -q[1], -q[2], q[3]]
  for (const r of riders) { const a = pose.spot(r, [0, 0, 0]), own = times(back, pose.turned(r)), local = spun(back, [a[0] - p[0], a[1] - p[1], a[2] - p[2]]); pose.put(r, plus(p, spun(to, local)), times(to, own)) }
  pose.put(bone, p, to)
}
/** Moves all these bones by the same way. */
export const shifts = (pose: Body, bones: readonly number[], by: Vec) => { for (const b of bones) pose.put(b, plus(pose.spot(b, [0, 0, 0]), by), pose.turned(b)) }
/** Lets a tail or a neck sink to the ground, joint by joint, by a share `u` of the way. Its parts are `long` each, along +x, or along −x if that is below 0. */
export const lies = (pose: Body, bones: readonly number[], long: number, u: number, thick: (k: number) => number, riders: readonly number[] = []) => {
  if (u <= 0) return; let at = pose.spot(bones[0], [0, 0, 0]); const last = bones[bones.length - 1], end = pose.spot(last, [0, 0, 0]), way = pose.turned(last), back: Quat = [-way[0], -way[1], -way[2], way[3]], own = riders.map(b => { const p = pose.spot(b, [0, 0, 0]); return [spun(back, [p[0] - end[0], p[1] - end[1], p[2] - end[2]]), times(back, pose.turned(b))] as const })
  bones.forEach((b, k) => { const q = pose.turned(b), h = spun(q, [1, 0, 0]), flat = between(q, turn(Math.atan2(h[2], h[0])), u), low = Math.max(at[1], thick(k)); at = [at[0], low + (thick(k) - low) * u, at[2]]; pose.put(b, at, flat); at = plus(at, spun(flat, [long, 0, 0])) })
  const p = pose.spot(last, [0, 0, 0]), to = pose.turned(last); riders.forEach((b, k) => pose.put(b, plus(p, spun(to, own[k][0])), times(to, own[k][1])))
}
/** Turns a whole body like one stone about a spot and lays it on the ground again: `hull` are the spots of it that can touch the ground. */
export const tumbled = (pose: Body, by: Quat, about: Vec, hull: readonly (readonly [bone: number, at: Vec])[], on = 0) => {
  const spots = Array.from({ length: pose.s.length }, (_, b) => pose.spot(b, [0, 0, 0])); spots.forEach((p, b) => pose.put(b, plus(about, spun(by, [p[0] - about[0], p[1] - about[1], p[2] - about[2]])), times(by, pose.turned(b))))
  const low = Math.min(...hull.map(([b, at]) => pose.spot(b, at)[1])); shifts(pose, spots.map((_, b) => b), [0, on - low, 0])
}
/** What a body does on top of what its skeleton already does. */
export const also = (rig: Rig, more: Partial<Record<ClipName, (pose: Body, t: number) => void>>): Rig => {
  const clips = { ...rig.clips }; for (const [name, way] of Object.entries(more) as [ClipName, (pose: Body, t: number) => void][]) { const clip = clips[name]; if (clip) clips[name] = { ...clip, at: t => { const pose = clip.at(t); way(pose, t); return pose } } } return { ...rig, clips }
}
/** A rope or a rein of a given length between two spots of a body: it sags the more, the nearer they are. `parts` bones, forged along +x. */
export const tether = (from: readonly [bone: number, at: Vec], to: readonly [bone: number, at: Vec], long: number, parts: number) => (pose: Body, first: number) => {
  const a = pose.spot(...from), b = pose.spot(...to), d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), sag = Math.sqrt(Math.max(0, 3 * l * (long - l) / 8)), at = (u: number): Vec => [a[0] + d[0] * u, a[1] + d[1] * u - 4 * sag * u * (1 - u), a[2] + d[2] * u]
  for (let k = 0; k < parts; k++) { const p = at(k / parts), q = at((k + 1) / parts), x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2]; pose.put(first + k, p, turn(Math.atan2(z, x), Math.atan2(y, Math.hypot(x, z)))) }
}

/** The turn that brings +x and +y to these two, as far as they stand square on each other. */
export const facing = (ahead: Vec, over: Vec): Quat => {
  const l = Math.hypot(...ahead) || 1, x = ahead.map(v => v / l), d = x[0] * over[0] + x[1] * over[1] + x[2] * over[2], y0 = over.map((v, k) => v - x[k] * d), m = Math.hypot(...y0) || 1, y = y0.map(v => v / m), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], tr = x[0] + y[1] + z[2]
  const q = tr > 0 ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + tr] : x[0] > y[1] && x[0] > z[2] ? [1 + x[0] - y[1] - z[2], x[1] + y[0], x[2] + z[0], y[2] - z[1]] : y[1] > z[2] ? [x[1] + y[0], 1 + y[1] - x[0] - z[2], y[2] + z[1], z[0] - x[2]] : [x[2] + z[0], y[2] + z[1], 1 + z[2] - x[0] - y[1], x[1] - y[0]], n = Math.hypot(...q) || 1
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n]
}
/** Something between two turns. */
export const between = (a: Quat, b: Quat, u: number): Quat => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, k) => v * (1 - u) + b[k] * u * s), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l] }
/** A row of joints, a neck, a tail or a tentacle, each of them `long`. `bend` says how one is turned against the one before it. What reaches the ground lies down on it, `thick` above it. Returns where the last one ends. */
export const limber = (pose: Body, bones: readonly number[], long: number, [at, way]: readonly [Vec, Quat], bend: (k: number) => Quat, thick: (k: number) => number = () => 0): [Vec, Quat] => {
  let p = at, q = way
  bones.forEach((b, k) => {
    q = times(q, bend(k)); let d = spun(q, [long, 0, 0]); const low = thick(k)
    if (p[1] + d[1] < low) { const y = Math.max(-long, Math.min(long, low - p[1])), h = Math.hypot(d[0], d[2]) || .001, flat = Math.sqrt(Math.max(0, long * long - y * y)), to: Vec = [d[0] / h * flat, y, d[2] / h * flat]; d = to; q = turn(Math.atan2(d[2], d[0]), Math.asin(Math.max(-1, Math.min(1, d[1] / long)))) }
    pose.put(b, p, q); p = plus(p, d)
  }); return [p, q]
}
/** Forges something along a row of joints that is stretched out along +x: every part of it goes with the joint next to it. */
export const strung = (f: Smith, bones: readonly number[], long: number, work: () => void) => {
  const from = f.p.length / 3; f.on(Math.max(...bones)).on(bones[0]); work()
  for (let v = from; v < f.p.length / 3; v++) { const k = Math.max(0, Math.min(bones.length - 1, Math.round(f.p[v * 3] / long))); f.p[v * 3] -= k * long; f.meta[v * 4] = bones[k] }
  f.on(bones[0])
}
/** Bones one after the other. */
export const row = (first: number, many: number) => Array.from({ length: many }, (_, k) => first + k)

// ---- wings ------------------------------------------------------------------------------------------------------
const burst = (t: number, at: number, before: number, after: number) => t < at ? clamp(1 - (at - t) / before) ** 2 : clamp(1 - (t - at) / after)
/** How far wings are open (0 folded, 1 spread) and raised, for every motion. */
const SPREAD: Partial<Record<ClipName, (t: number) => readonly [open: number, up: number]>> = {
  idle: t => [.12 + .05 * wave(t, .1), .06 * wave(t)], guard: t => [.42 + .06 * wave(t), .16 + .1 * wave(t, .2)], walk: t => [.14 + .04 * wave(t * 2), .1 * wave(t * 2, .1)], run: t => [.6 + .1 * wave(t), .2 + .4 * wave(t)], air: t => [.85, .6 * wave(t)], stun: t => [.05, -.2 + .06 * wave(t)], channel: t => [.95, .35 + .12 * wave(t)], cheer: t => [.9, .4 * wave(t)],
  hurt: t => [.4 + .4 * burst(t, .2, .2, .7), .1], block: t => [.35, .1 * Math.sin(t * Math.PI)], shout: t => { const k = swell(t, .2, .4, .78, 1); return [.42 + .58 * k, .15 + .45 * k + .05 * k * wave(t * 5)] }, leap: t => [.9, track(t, [[0, [.8]], [.2, [-.7], 'o'], [.5, [.5]], [.85, [.8]], [1, [0]]])[0]],
  cast: t => { const [o, u] = track(t, [[0, [.42, .16]], [.14, [.2, -.1]], [.44, [1, .6]], [.53, [.8, -.7], 'i'], [.75, [.7, -.4]], [1, [.42, .16]]]); return [o, u] }, rise: t => { const [o, u] = track(t, [[0, [0, -.2]], [.45, [.05, -.1]], [.7, [1, .7], 'o'], [.88, [.95, .55]], [1, [.42, .16]]]); return [o, u] },
}
const beat = (t: number): readonly [number, number] => { const [o, u] = track(t, [[0, [.42, .16]], [.32, [.85, .75], 'o'], [STRIKE, [.7, -.3], 'i'], [.65, [.6, -.15]], [1, [.42, .16]]]); return [o, u] }
/** Wings on a back: arm, hand and outer fan of the right one, then of the left one. They stand steep behind him while they are folded. */
export const flaps = (at: Vec, arm: number, hand: number, { on = CHEST, steep = 1.05, back = 1.15 }: { on?: number; steep?: number; back?: number } = {}) => (pose: Body, first: number, t: number, clip: ClipName) => {
  const [open, up] = clip.startsWith('die') ? [.3 + .5 * Math.min(1, t * 1.4), -.35 * t] as const : (SPREAD[clip] ?? beat)(t)
  for (const side of [0, 1] as const) {
    const s = side ? -1 : 1, b = first + side * 3
    pose.hang(b, on, [at[0], at[1], at[2] * s], turn(s * (back - open * (back - .22)), 0, -s * (steep - open * (steep - .42) + up * .55)))
    pose.hang(b + 1, b, [0, 0, arm * s], turn(s * (.35 - open * .2), 0, s * (1.75 - open * 1.4 - up * .3)))
    pose.hang(b + 2, b + 1, [0, 0, hand * s], turn(s * (.2 - open * .1), 0, s * (.55 - open * .5 - up * .2)))
  }
}
// ---- cutting them out --------------------------------------------------------------------------------------------
/** A giant forged at the size of a man and drawn as large as he is. Everything the tailor knows fits him. */
export const boss = (name: string, build: Build, rig: Rig, work: (t: Tailor) => void, girth = 1): Model => ({ name, rig, build: (f: Smith) => work(new Tailor(f, build, girth)) })
/** Something that hangs on a thread of a net and swings with it as one piece. It stands the way the body does. */
export function hung(f: Smith, net: Net, v: number, way: Vec, work: () => void) {
  const spot = net.at(0, v), C = net.across; let best = Infinity, bone = net.on
  net.home.forEach((h, i) => { const d = Math.hypot(h[0] - spot[0], h[1] - spot[1], h[2] - spot[2]); if (d < best) { best = d; bone = i < C ? net.on : net.first + i - C } }); f.on(bone).at(spot, way, work); f.on(net.on)
}
