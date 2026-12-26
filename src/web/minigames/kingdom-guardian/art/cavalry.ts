// Horses, boars and those who ride them.
import { paint, TONE } from '../../interstellar-defense/art/forge'
import { ARM, CHEST, HAND, HEAD, HIPS, OFF, PROP } from './moves'
import { scaled } from './rigs'
import type { Smith } from './smith'
import { BOAR, BODY, FORE, HIND, HORSE, mounted, MUZZLE, NECK, RIDER, TAIL } from './steeds'
import { arms, axe, barbute, BLACK, BONE, bracers, BRASS, BROWN, buckler, cape, cloth, crest, cuirass, DARK, dome, face, fiend, fur, gem, GOLD, greathelm, horns, INK, IRON, IVORY, lamp, lance, leather, legs, LINEN, loose, MAIL, metal, type Model, mohawk, necklace, OUT, PALE, panel, pauldron, pelt, plain, shield, skin, skirt, skull, STEEL, sword, tassets, team, trunk, wings } from './wear'

const BLUE = team(), SILVER = metal(0xdfe6ee, .7), CORE = gem(0x5fb4ff), FEATHER = paint(0xf4efe2, 0, .2), RINGS = paint(0xaab4c2, MAIL, .5)
/** Horses come in the same colours as hair. */
const COAT = { ...fur(0xffffff), gloss: .8 }, SOCKS = fur(0xe9dfcb)

