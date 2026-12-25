// People from Earth: white ceramic plates over dark suits, blue strips of light, honest machines that smoke and recoil.
import type { Model } from './figure'
import { black, dark, steel, suit, team } from './figure'
import { Forge, GEM, LAMP, METAL, paint, TREAD, type Point2 } from './forge'
import { ARM, BARREL, biped, type Biped, CHEST, DISH, flyer, FOOT, HAND, HEAD, HIPS, HULK, HULL, LEG, NOSE, OFF, PACK, PINION, POD, PROP, SHIN, SPADE, SPIN, STERN, tank, TURRET, WHEEL } from './moves'

const plate = paint(0xe4e9ef, 0, .5), shade = paint(0xaab4c2, 0, .42), under = paint(0x2b3444, 0, .2), lamp = paint(0x6fd0ff, LAMP), hot = paint(0xffb347, LAMP), red = paint(0xff5a3c, LAMP), visor = paint(0x7fd6ff, GEM, .95), gold = paint(0xf2b544, METAL, .7), tread = paint(0x2c313a, TREAD, .2), chrome = paint(0xc9d2dd, METAL, .8)
const armour = { plate, under, trim: dark, lamp }

const helmet = (f: Forge, w = 1, crest = true) => {
  f.on(HEAD).block(under, [0, .03, 0], [.13 * w, .1, .14 * w], { edge: .3 }).ball(plate, [-.012, .15, 0], [.142 * w, .15, .128 * w], { round: 14, from: .2 })
    .block(visor, [.088 * w, .135, 0], [.1 * w, .072, .19 * w], { taper: [.8, .92], edge: .3 }).block(shade, [.07 * w, .065, 0], [.13 * w, .06, .15 * w], { taper: [1, 1.15], edge: .3 })
    .middle(() => f.both(() => f.rod(dark, [-.01, .125, .112 * w], .042, .036, .035, { turn: [0, 0, Math.PI / 2], round: 8 })))
  if (crest) f.block(team(), [-.03, .275, 0], [.2 * w, .045, .045], { taper: [.6, .7], edge: .3 })
}
const pack = (f: Forge, w = 1) => { f.on(PACK).block(shade, [-.07, .01, 0], [.15 * w, .36, .3 * w], { taper: [.8, .85], edge: .2 }).middle(() => { f.both(() => f.rod(dark, [-.1, -.17, .09 * w], .05, .05, .34, { round: 8 })); f.block(lamp, [-.15 * w, .05, 0], [.02, .1, .05]) }) }
/** Rifle along the barrel: a body, a stock, a magazine, a muzzle. */
const rifle = (f: Forge) => {
  f.on(PROP).block(dark, [.12, .055, 0], [.44, .1, .06], { taper: [.9, .8], edge: .2 }).block(plate, [.18, .085, 0], [.3, .062, .068], { taper: [.86, .7], edge: .25 }).block(dark, [-.17, .035, 0], [.2, .1, .045], { taper: [1.15, 1], edge: .25 }).block(black, [0, -.03, 0], [.05, .13, .045], { turn: [0, .25, 0], edge: .25 })
    .pipe(steel, [.34, .062, 0], .023, .021, .28, 8).pipe(dark, [.55, .062, 0], .033, .031, .1, 8).block(black, [.16, -.03, 0], [.08, .14, .042], { turn: [0, -.2, 0], edge: .25 })
    .middle(() => f.block(lamp, [.14, .075, .036], [.18, .018, .008]).block(lamp, [.14, .075, -.036], [.18, .018, .008]).block(steel, [.08, .15, 0], [.12, .04, .035], { edge: .3 }))
    .only({ rank: 1 }, () => f.pipe(dark, [.26, -.005, 0], .032, .032, .24, 8)).only({ rank: 3 }, () => f.pipe(hot, [.49, -.005, 0], .024, .024, .02, 8))
}

