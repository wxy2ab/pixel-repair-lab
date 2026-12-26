// The cinnabar fox. Nine tails, one pearl, and a robe it carries along for the evening. When it is tired of running it puts the robe on,
// ties its own face over whatever is under it, opens the two fans, and dances; nobody has yet seen the end of that dance.
import type { Model } from '../../scene/cast'
import type { Kin } from '../kin'
import { creature, type Creature, type Habits } from '../creatures'
import { type Body, type Build, CHEST, clamp, type ClipName, ease, FOOT, HAND, HEAD, HIPS, lerp, OFF, plus, PROP, type Quat, spun, STRIKE, times, track, turn, wave } from '../moves'
import * as w from '../wear'
import type { Paint, Smith, Vec } from '../wear'
import { brawn, ink, lame, PI } from './bossBody'
import { brushed, eye, facets, fang, laid, lock, type Lump, mould, rise, shaggy, skinOf, type Stroke, two } from './bossFlesh'
import { act, also, between, blow, boss, CAP, facing, free, giant, limber, onOff, onProp, row, spell, type Stand, swell, whirl } from './bossKit'
import { fall, Loom, pin, sail, skirt, solids, strand } from './loom'
import { sized } from './tack'

const TAU = PI * 2, cinnabar = w.fur(0x7f4535, 0x8e5545), pelt = w.matt(0x7a4133), rust = w.matt(0x6d3a2e), cream = w.fur(0xc9bca2, 0xd8ccb4), milk = w.matt(0xcfc3aa), sock = w.fur(0x33282d, 0x40333a), wine = w.matt(0x5a2c27), violet = w.cloth(0x463f5a, 0x534b69), night = w.cloth(0x2a2638), hairy = w.matt(0x2f2a3c), hem = w.cloth(0x8a4431, 0x99523e), gold = w.metal(0xa07f3e, 0xb8974e), amber = w.lamp(0xb8863c), pearl = w.lamp(0xc2b190), shine = w.lamp(0xd8cdb4), bone = w.bone(0xc9bfa6), rose = w.matt(0xb08c86), wood = w.wood(0x3f2f2a)
const red = (k: number) => k * 7 % 5 < 3 ? pelt : rust

// ---- nine tails ----------------------------------------------------------------------------------------------------------
const MANY = 9, K = 5, UP: Vec = [0, 1, 0]
/** How far they are spread, how steeply they stand (beyond π/2 they come over the back), how they bend at the root and at the tip, how much they stir. */
type Fan = [spread: number, lift: number, root: number, tip: number, stir: number]
const fans = (t: number, keys: readonly (readonly [at: number, fan: Fan, how?: 'o' | 'i'])[]) => track(t, keys.map(([at, fan, how]) => how ? [at, fan, how] as const : [at, fan] as const)) as unknown as Fan
interface Brood { on: number; at: Vec; part: number; fan(clip: ClipName, t: number): Fan }
/** The middle one goes first, the others follow; on the ground they lie as they fell. */
const brood = ({ on, at, part, fan }: Brood) => (pose: Body, first: number, t: number, clip: ClipName) => {
  const body = pose.turned(on), dead = clip.startsWith('die')
  for (let i = 0; i < MANY; i++) {
    const u = i / 4 - 1, late = clip === 'cast' || clip === 'rise' || clip === 'hit3' ? clamp(t - Math.abs(u) * .05 * (1 - rise(t, .8, 1))) : t, [spread, lift, root, tip, stir] = fan(clip, late), a = u * spread, up = lift - Math.abs(u) * .12 + (i % 2 ? .1 : -.04), way = facing([-Math.cos(up) * Math.cos(a), Math.sin(up) * Math.cos(a), Math.sin(a)], [Math.sin(up), Math.cos(up), 0]), down = dead ? rise(t, .3 + Math.abs(u) * .1, .75) : 0
    limber(pose, row(first + i * K, K), part * (1 - Math.abs(u) * .1), [pose.spot(on, [at[0] - .03 * (1 - Math.abs(u)), at[1] - Math.abs(u) * .05, at[2] + u * .08]), down ? between(times(body, way), facing([-Math.cos(u * 1.35), .02, Math.sin(u * 1.35)], UP), down) : times(body, way)], k => turn(-u * .1 * (k ? 1 : 0) + wave(t, k * -.16 + i * .23) * stir * (.4 + k * .22), lerp(root, tip, k / (K - 1)) + wave(t, k * -.18 + i * .31 + .2) * stir), k => dead || clip === 'stun' || clip === 'rise' ? .05 + .07 * Math.sin((k + 1) / K * PI) : .03)
  }
}
/** Red as the seal of an emperor, with a dark ring, and its tip dipped in cream. */
function brush(f: Smith, i: number, part: number) {
  const long = part * (1 - Math.abs(i / 4 - 1) * .1) * K, n = f.far > 1 ? 4 : f.far ? 6 : 8, m = f.far ? 5 : 6, r = (u: number) => .035 + .112 * rise(u, .0, .56) * (1 - rise(u, .74, 1.04) * .97), jag = (p: Vec) => .62 + .06 * Math.sin(Math.atan2(p[2], p[1]) * 4 + i), dye: Stroke = p => { const u = p[0] / long, j = jag(p); return u > j ? [0xbfb29a, .96] : u > j - .1 ? [0x3a2427, .8] : u < .2 ? .72 : undefined }
  brushed(f, dye, () => {
    const points: Vec[] = [], normals: Vec[] = [], tris: number[] = []; for (let k = 0; k <= n; k++) for (let j = 0; j < m; j++) { const u = k / n, a = j / m * TAU, c = Math.cos(a), b = Math.sin(a); points.push([u * long * 1.02 - .02, c * r(u) * .86, b * r(u) * 1.1]); normals.push([rise(u, .8, 1) * .5, c, b]) }
    for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) { const a = k * m + j, b = k * m + (j + 1) % m; tris.push(a, b, a + m, b, b + m, a + m) } facets(f, pelt, points, normals, tris)
    f.middle(() => { const rows = f.far ? 2 : 4, m = f.far ? 4 : 5; for (let j = 0; j < rows; j++) for (let k = 0; k < m; k++) { const u = .28 + j * .72 / rows, a = (k + (j % 2) * .5) / m * TAU, c = Math.cos(a), s = Math.sin(a), q = r(u), x = u * long, to = Math.min(1.08, u + .26 + (f.far ? .06 : 0)), e = j === rows - 1 ? .016 : r(to) + .04, h = r((u + to) / 2) + .02; lock(f, red(i * 5 + j * 3 + k), [x, c * q * .8, s * q * 1.05], [x + (to - u) * long * .5, c * h * .9, s * h * 1.08], [to * long, c * e * .86, s * e * 1.08], [j < rows - 1 ? .05 : .22, c, s], f.far ? .07 : .058, j === rows - 1, .34, .66) } })
  })
}
/** One skin along a chain, forged along +x. */
const along = (f: Smith, bones: readonly number[], long: number, work: () => void) => { const from = f.p.length / 3; f.on(Math.max(...bones)).on(bones[0]); work(); for (let v = from; v < f.p.length / 3; v++) { const k = Math.max(0, Math.min(bones.length - 1, Math.round(f.p[v * 3] / long))); f.p[v * 3] -= k * long; f.meta[v * 4] = bones[k] } }
const nine = (f: Smith, first: number, part: number) => { for (let i = 0; i < MANY; i++) along(f, row(first + i * K, K), part * (1 - Math.abs(i / 4 - 1) * .1), () => brush(f, i, part)) }
/** The pearl every fox keeps its years in. */
function jewel(f: Smith, r: number) { brushed(f, (_, n) => n[1] < .35 ? [0x8a7460, clamp((.35 - n[1]) * .7)] : undefined, () => f.ball(pearl, [0, 0, 0], [r, r, r], { round: f.far ? 7 : 11 })); f.fine(() => f.ball(shine, [r * .4, r * .4, r * .1], [r * .5, r * .4, r * .5], { round: 7 })); f.around(f.far ? 3 : 5, 1, ([c, , s], _, k) => fang(f, gold, [c * r * .8, r * .1, s * r * .8], [c * r * .7, r * (1.9 + (k % 2) * .5), s * r * .7], r * .34, { sides: 4, by: [c * r * 1.35, r * 1.0, s * r * 1.35] })); f.mark('glow', [0, 0, 0]) }
/** A fan with seven sticks. Every stick has its own piece of the leaf, so that it can be shut. */
const STICKS = 7, SPREAD = .37
function stick(f: Smith, k: number, long: number) {
  const outer = k === 0 || k === STICKS - 1, look = k % 2 ? gold : hem, a = SPREAD * .53, n = f.far ? 2 : 3, at = (r: number, q: number, z = 0): Vec => [Math.cos(q) * r, Math.sin(q) * r, z + (Math.abs(q) < a * .5 ? .006 : -.004)], arc = (r: number) => Array.from({ length: n + 1 }, (_, i) => at(r, a - 2 * a * i / n))
  f.sheet(look, [arc(long * .36), arc(long * .97)], .006); f.middle(() => f.sheet(k % 2 ? hem : milk, [arc(long * .97), arc(long * 1.03)], .008)); if (outer || !f.far) f.bent(outer ? wood : gold, [[-.05, 0, .008], [long * .5, 0, .012], [long * .98, 0, .012]], outer ? .015 : .008, { round: 4 }); f.keep(() => { if (outer) fang(f, gold, [long * .95, 0, 0], [long * 1.16, 0, 0], .02, { sides: 4 }) })
}
/** Puts the sticks of a fan around the hand that holds it: 0 is shut, 1 is wide open. */
const spreads = (pose: Body, first: number, hand: number, open: number) => { for (let k = 0; k < STICKS; k++) pose.hang(first + k, hand, [0, 0, (k - 3) * .006], turn(0, (k - 3) * SPREAD * open)) }

