// Aileen, the Dawnstar Knight: silver and gold, a red cloak, a golden plait and a star wherever there is room for one.
import { biped, type Build, CHEST, HAND_L, HEAD, HIPS, LEG, OFF, once, PROP, SHIN, times, track, turn } from '../moves'
import { cloth, dark, dyed, fur, gem, lamp, leather, metal, polished, skin } from '../wear'
import { type Dress, dressed, edges, mantle, crest } from './dress'
import { fall, lock, Loom, pin, sail, skirt, solids, strand } from './loom'
import { between, cut, falls, halo as halo_, hero, orbit, pinion, rays, rim, spin, starry } from './regalia'
import type { Skin } from '../kin'

const B: Build = { carry: 'shield', gait: 'march', hip: .58, thigh: .28, shin: .26, ankle: .07, waist: .095, shoulder: [0, .285, .17], neck: [.01, .355, 0], arm: .205, fore: .215, feet: [.28, .24] }
const plainRig = biped(B), swordsman = biped({ ...B, carry: 'sword' }), S = solids(B)
/** Twice around with the blade held out. */
const whirl = once(34, t => {
  const k = track(t, [[0, [0]], [.18, [1], 'o'], [.78, [1]], [1, [0]]])[0], pose = between(plainRig.clips.guard!.at(0), swordsman.clips.hit2!.at(.66), k), [angle, hop] = track(t, [[0, [0, 0]], [.16, [-.7, -.05], 'o'], [.45, [Math.PI * 2, .07]], [.76, [Math.PI * 4, 0], 'o'], [1, [Math.PI * 4, 0]]])
  if (k > .3) pose.put(OFF, pose.spot(HAND_L, [0, -B.fore!, 0]), times(pose.turned(CHEST), turn(-1.2, .1)))
  for (let b = 0; b < pose.bones; b++) pose.p[b * 3 + 1] += hop
  return spin(pose, angle)
})
const loom = new Loom({ ...plainRig, clips: { ...plainRig.clips, hit3: whirl } })
/** The red cloak and the long mantle below it are sewn to the same knots, so they never cut through each other. */
const cape = loom.net({ on: CHEST, across: 6, down: 5, stiff: [.03, .003], way: [-1, 0, 0], over: [...S.body, ...S.legs, ...S.skirt], off: .036, at: mantle({ long: .84, hem: .34, back: .14 }) })
const coat = loom.net({ on: HIPS, across: 10, down: 3, ring: true, stiff: [.3, .09], over: S.legs, off: .012, at: skirt(.122, .207, .3) })
const hair = loom.net({ on: HEAD, across: 3, down: 5, stiff: [.16, .008], over: [...S.body, ...S.head], off: .075, drag: 2.8, at: fall(.5) })
const plait = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.12, .01], over: S.body, off: .06, drag: 2.8, at: lock([.02, .1, -.15], .4, [.085, 0, .02]) })
const plume = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.45, .06], drag: 3, at: (_, v) => [-.02 - .32 * v, .37 + .1 * Math.sin(v * 2.4) - .2 * v * v, 0] })
const halo = loom.mover(1, true, (pose, first, t, clip) => { pose.hang(first, HEAD, [-.25, .27, 0], turn(0, 0, t * Math.PI / 2)); if (falls(clip)) pose.s[first] = Math.max(.001, 1 - t * 2) }), shards = loom.mover(1, false, orbit(HIPS, [0, .38, 0], 6, { upright: true, bob: .035 }))
const rig = loom.rig()

