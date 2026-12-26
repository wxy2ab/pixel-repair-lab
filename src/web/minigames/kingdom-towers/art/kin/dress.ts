// The dresses heroes can earn: six themes, each with its colours, its blades, its crest and its mantle. Bright paint is toned down
// here, so that a dress stays rich without shouting.
import type { Skin } from '../kin'
import { CHEST, HEAD } from '../moves'
import { blend, cloth, ice, lamp, leather, type Paint, type Point2, pole, polished, shade, type Smith, type Vec } from '../wear'
import { blossom, cut, leafy, type Master, moon, plumes, rim, starry } from './regalia'

const PI = Math.PI
export interface Dress { /** Cloth, its shaded side, trims, whatever glows. */ main: number; low: number; edge: number; light: number; /** Armour and highlights. */ pale?: number; /** -1 is what the hero has always worn. */ v: number }
const grey = (c: number) => { const g = Math.round((c >> 16) * .32 + (c >> 8 & 255) * .52 + (c & 255) * .16); return g << 16 | g << 8 | g }
const soft = (c: number, by: number, dark = 1) => shade(blend(c, grey(c), by), dark)
export const dressed = (own: Dress, skin?: Skin): Required<Dress> => {
  if (!skin) return { pale: blend(own.main, own.light, .4), ...own }
  const main = soft(skin.main, [.34, .36, .42, .54, .48, .28][skin.variant] ?? .36, skin.variant === 5 ? 1.05 : .84)
  return { main, low: shade(main, .6), edge: soft(skin.edge, .22, .88), light: soft(skin.light, .12, .92), pale: blend(main, soft(skin.edge, .3, .95), .34), v: skin.variant }
}
/** The shape of a cloak that comes from the neck, lies on the shoulders and falls down the back. */
export const mantle = ({ neck = .062, top = .335, back = .15, narrow = .1, wide = .19, hem = .26, long = .6, round = .02, on = 0 }: { neck?: number; top?: number; back?: number; narrow?: number; wide?: number; hem?: number; long?: number; round?: number; on?: number } = {}) => (u: number, v: number): Vec => {
  const y = v * long, s = 1 - Math.exp(-y / .06); return [on - neck - (back - neck) * s + round * u * u * s, top - .015 * u * u - y, u * (narrow + (wide - narrow) * s + (hem - wide) * v)]
}

