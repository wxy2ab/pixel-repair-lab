// Chapter one. A troll who has slept under the same bridge for so long that he took it along when he left, and what gets up when both
// of them are broken.
import type { Kin } from '../kin'
import { type Build, CHEST, clamp, FOOT, HAND_L, HEAD, HIPS, JAW, type Key, PROP, STRIKE, times, track, turn, wave } from '../moves'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { arrow, brawn, fist, girdle, guard, MUSCLES, nail, old, PI, rusty, seam, strap, tooth } from './bossBody'
import { brushed, cut, edge, eye, fang, horned, laid, type Lump, mould, rise, rivets, speck, type Stroke, teeth, two } from './bossFlesh'
import { BELLY, blow, boss, CAP, free, giant, hung, joins, onProp, spell, type Stand, swell, tread } from './bossKit'
import { legBone, legged, rears } from './lordFrame'
import { Loom, pin, sail, solids, tongues } from './loom'

const { sin, cos } = Math

// ---- masonry both of them carry -----------------------------------------------------------------------------------
const grey = w.rock(0x7d7668, 0x968e7c), pale = w.rock(0x98907c, 0xafa68f), dark = w.rock(0x57534b), moss = w.leaf(0x5c6338, 0x79804c), mossy = w.matt(0x596138, 0x71784a), oak = w.pole(0x6b4c33), bronze = w.iron(0x8a6238, 0xa5794a), gilt = w.metal(0xb48a3e), rope = w.matt(0x9a8258)
const worn: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .11); return n[1] > .7 && s > -.1 ? [0x6d7348, .55] : s > .35 ? 1.14 : s < -.4 ? .84 : undefined }
/** A post of the old bridge: three courses of stone, a cap, and the grass that has grown on it. */
export function post(f: Smith, at: Vec, wide: number, tall: number, seed = 1) {
  f.at(at, () => {
    brushed(f, worn, () => { f.block(grey, [0, tall * .16, 0], [wide, tall * .32, wide], { edge: .12 }); f.block(pale, [wide * .02, tall * .47, 0], [wide * .93, tall * .3, wide * .95], { edge: 0, turn: [.03 * seed, 0, 0] }); f.block(grey, [0, tall * .76, 0], [wide * .97, tall * .28, wide * .93], { edge: .12 }); f.block(pale, [0, tall * .95, 0], [wide * 1.2, tall * .13, wide * 1.2], { edge: .2 }) })
    f.ball(mossy, [0, tall * 1.0, 0], [wide * .6, tall * .12, wide * .6], { round: 8, from: .5 }); f.middle(() => f.tufts(moss, [0, tall * 1.02, 0], wide * .52, 7, wide * .36, { droop: .75, wide: 1.4 }))
    f.middle(() => { for (let k = 0; k < 5; k++) { const a = k * 2.4 + seed, r = wide * .32; f.blade(moss, [cos(a) * r * .6, tall * 1.03, sin(a) * r * .6], [cos(a) * r * 1.4, tall * 1.03 + wide * (.42 + .16 * (k % 3)), sin(a) * r * 1.4], wide * .07, .3) } })
  })
}

// ---- his face --------------------------------------------------------------------------------------------------------
const hide = w.skin(0x5f7672, 0x7a9088), belly = 0x9a9c86, reed = w.leaf(0x7a7440, 0x9a9258), freckle: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .07); return n[1] < -.55 ? [0x4b5e5c, .4] : s > .32 ? [0x4f6462, (s - .3) * 1.2] : s < -.45 ? [0x93a294, (-s - .42) * 1.2] : undefined }
/** The head of somebody who has always had to look up from below: all nose and brow. The same one looks out of the bridge later, `s` times as large. */
function face(f: Smith, head: number, jaw: number, s: number, late: boolean) {
  const S = (v: Vec): Vec => [v[0] * s, v[1] * s, v[2] * s], L = (all: Lump[]) => all.map((l): Lump => ({ ...l, at: S(l.at), r: typeof l.r === 'number' ? l.r * s : S(l.r), ...l.to ? { to: S(l.to) } : {}, ...l.end === undefined ? {} : { end: l.end * s }, ...l.k === undefined ? {} : { k: l.k * s } })), of = (way: Stroke): Stroke => (p, n) => way([p[0] / s, p[1] / s, p[2] / s], n)
  // Where he has turned to stone it is grey, and it begins at the back.
  const stony: Stroke = (p, n) => { const k = late ? rise(p[0] + speck(p[0], p[1], p[2], .05) * .06, .09, -.02) : 0; return k > .08 ? [0x8a8474, k * .92] : freckle(p, n) }
  f.on(head); mould(f, hide, L([{ at: [-.02, .14, 0], r: [.165, .14, .145] }, two({ at: [.13, .19, .012], r: .04, to: [.085, .185, .13], end: .036 }), two({ at: [.1, .075, .09], r: [.07, .05, .055] }), { at: [.12, .055, 0], r: [.08, .045, .105] }, { at: [.13, .17, 0], r: .04, to: [.23, .1, 0], end: .055 }, { at: [.25, .075, 0], r: [.045, .05, .052] }, two({ at: [.225, .068, .043], r: [.035, .03, .03], k: .02 }), two(cut({ at: [.165, .15, .07], r: [.045, .026, .036], k: .03 })), two(cut({ at: [.265, .045, .024], r: [.022, .018, .014], k: .012 }))]), { from: S([0, .12, 0]), rings: late ? 14 : 13, round: late ? 20 : 18, front: .5, soft: .035 * s, fold: .03 * s, dark: .55, stroke: of((p, n) => { const nose = rise(p[0], .2, .27); return nose > .05 ? [0x8c7a70, nose * .7] : stony(p, n) }) })
  f.both(() => eye(f, S([.125, .15, .07]), .032 * s, { iris: w.lamp(late ? 0xe08a34 : 0xd0a040), white: late ? w.lamp(0xb98a4c) : w.plain(0xd9cf9f), lid: hide, top: late ? .3 : .42, low: .2, mean: late ? .8 : .45, to: [.1, -.02] }))
  f.both(q => { mould(f, hide, L([{ at: [-.02, .13, .13], r: .04, to: [-.09, .2, .33], end: .01 }, { at: [-.05, .13, .21], r: [.034, .05, .08], turn: [.3, 0, -.4] }, cut({ at: [-.0, .15, .21], r: [.03, .03, .075], turn: [.3, 0, -.4], k: .02 })]), { from: S([-.03, .14, .15]), to: S([-.07, .175, .27]), rings: 5, round: 7, soft: .02 * s, stroke: p => Math.abs(p[2]) > .22 * s ? [0x8a7268, .5] : undefined }); f.fine(() => edge(f, q ? rusty : gilt, S([-.06, .09, .24]), .034 * s, .011 * s, { round: 8, turn: [0, 0, PI / 2] })) })
  teeth(f, tooth, S([.165, .035, 0]), [.06 * s, .085 * s], 6, .036 * s, { down: true, seed: 5, spread: 1.0 })
  // Reeds and moss instead of hair.
  f.keep(() => { const n = f.far ? 6 : 10; for (let k = 0; k < n; k++) { const u = k / (n - 1), a = .75 - u * 2.1, x = -.02 + sin(a) * .15, y = .14 + cos(a) * .13; for (const z of f.far ? [0] : [-.03, .03]) f.blade(k % 3 ? moss : reed, S([x, y, z]), S([x + sin(a - .5) * .1 - .03, y + (late ? .16 : .1) + .09 * sin(u * PI), z * 2.2]), .034 * s, .35) } }); f.ball(mossy, S([-.035, .235, 0]), S([.12, .055, .06]), { round: 9 })
  f.mark('top', S([-.02, .38, 0])).mark('steam', S([.29, .05, 0]))
  f.on(jaw); mould(f, hide, L([{ at: [.05, -.01, 0], r: [.15, .065, .135] }, { at: [.15, -.01, 0], r: [.08, .055, .105] }, { at: [.19, -.045, 0], r: [.045, .035, .05] }, { at: [-.0, -.08, 0], r: [.14, .07, .14] }, cut({ at: [.12, .062, 0], r: [.12, .045, .09], k: .02 })]), { from: S([.05, -.02, 0]), rings: 8, round: 13, front: .35, soft: .035 * s, fold: .03 * s, stroke: of((p, n) => p[0] > .1 ? [belly, .45] : stony(p, n)) }); f.ball(w.plain(0x5a3a36), S([.09, .025, 0]), S([.09, .018, .075]), { round: 8 })
  // Of the later tusks the left one has broken off.
  f.both(q => { const long = late ? q ? .62 : 1.3 : 1; horned(f, tooth, [S([.16, .02, .075]), S([.2 + .01 * long, .02 + .055 * long, .1]), S([.19 + (late ? .05 : 0), .02 + .135 * long, .105 + (late ? .02 : 0)])], (late ? .038 : .03) * s, { many: 5, ribs: 0, root: 0x8a7650, round: 6, blunt: late && q ? .5 : undefined }); if (q || late) edge(f, gilt, S([.195, .07, .098]), .031 * s, .011 * s, { round: 8, turn: [0, -.35, 0], tall: 1.5 }) }); teeth(f, tooth, S([.18, .024, 0]), [.055 * s, .065 * s], 5, .036 * s, { seed: 9 })
  f.mark('mouth', S([.2, .03, 0]))
}

