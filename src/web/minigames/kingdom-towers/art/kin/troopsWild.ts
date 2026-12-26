// Beasts on the kingdom's side: horses, what follows a druid or a ranger, spirits, hatchlings, and the shapes a hero takes. Wild ones
// carry nothing at rank 0; whoever stays with a tower or a hero gets blue cloth and brass.
import type { Model } from '../../scene/cast'
import { type Creature, many } from '../creatures'
import type { Kin } from '../kin'
import { type Clip, turn } from '../moves'
import { beast, inky, type Tamer } from '../pelt'
import * as w from '../wear'
import type { Paint, Vec } from '../wear'
import { BOAR, swine, WOLF, WYVERN } from './beasts'
import { AHEAD, BLUE, collar, lasting, pennant, PI, sized, slight, thorn } from './tack'

const { bone, brass, cloth, feather, fur, gem, ghost, gold, iron, ivory, lamp, leather, plain, scale, skin, steel } = w
const strap = leather(0x5a3826)

// ---- horses and deer --------------------------------------------------------------------------------------------------------------
export const HORSE: Creature = { high: .62, long: .5, neck: { at: [.16, .1, 0], parts: 2, long: .17, up: .95 }, tail: { at: [-.21, .075, 0], parts: 3, long: .13, up: 1.0 }, front: { at: [.05, -.1, .11], foot: [.55, .11], a: .25, b: .235, c: .09 }, hind: { at: [-.07, -.05, .11], foot: [-.1, .12], a: .26, b: .235, c: .16 }, gait: 'trot', blows: ['rear', 'butt'], cast: 'rear', seat: [.18, .145, 0] }
/** Smaller, shaggier and quicker. */
export const PONY: Creature = { ...HORSE, high: .56, long: .46, neck: { at: [.15, .09, 0], parts: 2, long: .155, up: .8 }, front: { at: [.05, -.09, .1], foot: [.5, .1], a: .225, b: .21, c: .085 }, hind: { at: [-.07, -.045, .1], foot: [-.1, .11], a: .235, b: .21, c: .145 }, seat: [.17, .13, 0] }
/** A horse without anything on. */
export const nag = (t: Tamer, coat: Paint, hair: Paint, { socks = coat }: { socks?: Paint } = {}) => {
  const { f, c } = t, k = c.high / .62, r = (...v: [number, number, number]) => v.map(x => x * k) as [number, number, number]
  t.trunk(coat, [.155 * k, .128 * k], [.14 * k, .122 * k], [.165 * k, .13 * k], { rump: .19 * k, brisket: .15 * k }).neck(coat, .135 * k, .082 * k, { sink: .1 * k, wide: .78 }).skull('horse', coat, 1.02 * k, { mark: hair, eye: inky }).legs('front', coat, r(.068, .042, .032), 'hoof', socks).legs('hind', coat, r(.088, .046, .033), 'hoof', socks)
  t.tail(hair, .03 * k, .05 * k, (g, l) => g.tufts(hair, [-l * .4, 0, 0], .036, 8, .2 * k, { turn: [0, PI / 2, 0], droop: .88, wide: 1.1 }))
  // The mane falls to the right side of the neck.
  t.b.NECK.forEach((n, i) => t.on(n, () => { for (let j = 0; j < 3; j++) { const x = c.neck.long * (j + .5) / 3, h = (.115 - i * .02 - j * .006) * k; f.blade(hair, [x + .02, h, -.01], [x - .07, h * .1, (.115 - i * .025) * k], .075 * k, .4) } })); return t
}
const horse: Model = { ...beast('horse', HORSE, t => {
  const { f, b } = t; nag(t, fur(0xc6beae, 0xa89f90), fur(0xd2cab9), { socks: fur(0x8f8578) }).saddle(leather(0x5a3826), BLUE, .12, .14).on(b.SEAT, () => f.mark('seat', [0, .05, 0]))
  t.on(0, () => f.both(() => { f.drape(BLUE, [.14, .07, .122], .36, .3, { turn: [PI / 2, 0, 0], folds: 2, deep: .02, tails: 3 }); f.bent(gold, [[-.04, .072, .118], [.14, .074, .122], [.32, .072, .122]], .011, { round: 5 }) }))
  t.on(b.CHEST, () => { f.hoop(gold, [.09, .0, 0], .148, .016, { round: 12, turn: AHEAD }); f.gem(gem(0x8fb8e4), [.2, -.06, 0], .03, .07, { turn: AHEAD, foot: .5 }) }).on(b.HEAD, () => { f.loft(gold, [0, .016, 0], [[-.04, .02, .083, .07], [.08, .012, .07, .058], [.18, -.028, .05, .044]], { round: 9 }); for (let k = 0; k < 3; k++) f.blade(BLUE, [-.02, .12, 0], [-.13 - k * .04, .34 - k * .05, (k - 1) * .05], .05, .6) })
}), tall: 1.12, fine: .8 }
const STAG: Creature = { ...HORSE, high: .66, long: .42, neck: { at: [.13, .09, 0], parts: 2, long: .16, up: 1.05 }, tail: { at: [-.18, .075, 0], parts: 1, long: .1, up: .75 }, front: { at: [.04, -.08, .08], foot: [.45, .085], a: .28, b: .27, c: .075 }, hind: { at: [-.05, -.04, .085], foot: [-.08, .095], a: .29, b: .26, c: .16 }, blows: ['gore', 'rear'], cast: 'rear' }
const deer = sized({ ...beast('deer', STAG, t => {
  const c = fur(0xa67c52, 0x8a623e), pale = fur(0xe0d2b6), d = fur(0x5a4232), { f, b } = t
  t.trunk(c, [.12, .095], [.105, .088], [.125, .098], { rump: .15, brisket: .12 }).neck(c, .095, .056, { sink: .08 }).legs('front', c, [.045, .028, .021], 'hoof', d).legs('hind', c, [.066, .031, .022], 'hoof', d).tail(pale, .034, .02)
  t.on(0, () => { f.ball(pale, [-.17, -.01, 0], [.05, .09, .075], { round: 8 }); f.fine(() => f.both(() => { for (let k = 0; k < 6; k++) f.ball(pale, [-.1 + k * .055, .06 - (k % 2) * .045, .078 + (k % 2) * .012], [.014, .012, .008], { round: 5 }) })) }).on(b.CHEST, () => f.tufts(pale, [.1, .0, 0], .08, 9, .1, { turn: [0, PI / 2 + .6, 0], droop: .8, wide: 1.1 }))
  t.on(b.HEAD, () => {
    f.mark('mouth', [.25, -.05, 0]); f.loft(c, [0, 0, 0], [[-.075, .0, .055, .05], [.02, .022, .07, .06], [.12, -.018, .05, .042], [.2, -.045, .034, .034], [.245, -.055, .026, .028]], { round: 10 }); f.loft(pale, [0, 0, 0], [[.02, -.05, .02, .036], [.14, -.072, .016, .026], [.225, -.082, .01, .018]], { round: 7 }); f.ball(inky, [.25, -.045, 0], [.016, .018, .022], { round: 6 })
    f.both(() => { f.ball(inky, [.055, .038, .058], [.018, .019, .012], { round: 6 }); f.gem(c, [-.035, .05, .06], .036, .15, { sides: 4, tip: .7, foot: .15, turn: [0, .35, 1.0], wide: .5 }); f.fine(() => f.gem(pale, [-.024, .056, .066], .024, .11, { sides: 4, tip: .7, foot: .15, turn: [0, .35, 1.0], wide: .4 })) })
  })
  t.on(b.HEAD, () => f.both(() => { f.bent(bone(0xb89a6c), [[-.02, .08, .035], [-.09, .2, .11], [-.06, .36, .19], [.04, .5, .18]], [.022, .02, .015, .005], { round: 6 }); for (const [a, e] of [[[-.055, .14, .07], [.07, .22, .1]], [[-.09, .22, .12], [.04, .33, .17]], [[-.06, .34, .18], [-.18, .46, .24]]] as [Vec, Vec][]) f.bent(bone(0xb89a6c), [a, e], [.015, .004], { round: 5 }) }))
}), tall: 1.3 }, .76)

