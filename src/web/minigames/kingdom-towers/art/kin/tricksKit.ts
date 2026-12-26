// What only the trick troops need: things that hang and swing, balls that roll, and a way to write down a posture that no carry knows.
import type { Model } from '../../scene/cast'
import { ARM, BIPED, Body, type Build, CHEST, clamp, type Clip, type ClipName, ease, FOOT, HAND, HEAD, HIPS, JAW, LEG, lengths, loop, OFF, once, PACK, PROP, type Quat, type Rig, SHIN, spun, STRIKE, TAIL, times, track, turn, wave } from '../moves'
import { bone, type Paint, plain, type Smith, type Vec } from '../smith'
import type { Tailor } from '../wear'
import type { Shell, Tamer } from '../pelt'

const PI = Math.PI, BITE = bone(0xe6dcc0), CLAW = bone(0x3c3630), EYE = plain(0x1c1612), WHITE = plain(0xe0d8c8)
/** Goes over every moment of some motions once more, or of all of them. */
export const change = (rig: Rig, way: (pose: Body, t: number, name: ClipName) => void, names?: readonly ClipName[]): Rig => {
  const clips: Rig['clips'] = { ...rig.clips }
  for (const [name, clip] of Object.entries(rig.clips) as [ClipName, Clip][]) if (!names || names.includes(name)) clips[name] = { ...clip, at: t => { const p = clip.at(t); way(p, t, name); return p } }
  return { ...rig, clips }
}
export const moved = (m: Model, ...ways: ((rig: Rig) => Rig)[]): Model => ({ ...m, rig: ways.reduce((rig, way) => way(rig), m.rig) })
/** The whole body turned about a spot on the ground: it leans like a mast. */
export const tip = (pose: Body, pitch: number, roll: number, [x, y, z]: Vec = [0, 0, 0]) => {
  const q = turn(0, pitch, roll)
  for (let b = 0; b < pose.bones; b++) { const [a, h, c] = spun(q, [pose.p[b * 3] - x, pose.p[b * 3 + 1] - y, pose.p[b * 3 + 2] - z]), own = times(q, pose.turned(b)); pose.put(b, [a + x, h + y, c + z], own) }
}

/** Something on a string: where it is tied, and how long it is down to its middle. */
export interface Hung {
  on: number; at: Vec; long: number; /** 0 swings freely, 1 is stiff. */ stiff?: number
  /** In the space of its owner: where something stiff points, and which way is ahead. An upright pole has neither below nor before it. */
  down?: Vec; front?: Vec
}
/** Adds one bone for each: it hangs straight down, swings a moment after what it is tied to, and comes to lie on the ground when its
 *  owner falls. In its own space it hangs down from the middle. */
export const hung = (...list: readonly Hung[]) => (rig: Rig): Rig => {
  const n = rig.bones, clips: Rig['clips'] = {}
  for (const [name, clip] of Object.entries(rig.clips) as [ClipName, Clip][]) {
    const late = 2.7 / clip.frames, before = (t: number) => clip.loop ? (t - late + 1) % 1 : Math.max(0, t - late)
    clips[name] = { ...clip, at: t => {
      const p = clip.at(t), then = clip.at(before(t)), all = new Body(n + list.length); all.q.set(p.q); all.p.set(p.p); all.s.set(p.s)
      list.forEach(({ on, at: [tx, ty, tz], long: far, stiff = 0, down = [0, -1, 0], front = [1, 0, 0] }, k) => {
        const big = p.s[on] || 1, at: Vec = [tx * big, ty * big, tz * big], long = far * big, here = p.spot(on, at), was = then.spot(on, at), own = spun(p.turned(on), down); let way: Vec = [was[0] - here[0], was[1] - here[1] - long, was[2] - here[2]], d = Math.hypot(...way) || 1
        way = [way[0] / d * (1 - stiff) + own[0] * stiff, way[1] / d * (1 - stiff) + own[1] * stiff, way[2] / d * (1 - stiff) + own[2] * stiff]; d = Math.hypot(...way) || 1; way = [way[0] / d, way[1] / d, way[2] / d]
        // Nothing hangs into the ground.
        const room = clamp((here[1] - .05) / long); if (-way[1] > room) { const flat = Math.sqrt(1 - room * room); let [x, , z] = way; const h = Math.hypot(x, z); if (h < .04) { x = -.8; z = .6 } else { x /= h; z /= h } way = [x * flat, -room, z * flat] }
        const [ax, , az] = spun(p.turned(on), front), l = Math.hypot(ax, az), c = l < .1 ? 1 : ax / l, s = l < .1 ? 0 : az / l, m = Math.hypot(s, 1 + c) || 1, yaw: Quat = m < .05 ? [0, 1, 0, 0] : [0, -s / m, 0, (1 + c) / m], e = Math.hypot(way[2], way[0], 1 - way[1]) || 1
        all.put(n + k, here, times([-way[2] / e, 0, way[0] / e, (1 - way[1]) / e], yaw)); all.s[n + k] = p.s[on]
      })
      return all
    } }
  }
  return { ...rig, bones: n + list.length, upper: new Set([...rig.upper, ...list.flatMap(({ on }, k) => rig.upper.has(on) ? [n + k] : [])]), clips }
}

