// Those who take the blows for others: knights, the first line behind its iron door, the warden with his ring of runes, and the
// man in the copper suit who swallows explosions.
import { figure } from '../figure'
import type { Kin } from '../kin'
import * as w from '../wear'
import type { Paint, Smith, Tailor } from '../wear'
import { ARM, band, brush, cap, CHEST, cloak, FOOT, gaze, gilt, grade, HAND, HEAD, hipsOf, HIPS, ink, limbs, PACK, pennon, PI, PROP, SHIN, sized, some, OFF } from './peopleParts'

const team = w.dyed(0xffffff), paint = w.team(0xffffff), steel = w.metal(0x9ba3ab), brass = w.metal(0xb08a4a), iron = w.iron(0x555b63), black = w.leather(0x3c302a), cream = w.cloth(0xd6cbb0), mail = w.scale(0x6e747b)

interface Plates { look: Paint; trim: Paint; under?: Paint; size?: number }
/** Plate armour from the shoulders to the toes: elbows, knees and fingers can still bend. */
export function plated(t: Tailor, { look, trim, under = mail, size = 1 }: Plates) {
  const { f, l } = t, r = hipsOf(t), h = l.shoulder[1], R = .1 * size
  limbs(t, { arm: under, fore: look, hand: look, leg: under, shin: look, foot: look, r: .058, R: .08, round: 7 })
  t.on(HIPS, () => { f.turned(under, [0, 0, 0], [[r * 1.24, -.13], [r * 1.04, .02], [r * .92, .07]], { round: 11, wide: 1.26 }); f.turned(look, [0, 0, 0], [[r * 1.3, -.085], [r * 1.2, -.02], [r * 1.24, -.018], [r * 1.02, .06]], { round: 11, wide: 1.28, crease: .5 }) })
  t.on(CHEST, () => { f.turned(look, [0, 0, 0], [[r * .96, -.05], [r * 1.0, .0], [r * 1.16, h * .4], [r * 1.24, h * .68], [r * 1.04, h * .98], [r * .6, h * 1.16], [r * .5, h * 1.3]], { round: 12, wide: 1.28, crease: 1.2 }); band(f, trim, [0, .005, 0], r * .99, .04, { round: 12, wide: 1.28 }); f.middle(() => f.plate(look, [r * 1.12, h * .5, 0], [[-.03, -.13], [.03, -.03], [.035, .06], [-.03, .13]], .03, { edge: .4 })) })
  t.pair(ARM, () => { f.ball(look, [0, .012, .014], [R * 1.1, R, R * 1.1], { round: 9, from: .38, turn: [0, 0, .3] }); band(f, trim, [0, -.012, .014], R * 1.06, .03, { round: 9, turn: [0, 0, .3] }); f.turned(look, [0, 0, 0], [[R * .86, -.12], [R * .94, -.075], [R * .88, -.07], [R * 1.0, -.02]], { round: 8, crease: .5 }) })
  t.pair(HAND, () => { f.ball(trim, [-.03, .0, .01], [.045, .05, .05], { round: 7 }); f.turned(look, [0, 0, 0], [[.054, -.165], [.076, -.075], [.06, -.06]], { round: 8 }) })
  return t.pair(SHIN, () => { f.ball(trim, [.04, .0, 0], [.05, .06, .06], { round: 7 }); f.turned(look, [.008, -l.shin, 0], [[.06, .015], [.08, l.shin * .55], [.072, l.shin * .9]], { round: 8 }) }).pair(FOOT, () => f.fine(() => { for (let k = 0; k < 3; k++) f.block(look, [.05 + k * .045, -.028 - k * .012, 0], [.05, .045, .118 - k * .012], { edge: .3, turn: [0, -.25, 0] }) }))
}
export const star = (f: Smith, look: Paint, r: number, thick = .016) => f.plate(look, [0, 0, 0], Array.from({ length: 16 }, (_, k): [number, number] => { const a = k / 16 * PI * 2, s = k % 2 ? .45 : k % 4 ? .74 : 1; return [Math.sin(a) * r * s, Math.cos(a) * r * s] }), thick, { turn: [PI / 2, 0, 0] })

