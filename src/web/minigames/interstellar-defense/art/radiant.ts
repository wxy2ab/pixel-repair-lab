// The Radiants: ivory and gold, long robes in the colours of their side, and light where others carry steel.
import type { Model } from './figure'
import { cape, cloth, lengths, robe, team } from './figure'
import { Forge, GEM, LAMP, METAL, paint, TONE, type Paint, type Point2 } from './forge'
import { ARM, BARREL, biped, type Biped, CHEST, DISH, flyer, FOOT, HAND, HEAD, HIPS, HULK, HULL, LEG, NOSE, OFF, PACK, PINION, PINION_TIP, POD, PROP, SHIN, SPIN, STERN, tank, TURRET } from './moves'

const ivory = paint(0xf4ead2, 0, .55), gold = paint(0xe9b64c, METAL, .78), skin = paint(0xcfc4ea, 0, .4), light = paint(0xffe9a6, LAMP), glow = paint(0xffffff, TONE), glass = paint(0xe6f3ff, GEM, .98), silk = cloth(0xffffff), white = paint(0xfaf6ec, 0, .2), mirror = paint(0xeaf2ff, METAL, .99)

/** Slender people in light armour. */
const being = (f: Forge, build: Biped, { w = 1, pads = true, halo = true, hood = false, chest = ivory }: { w?: number; pads?: boolean; halo?: boolean; hood?: boolean; chest?: Paint } = {}) => {
  const { thigh, shin, arm, fore, ankle } = lengths(build)
  f.on(HIPS).ball(ivory, [0, .02, 0], [.12 * w, .12, .15 * w], { round: 10 }).hoop(gold, [0, .09, 0], .135 * w, .028, { round: 12 })
  f.on(CHEST).ball(chest, [.0, .25, 0], [.155 * w, .23, .2 * w], { round: 12 }).middle(() => f.block(gold, [.12 * w, .3, 0], [.07, .16, .08], { taper: [.7, 2.2], edge: .35 }).ball(glow, [.15 * w, .29, 0], [.03, .04, .03], { round: 8 })).rod(skin, [.0, .43, 0], .06, .05, .1, { round: 8 })
  f.on(HEAD).ball(skin, [.0, .13, 0], [.105, .14, .1], { round: 12 }).both(() => f.ball(light, [.092, .145, .038], [.02, .014, .02], { round: 6 }))
  if (hood) f.ball(silk, [-.03, .15, 0], [.145, .18, .14], { round: 12, from: .28 }); else f.ball(white, [-.03, .17, 0], [.115, .13, .115], { round: 10, from: .35 }).middle(() => f.bent(gold, [[.06, .22, -.09], [.1, .23, 0], [.06, .22, .09]], .016, { round: 5 }))
  if (halo) f.middle(() => f.hoop(glow, [-.09, .2, 0], .19, .014, { turn: [0, Math.PI / 2 - .12, 0], round: 20 }))
  f.both(s => {
    f.on(LEG[s]).bent(ivory, [[0, 0, 0], [.01, -thigh * .5, 0], [0, -thigh, 0]], [.094 * w, .084 * w, .06 * w]); f.on(SHIN[s]).bent(ivory, [[0, .01, 0], [-.012, -shin * .35, 0], [0, -shin, 0]], [.064 * w, .072 * w, .046 * w]).block(gold, [.04 * w, -.01, 0], [.05, .1, .08], { edge: .35, taper: [.7, .7] }); f.on(FOOT[s]).block(ivory, [.045, -ankle * .5 + .01, 0], [.25, ankle, .105], { taper: [.55, .8], lean: [-.04, 0], edge: .25 })
    f.on(ARM[s]).bent(ivory, [[0, .02, 0], [0, -arm, 0]], [.062 * w, .05 * w]); if (pads) f.ball(gold, [0, .02, -.01], [.09 * w, .1, .09 * w], { round: 10, from: .35 }).cap(team(), [0, .02, -.01], [.09 * w, .1, .09 * w], .68, { round: 10 })
    f.on(HAND[s]).bent(ivory, [[0, 0, 0], [0, -fore * .45, 0], [0, -fore * .9, 0]], [.052 * w, .058 * w, .038 * w]).turned(gold, [0, -fore * .78, 0], [[.045, 0], [.058, .06], [.05, .2]], { round: 8 }).ball(skin, [0, -fore * .97, 0], [.04, .05, .035], { round: 7 })
  })
}
const archerB: Biped = { carry: 'bow', hip: 1.02, thigh: .5, shin: .48, feet: [.15, .16], shoulder: [0, .4, .22], stride: 2.4 }
const archer: Model = {
  rig: biped(archerB), leaving: 'light', muzzle: [[OFF, [.1, .02, 0]]],
  build(f) {
    being(f, archerB, { hood: true, halo: false }); robe(f, archerB, silk, gold, { w: .9, long: .4 }); cape(f, silk, gold, { wide: .34, long: .7 })
    // A bow taller than the arm is long; string and arrow are light.
    f.on(OFF).bent(gold, [[-.2, .82, 0], [-.05, .62, 0], [.08, .3, 0], [.04, 0, 0], [.08, -.3, 0], [-.05, -.62, 0], [-.2, -.82, 0]], [.01, .026, .034, .04, .034, .026, .01], { round: 6 }).both(() => f).middle(() => { for (const s of [1, -1]) f.bent(glow, [[-.2, .8 * s, 0], [-.2, .02 * s, 0]], .008, { round: 4 }).gem(glass, [.05, .34 * s, 0], .04, .14 * s, {}) })
    f.on(PROP).pipe(glow, [-.02, 0, 0], .014, .014, .72, 5).rod(glow, [.68, 0, 0], .035, 0, .12, { turn: [0, -Math.PI / 2, 0], round: 5 })
    f.on(PACK).rod(gold, [-.06, -.12, .08], .06, .07, .42, { turn: [0, .2, .3], round: 8 }).fine(() => { for (let k = 0; k < 4; k++) f.rod(glow, [-.13 + k * .02, .28, .16 + k * .02], .01, .01, .12, { turn: [0, .2, .3], round: 4 }) })
    f.only({ gear: 1 }, () => { f.on(HEAD).both(() => f.plate(gold, [-.04, .2, .12], [[-.12, 0], [.06, -.02], [-.1, .16]], .02)) }).only({ gear: 2 }, () => { f.on(HEAD).hoop(glow, [-.09, .2, 0], .2, .014, { turn: [0, Math.PI / 2 - .12, 0], round: 20 }) })
  },
}
const mirrorB: Biped = { carry: 'spear', hip: 1, feet: [.18, .16], shoulder: [0, .42, .26], wide: .14, stride: 2.3, size: 1.02, flat: .3 }
const mirrorM: Model = {
  rig: biped(mirrorB), leaving: 'light', shield: [OFF, [.05, 0, 0], .5, 1.24], edge: [[PROP, [.7, 0, 0], [1.3, 0, 0]]],
  build(f) {
    being(f, mirrorB, { w: 1.12, chest: gold }); robe(f, mirrorB, silk, gold, { long: .5 }); f.on(CHEST).block(ivory, [.02, .4, 0], [.26, .12, .5], { taper: [.7, .8], edge: .35 })
    // An oval mirror in a golden frame.
    const oval = (a: number, b: number): Point2[] => Array.from({ length: 14 }, (_, k) => { const q = k / 14 * Math.PI * 2; return [Math.cos(q) * a, Math.sin(q) * b] })
    f.on(OFF).at([.06, 0, 0], [Math.PI / 2, 0, 0], () => { f.plate(gold, [0, 0, 0], oval(.5, .66), .07, { edge: .4 }).plate(mirror, [0, 0, -.042], oval(.42, .575), .03, { edge: .4 }).middle(() => { f.plate(team(0xffffff, .7), [0, 0, -.062], [[-.1, 0], [0, -.2], [.1, 0], [0, .2]], .03); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; f.ball(glow, [Math.cos(a) * .46, Math.sin(a) * .61, -.05], [.035, .035, .03], { round: 7 }) } }).only({ gear: 2 }, () => { for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; f.plate(gold, [Math.cos(a) * .52, Math.sin(a) * .68, 0], [[-.04, 0], [.04, 0], [0, .16]], .03, { turn: [0, a - Math.PI / 2, 0] }) } }) })
    f.on(PROP).pipe(gold, [-.55, 0, 0], .02, .02, 1.3, 7).plate(glass, [.74, 0, 0], [[0, -.05], [.16, -.075], [.56, 0], [.16, .075], [0, .05]], .035, { sharp: true }).ball(glow, [.74, 0, 0], [.045, .045, .045], { round: 8 })
  },
}
const monkB: Biped = { carry: 'palms', hip: 1, feet: [.15, .08], shoulder: [0, .4, .22], stride: 2.1, lean: .06 }
const monk: Model = {
  rig: biped(monkB), leaving: 'light', muzzle: [[PROP, [.2, 0, 0]]],
  build(f) {
    being(f, monkB, { pads: false, halo: false }); robe(f, monkB, silk, gold, { w: 1.12, long: .95 })
    f.on(CHEST).turned(silk, [0, .0, 0], [[.2, 0], [.21, .2], [.24, .36], [.12, .47]], { round: 12, wide: 1.15 }).bent(white, [[.17, .44, -.16], [.23, .24, 0], [.18, .02, .16]], [.05, .06, .05], { round: 6 }); f.both(s => f.on(HAND[s]).turned(silk, [0, -.3, 0], [[.12, 0], [.07, .28]], { round: 9 }))
    // Between the hands floats the next wave, behind the back turn eight beads.
    f.on(PROP).ball(glow, [0, 0, 0], [.09, .09, .09], { round: 10 }).middle(() => f.hoop(glow, [0, 0, 0], .15, .01, { turn: [0, 1.2, .4], round: 16 })); f.on(PACK).hoop(gold, [-.12, .22, 0], .34, .014, { turn: [0, Math.PI / 2, 0], round: 24 }); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; f.ball(k % 2 ? gold : glow, [-.12, .22 + Math.sin(a) * .34, Math.cos(a) * .34], [.045, .045, .045], { round: 8 }) }
    f.only({ gear: 1 }, () => f.on(HEAD).hoop(gold, [0, .2, 0], .12, .016, { round: 14 })).only({ gear: 2 }, () => { f.on(PACK).hoop(glow, [-.13, .22, 0], .44, .01, { turn: [0, Math.PI / 2, 0], round: 26 }) })
  },
}
const dancerB: Biped = { carry: 'dual', hip: 1.04, thigh: .51, shin: .49, feet: [.17, .2], shoulder: [0, .4, .21], stride: 2.9, lift: .3, lean: .3, bob: .05 }
const dancer: Model = {
  rig: biped(dancerB), leaving: 'light', edge: [[PROP, [.14, 0, 0], [.98, 0, 0]], [OFF, [.14, 0, 0], [.98, 0, 0]]],
  build(f) {
    being(f, dancerB, { w: .94, halo: false }); f.on(HEAD).middle(() => f.bent(silk, [[-.1, .26, 0], [-.3, .3, .02], [-.52, .12, -.04], [-.7, .16, .04]], [.05, .06, .045, .01], { round: 6, flat: .4 })).plate(gold, [.06, .24, 0], [[-.1, 0], [.06, -.01], [-.02, .16]], .02)
    f.on(HIPS).both(() => f.plate(silk, [-.02, .06, .12], [[-.1, 0], [.12, 0], [.06, -.4], [-.16, -.52]], .025, { turn: [0, 0, -.2] })); f.on(PACK).both(() => f.bent(silk, [[-.02, .14, .12], [-.24, .02, .2], [-.4, -.3, .16], [-.62, -.44, .22]], [.05, .07, .06, .01], { round: 6, flat: .25 }))
    for (const b of [PROP, OFF]) f.on(b).pipe(gold, [-.12, 0, 0], .022, .022, .22, 7).hoop(gold, [.12, 0, 0], .06, .014, { turn: [0, Math.PI / 2, 0], round: 10 }).plate(glow, [.13, 0, 0], [[0, -.03], [.5, -.055], [.88, .05], [.5, .035], [0, .03]], .028, { sharp: true }).only({ gear: 2 }, () => f.plate(glass, [-.13, 0, 0], [[0, -.02], [-.26, 0], [0, .02]], .02, { sharp: true }))
    f.only({ gear: 1 }, () => f.both(s => f.on(LEG[s]).turned(gold, [0, -.3, 0], [[.08, 0], [.095, .12]], { round: 9 })))
  },
}
const discusB: Biped = { carry: 'discus', hip: 1.02, thigh: .5, shin: .48, feet: [.19, .16], shoulder: [0, .42, .25], stride: 2.3 }
const discus: Model = {
  rig: biped(discusB), leaving: 'light', muzzle: [[PROP, [.1, 0, 0]]],
  build(f) {
    being(f, discusB, { w: 1.06 }); f.on(CHEST).bent(silk, [[.14, .42, .16], [.2, .22, 0], [.12, .02, -.18]], [.06, .075, .06], { round: 6 }); f.on(HIPS).turned(silk, [0, 0, 0], [[.24, -.3], [.17, .0], [.15, .08]], { round: 11, wide: 1.15 })
    f.on(PROP).hoop(gold, [.1, 0, 0], .22, .022, { round: 20 }).hoop(glow, [.1, 0, 0], .285, .02, { round: 22, tall: .5 }).middle(() => { for (let k = 0; k < 3; k++) f.at([.1, 0, 0], [k * Math.PI / 3, 0, 0], () => f.block(gold, [0, 0, 0], [.42, .02, .04], { edge: .3 })) }).only({ gear: 1 }, () => { for (let k = 0; k < 6; k++) f.at([.1, 0, 0], [k * Math.PI / 3, 0, 0], () => f.plate(glass, [.3, 0, 0], [[0, -.03], [.1, 0], [0, .03]], .02, { turn: [0, 0, Math.PI / 2] })) })
    f.on(PACK).both(() => f.hoop(gold, [-.12, .04, .1], .16, .016, { turn: [.3, Math.PI / 2, 0], round: 16 })).only({ gear: 2 }, () => f.both(() => f.hoop(glow, [-.13, .04, .1], .2, .01, { turn: [.3, Math.PI / 2, 0], round: 18 })))
  },
}
const prism: Model = {
  rig: tank({ turret: [-.05, .86, 0], barrel: [.1, .42, 0], hover: .34, kick: .06, flat: .7, middle: 1 }), leaving: 'light', muzzle: [[BARREL, [.72, 0, 0]]],
  build(f) {
    // A chariot that needs no wheels, and a prism that needs no barrel.
    f.on(HULL).ball(ivory, [0, .3, 0], [1.24, .26, .78], { round: 18 }).ball(gold, [0, .24, 0], [1.3, .13, .84], { round: 18 }).cap(team(), [0, .3, 0], [1.24, .26, .78], .76, { round: 18 }).both(() => { f.bent(gold, [[.9, .3, .5], [.3, .42, .98], [-.7, .5, 1.02], [-1.2, .74, .74]], [.03, .08, .08, .02], { round: 7 }); f.ball(glow, [-.5, .12, .72], [.3, .06, .16], { round: 10 }) }).rod(gold, [0, .46, 0], .4, .3, .3, { round: 14 }).middle(() => { f.block(glow, [1.16, .3, 0], [.1, .06, .3], { edge: .4 }) })
    f.on(TURRET).both(() => f.bent(gold, [[-.2, -.1, .2], [-.12, .2, .46], [.06, .5, .4], [.2, .72, .14]], [.06, .06, .045, .012], { round: 6 })); f.on(BARREL).gem(glass, [.06, -.36, 0], .24, .86, { sides: 6, tip: .5, foot: .5 }).middle(() => f.gem(glow, [.06, -.2, 0], .1, .5, { tip: .5, foot: .5 })).hoop(gold, [.06, .04, 0], .32, .022, { round: 20 }).rod(glass, [.34, 0, 0], .07, .02, .34, { turn: [0, -Math.PI / 2, 0], round: 6 })
    f.on(DISH).both(() => f.gem(glass, [0, .1, .62], .06, .24, { foot: .5, tip: .5 })).only({ gear: 1 }, () => f.both(() => f.gem(glow, [.62, .1, 0], .05, .2, { foot: .5, tip: .5 }))); f.only({ gear: 2 }, () => { f.on(HULL).both(() => { for (let k = 0; k < 3; k++) f.plate(gold, [-.5 - k * .2, .56 + k * .08, .86 - k * .08], [[-.1, 0], [.06, 0], [-.16, .3]], .03) }) })
  },
}
const beaconB: Biped = { carry: 'palms', hip: 1.02, thigh: .5, shin: .48, ankle: .1, wide: .17, waist: .12, shoulder: [0, .5, .3], neck: [0, .62, 0], arm: .4, fore: .46, feet: [.2, .08], stride: 1.9, lift: .2, bob: .02, lean: .02, size: 3.0, flat: .34 }
const beacon: Model = {
  rig: biped(beaconB), leaving: 'light', muzzle: [[HEAD, [.12, .22, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(beaconB)
    // A lighthouse that learnt to walk.
    f.on(HIPS).turned(ivory, [0, -.08, 0], [[.12, 0], [.24, .1], [.19, .2]], { round: 14 }).hoop(gold, [0, .06, 0], .24, .025, { round: 18 }); f.both(s => { f.on(LEG[s]).turned(ivory, [0, -thigh, 0], [[.055, 0], [.1, thigh * .5], [.12, thigh * .8], [.07, thigh]], { round: 9 }).block(silk, [.09, -thigh * .42, .02], [.035, thigh * .9, .19], { taper: [1, .8], edge: .35 }); f.on(SHIN[s]).ball(gold, [0, 0, 0], [.075, .075, .075], { round: 8 }).turned(ivory, [0, -shin, 0], [[.07, 0], [.05, shin * .3], [.085, shin * .7], [.05, shin]], { round: 9 }); f.on(FOOT[s]).turned(gold, [.02, -.1, 0], [[.17, 0], [.13, .05], [.05, .1]], { round: 10 }) })
    f.on(CHEST).turned(ivory, [0, -.03, 0], [[.18, 0], [.27, .24], [.31, .42], [.2, .56], [.11, .62]], { round: 16 }).hoop(gold, [0, .4, 0], .315, .028, { round: 20 }).hoop(team(), [0, .2, 0], .275, .04, { round: 18, tall: 1.4 }).middle(() => { f.ball(glow, [.27, .3, 0], [.05, .08, .06], { round: 9 }); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .5; f.block(gold, [Math.cos(a) * .29, .32, Math.sin(a) * .29], [.02, .22, .03], { turn: [a, .12, 0], edge: .3 }) } })
    f.on(HEAD).rod(gold, [0, -.03, 0], .17, .15, .06, { round: 14 }).ball(glow, [0, .2, 0], [.1, .14, .1], { round: 12 }); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.rod(gold, [Math.cos(a) * .15, .02, Math.sin(a) * .15], .014, .014, .36, { round: 5 }) } f.turned(ivory, [0, .38, 0], [[.2, 0], [.19, .04], [.08, .18], [.02, .3]], { round: 12 }).middle(() => { f.hoop(glow, [0, .24, 0], .34, .012, { turn: [0, .18, 0], round: 26 }); f.hoop(glow, [0, .24, 0], .42, .008, { turn: [0, -.24, .1], round: 28 }) })
    f.both(s => { f.on(ARM[s]).ball(gold, [0, 0, 0], [.1, .1, .1], { round: 10 }).turned(ivory, [0, -arm, 0], [[.045, 0], [.065, arm * .6], [.05, arm]], { round: 8 }); f.on(HAND[s]).turned(silk, [0, -fore * .92, 0], [[.12, 0], [.05, fore * .9]], { round: 9 }).ball(glow, [0, -fore, 0], [.045, .06, .045], { round: 7 }) }); cape(f, silk, gold, { wide: .5, long: 1.0 })
    f.only({ gear: 1 }, () => { f.on(CHEST).both(() => f.plate(gold, [-.06, .42, .26], [[-.14, 0], [.12, 0], [-.1, .24]], .03, { turn: [0, 0, .5] })) }).only({ gear: 2 }, () => { f.on(HEAD).hoop(gold, [0, .24, 0], .5, .012, { turn: [0, Math.PI / 2, 0], round: 30 }) })
  },
}
const kindlerB: Biped = { carry: 'lamp', hip: 1.0, feet: [.14, .08], shoulder: [0, .4, .22], stride: 2.0, lean: .1, size: 1.02 }
const kindler: Model = {
  rig: biped(kindlerB), leaving: 'light', muzzle: [[PROP, [.9, -.3, 0]]],
  build(f) {
    being(f, kindlerB, { hood: true, halo: false, pads: false }); robe(f, kindlerB, white, gold, { w: 1.1, long: .95 }); cape(f, silk, gold, { wide: .42, long: .98 }); f.on(CHEST).turned(white, [0, 0, 0], [[.19, 0], [.2, .2], [.22, .36], [.12, .46]], { round: 12, wide: 1.12 })
    // A crook with a lantern hanging from it.
    f.on(PROP).pipe(gold, [-1.0, 0, 0], .02, .022, 1.9, 7).bent(gold, [[.88, 0, 0], [1.02, -.04, 0], [1.08, -.16, 0], [1.02, -.27, 0]], [.022, .022, .02, .012], { round: 6 }).at([.9, -.3, 0], [0, -Math.PI / 2, 0], () => { f.gem(paint(0xffc963, LAMP), [0, -.12, 0], .085, .24, { tip: .3, foot: .3 }).turned(gold, [0, .1, 0], [[.12, 0], [.05, .08], [.01, .13]], { round: 8 }).rod(gold, [0, -.15, 0], .1, .08, .04, { round: 8 }).middle(() => { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; f.rod(gold, [Math.cos(a) * .09, -.13, Math.sin(a) * .09], .01, .01, .25, { round: 4 }) } }) })
    f.only({ gear: 1 }, () => { f.on(HIPS).both(() => f.ball(paint(0xffc963, LAMP), [.06, -.1, .2], [.04, .06, .04], { round: 7 })) }).only({ gear: 2 }, () => { f.on(PACK); for (let k = 0; k < 5; k++) { const a = (k - 2) * .5 + Math.PI / 2; f.ball(paint(0xffc963, LAMP), [-.16, .2 + Math.sin(a) * .4, Math.cos(a) * .4], [.035, .05, .035], { round: 7 }) } })
  },
}
const feather = (f: Forge, look: Paint, long: number, wide: number) => f.plate(look, [0, 0, 0], [[-wide * .5, 0], [wide * .5, 0], [wide * .35, long * .7], [-wide * .3, long], [-wide * .6, long * .5]], .018, { sharp: true })
const seraph: Model = {
  rig: flyer({ wing: { at: [-.12, .16, .1], mid: [-.02, 0, .52], beat: .42, often: 1, held: .3 }, tail: [-.12, -.18, 0], head: [.16, .26, 0], pod: [.24, .02, .2] }), leaving: 'light', muzzle: [[HULK, [.4, -.1, 0]]],
  build(f) {
    // Somebody of light with four rows of feathers.
    f.on(HULK).at([0, 0, 0], [0, -.5, 0], () => f.ball(ivory, [0, .06, 0], [.14, .24, .17], { round: 12 }).ball(gold, [.03, .12, 0], [.13, .16, .16], { round: 10 }).ball(glow, [.15, .12, 0], [.035, .05, .035], { round: 7 })); f.on(NOSE).ball(skin, [0, .04, 0], [.1, .12, .09], { round: 11 }).ball(white, [-.03, .07, 0], [.11, .12, .105], { round: 10, from: .35 }).both(() => f.ball(light, [.088, .05, .034], [.018, .014, .018], { round: 5 })).hoop(glow, [-.06, .14, 0], .17, .013, { turn: [0, .9, 0], round: 18 })
    f.on(STERN).bent(silk, [[0, .08, 0], [-.22, -.06, 0], [-.52, -.12, 0], [-.86, -.06, 0]], [.15, .16, .12, .02], { round: 9 }).both(() => f.bent(silk, [[-.1, 0, .06], [-.42, -.1, .14], [-.76, -.18, .2]], [.06, .06, .01], { round: 6, flat: .5 })); f.both(s => f.on(POD[s]).bent(ivory, [[-.18, .1, -.02], [-.02, 0, .04], [.16, -.02, -.08]], [.05, .042, .03], { round: 6 }).ball(glow, [.18, -.02, -.09], [.045, .045, .045], { round: 7 }))
    f.both(s => { f.on(PINION[s]).bent(gold, [[0, 0, 0], [.05, .03, .28], [-.02, 0, .54]], [.035, .035, .03], { round: 6 }); for (let k = 0; k < 4; k++) f.at([-.04, 0, .06 + k * .14], [0, 0, Math.PI / 2], () => f.at([0, 0, 0], [0, Math.PI / 2 + .1, 0], () => feather(f, k % 2 ? silk : white, .44 + k * .05, .17))); f.on(PINION_TIP[s]).bent(gold, [[0, 0, 0], [-.02, .01, .22], [-.12, 0, .4]], [.03, .024, .008], { round: 5 }); for (let k = 0; k < 4; k++) f.at([-.05 - k * .02, 0, .04 + k * .11], [0, 0, Math.PI / 2], () => f.at([0, 0, 0], [0, Math.PI / 2 - k * .22, 0], () => feather(f, k === 3 ? glow : k % 2 ? silk : white, .62 - k * .02, .15))) })
    f.only({ gear: 2 }, () => { f.on(NOSE).hoop(gold, [-.06, .14, 0], .22, .01, { turn: [0, .9, 0], round: 20 }) })
  },
}
const sunship: Model = {
  rig: flyer({ tail: [-1.1, .1, 0], head: [1.0, 0, 0], spin: [0, .02, 0], pod: [0, -.3, .9] }), leaving: 'light', muzzle: [[HULK, [.1, -.44, 0]]],
  build(f) {
    // A ring that turns around a small sun.
    f.on(HULK).ball(paint(0xffd873, LAMP), [0, .06, 0], [.42, .4, .42], { round: 16 }).hoop(ivory, [0, 0, 0], 1.18, .15, { round: 30, tall: .7 }).hoop(team(), [0, .1, 0], 1.18, .07, { round: 28, tall: .6 }).turned(gold, [0, -.48, 0], [[.02, 0], [.16, .1], [.3, .26]], { round: 12 }); for (let k = 0; k < 4; k++) f.at([0, 0, 0], [k * Math.PI / 2 + Math.PI / 4, 0, 0], () => f.block(ivory, [.72, 0, 0], [.7, .07, .13], { edge: .35, taper: [1, .7] }))
    f.on(SPIN).hoop(gold, [0, .02, 0], .72, .035, { turn: [0, .34, 0], round: 26 }); for (let k = 0; k < 8; k++) f.at([0, .02, 0], [k * Math.PI / 4, 0, 0], () => f.plate(k % 2 ? gold : glow, [.72, 0, 0], [[0, -.06], [.24, 0], [0, .06]], .03, { turn: [0, 0, Math.PI / 2] }))
    f.on(NOSE).plate(ivory, [.1, .02, 0], [[0, -.05], [.62, 0], [0, .16], [-.3, .1], [-.3, -.08]], .12).ball(glow, [.3, .06, 0], [.06, .05, .08], { round: 8 }); f.on(STERN).both(() => f.plate(silk, [-.1, .06, .2], [[0, 0], [-.7, .34], [-.9, .3], [-.3, -.04]], .03, { turn: [0, 0, .5] })).ball(glow, [-.1, .0, 0], [.16, .08, .12], { round: 9 }); f.both(s => f.on(POD[s]).ball(gold, [0, .26, .3], [.22, .1, .1], { round: 9 }))
    f.only({ gear: 1 }, () => { f.on(HULK); for (let k = 0; k < 8; k++) f.at([0, .02, 0], [k * Math.PI / 4 + .39, 0, 0], () => f.gem(glass, [1.3, -.1, 0], .06, .3, { foot: .5, tip: .5 })) }).only({ gear: 2 }, () => { f.on(SPIN).hoop(glow, [0, .02, 0], .92, .016, { turn: [0, -.5, .2], round: 28 }) })
  },
}
export const RADIANT: Record<string, Model> = { archer, mirror: mirrorM, monk, dancer, discus, prism, beacon, kindler, seraph, sunship }