// ---- wolves, bears, boars -----------------------------------------------------------------------------------------------------------
const wolf = beast('wolf', WOLF, t => {
  const c = fur(0xd6ccb8, 0x9a948c), d = fur(0x77736f), pale = fur(0xf0e9da), eye = lamp(0x8fbfe0), { f, b } = t
  t.trunk(c, [.1, .084], [.088, .074], [.148, .106], { rump: .15, brisket: .17, drop: .012 }).neck(c, .115, .088, { sink: .06 }).mane(pale, .112, .14).skull('wolf', c, .92, { ears: d, eye }).legs('front', c, [.05, .033, .026]).legs('hind', c, [.066, .036, .027])
  t.tail(c, .036, .062, (g, l) => { g.tufts(c, [-l * .25, -.01, 0], .05, 9, .16, { turn: [0, PI / 2, 0], droop: .86, wide: 1.2 }); g.tufts(d, [-l * .8, 0, 0], .02, 5, .1, { turn: [0, PI / 2, 0], droop: .86 }) }).on(b.CHEST, () => f.middle(() => { for (let k = -1; k <= 1; k++) f.blade(pale, [.1, -.08, k * .04], [.05, -.21, k * .05], .045, .35) }))
  f.sorts([0, 3], () => { t.on(0, () => f.loft(d, [0, .026, 0], [[-.13, 0, .08, .07], [.04, 0, .098, .08], [.27, 0, .09, .076]], { round: 9 })).on(b.HEAD, () => f.loft(d, [0, .012, 0], [[-.05, .02, .084, .068], [.09, .028, .072, .055], [.2, .006, .034, .024]], { round: 8 })) })
  f.sorts([2], () => t.on(0, () => f.loft(fur(0xa58a68), [0, .02, 0], [[-.13, 0, .082, .072], [.04, 0, .098, .08], [.27, 0, .092, .078]], { round: 9 })))
  f.rank(1, () => { collar(t, .07, .118, strap, undefined); t.on(b.CHEST, () => f.gem(gem(0x86b2e0), [.16, -.1, 0], .022, .06, { foot: .5 })) })
  f.rank(2, () => t.on(0, () => f.both(() => f.drape(BLUE, [.08, .075, .084], .28, .17, { turn: [PI / 2, .1, 0], folds: 1, deep: .014, tails: 3 }))))
  f.rank(3, () => t.on(0, () => { f.ball(steel, [.1, .0, 0], [.19, .118, .1], { round: 11, from: .56 }); f.both(() => f.bent(brass, [[-.08, .022, .072], [.1, .012, .1], [.27, .022, .078]], .011, { round: 5 })); for (let k = 0; k < 3; k++) thorn(f, steel, [.0 + k * .1, .1, 0], .06, .017, [0, .25, 0]) }).on(b.HEAD, () => f.ball(steel, [.05, .08, 0], [.12, .05, .08], { round: 9, from: .4, turn: [0, -.25, 0] }))); f.rank(4, () => t.on(b.CHEST, () => f.hoop(gold, [.05, .01, 0], .135, .014, { round: 11, turn: AHEAD })).on(0, () => pennant(f, w.oak, BLUE, [.02, .1, 0], .42, [.18, .22], gold, .05)))
})
const boar: Model = { ...beast('boar', BOAR, t => { const c = fur(0x7a6450, 0x5a4a3e), { f } = t; swine(t, c, fur(0x3a302a), skin(0xa87868)); f.sorts([1, 3], () => t.on(0, () => f.loft({ ...plain(0x5e4a34), gloss: .6 }, [0, -.045, 0], [[-.18, 0, .12, .13], [.1, 0, .165, .165], [.28, 0, .17, .17]], { round: 9 }))) }), tall: 1.0, fine: .8 }

