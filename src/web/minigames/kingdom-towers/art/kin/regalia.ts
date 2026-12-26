// What heroes wear and nobody else: cut stars and suns, wings, halos, blades of six kinds, and the tailor who knows how to make a face.
import type { Model } from '../../scene/cast'
import { ARM, ARM_L, ARM_R, Body, type Build, CHEST, type Clip, type ClipName, FOOT, FOOT_L, FOOT_R, HAND, HAND_L, HAND_R, HEAD, HIPS, JAW, LEG, LEG_L, LEG_R, OFF, PROP, type Rig, SHIN, SHIN_L, SHIN_R, spun, times, track, turn } from '../moves'
import { type Paint, plain, type Point2, shade, type Smith, Tailor, type Vec } from '../wear'

const PI = Math.PI
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const less = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: Vec): Vec => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d] }

// ---- outlines, to the right and up ---------------------------------------------------------------
/** A star; every second point may be shorter. */
export const starry = (many: number, r: number, inner = .42, every = 1): Point2[] => Array.from({ length: many * 2 }, (_, k) => { const a = PI / 2 + k * PI / many, l = k % 2 ? r * inner : k % 4 ? r * every : r; return [Math.cos(a) * l, Math.sin(a) * l] })
export const leafy = (long: number, wide: number, foot = 0): Point2[] => [[0, -foot], [wide * .72, long * .2], [wide, long * .42], [wide * .62, long * .72], [0, long], [-wide * .62, long * .72], [-wide, long * .42], [-wide * .72, long * .2]]
export const shard = (long: number, wide: number, foot = .25): Point2[] => [[0, -long * foot], [wide, long * .12], [wide * .7, long * .62], [0, long], [-wide * .7, long * .62], [-wide, long * .12]]
export const moon = (r: number, open = .55): Point2[] => { const out: Point2[] = []; for (let k = 0; k <= 10; k++) { const a = PI * (.5 + open * .5) + k / 10 * PI * (2 - open); out.push([Math.cos(a) * r, Math.sin(a) * r]) } for (let k = 10; k >= 0; k--) { const a = PI * (.5 + open * .5) + k / 10 * PI * (2 - open), t = Math.sin(k / 10 * PI); out.push([Math.cos(a) * r * (1 - .42 * t), Math.sin(a) * r * (1 - .42 * t) + r * .2 * t]) } return out }
/** A cogwheel; from afar its teeth are plain spikes. */
export const cog = (r: number, teeth: number, deep = .2, plain = false): Point2[] => { const n = plain ? 2 : 4; return Array.from({ length: teeth * n }, (_, k) => { const a = (k + .5) / (teeth * n) * PI * 2, l = k % n < n / 2 ? r * (plain ? 1.04 : 1) : r * (1 - deep); return [Math.cos(a) * l, Math.sin(a) * l] }) }

