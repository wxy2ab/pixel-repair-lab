// The first of those who do something of their own: a keg that walks, a pack that laughs, a boulder with a temper, a bull that magic
// drives mad, a frog with a trident and somebody who carries the fog. What he does is what one sees of him first, from far away.
import { type Creature } from '../creatures'
import { figure, ORC } from '../figure'
import type { Kin } from '../kin'
import { type Build, clamp, loop, once, type Rig, STRIKE, times, track, turn, wave } from '../moves'
import { beast } from '../pelt'
import * as w from '../wear'
import { ARM, brute, cap, CHEST, comb, cowl, darkFace, FOOT, fringe, gilt, gown, grade, HAND, HEAD, HIPS, ink, JAW, LEG, PACK, pennon, PI, PROP, rope, SHIN, sized, some, TAIL } from './peopleParts'
import { AHEAD, scutes } from './tack'
import { bead, change, cusp, hocks, hung, kneed, moved, plated, posture, ring, rolling, snout, thin } from './tricksKit'

const team = w.dyed(0xffffff), iron = w.iron(0x6c7178), rusty = w.iron(0x83604a), black = w.iron(0x44474e), amber = w.lamp(0xe8b43c), coal = w.ember(0xb0482a), straps = w.leather(0x54402f), marrow = w.bone(0xd8ccaa)

// ---- the keg on two legs --------------------------------------------------------------------------------------------------------
const IMP: Partial<Build> = { hip: .34, wide: .08, thigh: .17, shin: .15, ankle: .055, waist: .08, shoulder: [0, .2, .14], neck: [.045, .225, 0], arm: .19, fore: .22, hunch: .42 }
const powderimp = sized(figure('powderimp', { carry: 'tool', gait: 'scuttle', ...IMP }, t => {
  const { f } = t, s = w.skin(0x7e6350, 0x6b5344), soot = w.skin(0x3e332e), stave = w.wood(0x8e6a42, 0xa07a4c), apron = w.leather(0x6e5440)
  thin(t, { arm: s, hand: soot, leg: s, foot: soot, r: .046, q: .06, toes: true, big: 1.15, round: 5 }); snout(t, s, { eye: amber, dark: ink, ears: .8, nose: .5, up: .3 })
  t.on(HEAD, () => f.both(() => cusp(f, w.bone(0x4c403a), [[.03, .27, .1], [.03, .38, .16], [.1, .48, .15]], .04)))
  t.on(HIPS, () => { f.ball(w.leather(0x5c4636), [0, .01, 0], [.112, .09, .128], { round: 7 }); f.plate(apron, [.118, -.05, 0], [[-.085, .09], [.085, .09], [.07, -.12], [-.06, -.1]], .02, { turn: [PI / 2, 0, 0], edge: 0 }) }).on(CHEST, () => {
    f.turned(s, [0, 0, 0], [[.08, -.08], [.106, .06], [.09, .18], [.05, .24]], { round: 8, wide: 1.25, crease: 3 }); f.ball(apron, [.03, .03, 0], [.1, .1, .115], { round: 7 }); ring(f, team, [.012, .2, 0], .078, .1, { thick: .045 })
    // The straps cut in: whatever he carries is heavier than he is.
    f.fine(() => f.both(() => f.bent(straps, [[-.11, .19, .075], [.0, .262, .08], [.112, .1, .076], [.05, -.04, .1]], .022, { round: 4, flat: .5 }))) })
  t.on(PACK, () => f.at([-.27, .2, 0], [0, .3, 0], () => {
    f.turned(stave, [0, -.4, 0], [[0, 0], [.2, 0], [.252, .33], [.2, .66], [.175, .66], [.17, .625], [0, .625]], { round: 13 }); f.keep(() => { ring(f, black, [0, -.335, 0], .218, .06, { round: 13 }); ring(f, black, [0, .2, 0], .218, .06, { round: 13 }) }); f.turned(team, [0, -.07, 0], [[.243, -.1], [.262, 0], [.243, .1]], { round: 13, crease: 3 })
    // A sign even an orc can read, on both sides that others see.
    for (const a of [PI, 0]) f.at([0, -.068, 0], [a, 0, 0], () => { f.plate(w.bone(0xe0d2ac), [.264, 0, 0], [[-.09, 0], [0, -.1], [.09, 0], [0, .1]], .014, { turn: [PI / 2, 0, 0], edge: 0 }); f.fine(() => f.plate(ink, [.27, -.006, 0], [[-.034, -.04], [.034, -.04], [.012, .064], [-.026, .02]], .012, { turn: [PI / 2, 0, 0], edge: 0 })) })
    // A bung, and a fuse that burns already.
    f.rod(w.ebony, [0, .22, 0], .05, .042, .07, { round: 6 }); f.fine(() => f.bent(rope, [[0, .27, 0], [.02, .38, .02], [.12, .43, .05], [.22, .44, .02]], [.022, .019, .018, .016], { round: 5 })); if (f.far) f.keep(() => f.rod(rope, [0, .25, 0], .022, .02, .27, { round: 4, turn: [0, -.75, 0] })); f.keep(() => bead(f, coal, [.225, .45, .02], .036)); f.mark('spark', [.23, .47, .02]).mark('glow', [.23, .47, .02])
  }))
  // The match he means to use.
  t.on(PROP, () => { f.mark('base', [.12, 0, 0]).mark('tip', [.36, 0, 0]); f.pipe(w.oak, [-.1, 0, 0], .018, .015, .34, 5); f.fine(() => f.bent(rope, [[.1, 0, .02], [.17, .022, -.02], [.24, -.022, -.01], [.31, 0, .02]], .013, { round: 4 })); f.keep(() => bead(f, coal, [.28, 0, 0], [.05, .034, .034])); f.mark('flame', [.32, 0, 0]) })
  some(t, [0], () => t.on(HEAD, () => { ring(f, straps, [0, .235, 0], .168, .045, { round: 10 }); f.fine(() => f.both(() => f.rod(w.brass, [.14, .255, .056], .048, .044, .04, { round: 7, turn: [0, -PI / 2 + .4, 0] }))) }))
  some(t, [1], () => t.hat(team, 'bandana')); some(t, [2], () => f.middle(() => comb(t, w.fur(0x3a2c26), { high: .13, many: f.far ? 3 : 4 }))); some(t, [3], () => t.on(HEAD, () => cap(f, w.leather(0x5c4332), { round: 9 })))
  some(t, [4], () => t.on(HEAD, () => { f.turned(iron, [0, .165, 0], [[.19, 0], [.198, .1], [.17, .17], [0, .19]], { round: 9 }) }))
  // Some brought rockets along.
  some(t, [1, 3], () => t.on(PACK, () => f.middle(() => f.at([-.2, .16, 0], [0, .3, 0], () => { for (const z of [.27, .34]) { f.rod(z > .3 ? team : w.paper(0xc8b48c), [.03, -.2, z], .036, .036, .3, { round: 4 }); f.rod(rusty, [.03, .1, z], .046, .004, .1, { round: 4 }) } }))))
  grade(t, 1, () => t.on(ARM[0], () => { f.ball(iron, [0, .02, .02], [.115, .1, .115], { round: 7, from: .42, turn: [0, 0, .3] }) }))
  grade(t, 2, () => t.on(HIPS, () => { ring(f, straps, [0, .05, 0], .118, .06, { wide: 1.2 }); for (const z of [.1, -.11]) { f.ball(black, [.1, -.06, z], [.062, .062, .062], { round: 6 }); f.pipe(rope, [.11, -.0, z], .01, .01, .05, 4) } }))
  grade(t, 3, () => { t.on(PACK, () => f.at([-.27, .2, 0], [0, .3, 0], () => { ring(f, gilt, [0, -.19, 0], .242, .045, { round: 13 }); ring(f, gilt, [0, .05, 0], .242, .045, { round: 13 }); f.keep(() => f.around(f.far ? 4 : 6, .2, ([x, , z]) => f.gem(gilt, [x, .26, z], .03, .12, { sides: 4, tip: .8, foot: 0 }))) })) })
}), .74, 'load')

