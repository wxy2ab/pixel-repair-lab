// Faye, the Flame Assassin: a headscarf, a covered face, black hair that glows at its ends, two curved daggers and a scarf that
// never stops flying.
import { biped, type Body, type Build, CHEST, HAND, HEAD, HIPS, LEG, OFF, once, PROP, SHIN, track, turn } from '../moves'
import { cloth, ember, fur, gem, lamp, leather, polished, skin, type Smith, type Vec } from '../wear'
import type { Skin } from '../kin'
import { crest, type Dress, dressed } from './dress'
import { Loom, pin, sail, skirt, solids, strand, tongues } from './loom'
import { between, burst, cut, falls, flames, halo, hero, leafy, lean, orbit, rim, spin } from './regalia'

const B: Build = { carry: 'dual', gait: 'sneak', hip: .6, thigh: .29, shin: .27, ankle: .07, waist: .095, shoulder: [0, .275, .15], neck: [.015, .345, 0], arm: .205, fore: .215, feet: [.3, .3] }
const base = biped(B), S = solids(B)
/** Both blades out and twice around, close to the ground, with a hop in the middle. */
const dance = once(36, t => {
  const [k, angle, hop, down] = track(t, [[0, [0, 0, 0, 0]], [.16, [1, -.8, 0, .5], 'o'], [.45, [1, Math.PI * 2, .12, 0]], [.8, [1, Math.PI * 4 + .15, 0, .6], 'o'], [1, [0, Math.PI * 4, 0, 0]]]), pose = between(base.clips.guard!.at(0), base.clips.hit3!.at(.7), k)
  lean(pose, base, -.2 * down); for (let b = 0; b < pose.bones; b++) pose.p[b * 3 + 1] += hop; return spin(pose, angle)
})
const wind = (much: number) => (t: number): Vec => [-1.15 * much + .3 * Math.sin(t * Math.PI * 2), .12 * much, .55 * Math.sin(t * Math.PI * 2 + 1)]
const loom = new Loom({ ...base, clips: { ...base.clips, hit3: dance, cast: base.clips.hit3! } }, { idle: wind(1), guard: wind(1.2), channel: wind(1) })
const tails = [-1, 1].map(s => loom.net({ on: CHEST, across: 2, down: 7, stiff: [.03, .001], over: [...S.body, ...S.legs], off: .03, drag: 5.2, at: (u, v) => [-.1 - .16 * Math.min(1, v * 5) - .1 * v, .33 - .92 * v, s * (.045 + .1 * v) + u * (.034 + .026 * v)] }))
const tail = loom.net({ on: HEAD, across: 1, down: 5, stiff: [.14, .004], over: S.body, off: .06, drag: 3.2, at: (_, v) => [-.17 - .13 * Math.sin(Math.min(1, v * 2) * 1.57), .27 - .52 * v, 0] })
const panels = loom.net({ on: HIPS, across: 8, down: 4, ring: true, stiff: [.16, .02], over: S.legs, off: .014, drag: 2.8, at: skirt(.112, .19, .4, { top: .03, wide: 1.16 }) })
/** What burns behind her when she has grown: two trains of fire at the hips. */
const trains = [-1, 1].map(s => loom.net({ on: HIPS, across: 3, down: 5, stiff: [.04, .002], over: S.legs, off: .06, drag: 4.4, at: (u, v) => [-.1 - .13 * v, .05 - .6 * v, s * (.13 + .14 * v) + u * (.05 + .06 * v)] }))
const crown = loom.mover(1, true, orbit(HEAD, [-.02, .4, 0], 7, { tilt: .1, bob: .02 })), sparks = loom.mover(2, false, (pose: Body, first: number, t: number, clip) => { for (const k of [0, 1]) { const a = t * Math.PI * 2 * (k ? -1 : 1) + k * 2, [x, , z] = pose.spot(HIPS, [0, 0, 0]); pose.put(first + k, [x + Math.cos(a) * (.42 + k * .1), .42 + k * .4 + .1 * Math.sin(a * 2 + k), z + Math.sin(a) * (.42 + k * .1)], turn(a)); pose.s[first + k] = falls(clip) ? Math.max(.001, 1 - t * 2) : .85 + .15 * Math.sin(t * Math.PI * 6) + burst(t) * .3 } })
const rig = loom.rig()