/** A cut piece with a ridge in its middle, like a jewel or a star on a coat of arms. It looks ahead. */
export function cut(f: Smith, look: Paint, spot: Vec, rim: readonly Point2[], high: number, { turn: way = [0, 0, 0], behind = .5, heart = [0, 0] }: { turn?: Vec; behind?: number; heart?: Point2 } = {}) {
  return f.at(spot, way, () => {
    const points: Vec[] = [], normals: Vec[] = [], tris: number[] = []
    const face = (x: number, a: Point2, b: Point2) => { let p: Vec[] = [[x, heart[1], heart[0]], [0, a[1], a[0]], [0, b[1], b[0]]], n = unit(cross(less(p[1], p[0]), less(p[2], p[0]))); if (n[0] * x < 0) { p = [p[0], p[2], p[1]]; n = [-n[0], -n[1], -n[2]] } const at = points.length; points.push(...p); normals.push(n, n, n); tris.push(at, at + 1, at + 2) }
    rim.forEach((a, k) => { const b = rim[(k + 1) % rim.length]; face(high, a, b); if (behind) face(-high * behind, a, b) })
    f.mesh(look, points, normals, tris)
  })
}
/** A flat wheel that looks ahead. Its whole outline [z, y] has to be seen from the middle, like that of a cog. */
export function disc(f: Smith, look: Paint, spot: Vec, outline: readonly Point2[], thick: number) {
  const points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], h = thick / 2, tri = (n: Vec, a: Vec, b: Vec, c: Vec) => { const m = cross(less(b, a), less(c, a)), back = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0, at = points.length; points.push(a, ...(back ? [c, b] : [b, c])); normals.push(n, n, n); tris.push(at, at + 1, at + 2) }
  outline.forEach(([z, y], k) => { const [w, v] = outline[(k + 1) % outline.length], out = unit([0, w - z, y - v]), n: Vec = out[1] * (y + v) + out[2] * (z + w) < 0 ? [0, -out[1], -out[2]] : out; for (const x of [h, -h]) tri([Math.sign(x), 0, 0], [x, 0, 0], [x, y, z], [x, v, w]); tri(n, [h, y, z], [h, v, w], [-h, y, z]); tri(n, [-h, y, z], [h, v, w], [-h, v, w]) })
  return f.at(spot, () => { f.mesh(look, points, normals, tris) })
}
/** A rim around something round: a third of the triangles of a hoop, whose inner side nobody sees anyway. */
export const rim = (f: Smith, look: Paint, spot: Vec, r: number, thick: number, { round = 12, turn: way = [0, 0, 0], tall = 1, wide = 1 }: { round?: number; turn?: Vec; tall?: number; wide?: number } = {}) => f.turned(look, spot, [[r - thick * .5, -thick * tall], [r + thick, 0], [r - thick * .5, thick * tall]], { round, turn: way, wide, crease: 3 })
/** A thin ring in the air, with three sides: half of the triangles of a hoop. It lies flat unless it is turned. */
export function halo(f: Smith, look: Paint, spot: Vec, r: number, thick: number, { round = 18, turn: way = [0, 0, 0], tall = 1 }: { round?: number; turn?: Vec; tall?: number } = {}) {
  const many = f.far > 1 ? 8 : f.far ? Math.max(8, Math.round(round * .55)) : round, points: Vec[] = [], normals: Vec[] = [], tris: number[] = []
  for (let i = 0; i <= many; i++) { const a = i / many * PI * 2, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { const b = PI / 2 + k * PI * 2 / 3, x = Math.cos(b), y = Math.sin(b); points.push([c * (r + x * thick), y * thick * tall, s * (r + x * thick)]); normals.push([c * x, y, s * x]) } }
  for (let i = 0; i < many; i++) for (let k = 0; k < 3; k++) { const a = i * 3 + k, b = i * 3 + (k + 1) % 3; tris.push(a, b, a + 3, b, b + 3, a + 3) }
  return f.at(spot, way, () => { f.mesh(look, points, normals, tris) })
}
/** Feathers one above the other along the edge of a wing: from the front of it to the back, from the longest to the shortest. */
export function pinion(f: Smith, look: Paint, at: Vec, many: number, long: number, { from = 1.25, to = .1, out = .2, wide = .03, short = .45, step = [-.02, -.012, 0] }: { from?: number; to?: number; out?: number; wide?: number; short?: number; step?: Vec } = {}) {
  const n = f.far > 1 ? Math.ceil(many * .6) : many
  for (let k = 0; k < n; k++) { const t = n < 2 ? 0 : k / (n - 1), a = from + (to - from) * t, l = long * (1 - (1 - short) * t), p: Vec = [at[0] + step[0] * t * many, at[1] + step[1] * t * many, at[2] + step[2] * t * many]; f.blade(look, p, [p[0] - Math.cos(a) * l, p[1] + Math.sin(a) * l, p[2] + out * l], wide * (f.far > 1 ? 1.5 : 1), .55) }
  return f
}
/** Tongues of fire that lick up from a spot. */
export function flames(f: Smith, look: Paint, spot: Vec, size: number, many = 5, lean = 0) {
  return f.at(spot, () => { for (let k = 0; k < many; k++) {
    const a = k / many * PI * 2 + .4, c = Math.cos(a), s = Math.sin(a), l = size * (k ? .62 + .3 * ((k * 3) % 4) / 4 : 1.15), r = k ? size * .24 : 0
    if (f.far) f.blade(look, [c * r * .8, -size * .08, s * r * .8], [c * r - lean * l * 1.1, l, s * r], size * .17, .3)
    else f.horn(look, [[c * r * .6, -size * .1, s * r * .6], [c * r * 1.25 - lean * l * .25, l * .38, s * r * 1.25], [c * r * .7 - lean * l * .7, l * .72, s * r * .7], [c * r * 1.2 - lean * l * 1.15, l, s * r * 1.2]], size * (k ? .15 : .2), { round: 4, flat: .7 })
  } })
}
/** A blossom that looks ahead. */
export function blossom(f: Smith, look: Paint, heart: Paint, spot: Vec, r: number, way: Vec = [0, 0, 0], petals = 5) {
  return f.at(spot, way, () => { for (let k = 0; k < petals; k++) { const a = k / petals * PI * 2 + PI / 2; f.ball(look, [r * .1, Math.sin(a) * r * .58, Math.cos(a) * r * .58], [r * .16, r * .46, r * .42], { round: 7, turn: [0, 0, 0] }) } f.ball(heart, [r * .2, 0, 0], [r * .18, r * .24, r * .24], { round: 6 }) })
}
/** A row of feathers side by side, each a little longer or shorter than the one before it. With a `face` they lie flat in the plane that looks that way. */
export function plumes(f: Smith, look: Paint, many: number, from: (t: number) => Vec, to: (t: number) => Vec, wide: number, belly = .55, face?: Vec, lit = 0) { const n = f.far > 1 ? Math.ceil(many * .6) : many, w = wide * (f.far > 1 ? 1.5 : 1); for (let k = 0; k < n; k++) { const t = n < 2 ? 0 : k / (n - 1); if (face) vane(f, look, from(t), to(t), w, face, belly, lit); else f.blade(look, from(t), to(t), w, belly) } return f }
/** One feather of a wing: broad towards its end, a little bent, seen from both sides. */
export function vane(f: Smith, look: Paint, from: Vec, to: Vec, w: number, face: Vec, belly = .6, lit = 0) {
  const way = less(to, from), x = unit(way), side = unit(cross(face, x)), n = unit(cross(x, side)), at = (t: number, s: number, up: number): Vec => [from[0] + way[0] * t + side[0] * w * s + n[0] * up, from[1] + way[1] * t + side[1] * w * s + n[1] * up, from[2] + way[2] * t + side[2] * w * s + n[2] * up]
  const points = [at(0, -.35, 0), at(0, .35, 0), at(belly, .95, -w * .18), at(.9, .6, -w * .1), at(1, 0, 0), at(.9, -.6, -w * .1), at(belly, -.95, -w * .18), at(belly * .8, 0, w * .16)], rim_ = [0, 1, 2, 3, 4, 5, 6], tris: number[] = [], out = points.map((_, k): Vec => k === 7 ? n : unit([n[0] + (k > 0 && k < 4 ? 1 : k > 4 || !k ? -1 : 0) * side[0] * .5, n[1] + (k > 0 && k < 4 ? 1 : k > 4 || !k ? -1 : 0) * side[1] * .5, n[2] + (k > 0 && k < 4 ? 1 : k > 4 || !k ? -1 : 0) * side[2] * .5]))
  rim_.forEach((a, k) => { const b = rim_[(k + 1) % 7]; if (f.far > 1 && (k === 0 || k === 3)) return; tris.push(7, b, a) })
  // Wings of light are bright on both sides, whatever the sun does.
  const m = points.length, up = (v: Vec): Vec => lit ? unit([v[0] * (1 - lit), v[1] * (1 - lit) + lit, v[2] * (1 - lit)]) : v; return f.mesh(look, [...points, ...points], [...out.map(up), ...out.map((v): Vec => up([-v[0], -v[1], -v[2]]))], [...tris, ...tris.map((_, k) => tris[k - k % 3 + 2 - k % 3] + m)])
}
/** A spike of a sun, to the right and up: from one distance to another, in a direction. */
const ray = (a: number, r0: number, r1: number, w: number): Point2[] => ([[r0, 0], [r0 + (r1 - r0) * .26, w], [r1, 0], [r0 + (r1 - r0) * .26, -w]] as const).map(([d, s]) => [Math.cos(a) * d - Math.sin(a) * s, Math.sin(a) * d + Math.cos(a) * s])
/** Spikes all around a disc that looks ahead, from one angle to another. */
export function rays(f: Smith, look: (k: number) => Paint, spot: Vec, many: number, r0: number, long: (k: number) => number, w: number, { from = 0, to = 1, high = w * .5 }: { from?: number; to?: number; high?: number } = {}) { const whole = to - from > .99; for (let k = 0; k < many; k++) { const a = (from + (to - from) * k / (whole ? many : many - 1)) * PI * 2; cut(f, look(k), spot, ray(a, r0, r0 + long(k), w), high, { heart: [Math.cos(a) * (r0 + long(k) * .26), Math.sin(a) * (r0 + long(k) * .26)] }) } return f }
/** Part of a ring that looks ahead. */
export const arc = (f: Smith, look: Paint, spot: Vec, r: number, thick: number, from = 0, to = .5, parts = 14) => { const n = f.far > 1 ? 6 : f.far ? 9 : parts; return f.bent(look, Array.from({ length: n + 1 }, (_, k): Vec => { const a = (from + (to - from) * k / n) * PI * 2; return [spot[0], spot[1] + Math.sin(a) * r, spot[2] + Math.cos(a) * r] }), thick, { round: 5 }) }