// ---- the pack that laughs ---------------------------------------------------------------------------------------------------------
/** All shoulder and neck, with a back that falls away behind. */
const HYENA: Creature = { high: .36, long: .42, neck: { at: [.1, .13, 0], parts: 1, long: .17, up: .5 }, tail: { at: [-.17, .02, 0], parts: 2, long: .11, up: -.75 }, front: { at: [.03, .05, .085], foot: [.46, .1], a: .205, b: .195, c: .05 }, hind: { at: [-.03, -.02, .075], foot: [-.05, .095], a: .16, b: .155, c: .1 }, gait: 'trot', blows: ['bite', 'claw', 'pounce'], cast: 'howl' }
const hyena = beast('hyena', HYENA, t => {
  const { f, b } = t, c = w.fur(0xa88c64, 0x927450), pale = w.fur(0xc8b48c), d = w.fur(0x43352c), spot = w.fur(0x54402f), plate = w.iron(0x5c6067)
  t.trunk(c, [.092, .078], [.096, .078], [.162, .108], { hump: .062, rump: .16, brisket: .17 }).neck(c, .125, .092, { sink: .1 }).skull('hyena', c, .98, { ears: d, eye: amber, mark: d, nose: ink })
  hocks(t, 'front', c, [.056, .036, .027], 'paw', { foot: d }); hocks(t, 'hind', c, [.064, .034, .025], 'paw', { foot: d }); t.tail(d, .026, .05, (g, l) => f.keep(() => g.tufts(d, [-l * .3, 0, 0], .034, 5, .13, { turn: [0, PI / 2, 0], droop: .86, wide: 1.2 })))
  // Ears like two spoons, a dark mask, and more teeth than a mouth needs.
  t.on(b.HEAD, () => { f.loft(d, [0, -.004, 0], [[.12, .004, .058, .056], [.2, -.004, .05, .046], [.285, -.012, .034, .034]], { round: 8 }); f.both(() => { f.ball(d, [-.03, .125, .075], [.02, .064, .048], { round: 7, turn: [.3, .2, .35] }); f.middle(() => bead(f, w.skin(0x9a7a68), [-.014, .122, .078], [.012, .044, .03], [.3, .2, .35])) }) })
  t.on(b.JAW, () => f.fine(() => { for (let k = 0; k < 5; k++) for (const z of [.032, -.032]) f.gem(w.ivory, [.08 + k * .035, -.045, z * (1 - k * .06)], .011, .044, { sides: 3, tip: .9, foot: 0 }) }))
  // A stiff crest from the brow down to the middle of the back.
  t.on(b.NECK[0], () => f.keep(() => { for (let k = 0; k < 3; k++) f.blade(d, [.15 - k * .065, .075 + k * .02, 0], [.05 - k * .08, .23 + k * .012, (k % 2 - .5) * .04], .05, .45) })).on(b.CHEST, () => f.keep(() => { for (let k = 0; k < 4; k++) f.blade(d, [.06 - k * .08, .215 - k * .016, 0], [-.05 - k * .09, .335 - k * .03, (k % 2 - .5) * .05], .05, .45) }))
  t.on(b.CHEST, () => { f.ball(pale, [.07, -.035, 0], [.12, .1, .09], { round: 7 }); f.middle(() => f.both(() => { for (const [x, y, r] of [[.06, .12, .03], [-.03, .15, .036], [-.05, .04, .034], [.03, .02, .026], [-.13, .1, .034]] as const) bead(f, spot, [x, y, .094 - Math.max(0, y - .08) * .45 - (x < -.1 ? .012 : 0)], [r, r * .9, .02], [0, 0, y > .08 ? .5 : 0]) })) })
  t.on(0, () => f.middle(() => f.both(() => { for (const [x, y, r] of [[.12, .05, .03], [.05, .0, .032], [-.05, .045, .03], [-.09, -.02, .026], [.17, -.02, .028]] as const) bead(f, spot, [x, y, .074], [r, r * .9, .016]) })))
  // Its side is told by a rag around the neck: whoever feeds it has tied it there.
  t.on(b.NECK[0], () => f.at([.03, -.005, 0], AHEAD, () => { ring(f, team, [0, 0, 0], .112, .08, { round: 11, thick: .034 }); f.plate(team, [-.02, -.07, 0], [[-.07, .05], [.07, .05], [.0, -.13]], .03, { turn: [PI / 2, 0, 0], edge: 0 }) }))
  f.sorts([1, 4], () => t.on(b.HEAD, () => { f.rod(marrow, [.235, -.05, -.13], .017, .017, .26, { round: 5, turn: [0, 0, PI / 2] }); f.both(() => bead(f, marrow, [.235, -.05, .14], [.034, .026, .028])) }))
  f.sorts([2], () => t.on(b.CHEST, () => { for (let k = 0; k < 3; k++) f.blade(w.skin(0x9a5648), [.07 - k * .05, .14, .085], [.0 - k * .05, .0, .114], .013, .5) }))
  f.sorts([3], () => t.on(b.HEAD, () => { bead(f, ink, [.108, .062, .066], [.032, .032, .02]); f.at([.02, .062, 0], [0, -PI / 2 + .2, 0], () => ring(f, straps, [0, 0, 0], .104, .02)) }))
  f.rank(1, () => t.on(b.NECK[0], () => f.at([.1, 0, 0], AHEAD, () => { ring(f, straps, [0, 0, 0], .1, .05, { round: 10, thick: .016 }); f.around(7, .108, ([x, , z], a) => f.gem(iron, [x, 0, z], .017, .07, { sides: 4, tip: .95, foot: 0, turn: [a, -PI / 2, 0] }), .5) })))
  f.rank(2, () => t.on(b.CHEST, () => scutes(f, plate, [.05, .175, 0], [-.2, .12, 0], 3, [.095, .07, .115])).on(b.HEAD, () => f.ball(plate, [.055, .062, 0], [.115, .062, .08], { round: 8, from: .42, turn: [0, -.25, 0] })))
  f.rank(3, () => t.on(0, () => { f.both(() => f.plate(team, [.1, .0, .094], [[-.14, .08], [.14, .08], [.15, -.05], [.05, -.1], [-.04, -.05], [-.13, -.11]], .012, { edge: 0 })); f.at([.2, .02, 0], AHEAD, () => ring(f, w.gold, [0, 0, 0], .1, .03, { round: 11, thick: .02 })) }))
})

