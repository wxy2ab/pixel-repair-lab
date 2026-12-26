// The phoenix. Nobody has ever found one of its feathers, because they burn up before they reach the ground.
import type { Model } from '../../scene/cast'
import { creature, type Creature } from '../creatures'
import type { Kin } from '../kin'
import { type Body, type ClipName, plus, spun, STRIKE, times, track, turn, wave } from '../moves'
import { Tamer } from '../pelt'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { ink, PI } from './bossBody'
import { brushed, eye, facets, fang, horned, leaflet, type Lump, mould, rise, shaggy, skinOf, type Stroke, two } from './bossFlesh'
import { also, bends, between, facing, limber, row, strung, swell } from './bossKit'
import { Loom } from './loom'

type Paint = import('../stuff').Paint
const UP: Vec = [0, 1, 0], TAU = PI * 2, lerp = (a: number, b: number, t: number) => a + (b - a) * t, mix = (a: Vec, b: Vec, u: number): Vec => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]
const rust = w.feather(0x70483b, 0x88594a), ochre = w.feather(0x94693f, 0xa97e4c), pale = w.feather(0xb39a63, 0xc6ad78), hot = w.lamp(0x96562a, 0xb4783a), light = w.lamp(0xc58f48), shaft = w.bone(0xa88a5c, 0xc9b186), beak = w.bone(0x6e5636, 0xb08f55), scaly = w.scale(0x8a6c42, 0xa3854f), dark = w.feather(0x4c312b, 0x5f3e35)

