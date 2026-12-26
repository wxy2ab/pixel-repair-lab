// The kingdom's own troops: whoever comes out of a tower, follows a hero or is called by a wonder. They wear the blue of their side
// and brass. They grow with their tower: ranks 1 to 3 are its levels 2 to 4, rank 4 is the craft it has taken up. Each craft that
// changes how somebody fights also has a body of its own, `footman:paladin` for instance.
import type { Model } from '../../scene/cast'
import { together } from '../creatures'
import { DWARF, figure, HUMAN } from '../figure'
import type { Kin } from '../kin'
import { ARM, biped, type Build, CHEST, FOOT, HAND, HEAD, HIPS, JAW, LEG, OFF, PACK, PROP, SHIN } from '../moves'
import * as w from '../wear'
import type { Paint, Smith, Tailor, Vec } from '../wear'
import { AHEAD, BLUE, comb, cross, cuffs, fair, guidon, hand, lasting, limbs, locks, mounted, pennant, PI, plumage, quills, sides, sized, thorn } from './tack'
import { HORSE, nag, PONY, WILD } from './troopsWild'
import { WORKS } from './troopsWorks'

const { bone, brass, cloth, dyed, feather, fur, gem, gold, iron, lamp, leather, metal, plain, polished, rock, skin, steel } = w
/** White armour: enamel, for polished white steel sparkles like snow. */
const white = { ...plain(0xcfcabf), gloss: .55 }
const mail = metal(0x767d86), shirt = cloth(0xb7a98a), hose = cloth(0x5b5349), hide = w.hide, cream = cloth(0xcfc5af)
const MAN = { hip: .5, thigh: .24, shin: .225, shoulder: [0, .27, .175], neck: [.01, .335, 0], train: [0, -.27, 0] } as const
const soldier = (name: string, build: Build, work: (t: Tailor) => void, size = .85, girth = 1) => sized(figure(name, { ...MAN, gait: 'march', ...build }, work, girth), size)
/** A ring of brass on the rim of a shield, and a boss. */
const rimmed = (f: Smith, look: Paint, s = 1) => { f.ball(look, [.05, .06 * s, 0], [.04, .06 * s, .06 * s], { round: 9 }); f.middle(() => f.both(() => f.bent(look, [[.045, .22 * s, .17 * s], [.045, .0, .17 * s], [.045, -.17 * s, .1 * s], [.045, -.27 * s, 0]], .014, { round: 4 }))) }