// ---- the boulder ------------------------------------------------------------------------------------------------------------------
const slab = w.rock(0x8a8074, 0x9c9284), slab2 = w.rock(0x766c62), lichen = w.rock(0x8c8462)
const stoned = (row: number, k: number) => (row * 3 + k * 5 + 9) % 7 === 2 ? lichen : (row + k + 9) % 2 ? slab : slab2, BALL = .53
const boulderer = figure('boulderer', { carry: 'fists', gait: 'stomp', ...ORC, hip: .42, thigh: .2, shin: .17, wide: .14, shoulder: [.02, .33, .31], neck: [.17, .3, 0], arm: .27, fore: .3, hunch: .46, waist: .1 }, t => {
  const { f } = t, s = w.skin(0x94826a, 0x87745e), belly = w.skin(0xb09c7c), nail = w.bone(0x5a5046)
  thin(t, { arm: s, leg: s, r: .078, q: .098, big: 1.5, toes: true, round: 8, fist: 1.3 }); brute(t, s, { eye: amber, tusk: .1, nose: .05, ears: .55, kind: 'droop' })
  t.on(HIPS, () => { f.ball(s, [0, 0, 0], [.19, .15, .23], { round: 9 }); f.ball(slab2, [-.06, .02, 0], [.19, .16, .235], { round: 9, turn: [0, 1.7, 0], from: .5 }); ring(f, straps, [.01, .07, 0], .2, .07, { wide: 1.18, round: 12 }); f.plate(team, [.205, -.08, 0], [[-.11, .14], [.11, .14], [.09, -.12], [.02, -.09], [-.07, -.14]], .025, { turn: [PI / 2, 0, 0], edge: 0 }) })
  t.on(CHEST, () => { f.ball(s, [0, .13, 0], [.235, .27, .31], { round: 10 }); f.ball(belly, [.05, .06, 0], [.215, .24, .24], { round: 9 }); plated(f, stoned, [-.05, .13, 0], .3, 5, { from: -.03, to: .46, thick: .1, wide: 1.12 })
    // The middle of his back is painted: the stripe goes round and round when he rolls.
    f.keep(() => { for (let k = 0; k < 3; k++) f.at([-.05, .13, 0], [0, (.06 + k * .11) * PI * 2, 0], () => f.block(team, [0, .345, 0], [.15, .03, .12], { edge: 0 })) }) })
  t.pair(ARM, () => { f.rock(slab, [-.01, .02, .05], [.13, .115, .12], 31, { rough: .16 }); f.rock(slab2, [-.02, -.15, .05], [.085, .09, .07], 17, { rough: .2, fine: 0 }) }).pair(HAND, () => { f.rock(slab, [-.03, -.13, .04], [.09, .13, .09], 23, { rough: .14 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.rock(slab2, [.085, -.33, k * .06], [.04, .045, .034], 5 + k, { rough: .15, fine: 0 }) }) })
  t.pair(SHIN, () => f.rock(slab2, [.06, -.02, 0], [.07, .085, .085], 44, { rough: .16, fine: 0 })).on(HEAD, () => { f.rock(slab, [-.05, .29, 0], [.17, .09, .17], 12, { rough: .12 }); f.rock(slab2, [.09, .262, 0], [.09, .042, .16], 9, { rough: .12, fine: 0 }) })
  some(t, [1, 3], () => t.on(CHEST, () => f.fine(() => f.tufts(w.matt(0x7c7a50), [-.12, .5, .06], .05, 6, .08, { droop: .3 })))); some(t, [2], () => t.on(HEAD, () => f.horn(nail, [[.0, .35, 0], [-.04, .5, 0], [-.12, .58, 0]], .05))); some(t, [4], () => t.on(HEAD, () => f.both(() => f.horn(nail, [[.0, .28, .15], [.03, .33, .26], [.12, .43, .27]], .045))))
  grade(t, 1, () => t.pair(HAND, () => { ring(f, iron, [0, -.25, 0], .078, .08, { thick: .035 }); f.middle(() => f.around(4, .105, ([x, , z], a) => f.gem(rusty, [x, -.25, z], .022, .07, { sides: 4, tip: .95, foot: 0, turn: [a, -PI / 2, 0] }))) }))
  grade(t, 2, () => t.on(CHEST, () => f.both(() => { for (const a of [.02, .15, .28]) f.at([-.05, .13, 0], [0, a * PI * 2, 0], () => f.at([0, 0, 0], [0, 0, .44], () => f.rod(iron, [0, .34, 0], .048, .004, .19, { round: 5 }))) })))
  grade(t, 3, () => { t.on(CHEST, () => f.both(() => f.at([-.05, .13, 0], [0, 0, .24], () => ring(f, gilt, [0, 0, 0], .345, .05, { round: 14, turn: [0, 0, PI / 2], thick: .03 })))); pennon(t, team, { z: .14, tall: .7 }) })
})
/** Rolled up: nothing but plates, with his ankles held by his fists on either side. */
const boulder = { name: 'boulderer:ball', rig: rolling(BALL), build: (f: w.Smith) => {
  const s = w.skin(0x7a6854), s2 = w.skin(0x94826a); f.on(0); f.ball(s, [0, 0, 0], [BALL * .86, BALL * .86, BALL * .9], { round: 12 }); plated(f, stoned, [0, 0, 0], BALL * .9, 9, { thick: .13, wide: 1.06, gap: .9 })
  f.both(() => { f.ball(s, [0, 0, BALL * .72], [.3, .3, .16], { round: 9 }); f.rock(slab, [.06, .1, BALL * .92], [.17, .14, .07], 8, { rough: .16 }); f.rock(lichen, [-.14, .06, BALL * .9], [.1, .13, .07], 21, { rough: .2, fine: 0 }); f.ball(s2, [.0, -.12, BALL * .93], [.17, .07, .07], { round: 7 }); f.ball(s2, [.15, -.06, BALL * .95], [.08, .085, .07], { round: 7 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.rock(slab2, [.17 + k * .02, -.06 + k * .055, BALL * 1.05], [.032, .03, .03], 5 + k, { rough: .15, fine: 0 }) }) })
  f.keep(() => { for (let k = 0; k < 9; k++) f.at([0, 0, 0], [0, (k + .5) / 9 * PI * 2, 0], () => f.block(team, [0, BALL * .99, 0], [.2, .035, .13], { edge: 0 })) })
  f.rank(2, () => f.both(() => { for (let k = 0; k < 7; k++) f.at([0, 0, 0], [0, k / 7 * PI * 2, 0], () => f.at([0, 0, 0], [0, 0, .5], () => f.rod(iron, [0, BALL * .93, 0], .05, .004, .13, { round: 5 }))) }))
  f.rank(3, () => f.both(() => f.at([0, 0, 0], [0, 0, .24], () => ring(f, gilt, [0, 0, 0], BALL * .97, .05, { round: 16, turn: [0, 0, PI / 2], thick: .03 }))))
} }