// ---- the fox -------------------------------------------------------------------------------------------------------------
const FOX: Creature = { high: .9, long: .6, neck: { at: [.17, .13, 0], parts: 3, long: .13, up: .95 }, front: { at: [.05, -.13, .115], foot: [.68, .125], a: .35, b: .34, c: .12 }, hind: { at: [-.03, -.05, .12], foot: [-.13, .15], a: .39, b: .38, c: .23 }, gait: 'prowl', blows: ['tail', 'pounce', 'claws'], cast: 'howl' }
/** Turns its four feet with it. */
const about = (s: { body: number[]; feet: number[][] }, yaw: number, lift: number) => { s.body[3] += yaw; const c = Math.cos(yaw), n = Math.sin(yaw); s.feet.forEach((f, k) => { const [x, , z] = f; f[0] = x * c - z * n; f[2] = x * n + z * c; f[1] += Math.abs(Math.sin(yaw * 1.5 + k * 1.6)) * lift }) }
const FOX_WAYS: Habits = {
  // It has all the time in the world, and one paw that is not quite clean.
  idle: { frames: 96, seconds: 5.2, way: (s, t) => { const lick = swell(t, .5, .57, .78, .85), look = .55 * swell(t, .06, .11, .22, .27) - .6 * swell(t, .3, .35, .43, .48); s.body[1] += .012 * wave(t * 3); s.bend[1] = .015 * wave(t * 3, .1) - .05 * lick; s.neck[0] = look * .4 + .12 * lick; s.head[0] = look; s.neck[1] = .04 * wave(t * 3, .2) - .62 * lick; s.head[1] = -.18 * lick + .12 * lick * wave(t * 13); s.head[2] = .22 * lick; s.jaw = .03 + .22 * lick * Math.max(0, wave(t * 13)); s.feet[0][0] += .04 * lick; s.feet[0][1] = .44 * lick; s.feet[0][2] -= .05 * lick; s.feet[0][3] = -1.0 * lick; s.body[2] -= .03 * lick } },
  // Once around itself, and nine brooms sweep the road.
  hit: { frames: 36, seconds: 1.05, loop: false, way: (s, t) => { const yaw = track(t, [[0, [0]], [.24, [-.5], 'o'], [STRIKE, [PI], 'i'], [.62, [TAU - .1], 'o'], [.74, [TAU]], [1, [TAU]]])[0], low = swell(t, .1, .26, .56, .8), fast = swell(t, .26, .36, .54, .66); s.body[1] -= .2 * low; s.bend[1] = -.1 * low; about(s, yaw, .14 * fast); s.bend[0] = .4 * swell(t, .02, .2, .28, .4) - .35 * fast; s.neck[0] = .5 * swell(t, .02, .2, .28, .4) - .5 * fast; s.neck[1] = -.3 * low; s.jaw = .5 * fast } },
  // Over its own head. The tails come last, and hardest.
  hit3: { frames: 40, seconds: 1.15, loop: false, way: (s, t) => { const crouch = swell(t, .02, .14, .18, .24), up = swell(t, .18, .32, .4, .58), land = swell(t, .5, .56, .62, .82); s.body[1] += -.3 * crouch + .55 * up - .2 * land; s.body[0] += .35 * swell(t, .2, .44, .7, .96); s.body[4] = -.08 * crouch; s.neck[1] = -.5 * up - .2 * crouch; s.jaw = .4 * up; for (let k = 0; k < 4; k++) { const f = s.feet[k], hind = k > 1; f[0] += (hind ? .28 : -.2) * up + .32 * swell(t, .2, .44, .7, .96); f[1] = up * (hind ? .62 : .72); f[3] = -.6 * up } } },
  // It hides behind its own tails; and when they open it has been somewhere else for a while.
  cast: { frames: 58, seconds: 1.95, loop: false, way: (s, t) => { const [k, up] = track(t, [[0, [0, 0]], [.26, [1, 0], 'o'], [.44, [1.05, 0]], [.52, [-.2, 1], 'i'], [.8, [-.1, .92]], [1, [0, 0]]]); s.body[1] -= .32 * Math.max(0, k) - .02 * up; s.body[4] = .16 * Math.max(0, k) + .5 * up; s.body[0] -= .1 * k; s.neck[1] = -.9 * Math.max(0, k) + .3 * up; s.head[1] = -.3 * Math.max(0, k) + .1 * up; s.jaw = .9 * up; for (const q of [0, 1]) { const f = s.feet[q]; f[0] += -.12 * Math.max(0, k) + .1 * up; f[1] = up * (.5 + q * .16); f[3] = -.7 * up } } },
  channel: { frames: 48, seconds: 2.6, way: (s, t) => { s.body[4] = .74; s.body[1] = -.5 + .012 * wave(t); s.body[0] = .02; s.neck[1] = -.42; s.head[1] = -.1 + .05 * wave(t, .2); s.feet = [[.6, 0, .09, 0], [.6, 0, -.09, 0], [.14, 0, .24, 0], [.14, 0, -.24, 0]] } },
}
const { rig: bare, bones: B } = creature(FOX, FOX_WAYS), PART = 1.42 / K
/** Everything turns about its middle, whatever hangs on it. */
const flips = (pose: Body, by: Quat, many: number) => { const c = plus(pose.spot(0, [FOX.long * .5, 0, 0]), [0, 0, 0]); for (let b = 0; b < many; b++) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, plus(c, spun(by, [p[0] - c[0], p[1] - c[1], p[2] - c[2]])), times(by, pose.turned(b))) } }
const den = new Loom(also(bare, { hit3: (pose, t) => { const a = track(t, [[0, [0]], [.2, [.25]], [.54, [-TAU], 'i'], [1, [-TAU]]])[0]; if (a > -TAU + .001) flips(pose, turn(0, a), bare.bones) } }), { cast: t => t > .5 ? [-3 * (1 - t), 1.5 * (1 - t), 0] : [0, .4, 0] })
const REST: Fan = [.64, .98, -.1, .2, .09]
const foxFan = (clip: ClipName, t: number): Fan => {
  switch (clip) {
    case 'idle': return [.64 + .36 * swell(t, .06, .3, .72, .96), .98 - .08 * swell(t, .06, .3, .72, .96), -.1, .2, .09]
    case 'walk': return [.85 + wave(t) * .06, .5, -.05, .2, .1]
    case 'run': return [.34, .06, .0, .06, .13]
    case 'guard': return [1.3, 1.12, -.1, .16, .08]
    case 'channel': return [1.72 + wave(t) * .05, 2.0, -.08, .14, .06]
    case 'cheer': return [1.4 + wave(t) * .15, 1.1, -.1, .2, .1]
    case 'stun': return [.95, -.15, .02, .06, .05]
    case 'air': return [.8 + .3 * wave(t), .5 + .5 * wave(t, .3), 0, .1, .2]
    case 'hit': return fans(t, [[0, REST], [.24, [.4, .5, -.05, .1, .05], 'o'], [.38, [.62, .02, .0, .03, .02]], [.6, [.8, .06, .0, .06, .04]], [.8, [1.2, .7, -.1, .2, .1]], [1, REST]])
    case 'hit2': return fans(t, [[0, REST], [.32, [.7, 1.2, -.1, .24, .05], 'o'], [STRIKE, [.5, .3, .02, .02, .1], 'i'], [.65, [.8, .5, -.1, .2, .1]], [1, REST]])
    case 'hit3': return fans(t, [[0, REST], [.2, [.5, .2, .1, .1, .04], 'o'], [.36, [.45, .9, .1, .05, .02]], [.52, [.6, 1.9, -.12, -.12, .0], 'i'], [.6, [.7, 1.2, -.3, -.2, .02], 'o'], [.8, [1.2, .9, -.1, .1, .1]], [1, REST]])
    case 'cast': return fans(t, [[0, REST], [.28, [.9, 2.35, .16, .2, .03], 'o'], [.44, [.8, 2.5, .18, .24, .02]], [.53, [1.75, 1.35, -.06, -.02, .02], 'i'], [.8, [1.7, 1.25, -.06, .04, .06]], [1, REST]])
    case 'shout': return fans(t, [[0, REST], [.28, [1.6, 1.2, -.08, .05, .12], 'o'], [.8, [1.6, 1.2, -.08, .05, .12]], [1, REST]])
    case 'hurt': { const k = Math.exp(-t * 4) * clamp(t * 14); return [.88 + .5 * k, .95 + .4 * k, -.1, .2 - .2 * k, .1 + .06 * k] }
    case 'rise': return fans(t, [[0, [.5, -.1, .02, .02, .02]], [.35, [.4, .1, .05, .1, .05]], [.72, [1.6, 1.15, -.1, .06, .04], 'o'], [1, REST]])
    case 'die': case 'die2': return fans(t, [[0, REST], [.25, [1.4, 1.0, -.1, .0, .1], 'o'], [.7, [1.3, -.5, .0, .02, .02], 'i'], [1, [1.35, -.6, .0, .0, 0]]])
    default: return REST
  }
}
const TRUNK: Lump[] = [{ at: [-.08, .0, 0], r: [.18, .155, .135] }, two({ at: [-.02, -.07, .09], r: [.16, .2, .08] }), { at: [.0, .02, 0], r: .13, to: [.42, .0, 0], end: .135 }, { at: [.5, -.03, 0], r: [.25, .19, .155] }, { at: [.72, .0, 0], r: [.14, .18, .13] }, two({ at: [.62, -.05, .1], r: [.12, .19, .07] })], WRAP = { from: [-.24, .0, 0] as Vec, to: [.81, .02, 0] as Vec, caps: [.15, .15] as [number, number], soft: .06 }
const tails = den.mover(MANY * K, false, brood({ on: 0, at: [-.18, .06, 0], part: PART, fan: foxFan })), EAR: Vec = [-.04, .115, .085]
const ears = den.mover(2, false, (pose, first, t, clip) => { for (const k of [0, 1]) { const z = k ? -1 : 1, flick = clip === 'idle' ? swell(t, .28 + k * .3, .3 + k * .3, .32 + k * .3, .37 + k * .3) : 0, back = clip === 'guard' || clip.startsWith('hit') || clip === 'hurt' || clip === 'run' ? .5 : clip === 'stun' || clip.startsWith('die') ? .75 : clip === 'shout' || clip === 'cast' ? .3 : 0; pose.put(first + k, pose.spot(B.HEAD, [EAR[0], EAR[1], EAR[2] * z]), times(pose.turned(B.HEAD), turn(z * (.3 + flick * .7 - back * .4), .14 + back * .9 - flick * .2, z * (.3 + back * .35 + flick * .3)))) } })
/** The robe, rolled up around its neck: two long ends of it stream along its sides. */
const over = [[0, [-.1, 0, 0], 0, [.4, 0, 0], .16], [1, [-.2, 0, 0], 1, [.1, 0, 0], .19]] as const, scarf = ([1, -1] as const).map(z => den.net({ on: 1, across: 2, down: 5, stiff: [.2, .02], drag: 3, over: over.map(o => [...o]) as never, off: .025, way: [-.3, .3, z], at: (u, v) => [.13 - .7 * v, .2 - .16 * v + u * .05 * (1 - v * .5), z * (.13 + .1 * Math.sin(Math.min(1, v * 1.8) * 1.57))] }))
const orb = den.mover(1, false, (pose, b, t, clip) => { const at = pose.spot(B.HEAD, [.12, .0, 0]), h = spun(pose.turned(B.HEAD), [1, 0, 0]), yaw = Math.atan2(h[2], h[0]), a = t * TAU * (clip === 'cast' ? 2 : 1), dead = clip.startsWith('die') ? rise(t, .3, .7) : 0, k = clip === 'cast' ? swell(t, .06, .26, .46, .56) : clip === 'channel' ? 1 : 0, side: Vec = [-.2 + .05 * Math.cos(a), .42 + .03 * wave(t * 2), .17 + .05 * Math.sin(a)], front: Vec = [.42, clip === 'channel' ? .36 + .03 * wave(t) : .1, 0], p = plus(at, spun(turn(yaw), [lerp(side[0], front[0], k), lerp(side[1], front[1], k), lerp(side[2], front[2], k)])); pose.put(b, [p[0] + dead * .25, Math.max(.055, lerp(p[1], .055, dead * dead)), p[2] + dead * .1], turn(a, .1 * wave(t))); pose.s[b] = 1 + .9 * swell(t, .3, .47, .54, .7) * (clip === 'cast' ? 1 : 0) + (clip === 'channel' ? .3 : 0) })
const fox: Model = { name: 'lord15a', rig: den.rig(), build: f => {
  const coat: Stroke = (p, n) => n[1] < -.3 || (p[0] > .62 && p[1] < .06 && n[0] > .1) ? [0xcfc3aa, .92] : undefined
  f.on(1).on(0); const start = f.p.length / 3; mould(f, cinnabar, TRUNK, { ...WRAP, rings: f.far ? 9 : 12, round: 13, stroke: coat }); shaggy(f, k => red(k), skinOf(TRUNK, WRAP), { from: .06, to: .96, rows: 6, many: 11, long: .165, wide: .044, way: p => [-1, p[1] > .05 ? -.25 : -.6, 0], off: .2, high: .34, seed: 4, shade: .66, unless: (p, n) => n[1] < -.35 || (p[0] > .66 && p[1] < .0) })
  f.middle(() => { for (let k = 0; k < 7; k++) { const a = (k - 3) * .33, [root] = laid(TRUNK, .06, [[.76, -.05 - Math.abs(k - 3) * -.02, Math.sin(a) * .2]], 0); lock(f, k % 2 ? milk : cream, root, [root[0] + .05, root[1] - .07, root[2] * 1.1], [root[0] + .0, root[1] - .19 + Math.abs(k - 3) * .02, root[2] * .9], [1, 0, Math.sin(a)], .045, true, .4, .8) } })
  for (let v = start; v < f.p.length / 3; v++) if (f.p[v * 3] > .3) { f.p[v * 3] -= FOX.long; f.meta[v * 4] = 1 }
  // Its ruff, and the robe around it.
  along(f, B.NECK, FOX.neck.long, () => {
    const R = (x: number) => .145 - .055 * rise(x, .0, .36), n = f.far > 1 ? 3 : f.far ? 4 : 6; brushed(f, p => p[1] < -.03 ? [0xcfc3aa, rise(-p[1], .02, .07) * .95] : undefined, () => { f.loft(cinnabar, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = -.1 + .5 * k / n; return [x, 0, R(x) * 1.1, R(x)] as const }), { round: f.far ? 6 : 9 })
      f.middle(() => { const rows = f.far ? 1 : 3, m = f.far ? 7 : 11; for (let j = 0; j < rows; j++) for (let k = 0; k < m; k++) { const a = (k + (j % 2) * .5) / m * TAU, c = Math.cos(a), s = Math.sin(a), x = .36 - j * .11, q = R(x), l = (.14 + j * .018) * (c < -.2 ? 1.4 : 1); lock(f, red(j * 5 + k), [x, c * q * 1.02, s * q * .94], [x - l * .5, c * (q * 1.1 + .035), s * (q + .035)], [x - l, c * (q * 1.1 + .05), s * (q + .045)], [.2, c, s], f.far ? .06 : .044, c < .1, .4, .64) } }) })
  })
  f.on(B.NECK[0]); const wrapAt = (a: number, r = 0): Vec => [.03 - Math.cos(a) * .05, Math.cos(a) * (.185 + r), Math.sin(a) * (.165 + r)], n = f.far > 1 ? 7 : f.far ? 10 : 15; f.bent(violet, Array.from({ length: n + 1 }, (_, k) => wrapAt(k / n * TAU)), Array.from({ length: n + 1 }, (_, k) => .046 + .008 * Math.sin(k * 2.4)), { round: f.far ? 5 : 7 }); f.middle(() => { f.bent(hem, Array.from({ length: n + 1 }, (_, k) => { const p = wrapAt(k / n * TAU, .034); return [p[0] - .03, p[1], p[2]] as Vec }), .014, { round: 4 }); f.bent(gold, Array.from({ length: n + 1 }, (_, k) => { const p = wrapAt(k / n * TAU, .046); return [p[0] + .012, p[1], p[2]] as Vec }), .007, { round: 4 }) })
  f.ball(violet, [-.0, .215, .0], [.075, .055, .07], { round: 8 }); f.middle(() => { f.both(() => { f.ball(violet, [-.03, .22, .1], [.06, .035, .075], { round: 7, turn: [0, .2, .4] }) }); f.ball(gold, [.02, .25, 0], [.03, .026, .03], { round: 7 }) })
  // Both fans are stuck through the knot, shut.
  for (const z of [1, -1]) f.at([-.02, .235, .0], [z * .5, 0, 0], () => f.at([-.02, .0, 0], [0, .62, 0], () => { f.keep(() => { f.loft(hem, [0, 0, 0], [[-.24, 0, .014, .012], [-.1, 0, .024, .018], [.24, 0, .036, .022]], { round: 5 }); f.bent(wood, [[-.27, 0, .0], [.26, .03, 0]], .012, { round: 4 }) }); f.middle(() => { fang(f, gold, [.23, .0, 0], [.32, .0, 0], .02, { sides: 4 }); f.bent(rose, [[-.26, 0, 0], [-.31, -.03, 0], [-.33, -.09, 0]], [.006, .008, .016], { round: 4 }) }) }))
  scarf.forEach((net, k) => { sail(f, violet, net, { folds: 1, deep: .012, across: 4, down: 8, rim: hem, wide: .1, lining: night, hem: u => .1 * Math.abs(u) }); f.fine(() => { for (const v of [.4, .62, .8]) pin(f, net, 0, v, () => f.gem(gold, [0, -.02, 0], .014, .045, { sides: 4, tip: .5, foot: .5 }), .012) }); void k })
  visage(f, B.HEAD, 1.12, B.JAW); for (const k of [0, 1]) { f.on(ears + k); ear(f, k ? -1 : 1, .3) }
  f.on(B.HEAD).mark('mouth', [.3, -.06, 0]).mark('muzzle', [.42, -.05, 0]).mark('top', [-.02, .46, 0])
  shanks(f); nine(f, tails, PART); f.on(orb); jewel(f, .062)
  f.on(tails + 4 * K + K - 1).mark('ghost', [PART, 0, 0]).on(tails + K + K - 1).mark('ghost', [PART, 0, 0]).on(tails + 7 * K + K - 1).mark('ghost3', [PART, 0, 0])
} }
/** Red, black at its tip, pale inside. */
function ear(f: Smith, z: number, H: number) {
  const n = f.far ? 2 : 4, rowsOf = (deep: number, slim: number, x: number) => Array.from({ length: f.far > 1 ? 3 : 5 }, (_, j) => { const v = j / (f.far > 1 ? 2 : 4), half = .08 * slim * (1 - v) ** .72 * (1 + .25 * Math.sin(v * PI)); return Array.from({ length: n + 1 }, (_, i): Vec => { const a = i / n * 2 - 1; return [x - (1 - a * a) * deep * (1 - v * .8) + v * -.03, v * H * (.94 + slim * .06) + .005, (a * half + v * .02) * z] }) }), shell = rowsOf(.075, 1, .02)
  brushed(f, (p, n) => p[1] > H * .6 ? [0x33282d, rise(p[1], H * .62, H * .8) * .92] : n[0] > .3 ? [0xb08c7c, .75] : undefined, () => f.sheet(cinnabar, z > 0 ? shell : shell.map(r => [...r].reverse()), .016)); f.fine(() => { for (let j = 0; j < 3; j++) { const q = (j - 1) * .036; lock(f, cream, [.012, .01, q * z], [.03, .08, q * 1.1 * z], [.012, .16 - Math.abs(q) * .8, q * .7 * z], [1, .2, 0], .022, true, .3, .8) } })
}
const SKULL: Lump[] = [{ at: [.0, .04, 0], r: [.13, .11, .112] }, { at: [.06, .005, 0], r: .078, to: [.28, -.03, 0], end: .031 }, two({ at: [.02, -.02, .075], r: [.09, .06, .05] }), two({ at: [.085, .08, .052], r: [.055, .017, .03], turn: [-.2, -.2, 0] }), { at: [.15, .03, 0], r: [.1, .024, .027] }], FACE = { from: [-.06, .035, 0] as Vec, to: [.26, -.018, 0] as Vec, caps: [.2, .12] as [number, number], soft: .035 }
/** Its face: cream, and painted like a mask long before it wore one. */
function visage(f: Smith, bone_: number, big: number, jaw: number, look: Paint = cream) {
  const worn = look !== cream
  f.on(Math.max(bone_, jaw)).on(bone_); const from = f.p.length, dye: Stroke = (p, n) => p[0] < -.02 || (p[1] > .1 && p[0] < .06) ? [0x8a4431, .94] : n[1] < -.4 ? .82 : undefined
  mould(f, look, SKULL, { ...FACE, rings: f.far ? 9 : 12, round: 14, stroke: worn ? (p, n) => p[0] < -.03 ? [0x7c4031, .9] : n[1] < -.4 ? .82 : undefined : dye }); f.ball(ink, [.303, -.017, 0], [.025, .02, .025], { round: 7 }); const stroke = (path: Vec[], wide: number, look: Paint = rust) => { const line = laid(SKULL, .035, path, .004), n = line.length - 1; f.bent(look, line, line.map((_, k) => wide * (k === 0 ? .4 : k === n ? .15 : 1)), { round: 4, flat: .35 }) }
  f.both(() => {
    eye(f, [.108, .046, .076], .031, { white: amber, iris: w.lamp(0x9a6a30), slit: 3, lid: wine, top: .44, low: .24, mean: .56, to: [.42, 0] }); f.middle(() => { stroke([[.18, .03, .08], [.13, .075, .1], [.07, .1, .12], [.0, .14, .13]], .017, wine); f.fine(() => { for (const k of [0, 1]) stroke([[.14 - k * .03, -.025 - k * .03, .12], [.08 - k * .03, -.02 - k * .035, .14], [.0 - k * .02, .0 - k * .035, .15]], .011) }) })
    if (!worn) f.middle(() => { for (let k = 0; k < (f.far ? 3 : 5); k++) { const a = -1.1 + k * (f.far ? .72 : .44), y = Math.sin(a) * .1 + .02; lock(f, k > 2 ? red(k) : cream, [.02, y * .8, .094 + Math.cos(a) * .012], [-.06, y * 1.15, .124 + Math.cos(a) * .035], [-.17 - (k % 2) * .03, y * 1.7 - .01, .134 + Math.cos(a) * .04], [.1, Math.sin(a) * .5, 1], f.far ? .055 : .04, true, .36, .74) } }); if (!worn) f.fine(() => { fang(f, bone, [.268, -.05, .02], [.276, -.11, .021], .0095, { sides: 5, by: [.284, -.08, .022] }); for (let k = 0; k < 2; k++) f.bent(bone, [[.25, -.04 - k * .008, .035], [.25, -.04 - k * .03, .11], [.21, -.05 - k * .045, .19]], [.003, .002, .001], { round: 3 }) })
  })
  // The seal on its brow.
  f.middle(() => { const [at] = laid(SKULL, .035, [[.1, .2, 0]], .004); f.gem(hem, [at[0], at[1] - .012, 0], .026, .055, { sides: 4, tip: .5, foot: .5, wide: .8 }); stroke([[.2, .1, 0], [.17, .1, 0], [.14, .15, 0]], .012); if (!worn) for (let k = 0; k < (f.far ? 3 : 5); k++) { const s = (k / (f.far ? 2 : 4) - .5) * 2; lock(f, red(k), [-.03, .135 - Math.abs(s) * .03, s * .06], [-.1, .15 - Math.abs(s) * .04, s * .09], [-.2, .09 - Math.abs(s) * .05, s * .11], [-.2, 1, s * .6], f.far ? .055 : .04, true, .4, .74) } })
  if (jaw !== bone_) { f.on(jaw); mould(f, cream, [{ at: [.03, -.055, 0], r: [.07, .034, .052] }, { at: [.05, -.065, 0], r: .034, to: [.24, -.066, 0], end: .019 }], { from: [.0, -.06, 0], to: [.23, -.066, 0], rings: 6, round: 8, soft: .02, stroke: (_, n) => n[1] > .5 ? [0x5b2f2c, .9] : undefined }); f.fine(() => f.both(() => { fang(f, bone, [.238, -.056, .014], [.244, -.02, .016], .008, { sides: 5 }) })) }
  for (let v = from; v < f.p.length; v++) f.p[v] *= big
}
function shanks(f: Smith) {
  const q = FOX.front!, h = FOX.hind!, socks = (low: number, high: number): Stroke => p => p[1] < high ? [0x33282d, rise(-p[1], -high, -low) * .95] : undefined, paw = (at: Vec, r: number) => { f.ball(sock, at, [r * 1.15, r * .72, r], { round: f.far ? 5 : 7 }); f.middle(() => { for (const z of f.far ? [-.5, .5] : [-.7, 0, .7]) { const p: Vec = [at[0] + r * (.95 - Math.abs(z) * .3), at[1] - r * .16, at[2] + z * r]; fang(f, sock, [p[0] - r * .6, p[1] + r * .1, p[2]], [p[0] + r * .42, p[1] - r * .1, p[2]], r * .4, { sides: 5 }); f.fine(() => fang(f, bone, [p[0] + r * .3, p[1], p[2]], [p[0] + r * .85, p[1] - r * .32, p[2] + z * r * .1], r * .14, { sides: 3 })) } }) }
  f.both(side => {
    const [a, b, c] = B.FRONT[side], [d, e, g] = B.HIND[side], arm: Lump[] = [{ at: [0, .02, 0], r: .084, to: [.012, -q.a * .75, 0], end: .048 }, { at: [.0, -q.a, 0], r: .044 }], ham: Lump[] = [{ at: [-.02, -.04, 0], r: [.125, .155, .08] }, { at: [.0, -.1, 0], r: .095, to: [.01, -h.a, 0], end: .05 }]
    f.on(a); mould(f, cinnabar, arm, { from: [0, .03, 0], to: [0, -q.a, 0], rings: 5, round: 8, soft: .03 }); f.fine(() => shaggy(f, red, skinOf(arm, { from: [0, .03, 0], to: [0, -q.a, 0] }), { from: .2, to: .9, rows: 2, many: 6, long: .12, wide: .034, off: .16, high: .32, seed: 6, shade: .7 })); f.on(b); mould(f, cinnabar, [{ at: [0, .0, 0], r: .048, to: [0, -q.b, 0], end: .033 }], { from: [0, .02, 0], to: [0, -q.b, 0], rings: 5, round: 7, soft: .02, stroke: socks(-.2, -.04) }); f.middle(() => f.turned(gold, [0, -q.b + .04, 0], [[.042, 0], [.052, .01], [.05, .026], [.042, .034]], { round: 8 })); f.on(c); f.rod(sock, [0, -.06, 0], .034, .035, .07, { round: f.far ? 5 : 7, open: true }); paw([.03, -.079, 0], .054)
    f.on(d); mould(f, cinnabar, ham, { from: [-.01, .05, 0], to: [.01, -h.a, 0], rings: 6, round: 8, soft: .04 }); f.middle(() => shaggy(f, red, skinOf(ham, { from: [-.01, .05, 0], to: [.01, -h.a, 0] }), { from: .3, to: .92, rows: 2, many: 7, long: .15, wide: .038, way: [-.4, -1, 0], off: .17, high: .32, seed: 8, shade: .7 })); f.on(e); mould(f, cinnabar, [{ at: [0, .0, 0], r: .055, to: [0, -h.b, 0], end: .031 }, { at: [-.025, -.09, 0], r: [.035, .1, .035] }], { from: [0, .02, 0], to: [0, -h.b, 0], rings: 5, round: 7, soft: .025, stroke: socks(-.34, -.16) }); f.on(g); f.bent(sock, [[0, .015, 0], [.012, -.07, 0], [.05, -.15, 0], [.075, -.165, 0]], [.036, .029, .031, .03], { round: f.far ? 5 : 7 }); paw([.105, -.169, 0], .054)
  }); f.on(B.FRONT[0][2]).mark('tip', [.13, -.1, 0]).on(B.FRONT[0][1]).mark('base', [0, 0, 0]).on(B.FRONT[1][2]).mark('hand', [.13, -.1, 0])
}

