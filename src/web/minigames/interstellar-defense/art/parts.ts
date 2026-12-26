// What machines are put together from, whoever builds them: tracks and wheels, hatches, grilles, aerials, cargo.
import { black, dark, steel } from './figure'
import { dyed, type Forge, GEM, METAL, paint, PLAIN, TREAD, type Paint, type Point2, type Vec } from './forge'

export const rubber = paint(0x24272d, TREAD, .18), links = paint(0x3b3e44, METAL, .4, undefined, 'track'), canvas = paint(0x77705c, PLAIN, .08, undefined, 'woven'), strap = paint(0x4a3c2e, PLAIN, .2, undefined, 'leather'), glass = paint(0x7fd6ff, GEM, .95), soot = paint(0x15171c, PLAIN, .1)
/** Turns that lay a rod along the way ahead or across it. */
export const AHEAD: Vec = [0, -Math.PI / 2, 0], SIDEWAYS: Vec = [0, 0, Math.PI / 2]

/** The outline of a band that is pulled tight around some wheels: middle and radius of each of them. */
export function around(wheels: readonly (readonly [x: number, y: number, r: number])[], steps = 14): Point2[] {
  const all = wheels.flatMap(([x, y, r]) => Array.from({ length: steps }, (_, k): Point2 => { const a = (k + .5) / steps * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r] })).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: readonly Point2[]) => { const out: Point2[] = []; for (const p of list) { while (out.length > 1) { const [a, b] = [out[out.length - 2], out[out.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-6) break; out.pop() } out.push(p) } return out.slice(0, -1) }
  return [...half(all), ...half([...all].reverse())]
}
/** A track on both sides. From afar nobody sees that there is anything inside. */
export const tracks = (f: Forge, wheels: readonly (readonly [x: number, y: number, r: number])[], wide: number, z: number, thick = .055) => f.both(() => {
  const rim = around(wheels.map(([x, y, r]) => [x, y, r + thick] as const), [14, 9, 6][f.far])
  if (f.far > 1) f.plate(links, [0, 0, z], rim, wide, { edge: 0 }); else f.belt(links, [0, 0, z], rim, thick, wide)
  // The wall between the wheels hides the far side.
  if (f.far < 2) f.plate(soot, [0, 0, z - wide * .3], around(wheels.map(([x, y, r]) => [x, y, r * .82] as const), 6), .03, { edge: 0 })
})
/** One wheel, lying across: a tyre, a dished disc, a hub. */
export const roller = (f: Forge, r: number, wide: number, look: Paint) => {
  if (f.far > 1) return
  const round = r > .2 ? 11 : 8
  if (!f.far) f.turned(rubber, [0, 0, -wide / 2], [[r, wide * .3], [r, wide - .012], [r * .8, wide]], { round, turn: SIDEWAYS })
  f.turned(look, [0, 0, -wide / 2], f.far ? [[r, wide], [0, wide + .01]] : [[r * .8, wide], [r * .36, wide - .045], [0, wide + .03]], { round, turn: SIDEWAYS })
}
/** A flat round thing: glass, a glowing hole, the end of something. */
export const disc = (f: Forge, look: Paint, spot: Vec, r: number, turn: Vec, round = 9) => f.turned(look, spot, [[r, 0], [0, .006]], { round, turn })
/** A lid with a ring and a grip, and blocks of glass around it. */
export const hatch = (f: Forge, [x, y, z]: Vec, r: number, look: Paint) => {
  f.turned(dyed(look), [x, y, z], [[r, 0], [r * .95, .05], [r * .8, .05], [r * .74, .072], [0, .074]], { round: 12 })
  f.fine(() => { f.block(dark, [x, y + .085, z], [r * .7, .02, .025], { edge: .3 }).block(steel, [x - r * .98, y + .05, z], [.05, .05, r * .7], { edge: .3 }); for (let k = 0; k < 4; k++) { const a = -.9 + k * .6; f.at([x + Math.cos(a) * r * 1.06, y + .035, z + Math.sin(a) * r * 1.06], [a, 0, 0], () => f.block(glass, [0, 0, 0], [.03, .045, .07], { edge: .3 })) } })
}
/** A dark hole with slats across it. */
export const grille = (f: Forge, [x, y, z]: Vec, long: number, wide: number, look: Paint, many = 5) => { f.block(soot, [x, y, z], [long, .014, wide], { edge: 0 }).fine(() => { for (let k = 0; k < many; k++) f.block(look, [x + ((k + .5) / many - .5) * long, y + .014, z], [long / many * .42, .026, wide * .97], { turn: [0, .5, 0], edge: 0 }) }) }
export const aerial = (f: Forge, [x, y, z]: Vec, tall: number, lean = 0) => f.middle(() => f.rod(black, [x, y, z], .022, .018, .07, { round: 6 }).rod(steel, [x, y + .06, z], .009, .003, tall, { round: 4, turn: [0, lean, 0] }))
/** A pipe that blows out to the back, red-hot inside. */
export const exhaust = (f: Forge, [x, y, z]: Vec, r: number, long: number, hot: Paint, up = .25) => f.at([x, y, z], [Math.PI, up, 0], () => { f.rod(dark, [0, 0, 0], r, r * 1.08, long, { round: 9, turn: AHEAD, open: true }); disc(f, soot, [long * .86, 0, 0], r * 1.04, AHEAD); f.fine(() => { disc(f, hot, [long * .88, 0, 0], r * .6, AHEAD, 7); f.rod(steel, [long * .3, 0, 0], r * 1.16, r * 1.16, .05, { round: 9, turn: AHEAD, open: true }) }) })
/** A box with a lid and two straps around it. */
export const chest = (f: Forge, [x, y, z]: Vec, [w, h, d]: Vec, look: Paint) => f.block(look, [x, y + h / 2, z], [w, h, d], { edge: .1 }).fine(() => { f.block(look, [x, y + h * .8, z], [w * 1.03, h * .12, d * 1.05], { edge: .2 }); for (const k of [-.28, .28]) f.block(strap, [x + w * k, y + h * .5, z], [.035, h * 1.05, d * 1.08], { edge: .2 }) })
/** Something rolled up in canvas, with straps. It lies across. */
export const bundle = (f: Forge, [x, y, z]: Vec, r: number, long: number, look = canvas) => { f.rod(look, [x, y, z - long / 2], r, r * .96, long, { round: 9, turn: SIDEWAYS }).fine(() => { for (const k of [-.3, .3]) f.rod(strap, [x, y, z + long * k - .018], r * 1.06, r * 1.06, .036, { round: 9, turn: SIDEWAYS, open: true }) }) }
/** A rod that slides in and out of a cylinder, from one point to another. */
export const ram = (f: Forge, from: Vec, to: Vec, r: number) => { const mid: Vec = [from[0] + (to[0] - from[0]) * .58, from[1] + (to[1] - from[1]) * .58, from[2] + (to[2] - from[2]) * .58]; f.bent(dark, [from, mid], r, { round: 8 }).middle(() => f.bent(steel, [mid, to], r * .58, { round: 6, open: true })) }
/** A lamp in a housing that looks ahead. */
export const headlight = (f: Forge, [x, y, z]: Vec, r: number, look: Paint) => { f.rod(dark, [x - .07, y, z], r * .8, r * 1.15, .08, { round: 9, turn: AHEAD, open: 'foot' }); disc(f, look, [x + .012, y, z], r, AHEAD) }
