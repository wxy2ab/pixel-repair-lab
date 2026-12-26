// Chapter three. An ogre who has slept through so many winters that a piece of the mountain grew on his back, firs and all; and the
// snowball he has become on his way down the slope, with three heads and a hollow log in each of their mouths.
import type { Kin } from '../kin'
import { type Build, CHEST, HAND, HAND_L, HAND_R, HEAD, HIPS, JAW, LEG, PROP, SHIN, spun, STRIKE, track, wave } from '../moves'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { brawn, fist, MUSCLES, old, PI, strap, trophy } from './bossBody'
import { brushed, cut, edge, eye, fang, glare, horned, type Lump, mould, rise, shaggy, skinOf, speck, type Stroke, teeth, two } from './bossFlesh'
import { BELLY, blow, boss, CAP, free, giant, joins, onProp, type Stand, swell, tread } from './bossKit'
import { line, lordFrame } from './lordFrame'
import { Loom, sail, solids, tongues } from './loom'

const { sin, cos } = Math
const furs = [0xc9c6bb, 0xdedbd0, 0xb4b1a7, 0xd2cec2, 0xe6e3d9].map(c => w.matt(c)), fur = (k: number) => furs[(k * 7 + (k >> 2)) % 5], coat = w.matt(0xaaa79c), dusk = w.skin(0x4a586b, 0x5f7086), drift = w.matt(0xdfe3e4), ice = w.ice(0x8bb0c4, 0xbfd8e2), tusk = w.bone(0xc6c0aa), oak = w.pole(0x6b4d34), bark = w.pole(0x57402e), end = w.wood(0xa98c62), brick = w.cloth(0x81443a, 0x965546), ochre = w.cloth(0xa58446), needle = w.leaf(0x3c5048, 0x587062), bore = w.plain(0x16181c), cold = w.lamp(0x7fa9bd)
const dusky: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .06); return n[1] < -.5 ? .76 : s > .3 ? .86 : s < -.4 ? [0x7588a0, .4] : undefined }