// ---- motions of what is not sewn on -----------------------------------------------------------------
/** From 0 to 1 and back around the moment a blow lands. */
export const burst = (t: number, at = .45, before = .3, after = .4) => t < at ? Math.max(0, 1 - (at - t) / before) ** 2 : Math.max(0, 1 - (t - at) / after)
const CALM: ReadonlySet<ClipName> = new Set(['idle', 'guard', 'walk', 'stun'])
export const falls = (clip: ClipName) => clip.startsWith('die')
/** Goes round and round over the head or the hips: `parts` equal pieces, so that no jump is seen between two rounds. */
export const orbit = (on: number, at: Vec, parts: number, { tilt = 0, bob = .02, upright = false }: { tilt?: number; bob?: number; upright?: boolean } = {}) => (pose: Body, first: number, t: number, clip: ClipName) => {
  const angle = t * PI * 2 / parts * (clip === 'idle' ? 2 : CALM.has(clip) ? 1 : 2), q = turn(-angle), y = at[1] + Math.sin(t * PI * 2) * bob
  if (upright) { const [x, h, z] = pose.spot(on, [0, 0, 0]); pose.put(first, [x + at[0], h + y, z + at[2]], q) } else pose.hang(first, on, [at[0], y, at[2]], times(turn(0, tilt), q))
  if (falls(clip)) pose.s[first] = Math.max(.001, 1 - t * 2.2)
}
/** How far wings are open (0 folded, 1 spread) and raised, and how fast they beat, for every motion. */
const FLIGHT: Partial<Record<ClipName, (t: number) => readonly [open: number, up: number]>> = {
  idle: t => [.34 + .05 * Math.sin(t * PI * 2), .1 + .06 * Math.sin(t * PI * 2 - 1)], guard: t => [.5 + .06 * Math.sin(t * PI * 2), .3 + .1 * Math.sin(t * PI * 2)], walk: t => [.3 + .04 * Math.sin(t * PI * 4), .1 + .06 * Math.sin(t * PI * 4 + 1)], run: t => [.62 + .08 * Math.sin(t * PI * 2), .25 + .35 * Math.sin(t * PI * 2)],
  air: t => [.8, .5 * Math.sin(t * PI * 2)], stun: t => [.15 + .05 * Math.sin(t * PI * 2), -.25], cheer: t => [1, .35 + .5 * Math.sin(t * PI * 2)], channel: t => [1, .55 + .12 * Math.sin(t * PI * 2)], work: t => [.3, .1 + .1 * Math.sin(t * PI * 2)],
  hurt: t => [.5 + .4 * burst(t, .2, .2, .7), .1], block: t => [.3 + .3 * Math.sin(t * PI), .1], shout: t => { const k = burst(t, .4, .3, .55); return [.4 + .6 * k, .2 + .6 * k] },
  leap: t => { const [o, u] = track(t, [[0, [.4, .8]], [.16, [1, -.5], 'o'], [.4, [1, .5]], [.8, [.9, .8]], [.92, [.7, -.2]], [1, [.4, .1]]]); return [o, u] }, rise: t => [.2 + .5 * Math.sin(t * PI), .3 * t],
}
const STROKE = (t: number): readonly [number, number] => { const [o, u] = track(t, [[0, [.45, .25]], [.3, [.95, .85], 'o'], [.45, [.8, -.25], 'i'], [.65, [.6, -.1]], [1, [.45, .25]]]); return [o, u] }
/** Wings on the back: the root and the tip of the right one, then of the left one. */
export const winged = (at: Vec, arm: number, { on = CHEST, much = 1, rest = 0 }: { on?: number; much?: number; /** How far they are open even at rest. */ rest?: number } = {}) => (pose: Body, first: number, t: number, clip: ClipName) => {
  const [wide, up] = falls(clip) ? [.35 + .4 * t, -.3 * t] : (FLIGHT[clip] ?? STROKE)(t), open = wide + (1 - wide) * rest
  for (const side of [0, 1] as const) { const s = side ? -1 : 1; pose.hang(first + side * 2, on, [at[0], at[1], at[2] * s], turn(s * (1.15 - open * .95 * much), 0, s * (-.35 - up * .75))); pose.hang(first + side * 2 + 1, first + side * 2, [0, 0, arm * s], turn(s * (.95 - open * .75), 0, s * (.25 - up * .35))) }
}