// ---- the troll ----------------------------------------------------------------------------------------------------
const TR: Build = { carry: 'club', hip: .48, wide: .165, thigh: .22, shin: .195, ankle: .09, waist: .1, shoulder: [.02, .34, .35], neck: [.21, .31, 0], arm: .31, fore: .32, hunch: .24, feet: [.47, .36] }
const high = [.05, .06, 1.35, .35, 1.7, 0], trollRig = giant(TR, {
  fat: .9, lie: [.42, .34], pace: { sway: .15, roll: .12, sink: .085, long: .98, nod: .08 },
  // He drags the bridge along on his back, and leans on nothing.
  rest: (s, t) => { s.prop = [.2, -.3, 1.3, -.3, 1.78, .1]; s.prop[4] += wave(t) * .03; s.rh = onProp(); s.lh = free([.2, -.98, -1.35]) },
  ready: (s, t) => { s.prop = [...high] as Stand['prop']; s.prop[4] += wave(t) * .1; s.prop[1] += wave(t, .1) * .04; s.rh = onProp(); s.lh = free([.55, -.6 + wave(t, .3) * .04, -1.15]); s.jaw = .3 },
  // He looks for a coin that somebody has thrown over his shoulder.
  idle: (s, t) => { const k = swell(t, .3, .42, .66, .8); s.lh = free([.2 + .3 * k, -.98 + .72 * k + sin(t * PI * 18) * .02 * k, -1.35 + .75 * k]); s.head[1] -= .18 * k; s.head[0] -= .22 * k; s.jaw = .1 + .16 * k },
  acts: {
    hit: blow({ prop: [high, [-.42, .8, .55, .1, 2.75, 0], [1.02, -.32, .1, 0, -.3, 0], [.92, -.8, .05, 0, -.42, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.24, .12, .04, 0, .12, 0], [.36, -.26, 0, 0, -.12, 0], [.4, -.46, 0, 0, -.16, 0]], chest: [[.1, 0, 0], [.35, .5, .05], [-.05, -.42, 0], [-.08, -.6, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .1, 0], [0, .22, 0]], jaw: [[.3], [.5], [1], [.7]] }, (s, t) => { joins(s, -.15, swell(t, .06, .22, .7, .9)); tread(s, t, { long: .55, high: .36 }) }),
    hit2: blow({ prop: [high, [-.35, .0, 1.5, 2.3, .25, 0], [.95, -.45, .3, .1, -.14, 0], [.1, -.15, -1.4, -2.2, .2, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.14, -.1, .12, .5, 0, .04], [.28, -.2, -.02, -.3, 0, 0], [.26, -.14, -.12, -.75, 0, -.06]], chest: [[.1, 0, 0], [.95, .1, .06], [-.2, -.2, 0], [-.95, -.08, -.06]], lh: [[.55, -.6, -1.15], [.55, -.35, -.9], [-.1, -.4, -1.7], [-.3, -.45, -1.8]], jaw: [[.3], [.4], [.9], [.5]] }, (s, t) => tread(s, t, { long: .42, high: .22 })),
    // The fist, for whoever has come too near.
    hit3: blow({ lh: [[.55, -.6, -1.15], [-.35, .55, -1.5], [.86, -.7, -.35], [.8, -.95, -.3]], hips: [[0, 0, 0, 0, 0, 0], [-.18, .08, -.04, -.35, .1, 0], [.34, -.3, 0, .3, -.16, 0], [.36, -.42, 0, .34, -.2, 0]], chest: [[.1, 0, 0], [-.7, .35, -.1], [.45, -.5, 0], [.5, -.62, 0]], head: [[0, 0, 0], [.4, 0, 0], [-.3, .15, 0], [-.3, .3, 0]], prop: [high, [.35, -.15, 1.4, .3, 1.4, 0], [-.4, -.1, 1.7, .9, 1.6, 0], [-.4, -.1, 1.7, .9, 1.6, 0]], jaw: [[.3], [.2], [1], [.8]] }, (s, t) => tread(s, t, { long: .5, high: .3, right: true })),
    // Both arms go up, and then the whole bridge comes down with him.
    cast: spell({ prop: [high, [.55, -.7, .5, 0, .45, 0], [.0, 1.02, .5, .15, 1.75, 0], [.98, -.3, .1, 0, -.2, 0], [.9, -.82, .05, 0, -.42, 0]], lh: [[.55, -.6, -1.15], [.5, -.7, -.6], [.0, .98, -.7], [.8, -.7, -.5], [.8, -1.0, -.5]], hips: [[0, 0, 0, 0, 0, 0], [.06, -.34, 0, 0, -.12, 0], [-.14, .16, 0, 0, .16, 0], [.16, -.38, 0, 0, -.16, 0], [.2, -.5, 0, 0, -.2, 0]], chest: [[.1, 0, 0], [.1, -.55, 0], [.0, .5, 0], [0, -.5, 0], [0, -.68, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .3, 0], [0, .1, 0], [0, .25, 0]], jaw: [[.3], [.1], [.9], [1], [.6]] }),
  },
})
const loom = new Loom(trollRig), body = solids(TR, 1.35), front = loom.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: body.legs, off: .03, way: [1, 0, 0], at: (u, v) => [.225 - .02 * v - .05 * u * u, -.05 - .3 * v, u * (.12 + .02 * v)] }), back = loom.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: body.legs, off: .03, way: [-1, 0, 0], at: (u, v) => [-.22 - .02 * v + .05 * u * u, -.02 - .32 * v, u * (.17 + .02 * v)] })
const roots = [-.42, -.16, .2, .45].map((z, k) => loom.net({ on: CHEST, across: 1, down: 3, stiff: [.05, .02], over: body.body, off: .02, at: (_, v) => [-.5 - .03 * sin(v * 3 + k), .06 - (.2 + (k % 2) * .1) * v, z + .02 * sin(v * 4 + k)] })), purse = loom.net({ on: HIPS, across: 1, down: 2, stiff: [.05, .02], over: body.legs, off: .04, way: [0, 0, 1], at: (_, v) => [.06, -.03 - .15 * v, .285] })
const chest: Lump[] = [{ at: [.0, .18, 0], r: [.23, .23, .31] }, two({ at: [.13, .23, .14], r: [.12, .085, .15], turn: [0, -.2, .15] }), two({ at: [-.02, .345, .18], r: [.14, .09, .17], turn: [0, 0, .3] }), { at: [-.12, .29, 0], r: [.19, .17, .25] }, two({ at: [-.11, .12, .17], r: [.14, .2, .13] }), { at: [.03, .31, 0], r: .135, to: [.21, .33, 0], end: .115 }]
const paunch: Lump[] = [{ at: [.07, .05, 0], r: [.23, .2, .27] }, { at: [.1, -.05, 0], r: [.2, .14, .24] }, two({ at: [-.03, -.05, .16], r: [.15, .11, .13] })]
const troll = boss('lord01a', TR, loom.rig(), t => {
  const { f } = t
  t.on(HIPS, () => mould(f, hide, [{ at: [0, 0, 0], r: [.2, .15, .24] }, two({ at: [-.09, -.06, .1], r: [.13, .12, .12] })], { from: [0, 0, 0], rings: 5, round: 13, soft: .06, stroke: freckle }))
  t.on(CHEST, () => { mould(f, hide, chest, { from: [-.02, .0, 0], to: [-.0, .24, 0], rings: 10, round: 17, soft: .055, stroke: (p, n) => { const b = rise(p[0], .1, .2) * rise(p[1], .24, .1); return b > .05 ? [belly, b * .7] : freckle(p, n) }, fold: .06, part: [.16, 1] }); arrow(f, [.1, .41, -.24], [-.4, -.3, -.6], .22) })
  t.on(BELLY, () => { mould(f, hide, paunch, { from: [.02, -.01, 0], to: [.02, .06, 0], rings: 8, round: 15, soft: .06, front: .3, stroke: (p, n) => { const b = rise(p[0] + p[1] * .1, .1, .24) * (1 - .4 * Math.abs(n[2])); return [belly, b * .75] } }); f.fine(() => f.ball(w.skin(0x46534e), [.292, -.03, 0], [.016, .015, .018], { round: 7 })); seam(f, w.skin(0xa9ac98), rope, paunch, .06, [.26, .12, -.15], [.28, -.03, -.17], { bow: .012 }) })
  face(f, HEAD, JAW, 1, false)
  brawn(t, { arm: hide, hand: hide, leg: hide, r: .11, q: .112, h: .105, R: .14, Q: .115, long: .27, broad: .135, nail, hands: ['fist', 'claws'], claw: .1, stroke: freckle, less: .8 })
  // The bed. An arch, the road over it, and a post with grass on it at either end; two chains around his chest hold it.
  t.on(CHEST, () => f.at([-.37, .33, 0], [0, .2, 0], () => {
    brushed(f, worn, () => {
      for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.7; f.block(k % 2 ? pale : grey, [0, -.24 + cos(a) * .36, sin(a) * .41], [.36, .16, .15], { edge: 0, turn: [0, 0, a], taper: [1, 1.12] }) }
      f.block(grey, [0, .1, -.44], [.33, .2, .24], { edge: .1, turn: [0, 0, -.06] }); f.block(grey, [0, .11, .43], [.33, .2, .24], { edge: .1, turn: [0, 0, .08] })
      for (let k = 0; k < 6; k++) { const z = -.5 + k * .2, up = .215 + .045 * cos(z * 2.6); f.block(k % 2 ? grey : pale, [.004 * (k % 3), up, z], [.42, .055, .19], { edge: .14, turn: [.02 * (k % 2), 0, -z * .12] }) }
      // The parapet behind has lost two of its stones, the one in front nearly all of them.
      for (const [x, z, h] of [[-.185, -.32, .15], [-.19, -.11, .17], [-.185, .31, .13], [.185, -.31, .1]] as const) f.block(pale, [x, .235 + h / 2 + .04 * cos(z * 2.6), z], [.085, h, .19], { edge: .16, turn: [.04, 0, .03] })
    })
    post(f, [0, .17, -.57], .27, .4, 1); post(f, [.0, .17, .57], .27, .46, -2)
    f.middle(() => { f.rock(grey, [.03, .02, .72], [.15, .1, .09], 3, { rough: .4, fine: 0 }); f.rock(dark, [-.04, .03, -.73], [.14, .11, .08], 7, { rough: .4, fine: 0 }); for (const [x, z] of [[-.1, .1], [.1, -.17], [-.06, .36]] as const) f.tufts(moss, [x, .27, z], .035, 5, .06, { droop: .3, wide: 1 }) })
    // A lantern for those who come by night. They were his favourite.
    f.middle(() => { f.bent(oak, [[-.19, .3, .1], [-.2, .62, .1], [-.18, .72, .13], [-.17, .73, .22]], [.022, .018, .015, .01], { round: 5 }); f.fine(() => f.rod(old, [-.17, .66, .215], .006, .006, .075, { round: 4, open: true })); f.block(old, [-.17, .655, .215], [.07, .015, .07], { edge: 0, taper: [.6, .6] }); f.keep(() => f.ball(w.lamp(0xd9a24c), [-.17, .61, .215], [.03, .038, .03], { round: 7 })); f.block(old, [-.17, .565, .215], [.075, .016, .075], { edge: 0 }) }); f.mark('glow', [-.17, .61, .215])
  }))
  roots.forEach((net) => { t.on(CHEST, () => { f.middle(() => { for (let i = 0; i < 4; i++) pin(f, net, 0, .12 + i * .28, () => { f.blade(moss, [0, .05, .02], [.03, -.09, .03], .035, .4); f.blade(moss, [0, .04, -.02], [.03, -.08, -.04], .032, .4) }) }); f.bent(w.matt(0x5a4a34), net.home.map(h => [h[0], h[1], h[2]] as Vec), .012, { round: 4 }) }) })
  t.on(CHEST, () => {
    for (const s of [1, -1]) { girdle(f, strap, chest, .055, [[.09, .42, .2 * s], [.22, .31, .19 * s], [.27, .2, .08 * s], [.265, .13, -.04 * s], [.21, .02, -.16 * s], [.02, .0, -.27 * s], [-.18, .1, -.24 * s]], .036, { many: 13 }); f.middle(() => { for (const [x, y, z] of [[.225, .3, .185], [.2, .02, -.17]]) { const p = laid(chest, .055, [[x, y, z * s]], .02)[0]; f.at(p, [Math.atan2(p[2], p[0]), 0, 0], () => fang(f, gilt, [0, 0, 0], [.022, 0, 0], .03, { sides: 6 })) } }) }
    const knot = laid(chest, .055, [[.3, .165, 0]], .014)[0]; f.at(knot, [0, -PI / 2 + .1, 0], () => { edge(f, bronze, [0, 0, 0], .064, .02, { round: 12 }); f.ball(gilt, [0, .0, 0], [.05, .022, .05], { round: 10 }) })
    // What people had to pay.
    const coins = laid(chest, .055, Array.from({ length: 9 }, (_, k): Vec => { const a = (k / 8 - .5) * 2.2; return [.22 + cos(a) * .06, .34 - cos(a) * .1, sin(a) * .2] }), .012); f.bent(rope, coins, .008, { round: 4 }); f.middle(() => coins.forEach((p, k) => { if (k % 2) f.at([p[0] + .012, p[1] - .03, p[2]], [Math.atan2(p[2], p[0] * 1.4), -PI / 2 + .15, 0], () => { f.turned(gilt, [0, 0, 0], [[0, 0], [.032, 0], [.032, .008], [0, .008]], { round: 9 }) }) }))
  })
  t.on(HIPS, () => {
    f.turned(strap, [.015, .0, 0], [[.215, -.05], [.248, -.044], [.252, .034], [.22, .045]], { round: 16, wide: 1.14, crease: 3 }); edge(f, bronze, [.015, .036, 0], .244, .011, { round: 16, wide: 1.14 }); rivets(f, bronze, [.015, -.006, 0], .248, 14, .016, 1.14); f.at([.27, -.005, 0], [0, 0, 0], () => { f.block(bronze, [0, 0, 0], [.035, .12, .16], { edge: .25 }); f.block(gilt, [.016, 0, 0], [.022, .075, .1], { edge: .3 }) })
    const net_ = w.matt(0x6e6248, 0x8a7c5c); sail(f, net_, front, { folds: 2, deep: .012, across: 6, down: 4, hem: tongues(4, .2, false, .12), lining: strap }); sail(f, net_, back, { folds: 2, deep: .014, across: 6, down: 4, hem: tongues(5, .2, false, .12), lining: strap }); f.middle(() => { for (const n of [front, back]) for (let k = 0; k < 6; k++) pin(f, n, -.85 + k * .34, .45 + (k % 3) * .2, () => f.blade(moss, [0, .05, 0], [.03, -.09, (k % 2 - .5) * .05], .03, .4)) })
    hung(f, purse, .8, [0, 0, 0], () => { f.ball(w.leather(0x7a5a38), [0, -.03, 0], [.05, .062, .048], { round: 9 }); f.turned(rope, [0, .03, 0], [[.016, 0], [.028, .012], [.018, .03]], { round: 7 }); f.fine(() => f.around(3, .03, ([x, , z]) => f.ball(gilt, [x, .045, z], [.014, .006, .014], { round: 6 }))) }); f.middle(() => f.bent(rope, purse.home.map(h => h as Vec), .007, { round: 4 }))
  })
  t.pair(CAP, f_ => f_.at([0, .03, .02], [0, 0, 0], () => { guard(f_, bronze, gilt, .14, { spikes: 0, layers: 2, tilt: .42, round: 10, bolts: 6 }); f_.middle(() => f_.at([0, 0, 0], [0, 0, .42], () => { f_.at([.0, .145, 0], () => { f_.rock(pale, [0, .01, 0], [.07, .05, .06], 4, { rough: .3, fine: 0 }); f_.tufts(moss, [0, .04, 0], .045, 6, .05, { droop: .5, wide: 1 }) }) })) }))
  t.pair([HAND_L - 2, HAND_L], (_, s) => { f.turned(bronze, [0, 0, 0], [[.095, -.26], [.114, -.235], [.128, -.11], [.117, -.09]], { round: 12, crease: 3 }); edge(f, gilt, [0, -.248, 0], .108, .013, { round: 12 }); edge(f, gilt, [0, -.1, 0], .122, .012, { round: 12 }); f.fine(() => f.around(5, .118, ([x, , z]) => fang(f, gilt, [x, -.175, z], [x * 1.2, -.175, z * 1.2], .016, { sides: 4 }))); if (s) f.fine(() => edge(f, old, [0, -.3, 0], .082, .012, { round: 11 })) })
  t.pair(FOOT, () => { f.turned(strap, [0, .06, 0], [[.082, -.025], [.092, 0], [.082, .025]], { round: 10 }) })
  // The stone from the top of the arch. Without it no bridge stays up, so he keeps it in his hand.
  t.on(PROP, () => {
    f.mark('base', [.35, 0, 0]).mark('tip', [.8, 0, 0]); f.bent(oak, [[-.3, 0, 0], [-.1, .005, 0], [.2, 0, .004], [.52, .005, 0]], [.034, .038, .04, .045], { round: 9 }); f.ball(bronze, [-.31, 0, 0], [.035, .048, .048], { round: 9 }); f.middle(() => { for (let k = 0; k < 4; k++) f.rod(strap, [-.14 + k * .066, 0, 0], .045, .045, .04, { round: 7, turn: [0, -PI / 2 + .12, 0], open: true }) })
    f.at([.64, 0, 0], () => { brushed(f, worn, () => { f.block(pale, [0, 0, 0], [.32, .5, .32], { edge: .09, taper: [1.24, 1.02], turn: [0, 0, 0] }); f.block(grey, [0, .24, 0], [.42, .08, .36], { edge: .2 }) }); f.both(() => { f.block(old, [0, .0, .165], [.09, .47, .016], { edge: .2 }) }); f.block(old, [.185, .02, 0], [.03, .09, .35], { edge: .2 }); f.block(old, [-.172, -.02, 0], [.03, .09, .35], { edge: .2 }); f.middle(() => f.both(() => { for (const y of [-.17, .0, .17]) fang(f, rusty, [0, y, .172], [0, y, .198], .022, { sides: 6 }) })); f.ball(mossy, [-.03, .285, .02], [.15, .03, .13], { round: 9, from: .4 }); f.middle(() => f.tufts(moss, [-.03, .29, .02], .1, 8, .07, { droop: .7, wide: 1.1 }))
      // A face somebody carved into it to keep trolls away.
      f.fine(() => f.at([.0, -.02, -.178], [-PI / 2, 0, 0], () => { f.both(() => f.block(dark, [0, .07, .05], [.02, .03, .045], { edge: 0, turn: [0, 0, -.3] })); f.block(dark, [0, -.05, 0], [.02, .025, .13], { edge: 0 }) })) })
  })
  t.on(HEAD, () => f.mark('muzzle', [.24, .03, 0]))
})