/** A ball that rolls over the ground: one bone in its middle, `r` above the ground. */
export const rolling = (r: number): Rig => {
  const pose = (angle: number, x = 0, y = 0, roll = 0) => { const p = new Body(1); p.put(0, [x, r + y, 0], times(turn(0, 0, roll), turn(0, -angle))); return p }, hop = (t: number, much: number) => Math.abs(wave(t)) * much * r
  return { bones: 1, upper: new Set(), waist: 0, stride: PI * 2 * r, runs: PI * 2 * r, middle: r, clips: {
    idle: loop(28, t => pose(wave(t) * .05, wave(t) * .05 * r)), walk: loop(28, t => pose(t * PI * 2, 0, hop(t, .03), wave(t) * .04)), run: loop(20, t => pose(t * PI * 2, 0, hop(t * 1.5, .09), wave(t) * .06)), air: loop(18, t => pose(t * PI * 2, 0, 0, wave(t) * .4)),
    stun: loop(28, t => pose(wave(t) * .16, wave(t) * .16 * r, 0, wave(t, .25) * .12)), hit: once(24, t => { const x = t < .45 ? -.5 * Math.sin(t / .45 * PI) * r : Math.sin((t - .45) / .55 * PI) * .9 * r; return pose(x / r, x, Math.max(0, x) * .16) }),
    hurt: once(12, t => pose(0, -Math.sin(t * PI) * .16 * r, Math.sin(t * PI) * .08 * r, Math.sin(t * PI) * .2)), die: once(28, t => { const u = ease(clamp(t * 1.2)); return pose(u * 2.2, u * 2.2 * r, 0, u * .5) }),
  } }
}

