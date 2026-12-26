// The dragon. It has fought more wars than there are kingdoms: scars on its snout, holes in its wings, lances in its flank, and
// the end of a chain on one leg, which was made to hold it for ever.
import type { Model } from '../../scene/cast'
import { creature, type Creature } from '../creatures'
import type { Kin } from '../kin'
import { type Body, clamp, type ClipName, plus, STRIKE, spun, times, turn, wave } from '../moves'
import { Tamer } from '../pelt'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { ink, PI, tooth } from './bossBody'
import { bands, brushed, cut, eye, fang, horned, leaflet, type Lump, mould, rise, scutes, speck, type Stroke, teeth, two } from './bossFlesh'
import { also, bends, lies, strung, swell } from './bossKit'

const TAU = PI * 2, mid3 = (a: Vec, b: Vec, u: number): Vec => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
/** A line through three points. */
const bow = (a: Vec, b: Vec, c: Vec) => (u: number): Vec => { const p = [1 - 2 * u, 0].map(v => Math.max(0, v)), k = u * (1 - u) * 4; return [0, 1, 2].map(q => a[q] * (1 - u) + c[q] * u + (b[q] - (a[q] + c[q]) / 2) * k + p[1]) as unknown as Vec }
export interface Webbed { bones: readonly [readonly number[], readonly number[]]; parts: readonly [number, number, number]; web: import('../stuff').Paint; hide: import('../stuff').Paint; claw: import('../stuff').Paint; stroke?: Stroke }
/** Both wings, forged in one piece as they lie flat, +z outwards and the trailing edge along −x. Every corner goes with the bone under it. */
function wings(f: Smith, { bones, parts: [a, b, c], web, hide, claw, stroke }: Webbed) {
  const S: Vec = [0, 0, 0], E: Vec = [-.075, .035, a], W: Vec = [.085, .02, a + b], far: Vec = [-.06, 0, a + b + c], fingers = [bow(W, [-.29, .02, a + b * .62], [-.86, -.05, a + b * .2]), bow(W, [-.3, .02, a + b * 1.12], [-.83, -.04, a + b * 1.14]), bow(W, [-.17, .025, a + b + c * .52], [-.53, -.03, a + b + c * .8]), bow(W, [.09, .03, a + b + c * .5], far)] as const, rear: Vec = [-.6, -.03, .0], arm = (u: number) => u < .5 ? mid3(S, E, u * 2) : mid3(E, W, u * 2 - 1)
  f.both(side => {
    const from = f.p.length / 3; f.on(bones[side][2]).on(bones[side][0]); const n = f.far > 1 ? 2 : f.far ? 3 : 5, m = f.far > 1 ? 2 : f.far ? 3 : 5
    const skin = (many: number, at: (u: number, v: number) => Vec, k: number) => brushed(f, p => 1.12 + speck(p[0], p[1], p[2], .16) * .16 - k * .03, () => f.sheet(web, Array.from({ length: many + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => at(i / many, j / m))), .007))
    // Holes that swords have made: the edge is missing in a few places.
    const ragged = (k: number, u: number) => k === 1 && Math.abs(u - .4) < .12 ? .13 : k === 2 && Math.abs(u - .6) < .12 ? .1 : 0
    skin(f.far ? n + 1 : 8, (u, v) => { const top = arm(u), low = mid3(rear, fingers[0](1), u), q = Math.sin(u * PI), p = mid3(top, [low[0] + q * .17, low[1], low[2]], v); return [p[0], p[1] - q * Math.sin(v * PI * .8) * .07, p[2]] }, 0)
    for (let k = 0; k < 3; k++) skin(n, (u, v) => { const q = Math.sin(u * PI), l = v * (1 - q * .15 - (v > .7 ? ragged(k, u) : 0)), p = mid3(fingers[k](l), fingers[k + 1](l), u); return [p[0], p[1] - q * .05 * v, p[2]] }, k + 1)
    skin(n, (u, v) => { const p = arm(u), front: Vec = mid3([.17, .01, .02], W, u), q = Math.sin(u * PI); return mid3([front[0] - q * .035, front[1] + .01, front[2]], p, v) }, 0)
    // Arm, forearm, and fingers with their joints.
    brushed(f, stroke ?? (() => undefined), () => { f.bent(hide, [[.02, 0, -.05], mid3(S, E, .35), mid3(S, E, .75), E], [.09, .078, .054, .05], { round: f.far ? 6 : 9 }); f.bent(hide, [E, mid3(E, W, .25), mid3(E, W, .65), W], [.052, .058, .042, .04], { round: f.far ? 6 : 8 }) })
    fingers.forEach((line, k) => { const n = f.far ? 3 : 4, path = Array.from({ length: n + 1 }, (_, i) => line(i / n)); f.bent(hide, path, path.map((_, i) => (k === 3 ? .032 : .026) * (1 - i / (n + .35)) + (i && i % 2 ? .004 : 0)), { round: f.far ? 4 : 5 }); f.middle(() => { const t = line(1), q = line(.9); fang(f, claw, t, [t[0] * 2.1 - q[0] * 1.1, t[1] * 2 - q[1] - .02, t[2] * 2.1 - q[2] * 1.1], .014, { sides: 4 }) }) })
    f.middle(() => { fang(f, claw, [W[0] - .01, W[1] + .01, W[2]], [W[0] + .17, W[1] + .05, W[2] - .05], .036, { sides: 6, by: [W[0] + .1, W[1] + .1, W[2] + .02] }); fang(f, claw, [E[0], E[1], E[2]], [E[0] - .1, E[1] + .1, E[2] + .05], .034, { sides: 5 }) })
    // Ribs in the skin, where the light shows them.
    f.fine(() => { for (const [k, u] of [[0, .5], [1, .5], [2, .5]] as const) { const p = (v: number): Vec => { const l = v * .8, q = mid3(fingers[k](l), fingers[k + 1](l), u); return [q[0], q[1] - .05 * v + .008, q[2]] }; f.bent(web, [p(.12), p(.5), p(.95)], [.007, .005, .002], { round: 3 }) } })
    const s = side ? -1 : 1; for (let v = from; v < f.p.length / 3; v++) { const z = f.p[v * 3 + 2] * s, k = z < a - .004 ? 0 : z < a + b - .004 ? 1 : 2; f.p[v * 3 + 2] -= s * [0, a, a + b][k]; f.meta[v * 4] = bones[side][k] }
  })
}

