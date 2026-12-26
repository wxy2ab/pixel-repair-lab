// The kingdom's people: royal blue, ivory and gold over steel.
import { EMBER, paint, TONE } from '../../interstellar-defense/art/forge'
import type { AllyKind } from '../types'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, LEG, OFF, PROP, SHIN } from './moves'
import { person } from './rigs'
import type { Smith } from './smith'
import { arms, axe, barbute, bow, bracers, BRASS, BROWN, cape, cloth, crest, crossbow, cuirass, DARK, dome, enamel, face, fur, gem, GOLD, gown, greathelm, greaves, hammer, hood, INK, IVORY, kettle, lamp, leather, legs, LINEN, loose, MAIL, metal, type Model, OAK, OUT, PALE, panel, pauldron, pelt, PINE, quiver, shield, skin, skirt, standard, star, STEEL, strap, sword, TAN, tassets, team, trunk, wings } from './wear'

const BLUE = team(), RINGS = paint(0xaab4c2, MAIL, .5), SILVER = metal(0xdfe6ee, .7), CORE = gem(0x5fb4ff), FEATHER = paint(0xf4efe2, 0, .2), NIGHT = cloth(0x3c4866, 0x55648a)
/** Hair in the colour of whoever wears it. */
const HAIR = { ...fur(0xffffff), gloss: .8 }

const footman = person('footman', { carry: 'shield' }, { chips: 'steel', loot: ['sword', 'kite', 'helm'], edge: [[PROP, [.25, 0, 0], [.92, 0, 0]]] }, f => {
  trunk(f, { tunic: BLUE, belt: BROWN }); skirt(f, IVORY, { trim: GOLD, long: .19 }); legs(f, { cloth: LINEN, boot: DARK })
  arms(f, { sleeve: RINGS, glove: BROWN, bracer: BROWN }); face(f, { hair: false })
  f.only({ until: 1 }, () => { barbute(f, STEEL, BRASS) }); f.only({ gear: 1, until: 1 }, () => { crest(f, BLUE, { tall: .1, base: BRASS }) })
  f.only({ gear: 1 }, () => { pauldron(f, STEEL, BRASS, .9) })
  f.only({ gear: 2 }, () => { cuirass(f, STEEL, GOLD); greaves(f, STEEL, GOLD); bracers(f, STEEL, GOLD) })
  f.only({ gear: 2, until: 2 }, () => { barbute(f, STEEL, GOLD); crest(f, BLUE) })
  f.only({ gear: 3, rank: 3 }, () => { barbute(f, GOLD, STEEL); crest(f, BLUE); wings(f, STEEL, GOLD); cape(f, BLUE, GOLD); shield(f, 'kite', BLUE, GOLD, IVORY) })
  f.only({ until: 2 }, () => { shield(f, 'kite', BLUE, STEEL, IVORY) })
  // The militia comes in great numbers and in what it had at home; the guards in the best there is.
  f.only({ gear: 3, rank: 1 }, () => { kettle(f, STEEL, BRASS); hood(f, leather(0x6f5232)); shield(f, 'heater', BLUE, OAK, IVORY) })
  f.only({ gear: 3, rank: 2 }, () => { greathelm(f, STEEL, GOLD); crest(f, BLUE, { tall: .15 }); cape(f, BLUE, GOLD); tassets(f, STEEL, GOLD); shield(f, 'tower', BLUE, GOLD, GOLD) })
  sword(f)
})