/** A posture of somebody on two legs, in metres of his own body. */
export interface Posture {
  hips: Vec; turn?: Vec; chest?: Vec; head?: Vec
  /** Where his soles are, right and left, and how each is turned and tilted. */
  feet: readonly [Vec, Vec]; tilt?: readonly [readonly [yaw: number, pitch: number], readonly [yaw: number, pitch: number]]
  /** Which way the knees point: ahead unless he is a frog. */
  knees?: Vec
  hands: readonly [Vec, Vec]; elbow?: Vec; prop?: readonly [at: Vec, turn: Vec]; off?: readonly [at: Vec, turn: Vec]
  pack?: number; tail?: Vec; jaw?: number
}
export function posture(b: Build, { hips, turn: way = [0, 0, 0], chest = [0, 0, 0], head = [0, 0, 0], feet, tilt = [[.2, 0], [-.2, 0]], knees = [1, .08, .2], hands, elbow = [-.5, -.7, .55], prop, off, pack = 0, tail = [0, 0, 0], jaw = 0 }: Posture): Body {
  const l = lengths(b), p = new Body(BIPED), around = turn(way[0], way[1], way[2]), [sx, sy, sz] = l.shoulder
  p.put(HIPS, hips, around); p.hang(CHEST, HIPS, [0, l.waist, 0], turn(chest[0], chest[1] - (b.hunch ?? 0), chest[2])); p.put(HEAD, p.spot(CHEST, l.neck), turn(way[0] + head[0], head[1], head[2])); p.hang(JAW, HEAD, [0, 0, 0], turn(0, -jaw * .55))
  p.hang(PACK, CHEST, b.pack ?? [-sz * .75, sy * .92, 0], turn(0, -pack)); if (b.train) p.hang(TAIL, PACK, b.train, turn(tail[0], tail[1], tail[2])); else p.hang(TAIL, HIPS, b.tail ?? [-l.wide * 1.1, -.01, 0], turn(tail[0], tail[1], tail[2]))
  for (const side of [0, 1] as const) {
    const z = side ? -1 : 1, q = turn(tilt[side][0], tilt[side][1]), up = spun(q, [0, l.ankle, 0]), [x, y, d] = feet[side]
    p.put(FOOT[side], p.limb(LEG[side], SHIN[side], p.spot(HIPS, [0, -.02, l.wide * z]), [x + up[0], y + up[1], d + up[2]], spun(around, [knees[0], knees[1], knees[2] * z]), l.thigh, l.shin), q)
    p.limb(ARM[side], HAND[side], p.spot(CHEST, [sx, sy, sz * z]), hands[side], spun(p.turned(CHEST), [elbow[0], elbow[1], elbow[2] * z]), l.arm, l.fore)
  }
  if (prop) p.put(PROP, prop[0], turn(...prop[1])); else p.hide(PROP); if (off) p.put(OFF, off[0], turn(...off[1])); else p.hide(OFF)
  return p
}
/** Bends the knees another way in every motion: outwards for whoever squats, a little for whoever has ridden all his life. */
export const kneed = (b: Build, [x, y, z]: Vec, names?: readonly ClipName[]) => (rig: Rig) => { const l = lengths(b); return change(rig, p => { const q = p.turned(HIPS); for (const side of [0, 1] as const) { const s = side ? -1 : 1; p.limb(LEG[side], SHIN[side], p.spot(HIPS, [0, -.02, l.wide * s]), p.spot(FOOT[side], [0, 0, 0]), spun(q, [x, y, z * s]), l.thigh, l.shin) } }, names) }
/** Lets both hands reach for something else than the motion had in mind. `where` tells it for either side, in the space of the body. */
export const grasp = (b: Build, where: (pose: Body, side: 0 | 1, t: number) => Vec | null, elbow: Vec = [-.5, -.7, .55]) => { const l = lengths(b), [x, y, z] = l.shoulder; return (p: Body, t: number) => { for (const side of [0, 1] as const) { const s = side ? -1 : 1, to = where(p, side, t); if (to) p.limb(ARM[side], HAND[side], p.spot(CHEST, [x, y, z * s]), to, spun(p.turned(CHEST), [elbow[0], elbow[1], elbow[2] * s]), l.arm, l.fore) } } }

/** Plates of a shell on a ball, all the way around the axis from side to side, or only over a part of it: `from` and `to` are turns
 *  from the top on, ahead is less than 0. Every row is three plates wide. */
export function plated(f: Smith, look: (row: number, k: number) => Paint, [x, y, z]: Vec, r: number, rows: number, { from = 0, to = 1, thick = .09, gap = .86, wide = 1 }: { from?: number; to?: number; thick?: number; gap?: number; wide?: number } = {}) {
  const long = (to - from) * PI * 2 * r / rows * gap
  for (let i = 0; i < rows; i++) { const a = (from + (to - from) * (i + .5) / rows) * PI * 2; for (let k = -1; k <= 1; k++) f.at([x, y, z], [0, a, 0], () => f.at([0, 0, 0], [0, 0, k * .74 * wide], () => f.block(look(i, k), [0, r - thick * .2, 0], [long * (k ? .74 : 1), thick, r * .66 * wide], { edge: .3, taper: [.84, .84] }))) }
  return f
}

