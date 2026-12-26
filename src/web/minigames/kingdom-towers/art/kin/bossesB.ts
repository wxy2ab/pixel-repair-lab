// Two who are half beast: the yeti of the passes, who walks on his fists, and the bull with the great axe.
import type { Kin } from '../kin'
import { type Build, CHEST, HAND, HAND_L, HEAD, HIPS, JAW, LEG, PROP, SHIN, step, wave } from '../moves'
import * as w from '../wear'
import { arrow, brawn, girdle, guard, lame, old, PI, rope, rusty, seam, strap, tooth, trophy } from './bossBody'
import { brushed, cut, edge, eye, fang, horned, laid, lock, type Lump, mould, rise, shaggy, skinOf, speck, type Stroke, teeth, two } from './bossFlesh'
import { BELLY, blow, boss, CAP, free, giant, hung, onProp, planted, spell, type Stand, swell, tread } from './bossKit'
import { Loom, pin, sail, solids, strand, tongues } from './loom'
import { sized } from './tack'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp01 = (t: number) => Math.max(0, Math.min(1, t))
type Prop = Stand['prop']

// ---- the yeti --------------------------------------------------------------------------------------------------
const YE: Build = { carry: 'club', hip: .44, wide: .165, thigh: .2, shin: .17, ankle: .085, waist: .11, shoulder: [.03, .34, .38], neck: [.25, .25, 0], arm: .33, fore: .33, hunch: .32, feet: [.5, .32] }
const onGround = planted(YE, .23), LEGS_ARMS = .37 / .66
/** He walks on his fists like the great apes do. */
const knuckles = (long: number, high: number, still: number, apart: number, z: number) => (s: Stand, t: number) => { for (const side of [0, 1] as const) { const [x, y] = step(t + (side ? 0 : .5) + (side ? -apart : apart), long, high, still), hold = onGround(s, .56 + x * LEGS_ARMS, side ? -z : z, y * LEGS_ARMS * .8); if (side) s.lh = hold; else s.rh = hold } }
const yetiRig = giant(YE, {
  lie: [.3, .3], pace: { sway: .12, roll: .1, lean: .1, twist: .22, sink: .06 },
  rest: s => { s.hips[4] -= .14; s.hips[1] -= .1; s.chest[1] -= .24; s.head[1] += .2; s.rh = onGround(s, .62, 1.12); s.lh = onGround(s, .68, -1.08); s.rp = [-.6, .1, .7]; s.lp = [-.6, .1, -.7] },
  ready: (s, t) => { s.chest[1] += .2; s.head[1] += .06; s.rh = free([.62, -.28 + wave(t, .1) * .05, 1.16]); s.lh = free([.68, -.36 + wave(t, .6) * .05, -1.12]); s.rp = [-.4, -.6, .9]; s.lp = [-.4, -.6, -.9]; s.jaw = .3 },
  // He sits up, looks for a scent in the wind and rubs his neck.
  idle: (s, t) => { const k = swell(t, .3, .42, .68, .82), a = t * PI * 16; s.chest[1] += .3 * k; s.hips[4] += .08 * k; s.head[1] += .22 * k + wave(t * 5) * .03 * k; const { at } = s.rh; s.rh = free([lerp(at[0], .28 + Math.cos(a) * .03, k), lerp(at[1], .22 + Math.sin(a) * .03, k), lerp(at[2], .92, k)]) },
  walk: knuckles(.92, .3, .66, 0, 1.2), run: (s, t) => { s.chest[1] -= .1; s.head[1] += .3; knuckles(1.7, .55, .36, .07, 1.05)(s, t) },
  acts: {
    // Everything he has goes into his right fist.
    hit: blow({ rh: [[.62, -.28, 1.16], [-.7, .3, 1.95], [1.08, -.5, -.05], [.75, -1.0, -.9]], lh: [[.68, -.36, -1.12], [.7, .05, -.95], [-.2, -.45, -1.7], [-.4, -.55, -1.7]], hips: [[0, 0, 0, 0, 0, 0], [-.22, -.08, .1, .45, 0, .05], [.44, -.16, 0, -.35, -.08, 0], [.42, -.32, -.05, -.55, -.14, -.05]], chest: [[0, .2, 0], [.95, .3, .1], [-.45, -.1, -.05], [-.95, -.28, -.1]], jaw: [[.3], [.5], [1], [.6]] }, (s, t) => tread(s, t, { long: .55, high: .26 })),
    // Both fists, from above.
    hit2: blow({ rh: [[.62, -.28, 1.16], [-.2, 1.02, .6], [.98, -.8, .46], [.9, -.86, .5]], lh: [[.68, -.36, -1.12], [-.2, 1.02, -.6], [.98, -.8, -.46], [.9, -.86, -.5]], hips: [[0, 0, 0, 0, 0, 0], [-.2, .16, 0, 0, .14, 0], [.4, -.36, 0, 0, -.2, 0], [.42, -.54, 0, 0, -.26, 0]], chest: [[0, .2, 0], [0, .62, 0], [0, -.24, 0], [0, -.46, 0]], head: [[0, .06, 0], [0, .2, 0], [0, .2, 0], [0, .4, 0]], jaw: [[.3], [.8], [1], [.7]] }, (s, t) => tread(s, t, { long: .4, high: .3 })),
    // Whoever stands between his hands is flat afterwards.
    hit3: blow({ rh: [[.62, -.28, 1.16], [.05, .2, 2.5], [1.0, -.12, .2], [.95, -.2, .24]], lh: [[.68, -.36, -1.12], [.05, .2, -2.5], [1.0, -.12, -.2], [.95, -.2, -.24]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .04, 0, 0, .1, 0], [.44, -.12, 0, 0, -.12, 0], [.4, -.2, 0, 0, -.14, 0]], chest: [[0, .2, 0], [0, .5, 0], [0, -.05, 0], [0, -.15, 0]], jaw: [[.3], [.9], [1], [.5]] }, (s, t) => tread(s, t, { long: .5, high: .2 })),
    // He tears a block of ice out of the ground and throws it.
    cast: spell({ prop: [[.8, -1.05, 0, 0, 0, 0], [.84, -1.12, 0, 0, 0, 0], [-.05, 1.12, 0, 0, .7, 0], [1.25, .3, 0, 0, -.9, 0], [3.2, -.9, 0, 0, -3, 0]], hips: [[0, 0, 0, 0, 0, 0], [.04, -.42, 0, 0, -.24, 0], [-.18, .12, 0, 0, .14, 0], [.36, -.12, 0, 0, -.14, 0], [.4, -.3, 0, 0, -.2, 0]], chest: [[0, .2, 0], [0, -.5, 0], [0, .58, 0], [0, -.16, 0], [0, -.4, 0]], head: [[0, .06, 0], [0, .3, 0], [0, .1, 0], [0, .2, 0], [0, .35, 0]], rh: [[.62, -.28, 1.16], [.8, -1.0, .6], [-.05, 1.0, .62], [1.0, .1, .7], [.85, -.75, .8]], lh: [[.68, -.36, -1.12], [.8, -1.0, -.6], [-.05, 1.0, -.62], [1.0, .1, -.7], [.85, -.75, -.8]], jaw: [[.3], [.2], [.8], [1], [.7]] }, (s, t) => { if (t > .08 && t < .54) { s.size = Math.min(1, (t - .08) * 9); if (t < .5) { s.rh = onProp([0, -.05, .23]); s.lh = onProp([0, -.05, -.23]) } } else s.prop[1] = -60; tread(s, t, { long: .5, high: .24, at: .51 }) }),
    // Drums on his chest.
    shout: [(s, t) => { const k = swell(t, .08, .26, .84, 1), a = wave(t * 7), r = Math.max(0, a), l = Math.max(0, -a); s.hips[1] += .1 * k; s.hips[4] += .1 * k; s.chest[1] = .2 + .34 * k + wave(t * 14) * .02 * k; s.head[1] = .06 + .5 * k; s.jaw = .3 + .7 * k; s.rh = free([lerp(.62, .5 + .32 * r, k), lerp(-.28, -.16 + .14 * r, k), lerp(1.16, .42 + .5 * r, k)]); s.lh = free([lerp(.68, .5 + .32 * l, k), lerp(-.36, -.16 + .14 * l, k), lerp(-1.12, -.42 - .5 * l, k)]); s.rp = [-.1, -.3, 1]; s.lp = [-.1, -.3, -1] }, 52, 1.9],
  },
})
const ye = solids(YE, 1.4), yloom = new Loom(yetiRig), ylamp = yloom.net({ on: HIPS, across: 1, down: 3, stiff: [.06, .02], over: ye.legs, off: .08, way: [0, 0, 1], at: (_, v) => [.06, -.0 - .22 * v, .27] })
const frost = [0xb9c6d2, 0xdfe6ea, 0xa3b2c1, 0xcfd9e0, 0xe8ecee].map(c => w.matt(c)), snow = (k: number) => frost[(k * 7 + (k >> 2)) % 5], coat = w.matt(0x9babba), blue = w.skin(0x5c7788, 0x6b8898), chill = w.ice(0x8fb9d2, 0xc4e0ec), tusk = w.bone(0xc6c3b2)
const yChest: Lump[] = [{ at: [.02, .17, 0], r: [.25, .25, .33] }, { at: [-.1, .33, 0], r: [.2, .17, .28] }, two({ at: [.02, .33, .27], r: [.16, .15, .16] }), two({ at: [.17, .2, .125], r: [.115, .1, .135] }), { at: [.02, .28, 0], r: .15, to: [.22, .26, 0], end: .13 }], yBelly: Lump[] = [{ at: [.03, .03, 0], r: [.25, .22, .29] }, { at: [.1, -.04, 0], r: [.2, .16, .22] }]
const bareChest: Stroke = (p, n) => { const k = rise(n[0], .3, .62) * rise(p[1], .06, .13) * (1 - rise(p[1], .33, .4)) * (1 - rise(Math.abs(p[2]), .2, .28)); return k > .02 ? [0x67808f, k] : speck(p[0], p[1], p[2], .08) > .2 ? .88 : undefined }
const yFace: Stroke = (p, n) => { const k = rise(n[0], .12, .42) * (1 - rise(Math.abs(p[2]), .115, .15)) * (1 - rise(p[1], .24, .28)); return k > .02 ? [speck(p[0], p[1], p[2], .04) > .25 ? 0x506a7b : 0x67828f, k] : undefined }
const yetiModel = boss('yeti', YE, yloom.rig(), t => {
  const { f, l } = t
  t.on(HIPS, () => { const lumps: Lump[] = [{ at: [0, .0, 0], r: [.22, .17, .27] }]; mould(f, coat, lumps, { from: [0, 0, 0], rings: 5, round: 12 }); shaggy(f, snow, skinOf(lumps, { from: [0, 0, 0] }), { from: .3, to: .5, rows: 2, many: 18, long: .2, wide: .04, off: .3, seed: 4 }) })
  t.on(CHEST, () => {
    mould(f, coat, yChest, { from: [0, .08, 0], to: [-.02, .26, 0], rings: 12, round: 18, soft: .06, stroke: bareChest, fold: .06 }); const skin = skinOf(yChest, { from: [0, .08, 0], to: [-.02, .26, 0], soft: .06 })
    shaggy(f, snow, skin, { from: .14, to: .93, rows: 7, many: 18, long: .2, wide: .043, way: [-.3, -1, 0], off: .36, unless: (p, o) => (o[0] > .42 && Math.abs(p[2]) < .25 && p[1] < .37) || (Math.abs(p[2]) > .35 && p[1] > .18) })
    // The ice of a hundred winters has grown on his back.
    for (const [x, y, z, r, h, back, out] of [[-.18, .4, .02, .06, .33, .55, 0], [-.23, .33, .14, .045, .25, .8, .45], [-.22, .34, -.13, .05, .28, .75, -.4], [-.28, .22, .04, .042, .22, 1.1, .1], [-.27, .18, -.12, .034, .17, 1.2, -.4], [-.12, .43, .2, .034, .19, .4, .5], [-.1, .44, -.2, .036, .2, .35, -.5]] as const) f.gem(chill, [x + .03, y - .03, z], r, h, { sides: 5, tip: .45, foot: 0, turn: [0, back, out] })
    // A climber left his axe behind.
    f.at([-.08, .4, -.27], [.4, .75, -.6], () => { f.rod(w.pole(0x8a6a45), [0, 0, 0], .012, .012, .24, { round: 5 }); f.middle(() => f.plate(old, [0, .23, 0], [[-.09, -.02], [0, .015], [.07, .01], [.07, -.01], [0, -.015]], .02)) }); arrow(f, [-.24, .28, .2], [.2, 1.1, .4], .16)
    girdle(f, rope, yChest, .06, [[.16, .36, -.2], [.28, .24, .0], [.24, .08, .2], [.0, .0, .33]], .02, { many: 8, thick: .7 })
  })
  t.on(BELLY, () => { mould(f, coat, yBelly, { from: [.03, .02, 0], rings: 8, round: 14, stroke: p => p[0] > .16 ? [0xb4c1cb, rise(p[0], .16, .28) * .8] : undefined }); shaggy(f, snow, skinOf(yBelly, { from: [.03, .02, 0] }), { from: .34, to: .62, rows: 3, many: 20, long: .16, wide: .034, off: .22, seed: 11 }) })
  t.on(HEAD, () => {
    const head: Lump[] = [{ at: [-.02, .155, 0], r: [.155, .16, .16] }, two({ at: [.12, .205, .02], r: .036, to: [.085, .205, .115], end: .032 }), two({ at: [.085, .1, .085], r: [.065, .055, .055] }), { at: [.12, .085, 0], r: [.075, .055, .095] }, { at: [.165, .135, 0], r: [.038, .03, .046] }, two(cut({ at: [.158, .168, .06], r: [.045, .027, .036], k: .025 })), two(cut({ at: [.205, .128, .018], r: [.018, .012, .012], k: .01 })), cut({ at: [.2, .04, 0], r: [.05, .02, .08], k: .02 })]
    mould(f, coat, head, { from: [0, .14, 0], rings: 14, round: 18, front: .5, soft: .035, fold: .03, dark: .6, stroke: yFace })
    f.both(() => eye(f, [.122, .165, .06], .028, { iris: w.lamp(0x8ecbe4), white: w.plain(0x22303a), pupil: w.lamp(0xd8f2fb), lid: blue, top: .3, low: .18, mean: .4, to: [.06, 0] }))
    shaggy(f, snow, skinOf(head, { from: [0, .14, 0], soft: .035 }), { from: .3, to: .97, rows: 6, many: 16, long: .14, wide: .03, way: [-1, -.45, 0], off: .42, closed: false, seed: 7, unless: (p) => p[0] > .075 && p[1] < .235 && Math.abs(p[2]) < .13 })
    f.both(() => mould(f, blue, [{ at: [-.0, .15, .14], r: .03, to: [-.02, .18, .21], end: .02 }, cut({ at: [.015, .17, .19], r: [.025, .022, .03], k: .01 })], { from: [-.01, .16, .17], rings: 5, round: 7 })); teeth(f, tusk, [.165, .06, 0], [.055, .07], 6, .035, { down: true, seed: 3, spread: 1 })
  }).on(JAW, () => {
    const jaw: Lump[] = [{ at: [.05, .01, 0], r: [.13, .055, .115] }, { at: [.13, -.0, 0], r: [.07, .045, .09] }, { at: [.0, -.05, 0], r: [.13, .06, .13] }, cut({ at: [.12, .07, 0], r: [.11, .04, .075], k: .02 })]
    mould(f, blue, jaw, { from: [.04, -.01, 0], rings: 8, round: 13, front: .3, soft: .03 }); f.ball(w.plain(0x3c2a33), [.09, .035, 0], [.085, .016, .062], { round: 8 }); f.both(() => horned(f, tusk, [[.14, .03, .062], [.18, .07, .08], [.178, .125, .085]], .023, { many: 5, ribs: 0, root: 0x86857a, round: 6 })); teeth(f, tusk, [.165, .035, 0], [.05, .055], 5, .035, { seed: 6 })
    // His beard is frozen stiff.
    shaggy(f, snow, skinOf(jaw, { from: [.04, -.01, 0], soft: .03 }), { from: .12, to: .4, rows: 3, many: 19, long: .17, wide: .025, way: [.1, -1, 0], off: .2, seed: 9, unless: p => p[0] < -.05 }); f.middle(() => { for (let k = 0; k < 5; k++) { const a = (k / 4 - .5) * 1.9; fang(f, chill, [.06 + Math.cos(a) * .09, -.09, Math.sin(a) * .09], [.075 + Math.cos(a) * .1, -.21 - (k % 2) * .05, Math.sin(a) * .1], .016, { sides: 5 }) } })
  })
  brawn(t, { arm: coat, hand: blue, leg: coat, foot: blue, r: .13, q: .12, h: .13, R: .15, Q: .125, long: .27, broad: .14, nail: w.bone(0x3a444c) })
  const sleeve = (r: number, e: number, long: number) => skinOf([{ at: [0, 0, 0], r, to: [0, -long, 0], end: e }], { from: [0, 0, 0], to: [0, -long, 0], caps: [.2, .2] })
  t.pair(CAP, () => shaggy(f, snow, skinOf([{ at: [0, .0, .02], r: [.16, .16, .16] }], { from: [0, 0, .02] }), { from: .45, to: .95, rows: 3, many: 12, long: .18, wide: .04, off: .3, closed: true, way: [0, -1, .15], seed: 5 }))
  t.pair([HAND_L - 3, HAND_L - 1], () => shaggy(f, snow, sleeve(.14, .125, l.arm), { from: .25, to: .8, rows: 4, many: 13, long: .16, wide: .034, off: .28, seed: 6 }))
  t.pair(LEG, () => shaggy(f, snow, sleeve(.155, .13, l.thigh), { from: .3, to: .85, rows: 2, many: 12, long: .15, wide: .038, off: .24, seed: 12 })); t.pair(SHIN, () => shaggy(f, snow, sleeve(.115, .1, l.shin), { from: .22, to: .85, rows: 2, many: 11, long: .15, wide: .039, off: .3, seed: 13 }))
  t.pair(HAND, () => {
    shaggy(f, snow, sleeve(.125, .1, l.fore), { from: .15, to: .74, rows: 4, many: 12, long: .2, wide: .038, off: .42, closed: false, seed: 8 }); const h = .13
    f.at([0, -l.fore, 0], () => { for (const [x, y, z, r, tall, spread, roll] of [[-.62, -.62, -.42, .034, .13, .25, -2.5], [-.2, -.7, -.4, .042, .17, .08, -2.75], [.24, -.66, -.44, .04, .16, -.1, -2.45], [.66, -.55, -.4, .032, .12, -.35, -2.6], [.05, -.2, -.72, .036, .12, 0, -1.8], [-.4, -.1, -.66, .028, .1, .2, -1.6]] as const) f.gem(chill, [x * h, y * h, z * h], r, tall, { sides: 5, tip: .5, foot: 0, turn: [0, spread, roll] }) }); f.mark('base', [0, -l.fore * .8, 0]).mark('tip', [0, -l.fore - .24, 0])
  })
  t.on(HIPS, () => { f.turned(rope, [.01, .06, 0], [[.27, -.02], [.292, 0], [.27, .02]], { round: 14, wide: 1.1 }); f.middle(() => { f.bent(rope, [[.06, .05, .29], [.06, -.06, .3], [.06, -.12, .29]], .008, { round: 4 }); hung(f, ylamp, .75, [0, 0, 0], () => { f.gem(w.lamp(0xd9a24e), [0, -.06, 0], .032, .09, { sides: 6, tip: .1, foot: .1 }); for (const y of [-.07, .035]) f.turned(old, [0, y, 0], [[.0, -.012], [.046, -.012], [.04, .012], [0, .02]], { round: 8, crease: 3 }); f.around(4, .042, ([x, , z]) => f.rod(old, [x, -.07, z], .005, .005, .1, { round: 3, open: true })) }) }) })
  t.on(PROP, () => { f.rock(chill, [0, 0, 0], [.2, .17, .19], 5, { rough: .24 }); for (let k = 0; k < 9; k++) { const a = k * 2.4, up = 1 - (k + .5) / 4.5; f.gem(chill, [Math.cos(a) * .1 * Math.sqrt(1 - up * up), up * .1, Math.sin(a) * .1 * Math.sqrt(1 - up * up)], .05 + (k % 3) * .012, .2 + (k % 4) * .04, { sides: 5, tip: .4, foot: 0 , turn: [-a, -Math.acos(up), 0] }) } })
  t.on(HEAD, () => f.mark('mouth', [.18, .05, 0]).mark('muzzle', [.21, .05, 0]).mark('glow', [.16, .17, 0]).mark('top', [0, .36, 0]).mark('steam', [.22, .07, 0]))
})