interface Tack { coat: typeof COAT; mane: typeof COAT; cloth?: typeof BLUE; trim: typeof GOLD; plate?: typeof STEEL; plume?: typeof BLUE; horn?: typeof GOLD }
function horse(f: Smith, { coat, mane, cloth: cover, trim, plate, plume, horn }: Tack) {
  f.first = 0
  f.on(BODY).ball(coat, [0, -.01, 0], [.42, .235, .205], { round: 16 }); f.ball(coat, [.28, .0, 0], [.2, .23, .2], { round: 14 }); f.ball(coat, [-.3, .03, 0], [.2, .225, .215], { round: 14 })
  f.on(NECK).bent(coat, [[-.12, -.16, 0], [-.03, .08, 0], [.03, .28, 0], [.05, .42, 0]], [.2, .165, .125, .105], { round: 11 }); for (let k = 0; k < 6; k++) f.at([-.13 + k * .026 - (k ? 0 : .02), .06 + k * .078, 0], [0, .9 + k * .12, 0], () => { f.plate(mane, [0, 0, 0], [[.05, -.05], [.03, .13], [-.06, .1], [-.06, -.05]], .07, { sharp: true }) })
  f.on(MUZZLE).ball(coat, [.02, .04, 0], [.14, .125, .11], { round: 13 }); f.bent(coat, [[.02, .02, 0], [.17, -.03, 0], [.3, -.085, 0]], [.112, .088, .072], { round: 10 }); f.ball(SOCKS, [.31, -.09, 0], [.065, .068, .066], { round: 10 }); f.both(() => { f.ball(plain(0x2a2230, .9), [.09, .055, .098], [.032, .036, .02], { round: 9 }); f.rod(coat, [-.03, .13, .055], .036, .004, .13, { round: 6, turn: [0, .2, .2] }); f.fine(() => { f.ball(INK, [.362, -.075, .03], [.012, .014, .012], { round: 6 }); f.ball(plain(0xffffff, .9), [.1, .07, .112], [.008, .01, .006], { round: 5 }) }) }); f.middle(() => { f.plate(mane, [.06, .15, 0], [[-.09, 0], [-.02, .06], [.06, -.04], [.03, -.07]], .07, { sharp: true }) })
  // Bridle and reins.
  f.middle(() => { f.at([.2, -.04, 0], [0, 1.2, 0], () => { f.hoop(BROWN, [0, 0, 0], .089, .012, { round: 14 }) }); f.at([.05, .03, 0], [0, 1.35, 0], () => { f.hoop(BROWN, [0, 0, 0], .128, .012, { round: 14 }) }); f.both(() => { f.ball(trim, [.2, -.045, .092], [.02, .02, .012], { round: 7 }) }) }); f.fine(() => { f.both(() => { f.bent(BROWN, [[.2, -.05, .1], [.05, -.16, .16], [-.16, -.2, .14]], .009, { round: 4 }) }) })
  f.on(TAIL); for (let k = 0; k < 4; k++) f.ball(mane, [-.05 - k * .03, -.06 - k * .11, (k % 2 - .5) * .02], [.062 - k * .006, .1, .058 - k * .006], { round: 8 })
  for (const [pairs, back] of [[FORE, 0], [HIND, 1]] as const) f.both(s => {
    f.on(pairs[s][0]).ball(coat, [back ? -.02 : 0, -.05, -.01], [back ? .125 : .1, .14, .085], { round: 10 }); f.rod(coat, [0, -HORSE.upper, 0], .052, .08, HORSE.upper, { round: 9 })
    f.on(pairs[s][1]).ball(coat, [0, 0, 0], [.058, .055, .055], { round: 8 }); f.rod(coat, [0, -HORSE.lower, 0], .044, .05, HORSE.lower, { round: 8 }); f.turned(SOCKS, [0, -HORSE.lower + .0, 0], [[.085, 0], [.07, .06], [.05, .12]], { round: 9 }); f.turned(INK, [.012, -HORSE.lower - .045, 0], [[.082, 0], [.066, .06], [0, .065]], { round: 10 })
  })
  // Saddle.
  f.on(BODY).block(BROWN, [-.04, .215, 0], [.32, .06, .3], { edge: .3, taper: [.9, .7] }); f.block(BROWN, [-.2, .28, 0], [.05, .14, .24], { edge: .35, turn: [0, .25, 0] }); f.block(BROWN, [.12, .27, 0], [.05, .1, .13], { edge: .35, turn: [0, -.25, 0] }); f.middle(() => { f.at([-.03, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(DARK, [0, 0, 0], .222, .018, { round: 16 }) }) })
  if (cover) f.hung(.06, () => {
    f.on(BODY); const l = loose(cover), t = loose(trim)
    f.both(() => { for (let k = 0; k < 5; k++) { const x = .32 - k * .155, w = .165, long = .3 + (k === 4 ? .05 : 0) + (k % 2) * .02; f.at([x, .08, .212 + (k === 0 || k === 4 ? -.02 : .0)], [0, 0, -.1], () => { f.plate(l, [0, 0, 0], [[-w / 2, .06], [w / 2, .06], [w / 2 + .008, -long], [0, -long - .045], [-w / 2 - .008, -long]], .02); f.middle(() => { f.plate(t, [0, 0, .004], [[-w / 2 - .008, -long + .03], [w / 2 + .008, -long + .03], [w / 2 + .008, -long], [0, -long - .045], [-w / 2 - .008, -long]], .024) }) }) } }); f.ball({ ...cover, gloss: .14 }, [-.05, .05, 0], [.44, .21, .232], { round: 14, from: .52 })
    for (let k = -1; k <= 1; k++) panel(f, l, [-.5 - Math.abs(k) * -.02, .12, k * .13], [[.07, 0], [.08, -.36], [0, -.4], [-.08, -.36], [-.07, 0]], .02, { yaw: Math.PI, pitch: .1 })
  })
  if (plate) {
    f.on(BODY).ball(plate, [.33, .0, 0], [.2, .235, .225], { round: 14, from: .1, to: .9, turn: [0, -1.4, 0] }); f.middle(() => { f.at([.42, .02, 0], [0, -Math.PI / 2, 0], () => { f.hoop(trim, [0, 0, 0], .1, .018, { round: 14 }) }); f.ball(CORE, [.525, .02, 0], [.03, .05, .05], { round: 9 }) }); f.on(NECK); for (let k = 0; k < 4; k++) f.at([-.02 + k * .018, .08 + k * .085, 0], [0, -.15, 0], () => { f.turned(plate, [0, 0, 0], [[.18 - k * .017, -.05], [.172 - k * .017, .05]], { round: 13 }); f.fine(() => { f.hoop(trim, [0, -.05, 0], .178 - k * .017, .01, { round: 13 }) }) })
    f.on(MUZZLE).at([.1, .065, 0], [0, -.36, 0], () => { f.block(plate, [.02, .045, 0], [.36, .07, .2], { edge: .4, taper: [.8, .6] }); f.middle(() => { f.block(trim, [.02, .085, 0], [.34, .02, .03], { edge: .3 }) }) })
  }
  if (plume) { f.on(MUZZLE); for (let k = 0; k < 4; k++) f.ball(loose(plume), [-.02 - k * .035, .2 + Math.sin(k) * .06, 0], [.05, .085 - k * .01, .034], { round: 8, turn: [0, .4 + k * .3, 0] }) }
  if (horn) { f.on(MUZZLE).rod(horn, [.09, .13, 0], .034, .002, .34, { round: 8, turn: [0, -.75, 0] }); f.middle(() => { for (let k = 0; k < 4; k++) f.at([.09, .13, 0], [0, -.75, 0], () => { f.hoop(GOLD, [0, .03 + k * .06, 0], .032 - k * .006, .007, { round: 9, turn: [.4, .25, 0] }) }) }) }
}
/** From here on pieces belong to whoever sits in the saddle. */
const inSaddle = (f: Smith, work: () => void) => { f.first = RIDER; work(); f.first = 0 }
const KNIGHTLY = mounted(HORSE, { carry: 'lance' }), HUSSAR = mounted(HORSE, { carry: 'shield' })