// ---- pieces a crowd can afford ------------------------------------------------------------------------------------------------------
/** A strap, a rim or a ring of three rows of corners: half the price of a band, and only good on something that fills it. */
export const ring = (f: Smith, look: Paint, spot: Vec, r: number, tall: number, { round = 9, turn: way = [0, 0, 0], wide = 1, thick = .012 }: { round?: number; turn?: Vec; wide?: number; thick?: number } = {}) => f.turned(look, spot, f.far > 1 ? [[r + thick * .6, -tall / 2], [r + thick * .6, tall / 2]] : [[r - .003, -tall / 2], [r + thick, 0], [r - .003, tall / 2]], { round, turn: way, wide, crease: 3 })
/** A dot or a bead of twenty faces. */
export const bead = (f: Smith, look: Paint, spot: Vec, r: number | Vec, way: Vec = [0, 0, 0]) => f.ball(look, spot, typeof r === 'number' ? [r, r, r] : r, { round: 5, turn: way })
export interface Thin { arm: Paint; fore?: Paint; hand?: Paint; leg?: Paint; shin?: Paint; foot?: Paint; r?: number; q?: number; big?: number; round?: number; /** Bare feet with toes. */ toes?: boolean; /** Fists as large as this. */ fist?: number }
/** Arms and legs of few corners. Without `leg` there are none: a gown hides them. */
export const thin = (t: Tailor, { arm, fore = arm, hand = fore, leg, shin = leg, foot = shin, r = .05, q = .066, big = 1, round = 6, toes, fist = 1.15 }: Thin) => {
  const { f, l, girth: g } = t, tube = (look: Paint, long: number, a: number, b: number, c: number) => f.turned(look, [0, 0, 0], f.far ? [[0, -long - c * .5], [c, -long], [a, .0], [0, a * .5]] : [[0, -long - c * .6], [c, -long], [b, -long * .45], [a, 0], [0, a * .6]], { round, crease: 3 })
  t.pair(ARM, () => tube(arm, l.arm, r * 1.08 * g, r * 1.12 * g, r * .82 * g)).pair(HAND, () => { tube(fore, l.fore * .86, r * .84 * g, r * .95 * g, r * .66 * g); f.ball(hand, [.008, -l.fore, 0], [r * fist * g, r * fist * 1.08 * g, r * fist * .88 * g], { round }) })
  if (!leg || !shin || !foot) return t
  t.pair(LEG, () => tube(leg, l.thigh, q * 1.12 * g, q * 1.14 * g, q * .84 * g)).pair(SHIN, () => tube(shin, l.shin, q * .84 * g, q * .9 * g, q * .6 * g))
  return t.pair(FOOT, () => { const w_ = .092 * big * g, y = -l.ankle; f.block(foot, [.045 * big, y + .032 * big, 0], [.2 * big, .064 * big, w_], { edge: .22, taper: [.62, .82], lean: [-.03 * big, 0] }); if (toes) f.fine(() => { for (let k = -1; k <= 1; k++) bead(f, foot, [.145 * big, y + .024 * big, k * w_ * .36], [.034 * big, .024 * big, w_ * .2]) }) })
}
/** The low skull of a goblin or an imp: broad cheeks, a nose that hangs, ears like blades, light in the eyes. */
export const snout = (t: Tailor, look: Paint, { eye, dark, ears = 1, nose = 1, bite = 4, up = 0 }: { eye: Paint; dark: Paint; ears?: number; nose?: number; bite?: number; /** Which way the ears point: 0 to the sides, 1 up. */ up?: number }) => t.on(HEAD, f => {
  f.ball(look, [.0, .165, 0], [.165, .145, .172], { round: 9 }); f.ball(look, [.055, .085, 0], [.125, .08, .132], { round: 8 }); f.horn(look, [[.145, .165, 0], [.22, .14, 0], [.225 + .02 * nose, .14 - .07 * nose, 0]], .044 * (.6 + .4 * nose), { round: 5 })
  f.keep(() => f.both(() => { f.plate(look, [-.01, .17, .14], [[-.05, -.05], [.045, -.03], [.02, .13 * ears], [-.07 * ears, .3 * ears], [-.06, .1 * ears]], .03, { turn: [0, 0, 1.25 - up * .8] }); f.ball(eye, [.134, .19, .066], [.026, .022, .034], { round: 5, turn: [.3, 0, -.25] }) }))
  f.fine(() => f.both(() => f.block(look, [.135, .226, .064], [.06, .026, .09], { edge: 0, turn: [.35, 0, -.35] })))
}).on(JAW, f => { f.middle(() => f.block(dark, [.13, .075, 0], [.09, .03, .15], { edge: 0 })); f.fine(() => { for (let k = 0; k < bite; k++) { const z = (k / (bite - 1) - .5) * .13; f.gem(BITE, [.172 - Math.abs(z) * .35, .062, z], .012, .042, { sides: 4, tip: .9, foot: 0 }) } }) })
/** Strong legs for a beast, with haunches, at half the price: paws with claws, or hooves. */
export const hocks = (t: Tamer, which: 'front' | 'hind', look: Paint, [r0, r1, r2]: readonly [number, number, number], kind: 'paw' | 'hoof', { shin = look, foot = shin, wide = 1.1 }: { shin?: Paint; foot?: Paint; wide?: number } = {}) => {
  const leg = t.c[which]!, own = which === 'front' ? t.b.FRONT : t.b.HIND, k = which === 'hind' ? 1.35 : 1.15, x = leg.c * (which === 'hind' ? .42 : .12), y = -leg.c * (which === 'hind' ? .9 : .98)
  t.pair([own[0][0], own[1][0]], f => { f.ball(look, [which === 'hind' ? .01 : -.005, -leg.a * .22, 0], [r0 * k, leg.a * .54, r0 * wide], { round: 8 }); f.turned(look, [0, 0, 0], [[r1, -leg.a - r1 * .4], [r0 * .84, -leg.a * .45], [r0 * .6, -leg.a * .2]], { round: 7, crease: 3 }) })
  t.pair([own[0][1], own[1][1]], f => f.turned(shin, [0, 0, 0], [[r2, -leg.b], [r1 * .94, -leg.b * .3], [r1 * .8, r1 * .5]], { round: 7, crease: 3 }))
  return t.pair([own[0][2], own[1][2]], f => {
    if (which === 'front' && kind === 'paw') f.mark('claw', [x + r2 * 2.4, y + r2 * .8, 0]).mark('wrist', [x * .4, y * .4, 0]); f.turned(shin, [0, 0, 0], [[r2 * .95, y + r2 * .5], [r2, 0]], { round: 6, turn: [0, Math.atan2(x, -y), 0] })
    if (kind === 'hoof') f.turned(foot, [x + r2 * .15, y, 0], [[r2 * 1.4, 0], [r2 * 1.05, leg.c * .34], [0, leg.c * .4]], { round: 7 })
    else { f.ball(foot, [x + r2 * .6, y + r2 * .6, 0], [r2 * 1.9, r2 * .78, r2 * 1.4], { round: 7 }); f.fine(() => { for (let i = -1; i <= 1; i++) f.gem(CLAW, [x + r2 * 1.6, y + r2 * .6, i * r2 * .8], r2 * .4, r2 * 1.5, { sides: 3, tip: .9, foot: 0, turn: [i * .2, -PI / 2 - .35, 0] }) }) }
  })
}
/** The turn that lays the upright axis along a way. */
export const along = ([ax, ay, az]: Vec, [bx, by, bz]: Vec): readonly [turn: Vec, long: number] => { const x = bx - ax, y = by - ay, z = bz - az, h = Math.hypot(x, z); return [[Math.atan2(z, x), -Math.atan2(h, y), 0], Math.hypot(h, y)] }
/** A horn, a thorn or a tusk: bent close by, a plain spike from afar, but never gone. */
export const cusp = (f: Smith, look: Paint, path: readonly Vec[], thick: number, round = 5) => f.keep(() => { if (!f.far) { f.horn(look, path, thick, { round }); return } const [way, long] = along(path[0], path[path.length - 1]); f.gem(look, path[0], thick * 1.05, long, { sides: 4, tip: .92, foot: 0, turn: way }) })
/** A straight stick between two spots. */
export const stick = (f: Smith, look: Paint, a: Vec, b: Vec, r: number, r1 = r, round = 5) => { const [way, long] = along(a, b); return f.rod(look, a, r, r1, long, { round, turn: way }) }

