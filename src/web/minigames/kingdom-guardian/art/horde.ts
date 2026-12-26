// The horde: rust, bone and dark iron. Whatever it wears it has made itself, or taken from somebody.
import { EMBER, paint, ROCK } from '../../interstellar-defense/art/forge'
import type { FoeKind } from '../types'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, LEG, OFF, PROP, SHIN } from './moves'
import { person } from './rigs'
import type { Smith } from './smith'
import { arms, axe, BLACK, BONE, bones, boulder, bracers, buckler, cape, cleaver, cloth, club, cuirass, DARK, dome, drum, fiend, fur, gem, gown, greaves, hammer, hatchet, hood, HORN, horns, INK, IRON, keg, kettle, lamp, leather, legs, LINEN, loose, MAIL, metal, type Model, mohawk, necklace, OAK, OUT, panel, pauldron, paws, pelt, pike, PINE, plain, skin, skirt, skull, staff, standard, strap, sword, tail, tassets, team, trunk } from './wear'

const RUST = team(), HIDE = leather(0x5b3a28), OLD = leather(0x4a3426), PELT = fur(0x4d3f38, 0x7d6a5c), WOLF = fur(0x5d5a5c, 0x8f8a88), CLAW = plain(0x2e2828, .5), RED_HAIR = fur(0x7a2f1f, 0xa64a2a), VIOLET = gem(0x8f7cf0), LAVA = paint(0xff7a2a, EMBER, .2), STONE = paint(0x57504e, ROCK, .2), PALE_STONE = paint(0x6f6660, ROCK, .2), DULL = metal(0x9a9aa2, .5), RUSTY = metal(0x8a6a50, .4), BRASSY = metal(0xa9803e, .5), metalled = paint(0x7f7d86, MAIL, .4)
/** Those who lead a wave carry its flag. */
const chief = (f: Smith, tall = 1.15) => { f.only({ rank: 1 }, () => { standard(f, RUST, BONE, () => { skull(f, BONE, [0, .1, 0], .55, lamp(0xff9a3c)) }, { tall }) }) }

