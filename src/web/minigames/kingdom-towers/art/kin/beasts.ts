// The enemy's beasts and creatures: whatever does not march on two legs, and the giants of rock, moss and fire. What a kind does in
// the rules is what it is shaped by: the spider carries her young, the wyvern wears stones against magic, the wolf is all legs.
// Veterans wear more with every rank: first a collar or a rag in their colour, then iron, then gold and a flag.
import type { Model } from '../../scene/cast'
import { BASE, blob, CORE, type Creature, CREST, MID, SLAP, TOP } from '../creatures'
import { figure, GOBLIN, HUMAN } from '../figure'
import type { Kin } from '../kin'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, JAW, LEG, PROP, SHIN } from '../moves'
import { beast, crawler, inky, lighter, type Shell, type Tamer } from '../pelt'
import * as w from '../wear'
import type { Paint, Vec } from '../wear'
import { AHEAD, collar, guidon, lasting, mounted, pennant, PI, pinions, scutes, sides, slight, thorn } from './tack'

const { bone, cloth, dyed, ember, fur, gem, iron, lamp, leather, plain, rock, skin, slime } = w
/** The enemy's own colour, for rags and flags. */
const RED = dyed(0xffffff), bark = w.wood(0x5f4a36), old = iron(0x6f6a66), black = iron(0x4a4c52), amber = lamp(0xe0a038), wet = (c: number, to?: number): Paint => ({ ...plain(c, to), gloss: .74 })

// ---- on four legs -------------------------------------------------------------------------------------------------------------
export const WOLF: Creature = { high: .42, long: .4, neck: { at: [.11, .05, 0], parts: 1, long: .15, up: .5 }, tail: { at: [-.17, .05, 0], parts: 3, long: .125, up: -.2 }, front: { at: [0, -.03, .08], foot: [.42, .1], a: .185, b: .18, c: .055 }, hind: { at: [-.03, -.02, .08], foot: [-.04, .1], a: .19, b: .185, c: .11 }, blows: ['bite', 'pounce', 'claw'], cast: 'howl' }
const wolf = beast('wolf', WOLF, t => {
  const c = fur(0x938878, 0x625a55), d = fur(0x45403f), pale = fur(0xcabda4), plate = iron(0x565b63), { f, b } = t
  t.trunk(c, [.1, .084], [.088, .074], [.148, .106], { rump: .15, brisket: .17, drop: .012 }).neck(c, .115, .088, { sink: .06 }).mane(d, .112, .14).skull('wolf', c, .92, { ears: d, eye: amber })
  t.legs('front', c, [.05, .033, .026]).legs('hind', c, [.066, .036, .027]).tail(d, .036, .062, (g, l) => { g.tufts(d, [-l * .25, -.01, 0], .05, 9, .16, { turn: [0, PI / 2, 0], droop: .86, wide: 1.2 }); g.tufts(pale, [-l * .8, 0, 0], .02, 5, .1, { turn: [0, PI / 2, 0], droop: .86 }) }).ridge(d, 'bristle', .085, .14, .1, false)
  // Shaggy below the throat and behind the thighs.
  t.on(b.CHEST, () => f.middle(() => { for (let k = -1; k <= 1; k++) f.blade(c, [.1, -.08, k * .04], [.05, -.21, k * .05], .045, .35) }))
  f.sorts([0, 3], () => { t.on(0, () => f.loft(d, [0, .026, 0], [[-.13, 0, .08, .07], [.04, 0, .098, .08], [.27, 0, .09, .076]], { round: 9 })).on(b.HEAD, () => f.loft(d, [0, .012, 0], [[-.05, .02, .075, .06], [.08, .028, .066, .05], [.2, .006, .03, .02]], { round: 8 })) })
  f.sorts([1], () => { t.on(b.CHEST, () => f.ball(pale, [.06, -.052, 0], [.13, .1, .09], { round: 9 })).on(b.HEAD, () => f.both(() => f.ball(pale, [.07, -.01, .045], [.07, .045, .035], { round: 7 }))) })
  f.sorts([2, 4], () => { t.on(b.CHEST, () => { for (let k = 0; k < 3; k++) f.blade(skin(0x9a5648), [.05 - k * .055, .07, .09], [-.02 - k * .055, -.06, .112], .013, .5) }).on(b.HEAD, () => f.blade(skin(0x9a5648), [.13, .085, .02], [.06, -.03, .078], .012, .5)) })
  f.rank(1, () => collar(t, .07, .118, leather(0x4a3024), old))
  f.rank(2, () => { t.on(0, () => scutes(f, plate, [-.04, .075, 0], [.24, .085, 0], 3, [.1, .055, .09])).on(b.HEAD, () => { f.ball(plate, [.06, .07, 0], [.11, .05, .075], { round: 9, from: .4, turn: [0, -.25, 0] }); f.horn(w.steel, [[.1, .1, 0], [.17, .19, 0]], .022, { round: 5 }) }) })
  f.rank(3, () => t.on(0, () => { f.both(() => f.drape(RED, [.1, .07, .086], .3, .17, { turn: [PI / 2, .12, 0], folds: 1, deep: .014, tails: 3 })); f.hoop(w.gold, [.25, .005, 0], .112, .012, { round: 10, turn: AHEAD }) }))
})

export const BOAR: Creature = { high: .57, long: .48, neck: { at: [.19, -.02, 0], parts: 1, long: .09, up: -.12 }, tail: { at: [-.25, .1, 0], parts: 2, long: .1, up: .5 }, front: { at: [.05, -.09, .14], foot: [.53, .15], a: .21, b: .21, c: .075 }, hind: { at: [-.06, -.06, .13], foot: [-.1, .15], a: .23, b: .21, c: .13 }, blows: ['gore', 'butt', 'bite'], cast: 'butt', seat: [.17, .215, 0] }
/** A boar is a wedge: all shoulder, hardly any hip. */
export const swine = (t: Tamer, c: Paint, d: Paint, snout: Paint) => {
  t.trunk(c, [.18, .15], [.2, .165], [.27, .19], { hump: .07, rump: .22, brisket: .25, drop: .01 }).neck(c, .2, .16, { sink: .12 }).skull('boar', c, 1.18, { mark: snout, eye: amber })
  t.legs('front', c, [.09, .05, .036], 'hoof', d).legs('hind', c, [.105, .052, .036], 'hoof', d).tail(c, .026, .014, (f, l) => f.tufts(d, [-l, 0, 0], .02, 5, .07, { turn: [0, PI / 2, 0], wide: 1 }))
  t.ridge(d, 'bristle', .115, .262, .2, false).on(t.b.CHEST, f => { f.middle(() => { for (let k = 0; k < 4; k++) f.blade(d, [.16 - k * .05, .29 - k * .006, (k % 2 - .5) * .05], [.05 - k * .07, .44, (k % 2 - .5) * .1], .045, .4) }); f.both(() => f.middle(() => { for (let k = 0; k < 3; k++) f.blade(c, [.14 - k * .08, -.12, .16], [.1 - k * .09, -.27, .15], .05, .35) })) })
}
const boarish = (t: Tamer, saddled: boolean) => {
  const c = fur(0x6a4f3e, 0x45372f), d = fur(0x2c2524), { f, b } = t
  swine(t, c, d, skin(0xa87868))
  if (saddled) t.saddle(leather(0x5f3a26), RED, .12, .17).on(0, () => { f.hoop(leather(0x3a2820), [.2, .0, 0], .196, .016, { round: 11, turn: AHEAD, tall: 1.8 }) }).on(b.HEAD, () => { f.hoop(leather(0x3a2820), [.2, -.07, 0], .11, .013, { round: 9, turn: [0, PI / 2 - .2, 0] }) })
  // Mud on one, war paint on another, a third has lost the tip of a tusk to something larger.
  f.sorts([1], () => t.on(0, () => f.loft(wet(0x54432f), [0, -.045, 0], [[-.18, 0, .12, .13], [.1, 0, .165, .165], [.28, 0, .17, .17]], { round: 9 })))
  f.sorts([2, 4], () => { t.on(b.HEAD, () => { for (let k = 0; k < 2; k++) f.blade(cloth(0xc9b48c), [.1 + k * .07, .13 - k * .045, .075], [.12 + k * .07, .13 - k * .045, -.075], .022, .5) }).on(b.CHEST, () => f.both(() => { for (let k = 0; k < 3; k++) f.blade(cloth(0xc9b48c), [.1 - k * .08, .12, .165], [.07 - k * .08, -.04, .19], .017, .5) })) })
  f.sorts([3], () => t.on(b.CHEST, () => { f.pipe(bark, [-.02, .2, .16], .012, .01, .3, 5); f.blade(w.feather(0x8a7a62), [-.02, .2, .16], [-.12, .25, .19], .035, .6) }))
  f.rank(1, () => t.on(b.HEAD, () => f.both(() => { f.hoop(w.brass, [.28, -.04, .13], .034, .012, { round: 7, turn: [.3, -.5, 0] }) })).on(b.CHEST, () => { f.hoop(leather(0x4a3024), [.14, .03, 0], .232, .024, { round: 12, turn: AHEAD, tall: 1.6 }); f.middle(() => { for (let k = 0; k < 7; k++) { const a = (k - 3) * .5, y = Math.cos(a), z = Math.sin(a); f.horn(old, [[.14, .03 + y * .23, z * .22], [.17, .03 + y * .33, z * .33]], .026, { round: 4 }) } }) }))
  f.rank(2, () => t.on(b.HEAD, () => { f.ball(old, [.07, .055, 0], [.2, .1, .125], { round: 10, from: .46, turn: [0, -.36, 0] }); f.horn(old, [[.16, .1, 0], [.27, .2, 0]], .036, { round: 6 }) }).on(b.CHEST, () => f.both(() => { f.ball(old, [.0, .07, .13], [.17, .2, .085], { round: 10, turn: [0, 0, .25] }); f.horn(old, [[0, .15, .19], [.02, .22, .31]], .03, { round: 5 }) })))
  f.rank(3, () => t.on(b.HEAD, () => f.block(w.gold, [.15, .118, 0], [.03, .02, .19], { edge: .2, turn: [0, -.36, 0] })).on(b.CHEST, () => f.both(() => f.hoop(w.gold, [.0, .07, .175], .12, .015, { round: 10, turn: [0, 0, PI / 2 + .25] }))))
}
const boar = { ...beast('boar', BOAR, t => boarish(t, true)), tall: 1.02 }
const boarrider = mounted('boarrider', {
  steed: BOAR, size: .92, at: [-.02, .05, 0], rider: { ...GOBLIN, carry: 'spear', grip: -.17 }, man: { run: 'guard' }, girth: 1.06, animal: t => boarish(t, true),
  person: t => {
    const s = skin(w.GOBLIN), { f } = t, coat = leather(0x6e4a32)
    t.torso(s, { fat: .16 }).arms(s, { bare: true }).legs(cloth(0x5a4638), { foot: w.black }).goblin(s, { ears: .9 }).tunic(coat, { long: .08, belt: w.black }).pauldrons(fur(0x4a3c34), undefined, 'fur', 1.1).helmet(black, 'horned', w.brass)
    t.spear(old, { long: .82, back: .5, kind: 'partisan', size: 1.05 }).on(PROP, () => guidon(f, RED, .74, [.17, .34]))
    // A round shield on his back; the crowd sees him from behind.
    t.on(CHEST, () => f.at([-.17, .12, 0], [PI, .12, 0], () => { f.turned(w.wood(0x7a5638), [0, 0, 0], [[.17, 0], [.175, .012], [.07, .05], [0, .06]], { round: 12, turn: AHEAD }); f.hoop(w.rust, [.004, 0, 0], .17, .015, { round: 12, turn: AHEAD }); f.ball(w.rust, [.05, 0, 0], [.03, .045, .045], { round: 7 }) }))
    f.sorts([1, 3], () => t.on(HEAD, () => f.block(RED, [.13, .24, 0], [.05, .035, .28], { edge: .2 })))
    f.rank(2, () => t.on(CHEST, () => f.ball(old, [.03, .1, 0], [.135, .14, .17], { round: 10 })))
    f.rank(3, () => t.on(CHEST, () => { f.hoop(w.gold, [.02, .2, 0], .11, .016, { round: 10 }); pennant(f, w.oak, RED, [-.16, .1, -.05], .72, [.24, .34], w.gold, .1) }))
  },
}) as Model
boarrider.tall = 1.42