// ---- bodies that stand, rock and reel -------------------------------------------------------------------------------------------------
/** Everything above the feet leans, and the feet stay where they are: a drunkard, or somebody on the deck of a ship. */
export const reel = (b: Build, way: (t: number, name: ClipName) => readonly [pitch: number, roll: number], names?: readonly ClipName[]) => (rig: Rig) => {
  const l = lengths(b)
  return change(rig, (p, t, name) => {
    const [pitch, roll] = way(t, name), feet = ([0, 1] as const).map(s => [p.spot(FOOT[s], [0, 0, 0]), p.turned(FOOT[s])] as const); tip(p, pitch, roll)
    for (const side of [0, 1] as const) { const s = side ? -1 : 1, [at, q] = feet[side]; p.put(FOOT[side], p.limb(LEG[side], SHIN[side], p.spot(HIPS, [0, -.02, l.wide * s]), at, spun(p.turned(HIPS), [1, .08, .2 * s]), l.thigh, l.shin), q) }
  }, names)
}
/** Something stuck into the ground: it sways a little, shakes when it is hit and falls over at last. */
export const planted = ({ sway = .025, middle = .6, back = 1 }: { sway?: number; middle?: number; back?: number } = {}): Rig => {
  const pose = (pitch: number, roll: number, yaw = 0, y = 0) => { const p = new Body(1); p.put(0, [0, y, 0], times(turn(yaw), turn(0, pitch, roll))); return p }, shake = (t: number, much: number) => pose(Math.exp(-t * 3.4) * Math.sin(t * 24) * much, Math.exp(-t * 3) * Math.sin(t * 19 + 1) * much * .6), idle = loop(60, t => pose(wave(t) * sway * .5, wave(t, .3) * sway))
  return { bones: 1, upper: new Set(), waist: 0, stride: 1, runs: 1, middle, clips: { idle, guard: idle, walk: idle, run: idle, stun: loop(28, t => pose(wave(t) * .07, wave(t, .25) * .1)), air: loop(18, t => pose(wave(t) * .3, wave(t, .25) * .3, t * PI * 2)), hit: once(22, t => shake(t, .12)), hurt: once(18, t => shake(t, .17)),
    die: once(26, t => { const u = clamp(t / .7), k = u * u; return pose(back * (1.5 * k - Math.max(0, Math.sin((t - .7) / .3 * PI)) * .07), .12 * k) }) } }
}
/** Something without legs that walks all the same: it rocks from one edge of its foot to the other and turns a little each time.
 *  Its second bone is the upper half, or a lid. */
