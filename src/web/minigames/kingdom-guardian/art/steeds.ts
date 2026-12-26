// Four legs, and somebody on them. A mount walks, trots and gallops on its own feet; the rider's motions are those of people on
// foot, set into the saddle.
import type { Vec } from '../../interstellar-defense/art/forge'
import { plus, Pose, type Quat, spun, times, track, turn, wave } from '../../interstellar-defense/art/pose'
import { STROKES } from '../arms'
import { ARM_L, ARM_R, bits, biped, type Biped, blend, BUILD, CAPE, CHEST, clamp, type Clip, type ClipName, ease, FOOT, HAND_L, HAND_R, HEAD, HEM, LEG, loop, OFF, once, PROP, type Rig, SHIN, step } from './moves'

export const BODY = 0, NECK = 1, MUZZLE = 2, TAIL = 3
/** Upper and lower half of each leg: right and left in front, right and left behind. */
export const FORE = [[4, 5], [6, 7]] as const, HIND = [[8, 9], [10, 11]] as const
/** The rider's bones begin here. */
export const RIDER = 12
/** Sets somebody into a saddle with whatever he is doing, and puts his feet where the stirrups are. */
export function seated(p: Pose, first: number, rider: Pose, base: Vec, sq: Quat, build: Biped, stirrup?: (z: 1 | -1) => Vec) {
  const hips: Vec = [rider.p[0], rider.p[1], rider.p[2]]
  for (let b = 0; b < 17; b++) p.put(first + b, plus(base, spun(sq, [rider.p[b * 3] - hips[0], rider.p[b * 3 + 1] - hips[1], rider.p[b * 3 + 2] - hips[2]])), times(sq, rider.turned(b)))
  if (!stirrup) return
  const { thigh, shin, wide } = { ...BUILD, ...build }
  for (const s of [0, 1] as const) { const z = s ? -1 : 1, end = p.limb(first + LEG[s], first + SHIN[s], plus(base, spun(sq, [0, -.01, wide * z])), stirrup(z), [1, .5, .9 * z], thigh, shin); p.put(first + FOOT[s], end, turn(.12 * z, .06)) }
}
export interface Steed {
  /** Height of the middle of the body, half the way between front and hind legs, and half the way between left and right ones. */
  high: number; long: number; wide: number
  upper: number; lower: number; hoof: number
  neck: Vec; head: Vec; tail: Vec; seat: Vec
  /** How far the neck leans ahead, and the head down from it. */
  bow: number; nod: number
  /** Distance of one round at a walk and at a gallop, how high it lifts its feet, how much it bounces. */
  walk: number; run: number; lift: number; bob: number
  /** How far outside the rider's feet are. */
  girth: number
  flat: number
}
export const HORSE: Steed = { high: .66, long: .3, wide: .125, upper: .31, lower: .3, hoof: .05, neck: [.36, .1, 0], head: [.05, .42, 0], tail: [-.44, .12, 0], seat: [-.03, .23, 0], bow: -.42, nod: .02, walk: 1, run: 2.7, lift: .2, bob: .07, girth: .27, flat: .24 }
export const BOAR: Steed = { high: .5, long: .3, wide: .15, upper: .22, lower: .2, hoof: .045, neck: [.36, .04, 0], head: [.12, .06, 0], tail: [-.46, .1, 0], seat: [-.08, .3, 0], bow: -.1, nod: -.12, walk: .8, run: 2.1, lift: .15, bob: .055, girth: .33, flat: .27 }