// ---- what grew on him ---------------------------------------------------------------------------------------------
/** A small fir under snow. */
function fir(f: Smith, at: Vec, way: Vec, tall: number) {
  f.at(at, way, () => { f.rod(bark, [0, -tall * .1, 0], tall * .06, tall * .04, tall * .4, { round: 5, open: true }); for (let k = 0; k < 3; k++) { const y = tall * (.18 + k * .24), r = tall * (.29 - k * .075); f.turned(needle, [0, y, 0], [[r, -tall * .05], [r * .32, tall * .22], [0, tall * .34]], { round: 7, crease: 3 }); f.fine(() => f.turned(drift, [0, y, 0], [[r * .74, tall * .055], [r * .34, tall * .225], [0, tall * .35]], { round: 6, turn: [k, 0, 0] })) } })
}
/** The ridge on his back: snow, rock below it, ice, three firs. */
function ridge(f: Smith, s: number) {
  const S = (v: Vec): Vec => [v[0] * s, v[1] * s, v[2] * s]
  mould(f, drift, [{ at: S([-.17, .36, 0]), r: S([.15, .13, .28]) }, { at: S([-.25, .26, .08]), r: S([.12, .16, .2]) }, { at: S([-.12, .4, -.19]), r: S([.12, .09, .14]) }], { from: S([-.17, .36, -.16]), to: S([-.17, .36, .16]), rings: 9, round: 11, soft: .06 * s, stroke: (p, n) => n[1] < .15 ? [0x8d99a6, .6] : speck(p[0], p[1], p[2], .09) > .3 ? [0xb7c6d0, .5] : undefined })
  fir(f, S([-.2, .44, .06]), [0, .25, .06], .42 * s); fir(f, S([-.14, .42, -.2]), [1, .12, -.3], .3 * s); f.middle(() => fir(f, S([-.24, .34, .25]), [2, .5, .35], .25 * s))
  for (const [x, y, z, r, tall, b, o] of [[-.31, .3, -.1, .05, .3, .95, -.25], [-.34, .2, .06, .045, .24, 1.2, .15], [-.05, .43, .24, .035, .17, .1, .5]] as const) f.gem(ice, S([x, y, z]), r * s, tall * s, { sides: 5, tip: .45, foot: 0, turn: [0, b, o] })
}
/** One face for both of them: horns of a ram, a red nose, a beard that is frozen stiff. With `gun` there is a log in its mouth. */
function face(f: Smith, head: number, jaw: number, s: number, gun: boolean) {
  const S = (v: Vec): Vec => [v[0] * s, v[1] * s, v[2] * s], L = (all: Lump[]) => all.map((l): Lump => ({ ...l, at: S(l.at), r: typeof l.r === 'number' ? l.r * s : S(l.r), ...l.to ? { to: S(l.to) } : {}, ...l.end === undefined ? {} : { end: l.end * s }, ...l.k === undefined ? {} : { k: l.k * s } })), thin = gun ? .62 : 1, n = (k: number) => Math.round(k * thin)
  const skull = L([{ at: [-.02, .15, 0], r: [.165, .155, .165] }, two({ at: [.135, .2, .015], r: .04, to: [.1, .19, .125], end: .036 }), two({ at: [.09, .09, .09], r: [.07, .06, .06] }), { at: [.13, .075, 0], r: [.075, .05, .1] }, two(cut({ at: [.17, .16, .064], r: [.045, .027, .038], k: .028 })), cut({ at: [.2, .03, 0], r: [.06, .025, .09], k: .02 })])
  f.on(head); mould(f, coat, skull, { from: S([0, .14, 0]), rings: n(13), round: n(18), front: .5, soft: .035 * s, fold: .03 * s, dark: .55, stroke: (p, o) => { const x = p[0] / s, y = p[1] / s, k = rise(o[0], .05, .35) * (1 - rise(Math.abs(p[2] / s), .13, .165)) * (1 - rise(y, .245, .285)) * rise(x, .03, .08); return k > .02 ? [speck(p[0], p[1], p[2], .05 * s) > .3 ? 0x414e60 : 0x55647a, k] : undefined } })
  f.ball(w.skin(0x8a5148, 0x9d655a), S([.215, .115, 0]), S([.052, .05, .062]), { round: 9 }); f.both(() => { if (gun) glare(f, S([.155, .165, .068]), .036 * s, w.lamp(0xc27a30), w.lamp(0xe2b25c), .9); else eye(f, S([.125, .16, .066]), .031 * s, { iris: w.lamp(0xcc8a38), white: w.plain(0x2a2a30), lid: dusk, top: .34, low: .2, mean: .6, to: [.06, 0] }) })
  shaggy(f, fur, skinOf(skull, { from: S([0, .14, 0]), soft: .035 * s }), { from: .28, to: .97, rows: gun ? 3 : 5, many: gun ? 11 : 16, long: (gun ? .2 : .14) * s, wide: (gun ? .052 : .033) * s, way: [-1, -.3, 0], off: .45, closed: false, seed: 7, unless: p => p[0] > .085 * s && p[1] < .24 * s && Math.abs(p[2]) < .135 * s })
  f.both(() => { horned(f, w.bone(0x5b4636, 0x80664c), [[.0, .24, .1], [-.05, .34, .2], [-.15, .33, .31], [-.19, .2, .37], [-.1, .07, .38], [.03, .06, .36], [.1, .14, .35]].map(v => S(v as unknown as Vec)), .066 * s, { many: gun ? 8 : 13, round: gun ? 5 : 8, ribs: gun ? 0 : .12, root: 0x4b392c, tip: 0xc6c0aa, blunt: .85 }); f.middle(() => f.ball(drift, S([-.09, .375, .235]), S([.07, .03, .07]), { round: 7, from: .4 })) })
  teeth(f, tusk, S([.165, .055, 0]), [.06 * s, .085 * s], gun ? 4 : 6, .036 * s, { down: true, seed: 3, spread: 1 }); f.mark('top', S([-.02, .4, 0]))
  const chin = () => {
    const low = L([{ at: [.05, -.0, 0], r: [.14, .06, .125] }, { at: [.14, -.01, 0], r: [.075, .05, .1] }, { at: [-.0, -.06, 0], r: [.135, .065, .135] }, cut({ at: [.12, .06, 0], r: [.115, .043, .082], k: .02 })]); if (gun) f.ball(dusk, S([.05, -.03, 0]), S([.16, .075, .13]), { round: 9 }); else mould(f, dusk, low, { from: S([.04, -.02, 0]), rings: n(8), round: n(13), front: .3, soft: .03 * s, stroke: dusky }); f.middle(() => f.ball(w.plain(0x4d2e30), S([.09, .025, 0]), S([.085, .016, .066]), { round: 7 }))
    f.both(() => horned(f, tusk, [S([.15, .02, .07]), S([.2, .07, .092]), S([.2, .15, .1])], .03 * s, { many: 5, ribs: 0, root: 0x86806c, round: 6 })); shaggy(f, fur, skinOf(low, { from: S([.04, -.02, 0]), soft: .03 * s }), { from: .1, to: .42, rows: gun ? 2 : 3, many: gun ? 10 : 18, long: .2 * s, wide: (gun ? .05 : .029) * s, way: [.12, -1, 0], off: .22, seed: 9, unless: p => p[0] < -.05 * s })
    if (!gun) f.middle(() => { for (let k = 0; k < 5; k++) { const a = (k / 4 - .5) * 1.9; fang(f, ice, S([.07 + cos(a) * .1, -.1, sin(a) * .1]), S([.09 + cos(a) * .11, -.25 - (k % 2) * .06, sin(a) * .11]), .019 * s, { sides: 4 }) } })
  }
  if (gun) f.at([0, 0, 0], [0, -.42, 0], chin); else f.on(jaw).at([0, 0, 0], chin)
}

