// What the foot soldiers of the enemy have in common: bodies that are only as round as a crowd allows, faces out of one piece,
// loot, flags and the signs of long service.
import type { Model } from '../../scene/cast'
import { together } from '../creatures'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, JAW, LEG, PACK, SHIN, spun, TAIL, times, turn, type Clip, type ClipName, type Rig } from '../moves'
import * as w from '../wear'
import type { Paint, Smith, Tailor, Vec } from '../wear'

export const PI = Math.PI, ink = w.plain(w.INK), socket = w.plain(0x2c2418), gilt = w.metal(0xc8983c), rope = w.matt(0xa88e62), wicker = w.thatch(0xa07c4c, 0xb8945c), tan = w.leather(0x8a6240), moss = w.matt(0x6f7450)
/** The shared motions let the bone of the back fly up like a cape, and a chest of drawers must not do that: a load rocks a little, and
 *  only the lower half of a cloak goes on flying behind it. */
const laden = ({ rig }: Model): Rig => {
  const clips: Rig['clips'] = {}, hangs = rig.upper.has(TAIL)
  for (const [name, clip] of Object.entries(rig.clips) as [ClipName, Clip][]) clips[name] = { ...clip, at: t => {
    const p = clip.at(t), chest = p.turned(CHEST), up = spun([-chest[0], -chest[1], -chest[2], chest[3]], spun(p.turned(PACK), [0, 1, 0])), nod = Math.atan2(-up[0], up[1]), spot = p.spot(PACK, [0, 0, 0]), before = p.turned(PACK), tail = p.spot(TAIL, [0, 0, 0])
    p.put(PACK, spot, times(chest, turn(0, Math.max(-.12, Math.min(.42, nod)), 0)))
    if (hangs) p.put(TAIL, p.spot(PACK, spun([-before[0], -before[1], -before[2], before[3]], [tail[0] - spot[0], tail[1] - spot[1], tail[2] - spot[2]])), p.turned(TAIL))
    return p
  } }
  return { ...rig, clips }
}
/** The whole body larger or smaller than it was forged, its head and its weapon too, with a cape or a load on its back. */
export const sized = (m: Model, k: number, back: 'cape' | 'load' = 'cape'): Model => { const rig = back === 'load' ? laden(m) : m.rig, { rig: made } = together([{ rig, size: k }], { upper: [...rig.upper], waist: rig.waist * k }); return { ...m, rig: { ...made, middle: rig.middle * k } } }
/** What some of the sorts carry instead. The trail of a blow goes by the weapon of the first one. */
export const instead = (t: Tailor, which: readonly number[], work: () => void) => { const points = t.f.points as Record<string, unknown>, had = new Set(Object.keys(points)); t.f.sorts(which, work); for (const key of Object.keys(points)) if (!had.has(key)) delete points[key]; return t }
/** Sorts and grades in the middle of a chain. */
export const some = (t: Tailor, which: readonly number[], work: () => void) => { t.f.sorts(which, work); return t }
export const grade = (t: Tailor, from: number, work: () => void) => { t.f.rank(from, work); return t }

