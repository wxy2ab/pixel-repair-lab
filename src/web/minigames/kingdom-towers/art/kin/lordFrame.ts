// The lords of the chapters were moved by tables in the older game: which of its joints turns how, for a step, a blow drawn back, a blow
// landed, a spell and its release. Bodies that float or run on wheels still are, and this turns such a table into a skeleton of ours.
// Its joints get the motions every body has: the table is asked for moments of them, and what it never knew (being stunned, falling
// apart) is added here. Places are given in our axes: x ahead, y up, z to its right.
import { glacierMoves } from '../../../hero-towers/lordGlacier'
import { arcaneMoves } from '../../../hero-towers/lordArcane'
import type { JointMotion, LordMoves, LordPose } from '../../../hero-towers/lordPose'
import { warMoves } from '../../../hero-towers/lordWar'
import { wildMoves } from '../../../hero-towers/lordWild'
import { Body, type Clip, type ClipName, clamp, ease, type Key, lerp, loop, once, plus, type Quat, type Rig, spun, step, STRIKE, times, track, turn, wave } from '../moves'
import type { Smith, Vec } from '../smith'
import { gather, heavy, swell } from './bossKit'

export const TABLES: LordMoves = { ...arcaneMoves, ...glacierMoves, ...warMoves, ...wildMoves }
const PI = Math.PI, STILL: LordPose = { time: 0, walk: 0, stride: 0, wind: 0, attack: 0, cast: 0, release: 0, phase: 1 }
/** Where a joint of the table is, and how it is turned and moved, in our axes. The older models look along −Y, with +Z up and +X to their left. */
export function placed(m: JointMotion | undefined): { pivot: Vec; q: Quat; by: Vec } {
  if (!m) return { pivot: [0, 0, 0], q: [0, 0, 0, 1], by: [0, 0, 0] }
  const [x, y, z, rx, ry, rz, dx = 0, dy = 0, dz = 0] = m; return { pivot: [-y, z, -x], q: times(times(turn(0, -rx), turn(0, 0, -ry)), turn(-rz)), by: [-dy, dz, -dx] }
}
/** A line for such a table written in our axes: where the joint is, how it turns there (yaw, pitch, roll) and which way it moves. */
export const line = ([x, y, z]: Vec, [yaw, pitch, roll]: Vec = [0, 0, 0], [ahead, over, right]: Vec = [0, 0, 0]): JointMotion => [-z, -x, y, -pitch, -roll, -yaw, -right, -ahead, over]
/** Where something falls and how it lies there: yaw, pitch, roll. `at` is the share of the motion at which it comes off. */
export interface Fall { to: Vec; lie?: Vec; at?: number }
export interface FrameWay {
  /** Its joints. The first one carries the others along when the whole body leans, is thrown or falls. */
  joints: readonly string[]
  /** Joints which go with the first one in every motion, not only then. */
  rides?: readonly string[]
  /** Joints that go round without ever stopping: how often in one round of `idle` and in what plane. Their table is not asked for the time. */
  spins?: Readonly<Record<string, { turns: number; axis: 'x' | 'y' | 'z' }>>
  /** Bones that stay with the ground when the upper part of the body aims somewhere. The first one always does. */
  low?: readonly string[]
  /** Metres that one round of its steps carries it, and one round of its run: half as much again by default. */
  stride?: number; runs?: number
  /** Height of its middle, and of the point its upper part turns about. */
  middle: number; waist?: number
  /** Where its parts lie in the end. Those without a place of their own lie where the first one takes them. */
  ends?: Readonly<Record<string, Fall>>
  /** The other blow is the first one with both sides changed. It only looks right for bodies that are the same on either side. */
  mirrored?: boolean
  /** Other tables, or a change to this one. */
  moves?: (joint: string, p: LordPose) => JointMotion | undefined
  /** Whatever else moves. `more` is the number of bones of its own it has, which come after the joints. */
  more?: number; also?: (pose: Body, t: number, clip: ClipName, p: LordPose) => void
  /** Stronger or weaker envelopes for single motions. */
  acts?: Partial<Record<ClipName, (t: number) => Partial<LordPose>>>
}
export interface LordFrame {
  rig: Rig; /** Number of each joint. */ b: Readonly<Record<string, number>>
  /** Forges something on a joint, but in the space of the whole body as it stands at rest: nobody has to know where the joint is. */
  on(f: Smith, joint: string, work: (f: Smith) => void): Smith
  /** Where that joint is at rest. */
  home(joint: string): Vec
}
const up = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a))), about = (n: 'x' | 'y' | 'z', a: number): Quat => n === 'y' ? turn(a) : n === 'z' ? turn(0, a) : turn(0, 0, a)
const mixed = (a: Quat, b: Quat, u: number): Quat => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, k) => v * (1 - u) + b[k] * u * s), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l] }
/** The other side of a joint: east and west, left and right, port and starboard, and everything that ends in l or r. */
export const across = (j: string): string => ({ left: 'right', right: 'left', east: 'west', west: 'east', port: 'starboard', starboard: 'port' } as Record<string, string>)[j] ?? j.replace(/([lr])(\d?)$/, (_, s: string, n: string) => (s === 'l' ? 'r' : 'l') + n)