// ---- the dancer ----------------------------------------------------------------------------------------------------------
const MIKO: Build = { carry: 'dual', hip: .9, wide: .08, thigh: .42, shin: .4, ankle: .08, waist: .12, shoulder: [0, .28, .18], neck: [.02, .35, 0], arm: .28, fore: .26, hunch: 0, feet: [.13, .1], pack: [-.1, .26, 0], tail: [-.1, 0, 0] }
type Six = Stand['prop']
const dances = whirl(MIKO), TALL = .82, REACH = .54, FORE = [.84, -.02, 1.5, .45, .95, .35] as const, AFT = [.3, -.42, -2.6, -1.0, .25, -.5] as const
const pairs = (s: Stand, right: readonly number[], left: readonly number[]) => { s.prop = [...right] as Six; s.off = [...left] as Six; s.rh = onProp(); s.lh = onOff() }
const other = ([x, y, z, yaw, pitch, roll]: readonly number[]) => [x, y, -z, -yaw, pitch, -roll]
const put6 = (to: number[], from: readonly number[]) => { from.forEach((v, i) => { to[i] = v }) }
/** How high the ground is, for something in her hand. */
const floor = (s: Stand, up = .05) => -(MIKO.hip! + .4 + s.hips[1] * TALL) / REACH + up, KNEEL = -(MIKO.hip! - MIKO.thigh! * .92 - MIKO.ankle! * .7) / TALL
const mikoRig = giant(MIKO, {
  lie: [.16, .16], pace: { long: .42, high: .1, sway: .06, roll: .03, twist: .1, lean: -.01, sink: .015, nod: .02 },
  rest: (s, t) => pairs(s, [.62, .02 + .04 * wave(t), 2.2, 1.1, 1.0, .2], [.02, -.72, -2.4, -2.2, -.3 + .05 * wave(t), -.5]), ready: (s, t) => { pairs(s, FORE, AFT); s.prop[1] += wave(t) * .04; s.off[1] += wave(t, .3) * .04; s.chest[0] += .2; s.head[0] -= .16 },
  // She hides her smile, although nobody can see one on a mask; then the fan snaps shut, and is open again.
  idle: (s, t) => { const k = swell(t, .1, .19, .42, .52), n = swell(t, .56, .6, .68, .74), a = wave(t); pairs(s, [.62 + .3 * k + .1 * n, .02 - .16 * k - .22 * n, 2.2 - 1.8 * k - .7 * n, 1.1 + .47 * k - .9 * n, 1.0 + .3 * k - .5 * n, .2 - .2 * k], [.02, -.72, -2.4, -2.2, -.3 + .06 * a, -.5]); s.head[2] += .16 * k; s.head[0] += .2 * k; s.head[1] -= .08 * k - .1 * n; s.hips[5] += .05 * a; s.chest[2] -= .06 * a; s.hips[2] += .05 * a },
  // Small steps, and a full sleeve on either side of them.
  walk: (s, t) => { const a = wave(t); s.hips[3] += .22 * a; s.chest[0] -= .1 * a; s.head[0] -= .12 * a; s.prop[2] += .4 * wave(t, .1); s.off[2] += .4 * wave(t, .1); s.prop[1] += .1 + .14 * wave(t, .1); s.off[1] += .16 - .14 * wave(t, .1); s.off[4] += .3 }, run: s => { pairs(s, [-.45, -.42, 2.4, 2.7, .1, .3], [-.45, -.42, -2.4, -2.7, .1, -.3]); s.chest[1] -= .14 },
  acts: {
    // One fan opens the wound, the other one closes it.
    hit: blow({ prop: [FORE, [.12, .62, -1.1, -1.1, 1.0, .9], [.92, -.08, 2.4, .7, -.15, 1.45], [.45, -.45, 3.4, 1.8, -.4, 1.5]], off: [AFT, [-.25, .15, -3.0, -1.9, .35, -.9], [.3, .3, -2.7, -1.1, .5, -1.1], [1.0, -.14, 1.3, .55, -.1, -1.4]], hips: [[0, 0, 0, 0, 0, 0], [-.16, .0, 0, 0, .06, 0], [.32, -.14, 0, 0, -.1, 0], [.42, -.18, 0, 0, -.1, 0]], chest: [[.2, 0, 0], [-.55, .16, 0], [.3, -.12, 0], [.62, -.14, 0]], head: [[-.16, 0, 0], [.4, .04, 0], [-.2, .06, 0], [-.4, .06, 0]] }, (s, t) => { const k = swell(t, .1, .4, .74, .96); s.right[0] -= .1 * k; s.left[0] += .24 * k }),
    // A shut fan is a dagger. An open one, inside of a wound, is worse.
    hit2: blow({ prop: [FORE, [-.42, -.1, 1.8, .1, .04, 0], [1.3, .0, .5, 0, .0, 0], [1.26, -.03, .6, 0, -.04, .2]], off: [AFT, [.55, .12, -1.4, -.4, .8, -.3], [-.4, .3, -2.8, -2.4, .5, -.6], [-.42, .24, -2.8, -2.5, .4, -.6]], hips: [[0, 0, 0, 0, 0, 0], [-.3, -.12, 0, 0, .04, 0], [.56, -.2, 0, 0, -.12, 0], [.58, -.22, 0, 0, -.12, 0]], chest: [[.2, 0, 0], [.6, .05, 0], [-.55, -.16, 0], [-.5, -.14, 0]], head: [[-.16, 0, 0], [-.45, 0, 0], [.4, .08, 0], [.36, .08, 0]] }, (s, t) => { const k = swell(t, .1, .4, .74, .96); s.right[0] -= .34 * k; s.left[0] += .42 * k }),
    // It flies out, takes what it finds, and is back in her hand before she has finished turning.
    hit3: act({ prop: [[0, FORE], [.18, [-.35, .3, 2.6, 1.9, .3, 1.3], 'o'], [.31, [.95, .12, 1.0, .2 - TAU, .05, 1.5], 'i'], [STRIKE, [2.7, .0, .3, .3 - TAU * 2.2, 0, 1.55], 'o'], [.6, [2.8, .1, -1.6, .3 - TAU * 3.6, 0, 1.6]], [.78, [.95, .12, 1.2, .3 - TAU * 5, .05, 1.5], 'i'], [1, [FORE[0], FORE[1], FORE[2], FORE[3] - TAU * 5, FORE[4], FORE[5]]]], off: [[0, AFT], [.18, [.7, .1, -1.0, -.3, .6, -.6], 'o'], [.33, [-.3, .3, -2.9, -2.0, .4, -1.2], 'i'], [.6, [-.1, .7, -2.0, -1.8, .9, -.8]], [.8, [.2, .0, -2.6, -1.4, .3, -.8]], [1, AFT]], hips: [[0, [0, 0, 0, 0, 0, 0]], [.18, [-.2, -.1, 0, 0, .05, 0], 'o'], [.33, [.26, -.06, 0, 0, -.1, 0], 'i'], [.62, [.2, -.02, 0, 0, -.04, 0]], [1, [0, 0, 0, 0, 0, 0]]], chest: [[0, [.2, 0, 0]], [.18, [.75, .08, 0], 'o'], [.33, [-.45, -.12, 0], 'i'], [.62, [-.3, -.04, .06]], [.8, [.35, .06, 0]], [1, [.2, 0, 0]]] }, (s, t) => { if (t > .32 && t < .775) { const u = (t - .32) / .455; s.rh = free([lerp(.95, .8, Math.sin(u * PI)), .12 + .22 * Math.sin(u * PI), 1.0 + .2 * u]) } const k = swell(t, .16, .33, .6, .9); s.left[0] += .26 * k; s.right[0] -= .16 * k }),
    // Both shut, both open: and between the two something was let out of its box.
    cast: spell({ prop: [FORE, [.6, -.55, -.8, -.5, -.7, .3], [.14, 1.12, 1.0, 1.1, 1.25, .2], [1.0, .1, 2.3, .75, .2, 1.3], [.9, .04, 2.9, 1.0, .12, 1.4]], off: [AFT, other([.6, -.55, -.8, -.5, -.7, .3]), other([.14, 1.12, 1.0, 1.1, 1.25, .2]), other([1.0, .1, 2.3, .75, .2, 1.3]), other([.9, .04, 2.9, 1.0, .12, 1.4])], hips: [[0, 0, 0, 0, 0, 0], [-.04, -.24, 0, 0, -.05, 0], [-.04, .1, 0, 0, .06, 0], [.22, -.12, 0, 0, -.06, 0], [.22, -.13, 0, 0, -.05, 0]], chest: [[.2, 0, 0], [0, -.4, 0], [0, .22, 0], [0, -.2, 0], [0, -.14, 0]], head: [[-.16, 0, 0], [0, -.3, 0], [0, .3, 0], [0, .1, 0], [0, .06, 0]] }, (s, t) => { const k = swell(t, .4, .52, .74, .95); s.left[0] += .22 * k; s.right[0] -= .14 * k }),
    // The dance itself. It has no beginning that anybody remembers.
    channel: [(s, t) => { const a = wave(t), b = wave(t, .25); pairs(s, [.25 + .3 * b, .5 + .5 * a, 2.0 - .8 * Math.max(0, a), 1.3 - .4 * b, .5 + .7 * a, .9 - .5 * a], [.25 - .3 * b, .5 - .5 * a, -2.0 + .8 * Math.max(0, -a), -1.3 - .4 * b, .5 - .7 * a, -.9 - .5 * a]); s.chest[2] += .2 * a; s.hips[5] -= .06 * a; s.head[2] -= .14 * a; s.hips[1] += .02 + .03 * wave(t * 2); s.right[1] += .3 * Math.max(0, a); s.right[3] -= .8 * Math.max(0, a); s.left[1] += .3 * Math.max(0, -a); s.left[3] -= .8 * Math.max(0, -a); dances(s, t * TAU) }, 52, 3.0],
    // Both fans wide open, as if they could carry her. Her feet stay under the gown: she would rather fall than show them.
    air: [(s, t) => { const a = wave(t), b = wave(t, .2); s.chest[1] = .16 + .1 * a; s.head[1] = -.12 + .08 * b; pairs(s, [.3, .42 + .3 * b, 2.0, 1.25, .5 + .3 * a, .9], [.3, .42 - .3 * b, -2.0, -1.25, .5 - .3 * a, -.9]); put6(s.right, [.03 + .07 * a, .24, .12, -.8, .1]); put6(s.left, [-.07 - .07 * a, .3, -.13, -.8, -.1]) }, 16, .8],
    // One last turn, and a bow. Nobody is under the mask when it falls.
    die: (s, t) => {
      const [x, y, chest, head, yaw] = track(t, [[0, [0, 0, 0, 0, 0]], [.08, [-.12, .02, .25, .3, 0], 'o'], [.28, [0, -.08, -.05, -.1, PI]], [.42, [.05, -.14, .12, .25, TAU], 'o'], [.56, [0, KNEEL, .04, -.1, TAU], 'i'], [.62, [0, KNEEL + .03, .0, -.2, TAU]], [.84, [-.06, KNEEL - .16, -1.32, -.35, TAU], 'i'], [.9, [-.06, KNEEL - .14, -1.27, -.3, TAU]], [1, [-.06, KNEEL - .17, -1.36, -.35, TAU]]]), u = ease(clamp((t - .42) / .14)), v = clamp((t - .5) / .22), fallen = v * v, low = clamp((t - .62) / .22)
      s.hips[0] = x; s.hips[1] = y; s.chest[1] = chest; s.head[1] = head; const k = swell(t, .04, .14, .4, .52); pairs(s, [.3, .3 * k - .2, 2.4, 1.3, .3, 1.2], [.3, .3 * k - .2, -2.4, -1.3, .3, -1.2]); dances(s, yaw)
      put6(s.right, [lerp(s.right[0], -.72, u), lerp(s.right[1], .07, u), lerp(s.right[2], .12, u), -1.3 * u, s.right[4] * (1 - u)]); put6(s.left, [lerp(s.left[0], -.66, u), lerp(s.left[1], .07, u), lerp(s.left[2], -.12, u), -1.3 * u, s.left[4] * (1 - u)])
      if (v > 0) { const g = floor(s, .03); s.prop = [lerp(.3, .7, v), lerp(s.prop[1], g, fallen), lerp(2.4, 4.0, v), lerp(1.3, .9, v), .3 * (1 - v), lerp(1.2, PI / 2, v)]; s.off = [lerp(.3, 1.1, v), lerp(s.off[1], g, fallen), lerp(-2.4, -3.4, v), lerp(-1.3, -.4, v), .3 * (1 - v), lerp(-1.2, -PI / 2, v)]; s.rh = free([lerp(.3, 1.0, low), lerp(-.55, g + .12, low), 1.3]); s.lh = free([lerp(.3, .95, low), lerp(-.55, g + .12, low), -1.3]) }
    },
  },
})
const opens = (clip: ClipName, t: number): readonly [number, number] => {
  switch (clip) {
    case 'idle': return [1 - .97 * swell(t, .56, .6, .68, .72), 1]
    case 'run': return [.1, .1]
    case 'hit2': return [track(t, [[0, [1]], [.16, [.03], 'o'], [STRIKE - .01, [.03]], [STRIKE + .05, [1.08], 'o'], [1, [1]]])[0], 1]
    case 'cast': { const k = track(t, [[0, [1]], [.15, [.04], 'o'], [.34, [.04]], [.47, [1.12], 'o'], [1, [1]]])[0]; return [k, k] }
    case 'stun': case 'air': return [.6, .45]
    default: return [1, 1]
  }
}
const CALM: Fan = [.64, .98, -.08, .2, .08]
const mikoFan = (clip: ClipName, t: number): Fan => {
  switch (clip) {
    case 'idle': return [.64 + .4 * swell(t, .08, .22, .8, .97), .98 - .1 * swell(t, .08, .22, .8, .97), -.08, .2, .08]
    case 'walk': return [.7 + wave(t) * .05, .66, -.05, .2, .09]
    case 'run': return [.36, .18, .0, .08, .12]
    case 'guard': return [1.15, 1.04, -.1, .16, .07]
    case 'channel': return [1.5 + .12 * wave(t * 2), .95 + .2 * wave(t), -.1, .12, .1]
    case 'cheer': return [1.4 + wave(t) * .15, 1.1, -.1, .2, .1]
    case 'stun': return [.95, -.15, .02, .06, .05]
    case 'air': return [.8 + .3 * wave(t), .5 + .5 * wave(t, .3), 0, .1, .2]
    case 'hit': return fans(t, [[0, CALM], [.3, [1.3, 1.15, -.1, .1, .05], 'o'], [STRIKE, [.7, .7, -.03, .1, .06], 'i'], [.62, [1.1, .8, -.05, .15, .06]], [1, CALM]])
    case 'hit2': return fans(t, [[0, CALM], [.32, [.8, 1.25, -.1, .2, .05], 'o'], [STRIKE, [.32, .22, .0, .0, .04], 'i'], [.65, [.4, .3, .0, .06, .06]], [1, CALM]])
    case 'hit3': return fans(t, [[0, CALM], [.2, [.6, 1.2, -.1, .2, .05], 'o'], [.36, [1.35, .6, -.02, .02, .06], 'i'], [.7, [1.2, .9, -.08, .14, .08]], [1, CALM]])
    case 'cast': return fans(t, [[0, CALM], [.24, [.5, .5, .06, .2, .04], 'o'], [.4, [.6, 1.3, .04, .1, .03]], [.52, [1.7, 1.25, -.05, -.02, .02], 'i'], [.8, [1.65, 1.2, -.06, .04, .06]], [1, CALM]])
    case 'shout': return fans(t, [[0, CALM], [.28, [1.6, 1.2, -.08, .05, .12], 'o'], [.8, [1.6, 1.2, -.08, .05, .12]], [1, CALM]])
    case 'hurt': { const k = Math.exp(-t * 4) * clamp(t * 14); return [.84 + .5 * k, .92 + .4 * k, -.1, .2 - .2 * k, .1 + .06 * k] }
    case 'rise': return fans(t, [[0, [.5, -.1, .02, .02, .02]], [.35, [.4, .1, .05, .1, .05]], [.72, [1.6, 1.15, -.1, .06, .04], 'o'], [1, CALM]])
    case 'die': case 'die2': return fans(t, [[0, CALM], [.25, [1.5, .9, -.1, .0, .1], 'o'], [.5, [1.4, 1.0, -.1, .1, .05]], [.8, [1.3, -.5, .0, .02, .02], 'i'], [1, [1.35, -.6, .0, .0, 0]]])
    default: return CALM
  }
}
const cloth = solids(MIKO, .9), stage = new Loom(mikoRig, { cast: t => t < .46 ? [0, 0, 0] : [-2.4 * (1 - t), .8 * (1 - t), 0], channel: () => [0, .5, 0] })
const robe = stage.net({ on: HIPS, across: 11, down: 5, ring: true, stiff: [.3, .05], drag: 2.4, over: cloth.legs, off: .05, at: skirt(.12, .4, .85, { top: .04, wide: 1.06, back: .06 }) })
const sleeves = ([0, 1] as const).map(k => stage.net({ on: HAND[k], across: 3, down: 4, stiff: [.12, .01], drag: 2.6, at: (u, v) => [.05 + .5 * v, -.12 - .1 * u - .03 * v, 0] }))
const mane = stage.net({ on: HEAD, across: 3, down: 4, stiff: [.2, .03], drag: 2.2, over: [[CHEST, [-.03, .02, 0], CHEST, [-.03, .26, 0], .15], [HIPS, [-.02, .0, 0], HIPS, [-.02, .1, 0], .17]], off: .02, way: [-1, 0, 0], at: fall(.74, { wide: .07, hem: .12, out: .07, from: .2, back: .12 }) })
const tails2 = stage.mover(MANY * K, false, brood({ on: HIPS, at: [-.12, .02, 0], part: PART, fan: mikoFan }))
const ribs = stage.mover(STICKS * 2, true, (pose, first, t, clip) => { const [a, b] = opens(clip, t); spreads(pose, first, PROP, a); spreads(pose, first + STICKS, OFF, b) })
/** Her face. It is tied on, and comes off once. */
const guise = stage.mover(1, true, (pose, b, t, clip) => {
  const on = pose.spot(HEAD, [.03, .155, 0]), q = pose.turned(HEAD), askew = clip === 'hurt' ? .3 * swell(t, .04, .14, .5, .9) : clip === 'stun' ? .28 : 0; if (!clip.startsWith('die') || t < .6) { pose.put(b, on, times(q, turn(0, 0, askew))); return }
  const u = clamp((t - .6) / .24), hop = t > .84 ? .05 * Math.sin(clamp((t - .84) / .08) * PI) : 0, from = pose.spot(HEAD, [.03, .155, 0]); pose.put(b, [lerp(from[0], .98, ease(u)), lerp(from[1], .1, u * u) + hop, lerp(from[2], .1, u)], between(q, times(turn(.5), turn(0, 1.35, 0)), ease(u)))
})
const orb2 = stage.mover(1, false, (pose, b, t, clip) => {
  const belt = pose.spot(HIPS, [.165, .1, 0]), h = spun(pose.turned(HIPS), [1, 0, 0]), yaw = Math.atan2(h[2], h[0]), k = clip === 'cast' ? swell(t, .1, .34, .66, .92) : clip === 'channel' ? 1 : 0, a = t * TAU, top = clip === 'channel' ? plus(pose.spot(HEAD, [0, 0, 0]), [.5 * Math.cos(a), .72 + .06 * wave(t * 2), .5 * Math.sin(a)]) : plus(pose.spot(CHEST, [0, 0, 0]), spun(turn(yaw), [.62, .62 - .4 * swell(t, .4, .52, .6, .8), 0]))
  if (clip.startsWith('die') && t > .56) { const u = clamp((t - .56) / .3), y = Math.max(.06, lerp(belt[1], .06, u * u) + .12 * Math.sin(clamp((t - .74) / .14) * PI) * (t > .74 ? 1 : 0)); pose.put(b, [lerp(belt[0], .75, ease(clamp((t - .56) / .4))), y, lerp(belt[2], -.62, ease(clamp((t - .56) / .4)))], turn(0, -6 * ease(clamp((t - .56) / .44)))); return }
  pose.put(b, [lerp(belt[0], top[0], k), lerp(belt[1], top[1], k), lerp(belt[2], top[2], k)], turn(yaw + a * k, 0)); pose.s[b] = 1 + (clip === 'cast' ? 1.1 * swell(t, .36, .5, .56, .74) : clip === 'channel' ? .3 : 0)
})
const silk = w.cloth(0xb3a58c, 0xc2b59c), sash = w.cloth(0x7c4031, 0x8a4f3f), lacquer = w.bone(0xbdb098, 0xcabda4)
const TORSO: Lump[] = [{ at: [0, .05, 0], r: [.095, .13, .115] }, { at: [-.01, .19, 0], r: [.1, .12, .145] }, two({ at: [.05, .18, .055], r: [.06, .06, .06], k: .03 }), two({ at: [-.01, .27, .12], r: [.065, .055, .075] })]
const dancer = boss('lord15b', MIKO, stage.rig(), t => {
  const { f } = t
  t.on(HIPS, () => {
    f.ball(night, [0, .02, 0], [.115, .1, .12], { round: 8 }); for (const [left, right] of [[0, .13], [.87, 1]] as const) sail(f, silk, robe, { left, right, to: .9, folds: 0, deep: 0, across: 4, down: 6, lining: night }); sail(f, silk, robe, { from: .86, folds: 10, deep: .012, across: 22, down: 2, lining: night, rim: sash, wide: .05 }); f.on(HIPS)
    // The robe it carried around its neck, over the white one.
    sail(f, violet, robe, { left: .07, right: .93, to: .92, folds: 7, deep: .014, across: 18, down: 6, lift: .036, rim: sash, wide: .07, sides: .035, lining: night }); f.on(HIPS)
    f.middle(() => { for (const [u, v] of [[.16, .62], [.27, .4], [.31, .78], [.42, .6], [.58, .6], [.69, .78], [.73, .4], [.84, .62]] as const) pin(f, robe, u, v, () => f.around(f.far ? 4 : 5, 1, ([c, , s], _, k) => fang(f, k % 2 ? gold : milk, [0, 0, 0], [.0, c * .055, s * .055], .02, { sides: 4, flat: .4, up: [1, 0, 0] })), .045) })
    f.turned(sash, [0, .02, 0], [[.128, -.05], [.146, -.035], [.15, .07], [.134, .095]], { round: f.far ? 9 : 14, wide: 1.08, crease: 2 }); f.middle(() => { f.hoop(gold, [0, .03, 0], .151, .012, { round: 12, tall: 1.6 }); for (const y of [-.02, .08]) f.hoop(gold, [0, y, 0], .15, .006, { round: 12 }) })
    // The knot of the sash, as big as a drum, over the root of the tails.
    f.at([-.165, .1, 0], [0, 0, 0], () => { f.keep(() => f.both(() => { const n = f.far ? 2 : 4, rows = [0, 1, 2, 3].slice(0, f.far > 1 ? 3 : 4).map((_, j, all) => { const v = j / (all.length - 1); return Array.from({ length: n + 1 }, (_, i): Vec => { const a = (i / n - .5) * 2; return [-.03 - .05 * Math.sin(v * PI) * (1 - a * a), .02 + a * (.03 + .085 * Math.sin(Math.min(1, v * 1.3) * PI / 2)) + .05 * v, .02 + .21 * v] }) }); f.sheet(sash, rows, .02) })); f.ball(gold, [-.035, .02, 0], [.045, .05, .04], { round: 8 }) })
  })
  t.on(CHEST, () => {
    mould(f, violet, TORSO, { from: [0, -.02, 0], to: [0, .27, 0], rings: 9, round: 14, soft: .03, stroke: (p, n) => n[0] > .15 && Math.abs(p[2]) < Math.max(0, p[1] - .06) * .36 ? [0xb3a58c, .95] : undefined })
    // Collar over collar.
    for (const [k, look] of [[0, silk], [1, sash], [2, gold]] as const) f.keep(() => { if (k < 2 || !f.far) for (const s of [1, -1]) { const e = k * .024, r = k === 2 ? .008 : .021; f.bent(look, [[-.06, .335 - e * .2, .05 + e * .5], [.0, .335 - e * .3, (.075 + e) * s], [.075, .26 - e * .3, (.062 + e) * s], [.128 + k * .005, .14 - e, (.03 + e * .6) * s], [.128 + k * .006, .05 - e * .3, (-.02 + e * .4) * s]].map(p => [p[0], p[1], p[2] === .05 + e * .5 ? p[2] * s : p[2]] as Vec), [r, r, r, r, r * .8], { round: 5, flat: .5 }) } })
    // A cape of the same cloth, cut in two like the ears.
    lame(f, violet, sash, [[.075, .335], [.15, .29], [.235, .2]], .2, .8, { round: f.far ? 7 : 12, rim: .01, point: -.05 }); f.middle(() => { f.rod(gold, [-.1, .3, 0], .01, .01, .05, { round: 5 }) })
  })
  t.on(HEAD, () => {
    f.rod(night, [-.01, -.06, 0], .044, .046, .1, { round: 7 }); mould(f, night, [{ at: [-.02, .16, 0], r: [.105, .125, .1] }, { at: [.03, .09, 0], r: [.06, .06, .05] }], { from: [0, .13, 0], rings: 6, round: 10, soft: .03 })
    mould(f, hairy, [{ at: [-.05, .19, 0], r: [.115, .13, .12] }, two({ at: [-.02, .1, .1], r: [.05, .11, .03] }), { at: [-.1, .29, 0], r: [.075, .06, .08] }], { from: [-.05, .19, 0], rings: 7, round: 11, soft: .025, stroke: p => Math.sin(Math.atan2(p[2], p[1] - .1) * 9) > .3 ? 1.3 : undefined }); for (const u of [-1, 0, 1]) strand(f, hairy, mane, u, .075 - Math.abs(u) * .014, { flat: .55, round: 6, tip: .1 }); f.on(HEAD); f.middle(() => { pin(f, mane, 0, .42, () => f.block(gold, [.03, 0, 0], [.05, .06, .13], { edge: .02 }), 0); pin(f, mane, 0, .8, () => f.block(sash, [.02, 0, 0], [.04, .035, .14], { edge: .01 }), 0) }); f.on(HEAD)
    // Pins with a pale ball, stuck through the knot of her hair.
    f.both(() => { f.keep(() => { fang(f, gold, [-.12, .27, .02], [-.1, .34, .27], .013, { sides: 4, blunt: true } as never); f.ball(pearl, [-.1, .345, .285], [.032, .032, .032], { round: f.far ? 5 : 8 }) }); f.middle(() => { f.bent(gold, [[-.1, .33, .26], [-.095, .24, .28]], .006, { round: 4 }); f.gem(sash, [-.095, .185, .281], .016, .06, { sides: 4, tip: .6, foot: .3 }) }) })
  })
  f.on(guise); visage(f, guise, 1.36, guise, lacquer); f.both(() => { f.at([-.055, .155, .115], [-.3, .16, .3], () => ear(f, 1, .4)) }); f.middle(() => f.both(() => { f.bent(sash, [[.03, -.02, .16], [-.06, .0, .175], [-.16, .03, .14]], .01, { round: 4 }); f.bent(sash, [[.0, -.02, .172], [.01, -.1, .19], [.0, -.19, .185]], .008, { round: 4 }); f.gem(sash, [.0, -.25, .185], .02, .07, { sides: 5, tip: .15, foot: .85 }) }))
  f.on(guise).mark('mouth', [.4, -.05, 0]).mark('muzzle', [.55, -.05, 0]).mark('top', [-.02, .55, 0])
  brawn(t, { arm: violet, fore: night, hand: sock, leg: night, foot: sock, r: .052, q: .042, h: .05, R: .07, Q: .05, less: .55, hands: 'fist', feet: 'none' }); t.pair(FOOT, () => { f.ball(sock, [.03, -.03, 0], [.075, .036, .046], { round: 7 }); f.middle(() => { f.block(wood, [.03, -.066, 0], [.17, .014, .085], { edge: 0 }); f.fine(() => { for (const x of [-.02, .07]) f.block(wood, [x, -.076, 0], [.02, .016, .08], { edge: 0 }) }) }) })
  t.pair(CAP, () => f.ball(violet, [0, -.01, .005], [.078, .085, .075], { round: 8 })); t.pair(HAND, () => { f.turned(violet, [0, 0, 0], [[.112, -.225], [.086, -.12], [.058, .01]], { round: f.far ? 7 : 11 }); f.turned(sash, [0, 0, 0], [[.114, -.24], [.119, -.236], [.112, -.205]], { round: f.far ? 7 : 11 }); f.ball(night, [0, -.215, 0], [.104, .012, .104], { round: 8 }) })
  sleeves.forEach((net, k) => { sail(f, violet, net, { folds: 0, deep: 0, across: 3, down: 5, lining: sash, rim: sash, wide: .12 }); f.fine(() => pin(f, net, 0, .5, () => f.around(5, 1, ([c, , s]) => fang(f, milk, [0, 0, 0], [0, c * .045, s * .045], .018, { sides: 4, flat: .4, up: [1, 0, 0] })), .012)); void k })
  for (const k of [0, 1]) for (let i = 0; i < STICKS; i++) { f.on(ribs + k * STICKS + i); stick(f, i, .47) } f.on(PROP).mark('base', [.1, 0, 0]).mark('tip', [.48, 0, 0]).on(OFF).mark('hand', [.48, 0, 0])
  nine(f, tails2, PART); f.on(orb2); jewel(f, .05); f.on(tails2 + 4 * K + K - 1).mark('ghost', [PART, 0, 0]).on(tails2 + K + K - 1).mark('ghost', [PART, 0, 0]).on(tails2 + 7 * K + K - 1).mark('ghost3', [PART, 0, 0])
})

export const LORDS_P: Kin = { lord15a: sized(fox, 1.95), lord15b: sized(dancer, 1.95) }