const RAT: Creature = { high: .125, long: .15, neck: { at: [.05, .02, 0], parts: 1, long: .04, up: .25 }, tail: { at: [-.1, .02, 0], parts: 3, long: .11, up: .35 }, front: { at: [0, -.03, .04], foot: [.18, .055], a: .055, b: .055, c: .02 }, hind: { at: [-.02, -.01, .045], foot: [-.02, .065], a: .07, b: .055, c: .045 }, gait: 'hop', blows: ['bite', 'pounce'], cast: 'bite' }
/** Small enough to need very few corners: a hump, two ears and a tail. */
export const vermin = (t: Tamer, c: Paint, pink: Paint, tail: Paint = pink) => {
  const { f, b, c: { long } } = t
  t.on(0, () => f.loft(c, [0, 0, 0], [[-.11, -.01, .045, .045], [-.03, .012, .085, .075], [long * .62, .012, .074, .062]], { round: 8 })).on(b.CHEST, () => f.loft(c, [0, 0, 0], [[-.09, .012, .074, .062], [.02, .005, .066, .055], [.09, .01, .05, .044]], { round: 8 }))
  lasting(f, () => { slight(t, 'front', c, [.026, .016, .012], pink); slight(t, 'hind', c, [.04, .019, .013], pink); t.b.TAIL.forEach((bone_, k) => t.on(bone_, () => f.bent(tail, [[.01, 0, 0], [-.115, 0, 0]], [.017 - k * .004, .013 - k * .004], { round: 5 }))) })
  return t.on(b.HEAD, () => {
    f.mark('mouth', [.15, -.02, 0]); f.loft(c, [0, 0, 0], [[-.05, .0, .05, .05], [.03, .008, .056, .052], [.1, -.008, .034, .032], [.15, -.018, .014, .014]], { round: 8 }); f.ball(pink, [.162, -.016, 0], [.013, .012, .014], { round: 5 })
    lasting(f, () => f.both(() => f.ball(pink, [-.02, .066, .052], [.014, .048, .042], { round: 7 }))); f.middle(() => f.both(() => f.ball(inky, [.066, .022, .036], [.013, .014, .011], { round: 5 }))); f.fine(() => f.both(() => { f.block(w.ivory, [.14, -.045, .005], [.01, .03, .01], { edge: .2 }); for (let k = 0; k < 2; k++) f.blade(plain(0xd8d0c0), [.13, -.015, .012], [.11 - k * .03, -.005 + k * .015, .09], .003, .3) }))
  }).on(b.JAW, () => f.horn(c, [[-.02, -.03, 0], [.12, -.038, 0]], .026, { round: 5 }))
}
const rat: Model = { ...beast('rat', RAT, t => {
  const c = fur(0x8a7460, 0x5e4c42), d = fur(0x3e3638), { f, b } = t; vermin(t, c, skin(0xb98478))
  f.sorts([0, 3], () => t.on(b.HEAD, () => f.loft(d, [0, .008, 0], [[-.052, .0, .05, .052], [.03, .01, .054, .053], [.09, 0, .032, .031]], { round: 7 })).on(b.CHEST, () => f.loft(d, [0, .014, 0], [[-.02, .005, .062, .058], [.09, .01, .048, .045]], { round: 7 })))
  // Some have been to the kitchen on their way.
  f.sorts([1], () => t.on(b.HEAD, () => f.at([.17, -.035, 0], [0, 0, 0], () => f.plate(plain(0xd8b050, 0xe8c870), [0, 0, 0], [[-.05, -.03], [.07, -.03], [-.05, .035]], .06, { edge: .1 }))))
  f.sorts([2], () => t.on(0, () => f.loft(d, [0, .03, 0], [[-.1, -.01, .03, .02], [0, .012, .068, .03], [.12, .01, .056, .026]], { round: 6 })))
  f.sorts([4], () => t.on(b.HEAD, () => { f.pipe(bone(w.BONE), [.14, -.03, 0], .009, .009, .001, 4); f.at([.13, -.03, 0], [PI / 2, 0, 0], () => { f.pipe(bone(w.BONE), [-.075, 0, 0], .009, .009, .15, 5); sides(f, z => { f.ball(bone(w.BONE), [.078, 0, .01 * z], [.014, .012, .012], { round: 5 }); f.ball(bone(w.BONE), [-.078, 0, .01 * z], [.014, .012, .012], { round: 5 }) }) }) }))
  f.rank(1, () => t.on(b.NECK[0], () => f.hoop(RED, [.0, .0, 0], .058, .02, { round: 7, turn: AHEAD })).on(b.CHEST, () => f.blade(RED, [.0, .06, 0], [-.12, .09, .03], .045, .5)))
  f.rank(2, () => t.on(b.HEAD, () => { f.turned(old, [.01, .03, 0], [[.06, -.004], [.055, .02], [.03, .046], [0, .052]], { round: 7, turn: [0, -.15, 0] }); f.horn(old, [[.02, .075, 0], [.03, .13, 0]], .014, { round: 4 }) }).on(0, () => f.ball(old, [.0, .03, 0], [.09, .078, .076], { round: 8, from: .56 })))
  // What is tied to a tail can be swung.
  f.rank(3, () => t.on(b.TAIL[2], () => f.at([-.11, 0, 0], [PI, 0, 0], () => f.plate(w.steel, [0, 0, 0], [[-.02, -.012], [.03, -.03], [.15, .012], [.03, .024], [-.02, .012]], .012, { sharp: true }))).on(0, () => pennant(f, w.oak, RED, [-.02, .08, 0], .2, [.1, .12], w.gold)))
}), tall: .31, fine: .75 }