export const waddle = ({ wide, neck, middle, stride = wide * 2.6 }: { wide: number; neck: number; middle: number; stride?: number }): Rig => {
  const pose = ({ pitch = 0, roll = 0, yaw = 0, y = 0, x = 0, up = 0, nod = 0, look = 0 }: { pitch?: number; roll?: number; yaw?: number; x?: number; y?: number; up?: number; nod?: number; look?: number }) => {
    const p = new Body(2), q = times(turn(yaw), turn(0, pitch, roll)), edge: Vec = [pitch > 0 ? -wide * .85 : pitch < 0 ? wide * .85 : 0, 0, roll > 0 ? wide * .85 : roll < 0 ? -wide * .85 : 0], [ex, ey, ez] = spun(q, edge), [fx, , fz] = spun(turn(yaw), edge)
    p.put(0, [x + fx - ex, y - ey, fz - ez], q); p.hang(1, 0, [0, neck + up, 0], turn(look, nod)); return p
  }
  const going = (frames: number, much: number, hop: number) => loop(frames, t => pose({ roll: wave(t) * much, yaw: Math.cos(t * PI * 2) * much * 1.3, y: Math.abs(Math.cos(t * PI * 2)) * hop, nod: Math.cos(t * PI * 4) * much * .2, look: -Math.cos(t * PI * 2) * much * .6 }))
  return { bones: 2, upper: new Set(), waist: 0, stride, runs: stride * 1.35, middle, clips: {
    idle: loop(56, t => pose({ roll: wave(t) * .02, look: track(t, [[0, [0]], [.2, [0]], [.3, [.24]], [.48, [.24]], [.62, [-.2]], [.8, [-.2]], [.92, [0]], [1, [0]]])[0], up: Math.max(0, wave(t * 2)) * .004 })), guard: loop(24, t => pose({ pitch: -.04 + wave(t) * .02, roll: wave(t) * .035 })), walk: going(26, .15, .0), run: going(18, .19, .05), work: loop(24, t => pose({ pitch: -Math.abs(wave(t)) * .1 })),
    air: loop(18, t => pose({ pitch: wave(t) * .4, roll: wave(t, .25) * .4, yaw: t * PI * 2 })), stun: loop(30, t => pose({ pitch: wave(t) * .1, roll: wave(t, .25) * .12, look: wave(t) * .4 })), cheer: loop(20, t => pose({ y: Math.abs(wave(t)) * .12, roll: wave(t) * .07, up: Math.abs(wave(t)) * .03 })), channel: loop(24, t => pose({ up: .03 + wave(t) * .012, look: wave(t) * .06 })),
    // It leans back and drops onto whoever stands in front of it.
    hit: once(26, t => { const [p, x, y] = track(t, [[0, [0, 0, 0]], [.28, [.34, -.08, 0], 'o'], [.36, [.36, -.08, .02]], [STRIKE, [-.3, .16, 0], 'i'], [.6, [-.26, .16, 0]], [1, [0, 0, 0]]]); return pose({ pitch: p, x, y, nod: -p * .3 }) }),
    cast: once(28, t => { const [y, up] = track(t, [[0, [0, 0]], [.3, [.16, .05], 'o'], [.38, [.17, .06]], [STRIKE, [0, 0], 'i'], [.52, [.03, .01], 'o'], [.6, [0, 0]], [1, [0, 0]]]); return pose({ y, up }) }), shout: once(26, t => pose({ up: Math.sin(t * PI) * .05, nod: Math.sin(t * PI) * .12, roll: wave(t * 4) * .03 })),
    hurt: once(16, t => pose({ pitch: Math.exp(-t * 4) * Math.sin(t * 9) * .26, roll: Math.exp(-t * 3) * Math.sin(t * 22) * .1 })), leap: once(20, t => pose({ y: Math.sin(t * PI) * .2, pitch: Math.sin(t * PI * 2) * .2 })), rise: once(20, t => pose({ pitch: 1.4 * (1 - ease(t)) })),
    die: once(26, t => { const u = clamp(t / .72); return pose({ pitch: 1.5 * u * u - Math.max(0, Math.sin((t - .72) / .28 * PI)) * .08, roll: .1 * u }) }), die2: once(26, t => { const u = clamp(t / .72); return pose({ roll: 1.5 * u * u - Math.max(0, Math.sin((t - .72) / .28 * PI)) * .08 }) }),
  } }
}
/** A man's or a woman's face of few corners: skull, chin, nose, eyes that also show from the middle distance, brows and ears. */
export const visage = (t: Tailor, look: Paint, { eye = EYE, brow, nose = look, long = .034, ears = true, jaw = 1, white = true }: { eye?: Paint; brow?: Paint; nose?: Paint; long?: number; ears?: boolean; jaw?: number; white?: boolean } = {}) => t.on(HEAD, f => {
  f.ball(look, [.0, .175, 0], [.152, .165, .145], { round: 10 }); f.ball(look, [.045, .09, 0], [.108, .08, .106 * jaw], { round: 8 }); f.middle(() => f.ball(nose, [.155 + long * .4, .145, 0], [long, .032, .027], { round: 5, turn: [0, -.4, 0] }))
  f.keep(() => { if (f.far < 2) f.both(() => bead(f, eye, [.142, .185, .054], [.014, .02, .018])) }); f.fine(() => { if (white) f.both(() => f.ball(WHITE, [.134, .185, .055], [.014, .021, .032], { round: 6 })) })
  f.middle(() => f.both(() => { if (brow) f.block(brow, [.146, .219, .055], [.02, .016, .062], { edge: 0, turn: [.3, 0, -.12] }); if (ears) bead(f, look, [-.005, .165, .142], [.026, .042, .02]) }))
})
/** A point on an egg with its three half axes, and the turn that stands something upright on it. */
export const egg = ([rx, ry, rz]: Vec, [x, y, z]: Vec): readonly [at: Vec, turn: Vec] => { const l = Math.hypot(x, y, z) || 1, d: Vec = [x / l, y / l, z / l]; return [[d[0] * rx, d[1] * ry, d[2] * rz], along([0, 0, 0], [d[0] / rx, d[1] / ry, d[2] / rz])[0]] }