const BEAR: Creature = { high: .66, long: .48, neck: { at: [.2, .04, 0], parts: 1, long: .13, up: .15 }, tail: { at: [-.25, .06, 0], parts: 1, long: .07, up: -.4 }, front: { at: [.05, -.08, .17], foot: [.55, .19], a: .27, b: .26, c: .09 }, hind: { at: [-.06, -.07, .16], foot: [-.1, .2], a: .27, b: .23, c: .15 }, gait: 'lumber', blows: ['claws', 'rear', 'bite'], cast: 'rear', seat: [.15, .26, 0] }
const ursine = (t: Tamer, c: Paint, d: Paint, muzzle: Paint, eye: Paint) => {
  const { f, b } = t; t.trunk(c, [.24, .2], [.255, .22], [.265, .225], { hump: .06, rump: .28, brisket: .26 }).neck(c, .205, .16, { sink: .14 }).skull('bear', c, 1.32, { eye, ears: c }).tail(c, .05, .04).legs('front', c, [.115, .078, .064], 'claw').legs('hind', c, [.14, .082, .062], 'claw')
  t.on(b.HEAD, () => f.ball(muzzle, [.21, -.03, 0], [.1, .07, .075], { round: 9 }))
  // Rough fur: tufts over the shoulders, down the flanks and behind the legs.
  t.on(b.CHEST, () => { f.tufts(c, [.09, .06, 0], .2, 13, .13, { turn: [0, PI / 2 + .25, 0], droop: .8, wide: 1.1 }); f.middle(() => f.both(() => { for (let k = 0; k < 3; k++) f.blade(d, [.1 - k * .1, -.1, .19], [.04 - k * .1, -.29, .19], .08, .35) })) }).on(0, () => f.middle(() => { f.both(() => { for (let k = 0; k < 3; k++) f.blade(k % 2 ? d : c, [.16 - k * .08, -.13, .17], [.11 - k * .08, -.28, .16], .06, .35) }) })); return t
}
const bear = sized({ ...beast('bear', BEAR, t => {
  const c = fur(0x7a5638, 0x5c4130), { f, b } = t; ursine(t, c, fur(0x4a3426), fur(0xb8946a), lamp(0xd8a24a)); f.sorts([1, 4], () => t.on(b.CHEST, () => f.ball(fur(0xcbb48c), [.12, -.06, 0], [.13, .1, .15], { round: 9 })))
  t.on(b.NECK[0], () => { f.hoop(strap, [.07, 0, 0], .2, .017, { round: 13, turn: AHEAD, tall: 2 }); f.hoop(brass, [.07, 0, 0], .208, .009, { round: 13, turn: AHEAD }); f.gem(gem(0x86b2e0), [.12, -.2, 0], .034, .09, { foot: .5 }) })
  f.rank(1, () => t.on(0, () => { f.loft(BLUE, [0, .03, 0], [[-.1, 0, .24, .215], [.12, .0, .25, .225]], { round: 12 }); f.both(() => f.drape(BLUE, [.0, .02, .235], .26, .2, { turn: [PI / 2, 0, 0], folds: 1, deep: .02, tails: 3 })) }))
  f.rank(2, () => t.on(b.HEAD, () => { f.ball(steel, [.03, .075, 0], [.16, .12, .155], { round: 11, from: .5, turn: [0, -.22, 0] }); f.block(brass, [.14, .13, 0], [.14, .03, .035], { edge: .3, turn: [0, -.4, 0] }) }).pair([b.FRONT[0][0], b.FRONT[1][0]], () => { f.ball(steel, [0, .0, .04], [.15, .16, .11], { round: 10, turn: [0, 0, .2] }); f.hoop(brass, [0, -.02, .1], .11, .018, { round: 10, turn: [0, 0, PI / 2 + .2] }) }))
  f.rank(3, () => t.pair([b.FRONT[0][2], b.FRONT[1][2]], () => f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(steel, [[.09, -.05, k * .035], [.18, -.04, k * .045], [.22, -.09, k * .045]], .02, { round: 5 }) })).on(b.CHEST, () => f.hoop(gold, [.02, .02, 0], .262, .02, { round: 13, turn: AHEAD }))); f.rank(4, () => t.on(0, () => f.both(() => pennant(f, w.oak, BLUE, [-.02, .2, .14], .6, [.2, .3], gold, .1))))
}), tall: 1.02, fine: .75 }, 1.17)
/** The druid himself: antlers of living wood, moss on the shoulders, old signs in the fur, and his own gold. */
const bearform: Model = { ...beast('bearform', { ...BEAR, blows: ['claws', 'rear', 'bite'], cast: 'howl' }, t => {
  const c = fur(0x6b4c36, 0x8a6a4c), d = fur(0x3d2c22), moss = fur(0x74704a, 0x958e5e), bark = w.wood(0x6d5238, 0x8c6e4c), sign = lamp(0x6f9fc8), leaves = w.leaf(0x7f7c4a, 0xaca468), { f, b } = t
  ursine(t, c, d, fur(0xb49670), lamp(0x9ac4e8))
  t.on(b.CHEST, () => { f.ball(moss, [-.02, .12, 0], [.24, .19, .235], { round: 13, from: .56 }); f.tufts(leaves, [-.02, .25, 0], .14, 13, .15, { droop: .45, wide: 1.1 }); f.middle(() => { for (const [x, z] of [[-.1, .12], [.02, -.15], [.08, .1]]) f.tufts(cloth(0xe4dcd0), [x, .3 - Math.abs(z) * .5, z], .012, 5, .045, { droop: .2, wide: 1.2 }) }) })
  // Antlers grown out of roots.
  t.on(b.HEAD, () => { f.both(() => { f.bent(bark, [[-.04, .13, .07], [-.14, .3, .17], [-.1, .5, .3], [.04, .68, .32]], [.045, .04, .03, .01], { round: 8 }); for (const [a, e, r] of [[[-.09, .22, .12], [.12, .33, .17], .026], [[-.14, .33, .2], [-.3, .46, .26], .024], [[-.1, .48, .29], [.12, .56, .38], .022], [[-.05, .58, .31], [-.18, .72, .36], .018]] as [Vec, Vec, number][]) f.bent(bark, [a, e], [r, .006], { round: 6 }); f.middle(() => { f.tufts(leaves, [-.12, .47, .3], .02, 6, .1, { droop: .1, wide: 1.1 }); f.tufts(leaves, [.0, .33, .17], .015, 5, .08, { droop: .1, wide: 1.1 }) }) }); f.hoop(gold, [-.02, .06, 0], .165, .018, { round: 14, turn: [0, .25, 0] }); f.gem(gem(0x9ac8f4), [.14, .1, 0], .03, .08, { foot: .5, turn: [0, -.4, 0] }) })
  // Signs of light along the flanks and on the brow.
  t.on(0, () => f.both(() => { f.bent(sign, [[.2, .04, .225], [.1, .12, .215], [-.02, .1, .225], [-.06, -.0, .235], [.02, -.06, .235], [.08, -.01, .24]], [.006, .014, .014, .014, .012, .005], { round: 5 }) })).pair([b.FRONT[0][0], b.FRONT[1][0]], () => { f.hoop(sign, [0, -.12, .02], .125, .012, { round: 12 }) })
  t.pair([b.FRONT[0][1], b.FRONT[1][1]], () => { f.turned(gold, [0, 0, 0], [[.075, -.2], [.092, -.12], [.086, -.05]], { round: 11 }); f.middle(() => { f.hoop(BLUE, [0, -.04, 0], .09, .02, { round: 11 }) }) }).pair([b.FRONT[0][2], b.FRONT[1][2]], () => f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(gold, [[.09, -.05, k * .036], [.19, -.03, k * .048], [.24, -.09, k * .048]], .023, { round: 6 }) }))
  t.on(0, () => { f.loft(BLUE, [0, .032, 0], [[-.12, 0, .243, .218], [.02, .0, .248, .222], [.1, .0, .25, .225]], { round: 14 }); f.both(() => { f.drape(BLUE, [-.02, .02, .235], .28, .26, { turn: [PI / 2, 0, 0], folds: 3, deep: .022, tails: 4 }); f.block(gold, [-.02, .02, .238], [.29, .026, .018], { edge: .2 }) }); f.hoop(gold, [.12, .03, 0], .258, .016, { round: 16, turn: AHEAD }); f.hoop(gold, [-.14, .025, 0], .25, .016, { round: 16, turn: AHEAD }) })
  // A mane in braids with beads. They hang from the shoulders, so that they stay where they are when he howls.
  t.on(b.CHEST, () => f.both(() => f.middle(() => { for (let k = 0; k < 3; k++) { const x = .13 - k * .085, y = .1 + k * .035; f.bent(d, [[x, y, .19], [x + .01, y - .11, .262], [x, y - .24 + k * .03, .262]], [.026, .024, .015], { round: 6 }); f.ball(k % 2 ? gold : gem(0x86b2e0), [x, y - .25 + k * .03, .262], [.024, .024, .024], { round: 6 }) } })))
}), tall: 1.45 }