// ---- one pose out of others ----------------------------------------------------------------------------
/** The whole body turned about the upright axis through its hips. */
export function spin(pose: Body, angle: number) {
  const q = turn(angle), x = pose.p[0], z = pose.p[2]
  for (let b = 0; b < pose.bones; b++) { const [a, h, c] = spun(q, [pose.p[b * 3] - x, pose.p[b * 3 + 1], pose.p[b * 3 + 2] - z]), r = times(q, pose.turned(b)); pose.put(b, [a + x, h, c + z], r) }
  return pose
}
/** Somewhere between two poses of the same skeleton. */
export function between(a: Body, b: Body, t: number) {
  for (let k = 0; k < a.bones; k++) {
    const p = a.turned(k), q = b.turned(k), s = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1, r = p.map((v, i) => v + (q[i] * s - v) * t), l = Math.hypot(...r) || 1
    a.put(k, [0, 1, 2].map(i => a.p[k * 3 + i] + (b.p[k * 3 + i] - a.p[k * 3 + i]) * t) as unknown as Vec, [r[0] / l, r[1] / l, r[2] / l, r[3] / l]); a.s[k] += (b.s[k] - a.s[k]) * t
  }
  return a
}
/** Bends everything above the waist back or ahead. */
export function lean(pose: Body, rig: Rig, pitch: number, yaw = 0) {
  const at: Vec = [pose.p[0], pose.p[1] + rig.waist, pose.p[2]], q = turn(yaw, pitch)
  for (const b of rig.upper) { const [x, y, z] = spun(q, [pose.p[b * 3] - at[0], pose.p[b * 3 + 1] - at[1], pose.p[b * 3 + 2] - at[2]]); pose.put(b, [x + at[0], y + at[1], z + at[2]], times(q, pose.turned(b))) }
  return pose
}