// ---- in the mirror, and on many legs -----------------------------------------------------------------------------------------------------
const TWINS = [ARM, HAND, LEG, SHIN, FOOT] as const
/** The same motions in a mirror: what the right hand did is now done by the left one. What is not the same on both sides has to be
 *  forged the other way around as well. */
export const mirrored = (rig: Rig): Rig => {
  const other = Array.from({ length: rig.bones }, (_, b) => b); for (const [r, l] of TWINS) { other[r] = l; other[l] = r }
  return change(rig, pose => { const p = pose.p.slice(), q = pose.q.slice(), s = pose.s.slice(); other.forEach((from, b) => { pose.put(b, [p[from * 3], p[from * 3 + 1], -p[from * 3 + 2]], [-q[from * 4], -q[from * 4 + 1], q[from * 4 + 2], q[from * 4 + 3]]); pose.s[b] = s[from] }) })
}
/** Legs of a beetle or a crab with few corners. */
export const shanks = (t: Shell, look: Paint, r0: number, r1: number, joint: Paint = look) => { t.c.legs.forEach(({ a, b }, k) => { t.pair([t.b.LEG(k, 0), t.b.LEG(k, 1)], f => { f.turned(look, [0, 0, 0], [[r0 * .7, -a], [r0 * 1.05, -a * .45], [r0 * .7, r0 * .4]], { round: 6, crease: 3 }); f.middle(() => bead(f, joint, [0, -a, 0], r0 * .95)) }).pair([t.b.LEG(k, 0) + 1, t.b.LEG(k, 1) + 1], f => f.turned(look, [0, 0, 0], [[.004, -b], [r1 * 1.1, -b * .5], [r0 * .62, r0 * .2]], { round: 5, crease: 3 })) }); return t }
/** A drop that hangs, or runs down something. */
export const drip = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, long: number) => f.turned(look, [x, y, z], [[0, -long - r * .5], [r, -long], [r * .5, -long * .4], [r * .7, 0], [0, r * .4]], { round: 5, crease: 3 })
/** A flag on a pole that stands on its own foot: the cloth is a chain of `parts` pieces, each `long` metres, that waves out from the
 *  pole at the height `high`. `way` is where the wind takes it: 0 straight ahead, PI straight back. */