function chevalier(f: Smith, look: typeof STEEL, trim: typeof GOLD) {
  trunk(f, { tunic: BLUE, belt: BROWN, buckle: trim, pouch: false }); legs(f, { cloth: LINEN, boot: look, greave: look, trim }); arms(f, { sleeve: RINGS, glove: look, bracer: look, trim }); cuirass(f, look, trim); pauldron(f, look, trim, 1); face(f, { hair: false })
}
const lancer: Model = {
  rig: scaled(KNIGHTLY, .84), chips: 'steel', loot: ['lance', 'kite', 'helm'], edge: [[RIDER + PROP, [.7, 0, 0], [1.36, 0, 0]]],
  build(f) {
    const s = f as Smith, fine = s.gear > 1, trim = fine ? GOLD : BRASS
    horse(s, { coat: COAT, mane: { ...COAT, c: 0x9a8a80 }, cloth: s.gear > 0 ? BLUE : undefined, trim, plate: fine ? STEEL : undefined, plume: fine ? BLUE : undefined })
    inSaddle(s, () => {
      chevalier(s, STEEL, trim); s.only({ until: 0 }, () => { skirt(s, BLUE, { trim: BRASS, long: .2 }) }); s.only({ gear: 1 }, () => { tassets(s, STEEL, trim) }); s.only({ until: 1 }, () => { barbute(s, STEEL, BRASS); crest(s, BLUE, { tall: .11, base: BRASS }) }); s.only({ gear: 2 }, () => { greathelm(s, STEEL, GOLD); crest(s, BLUE, { tall: .17 }); cape(s, BLUE, GOLD) }); s.only({ gear: 3 }, () => { wings(s, FEATHER, GOLD, 1.1) })
      shield(s, 'heater', BLUE, trim, IVORY); lance(s, { shaft: IVORY, spiral: BLUE, guard: trim, long: s.calling === 1 ? 2 : 1.62 })
    })
  },
}
const heavy: Model = { ...lancer, rig: scaled(KNIGHTLY, .92), build(f) {
  const s = f as Smith; horse(s, { coat: COAT, mane: { ...COAT, c: 0x9a8a80 }, cloth: BLUE, trim: GOLD, plate: SILVER, plume: BLUE }); s.on(BODY).ball(SILVER, [-.3, .04, 0], [.215, .235, .24], { round: 13, from: .4, turn: [0, .5, 0] })
  inSaddle(s, () => { chevalier(s, SILVER, GOLD); tassets(s, SILVER, GOLD); greathelm(s, SILVER, GOLD); crest(s, BLUE, { tall: .2 }); cape(s, BLUE, GOLD, { w: 1.1 }); shield(s, 'heater', BLUE, GOLD, GOLD, 1.1); lance(s, { shaft: IVORY, spiral: BLUE, guard: GOLD, long: 2.05 }) })
} }
const light: Model = {
  rig: scaled(HUSSAR, .82), chips: 'steel', loot: ['sword', 'round', 'hat'], edge: [[RIDER + PROP, [.25, 0, 0], [.98, 0, 0]]],
  build(f) {
    const s = f as Smith; horse(s, { coat: COAT, mane: { ...COAT, c: 0x9a8a80 }, trim: GOLD, plume: BLUE }); s.on(BODY).block(BLUE, [-.12, .12, 0], [.42, .16, .45], { edge: .2, taper: [.9, .6] }); s.block(GOLD, [-.12, .052, 0], [.435, .024, .462])
    inSaddle(s, () => {
      trunk(s, { tunic: BLUE, belt: BROWN, buckle: GOLD, pouch: false }); legs(s, { cloth: LINEN, boot: DARK, trim: GOLD }); arms(s, { sleeve: BLUE, glove: IVORY, bracer: BROWN, trim: GOLD }); face(s, { hair: false }); s.fine(() => { for (let k = 0; k < 4; k++) s.on(CHEST).block(GOLD, [.187 - Math.abs(k - 2) * .006, .06 + k * .065, 0], [.014, .018, .2 - k * .012], { edge: .3 }) })
      s.on(HEAD).turned(fur(0x4a3a34), [0, .3, 0], [[.215, 0], [.225, .03], [.225, .13], [.2, .15], [0, .16]], { round: 16 }); s.ball(BLUE, [0, .47, 0], [.17, .05, .17], { round: 12 }); s.bent(FEATHER, [[.12, .44, .1], [.1, .62, .14], [-.02, .74, .15], [-.12, .7, .15]], [.02, .04, .035, .004], { round: 6 }); s.ball(GOLD, [.2, .4, 0], [.02, .035, .035], { round: 8 })
      // A coat worn over one shoulder, for the look of it.
      cape(s, BLUE, GOLD, { w: .8, long: .5 }); pelt(s, fur(0x4a3a34), { back: false }); buckler(s, BLUE, GOLD, GOLD, .2); sword(s, { blade: PALE, hilt: GOLD, long: .88, wide: .05 })
    })
  },
}
const knight: Model = { ...lancer, called: { 1: heavy, 2: light } }

