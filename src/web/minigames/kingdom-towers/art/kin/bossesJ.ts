// The oldest of them all: a tortoise that has slept so long that a mountain has grown on its back, with a pine on it, and a tower
// which somebody built there without asking.
import type { Model } from '../../scene/cast'
import { creature, type Creature } from '../creatures'
import type { Kin } from '../kin'
import { type Body, clamp, ease, lerp, loop, once, plus, STRIKE, track, turn, wave } from '../moves'
import { Tamer } from '../pelt'
import { chance } from '../smith'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { ink, PI } from './bossBody'
import { brushed, cut, eye, facets, fang, horned, leaflet, type Lump, mould, rise, speck, type Stroke, two } from './bossFlesh'
import { also, bends, between, shifts, swell, tumbled } from './bossKit'

const TAU = PI * 2, unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
type Plan = readonly [x: number, z: number]
// ---- the shell -------------------------------------------------------------------------------------------------------------
const MID = .55, LONG = 1.2, BROAD = 1.0, TALL = .82
/** The dome over its plan, a disc of radius 1, seen from the hips. The rim flares, and rises over the neck. */
const dome = (x: number, z: number): Vec => { const r = Math.hypot(x, z), q = Math.max(0, 1 - Math.min(1, r) ** 2.1), k = 1 + .09 * rise(r, .8, 1.05); return [MID + x * k * LONG * (1 + .04 * Math.max(0, x)), .03 + TALL * q ** .82 + .13 * Math.max(0, x) ** 5 + .06 * Math.max(0, -x) ** 5 - .05 * Math.max(0, r - .8) + (r > 1 ? (r - 1) * .3 : 0), z * k * BROAD] }
const over_ = (x: number, z: number): Vec => { const e = .02, k = Math.min(1, .97 / (Math.hypot(x, z) || 1)), X = x * k, Z = z * k, a = dome(X + e, Z), b = dome(X - e, Z), c = dome(X, Z + e), d = dome(X, Z - e), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; return unit([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]) }
const on = (x: number, z: number, lift = 0): Vec => { const p = dome(x, z), n = over_(x, z); return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift] }
const stone = w.rock(0x716c63, 0x8d877b), dim = w.rock(0x57534c, 0x6b665d), moss = w.matt(0x5f6245, 0x747553), light = w.lamp(0x68797d), glassy = w.gem(0x647276), hideK = w.scale(0x6f6853, 0x877f67), nail = w.bone(0x57503f, 0x8a7f66), beak = w.bone(0x6b6049, 0xa3967a), bark = w.wood(0x65574a, 0x7d6d5b)
/** A plate of the shell, with the rings that it has grown and a top worn by the weather. */
function scute(f: Smith, plan: readonly Plan[], high: number, seed: number, look = stone) {
  const edge = f.far > 1 ? 9 : f.far ? .4 : .24, ring: Plan[] = plan.flatMap((p, k): Plan[] => { const q = plan[(k + 1) % plan.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / edge)); return Array.from({ length: n }, (_, i) => [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]) }), c = ring.reduce<Plan>(([x, z], q) => [x + q[0] / ring.length, z + q[1] / ring.length], [0, 0])
  const steps = f.far > 1 ? [[.97, .1, .75], [.7, 1, 1.05]] : f.far ? high < .06 ? [[.97, -.1, .5], [.8, .9, 1]] : [[.97, -.1, .5], [.86, .72, .95], [.5, 1, 1.05]] : high < .06 ? [[.975, -.2, .42], [.88, .7, .9], [.66, 1.0, 1.05]] : [[.975, -.2, .42], [.9, .62, .86], [.7, .8, 1.08], [.66, 1.0, .8], [.36, 1.12, 1.1]], N = ring.length, points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = [], next = chance(seed)
  steps.forEach(([q, l, tone], j) => ring.forEach(p => { const x = c[0] + (p[0] - c[0]) * q, z = c[1] + (p[1] - c[1]) * q, n = over_(x, z), a = on(x, z, high * l + (j ? (next() - .5) * high * .34 : 0)), o = on(p[0], p[1]), m = on(c[0], c[1]), way = unit([o[0] - m[0], o[1] - m[1], o[2] - m[2]]), k = j === 1 ? .75 : j === 0 ? 1.1 : j === 3 ? .5 : .16;  points.push(a); normals.push(unit([n[0] + way[0] * k, n[1] + way[1] * k, n[2] + way[2] * k])); shade.push(tone * (.93 + next() * .14)) }))
  points.push(on(c[0], c[1], high * 1.2)); normals.push(over_(c[0], c[1])); shade.push(1.12)
  for (let j = 0; j + 1 < steps.length; j++) for (let k = 0; k < N; k++) { const e = (k + 1) % N, a = j * N; tris.push(a + k, a + e, a + N + k, a + e, a + N + e, a + N + k) }
  const last = (steps.length - 1) * N; for (let k = 0; k < N; k++) tris.push(last + k, last + (k + 1) % N, points.length - 1); facets(f, look, points, normals, tris, shade)
}
const rim = (x: number, r = .8) => Math.sqrt(Math.max(0, r * r - x * x)), CUTS = [-.78, -.5, -.16, .19, .52, .78], MIDS = [-.64, -.33, .01, .355, .65]
function shell(f: Smith) {
  // What lies under the plates: dark, damp, and overgrown.
  const N = f.far > 1 ? 12 : f.far ? 18 : 28, rings: readonly (readonly [number, number, number])[] = f.far > 1 ? [[.8, -.02, .5], [1.04, 0, .8], [.7, -9, .5], [0, -9, .5]] : [[.3, -.015, .5], [.62, -.015, .5], [.82, -.012, .5], [1.0, -.01, .5], [1.05, 0, .8], [.99, -1, .5], [.8, -2, .5], [.5, -3, .8], [0, -4, .9]], points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = []
  rings.forEach(([r, l, tone], j) => { for (let k = 0; k < N; k++) { const a = k / N * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; if (l > -.5) { points.push(on(x, z, l)); normals.push(over_(x, z)) } else { const drop = l < -5 ? (r ? -.16 : -.27) : [0, -.05, -.17, -.25, -.27][-l]; points.push([MID + x * LONG * 1.03, drop + (l > -1.5 ? .1 * Math.max(0, x) ** 5 : 0), z * BROAD * 1.03]); normals.push(unit([x * .7, -.8, z * .7])) } shade.push(tone); if (j) { const e = (k + 1) % N, i = (j - 1) * N; tris.push(i + k, i + e, i + N + k, i + e, i + N + e, i + N + k) } } })
  brushed(f, (p, n) => n[1] < -.4 && p[1] < -.1 ? [0x9a8f70, .8] : n[1] > .2 ? [0x4c4f38, .75] : undefined, () => facets(f, dim, points, normals, tris, shade))
  // Five plates along its spine, four on either side, and the small ones around the rim.
  CUTS.slice(0, 5).forEach((x, k) => { const y = CUTS[k + 1], m = MIDS[k], a = k ? .17 : .12, b = k === 4 ? .13 : .17; scute(f, [[x, a], [m, .29], [y, b], [y, -b], [m, -.29], [x, -a]], .085, 11 + k) })
  for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const x = CUTS[k + 1], a = MIDS[k], b = MIDS[k + 1], m = (a + b) / 2; scute(f, [[a, .305 * s], [x, .185 * s], [b, .305 * s], [b, rim(b, .81) * s], [m, rim(m, .81) * s], [a, rim(a, .81) * s]], .095, 31 + k * 2 + s) }
  const M = f.far > 1 ? 11 : 22; for (let k = 0; k < M; k++) { const a = (k + .5) / M * TAU, h = PI / M * .97, arc = (r: number, u: number): Plan => [Math.cos(a + u * h) * r, Math.sin(a + u * h) * r]; scute(f, [arc(.83, -1), arc(.83, 1), arc(1.035, 1), arc(1.1, .1), arc(1.035, -1)], .05, 71 + k, k % 3 ? stone : dim) }
}
/** Columns of stone that stand close together, each of its own height. */
function crag(f: Smith, x: number, z: number, tall: number, r: number, seed: number, lean = 0) {
  const next = chance(seed), many = f.far > 1 ? 2 : f.far ? 3 : 5; for (let k = 0; k < many; k++) { const a = k * 2.4 + seed, d = k ? r * (1.0 + (k % 2) * .25) : 0, h = tall * (k ? .72 - k * .1 + next() * .16 : 1), X = x + Math.cos(a) * d / LONG, Z = z + Math.sin(a) * d / BROAD; f.gem(k % 2 ? dim : stone, on(X, Z, -.04), r * (k ? .72 + next() * .2 : 1), h + .06, { sides: k ? 5 : 6, tip: .1 + next() * .06, foot: .02, turn: [seed + k, -.16 - X * .22 + lean + (next() - .5) * .12, Z * .3 + (next() - .5) * .12] }) }
}
function crystals(f: Smith, x: number, z: number, size: number, seed: number) {
  const next = chance(seed), many = f.far > 1 ? 2 : f.far ? 3 : 5; for (let k = 0; k < many; k++) { const a = k * 2.4 + seed, d = k ? size * .34 : 0, h = size * (k ? .42 + next() * .36 : 1); f.gem(k % 3 === 1 ? glassy : light, on(x + Math.cos(a) * d, z + Math.sin(a) * d, -.02), h * .17, h, { sides: 5, tip: .3, foot: .02, turn: [a, k ? -.1 : 0, k ? 0 : z * .5] , wide: 1 }) }
}
/** A soft heap: of moss where it lies on something, of needles where it floats on a branch and has an underside. */
function heap(f: Smith, seed: number, r: number, high: number, at: (x: number, z: number, y: number) => Vec, way: (x: number, z: number) => Vec, under = false) {
  const n = f.far > 1 ? 5 : f.far ? 7 : 10, next = chance(seed), wild = Array.from({ length: n }, () => .8 + next() * .4), points: Vec[] = [], normals: Vec[] = [], tris: number[] = [], shade: number[] = []
  for (const [q, y, lean, tone] of [[1, 0, 1.3, .7], [.66, .72, .55, 1]] as const) for (let k = 0; k < n; k++) { const a = k / n * TAU, c = Math.cos(a), b = Math.sin(a), u = way(c * r * q, b * r * q), o = r * q * wild[k]; points.push(at(c * o, b * o, high * y * (.85 + next() * .3))); normals.push(unit([u[0] + c * lean, u[1], u[2] + b * lean])); shade.push(tone * (.9 + next() * .2)) }
  points.push(at(0, 0, high)); normals.push(way(0, 0)); shade.push(1.16); for (let k = 0; k < n; k++) { const e = (k + 1) % n; tris.push(k, e, n + k, e, n + e, n + k, n + k, n + e, n * 2) }
  if (under) { const from = points.length; for (let k = 0; k < n; k++) { points.push(points[k]); normals.push([0, -1, 0]); shade.push(.5) } points.push(at(0, 0, -high * .5)); normals.push([0, -1, 0]); shade.push(.38); for (let k = 0; k < n; k++) tris.push(from + k, from + (k + 1) % n, points.length - 1) }
  return facets(f, moss, points, normals, tris, shade)
}
const cushion = (f: Smith, [x, y, z]: Vec, r: number, high: number, seed: number) => heap(f, seed, r, high, (a, b, c) => [x + a, y + c, z + b], () => [0, 1, 0], true)
const mossy = (f: Smith, x: number, z: number, r: number, seed: number) => heap(f, seed, r, .05, (a, b, c) => on(x + a / LONG, z + b / BROAD, .062 + c), (a, b) => over_(x + a / LONG, z + b / BROAD))
const tuft = (f: Smith, x: number, z: number, long: number, seed: number, many = 5) => { const next = chance(seed), p = on(x, z, .02); for (let k = 0; k < many; k++) { const a = k * 2.4 + seed, l = long * (.6 + next() * .6), c = Math.cos(a), b = Math.sin(a); leaflet(f, moss, p, [p[0] + c * l * .5, p[1] + l, p[2] + b * l * .5], l * .09, [c, 0, b], { bend: .16, at: .3, shade: .6 }) } }
function mountain(f: Smith) {
  crag(f, .3, .06, .5, .115, 3, .04); crag(f, .02, -.14, .36, .1, 8); f.middle(() => { crag(f, .6, -.1, .26, .08, 5, .1); crag(f, .2, .52, .3, .09, 12) })
  crystals(f, .44, .38, .36, 2); crystals(f, .1, -.48, .42, 7); f.middle(() => { crystals(f, -.62, .34, .3, 4); crystals(f, .7, -.36, .22, 9) }); f.mark('spark', on(.1, -.48, .32)).mark('spark', on(.44, .38, .28))
  // The pine: a trunk that the wind has bent, and its needles in cushions like small clouds.
  const p = on(-.36, .1, 0), at = (x: number, y: number, z: number): Vec => [p[0] + x, p[1] + y, p[2] + z]; f.keep(() => f.bent(bark, [at(.03, -.05, 0), at(-.02, .12, .04), at(.07, .25, .1), at(.02, .4, .06), at(-.1, .5, 0), at(-.2, .57, -.06)], [.068, .05, .042, .036, .026, .014], { round: 7 }))
  f.middle(() => { f.bent(bark, [at(.06, .27, .1), at(.18, .36, .2), at(.3, .39, .24)], [.03, .02, .01], { round: 5 }); f.bent(bark, [at(.0, .43, .05), at(.02, .54, -.08), at(.1, .62, -.16)], [.025, .017, .01], { round: 5 }); for (const a of [.6, 2.4, 3.9, 5.2]) f.bent(bark, [at(0, .02, 0), at(Math.cos(a) * .09, -.02, Math.sin(a) * .09), at(Math.cos(a) * .19, -.07, Math.sin(a) * .19)], [.03, .022, .008], { round: 4 }) })
  for (const [k, x, y, z, r] of [[1, -.2, .6, -.05, .17], [2, .31, .43, .24, .14], [3, .11, .66, -.16, .13], [4, -.02, .53, .06, .11]] as const) if (!f.far || k < 3) { cushion(f, at(x, y - .02, z), r * 1.15, r * .5, k); f.fine(() => { if (k < 4) cushion(f, at(x + r * .3, y + r * .36, z - r * .2), r * .62, r * .36, k + 9) }) }
  // The tower, and the steps up to it.
  const q = on(-.5, -.42, -.03), wall = w.rock(0x8b8474, 0xa1998a); f.at(q, [.4, .1, -.22], () => { f.keep(() => f.turned(wall, [0, 0, 0], [[.135, 0], [.12, .06], [.112, .27], [.135, .3], [.135, .345], [.1, .345], [.1, .27]], { round: 10, crease: 3 })); f.middle(() => f.around(6, .118, ([x, , z], a, k) => { if (k !== 2 && k !== 3) f.block(wall, [x, .372, z], [.045, .06, .05], { edge: 0, turn: [a, 0, 0] }) })); f.fine(() => { for (const [a, y] of [[.2, .16], [2.4, .2]] as const) f.block(ink, [Math.cos(a) * .112, y, Math.sin(a) * .112], [.02, .06, .026], { edge: 0, turn: [a, 0, 0] }); f.block(ink, [Math.cos(-1.1) * .118, .055, Math.sin(-1.1) * .118], [.02, .1, .055], { edge: 0, turn: [-1.1, 0, 0] }) }) })
  f.fine(() => { for (let k = 0; k < 5; k++) { const u = k / 4; f.block(wall, on(-.42 - u * .06, -.62 - u * .22, .06), [.1, .04, .11], { edge: 0, turn: [.35 + u * .2, 0, -.4 - u * .3] }) } for (const [x, z, r] of [[-.68, -.3, .035], [-.62, -.55, .045], [-.4, -.58, .028]] as const) f.rock(wall, on(x, z, .08), [r, r * .7, r], 3, { rough: .2, fine: 0 }) })
  // Moss on the sides that see no sun, grass in the cracks, and what comes down over the edge.
  f.middle(() => { for (const [k, x, z, r] of [[1, -.12, .34, .13], [2, .36, -.3, .12], [3, -.3, -.24, .11], [4, .62, .24, .1], [5, -.52, .62, .12], [6, .5, .66, .1], [7, .5, -.7, .11], [8, -.78, -.1, .1], [9, -.2, .78, .1]] as const) if (!f.far || k < 6) mossy(f, x, z, r, k * 3) })
  f.fine(() => { for (const [k, x, z, l] of [[1, -.05, .3, .15], [2, .42, -.24, .13], [3, .17, .27, .13], [4, .52, .5, .12], [5, -.14, -.42, .13], [6, .72, .1, .11], [7, -.74, .2, .13], [8, .3, -.72, .1]] as const) tuft(f, x, z, l, k); for (let k = 0; k < 15; k++) { const a = [.75, 2.35, -1.75][k % 3] + ((k * .37) % 1 - .5) * .34, x = Math.cos(a), z = Math.sin(a), p0 = on(x * 1.02, z * 1.02, .05), l = .14 + (k * .61 % 1) * .24; leaflet(f, moss, p0, [p0[0] + x * .07, p0[1] - l, p0[2] + z * .07], .02, [x, .1, z], { bend: .16, at: .6, shade: .8 }) } })
  // A bolt from a ballista: it never even turned its head.
  f.middle(() => { const b = on(-.3, .56, .0); f.bent(w.pole(0x7d6446), [[b[0], b[1], b[2]], [b[0] - .1, b[1] + .26, b[2] + .16]], .017, { round: 5 }); for (const s of [-1, 1]) leaflet(f, w.cloth(0x7b5348, 0x8a6256), [b[0] - .06, b[1] + .17, b[2] + .1], [b[0] - .12 + s * .03, b[1] + .31, b[2] + .19 + s * .03], .04, [s, 0, 0]) })
}