/** A strap, a rim or a scarf around something round. Nobody sees its inside, so it costs a third of a ring. */
export const band = (f: Smith, look: Paint, spot: Vec, r: number, tall: number, { round = 11, turn = [0, 0, 0], wide = 1, thick = .014 }: { round?: number; turn?: Vec; wide?: number; thick?: number } = {}) => f.turned(look, spot, f.far ? [[r + thick * .7, -tall * .45], [r + thick * .7, tall * .45]] : [[r, -tall / 2], [r + thick, -tall * .28], [r + thick, tall * .28], [r, tall / 2]], { round, turn, wide, crease: 1.4 })
/** A plain cap that fits every head; `from` says how far it comes down. */
export const cap = (f: Smith, look: Paint, { from = .52, by = 1, tilt = 0, round = 11 } = {}) => f.ball(look, [-.004, .175, 0], [.184 * by, .194 * by, .184 * by], { round, from, turn: [0, tilt, 0] })
/** An arm or a leg below its joint, plainer the further away it is. */
export const limb = (t: Tailor, look: Paint, long: number, r0: number, r1: number, belly = .1, round = 7) => { if (!t.f.far) t.limb(look, long, r0, r1, belly, round); else t.f.turned(look, [0, 0, 0], t.f.far < 2 ? [[0, -long - r1 * .7], [r1, -long], [(r0 + r1) / 2 * (1 + belly), -long * .42], [r0, 0], [0, r0 * .65]] : [[0, -long - r1 * .6], [r1, -long], [r0, 0], [0, r0 * .6]], { round: 8 }) }
/** A smooth body through rings. From far away every other ring is enough. */
export const shape = (f: Smith, look: Paint, rings: readonly (readonly [x: number, y: number, h: number, w: number])[], round = 11, spot: Vec = [0, 0, 0], turn: Vec = [0, 0, 0]) => f.loft(look, spot, f.far < 2 || rings.length < 4 ? rings : [rings[0], rings[rings.length >> 1], rings[rings.length - 1]], { round, turn })

interface Limbs { arm: Paint; fore?: Paint; hand?: Paint; leg?: Paint; shin?: Paint; foot?: Paint; r?: number; R?: number; big?: number; round?: number; toes?: boolean; bare?: boolean }
/** Arms and legs for somebody of whom there are many. */
export function limbs(t: Tailor, { arm, fore = arm, hand = fore, leg, shin = leg, foot = shin, r = .056, R = .076, big = 1, round = 7, toes, bare }: Limbs) {
  const { l, girth: g } = t, k = r * g, K = R * g, belly = bare ? .18 : .08
  t.pair(ARM, () => limb(t, arm, l.arm, k * 1.08, k * .92, belly, round)).pair(HAND, f => {
    limb(t, fore, l.fore * .9, k * .94, k * .74, belly, round); if (f.far) f.ball(hand, [r * .2, -l.fore - r * .2, 0], [r * .92, r * 1.1, r * .92], { round: 8 }); else f.block(hand, [.008, -l.fore, 0], [r * 1.5, r * 1.5, r * 1.7], { edge: .3 })
    f.fine(() => { f.ball(hand, [r * .55, -l.fore + r * .35, -r * .8], [r * .5, r * .3, r * .3], { round: 5 }); f.block(hand, [r * .55, -l.fore - r * .52, 0], [r * .8, r * .8, r * 1.5], { edge: .35 }) })
  })
  // Without legs of his own he wears a gown, which brings them along.
  if (!leg || !shin || !foot) return t
  t.pair(LEG, () => limb(t, leg, l.thigh, K * 1.08, K * .84, .08, round)).pair(SHIN, () => limb(t, shin, l.shin, K * .86, K * .64, .2, round))
  return t.pair(FOOT, f => { const h = l.ankle, a = R * 1.2 * big; f.block(foot, [a * .46, -h * .52, 0], [a * 2.4, h * .95, a * 1.2], { edge: .3, taper: [.66, .84], lean: [-a * .26, 0] }); if (toes) f.middle(() => { for (let i = -1; i <= 1; i++) f.ball(foot, [a * 1.62, -h * .7, i * a * .42], [a * .34, h * .3, a * .24], { round: 5 }) }); else f.ball(foot, [a * 1.4, -h * .55, 0], [a * .5, h * .46, a * .62], { round: 7 }) })
}
/** Fingers with nails, for whoever fights with his bare hands. The trail of a blow runs from the wrist to the nails. */
export function talons(t: Tailor, look: Paint, long = .1, r = .056) {
  const y = -t.l.fore; return t.pair(HAND, f => { f.mark('wrist', [0, y * .6, 0]).mark('claw', [.02, y - long, 0]); f.fine(() => { for (let k = -1; k <= 1; k++) f.horn(look, [[r * .5, y - r * .3, k * r * .62], [r * 1.0, y - long * .62, k * r * .9], [r * .55, y - long * 1.12, k * r]], r * .3, { round: 5 }) }) })
}
export const neck = (t: Tailor, look: Paint, r = .055) => t.on(CHEST, f => { const [x, y] = t.l.neck, k = r * t.girth; f.turned(look, [x * .6, y - .1, 0], [[k * 1.5, -.03], [k * 1.02, .05], [k, .14]], { round: 7 }) })