/** A spirit: mist where a beast would touch the ground. */
const TIGER: Creature = { high: 1.0, long: .84, neck: { at: [.3, .1, 0], parts: 1, long: .26, up: .45 }, tail: { at: [-.36, .1, 0], parts: 5, long: .22, up: .5 }, front: { at: [.06, -.1, .2], foot: [.95, .22], a: .44, b: .41, c: .13 }, hind: { at: [-.1, -.07, .2], foot: [-.14, .23], a: .45, b: .4, c: .27 }, blows: ['pounce', 'claw', 'bite'], cast: 'howl' }
const whitetiger = sized({ ...beast('whitetiger', TIGER, t => {
  const c = fur(0xdad6cc, 0xc4c5c6), s = fur(0x262c3c), mist = ghost(0x9fc4e4), eye = lamp(0x86c0f0), { f, b } = t
  t.trunk(c, [.27, .21], [.245, .2], [.31, .235], { rump: .34, brisket: .32 }).neck(c, .26, .205, { sink: .14 }).skull('cat', c, 2.0, { eye, mark: s, nose: plain(0x9a7a78) }).legs('front', c, [.125, .08, .062]).legs('hind', c, [.155, .086, .062]).tail(c, .075, .055, (g, l) => { g.tufts(mist, [-l * .7, 0, 0], .05, 8, .26, { turn: [0, PI / 2, 0], droop: .8, wide: 1.3 }) })
  // Stripes run down from the back and grow thin.
  const stripe = (x: number, h: number, r: number, wide = .05) => f.both(() => f.bent(s, [[x, h, .0], [x - .03, h * .72, r * .72], [x + .01, h * .1, r * 1.03], [x - .02, -h * .4, r * .9]], [wide * .6, wide, wide * .7, .008], { round: 5, flat: .32 }))
  t.on(0, () => { for (let k = 0; k < 5; k++) stripe(-.26 + k * .15, .262 + (k === 4 ? .02 : 0), .209 + (k > 2 ? .008 : 0), .078) }).on(b.CHEST, () => { for (let k = 0; k < 2; k++) stripe(-.06 + k * .15, .314 - k * .02, .237, .078) }).on(b.NECK[0], () => stripe(.12, .228, .202, .066)); b.TAIL.forEach((n, k) => t.on(n, () => f.hoop(s, [-.11, 0, 0], .068 - k * .004, .02, { round: 7, turn: AHEAD, tall: 1.6 })))
  for (const L of [b.FRONT, b.HIND]) t.pair([L[0][0], L[1][0]], () => { for (let k = 0; k < 2; k++) f.hoop(s, [0, -.16 - k * .13, .0], .122 - k * .02, .016, { round: 9, tall: 1.5 }) })
  t.on(b.HEAD, () => { f.both(() => { f.tufts(c, [-.02, -.06, .15], .08, 7, .14, { turn: [0, 0, -1.2], droop: .5, wide: 1.1 }); f.middle(() => { for (let k = 0; k < 3; k++) f.blade(s, [.02 - k * .06, .1 - k * .05, .19], [-.02 - k * .06, .02 - k * .05, .24], .04, .5) }) }) })
  // Paws and shoulders smoke in the colour of the moon.
  for (const [L, r] of [[b.FRONT, .1], [b.HIND, .1]] as const) t.pair([L[0][2], L[1][2]], () => { f.tufts(mist, [.0, -.04, 0], r, 8, .2, { droop: -.15, wide: 1.1, turn: [0, .4, 0] }) }); t.on(b.CHEST, () => { for (let k = 0; k < 4; k++) f.horn(mist, [[.06 - k * .05, .2, (k % 2 - .5) * .34], [-.04 - k * .07, .42, (k % 2 - .5) * .46], [-.24 - k * .08, .56 - k * .04, (k % 2 - .5) * .4]], .05, { round: 5 }) })
  f.rank(1, () => t.on(b.NECK[0], () => { f.hoop(brass, [.1, 0, 0], .235, .026, { round: 13, turn: AHEAD, tall: 1.6 }) })); f.rank(3, () => t.on(0, () => { f.both(() => f.drape(BLUE, [.04, .12, .215], .44, .32, { turn: [PI / 2, 0, 0], folds: 2, deep: .02, tails: 3 })); f.hoop(gold, [.24, .0, 0], .262, .02, { round: 14, turn: AHEAD }) }))
}), tall: 1.62, fine: .5 }, 1.14)

