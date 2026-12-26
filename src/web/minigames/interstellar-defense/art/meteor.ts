// The people of the meteors: basalt with fire in the cracks, crystals that hum, and nothing about them that is quite even.
import type { Model } from './figure'
import { cloth, lengths } from './figure'
import { dyed, EMBER, Forge, GEM, LAMP, paint, PLAIN, ROCK, TEAM, type Paint, type Vec } from './forge'
import { BALL, BODY, biped, type Biped, CHEST, CORE, crawler, type Crawler, FIST, flyer, FOOT, HAND, HEAD, HIPS, HULK, ARM, JAW, LEG, legBone, MOTE, NOSE, PACK, PROP, OFF, roller, SHIN, SNOUT, STERN, TAIL } from './moves'
import { AHEAD, strap } from './parts'

const rock = paint(0x8d858c, ROCK, .25), dark = paint(0x645c68, ROCK, .2, undefined, 'seared'), sand = paint(0xb7a58d, ROCK, .2), slate = paint(0x565263, ROCK, .3), scale = dyed(slate), chalk = dyed(paint(0xa39b92, ROCK, .2)), painted = paint(0xffffff, TEAM, .2, undefined, 'stone')
const lava = paint(0xf0762c, EMBER), hot = paint(0xffa23c, LAMP), gem = paint(0x4b6584, GEM, .95, 0x9db5d2), violet = paint(0x4c467a, GEM, .95, 0x988ec4), deep = paint(0x2f3e58, GEM, .95, 0x6484a8), weave = cloth(0xb4aca6), ash = paint(0x4f4c5b, PLAIN, .1, 0x5d5a6b, 'woven'), wrap = dyed(paint(0x8b7355, PLAIN, .1, undefined, 'woven')), moss = paint(0x75695a, ROCK, .05, 0x8d8070)

/** Pillars of basalt that have grown side by side, each to its own height. */
const pillars = (f: Forge, look: Paint, r: number, spots: readonly (readonly [x: number, z: number, tall: number])[]) => { for (const [x, z, tall] of spots) f.gem(look, [x, 0, z], r, tall, { sides: 6, tip: .07, foot: 0 }) }
const crystals = (f: Forge, look: Paint, spots: readonly (readonly [at: Vec, r: number, tall: number, turn: Vec])[]) => { for (const [at, r, tall, turn] of spots) f.gem(look, at, r, tall, { turn }) }
/** A fist of stone, closed around something. */
const knuckles = (f: Forge, look: Paint, y: number, w: number, seed: number) => f.rock(look, [0, y, .006 * w], [.074 * w, .072 * w, .06 * w], seed, { fine: w > 2 ? 1 : 0, rough: .1 }).fine(() => { const edge = w > 2 ? .24 : 0; for (let k = 0; k < 4; k++) f.block(look, [(-.047 + k * .031) * w, y - (.05 - Math.abs(k - 1.4) * .006) * w, -.018 * w], [.031 * w, .05 * w, .088 * w], { edge, turn: [(k - 1.5) * .05, (k - 1.5) * .16, 0] }); f.block(look, [.06 * w, y + .002 * w, -.03 * w], [.036 * w, .082 * w, .046 * w], { edge, turn: [0, .35, 0] }) })
const toes = (f: Forge, look: Paint, x: number, y: number, w: number) => f.fine(() => { for (const z of [-.062, 0, .062]) f.block(look, [x - Math.abs(z) * .5 * w, y, z * w], [.085 * w, .058 * w, .052 * w], { edge: .24, taper: [.7, .8], turn: [z * 2, 0, 0] }) })
/** Two eyes that burn deep below a brow. */
const eyes = (f: Forge, [x, y, z]: Vec, r: number, look: Paint, wide = 1) => f.both(() => f.block(hot, [x, y, z], [r * .7, r * .8, r * 1.7], { edge: 0, turn: [-.3, 0, .16] })).block(look, [x - r * .8, y + r * 1.25, 0], [r * 3.2, r * 1.3, z * 2 + r * 4.4 * wide], { edge: .3, turn: [0, -.16, 0], taper: [.8, .86] })
/** A glowing eye that lies deep in a big head. */
const glare = (f: Forge, spot: Vec, r: number, turn: Vec) => f.ball(hot, spot, [r * .55, r * .62, r * 1.25], { round: 8, turn })
/** A belt, and cloth that hangs from it in front and behind. */
const girdle = (f: Forge, w: number, { long = .4, y = .0 }: { long?: number; y?: number } = {}) => f.on(HIPS).turned(strap, [0, y - .02, 0], [[.158 * w, 0], [.172 * w, .02], [.172 * w, .05], [.158 * w, .07]], { round: 11, wide: 1.24 }).hanging(weave, [.17 * w, y, 0], .19 * w, long, { folds: 2, deep: .014, flare: 1.15, ragged: .5, turn: [0, .16, 0] }).hanging(weave, [-.165 * w, y, 0], .24 * w, long * 1.1, { folds: 2, deep: .016, flare: 1.2, ragged: .5, turn: [0, -.1, 0] }).middle(() => f.rock(chalk, [.178 * w, y + .014, 0], [.026, .042, .05], 3, { fine: 0 }))