const grunt = person('grunt', { carry: 'shield', stoop: .16, lean: .3 }, { chips: 'cloth', loot: ['cleaver', 'round', 'horned'], edge: [[PROP, [.25, -.03, 0], [.8, -.08, 0]]] }, f => {
  const tone = 0x8d6152, s = skin(tone), light = skin(0xb08a72)
  trunk(f, { tunic: s, belt: HIDE, buckle: BONE }); f.on(CHEST).ball(light, [.045, .1, 0], [.16, .17, .165], { round: 12 }); skirt(f, RUST, { trim: BONE, long: .23, points: true, sides: false }); paws(f, { hose: OLD, hide: s, wrap: LINEN })
  arms(f, { sleeve: s, glove: s, bare: s, trim: IRON, w: 1.06 }); fiend(f, { tone, jaw: 1.12, ear: .2 }); horns(f, { long: .25, thick: .052 }); strap(f, HIDE, IRON); necklace(f, BONE)
  f.only({ until: 1 }, () => { pelt(f, PELT, { back: false }); mohawk(f, RED_HAIR, .1) })
  f.only({ gear: 1 }, () => { pauldron(f, IRON, BLACK, .9, { spike: BONE, layers: 2 }); bracers(f, HIDE, IRON, 1.04) })
  f.only({ gear: 2 }, () => { cuirass(f, IRON, BLACK, { ridge: false }); skull(f, BONE, [.19, .17, 0], .36) })
  f.only({ gear: 2 }, () => { dome(f, IRON, 1.02); f.middle(() => { f.on(HEAD).block(IRON, [.226, .25, 0], [.022, .15, .035], { edge: .3 }) }) })
  f.only({ gear: 3 }, () => { greaves(f, IRON, BLACK); tassets(f, IRON, BLACK) })
  buckler(f, OAK, IRON, IRON, .2, 6); cleaver(f); chief(f)
})
const runner = person('runner', { carry: 'twin', stoop: .26, lean: .46, run: 2.3, lift: .26, feet: [.15, .16] }, { chips: 'cloth', loot: ['dagger', 'dagger'], edge: [[PROP, [.14, 0, 0], [.46, 0, 0]], [OFF, [.14, 0, 0], [.46, 0, 0]]] }, f => {
  const tone = 0x7c5a62, s = skin(tone)
  trunk(f, { tunic: s, belt: HIDE, buckle: IRON, w: .8, d: .84, pouch: true }); skirt(f, RUST, { long: .18, points: true, sides: false, w: .85, d: .85 }); paws(f, { hose: s, hide: s, w: .78, wrap: RUST }); arms(f, { sleeve: s, glove: s, w: .78 })
  fiend(f, { tone, ear: .34, tusk: false, snout: .7, eye: 0xffd05a, jaw: .85 }); horns(f, { long: .13, thick: .034, up: 1.2, at: [.06, .36, .1] }); tail(f, s, { long: .5, tuft: RUST }); strap(f, HIDE, IRON, { w: .82, d: .84 })
  // A scarf, for the speed of it.
  f.on(CHEST).ball(RUST, [0, .315, 0], [.15, .06, .17], { round: 12 }); f.hung(.3, () => { f.middle(() => { for (const z of [-.05, .04]) panel(f, loose(RUST), [-.15, .3, z], [[.05, 0], [.06, -.34], [0, -.42], [-.045, -.32], [-.04, 0]], .014, { pitch: -.6 }) }) })
  f.only({ gear: 1 }, () => { bracers(f, HIDE, IRON, .8) }); f.only({ gear: 2 }, () => { pauldron(f, IRON, BLACK, .66, { layers: 2 }); f.middle(() => { f.on(HEAD).at([.0, .27, 0], [0, .2, 0], () => { f.hoop(IRON, [0, 0, 0], .204, .028, { round: 18 }) }) }) }); f.only({ gear: 3 }, () => { dome(f, IRON, 1, .6) })
  const blade = (bone: number) => sword(f, { blade: DULL, hilt: IRON, wrap: DARK, long: .4, wide: .052, bone }); blade(PROP); blade(OFF); chief(f, 1)
})
const pikeman = person('pikeman', { carry: 'pike', stoop: .06 }, { chips: 'steel', loot: ['pike', 'hat'], edge: [[PROP, [1.2, 0, 0], [1.75, 0, 0]]] }, f => {
  const tone = 0x8f6a58
  trunk(f, { tunic: RUST, belt: HIDE, buckle: IRON }); skirt(f, HIDE, { trim: IRON, long: .24 }); legs(f, { cloth: OLD, boot: DARK, trim: IRON }); arms(f, { sleeve: LINEN, glove: HIDE, bracer: HIDE, trim: IRON }); fiend(f, { tone, ear: .12 })
  f.fine(() => { for (let y = 0; y < 3; y++) for (let z = -1; z <= 1; z++) f.on(CHEST).ball(IRON, [.186 - y * .004, .07 + y * .07, z * .085], [.012, .014, .014], { round: 6 }) })
  f.only({ until: 1 }, () => { kettle(f, IRON, BLACK); f.on(HEAD).rod(BONE, [0, .47, 0], .03, 0, .13, { round: 7 }) }); f.only({ gear: 1 }, () => { pauldron(f, HIDE, IRON, .88, { layers: 3 }) })
  f.only({ gear: 2 }, () => { cuirass(f, IRON, BLACK); dome(f, IRON, 1.03, .42); f.on(HEAD).block(IRON, [.21, .15, 0], [.05, .1, .2], { edge: .3, taper: [.8, .8] }); horns(f, { look: IRON, long: .16, thick: .04 }) }); f.only({ gear: 3 }, () => { greaves(f, IRON, BLACK); tassets(f, IRON, BLACK) })
  pike(f, { shaft: PINE, head: DULL, trim: IRON, flag: RUST, size: 1.25 }); chief(f)
})
const bomber = person('bomber', { carry: 'keg', lean: .12, run: 1.7, lift: .26 }, { by: .73, chips: 'wood', loot: ['plank'] }, f => {
  const tone = 0x9a7a4c, s = skin(tone)
  trunk(f, { tunic: s, belt: HIDE, buckle: BRASSY }); skirt(f, RUST, { trim: HIDE, long: .2 }); paws(f, { hose: OLD, hide: s, wrap: LINEN }); arms(f, { sleeve: s, glove: HIDE, bare: s }); fiend(f, { tone, ear: .3, jaw: 1.05, tusk: false, eye: 0xffe08a })
  // Goggles against the sparks, and soot where they did not help.
  f.on(HEAD).at([0, .25, 0], [0, .1, 0], () => { f.hoop(HIDE, [0, 0, 0], .204, .022, { round: 18 }) }); f.both(() => { f.at([.19, .235, .078], [.12, -Math.PI / 2, 0], () => { f.hoop(BRASSY, [0, .02, 0], .056, .018, { round: 12 }); f.ball(gem(0xffb050), [0, .012, 0], [.05, .02, .05], { round: 10 }) }) })
  f.middle(() => { for (const [x, z, t] of [[.02, .04, .1], [-.05, -.06, .13], [-.12, .03, .09]]) f.rod(INK, [x, .39, z], .035, .004, t, { round: 6, turn: [z * 5, -x * 4, z * 5] }) })
  f.only({ gear: 1 }, () => { strap(f, HIDE, BRASSY) }); f.only({ gear: 2 }, () => { pauldron(f, IRON, BLACK, .8, { layers: 2 }) }); keg(f)
})
const hurler = person('hurler', { carry: 'hurl', stoop: .1, lean: .22 }, { chips: 'cloth', loot: ['axe', 'axe', 'bone'], edge: [[PROP, [.2, -.04, 0], [.42, -.12, 0]]] }, f => {
  const tone = 0x9a6a4a, s = skin(tone)
  trunk(f, { tunic: s, belt: HIDE, buckle: IRON, w: .98 }); skirt(f, WOLF, { long: .2 }); skirt(f, RUST, { trim: BONE, long: .27, points: true, sides: false }); paws(f, { hose: OLD, hide: s, wrap: HIDE }); arms(f, { sleeve: s, glove: s, bare: s, w: 1.05, bracer: HIDE, trim: IRON }); fiend(f, { tone, ear: .16 }); mohawk(f, RED_HAIR, .24); necklace(f, BONE)
  strap(f, HIDE, IRON); strap(f, HIDE, IRON, { flip: true })
  // More of them at the belt and on the back.
  f.on(CHEST); for (const [z, t] of [[.09, .5], [-.09, -.5]]) f.at([-.21, .16, z], [Math.PI / 2, 1.2 + t * .3, t], () => { f.middle(() => { f.pipe(OAK, [-.2, 0, 0], .018, .018, .42, 6); f.plate(DULL, [.17, 0, 0], [[-.03, 0], [-.09, -.13], [.03, -.17], [.1, -.12], [.03, 0]], .024, { sharp: true }) }) })
  f.both(() => { f.on(HIPS).at([.02, -.04, .22], [0, -1.35, 0], () => { f.fine(() => { f.pipe(OAK, [-.08, 0, 0], .015, .015, .26, 6); f.plate(DULL, [.12, 0, 0], [[-.02, 0], [-.06, -.09], [.02, -.115], [.07, -.08], [.02, 0]], .02, { sharp: true }) }) }) })
  f.only({ gear: 1 }, () => { pauldron(f, HIDE, IRON, .84, { layers: 2, spike: BONE }) }); f.only({ gear: 2 }, () => { f.on(HEAD).at([.0, .315, 0], [0, .1, 0], () => { f.hoop(IRON, [0, 0, 0], .19, .03, { round: 18 }) }) }); f.only({ gear: 3 }, () => { cuirass(f, HIDE, IRON) }); hatchet(f, PROP, 1.25); chief(f)
})
const berserker = person('berserker', { carry: 'twin', stoop: .2, lean: .34, heavy: .25, shoulder: [.02, .29, .32], arm: .23, fore: .24, wide: .15 }, { chips: 'cloth', loot: ['axe', 'axe', 'skull'], edge: [[PROP, [.3, -.1, 0], [.62, -.24, 0]], [OFF, [.3, -.1, 0], [.62, -.24, 0]]] }, f => {
  const tone = 0x8a4f40, s = skin(tone), paintwork = skin(0xd8c8ae)
  trunk(f, { tunic: s, belt: HIDE, buckle: BONE, w: 1.22, d: 1.16 }); f.on(CHEST).ball(s, [.07, .2, .1], [.12, .1, .125], { round: 10 }); f.ball(s, [.07, .2, -.1], [.12, .1, .125], { round: 10 }); skirt(f, RUST, { trim: BONE, long: .27, points: true, w: 1.12, d: 1.1 }); paws(f, { hose: OLD, hide: s, wrap: PELT, w: 1.12 })
  arms(f, { sleeve: s, glove: s, bare: s, w: 1.34, trim: IRON }); bracers(f, IRON, BLACK, 1.3); fiend(f, { tone, jaw: 1.2, eye: 0xff8a3a, ear: .1 }); mohawk(f, RED_HAIR, .2); pelt(f, WOLF, { w: 1.24 }); necklace(f, BONE)
  // War paint, and the upper half of something with teeth for a hat.
  f.middle(() => { for (const k of [-1, 0, 1]) f.on(CHEST).block(paintwork, [.196 - Math.abs(k) * .012, .2 + k * .012, k * .07 + .06], [.014, .13, .022], { turn: [k * .3, .05, .4] }); f.on(HEAD).block(paintwork, [.19, .19, .0], [.02, .03, .3], { edge: .3 }) })
  horns(f, { long: .3, thick: .06, back: .2 }); f.only({ gear: 1 }, () => { pauldron(f, IRON, BLACK, 1.12, { spike: BONE, layers: 2 }) }); f.only({ gear: 2 }, () => { f.on(HEAD).ball(BONE, [-.0, .27, 0], [.212, .2, .2], { round: 14, from: .54, turn: [0, .16, 0] }); f.both(() => { f.ball(INK, [.15, .39, .075], [.05, .04, .05], { round: 9 }); f.middle(() => { f.bent(BONE, [[.12, .3, .1], [.2, .29, .085], [.215, .23, .08]], [.03, .024, .003], { round: 6 }) }) }); f.on(HIPS); skull(f, BONE, [.2, -.02, 0], .4) }); f.only({ gear: 3 }, () => { greaves(f, IRON, BLACK, 1.1) })
  axe(f, { blade: DULL, trim: IRON, long: .62, size: 1.12, from: -.12 }); axe(f, { blade: DULL, trim: IRON, long: .62, size: 1.12, from: -.12, bone: OFF }); chief(f, 1.25)
})
const HORNED = [[0, .1], [.03, .075], [.09, .1], [.13, .16], [.12, .06], [.07, -.0], [.055, -.07], [.025, -.12], [0, -.13]] as const
const legion = person('legion', { carry: 'shield' }, { chips: 'steel', loot: ['tower', 'cleaver', 'helm'], edge: [[PROP, [.25, 0, 0], [.76, 0, 0]]] }, f => {
  trunk(f, { tunic: RUST, belt: HIDE, buckle: IRON }); skirt(f, HIDE, { trim: IRON, long: .23 }); legs(f, { cloth: OLD, boot: DARK, greave: IRON, trim: BLACK }); arms(f, { sleeve: metalled, glove: HIDE, bracer: IRON, trim: BLACK }); cuirass(f, IRON, BLACK, { ridge: false }); fiend(f, { ear: 0 })
  pauldron(f, IRON, RUSTY, .92, { layers: 3 }); dome(f, IRON, 1.04, .4); f.on(HEAD).turned(IRON, [.01, .02, 0], [[.17, 0], [.215, .05], [.226, .16]], { round: 16 }); f.block(BLACK, [.23, .16, 0], [.022, .22, .04], { edge: .3 }); horns(f, { look: IRON, long: .14, thick: .044, up: 1.3 })
  f.only({ gear: 1 }, () => { f.middle(() => { mohawk(f, RED_HAIR, .22) }) }); f.only({ gear: 2 }, () => { tassets(f, IRON, RUSTY); pauldron(f, IRON, RUSTY, 1, { layers: 1, spike: BONE }) }); f.only({ gear: 3 }, () => { cape(f, RUST, BONE) })
  // A wall on one arm, with the sign of the horde.
  shieldOf(f); sword(f, { blade: DULL, hilt: IRON, wrap: DARK, long: .66, wide: .07 }); chief(f)
})
function shieldOf(f: Smith) {
  const rim: [number, number][] = [[0, .42], [.2, .4], [.255, .3], [.255, -.28], [.2, -.38], [0, -.42], [-.2, -.38], [-.255, -.28], [-.255, .3], [-.2, .4]]
  f.on(OFF); panel(f, BLACK, [0, 0, 0], rim, .045, { edge: .4 }); panel(f, RUST, [.016, 0, 0], rim.map(([x, y]) => [x * .86, y * .9]), .036, { edge: .3 })
  f.middle(() => { panel(f, BONE, [.036, -.02, 0], [...HORNED.map(([x, y]) => [x * 1.25, y * 1.25] as const), ...HORNED.slice(1, -1).reverse().map(([x, y]) => [-x * 1.25, y * 1.25] as const)], .022) })
  f.fine(() => { for (const [z, y] of rim) f.ball(IRON, [.024, y * .95, z * .95], [.016, .016, .016], { round: 6 }); f.block(HIDE, [-.03, .02, 0], [.02, .03, .24]) }); f.block(IRON, [.04, .22, 0], [.03, .05, .42], { edge: .3 }); f.block(IRON, [.04, -.26, 0], [.03, .05, .4], { edge: .3 })
}
const acolyte = person('acolyte', { carry: 'staff', walk: .8, run: 1.2, lift: .07, lean: .1 }, { chips: 'cloth', loot: ['staff', 'hat'], edge: [[PROP, [.5, 0, 0], [.8, 0, 0]]], muzzle: [PROP, [.72, 0, 0]] }, f => {
  const robe = cloth(0x64506a, 0x7a6476), tone = 0x8c6a68, s = skin(tone)
  trunk(f, { tunic: robe, belt: RUST, buckle: BONE, pouch: false }); legs(f, { cloth: OLD, boot: DARK, trim: IRON }); gown(f, robe, RUST, { long: .42 }); arms(f, { sleeve: robe, glove: s, trim: IRON }); f.both(sd => { f.on(HAND[sd]).turned(robe, [0, -.17, 0], [[.115, 0], [.09, .08], [.066, .17]], { round: 9 }); f.middle(() => { f.hoop(RUST, [0, -.165, 0], .112, .012, { round: 12 }) }) })
  fiend(f, { tone, eye: 0xb7a2ff, ear: 0, tusk: true }); hood(f, robe, RUST); horns(f, { long: .2, thick: .04, at: [.05, .38, .12] })
  panel(f.on(HIPS), RUST, [.2, .03, 0], [[.07, 0], [.075, -.34], [0, -.4], [-.075, -.34], [-.07, 0]], .02); f.middle(() => { panel(f, BONE, [.214, -.16, 0], [[0, .06], [.045, 0], [0, -.06], [-.045, 0]], .014) })
  f.fine(() => { f.on(HIPS).block(leather(0x6d2f24), [.06, -.06, .23], [.15, .18, .05], { edge: .2, turn: [.2, 0, 0] }); f.block(BONE, [.06, -.06, .23], [.13, .16, .056], { turn: [.2, 0, 0] }) }); necklace(f, VIOLET)
  f.only({ gear: 1 }, () => { pauldron(f, IRON, BONE, .84, { layers: 2 }) }); f.only({ gear: 2 }, () => { f.on(CHEST); skull(f, BONE, [.19, .2, 0], .34, lamp(0xb7a2ff)) }); f.only({ gear: 3 }, () => { cape(f, RUST, BONE) }); staff(f, { stone: VIOLET, trim: BONE, shaft: OAK, claws: 4 }); chief(f)
})
const brute = person('brute', { carry: 'great', stoop: .14, lean: .16, heavy: .5, walk: .95, run: 1.6, hip: .5, thigh: .24, shin: .22, wide: .17, shoulder: [.02, .3, .36], neck: [.05, .37, 0], arm: .24, fore: .25, feet: [.21, .14], flat: .26, cape: [-.26, .3, 0] }, { chips: 'steel', loot: ['hammer', 'plate', 'horned'], edge: [[PROP, [.5, 0, 0], [.95, 0, 0]]] }, f => {
  const tone = 0x7f5a4c, s = skin(tone)
  trunk(f, { tunic: OLD, belt: HIDE, buckle: BONE, w: 1.42, d: 1.42 }); cuirass(f, IRON, BLACK, { w: 1.46, d: 1.5, ridge: false }); skirt(f, RUST, { trim: IRON, long: .27, points: true, w: 1.3, d: 1.34 }); tassets(f, IRON, BLACK, { w: 1.3, d: 1.34 }); legs(f, { cloth: OLD, boot: DARK, greave: IRON, trim: BLACK, w: 1.24 }); arms(f, { sleeve: s, glove: IRON, bare: s, w: 1.42, trim: BLACK }); bracers(f, IRON, BLACK, 1.4)
  fiend(f, { tone, jaw: 1.15, ear: 0 }); dome(f, IRON, 1.05, .43); f.on(HEAD).turned(IRON, [.02, -.0, 0], [[.18, 0], [.226, .05], [.236, .17]], { round: 16 }); f.block(INK, [.238, .225, 0], [.03, .05, .27], { edge: .2 }); f.both(() => { f.ball(lamp(0xffa23c), [.248, .226, .07], [.012, .018, .034], { round: 7 }) }); f.block(BLACK, [.246, .13, 0], [.024, .16, .05], { edge: .3 }); f.fine(() => { f.both(() => { for (let k = 0; k < 3; k++) f.ball(INK, [.236, .08 + k * .036, .07], [.01, .01, .016], { round: 5 }) }) }); horns(f, { long: .3, thick: .062, up: .9, back: -.1 })
  pauldron(f, IRON, BLACK, 1.42, { spike: IRON, layers: 3 }); f.middle(() => { for (const [z, y] of [[.1, .13], [-.1, .13], [0, .2]]) f.on(CHEST).rod(BLACK, [.26, y, z], .028, 0, .08, { round: 6, turn: [0, -Math.PI / 2, 0] }) })
  f.only({ gear: 2 }, () => { f.on(HIPS); skull(f, BONE, [.25, 0, 0], .48) }); f.only({ gear: 3 }, () => { cape(f, RUST, BONE, { w: 1.3, long: .66 }) }); hammer(f, { head: DULL, trim: IRON, long: .86, from: -.16, size: 1.42 }); chief(f, 1.3)
})
const drummer = person('drummer', { carry: 'drum', lean: .06, heavy: .4, walk: .9, run: 1.5, wide: .16, shoulder: [0, .29, .33], arm: .23, fore: .24, feet: [.2, .12], flat: .25 }, { by: .9, chips: 'wood', loot: ['drum', 'club', 'club'] }, f => {
  const tone = 0x94705a, s = skin(tone), HEADSKIN = plain(0xd9c39a, .25)
  trunk(f, { tunic: s, belt: HIDE, buckle: BONE, w: 1.36, d: 1.4 }); f.on(CHEST).ball(s, [.05, .04, 0], [.2, .2, .25], { round: 14 }); skirt(f, RUST, { trim: BONE, long: .28, w: 1.28, d: 1.3 }); paws(f, { hose: OLD, hide: s, wrap: HIDE, w: 1.16 }); arms(f, { sleeve: s, glove: s, bare: s, w: 1.22, trim: IRON, bracer: HIDE })
  fiend(f, { tone, jaw: 1.25, ear: .22 }); horns(f, { long: .34, thick: .06, up: 1.2 }); mohawk(f, RED_HAIR, .15); pelt(f, PELT, { w: 1.24 }); drum(f, HEADSKIN, RUST, LINEN)
  for (const bone of [PROP, OFF]) { f.on(bone).pipe(OAK, [-.06, 0, 0], .016, .016, .34, 6); f.ball(LINEN, [.3, 0, 0], [.05, .044, .044], { round: 8 }) }
  // Two small flags that nod with every beat.
  f.both(() => { f.on(CHEST).rod(OAK, [-.2, .0, .16], .016, .012, .95, { round: 6, turn: [0, .06, .22] }); f.hung(.92, () => { panel(f, loose(RUST), [-.24, .9, .36], [[.13, 0], [.12, -.34], [0, -.26], [-.12, -.34], [-.13, 0]], .014) }); f.middle(() => { f.ball(BONE, [-.25, .96, .37], [.03, .04, .03], { round: 7 }) }) }); f.only({ gear: 1 }, () => { pauldron(f, IRON, BLACK, 1.1, { layers: 2 }) }); f.only({ gear: 2 }, () => { f.on(HEAD).at([0, .29, 0], [0, .1, 0], () => { f.hoop(IRON, [0, 0, 0], .208, .034, { round: 18 }) }) })
})
const necromancer = person('necromancer', { carry: 'staff', stoop: .14, walk: .8, run: 1.2, lift: .08, lean: .06, hip: .62, thigh: .3, shin: .28 }, { by: .88, chips: 'cloth', loot: ['staff', 'skull', 'bone'], muzzle: [PROP, [.86, .06, 0]] }, f => {
  const robe = cloth(0x4a4256, 0x655a72), pale = skin(0xc4bab0), SHROUD = cloth(0x786a78)
  trunk(f, { tunic: robe, belt: RUST, buckle: BONE, pouch: false, w: .95 }); legs(f, { cloth: robe, boot: DARK, trim: IRON, cuff: false }); gown(f, robe, BONE, { long: .56, flare: 1.6, torn: true }); gown(f, SHROUD, RUST, { long: .3, flare: 1.4, torn: true, w: 1.06, d: 1.06 })
  arms(f, { sleeve: robe, glove: pale, trim: BONE, w: .9 }); f.both(s => { f.on(HAND[s]).turned(robe, [0, -.17, 0], [[.14, 0], [.1, .09], [.064, .18]], { round: 9 }) })
  f.on(HEAD).ball(INK, [0, .2, 0], [.17, .18, .17], { round: 12 }); skull(f, BONE, [.06, .2, 0], .84, lamp(0x9f8cff)); hood(f, robe, RUST); f.both(() => { f.bent(BONE, [[.0, .4, .1], [-.02, .5, .2], [.03, .62, .21], [.12, .68, .15]], [.04, .034, .022, .003], { round: 7 }) })
  f.both(s => { f.on(ARM[s]).at([0, 0, 0], OUT, () => { skull(f, BONE, [.02, .055, .05], .6, lamp(0x9f8cff), [.5, 0, .2]) }) }); f.fine(() => { for (let k = -2; k <= 2; k++) f.on(CHEST).bent(BONE, [[.06, .3 - Math.abs(k) * .01, k * .05], [.17, .2, k * .055], [.18, .1, k * .04]], .012, { round: 5 }) }); necklace(f, BONE)
  // A backbone for a staff, with something that still looks around at its end.
  f.on(PROP); f.pipe(BONE, [-.62, 0, 0], .018, .02, 1.36, 7); f.middle(() => { for (let k = 0; k < 11; k++) f.ball(BONE, [-.55 + k * .115, 0, 0], [.03, .042, .036], { round: 7 }) }); f.at([.82, 0, 0], [0, 0, 0], () => { skull(f, BONE, [.05, 0, 0], .66, lamp(0x9f8cff), [0, -1.3, 0]); f.both(() => { f.bent(BONE, [[.04, -.02, .1], [.14, -.04, .2], [.27, .02, .16]], [.026, .02, .003], { round: 6 }) }) }); f.gem(VIOLET, [.99, 0, 0], .045, .16, { turn: [0, -Math.PI / 2, 0] })
  f.hung(0, () => { f.middle(() => { for (const x of [.55, .62]) f.at([x, -.02, 0], [0, 0, 0], () => { f.plate(loose(RUST), [0, 0, 0], [[.03, 0], [.02, -.26], [-.03, -.22], [-.03, 0]], .012) }) }) })
})
const skeleton = person('skeleton', { carry: 'sword', stoop: .1, lean: .2 }, { chips: 'bone', loot: ['bone', 'skull'], breaks: true, edge: [[PROP, [.2, 0, 0], [.72, 0, 0]]] }, f => {
  bones(f, BONE); f.on(HEAD); f.rod(BONE, [-.02, -.04, 0], .03, .03, .12, { round: 6 }); skull(f, BONE, [.02, .2, 0], 1, lamp(0x9f8cff)); f.only({ gear: 0 }, () => { skirt(f, cloth(0x574b57), { long: .22, points: true, sides: false, w: .8, d: .7 }) })
  f.on(HEAD).ball(RUSTY, [-.01, .25, 0], [.206, .2, .19], { round: 13, from: .56, turn: [0, .3, .1] }); f.fine(() => { f.at([0, .27, 0], [0, .3, .1], () => { f.hoop(BLACK, [0, 0, 0], .196, .014, { round: 14 }) }) }); f.both(s => { if (!s) f.on(ARM[s]).at([0, 0, 0], OUT, () => { f.ball(RUSTY, [0, .0, .01], [.1, .09, .1], { round: 9, from: .5 }) }) })
  sword(f, { blade: RUSTY, hilt: BLACK, wrap: DARK, long: .56, wide: .06 })
})

