// Rosa, the Starlight Sorceress: a wide hat with a tip that nods, lilac hair, a robe full of stars, a staff and a small moon.
import { biped, type Build, CHEST, HAND_L, HAND_R, HEAD, HIPS, PROP, STRIKE, turn } from '../moves'
import { cloth, fur, gem, ghost, glass, lamp, polished, skin, type Smith, type Vec } from '../wear'
import type { Skin } from '../kin'
import { crest, type Dress, dressed, mantle } from './dress'
import { gown, fall, lock, Loom, pin, sail, skirt, solids, strand, weave } from './loom'
import { burst, cut, falls, halo, hero, moon, orbit, rim, robed, starry, tilted } from './regalia'

const B: Build = { carry: 'staff', hip: .59, thigh: .285, shin: .265, ankle: .07, waist: .095, shoulder: [0, .275, .15], neck: [.01, .345, 0], arm: .2, fore: .21, feet: [.2, .16] }
const base = robed(tilted(biped(B), .42)), S = solids(B), loom = new Loom(base)
const robe = loom.net({ on: HIPS, across: 12, down: 4, ring: true, stiff: [.14, .02], over: S.legs, off: .018, at: skirt(.118, .3, .59, { top: .03, wide: 1.1 }) })
const cape = loom.net({ on: CHEST, across: 6, down: 5, stiff: [.03, .003], way: [-1, 0, 0], over: [...S.body, ...S.legs, ...gown(.118, .3, .59, { top: .03, wide: 1.1 })], off: .05, at: mantle({ long: .8, hem: .32, top: .315, back: .135 }) })
const hair = loom.net({ on: HEAD, across: 3, down: 5, stiff: [.12, .006], over: [...S.body, ...S.head], off: .085, drag: 2.8, at: fall(.62, { wide: .1, hem: .13 }) })
const locksR = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.12, .008], over: S.body, off: .045, drag: 2.8, at: lock([.075, .12, .118], .46, [.05, 0, .035]) }), locksL = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.12, .008], over: S.body, off: .045, drag: 2.8, at: lock([.075, .12, -.118], .46, [.05, 0, -.035]) })
const cone = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.6, .16], drag: 3.4, at: (_, v) => [-.03 - .27 * v * v, .27 + .44 * v - .2 * v ** 3, 0] })
const sleeve = (hand: number) => loom.net({ on: hand, across: 6, down: 2, ring: true, stiff: [.16, .05], drag: 2.6, at: (u, v) => { const a = u * Math.PI * 2, r = .048 + .062 * v; return [Math.cos(a) * r - .02 * v, -.055 - .15 * v, Math.sin(a) * r] } })
const sleeveR = sleeve(HAND_R), sleeveL = sleeve(HAND_L)
/** Her moon hovers over the open hand, and grows when she casts. */
const orb = loom.mover(1, true, (pose, first, t, clip) => { const [x, y, z] = pose.spot(HAND_L, [0, -B.fore! - .01, 0]), k = clip === 'cast' || clip === 'channel' ? clip === 'cast' ? burst(t, STRIKE, .4, .5) : 1 : clip === 'hit' ? burst(t) * .5 : 0; pose.put(first, [x + .05, y + .12 + .015 * Math.sin(t * Math.PI * 2) + k * .1, z - .01], turn(-t * Math.PI * 2)); pose.s[first] = falls(clip) ? Math.max(.001, 1 - t * 2) : 1 + k * .5 })
const stones = loom.mover(1, false, orbit(HIPS, [0, .42, 0], 5, { upright: true, bob: .04 })), ringA = loom.mover(1, true, orbit(HEAD, [-.02, .44, 0], 6, { tilt: .16, bob: .012 })), ringB = loom.mover(1, true, (pose, first, t, clip) => { orbit(HEAD, [-.02, .47, 0], 6, { tilt: -.3, bob: .012 })(pose, first, 1 - t, clip); if (falls(clip)) pose.s[first] = Math.max(.001, 1 - t * 2.2) })
const rig = loom.rig()