/** Coat, gown or tunic from the neck down, with a skirt wide enough for the knees. `fat` is the belly under it. */
export const coat = (t: Tailor, look: Paint, { long = .3, flare = 1.5, hem, belt, fat = 0, round = 12, top = look }: { long?: number; flare?: number; hem?: Paint; belt?: Paint; fat?: number; round?: number; top?: Paint } = {}) => {
  const r = t.l.shoulder[2] * .8 * t.girth, h = t.l.shoulder[1], w_ = 1 + fat
  t.on(HIPS, f => { f.turned(look, [0, 0, 0], [[r * flare, -long], [r * (1 + (flare - 1) * .8), -long * .72], [r * 1.12 * w_, -long * .22], [r * 1.02 * w_, .03], [r * .92, .08]], { round, wide: 1.24, crease: 1.4 }); if (hem) band(f, hem, [0, -long + .018, 0], r * flare * .985, .036, { round, wide: 1.24 }); if (belt) band(f, belt, [0, .035, 0], r * 1.05 * w_, .055, { round, wide: 1.24, thick: .018 }) })
  return t.on(CHEST, f => f.turned(top, [0, 0, 0], [[r * .98 * w_, -.06], [r * (1.02 + fat), h * .16], [r * (1.13 + fat * .4), h * .6], [r * 1.0, h * .98], [r * .5, h * 1.16]], { round, wide: 1.32, crease: 1.4 }))
}
/** A robe down to the ground. The same cloth goes around both legs, so a knee that comes forward is still a knee under cloth. */
export const gown = (t: Tailor, look: Paint, { long = t.l.hip * .94, flare = 1.7, shoe = w.black, hem, belt, top, round }: { long?: number; flare?: number; shoe?: Paint; hem?: Paint; belt?: Paint; top?: Paint; round?: number } = {}) => {
  const { l, girth: g } = t; coat(t, look, { long, flare, hem, belt, top, round })
  t.pair(LEG, f => f.turned(look, [0, 0, 0], [[0, -l.thigh * 1.1], [.1 * g, -l.thigh], [.106 * g, -.04], [0, .07]], { round: 8, crease: 1.6 })).pair(SHIN, f => { f.turned(look, [0, 0, 0], [[0, -l.shin * .8], [.126 * g, -l.shin * .92], [.106 * g, -.06], [.094 * g, .03], [0, .08]], { round: 9, crease: 1.4 }); if (hem) f.bent(hem, [-1.5, -.8, 0, .8, 1.5].map((a): Vec => [Math.cos(a) * .118 * g, -l.shin * .85, Math.sin(a) * .118 * g]), .02, { round: 4 }) })
  return t.pair(FOOT, f => { f.block(shoe, [.045, -l.ankle * .5, 0], [.2, l.ankle * .95, .1], { edge: .35, taper: [.6, .8], lean: [-.03, 0] }) })
}
/** A hood whose rim throws a shadow, with a mantle over the shoulders. */
export const cowl = (t: Tailor, look: Paint, { rim = look, mantle = look, peak = .1, wide = 1 }: { rim?: Paint; mantle?: Paint | null; peak?: number; wide?: number } = {}) => {
  t.on(HEAD, f => { f.ball(look, [-.022, .175, 0], [.196, .21, .19], { round: 11, from: .3, turn: [0, .75, 0] }); f.horn(look, [[-.09, .32, 0], [-.18, .37 + peak * .3, 0], [-.24 - peak, .32, 0]], .1, { round: 7 }); f.hoop(rim, [.055, .165, 0], .158, .024, { round: 12, turn: [0, -1.22, 0] }) })
  return mantle ? t.on(CHEST, f => f.turned(mantle, [0, t.l.shoulder[1] * .54, 0], [[t.l.shoulder[2] * 1.34 * wide, 0], [t.l.shoulder[2] * 1.14 * wide, .09], [.1, .18], [.085, .2]], { round: 12, wide: 1.12 })) : t
}
/** Four bars that make a square standing on its corner; it stands across the way ahead. */
export const diamond = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, thick: number) => { for (let k = 0; k < 4; k++) { const a = (k + .5) * PI / 2, c = r * .7071; f.block(look, [x, y + Math.cos(a) * c, z + Math.sin(a) * c], [thick, thick, r * 1.4142 + thick], { edge: .2, turn: [0, 0, a] }) } }
/** A chain that a crowd can afford: larger links, five corners each. */
export const links = (f: Smith, look: Paint, from: Vec, to: Vec, r: number, sag = 0) => {
  if (f.far) return f.chain(look, from, to, r, sag)
  const way: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], long = Math.hypot(...way), many = Math.max(2, Math.round(long / (r * 2.9))), yaw = Math.atan2(way[2], way[0]), pitch = Math.atan2(way[1], Math.hypot(way[0], way[2]))
  for (let k = 0; k < many; k++) { const u = (k + .5) / many; f.at([from[0] + way[0] * u, from[1] + way[1] * u - sag * 4 * u * (1 - u), from[2] + way[2] * u], [yaw, pitch, k % 2 ? PI / 2 : 0], () => f.hoop(look, [0, 0, 0], r * 1.15, r * .34, { round: 5 })) }
  return f
}
/** The sign of a bat, spread in the plane that looks along x. */
export const batSign = (f: Smith, look: Paint, k: number, thick = .016) => { const half: [number, number][] = [[0, .5], [.12, .72], [.16, .5], [.4, .62], [.8, .95], [1.25, .8], [1.45, .35], [1.12, .3], [.98, -.02], [.72, .08], [.56, -.3], [.34, -.12], [.16, -.5], [0, -.85]]; f.plate(look, [0, 0, 0], [...half.map(([z, y]): [number, number] => [z * k, y * k]), ...half.slice(1, -1).reverse().map(([z, y]): [number, number] => [-z * k, y * k])], thick, { turn: [PI / 2, 0, 0] }) }
/** A collar that stands up behind the head, with its own lining. */
export const standing = (f: Smith, out: Paint, lining: Paint, [x, y, z]: Vec, { low = .12, high = .24, tall = .2, open = 1.95, tip = .06 }: { low?: number; high?: number; tall?: number; open?: number; tip?: number } = {}) => {
  const n = f.far ? 6 : 10, rows = (k: number): Vec[][] => [0, .5, 1].map(v => Array.from({ length: n + 1 }, (_, i): Vec => { const a = (i / n * 2 - 1) * open, r = (low + (high - low) * v) * k, up = tall * v + tip * v * (a / open) ** 2; return [x - Math.cos(a) * r, y + up, z + Math.sin(a) * r] })); f.sheet(out, rows(1), .008); return f.sheet(lining, rows(.95), .004)
}
/** A small skull, for staffs, belts and boxes. It looks ahead. */
export const skullBit = (f: Smith, look: Paint, r: number, eye?: Paint) => { f.ball(look, [0, r * .2, 0], [r, r * .95, r * .88], { round: 8 }); f.block(look, [r * .5, -r * .62, 0], [r * .9, r * .8, r * 1.0], { edge: .3, taper: [1.1, 1.15] }); for (const z of [r * .36, -r * .36]) f.ball(eye ?? ink, [r * .8, r * .06, z], [r * .19, r * .25, r * .24], { round: 6 }); f.fine(() => f.block(ink, [r * .96, -r * .3, 0], [r * .1, r * .22, r * .18], { edge: 0 })) }
/** Sleeves that widen towards the hand. */
export const wideSleeves = (t: Tailor, look: Paint, trim?: Paint, k = 1) => t.pair(HAND, f => { const y = -t.l.fore; f.turned(look, [0, 0, 0], [[.062 * k, y * .74], [.104 * k, y * .8], [.076 * k, y * .4], [.06 * k, .01], [.02, .045]], { round: 9, crease: 1.6 }); if (trim) band(f, trim, [0, y * .76, 0], .097 * k, .034, { round: 9 }) })
/** A cloak in two parts that swing one after the other. `r` is how far the armour under it reaches back; `mark` is sewn onto the upper part. */
export const cloak = (t: Tailor, look: Paint, { r = t.l.shoulder[2] * 1.02 * t.girth, wide = .4, high = .34, low = .32, tails = 0, folds = 2, trim, lining, mark, spread = 1.18 }: { r?: number; wide?: number; high?: number; low?: number; tails?: number; folds?: number; trim?: Paint; lining?: Paint; mark?: (f: Smith) => void; spread?: number } = {}) => {
  const [x] = t.b.pack ?? [-t.l.shoulder[2] * .75, 0, 0], [u] = t.b.tail ?? [-t.l.wide * 1.1, 0, 0], a = Math.min(-.02, -r - x), b = Math.min(-.02, -r * 1.04 - u)
  t.on(PACK, f => { f.drape(look, [a + .03, .04, 0], wide, high + .05, { folds, taper: spread, deep: .018, sag: .03 }); if (mark) f.at([a - .03, -high * .42, 0], () => mark(f)) })
  return t.on(TAIL, f => { f.drape(look, [b, .07, 0], wide * spread, low + .05, { folds, taper: 1.14, deep: .026, tails }); if (lining) f.drape(lining, [b + .02, -.01, 0], wide * spread * .97, low - .04, { folds, taper: 1.13, deep: .024, tails }); if (trim) f.block(trim, [b - .012, .032 - low, 0], [.022, .03, wide * spread * 1.13], { edge: 0 }) })
}