// ---- the barracks --------------------------------------------------------------------------------------------------------------
const footman = soldier('footman', { carry: 'shield' }, t => {
  const { f } = t
  limbs(t, { arm: shirt, fore: mail, hand: hide, leg: hose, boot: hide }).torso(mail).human(skin(w.TAN)).coif(mail); f.middle(() => t.belt(hide))
  t.on(HIPS, () => f.turned(mail, [0, 0, 0], [[.165, -.13], [.16, -.12], [.135, .04]], { round: 11, wide: 1.25 })).tabard(BLUE, brass)
  f.sorts([1, 4], () => t.beard(fur(0x7a5636), .1)); f.sorts([0, 1, 3], () => t.helmet(steel, 'kettle', brass)); f.sorts([2, 4], () => t.helmet(steel, 'nasal', brass))
  t.shield(BLUE, 'heater', steel, { size: 1.05, sign: g => cross(g, brass) }).sword(steel, { long: .47 })
  f.rank(1, () => { t.pauldrons(steel, brass, 'round', 1.15); t.on(OFF, () => rimmed(f, brass, 1.05)) })
  f.rank(2, () => f.middle(() => t.cuirass(steel, brass, { rib: false, back: false }).gauntlets(steel))); f.rank(2, () => { f.sorts([2, 4], () => t.on(HEAD, () => comb(f, BLUE, .13))); f.sorts([0, 1, 3], () => t.on(HEAD, () => { f.hoop(BLUE, [0, .275, 0], .168, .02, { round: 12, tall: 1.6 }); for (let k = 0; k < 3; k++) f.blade(feather(0xd8d0bd), [-.03, .3 + k * .01, .15], [-.26 - k * .06, .44 + k * .07, .2 + k * .02], .075, .55) })) })
  f.rank(3, () => { t.cape(BLUE, { wide: .36, long: .25 }); f.middle(() => t.pair(SHIN, () => f.turned(steel, [.008, -t.l.shin, 0], [[.07, .03], [.088, t.l.shin * .6], [.05, t.l.shin * .98]], { round: 8 }))) })
  f.rank(4, () => { t.pair(ARM, () => f.hoop(gold, [0, .02, .012], .118, .017, { round: 10, turn: [0, 0, .3] })).on(HEAD, () => f.hoop(gold, [0, .2, 0], .197, .02, { round: 12 })).on(PACK, () => pennant(f, w.oak, BLUE, [-.05, -.12, 0], .72, [.24, .34], gold, .06)) })
})
/** Holy steel: white and gold, a hammer, and the sun at his back. */
const paladin = soldier('footman:paladin', { carry: 'shield' }, t => {
  const { f } = t, sun = lamp(0xb8934a)
  limbs(t, { arm: white, leg: white }).torso(mail).cuirass(white, gold).pauldrons(white, gold, 'layer', 1.25).gauntlets(white, gold).greaves(white, gold).tabard(cream, gold).helmet(white, 'winged', gold).human(skin(w.PALE)).coif(mail).cape(BLUE, { wide: .4, long: .27, collar: gold })
  // A comb of gold over the crown, and rivets along the rim.
  t.on(HEAD, () => f.middle(() => { f.bent(gold, [[.165, .26, 0], [.09, .355, 0], [-.01, .386, 0], [-.11, .35, 0], [-.172, .25, 0], [-.188, .18, 0]], .017, { round: 5 }); f.fine(() => { for (let k = 0; k < 9; k++) { const a = .5 + k * .66; f.ball(gold, [Math.cos(a) * .186, .213, Math.sin(a) * .182], [.011, .011, .011], { round: 5 }) } }) }))
  t.shield(cream, 'heater', gold, { size: 1.12, sign: g => { g.hoop(gold, [0, .02, 0], .075, .018, { round: 10, turn: AHEAD }); g.middle(() => { for (let k = 0; k < 8; k++) { const a = k * PI / 4; g.blade(gold, [.004, .02 + Math.cos(a) * .08, Math.sin(a) * .08], [.004, .02 + Math.cos(a) * .15, Math.sin(a) * .15], .035, .4) } }) } })
  t.mace(gold, { kind: 'hammer', long: .42, size: .95 })
  // The sun stands behind his head.
  t.on(PACK, () => { f.hoop(sun, [-.06, .3, 0], .215, .013, { round: 16, turn: AHEAD }); f.hoop(gold, [-.066, .3, 0], .235, .017, { round: 16, turn: AHEAD }); for (let k = 0; k < 11; k++) { const a = (k - 5) * .4, l = k % 2 ? .31 : .37; f.at([-.066, .3, 0], [0, 0, a], () => f.plate(gold, [0, 0, 0], [[-.036, .235], [.036, .235], [0, l]], .02, { sharp: true, turn: [PI / 2, 0, 0] })) } })
}, .9)
/** No shield, two axes, and paint instead of armour. */
const berserker = soldier('footman:berserker', { carry: 'dual', gait: 'swagger', shoulder: [0, .28, .2] }, t => {
  const { f } = t, s = skin(w.TAN), red = fur(0x96582f), pelt = fur(0x5c4a3c)
  limbs(t, { arm: s, leg: hose, boot: pelt, r: .072, q: .086 }).torso(s, { fat: .1 }).brawn(s).human(s, { beard: red }).beard(red, .2, .12).hair(red, 'braid').helmet(iron(0x6a6e74), 'horned', brass).fur(pelt).belt(hide).strap(hide).loincloth(BLUE, hide)
  t.on(ARM[1], () => { f.ball(pelt, [0, .02, .01], [.14, .1, .14], { round: 9 }); f.tufts(pelt, [0, .01, .012], .12, 9, .08, { droop: .7, wide: .9 }) })
  // War paint: a hand's breadth of blue across chest, arms and face.
  t.on(CHEST, () => f.middle(() => { for (let k = 0; k < 2; k++) f.both(() => f.blade(BLUE, [.15 - k * .012, .22 - k * .08, .03], [.12, .15 - k * .08, .13], .035, .5)) })).pair(HAND, () => { for (let k = 0; k < 2; k++) f.hoop(BLUE, [0, -.06 - k * .05, 0], .064, .012, { round: 9, tall: 1.6 }) }).on(HEAD, () => f.both(() => f.block(BLUE, [.158, .13, .06], [.02, .022, .07], { edge: 0 })))
  t.axe(steel, { long: .42, size: 1.05 }).axe(steel, { long: .42, size: 1.05, on: OFF })
}, .92)
/** A door of steel with a man behind it. */
const guardian = soldier('footman:guardian', { carry: 'bulwark', gait: 'stomp', wide: .1, shoulder: [0, .28, .2] }, t => {
  const { f } = t, plate = metal(0x8b949e)
  limbs(t, { arm: plate, leg: plate, r: .066, q: .086 }).torso(mail, { fat: .1 }).cuirass(plate, brass).pauldrons(plate, brass, 'layer', 1.45).gauntlets(plate, brass).greaves(plate, brass).tabard(BLUE, brass).helmet(plate, 'great', brass).on(HEAD, () => comb(f, BLUE, .1, { r: .2, y: .16 })).cape(BLUE, { wide: .4, long: .25 })
  t.shield(BLUE, 'tower', plate, { size: 1.08 }).sword(steel, { long: .34, wide: .06 }).on(OFF, () => { f.both(() => { for (const y of [-.33, .33]) f.ball(brass, [.055, y, .17], [.02, .032, .032], { round: 6 }) }); f.block(brass, [.058, .2, 0], [.02, .045, .34], { edge: .1 }) })
}, .95, 1.06)
/** Townsfolk who take what hangs in the barn. */
const militia = soldier('militia', { carry: 'spear', gait: 'stroll' }, t => {
  const { f } = t, s = skin(w.PALE), vest = leather(0x7a5a3a), straw = w.thatch(0xc9a760)
  limbs(t, { arm: shirt, fore: s, leg: hose, boot: hide, tall: .45 }).torso(shirt).human(s).tunic(vest, { long: .12, belt: w.black }).scarf(BLUE)
  f.sorts([0, 3], () => t.hat(straw, 'straw')); f.sorts([1], () => t.helmet(iron(0x7a7672), 'pot', iron(0x5a5652))); f.sorts([2, 4], () => t.hat(BLUE, 'bandana')); f.sorts([1, 2], () => t.beard(fur(0x8a6a48), .11)); f.sorts([4], () => t.hair(fur(0x6a4a30), 'tail'))
  f.sorts([0, 2, 4], () => t.spear(iron(0x8a8d90), { kind: 'trident', long: .72, back: .5, size: .95 })); f.sorts([1, 3], () => t.spear(iron(0x8a8d90), { kind: 'scythe', long: .72, back: .5 }))
  // First a pan lid, then a real shield; last of all a captain's hat with a feather.
  f.rank(1, () => t.pauldrons(vest, brass, 'round', 1.05).on(ARM[1], () => f.hoop(BLUE, [0, -.1, 0], .066, .024, { round: 9, tall: 1.8 })))
  f.rank(2, () => t.on(PACK, () => f.at([-.1, -.1, 0], [PI, 0, 0], () => { f.turned(BLUE, [0, 0, 0], [[.2, 0], [.205, .012], [.08, .05], [0, .06]], { round: 12, turn: AHEAD }); f.hoop(brass, [.004, 0, 0], .2, .016, { round: 12, turn: AHEAD }); f.ball(brass, [.05, 0, 0], [.03, .05, .05], { round: 7 }) })))
  f.rank(3, () => t.on(CHEST, () => f.turned(steel, [0, 0, 0], [[.14, .02], [.165, .1], [.15, .22], [.09, .29]], { round: 11, wide: 1.3 })))
  f.rank(4, () => t.on(HEAD, () => { f.blade(feather(0xe6dcc6), [-.05, .32, .12], [-.36, .5, .18], .07, .5); f.ball(gold, [.0, .32, .16], [.03, .03, .02], { round: 6 }) }).on(PACK, () => pennant(f, w.oak, BLUE, [-.06, -.1, 0], .74, [.24, .32], gold, .06)))
}, .83)
/** From below the mountain: a pickaxe, a lamp on the brow and ore on the back. */
const miner = sized(figure('miner', { ...DWARF, hip: .4, thigh: .19, shin: .17, carry: 'tool', gait: 'swagger' }, t => {
  const { f } = t, s = skin(w.TAN), coat = leather(0x7a5434)
  limbs(t, { arm: s, leg: hose, boot: w.black, r: .068, q: .086 }).torso(coat, { fat: .12 }).human(s).tunic(coat, { long: .13, belt: w.black }).scarf(BLUE).helmet(iron(0x7d7a74), 'cap', brass)
  f.sorts([0, 3], () => t.beard(fur(0x9a5c34), .26, .13)); f.sorts([1], () => t.beard(fur(0xc9c0ae), .3, .13)); f.sorts([2, 4], () => t.beard(fur(0x4a3a30), .22, .13))
  t.on(HEAD, () => { f.rod(brass, [.17, .27, 0], .045, .05, .05, { round: 8, turn: AHEAD }); f.ball(lamp(0xd9b060), [.225, .27, 0], [.016, .036, .036], { round: 7 }) })
  t.on(PROP, () => { f.mark('base', [.3, 0, 0]).mark('tip', [.44, -.22, 0]); f.pipe(w.oak, [-.2, 0, 0], .019, .018, .64, 6); f.bent(steel, [[.3, -.27, 0], [.4, -.14, 0], [.43, 0, 0], [.4, .13, 0], [.33, .24, 0]], [.008, .024, .032, .024, .008], { round: 6, flat: .8 }); f.block(brass, [.42, 0, 0], [.07, .08, .06], { edge: .3 }) })
  t.pack(coat).on(PACK, () => { f.rock(rock(0x6d6a66), [-.09, .06, .05], [.08, .07, .07], 3, { fine: 0 }); f.gem(gem(0x8fb0d0), [-.07, .06, -.06], .035, .12, { turn: [0, .3, .3], foot: 0 }); f.middle(() => f.rock(polished(0xc89a40), [-.13, .05, -.01], [.05, .05, .05], 5, { fine: 0 })) })
  f.rank(1, () => t.pauldrons(coat, brass, 'round', 1.1)); f.rank(3, () => t.on(HEAD, () => f.hoop(gold, [0, .2, 0], .19, .02, { round: 11 })))
}, 1.12), .95)