// ---- how it flies ------------------------------------------------------------------------------------------------------------
const BUILD: Creature = { high: .52, long: .46, neck: { at: [.21, .1, 0], parts: 6, long: .112, up: .9 }, tail: { at: [-.2, .01, 0], parts: 8, long: .178, up: -.06 }, front: { at: [.06, -.1, .12], foot: [.55, .2], a: .17, b: .16, c: .07 }, hind: { at: [-.04, -.05, .12], foot: [-.12, .2], a: .24, b: .22, c: .12 }, wing: { at: [.0, .13, .1], parts: [.44, .56, .58], beat: .52, often: 1 }, flies: true, blows: ['claws', 'bite', 'tail'], cast: 'breath' }
const { rig: bare, bones: B } = creature(BUILD), ALL = Array.from({ length: bare.bones }, (_, k) => k)
/** The whole body turned about its own middle. */
const pitched = (pose: Body, by: ReturnType<typeof turn>, lift: Vec = [0, 0, 0]) => { const about = pose.spot(0, [.2, 0, 0]); for (const b of ALL) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, plus(plus(about, lift), spun(by, [p[0] - about[0], p[1] - about[1], p[2] - about[2]])), times(by, pose.turned(b))) } }
/** It hangs on its wings: with every beat it is thrown up and sinks again, the head stays where it was, and its tail follows late. */
const heaves = (much = 1) => (pose: Body, t: number) => {
  const up = Math.sin(t * TAU - 2.1) * .055 * much; pitched(pose, turn(0, Math.cos(t * TAU - 2.1) * .035 * much), [0, up, 0]); const neck = [...B.NECK, B.HEAD, B.JAW]; neck.forEach((b, k) => { const p = pose.spot(b, [0, 0, 0]), u = Math.min(1, (k + 1) / 7); pose.put(b, [p[0], p[1] - up * u * .8, p[2]], pose.turned(b)) })
  B.TAIL.forEach((b, k) => { if (k) bends(pose, [b, ...B.TAIL.slice(k + 1)], turn(Math.sin(t * TAU - k * .7) * .05 * much, Math.sin(t * TAU - 1.2 - k * .62) * .075 * much)) })
}
const rig = also(bare, {
  idle: heaves(), walk: heaves(.8), guard: heaves(1.2), run: heaves(.6), cheer: heaves(),
  // It stands upright on its wings and draws in air; what comes then, everybody knows.
  channel: (pose, t) => { pitched(pose, turn(0, .52 + wave(t) * .05), [0, .12 + wave(t, .1) * .05, 0]); bends(pose, [B.NECK[0], ...B.NECK.slice(1), B.HEAD, B.JAW], turn(0, .35)); bends(pose, [B.HEAD, B.JAW], turn(Math.sin(t * TAU * 3) * .03, -.25)); B.TAIL.forEach((b, k) => { if (k) bends(pose, [b, ...B.TAIL.slice(k + 1)], turn(Math.sin(t * TAU - k * .8) * .08, -.1)) }) },
  // Before the fire it throws itself back, and the fire throws it back again.
  cast: (pose, t) => { const a = swell(t, .04, .3, .38, STRIKE + .02), r = swell(t, STRIKE, STRIKE + .06, .78, .98); pitched(pose, turn(0, .42 * a + .16 * r + Math.sin(t * 70) * .012 * r), [-.14 * a - .1 * r, .16 * a + .05 * r, 0]); for (const [k, W] of B.WING.entries()) bends(pose, W, turn(0, 0, (k ? 1 : -1) * (.55 * a - .3 * r))) },
  hit: (pose, t) => { const a = swell(t, .02, .28, .36, STRIKE), k = swell(t, .38, STRIKE, .62, .95); pitched(pose, turn(0, .4 * a + .22 * k), [-.12 * a + .2 * k, .16 * a - .08 * k, 0]) },
  hit2: (pose, t) => { const a = swell(t, .02, .28, .36, STRIKE), k = swell(t, .38, STRIKE, .6, .95); pitched(pose, turn(0, .25 * a - .22 * k), [-.18 * a + .22 * k, .12 * a - .06 * k, 0]) },
  shout: (pose, t) => { const k = swell(t, .05, .28, .84, 1); pitched(pose, turn(0, .38 * k), [0, .1 * k, 0]); bends(pose, [B.HEAD, B.JAW], turn(Math.sin(t * 44) * .03 * k, -.12 * k)); for (const [i, W] of B.WING.entries()) bends(pose, W, turn(0, 0, (i ? 1 : -1) * .4 * k)) },
  // The last beat of its wings throws up the dust; then the neck comes down, and the tail last of all.
  die: (pose, t) => { lies(pose, B.TAIL, -BUILD.tail!.long, rise(t, .35, .85), k => .1 - k * .011); lies(pose, B.NECK, BUILD.neck.long, rise(t, .3, .72), () => .085, [B.HEAD, B.JAW]) }, die2: (pose, t) => { lies(pose, B.TAIL, -BUILD.tail!.long, rise(t, .4, .95), k => .1 - k * .011); lies(pose, B.NECK, BUILD.neck.long, rise(t, .3, .62), () => .085, [B.HEAD, B.JAW]) },
} satisfies Partial<Record<ClipName, (pose: Body, t: number) => void>>)