// ---- archers -----------------------------------------------------------------------------------------
function archery(f: Smith) {
  trunk(f, { tunic: TAN, belt: BROWN, buckle: BRASS, w: .95 }); skirt(f, BLUE, { trim: IVORY, long: .21, points: true, w: .97 }); legs(f, { cloth: LINEN, boot: BROWN, w: .94 }); arms(f, { sleeve: IVORY, glove: BROWN, bracer: BROWN, w: .95 }); face(f, { lash: true, hair: false })
  strap(f, BROWN, BRASS, { w: .95 }); f.on(CHEST).ball(BLUE, [0, .31, 0], [.16, .065, .19], { round: 12 })
  f.only({ gear: 2 }, () => { cuirass(f, leather(0x8a5a34), GOLD, { w: .95 }) })
}
const plume = (f: Smith, look = FEATHER) => { f.middle(() => { f.on(HEAD).at([-.05, .36, .2], [.5, .5, .5], () => { f.plate(look, [0, 0, 0], [[.02, -.02], [.0, .12], [-.14, .26], [-.3, .3], [-.2, .16], [-.05, -.02]], .018, { sharp: true }) }) }) }
const bowman = person('archer', { carry: 'bow', lean: .16 }, { chips: 'cloth', loot: ['bow', 'hat'], edge: [[PROP, [.14, 0, 0], [.42, 0, 0]]], muzzle: [OFF, [.1, 0, 0]] }, f => {
  archery(f); quiver(f, BROWN, BRASS, IVORY)
  f.only({ rank: 3 }, () => { hood(f, BLUE, GOLD); plume(f); bow(f, PINE, f.gear > 1 ? GOLD : BROWN, 1.24) }); f.only({ gear: 1 }, () => { f.both(s => { if (s) f.on(ARM[s]).at([0, 0, 0], OUT, () => { for (let k = 0; k < 3; k++) f.ball(f.gear > 1 ? STEEL : BROWN, [0, -.012 - k * .042, .015], [.13 - k * .008, .11, .13 - k * .008], { round: 12, from: .5 }) }) }) })
  f.only({ gear: 3 }, () => { cape(f, BLUE, GOLD, { long: .52, w: .9 }); bracers(f, STEEL, GOLD, .95) })
  // The longbows are as tall as whoever draws them.
  f.only({ rank: 1 }, () => { f.on(HEAD).turned(BLUE, [0, .31, 0], [[.33, -.03], [.34, -.018], [.21, .02], [.2, .1], [.12, .18], [0, .2]], { round: 18 }); f.hoop(GOLD, [0, .345, 0], .214, .016, { round: 18 }); plume(f); bow(f, PINE, GOLD, 1.66) })
})
const arbalist = person('archer', { carry: 'crossbow', lean: .12 }, { chips: 'steel', loot: ['bow', 'helm'], edge: [[PROP, [.14, 0, 0], [.42, 0, 0]]], muzzle: [OFF, [.3, .04, 0]] }, f => {
  archery(f); cuirass(f, STEEL, GOLD); pauldron(f, STEEL, GOLD, .9); kettle(f, STEEL, GOLD); greaves(f, STEEL, GOLD); crossbow(f, OAK, STEEL)
  // Its own wall to load behind.
  f.on(CHEST).at([-.27, .06, 0], [Math.PI, 0, 0], () => { const rim: [number, number][] = [[-.2, -.34], [.2, -.34], [.22, .24], [.12, .36], [-.12, .36], [-.22, .24]]; panel(f, GOLD, [0, 0, 0], rim, .034, { edge: .4 }); panel(f, BLUE, [.014, 0, 0], rim.map(([x, y]) => [x * .87, y * .9]), .03); f.middle(() => { panel(f, IVORY, [.03, .02, 0], star(8, .13, .05), .018) }) })
})
const archer: Model = { ...bowman, called: { 2: arbalist } }