// ---- the crypt ------------------------------------------------------------------------------------------------------------------
const ivory = bone(w.BONE), soul = lamp(0x7fb8d8), rag = dyed(0xb4b4b4)
/** A chest one can look through. */
const ribs = (t: Tailor, look: Paint, { r = .105, many = 3, thick = .017 } = {}) => t.on(HIPS, f => { f.ball(look, [0, .0, 0], [r * .72, .055, r * 1.08], { round: 8 }); f.rod(look, [-.02, 0, 0], .026, .026, t.l.waist + .04, { round: 5 }) }).on(CHEST, f => {
  const [, s, wide] = t.l.shoulder; f.rod(look, [-r * .72, -.03, 0], .026, .024, s + .06, { round: 6 }); for (let k = 0; k < many; k++) f.hoop(look, [r * .06, s * (.22 + k * .6 / Math.max(1, many - 1)), 0], r * (k ? 1.05 : .92), thick, { round: 10, turn: [0, .24, 0] })
  f.block(look, [r * 1.02, s * .54, 0], [.028, s * .58, .042], { edge: .3 }); f.both(() => f.bent(look, [[r * .7, s * .98, .015], [.0, s * 1.03, wide * .55], [-.01, s, wide]], .02, { round: 5 }))
})
const skeleton = soldier('skeleton', { carry: 'shield', gait: 'shamble', shoulder: [0, .27, .17] }, t => {
  const { f } = t; ribs(t, ivory); limbs(t, { arm: ivory, leg: ivory, r: .034, q: .04, big: .8 }).skull(ivory, { eye: soul }).loincloth(BLUE, hide); if (f.far > 1) t.on(HEAD, () => f.block(ivory, [.05, .09, 0], [.19, .21, .2], { edge: 0 }))
  f.sorts([0, 3], () => t.helmet(w.rust, 'nasal', w.rust)); f.sorts([2], () => t.helmet(w.rust, 'kettle', w.rust)); f.sorts([1], () => t.on(HEAD, () => { f.at([-.03, .33, .06], [.4, .9, .3], () => { f.pipe(w.oak, [-.03, 0, 0], .011, .01, .3, 5); sides(f, z => f.plate(feather(0xcabb98), [.21, 0, .02 * z], [[-.05, -.012 * z], [.04, -.012 * z], [.07, .022 * z], [-.02, .022 * z]], .008, { turn: [0, 0, PI / 2] })) }) })); f.sorts([4], () => t.hood(rag, { mantle: false }))
  t.shield(w.wood(0x6d5038), 'round', w.rust, { sign: g => cross(g, BLUE, 1, [.34, .34]) }).sword(w.rust, { long: .45 })
  f.rank(1, () => t.pauldrons(w.dark, brass, 'spike', 1.05)); f.rank(2, () => { t.on(CHEST, () => f.turned(w.dark, [0, 0, 0], [[.115, .03], [.135, .1], [.13, .22], [.075, .29]], { round: 11, wide: 1.25 })).on(HEAD, () => f.both(() => f.horn(ivory, [[0, .25, .16], [.02, .29, .27], [.06, .42, .31]], .04, { round: 6 }))) })
  f.rank(3, () => { t.cape(rag, { wide: .34, long: .24, tails: 3 }); f.middle(() => t.pair(SHIN, () => f.turned(w.dark, [.006, -t.l.shin, 0], [[.045, .04], [.058, t.l.shin * .6], [.036, t.l.shin * .98]], { round: 8 }))) })
  f.rank(4, () => t.on(HEAD, () => { f.hoop(gold, [0, .3, 0], .15, .02, { round: 11 }); f.around(5, .15, ([x, , z]) => f.horn(gold, [[x, .3, z], [x * 1.12, .42, z * 1.12]], .026, { round: 4 })) }).on(CHEST, () => f.ball(soul, [0, .15, 0], [.05, .07, .06], { round: 7 })))
}, .85)
const bonemage = soldier('skeleton:mage', { carry: 'staff', gait: 'glide', shoulder: [0, .27, .16] }, t => {
  const { f } = t; ribs(t, ivory, { r: .1 }); t.arms(ivory, { r: .032 }).skull(ivory, { eye: soul }).hood(BLUE).on(HIPS, () => { f.turned(BLUE, [0, 0, 0], [[.25, -.42], [.2, -.26], [.135, -.05], [.125, .06]], { round: 13, wide: 1.1, crease: 1.4 }); f.tufts(rag, [0, -.36, 0], .23, 11, .14, { droop: .92, wide: 1 }) }).belt(hide)
  t.pair(HAND, () => f.turned(BLUE, [0, 0, 0], [[.085, -.15], [.055, -.02], [.03, .05]], { round: 9 })).pauldrons(ivory, brass, 'skull', .9).staff(w.ebony, w.skullTop(soul), { long: .46 }).cape(BLUE, { wide: .34, long: .25, tails: 3 })
  // Bones that will not lie still circle about his belt.
  t.on(HIPS, () => lasting(f, () => f.around(4, .29, ([x, , z], a) => f.at([x, -.02 + Math.sin(a * 2) * .06, z], [a, .5, 0], () => { f.pipe(ivory, [-.075, 0, 0], .017, .017, .15, 5); f.middle(() => sides(f, z => { f.ball(ivory, [.082, 0, .014 * z], [.026, .023, .022], { round: 5 }); f.ball(ivory, [-.082, 0, .014 * z], [.026, .023, .022], { round: 5 }) })) }))))
}, .88)
/** Many dead in one: twice as broad, with somebody else's thigh for a club. */
const bonegolem = sized(figure('skeleton:colossus', { carry: 'club', gait: 'stomp', hip: .48, wide: .15, thigh: .22, shin: .2, ankle: .08, waist: .12, shoulder: [0, .36, .32], neck: [.14, .33, 0], arm: .28, fore: .3, hunch: .24, feet: [.24, .18] }, t => {
  const { f } = t, old = bone(0xb9ab88), knob = (y: number, r: number, look = ivory) => f.both(() => f.ball(look, [0, y, r * .55], [r, r * .9, r * .8], { round: 8 }))
  ribs(t, ivory, { r: .2, many: 4, thick: .03 }); t.skull(ivory, { eye: soul }).horns(old, 'bull', 1.05)
  t.on(CHEST, () => { f.ball(soul, [.02, .16, 0], [.075, .1, .085], { round: 8 }); f.mark('glow', [.02, .16, 0]); f.both(() => { for (let k = 0; k < 3; k++) f.horn(old, [[-.16, .1 + k * .12, .07], [-.28, .17 + k * .13, .13], [-.3, .3 + k * .13, .15]], .036, { round: 5 }) }) })
  t.pair(ARM, () => { f.ball(ivory, [0, .04, .02], [.14, .13, .14], { round: 10 }); f.both(() => f.ball(w.plain(w.INK), [.105, .05, .05], [.03, .035, .03], { round: 5 })); f.turned(ivory, [0, 0, 0], [[.075, -.3], [.05, -.2], [.052, -.08], [.08, .02]], { round: 8 }) })
  t.pair(HAND, () => { f.both(() => f.turned(ivory, [0, 0, .045], [[.052, -.31], [.034, -.2], [.036, -.08], [.055, .02]], { round: 7 })); f.ball(ivory, [.02, -.33, 0], [.085, .075, .09], { round: 8 }); f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(ivory, [[.05, -.34, k * .05], [.12, -.4, k * .06], [.08, -.46, k * .05]], .026, { round: 5 }) }) })
  t.pair(LEG, () => { f.turned(ivory, [0, 0, 0], [[.08, -.24], [.052, -.14], [.056, -.06], [.085, .02]], { round: 8 }) }).pair(SHIN, () => { f.turned(ivory, [0, 0, 0], [[.07, -.22], [.05, -.12], [.09, .02]], { round: 8 }); knob(0, .06) }).pair(FOOT, () => { f.block(ivory, [.05, -.045, 0], [.26, .08, .19], { edge: .4, taper: [.7, .8] }) })
  t.mace(ivory, { kind: 'bone', long: .6, size: 1.5, shaft: old }).on(HIPS, () => { f.hoop(w.black, [0, .02, 0], .175, .028, { round: 11, tall: 1.4 }); f.ball(ivory, [.18, .02, 0], [.045, .055, .05], { round: 8 }); f.drape(BLUE, [.18, .0, 0], .2, .3, { folds: 2, deep: .02, tails: 2 }); f.drape(BLUE, [-.18, .0, 0], .24, .32, { folds: 2, deep: .02, tails: 3 }) })
  // Somebody else's helmets lie on his shoulders.
  t.on(CHEST, () => f.both(() => { f.ball(w.dark, [0, .37, .36], [.18, .165, .18], { round: 11, from: .5, turn: [0, 0, .3] }); f.hoop(brass, [0, .37, .36], .18, .02, { round: 11, turn: [0, 0, .3] }); thorn(f, ivory, [0, .52, .41], .16, .032, [0, 0, .4]) }))
}, 1), .84)

