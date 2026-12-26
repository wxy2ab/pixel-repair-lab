// Those who belong to nobody: machines from an older war, overgrown and patient, and people who fight for whoever pays.
import type { Model } from './figure'
import { black, dark, fistOf, lengths, pouch, steel, suit, team } from './figure'
import { Forge, GEM, LAMP, METAL, paint, PLAIN, ROCK, TONE, TREAD, type Paint, type Point2, type Vec } from './forge'
import { ARM, BARREL, biped, type Biped, CHEST, DISH, flyer, FOOT, HAND, HEAD, HIPS, HULK, HULL, LEG, OFF, PACK, POD, PROP, SHIN, SPIN, tank, TURRET, WHEEL } from './moves'
import { AHEAD, aerial, bundle, disc, SIDEWAYS, strap } from './parts'

const bronze = paint(0x957a50, METAL, .55), patina = paint(0x5f625b, METAL, .35, 0x7e7b6b), old = paint(0x716b5e, ROCK, .2), iron = paint(0x45464a, METAL, .4), moss = paint(0x6e6853, ROCK, .05, 0x8a8268), relic = paint(0x7ab8a8, LAMP), core = paint(0x3a7466, GEM, .95, 0x86c0b0)
const khaki = paint(0x8a8068, PLAIN, .25), drab = paint(0x55544a, PLAIN, .2, undefined, 'woven'), rust = paint(0x7b5840, PLAIN, .1, undefined, 'woven'), skin = paint(0xb98f6e, PLAIN, .3, undefined, 'skin'), stock = paint(0x6b4a2e, PLAIN, .2, undefined, 'wood'), hide = paint(0x5a4938, PLAIN, .05, 0x7a6750, 'woven'), goggles = paint(0xf0b45a, LAMP), goldish = paint(0xb0935a, METAL, .6), foliage = paint(0x7a6440, ROCK, .05, 0xa88c58), vine = paint(0x4f4a3a, PLAIN, .1, undefined, 'wood')
/** Turns the upright axis of something round to the back. */
const BACK: Vec = [0, Math.PI / 2, 0]