/** The outline of a blade for each theme, along the way ahead. */
const blade = (v: number, l: number, w: number): Point2[] => {
  const a = .055, p = (list: readonly (readonly [number, number])[]) => list.map(([x, y]): Point2 => [a + x * (l - a), y * w])
  if (v === 0) return p([[0, -.6], [.16, -.95], [.3, -.62], [.46, -1.0], [.62, -.6], [.78, -.8], [1.06, .1], [.8, .72], [.64, .5], [.48, .95], [.32, .55], [.16, .9], [0, .6]])
  if (v === 1) return p([[0, -.5], [.12, -1.05], [.55, -.8], [.72, -.95], [1.08, 0], [.72, .95], [.55, .8], [.12, 1.05], [0, .5]])
  if (v === 2) return p([[0, -.5], [.3, -1.2], [.66, -1.15], [1.04, .75], [.82, .35], [.6, .05], [.34, .05], [0, .6]])
  if (v === 3) return p([[0, -.5], [.22, -.95], [.3, -.6], [.52, -.95], [.6, -.55], [1.05, 0], [.68, .55], [.58, 1.0], [.4, .6], [.28, 1.0], [0, .5]])
  if (v === 4) return p([[0, -.42], [.5, -.62], [.86, -.1], [1.06, 1.1], [.8, .8], [.45, .32], [0, .42]])
  if (v === 5) return p([[0, -.6], [.2, -1.25], [.27, -.72], [.48, -1.2], [.55, -.66], [.76, -.95], [1.06, .25], [.7, .75], [.3, .62], [0, .7]])
  return p([[0, -.62], [.1, -.78], [.8, -.62], [1.07, 0], [.8, .62], [.1, .78], [0, .62]])
}
export const edges = {
  /** A blade in the hand; the grown one is laid over the first and has a rib. */
  blade(f: Smith, look: Paint, trim: Paint, glow: Paint, v: number, l: number, w: number, grown = false) {
    const stuff = v === 1 ? ice(look.c, 0xe6f2f6) : v === 5 ? polished(0x4a4658, 0x2a2836) : look
    f.plate(stuff, [0, 0, 0], blade(v, l, w), grown ? .027 : .018, { sharp: true, edge: .32 }); if (v === 3) f.plate(stuff, [.03, .055, 0], blade(v, l * .72, w * .55), .018, { sharp: true, edge: .3 })
    f.fine(() => f.plate(grown ? trim : { ...look, c: shade(look.c, .66) }, [0, 0, 0], [[.07, -w * .16], [l * .62, -w * .11], [l * .74, 0], [l * .62, w * .11], [.07, w * .16]], grown ? .031 : .021)); if (grown) f.both(() => f.at([l * .2, 0, .017], () => cut(f, v < 0 ? trim : glow, [0, 0, 0], starry(4, w * .36, .3), .008, { turn: [PI / 2, 0, 0], behind: 0 })))
  },
  hilt(f: Smith, trim: Paint, grip: Paint, stone: Paint, v: number) {
    f.pipe(grip, [-.1, 0, 0], .0165, .0185, .14, 8); f.fine(() => { for (let k = 0; k < 4; k++) rim(f, trim, [-.075 + k * .03, 0, 0], .018, .004, { turn: [0, PI / 2, 0], round: 7 }) }); f.ball(trim, [-.115, 0, 0], [.022, .026, .026], { round: 8 }); f.ball(stone, [-.137, 0, 0], [.01, .014, .014], { round: 6 })
    if (v === 0 || v === 4) { for (const s of [-1, 1]) v ? blossom(f, cloth(0xe6cfcb), trim, [.045, 0, .012 * s], .06, [s * PI / 2, 0, 0]) : cut(f, trim, [.045, 0, 0], starry(9, .07, .5), .03 * s, { turn: [PI / 2, 0, 0], behind: 0 }); return }
    if (v === 5) { for (const s of [-1, 1]) { f.horn(trim, [[.03, .01 * s, 0], [.06, .07 * s, 0], [.13, .1 * s, 0]], .024, { round: 6 }); f.horn(trim, [[.02, .03 * s, 0], [.0, .1 * s, 0], [-.05, .13 * s, 0]], .018, { round: 5 }) } f.ball(stone, [.045, 0, 0], [.02, .02, .026], { round: 8 }); return }
    // Wings to both sides and a jewel between them.
    for (const s of [-1, 1]) { f.plate(trim, [.04, 0, 0], [[-.014, 0], [-.012, .05 * s], [.03, .115 * s], [.016, .055 * s], [.018, 0]], .032, { edge: .3 }); f.ball(trim, [.066, .112 * s, 0], [.013, .013, .013], { round: 6 }) }
    f.both(() => cut(f, stone, [.045, 0, .014], [[0, .022], [.016, 0], [0, -.022], [-.016, 0]], .012, { turn: [PI / 2, 0, 0], behind: 0 }))
  },
}