// ---- how it flies ------------------------------------------------------------------------------------------------------------
const BUILD: Creature = { high: .66, long: .24, neck: { at: [.13, .08, 0], parts: 4, long: .104, up: 1.16 }, hind: { at: [-.03, -.1, .075], foot: [-.1, .1], a: .13, b: .14, c: .08 }, wing: { at: [.02, .11, .07], parts: [.31, .39, .23], beat: .62, often: 1 }, flies: true, blows: ['dive', 'peck', 'breath'], cast: 'howl' }
const { rig: bare, bones: B } = creature(BUILD), J = 6, PLUMES = 7, CREST = 5, C = 3
/** Of every plume of its tail: how far to the side (−1 to 1), and how long. */
const TRAIN = Array.from({ length: PLUMES }, (_, i) => { const u = i / (PLUMES - 1) * 2 - 1; return { u, long: (1.4 - .48 * Math.abs(u) + (i % 2 ? -.12 : 0)) / J } })
/** How wide the tail is fanned, how high it is carried, how much it curls, and how it streams. */
const fanned = (clip: ClipName, t: number): readonly [fan: number, lift: number, curl: number, stream: number] => {
  if (clip === 'channel') return [1.42 + wave(t) * .06, 1.66 + wave(t, .2) * .05, -.07, .05]
  if (clip === 'cast') return track(t, [[0, [.34, -.22, .02, .1]], [.3, [1.3, 1.3, -.06, .05], 'o'], [.42, [1.4, 1.5, -.06, .04]], [STRIKE + .05, [.9, -.1, .1, .1], 'i'], [.78, [.7, -.2, .05, .1]], [1, [.34, -.22, .02, .1]]]) as unknown as readonly [number, number, number, number]
  if (clip === 'shout' || clip === 'cheer') { const k = clip === 'cheer' ? 1 : swell(t, .05, .32, .82, 1); return [.34 + .9 * k, -.22 + 1.2 * k, .02 - .06 * k, .08] }
  if (clip === 'rise') { const k = rise(t, .42, .62) * (1 - rise(t, .78, 1)), u = 1 - rise(t, .3, .55); return [.34 + 1.0 * k + .3 * u, -.22 + 1.1 * k + .1 * u, .02 - .06 * k, .08] }
  if (clip === 'run') return [.16, .02, .01, .1]; if (clip === 'walk') return [.26, -.1, .015, .11]; if (clip === 'stun') return [.4, -.75, -.02, .06]
  if (clip.startsWith('hit')) { const k = swell(t, .02, .3, .38, .5); return [.34 + .5 * k, -.22 + .5 * k, .02, .12] }
  if (clip === 'hurt') return [.8 * Math.exp(-t * 3) + .3, -.1, .02, .14]; if (clip.startsWith('die')) { const k = rise(t, 0, .5); return [.34 + .5 * k, -.22 - .3 * k, .02, .06] }
  return [.34, -.22, .02, .1]
}
const wind = new Loom(bare), train = wind.mover(PLUMES * J, false, (pose, first, t, clip) => {
  const [fan, lift, curl, stream] = fanned(clip, t), dead = clip.startsWith('die'), round = pose.turned(0), flat = dead ? rise(t, .28, .66) : 0
  TRAIN.forEach(({ u, long }, i) => limber(pose, row(first + i * J, J), long, [pose.spot(0, [-.17, .035 - Math.abs(u) * .025, u * .05]), flat ? between(times(round, turn(PI - u * fan, lift)), facing([-Math.cos(u * .95), .02, Math.sin(u * .95)], UP), flat) : times(round, turn(PI - u * fan, lift * (1 - Math.abs(u) * .24) + (1 - Math.abs(u)) * .12))], k => turn(wave(t, k * -.14 + i * .11) * stream * (k ? 1 : .3) - u * .03, curl + wave(t, k * -.16 + i * .07 + .3) * stream * .9 * (k ? 1 : .3)), () => dead ? .02 : -9))
}), crest = wind.mover(CREST * C, false, (pose, first, t, clip) => {
  const up = clip === 'channel' || clip === 'cheer' ? 1 : clip === 'cast' || clip === 'shout' ? swell(t, .05, .3, .7, 1) : clip.startsWith('hit') ? swell(t, .02, .3, .5, .8) * .8 : clip === 'stun' || clip.startsWith('die') ? -.35 : 0, head = pose.turned(B.HEAD)
  for (let i = 0; i < CREST; i++) { const u = i / (CREST - 1) * 2 - 1; limber(pose, row(first + i * C, C), .1 - Math.abs(u) * .014, [pose.spot(B.HEAD, [-.012 - Math.abs(u) * .01, .07 - Math.abs(u) * .012, u * .024]), times(head, turn(PI - u * .5, .85 + up * .6 - Math.abs(u) * .1))], k => turn(wave(t, k * -.15 + i * .13) * .06, -.2 + up * .08 + wave(t * 2, k * -.18 + i * .1) * .09), () => -9) }
})
const pitched = (pose: Body, by: ReturnType<typeof turn>, lift: Vec = [0, 0, 0], all = Array.from({ length: pose.s.length }, (_, k) => k)) => { const about = pose.spot(0, [.1, 0, 0]); for (const b of all) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, plus(plus(about, lift), spun(by, [p[0] - about[0], p[1] - about[1], p[2] - about[2]])), times(by, pose.turned(b))) } }
/** Both wings, raised (radians) and folded towards the body (0 to 1) on top of what they already do. */
const sweeps = (pose: Body, raise: number, fold: number) => { for (const [k, W] of B.WING.entries()) { const s = k ? -1 : 1; bends(pose, W, turn(s * fold * 1.0, 0, -s * raise)); bends(pose, W.slice(1), turn(-s * fold * .5, 0, s * fold * 1.1)); bends(pose, W.slice(2), turn(s * fold * .9, 0, s * fold * .7)) } }
const heaves = (much: number) => (pose: Body, t: number) => { const up = Math.sin(t * TAU - 2.0) * .06 * much; pitched(pose, turn(0, Math.cos(t * TAU - 2.0) * .05 * much), [0, up, 0]); for (const [k, b] of [...B.NECK, B.HEAD, B.JAW].entries()) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, [p[0], p[1] - up * Math.min(1, (k + 1) / 5) * .8, p[2]], pose.turned(b)) } }
const woven = wind.rig(), rig = also(woven, {
  idle: heaves(1), walk: heaves(.8), guard: heaves(1.1), run: heaves(.5), cheer: heaves(.8),
  // It stands in the air like the sun: wings high, the tail a wheel behind it.
  channel: (pose, t) => { pitched(pose, turn(0, .5 + wave(t) * .04), [0, .1 + wave(t, .1) * .05, 0]); sweeps(pose, .42 + wave(t, .15) * .1, -.05); bends(pose, [B.HEAD, B.JAW], turn(0, -.3)) },
  // The wings gather all the light behind it, and throw it forward.
  cast: (pose, t) => { const a = swell(t, .03, .3, .4, STRIKE + .04), k = swell(t, .42, STRIKE + .04, .66, .95); pitched(pose, turn(0, .55 * a - .2 * k), [-.1 * a + .16 * k, .16 * a - .03 * k, 0]); sweeps(pose, .55 * a - .75 * k, .22 * k) },
  hit: (pose, t) => { const a = swell(t, .02, .28, .36, STRIKE), k = swell(t, .38, STRIKE, .6, .95); pitched(pose, turn(0, .35 * a + .3 * k), [0, .1 * a, 0]); sweeps(pose, .3 * a, .3 * k) },
  shout: (pose, t) => { const k = swell(t, .05, .3, .82, 1); pitched(pose, turn(0, .4 * k), [0, .1 * k, 0]); sweeps(pose, .5 * k + Math.sin(t * 40) * .03 * k, 0) },
  // Curled up in its own ashes, and then the fire opens.
  rise: (pose, t) => { const u = 1 - rise(t, .3, .52), k = swell(t, .4, .56, .74, 1); sweeps(pose, -.5 * u + .75 * k, .75 * u); pitched(pose, turn(0, -.25 * u + .55 * k), [0, .3 * k + Math.sin(t * 60) * .008 * u, 0]); for (const b of [B.HEAD, B.JAW]) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, [p[0] - .12 * u, p[1] - .05 * u, p[2] + .08 * u], times(pose.turned(b), turn(1.2 * u, -.3 * u))) } },
  stun: pose => sweeps(pose, -.35, .3),
} satisfies Partial<Record<ClipName, (pose: Body, t: number) => void>>)

