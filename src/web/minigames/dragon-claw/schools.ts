// What the directions of level 5 look like. Each one belongs to a school with a colour and an element; the school decides
// the gems and the ornaments of the building, what drifts around it, the ring under its soldiers and the colour of its hits.
import type { Drift } from './buildings'
import type { Dye, Part } from './kit'
import type { School } from './types'
import type { Element } from './vfx'

type RGB = readonly [number, number, number]
type Vec = readonly [number, number, number]
export interface Style { tone: RGB; element: Element
  /** Colour of everything that glows on the building: hue and saturation. */
  hue: readonly [number, number]
  /** Ornaments on the base, for the blue or the red army. */
  crest: (side: number) => Part[]
  drifts: readonly Drift[] }

/** The same ornament at several angles around the building; 0 is the front, where the stairs are. */
const around = (angles: readonly number[], r: number, part: (turn: number, at: Vec, i: number) => Part): Part[] => angles.map((deg, i) => {
  const a = deg * Math.PI / 180
  return part(deg, [Math.sin(a) * r, .28, Math.cos(a) * r], i)
})
const BACK = [180, 118, -118] as const, CORNERS = [100, -100, 165, -165] as const, FLANKS = [96, -96] as const
const drift = (tone: RGB, rate: number, size: number, k: Drift['k'] = 'motes', at: Vec = [0, 0, 0], r = 2.5): Drift => ({ k, at, r, tone, rate, size })
const flags = (side: number, angles: readonly number[], s: number, hue: readonly [number, number]) => around(angles, 2.35, (_, at) => ({ m: 'standard', dye: side ? 'red' : 'blue', s, at, hue }))