// ---- the ogre -----------------------------------------------------------------------------------------------------
const OG: Build = { carry: 'club', hip: .44, wide: .17, thigh: .2, shin: .175, ankle: .085, waist: .11, shoulder: [.02, .35, .39], neck: [.2, .33, 0], arm: .3, fore: .3, hunch: .18, feet: [.5, .4] }
const ready: Stand['prop'] = [.14, .05, 1.35, .5, 1.75, 0], ogreRig = giant(OG, {
  fat: 1.1, lie: [.4, .38], pace: { sway: .17, roll: .14, sink: .09, long: .9, nod: .07, wide: .06 },
  rest: (s, t) => { s.prop = [.1, -.24, 1.28, -.35, 2.0, 0]; s.prop[4] += wave(t) * .04; s.rh = onProp(); s.lh = free([.26, -.94, -1.3]) },
  ready: (s, t) => { s.prop = [...ready] as Stand['prop']; s.prop[4] += wave(t) * .1; s.prop[1] += wave(t, .1) * .04; s.rh = onProp(); s.lh = free([.6, -.45 + wave(t, .3) * .05, -1.15]); s.jaw = .35; s.belly[1] += wave(t * 2) * .05 },
  // He yawns; it is still winter where he comes from.
  idle: (s, t) => { const k = swell(t, .28, .44, .64, .82); s.chest[1] += .16 * k; s.head[1] += .3 * k; s.jaw = .1 + 1.0 * k; s.lh = free([.26 + .1 * k, -.94 + .72 * k, -1.3 + .75 * k]); s.belly[1] += .1 * k },
  acts: {
    // The whole tree goes round him at the height of a horse.
    hit: blow({ prop: [ready, [-.5, .08, 1.6, 2.25, .3, 0], [1.0, -.42, .22, .1, -.12, 0], [.12, -.22, -1.3, -2.0, .15, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.16, -.1, .12, .5, 0, .05], [.32, -.2, -.02, -.3, 0, 0], [.3, -.14, -.12, -.72, 0, -.06]], chest: [[.1, 0, 0], [.95, .12, .07], [-.2, -.2, 0], [-.92, -.06, -.06]], head: [[0, 0, 0], [-.7, 0, 0], [.1, .05, 0], [.5, .05, 0]], lh: [[.6, -.45, -1.15], [.4, .1, -1.0], [-.1, -.35, -1.8], [-.35, -.2, -1.9]], jaw: [[.35], [.4], [1], [.6]] }, (s, t) => { joins(s, -.17, swell(t, .06, .2, .36, .44)); tread(s, t, { long: .5, high: .26 }) }),
    // And back again, because the first time some were left.
    hit2: blow({ prop: [ready, [.1, .02, -1.3, -2.1, .3, 0], [.98, -.42, .1, .0, -.12, 0], [-.05, -.1, 1.7, 2.0, .2, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.12, -.14, -.12, -.5, 0, -.05], [.3, -.2, 0, .25, 0, 0], [.26, -.12, .12, .6, 0, .06]], chest: [[.1, 0, 0], [-.9, .1, -.07], [.15, -.2, 0], [.85, .02, .06]], head: [[0, 0, 0], [.6, 0, 0], [-.1, .05, 0], [-.4, .05, 0]], lh: [[.6, -.45, -1.15], [.3, -.5, -1.5], [.3, -.3, -1.7], [.5, .1, -1.6]], jaw: [[.35], [.4], [1], [.6]] }, (s, t) => tread(s, t, { long: .5, high: .24, right: true })),
    hit3: blow({ prop: [ready, [-.35, .86, .5, .1, 2.7, 0], [1.0, -.3, .1, 0, -.28, 0], [.9, -.8, .05, 0, -.42, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .14, .04, 0, .14, 0], [.36, -.26, 0, 0, -.12, 0], [.4, -.46, 0, 0, -.16, 0]], chest: [[.1, 0, 0], [.2, .54, .05], [-.05, -.42, 0], [-.08, -.6, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .1, 0], [0, .24, 0]], jaw: [[.35], [.6], [1], [.7]] }, (s, t) => { joins(s, -.17, swell(t, .06, .22, .7, .9)); tread(s, t, { long: .55, high: .38 }) }),
    // One leg goes up like a wrestler's, comes down, and the mountain answers.
    cast: [(s, t) => {
      const k = swell(t, .04, .26, .37, STRIKE), d = t < STRIKE ? 0 : Math.exp(-(t - STRIKE) * 6), g = swell(t, .4, STRIKE + .02, .7, .95), e = swell(t, .04, .22, .75, .97); s.right[1] += .95 * k; s.right[2] += .5 * k + .3 * g; s.right[0] += .12 * k + .1 * g; s.right[3] += .3 * k; s.left[2] -= .12 * e
      s.hips[2] -= .34 * k; s.hips[5] -= .3 * k; s.hips[1] += .1 * k - .42 * g - .1 * d * sin((t - STRIKE) * 70); s.hips[4] += .06 * k - .1 * g; s.chest = [.1 * (1 - e), .3 * k - .34 * g, .14 * k]; s.head = [0, .1 * k + .1 * g, .1 * k]; s.jaw = .35 + .5 * k + .5 * g; s.belly[1] += .3 * d * sin((t - STRIKE) * 40)
      const p = track(t, [[0, ready], [.22, [.1, .35, 1.9, 1.2, 1.2, 0], 'o'], [.37, [.05, .5, 2.0, 1.2, 1.35, 0]], [.48, [.3, -.25, 1.9, .9, .5, 0], 'i'], [.75, [.3, -.2, 1.85, .9, .6, 0]], [1, ready]]); p.forEach((v, i) => { s.prop[i] = v }); s.lh = free(track(t, [[0, [.6, -.45, -1.15]], [.22, [.1, .5, -2.0], 'o'], [.37, [.05, .62, -2.0]], [.48, [.35, -.45, -1.9], 'i'], [.75, [.35, -.4, -1.85]], [1, [.6, -.45, -1.15]]]) as unknown as Vec)
    }, 48, 1.6],
  },
})
const over = solids(OG, 1.5), ogreLoom = new Loom(ogreRig), lap = ogreLoom.net({ on: HIPS, across: 4, down: 4, stiff: [.1, .02], over: over.legs, off: .05, way: [1, 0, 0], at: (u, v) => [.25 - .02 * v - .05 * u * u, -.06 - .32 * v, u * (.17 + .02 * v)] }), rear = ogreLoom.net({ on: HIPS, across: 4, down: 3, stiff: [.1, .02], over: over.legs, off: .05, way: [-1, 0, 0], at: (u, v) => [-.23 - .02 * v + .05 * u * u, -.04 - .28 * v, u * (.18 + .02 * v)] })
const breast: Lump[] = [{ at: [0, .18, 0], r: [.25, .25, .34] }, { at: [-.12, .31, 0], r: [.19, .17, .28] }, two({ at: [.0, .35, .22], r: [.16, .12, .18] }), two({ at: [.15, .22, .13], r: [.12, .1, .14] }), { at: [.03, .32, 0], r: .15, to: [.2, .33, 0], end: .125 }], paunch: Lump[] = [{ at: [.08, .04, 0], r: [.27, .24, .32] }, { at: [.12, -.06, 0], r: [.22, .16, .27] }]
/** A stripe on a cloth that once lay on a camel. */
const caravan = (f: Smith, net: Parameters<typeof sail>[2]) => { sail(f, brick, net, { folds: 2, deep: .014, across: 7, down: 5, hem: tongues(6, .06), rim: ochre, wide: .16, lining: strap }); f.fine(() => sail(f, w.cloth(0xb9ab8a), net, { folds: 2, deep: .014, across: 7, down: 1, from: .38, to: .5, lift: .006 })) }
const ogre = boss('lord03a', OG, ogreLoom.rig(), t => {
  const { f, l } = t
  t.on(HIPS, () => { mould(f, coat, [{ at: [0, -.01, 0], r: [.23, .17, .27] }], { from: [0, 0, 0], rings: 5, round: 13 }); caravan(f, lap); caravan(f, rear) })
  t.on(CHEST, () => { mould(f, coat, breast, { from: [0, .08, 0], to: [-.01, .26, 0], rings: 9, round: 15, soft: .06 }); shaggy(f, fur, skinOf(breast, { from: [0, .08, 0], to: [-.01, .26, 0], soft: .06 }), { from: .16, to: .93, rows: 6, many: 16, long: .22, wide: .05, way: [-.1, -1, 0], off: .34, unless: p => (Math.abs(p[2]) > .36 && p[1] > .18) || (p[0] < -.16 && p[1] > .2) }); ridge(f, 1) })
  t.on(BELLY, () => { mould(f, dusk, paunch, { from: [.03, .0, 0], rings: 8, round: 15, soft: .06, front: .3, stroke: (p, n) => { const k = rise(p[0], .1, .24) * (1 - .5 * Math.abs(n[2])); return k > .05 ? [0x71829a, k * .75] : dusky(p, n) } }); f.fine(() => f.ball(w.skin(0x39455a), [.352, -.02, 0], [.016, .018, .02], { round: 7 })); shaggy(f, fur, skinOf(paunch, { from: [.03, .0, 0], soft: .06 }), { from: .5, to: .72, rows: 2, many: 18, long: .18, wide: .042, off: .3, seed: 11, unless: p => p[0] > .27 }) })
  face(f, HEAD, JAW, 1.04, false)
  brawn(t, { arm: coat, hand: dusk, leg: coat, foot: dusk, r: .125, q: .115, h: .115, R: .155, Q: .125, long: .28, broad: .145, hands: ['fist', 'fist'], nail: w.bone(0x3a3c42), less: .78 })
  const sleeve = (r: number, e: number, long: number) => skinOf([{ at: [0, 0, 0], r, to: [0, -long, 0], end: e }], { from: [0, 0, 0], to: [0, -long, 0], caps: [.2, .2] })
  t.pair(CAP, () => shaggy(f, fur, skinOf([{ at: [0, 0, .02], r: [.165, .165, .165] }], { from: [0, 0, .02] }), { from: .45, to: .95, rows: 3, many: 11, long: .19, wide: .05, off: .3, closed: true, way: [0, -1, .15], seed: 5 }))
  t.pair([HAND_R - 1, HAND_L - 1], () => shaggy(f, fur, sleeve(.135, .12, l.arm), { from: .3, to: .8, rows: 3, many: 11, long: .16, wide: .04, off: .26, seed: 6 })); t.pair(LEG, () => shaggy(f, fur, sleeve(.16, .13, l.thigh), { from: .35, to: .85, rows: 2, many: 11, long: .15, wide: .044, off: .24, seed: 12 })); t.pair(SHIN, () => shaggy(f, fur, sleeve(.115, .1, l.shin), { from: .25, to: .85, rows: 2, many: 10, long: .15, wide: .042, off: .3, seed: 13 }))
  t.pair(HAND, () => { f.turned(brick, [0, -.17, 0], [[.12, -.07], [.135, -.05], [.137, .05], [.118, .07]], { round: 11, crease: 3 }); edge(f, w.brass, [0, -.24, 0], .124, .011, { round: 11 }); edge(f, w.brass, [0, -.1, 0], .124, .011, { round: 11 }) })
  t.on(HIPS, () => { f.turned(brick, [.02, .02, 0], [[.25, -.06], [.292, -.05], [.296, .05], [.255, .06]], { round: 16, wide: 1.15, crease: 3 }); edge(f, w.brass, [.02, .055, 0], .29, .012, { round: 16, wide: 1.15 }); f.at([.325, .01, 0], () => { f.block(tusk, [0, 0, 0], [.045, .15, .15], { edge: .18, turn: [0, 0, PI / 4] }); f.ball(w.lamp(0xcc8a38), [.03, 0, 0], [.02, .036, .036], { round: 7 }) }); f.middle(() => f.at([.1, -.06, .33], () => trophy(f, .06, { look: tusk, jaw: false }))) })
  // His maul: a whole spruce, roots first.
  t.on(PROP, () => {
    f.bent(oak, [[-.32, 0, 0], [0, .004, 0], [.3, 0, .004], [.5, .004, 0]], [.036, .042, .05, .07], { round: 9 }); f.middle(() => { for (let k = 0; k < 4; k++) f.rod(brick, [-.13 + k * .062, 0, 0], .05, .05, .045, { round: 8, turn: [0, -PI / 2 + .12, 0], open: true }) })
    mould(f, bark, [{ at: [.42, 0, 0], r: .08, to: [.95, 0, 0], end: .165 }, { at: [.72, .02, .02], r: [.18, .15, .15] }], { from: [.4, 0, 0], to: [.98, 0, 0], rings: 8, round: 11, soft: .03, caps: [.05, .03], stroke: (p, n) => speck(p[0] * .3, p[1], p[2], .03) > .15 ? .72 : n[1] > .8 ? 1.12 : undefined }); f.rod(end, [.955, 0, 0], .15, .15, .035, { round: 11, turn: [0, -PI / 2, 0] }); f.fine(() => { for (const r of [.05, .1]) f.hoop(oak, [.992, 0, 0], r, .006, { round: 11, turn: [0, PI / 2, 0] }) })
    for (const [x, a, long] of [[.6, .8, .2], [.78, 2.6, .24], [.7, 4.6, .17]] as const) f.bent(bark, [[x, cos(a) * .1, sin(a) * .1], [x + .05, cos(a) * (.12 + long * .5), sin(a) * (.12 + long * .5)], [x + .12, cos(a) * (.1 + long), sin(a) * (.1 + long)]], [.045, .035, .02], { round: 6 }); edge(f, old, [.52, 0, 0], .1, .022, { round: 10, turn: [0, PI / 2, 0], tall: 1.6 }); edge(f, old, [.88, 0, 0], .172, .02, { round: 11, turn: [0, PI / 2, 0], tall: 1.8 })
    f.ball(drift, [.74, .12, 0], [.23, .075, .13], { round: 10 }); f.gem(ice, [.86, .1, .06], .055, .28, { sides: 5, tip: .45, foot: 0, turn: [0, .3, .5] }); f.gem(ice, [.8, -.08, -.1], .05, .24, { sides: 5, tip: .45, foot: 0, turn: [0, -2.4, -.7] }); f.middle(() => { for (let k = 0; k < 4; k++) fang(f, ice, [.5 + k * .09, -.07 - k * .015, .02], [.5 + k * .09, -.2 - (k % 2) * .06, .02], .02, { sides: 4 }) }); f.mark('base', [.45, 0, 0]).mark('tip', [.97, 0, 0])
  })
  t.on(HEAD, () => f.mark('mouth', [.24, .04, 0]).mark('muzzle', [.26, .04, 0]).mark('steam', [.27, .1, 0])); t.on(CHEST, () => f.mark('glow', [-.2, .75, .05]))
})

