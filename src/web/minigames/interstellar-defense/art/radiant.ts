// The Radiants: ivory and gold, long robes in the colours of their side, and light where others carry steel.
import type { Model } from './figure'
import { cape, cloth, fistOf, lengths, robe, team } from './figure'
import { dyed, Forge, GEM, LAMP, METAL, paint, PLAIN, TONE, type Paint, type Point2, type Vec } from './forge'
import { ARM, BARREL, biped, type Biped, CHEST, DISH, flyer, FOOT, HAND, HEAD, HIPS, HULK, HULL, LEG, NOSE, OFF, PACK, PINION, PINION_TIP, POD, PROP, SHIN, SPIN, STERN, tank, TURRET } from './moves'
import { AHEAD, strap } from './parts'

const ivory = paint(0xc3bbaa, PLAIN, .55, 0xddd6c7), tint = dyed(ivory), gold = paint(0xe0b766, METAL, .78), skin = paint(0xb8abd6, PLAIN, .3, 0xcabfe2), lips = paint(0x7d6f9c, PLAIN, .3), linen = paint(0x5d566e, PLAIN, .1, 0x776e8b, 'woven'), white = paint(0xc2b8a2, PLAIN, .1, 0xd8d0be, 'woven'), sash = dyed(paint(0xa98a58, PLAIN, .12, 0xc2a472, 'woven'))
const light = paint(0xffe9a6, LAMP), glow = paint(0xffffff, TONE), glass = paint(0xe6f3ff, GEM, .98), silk = cloth(0xffffff), mirror = paint(0xeaf2ff, METAL, .99, undefined, 'light'), pane = paint(0x8390aa, GEM, .98), jewel = paint(0xffffff, 2, .9, undefined, 'crystal'), flame = paint(0xffc963, LAMP), dim = paint(0x3d3548, PLAIN, .05, undefined, 'woven')

/** A ring of gold around something round. */
const ring = (f: Forge, spot: Vec, r: number, tall = .022, { wide = 1, round = 12, turn = [0, 0, 0] as Vec, look = gold }: { wide?: number; round?: number; turn?: Vec; look?: Paint } = {}) => f.turned(look, spot, f.far ? [[r + tall * .3, 0], [r + tall * .3, tall]] : [[r * .96, 0], [r + tall * .32, tall * .3], [r + tall * .32, tall * .7], [r * .96, tall]], { round, wide, turn })
/** A jewel in its setting. */
const brooch = (f: Forge, spot: Vec, r: number, look: Paint, turn: Vec = AHEAD) => f.at(spot, turn, () => f.turned(gold, [0, 0, 0], [[r * 1.3, 0], [r * 1.42, r * .3], [r, r * .55]], { round: 9 }).ball(look, [0, r * .3, 0], [r, r * .62, r], { round: 9, from: .5 }))
/** The head of somebody who has seldom had to frown. */
const face = (f: Forge) => {
  f.on(HEAD).rod(skin, [-.012, -.08, 0], .05, .043, .12, { round: 8, open: true }).turned(skin, [.004, .13, 0], [[0, -.12], [.034, -.113], [.058, -.08], [.076, -.032], [.086, .02], [.086, .075], [.066, .12], [.034, .141], [0, .146]], { round: 12, wide: .9, crease: 9 })
    .both(() => f.block(light, [.0815, .143, .033], [.012, .0125, .028], { turn: [-.38, 0, -.04], edge: 0 }))
    .fine(() => f.block(skin, [.092, .122, 0], [.024, .062, .021], { taper: [.3, .55], lean: [-.012, 0], edge: 0 }).block(lips, [.077, .072, 0], [.012, .009, .034], { edge: 0 }).both(() => f.block(skin, [.078, .164, .034], [.022, .013, .05], { turn: [-.35, 0, -.08], edge: 0 }).block(skin, [-.004, .13, .077], [.03, .048, .014], { edge: 0, turn: [.2, .1, 0] })))
}
const helm = (f: Forge, look = tint) => f.on(HEAD).both(() => f.husk(look, [-.012, .138, 0], [.115, .158, .1], { along: [-1, .5], down: [0, 1.95], cells: [6, 4] }).middle(() => f.husk(gold, [-.012, .138, 0], [.121, .165, .106], { along: [.4, .53], down: [0, 1.95], cells: [2, 6] })))
const cowl = (f: Forge, look: Paint, trim: Paint) => f.on(HEAD).both(() => f.husk(look, [-.032, .115, 0], [.16, .195, .142], { along: [-1, .6], down: [0, 2.15], cells: [6, 5], lining: dim }).middle(() => f.husk(trim, [-.032, .115, 0], [.168, .204, .149], { along: [.52, .63], down: [0, 2.15], cells: [2, 7] }))).bent(look, [[-.1, .2, 0], [-.2, .2, 0], [-.27, .08, 0]], [.1, .06, .008], { round: 7 })
const halo = (f: Forge, r = .19, look = glow, thick = .011) => f.on(HEAD).middle(() => f.hoop(look, [-.09, .2, 0], r, thick, { turn: [0, Math.PI / 2 - .12, 0], round: 22 }))