const SPIRIT = paint(0xffffff, TONE, .2)
const arcknight: Model = {
  rig: scaled(KNIGHTLY, .95), chips: 'light', loot: ['lance', 'kite', 'plate'], edge: [[RIDER + PROP, [.7, 0, 0], [1.6, 0, 0]]],
  build(f) {
    const s = f as Smith, WHITE = fur(0xf3f0ea), MANE = s.calling === 2 ? fur(0x6a6fb8, 0xaab4f0) : fur(0x8fb4e8, 0xdcebff), look = s.calling === 2 ? metal(0x8f96c4, .66) : SILVER, stone = s.calling === 1 ? gem(0xffe2a0) : s.calling === 2 ? gem(0xb0a8ff) : CORE, glow = s.calling === 1 ? lamp(0xffe9b8) : s.calling === 2 ? lamp(0xc6c0ff) : SPIRIT
    horse(s, { coat: WHITE, mane: MANE, cloth: s.gear > 0 ? BLUE : undefined, trim: GOLD, plate: look, horn: s.calling === 1 ? lamp(0xffe9b8) : IVORY }); s.on(BODY).both(() => { for (const [x, y, k] of [[.36, .14, .05], [-.36, .16, .055]]) s.gem(stone, [x, y, .16], k, k * 4, { turn: [0, 0, .8] }) })
    if (s.gear > 1) { s.on(BODY).both(() => { for (let k = 0; k < 4; k++) s.at([-.24, .2, .2], [-.5, .2, .5], () => { s.plate(FEATHER, [-.02 * k, 0, .02 * k], [[.06, -.03], [.06, .05], [-.2 + k * .03, .36 - k * .05], [-.42 + k * .07, .42 - k * .09], [-.3 + k * .04, .16 - k * .04]], .02, { sharp: true }) }) }) }
    inSaddle(s, () => {
      chevalier(s, look, GOLD); tassets(s, look, GOLD); barbute(s, look, GOLD); wings(s, FEATHER, GOLD, 1.5); s.on(HEAD).gem(stone, [.232, .3, 0], .034, .13); s.on(CHEST).gem(stone, [.2, .12, 0], .055, .15); s.both(sd => { s.on(ARM[sd]).at([0, 0, 0], OUT, () => { s.gem(stone, [0, .09, .08], .04, .15, { turn: [0, 0, .6] }) }) }); cape(s, s.calling ? BLUE : cloth(0xf6f0e0), GOLD, { w: 1.1 })
      shield(s, 'heater', BLUE, GOLD, GOLD, 1.1); s.on(OFF).gem(stone, [.05, 0, 0], .036, .1)
      // A lance of light: only the hand guard can be touched.
      s.on(PROP).at([-.3, 0, 0], [0, -Math.PI / 2, 0], () => { s.rod(GOLD, [0, 0, 0], .028, .028, .46, { round: 9 }); s.turned(GOLD, [0, .38, 0], [[.03, 0], [.13, .03], [.135, .05], [.05, .16]], { round: 14 }); s.rod(glow, [0, .5, 0], .055, .003, s.calling === 1 ? 1.72 : 1.45, { round: 8 }); s.middle(() => { for (let k = 0; k < 3; k++) s.hoop(GOLD, [0, .66 + k * .26, 0], .066 - k * .01, .012, { round: 12, turn: [k, .3, 0] }) }) })
    })
  },
}