// ---- faces ------------------------------------------------------------------------------------------------------------------
/** Two eyes as one flat piece. From afar a single one would be too small to be drawn, and a face without eyes is a potato. */
export const gaze = (f: Smith, look: Paint, [x, y, z]: Vec, high: number, wide: number, tilt = 0) => {
  // At the last stage only what is .2 across is drawn at all: the holes of a skull and the lights in a hood are worth it.
  if (f.far > 1) wide = Math.max(wide, .102 - z)
  const points: Vec[] = [], normals: Vec[] = [], tris: number[] = []
  for (const s of [1, -1]) { const n = points.length; for (const [u, v] of [[-1, 0], [-.5, 1], [.5, 1], [1, 0], [.5, -1], [-.5, -1]] as const) { points.push([x - (u + 1) * wide * .3, y + v * high + u * tilt * wide, s * (z + u * wide)]); normals.push([.94, .05, .34 * s]) } for (let k = 1; k < 5; k++) tris.push(n, n + k, n + k + 1, n, n + k + 1, n + k) }
  return f.mesh(look, points, normals, tris)
}
const eyes = (f: Smith, eye: Paint, [x, y, z]: Vec, r: number, hole: Paint | null = socket) => { if (f.far > 1) return f; if (f.far) { if (hole) gaze(f, hole, [x + r * .55, y, z], r * 1.3, r * 1.55); return gaze(f, eye, [x + r * .95, y, z], r, r * .95) } return f.both(() => { if (hole) f.ball(hole, [x - r * .7, y, z], [r * 1.25, r * 1.3, r * 1.55], { round: 6 }); f.ball(eye, [x, y, z], [r * .8, r, r * .92], { round: 6 }) }) }
const teeth = (f: Smith, look: Paint, many: number, x: number, y: number, wide: number, long: number) => f.middle(() => { for (let k = 0; k < many; k++) { const a = many < 2 ? 0 : (k / (many - 1) - .5) * 1.8, h = long * (k % 2 ? .75 : 1.1); f.horn(look, [[x + Math.cos(a) * .015 - .015, y, Math.sin(a) * wide], [x + Math.cos(a) * .02 - .012, y + h, Math.sin(a) * wide]], .012, { round: 4 }) } })
/** A goblin's head: low skull, broad cheeks, a long nose that hangs, a jaw full of teeth. */
export function gob(t: Tailor, look: Paint, { ears = 1, eye = w.lamp(0xe8b43c), nose = 1, kind = 'long' as 'long' | 'droop' | 'point', bite = 5 } = {}) {
  t.on(HEAD, f => {
    shape(f, look, [[-.155, .17, .07, .085], [-.08, .18, .125, .145], [.03, .168, .128, .168], [.1, .14, .098, .142], [.142, .12, .058, .084]])
    f.horn(look, [[.115, .165, 0], [.13 + .075 * nose, .152, 0], [.125 + .13 * nose, .095, 0]], .04, { round: 6 }); f.block(look, [.112, .226, 0], [.07, .036, .22], { edge: .4, turn: [0, -.35, 0] }); eyes(f, eye, [.142, .188, .07], .024)
  }).on(JAW, f => { if (f.far < 2) shape(f, look, [[-.02, .065, .05, .1], [.07, .055, .042, .112], [.125, .055, .026, .078]], 8); teeth(f, w.ivory, bite, .13, .075, .075, .034) })
  return ears ? t.ears(look, kind, ears) : t
}
/** An orc or a troll: a heavy brow, small eyes under it, and a jaw that comes out further than the nose. */
export function brute(t: Tailor, look: Paint, { eye = w.lamp(0xd89a3c), tusk = .1, nose = .04, ears = .9, kind = 'point' as 'long' | 'droop' | 'point', at = 1 } = {}) {
  t.on(HEAD, f => {
    shape(f, look, [[-.14, .17, .07, .08], [-.06, .185, .12, .135], [.05, .175, .125, .145], [.12, .145, .088, .12], [.155, .125, .05, .08]])
    f.block(look, [.115, .222, 0], [.085, .052, .235], { edge: .4, turn: [0, -.24, 0] }); f.ball(look, [.15 + nose * .5, .14, 0], [.03 + nose, .034, .044], { round: 7, turn: [0, -.3, 0] }); eyes(f, eye, [.142, .182, .062], .02)
  }).on(JAW, f => { shape(f, look, [[-.05, .07, .06, .1], [.06, .055, .06, .125 * at], [.15 * at, .06, .036, .09 * at]], 9); if (tusk) f.both(() => f.horn(w.ivory, [[.14 * at, .07, .062], [.165 * at, .09 + tusk * .35, .082], [.152 * at, .08 + tusk, .088]], .026, { round: 6 })); teeth(f, w.ivory, 4, .15 * at, .078, .045, .026) })
  return ears ? t.ears(look, kind, ears) : t
}
/** A man's or a woman's face out of one piece. */
export function face(t: Tailor, look: Paint, { eye = w.plain(0x1c1612), brow, nose = .036, ears = true, slim = 1 }: { eye?: Paint; brow?: Paint; nose?: number; ears?: boolean; slim?: number } = {}) {
  t.on(HEAD, f => {
    shape(f, look, [[-.15, .175, .06, .06], [-.08, .185, .128, .125 * slim], [.03, .18, .142, .145 * slim], [.105, .15, .108, .112 * slim], [.146, .14, .06, .07 * slim]])
    f.ball(look, [.158, .143, 0], [nose, .03, .021], { round: 6, turn: [0, -.4, 0] }); eyes(f, eye, [.143, .182, .052], .017, w.plain(0xe6dcd0)); if (brow) f.both(() => f.block(brow, [.146, .214, .054], [.02, .014, .058], { edge: .2, turn: [0, 0, .08] })); if (ears) f.both(() => f.ball(look, [-.005, .165, .14 * slim], [.026, .042, .018], { round: 5 }))
  })
  return t.on(JAW, f => { if (f.far < 2) shape(f, look, [[-.02, .07, .045, .085 * slim], [.07, .062, .046, .088 * slim], [.128, .066, .03, .052 * slim]], 8) })
}
/** A bare skull with something alight in it. */
export function deathHead(t: Tailor, look: Paint, eye: Paint, { jaw = true, cracked = true } = {}) {
  t.on(HEAD, f => {
    shape(f, look, [[-.155, .185, .06, .06], [-.09, .195, .125, .12], [.02, .2, .138, .14], [.09, .175, .1, .115], [.125, .13, .066, .075], [.15, .095, .036, .05]]); f.block(ink, [.152, .125, 0], [.022, .036, .03], { edge: 0, taper: [1, .3] })
    if (f.far) { gaze(f, ink, [.158, .172, .054], .04, .04); if (f.far < 2) gaze(f, eye, [.164, .17, .052], .018, .018) } f.both(() => { f.fine(() => { f.ball(ink, [.108, .172, .054], [.05, .04, .04], { round: 7 }); f.ball(eye, [.142, .17, .054], [.014, .017, .017], { round: 5 }) }); f.middle(() => f.ball(look, [.06, .125, .1], [.055, .022, .026], { round: 5 })) }); f.fine(() => { f.block(ivoryTeeth, [.142, .074, 0], [.02, .022, .075], { edge: .2 }); if (cracked) f.block(ink, [.04, .322, .045], [.1, .012, .008], { edge: 0, turn: [.7, -.25, 0] }) })
  })
  return jaw ? t.on(JAW, f => { shape(f, look, [[-.02, .055, .03, .075], [.07, .03, .024, .074], [.135, .032, .022, .044]], 8); f.fine(() => f.block(ivoryTeeth, [.13, .058, 0], [.02, .02, .07], { edge: .2 })) }) : t
}
const ivoryTeeth = w.bone(0xe4dcc4)
/** Two lights in the dark of a hood. */
export const darkFace = (t: Tailor, eye: Paint, { r = .02, wide = .055, deep = .118, y = .17 } = {}) => t.on(HEAD, f => { f.ball(ink, [.035, .16, 0], f.far ? [.12, .135, .122] : [.13, .155, .135], { round: 9 }); if (f.far) gaze(f, eye, [deep + .06, y, wide], r * .8, r * 1.3, .25); else f.both(() => f.ball(eye, [deep + .035, y, wide], [r * .7, r * .72, r * 1.25], { round: 6, turn: [0, 0, -.25] })) })

