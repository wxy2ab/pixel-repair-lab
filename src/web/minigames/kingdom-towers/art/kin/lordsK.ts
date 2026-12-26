// The lord of the last chapter, who has broken more kingdoms than there are left. He wears their crowns at his belt, and the two beasts
// on his shoulders are no ornaments: once his armour bursts they are the heads beside his own, and his sword flies in four pieces.
import type { Model } from '../../scene/cast'
import { creature, type Creature } from '../creatures'
import type { Kin } from '../kin'
import { type Body, type Build, CHEST, clamp, type ClipName, ease, HAND, HAND_L, HEAD, HIPS, JAW, LEG, lerp, OFF, plus, PROP, type Quat, SHIN, spun, STRIKE, turn, wave } from '../moves'
import { Tamer } from '../pelt'
import * as w from '../wear'
import type { Paint, Smith, Vec } from '../wear'
import { brawn, crack, lame, MUSCLES, PI, tooth } from './bossBody'
import { bands, brushed, cut, edge, fang, glare, horned, laid, type Lump, mould, plated, rise, rivets, speck, type Stroke, teeth, two } from './bossFlesh'
import { also, BELLY, bends, between, blow, boss, CAP, facing, free, giant, hung, joins, limber, onProp, spell, type Stand, strung, swell, tread } from './bossKit'
import { Loom, pin, sail, type Solid, solids, tongues } from './loom'
import { sized } from './tack'

type Prop = Stand['prop']
const TAU = PI * 2, mid = (a: Vec, b: Vec, u: number): Vec => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]
const plate = w.metal(0x574c5c, 0x6e6272), deep = w.metal(0x3b343f, 0x4b434f), gold = w.metal(0xa8833f, 0xc7a25a), under = w.leather(0x2a2529), crimson = w.cloth(0x6c2824, 0x7d352c), lining = w.cloth(0x3c2022), hem = w.cloth(0x97763f)
const ember = w.lamp(0xc9582a), blaze = w.lamp(0xdc9040), violet = w.lamp(0x8268b4), pale = w.lamp(0xb09cd0), ivory = w.bone(0xcbb894), red = w.bone(0x6d322c), HORN = { tip: 0xd8c8a0, root: 0x331a1a }
/** Black steel with a violet sheen, paler wherever a sword has met it. */
const forged: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .06); return s > .35 ? [0x928894, (s - .35) * 1.3] : n[1] < -.4 ? .72 : s < -.4 ? .8 : undefined }

// ---- what both of his bodies have ----------------------------------------------------------------------------------
/** The face of a beast, `k` times as large as one that is as long as a forearm: brows, a snout, eyes that burn, and a row of fangs. It looks ahead, and its spot is where the neck ends. */
function maw(f: Smith, k: number, look: Paint, o: { brow: Paint; glow: Paint; heart: Paint; stroke?: Stroke; rings?: number; round?: number; fangs?: number }) {
  const v = (x: number, y: number, z: number): Vec => [x * k, y * k, z * k], l = (at: Vec, r: Vec | number, to?: Vec, end?: number, soft?: number): Lump => ({ at: v(...at), r: typeof r === 'number' ? r * k : v(...r), ...(to ? { to: v(...to), end: end! * k } : {}), ...(soft ? { k: soft * k } : {}) })
  mould(f, look, [l([.04, .06, 0], [.13, .11, .118]), l([.1, .04, 0], .092, [.29, .012, 0], .062), two(l([.175, .108, .02], .026, [.03, .135, .105], .034, .03)), two(l([.09, .005, .082], [.075, .06, .042])), l([.315, .045, 0], [.034, .03, .044]), l([.2, .085, 0], [.09, .022, .024]), two(cut(l([.165, .076, .068], [.05, .022, .036], undefined, undefined, .02))), two(cut(l([.345, .045, .02], [.02, .013, .011], undefined, undefined, .01))), cut(l([.24, -.135, 0], [.28, .1, .2], undefined, undefined, .02))],
    { from: v(-.04, .06, 0), to: v(.27, .02, 0), rings: o.rings ?? 13, round: o.round ?? 15, caps: [.14, .1], soft: .035 * k, fold: .03 * k, dark: .7, stroke: o.stroke })
  for (const s of [1, -1]) {
    glare(f, v(.132, .079, .068 * s), .034 * k, o.glow, o.heart, -.45 * s)
    f.middle(() => { f.bent(o.brow, [v(.2, .118, .018 * s), v(.14, .14, .06 * s), v(.05, .165, .112 * s), v(-.05, .2, .15 * s)], [.018 * k, .024 * k, .022 * k, .004 * k], { round: 5, flat: .8 }) })
    fang(f, tooth, v(.27, .0, .042 * s), v(.285, -.105, .046 * s), .02 * k, { sides: 5 })
  }
  if (o.fangs !== 0) teeth(f, tooth, v(.315, -.018, 0), [.2 * k, .054 * k], o.fangs ?? 8, .042 * k, { down: true, seed: 4, spread: 1.05 })
}
/** A crown: a band, points around it, the one over the forehead with a stone. What is left of a kingdom hangs at his belt. */
function crown(f: Smith, r: number, many: number, { tall = r * .9, band = r * .42, round = 9, wide = 1, stones = 1 }: { tall?: number; band?: number; round?: number; wide?: number; stones?: number } = {}) {
  f.turned(gold, [0, 0, 0], [[r * .9, r * .02], [r, 0], [r * 1.1, band], [r * .98, band]], { round, wide, crease: 3 }); f.fine(() => { if (round > 11) for (const [y, q] of [[r * .05, 1.01], [band, 1.1]]) edge(f, gold, [0, y, 0], r * q, r * .06, { round, wide }) })
  f.around(many, 1, ([c, , z], _, k) => fang(f, gold, [c * r * 1.03, band * .9, z * r * 1.03 * wide], [c * r * 1.2, band + tall * (k === 0 ? 1.25 : k % 2 ? .75 : 1), z * r * 1.2 * wide], r * 2.6 / many, { sides: 4, flat: .45, up: [c, 0, z] }))
  for (let k = 0; k < stones; k++) { const a = (k - (stones - 1) / 2) * TAU / many, c = Math.cos(a), z = Math.sin(a); fang(f, ember, [c * r * .98, band * .52, z * r * .98 * wide], [c * r * 1.22, band * .55, z * r * 1.22 * wide], r * (k * 2 + 1 === stones ? .24 : .15), { sides: 5 }) }
}
/** Two horns that go out to the sides, then up, and turn in again. */
const HORNS: readonly Vec[] = [[-.01, .2, .085], [-.05, .235, .23], [-.055, .335, .37], [.0, .47, .42], [.09, .6, .36]]
const crest = (f: Smith, k: number, thick = .07) => f.both(() => horned(f, red, HORNS.map(([x, y, z]): Vec => [x * k, y * k, z * k]), thick * k, { ...HORN, many: f.far > 1 ? 5 : f.far ? 7 : 10, round: 7, ribs: .13, blunt: .7 }))