// ---- the bull that magic drives mad ------------------------------------------------------------------------------------------------
const YAK: Creature = { high: .64, long: .54, neck: { at: [.21, .0, 0], parts: 1, long: .13, up: -.16 }, tail: { at: [-.25, .08, 0], parts: 3, long: .12, up: -.9 }, front: { at: [.03, -.08, .15], foot: [.57, .16], a: .24, b: .24, c: .08 }, hind: { at: [-.05, -.04, .13], foot: [-.1, .15], a: .25, b: .24, c: .14 }, gait: 'lumber', blows: ['gore', 'butt', 'rear'], cast: 'butt' }
const HORN = [[-.01, .15, .1], [-.05, .19, .27], [.0, .29, .43], [.12, .44, .48], [.2, .58, .41]] as const
const spurox = beast('spurox', YAK, t => {
  const { f, b } = t, c = w.fur(0x6a5444, 0x54433a), dark = w.fur(0x40342e), pale = w.fur(0x9a8468), copper = w.metal(0xb87444), coil = w.metal(0x8a5432), spark = w.lamp(0xa8c4e0), snoutSkin = w.skin(0x7a6458)
  t.trunk(c, [.17, .14], [.185, .15], [.25, .18], { hump: .1, rump: .23, brisket: .24 }).neck(c, .185, .15, { sink: .14 }); hocks(t, 'front', dark, [.085, .05, .038], 'hoof', { foot: w.plain(0x2c2622) }); hocks(t, 'hind', dark, [.1, .052, .038], 'hoof', { foot: w.plain(0x2c2622) })
  t.tail(c, .032, .02, (g, l) => f.keep(() => g.tufts(dark, [-l * .6, 0, 0], .03, f.far ? 4 : 6, .22, { turn: [0, PI / 2, 0], droop: .9, wide: 1.1 })))
  // A head like an anvil: the brow does the work.
  t.on(b.HEAD, () => { f.mark('mouth', [.32, -.08, 0]); f.loft(c, [0, 0, 0], [[-.11, .03, .135, .125], [.02, .035, .148, .142], [.14, -.03, .115, .1], [.26, -.09, .085, .085]], { round: 11 }); f.ball(snoutSkin, [.285, -.095, 0], [.06, .072, .088], { round: 8 }); f.middle(() => f.both(() => { bead(f, ink, [.337, -.085, .038], [.012, .018, .016]); f.ball(dark, [-.04, .06, .19], [.034, .032, .08], { round: 6, turn: [.2, 0, -.2] }) })); f.keep(() => f.both(() => bead(f, w.lamp(0xe8c070), [.115, .05, .116], [.026, .022, .02]))); f.middle(() => ring(f, copper, [.335, -.15, 0], .04, .016, { round: 8, turn: [0, .4, 0] })) })
  t.on(b.JAW, () => f.loft(c, [0, 0, 0], [[-.02, -.1, .055, .09], [.11, -.155, .04, .067], [.24, -.162, .03, .056]], { round: 7 }))
  // Hair down to the knees on both flanks, and in front of the eyes.
  t.on(0, () => f.both(() => { f.keep(() => { for (let k = 0; k < 5; k += f.far > 1 ? 2 : 1) f.blade(k % 2 ? c : dark, [-.17 + k * .1, .03, .125], [-.2 + k * .105, -.33 + (k % 2) * .05, .175], f.far > 1 ? .12 : .07, .45) }); f.fine(() => { for (let k = 0; k < 4; k++) f.blade(k % 2 ? dark : pale, [-.12 + k * .1, .02, .14], [-.14 + k * .1, -.24, .185], .04, .4) }) }))
  t.on(b.CHEST, () => { f.both(() => f.keep(() => { for (let k = 0; k < 4; k++) f.blade(k % 2 ? dark : c, [-.12 + k * .09, .02, .165], [-.12 + k * .085, -.34 + (k % 2) * .06, .185], .075, .45) })); f.keep(() => { for (let k = -1; k <= 1; k++) f.blade(dark, [.2, -.08, k * .08], [.2, -.4, k * .07], .07, .45) }); f.tufts(c, [-.04, .31, 0], .11, 9, .16, { droop: .75, wide: .9 }) })
  t.on(b.HEAD, () => { f.middle(() => { for (let k = -2; k <= 2; k++) f.blade(k % 2 ? pale : c, [.0, .17, k * .045], [.18 - Math.abs(k) * .02, .0, k * .052], .034, .5) }); f.ball(c, [-.01, .15, 0], [.1, .07, .12], { round: 8 })
    // Copper horns as wide as he is tall, wound with wire: every spell in the air runs into them.
    f.both(() => { f.keep(() => { f.horn(copper, HORN, .07, { round: f.far > 1 ? 4 : 7 }); for (const [k, r] of f.far ? [[1, .066], [3, .046]] as const : [[1, .066], [2, .056], [3, .044]] as const) f.ball(coil, HORN[k], [r * 1.25, r * 1.25, r * 1.1], { round: 6 }); bead(f, spark, [.2, .595, .405], .034) }); f.fine(() => { for (const u of [.3, .55, .8]) { const [ax, ay, az] = HORN[1], [bx, by, bz] = HORN[2]; ring(f, coil, [ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u], .05, .022, { round: 7, turn: [0, 0, PI / 2 - .55], thick: .014 }) } }); f.mark('spark', [.2, .6, .405]) }) })
  // A mast between the shoulders, for the worst storms, and the cloth of his side under its harness.
  t.on(0, () => { f.loft(team, [0, .0, 0], [[-.06, .03, .165, .155], [.1, .04, .185, .168], [.28, .055, .215, .178]], { round: 11 }); f.at([.11, .03, 0], AHEAD, () => { ring(f, straps, [0, -.17, 0], .172, .07, { round: 12, thick: .024 }); ring(f, straps, [0, .17, 0], .205, .07, { round: 12, thick: .024 }) }) })
  t.on(0, () => f.at([.1, .2, 0], [0, .1, 0], () => { f.block(straps, [0, .02, 0], [.2, .06, .16], { edge: .3 }); f.rod(coil, [0, .04, 0], .045, .036, .07, { round: 7 }); f.keep(() => f.rod(copper, [0, .1, 0], .02, .016, .3, { round: 5 })); f.fine(() => { for (const y of [.16, .22, .28]) f.turned(copper, [0, y, 0], [[.02, -.012], [.062, 0], [.02, .012]], { round: 8, crease: 3 }) }); f.keep(() => f.ball(spark, [0, .42, 0], [.044, .044, .044], { round: 6 })); f.mark('glow', [0, .42, 0]) }))
  f.sorts([1, 4], () => t.on(b.CHEST, () => f.both(() => f.ball(pale, [-.02, .0, .115], [.12, .13, .08], { round: 7 })))); f.sorts([2], () => t.on(b.HEAD, () => f.blade(pale, [-.02, .19, 0], [.23, .0, 0], .06, .5)))
  f.rank(1, () => t.on(b.HEAD, () => f.ball(iron, [.07, .075, 0], [.17, .11, .125], { round: 9, from: .48, turn: [0, -.4, 0] })))
  f.rank(2, () => t.on(b.CHEST, () => f.both(() => { f.ball(iron, [.06, .02, .14], [.15, .17, .09], { round: 8 }); f.rod(rusty, [.1, .03, .2], .05, .004, .13, { round: 5, turn: [0, 0, PI / 2] }) })))
  f.rank(3, () => t.on(b.HEAD, () => f.both(() => f.ball(w.gold, HORN[3], [.06, .06, .054], { round: 7 }))).on(0, () => f.at([-.2, .16, 0], [0, .5, 0], () => { f.rod(w.oak, [0, 0, 0], .014, .012, .55, { round: 5 }); f.drape(team, [0, .53, -.1], .2, .3, { folds: 1, deep: .03, tails: 2 }) })))
})