/** Slender people in light armour. */
const being = (f: Forge, build: Biped, { w = 1, pads = true, chest = ivory, sleeve = linen, collar = tint, bare = false, robed = false, thin = robed }: { w?: number; pads?: boolean; chest?: Paint; sleeve?: Paint; collar?: Paint; bare?: boolean; /** Cloth lies over the breast and the legs, so nobody sees what is below. */ robed?: boolean; /** Thighs that keep within a skirt. */ thin?: boolean } = {}) => {
  const { thigh, shin, arm, fore, ankle } = lengths(build)
  f.on(HIPS).block(linen, [0, -.01, 0], [.17 * w, .17, .23 * w], { edge: .3 }); ring(f, [0, .066, 0], .136 * w, .05, { wide: 1.18, round: 14 }); f.middle(() => brooch(f, [.142 * w, .09, 0], .026, jewel))
  // A breastplate that follows the ribs, and a broad collar over it that everybody can see from above.
  f.on(CHEST).turned(linen, [0, -.04, 0], [[.12 * w, 0], [.107 * w, .08], [.124 * w, .18]], { round: 10, wide: 1.2 }).turned(chest, [0, .1, 0], [[.12 * w, 0], [.14 * w, .06], [.16 * w, .15], [.154 * w, .23], [.118 * w, .3], [.07 * w, .34]], { round: 14, wide: 1.24, crease: 9 })
    .turned(collar, [-.004, .335, 0], [[.17 * w, 0], [.166 * w, .02], [.112 * w, .082], [.068 * w, .112]], { round: 14, wide: 1.24, crease: 9 })
  if (!robed) {
    ring(f, [-.004, .325, 0], .172 * w, .02, { wide: 1.24, round: 14 })
    f.middle(() => { ring(f, [0, .095, 0], .124 * w, .024, { wide: 1.22, round: 14 }); brooch(f, [.142 * w, .262, 0], .034, glow) })
      .fine(() => f.both(() => f.bent(gold, [[.158 * w, .262, .03 * w], [.151 * w, .285, .08 * w], [.13 * w, .325, .125 * w]], .008, { round: 4, open: true })).block(gold, [.146 * w, .172, 0], [.014, .1, .02], { edge: 0, turn: [0, -.12, 0], taper: [1, .4] }))
  }
  face(f)
  f.both(s => {
    f.on(LEG[s]).bent(linen, [[0, .02, 0], [.012, -thigh * .5, 0], [0, -thigh, 0]], thin ? .05 : [.066 * w, .077 * w, .054 * w], { round: 8, open: true })
    f.on(SHIN[s]).turned(ivory, [0, -shin * .94, 0], [[.043 * w, 0], [.047 * w, shin * .1], [.071 * w, shin * .6], [.06 * w, shin * .92]], { round: 9, crease: 9 }).ball(tint, [.022 * w, .004, 0], [.05 * w, .066, .054 * w], { round: 8 }).middle(() => ring(f, [0, -shin * .93, 0], .046 * w, .022, { round: 8 })).fine(() => f.block(gold, [.061 * w, -shin * .42, 0], [.016, shin * .46, .02], { edge: 0, turn: [0, -.1, 0] }))
    f.on(FOOT[s]).ball(ivory, [.03, -ankle + .004, 0], [.132, ankle * 1.02, .054], { round: 10, from: .5 }).middle(() => f.rod(gold, [.128, -ankle + .02, 0], .024, .002, .062, { turn: [0, -Math.PI / 2 + .22, 0], round: 6, open: true }))
    f.on(ARM[s]).bent(bare ? skin : sleeve, [[0, .01, 0], [.008, -arm * .5, 0], [0, -arm, 0]], [.055 * w, .055 * w, .042 * w], { round: 8, open: true })
    if (pads) { f.ball(tint, [0, .006, -.006], [.098 * w, .112 * w, .1 * w], { round: 11, from: .34 }).ball(team(0xffffff, .5), [0, .026, -.012], [.102 * w, .112 * w, .103 * w], { round: 11, from: .6 }); ring(f, [0, -.052 * w, -.006], .09 * w, .02, { round: 11 }); f.fine(() => f.bent(gold, [[.094 * w, .06 * w, -.012], [.062 * w, .118 * w, -.012], [0, .142 * w, -.012], [-.062 * w, .118 * w, -.012], [-.094 * w, .06 * w, -.012]], .009, { round: 4, open: true })) }
    f.on(HAND[s]).bent(bare ? skin : sleeve, [[0, .01, 0], [.006, -fore * .4, 0], [0, -fore * .9, 0]], [.043 * w, .046 * w, .031 * w], { round: 8, open: true }).turned(ivory, [0, -fore * .84, 0], [[.04 * w, 0], [.044 * w, .02], [.057 * w, fore * .44], [.051 * w, fore * .5]], { round: 9, crease: 9 }).middle(() => { ring(f, [0, -fore * .86, 0], .041 * w, .022, { round: 9 }); ring(f, [0, -fore * .4, 0], .055 * w, .022, { round: 9 }) })
    fistOf(f, skin, -fore * .97, .8 * w)
  })
}
const archerB: Biped = { carry: 'bow', hip: 1.02, thigh: .5, shin: .48, feet: [.15, .16], shoulder: [0, .4, .22], stride: 2.4 }
const archer: Model = {
  rig: biped(archerB), leaving: 'light', muzzle: [[OFF, [.1, .02, 0]]],
  build(f) {
    being(f, archerB, { thin: true }); cowl(f, silk, gold); robe(f, archerB, silk, gold, { w: .92, long: 0 }); cape(f, silk, gold, { wide: .36, long: .74 })
    // A bow taller than the arm is long; string and arrow are light.
    f.on(OFF).bent(gold, [[-.2, .82, 0], [-.12, .72, 0], [-.01, .55, 0], [.07, .34, 0], [.05, .13, 0], [.045, 0, 0], [.05, -.13, 0], [.07, -.34, 0], [-.01, -.55, 0], [-.12, -.72, 0], [-.2, -.82, 0]], [.006, .018, .027, .033, .03, .034, .03, .033, .027, .018, .006], { round: 6 }).rod(strap, [.046, -.08, 0], .036, .036, .16, { round: 7, open: true })
      .middle(() => { for (const s of [1, -1]) f.bent(glow, [[-.2, .8 * s, 0], [-.2, .02 * s, 0]], .007, { round: 4, open: true }).plate(tint, [0, 0, 0], [[.075, .14 * s], [.135, .3 * s], [.085, .52 * s], [-.03, .68 * s], [.045, .42 * s], [.06, .26 * s]], .026, { sharp: true }).gem(glass, [.1, .27 * s, 0], .026, .1 * s, {}) })
    f.on(PROP).pipe(glow, [-.02, 0, 0], .012, .012, .72, 5).rod(glow, [.68, 0, 0], .032, 0, .12, { turn: AHEAD, round: 5 }).fine(() => { for (const a of [0, 2.1, 4.2]) f.plate(silk, [.0, 0, 0], [[-.03, .01], [.1, .01], [.05, .04], [-.05, .045]], .006, { turn: [0, 0, a], edge: 0 }) })
    // The quiver, full of feathered shafts.
    f.on(PACK).at([-.06, -.14, .08], [0, .2, .3], () => { f.rod(strap, [0, 0, 0], .05, .066, .42, { round: 9, open: 'foot' }); ring(f, [0, .4, 0], .066, .03, { round: 9 }); ring(f, [0, .03, 0], .053, .03, { round: 9 }); f.fine(() => { for (let k = 0; k < 4; k++) { const a = k * 1.7; f.rod(ivory, [Math.cos(a) * .035, .3, Math.sin(a) * .035], .007, .007, .28, { round: 4, open: true }).plate(silk, [Math.cos(a) * .035, .5, Math.sin(a) * .035], [[-.024, 0], [.024, 0], [.018, .09], [-.018, .09]], .006, { edge: 0, turn: [a, 0, 0] }) } }) }); f.on(CHEST).fine(() => f.bent(strap, [[.09, .42, -.16], [.165, .27, -.04], [.13, .1, .13]], .02, { round: 5, flat: .4, open: true }))
    f.only({ gear: 1 }, () => { f.on(HEAD).both(() => f.plate(gold, [-.05, .22, .118], [[-.12, -.02], [.07, -.03], [.02, .04], [-.12, .17], [-.08, .05]], .02)) }).only({ gear: 2 }, () => halo(f, .2))
  },
}
const mirrorB: Biped = { carry: 'spear', hip: 1, feet: [.18, .16], shoulder: [0, .42, .26], wide: .14, stride: 2.3, size: 1.02, flat: .3 }
const mirrorM: Model = {
  rig: biped(mirrorB), leaving: 'light', shield: [OFF, [.05, 0, 0], .5, 1.24], edge: [[PROP, [.7, 0, 0], [1.3, 0, 0]]],
  build(f) {
    being(f, mirrorB, { w: 1.12, chest: gold, thin: true }); helm(f); halo(f); robe(f, mirrorB, silk, gold, { w: 1.02, long: .5 }); f.on(HEAD).plate(silk, [-.03, .27, 0], [[.1, -.01], [.075, .05], [0, .085], [-.1, .06], [-.17, -.02], [-.18, -.13], [-.12, -.06], [-.06, .0]], .022, { edge: 0 })
    // An oval mirror in a golden frame, with leaves all around it.
    const oval = (a: number, b: number, many = f.far ? 10 : 18): Point2[] => Array.from({ length: many }, (_, k) => { const q = k / many * Math.PI * 2; return [Math.cos(q) * a, Math.sin(q) * b] })
    f.on(OFF).at([.06, 0, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(gold, [0, 0, 0], oval(.47, .63), .07, { edge: .4 }).plate(mirror, [0, 0, -.038], oval(.42, .575), .03, { edge: 0 }).middle(() => { f.plate(team(0xffffff, .7), [0, 0, -.058], [[-.12, 0], [-.03, -.05], [0, -.24], [.03, -.05], [.12, 0], [.03, .05], [0, .24], [-.03, .05]], .026); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; brooch(f, [Math.cos(a) * .445, Math.sin(a) * .6, -.03], .024, glow, [0, 0, -Math.PI / 2]) } })
      f.middle(() => { for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * Math.PI * 2; f.plate(tint, [Math.cos(a) * .455, Math.sin(a) * .615, 0], [[-.055, -.02], [.055, -.02], [.03, .035], [0, k % 2 ? .06 : .09], [-.03, .035]], .034, { turn: [0, Math.atan2(Math.sin(a) * .455, Math.cos(a) * .615) - Math.PI / 2, 0], edge: 0 }) } })
      f.fine(() => { f.bent(gold, [[-.3, -.36, .04], [0, 0, .1], [.3, .36, .04]], .022, { round: 5, open: true }).bent(gold, [[.3, -.36, .04], [0, 0, .1], [-.3, .36, .04]], .022, { round: 5, open: true }).rod(strap, [0, -.09, .13], .026, .026, .18, { round: 6 }) })
      f.only({ gear: 2 }, () => { for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; f.plate(gold, [Math.cos(a) * .52, Math.sin(a) * .68, 0], [[-.04, 0], [.04, 0], [0, .16]], .03, { turn: [0, a - Math.PI / 2, 0] }) } })
    })
    f.on(PROP).pipe(ivory, [-.55, 0, 0], .019, .019, 1.24, 7).middle(() => { for (const x of [-.56, -.1, .1, .52]) ring(f, [x, 0, 0], .021, .05, { round: 7, turn: AHEAD }) }).plate(glass, [.72, 0, 0], [[0, -.045], [.14, -.07], [.58, 0], [.14, .07], [0, .045]], .034, { sharp: true }).plate(gold, [.7, 0, 0], [[-.06, 0], [.02, -.05], [.1, -.15], [.09, -.04], [.16, 0], [.09, .04], [.1, .15], [.02, .05]], .04).fine(() => f.rod(silk, [.6, -.13, 0], .036, .012, .13, { round: 7, open: true }))
  },
}
const monkB: Biped = { carry: 'palms', hip: 1, feet: [.15, .08], shoulder: [0, .4, .22], stride: 2.1, lean: .06 }
const monk: Model = {
  rig: biped(monkB), leaving: 'light', muzzle: [[PROP, [.2, 0, 0]]],
  build(f) {
    being(f, monkB, { pads: false, collar: silk, sleeve: silk, robed: true }); robe(f, monkB, silk, gold, { w: 1.06, long: .9 })
    // A coat laid across, a sash over one shoulder, and sleeves as wide as those of a judge.
    f.on(CHEST).gown(silk, [0, 0, 0], [[.17, -.02], [.172, .16], [.19, .3], [.13, .4], [.085, .46]], { folds: 8, deep: .006, wide: 1.2 }).bent(sash, [[-.12, .4, -.12], [.03, .455, -.13], [.17, .33, -.08], [.2, .17, .04], [.16, .0, .17], [.02, -.06, .22]], [.045, .055, .06, .06, .055, .04], { round: 6, flat: .42 }).middle(() => f.bent(white, [[.09, .47, -.07], [.165, .34, .0], [.185, .14, -.06]], .022, { round: 5, open: true }).bent(white, [[.09, .47, .07], [.165, .34, .0]], .022, { round: 5, open: true }))
    f.on(HIPS).middle(() => f.hanging(sash, [.17, .04, .14], .09, .46, { folds: 1, deep: .012, flare: 1.35, hem: gold })); f.both(s => { f.on(ARM[s]).turned(silk, [0, -.27, 0], [[.082, 0], [.088, .12], [.084, .22], [.066, .29], [.03, .33], [0, .335]], { round: 9, crease: 9 }); f.on(HAND[s]).gown(silk, [0, 0, 0], [[.135, -.3], [.088, -.06], [.07, .05]], { folds: 6, deep: .01, hem: gold }) })
    // Behind the back turn eight beads; the head is shaved, with a band around it.
    f.on(HEAD); ring(f, [-.0, .178, 0], .092, .024, { round: 12, wide: .92, turn: [0, .1, 0] }); f.fine(() => { brooch(f, [.088, .196, 0], .013, jewel); for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.6; f.on(CHEST).ball(gold, [.03 + Math.cos(a) * .15, .37 - Math.cos(a) * .1, Math.sin(a) * .135], [.017, .017, .017], { round: 5 }) } })
    f.on(PROP).ball(glow, [0, 0, 0], [.085, .085, .085], { round: 11 }).middle(() => f.hoop(gold, [0, 0, 0], .15, .009, { turn: [0, 1.2, .4], round: 18 })); f.on(PACK).hoop(gold, [-.12, .22, 0], .34, .013, { turn: [0, Math.PI / 2, 0], round: 24 }); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; f.ball(k % 2 ? ivory : glow, [-.12, .22 + Math.sin(a) * .34, Math.cos(a) * .34], [.043, .043, .043], { round: 8 }) }
    f.only({ gear: 1 }, () => f.on(HEAD).plate(gold, [.02, .24, 0], [[-.07, 0], [.05, -.03], [.02, .04], [-.03, .13]], .02)).only({ gear: 2 }, () => { f.on(PACK).hoop(glow, [-.13, .22, 0], .44, .01, { turn: [0, Math.PI / 2, 0], round: 26 }) })
  },
}
const dancerB: Biped = { carry: 'dual', hip: 1.04, thigh: .51, shin: .49, feet: [.17, .2], shoulder: [0, .4, .21], stride: 2.9, lift: .3, lean: .3, bob: .05 }
const dancer: Model = {
  rig: biped(dancerB), leaving: 'light', edge: [[PROP, [.14, 0, 0], [.98, 0, 0]], [OFF, [.14, 0, 0], [.98, 0, 0]]],
  build(f) {
    being(f, dancerB, { w: .94, bare: true }); helm(f, ivory)
    // A long plait, a crest, ribbons from the shoulders, and a skirt slit on both sides.
    f.on(HEAD).middle(() => f.bent(silk, [[-.1, .25, 0], [-.2, .3, .01], [-.32, .27, .02], [-.44, .17, -.01], [-.56, .11, -.03], [-.7, .15, .03]], [.045, .058, .056, .046, .032, .006], { round: 7, flat: .62 })).plate(gold, [.05, .25, 0], [[-.11, .01], [.05, -.02], [.03, .05], [-.03, .16], [-.05, .06]], .02)
    f.on(HIPS).gown(silk, [0, 0, 0], [[.2, -.17], [.166, -.05], [.138, .08]], { folds: 8, deep: .014, wide: 1.3, hem: gold }).middle(() => f.hanging(sash, [-.15, .06, .0], .14, .6, { folds: 2, deep: .022, flare: 1.6, bow: .03, hem: gold, turn: [0, -.13, 0] })); f.both(s => f.on(LEG[s]).at([.0, .02, .075], [Math.PI / 2, 0, -.06], () => f.hanging(silk, [0, 0, 0], .16, .5, { folds: 2, deep: .016, flare: 1.35, ragged: .3 })))
    f.on(PACK).both(() => f.bent(silk, [[.0, .14, .12], [-.1, .13, .17], [-.22, .02, .2], [-.31, -.14, .18], [-.42, -.29, .16], [-.52, -.38, .2], [-.64, -.42, .25]], [.022, .042, .05, .05, .046, .034, .006], { round: 6, flat: .2 }))
    for (const b of [PROP, OFF]) { f.on(b).pipe(strap, [-.12, 0, 0], .02, .02, .2, 7).ball(gold, [-.13, 0, 0], [.03, .03, .03], { round: 7 }).plate(gold, [.1, 0, 0], [[-.02, -.09], [.03, -.05], [.05, 0], [.03, .05], [-.02, .09], [-.01, 0]], .034).plate(pane, [.12, 0, 0], [[0, -.034], [.28, -.052], [.52, -.058], [.74, -.02], [.89, .065], [.7, .054], [.48, .036], [0, .034]], .022, { sharp: true }).plate(glow, [.12, 0, 0], [[.0, -.014], [.3, -.026], [.52, -.03], [.72, .0], [.84, .05], [.68, .032], [.48, .012], [.0, .012]], .03, { edge: 0 }).only({ gear: 2 }, () => f.plate(glass, [-.13, 0, 0], [[0, -.02], [-.26, 0], [0, .02]], .02, { sharp: true })) }
    f.only({ gear: 1 }, () => f.both(s => { f.on(LEG[s]); ring(f, [0, -.3, 0], .084, .07, { round: 9 }) }))
  },
}
const discusB: Biped = { carry: 'discus', hip: 1.02, thigh: .5, shin: .48, feet: [.19, .16], shoulder: [0, .42, .25], stride: 2.3 }
const discus: Model = {
  rig: biped(discusB), leaving: 'light', muzzle: [[PROP, [.1, 0, 0]]],
  build(f) {
    being(f, discusB, { w: 1.06, bare: true }); helm(f); halo(f); f.on(CHEST).bent(sash, [[-.13, .36, .14], [.05, .44, .15], [.18, .3, .08], [.2, .16, -.04], [.14, .0, -.17], [-.02, -.05, -.21]], [.04, .055, .06, .06, .05, .04], { round: 6, flat: .42 })
    // A kilt like that of an athlete, with straps over it.
    f.on(HIPS).gown(silk, [0, 0, 0], [[.262, -.31], [.21, -.13], [.15, .08]], { folds: 10, deep: .02, wide: 1.28, hem: gold }).middle(() => { for (const z of [-.09, 0, .09]) f.hanging(strap, [.17 - Math.abs(z) * .25, .05, z], .05, .24, { folds: 1, deep: .006, flare: 1.1, hem: gold, turn: [0, .22, 0] }) })
    f.on(PROP).hoop(gold, [.1, 0, 0], .22, .021, { round: 22, tall: .8 }).hoop(glow, [.1, 0, 0], .285, .016, { round: 26, tall: .5 }).middle(() => { for (let k = 0; k < 3; k++) f.at([.1, 0, 0], [k * Math.PI / 3, 0, 0], () => f.plate(ivory, [0, 0, 0], [[-.215, -.012], [0, -.026], [.215, -.012], [.215, .012], [0, .026], [-.215, .012]], .018, { edge: 0, turn: [0, 0, Math.PI / 2] })); f.turned(gold, [.1, -.022, 0], [[0, 0], [.055, .004], [.06, .022], [.055, .04], [0, .044]], { round: 10 }) }).only({ gear: 1 }, () => { for (let k = 0; k < 6; k++) f.at([.1, 0, 0], [k * Math.PI / 3, 0, 0], () => f.plate(glass, [.3, 0, 0], [[0, -.03], [.1, 0], [0, .03]], .02, { turn: [0, 0, Math.PI / 2] })) })
    f.on(PACK).both(() => f.hoop(gold, [-.12, .04, .1], .16, .015, { turn: [.3, Math.PI / 2, 0], round: 18 }).fine(() => f.block(strap, [-.07, .04, .06], [.08, .05, .16], { edge: .2 }))).only({ gear: 2 }, () => f.both(() => f.hoop(glow, [-.13, .04, .1], .2, .01, { turn: [.3, Math.PI / 2, 0], round: 18 })))
  },
}
const prism: Model = {
  rig: tank({ turret: [-.05, .86, 0], barrel: [.1, .42, 0], hover: .34, kick: .06, flat: .7, middle: 1 }), leaving: 'light', muzzle: [[BARREL, [.72, 0, 0]]],
  build(f) {
    // A chariot that needs no wheels, and a prism that needs no barrel. The hull is a leaf: a golden keel with shells of ivory on it.
    f.on(HULL).ball(gold, [0, .24, 0], [1.26, .17, .8], { round: 20 }).both(() => {
      f.husk(ivory, [0, .24, 0], [1.24, .33, .79], { along: [-.96, -.3], down: [.05, 1.3], cells: [4, 4] }).husk(tint, [0, .24, 0], [1.25, .345, .8], { along: [-.27, .3], down: [.05, 1.36], cells: [4, 4] }).husk(ivory, [0, .24, 0], [1.24, .33, .79], { along: [.33, .97], down: [.05, 1.3], cells: [4, 4] })
      f.bent(gold, [[1.0, .3, .34], [.72, .34, .72], [.25, .42, .95], [-.3, .48, 1.0], [-.8, .56, .94], [-1.18, .76, .72]], [.02, .05, .066, .068, .05, .012], { round: 7 }).middle(() => f.plate(silk, [-.18, .5, .97], [[.5, -.02], [.1, .1], [-.5, .3], [-.86, .3], [-.62, .06], [-.3, -.02]], .028, { turn: [.1, 0, -.12] }))
      f.ball(glow, [-.5, .12, .72], [.28, .05, .15], { round: 10 }).fine(() => { f.bent(gold, [[.3, .32, .74], [.28, .4, .94]], .026, { round: 5, open: true }).bent(gold, [[-.52, .3, .7], [-.54, .5, .97]], .026, { round: 5, open: true }); brooch(f, [.98, .3, .27], .035, jewel, [-.5, -1.2, 0]) })
    }).turned(team(), [0, .47, 0], [[.76, -.01], [.72, .055], [.42, .125]], { round: 18, wide: .74 }).turned(gold, [0, .56, 0], [[.42, 0], [.43, .05], [.34, .08], [.3, .22], [.35, .26], [0, .27]], { round: 14 })
      .plate(gold, [1.1, .3, 0], [[-.22, -.04], [.1, -.02], [.24, .14], [.2, .34], [.12, .24], [.06, .12], [-.2, .08]], .06).middle(() => f.ball(jewel, [1.27, .56, 0], [.035, .05, .035], { round: 8 }).plate(ivory, [1.08, .33, 0], [[-.28, 0], [.02, .03], [.1, .18], [-.04, .12]], .1)).block(glow, [1.17, .27, 0], [.07, .04, .22], { edge: .3 })
    f.on(TURRET).both(() => { f.bent(gold, [[-.2, -.1, .2], [-.16, .06, .36], [-.1, .24, .44], [.0, .44, .41], [.1, .6, .28], [.2, .72, .12]], [.055, .056, .05, .044, .034, .01], { round: 7 }).fine(() => f.plate(tint, [-.12, .2, .455], [[-.08, -.16], [.04, -.1], [.12, .14], [.1, .2], [-.04, .06]], .03, { turn: [.1, 0, .1] })) })
    f.on(BARREL).gem(glass, [.06, -.36, 0], .22, .86, { sides: 7, tip: .5, foot: .46 }).middle(() => f.gem(glow, [.06, -.2, 0], .09, .5, { tip: .5, foot: .5 })); f.hoop(gold, [.06, .04, 0], .31, .02, { round: 22 }).fine(() => { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; f.block(gold, [.06 + Math.cos(a) * .26, .04, Math.sin(a) * .26], [.1, .016, .02], { turn: [a, 0, 0], edge: 0 }) } }).rod(glass, [.34, 0, 0], .066, .016, .34, { turn: AHEAD, round: 6 }); f.middle(() => ring(f, [.33, 0, 0], .064, .04, { round: 8, turn: AHEAD }))
    f.on(DISH).both(() => f.gem(glass, [0, .1, .62], .055, .24, { foot: .5, tip: .5 })).only({ gear: 1 }, () => f.both(() => f.gem(glow, [.62, .1, 0], .05, .2, { foot: .5, tip: .5 }))); f.only({ gear: 2 }, () => { f.on(HULL).both(() => { for (let k = 0; k < 3; k++) f.plate(gold, [-.5 - k * .2, .56 + k * .08, .86 - k * .08], [[-.1, 0], [.06, 0], [-.16, .3]], .03) }) })
  },
}
const beaconB: Biped = { carry: 'palms', hip: 1.02, thigh: .5, shin: .48, ankle: .1, wide: .17, waist: .12, shoulder: [0, .5, .3], neck: [0, .62, 0], arm: .4, fore: .46, feet: [.2, .08], stride: 1.9, lift: .2, bob: .02, lean: .02, size: 3.0, flat: .34 }
const beacon: Model = {
  rig: biped(beaconB), leaving: 'light', muzzle: [[HEAD, [.12, .22, 0]]],
  build(f) {
    const { thigh, shin, arm, fore } = lengths(beaconB), stone = paint(0xb8aa8c, PLAIN, .2, 0xd2c5aa, 'stone')
    // A lighthouse that learnt to walk: its skirt is the rock, its breast the tower, its head the lamp.
    f.on(HIPS).gown(silk, [0, 0, 0], [[.3, -.3], [.26, -.12], [.2, .06]], { folds: 11, deep: .016, wide: 1.16 }); ring(f, [0, .04, 0], .205, .05, { wide: 1.08, round: 18 }); f.middle(() => f.hanging(sash, [.25, .05, 0], .15, .38, { folds: 2, deep: .012, flare: 1.2, hem: gold, turn: [0, .3, 0] }))
    f.both(s => {
      f.on(LEG[s]).turned(ivory, [0, -thigh, 0], [[.06, 0], [.1, thigh * .5], [.115, thigh * .8], [.07, thigh]], { round: 10, crease: 9 }).gown(silk, [-.01, 0, .02], [[.185, -thigh * .86], [.15, -thigh * .4], [.125, -.08], [.06, .05]], { folds: 7, deep: .014, hem: gold })
      f.on(SHIN[s]).ball(gold, [.01, 0, 0], [.078, .085, .078], { round: 9 }).turned(stone, [0, -shin, 0], [[.075, 0], [.07, shin * .12], [.054, shin * .32], [.086, shin * .72], [.055, shin]], { round: 10, crease: 9 }).middle(() => { ring(f, [0, -shin * .62, 0], .068, .03, { round: 10 }); ring(f, [0, -shin * .93, 0], .072, .03, { round: 10 }) }).fine(() => f.block(gold, [.076, -shin * .32, 0], [.02, .16, .03], { edge: .2 }))
      f.on(FOOT[s]).turned(gold, [.02, -.1, 0], [[.17, 0], [.172, .02], [.135, .05], [.06, .1]], { round: 12 })
    })
    f.on(CHEST).turned(stone, [0, -.03, 0], [[.19, 0], [.215, .1], [.25, .22], [.29, .37], [.305, .45], [.2, .56], [.12, .62]], { round: 18, crease: 9 }); ring(f, [0, -.02, 0], .2, .03, { round: 18 }); f.turned(team(), [0, .14, 0], [[.236, 0], [.27, .1], [.262, .102]], { round: 18 }).turned(gold, [0, .4, 0], [[.3, 0], [.345, .025], [.345, .05], [.28, .06]], { round: 18 })
      .middle(() => {
        // Around it runs a gallery with a rail, below that are lit windows with arches over them.
        f.hoop(gold, [0, .515, 0], .33, .009, { round: 20 }); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + .3; f.rod(gold, [Math.cos(a) * .33, .44, Math.sin(a) * .33], .008, .008, .08, { round: 4, open: true }) }
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; f.at([Math.cos(a) * .283, .315, Math.sin(a) * .283], [a, .16, 0], () => { f.block(dim, [0, 0, 0], [.02, .12, .07], { edge: 0 }).block(k ? flame : glow, [.008, -.006, 0], [.012, .085, .036], { edge: 0 }).fine(() => f.bent(gold, [[.01, -.06, -.042], [.012, .03, -.042], [.014, .074, 0], [.012, .03, .042], [.01, -.06, .042]], .009, { round: 4, open: true })) }) }
      }).fine(() => { for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * Math.PI * 2; f.block(stone, [Math.cos(a) * .24, .06, Math.sin(a) * .24], [.07, .22, .05], { turn: [a, .16, 0], taper: [.5, .8], edge: .2 }) } })
    f.on(HEAD).turned(stone, [0, -.06, 0], [[.13, 0], [.19, .06], [.19, .09], [.12, .1]], { round: 14 }).ball(glow, [0, .2, 0], [.095, .135, .095], { round: 12 }).middle(() => f.hoop(gold, [0, .2, 0], .115, .009, { round: 14 })); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.rod(gold, [Math.cos(a) * .15, .02, Math.sin(a) * .15], .013, .013, .36, { round: 5, open: true }) } f.turned(tint, [0, .37, 0], [[.2, 0], [.21, .015], [.19, .05], [.13, .12], [.05, .17], [.03, .2]], { round: 14, crease: 1.1 }).rod(gold, [0, .56, 0], .022, 0, .16, { round: 6 }).middle(() => { f.ball(gold, [0, .575, 0], [.036, .03, .036], { round: 8 }).hoop(glow, [0, .24, 0], .34, .011, { turn: [0, .18, 0], round: 26 }); f.hoop(gold, [0, .24, 0], .42, .009, { turn: [0, -.24, .1], round: 28 }) })
    f.both(s => { f.on(ARM[s]).ball(tint, [0, .01, 0], [.112, .118, .112], { round: 11, from: .3 }).ball(team(), [0, .025, 0], [.115, .12, .115], { round: 11, from: .64 }).turned(stone, [0, -arm, 0], [[.045, 0], [.066, arm * .6], [.05, arm]], { round: 9 }); ring(f, [0, -.055, 0], .104, .022, { round: 11 }); f.on(HAND[s]).gown(silk, [0, 0, 0], [[.15, -fore * .84], [.09, -fore * .3], [.06, .04]], { folds: 7, deep: .012, hem: gold }).bent(skin, [[0, -fore * .5, 0], [0, -fore * .95, 0]], [.05, .036], { round: 7, open: true }); fistOf(f, skin, -fore * .97, .95) }); cape(f, silk, gold, { wide: .62, long: 1.0, out: .2 })
    f.only({ gear: 1 }, () => { f.on(CHEST).both(() => f.plate(gold, [-.06, .42, .26], [[-.14, 0], [.12, 0], [-.1, .24]], .03, { turn: [0, 0, .5] })) }).only({ gear: 2 }, () => { f.on(HEAD).hoop(gold, [0, .24, 0], .5, .012, { turn: [0, Math.PI / 2, 0], round: 30 }) })
  },
}
const kindlerB: Biped = { carry: 'lamp', hip: 1.0, feet: [.14, .08], shoulder: [0, .4, .22], stride: 2.0, lean: .1, size: 1.02 }
const kindler: Model = {
  rig: biped(kindlerB), leaving: 'light', muzzle: [[PROP, [.9, -.3, 0]]],
  build(f) {
    being(f, kindlerB, { pads: false, collar: silk, sleeve: white, robed: true }); cowl(f, silk, gold); robe(f, kindlerB, white, gold, { w: 1.06, long: .92 }); cape(f, silk, gold, { wide: .44, long: .98, out: .085 })
    f.on(CHEST).gown(white, [0, 0, 0], [[.17, -.02], [.17, .16], [.182, .3], [.12, .42]], { folds: 8, deep: .006, wide: 1.2 }).turned(silk, [-.006, .3, 0], [[.225, 0], [.2, .07], [.12, .15], [.08, .17]], { round: 12, wide: 1.12 }); ring(f, [-.006, .292, 0], .226, .018, { wide: 1.12, round: 14 })
    // A stole hangs down in front, and the sleeves are wide.
    f.on(HIPS).middle(() => f.hanging(sash, [.205, .3, 0], .11, .78, { folds: 1, deep: .012, flare: 1.25, hem: gold, turn: [0, .06, 0] })); f.both(s => { f.on(ARM[s]).turned(white, [0, -.27, 0], [[.078, 0], [.084, .12], [.08, .22], [.063, .29], [.03, .325], [0, .33]], { round: 9, crease: 9 }); f.on(HAND[s]).gown(white, [0, 0, 0], [[.122, -.29], [.08, -.06], [.066, .05]], { folds: 6, deep: .01, hem: gold }) })
    // A crook with a lantern hanging from it.
    f.on(PROP).pipe(strap, [-1.0, 0, 0], .019, .021, 1.86, 7).middle(() => { for (const x of [-1.0, -.1, .1, .8]) ring(f, [x, 0, 0], .022, .06, { round: 7, turn: AHEAD }) }).bent(gold, [[.84, 0, 0], [.96, .03, 0], [1.06, 0, 0], [1.11, -.09, 0], [1.05, -.19, 0], [.97, -.17, 0]], [.022, .024, .024, .021, .016, .006], { round: 6 }).middle(() => f.bent(gold, [[1.02, -.2, 0], [.99, -.25, 0]], .006, { round: 4, open: true })).at([.9, -.3, 0], [0, -Math.PI / 2, 0], () => { f.gem(flame, [0, -.12, 0], .07, .22, { tip: .3, foot: .3 }).turned(gold, [0, .1, 0], [[.12, 0], [.122, .015], [.07, .06], [.03, .09], [.012, .14]], { round: 9 }).turned(gold, [0, -.18, 0], [[.04, 0], [.09, .025], [.105, .05], [.09, .056]], { round: 9 }).middle(() => { for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; f.bent(gold, [[Math.cos(a) * .09, -.13, Math.sin(a) * .09], [Math.cos(a) * .112, -.02, Math.sin(a) * .112], [Math.cos(a) * .1, .11, Math.sin(a) * .1]], .009, { round: 4, open: true }) } }) })
    f.only({ gear: 1 }, () => { f.on(HIPS).both(() => f.ball(flame, [.06, -.1, .2], [.035, .05, .035], { round: 7 }).turned(gold, [.06, -.06, .2], [[.04, 0], [.012, .04]], { round: 7 })) }).only({ gear: 2 }, () => { f.on(PACK); for (let k = 0; k < 5; k++) { const a = (k - 2) * .5 + Math.PI / 2; f.ball(flame, [-.16, .2 + Math.sin(a) * .4, Math.cos(a) * .4], [.032, .046, .032], { round: 7 }) } })
  },
}
/** One feather: a blade with a shaft in the middle. */
const feather = (f: Forge, look: Paint, long: number, wide: number) => f.plate(look, [0, 0, 0], [[-wide * .32, 0], [wide * .3, 0], [wide * .5, long * .45], [wide * .3, long * .84], [-wide * .2, long], [-wide * .56, long * .5]], .016, { edge: 0 }).fine(() => f.block(gold, [-.0, long * .44, 0], [.012, long * .86, .024], { edge: 0, taper: [.4, .6], lean: [-wide * .12, 0] }))
const seraph: Model = {
  rig: flyer({ wing: { at: [-.12, .16, .1], mid: [-.02, 0, .52], beat: .42, often: 1, held: .3 }, tail: [-.12, -.18, 0], head: [.16, .26, 0], pod: [.24, .02, .2] }), leaving: 'light', muzzle: [[HULK, [.4, -.1, 0]]],
  build(f) {
    // Somebody of light with four rows of feathers.
    f.on(HULK).at([0, 0, 0], [0, -.5, 0], () => { f.turned(ivory, [0, -.16, 0], [[.1, 0], [.112, .09], [.145, .2], [.148, .29], [.1, .37], [.05, .4]], { round: 12, wide: 1.2, crease: 9 }).turned(tint, [-.004, .13, 0], [[.158, 0], [.15, .02], [.1, .08], [.06, .11]], { round: 12, wide: 1.2, crease: 9 }); ring(f, [-.004, .12, 0], .16, .02, { wide: 1.2, round: 12 }); ring(f, [0, -.17, 0], .104, .04, { wide: 1.16, round: 12 }); f.middle(() => brooch(f, [.135, .06, 0], .03, glow)).both(() => f.ball(team(), [0, .15, .17], [.075, .07, .06], { round: 9, from: .4 })) })
    f.on(NOSE).at([0, -.1, 0], () => { f.turned(skin, [.0, .13, 0], [[0, -.115], [.034, -.106], [.058, -.07], [.076, -.02], [.082, .04], [.066, .1], [.034, .128], [0, .134]], { round: 11, wide: .9, crease: 9 }).rod(skin, [-.03, -.04, 0], .045, .04, .1, { round: 7, open: true }).both(() => f.husk(white, [-.014, .14, 0], [.108, .15, .094], { along: [-1, .45], down: [0, 1.9], cells: [5, 4] }).block(light, [.078, .142, .031], [.012, .012, .026], { turn: [-.38, 0, -.14], edge: 0 }).fine(() => f.husk(gold, [-.014, .14, 0], [.113, .156, .099], { along: [.36, .47], down: [0, 1.9], cells: [2, 5] }))).fine(() => f.block(skin, [.088, .12, 0], [.022, .056, .02], { taper: [.3, .55], lean: [-.012, 0], edge: 0 }).block(lips, [.072, .072, 0], [.012, .009, .032], { edge: 0 })).hoop(glow, [-.06, .2, 0], .17, .011, { turn: [0, .9, 0], round: 20 }) })
    // A robe that streams behind, and long hair.
    f.on(STERN).bent(silk, [[.04, .1, 0], [-.12, .0, 0], [-.32, -.09, 0], [-.56, -.12, 0], [-.8, -.08, 0], [-.98, -.02, 0]], [.13, .155, .15, .125, .09, .012], { round: 10, flat: .72 }).both(() => f.bent(silk, [[-.16, -.02, .07], [-.42, -.1, .15], [-.66, -.15, .22], [-.88, -.13, .26]], [.06, .068, .05, .008], { round: 6, flat: .4 })); f.on(NOSE).middle(() => f.bent(white, [[-.09, .1, 0], [-.2, .08, 0], [-.32, .01, .01], [-.42, -.02, -.01]], [.06, .055, .036, .005], { round: 6, flat: .6 }))
    f.both(s => { f.on(POD[s]).bent(linen, [[-.18, .1, -.02], [-.02, 0, .04], [.12, -.018, -.05]], [.05, .044, .034], { round: 7, open: true }).turned(tint, [-.02, 0, .04], [[.05, 0], [.046, .09]], { round: 8, turn: [.6, -Math.PI / 2 - .1, 0] }).ball(skin, [.145, -.02, -.07], [.045, .03, .03], { round: 7 }).ball(glow, [.19, -.018, -.095], [.04, .04, .04], { round: 8 }) })
    f.both(s => {
      f.on(PINION[s]).bent(gold, [[0, 0, 0], [.05, .03, .16], [.045, .035, .34], [-.02, 0, .54]], [.034, .038, .034, .028], { round: 7 }); for (let k = 0; k < 4; k++) f.at([-.04, -.006, .06 + k * .14], [0, 0, Math.PI / 2], () => f.at([0, 0, 0], [0, Math.PI / 2 + .1, 0], () => feather(f, k % 2 ? silk : white, .46 + k * .05, .17))); f.middle(() => { for (let k = 0; k < 5; k++) f.at([.015, .02, .04 + k * .112], [0, 0, Math.PI / 2], () => f.at([0, 0, 0], [0, Math.PI / 2 + .06, 0], () => f.plate(k % 2 ? tint : white, [0, 0, 0], [[-.06, 0], [.06, 0], [.045, .17], [-.01, .22], [-.055, .15]], .02, { edge: 0 }))) })
      f.on(PINION_TIP[s]).bent(gold, [[0, 0, 0], [-.01, .012, .14], [-.05, .008, .28], [-.12, 0, .4]], [.029, .025, .018, .006], { round: 6 }); for (let k = 0; k < 4; k++) f.at([-.05 - k * .02, 0, .04 + k * .11], [0, 0, Math.PI / 2], () => f.at([0, 0, 0], [0, Math.PI / 2 - k * .22, 0], () => feather(f, k === 3 ? glow : k % 2 ? silk : white, .62 - k * .02, .15))); f.fine(() => { for (let k = 0; k < 4; k++) f.at([-.0 - k * .024, .016, .03 + k * .09], [0, 0, Math.PI / 2], () => f.at([0, 0, 0], [0, Math.PI / 2 - k * .16, 0], () => f.plate(k % 2 ? tint : white, [0, 0, 0], [[-.05, 0], [.05, 0], [.036, .16], [-.01, .2], [-.045, .14]], .016, { edge: 0 }))) })
    })
    f.only({ gear: 2 }, () => { f.on(NOSE).hoop(gold, [-.06, .1, 0], .22, .01, { turn: [0, .9, 0], round: 20 }) })
  },
}
const sunship: Model = {
  rig: flyer({ tail: [-1.1, .1, 0], head: [1.0, 0, 0], spin: [0, .02, 0], pod: [0, -.3, .9] }), leaving: 'light', muzzle: [[HULK, [.1, -.44, 0]]],
  build(f) {
    // A ring that turns around a small sun. Petals hold the sun, and spokes the ring.
    f.on(HULK).ball(paint(0xffd873, LAMP), [0, .06, 0], [.4, .38, .4], { round: 16 }).hoop(ivory, [0, -.02, 0], 1.18, .14, { round: 32, tall: .62 }).hoop(team(), [0, .075, 0], 1.18, .072, { round: 32, tall: .5 }).turned(gold, [0, -.5, 0], [[.0, -.06], [.05, .0], [.15, .08], [.28, .16], [.31, .24], [.26, .25]], { round: 14, crease: 1.2 })
    for (let k = 0; k < 4; k++) f.at([0, 0, 0], [k * Math.PI / 2 + Math.PI / 4, 0, 0], () => f.plate(ivory, [.74, 0, 0], [[-.34, -.05], [0, -.035], [.36, -.07], [.36, .07], [0, .035], [-.34, .05]], .07, { turn: [0, 0, Math.PI / 2] }).middle(() => f.bent(gold, [[.24, -.34, 0], [.42, -.26, 0], [.5, -.08, 0], [.46, .12, 0], [.36, .26, 0]], [.075, .1, .09, .06, .008], { round: 6, flat: .26 })))
    f.middle(() => { for (let k = 0; k < 12; k++) f.at([0, 0, 0], [k * Math.PI / 6 + .13, 0, 0], () => k % 3 === 1 ? f.block(tint, [1.18, .02, 0], [.34, .2, .22], { edge: .18, taper: [.86, .8] }) : f.block(gold, [1.18, -.01, 0], [.31, .19, .05], { edge: 0, taper: [.8, 1] })) }).fine(() => { for (let k = 0; k < 8; k++) f.at([0, 0, 0], [k * Math.PI / 4 + .26, 0, 0], () => f.block(dim, [1.315, -.02, 0], [.014, .05, .16], { edge: 0 })) })
    f.on(SPIN).hoop(gold, [0, .02, 0], .72, .032, { turn: [0, .34, 0], round: 28 }); for (let k = 0; k < 8; k++) f.at([0, .02, 0], [k * Math.PI / 4, 0, 0], () => f.plate(k % 2 ? gold : glow, [.72, 0, 0], [[0, -.055], [.25, 0], [0, .055]], .028, { turn: [0, 0, Math.PI / 2] }))
    // The prow is a bird that looks ahead, the stern two sails on golden yards.
    f.on(NOSE).plate(ivory, [.1, .02, 0], [[.12, -.07], [.34, .0], [.46, .13], [.62, .15], [.5, .22], [.36, .2], [.22, .1], [0, .14], [-.3, .1], [-.3, -.08]], .1).ball(jewel, [.52, .19, 0], [.02, .02, .056], { round: 7 }).ball(glow, [.3, .08, 0], [.05, .04, .064], { round: 8 }).middle(() => f.both(() => f.plate(gold, [.1, .06, .06], [[.18, -.05], [-.1, .06], [-.38, .1], [-.26, -.06]], .03, { turn: [0, 0, -.25] })))
    f.on(STERN).both(() => f.plate(silk, [-.1, .06, .2], [[0, 0], [-.34, .3], [-.74, .42], [-.92, .34], [-.62, .16], [-.3, -.04]], .024, { turn: [0, 0, .5] }).middle(() => f.at([-.1, .06, .2], [0, 0, .5], () => f.bent(gold, [[.02, -.02, 0], [-.34, .31, 0], [-.76, .44, 0]], [.026, .024, .008], { round: 5 }).fine(() => { for (const [a, b] of [[[-.18, .15], [-.5, .09]], [[-.34, .3], [-.76, .24]]] as const) f.bent(gold, [[a[0], a[1], 0], [b[0], b[1], 0]], .015, { round: 4, open: true }) })))).ball(glow, [-.1, .0, 0], [.15, .07, .11], { round: 9 }); ring(f, [-.02, 0, 0], .13, .05, { round: 10, turn: [0, Math.PI / 2, 0] })
    f.both(s => f.on(POD[s]).ball(ivory, [0, .24, .3], [.23, .1, .1], { round: 10 }).middle(() => f.husk(gold, [0, .24, .3], [.24, .108, .108], { along: [-.2, .1], down: [-1.7, 1.7], cells: [2, 6] })))
    f.only({ gear: 1 }, () => { f.on(HULK); for (let k = 0; k < 8; k++) f.at([0, .02, 0], [k * Math.PI / 4 + .39, 0, 0], () => f.gem(glass, [1.3, -.1, 0], .06, .3, { foot: .5, tip: .5 })) }).only({ gear: 2 }, () => { f.on(SPIN).hoop(glow, [0, .02, 0], .92, .016, { turn: [0, -.5, .2], round: 28 }) })
  },
}
export const RADIANT: Record<string, Model> = { archer, mirror: mirrorM, monk, dancer, discus, prism, beacon, kindler, seraph, sunship }