const KNIGHT: Dress = { main: 0x9a302b, low: 0x6d1f22, edge: 0xd6a548, light: 0xffdf96, v: -1 }
export const knight = (worn?: Skin) => {
  const d = dressed(KNIGHT, worn), gold = polished(d.edge), steel = d.v < 0 ? metal(0xbcc4ce, 0xd6dce2) : metal(d.main, d.pale), plate = d.v < 0 ? polished(0xc4ccd6) : polished(d.pale), mail = d.v < 0 ? dark : metal(d.low), red = cloth(d.low, d.main), blue = d.v < 0 ? dyed(0xf4f4f4) : cloth(d.low, d.main), locks = fur(0xa67c42, 0xdcbd80), glow = lamp(d.light), stone = gem(d.v < 0 ? 0x5a8fc0 : d.light), flesh = skin(0xf3cbae), star = (r: number) => starry(4, r, .36)
  return hero('knight' + d.v, B, rig, t => {
    t.trunk(mail, { chest: .118, waist: .088, hips: .108 }).limbs(mail, steel, { hand: steel, fore: steel }).face(flesh, { eye: 0x4478a8, hair: 0x9a6a34, stern: .06 })
    // Breastplate with a high collar, belly plates, a belt.
    t.on(CHEST, f => {
      f.turned(steel, [0, 0, 0], [[.104, .02], [.12, .07], [.142, .15], [.146, .2], [.128, .262], [.082, .3]], { round: 16, wide: 1.24, crease: 1.3 }); f.turned(gold, [0, .012, 0], [[.1, 0], [.111, .008], [.112, .024], [.106, .034]], { round: 16, wide: 1.25 })
      rim(f, gold, [.004, .296, 0], .092, .013, { round: 13, turn: [0, -.12, 0] }); f.fine(() => { f.both(() => f.bent(gold, [[.118, .03, .04], [.142, .12, .05], [.143, .2, .062], [.112, .272, .07]], .0055, { round: 5 })) }); cut(f, gold, [.142, .175, 0], starry(8, .062, .4, .62), .024); f.ball(stone, [.164, .175, 0], [.012, .015, .015], { round: 8 })
    }).on(HIPS, f => { for (let k = 0; k < 2; k++) f.turned(k ? steel : gold, [0, .03 - k * .035, 0], [[.132 + k * .008, 0], [.12 + k * .006, .04]], { round: 16, wide: 1.24 }); f.block(gold, [.134, .035, 0], [.02, .045, .05], { edge: .3 }) })
    // Hip plates that swing with the skirt, and armoured legs.
    t.on(HIPS, f => { for (const u of [.17, .33, .67, .83]) pin(f, coat, u, .3, () => { cut(f, plate, [0, 0, 0], [[-.058, .07], [.058, .07], [.062, -.04], [0, -.105], [-.062, -.04]], .02, { behind: 0 }); f.middle(() => cut(f, gold, [.017, -.0, 0], star(.03), .01, { behind: 0 })) }, .02) })
    t.shoes(steel, gold, { r: .062, tall: .9, cuff: 1.22, toe: gold }).pair(SHIN, f => { f.ball(gold, [.052, .0, 0], [.036, .05, .048], { round: 7 }); cut(f, steel, [.068, -.02, 0], [[0, .07], [.036, .02], [.026, -.06], [0, -.1], [-.026, -.06], [-.036, .02]], .022) }).pair(LEG, f => f.turned(steel, [.006, -B.thigh! * .96, 0], [[.062, 0], [.078, .06], [.086, .15], [.07, .17]], { round: 11 }))
    // Shoulders, elbows and gauntlets.
    t.lames(plate, gold, { r: .09, many: 2 }).pair([4, 6], f => { f.ball(gold, [-.006, 0, 0], [.05, .048, .05], { round: 7 }); f.turned(plate, [0, 0, 0], [[.044, -.19], [.05, -.13], [.07, -.075], [.066, -.066]], { round: 11 }); rim(f, gold, [0, -.074, 0], .066, .011, { round: 10 }) })
    t.rank(1, () => {
      t.lames(plate, gold, { r: .116, many: 3, out: .02, step: .046 }).perch(f => { pinion(f, gold, [.03, .075, .055], 5, .2, { from: 1.75, to: .5, out: .55, wide: .03, short: .6, step: [-.02, -.004, .004] }); cut(f, gold, [.06, .06, .11], star(.05), .02, { turn: [.95, .5, 0] }) })
    })
    // The surcoat below the belt, in the colour of the realm.
    t.on(HIPS, f => { sail(f, blue, coat, { folds: 5, deep: .013, across: 26, down: 5, rim: cloth(d.edge), wide: .11 }) })
    // Scarf, cloak, and the long mantle a champion wears below it.
    t.on(CHEST, f => { rim(f, red, [.0, .338, 0], .082, .036, { round: 13, turn: [0, .16, 0], tall: 1.1 }); rim(f, red, [.006, .31, 0], .098, .028, { round: 13, turn: [0, -.2, 0], tall: 1.1 }); cut(f, gold, [.098, .298, -.062], starry(8, .05, .42, .6), .024, { turn: [-.55, .2, 0] }); f.ball(glow, [.12, .302, -.075], [.011, .011, .011], { round: 7 }); sail(f, red, cape, { folds: 5, deep: .022, lift: .018, to: .56, lining: cloth(d.low), across: 16, down: 6, rim: cloth(d.edge), wide: .035 }) })
    t.rank(2, () => t.on(CHEST, f => {
      sail(f, d.v < 0 ? dyed(0xb4bccc) : cloth(d.low), cape, { folds: 5, deep: .022, from: .48, hem: u => .1 * u * u, lining: cloth(d.low), across: 16, down: 5, rim: cloth(d.edge), wide: .06, sides: .1 })
      pin(f, cape, 0, .76, () => cut(f, gold, [0, 0, 0], starry(8, .1, .4, .6), .02, { behind: 0 }), .03)
    }))
    // Hair, helmet and plume.
    t.crop(locks, { from: .45, tip: .5 }).locks(locks, [[[.09, .33, .03], [.16, .27, .06], [.158, .2, .1]], [[.05, .33, .07], [.12, .27, .12], [.1, .13, .145], [.09, .06, .14]]], .03)
    t.on(HEAD, f => { for (let k = -3; k <= 3; k++) strand(f, locks, hair, k / 3, .044 - Math.abs(k) * .003, { to: 1 - Math.abs(k) * .07 - (k & 1) * .06, flat: .62, aside: [(k & 1) * .02, 0, k * .006], parts: 8 }); strand(f, locks, plait, 0, .03, { flat: .8, parts: 9, tip: .5 }); f.middle(() => { for (let k = 1; k < 7; k++) pin(f, plait, 0, k / 7.2, () => { const s = k & 1 ? 1 : -1; f.ball(locks, [-.004, 0, .007 * s], [.025, .036, .029], { round: 6, turn: [0, 0, .5 * s] }) }, 0) }); pin(f, plait, 0, .92, () => rim(f, gold, [-.01, 0, 0], .021, .011, { round: 7 }), 0) })
    t.on(HEAD, f => {
      f.ball(plate, [-.008, .196, 0], [.172, .18, .165], { round: 16, from: .56, turn: [0, .16, 0] }); rim(f, gold, [-.006, .226, 0], .168, .014, { round: 16, turn: [0, .16, 0], tall: 1.5 }); f.bent(gold, [[.16, .27, 0], [.1, .352, 0], [0, .384, 0], [-.1, .352, 0], [-.16, .27, 0]], .011, { round: 5 }); cut(f, gold, [.164, .268, 0], starry(4, .05, .34), .024, { turn: [0, .25, 0] }); f.ball(stone, [.187, .273, 0], [.009, .012, .012], { round: 7 })
      f.both(() => { f.ball(gold, [-.004, .222, .163], [.03, .03, .014], { round: 7 }); pinion(f, d.v < 0 ? cloth(0xe9e3d3) : cloth(d.pale), [.012, .235, .17], 4, .2, { from: 1.35, to: .25, wide: .026, short: .6 }); f.blade(gold, [.012, .22, .172], [-.1, .238, .196], .022, .5) })
      strand(f, red, plume, 0, .042, { flat: 1.35, parts: 8, tip: .3 }); f.ball(gold, [-.02, .384, 0], [.034, .02, .022], { round: 8 })
    })
    // Sword and shield.
    t.on(PROP, f => { f.mark('base', [.1, 0, 0]).mark('tip', [.72, 0, 0]); edges.hilt(f, gold, leather(0x4a2c26), stone, d.v); edges.blade(f, plate, gold, glow, d.v, .54, .05) })
    t.rank(1, () => t.on(PROP, f => edges.blade(f, plate, gold, glow, d.v, .68, .078, true)))
    t.on(OFF, f => {
      f.mark('guard', [.08, 0, 0]); const rim = (s: number): [number, number][] => [[-.17, .2], [-.09, .245], [0, .225], [.09, .245], [.17, .2], [.18, .02], [.1, -.2], [0, -.34], [-.1, -.2], [-.18, .02]].map(([z, y]) => [z * s, y * s])
      cut(f, gold, [.012, 0, 0], rim(1.1), .03, { behind: .5, heart: [0, .02] }); cut(f, blue, [.026, 0, 0], rim(.94), .05, { behind: 0, heart: [0, .02] }); cut(f, gold, [.062, .015, 0], starry(8, .13, .36, .62), .034, { behind: 0 }); f.ball(stone, [.092, .015, 0], [.016, .022, .022], { round: 9 }); f.fine(() => { for (const z of [-.13, .13]) f.ball(gold, [.032, .17, z], [.01, .01, .01], { round: 5 }) })
      t.rank(1, () => { for (const [z, y, a] of [[-.19, .22, .9], [.19, .22, -.9], [0, -.37, Math.PI], [0, .25, 0]] as const) cut(f, gold, [.026, y, z], [[0, .1], [.045, -.03], [0, -.05], [-.045, -.03]].map(([p, q]) => [p * Math.cos(a) - q * Math.sin(a) * 1, p * Math.sin(a) + q * Math.cos(a)] as [number, number]), .03) })
      t.rank(3, () => { f.ball(glow, [.096, .015, 0], [.016, .03, .03], { round: 9 }); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2; cut(f, glow, [.02, .0 + Math.sin(a) * .31, Math.cos(a) * .25], [[0, .04], [.012, 0], [0, -.03], [-.012, 0]].map(([p, q]) => [p * Math.sin(a) + q * Math.cos(a), -p * Math.cos(a) + q * Math.sin(a)] as [number, number]), .012) } })
    })
    if (d.v >= 0) crest(t, d)
    // A legend: tall wings on the helmet, a sun behind the head, stars that circle.
    t.rank(3, () => {
      t.on(HEAD, f => f.both(() => { pinion(f, gold, [.02, .24, .178], 6, .42, { from: 1.5, to: .15, wide: .032, short: .5, out: .16 }); pinion(f, d.v < 0 ? cloth(0xf4eedd) : cloth(d.pale), [.022, .24, .188], 5, .3, { from: 1.42, to: .3, wide: .03, short: .55, out: .18 }) }))
      t.on(halo, f => { halo_(f, glow, [0, 0, 0], .25, .0085, { round: 22, turn: [0, Math.PI / 2, 0] }); rays(f, k => k % 2 ? gold : glow, [0, 0, 0], 16, .27, k => k % 4 ? k % 2 ? .06 : .09 : .16, .018) })
      t.on(shards, f => { f.around(6, .5, ([x, , z], a, k) => cut(f, k % 2 ? gold : glow, [x, k % 2 ? .05 : -.03, z], star(k % 2 ? .05 : .06), .016, { turn: [a, 0, 0] })) })
      t.on(PROP, f => { f.fine(() => f.both(() => f.bent(glow, [[.12, .0, .02], [.4, 0, .018], [.66, 0, .01]], .005, { round: 4 }))); for (const s of [-1, 1]) f.plate(glow, [0, 0, 0], [[.1, .046 * s], [.6, .037 * s], [.79, 0], [.6, .031 * s], [.1, .036 * s]], .012) })
    })
  })
}