// ---- warriors ----------------------------------------------------------------------------------------
const NORTH = { lean: .26, heavy: .15, shoulder: [0, .275, .29], arm: .215, fore: .225, wide: .14 } as const
function northman(f: Smith) {
  const s = skin(0xeaa982)
  trunk(f, { tunic: leather(0x80563a), belt: BROWN, buckle: GOLD, w: 1.1, d: 1.08 }); skirt(f, BLUE, { trim: GOLD, long: .25, w: 1.06, d: 1.06 }); legs(f, { cloth: LINEN, boot: DARK, w: 1.06 }); arms(f, { sleeve: s, glove: BROWN, bare: s, bracer: BROWN, trim: BRASS, w: 1.16 }); face(f, { hair: false, beard: true, tone: 0xeaa982 }); pelt(f, fur(0x8d7a66, 0xc9b79c), { w: 1.12 })
  // Blue lines, painted before every battle.
  f.middle(() => { f.both(sd => { f.on(ARM[sd]); for (let k = 0; k < 2; k++) f.hoop(BLUE, [0, -.08 - k * .045, 0], .076, .01, { round: 12 }) }) })
}
const nordic = (f: Smith, look = STEEL, trim = BRASS) => { dome(f, look, 1.02, .48, .2); f.on(HEAD); f.at([0, .262, 0], [0, .2, 0], () => { f.hoop(trim, [0, 0, 0], .228, .02, { round: 20 }) }); f.bent(trim, [[.226, .3, 0], [.15, .43, 0], [0, .478, 0], [-.15, .42, 0], [-.225, .28, 0]], .018, { round: 6 }); f.both(() => { f.middle(() => { f.at([.215, .235, .07], [.24, 0, 0], () => { f.hoop(trim, [0, 0, 0], .052, .014, { round: 12, turn: [0, Math.PI / 2, 0] }) }) }) }); f.block(trim, [.236, .22, 0], [.022, .1, .03], { edge: .3 }) }
const axeman = person('warrior', { carry: 'great', ...NORTH }, { chips: 'cloth', loot: ['axe', 'helm'], edge: [[PROP, [.6, -.05, 0], [.78, -.24, 0]]] }, f => {
  northman(f); f.only({ until: 2 }, () => { nordic(f) }); f.only({ gear: 3 }, () => { nordic(f, GOLD, STEEL); wings(f, FEATHER, GOLD, 1.1); cape(f, BLUE, GOLD) })
  f.only({ gear: 1 }, () => { pauldron(f, STEEL, BRASS, 1.02, { layers: 2 }) }); f.only({ gear: 2 }, () => { cuirass(f, STEEL, GOLD, { w: 1.12, d: 1.1 }); greaves(f, STEEL, GOLD, 1.06) }); axe(f, { blade: STEEL, trim: GOLD, long: .84, size: 1.3, from: -.2, double: f.gear > 1 })
})
const fury = person('warrior', { carry: 'twin', ...NORTH, stoop: .12 }, { chips: 'cloth', loot: ['axe', 'axe'], edge: [[PROP, [.3, -.1, 0], [.62, -.24, 0]], [OFF, [.3, -.1, 0], [.62, -.24, 0]]] }, f => {
  const s = skin(0xeaa982)
  northman(f); f.on(CHEST).turned(s, [0, .0, 0], [[.17, .02], [.19, .14], [.186, .26], [.12, .335]], { wide: 1.3, round: 16 }); f.middle(() => { for (const k of [-1, 0, 1]) f.on(CHEST).block(BLUE, [.19 - Math.abs(k) * .012, .19, k * .07], [.014, .14, .02], { turn: [k * .3, .05, .35] }); f.on(HEAD).block(BLUE, [.196, .19, 0], [.02, .028, .28], { edge: .3 }) })
  f.on(HEAD).ball(HAIR, [-.02, .27, 0], [.22, .2, .215], { round: 14, from: .46, turn: [0, .5, 0] }); f.middle(() => { for (let k = 0; k < 5; k++) f.ball(HAIR, [-.1 + Math.cos(k * 1.3) * .08, .34 + (k % 2) * .05, (k - 2) * .08], [.09, .06, .05], { round: 7, turn: [0, .6, 0] }) }); wings(f, FEATHER, GOLD, .9); greaves(f, STEEL, GOLD, 1.06)
  axe(f, { blade: STEEL, trim: GOLD, long: .62, size: 1.12, from: -.12 }); axe(f, { blade: STEEL, trim: GOLD, long: .62, size: 1.12, from: -.12, bone: OFF })
})
const slayer = person('warrior', { carry: 'great', ...NORTH, heavy: .3 }, { by: 1.06, chips: 'steel', loot: ['hammer', 'helm'], edge: [[PROP, [.6, 0, 0], [.95, 0, 0]]] }, f => {
  northman(f); cuirass(f, STEEL, GOLD, { w: 1.14, d: 1.12 }); tassets(f, STEEL, GOLD, { w: 1.1, d: 1.1 }); greaves(f, STEEL, GOLD, 1.1); bracers(f, STEEL, GOLD, 1.18); pauldron(f, STEEL, GOLD, 1.2); greathelm(f, STEEL, GOLD); crest(f, BLUE, { tall: .16 }); cape(f, BLUE, GOLD); hammer(f, { head: STEEL, trim: GOLD, long: .88, from: -.16, size: 1.4 })
})
const warrior: Model = { ...axeman, called: { 1: fury, 2: slayer } }