// ---- in the air ------------------------------------------------------------------------------------------------------------------
const BAT: Creature = { high: .16, long: .09, neck: { at: [.05, .035, 0], parts: 1, long: .035, up: .3 }, hind: { at: [-.03, -.04, .035], foot: [-.05, .04], a: .035, b: .035, c: .03 }, wing: { at: [.03, .04, .045], parts: [.15, .19, .21], beat: .75, often: 2 }, flies: true, blows: ['dive', 'bite'], cast: 'howl' }
const bat: Model = { ...beast('bat', BAT, t => {
  const c = fur(0x5c4a46, 0x3e3236), web = leather(0x7a4c46, 0x4c3034), d = skin(0x3c2a2c), { f, b } = t, blood = plain(0x7a2420)
  t.on(0, () => lasting(f, () => f.loft(c, [0, 0, 0], [[-.09, -.02, .03, .03], [-.02, -.01, .062, .06], [.07, 0, .075, .07]], { round: 8 }))).on(b.CHEST, () => { lasting(f, () => f.ball(c, [0, .01, 0], [.08, .08, .078], { round: 9 })); f.tufts(lighter(c, 1.25), [.05, .03, 0], .055, 9, .05, { turn: [0, PI / 2 + .3, 0], droop: .75, wide: 1.1 }) })
  t.on(b.HEAD, () => {
    f.mark('mouth', [.1, -.02, 0]); lasting(f, () => f.ball(c, [.015, .01, 0], [.066, .06, .06], { round: 9 })); f.ball(skin(0x8a5a50), [.075, -.004, 0], [.026, .022, .03], { round: 6 })
    f.both(() => { lasting(f, () => { f.gem(web, [-.01, .035, .035], .045, .15, { sides: 4, tip: .72, foot: 0, turn: [0, .12, .36], wide: .45 }); f.ball(lamp(0xd86a30), [.062, .03, .034], [.013, .015, .013], { round: 5 }) }); f.horn(w.ivory, [[.084, -.02, .014], [.087, -.062, .013]], .009, { round: 4 }); f.fine(() => f.ball(blood, [.087, -.062, .013], [.006, .008, .006], { round: 4 })) })
  }).on(b.JAW, () => f.ball(d, [.045, -.036, 0], [.04, .016, .032], { round: 6 }))
  t.pair([b.HIND[0][0], b.HIND[1][0]], () => f.horn(d, [[0, 0, 0], [-.03, -.04, 0], [0, -.07, .005]], .014, { round: 4 })).leathery(web, d, { deep: .27, clawed: false })
  // Some have already drunk: their bellies are full.
  f.sorts([0, 3], () => t.on(0, () => f.ball(skin(0x8a443c, 0x6a4a44), [.0, -.04, 0], [.07, .058, .06], { round: 8 })))
  f.sorts([1], () => t.on(b.CHEST, () => f.ball(fur(0xa08a72), [.02, .02, 0], [.082, .07, .072], { round: 8, from: .5 })))
  f.rank(1, () => t.on(b.NECK[0], () => f.hoop(RED, [.0, -.012, 0], .062, .02, { round: 7, turn: AHEAD })))
  f.rank(2, () => { t.pair([b.WING[0][1], b.WING[1][1]], () => f.horn(w.steel, [[0, .01, .18], [.08, .035, .2], [.13, -.01, .22]], .018, { round: 5 })).on(b.HEAD, () => f.ball(old, [.01, .025, 0], [.066, .055, .06], { round: 7, from: .55, turn: [0, -.2, 0] })) })
  f.rank(3, () => { t.pair([b.HEAD, b.HEAD], () => f.hoop(w.gold, [-.004, .1, .078], .022, .007, { round: 7, turn: [0, 0, PI / 2] })).on(b.CHEST, () => f.drape(RED, [-.03, .075, 0], .13, .2, { turn: [0, -PI / 2 + .15, 0], folds: 1, deep: .01, tails: 3, taper: 1.35 })) })
}), tall: .34, fine: .8 }

const CROW: Creature = { high: .1, long: .08, neck: { at: [.045, .025, 0], parts: 1, long: .035, up: .3 }, tail: { at: [-.08, .01, 0], parts: 1, long: .14, up: .05 }, hind: { at: [-.01, -.03, .025], foot: [-.03, .025], a: .025, b: .03, c: .02 }, wing: { at: [.03, .03, .035], parts: [.12, .13, .1], beat: .8, often: 2 }, flies: true, blows: ['dive', 'peck'], cast: 'howl' }
const crow: Model = { ...beast('crow', CROW, t => {
  const c = w.feather(0x33323c, 0x24232c), d = w.feather(0x1f1e27), beak = plain(0x4c463e), { f, b } = t
  t.on(0, () => lasting(f, () => f.loft(c, [0, 0, 0], [[-.1, .005, .018, .02], [-.03, -.004, .046, .044], [.07, .0, .052, .05], [.12, .01, .034, .034]], { round: 8 }))).on(b.TAIL[0], () => lasting(f, () => { for (let k = -2; k <= 2; k++) f.blade(d, [.02, .003 * Math.abs(k), k * .008], [-.15 + Math.abs(k) * .012, 0, k * .038], .024, .7) }))
  t.on(b.HEAD, () => { f.mark('mouth', [.13, .0, 0]); lasting(f, () => f.ball(c, [.012, .012, 0], [.045, .04, .038], { round: 7 }).horn(beak, [[.035, .012, 0], [.09, .012, 0], [.13, -.004, 0]], .02, { round: 5 })); f.both(() => f.ball(lamp(0xd8a848), [.036, .024, .028], [.008, .009, .007], { round: 4 })) }).on(b.JAW, () => f.horn(beak, [[.03, -.006, 0], [.105, -.01, 0]], .013, { round: 4 }))
  t.pair([b.HIND[0][0], b.HIND[1][0]], () => f.horn(plain(0x3a3430), [[0, 0, 0], [-.035, -.03, 0], [-.01, -.06, 0]], .009, { round: 4 })); lasting(f, () => pinions(t, c, d, .13, 3, .016))
  f.sorts([1, 4], () => t.on(0, () => f.loft(w.feather(0x8d8a88), [0, .006, 0], [[-.04, -.002, .046, .045], [.05, .0, .05, .051], [.1, .01, .036, .036]], { round: 7 })))
  f.sorts([2], () => t.on(b.HEAD, () => f.at([.135, -.012, 0], [.4, 0, .6], () => f.rod(w.gold, [0, -.006, 0], .028, .028, .012, { round: 7, turn: [0, 0, PI / 2] }))))
  f.sorts([3], () => t.on(b.HEAD, () => { f.blade(d, [-.01, .045, 0], [-.08, .085, .012], .014, .5); f.blade(d, [-.02, .04, 0], [-.09, .06, -.014], .014, .5) }))
  f.rank(1, () => t.on(b.CHEST, () => { f.hoop(RED, [.05, .015, 0], .046, .014, { round: 6, turn: AHEAD }); f.blade(RED, [.03, .06, 0], [-.12, .085, .02], .034, .55) }))
  f.rank(2, () => t.on(b.HEAD, () => { f.horn(w.steel, [[.05, .017, 0], [.1, .017, 0], [.155, -.012, 0]], .023, { round: 5 }); f.ball(old, [.008, .02, 0], [.046, .038, .038], { round: 6, from: .5 }) }))
  f.rank(3, () => t.pair([b.HEAD, b.HEAD], () => f.blade(w.gold, [.0, .035, .034], [-.07, .1, .06], .028, .5)).pair([b.HIND[0][0], b.HIND[1][0]], () => f.horn(w.steel, [[-.02, -.05, 0], [.05, -.085, 0]], .013, { round: 4 })))
}), tall: .2, fine: .75 }

/** Stones on her breast throw spells back. */
export const WYVERN: Creature = { high: .36, long: .4, neck: { at: [.16, .05, 0], parts: 4, long: .125, up: .85 }, tail: { at: [-.15, 0, 0], parts: 5, long: .165, up: -.12 }, hind: { at: [0, -.05, .1], foot: [.02, .14], a: .19, b: .19, c: .1 }, wing: { at: [.02, .09, .08], parts: [.32, .4, .48], beat: .55, often: 1 }, flies: true, blows: ['dive', 'bite', 'claw'], cast: 'breath' }
const wyvern = beast('wyvern', WYVERN, t => {
  const c = w.scale(0xc0a884, 0x565a6a), d = w.scale(0x484c5c), web = leather(0x8a5148, 0x5c3a3a), horn = bone(0xd6c6a2), ward = gem(0x7f9cc0), { f, b } = t
  t.trunk(c, [.115, .1], [.13, .115], [.16, .135], { brisket: .18, rump: .16 }).neck(c, .105, .062, { sink: .08 }).skull('dragon', d, .8, { eye: amber, horn }).legs('hind', c, [.07, .04, .028], 'talon')
  t.tail(d, .092, .028, (g, l) => { for (const roll of [0, PI / 2]) g.plate(horn, [-l * .8, 0, 0], [[-.24, 0], [-.05, .07], [.06, 0], [-.05, -.07]], .022, { sharp: true, turn: [0, 0, roll] }) }).leathery(web, d, { deep: .5 }).ridge(horn, 'spike', .11, .155, .085)
  // Belly plates, and the harness with the stones.
  t.on(b.CHEST, () => { f.middle(() => { for (let k = 0; k < 3; k++) f.ball(horn, [.14 - k * .1, -.1 - k * .012, 0], [.07, .05, .085 + k * .004], { round: 8, to: .55 }) }); f.hoop(leather(0x3c2c28), [.06, .0, 0], .153, .014, { round: 12, turn: AHEAD, tall: 1.5 }); f.gem(ward, [.2, -.02, 0], .034, .09, { turn: [0, -PI / 2, 0], foot: .4, tip: .4 }); f.both(() => f.gem(ward, [.12, .02, .118], .026, .07, { turn: [0, 0, -PI / 2], foot: .4, tip: .4 })) })
  f.sorts([1, 3], () => t.on(0, () => { for (let k = 0; k < 3; k++) f.loft(w.scale(0x37394a), [.02 + k * .11, .012, 0], [[-.025, 0, .12, .1], [.025, 0, .125, .105]], { round: 9 }) }))
  f.sorts([2], () => t.on(b.CHEST, () => { for (let k = 0; k < 2; k++) f.pipe(bark, [-.14 - k * .03, .14, .06 - k * .1], .009, .008, .22, 4) }))
  f.rank(1, () => { collar(t, .06, .1, leather(0x4a3024), old, { many: 6 }); t.on(b.HEAD, () => f.block(RED, [.0, .115, 0], [.03, .02, .15], { edge: .2 })) })
  f.rank(2, () => t.on(b.HEAD, () => f.ball(old, [.06, .05, 0], [.13, .06, .075], { round: 9, from: .45, turn: [0, -.3, 0] })).on(b.CHEST, () => f.ball(old, [.05, -.0, 0], [.17, .155, .145], { round: 11, from: .1, to: .62, turn: [0, .5, 0] })))
  f.rank(3, () => t.pair([b.WING[0][0], b.WING[1][0]], () => f.hoop(w.gold, [0, 0, .2], .042, .014, { round: 8, turn: [0, 0, PI / 2] })).on(0, () => { f.both(() => f.drape(RED, [.12, .09, .11], .24, .2, { turn: [PI / 2, .2, 0], folds: 1, deep: .014, tails: 2 })) }))
})

