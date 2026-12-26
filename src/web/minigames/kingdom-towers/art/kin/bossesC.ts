// Fire in the shape of a man: the fiend from below the bridge of lava, and the king of all of them, who sits on the throne at the end
// of the world.
import type { Kin } from '../kin'
import { type Build, CHEST, HAND, HAND_L, HEAD, HIPS, JAW, LEG, PROP, SHIN, wave } from '../moves'
import * as w from '../wear'
import type { Vec } from '../wear'
import { batwing, brawn, crack, guard, lame, MUSCLES, old, PI, strap, tooth, trophy } from './bossBody'
import { brushed, cut, edge, eye, fang, glare, horned, type Lump, mould, rise, rivets, shaggy, skinOf, speck, type Stroke, teeth, two } from './bossFlesh'
import { BELLY, blow, boss, CAP, flaps, free, giant, joins, onProp, spell, type Stand, swell, tread } from './bossKit'
import { Loom, pin, sail, solids, strand, tongues } from './loom'
import { flames } from './regalia'
import { sized } from './tack'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
type Prop = Stand['prop']
const hot = w.lamp(0xcf6a2c), blaze = w.lamp(0xdc9040), basalt = w.rock(0x3a3534, 0x4a4442)

// ---- the fiend ---------------------------------------------------------------------------------------------------
const DE: Build = { carry: 'club', hip: .6, wide: .125, thigh: .27, shin: .25, ankle: .12, waist: .12, shoulder: [.0, .34, .32], neck: [.09, .315, 0], arm: .28, fore: .28, hunch: .14, feet: [.44, .34] }
const guardR: Vec = [.55, -.2, 1.3], guardL: Vec = [.62, -.32, -1.2], still = [[-.36, 0, .5, 0, .5], [.36, 0, -.48, 0, -.14]]
const fiendRig = giant(DE, {
  lie: [.3, .28], pace: { sway: .07, twist: .3, lean: .12 },
  rest: s => { s.rh = free([.18, -.82, 1.42]); s.lh = free([.22, -.82, -1.42]) },
  ready: (s, t) => { s.rh = free([guardR[0], guardR[1] + wave(t, .1) * .05, guardR[2]]); s.lh = free([guardL[0], guardL[1] + wave(t, .6) * .05, guardL[2]]); s.rp = [-.45, -.6, .8]; s.lp = [-.45, -.6, -.8]; s.jaw = .3 },
  // A small flame dances over his palm, and he looks at it.
  idle: (s, t) => { const k = swell(t, .3, .42, .74, .84), lick = wave(t * 9) * .04 + wave(t * 14, .3) * .03; s.rh = free([lerp(.18, .62, k), lerp(-.82, -.3, k), lerp(1.42, .75, k)]); s.head[0] += .24 * k; s.head[1] -= .22 * k; s.jaw = .1 + .14 * k; if (k > .02) { s.prop = [lerp(.2, .72, k), lerp(-.8, .02, k), lerp(1.42, .72, k), 0, 0, 0]; s.size = Math.max(.02, k * (.42 + lick)) } },
  acts: {
    hit: blow({ rh: [guardR, [-.35, .8, 1.75], [1.06, -.4, .05], [.6, -.98, -.95]], lh: [guardL, [.7, .0, -.9], [-.1, -.45, -1.7], [-.3, -.5, -1.7]], hips: [[0, 0, 0, 0, 0, 0], [-.22, .04, .06, .4, .06, .04], [.44, -.2, 0, -.35, -.1, 0], [.42, -.34, -.04, -.6, -.16, -.05]], chest: [[.05, 0, 0], [.8, .3, .1], [-.4, -.3, -.05], [-.95, -.5, -.12]], jaw: [[.3], [.6], [1], [.6]] }, (s, t) => tread(s, t, { long: .55, high: .28 })),
    // Both claws cross in front of him.
    hit2: blow({ rh: [guardR, [-.15, .35, 2.25], [1.0, -.1, -.1], [.45, -.5, -1.1]], lh: [guardL, [-.15, .15, -2.25], [1.0, -.3, .1], [.45, -.75, 1.0]], hips: [[0, 0, 0, 0, 0, 0], [-.26, -.04, 0, 0, .1, 0], [.5, -.16, 0, 0, -.12, 0], [.48, -.26, 0, 0, -.16, 0]], chest: [[.05, 0, 0], [0, .42, 0], [0, -.16, 0], [0, -.38, 0]], head: [[0, 0, 0], [0, .1, 0], [0, .1, 0], [0, .25, 0]], jaw: [[.3], [.8], [1], [.6]] }, (s, t) => tread(s, t, { long: .65, high: .22 })),
    // He leaps and comes down with both fists.
    hit3: blow({ rh: [guardR, [-.1, 1.0, .6], [.95, -.72, .42], [.88, -.85, .45]], lh: [guardL, [-.1, 1.0, -.6], [.95, -.72, -.42], [.88, -.85, -.45]], hips: [[0, 0, 0, 0, 0, 0], [-.05, .5, 0, 0, .14, 0], [.36, -.34, 0, 0, -.2, 0], [.38, -.52, 0, 0, -.26, 0]], chest: [[.05, 0, 0], [0, .5, 0], [0, -.4, 0], [0, -.6, 0]], head: [[0, 0, 0], [0, .1, 0], [0, .2, 0], [0, .4, 0]], right: [still[0], [-.5, .5, .5, -.7, .3], [-.38, 0, .52, 0, .4], [-.38, 0, .52, 0, .4]], left: [still[1], [.1, .62, -.48, -.7, 0], [.56, 0, -.5, 0, -.1], [.56, 0, -.5, 0, -.1]], jaw: [[.3], [.9], [1], [.7]] }),
    // A ball of fire grows above his horns.
    cast: spell({ prop: [[.6, -.2, 0, 0, 0, 0], [.5, -.35, 0, .5, 0, 0], [-.05, 1.12, 0, 2, 0, 0], [1.35, .25, 0, 2.6, 0, 0], [3, -.6, 0, 3, 0, 0]], rh: [guardR, [.45, -.4, .75], [-.08, .92, .82], [1.0, .05, .5], [.75, -.7, .6]], lh: [guardL, [.45, -.4, -.75], [-.08, .92, -.82], [1.0, .05, -.5], [.75, -.7, -.6]], hips: [[0, 0, 0, 0, 0, 0], [.02, -.32, 0, 0, -.1, 0], [-.18, .12, 0, 0, .12, 0], [.38, -.16, 0, 0, -.12, 0], [.4, -.3, 0, 0, -.16, 0]], chest: [[.05, 0, 0], [0, -.4, 0], [0, .5, 0], [0, -.2, 0], [0, -.42, 0]], head: [[0, 0, 0], [0, -.15, 0], [0, .25, 0], [0, .12, 0], [0, .25, 0]], jaw: [[.3], [.2], [.9], [1], [.6]] }, (s, t) => { s.size = Math.max(.02, swell(t, .04, .42, .5, .56) * (1 + wave(t * 17) * .05)); if (t > .55) s.prop[1] = -60; tread(s, t, { long: .5, high: .24, at: .51 }) }),
    // He floats on his wings and draws the heat out of the ground.
    channel: [(s, t) => { const a = wave(t); s.hips[1] += .34 + a * .06; s.chest[1] = .2 + a * .05; s.head[1] = .34 + a * .05; s.jaw = .5 + .1 * a; s.right = [-.25, .3 + a * .05, .3, -.8, .1]; s.left = [-.05, .4 + a * .05, -.3, -.6, -.1]; s.rh = free([.5, -.1 + a * .05, .85]); s.lh = free([.5, -.1 + a * .05, -.85]); s.prop = [.62, -.02 + a * .04, 0, t * PI * 2, 0, 0]; s.size = .75 + wave(t * 3) * .06 }, 36, 1.8],
  },
})
const de = solids(DE, 1.2), fire = new Loom(fiendRig), wings = fire.mover(6, true, flaps([-.15, .3, .1], .3, .36, { steep: 1.15, back: 1.25 }))
const dcloth = (s: 1 | -1) => fire.net({ on: HIPS, across: 3, down: 4, stiff: [.12, .02], over: de.legs, off: .035, way: [s, 0, 0], at: (u, v) => [s * (.16 + .03 * v - .03 * u * u), -.05 - .36 * v, u * (.1 + .02 * v)] }), dfront = dcloth(1), dback = dcloth(-1)
const dtail = fire.net({ on: HIPS, across: 1, down: 6, stiff: [.5, .12], over: de.legs, off: .04, at: (_, v) => [-.14 - .5 * Math.sin(v * 1.5), -.02 - .46 * v * v + .2 * Math.max(0, v - .6), 0] })
const brick = w.skin(0x8a5a4a, 0xa06c58), coal = 0x3a302f, horn = w.bone(0x3b3230)
const scorched: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .07); return n[1] < -.5 ? .76 : s > .25 ? [0x5c3f37, (s - .25) * 1.5] : s < -.45 ? [0xb98771, (-s - .45) * 1.1] : undefined }
/** Arms and legs are burnt to coal from the elbow and the knee on. */
const burnt = (from: number, to: number): Stroke => (p, n) => { const k = rise(-p[1] + speck(p[0], p[1], p[2], .05) * .035, from, to); return k > .04 ? [coal, k * .94] : scorched(p, n) }
const dChest: Lump[] = [{ at: [.0, .17, 0], r: [.185, .22, .26] }, two({ at: [.115, .235, .115], r: [.1, .085, .135], turn: [0, -.15, .12] }), two({ at: [-.03, .345, .16], r: [.12, .09, .165], turn: [0, 0, .35] }), { at: [-.1, .3, 0], r: [.14, .17, .19] }, two({ at: [-.09, .12, .135], r: [.11, .18, .105] }), { at: [.0, .31, 0], r: .13, to: [.1, .345, 0], end: .11 }, two(cut({ at: [-.26, .16, 0], r: [.05, .24, .022], k: .05 }))]
const dBelly: Lump[] = [{ at: [.02, .03, 0], r: [.145, .19, .175] }, two({ at: [.115, .1, .05], r: [.05, .043, .05], k: .022 }), two({ at: [.125, .01, .048], r: [.05, .044, .048], k: .022 }), two({ at: [.115, -.08, .044], r: [.045, .043, .043], k: .022 })]
const fiendModel = boss('demon', DE, fire.rig(), t => {
  const { f, l } = t
  t.on(HIPS, () => { mould(f, brick, [{ at: [0, 0, 0], r: [.155, .14, .185] }, two({ at: [-.07, -.05, .08], r: [.1, .1, .09] })], { from: [0, 0, 0], rings: 5, round: 12, soft: .05, stroke: scorched }) })
  t.on(BELLY, () => { mould(f, brick, dBelly, { from: [.0, .02, 0], rings: 9, round: 15, front: .45, soft: .045, fold: .03, dark: .62, stroke: scorched }); crack(f, hot, dBelly, .045, [[.18, .17, .02], [.18, .08, -.03], [.18, 0, .03], [.16, -.08, 0]], .009, 6) })
  t.on(CHEST, () => {
    mould(f, brick, dChest, { from: [-.02, .04, 0], to: [-.0, .25, 0], rings: 12, round: 18, soft: .045, stroke: (p, n) => { const back = rise(-n[0], .25, .7); return back > .05 ? [coal, back * .7] : scorched(p, n) }, fold: .05, part: [.12, 1] })
    // The heart of a mountain, and the cracks that run from it.
    const c = (path: Vec[], r: number, many = 6) => crack(f, hot, dChest, .045, path, r, many); c([[.18, .4, .02], [.24, .32, -.02], [.24, .24, .01], [.22, .14, -.01], [.2, .04, .01]], .017, 9); c([[.24, .29, .02], [.22, .3, .09], [.17, .35, .15], [.08, .4, .2]], .011); c([[.24, .25, -.02], [.2, .22, -.11], [.16, .25, -.19], [.06, .22, -.25]], .012); c([[.23, .18, .02], [.17, .14, .11], [.12, .06, .17]], .009); c([[.22, .13, -.02], [.17, .1, -.1], [.1, .13, -.2]], .009)
    f.at([.205, .245, 0], [0, 0, 0], () => { f.gem(blaze, [-.02, 0, 0], .034, .07, { sides: 6, turn: [0, -PI / 2, 0], tip: .45, foot: 0 }); f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * PI / 3 + .3; fang(f, basalt, [-.01, Math.cos(a) * .046, Math.sin(a) * .046], [.045, Math.cos(a) * .052, Math.sin(a) * .052], .026, { sides: 4 }) } }) })
    // A row of thorns down his back.
    for (let k = 0; k < 6; k++) { const y = .42 - k * .075, x = -.2 - Math.sin(k * .5) * .06; fang(f, basalt, [x + .04, y, 0], [x - .2 + k * .012, y + .1 - k * .016, 0], .05 - k * .003, { sides: 5, by: [x - .08, y + .01, 0], flat: .7 }) }
  })
  t.on(HEAD, () => {
    const head: Lump[] = [{ at: [-.02, .155, 0], r: [.125, .13, .112] }, two({ at: [.115, .175, .012], r: .032, to: [.055, .225, .105], end: .03 }), two({ at: [.075, .12, .075], r: [.055, .035, .04], turn: [.3, 0, .3] }), { at: [.085, .085, 0], r: [.08, .05, .072] }, { at: [.14, .13, 0], r: [.035, .032, .034] }, two(cut({ at: [.135, .165, .056], r: [.045, .02, .034], turn: [0, 0, .45], k: .02 })), two(cut({ at: [.172, .125, .015], r: [.016, .016, .009], k: .008 })), two({ at: [-.02, .08, .085], r: [.06, .05, .03] })]
    mould(f, brick, head, { from: [0, .14, 0], rings: 14, round: 19, front: .5, soft: .028, fold: .028, dark: .66, stroke: (p, n) => { const top = rise(p[1], .22, .27) + rise(-p[0], .02, .1); return top > .05 ? [coal, Math.min(.85, top)] : scorched(p, n) } })
    f.both(() => eye(f, [.108, .163, .053], .024, { iris: blaze, white: w.lamp(0x9c4422), slit: 1, lid: w.skin(0x5f4038), top: .36, low: .24, mean: .7, to: [.12, 0] }))
    f.both(() => { horned(f, horn, [[.0, .235, .075], [-.05, .31, .16], [-.06, .42, .235], [.01, .53, .25], [.1, .6, .2]], .052, { tip: 0xb06a48, root: 0x2a2322, many: 12, round: 8, ribs: .12 }); fang(f, horn, [.06, .235, .075], [.05, .33, .12], .022, { sides: 5, by: [.075, .285, .1] }); fang(f, horn, [.05, .1, .1], [.0, .06, .19], .024, { sides: 5, by: [.045, .07, .15] }); fang(f, w.skin(0x7a5044), [-.03, .16, .1], [-.13, .24, .23], .042, { sides: 5, by: [-.06, .175, .17], flat: .5, up: [.6, .5, -.4] }) })
    teeth(f, tooth, [.15, .068, 0], [.055, .056], 6, .034, { down: true, seed: 3, spread: 1.05 }); f.both(() => fang(f, tooth, [.135, .075, .036], [.15, .005, .04], .012, { sides: 5 })); flames(f, blaze, [-.075, .265, 0], .17, 5, .5)
  }).on(JAW, () => {
    mould(f, brick, [{ at: [.045, .02, 0], r: [.115, .045, .09] }, { at: [.125, .01, 0], r: [.05, .042, .056] }, { at: [.0, -.03, 0], r: [.1, .05, .09] }, cut({ at: [.11, .07, 0], r: [.095, .035, .06], k: .015 })], { from: [.04, .0, 0], rings: 8, round: 12, front: .3, soft: .025, stroke: scorched }); f.ball(hot, [.085, .036, 0], [.07, .012, .046], { round: 7 }); teeth(f, tooth, [.158, .04, 0], [.05, .05], 6, .03, { seed: 6 })
    f.middle(() => { for (let k = -1; k < 2; k++) fang(f, horn, [.15, -.02, k * .03], [.19 - Math.abs(k) * .02, -.12 + Math.abs(k) * .03, k * .045], .018, { sides: 5, by: [.185 - Math.abs(k) * .02, -.06, k * .04] }) })
  })
  brawn(t, { arm: brick, hand: w.skin(coal), leg: brick, foot: w.skin(coal), r: .105, q: .1, h: .092, R: .125, Q: .092, hands: 'claws', claw: .15, feet: 'hoof', long: .24, broad: .14, nail: w.bone(0x26201f), stroke: scorched, low: burnt(.05, .13) })
  // Everything below the elbows and the knees has been in the fire for too long.
  t.pair(HAND, () => { f.mark('base', [0, -l.fore, 0]).mark('tip', [0, -l.fore - .3, .06]); const fore = MUSCLES.fore(.1, l.fore); f.middle(() => { for (let k = 0; k < 3; k++) crack(f, hot, fore, .03, [[.1 - k * .09, -.05 - k * .02, -.09 + k * .03], [.08 - k * .06, -.13, -.1], [.04 - k * .03, -.22 - k * .02, -.07]], .009, 4) }); for (let k = 0; k < 3; k++) fang(f, basalt, [.07, -.04 - k * .07, 0], [.18 - k * .03, -.0 - k * .07, 0], .034 - k * .004, { sides: 5 }) })
  t.pair(SHIN, () => { f.middle(() => crack(f, hot, MUSCLES.shin(.092, l.shin), .03, [[.07, -.05, .05], [.09, -.12, .01], [.07, -.2, .04]], .009, 4)); fang(f, basalt, [.06, .02, 0], [.16, .07, 0], .036, { sides: 5 }) })
  // Rock has grown over his shoulders, and it has not cooled down yet.
  t.pair(CAP, () => { f.ball(hot, [0, .03, .02], [.125, .1, .125], { round: 8 }); for (const [x, y, z, s, k] of [[.0, .12, .02, .1, 1], [.1, .05, .05, .085, 2], [-.1, .06, .04, .09, 3], [.02, .03, .13, .095, 4], [.07, -.04, .11, .06, 5], [-.07, -.03, .11, .065, 6]] as const) f.rock(basalt, [x, y, z], [s, s * .8, s * .95], k, { rough: .2, fine: 0 }); for (const [x, y, z, h, roll, pitch] of [[0, .16, .04, .2, .35, .1], [.08, .11, .09, .14, .75, -.35], [-.09, .11, .08, .15, .7, .45]] as const) f.gem(basalt, [x, y, z], .042, h, { sides: 5, tip: .7, foot: 0, turn: [0, pitch, roll] }) })
  t.on(HIPS, () => {
    f.turned(strap, [0, .02, 0], [[.17, -.045], [.192, -.036], [.19, .036], [.166, .045]], { round: 14, wide: 1.13, crease: 3 }); rivets(f, old, [0, .02, 0], .19, 14, .016, 1.13); f.at([.205, .0, 0], () => trophy(f, .064, { eye: blaze, horns: horn })); for (const net of [dfront, dback]) sail(f, w.leather(0x3b2b28, 0x4c3833), net, { folds: 1, deep: .01, across: 6, down: 4, hem: tongues(3, .22, false, .12), lining: strap }); f.on(HIPS)
    strand(f, w.skin(0x6d483d, 0x4a3632), dtail, 0, .042, { flat: 1, tip: .3, belly: .06, parts: 9, round: 6 })
  })
  pin(f, dtail, 0, .99, () => f.plate(basalt, [0, .02, 0], [[0, .06], [-.075, -.04], [-.05, -.06], [0, -.2], [.05, -.06], [.075, -.04]], .03, { sharp: true, edge: .5 }), 0)
  for (const s of [1, -1] as const) batwing(f, wings + (s > 0 ? 0 : 3), s, { arm: .3, hand: .36, fan: .4, deep: .66, web: w.skin(0x6a3d33, 0x54302a), spar: w.skin(0x4a3430), claw: horn, thick: .03, torn: .1 })
  t.on(PROP, () => { f.ball(hot, [0, 0, 0], [.15, .15, .15], { round: 10 }); f.ball(blaze, [0, 0, 0], [.12, .165, .12], { round: 7 }); for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 1 - (k + .5) / 4.5, r = Math.sqrt(1 - y * y); fang(f, k % 2 ? hot : blaze, [Math.cos(a) * r * .1, y * .1, Math.sin(a) * r * .1], [Math.cos(a + .5) * r * .22, y * .16 + .14, Math.sin(a + .5) * r * .22], .06, { sides: 4, by: [Math.cos(a) * r * .21, y * .2 + .03, Math.sin(a) * r * .21] }) } })
  t.on(HEAD, () => f.mark('mouth', [.16, .05, 0]).mark('muzzle', [.19, .05, 0]).mark('glow', [.13, .165, 0]).mark('top', [0, .5, 0]).mark('flame', [-.08, .3, 0]).mark('smoke', [.19, .07, 0])); t.pair(CAP, () => f.mark('flame', [0, .14, .06]))
})