// ---- magic -------------------------------------------------------------------------------------------
const spellblade = person('spellblade', { carry: 'spell', lean: .24, run: 2.15 }, { chips: 'light', loot: ['sword', 'plate'], edge: [[PROP, [.2, 0, 0], [1.02, 0, 0]]], muzzle: [HAND[1], [0, -.22, 0]] }, f => {
  const glow = f.calling === 1 ? paint(0xff8a3a, EMBER, .2) : f.calling === 2 ? lamp(0xa8e4ff) : paint(0xffffff, TONE, .2), stone = f.calling === 1 ? gem(0xff9a4a) : f.calling === 2 ? gem(0xc4f0ff) : CORE, trim = f.gear > 1 ? GOLD : BRASS
  trunk(f, { tunic: NIGHT, belt: BLUE, buckle: GOLD, w: .96, pouch: false }); gown(f, BLUE, trim, { long: .34, w: .98, flare: 1.4 }); panel(f.on(HIPS), IVORY, [.2, .03, 0], [[.07, 0], [.075, -.3], [0, -.36], [-.075, -.3], [-.07, 0]], .02); f.middle(() => { f.gem(stone, [.215, -.11, 0], .028, .09, { turn: [0, 0, 0] }) }); legs(f, { cloth: NIGHT, boot: DARK, greave: STEEL, trim, w: .94 }); arms(f, { sleeve: NIGHT, glove: BROWN, bracer: STEEL, trim, w: .96 })
  cuirass(f, STEEL, trim, { w: .97, ridge: false }); f.on(CHEST).gem(stone, [.18, .13, 0], .05, .14, { turn: [0, 0, 0] }); f.middle(() => { f.at([.186, .2, 0], [0, -Math.PI / 2, 0], () => { f.hoop(trim, [0, 0, 0], .064, .013, { round: 14 }) }) }); face(f, { hair: true, stern: true }); pauldron(f, STEEL, trim, .94, { layers: 2 }); f.both(s => { f.on(ARM[s]).at([0, 0, 0], OUT, () => { f.gem(stone, [0, .08, .07], .035, .12, { turn: [0, 0, .6] }) }) })
  // A circlet, and light that follows the blade.
  f.on(HEAD).at([0, .3, 0], [0, .08, 0], () => { f.hoop(trim, [0, 0, 0], .21, .018, { round: 18 }); f.gem(stone, [.212, -.03, 0], .03, .09) }); f.only({ gear: 2 }, () => { f.both(() => { f.middle(() => { f.at([.02, .3, .212], [-.2, 0, .16], () => { f.plate(trim, [0, 0, 0], [[.05, -.03], [.02, .06], [-.14, .16], [-.08, .02]], .018, { sharp: true }) }) }) }) }); f.only({ gear: 1 }, () => { cape(f, BLUE, trim, { long: .5, w: .92 }) })
  sword(f, { blade: PALE, hilt: trim, long: .94, wide: .066, glow }); f.on(PROP); f.plate(glow, [.2, 0, 0], [[0, -.022], [.62, -.03], [.78, 0], [.62, .03], [0, .022]], .036, { sharp: true }); f.gem(stone, [.09, 0, 0], .03, .075, { turn: [0, -Math.PI / 2, 0] })
  f.fine(() => { f.on(HAND[1]).ball(glow, [0, -.27, 0], [.035, .035, .035], { round: 8 }) })
})
const hero = person('hero', { carry: 'shield', lean: .2, run: 2.2 }, { chips: 'light', loot: ['great', 'kite', 'helm'], edge: [[PROP, [.25, 0, 0], [1.24, 0, 0]]], muzzle: [PROP, [1.1, 0, 0]] }, f => {
  const TRIM = GOLD, WHITE = cloth(0xf6f0e0), glow = paint(0xffffff, TONE, .2)
  trunk(f, { tunic: BLUE, belt: BROWN, buckle: GOLD }); skirt(f, WHITE, { trim: GOLD, long: .27, points: true }); tassets(f, SILVER, TRIM); legs(f, { cloth: NIGHT, boot: SILVER, greave: SILVER, trim: TRIM }); arms(f, { sleeve: RINGS, glove: SILVER, bracer: SILVER, trim: TRIM }); cuirass(f, SILVER, TRIM); f.on(CHEST).gem(CORE, [.2, .13, 0], .06, .16); f.middle(() => { f.at([.204, .21, 0], [0, -Math.PI / 2, 0], () => { f.hoop(TRIM, [0, 0, 0], .08, .018, { round: 16 }) }); f.both(() => { f.at([.19, .22, .06], [.5, 0, 0], () => { f.plate(TRIM, [0, 0, 0], [[.02, -.02], [.02, .05], [-.02, .16], [-.05, .06]], .02, { sharp: true, turn: [Math.PI / 2, 0, 0] }) }) }) })
  pauldron(f, SILVER, TRIM, 1.16); f.both(s => { f.on(ARM[s]).at([0, 0, 0], OUT, () => { f.gem(CORE, [0, .1, .09], .045, .16, { turn: [0, 0, .6] }) }) }); face(f, { hair: false }); barbute(f, SILVER, TRIM, { nose: false }); wings(f, FEATHER, TRIM, 1.5); crest(f, WHITE, { tall: .15 }); f.on(HEAD).gem(CORE, [.232, .27, 0], .034, .11)
  cape(f, WHITE, TRIM, { w: 1.24, long: .8 }); f.hung(.28, () => { f.on(CHEST); panel(f, loose(BLUE), [-.225, .28, 0], [[.1, 0], [.12, -.34], [0, -.42], [-.12, -.34], [-.1, 0]], .014) })
  shield(f, 'kite', BLUE, GOLD, IVORY, 1.1); f.on(OFF).gem(CORE, [.05, -.02, 0], .04, .12); sword(f, { blade: PALE, hilt: GOLD, long: 1.14, wide: .094, glow }); f.on(PROP); f.plate(glow, [.22, 0, 0], [[0, -.026], [.78, -.036], [.94, 0], [.78, .036], [0, .026]], .04, { sharp: true }); f.gem(CORE, [.05, 0, 0], .042, .1, { turn: [0, -Math.PI / 2, 0] })
})