const GRIFFON: Creature = { high: .42, long: .42, neck: { at: [.13, .07, 0], parts: 2, long: .115, up: .8 }, tail: { at: [-.2, .04, 0], parts: 4, long: .13, up: -.05 }, front: { at: [.03, -.05, .085], foot: [.5, .1], a: .15, b: .15, c: .06 }, hind: { at: [-.04, -.04, .09], foot: [-.05, .11], a: .17, b: .17, c: .1 }, wing: { at: [.03, .1, .09], parts: [.34, .42, .36], beat: .6, often: 1 }, flies: true, blows: ['dive', 'peck', 'claw'], cast: 'howl', seat: [.02, .125, 0] }
const cloudlancer = mounted('cloudlancer', {
  steed: GRIFFON, rider: { ...HUMAN, carry: 'spear', grip: -.17, train: [0, -.3, 0] }, size: .7, at: [0, .03, 0], man: { idle: 'guard', walk: 'guard', run: 'guard' },
  animal: t => {
    const c = fur(0x9a7a56, 0x7a5e46), q = w.feather(0x8a6f55, 0x6a5342), tip = w.feather(0x4a3b36), white = w.feather(0xd8ccb4, 0xeee4d0), { f, b } = t
    t.trunk(c, [.125, .1], [.12, .1], [.15, .125], { brisket: .16, rump: .18 }).neck(white, .125, .085, { sink: .07 }).bird('eagle', white, .95, { crest: tip, beak: plain(0xc8963c) })
    t.on(b.CHEST, () => { f.tufts(white, [.1, .05, 0], .115, 11, .1, { turn: [0, PI / 2 + .5, 0], droop: .72, wide: 1.2 }) }).legs('front', plain(0xb08a48, 0x9a7a56), [.045, .028, .02], 'talon').legs('hind', c, [.068, .036, .027]).tail(c, .026, .018, (g, l) => g.tufts(tip, [-l * .8, 0, 0], .025, 6, .11, { turn: [0, PI / 2, 0], wide: 1.1, droop: .8 }))
    t.feathered(q, tip, { deep: .34, many: 4 }).saddle(leather(0x4a3228), RED, .12, .135)
    f.rank(1, () => t.on(b.CHEST, () => f.hoop(w.brass, [.12, .02, 0], .135, .016, { round: 11, turn: AHEAD })))
    f.rank(2, () => t.on(b.CHEST, () => f.ball(w.steel, [.05, -.01, 0], [.165, .15, .14], { round: 10, to: .52, turn: [0, .55, 0] })).on(b.HEAD, () => f.ball(w.steel, [.02, .035, 0], [.1, .075, .085], { round: 9, from: .5, turn: [0, -.25, 0] })))
  },
  person: t => {
    const { f } = t, mail = w.metal(0x7e858e)
    t.torso(mail).arms(mail).legs(cloth(0x4a4038)).cuirass(w.steel, w.brass, { back: false }).pauldrons(w.steel, w.brass, 'round', 1.1).boots(w.black).helmet(w.steel, 'winged', w.brass).human(skin(w.TAN)).cape(RED, { wide: .36, long: .3, tails: 3 })
    // A long lance under the arm, and the horn that calls the others.
    t.spear(w.steel, { long: .95, back: .46, kind: 'lance', shaft: w.wood(0x9a7a52), size: .9 }).on(PROP, () => guidon(f, RED, .72, [.15, .3])).on(HIPS, () => f.bent(w.ivory, [[-.02, .06, -.16], [.06, .0, -.2], [.16, .02, -.21], [.2, .1, -.2]], [.014, .022, .034, .046], { round: 7 }))
    f.rank(3, () => t.on(HEAD, () => f.horn(RED, [[-.02, .36, 0], [-.07, .52, 0], [-.2, .55, 0], [-.33, .4, 0]], .055, { flat: .7 })).pair(ARM, () => f.hoop(w.gold, [0, -.01, .012], .112, .016, { round: 10, turn: [0, 0, .3] })))
  },
}) as Model
cloudlancer.tall = .98

// ---- on many legs ------------------------------------------------------------------------------------------------------------
const brood = (t: Shell, grown: boolean) => {
  const c = fur(0x5a4840, 0x46383a), d = fur(0x7a5c48, 0x5c4644), joint = fur(0xb08a5a), silk = w.paper(0xd8cdb6, 0xe8dfcb), { f, b } = t, s = grown ? 1 : .86
  t.on(0, () => { f.ball(c, [.02, 0, 0], [.14, .085, .115], { round: 10 }); f.middle(() => f.tufts(d, [.0, .05, 0], .07, 9, .06, { droop: .35 })) })
  t.on(4, () => { f.ball(d, [-.17 * s, .06, 0], [.24 * s, .18 * s, .2 * s], { round: 13 }); f.middle(() => f.tufts(c, [-.32 * s, .07, 0], .1, 9, .09, { turn: [0, PI / 2, 0], droop: .5 })) })
  t.on(1, () => { f.mark('mouth', [.14, -.03, 0]); f.ball(c, [.03, .01, 0], [.095, .075, .09], { round: 9 }) }).legs(c, .027, .017, joint).eyes(lamp(0xd8502c), [[.105, .035, .026], [.09, .058, .048], [.112, .008, .046]], .017)
  t.fangs(bone(0x2c2222), [.1, -.03, .034], .115, .028); t.pair(b.JAW, () => f.ball(c, [.1, -.02, .034], [.034, .04, .028], { round: 7 }))
  if (!grown) { t.on(4, () => f.ball(fur(0xb08a5a), [-.17 * s, .1, 0], [.13, .16, .11], { round: 9, from: .55 })); return }
  // Two bundles of silk ride on her back. Little legs are already coming out of them.
  t.on(4, () => f.both(side => { const x = side ? -.12 : -.24; f.ball(silk, [x, .2, .085], [.115, .1, .095], { round: 10, turn: [.4, .2, 0] }); f.middle(() => { f.hoop(silk, [x, .2, .085], .108, .01, { round: 9, turn: [.6, .5, 0] }); for (let k = 0; k < 4; k++) { const a = k * 1.25 + (side ? .5 : 0); f.bent(c, [[x + Math.cos(a) * .08, .25, .085 + Math.sin(a) * .07], [x + Math.cos(a) * .13, .325, .085 + Math.sin(a) * .12], [x + Math.cos(a) * .17, .26, .085 + Math.sin(a) * .16]], [.011, .009, .004], { round: 4 }) } }) }))
  f.sorts([0, 3], () => t.on(4, () => { for (let k = 0; k < 3; k++) f.ball(fur(0xb8925e), [-.09 - k * .1, .06, 0], [.024, .185 - k * .012, .205 - k * .012], { round: 9 }) }))
  f.sorts([2], () => t.on(4, () => { f.ball(bone(w.BONE), [-.36, .14, 0], [.05, .055, .05], { round: 8 }); f.both(() => f.ball(inky, [-.4, .145, .02], [.014, .016, .014], { round: 5 })) }))
  f.rank(1, () => t.on(4, () => f.hoop(RED, [-.02, .035, 0], .1, .022, { round: 9, turn: AHEAD })))
  f.rank(2, () => { t.on(0, () => { f.ball(old, [.03, .015, 0], [.15, .1, .125], { round: 10, from: .55 }); for (let k = 0; k < 2; k++) f.horn(old, [[.09 - k * .1, .1, 0], [.07 - k * .1, .19, 0]], .02, { round: 5 }) }); for (const k of [0, 1]) t.pair([b.LEG(k, 0), b.LEG(k, 1)], () => f.horn(old, [[0, -.28, 0], [.0, -.36, .05]], .026, { round: 5 })) })
  f.rank(3, () => t.on(b.JAW[0], () => f.hoop(w.gold, [.13, -.05, .034], .024, .008, { round: 6 })).on(4, () => pennant(f, w.oak, RED, [-.1, .23, 0], .42, [.2, .24], w.gold)))
}
const legs = (at: number, k: number) => [[.13, .43, .36], [.05, .19, .49], [-.03, -.13, .5], [-.1, -.42, .4]].map(([x, fx, fz]) => ({ at: [x, 0, at] as Vec, foot: [fx * k, fz * k] as const, a: .29 * k, b: .34 * k }))
const spider = { ...crawler('spider', { high: .26, head: [.16, 0, 0], belly: [-.11, .02, 0], legs: legs(.08, 1), blow: 'fangs' }, t => brood(t, true)), tall: .52 }
const spiderling: Model = { ...crawler('spider:young', { high: .26, head: [.16, 0, 0], belly: [-.1, .0, 0], legs: legs(.08, .92), blow: 'fangs' }, t => brood(t, false)), fine: .7 }

