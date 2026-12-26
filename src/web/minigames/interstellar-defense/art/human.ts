// People from Earth: white ceramic plates over dark suits, blue strips of light, honest machines that smoke and recoil.
import type { Model } from './figure'
import { black, dark, hood, pouch, steel, suit, team } from './figure'
import { dyed, Forge, GEM, LAMP, METAL, paint, type Point2, type Vec } from './forge'
import { ARM, BARREL, biped, type Biped, CHEST, DISH, flyer, FOOT, HAND, HEAD, HIPS, HULK, HULL, LEG, NOSE, OFF, PACK, PINION, PINION_TIP, POD, PROP, SHIN, SPADE, STERN, tank, TURRET, WHEEL } from './moves'
import { aerial, AHEAD, bundle, chest, disc, exhaust, glass, grille, hatch, headlight, ram, roller, rubber, SIDEWAYS, soot, tracks } from './parts'

const plate = paint(0xb9c2cd, 0, .5), shade = paint(0x8e99a9, 0, .42), under = paint(0x2b3444, 0, .2, undefined, 'woven'), lamp = paint(0x6fd0ff, LAMP), hot = paint(0xffb347, LAMP), red = paint(0xe8553a, LAMP), visor = paint(0x69bfe8, GEM, .95), gold = paint(0xc99a48, METAL, .7), chrome = paint(0xc9d2dd, METAL, .8)
const web = paint(0x4a4d49, 0, .1, undefined, 'woven'), can = paint(0x9a8659, 0, .3), stripe = paint(0xc4983f, 0, .3), grey = paint(0x808c9c, 0, .42), mint = paint(0x3b8a76, 0, .4), glow = paint(0x356f60, LAMP)
const armour = { plate, under, trim: dark, lamp }

const helmet = (f: Forge, w = 1, crest = true) => {
  // The visor sits in a dark frame, below it is a mask with a filter on either side.
  f.on(HEAD).block(under, [0, .03, 0], [.13 * w, .1, .14 * w], { edge: 0 }).ball(plate, [-.014, .15, 0], [.146 * w, .152, .13 * w], { round: 14, from: .24 })
    .block(black, [.072 * w, .14, 0], [.112 * w, .1, .216 * w], { taper: [.78, .9], edge: .2 }).block(visor, [.094 * w, .142, 0], [.086 * w, .062, .188 * w], { taper: [.84, .94], edge: .24 }).block(shade, [.068 * w, .064, 0], [.13 * w, .07, .13 * w], { taper: [1, 1.2], edge: .24 })
    .middle(() => f.both(() => f.rod(dyed(shade), [-.012, .13, .106 * w], .052, .042, .038, { turn: SIDEWAYS, round: 9, open: 'foot' })))
    .fine(() => f.both(() => f.rod(dark, [.112 * w, .05, .046 * w], .028, .022, .034, { turn: [.7, -Math.PI / 2, 0], round: 7, open: 'foot' })))
  // A broad stripe over the crown: that is what one sees of him from above.
  if (crest) f.bent(team(), [[.1 * w, .247, 0], [.036 * w, .296, 0], [-.04 * w, .303, 0], [-.11 * w, .268, 0], [-.153 * w, .196, 0]], .038 * w, { round: 6, flat: .42 })
}
const pack = (f: Forge, w = 1, bed = false) => {
  f.on(PACK).block(shade, [-.075, 0, 0], [.15 * w, .36, .26 * w], { taper: [.82, .88], edge: .16 }).block(team(), [-.072, .19, 0], [.125 * w, .036, .21 * w], { edge: .3 })
    .middle(() => f.both(() => f.turned(dyed(dark), [-.085, -.18, .155 * w], [[.028, 0], [.05, .03], [.05, .29], [.022, .335]], { round: 8 })))
    .fine(() => { f.block(lamp, [-.151 * w, .08, 0], [.012, .1, .034], { edge: 0 }); for (let k = 0; k < 3; k++) f.block(soot, [-.153 * w, -.03 - k * .042, 0], [.012, .02, .15 * w], { edge: 0 }); f.both(() => f.bent(dark, [[-.085, .15, .155 * w], [-.06, .235, .13 * w], [.04, .27, .07 * w]], .013, { round: 5, open: true })) })
  if (bed) f.middle(() => bundle(f, [-.09, -.235, 0], .058, .32 * w, web))
}
/** Rifle along the barrel: a body, a stock, a magazine, a sight, a muzzle. */
const rifle = (f: Forge) => {
  f.on(PROP).block(dark, [.1, .052, 0], [.36, .1, .058], { taper: [.92, .8], edge: .2 }).block(plate, [.25, .066, 0], [.3, .084, .066], { taper: [.9, .72], edge: .2 }).block(dark, [-.18, .03, 0], [.2, .1, .042], { taper: [1.2, 1], lean: [.02, 0], edge: .25 }).block(black, [-.285, .03, 0], [.022, .13, .05], { edge: 0 })
    .block(black, [0, -.032, 0], [.05, .13, .045], { turn: [0, .25, 0], edge: .25 }).block(steel, [.155, -.05, 0], [.078, .16, .04], { turn: [0, -.22, 0], edge: .2 }).pipe(steel, [.39, .066, 0], .022, .02, .22, 8).pipe(dark, [.57, .066, 0], .034, .032, .1, 8)
    .middle(() => f.both(() => f.block(lamp, [.24, .07, .034], [.2, .016, .008], { edge: 0 })).block(dark, [.08, .122, 0], [.34, .022, .03], { edge: 0 }).block(black, [.05, .162, 0], [.13, .055, .045], { edge: .22 }))
    .fine(() => { disc(f, visor, [.117, .163, 0], .02, AHEAD, 7); f.block(steel, [.38, .126, 0], [.014, .05, .012], { edge: 0 }); for (let k = 0; k < 3; k++) f.block(soot, [.18 + k * .07, .105, 0], [.036, .012, .056], { edge: 0 }) })
    .only({ rank: 1 }, () => f.pipe(dark, [.28, -.002, 0], .032, .032, .24, 8)).only({ rank: 3 }, () => f.pipe(hot, [.51, -.002, 0], .024, .024, .02, 8))
}

