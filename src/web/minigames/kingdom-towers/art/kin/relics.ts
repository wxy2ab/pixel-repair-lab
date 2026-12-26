// Things that heroes call down or set up: the rally flag, a gate of stones, a spear out of the sky, a shield as high as two men.
import type { Kin } from '../kin'
import { blend, built, CLOTH_BLUE, type Colours, FACING, hide, iron, type Mason, PI, type Point2, shade, SLATE_BLUE, star, steel, type Vec, w } from './masonry'

const FINE: Colours = { roof: SLATE_BLUE, cloth: CLOTH_BLUE, trim: 0xa88c55, glow: 0xffc47a, wall: 0x8f897c, wood: 0x6b5d4c }

const flag = built('flag', FINE, t => {
  const { f } = t; for (let k = 0; k < 6; k++) { const a = k * 1.05 + .3; f.rock(w.rock(shade(0x8f897c, .86 + .1 * (k % 3))), [Math.cos(a) * .1, .03, Math.sin(a) * .1], [.055, .04, .05], k + 3, { fine: 0, rough: .16 }) }
  f.rod(w.wood(0x6b5a46), [0, 0, 0], .021, .016, .86, { round: 7 }); f.gem(t.trim, [0, .85, 0], .03, .1, { sides: 5, foot: .3 }); f.middle(() => { f.hoop(t.trim, [0, .8, 0], .026, .01, { round: 8 }); f.hoop(t.trim, [0, .5, 0], .026, .01, { round: 8 }) })
  // It flies from the pole in a wind that never drops, so it needs no bone: the battle moves it by its cloth.
  t.flag([0, .02, 0], .8, { long: .46, wide: .29, turn: 2.6, thick: .012, look: w.silk(CLOTH_BLUE), pole: w.wood(0x6b5a46) })
})

/** A ring of twelve stones that somebody has carved with great care, and a step up to it. */
const stargate = built('stargate', { ...FINE, wall: 0x8b8792 }, t => {
  const { f } = t, Y = 1.2, many = 12, rune = w.lamp(0x8c79c8), gem = w.gem(0x7d6bb0)
  f.block(w.rock(0x7d7986), [0, .05, 0], [.98, .1, 1.72], { edge: .16 }); f.block(w.rock(0x8b8792), [0, .13, 0], [.7, .1, 1.4], { edge: .16 }); f.at([0, 0, 0], [0, 0, 0], () => { for (const q of [-1, 1]) { f.block(w.rock(0x827e8b), [0, .34, .68 * q], [.5, .46, .34], { edge: .14, taper: [.8, .8] }); f.middle(() => f.gem(gem, [0, .58, .86 * q], .06, .26, { sides: 5, foot: .3 })) } })
  for (let k = 0; k < many; k++) { const a = (k + .5) / many * PI * 2, key = k % 3 === 1, r = .97; f.at([0, Y + Math.sin(a) * r, Math.cos(a) * r], [0, 0, PI / 2 - a], () => { f.block(w.rock(shade(0x8f8b97, .9 + .07 * (k * 5 % 4))), [0, .01 * (k % 2), 0], [key ? .4 : .32, key ? .3 : .25, .5], { edge: .12, taper: [1, 1.13] }); f.middle(() => { for (const q of [-1, 1]) { if (key) { f.plate(t.trim, [.2 * q, 0, 0], star(4, .12, .045), .03, { turn: FACING, edge: .1 }); f.ball(rune, [.215 * q, 0, 0], [.02, .035, .035], { round: 7 }) } else f.plate(rune, [.165 * q, 0, 0], ([[[-.02, -.08], [.02, -.08], [.02, .02], [.08, .08], [-.08, .08], [-.02, .02]], [[-.07, -.05], [.07, -.05], [0, .08]], [[-.03, -.08], [.05, -.02], [0, 0], [.03, .08], [-.05, .02], [0, 0]]] as Point2[][])[k % 3], .015, { turn: FACING, edge: 0 }) } }) }) }
  t.at_([0, Y, 0], () => f.hoop(t.trim, [0, 0, 0], .845, .025, { round: 26, turn: [0, PI / 2, 0] })); f.middle(() => { for (const [a, s] of [[PI / 2, .13], [PI / 2 - .42, .08], [PI / 2 + .42, .08]]) f.at([0, Y + Math.sin(a) * 1.15, Math.cos(a) * 1.15], [0, 0, PI / 2 - a], () => f.gem(gem, [0, -.03, 0], s * .5, s * 2, { sides: 5, foot: .3 })) }); f.mark('glow', [0, Y, 0])
})