const SORCERESS: Dress = { main: 0x626ca6, low: 0x414a80, edge: 0xd6b25c, light: 0xdcc6ff, v: -1 }
/** What crowns the staff: a star in a crescent, or the sign of a dress. */
const head = (f: Smith, v: number, gold: ReturnType<typeof polished>, glow: ReturnType<typeof lamp>, stone: ReturnType<typeof gem>, s: number) => {
  if (v === 1) { for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; f.gem(stone, [Math.cos(a) * .05 * s, .02, Math.sin(a) * .05 * s], .024 * s, (.17 + (k % 2) * .07) * s, { sides: 5, tip: .4, turn: [a, -.35, 0] }) } f.gem(glow, [0, .02, 0], .032 * s, .3 * s, { sides: 6, tip: .4 }) }
  else if (v === 3) { f.both(() => f.bent(gold, [[0, -.02, 0], [.0, .06 * s, .08 * s], [.0, .16 * s, .07 * s], [0, .22 * s, .015]], [.014, .014, .01, .005], { round: 6 })); f.ball(glow, [0, .1 * s, 0], [.05 * s, .05 * s, .05 * s], { round: 10 }); f.both(() => f.blade(stone, [0, .12 * s, .08 * s], [0, .24 * s, .16 * s], .03 * s)) }
  else if (v === 4) { for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; f.blade(stone, [Math.cos(a) * .02, .02, Math.sin(a) * .02], [Math.cos(a) * .12 * s, .14 * s, Math.sin(a) * .12 * s], .045 * s, .6) } f.ball(glow, [0, .1 * s, 0], [.04 * s, .05 * s, .04 * s], { round: 9 }) }
  else if (v === 5) { f.both(() => f.horn(gold, [[0, 0, .01], [0, .06 * s, .1 * s], [0, .18 * s, .12 * s], [0, .27 * s, .05 * s]], .026 * s, { round: 6 })); f.ball(stone, [0, .12 * s, 0], [.055 * s, .055 * s, .055 * s], { round: 10 }); f.ball(glow, [.035 * s, .12 * s, 0], [.024 * s, .036 * s, .014 * s], { round: 8 }) }
  else { cut(f, gold, [0, .13 * s, 0], moon(.13 * s, .75), .03, { turn: [Math.PI, 0, 0] }); for (const w of [0, 1]) cut(f, glow, [0, .15 * s, 0], starry(v === 0 ? 8 : 5, .085 * s, .45), .03, { turn: [w * Math.PI / 2, 0, 0] }) }
}
export const sorceress = (worn?: Skin) => {
  const d = dressed(SORCERESS, worn), own = d.v < 0, gold = polished(d.edge), hem = cloth(d.edge), blue = cloth(d.low, d.main), dim = cloth(d.low), locks = fur(0x9a88bd, 0xd2c4e8), glow = lamp(d.light), stone = gem(own ? 0xa58be0 : d.light), flesh = skin(0xf6d6c0), pearl = lamp(own ? 0xf4e6b8 : d.light), pale = cloth(0xe6e2ee), clear = glass(own ? 0xc9b8f0 : d.light)
  const night = (f: Smith, many: number, r: (k: number) => Vec, size = .02) => f.fine(() => { for (let k = 0; k < many; k++) cut(f, gold, r(k), starry(4, size * (1 + (k % 3) * .3), .32), .006, { behind: 0 }) })
  return hero('sorceress' + d.v, B, rig, t => {
    t.trunk(blue, { chest: .114, waist: .084, hips: .106, neck: flesh }).limbs(blue, dim, { hand: flesh, fore: pale, r: .042, q: .062, thighs: false }).face(flesh, { eye: 0x7a5fb0, hair: 0x7a6a9c, stern: -.02, mouth: 0xb06a78 }).shoes(dim, gold, { r: .056, tall: .6, toe: blue })
    // A bodice with a golden middle, a sash, a high collar.
    t.on(CHEST, f => { f.plate(hem, [.106, .12, 0], [[-.03, -.13], [.03, -.13], [.05, .12], [-.05, .12]], .02, { edge: .3, turn: [0, .02, 0] }); cut(f, gold, [.124, .2, 0], starry(4, .05, .36), .02); f.ball(stone, [.143, .2, 0], [.01, .014, .014], { round: 7 }); f.fine(() => { for (let k = 0; k < 3; k++) f.ball(gold, [.121, .14 - k * .045, 0], [.008, .011, .011], { round: 6 }) }) })
    t.on(HIPS, f => { const sewn = { folds: 7, deep: .014, down: 7, rim: hem, wide: .07 }; sail(f, blue, robe, { ...sewn, across: 30, lining: dim, left: .055, right: .945 }); sail(f, own ? cloth(0x8f96c8, 0xb9bcdc) : cloth(d.pale), robe, { ...sewn, across: 3, left: -.037, right: .037 }); for (const u of [-.055, .037]) sail(f, hem, robe, { ...sewn, across: 1, left: u, right: u + .018 }); f.turned(hem, [0, .012, 0], [[.112, 0], [.121, .008], [.121, .04], [.11, .05]], { round: 13, wide: 1.18 }); cut(f, gold, [.12, .035, 0], moon(.035, .7), .014); for (let k = 0; k < 10; k++) pin(f, robe, (k + .5) / 10, .5 + (k * 7 % 5) * .07, () => night(f, 1, () => [0, 0, 0], .028), .02) })
    for (const [hand, net] of [[HAND_R, sleeveR], [HAND_L, sleeveL]] as const) t.on(hand, f => sail(f, blue, net, { folds: 0, deep: 0, across: 12, down: 3, lining: pale, rim: hem, wide: .16 }))
    // Shoulders: soft puffs, then crescents with stars.
    t.pair([3, 5], f => { f.ball(blue, [0, -.02, .006], [.072, .07, .072], { round: 11 }); rim(f, gold, [0, -.075, 0], .058, .009, { round: 10 }) })
    t.rank(1, () => t.perch(f => { f.at([.01, .055, .085], [Math.PI / 2 - .25, .75, 0], () => { cut(f, gold, [0, 0, 0], moon(.155, .95), .03); cut(f, glow, [.012, .035, 0], starry(5, .07, .45), .026) }); f.ball(gold, [0, .03, .035], [.085, .035, .085], { round: 10, from: .5 }) }))
    // The short cape is always there, the long one full of stars belongs to an archmage.
    t.shawl(dim, gold, { r: .158, high: .35, low: .235, wide: 1.32 }).on(CHEST, f => { rim(f, hem, [.004, .345, 0], .066, .02, { round: 11, turn: [0, -.12, 0], tall: 1.4 }); cut(f, gold, [.1, .322, 0], starry(8, .045, .4, .6), .02, { turn: [0, .3, 0] }); f.ball(stone, [.118, .328, 0], [.01, .013, .013], { round: 7 }) })
    t.rank(2, () => t.on(CHEST, f => { sail(f, own ? cloth(0x2c2f5e, 0x565c9e) : cloth(d.low, d.main), cape, { folds: 6, deep: .024, across: 18, down: 8, lining: own ? cloth(0x9a86c8) : cloth(d.pale), rim: hem, wide: .06, sides: .09, hem: u => .12 * (1 - u * u) }); for (let k = 0; k < 9; k++) pin(f, cape, ((k * 5) % 9 - 4) / 5, .24 + (k * 4 % 9) * .072, () => cut(f, k % 3 ? gold : glow, [0, 0, 0], starry(k % 3 ? 4 : 5, .026 + (k % 3) * .012, .36), .008, { behind: 0 }), .024) }))
    // Hair: long behind, a lock on each side that ends in a golden ring.
    t.crop(locks, { from: .42 }).locks(locks, [[[.09, .32, .02], [.16, .262, .05], [.156, .185, .1]], [[.07, .32, .06], [.13, .26, .11], [.115, .15, .14]], [[.11, .32, 0], [.168, .275, .012], [.162, .222, .03]]], .032)
    t.on(HEAD, f => { for (let k = -2; k <= 2; k++) strand(f, locks, hair, k / 2, .05 - Math.abs(k) * .004, { to: 1 - Math.abs(k) * .06, flat: .6, aside: [(k & 1) * .02, 0, k * .012], parts: 8 }); for (const net of [locksR, locksL]) { strand(f, locks, net, 0, .034, { flat: .8, parts: 7, tip: .25 }); pin(f, net, 0, .72, () => rim(f, gold, [0, 0, 0], .024, .011, { round: 7, tall: 1.3 }), 0) } })
    // The hat.
    t.on(HEAD, f => {
      f.at([-.015, .262, 0], [0, .13, 0], () => { const many = f.far === 0 ? 22 : f.far === 1 ? 14 : 9, ring = (r: number, h: number, wave: number): Vec[] => Array.from({ length: many + 1 }, (_, k) => { const a = Math.PI - k / many * Math.PI * 2; return [Math.cos(a) * r, h + Math.sin(a * 3 + .6) * wave - Math.cos(a * 2) * wave * .8, Math.sin(a) * r] }); f.sheet(blue, [ring(.32, -.012, .02), ring(.24, .008, .01), ring(.158, .018, 0)], .012); f.bent(gold, ring(.322, -.018, .02), .0105, { round: 5 }); f.turned(hem, [0, .015, 0], [[.168, 0], [.172, .012], [.168, .05], [.16, .056]], { round: 15 }); cut(f, gold, [.172, .045, 0], starry(5, .055, .45), .022, { turn: [0, .16, 0] }); f.ball(stone, [.194, .048, 0], [.008, .012, .012], { round: 6 }) })
      const rows = f.far === 0 ? 7 : f.far === 1 ? 5 : 4, many = f.far === 0 ? 13 : f.far === 1 ? 8 : 6, net: Vec[][] = []
      for (let k = 0; k <= rows; k++) { const v = k / rows, [x, y] = cone.at(0, v), r = .166 * (1 - v) ** .86 + .012 + Math.sin(v * 9) * .01 * (1 - v); net.push(Array.from({ length: many + 1 }, (_, i) => { const a = Math.PI - i / many * Math.PI * 2; return [x + .012 + Math.cos(a) * r * (1 - v * .25), y + .01 + Math.cos(a) * r * .55 * v, Math.sin(a) * r] })) }
      weave(f, cone, () => { f.sheet(blue, net, .008); f.bent(hem, net.map(row => { const [x, y, z] = row[0]; return [x - .003, y, z] }), .0055, { round: 4 }) })
      pin(f, cone, 0, 1, () => { cut(f, gold, [0, -.02, 0], starry(5, .05, .45), .02, { turn: [.4, 0, 0] }) }, 0)
    })
    // Staff and moon.
    t.on(PROP, f => { f.mark('base', [.1, 0, 0]).mark('tip', [.72, 0, 0]).mark('glow', [.72, 0, 0]); const white = own ? cloth(0xe9e4f2) : cloth(d.pale); f.pipe(white, [-.62, 0, 0], .0125, .0145, 1.16, 8); f.pipe(gold, [-.66, 0, 0], .006, .02, .07, 7); for (const x of [-.36, -.12, .16, .4]) f.at([x, 0, 0], [0, -Math.PI / 2, 0], () => rim(f, gold, [0, 0, 0], .015, .011, { round: 8, tall: 1.5 })); f.at([.54, 0, 0], [0, -Math.PI / 2, 0], () => { f.turned(gold, [0, -.05, 0], [[.014, 0], [.032, .03], [.02, .06], [.034, .075], [.0, .085]], { round: 9 }); head(f, d.v, gold, glow, stone, 1) }) })
    t.rank(3, () => t.on(PROP, f => { f.at([.54, 0, 0], [0, -Math.PI / 2, 0], () => { halo(f, gold, [0, .15, 0], .19, .008, { round: 20, turn: [0, Math.PI / 2, 0] }); f.around(4, .19, (_, a) => cut(f, glow, [0, .15 + Math.sin(a) * .19, Math.cos(a) * .19], starry(4, .045, .34), .014), .5) }) }))
    t.on(orb, f => { f.ball(pearl, [0, 0, 0], [.048, .048, .048], { round: 12 }); halo(f, gold, [0, 0, 0], .074, .005, { round: 14, turn: [.3, .5, 0] }); t.rank(1, () => halo(f, glow, [0, 0, 0], .095, .004, { round: 16, turn: [1.2, -.6, 0] })) })
    if (!own) crest(t, d, { r: .175, y: .32, back: -.17, high: .27 })
    // Crystals circle around her, then rings and a great star over the hat.
    t.rank(2, () => t.on(stones, f => f.around(5, .46, ([x, , z], a, k) => f.at([x, (k % 2) * .16 - .06, z], [a, .15, .1], () => { f.gem(k % 2 ? clear : stone, [0, -.07, 0], .032, .17, { sides: 5, tip: .4, foot: .25 }); f.fine(() => rim(f, gold, [0, -.01, 0], .032, .006, { round: 7 })) }))))
    t.rank(3, () => { t.on(ringA, f => { halo(f, gold, [0, 0, 0], .36, .0095, { round: 28, tall: 1.6 }); f.around(6, .36, ([x, , z], a, k) => { if (k % 2) f.ball(glow, [x, 0, z], [.02, .02, .02], { round: 7 }); else cut(f, gold, [x, 0, z], starry(4, .05, .34), .016, { turn: [a, 0, 0] }) }) }); t.on(ringB, f => { halo(f, ghost(d.light), [0, 0, 0], .3, .0075, { round: 24 }); f.around(6, .3, ([x, , z], a, k) => { if (k % 2) cut(f, glow, [x, 0, z], starry(5, .035, .45), .014, { turn: [a, 0, 0] }) }) }) })
  })
}