const trooperB: Biped = { carry: 'rifle' }
const trooper: Model = {
  rig: biped(trooperB), leaving: 'beam', muzzle: [[PROP, [.68, .06, 0]]],
  build(f) {
    suit(f, trooperB, armour, { pad: .95 }); helmet(f); pack(f); rifle(f)
    f.only({ gear: 1 }, () => { f.on(HIPS); f.both(() => f.block(dark, [.02, .03, .19], [.12, .12, .07], { edge: .25 })) }).only({ gear: 2 }, () => { f.on(PACK).rod(dark, [-.1, .16, .13], .012, .008, .5, { round: 5 }).ball(red, [-.1, .68, .13], [.022, .022, .022], { round: 6 }) })
  },
}
const aegisB: Biped = { carry: 'shield', feet: [.2, .14], wide: .15, shoulder: [-.01, .42, .28], stride: 2.2, flat: .3, size: 1.02 }
const aegis: Model = {
  rig: biped(aegisB), leaving: 'beam', shield: [OFF, [.05, .02, 0], .52, 1.34], edge: [[PROP, [.1, 0, 0], [.72, 0, 0]]],
  build(f) {
    suit(f, aegisB, armour, { w: 1.2, boot: 1.15, pad: 1.25, chest: 1.05 }); helmet(f, 1.08); pack(f, 1.1)
    // A tall shield of armoured glass in a frame, with a field that glows along its edge.
    const rim: Point2[] = [[-.42, -.76], [.42, -.76], [.52, -.5], [.52, .42], [.34, .7], [-.34, .7], [-.52, .42], [-.52, -.5]]
    f.on(OFF).at([.06, 0, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(plate, [0, 0, 0], rim, .07, { edge: .4 }).plate(team(0xffffff, .6), [0, .02, -.045], rim.map(([x, y]): Point2 => [x * .72, y * .74]), .035, { edge: .4 }).middle(() => { f.plate(dark, [0, .3, -.07], [[-.3, -.06], [.3, -.06], [.26, .08], [-.26, .08]], .02).plate(visor, [0, .31, -.078], [[-.24, -.03], [.24, -.03], [.21, .05], [-.21, .05]], .02) })
      f.middle(() => { f.block(lamp, [0, -.5, -.062], [.5, .025, .02]); f.both(() => f.block(steel, [.0, -.2, .05], [.12, .3, .04], { edge: .3 })) })
      f.only({ gear: 2 }, () => { f.plate(gold, [0, -.02, -.07], [[-.07, 0], [0, -.13], [.07, 0], [0, .13]], .03) }).only({ rank: 3 }, () => f.both(() => { f.plate(lamp, [0, 0, -.03], [[.5, -.44], [.555, -.4], [.555, .38], [.5, .42]], .06) }))
    })
    // A short shock baton in the other hand.
    f.on(PROP).pipe(black, [-.08, 0, 0], .028, .028, .2, 8).pipe(steel, [.1, 0, 0], .024, .022, .5, 8).middle(() => { for (let k = 0; k < 3; k++) f.pipe(lamp, [.26 + k * .13, 0, 0], .034, .034, .05, 8) })
  },
}
const sniperB: Biped = { carry: 'long', feet: [.15, .12], hip: 1, thigh: .49, shin: .47, stride: 2.2 }
const sniper: Model = {
  rig: biped(sniperB), leaving: 'beam', muzzle: [[PROP, [1.32, .07, 0]]],
  build(f) {
    suit(f, sniperB, { ...armour, plate: shade }, { w: .92, pad: .8, chest: .95 }); helmet(f, .94, false)
    // Hood and a cloak over one shoulder, and a glass eye.
    f.on(HEAD).ball(team(0xd8d8d8, .15), [-.03, .15, 0], [.168, .18, .155], { round: 12, from: .3 }).rod(red, [.13, .15, .05], .026, .034, .05, { turn: [0, -Math.PI / 2, 0], round: 8 })
    f.on(CHEST).block(team(0xd0d0d0, .15), [-.05, .4, 0], [.3, .14, .5], { taper: [.6, .7], edge: .3 }); f.on(PACK).block(team(0xc0c0c0, .15), [-.05, -.12, .02], [.04, .66, .42], { taper: [1, .8], edge: .3, turn: [0, .1, 0] })
    f.on(PROP).block(dark, [.12, .06, 0], [.5, .11, .062], { taper: [.9, .8], edge: .2 }).block(plate, [.2, .09, 0], [.36, .06, .07], { edge: .25 }).block(dark, [-.22, .035, 0], [.24, .12, .05], { taper: [1.1, 1], edge: .25 }).block(black, [0, -.03, 0], [.05, .13, .045], { turn: [0, .25, 0] })
    f.both(() => f.block(steel, [.8, .07, .032], [.86, .05, .016], { edge: .2, taper: [.96, 1] })).pipe(chrome, [.36, .07, 0], .016, .014, .9, 6).block(dark, [1.24, .07, 0], [.12, .09, .1], { edge: .3 })
    f.middle(() => { for (let k = 0; k < 4; k++) f.block(lamp, [.52 + k * .19, .07, 0], [.05, .058, .068], { edge: .2 }) }).pipe(black, [.02, .17, 0], .034, .034, .22, 10).pipe(red, [.235, .17, 0], .026, .026, .012, 10)
    f.both(() => f.rod(steel, [.62, .05, .03], .012, .012, .3, { turn: [0, 0, 2.5], round: 5 })).only({ gear: 2 }, () => f.block(gold, [.2, .13, 0], [.2, .02, .05]))
  },
}
const hammerB: Biped = { carry: 'hammer', feet: [.22, .16], wide: .16, shoulder: [-.02, .44, .31], arm: .33, fore: .4, grip: [-.42, 0, 0], size: 1.07, stride: 2.5, flat: .32, lean: .26 }
const hammer: Model = {
  rig: biped(hammerB), leaving: 'beam', edge: [[PROP, [.5, 0, 0], [.95, .16, 0]]],
  build(f) {
    suit(f, hammerB, armour, { w: 1.32, boot: 1.2, pad: 1.45, chest: 1.05, fist: 1.25 }); helmet(f, 1.05, false)
    f.on(HEAD).block(dark, [.09, .1, 0], [.12, .1, .14], { edge: .3 }).both(() => f.plate(team(), [-.06, .2, .1], [[-.1, 0], [.1, 0], [-.08, .16]], .03))
    f.on(PACK).block(dark, [-.12, .04, 0], [.24, .42, .44], { taper: [.75, .8], edge: .2 }).both(() => f.rod(steel, [-.16, .12, .15], .075, .1, .24, { turn: [0, .5, 0], round: 10 }).rod(hot, [-.27, .33, .15], .065, .02, .02, { turn: [0, .5, 0], round: 10 }))
    // The hammer: a long haft, a block of steel, and a jet behind it.
    f.on(PROP).pipe(black, [-.6, 0, 0], .03, .03, 1.24, 8).block(steel, [.74, .0, 0], [.27, .5, .27], { edge: .16 }).block(plate, [.74, .1, 0], [.3, .2, .3], { edge: .2 }).block(team(), [.74, -.05, 0], [.285, .07, .285], { edge: .3 }).block(dark, [.74, .29, 0], [.22, .09, .22], { taper: [.8, .8], edge: .2 })
      .rod(dark, [.74, -.38, 0], .09, .13, .14, { round: 10 }).rod(hot, [.74, -.4, 0], .07, .06, .03, { round: 10 }).middle(() => f.block(hot, [.74, .1, 0], [.12, .06, .31]))
      .only({ gear: 1 }, () => f.both(() => f.block(steel, [.74, .27, .1], [.07, .16, .07], { taper: [.2, .2] }))).only({ rank: 3 }, () => f.both(() => f.rod(hot, [.64, -.36, .1], .04, .055, .1, { round: 8 })))
  },
}
const rocketeerB: Biped = { carry: 'launcher', feet: [.18, .14], grip: [.3, -.1, -.02], stride: 2.1 }
const rocketeer: Model = {
  rig: biped(rocketeerB), leaving: 'beam', muzzle: [[PROP, [.62, .1, 0]]],
  build(f) {
    suit(f, rocketeerB, armour, { w: 1.05, pad: 1.05 }); helmet(f, 1, true)
    f.on(PACK).block(dark, [-.12, .0, 0], [.2, .44, .34], { edge: .2 }); for (let k = 0; k < 3; k++) f.at([-.12, .22, (k - 1) * .11], () => f.rod(plate, [0, 0, 0], .042, .042, .1, { round: 8 }).rod(red, [0, .1, 0], .042, .006, .08, { round: 8 }))
    // Four tubes over the shoulder.
    f.on(PROP).block(dark, [0, .03, 0], [.12, .12, .06], { edge: .3 }).block(plate, [.06, .13, 0], [.86, .2, .22], { edge: .16 }).block(team(), [-.08, .235, 0], [.4, .03, .16], { edge: .3 }).block(dark, [-.4, .13, 0], [.12, .24, .26], { edge: .2 }).block(dark, [.47, .13, 0], [.1, .24, .26], { edge: .2 })
      .middle(() => { for (const y of [.08, .18]) for (const z of [-.055, .055]) f.pipe(black, [.5, y, z], .04, .04, .035, 8).rod(red, [.5, y, z], .026, .004, .05, { turn: [0, -Math.PI / 2, 0], round: 6 }) }).block(visor, [.2, .2, -.14], [.12, .08, .05], { edge: .3 })
      .only({ gear: 2 }, () => f.both(() => f.plate(gold, [-.36, .13, .12], [[-.12, -.1], [.08, -.1], [-.12, .16]], .025))).only({ rank: 2 }, () => f.rod(dark, [.0, .25, .05], .012, .008, .3, { round: 5 }).ball(red, [0, .56, .05], [.02, .02, .02], { round: 6 }))
  },
}
const medicB: Biped = { carry: 'needle', feet: [.2, .1], hip: 1.08, thigh: .54, shin: .5, wide: .16, shoulder: [0, .5, .33], neck: [.05, .6, 0], arm: .36, fore: .42, size: 1.04, stride: 2.2, flat: .34, bob: .05 }
const medic: Model = {
  rig: biped(medicB), leaving: 'beam', muzzle: [[HAND[0], [0, -.5, 0]], [PACK, [-.02, .42, 0]]],
  build(f) {
    // A round, friendly machine: a white egg with a lamp for a face.
    const { thigh, shin, fore } = { thigh: .54, shin: .5, fore: .42 }
    f.on(HIPS).ball(dark, [0, .02, 0], [.16, .12, .2]).both(s => { f.on(LEG[s]).bent(dark, [[0, 0, 0], [.02, -thigh * .5, 0], [0, -thigh, 0]], .055).block(plate, [.03, -thigh * .5, 0], [.12, .3, .14], { edge: .3 }); f.on(SHIN[s]).block(plate, [.0, -shin * .5, 0], [.17, .4, .18], { taper: [.75, .75], edge: .28 }).ball(dark, [0, 0, 0], [.07, .07, .07], { round: 8 }); f.on(FOOT[s]).block(plate, [.06, -.04, 0], [.34, .1, .2], { taper: [.6, .75], edge: .3 }) })
    f.on(CHEST).ball(plate, [.0, .28, 0], [.27, .33, .32], { round: 16 }).block(team(), [.02, .02, 0], [.42, .06, .5], { edge: .4 }).at([.235, .3, 0], [0, .1, 0], () => f.block(paint(0x48e08c, LAMP), [0, 0, 0], [.05, .2, .065], { edge: .2 }).block(paint(0x48e08c, LAMP), [0, 0, 0], [.05, .065, .2], { edge: .2 }))
    f.on(HEAD).ball(plate, [0, .08, 0], [.15, .13, .17], { round: 12 }).block(black, [.1, .08, 0], [.1, .09, .22], { edge: .4 }).both(() => f.ball(lamp, [.15, .085, .055], [.02, .03, .024], { round: 8 })).rod(steel, [-.02, .2, 0], .01, .008, .14, { round: 5 }).ball(paint(0x48e08c, LAMP), [-.02, .36, 0], [.03, .03, .03], { round: 8 })
    f.both(s => { f.on(ARM[s]).ball(plate, [0, 0, 0], [.13, .13, .12], { round: 10 }).bent(dark, [[0, 0, 0], [0, -.36, 0]], .045); f.on(HAND[s]).block(plate, [0, -fore * .45, 0], [.13, .3, .13], { taper: [.8, .8], edge: .3 }).rod(steel, [0, -fore - .1, 0], .02, .045, .16, { round: 8 }).ball(paint(0x48e08c, LAMP), [0, -fore - .1, 0], [.04, .05, .04], { round: 8 }) })
    f.on(PACK).block(shade, [-.18, 0, 0], [.2, .36, .36], { edge: .25 }).rod(steel, [-.2, .18, 0], .02, .02, .26, { round: 6 }).ball(paint(0x48e08c, LAMP), [-.2, .47, 0], [.055, .055, .055], { round: 10 }).only({ gear: 1 }, () => f.both(() => f.rod(paint(0x48e08c, GEM, .9), [-.24, -.12, .13], .05, .05, .26, { round: 8 })))
  },
}
const wheel = (f: Forge, r: number, wide: number, look = plate) => { f.rod(tread, [0, 0, -wide / 2], r, r, wide, { turn: [0, 0, Math.PI / 2], round: 16 }); f.middle(() => f.rod(look, [0, 0, -wide * .54], r * .55, r * .55, wide * 1.08, { turn: [0, 0, Math.PI / 2], round: 8 })) }
const band = (f: Forge, long: number, tall: number, wide: number, z: number, bottom = 0) => f.both(() => {
  const r = tall / 2, rim: Point2[] = []
  for (let k = 0; k <= 5; k++) { const a = -Math.PI / 2 + k / 5 * Math.PI; rim.push([long / 2 - r + Math.cos(a) * r, bottom + r + Math.sin(a) * r]) }
  for (let k = 0; k <= 5; k++) { const a = Math.PI / 2 + k / 5 * Math.PI; rim.push([-long / 2 + r + Math.cos(a) * r, bottom + r + Math.sin(a) * r]) }
  f.plate(paint(0x23272f, TREAD, .2), [0, 0, z], rim, wide, { edge: .12 })
})
const lynxWheels = [-.82, -.28, .28, .82].map(x => ({ at: [x, .32, .8] as const, r: .27 }))
const lynx: Model = {
  rig: tank({ turret: [-.12, 1.2, 0], barrel: [.42, .2, 0], wheels: lynxWheels, kick: .3, flat: .7, middle: 1 }), leaving: 'pieces', muzzle: [[BARREL, [1.62, 0, 0]], [TURRET, [.76, .52, .3]]],
  build(f) {
    f.on(HULL).block(plate, [0, .82, 0], [2.36, .52, 1.36], { taper: [.78, .82], lean: [-.1, 0], edge: .16 }).block(shade, [.82, .72, 0], [.72, .4, 1.3], { taper: [.3, .9], lean: [-.24, 0], edge: .14 }).block(team(), [-.08, 1.07, 0], [1.2, .05, 1.0], { edge: .3 })
    band(f, 2.34, .74, .36, .84)
    f.both(() => f.block(plate, [0, .86, .84], [2.3, .16, .44], { taper: [.94, .8], edge: .25 }).middle(() => f.block(lamp, [1.02, .8, .5], [.1, .08, .2], { edge: .3 }).block(dark, [-1.1, .86, .42], [.2, .2, .3], { edge: .3 })))
    // The plough in front that shoves people aside.
    f.block(dark, [1.36, .42, 0], [.16, .52, 1.9], { taper: [.6, 1], lean: [.12, 0], edge: .15 }).both(() => f.block(steel, [1.2, .46, .62], [.42, .12, .14])).middle(() => { for (let k = -3; k <= 3; k++) f.block(steel, [1.42, .2, k * .27], [.1, .14, .1], { taper: [.4, .5] }) })
    f.on(TURRET).block(plate, [0, .2, 0], [1.12, .42, 1.0], { taper: [.72, .74], lean: [-.06, 0], edge: .2 }).block(shade, [-.55, .2, 0], [.36, .32, .82], { edge: .2 }).block(team(), [-.1, .43, 0], [.5, .04, .5], { edge: .3 }).middle(() => f.rod(dark, [-.2, .4, -.2], .15, .13, .08, { round: 10 }).rod(steel, [-.5, .36, .3], .012, .006, .9, { round: 5 }))
      .block(dark, [.28, .52, .3], [.34, .16, .16], { edge: .3 }).pipe(black, [.4, .52, .3], .03, .028, .34, 8).rod(steel, [.24, .38, .3], .04, .04, .1, { round: 8 })
    f.on(BARREL).block(dark, [.02, 0, 0], [.34, .28, .4], { edge: .25 }).pipe(plate, [.1, 0, 0], .1, .085, .7, 12).pipe(steel, [.78, 0, 0], .065, .06, .62, 10).pipe(dark, [1.36, 0, 0], .1, .1, .24, 10).only({ gear: 2 }, () => f.pipe(gold, [.7, 0, 0], .1, .1, .08, 12))
    f.on(DISH).middle(() => f.rod(dark, [-.2, .14, -.2], .05, .05, .05).block(lamp, [-.12, .2, -.2], [.05, .05, .12]))
    lynxWheels.forEach(({ r }, k) => f.both(s => { f.on(WHEEL + k * 2 + s); wheel(f, r, .4) })); f.only({ gear: 1 }, () => { f.on(HULL).both(() => f.block(plate, [.1, .55, 1.05], [1.9, .3, .07], { edge: .3 })) })
  },
}
const cannonWheels = [-.7, 0, .7].map(x => ({ at: [x, .3, .78] as const, r: .3 }))
const cannon: Model = {
  rig: tank({ turret: [-.3, .92, 0], barrel: [.2, .34, 0], wheels: cannonWheels, spade: [-.85, .62, .72], kick: .55, raise: .62, flat: .65, middle: .9 }), leaving: 'pieces', muzzle: [[BARREL, [2.72, 0, 0]]],
  build(f) {
    f.on(HULL).block(shade, [0, .6, 0], [2.0, .34, 1.14], { taper: [.86, .9], edge: .18 }).block(plate, [.78, .82, 0], [.5, .3, .98], { taper: [.6, .9], lean: [-.1, 0], edge: .2 }).block(visor, [.99, .86, 0], [.1, .12, .7], { edge: .3 })
    band(f, 2.0, .64, .32, .78); f.both(() => f.block(plate, [0, .72, .78], [1.96, .1, .4], { edge: .3 }))
    f.on(TURRET).rod(dark, [0, -.1, 0], .46, .42, .16, { round: 16 }).both(() => f.block(plate, [0, .28, .34], [.72, .62, .14], { taper: [.6, 1], edge: .25 })).block(team(), [-.34, .24, 0], [.16, .3, .5], { edge: .3 })
    f.on(BARREL).block(plate, [-.1, 0, 0], [.92, .34, .4], { taper: [.86, .84], edge: .2 }).block(dark, [-.62, 0, 0], [.18, .28, .34], { edge: .25 }).pipe(steel, [.3, 0, 0], .13, .1, 1.5, 14).pipe(dark, [1.72, 0, 0], .085, .08, .8, 12).pipe(plate, [.42, 0, 0], .17, .16, .34, 14).pipe(dark, [2.42, 0, 0], .13, .13, .3, 10).middle(() => { f.block(hot, [2.56, 0, 0], [.04, .05, .28]); f.both(() => f.pipe(steel, [-.1, .2, .1], .04, .04, .82, 8)) }).only({ gear: 2 }, () => f.pipe(gold, [1.62, 0, 0], .14, .14, .1, 14)).only({ rank: 3 }, () => f.both(() => f.block(lamp, [1.1, 0, .11], [.9, .03, .03])))
    f.both(s => { f.on(SPADE[s]).block(steel, [0, .34, 0], [.16, .74, .12], { edge: .25 }).block(dark, [0, .72, .02], [.34, .1, .3], { edge: .3 }) }); cannonWheels.forEach(({ r }, k) => f.both(s => { f.on(WHEEL + k * 2 + s); wheel(f, r, .36) }))
  },
}
const titanB: Biped = { carry: 'guns', hip: 1.05, thigh: .5, shin: .52, ankle: .12, wide: .25, waist: .16, shoulder: [0, .46, .46], neck: [.2, .42, 0], arm: .2, fore: .28, knee: -1, feet: [.3, .1], stride: 1.7, lift: .2, bob: .03, lean: .04, size: 3.05, flat: .4 }
const titan: Model = {
  rig: biped(titanB), leaving: 'pieces', muzzle: [[PROP, [.66, 0, 0]], [PACK, [.2, .3, 0]], [OFF, [.66, 0, 0]]],
  build(f) {
    f.on(HIPS).block(dark, [0, .0, 0], [.3, .2, .44], { edge: .25 }).rod(steel, [0, .06, 0], .16, .16, .1, { round: 12 })
    f.both(s => {
      f.on(LEG[s]).ball(dark, [0, 0, 0], [.13, .13, .11], { round: 10 }).block(plate, [-.01, -.24, .015], [.24, .46, .2], { taper: [1.15, 1.1], edge: .2 }).middle(() => f.block(steel, [.1, -.26, 0], [.05, .3, .07]))
      f.on(SHIN[s]).ball(dark, [0, 0, 0], [.11, .11, .11], { round: 10 }).block(shade, [0, -.26, 0], [.17, .5, .17], { taper: [1.2, 1.1], edge: .2 }).block(team(), [-.1, -.16, 0], [.05, .24, .14], { edge: .3 }).middle(() => f.both(() => f.rod(steel, [.09, -.4, .05], .022, .022, .34, { round: 6 })))
      f.on(FOOT[s]).block(plate, [.0, -.05, 0], [.34, .13, .3], { taper: [.6, .7], edge: .2 }).both(() => { f.block(dark, [.2, -.08, .09], [.2, .08, .11], { taper: [.4, .8], edge: .25 }); f.block(dark, [-.19, -.08, .07], [.14, .08, .1], { edge: .25 }) })
    })
    // A cockpit in a heavy chest, a pod of missiles on every shoulder.
    f.on(CHEST).block(plate, [.02, .24, 0], [.6, .44, .66], { taper: [.78, .8], lean: [-.03, 0], edge: .18 }).block(shade, [-.24, .26, 0], [.28, .42, .5], { edge: .2 }).block(dark, [.24, .06, 0], [.24, .16, .4], { edge: .2 }).block(visor, [.29, .3, 0], [.12, .13, .3], { taper: [.6, .85], lean: [-.04, 0], edge: .25 }).block(team(), [.02, .475, 0], [.36, .04, .42], { edge: .3 })
      .middle(() => f.both(() => f.block(hot, [.3, .15, .2], [.04, .05, .1]).rod(dark, [-.36, .36, .14], .06, .07, .22, { round: 8 }).rod(hot, [-.36, .575, .14], .05, .05, .01, { round: 8 })))
    f.on(HEAD).block(plate, [0, .1, 0], [.18, .13, .2], { taper: [.7, .7], edge: .25 }).block(red, [.09, .1, 0], [.02, .035, .13]).rod(dark, [-.06, .15, .07], .006, .004, .24, { round: 5 })
    f.on(PACK).both(() => { f.block(plate, [.13, .22, .42], [.36, .24, .3], { edge: .2 }).block(team(), [.1, .345, .42], [.24, .02, .2]); for (let y = 0; y < 2; y++) for (let z = 0; z < 3; z++) f.middle(() => f.pipe(red, [.305, .17 + y * .1, .335 + z * .085], .03, .012, .03, 6)) })
    f.both(s => {
      f.on(ARM[s]).ball(plate, [0, 0, 0], [.15, .15, .14], { round: 12 }).block(dark, [0, -.1, 0], [.12, .22, .12]); f.on(HAND[s]).block(dark, [0, -.1, 0], [.12, .24, .12], { edge: .25 })
      f.on(s ? OFF : PROP).block(plate, [-.04, .0, 0], [.42, .22, .22], { edge: .2 }).block(dark, [-.05, -.15, 0], [.2, .12, .14]).block(team(), [-.02, .12, 0], [.26, .03, .15]).pipe(dark, [.16, 0, 0], .1, .1, .08, 12)
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.pipe(steel, [.2, Math.sin(a) * .055, Math.cos(a) * .055], .021, .02, .42, 6) } f.pipe(dark, [.5, 0, 0], .085, .085, .05, 12).only({ gear: 2 }, () => f.pipe(gold, [.4, 0, 0], .088, .088, .04, 12))
    })
    f.only({ rank: 2 }, () => f.both(s => { f.on(FOOT[s]).block(hot, [0, .015, .13], [.2, .03, .03]) }))
  },
}
const swift: Model = {
  rig: flyer({ wing: { at: [-.05, .1, .34], mid: [0, 0, .62], beat: .02, often: 3, held: .04 }, tail: [-.72, .14, 0], head: [.62, .02, 0], pod: [.1, -.12, .5], spin: [0, 0, 0], axis: 'ahead' }), leaving: 'pieces', muzzle: [[POD[0], [.5, -.03, 0]], [POD[1], [.4, -.1, 0]]],
  build(f) {
    f.on(HULK).ball(plate, [0, .04, 0], [.78, .24, .32], { round: 14 }).block(shade, [-.3, .04, 0], [.7, .3, .5], { taper: [.7, .7], edge: .25 }).block(team(), [-.12, .25, 0], [.7, .05, .22], { edge: .3 }).both(() => f.block(dark, [-.2, .06, .3], [.5, .2, .14], { edge: .3 }))
    f.on(NOSE).ball(visor, [-.12, .08, 0], [.3, .16, .2], { round: 12 }).block(dark, [.02, -.08, 0], [.3, .1, .2], { taper: [.6, .7], edge: .3 }).pipe(steel, [.1, -.08, 0], .03, .025, .3, 6)
    // Two fans in the wings that carry it.
    f.both(s => { f.on(PINION[s]).hoop(plate, [-.05, 0, .42], .4, .07, { round: 20, tall: 1.5 }).hoop(team(), [-.05, .075, .42], .4, .035, { round: 18 }).middle(() => { f.rod(dark, [-.05, -.05, .42], .08, .07, .12, { round: 8 }); for (let k = 0; k < 3; k++) f.at([-.05, .02, .42], [k * Math.PI / 3, 0, 0], () => f.block(paint(0x9fb2c8, METAL, .6), [0, 0, 0], [.72, .012, .07], { edge: 0 })) }) })
    f.on(STERN).block(plate, [-.2, .02, 0], [.5, .1, .12], { taper: [.7, .6], edge: .25 }).plate(team(), [-.36, .02, 0], [[-.12, 0], [.16, 0], [-.02, .34], [-.16, .34]], .045).both(() => f.plate(plate, [-.34, .04, .02], [[-.1, 0], [.14, 0], [-.04, .28], [-.16, .28]], .035, { turn: [0, 0, 1.4] }))
    f.both(s => { f.on(POD[s]).block(dark, [0, 0, 0], [.34, .13, .13], { edge: .25 }).pipe(steel, [.14, -.03, 0], .04, .036, .34, 8).only({ rank: 1 }, () => f.block(plate, [.02, -.12, 0], [.36, .1, .15], { edge: .3 }).pipe(red, [.2, -.12, 0], .035, .01, .07, 6)) }); f.on(SPIN)
  },
}
export const HUMAN: Record<string, Model> = { trooper, aegis, sniper, hammer, rocketeer, medic, lynx, cannon, titan, swift }