const FLAMEBLADE: Dress = { main: 0xb8683c, low: 0x7a4029, edge: 0xdcaa50, light: 0xffc277, v: -1 }
export const flameblade = (worn?: Skin) => {
  const d = dressed(FLAMEBLADE, worn), own = d.v < 0, gold = polished(d.edge), orange = cloth(d.low, d.main), dim = cloth(d.low), coal = cloth(0x2f2a2b, 0x453e3e), hide = leather(0x35292a), strap = leather(0x5c3d2c), hem = cloth(d.edge), flesh = skin(0xe9b892), locks = fur(0x2c2324, 0x4a3a38), hot = ember(own ? 0xd9692c : d.main), glow = lamp(d.light), stone = gem(own ? 0xf08a3c : d.light), steel = polished(0x5b5558, 0xc9b9a8)
  /** A blade like a tongue of fire; the grown one burns along its edge. */
  const dagger = (f: Smith, l: number, w: number, thick: number, look = steel) => f.plate(look, [0, 0, 0], ([[.045, w * .55], [l * .3, w * .5], [l * .62, w * .95], [l * 1.03, w * 2.3], [l * .82, w * .2], [l * .62, -w * .62], [l * .4, -w * .85], [l * .2, -w * .7], [.045, -w * .5]] as const).map(([x, y]) => [x, y]), thick, { sharp: true, edge: .34 })
  return hero('flameblade' + d.v, B, rig, t => {
    t.trunk(coal, { chest: .11, waist: .081, hips: .102, low: hide }).limbs(flesh, coal, { r: .041, q: .064, hand: hide, fore: hide }).face(flesh, { eye: 0xb8662c, hair: 0x2c2324, stern: .1, lid: .66 }).shoes(hide, gold, { r: .056, tall: 1.0, cuff: 1.24, toe: strap })
    // The mask: only the eyes are to be seen.
    t.on(HEAD, f => { f.ball(coal, [.022, .1, 0], [.139, .088, .131], { round: 12, turn: [0, -.08, 0] }); f.ball(coal, [.075, .118, 0], [.088, .05, .06], { round: 9 }); f.fine(() => { f.bent(hem, [[.06, .152, .135], [.135, .135, .08], [.163, .148, 0], [.135, .135, -.08], [.06, .152, -.135]], .0055, { round: 4 }) }) })
    // A short jacket with a golden seam, crossed belts, a wide sash.
    t.on(CHEST, f => { f.turned(orange, [0, 0, 0], [[.094, .085], [.11, .13], [.128, .19], [.118, .25], [.072, .3]], { round: 14, wide: 1.28, crease: 1.6 }); rim(f, gold, [0, .088, 0], .096, .009, { round: 13, wide: 1.28 }); f.bent(hem, [[.1, .09, -.0], [.13, .17, -.012], [.122, .245, .018], [.085, .3, .04]], [.013, .015, .014, .012], { round: 5, flat: .5 }); f.both(() => f.bent(strap, [[.096, .06, .05], [.092, .0, .01], [.09, -.03, -.03]], .014, { round: 4, flat: .5 })); f.fine(() => { for (let k = 0; k < 3; k++) f.ball(gold, [.132 - k * .006, .2 - k * .045, -.012], [.008, .012, .012], { round: 6 }) }) })
    t.on(HIPS, f => { sail(f, orange, panels, { folds: 4, deep: .008, across: 32, down: 6, lining: dim, hem: u => { const k = Math.abs(((u * 4 + .5) % 1) - .5) * 2; return k > .52 ? .72 : .12 * k }, rim: hem, wide: .08 }); f.turned(coal, [0, .0, 0], [[.112, -.005], [.125, .01], [.123, .055], [.108, .075]], { round: 13, wide: 1.2 }); rim(f, gold, [0, .035, 0], .123, .009, { round: 13, wide: 1.2, tall: 1.6 }); cut(f, gold, [.125, .035, 0], leafy(.06, .035, .035), .02); f.ball(stone, [.145, .045, 0], [.01, .015, .015], { round: 7 }); f.middle(() => { for (let k = 0; k < 3; k++) f.at([-.02 + k * .042, -.03, .137 - k * .002], [.1, -1.35, 0], () => { f.pipe(strap, [0, 0, 0], .009, .007, .085, 5); f.ball(gold, [-.012, 0, 0], [.011, .011, .011], { round: 5 }) }) }) })
    t.pair(HAND, f => { f.turned(hide, [0, 0, 0], [[.037, -.19], [.043, -.1], [.049, .0], [.045, .012]], { round: 10 }); rim(f, gold, [0, .004, 0], .046, .009, { round: 9 }); f.middle(() => { f.at([.0, -.1, .038], [Math.PI / 2, 0, 0], () => cut(f, gold, [0, 0, 0], leafy(.12, .026, .05), .014, { behind: 0 })) }) }).pair(SHIN, f => f.middle(() => cut(f, gold, [.058, -.03, 0], leafy(.1, .035, .08), .016, { behind: 0 }))).pair(LEG, f => f.fine(() => { rim(f, strap, [0, -.12, 0], .07, .011, { round: 9, tall: 1.6 }) }))
    t.pair([3, 5], f => { f.at([0, .012, .006], [0, 0, .3], () => { f.ball(orange, [0, 0, 0], [.07, .062, .072], { round: 10, from: .45 }); rim(f, gold, [0, -.008, 0], .07, .009, { round: 10 }) }) })
    // Scarf: two rounds about the neck and two long ends in the wind.
    t.on(CHEST, f => { rim(f, orange, [.004, .335, 0], .083, .036, { round: 12, turn: [0, .14, 0], tall: 1.1 }); rim(f, orange, [.008, .31, 0], .098, .027, { round: 12, turn: [0, -.18, 0], tall: 1.1 }); tails.forEach((net, k) => { sail(f, orange, net, { folds: 0, deep: 0, across: 3, down: 10, lining: k ? dim : orange, hem: u => .06 * (1 - u * u), rim: own ? hot : glow, wide: .09 }); f.middle(() => sail(f, hem, net, { folds: 0, deep: 0, across: 3, down: 1, from: .84, to: .87, lift: .003 })) }) })
    // Headscarf, a gem on the brow, a high tail of black hair.
    t.on(HEAD, f => {
      f.ball(orange, [-.014, .19, 0], [.168, .178, .163], { round: 14, from: .5, turn: [0, .3, 0] }); f.at([-.008, .222, 0], [0, .24, 0], () => { rim(f, dim, [0, 0, 0], .166, .017, { round: 15, tall: 1.5 }); cut(f, gold, [.165, .012, 0], leafy(.12, .042, .05), .022, { turn: [0, .12, 0] }); f.both(() => cut(f, gold, [.156, .004, .05], leafy(.075, .024, .03), .014, { turn: [.35, .12, -.35] })); f.ball(stone, [.19, .018, 0], [.012, .018, .015], { round: 7 }) }); f.ball(dim, [-.165, .262, 0], [.04, .05, .055], { round: 8 }); for (const s of [-1, 1]) { f.plate(orange, [-.19, .25, .02 * s], [[0, -.022], [-.05, -.075], [-.09, -.13], [-.04, -.12], [-.015, -.07], [.01, .012]], .014, { edge: .3, turn: [s * 2.4, 0, 0] }); f.middle(() => { for (const [z, y] of [[.05, .366], [.112, .322]] as const) f.bent(dim, [[.128, .262, z * .72 * s], [.06, y - .012, z * s], [-.05, y - .008, z * 1.02 * s], [-.155, .278, z * .3 * s]], [.004, .0085, .0085, .006], { round: 4, flat: .6 }) }) }
      for (let k = -1; k <= 1; k++) strand(f, k ? locks : fur(0x2c2324, 0x3c3030), tail, 0, .058 - Math.abs(k) * .012, { flat: .85, aside: [k ? .03 : 0, 0, k * .075], to: 1 - Math.abs(k) * .1, parts: 8 }); strand(f, own ? hot : glow, tail, 0, .036, { from: .74, to: 1.04, flat: .85, parts: 4, belly: .2 }); pin(f, tail, 0, .1, () => rim(f, gold, [0, .02, 0], .05, .014, { round: 9, tall: 1.4 }), 0); f.both(() => { f.horn(locks, [[.128, .2, .098], [.15, .16, .132], [.135, .07, .155], [.11, -.02, .15]], .034, { round: 6, flat: .6 }); f.middle(() => f.horn(locks, [[.15, .216, .05], [.163, .204, .078], [.148, .18, .104]], .018, { round: 5, flat: .6 })) })
    })
    // Two daggers.
    for (const on of [PROP, OFF]) t.on(on, f => { const work = () => { f.mark('base', [.08, 0, 0]).mark('tip', [.5, .05, 0]); f.pipe(strap, [-.075, 0, 0], .014, .017, .105, 7); f.ball(gold, [-.09, 0, 0], [.02, .022, .022], { round: 7 }); f.fine(() => { for (let k = 0; k < 3; k++) f.at([-.055 + k * .03, 0, 0], [0, -Math.PI / 2, 0], () => rim(f, hide, [0, 0, 0], .016, .005, { round: 6 })) }); for (const s of [-1, 1]) f.horn(gold, [[.03, 0, 0], [.045, .05 * s, 0], [.085, .075 * s, 0]], .02, { round: 5 }); f.ball(stone, [.036, 0, 0], [.017, .02, .022], { round: 7 }); dagger(f, .36, .036, .016); f.fine(() => dagger(f, .3, .014, .02, own ? hot : glow)); t.rank(1, () => { dagger(f, .5, .05, .02); dagger(f, .42, .02, .025, own ? hot : glow) }); t.rank(3, () => { for (let k = 0; k < 4; k++) f.horn(k % 2 ? hot : glow, [[.16 + k * .085, -.03, 0], [.2 + k * .09, -.075, (k % 2 ? 1 : -1) * .012], [.27 + k * .09, -.1, 0]], .02, { round: 5, flat: .6 }) }) }; if (on === PROP) work(); else f.at([0, 0, 0], [Math.PI / 2, 0, 0], work) })
    if (!own) crest(t, d, { r: .172, y: .27, back: -.18, high: .27 })
    // Fire on the shoulders, fire behind the hips, a crown of fire.
    t.rank(1, () => t.perch(f => { f.at([-.005, .04, .03], [0, 0, .5], () => { f.ball(gold, [0, -.02, 0], [.082, .045, .085], { round: 10, from: .5 }); flames(f, hot, [0, .02, 0], .2, 6, .55); flames(f, glow, [.01, .02, .01], .1, 3, .5) }); f.fine(() => cut(f, gold, [.062, .02, .06], leafy(.08, .034, .03), .018, { turn: [.8, .35, 0] })) }))
    t.rank(2, () => t.on(HIPS, f => { trains.forEach((net, k) => { sail(f, hot, net, { folds: 2, deep: .016, across: 9, down: 6, hem: tongues(3, .24, false, .14) }); sail(f, glow, net, { folds: 0, deep: 0, across: 6, down: 3, to: .5, left: -.6, right: .6, lift: .012, hem: tongues(3, .5) }); f.ball(gold, [-.095, .05, (k ? 1 : -1) * .13], [.035, .04, .05], { round: 8 }) }) }))
    t.rank(3, () => {
      t.on(crown, f => { halo(f, gold, [0, 0, 0], .17, .013, { round: 18, tall: 1.5 }); f.around(7, .17, ([x, , z], a) => f.at([x, .02, z], [a, 0, 0], () => { f.horn(hot, [[0, -.02, 0], [.045, .08, 0], [.02, .17, .015], [.05, .27, .02]], .042, { round: 5, flat: .8 }); f.horn(glow, [[.008, .0, 0], [.045, .07, 0], [.025, .14, .01]], .024, { round: 5 }) })) })
      for (const k of [0, 1]) t.on(sparks + k, f => flames(f, hot, [0, 0, 0], .1, 3, .8))
    })
  })
}