// ---- the stables ----------------------------------------------------------------------------------------------------------------
/** What a war horse wears: a blue cloth, later plates of steel. */
const housing = (t: Parameters<typeof nag>[0], look: Paint, trim: Paint) => {
  const { f, b } = t
  t.on(0, () => { f.loft(look, [0, .03, 0], [[-.2, -.01, .15, .15], [-.02, .0, .142, .146], [.1, .0, .142, .146]], { round: 10 }); f.both(() => f.drape(look, [-.06, .03, .15], .34, .3, { turn: [PI / 2, 0, 0], folds: 2, deep: .022, tails: 3 })) })
  return t.on(b.CHEST, () => { f.loft(look, [0, .01, 0], [[-.02, 0, .155, .15], [.07, .0, .15, .145], [.13, -.01, .12, .12]], { round: 10 }); f.drape(look, [.15, -.04, 0], .24, .24, { folds: 1, deep: .02, tails: 3 }); f.hoop(trim, [.1, .02, 0], .15, .014, { round: 11, turn: AHEAD }) })
}
interface Rider { coat?: Paint; hair?: Paint; cloth?: Paint; trim?: Paint; person: (t: Tailor) => void }
const lancer = (name: string, { coat, hair, cloth: look = BLUE, trim = brass, person }: Rider): Model => ({ ...mounted(name, {
  steed: HORSE, rider: { ...HUMAN, carry: 'spear', grip: -.17, train: [0, -.27, 0] }, size: .82, at: [-.02, .045, 0], man: { run: 'guard' },
  animal: t => {
    const { f, b } = t
    if (coat) nag(t, coat, hair ?? coat); else { nag(t, fur(0x7a5236, 0x5e3d2a), fur(0x2c2220)); f.sorts([1, 4], () => t.on(b.HEAD, () => f.blade(fur(0xe4dccb), [.02, .125, 0], [.28, -.02, 0], .05, .4)).pair([b.HIND[0][1], b.HIND[1][1]], () => f.turned(fur(0xe4dccb), [0, 0, 0], [[.042, -t.c.hind!.b], [.047, -.12]], { round: 7 }))) }
    housing(t, look, trim).saddle(leather(0x5a3826), look, .12, .13)
    f.rank(1, () => t.on(b.HEAD, () => { f.loft(steel, [0, .018, 0], [[-.04, .02, .085, .07], [.08, .012, .07, .058], [.2, -.035, .05, .044]], { round: 9 }); f.horn(trim, [[.06, .1, 0], [.12, .2, 0]], .024, { round: 5 }) }))
    f.rank(2, () => t.on(b.NECK[0], () => { for (let k = 0; k < 3; k++) f.ball(steel, [.02 + k * .07, .03, 0], [.06, .12 - k * .012, .1 - k * .01], { round: 9, from: .5, turn: [0, .3, 0] }) }).on(b.CHEST, () => f.ball(steel, [.07, .0, 0], [.13, .15, .155], { round: 10, to: .5, turn: [0, .7, 0] })))
    f.rank(3, () => t.on(b.HEAD, () => { for (let k = 0; k < 3; k++) f.blade(look, [-.02 - k * .015, .12, 0], [-.12 - k * .04, .34 - k * .05, (k - 1) * .04], .05, .6) }))
  }, person,
}), tall: 1.62, fine: .65 })
const cavalry = lancer('cavalry', { person: t => {
  const { f } = t
  limbs(t, { arm: mail, hand: hide, leg: mail, boot: hide }).torso(mail).cuirass(steel, brass, { back: false }).tabard(BLUE, brass).human(skin(w.TAN)); f.sorts([0, 1, 3], () => t.helmet(steel, 'barbute', brass)); f.sorts([2, 4], () => t.helmet(steel, 'kettle', brass).beard(fur(0x6a4a30), .1))
  t.spear(steel, { kind: 'lance', long: 1.02, back: .46, shaft: w.pole(0xb08a58), size: .95 }).on(PROP, () => guidon(f, BLUE, .8, [.16, .32]))
  f.rank(1, () => t.pauldrons(steel, brass, 'round', 1.2)); f.rank(2, () => t.on(HEAD, () => comb(f, BLUE, .15)))
  f.rank(3, () => t.cape(BLUE, { wide: .4, long: .26 })); f.rank(4, () => t.on(HEAD, () => f.both(() => { for (let k = 0; k < 3; k++) f.blade(gold, [0, .2 + k * .02, .185], [-.16 - k * .05, .35 + k * .08, .25], .05, .5) })).pair(ARM, () => f.hoop(gold, [0, .02, .012], .122, .018, { round: 10, turn: [0, 0, .3] })))
} })
/** The order of the temple: white cloaks with a golden cross, and faces nobody sees. */
const templar = lancer('cavalry:templar', { coat: fur(0xbfb7a8, 0xa49c8e), hair: fur(0xcbc3b3), cloth: cream, trim: gold, person: t => {
  const { f } = t
  limbs(t, { arm: white, leg: white }).torso(mail).cuirass(white, gold, { back: false }).tabard(cream, gold).pauldrons(white, gold, 'layer', 1.25).greaves(white, gold).helmet(white, 'great', gold).on(HEAD, () => comb(f, BLUE, .12, { r: .2, y: .16 })).cape(cream, { wide: .42, long: .28, collar: gold })
  t.on(PACK, () => f.at([-.03, -.12, 0], [PI, 0, 0], () => cross(f, gold, .8))).spear(gold, { kind: 'lance', long: 1.02, back: .46, shaft: w.pole(0xd6cbb0), size: 1 }).on(PROP, () => guidon(f, BLUE, .8, [.17, .34])).on(ARM[1], () => f.at([.02, -.1, .11], [PI / 2, 0, 0], () => { f.plate(cream, [0, 0, 0], [[-.13, .15], [0, .17], [.13, .15], [.12, -.02], [0, -.2], [-.12, -.02]], .035); f.at([0, 0, .02], [-PI / 2, 0, 0], () => cross(f, gold, .6)) }))
} })
/** From the steppe, on small quick horses. They turn in the saddle and shoot while they ride. */
const horsearcher: Model = { ...mounted('horsearcher', {
  steed: PONY, rider: { ...HUMAN, carry: 'bow', train: [0, -.24, 0] }, size: .8, at: [-.02, .045, 0], turns: true,
  animal: t => {
    const { f, b } = t; nag(t, fur(0xb08a5a, 0x967248), fur(0x3a2c24), { socks: fur(0x4a3a30) }); t.saddle(leather(0x6a4228), BLUE, .12, .13)
    f.sorts([1, 3], () => { t.on(0, () => f.both(() => { f.ball(fur(0xe2d8c4), [-.1, .02, .1], [.1, .1, .06], { round: 8 }) })).on(b.CHEST, () => f.both(() => f.ball(fur(0xe2d8c4), [.02, .05, .095], [.09, .1, .05], { round: 8 }))) }); f.sorts([2], () => t.on(0, () => f.loft(fur(0x7a5636), [0, .012, 0], [[-.2, 0, .13, .125], [-.02, .0, .124, .12], [.24, .0, .13, .12]], { round: 9 })))
    t.on(b.CHEST, () => { f.hoop(leather(0x5a3422), [.04, .02, 0], .145, .014, { round: 11, turn: AHEAD }); f.middle(() => { for (let k = -1; k <= 1; k++) f.horn(BLUE, [[.12, -.09, k * .05], [.13, -.19, k * .055]], .02, { round: 4 }) }) })
    f.rank(2, () => t.on(b.HEAD, () => f.loft(leather(0x7a4a2c), [0, .016, 0], [[-.04, .02, .084, .07], [.08, .012, .07, .058], [.2, -.035, .05, .044]], { round: 9 }))); f.rank(3, () => t.on(b.HEAD, () => { for (let k = 0; k < 3; k++) f.blade(feather(0xe0d4ba), [-.02, .11, 0], [-.14 - k * .03, .3 - k * .04, (k - 1) * .06], .04, .5) }))
  },
  person: t => {
    const { f } = t, s = skin(w.TAN), coat = leather(0x7d5636, 0x8a6240), pelt = fur(0x6a5240)
    limbs(t, { arm: coat, hand: s, leg: cloth(0x6a5c48), boot: hide }).torso(coat).human(s).tunic(coat, { long: .14, belt: BLUE, trim: pelt }); f.sorts([0, 3], () => t.on(HEAD, () => { f.ball(leather(0x8a5a36), [0, .2, 0], [.18, .19, .176], { round: 11, from: .5 }); f.hoop(pelt, [0, .215, 0], .178, .045, { round: 12 }); thorn(f, brass, [0, .37, 0], .08, .022) })); f.sorts([1, 4], () => t.hair(fur(0x2c2420), 'topknot').on(HEAD, () => f.hoop(BLUE, [0, .21, 0], .17, .02, { round: 12, tall: 1.6 }))); f.sorts([2], () => t.helmet(steel, 'spiked', brass))
    f.sorts([1, 2], () => t.beard(fur(0x2c2420), .13, .06)); t.quiver(leather(0x5a3a28), cloth(0xcdbb92)).bow(w.pole(0x7a4c2c), { kind: 'recurve', size: .86, tip: brass })
    f.rank(1, () => t.pauldrons(pelt, undefined, 'fur', 1.05)); f.rank(2, () => t.on(CHEST, () => { for (let k = 0; k < 3; k++) f.turned(k % 2 ? brass : steel, [0, .02 + k * .075, 0], [[.15 + k * .006, 0], [.155 + k * .004, .065], [.14, .075]], { round: 11, wide: 1.25 }) }))
    f.rank(3, () => t.cape(BLUE, { wide: .34, long: .24, tails: 2 })); f.rank(4, () => t.on(PACK, () => pennant(f, w.oak, BLUE, [-.06, -.1, -.06], .74, [.14, .4], gold, .1)))
  },
}), tall: 1.52, fine: .65 }