/** What the mount does: body [ahead, up, pitch, roll], neck and head, tail, and where each foot is from where it stands. */
interface Beast { body: number[]; neck: number; head: number; tail: [side: number, up: number]; feet: number[][]; bounce: number }
export function mounted(S: Steed, build: Biped): Rig {
  const man = biped(build), many = RIDER + 17, still = (): Beast => ({ body: [0, 0, 0, 0], neck: 0, head: 0, tail: [0, 0], feet: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], bounce: 0 })
  const stand = (t: number): Beast => ({ ...still(), body: [0, wave(t) * .006, 0, 0], neck: wave(t) * .04, head: wave(t, .15) * .05, tail: [wave(t * 2) * .3, 0], feet: [[.02, 0, 0], [-.03, Math.max(0, wave(t, .3) - .75) * .3, 0], [-.02, 0, 0], [.04, 0, 0]] })
  const restless = (t: number): Beast => ({ ...still(), body: [0, -.01 + Math.abs(wave(t)) * .014, wave(t) * .02, wave(t) * .02], neck: .08 + wave(t * 2) * .06, head: -.1 + wave(t, .2) * .08, tail: [wave(t * 2) * .5, .1], feet: [[.04, Math.max(0, wave(t)) * .07, 0], [.04, Math.max(0, wave(t, .5)) * .07, 0], [-.03, Math.max(0, wave(t, .55)) * .05, 0], [-.03, Math.max(0, wave(t, .05)) * .05, 0]] })
  const walking = (t: number): Beast => { const foot = (shift: number) => step(t + shift, S.walk * .5, S.lift * .6, .6); return { ...still(), body: [0, Math.cos(t * Math.PI * 4) * .012, Math.sin(t * Math.PI * 4) * .015, wave(t) * .03], neck: -.05 + Math.cos(t * Math.PI * 4) * .07, head: .03, tail: [wave(t) * .4, .05], feet: [foot(.25), foot(.75), foot(0), foot(.5)] as number[][], bounce: Math.cos(t * Math.PI * 4 + 1) * .012 } }
  const galloping = (stretch: number) => (t: number): Beast => {
    const foot = (shift: number, up: number) => step(t + shift, S.run * .235 * stretch, S.lift * up, .27), pitch = Math.cos((t - .12) * Math.PI * 2)
    return { ...still(), body: [wave(t) * .03, .03 + S.bob * Math.sin((t - .02) * Math.PI * 2), pitch * .13 + .02, wave(t, .1) * .02], neck: -.14 * stretch - pitch * .16, head: .1 + pitch * .08, tail: [wave(t) * .15, .85 + wave(t * 2) * .15], feet: [foot(.42, 1.1), foot(.54, 1.1), foot(0, 1), foot(.1, 1)] as number[][], bounce: -.03 + S.bob * .55 * Math.sin((t - .2) * Math.PI * 2) }
  }
  /** Up on the hind legs. */
  const rearing = (k: number, t = 0): Beast => ({ ...still(), body: [-.06 * k, .13 * k, .62 * k, 0], neck: .1 * k, head: -.2 * k, tail: [0, .3 * k], feet: [[-.02 * k, (.44 + wave(t) * .05) * k, -.9 * k], [.06 * k, (.52 + wave(t, .4) * .05) * k, -.9 * k], [-.02 * k, 0, 0], [.05 * k, 0, 0]], bounce: 0 })
  const kicking = (t: number): Beast => ({ ...still(), body: [0, 0, wave(t) * .1, 0], neck: .1 + wave(t, .2) * .2, head: wave(t, .5) * .2, tail: [wave(t) * .5, .5], feet: [[.12 + wave(t) * .2, .2 + wave(t, .25) * .1, -.4], [.0 - wave(t) * .2, .22 - wave(t, .25) * .1, -.4], [-.1 + wave(t, .4) * .2, .2 + wave(t, .6) * .1, -.4], [-.02 - wave(t, .4) * .2, .22 - wave(t, .6) * .1, -.4]] })
  /** On its side, legs stretched out. */
  const lying = (): Beast => ({ ...still(), neck: -.5, head: .1, tail: [.2, .3], feet: [[.16, .06, -.3], [.02, .1, -.3], [-.16, .06, .3], [-.02, .1, .3]] })
  const mixed = (a: Beast, b: Beast, u: number): Beast => ({ body: a.body.map((v, k) => blend(v, b.body[k], u)), neck: blend(a.neck, b.neck, u), head: blend(a.head, b.head, u), tail: [blend(a.tail[0], b.tail[0], u), blend(a.tail[1], b.tail[1], u)], feet: a.feet.map((f, k) => f.map((v, i) => blend(v, b.feet[k][i], u))), bounce: blend(a.bounce, b.bounce, u) })
  /** `roll` lays the whole of them over on one side; `slip` throws the rider off, ahead and up. */
  const pose = (beast: Beast, rider: Pose, { roll = 0, sink = 0, laid = Math.abs(roll) / (Math.PI / 2), slip }: { roll?: number; sink?: number; laid?: number; slip?: readonly [x: number, y: number, z: number, pitch: number] } = {}): Pose => {
    const p = new Pose(many), [bx, by, pitch, lean] = beast.body, q = turn(0, pitch, lean), at: Vec = [bx, S.high + by, 0]
    p.put(BODY, at, q); p.hang(NECK, BODY, S.neck, turn(0, S.bow + beast.neck - pitch * .5)); p.hang(MUZZLE, NECK, S.head, turn(0, S.nod - S.bow + beast.head - beast.neck * .6)); p.hang(TAIL, BODY, S.tail, turn(beast.tail[0], -beast.tail[1] - pitch * .5))
    for (const [pairs, x, first, knee] of [[FORE, S.long, 0, 1], [HIND, -S.long, 2, -1]] as const) for (const s of [0, 1] as const) {
      const z = s ? -S.wide : S.wide, [fx, fy, tilt] = beast.feet[first + s], from = p.spot(BODY, [x, -.06, z]), to: Vec = [x + fx + bx * .5, S.hoof + fy, z * 1.04]
      p.limb(pairs[s][0], pairs[s][1], from, to, [knee, .15 + tilt * .2, 0], S.upper, S.lower)
    }
    const seat = p.spot(BODY, S.seat), sq = slip ? turn(0, slip[3]) : turn(0, pitch * .45 - .02, lean * .5), hips: Vec = [rider.p[0], rider.p[1], rider.p[2]], base: Vec = slip ? plus(seat, [slip[0], slip[1], slip[2]]) : plus(seat, [(hips[0]) * .35, beast.bounce, hips[2] * .3])
    seated(p, RIDER, rider, base, sq, build, slip ? undefined : z => p.spot(BODY, [S.seat[0] + .13, S.seat[1] - .36, S.girth * z]))
    // On its side everything he carried comes to lie flat as well: the weapon alongside, the shield on its face.
    if (laid > 0) for (const [b, to] of [[PROP, turn(0, .35)], [OFF, turn(Math.PI / 2 - .2)]] as const) { const k = RIDER + b, from = p.turned(k), u = Math.min(1, laid), z = from[0] * to[0] + from[1] * to[1] + from[2] * to[2] + from[3] * to[3] < 0 ? -1 : 1, q4 = from.map((v, i) => v + (to[i] * z - v) * u), l = Math.hypot(...q4) || 1; p.put(k, [p.p[k * 3], p.p[k * 3 + 1], p.p[k * 3 + 2]], q4.map(v => v / l) as unknown as Quat) }
    if (roll || sink) { const r = turn(0, 0, roll), h = S.high; for (let b = 0; b < many; b++) p.put(b, plus(spun(r, [p.p[b * 3], p.p[b * 3 + 1] - h, p.p[b * 3 + 2]]), [0, h - sink, 0]), times(r, p.turned(b))) }
    return p
  }
  const of = (name: ClipName) => man.clips[name] ?? man.clips.idle!, down = S.high - S.flat, half = Math.PI / 2
  const clips: Rig['clips'] = {
    idle: loop(24, t => pose(stand(t), of('idle').at(t))), ready: loop(16, t => pose(restless(t), of('ready').at(t))), walk: loop(18, t => pose(walking(t), of('idle').at(t))),
    run: loop(18, t => pose(galloping(1)(t), of('ready').at(t))), charge: loop(18, t => pose(galloping(1.12)(t), of('charge').at(t))), guard: once(1, t => pose(mixed(stand(0), rearing(.1), 1), of('guard').at(t))),
    reel: once(14, t => { const [k] = track(t, [[0, [0]], [.3, [.9], 'o'], [.55, [.75]], [.85, [0], 'i'], [1, [0]]]); return pose(mixed(restless(t), rearing(1, t * 2), k), of('reel').at(t)) }),
    fly: loop(12, t => pose(kicking(t), of('fly').at(t))), limp: once(1, () => pose(lying(), of('idle').at(0), { laid: 1 })), prone: once(1, () => pose(lying(), of('idle').at(0), { laid: 1 })),
    die0: once(20, t => { const u = ease(clamp(t / .3)), v = clamp((t - .18) / .5) ** 2, w = ease(clamp(t / .75)); return pose(mixed(mixed(restless(0), rearing(.8), u * (1 - w)), lying(), w), of('die0').at(clamp(t * 1.15)), { roll: -half * v, sink: down * v, slip: t > .3 ? [-.1 * ease(clamp((t - .3) / .4)), .12 * Math.sin(clamp((t - .3) / .5) * Math.PI), -.1, .3 * v] : undefined }) }),
    die1: once(20, t => { const u = ease(clamp(t / .35)), v = clamp((t - .35) / .45) ** 2, w = ease(clamp((t - .3) / .5)); return pose(mixed({ ...still(), body: [.1 * u, -.2 * u, -.42 * u, 0], neck: -.3 * u, head: .2 * u, tail: [0, .6 * u], feet: [[-.12 * u, .06 * u, -1 * u], [-.2 * u, .05 * u, -1 * u], [.02, 0, 0], [.04, 0, 0]] }, lying(), w), of('fly').at(t * .8 % 1), { roll: half * v, sink: down * v * .98, slip: t > .22 ? ((s: number) => [.75 * s, .34 * Math.sin(Math.min(1, s * 1.1) * Math.PI) - (S.high + S.seat[1] - .5) * s * s, .1, -1.5 * s] as const)(clamp((t - .22) / .55)) : undefined }) }),
    riseB: once(18, t => { const v = 1 - ease(clamp(t / .7)); return pose(mixed(stand(0), lying(), v), of('ready').at(0), { roll: half * v, sink: down * v }) }),
    cower: loop(12, t => pose(restless(t), of('cower').at(t))), cast: once(12, t => pose(stand(t), of('cast').at(t))), haul: loop(20, t => { const [k] = track(t, [[0, [0]], [.3, [1]], [.55, [.86]], [.78, [.1]], [1, [0]]]), b = stand(t); b.body = [-.1 * k, -.05 - .03 * k, .05 + .05 * k, 0]; b.neck = .1 + .12 * k; return pose(b, of('haul').at(t)) }), yield: loop(16, t => pose(stand(t), of('yield').at(t))), flee: loop(16, t => pose(galloping(1.1)(t), of('flee').at(t))), cheer: loop(18, t => { const k = Math.max(0, wave(t)); return pose(mixed(stand(t), rearing(.9, t), k), of('cheer').at(t)) }),
  }
  clips.riseF = clips.riseB; clips.die2 = clips.die0; clips.die3 = clips.die1
  const seen = new Map<Clip, Clip>()
  for (const name of STROKES) {
    const from = man.clips[name]
    if (!from) continue
    let clip = seen.get(from)
    if (!clip) seen.set(from, clip = once(from.frames, t => { const [x, pitch] = track(t, [[0, [0, 0]], [.25, [-.05, .06]], [.42, [.08, -.05], 'i'], [.6, [.07, -.04]], [1, [0, 0]]]), b = restless(t); b.body = [x, b.body[1], b.body[2] + pitch, 0]; return pose(b, from.at(t)) }))
    clips[name] = clip
  }
  return { bones: many, falls: 'side', upper: bits(...[CHEST, HEAD, ARM_R, HAND_R, ARM_L, HAND_L, PROP, OFF, CAPE, HEM].map(b => RIDER + b)), waist: plus(S.seat, [0, .06, 0]), walk: S.walk, run: S.run, size: 1, middle: S.high, flat: S.flat, arms: RIDER + PROP, clips }
}