// ---- the king of all fiends --------------------------------------------------------------------------------------
const DK: Build = { carry: 'great', hip: .72, wide: .135, thigh: .33, shin: .3, ankle: .1, waist: .13, shoulder: [.0, .38, .36], neck: [.05, .345, 0], arm: .31, fore: .3, hunch: .05, feet: [.44, .34] }
const LOW: Prop = [.42, -.55, 1.08, .3, .18, 0], open: Vec = [.6, -.3, -1.15]
const kingRig = giant(DK, {
  lie: [.3, .32], pace: { long: .96, sway: .06, twist: .24, lean: .06, sink: .06 },
  rest: (s, t) => { s.prop = [.14, -.36, 1.1, -.28, 2.2, 0]; s.prop[4] += wave(t) * .02; s.rh = onProp(); s.lh = free([.16, -.82, -1.42]) },
  ready: (s, t) => { s.prop = [...LOW] as Prop; s.prop[4] += wave(t) * .06; s.prop[1] += wave(t, .1) * .03; s.rh = onProp(); s.lh = free([open[0], open[1] + wave(t, .4) * .05, open[2]]) },
  // He stands behind his sword, both hands on it, and looks over what will be his.
  idle: (s) => { s.prop = [.66, -.56 - s.hips[1] * .63 / .61, 0, 0, -PI / 2, 0]; s.rh = onProp([-.04, 0, .03]); s.lh = onProp([-.14, 0, -.03]); s.rp = [-.4, -.4, 1]; s.lp = [-.4, -.4, -1]; s.chest[1] += .06; s.head[1] += .04; s.head[0] *= 1.3 },
  acts: {
    hit: blow({ prop: [LOW, [-.35, .85, .6, .15, 2.75, 0], [1.0, -.3, .1, 0, -.22, 0], [.95, -.72, .05, 0, -.36, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .08, .04, .1, .1, 0], [.44, -.2, 0, -.05, -.12, 0], [.46, -.4, 0, -.08, -.17, 0]], chest: [[.15, 0, 0], [.4, .4, .05], [-.05, -.36, 0], [-.08, -.55, 0]], head: [[0, 0, 0], [0, 0, 0], [0, .08, 0], [0, .2, 0]], jaw: [[.1], [.3], [1], [.6]] }, (s, t) => { joins(s, -.11, swell(t, .06, .22, .72, .92)); tread(s, t, { long: .55, high: .3 }) }),
    hit2: blow({ prop: [LOW, [-.28, .0, 1.55, 2.5, .22, 1.5], [.9, -.36, .3, .2, -.08, 1.5], [.1, -.08, -1.45, -2.2, .22, 1.5]], hips: [[0, 0, 0, 0, 0, 0], [-.18, -.08, .1, .5, 0, .04], [.36, -.2, 0, -.3, 0, 0], [.32, -.14, -.12, -.8, 0, -.05]], chest: [[.15, 0, 0], [.95, .06, .06], [-.2, -.18, 0], [-.95, -.05, -.06]], lh: [open, [.6, -.2, -.9], [-.1, -.3, -1.75], [-.35, -.35, -1.85]], jaw: [[.1], [.3], [.9], [.5]] }, (s, t) => tread(s, t, { long: .5, high: .2 })),
    // Through shield, man and whoever stands behind him.
    hit3: blow({ prop: [LOW, [-.62, -.12, 1.15, .14, .04, 0], [1.02, -.2, .35, 0, -.04, 0], [1.0, -.24, .35, 0, -.08, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.3, -.14, .05, .5, 0, 0], [.66, -.26, 0, -.35, -.1, 0], [.62, -.26, 0, -.35, -.1, 0]], chest: [[.15, 0, 0], [.8, .05, 0], [-.55, -.16, 0], [-.5, -.18, 0]], lh: [open, [.85, -.1, -.7], [-.4, -.4, -1.7], [-.35, -.4, -1.7]], jaw: [[.1], [.2], [1], [.6]] }, (s, t) => tread(s, t, { long: .85, high: .2 })),
    // The sword drinks from the sky and goes into the ground up to its middle.
    cast: spell({ prop: [LOW, [.55, -.5, .5, .3, .5, 0], [.05, 1.02, .3, 0, 1.6, 0], [.86, .1, 0, 0, -1.45, 0], [.86, -.12, 0, 0, -1.56, 0]], hips: [[0, 0, 0, 0, 0, 0], [.04, -.24, 0, 0, -.08, 0], [-.14, .1, 0, 0, .1, 0], [.2, -.2, 0, 0, -.1, 0], [.24, -.46, 0, 0, -.12, 0]], chest: [[.15, 0, 0], [.1, -.35, 0], [0, .42, 0], [0, -.3, 0], [0, -.42, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .4, 0], [0, 0, 0], [0, .2, 0]], jaw: [[.1], [.1], [1], [1], [.5]] }, (s, t) => { joins(s, -.11, swell(t, .1, .26, .72, .94)); tread(s, t, { long: .45, high: .26, at: .51 }) }),
    channel: [(s, t) => { const a = wave(t); s.hips[1] += -.42 + a * .02; s.hips[4] = -.06; s.right = [-.62, .05, .42, -1.0, .1]; s.left = [.42, 0, -.42, 0, -.1]; s.chest[1] = -.14 + a * .04; s.head[1] = -.12 + a * .05; s.prop = [.8, .12 + a * .015, 0, 0, -PI / 2, 0]; s.rh = onProp([-.02, 0, .025]); s.lh = onProp([-.11, 0, -.02]); s.rp = [-.4, -.2, 1]; s.lp = [-.4, -.2, -1]; s.jaw = .3 + .2 * a }, 36, 1.8],
  },
})
const dk = solids(DK, 1.35), hall = new Loom(kingRig)
const mantle = hall.net({ on: CHEST, across: 7, down: 6, stiff: [.12, .012], over: [...dk.legs, [CHEST, [-.06, .3, -.1], HIPS, [-.02, 0, 0], .24], [CHEST, [-.06, .3, .1], HIPS, [-.02, 0, 0], .24]], off: .05, way: [-1, 0, 0], at: (u, v) => [-.22 - .1 * Math.sin(Math.min(1, v * 1.6) * 1.57) - .08 * v + .13 * u * u, .37 - 1.05 * v, u * (.29 + .13 * v)] })
const kfront = hall.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: dk.legs, off: .04, way: [1, 0, 0], at: (u, v) => [.2 + .04 * v - .03 * u * u, -.06 - .48 * v, u * (.11 + .025 * v)] })
const night = w.metal(0x575c65, 0x6c727c), deep = w.metal(0x3a3e45, 0x494e56), blood = w.metal(0x64443c, 0x7a564a), ivory = w.bone(0x9c8f72), wine = w.cloth(0x4a2b2c, 0x5a3535), under = w.leather(0x2b2728)
/** Old steel: bright where it has been struck, dull in between. */
const forged: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .06); return s > .35 ? [0x7d858e, (s - .35) * 1.3] : n[1] < -.4 ? .74 : s < -.4 ? .8 : undefined }
const kChest: Lump[] = [{ at: [.0, .18, 0], r: [.195, .23, .265] }, two({ at: [.11, .25, .115], r: [.105, .105, .14], turn: [0, -.12, .1] }), { at: [.17, .34, 0], r: .03, to: [.225, .05, 0], end: .024, k: .03 }, two({ at: [-.03, .36, .17], r: [.13, .09, .15] }), { at: [-.09, .3, 0], r: [.15, .17, .2] }, two({ at: [-.09, .14, .13], r: [.11, .16, .11] })]
const kingModel = boss('demonking', DK, hall.rig(), t => {
  const { f } = t
  t.on(HIPS, () => mould(f, under, [{ at: [0, 0, 0], r: [.165, .14, .19] }], { from: [0, 0, 0], rings: 4, round: 11 }))
  t.on(BELLY, () => { for (let k = 0; k < 3; k++) { const y = -.07 + k * .085, r = .175 + k * .008; f.turned(night, [.01, y, 0], [[r * .9, -.06], [r * 1.04, -.044], [r * .97, .055]], { round: 13, wide: 1.12, crease: 3 }); f.fine(() => edge(f, blood, [.01, y - .044, 0], r * 1.05, .009, { round: 13, wide: 1.12 })) } })
  t.on(CHEST, () => {
    mould(f, night, kChest, { from: [-.01, .06, 0], to: [-.0, .27, 0], rings: 12, round: 20, soft: .035, stroke: forged, fold: .04, dark: .5, part: [.12, 1] }); f.turned(deep, [.02, .4, 0], [[.17, -.05], [.15, .0], [.125, .07], [.138, .09], [.12, .085]], { round: 13, crease: 2 }); edge(f, blood, [.02, .49, 0], .135, .01, { round: 13 })
    // Ribs of fire, and a skull that has seen better days.
    f.both(() => { for (let k = 0; k < 3; k++) (k % 2 ? f.fine.bind(f) : f.middle.bind(f))(() => crack(f, hot, kChest, .035, [[.22, .19 - k * .055, .035], [.19, .17 - k * .055, .11], [.11, .19 - k * .055, .19], [.02, .23 - k * .055, .25]], .011, 4)); f.middle(() => crack(f, blood, kChest, .035, [[.17, .39, .03], [.21, .3, .06], [.17, .23, .16], [.06, .28, .25]], .014, 7)) }); f.at([.225, .29, 0], () => trophy(f, .066, { eye: blaze, horns: ivory }))
    for (let k = 0; k < 4; k++) f.both(s => { if (k || !s) fang(f, ivory, [-.18, .4 - k * .06, k ? .07 * k : 0], [-.36 + k * .03, .56 - k * .1, k * .1], .036, { sides: 6, by: [-.28 + k * .02, .43 - k * .07, k * .09] }) })
  })
  t.on(HEAD, () => {
    // A mask of steel in the shape of a skull: brows that meet in anger, a sharp ridge of a nose, hollow cheeks.
    const helm: Lump[] = [{ at: [-.02, .165, 0], r: [.135, .145, .122] }, two({ at: [.145, .182, .008], r: .024, to: [.055, .25, .112], end: .03, k: .018 }), { at: [.1, .13, 0], r: [.055, .07, .05] }, { at: [.13, .19, 0], r: .014, to: [.172, .1, 0], end: .016, k: .02 }, two({ at: [.1, .115, .062], r: .024, to: [.0, .13, .118], end: .022, k: .02 }), { at: [.085, .06, 0], r: [.07, .035, .066] }, two(cut({ at: [.14, .163, .052], r: [.05, .022, .036], turn: [0, 0, .55], k: .01 })), two(cut({ at: [.12, .078, .072], r: [.05, .03, .028], k: .012 })), two(cut({ at: [.176, .092, .012], r: [.02, .018, .008], k: .006 }))]
    mould(f, night, helm, { from: [0, .14, 0], rings: 14, round: 19, front: .52, soft: .022, fold: .024, dark: .74, stroke: forged }); f.both(() => glare(f, [.107, .163, .05], .029, w.lamp(0xb04a22), blaze, -.5)); teeth(f, ivory, [.158, .05, 0], [.06, .054], 7, .05, { down: true, seed: 5, spread: 1.05, thick: .013 })
    f.at([-.01, .235, 0], [0, .1, 0], () => { f.turned(blood, [0, 0, 0], [[.128, -.022], [.147, -.016], [.143, .022], [.124, .024]], { round: 15, wide: .92, crease: 3 }); f.around(9, .132, ([x, , z], _, k) => fang(f, ivory, [x, .005, z * .92], [x * 1.35, .13 + [.09, .03, .06, .02, .05][Math.min(k, 9 - k)], z * 1.24], .026, { sides: 5, by: [x * 1.16, .09, z * 1.08] })) })
    f.both(() => { horned(f, ivory, [[-.0, .2, .1], [-.05, .23, .26], [-.02, .31, .42], [.1, .42, .52], [.22, .57, .48]], .068, { tip: 0xe2d8bd, root: 0x4b4236, many: 11, round: 8, ribs: .13, blunt: .72 }); f.turned(blood, [-.022, .212, .165], [[.066, -.024], [.078, 0], [.066, .024]], { round: 10, turn: [0, .15, 1.4], crease: 3 }); f.at([0, .1, 0], () => lame(f, deep, blood, [[.13, .07], [.142, .0], [.15, -.09]], .1, .4, { round: 6, narrow: .3, rim: .008, point: .04 })) })
  }).on(JAW, () => { mould(f, deep, [{ at: [.05, .01, 0], r: [.115, .055, .085] }, { at: [.13, -.0, 0], r: [.045, .045, .04] }, cut({ at: [.12, .07, 0], r: [.1, .035, .055], k: .012 })], { from: [.04, .0, 0], rings: 7, round: 12, front: .3, soft: .022, stroke: forged }); f.ball(hot, [.09, .03, 0], [.07, .012, .045], { round: 7 }); teeth(f, ivory, [.165, .025, 0], [.055, .05], 6, .05, { seed: 4, thick: .012 }); fang(f, deep, [.15, -.02, 0], [.21, -.11, 0], .03, { sides: 5 }) })
  brawn(t, { arm: under, fore: night, hand: deep, leg: deep, shin: night, foot: deep, r: .1, q: .1, h: .092, R: .125, Q: .1, less: .72, hands: ['fist', 'claws'], claw: .11, feet: 'claws', long: .28, broad: .115, nail: ivory, toes: 3, stroke: forged })
  t.pair(CAP, () => { f.at([0, .03, .03], () => guard(f, night, blood, .168, { spikes: 0, layers: 2, tilt: .42, bolts: 0 })); f.at([0, .05, .03], [0, 0, .54], () => { horned(f, ivory, [[0, .15, .0], [-.03, .27, .03], [-.02, .37, .07], [.03, .45, .06]], .05, { tip: 0xe2d8bd, root: 0x4b4236, many: 8, round: 7 }); for (const s of [1, -1]) fang(f, ivory, [s * .1, .1, .05], [s * .17, .28, .11], .034, { sides: 6, by: [s * .15, .19, .07] }) }) })
  t.pair([HAND_L - 3, HAND_L - 1], () => { f.turned(night, [0, -.21, 0], [[.098, -.06], [.114, -.048], [.1, .05]], { round: 11, crease: 3 }) })
  t.pair(HAND, () => { f.turned(night, [0, 0, 0], [[.074, -.27], [.09, -.25], [.118, -.05], [.138, .015], [.12, .02]], { round: 11, crease: 2 }); edge(f, blood, [0, .012, 0], .136, .013, { round: 11 }); for (let k = 0; k < 3; k++) fang(f, ivory, [.1 - k * .008, -.04 - k * .065, 0], [.21 - k * .03, .02 - k * .065, 0], .03 - k * .004, { sides: 5 }) })
  t.pair(LEG, () => { lame(f, night, blood, [[.13, .03], [.145, -.06], [.128, -.24]], -.2, .3, { round: 6, narrow: .25, rim: .009, point: .03 }); lame(f, deep, blood, [[.14, .08], [.172, .0], [.178, -.12]], .08, .42, { round: 6, narrow: .2, rim: .01, point: .045 }) })
  t.pair(SHIN, () => { fang(f, night, [.02, .0, 0], [.17, .03, 0], .1, { sides: 8, by: [.09, .01, 0], thick: .8 }); edge(f, blood, [.04, -.05, 0], .09, .01, { round: 9 }); fang(f, ivory, [.1, .02, 0], [.19, .17, 0], .036, { sides: 6, by: [.17, .06, 0] }); f.middle(() => f.bent(blood, [[.105, -.05, 0], [.098, -.14, 0], [.075, -.26, 0]], [.014, .012, .008], { round: 4 })) })
  t.on(HIPS, () => {
    f.turned(deep, [0, .04, 0], [[.175, -.05], [.205, -.04], [.2, .04], [.175, .05]], { round: 15, wide: 1.13, crease: 3 }); edge(f, blood, [0, .002, 0], .204, .011, { round: 14, wide: 1.13 }); f.at([.22, .03, 0], () => trophy(f, .058, { eye: blaze, look: w.metal(0x7d6846, 0x9a8258), jaw: false }))
    sail(f, wine, kfront, { folds: 2, deep: .012, across: 6, down: 5, hem: tongues(3, .12), rim: w.cloth(0x8a7448), wide: .06, sides: .08, lining: w.cloth(0x3b2322) }); f.on(HIPS); f.at([-.02, .02, 0], () => { lame(f, night, blood, [[.19, .0], [.215, -.1], [.22, -.2]], .4, .6, { round: 6, narrow: .2, rim: .009, point: .05, wide: 1.1 }) })
  })
  // A cloak that has been through every war since the first one.
  t.on(CHEST, () => { sail(f, wine, mantle, { folds: 4, deep: .03, across: 12, down: 7, hem: tongues(6, .1, false, .12), lining: w.cloth(0x3b2322), lift: .012 }); f.on(CHEST); const ruff: Lump[] = [{ at: [-.05, .4, 0], r: [.2, .07, .29] }], hairs = [0x2d2928, 0x3d3735, 0x4b4441].map(c => w.matt(c)); shaggy(f, k => hairs[(k * 5 + (k >> 1)) % 3], skinOf(ruff, { from: [-.05, .4, 0] }), { from: .42, to: .72, rows: 3, many: 14, left: .2, right: .8, long: .16, wide: .042, way: p => [-1, -.5, p[2] * 2], off: .4, closed: false, seed: 5 }); f.both(() => { fang(f, blood, [.12, .37, .18], [.17, .37, .2], .05, { sides: 8 }); f.fine(() => fang(f, blaze, [.14, .37, .188], [.182, .37, .206], .02, { sides: 6 })) }) })
  // The sign of his house on its back: horns around a crown.
  const sign = w.cloth(0x8c7a5a); pin(f, mantle, 0, .4, () => f.at([0, 0, 0], [PI / 2, 0, 0], () => { for (const s of [1, -1]) f.plate(sign, [0, 0, 0], ([[.03, -.05], [.1, -.03], [.15, .05], [.15, .15], [.11, .08], [.06, .03], [.02, .01]] as [number, number][]).map(([x, y]) => [x * s, y]), .03, { edge: 0 }); f.plate(sign, [0, 0, 0], [[-.055, .05], [-.065, .14], [-.03, .095], [0, .17], [.03, .095], [.065, .14], [.055, .05]], .03, { edge: 0 }); f.plate(sign, [0, 0, 0], [[-.02, -.06], [0, -.24], [.02, -.06], [0, .0]], .03, { edge: 0 }) }), .03)
  // The sword that ended the last age.
  t.on(PROP, () => {
    f.mark('base', [.3, 0, 0]).mark('tip', [1.14, 0, 0]).mark('flame', [.4, 0, 0]); f.bent(strap, [[-.2, 0, 0], [-.1, 0, 0], [.0, 0, 0], [.09, 0, 0]], [.02, .025, .025, .022], { round: 7 }); f.middle(() => { for (let k = 0; k < 4; k++) edge(f, blood, [-.16 + k * .06, 0, 0], .024, .008, { round: 6, turn: [0, -PI / 2 + .2, 0], tall: 1.6 }) }); f.gem(blaze, [-.2, 0, 0], .038, .08, { sides: 6, turn: [0, PI / 2, 0], tip: .5, foot: .3 }); f.around(4, .03, ([a, , b]) => fang(f, ivory, [-.19, a, b], [-.27, a * 1.5, b * 1.5], .014, { by: [-.23, a * 1.9, b * 1.9], sides: 4 }))
    const half: [number, number][] = [[.13, .05], [.19, .085], [.3, .06], [.46, .062], [.5, .095], [.6, .058], [.78, .056], [.82, .088], [.92, .052], [1.04, .06]], whole = [...half, [1.18, 0] as [number, number], ...half.map(([x, y]): [number, number] => [x + (y > .08 ? .05 : 0), -y]).reverse()]
    brushed(f, p => { const d = Math.abs(p[1]); return d > .045 ? [0xaab0b6, .7] : speck(p[0], p[1], 0, .07) > .3 ? .8 : undefined }, () => f.plate(deep, [0, 0, 0], whole, .036, { sharp: true, edge: .45 })); f.plate(hot, [0, 0, 0], [[.15, .013], [.5, .016], [.9, .012], [1.05, 0], [.9, -.012], [.5, -.016], [.15, -.013]], .044, { edge: 0 }); f.middle(() => { for (let k = 0; k < 4; k++) f.plate(blaze, [.27 + k * .19, 0, 0], [[-.03, 0], [0, .032], [.03, 0], [0, -.032]], .05, { edge: 0 }) })
    f.turned(blood, [.1, 0, 0], [[.0, -.04], [.045, -.03], [.052, 0], [.045, .03], [0, .04]], { round: 9, turn: [0, -PI / 2, 0], crease: 2 }); for (const s of [1, -1]) horned(f, ivory, [[.1, .03 * s, 0], [.09, .12 * s, 0], [.13, .2 * s, 0], [.23, .245 * s, 0]], .034, { many: 7, round: 7, tip: 0xe2d8bd, root: 0x4b4236 }); f.gem(blaze, [.1, 0, -.062], .024, .124, { sides: 6, turn: [0, 0, PI / 2], tip: .2, foot: .2 })
  }); f.on(PROP).mark('flame2', [.72, 0, 0]).mark('flame3', [1.02, 0, 0])
  t.on(HEAD, () => f.mark('mouth', [.15, .04, 0]).mark('muzzle', [.2, .06, 0]).mark('glow', [.13, .165, 0]).mark('top', [0, .5, 0])); t.pair(CAP, () => f.mark('smoke', [0, .2, .1]))
})

export const FIENDS: Kin = { demon: sized(fiendModel, 1.95), demonking: sized(kingModel, 1.95) }
