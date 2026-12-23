// Tables for the look of the town: colours, chimneys, moving parts, lamp posts, and what stands around the buildings.
import { ISLE_SPOTS } from '../isles'
import { COATS, type Coat, type DecoId } from '../works'
import { dice, landOf, NODES, plotById, roadLine, ROADS, SPOTS, type LandId } from '../world'
import type { Paint } from './kit'
import { plotsOn, roadGap, slotsOn } from './maps'

/** Colours of roofs and woodwork, so that no two neighbours look the same but the town still belongs together. Every isle keeps to a palette of its own. */
const PAINTS: Readonly<Record<string, Paint>> = {
  h1: { trim: [.31, .52, .53] }, h2: { roof: [.36, .5, .58], trim: [.82, .5, .32] }, h3: { roof: [.76, .4, .3], trim: [.36, .5, .38] }, h4: { trim: [.78, .4, .34] }, h5: { roof: [.52, .4, .56], trim: [.84, .68, .36] },
  h6: { roof: [.34, .55, .5], trim: [.86, .56, .4] }, h7: { trim: [.44, .44, .62] }, h8: { roof: [.74, .44, .28], trim: [.34, .5, .56] }, h9: { roof: [.44, .54, .34], trim: [.74, .36, .32] }, h10: { trim: [.84, .66, .34] },
  bakery: { roof: [.8, .47, .27], trim: [.36, .5, .44] }, teahouse: { roof: [.3, .47, .5], trim: [.74, .32, .27] }, school: { roof: [.76, .34, .27], trim: [.32, .5, .6] }, mill: { roof: [.44, .4, .52], trim: [.76, .36, .3] }, smithy: { roof: [.36, .38, .46], trim: [.76, .44, .26] },
  kiln: { roof: [.62, .36, .26], trim: [.34, .52, .5] }, library: { roof: [.28, .4, .58], trim: [.78, .6, .3] }, sawmill: { roof: [.52, .56, .38] }, bath: { roof: [.34, .52, .54] }, stage: { roof: [.66, .32, .4] }, dock: { roof: [.74, .42, .32], trim: [.3, .5, .6] }, apiary: { roof: [.82, .62, .28] }, greenhouse: { trim: [.86, .88, .82] },
  // Wishing Isle: willow green and the pink of paper wishes.
  h11: { roof: [.4, .56, .5], trim: [.86, .56, .56] }, h12: { roof: [.82, .56, .5], trim: [.34, .54, .52] }, h13: { trim: [.48, .62, .46] }, shrine: { roof: [.27, .47, .47], trim: [.77, .34, .28] }, loom: { roof: [.5, .46, .62], trim: [.88, .62, .5] }, inn: { roof: [.3, .46, .5], trim: [.8, .42, .32] }, lanterns: { roof: [.74, .36, .3], trim: [.86, .66, .36] }, post: { roof: [.36, .5, .62], trim: [.84, .5, .36] },
  // Herb Isle: mint and cream.
  h14: { roof: [.52, .62, .4], trim: [.9, .8, .56] }, h15: { roof: [.78, .5, .32], trim: [.42, .62, .5] }, h16: { trim: [.5, .66, .56] }, herbalist: { roof: [.36, .54, .42], trim: [.88, .78, .5] }, orchard: { roof: [.76, .4, .28] }, jam: { roof: [.72, .32, .36], trim: [.92, .82, .66] }, dairy: { roof: [.5, .6, .66], trim: [.92, .86, .72] },
  // Season Peak: maple red and dark wood.
  h17: { roof: [.58, .3, .28], trim: [.84, .62, .34] }, h18: { roof: [.36, .42, .46], trim: [.78, .38, .3] }, h19: { trim: [.66, .34, .28] }, temple: { roof: [.3, .4, .46] }, teagarden: { roof: [.46, .54, .34] }, mason: { roof: [.44, .46, .5], trim: [.8, .52, .3] }, music: { roof: [.64, .34, .3], trim: [.34, .48, .46] }, museum: { roof: [.32, .44, .56], trim: [.82, .64, .34] },
  // Cloud Haven: harbour blue, white and coral.
  h20: { roof: [.28, .46, .62], trim: [.92, .88, .8] }, h21: { roof: [.84, .48, .38], trim: [.3, .5, .62] }, h22: { trim: [.32, .56, .66] }, beacon: { roof: [.8, .34, .28], trim: [.28, .46, .6] }, boatyard: { roof: [.3, .48, .58] }, glass: { roof: [.4, .58, .62], trim: [.86, .5, .4] }, bazaar: { roof: [.86, .56, .32], trim: [.3, .52, .6] }, noodle: { roof: [.3, .38, .52], trim: [.82, .36, .28] },
  // Star Isle: violet, silver and night blue.
  h23: { roof: [.44, .4, .62], trim: [.78, .78, .86] }, h24: { roof: [.34, .42, .62], trim: [.86, .74, .5] }, h25: { trim: [.56, .5, .74] }, dome: { trim: [.42, .44, .66] }, clock: { roof: [.36, .38, .58], trim: [.82, .72, .5] }, theatre: { roof: [.56, .32, .52] }, academy: { roof: [.3, .4, .62], trim: [.8, .7, .46] }, moongarden: { roof: [.5, .52, .7] },
}
/** The plaster of the models, and thatch with its ridge. */
const WALLS = ['f2e2c1', 'bfd9c2', 'edc7ad', 'd6c9e0', 'c2d6e0', 'c7dec2'], STRAW = [.74, .6, .38] as const
/** Buildings without tiles or plaster: which of their colours take the paint instead. */
const TAKES: Readonly<Record<string, (c: Coat) => Paint>> = {
  market: c => ({ c9544a: c.roof, edba52: c.trim }), bazaar: c => ({ c9544a: c.roof, '458c8c': c.trim, 805994: blend(c.roof, [.3, .24, .34], .3) }), apiary: c => ({ roof: c.roof, edba52: c.roof, ed99a3: c.trim }), greenhouse: c => ({ roof: c.roof, trim: c.roof, f2ebd6: c.wall }),
}
type Point = readonly [number, number, number]
const css = (c: Point) => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`
/** Roof, woodwork and wall of a building in a coat, for the little houses to choose from. */
export function roofOf(id: string, coat: number) { const c = COATS[coat - 1], own = PAINTS[id]; return { roof: css(c?.roof ?? own?.roof ?? [.82, .66, .4]), trim: css(c?.trim ?? own?.trim ?? [.31, .56, .55]), wall: css(c?.wall ?? [.95, .89, .76]) } }
const blend = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const coated = new Map<string, Paint>()
/** The colours of a building in one of the coats people can choose; number 0 is the way it was built. */
export function paintOf(id: string, coat = 0): Paint | undefined {
  const c = COATS[coat - 1]; if (!c) return PAINTS[id]
  const key = (id in TAKES ? id : '') + coat; let paint = coated.get(key)
  if (!paint) coated.set(key, paint = TAKES[id]?.(c) ?? { roof: c.roof, trim: c.trim, ...Object.fromEntries(WALLS.map(w => [w, c.wall])), bd9961: blend(c.roof, STRAW, .3), '8f6b40': blend(c.roof, [.2, .14, .1], .42) })
  return paint
}
/** Plaster of the houses that are not cream, for the floors that are put on top of them. */
const PLASTER: Readonly<Record<string, Point>> = { school: [.75, .85, .76], bakery: [.93, .78, .68], loom: [.84, .79, .88], dairy: [.76, .84, .88], herbalist: [.78, .87, .76], jam: [.93, .78, .68] }
const lofted = new Map<string, Paint>()
/** The colours of the floors a house has put on: its own roof, woodwork and walls. */
export function loftPaint(id: string, coat = 0): Paint {
  const key = id + coat; let paint = lofted.get(key); if (paint) return paint
  const c = COATS[coat - 1], own = PAINTS[id], wall = c?.wall ?? PLASTER[id]
  lofted.set(key, paint = { roof: c?.roof ?? own?.roof ?? STRAW, ...(c || own?.trim ? { trim: c?.trim ?? own!.trim } : {}), ...(wall ? { f2e2c1: wall } : {}) }); return paint
}
export type Turning = { j: string; at: Point; axis: 'x' | 'y' | 'z'; /** Moved to here instead, and turned about the upright: the same hands on every side of a clock. */ copies?: readonly { at: Point; turn: number }[]; from?: number }
/** Turning parts: which joint, the point it turns about, and around what. */
export const TURNS: Readonly<Record<string, readonly Turning[]>> = {
  mill: [{ j: 'sails', at: [0, 4.75, 1.72], axis: 'z' }], sawmill: [{ j: 'wheel', at: [2.72, .75, -.3], axis: 'x' }], school: [{ j: 'bell', at: [0, 5.1, .9], axis: 'z' }], library: [{ j: 'scope', at: [0, 0, 0], axis: 'y' }],
  beacon: [{ j: 'beam', at: [0, 6.7, 0], axis: 'y' }], dome: [{ j: 'scope', at: [0, 0, 0], axis: 'y' }, { j: 'rings', at: [0, 6.5, 0], axis: 'y', from: 3 }], altar: [{ j: 'crown', at: [0, 0, 0], axis: 'y', from: 4 }],
  clock: (['short', 'long'] as const).map(j => ({ j, at: [-.45, 4.42, .4], axis: 'z', copies: [0, 90, 180, 270].map(turn => ({ at: [-.45 + 1.05 * Math.round(Math.sin(turn * Math.PI / 180)), 4.42, -.65 + 1.05 * Math.round(Math.cos(turn * Math.PI / 180))] as Point, turn })) })),
}
/** Chimney tops, in metres of the model. */
export const CHIMNEYS: Readonly<Record<string, Point>> = { 'cottage-a': [1.26, 4.75, -.55], 'cottage-b': [1.4, 6.3, -.7], 'cottage-c': [-1.05, 4.75, -.7], bakery: [2.18, 4.5, -.72], smithy: [.9, 5.15, -1.1], kiln: [1.35, 3.6, -.3], loom: [-1.05, 4.3, -1.3], inn: [1.5, 5.6, -1.55], jam: [-1.15, 4.5, -1.3], glass: [-1.05, 4.3, -.6], noodle: [-.95, 1.2, .62] }
/** Places that stay lit in the evening although nobody lives there. */
export const LATE: ReadonlySet<string> = new Set(['teahouse', 'stage', 'bath', 'market', 'inn', 'noodle', 'theatre', 'bazaar', 'lanterns', 'moongarden', 'shrine', 'healtree', 'temple', 'beacon', 'dome', 'tower'])
/** Fires that glow by day as well. */
export const FIRES: ReadonlySet<string> = new Set(['bakery', 'smithy', 'kiln', 'glass', 'jam', 'noodle'])

/** Moving parts of decorations, keepsakes and boughs: `reach` in degrees for what swings, or turns a second for what spins. */
export type Moving = { j: string; at: Point; axis: 'x' | 'y' | 'z'; reach?: number; speed: number; /** Only as fast as the wind. */ wind?: boolean }
export const MOVES: Readonly<Partial<Record<DecoId | 'moonswing' | 'chimes' | 'bough-swing' | 'bough-chime' | 'laundry', readonly Moving[]>>> = {
  pinwheel: [{ j: 'spin', at: [0, 1.75, 0], axis: 'z', speed: .5, wind: true }], koipole: [{ j: 'sway', at: [0, 0, 0], axis: 'y', reach: 24, speed: .8 }, { j: 'spinwheel', at: [0, 3.3, .1], axis: 'z', speed: .8, wind: true }],
  armillary: [{ j: 'spin', at: [0, 1.32, 0], axis: 'y', speed: .04 }], carousel: [{ j: 'spin', at: [0, 0, 0], axis: 'y', speed: .055 }], balloon: [{ j: 'sway', at: [0, .2, 0], axis: 'z', reach: 2.4, speed: .7 }],
  moonswing: [{ j: 'sway', at: [.1, 2.2, 0], axis: 'x', reach: 13, speed: 1.5 }], chimes: [{ j: 'bells', at: [0, 1.95, 0], axis: 'z', reach: 7, speed: 1.7 }], laundry: [{ j: 'cloths', at: [0, 1.35, 0], axis: 'x', reach: 16, speed: 2.1 }],
  'bough-swing': [{ j: 'sway', at: [2.9, 6.3, .42], axis: 'x', reach: 11, speed: 1.1 }, { j: 'swayb', at: [-3.45, 6.2, .35], axis: 'x', reach: 8, speed: 1 }], 'bough-chime': [{ j: 'ring', at: [-1.25, 7, 3.1], axis: 'z', reach: 7, speed: 1.6 }, { j: 'ringb', at: [0, 6.95, 2.4], axis: 'x', reach: 2.6, speed: 1.9 }],
}
/** The model of a decoration. The pedlar's balloon came first, so the patchwork one has a name of its own. */
export const decoModel = (id: DecoId) => id === 'balloon' ? 'patchwork' : id
/** Lamps among the decorations: how high the light hangs and how far it reaches. */
export const GLOWS: Readonly<Partial<Record<DecoId, readonly [number, number]>>> = { lamppost: [2, 1.1], mushlamp: [.8, 1], icelamp: [.8, .9], wishjar: [.5, .8], gnome: [.7, .6], stove: [.5, .8], armillary: [1.3, .6], carousel: [2.4, 1.3], glasstree: [2, 1.2], gazebo: [2, 1], pumpkins: [.4, .5], spirit: [1.6, 1.1] }

/** Lamps along the roads of the valley; the last ones come with the lamplighters. */
type Post = readonly [x: number, z: number, turn: number]
const POSTS: readonly Post[] = [
  [10.2, 2.4, 180], [1, 3.8, -69], [-5.9, 1, 8], [-13.9, 1.4, 13], [7.1, -4.9, -145], [1, -8.2, 170], [21, .8, 6], [4.9, 11.9, 11],
  [26.2, 1.4, -59], [12.1, 3.8, -57], [-2.4, 12.1, 47], [13.3, 13.2, -47], [21.5, 16.2, -168], [-17.6, 2.4, 74], [-21.4, 3.5, -29], [13.7, -6.2, 170], [20.2, -6.3, -176], [-24.2, .8, -45], [-17.9, -1.3, 151], [-19.3, 12.8, 2], [24.5, -5.3, -112], [17.1, 5, 109], [26.7, 11.8, -79], [.5, 13.1, 155],
]
/** Lamps a land has before anybody orders some. */
export const FEW: Readonly<Record<LandId, number>> = { glen: 8, wish: 3, herb: 3, mount: 3, haven: 3, star: 3 }
const known = new Map<LandId, readonly Post[]>()
/** Where lamp posts stand. On the isles they line the roads, nearest to the court first. */
export function postsOn(land: LandId): readonly Post[] {
  if (land === 'glen') return POSTS
  let list = known.get(land); if (list) return list
  const out: Post[] = [], roads = ROADS.filter(r => landOf(r.a) === land && landOf(r.b) === land), hub = roads.map(r => r.a).concat(roads.map(r => r.b)).find(n => n.endsWith('court'))!, roll = dice(land.charCodeAt(0) * 7)
  for (const road of [...roads].sort((a, b) => +(b.a === hub || b.b === hub) - +(a.a === hub || a.b === hub))) {
    const line = roadLine(road), way = road.b === hub ? [...line].reverse() : line; let left = 3.9, side = roll() < .5 ? -1 : 1
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1], b = way[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz); left -= len; if (left > 0) continue
      for (const s of [side, -side]) {
        const off = road.wide / 2 + .34, x = b.x - dz / len * off * s, z = b.z + dx / len * off * s
        if (roadGap(x, z) < .1 || plotsOn(land).some(p => Math.hypot(p.x - x, p.z - z) < Math.max(p.w, p.d) * .66) || slotsOn(land).some(q => Math.hypot(q.x - x, q.z - z) < (q.big ? 2 : 1.1)) || ISLE_SPOTS.some(q => q.kind === 'bench' && Math.hypot(q.x - x, q.z - z) < 1) || out.some(p => Math.hypot(p[0] - x, p[1] - z) < 3.1)) continue
        out.push([x, z, Math.atan2(b.x - x, b.z - z) * 180 / Math.PI]); left = 3.7; side = -s; break
      }
    }
  }
  known.set(land, out); return out
}

/** Where things stand around a house: metres to its right and to its front. */
export const CORNERS: readonly Point[] = [[2.8, 1.35, 0], [-2.85, 1.2, 0], [2.95, -.6, 90], [-2.95, -.7, 90]]
type Thing = readonly [model: string, u: number, v: number, turn: number]
export const WORKYARDS: Readonly<Record<string, readonly Thing[]>> = {
  bakery: [['crates', -2.9, 1.1, 20], ['barrel', -2.95, .1, 0], ['cart', -3.4, -1.5, 160]], mill: [['cart', 2.9, 1.5, 200], ['barrel', -2.6, 1.5, 0], ['crates', -2.9, .5, 90]], sawmill: [['logpile', -3, 1, 20], ['logpile', -3.05, -.6, 0], ['stump', -2.1, 2.7, 0]], smithy: [['barrel', -2.95, 1.6, 0], ['logpile', 3.05, -.5, 0], ['crates', 2.9, 1.2, -20]],
  kiln: [['logpile', 3.05, -.9, 0], ['crates', -2.8, 1.3, 10]], library: [['bench', 3, 1.7, -60]], greenhouse: [['crates', 2.8, 1.5, 10], ['barrel', -2.8, 1.4, 0], ['cabbage', -2.5, 2, 0]], apiary: [['barrel', 2.3, -.8, 0]], market: [['barrel', 2.1, -.5, 0], ['crates', -2.5, -.3, 80]], dock: [['barrel', 1.9, .4, 0], ['crates', -1.6, 1.4, 20]], bath: [['barrel', -3.1, 1.2, 0], ['logpile', 3.2, -1, 0]], school: [['bench', -3, .4, 90]], teahouse: [['barrel', 3.4, -1.2, 0]],
  loom: [['crates', 2.9, .4, 80]], inn: [['barrel', -3.1, .6, 0], ['cart', 3.5, -.8, 170]], post: [['crates', 2.8, .3, 75]], lanterns: [['crates', -2.8, .8, 100]], herbalist: [['barrel', 2.9, .4, 0], ['crates', -2.95, -.4, 90]], orchard: [['crates', 2.9, 1.4, 20], ['crates', 2.6, .5, 60], ['ladder', -2.6, .2, 0]], jam: [['barrel', -2.9, .8, 0], ['crates', 2.95, .2, 80]], dairy: [['barrel', 2.9, 1, 0], ['haystack', -3.1, -.6, 0]],
  mason: [['logpile', -3, -.8, 0], ['barrel', 2.8, -.9, 0]], music: [['logpile', 2.95, -.4, 0]], museum: [['bench', 3.1, 1.6, -40]], boatyard: [['logpile', -3.4, -.4, 0], ['barrel', 3.2, .4, 0], ['crates', 3.3, 1.3, 20]], glass: [['logpile', -2.95, -.2, 0], ['barrel', 2.8, -.8, 0]], bazaar: [['crates', -3.4, .4, 70], ['barrel', 3.4, .2, 0], ['crates', 3.3, 1.2, 10]], noodle: [['barrel', -2.9, -.4, 0], ['crates', 2.95, -.6, 85]],
  clock: [['crates', 2.8, -.9, 80]], theatre: [['crates', -3.3, .3, 80], ['barrel', 3.3, -.4, 0]], academy: [['bench', -3.2, 1.7, 40]], moongarden: [['barrel', 2.8, -.8, 0]], beacon: [['barrel', -2.9, 1.2, 0], ['crates', -3, .2, 80]],
}
/** What has stood on a land for as long as anybody remembers. */
export const STAY: Readonly<Record<LandId, readonly Thing[]>> = {
  glen: [
    ['oldring', 19.6, -18.4, 20], ['signpost', -15.2, 5.1, 20], ['signpost', 16.3, 3.6, -10], ['signpost', 20.7, -13.4, 30], ['stump', -26.9, -13.1, 0], ['stump', -25.4, -14.9, 40], ['logpile', -28, -14.6, 70], ['stump', 15.4, -18.3, 0], ['stump', 13.7, -16.9, 0], ['mushrooms', -21.4, -16.2, 0], ['mushrooms', -23.4, -10.6, 80], ['mushrooms', 6.8, -17.6, 30], ['mushrooms', -4.4, -16.6, 0],
  ],
  wish: [['signpost', -52.6, 4.9, 20], ['mushrooms', -73.6, 4, 0], ['mushrooms', -55.6, -9.4, 60]], herb: [['signpost', 52.8, 4.6, -20], ['stump', 79.2, -4.4, 0], ['stump', 76.8, -6.6, 50], ['mushrooms', 80, -6, 0], ['logpile', 75.8, -4.4, 30]], mount: [['signpost', 1.8, -41.4, 20], ['stump', 14.2, -64, 0], ['stump', 11.8, -62.2, 40], ['logpile', 15.2, -62, 60]],
  haven: [['signpost', 66.6, -32.6, -20], ['crates', 61.8, -28.9, 10], ['barrel', 62.5, -28.2, 0], ['crates', 71.4, -28.8, 80], ['barrel', 74.4, -28.2, 0], ['rowboat', 57.4, -30.2, 60]], star: [['signpost', -58.4, -32.2, 20], ['mushrooms', -79, -44, 0], ['mushrooms', -76.4, -46.8, 80]],
}
/** Every bench by the roadside, valley and isles. */
export const BENCHES = SPOTS.filter(s => s.kind === 'bench')
export const nodeOf = (id: string) => NODES[id] ?? NODES[plotById.get(id)?.gate ?? 'plaza']