// ---- the leaper ---------------------------------------------------------------------------------------------------------------------
const FROG: Build = { carry: 'spear', gait: 'scuttle', hip: .25, wide: .1, thigh: .22, shin: .21, ankle: .04, waist: .06, shoulder: [.03, .15, .14], neck: [.07, .17, 0], arm: .16, fore: .17, hunch: .34, feet: [.74, .2], grip: -.16 }
const SPREAD = [.55, .4, 1] as const
/** One hop: down into the knees, off with both feet at once, and down again. */
const hopping = (frames: number, far: number, high: number, planted = .42) => loop(frames, t => {
  const down = t < planted, u = down ? t / planted : (t - planted) / (1 - planted), half = far * planted / 2, arc = Math.sin(u * PI)
  const x = down ? half - far * planted * u : -half + (2 * half) * (u * u * (3 - 2 * u)) - Math.sin(u * PI) * .1, y = down ? 0 : arc * high * .8, [hy, pitch] = track(t, [[0, [.24, -.1]], [planted * .4, [.16, -.2]], [planted * .75, [.19, .0]], [planted, [.3, -.45], 'i'], [planted + (1 - planted) * .5, [.27 + high, -.35], 'o'], [1, [.24, -.1], 'i']])
  const lag = track(t, [[0, [0]], [planted * .5, [-.03]], [planted, [.05]], [.8, [.02]], [1, [0]]])[0], toe = down ? -clamp((u - .6) / .4) * .9 : -.9 + 1.1 * u
  return posture(FROG, { hips: [0, hy, 0], turn: [0, pitch, 0], chest: [0, .1 + pitch * -.3, 0], head: [0, .1, 0], knees: SPREAD, feet: [[x + .03, y, .17], [x, y, -.17]], tilt: [[.5, toe], [-.5, toe]], hands: [[.17, hy + .13 + lag, .22], [.2, hy + .06 + lag * 2, -.2]], prop: [[.17, hy + .13 + lag, .22], [0, .5 - arc * (down ? 0 : .35), 0]], jaw: .1 })
})
const frogs = (rig: Rig): Rig => ({ ...rig, stride: .9, runs: 1.35, clips: { ...rig.clips, walk: hopping(24, .9, .22), run: hopping(20, 1.35, .3, .34) } })
const flying = (t: number, more = 0) => posture(FROG, { hips: [-.05, .34 + wave(t) * .012, 0], turn: [0, -1.12 + wave(t, .3) * .04 + more, 0], chest: [0, .3, 0], head: [0, .05, 0], knees: SPREAD, feet: [[-.46, .3 + wave(t, .2) * .02, .13], [-.44, .27 - wave(t, .2) * .02, -.14]], tilt: [[.25, -1.35], [-.25, -1.35]], hands: [[.36, .37, .15], [.34, .33, -.17]], prop: [[.4, .38, .15], [-.04, .02, 0]], jaw: .5 })
/** The long moment between two banks of a river. */
const soaring = (rig: Rig): Rig => ({ ...rig, stride: 1.4, runs: 1.4, middle: .34, clips: { ...rig.clips, idle: loop(24, t => flying(t)), walk: loop(24, t => flying(t)), run: loop(20, t => flying(t)), guard: loop(24, t => flying(t)), air: loop(18, t => flying(t, wave(t) * .2)), leap: once(20, t => flying(0, (.5 - t) * .7)), hit: once(24, t => flying(0, t < STRIKE ? t * .5 : -.25 * (1 - t))) } })
const frog = figure('leaper', FROG, t => {
  const { f } = t, s = { ...w.skin(0xa07c4e, 0x86643e), gloss: .62 }, stripe = w.skin(0x5c4430), belly = w.skin(0xd8c6a0), web = w.leather(0x7c5e42)
  thin(t, { arm: s, r: .042, fist: 1.25 })
  // Thighs like hams and feet like paddles.
  t.pair(LEG, () => { f.turned(s, [0, 0, 0], [[0, -.255], [.05, -.22], [.088, -.1], [.075, .0], [0, .06]], { round: 8, crease: 3 }); f.middle(() => { bead(f, stripe, [.045, -.07, .0], [.05, .02, .07]); bead(f, stripe, [.046, -.14, .0], [.045, .018, .062]) }) }).pair(SHIN, () => f.turned(s, [0, 0, 0], [[0, -.23], [.026, -.21], [.05, -.09], [.044, 0], [0, .04]], { round: 7, crease: 3 }))
  t.pair(FOOT, () => { f.plate(web, [.0, -.028, 0], [[-.05, -.03], [-.05, .03], [.13, .115], [.115, .055], [.2, .0], [.115, -.055], [.13, -.115]], .022, { turn: [0, 0, -PI / 2], edge: 0 }); f.middle(() => { for (const a of [-.55, 0, .55]) f.bent(s, [[-.03, -.018, 0], [Math.cos(a) * .1, -.008, Math.sin(a) * .1], [Math.cos(a) * .2, -.024, Math.sin(a) * .2]], [.026, .018, .02], { round: 4 }) }) })
  t.on(HIPS, () => { f.ball(s, [-.01, .0, 0], [.13, .105, .135], { round: 9 }); f.plate(team, [.135, -.045, 0], [[-.07, .09], [.07, .09], [.055, -.09], [0, -.06], [-.05, -.1]], .02, { turn: [PI / 2, 0, 0], edge: 0 }); f.plate(team, [-.14, -.045, 0], [[-.08, .09], [.08, .09], [.05, -.12], [-.06, -.1]], .02, { turn: [PI / 2, 0, 0], edge: 0 }); ring(f, straps, [0, .045, 0], .128, .05, { wide: 1.05 }) })
  t.on(CHEST, () => { f.ball(s, [-.01, .06, 0], [.14, .15, .165], { round: 10 }); f.ball(belly, [.04, .04, 0], [.12, .13, .14], { round: 9 }); f.middle(() => { for (const z of [-.06, 0, .06]) bead(f, stripe, [-.125 + Math.abs(z) * .2, .09, z], [.03, .1, .016]) }); f.at([.0, .08, 0], [0, 0, .7], () => ring(f, straps, [0, 0, 0], .166, .04, { round: 11 })) })
  // A mouth from ear to ear, and eyes on top of everything.
  t.on(HEAD, () => { f.ball(s, [.03, .1, 0], [.17, .1, .19], { round: 12 }); f.ball(belly, [.05, .055, 0], [.14, .075, .165], { round: 10 }); f.keep(() => f.both(() => { f.ball(s, [.03, .19, .105], [.062, .058, .058], { round: 7 }); f.ball(amber, [.055, .198, .114], [.046, .046, .046], { round: 7 }); bead(f, ink, [.092, .2, .122], [.016, .014, .032]) })); f.middle(() => { f.block(ink, [.165, .078, 0], [.05, .008, .2], { edge: 0 }); f.both(() => { bead(f, ink, [.196, .118, .03], [.008, .007, .009]); bead(f, stripe, [-.03, .11, .165], [.05, .034, .035]) }) }) })
  t.on(JAW, () => f.ball(belly, [.05, .035, 0], [.115, .05, .13], { round: 8, to: .7 }))
  t.on(PROP, () => { f.mark('base', [.4, 0, 0]).mark('tip', [.78, 0, 0]); f.pipe(w.oak, [-.2, 0, 0], .016, .015, .74, 6); f.keep(() => { f.block(iron, [.55, 0, 0], [.035, .19, .035], { edge: .2 }); for (const y of [-.085, 0, .085]) f.horn(iron, [[.55, y, 0], [.64, y * 1.12, 0], [y ? .74 : .8, y, 0]], .02, { round: 4 }) }); f.at([.47, 0, 0], AHEAD, () => ring(f, team, [0, 0, 0], .016, .08, { round: 6, thick: .02 })) })
  some(t, [0, 3], () => t.on(HEAD, () => f.at([.02, .13, 0], [0, -.15, 0], () => ring(f, team, [0, 0, 0], .166, .045, { wide: 1.1, round: 11 })))); some(t, [1], () => t.on(PACK, () => { f.rod(w.thatch(0xa07c4c, 0xb8945c), [-.08, -.12, 0], .075, .1, .19, { round: 8 }); f.middle(() => { for (const z of [-.03, .03]) f.ball(w.scale(0x8a969c), [-.08, .1, z], [.022, .07, .016], { round: 6 }) }) }))
  some(t, [2], () => t.on(HEAD, () => f.turned(w.leather(0x7c7a4c), [.0, .235, 0], [[.21, -.03], [.2, .0], [.0, .05]], { round: 10 })))
  some(t, [4], () => t.on(CHEST, () => { ring(f, rope, [.03, .15, 0], .11, .024); f.middle(() => { for (let k = -2; k <= 2; k++) f.gem(w.ivory, [.15 - Math.abs(k) * .012, .15, k * .045], .014, .075, { sides: 4, tip: .9, foot: 0, turn: [0, PI, 0] }) }) }))
  grade(t, 1, () => t.pair(ARM, () => f.ball(iron, [0, .0, .012], [.075, .07, .08], { round: 7, from: .42, turn: [0, 0, .3] }))); grade(t, 2, () => t.on(HEAD, () => f.ball(iron, [-.03, .11, 0], [.165, .11, .185], { round: 9, from: .5, turn: [0, .5, 0] })))
  grade(t, 3, () => { pennon(t, team, { tall: .42, long: .2, wide: .14, z: .06 }); t.pair(HAND, () => ring(f, gilt, [0, -.12, 0], .036, .06)) })
})
const leaper = moved(frog, kneed(FROG, SPREAD), frogs), leaping = { ...moved(leaper, soaring), name: 'leaper:leap' }