const trooperB: Biped = { carry: 'rifle' }
const trooper: Model = {
  rig: biped(trooperB), leaving: 'beam', muzzle: [[PROP, [.68, .06, 0]]],
  build(f) {
    suit(f, trooperB, armour, { pad: .98 }); helmet(f); pack(f, 1, true); rifle(f)
    f.on(HIPS).fine(() => { f.both(() => { pouch(f, web, [-.05, .05, .172], [.09, .1, .055],); pouch(f, web, [-.128, .05, .06], [.05, .1, .1]) }); for (let k = 0; k < 2; k++) f.ball(can, [.132, .06, .075 + k * .05], [.024, .032, .024], { round: 6 }) })
    f.only({ gear: 1 }, () => { f.on(LEG[0]); f.block(web, [.0, -.2, .115], [.12, .14, .06], { edge: .2 }).fine(() => f.block(web, [0, -.155, .118], [.126, .05, .064], { edge: 0 })) })
    f.only({ gear: 2 }, () => { f.on(PACK); aerial(f, [-.1, .16, .1], .52, .06); f.fine(() => f.ball(red, [-.133, .75, .1], [.018, .018, .018], { round: 6 })); f.on(CHEST).fine(() => { for (let k = 0; k < 3; k++) f.block(web, [.135, .205, -.09 + k * .09], [.05, .085, .07], { edge: .2 }) }) }).only({ gear: 3 }, () => { f.on(CHEST).both(() => f.block(gold, [.152, .4, .09], [.012, .02, .09], { edge: 0 })) })
  },
}
const aegisB: Biped = { carry: 'shield', feet: [.2, .14], wide: .15, shoulder: [-.01, .42, .28], stride: 2.2, flat: .3, size: 1.02 }
const aegis: Model = {
  rig: biped(aegisB), leaving: 'beam', shield: [OFF, [.05, .02, 0], .52, 1.34], edge: [[PROP, [.1, 0, 0], [.72, 0, 0]]],
  build(f) {
    suit(f, aegisB, armour, { w: 1.2, boot: 1.15, pad: 1.22, chest: 1.05 }); helmet(f, 1.08); pack(f, 1.1)
    // A tall shield of armoured plate: a window to look through, ribs in front, a frame and a grip behind.
    const rim: Point2[] = [[-.42, -.76], [.42, -.76], [.52, -.5], [.52, .42], [.34, .7], [-.34, .7], [-.52, .42], [-.52, -.5]]
    f.on(OFF).at([.06, 0, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(plate, [0, 0, 0], rim, .06, { edge: .4 }).plate(team(0xffffff, .6), [0, .02, -.036], rim.map(([x, y]): Point2 => [x * .74, y * .76]), .03, { edge: .4 })
        .middle(() => { f.block(black, [0, .315, -.058], [.6, .16, .04], { edge: .25 }).block(visor, [0, .32, -.072], [.5, .085, .03], { edge: .2 }); f.both(() => f.block(dyed(shade), [0, -.16, -.055], [.05, .66, .04], { edge: .3 })) })
      for (const x of [-1, 1]) f.block(dyed(plate), [x * .455, -.04, -.035], [.085, .94, .045], { edge: .3 }).middle(() => f.block(steel, [x * .24, 0, .045], [.05, 1.1, .035], { edge: 0 })).fine(() => { for (const y of [-.44, -.04, .36]) f.rod(steel, [x * .455, y, -.055], .02, .016, .012, { round: 6, turn: [0, 0, -Math.PI / 2], open: 'foot' }) })
      f.middle(() => { f.block(dyed(shade), [0, -.5, -.052], [.68, .06, .045], { edge: .25 }).block(lamp, [0, -.435, -.054], [.5, .022, .02], { edge: 0 }); for (const y of [-.3, .22]) f.block(steel, [0, y, .05], [.6, .05, .03], { edge: 0 }); f.block(under, [0, -.04, .055], [.18, .32, .03], { edge: .2 }) })
      f.only({ gear: 2 }, () => f.plate(gold, [0, -.02, -.07], [[-.085, 0], [0, -.15], [.085, 0], [0, .15]], .03)).only({ rank: 3 }, () => { for (const x of [-1, 1]) f.plate(lamp, [0, 0, -.03], [[x * .5, -.44], [x * .555, -.4], [x * .555, .38], [x * .5, .42]], .06, { edge: 0 }) })
    })
    // A short shock baton in the other hand.
    f.on(PROP).pipe(black, [-.09, 0, 0], .03, .03, .21, 8).pipe(steel, [.12, 0, 0], .026, .022, .5, 8).middle(() => { f.pipe(dark, [.1, 0, 0], .05, .05, .025, 8); for (let k = 0; k < 3; k++) f.pipe(lamp, [.28 + k * .13, 0, 0], .034, .034, .04, 8) }).fine(() => pouch(f.on(HIPS), web, [-.07, .04, .2], [.1, .12, .06]))
  },
}
const sniperB: Biped = { carry: 'long', feet: [.15, .12], hip: 1, thigh: .49, shin: .47, stride: 2.2 }
const sniper: Model = {
  rig: biped(sniperB), leaving: 'beam', muzzle: [[PROP, [1.32, .07, 0]]],
  build(f) {
    const cloak = team(0xc4c4c4, .1), rag = { ...cloak, of: 'woven' as const }
    suit(f, sniperB, { ...armour, plate: shade }, { w: .92, pad: .8, chest: .95 }); helmet(f, .92, false)
    // A hood that leaves the face free, a glass eye, a collar of cloth over the shoulders and a long torn cloak.
    f.on(HEAD); hood(f, rag, [-.045, .16, 0], .172, { tall: 1.3, back: .98 }); f.turned(rag, [-.03, -.05, 0], [[.17, 0], [.135, .1], [.12, .16]], { round: 10 }); f.rod(dark, [.115, .15, .055], .038, .034, .05, { turn: AHEAD, round: 8, open: 'foot' }); disc(f, red, [.166, .15, .055], .028, AHEAD, 8)
    f.on(CHEST).turned(rag, [-.045, .345, 0], [[.215, 0], [.2, .06], [.115, .15], [.09, .17]], { round: 11, wide: 1.28 }).fine(() => f.block(dyed(gold), [.09, .455, .06], [.05, .05, .05], { turn: [0, .8, 0], edge: .25 }))
    f.on(PACK).hanging(rag, [-.06, .17, 0], .42, .98, { folds: 4, flare: 1.4, ragged: .5, bow: .08, deep: .026 })
    f.middle(() => f.block(web, [-.13, .02, .05], [.1, .26, .16], { edge: .2 }))
    // The rifle: two rails that carry the bolt, a long sight, a stock with a cheek rest and two legs.
    f.on(PROP).block(dark, [.1, .058, 0], [.46, .105, .06], { taper: [.92, .8], edge: .2 }).block(dyed(plate), [.2, .092, 0], [.34, .06, .07], { edge: .24 }).block(dark, [-.2, .03, 0], [.24, .05, .046], { edge: .25 }).block(dark, [-.31, .035, 0], [.06, .15, .052], { edge: .22 }).block(shade, [-.2, .085, 0], [.16, .04, .05], { edge: .28 }).block(black, [0, -.03, 0], [.05, .13, .045], { turn: [0, .25, 0], edge: .25 }).block(steel, [.14, -.045, 0], [.09, .12, .042], { edge: .2 })
    f.both(() => f.block(steel, [.8, .07, .034], [.88, .05, .018], { edge: 0, taper: [.96, 1] })).pipe(chrome, [.36, .07, 0], .016, .014, .9, 6).block(dark, [1.24, .07, 0], [.12, .09, .1], { edge: .24 })
    f.middle(() => { for (let k = 0; k < 4; k++) f.block(lamp, [.52 + k * .19, .07, 0], [.05, .058, .068], { edge: 0 }).fine(() => f.block(dark, [.615 + k * .19, .07, 0], [.03, .07, .09], { edge: 0 })) }).pipe(black, [-.04, .175, 0], .03, .034, .1, 9).pipe(dark, [.06, .175, 0], .026, .026, .12, 8).pipe(black, [.18, .175, 0], .036, .04, .09, 9)
    disc(f, red, [.276, .175, 0], .03, AHEAD, 8)
    f.both(() => f.rod(steel, [.62, .05, .03], .012, .01, .3, { turn: [0, 0, 2.5], round: 5 })).only({ gear: 2 }, () => f.block(gold, [.2, .128, 0], [.2, .016, .05], { edge: 0 }))
    f.on(HIPS).fine(() => { pouch(f, web, [-.02, .04, .168], [.11, .13, .055]); f.block(dark, [.02, -.1, -.17], [.05, .2, .03], { edge: .25, turn: [0, .2, 0] }) })
  },
}
const hammerB: Biped = { carry: 'hammer', feet: [.22, .16], wide: .16, shoulder: [-.02, .44, .31], arm: .33, fore: .4, grip: [-.42, 0, 0], size: 1.07, stride: 2.5, flat: .32, lean: .26 }
const hammer: Model = {
  rig: biped(hammerB), leaving: 'beam', edge: [[PROP, [.5, 0, 0], [.95, .16, 0]]],
  build(f) {
    suit(f, hammerB, armour, { w: 1.3, boot: 1.2, pad: 1.4, chest: 1.05, fist: 1.15 }); helmet(f, 1.05, false)
    f.on(HEAD).block(dark, [.092, .098, 0], [.12, .09, .15], { edge: .24 }).both(() => f.plate(team(), [-.06, .2, .1], [[-.1, 0], [.1, 0], [.02, .09], [-.09, .18]], .034, { edge: .35 })).fine(() => { for (let k = -1; k < 2; k++) f.block(soot, [.154, .098, k * .04], [.01, .06, .016], { edge: 0 }) })
    // A boiler on his back with two jets, hoses run from it to the arms.
    f.on(PACK).block(dark, [-.12, .03, 0], [.22, .42, .4], { taper: [.78, .82], edge: .16 }).block(dyed(shade), [-.13, .2, 0], [.17, .1, .3], { edge: .22 }).both(() => { f.at([-.17, .12, .15], [0, .5, 0], () => { f.rod(steel, [0, 0, 0], .07, .1, .24, { round: 10, open: 'foot' }).rod(team(), [0, .05, 0], .084, .09, .05, { round: 10, open: true }); disc(f, soot, [0, .238, 0], .094, [0, 0, 0], 10); disc(f, hot, [0, .242, 0], .055, [0, 0, 0], 8) }) })
      .fine(() => f.both(() => f.bent(black, [[-.05, .1, .2], [.0, .16, .3], [.06, .08, .34]], .026, { round: 6 })).rod(steel, [-.235, -.08, 0], .05, .05, .02, { round: 9, turn: [0, 1.4, 0], open: 'foot' }))
    // Pistons drive the forearms.
    f.both(s => f.on(HAND[s]).middle(() => f.rod(steel, [-.075, -.27, .02], .03, .03, .24, { round: 7 })))
    // The hammer: a long haft, a block of steel with a ram on one side and a jet on the other.
    f.on(PROP).pipe(black, [-.6, 0, 0], .031, .031, 1.24, 8).fine(() => { for (const x of [-.5, -.36, -.02, .12]) f.pipe(web, [x, 0, 0], .037, .037, .09, 8) }).block(steel, [.74, -.02, 0], [.25, .44, .25], { edge: .14 }).block(dyed(plate), [.74, .1, 0], [.3, .16, .3], { edge: .18 }).block(team(), [.74, -.06, 0], [.285, .08, .285], { edge: .24 }).block(dark, [.74, .245, 0], [.32, .1, .32], { taper: [.88, .88], edge: .16 }).block(chrome, [.74, .305, 0], [.25, .035, .25], { edge: .3 })
      .rod(dark, [.74, -.4, 0], .125, .09, .17, { round: 10, open: true }).middle(() => { disc(f, hot, [.74, -.375, 0], .1, [0, Math.PI, 0], 9); f.block(hot, [.74, .1, 0], [.12, .05, .31], { edge: 0 }) }).fine(() => { for (const x of [-1, 1]) for (const z of [-1, 1]) f.rod(steel, [.74 + x * .115, -.2, z * .115], .018, .018, .4, { round: 5, open: 'foot' }) })
      .only({ gear: 1 }, () => f.both(() => f.block(steel, [.74, .3, .1], [.07, .1, .07], { taper: [.2, .2], edge: 0 }))).only({ rank: 3 }, () => f.both(() => f.rod(hot, [.64, -.36, .1], .04, .055, .1, { round: 8 })))
  },
}
const rocketeerB: Biped = { carry: 'launcher', feet: [.18, .14], grip: [.3, -.1, -.02], stride: 2.1 }
const rocketeer: Model = {
  rig: biped(rocketeerB), leaving: 'beam', muzzle: [[PROP, [.62, .1, 0]]],
  build(f) {
    suit(f, rocketeerB, armour, { w: 1.05, pad: 1.05 }); helmet(f, 1, true)
    f.on(PACK).block(dark, [-.12, -.02, 0], [.19, .4, .34], { edge: .14 }).block(dyed(shade), [-.125, .16, 0], [.21, .06, .36], { edge: .25 }); for (let k = 0; k < 3; k++) f.at([-.12, .17, (k - 1) * .115], () => f.turned(plate, [0, 0, 0], [[.044, 0], [.044, .13]], { round: 8 }).turned(red, [0, .13, 0], [[.044, 0], [.03, .05], [0, .09]], { round: 8 }).fine(() => { for (let q = 0; q < 2; q++) f.at([0, .02, 0], [q * Math.PI / 2, 0, 0], () => f.block(dark, [0, 0, 0], [.13, .05, .01], { edge: 0 })) }))
    f.fine(() => f.block(stripe, [-.217, -.02, 0], [.008, .05, .3], { edge: 0 }).block(steel, [-.217, -.12, 0], [.012, .1, .2], { edge: 0 }))
    // Four tubes over the shoulder, held together by two frames, with a sight at the side.
    f.on(PROP).block(black, [0, -.03, 0], [.05, .13, .045], { turn: [0, .2, 0], edge: .22 }).block(black, [.3, -.03, 0], [.045, .13, .045], { edge: .22 }).block(web, [-.12, .015, 0], [.2, .05, .16], { edge: .28 }).block(plate, [.06, .13, 0], [.84, .19, .21], { edge: .14 }).block(team(), [-.06, .232, 0], [.44, .026, .16], { edge: .3 }).block(dyed(dark), [-.36, .13, 0], [.1, .235, .25], { edge: .16 }).block(dyed(dark), [.41, .13, 0], [.1, .235, .25], { edge: .16 }).block(dark, [-.47, .13, 0], [.12, .19, .2], { taper: [1, 1], edge: .2 })
      .middle(() => { for (const y of [.08, .18]) for (const z of [-.055, .055]) { f.rod(steel, [.44, y, z], .05, .05, .06, { round: 8, turn: AHEAD, open: true }); disc(f, soot, [.496, y, z], .049, AHEAD, 8); f.rod(red, [.498, y, z], .03, .004, .045, { turn: AHEAD, round: 7, open: true }) } })
      .fine(() => { for (const x of [-.18, .06, .28]) f.block(dark, [x, .13, 0], [.02, .2, .218], { edge: 0 }); disc(f, soot, [-.532, .13, 0], .07, [Math.PI, -Math.PI / 2, 0], 8); f.bent(black, [[-.4, .24, -.09], [-.1, .275, -.1], [.2, .25, -.1]], .012, { round: 5 }) }).block(dark, [.17, .2, -.145], [.18, .1, .07], { edge: .22 }).block(visor, [.262, .2, -.145], [.012, .07, .05], { edge: 0 })
      .only({ gear: 2 }, () => f.both(() => f.plate(gold, [-.42, .13, .108], [[-.12, -.1], [.04, -.1], [-.12, .16]], .02))).only({ rank: 2 }, () => f.rod(dark, [.0, .25, .05], .012, .008, .3, { round: 5 }).ball(red, [0, .56, .05], [.02, .02, .02], { round: 6 }))
    f.on(HIPS).fine(() => { pouch(f, web, [-.03, .04, .19], [.12, .13, .06]); f.both(() => pouch(f, web, [-.13, .05, .07], [.06, .11, .11])) })
  },
}
const medicB: Biped = { carry: 'needle', feet: [.2, .1], hip: 1.08, thigh: .54, shin: .5, wide: .16, shoulder: [0, .5, .33], neck: [.05, .6, 0], arm: .36, fore: .42, size: 1.04, stride: 2.2, flat: .34, bob: .05 }
const medic: Model = {
  rig: biped(medicB), leaving: 'beam', muzzle: [[HAND[0], [0, -.5, 0]], [PACK, [-.02, .42, 0]]],
  build(f) {
    // A round, friendly machine: a white egg with a lamp for a face, on legs with open joints.
    const { thigh, shin, fore, arm } = { thigh: .54, shin: .5, fore: .42, arm: .36 }
    f.on(HIPS).turned(dark, [0, -.09, 0], [[.08, 0], [.15, .05], [.17, .12], [.1, .2]], { round: 12, wide: 1.2 }).both(s => {
      f.on(LEG[s]).ball(steel, [0, 0, 0], [.075, .075, .075], { round: 8 }).bent(dark, [[0, 0, 0], [.02, -thigh * .5, 0], [0, -thigh, 0]], [.055, .05, .045], { round: 7, open: true }).block(plate, [.03, -thigh * .48, 0], [.13, .32, .15], { taper: [1.1, 1.1], edge: .24 }).fine(() => f.rod(steel, [-.055, -thigh * .9, 0], .02, .02, thigh * .6, { round: 6 }))
      f.on(SHIN[s]).rod(dyed(shade), [0, 0, -.075], .078, .078, .15, { round: 10, turn: SIDEWAYS }).block(plate, [.0, -shin * .54, 0], [.17, .38, .18], { taper: [.78, .78], edge: .22 }).fine(() => f.block(soot, [.077, -shin * .5, 0], [.02, .16, .05], { edge: 0 }))
      f.on(FOOT[s]).block(plate, [.05, -.035, 0], [.3, .09, .19], { taper: [.6, .75], edge: .24 }).block(black, [.05, -.08, 0], [.32, .03, .21], { edge: 0 })
    })
    // The sign on his chest stands on a round shield in front of the belly, everybody has to see it.
    f.on(CHEST).ball(plate, [0, .28, 0], [.27, .33, .32], { round: 15 }).turned(team(), [0, .0, 0], [[.2, -.02], [.255, .02], [.262, .07], [.24, .1]], { round: 14, wide: 1.2 }).at([.225, .31, 0], [0, .06, 0], () => {
      f.rod(dyed(shade), [0, 0, 0], .165, .155, .05, { round: 14, turn: AHEAD, open: 'foot' }).rod(plate, [.04, 0, 0], .135, .13, .02, { round: 14, turn: AHEAD, open: 'foot' }).block(mint, [.064, 0, 0], [.025, .19, .064], { edge: 0 }).block(mint, [.064, 0, 0], [.025, .064, .19], { edge: 0 })
    }).middle(() => f.turned(dyed(shade), [0, .555, 0], [[.17, 0], [.15, .05], [.1, .07]], { round: 12, wide: 1.1 }))
    f.on(HEAD).ball(plate, [0, .08, 0], [.15, .13, .17], { round: 12 }).block(black, [.095, .08, 0], [.11, .1, .23], { edge: .32 }).both(() => { f.ball(lamp, [.15, .085, .055], [.02, .03, .024], { round: 8 }); f.rod(dyed(shade), [-.01, .08, .15], .05, .04, .035, { round: 9, turn: SIDEWAYS, open: 'foot' }) }).rod(steel, [-.02, .2, 0], .01, .008, .14, { round: 5 }).ball(glow, [-.02, .36, 0], [.026, .026, .026], { round: 8 }).fine(() => f.bent(black, [[-.07, .02, .05], [-.09, -.06, .06], [-.05, -.12, .05]], .016, { round: 5 }))
    f.both(s => {
      f.on(ARM[s]).ball(plate, [0, 0, 0], [.13, .13, .12], { round: 11 }).ball(team(), [0, .012, 0], [.134, .134, .124], { round: 11, from: .68 }).bent(dark, [[0, -.08, 0], [0, -arm, 0]], .045, { round: 7, open: true }).middle(() => { for (let k = f.far; k < 4; k++) f.rod(black, [0, -.16 - k * .042, 0], .05, .056, .026, { round: 8 }) })
      f.on(HAND[s]).ball(steel, [0, 0, 0], [.058, .058, .058], { round: 7 }).block(plate, [0, -fore * .47, 0], [.13, .28, .13], { taper: [.82, .82], edge: .24 }).block(dyed(shade), [0, -fore * .78, 0], [.12, .04, .12], { edge: .28 }).rod(steel, [0, -fore - .1, 0], .02, .045, .16, { round: 8, open: true }).ball(glow, [0, -fore - .1, 0], [.032, .044, .032], { round: 8 }).fine(() => { for (let k = 0; k < 3; k++) f.at([0, -fore, 0], [k * 2.094, 0, 0], () => f.block(steel, [.04, -.05, 0], [.016, .1, .02], { turn: [0, -.2, 0], edge: 0 })) })
    })
    // Bottles and a lamp on the back, by which the wounded find him.
    f.on(PACK).block(shade, [-.18, 0, 0], [.2, .36, .36], { edge: .18 }).block(plate, [-.17, .19, 0], [.24, .03, .34], { edge: .3 }).block(mint, [-.17, .212, 0], [.22, .016, .08], { edge: 0 }).block(mint, [-.17, .212, 0], [.075, .016, .3], { edge: 0 }).rod(steel, [-.2, .18, 0], .02, .02, .24, { round: 6 }).rod(dark, [-.2, .41, 0], .05, .04, .03, { round: 9 }).ball(glow, [-.2, .475, 0], [.055, .055, .055], { round: 9 }).fine(() => f.block(plate, [-.284, 0, 0], [.012, .2, .2], { edge: 0 }).block(mint, [-.292, 0, 0], [.012, .14, .045], { edge: 0 }).block(mint, [-.292, 0, 0], [.012, .045, .14], { edge: 0 }))
      .only({ gear: 1 }, () => f.both(() => f.turned(paint(0x3f8472, GEM, .9), [-.22, -.15, .205], [[.03, 0], [.05, .03], [.05, .24], [.03, .27]], { round: 8 }).middle(() => f.rod(steel, [-.22, .12, .205], .034, .03, .04, { round: 8 }))))
  },
}
/** Wheels that run on the ground, and the two at the ends that carry the track. */
const train = (at: readonly number[], y: number, r: number, z: number, end: number, high: number) => [...at.map(x => ({ at: [x, y, z] as Vec, r })), { at: [end, high, z] as Vec, r: .17 }, { at: [-end, high, z] as Vec, r: .18 }]
const white = plate
const lynxWheels = train([-.66, -.22, .22, .66], .27, .235, .84, .96, .43)
const lynx: Model = {
  rig: tank({ turret: [-.12, 1.2, 0], barrel: [.42, .2, 0], wheels: lynxWheels, kick: .3, flat: .7, middle: 1 }), leaving: 'pieces', muzzle: [[BARREL, [1.62, 0, 0]], [TURRET, [.76, .52, .3]]],
  build(f) {
    // A tub between the tracks, and over it a hull welded together from slanting plates.
    f.on(HULL).block(under, [0, .5, 0], [2.06, .4, 1.3], { edge: .1 }).plate(white, [0, 0, 0], [[-1.14, .6], [.98, .58], [1.2, .74], [.56, 1.02], [-.94, 1.05], [-1.16, .9]], 1.28, { edge: .03 }).block(team(), [.0, 1.045, 0], [1.06, .035, 1.14], { edge: .3 })
    tracks(f, lynxWheels.map(({ at, r }) => [at[0], at[1], r] as const), .36, .84); lynxWheels.forEach(({ r }, k) => f.both(s => { f.on(WHEEL + k * 2 + s); roller(f, r, .34, k > 3 ? dark : grey) }))
    f.on(HULL).both(() => {
      f.block(white, [0, .74, .86], [2.28, .07, .46], { edge: .3 }).block(white, [1.18, .67, .86], [.2, .06, .44], { turn: [0, -.7, 0], edge: .3 }).block(rubber, [-1.17, .6, .86], [.03, .26, .4], { edge: .2 })
      headlight(f, [1.12, .85, .82], .07, lamp); exhaust(f, [-1.06, .84, .4], .075, .3, hot, .2)
      f.middle(() => f.block(red, [-1.14, .8, .94], [.03, .05, .12], { edge: .3 })).fine(() => f.block(steel, [1.13, .64, .42], [.14, .09, .05], { edge: .3 }).block(glass, [.6, 1.035, .34], [.05, .06, .18], { edge: .3 }))
    })
    // What a crew needs is lashed down wherever there is room for it.
    chest(f, [-.52, .775, .9], [.82, .2, .3], grey); chest(f, [.4, .775, .92], [.66, .14, .26], dark); chest(f, [-.1, .775, -.91], [.96, .18, .28], grey)
    f.middle(() => { for (const x of [-.98, -.8]) f.block(can, [x, .9, -.9], [.13, .25, .22], { edge: .18 }).fine(() => f.block(dark, [x, 1.04, -.9], [.03, .03, .16], { edge: .3 })) }).fine(() => f.bent(steel, [[.94, .79, -.98], [.6, .8, -1.02], [.44, .82, -.96], [.6, .85, -.86], [.92, .82, -.8]], .016, { round: 5 }))
    grille(f, [-.76, 1.045, 0], .36, .92, grey, 5)
    // The plough in front that shoves people aside, worn bright along its edge.
    f.plate(dark, [0, 0, 0], [[1.4, .05], [1.47, .06], [1.38, .2], [1.35, .37], [1.39, .55], [1.48, .7], [1.42, .71], [1.32, .56], [1.28, .37], [1.31, .18]], 1.96, { edge: .01 }).block(chrome, [1.46, .06, 0], [.05, .1, 1.98], { edge: .3 }).both(() => { ram(f, [.96, .56, .46], [1.32, .4, .46], .06); f.middle(() => { f.block(stripe, [1.452, .64, .78], [.03, .1, .3], { lean: [.02, .06], edge: .2 }); f.block(steel, [1.34, .38, .74], [.1, .56, .05], { edge: .2 }) }) })
    f.only({ gear: 1 }, () => f.both(() => { for (const x of [-.74, 0, .74]) f.block(dyed(white), [x, .5, 1.09], [.7, .36, .05], { edge: .2, taper: [1, 1.2] }) })).only({ gear: 3 }, () => { for (const z of [-.42, 0, .42]) f.block(grey, [.9, .9, z], [.3, .07, .36], { turn: [0, -.42, 0], edge: .25 }) })
    f.on(TURRET).rod(dyed(grey), [0, -.155, 0], .52, .5, .1, { round: 16, open: 'foot' }).block(white, [-.02, .15, 0], [1.02, .4, .92], { taper: [.76, .72], lean: [-.05, 0], edge: .1 }).block(grey, [-.62, .17, 0], [.3, .28, .76], { edge: .14 }).block(team(), [-.12, .36, 0], [.6, .03, .5], { edge: .3 })
      .both(() => { f.at([.33, .14, .36], [.42, 0, 0], () => f.block(white, [0, 0, 0], [.46, .32, .2], { taper: [.86, .66], edge: .14 })); f.block(team(), [-.12, .15, .45], [.5, .1, .04], { edge: .3, turn: [0, 0, -.32] }) })
    hatch(f, [-.16, .365, -.21], .15, white); f.block(dark, [.18, .42, .1], [.16, .13, .15], { edge: .2 }).block(glass, [.262, .425, .1], [.02, .07, .1], { edge: .3 })
      .rod(steel, [.04, .36, .3], .035, .03, .14, { round: 7 }).block(dark, [.1, .52, .3], [.36, .1, .09], { edge: .25 }).pipe(black, [.26, .52, .3], .026, .022, .5, 8).middle(() => f.block(can, [.06, .49, .39], [.15, .12, .08], { edge: .2 }))
      .fine(() => { f.both(() => { for (let k = 0; k < 3; k++) f.at([.1 - k * .11, .2, .43], [.7, .4, 0], () => f.pipe(dark, [0, 0, 0], .034, .036, .13, 7)) }); f.block(steel, [-.98, .06, 0], [.02, .02, .84], { edge: 0 }).block(steel, [-.98, .2, 0], [.02, .02, .84], { edge: 0 }).both(() => f.block(steel, [-.98, .13, .42], [.02, .16, .02], { edge: 0 }).block(steel, [-.88, .2, .42], [.2, .02, .02], { edge: 0 })) })
      .middle(() => { bundle(f, [-.87, .15, -.17], .09, .46); chest(f, [-.87, .06, .23], [.18, .15, .28], can) }); aerial(f, [-.5, .3, .3], .86, .1); aerial(f, [-.56, .3, -.32], .5, .14)
    f.only({ gear: 3 }, () => f.plate(team(), [-.6, 1.12, .3], [[0, 0], [-.26, -.05], [-.02, -.12]], .012))
    f.on(BARREL).block(dark, [0, 0, 0], [.28, .3, .42], { edge: .18 }).pipe(grey, [.1, 0, 0], .13, .1, .16, 12).pipe(white, [.25, 0, 0], .088, .08, .5, 12).pipe(steel, [.74, 0, 0], .062, .058, .64, 10).pipe(white, [.92, 0, 0], .084, .084, .2, 12).pipe(dark, [1.37, 0, 0], .08, .092, .24, 10)
      .fine(() => { f.pipe(soot, [1.605, 0, 0], .062, .062, .012, 8); for (const x of [1.44, 1.53]) f.block(soot, [x, 0, 0], [.04, .05, .186], { edge: 0 }) }).only({ gear: 2 }, () => f.pipe(gold, [.71, 0, 0], .1, .1, .06, 12))
    f.on(DISH).middle(() => f.rod(dark, [0, .06, 0], .045, .035, .1, { round: 8 }).block(grey, [0, .2, 0], [.07, .09, .26], { edge: .25 }).block(lamp, [.037, .2, 0], [.012, .04, .2], { edge: .3 }))
  },
}
const cannonWheels = train([-.5, 0, .5], .29, .25, .8, .8, .41)
const shell = (f: Forge, [x, y, z]: Vec, r = .052, tall = .24) => { f.rod(steel, [x, y, z], r, r, tall, { round: 8, open: true }).rod(stripe, [x, y + tall, z], r, .008, tall * .55, { round: 8, open: true }) }
const cannon: Model = {
  rig: tank({ turret: [-.3, .92, 0], barrel: [.2, .34, 0], wheels: cannonWheels, spade: [-.85, .62, .72], kick: .55, raise: .62, flat: .65, middle: .9 }), leaving: 'pieces', muzzle: [[BARREL, [2.72, 0, 0]]],
  build(f) {
    f.on(HULL).block(under, [0, .48, 0], [1.84, .34, 1.24], { edge: .1 }).plate(white, [0, 0, 0], [[-1, .56], [.86, .54], [1.03, .68], [.96, .8], [.5, .84], [-.96, .84], [-1.02, .72]], 1.2, { edge: .03 })
    tracks(f, cannonWheels.map(({ at, r }) => [at[0], at[1], r] as const), .32, .8); cannonWheels.forEach(({ r }, k) => f.both(s => { f.on(WHEEL + k * 2 + s); roller(f, r, .3, k > 2 ? dark : grey) }))
    f.on(HULL).both(() => {
      f.block(white, [0, .7, .82], [1.94, .06, .42], { edge: .2 }).block(team(), [.32, .735, .82], [.86, .014, .27], { edge: 0 }).block(dyed(white), [.02, .6, 1.02], [1.7, .2, .04], { edge: 0 }); headlight(f, [1, .74, .5], .06, lamp)
      // Shells stand ready in a rack on either side.
      f.middle(() => { for (let k = 0; k < 4; k++) shell(f, [-.86 + k * .13, .73, .88]) }).fine(() => { for (const y of [.8, .93]) f.block(steel, [-.665, y, .95], [.56, .025, .02], { edge: 0 }); for (const x of [-.945, -.385]) f.block(steel, [x, .84, .95], [.025, .24, .02], { edge: 0 }) })
    })
    // The driver sits on the right, the engine breathes on the left.
    f.block(white, [.62, .98, .42], [.54, .32, .42], { taper: [.72, .86], lean: [-.05, 0], edge: .1 }).block(glass, [.855, 1, .42], [.03, .13, .3], { lean: [-.05, 0], edge: .3 }).block(glass, [.62, 1, .62], [.24, .12, .02], { edge: .3 }).block(team(), [.58, 1.145, .42], [.34, .03, .3], { edge: .3 }); grille(f, [.6, .845, -.32], .46, .46, grey, 5); exhaust(f, [.28, .92, -.5], .06, .26, hot, .7); chest(f, [.28, .73, -.86], [.44, .16, .26], can)
    f.on(TURRET).rod(dyed(grey), [0, -.09, 0], .5, .47, .1, { round: 16, open: 'foot' }).both(() => {
      // Two walls carry the gun between them.
      f.plate(white, [0, 0, .31], [[-.42, 0], [.36, 0], [.34, .2], [.29, .45], [.12, .5], [-.1, .4], [-.4, .16]], .1, { edge: .2 }).rod(gold, [.2, .34, .36], .11, .09, .05, { round: 12, turn: SIDEWAYS, open: 'foot' }).block(team(), [-.12, .15, .366], [.42, .11, .02], { edge: .3 })
      f.middle(() => ram(f, [-.34, .04, .2], [.02, .24, .16], .035)).fine(() => { f.block(steel, [-.62, .22, .44], [.02, .42, .02], { edge: 0 }); f.block(steel, [-.44, .42, .44], [.36, .02, .02], { edge: 0 }) })
    }).block(dark, [-.52, .01, 0], [.34, .04, .92], { edge: .2 }).fine(() => f.block(steel, [-.68, .42, 0], [.02, .02, .9], { edge: 0 }).bent(steel, [[-.3, .02, -.46], [-.32, .56, -.46], [-.2, .72, -.3], [-.12, .72, -.12]], .022, { round: 5 }))
    f.on(BARREL).block(white, [-.04, -.03, 0], [.86, .26, .34], { taper: [.92, .84], edge: .14 }).block(dark, [-.6, 0, 0], [.26, .3, .34], { edge: .16 }).block(steel, [-.76, 0, 0], [.07, .2, .22], { edge: .25 })
      .rod(white, [.36, 0, 0], .15, .14, .46, { round: 12, turn: AHEAD, open: 'foot' }).rod(steel, [.82, 0, 0], .115, .1, .94, { round: 12, turn: AHEAD, open: true }).rod(dark, [1.74, 0, 0], .085, .08, .64, { round: 10, turn: AHEAD, open: true }).pipe(dark, [2.34, 0, 0], .11, .14, .15, 10).pipe(dark, [2.55, 0, 0], .11, .14, .16, 10)
      .middle(() => { f.both(() => f.rod(steel, [-.36, .19, .1], .05, .05, 1.06, { round: 8, turn: AHEAD, open: true }).pipe(dark, [.68, .19, .1], .06, .06, .06, 8)); f.block(dark, [.2, .19, 0], [.08, .1, .3], { edge: .2 }).pipe(dark, [.8, 0, 0], .16, .16, .06, 12).pipe(dark, [1.7, 0, 0], .112, .112, .06, 10).rod(hot, [2.49, 0, 0], .075, .075, .06, { round: 8, turn: AHEAD, open: true }) }).fine(() => { disc(f, soot, [2.712, 0, 0], .1, AHEAD); f.block(steel, [-.62, .02, .22], [.05, .05, .12], { edge: .2 }).rod(steel, [-.62, .02, .27], .02, .02, .16, { round: 6 }) })
      .only({ gear: 2 }, () => f.pipe(gold, [1.58, 0, 0], .116, .116, .08, 14)).only({ rank: 3 }, () => f.both(() => f.block(lamp, [1.24, 0, .108], [.7, .03, .02])))
    f.both(s => { f.on(SPADE[s]).block(steel, [0, .34, 0], [.13, .7, .1], { edge: .25 }).block(dark, [0, .2, 0], [.18, .34, .15], { edge: .2 }).block(dark, [0, .7, .02], [.36, .08, .32], { edge: .3 }).middle(() => f.block(stripe, [0, .5, .052], [.135, .1, .01], { edge: 0 })).fine(() => { for (const x of [-.12, .12]) f.block(steel, [x, .76, .02], [.05, .07, .26], { taper: [.3, 1], edge: 0 }) }) })
  },
}
const titanB: Biped = { carry: 'guns', hip: 1.05, thigh: .5, shin: .52, ankle: .12, wide: .25, waist: .16, shoulder: [0, .46, .46], neck: [.2, .42, 0], arm: .2, fore: .28, knee: -1, feet: [.3, .1], stride: 1.7, lift: .2, bob: .03, lean: .04, size: 3.05, flat: .4 }
const titan: Model = {
  rig: biped(titanB), leaving: 'pieces', muzzle: [[PROP, [.66, 0, 0]], [PACK, [.2, .3, 0]], [OFF, [.66, 0, 0]]],
  build(f) {
    // Hips full of joints and hoses, legs with a ram in front and two behind.
    f.on(HIPS).block(dark, [0, 0, 0], [.28, .19, .42], { edge: .2 }).rod(steel, [0, .06, 0], .17, .15, .1, { round: 12, open: 'foot' }).block(dyed(plate), [.16, -.02, 0], [.07, .2, .2], { taper: [1, 1.25], edge: .2 }).middle(() => f.both(() => f.bent(black, [[-.12, .08, .1], [-.2, .0, .17], [-.12, -.1, .24]], .026, { round: 6, open: true }))).fine(() => { for (const z of [-1, 1]) f.block(soot, [.2, -.03 , z * .03], [.012, .1, .014], { edge: 0 }) })
    f.both(s => {
      f.on(LEG[s]).ball(dark, [0, 0, 0], [.13, .13, .11], { round: 10 }).rod(dyed(shade), [0, 0, .06], .1, .085, .06, { round: 10, turn: SIDEWAYS, open: 'foot' }).block(plate, [-.02, -.24, .015], [.23, .44, .2], { taper: [1.16, 1.1], edge: .16 }).middle(() => { ram(f, [.13, -.07, .04], [.12, -.46, .02], .032); f.block(soot, [-.02, -.25, .122], [.13, .24, .012], { edge: 0 }) }).fine(() => { for (let k = 0; k < 4; k++) f.block(grey, [-.02, -.16 - k * .06, .126], [.12, .024, .014], { edge: 0 }) })
      f.on(SHIN[s]).ball(dark, [0, 0, 0], [.1, .1, .1], { round: 9 }).block(dyed(plate), [.09, .01, 0], [.09, .17, .17], { taper: [.6, .75], edge: .22 }).block(shade, [0, -.26, 0], [.17, .48, .17], { taper: [1.2, 1.1], edge: .16 }).block(plate, [.075, -.27, 0], [.06, .34, .14], { taper: [1, 1.2], edge: .24 }).block(team(), [-.1, -.17, 0], [.05, .24, .14], { edge: .22 }).middle(() => { for (const z of [-.055, .055]) f.rod(steel, [-.1, -.47, z], .022, .022, .2, { round: 6, open: true }) })
      f.on(FOOT[s]).block(plate, [0, -.05, 0], [.32, .13, .28], { taper: [.6, .7], edge: .16 }).rod(steel, [0, -.02, 0], .085, .07, .09, { round: 9, open: true }); for (const z of [-1, 1]) f.block(dark, [.2, -.08, z * .09], [.2, .08, .11], { taper: [.4, .8], edge: .2 }).block(dark, [-.19, -.08, z * .07], [.14, .08, .1], { taper: [.5, .8], edge: .2 }).fine(() => f.block(steel, [.28, -.1, z * .09], [.06, .035, .09], { edge: 0 }))
    })
    // A cockpit in a heavy chest, an engine that breathes behind it, a pod of missiles on every shoulder.
    f.on(CHEST).block(plate, [.02, .24, 0], [.58, .42, .64], { taper: [.78, .8], lean: [-.03, 0], edge: .14 }).block(shade, [-.25, .25, 0], [.26, .4, .48], { edge: .14 }).block(dark, [.25, .06, 0], [.22, .15, .38], { edge: .18 }).block(black, [.265, .3, 0], [.16, .18, .38], { taper: [.62, .86], lean: [-.045, 0], edge: .16 }).block(visor, [.292, .305, 0], [.12, .12, .31], { taper: [.6, .86], lean: [-.04, 0], edge: .2 }).block(team(), [0, .46, 0], [.36, .036, .42], { edge: .3 })
      .fine(() => { for (const z of [-.055, .055]) f.block(black, [.3, .305, z], [.115, .126, .014], { taper: [.66, 1], lean: [-.036, 0], edge: 0 }); for (let k = 0; k < 5; k++) f.block(grey, [-.383, .12 + k * .055, 0], [.02, .022, .34], { edge: 0 }) })
      .middle(() => { f.both(() => { f.block(hot, [.3, .13, .22], [.05, .045, .08], { edge: 0 }).block(dyed(plate), [.13, .12, .31], [.3, .17, .05], { taper: [1, 1], edge: .22 }); f.rod(dark, [-.33, .36, .15], .05, .066, .24, { round: 8, open: 'foot' }); disc(f, soot, [-.33, .602, .15], .06, [0, 0, 0], 8); disc(f, hot, [-.33, .606, .15], .034, [0, 0, 0], 7); f.rod(steel, [.34, .04, .1], .024, .02, .13, { round: 7, turn: AHEAD }) }); f.block(soot, [-.378, .23, 0], [.014, .28, .36], { edge: 0 }) })
      .fine(() => f.both(() => { for (let k = 0; k < 3; k++) f.block(steel, [-.12 + .0 * k, .1 + k * .1, .315 - k * .013], [.1, .014, .02], { edge: 0 }) }))
    f.on(HEAD).rod(dark, [0, .0, 0], .07, .06, .06, { round: 9, open: true }).block(plate, [0, .1, 0], [.18, .13, .2], { taper: [.7, .7], edge: .2 }).block(black, [.075, .1, 0], [.05, .06, .16], { edge: .24 }).block(red, [.1, .1, 0], [.012, .03, .12], { edge: 0 }).block(team(), [-.02, .17, 0], [.09, .02, .1], { edge: 0 }).middle(() => f.rod(steel, [-.06, .15, .07], .006, .003, .26, { round: 4 }))
    f.on(PACK).both(() => {
      f.block(plate, [.12, .22, .42], [.34, .24, .29], { edge: .14 }).block(team(), [.09, .345, .42], [.24, .02, .2], { edge: 0 }).block(dyed(shade), [.1, .22, .57], [.24, .15, .02], { edge: .3 }).block(black, [.294, .22, .42], [.012, .2, .25], { edge: 0 }).block(dark, [-.06, .2, .42], [.05, .19, .22], { edge: .2 })
      for (let y = 0; y < 2; y++) for (let z = 0; z < 3; z++) f.middle(() => { const spot: Vec = [.302, .17 + y * .1, .336 + z * .084]; f.fine(() => f.rod(steel, spot, .038, .036, .016, { round: 7, turn: AHEAD, open: true })); f.rod(red, spot, .028, .006, .03, { round: 6, turn: AHEAD, open: true }) })
    })
    f.both(s => {
      f.on(ARM[s]).ball(steel, [0, 0, 0], [.13, .13, .095], { round: 11 }).block(dark, [0, -.1, 0], [.12, .22, .12], { edge: .2 }); f.on(HAND[s]).ball(steel, [0, 0, 0], [.075, .075, .075], { round: 8 }).block(dark, [0, -.1, 0], [.12, .22, .12], { edge: .2 })
      // A gun with six barrels; its belt comes out of a box below.
      f.on(s ? OFF : PROP).block(plate, [-.05, 0, 0], [.4, .21, .21], { taper: [.94, .9], edge: .16 }).block(dark, [-.05, -.155, .01], [.2, .13, .15], { edge: .16 }).block(team(), [-.04, .115, 0], [.26, .026, .15], { edge: .3 }).block(dark, [-.27, 0, 0], [.06, .15, .15], { edge: .2 }).rod(dark, [.14, 0, 0], .1, .092, .08, { round: 11, turn: AHEAD, open: 'foot' }).fine(() => { f.bent(stripe, [[-.05, -.1, .085], [.04, -.08, .115], [.1, -.02, .108]], .034, { round: 4, flat: .5 }); for (let k = 0; k < 3; k++) f.block(soot, [-.14 + k * .06, 0, .107], [.03, .1, .012], { edge: 0 }) })
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.rod(steel, [.2, Math.sin(a) * .055, Math.cos(a) * .055], .021, .02, .42, { round: 6, turn: AHEAD, open: 'foot' }) } f.pipe(dark, [.5, 0, 0], .086, .086, .045, 11).middle(() => f.pipe(dark, [.32, 0, 0], .082, .082, .03, 11)).only({ gear: 2 }, () => f.pipe(gold, [.41, 0, 0], .088, .088, .04, 11))
    })
    f.only({ rank: 2 }, () => f.both(s => { f.on(FOOT[s]).block(hot, [0, .015, .13], [.2, .03, .03], { edge: 0 }) }))
  },
}
const swift: Model = {
  rig: flyer({ wing: { at: [-.05, .1, .34], mid: [-.05, .02, .42], beat: .02, often: 3, held: .04, fan: 3 }, tail: [-.72, .14, 0], head: [.62, .02, 0], pod: [.1, -.12, .5], spin: [0, 0, 0], axis: 'ahead' }), leaving: 'pieces', muzzle: [[POD[0], [.5, -.03, 0]], [POD[1], [.4, -.1, 0]]],
  build(f) {
    // A short, stout machine: engine intakes beside the cabin, skids to land on.
    f.on(HULK).ball(plate, [0, .04, 0], [.78, .24, .32], { round: 14 }).block(shade, [-.3, .04, 0], [.7, .3, .5], { taper: [.7, .7], edge: .2 }).block(team(), [-.14, .272, 0], [.62, .045, .22], { edge: .28 }).both(() => {
      f.block(dark, [-.2, .06, .3], [.48, .2, .14], { edge: .2 }).block(dyed(plate), [-.21, .175, .3], [.4, .04, .13], { edge: .28 }).middle(() => { f.block(soot, [.045, .06, .3], [.014, .15, .1], { edge: 0 }); f.at([-.45, .06, .3], [Math.PI, 0, 0], () => { f.rod(dark, [0, 0, 0], .075, .062, .1, { round: 9, turn: AHEAD, open: true }); disc(f, hot, [.07, 0, 0], .056, AHEAD, 8) }) })
        .fine(() => { f.block(grey, [.056, .06, .3], [.01, .15, .014], { edge: 0 }); f.bent(steel, [[.34, -.32, .26], [-.28, -.33, .26], [-.4, -.29, .26]], .016, { round: 5 }); for (const x of [.16, -.2]) f.bent(steel, [[x, -.14, .16], [x + .02, -.32, .26]], .013, { round: 5, open: true }) })
    }).fine(() => { f.block(red, [-.44, .3, 0], [.03, .035, .03], { edge: 0 }).block(grey, [.18, .29, 0], [.12, .02, .1], { edge: 0 }); f.rod(steel, [-.02, .26, .06], .006, .003, .2, { round: 4, turn: [0, .4, 0] }) })
    f.on(NOSE).ball(visor, [-.12, .08, 0], [.3, .16, .2], { round: 12 }).block(dark, [.02, -.08, 0], [.3, .1, .2], { taper: [.6, .7], edge: .22 }).middle(() => { for (const x of [-.2, -.02]) f.at([x, .08, 0], [0, Math.PI / 2, 0], () => f.hoop(plate, [0, 0, 0], x < -.1 ? .17 : .165, .013, { round: 14, from: -.25, to: .25 })) }).block(plate, [-.12, .235, 0], [.34, .014, .03], { edge: 0 }).pipe(steel, [.1, -.08, 0], .03, .025, .3, 7).fine(() => f.ball(black, [.13, -.02, 0], [.05, .045, .05], { round: 7 }))
    // Two fans in the wings that carry it.
    f.both(s => {
      f.on(PINION[s]).block(shade, [-.03, 0, .02], [.3, .09, .16], { edge: .25 }).hoop(dyed(plate), [-.05, 0, .42], .4, .07, { round: 18, tall: 1.5 }).hoop(team(), [-.05, .078, .42], .4, .036, { round: 18 }).middle(() => { for (const x of [-1, 1]) f.block(dark, [-.05 + x * .2, -.05, .42], [.38, .024, .03], { edge: 0 }) }).fine(() => { f.block(lamp, [-.05, .02, .888], [.07, .03, .02], { edge: 0 }) })
      f.on(PINION_TIP[s]).turned(dark, [0, -.06, 0], [[.07, 0], [.08, .08], [.03, .14]], { round: 8 }); for (let k = 0; k < 3; k++) f.at([0, .02, 0], [k * Math.PI / 3, 0, 0], () => f.block(paint(0x9fb2c8, METAL, .6), [0, 0, 0], [.72, .012, .075], { edge: 0 }))
    })
    f.on(STERN).block(plate, [-.2, .02, 0], [.5, .1, .12], { taper: [.7, .6], edge: .2 }).plate(team(), [-.36, .02, 0], [[-.12, 0], [.16, 0], [-.02, .34], [-.16, .34]], .045, { edge: .3 }).both(() => f.plate(dyed(plate), [-.34, .04, .02], [[-.1, 0], [.14, 0], [-.04, .28], [-.16, .28]], .035, { turn: [0, 0, 1.4], edge: .34 })).fine(() => f.block(red, [-.52, .34, 0], [.03, .03, .055], { edge: 0 }))
    f.both(s => { f.on(POD[s]).block(dark, [0, 0, 0], [.34, .13, .13], { edge: .18 }).pipe(steel, [.14, -.03, 0], .04, .036, .34, 8).fine(() => { f.pipe(dark, [.4, -.03, 0], .05, .05, .06, 8); f.block(stripe, [-.03, -.074, 0], [.1, .02, .1], { edge: 0 }) }).middle(() => f.block(shade, [-.02, .1, -.06], [.12, .12, .05], { edge: 0 })).only({ rank: 1 }, () => f.block(plate, [.02, -.12, 0], [.34, .1, .15], { edge: .2 }).pipe(red, [.19, -.12, 0], .035, .01, .07, 7).fine(() => f.block(dyed(shade), [.02, -.12, .078], [.2, .06, .01], { edge: 0 }))) })
  },
}
export const HUMAN: Record<string, Model> = { trooper, aegis, sniper, hammer, rocketeer, medic, lynx, cannon, titan, swift }