// ---- the forest --------------------------------------------------------------------------------------------------------------------
const leafy = (f: Smith, look: Paint, at: Vec, long: number, wide: number, turn: Vec, thick = .02) => f.at(at, turn, () => f.plate(look, [0, 0, 0], [[-long * .3, 0], [-long * .05, -wide], [long * .3, -wide * .7], [long * .7, 0], [long * .3, wide * .7], [-long * .05, wide]], thick, { sharp: true, turn: [0, 0, PI / 2] }))
const ELF = { hip: .55, thigh: .265, shin: .25, wide: .075, shoulder: [0, .265, .155], neck: [.01, .34, 0], train: [0, -.3, 0] } as const
const silver = metal(0xb9c2c4), bronze = metal(0x9a7f50), moss = cloth(0x74765a), sand = cloth(0x9c9072)
const elf = sized(figure('elf', { ...ELF, carry: 'bow', gait: 'stroll' }, t => {
  const { f } = t, s = skin(w.PALE)
  limbs(t, { arm: sand, fore: hide, hand: s, leg: sand, boot: leather(0x6a5238), r: .05, q: .068, tall: .85 }).torso(sand).tunic(moss, { long: .17, belt: hide, trim: bronze }); cuffs(t, bronze); fair(t, s, { long: true })
  f.sorts([0, 3], () => locks(t, fur(0xcdb27a), 'long')); f.sorts([1], () => locks(t, fur(0xb4b8bb), 'long')); f.sorts([2, 4], () => locks(t, fur(0x7a5236), 'tail'))
  t.cape(BLUE, { wide: .33, long: .3 }).quiver(leather(0x5a4632), feather(0xd9d2c2)).bow(w.pole(0xc0a878), { size: 1.04, kind: 'recurve', tip: silver })
  t.pair(ARM, () => f.both(() => leafy(f, bronze, [.02, .055, .03], .16, .06, [PI / 2 + .5, -.5, 0]))); f.rank(1, () => t.pair(ARM, () => { for (const k of [-1, 0, 1]) leafy(f, silver, [k * .05, .07, .02], .2, .055, [PI / 2 + k * .5, -.35, 0]) }))
  f.rank(2, () => t.on(CHEST, () => { for (let k = 0; k < 2; k++) f.both(() => leafy(f, silver, [.125 - k * .012, .2 - k * .09, .05], .15, .06, [0, -1.35, .25])); f.turned(silver, [0, 0, 0], [[.12, .0], [.125, .1], [.115, .2], [.08, .28]], { round: 11, wide: 1.25 }) }).on(HEAD, () => { f.hoop(silver, [0, .23, 0], .17, .013, { round: 13 }); f.gem(gem(0x8fb6dc), [.175, .235, 0], .022, .06, { foot: .5 }) }))
  f.rank(3, () => t.on(HEAD, () => f.both(() => { f.bent(silver, [[.03, .27, .12], [-.01, .4, .19], [.05, .54, .2]], [.018, .014, .005], { round: 5 }); f.bent(silver, [[-.005, .38, .185], [-.1, .48, .23]], [.012, .004], { round: 4 }) }))); f.rank(4, () => t.on(PACK, () => { for (const k of [-1, 1]) leafy(f, k > 0 ? silver : gold, [-.05, .08, k * .1], .34, .09, [0, 1.75, k * .5]) }).on(OFF, () => f.gem(gem(0x9cc6ea), [.05, 0, 0], .03, .1, { foot: .5 })))
}, .96), .86)
/** Keeper of the grove: a living staff, antlers, a cloak of leaves. */
const warden = sized(figure('elf:warden', { ...ELF, carry: 'staff', gait: 'stroll' }, t => {
  const { f } = t, s = skin(w.PALE), leaves = w.leaf(0x7d7a4c, 0xa39a62)
  t.robe(moss, { trim: bronze, sash: hide }).arms(sand, { r: .05, hand: s }).sleeves(moss, bronze).horns(bone(0xc9b48c), 'antler', .85).cape(BLUE, { wide: .34, long: .3 })
  locks(t, fur(0xb4b8bb), 'long'); fair(t, s, { long: true, hair: plain(0x9a9c9c) }); t.on(CHEST, () => f.tufts(leaves, [0, .27, 0], .12, 13, .16, { droop: .75, wide: 1.2 })).staff(w.ebony, g => { g.bent(w.ebony, [[-.02, 0, 0], [.06, .07, 0], [.15, .06, 0], [.17, -.02, 0], [.1, -.05, 0]], [.02, .017, .014, .01, .006], { round: 5 }); g.ball(lamp(0xa9b878), [.1, .01, 0], [.034, .034, .034], { round: 7 }); g.tufts(leaves, [-.02, 0, 0], .02, 6, .1, { turn: AHEAD, wide: 1 }) }, { long: .52 })
}, .96), .88)
/** One sees the blades, and then no more. */
const shadowblade = sized(figure('elf:shadowblade', { ...ELF, carry: 'dual', gait: 'sneak' }, t => {
  const { f } = t, dusk = cloth(0x3f4456), s = skin(w.PALE)
  limbs(t, { arm: dusk, fore: w.black, leg: dusk, boot: w.black, r: .05, q: .068, tall: .85 }).torso(dusk).human(s, { jaw: false, eye: lamp(0x9ab8d8) }).mask(dusk, 'cloth').hood(BLUE).tunic(dusk, { long: .15, belt: w.black, trim: silver }).cape(BLUE, { wide: .34, long: .3, tails: 3 })
  cuffs(t, silver).pair(ARM, () => leafy(f, silver, [0, .06, .03], .2, .06, [PI / 2, -.4, 0])).sword(silver, { long: .38, kind: 'curved', wide: .045 }).sword(silver, { long: .38, kind: 'curved', wide: .045, on: OFF }).on(HIPS, () => f.middle(() => { for (let k = 0; k < 3; k++) f.at([.09 - k * .03, .0, -.15 - k * .012], [0, -1.3, 0], () => f.plate(silver, [0, 0, 0], [[-.02, -.014], [.09, 0], [-.02, .014]], .01, { sharp: true })) }))
}, .96), .86)
/** An old tree that has decided to walk. */
const treant: Model = { ...figure('treant', { carry: 'claws', gait: 'stomp', hip: .5, wide: .16, thigh: .22, shin: .2, ankle: .1, waist: .1, shoulder: [0, .42, .28], neck: [.12, .36, 0], arm: .32, fore: .36, hunch: .1, feet: [.24, .18] }, t => {
  const { f } = t, bark = w.wood(0x6a5240, 0x7d634a), dark = w.wood(0x4c3a2e), leaves = w.leaf(0x6f7044, 0x9a955c), light = w.leaf(0x878450, 0xaca268), eye = lamp(0xd9a848)
  t.on(HIPS, () => f.turned(bark, [0, 0, 0], [[.17, -.1], [.2, -.02], [.17, .1]], { round: 11, wide: 1.2 })).on(CHEST, () => {
    f.turned(bark, [0, 0, 0], [[.16, -.08], [.19, .1], [.2, .3], [.17, .42], [.15, .52]], { round: 12, wide: 1.25 }); f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + .3; f.bent(dark, [[Math.cos(a) * .18, -.02, Math.sin(a) * .22], [Math.cos(a + .1) * .205, .18, Math.sin(a + .1) * .25], [Math.cos(a) * .17, .42, Math.sin(a) * .21]], [.01, .02, .008], { round: 4 }) } })
    // The crown: heaps of leaves over the shoulders and the back.
    f.ball(leaves, [-.12, .6, 0], [.3, .24, .36], { round: 12 }); f.ball(light, [-.04, .78, .03], [.23, .18, .25], { round: 11 }); f.both(() => f.ball(leaves, [-.05, .5, .27], [.19, .16, .18], { round: 9 })); f.tufts(light, [-.1, .52, 0], .3, 13, .2, { droop: .72, wide: 1.5 }); f.middle(() => f.tufts(leaves, [-.05, .8, .02], .2, 9, .17, { droop: .5, wide: 1.5 }))
  })
  t.on(HEAD, () => { f.turned(bark, [.02, 0, 0], [[.12, -.06], [.14, .06], [.13, .2], [.1, .3]], { round: 10 }); f.block(dark, [.135, .19, 0], [.07, .05, .25], { edge: .3, turn: [0, -.2, 0] }); f.both(() => { f.ball(plain(0x1f1712), [.135, .13, .062], [.03, .036, .036], { round: 7 }); f.ball(eye, [.156, .13, .06], [.014, .018, .018], { round: 6 }) }); f.horn(bark, [[.13, .1, 0], [.21, .07, 0], [.23, .02, 0]], .036, { round: 6 }) }).on(JAW, () => { for (let k = -2; k <= 2; k++) f.blade(k % 2 ? leaves : light, [.12, .02, k * .045], [.13 - Math.abs(k) * .02, -.2 + Math.abs(k) * .045, k * .06], .07, .45) })
  t.pair(ARM, () => { f.bent(bark, [[0, .03, 0], [.03, -.15, .03], [0, -.32, 0]], [.09, .062, .06], { round: 8 }); f.bent(dark, [[.0, -.1, .05], [-.04, -.05, .17], [-.02, .06, .24]], [.028, .02, .008], { round: 5 }); f.middle(() => f.tufts(light, [-.02, .05, .23], .02, 6, .1, { wide: 1.1, droop: .2 })) })
  t.pair(HAND, () => { f.bent(bark, [[0, .02, 0], [-.03, -.16, .0], [.01, -.34, 0]], [.062, .068, .075], { round: 8 }); for (let k = -1; k <= 1; k++) f.horn(bark, [[.02, -.33, k * .05], [.07, -.45, k * .085], [.11, -.56, k * .07]], .036, { round: 5 }); f.horn(bark, [[.04, -.31, -.05], [.13, -.36, -.08], [.16, -.44, -.05]], .03, { round: 5 }) })
  t.pair(LEG, () => f.turned(bark, [0, 0, 0], [[.085, -.24], [.095, -.1], [.12, .02]], { round: 8 })).pair(SHIN, () => { f.turned(bark, [0, 0, 0], [[.12, -.24], [.085, -.12], [.09, .02]], { round: 8 }) }).pair(FOOT, () => { for (let k = 0; k < 5; k++) { const a = (k - 2) * .75; f.horn(bark, [[.0, -.0, 0], [Math.cos(a) * .13, -.04, Math.sin(a) * .11], [Math.cos(a) * .24, -.085, Math.sin(a) * .2]], .055, { round: 5 }) } })
  // Somebody lives up there; ribbons in the colour of his friends; a lamp.
  f.sorts([0, 3], () => t.on(CHEST, () => { f.hoop(w.thatch(0xa8874e), [.05, .93, .1], .07, .035, { round: 9 }); f.middle(() => { for (let k = 0; k < 3; k++) f.ball(plain(0xd8e0e0), [.05 + Math.cos(k * 2.1) * .03, .945, .1 + Math.sin(k * 2.1) * .03], [.025, .032, .025], { round: 6 }) }) }))
  f.sorts([1, 4], () => t.on(CHEST, () => { for (let k = 0; k < 5; k++) { const a = k * 1.26; f.ball(skin(0xb5703c), [-.08 + Math.cos(a) * .26, .62 + (k % 2) * .12, Math.sin(a) * .32], [.045, .045, .045], { round: 7 }) } })); f.sorts([2], () => t.on(CHEST, () => f.middle(() => { for (let k = 0; k < 7; k++) { const a = k * .9; f.tufts(cloth(0xe2d6cc), [-.08 + Math.cos(a) * .24, .72 + (k % 2) * .1, Math.sin(a) * .29], .012, 5, .05, { droop: .2, wide: 1.2 }) } })))
  t.on(ARM[1], () => f.hoop(BLUE, [.01, -.16, .02], .078, .024, { round: 9, tall: 1.6 })); f.rank(1, () => t.on(CHEST, () => f.hoop(BLUE, [0, .14, 0], .235, .026, { round: 13, turn: [0, .1, .25], tall: 1.8 })))
  f.rank(2, () => t.pair(ARM, () => f.ball(bronze, [0, .06, .03], [.15, .11, .15], { round: 10, from: .5, turn: [0, 0, .3] })).pair(HAND, () => { f.hoop(bronze, [-.02, -.2, 0], .085, .02, { round: 9, tall: 2 }) }))
  f.rank(3, () => t.on(CHEST, () => f.both(() => { f.bent(bark, [[-.02, .8, .12], [-.06, 1.0, .24], [.02, 1.16, .28]], [.035, .026, .008], { round: 6 }); f.bent(bark, [[-.05, .96, .22], [-.16, 1.08, .32]], [.02, .006], { round: 5 }) }))); f.rank(4, () => t.on(CHEST, () => { f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * 1.05; f.ball(lamp(0xb09a58), [-.08 + Math.cos(a) * .29, .56 + (k % 3) * .13, Math.sin(a) * .35], [.026, .034, .026], { round: 6 }) } }); f.both(() => f.drape(BLUE, [-.02, .3, .27], .16, .34, { turn: [PI / 2, 0, 0], folds: 1, tails: 2 })) }))
}), tall: 1.62 }