// ---- the dragon itself -----------------------------------------------------------------------------------------------------------
const hide = w.scale(0x6c6571, 0x837b88), pale = w.skin(0xbcb09a, 0xa79b84), web = w.leather(0x665657, 0x7a6968), horn = w.bone(0x8f8471, 0xcfc3a5), dark = w.scale(0x474150, 0x575060), amber = w.lamp(0xc4913f), maw = w.skin(0x6e3f3d), fire = w.lamp(0xa8602c), tongue = w.skin(0x86524e), iron_ = w.metal(0x5b5a5c, 0x77767a), BIG = 1.24
/** Nearly black along the back, pale towards the belly, and speckled in between. */
const coat: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .05); return n[1] < -.55 ? [0xb0a183, rise(-n[1], .55, .9) * .9] : n[1] > .3 ? [0x3f3947, rise(n[1], .3, .85) * .8] : s > .22 ? [0x4c4654, (s - .22) * 1.5] : s < -.34 ? [0x9c93a0, (-s - .34) * 1.2] : undefined }
const BREAST: Lump[] = [{ at: [-.03, -.01, 0], r: [.2, .185, .165] }, { at: [.07, -.1, 0], r: [.14, .1, .085] }, two({ at: [.0, .075, .1], r: [.14, .1, .085] }), { at: [.1, .05, 0], r: .125, to: [.25, .12, 0], end: .096 }, two({ at: [.05, -.06, .11], r: [.1, .11, .06] }), { at: [-.06, .13, 0], r: [.13, .06, .075] }]
const dragon: Model = { name: 'dragon', rig, build: f => {
  const t = new Tamer(f, BUILD, B)
  t.on(0, () => { mould(f, hide, [{ at: [-.03, .0, 0], r: [.2, .145, .14] }, { at: [.12, -.005, 0], r: .135, to: [.4, .01, 0], end: .165 }, two({ at: [-.03, -.02, .1], r: [.135, .125, .075] })], { from: [-.12, .0, 0], to: [.36, .01, 0], rings: 10, round: 15, caps: [.18, .1], soft: .07, stroke: coat }) })
  t.on(B.CHEST, () => { mould(f, hide, BREAST, { from: [-.13, .0, 0], to: [.21, .1, 0], rings: 11, round: 15, caps: [.1, .12], soft: .06, stroke: coat }) })
  t.on(B.CHEST, () => scutes(f, pale, BREAST, .06, [[.33, .09, 0], [.3, -.01, 0], [.24, -.12, 0], [.13, -.21, 0], [-.01, -.22, 0], [-.14, -.18, 0]], 9, u => .062 + .056 * Math.sin(clamp(u * 1.15) * PI) ** .8, { across: 5 }))
  // Neck and tail in one piece each, with broad scales below.
  const R = (x: number) => .1 - .034 * rise(x / (.112 * 6), 0, .85) + .006 * rise(x / (.112 * 6), .85, 1), L = BUILD.neck.long, T = BUILD.tail!.long, tail = (x: number) => .118 * (1 - Math.min(1, -x / (T * 8.2))) ** .85 + .012
  strung(f, B.NECK, L, () => { const n = f.far > 1 ? 5 : f.far ? 7 : 12; brushed(f, coat, () => f.loft(hide, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = -.06 + (L * 6 + .09) * k / n; return [x, 0, R(x) * 1.05, R(x) * .95] as const }), { round: f.far ? 8 : 12 })); bands(f, pale, x => R(x) * 1.04, -.02, L * 6 + .02, 15, { half: .92, lift: .009, wide: .92 }) })
  strung(f, B.TAIL, -T, () => { const n = f.far > 1 ? 6 : f.far ? 9 : 15, end = -T * 8.1; brushed(f, coat, () => f.loft(hide, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = end + (.08 - end) * k / n; return [x, 0, tail(x), tail(x) * .95] as const }), { round: f.far ? 7 : 11 })); f.middle(() => bands(f, pale, x => tail(x) * .99, end * .8, -.04, 14, { half: .85, lift: .008, wide: .94, round: 3 })) })
  t.on(0, () => bands(f, pale, x => .15 + x * .045, -.1, .34, 5, { half: .8, lift: .014 }))
  // Fins and spines from the head to the end of the tail.
  const spine = (b: number, x: number, y: number, h: number) => { f.on(b); f.keep(() => fang(f, horn, [x + .035, y - .02, 0], [x - h * .62, y + h, 0], h * .17 + .006, { sides: f.far ? 4 : 5, by: [x - h * .1, y + h * .62, 0], flat: 1.4 })); f.fine(() => leaflet(f, web, [x + .015, y - .01, 0], [x - h * .95, y + h * .55, 0], h * .24, [0, 0, 1], { bend: .02, at: .5, shade: .8 })) }
  B.NECK.forEach((b, k) => spine(b, .06, R(k * L) * .98, .085 + k * .01)); spine(B.CHEST, .1, .165, .11); spine(B.CHEST, -.05, .185, .125); for (let k = 0; k < 3; k++) spine(0, .3 - k * .14, .162 - k * .012, .125 - k * .006); B.TAIL.forEach((b, k) => { if (k < 7) spine(b, -.05, tail(-k * T) * .95, .115 - k * .011) })
  f.on(B.TAIL[7]); f.keep(() => { for (const s of [-1, 1]) { leaflet(f, web, [-.06, 0, 0], [-.36, .0, .05 * s], .1, [0, 1, -.2 * s], { bend: .03, at: .4 }) } }); f.middle(() => { for (const s of [-1, 1]) { fang(f, horn, [-.02, 0, .01 * s], [-.3, .02, .17 * s], .026, { sides: 5, by: [-.13, 0, .13 * s] }) } fang(f, horn, [-.05, 0, 0], [-.44, .015, 0], .032, { sides: 5, flat: .6 }) })
  // Big shields over the shoulders and the haunches, each with a worn edge.
  f.middle(() => f.both(() => { for (let k = 0; k < (f.far ? 5 : 12); k++) { const j = k % 4, i = Math.floor(k / 4); f.on(B.CHEST); leaflet(f, hide, [.13 - j * .075 + i * .02, .12 - i * .06, .155 + i * .018 - Math.abs(j - 1.5) * .008], [.05 - j * .085 + i * .01, .035 - i * .06, .172 + i * .018 - Math.abs(j - 1.5) * .008], .05, [0, .3, 1], { bend: .14, at: .5, shade: .62 }) } }))
  head(f); wings(f, { bones: B.WING, parts: BUILD.wing!.parts, web, hide, claw: horn, stroke: (p, n) => coat(p, n) })
  // Legs: strong above, thin below, and talons.
  for (const [own, front] of [[B.FRONT, true], [B.HIND, false]] as const) { const leg = front ? BUILD.front! : BUILD.hind!, q = front ? .78 : 1, down = [0, PI / 2, 0] as Vec, r = f.far > 1 ? 5 : f.far ? 6 : 8
    t.pair([own[0][0], own[1][0]], () => brushed(f, coat, () => f.loft(hide, [0, 0, 0], [[-leg.a - .02, 0, .05 * q, .045 * q], [-leg.a * .72, .006, .062 * q, .056 * q], [-leg.a * .3, .01, .1 * q, .078 * q], [.03, .0, .1 * q, .075 * q], [.09, .0, .05 * q, .04 * q]], { round: r, turn: down })))
    t.pair([own[0][1], own[1][1]], () => { brushed(f, coat, () => f.loft(hide, [0, 0, 0], [[-leg.b - .01, 0, .034 * q, .032 * q], [-leg.b * .5, -.004, .046 * q, .04 * q], [.0, 0, .056 * q, .048 * q], [.04, 0, .03 * q, .03 * q]], { round: r, turn: down })); f.middle(() => fang(f, horn, [front ? -.02 : .02, .01, 0], [front ? -.12 : .1, .05, 0], .024 * q, { sides: 5 })) })
    t.pair([own[0][2], own[1][2]], () => { const n = f.far > 1 ? 2 : 3, y = -leg.c * .8; f.ball(hide, [0, y * .4, 0], [.046 * q, .06 * q, .044 * q], { round: 6 }); for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 1.3, c = Math.cos(a), z = Math.sin(a), far: Vec = [c * .125 * q, y, z * .125 * q]; f.bent(hide, [[0, y * .6, 0], [c * .07 * q, y * .72, z * .07 * q], far], [.032 * q, .027 * q, .02 * q], { round: f.far ? 4 : 6 }); fang(f, horn, far, [far[0] + c * .1 * q, y - .055 * q, far[2] + z * .1 * q], .022 * q, { sides: 5, by: [far[0] + c * .07 * q, y + .01, far[2] + z * .07 * q] }) } f.middle(() => fang(f, horn, [-.03 * q, y * .6, 0], [-.13 * q, y - .03, 0], .024 * q, { sides: 5, by: [-.1 * q, y * .6, 0] })) }) }
  f.on(B.FRONT[0][2]).mark('tip2', [.16, -.08, 0]); f.on(B.FRONT[0][1]).mark('base2', [0, 0, 0])
  // The shackle, and what is left of its chain; and three who came too near.
  f.middle(() => { f.on(B.HIND[1][1]); f.hoop(iron_, [0, -.15, 0], .05, .017, { round: 10, tall: 1.5 }); f.fine(() => { for (let k = 0; k < 3; k++) f.hoop(iron_, [-.057 - k * .006, -.172 - k * .05, .01 * (k % 2)], .026, .0085, { round: 6, turn: [k % 2 ? PI / 2 : 0, PI / 2, 0] }) }) })
  f.fine(() => { const pole = w.pole(0x7d6446); for (const [b, x, y, z, X, Y, Z] of [[0, .2, .1, .11, .1, .36, .27], [0, .08, .08, -.12, -.06, .25, -.28], [B.CHEST, .06, .12, -.12, .0, .34, -.22]] as const) { f.on(b); f.bent(pole, [[x, y, z], [(x + X) / 2 + .01, (y + Y) / 2, (z + Z) / 2], [X, Y, Z]], .009, { round: 4 }) } f.on(0); leaflet(f, w.cloth(0x7b5348, 0x8a6256), [.12, .31, .24], [.06, .2, .34], .035, [1, 0, .4]) }); f.on(0); } }