/** A body of stones laid on each other, with fire in the joints. */
const stone = (f: Forge, build: Biped, { w = 1, look = rock, other = dark, seed = 1, head = true, chest = 1 }: { w?: number; look?: Paint; other?: Paint; seed?: number; head?: boolean; chest?: number } = {}) => {
  const { thigh, shin, arm, fore, ankle } = lengths(build), c = w * chest
  f.on(HIPS).rock(other, [0, 0, 0], [.155 * w, .115, .19 * w], seed); girdle(f, w)
  f.on(CHEST).ball(lava, [.0, .08, 0], [.105 * w, .1, .145 * w], { round: 8 }).rock(other, [.018, .05, 0], [.15 * w, .062, .19 * w], seed + 2, { rough: .12 }).middle(() => f.rock(look, [.022, .13, 0], [.16 * w, .055, .21 * w], seed + 20, { rough: .12 }))
    .rock(look, [-.03 * c, .29, 0], [.18 * c, .2, .28 * c], seed + 1, { rough: .13 }).both(() => f.rock(look, [.075 * c, .305, .105 * c], [.13 * c, .125, .13 * c], seed + 21, { rough: .1, turn: [.2, .1, 0] }))
    // On the back pillars of basalt have grown.
    .middle(() => f.at([-.13 * c, .2, 0], [0, .42, 0], () => pillars(f, other, .055 * c, [[0, 0, .33 * c], [-.03 * c, .1 * c, .26 * c], [-.02 * c, -.1 * c, .29 * c], [.05 * c, .15 * c, .19 * c], [.05 * c, -.16 * c, .2 * c]])))
  if (head) { f.on(HEAD).rock(look, [-.01, .135, 0], [.135 * w, .135, .13 * w], seed + 3, { rough: .1 }).rock(other, [.045 * w, .045, 0], [.105 * w, .05, .1 * w], seed + 22, { rough: .1, fine: 0 }); eyes(f, [.128 * w, .135, .055 * w], .03, look); f.fine(() => f.block(look, [.14 * w, .098, 0], [.04, .055, .04], { edge: .2, taper: [.6, .7] })).rock(chalk, [-.03, .235, 0], [.1 * w, .05, .1 * w], seed + 23, { fine: 0, rough: .12 }) }
  f.both(s => {
    f.on(LEG[s]).ball(lava, [-.01, .0, 0], [.066 * w, .066, .066 * w], { round: 7 }).rock(look, [.01, -thigh * .47, 0], [.104 * w, thigh * .42, .104 * w], seed + 4 + s, { rough: .13 })
    f.on(SHIN[s]).ball(lava, [-.012, .01, 0], [.052 * w, .055, .054 * w], { round: 7 }).rock(chalk, [.048 * w, .012, 0], [.05 * w, .068, .07 * w], seed + 24 + s, { fine: 0, rough: .12 }).rock(other, [.01, -shin * .53, 0], [.098 * w, shin * .43, .1 * w], seed + 6 + s, { rough: .13 }).fine(() => f.turned(strap, [.01, -shin * .72, 0], [[.086 * w, 0], [.098 * w, .02], [.096 * w, .05], [.088 * w, .07]], { round: 9 }))
    f.on(FOOT[s]).rock(look, [.035 * w, -ankle * .38, 0], [.14 * w, ankle * .7, .098 * w], seed + 8 + s, { rough: .1 }); toes(f, look, .15 * w, -ankle * .66, w)
    f.on(ARM[s]).rock(look, [0, .0, -.004], [.125 * w, .122, .116 * w], seed + 10 + s, { rough: .12 }).rock(painted, [-.004, .07, -.012], [.108 * w, .062, .104 * w], seed + 26 + s, { rough: .1 }).rock(other, [0, -arm * .62, 0], [.07 * w, arm * .32, .07 * w], seed + 12 + s)
    f.on(HAND[s]).ball(lava, [0, 0, 0], [.05 * w, .05, .05 * w], { round: 7 }).rock(look, [0, -fore * .48, 0], [.088 * w, fore * .38, .088 * w], seed + 14 + s, { rough: .13 }).fine(() => f.turned(strap, [0, -fore * .84, 0], [[.052 * w, 0], [.066 * w, .02], [.07 * w, .06], [.06 * w, .08]], { round: 8 })); knuckles(f, other, -fore * .98, w, seed + 16 + s)
  })
}