/** A spear of the sky knights. It stands on its point. */
const skylance = built('skylance', { ...FINE, trim: 0xb39a62 }, t => {
  const { f } = t, blade = w.polished(0xb3bcc6), light = w.lamp(0x8fb9d4)
  for (const turn of [0, PI / 2]) { const wide = turn ? .1 : .19; f.plate(blade, [0, 0, 0], [[0, 0], [wide * .55, .26], [wide, .56], [wide * .62, .8], [wide * .3, .92], [-wide * .3, .92], [-wide * .62, .8], [-wide, .56], [-wide * .55, .26]], .05, { turn: [PI / 2 + turn, 0, 0], sharp: true }) }
  f.middle(() => { for (const q of [-1, 1]) f.plate(light, [0, .3, .028 * q], [[0, 0], [.035, .22], [0, .5], [-.035, .22]], .012, { turn: [0, 0, 0], edge: 0 }) })
  // A guard like a pair of wings, a grip, a counterweight with a star in it.
  f.turned(t.trim, [0, .88, 0], [[.05, 0], [.085, .05], [.06, .1], [.075, .16], [.04, .2]], { round: 9 }); f.both(() => { for (const [k, [a, b, c]] of ([[[.06, .98, .04], [.02, 1.06, .26], [-.02, 1.34, .42]], [[.03, .98, .04], [.0, 1.02, .2], [-.02, 1.2, .32]], [[0, .96, .04], [-.02, .98, .16], [-.02, 1.08, .24]]] as Vec[][]).entries()) f.bent(k ? steel : t.trim, [a, b, c], [.045 - k * .008, .036 - k * .006, .008], { round: 6, flat: .5 }) })
  f.rod(w.leather(0x5c4c44), [0, 1.06, 0], .034, .034, .36, { round: 8 }); f.rod(w.wood(0x6f604d, 0x85735c), [0, 1.4, 0], .032, .026, 1.02, { round: 8 }); f.middle(() => { for (const y of [1.1, 1.4, 1.86, 2.38]) f.hoop(t.trim, [0, y, 0], .036, .012, { round: 9 }); for (let k = 0; k < 5; k++) f.hoop(w.leather(0x473a34), [0, 1.15 + k * .055, 0], .035, .007, { round: 8 }) }); f.ball(t.trim, [0, 2.46, 0], [.055, .06, .055], { round: 9 }); f.gem(w.gem(0x7fa3bd), [0, 2.48, 0], .045, .16, { sides: 6, foot: .3 })
  for (const [k, y] of [1.5, 1.62].entries()) t.part({ at: [0, y, 0], idle: u => ({ yaw: Math.sin((u + k * .3) * PI * 2) * .3, pitch: Math.sin((u + k * .4) * PI * 4) * .12 }) }, g => g.sheet(w.silk(k ? 0xb8ad97 : CLOTH_BLUE), [[[-.03, .05, 0], [-.03, -.05, 0]], [[-.26, .1, .05], [-.26, .0, .05]], [[-.5, .06, -.03], [-.48, -.02, -.03]], [[-.74, .12, .03], [-.66, .07, .03]]]))
})