function head(f: Smith) {
  const from = f.p.length; f.on(B.HEAD); const skull: Lump[] = [{ at: [-.01, .018, 0], r: [.11, .072, .082] }, { at: [.06, .004, 0], r: .06, to: [.27, -.012, 0], end: .036 }, two({ at: [.285, .012, .021], r: [.03, .021, .018] }), two({ at: [.085, .06, .05], r: [.075, .021, .024], turn: [-.2, -.14, 0] }), two({ at: [-.02, -.02, .06], r: [.075, .046, .033] }), two(cut({ at: [.108, .034, .074], r: [.036, .023, .02], k: .008 })), { at: [.16, .038, 0], r: [.1, .014, .016] }]
  mould(f, hide, skull, { from: [-.03, .01, 0], to: [.25, -.008, 0], rings: 13, round: 15, caps: [.2, .16], soft: .03, fold: .02, stroke: coat })
  f.both(() => {
    eye(f, [.098, .037, .058], .029, { iris: amber, slit: 3, lid: dark, top: .42, low: .2, mean: .6, to: [.2, 0] })
    // Horns that sweep back like the prow of a ship, smaller ones below, and spikes along the jaw.
    horned(f, horn, [[-.04, .055, .05], [-.13, .125, .085], [-.26, .17, .1], [-.4, .155, .085], [-.48, .1, .07]], .036, { many: 11, round: 7, ribs: .13, tip: 0xddd3b8, root: 0x6d6353 }); f.keep(() => horned(f, horn, [[-.06, .015, .075], [-.15, .03, .13], [-.27, .03, .15], [-.33, -.0, .14]], .022, { many: 6, round: 6, ribs: .1, tip: 0xddd3b8 }))
    f.middle(() => { for (const [x, y, z, l] of [[-.05, -.04, .08, .11], [.0, -.06, .07, .08]] as const) fang(f, horn, [x, y, z], [x - l, y - l * .25, z + l * .55], .017, { sides: 5, by: [x - l * .45, y - l * .02, z + l * .45] }); fang(f, ink, [.3, .018, .034], [.308, .016, .044], .011, { sides: 5 }); fang(f, horn, [.09, .074, .05], [.02, .13, .066], .016, { sides: 5, by: [.05, .1, .062] }) })
    // A frill between long spines, which it spreads when it is angry; and it always is.
    f.middle(() => { const n = f.far ? 4 : 8, ray = (u: number, l: number): Vec => { const a = 1.02 - u * 2.1, c = Math.cos(a), b = Math.sin(a); return [-.055 - l * .19 * (.8 + .2 * c), b * (.055 + l * .15) + .005, .066 + c * .018 + l * .1 * (.75 + .25 * c)] }; f.sheet(web, [.0, .5, 1].map(v => Array.from({ length: n + 1 }, (_, k) => ray(k / n, v * (v > .9 && k % 2 ? .74 : 1)))), .005); f.fine(() => { for (let k = 0; k <= 4; k++) f.bent(horn, [ray(k / 4, -.05), ray(k / 4, .5), ray(k / 4, 1.12)], [.011, .008, .002], { round: 4 }) }) })
  })
  f.fine(() => { for (let k = 0; k < 5; k++) fang(f, horn, [.24 - k * .045, .035 + k * .006, 0], [.205 - k * .05, .062 + k * .01, 0], .012, { sides: 5 }) })
  teeth(f, tooth, [.285, -.036, 0], [.21, .045], 14, .032, { down: true, seed: 5, spread: 1.32, thick: .01 }); f.both(() => fang(f, tooth, [.255, -.032, .034], [.268, -.092, .036], .0125, { sides: 4, by: [.272, -.062, .04] })); f.ball(maw, [.12, -.03, 0], [.15, .018, .05], { round: 7 }); f.ball(fire, [.02, -.045, 0], [.05, .04, .045], { round: 7 })
  f.on(B.JAW); mould(f, hide, [{ at: [-.02, -.05, 0], r: [.075, .036, .076] }, { at: [.02, -.058, 0], r: .043, to: [.25, -.06, 0], end: .026 }, two({ at: [.0, -.055, .055], r: [.06, .03, .025] })], { from: [.0, -.055, 0], to: [.225, -.06, 0], rings: 8, round: 10, soft: .025, stroke: (p, n) => n[1] < -.3 ? [0xb3a486, .8] : coat(p, n) }); f.ball(maw, [.1, -.035, 0], [.13, .014, .04], { round: 6 }); f.middle(() => { f.bent(tongue, [[.0, -.025, 0], [.14, -.012, 0], [.25, -.024, 0]], [.02, .018, .01], { round: 6, flat: .5 }); for (const z of [-1, 1]) f.bent(tongue, [[.24, -.024, 0], [.32, -.02, .022 * z]], [.009, .002], { round: 4 }) })
  teeth(f, tooth, [.25, -.045, 0], [.18, .034], 12, .027, { seed: 8, spread: 1.32, thick: .009 }); f.middle(() => { for (let k = 0; k < 4; k++) fang(f, horn, [.16 - k * .05, -.085, 0], [.1 - k * .055, -.15 - k * .012, 0], .013, { sides: 5, by: [.145 - k * .052, -.13 - k * .008, 0] }) })
  for (let v = from; v < f.p.length; v++) f.p[v] *= BIG
  f.on(B.HEAD).mark('mouth', [.33, -.05, 0]).mark('muzzle', [.42, -.05, 0]).mark('tip', [.4, -.05, 0]).mark('base', [0, 0, 0]).mark('glow', [.16, .05, 0]).mark('smoke', [.38, .03, 0]).mark('top', [-.05, .22, 0])
}
export const WYRMS: Kin = { dragon }
