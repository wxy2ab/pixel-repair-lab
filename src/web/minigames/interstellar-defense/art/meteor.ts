// The people of the meteors: basalt with fire in the cracks, crystals that hum, and nothing about them that is quite even.
import type { Model } from './figure'
import { lengths, team } from './figure'
import { EMBER, Forge, GEM, LAMP, paint, ROCK, type Paint, type Vec } from './forge'
import { BALL, BODY, biped, type Biped, CHEST, CORE, crawler, type Crawler, FIST, flyer, FOOT, HAND, HEAD, HIPS, HULK, ARM, JAW, LEG, legBone, MOTE, NOSE, PACK, PROP, OFF, roller, SHIN, SNOUT, STERN, TAIL } from './moves'

const rock = paint(0x7d7480, ROCK, .25), dark = paint(0x4d4652, ROCK, .2), sand = paint(0xb39a80, ROCK, .2), lava = paint(0xff7a22, EMBER), hot = paint(0xffa23c, LAMP), gem = paint(0x74dcff, GEM, .95), violet = paint(0xc08cff, GEM, .95), paintwork = team(0xffffff, .3), cloth = paint(0x8a5a3c, 0, .1), band = paint(0x3a3036, 0, .2)

/** A body of stones laid on each other, with fire in the joints. */
const stone = (f: Forge, build: Biped, { w = 1, look = rock, joint = lava, seed = 1, head = true, chest = 1 }: { w?: number; look?: Paint; joint?: Paint; seed?: number; head?: boolean; chest?: number } = {}) => {
  const { thigh, shin, arm, fore, ankle } = lengths(build)
  f.on(HIPS).rock(look, [0, 0, 0], [.16 * w, .12, .2 * w], seed).ball(joint, [0, .1, 0], [.12 * w, .07, .15 * w], { round: 8 })
  f.on(CHEST).rock(look, [0, .26, 0], [.22 * w * chest, .24, .3 * w * chest], seed + 1, { rough: .16 }).rock(look, [.04, .08, 0], [.15 * w, .12, .2 * w], seed + 2).middle(() => f.at([.2 * w * chest, .27, 0], () => f.bent(joint, [[-.02, .12, -.1 * w], [.015, .03, -.02], [-.005, -.04, .05 * w], [-.03, -.13, .02]], [.02, .03, .026, .01], { round: 5 })))
  if (head) { f.on(HEAD).rock(look, [0, .13, 0], [.15 * w, .15, .14 * w], seed + 3, { rough: .14 }).both(() => f.ball(hot, [.125 * w, .15, .055 * w], [.03, .024, .03], { round: 7 })).block(look, [.08 * w, .2, 0], [.12 * w, .05, .24 * w], { edge: .3, turn: [0, -.15, 0] }) }
  f.both(s => {
    f.on(LEG[s]).ball(joint, [0, 0, 0], [.07 * w, .07, .07 * w], { round: 7 }).rock(look, [.01, -thigh * .5, 0], [.1 * w, thigh * .44, .1 * w], seed + 4 + s, { rough: .15 })
    f.on(SHIN[s]).ball(joint, [0, .01, 0], [.055 * w, .06, .055 * w], { round: 7 }).rock(look, [.01, -shin * .52, 0], [.095 * w, shin * .46, .095 * w], seed + 6 + s, { rough: .15 }); f.on(FOOT[s]).rock(look, [.06 * w, -ankle * .35, 0], [.17 * w, ankle * .72, .1 * w], seed + 8 + s, { rough: .1 })
    f.on(ARM[s]).rock(look, [0, 0, 0], [.13 * w, .13, .12 * w], seed + 10 + s).middle(() => f.block(paintwork, [0, .1, 0], [.13 * w, .05, .14 * w], { edge: .35 })).rock(look, [0, -arm * .62, 0], [.07 * w, arm * .32, .07 * w], seed + 12 + s)
    f.on(HAND[s]).ball(joint, [0, 0, 0], [.05 * w, .05, .05 * w], { round: 7 }).rock(look, [0, -fore * .5, 0], [.085 * w, fore * .4, .085 * w], seed + 14 + s, { rough: .14 }).rock(look, [0, -fore, 0], [.075 * w, .075, .07 * w], seed + 16 + s)
  })
}
const crystals = (f: Forge, look: Paint, spots: readonly (readonly [at: Vec, r: number, tall: number, turn: Vec])[]) => { for (const [at, r, tall, turn] of spots) f.gem(look, at, r, tall, { turn }) }