// ---- the hatchery ------------------------------------------------------------------------------------------------------------------
/** Three heads, and still wearing the egg. Bones: three necks, a tail, four legs. */
const NECKS = [-.6, 0, .6], HATCH = many({ high: .82, chains: [...NECKS.map((yaw, k) => ({ at: [.46, .16, yaw * .4] as Vec, yaw, up: .95 - Math.abs(yaw) * .35, parts: 5, long: .27, bow: k === 1 ? -.1 : -.05 })), { at: [-.62, .0, 0], yaw: PI, up: -.05, parts: 5, long: .3, bow: .08 }], legs: { at: [.42, -.12, .4], foot: [.5, .62], a: .4, b: .36, c: .14 } })
/** Necks that have fallen lie on the ground instead of sinking into it. */
const fallen = (clip: Clip): Clip => ({ ...clip, at: t => {
  const pose = clip.at(t), low = (spot: Vec, k: number): Vec => [spot[0], Math.max(.16 - k * .012, spot[1]), spot[2]]
  HATCH.CHAIN.forEach((chain, i) => { const spots = [...chain.map(b => pose.spot(b, [0, 0, 0])), pose.spot(chain[chain.length - 1], [.27, 0, 0])].map(low); if (chain.every(b => pose.spot(b, [0, 0, 0])[1] > .2)) return
    chain.forEach((b, k) => { const [x, y, z] = spots[k + 1].map((v, q) => v - spots[k][q]), head = i < 3 && k === chain.length - 1; pose.put(b, spots[k], turn(Math.atan2(z, x), Math.atan2(y, Math.hypot(x, z)) + (head ? .55 : 0))) }) }); return pose
} })
const hydra = sized({ name: 'hydra', fine: .5, rig: { ...HATCH.rig, clips: { ...HATCH.rig.clips, die: fallen(HATCH.rig.clips.die!) } }, tall: 2.2, build: f => {
  const c = scale(0xd8cba8, 0x5f7c92), d = scale(0x56728a), fin = leather(0xb0704a, 0xc98f60), shell = { ...plain(0xe8e0cc, 0xd4c8ae), gloss: .5 }, spots = plain(0x8fa2ac), eye = lamp(0xe8b84a), { CHAIN, LEGS } = HATCH
  f.on(0).loft(c, [0, 0, 0], [[-.72, .0, .2, .22], [-.4, .02, .37, .4], [.1, .04, .42, .47], [.5, .1, .32, .4]], { round: 14 }); f.middle(() => { for (let k = 0; k < 4; k++) f.ball(scale(0xe2d6b4), [.42 - k * .26, -.22 - (k % 3 ? .06 : .0), 0], [.17, .16, .3 - k * .02], { round: 9, to: .5 }) })
  // Half an egg on the back, with a broken rim.
  f.ball(shell, [-.26, .2, 0], [.44, .44, .46], { round: 14, from: .56, turn: [0, .42, 0] }); f.middle(() => { for (let k = 0; k < 9; k++) { const a = k * .7; f.at([-.26, .2, 0], [0, .42, 0], () => f.blade(shell, [Math.cos(a) * .43, .1, Math.sin(a) * .45], [Math.cos(a) * .46, -.06 - (k % 2) * .07, Math.sin(a) * .48], .2, .3)) } for (const [x, y, z, r] of [[-.4, .6, .1, .07], [-.18, .62, -.16, .05], [-.52, .44, -.18, .06], [-.3, .52, .3, .05]]) f.ball(spots, [x, y, z], [r, r * .55, r], { round: 6 }) })
  CHAIN.forEach((ch, i) => ch.forEach((n, k) => {
    const last = k === ch.length - 1, tail = i === 3, r = tail ? .2 * (1 - k * .18) : .135 - k * .011, long = tail ? .3 : .27; f.on(n).loft(c, [0, 0, 0], tail && last ? [[-.02, 0, r, r], [long * 1.2, 0, .01, .01]] : [[-.03, 0, r, r], [long, 0, r * .92, r * .92]], { round: 9 })
    f.middle(() => { if (!last || tail) f.plate(fin, [long * .4, r * .8, 0], [[-.12, 0], [.1, 0], [-.06, .13 - k * .012]], .022, { sharp: true }) })
    if (!last || tail) return
    // Heads like young birds: large eyes, short snouts, one of them still with a cap of shell.
    f.at([.24, .02, 0], [0, -.75, 0], () => {
      if (i === 1) f.mark('mouth', [.38, -.02, 0]); f.loft(d, [0, 0, 0], [[-.1, .02, .11, .11], [.04, .05, .15, .15], [.2, .01, .105, .115], [.36, -.02, .06, .075]], { round: 11 }); f.loft(c, [0, 0, 0], [[-.02, -.09, .05, .09], [.18, -.1, .035, .075], [.32, -.085, .022, .05]], { round: 8 })
      f.both(() => { f.ball(eye, [.12, .1, .115], [.045, .05, .035], { round: 8 }); f.ball(inky, [.15, .1, .135], [.02, .035, .018], { round: 6 }); f.sheet(fin, [[[-.02, .06, .13], [.0, -.02, .13]], [[-.2, .2, .25], [-.2, -.06, .24]]], .01); f.horn(ivory, [[.0, .16, .06], [-.09, .27, .09]], .03, { round: 5 }) }); f.middle(() => f.both(() => f.horn(ivory, [[.32, -.05, .045], [.33, -.11, .045]], .014, { round: 4 })))
      if (i === 2) { f.ball(shell, [-.0, .08, 0], [.17, .15, .175], { round: 10, from: .55, turn: [0, -.1, 0] }); f.middle(() => { for (let k2 = 0; k2 < 6; k2++) { const a = k2 * 1.05; f.blade(shell, [Math.cos(a) * .165, .1, Math.sin(a) * .17], [Math.cos(a) * .18, .03, Math.sin(a) * .185], .09, .3) } }) } if (i === 1) f.rank(1, () => { f.hoop(gold, [-.02, .15, 0], .12, .022, { round: 11 }); f.around(5, .12, ([x, , z]) => f.horn(gold, [[x - .02, .15, z], [x * 1.15 - .02, .27, z * 1.15]], .026, { round: 4 })) })
    })
  }))
  f.both(side => { for (const pair of [0, 6]) { const [a, b2, c2] = LEGS[side].map(n => n + pair); f.on(a).ball(d, [0, -.1, 0], [.17, .24, .17], { round: 9 }); f.on(b2).turned(c, [0, 0, 0], [[.085, -.36], [.1, -.16], [.12, .04]], { round: 8 }); f.on(c2).ball(d, [.07, -.07, 0], [.17, .07, .13], { round: 8 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(ivory, [[.18, -.07, k * .07], [.29, -.12, k * .085]], .03, { round: 5 }) }) } })
  f.on(CHAIN[1][0]).hoop(BLUE, [.1, 0, 0], .155, .04, { round: 10, turn: AHEAD, tall: 1.5 }); f.rank(2, () => { for (const k of [0, 2]) f.on(CHAIN[k][0]).hoop(BLUE, [.1, 0, 0], .155, .04, { round: 10, turn: AHEAD, tall: 1.5 }) }); f.rank(3, () => f.on(0).both(() => f.drape(BLUE, [.2, .2, .46], .5, .34, { turn: [PI / 2, 0, 0], folds: 2, deep: .03, tails: 3 })))
} }, 1.16)