// ---- its feathers -----------------------------------------------------------------------------------------------------------------
/** A feather with a burning tip. */
function quill(f: Smith, look: Paint, root: Vec, tip: Vec, wide: number, out: Vec, { glow, bend = .07, at = .6, share = .4 }: { glow?: Paint; bend?: number; at?: number; share?: number } = {}) {
  leaflet(f, look, root, tip, wide, out, { bend, at, shade: .6 }); if (!glow || f.far > 1) return
  const a = mix(root, tip, 1 - share), b = mix(root, tip, 1.05), l = Math.hypot(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]), up = (p: Vec, k: number): Vec => [p[0] + out[0] * k, p[1] + out[1] * k, p[2] + out[2] * k]; leaflet(f, glow, up(a, l * bend * .8 + .003), up(b, .003), wide * .68, out, { bend: bend * .6, at: .42, shade: .9 })
}
function wing(f: Smith, part: 0 | 1 | 2) {
  const [a, b, c] = BUILD.wing!.parts, many = (n: number) => f.far > 1 ? Math.ceil(n * .4) : f.far ? Math.ceil(n * .7) : n, big = f.far > 1 ? 2 : f.far ? 1.35 : 1
  if (part < 2) {
    const L = part ? b : a, n = many(part ? 8 : 6), deep = part ? .5 : .43
    for (let k = 0; k < n; k++) { const u = (k + .5) / n, z = u * L; quill(f, rust, [-.0, .0 - k * .001, z], [-deep - (part ? .05 : .06) * u, -.035, z + .02 + (part ? .07 * u : 0)], .05 * big, UP, { glow: hot, share: .3 }) }
    f.middle(() => { const m = many(part ? 8 : 6); for (let k = 0; k < m; k++) { const z = (k + .1) / m * L; quill(f, ochre, [.0, .018, z], [-deep * .62, .012, z + .02 + (part ? .04 * k / m : 0)], .045 * big, UP, { bend: .06 }) } })
    f.fine(() => { const m = part ? 8 : 7; for (let k = 0; k < m; k++) { const z = (k + .5) / m * L; quill(f, pale, [.018, .032, z], [-deep * .33, .032, z + .012], .032, UP, { bend: .08 }) } })
    f.bent(dark, [[.0, .006, -.03], [.012, .022, L * .5], [0, .008, L]], part ? [.036, .034, .028] : [.055, .046, .036], { round: f.far ? 5 : 7 })
    // Small ones wrap the front of the arm.
    f.fine(() => { const m = part ? 8 : 6, R = part ? .038 : .053, on = (a: number, z: number, k = 1): Vec => [.006 + Math.cos(a) * R * k, .016 + Math.sin(a) * R * k, z]; for (let j = 0; j < 2; j++) for (let k = 0; k < m; k++) { const z = (k + j * .5) / m * L, a = j * .85 - .75; leaflet(f, (k + j) % 3 ? rust : ochre, on(a, z), on(a + 1.35, z + .035, 1.2), .032, [Math.cos(a + .7), Math.sin(a + .7), 0], { bend: .2, shade: .7 }) } }); return
  }
  const n = many(8); for (let k = 0; k < n; k++) { const u = k / (n - 1), way = .16 + u * 1.22, l = .47 + .13 * Math.sin(u * PI * .85) - u * .07; quill(f, rust, [.0, -k * .0012, c * u * .85], [-Math.cos(way) * l, -.02, c * u * .6 + Math.sin(way) * l], .04 * big, UP, { glow: hot, at: .66, share: .45 }) }
  f.middle(() => { const m = many(6); for (let k = 0; k < m; k++) { const u = k / (m - 1), way = .14 + u * 1.2, l = .27 - u * .04; quill(f, ochre, [.0, .016, c * u * .8], [-Math.cos(way) * l, .008, c * u * .55 + Math.sin(way) * l], .036 * big, UP) } }); f.fine(() => { for (let k = 0; k < 5; k++) { const u = k / 4, way = .1 + u * 1.15; quill(f, pale, [.014, .028, c * u * .8], [-Math.cos(way) * .14, .026, c * u * .6 + Math.sin(way) * .14], .028, UP) } })
  f.bent(dark, [[0, .008, -.01], [.008, .014, c * .5], [-.01, .006, c]], [.028, .024, .012], { round: f.far ? 5 : 6 }); f.mark('flame', [-.2, .02, c + .3])
}
/** A plume of its tail, `long` metres: a narrow blade that has an eye near its end, and beyond the eye it is on fire. */
function plume(f: Smith, long: number, i: number) {
  const n = f.far > 1 ? 4 : f.far ? 7 : 13, wide = (v: number) => .02 + .034 * rise(v, .05, .5) + .055 * swell(v, .66, .82, .86, 1.0), points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = []
  for (const s of [1, -1]) for (let j = 0; j <= n; j++) { const v = j / n, q = wide(v) * (1 - (j % 2 && !f.far ? .3 : 0)), x = v * long; for (const z of [-1, 0, 1]) { points.push([x - Math.abs(z) * .02 + (z ? .03 * (j % 2) : 0), z ? 0 : .014 * (1 - v * .5), z * q]); normals.push([0, s, z * .35 * s]); shade.push((z ? .92 : 1.12) * (.72 + .45 * v)) } }
  const m = (n + 1) * 3; for (let s = 0; s < 2; s++) for (let j = 0; j < n; j++) for (let k = 0; k < 2; k++) { const a = s * m + j * 3 + k; tris.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) }
  brushed(f, (p => { const v = p[0] / long; return v > .8 ? [0xa8703c, rise(v, .8, .95) * .8] : v > .5 ? [0x99703f, rise(v, .5, .8) * .6] : undefined }) as Stroke, () => facets(f, i % 2 ? ochre : rust, points, normals, tris, shade))
  f.middle(() => f.bent(shaft, [[0, .008, 0], [long * .45, .016, 0], [long * .86, .012, 0]], [.011, .008, .004], { round: 4 }))
  // The eye: gold around dark around fire.
  const x = long * .86; f.keep(() => { for (const [look, r, y] of [[pale, .068, .016], [dark, .046, .021], [light, .025, .026]] as const) { if (f.far && look === dark) continue; const N = f.far > 1 ? 5 : f.far ? 6 : 9, ring = Array.from({ length: N }, (_, k): Vec => { const a = k / N * TAU; return [x + Math.cos(a) * r * 1.35, y, Math.sin(a) * r] }); for (const s of [1, -1]) facets(f, look, [[x, y * s + .004 * s, 0], ...ring.map(([a, b, c]): Vec => [a, b * s, c])], Array.from({ length: N + 1 }, (): Vec => [0, s, 0]), Array.from({ length: N }, (_, k) => [0, k + 1, (k + 1) % N + 1]).flat(), [1.1, ...ring.map(() => .95)]) } })
  // Tongues of fire at the end.
  for (const [z, l] of f.far > 1 ? [[0, .2]] : [[0, .22], [.45, .14], [-.5, .15]]) leaflet(f, z ? hot : light, [long * .95, .004, z * .05], [long + l, .01, z * .16], .028, UP, { bend: .1, at: .35, shade: 1 })
}

