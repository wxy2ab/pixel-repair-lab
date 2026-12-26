// The people who work on the towers. There are few of them, and each belongs to several towers or levels: what he wears on top of his
// plain clothes comes with his rank, 0 on a tower of the first level up to 4 on one that has taken a branch.
import { DWARF, figure } from '../figure'
import { CHEST, HEAD, OFF, PROP } from '../moves'
import * as w from '../wear'
import type { Paint, Smith } from '../smith'

const pale = w.skin(w.PALE), tan = w.skin(w.TAN), linen = w.cloth(w.LINEN), blue = w.dyed(0xffffff), navy = w.dyed(0xa8b0bc), brown = w.cloth(0x6b5840), apron = w.leather(0x7d5634), grey = w.cloth(0x77736c)
const ball = (look: Paint, r: number) => (f: Smith) => { f.ball(look, [0, .03, 0], [r, r, r], { round: 12 }) }

/** Shoots from the archers' decks. */
export const BOWMAN = figure('tower bowman', { carry: 'bow', train: [0, -.3, 0] }, t => {
  t.torso(linen).arms(linen, { hand: pale, fore: w.hide }).legs(brown).human(pale).hair(w.fur(0x7d5230), 'short').hat(blue, 'bandana').tunic(blue, { long: .16, belt: w.hide, trim: linen }).boots(w.hide).quiver().bow()
  t.f.rank(1, () => { t.strap(w.hide).gauntlets(w.leather(0x8a6038), w.brass) }).rank(2, () => { t.helmet(w.steel, 'kettle').pauldrons(w.steel, w.brass, 'round', .85) }).rank(3, () => { t.cape(navy, { wide: .34, long: .32 }).cuirass(w.steel, w.brass) }).rank(4, () => { t.helmet(w.steel, 'winged', w.gold) })
})
export const CROSSBOWMAN = figure('tower crossbowman', { carry: 'crossbow' }, t => {
  const coat = w.cloth(0x8a7a58)
  t.torso(coat).arms(coat, { hand: tan }).legs(grey).human(tan, { beard: w.fur(0x6a5038) }).hair(w.fur(0x5e4630), 'short').hood(w.cloth(0x6d5b42), { peak: .06 }).tunic(coat, { long: .17, belt: w.black, trim: w.hide }).boots(w.black).crossbow()
  t.f.rank(1, () => { t.gauntlets(w.hide, w.rust) }).rank(2, () => { t.pauldrons(w.dark, w.brass, 'layer', .9) }).rank(3, () => { t.cuirass(w.dark, w.brass) }).rank(4, () => { t.scarf(blue) })
})
/** Hands up what is thrown or shot. */
const loader = (name: string, coat: Paint, load: (f: Smith) => void, hat: 'bandana' | 'fez' = 'bandana', cap: Paint = w.cloth(0xa5603a)) => figure(name, { carry: 'load', gait: 'swagger', hip: .48, thigh: .23, shin: .21, shoulder: [0, .27, .19] }, t => {
  t.torso(linen, { fat: .12 }).arms(tan, { bare: true, r: .062 }).legs(coat).human(tan, { beard: w.fur(0x5b3a24) }).hat(cap, hat, w.brass).tunic(apron, { long: .2, belt: w.black }).boots(w.black).gauntlets(w.hide).on(PROP, load)
  t.f.rank(1, () => { t.strap(w.black) }).rank(2, () => { t.pauldrons(w.leather(0x5a3c28), w.brass, 'layer', .9) }).rank(3, () => { t.cuirass(w.copper, w.brass, { back: false }) }).rank(4, () => { t.pauldrons(w.brass, w.gold, 'spike', .95) })
}, 1.08)
export const GUNNER = loader('tower gunner', grey, ball(w.iron(0x43464e), .125), 'bandana', blue)
/** Pushes home what the other one brings. */
export const RAMMER = figure('tower rammer', { carry: 'tool', gait: 'swagger', hip: .49, thigh: .23, shin: .22, shoulder: [0, .27, .185] }, t => {
  t.torso(linen, { fat: .08 }).arms(linen, { hand: tan }).legs(grey).human(tan, { beard: w.fur(0x5b3a24) }).hair(w.fur(0x5b3a24), 'short').hat(blue, 'bandana').tunic(blue, { long: .15, belt: w.black, trim: linen }).boots(w.black).on(PROP, f => { f.pipe(w.pole(0xc09a62), [-.34, 0, 0], .018, .018, 1.0, 6); f.pipe(w.fur(0xe0d6c0), [.6, 0, 0], .06, .055, .17, 9); f.pipe(w.brass, [.56, 0, 0], .035, .035, .05, 8) })
  t.f.rank(1, () => { t.strap(w.black).gauntlets(w.hide) }).rank(2, () => { t.pauldrons(w.leather(0x5a3c28), w.brass, 'layer', .9) }).rank(3, () => { t.cuirass(w.copper, w.brass, { back: false }).helmet(w.steel, 'morion', w.brass) }).rank(4, () => { t.pauldrons(w.brass, w.gold, 'spike', .95) })
}, 1.04)
export const BOMBER = loader('tower bomber', w.cloth(0x5c4a3a), f => { ball(w.iron(0x34363e), .14)(f); f.rod(w.brass, [0, .15, 0], .035, .032, .05, { round: 8 }); f.bent(w.plain(0xc8b48a), [[0, .19, 0], [.02, .25, .01], [.06, .28, .0]], .011, { round: 5 }); f.ball(w.ember(0xf08a30), [.065, .285, 0], [.026, .026, .026], { round: 6 }) }, 'fez', w.cloth(0xb98a3a))
export const ROCKETEER = loader('tower rocketeer', w.cloth(0x50586a), f => { f.at([0, .02, 0], [Math.PI / 2, 0, 0], () => { f.turned(w.plain(0xe6dcc6), [-.2, 0, 0], [[.05, 0], [.062, .05], [.062, .26], [0, .42]], { round: 9, turn: [0, -Math.PI / 2, 0] }); for (let k = 0; k < 3; k++) f.at([-.16, 0, 0], [0, 0, k * 2.09], () => f.plate(w.cloth(0xb0562e), [0, .06, 0], [[-.06, 0], [.07, 0], [-.05, .08]], .014)) }) }, 'bandana', w.cloth(0x50586a))
/** Hammers, pulls and turns what has to be hammered, pulled and turned. */
export const SMITH = figure('tower smith', { carry: 'tool', gait: 'swagger', ...DWARF, hip: .42, thigh: .2, shin: .18 }, t => {
  t.torso(linen, { fat: .16 }).arms(tan, { bare: true, r: .064 }).legs(brown).human(tan, { beard: w.fur(0x8d4f28) }).hat(w.leather(0x5b4230), 'bandana').tunic(apron, { long: .17, belt: w.black }).boots(w.black).gauntlets(w.hide).mace(w.iron(0x5a5f68), { kind: 'hammer', long: .3, size: .8 })
  t.f.rank(1, () => { t.strap(w.black) }).rank(2, () => { t.pauldrons(w.leather(0x5a3c28), w.brass, 'round', .9) }).rank(3, () => { t.helmet(w.copper, 'cap', w.brass) }).rank(4, () => { t.pauldrons(w.brass, w.gold, 'spike', .9) })
}, 1.12)
/** Whoever raises a staff: robes of the tower's own colour, more gold with every rank. */
const adept = (name: string, robe: number, stone: Paint, head: 'wizard' | 'hood', { beard, trim = w.brass, sash = 0xb48a3c, shaft = w.oak, top }: { beard?: Paint; trim?: Paint; sash?: number; shaft?: Paint; top?: (f: Smith) => void } = {}) => figure(name, { carry: 'staff', train: [0, -.3, 0] }, t => {
  const r = w.cloth(robe), d = w.cloth(w.shade(robe, .72))
  t.robe(r, { trim: d, sash: w.cloth(sash) }).sleeves(r, trim).arms(r, { hand: pale }).human(pale, { beard }).staff(shaft, top ?? w.crystal(stone, trim)); if (head === 'wizard') t.hat(r, 'wizard', trim); else t.hood(d, { peak: .12 })
  t.f.rank(2, () => { t.on(CHEST, f => { f.turned(trim, [0, t.l.shoulder[1] * .62, 0], [[.235, 0], [.24, .012], [.17, .1], [.1, .15]], { round: 14, wide: 1.1 }) }) }).rank(3, () => { t.cape(d, { wide: .36, long: .3 }) }).rank(4, () => { t.pauldrons(w.gold, undefined, 'wing', 1.1) })
})
export const MAGE = adept('tower mage', 0x8a80a8, w.gem(0xb49cf0), 'wizard', { beard: w.fur(0xe4dfd4) })
export const STORMER = adept('tower stormer', 0x44607a, w.gem(0x9ad4f0), 'hood', { trim: w.copper, sash: 0x8a5a38 })
export const SAGE = adept('tower sage', 0x8d7f9a, w.gem(0xf0e0b8), 'hood', { beard: w.fur(0xc8c0b0), trim: w.brass })
export const WARDEN = adept('tower warden', 0x52696a, w.gem(0x8fbab4), 'hood', { trim: w.steel, sash: 0x5a5248, shaft: w.dark })
export const GRAVEKEEPER = adept('tower gravekeeper', 0x3d3848, w.gem(0xa8e0dc), 'hood', { trim: w.bone(w.BONE), sash: 0x6a5a48, shaft: w.ebony, top: w.skullTop(w.lamp(0x9adcd4)) })
/** Beats the drum for those who ride or march out. */
export const DRUMMER = figure('tower drummer', { carry: 'drum', gait: 'march' }, t => {
  t.torso(linen).arms(linen, { hand: tan }).legs(brown).human(tan, { beard: w.fur(0x4a3524) }).hair(w.fur(0x4a3524), 'short').hat(blue, 'bandana').tunic(blue, { long: .16, belt: w.hide, trim: linen }).boots(w.hide).drum(blue, w.plain(0xeadfc6), w.brass, 1.15).pair([PROP, OFF], f => { f.pipe(w.oak, [-.06, 0, 0], .014, .012, .3, 6); f.ball(linen, [.25, 0, 0], [.035, .032, .032], { round: 7 }) })
  t.f.rank(1, () => { t.gauntlets(w.hide, w.brass) }).rank(2, () => { t.helmet(w.steel, 'kettle', w.brass) }).rank(3, () => { t.pauldrons(w.steel, w.brass, 'layer', .95) }).rank(4, () => { t.helmet(w.steel, 'winged', w.gold) })
})
/** Keeps an eye on the gate, and on the banner. */
export const SERGEANT = figure('tower sergeant', { carry: 'spear', gait: 'march', train: [0, -.3, 0], hip: .52 }, t => {
  t.torso(grey).arms(grey, { hand: pale }).legs(brown).human(pale, { beard: w.fur(0x9a6a3a) }).tunic(blue, { long: .19, belt: w.hide, trim: linen }).boots(w.black).helmet(w.steel, 'nasal', w.brass).spear(w.steel, { kind: 'halberd', long: .62, back: .55, size: .95 })
  t.f.rank(1, () => { t.gauntlets(w.steel, w.brass) }).rank(2, () => { t.pauldrons(w.steel, w.brass, 'layer', 1) }).rank(3, () => { t.cuirass(w.steel, w.brass).cape(navy, { wide: .38, long: .32 }) }).rank(4, () => { t.greaves(w.steel, w.gold); t.on(HEAD, f => { for (let k = 0; k < 7; k++) { const a = .8 + k * .3; f.blade(w.dyed(0xffffff), [Math.cos(a) * .17, .19 + Math.sin(a) * .2, 0], [Math.cos(a) * .27 - .05, .21 + Math.sin(a) * .34, 0], .05, .4) } }) })
})
export const GROOM = figure('tower groom', { carry: 'spear', gait: 'stroll' }, t => {
  t.torso(linen).arms(linen, { hand: pale }).legs(brown).human(pale).hair(w.fur(0xb8843f), 'short').hat(w.cloth(0xbca678), 'straw').tunic(w.cloth(0x7a6844), { long: .14, belt: w.hide }).boots(w.black, w.hide, { tall: .85 }).spear(w.iron(0x6a6f78), { kind: 'trident', long: .55, back: .45, size: .9 })
  t.f.rank(1, () => { t.scarf(blue) }).rank(3, () => { t.pauldrons(w.leather(0x6a4630), w.brass, 'layer', .9) })
})
export const KNIGHT = figure('tower lancer', { carry: 'pike', gait: 'march', train: [0, -.32, 0] }, t => {
  t.torso(w.steel).arms(w.steel).legs(w.steel).cuirass(w.steel, w.brass).pauldrons(w.steel, w.brass, 'layer', 1.05).gauntlets(w.steel, w.brass).greaves(w.steel, w.brass).tabard(blue, w.brass).helmet(w.steel, 'barbute', w.brass).cape(navy, { long: .32 }).spear(w.steel, { kind: 'lance', long: .85, back: .45, shaft: w.pole(0xd8cdb4) })
  t.f.rank(3, () => { t.helmet(w.steel, 'winged', w.brass) }).rank(4, () => { t.pauldrons(w.gold, undefined, 'wing', 1.1) })
})
export const ELF = figure('tower elf', { carry: 'bow', gait: 'glide', hip: .56, thigh: .27, shin: .25, wide: .075, shoulder: [0, .26, .155], train: [0, -.32, 0] }, t => {
  const leaf = w.cloth(0x6d8a78), silver = w.cloth(0xd6d8d0)
  t.torso(silver).arms(silver, { hand: pale, r: .046 }).legs(leaf, { r: .064 }).head(pale).ears(pale, 'long', .8).eyes(w.plain(0x24404a), { r: .021, at: [.152, .185, .056] }).nose(pale, .035, .02).hair(w.fur(0xcba85c), 'long').on(HEAD, f => { f.both(() => { f.ball(w.fur(0xcba85c), [.085, .275, .062], [.082, .058, .088], { round: 9, turn: [.35, -.5, .35] }); f.horn(w.fur(0xcba85c), [[.06, .27, .13], [.075, .12, .158], [.06, -.06, .15]], .04, { round: 6, flat: .6 }) }) }).tunic(leaf, { long: .19, belt: w.brass, trim: w.brass }).boots(w.leather(0x8a7450), w.brass).quiver(w.leather(0x8a7450), w.cloth(0xe8e4d4)).bow(w.wood(0xe0d4b4), { kind: 'recurve', tip: w.gold })
  t.f.rank(1, () => { t.gauntlets(w.leather(0x9a845c), w.brass) }).rank(2, () => { t.cape(w.cloth(0x587a72), { wide: .32, long: .34, tails: 3 }) }).rank(3, () => { t.pauldrons(w.polished(0xc8ccc4), w.gold, 'layer', .85) }).rank(4, () => { t.crown(w.gold, w.gem(0x9ad8e0), 5) })
}, .94)
export const RATKEEPER = figure('tower ratkeeper', { carry: 'lantern', gait: 'scuttle', hip: .44, thigh: .21, shin: .19, hunch: .3, neck: [.05, .3, 0], train: [0, -.26, 0] }, t => {
  const coat = w.cloth(0x6a5546), patch = w.cloth(0x8f7a4a)
  t.torso(coat, { fat: .14 }).arms(coat, { hand: pale }).legs(grey).human(pale).nose(pale, .09, .03).hair(w.fur(0x9a9488), 'ring').tunic(coat, { long: .24, belt: patch, trim: patch, flare: 1.45 }).boots(w.black).hat(w.cloth(0x4a4038), 'top', w.cloth(0xc49a40)).lantern(w.iron(0x4c4a48), w.lamp(0xf0b050))
  t.f.rank(1, () => { t.scarf(w.cloth(0xc49a40)) }).rank(2, () => { t.pack(w.hide, patch) }).rank(3, () => { t.pauldrons(w.fur(0x8a7c6a), undefined, 'fur', .95) }).rank(4, () => { t.crown(w.brass, w.gem(0xe0a840), 5) })
})
export const PILOT = figure('tower pilot', { carry: 'horn', gait: 'stroll' }, t => {
  const coat = w.leather(0x8a5c36)
  t.torso(coat).arms(coat, { hand: pale }).legs(w.cloth(0x9a8a66)).human(pale, { beard: w.fur(0xc08a4a) }).helmet(w.leather(0x6a4428), 'cap', w.hide).on(HEAD, f => { f.both(() => { f.hoop(w.brass, [.155, .2, .058], .042, .012, { round: 10, turn: [0, -Math.PI / 2, 0] }); f.ball(w.glass(0x9ac8d8), [.15, .2, .058], [.014, .036, .036], { round: 8 }) }) }).tunic(coat, { long: .18, belt: w.black, trim: w.fur(0xd8ccb4) }).boots(w.black, w.fur(0xd8ccb4)).scarf(blue).horn_(w.brass, w.gold, .8)
  t.f.rank(2, () => { t.pauldrons(w.fur(0xd8ccb4), undefined, 'fur', .9) }).rank(3, () => { t.strap(w.black).gauntlets(w.hide, w.brass) }).rank(4, () => { t.helmet(w.leather(0x6a4428), 'winged', w.gold) })
})
export const NOMAD = figure('tower nomad', { carry: 'bow', gait: 'swagger', hip: .48, thigh: .23, shin: .21 }, t => {
  const coat = w.cloth(0x667e80), furs = w.fur(0xb8a184)
  t.torso(coat).arms(coat, { hand: tan, fore: w.hide }).legs(brown).human(tan, { beard: w.fur(0x2e2620) }).hair(w.fur(0x2e2620), 'braid').tunic(coat, { long: .24, belt: w.cloth(0xc08a3a), trim: furs, flare: 1.4 }).boots(w.hide, furs).on(HEAD, f => { f.turned(furs, [0, .2, 0], [[.2, 0], [.225, .05], [.19, .1]], { round: 13 }); f.turned(coat, [0, .28, 0], [[.18, 0], [.11, .12], [0, .2]], { round: 12 }); f.ball(w.brass, [0, .49, 0], [.03, .035, .03], { round: 7 }) }).quiver(w.hide, w.cloth(0xd8c090)).bow(w.wood(0x7a4a2c), { kind: 'recurve', size: .9 })
  t.f.rank(2, () => { t.mane(furs, .9) }).rank(3, () => { t.pauldrons(w.leather(0x7a4a2c), w.brass, 'layer', .95).cuirass(w.leather(0x7a4a2c), w.brass, { back: false }) }).rank(4, () => { t.pauldrons(w.brass, w.gold, 'spike', .9) })
})
/** All of them, for whoever wants to look at them side by side. */
export const TOWER_CREW = [BOWMAN, CROSSBOWMAN, GUNNER, RAMMER, BOMBER, ROCKETEER, SMITH, MAGE, STORMER, SAGE, WARDEN, GRAVEKEEPER, DRUMMER, SERGEANT, GROOM, KNIGHT, ELF, RATKEEPER, PILOT, NOMAD]