/** Arrows slide off: two hard shells with a seam, and a horn to push with. */
const scarab: Model = { ...crawler('scarab', { high: .12, head: [.17, -.01, 0], belly: [-.03, 0, 0], legs: [[.09, .2, .23], [-.01, .02, .28], [-.1, -.2, .25]].map(([x, fx, fz]) => ({ at: [x, -.01, .08] as Vec, foot: [fx, fz] as const, a: .11, b: .14 })), blow: 'shove' }, t => {
  const shell = w.polished(0x3c342e, 0x84683c), c = w.metal(0x4a3c34, 0x6e5638), leg = iron(0x342c2c), { f, b } = t
  t.on(4, () => { f.both(() => { f.ball(shell, [-.1, .035, .045], [.2, .125, .115], { round: 11, from: .3, turn: [-.12, .06, 0] }); f.fine(() => f.bent(w.metal(0x2a2422), [[.05, .105, .07], [-.02, .139, .08], [-.12, .147, .08], [-.21, .112, .072]], .007, { round: 3 })) }); f.ball(leg, [-.09, .0, 0], [.19, .06, .12], { round: 8 }) })
  t.on(0, () => f.ball(c, [.095, .035, 0], [.095, .1, .145], { round: 10, from: .25 }))
  t.on(1, () => { f.ball(c, [.015, .0, 0], [.07, .055, .075], { round: 8 }); f.both(() => f.ball(inky, [.04, .015, .058], [.02, .02, .02], { round: 5 })) })
  lasting(f, () => t.c.legs.forEach(({ a, b: low }, k) => { t.pair([b.LEG(k, 0), b.LEG(k, 1)], () => f.turned(leg, [0, 0, 0], [[.013, -a], [.021, -a * .5], [.012, .008]], { round: 5, crease: 2 })); t.pair([b.LEG(k, 0) + 1, b.LEG(k, 1) + 1], () => f.turned(leg, [0, 0, 0], [[.004, -low], [.013, -low * .3], [.012, .008]], { round: 5, crease: 2 })) }))
  f.sorts([0, 2], () => t.on(1, () => f.horn(c, [[.05, .02, 0], [.13, .06, 0], [.17, .15, 0], [.15, .24, 0]], .03, { round: 6 })))
  f.sorts([1, 4], () => t.on(1, () => f.both(() => { f.horn(c, [[.06, -.01, .03], [.15, .0, .095], [.24, .01, .06], [.26, .015, .015]], .024, { round: 5 }); f.horn(c, [[.16, .0, .09], [.17, .005, .04]], .012, { round: 4 }) })))
  f.sorts([3], () => { t.on(1, () => f.both(() => { f.bent(leg, [[.05, .03, .04], [.13, .08, .09], [.17, .06, .15]], [.007, .006, .012], { round: 4 }) })).on(4, () => { for (let k = 0; k < 3; k++) f.both(() => f.ball(w.metal(0xb08a4a), [-.02 - k * .09, .15 - k * .022, .06 + (k % 2) * .03], [.022, .012, .022], { round: 6 })) }) })
  f.rank(1, () => t.on(4, () => f.block(RED, [-.05, .148, 0], [.055, .03, .16], { edge: .3 })))
  f.rank(2, () => t.on(4, () => f.middle(() => f.both(() => { for (let k = 0; k < 3; k++) f.horn(w.steel, [[.02 - k * .09, .125 - k * .012, .075], [-.0 - k * .1, .205 - k * .02, .1]], .018, { round: 4 }) }))))
  f.rank(3, () => t.on(0, () => f.hoop(w.gold, [.03, .03, 0], .135, .012, { round: 10, turn: AHEAD })).on(4, () => pennant(f, w.oak, RED, [-.16, .13, 0], .24, [.12, .14], w.gold)))
}), tall: .35, fine: .75 }

// ---- soft ones -----------------------------------------------------------------------------------------------------------------
const slime_ = blob({ r: .27, tall: .42 })
/** Whatever it has crept over is still in it. */
const slimelet: Model = { name: 'slime', rig: slime_, tall: .42, fine: .75, build: f => {
  const s = slime(0x51475f, 0x8b7d98), dark = plain(0x221b28), white = plain(0xe6dfd2)
  // Three domes that run into one another, so that it stays one drop when it sways.
  f.on(BASE).turned(s, [0, 0, 0], [[.31, 0], [.3, .025], [.272, .08], [.246, .15], [.205, .22], [.12, .28], [0, .3]], { round: 18, crease: 2 }); f.on(MID).ball(s, [0, .035, 0], [.232, .19, .232], { round: 17 }); f.on(TOP).ball(s, [-.01, -.0, 0], [.15, .125, .15], { round: 13 }); f.on(CREST).ball(s, [-.02, -.005, 0], [.06, .055, .06], { round: 7 })
  f.on(MID).both(() => lasting(f, () => f.ball(white, [.176, .085, .08], [.045, .056, .046], { round: 8 }).ball(dark, [.213, .085, .078], [.018, .034, .024], { round: 6 }))); f.ball(dark, [.226, -.005, 0], [.02, .026, .055], { round: 6 })
  f.both(side => f.on(SLAP[side]).ball(s, [-.02, -.05, 0], [.075, .06, .07], { round: 7 }))
  f.sorts([0], () => { f.on(MID); f.ball(bone(w.BONE), [-.13, .13, .07], [.085, .08, .07], { round: 8 }); f.both(() => f.ball(inky, [-.195, .145, .095], [.018, .022, .02], { round: 5 })) })
  f.sorts([1], () => { f.on(MID); f.at([-.08, .1, .02], [2.4, 1.0, 0], () => { f.pipe(w.hide, [.1, 0, 0], .016, .016, .12, 5); f.block(w.brass, [.1, 0, 0], [.024, .026, .13], { edge: .2 }); f.ball(w.brass, [.235, 0, 0], [.024, .024, .024], { round: 5 }) }) })
  f.sorts([2, 4], () => { f.on(TOP); for (let k = 0; k < 3; k++) { const a = k * 2.1; f.blade(w.leaf(0x9a7a42), [Math.cos(a) * .03, .125, Math.sin(a) * .03], [Math.cos(a) * .15, .1, Math.sin(a) * .15], .06, .5) } })
  f.sorts([3], () => { f.on(MID); f.at([-.12, .1, .08], [2.6, .8, 0], () => { f.pipe(bark, [0, 0, 0], .01, .009, .24, 4); sides(f, z => f.blade(w.feather(0xcab890), [.24, 0, .004 * z], [.15, 0, .045 * z], .022, .4)) }) })
  f.rank(1, () => f.on(BASE).hoop(RED, [0, .16, 0], .258, .02, { round: 15 })); f.rank(2, () => { f.on(TOP).turned(old, [-.01, .04, 0], [[.15, -.01], [.148, .025], [.11, .085], [0, .115]], { round: 9 }); thorn(f, old, [-.01, .145, 0], .085, .024) })
  f.rank(3, () => { f.on(TOP).both(() => f.horn(w.gold, [[-.01, .06, .13], [-.01, .1, .2], [.02, .17, .19]], .026, { round: 5 })) })
} }