// ---- three heads on a snowball --------------------------------------------------------------------------------------
const R = .84, AXIS = .85, REACH = [.62, .64] as const, SHOULDER: Vec = [-.04, 1.86, .54], HUB = 1.03, PARTS = ['root', 'wheel', 'torso', 'center', 'right', 'left'] as const
const guns = lordFrame('lord03b', {
  joints: PARTS, rides: ['torso', 'center', 'right', 'left'], middle: 1.5, waist: 1.4, stride: PI * 2 * R, runs: PI * 2 * R, low: ['wheel'], more: 4,
  moves: (j, { time, walk, stride, wind, attack, cast, release }) => {
    const lunge = .72 * attack - .34 * wind - .16 * release, sway = sin(walk) * stride, z = j === 'left' ? -1 : 1
    switch (j) {
      case 'root': return line([0, AXIS, 0], [0, .1 * wind - .16 * attack + .05 * cast + .08 * release, .05 * sway], [lunge, .035 * Math.abs(sin(walk * 1.5)) * stride, 0])
      case 'wheel': return line([0, AXIS, 0], [0, -walk - lunge / R, 0], [lunge, 0, 0])
      case 'torso': return line([0, 1.56, 0], [.06 * sway, .16 * wind - .14 * attack + .12 * cast - .05 * release, -.05 * sway], [0, .018 * sin(time * 2) - .04 * cast, 0])
      case 'center': return line([.16, 2.06, 0], [.12 * sin(time * 1.4) * (1 - cast) - .08 * sway, .04 * sin(time * 2) + .22 * wind - .42 * attack + .5 * cast + .3 * release, 0], [.24 * attack - .12 * wind - .32 * release, .1 * cast, 0])
      default: return line([.1, 1.9, .56 * z], [z * (.36 + .06 * sin(time * 1.7 + z) + .34 * cast - .42 * attack), .05 * sin(time * 2.3 + z) + .16 * wind - .2 * attack + .48 * cast + .22 * release, z * (.1 + .1 * cast)], [.16 * attack - .26 * release * cos(.36), .06 * cast, -.26 * release * z * .35])
    }
  },
  ends: { root: { to: [-.35, .22, .1], lie: [.25, .12, .16] }, wheel: { to: [1.05, .8, -.75], lie: [.7, -2.4, .2], at: .04 }, center: { to: [.42, .38, .28], lie: [.4, -.35, .5], at: .1 }, right: { to: [-.1, .34, 1.02], lie: [1.0, -.2, .7], at: .14 }, left: { to: [-.3, .5, -.72], lie: [-.8, .1, -.4], at: .1 } },
  also: (pose) => { const n = PARTS.length, q = pose.turned(0); for (const side of [0, 1] as const) { const z = side ? -1 : 1; pose.limb(n + side * 2, n + 1 + side * 2, pose.spot(2, [SHOULDER[0], SHOULDER[1] - 1.56, SHOULDER[2] * z]), pose.spot(0, [.0, .0, HUB * z]), spun(q, [-.8, .15, .75 * z]), REACH[0], REACH[1]) } },
})
const howitzer: Kin[string] = { name: 'lord03b', rig: guns.rig, build(f) {
  const { on } = guns, n = PARTS.length
  // Everything he rolled over is still in it.
  on(f, 'wheel', () => f.at([0, AXIS, 0], () => {
    brushed(f, p => { const s = speck(p[0], p[1], p[2], .3), q = speck(p[2], p[0], p[1], .16); return Math.abs(p[2] + q * .06) < .17 ? [0x716a5e, .62 + s * .3] : s + q * .4 > .15 ? [0x758b9b, .7] : s < -.3 ? [0x857d6d, .5] : undefined }, () => f.ball(w.matt(0xb9c2c7, 0xcfd5d6), [0, 0, 0], [R, R, R * .98], { round: 22 })); f.around(9, R * .97, ([x, y], a, k) => f.at([cos(a) * R * .97, sin(a) * R * .97, 0], [0, a, 0], () => f.block(k % 3 ? drift : ice, [0, 0, 0], [.09, .16, .3 + (k % 2) * .08], { edge: .3 })), .2)
    const out = (a: number, tilt: number, work: () => void) => f.at([cos(a) * cos(tilt) * R * .95, sin(a) * cos(tilt) * R * .95, sin(tilt) * R * .95], [0, 0, 0], work), away = (a: number, tilt: number): Vec => [-Math.atan2(sin(tilt), cos(a) * cos(tilt)) * 0, a - PI / 2, tilt]
    out(.7, .7, () => fir(f, [0, 0, 0], away(.7, .7), .42)); out(2.7, -.74, () => fir(f, [0, 0, 0], away(2.7, -.74), .38)); f.middle(() => { out(4.5, .72, () => fir(f, [0, 0, 0], away(4.5, .72), .36)); out(5.4, -.14, () => f.at([0, 0, 0], away(5.4, -.14), () => { f.hoop(oak, [0, .03, 0], .2, .026, { round: 10 }); for (let k = 0; k < 3; k++) f.rod(oak, [0, .03, 0], .014, .014, .2, { round: 4, turn: [0, PI / 2, k * PI * 2 / 3] }) })); out(2.0, .1, () => { for (const z of [-.05, .06]) f.bent(end, [[0, -.05, z], [cos(2.2) * .3, sin(2.2) * .3, z * 1.5 + .05]], .016, { round: 4 }) }); out(1.6, -.52, () => f.at([0, 0, 0], away(1.6, -.52), () => { f.ball(brick, [0, .02, 0], [.19, .05, .19], { round: 11 }); f.hoop(old, [0, .03, 0], .18, .018, { round: 11 }); f.ball(old, [0, .06, 0], [.055, .04, .055], { round: 7 }) })); out(5.6, -.5, () => f.at([0, 0, 0], away(5.6, -.5), () => { f.rod(oak, [0, -.1, 0], .022, .022, .34, { round: 5 }); f.block(end, [.02, .17, 0], [.26, .1, .03], { edge: .15 }) })); out(3.5, .5, () => f.at([0, .0, 0], away(3.5, .5), () => trophy(f, .1, { look: tusk }))) })
    for (const [a, tilt, s] of [[1.15, .35, 1], [2.1, .5, .8], [3.9, -.4, 1.1], [5.1, .42, .9], [.0, -.45, .8]] as const) out(a, tilt, () => f.gem(ice, [0, -.04, 0], .07 * s, .26 * s, { sides: 5, tip: .45, foot: 0, turn: away(a, tilt + .2) }))
    f.both(() => { f.rod(oak, [0, 0, R * .84], .36, .32, .16, { round: 14, turn: [0, 0, PI / 2] }); f.rod(end, [0, 0, R * .84 + .15], .27, .25, .03, { round: 12, turn: [0, 0, PI / 2] }); edge(f, brick, [0, 0, R * .84 + .07], .345, .035, { round: 14, turn: [0, 0, PI / 2], tall: 1.5 }); f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * PI / 3; f.block(oak, [cos(a) * .3, sin(a) * .3, R * .84 + .165], [.17, .07, .04], { edge: 0, turn: [0, a, 0] }) } }) })
  }))
  // The saddle he sits on, and what there is of him.
  on(f, 'root', () => { f.both(() => { f.rod(old, [0, AXIS, .9], .07, .055, .22, { round: 8, turn: [0, 0, PI / 2] }); fang(f, ice, [0, AXIS, 1.1], [0, AXIS, 1.34], .07, { sides: 6 }) }); f.both(() => { f.bent(oak, [[-.1, AXIS, .93], [-.12, 1.3, .92], [-.08, 1.6, .56]], [.06, .062, .055], { round: 7 }) }); f.block(oak, [-.04, 1.66, 0], [.62, .09, 1.16], { edge: .15 }); f.fine(() => { for (const x of [-.26, 0, .22]) f.block(end, [x, 1.6, 0], [.1, .06, 1.24], { edge: 0 }) }) })
  const trunk: Lump[] = [{ at: [.02, 1.86, 0], r: [.36, .27, .46] }, two({ at: [-.06, 1.9, .34], r: [.26, .22, .26] }), { at: [-.12, 2.0, 0], r: [.28, .24, .34] }]
  on(f, 'torso', () => {
    mould(f, coat, trunk, { from: [0, 1.88, -.2], to: [0, 1.88, .2], rings: 9, round: 13, soft: .08 }); shaggy(f, fur, skinOf(trunk, { from: [0, 1.88, -.2], to: [0, 1.88, .2], soft: .08 }), { from: .08, to: .92, rows: 6, many: 10, long: .3, wide: .09, way: [.1, -1, 0], off: .32, unless: (p, o) => o[1] < -.35 })
    f.turned(brick, [.02, 1.74, 0], [[.4, -.07], [.45, -.05], [.45, .05], [.4, .07]], { round: 18, wide: 1.28, crease: 3 }); edge(f, w.brass, [.02, 1.79, 0], .435, .016, { round: 18, wide: 1.28 }); f.at([.475, 1.74, 0], () => { f.block(tusk, [0, 0, 0], [.06, .19, .19], { edge: .18, turn: [0, 0, PI / 4] }); f.ball(w.lamp(0xcc8a38), [.04, 0, 0], [.024, .045, .045], { round: 7 }) }); f.at([.05, 1.62, 0], () => ridge(f, 1.45)); f.mark('glow', [-.25, 2.75, .05])
  })
  const log = (s: number) => { f.at([.1 * s, .02 * s, 0], [0, .04, 0], () => { const aim: Vec = [0, -PI / 2, 0]; f.turned(bark, [0, 0, 0], [[.085, .0], [.104, .22], [.122, .46], [.12, .5], [.088, .5], [.08, .36]].map(([r, y]) => [r * s, y * s] as const), { round: 11, turn: aim, crease: .5 }); f.ball(bore, [.4 * s, 0, 0], [.02 * s, .088 * s, .088 * s], { round: 10 }); f.keep(() => f.ball(cold, [.43 * s, 0, 0], [.03 * s, .042 * s, .042 * s], { round: 7 })); for (const x of [.2, .38]) f.rod(brick, [(x + .03) * s, 0, 0], (.104 + x * .044) * s, (.103 + x * .042) * s, .06 * s, { round: 11, turn: [0, PI / 2, 0], open: true }); f.middle(() => { for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; fang(f, ice, [.46 * s, cos(a) * .115 * s, sin(a) * .115 * s], [(.56 + (k % 2) * .05) * s, cos(a) * .15 * s, sin(a) * .15 * s], .03 * s, { sides: 4 }) } }) }) }
  const heads = [['center', 1.42, [.2, 1.98, 0], ''], ['right', 1.14, [.14, 1.84, .56], '2'], ['left', 1.14, [.14, 1.84, -.56], '3']] as const
  for (const [j, s, at, no] of heads) { const b = guns.b[j], h = guns.home(j); f.on(b).at([at[0] - h[0], at[1] - h[1], at[2] - h[2]], () => { face(f, b, b, s, true); log(s); f.mark('muzzle' + no, [.62 * s, .04 * s, 0]); if (!no) f.mark('mouth', [.62 * s, .04 * s, 0]) }) }
  // His arms hold the axle, right and left of it.
  f.both(side => { f.on(n + side * 2); mould(f, coat, MUSCLES.arm(.17, REACH[0], .15), { from: [0, 0, 0], to: [0, -REACH[0], 0], rings: 4, round: 7, soft: .05 }); shaggy(f, fur, skinOf([{ at: [0, 0, 0], r: .185, to: [0, -REACH[0], 0], end: .16 }], { from: [0, 0, 0], to: [0, -REACH[0], 0], caps: [.2, .2] }), { from: .1, to: .82, rows: 3, many: 9, long: .28, wide: .075, off: .28, seed: 6 }); f.on(n + 1 + side * 2); mould(f, dusk, MUSCLES.fore(.15, REACH[1]), { from: [0, 0, 0], to: [0, -REACH[1], 0], rings: 5, round: 8, soft: .05, stroke: dusky }); f.turned(brick, [0, -.34, 0], [[.145, -.1], [.165, -.07], [.17, .07], [.15, .1]], { round: 11, crease: 3 }); edge(f, w.brass, [0, -.44, 0], .15, .014, { round: 11 }); f.at([0, -REACH[1], 0], () => fist(f, dusk, .15, w.bone(0x3a3c42), dusky, .7)) })
} }

export const LORDS_C: Kin = { lord03a: ogre, lord03b: howitzer }