// ---- the bridge -----------------------------------------------------------------------------------------------------
// What gets up once he lies there: the bridge on six legs, two of which used to be his arms, and his face where the arch was. The people
// who came to pull it down left their trebuchet on it. It throws the stone he used to carry.
const HIGH = 1.04, BEAM = 1.28, SLING = .98, SHORT = .42, AXLE = .84, FRAME: Vec = [.06, .27, 0], BREAK = -.36, REST = -.34, FOLDED = 2.58
const { rig: bridgeRig, first: N } = legged<'head' | 'jaw' | 'beam' | 'sling' | 'stone' | 'rear' | 'frame' | 'weight'>({
  high: HIGH, low: .5, heavy: 1.35, long: .6, lift: .3, planted: .66, turnOf: (pair, side) => ((pair + side) % 2) * .5 + pair * .05, more: 8,
  legs: [{ at: [.78, .0, .48], foot: [1.04, .84], a: .56, b: .58, ankle: .17, pole: [-.25, 1.1, 1] }, { at: [.0, -.12, .42], foot: [.02, .86], a: .52, b: .56, ankle: .15 }, { at: [-.78, -.12, .4], foot: [-1.02, .74], a: .54, b: .58, ankle: .15 }],
}, { head: [0, 0, 0], jaw: [.12], beam: [REST], sling: [FOLDED], stone: [1], rear: [0, 0], frame: [0, 0], weight: [0] }, (pose, s, n) => {
  const o = s.own; pose.hang(n, 0, [1.02, .03, 0], turn(o.head[0], o.head[1], o.head[2])); pose.hang(n + 1, n, [0, 0, 0], turn(0, -o.jaw[0])); pose.hang(n + 2, 0, FRAME, turn(0, o.frame[0], o.frame[1])); pose.hang(n + 3, n + 2, [0, AXLE, 0], turn(0, -o.beam[0]))
  pose.put(n + 4, pose.spot(n + 3, [SHORT, 0, 0]), times(pose.turned(0), turn(0, o.weight[0] - s.body[4], -s.body[5] * .8))); pose.hang(n + 5, n + 3, [-BEAM, 0, 0], turn(0, o.sling[0])); pose.hang(n + 6, n + 5, [-SLING, 0, 0], turn(0, -o.sling[0])); pose.s[n + 6] = Math.max(.01, o.stone[0]); pose.hang(n + 7, 0, [BREAK, 0, 0], turn(o.rear[0], o.rear[1]))
}, ({ blow, spell }) => {
  const keys = (t: number, ...row: Key[]) => [...track(t, row)], LAND = 4.0
  return {
    idle: (s, t) => { s.own.beam[0] += wave(t * 2) * .02; s.own.weight[0] = wave(t, .1) * .07; s.own.head = [wave(t, .1) * .22, -.06 + wave(t * 2, .2) * .05, wave(t, .3) * .07]; s.own.jaw[0] = .12 + .22 * swell(t, .3, .38, .5, .58); const tap = swell(t, .62, .7, .78, .86); s.feet[0] = [.16 * tap, .2 * tap, 0, .3 * tap]; s.body[5] += .03 * tap },
    guard: (s, t) => { s.body[4] -= .05; s.body[1] -= .04; s.own.head = [wave(t) * .1, .1, 0]; s.own.jaw[0] = .4 + .08 * wave(t * 2); s.own.beam[0] -= .16 + .03 * wave(t * 3); s.own.weight[0] = wave(t) * .06 },
    walk: (s, t) => { s.own.head = [-wave(t) * .1, .02 + wave(t * 2, .2) * .06, -wave(t, .2) * .06]; s.own.rear = [-wave(t, .1) * .04, wave(t * 2, .3) * .02]; s.own.weight[0] = wave(t * 2, .15) * .14; s.own.beam[0] += wave(t * 2, .3) * .03; s.own.jaw[0] = .16 + .06 * wave(t * 2) },
    // The beam comes over with the stone behind it.
    hit: blow({ body: [[-.12, -.05, 0, 0, .1, 0], [.18, -.12, 0, 0, -.17, 0], [.16, -.08, 0, 0, -.13, 0]], head: [[0, .12, 0], [0, -.2, 0], [0, -.05, 0]], jaw: [[.3], [.75], [.5]], frame: [[.05, 0], [-.09, 0], [-.05, 0]], rear: [[0, -.05], [0, .09], [0, .04]] }, (s, t) => { s.own.beam = keys(t, [0, [REST]], [.2, [REST - .32], 'o'], [.29, [REST - .32]], [STRIKE, [LAND], 'i'], [.58, [LAND - .08], 'o'], [.68, [LAND - .1]], [.95, [REST - .05]], [1, [REST]]); s.own.sling = keys(t, [0, [FOLDED]], [.29, [FOLDED + .1]], [.38, [1.5]], [STRIKE, [0]], [.58, [-.22], 'o'], [.7, [-.1]], [.86, [1.2]], [1, [FOLDED]]); s.own.weight = keys(t, [0, [0]], [.3, [.1]], [STRIKE, [-.7]], [.6, [.5], 'o'], [.8, [-.2]], [1, [0]]); s.feet[0][0] += .22 * swell(t, .3, .44, .7, .9); s.feet[0][1] += .22 * swell(t, .3, .36, .4, .45) }),
    // Tusks first, and up with them.
    hit2: blow({ body: [[-.26, .02, 0, .1, -.1, .05], [.36, -.02, 0, -.12, .16, -.05], [.32, .02, 0, -.12, .12, -.04]], head: [[.25, -.5, .2], [-.3, .5, -.25], [-.25, .4, -.2]], jaw: [[.2], [.7], [.4]] }, (s, t) => { const k = swell(t, .28, .44, .66, .92); s.feet[1][0] += .42 * k; s.feet[1][1] += .3 * swell(t, .28, .35, .39, .45); s.feet[2][0] += .3 * swell(t, .4, .52, .72, .95); s.own.weight[0] = .3 * swell(t, .3, .45, .5, .7) }),
    // Up on four legs, and both fists down.
    hit3: blow({ body: [[-.2, .2, 0, 0, .36, 0], [.14, -.16, 0, 0, -.1, 0], [.12, -.1, 0, 0, -.07, 0]], head: [[0, .2, 0], [0, -.25, 0], [0, -.1, 0]], jaw: [[.7], [.9], [.5]], rear: [[0, .04], [0, -.03], [0, 0]] }, (s, t) => rears(s, swell(t, .08, .32, .37, .45), .72, 1, .12)),
    // The beam is wound down until everything groans, and then the stone goes.
    cast: spell({ body: [[-.05, -.08, 0, 0, .05, 0], [-.1, -.16, 0, 0, .12, 0], [.16, .04, 0, 0, -.12, 0], [.08, -.04, 0, 0, -.05, 0]], head: [[0, -.2, 0], [0, -.3, 0], [0, .5, 0], [0, .25, 0]], jaw: [[.2], [.15], [1], [.6]] }, (s, t) => { s.own.beam = keys(t, [0, [REST]], [.3, [REST - .42]], [.36, [REST - .42]], [STRIKE, [1.75], 'i'], [.54, [2.75], 'o'], [.64, [2.5]], [.95, [REST]], [1, [REST]]); s.own.sling = keys(t, [0, [FOLDED]], [.36, [FOLDED + .12]], [.41, [1.5]], [STRIKE, [.18]], [.54, [-.5]], [.66, [.4]], [.95, [FOLDED]], [1, [FOLDED]]); s.own.stone = [t < .47 ? 1 : clamp((t - .88) / .1)]; s.own.weight = keys(t, [0, [0]], [.36, [.15]], [STRIKE, [-.8]], [.58, [.6], 'o'], [.78, [-.25]], [1, [0]]); const k = Math.min(1, t / .3) * (t < .36 ? 1 : 0); s.own.frame[0] = wave(t * 17) * .015 * k }),
    channel: (s, t) => { s.body[1] -= .16; s.own.head = [wave(t) * .1, .42 + .05 * wave(t * 3), 0]; s.own.jaw[0] = .8 + .1 * wave(t * 4); s.own.beam[0] = REST - .2 + .06 * wave(t * 3) },
    // The stone goes round once, over everybody's heads.
    shout: (s, t) => { const k = swell(t, .1, .35, .7, .92); s.body[4] += .16 * k; s.own.head[1] = .4 * k; s.own.jaw[0] = .12 + .9 * k; s.own.beam = keys(t, [0, [REST]], [.2, [REST - .35]], [.62, [REST + PI * 2], 'i'], [.63, [REST + PI * 2]], [1, [REST + PI * 2]]); s.own.sling = keys(t, [0, [FOLDED]], [.2, [FOLDED]], [.36, [.6]], [.52, [.1]], [.64, [FOLDED - .4]], [.72, [FOLDED + .1]], [1, [FOLDED]]); rears(s, k, .3) },
    stun: (s, t) => { s.own.head = [wave(t) * .3, -.3, wave(t, .2) * .25]; s.own.jaw[0] = .5; s.own.weight[0] = wave(t, .3) * .3; s.own.frame[1] = wave(t) * .06 },
    // The bridge breaks in the middle, and the trebuchet goes over the parapet.
    die: (s, t) => { const u = clamp((t - .3) / .2) ** 2, v = clamp((t - .16) / .42) ** 2; s.own.rear = [.05 * u, -.3 * u]; s.body[4] += .13 * u; s.own.head = [.15 * u, -.42 * u, .3 * u]; s.own.jaw[0] = .12 + .5 * u; s.own.frame = [0, 1.42 * v]; s.own.beam[0] = REST - .1 * v; s.own.sling[0] = FOLDED; s.own.weight[0] = .3 * v; s.own.stone[0] = 1 },
    die2: (s, t) => { const u = clamp((t - .28) / .2) ** 2, v = clamp((t - .16) / .42) ** 2; s.own.rear = [-.1 * u, -.24 * u]; s.body[4] += .1 * u; s.own.head = [-.2 * u, -.4 * u, -.35 * u]; s.own.jaw[0] = .12 + .5 * u; s.own.frame = [0, -1.42 * v]; s.own.beam[0] = REST - .1 * v },
    hurt: (s, t) => { const k = Math.exp(-t * 4) * sin(Math.min(1, t * 5) * PI / 2); s.own.head = [.3 * k, -.3 * k, 0]; s.own.jaw[0] = .12 + .5 * k },
  }
})
const bridge: Kin[string] = { name: 'lord01b', rig: bridgeRig, build(f) {
  const HEAD_ = N, JAW_ = N + 1, FR = N + 2, BM = N + 3, WG = N + 4, SL = N + 5, ST = N + 6, RE = N + 7, arch = (cx: number) => { for (let k = 0; k < 5; k++) { const a = (k / 4 - .5) * 2.3; f.block(k % 2 ? grey : pale, [cx + sin(a) * .33, -.24 + cos(a) * .34, 0], [.18, .17, .82], { edge: 0, turn: [0, -a, 0], taper: [1.12, 1] }) } }
  const pier = (x: number, seed: number) => { f.block(grey, [x, -.08, 0], [.36, .24, .8], { edge: .1, turn: [0, .02 * seed, 0] }); f.block(dark, [x, -.26, 0], [.28, .18, .66], { edge: 0, turn: [0, 0, .03 * seed] }) }
  const road = (from: number, many: number) => { for (let k = 0; k < many; k++) { const x = from + k * .245, y = .1 + .07 * cos(x * 1.25); f.middle(() => f.block(k % 2 ? pale : grey, [x, y - .02, 0], [.235, .12, .88], { edge: 0, turn: [0, -.08 * x, .015 * (k % 3 - 1)] })); f.block(k % 2 ? grey : pale, [x, y + .075, 0], [.25, .06, .98], { edge: .14, turn: [.015 * (k % 2), -.08 * x, 0] }) } }
  const wall = (rows: readonly (readonly [x: number, side: number, tall: number])[]) => { for (const [x, side, tall] of rows) if (f.far < 2 || tall > .15) f.block(tall > .17 ? pale : grey, [x, .2 + tall / 2 + .06 * cos(x * 1.25), side * .44], [.21, tall, .1], { edge: .16, turn: [.03 * side, -.08 * x, .04 * side] }) }
  const reeds = (x: number, y: number, z: number, r: number) => f.tufts(moss, [x, y, z], r, 6, r * 1.5, { droop: .7, wide: 1.1 })
  f.on(0); brushed(f, worn, () => {
    arch(.37); pier(.74, 1); pier(0, -1); road(-.24, 6); wall([[.72, 1, .2], [.5, 1, .15], [.06, 1, .2], [-.17, 1, .19], [.72, -1, .12], [.28, -1, .2], [-.17, -1, .11]])
    // The front of it: a gate that has closed around his neck.
    for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 3.5; f.block(k % 2 ? grey : pale, [1.02 - .03 * (k % 2), .1 + cos(a) * .43, sin(a) * .45], [.24, .19, .24], { edge: k % 2 ? 0 : .12, turn: [0, 0, a], taper: [1, 1.15] }) }
  })
  post(f, [.9, .3, .5], .26, .4, 1); post(f, [.88, .26, -.52], .25, .26, -2)
  f.fine(() => { reeds(.4, .2, .3, .09); reeds(-.1, .2, -.33, .1); f.rock(dark, [.37, .02, -.43], [.12, .08, .06], 5, { rough: .4, fine: 0 }); for (const [x, z, long] of [[.2, .42, .34], [.55, -.42, .28], [.42, .43, .2], [-.1, -.43, .3]] as const) f.bent(w.matt(0x5a4a34), [[x, .0, z], [x + .02, -long * .5, z * 1.04], [x - .02, -long, z * 1.02]], [.016, .012, .006], { round: 4 }) }); f.fine(() => { for (const [x, z, y] of [[.2, .44, -.18], [.55, -.44, -.14], [.42, .45, -.1], [-.1, -.45, -.18]] as const) f.tufts(moss, [x, y, z], .025, 5, .1, { droop: 1, wide: 1.1 }) })
  // The lantern still burns.
  f.at([.62, .2, -.42], () => { f.bent(oak, [[0, 0, 0], [-.02, .5, -.02], [.0, .66, -.06], [.03, .68, -.2]], [.032, .026, .022, .014], { round: 6 }); f.block(old, [.03, .59, -.2], [.1, .02, .1], { edge: 0, taper: [.6, .6] }); f.keep(() => f.ball(w.lamp(0xd9a24c), [.03, .53, -.2], [.044, .056, .044], { round: 8 })); f.block(old, [.03, .465, -.2], [.11, .022, .11], { edge: 0 }); f.mark('glow', [.03, .53, -.2]) })
  // The part behind the break.
  f.on(RE).at([-BREAK, 0, 0], () => { brushed(f, worn, () => { arch(-.37 - .02); pier(-.76, 1); road(-.49, 3); wall([[-.44, 1, .13], [-.7, 1, .2], [-.93, 1, .18], [-.5, -1, .2], [-.94, -1, .12]]) }); post(f, [-1.06, .1, .42], .25, .42, 3); f.block(grey, [-1.06, .16, -.42], [.26, .2, .25], { edge: .14, turn: [.2, .1, 0] }); f.middle(() => { f.rock(grey, [-1.2, -.02, -.1], [.13, .1, .2], 8, { rough: .4, fine: 0 }); reeds(-.7, .18, .25, .1); reeds(-1.0, .15, -.18, .12) })
    for (const z of [-.2, .06, .3]) f.fine(() => { f.bent(w.matt(0x5a4a34), [[-1.14, .0, z], [-1.22, -.18, z * 1.05], [-1.2, -.42, z]], [.016, .012, .006], { round: 4 }); f.tufts(moss, [-1.21, -.3, z], .03, 6, .11, { droop: 1, wide: 1.1 }) }) })
  // ---- legs. The front pair used to be his arms.
  const stony: Stroke = (p, n) => { const k = rise(-p[1] + speck(p[0], p[1], p[2], .09) * .1, .2, .34); return k > .06 ? [0x8d8675, k * .95] : freckle([p[0] * .5, p[1] * .5, p[2] * .5], n) }
  f.both(side => {
    f.on(legBone(0, side, 0)); mould(f, hide, MUSCLES.arm(.175, .56, .15), { from: [0, 0, 0], to: [0, -.56, 0], rings: 7, round: 10, caps: [.3, .16], soft: .05, stroke: stony, fold: .06 }); f.at([0, .05, .03], [0, 0, .1], () => { guard(f, bronze, gilt, .23, { spikes: 0, layers: 2, tilt: .34, round: 11, bolts: 7 }); f.rock(pale, [.02, .22, .06], [.1, .07, .09], 4, { rough: .35, fine: 0 }); f.tufts(moss, [.02, .27, .05], .06, 6, .07, { droop: .5, wide: 1 }) })
    f.on(legBone(0, side, 1)); mould(f, hide, MUSCLES.fore(.16, .58), { from: [0, 0, 0], to: [0, -.58, 0], rings: 5, round: 9, soft: .05, stroke: () => [0x8d8675, .9], fold: .06, part: [0, .84] }); brushed(f, worn, () => { f.block(grey, [.05, -.12, .01], [.26, .2, .3], { edge: .14, turn: [.1, .08, 0] }) }); f.turned(bronze, [0, 0, 0], [[.15, -.42], [.185, -.39], [.2, -.24], [.18, -.21]], { round: 12, crease: 3 }); f.middle(() => { edge(f, gilt, [0, -.41, 0], .17, .02, { round: 11 }); edge(f, gilt, [0, -.225, 0], .19, .019, { round: 11 }) })
    f.on(legBone(0, side, 2)); f.at([.02, .02, 0], () => fist(f, w.rock(0x8a8372, 0xa39b86), .165, nail, worn, .8))
    for (const pair of [1, 2]) {
      const k = pair === 1 ? 1 : 1.06, seed = pair + side; brushed(f, worn, () => {
        f.on(legBone(pair, side, 0)); f.block(grey, [0, -.02, 0], [.28 * k, .24, .3 * k], { edge: .14, turn: [.1 * seed, 0, 0] }); f.block(pale, [.01, -.24, 0], [.24 * k, .2, .25 * k], { edge: .13, turn: [-.12, .04, 0] }); f.middle(() => f.block(grey, [0, -.43, 0], [.22 * k, .18, .23 * k], { edge: 0, turn: [.15, 0, .05] }))
        f.on(legBone(pair, side, 1)); f.block(pale, [0, -.03, 0], [.25 * k, .19, .26 * k], { edge: .16, turn: [.25, 0, 0] }); f.block(grey, [.01, -.22, 0], [.21 * k, .24, .22 * k], { edge: 0, turn: [-.08, .03, 0] }); f.block(pale, [0, -.42, 0], [.24 * k, .2, .25 * k], { edge: .13, turn: [.12, -.03, 0], taper: [.88, .88] })
        f.on(legBone(pair, side, 2)); f.block(grey, [.03, -.07, 0], [.38 * k, .16, .36 * k], { edge: .15, taper: [.8, .8] })
      }); f.on(legBone(pair, side, 1)); f.middle(() => { f.block(old, [0, -.32, 0], [.25, .045, .26], { edge: 0 }); f.tufts(moss, [0, .06, 0], .1, 5, .09, { droop: .8, wide: 1.2 }) }); f.on(legBone(pair, side, 2)); f.fine(() => { for (let q = 0; q < 3; q++) f.rock(q % 2 ? dark : grey, [.14 - q * .14, -.1, .18 - .02 * q], [.08, .06, .07], seed * 3 + q, { rough: .4, fine: 0 }) })
    }
  })
  // ---- the trebuchet
  f.on(FR); f.both(side => { f.rod(oak, [0, -.04, .3], .045, .04, AXLE + .08, { round: 7, turn: [0, 0, 0] }); f.at([0, 0, .3], () => { f.bent(oak, [[-.42, -.03, 0], [-.02, AXLE - .04, 0]], [.042, .034], { round: 6 }); f.bent(oak, [[.42, -.03, 0], [.02, AXLE - .04, 0]], [.042, .034], { round: 6 }) }); f.block(oak, [0, .02, .3], [.98, .07, .09], { edge: 0 }); f.middle(() => { f.block(oak, [0, AXLE * .46, .3], [.46, .05, .06], { edge: 0 }); f.rod(side ? rusty : old, [0, AXLE, .33], .07, .06, .05, { round: 8, turn: [0, 0, PI / 2] }) }) }); f.rod(old, [0, AXLE, -.38], .034, .034, .76, { round: 8, turn: [0, 0, PI / 2] })
  f.on(BM); f.bent(oak, [[SHORT + .06, 0, 0], [0, 0, 0], [-BEAM * .5, 0, 0], [-BEAM, 0, 0]], [.075, .078, .056, .036], { round: 8 }); f.middle(() => { for (const x of [.24, .1, -.14, -.34, -.62, -.95]) f.rod(x > -.2 ? old : rope, [x + .03, 0, 0], .087 + x * .034, .087 + x * .034, .06, { round: 8, turn: [0, PI / 2, 0], open: true }) }); f.fine(() => fang(f, old, [-BEAM, 0, 0], [-BEAM - .1, .03, 0], .02, { sides: 5 }))
  f.on(WG); f.both(() => f.bent(old, [[0, .0, .09], [0, -.2, .12]], .014, { round: 5 })); f.block(oak, [0, -.34, 0], [.34, .3, .36], { edge: .08, taper: [1.12, 1.08] }); f.middle(() => { for (const x of [-.12, .12]) f.block(old, [x, -.34, 0], [.04, .315, .4], { edge: 0 }) }); brushed(f, worn, () => { f.rock(grey, [.04, -.18, .05], [.13, .08, .12], 3, { rough: .35, fine: 0 }); f.rock(pale, [-.08, -.18, -.08], [.1, .07, .1], 9, { rough: .35, fine: 0 }) })
  f.on(SL); f.both(() => f.bent(rope, [[0, 0, 0], [-SLING * .6, 0, .05], [-SLING, 0, .15]], [.012, .012, .014], { round: 4 })); f.mark('base', [-SLING * .3, 0, 0])
  // The stone from the top of the arch.
  f.on(ST); brushed(f, worn, () => { f.block(pale, [0, 0, 0], [.27, .36, .28], { edge: .1, taper: [1.24, 1.04] }); f.block(grey, [0, .18, 0], [.36, .07, .31], { edge: .2 }) }); f.middle(() => { f.block(old, [.0, .0, 0], [.32, .06, .3], { edge: .2 }); f.tufts(moss, [0, .21, 0], .07, 7, .06, { droop: .7, wide: 1 }) }); f.mark('tip', [0, 0, 0]).mark('muzzle', [0, 0, 0])
  face(f, HEAD_, JAW_, 2.15, true)
} }

export const LORDS_A: Kin = { lord01a: troll, lord01b: bridge }
