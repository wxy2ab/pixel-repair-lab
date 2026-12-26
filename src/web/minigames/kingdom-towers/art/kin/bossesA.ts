// The ogre who grinds up whatever stands in his way.
import type { Kin } from '../kin'
import { type Build, CHEST, HAND_L, HEAD, HIPS, JAW, PROP, wave } from '../moves'
import * as w from '../wear'
import type { Vec } from '../wear'
import { arrow, brawn, girdle, guard, ink, nail, old, PI, rope, rusty, seam, strap, tooth, trophy } from './bossBody'
import { brushed, cut, edge, eye, fang, horned, laid, type Lump, mould, rise, rivets, speck, type Stroke, teeth, two } from './bossFlesh'
import { BELLY, blow, boss, CAP, free, giant, hung, joins, onProp, spell, type Stand, swell, tread } from './bossKit'
import { Loom, pin, sail, solids, tongues } from './loom'
import { sized } from './tack'

// ---- the ogre --------------------------------------------------------------------------------------------------
const OG: Build = { carry: 'club', hip: .46, wide: .155, thigh: .21, shin: .19, ankle: .085, waist: .1, shoulder: [.0, .33, .33], neck: [.17, .315, 0], arm: .27, fore: .27, hunch: .14, feet: [.46, .34] }
const clubUp = [.12, .02, 1.3, .35, 1.85, 0], ogreRig = giant(OG, {
  fat: 1.25, lie: [.27, .33], pace: { sway: .13, roll: .11 },
  rest: (s, t) => { s.prop = [.16, -.3, 1.12, -.5, 2.2, 0]; s.prop[4] += wave(t) * .03; s.rh = onProp(); s.lh = free([.1, -.86, -1.5]) },
  ready: (s, t) => { s.prop = [...clubUp] as Stand['prop']; s.prop[4] += wave(t) * .1; s.prop[1] += wave(t, .1) * .04; s.rh = onProp(); s.lh = free([.5, -.42 + wave(t, .3) * .04, -1.0]); s.jaw = .25 },
  // He scratches his belly.
  idle: (s, t) => { const k = swell(t, .2, .34, .62, .76), a = t * PI * 14; s.lh = free([.1 + .58 * k + Math.cos(a) * .035 * k, -.86 + .12 * k + Math.sin(a) * .07 * k, -1.5 + 1.13 * k]); s.head[1] -= .16 * k; s.belly[1] += Math.sin(a) * .02 * k; s.jaw = .12 + .2 * k },
  acts: {
    hit: blow({ prop: [clubUp, [-.38, .78, .5, .1, 2.8, 0], [.98, -.25, .1, 0, -.25, 0], [.86, -.74, .05, 0, -.36, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .1, .04, 0, .1, 0], [.34, -.26, 0, 0, -.12, 0], [.38, -.44, 0, 0, -.16, 0]], chest: [[.1, 0, 0], [.35, .46, .05], [-.05, -.42, 0], [-.08, -.6, 0]], head: [[0, 0, 0], [0, -.05, 0], [0, .06, 0], [0, .16, 0]], jaw: [[.25], [.5], [1], [.7]] }, (s, t) => { joins(s, -.13, swell(t, .06, .22, .7, .9)); tread(s, t, { long: .5, high: .34 }) }),
    hit2: blow({ prop: [clubUp, [-.3, .08, 1.45, 2.3, .3, 0], [.92, -.35, .25, .1, -.12, 0], [.1, -.12, -1.35, -2.2, .2, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.14, -.1, .12, .5, 0, .04], [.28, -.18, -.02, -.3, 0, 0], [.26, -.14, -.12, -.75, 0, -.06]], chest: [[.1, 0, 0], [.95, .08, .06], [-.2, -.22, 0], [-.95, -.08, -.06]], lh: [[.5, -.42, -1], [.55, -.25, -.9], [-.1, -.3, -1.7], [-.3, -.35, -1.8]], jaw: [[.25], [.4], [.9], [.5]] }, (s, t) => tread(s, t, { long: .4, high: .2 })),
    // The belly comes first.
    hit3: blow({ hips: [[0, 0, 0, 0, 0, 0], [-.34, -.2, 0, 0, -.22, 0], [.62, .06, 0, 0, .3, 0], [.5, -.06, 0, 0, .2, 0]], chest: [[.1, 0, 0], [0, -.3, 0], [0, .3, 0], [0, .16, 0]], prop: [clubUp, [-.1, -.1, 1.7, .8, 1.2, 0], [-.35, .1, 1.95, 1.3, .9, 0], [-.2, .0, 1.8, 1.0, 1.1, 0]], lh: [[.5, -.42, -1], [.1, -.4, -1.6], [-.45, -.1, -1.95], [-.3, -.2, -1.8]], jaw: [[.25], [.1], [1], [.8]] }, (s, t) => tread(s, t, { long: .7, high: .25 })),
    cast: spell({ prop: [clubUp, [.55, -.62, .5, 0, .5, 0], [.05, .98, .28, .05, 1.95, 0], [.95, -.2, .1, 0, -.1, 0], [.86, -.74, .05, 0, -.36, 0]], hips: [[0, 0, 0, 0, 0, 0], [.06, -.3, 0, 0, -.1, 0], [-.12, .14, -.16, 0, .14, -.12], [.1, -.3, 0, 0, -.1, 0], [.14, -.46, 0, 0, -.14, 0]], chest: [[.1, 0, 0], [.1, -.5, 0], [.05, .44, 0], [0, -.4, 0], [0, -.6, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .3, 0], [0, 0, 0], [0, .15, 0]], jaw: [[.25], [.1], [.9], [1], [.6]], right: [[-.36, 0, .53, 0, .5], [-.3, 0, .53, 0, .4], [.12, .74, .6, .4, .2], [.16, 0, .6, 0, .2], [.16, 0, .6, 0, .2]] }, (s, t) => joins(s, -.13, swell(t, .02, .1, .72, .95))),
  },
})
const og = solids(OG, 1.35), oloom = new Loom(ogreRig), ofront = oloom.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: og.legs, off: .03, way: [1, 0, 0], at: (u, v) => [.235 - .02 * v - .05 * u * u, -.06 - .29 * v, u * (.13 + .02 * v)] })
const oback = oloom.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: og.legs, off: .03, way: [-1, 0, 0], at: (u, v) => [-.225 - .02 * v + .05 * u * u, -.02 - .33 * v, u * (.16 + .02 * v)] })
const opelt = oloom.net({ on: CHEST, across: 5, down: 5, stiff: [.12, .02], over: [[CHEST, [-.08, .14, -.12], CHEST, [-.08, .14, .12], .27], [HIPS, [0, 0, -.12], HIPS, [0, 0, .12], .24]], off: .03, way: [-1, 0, 0], at: (u, v) => [-.24 - .12 * Math.sin(v * 2.6) + .16 * u * u, .33 - .52 * v, u * (.3 - .04 * v)] })
const skulls = [[.1, .25], [-.06, .27]].map(([x, z]) => oloom.net({ on: HIPS, across: 1, down: 2, stiff: [.06, .02], over: og.legs, off: .035, way: [0, 0, 1], at: (_, v) => [x, -.02 - .16 * v, z] }))
const ochain = oloom.net({ on: HAND_L, across: 1, down: 3, stiff: [.01, .01], drag: 1.6, over: og.legs, off: .02, at: (_, v) => [.03, -.2 - .2 * v, -.06] })
const ruddy = 0x945c48, tan = w.skin(0x94704f, 0xa27c5a), mane = w.fur(0x4a3a2e, 0x66503c)
const weathered: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .075); return n[1] < -.55 ? [0x7a5540, .4] : s > .3 ? [0x855c42, (s - .3) * 1.1] : s < -.42 ? [0xc7a27a, (-s - .42) * 1.1] : undefined }
const chest: Lump[] = [{ at: [.0, .17, 0], r: [.24, .24, .31] }, two({ at: [.13, .225, .135], r: [.13, .085, .15], turn: [0, -.2, .15] }), two({ at: [-.03, .345, .17], r: [.14, .09, .17], turn: [0, 0, .3] }), { at: [-.13, .28, 0], r: [.19, .17, .22] }, two({ at: [-.12, .12, .17], r: [.14, .2, .13] }), { at: [.02, .3, 0], r: .14, to: [.17, .33, 0], end: .125 }, two(cut({ at: [-.33, .16, .0], r: [.06, .26, .03], k: .05 }))]
const paunch: Lump[] = [{ at: [.09, .06, 0], r: [.27, .23, .3] }, { at: [.13, -.05, 0], r: [.24, .17, .27] }, two({ at: [-.03, -.05, .17], r: [.16, .12, .14] })]
const ogreModel = boss('ogre', OG, oloom.rig(), t => {
  const { f } = t
  // Pelvis, chest with a hump of muscle on it, and in front of all that the belly.
  t.on(HIPS, () => mould(f, tan, [{ at: [0, 0, 0], r: [.21, .15, .24] }, two({ at: [-.1, -.06, .1], r: [.13, .12, .12] })], { from: [0, 0, 0], rings: 5, round: 13, soft: .06, stroke: weathered }))
  t.on(CHEST, () => {
    mould(f, tan, chest, { from: [-.02, .0, 0], to: [-.0, .24, 0], rings: 12, round: 18, soft: .055, stroke: weathered, fold: .06, part: [.16, 1] })
    seam(f, w.skin(0xc49a80), rope, chest, .055, [.27, .3, .04], [.23, .17, .2])
    arrow(f, [-.18, .37, -.2], [.4, .5, -.5], .22); arrow(f, [-.27, .3, -.12], [.2, .95, -.2], .17)
  })
  t.on(BELLY, () => { mould(f, tan, paunch, { from: [.02, -.01, 0], to: [.02, .06, 0], rings: 10, round: 17, soft: .06, front: .3, stroke: (p, n) => { const b = rise(p[0] + p[1] * .1, .12, .3) * (1 - .4 * Math.abs(n[2])); return [0xc4a27c, b * .7] } }); f.fine(() => f.ball(w.skin(0x5c4030), [.352, -.03, 0], [.018, .016, .02], { round: 7 })); seam(f, w.skin(0xcaa48a), rope, paunch, .06, [.3, .15, -.16], [.34, -.02, -.17], { bow: .012 }) })
  // A head that is mostly jaw.
  t.on(HEAD, () => {
    mould(f, tan, [{ at: [-.0, .15, 0], r: [.155, .15, .145] }, two({ at: [.13, .205, .015], r: .036, to: [.1, .19, .115], end: .034 }), two({ at: [.095, .085, .085], r: [.065, .05, .055] }), { at: [.115, .07, 0], r: [.075, .045, .095] }, { at: [.175, .125, 0], r: [.05, .042, .05] }, { at: [.13, .18, 0], r: .035, to: [.18, .13, 0], end: .036 }, two({ at: [.168, .11, .036], r: [.034, .028, .028], k: .02 }), two(cut({ at: [.168, .165, .064], r: [.042, .026, .034], k: .03 })), two(cut({ at: [.205, .095, .02], r: [.02, .016, .013], k: .012 }))], { from: [0, .13, 0], rings: 15, round: 20, front: .5, soft: .035, fold: .03, dark: .55, stroke: (p, n) => { const nose = rise(p[0], .16, .2) * rise(p[1], .19, .13) * rise(Math.abs(p[2]), .08, .03); return nose > .05 ? [ruddy, nose * .75] : weathered(p, n) } })
    f.both(() => eye(f, [.128, .164, .064], .03, { iris: w.lamp(0xc98a2c), white: w.plain(0xd9c79a), lid: tan, top: .4, low: .2, mean: .4, to: [.1, -.02] }))
    f.both(s => { mould(f, tan, [{ at: [-.0, .14, .13], r: .035, to: [-.05, .19, .235], end: .012 }, { at: [-.03, .13, .19], r: [.03, .045, .06], turn: [.3, 0, -.5] }, cut({ at: [.01, .15, .19], r: [.03, .028, .05], turn: [.3, 0, -.5], k: .02 })], { from: [-.012, .145, .15], to: [-.04, .165, .21], rings: 5, round: 8, soft: .02, stroke: p => Math.abs(p[2]) > .2 ? [ruddy, .5] : undefined }); if (!s) f.fine(() => edge(f, w.brass, [-.035, .085, .215], .026, .011, { round: 8, turn: [0, 0, PI / 2] })) })
    teeth(f, tooth, [.16, .052, 0], [.06, .078], 6, .04, { down: true, seed: 5, spread: 1.0 })
    // An iron cap that was a cauldron once, with the horns of a bull.
    brushed(f, (p) => speck(p[0], p[1], p[2], .05) > .25 ? [0x7a5238, .55] : undefined, () => f.ball(old, [-.012, .185, 0], [.176, .165, .168], { round: 13, from: .5, turn: [0, .16, 0] }))
    f.at([-.012, .19, 0], [0, .16, 0], () => { edge(f, rusty, [0, 0, 0], .177, .016, { round: 14, wide: .955, tall: 1.5 }); rivets(f, old, [0, .034, 0], .172, 9, .013, .955); f.bent(rusty, Array.from({ length: 7 }, (_, k): Vec => { const a = k / 6 * PI; return [Math.cos(a) * .18, Math.sin(a) * .169, 0] }), .017, { round: 5, flat: 1.6 }) })
    f.both(() => { horned(f, w.bone(0x8a7a5e), [[-.01, .235, .13], [-.0, .265, .235], [.05, .345, .315], [.1, .455, .3]], .055, { tip: 0xe2d6b4, root: 0x5a4a38, many: 8, round: 7 }); edge(f, rusty, [-.008, .245, .155], .056, .014, { round: 9, turn: [0, 0, 1.25], tall: 1.4 }) })
  }).on(JAW, () => {
    mould(f, tan, [{ at: [.05, .0, 0], r: [.14, .065, .13] }, { at: [.14, .0, 0], r: [.075, .055, .098] }, { at: [.17, -.03, 0], r: [.045, .035, .05] }, { at: [-.0, -.075, 0], r: [.14, .07, .145] }, cut({ at: [.12, .075, 0], r: [.12, .045, .085], k: .02 })], { from: [.05, -.01, 0], rings: 9, round: 14, front: .35, soft: .035, fold: .03, stroke: weathered }); f.ball(w.plain(0x5a2c28), [.09, .035, 0], [.09, .018, .07], { round: 8 })
    f.both(() => horned(f, tooth, [[.155, .03, .066], [.185, .075, .085], [.178, .135, .092]], .025, { many: 5, ribs: 0, root: 0x8a7650, round: 6 })); teeth(f, tooth, [.175, .034, 0], [.055, .06], 5, .04, { seed: 9 })
    f.fine(() => { for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2.1; f.blade(mane, [.12 + Math.cos(a) * .075, -.03, Math.sin(a) * .1], [.13 + Math.cos(a) * .1, -.1 - (k % 3) * .015, Math.sin(a) * .11], .016) } })
  })
  brawn(t, { arm: tan, hand: tan, leg: tan, r: .112, q: .108, h: .098, R: .14, Q: .112, long: .25, broad: .13, nail, hands: ['fist', 'open'], stroke: (p, n) => weathered(p, n) })
  // Straps, a belt as broad as a man's leg is long, skulls that knock against each other, and hide in front and behind.
  t.on(CHEST, () => { girdle(f, strap, chest, .055, [[.2, .33, .19], [.285, .2, .05], [.27, .06, -.12], [.12, -.03, -.27], [-.12, .02, -.27], [-.31, .16, -.08], [-.29, .31, .12], [-.1, .43, .22], [.08, .43, .23], [.2, .33, .19]], .034, { many: 14 }); f.at(laid(chest, .055, [[.3, .16, 0]], .016)[0], [0, -PI / 2 + .1, 0], () => edge(f, rusty, [0, 0, 0], .04, .014, { round: 10 })) })
  t.on(HIPS, () => {
    f.turned(strap, [.02, .0, 0], [[.225, -.05], [.258, -.044], [.262, .034], [.23, .045]], { round: 16, wide: 1.12, crease: 3 }); edge(f, rusty, [.02, .036, 0], .254, .012, { round: 16, wide: 1.12 }); edge(f, rusty, [.02, -.046, 0], .25, .012, { round: 16, wide: 1.12 }); rivets(f, old, [.02, -.006, 0], .258, 16, .016, 1.12)
    f.at([.315, -.13, 0], [0, -.15, 0], () => trophy(f, .06, { horns: w.bone(0x6b5a44), eye: ink }))
    const furry = w.matt(0x4c3b2a, 0x67503a); sail(f, furry, ofront, { folds: 1, deep: .008, across: 6, down: 4, hem: tongues(4, .16), lining: strap }); sail(f, furry, oback, { folds: 1, deep: .01, across: 6, down: 4, hem: tongues(4, .16), lining: strap })
    f.middle(() => { for (const net of [ofront, oback]) for (let k = 0; k < 6; k++) pin(f, net, -.85 + k * .34, .5 + (k % 2) * .22, () => fang(f, w.matt([0x5a4632, 0x6d5640, 0x4a3828][k % 3]), [0, .04, 0], [.025, -.1, 0], .034, { sides: 3, by: [.03, -.02, 0], thick: .9, flat: .45, up: [1, 0, 0] })) })
    skulls.forEach((net, k) => { f.middle(() => f.bent(rope, [[net.home[0][0], .02, net.home[0][2] - .01], [net.home[0][0], -.08, net.home[0][2]]], .008, { round: 4 })); hung(f, net, .72, [PI / 2 + [-.35, .3][k], -.1, 0], () => trophy(f, [.062, .068][k], { long: k === 1 ? .4 : 0, horns: k === 1 ? w.bone(0x7a6a52) : undefined })) })
  })
  t.on(CHEST, () => {
    sail(f, w.matt(0x3a2c22, 0x54402f), opelt, { folds: 2, deep: .02, across: 8, down: 5, hem: tongues(5, .14, false, .1), lining: strap, lift: .012 }); const locks = [0x4a392b, 0x5e4936, 0x6f5840, 0x53412f].map(c => w.matt(c))
    for (let j = 0; j < 5; j++) for (let k = 0; k < (f.far ? 5 : 8); k++) pin(f, opelt, -.9 + k * (f.far ? .42 : .255) + (j % 2) * .1, .03 + j * .19, () => fang(f, locks[(k * 3 + j) % 4], [-.02, .05, 0], [.03, -.125 - (k % 3) * .02, ((k * 5) % 3 - 1) * .02], f.far ? .055 : .04, { sides: 3, by: [.035, -.03, 0], thick: .9, flat: .45, up: [1, 0, 0] }), .004)
    f.both(() => f.tufts(mane, [-.05, .375, .2], .11, 7, .1, { droop: .3, wide: 1.2, turn: [0, .2, .35] }))
  })
  t.pair(CAP, f_ => { f_.at([0, .035, .02], [0, 0, 0], () => guard(f_, old, rusty, .142, { spikes: 3, layers: 2, tall: 1.1, spike: w.bone(0xbfae86), tilt: .42 })) })
  t.pair([HAND_L - 2, HAND_L], (_, s) => { f.turned(strap, [0, 0, 0], [[.088, -.21], [.106, -.19], [.122, -.09], [.112, -.075]], { round: 12, crease: 3 }); edge(f, rusty, [0, -.2, 0], .1, .012, { round: 12 }); f.middle(() => f.around(5, .112, ([x, , z]) => fang(f, old, [x, -.14, z], [x * 1.5, -.145, z * 1.5], .02, { sides: 5 }))); if (s) edge(f, old, [0, -.23, 0], .078, .013, { round: 11 }) })
  t.on(HAND_L, () => f.fine(() => { for (let k = 0; k < 5; k++) hung(f, ochain, k / 4, [k % 2 ? 1.5 : 0, 0, PI / 2], () => edge(f, old, [0, 0, 0], .014, .009, { round: 5, tall: 1.2 })) }))
  // Half a tree with iron around it.
  t.on(PROP, () => {
    f.mark('base', [.3, 0, 0]).mark('tip', [.8, 0, 0]); const bark = w.pole(0x6a4c32), spike = w.iron(0x8d939b)
    f.bent(bark, [[-.2, 0, 0], [-.05, .004, 0], [.1, 0, .004], [.3, .008, 0], [.45, 0, .0], [.62, .006, .006], [.76, 0, 0], [.82, 0, 0]], [.036, .034, .036, .05, .075, .105, .108, .09], { round: 10 })
    f.ball(old, [-.21, 0, 0], [.03, .045, .045], { round: 9 }); f.middle(() => { for (let k = 0; k < 4; k++) edge(f, strap, [-.12 + k * .066, 0, 0], .034, .014, { round: 6, turn: [0, -PI / 2 + .12, 0], tall: 1.8 }) })
    for (const [x, r] of [[.43, .078], [.74, .114]] as const) f.at([x, .004, 0], [0, -PI / 2, 0], () => { f.turned(rusty, [0, 0, 0], [[r * .96, -.03], [r * 1.1, -.024], [r * 1.1, .024], [r * .96, .03]], { round: 11, crease: 3 }); rivets(f, old, [0, 0, 0], r * 1.08, 6, .016) })
    for (let k = 0; k < 10; k++) { const a = k * 2.4, x = .49 + (k % 4) * .068, r = .085 + (x - .49) * .1; f.at([x, 0, 0], [0, 0, a], () => { fang(f, spike, [0, r * .8, 0], [.016, r + .092, 0], .03, { sides: 6, by: [.006, r + .025, 0], thick: .62 }) }) }
    f.at([.82, 0, 0], () => fang(f, spike, [-.01, 0, 0], [.13, 0, 0], .04, { sides: 7, by: [.05, 0, 0] }))
  })
  t.on(HEAD, () => f.mark('mouth', [.2, .06, 0]).mark('muzzle', [.22, .06, 0]).mark('glow', [.17, .165, 0]).mark('top', [0, .4, 0]).mark('steam', [.23, .1, 0]))
})
export const OGRE: Kin = { ogre: sized(ogreModel, 1.56) }
