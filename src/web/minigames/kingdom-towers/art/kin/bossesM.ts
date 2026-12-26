// The fox spirit. A tail for every hundred years, and nine lights that go wherever it looks.
import type { Model } from '../../scene/cast'
import { creature, type Creature } from '../creatures'
import type { Kin } from '../kin'
import { type Body, type ClipName, plus, spun, STRIKE, times, track, turn, wave } from '../moves'
import { Tamer } from '../pelt'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { ink, PI } from './bossBody'
import { brushed, eye, facets, fang, laid, lock, type Lump, mould, rise, shaggy, skinOf, type Stroke, two } from './bossFlesh'
import { also, bends, between, facing, limber, row, shifts, strung, swell } from './bossKit'
import { Loom } from './loom'

const TAU = PI * 2, clamp = (v: number) => Math.max(0, Math.min(1, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t, mix = (a: Vec, b: Vec, u: number): Vec => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]
const red = 0x74453c, coat = w.matt(0xb8b3aa), white = [0xbcb7ae, 0xcdc8bf, 0xaba59b, 0xd6d2c8].map(c => w.matt(c)), snow = (k: number) => white[(k * 7 + (k >> 2)) % 4], mark = w.matt(0x7a473d), wine = w.matt(0x5c3832), skin = w.skin(0x7d5c54, 0x916c62), brass = w.metal(0x8a7040, 0xa88b50), cord = w.cloth(0x6e443d, 0x83564c), cream = w.cloth(0xb5a888, 0xc6ba9c), paper = w.paper(0xc4b897, 0xd2c8ac), gold = w.lamp(0xb58a40), cold = w.lamp(0x5c7684, 0x86a0a8), bone = w.bone(0xbdb298, 0xd6ceb8)

// ---- how it moves -----------------------------------------------------------------------------------------------------------------------
const BUILD: Creature = { high: .94, long: .6, neck: { at: [.17, .13, 0], parts: 3, long: .13, up: .92 }, front: { at: [.05, -.14, .115], foot: [.68, .125], a: .36, b: .35, c: .13 }, hind: { at: [-.03, -.05, .12], foot: [-.13, .15], a: .4, b: .4, c: .24 }, gait: 'prowl', blows: ['claw', 'pounce', 'butt'], cast: 'howl' }
const { rig: bare, bones: B } = creature(BUILD), TAILS = 9, K = 7, PART = 1.52 / K
/** How far the tails are spread, how steeply they stand (beyond π/2 they come over the back), how they bend at the root and at the tip, and how much they stir. */
type Fan = readonly [spread: number, lift: number, root: number, tip: number, stir: number]
const CALM: Fan = [.97, .74, -.1, .17, .1]
const fanned = (clip: ClipName, t: number): Fan => {
  switch (clip) {
    case 'walk': return [.7 + wave(t) * .06, .42, -.05, .16, .1]
    case 'run': return [.34, .06, .0, .05, .13]
    case 'guard': return [1.15, .98, -.12, .22, .08]
    case 'channel': return [1.62 + wave(t) * .05, 1.98, -.1, .14, .05]
    case 'cheer': return [1.3 + wave(t) * .15, 1.0, -.1, .2, .1]
    case 'stun': return [.95, -.2, .02, .05, .05]
    case 'hit': return track(t, [[0, CALM], [.3, [1.25, 1.0, -.1, .2, .06], 'o'], [STRIKE, [.7, .5, -.06, .1, .1], 'i'], [1, CALM]]) as unknown as Fan
    case 'hit2': return track(t, [[0, CALM], [.32, [.6, 1.1, -.1, .24, .05], 'o'], [STRIKE, [.5, .2, .02, .02, .1], 'i'], [.65, [.8, .5, -.1, .2, .1]], [1, CALM]]) as unknown as Fan
    // All nine come over its back like spears.
    case 'hit3': return track(t, [[0, CALM], [.3, [1.35, 1.15, -.14, -.05, .03], 'o'], [.38, [1.4, 1.2, -.15, -.07, .02]], [STRIKE, [.78, 2.15, .12, .1, 0], 'i'], [.56, [.74, 2.2, .13, .11, .01]], [.8, [1.1, 1.3, -.05, .2, .1]], [1, CALM]]) as unknown as Fan
    case 'cast': return track(t, [[0, CALM], [.3, [1.6, 1.12, -.12, .08, .05], 'o'], [.42, [1.68, 1.2, -.13, .04, .04]], [STRIKE + .05, [1.1, 1.62, .02, .2, .02], 'i'], [.7, [1.15, 1.5, .0, .22, .06]], [1, CALM]]) as unknown as Fan
    case 'shout': return track(t, [[0, CALM], [.28, [1.5, 1.15, -.1, .05, .12], 'o'], [.8, [1.5, 1.15, -.1, .05, .12]], [1, CALM]]) as unknown as Fan
    case 'hurt': { const k = Math.exp(-t * 4) * clamp(t * 14); return [1.0 + .5 * k, .74 + .35 * k, -.1, .17 - .2 * k, .1 + .06 * k] }
    case 'rise': return track(t, [[0, [.5, -.1, .02, .02, .02]], [.35, [.4, .1, .05, .1, .05]], [.72, [1.6, 1.15, -.1, .06, .04], 'o'], [1, CALM]]) as unknown as Fan
    case 'die': case 'die2': return track(t, [[0, CALM], [.25, [1.4, 1.0, -.1, .0, .1], 'o'], [.7, [1.3, -.5, .0, .02, .02], 'i'], [1, [1.35, -.6, .0, .0, 0]]]) as unknown as Fan
    default: return CALM
  }
}
/** When each of the tails does what all of them do: the middle one first. */
const late = (clip: ClipName, t: number, u: number) => clip === 'hit3' || clip === 'cast' || clip === 'rise' ? clamp(t - Math.abs(u) * (clip === 'rise' ? .16 : .05) * (1 - rise(t, .8, 1))) : t
type Foot = readonly [spot: Vec, tilt: number]
const PAWS = [[BUILD.front!, B.FRONT, -1], [BUILD.hind!, B.HIND, 1]] as const
/** Where its four feet stand just now, and how to put them somewhere else after its trunk has been moved. */
const feet = (pose: Body): Foot[] => PAWS.flatMap(([leg, own, knee]) => own.map((bones): Foot => { const q = pose.turned(bones[2]), way = spun(q, [1, 0, 0]); return [plus(pose.spot(bones[2], [0, 0, 0]), spun(q, [leg.c * (knee > 0 ? .42 : .12), -leg.c * (knee > 0 ? .9 : .98), 0])), Math.asin(clamp((way[1] + 1) / 2) * 2 - 1)] }))
const stands = (pose: Body, spots: readonly Foot[]) => PAWS.forEach(([leg, own, knee], pair) => own.forEach((bones, side) => { const [foot, tilt] = spots[pair * 2 + side], heel = plus(foot, spun(turn(0, tilt), [-leg.c * (knee > 0 ? .42 : .12), leg.c * (knee > 0 ? .9 : .98), 0])), z = side ? -1 : 1; pose.put(bones[2], pose.limb(bones[0], bones[1], pose.spot(knee > 0 ? 0 : 1, [leg.at[0], leg.at[1], leg.at[2] * z]), heel, [knee, .1, .14 * z], leg.a, leg.b), turn(0, tilt)) }))
const RIDERS = [...B.NECK, B.HEAD, B.JAW], TRUNK_ = [0, 1, ...RIDERS, B.SEAT]
/** It sits down on its haunches, by any share of the way, with the forefeet side by side. */
const sits = (pose: Body, k: number) => {
  const stood = feet(pose), by = turn(0, .74 * k), about = pose.spot(0, [0, 0, 0]); for (const b of TRUNK_) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, plus(about, spun(by, [p[0] - about[0], p[1] - about[1], p[2] - about[2]])), times(by, pose.turned(b))) }
  shifts(pose, TRUNK_, [.02 * k, -.5 * k, 0]); bends(pose, RIDERS, turn(0, -.4 * k)); bends(pose, RIDERS.slice(1), turn(0, -.2 * k)); bends(pose, [B.HEAD, B.JAW], turn(0, -.1 * k))
  stands(pose, stood.map(([p, a], i): Foot => [mix(p, i < 2 ? [.6, 0, i ? -.09 : .09] : [.14, 0, i > 2 ? -.24 : .24], k), a * (1 - k)]))
}
const trunk = also(bare, {
  // It paws the ground once, as one knocks at a door.
  idle: (pose, t) => { const k = swell(t, .58, .66, .72, .8), knock = Math.sin(clamp((t - .64) / .1) * TAU) * .5; if (k > 0) stands(pose, feet(pose).map((f, i): Foot => i ? f : [plus(f[0], [.13 * k, (.17 + .05 * knock) * k, 0]), -.5 * k])) },
  channel: (pose, t) => { sits(pose, 1); shifts(pose, TRUNK_, [0, wave(t) * .012, 0]); stands(pose, feet(pose)); bends(pose, [B.HEAD, B.JAW], turn(0, .16 + wave(t, .2) * .04)) },
})
const wind = new Loom(trunk), tails = wind.mover(TAILS * K, false, (pose, first, t, clip) => {
  const body = pose.turned(0), dead = clip.startsWith('die')
  for (let i = 0; i < TAILS; i++) {
    const u = i / 4 - 1, [spread, lift, root, tip, stir] = fanned(clip, late(clip, t, u)), a = u * spread, c = Math.cos(a), s = Math.sin(a), up = lift - Math.abs(u) * .1 + (i % 2 ? .07 : -.03) * (clip === 'run' ? 2 : 1), way = facing([-Math.cos(up) * c, Math.sin(up) * c, s], [Math.sin(up), Math.cos(up), 0]), down = dead ? rise(t, .3 + Math.abs(u) * .1, .75) : 0, often = clip === 'idle' || clip === 'channel' ? 1 : clip === 'cheer' ? 2 : 1
    limber(pose, row(first + i * K, K), PART * (1 - Math.abs(u) * .1), [pose.spot(0, [-.2 - .03 * (1 - Math.abs(u)), .07 - Math.abs(u) * .05, u * .075]), down ? between(times(body, way), facing([-Math.cos(u * 1.35), .02, Math.sin(u * 1.35)], UP), down) : times(body, way)], k => turn(-u * .07 * (k ? 1 : 0) + wave(t * often, k * -.13 + i * .23) * stir * (.35 + k * .16), lerp(root, tip, k / (K - 1)) + wave(t * often, k * -.15 + i * .31 + .2) * stir * .8), k => dead || clip === 'stun' || clip === 'rise' ? .05 + .07 * Math.sin((k + 1) / K * PI) : .03)
  }
}), ears = wind.mover(2, false, (pose, first, t, clip) => { for (const k of [0, 1]) { const z = k ? -1 : 1, flick = clip === 'idle' ? swell(t, .3 + k * .3, .33 + k * .3, .36 + k * .3, .42 + k * .3) : 0, back = clip === 'guard' || clip.startsWith('hit') || clip === 'hurt' || clip === 'run' ? .5 : clip === 'stun' || clip.startsWith('die') ? .75 : clip === 'shout' || clip === 'cast' ? .3 : 0; pose.put(first + k, pose.spot(B.HEAD, [EAR[0], EAR[1], EAR[2] * z]), times(pose.turned(B.HEAD), turn(z * (.3 + flick * .7 - back * .4), .14 + back * .9 - flick * .2, z * (.36 + back * .35 + flick * .3)))) } })
const swung = (pose: Body, t: number, clip: ClipName, k: number): [number, number] => { const much = clip === 'walk' ? .22 : clip === 'run' ? .5 : clip.startsWith('hit') ? .5 * swell(t, .3, STRIKE, .5, 1) : .07; return [wave(t * (clip === 'walk' ? 2 : 1), k * .21) * much, wave(t, k * .17 + .3) * much * .7] }
/** The bell, then two streamers of paper in two parts each. */
const hung = wind.mover(5, false, (pose, first, t, clip) => {
  const q = pose.turned(B.NECK[0]), ahead = spun(q, [1, 0, 0]), yaw = Math.atan2(ahead[2], ahead[0]), lie = clip === 'die' ? rise(t, .3, .7) : 0
  const [a, b] = swung(pose, t, clip, 0); pose.put(first, pose.spot(B.NECK[0], COLLAR(0)), times(turn(yaw), turn(0, a, b + lie * 1.3))); for (const k of [0, 1]) { const z = k ? -1 : 1, [c, d] = swung(pose, t, clip, 1 + k); pose.put(first + 1 + k * 2, pose.spot(B.NECK[0], COLLAR(z * .9)), times(turn(yaw), turn(-z * .5, c, d + z * .14 + lie * 1.2))); pose.hang(first + 2 + k * 2, first + 1 + k * 2, [0, -.15, 0], turn(0, c * .9, d * .8)) }
})
/** Nine lights. They hang over the tips of its tails, circle around it while it gathers power, and fly where it looks. */
const lights = wind.mover(TAILS, false, (pose, first, t, clip) => {
  const head = pose.spot(B.HEAD, [.1, 0, 0]), look = spun(pose.turned(B.HEAD), [1, 0, 0]), yaw = Math.atan2(look[2], look[0]), fly = turn(yaw), ringed = clip === 'channel' ? 1 : clip === 'cast' ? swell(t, .02, .26, .9, 1) : clip === 'rise' ? 1 - rise(t, .6, .95) : 0, shot = clip === 'cast' ? rise(t, .42, .62) : 0
  for (let i = 0; i < TAILS; i++) {
    const tip = pose.spot(tails + i * K + K - 1, [PART, 0, 0]), home: Vec = [tip[0] - .03, tip[1] + .13 + wave(t, i * .37) * .035, tip[2]], a = (i / TAILS + (clip === 'channel' ? t / 3 : clip === 'rise' ? t * .5 : 0)) * TAU, wide = clip === 'cast' ? lerp(1.0, .42, swell(t, .2, .4, .9, 1)) : 1.15
    const ring: Vec = clip === 'cast' ? plus(head, spun(fly, [.35 + shot * 2.6, .28 + Math.sin(a) * wide * .8 - shot * .5, Math.cos(a) * wide])) : [.2 + Math.cos(a) * wide * (clip === 'rise' ? 1 - .5 * rise(t, .3, .6) : 1), (clip === 'rise' ? .5 : 1.05) + Math.sin(a * 2) * .1, Math.sin(a) * wide * (clip === 'rise' ? 1 - .5 * rise(t, .3, .6) : 1)]
    const at = mix(home, ring, ringed), out = clip.startsWith('die') ? 1 - rise(t, .25 + i * .07, .4 + i * .07) : clip === 'stun' ? .45 + .3 * wave(t * 3, i * .4) : 1; pose.put(first + i, at, times(turn(yaw + i), turn(0, clip === 'cast' ? -.9 * shot : 0, wave(t * 2, i * .3) * .12))); pose.s[first + i] = Math.max(.01, out * (.82 + .14 * wave(t * 3, i * .29) + .5 * swell(t, .3, .42, .55, .66) * (clip === 'cast' ? 1 : 0) + (clip === 'channel' ? .25 : 0)) * (1 - shot * .75 * (clip === 'cast' ? rise(t, .56, .66) : 0)))
  }
})
const UP: Vec = [0, 1, 0], EAR: Vec = [-.03, .122, .098], COLLAR = (a: number): Vec => [.06 - Math.cos(a) * .045, -Math.cos(a) * .19, Math.sin(a) * .16]
const rig = wind.rig()

