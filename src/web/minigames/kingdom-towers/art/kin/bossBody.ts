// What the great bodies have in common: arms and legs with muscles, fists that can hold a tree, claws, hooves, and the things
// somebody like that wears: skulls on a belt, spiked shoulder pieces, broken chains, arrows he has not even noticed.
import { ARM, FOOT, HAND, HEAD, JAW, LEG, SHIN } from '../moves'
import type { Paint, Smith, Tailor, Vec } from '../wear'
import * as w from '../wear'
import { brushed, crust, curve, cut, edge, fang, glare, laid, type Lump, mould, rise, rivets, skinOf, type Stroke, teeth, two } from './bossFlesh'

export const PI = Math.PI, ink = w.plain(0x15110f), nail = w.bone(0x5a4c3c), old = w.iron(0x5f646b, 0x767c84), rusty = w.iron(0x74523e, 0x8a6349), strap = w.leather(0x4a3626), hide = w.leather(0x6a4a32), tooth = w.bone(0xcdbf98), rope = w.matt(0x9a8258)

type Hand = 'fist' | 'claws' | 'open' | 'none'
export interface Brawn {
  arm: Paint; fore?: Paint; hand?: Paint; leg?: Paint; shin?: Paint; foot?: Paint; nail?: Paint
  /** Radius of the upper arm, of the forearm, of the hand, of the thigh and of the calf. */
  r: number; q?: number; h?: number; R: number; Q?: number
  /** Of the right and of the left arm: closed around something, with claws, open with nails. */
  hands?: Hand | readonly [Hand, Hand]; feet?: 'toes' | 'claws' | 'hoof' | 'none'
  /** How long the claws are, and how long and wide the foot. */
  claw?: number; long?: number; broad?: number; toes?: number
  /** `low` is the brush for whatever is below the elbows and the knees. `less` makes limbs coarser that are hidden under armour. */
  stroke?: Stroke; low?: Stroke; less?: number; skin?: (x: number, y: number, z: number) => number
}
/** The muscles of the four parts of a limb: `r` is how thick it is and `long` how long. */
export const MUSCLES = {
  arm: (r: number, long: number, end = r * .8): Lump[] => [{ at: [0, 0, 0], r: r * .92, to: [0, -long, 0], end: end * .92 }, { at: [0, -r * .12, 0], r: [r * 1.2, r * 1.28, r * 1.18] }, { at: [-r * .36, -long * .58, 0], r: [r * .66, long * .32, r * .74] }, { at: [r * .36, -long * .5, r * .1], r: [r * .62, long * .36, r * .66] }],
  fore: (q: number, long: number): Lump[] => [{ at: [0, 0, 0], r: q * .88, to: [0, -long, 0], end: q * .6 }, { at: [q * .2, -long * .28, -q * .1], r: [q * .98, long * .34, q * 1.02] }, { at: [-q * .36, -long * .32, q * .15], r: [q * .66, long * .32, q * .72] }],
  thigh: (R: number, long: number, end = R * .8): Lump[] => [{ at: [0, 0, 0], r: R * .96, to: [0, -long, 0], end: end * .92 }, { at: [R * .26, -long * .42, 0], r: [R * .84, long * .52, R * .86] }, { at: [-R * .3, -long * .4, 0], r: [R * .74, long * .5, R * .8] }],
  shin: (Q: number, long: number): Lump[] => [{ at: [0, 0, 0], r: Q * .86, to: [0, -long, 0], end: Q * .62 }, { at: [Q * .36, .0, 0], r: [Q * .66, Q * .7, Q * .66] }, { at: [-Q * .34, -long * .36, 0], r: [Q * .8, long * .44, Q * .84] }],
}
/** Arms and legs with muscles on them. The elbow is on the side of +x of an arm, the knee on that of a leg. */
export function brawn(t: Tailor, o: Brawn) {
  const { f, l } = t, { arm, fore = arm, hand = fore, leg = arm, shin = leg, foot = shin, r, q = r * .92, R, Q = R * .8, stroke, low = stroke, skin, less = 1, hands = 'fist', feet = 'toes' } = o, h = o.h ?? q * .98, claws = o.nail ?? nail, A = l.arm, F = l.fore, T = l.thigh, C = l.shin, k = (n: number) => Math.max(4, Math.round(n * less))
  t.pair(ARM, () => mould(f, arm, MUSCLES.arm(r, A, q * .92), { from: [0, 0, 0], to: [0, -A, 0], rings: k(7), round: k(10), caps: [.3, .16], soft: r * .3, stroke, skin, fold: r * .4 }))
  t.pair(HAND, (_, side) => {
    const kind = typeof hands === 'string' ? hands : hands[side]; mould(f, fore, MUSCLES.fore(q, F), { from: [0, 0, 0], to: [0, -F, 0], rings: k(6), round: k(10), soft: q * .3, stroke: low, skin, fold: q * .4, part: [0, .84] })
    f.at([0, -F, 0], () => { if (kind === 'fist') fist(f, hand, h, claws, low); else if (kind !== 'none') clawed(f, hand, h, kind === 'open' ? 0 : o.claw ?? h * 1.4, claws, { stroke: low }) })
  })
  t.pair(LEG, () => mould(f, leg, MUSCLES.thigh(R, T, Q), { from: [0, 0, 0], to: [0, -T, 0], rings: k(6), round: k(11), caps: [.2, .16], soft: R * .3, stroke, skin, fold: R * .4 }))
  t.pair(SHIN, () => mould(f, shin, MUSCLES.shin(Q, C), { from: [0, 0, 0], to: [0, -C, 0], rings: k(6), round: k(10), soft: Q * .26, stroke: low, skin, fold: Q * .4, part: [0, .86] }))
  if (feet !== 'none') t.pair(FOOT, () => sole(f, foot, feet, l.ankle, { long: o.long ?? Q * 2.5, broad: o.broad ?? Q * 1.1, neck: Q * .74, claws, claw: o.claw, toes: o.toes, stroke }))
  return t
}
/** A closed hand. Whatever it holds runs along the way ahead through it. */
export function fist(f: Smith, look: Paint, h: number, claws: Paint = nail, stroke?: Stroke, less = 1) {
  const row = [-.66, -.22, .22, .66]
  mould(f, look, [{ at: [0, -h * .12, 0], r: [h * 1.02, h * .86, h * .86] }, ...row.map((x): Lump => ({ at: [x * h, -h * .62, -h * .52], r: h * .33, to: [x * h, -h * .7, h * .5], end: h * .3, k: h * .1 })), { at: [-h * .5, h * .1, -h * .74], r: h * .32, to: [h * .45, -h * .3, -h * .86], end: h * .27, k: h * .1 }], { from: [-h * .35, -h * .2, 0], to: [h * .35, -h * .2, 0], rings: Math.round(11 * less), round: Math.round(10 * less), soft: h * .22, stroke, fold: h * .24, dark: .6 })
  if (less === 1) f.fine(() => { for (const x of row) fang(f, claws, [x * h, -h * .84, h * .62], [x * h, -h * .72, h * .92], h * .17) })
}
/** An open hand, its fingers a little bent, with nails or with claws `long`. The knuckles lie side by side along x, the palm looks to +z. */
export function clawed(f: Smith, look: Paint, h: number, long: number, claws: Paint = nail, { fingers = 4, thin = 1, bend = 1, stroke }: { fingers?: number; thin?: number; bend?: number; stroke?: Stroke } = {}) {
  mould(f, look, [{ at: [0, -h * .32, -h * .04], r: [h * 1.0, h * .92, h * .6] }, { at: [0, h * .3, 0], r: h * .66 }], { from: [0, h * .1, 0], to: [0, -h * .6, 0], rings: 6, round: 10, soft: h * .3, stroke })
  const n = f.far > 1 ? 3 : fingers, tip = (c: Vec, dir: Vec, size: number) => { if (long > h * .5) fang(f, claws, [c[0] - dir[0] * h * .1, c[1] - dir[1] * h * .1, c[2] - dir[2] * h * .1], [c[0] + dir[0] * long * .55, c[1] + dir[1] * long * .72, c[2] + (dir[2] + .5 * bend) * long * .72], h * .27 * size, { by: [c[0] + dir[0] * long * .5, c[1] + dir[1] * long * .5, c[2] + dir[2] * long * .3], sides: 5, thick: .7 }); else f.fine(() => fang(f, claws, [c[0], c[1] + h * .12, c[2] - h * .13], [c[0], c[1] - h * .16, c[2] - h * .1], h * .17, { flat: .5, up: [0, 0, -1] })) }
  for (let k = 0; k < n; k++) { const u = (k / (n - 1) - .5) * 2, s = 1 - Math.abs(u - .15) * .2, b: Vec = [u * h * .92, -h * (.85 + .72 * s), h * .12 * bend], c: Vec = [u * h * .98, -h * (.85 + 1.22 * s), h * .5 * bend]; f.bent(look, [[u * h * .76, -h * .82, -h * .08], b, c], [h * .31 * thin, h * .28 * thin, h * .19 * thin], { round: 6 }); tip(c, [u * .1, -.85, .35 * bend], thin) }
  f.middle(() => { f.bent(look, [[-h * .6, -h * .12, h * .05], [-h * 1.18, -h * .62, h * .3], [-h * 1.2, -h * 1.12, h * .55]], [h * .36 * thin, h * .3 * thin, h * .2 * thin], { round: 6 }); tip([-h * 1.2, -h * 1.12, h * .55], [.08, -.8, .4], thin) })
}
export interface Sole { long: number; broad: number; neck: number; claws?: Paint; claw?: number; toes?: number; stroke?: Stroke }
/** A foot that stands flat on the ground, `high` below its joint. */
export function sole(f: Smith, look: Paint, kind: 'toes' | 'claws' | 'hoof', high: number, { long, broad, neck, claws = nail, claw = broad * .9, toes = 4, stroke }: Sole) {
  if (kind === 'hoof') {
    mould(f, look, [{ at: [0, .01, 0], r: neck, to: [long * .1, -high * .45, 0], end: neck * 1.12 }], { from: [0, 0, 0], to: [long * .1, -high * .45, 0], rings: 6, round: 10, stroke })
    f.at([long * .16, -high, 0], () => { brushed(f, p => 1 - .35 * rise(p[1], -high * .7, -high), () => { f.both(() => f.at([0, 0, broad * .34], [.12, 0, 0], () => f.loft(claws, [0, 0, 0], [[-broad * .72, high * .3, high * .28, broad * .34], [-broad * .1, high * .4, high * .4, broad * .46], [broad * .55, high * .28, high * .27, broad * .42], [broad * .95, high * .14, high * .13, broad * .26]], { round: 9 }))) }) }); return
  }
  const n = f.far > 1 ? 3 : toes, tips = Array.from({ length: n }, (_, k): [number, number] => { const u = n < 2 ? 0 : k / (n - 1) - .5; return [long * (.78 - Math.abs(u) * .22 + (kind === 'claws' ? .04 : 0) - u * .06), u * broad * 1.62] }), size = broad * 1.62 / n * .62
  mould(f, look, [{ at: [0, 0, 0], r: neck, to: [long * .04, -high * .5, 0], end: neck * 1.04 }, { at: [-long * .16, -high * .62, 0], r: [long * .22, high * .46, broad * .62] }, { at: [long * .3, -high * .6, 0], r: [long * .44, high * .5, broad * .92] }, ...tips.map(([x, z]): Lump => ({ at: [x - size * 1.5, -high + size * .86, z * .86], r: size * .96, to: [x, -high + size * .8, z], end: size * .9, k: size * .34 })), cut({ at: [0, -high - 4, 0], r: 4, k: .008 })], { from: [-long * .1, -high * .55, 0], to: [long * .62, -high * .68, 0], rings: 9, round: 12, caps: [.24, .2], side: [0, 1, 0], soft: broad * .3, stroke, fold: size * .8, dark: .55 })
  if (kind === 'claws') for (const [x, z] of tips) fang(f, claws, [x + size * .3, -high + size, z], [x + claw, -high + .012, z * 1.08], size * .74, { by: [x + claw * .6, -high + size * 1.1, z * 1.06], sides: 5 })
  else f.middle(() => { for (const [x, z] of tips) fang(f, claws, [x + size * .1, -high + size * 1.3, z], [x + size * 1.12, -high + size * .9, z], size * .56, { flat: .5 }) })
}