// ---- giants ------------------------------------------------------------------------------------------
const HULK = { hip: .46, wide: .19, thigh: .22, shin: .21, ankle: .08, waist: .12, shoulder: [.05, .36, .42], neck: [.14, .4, 0], arm: .3, fore: .31, feet: [.24, .14], walk: .92, run: 1.4, lift: .14, lean: .12, stoop: .2, heavy: .8, flat: .3, grip: .34 } as const
/** Torso and limbs of somebody who is as broad as he is tall. */
function hulk(f: Smith, look: ReturnType<typeof skin>, belly: ReturnType<typeof skin>, hose: ReturnType<typeof skin>, k = 1) {
  const { arm, fore, thigh, shin, ankle } = HULK
  f.on(HIPS).ball(hose, [0, -.0, 0], [.2 * k, .15, .25 * k], { round: 14 }); f.on(CHEST).ball(look, [-.02, .22, 0], [.25 * k, .27, .37 * k], { round: 18 }); f.ball(belly, [.08, .03, 0], [.23 * k, .22, .28 * k], { round: 16 }); f.both(() => { f.ball(look, [.12, .24, .14 * k], [.13 * k, .11, .155 * k], { round: 12 }) }); f.fine(() => { f.ball(DARK, [.31 * k, .0, 0], [.012, .018, .018], { round: 7 }) })
  f.both(s => {
    f.on(ARM[s]).ball(look, [0, -.02, 0], [.145 * k, .15, .145 * k], { round: 12 }); f.rod(look, [0, -arm, 0], .09 * k, .125 * k, arm, { round: 11 }); f.ball(look, [-.02, -arm * .45, 0], [.12 * k, .12, .115 * k], { round: 10 }); f.on(HAND[s]).ball(look, [0, 0, 0], [.095 * k, .09, .095 * k], { round: 10 }); f.rod(look, [0, -fore + .04, 0], .075 * k, .1 * k, fore - .03, { round: 11 }); f.ball(look, [.0, -fore * .36, 0], [.112 * k, .13, .105 * k], { round: 10 })
    f.ball(look, [.01, -fore, 0], [.108 * k, .1, .1 * k], { round: 11 }); f.fine(() => { for (let i = 0; i < 4; i++) f.ball(look, [.085 * k, -fore + .055 - i * .037, 0], [.045 * k, .023, .055 * k], { round: 7 }) })
    f.on(LEG[s]).rod(hose, [0, -thigh, 0], .1 * k, .14 * k, thigh + .03, { round: 11 }); f.on(SHIN[s]).ball(look, [.01, 0, 0], [.1 * k, .09, .1 * k], { round: 10 }); f.rod(look, [0, -shin, 0], .085 * k, .1 * k, shin, { round: 11 }); f.on(FOOT[s]).ball(look, [.06, -ankle + .06, 0], [.17 * k, .075, .115 * k], { round: 11 }); f.middle(() => { for (const z of [-.07, 0, .07]) f.pipe(CLAW, [.17 * k - Math.abs(z) * .5, -ankle + .045, z * k], .03, .004, .075, 6) })
  })
}
const ogre = person('ogre', { carry: 'great', ...HULK }, { by: 1.02, chips: 'cloth', loot: ['club', 'plank', 'plate'], edge: [[PROP, [.5, 0, 0], [1, 0, 0]]] }, f => {
  const tone = 0x8f6f5c, s = skin(tone), light = skin(0xb39178)
  hulk(f, s, light, OLD); fiend(f, { tone, jaw: 1.35, ear: .14, size: .94, eye: 0xffb14a }); f.on(HEAD).both(() => { f.bent(BONE, [[.17, .07, .09], [.24, .1, .11], [.25, .2, .115]], [.034, .028, .003], { round: 7 }) }); mohawk(f, RED_HAIR, .12)
  f.on(HIPS).turned(HIDE, [0, .06, 0], [[.21, -.05], [.235, -.04], [.235, .04], [.21, .05]], { wide: 1.22, round: 18 }); skull(f, BONE, [.25, .05, 0], .52); f.at([0, .04, 0], () => { skirt(f, PELT, { long: .3, w: 1.45, d: 1.42 }); skirt(f, RUST, { trim: BONE, long: .38, points: true, sides: false, w: 1.55, d: 1.5 }) })
  f.on(CHEST).at([0, .2, 0], [0, 0, .62], () => { f.turned(HIDE, [0, 0, 0], [[.25, -.05], [.275, -.04], [.275, .04], [.25, .05]], { wide: 1.44, round: 20, crease: 1.4 }) }); f.middle(() => { for (let k = 0; k < 3; k++) f.ball(IRON, [.262 - k * .012, .27 - k * .085, .13 - k * .12], [.022, .026, .026], { round: 7 }) })
  f.both(s => { f.on(HAND[s]).turned(HIDE, [0, -.23, 0], [[.092, 0], [.11, .02], [.124, .12], [.112, .15]], { round: 12 }); f.middle(() => { for (const y of [-.21, -.1]) f.hoop(IRON, [0, y, 0], y < -.15 ? .104 : .12, .014, { round: 12 }) }) })
  f.only({ gear: 1 }, () => { f.both(s => { if (!s) f.on(ARM[s]).at([0, 0, 0], OUT, () => { f.ball(IRON, [0, .02, .02], [.18, .16, .18], { round: 13, from: .48 }); f.hoop(BLACK, [0, .02, .02], .18, .018, { round: 16 }); for (const [x, z] of [[0, .08], [.09, .04], [-.09, .04]]) f.rod(BONE, [x, .12, z], .036, 0, .16, { round: 6, turn: [0, x * 5, .6] }) }) }) })
  f.only({ gear: 2 }, () => { dome(f, IRON, .98, .55); f.on(CHEST).turned(IRON, [.03, .0, 0], [[.24, 0], [.275, .1], [.255, .26]], { wide: 1.3, round: 18 }); f.middle(() => { f.hoop(BLACK, [.03, .1, 0], .28, .016, { round: 18 }) }) }); f.only({ gear: 3 }, () => { horns(f, { long: .3, thick: .07 }) }); club(f, { thick: .15, long: 1.18, from: -.24, spikes: 9 })
})
const titan = person('titan', { carry: 'great', ...HULK, neck: [.16, .37, 0], stoop: .24, heavy: 1 }, { by: 1.02, chips: 'cloth', loot: ['stone', 'plank', 'plate'], edge: [[PROP, [.7, 0, 0], [1.15, 0, 0]]] }, f => {
  const tone = 0x79655e, s = skin(tone), light = skin(0x9a8478)
  hulk(f, s, light, OLD, 1.06)
  // One eye is enough.
  f.on(HEAD).ball(s, [.01, .18, 0], [.19, .19, .185], { round: 15 }); f.ball(s, [.07, .08, 0], [.16, .11, .17], { round: 13 }); f.block(s, [.165, .245, 0], [.09, .055, .22], { edge: .4, turn: [0, .25, 0] }); f.ball(plain(0xf0e2c0, .6), [.165, .19, 0], [.04, .055, .068], { round: 11 }); f.ball(lamp(0xffa63c), [.198, .188, 0], [.014, .032, .032], { round: 9 }); f.fine(() => { f.ball(INK, [.21, .188, 0], [.005, .016, .016], { round: 7 }) }); f.block(INK, [.222, .06, 0], [.02, .026, .15], { edge: .3 }); f.both(() => { f.bent(BONE, [[.19, .04, .07], [.25, .07, .085], [.255, .16, .09]], [.03, .024, .003], { round: 7 }) }); f.rod(IRON, [-.01, .33, 0], .09, .0, .2, { round: 8 }); f.at([-.01, .31, 0], [0, .16, 0], () => { f.hoop(IRON, [0, 0, 0], .165, .034, { round: 16 }) })
  f.on(HIPS).turned(IRON, [0, .05, 0], [[.22, -.07], [.25, -.05], [.25, .05], [.22, .07]], { wide: 1.22, round: 18 }); f.at([0, .04, 0], () => { skirt(f, HIDE, { trim: IRON, long: .36, w: 1.55, d: 1.5 }); skirt(f, RUST, { trim: BONE, long: .42, points: true, sides: false, w: 1.65, d: 1.62 }) }); for (const z of [-.13, 0, .13]) skull(f, BONE, [.255 - Math.abs(z) * .2, .05, z], .4)
  // Chains it has torn off a wall, and stones for later in a net on its back.
  f.on(CHEST).at([0, .2, 0], [0, 0, .6], () => { f.turned(IRON, [0, 0, 0], [[.265, -.04], [.292, -.03], [.292, .03], [.265, .04]], { wide: 1.46, round: 20, crease: 1.4 }) }); f.middle(() => { for (let k = 0; k < 6; k++) f.hoop(BLACK, [.27 - Math.abs(k - 2.5) * .02, .36 - k * .065, .22 - k * .09], .036, .012, { round: 8, turn: [k % 2 ? .5 : 1.3, 1.2, 0] }) }); boulder(f, PALE_STONE, [-.32, .34, .1], [.17, .16, .17], 5); boulder(f, STONE, [-.32, .24, -.16], [.16, .17, .15], 9); boulder(f, PALE_STONE, [-.36, .08, .02], [.15, .14, .16], 12); f.middle(() => { f.bent(LINEN, [[-.16, .5, .18], [-.46, .4, .06], [-.48, .1, 0], [-.2, -.04, 0]], .018, { round: 5 }); f.bent(LINEN, [[-.16, .5, -.18], [-.48, .34, -.1], [-.46, .1, .08], [-.2, -.02, .1]], .018, { round: 5 }) })
  f.both(sd => { f.on(HAND[sd]).turned(IRON, [0, -.24, 0], [[.1, 0], [.125, .02], [.135, .13], [.12, .16]], { round: 12 }); f.middle(() => { f.hoop(BLACK, [0, -.15, 0], .135, .02, { round: 12 }); f.hoop(IRON, [.13, -.15, 0], .035, .012, { round: 8, turn: [0, 1.5, 0] }) }); f.on(ARM[sd]).at([0, 0, 0], OUT, () => { f.ball(IRON, [0, .02, .02], [.2, .17, .2], { round: 14, from: .48 }); f.hoop(BLACK, [0, .02, .02], .2, .02, { round: 16 }); f.middle(() => { for (const [x, z] of [[0, .1], [.1, .04], [-.1, .04]]) f.rod(BONE, [x, .13, z], .036, 0, .15, { round: 6, turn: [0, x * 5, .6] }) }) }) })
  // Half a tower at the end of a beam.
  f.on(PROP).pipe(OAK, [-.26, 0, 0], .05, .06, 1.24, 9); boulder(f, STONE, [1.02, 0, 0], [.25, .23, .23], 3); f.middle(() => { for (const x of [.86, 1.12]) f.at([x, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(IRON, [0, 0, 0], .215, .026, { round: 12 }) }); for (let k = 0; k < 6; k++) f.at([1.0, 0, 0], [0, 0, k * 1.05], () => { f.rod(IRON, [k % 2 ? .06 : -.06, .19, 0], .036, 0, .15, { round: 6 }) }) })
  f.only({ gear: 2 }, () => { f.on(CHEST).turned(IRON, [.04, .02, 0], [[.26, 0], [.3, .1], [.28, .27]], { wide: 1.3, round: 18 }) })
})
const GOLEM = { ...HULK, arm: .36, fore: .36, neck: [.18, .3, 0], stoop: .2, thigh: .2, shin: .2, hip: .43 } as const
const golem = person('golem', { carry: 'fists', ...GOLEM }, { by: 1.06, chips: 'ember', loot: ['stone', 'stone', 'ember', 'stone'], breaks: true }, f => {
  const { arm, fore, thigh, shin, ankle } = GOLEM
  // Fire inside, and what has cooled down outside.
  f.on(HIPS).ball(LAVA, [0, 0, 0], [.19, .13, .22], { round: 11 }); boulder(f, STONE, [.1, 0, 0], [.13, .12, .2], 21); boulder(f, STONE, [-.09, .0, .1], [.13, .12, .13], 22); boulder(f, STONE, [-.09, .0, -.1], [.13, .12, .13], 23)
  f.on(CHEST).ball(LAVA, [0, .2, 0], [.23, .25, .34], { round: 14 }); boulder(f, PALE_STONE, [-.12, .26, 0], [.24, .27, .36], 31); boulder(f, STONE, [.14, .28, .19], [.17, .17, .2], 32, [.2, 0, .1]); boulder(f, STONE, [.14, .28, -.19], [.17, .17, .2], 33, [-.2, 0, -.1]); boulder(f, PALE_STONE, [.15, .05, 0], [.14, .12, .2], 34); f.middle(() => { f.gem(gem(0xff8a3a), [.24, .16, 0], .06, .15, { turn: [0, -Math.PI / 2, 0], foot: .3 }); for (const [x, y, z, k] of [[-.2, .5, .14, .1], [-.26, .46, -.1, .12], [-.12, .54, 0, .09]]) f.gem(STONE, [x, y, z], k, k * 2.4, { sides: 5, turn: [z * 2, .5, z * 2] }) })
  f.on(HEAD).rock(STONE, [.02, .13, 0], [.17, .15, .17], 41, { rough: .1 }); f.block(STONE, [.12, .2, 0], [.13, .07, .26], { edge: .2, turn: [0, .2, 0] }); f.block(PALE_STONE, [.12, .03, 0], [.14, .09, .2], { edge: .2 }); f.both(() => { f.ball(lamp(0xffb347), [.176, .13, .066], [.02, .024, .036], { round: 8 }) }); f.block(LAVA, [.186, .075, 0], [.02, .02, .13])
  f.both(s => {
    f.on(ARM[s]).ball(LAVA, [0, 0, 0], [.13, .13, .13], { round: 10 }); f.at([0, 0, 0], OUT, () => { boulder(f, PALE_STONE, [0, .06, .05], [.21, .18, .2], 51); f.middle(() => { f.gem(STONE, [0, .16, .1], .075, .22, { sides: 5, turn: [0, 0, .5] }) }) }); f.rod(LAVA, [0, -arm, 0], .08, .09, arm, { round: 9 }); boulder(f, STONE, [0, -arm * .55, 0], [.13, .14, .13], 52)
    f.on(HAND[s]).ball(LAVA, [0, 0, 0], [.1, .1, .1], { round: 9 }); boulder(f, STONE, [0, -fore * .4, 0], [.15, .17, .15], 53); boulder(f, PALE_STONE, [.01, -fore - .02, 0], [.2, .18, .19], 54); f.middle(() => { for (const z of [-.09, 0, .09]) boulder(f, STONE, [.14, -fore - .05, z], [.07, .07, .05], 55 + z * 100) })
    f.on(LEG[s]).ball(LAVA, [0, 0, 0], [.12, .11, .12], { round: 9 }); boulder(f, STONE, [0, -thigh * .55, 0], [.15, .15, .15], 61); f.on(SHIN[s]).ball(LAVA, [0, 0, 0], [.1, .09, .1], { round: 9 }); boulder(f, PALE_STONE, [0, -shin * .6, 0], [.15, .15, .15], 62); f.on(FOOT[s]).block(STONE, [.05, -ankle + .06, 0], [.34, .13, .27], { edge: .25, taper: [.8, .8] })
  })
})
const overlord = person('overlord', { carry: 'sword', hip: .56, wide: .17, thigh: .27, shin: .25, waist: .12, shoulder: [.02, .36, .4], neck: [.08, .43, 0], arm: .28, fore: .29, feet: [.24, .16], walk: 1, run: 1.5, lift: .14, lean: .1, stoop: .1, heavy: .8, flat: .28, cape: [-.27, .38, 0] }, { by: .92, chips: 'ember', loot: ['great', 'plate', 'ember'], edge: [[PROP, [.3, 0, 0], [1.4, 0, 0]]], muzzle: [HAND[1], [0, -.3, 0]] }, f => {
  const dark = metal(0x6a5a5e, .52), BURNT = skin(0x86503f), rim = metal(0xb0733c, .55)
  trunk(f, { tunic: BURNT, belt: HIDE, buckle: BONE, w: 1.42, d: 1.36, pouch: false })
  f.on(CHEST).turned(dark, [0, 0, 0], [[.18, -.04], [.2, .06], [.25, .22], [.24, .33], [.15, .41]], { wide: 1.44, round: 18 }); f.middle(() => { f.hoop(rim, [0, .415, 0], .15, .02, { round: 16 }) }); f.both(() => { f.ball(dark, [.13, .24, .13], [.14, .12, .155], { round: 12 }); f.block(LAVA, [.2, .1, .08], [.03, .13, .03], { turn: [.4, 0, .5] }) }); skull(f, BONE, [.26, .24, 0], .46, lamp(0xffa040))
  skirt(f, RUST, { trim: rim, long: .46, points: true, w: 1.32, d: 1.3 }); tassets(f, dark, rim, { w: 1.34, d: 1.3 }); legs(f, { cloth: OLD, boot: dark, greave: dark, trim: rim, w: 1.3 }); arms(f, { sleeve: BURNT, glove: dark, bracer: dark, trim: rim, bare: BURNT, w: 1.5 }); f.both(s => { f.on(HAND[s]); f.middle(() => { for (const y of [-.1, -.2]) f.rod(dark, [.07, y, 0], .03, 0, .14, { round: 6, turn: [0, -1.1, 0] }) }) })
  pauldron(f, dark, rim, 1.72, { layers: 3, spike: BONE }); f.both(s => { f.on(ARM[s]).at([0, 0, 0], OUT, () => { f.bent(HORN, [[0, .14, .12], [0, .3, .26], [.02, .52, .26]], [.07, .05, .004], { round: 8 }) }) })
  fiend(f, { tone: 0x86503f, eye: 0xffc04a, ear: 0, jaw: 1.15 }); f.on(HEAD).turned(dark, [0, .27, 0], [[.215, 0], [.222, .04], [.2, .12], [.12, .2], [0, .23]], { round: 16 }); f.middle(() => { f.at([0, .3, 0], () => { f.hoop(rim, [0, 0, 0], .22, .02, { round: 18 }); for (let k = -2; k <= 2; k++) f.at([0, 0, 0], [k * .42, 0, 0], () => { f.rod(rim, [.21, .01, 0], .03, .002, .17 - Math.abs(k) * .03, { round: 6, turn: [0, -.18, 0] }) }) }) })
  horns(f, { long: .52, thick: .085, up: .95, back: .1, at: [.02, .33, .16] }); f.middle(() => { f.on(HEAD).at([.1, .02, 0], () => { for (let k = -1; k <= 1; k++) f.rod(LAVA, [.05, -.02, k * .06], .04, .002, .15, { round: 6, turn: [0, Math.PI - .2, 0] }) }) }); cape(f, RUST, rim, { w: 1.75, long: .92 })
  // It has never gone out.
  f.on(PROP).pipe(HIDE, [-.16, 0, 0], .036, .036, .28, 8); f.ball(rim, [-.18, 0, 0], [.06, .06, .06], { round: 9 }); f.block(dark, [.14, 0, 0], [.07, .42, .1], { edge: .3 }); f.both(() => { f.bent(BONE, [[.14, .2, 0], [.24, .27, 0], [.36, .24, 0]], [.035, .028, .003], { round: 6 }) }); f.plate(dark, [.16, 0, 0], [[0, -.1], [.5, -.12], [1.02, -.14], [1.28, 0], [1.02, .14], [.5, .12], [0, .1]], .05, { sharp: true }); f.plate(LAVA, [.2, 0, 0], [[0, -.045], [.94, -.07], [1.16, 0], [.94, .07], [0, .045]], .062, { sharp: true })
})

export const HORDE = { grunt, runner, pikeman, bomber, hurler, berserker, legion, acolyte, brute, drummer, necromancer, skeleton, ogre, titan, golem, overlord } as Partial<Record<FoeKind, Model>>