const mud = blob({ r: .31, tall: .5, arm: [.1, .26, .36] })
const mudling: Model = { name: 'mudling', rig: mud, tall: .6, build: f => {
  const s = wet(0x54402f, 0x7a6048), dry = rock(0x8a7156), dark = plain(0x211812), stone = rock(0x8c8880)
  f.on(BASE).turned(s, [0, 0, 0], [[.4, 0], [.36, .035], [.3, .1], [.29, .2], [.2, .29], [0, .31]], { round: 13, crease: 2 }); f.on(MID).ball(s, [0, .06, 0], [.27, .22, .29], { round: 12 }); f.on(TOP).ball(s, [.02, .01, 0], [.19, .14, .2], { round: 10 })
  // A brow of dried mud, a hole for a mouth, two pale eyes.
  f.on(TOP).ball(dry, [.0, .055, 0], [.19, .1, .205], { round: 9, from: .5 }); f.both(() => { f.ball(dark, [.165, .0, .075], [.03, .04, .045], { round: 7 }); f.ball(lamp(0xe8d8a0), [.188, .0, .072], [.014, .018, .018], { round: 5 }) }); f.on(MID).ball(dark, [.245, .035, 0], [.04, .055, .11], { round: 8 })
  f.middle(() => { for (const z of [-.05, .03, .07]) f.horn(dry, [[.262, .085, z], [.27, .035, z]], .018, { round: 4 }) })
  f.both(side => { f.on(SLAP[side]).ball(s, [.02, -.02, 0], [.12, .1, .11], { round: 9 }); f.bent(s, [[-.1, .02, -.14], [-.02, .02, -.04], [.02, 0, 0]], [.085, .07, .07], { round: 7 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(s, [[.08, -.02, k * .06], [.16, -.06, k * .075]], .036, { round: 5 }) }) })
  f.middle(() => { f.on(BASE).rock(stone, [.2, .1, .22], [.08, .06, .07], 3, { fine: 0 }); f.rock(stone, [-.26, .13, -.1], [.09, .07, .08], 5, { fine: 0 }) }); f.on(MID).rock(stone, [-.2, .12, .12], [.1, .08, .09], 7, { fine: 0 })
  f.sorts([0, 3], () => { f.on(TOP).tufts(w.leaf(0x8f8650), [-.02, .12, 0], .05, 7, .12, { droop: -.35, wide: .8 }) }); f.sorts([1], () => { f.on(TOP).bent(bark, [[-.05, .1, .02], [-.09, .24, .04], [-.04, .36, .07]], [.022, .016, .008], { round: 5 }); f.bent(bark, [[-.085, .22, .04], [-.16, .29, .0]], [.012, .006], { round: 4 }) })
  f.sorts([2], () => { f.on(MID).turned(leather(0x4a382c), [-.16, .2, -.1], [[.055, 0], [.05, .1], [.06, .16], [.05, .16], [.04, .08]], { round: 8, turn: [0, .5, -.4] }) }); f.sorts([4], () => { f.on(MID).ball(bone(w.BONE), [-.2, .16, -.1], [.075, .075, .07], { round: 8 }); f.both(() => f.ball(inky, [-.27, .17, -.075], [.018, .02, .018], { round: 5 })) })
  f.rank(1, () => { f.on(BASE).hoop(RED, [0, .215, 0], .285, .024, { round: 12 }) }); f.rank(2, () => { f.on(TOP).turned(old, [-.01, .07, 0], [[.2, -.01], [.205, .0], [.15, .11], [0, .15]], { round: 10 }); f.hoop(black, [-.01, .075, 0], .2, .014, { round: 10 }) })
  f.rank(3, () => { f.on(MID); pennant(f, w.oak, RED, [-.17, .12, 0], .52, [.22, .26], w.gold, .06) })
} }

const spark = blob({ r: .19, tall: .46, arm: [.05, .24, .25] })
const emberling: Model = { name: 'emberling', rig: spark, tall: .62, build: f => {
  const hot = ember(0x8a3a10), tongue = lamp(0xb8561c, 0xd89838), core = lamp(0xe0b868), coal = rock(0x35302f), dark = plain(0x2a1510)
  f.on(BASE); for (let k = 0; k < 6; k++) { const a = k * 1.05; f.rock(coal, [Math.cos(a) * .125, .05, Math.sin(a) * .125], [.075, .055, .07], k + 2, { fine: 0 }) } f.ball(hot, [0, .13, 0], [.155, .13, .155], { round: 10 })
  f.on(MID).ball(hot, [0, .03, 0], [.165, .15, .165], { round: 10 }); f.on(TOP).turned(tongue, [0, -.06, 0], [[.12, 0], [.125, .06], [.08, .15], [.035, .23]], { round: 8, crease: 2 })
  // Flames that lick upwards all round, the highest at the back of its head.
  f.on(TOP); for (let k = 0; k < 6; k++) { const a = k * 1.047 + .3, r = .085, h = .13 + (k * 5 % 4) * .035; f.horn(tongue, [[Math.cos(a) * r, -.02, Math.sin(a) * r], [Math.cos(a) * r * 1.5, h * .55, Math.sin(a) * r * 1.5], [Math.cos(a) * r * .9 - .03, h * 1.2, Math.sin(a) * r * .9]], .05, { round: 5 }) }
  f.on(CREST).horn(tongue, [[.02, -.02, 0], [-.01, .06, 0], [-.07, .13, 0]], .055, { round: 6 })
  f.on(MID).both(() => lasting(f, () => f.ball(dark, [.144, .06, .06], [.028, .045, .032], { round: 6 }))); f.ball(dark, [.152, -.02, 0], [.022, .024, .05], { round: 6 })
  f.both(side => { f.on(SLAP[side]).ball(hot, [0, 0, 0], [.055, .05, .05], { round: 7 }); f.horn(tongue, [[0, .02, 0], [-.02, .09, .02], [-.05, .14, .02]], .034, { round: 5 }) }); f.on(CORE).ball(core, [.0, 0, 0], [.05, .05, .05], { round: 5 })
  f.sorts([0, 3], () => { f.on(BASE); f.at([-.02, .1, .1], [.6, .25, 0], () => f.pipe(coal, [-.18, 0, 0], .04, .035, .34, 6)) }); f.sorts([1], () => { f.on(TOP).both(() => f.horn(coal, [[.03, .06, .08], [.05, .15, .13], [.1, .2, .12]], .032, { round: 5 })) }); f.sorts([2], () => { f.on(MID).rock(coal, [-.1, .09, 0], [.1, .1, .11], 9, { fine: 0 }) })
  f.rank(1, () => { f.on(BASE).hoop(black, [0, .15, 0], .165, .022, { round: 10 }) }); f.rank(2, () => { f.on(MID); f.both(() => f.hoop(black, [0, .0, 0], .168, .015, { round: 10, turn: [.8, 0, PI / 2] })); f.on(BASE).turned(black, [0, .0, 0], [[.18, .0], [.2, .06], [.19, .07]], { round: 9 }) })
  f.rank(3, () => { f.on(MID).around(5, .17, ([x, , z]) => f.horn(w.gold, [[x, .08, z], [x * 1.35, .17, z * 1.35]], .022, { round: 5 })) })
} }