const slingerB: Biped = { carry: 'throw', hip: .86, thigh: .42, shin: .4, wide: .14, shoulder: [0, .38, .29], neck: [.03, .46, 0], arm: .32, fore: .4, feet: [.19, .12], stride: 1.9, flat: .3 }
const slinger: Model = {
  rig: biped(slingerB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.45, 0]]],
  build(f) {
    stone(f, slingerB, { w: 1.08, seed: 11 })
    // A bag full of stones hangs from a strap, a scarf blows behind, and the next stone is in the hand.
    f.on(CHEST).bent(strap, [[-.1, .46, -.16], [.07, .47, -.2], [.215, .35, -.1], [.235, .22, .04], [.14, .08, .2], [-.05, .03, .25]], .035, { round: 6, flat: .36, open: true }).ball(strap, [-.13, .02, .23], [.13, .14, .11], { round: 10 }).fine(() => { for (let k = 0; k < 4; k++) f.rock(k % 2 ? rock : chalk, [-.19 + k * .045, .12 + (k % 2) * .02, .19 + (k % 3) * .035], [.05, .045, .045], 30 + k, { fine: 0 }) }).turned(weave, [-.0, .4, 0], [[.17, 0], [.18, .045], [.13, .095], [.09, .1]], { round: 11, wide: 1.1 })
    f.on(PACK).hanging(weave, [-.075, .14, .05], .17, .56, { folds: 2, deep: .02, flare: 1.3, ragged: .5, turn: [0, -.18, 0] })
    f.on(PROP).rock(rock, [0, .02, 0], [.1, .1, .1], 21, { rough: .15 }).only({ rank: 1 }, () => f.gem(gem, [0, .06, 0], .04, .12)); f.only({ gear: 1 }, () => { f.on(ARM[0]); crystals(f, gem, [[[0, .09, 0], .05, .2, [0, 0, -.4]], [[-.05, .07, .02], .03, .13, [0, .6, -.5]]]) }).only({ gear: 2 }, () => { f.on(HEAD); crystals(f, gem, [[[-.04, .24, 0], .045, .2, [0, .2, 0]], [[-.05, .22, .06], .03, .13, [0, .3, .5]]]) })
  },
}
const slabB: Biped = { carry: 'shield', hip: .92, thigh: .45, shin: .42, wide: .17, shoulder: [0, .42, .34], neck: [.05, .5, 0], arm: .34, fore: .42, feet: [.23, .14], stride: 1.9, size: 1.03, flat: .34 }
const slab: Model = {
  rig: biped(slabB), leaving: 'pieces', shield: [OFF, [.06, 0, 0], .56, 1.42], edge: [[PROP, [.2, 0, 0], [.6, .1, 0]]],
  build(f) {
    stone(f, slabB, { w: 1.28, look: dark, other: rock, seed: 31 })
    // A gravestone of a shield: a frame, a sign carved into it, and fire in its cracks.
    f.on(OFF).at([.07, 0, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(dark, [0, 0, 0], [[-.46, -.78], [.4, -.8], [.54, -.4], [.5, .5], [.2, .8], [-.26, .74], [-.56, .36], [-.52, -.36]], .17, { edge: .22 }).middle(() => { for (const [x, y, a, long] of [[-.545, -.0, 1.6, .66], [.52, .05, 1.52, .8], [.35, .64, -.79, .38], [-.4, .56, .87, .44], [-.03, -.77, -.03, .8]] as const) f.block(chalk, [x * .94, y * .95, -.07], [long, .1, .1], { turn: [0, a, 0], edge: .24, taper: [.94, .8] }) })
      f.plate(painted, [0, .06, -.09], [[-.24, .0], [-.08, -.08], [0, -.36], [.08, -.08], [.24, .0], [.09, .08], [0, .3], [-.09, .08]], .05).middle(() => f.hoop(chalk, [0, .06, -.088], .31, .02, { turn: [0, 0, Math.PI / 2], round: 16 }))
      f.fine(() => { for (let k = 0; k < 5; k++) { const a = .5 + k * 1.25; f.block(chalk, [Math.cos(a) * .4, .06 + Math.sin(a) * .5, -.088], [.05, .1, .02], { edge: 0, turn: [0, a, 0] }) } f.bent(strap, [[-.16, -.1, .08], [-.12, .0, .19], [-.16, .12, .08]], .035, { round: 6, open: true }) })
      f.only({ gear: 1 }, () => crystals(f, gem, [[[-.46, .5, 0], .085, .34, [0, 0, 0]], [[-.38, .56, .02], .05, .2, [0, .3, .2]], [[.44, .56, 0], .075, .28, [0, -.5, 0]]])).only({ rank: 3 }, () => f.both(() => f.block(hot, [0, 0, -.09], [.02, .02, .8])))
    })
    // The other hand has a boulder on a stick, tied down with leather.
    f.on(PROP).pipe(strap, [-.14, 0, 0], .03, .034, .5, 7).rock(rock, [.48, .02, 0], [.17, .16, .15], 40).middle(() => { f.rock(dark, [.6, -.04, .04], [.1, .11, .12], 41, { fine: 0 }); f.turned(strap, [.44, .02, 0], [[.155, 0], [.17, .03], [.155, .06]], { round: 9, turn: AHEAD }) }); f.only({ gear: 2 }, () => { f.on(HEAD).both(() => f.gem(violet, [-.02, .2, .1], .05, .22, { turn: [0, .3, .5] })) })
  },
}
const splitterB: Biped = { carry: 'fists', hip: .8, thigh: .4, shin: .36, wide: .2, shoulder: [0, .46, .4], neck: [.12, .44, 0], arm: .42, fore: .5, feet: [.26, .14], stride: 1.8, size: 1.06, lean: .22, flat: .4 }
const splitter: Model = {
  rig: biped(splitterB), leaving: 'pieces', edge: [[HAND[0], [0, -.2, 0], [0, -.68, 0]], [HAND[1], [0, -.2, 0], [0, -.68, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(splitterB), w = 1.05
    // Crystals that have grown out of some lumps of rock, dark at the root and clear at the tip.
    f.on(HIPS).gem(deep, [0, -.18, 0], .2 * w, .42, { tip: .3, foot: .3 }).rock(chalk, [0, -.02, 0], [.19, .1, .24], 41, { fine: 0 }).middle(() => f.hanging(weave, [.19, -.02, 0], .2, .3, { folds: 2, deep: .012, ragged: .5, turn: [0, .2, 0] }))
    f.on(CHEST).gem(deep, [0, -.06, 0], .32 * w, .74, { sides: 7, tip: .4, foot: .3 }).both(() => f.gem(gem, [-.08, .2, .2 * w], .17 * w, .56, { turn: [0, .3, .5] }).gem(gem, [.1, .16, .14 * w], .14 * w, .4, { turn: [.2, -.12, .3], tip: .45 })).middle(() => { f.gem(gem, [-.2, .1, 0], .13 * w, .5, { turn: [0, .9, 0] }); f.rock(chalk, [.12, .06, 0], [.2, .09, .25], 42, { fine: 0 }).rock(painted, [.27 * w, .2, 0], [.06, .1, .11], 43, { fine: 0 }) })
    f.on(HEAD).gem(gem, [0, -.04, 0], .13 * w, .32, { tip: .5 }).block(rock, [.07, .135, 0], [.12, .045, .2], { edge: 0, turn: [0, -.15, 0] }).both(() => f.block(hot, [.115 * w, .098, .046 * w], [.03, .026, .042], { edge: 0, turn: [-.3, 0, .16] }).gem(gem, [-.04, .1, .06], .05, .2, { turn: [0, .5, .5] }))
    f.both(s => {
      f.on(LEG[s]).gem(deep, [0, .06, 0], .11 * w, thigh + .12, { turn: [0, Math.PI, 0], tip: .2 }).fine(() => f.rock(chalk, [.04, -.1, .03], [.09, .11, .09], 44, { fine: 0 })); f.on(SHIN[s]).gem(gem, [0, .06, 0], .1 * w, shin + .1, { turn: [0, Math.PI, 0], tip: .3 }); f.on(FOOT[s]).gem(gem, [-.1, -.05, 0], .085 * w, .32, { turn: AHEAD }).fine(() => f.rock(rock, [-.03, -.02, 0], [.09, .06, .09], 45, { fine: 0 }))
      f.on(ARM[s]).gem(deep, [0, .16, 0], .14 * w, arm + .2, { turn: [0, Math.PI, 0], tip: .2 }).rock(painted, [0, .15, -.02], [.185, .1, .175], 46 + s, { fine: 0 }); f.on(HAND[s]).gem(gem, [0, .06, 0], .16 * w, fore + .22, { turn: [0, Math.PI, 0], tip: .35, sides: 7 }).turned(painted, [0, -.16, 0], [[.15 * w, 0], [.182 * w, .025], [.186 * w, .075], [.156 * w, .1]], { round: 8 }).middle(() => f.gem(deep, [.06, -.06, .07], .07, .38, { turn: [0, Math.PI - .16, .1], tip: .5 }))
    })
    f.only({ gear: 1 }, () => { f.on(CHEST).gem(violet, [-.12, .4, .12], .09, .44, { turn: [0, .3, .2] }).gem(violet, [-.12, .4, -.12], .09, .4, { turn: [0, .4, -.3] }) }).only({ rank: 3 }, () => { f.on(CHEST).ball(hot, [.2, .32, 0], [.12, .14, .14], { round: 8 }) })
  },
}
const shardB: Biped = { carry: 'claw', hip: .42, thigh: .22, shin: .2, ankle: .05, wide: .1, waist: .06, shoulder: [0, .2, .18], neck: [.05, .24, 0], arm: .18, fore: .24, feet: [.13, .08], stride: 1.1, lift: .14, flat: .2 }
const shard: Model = {
  rig: biped(shardB), leaving: 'light', edge: [[HAND[0], [0, -.1, 0], [0, -.34, 0]]],
  build(f) {
    f.on(HIPS).gem(deep, [0, -.08, 0], .1, .2); f.on(CHEST).gem(gem, [0, -.04, 0], .15, .4, { tip: .5 }).gem(violet, [-.06, .1, .08], .07, .26, { turn: [0, .4, .5] }).gem(deep, [-.08, .06, -.05], .06, .24, { turn: [0, .7, -.4] }).rock(chalk, [.08, .08, 0], [.08, .05, .1], 47, { fine: 0 }).rock(painted, [-.005, .215, 0], [.13, .045, .15], 49, { fine: 0 })
    f.on(HEAD).gem(gem, [0, -.02, 0], .08, .2, { tip: .5 }).rock(painted, [-.012, .112, 0], [.082, .036, .08], 50, { fine: 0 }).both(() => f.block(hot, [.068, .066, .03], [.022, .02, .028], { edge: 0 }))
    f.both(s => { f.on(LEG[s]).gem(deep, [0, .02, 0], .055, .26, { turn: [0, Math.PI, 0] }); f.on(SHIN[s]).gem(gem, [0, .02, 0], .05, .27, { turn: [0, Math.PI, 0] }); f.on(ARM[s]).gem(deep, [0, .04, 0], .06, .24, { turn: [0, Math.PI, 0] }).rock(painted, [0, .035, 0], [.06, .04, .06], 48, { fine: 0 }); f.on(HAND[s]).gem(violet, [0, .03, 0], .065, .38, { turn: [0, Math.PI, 0], tip: .6 }) })
  },
}
const rollerM: Model = {
  rig: roller({ r: .8, fist: [.34, -.18, .98] }), leaving: 'pieces', edge: [[FIST[0], [0, 0, 0], [.26, 0, 0]]],
  build(f) {
    // A boulder with bands painted around it and crystals in its hollows.
    f.on(BALL).rock(dark, [0, 0, 0], [.785, .785, .77], 51, { rough: .03, fine: 2, soft: .6 }).middle(() => {
      for (let k = 0; k < 3; k++) f.at([0, 0, 0], [k * 1.2 + .2, 1.1 + k * .5, .4], () => f.turned(k === 1 ? chalk : painted, [0, .16 - k * .12, 0], [[.69, -.06], [.792, -.045], [.792, .045], [.69, .06]], { round: 26 }))
      for (let k = 0; k < 7; k++) f.at([0, 0, 0], [k * 2.1, k * 1.9 + .3, 0], () => f.gem(k % 2 ? gem : deep, [0, .7, 0], .09, .25).fine(() => f.gem(gem, [.08, .68, .04], .05, .19, { turn: [0, -.5, .3] }).rock(rock, [-.02, .74, 0], [.19, .075, .17], 70 + k, { fine: 0 })))
    })
    // From afar one band is left of three, broad enough for the colour of its side.
    if (f.far > 1) f.at([0, 0, 0], [.2, 1.1, .4], () => f.turned(painted, [0, .1, 0], [[.74, -.15], [.9, -.11], [.9, .11], [.74, .15]], { round: 18 }))
    // The ball turns behind a mask that always looks ahead.
    const over = (y: number, z: number, r = .815): Vec => [Math.sqrt(r * r - y * y - z * z), y, z]
    f.on(CORE).both(() => glare(f, over(.19, .17, .79), .085, [-.24, 0, .16])).bent(rock, [over(.08, -.5), over(.3, -.3), over(.33, 0), over(.3, .3), over(.08, .5)], [.05, .1, .125, .1, .05], { round: 7, flat: .72 }).bent(dark, [over(.02, -.44), over(-.05, -.24), over(-.09, 0), over(-.05, .24), over(.02, .44)], [.03, .07, .085, .07, .03], { round: 6, flat: .7 })
      .bent(rock, [over(.33, 0, .83), over(.18, 0, .84), over(.02, 0, .85)], [.05, .04, .06], { round: 6 }).middle(() => f.both(() => f.rock(chalk, over(.43, .24, .82), [.13, .07, .11], 57, { fine: 0, turn: [.3, .5, 0] })))
    f.both(s => { f.on(FIST[s]).rock(rock, [0, 0, 0], [.25, .23, .21], 60 + s, { rough: .13 }).ball(lava, [-.2, .02, -.04], [.09, .09, .09], { round: 7 }).rock(painted, [-.03, .15, .01], [.17, .1, .15], 62 + s, { fine: 0, rough: .12 }).fine(() => { for (let k = 0; k < 4; k++) f.block(dark, [.19, .1 - k * .075, -.02], [.14, .064, .24], { edge: .22, turn: [0, -.1 - k * .12, 0] }); f.block(dark, [.1, .07, -.19], [.2, .09, .08], { edge: .22, turn: [-.4, 0, 0] }) }); f.on(MOTE[s]).rock(rock, [0, 0, 0], [.1, .08, .09], 64 + s, { fine: 0 }) })
    f.only({ gear: 1 }, () => f.both(s => { f.on(FIST[s]).gem(gem, [.1, .1, 0], .09, .34, { turn: [0, -.9, 0] }) })).only({ gear: 2 }, () => { f.on(BALL); for (let k = 0; k < 6; k++) f.at([0, 0, 0], [k * 1.05, .5, 0], () => f.gem(violet, [.7, 0, 0], .11, .36, { turn: AHEAD })) })
  },
}
const emberB: Biped = { carry: 'flames', hip: .94, feet: [.16, .1], shoulder: [0, .4, .26], stride: 2.1, flat: .28 }
const ember: Model = {
  rig: biped(emberB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.44, 0]], [HAND[1], [0, -.44, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(emberB)
    // A monk whose heart is a furnace: fire behind bars of basalt, and a robe of slate around it.
    f.on(HIPS).gown(ash, [0, 0, 0], [[.27, -.3], [.21, -.1], [.165, .1]], { folds: 6, deep: .012, wide: 1.12 }).turned(wrap, [0, .035, 0], [[.17, 0], [.192, .025], [.19, .06], [.165, .085]], { round: 12, wide: 1.12 }).middle(() => f.hanging(weave, [.2, .05, 0], .17, .52, { folds: 2, deep: .014, flare: 1.2, ragged: .4, turn: [0, .16, 0] }).hanging(weave, [-.19, .05, 0], .2, .5, { folds: 2, deep: .014, flare: 1.2, ragged: .4, turn: [0, -.12, 0] }))
    f.on(CHEST).ball(lava, [.015, .24, 0], [.165, .2, .175], { round: 12 }).both(() => f.plate(slate, [-.03, .22, .185], [[-.2, -.22], [.08, -.24], [.14, .04], [.06, .24], [-.18, .24]], .08, { turn: [-.35, 0, 0] })).rock(dark, [-.12, .29, 0], [.15, .24, .21], 71)
      .middle(() => { for (const y of [.14, .24, .34]) f.bent(slate, [[.03, y, -.17], [.165, y - .012, -.085], [.195, y - .02, 0], [.165, y - .012, .085], [.03, y, .17]], .019, { round: 5, open: true }); f.bent(slate, [[.12, .06, 0], [.2, .2, 0], [.15, .4, 0]], .023, { round: 5, open: true }) }).turned(painted, [-.01, .39, 0], [[.17, 0], [.2, .03], [.15, .085], [.09, .09]], { round: 11, wide: 1.3 })
    f.on(HEAD).ball(lava, [.01, .12, 0], [.095, .125, .1], { round: 10 }).both(() => f.husk(ash, [-.03, .1, 0], [.16, .195, .145], { along: [-1, .62], down: [0, 2.1], cells: [6, 4], lining: ash }).middle(() => f.husk(chalk, [-.03, .1, 0], [.166, .203, .151], { along: [.5, .65], down: [0, 2.1], cells: [2, 5] })).block(paint(0xfff0a0, LAMP), [.1, .128, .04], [.024, .022, .036], { edge: 0, turn: [-.3, 0, .16] })).middle(() => { for (let k = 0; k < 3; k++) f.rod(hot, [-.05 + k * .03, .28, (k - 1) * .05], .026, 0, .14 + (k === 1 ? .1 : 0), { round: 5, open: true }) })
    f.both(s => {
      f.on(LEG[s]).rock(dark, [0, -thigh * .5, 0], [.09, thigh * .46, .09], 72 + s, { rough: .12 }).gown(ash, [-.01, 0, .01], [[.135, -thigh * .82], [.12, -thigh * .4], [.05, .04]], { folds: 5, deep: .01 })
      f.on(SHIN[s]).ball(lava, [-.012, .0, 0], [.05, .055, .05], { round: 7 }).fine(() => f.rock(slate, [.036, .012, 0], [.046, .075, .062], 78 + s, { fine: 0, rough: .12 })).rock(slate, [.012, -shin * .52, 0], [.082, shin * .44, .085], 74 + s, { rough: .12 }).fine(() => f.turned(wrap, [.01, -shin * .8, 0], [[.07, 0], [.084, .02], [.086, .06], [.076, .08]], { round: 8 })); f.on(FOOT[s]).rock(dark, [.045, -.03, 0], [.135, .062, .08], 80 + s, { rough: .1 }); toes(f, slate, .15, -.055, .84)
      f.on(ARM[s]).rock(slate, [0, 0, 0], [.115, .105, .105], 82 + s).rock(painted, [0, .06, -.008], [.095, .05, .09], 84 + s, { fine: 0 }).bent(lava, [[0, 0, 0], [0, -arm, 0]], .042, { round: 7, open: true }).middle(() => f.rock(slate, [.01, -arm * .6, .012], [.058, arm * .26, .062], 86 + s))
      f.on(HAND[s]).turned(slate, [0, -fore * .82, 0], [[.062, 0], [.07, .06], [.09, .2], [.066, .27]], { round: 7 }).middle(() => f.turned(wrap, [0, -fore * .46, 0], [[.082, 0], [.093, .02], [.09, .045]], { round: 8 })).ball(hot, [0, -fore, 0], [.068, .082, .068], { round: 8 }).middle(() => f.rod(hot, [0, -fore - .02, 0], .044, 0, .19, { turn: [0, Math.PI, 0], round: 6, open: true })).fine(() => { for (let k = 0; k < 3; k++) { const a = k * 2.1; f.bent(slate, [[Math.cos(a) * .05, -fore * .84, Math.sin(a) * .05], [Math.cos(a) * .085, -fore * .97, Math.sin(a) * .085], [Math.cos(a) * .05, -fore * 1.12, Math.sin(a) * .05]], [.018, .017, .005], { round: 4 }) } })
    })
    f.only({ gear: 2 }, () => { f.on(PACK).both(() => f.gem(violet, [-.06, .1, .12], .05, .3, { turn: [0, .5, .4] })) })
  },
}
const beast: Pick<Crawler, 'stride' | 'lift' | 'bob' | 'flat'> = { stride: 1.6, lift: .16, bob: .025, flat: .5 }
const limbs = (f: Forge, build: Crawler, look: Paint, other: Paint, w: number, seed: number) => build.legs.forEach(({ a, b }, k) => f.both(s => {
  f.on(legBone(k, s)).rock(look, [0, -a * .42, 0], [w * 1.04, a * .58, w * 1.04], seed + k * 4 + s, { rough: .13 }).middle(() => f.rock(chalk, [0, -a * .1, w * .5], [w * .7, w * .5, w * .62], seed + k * 4 + 50, { fine: 0 }))
  f.on(legBone(k, s) + 1).ball(lava, [0, 0, 0], [w * .56, w * .56, w * .56], { round: 8 }).rock(other, [0, -b * .5, 0], [w * .86, b * .5, w * .86], seed + k * 4 + 2 + s, { rough: .13 }).rock(look, [.03, -b + .06, 0], [w * 1.1, .1, w * 1.02], seed + 30 + k, { rough: .1, fine: 0 }).fine(() => { for (const z of [-.55, 0, .55]) f.block(look, [w * (1.1 - Math.abs(z) * .3), -b + .045, z * w], [w * .62, .08, w * .44], { edge: .22, taper: [.7, .8], turn: [z * .5, 0, 0] }) })
}))
const volcanoB: Crawler = { ...beast, bite: 'heave', high: .84, head: [.92, .02, 0], tail: [-.1, .3, 0], jaw: [.2, -.12, .1], legs: [{ at: [.56, -.14, .46], foot: [.68, .66], a: .4, b: .46 }, { at: [-.54, -.14, .46], foot: [-.64, .68], a: .4, b: .46 }] }
const volcano: Model = {
  rig: crawler(volcanoB), leaving: 'pieces', muzzle: [[TAIL, [0, 1.0, 0]]],
  build(f) {
    limbs(f, volcanoB, dark, rock, .2, 90)
    f.on(BODY).rock(rock, [0, 0, 0], [.98, .44, .62], 100, { rough: .1, fine: f.far ? 1 : 2 }).rock(dark, [.5, .08, 0], [.44, .37, .52], 101, { rough: .13 }).both(() => f.fine(() => { for (let k = 0; k < 4; k++) f.rock(k % 2 ? dark : rock, [.5 - k * .34, -.02 + (k % 2) * .05, .54], [.2, .17, .13], 108 + k, { fine: 0 }) }))
    // The mountain on its back, open at the top. Ridges run down between the streams.
    f.on(TAIL).turned(dark, [-.02, -.12, 0], [[.76, -.04], [.62, .16], [.49, .42], [.385, .7], [.32, .95], [.26, .99], [.2, .86], [0, .82]], { round: 13, wide: .86, crease: .9 }).ball(lava, [-.02, .72, 0], [.23, .09, .21], { round: 10 })
      .middle(() => { for (let k = 0; k < 5; k++) { const a = k * 1.32 + .3; f.bent(lava, [[Math.cos(a) * .27, .83, Math.sin(a) * .235], [Math.cos(a + .12) * .385, .57, Math.sin(a + .12) * .331], [Math.cos(a - .02) * .485, .31, Math.sin(a - .02) * .417], [Math.cos(a + .1) * .6, .07, Math.sin(a + .1) * .516]], [.034, .032, .026, .006], { round: 5, flat: .7 }); f.bent(dark, [[Math.cos(a + .62) * .27, .84, Math.sin(a + .62) * .235], [Math.cos(a + .68) * .43, .46, Math.sin(a + .68) * .37], [Math.cos(a + .6) * .64, .02, Math.sin(a + .6) * .55]], [.05, .085, .06], { round: 5 }) } for (let k = 0; k < 7; k++) { const a = k * .9 + .1; f.rock(k % 3 === 1 ? dark : chalk, [-.02 + Math.cos(a) * .28, .86, Math.sin(a) * .245], [.105, .08 + (k % 3) * .035, .1], 112 + k, { fine: 0 }) } })
      .both(() => f.at([-.3, .06, .56], [.3, .2, -.45], () => pillars(f, rock, .07, [[0, 0, .34], [.12, .02, .27], [-.12, .02, .24], [.06, -.1, .42]]))).turned(painted, [-.02, .34, 0], [[.45, 0], [.488, .015], [.452, .12], [.41, .13]], { round: 13, wide: .86 }).both(() => f.rock(painted, [.42, .22, .36], [.23, .11, .16], 120, { rough: .1, turn: [0, 0, -.5] }))
    f.on(SNOUT).rock(rock, [.12, 0, 0], [.34, .25, .3], 104, { rough: .1 }).rock(dark, [.24, .17, 0], [.22, .08, .27], 105, { rough: .12 }).both(() => glare(f, [.4, .06, .13], .06, [-.5, 0, .2])).rock(chalk, [.02, .22, 0], [.2, .07, .2], 107, { fine: 0 }).fine(() => f.both(() => { f.rock(dark, [.42, -.02, .09], [.07, .05, .06], 109, { fine: 0 }); for (let k = 0; k < 3; k++) f.rod(sand, [.4 - k * .09, -.1, .11 + k * .025], .022, .004, .07, { round: 4, turn: [0, Math.PI, 0], open: true }) })); f.both(s => f.on(JAW[s]).rock(dark, [.1, -.03, 0], [.2, .08, .1], 106 + s, { fine: 0 }))
    f.only({ gear: 1 }, () => { f.on(TAIL); crystals(f, gem, [[[-.5, .16, .3], .1, .44, [0, .7, .5]], [[-.5, .16, -.3], .1, .4, [0, .7, -.5]]]) }).only({ gear: 2 }, () => { f.on(SNOUT).both(() => f.gem(violet, [.1, .16, .2], .08, .4, { turn: [0, -.2, .7] })) })
  },
}
const thornB: Crawler = { ...beast, bite: 'gore', high: .86, head: [.9, -.04, 0], tail: [-.86, 0, 0], jaw: [.24, -.14, .1], stride: 1.8, legs: [{ at: [.54, -.14, .44], foot: [.68, .64], a: .42, b: .48 }, { at: [-.52, -.14, .44], foot: [-.62, .66], a: .42, b: .48 }] }
const thorn: Model = {
  rig: crawler(thornB), leaving: 'pieces',
  build(f) {
    limbs(f, thornB, rock, dark, .19, 120)
    f.on(BODY).rock(dark, [0, 0, 0], [.96, .45, .59], 130, { rough: .1, fine: f.far ? 1 : 2 }).rock(rock, [-.1, .16, 0], [.74, .38, .48], 131, { rough: .13 })
    // Rows of crystal quills, longest in the middle, each growing out of a lump of its own.
    for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) { const x = .42 - k * .3, tall = .74 - Math.abs(k - 1.4) * .1 - Math.abs(j) * .16; f.gem(j ? gem : violet, [x, .38 - Math.abs(j) * .1, j * .28], .085, tall, { turn: [0, .42, j * .62], tip: .55 }).fine(() => f.gem(deep, [x + .09, .38 - Math.abs(j) * .1, j * .28 + (j || .5) * .06], .045, tall * .5, { turn: [0, .2, j * .7 + .3], tip: .55 })); if (j) f.fine(() => f.rock(chalk, [x + .02, .42 - Math.abs(j) * .1, j * .3], [.15, .07, .13], 140 + k * 3 + j, { fine: 0 })); else f.rock(painted, [x + .03, .475 - Math.abs(k - 1.3) * .025, 0], [.17, .07, .16], 140 + k * 3, { fine: 0 }) }
    f.both(() => { for (let k = 0; k < 3; k++) f.rock(k === 1 ? chalk : painted, [.42 - k * .34, .02, .57], [.2, .12, .07], 152 + k, { rough: .1, fine: 0 }) })
    f.on(SNOUT).rock(rock, [.12, 0, 0], [.36, .24, .28], 134, { rough: .1 }).rock(dark, [.22, .14, 0], [.18, .08, .25], 135, { fine: 0 }).both(() => glare(f, [.415, .045, .12], .058, [-.5, 0, .2])).gem(gem, [.34, .08, 0], .1, .56, { turn: [0, -.95, 0], tip: .6 }).both(() => f.gem(gem, [.1, .16, .18], .075, .42, { turn: [.3, -.5, .5], tip: .6 }).fine(() => { f.rock(dark, [.44, -.03, .08], [.06, .045, .05], 139, { fine: 0 }); for (let k = 0; k < 3; k++) f.rod(sand, [.42 - k * .09, -.1, .1 + k * .025], .02, .004, .065, { round: 4, turn: [0, Math.PI, 0], open: true }) })); f.both(s => f.on(JAW[s]).rock(dark, [.1, 0, 0], [.18, .07, .09], 136 + s, { fine: 0 })); f.on(TAIL).rock(rock, [-.08, 0, 0], [.24, .14, .16], 138, { rough: .13 }).gem(gem, [-.2, .02, 0], .08, .5, { turn: [0, 1.3, 0], tip: .6 }).middle(() => f.both(() => f.gem(deep, [-.16, .03, .06], .05, .3, { turn: [.4, 1.2, 0], tip: .6 })))
    f.only({ gear: 1 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.gem(gem, [.46 - k * .42, .06, .52], .08, .42, { turn: [0, .1, 1.2], tip: .6 }) }) }).only({ rank: 3 }, () => { f.on(BODY).ball(paint(0xb79fd4, LAMP), [-.05, .44, 0], [.2, .12, .18], { round: 8 }) })
  },
}
const hillB: Biped = { carry: 'fists', hip: .72, thigh: .34, shin: .32, ankle: .1, wide: .26, waist: .14, shoulder: [0, .5, .52], neck: [.3, .4, 0], arm: .46, fore: .56, feet: [.34, .12], stride: 1.5, lift: .16, bob: .02, lean: .08, size: 3.55, flat: .46 }
const hill: Model = {
  rig: biped(hillB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.6, 0]], [HAND[1], [0, -.6, 0]]], edge: [[HAND[0], [0, -.3, 0], [0, -.75, 0]], [HAND[1], [0, -.3, 0], [0, -.75, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(hillB)
    f.on(HIPS).rock(dark, [0, .02, 0], [.28, .18, .34], 150, { rough: .12 }).middle(() => { f.hanging(weave, [.27, .04, 0], .26, .4, { folds: 3, deep: .014, flare: 1.1, ragged: .5, turn: [0, .1, 0] }); f.hanging(weave, [-.27, .04, 0], .32, .42, { folds: 3, deep: .014, flare: 1.1, ragged: .5, turn: [0, -.1, 0] }) })
    f.on(CHEST).rock(rock, [-.02, .3, 0], [.41, .39, .55], 151, { rough: .1, fine: f.far ? 1 : 2 }).rock(dark, [-.16, .5, 0], [.32, .27, .46], 152, { rough: .13 }).both(() => f.rock(dark, [.24, .3, .2], [.18, .2, .22], 153, { rough: .12 })).middle(() => f.at([-.3, .14, 0], [0, .5, 0], () => pillars(f, dark, .08, [[0, 0, .5], [-.03, .14, .42], [-.01, -.14, .45], [.05, .27, .3], [.05, -.27, .33]])))
    // Lichen, a few crystals, and what is left of a temple have settled on its shoulders.
    f.rock(moss, [-.12, .66, .02], [.28, .11, .36], 156, { rough: .14 }).both(() => f.rock(painted, [.3, .5, .15], [.09, .08, .17], 157, { fine: 0, turn: [.3, .3, 0] })).middle(() => {
      crystals(f, gem, [[[-.26, .7, .22], .06, .3, [0, .2, .3]], [[-.3, .7, -.14], .08, .38, [0, .3, -.2]], [[-.32, .68, -.04], .05, .24, [0, .5, .1]]])
      f.block(chalk, [-.06, .775, .04], [.34, .04, .3], { edge: .2 }); for (const [x, z, tall] of [[-.18, -.06, .24], [-.18, .14, .24], [.05, -.06, .17], [.05, .14, .24]] as const) f.rod(sand, [x, .79, z], .026, .022, tall, { round: 7 }).fine(() => f.block(sand, [x, .8, z], [.07, .02, .07], { edge: 0 }).block(sand, [x, .79 + tall, z], [.064, .022, .064], { edge: 0 })); f.block(chalk, [-.18, 1.055, .04], [.07, .045, .3], { edge: .2 }).block(chalk, [-.065, 1.055, .14], [.29, .045, .07], { edge: .2 }).fine(() => f.block(sand, [.13, .81, -.08], [.12, .045, .05], { turn: [.7, 0, .2], edge: .2 }))
    })
    f.on(HEAD).rock(rock, [0, .06, 0], [.16, .15, .16], 154, { rough: .1 }).rock(dark, [.06, -.05, 0], [.13, .07, .14], 158, { fine: 0 }); eyes(f, [.148, .075, .065], .034, rock, .7); f.rock(chalk, [-.02, .18, 0], [.13, .06, .14], 155, { fine: 0 }).fine(() => f.block(rock, [.16, .03, 0], [.05, .06, .05], { edge: .2, taper: [.6, .7] }))
    f.both(s => {
      f.on(LEG[s]).rock(dark, [0, -thigh * .5, 0], [.18, thigh * .62, .18], 160 + s, { rough: .13 }); f.on(SHIN[s]).ball(lava, [0, 0, 0], [.11, .09, .11], { round: 7 }).rock(rock, [0, -shin * .5, 0], [.17, shin * .52, .17], 162 + s, { rough: .13 }).rock(chalk, [.12, .0, 0], [.07, .1, .12], 176 + s, { fine: 0 }); f.on(FOOT[s]).rock(dark, [.04, -.03, 0], [.22, .09, .18], 164 + s, { rough: .1 }); toes(f, rock, .23, -.06, 1.9)
      f.on(ARM[s]).rock(rock, [0, .02, 0], [.24, .23, .22], 166 + s, { rough: .12 }).rock(painted, [-.01, .15, -.02], [.18, .1, .17], 178 + s, { rough: .12 }).rock(dark, [0, -arm * .6, 0], [.13, arm * .36, .13], 168 + s, { rough: .13 }).middle(() => f.rock(moss, [-.1, .18, .03], [.12, .07, .11], 180 + s, { fine: 0 })); f.on(HAND[s]).ball(lava, [0, 0, 0], [.092, .092, .092], { round: 7 }).rock(rock, [0, -fore * .5, 0], [.185, fore * .44, .185], 170 + s, { rough: .12 }).middle(() => f.turned(strap, [0, -fore * .74, 0], [[.155, 0], [.175, .02], [.17, .06], [.15, .08]], { round: 10 })); knuckles(f, dark, -fore - .02, 2.5, 172 + s)
    })
    f.only({ gear: 1 }, () => f.both(s => { f.on(ARM[s]); crystals(f, violet, [[[0, .2, -.04], .055, .3, [0, 0, -.5]], [[-.08, .18, -.08], .045, .24, [0, .5, -.7]]]) })).only({ gear: 2 }, () => f.both(s => { f.on(HAND[s]); for (let k = 0; k < 3; k++) f.gem(gem, [.1 - k * .1, -.54, 0], .05, .28, { turn: [0, Math.PI, 0], tip: .6 }) }))
  },
}
const raiserB: Biped = { carry: 'staff', hip: 1.0, feet: [.15, .1], shoulder: [0, .4, .23], stride: 2, size: 1.03, flat: .26 }
const raiser: Model = {
  rig: biped(raiserB), leaving: 'pieces', muzzle: [[PROP, [.86, 0, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(raiserB)
    // Slender sandstone, a skirt with scales of slate over it, a staff as tall as herself.
    f.on(HIPS).gown(weave, [0, 0, 0], [[.225, -.28], [.19, -.1], [.14, .1]], { folds: 8, deep: .014, wide: 1.16 }).turned(wrap, [0, .055, 0], [[.142, 0], [.16, .02], [.158, .05], [.14, .07]], { round: 11, wide: 1.14 }).fine(() => { for (let r = 0; r < 2; r++) for (let k = 0; k < 9; k++) { const a = (k + r * .5) / 9 * Math.PI * 2, d = .185 + r * .034; f.block(scale, [Math.cos(a) * d, -.03 - r * .1, Math.sin(a) * d * 1.16], [.016, .12, .1], { turn: [a, .28, 0], taper: [1, .8], edge: 0 }) } })
    f.on(CHEST).rock(sand, [-.01, .27, 0], [.135, .15, .185], 180, { rough: .08 }).turned(sand, [0, -.03, 0], [[.1, 0], [.092, .1], [.115, .2]], { round: 8, wide: 1.2 }).turned(painted, [-.004, .36, 0], [[.18, 0], [.178, .02], [.11, .075], [.06, .09]], { round: 11, wide: 1.2 }).middle(() => f.gem(gem, [.13, .2, 0], .042, .13, { turn: [0, -.2, 0] }).bent(wrap, [[.06, .4, -.14], [.15, .3, -.06], [.155, .2, 0], [.15, .3, .06], [.06, .4, .14]], .02, { round: 5, flat: .5, open: true }))
    f.on(HEAD).rod(sand, [-.01, -.08, 0], .045, .04, .12, { round: 7, open: true }).rock(sand, [0, .135, 0], [.098, .135, .096], 181, { rough: .06, soft: .75 }).both(() => f.block(hot, [.09, .145, .038], [.018, .017, .032], { edge: 0, turn: [-.35, 0, -.05] })).fine(() => f.block(sand, [.1, .12, 0], [.024, .055, .022], { edge: 0, taper: [.4, .6], lean: [-.01, 0] })).turned(chalk, [-.012, .185, 0], [[.1, 0], [.112, .02], [.104, .045]], { round: 10 }); for (let k = 0; k < 5; k++) f.gem(violet, [-.06, .2, (k - 2) * .05], .032, .3 - Math.abs(k - 2) * .05, { turn: [0, .5, (k - 2) * .22], tip: .5 })
    f.middle(() => f.on(HEAD).hanging(weave, [-.1, .2, 0], .15, .42, { folds: 2, deep: .014, flare: 1.4, bow: .04, turn: [0, -.12, 0] }))
    f.both(s => {
      f.on(LEG[s]).gown(weave, [-.01, 0, .012], [[.14, -thigh * 1.02], [.122, -thigh * .45], [.1, -.08], [.05, .05]], { folds: 6, deep: .012 }).block(scale, [.13, -thigh * .62, .02], [.03, thigh * .7, .13], { edge: .2, taper: [1, .8], turn: [0, .04, 0] }); f.on(SHIN[s]).rock(sand, [0, -shin * .5, 0], [.062, shin * .5, .062], 184 + s, { rough: .08, soft: .7 }).gown(weave, [-.012, 0, .01], [[.15, -shin * .62], [.105, .04]], { folds: 6, deep: .014, hem: wrap }); f.on(FOOT[s]).rock(sand, [.04, -.03, 0], [.125, .055, .062], 186 + s, { rough: .08, soft: .7 })
      f.on(ARM[s]).rock(sand, [0, -.01, 0], [.085, .092, .08], 188 + s, { rough: .08 }).rock(painted, [0, .045, -.006], [.082, .05, .078], 196 + s, { fine: 0 }).rock(sand, [0, -arm * .6, 0], [.05, arm * .4, .05], 190 + s, { rough: .08, soft: .7 }); f.on(HAND[s]).rock(sand, [0, -fore * .45, 0], [.05, fore * .46, .05], 192 + s, { rough: .08, soft: .7 }).gown(weave, [0, 0, 0], [[.12, -fore * .72], [.062, -fore * .1]], { folds: 5, deep: .012, hem: wrap }); knuckles(f, sand, -fore * .97, .62, 194 + s)
    })
    // The staff ends in a ring of rock with a crystal hovering in it.
    f.on(PROP).pipe(strap, [-1.05, 0, 0], .024, .03, 1.78, 7).middle(() => { for (const x of [-1.02, -.12, .1, .62]) f.turned(chalk, [x, 0, 0], [[.032, 0], [.044, .02], [.044, .05], [.032, .07]], { round: 7, turn: AHEAD }) }).at([.74, 0, 0], AHEAD, () => { f.gem(gem, [0, .02, 0], .085, .38).both(() => f.bent(rock, [[0, -.06, .02], [0, .04, .13], [0, .2, .16], [0, .36, .08]], [.045, .05, .04, .008], { round: 6 })).only({ gear: 1 }, () => f.both(() => f.gem(violet, [.09, 0, 0], .04, .26, { turn: [0, -.4, 0] }))) })
    f.on(PACK).hanging(weave, [-.05, .1, 0], .3, .82, { folds: 4, deep: .024, flare: 1.35, bow: .05, hem: wrap, turn: [0, -.22, 0] }); f.only({ gear: 2 }, () => { f.on(HEAD).hoop(hot, [-.08, .26, 0], .2, .012, { turn: [0, Math.PI / 2 - .2, 0], round: 18 }) })
  },
}
const comet: Model = {
  rig: flyer({ tail: [-.5, 0, 0], head: [.1, .34, 0], pod: [.3, -.05, .34] }), leaving: 'pieces', muzzle: [[HULK, [.8, 0, 0]]],
  build(f) {
    // A lump of burning rock with somebody on top.
    f.on(HULK).rock(dark, [.1, 0, 0], [.62, .3, .42], 200, { rough: .13 }).ball(lava, [.42, -.02, 0], [.32, .23, .31], { round: 10 }).rock(chalk, [.5, .1, 0], [.26, .16, .3], 201, { fine: 0 }).both(() => f.rock(painted, [0, .13, .36], [.32, .09, .1], 202, { fine: 0, rough: .1 })).middle(() => f.both(() => f.gem(gem, [-.1, .1, .34], .075, .4, { turn: [0, .8, .7] }).rock(dark, [.6, -.06, .2], [.18, .12, .14], 203, { fine: 0 }))).fine(() => f.block(wrap, [.08, .27, 0], [.36, .05, .3], { edge: .24, taper: [.9, .8] }))
    f.on(STERN).rod(lava, [.06, 0, 0], .29, 0, .98, { turn: [0, Math.PI / 2, 0], round: 9, open: true }).middle(() => f.both(() => f.bent(lava, [[.1, .06, .16], [-.22, .1, .26], [-.52, .05, .26], [-.82, .12, .2]], [.12, .11, .07, .006], { round: 6 })).bent(hot, [[.06, .08, 0], [-.3, .17, .02], [-.66, .13, -.03]], [.1, .07, .005], { round: 5 }))
    // The rider leans into the wind.
    f.on(NOSE).at([-.1, 0, 0], [0, -.35, 0], () => {
      f.rock(sand, [0, .13, 0], [.105, .16, .135], 204, { fine: 0 }).rock(sand, [.06, .355, 0], [.092, .1, .09], 205, { rough: .08, fine: 0 }).turned(painted, [.01, .22, 0], [[.13, 0], [.128, .02], [.07, .06]], { round: 9 })
        .both(() => { f.block(hot, [.142, .37, .036], [.02, .018, .03], { edge: 0 }); f.bent(sand, [[.02, .2, .12], [.13, .1, .2], [.31, .03, .12]], [.05, .042, .03], { round: 5 }); f.fine(() => f.ball(sand, [.32, .03, .115], [.048, .04, .036], { round: 6 })); f.bent(sand, [[0, .0, .08], [.16, -.05, .2], [.06, -.2, .26]], [.06, .05, .036], { round: 5 }) })
        .middle(() => f.bent(weave, [[-.04, .25, 0], [-.18, .27, .01], [-.34, .22, -.01], [-.48, .24, .02]], [.06, .1, .09, .01], { round: 6, flat: .18 })).gem(violet, [0, .42, 0], .036, .2, { turn: [0, .7, 0] })
    })
    f.only({ gear: 1 }, () => { f.on(HULK).gem(gem, [.6, .16, 0], .1, .44, { turn: [0, -1, 0], tip: .6 }) }).only({ gear: 2 }, () => { f.on(HULK).both(() => f.gem(violet, [.3, .1, .3], .08, .4, { turn: [0, -.4, .8], tip: .6 })) })
  },
}
export const METEOR: Record<string, Model> = { slinger, slab, splitter, roller: rollerM, ember, volcano, thorn, hill, raiser, comet, shard }