// ---- constructs --------------------------------------------------------------------------------------
const FRAME = { hip: .46, wide: .19, thigh: .2, shin: .2, ankle: .1, waist: .12, shoulder: [.02, .34, .4], neck: [.09, .4, 0], arm: .3, fore: .3, feet: [.24, .1], walk: .84, run: 1.3, lift: .14, lean: .06, heavy: .7, flat: .32 } as const
function construct(f: Smith, { shell, trim, core, glow, mark }: { shell: typeof STEEL; trim: typeof STEEL; core: typeof CORE; glow: typeof CORE; mark: typeof STEEL }) {
  const { arm, fore, thigh, shin, ankle } = FRAME, joint = metal(0x6d7078, .4)
  f.on(HIPS).ball(joint, [0, 0, 0], [.16, .13, .2], { round: 12 }); f.block(shell, [.06, -.02, 0], [.2, .15, .2], { edge: .25, taper: [1, 1.2] }); f.both(() => { f.block(mark, [.02, -.05, .17], [.22, .17, .07], { edge: .25, turn: [0, 0, .25] }) })
  // A boiler for a chest, with a window to look at the fire inside.
  f.on(CHEST).turned(shell, [0, 0, 0], [[.15, -.05], [.25, .04], [.29, .18], [.28, .32], [.2, .42], [0, .44]], { wide: 1.2, round: 20 }); f.middle(() => { f.hoop(trim, [0, .04, 0], .262, .02, { round: 20 }); f.hoop(trim, [0, .33, 0], .276, .02, { round: 20 }) }); f.at([.25, .19, 0], [0, -Math.PI / 2 + .1, 0], () => { f.hoop(trim, [0, .03, 0], .125, .032, { round: 18 }); f.ball(core, [0, .02, 0], [.115, .06, .115], { round: 14, from: .5 }); f.middle(() => { for (const a of [0, 1.05, 2.1]) f.block(trim, [0, .075, 0], [.23, .014, .02], { turn: [a, 0, 0] }) }) }); f.fine(() => { for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; f.ball(trim, [Math.cos(a) * .285, .255, Math.sin(a) * .34], [.018, .018, .018], { round: 6 }) } })
  f.both(() => { f.rod(joint, [-.24, .2, .15], .05, .045, .34, { round: 9, turn: [0, .12, .1] }); f.hoop(trim, [-.285, .52, .185], .05, .016, { round: 10 }) }); f.on(HEAD).turned(shell, [0, -.02, 0], [[.13, 0], [.17, .04], [.175, .15], [.13, .24], [0, .28]], { round: 16 }); f.block(INK, [.155, .1, 0], [.05, .07, .24], { edge: .3 }); f.both(() => { f.ball(glow, [.18, .1, .06], [.018, .03, .034], { round: 8 }) }); f.block(trim, [.17, .17, 0], [.06, .035, .27], { edge: .3 }); f.block(mark, [-.01, .29, 0], [.24, .08, .05], { edge: .3 })
  f.both(s => {
    f.on(CHEST).at([.02, .37, .41], [0, 0, .34], () => { f.ball(shell, [0, 0, 0], [.215, .185, .205], { round: 15, from: .4 }); f.hoop(trim, [0, -.01, 0], .212, .026, { round: 18 }); f.ball(joint, [0, -.02, 0], [.19, .05, .18], { round: 12 }); f.ball(mark, [0, .02, 0], [.175, .175, .172], { round: 12, from: .74 }); f.middle(() => { f.gem(core, [0, .14, .1], .042, .14, { turn: [0, 0, .5] }) }) }); f.on(ARM[s]).ball(joint, [0, 0, 0], [.12, .12, .12], { round: 11 }); f.rod(joint, [0, -arm, 0], .07, .085, arm, { round: 10 }); f.block(shell, [0, -arm * .62, 0], [.17, .17, .17], { edge: .25 })
    f.on(HAND[s]).ball(joint, [0, 0, 0], [.09, .09, .09], { round: 10 }); f.turned(shell, [0, -fore + .02, 0], [[.1, 0], [.145, .03], [.15, .17], [.11, .25]], { round: 14 }); f.middle(() => { f.hoop(trim, [0, -fore + .05, 0], .148, .018, { round: 14 }); f.hoop(trim, [0, -fore + .19, 0], .15, .018, { round: 14 }) }); f.block(joint, [.0, -fore - .06, 0], [.23, .17, .23], { edge: .22 }); f.middle(() => { for (const z of [-.075, 0, .075]) f.block(trim, [.0, -fore - .15, z], [.17, .06, .05], { edge: .3 }) })
    f.on(LEG[s]).ball(joint, [0, 0, 0], [.1, .1, .1], { round: 10 }); f.rod(joint, [0, -thigh, 0], .07, .08, thigh, { round: 9 }); f.block(shell, [.03, -thigh * .5, 0], [.17, .16, .18], { edge: .25 }); f.on(SHIN[s]).ball(trim, [.02, 0, 0], [.09, .08, .09], { round: 10 }); f.turned(shell, [0, -shin - .02, 0], [[.13, 0], [.15, .05], [.115, .19]], { round: 13 }); f.on(FOOT[s]).block(joint, [.05, -ankle + .05, 0], [.34, .11, .26], { edge: .25, taper: [.75, .85] }); f.block(trim, [.17, -ankle + .06, 0], [.09, .1, .24], { edge: .3 })
  })
}
const BRICK = metal(0xb7bcc4, .4)
const mech = (() => {
  const plainOne = person('mech', { carry: 'fists', ...FRAME }, { by: 1.06, chips: 'steel', loot: ['gear', 'plate', 'gear', 'plate'], breaks: true }, f => {
    construct(f, { shell: f.gear > 1 ? SILVER : BRICK, trim: f.gear > 1 ? GOLD : BRASS, core: CORE, glow: paint(0xffffff, TONE, .2), mark: enamel() }); f.only({ gear: 1 }, () => { f.on(CHEST); standard(f, BLUE, GOLD, () => { f.ball(GOLD, [0, .03, 0], [.04, .05, .04], { round: 8 }) }, { tall: .95, wide: .3, long: .4 }) }); f.only({ gear: 3 }, () => { f.both(s => { f.on(HAND[s]); for (const z of [-.07, .07]) f.gem(CORE, [.02, -.42, z], .04, .14, { turn: [0, Math.PI, 0] }) }) })
  })
  // The great one carries its crystals outside, there is no room for them inside any more.
  const colossus = person('mech', { carry: 'fists', ...FRAME, heavy: .9 }, { by: 1.24, chips: 'steel', loot: ['gear', 'plate', 'gear', 'stone'], breaks: true }, f => {
    construct(f, { shell: SILVER, trim: GOLD, core: CORE, glow: paint(0xffffff, TONE, .2), mark: enamel() }); f.on(CHEST); for (const [x, y, z, k, a] of [[-.24, .36, 0, .09, 0], [-.22, .3, .15, .07, .4], [-.22, .3, -.15, .07, -.4]]) f.gem(CORE, [x, y, z], k, k * 4.4, { turn: [0, .4, a] }); f.both(s => { f.on(ARM[s]).at([0, 0, 0], OUT, () => { for (const [x, z, k] of [[0, .08, .07], [.1, .06, .05], [-.1, .06, .05]]) f.gem(CORE, [x, .14, z], k, k * 4, { turn: [0, x * 3, .5] }) }) })
  })
  const swarm = person('mech', { carry: 'fists', ...FRAME, thigh: .27, shin: .27, hip: .58, heavy: .3, walk: 1, run: 1.9 }, { by: .8, chips: 'steel', loot: ['gear', 'gear', 'plate'], breaks: true }, f => { construct(f, { shell: BRICK, trim: GOLD, core: CORE, glow: paint(0xffffff, TONE, .2), mark: enamel() }) })
  return { ...plainOne, called: { 1: colossus, 2: swarm } } as Model
})()

export const KINGDOM = { footman, archer, warrior, spellblade, hero, mech } as Partial<Record<AllyKind, Model>>