/** Runs down the road with a fuse alight. */
const RAT: Creature = { high: .215, long: .22, neck: { at: [.075, .03, 0], parts: 1, long: .06, up: .3 }, tail: { at: [-.15, .03, 0], parts: 3, long: .15, up: .4 }, front: { at: [0, -.045, .06], foot: [.27, .085], a: .1, b: .09, c: .03 }, hind: { at: [-.03, -.015, .065], foot: [-.03, .1], a: .12, b: .095, c: .065 }, gait: 'hop', blows: ['bite', 'pounce'], cast: 'bite', seat: [.05, .12, 0] }
const bombrat: Model = { ...beast('bombrat', RAT, t => {
  const { f, b } = t, c = fur(0x8b7a68, 0x6a5a4e), pink = skin(0xb98478), shell = iron(0x3a3d46), fuse = plain(0xc9b48c), spark = lamp(0xe8a040)
  // The same kind as in the gutters, half as large again.
  t.on(0, () => f.loft(c, [0, 0, 0], [[-.165, -.015, .067, .067], [-.045, .018, .127, .112], [.14, .018, .11, .093]], { round: 9 })).on(b.CHEST, () => f.loft(c, [0, 0, 0], [[-.13, .018, .11, .093], [.03, .008, .099, .082], [.13, .015, .075, .066]], { round: 9 }))
  lasting(f, () => { slight(t, 'front', c, [.036, .027, .02], pink); slight(t, 'hind', c, [.056, .036, .023], pink); b.TAIL.forEach((n, i) => t.on(n, () => f.bent(pink, [[.01, 0, 0], [-.16, 0, 0]], [.025 - i * .006, .019 - i * .006], { round: 5 }))) })
  t.on(b.HEAD, () => {
    f.mark('mouth', [.22, -.03, 0]); f.loft(c, [0, 0, 0], [[-.075, .0, .075, .075], [.045, .012, .084, .078], [.15, -.012, .05, .048], [.225, -.027, .02, .02]], { round: 9 }); f.ball(pink, [.242, -.024, 0], [.02, .018, .021], { round: 6 })
    lasting(f, () => f.both(() => f.ball(pink, [-.03, .1, .078], [.02, .07, .062], { round: 8 }))); f.middle(() => f.both(() => f.block(ivory, [.21, -.068, .008], [.014, .045, .015], { edge: .2 })))
    // Goggles, because of the wind.
    f.hoop(strap, [.03, .03, 0], .084, .014, { round: 10, turn: [0, -PI / 2 + .1, 0] }); f.both(() => { f.rod(brass, [.07, .036, .045], .031, .033, .026, { round: 8, turn: [.5, -PI / 2, 0] }); f.ball(w.glass(0x7d9cae), [.098, .036, .057], [.009, .025, .025], { round: 7 }) })
  }).on(b.JAW, () => f.horn(c, [[-.03, -.045, 0], [.18, -.057, 0]], .039, { round: 6 })).on(b.NECK[0], () => f.hoop(BLUE, [.0, 0, 0], .092, .028, { round: 9, turn: AHEAD }))
  // The bomb, strapped to the back.
  t.on(b.SEAT, () => { f.ball(shell, [0, .1, 0], [.14, .14, .14], { round: 12 }); f.hoop(brass, [0, .1, 0], .142, .012, { round: 12, turn: AHEAD }); f.rod(brass, [-.05, .22, 0], .042, .038, .05, { round: 8, turn: [0, .35, 0] }); f.mark('glow', [-.21, .34, .01]); lasting(f, () => f.bent(fuse, [[-.065, .26, 0], [-.1, .34, .01], [-.17, .37, .02], [-.21, .34, .01]], .012, { round: 5 }).gem(spark, [-.21, .345, .01], .03, .07, { sides: 5, foot: .5 })); f.hoop(strap, [.07, -.02, 0], .13, .013, { round: 11, turn: AHEAD, tall: 1.6 }) })
  f.sorts([1, 3], () => t.on(b.SEAT, () => { f.both(() => f.ball(plain(0xe0d6c0), [.1, .14, .07], [.02, .03, .026], { round: 6 })); f.block(plain(0xe0d6c0), [.13, .06, 0], [.02, .02, .08], { edge: .2 }) }))
  f.rank(1, () => t.on(b.SEAT, () => { f.hoop(steel, [0, .1, 0], .146, .016, { round: 12 }); f.around(6, .14, ([x, , z]) => thorn(f, steel, [x * .7, .2, z * .7], .05, .02, [0, x, z])) })); f.rank(2, () => t.on(b.HEAD, () => { f.turned(steel, [-.005, .05, 0], [[.092, -.01], [.09, .02], [.06, .062], [0, .075]], { round: 9 }); thorn(f, brass, [-.005, .12, 0], .05, .016) }))
  f.rank(3, () => t.on(0, () => f.both(() => { f.pipe(plain(0xcfc4ac), [-.12, .02, .15], .04, .04, .2, 8); f.horn(BLUE, [[.08, .02, .15], [.17, .02, .15]], .042, { round: 7 }) }))); f.rank(4, () => t.on(b.SEAT, () => pennant(f, w.oak, BLUE, [-.12, .02, 0], .5, [.18, .22], gold, .2)))
}), tall: .62, fine: .8 }