// ---- its coat ----------------------------------------------------------------------------------------------------------------------------
const TRUNK: Lump[] = [{ at: [-.08, .0, 0], r: [.19, .165, .145] }, two({ at: [-.02, -.07, .1], r: [.17, .21, .085] }), { at: [.0, .02, 0], r: .14, to: [.42, .0, 0], end: .145 }, { at: [.52, -.03, 0], r: [.27, .2, .165] }, { at: [.74, .0, 0], r: [.14, .19, .14] }, two({ at: [.64, -.05, .11], r: [.13, .2, .075] }), { at: [.58, .13, 0], r: [.17, .07, .075] }]
const WRAP = { from: [-.24, .0, 0] as Vec, to: [.83, .02, 0] as Vec, rings: 14, round: 13, caps: [.15, .15] as [number, number], soft: .06 }
/** A brush stroke that lies on its coat. */
const daub = (f: Smith, lumps: Lump[], path: Vec[], wide: number, look = mark, lift = .03) => f.middle(() => { const line = laid(lumps, .06, path, lift), n = line.length - 1; f.bent(look, line, line.map((_, k) => wide * (.25 + .75 * Math.sin(Math.min(1, (k + .6) / (n * .72)) * PI / 2) * (k === n ? .1 : 1))), { round: 4, flat: .3 }) })
/** A hook of red that winds from the outside of a circle inwards. */
const swirl = (f: Smith, x: number, y: number, from: number, to: number, wide: number) => { const n = f.far ? 4 : 6; daub(f, TRUNK, Array.from({ length: n + 1 }, (_, k): Vec => { const u = k / n, a = 2.5 + u * 4.4, q = lerp(from, to, u ** .8) * (1 + .5 * (1 - rise(u, 0, .25))); return [x + Math.cos(a) * q, y + Math.sin(a) * q, .3] }), wide, mark, .042) }
const socks = (low: number, high: number): Stroke => p => p[1] < high ? [red, rise(-p[1], -high, -low) * .92] : undefined
/** One tail: thin at its root, full in the middle, red at its end. */
function brush(f: Smith, i: number) {
  const L = PART * (1 - Math.abs(i / 4 - 1) * .1), long = L * K, n = f.far > 1 ? 4 : f.far ? 6 : 7, r = (u: number) => .035 + .1 * rise(u, .02, .5) * (1 - rise(u, .7, 1.04) * .98), jag = (p: Vec) => .7 + .06 * Math.sin(Math.atan2(p[2], p[1]) * 4 + i), dye: Stroke = p => p[0] / long > jag(p) ? [red, .92] : p[0] / long > jag(p) - .08 ? [0x9c7f72, .7] : undefined
  brushed(f, dye, () => {
    const m = f.far ? 5 : 6, points: Vec[] = [], normals: Vec[] = [], tris: number[] = []; for (let k = 0; k <= n; k++) for (let j = 0; j < m; j++) { const u = k / n, a = j / m * TAU, c = Math.cos(a), b = Math.sin(a); points.push([u * long * 1.02 - .02, c * r(u) * .8, b * r(u) * 1.12]); normals.push([rise(u, .8, 1) * .5, c, b]) }
    for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) { const a = k * m + j, b = k * m + (j + 1) % m; tris.push(a, b, a + m, b, b + m, a + m) } facets(f, coat, points, normals, tris)
    f.middle(() => { const rows = f.far ? 3 : 4, m = f.far ? 4 : 5; for (let j = 0; j < rows; j++) for (let k = 0; k < m; k++) { const u = .26 + j * .76 / rows, a = (k + (j % 2) * .5) / m * TAU, c = Math.cos(a), s = Math.sin(a), q = r(u), x = u * long, to = Math.min(1.06, u + .26 + (f.far ? .04 : 0)), e = r(to) + .035; lock(f, snow(i * 5 + j * 3 + k), [x, c * q * .74, s * q * 1.05], [x + (to - u) * long * .5, c * (q * .8 + .022), s * (q * 1.12 + .022)], [to * long, c * e * .8, s * e * 1.05], [j < rows - 1 ? .05 : .22, c, s], f.far ? .064 : .054, j === rows - 1, .34, .66) } })
  })
  fang(f, mark, [long * .97, 0, 0], [long * 1.09, .01, 0], .032, { sides: 5 })
}
/** A light: a cold flame with a pale heart. */
function light(f: Smith) {
  brushed(f, p => p[1] < .06 ? [0xc3cdc4, rise(-p[1], -.06, .035) * .95] : undefined, () => { f.turned(cold, [0, 0, 0], f.far ? [[.0, -.065], [.047, -.01], [.026, .08], [0, .19]] : [[.0, -.065], [.036, -.045], [.047, -.008], [.034, .055], [.016, .115], [0, .19]], { round: f.far > 1 ? 4 : 5 }); f.fine(() => { for (const [a, h] of [[.4, .1], [3.4, .08]] as const) fang(f, cold, [Math.cos(a) * .03, -.01, Math.sin(a) * .03], [Math.cos(a) * .058, h, Math.sin(a) * .058], .017, { sides: 4, by: [Math.cos(a) * .066, .03, Math.sin(a) * .066] }) }) })
}