/** What the table is told in each motion. A blow falls at .45 of it, and a spell is let go then. */
export const SPANS: Partial<Record<ClipName, { frames: number; seconds: number; round?: boolean; pose: (t: number) => Partial<LordPose> }>> = {
  idle: { frames: 60, seconds: 3.2, round: true, pose: () => ({}) }, guard: { frames: 36, seconds: 1.5, round: true, pose: t => ({ wind: .16 + .1 * wave(t) }) },
  walk: { frames: 36, seconds: 1.15, round: true, pose: t => ({ walk: t * PI * 2, stride: 1 }) }, run: { frames: 24, seconds: .7, round: true, pose: t => ({ walk: t * PI * 2, stride: 1.45, wind: .12 }) },
  hit: { frames: 38, seconds: 1.2, pose: t => ({ wind: up(t, 0, .3) * (1 - up(t, .37, STRIKE)), attack: clamp((t - .36) / .09) ** 2 * (1 - up(t, .55, .95)) }) },
  hit2: { frames: 38, seconds: 1.2, pose: t => ({ wind: up(t, 0, .27) * (1 - up(t, .37, STRIKE)), attack: .7 * clamp((t - .36) / .09) ** 2 * (1 - up(t, .5, .9)), release: .6 * clamp((t - .38) / .07) ** 2 * (1 - up(t, .52, .95)) }) },
  cast: { frames: 48, seconds: 1.6, pose: t => ({ cast: up(t, 0, .4) * (1 - up(t, STRIKE, .6)), release: clamp((t - STRIKE) / .06) * (1 - up(t, .58, .97)) }) },
  channel: { frames: 40, seconds: 1.8, round: true, pose: t => ({ cast: .92 + .08 * wave(t * 2) }) }, shout: { frames: 40, seconds: 1.5, pose: t => ({ cast: .85 * up(t, 0, .26) * (1 - up(t, .34, .44)), release: clamp((t - .34) / .07) * (1 - up(t, .6, 1)) }) },
  hurt: { frames: 16, seconds: .5, pose: t => ({ wind: .5 * Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2) }) }, stun: { frames: 40, seconds: 2.1, round: true, pose: () => ({ wind: .25 }) }, air: { frames: 24, seconds: .9, round: true, pose: t => ({ walk: t * PI * 2, stride: .8, cast: .3 + .2 * wave(t) }) },
  rise: { frames: 46, seconds: 1.8, pose: t => ({ cast: .8 * up(t, .4, .66) * (1 - up(t, .8, 1)) }) }, die: { frames: 52, seconds: 1.9, pose: t => ({ wind: .7 * up(t, 0, .1) * (1 - up(t, .2, .5)) }) }, die2: { frames: 46, seconds: 1.6, pose: t => ({ attack: .5 * up(t, 0, .1) * (1 - up(t, .15, .5)) }) },
}
export function lordFrame(model: string, o: FrameWay): LordFrame {
  const { joints, rides = [], spins = {}, low = [], ends = {}, more = 0 } = o, ask = (joint: string, p: LordPose) => { const own = o.moves?.(joint, p); return own ?? TABLES[model]?.(joint, p) }
  const b = Object.fromEntries(joints.map((j, k) => [j, k])), homes = joints.map(j => placed(ask(j, STILL)).pivot), root = homes[0], height = Math.max(.01, root[1])
  /** Where a joint is at one moment of the table. */
  const spot = (k: number, p: LordPose, turned: number): [Vec, Quat] => { const { pivot, q, by } = placed(ask(joints[k], p)), spin = spins[joints[k]], h = homes[k], d = spun(q, [h[0] - pivot[0], h[1] - pivot[1], h[2] - pivot[2]]); return [plus(plus(pivot, by), d), spin ? times(q, about(spin.axis, turned * spin.turns * PI * 2)) : q] }
  const mirror = ([p, q]: [Vec, Quat]): [Vec, Quat] => [[p[0], p[1], -p[2]], [-q[0], -q[1], q[2], q[3]]], other = joints.map((j, k) => { const n = joints.indexOf(across(j)); return n < 0 ? k : n }), carried = new Set(rides.map(j => b[j]))
  /** How the body as a whole leans, sways, sinks and is thrown about: a turn about the ground below it, and a way. */
  const whole = (clip: ClipName, t: number): [Vec, Quat] => {
    if (clip === 'stun') return [[.04 * wave(t, .2) * height, 0, .05 * wave(t) * height], turn(.1 * wave(t, .1), .07 * wave(t * 2, .3) - .06, .12 * wave(t))]
    if (clip === 'hurt') { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2); return [[-.12 * k * height, 0, 0], turn(.1 * k, .2 * k, .05 * k)] }
    if (clip === 'air') return [[0, 0, 0], turn(.2 * wave(t), .16 * wave(t, .2), .22 * wave(t, .1))]
    if (clip === 'run') return [[0, .04 * height * Math.abs(wave(t)), 0], turn(0, -.12)]
    if (clip === 'rise') { const u = up(t, .1, .62); return [[0, -.32 * height * (1 - u), 0], turn(-.5 * (1 - u), -.12 * (1 - u) + .06 * Math.sin(clamp((t - .5) / .3) * PI))] }
    return [[0, 0, 0], [0, 0, 0, 1]]
  }
  const living = (clip: ClipName, t: number, p: LordPose, flip: boolean): Body => {
    const { seconds, round } = SPANS[clip]!, pose = new Body(joints.length + more), [by, lean] = whole(clip, t), spun_ = clip === 'channel' ? t * 2 : clip === 'hit' || clip === 'hit2' ? ease(t) : clip === 'cast' || clip === 'shout' ? ease(clamp((t - .3) / .4)) * 2 : clip.startsWith('die') || clip === 'rise' ? 0 : t
    // Everything goes round again: what the table does over time is led back to where it began.
    const free = (j: string, time: number): LordPose => ({ ...p, time: spins[j] ? 0 : time }), at = (k: number): [Vec, Quat] => { const n = flip ? other[k] : k, j = joints[n], one = spot(n, free(j, t * seconds), spun_); if (!round) return flip ? mirror(one) : one; const two = spot(n, free(j, (t - 1) * seconds), spun_), u = ease(t); return [[0, 1, 2].map(i => lerp(one[0][i], two[0][i], u)) as unknown as Vec, mixed(one[1], two[1], u)] }
    joints.forEach((_, k) => { const [v, q] = at(k); if (k && carried.has(k)) { const h = homes[k]; pose.hang(k, 0, [h[0] - root[0] + v[0] - h[0], h[1] - root[1] + v[1] - h[1], h[2] - root[2] + v[2] - h[2]], q); return } pose.put(k, plus(by, spun(lean, v)), times(lean, q)) })
    return pose
  }
  // Its parts lose their hold, one after the other, hit the ground, hop once and lie there.
  const dying = (clip: ClipName, t: number, p: LordPose): Body => {
    const s = clip === 'die2' ? -1 : 1, pose = living(clip, Math.min(t, .12), p, false), shake = Math.sin(t * 60) * .03 * (1 - up(t, .1, .3)), first = [pose.spot(0, [0, 0, 0]), pose.turned(0)] as const, back: Quat = [-first[1][0], -first[1][1], -first[1][2], first[1][3]]
    const own = joints.map((_, k): [Vec, Quat] => { const v = pose.spot(k, [0, 0, 0]); return [spun(back, [v[0] - first[0][0], v[1] - first[0][1], v[2] - first[0][2]]), times(back, pose.turned(k))] })
    const drop = ([v, q]: readonly [Vec, Quat], { to, lie = [0, 0, 0], at = .08 }: Fall): [Vec, Quat] => {
      const u = clamp((t - at) / (.86 - at)), fall = u < .55 ? (u / .55) ** 2 : 1, hop = u < .55 ? 0 : Math.abs(Math.sin((u - .55) / .45 * PI * 1.5)) * .1 * (1 - u) * v[1]
      return [[lerp(v[0], to[0], 1 - (1 - u) ** 1.7), lerp(v[1], to[1], fall) + hop, lerp(v[2], to[2] * s, 1 - (1 - u) ** 1.7)], mixed(q, turn(lie[0] * s, lie[1], lie[2] * s), u < .55 ? ease(u / .55) * .9 : .9 + .1 * ease((u - .55) / .45))]
    }
    const [v, q] = drop(first, ends[joints[0]] ?? { to: [0, height * .4, 0], lie: [.3, -.12, .2] }), tilt = times(q, turn(shake, 0, shake)); pose.put(0, v, tilt)
    joints.forEach((j, k) => { if (!k) return; const end = ends[j]; if (end && t > (end.at ?? .08)) pose.put(k, ...drop([plus(first[0], spun(first[1], own[k][0])), times(first[1], own[k][1])], end)); else pose.hang(k, 0, own[k][0], own[k][1]) }); return pose
  }
  const clips: Rig['clips'] = {}
  for (const [name, span] of Object.entries(SPANS) as [ClipName, NonNullable<(typeof SPANS)[ClipName]>][]) {
    const { frames, round, seconds } = span, flip = name === 'hit2' && !!o.mirrored, told = (t: number): LordPose => ({ ...STILL, time: t * seconds, ...(flip ? SPANS.hit! : span).pose(t), ...o.acts?.[name]?.(t) })
    const at: Clip['at'] = t => { const p = told(t), pose = name.startsWith('die') ? dying(name, t, p) : living(name, t, p, flip); o.also?.(pose, t, name, p); return pose }; clips[name] = (round ? loop : once)(frames, at)
  }
  const legs = new Set([0, ...low.map(j => b[j]), ...joints.flatMap((j, k) => /^(leg|foot|hoof|fore|back|paw)/.test(j) ? [k] : [])])
  return { b, home: j => homes[b[j]], on: (f, j, work) => { const [x, y, z] = homes[b[j]]; f.on(b[j]); return f.at([-x, -y, -z], () => work(f)) }, rig: { bones: joints.length + more, upper: new Set([...joints.keys(), ...Array.from({ length: more }, (_, k) => joints.length + k)].filter(k => !legs.has(k))), waist: (o.waist ?? o.middle) - root[1], stride: o.stride ?? 1.4, runs: o.runs ?? (o.stride ?? 1.4) * 1.5, middle: o.middle, clips } }
}