// ---- the bird itself ----------------------------------------------------------------------------------------------------------------
const phoenix: Model = { name: 'phoenix', rig, build: f => {
  const t = new Tamer(f, BUILD, B), back: Stroke = (p, n) => n[1] > .3 ? [0x5d3b32, rise(n[1], .3, .8) * .7] : n[1] < -.35 ? [0xb0935c, rise(-n[1], .35, .8) * .85] : undefined
  const rump: Lump[] = [{ at: [-.02, .0, 0], r: [.15, .1, .1] }, { at: [-.12, .02, 0], r: .06, to: [-.2, .035, 0], end: .035 }, { at: [.1, .0, 0], r: .098, to: [.22, .0, 0], end: .11 }], breast: Lump[] = [{ at: [-.02, -.01, 0], r: [.17, .125, .12] }, { at: [.06, -.03, 0], r: [.12, .115, .1] }, { at: [.09, .04, 0], r: .085, to: [.16, .11, 0], end: .062 }, two({ at: [.0, .07, .06], r: [.09, .055, .05] })]
  const lies = (v: number, wide: number, long: number, rows: number, many: number, lumps: Lump[], from: Vec, to: Vec) => f.middle(() => shaggy(f, k => k % 3 ? rust : ochre, skinOf(lumps, { from, to }), { from: .1, to: .9, rows, many, long, wide, way: [-1, -.25, 0], off: .12, high: .3, seed: v, shade: .7 }))
  t.on(0, () => { mould(f, rust, rump, { from: [-.16, .02, 0], to: [.18, .0, 0], rings: 8, round: 12, caps: [.2, .1], soft: .05, stroke: back }); lies(3, .034, .1, 4, 9, rump, [-.16, .02, 0], [.18, .0, 0]) })
  t.on(B.CHEST, () => { mould(f, rust, breast, { from: [-.1, .0, 0], to: [.13, .06, 0], rings: 9, round: 13, caps: [.12, .2], soft: .05, stroke: (p, n) => n[0] > .25 ? [0xb0935c, rise(n[0], .25, .7) * .85] : back(p, n) }); f.middle(() => shaggy(f, k => k % 4 ? pale : ochre, skinOf(breast, { from: [-.1, .0, 0], to: [.13, .06, 0] }), { from: .5, to: 1.12, rows: 5, many: 13, left: .22, right: .78, long: .085, wide: .03, way: [-.3, -1, 0], off: .14, high: .3, seed: 5, shade: .66 })) })
  // The neck, thinner towards the head, with a ruff at its root.
  const L = BUILD.neck.long, R = (x: number) => .072 - .034 * rise(x / (L * 4), 0, .8); strung(f, B.NECK, L, () => { const n = f.far > 1 ? 4 : f.far ? 6 : 9; brushed(f, (p, n) => n[1] < -.2 ? [0xb0935c, rise(-n[1], .2, .8) * .8] : n[1] > .3 ? [0x5d3b32, .5] : undefined, () => f.loft(rust, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = -.05 + (L * 4 + .08) * k / n; return [x, 0, R(x) * 1.05, R(x)] as const }), { round: f.far ? 7 : 10 })); f.fine(() => { for (let j = 0; j < 8; j++) for (let k = 0; k < 7; k++) { const a = (k + (j % 2) * .5) / 7 * TAU, x = .04 + j * .042, r = R(x) * .97, c = Math.cos(a), b = Math.sin(a); leaflet(f, j < 2 ? hot : (j + k) % 3 ? rust : ochre, [x, c * r, b * r], [x - .075, c * (r + .016 + (j < 2 ? .02 : 0)), b * (r + .016 + (j < 2 ? .02 : 0))], .022, [0, c, b], { bend: .1, at: .55, shade: .62 }) } }) })
  head(f); for (const k of [0, 1, 2] as const) t.pair([B.WING[0][k], B.WING[1][k]], () => wing(f, k))
  // Every plume of the tail has its own joints; short feathers cover their roots.
  TRAIN.forEach(({ long }, i) => strung(f, row(train + i * J, J), long, () => plume(f, long * J, i))); f.on(train + 3 * J + J - 1).mark('flame', [.2, .02, 0]); f.on(train + J + J - 1).mark('flame', [.2, .02, 0]); f.on(train + 5 * J + J - 1).mark('flame', [.2, .02, 0])
  t.on(0, () => f.middle(() => { for (let k = 0; k < 7; k++) { const u = k / 6 * 2 - 1; quill(f, k % 2 ? pale : ochre, [-.13, .06 - Math.abs(u) * .02, u * .045], [-.42 + Math.abs(u) * .07, .045 - Math.abs(u) * .03, u * .15], .04, UP, { glow: hot, share: .3 }) } }))
  // Feathered thighs, thin scaly shanks, and talons.
  t.pair([B.HIND[0][0], B.HIND[1][0]], () => { const thigh: Lump[] = [{ at: [0, .0, 0], r: .06, to: [0, -.11, 0], end: .03 }]; mould(f, rust, thigh, { from: [0, .0, 0], to: [0, -.1, 0], rings: 6, round: 8, stroke: p => 1 - p[1] * -1.5 }); f.fine(() => shaggy(f, k => k % 2 ? ochre : rust, skinOf(thigh, { from: [0, .0, 0], to: [0, -.1, 0] }), { from: .2, to: .95, rows: 3, many: 7, long: .07, wide: .024, off: .14, high: .3, seed: 9 })) })
  t.pair([B.HIND[0][1], B.HIND[1][1]], () => f.bent(scaly, [[0, .01, 0], [.004, -.07, 0], [0, -.145, 0]], [.018, .014, .017], { round: f.far ? 5 : 7 })); t.pair([B.HIND[0][2], B.HIND[1][2]], () => { for (let k = 0; k < 4; k++) { const a = k < 3 ? (k - 1) * .6 : PI, c = Math.cos(a), z = Math.sin(a), l = k < 3 ? .1 : .06, y = -.055; f.bent(scaly, [[0, .0, 0], [c * l * .6, y * .6, z * l * .6], [c * l, y, z * l]], [.016, .014, .011], { round: 5 }); fang(f, ink, [c * l, y, z * l], [c * (l + .05), y - .04, z * (l + .05)], .012, { sides: 5, by: [c * (l + .045), y + .004, z * (l + .045)] }) } }); f.on(B.HIND[0][2]).mark('tip2', [.12, -.07, 0]).on(B.HIND[0][1]).mark('base2', [0, 0, 0]); f.on(0).mark('spark', [.1, .1, 0])
} }
function head(f: Smith) {
  const from = f.p.length; f.on(B.HEAD); const skull: Lump[] = [{ at: [.0, .012, 0], r: [.06, .05, .047] }, { at: [.03, .004, 0], r: .036, to: [.075, -.004, 0], end: .024 }, two({ at: [.034, .034, .026], r: [.036, .01, .013], turn: [-.2, -.1, 0] })]
  mould(f, rust, skull, { from: [-.02, .01, 0], to: [.06, .0, 0], rings: 9, round: 12, soft: .02, stroke: (p, n) => n[1] < -.1 ? [0xb79c62, .8] : p[0] > .03 ? [0xa87f48, .7] : undefined }); f.keep(() => horned(f, beak, [[.05, .004, 0], [.1, .008, 0], [.143, -.004, 0], [.156, -.031, 0]], .0255, { many: 6, round: 7, ribs: .02, flat: .8, blunt: .4, tip: 0x4a3826 }))
  f.both(() => { eye(f, [.03, .017, .0315], .0215, { white: light, iris: w.plain(0x6b3a1e), slit: 0, lid: dark, top: .36, low: .1, mean: .62, to: [.3, 0] }); f.middle(() => { leaflet(f, hot, [.05, .03, .028], [-.06, .05, .062], .013, [0, .3, 1], { bend: .1, at: .4, shade: .9 }); leaflet(f, pale, [.02, -.012, .04], [-.085, -.03, .066], .017, [0, -.2, 1], { bend: .1 }); f.fine(() => { leaflet(f, ochre, [.0, .0, .044], [-.09, .008, .07], .016, [0, .1, 1], { bend: .1 }); fang(f, ink, [.09, .014, .012], [.1, .012, .018], .006, { sides: 4 }) }) }) })
  f.gem(w.gem(0xa06238), [.044, .036, 0], .012, .034, { sides: 6, foot: .4, turn: [0, -.75, 0] })
  f.on(B.JAW); f.keep(() => horned(f, beak, [[.05, -.018, 0], [.1, -.02, 0], [.135, -.024, 0]], .018, { many: 4, round: 6, ribs: 0, flat: .7, tip: 0x5a452c })); f.ball(w.skin(0x7d5048), [.07, -.008, 0], [.05, .008, .014], { round: 5 }); f.fine(() => { for (const z of [-.02, 0, .02]) leaflet(f, hot, [.02, -.032, z], [-.03, -.095, z * 1.8], .012, [.6, -.3, z * 20], { bend: .1, shade: .9 }) })
  for (let v = from; v < f.p.length; v++) f.p[v] *= SIZE
  // The crest: five feathers like candles.
  for (let i = 0; i < CREST; i++) { const b = row(crest + i * C, C), l = .1 - Math.abs(i / 2 - 1) * .014; strung(f, b, l, () => {
    f.keep(() => f.bent(i % 2 ? ochre : rust, [[0, 0, 0], [l * 1.5, 0, 0], [l * 2.6, 0, 0]], [.012, .008, .004], { round: 4 }))
    for (const out of [UP, [0, 0, 1] as Vec]) { if (f.far && out !== UP) continue; leaflet(f, i % 2 ? ochre : rust, [l * 1.1, 0, 0], [l * 3.3, 0, 0], .027, out, { bend: .02, at: .62, shade: .8 }); leaflet(f, light, [l * 2.0, .001, 0], [l * 3.9, 0, 0], .017, out, { bend: .02, at: .42, shade: .95 }) }
    f.middle(() => { for (const s of [1, -1]) leaflet(f, hot, [l * 2.3, 0, 0], [l * 3.3, s * .03, 0], .011, [0, 0, 1], { bend: .04, at: .5, shade: .9 }) })
  }) }
  f.on(crest + 2 * C + 2).mark('flame', [.16, 0, 0]).mark('top', [.2, .05, 0]); f.on(B.HEAD).mark('mouth', [.2, -.02, 0]).mark('muzzle', [.27, -.02, 0]).mark('tip', [.24, -.03, 0]).mark('base', [0, 0, 0]).mark('glow', [.075, .03, 0])
}
const SIZE = 1.45
export const FIREBIRD: Kin = { phoenix }