export const SCHOOLS: Readonly<Record<School, Style>> = {
  // Curved claws reach up around the walls.
  blood: { tone: [1, .26, .34], element: 'fire', hue: [.965, .9],
    crest: side => [...around(CORNERS, 2.25, (turn, at) => ({ m: 'claw', j: ['root', 'trim'], s: .4, r: turn, at, dye: 'red', crimson: true, grade: 4 })), ...flags(side, [180, 132, -132], 1.4, [.975, .85])],
    drifts: [drift([1, .2, .3], 5, .5)] },
  // Braziers all round and tall pennants.
  fury: { tone: [1, .6, .2], element: 'fire', hue: [.075, 1],
    crest: side => [...around(CORNERS, 2.3, (_, at) => ({ m: 'campfire', s: 1.15, at })), ...flags(side, [140, -140], 1.35, [.075, .95])],
    drifts: [drift([1, .55, .15], 6, .5), drift([1, .5, .14], 5, .7, 'glow', [2.2, 1, -.4]), drift([1, .5, .14], 5, .7, 'glow', [-2.2, 1, -.4])] },
  // Two great wardens stand guard before a wall of towers.
  guard: { tone: [1, .86, .48], element: 'gold', hue: [.125, .95],
    crest: side => [...around([62, -62], 2.05, (turn, at) => ({ m: side ? 'legionary' : 'aegis', s: 1.75, r: turn * .4, at, dye: side ? 'redtroop' : 'bluetroop', idle: 'none' })), ...around(BACK, 2.3, (turn, at) => ({ m: 'citywalltower', s: .5, r: turn, at, dye: side ? 'red' : 'blue' }))],
    drifts: [drift([1, .84, .4], 4, .45)] },
  // Long banners in the wind.
  wind: { tone: [.5, .96, .8], element: 'soul', hue: [.45, .8],
    crest: side => [...flags(side, [90, -90, 135, -135, 180], 1.55, [.45, .72])],
    drifts: [drift([.6, 1, .85], 5, .4), drift([.75, .95, .9], .9, 1.3, 'smoke', [0, 2.6, 0])] },
  // Rods that catch the thunder.
  storm: { tone: [.45, .74, 1], element: 'storm', hue: [.59, 1],
    crest: side => around(CORNERS, 2.2, (turn, at) => ({ m: 'crystal', s: 1.35, r: turn, at, dye: side ? 'red' : 'blue', hue: [.59, 1] })),
    drifts: [drift([.5, .8, 1], 7, .5), drift([.5, .8, 1], 5, .8, 'glow', [0, 5, 0])] },
  // Ice grows over the walls.
  frost: { tone: [.7, .94, 1], element: 'frost', hue: [.52, .75],
    crest: () => [...around([82, -82, 128, -128, 180], 2.15, (turn, at, i) => ({ m: 'icepeak', s: .17 + i % 2 * .05, r: turn * 1.7, at }))],
    drifts: [drift([.8, .97, 1], 7, .4), drift([.74, .88, .96], 1.6, 1.4, 'smoke', [0, .8, 1.4])] },
  // Lava breaks through the paving.
  fire: { tone: [1, .45, .12], element: 'fire', hue: [.05, 1],
    crest: () => [...around(CORNERS, 2.2, (turn, at) => ({ m: 'lavarock', s: 1.15, r: turn, at })), ...around([180, 132, -132], 2.3, (_, at) => ({ m: 'campfire', s: 1.4, at }))],
    drifts: [drift([1, .45, .1], 8, .55), drift([1, .5, .14], 9, .9, 'glow', [0, 1.6, -2]), drift([.36, .3, .32], 1.4, 1.2, 'smoke', [0, 2.6, -1.8])] },
  // Black needles of stone and violet smoke.
  dark: { tone: [.72, .42, 1], element: 'dark', hue: [.76, .9],
    crest: () => around([88, -88, 130, -130, 180], 2.2, (turn, at, i) => ({ m: 'obelisk', s: .92 + i % 2 * .22, r: turn, at, dye: 'black', hue: [.76, .95] })),
    drifts: [drift([.7, .35, 1], 6, .5), drift([.3, .16, .42], 2.4, 1.5, 'smoke', [0, .7, 1.6]), drift([.3, .16, .42], 1.8, 1.4, 'smoke', [0, 2.8, -1.4])] },
  // Dead trees and old bones with a green light in them.
  soul: { tone: [.42, 1, .6], element: 'soul', hue: [.38, .9],
    crest: () => [...around([100, -100], 2.3, (turn, at) => ({ m: 'deadtree', s: 1.15, r: turn, at, dye: 'ash' })), ...around([160, -160], 2.25, (turn, at) => ({ m: 'dragonbones', s: .5, r: turn, at, dye: 'bone' })), ...around([130, -130], 2.35, (turn, at) => ({ m: 'crystal', s: 1.05, r: turn, at, hue: [.38, .95] }))],
    drifts: [drift([.4, 1, .55], 7, .5), drift([.24, .46, .32], 1.9, 1.3, 'smoke', [0, .6, 1.5])] },
  // Big wheels turn, timber and tools lie ready.
  siege: { tone: [.95, .74, .46], element: 'gold', hue: [.095, .9],
    crest: side => [...around(FLANKS, 2.15, (_, at, i) => ({ m: 'gear', s: i ? 1.7 : 1.9, at: [at[0], 1.25, at[2] + .35] })), { m: 'gear', s: 1.3, at: [-1.25, 2.3, -1.9] }, ...around([142, -142], 2.25, (turn, at) => ({ m: 'logs', s: 1.35, r: turn, at })), { m: 'citywalltower', s: .6, at: [0, .28, -2.2], dye: side ? 'red' : 'blue' }],
    drifts: [drift([1, .74, .35], 3, .4), drift([.42, .4, .4], 1.3, 1, 'smoke', [1.4, 2.4, -1.6])] },
  // Everything around it is in bloom.
  life: { tone: [.62, 1, .5], element: 'soul', hue: [.29, .85],
    crest: () => [...around([95, -95, 150, -150], 2.25, (turn, at) => ({ m: 'bush', s: 1.35, r: turn, at })), ...around([122, -122], 2.35, (turn, at) => ({ m: 'mushroom', s: 1.5, r: turn, at })), ...around([180], 2.3, (turn, at) => ({ m: 'maple', s: .62, r: turn, at, dye: 'none' as Dye }))],
    drifts: [drift([.65, 1, .5], 7, .45), drift([.6, 1, .75], 4, .8, 'glow', [0, 1.2, 1.4])] },
}
/** Height of the crown of gems above the roof, before the building's size counts. */
export const CROWN = 5.1
