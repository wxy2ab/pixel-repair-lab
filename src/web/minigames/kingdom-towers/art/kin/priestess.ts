// Serin, the Priestess of Light: white and gold, a veil, a book that turns its own pages, wings of light and at last the sun itself.
import { biped, type Build, CHEST, HAND_L, HAND_R, HEAD, HIPS, PROP, STRIKE, times, turn } from '../moves'
import { cloth, feather, fur, gem, ghost, lamp, paper, polished, skin, type Smith, type Vec } from '../wear'
import type { Skin } from '../kin'
import { crest, type Dress, dressed } from './dress'
import { lock, Loom, pin, sail, skirt, solids, strand } from './loom'
import { arc, burst, cut, falls, halo, hero, leafy, orbit, pinion, plumes, rays, rim, robed, starry, tilted, winged } from './regalia'

const B: Build = { carry: 'staff', hip: .59, thigh: .285, shin: .265, ankle: .07, waist: .095, shoulder: [0, .275, .15], neck: [.01, .345, 0], arm: .2, fore: .21, feet: [.18, .14] }
const base = robed(tilted(biped(B), .3)), S = solids(B), loom = new Loom(base)
const robe = loom.net({ on: HIPS, across: 12, down: 4, ring: true, stiff: [.14, .02], over: S.legs, off: .018, at: skirt(.116, .285, .595, { top: .03, wide: 1.1 }) })
const stole = loom.net({ on: CHEST, across: 2, down: 5, stiff: [.12, .02], way: [1, 0, 0], over: [...S.body, ...S.legs], off: .045, at: (u, v) => [.135 + .1 * v, .24 - .62 * v, u * (.055 + .02 * v)] })
const veil = loom.net({ on: HEAD, across: 6, down: 5, stiff: [.05, .004], over: [...S.body, ...S.head], off: .06, drag: 3, at: (u, v) => { const a = u * 1.75; return [-.0 - Math.cos(a) * (.18 + .05 * v), .27 - .66 * v, Math.sin(a) * (.176 + .07 * v)] } })
const lockR = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.14, .01], over: S.body, off: .045, drag: 2.8, at: lock([.08, .12, .115], .34, [.045, 0, .02]) }), lockL = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.14, .01], over: S.body, off: .045, drag: 2.8, at: lock([.08, .12, -.115], .34, [.045, 0, -.02]) })
const sleeve = (hand: number) => loom.net({ on: hand, across: 6, down: 2, ring: true, stiff: [.16, .05], drag: 2.6, at: (u, v) => { const a = u * Math.PI * 2, r = .047 + .068 * v; return [Math.cos(a) * r - .02 * v, -.05 - .16 * v, Math.sin(a) * r] } })
const sleeveR = sleeve(HAND_R), sleeveL = sleeve(HAND_L)
/** The book floats open over her palm; three pages go round by themselves, faster when she prays. */
const book = loom.mover(4, true, (pose, first, t, clip) => {
  const [x, y, z] = pose.spot(HAND_L, [0, -B.fore!, 0]), k = clip === 'cast' ? burst(t, STRIKE, .4, .5) : clip === 'channel' ? 1 : 0, q = times(turn(.35 + .06 * Math.sin(t * Math.PI * 2)), turn(0, .5 + k * .2)); pose.put(first, [x + .07, y + .1 + .016 * Math.sin(t * Math.PI * 2) + k * .14, z], q); const s = falls(clip) ? Math.max(.001, 1 - t * 2) : 1 + k * .35; pose.s[first] = s
  for (let i = 0; i < 3; i++) { const u = (t * (clip === 'idle' ? 1 : 2) + i / 3) % 1, a = Math.min(1, u * 1.6); pose.hang(first + 1 + i, first, [0, .012 * s, 0], turn(0, 0, 1.25 - (a * a * (3 - 2 * a)) * 2.5)); pose.s[first + 1 + i] = s }
})
const wings = loom.mover(4, true, winged([-.19, .24, .05], .24, { rest: .5 })), sun = loom.mover(1, true, (pose, first, t, clip) => { pose.hang(first, HEAD, [-.29, .3, 0], turn(0, 0, t * Math.PI * 2 / 12 * (clip === 'idle' ? 3 : 1))); if (falls(clip)) pose.s[first] = Math.max(.001, 1 - t * 2) }), tablets = loom.mover(1, false, orbit(HIPS, [0, .36, 0], 6, { upright: true, bob: .04 }))
const rig = loom.rig()