// ---- the giants ------------------------------------------------------------------------------------------------------------------
/** Boulders that hold together by an old word. It is written across his chest and his back. */
const golem = { ...figure('golem', { carry: 'fists', gait: 'stomp', hip: .54, wide: .2, thigh: .23, shin: .2, ankle: .1, waist: .12, shoulder: [0, .4, .45], neck: [.24, .33, 0], arm: .35, fore: .36, hunch: .18, feet: [.27, .2] }, t => {
  const { f } = t, s = rock(0x7c7872, 0x9d988e), d = rock(0x5f5c5a, 0x77736d), rune = lamp(0xd0943c)
  t.on(HIPS, () => { f.rock(d, [0, .02, 0], [.21, .17, .28], 4) })
  t.on(CHEST, () => {
    f.rock(s, [.04, .18, 0], [.3, .27, .4], 11, { rough: .14 }); f.rock(s, [-.1, .4, 0], [.3, .24, .43], 12, { rough: .16 }); f.middle(() => f.both(side => { f.rock(d, [.22, .3, .16], [.13, .13, .16], 15 + side, { fine: 0 }); f.rock(d, [-.24, .14, .2], [.13, .15, .15], 18 + side, { fine: 0 }) }))
    // The word: a ring and three strokes.
    f.at([-.375, .36, 0], [0, -.2, 0], () => { f.hoop(rune, [0, 0, 0], .12, .013, { round: 12, turn: AHEAD }); f.block(rune, [0, .0, 0], [.022, .3, .024], { edge: 0 }); f.both(() => f.block(rune, [0, .02, .055], [.022, .12, .02], { edge: 0, turn: [0, 0, .7] })) }); f.at([.345, .16, 0], [0, .1, 0], () => { f.block(rune, [0, 0, 0], [.02, .2, .022], { edge: 0 }); f.both(() => f.block(rune, [0, .02, .045], [.02, .1, .018], { edge: 0, turn: [0, 0, .7] })) })
  })
  t.on(HEAD, () => { f.rock(s, [.03, .12, 0], [.15, .13, .15], 21, { rough: .12 }); f.block(d, [.12, .17, 0], [.1, .06, .25], { edge: .2, turn: [0, -.12, 0] }); f.both(() => f.ball(rune, [.165, .118, .06], [.02, .018, .03], { round: 6 })) }).on(JAW, () => f.block(d, [.085, .02, 0], [.17, .08, .2], { edge: .25, taper: [.9, 1.1] }))
  t.pair(ARM, (_, side) => { f.rock(s, [0, .06, .04], [.24, .2, .23], 31 + side, { rough: .16 }); f.rock(d, [0, -.18, 0], [.12, .17, .13], 33 + side, { fine: 0 }) })
  t.pair(HAND, (_, side) => { f.rock(s, [.01, -.17, 0], [.17, .2, .18], 41 + side, { rough: .14 }); f.rock(s, [.03, -.37, 0], [.19, .14, .19], 43 + side, { rough: .14 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.rock(d, [.16, -.4, k * .1], [.07, .07, .055], 45 + k, { fine: 0 }) }) })
  t.pair(LEG, (_, side) => f.rock(d, [0, -.11, 0], [.15, .16, .15], 51 + side, { fine: 0 })).pair(SHIN, (_, side) => f.rock(s, [0, -.1, 0], [.16, .16, .16], 53 + side, { rough: .15 })).pair(FOOT, () => { f.block(d, [.05, -.045, 0], [.36, .12, .28], { edge: .22, taper: [.78, .82], lean: [-.02, 0] }); f.middle(() => { for (let k = -1; k <= 1; k++) f.block(s, [.22, -.06, k * .085], [.09, .075, .075], { edge: .3 }) }) })
  f.sorts([0, 3], () => t.on(CHEST, () => { for (const [x, z, h, r, lean] of [[-.14, .1, .34, .06, .2], [-.2, .0, .26, .05, .5], [-.08, -.06, .22, .045, -.1], [-.2, .2, .2, .04, .5]]) f.gem(gem(0x9a8fa6, 0xc8bccb), [x, .56, z], r, h, { turn: [0, lean, z * 2.4], tip: .35, foot: 0 }) }))
  f.sorts([1, 4], () => { t.on(CHEST, () => { f.ball(fur(0x6f6a48, 0x8a8258), [-.12, .47, .06], [.23, .19, .3], { round: 10, from: .58 }); f.middle(() => f.tufts(w.leaf(0x8a8252), [-.15, .62, .1], .05, 7, .14, { droop: .1, wide: .8 })) }).on(ARM[0], () => f.ball(fur(0x6f6a48, 0x8a8258), [0, .12, .04], [.2, .15, .2], { round: 8, from: .6 })) })
  // Somebody has tried it with a sword before.
  f.sorts([2], () => t.on(CHEST, () => { f.at([-.2, .5, .16], [.5, 1.05, 0], () => { f.pipe(w.rust, [0, 0, 0], .02, .02, .26, 4); f.block(w.rust, [.27, 0, 0], [.035, .04, .2], { edge: .2 }); f.pipe(w.hide, [.28, 0, 0], .018, .018, .14, 6); f.ball(w.brass, [.43, 0, 0], [.03, .03, .03], { round: 6 }) }); f.at([-.26, .42, -.16], [-.4, .9, 0], () => { f.pipe(bark, [0, 0, 0], .012, .011, .3, 5); sides(f, z => f.blade(w.feather(0xcab890), [.3, 0, .004 * z], [.2, 0, .045 * z], .02, .4)) }) }))
  f.rank(1, () => t.pair(HAND, () => { f.hoop(black, [0, -.13, 0], .185, .03, { round: 11, tall: 1.5 }); f.hoop(black, [0, -.25, 0], .19, .024, { round: 11, tall: 1.5 }) }).on(HIPS, () => f.drape(RED, [-.22, .08, 0], .3, .34, { folds: 2, deep: .02, tails: 3 })))
  f.rank(2, () => t.pair(ARM, () => { f.ball(black, [0, .08, .05], [.265, .21, .25], { round: 11, from: .55, turn: [0, 0, .25] }); for (let k = -1; k <= 1; k++) f.horn(old, [[k * .12, .24, .1], [k * .17, .41, .2]], .045, { round: 6 }) }).on(JAW, () => f.block(black, [.1, .015, 0], [.17, .06, .23], { edge: .2 })))
  f.rank(3, () => t.pair(HAND, () => f.hoop(w.gold, [0, -.19, 0], .195, .016, { round: 11 })).on(CHEST, () => f.both(() => pennant(f, w.oak, RED, [-.3, .42, .2], .72, [.24, .42], w.gold, .2))))
}), tall: 1.62 }

/** Mud that has been baked by the fire inside it. */
const magmabrute = { ...figure('magmabrute', { carry: 'claws', gait: 'stomp', hip: .58, wide: .19, thigh: .25, shin: .22, ankle: .1, waist: .13, shoulder: [0, .44, .47], neck: [.22, .38, 0], arm: .36, fore: .4, hunch: .22, feet: [.28, .2] }, t => {
  const { f } = t, hot = ember(0x7c3410), crust = rock(0x453b38, 0x5a4e47), clay = rock(0x6a5442, 0x80664e), tongue = lamp(0xb8561c, 0xd89838), glow = lamp(0xe0aa50)
  t.on(HIPS, () => { f.ball(hot, [0, .04, 0], [.2, .17, .25], { round: 10 }); f.both(side => f.rock(clay, [.02, -.02, .15], [.18, .15, .13], 3 + side, { fine: 0 })) })
  t.on(CHEST, () => {
    f.ball(hot, [0, .22, 0], [.29, .33, .4], { round: 14 }); f.mark('glow', [.25, .2, 0])
    // Plates of crust with the fire showing between them.
    f.rock(crust, [-.17, .38, 0], [.24, .25, .3], 6, { rough: .15 }); f.rock(crust, [-.21, .1, 0], [.15, .13, .2], 7, { fine: 0 }); f.both(side => { f.rock(crust, [.17, .36, .17], [.17, .14, .16], 8 + side, { rough: .16 }); f.rock(crust, [.2, .1, .13], [.12, .1, .12], 10 + side, { fine: 0 }); f.rock(crust, [-.04, .18, .32], [.19, .15, .12], 12 + side, { fine: 0 }); f.rock(crust, [-.13, .36, .3], [.17, .18, .15], 14 + side, { fine: 0 }) })
    // Flames along the back, like a mane.
    for (let k = 0; k < 5; k++) { const u = k / 4, y = .66 - u * u * .34, x = -.18 - u * .16, h = .27 - u * .1; f.horn(tongue, [[x, y - .06, (k % 2 - .5) * .1], [x - .1, y + h * .5, (k % 2 - .5) * .14], [x - .2, y + h, (k % 2 - .5) * .06]], .075 - u * .02, { round: 6 }) }
  })
  t.on(HEAD, () => { f.mark('mouth', [.17, .06, 0]); f.ball(hot, [.02, .12, 0], [.14, .13, .14], { round: 10 }); f.rock(crust, [.0, .19, 0], [.17, .1, .17], 17, { rough: .12 }); f.block(crust, [.12, .18, 0], [.1, .055, .23], { edge: .2, turn: [0, -.2, 0] }); f.both(() => { f.ball(glow, [.145, .125, .058], [.02, .018, .03], { round: 6 }); f.horn(crust, [[-.02, .24, .1], [-.05, .36, .19], [.02, .46, .22]], .05, { round: 6 }) }); for (let k = -1; k <= 1; k++) f.horn(tongue, [[-.06, .24, k * .06], [-.1, .36, k * .08], [-.18, .46 - Math.abs(k) * .05, k * .06]], .05, { round: 5 }) }).on(JAW, () => { f.rock(crust, [.08, .01, 0], [.13, .06, .12], 19, { fine: 0 }); f.middle(() => f.both(() => f.horn(glow, [[.16, .03, .05], [.17, .085, .055]], .017, { round: 4 }))) })
  t.pair(ARM, (_, side) => { f.ball(hot, [0, -.12, 0], [.115, .24, .12], { round: 9 }); f.rock(crust, [0, .06, .05], [.23, .2, .22], 21 + side, { rough: .17 }); f.rock(crust, [-.03, -.2, .04], [.11, .12, .11], 23 + side, { fine: 0 }) })
  t.pair(HAND, (_, side) => { f.ball(hot, [0, -.18, 0], [.135, .24, .14], { round: 9 }); f.rock(crust, [-.02, -.13, .03], [.16, .15, .16], 25 + side, { rough: .16 }); f.rock(crust, [.02, -.38, 0], [.17, .12, .17], 27 + side, { rough: .15 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(glow, [[.12, -.42, k * .09], [.2, -.5, k * .1], [.17, -.58, k * .09]], .036, { round: 5 }) }) })
  t.pair(LEG, (_, side) => { f.ball(hot, [0, -.1, 0], [.12, .17, .12], { round: 8 }); f.rock(clay, [.03, -.12, .02], [.14, .13, .14], 29 + side, { fine: 0 }) }).pair(SHIN, (_, side) => f.rock(clay, [0, -.1, 0], [.15, .17, .15], 31 + side, { rough: .13 })).pair(FOOT, () => f.block(clay, [.05, -.045, 0], [.36, .12, .29], { edge: .25, taper: [.75, .8], lean: [-.02, 0] }))
  f.sorts([1, 3], () => t.on(CHEST, () => f.middle(() => { f.tufts(w.leaf(0x8a7442), [-.2, .56, .2], .05, 7, .13, { droop: .1, wide: .8 }); f.rock(rock(0x8c8880), [-.26, .3, -.2], [.12, .1, .11], 33, { fine: 0 }) })))
  f.sorts([2], () => t.on(CHEST, () => f.both(() => f.horn(crust, [[-.14, .52, .22], [-.22, .72, .32], [-.2, .84, .32]], .07, { round: 6 }))))
  f.rank(1, () => t.pair(HAND, () => f.hoop(black, [0, -.24, 0], .185, .034, { round: 11, tall: 1.6 })).on(HIPS, () => { f.hoop(black, [0, .02, 0], .26, .03, { round: 12, tall: 1.8 }); f.drape(RED, [.25, .02, 0], .2, .3, { folds: 1, tails: 3 }) }))
  f.rank(2, () => t.pair(ARM, () => { f.ball(black, [0, .08, .06], [.25, .2, .24], { round: 11, from: .55, turn: [0, 0, .25] }); f.horn(old, [[0, .24, .14], [.03, .46, .26]], .055, { round: 6 }) }).on(HEAD, () => f.block(black, [.07, .245, 0], [.17, .05, .2], { edge: .25, turn: [0, -.15, 0] })))
  f.rank(3, () => t.pair(HAND, () => f.hoop(w.gold, [0, -.18, 0], .175, .018, { round: 11 })).on(CHEST, () => f.both(() => f.chain(w.gold, [.2, .42, .3], [.27, .24, .02], .03, .05))).pair([HEAD, HEAD], () => f.hoop(w.gold, [-.05, .35, .182], .04, .014, { round: 8, turn: [0, .5, .3] })))
}), tall: 1.8 }