/** An automaton from an older war: a boiler of a chest with something still alight in it, shells over iron joints, a gear on its back. */
const relicBody = (f: Forge, build: Biped, w: number, look: Paint = bronze, other: Paint = patina) => {
  const { thigh, shin, arm, fore, ankle } = lengths(build)
  f.on(HIPS).turned(iron, [0, -.075, 0], [[.09 * w, 0], [.135 * w, .03], [.135 * w, .12], [.1 * w, .15]], { round: 11, wide: 1.25 })
    .middle(() => { f.block(look, [.14 * w, -.07, 0], [.035 * w, .2, .13 * w], { edge: .3, taper: [1, 1.4], turn: [0, .14, 0] }).block(look, [-.14 * w, -.06, 0], [.035 * w, .18, .15 * w], { edge: .3, taper: [1, 1.4], turn: [0, -.14, 0] }).both(() => f.block(other, [0, -.05, .172 * w], [.2 * w, .2, .036 * w], { edge: .25, taper: [1.15, 1], turn: [0, 0, -.16] })) })
  f.on(CHEST).turned(iron, [0, -.09, 0], [[.1 * w, 0], [.125 * w, .09], [.115 * w, .17]], { round: 10, wide: 1.2 }).turned(look, [0, .05, 0], [[.13 * w, 0], [.2 * w, .05], [.236 * w, .16], [.228 * w, .29], [.16 * w, .39], [.09 * w, .425]], { round: 14, wide: 1.18, crease: 1 })
    .ball(core, [.19 * w, .295, 0], [.055 * w, .08, .078 * w], { round: 10 })
    .fine(() => { f.turned(other, [0, .17, 0], [[.232 * w, 0], [.25 * w, .014], [.25 * w, .042], [.236 * w, .056]], { round: 14, wide: 1.18 }).turned(other, [.196 * w, .295, 0], [[.1 * w, 0], [.096 * w, .03 * w], [.07 * w, .02 * w]], { round: 11, turn: AHEAD }); for (const z of [-.036, 0, .036]) f.bent(iron, [[.226 * w, .222, z * w], [.262 * w, .295, z * w], [.214 * w, .368, z * w]], .008 * w, { round: 4, open: true }) })
    .turned(team(), [0, .425, 0], [[.17 * w, 0], [.19 * w, .02], [.15 * w, .07], [.1 * w, .066]], { round: 12, wide: 1.32 }).middle(() => f.rock(moss, [-.11 * w, .47, .11 * w], [.12 * w, .045, .11 * w], 9, { rough: .14 }))
    // On its back the wheel that once wound it up.
    .turned(other, [-.21 * w, .27, 0], [[.1 * w, 0], [.142 * w, .02 * w], [.142 * w, .05 * w], [.06 * w, .062 * w], [0, .062 * w]], { round: 12, turn: BACK }).fine(() => { for (let k = 0; k < 8; k++) { const a = k * .785; f.block(other, [-.245 * w, .27 + Math.sin(a) * .152 * w, Math.cos(a) * .152 * w], [.034 * w, .034 * w, .036 * w], { edge: 0, turn: [0, 0, -a] }) } f.block(iron, [-.285 * w, .27, 0], [.05 * w, .16 * w, .03 * w], { edge: .3 }) })
  f.on(HEAD).rod(iron, [0, -.06, 0], .06 * w, .055 * w, .1, { round: 8, open: true }).turned(look, [0, .01, 0], [[.095 * w, 0], [.128 * w, .04], [.132 * w, .13], [.105 * w, .215], [.04 * w, .262], [0, .268]], { round: 12, crease: 1 }).block(iron, [.095 * w, .125, 0], [.085 * w, .07, .19 * w], { edge: .2 }).block(relic, [.132 * w, .125, 0], [.018 * w, .02, .135 * w], { edge: 0 })
    .middle(() => f.block(other, [-.012 * w, .25, 0], [.2 * w, .07, .024 * w], { edge: .3, taper: [.6, 1] })).fine(() => f.block(other, [.098 * w, .045, 0], [.06 * w, .055, .11 * w], { edge: .3, taper: [.8, .8] }).both(() => f.rod(iron, [-.01, .12, .115 * w], .045 * w, .04 * w, .025 * w, { round: 9, turn: SIDEWAYS })))
  f.both(s => {
    f.on(LEG[s]).rod(iron, [0, -thigh, 0], .042 * w, .05 * w, thigh, { round: 7, open: true }).turned(look, [.006, -thigh * .93, 0], [[.052 * w, 0], [.09 * w, thigh * .3], [.104 * w, thigh * .66], [.075 * w, thigh * .88]], { round: 10 })
    f.on(SHIN[s]).rod(iron, [0, 0, -.07 * w], .062 * w, .062 * w, .14 * w, { round: 9, turn: SIDEWAYS }).turned(other, [0, -shin, 0], [[.075 * w, 0], [.07 * w, shin * .25], [.092 * w, shin * .62], [.07 * w, shin * .9]], { round: 9 }).fine(() => f.block(look, [.062 * w, .01, 0], [.05 * w, .12, .1 * w], { edge: .3, taper: [.6, .8] }).bent(steel, [[-.09 * w, -shin * .2, 0], [-.082 * w, -shin * .85, 0]], .013 * w, { round: 5, open: true }))
    f.on(FOOT[s]).block(other, [-.02 * w, -ankle * .4, 0], [.16 * w, ankle * .95, .14 * w], { taper: [.72, .8], edge: .22 }).both(() => f.block(look, [.12 * w, -ankle * .6, .042 * w], [.17 * w, ankle * .66, .07 * w], { taper: [.6, .8], edge: .24, turn: [.1, 0, 0] }))
    f.on(ARM[s]).rod(iron, [0, -arm, 0], .04 * w, .045 * w, arm, { round: 7, open: true }).ball(other, [0, -.01, 0], [.106 * w, .11, .1 * w], { round: 9, to: .55 }).ball(look, [0, .012, .006 * w], [.13 * w, .135, .124 * w], { round: 11, from: .42 }).cap(team(), [0, .03, .006 * w], [.128 * w, .13, .122 * w], .74, { round: 9 }).middle(() => f.turned(look, [0, -arm * .86, 0], [[.052 * w, 0], [.066 * w, arm * .2], [.06 * w, arm * .44]], { round: 8 }))
    f.on(HAND[s]).rod(iron, [0, 0, -.052 * w], .052 * w, .052 * w, .104 * w, { round: 8, turn: SIDEWAYS }).turned(look, [0, -fore * .84, 0], [[.05 * w, 0], [.082 * w, fore * .22], [.074 * w, fore * .55], [.046 * w, fore * .8]], { round: 9 }).fine(() => f.turned(other, [0, -fore * .8, 0], [[.054 * w, 0], [.08 * w, .02], [.066 * w, .05]], { round: 7 })); fistOf(f, iron, -fore * .97, w * 1.06)
  })
}
const sentryB: Biped = { carry: 'rifle', hip: 1.0, feet: [.18, .12], shoulder: [0, .4, .28], stride: 2, size: 1.05, lean: .06, flat: .3 }
const sentry: Model = {
  rig: biped(sentryB), leaving: 'pieces', muzzle: [[PROP, [.7, .05, 0]]],
  build(f) {
    relicBody(f, sentryB, 1.05)
    // A lance that throws light: a coil, and three prongs around what is left of the crystal.
    f.on(PROP).block(iron, [.02, .045, 0], [.4, .09, .07], { edge: .22 }).block(patina, [-.2, .03, 0], [.16, .13, .06], { edge: .25, taper: [1.1, .8], turn: [0, .1, 0] }).pipe(bronze, [.2, .05, 0], .055, .048, .2, 9).block(iron, [0, -.04, 0], [.05, .13, .05], { edge: .2 }).ball(core, [.55, .05, 0], [.075, .042, .042], { round: 8 })
      .fine(() => { for (let k = 0; k < 3; k++) { const a = k * 2.094 + .52, y = Math.sin(a), z = Math.cos(a); f.bent(bronze, [[.38, .05 + y * .03, z * .03], [.5, .05 + y * .075, z * .075], [.66, .05 + y * .03, z * .03]], [.014, .018, .005], { round: 5 }) } })
      .fine(() => { for (let k = 0; k < 3; k++) f.turned(patina, [.23 + k * .052, .05, 0], [[.05, 0], [.066, .014], [.05, .028]], { round: 7, turn: AHEAD }); f.block(bronze, [.06, .1, 0], [.18, .024, .03], { edge: .3 }).block(iron, [.1, -.02, 0], [.06, .08, .046], { edge: .2, turn: [0, -.2, 0] }) }).ball(relic, [.66, .05, 0], [.028, .024, .024], { round: 6 })
  },
}
const warderB: Biped = { carry: 'shield', hip: .96, thigh: .46, shin: .44, wide: .18, shoulder: [0, .44, .36], neck: [.04, .5, 0], arm: .34, fore: .42, feet: [.25, .14], stride: 1.9, lean: .04, size: 1.28, flat: .36 }
const warder: Model = {
  rig: biped(warderB), leaving: 'pieces', shield: [OFF, [.08, 0, 0], .56, 1.4], edge: [[PROP, [.2, 0, 0], [.8, 0, 0]]],
  build(f) {
    relicBody(f, warderB, 1.4)
    // The gate of a temple, carried on one arm.
    f.on(OFF).at([.08, 0, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(old, [0, 0, 0], [[-.5, -.72], [.5, -.72], [.56, .1], [.36, .66], [0, .82], [-.36, .66], [-.56, .1]], .15, { edge: .3 }).plate(bronze, [0, .02, -.08], [[-.38, -.58], [.38, -.58], [.42, .08], [.27, .5], [0, .63], [-.27, .5], [-.42, .08]], .05, { edge: .4 }).plate(team(), [0, .06, -.108], [[-.15, 0], [0, -.24], [.15, 0], [0, .24]], .04, { edge: .3 })
        .middle(() => f.turned(patina, [0, .06, -.1], [[.31, 0], [.292, .024], [.25, .024], [.238, 0]], { turn: [0, 0, -Math.PI / 2], round: 14 }).turned(relic, [0, .06, -.104], [[.218, 0], [.208, .012], [.198, 0]], { turn: [0, 0, -Math.PI / 2], round: 14 })).rock(moss, [-.33, -.62, -.05], [.2, .11, .1], 12, { rough: .16 })
        .fine(() => { f.both(() => { for (const [x, y] of [[.41, -.63], [.455, -.24], [.465, .12], [.3, .55]] as const) f.block(iron, [x, y, -.085], [.045, .045, .03], { edge: 0, turn: [0, .785, 0] }) }); for (const y of [-.4, .4]) f.block(patina, [0, y, -.108], [.56 - Math.max(0, y) * .3, .035, .02], { edge: 0 }); f.bent(strap, [[-.16, -.1, .07], [-.12, 0, .17], [-.16, .12, .07]], .032, { round: 6, open: true }) })
    })
    f.on(PROP).pipe(iron, [-.18, 0, 0], .034, .036, .56, 7).turned(bronze, [.36, 0, 0], [[.06, 0], [.12, .06], [.13, .2], [.1, .32], [.04, .38], [0, .38]], { round: 9, turn: AHEAD }).fine(() => { for (let k = 0; k < 4; k++) f.at([.54, 0, 0], [0, 0, k * Math.PI / 2 + .4], () => f.plate(patina, [0, .1, 0], [[-.14, 0], [.12, 0], [.06, .1], [-.08, .08]], .034, { edge: 0 })) }).fine(() => { f.turned(strap, [-.16, 0, 0], [[.036, 0], [.045, .014], [.044, .2], [.036, .214]], { round: 7, turn: AHEAD }); disc(f, relic, [.742, 0, 0], .026, AHEAD, 6) })
  },
}
const mercB: Biped = { carry: 'rifle' }
const mercSuit = { plate: khaki, under: drab, trim: dark, lamp: goggles }
const merc: Model = {
  rig: biped(mercB), leaving: 'beam', muzzle: [[PROP, [.68, .06, 0]]],
  build(f) {
    suit(f, mercB, mercSuit, { pad: .7 })
    // A face that has seen some wars, goggles, a helmet with a brim, a scarf.
    f.on(HEAD).ball(skin, [.004, .115, 0], [.098, .125, .092], { round: 11 }).block(skin, [.05, .035, 0], [.09, .06, .09], { edge: .35, taper: [1.1, 1.2] }).fine(() => f.block(skin, [.104, .1, 0], [.03, .045, .026], { edge: .3, taper: [.5, .7], lean: [-.012, 0] }).block(hide, [.074, .038, 0], [.07, .055, .098], { edge: .3 }).both(() => { f.rod(black, [.076, .142, .036], .03, .034, .034, { turn: AHEAD, round: 8, open: true }); f.ball(skin, [-.006, .105, .094], [.022, .03, .012], { round: 6 }) }))
      .block(goggles, [.106, .142, 0], [.012, .036, .118], { edge: .3 }).turned(drab, [-.012, .15, 0], [[.158, -.012], [.162, .002], [.128, .024], [.122, .08], [.075, .126], [0, .138]], { round: 12, wide: .94 }).fine(() => f.turned(strap, [-.012, .172, 0], [[.126, 0], [.134, .006], [.133, .026], [.124, .03]], { round: 12, wide: .94 }))
    f.on(CHEST).turned(rust, [-.004, .43, 0], [[.13, 0], [.165, .03], [.15, .075], [.1, .1], [.08, .09]], { round: 11, wide: 1.08 }).middle(() => f.bent(strap, [[-.12, .44, -.13], [.09, .43, -.15], [.176, .3, -.04], [.16, .14, .1], [.06, .05, .16]], .03, { round: 5, flat: .4, open: true })).fine(() => { for (let k = 0; k < 4; k++) f.rod(goldish, [.186 - k * .004, .3 - k * .05, -.05 + k * .043], .012, .008, .05, { round: 5 }) })
    f.on(PACK).hanging(rust, [-.07, .12, -.06], .13, .3, { folds: 2, deep: .012, flare: 1.2, ragged: .4, turn: [0, -.3, 0] }).block(drab, [-.1, -.02, 0], [.17, .3, .28], { edge: .26 }); bundle(f, [-.1, .19, 0], .068, .36, hide)
    f.fine(() => { pouch(f, drab, [-.2, -.05, 0], [.05, .15, .16]); f.rod(steel, [-.12, -.12, .16], .04, .04, .13, { round: 8 }).rod(dark, [-.12, .01, .16], .022, .022, .03, { round: 6 }) })
    // His own rifle, with a scope somebody has tied on.
    f.on(PROP).block(black, [.12, .055, 0], [.42, .085, .05], { edge: .2 }).block(stock, [-.17, .03, 0], [.24, .1, .042], { edge: .28, taper: [1, .8], turn: [0, .08, 0] }).pipe(steel, [.32, .062, 0], .02, .018, .36, 7).block(black, [.16, -.04, 0], [.07, .18, .038], { turn: [0, -.25, 0], edge: .2 }).block(black, [0, -.03, 0], [.05, .13, .042], { turn: [0, .25, 0], edge: .2 })
      .middle(() => f.pipe(black, [.02, .13, 0], .022, .026, .2, 8).block(stock, [.33, .04, 0], [.2, .055, .055], { edge: .28 })).fine(() => { disc(f, goggles, [.222, .13, 0], .02, AHEAD, 7); f.rod(black, [.62, .062, 0], .027, .027, .07, { round: 7, turn: AHEAD, open: true }).block(rust, [.3, .062, 0], [.04, .07, .064], { edge: 0 }).block(steel, [.55, .095, 0], [.02, .04, .008], { edge: 0 }) })
  },
}
const raiderB: Biped = { carry: 'hammer', feet: [.22, .16], wide: .16, shoulder: [-.02, .44, .31], arm: .33, fore: .4, grip: [-.42, 0, 0], size: 1.07, stride: 2.5, flat: .32, lean: .26 }
const raider: Model = {
  rig: biped(raiderB), leaving: 'beam', edge: [[PROP, [.5, 0, 0], [.95, .12, 0]]],
  build(f) {
    suit(f, raiderB, mercSuit, { w: 1.24, pad: 1.18, fist: 1.2 })
    // A bucket of a helmet with a slit, riveted by hand, and a pelt around the shoulders.
    f.on(HEAD).block(skin, [.02, .02, 0], [.16, .08, .15], { edge: .35 }).turned(steel, [0, .03, 0], [[.128, 0], [.136, .03], [.13, .15], [.1, .23], [0, .255]], { round: 9, crease: .5 }).block(black, [.1, .15, 0], [.07, .045, .2], { edge: 0 }).block(goggles, [.131, .15, 0], [.012, .02, .15], { edge: 0 }).fine(() => { f.block(dark, [.128, .08, 0], [.02, .12, .035], { edge: .3 }); f.both(() => { for (let k = 0; k < 2; k++) f.ball(dark, [.124 - k * .01, .05 + k * .05, .05 + k * .01], [.012, .012, .012], { round: 5 }) }) })
      .both(() => f.bent(paint(0xb9ac92, PLAIN, .4, undefined, 'bone'), [[-.02, .17, .12], [0, .21, .2], [.05, .3, .22]], [.034, .026, .004], { round: 6 }))
    f.on(CHEST).turned(hide, [-.02, .4, 0], [[.2, 0], [.255, .02], [.24, .09], [.15, .14], [.1, .12]], { round: 13, wide: 1.28 }).fine(() => { for (let k = 0; k < 13; k++) { const a = k * .483 + .2, r = .235; f.plate(hide, [-.02 + Math.cos(a) * r, .43, Math.sin(a) * r * 1.28], [[-.05, 0], [.05, 0], [.01, -.13]], .014, { edge: 0, turn: [a - Math.PI / 2, 0, 0] }) } }).both(() => f.middle(() => { for (let k = 0; k < 2; k++) f.rod(steel, [-.02 - k * .06, .47, .3 + k * .03], .032, 0, .15, { turn: [0, 0, .7 + k * .3], round: 6 }) }))
    f.on(PACK).hanging(rust, [-.09, .1, 0], .24, .5, { folds: 3, deep: .018, flare: 1.25, ragged: .5, turn: [0, -.2, 0] })
    // Somebody has put half an engine on a pole.
    f.on(PROP).pipe(stock, [-.6, 0, 0], .028, .03, 1.24, 7).block(steel, [.74, 0, 0], [.22, .44, .22], { edge: .14 }).both(() => f.block(dark, [.74, .235, 0], [.25, .06, .25], { edge: .2 })).block(dark, [.74, -.235, 0], [.25, .06, .25], { edge: .2 })
      .middle(() => { f.both(() => f.rod(iron, [.74, -.15, .12], .045, .045, .3, { round: 7 })); f.block(team(), [.74, .0, 0], [.235, .09, .235], { edge: .2 }) }).fine(() => { for (const x of [-.56, -.4, -.24, .5]) f.turned(strap, [x, 0, 0], [[.03, 0], [.042, .012], [.042, .06], [.03, .072]], { round: 7, turn: AHEAD }); for (let k = 0; k < 3; k++) f.block(dark, [.858, .1 - k * .1, 0], [.02, .03, .15], { edge: 0 }); f.bent(iron, [[.82, .2, .1], [.95, .24, .1], [.98, .1, .06]], .022, { round: 6 }) })
  },
}
const ancientB: Biped = { carry: 'guns', hip: .86, thigh: .4, shin: .42, ankle: .12, wide: .24, waist: .14, shoulder: [0, .5, .48], neck: [.16, .52, 0], arm: .3, fore: .36, feet: [.3, .12], stride: 1.6, lift: .18, bob: .02, lean: .04, size: 3.3, flat: .42 }
const ancient: Model = {
  rig: biped(ancientB), leaving: 'pieces', muzzle: [[PROP, [.5, 0, 0]], [OFF, [.5, 0, 0]], [OFF, [.5, 0, 0]]],
  build(f) {
    relicBody(f, ancientB, 1.75, patina, old)
    // A shell of bronze over its back, cracked open by a tree that has been growing there since the last war.
    f.on(CHEST).ball(bronze, [-.05, .3, 0], [.39, .33, .47], { round: 13, from: .42 }).turned(old, [-.05, .235, 0], [[.38, 0], [.41, .02], [.41, .07], [.385, .09]], { round: 14, wide: 1.2 }).fine(() => { for (const z of [-.3, 0, .3]) f.bent(patina, [[.29, .33, z * .8], [.12, .59 - Math.abs(z) * .32, z], [-.2, .58 - Math.abs(z) * .36, z], [-.41, .36, z * .8]], .022, { round: 5, open: true }) })
      .middle(() => { f.rock(moss, [-.16, .6, .13], [.24, .08, .22], 15, { rough: .16 }).fine(() => f.rock(moss, [-.02, .56, -.24], [.15, .06, .13], 16, { rough: .16, fine: 0 })).bent(stock, [[-.16, .62, .12], [-.14, .74, .11], [-.18, .86, .1], [-.16, .97, .12]], [.034, .026, .022, .01], { round: 6 }) })
      .middle(() => { for (const [x, y, z, r, seed] of [[-.17, .99, .12, .15, 21], [-.08, .92, .2, .1, 22], [-.27, .93, .05, .1, 23]] as const) f.rock(foliage, [x, y, z], [r, r * .78, r], seed, { rough: .18, soft: .3, fine: r > .12 ? 1 : 0 }) }).fine(() => { f.bent(stock, [[-.14, .74, .11], [-.1, .84, .16], [-.08, .9, .2]], [.016, .012, .008], { round: 4 }).bent(stock, [[-.18, .84, .1], [-.24, .9, .06]], [.014, .008], { round: 4 }); f.bent(vine, [[-.2, .58, -.2], [-.36, .44, -.24], [-.42, .2, -.2], [-.36, .02, -.24]], [.012, .012, .01, .004], { round: 4 }) })
    f.both(s => {
      f.on(ARM[s]).ball(bronze, [0, .04, 0], [.225, .205, .205], { round: 12, from: .36 }).cap(team(), [0, .042, 0], [.231, .21, .211], .78, { round: 12 }).fine(() => f.turned(patina, [0, -.005, 0], [[.222, 0], [.236, .02], [.222, .045]], { round: 11, wide: .92 }))
      // A cannon for a hand: rings of stone around a barrel, and the light at the bottom of it.
      f.on(s ? OFF : PROP).turned(old, [-.14, 0, 0], [[.11, 0], [.165, .1], [.165, .3], [.142, .52], [.112, .52], [.1, .4], [0, .39]], { turn: AHEAD, round: 12, crease: .9 }).turned(bronze, [.02, 0, 0], [[.166, 0], [.187, .025], [.187, .065], [.166, .09]], { turn: AHEAD, round: 12 }).fine(() => f.turned(bronze, [.3, 0, 0], [[.146, 0], [.168, .02], [.166, .07], [.14, .085]], { turn: AHEAD, round: 12 })).ball(relic, [.3, 0, 0], [.05, .085, .085], { round: 10 }).block(team(), [.12, .17, 0], [.2, .035, .12], { edge: .3 })
        .fine(() => { for (let k = 0; k < 3; k++) f.at([.17, 0, 0], [0, 0, k * 2.094 + 1.05], () => f.block(patina, [0, .158, 0], [.16, .024, .036], { edge: .3 })) })
    })
  },
}
const drone: Model = {
  rig: flyer({ pod: [.1, -.08, .16], spin: [0, .16, 0] }), leaving: 'pieces', muzzle: [[HULK, [.26, 0, 0]]],
  build(f) {
    f.on(HULK).ball(bronze, [0, 0, 0], [.24, .165, .24], { round: 12 }).ball(relic, [.2, .0, 0], [.055, .055, .06], { round: 8 }).cap(team(), [0, .002, 0], [.242, .168, .242], .72, { round: 12 }).middle(() => f.turned(patina, [0, -.045, 0], [[.225, 0], [.268, .02], [.268, .05], [.225, .07]], { round: 12 })).fine(() => { f.hoop(iron, [.205, 0, 0], .066, .014, { round: 10, turn: AHEAD }); for (let k = 0; k < 5; k++) { const a = 1.2 + k * .97; f.block(iron, [Math.cos(a) * .262, -.012, Math.sin(a) * .262], [.02, .022, .07], { edge: 0, turn: [a, 0, 0] }) } }); aerial(f, [-.14, .1, .05], .16, .4)
    f.on(SPIN).rod(iron, [0, -.02, 0], .032, .028, .08, { round: 6 }).both(() => f.block(patina, [0, .05, .21], [.075, .01, .38], { edge: 0, turn: [0, 0, 0], taper: [.8, 1] })).fine(() => f.block(iron, [0, .062, 0], [.05, .02, .1], { edge: .3 }))
    f.both(s => f.on(POD[s]).rod(iron, [0, -.12, 0], .012, .02, .14, { round: 5 }).fine(() => f.block(iron, [.01, -.125, 0], [.07, .014, .035], { edge: 0 })))
  },
}