// ---- the other side's ----------------------------------------------------------------------------------
const RUST = team(), HIDE = leather(0x5b3a28), BRISTLE = fur(0x3f322c, 0x6d5748), PIG = fur(0x5e4a40, 0x7b6455)
function boar(f: Smith) {
  f.first = 0
  f.on(BODY).ball(PIG, [0, 0, 0], [.46, .29, .27], { round: 16 }); f.ball(PIG, [.24, .05, 0], [.25, .28, .27], { round: 14 }); f.ball(PIG, [-.32, -.01, 0], [.19, .23, .22], { round: 12 }); for (let k = 0; k < 7; k++) f.at([.4 - k * .11, .3 - Math.abs(k - 2) * .02, 0], [0, .35, 0], () => { if (k < 2 || k > 4) f.plate(BRISTLE, [0, 0, 0], [[.07, -.05], [.02, .13], [-.08, .08], [-.08, -.05]], .08, { sharp: true }) })
  f.on(NECK).ball(PIG, [.02, .02, 0], [.2, .22, .22], { round: 12 }); f.on(MUZZLE).ball(PIG, [.02, .03, 0], [.2, .185, .18], { round: 13 }); f.bent(PIG, [[.05, .0, 0], [.2, -.05, 0], [.32, -.07, 0]], [.15, .11, .095], { round: 11 }); f.at([.33, -.07, 0], [0, -Math.PI / 2 + .1, 0], () => { f.turned(skin(0xa9776a), [0, 0, 0], [[.09, -.02], [.098, .01], [.085, .035], [0, .04]], { round: 13 }) }); f.fine(() => { f.both(() => { f.ball(INK, [.372, -.066, .034], [.01, .02, .016], { round: 7 }) }) })
  f.both(() => { f.bent(BONE, [[.2, -.12, .09], [.3, -.13, .16], [.36, -.02, .19], [.33, .1, .17]], [.04, .036, .026, .003], { round: 8 }); f.middle(() => { f.bent(BONE, [[.15, -.1, .1], [.2, -.1, .17], [.21, -.02, .19]], [.026, .02, .003], { round: 6 }) }); f.ball(lamp(0xffb14a), [.15, .07, .125], [.02, .022, .02], { round: 8 }); f.at([-.06, .15, .12], [.6, .4, .5], () => { f.plate(PIG, [0, 0, 0], [[.05, -.03], [.03, .1], [-.05, .15], [-.07, .0]], .03, { sharp: true }) }) })
  f.middle(() => { for (let k = 0; k < 3; k++) f.at([-.04 - k * .06, .2, 0], [0, .5, 0], () => { f.plate(BRISTLE, [0, 0, 0], [[.06, -.05], [.02, .12], [-.06, .07], [-.06, -.05]], .06, { sharp: true }) }) }); f.on(TAIL).bent(PIG, [[0, 0, 0], [-.08, -.04, .02], [-.12, -.14, -.01]], [.03, .022, .012], { round: 6 }); f.ball(BRISTLE, [-.12, -.18, -.01], [.035, .06, .035], { round: 7 })
  for (const [pairs, back] of [[FORE, 0], [HIND, 1]] as const) f.both(s => { f.on(pairs[s][0]).ball(PIG, [0, -.04, 0], [back ? .13 : .12, .14, .1], { round: 10 }); f.rod(PIG, [0, -BOAR.upper, 0], .06, .09, BOAR.upper, { round: 9 }); f.on(pairs[s][1]).rod(PIG, [0, -BOAR.lower, 0], .046, .058, BOAR.lower + .01, { round: 8 }); f.block(INK, [.02, -BOAR.lower - .015, 0], [.12, .06, .1], { edge: .3, taper: [.8, .85] }) })
  // Iron for the head, rust for the flanks.
  f.on(MUZZLE).block(IRON, [.12, .14, 0], [.27, .06, .2], { edge: .3, turn: [0, -.4, 0], taper: [.9, .7] }); f.middle(() => { f.rod(IRON, [.12, .16, 0], .034, 0, .14, { round: 6, turn: [0, -.3, 0] }) }); f.on(BODY).block(HIDE, [-.1, .275, 0], [.36, .07, .34], { edge: .3, taper: [.9, .7] }); f.block(HIDE, [-.27, .34, 0], [.05, .14, .26], { edge: .35, turn: [0, .25, 0] })
  f.hung(.2, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.at([.06 - k * .16, .2, .255], [0, 0, -.16], () => { f.plate(loose(RUST), [0, 0, 0], [[-.08, .06], [.08, .06], [.085, -.26], [0, -.34], [-.085, -.26]], .02); f.middle(() => { f.plate(loose(BONE), [0, 0, .004], [[-.085, -.235], [.085, -.235], [.085, -.26], [0, -.34], [-.085, -.26]], .024) }) }) }) }); f.middle(() => { f.on(BODY).at([.18, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(HIDE, [0, 0, 0], .29, .026, { round: 16 }) }) })
}
const rider: Model = {
  rig: scaled(mounted(BOAR, { carry: 'sword', stoop: .14 }), .86), chips: 'cloth', loot: ['axe', 'horned', 'bone'], edge: [[RIDER + PROP, [.4, -.08, 0], [.72, -.24, 0]]],
  build(f) {
    const s = f as Smith, tone = 0x8d5b48, hide = skin(tone); boar(s); s.only({ gear: 2 }, () => { s.on(BODY).ball(IRON, [.28, .03, 0], [.27, .3, .295], { round: 14, from: .42, to: .86, turn: [0, -.9, 0] }) })
    inSaddle(s, () => {
      trunk(s, { tunic: hide, belt: HIDE, buckle: BONE }); skirt(s, RUST, { trim: BONE, long: .2, points: true }); legs(s, { cloth: leather(0x4a3426), boot: DARK, trim: IRON }); arms(s, { sleeve: hide, glove: hide, bare: hide, bracer: HIDE, trim: IRON, w: 1.08 }); fiend(s, { tone, jaw: 1.12, ear: .14 }); horns(s, { long: .26, thick: .052 }); necklace(s, BONE); pelt(s, BRISTLE)
      s.only({ until: 1 }, () => { mohawk(s, fur(0x7a2f1f, 0xa64a2a), .2) }); s.only({ gear: 1 }, () => { pauldron(s, IRON, BLACK, 1, { spike: BONE, layers: 2 }) }); s.only({ gear: 2 }, () => { cuirass(s, IRON, BLACK, { ridge: false }); dome(s, IRON, 1.03) }); s.only({ gear: 3 }, () => { cape(s, RUST, BONE); bracers(s, IRON, BLACK, 1.06) })
      s.on(HIPS); s.middle(() => { skull(s, BONE, [.2, -.02, 0], .34) }); axe(s, { blade: metal(0x9a9aa2, .5), trim: IRON, long: .74, size: 1.2, from: -.14 }); s.on(HAND[1]); s.fine(() => { s.bent(HIDE, [[0, -.2, 0], [.1, -.3, 0], [.2, -.32, 0]], .012, { round: 4 }) })
    })
  },
}
export const RIDERS = { knight, arcknight, rider }