// ---- the bull --------------------------------------------------------------------------------------------------
const MI: Build = { carry: 'club', hip: .62, wide: .135, thigh: .275, shin: .26, ankle: .12, waist: .12, shoulder: [.02, .33, .365], neck: [.15, .3, 0], arm: .27, fore: .26, hunch: .12, feet: [.44, .34] }
const axeUp: Prop = [.5, -.42, .12, .75, 1.05, 0], RIGHT = .12, LEFT = -.3
const bullRig = giant(MI, {
  lie: [.26, .28], pace: { long: .98, sway: .08, twist: .3, lean: .12 },
  rest: (s, t) => { s.prop = [.2, -.36, 1.02, -.35, 2.15, 0]; s.prop[4] += wave(t) * .03; s.rh = onProp([-.05, 0, 0]); s.lh = free([.12, -.84, -1.45]) },
  ready: (s, t) => { s.prop = [...axeUp] as Prop; s.prop[4] += wave(t) * .06; s.prop[1] += wave(t, .1) * .04; s.rh = onProp([RIGHT, 0, 0]); s.lh = onProp([LEFT, 0, 0]); s.head[1] -= .14 + wave(t, .2) * .05; s.jaw = .12 },
  // He paws the ground, shakes his horns and snorts.
  idle: (s, t) => { const k = swell(t, .28, .36, .74, .86), u = clamp01((t - .34) / .38) * 2 % 1, [x, y] = u < .3 ? [lerp(-.5, .06, u / .3), .22 * Math.sin(u / .3 * PI)] : [lerp(.06, -.5, (u - .3) / .7), 0]; s.right[0] = lerp(s.right[0], x, k); s.right[1] += y * k; s.right[3] -= k * .25; s.hips[2] -= .12 * k; s.hips[5] -= .05 * k; s.chest[1] -= .2 * k; s.head[1] -= .4 * k; s.head[2] += wave(t * 9) * .12 * k; s.jaw = .1 + .2 * k },
  // A charge is made with the horns.
  run: s => { s.hips[4] -= .2; s.chest[1] -= .3; s.head[1] -= .22; s.jaw = .4; s.lh = free([-.3, -.45, -1.7]) },
  acts: {
    hit: blow({ prop: [axeUp, [-.2, .72, .3, .15, 2.55, 0], [.98, -.32, 0, 0, -.32, 0], [.9, -.74, 0, 0, -.44, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .08, .04, 0, .1, 0], [.4, -.22, 0, 0, -.12, 0], [.44, -.4, 0, 0, -.18, 0]], chest: [[.1, 0, 0], [.3, .42, .05], [-.05, -.42, 0], [-.06, -.6, 0]], head: [[0, -.14, 0], [0, .05, 0], [0, .05, 0], [0, .2, 0]], jaw: [[.12], [.6], [1], [.7]] }, (s, t) => tread(s, t, { long: .55, high: .32 })),
    hit2: blow({ prop: [axeUp, [-.05, -.02, .95, 1.95, .3, 1.5], [.85, -.36, .15, .1, -.08, 1.5], [.15, -.12, -1.15, -2.1, .2, 1.5]], hips: [[0, 0, 0, 0, 0, 0], [-.16, -.1, .1, .5, 0, .04], [.32, -.2, 0, -.32, 0, 0], [.28, -.14, -.12, -.8, 0, -.05]], chest: [[.1, 0, 0], [.9, .06, .06], [-.2, -.2, 0], [-.95, -.06, -.06]], jaw: [[.12], [.4], [.9], [.5]] }, (s, t) => tread(s, t, { long: .45, high: .2 })),
    // Horns down, two steps, and up with whatever is on them.
    hit3: blow({ hips: [[0, 0, 0, 0, 0, 0], [-.3, -.26, 0, 0, -.2, 0], [.62, -.24, 0, 0, -.22, 0], [.6, .06, 0, 0, .16, 0]], chest: [[.1, 0, 0], [0, -.42, 0], [0, -.3, 0], [.1, .34, .05]], head: [[0, -.14, 0], [0, -.75, 0], [.05, -.35, 0], [-.1, .6, .12]], prop: [axeUp, [.0, -.25, 1.35, 1.35, .7, 0], [-.35, -.3, 1.6, 2.1, .3, 0], [-.25, -.2, 1.6, 1.9, .5, 0]], jaw: [[.12], [.1], [.7], [1]] }, (s, t) => { tread(s, t, { long: .8, high: .22 }); s.lh = { on: 'prop', at: [LEFT, 0, 0], much: 1 - swell(t, .03, .2, .76, .98), other: [-.35, -.35, -1.65] } }),
    // The axe goes up in both hands and a hoof comes down that is felt at the other end of the road.
    cast: spell({ prop: [axeUp, [.6, -.55, .1, .9, .5, 0], [.05, 1.12, .3, 1.5, .08, 0], [.72, -.5, .25, 1.25, .25, 0], [.7, -.62, .25, 1.25, .2, 0]], hips: [[0, 0, 0, 0, 0, 0], [.05, -.3, 0, 0, -.1, 0], [-.1, .14, -.16, 0, .12, -.12], [.12, -.3, 0, 0, -.12, 0], [.14, -.42, 0, 0, -.14, 0]], chest: [[.1, 0, 0], [0, -.45, 0], [0, .45, 0], [0, -.35, 0], [0, -.5, 0]], head: [[0, -.14, 0], [0, -.3, 0], [0, .4, 0], [0, -.05, 0], [0, .15, 0]], right: [[-.36, 0, .5, 0, .5], [-.3, 0, .5, 0, .4], [.14, .78, .55, .5, .2], [.2, 0, .55, 0, .2], [.2, 0, .55, 0, .2]], jaw: [[.12], [.1], [1], [1], [.6]] }, (s, t) => { const k = swell(t, .02, .16, .74, .96); s.rh = onProp([lerp(RIGHT, .22, k), 0, 0]); s.lh = onProp([lerp(LEFT, -.22, k), 0, 0]) }),
    shout: [(s, t) => { const k = swell(t, .18, .36, .82, 1), low = swell(t, 0, .16, .2, .36); s.hips[1] += .08 * k - .1 * low; s.chest[1] = .36 * k - .3 * low; s.head[1] = -.14 + .75 * k - .3 * low; s.head[2] = wave(t * 5) * .1 * k; s.jaw = Math.max(.12, k); const p: Prop = [.05, .55, 1.5, .8, 1.35, 0]; p.forEach((v, i) => { s.prop[i] = lerp(s.prop[i], v, k) }); s.lh = { on: 'prop', at: [LEFT, 0, 0], much: 1 - k, other: [.0, .15, -1.9] } }, 42, 1.7],
    channel: [(s, t) => { const a = wave(t); s.hips[1] += -.2 + a * .03; s.chest[1] = -.1 + a * .05 + wave(t * 7) * .012; s.head[1] = -.05 + a * .08; s.jaw = .4 + a * .15; s.prop = [.72, -.2 + a * .02, 0, 0, 1.5, 0]; s.rh = onProp([.16, 0, 0]); s.lh = onProp([-.02, 0, 0]); s.shrug[0] += .05; s.shrug[1] += .05 }, 30, 1.6],
  },
})
const mi = solids(MI, 1.25), bloom = new Loom(bullRig), clout = (s: 1 | -1) => bloom.net({ on: HIPS, across: 3, down: 4, stiff: [.12, .02], over: mi.legs, off: .035, way: [s, 0, 0], at: (u, v) => [s * (.17 + .03 * v - .03 * u * u), -.05 - .4 * v, u * (.115 + .02 * v)] }), bfront = clout(1), bback = clout(-1)
const btail = bloom.net({ on: HIPS, across: 1, down: 5, stiff: [.34, .03], over: mi.legs, off: .03, at: (_, v) => [-.16 - .22 * Math.sin(v * 1.9), .02 - .35 * v * v, 0] })
const coatB = w.skin(0x77614f, 0x8b735e), maneB = [0x3a2c25, 0x4d3b30, 0x44342b, 0x5a4739].map(c => w.matt(c)), dark = (k: number) => maneB[(k * 5 + (k >> 2)) % 4], bronze = w.metal(0x7d6846, 0x9a8258), plateB = w.metal(0x5a6068, 0x747b84), red = w.cloth(0x66403a, 0x7a4c43)
const bullish: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .07); return n[1] < -.5 ? .78 : s > .3 ? [0x5c4638, (s - .3) * 1.4] : s < -.4 ? [0xa58a72, (-s - .4) * 1.2] : undefined }
const bChest: Lump[] = [{ at: [.0, .17, 0], r: [.2, .23, .275] }, two({ at: [.115, .235, .12], r: [.115, .09, .145], turn: [0, -.15, .12] }), two({ at: [-.04, .34, .17], r: [.135, .1, .17], turn: [0, 0, .35] }), { at: [-.11, .3, 0], r: [.16, .18, .2] }, two({ at: [-.1, .12, .14], r: [.12, .18, .12] }), { at: [.0, .31, 0], r: .155, to: [.15, .33, 0], end: .13 }, two(cut({ at: [-.3, .16, 0], r: [.06, .24, .025], k: .05 }))]
const bBelly: Lump[] = [{ at: [.03, .03, 0], r: [.165, .19, .2] }, two({ at: [.135, .1, .055], r: [.055, .045, .055], k: .025 }), two({ at: [.145, .01, .053], r: [.055, .046, .053], k: .025 }), two({ at: [.135, -.08, .048], r: [.05, .045, .048], k: .025 })]
const bullModel = boss('minotaur', MI, bloom.rig(), t => {
  const { f, l } = t
  t.on(HIPS, () => mould(f, coatB, [{ at: [0, 0, 0], r: [.17, .15, .2] }, two({ at: [-.08, -.05, .085], r: [.11, .11, .1] })], { from: [0, 0, 0], rings: 5, round: 12, soft: .06, stroke: bullish }))
  t.on(BELLY, () => mould(f, coatB, bBelly, { from: [.0, .02, 0], rings: 9, round: 16, front: .45, soft: .05, fold: .035, dark: .6, stroke: (p, n) => { const k = rise(p[0], .1, .18) * (1 - rise(Math.abs(p[2]), .1, .16)); return k > .03 ? [0xa48871, k * .8] : bullish(p, n) } }))
  t.on(CHEST, () => {
    mould(f, coatB, bChest, { from: [-.02, .04, 0], to: [-.0, .24, 0], rings: 12, round: 18, soft: .05, stroke: (p, n) => { const k = rise(n[0], .3, .7) * rise(p[1], .12, .2) * (1 - rise(p[1], .3, .36)); return k > .05 ? [0xa48871, k * .65] : bullish(p, n) }, fold: .05, part: [.14, 1] })
    const skin = skinOf(bChest, { from: [-.02, .04, 0], to: [0, .24, 0], soft: .05 }); shaggy(f, dark, skin, { from: .4, to: 1, rows: 7, many: 10, left: .22, right: .78, long: .2, wide: .04, way: [-.5, -1, 0], off: .34, seed: 4, unless: p => Math.abs(p[2]) > .1 + rise(p[1], .1, .36) * .18 })
    girdle(f, strap, bChest, .05, [[.14, .37, -.16], [.24, .25, -.02], [.2, .1, .15], [.0, .02, .25], [-.2, .1, .14], [-.27, .24, -.02], [-.16, .39, -.15], [.14, .37, -.16]], .03, { many: 14 }); const [m] = laid(bChest, .05, [[.24, .25, -.02]], .014); f.at(m, [0, -PI / 2 + .15, 0], () => { f.ball(bronze, [0, 0, 0], [.055, .02, .055], { round: 10, from: .5 }); edge(f, rusty, [0, 0, 0], .056, .012, { round: 10 }); f.fine(() => fang(f, w.gem(0x8c3a34), [0, .01, 0], [0, .035, 0], .024, { sides: 6 })) })
    seam(f, w.skin(0xa98872), rope, bChest, .05, [.2, .3, .1], [.16, .16, .2])
  })
  t.on(HEAD, () => {
    const head: Lump[] = [{ at: [-.02, .15, 0], r: [.135, .13, .125] }, { at: [.05, .13, 0], r: .1, to: [.215, .035, 0], end: .07 }, { at: [.255, .02, 0], r: [.05, .055, .075] }, two({ at: [.09, .2, .025], r: .036, to: [.055, .2, .105], end: .032 }), two({ at: [.05, .09, .08], r: [.075, .06, .045] }), two(cut({ at: [.118, .158, .072], r: [.036, .026, .03], k: .02 })), two(cut({ at: [.3, .035, .034], r: [.024, .017, .016], k: .012 })), { at: [.04, .235, 0], r: [.075, .05, .085] }]
    mould(f, coatB, head, { from: [.0, .13, 0], to: [.17, .05, 0], rings: 15, round: 16, caps: [.36, .3], front: .2, side: [0, 1, 0], soft: .035, fold: .03, dark: .6, stroke: (p, n) => { const k = rise(p[0], .19, .25); return k > .02 ? [0x43332f, k * .9] : p[0] > .1 && n[1] > .5 && Math.abs(p[2]) < .04 ? [0xb39a82, .6] : bullish(p, n) } })
    f.both(() => eye(f, [.105, .158, .085], .025, { iris: w.lamp(0xc07a2c), white: w.plain(0xb9a887), lid: w.skin(0x5c483b), top: .36, low: .24, mean: .45, to: [.55, -.05] }))
    f.both(() => { horned(f, w.bone(0x6f6250), [[-.02, .235, .085], [-.03, .27, .2], [.02, .3, .315], [.14, .35, .37], [.25, .45, .345]], .06, { tip: 0xdfd3b4, root: 0x3f342b, many: 11, round: 8, ribs: .14, blunt: .7 }); f.turned(bronze, [-.028, .262, .165], [[.057, -.022], [.066, 0], [.057, .022]], { round: 9, turn: [0, .1, 1.35], crease: 3 }) })
    f.both(s => { mould(f, coatB, [{ at: [-.05, .19, .11], r: .03, to: [-.1, .13, .25], end: .02 }, { at: [-.075, .15, .19], r: [.03, .05, .065], turn: [.3, 0, .4] }, cut({ at: [-.045, .145, .2], r: [.024, .03, .06], turn: [.3, 0, .4], k: .015 })], { from: [-.07, .165, .15], to: [-.09, .14, .22], rings: 5, round: 8, soft: .02, stroke: (p, n) => n[0] > .3 ? [0x8d6a5a, .7] : undefined }); if (s) f.fine(() => f.plate(bronze, [-.075, .09, .235], [[-.02, -.03], [.02, -.03], [.02, .03], [-.02, .03]], .008, { turn: [.3, 0, .3] })) })
    edge(f, bronze, [.305, -.03, 0], .042, .011, { round: 12, turn: [0, 0, PI / 2] }); teeth(f, tooth, [.24, -.01, 0], [.04, .05], 5, -.02, { down: false })
    // The curls between his horns.
    shaggy(f, dark, skinOf(head, { from: [0, .14, 0], soft: .035 }), { from: .62, to: .97, rows: 4, many: 10, long: .11, wide: .032, way: [.6, -.4, 0], off: .45, seed: 3, unless: p => p[0] > .11 }); shaggy(f, dark, skinOf(head, { from: [0, .14, 0], soft: .035 }), { from: .3, to: .7, rows: 3, many: 7, left: .3, right: .7, long: .15, wide: .036, way: [-.7, -1, 0], off: .3, seed: 8 })
  }).on(JAW, () => { mould(f, coatB, [{ at: [.06, .02, 0], r: .06, to: [.2, -.055, 0], end: .046 }, { at: [.215, -.05, 0], r: [.045, .036, .058] }, { at: [.0, -.0, 0], r: [.09, .07, .1] }], { from: [.05, .01, 0], to: [.17, -.045, 0], side: [0, 1, 0], rings: 8, round: 11, soft: .03, stroke: p => p[0] > .15 ? [0x3c2c28, .8] : undefined }); f.ball(w.plain(0x5a2f2c), [.15, .0, 0], [.09, .018, .042], { round: 7, turn: [0, -.45, 0] }); teeth(f, tooth, [.235, -.02, 0], [.035, .045], 4, .024, { seed: 4 }); f.middle(() => { for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2; fang(f, dark(k), [.17 + Math.cos(a) * .03, -.08, Math.sin(a) * .045], [.17 + Math.cos(a) * .05, -.19 - (k % 3) * .025, Math.sin(a) * .035], .022, { sides: 3, by: [.18 + Math.cos(a) * .045, -.13, Math.sin(a) * .05] }) } }) })
  brawn(t, { arm: coatB, leg: coatB, r: .118, q: .105, h: .092, R: .14, Q: .1, feet: 'hoof', long: .26, broad: .155, nail: w.bone(0x2b2624), stroke: bullish })
  // Fetlocks above the hooves, iron on the shins.
  t.pair(SHIN, () => { shaggy(f, dark, skinOf([{ at: [0, 0, 0], r: .095, to: [0, -l.shin, 0], end: .07 }], { from: [0, 0, 0], to: [0, -l.shin, 0], caps: [.2, .2] }), { from: .6, to: .84, rows: 2, many: 11, long: .16, wide: .048, off: .4, closed: true, seed: 6 }); lame(f, plateB, bronze, [[.1, .06], [.118, .03], [.112, -.06], [.09, -.16]], -.17, .17, { round: 6, narrow: .35, rim: .009 }); fang(f, plateB, [.1, .025, 0], [.19, .06, 0], .032, { sides: 6 }) })
  t.on(HIPS, () => {
    f.turned(strap, [0, .03, 0], [[.19, -.055], [.212, -.045], [.21, .045], [.186, .055]], { round: 14, wide: 1.13, crease: 3 }); for (const y of [.07, -.02]) edge(f, bronze, [0, y, 0], .208, .01, { round: 14, wide: 1.13 }); f.at([.225, .02, 0], () => trophy(f, .062, { horns: w.bone(0x9c8c6c), long: .5, look: w.metal(0x8f7040, 0xb08e54), jaw: false }))
    for (const net of [bfront, bback]) sail(f, red, net, { folds: 2, deep: .012, across: 6, down: 5, hem: tongues(3, .1), rim: w.cloth(0x8c7a54), wide: .07, sides: .08, lining: w.cloth(0x46302b) }); f.on(HIPS)
    strand(f, coatB, btail, 0, .022, { flat: 1, tip: .7, belly: .2, parts: 7, round: 5 })
  })
  pin(f, btail, 0, .98, () => { for (let k = 0; k < 6; k++) { const c = Math.cos(k * 1.05), z = Math.sin(k * 1.05); lock(f, dark(k), [c * .008, .03, z * .008], [c * .042, -.07, z * .042], [c * .012, -.2 - (k % 2) * .03, z * .012], [c, 0, z], .03) } }, 0)
  // Iron over the thighs: two plates on each side that slide over each other.
  t.pair(LEG, () => { for (const k of [1, 0]) f.at([0, 0, .0], [0, 0, .06], () => lame(f, plateB, bronze, [[.128 + k * .024, .05 - k * .085], [.152 + k * .014, -.02 - k * .085], [.15 + k * .016, -.09 - k * .085]], .13, .4, { round: 6, narrow: .2, rim: .009, point: .035 })) })
  t.on(CAP[0], () => f.at([0, .03, .02], () => guard(f, plateB, bronze, .15, { spikes: 3, layers: 3, tall: 1.15, spike: w.metal(0x9aa0a8), tilt: .4 }))).on(CAP[1], () => { for (const k of [0, 1, 2]) f.at([0, .05 - k * .06, -.03 - k * .025], [0, 0, -.55 + k * .12], () => { f.ball(strap, [0, 0, 0], [.14 - k * .008, .1, .135], { round: 10, from: .6 }); f.middle(() => edge(f, bronze, [0, .03, 0], .135 - k * .008, .008, { round: 10 })) }) })
  t.pair(HAND, () => { f.turned(strap, [0, 0, 0], [[.082, -.2], [.1, -.18], [.115, -.08], [.106, -.065]], { round: 11, crease: 3 }); for (const y of [-.075, -.19]) edge(f, bronze, [0, y, 0], y > -.1 ? .11 : .09, .01, { round: 11 }) })
  // An axe with two blades, as tall as a man.
  t.on(PROP, () => {
    f.mark('base', [.35, 0, 0]).mark('tip', [.62, -.2, 0]); f.bent(w.pole(0x4a3526), [[-.5, 0, 0], [-.2, .004, 0], [.1, 0, .003], [.4, .003, 0], [.68, 0, 0]], [.021, .023, .022, .024, .026], { round: 7 }); f.gem(bronze, [-.5, 0, 0], .034, .1, { sides: 6, turn: [0, PI / 2, 0], tip: .7, foot: .1 }); f.gem(plateB, [.66, 0, 0], .032, .17, { sides: 6, turn: [0, -PI / 2, 0], tip: .8, foot: 0 })
    f.middle(() => { for (let k = 0; k < 5; k++) for (const x of [LEFT, RIGHT]) edge(f, strap, [x - .07 + k * .036, 0, 0], .025, .009, { round: 6, turn: [0, -PI / 2 + .2, 0], tall: 1.8 }) })
    const blade = w.metal(0x8d949c), worn: Stroke = p => { const d = Math.abs(p[1]); return d > .2 ? [0xc9cfd4, rise(d, .2, .27) * .8] : speck(p[0], p[1], 0, .06) > .3 ? .8 : undefined }
    for (const s of [1, -1]) brushed(f, worn, () => f.plate(blade, [.52, 0, 0], ([[-.055, .02], [-.075, .1], [-.17, .2], [-.15, .235], [-.08, .27], [0, .283], [.08, .27], [.15, .235], [.17, .2], [.075, .1], [.055, .02]] as [number, number][]).map(([x, y]) => [x, y * s]), .034, { sharp: true, edge: .5 }))
    f.ball(bronze, [.52, 0, 0], [.085, .05, .04], { round: 10 }); f.middle(() => { for (const s of [1, -1]) for (const z of [1, -1]) fang(f, bronze, [.52, .03 * s, .018 * z], [.52, .17 * s, .018 * z], .03, { flat: .3, up: [0, 0, z], sides: 4 }) }); for (const x of [.42, .6]) edge(f, bronze, [x, 0, 0], .032, .016, { round: 8, turn: [0, -PI / 2, 0], tall: 1.4 })
  })
  t.on(HEAD, () => f.mark('mouth', [.25, -.02, 0]).mark('muzzle', [.3, .02, 0]).mark('glow', [.13, .16, 0]).mark('top', [0, .4, 0]).mark('steam', [.31, .02, 0]))
})

export const BRUTES: Kin = { yeti: sized(yetiModel, 2.07), minotaur: sized(bullModel, 1.93) }