// ---- from above ------------------------------------------------------------------------------------------------------------------
const angel: Model = (() => {
  const build: Build = { ...ELF, carry: 'great', gait: 'glide', shoulder: [0, .27, .16], train: undefined }, own = biped(build), wings = plumage(.3, .05), { rig, first } = together([{ rig: own, size: .92 }, { rig: wings, on: [0, CHEST], at: [-.11, .2, 0] }], { upper: [...own.upper, 18, 19, 20, 21], waist: own.waist * .92 }), W = first[1]
  return { name: 'angel', rig: { ...rig, middle: .7 }, tall: 1.4, build: f => {
    const t = new w.Tailor(f, build), s = skin(0xe9c4a2), linen = cloth(0xd8d0be), plume = feather(0xc2bbad, 0xd2ccbf), tip = feather(0xa7afbb), light = lamp(0xc9ab62)
    t.torso(linen).arms(s, { r: .048 }).on(HIPS, () => { f.turned(linen, [0, 0, 0], [[.2, -.5], [.19, -.36], [.13, -.12], [.12, .06]], { round: 13, wide: 1.1, crease: 1.4 }); f.middle(() => f.tufts(linen, [0, -.44, 0], .185, 11, .12, { droop: .95, wide: 1.1 })); f.drape(BLUE, [.14, .04, 0], .13, .42, { folds: 1, tails: 2 }); f.drape(BLUE, [-.135, .04, 0], .16, .44, { folds: 1, tails: 2 }) }).belt(gold, { r: .13 }).cuirass(polished(0xcdb27a), gold, { back: false }).pauldrons(gold, undefined, 'wing', 1.05)
    locks(t, fur(0xc79a58), 'long'); fair(t, s, { hair: plain(0x9a7440) }); t.sword(polished(0xb4bac2), { kind: 'great', long: .74, wide: .07, guard: gold }).on(PROP, () => f.block(light, [.36, 0, 0], [.5, .018, .024], { edge: 0 })).on(HEAD, () => { f.hoop(light, [-.04, .46, 0], .13, .014, { round: 16 }); f.hoop(gold, [0, .24, 0], .165, .013, { round: 12 }) })
    // Feathers in two rows, long ones at the tips.
    f.both(side => { f.on(W + side * 2 + 1); f.at([0, 0, .28], [0, 0, 0], () => hand(f, tip, .12, .26, 5)) }); quills(f, [W, W + 2], [W + 1, W + 3], [.3, .29], plume, .3, 5, .026); f.middle(() => quills(f, [W, W + 2], [W + 1, W + 3], [.29, .28], feather(0xd6d0c3), .17, 5, .03))
    f.rank(1, () => t.gauntlets(gold)); f.rank(2, () => t.on(HEAD, () => f.both(() => { for (let k = 0; k < 3; k++) f.blade(plume, [.0, .22 + k * .02, .16], [-.12 - k * .05, .36 + k * .07, .22], .045, .5) })))
    // The great ones have a second pair.
    f.rank(3, () => f.both(side => { f.on(W + side * 2); f.at([-.02, -.1, .03], [.55, 0, .7], () => { f.bent(plume, [[0, 0, 0], [0, 0, .36]], [.024, .014], { round: 5 }); for (let k = 0; k < 6; k++) { const u = (k + .5) / 6; f.blade(plume, [.01, .003 * (k % 2), .36 * u], [-.2 - u * .08, -.01, .36 * u + .16 * u], .07, .5) } }) })); f.rank(4, () => t.on(HEAD, () => f.around(8, .13, ([x, , z]) => f.at([-.04, .46, 0], () => f.horn(light, [[x, 0, z], [x * 1.55, .03, z * 1.55]], .016, { round: 4 })))))
  } }
})()