const OTHER = new Map([[ARM_R, ARM_L], [HAND_R, HAND_L], [LEG_R, LEG_L], [SHIN_R, SHIN_L], [FOOT_R, FOOT_L], [PROP, OFF]].flatMap(([a, b]) => [[a, b], [b, a]] as [number, number][]))
/** The same pose in a mirror: what the right hand did is done by the left one. */
export function mirrored(from: Body) {
  const pose = new Body(from.bones)
  for (let b = 0; b < from.bones; b++) { const a = OTHER.get(b) ?? b, [x, y, z, w] = from.turned(a); pose.put(b, [from.p[a * 3], from.p[a * 3 + 1], -from.p[a * 3 + 2]], [-x, -y, z, w]); pose.s[b] = from.s[a] }
  return pose
}
/** A motion made out of another one, moment by moment. */
export const after = (clip: Clip, change: (pose: Body, t: number) => Body, frames = clip.frames): Clip => ({ frames, loop: clip.loop, at: t => change(clip.at(t), t) })
/** Slower, faster, or only a part of a motion: `when` says which moment of it is shown. */
export const paced = (clip: Clip, when: (t: number) => number, frames = clip.frames): Clip => ({ frames, loop: clip.loop, at: t => clip.at(Math.max(0, Math.min(1, when(t)))) })

