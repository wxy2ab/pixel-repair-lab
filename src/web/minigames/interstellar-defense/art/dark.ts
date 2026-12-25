// The machines of the dark: thin black limbs, bare joints, a single violet eye, and devices nobody else would dare to switch on.
import type { Model } from './figure'
import { lengths, team } from './figure'
import { Forge, GEM, LAMP, METAL, paint, TREAD, type Paint, type Point2 } from './forge'
import { ARM, BALL, BARREL, biped, type Biped, CHEST, CORE, DISH, FIST, flyer, FOOT, HAND, HEAD, HIPS, HULK, HULL, LEG, NOSE, OFF, PACK, PINION, POD, PROP, roller, SHIN, SPIN, STERN, tank, TURRET, WHEEL } from './moves'

const steel = paint(0x4a4f5e, METAL, .6), black = paint(0x20232c, METAL, .55), hull = paint(0x343946, 0, .5), edge = paint(0x9aa3b8, METAL, .8), violet = paint(0xa65cff, LAMP), green = paint(0x54f7a8, LAMP), pink = paint(0xff5fae, LAMP), voids = paint(0x3b1a66, GEM, .98), stripe = team(0xffffff, .55), rope = paint(0x15171d, 0, .3)

/** A frame of rods and joints; plates only where they are needed. */
const frame = (f: Forge, build: Biped, { w = 1, look = hull, eye = violet, spine = true, chest = 1 }: { w?: number; look?: Paint; eye?: Paint; spine?: boolean; chest?: number } = {}) => {
  const { thigh, shin, arm, fore, ankle } = lengths(build)
  f.on(HIPS).block(black, [0, .02, 0], [.14 * w, .13, .26 * w], { edge: .25 }).rod(steel, [0, -.02, -.16 * w], .05 * w, .05 * w, .32 * w, { turn: [0, 0, Math.PI / 2], round: 8 })
  if (spine) f.on(CHEST).middle(() => { for (let k = 0; k < 3; k++) f.rod(steel, [-.03, -.06 + k * .07, 0], .055 * w, .045 * w, .05, { round: 8 }) })
  f.on(CHEST).block(look, [.01, .29, 0], [.24 * w * chest, .3, .36 * w * chest], { taper: [.75, 1.1], edge: .18 }).block(stripe, [.02, .415, 0], [.2 * w * chest, .045, .3 * w * chest], { edge: .3 }).middle(() => f.ball(eye, [.12 * w * chest, .27, 0], [.035, .055, .05], { round: 8 }).both(() => f.bent(rope, [[-.08, .38, .08 * w], [-.18 * w, .24, .12 * w], [-.06, .02, .08 * w]], .018, { round: 5 })))
  f.on(HEAD).block(black, [.02, .1, 0], [.2, .13, .15], { taper: [.7, .8], lean: [-.03, 0], edge: .22 }).ball(eye, [.115, .1, 0], [.035, .034, .045], { round: 9 }).middle(() => f.both(() => f.block(steel, [-.03, .12, .08], [.12, .05, .025], { edge: .3 })))
  f.both(s => {
    f.on(LEG[s]).ball(steel, [0, 0, 0], [.065 * w, .065 * w, .055 * w], { round: 8 }).bent(black, [[0, 0, 0], [0, -thigh, 0]], [.048 * w, .04 * w], { round: 6 }).block(look, [.02, -thigh * .42, .02], [.11 * w, thigh * .54, .125 * w], { taper: [1.2, 1.2], edge: .22 })
    f.on(SHIN[s]).ball(steel, [0, 0, 0], [.052 * w, .052 * w, .052 * w], { round: 8 }).bent(black, [[0, 0, 0], [0, -shin, 0]], [.042 * w, .034 * w], { round: 6 }).block(look, [.02, -shin * .4, 0], [.11 * w, shin * .56, .105 * w], { taper: [1.3, 1.2], edge: .22 }).middle(() => f.rod(edge, [-.035, -shin * .9, 0], .012, .012, shin * .7, { round: 5 }))
    f.on(FOOT[s]).block(black, [.06, -ankle * .55 + .01, 0], [.22 * w, ankle * .9, .1 * w], { taper: [.5, .8], lean: [-.05, 0], edge: .22 }).block(black, [-.08, -ankle * .6, 0], [.1, ankle * .6, .05], { edge: .3 })
    f.on(ARM[s]).ball(steel, [0, 0, 0], [.06 * w, .06 * w, .06 * w], { round: 8 }).block(look, [0, .03, -.03 * w], [.14 * w, .13, .1 * w], { taper: [.7, .8], edge: .22 }).bent(black, [[0, 0, 0], [0, -arm, 0]], .034 * w, { round: 6 }); f.on(HAND[s]).ball(steel, [0, 0, 0], [.045 * w, .045 * w, .045 * w], { round: 8 }).bent(black, [[0, 0, 0], [0, -fore * .9, 0]], [.034 * w, .028 * w], { round: 6 }).block(look, [0, -fore * .42, 0], [.085 * w, fore * .5, .08 * w], { taper: [1.25, 1.2], edge: .22 }).middle(() => { for (let k = -1; k <= 1; k++) f.block(steel, [0, -fore - .01, k * .024], [.028, .08, .016], { edge: .3 }) })
  })
}
const nailerB: Biped = { carry: 'rifle', hip: .96, feet: [.17, .14], shoulder: [.02, .38, .24], neck: [.08, .42, 0], stride: 2.4, lean: .2 }
const nailer: Model = {
  rig: biped(nailerB), leaving: 'pieces', muzzle: [[PROP, [.62, .06, 0]]],
  build(f) {
    frame(f, nailerB)
    // A nail gun with a drum of nails.
    f.on(PROP).block(black, [.12, .06, 0], [.42, .13, .08], { edge: .2 }).block(steel, [.3, .06, 0], [.2, .16, .1], { edge: .2 }).rod(edge, [.1, -.1, -.06], .1, .1, .12, { turn: [0, 0, Math.PI / 2], round: 12 }).both(() => f.pipe(edge, [.36, .06, .028], .018, .015, .26, 6)).block(black, [-.16, .05, 0], [.2, .09, .05], { edge: .25 }).block(black, [0, -.03, 0], [.05, .13, .045], { turn: [0, .25, 0] }).middle(() => f.block(violet, [.1, .13, 0], [.24, .02, .03]).block(violet, [.1, -.1, .065], [.03, .1, .01]))
    f.on(PACK).block(black, [-.08, .02, 0], [.13, .26, .24], { edge: .22 }).middle(() => { for (let k = 0; k < 5; k++) f.rod(edge, [-.09, .13, (k - 2) * .04], .009, 0, .2, { turn: [0, .5, 0], round: 4 }) }); f.only({ gear: 1 }, () => { f.on(ARM[0]).rod(edge, [0, .08, -.06], .03, 0, .24, { turn: [0, 0, -.6], round: 5 }) }).only({ gear: 2 }, () => { f.on(HEAD).both(() => f.rod(edge, [-.04, .15, .06], .014, 0, .24, { turn: [0, .5, .3], round: 4 })) })
  },
}
const magnetB: Biped = { carry: 'shield', hip: .96, wide: .16, shoulder: [0, .42, .3], neck: [.06, .46, 0], feet: [.21, .14], stride: 2.1, size: 1.04, flat: .32 }
const magnet: Model = {
  rig: biped(magnetB), leaving: 'pieces', shield: [OFF, [.12, .02, 0], .55, 1.2], edge: [[PROP, [.1, 0, 0], [.7, .05, 0]]],
  build(f) {
    frame(f, magnetB, { w: 1.3, chest: 1.05 })
    // Two poles and a field between them.
    f.on(OFF).bent(black, [[.02, .56, -.06], [.0, .5, -.34], [-.04, .0, -.5], [.0, -.5, -.34], [.02, -.56, -.06]], [.08, .1, .11, .1, .08], { round: 8 }).bent(black, [[.02, .56, .06], [.0, .5, .34], [-.04, .0, .5], [.0, -.5, .34], [.02, -.56, .06]], [.08, .1, .11, .1, .08], { round: 8 }).both(() => f.block(stripe, [.03, .3, .44], [.12, .22, .15], { edge: .3 }).block(edge, [.03, -.3, .44], [.12, .2, .15], { edge: .3 })).at([.06, 0, 0], [Math.PI / 2, 0, 0], () => { f.plate(voids, [0, 0, 0], [[-.4, -.4], [-.2, -.52], [.2, -.52], [.4, -.4], [.42, 0], [.4, .4], [.2, .52], [-.2, .52], [-.4, .4], [-.42, 0]], .03).middle(() => { f.hoop(violet, [0, 0, -.03], .2, .012, { turn: [0, 0, Math.PI / 2], round: 16 }).hoop(violet, [0, 0, -.03], .33, .01, { turn: [0, 0, Math.PI / 2], round: 20 }) }) }).ball(violet, [.1, 0, 0], [.05, .07, .07], { round: 8 })
    f.on(PROP).pipe(black, [-.1, 0, 0], .03, .03, .4, 7).block(steel, [.44, .02, 0], [.28, .2, .16], { edge: .22 }).block(violet, [.44, .13, 0], [.18, .02, .06]).only({ gear: 1 }, () => f.rod(edge, [.56, .02, 0], .07, 0, .2, { turn: [0, -Math.PI / 2, 0], round: 6 })); f.only({ gear: 2 }, () => { f.on(PACK).both(() => f.rod(steel, [-.1, .1, .16], .04, .03, .34, { turn: [0, .3, .3], round: 7 }).ball(violet, [-.2, .42, .26], [.05, .05, .05], { round: 7 })) })
  },
}
const shadeB: Biped = { carry: 'dual', hip: 1.04, thigh: .52, shin: .5, wide: .1, shoulder: [0, .4, .22], neck: [.08, .44, 0], arm: .33, fore: .42, feet: [.16, .22], stride: 3, lift: .28, lean: .42, bob: .04, flat: .22 }
const shade: Model = {
  rig: biped(shadeB), leaving: 'pieces', edge: [[PROP, [.1, 0, 0], [1.02, .02, 0]], [OFF, [.1, 0, 0], [1.02, .02, 0]]],
  build(f) {
    frame(f, shadeB, { w: .86, look: black, eye: pink })
    // Hooded, ragged, with a long blade on either side.
    f.on(HEAD).ball(paint(0x2c2140, 0, .15), [-.02, .11, 0], [.16, .15, .13], { round: 11, from: .25 }); f.on(CHEST).block(paint(0x2c2140, 0, .15), [-.04, .4, 0], [.26, .1, .42], { taper: [.6, .7], edge: .35 }); f.on(PACK).at([0, 0, 0], [0, .2, 0], () => { for (let k = -1; k <= 1; k++) f.block(k ? paint(0x2c2140, 0, .15) : stripe, [-.03, -.2 - Math.abs(k) * .06, k * .12], [.025, .72 - Math.abs(k) * .16, .12], { taper: [1, .8], edge: .3 }) })
    for (const b of [PROP, OFF]) f.on(b).pipe(rope, [-.1, 0, 0], .022, .022, .2, 6).plate(black, [.1, 0, 0], [[0, -.045], [.4, -.06], [.94, .08], [.5, .03], [0, .035]], .035, { sharp: true }).middle(() => f.plate(pink, [.1, -.02, 0], [[.04, -.026], [.4, -.05], [.92, .078], [.44, -.022]], .04)).only({ gear: 2 }, () => f.plate(edge, [-.06, 0, 0], [[0, 0], [-.2, .16], [-.1, -.02]], .025, { sharp: true }))
    f.only({ gear: 1 }, () => f.both(s => { f.on(HAND[s]).plate(edge, [.05, -.2, 0], [[0, -.1], [.16, .1], [0, .1]], .02, { sharp: true }) }))
  },
}
const teeth = (many: number, r: number, tall: number): Point2[] => Array.from({ length: many * 2 }, (_, k) => { const a = k / many / 2 * Math.PI * 2, s = k % 2 ? r : r + tall; return [Math.cos(a + (k % 2 ? 0 : .12)) * s, Math.sin(a + (k % 2 ? 0 : .12)) * s] })
const saw: Model = {
  rig: roller({ r: .72, fist: [.38, .12, .4], blade: true }), leaving: 'pieces', edge: [[CORE, [.72, .2, 0], [.8, -.5, 0]]],
  build(f) {
    // The wheel is the weapon.
    f.on(BALL).plate(edge, [0, 0, 0], teeth(16, .62, .13), .07, { edge: .3 }).both(() => f.rod(black, [0, 0, .02], .4, .34, .09, { turn: [0, 0, Math.PI / 2], round: 16 }).middle(() => { for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; f.rod(violet, [Math.cos(a) * .5, Math.sin(a) * .5, .03], .04, .04, .02, { turn: [0, 0, Math.PI / 2], round: 7 }) } }))
    f.on(CORE).both(() => { f.bent(hull, [[-.55, .42, .1], [-.2, .62, .26], [.1, .3, .3], [0, 0, .24]], [.05, .1, .1, .09], { round: 8 }); f.rod(steel, [0, 0, .14], .13, .1, .16, { turn: [0, 0, Math.PI / 2], round: 12 }) }).block(hull, [-.32, .66, 0], [.62, .2, .46], { taper: [.7, .7], edge: .22, turn: [0, .3, 0] }).block(stripe, [-.36, .77, 0], [.36, .04, .26], { edge: .3, turn: [0, .3, 0] }).ball(violet, [.06, .68, 0], [.09, .07, .1], { round: 9 }).middle(() => f.both(() => f.rod(steel, [-.62, .5, .14], .05, .07, .22, { turn: [0, 1.2, 0], round: 8 })))
    f.both(s => { f.on(FIST[s]).block(black, [-.12, .06, -.04], [.3, .08, .08], { edge: .25 }).plate(edge, [.04, .04, -.04], [[0, -.05], [.34, -.02], [.08, .08]], .03, { sharp: true }) }); f.only({ gear: 1 }, () => { f.on(CORE).both(() => f.rod(edge, [.0, 0, .3], .07, 0, .26, { turn: [0, 0, Math.PI / 2], round: 7 })) }).only({ gear: 2 }, () => { f.on(BALL).both(() => f.hoop(pink, [0, 0, .04], .56, .016, { turn: [0, 0, Math.PI / 2], round: 24 })) })
  },
}
const grapplerB: Biped = { carry: 'hook', hip: 1.02, thigh: .5, shin: .48, wide: .15, shoulder: [0, .44, .3], neck: [.08, .48, 0], arm: .34, fore: .42, feet: [.2, .16], stride: 2.4, size: 1.05, flat: .32 }
const grappler: Model = {
  rig: biped(grapplerB), leaving: 'pieces', muzzle: [[PROP, [.62, 0, 0]]], edge: [[OFF, [.2, 0, 0], [.7, .18, 0]]],
  build(f) {
    frame(f, grapplerB, { w: 1.2, eye: green })
    // A winch on the back, a harpoon on one arm, a hook in the other hand.
    f.on(PACK).rod(black, [-.16, .02, -.2], .16, .16, .4, { turn: [0, 0, Math.PI / 2], round: 14 }).middle(() => { for (let k = 0; k < 4; k++) f.hoop(steel, [-.16, .02, -.12 + k * .08], .165, .02, { turn: [0, 0, Math.PI / 2], round: 14 }) }); f.on(PROP).block(hull, [.06, 0, 0], [.4, .18, .18], { edge: .2 }).block(stripe, [.04, .1, 0], [.26, .03, .1], { edge: .3 }).pipe(steel, [.24, 0, 0], .06, .055, .2, 10).pipe(edge, [.42, 0, 0], .026, .026, .16, 6); for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + .5; f.bent(edge, [[.56, 0, 0], [.7, Math.sin(a) * .1, Math.cos(a) * .1], [.6, Math.sin(a) * .16, Math.cos(a) * .16]], [.03, .024, .006], { round: 5 }) } f.middle(() => f.ball(green, [.12, 0, .095], [.05, .04, .02], { round: 7 }))
    f.on(OFF).pipe(rope, [-.1, 0, 0], .026, .026, .24, 6).bent(edge, [[.12, 0, 0], [.4, -.02, 0], [.62, .08, 0], [.6, .24, 0], [.44, .26, 0]], [.03, .035, .035, .028, .006], { round: 6 }); f.only({ gear: 1 }, () => f.both(s => { f.on(ARM[s]).rod(edge, [0, .08, -.06], .035, 0, .22, { turn: [0, 0, -.7], round: 5 }) })).only({ gear: 2 }, () => { f.on(PACK).both(() => f.hoop(green, [-.16, .02, .18], .12, .012, { turn: [0, 0, Math.PI / 2], round: 14 })) })
  },
}
const gravity: Model = {
  rig: tank({ turret: [-.1, .9, 0], barrel: [.34, .3, 0], hover: .3, kick: .22, flat: .7, middle: 1.05 }), leaving: 'pieces', muzzle: [[BARREL, [.7, 0, 0]]],
  build(f) {
    // A black hole on a leash.
    f.on(HULL).block(hull, [0, .4, 0], [2.1, .32, 1.3], { taper: [.7, .74], edge: .18 }).block(black, [.0, .22, 0], [2.3, .16, 1.5], { taper: [.9, .9], edge: .2 }).block(stripe, [-.6, .565, 0], [.5, .04, .7], { edge: .3 }).both(() => { f.block(black, [.2, .3, .86], [1.7, .22, .26], { taper: [.9, .7], edge: .25 }); f.middle(() => { for (let k = 0; k < 3; k++) f.ball(violet, [-.6 + k * .7, .12, .8], [.22, .05, .12], { round: 9 }) }) }).both(() => f.plate(hull, [.9, .36, .5], [[-.3, -.1], [.6, 0], [-.2, .2]], .12))
    f.on(TURRET).rod(black, [0, -.18, 0], .44, .36, .2, { round: 14 }).both(() => f.bent(hull, [[-.34, .02, .3], [-.1, .1, .52], [.34, .26, .5], [.7, .3, .3]], [.09, .11, .09, .02], { round: 7 })).block(steel, [-.4, .16, 0], [.34, .3, .5], { edge: .22 })
    f.on(BARREL).ball(voids, [.3, 0, 0], [.27, .27, .27], { round: 16 }).ball(violet, [.3, 0, 0], [.1, .1, .1], { round: 8 }); f.on(DISH).at([.44, 0, 0], () => { f.hoop(edge, [0, 0, 0], .42, .03, { turn: [0, .5, 0], round: 24 }).middle(() => f.hoop(violet, [0, 0, 0], .5, .014, { turn: [0, -.6, .4], round: 26 })) }); f.only({ gear: 1 }, () => { f.on(HULL).both(() => f.rod(edge, [-.9, .5, .4], .06, 0, .5, { turn: [0, .5, .3], round: 6 })) }).only({ gear: 2 }, () => { f.on(TURRET).both(() => f.ball(pink, [-.4, .34, .16], [.07, .05, .07], { round: 7 })) })
  },
}
const hackerB: Biped = { carry: 'needle', hip: 1.0, wide: .11, shoulder: [0, .4, .23], neck: [.06, .47, 0], feet: [.14, .1], stride: 2.1, lean: .12, flat: .25 }
const hacker: Model = {
  rig: biped(hackerB), leaving: 'pieces', muzzle: [[HAND[0], [0, -.46, 0]]],
  build(f) {
    frame(f, hackerB, { w: .92, eye: green })
    // A screen for a face, and cables that move by themselves.
    f.on(HEAD).block(black, [.03, .13, 0], [.12, .22, .3], { edge: .2 }).block(green, [.095, .13, 0], [.012, .15, .22], { edge: .2 }).middle(() => { f.block(black, [.103, .16, -.05], [.006, .03, .04]).block(black, [.103, .16, .05], [.006, .03, .04]).block(black, [.103, .09, 0], [.006, .015, .1]) }).both(() => f.rod(steel, [-.02, .24, .1], .008, .005, .2, { turn: [0, 0, .3], round: 4 }))
    f.on(PACK).block(hull, [-.1, 0, 0], [.18, .36, .3], { edge: .2 }).block(stripe, [-.1, .19, 0], [.14, .03, .22], { edge: .3 }); f.both(() => { f.bent(rope, [[-.14, .1, .1], [-.34, .34, .28], [-.18, .62, .44], [.12, .6, .5]], [.03, .028, .024, .016], { round: 6 }).ball(green, [.14, .59, .5], [.035, .03, .03], { round: 7 }); f.bent(rope, [[-.14, -.1, .1], [-.38, -.08, .34], [-.3, .18, .58], [-.02, .16, .62]], [.03, .026, .022, .014], { round: 6 }).ball(green, [0, .16, .62], [.03, .03, .03], { round: 7 }) })
    f.on(HAND[0]).block(steel, [0, -.36, 0], [.1, .16, .1], { edge: .25 }).rod(green, [0, -.54, 0], 0, .04, .16, { round: 7 }); f.on(HAND[1]).at([.02, -.36, 0], [0, 0, 0], () => f.block(black, [-.07, 0, 0], [.02, .2, .28], { edge: .2 }).block(green, [-.082, 0, 0], [.006, .15, .22], { edge: .2 })); f.only({ gear: 2 }, () => { f.on(HEAD).hoop(green, [-.02, .14, 0], .26, .008, { turn: [0, .2, 0], round: 20 }) })
  },
}
const craneB: Biped = { carry: 'claw', hip: 1.06, thigh: .54, shin: .54, ankle: .11, wide: .22, waist: .12, shoulder: [0, .46, .42], neck: [.24, .36, 0], arm: .4, fore: .5, knee: -1, feet: [.3, .14], stride: 1.8, lift: .22, bob: .03, lean: .08, size: 3.1, flat: .4 }
const crane: Model = {
  rig: biped(craneB), leaving: 'pieces', muzzle: [[OFF, [.5, 0, 0]], [OFF, [.5, 0, 0]]], edge: [[PROP, [.2, 0, 0], [.82, 0, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(craneB)
    f.on(HIPS).block(black, [0, 0, 0], [.26, .18, .4], { edge: .22 }).rod(steel, [0, .06, 0], .15, .15, .1, { round: 12 }); f.both(s => { f.on(LEG[s]).ball(steel, [0, 0, 0], [.12, .12, .1], { round: 9 }).block(hull, [0, -thigh * .48, .01], [.18, thigh * .8, .16], { taper: [1.25, 1.1], edge: .18 }).middle(() => f.rod(edge, [.1, -thigh * .9, 0], .024, .024, thigh * .7, { round: 6 })); f.on(SHIN[s]).ball(steel, [0, 0, 0], [.1, .1, .1], { round: 9 }).block(black, [0, -shin * .5, 0], [.12, shin * .86, .13], { taper: [1.3, 1.2], edge: .2 }).block(stripe, [-.085, -shin * .34, 0], [.03, .22, .1], { edge: .3 }); f.on(FOOT[s]).block(black, [0, -.05, 0], [.3, .11, .24], { taper: [.5, .6], edge: .2 }).both(() => f.block(steel, [.18, -.08, .08], [.18, .07, .07], { taper: [.4, .7], edge: .25 })).block(steel, [-.18, -.08, 0], [.16, .07, .08], { edge: .25 }) })
    // A cabin, a boom over it, and a claw that could pick up a house.
    f.on(CHEST).block(hull, [0, .26, 0], [.5, .4, .58], { taper: [.8, .86], edge: .16 }).block(black, [-.28, .24, 0], [.22, .36, .48], { edge: .2 }).block(violet, [.255, .3, 0], [.03, .07, .32], { edge: .3 }).block(stripe, [0, .475, 0], [.34, .035, .36], { edge: .3 }).middle(() => f.both(() => f.rod(steel, [-.34, .36, .16], .05, .065, .2, { round: 8 }).bent(rope, [[-.2, .5, .2], [.02, .62, .34], [.06, .46, .42]], .022, { round: 5 }))); f.on(HEAD).block(black, [.02, .1, 0], [.2, .14, .18], { taper: [.7, .8], edge: .22 }).ball(violet, [.12, .1, 0], [.05, .05, .06], { round: 9 }); f.on(PACK).bent(steel, [[-.1, .1, 0], [-.2, .56, 0], [.1, .74, 0], [.34, .6, 0]], [.06, .055, .05, .03], { round: 7 }).middle(() => f.ball(violet, [.36, .56, 0], [.05, .05, .05], { round: 8 }))
    f.both(s => { f.on(ARM[s]).ball(steel, [0, 0, 0], [.14, .14, .13], { round: 10 }).block(hull, [0, .04, -.05], [.26, .2, .2], { taper: [.75, .8], edge: .2 }).block(black, [0, -arm * .55, 0], [.12, arm * .7, .12], { edge: .22 }); f.on(HAND[s]).ball(steel, [0, 0, 0], [.09, .09, .09], { round: 9 }).block(hull, [0, -fore * .45, 0], [.16, fore * .66, .15], { taper: [1.1, 1.1], edge: .2 }) })
    f.on(PROP).rod(steel, [-.02, 0, -.1], .13, .13, .2, { turn: [0, 0, Math.PI / 2], round: 12 }); for (const s of [1, -1]) f.bent(edge, [[.04, .04 * s, 0], [.3, .24 * s, 0], [.62, .22 * s, 0], [.84, .04 * s, 0]], [.07, .075, .055, .008], { round: 6 }).middle(() => f.block(stripe, [.32, .29 * s, 0], [.2, .04, .07], { edge: .3, turn: [0, s * -.05, 0] })); f.both(() => f.bent(edge, [[.04, 0, .04], [.28, 0, .22], [.6, 0, .18], [.8, 0, .02]], [.06, .06, .045, .008], { round: 6 }))
    f.on(OFF).block(black, [.0, 0, 0], [.4, .18, .2], { edge: .2 }).block(violet, [0, .1, 0], [.24, .02, .06]); for (const y of [.045, -.045]) f.both(() => f.pipe(edge, [.18, y, .05], .026, .022, .34, 6)); f.only({ gear: 2 }, () => { f.on(CHEST).both(() => f.rod(edge, [-.1, .46, .24], .05, 0, .34, { turn: [0, .3, .4], round: 6 })) })
  },
}
const stasisWheels = [-.55, .55].map(x => ({ at: [x, .32, .66] as const, r: .32 }))
const stasis: Model = {
  rig: tank({ turret: [0, .84, 0], barrel: [.1, .52, 0], wheels: stasisWheels, kick: .05, flat: .6, middle: 1 }), leaving: 'pieces', muzzle: [[BARREL, [.3, 0, 0]]],
  build(f) {
    f.on(HULL).block(hull, [0, .5, 0], [1.6, .3, .96], { taper: [.84, .86], edge: .2 }).block(stripe, [.5, .66, 0], [.3, .04, .6], { edge: .3 }).block(black, [-.2, .72, 0], [.9, .16, .7], { taper: [.8, .8], edge: .22 }).both(() => f.block(violet, [.76, .52, .28], [.05, .06, .14], { edge: .3 }))
    stasisWheels.forEach(({ r }, k) => f.both(s => { f.on(WHEEL + k * 2 + s).rod(paint(0x1d2027, TREAD, .2), [0, 0, -.13], r, r, .26, { turn: [0, 0, Math.PI / 2], round: 16 }).middle(() => f.rod(steel, [0, 0, -.145], r * .5, r * .5, .29, { turn: [0, 0, Math.PI / 2], round: 8 })) }))
    // An hourglass in which nothing falls.
    f.on(TURRET).rod(steel, [0, -.06, 0], .32, .28, .1, { round: 14 }).both(() => f.bent(edge, [[0, 0, .26], [0, .5, .36], [0, 1.02, .26]], [.035, .03, .035], { round: 6 })).rod(steel, [0, 1.0, 0], .28, .3, .08, { round: 14 }); f.on(BARREL).turned(voids, [-.1, -.46, 0], [[.24, 0], [.22, .14], [.05, .46], [.22, .78], [.24, .92]], { round: 14 }).ball(violet, [-.1, 0, 0], [.08, .1, .08], { round: 9 }); f.on(DISH).middle(() => { f.hoop(violet, [0, .2, 0], .46, .014, { turn: [0, .2, 0], round: 24 }).hoop(edge, [0, .24, 0], .54, .02, { turn: [0, -.26, 0], round: 26 }) }).only({ gear: 1 }, () => f.both(() => f.ball(violet, [0, .2, .54], [.06, .06, .06], { round: 8 }))); f.only({ gear: 2 }, () => { f.on(HULL).both(() => f.rod(edge, [-.7, .6, .36], .05, 0, .44, { turn: [0, .6, .4], round: 6 })) })
  },
}
const dart: Model = {
  rig: flyer({ wing: { at: [-.08, .02, .1], mid: [-.06, 0, .3], beat: .16, often: 2, held: .08 }, tail: [-.4, 0, 0], head: [.36, 0, 0], pod: [.12, -.06, .16], axis: 'ahead', spin: [-.46, 0, 0] }), leaving: 'pieces', muzzle: [[POD[0], [.26, 0, 0]], [POD[1], [.26, 0, 0]]],
  build(f) {
    f.on(HULK).plate(hull, [0, .0, 0], [[-.42, -.05], [.4, -.03], [.5, .01], [.1, .11], [-.4, .09]], .2, { edge: .3 }).block(stripe, [-.12, .1, 0], [.4, .03, .1], { edge: .3 }).both(() => f.block(violet, [.1, .02, .105], [.28, .025, .01])); f.on(NOSE).rod(edge, [0, .01, 0], .07, 0, .42, { turn: [0, -Math.PI / 2, 0], round: 6 }).ball(violet, [.02, .06, 0], [.05, .03, .04], { round: 7 })
    f.both(s => { f.on(PINION[s]).at([0, 0, 0], [0, 0, Math.PI / 2], () => f.plate(hull, [0, 0, 0], [[-.26, 0], [.22, 0], [.02, .34], [-.2, .34]], .03)); f.on(PINION_TIP_(s)).at([0, 0, 0], [0, 0, Math.PI / 2], () => f.plate(stripe, [0, 0, 0], [[-.14, 0], [.08, 0], [-.3, .3], [-.36, .24]], .024, { sharp: true })); f.on(POD[s]).pipe(steel, [-.06, 0, 0], .026, .022, .32, 6) })
    f.on(STERN).both(() => f.plate(black, [0, .02, .06], [[.1, 0], [-.12, .22], [-.2, .2], [-.12, 0]], .02, { turn: [0, 0, .5] })); f.on(SPIN).rod(violet, [0, 0, 0], .07, .02, .14, { turn: [0, Math.PI / 2, 0], round: 7 }); f.only({ gear: 1 }, () => { f.on(NOSE).both(() => f.rod(edge, [-.06, 0, .06], .02, 0, .34, { turn: [.2, -Math.PI / 2, 0], round: 5 })) })
  },
}
const PINION_TIP_ = (s: number) => s ? 4 : 2
export const DARK: Record<string, Model> = { nailer, magnet, shade, saw, grappler, gravity, hacker, crane, stasis, dart }