// ---- the one who carries the fog ------------------------------------------------------------------------------------------------------
const GHOUL: Build = { carry: 'lantern', gait: 'shamble', hip: .54, thigh: .26, shin: .24, waist: .09, shoulder: [0, .27, .18], neck: [.08, .31, 0], arm: .23, fore: .26, hunch: .34 }
/** The pole leans outwards, or the lantern would hide his face. */
const outward = (rig: Rig) => change(rig, p => p.put(PROP, p.spot(PROP, [0, 0, 0]), times(turn(.5, 0, .3), p.turned(PROP))), ['idle', 'guard', 'walk', 'run'])
const fogbearer = moved(figure('fogbearer', GHOUL, t => {
  const { f } = t, c = w.cloth(0x737a82, 0x8a9096), d = w.cloth(0x4c525a), flesh = w.skin(0xa4a698), pale = w.lamp(0xa8bcc0), cage = w.iron(0x565a60)
  thin(t, { arm: c, fore: d, hand: flesh, r: .052 }); t.pair(HAND, () => f.turned(c, [0, 0, 0], [[.105, -.2], [.076, -.1], [.05, .02]], { round: 8, crease: 3 })); gown(t, c, { long: .48, flare: 1.9, belt: rope, top: d, round: 11 }); cowl(t, d, { rim: d, mantle: c, peak: .16 }); darkFace(t, pale, { r: .024 })
  // Rags, and what creeps out from under them.
  t.on(HIPS, () => { f.keep(() => fringe(f, d, [.2, -.28, -.14], [.2, -.28, .14], 4, .2, .1)); fringe(f, d, [-.2, -.24, .16], [-.2, -.24, -.16], 4, .24, .11); f.keep(() => fringe(f, c, [-.1, -.26, -.24], [.12, -.26, -.24], 3, .24, .1)); f.keep(() => fringe(f, c, [-.1, -.26, .24], [.12, -.26, .24], 3, .24, .1)); f.mark('smoke', [0, -.42, 0]) })
  t.on(PACK, () => f.drape(c, [-.02, .06, 0], .34, .5, { folds: 2, deep: .035, tails: 3, taper: 1.35 })).on(TAIL, () => f.drape(d, [-.1, -.02, 0], .36, .42, { folds: 2, deep: .04, tails: 4, taper: 1.2 }))
  t.on(CHEST, () => f.plate(team, [.165, .1, 0], [[-.055, .14], [.055, .14], [.06, -.12], [0, -.17], [-.06, -.12]], .025, { turn: [PI / 2, .0, 0], edge: 0 }))
  // A lantern as large as his chest hangs from a crooked pole. It gives no light, only cold.
  t.on(PROP, () => { f.mark('base', [.2, 0, 0]).mark('tip', [.6, 0, 0]); f.bent(w.ebony, [[-.62, 0, 0], [-.2, .015, .01], [.2, -.01, 0], [.5, .02, 0], [.62, -.1, 0], [.6, -.24, 0]], [.026, .024, .026, .022, .018, .012], { round: 6 }) })
  t.on(18, () => { const y = .04; f.mark('glow', [0, y, 0]).mark('smoke', [0, y - .2, 0]).mark('tip', [0, y, 0]); ring(f, cage, [0, y + .25, 0], .03, .024, { round: 7, turn: [0, PI / 2, 0], thick: .02 }); f.turned(cage, [0, y + .1, 0], [[.18, 0], [.19, .02], [.1, .08], [.04, .13], [0, .13]], { round: 8 }); f.turned(cage, [0, y - .22, 0], [[0, 0], [.1, 0], [.17, .04], [.17, .06], [0, .06]], { round: 8 }); f.ball(pale, [0, y - .025, 0], [.128, .125, .128], { round: 9 }); f.middle(() => f.around(6, .165, ([x, , z]) => f.rod(cage, [x, y - .18, z], .011, .011, .3, { round: 4 }))) })
  some(t, [0, 2], () => t.on(HIPS, () => { for (const [z, x] of [[.2, .03], [-.18, -.07]] as const) { f.rod(rope, [x, -.1, z], .006, .006, .12, { round: 3 }); f.rod(cage, [x, -.2, z], .04, .032, .09, { round: 5 }); bead(f, pale, [x, -.16, z], [.048, .032, .048]) } }))
  some(t, [1, 4], () => t.on(PACK, () => { f.block(w.wood(0x6c5a48), [-.1, -.1, 0], [.12, .22, .24], { edge: .1 }); f.block(w.wood(0x7c6a54), [-.1, .03, 0], [.15, .03, .27], { edge: .2 }) })); some(t, [3], () => t.on(CHEST, () => f.at([.0, .13, 0], [0, 0, .78], () => ring(f, w.iron(0x6e6a66), [0, 0, 0], .19, .05, { thick: .03, round: 11 }))))
  grade(t, 1, () => t.on(HEAD, () => f.keep(() => ring(f, iron, [-.01, .21, 0], .186, .05, { round: 11, turn: [0, .3, 0], thick: .024 })))); grade(t, 2, () => t.pair(ARM, () => { f.ball(iron, [0, .02, .01], [.12, .1, .12], { round: 8, from: .42, turn: [0, 0, .3] }); f.rod(rusty, [0, .1, .05], .035, .004, .12, { round: 5, turn: [0, 0, .5] }) })); grade(t, 3, () => { t.on(18, () => { ring(f, gilt, [0, .14, 0], .182, .035, { round: 8 }); ring(f, gilt, [0, -.13, 0], .166, .035, { round: 8 }) }); pennon(t, team, { z: -.14, tall: .7 }) })
}), outward, hung({ on: PROP, at: [.6, -.24, 0], long: .3 }))

export const TRICKS_A1: Kin = { powderimp, hyena, boulderer, 'boulderer:ball': boulder, spurox, leaper, 'leaper:leap': leaping, fogbearer }