export const ARMOUR: Kin = {
  knight: sized(figure('knight', { carry: 'shield', gait: 'march', shoulder: [0, .27, .19], neck: [.01, .34, 0], train: [0, -.34, 0] }, t => {
    const { f } = t, r = hipsOf(t); plated(t, { look: steel, trim: brass, size: 1.1 })
    // His colours over the steel, with a star in them.
    t.on(CHEST, () => { f.plate(team, [r * 1.2, .11, 0], [[-.085, -.13], [.085, -.13], [.1, .08], [.05, .15], [-.05, .15], [-.1, .08]], .05, { turn: [PI / 2, 0, 0] }); f.at([r * 1.2 + .032, .1, 0], () => star(f, cream, .062)) }).on(HIPS, () => { band(f, black, [0, .05, 0], r * 1.08, .045, { round: 11, wide: 1.28 }); f.drape(team, [r * 1.32, .03, 0], .2, .3, { folds: 2, deep: .015 }); f.block(brass, [r * 1.34, -.262, 0], [.03, .026, .21], { edge: 0 }) })
    t.on(HEAD, () => {
      f.turned(steel, [0, .0, 0], [[.168, .01], [.192, .1], [.194, .25], [.165, .32], [.08, .35], [0, .355]], { round: 13, wide: .95, crease: .7 }); f.block(ink, [.17, .2, 0], [.055, .02, .21], { edge: 0 }); f.block(brass, [.186, .16, 0], [.024, .29, .028], { edge: .2 }); f.block(brass, [.176, .23, 0], [.036, .026, .19], { edge: .2 }); band(f, brass, [0, .27, 0], .186, .03, { round: 13, wide: .95 })
      f.fine(() => f.both(() => { for (let k = 0; k < 6; k++) f.ball(ink, [.18 - (k % 2) * .008, .06 + (k % 3) * .034, .045 + Math.floor(k / 3) * .034], [.012, .009, .009], { round: 4 }) }))
    })
    some(t, [0, 3], () => t.on(HEAD, () => { f.horn(cream, [[-.02, .33, 0], [-.05, .5, 0], [-.18, .57, 0], [-.33, .46, 0], [-.38, .3, 0]], .062, { flat: .75 }); f.horn(team, [[-.04, .33, 0], [-.1, .43, .02], [-.22, .44, .03], [-.31, .32, .02]], .05, { flat: .75 }) }))
    some(t, [1], () => t.on(HEAD, () => { f.plate(team, [-.01, .33, 0], [[-.07, 0], [-.18, .13], [-.17, .22], [-.09, .27], [0, .285], [.09, .27], [.17, .22], [.18, .13], [.07, 0]], .035, { turn: [PI / 2, 0, 0], edge: .4 }); f.at([.012, .47, 0], () => star(f, brass, .07)) })); some(t, [2, 4], () => t.on(HEAD, () => f.both(() => f.horn(cream, [[-.01, .3, .11], [-.01, .4, .25], [.03, .55, .24]], .05, { round: 7 }))))
    // The shield bears the same star.
    t.shield(paint, 'kite', brass, { size: 1.06, sign: g => star(g, cream, .115, .02) }).sword(steel, { long: .58, wide: .056, guard: brass }); cloak(t, team, { r: r * 1.32, trim: cream, wide: .4, mark: g => star(g, cream, .105) })
    grade(t, 1, () => t.pair(ARM, () => { f.plate(brass, [0, .075, .07], [[-.08, -.02], [.08, -.02], [.06, .1], [0, .135], [-.06, .1]], .024, { turn: [0, 0, .5] }) })); grade(t, 2, () => t.on(CHEST, () => { f.tufts(w.fur(0xcfc4ac), [-.01, .27, 0], .15, 13, .1, { droop: .7, wide: 1.1 }) }))
    grade(t, 3, () => { t.on(HEAD, () => { band(f, gilt, [0, .3, 0], .176, .05, { round: 13, wide: .95 }); f.middle(() => f.around(6, .172, ([x, , z]) => f.horn(gilt, [[x, .31, z], [x * 1.06, .39, z * 1.06]], .024, { round: 4 }))) }); pennon(t, team, { tall: .74, wide: .2, long: .32, z: -.12, lean: -.12 }) })
  }), .95),

  ironvanguard: sized(figure('ironvanguard', { carry: 'bulwark', gait: 'march', hip: .52, wide: .1, shoulder: [0, .29, .22], neck: [.02, .34, 0] }, t => {
    const { f } = t, r = hipsOf(t), dark = w.iron(0x4c525a), edge = w.metal(0x8a8f94), rust = w.iron(0x7a5a48), wolf = w.fur(0x6c665c, 0x8c8474); plated(t, { look: iron, trim: edge, under: w.scale(0x44484e), size: 1.32 })
    // A bucket with a slit, riveted, and a wolf's hide around the neck.
    t.on(HEAD, () => { f.turned(dark, [.0, .0, 0], [[.18, .0], [.198, .06], [.192, .22], [.14, .33], [.05, .37], [0, .375]], { round: 11, crease: .7 }); f.plate(edge, [.155, .16, 0], [[-.1, .09], [-.02, .1], [0, .16], [.02, .1], [.1, .09], [.075, -.13], [0, -.17], [-.075, -.13]], .07, { turn: [PI / 2, 0, -.08] }); f.block(ink, [.195, .2, 0], [.03, .024, .16], { edge: 0 }); f.block(ink, [.198, .1, 0], [.03, .13, .02], { edge: 0 }); f.fine(() => f.both(() => f.studs(rust, [.185, .245, .03], [.13, .245, .13], 3, .012))) })
    brush(t, dark, { high: .07, thick: .03, from: .5, to: 2.6, r: .175 }); t.on(CHEST, () => { f.tufts(wolf, [-.01, .29, 0], .165, 14, .13, { droop: .72, wide: 1.15 }); f.tufts(wolf, [-.01, .33, 0], .13, 11, .09, { droop: .5, wide: 1.1 }) })
    t.on(HIPS, () => { band(f, black, [0, .06, 0], r * 1.06, .06, { round: 11, wide: 1.28 }); f.both(() => f.plate(iron, [.03, -.1, r * 1.42], [[-.11, .1], [.11, .1], [.095, -.1], [-.095, -.1]], .026, { turn: [0, 0, -.2] })); f.drape(team, [r * 1.3, .03, 0], .16, .3, { folds: 1, deep: .012, tails: 1 }); f.drape(team, [-r * 1.26, .03, 0], .2, .3, { folds: 1, deep: .012, tails: 1 }) })
    // A door of iron with a place to rest the spear, and teeth to stand on.
    t.on(OFF, () => {
      f.mark('guard', [.1, 0, 0]); const out: [number, number][] = [[-.27, -.45], [.27, -.45], [.29, .3], [.24, .42], [.16, .47], [-.16, .47], [-.24, .42], [-.29, .3]], s = (k: number, y = 0): [number, number][] => out.map(([a, b]) => [a * k, b * k + y])
      f.plate(edge, [.02, 0, 0], s(1), .034, { turn: [PI / 2, 0, 0] }); f.plate(iron, [.042, 0, 0], s(.93), .03, { turn: [PI / 2, 0, 0] }); f.block(paint, [.06, .0, 0], [.022, .84, .15], { edge: .1 }); f.block(edge, [.07, .02, 0], [.05, .1, .52], { edge: .2 }); f.block(edge, [.07, -.3, 0], [.045, .06, .5], { edge: .2 }); f.gem(edge, [.08, .02, 0], .075, .1, { sides: 4, foot: 0, tip: 1, turn: [0, -PI / 2, 0] })
      f.middle(() => { for (const z of [-.2, 0, .2]) f.plate(edge, [.025, -.45, z], [[-.045, .02], [.045, .02], [0, -.1]], .034, { turn: [PI / 2, 0, 0] }) }); f.fine(() => { for (const y of [.36, .02, -.3]) f.both(() => f.studs(rust, [.08, y, .13], [.08, y, .23], 2, .018)) })
    })
    t.spear(edge, { long: .62, back: .42, kind: 'partisan', size: 1.25, shaft: w.ebony })
    // Two more spears wait on the back.
    t.on(PACK, () => { f.block(black, [-.05, -.12, 0], [.05, .1, .3], { edge: .3 }); f.both(() => f.at([-.075, -.14, 0], [0, 0, .5], () => { f.rod(w.ebony, [0, -.34, 0], .014, .013, .82, { round: 5 }); f.plate(edge, [0, .47, 0], [[-.035, 0], [.035, 0], [0, .17]], .022, { sharp: true, turn: [PI / 2, 0, 0] }) })); f.turned(iron, [-.08, -.13, 0], [[.1, -.01], [.09, .02], [0, .045]], { round: 9, turn: [0, PI / 2, 0] }) })
    grade(t, 1, () => t.pair(ARM, () => { for (const k of [-1, 1]) f.horn(edge, [[k * .05, .09, .08], [k * .07, .22, .17]], .036, { round: 5 }) })); grade(t, 2, () => t.on(HEAD, () => f.both(() => f.horn(w.bone(0xc4b896), [[.0, .27, .14], [-.02, .32, .3], [.08, .47, .38]], .056, { round: 6 }))))
    grade(t, 3, () => { t.on(OFF, () => { f.block(gilt, [.03, .47, 0], [.05, .03, .34], { edge: .2 }); f.both(() => f.block(gilt, [.03, .0, .285], [.05, .66, .03], { edge: .2 })) }); pennon(t, team, { tall: .84, wide: .22, long: .36, z: .02, lean: 0 }) })
  }, 1.04), 1.0, 'load'),

  aegis: sized(figure('aegis', { carry: 'shield', gait: 'march', hip: .54, shoulder: [0, .28, .2], neck: [.01, .35, 0] }, t => {
    const { f } = t, r = hipsOf(t), pearl = w.metal(0xb9bab4), slate = w.cloth(0x4c5a6c), rune = w.lamp(0x8fb6c8), stone = w.stones(0x7b8088, .6); plated(t, { look: pearl, trim: brass, under: w.scale(0x59636f), size: 1.18 })
    // A long skirt of slate blue, pale steel above it.
    t.on(HIPS, () => { f.turned(slate, [0, 0, 0], [[r * 1.72, -.36], [r * 1.64, -.34], [r * 1.24, -.1], [r * 1.06, .03]], { round: 12, wide: 1.16, crease: 1.4 }); band(f, brass, [0, -.34, 0], r * 1.68, .035, { round: 12, wide: 1.16 }); f.drape(team, [r * 1.36, .03, 0], .19, .36, { folds: 1, deep: .012, tails: 1 }); band(f, brass, [0, .055, 0], r * 1.05, .05, { round: 11, wide: 1.28 }) })
    t.on(CHEST, () => { f.gem(rune, [r * 1.24, .1, 0], .045, .09, { sides: 6, foot: .5, tip: .5 }); f.middle(() => f.hoop(brass, [r * 1.25, .145, 0], .07, .014, { round: 9, turn: [0, PI / 2, 0] })) })
    t.on(HEAD, () => { cap(f, pearl, { from: .4 }); f.both(() => { f.plate(pearl, [.075, .085, .13], [[-.07, .13], [.08, .13], [.09, .0], [.04, -.09], [-.05, -.05]], .04, { turn: [-.2, 0, 0] }) }); f.ball(ink, [.09, .15, 0], [.075, .06, .1], { round: 8 }); gaze(f, rune, [.17, .166, .047], .012, .026, .1); f.block(brass, [.182, .2, 0], [.03, .2, .03], { edge: .25 }); band(f, brass, [0, .225, 0], .178, .04, { round: 11 }) })
    // Wings of steel on the helmet.
    t.on(HEAD, () => f.both(() => { f.at([-.02, .24, .165], [0, 0, .12], () => { f.plate(pearl, [0, 0, 0], [[.06, -.04], [.04, .06], [-.06, .2], [-.17, .32], [-.15, .2], [-.23, .22], [-.18, .1], [-.24, .09], [-.15, .0], [-.04, -.05]], .024) }) }))
    const hex = (r_: number): [number, number][] => Array.from({ length: 6 }, (_, k) => { const a = (k + .5) / 6 * PI * 2; return [Math.sin(a) * r_ * .92, Math.cos(a) * r_] })
    t.on(OFF, () => { f.mark('guard', [.1, 0, 0]).mark('glow', [.12, 0, 0]); f.plate(brass, [.01, 0, 0], hex(.36), .034, { turn: [PI / 2, 0, 0] }); f.plate(paint, [.032, 0, 0], hex(.325), .03, { turn: [PI / 2, 0, 0] }); f.plate(pearl, [.05, 0, 0], hex(.2), .03, { turn: [PI / 2, 0, 0] }); f.plate(rune, [.066, 0, 0], [[-.012, -.13], [.012, -.13], [.012, .02], [.08, .09], [.062, .108], [.012, .06], [.012, .14], [-.012, .14], [-.012, .06], [-.062, .108], [-.08, .09], [-.012, .02]], .016, { turn: [PI / 2, 0, 0] }); f.middle(() => { for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; f.block(brass, [.055, Math.cos(a) * .255, Math.sin(a) * .245], [.022, .04, .04], { edge: .2 }) } }) })
    // The ring of rune stones stands behind him like a gate.
    t.on(PACK, () => { f.block(brass, [-.04, -.08, 0], [.06, .2, .09], { edge: .25 }); f.at([-.1, .2, 0], [0, .12, 0], () => { f.hoop(brass, [0, 0, 0], .33, .015, { round: 16, turn: [0, PI / 2, 0] }); f.mark('ring', [0, 0, 0]); for (let k = 0; k < 7; k++) { const a = (k / 7 + .5 / 7) * PI * 2; f.at([0, Math.cos(a) * .33, Math.sin(a) * .33], [0, 0, a], () => { f.block(stone, [0, 0, 0], [.045, .13, .085], { edge: .22, taper: [1, .7] }); f.block(rune, [-.024, 0, 0], [.012, f.far ? .098 : .07, f.far ? .03 : .02], { edge: 0 }); f.fine(() => f.block(rune, [.024, 0, 0], [.012, .07, .02], { edge: 0 })) }) } }) })
    t.mace(brass, { long: .42, kind: 'flange', size: 1.1, shaft: w.ebony })
    grade(t, 1, () => t.pair(ARM, () => f.plate(brass, [0, .08, .075], [[-.09, -.03], [.09, -.03], [.07, .1], [0, .15], [-.07, .1]], .026, { turn: [0, 0, .55] }))); grade(t, 2, () => t.on(HEAD, () => { f.gem(rune, [.17, .27, 0], .032, .1, { sides: 5, foot: .3, tip: .5 }); f.blade(cream, [-.05, .36, .0], [-.33, .42, 0], .08, .4); f.blade(cream, [-.05, .35, .02], [-.36, .27, .05], .08, .4) }))
    grade(t, 3, () => { t.on(PACK, () => f.at([-.1, .2, 0], [0, .12, 0], () => { band(f, gilt, [0, 0, 0], .245, .03, { round: 14, turn: [0, PI / 2, 0] }); f.gem(gilt, [0, .36, 0], .045, .14, { sides: 5, tip: .7 }) })); pennon(t, team, { tall: .74, wide: .18, long: .32, z: .17, lean: .16 }) })
  }), 1.0, 'load'),

  absorbguard: sized(figure('absorbguard', { carry: 'bulwark', gait: 'stomp', hip: .5, wide: .115, thigh: .24, shin: .21, ankle: .08, shoulder: [0, .3, .23], neck: [.02, .33, 0] }, t => {
    const { f } = t, r = hipsOf(t), copper = w.metal(0xa56f4a), dull = w.iron(0x7b5a44), suit = w.leather(0x5d4c3c), quilt = w.leather(0x6d5a46), glass = w.glass(0x3c4a4e), heart = w.lamp(0xb8683c)
    limbs(t, { arm: suit, fore: quilt, hand: w.leather(0x3e332b), leg: suit, shin: quilt, foot: dull, r: .082, R: .108, round: 8, big: .98 })
    // A padded suit in thick rolls, a copper collar with bolts, and a diver's helmet.
    t.on(HIPS, () => { f.ball(suit, [0, -.02, 0], [r * 1.12, .15, r * 1.42], { round: 11 }); band(f, copper, [0, .07, 0], r * 1.1, .07, { round: 12, wide: 1.28, thick: .025 }); f.plate(team, [r * 1.32, -.12, 0], [[-.13, .13], [.13, .13], [.11, -.14], [-.11, -.14]], .03, { turn: [PI / 2, 0, 0] }); f.plate(team, [-r * 1.28, -.12, 0], [[-.13, .13], [.13, .13], [.11, -.14], [-.11, -.14]], .03, { turn: [PI / 2, 0, 0] }) })
    t.on(CHEST, () => { for (let k = 0; k < 3; k++) f.turned(k % 2 ? quilt : suit, [0, -.05 + k * .075, 0], [[r * (.96 + k * .05), 0], [r * (1.12 + k * .05), .02], [r * (1.13 + k * .05), .06], [r * (1.0 + k * .05), .085]], { round: 12, wide: 1.3 }); f.turned(copper, [0, .16, 0], [[r * 1.3, .0], [r * 1.28, .05], [r * .98, .12], [.17, .155], [.165, .2]], { round: 13, wide: 1.2, crease: .8 }); f.fine(() => f.around(6, r * 1.2, ([x, , z]) => f.block(w.brass, [x, .22, z * 1.2], [.032, .028, .032], { edge: 0 }))) })
    t.pair(ARM, () => { f.ball(copper, [0, .0, .012], [.13, .12, .13], { round: 10, from: .4, turn: [0, 0, .3] }); band(f, dull, [0, -.02, .012], .122, .035, { round: 10, turn: [0, 0, .3] }) }).pair(SHIN, () => { f.ball(copper, [.055, .0, 0], [.06, .07, .075], { round: 7 }); band(f, dull, [0, -.1, 0], .086, .05, { round: 9 }) }).pair(HAND, () => band(f, dull, [0, -.18, 0], .07, .06, { round: 8 }))
    t.on(HEAD, () => {
      f.ball(copper, [.0, .165, 0], [.2, .2, .2], { round: 12 }); f.hoop(w.brass, [.155, .175, 0], .108, .024, { round: 10, turn: [0, PI / 2, 0] }); f.ball(glass, [.135, .175, 0], [.07, .1, .1], { round: 9 }); f.fine(() => { for (const z of [-.045, 0, .045]) f.rod(w.brass, [.205, .09, z], .008, .008, .17, { round: 4 }); f.block(w.brass, [.205, .175, 0], [.014, .016, .2], { edge: 0 }) }); f.both(() => { band(f, w.brass, [.01, .19, .185], .05, .035, { round: 9, turn: [0, 0, PI / 2] }); f.ball(glass, [.01, .19, .19], [.045, .045, .02], { round: 7 }) }); f.ball(w.brass, [-.02, .375, 0], [.04, .035, .04], { round: 7 })
    })
    // Whatever goes off in front of him ends up in here.
    t.on(OFF, () => {
      const lie = { turn: [0, -PI / 2, 0] as const }; f.mark('guard', [.14, 0, 0]).mark('glow', [.13, 0, 0]); f.turned(dull, [.0, 0, 0], [[0, 0], [.4, 0], [.42, .02], [.4, .045]], { round: 18, ...lie }); f.turned(copper, [.02, 0, 0], [[.4, .025], [.36, .07], [.3, .05], [.27, .085], [.21, .055], [.18, .095], [.12, .05], [.1, .02]], { round: 18, crease: .5, ...lie }); f.ball(heart, [.045, 0, 0], [.045, .1, .1], { round: 9 }); f.middle(() => { for (let k = 0; k < 3; k++) f.at([.095, 0, 0], [0, 0, k * PI / 3], () => f.block(dull, [0, 0, 0], [.03, .24, .026], { edge: .2 })) })
      f.middle(() => { for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * PI * 2; f.block(paint, [.07, Math.cos(a) * .385, Math.sin(a) * .385], [.05, .05, .09], { edge: .2, turn: [0, 0, a] }) } })
    })
    // Tanks, pipes that let the pressure out, and a hose that leads down to the shield arm.
    t.on(PACK, () => { f.both(() => { f.turned(copper, [-.13, -.28, .095], [[0, 0], [.07, .015], [.085, .06], [.085, .3], [.07, .36], [0, .385]], { round: 10 }); band(f, dull, [-.13, -.1, .095], .083, .04, { round: 10 }); f.rod(dull, [-.15, .08, .095], .024, .024, .24, { round: 7 }); f.turned(dull, [-.15, .3, .095], [[.024, 0], [.044, .035], [.03, .04]], { round: 7 }) }); f.block(paint, [-.225, -.14, 0], [.03, .16, .13], { edge: .2 }); f.middle(() => { f.hoop(w.brass, [-.225, .02, 0], .055, .013, { round: 10, turn: [0, PI / 2, 0] }) }); f.both(() => f.bent(w.leather(0x3e332b), [[-.13, .04, .1], [-.1, .17, .2], [.03, .22, .26], [.16, .2, .2]], .026, { round: 6 })) })
    t.on(PROP, () => { f.mark('base', [.16, 0, 0]).mark('tip', [.4, 0, 0]); f.pipe(w.ebony, [-.12, 0, 0], .02, .02, .4, 6); f.turned(copper, [.24, 0, 0], [[0, 0], [.07, .0], [.08, .05], [.08, .13], [.07, .18], [0, .18]], { round: 9, turn: [0, -PI / 2, 0] }); band(f, dull, [.33, 0, 0], .078, .04, { round: 9, turn: [0, -PI / 2, 0] }) })
    grade(t, 1, () => t.pair(ARM, () => { band(f, w.brass, [.0, .08, .04], .075, .05, { round: 9, turn: [0, 0, .5] }); f.ball(glass, [0, .115, .058], [.05, .03, .05], { round: 7 }) })); grade(t, 2, () => t.on(HEAD, () => { brushOf(f, dull) })); grade(t, 3, () => { t.on(HEAD, () => band(f, gilt, [0, .255, 0], .178, .04, { round: 12 })).on(OFF, () => band(f, gilt, [.03, 0, 0], .41, .045, { round: 18, turn: [0, -PI / 2, 0] })); pennon(t, team, { tall: .84, wide: .22, long: .36, z: 0, lean: 0 }) })
  }, 1.02), 1.06, 'load'),
}
/** Three ribs of iron over the copper ball. */
function brushOf(f: Smith, look: Paint) { for (const a of [-.6, 0, .6]) f.at([0, .165, 0], [0, 0, a], () => f.hoop(look, [0, 0, 0], .205, .018, { round: 14, turn: [0, 0, PI / 2], from: .02, to: .48 })) }