// ---- in the air ----------------------------------------------------------------------------------------------------------------------
const FALCON: Creature = { high: .14, long: .16, neck: { at: [.08, .035, 0], parts: 1, long: .06, up: .35 }, tail: { at: [-.13, .0, 0], parts: 2, long: .12, up: .05 }, hind: { at: [.0, -.05, .045], foot: [-.03, .05], a: .055, b: .05, c: .05 }, wing: { at: [.05, .05, .06], parts: [.19, .24, .2], beat: .6, often: 1 }, flies: true, blows: ['dive', 'claw', 'peck'], cast: 'howl' }
const falcon: Model = { ...beast('falcon', FALCON, t => {
  const c = feather(0x8a6a4a, 0x74573e), pale = feather(0xe4d8c0), tip = feather(0x3f342e), { f, b } = t
  t.on(0, () => f.loft(c, [0, 0, 0], [[-.16, .0, .04, .045], [-.05, -.005, .085, .08], [.11, .0, .1, .09]], { round: 10 })).on(b.CHEST, () => { f.ball(c, [.0, .01, 0], [.115, .1, .095], { round: 10 }); f.ball(pale, [.035, -.022, 0], [.1, .085, .085], { round: 9 }); f.fine(() => { for (let k = 0; k < 6; k++) f.blade(tip, [.1 - (k % 3) * .04, -.06 - (k % 3) * .02, (k < 3 ? 1 : -1) * .035], [.07 - (k % 3) * .04, -.085 - (k % 3) * .015, (k < 3 ? 1 : -1) * .04], .014, .5) }) })
  t.neck(c, .075, .055, { sink: .05 }).bird('eagle', c, .62, { eye: lamp(0xe8b440), beak: plain(0x8f8a80) }).on(b.HEAD, () => f.both(() => f.blade(tip, [.05, -.005, .052], [.035, -.05, .05], .024, .5))).legs('hind', pale, [.034, .018, .012], 'talon').feathered(c, tip, { deep: .17, many: 4 })
  b.TAIL.forEach((n, i) => t.on(n, () => { for (let k = -2; k <= 2; k++) f.blade(i ? tip : c, [.02, .003 * Math.abs(k), k * .014], [-.15 + Math.abs(k) * .01, 0, k * (i ? .05 : .03)], .032, .7) }))
  // Ribbons and a bell, so that he is found again.
  t.pair([b.HIND[0][1], b.HIND[1][1]], () => { f.hoop(brass, [0, -.03, 0], .02, .008, { round: 7 }); f.blade(BLUE, [-.01, -.03, 0], [-.2, -.05, .02], .032, .5) }).on(b.CHEST, () => f.hoop(BLUE, [.06, .02, 0], .088, .012, { round: 10, turn: AHEAD }))
  f.rank(1, () => t.on(b.HEAD, () => f.ball(brass, [.005, .02, 0], [.064, .058, .056], { round: 9, from: .55, turn: [0, -.25, 0] }))); f.rank(2, () => t.pair([b.WING[0][0], b.WING[1][0]], () => f.hoop(brass, [0, 0, .1], .03, .01, { round: 7, turn: [0, 0, PI / 2] }))); f.rank(3, () => t.on(0, () => f.drape(BLUE, [-.02, .08, 0], .14, .26, { turn: [0, -PI / 2 + .1, 0], folds: 1, deep: .01, tails: 2 })))
}), tall: .4, fine: .8 }