// ---- on many legs ---------------------------------------------------------------------------------------------------
// For bridges, spiders, crabs and whatever else goes on four legs or more. The legs are worked out here: they stand where they are put,
// whatever the body does above them. Everything else on such a body is placed by itself from a few numbers, which every motion may change.
export interface Leg { /** Where it hangs on the body, on the right side. */ at: Vec; /** Where it stands: ahead, to the right. */ foot: readonly [x: number, z: number]; a: number; b: number; /** Which way its knee points. */ pole?: Vec; /** Height of its last joint. */ ankle?: number }
export interface Legged {
  high: number; legs: readonly Leg[]
  /** Length and height of a step, and the share of it a foot stands. */
  long: number; lift: number; planted?: number
  /** When a leg steps. By default every second one does together with its opposite numbers. */
  turnOf?: (pair: number, side: number) => number
  /** How high the body is when it lies there dead, and how heavy it is: how much it shakes when a foot comes down. */
  low?: number; heavy?: number; sway?: number
  /** Bones for everything that is not body or leg. */
  more: number
}
export interface Crawl<K extends string> { body: number[]; /** Where the feet are besides where they stand: two for each pair, the right one first. */ feet: number[][]; /** Draws the legs in, 0 to 1. */ tuck: number; own: Record<K, number[]> }
export type Crawling<K extends string> = (s: Crawl<K>, t: number) => void
type Stages = readonly [back: readonly number[], land: readonly number[], after: readonly number[]]
export interface Tools<K extends string> {
  /** A heavy blow: how far everything is drawn back, where it lands and where it stays for a moment. `body` is a way from where it stands, everything else is said as it is. */
  blow(parts: Partial<Record<K | 'body', Stages>>, more?: Crawling<K>): Crawling<K>
  /** Power that is gathered and thrown: bent over it, held up, thrown, left. */
  spell(parts: Partial<Record<K | 'body', readonly [low: readonly number[], high: readonly number[], land: readonly number[], after: readonly number[]]>>, more?: Crawling<K>): Crawling<K>
}
type Crawls<K extends string> = Partial<Record<ClipName, Crawling<K> | readonly [Crawling<K>, frames: number]>> & { idle: Crawling<K>; guard: Crawling<K> }
/** Number of a joint of a leg: 0 the upper part, 1 the lower one, 2 the foot. */
export const legBone = (pair: number, side: number, part: 0 | 1 | 2) => 1 + (pair * 2 + side) * 3 + part
/** Lifts the front of it: the first `pairs` of legs leave the ground. */
export const rears = (s: Crawl<string>, k: number, high: number, pairs = 1, ahead = .2) => { for (let i = 0; i < pairs * 2; i++) { s.feet[i][0] += ahead * k; s.feet[i][1] += high * k * (i < 2 ? 1 : .5) } }
export function legged<K extends string>(b: Legged, rest: Readonly<Record<K, readonly number[]>>, place: (pose: Body, s: Crawl<K>, first: number, t: number) => void, plan: (tools: Tools<K>) => Crawls<K>): { rig: Rig; first: number } {
  const { high, legs, long, lift, planted = .6, turnOf = (pair, side) => ((pair + side) % 2) * .5, low = high * .4, heavy: weight = 1, sway = 1 } = b, first = 1 + legs.length * 6, zero = [0, 0, 0, 0, 0, 0]
  const start = (): Crawl<K> => ({ body: [...zero], feet: legs.flatMap(() => [[0, 0, 0, 0], [0, 0, 0, 0]]), tuck: 0, own: Object.fromEntries((Object.entries(rest) as [K, readonly number[]][]).map(([k, v]) => [k, [...v]])) as unknown as Record<K, number[]> })
  const solve = (s: Crawl<K>, t: number): Body => {
    const pose = new Body(first + b.more), [x, y, z, yaw, pitch, roll] = s.body, q = turn(yaw, pitch, roll); pose.put(0, [x, high + y, z], q)
    legs.forEach(({ at, foot: [fx, fz], a, b: c, pole, ankle = 0 }, k) => { for (const side of [0, 1] as const) {
      const w = side ? -1 : 1, d = s.feet[k * 2 + side], in_ = pose.spot(0, [lerp(at[0], fx, .3), -high * .7, fz * w * .32]), foot: Vec = [lerp(fx + d[0], in_[0], s.tuck), lerp(Math.max(0, d[1]), in_[1], s.tuck) + ankle, lerp(fz * w + d[2] * w, in_[2], s.tuck)]
      const end = pose.limb(legBone(k, side, 0), legBone(k, side, 1), pose.spot(0, [at[0], at[1], at[2] * w]), foot, spun(q, pole ? [pole[0], pole[1], pole[2] * w] : [(fx - at[0]) * .4, 1.3, w * .9]), a, c); pose.put(legBone(k, side, 2), end, turn(Math.atan2(fz * w, fx) * .3, d[3]))
    } })
    place(pose, s, first, t); return pose
  }
  const make = (...ways: (Crawling<K> | undefined)[]) => (t: number) => { const s = start(); for (const way of ways) way?.(s, t); return solve(s, t) }
  const going = (run: boolean): Crawling<K> => (s, t) => {
    const l = run ? long * 1.25 : long, u = run ? lift * 1.4 : lift; legs.forEach((_, k) => { for (const side of [0, 1]) { const [x, y, tilt] = step(t + turnOf(k, side), l, u, run ? planted * .8 : planted); s.feet[k * 2 + side] = [x, y, 0, tilt * .6] } })
    const p = (t * 2) % 1, jolt = track(p, [[0, [.1]], [.16, [-1], 'o'], [.6, [.7]], [1, [.1], 'i']])[0]; s.body[1] += jolt * .035 * high * weight * (run ? 1.4 : 1) - (run ? .06 * high : 0); s.body[2] += wave(t, .1) * .03 * high * sway; s.body[3] += wave(t) * .05 * sway; s.body[4] += jolt * .014 * weight - (run ? .06 : .015); s.body[5] += wave(t, .22) * .045 * sway
  }
  const keyed = (rows: Partial<Record<string, readonly Key[]>>): Crawling<K> => (s, t) => { for (const [part, row] of Object.entries(rows) as [string, readonly Key[]][]) { const v = track(t, row); if (part === 'body') v.forEach((n, i) => { s.body[i] += n }); else s.own[part as K] = [...v] } }
  const from = (part: string) => part === 'body' ? zero : rest[part as K], each = (parts: object, keys: (rest: readonly number[], v: never) => Key[]) => Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, keys(from(k), v as never)]))
  const tools: Tools<K> = {
    blow: (parts, more) => { const way = keyed(each(parts, (r, v: Stages) => heavy([r, ...v]))); return (s, t) => { way(s, t); more?.(s, t) } },
    spell: (parts, more) => { const way = keyed(each(parts, (r, v: readonly [readonly number[], readonly number[], readonly number[], readonly number[]]) => gather([r, ...v]))); return (s, t) => { way(s, t); const k = Math.min(1, t / .3) * (t < .45 ? 1 : 0); s.body[1] += Math.sin(t * 120) * .006 * high * k; more?.(s, t) } },
  }
  const crawls = plan(tools), calm: Crawling<K> = (s, t) => { s.body[1] += wave(t) * .015 * high; s.body[5] += wave(t, .2) * .012; s.body[2] += wave(t, .2) * .012 * high }
  // Its legs slide away below it, it comes down hard, and lies there.
  const falls = (side: number): Crawling<K> => (s, t) => {
    const [y, p, r] = track(t, [[0, [0, 0, 0]], [.1, [.05 * high, .08, -.06 * side], 'o'], [.3, [-.25 * (high - low), -.12, .1 * side]], [.46, [low - high, .02, .13 * side], 'i'], [.56, [low - high + .06 * high, -.03, .07 * side], 'o'], [.68, [low - high, .01, .11 * side], 'i'], [1, [low - high, 0, .11 * side]]]), u = ease(clamp((t - .12) / .4))
    s.body[1] += y; s.body[4] += p; s.body[5] += r; legs.forEach(({ foot: [x, z] }, k) => { for (const i of [0, 1]) { const f = s.feet[k * 2 + i]; f[0] += x * .22 * u; f[2] += z * (.3 + .1 * ((k * 2 + i) % 3)) * u; f[1] += .12 * high * Math.sin(clamp((t - .05 - k * .03) / .3) * PI) } })
  }
  const basic: Partial<Record<ClipName, readonly [Crawling<K>, number]>> = {
    hurt: [(s, t) => { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2); s.body[0] -= .14 * high * k; s.body[1] -= .1 * high * k; s.body[4] += .08 * k; s.body[5] += .1 * k }, 16], stun: [(s, t) => { s.body[1] -= .14 * high; s.body[5] += wave(t) * .08; s.body[4] += wave(t * 2, .1) * .04 - .04; s.body[3] += wave(t, .3) * .08 }, 40],
    air: [(s, t) => { legs.forEach((_, k) => { for (const i of [0, 1]) s.feet[k * 2 + i] = [wave(t, k * .29 + i * .37) * long * .5, high * (.35 + .25 * wave(t, k * .41 + i * .2)), 0, .4] }); s.body[4] += .1 * wave(t, .2) }, 20],
    rise: [(s, t) => { const u = 1 - ease(clamp((t - .1) / .5)), k = Math.sin(clamp((t - .5) / .3) * PI); s.body[1] += (low - high) * u + .08 * high * k; s.body[4] -= .1 * u; legs.forEach(({ foot: [, z] }, i) => { for (const side of [0, 1]) s.feet[i * 2 + side][2] += z * .25 * u }) }, 44],
    die: [falls(1), 48], die2: [falls(-1), 46], leap: [(s, t) => { const k = Math.sin(PI * t); s.body[4] += .1 * k; legs.forEach((_, i) => { for (const side of [0, 1]) s.feet[i * 2 + side] = [-.25 * high * k, .3 * high * k, 0, -.3 * k] }) }, 22],
  }
  const round: ReadonlySet<string> = new Set(['idle', 'guard', 'walk', 'run', 'air', 'stun', 'cheer', 'channel']), clips: Rig['clips'] = {}
  clips.idle = loop(60, make(calm, crawls.idle as Crawling<K>)); clips.guard = loop(36, make(calm, crawls.guard as Crawling<K>)); clips.walk = loop(36, make(going(false), crawls.walk as Crawling<K> | undefined)); clips.run = loop(24, make(going(true), (crawls.run ?? crawls.walk) as Crawling<K> | undefined))
  for (const name of new Set([...Object.keys(basic), ...Object.keys(crawls)]) as Set<ClipName>) { if (clips[name]) continue; const base = basic[name], own = crawls[name], [way, frames] = own ? typeof own === 'function' ? [own, base?.[1] ?? (name === 'cast' ? 46 : 38)] as const : own : [undefined, base![1]] as const; clips[name] = (round.has(name) ? loop : once)(frames, make(base?.[0], way)) }
  return { first, rig: { bones: first + b.more, upper: new Set(), waist: 0, stride: long / planted, runs: long * 1.25 / (planted * .8), middle: high, clips } }
}
export { swell }