// ---- how it moves -----------------------------------------------------------------------------------------------------------
const BUILD: Creature = { high: .74, long: 1.12, neck: { at: [.7, -.06, 0], parts: 4, long: .105, up: .66 }, tail: { at: [-.56, -.12, 0], parts: 4, long: .09, up: -.35 }, front: { at: [.1, -.13, .54], foot: [1.34, .9], a: .33, b: .27, c: .2 }, hind: { at: [-.02, -.13, .52], foot: [-.1, .88], a: .33, b: .27, c: .2 }, gait: 'lumber', blows: ['bite', 'rear', 'butt'], cast: 'rear' }
const { rig: bare, bones: B } = creature(BUILD), LEGS = [B.FRONT[0], B.FRONT[1], B.HIND[0], B.HIND[1]] as const, REST = .272
/** Draws in its head and legs, by any share of the way; only the eyes are still to be seen. */
const tucks = (pose: Body, k: number, peep = 1) => {
  if (k <= 0) return; const all = Array.from({ length: pose.s.length }, (_, b) => b), y = pose.spot(0, [0, 0, 0])[1], drop = (REST - y) * ease(clamp(k)); shifts(pose, all, [0, drop, 0])
  LEGS.forEach((own, i) => { const root = pose.spot(i < 2 ? B.CHEST : 0, [i < 2 ? .06 : .0, -.13, (i % 2 ? -1 : 1) * .62]), u = ease(clamp(k * 1.15)); own.forEach((b, j) => { const a = pose.spot(b, [0, 0, 0]), p: Vec = [a[0], Math.max(a[1], j < 2 ? 0 : .19 * (1 - u) + .02), a[2]]; pose.put(b, [0, 1, 2].map(q => lerp(p[q], root[q] + (q === 1 ? -.02 * j : 0), u)) as unknown as Vec, pose.turned(b)); pose.s[b] = lerp(1, .42, u) }) })
  const neck = [...B.NECK, B.HEAD, B.JAW], home = pose.spot(B.CHEST, [.42, -.07, 0]), u = ease(clamp(k * 1.05)), d = pose.turned(B.CHEST); neck.forEach((b, j) => { const p = pose.spot(b, [0, 0, 0]), at = j < 4 ? plus(home, [-.2 + j * .05, 0, 0]) : home; pose.put(b, [0, 1, 2].map(q => lerp(p[q], at[q], u)) as unknown as Vec, between(pose.turned(b), d, u * (j < 5 ? .8 : .3))); pose.s[b] = lerp(1, j < 4 ? .7 : .66, u) }); if (peep < 1) for (const b of neck) pose.s[b] *= peep
  for (const b of B.TAIL) { const p = pose.spot(b, [0, 0, 0]), at = pose.spot(0, [-.4, -.1, 0]); pose.put(b, [0, 1, 2].map(q => lerp(p[q], at[q], u)) as unknown as Vec, pose.turned(b)); pose.s[b] = lerp(1, .5, u) }
}
const HULL: (readonly [number, Vec])[] = [...Array.from({ length: 20 }, (_, k): readonly [number, Vec] => [0, dome(Math.cos(k / 20 * TAU) * 1.05, Math.sin(k / 20 * TAU) * 1.05)]), ...Array.from({ length: 12 }, (_, k): readonly [number, Vec] => [0, on(Math.cos(k / 12 * TAU) * .66, Math.sin(k / 12 * TAU) * .66, .08)]), [0, on(.3, .06, .3)], [0, on(.02, -.14, .24)], [0, [MID, -.27, 0]], [0, [MID, -.2, .6]], [0, [MID, -.2, -.6]]]
const shakes = (pose: Body, t: number, much: number) => shifts(pose, Array.from({ length: pose.s.length }, (_, b) => b), [Math.sin(t * 83) * much, Math.abs(Math.sin(t * 61)) * much, Math.sin(t * 97) * much])
const rig = also({ ...bare, clips: { ...bare.clips, channel: loop(40, bare.clips.idle!.at), rise: once(48, bare.clips.idle!.at), die: once(46, bare.clips.idle!.at), cast: once(46, bare.clips.cast!.at), hit2: once(36, bare.clips.hit2!.at) } }, {
  // It looks about, slowly, and its beard sways.
  guard: (pose, t) => tucks(pose, .42 + wave(t) * .05), channel: (pose, t) => { tucks(pose, 1); shakes(pose, t, .006); const p = pose.spot(0, [MID, 0, 0]); tumbled(pose, turn(0, wave(t) * .035, wave(t, .25) * .05), p, HULL) },
  shout: (pose, t) => bends(pose, [B.HEAD, B.JAW], turn(Math.sin(t * 26) * .03 * swell(t, .2, .3, .7, .85), -.55 * swell(t, .05, .3, .82, 1))),
  // Hurt, it is half in its shell before it knows it.
  hurt: (pose, t) => tucks(pose, .8 * Math.exp(-t * 3) * clamp(t * 7)), stun: (pose, t) => tucks(pose, .2 + wave(t * 2) * .06),
  // The ground shakes under it when it comes down again.
  cast: (pose, t) => { if (t > STRIKE) shakes(pose, t, .035 * Math.exp(-(t - STRIKE) * 9)) }, hit2: (pose, t) => { if (t > STRIKE) shakes(pose, t, .022 * Math.exp(-(t - STRIKE) * 10)) },
  // A hill, with a pine on it; and then the hill stands up.
  rise: (pose, t) => { const k = 1 - rise(t, .3, .72); tucks(pose, k); if (t < .34) shakes(pose, t, .016 * swell(t, .04, .12, .28, .34)); const r = swell(t, .76, .84, .92, 1); if (r > 0) { shifts(pose, [B.HEAD, B.JAW], [-.03 * r, .07 * r, 0]); pose.hang(B.JAW, B.HEAD, [0, 0, 0], turn(0, -.62 * r)) } },
  // Over it goes, on its back; it rocks there, kicks a little, and draws in for good.
  die: (pose, t) => {
    const roll = track(t, [[0, [0]], [.1, [-.14], 'o'], [.2, [.0]], [.44, [2.5], 'i'], [.54, [2.86], 'o'], [.64, [2.62]], [.74, [2.78]], [.84, [2.7]], [1, [2.72]]])[0], k = rise(t, .1, .2) * (1 - rise(t, .7, 1)); LEGS.forEach((own, i) => { const root = pose.spot(own[0], [0, 0, 0]); own.forEach((b, j) => { if (!j) return; const p = pose.spot(b, [0, 0, 0]), a = Math.sin(t * 34 + i * 1.9) * .1 * k * j; pose.put(b, [lerp(p[0], root[0] + (p[0] - root[0]) * .8, k) + a, lerp(p[1], root[1] + (p[1] - root[1]) * .82, k), p[2] + a * .5], pose.turned(b)) }) })
    const p = pose.spot(0, [MID, .1, 0]); tumbled(pose, turn(.12 * rise(t, .2, .6), 0, roll), p, HULL, 0); const late = rise(t, .72, 1), neck = [...B.NECK, B.HEAD, B.JAW], home = pose.spot(B.CHEST, [.42, -.07, 0]); for (const b of neck) { const q = pose.spot(b, [0, 0, 0]); pose.put(b, [lerp(q[0], home[0], late * .55), Math.max(.13, lerp(q[1], home[1], late * .4)), lerp(q[2], home[2], late * .55)], pose.turned(b)) }
  },
  die2: (pose, t) => { const u = rise(t, .3, .9); if (u > 0) for (const b of [B.HEAD, B.JAW]) { const p = pose.spot(b, [0, 0, 0]); pose.put(b, [p[0], lerp(p[1], .15, u), p[2]], between(pose.turned(b), turn(.1, 0, .12), u)) } },
})