/** What a dress puts on the head and on the back. `r` and `y` say how large the hat is and where its rim lies. */
export function crest(t: Master, d: Required<Dress>, { r = .175, y = .235, tilt = .12, size = 1, back = -.15, high = .3, head = true }: { r?: number; y?: number; tilt?: number; size?: number; back?: number; high?: number; head?: boolean } = {}) {
  const trim = polished(d.edge), glow = lamp(d.light), main = cloth(d.low, d.main), pale = cloth(d.pale), s = size
  if (head) t.on(HEAD, f => f.at([0, y, 0], [0, tilt, 0], () => {
    if (d.v === 0) { for (let k = -3; k <= 3; k++) { const a = k * .3; f.blade(trim, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 1.12, .15 - Math.abs(k) * .024, Math.sin(a) * r * 1.2], .026, .4) } f.ball(glow, [r * 1.05, .02, 0], [.016, .03, .03], { round: 9 }) }
    else if (d.v === 1) for (let k = -2; k <= 2; k++) { const a = k * .42; f.gem(ice(0xa9cfe0, 0xf2fbff), [Math.cos(a) * r * .98, -.02, Math.sin(a) * r * .98], .026, .17 - Math.abs(k) * .035, { sides: 5, tip: .5, turn: [a, -.25, 0] }) }
    else if (d.v === 2) { cut(f, trim, [r * 1.02, .05, 0], moon(.075, .7), .02, { turn: [0, .2, 0] }); cut(f, glow, [r * 1.08, .07, 0], starry(5, .034, .45), .016) }
    else if (d.v === 3) f.both(() => { for (let k = 0; k < 4; k++) { const a = .16 + k * .42; f.blade(k % 2 ? trim : pale, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a + .42) * r * 1.16, .07 + k * .012, Math.sin(a + .42) * r * 1.16], .032, .45) } })
    else if (d.v === 4) for (let k = -2; k <= 2; k++) { const a = k * .5; blossom(f, cloth(k % 2 ? d.pale : 0xeadcd2), glow, [Math.cos(a) * r * 1.02, .01, Math.sin(a) * r * 1.02], k ? .045 : .06, [a, .2, 0]) }
    else f.both(() => { f.horn(trim, [[r * .5, .0, r * .72], [r * .35, .13, r * 1.2], [-.02, .25, r * 1.35], [-.1, .33, r * 1.2]], .032); f.horn(trim, [[r * .85, .0, r * .45], [r * 1.0, .07, r * .6], [r * .9, .14, r * .7]], .018) })
  }))
  // What a dress has on its back is small enough to leave room for wings and cloaks.
  t.on(CHEST, f => f.at([back, high, 0], () => {
    if (d.v === 0) { f.both(() => plumes(f, trim, 5, k => [0, -.02, .05 + k * .06], k => [-.07 - k * .02, (.3 - k * .2) * s, (.1 + k * .27) * s], .032, .5)); f.both(() => plumes(f, main, 4, k => [-.012, -.02, .06 + k * .05], k => [-.08, (.2 - k * .16) * s, (.13 + k * .17) * s], .034, .5)) }
    else if (d.v === 1) f.both(() => { for (let k = 0; k < 4; k++) f.gem(ice(0x7fb2cf, 0xeaf7fc), [-.01, -.04 - k * .01, .06 + k * .038], .032 - k * .003, (.3 - k * .045) * s, { sides: 5, tip: .45, turn: [.3, .42, .28 + k * .3] }) })
    else if (d.v === 2) f.both(() => { cut(f, trim, [-.03, .05, .17 * s], moon(.105 * s, .8), .022, { turn: [.2, .3, 0] }); cut(f, glow, [-.02, .07, .17 * s], starry(4, .05 * s, .3), .016, { turn: [.2, .3, 0] }) })
    else if (d.v === 3) f.both(() => { for (let k = 0; k < 3; k++) f.at([0, -.02, .05 + k * .04], [0, .3, .35 + k * .5], () => { cut(f, cloth(k % 2 ? d.pale : d.main), [0, 0, 0], leafy((.3 - k * .04) * s, .055 * s), .016); f.fine(() => f.plate(trim, [.017, .01, 0], [[-.003, 0], [.003, 0], [.001, .22 * s], [-.001, .22 * s]], .006, { turn: [PI / 2, 0, 0] })) }) })
    else if (d.v === 4) f.both(() => { f.bent(pole(0x5a4034), [[0, -.03, .05], [-.03, .08 * s, .12 * s], [-.03, .13 * s, .22 * s], [-.06, .24 * s, .28 * s]], [.014, .011, .008, .004], { round: 5 }); for (const [y_, z, r_] of [[.08, .12, .05], [.14, .2, .06], [.25, .28, .045], [.03, .2, .04]] as const) blossom(f, cloth(r_ > .048 ? 0xe9d6cd : d.pale), glow, [-.03, y_ * s, z * s], r_ * s, [.3, .5, 0]) })
    else f.both(() => {
      const bones: Vec[][] = [[[0, -.02, .05], [-.04, .16 * s, .16 * s], [-.07, .27 * s, .3 * s]], [[-.04, .16 * s, .16 * s], [-.07, .12 * s, .34 * s]], [[-.04, .16 * s, .16 * s], [-.06, -.03 * s, .28 * s]]]; for (const b of bones) f.bent(trim, b, b.map((_, k) => .016 - k * .005), { round: 5 })
      f.sheet(leather(0x2c2a3c), [[[0, -.02, .05], [-.035, .15 * s, .155 * s], [-.07, .27 * s, .3 * s]], [[-.02, -.05, .1], [-.045, .06 * s, .18 * s], [-.07, .12 * s, .34 * s]], [[-.02, -.1, .11], [-.045, -.06 * s, .19 * s], [-.06, -.03 * s, .28 * s]]], .006)
    })
  }))
}