/** A hill that has stood up: he walks on his knuckles, and what grew on him goes on growing. */
const HULK: Creature = { high: .6, long: .44, neck: { at: [.3, .1, 0], parts: 1, long: .1, up: -.05 }, front: { at: [.1, .22, .42], foot: [.68, .52], a: .42, b: .4, c: .1 }, hind: { at: [-.06, -.1, .2], foot: [-.06, .28], a: .25, b: .23, c: .13 }, gait: 'lumber', blows: ['claws', 'rear', 'claw'], cast: 'howl' }
const mosshulk = { ...beast('mosshulk', HULK, t => {
  const { f, b } = t, hide_ = rock(0x7a6c58, 0x8f7f68), low = rock(0x5f5348, 0x74665a), moss = fur(0x5f5c40, 0x86805a), stone = rock(0x8d8a80), sap = lamp(0xc08a3a), beard = w.leaf(0x7c7650), grass = w.leaf(0x8c8456)
  t.on(0, () => { f.rock(low, [-.02, 0, 0], [.32, .27, .33], 3, { rough: .1 }); f.ball(moss, [-.04, .09, 0], [.34, .25, .33], { round: 11, from: .5 }) })
  t.on(b.CHEST, () => {
    f.rock(hide_, [-.02, .12, 0], [.42, .38, .46], 5, { rough: .1 }); f.ball(moss, [-.08, .2, 0], [.45, .42, .5], { round: 14, from: .52, turn: [0, .16, 0] })
    // Wounds that have closed: amber sap in the cracks.
    f.middle(() => f.both(() => { f.bent(sap, [[.2, .02, .36], [.26, -.08, .3], [.3, -.05, .2]], [.012, .018, .006], { round: 4 }) })); f.middle(() => { f.tufts(grass, [-.12, .58, .12], .08, 8, .17, { droop: -.1, wide: .8 }); f.tufts(grass, [.12, .5, -.24], .06, 7, .14, { droop: .1, wide: .8 }) }); f.rock(stone, [-.32, .42, -.2], [.14, .11, .13], 9, { fine: 0 })
  })
  t.on(b.HEAD, () => { f.mark('mouth', [.28, -.08, 0]); f.rock(hide_, [.05, .03, 0], [.21, .18, .2], 13, { rough: .1 }); f.block(low, [.19, .1, 0], [.12, .07, .32], { edge: .3, turn: [0, -.15, 0] }); f.ball(hide_, [.25, .02, 0], [.07, .055, .06], { round: 7 }); f.both(() => { f.ball(amber, [.235, .055, .085], [.02, .02, .028], { round: 6 }); f.ball(low, [.0, .06, .22], [.05, .09, .05], { round: 7 }) }); f.ball(moss, [-.01, .1, 0], [.22, .16, .21], { round: 10, from: .6 }) })
  t.on(b.JAW, () => { f.ball(low, [.14, -.11, 0], [.16, .08, .17], { round: 9 }); f.both(() => f.horn(w.ivory, [[.24, -.08, .09], [.29, .03, .12]], .028, { round: 6 })); f.middle(() => { for (let k = -2; k <= 2; k++) f.blade(beard, [.22 - Math.abs(k) * .03, -.13, k * .06], [.2 - Math.abs(k) * .05, -.36 + Math.abs(k) * .05, k * .075], .06, .4) }) })
  t.pair([b.FRONT[0][0], b.FRONT[1][0]], (_, side) => { f.rock(hide_, [0, -.0, .02], [.21, .22, .2], 15 + side, { rough: .12 }); f.ball(moss, [-.02, .05, .03], [.23, .2, .22], { round: 9, from: .52, turn: [0, 0, .3] }); f.ball(hide_, [0, -.25, 0], [.13, .24, .13], { round: 9 }) })
  t.pair([b.FRONT[0][1], b.FRONT[1][1]], (_, side) => { f.rock(hide_, [0, -.17, 0], [.17, .26, .18], 17 + side, { rough: .12 }); f.middle(() => { for (let k = 0; k < 4; k++) f.blade(beard, [-.12, -.06 - k * .05, (k - 1.5) * .05], [-.2, -.3 - k * .04, (k - 1.5) * .07], .05, .4) }) })
  t.pair([b.FRONT[0][2], b.FRONT[1][2]], () => { f.mark('claw', [.16, -.05, 0]).mark('wrist', [0, 0, 0]); f.rock(low, [.02, -.02, 0], [.18, .13, .19], 21, { rough: .1 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.rock(low, [.14, -.05, k * .1], [.08, .06, .055], 22 + k, { fine: 0 }) }) })
  t.pair([b.HIND[0][0], b.HIND[1][0]], (_, side) => f.rock(low, [0, -.1, 0], [.17, .2, .16], 25 + side, { rough: .12 })).pair([b.HIND[0][1], b.HIND[1][1]], (_, side) => f.rock(low, [0, -.1, 0], [.13, .16, .13], 27 + side, { fine: 0 })).pair([b.HIND[0][2], b.HIND[1][2]], () => f.block(low, [.08, -.06, 0], [.32, .12, .24], { edge: .3, taper: [.7, .8] }))
  f.sorts([0, 3], () => t.on(b.CHEST, () => { f.bent(bark, [[-.18, .52, 0], [-.21, .7, .02], [-.17, .9, .0], [-.2, 1.04, .02]], [.045, .035, .024, .012], { round: 6 }); for (let k = 0; k < 3; k++) f.turned(w.leaf(0x6c6a48, 0x87825a), [-.19, .68 + k * .12, .01], [[.2 - k * .05, 0], [.12 - k * .03, .07], [0, .19]], { round: 8, turn: [k, 0, 0] }) }))
  f.sorts([1, 4], () => t.on(b.CHEST, () => { for (const [x, z, h, r] of [[-.24, .02, .2, .13], [-.1, -.1, .14, .09], [-.34, .16, .12, .08], [-.06, .14, .1, .065]]) { const y = .6 - x * x * .9 - z * z * .5; f.rod(plain(0xe0d2b4), [x, y - .03, z], .03, .022, h, { round: 6 }); f.turned(skin(0xc09a5c, 0x9a6c3c), [x, y + h - .05, z], [[r * .9, -.01], [r, .015], [r * .7, r * .55], [0, r * .8]], { round: 9 }) } }))
  f.sorts([2], () => t.on(b.CHEST, () => { for (const [x, z, h, lean] of [[-.2, .02, .46, .1], [-.3, -.18, .34, .3], [-.14, .22, .3, -.1]]) f.gem(stone, [x, .5, z], .085, h, { sides: 5, tip: .12, foot: 0, turn: [z * 3, lean, z], wide: .7 }) }))
  f.rank(1, () => t.pair([b.FRONT[0][1], b.FRONT[1][1]], () => f.hoop(black, [0, -.2, 0], .19, .03, { round: 11, tall: 1.7 })).on(b.CHEST, () => f.hoop(RED, [.22, .1, 0], .38, .03, { round: 13, turn: AHEAD, tall: 1.6 })))
  f.rank(2, () => t.pair([b.FRONT[0][0], b.FRONT[1][0]], () => { f.ball(black, [0, .05, .05], [.25, .23, .24], { round: 11, from: .52, turn: [0, 0, .5] }); for (let k = -1; k <= 1; k++) f.horn(old, [[k * .12, .18, .16], [k * .16, .32, .3]], .045, { round: 6 }) }).on(b.HEAD, () => f.ball(black, [.04, .07, 0], [.23, .17, .215], { round: 10, from: .55, turn: [0, -.2, 0] })))
  f.rank(3, () => t.pair([b.FRONT[0][1], b.FRONT[1][1]], () => f.hoop(w.gold, [0, -.27, 0], .175, .018, { round: 11 })).on(b.CHEST, () => f.both(() => pennant(f, w.oak, RED, [-.3, .42, .3], .66, [.24, .4], w.gold, .25))))
}), tall: 1.62 }

/** Broad ones would keep their finest shape for longer than anybody can see it. */
const sooner = (model: Model, fine: number): Model => ({ ...model, fine })
export const BEASTS: Kin = {
  wolf, boar: sooner(boar, .8), boarrider: sooner(boarrider, .7), rat, bat, crow, wyvern: sooner(wyvern, .65), cloudlancer: sooner(cloudlancer, .6),
  spider, 'spider:young': spiderling, scarab, slime: slimelet, mudling, emberling, golem, magmabrute, mosshulk,
}