/** The shield of the oath: it comes down with its point in the ground and nothing passes. */
const oathshield = built('oathshield', FINE, t => {
  const { f } = t, H = 2.12, half = (y: number) => y > 1.1 ? .62 + .02 * (y - 1.1) : .62 * Math.max(0, Math.sin(Math.min(1, (y + .06) / 1.16) * PI / 2)) ** .8, rows = [-.05, .12, .34, .6, .86, 1.12, 1.5, 1.86, H], n = f.far ? 4 : 8
  const face = (out: number, by: number) => rows.map(y => Array.from({ length: n + 1 }, (_, k): Vec => { const u = (k / n * 2 - 1) * by, h = half(y); return [.17 * (1 - u * u) * (.4 + .6 * Math.min(1, y / 1)) + out, y * (by === 1 ? 1 : .985) + (by === 1 ? 0 : .02) + (y === H ? .1 * (1 - Math.abs(u)) : 0), u * h] }))
  t.at_([0, 0, 0], () => {
    hide(f, w.iron(0x8c9097), face(0, 1)); hide(f, w.plain(CLOTH_BLUE), face(.02, .87).slice(1, -1)); hide(f, w.pole(0x6a5a48), face(-.05, 1), { flip: true })
    // Its rim, a cross of steel with a sun on it, rivets, and the scars of every fight before this one.
    const edge = [...rows.map((y): Vec => [-.02, y, half(y)]), [-.0, H + .1, 0] as Vec, ...[...rows].reverse().map((y): Vec => [-.02, y, -half(y)])]; f.bent(t.trim, edge, .045, { round: 6, up: [1, 0, 0] }); const ridge = rows.map((y): Vec => [.2 * (.4 + .6 * Math.min(1, y)) + .005, y, 0]); f.bent(t.trim, ridge.slice(1), .035, { round: 6, up: [0, 0, 1] }); f.bent(t.trim, [-.98, -.5, 0, .5, .98].map((u): Vec => [.17 * (1 - u * u) + .045, 1.42, u * .62]), .035, { round: 6 })
    t.at_([.21, 1.42, 0], () => { f.turned(steel, [0, 0, 0], [[.27, -.03], [.26, .01], [.2, .035], [.18, .02]], { round: 18, turn: [0, -PI / 2, 0] }); f.plate(t.bright, [.03, 0, 0], star(8, .25, .1), .05, { turn: FACING, sharp: true }); f.ball(w.lamp(blend(0xffd48a, 0xd8b070, .5)), [.05, 0, 0], [.045, .075, .075], { round: 10 }) })
    f.fine(() => { for (const y of [.6, .86, 1.12, 1.68, 1.94]) for (const q of [-1, 1]) f.ball(t.trim, [.06, y, q * (half(y) - .045)], [.02, .024, .024], { round: 6 }); for (const [y, z, a, l] of [[.9, .22, .5, .3], [1.72, -.3, -.7, .26], [1.0, -.3, .9, .2], [1.86, .24, .3, .2]]) f.at([.165 + .03 * (1 - z * z * 4), y, z], [0, 0, a], () => f.block(w.iron(0x3f434a), [0, 0, 0], [.02, l, .014], { edge: 0 })) })
    // Behind it a grip, two straps, and the strut that keeps it up.
    f.middle(() => { for (const y of [1.0, 1.6]) f.block(iron, [-.06, y, 0], [.03, .07, 1.1], { edge: 0 }); f.bent(w.leather(0x5c4a3c), [[-.08, 1.5, -.12], [-.22, 1.35, -.12], [-.22, 1.2, -.12], [-.08, 1.06, -.12]], .03, { round: 5 }) })
  }, [0, .17, 0])
  t.beam(w.wood(0x66574a), [-.92, 0, 0], [-.3, 1.42, 0], .07); f.middle(() => t.beam(iron, [-.94, .06, -.1], [-.94, .06, .1], .05))
  for (const [k, [x, z, s]] of ([[.16, .2, .13], [.2, -.16, .11], [-.1, .28, .1], [-.02, -.3, .12], [.3, .04, .07]] as const).entries()) f.rock(w.rock(shade(0x7d735f, .86 + .08 * (k % 3))), [x, s * .3, z], [s, s * .7, s * .85], k + 5, { fine: 0, rough: .2 })
})

export const RELICS: Kin = { flag, stargate, skylance, oathshield }
export type { Mason }