const fox: Model = { name: 'foxspirit', rig, build: f => {
  const t = new Tamer(f, BUILD, B)
  strung(f, [0, 1], BUILD.long, () => {
    mould(f, coat, TRUNK, { ...WRAP, stroke: (p, n) => n[1] < -.5 ? [0x9a8d80, .6] : undefined })
    shaggy(f, snow, skinOf(TRUNK, WRAP), { from: .06, to: .97, rows: 7, many: 13, long: .165, wide: .042, way: p => [-1, p[1] > .05 ? -.25 : -.6, 0], off: .2, high: .34, seed: 4, shade: .66 })
    // Swirls like flames on its shoulders and haunches, and a stripe of darker hair along its back.
    f.both(() => { for (const [x, y, a, b, q] of [[-.02, .0, .115, .045, .024], [-.02, .0, .07, .01, .018], [.655, .015, .1, .04, .022], [.655, .015, .06, .008, .016]] as const) swirl(f, x, y, a, b, q) })
    f.middle(() => { for (let k = 0; k < 11; k++) { const x = -.2 + k * .082, [root] = laid(TRUNK, .06, [[x, .4, 0]], -.01); lock(f, k % 3 ? mark : wine, root, [x - .07, root[1] + .05, .012 * (k % 2 ? 1 : -1)], [x - .17, root[1] + .035, .02 * (k % 2 ? 1 : -1)], UP, .034, true, .6, .7) } })
    // Seals which priests have stuck on it. They did not hold.
    f.both(side => { for (const [x, y, a] of side > 0 ? [[.3, .06, .2], [.15, -.03, -.25]] as const : [[.33, .02, -.15]] as const) { const [at] = laid(TRUNK, .06, [[x, y, .3]], .045); f.at(at, [0, 0, 0], () => f.at([0, 0, 0], [0, a, .16], () => { const rows = [0, 1, 2, 3].map(j => [-.035, .035].map((q): Vec => [q, -j * .055, .012 * Math.sin(j * 1.3) + (j === 3 ? .03 : 0)])); f.keep(() => f.sheet(paper, rows, .003)); f.fine(() => { for (const [p, q] of [[[0, -.02], [0, -.135]], [[-.022, -.055], [.022, -.05]]] as const) f.bent(mark, [[p[0], p[1], .015], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, .02], [q[0], q[1], .018]], .006, { round: 3, flat: .4 }) }) })) } })
  })
  // The neck in its thick collar of hair, and the rope around it.
  strung(f, B.NECK, BUILD.neck.long, () => {
    const R = (x: number) => .15 - .055 * rise(x, .0, .36), n = f.far > 1 ? 3 : f.far ? 4 : 6; f.loft(coat, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = -.1 + .5 * k / n; return [x, 0, R(x) * 1.1, R(x)] as const }), { round: f.far ? 6 : 8 })
    f.middle(() => { const rows = f.far ? 2 : 4, m = f.far ? 7 : 12; for (let j = 0; j < rows; j++) for (let k = 0; k < m; k++) { const a = (k + (j % 2) * .5) / m * TAU, c = Math.cos(a), s = Math.sin(a), x = .36 - j * .3 / rows, q = R(x), under = c < -.2 ? 1.5 : 1, l = (.13 + j * .018) * under; lock(f, snow(j * 5 + k), [x, c * q * 1.02, s * q * .94], [x - l * .5, c * (q * 1.1 + .035), s * (q + .035)], [x - l, c * (q * 1.1 + .05 * under), s * (q + .045)], [.2, c, s], f.far ? .06 : .042, c < .1, .4, .64) } })
  })
  f.on(B.NECK[0]); f.keep(() => { const n = f.far > 1 ? 7 : f.far ? 10 : 12; for (const s of f.far ? [0] : [0, 1]) f.bent(s ? cream : cord, Array.from({ length: n + 1 }, (_, k): Vec => { const a = k / n * TAU, [x, y, z] = COLLAR(a), q = f.far ? 0 : Math.PI * (k + s), d = .013 * Math.cos(q); return [x + (f.far ? 0 : .012 * Math.cos(q)), y * (1 + d), z * (1 + d * 2)] }), f.far ? .034 : .026, { round: 4 }) })
  f.on(hung); f.keep(() => f.turned(brass, [0, -.135, 0], [[.0, 0], [.045, .008], [.063, .04], [.06, .075], [.038, .1], [.012, .108], [.0, .11]], { round: f.far ? 7 : 11, crease: .7 })); f.middle(() => { f.block(ink, [0, -.128, 0], [.09, .012, .014], { edge: 0 }); f.hoop(cord, [0, -.02, 0], .018, .007, { round: 6, turn: [0, PI / 2, 0] }) })
  // Zigzag paper beside the bell.
  for (const k of [0, 1]) for (const p of [0, 1]) { f.on(hung + 1 + k * 2 + p); f.keep(() => { for (let j = 0; j < 2; j++) { const x = (j + p) % 2 ? .018 : -.018; f.sheet(paper, [[[x - .03, -.004 - j * .075, 0], [x + .034, .005 - j * .075, 0]], [[x - .034, -.085 - j * .075, .01], [x + .03, -.076 - j * .075, .01]]], .004) } }); if (!p) f.middle(() => f.ball(cord, [0, -.005, 0], [.024, .028, .024], { round: 6 })) }
  head(f)
  legs(f, t)
  for (let i = 0; i < TAILS; i++) { const u = Math.abs(i / 4 - 1); strung(f, row(tails + i * K, K), PART * (1 - u * .1), () => brush(f, i)); f.on(lights + i); light(f) }
  f.on(lights + 4).mark('ghost', [0, .06, 0]); f.on(lights + 1).mark('ghost', [0, .06, 0]); f.on(lights + 7).mark('ghost', [0, .06, 0])
} }
function legs(f: Smith, t: Tamer) {
  const q = BUILD.front!, h = BUILD.hind!, paw = (at: Vec, r: number) => { const fur = w.matt(0x6d443b); f.ball(fur, at, [r * 1.15, r * .72, r], { round: f.far ? 5 : 7 }); if (f.far < 2) for (const z of f.far ? [-.5, .5] : [-.72, -.24, .24, .72]) { const p: Vec = [at[0] + r * (.95 - Math.abs(z) * .3), at[1] - r * .16, at[2] + z * r]; fang(f, fur, [p[0] - r * .6, p[1] + r * .1, p[2]], [p[0] + r * .42, p[1] - r * .1, p[2]], r * .36, { sides: 6 }); fang(f, ink, [p[0] + r * .3, p[1], p[2]], [p[0] + r * .85, p[1] - r * .32, p[2] + z * r * .1], r * .14, { sides: 3, by: [p[0] + r * .65, p[1] + r * .12, p[2]] }) } }
  t.pair([B.FRONT[0][0], B.FRONT[1][0]], () => { const l: Lump[] = [{ at: [0, .02, 0], r: .088, to: [.012, -q.a * .75, 0], end: .05 }, { at: [.0, -q.a, 0], r: .046 }]; mould(f, coat, l, { from: [0, .03, 0], to: [0, -q.a, 0], rings: 6, round: 8, soft: .03 }); f.fine(() => shaggy(f, snow, skinOf(l, { from: [0, .03, 0], to: [0, -q.a, 0] }), { from: .2, to: .9, rows: 3, many: 6, long: .11, wide: .032, off: .16, high: .32, seed: 6, shade: .7 })) })
  t.pair([B.FRONT[0][1], B.FRONT[1][1]], () => { const l: Lump[] = [{ at: [0, .0, 0], r: .05, to: [0, -q.b, 0], end: .034 }, { at: [-.02, -.05, 0], r: [.03, .08, .03] }]; mould(f, coat, l, { from: [0, .02, 0], to: [0, -q.b, 0], rings: 6, round: 8, soft: .02, stroke: socks(-.24, -.08) }); f.fine(() => { for (let k = 0; k < 4; k++) lock(f, snow(k), [-.035, -.02 - k * .05, .0], [-.07, -.06 - k * .05, .006], [-.08, -.12 - k * .05, 0], [-1, 0, 0], .022, true, .4, .7) }); f.middle(() => f.turned(brass, [0, -q.b + .035, 0], [[.043, 0], [.05, .008], [.05, .024], [.043, .032]], { round: 9 })) })
  t.pair([B.FRONT[0][2], B.FRONT[1][2]], () => { f.rod(w.matt(0x6d443b), [0, -.07, 0], .034, .035, .08, { round: f.far ? 5 : 8, open: true }); paw([.03, -.087, 0], .055) })
  t.pair([B.HIND[0][0], B.HIND[1][0]], () => { const l: Lump[] = [{ at: [-.02, -.04, 0], r: [.13, .16, .085] }, { at: [.0, -.1, 0], r: .1, to: [.01, -h.a, 0], end: .052 }]; mould(f, coat, l, { from: [-.01, .05, 0], to: [.01, -h.a, 0], rings: 6, round: 8, soft: .04 }); f.middle(() => shaggy(f, snow, skinOf(l, { from: [-.01, .05, 0], to: [.01, -h.a, 0] }), { from: .3, to: .92, rows: 3, many: 8, long: .14, wide: .035, way: [-.4, -1, 0], off: .17, high: .32, seed: 8, shade: .7 })) })
  t.pair([B.HIND[0][1], B.HIND[1][1]], () => { const l: Lump[] = [{ at: [0, .0, 0], r: .056, to: [0, -h.b, 0], end: .032 }, { at: [-.025, -.09, 0], r: [.035, .1, .035] }]; mould(f, coat, l, { from: [0, .02, 0], to: [0, -h.b, 0], rings: 6, round: 8, soft: .025, stroke: socks(-.38, -.2) }); f.fine(() => { for (let k = 0; k < 3; k++) lock(f, snow(k + 2), [-.045, -.04 - k * .06, 0], [-.08, -.09 - k * .06, .006], [-.085, -.16 - k * .06, 0], [-1, 0, 0], .024, true, .4, .7) }) })
  t.pair([B.HIND[0][2], B.HIND[1][2]], () => { f.bent(w.matt(0x6d443b), [[0, .015, 0], [.012, -.07, 0], [.05, -.15, 0], [.075, -.17, 0]], [.036, .029, .031, .03], { round: f.far ? 5 : 8 }); paw([.105, -.176, 0], .055) })
  f.on(B.FRONT[0][2]).mark('tip', [.13, -.1, 0]).on(B.FRONT[0][1]).mark('base', [0, 0, 0]).on(B.FRONT[1][2]).mark('tip2', [.13, -.1, 0]).on(B.FRONT[1][1]).mark('base2', [0, 0, 0])
}
const BIG = 1.16
function head(f: Smith) {
  const from = f.p.length; f.on(B.HEAD); const skull: Lump[] = [{ at: [.0, .04, 0], r: [.135, .115, .12] }, { at: [.06, .005, 0], r: .082, to: [.27, -.03, 0], end: .034 }, two({ at: [.02, -.02, .08], r: [.09, .06, .05] }), two({ at: [.085, .082, .055], r: [.055, .017, .03], turn: [-.2, -.2, 0] }), { at: [.15, .03, 0], r: [.1, .025, .028] }], wrap = { from: [-.06, .035, 0] as Vec, to: [.25, -.018, 0] as Vec, rings: 14, round: 14, caps: [.2, .12] as [number, number], soft: .035 }
  mould(f, coat, skull, { ...wrap, stroke: (p, n) => n[1] < -.4 && p[0] > .0 ? [0xd8d2c6, .8] : p[0] > .1 && n[1] > .5 ? [0xa89080, rise(p[0], .1, .26) * .6] : undefined })
  f.ball(ink, [.293, -.017, 0], [.026, .021, .026], { round: 7 })
  const stroke = (path: Vec[], wide: number, look = mark) => { const line = laid(skull, .035, path, .004), n = line.length - 1; f.bent(look, line, line.map((_, k) => wide * (k === 0 ? .4 : k === n ? .15 : 1)), { round: 4, flat: .35 }) }
  f.both(() => {
    eye(f, [.108, .046, .082], .032, { white: gold, iris: w.lamp(0xa87838), slit: 3, lid: wine, top: .47, low: .26, mean: .52, to: [.42, 0] })
    // Red strokes from the corners of its eyes, on its cheeks and between its brows.
    f.middle(() => { stroke([[.17, .035, .08], [.12, .07, .1], [.07, .09, .12], [.0, .12, .13], [-.05, .15, .13]], .013); f.fine(() => { for (const k of [0, 1]) stroke([[.13 - k * .03, -.025 - k * .03, .12], [.07 - k * .03, -.02 - k * .035, .14], [-.0 - k * .02, .0 - k * .035, .15], [-.05, .02 - k * .04, .15]], .009) }) })
    // The hair of its cheeks.
    f.middle(() => { for (let k = 0; k < (f.far ? 3 : 6); k++) { const a = -1.15 + k * (f.far ? .72 : .36), y = Math.sin(a) * .1 + .02; lock(f, k % 3 === 2 ? white[2] : snow(k), [.02, y * .8, .1 + Math.cos(a) * .012], [-.06, y * 1.15, .13 + Math.cos(a) * .035], [-.16 - (k % 2) * .03, y * 1.7 - .01, .14 + Math.cos(a) * .04], [.1, Math.sin(a) * .5, 1], f.far ? .055 : .037, true, .36, .74) } })
    f.fine(() => { for (let k = 0; k < 3; k++) f.bent(bone, [[.24, -.04 - k * .008, .035], [.24, -.04 - k * .022, .11], [.2, -.05 - k * .035, .19]], [.0028, .002, .001], { round: 3 }); fang(f, bone, [.262, -.05, .02], [.27, -.108, .021], .0095, { sides: 5, by: [.278, -.08, .022] }); for (let k = 0; k < 3; k++) fang(f, bone, [.21 - k * .034, -.055, .034 + k * .006], [.21 - k * .034, -.077, .034 + k * .006], .0075, { sides: 4 }); fang(f, wine, [.305, -.012, .012], [.322, -.012, .014], .007, { sides: 4 }) })
  })
  f.middle(() => { stroke([[.17, .2, 0], [.14, .2, 0], [.1, .2, 0], [.04, .2, 0]], .0095); for (const z of [1, -1]) stroke([[.142, .2, .017 * z], [.115, .2, .03 * z], [.08, .2, .034 * z], [.045, .2, .022 * z]], .007) })
  for (let k = 0; k < (f.far > 1 ? 0 : f.far ? 3 : 7); k++) { const s = (k / (f.far ? 2 : 6) - .5) * 2; lock(f, snow(k), [-.03, .14 - Math.abs(s) * .03, s * .06], [-.1, .15 - Math.abs(s) * .04, s * .09], [-.2, .09 - Math.abs(s) * .05, s * .11], [-.2, 1, s * .6], f.far ? .055 : .034, true, .4, .74) }
  f.on(B.JAW); const jaw: Lump[] = [{ at: [.03, -.055, 0], r: [.07, .035, .055], }, { at: [.05, -.065, 0], r: .036, to: [.23, -.066, 0], end: .02 }]; mould(f, coat, jaw, { from: [.0, -.06, 0], to: [.22, -.066, 0], rings: 7, round: 9, soft: .02, stroke: (_, n) => n[1] > .5 ? [0x5b2f2c, .9] : undefined })
  f.middle(() => { f.ball(skin, [.13, -.042, 0], [.09, .008, .022], { round: 6 }); f.fine(() => { f.both(() => { fang(f, bone, [.232, -.056, .014], [.238, -.02, .016], .008, { sides: 5 }); for (let k = 0; k < 3; k++) fang(f, bone, [.18 - k * .035, -.052, .024 + k * .004], [.18 - k * .035, -.034, .025 + k * .004], .0065, { sides: 4 }) }); for (const z of [-.02, .02]) lock(f, white[1], [.04, -.09, z], [.0, -.13, z * 1.4], [-.07, -.15, z * 1.6], [0, -1, 0], .03, true, .4, .8) }) })
  for (let v = from; v < f.p.length; v++) f.p[v] *= BIG
  // Ears that hear a priest behind three hills.
  for (const k of [0, 1]) { const z = k ? -1 : 1, H = .31; f.on(ears + k); const rows = (deep: number, slim: number, x: number) => Array.from({ length: f.far > 1 ? 3 : 5 }, (_, j) => { const v = j / (f.far > 1 ? 2 : 4), half = .078 * slim * (1 - v) ** .72 * (1 + .25 * Math.sin(v * PI)); return Array.from({ length: f.far ? 3 : 5 }, (_, i): Vec => { const a = i / (f.far ? 2 : 4) * 2 - 1; return [x - (1 - a * a) * deep * (1 - v * .8) + v * -.03, v * H * (.94 + slim * .06) + .005, (a * half + v * .02) * z] }) })
    const shell = rows(.075, 1, .02); brushed(f, (p, n) => p[1] > H * .66 ? [red, rise(p[1], H * .62, H * .8) * .9] : (n[0] > .3 ? [0x74524a, .8] : undefined), () => f.sheet(coat, z > 0 ? shell : shell.map(r => [...r].reverse()), .016))
    f.middle(() => { for (let j = 0; j < 4; j++) { const q = (j - 1.5) * .032; lock(f, white[(j + 1) % 4], [.012, .01, q * z], [.03, .08, q * 1.1 * z], [.012, .17 - Math.abs(q) * .8, q * .7 * z], [1, .2, 0], .02, true, .3, .8) } }) }
  f.on(B.HEAD).mark('mouth', [.3, -.06, 0]).mark('muzzle', [.42, -.05, 0]).mark('glow', [.16, .06, 0]).mark('top', [-.02, .46, 0])
}
export const VIXEN: Kin = { foxspirit: fox }