const PRIESTESS: Dress = { main: 0xe9e2d2, low: 0xb9ad98, edge: 0xdcb254, light: 0xfff0bd, v: -1 }
/** The sun on the sceptre, or the sign of a dress. */
const sign = (f: Smith, v: number, gold: ReturnType<typeof polished>, glow: ReturnType<typeof lamp>, stone: ReturnType<typeof gem>) => {
  if (v === 1) { f.both(() => f.bent(gold, [[0, 0, 0], [0, .08, .09], [0, .2, .1], [0, .26, .15]], [.014, .013, .01, .005], { round: 6 })); f.fine(() => { for (let k = -2; k <= 2; k++) f.rod(glow, [0, .03 + Math.abs(k) * .012, k * .03], .003, .003, .17, { round: 4 }) }); f.bent(gold, [[0, .205, -.1], [0, .215, 0], [0, .205, .1]], .009, { round: 5 }) }
  else if (v === 3) { f.bent(gold, [[0, 0, 0], [0, .1, .02], [0, .2, -.01]], [.014, .011, .006], { round: 6 }); f.both(() => { cut(f, stone, [0, .13, .055], leafy(.15, .045, .03), .02, { turn: [.2, 0, .8] }) }); f.ball(glow, [0, .22, 0], [.034, .045, .034], { round: 9 }) }
  else if (v === 4) { for (const [r, h, n] of [[.13, .05, 8], [.085, .11, 6]] as const) for (let k = 0; k < n; k++) { const a = (k + (n & 2) / 4) / n * Math.PI * 2; f.blade(stone, [Math.cos(a) * .02, .03, Math.sin(a) * .02], [Math.cos(a) * r, .04 + h, Math.sin(a) * r], .036, .6) } f.ball(glow, [0, .1, 0], [.035, .04, .035], { round: 9 }) }
  else { const r = v === 5 ? .1 : .078; f.at([0, .12, 0], () => { f.turned(v === 5 ? stone : glow, [-.014, 0, 0], [[0, 0], [r * .8, .002], [r, .014], [r * .8, .026], [0, .03]], { round: 14, turn: [0, -Math.PI / 2, 0] }); halo(f, gold, [0, 0, 0], r * 1.06, .012, { round: 16, turn: [0, Math.PI / 2, 0] }); if (v === 2) f.both(() => pinion(f, glow, [0, .0, r], 5, .22, { from: 1.2, to: -.3, wide: .024, short: .5, out: .9 })); else rays(f, () => gold, [0, 0, 0], 10, r * 1.05, k => k % 2 ? .05 : .085, .02) }) }
}
export const priestess = (worn?: Skin) => {
  const d = dressed(PRIESTESS, worn), own = d.v < 0, gold = polished(d.edge), hem = cloth(d.edge), white = own ? cloth(d.low, 0xf1ebdf) : cloth(d.low, d.main), dim = own ? cloth(0xcfc4b0) : cloth(d.low), veiled = own ? cloth(0xe4dccb, 0xf6f1e6) : cloth(d.pale), locks = fur(0x5e4432, 0x9a7450), glow = lamp(d.light), stone = gem(own ? 0xe8b85c : d.light), flesh = skin(0xf6d5bb), cover = own ? cloth(0x8c3a34) : cloth(d.low), page = paper(0xf2ead4), quill = own ? feather(0xd8b868, 0xf6f0e0) : feather(d.edge, d.pale), light = ghost(own ? 0xffe9b0 : d.light, 0xffffff)
  return hero('priestess' + d.v, B, rig, t => {
    t.trunk(white, { chest: .112, waist: .083, hips: .105, neck: flesh }).limbs(white, dim, { hand: flesh, fore: dim, r: .042, q: .062, thighs: false }).face(flesh, { eye: 0x6a7a4a, hair: 0x5e4432, stern: -.06, mouth: 0xb56a60 }).shoes(dim, gold, { r: .054, tall: .5, toe: white })
    // The robe, a golden stole over it, a sash.
    t.on(HIPS, f => { sail(f, white, robe, { folds: 7, deep: .015, across: 34, down: 7, lining: dim, rim: hem, wide: .075 }); f.turned(hem, [0, .012, 0], [[.11, 0], [.12, .008], [.12, .042], [.108, .052]], { round: 13, wide: 1.18 }); cut(f, gold, [.118, .035, 0], starry(8, .042, .5, .7), .016) })
    t.on(CHEST, f => {
      for (const s of [-1, 1]) sail(f, hem, stole, { folds: 0, deep: 0, across: 1, down: 6, left: s < 0 ? -1 : .18, right: s < 0 ? -.18 : 1, rim: own ? cloth(0xb98a3a) : cloth(d.pale), wide: .1 })
      f.middle(() => { for (const s of [-.6, .6]) pin(f, stole, s, .8, () => { f.block(own ? cloth(0xf6f1e6) : glow, [0, 0, 0], [.008, .06, .013], { edge: .1 }); f.block(own ? cloth(0xf6f1e6) : glow, [0, .008, 0], [.008, .013, .038], { edge: .1 }) }, .012) })
      f.both(() => f.bent(hem, [[.135, .24, .052], [.1, .31, .085], [0, .345, .1], [-.075, .325, .06]], [.03, .032, .032, .03], { round: 5, flat: .3 })); rim(f, gold, [.004, .337, 0], .062, .014, { round: 11, turn: [0, -.12, 0], tall: 1.6 }); cut(f, gold, [.142, .235, 0], starry(8, .052, .45, .65), .022); f.ball(stone, [.162, .235, 0], [.01, .015, .015], { round: 7 })
    })
    for (const [hand, net] of [[HAND_R, sleeveR], [HAND_L, sleeveL]] as const) t.on(hand, f => { sail(f, white, net, { folds: 0, deep: 0, across: 12, down: 3, lining: hem, rim: hem, wide: .18 }); f.fine(() => rim(f, gold, [0, -.185, 0], .033, .008, { round: 8 })) })
    // Soft shoulders, later wings of white and gold on them.
    t.pair([3, 5], f => { f.ball(white, [0, -.018, .006], [.07, .068, .07], { round: 9 }); rim(f, gold, [0, -.07, 0], .057, .01, { round: 10 }) })
    t.rank(1, () => t.perch(f => { pinion(f, quill, [.055, .055, .04], 6, .3, { from: 1.15, to: -.35, out: .75, wide: .034, short: .62, step: [-.02, -.006, .003] }); f.middle(() => pinion(f, gold, [.06, .07, .045], 4, .17, { from: 1.0, to: -.2, out: .8, wide: .026, short: .7, step: [-.028, -.006, .003] })); cut(f, gold, [.05, .07, .06], starry(8, .05, .45, .65), .024, { turn: [.9, .7, 0] }); f.ball(stone, [.065, .088, .078], [.012, .012, .012], { round: 6 }) }))
    // Hair, veil and a band; the sun stands behind her head from the beginning.
    t.crop(locks, { from: .42 }).locks(locks, [[[.09, .325, .02], [.162, .27, .045], [.158, .2, .085]], [[.07, .325, .06], [.135, .26, .11], [.122, .15, .135]], [[.12, .315, 0], [.17, .285, .008], [.166, .235, .022]]], .034)
    t.on(HEAD, f => {
      for (const net of [lockR, lockL]) strand(f, locks, net, 0, .032, { flat: .8, parts: 7, tip: .3 }); f.ball(veiled, [-.018, .192, 0], [.18, .186, .174], { round: 15, from: .52, turn: [0, .5, 0] }); sail(f, veiled, veil, { folds: 5, deep: .012, across: 18, down: 8, lining: dim, rim: hem, wide: .06 })
      f.at([-.01, .262, 0], [0, .2, 0], () => { rim(f, gold, [0, 0, 0], .168, .0145, { round: 16, tall: 1.5 }); cut(f, gold, [.17, .02, 0], starry(8, .055, .42, .6), .022); f.ball(stone, [.19, .02, 0], [.01, .014, .014], { round: 7 }); f.fine(() => f.both(() => { for (let k = 0; k < 4; k++) f.ball(gold, [.06 - k * .008, -.018 - k * .022, .166], [.007, .01, .007], { round: 5 }); f.ball(stone, [.03, -.115, .168], [.01, .014, .01], { round: 6 }) })) })
      arc(f, gold, [-.215, .27, 0], .205, .013, -.04, .54); rays(f, () => gold, [-.215, .27, 0], 9, .205, k => k % 2 ? .07 : .12, .024, { from: -.01, to: .51 })
    })
    // Sceptre and book.
    t.on(PROP, f => { f.mark('base', [.1, 0, 0]).mark('tip', [.72, 0, 0]).mark('glow', [.68, 0, 0]); f.pipe(gold, [-.6, 0, 0], .0125, .014, 1.12, 8); for (const x of [-.4, -.1, .15, .4]) f.at([x, 0, 0], [0, -Math.PI / 2, 0], () => rim(f, own ? cloth(0xf6f1e6) : cloth(d.pale), [0, 0, 0], .015, .011, { round: 8, tall: 1.8 })); f.gem(stone, [-.62, 0, 0], .018, .07, { sides: 6, turn: [0, Math.PI / 2, 0] }); f.at([.52, 0, 0], [0, -Math.PI / 2, 0], () => { f.turned(gold, [0, -.05, 0], [[.013, 0], [.034, .025], [.018, .05], [.028, .068], [0, .075]], { round: 9 }); sign(f, d.v, gold, glow, stone) }) })
    t.rank(1, () => t.on(PROP, f => f.at([.52, 0, 0], [0, -Math.PI / 2, 0], () => { f.both(() => f.bent(gold, [[0, -.03, .01], [0, .02, .12], [0, .14, .165], [0, .26, .1]], [.012, .015, .012, .004], { round: 6 })); f.both(() => f.ball(stone, [0, .275, .095], [.016, .02, .016], { round: 6 })) })))
    t.on(book, f => { f.both(() => { f.block(cover, [0, 0, .068], [.17, .012, .13], { edge: .1, turn: [0, 0, -.2] }); f.block(page, [0, .02, .062], [.152, .024, .112], { edge: .08, turn: [0, 0, -.2] }); f.fine(() => { for (const x of [-.075, .075]) f.block(gold, [x, .003, .122], [.026, .016, .026], { edge: .15, turn: [0, 0, -.2] }) }) }); f.pipe(gold, [-.087, -.012, 0], .012, .012, .174, 6) })
    for (let k = 1; k < 4; k++) t.on(book + k, f => f.middle(() => f.plate(page, [0, .06, 0], [[-.074, -.05], [.074, -.05], [.074, .052], [-.074, .052]], .0025, { edge: 0 })))
    if (!own) crest(t, d, { r: .175, y: .29, back: -.2, high: .27, size: .9 })
    // Wings of light, then tablets with stars and a sun that turns behind her.
    t.rank(2, () => { for (const side of [0, 1]) {
      const s = side ? -1 : 1, face: Vec = [1, 0, 0]
      t.on(wings + side * 2, f => { f.bent(gold, [[0, 0, 0], [.015, .03, .11 * s], [0, 0, .24 * s]], [.018, .016, .013], { round: 6 }); plumes(f, quill, 5, k => [-.012, .01, s * (.02 + k * .21)], k => [-.03, -.3 - k * .1, s * (.03 + k * .25)], .046, .7, face, .7); f.middle(() => plumes(f, light, 5, k => [-.002, .02, s * (.02 + k * .2)], k => [-.008, -.16 - k * .05, s * (.03 + k * .22)], .038, .65, face, .7)) })
      t.on(wings + side * 2 + 1, f => { f.bent(gold, [[0, 0, 0], [.01, .015, .08 * s], [-.005, -.01, .16 * s]], [.013, .012, .005], { round: 6 }); plumes(f, quill, 7, k => [-.012 + k * .002, .005, s * (.0 + k * .15)], k => [-.03, -.42 + k * .36, s * (.03 + k * .4)], .044, .7, face, .7); f.middle(() => plumes(f, light, 6, k => [-.002 + k * .002, .015, s * (.0 + k * .14)], k => [-.008, -.22 + k * .2, s * (.02 + k * .22)], .036, .65, face, .7)) })
    } })
    t.rank(3, () => {
      t.on(sun, f => { halo(f, glow, [-.012, 0, 0], .25, .009, { round: 18, turn: [0, Math.PI / 2, 0] }); rays(f, k => k % 2 ? glow : gold, [-.012, 0, 0], 16, .27, k => k % 2 ? .1 : k % 4 ? .16 : .24, .03) })
      t.on(HEAD, f => f.at([-.01, .262, 0], [0, .2, 0], () => { for (let k = -3; k <= 3; k++) { const a = k * .36, l = .2 - Math.abs(k) * .028; f.blade(k % 2 ? glow : gold, [Math.cos(a) * .168, .012, Math.sin(a) * .168], [Math.cos(a) * .2, .012 + l, Math.sin(a) * .21], .026, .35) } }))
      t.on(tablets, f => f.around(6, .5, ([x, , z], a, k) => f.at([x, k % 2 ? .12 : -.05, z], [a, .12, 0], () => { f.block(own ? cloth(0xf2ecdf) : cloth(d.pale), [0, 0, 0], [.012, .15, .095], { edge: 0 }); f.fine(() => { for (const s of [-1, 1]) { f.block(gold, [0, .072 * s, 0], [.018, .01, .1], { edge: 0 }); f.block(gold, [0, 0, .047 * s], [.018, .15, .009], { edge: 0 }) } }); cut(f, glow, [.006, 0, 0], starry(5, .034, .45), .014) })))
    })
  })
}