// ---- the animal itself --------------------------------------------------------------------------------------------------------
/** How much larger the head is than it is written down. */
const BIG = 1.36
const old: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .05); return n[1] < -.5 ? [0xa0947a, .5] : s > .2 ? [0x565040, (s - .2) * 1.3] : s < -.3 ? [0x9a9178, (-s - .3) * 1.1] : undefined }
const tortoise: Model = { name: 'tortoise', rig, build: f => {
  const t = new Tamer(f, BUILD, B); t.on(0, () => { shell(f); mountain(f); f.mark('top', on(.3, .06, .56)) })
  // Its neck has more folds than years.
  f.on(B.CHEST); f.loft(hideK, [0, -.06, 0], [[.2, 0, .2, .24], [.5, 0, .22, .25], [.74, .01, .19, .2]], { round: f.far ? 8 : 12 })
  B.NECK.forEach((b, k) => { f.on(b); const r = .2 - k * .012, L = BUILD.neck.long; brushed(f, (p, n) => n[1] < -.35 ? [0xaea283, .75] : 1 + .3 * Math.sin(p[0] / L * TAU * 2) - .1, () => f.loft(hideK, [0, 0, 0], (f.far ? [-.06, L * .5, L + .04] : [-.05, .015, .06, L + .03]).map((x, i) => [x, 0, r * (f.far ? 1 : i % 2 ? .93 : 1.05), r * (f.far ? 1 : i % 2 ? .95 : 1.04)] as const), { round: f.far ? 8 : 11 })) })
  // The head: a beak that breaks spears, small tired eyes, horns of stone, and a beard of moss.
  const from = f.p.length; f.on(B.HEAD); const skull: Lump[] = [{ at: [.0, .03, 0], r: [.19, .155, .175] }, { at: [.12, .005, 0], r: .125, to: [.26, -.015, 0], end: .09 }, two({ at: [.13, .105, .08], r: [.1, .04, .05], turn: [-.25, -.1, 0] }), two({ at: [.0, -.04, .11], r: [.12, .08, .065] }), two(cut({ at: [.175, .055, .13], r: [.055, .042, .035], k: .012 })), { at: [-.08, .12, 0], r: [.1, .06, .08] }]
  mould(f, hideK, skull, { from: [-.06, .02, 0], to: [.25, -.01, 0], rings: 13, round: 16, caps: [.25, .2], soft: .045, fold: .03, stroke: old }); f.keep(() => horned(f, beak, [[.2, .03, 0], [.3, .015, 0], [.36, -.035, 0], [.362, -.11, 0]], .088, { many: 7, round: 9, ribs: .05, flat: 1.0, blunt: .45, tip: 0x4a4234 }))
  f.both(() => { eye(f, [.15, .06, .106], .052, { iris: w.lamp(0xc7a05a), slit: 2.2, lid: hideK, top: .52, low: .24, mean: .5, to: [.24, -.05] }); horned(f, stone, [[-.03, .13, .1], [-.13, .22, .15], [-.27, .26, .17], [-.38, .22, .15]], .05, { many: 7, round: 6, ribs: .1, tip: 0xa8a294 }); f.middle(() => { for (const [x, y, z, l] of [[.02, .14, .135, .1], [-.06, .06, .165, .13], [-.08, -.03, .165, .11]] as const) fang(f, stone, [x, y, z], [x - l, y + l * .25, z + l * .5], .036, { sides: 5 }); fang(f, ink, [.33, .045, .035], [.35, .03, .045], .016, { sides: 5 }) }); f.fine(() => { for (let k = 0; k < 5; k++) fang(f, dim, [.2 - k * .045, .135 + Math.sin(k) * .008, .05 + k * .012], [.17 - k * .05, .175, .055 + k * .015], .024, { sides: 5 }) }) })
  f.ball(w.skin(0x6b4642), [.13, -.075, 0], [.16, .03, .085], { round: 7 })
  f.fine(() => { for (let k = 0; k < 5; k++) f.rock(stone, [.08 - k * .06, .172 - k * .004, (k % 2 - .5) * .05], [.04, .022, .04], k, { rough: .2, fine: 0 }) }); f.mark('muzzle', [.6, -.08, 0]).mark('tip', [.5, -.14, 0]).mark('base', [.07, .07, 0]).mark('glow', [.28, .08, 0]).mark('steam', [.48, .04, 0])
  f.on(B.JAW); mould(f, hideK, [{ at: [.02, -.085, 0], r: [.14, .05, .13] }, { at: [.08, -.09, 0], r: .075, to: [.24, -.095, 0], end: .05 }], { from: [.0, -.09, 0], to: [.22, -.095, 0], rings: 7, round: 10, soft: .04, stroke: (p, n) => n[1] < -.2 ? [0xb0a486, .7] : undefined }); f.keep(() => horned(f, beak, [[.17, -.095, 0], [.27, -.095, 0], [.325, -.07, 0]], .07, { many: 5, round: 7, ribs: .04, flat: .8, tip: 0x4a4234 })); f.ball(w.skin(0x7c5552), [.12, -.055, 0], [.13, .02, .06], { round: 7 }); f.mark('mouth', [.4, -.08, 0])
  f.middle(() => { for (let k = 0; k < (f.far ? 5 : 13); k++) { const a = k * 2.399, r = .085 * Math.sqrt((k + .5) / 13), x = .1 + Math.cos(a) * r * 1.6, z = Math.sin(a) * r, l = .2 + (k * .37 % 1) * .13; leaflet(f, moss, [x, -.12, z], [x - .05, -.12 - l, z * 1.25], .03, [Math.cos(a), 0, Math.sin(a) + .01], { bend: .12, at: .4, shade: .6 }) } })
  for (let v = from; v < f.p.length; v++) f.p[v] *= BIG
  // Legs like pillars, armoured in front, with nails as big as ploughs.
  for (const [own, front] of [[B.FRONT, true], [B.HIND, false]] as const) { t.pair([own[0][0], own[1][0]], () => limb(f, 0, front)); t.pair([own[0][1], own[1][1]], () => limb(f, 1, front)); t.pair([own[0][2], own[1][2]], () => foot(f, front)) } f.on(B.FRONT[0][2]).mark('tip2', [.2, -.16, 0]); f.on(B.FRONT[0][1]).mark('base2', [0, 0, 0])
  B.TAIL.forEach((b, k) => { f.on(b); const r = .1 - k * .022, L = BUILD.tail!.long; f.loft(hideK, [0, 0, 0], [[-L - .02, 0, r * .72, r * .72], [.03, 0, r, r]], { round: 6 }); f.middle(() => fang(f, stone, [-.02, r * .8, 0], [-.09, r + .05, 0], .035, { sides: 5 })) }); f.on(0)
} }
const tile = w.bone(0x857b61, 0x9d9377)
function limb(f: Smith, part: 0 | 1, front: boolean) {
  const L = part ? .27 : .33, r = part ? .185 : .235; brushed(f, (p, n) => { const fold = f.far ? 1 : .8 + .3 * rise(Math.sin((p[1] / L) * TAU * 2 - .9), -.6, .5); const q = old(p, n); return typeof q === 'object' && fold > 1 ? q : fold }, () => f.loft(hideK, [0, 0, 0], (f.far ? [[.07, r * .9], [-L * .5, r * .95], [-L - .03, r * .88]] : [[.08, r * .8], [-L * .1, r * 1.04], [-L * .36, r * .93], [-L * .6, r * 1.0], [-L - .04, r * .9]]).map(([y, q]) => [y, 0, q, q * 1.04] as const).reverse(), { round: f.far > 1 ? 6 : f.far ? 8 : 10, turn: [0, PI / 2, 0] }))
  // Horny knobs, as hard as nails.
  f.fine(() => { if (front) for (let k = 0; k < 5; k++) { const a = (k * .618 % 1 - .45) * 2.4 + .5, y = -.04 - k * L * .19, c = Math.cos(a), z = Math.sin(a); fang(f, tile, [c * r * .82, y + .03, z * r * .85], [c * (r + .07), y - .035, z * (r + .07)], .055, { sides: 5 }) } })
}
function foot(f: Smith, front: boolean) { f.loft(hideK, [0, 0, 0], (f.far > 1 ? [[.05, .17, 0], [-.196, .23, .03]] : [[.05, .16, 0], [-.08, .185, .01], [-.16, .23, .035], [-.196, .21, .035]]).map(([y, q, x]) => [y, -x, q, q * 1.02] as const).reverse(), { round: f.far > 1 ? 7 : f.far ? 8 : 11, turn: [0, PI / 2, 0] }); f.keep(() => { const n = f.far > 1 ? 3 : front ? 5 : 4; for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 2.0, c = Math.cos(a), z = Math.sin(a); fang(f, nail, [.03 + c * .17, -.12, z * .19], [.05 + c * .31, -.185, z * .29], .056, { sides: 4, by: [.04 + c * .27, -.11, z * .255] }) } }) }
export const OLDEST: Kin = { tortoise }