/** The hero's own dragon: harness, crown and cloth of the kingdom, and wings that hide half a road. */
const DRAGON: Creature = { high: .55, long: .62, neck: { at: [.27, .09, 0], parts: 6, long: .165, up: .8 }, tail: { at: [-.27, .0, 0], parts: 8, long: .205, up: -.06 }, front: { at: [.05, -.09, .17], foot: [.55, .2], a: .2, b: .19, c: .09 }, hind: { at: [-.05, -.07, .16], foot: [-.12, .22], a: .27, b: .25, c: .15 }, wing: { at: [.06, .16, .14], parts: [.55, .7, .82], beat: .5, often: 1 }, flies: true, blows: ['claws', 'bite', 'breath'], cast: 'breath', seat: [.22, .24, 0] }
const wyrm = (t: Tamer, c: Paint, d: Paint, web: Paint, horn: Paint, eye: Paint, k: number) => {
  t.trunk(c, [.2 * k, .175 * k], [.215 * k, .185 * k], [.265 * k, .215 * k], { rump: .26 * k, brisket: .28 * k }).neck(c, .165 * k, .088 * k, { sink: .1 * k }).skull('dragon', d, 1.22 * k, { eye, horn }).legs('front', c, [.082 * k, .052 * k, .036 * k], 'talon').legs('hind', c, [.125 * k, .066 * k, .044 * k], 'talon')
  return t.tail(d, .155 * k, .03 * k, (g, l) => { for (const roll of [0, PI / 2]) g.plate(horn, [-l * .9, 0, 0], [[-.3 * k, 0], [-.06 * k, .1 * k], [.08 * k, 0], [-.06 * k, -.1 * k]], .028, { sharp: true, turn: [0, 0, roll] }) }).leathery(web, d, { deep: .82 * k }).ridge(horn, 'spike', .19 * k, .27 * k, .13 * k)
}
const dragon: Model = { ...beast('dragon', DRAGON, t => {
  const c = scale(0xc9bd9a, 0x3f5878), d = scale(0x38506e, 0x2e4260), web = leather(0x7a5a4c, 0x4a4a62), horn = bone(0xe2d5b4), plate = scale(0xd8cba4), eye = lamp(0xf0c050), { f, b } = t
  wyrm(t, c, d, web, horn, eye, 1); f.mark('glow', [0, 0, 0])
  // Broad scales under the throat and the belly.
  t.on(b.CHEST, () => f.middle(() => { for (let k = 0; k < 4; k++) f.ball(plate, [.2 - k * .11, -.155 - (k ? .02 : 0), 0], [.095, .08, .14], { round: 10, to: .55 }) })); b.NECK.forEach((n, i) => t.on(n, () => f.middle(() => f.ball(plate, [.08, -.075 + i * .007, 0], [.1, .05, .085 - i * .007], { round: 8, to: .5 }))))
  // Fins behind the jaws and a beard of horn.
  t.on(b.HEAD, () => { f.both(() => { f.sheet(web, [[[-.02, .05, .12], [-.0, -.03, .11], [.03, -.1, .09]], [[-.2, .16, .25], [-.24, .02, .27], [-.17, -.12, .2]]], .01); for (const [y, l] of [[.12, 1], [.0, 1.1], [-.1, .9]]) f.bent(horn, [[-.0, y * .5, .11], [-.21 * l, y * 1.25, .24 * l]], [.014, .004], { round: 5 }) }); f.both(() => f.bent(gold, [[-.08, .12, .068], [-.13, .155, .078]], [.052, .048], { round: 8 })); f.hoop(gold, [.0, .07, 0], .132, .016, { round: 14, turn: [0, .35, 0] }); f.gem(gem(0x8fc0f4), [.12, .15, 0], .034, .09, { foot: .5, turn: [0, -.5, 0] }) }).on(b.JAW, () => f.middle(() => { for (let k = 0; k < 3; k++) f.horn(horn, [[.08 + k * .07, -.09, 0], [.03 + k * .07, -.17 + k * .015, 0]], .02, { round: 5 }) }))
  // The harness: a collar with a jewel, plates over the shoulders, a cloth over the back that flies behind him.
  t.on(b.CHEST, () => { f.hoop(gold, [.14, .04, 0], .245, .026, { round: 16, turn: [0, -PI / 2 + .25, 0], tall: 1.8 }); f.gem(gem(0x8fc0f4), [.26, -.16, 0], .055, .14, { turn: [0, -PI / 2 - .4, 0], foot: .4 }); f.both(() => { f.ball(gold, [-.0, .08, .17], [.17, .16, .08], { round: 12, turn: [0, 0, .5] }); f.ball(BLUE, [-.0, .085, .185], [.12, .11, .075], { round: 10, turn: [0, 0, .5] }) }) })
  t.on(0, () => { f.loft(BLUE, [0, .03, 0], [[-.2, 0, .19, .16], [.02, .0, .205, .175], [.2, .0, .22, .185]], { round: 14 }); f.both(() => { f.drape(BLUE, [-.0, .04, .188], .42, .22, { turn: [PI / 2, 0, 0], folds: 3, deep: .024, tails: 4 }); f.block(gold, [.0, .055, .183], [.44, .028, .02], { edge: .2 }) }); for (const x of [-.16, .16]) f.hoop(gold, [x, .02, 0], .218, .02, { round: 16, turn: AHEAD }) })
  // Gold on the joints of the wings and rings on the tail.
  t.pair([b.WING[0][1], b.WING[1][1]], () => { f.hoop(gold, [0, 0, .04], .052, .018, { round: 9, turn: [0, 0, PI / 2] }); f.hoop(gold, [0, 0, .3], .044, .014, { round: 9, turn: [0, 0, PI / 2] }) }).pair([b.WING[0][0], b.WING[1][0]], () => { f.hoop(gold, [0, 0, .26], .058, .018, { round: 9, turn: [0, 0, PI / 2] }); f.middle(() => { for (let k = 0; k < 3; k++) f.bent(d, [[0, -.005, .14 + k * .15], [-.3, -.025, .13 + k * .15], [-.66, -.02, .14 + k * .16]], [.016, .011, .004], { round: 5 }) }) })
  for (const k of [2, 4]) t.on(b.TAIL[k], () => f.hoop(gold, [-.1, 0, 0], .145 - k * .016, .018, { round: 11, turn: AHEAD, tall: 1.5 })); t.on(b.TAIL[6], () => f.both(() => f.drape(BLUE, [-.1, .03, .03], .16, .26, { turn: [PI / 2, .5, 0], folds: 1, tails: 2 })))
}), tall: 1.5, fine: .5 }
/** Young drakes that fly along the road in a row. */
const drake: Model = { ...beast('herodrake', { ...WYVERN, high: .4, long: .46, neck: { at: [.19, .06, 0], parts: 4, long: .14, up: .7 }, tail: { at: [-.18, 0, 0], parts: 5, long: .19, up: -.08 }, wing: { at: [.03, .1, .1], parts: [.4, .48, .5], beat: .55, often: 1 }, blows: ['breath', 'dive', 'claw'] }, t => {
  const c = scale(0xd2c4a0, 0x5c7890), d = scale(0x4a6680), web = leather(0x9a7654, 0x5e6a7c), horn = bone(0xe0d2b0), { f, b } = t
  t.trunk(c, [.13, .115], [.15, .13], [.185, .155], { brisket: .2, rump: .18 }).neck(c, .12, .072, { sink: .09 }).skull('dragon', d, .95, { eye: lamp(0xe8b848), horn }).legs('hind', c, [.08, .046, .032], 'talon').tail(d, .105, .03, (g, l) => { for (const roll of [0, PI / 2]) g.plate(horn, [-l * .8, 0, 0], [[-.24, 0], [-.05, .075], [.06, 0], [-.05, -.075]], .024, { sharp: true, turn: [0, 0, roll] }) }).leathery(web, d, { deep: .58 }).ridge(horn, 'spike', .13, .18, .09)
  t.on(b.CHEST, () => { f.hoop(brass, [.08, .02, 0], .175, .02, { round: 13, turn: AHEAD, tall: 1.6 }); f.gem(gem(0x8fc0f4), [.23, -.05, 0], .032, .09, { turn: AHEAD, foot: .4 }) }).on(0, () => { f.loft(BLUE, [0, .02, 0], [[-.1, 0, .135, .115], [.12, .0, .15, .13]], { round: 11 }); f.both(() => f.drape(BLUE, [.01, .02, .128], .24, .18, { turn: [PI / 2, 0, 0], folds: 1, deep: .016, tails: 3 })) })
}), tall: 1.05, fine: .6 }

/** The other shapes, for whoever wants them without the rest. */
export const WILD: Kin = { wolf, bear, bearform, boar, deer, horse, hydra, whitetiger, bombrat, falcon, dragon, herodrake: drake }