// ---- trophies and iron -------------------------------------------------------------------------------------------
const old_ = w.bone(0xcabd95, 0xddd2ae)
/** The skull of somebody who stood in the way, looking ahead. Its own middle is its spot. */
export function trophy(f: Smith, r: number, { look = old_, eye, jaw = true, horns, crack = true, long = 0 }: { look?: Paint; eye?: Paint; jaw?: boolean; horns?: Paint; crack?: boolean; long?: number } = {}) {
  mould(f, look, [{ at: [-r * .1, r * .2, 0], r: [r * 1.02, r * .92, r * .86] }, { at: [r * .52, -r * .36, 0], r: [r * (.42 + long), r * .42, r * .5] }, two({ at: [r * .46, -r * .1, r * .5], r: [r * .34, r * .2, r * .26] }), two(cut({ at: [r * .92, r * .06, r * .36], r: [r * .42, r * .3, r * .27], k: r * .08 })), cut({ at: [r * (.98 + long), -r * .3, 0], r: [r * .22, r * .2, r * .11], k: r * .05 })], { from: [r * .08, 0, 0], rings: 7, round: 10, front: .4, soft: r * .2, fold: r * .16, dark: .8 })
  f.both(() => fang(f, eye ?? ink, [r * .86, r * .07, r * .36], [r * .9, r * .05, r * .35], r * .25, { sides: 6 })); f.fine(() => fang(f, ink, [r * (.9 + long), -r * .26, 0], [r * (.96 + long), -r * .3, 0], r * .14, { sides: 3 }))
  if (jaw) f.middle(() => { f.block(look, [r * .44, -r * .86, 0], [r * .84, r * .2, r * .78], { edge: 0, taper: [1.05, 1.1] }); f.fine(() => { for (let k = -1.5; k < 2; k++) fang(f, tooth, [r * (.84 + long), -r * .8, k * r * .2], [r * (.9 + long), -r * .52, k * r * .2], r * .11, { sides: 3 }) }) })
  if (horns) f.both(() => fang(f, horns, [0, r * .7, r * .6], [r * .3, r * 1.75, r * 1.2], r * .28, { by: [r * .1, r * 1.2, r * 1.3], sides: 6 }))
  if (crack) f.fine(() => f.plate(ink, [r * .28, r * .98, -r * .3], [[-r * .3, 0], [0, r * .06], [r * .3, r * .02], [0, -r * .03]], r * .05, { turn: [.4, -.2, -.3] }))
}
/** The face of somebody who has been dead for long: hollow temples, sockets with a light in them, a jaw that hangs on its hinges. */
export const skullFace = (t: Tailor, look: Paint, glow: Paint, heart: Paint, stroke?: Stroke) => t.on(HEAD, () => {
  const { f } = t, lumps: Lump[] = [{ at: [-.02, .175, 0], r: [.13, .125, .112] }, two({ at: [.1, .175, .012], r: .02, to: [.045, .205, .095], end: .02, k: .02 }), two({ at: [.095, .112, .045], r: .018, to: [.0, .125, .106], end: .014, k: .015 }), { at: [.09, .083, 0], r: [.045, .042, .05], k: .03 }, two(cut({ at: [.115, .148, .046], r: [.055, .034, .036], k: .01 })), cut({ at: [.135, .1, 0], r: [.05, .032, .017], k: .005 }), two(cut({ at: [.125, .105, .05], r: [.05, .022, .018], k: .02 })), two(cut({ at: [.03, .15, .128], r: [.06, .045, .024], k: .02 })), two(cut({ at: [.04, .07, .088], r: [.06, .035, .03], k: .015 }))]
  mould(f, look, lumps, { from: [0, .15, 0], rings: 13, round: 18, front: .5, soft: .03, fold: .03, dark: .82, stroke }); f.both(() => { f.fine(() => fang(f, ink, [.052, .148, .046], [.078, .148, .046], .04, { sides: 7 })); glare(f, [.074, .149, .046], .022, glow, heart, -.35) }); f.fine(() => f.plate(ink, [.1, .108, 0], [[-.016, -.016], [.016, -.016], [0, .026]], .012, { turn: [PI / 2, 0, 0], edge: 0 }))
  teeth(f, look, [.133, .052, 0], [.045, .043], 7, .026, { down: true, seed: 5, spread: 1.15, thick: .011 }); f.fine(() => f.bent(ink, [[.03, .29, -.05], [.06, .26, -.062], [.05, .235, -.085], [.075, .215, -.078]], .004, { round: 3 }))
}).on(JAW, () => {
  const { f } = t; mould(f, look, [{ at: [.09, .003, 0], r: [.042, .026, .046] }, two({ at: [.075, .005, .035], r: .02, to: [.03, .03, .07], end: .018 })], { from: [.07, .005, 0], rings: 6, round: 10, front: .3, soft: .02, stroke }); f.both(() => f.bent(look, [[.04, .02, .066], [.005, .05, .084], [-.01, .1, .086]], [.018, .016, .011], { round: 5 })); teeth(f, look, [.128, .02, 0], [.043, .04], 6, .024, { seed: 8, spread: 1.1, thick: .01 })
})
/** A crown: a band between two rims, points with balls on them and stones between them. Its lower rim lies on the spot. */
export function coronet(f: Smith, gold: Paint, jewel: Paint, r: number, { many = 8, tall = r * 1.05, flare = 1.14, band = r * .42, wide = 1, cap, stones = 4, bent = 0 }: { many?: number; tall?: number; flare?: number; band?: number; wide?: number; cap?: Paint; stones?: number; /** One of its points has seen a hammer. */ bent?: number } = {}) {
  f.turned(gold, [0, 0, 0], [[r * .9, 0], [r, 0], [r * flare, band], [r * flare * .92, band], [r * .9, r * .02]], { round: 14, wide, crease: 3 }); edge(f, gold, [0, r * .04, 0], r * 1.02, r * .07, { round: 14, wide }); f.middle(() => edge(f, gold, [0, band, 0], r * flare, r * .055, { round: 14, wide })); if (cap) f.ball(cap, [0, band * .5, 0], [r * .96, r * .62, r * .96 * wide], { round: 10, from: .5 })
  const R = r * flare; f.around(many, 1, ([c, , z], _, k) => { const h = tall * (k === 0 ? 1.18 : k % 2 ? .78 : 1), out = R * (1.1 + (k === bent && bent ? .5 : 0)), top: Vec = [c * out, band + h * (k === bent && bent ? .6 : 1), z * out * wide]; fang(f, gold, [c * R * .96, band * .9, z * R * .96 * wide], top, R * 3 / many, { sides: 4, flat: .42, up: [c, 0, z] }); f.fine(() => f.rock(gold, top, [r * .1, r * .1, r * .1], k, { rough: 0, fine: 0 })) })
  f.middle(() => { for (let k = 0; k < stones; k++) { const a = (k - (stones - 1) / 2) * PI * 2 / many + (stones % 2 ? 0 : 0), c = Math.cos(a), z = Math.sin(a), q = R * .94; fang(f, jewel, [c * q, band * .52, z * q * wide], [c * q * 1.16, band * .54, z * q * 1.16 * wide], r * (k * 2 + 1 === stones ? .24 : .15), { sides: 6 }) } })
}
/** An iron cap over a shoulder with a worn rim and spikes. The middle of the shoulder is its spot, +z is outwards. */
export function guard(f: Smith, look: Paint, trim: Paint, r: number, { layers = 1, spikes = 3, tall = 1, spike = trim, tilt = .5, from = .42, bolts = 9, round = 12 }: { round?: number; layers?: number; spikes?: number; tall?: number; spike?: Paint; tilt?: number; from?: number; bolts?: number } = {}) {
  f.at([0, 0, 0], [0, 0, tilt], () => {
    const y = r * Math.sin((from - .5) * PI), x = Math.cos((from - .5) * PI) * r; f.ball(look, [0, 0, 0], [r * 1.08, r, r * 1.04], { round, from }); edge(f, trim, [0, y, 0], x * 1.07, r * .085, { round, tall: 1.2, wide: .97 }); if (bolts) rivets(f, trim, [0, y + r * .18, 0], x * 1.01, bolts, r * .06, .97)
    f.middle(() => { for (let k = 1; k < layers; k++) { const h = r * .3; f.at([0, y - k * h * .9, k * r * .05], [0, 0, k * .1], () => { f.turned(look, [0, 0, 0], [[x * 1.1, -h * .5], [x * 1.0, h * .7]], { round, wide: .97 }); edge(f, trim, [0, -h * .5, 0], x * 1.08, r * .06, { round, wide: .97 }) }) } })
  })
  f.at([0, 0, 0], [0, 0, tilt], () => { for (let k = 0; k < spikes; k++) { const a = spikes < 2 ? 0 : (k / (spikes - 1) - .5) * 1.7, x = Math.sin(a), y = Math.cos(a) * .92; f.at([x * r * 1.04, y * r * 1.04, 0], () => { fang(f, spike, [0, 0, 0], [x * r * .82 * tall, y * r * 1.1 * tall, 0], r * .27, { sides: 7, by: [x * r * .5 * tall, y * r * .52 * tall, r * .05], thick: .68 }); f.middle(() => fang(f, trim, [-x * r * .12, -y * r * .12, 0], [x * r * .62, y * r * .62, r * .05], r * .42, { sides: 8 })) }) } })
}
/** An arrow that stuck and was broken off, pointing out of the skin along +y. */
export const arrow = (f: Smith, spot: Vec, way: Vec, long = .2, feather: Paint = w.cloth(0x8a8272)) => f.at(spot, way, () => { f.rod(w.pole(0x9a7a4c), [0, -.03, 0], .009, .009, long, { round: 4, open: true }); f.middle(() => { for (let k = 0; k < 3; k++) f.at([0, long - .09, 0], [k * PI * 2 / 3, 0, 0], () => fang(f, feather, [.004, .03, 0], [.05, .012, 0], .03, { sides: 4, flat: .2 })) }) })
/** An old cut that somebody has sewn up, on a skin over lumps. */
export const seam = (f: Smith, scar: Paint, thread: Paint, lumps: readonly Lump[], soft: number, from: Vec, to: Vec, { many = 4, r = .012, bow = .02 }: { many?: number; r?: number; bow?: number } = {}) => f.fine(() => {
  const line = laid(lumps, soft, Array.from({ length: many + 1 }, (_, k): Vec => { const u = k / many, s = Math.sin(u * PI) * bow; return [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u + s, from[2] + (to[2] - from[2]) * u + s] }), 0), out = (p: Vec) => skinOf(lumps, { from: p, soft }).out(p)
  f.bent(scar, line, line.map((_, k) => r * (k && k < many ? 1 : .5)), { round: 3, flat: .7 })
  for (let k = 0; k < many; k++) { const a = line[k], b = line[k + 1], m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], o = out(m), d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s: Vec = [d[1] * o[2] - d[2] * o[1], d[2] * o[0] - d[0] * o[2], d[0] * o[1] - d[1] * o[0]], l = Math.hypot(...s) || 1, q = r * 2.2 / l, up = r * .9; f.bent(thread, [[m[0] - s[0] * q, m[1] - s[1] * q, m[2] - s[2] * q], [m[0] + o[0] * up, m[1] + o[1] * up, m[2] + o[2] * up], [m[0] + s[0] * q, m[1] + s[1] * q, m[2] + s[2] * q]], r * .36, { round: 3 }) }
})
/** A bent plate of armour, a piece of a barrel around the y axis: `profile` goes down as [radius, height], `from` and `to` are parts of the round with 0 ahead and .25 to the right. `narrow` draws it in below. */
export function lame(f: Smith, look: Paint, trim: Paint | null, profile: readonly (readonly [number, number])[], from: number, to: number, { round = 6, narrow = 0, rim = .01, wide = 1, thick = .012, point = 0, shell = false }: { round?: number; narrow?: number; rim?: number; wide?: number; thick?: number; point?: number; /** Nobody ever sees its inside. */ shell?: boolean } = {}) {
  const n = f.far ? Math.max(3, Math.round(round * .6)) : round, last = profile.length - 1, rows = profile.map(([r, y], j) => Array.from({ length: n + 1 }, (_, i): Vec => { const u = i / n, c = narrow * j / last, a = (from + (to - from) * (c / 2 + u * (1 - c))) * PI * 2; return [Math.cos(a) * r, y - (j === last ? point * Math.sin(u * PI) : 0), Math.sin(a) * r * wide] }))
  if (shell) crust(f, look, trim, rows, ([x, , z]) => { const d = Math.hypot(x, z) || 1; return [x / d, .12, z / d] }, rim, thick); else { f.sheet(look, rows, thick); if (trim) f.fine(() => f.bent(trim, rows[last], rim, { round: 4 })) } return rows
}
/** Something hot shines through cracks in the skin: broad in the middle, thin at its ends. */
export const crack = (f: Smith, look: Paint, lumps: readonly Lump[], soft: number, path: readonly Vec[], r: number, many = 7) => { const line = laid(lumps, soft, curve(path, f.far ? 3 : many), .001), n = line.length - 1; f.bent(look, line, line.map((_, k) => r * (.25 + .75 * Math.sin((k + .4) / (n + .8) * PI)) * (k % 2 ? 1.18 : .82)), { round: 4, flat: .8 }) }
/** The skin of a bat between the arm, the hand and the fan of a wing. Everything is forged for the right one; `s` is -1 for the left. `first` is its first bone. */
export function batwing(f: Smith, first: number, s: 1 | -1, { arm, hand, fan, deep, web, spar, claw, thick = .03, torn = 0 }: { arm: number; hand: number; fan: number; deep: number; web: Paint; spar: Paint; claw: Paint; thick?: number; torn?: number }) {
  const z = (p: Vec): Vec => [p[0], p[1], p[2] * s], line = (from: Vec, to: Vec, sag: number, n: number): Vec[] => Array.from({ length: n + 1 }, (_, k): Vec => { const u = k / n; return z([from[0] + (to[0] - from[0]) * u - Math.sin(u * PI) * sag, from[1] + (to[1] - from[1]) * u + Math.sin(u * PI) * sag * .5, from[2] + (to[2] - from[2]) * u]) })
  /** A piece of skin between two bones of the wing, cut round at its lower edge. */
  const skin = (a: readonly [Vec, Vec], b: readonly [Vec, Vec], cutIn: number, k: number) => { const n = f.far ? 2 : 4, m = f.far ? 2 : 4, rows = Array.from({ length: n + 1 }, (_, i): Vec[] => { const u = i / n, bow = Math.sin(u * PI), long = 1 - bow * cutIn - (torn && (i + k) % 3 === 1 ? torn : 0); return Array.from({ length: m + 1 }, (_, j): Vec => { const v = j / m * long, p = [0, 1, 2].map(q => { const x = a[0][q] + (a[1][q] - a[0][q]) * v, y = b[0][q] + (b[1][q] - b[0][q]) * v; return x + (y - x) * u }) as unknown as Vec; return z([p[0] - bow * v * deep * .09, p[1], p[2]]) }) }); f.sheet(web, s > 0 ? rows : rows.reverse(), .006) }
  f.on(first); f.bent(spar, line([0, 0, 0], [0, 0, arm], .02, 3), [thick * 1.25, thick * 1.05, thick * .95, thick * 1.05], { round: 7 }); skin([[0, 0, .02], [-.05, -deep * .62, .0]], [[0, 0, arm], [-.04, -deep * .98, arm * .82]], .2, 0)
  f.on(first + 1); f.ball(spar, [0, 0, 0], [thick * 1.35, thick * 1.35, thick * 1.35], { round: 7 }); fang(f, claw, z([0, 0, 0]), z([.09, .17, -.06]), thick * 1.1, { sides: 6, by: z([.02, .11, -.01]) })
  const down: Vec = [-.04, -deep * .98, -arm * .1], mid: Vec = [-.05, -deep * 1.06, hand * .62], tip: Vec = [0, 0, hand]
  f.bent(spar, line([0, 0, 0], tip, .015, 2), [thick, thick * .82, thick * .8], { round: 6 }); for (const e of [down, mid]) f.bent(spar, line([0, 0, 0], e, .03, 3), [thick * .8, thick * .62, thick * .46, .004], { round: 5 })
  skin([[0, 0, 0], down], [[0, 0, 0], mid], .13, 1); skin([[0, 0, .01], mid], [tip, [-.05, -deep * .86, hand * 1.12]], .15, 2)
  f.on(first + 2); const last: Vec = [0, -fan * .1, fan], half: Vec = [-.03, -deep * .6, fan * .62], low: Vec = [-.05, -deep * .86, hand * .12]
  f.bent(spar, line([0, 0, 0], last, -.02, 3), [thick * .8, thick * .6, thick * .42, .004], { round: 5 }); for (const e of [low, half]) f.bent(spar, line([0, 0, 0], e, .02, 2), [thick * .62, thick * .46, .004], { round: 4 })
  skin([[0, 0, 0], low], [[0, 0, 0], half], .13, 3); skin([[0, 0, 0], half], [[0, 0, 0], last], .15, 4)
}
/** A strap that follows the muscles below it, `wide` and thin. */
export const girdle = (f: Smith, look: Paint, lumps: readonly Lump[], soft: number, path: readonly Vec[], wide: number, { many = 16, thick = .3, lift = .004 }: { many?: number; thick?: number; lift?: number } = {}) => {
  const n = f.far > 1 ? 6 : f.far ? 10 : many, line = laid(lumps, soft, curve(path, n), lift), body = skinOf(lumps, { from: line[0], soft }), points: Vec[] = [], normals: Vec[] = [], tris: number[] = []
  line.forEach((p, k) => { const a = line[Math.max(0, k - 1)], b = line[Math.min(n, k + 1)], o = body.out(p), d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c: Vec = [d[1] * o[2] - d[2] * o[1], d[2] * o[0] - d[0] * o[2], d[0] * o[1] - d[1] * o[0]], l = Math.hypot(...c) || 1, t = wide * thick; for (const [s, h, nn] of [[-1, -.2, -.8], [-.72, 1, -.2], [.72, 1, .2], [1, -.2, .8]] as const) { points.push([p[0] + c[0] / l * wide * s + o[0] * t * h, p[1] + c[1] / l * wide * s + o[1] * t * h, p[2] + c[2] / l * wide * s + o[2] * t * h]); const x: Vec = [o[0] + c[0] / l * nn, o[1] + c[1] / l * nn, o[2] + c[2] / l * nn], q = Math.hypot(...x); normals.push([x[0] / q, x[1] / q, x[2] / q]) } })
  for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const a = k * 4 + j, b = a + 1, c = a + 4, d = c + 1; tris.push(a, c, b, b, c, d) }
  f.mesh(look, points, normals, tris); return line
}