// ---- whoever a task sends on its way: nobody of them is armed, and all of them want to be recognised from far above ----
const cream = paint(0xd8cfbb, 0, .45), slate = paint(0x47525f, 0, .4), warm = paint(0x9a7442, LAMP), sign = paint(0xa9742a, LAMP), rubber = paint(0x23262c, TREAD, .2), quilt = paint(0x7d5a48, 0, .1, undefined, 'woven'), canvas = paint(0x8f8a6c, 0, .1, undefined, 'woven'), white = paint(0xd2d0c8, 0, .5), teal = paint(0x2c666b, 0, .5), deep = paint(0x1f4a50, 0, .45), pane = paint(0x7a93a0, LAMP), brass = paint(0xa9854a, METAL, .6)
const carWheels = [-1.24, 1.2].map(x => ({ at: [x, .4, .82] as const, r: .4 }))
/** The shift shuttle: a stubby bus with a lit sign over its forehead, luggage on the roof and heads behind the panes. */
const shuttle: Model = {
  rig: tank({ turret: [-.95, 2.06, 0], barrel: [.2, 0, 0], wheels: carWheels, kick: 0, flat: .7, middle: 1.1 }), leaving: 'pieces',
  build(f) {
    f.on(HULL).block(dark, [0, .56, 0], [3.7, .24, 1.6], { edge: .2 }).block(team(0xffffff, .45), [-.02, .86, 0], [3.86, .34, 1.84], { edge: .16 }).block(cream, [-.12, 1.42, 0], [3.62, .86, 1.8], { taper: [.97, .93], edge: .14 })
      .block(cream, [-.14, 1.93, 0], [3.44, .2, 1.62], { taper: [.93, .86], edge: .35 }).block(slate, [1.74, 1.5, 0], [.18, .62, 1.5], { taper: [1, .92], lean: [-.1, 0], edge: .18 }).block(warm, [1.8, 1.53, 0], [.12, .44, 1.32], { taper: [1, .92], lean: [-.08, 0], edge: .2 })
      .block(cream, [1.8, 1.08, 0], [.34, .36, 1.66], { taper: [.7, .92], lean: [-.05, 0], edge: .25 }).block(steel, [2.0, .62, 0], [.16, .2, 1.76], { edge: .3 })
    // A lit sign says whose shift it is: two dots and a stroke.
    f.block(slate, [1.36, 2.16, 0], [.26, .34, 1.24], { taper: [.7, .96], edge: .22 }).block(sign, [1.47, 2.16, 0], [.06, .2, 1.04], { edge: .3 }).middle(() => f.block(slate, [1.51, 2.16, .1], [.03, .07, .4], { edge: 0 }).both(() => f.block(slate, [1.51, 2.16, .37], [.03, .07, .07], { edge: 0 })))
    f.both(s => {
      f.ball(sign, [1.99, .98, .58], [.06, .11, .13], { round: 10 }).middle(() => f.hoop(steel, [1.98, .98, .58], .13, .025, { turn: [0, Math.PI / 2, 0], round: 12 }))
      f.block(dark, [-1.24, .74, .84], [1.04, .34, .16], { taper: [.7, 1], edge: .2 }).block(dark, [1.2, .74, .84], [1.04, .34, .16], { taper: [.7, 1], edge: .2 })
      for (let k = 0; k < 4; k++) if (s || k) {
        const x = 1.02 - k * .74
        f.block(slate, [x, 1.5, .875], [.62, .56, .06], { edge: .3 }).block(warm, [x, 1.5, .895], [.52, .44, .05], { edge: .2 })
        // Somebody sits behind most of the panes, and nobody sits quite like his neighbour.
        f.fine(() => { if ((k + s) % 4 !== 2) f.ball(slate, [x - .08 + (k * 3 + s) % 3 * .06, 1.46 + (k + s) % 2 * .03, .922], [.085, .1, .014], { round: 9 }).ball(slate, [x - .08 + (k * 3 + s) % 3 * .06, 1.31, .922], [.15, .09, .014], { round: 9 }) })
      }
      f.middle(() => f.rod(dark, [1.72, 1.86, .84], .018, .018, .02).bent(dark, [[1.72, 1.8, .86], [1.9, 1.78, 1.02], [1.9, 1.62, 1.04]], .02, { round: 5 }).block(slate, [1.9, 1.54, 1.05], [.05, .24, .14], { edge: .3 }))
    })
    // The door is on the right, with a step in front of it.
    f.block(slate, [1.02, 1.3, .88], [.62, 1.04, .07], { edge: .18 }).block(warm, [1.02, 1.5, .9], [.44, .5, .06], { edge: .2 }).middle(() => f.block(steel, [1.02, .62, .94], [.6, .05, .2], { edge: .3 }).rod(brass, [.68, .98, .95], .018, .018, .6, { round: 5 }))
    // Luggage: rolled blankets, a trunk, a thermos and a chair with its legs in the air.
    f.middle(() => {
      f.both(() => f.pipe(dark, [-1.66, 2.12, .66], .022, .022, 2.6, 5)); for (const x of [-1.5, -.7, .1, .9]) f.rod(dark, [x, 2.12, -.66], .02, .02, 1.32, { turn: [0, 0, Math.PI / 2], round: 5 })
      f.rod(quilt, [.62, 2.27, -.56], .15, .15, 1.0, { turn: [0, 0, Math.PI / 2], round: 10 }).rod(canvas, [.28, 2.25, -.44], .13, .13, .9, { turn: [0, 0, Math.PI / 2], round: 10 }).block(paint(0x6b4d33, 0, .25), [-.32, 2.3, .22], [.62, .34, .5], { edge: .14 }).block(brass, [-.32, 2.3, .22], [.08, .36, .52], { edge: .1 })
      f.at([-1.36, 2.2, -.26], [.4, 0, 0], () => { f.block(brass, [0, .02, 0], [.42, .05, .42], { edge: .2 }); for (const [x, z] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) f.rod(brass, [x, .02, z], .022, .018, .4, { round: 5 }) })
      f.rod(steel, [-1.84, .9, -.6], .03, .03, 1.1, { round: 6 }).rod(steel, [-1.84, .9, -.3], .03, .03, 1.1, { round: 6 }); for (let k = 0; k < 4; k++) f.rod(steel, [-1.84, 1.02 + k * .26, -.6], .02, .02, .3, { turn: [0, 0, Math.PI / 2], round: 5 })
      f.both(() => f.block(paint(0x8a3f2c, LAMP), [-1.95, .98, .74], [.05, .16, .16], { edge: .3 }))
    })
    f.on(TURRET); f.on(BARREL)
    // A lamp on the roof goes round, so that nobody runs in front of it.
    f.on(DISH).rod(dark, [0, -.2, 0], .12, .1, .1, { round: 10 }).ball(sign, [0, -.02, 0], [.09, .1, .09], { round: 10 }).block(slate, [-.07, -.01, 0], [.07, .2, .19], { edge: .3 })
    carWheels.forEach(({ r }, k) => f.both(s => { f.on(WHEEL + k * 2 + s).rod(rubber, [0, 0, -.16], r, r, .32, { turn: [0, 0, Math.PI / 2], round: 18 }).rod(cream, [0, 0, -.18], r * .54, r * .54, .36, { turn: [0, 0, Math.PI / 2], round: 12 }).middle(() => { f.rod(dark, [0, 0, -.195], .07, .07, .39, { turn: [0, 0, Math.PI / 2], round: 8 }); for (let q = 0; q < 5; q++) { const a = q * 1.2566; f.rod(dark, [Math.cos(a) * .15, Math.sin(a) * .15, -.187], .025, .025, .374, { turn: [0, 0, Math.PI / 2], round: 5 }) } }) }))
  },
}
/** An outline like that of a boat, pointed in front and round behind: half its length ahead, behind, and half its width. */
const keel = (ahead: number, behind: number, wide: number, n = 7): Point2[] => {
  const right: Point2[] = Array.from({ length: n + 1 }, (_, k) => { const u = k / n; return [ahead - (ahead + behind * .35) * u, wide * Math.sin(Math.min(1, u * 1.15) * Math.PI / 2) ** .8] })
  const stern: Point2[] = Array.from({ length: 5 }, (_, k) => { const a = Math.PI / 2 * (1 - (k + 1) / 5.5) * 1; return [-behind * .35 - behind * .65 * Math.cos(a), wide * Math.sin(a)] })
  const half = [...right.slice(1), ...stern]
  return [[ahead, 0], ...half, ...half.map(([x, z]): Point2 => [x, -z]).reverse()]
}
const flat = [0, 0, Math.PI / 2] as const
/** The hospital ship: a white barge on four quiet pods, with a white cross on teal that can be read from the sky. */
const ferry: Model = {
  rig: tank({ turret: [-.62, 2.2, 0], barrel: [.2, 0, 0], hover: .55, kick: 0, flat: .9, middle: 1.3 }), leaving: 'pieces',
  build(f) {
    f.on(HULL).plate(deep, [0, .16, 0], keel(2.3, 2.1, .86), .3, { edge: .4, turn: flat }).plate(teal, [0, .46, 0], keel(2.72, 2.4, 1.22), .38, { edge: .3, turn: flat }).plate(white, [0, .72, 0], keel(2.86, 2.5, 1.34), .18, { edge: .3, turn: flat }).plate(team(0xffffff, .4), [0, .6, 0], keel(2.82, 2.47, 1.32), .08, { edge: .2, turn: flat }).plate(canvas, [0, .815, 0], keel(2.6, 2.3, 1.14), .04, { edge: .2, turn: flat })
    // The ward, rounded at the corners, with a teal roof and a cross on it.
    f.block(white, [-.42, 1.3, 0], [2.3, .94, 1.72], { taper: [.95, .92], edge: .2 }).block(white, [-.42, 1.84, 0], [2.26, .2, 1.66], { taper: [.94, .9], edge: .4 }).block(teal, [-.42, 1.93, 0], [1.96, .1, 1.4], { edge: .35 }).block(white, [-.42, 1.99, 0], [1.02, .06, .32], { edge: .2 }).block(white, [-.42, 1.988, 0], [.32, .062, 1.02], { edge: .2 })
    // Where the ship is steered from.
    f.block(white, [1.1, 1.12, 0], [.74, .6, 1.12], { taper: [.8, .84], lean: [-.05, 0], edge: .22 }).block(pane, [1.36, 1.24, 0], [.3, .26, .92], { taper: [.7, .92], lean: [-.05, 0], edge: .25 }).block(teal, [1.06, 1.47, 0], [.72, .08, 1.08], { edge: .35 })
    f.both(() => {
      f.block(teal, [-.42, 1.3, .845], [.7, .66, .05], { edge: .3 }).block(white, [-.42, 1.3, .868], [.44, .14, .04], { edge: .1 }).block(white, [-.42, 1.3, .867], [.14, .44, .041], { edge: .1 })
      for (const x of [-1.16, .32]) f.block(slate, [x, 1.36, .84], [.46, .4, .05], { edge: .3 }).block(warm, [x, 1.36, .858], [.38, .32, .04], { edge: .2 })
      f.middle(() => { f.bent(brass, [[2.5, 1.12, .2], [1.7, 1.14, .9], [.4, 1.14, 1.2], [-1.5, 1.14, 1.16], [-2.2, 1.12, .7]], .024, { round: 5 }); for (const [x, z] of [[2.5, .2], [1.7, .9], [.95, 1.08], [.1, 1.2], [-.8, 1.19], [-1.5, 1.16], [-2.2, .7]]) f.rod(brass, [x, .8, z], .02, .02, .33, { round: 5 }) })
      f.middle(() => f.hoop(white, [1.0, 1.0, 1.1], .17, .05, { turn: [0, 0, Math.PI / 2], round: 14 }).hoop(teal, [1.0, 1.0, 1.1], .17, .055, { turn: [0, 0, Math.PI / 2], round: 14, from: .08, to: .17 }).hoop(teal, [1.0, 1.0, 1.1], .17, .055, { turn: [0, 0, Math.PI / 2], round: 14, from: .58, to: .67 }))
      // What it floats on.
      for (const x of [1.25, -1.35]) f.turned(slate, [x, .02, 1.12], [[.2, -.12], [.34, -.06], [.36, .12], [.24, .26]], { round: 14 }).hoop(paint(0x9fb0b4, TONE), [x, -.1, 1.12], .24, .035, { round: 16 }).block(slate, [x, .26, .8], [.34, .2, .84], { edge: .3, taper: [1.3, 1] })
    })
    // Two beds on the deck behind, and somebody's blanket.
    f.middle(() => { f.both(s => f.block(steel, [-1.88, .98, .4], [.7, .05, .4], { edge: .2 }).block(white, [-1.88, 1.04, .4], [.68, .08, .38], { edge: .35 }).block(s ? quilt : teal, [-1.98, 1.09, .4], [.44, .05, .4], { edge: .35 }).block(white, [-1.62, 1.1, .4], [.14, .06, .3], { edge: .4 })) })
    f.rod(white, [-1.34, 1.9, 0], .045, .03, 1.5, { round: 8 }).middle(() => f.rod(white, [-1.34, 2.95, -.34], .02, .02, .68, { turn: [0, 0, Math.PI / 2], round: 5 }).bent(dark, [[-1.34, 3.3, 0], [.05, 2.36, 0], [1.02, 1.5, 0]], .011, { round: 4 })).ball(warm, [-1.34, 3.42, 0], [.09, .11, .09], { round: 10 })
    f.plate(team(0xffffff, .2), [-1.36, 2.62, 0], [[0, 0], [0, .42], [-.36, .38], [-.72, .42], [-.62, .2], [-.72, 0], [-.36, .04]], .03, { edge: .3 })
    f.on(TURRET); f.on(BARREL); f.on(DISH).middle(() => f.rod(white, [.3, -.4, .4], .04, .04, .16, { round: 7 }).block(white, [.3, -.2, .4], [.5, .05, .1], { edge: .3 }))
  },
}
const childB: Biped = { carry: 'fists', hip: .6, thigh: .29, shin: .27, ankle: .1, wide: .15, waist: .1, shoulder: [0, .3, .33], neck: [.01, .4, 0], arm: .22, fore: .25, feet: [.17, .08], stride: 1.55, lift: .16, bob: .05, lean: .05, size: .88, flat: .42 }
const pebble = paint(0xa39a97, ROCK, .25), shadowy = paint(0x776e73, ROCK, .2), hollow = paint(0xc8823c, LAMP), dimple = paint(0x3a3338, 0, .3), little = paint(0xd9b76a, GEM, .9), felt = paint(0x696c50, ROCK, .1), leaf = paint(0x7f9052, 0, .2, 0x9aa866)
/** The stone child: a pebble with arms and legs, a scarf somebody has tied for it, and a sprout on its cap of moss. */
const child: Model = {
  rig: biped(childB), leaving: 'pieces',
  build(f) {
    f.on(HIPS).rock(shadowy, [0, -.02, 0], [.24, .16, .26], 41, { rough: .1 })
    f.on(CHEST).rock(pebble, [0, .14, 0], [.32, .3, .35], 42, { rough: .07 }).middle(() => f.rock(shadowy, [.2, .06, .12], [.14, .12, .12], 43, { rough: .14 }).bent(hollow, [[.29, .24, -.1], [.33, .16, -.05], [.32, .1, -.11], [.33, .03, -.07]], [.012, .018, .016, .008], { round: 5 }))
    // The scarf.
    f.hoop(team(0xffffff, .15), [0, .37, 0], .21, .075, { round: 14, tall: .8 }).hanging(team(0xe6e6e6, .15), [-.26, .38, .13], .17, .4, { folds: 2, deep: .016, flare: 1.15, hem: undefined, turn: [.5, -.1, 0] })
    f.on(HEAD).rock(pebble, [.01, .26, 0], [.35, .31, .36], 44, { rough: .06 }).rock(felt, [-.07, .36, 0], [.315, .235, .325], 57, { rough: .045 }).both(() => f.ball(dimple, [.3, .27, .13], [.06, .08, .07], { round: 9 }).ball(hollow, [.325, .275, .13], [.045, .058, .05], { round: 9 }))
      .middle(() => f.bent(dimple, [[.33, .14, -.05], [.35, .125, 0], [.33, .14, .05]], .012, { round: 4 }))
    // Something has begun to grow up there.
    f.bent(leaf, [[-.06, .56, .02], [-.05, .66, .02], [-.08, .74, .01]], [.016, .013, .009], { round: 5 })
    for (const [yaw, high, long] of [[.7, .3, 1], [-2.3, .5, .8]] as const) f.at([-.075, .73, .01], [yaw, high, 0], () => { f.plate(leaf, [0, 0, 0], [[0, 0], [.07 * long, .05 * long], [.15 * long, .045 * long], [.21 * long, 0], [.15 * long, -.045 * long], [.07 * long, -.05 * long]], .014, { edge: .2, turn: [0, 0, Math.PI / 2] }) })
    f.on(CHEST).gem(little, [-.24, .22, -.1], .055, .2, { sides: 5, turn: [0, .9, 0] }).middle(() => f.gem(little, [-.25, .16, -.02], .04, .14, { sides: 5, turn: [.3, 1.2, 0] }))
    f.both(s => {
      f.on(LEG[s]).rock(shadowy, [0, -.13, 0], [.13, .19, .13], 45 + s, { rough: .1 }); f.on(SHIN[s]).rock(pebble, [0, -.12, 0], [.125, .17, .125], 47 + s, { rough: .1 }); f.on(FOOT[s]).rock(pebble, [.05, -.03, 0], [.19, .08, .13], 49 + s, { rough: .08 })
      f.on(ARM[s]).rock(shadowy, [0, -.08, 0], [.1, .16, .1], 51 + s, { rough: .1 }); f.on(HAND[s]).rock(pebble, [0, -.1, 0], [.1, .14, .1], 53 + s, { rough: .1 }).rock(pebble, [.01, -.25, 0], [.115, .11, .11], 55 + s, { rough: .08 })
    })
  },
}
export const NEUTRAL_MODELS: Record<string, Model> = { sentry, warder, merc, raider, ancient, drone, shuttle, ferry, child }