/** A band about somebody who is broader than he is deep. */
const girdle = (f: Smith, look: Paint, y: number, r: number, thick: number, wide: number) => f.turned(look, [0, y, 0], [[r, -thick * 1.4], [r + thick, -thick * .7], [r + thick, thick * .7], [r, thick * 1.4]], { round: 13, wide })
/** Poured in the forge under the mountain: plates, rivets, a fire in the belly and two anvils for fists. */
const golem = sized({ ...figure('golem', { carry: 'fists', gait: 'stomp', hip: .54, wide: .19, thigh: .23, shin: .2, ankle: .1, waist: .12, shoulder: [0, .4, .42], neck: [.16, .37, 0], arm: .34, fore: .36, hunch: .1, feet: [.27, .2] }, t => {
  const { f } = t, cast_ = iron(0x585d66), plate = metal(0x737b86), pit = plain(0x1d1712), fire = lamp(0xc87430), soot = iron(0x3c3d42), enamel = BLUE
  t.on(HIPS, () => { f.turned(cast_, [0, 0, 0], [[.2, -.12], [.24, -.04], [.2, .1]], { round: 12, wide: 1.25 }); girdle(f, brass, .0, .243, .024, 1.25); f.drape(BLUE, [.25, .0, 0], .24, .32, { folds: 2, deep: .02, tails: 2 }); f.drape(BLUE, [-.25, .0, 0], .26, .32, { folds: 2, deep: .02, tails: 2 }) })
  t.on(CHEST, () => {
    f.mark('glow', [.3, .16, 0]); f.turned(plate, [0, 0, 0], [[.2, -.05], [.27, .1], [.33, .28], [.3, .44], [.16, .54], [0, .56]], { round: 13, wide: 1.28 }); girdle(f, brass, .03, .243, .02, 1.28)
    // The furnace door with its bars.
    f.at([.285, .18, 0], [0, .12, 0], () => { f.ball(pit, [-.02, 0, 0], [.05, .115, .14], { round: 10 }); f.ball(fire, [-.0, -.02, 0], [.04, .075, .1], { round: 8 }); f.hoop(brass, [.012, 0, 0], .13, .024, { round: 12, turn: AHEAD }); for (let k = -1; k <= 1; k++) f.block(soot, [.045, 0, k * .055], [.02, .21 - Math.abs(k) * .035, .018], { edge: 0 }) })
    f.both(() => { f.rod(soot, [-.22, .36, .15], .062, .056, .34, { round: 9, turn: [0, .16, .06] }); f.hoop(brass, [-.275, .68, .17], .06, .016, { round: 9, turn: [0, .16, .06] }); f.ball(pit, [-.278, .7, .17], [.045, .014, .045], { round: 7 }) }); f.studs(brass, [.2, .4, -.26], [.2, .4, .26], 7, .02); f.studs(brass, [-.31, .3, -.2], [-.31, .3, .2], 5, .02)
  })
  t.on(HEAD, () => { f.turned(plate, [0, 0, 0], [[.13, -.04], [.155, .05], [.15, .17], [.1, .24], [0, .26]], { round: 11 }); f.block(pit, [.125, .1, 0], [.07, .045, .21], { edge: 0 }); f.both(() => f.ball(fire, [.158, .1, .055], [.014, .017, .03], { round: 6 })); f.block(brass, [.15, .165, 0], [.05, .035, .24], { edge: .2, turn: [0, -.1, 0] }); f.block(brass, [0, .24, 0], [.24, .06, .035], { edge: .3 }) }).on(JAW, () => f.block(cast_, [.085, .0, 0], [.16, .085, .19], { edge: .25 }))
  t.pair(ARM, () => { f.ball(plate, [0, .06, .05], [.21, .19, .2], { round: 11 }); f.ball(enamel, [0, .08, .07], [.222, .2, .215], { round: 11, from: .6, turn: [0, 0, .45] }); f.hoop(brass, [0, .1, .085], .195, .022, { round: 12, turn: [0, 0, .45] }); f.rod(cast_, [0, -.34, 0], .085, .095, .34, { round: 8 }) })
  t.pair(HAND, () => { f.ball(brass, [0, 0, 0], [.105, .1, .105], { round: 9 }); f.turned(plate, [0, 0, 0], [[.13, -.3], [.165, -.24], [.13, -.06], [.09, .0]], { round: 11 }); f.block(cast_, [.02, -.38, 0], [.27, .19, .27], { edge: .16, taper: [.86, .86] }); f.block(brass, [.02, -.44, 0], [.285, .035, .285], { edge: .1 }) })
  t.pair(LEG, () => { f.rod(cast_, [0, -.23, 0], .085, .1, .24, { round: 8 }) }).pair(SHIN, () => { f.ball(brass, [.01, 0, 0], [.105, .1, .11], { round: 9 }); f.turned(plate, [0, 0, 0], [[.15, -.2], [.155, -.13], [.11, -.02]], { round: 10 }) }).pair(FOOT, () => { f.block(cast_, [.04, -.045, 0], [.36, .11, .27], { edge: .18, taper: [.7, .85], lean: [-.03, 0] }); f.block(brass, [.2, -.06, 0], [.06, .07, .24], { edge: .3 }) })
  f.rank(1, () => t.on(CHEST, () => { for (let k = 0; k < 3; k++) f.horn(w.steel, [[-.12, .5 + (k === 1 ? .03 : 0), (k - 1) * .16], [-.16, .68, (k - 1) * .22]], .045, { round: 6 }) })); f.rank(2, () => t.pair(HAND, () => { f.both(() => f.horn(w.steel, [[.1, -.39, .08], [.27, -.4, .09]], .042, { round: 5 })) }).on(HEAD, () => f.both(() => f.horn(brass, [[.0, .16, .13], [.02, .22, .24], [.1, .34, .26]], .045, { round: 6 }))))
  f.rank(3, () => t.pair(ARM, () => f.hoop(gold, [0, .2, .13], .12, .022, { round: 10, turn: [0, 0, .45] }))); f.rank(4, () => t.on(CHEST, () => f.both(() => pennant(f, w.oak, BLUE, [-.26, .42, .3], .66, [.24, .4], gold, .16))))
}), tall: 1.4, fine: .8 }, 1.14)

export const TROOPS: Kin = {
  footman, 'footman:paladin': paladin, 'footman:berserker': berserker, 'footman:guardian': guardian, militia, miner, skeleton, 'skeleton:mage': bonemage, 'skeleton:colossus': bonegolem,
  cavalry, 'cavalry:templar': templar, horsearcher, elf, 'elf:warden': warden, 'elf:shadowblade': shadowblade, treant, angel, golem, ...WILD, ...WORKS,
}