/** Hair or feathers that stand up in one line over the head: a comb close by, one piece from afar. */
export const comb = (t: Tailor, look: Paint, { high = .17, from = .45, to = 2.5, many = 7, lean = .05, wide = .055 } = {}) => t.on(HEAD, f => {
  const at = (a: number, r: number): [number, number] => [Math.cos(a) * r * .92 - .01, .17 + Math.sin(a) * r]
  // From afar one piece with teeth: a smooth one looks like a plank on the head.
  if (f.far) { const row = (n: number, r: (k: number) => number): [number, number][] => Array.from({ length: n + 1 }, (_, k) => { const [x, y] = at(from + (to - from) * k / n, r(k)); return [r(k) > .18 ? x - lean : x, y] }), n = f.far > 1 ? 4 : 8; f.plate(look, [0, 0, 0], [...row(3, () => .16), ...row(n, k => .185 + high * (k % 2 ? .95 : .3)).reverse()], .042); return }
  for (let k = 0; k < many; k++) { const a = from + (to - from) * k / (many - 1), h = high * (.8 + .2 * Math.sin(k / (many - 1) * PI)), [x, y] = at(a, .16), [u, v] = at(a, .18 + h); for (const z of [-.016, .016]) f.blade(look, [x, y, z], [u - lean, v, z * .4], wide, .35) }
})