/** A staff that leans away from the head while its owner is calm, so that nobody has to look past it. */
export const tilted = (rig: Rig, much: number, calm: readonly ClipName[] = ['idle', 'walk', 'run']): Rig => ({ ...rig, clips: { ...rig.clips, ...Object.fromEntries(calm.filter(name => rig.clips[name]).map(name => [name, after(rig.clips[name]!, pose => { const at = pose.spot(PROP, [0, 0, 0]); pose.put(PROP, at, times(turn(0, 0, much), pose.turned(PROP))); return pose })])) } })

/** Whoever wears a long robe hurries with small steps: high knees would tear it. */
export const robed = (rig: Rig): Rig => ({ ...rig, clips: { ...rig.clips, run: after(rig.clips.walk!, pose => lean(pose, rig, -.17), 18) } })

// ---- the tailor of heroes ---------------------------------------------------------------------------------
export class Master extends Tailor {
  /** Worn from this stage of growth on. */
  rank(from: number, work: () => void) { this.f.rank(from, work); return this }
  /** A trunk with a waist. */
  trunk(look: Paint, { chest = .125, waist = .09, hips = .108, wide = 1.3, low = look, neck = look, r = .044 }: { chest?: number; waist?: number; hips?: number; wide?: number; low?: Paint; neck?: Paint; r?: number } = {}) {
    const { l } = this, s = l.shoulder[1], h = l.waist
    this.on(HIPS, f => f.turned(low, [0, 0, 0], [[0, -.1], [hips * .7, -.08], [hips * 1.02, -.02], [hips * .98, h * .35], [waist * 1.03, h]], { round: 13, wide, crease: 1.4 }))
    return this.on(CHEST, f => { f.turned(look, [0, 0, 0], [[waist * 1.02, -.02], [waist, s * .08], [waist * 1.12, s * .28], [chest * .98, s * .56], [chest, s * .72], [chest * .9, s * .92], [chest * .6, s * 1.08], [0, s * 1.16]], { round: 14, wide, crease: 1.4 }); f.turned(neck, [l.neck[0] - .012, l.neck[1] - .085, 0], [[r * 1.5, -.02], [r, .03], [r, .12]], { round: 9 }) })
  }
  /** An arm or a leg: round above, a muscle, thin at the end. */
  part(look: Paint, long: number, top: number, end: number, belly = .1, round = 9) { const thick = Math.max(end, top) * (1 + belly); return this.f.turned(look, [0, -long, 0], this.f.far ? [[end, -.006], [thick, long * .6], [top * .7, long + top * .4]] : [[end * .96, -.006], [end * (1 + belly * .4), long * .24], [thick, long * .66], [top, long], [top * .6, long + top * .5]], { round, crease: 3 }) }
  limbs(arm: Paint, leg: Paint, { r = .047, q = .068, hand = arm, fore = arm, shin = leg, thighs = true }: { r?: number; q?: number; hand?: Paint; fore?: Paint; shin?: Paint; /** Nobody ever sees them below a long robe. */ thighs?: boolean } = {}) {
    const { l } = this
    this.pair(ARM, () => this.part(arm, l.arm, r * 1.12, r * .9)); this.pair(HAND, f => { this.part(fore, l.fore * .9, r * .95, r * .68, .12); this.fist(f, hand, r) })
    if (thighs) this.pair(LEG, () => this.part(leg, l.thigh, q * 1.12, q * .82, .04)); return this.pair(SHIN, () => this.part(shin, l.shin, q * .84, q * .58, .16))
  }
  /** A hand that is closed around something. */
  fist(f: Smith, hand: Paint, r = .047) {
    const y = -this.l.fore
    f.block(hand, [.0, y, 0], [r * 1.35, r * 1.5, r * 1.45], { edge: .32 }); f.fine(() => { for (let k = 0; k < 4; k++) f.block(hand, [r * .72, y + r * .02, (k - 1.5) * r * .42], [r * .72, r * 1.18, r * .36], { edge: 0 }); f.bent(hand, [[0, y + r * .5, -r * .7], [r * .7, y + r * .35, -r * .9], [r * 1.1, y - r * .1, -r * .55]], r * .25, { round: 4 }) })
  }
  /** Something that sits on the shoulders without turning with the arms: ahead, up and outwards from the joint. */
  perch(work: (f: Smith) => void) { const [x, y, z] = this.l.shoulder; return this.on(CHEST, f => f.both(() => f.at([x, y, z], () => work(f)))) }
  /** Boots with a sole, a toe cap and a cuff. */
  shoes(look: Paint, trim: Paint, { r = .06, tall = .7, cuff = 1.3, sole = plain(0x3a2c26), big = 1, toe = look }: { r?: number; tall?: number; cuff?: number; sole?: Paint; big?: number; toe?: Paint } = {}) {
    const { l } = this, h = l.shin * tall
    this.pair(SHIN, f => { f.turned(look, [0, -l.shin, 0], [[r * .86, -.03], [r * .84, h * .22], [r * 1.12, h * .66], [r * cuff, h], [r * .9, h + .008]], { round: 10, crease: .9 }); rim(f, trim, [0, -l.shin + h * .985, 0], r * cuff * .98, .011, { round: 10 }) })
    return this.pair(FOOT, f => { const a = l.ankle, w = .085 * big; f.block(look, [w * .3, -a * .42, 0], [w * 2.0, a * .84, w * 1.12], { edge: .3, taper: [.66, .82], lean: [-w * .3, 0] }); f.ball(toe, [w * 1.15, -a * .54, 0], [w * .64, a * .46, w * .6], { round: 8 }); f.middle(() => f.ball(sole, [w * .5, -a * .9, 0], [w * 1.34, a * .15, w * .66], { round: 8 })); f.fine(() => rim(f, trim, [w * .1, -a * .1, 0], w * .62, .01, { round: 9 })) })
  }
  /** A face one can recognise: eyes with a colour, lids, lashes, brows, a mouth. */
  face(look: Paint, { eye = 0x4a6a8a, hair = 0x5a4030, lady = true, mouth = 0xb0685a, stern = .1, ears = true, chin = true, lid = .6, glow }: { eye?: number; hair?: number; lady?: boolean; mouth?: number; stern?: number; ears?: boolean; /** None below a beard. */ chin?: boolean; lid?: number; glow?: Paint } = {}) {
    const lash = plain(shade(hair, .36)), w = lady ? 1 : 1.08, lids = { ...look, c: shade(look.c, .9) }
    this.on(HEAD, f => { f.ball(look, [-.004, .182, 0], [.146, .158, .143], { round: 14 }); if (chin) f.ball(look, [.034, .116, 0], [.11, .1, .1 * w], { round: 11 }); f.bent(look, [[.142, .188, 0], [.157, .152, 0], [.15, .132, 0]], [.008, .015, .011], { round: 6 }); if (chin) f.fine(() => f.bent(plain(mouth), [[.127, .094, .03], [.142, .088, 0], [.127, .094, -.03]], [.003, .0065, .003], { round: 5 })) })
    if (chin) this.on(JAW, f => f.ball(look, [.056, .07, 0], [.074, .046, .062 * w], { round: 9 }))
    return this.pair([HEAD, HEAD], f => {
      f.ball(plain(0xf4efe6), [.114, .172, .056], [.028, .032, .034], { round: 9 }); f.ball(glow ?? plain(eye), [.133, .17, .057], [.0125, .025, .0205], { round: 8 })
      f.fine(() => { f.ball(plain(0x17120f), [.14, .169, .057], [.0075, .015, .0115], { round: 6 }); f.ball(plain(0xffffff), [.1455, .179, .05], [.004, .006, .005], { round: 5 }); f.ball(lids, [.114, .173, .056], [.0335, .0375, .039], { round: 9, from: lid, turn: [0, .12, 0] }); f.bent(lash, [[.143, .188, .02], [.149, .197, .054], [.124, .189, .09], ...lady ? [[.112, .196, .104] as Vec] : []], lady ? [.004, .008, .0065, .002] : [.003, .005, .003], { round: 5 }) })
      f.bent(plain(shade(hair, .8)), [[.15, .222 - stern * .14, .018], [.147, .234, .054], [.12, .222 + stern * .05, .092]], [.005, lady ? .0075 : .012, .004], { round: 5 })
      if (ears) f.ball(look, [-.005, .165, .142], [.026, .038, .016], { round: 6 })
    })
  }
  /** Hair that lies close to the head. The rest of it is made of locks. */
  crop(look: Paint, { from = .5, tip = .42, by = 1 }: { from?: number; tip?: number; by?: number } = {}) { return this.on(HEAD, f => { f.ball(look, [-.014, .182, 0], [.166 * by, .178 * by, .162 * by], { round: 14, from, turn: [0, tip, 0] }) }) }
  /** Locks along paths, on both sides of the head. */
  locks(look: Paint, paths: readonly (readonly Vec[])[], thick = .03, { flat = .5, both = true }: { flat?: number; both?: boolean } = {}) { return this.on(HEAD, f => { const work = () => { for (const p of paths) f.horn(look, p, thick, { round: 6, flat }) }; if (both) f.both(work); else work() }) }
  /** A hood with an open face and a tip that hangs down behind. */
  cowl(look: Paint, trim: Paint, { lining = look, peak = .12, open = 0, deep = 0, on = HEAD }: { lining?: Paint; peak?: number; open?: number; deep?: number; on?: number } = {}) {
    return this.on(on, f => {
      const many = f.far === 0 ? 14 : f.far === 1 ? 9 : 6, ring = (cx: number, cy: number, up: number, low: number, w: number, tilt = 0): Vec[] => Array.from({ length: many + 1 }, (_, k) => { const a = -PI / 2 + k / many * PI * 2, s = Math.sin(a); return [cx + tilt * s, cy + s * (s > 0 ? up : low), -Math.cos(a) * w] })
      const front = ring(.112 + deep, .178, .172 + open, .172, .146 + open, .03 + deep * .6), rows = [front, ring(.06, .18, .196, .178, .176), ring(-.05, .185, .204, .182, .186), ring(-.15, .2, .16, .168, .15), ring(-.2 - peak * .3, .235, .09, .12, .09), ring(-.22 - peak, .25 - peak * .35, .012, .02, .012)]
      f.sheet(look, rows, .012); if (lining !== look) f.sheet(lining, [ring(.108 + deep, .178, .164 + open, .164, .139 + open, .03 + deep * .6), ring(.05, .18, .184, .168, .166), ring(-.03, .185, .19, .172, .174)], .004)
      f.bent(trim, front, .0115, { round: 5 })
    })
  }
  /** A mantle over the shoulders, with a border; `leaves` hang from its edge. */
  shawl(look: Paint, trim: Paint, { r = .215, high = .345, low = .19, wide = 1.24, leaves = 0, long = .09 }: { r?: number; high?: number; low?: number; wide?: number; leaves?: number; long?: number } = {}) {
    return this.on(CHEST, f => { f.turned(look, [0, 0, 0], [[r, low], [r * .97, low + (high - low) * .3], [r * .72, low + (high - low) * .72], [r * .42, high]], { round: 15, wide, crease: 2 }); rim(f, trim, [0, low + .004, 0], r, .011, { round: 15, wide }); if (leaves) f.middle(() => f.around(leaves, 1, ([x, , z]) => f.blade(look, [x * r * .99, low + .01, z * r * wide * .99], [x * r * 1.1, low - long, z * r * wide * 1.08], PI * r / leaves * 1.15, .4), .5)) })
  }
  /** Plates over a shoulder, one above the other, each with a rim. */
  lames(look: Paint, trim: Paint, { r = .092, many = 3, out = .012, step = .042, grow = .06 }: { r?: number; many?: number; out?: number; step?: number; grow?: number } = {}) {
    return this.pair(ARM, f => { for (let k = many - 1; k >= 0; k--) { const s = r * (1 + (k ? -k * grow : 0)), y = .022 - k * step; f.at([0, y, out], [0, 0, .32], () => { f.ball(look, [0, 0, 0], [s * 1.04, s * .92, s * 1.08], { round: 10, from: .5 }); rim(f, trim, [0, -.002, 0], s * 1.05, .0095, { round: 10 }) }) } })
  }
}
/** Shields and swords of heroes grow with them, so one model holds all four stages. */
export const hero = (name: string, build: Build, rig: Rig, work: (t: Master) => void, { girth = 1, tall = 1.45 }: { girth?: number; tall?: number } = {}): Model => ({ name, rig, tall, build: f => work(new Master(f, build, girth)) })