// ---- the sword that is four --------------------------------------------------------------------------------------------
const CUT = [.31, .6, .87, 1.14] as const
/** Its pieces, each about its own middle: the first one sits in the guard, the last one is the point. */
const PIECES: readonly (readonly [number, number][])[] = [[[-.15, .07], [-.09, .11], [.11, .132], [.18, 0], [.11, -.132], [-.09, -.11], [-.15, -.07]], [[-.15, .138], [.1, .152], [.17, 0], [.1, -.152], [-.15, -.138], [-.08, 0]], [[-.145, .158], [.09, .176], [.165, 0], [.09, -.176], [-.145, -.158], [-.075, 0]], [[-.155, .182], [-.02, .16], [.23, 0], [-.02, -.16], [-.155, -.182], [-.08, 0]]]
function shard(f: Smith, k: number, glow: Paint, heart: Paint) {
  const line = PIECES[k]; f.plate(deep, [0, 0, 0], line, .05, { edge: .3 }); f.middle(() => f.plate(gold, [0, 0, 0], line.map(([x, y]): [number, number] => [x + (y ? 0 : x > 0 ? .012 : -.012), y * 1.09]), .026, { sharp: true, edge: .2 }))
  f.plate(glow, [.01, 0, 0], [[-.06, 0], [.0, .048], [.09, 0], [.0, -.048]], .064, { edge: .1 }); f.fine(() => { f.plate(heart, [.01, 0, 0], [[-.03, 0], [.0, .024], [.05, 0], [.0, -.024]], .07, { edge: 0 }); for (const s of [1, -1]) for (const z of [1, -1]) if (k % 2) f.bent(gold, [[-.09, .05 * s, .026 * z], [0, .075 * s, .027 * z], [.08, .06 * s, .026 * z]], [.004, .008, .003], { round: 3 }) })
}

const NONE: Vec = [0, 0, 0]
type Flight = [much: number, to: Vec, way: Quat]
/** Four seals: the pieces hang over his head, turn there, and all come down at once, points first. */
const seal = (k: number, t: number, x: number): Flight => { const a = k * PI / 2 + .8 + t * 5, down = clamp((t - .42) / .07) ** 2; return [swell(t, .06, .3, .76, .97), mid([.1 + Math.cos(a) * .72, 2.25, Math.sin(a) * .72], [x + (k > 1 ? .42 : -.15), .22, (k % 2 ? 1 : -1) * (k > 1 ? .5 : .85)], down), turn(a * (1 - down) + down * k, -PI / 2 + (1 - down) * .2)] }
/** Around him, points up. */
const ring = (k: number, t: number, r: number, high: number): Flight => { const a = (t + k / 4) * TAU; return [1, [.12 + Math.cos(a) * r, high + .07 * wave(t * 2 + k * .3), Math.sin(a) * r], turn(a + PI / 2, PI / 2 - .12, PI / 2)] }
const shattered = (k: number, t: number): Flight => { const u = ease(clamp((t - .3 - k * .04) / .34)), [x, z] = [[.75, 1.25], [1.35, .75], [1.6, -.35], [.7, -1.2]][k]; return [u, [x, .04 + Math.sin(u * PI) * .5, z], turn(k * 1.7 + .4, 0, PI / 2 + .1)] }