/** A thick brush of horsehair along the middle of a helmet. */
export const brush = (t: Tailor, look: Paint, { high = .13, from = .75, to = 2.95, thick = .055, r = .185 } = {}) => t.on(HEAD, f => { const n = f.far ? 4 : 8, row = Array.from({ length: n + 1 }, (_, k) => from + (to - from) * k / n), at = (a: number, d: number): [number, number] => [Math.cos(a) * d - .004, .175 + Math.sin(a) * d * 1.03]; f.plate(look, [0, 0, 0], [...row.map(a => at(a, r)), ...row.reverse().map((a, k) => at(a, r + high * (.72 + .28 * Math.sin((k + .6) / (n + 1) * PI))))], thick, { edge: .4 }) })

// ---- what hangs on them ------------------------------------------------------------------------------------------------------
/** A small flag on the back, for those who have come through many battles. */
export const pennon = (t: Tailor, look: Paint, { tall = .62, long = .27, wide = .17, z = .1, top = gilt, lean = .1 } = {}) => t.on(PACK, f => f.at([-.05, -.12, z], [0, 0, lean], () => { f.rod(w.oak, [0, -.1, 0], .012, .01, tall + .1, { round: 5 }); f.fine(() => f.rod(w.oak, [0, tall - .015, -wide - .01], .007, .007, wide + .02, { round: 4, turn: [0, 0, PI / 2] })); f.drape(look, [0, tall - .02, -wide * .5], wide, long, { folds: 1, tails: 2, deep: .018 }); f.gem(top, [0, tall - .01, 0], .026, .085, { sides: 4, tip: .6 }) }))
/** A bulging sack with a string around its neck. */
export const sack = (f: Smith, look: Paint, [x, y, z]: Vec, r: number, string_: Paint = rope) => { f.turned(look, [x, y - r, z], [[0, 0], [r * .72, r * .12], [r * 1.02, r * .75], [r * .8, r * 1.4], [r * .3, r * 1.78], [r * .5, r * 2.12], [0, r * 2.02]], { round: 9 }); band(f, string_, [x, y + r * .78, z], r * .32, r * .2, { round: 7, thick: r * .08 }) }
/** Rags, furs or feathers that hang down side by side from a line. They stand off a little, `out`, so that the light falls on their outside. */
export const fringe = (f: Smith, look: Paint, from: Vec, to: Vec, many: number, long: number, wide: number, out?: Vec) => { for (let k = 0; k < many; k++) { const u = many < 2 ? .5 : k / (many - 1), at: Vec = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u], l = long * (.82 + .36 * ((k * 5) % 7) / 7), d = Math.hypot(at[0], at[2]) || 1, [x, , z] = out ?? [at[0] / d * .3, 0, at[2] / d * .3]; f.blade(look, at, [at[0] + x * l, at[1] - l, at[2] + z * l], wide, .45) } return f }
/** Teeth, claws or beads on a string around the neck. */
export const necklace = (t: Tailor, look: Paint, { many = 7, long = .06, r = .78, y = .8, string_ = rope } = {}) => t.on(CHEST, f => { const R = t.l.shoulder[2] * r * t.girth, h = t.l.shoulder[1] * y; f.at([R * .1, h, 0], [0, -.42, 0], () => { band(f, string_, [0, 0, 0], R - .008, .03, { round: 12 }); f.middle(() => { for (let k = 0; k < many; k++) { const a = (k / (many - 1) - .5) * 2.1, x = Math.cos(a) * R, z = Math.sin(a) * R; f.horn(look, [[x, .005, z], [x * 1.08 + .012, -long * .55, z * 1.08], [x * 1.06, -long, z * 1.06]], .017, { round: 5 }) } }) }) })
/** A tail behind the hips: along a curve, with something at its end. */
export const tail = (t: Tailor, look: Paint, path: readonly Vec[], r: number, end?: (f: Smith, at: Vec) => void) => t.on(TAIL, f => { f.bent(look, path, path.map((_, k) => r * (1 - .72 * k / (path.length - 1))), { round: 6 }); end?.(f, path[path.length - 1]) })
export const hipsOf = (t: Tailor) => t.l.shoulder[2] * .8 * t.girth
export { ARM, CHEST, FOOT, HAND, HEAD, HIPS, JAW, LEG, PACK, SHIN, TAIL }
export { OFF, PROP } from '../moves'