const slingerB: Biped = { carry: 'throw', hip: .86, thigh: .42, shin: .4, wide: .14, shoulder: [0, .38, .29], neck: [.03, .46, 0], arm: .32, fore: .4, feet: [.19, .12], stride: 1.9, flat: .3 }
const slinger: Model = {
  rig: biped(slingerB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.45, 0]]],
  build(f) {
    stone(f, slingerB, { w: 1.08, seed: 11 })
    // A sling bag full of stones, a scarf, and the next stone in the hand.
    f.on(CHEST).bent(cloth, [[.12, .44, -.22], [.24, .26, 0], [.12, .04, .24]], [.04, .045, .04], { round: 5 }).rock(dark, [-.16, .04, .22], [.13, .14, .1], 5); f.on(HEAD).hoop(paintwork, [0, .01, 0], .13, .045, { round: 12 }); f.on(PACK).block(paintwork, [-.06, -.02, .03], [.04, .5, .14], { taper: [1, 1.2], edge: .3 })
    f.on(PROP).rock(rock, [0, .02, 0], [.1, .1, .1], 21, { rough: .15 }).only({ rank: 1 }, () => f.gem(gem, [0, .06, 0], .04, .12)); f.only({ gear: 1 }, () => { f.on(ARM[0]).gem(gem, [0, .08, 0], .05, .2, { turn: [0, 0, -.4] }) }).only({ gear: 2 }, () => { f.on(HEAD).gem(gem, [-.02, .24, 0], .05, .2) })
  },
}
const slabB: Biped = { carry: 'shield', hip: .92, thigh: .45, shin: .42, wide: .17, shoulder: [0, .42, .34], neck: [.05, .5, 0], arm: .34, fore: .42, feet: [.23, .14], stride: 1.9, size: 1.03, flat: .34 }
const slab: Model = {
  rig: biped(slabB), leaving: 'pieces', shield: [OFF, [.06, 0, 0], .56, 1.42], edge: [[PROP, [.2, 0, 0], [.6, .1, 0]]],
  build(f) {
    stone(f, slabB, { w: 1.28, look: dark, seed: 31 })
    // A gravestone of a shield, with fire in its cracks.
    f.on(OFF).at([.07, 0, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(rock, [0, 0, 0], [[-.46, -.78], [.4, -.8], [.54, -.4], [.5, .5], [.2, .8], [-.26, .74], [-.56, .36], [-.52, -.36]], .17, { edge: .3 }).middle(() => f.bent(lava, [[-.38, .5, -.085], [-.12, .22, -.095], [.06, .3, -.095], [.3, -.1, -.09], [.12, -.6, -.085]], [.01, .035, .03, .035, .01], { round: 5 }))
      f.plate(paintwork, [0, .06, -.09], [[-.2, -.08], [0, -.3], [.2, -.08], [.1, .2], [-.1, .2]], .04).only({ gear: 1 }, () => crystals(f, gem, [[[-.46, .5, 0], .09, .34, [0, 0, 0]], [[.44, .56, 0], .08, .28, [0, -.5, 0]]])).only({ rank: 3 }, () => f.both(() => f.block(hot, [0, 0, -.09], [.02, .02, .8])))
    })
    f.on(PROP).pipe(band, [-.12, 0, 0], .035, .035, .5, 6).rock(rock, [.48, .02, 0], [.17, .16, .15], 40); f.only({ gear: 2 }, () => { f.on(HEAD).both(() => f.gem(violet, [-.02, .2, .1], .05, .22, { turn: [0, .3, .5] })) })
  },
}
const splitterB: Biped = { carry: 'fists', hip: .8, thigh: .4, shin: .36, wide: .2, shoulder: [0, .46, .4], neck: [.12, .44, 0], arm: .42, fore: .5, feet: [.26, .14], stride: 1.8, size: 1.06, lean: .22, flat: .4 }
const splitterBody = (f: Forge, build: Biped, look: Paint, w: number) => {
  const { thigh, shin, arm, fore } = lengths(build)
  f.on(HIPS).gem(look, [0, -.18, 0], .2 * w, .42, { tip: .3, foot: .3 }); f.on(CHEST).gem(look, [0, -.06, 0], .32 * w, .74, { sides: 7, tip: .4, foot: .3 }).gem(look, [-.08, .2, .2 * w], .17 * w, .56, { turn: [0, .3, .5] }).gem(look, [-.08, .2, -.2 * w], .17 * w, .56, { turn: [0, .3, -.5] }).middle(() => f.gem(look, [-.2, .1, 0], .13 * w, .5, { turn: [0, .9, 0] }).block(paintwork, [.27 * w, .2, 0], [.05, .16, .2], { edge: .3 }))
  f.on(HEAD).gem(look, [0, -.04, 0], .13 * w, .32, { tip: .5 }).both(() => f.ball(hot, [.11 * w, .1, .05 * w], [.03, .035, .03], { round: 7 }))
  f.both(s => { f.on(LEG[s]).gem(look, [0, .06, 0], .11 * w, thigh + .12, { turn: [0, Math.PI, 0], tip: .2 }); f.on(SHIN[s]).gem(look, [0, .06, 0], .1 * w, shin + .1, { turn: [0, Math.PI, 0], tip: .3 }); f.on(FOOT[s]).gem(look, [-.1, -.05, 0], .085 * w, .32, { turn: [0, -Math.PI / 2, 0] }); f.on(ARM[s]).gem(look, [0, .16, 0], .14 * w, arm + .2, { turn: [0, Math.PI, 0], tip: .2 }); f.on(HAND[s]).gem(look, [0, .06, 0], .16 * w, fore + .22, { turn: [0, Math.PI, 0], tip: .35, sides: 7 }) })
}
const splitter: Model = { rig: biped(splitterB), leaving: 'pieces', edge: [[HAND[0], [0, -.2, 0], [0, -.68, 0]], [HAND[1], [0, -.2, 0], [0, -.68, 0]]], build(f) { splitterBody(f, splitterB, gem, 1.05); f.only({ gear: 1 }, () => { f.on(CHEST).gem(violet, [-.12, .4, .12], .09, .44, { turn: [0, .3, .2] }).gem(violet, [-.12, .4, -.12], .09, .4, { turn: [0, .4, -.3] }) }).only({ rank: 3 }, () => { f.on(CHEST).ball(hot, [.2, .32, 0], [.12, .14, .14], { round: 8 }) }) } }
const shardB: Biped = { carry: 'claw', hip: .42, thigh: .22, shin: .2, ankle: .05, wide: .1, waist: .06, shoulder: [0, .2, .18], neck: [.05, .24, 0], arm: .18, fore: .24, feet: [.13, .08], stride: 1.1, lift: .14, flat: .2 }
const shard: Model = { rig: biped(shardB), leaving: 'light', edge: [[HAND[0], [0, -.1, 0], [0, -.34, 0]]], build(f) { f.on(HIPS).gem(gem, [0, -.08, 0], .1, .2); f.on(CHEST).gem(gem, [0, -.04, 0], .15, .4, { tip: .5 }).gem(violet, [-.06, .1, .08], .07, .26, { turn: [0, .4, .5] }); f.on(HEAD).gem(gem, [0, -.02, 0], .08, .2, { tip: .5 }).both(() => f.ball(hot, [.07, .07, .03], [.02, .024, .02], { round: 6 })); f.both(s => { f.on(LEG[s]).gem(gem, [0, .02, 0], .055, .26, { turn: [0, Math.PI, 0] }); f.on(SHIN[s]).gem(gem, [0, .02, 0], .05, .27, { turn: [0, Math.PI, 0] }); f.on(ARM[s]).gem(gem, [0, .04, 0], .06, .24, { turn: [0, Math.PI, 0] }); f.on(HAND[s]).gem(violet, [0, .03, 0], .065, .38, { turn: [0, Math.PI, 0], tip: .6 }) }) } }
const rollerM: Model = {
  rig: roller({ r: .8, fist: [.34, -.18, .98] }), leaving: 'pieces', edge: [[FIST[0], [0, 0, 0], [.26, 0, 0]]],
  build(f) {
    f.on(BALL).rock(rock, [0, 0, 0], [.8, .8, .76], 51, { rough: .07 }).middle(() => { for (let k = 0; k < 4; k++) f.at([0, 0, 0], [k * .9, k * 1.3, .4], () => f.hoop(k % 2 ? lava : paintwork, [0, .1, 0], .775, .045, { round: 18, from: .05, to: .72 })) }).fine(() => { for (let k = 0; k < 7; k++) f.at([0, 0, 0], [k * 2.1, k * 1.9, 0], () => f.gem(gem, [0, .7, 0], .09, .26)) })
    f.on(CORE).both(() => f.ball(hot, [.76, .22, .22], [.07, .09, .08], { round: 8 })).block(dark, [.72, .4, 0], [.2, .1, .62], { edge: .35, turn: [0, -.2, 0] }); f.both(s => { f.on(FIST[s]).rock(dark, [0, 0, 0], [.26, .24, .22], 60 + s).ball(lava, [-.2, .02, -.04], [.1, .1, .1], { round: 7 }); f.on(MOTE[s]).rock(rock, [0, 0, 0], [.1, .08, .09], 64 + s) })
    f.only({ gear: 1 }, () => f.both(s => { f.on(FIST[s]).gem(gem, [.1, .1, 0], .09, .34, { turn: [0, -.9, 0] }) })).only({ gear: 2 }, () => { f.on(BALL); for (let k = 0; k < 6; k++) f.at([0, 0, 0], [k * 1.05, .5, 0], () => f.gem(violet, [.7, 0, 0], .11, .36, { turn: [0, -Math.PI / 2, 0] })) })
  },
}
const emberB: Biped = { carry: 'flames', hip: .94, feet: [.16, .1], shoulder: [0, .4, .26], stride: 2.1, flat: .28 }
const ember: Model = {
  rig: biped(emberB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.44, 0]], [HAND[1], [0, -.44, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(emberB)
    // A monk whose heart is a furnace: fire inside, a robe of slate around it.
    f.on(HIPS).turned(dark, [0, 0, 0], [[.3, -.3], [.2, 0], [.17, .12]], { round: 10 }).hoop(paintwork, [0, .08, 0], .19, .035, { round: 12 }); f.on(CHEST).ball(lava, [.03, .24, 0], [.19, .23, .2], { round: 12 }).both(() => f.plate(dark, [-.02, .22, .19], [[-.2, -.22], [.12, -.24], [.17, .06], [.06, .24], [-.18, .24]], .09, { turn: [-.35, 0, 0] })).rock(dark, [-.12, .3, 0], [.16, .24, .22], 71).block(paintwork, [0, .44, 0], [.26, .06, .5], { edge: .35, taper: [.7, .8] })
    f.on(HEAD).ball(lava, [0, .12, 0], [.11, .14, .11], { round: 10 }).turned(dark, [-.03, .1, 0], [[.18, -.06], [.19, .06], [.13, .2], [0, .27]], { round: 9 }).both(() => f.ball(paint(0xfff0a0, LAMP), [.1, .13, .045], [.026, .03, .022], { round: 6 })).middle(() => { for (let k = 0; k < 3; k++) f.rod(hot, [-.04 + k * .03, .32, (k - 1) * .05], .03, 0, .16 + (k === 1 ? .1 : 0), { round: 5 }) })
    f.both(s => { f.on(LEG[s]).block(dark, [.03, -thigh * .5, 0], [.17, thigh * 1.05, .2], { taper: [.9, .85], edge: .25 }); f.on(SHIN[s]).bent(lava, [[0, 0, 0], [0, -shin, 0]], [.06, .045], { round: 7 }).block(dark, [.03, -shin * .55, 0], [.09, .26, .12], { edge: .3 }); f.on(FOOT[s]).rock(dark, [.05, -.03, 0], [.14, .06, .08], 80 + s, { rough: .1 }); f.on(ARM[s]).rock(dark, [0, 0, 0], [.12, .11, .11], 82 + s).bent(lava, [[0, 0, 0], [0, -arm, 0]], .05, { round: 7 }); f.on(HAND[s]).block(dark, [0, -fore * .4, 0], [.13, .24, .13], { taper: [.75, .75], edge: .3 }).ball(hot, [0, -fore, 0], [.075, .09, .075], { round: 8 }).middle(() => f.rod(hot, [0, -fore - .02, 0], .05, 0, .2, { turn: [0, Math.PI, 0], round: 6 })) })
    f.only({ gear: 2 }, () => { f.on(PACK).both(() => f.gem(violet, [-.06, .1, .12], .05, .3, { turn: [0, .5, .4] })) })
  },
}
const beast: Pick<Crawler, 'stride' | 'lift' | 'bob' | 'flat'> = { stride: 1.6, lift: .16, bob: .025, flat: .5 }
const pillars = (f: Forge, build: Crawler, look: Paint, w: number, seed: number) => build.legs.forEach(({ a, b }, k) => f.both(s => { f.on(legBone(k, s)).rock(look, [0, -a * .45, 0], [w, a * .6, w], seed + k * 4 + s); f.on(legBone(k, s) + 1).ball(lava, [0, 0, 0], [w * .7, w * .7, w * .7], { round: 7 }).rock(look, [0, -b * .5, 0], [w * .85, b * .5, w * .85], seed + k * 4 + 2 + s).rock(look, [.03, -b + .06, 0], [w * 1.15, .1, w * 1.05], seed + 30 + k, { rough: .1 }) }))
const volcanoB: Crawler = { ...beast, bite: 'heave', high: .84, head: [.92, .02, 0], tail: [-.1, .3, 0], jaw: [.2, -.12, .1], legs: [{ at: [.56, -.14, .46], foot: [.68, .66], a: .4, b: .46 }, { at: [-.54, -.14, .46], foot: [-.64, .68], a: .4, b: .46 }] }
const volcano: Model = {
  rig: crawler(volcanoB), leaving: 'pieces', muzzle: [[TAIL, [0, 1.0, 0]]],
  build(f) {
    pillars(f, volcanoB, dark, .2, 90)
    f.on(BODY).rock(rock, [0, 0, 0], [.98, .44, .62], 100, { rough: .12 }).rock(dark, [.5, .06, 0], [.46, .4, .54], 101).middle(() => f.both(() => f.bent(lava, [[.7, .1, .5], [.2, -.08, .62], [-.4, .06, .56], [-.8, -.04, .3]], [.015, .045, .04, .015], { round: 5 })))
    // The mountain on its back, open at the top.
    f.on(TAIL).turned(dark, [-.02, -.12, 0], [[.86, 0], [.68, .26], [.46, .62], [.34, .92], [.26, .98], [.2, .86], [0, .82]], { round: 11, wide: .86 }).ball(lava, [-.02, .72, 0], [.24, .1, .22], { round: 10 }).middle(() => { for (let k = 0; k < 5; k++) { const a = k * 1.32 + .3; f.bent(lava, [[Math.cos(a) * .3, .8, Math.sin(a) * .27], [Math.cos(a + .15) * .46, .5, Math.sin(a + .15) * .42], [Math.cos(a) * .66, .14, Math.sin(a) * .58]], [.05, .042, .012], { round: 5 }) } }).both(() => f.block(paintwork, [.1, .2, .56], [.4, .12, .06], { edge: .4, turn: [0, 0, -.7] }))
    f.on(SNOUT).rock(rock, [.12, 0, 0], [.34, .25, .3], 104, { rough: .12 }).both(() => f.ball(hot, [.36, .08, .15], [.05, .05, .05], { round: 7 })).rock(dark, [.26, .16, 0], [.2, .08, .26], 105); f.both(s => f.on(JAW[s]).rock(dark, [.1, -.03, 0], [.2, .08, .1], 106 + s))
    f.only({ gear: 1 }, () => { f.on(TAIL); crystals(f, gem, [[[-.5, .16, .3], .1, .44, [0, .7, .5]], [[-.5, .16, -.3], .1, .4, [0, .7, -.5]]]) }).only({ gear: 2 }, () => { f.on(SNOUT).both(() => f.gem(violet, [.1, .16, .2], .08, .4, { turn: [0, -.2, .7] })) })
  },
}
const thornB: Crawler = { ...beast, bite: 'gore', high: .86, head: [.9, -.04, 0], tail: [-.86, 0, 0], jaw: [.24, -.14, .1], stride: 1.8, legs: [{ at: [.54, -.14, .44], foot: [.68, .64], a: .42, b: .48 }, { at: [-.52, -.14, .44], foot: [-.62, .66], a: .42, b: .48 }] }
const thorn: Model = {
  rig: crawler(thornB), leaving: 'pieces',
  build(f) {
    pillars(f, thornB, rock, .19, 120)
    f.on(BODY).rock(dark, [0, 0, 0], [.96, .46, .6], 130, { rough: .12 }).rock(rock, [-.1, .16, 0], [.74, .4, .5], 131)
    // Rows of crystal quills, longest in the middle.
    for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) { const x = .42 - k * .3, tall = .74 - Math.abs(k - 1.4) * .1 - Math.abs(j) * .16; f.gem(j ? gem : violet, [x, .38 - Math.abs(j) * .1, j * .28], .1, tall, { turn: [0, .42, j * .62], tip: .55 }) }
    f.both(() => f.block(paintwork, [.1, .02, .6], [.8, .14, .08], { edge: .4 })); f.on(SNOUT).rock(rock, [.12, 0, 0], [.36, .24, .28], 134).both(() => f.ball(hot, [.36, .07, .14], [.045, .05, .05], { round: 7 })).gem(gem, [.34, .08, 0], .11, .56, { turn: [0, -.95, 0], tip: .6 }).both(() => f.gem(gem, [.1, .16, .18], .08, .42, { turn: [.3, -.5, .5], tip: .6 })); f.both(s => f.on(JAW[s]).rock(dark, [.1, 0, 0], [.18, .07, .09], 136 + s)); f.on(TAIL).rock(rock, [-.08, 0, 0], [.24, .14, .16], 138).gem(gem, [-.2, .02, 0], .09, .5, { turn: [0, 1.3, 0], tip: .6 })
    f.only({ gear: 1 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.gem(gem, [.46 - k * .42, .06, .52], .08, .42, { turn: [0, .1, 1.2], tip: .6 }) }) }).only({ rank: 3 }, () => { f.on(BODY).ball(paint(0xc8a0ff, LAMP), [-.05, .44, 0], [.22, .14, .2], { round: 8 }) })
  },
}
const hillB: Biped = { carry: 'fists', hip: .72, thigh: .34, shin: .32, ankle: .1, wide: .26, waist: .14, shoulder: [0, .5, .52], neck: [.3, .4, 0], arm: .46, fore: .56, feet: [.34, .12], stride: 1.5, lift: .16, bob: .02, lean: .08, size: 3.55, flat: .46 }
const hill: Model = {
  rig: biped(hillB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.6, 0]], [HAND[1], [0, -.6, 0]]], edge: [[HAND[0], [0, -.3, 0], [0, -.75, 0]], [HAND[1], [0, -.3, 0], [0, -.75, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(hillB), grass = paint(0x7aa65a, ROCK, .1)
    f.on(HIPS).rock(rock, [0, .02, 0], [.28, .18, .34], 150, { rough: .12 }); f.on(CHEST).rock(rock, [-.02, .3, 0], [.42, .4, .56], 151, { rough: .12 }).rock(dark, [-.16, .5, 0], [.32, .28, .46], 152).middle(() => f.bent(lava, [[.38, .52, -.16], [.42, .34, .04], [.38, .2, -.04], [.3, .04, .1]], [.012, .036, .034, .01], { round: 5 }))
    // Moss, a few crystals and a small ruin have settled on its shoulders.
    f.ball(grass, [-.12, .68, .02], [.28, .1, .36], { round: 10, from: .4 }).block(paintwork, [.32, .5, 0], [.12, .1, .5], { edge: .3, turn: [0, .4, 0] }).middle(() => { crystals(f, gem, [[[-.18, .7, .2], .07, .34, [0, .2, .3]], [[-.24, .7, -.1], .09, .44, [0, .3, -.2]], [[-.08, .74, -.24], .05, .24, [0, 0, -.5]]]); f.block(sand, [-.04, .8, .1], [.08, .16, .08]).block(sand, [.06, .78, .02], [.07, .12, .07]) })
    f.on(HEAD).rock(dark, [0, .06, 0], [.17, .16, .17], 154).both(() => f.ball(hot, [.14, .09, .065], [.034, .026, .034], { round: 7 })).rock(rock, [.1, .15, 0], [.1, .04, .17], 155)
    f.both(s => { f.on(LEG[s]).rock(dark, [0, -thigh * .5, 0], [.18, thigh * .62, .18], 160 + s); f.on(SHIN[s]).ball(lava, [0, 0, 0], [.12, .1, .12], { round: 7 }).rock(rock, [0, -shin * .5, 0], [.17, shin * .52, .17], 162 + s); f.on(FOOT[s]).rock(dark, [.05, -.03, 0], [.24, .09, .19], 164 + s, { rough: .1 }); f.on(ARM[s]).rock(rock, [0, .02, 0], [.24, .23, .22], 166 + s).rock(dark, [0, -arm * .6, 0], [.13, arm * .36, .13], 168 + s).middle(() => f.ball(grass, [0, .16, 0], [.17, .09, .16], { round: 8, from: .4 })); f.on(HAND[s]).ball(lava, [0, 0, 0], [.1, .1, .1], { round: 7 }).rock(rock, [0, -fore * .5, 0], [.19, fore * .46, .19], 170 + s).rock(dark, [0, -fore - .02, 0], [.21, .19, .2], 172 + s) })
    f.only({ gear: 1 }, () => f.both(s => { f.on(ARM[s]); crystals(f, violet, [[[0, .16, -.04], .06, .32, [0, 0, -.5]], [[-.08, .14, -.08], .05, .26, [0, .5, -.7]]]) })).only({ gear: 2 }, () => f.both(s => { f.on(HAND[s]); for (let k = 0; k < 3; k++) f.gem(gem, [.1 - k * .1, -.54, 0], .05, .28, { turn: [0, Math.PI, 0], tip: .6 }) }))
  },
}
const raiserB: Biped = { carry: 'staff', hip: 1.0, feet: [.15, .1], shoulder: [0, .4, .23], stride: 2, size: 1.03, flat: .26 }
const raiser: Model = {
  rig: biped(raiserB), leaving: 'pieces', muzzle: [[PROP, [.86, 0, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(raiserB)
    // Slender sandstone, a long skirt of slate scales, a staff as tall as herself.
    f.on(HIPS).turned(sand, [0, 0, 0], [[.26, -.28], [.16, .0], [.14, .13]], { round: 9 }).hoop(paintwork, [0, .1, 0], .15, .04, { round: 10 }); f.on(CHEST).rock(sand, [0, .22, 0], [.15, .22, .2], 180, { rough: .1 }).block(paintwork, [.02, .4, 0], [.24, .1, .42], { taper: [.7, .6], edge: .35 }).gem(gem, [.13, .22, 0], .05, .14, { turn: [0, -.2, 0] })
    f.on(HEAD).rock(sand, [0, .13, 0], [.11, .14, .11], 181, { rough: .1 }).both(() => f.ball(hot, [.095, .15, .042], [.024, .018, .022], { round: 6 })); for (let k = 0; k < 5; k++) f.gem(violet, [-.06, .2, (k - 2) * .05], .035, .3 - Math.abs(k - 2) * .05, { turn: [0, .5, (k - 2) * .22], tip: .5 })
    f.both(s => { f.on(LEG[s]).block(dark, [.04, -thigh * .5, .01], [.13, thigh * 1.06, .2], { taper: [.9, .8], edge: .25 }).block(sand, [.09, -thigh * .55, .01], [.04, thigh * .9, .15], { edge: .3 }); f.on(SHIN[s]).rock(sand, [0, -shin * .5, 0], [.06, shin * .5, .06], 184 + s, { rough: .1 }).block(dark, [-.06, -shin * .4, 0], [.05, shin * .8, .2], { edge: .3 }); f.on(FOOT[s]).rock(sand, [.04, -.03, 0], [.13, .055, .065], 186 + s, { rough: .08 }); f.on(ARM[s]).rock(sand, [0, -.02, 0], [.09, .1, .08], 188 + s).rock(sand, [0, -arm * .6, 0], [.05, arm * .4, .05], 190 + s); f.on(HAND[s]).rock(sand, [0, -fore * .45, 0], [.055, fore * .46, .055], 192 + s, { rough: .1 }).turned(paintwork, [0, -fore * .6, 0], [[.1, 0], [.065, .22]], { round: 8 }) })
    f.on(PROP).pipe(dark, [-1.05, 0, 0], .028, .034, 1.8, 7).at([.74, 0, 0], [0, -Math.PI / 2, 0], () => { f.gem(gem, [0, 0, 0], .1, .38).both(() => f.gem(rock, [0, -.02, .09], .05, .3, { turn: [0, 0, .35] })).only({ gear: 1 }, () => f.both(() => f.gem(violet, [.09, 0, 0], .04, .26, { turn: [0, -.4, 0] }))) })
    f.on(PACK).block(dark, [-.02, -.24, 0], [.05, .8, .36], { taper: [1, .7], edge: .3 }); f.only({ gear: 2 }, () => { f.on(HEAD).hoop(hot, [-.08, .26, 0], .2, .014, { turn: [0, Math.PI / 2 - .2, 0], round: 18 }) })
  },
}
const comet: Model = {
  rig: flyer({ tail: [-.5, 0, 0], head: [.1, .34, 0], pod: [.3, -.05, .34] }), leaving: 'pieces', muzzle: [[HULK, [.8, 0, 0]]],
  build(f) {
    // A lump of burning rock with somebody on top.
    f.on(HULK).rock(dark, [.1, 0, 0], [.62, .3, .42], 200, { rough: .16 }).ball(lava, [.42, 0, 0], [.34, .25, .33], { round: 10 }).rock(rock, [.5, .1, 0], [.26, .16, .3], 201).both(() => f.block(paintwork, [0, .12, .4], [.6, .12, .06], { edge: .4 })).middle(() => f.both(() => f.gem(gem, [-.1, .1, .34], .08, .4, { turn: [0, .8, .7] })))
    f.on(STERN).rod(lava, [.04, 0, 0], .32, 0, 1.0, { turn: [0, Math.PI / 2, 0], round: 9 }).middle(() => f.both(() => f.rod(hot, [.06, .02, .16], .14, 0, .9, { turn: [.16, Math.PI / 2, 0], round: 6 })))
    // The rider leans into the wind.
    f.on(NOSE).at([-.1, 0, 0], [0, -.35, 0], () => { f.rock(sand, [0, .12, 0], [.12, .17, .15], 204).rock(sand, [.06, .36, 0], [.1, .11, .1], 205, { rough: .1 }).both(() => { f.ball(hot, [.145, .38, .04], [.022, .02, .02], { round: 6 }); f.bent(sand, [[.02, .2, .14], [.16, .12, .24], [.34, .02, .16]], [.055, .045, .035], { round: 6 }); f.bent(sand, [[0, .0, .1], [.16, -.06, .24], [.06, -.2, .28]], [.065, .055, .04], { round: 6 }) }).block(paintwork, [-.2, .16, 0], [.36, .03, .2], { turn: [0, .25, 0], edge: .4 }).gem(violet, [0, .42, 0], .04, .2, { turn: [0, .7, 0] }) })
    f.only({ gear: 1 }, () => { f.on(HULK).gem(gem, [.6, .16, 0], .1, .44, { turn: [0, -1, 0], tip: .6 }) }).only({ gear: 2 }, () => { f.on(HULK).both(() => f.gem(violet, [.3, .1, .3], .08, .4, { turn: [0, -.4, .8], tip: .6 })) })
  },
}
export const METEOR: Record<string, Model> = { slinger, slab, splitter, roller: rollerM, ember, volcano, thorn, hill, raiser, comet, shard }