// ---- the crusher of kingdoms --------------------------------------------------------------------------------------------
const MAN: Build = { carry: 'great', hip: .76, wide: .135, thigh: .345, shin: .315, ankle: .1, waist: .13, shoulder: [0, .385, .35], neck: [.05, .35, 0], arm: .31, fore: .3, hunch: .04, feet: [.42, .32] }
const H = .66, L = .61, S = .35, LOW: Prop = [.44, -.52, 1.12, .3, .3, 0], claw: Vec = [.6, -.22, -1.2]
/** Something that stands in the ground does not breathe with him. */
const stuck = (s: Stand, x: number, y: number, z: number, yaw: number, pitch: number, roll: number): Prop => [x - s.hips[0] * H / L, y - s.hips[1] * H / L, z - s.hips[2] * H / S, yaw, pitch, roll]
const manRig = giant(MAN, {
  lie: [.3, .32], pace: { long: .98, sway: .05, twist: .2, lean: .05, sink: .055 },
  // He is too proud to carry it: the sword goes behind him and leaves a furrow in the road.
  rest: s => { s.prop = [-.08, -.86, 1.38, -.1, PI + .52, 0]; s.rh = onProp(); s.lh = free([.14, -.82, -1.42]) },
  ready: (s, t) => { s.prop = [...LOW] as Prop; s.prop[4] += wave(t) * .05; s.prop[1] += wave(t, .1) * .03; s.rh = onProp(); s.lh = free([claw[0], claw[1] + wave(t, .4) * .05, claw[2]]) },
  // The sword stands beside him. Over his other hand hangs the crown of the last kingdom, and he looks at it from time to time.
  idle: (s, t) => { const k = swell(t, .54, .62, .76, .88); s.prop = stuck(s, .34, -.36, 1.86, .12, -PI / 2, PI / 2 - .1); s.rh = onProp([-.02, 0, 0]); s.rp = [-.5, -.2, 1]; s.off = [.86, .1 + .02 * wave(t * 2) + .14 * k, -1.02, t * TAU, 0, .05]; s.lh = free([.56, -.34 + .12 * k, -1.06]); s.lp = [-.3, -1, -.35]; s.chest[1] += .05; s.head[1] += .03 - .16 * k; s.head[0] -= .1 * k },
  run: s => { s.prop = [.2, -.45, 1.5, -.35, 2.4, 0]; s.rh = onProp(); s.jaw = .5 },
  acts: {
    // From behind him, over his head and down into the ground: whatever stood there is part of it now.
    hit: blow({ prop: [LOW, [-.3, .95, .55, .1, 2.6, 0], [1.02, -.34, .1, 0, -.24, 0], [.96, -.72, .05, 0, -.36, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .1, .05, .16, .1, 0], [.46, -.2, 0, -.06, -.12, 0], [.48, -.42, 0, -.1, -.18, 0]], chest: [[.15, 0, 0], [.45, .42, .05], [-.05, -.36, 0], [-.1, -.55, 0]], head: [[0, 0, 0], [-.1, 0, 0], [0, .08, 0], [0, .2, 0]], jaw: [[.1], [.4], [1], [.6]] }, (s, t) => { joins(s, -.12, swell(t, .06, .22, .72, .92)); tread(s, t, { long: .58, high: .32 }) }),
    // Once around with the flat of it, as others sweep a table.
    hit2: blow({ prop: [LOW, [-.3, -.18, 1.6, 2.55, .12, 1.5], [.92, -.42, .3, .2, -.1, 1.5], [.1, .1, -1.5, -2.35, .3, 1.5]], hips: [[0, 0, 0, 0, 0, 0], [-.2, -.12, .1, .55, 0, .05], [.4, -.22, 0, -.35, 0, 0], [.36, -.14, -.12, -.9, 0, -.06]], chest: [[.15, 0, 0], [1.0, .05, .08], [-.2, -.2, 0], [-1.0, -.02, -.08]], lh: [claw, [.62, -.2, -.85], [-.15, -.2, -1.8], [-.4, -.3, -1.85]], jaw: [[.1], [.3], [.95], [.5]] }, (s, t) => tread(s, t, { long: .55, high: .22 })),
    // He jumps, as heavy as he is, and the sword arrives first.
    hit3: blow({ prop: [LOW, [-.12, 1.1, .25, 0, 2.35, 0], [.95, -.62, .05, 0, -.5, 0], [.9, -.86, .05, 0, -.62, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.05, .62, 0, 0, .16, 0], [.42, -.36, 0, 0, -.2, 0], [.44, -.52, 0, 0, -.26, 0]], chest: [[.15, 0, 0], [.05, .5, 0], [0, -.42, 0], [0, -.6, 0]], head: [[0, 0, 0], [0, .1, 0], [0, .2, 0], [0, .35, 0]], right: [[-.36, 0, .48, 0, .5], [-.5, .62, .5, -.7, .3], [-.44, 0, .52, 0, .4], [-.44, 0, .52, 0, .4]], left: [[.36, 0, -.46, 0, -.14], [.12, .74, -.46, -.7, 0], [.6, 0, -.48, 0, -.1], [.6, 0, -.48, 0, -.1]], jaw: [[.1], [.9], [1], [.7]] }, (s, t) => joins(s, -.12, swell(t, .06, .2, .74, .94))),
    // Four pieces, four seals: they hang over him, and they come down where he points.
    cast: spell({ prop: [LOW, [.5, -.4, .7, .2, .5, 0], [.02, .98, .85, 0, 1.6, 0], [1.0, .1, .5, 0, -.35, 0], [.96, -.1, .55, 0, -.5, 0]], lh: [claw, [.45, -.45, -.8], [.05, .95, -1.05], [1.0, .1, -.6], [.9, -.15, -.7]], hips: [[0, 0, 0, 0, 0, 0], [.04, -.26, 0, 0, -.08, 0], [-.14, .1, 0, 0, .1, 0], [.3, -.18, 0, 0, -.1, 0], [.32, -.28, 0, 0, -.12, 0]], chest: [[.15, 0, 0], [.1, -.36, 0], [0, .42, 0], [0, -.28, 0], [0, -.36, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .4, 0], [0, .05, 0], [0, .2, 0]], jaw: [[.1], [.1], [1], [1], [.5]] }, (s, t) => tread(s, t, { long: .5, high: .26, at: .51 })),
    // The pieces go around him, and what is left of the sword stands in the air.
    channel: [(s, t) => { const a = wave(t); s.hips[1] += .02 + a * .02; s.chest[1] = .2 + a * .05; s.head[1] = .3 + a * .05; s.jaw = .3 + .2 * a; s.prop = [1.05, .32 + a * .05, 0, 0, -PI / 2, t * TAU]; s.rh = free([.42, .12 + a * .06, 1.55]); s.lh = free([.42, .12 + a * .06, -1.55]); s.rp = [-.4, -.7, .8]; s.lp = [-.4, -.7, -.8] }, 40, 2],
  },
})
const own = solids(MAN, 1.35), hall = new Loom(manRig)
const brands = hall.mover(4, true, (pose: Body, first: number, t: number, clip: ClipName) => {
  for (let k = 0; k < 4; k++) {
    const b = first + k; pose.hang(b, PROP, [CUT[k], 0, 0], turn(0)); const [u, to, way] = clip === 'cast' ? seal(k, t, 1.3) : clip === 'channel' ? ring(k, t, 1.02, 1.32) : clip.startsWith('die') ? shattered(k, t) : [0, NONE, turn(0)] as const
    if (u > 0) pose.put(b, mid(pose.spot(b, [0, 0, 0]), to, u), between(pose.turned(b), way, u))
  }
})
const cloak = hall.net({ on: CHEST, across: 7, down: 7, stiff: [.12, .012], over: [...own.legs, [CHEST, [-.06, .3, -.1], HIPS, [-.02, 0, 0], .24], [CHEST, [-.06, .3, .1], HIPS, [-.02, 0, 0], .24]], off: .05, way: [-1, 0, 0], at: (u, v) => [-.22 - .13 * Math.sin(Math.min(1, v * 1.6) * 1.57) - .16 * v * v + .13 * u * u, .39 - 1.2 * v, u * (.29 + .17 * v)] })
const front = hall.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: own.legs, off: .04, way: [1, 0, 0], at: (u, v) => [.2 + .04 * v - .03 * u * u, -.07 - .5 * v, u * (.105 + .02 * v)] })
const spoils = ([[.09, .24], [.05, -.245]] as const).map(([x, z], k) => hall.net({ on: HIPS, across: 1, down: 2, stiff: [.2, .03], over: own.legs, off: .045, at: (_, v) => [x, .0 - (.17 + (k % 2) * .05) * v, z] }))
const BREAST: Lump[] = [{ at: [.0, .18, 0], r: [.195, .235, .26] }, two({ at: [.115, .255, .115], r: [.105, .105, .145], turn: [0, -.12, .1] }), { at: [.17, .35, 0], r: .03, to: [.23, .04, 0], end: .022, k: .03 }, two({ at: [-.03, .37, .17], r: [.13, .09, .15] }), { at: [-.09, .3, 0], r: [.15, .17, .2] }, two({ at: [-.09, .14, .13], r: [.11, .16, .11] })]
const man = boss('lord20a', MAN, hall.rig(), t => {
  const { f, l } = t
  t.on(HIPS, () => mould(f, under, [{ at: [0, 0, 0], r: [.165, .14, .19] }], { from: [0, 0, 0], rings: 4, round: 11 }))
  // His belly is a furnace door: between the rings one sees what burns behind it.
  t.on(BELLY, () => { f.turned(ember, [.01, .01, 0], [[.166, -.12], [.18, .1]], { round: 11, wide: 1.12 }); for (let k = 0; k < 3; k++) { const y = -.07 + k * .085, r = .175 + k * .008; f.turned(plate, [.01, y, 0], [[r * .92, -.052], [r * 1.05, -.04], [r * .98, .034], [r * .93, .036]], { round: 11, wide: 1.12, crease: 3 }); f.fine(() => edge(f, gold, [.01, y - .042, 0], r * 1.06, .009, { round: 11, wide: 1.12 })) } })
  t.on(CHEST, () => {
    mould(f, plate, BREAST, { from: [-.01, .06, 0], to: [-.0, .27, 0], rings: 11, round: 18, soft: .035, stroke: forged, fold: .04, dark: .5, part: [.12, 1] })
    f.turned(deep, [.0, .41, 0], [[.18, -.05], [.165, .0], [.155, .07], [.172, .1], [.15, .095]], { round: 11, crease: 2 }); f.fine(() => edge(f, gold, [.0, .508, 0], .168, .011, { round: 11 }))
    // The heart he has taken from the last king of fire, in a setting of gold.
    f.at([.232, .215, 0], [-PI / 2, 0, 0], () => { f.plate(gold, [0, 0, 0], [[0, -.15], [.105, 0], [0, .15], [-.105, 0]], .06, { edge: .4 }); f.plate(deep, [0, 0, .01], [[0, -.112], [.078, 0], [0, .112], [-.078, 0]], .062, { edge: .2 }) }); f.keep(() => f.gem(ember, [.225, .215, 0], .062, .1, { sides: 4, turn: [0, -PI / 2, 0], tip: .55, foot: 0, wide: 1.4 })); f.fine(() => f.gem(blaze, [.24, .215, 0], .034, .1, { sides: 4, turn: [0, -PI / 2, 0], tip: .5, foot: 0, wide: 1.4 }))
    f.both(() => { f.fine(() => { for (const [path, r] of [[[[.2, .39, .03], [.22, .33, .13], [.12, .37, .25]], .012], [[[.24, .1, .03], [.21, .15, .14], [.1, .16, .24]], .012], [[[.22, .3, .1], [.22, .22, .14], [.21, .15, .12]], .009]] as [Vec[], number][]) f.bent(gold, laid(BREAST, .035, path, .004), path.map(() => r), { round: 5, flat: .7 }) }); f.fine(() => { crack(f, ember, BREAST, .035, [[.24, .13, .05], [.2, .06, .09], [.17, .02, .14]], .007, 4); crack(f, ember, BREAST, .035, [[.22, .3, .06], [.18, .35, .1], [.13, .4, .11]], .007, 4) }) })
    f.middle(() => { for (let k = 0; k < 4; k++) f.both(s => { if (k || !s) fang(f, red, [-.18, .42 - k * .07, k ? .07 * k : 0], [-.34 + k * .03, .58 - k * .11, k * .1], .034, { sides: 5, by: [-.27 + k * .02, .45 - k * .08, k * .09] }) }) })
  })
  t.on(HEAD, () => {
    // A long face that has never been contradicted.
    const skull: Lump[] = [{ at: [-.02, .17, 0], r: [.128, .14, .116] }, two({ at: [.135, .188, .008], r: .026, to: [.05, .235, .108], end: .032, k: .02 }), { at: [.095, .12, 0], r: [.055, .075, .056] }, { at: [.128, .185, 0], r: .015, to: [.17, .118, 0], end: .022, k: .02 }, two({ at: [.092, .12, .062], r: .028, to: [.0, .145, .11], end: .024, k: .02 }), two({ at: [.14, .068, .012], r: .018, to: [.09, .055, .066], end: .012, k: .015 }), two(cut({ at: [.138, .165, .052], r: [.05, .02, .034], turn: [0, 0, .5], k: .012 })), two(cut({ at: [.105, .085, .078], r: [.045, .035, .026], k: .015 }))]
    mould(f, w.skin(0x7a6a72, 0x8a7a80), skull, { from: [0, .14, 0], rings: 13, round: 17, front: .52, soft: .024, fold: .026, dark: .68, stroke: (p, n) => n[1] < -.4 ? .7 : speck(p[0], p[1], p[2], .04) > .4 ? 1.15 : undefined }); f.both(() => glare(f, [.104, .166, .05], .031, blaze, w.lamp(0xe8c880), -.5))
    f.at([-.012, .235, 0], [0, .08, 0], () => { crown(f, .137, 8, { tall: .155, band: .055, wide: .93, round: 12, stones: 3 }); f.ball(deep, [0, .02, 0], [.13, .11, .122], { round: 8, from: .5 }) }); crest(f, 1); f.both(() => f.turned(gold, [-.03, .215, .16], [[.066, -.022], [.079, 0], [.066, .022]], { round: 10, turn: [0, .15, 1.4], crease: 3 }))
    f.both(() => f.bent(w.matt(0x9a9192), [[.17, .076, .008], [.158, .058, .05], [.125, .0, .092], [.135, -.1, .1]], [.016, .022, .018, .003], { round: 5 })); f.middle(() => f.both(() => f.bent(w.matt(0x8f8688), [[.16, .205, .018], [.135, .232, .06], [.07, .262, .115]], [.012, .02, .004], { round: 4 })))
  }).on(JAW, () => {
    // His beard burns at its ends, and it never gets any shorter.
    mould(f, w.skin(0x6f6068), [{ at: [.05, .02, 0], r: [.1, .05, .08] }, { at: [.12, .005, 0], r: [.045, .045, .045] }, cut({ at: [.12, .072, 0], r: [.09, .03, .052], k: .012 })], { from: [.04, .0, 0], rings: 6, round: 11, front: .3, soft: .022 }); f.ball(ember, [.09, .035, 0], [.062, .01, .04], { round: 7 }); f.both(() => { fang(f, ivory, [.14, .02, .04], [.165, .15, .062], .021, { sides: 6, by: [.18, .08, .062] }); f.fine(() => fang(f, ivory, [.15, .025, .018], [.165, .07, .02], .011)) })
    const beard = w.matt(0x8f8688), end = w.matt(0x9a5a3c); for (const [z, long, x, r] of [[0, .32, .035, 1.15], [.055, .24, .015, 1], [-.055, .24, .015, 1]] as const) { const path: Vec[] = [[.08 + x, .01, z * .8], [.135 + x, -long * .35, z * 1.2], [.115 + x, -long * .7, z], [.15 + x, -long, z * .6]]; f.bent(beard, path, [.04 * r, .048 * r, .03 * r, .006], { round: 6, flat: .8 }); f.fine(() => { f.bent(end, path.slice(2).map(([a, b, c]): Vec => [a, b - .004, c]), [.026 * r, .003], { round: 5 }); if (!z) edge(f, gold, [.12 + x, -long * .64, z], .036, .012, { round: 8, tall: 1.6 }) }) }
  })
  brawn(t, { arm: under, fore: plate, hand: deep, leg: deep, shin: plate, foot: deep, r: .1, q: .1, h: .094, R: .125, Q: .1, less: .56, hands: ['fist', 'claws'], claw: .12, feet: 'claws', long: .28, broad: .115, nail: ivory, toes: 3, stroke: forged })
  // The beasts on his shoulders. The right one is angry, the left one is hungry.
  t.pair(CAP, (_, side) => {
    f.at([0, .02, .01], [0, 0, .5], () => { f.ball(deep, [0, .0, 0], [.17, .15, .16], { round: 10, from: .42 }); edge(f, gold, [0, -.03, 0], .172, .014, { round: 10 }) })
    f.at([.03, .075, .03], [.95, -.42, 0], () => { maw(f, .8, plate, { brow: gold, glow: side ? violet : ember, heart: side ? pale : blaze, stroke: forged, rings: 9, round: 11, fangs: 5 }); for (const s of [1, -1]) horned(f, red, [[-.0, .11, .07 * s], [-.08, .16, .12 * s], [-.12, .25, .13 * s], [-.07, .33, .1 * s]], .036, { ...HORN, many: 6, round: 6 }); f.middle(() => fang(f, gold, [.08, .12, 0], [-.02, .24, 0], .03, { sides: 5 })) })
  })
  t.pair([HAND_L - 3, HAND_L - 1], () => { f.turned(plate, [0, -.2, 0], [[.1, -.06], [.115, -.048], [.1, .05]], { round: 8, crease: 3 }) })
  t.pair(HAND, () => { f.turned(plate, [0, 0, 0], [[.076, -.27], [.092, -.25], [.12, -.05], [.142, .02], [.122, .022]], { round: 9, crease: 2 }); edge(f, gold, [0, .016, 0], .14, .013, { round: 9 }); f.fine(() => edge(f, gold, [0, -.25, 0], .092, .01, { round: 9 })); for (let k = 0; k < 2; k++) fang(f, red, [.1 - k * .01, -.05 - k * .09, 0], [.2 - k * .03, .03 - k * .09, 0], .032 - k * .005, { sides: 5 }) })
  t.pair(LEG, () => { lame(f, plate, gold, [[.13, .03], [.145, -.06], [.128, -.24]], -.2, .3, { round: 6, narrow: .25, rim: .009, point: .03 }); lame(f, deep, gold, [[.14, .08], [.175, .0], [.182, -.13]], .08, .42, { round: 6, narrow: .2, rim: .011, point: .05 }) })
  t.pair(SHIN, () => { fang(f, plate, [.02, .0, 0], [.15, .03, 0], .1, { sides: 8, by: [.09, .01, 0], thick: .8 }); f.gem(ember, [.1, .02, 0], .036, .05, { sides: 4, turn: [0, -PI / 2, 0], tip: .5, foot: 0 }); edge(f, gold, [.04, -.05, 0], .092, .01, { round: 9 }); f.middle(() => f.bent(gold, [[.108, -.05, 0], [.1, -.14, 0], [.078, -.27, 0]], [.015, .012, .008], { round: 4 })); f.fine(() => edge(f, gold, [0, -l.shin + .02, 0], .085, .01, { round: 9 })) })
  t.on(HIPS, () => {
    f.turned(deep, [0, .035, 0], [[.175, -.05], [.206, -.04], [.2, .04], [.175, .05]], { round: 15, wide: 1.13, crease: 3 }); f.middle(() => edge(f, gold, [0, -.004, 0], .206, .011, { round: 13, wide: 1.13 })); rivets(f, gold, [0, .035, 0], .2, 10, .014, 1.13)
    f.at([.21, .02, 0], [-PI / 2, 0, 0], () => { f.plate(gold, [0, 0, 0], [[0, -.075], [.08, 0], [0, .075], [-.08, 0]], .04, { edge: .4 }) }); f.gem(ember, [.215, .02, 0], .036, .05, { sides: 4, turn: [0, -PI / 2, 0], tip: .5, foot: 0 })
    sail(f, crimson, front, { folds: 2, deep: .012, across: 6, down: 5, hem: tongues(3, .12), rim: hem, wide: .06, sides: .08, lining }); f.on(HIPS); f.at([-.02, .02, 0], () => { lame(f, plate, gold, [[.19, .0], [.215, -.1], [.22, -.2]], .4, .6, { round: 6, narrow: .2, rim: .009, point: .05, wide: 1.1 }) })
  })
  // Kings he has met.
  spoils.forEach((net, k) => { hung(f, net, 1, [k * .7, .25, .15], () => { crown(f, .06 - k * .004, 5 - (k === 1 ? 1 : 0), { round: 8 }) }) })
  t.on(CHEST, () => {
    sail(f, crimson, cloak, { folds: 3, deep: .034, across: 9, down: 6, hem: tongues(5, .13, false, .12), lining, rim: hem, wide: .035, lift: .012 }); f.on(CHEST)
    f.both(() => { f.bent(gold, laid(BREAST, .035, [[.15, .39, .1], [.03, .46, .17], [-.12, .42, .2]], .02), [.02, .026, .02], { round: 6 }); f.at([.16, .375, .13], () => { f.gem(gold, [0, 0, 0], .034, .04, { sides: 6, turn: [0, -PI / 2, 0], tip: .5, foot: 0 }) }) })
  })
  // On his cloak a crown, and a sword through it.
  const sign = w.cloth(0x97763f); pin(f, cloak, 0, .42, () => f.at([0, 0, 0], [PI / 2, 0, 0], () => f.middle(() => { f.plate(sign, [0, 0, 0], [[-.12, -.03], [-.14, .1], [-.07, .045], [0, .13], [.07, .045], [.14, .1], [.12, -.03]], .03, { edge: 0 }); f.plate(sign, [0, 0, 0], [[-.022, .24], [.022, .24], [.03, -.16], [0, -.26], [-.03, -.16]], .036, { edge: 0 }); f.plate(sign, [0, .2, 0], [[-.07, -.012], [.07, -.012], [.07, .014], [-.07, .014]], .036, { edge: 0 }) })), .03)
  t.on(PROP, () => {
    f.mark('base', [.34, 0, 0]).mark('tip', [1.32, 0, 0]).mark('flame', [.5, 0, 0]); f.bent(w.leather(0x54302a), [[-.22, 0, 0], [-.1, 0, 0], [.0, 0, 0], [.1, 0, 0]], [.02, .026, .026, .022], { round: 7 }); f.fine(() => { for (let k = 0; k < 4; k++) edge(f, gold, [-.17 + k * .06, 0, 0], .025, .008, { round: 6, turn: [0, -PI / 2 + .2, 0], tall: 1.6 }) }); f.gem(ember, [-.21, 0, 0], .042, .1, { sides: 6, turn: [0, PI / 2, 0], tip: .5, foot: .3 }); f.fine(() => f.around(4, .03, ([a, , b]) => fang(f, gold, [-.2, a, b], [-.3, a * 1.4, b * 1.4], .015, { by: [-.25, a * 2, b * 2], sides: 4 })))
    f.plate(ember, [0, 0, 0], [[.12, .034], [.6, .04], [1.1, .026], [1.24, 0], [1.1, -.026], [.6, -.04], [.12, -.034]], .034, { sharp: true, edge: .3 })
    f.turned(gold, [.1, 0, 0], [[.0, -.05], [.05, -.036], [.058, 0], [.05, .036], [0, .05]], { round: 8, turn: [0, -PI / 2, 0], crease: 2 }); for (const s of [1, -1]) { f.bent(gold, [[.1, .03 * s, 0], [.075, .12 * s, 0], [.1, .2 * s, 0], [.18, .25 * s, 0]], [.034, .034, .028, .004], { round: 6, flat: .8 }); f.fine(() => fang(f, gold, [.09, .13 * s, 0], [.02, .17 * s, 0], .02)) } f.gem(blaze, [.1, 0, -.064], .026, .128, { sides: 6, turn: [0, 0, PI / 2], tip: .2, foot: .2 })
  })
  for (let k = 0; k < 4; k++) { f.on(brands + k); shard(f, k, ember, blaze); f.mark('glow', [0, 0, 0]) }
  t.on(OFF, () => f.at([0, 0, 0], () => crown(f, .09, 7, { round: 10 })))
  t.on(HEAD, () => f.mark('mouth', [.16, .05, 0]).mark('muzzle', [.22, .06, 0]).mark('top', [0, .5, 0])); t.on(CHEST, () => f.mark('glow', [.34, .215, 0])); t.pair(CAP, () => f.mark('smoke', [.05, .12, .22])); t.on(HAND_L, () => f.mark('hand', [0, -l.fore - .12, 0]))
})
// ---- the threefold end ------------------------------------------------------------------------------------------------------
// He has gone down on all fours, and what was iron on his shoulders bites. Nothing of him is lost: the crown, the beard, the heart, the
// rings around his belly, the cloak; the pieces of the sword stand over his back like wings, and its burning core is his sting.
const BEAST: Creature = { high: .84, long: .5, neck: { at: [.08, .2, 0], parts: 3, long: .165, up: 1.02 }, tail: { at: [-.2, .07, 0], parts: 6, long: .14, up: .62 }, front: { at: [.06, -.06, .235], foot: [.64, .32], a: .36, b: .33, c: .2 }, hind: { at: [-.03, -.04, .17], foot: [-.16, .27], a: .37, b: .35, c: .25 }, gait: 'lumber', blows: ['claw', 'bite', 'rear'], cast: 'breath' }
const { rig: wild, bones: B } = creature(BEAST), LINK = .15, yawOf = (pose: Body, bone: number) => { const h = spun(pose.turned(bone), [1, 0, 0]); return [Math.atan2(h[2], h[0]), Math.asin(Math.max(-1, Math.min(1, h[1])))] as const }, away = (yaw: number, [x, y, z]: Vec): Vec => [x * Math.cos(yaw) - z * Math.sin(yaw), y, x * Math.sin(yaw) + z * Math.cos(yaw)]
const beastRig = also(wild, {
  // The old one in the middle has heard his neighbours quarrel for ages.
  idle: (pose, t) => { const k = swell(t, .5, .58, .72, .82); bends(pose, [B.HEAD, B.JAW], turn(.12 * wave(t * 3) * k, -.1 - .22 * k)) }, guard: pose => bends(pose, [B.HEAD, B.JAW], turn(0, -.05)),
  cast: (pose, t) => bends(pose, [B.HEAD, B.JAW], turn(0, .1 * swell(t, STRIKE, .5, .8, .95))),
}), lair = new Loom(beastRig)
/** Drawn back before a moment, and stretched out in it. */
const lunge = (t: number, at: number) => [swell(t, at - .27, at - .12, at - .08, at), swell(t, at - .08, at, at + .1, at + .32)] as const
const heads = lair.mover(10, true, (pose, first, t, clip) => {
  const [face, tilt] = yawOf(pose, B.CHEST), dies = clip.startsWith('die')
  for (const side of [0, 1] as const) {
    const z = side ? -1 : 1, p = side ? .37 : 0, bones = [0, 1, 2].map(k => first + side * 5 + k), nk = first + side * 5 + 3
    let yaw = .66 + .06 * wave(t, p), up = .62 + .05 * wave(t, p + .2), curl = -.2, look = .34, nod = -.12 + .03 * wave(t, p + .4), roll = 0, jaw = .1 + .08 * Math.max(0, wave(t * 2, p)), thick = 0
    const strike = (at: number) => { const [back, forth] = lunge(t, at); up += .5 * back - .5 * forth; curl += -.28 * back + .2 * forth; yaw -= .3 * forth; look -= .34 * forth; nod += .1 * back; jaw = t < at ? Math.max(jaw, back + forth) : Math.max(.05, 1 - (t - at) * 22, .4 * swell(t, at + .25, at + .4, .95, 1)) }
    if (clip === 'idle') { const k = swell(t, .5 + side * .03, .56 + side * .03, .72, .8), snap = Math.max(0, wave(t * 9, side * .5)); look += -1.35 * k; yaw += .12 * k * snap; up += .12 * k * snap; jaw = Math.max(jaw, k * snap); nod += .16 * k }
    else if (clip === 'guard') { up -= .12; look = .12; yaw -= .1; jaw = .35 + .12 * wave(t * 2, p) }
    else if (clip === 'walk') { up += .06 * Math.cos(t * TAU * 2 + .5 + side); yaw += .06 * wave(t, p); nod += .05 * Math.cos(t * TAU * 2 + 1 + side) }
    else if (clip === 'run') { up = .28 + .16 * Math.sin(t * TAU + side * .8); yaw = .42; look = .08; curl = -.06; jaw = .7 }
    else if (clip === 'hit') strike(side ? .53 : .62)
    else if (clip === 'hit2') strike(side ? .53 : .38)
    else if (clip === 'hit3') { const k = swell(t, .05, .28, .38, STRIKE), d = swell(t, .4, STRIKE, .62, .9); up += .3 * k - .6 * d; curl += .12 * d; jaw = Math.max(k, d * .6); nod += .35 * k - .1 * d }
    else if (clip === 'cast' || clip === 'channel') { const c = clip === 'cast', k = c ? swell(t, .02, .28, .36, STRIKE) : 0, d = c ? swell(t, .38, STRIKE, .84, 1) : 1; up += .5 * k - .42 * d; curl += -.2 * k + .16 * d; nod += .2 * k; jaw = Math.max(k * .4, d); yaw += d * (.14 * Math.sin((c ? t * 9 : t * TAU) + side * 2)) - .12 * d; look = .34 - .3 * d }
    else if (clip === 'shout' || clip === 'cheer' || clip === 'rise') { const k = clip === 'cheer' ? 1 : swell(t, .1, .32, .8, 1); up += .4 * k; nod += (.55 + .04 * wave(t * 8, p)) * k; jaw = Math.max(jaw, k); look += .2 * k }
    else if (clip === 'stun') { yaw += .25 * wave(t, p); up += -.45 + .2 * wave(t, p + .25); roll = .5 * wave(t, p + .1); look += .4 * wave(t, p + .3); jaw = .5 }
    else if (clip === 'hurt') { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2); up += .5 * k; yaw += .4 * k; nod += .5 * k; jaw = k }
    else if (clip === 'air' || clip === 'leap') { up += .5 * wave(t, p); yaw += .3 * wave(t, p + .3); curl += .2 * wave(t, p + .5); jaw = .9 }
    else if (dies) { const k = ease(clamp((t - .06 - side * .08) / .5)), fly = Math.sin(clamp(t / .3) * PI); up += .5 * fly - 1.5 * k; curl = lerp(curl, -.05, k); yaw = lerp(yaw, .95, k); nod = lerp(nod + .4 * fly, -.05, k); roll = .8 * k; jaw = Math.max(fly, .45 * k); thick = .1 }
    const from = pose.spot(B.CHEST, [.1, .07, .19 * z]), [end] = limber(pose, bones, LINK, [from, turn(face + yaw * z, up + tilt * .8)], k => k ? turn(-.12 * z, curl) : turn(0), () => thick)
    pose.put(nk, thick ? [end[0], Math.max(end[1], .11), end[2]] : end, turn(face + look * z, nod + tilt * .4, roll * z)); pose.hang(nk + 1, nk, [0, 0, 0], turn(0, -jaw * .62))
  }
})
const wings = lair.mover(4, true, (pose, first, t, clip) => {
  const [face] = yawOf(pose, B.CHEST), root = pose.spot(B.CHEST, [0, 0, 0]), at = (v: Vec): Vec => plus(root, away(face, v)), fast = clip === 'run' ? 1 : 0
  for (let k = 0; k < 4; k++) {
    const z = k < 2 ? 1 : -1, j = k % 2, b = first + k, bob = .035 * wave(t, k * .23), spread = clip === 'shout' || clip === 'cheer' ? 1 : clip === 'guard' ? .4 : 0
    pose.put(b, at([-.34 - j * .2 - fast * .1, .5 + j * .16 + bob, z * (.36 + j * .24 + spread * .08)]), facing(away(face, [-.42 - j * .25 - fast * .9, 1, z * (.2 + j * .3 + spread * .35)]), away(face, [-.5, -.25, z])))
    let u = 0, to: Vec = [0, 0, 0], way: Quat = turn(0)
    if (clip === 'cast') [u, to, way] = seal(k, t, 1.35)
    else if (clip === 'channel') [u, to, way] = ring(k, t, 1.5, 1.35)
    else if (clip.startsWith('die')) [u, to, way] = shattered(k, t)
    // Each blow of his has two blades with it.
    else if (clip === 'hit3' || clip === (z > 0 ? 'hit' : 'hit2')) { const late = j * .05; u = swell(t, .3 + late, STRIKE + late, .62, .9); to = at([1.05 - j * .3, -.42, z * (.3 + j * .34)]); way = turn(face - z * .15, -1.1) }
    if (u > 0) pose.put(b, mid(pose.spot(b, [0, 0, 0]), to, u), between(pose.turned(b), way, u))
  }
})
const barrel: Solid[] = [[0, [-.12, .0, 0], 0, [.5, .02, 0], .21], ...([0, 1] as const).flatMap((s): Solid[] => [[B.HIND[s][0], [0, 0, 0], B.HIND[s][1], [0, 0, 0], .15]])]
const rag = ([1, -1] as const).map(s => lair.net({ on: B.CHEST, across: 3, down: 6, stiff: [.16, .02], drag: 2, over: barrel, off: .025, way: [0, 1, 0], at: (u, v) => { const a = s * .75 + u * .52; return [-.03 - .92 * v, Math.cos(a) * (.24 + .04 * v) + .02 - .16 * v * v, Math.sin(a) * (.27 + .1 * v)] } }))
const BULK: Lump[] = [{ at: [-.02, -.02, 0], r: [.23, .26, .215] }, { at: [.13, .02, 0], r: [.16, .22, .19] }, two({ at: [.02, .02, .15], r: [.16, .2, .11] }), { at: [-.08, .19, 0], r: [.17, .11, .16] }, two({ at: [.16, -.06, .1], r: [.09, .12, .09] })]
const RUMP: Lump[] = [{ at: [-.05, .0, 0], r: [.2, .2, .185] }, { at: [.06, -.02, 0], r: .17, to: [.46, -.01, 0], end: .205 }, two({ at: [-.05, -.05, .12], r: [.15, .17, .09] })]
const flesh = w.skin(0x4e4450, 0x62565f), face = w.skin(0x766670, 0x85757c), ash = w.matt(0x8f8688)
/** Hide that was plate a moment ago: dark above, warmer below, and glowing in its folds. */
const hide: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .08); return n[1] < -.5 ? [0x6a4a44, rise(-n[1], .5, .95) * .8] : s > .3 ? [0x3c343e, (s - .3) * 1.4] : s < -.4 ? [0x80737e, (-s - .4) * 1.1] : undefined }
/** The lower jaw that belongs to a maw of the same size. */
function chin(f: Smith, k: number, look: Paint, many = 7) {
  const v = (x: number, y: number, z: number): Vec => [x * k, y * k, z * k]; mould(f, look, [{ at: v(.05, -.045, 0), r: v(.1, .045, .088) }, { at: v(.1, -.05, 0), r: .05 * k, to: v(.27, -.048, 0), end: .036 * k }, cut({ at: v(.2, .01, 0), r: v(.2, .042, .1), k: .01 })], { from: v(.02, -.05, 0), to: v(.24, -.055, 0), rings: 7, round: 9, soft: .025 * k, stroke: hide }); f.middle(() => f.ball(ember, v(.15, -.034, 0), v(.11, .012, .04), { round: 6 }))
  teeth(f, tooth, v(.29, -.03, 0), [.18 * k, .05 * k], f.far ? 3 : many, .036 * k, { seed: 7, spread: 1.05 }); f.middle(() => { for (const s of [1, -1]) fang(f, ivory, v(.235, -.03, .045 * s), v(.255, .075, .062 * s), .017 * k, { sides: 5, by: v(.262, .02, .064 * s) }) })
}
/** A broad paw, flat on the ground `high` below its joint. */
function paw(f: Smith, look: Paint, high: number, long: number, broad: number, neck: number, toes: number, claw: number) {
  brushed(f, (p, n) => p[1] < -high * .8 ? .72 : hide(p, n), () => { f.bent(look, [[0, .05, 0], [0, -.01, 0], [long * .06, -high * .62, 0]], [neck * .62, neck, neck * 1.12], { round: 7 }); f.loft(look, [0, 0, 0], [[-long * .3, -high * .78, high * .2, broad * .5], [long * .02, -high * .62, high * .37, broad * .78], [long * .4, -high * .7, high * .29, broad * .98], [long * .66, -high * .82, high * .17, broad * .84]], { round: 9 }) })
  const n = f.far > 1 ? 2 : f.far ? 3 : toes; for (let k = 0; k < n; k++) { const u = (k / (n - 1) - .5) * 2, x = long * (.62 - Math.abs(u) * .1), z = u * broad * .72; fang(f, ivory, [x, -high * .74, z], [x + claw, -high + .01, z * 1.14], broad * .5 / n, { sides: 5, by: [x + claw * .62, -high * .66, z * 1.1] }); if (toes > 3) f.fine(() => fang(f, look, [x - long * .22, -high * .6, z], [x + long * .1, -high * .74, z * 1.02], broad * .62 / n, { sides: 5 })) }
}
const beast: Model = { name: 'lord20b', rig: lair.rig(), build: f => {
  const t = new Tamer(f, BEAST, B)
  t.on(0, () => { mould(f, flesh, RUMP, { from: [-.13, .0, 0], to: [.42, -.01, 0], rings: 9, round: 14, caps: [.2, .1], soft: .07, stroke: hide }); for (let k = 0; k < 2; k++) { const x = .13 + k * .115, r = .192 + k * .008; f.turned(plate, [x, -.015, 0], [[r * .96, -.045], [r * 1.07, -.034], [r * 1.02, .034], [r * .96, .036]], { round: f.far ? 10 : 9, wide: .98, crease: 3, turn: [0, -PI / 2, 0] }); f.fine(() => edge(f, gold, [x - .036, -.015, 0], r * 1.08, .01, { round: 9, turn: [0, -PI / 2, 0] })) } })
  t.on(B.CHEST, () => {
    mould(f, flesh, BULK, { from: [-.08, .0, 0], to: [.1, .03, 0], rings: 9, round: 14, caps: [.28, .3], soft: .06, stroke: hide })
    // The breastplate has burst down the middle. The setting of the heart hangs in two pieces, the heart has grown.
    for (const s of [1, -1]) { plated(f, plate, BULK, { from: [.02, -.2, 0], to: [.02, .14, 0], caps: [.05, .05], soft: .06 }, [.96, .1], v => s > 0 ? [.05 + .05 * Math.sin(v * 5), .27] : [-.27, -.05 - .05 * Math.cos(v * 5)], { down: 3, across: 4, lift: .018, trim: gold, r: .011, stroke: forged }) }
    const e = laid(BULK, .06, [[.34, -.0, 0]], 0)[0]; f.at([e[0] - .01, -.0, 0], [0, .12, 0], () => { f.keep(() => f.gem(ember, [0, 0, 0], .1, .13, { sides: 4, turn: [0, -PI / 2, 0], tip: .6, foot: 0, wide: 1.4 })); f.fine(() => f.gem(blaze, [.02, 0, 0], .055, .13, { sides: 4, turn: [0, -PI / 2, 0], tip: .5, foot: 0, wide: 1.4 })); f.middle(() => { for (const s of [1, -1]) f.plate(gold, [.0, s * .02, s * -.075], s > 0 ? [[-.0, .19], [.0, .14], [-.075, .0], [-.03, -.1], [-.06, -.12], [-.13, .0]] : [[.0, -.19], [.0, -.13], [.075, .0], [.03, .1], [.06, .12], [.13, .0]], .05, { edge: .3, turn: [-PI / 2, 0, s * .2] }) }) })
    f.fine(() => f.both(() => { crack(f, ember, BULK, .06, [[.27, .1, .03], [.2, .17, .1], [.08, .22, .13]], .013, 4); crack(f, ember, BULK, .06, [[.27, -.12, .04], [.18, -.2, .1], [.03, -.24, .12]], .012, 3) }))
    for (let k = 0; k < 2; k++) f.both(s => { if (k || !s) fang(f, red, [-.1 - k * .02, .27, k * .1], [-.26, .45 - k * .05, k * .2], .045, { sides: 5, by: [-.18, .31, k * .14] }) })
  })
  t.on(0, () => f.middle(() => { for (let k = 0; k < (f.far ? 2 : 3); k++) fang(f, red, [.3 - k * .16, .19 - k * .005, 0], [.16 - k * .16, .34 - k * .025, 0], .042 - k * .004, { sides: 5, by: [.22 - k * .16, .22, 0] }) }))
  // Three necks: the middle one is his own.
  const mane = (bone: number, long: number, r: number) => { f.on(bone); f.middle(() => { fang(f, red, [long * .5, r * .8, 0], [long * .5 - .13, r + .13, 0], .034, { sides: 4, by: [long * .5 - .07, r + .02, 0] }) }) }
  const neck = (bones: readonly number[], long: number, r0: number, r1: number, look: Paint) => { strung(f, bones, long, () => { const n = f.far > 1 ? 3 : f.far ? 5 : 8, R = (x: number) => r0 + (r1 - r0) * clamp(x / (long * 3)); brushed(f, hide, () => f.loft(look, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = -.08 + (long * 3 + .13) * k / n; return [x, 0, R(x) * 1.06, R(x)] as const }), { round: f.far ? 7 : 11 })); f.fine(() => bands(f, plate, x => R(x) * 1.07, -.0, long * 3, 6, { half: .8, lift: .014, wide: .95, round: 3 })) }); bones.forEach((b, k) => { if (!f.far || k !== 1) mane(b, long, r0 + (r1 - r0) * k / 3) }) }
  neck(B.NECK, BEAST.neck.long, .155, .125, flesh); for (const s of [0, 1]) neck([0, 1, 2].map(k => heads + s * 5 + k), LINK, .125, .095, flesh)
  f.on(B.HEAD); maw(f, 1.28, face, { brow: ash, glow: blaze, heart: w.lamp(0xe8c880), stroke: hide, rings: 12, round: 14, fangs: f.far ? 4 : 7 }); f.at([.03, .175, 0], [0, .08, 0], () => { crown(f, .16, 8, { tall: .18, band: .06, wide: .95, round: 11, stones: 3 }); f.ball(deep, [0, .02, 0], [.152, .07, .145], { round: 8, from: .5 }) }); crest(f, 1.22, .074); f.both(() => { if (!f.far) f.turned(gold, [-.036, .262, .2], [[.08, -.026], [.094, 0], [.08, .026]], { round: 7, turn: [0, .15, 1.4], crease: 3 }); f.middle(() => f.bent(ash, [[.4, .02, .03], [.38, -.04, .09], [.3, -.14, .13], [.33, -.25, .12]], [.022, .03, .024, .004], { round: 5 })) })
  f.on(B.JAW); chin(f, 1.28, face); const end = w.matt(0x9a5a3c); for (const [z, long, x, r] of [[0, .36, .03, 1.2], [.06, .27, .0, 1], [-.06, .27, .0, 1]] as const) { if (z && f.far > 1) continue; const path: Vec[] = [[.26 + x, -.09, z * .7], [.31 + x, -.09 - long * .35, z * 1.2], [.27 + x, -.09 - long * .7, z], [.31 + x, -.09 - long, z * .6]]; f.bent(ash, path, [.04 * r, .05 * r, .032 * r, .006], { round: 6, flat: .8 }); f.fine(() => { f.bent(end, path.slice(2).map(([a, b, c]): Vec => [a, b - .004, c]), [.028 * r, .003], { round: 4 }); if (!z) edge(f, gold, [.275 + x, -.09 - long * .64, z], .04, .013, { round: 7, tall: 1.6 }) }) }
  for (const s of [0, 1] as const) {
    f.on(heads + s * 5 + 3); maw(f, 1.06, flesh, { brow: gold, glow: s ? violet : ember, heart: s ? pale : blaze, stroke: hide, rings: 9, round: 11, fangs: f.far ? 3 : 6 }); for (const q of [1, -1]) horned(f, red, [[-.0, .15, .09 * q], [-.1, .2, .16 * q], [-.16, .32, .18 * q], [-.1, .44, .14 * q]], .048, { ...HORN, many: f.far ? 4 : 6, round: 5 }); f.fine(() => fang(f, gold, [.1, .16, 0], [-.03, .32, 0], .04, { sides: 4 })); f.on(heads + s * 5 + 4); chin(f, 1.06, flesh, 5)
  }
  // His arms still wear what they wore, and his thighs too.
  const FA = BEAST.front!, HA = BEAST.hind!; t.pair([B.FRONT[0][0], B.FRONT[1][0]], () => { mould(f, flesh, MUSCLES.arm(.13, FA.a, .1), { from: [0, 0, 0], to: [0, -FA.a, 0], rings: 6, round: 10, caps: [.3, .16], soft: .04, stroke: hide }); f.at([.01, .03, .035], [0, 0, .12], () => lame(f, plate, gold, [[.1, .19], [.185, .12], [.215, .0], [.205, -.13]], -.06, .48, { round: 7, narrow: .22, rim: .013, point: .06 })) })
  t.pair([B.FRONT[0][1], B.FRONT[1][1]], () => { mould(f, flesh, MUSCLES.fore(.1, FA.b), { from: [0, 0, 0], to: [0, -FA.b, 0], rings: 5, round: 9, soft: .03, stroke: hide }); f.turned(plate, [0, 0, 0], [[.084, -.3], [.1, -.28], [.125, -.07], [.148, .01], [.125, .012]], { round: 9, crease: 2 }); edge(f, gold, [0, .006, 0], .146, .014, { round: 9 }); for (let k = 0; k < (f.far ? 1 : 2); k++) fang(f, red, [-.1, -.05 - k * .1, 0], [-.21 + k * .03, .05 - k * .1, 0], .034 - k * .005, { sides: 5 }) })
  t.pair([B.FRONT[0][2], B.FRONT[1][2]], () => { f.at([FA.c * .12, 0, 0], () => paw(f, flesh, FA.c * .98, .3, .15, .09, 4, .15)) })
  t.pair([B.HIND[0][0], B.HIND[1][0]], () => { mould(f, flesh, MUSCLES.thigh(.145, HA.a, .1), { from: [0, 0, 0], to: [0, -HA.a, 0], rings: 6, round: 10, caps: [.24, .16], soft: .045, stroke: hide }); lame(f, plate, gold, [[.15, .09], [.185, .0], [.18, -.14]], .02, .42, { round: 6, narrow: .2, rim: .012, point: .05 }) })
  t.pair([B.HIND[0][1], B.HIND[1][1]], () => { mould(f, flesh, MUSCLES.shin(.092, HA.b), { from: [0, 0, 0], to: [0, -HA.b, 0], rings: 5, round: 9, soft: .03, stroke: hide }); f.middle(() => { fang(f, plate, [.02, .0, 0], [.14, .03, 0], .095, { sides: 7, by: [.085, .01, 0], thick: .8 }); f.fine(() => f.gem(ember, [.095, .02, 0], .034, .05, { sides: 4, turn: [0, -PI / 2, 0], tip: .5, foot: 0 })) }) })
  t.pair([B.HIND[0][2], B.HIND[1][2]], () => { const x = HA.c * .42, y = -HA.c * .9; brushed(f, hide, () => f.bent(flesh, [[0, .02, 0], [x * .5, y * .4, 0], [x * .9, y * .68, 0]], [.074, .062, .07], { round: 7 })); f.at([x * .9, y + .1, 0], () => paw(f, flesh, .1, .27, .125, .07, 3, .13)) })
  // A tail with two crowns on it, and at its end the hilt, with the fire that held the blade together.
  const T = BEAST.tail!.long, R = (x: number) => .1 * (1 + x / (T * 9)); strung(f, B.TAIL, -T, () => { const n = f.far > 1 ? 4 : f.far ? 6 : 10; brushed(f, hide, () => f.loft(flesh, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const x = -T * 6 + (T * 6 + .1) * k / n; return [x, 0, R(x), R(x) * .95] as const }), { round: f.far ? 6 : 9 })) }); B.TAIL.forEach((b, k) => { if (k < 5 && !(f.far && k % 2)) { f.on(b); f.middle(() => fang(f, red, [-.05, R(-k * T) * .8, 0], [-.17, R(-k * T) + .1 - k * .008, 0], .032 - k * .003, { sides: 5 })) } })
  for (const [k, tilt] of [[2, .2], [4, -.15]] as const) { if (f.far > 1 && k === 2) continue; f.on(B.TAIL[k]); f.at([-.03, 0, 0], [tilt, PI / 2, 0], () => crown(f, R(-k * T) + .022, 5, { round: 8 })) }
  f.on(B.TAIL[5]); f.at([-T, 0, 0], [PI, 0, 0], () => { f.mark('tip2', [.6, 0, 0]).mark('flame', [.2, 0, 0]); f.turned(gold, [.03, 0, 0], [[.0, -.05], [.056, -.036], [.066, 0], [.056, .036], [0, .05]], { round: 8, turn: [0, -PI / 2, 0], crease: 2 }); f.middle(() => { for (const s of [1, -1]) f.bent(gold, [[.03, .03 * s, 0], [.0, .13 * s, 0], [.03, .22 * s, 0], [.12, .27 * s, 0]], [.036, .036, .03, .004], { round: 5, flat: .8 }) }); f.keep(() => f.plate(ember, [0, 0, 0], [[.06, .04], [.3, .046], [.46, .03], [.6, 0], [.46, -.03], [.3, -.046], [.06, -.04]], .036, { sharp: true, edge: .3 })); f.fine(() => f.gem(blaze, [.03, 0, -.07], .028, .14, { sides: 6, turn: [0, 0, PI / 2], tip: .2, foot: .2 })) })
  // What was his cloak.
  rag.forEach((net, k) => sail(f, crimson, net, { folds: 2, deep: .02, across: 4, down: 6, hem: tongues(2, .2, false, .16 + k * .1), lining, rim: hem, wide: .04, lift: .014 }))
  // Every piece of the sword burns for itself now.
  for (let k = 0; k < 4; k++) { f.on(wings + k); f.at([-.1, 0, 0], () => { shard(f, k === 1 ? 0 : 2, k < 2 ? ember : violet, k < 2 ? blaze : pale); f.keep(() => f.plate(k < 2 ? ember : violet, [0, 0, 0], f.far ? [[.1, .075], [.26, .085], [.62, 0], [.26, -.085], [.1, -.075]] : [[.1, .075], [.26, .085], [.34, .05], [.42, .056], [.62, 0], [.42, -.056], [.34, -.05], [.26, -.085], [.1, -.075]], .03, { sharp: true, edge: .3 })) }); f.mark('glow', [.1, 0, 0]) }
  f.on(B.HEAD).mark('mouth', [.38, -.04, 0]).mark('muzzle', [.5, -.04, 0]).mark('top', [0, .5, 0]); for (const s of [0, 1]) f.on(heads + s * 5 + 3).mark('mouth', [.34, -.04, 0]).mark('smoke', [.36, .03, 0]); f.on(B.CHEST).mark('hand', [.4, 0, 0]).mark('spark', [.38, 0, 0]); f.on(B.FRONT[0][2]).mark('tip', [.2, -.08, 0]); f.on(B.FRONT[0][1]).mark('base', [0, 0, 0])
} }

export const LORDS_K: Kin = { lord20a: sized(man, 2.05), lord20b: sized(beast, 1.72) }