export const waving = ({ high, parts, long, way, much = 1 }: { high: number; parts: number; long: number; way: number; much?: number }): Rig => {
  const pose = (t: number, wild: number, pitch = 0, roll = 0) => { const p = new Body(parts + 1); p.put(0, [0, 0, 0], turn(0, pitch, roll)); for (let k = 0; k < parts; k++) p.hang(k + 1, k, k ? [long, 0, 0] : [0, high, 0], turn((k ? 0 : way) + wave(t, -k * .19) * (.12 + k * .1) * much * wild, k ? wave(t, .3 - k * .2) * .05 * wild : -.05)); return p }
  const idle = loop(48, t => pose(t, 1, 0, wave(t) * .014))
  return { bones: parts + 1, upper: new Set(), waist: 0, stride: 1.2, runs: 1.6, middle: high * .5, clips: { idle, guard: idle, walk: loop(34, t => pose(t, 1.3, wave(t * 2) * .02, wave(t) * .03)), run: loop(24, t => pose(t, 1.6, .06 + wave(t * 2) * .03, wave(t) * .04)), cheer: loop(24, t => pose(t, 1.7, wave(t) * .2, wave(t, .25) * .16)), stun: loop(30, t => pose(t, .6, wave(t) * .06, wave(t, .3) * .06)), air: loop(18, t => pose(t, 2, wave(t) * .3, t * 2)),
    hurt: once(16, t => pose(t, 1.5, Math.exp(-t * 4) * Math.sin(t * 20) * .1)), hit: once(20, t => pose(t, 1.8, Math.exp(-t * 3) * Math.sin(t * 16) * .14)), die: once(26, t => { const u = clamp(t / .75); return pose(t * .6, 1 - u * .7, -1.5 * u * u, .1 * u) }) } }
}
