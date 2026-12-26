// What a player has earned to show: a wreath of cut metal that turns round the hero's feet, and a sign that rises from whoever falls.
// Every leaf has a ridge down its middle, so that it catches the light like jewellery.
import type { Reward } from '../../hero-towers/rewards'
import { type Model, thing } from '../scene/cast'
import { blend, lamp, polished, type Paint, shade, type Smith, type Vec } from './stuff'

export type Honour = Pick<Reward, 'variant' | 'colors'>
const TAU = Math.PI * 2, { cos, sin } = Math
const grey = (c: number) => { const g = Math.round((c >> 16) * .32 + (c >> 8 & 255) * .52 + (c & 255) * .16); return g << 16 | g << 8 | g }
/** The colours of the list are meant for a small swatch; on the field they are quieter, green turns to moss and pink to old rose. */
export const quiet = (css: string) => {
  const c = parseInt(css.slice(1), 16), r = c >> 16, g = c >> 8 & 255, b = c & 255, green = g > r * 1.15 && g > b * 1.1, pink = r > g * 1.25 && b > g * 1.05, sea = g > r * 1.5 && b > r * 1.5
  return green ? shade(blend(c, 0x8a8658, .64), .84) : sea ? shade(blend(c, 0x7c98a4, .5), .92) : pink ? shade(blend(c, 0xb08a7c, .62), .92) : shade(blend(c, grey(c), .24), .94)
}
interface Cutter { leaf(angle: number, from: number, to: number, wide: number, sweep?: number): void; arc(r: number, wide: number, start?: number, span?: number, taper?: boolean): void; many(n: number, make: (angle: number, k: number) => void): void }
/** `flat`: it lies on the ground, instead of standing up and looking ahead. */
function cutter(f: Smith, [main, , edge]: readonly [number, number, number], flat: boolean): Cutter {
  const body: Paint = polished(main), ridge: Paint = lamp(blend(main, edge, .55)), high = flat ? .06 : .1, at = (a: number, r: number, h: number): Vec => flat ? [cos(a) * r, h, sin(a) * r] : [h, sin(a) * r, cos(a) * r]
  const strip = (look: Paint, a: number, from: number, to: number, wide: number, sweep: number, h: number) => { const mid = from + (to - from) * .4, aside = Math.atan2(wide, Math.max(.05, Math.abs(mid))) * Math.sign(mid || 1), q = a + sweep * .4; f.sheet(look, [[at(a, from, h * .3), at(a, from, h * .5), at(a, from, h * .3)], [at(q - aside, mid, h * .2), at(q, mid, h), at(q + aside, mid, h * .2)], [at(a + sweep, to, h * .2), at(a + sweep, to, h * .3), at(a + sweep, to, h * .2)]], .012) }
  return {
    leaf(a, from, to, wide, sweep = 0) { strip(body, a, from, to, wide, sweep, high); f.middle(() => strip(ridge, a, from + (to - from) * .1, to - (to - from) * .12, wide * .26, sweep, high * 1.22)) },
    arc(r, wide, start = 0, span = TAU, taper = false) {
      const n = Math.max(6, Math.ceil(span * 5)), rows = (much: number, h: number) => Array.from({ length: n + 1 }, (_, k): Vec[] => { const u = k / n, a = start + u * span, w = wide * (taper ? .06 + .94 * sin(u * Math.PI) : 1), m = r + w * .5; return [at(a, m - w * .5 * much, h * .3), at(a, m, h), at(a, m + w * .5 * much, h * .3)] })
      f.sheet(body, rows(1, high), .012); f.middle(() => f.sheet(ridge, rows(.24, high * 1.25), .008))
    },
    many(n, make) { for (let k = 0; k < n; k++) make(k * TAU / n + Math.PI / 2, k) },
  }
}
/** Round the hero's feet; the ring of his own stays visible within. */
export const wreath = ({ variant, colors }: Honour): Model => thing(`wreath ${variant}`, f => {
  const { leaf, arc, many } = cutter(f, colors.map(quiet) as [number, number, number], true); arc(1.05, .1)
  switch (variant) {
    case 0: many(4, a => { leaf(a, 1.1, 1.66, .2, .42); arc(1.26, .13, a + .53, .82, true) }); break // a windmill
    case 1: many(8, (a, k) => { leaf(a, 1.1, k % 2 ? 1.4 : 1.74, k % 2 ? .08 : .15); leaf(a + .39, 1.26, 1.48, .06) }); break // the north star
    case 2: many(9, a => { leaf(a, 1.08, 1.52, .13, .26); leaf(a + .41, 1.12, 1.38, .08, -.16) }); break // ivy
    case 3: many(6, a => { leaf(a, 1.08, 1.74, .08); for (const s of [-1, 1]) { leaf(a + s * .03, 1.2, 1.46, .05, s * .17); leaf(a + s * .02, 1.38, 1.6, .04, s * .11) } arc(1.24, .07, a + .26, .53) }); break // a snowflake
    case 4: many(18, (a, k) => leaf(a, 1.1, k % 2 ? 1.36 : 1.7, .11, .08)); break // the sun
    case 5: many(4, a => { leaf(a, 1.08, 1.72, .18); arc(1.33, .08, a + .19, 1.18); for (let j = 1; j <= 5; j++) leaf(a + j * Math.PI / 12, 1.14, j === 3 ? 1.58 : 1.32, .05) }); break // a compass
    case 6: many(2, a => { arc(1.2, .36, a + .23, 2.67, true); leaf(a, 1.13, 1.6, .16) }); break // two crescents
    case 7: arc(1.21, .18); many(10, a => arc(1.38, .2, a - .139, .278)); break // a cog
    case 8: many(2, a => { for (let j = 1; j <= 7; j++) leaf(a + .41 * j, 1.1, 1.55, .1, -.19); leaf(a, 1.12, 1.68, .15) }); break // ears of wheat
    case 9: many(6, a => { leaf(a, 1.14, 1.7, .12); for (const s of [-1, 1]) leaf(a + s * .3, 1.16, 1.5, .07, -s * .22) }); arc(1.42, .06); break // a seal with six points
    case 10: many(8, a => { leaf(a + .39, 1.1, 1.42, .12); leaf(a, 1.08, 1.6, .22) }); break // a lotus
    default: many(12, a => { leaf(a, 1.08, 1.56, .22, .12); leaf(a + .26, 1.08, 1.36, .16, .08) }) // scales
  }
}, { coarse: 1 })
/** Rises over the fallen and looks at the player. */
export const emblem = ({ variant, colors }: Honour): Model => thing(`emblem ${variant}`, f => {
  const { leaf, arc, many } = cutter(f, colors.map(quiet) as [number, number, number], false), up = Math.PI / 2
  switch (variant) {
    case 0: many(2, a => leaf(a - .73, -.2, 1.16, .17, -.1)); arc(.5, .18, -.42, Math.PI, true); break
    case 1: many(6, a => { leaf(a, .12, .99, .15); leaf(a + .525, .05, .56, .08) }); break
    case 2: for (const s of [1, -1]) { leaf(up - s * .42, -.12, 1.22, .2, .26); leaf(-up - s * .42, -.12, 1.22, .2, .26) } break
    case 3: many(3, a => leaf(a, -.05, .96, .28, .6)); break
    case 4: arc(.43, .42, 1.68, 4.5, true); leaf(1.03, .08, 1.12, .16); break
    case 5: many(5, a => leaf(a, -.12, .74, .2)); for (let j = 0; j < 3; j++) leaf(.38 + j * .3, .5, 1.25 - .24 * Math.abs(j - 1), .07); break
    case 6: for (const s of [-1, 1]) for (let i = 0; i < 4; i++) leaf(up + s * (1.2 - .3 * i), .02, .78 + i * .13, .16, .26 * s); leaf(up, -.78, .63, .15); break
    case 7: leaf(up, -.7, 1.24, .34, .13); for (const s of [-1, 1]) leaf(up + s * .9, -.2, .92, .22, -.25 * s); break
    case 8: for (const s of [0, Math.PI]) arc(.6, .16, s + .5, Math.PI - 1, true); leaf(up, -.58, .58, .2); leaf(0, .55, 1.05, .1); leaf(Math.PI, .55, 1.05, .1); break
    case 9: many(4, (a, k) => leaf(a, -.08, k === 2 ? 1.22 : .82, .16)); arc(.41, .09); break
    case 10: many(8, a => { leaf(a, .3, 1.06, .11, .31); leaf(a, .16, .42, .05) }); break
    case 11: many(5, a => { leaf(a, .06, .92, .3, .2); leaf(a, .02, .42, .07) }); break
    case 12: many(3, a => { arc(.44, .41, a, 1.98, true); leaf(a, .02, .68, .15, .5) }); break
    case 13: many(2, a => arc(.61, .3, a + .13, 2.87, true)); many(4, a => leaf(a, -.1, .52, .09)); break
    case 14: for (let j = -2; j <= 2; j++) leaf(up + j * .47, -.3, j % 2 ? .76 : 1.06, .17); arc(.34, .21, Math.PI, Math.PI, true); break
    default: for (let j = -1; j <= 1; j++) leaf(up + j * .5, .1, j ? .9 : 1.05, .2); arc(.5, .2, up + .75, TAU - 1.5, true)
  }
}, { coarse: 1 })
