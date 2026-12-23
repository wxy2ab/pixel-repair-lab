// The valley itself: one hand-laid map shared by the simulation and the picture. Metres, x to the east, z towards the viewer.
import { ISLE_NODES, ISLE_PLOTS, ISLE_ROADS, ISLE_SLOTS, ISLE_SPOTS, ISLES, isleAt, isleById, isleY, type LandId } from './isles'
import { clamp, ease, mix, noise } from './maths'
import { T, type Text } from './words'
export { dice, ease, mix, noise } from './maths'
export { isleAt, isleById, ISLES, POND, rimOf, rimShare, type Isle, type LandId } from './isles'

export type XZ = { x: number; z: number }
export const BOX = { x0: -34, x1: 34, z0: -27, z1: 23, floor: -15.5 } as const
/** The heart of the valley: the great firefly tree. */
export const TREE = { x: 1.5, z: -14.8 } as const
export const SQUARE = { x: 4.5, z: 2, r: 4.6 } as const

// ---- Water -----------------------------------------------------------------------------------------------------------
type Bank = { x: number; z: number; half: number }
/** Centre line of the river from the pool under the fall to the edge of the valley, with half its width. */
const COURSE: Bank[] = [[-17.6, -21.4, 2.5], [-17, -18.2, 2.3], [-15, -13.6, 1.7], [-12, -8.6, 1.75], [-10.3, -3.4, 1.8], [-10.1, 1.6, 1.8], [-10.6, 6.4, 2.1], [-9.2, 11.4, 2.7], [-7.4, 16, 2.1], [-7, 20, 1.9], [-7, 24, 1.9]]
  .map(([x, z, half]) => ({ x, z, half }))
/** The brook on the western shoulder, before it falls. */
const BROOK: Bank[] = [[-23.5, -28, 1], [-21.6, -26, 1], [-19.4, -24.6, 1.05], [-17.9, -23.1, 1.15]].map(([x, z, half]) => ({ x, z, half }))
function spline(points: Bank[], steps: number): Bank[] {
  const out: Bank[] = [], at = (i: number) => points[clamp(i, 0, points.length - 1)]
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < steps; k++) {
    const t = k / steps, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2)
    const f = (p: number, q: number, r: number, s: number) => .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t)
    out.push({ x: f(a.x, b.x, c.x, d.x), z: f(a.z, b.z, c.z, d.z), half: f(a.half, b.half, c.half, d.half) })
  }
  return [...out, points.at(-1)!]
}
export const river = spline(COURSE, 12), brook = spline(BROOK, 8)
/** Distance to the water's edge; negative inside. */
function gapTo(line: Bank[], x: number, z: number) {
  let best = 1e9
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - mix(a.half, b.half, t)
    if (d < best) best = d
  }
  return best
}
export const riverGap = (x: number, z: number) => gapTo(river, x, z)
export const brookGap = (x: number, z: number) => gapTo(brook, x, z)
export const FALL = { x: -17.7, z: -22.6, top: 6.5, half: 1.15 } as const
export const SPILL = { x: -7, half: 1.9 } as const
/** Height of the brook's surface; the river lies at zero. */
export const BROOK_Y = 6.55

// ---- Building ground -------------------------------------------------------------------------------------------------
/** The main buildings, one for every stage of the town after the first. */
export type MainId = 'shrine' | 'healtree' | 'temple' | 'beacon' | 'dome'
/** The bridges to the isles. */
export type SpanId = 'spanwish' | 'spanherb' | 'spanmount' | 'spanhaven' | 'spanstar'
/** Things the whole town shares and that have no plot of their own. */
export type CivicId = 'footbridge' | 'lamps' | 'paving' | 'avenue' | 'plaza' | 'riverlight' | 'woodlight'
export type WorkId = 'cottage' | 'field2' | 'field3' | 'mill' | 'bakery' | 'teahouse' | 'school' | 'smithy' | 'kiln' | 'library' | 'sawmill' | 'greenhouse' | 'apiary' | 'market' | 'dock' | 'bath' | 'stage' | CivicId | SpanId | MainId
  | 'loom' | 'lanterns' | 'inn' | 'post' | 'herbalist' | 'orchard' | 'jam' | 'dairy' | 'teagarden' | 'mason' | 'music' | 'museum' | 'boatyard' | 'glass' | 'bazaar' | 'noodle' | 'clock' | 'theatre' | 'academy' | 'moongarden' | 'tower' | 'altar'
export type Plot = {
  id: string; x: number; z: number
  /** Where the front door looks: 0 is towards the viewer, 90 to the east. */
  face: number
  w: number; d: number
  work: WorkId | 'home'
  /** Path node in front of the door. */
  gate: string
}
/** The front door's own spot, just outside the wall. */
export const doorOf = (p: Plot, out = .7): XZ => { const a = p.face * Math.PI / 180, r = p.d / 2 + out; return { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r } }

/** From the crossing to the door without walking through the house. */
export function approach(p: Plot): XZ[] {
  const gate = NODES[p.gate], door = doorOf(p, .55), a = p.face * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
  const near = (q: XZ) => ({ u: (q.x - p.x) * c - (q.z - p.z) * s, v: (q.x - p.x) * s + (q.z - p.z) * c })
  const far = (u: number, v: number): XZ => ({ x: p.x + u * c + v * s, z: p.z - u * s + v * c })
  const hits = (from: XZ, to: XZ) => { for (let i = 1; i < 24; i++) { const q = near({ x: mix(from.x, to.x, i / 24), z: mix(from.z, to.z, i / 24) }); if (Math.abs(q.u) < p.w / 2 + .15 && Math.abs(q.v) < p.d / 2 + .15) return true } return false }
  if (!hits(gate, door)) return [gate, door]
  const u = p.w / 2 + .75, v = p.d / 2 + .75, ways: XZ[][] = []
  for (const side of [-1, 1]) { ways.push([gate, far(side * u, v), door], [gate, far(side * u, -v), far(side * u, v), door]) }
  const long = (line: XZ[]) => line.reduce((sum, q, i) => i ? sum + Math.hypot(q.x - line[i - 1].x, q.z - line[i - 1].z) : 0, 0)
  return ways.filter(line => line.every((q, i) => !i || !hits(line[i - 1], q))).sort((l, r) => long(l) - long(r))[0] ?? [gate, door]
}

const plot = (id: string, work: Plot['work'], x: number, z: number, face: number, w: number, d: number, gate: string): Plot => ({ id, work, x, z, face, w, d, gate })
/** Where the Tower of Years goes up, course by course. */
export const TOWER = { x: 19.6, z: -18.4, face: 20 } as const
const HERE: readonly Plot[] = [
  // Homes, in the order the valley fills up. Most doors look towards the viewer, so there is something to see.
  plot('h1', 'home', -2.2, 8.2, 24, 4.4, 4, 'bank'),
  plot('h2', 'home', 19.4, -2.4, -20, 4.4, 4, 'east'),
  plot('h3', 'home', -25.2, -7.4, 58, 4.4, 4, 'wood'),
  plot('h4', 'home', 20.8, 8.6, -72, 4.4, 4, 'lane'),
  plot('h5', 'home', -16.2, 17, -76, 4.4, 4, 'farm'),
  plot('h6', 'home', 26.8, -3.4, -26, 4.4, 4, 'orchard'),
  plot('h7', 'home', 3, 17.4, 74, 4.4, 4, 'south'),
  plot('h8', 'home', 13.4, -10.8, -14, 4.4, 4, 'slope'),
  plot('h9', 'home', 28.4, 8, -74, 4.4, 4, 'gardens'),
  plot('h10', 'home', 25.8, -10.4, -24, 4.4, 4, 'ridge'),
  // Workshops and gathering places.
  plot('bakery', 'bakery', -2.6, -3.2, 24, 4.6, 4.2, 'west'),
  plot('teahouse', 'teahouse', 11.6, -3.4, -44, 5, 4.6, 'square'),
  plot('school', 'school', 12.8, 8.6, -66, 4.8, 4.2, 'corner'),
  plot('kiln', 'kiln', 8.9, 14.2, 72, 4.2, 4, 'southeast'),
  plot('mill', 'mill', -28, -1, 42, 4, 4, 'millhill'),
  plot('sawmill', 'sawmill', -16.6, -8.6, 14, 4.4, 4.2, 'yard'),
  plot('smithy', 'smithy', 19.6, -10.8, -12, 4.6, 4.2, 'hill'),
  plot('library', 'library', 27.4, -19, -26, 4.8, 4.8, 'crest'),
  plot('greenhouse', 'greenhouse', 13.8, 18.8, 86, 4.6, 3.6, 'glass'),
  plot('apiary', 'apiary', -20.8, 1.1, 18, 3.8, 3.2, 'meadow'),
  plot('bath', 'bath', 28, 16.6, -68, 5, 4.6, 'spring'),
  plot('stage', 'stage', -5.4, -11, 50, 4.4, 3.6, 'grove'),
  plot('dock', 'dock', -4.8, 14.6, 84, 3.4, 3, 'pier'),
  plot('market', 'market', .9, -1.1, 44, 3, 2, 'west'),
  // A ring of old stones on the hill, until somebody finds out what it was for.
  plot('tower', 'tower', TOWER.x, TOWER.z, TOWER.face, 4.4, 4.4, 'pass'),
  // The clearing on the headland outside the valley, where the gods of the seasons turn round.
  plot('altar', 'altar', -42.2, -19.2, 57, 7.6, 7.6, 'headland'),
]
/** Ground outside the valley that people walk on: the way through the wood and the clearing at its end. */
export const onHeadland = (x: number, z: number) => x < BOX.x0 && x > -52 && z > -28 && z < -10
export const PLOTS: readonly Plot[] = [...HERE, ...ISLE_PLOTS]
export const plotById = new Map(PLOTS.map(p => [p.id, p]))

/** Tilled land: a rectangle turned a little so that it follows the river. */
export type Field = { id: string; x: number; z: number; w: number; d: number; turn: number; gate: string }
export const FIELDS: readonly Field[] = [
  { id: 'field1', x: -20.9, z: 9.4, w: 7.6, d: 5.8, turn: -4, gate: 'fields' },
  { id: 'field2', x: -29.1, z: 9, w: 5.4, d: 7, turn: 4, gate: 'fields' },
  { id: 'field3', x: -25, z: 17.4, w: 10, d: 5.2, turn: 3, gate: 'acre' },
]

// ---- Paths -----------------------------------------------------------------------------------------------------------
/** Every crossing and corner folk can walk to. Homes and workplaces hang off the nearest one. */
export const NODES: Readonly<Record<string, XZ>> = {
  square: { x: 7.2, z: .6 }, plaza: { x: 4.5, z: 2.4 }, west: { x: -.6, z: 2.3 }, bridgeE: { x: -7.4, z: 2.6 }, bridgeW: { x: -13, z: 2.8 }, cross: { x: -16.6, z: 3.6 },
  meadow: { x: -20.4, z: 5 }, millhill: { x: -25.2, z: 1.6 }, fields: { x: -25.8, z: 6.2 }, timber: { x: -16.6, z: -1.6 }, yard: { x: -15.4, z: -4.8 }, wood: { x: -20.4, z: -4.6 }, forest: { x: -22, z: -11.6 }, headway: { x: -30.4, z: -15.4 }, headland: { x: -38.2, z: -16.6 },
  brae: { x: -15.4, z: 9.4 }, farm: { x: -17.8, z: 13.6 }, acre: { x: -25.2, z: 13.4 },
  north: { x: 4.2, z: -3.8 }, stair: { x: 2.8, z: -9 }, grove: { x: -2.4, z: -9.2 }, foot: { x: -8.2, z: -6.4 }, slope: { x: 12.4, z: -7.6 }, hill: { x: 18.6, z: -7.4 }, ridge: { x: 24, z: -7.2 }, crest: { x: 25.4, z: -15.2 }, pass: { x: 21.8, z: -12.6 },
  corner: { x: 11.4, z: 5 }, east: { x: 17.4, z: 2 }, orchard: { x: 24.6, z: 1.2 }, gardens: { x: 26.4, z: 4.2 }, lane: { x: 18.6, z: 5.4 },
  bank: { x: -.2, z: 11.6 }, south: { x: 3.6, z: 13.4 }, pier: { x: -2.4, z: 14 }, southeast: { x: 10.4, z: 10.8 }, glass: { x: 13.8, z: 15.2 }, gate: { x: 20.2, z: 15.2 }, spring: { x: 25.6, z: 12.6 },
  westend: { x: -32.2, z: 3.5 }, eastend: { x: 32.2, z: 2.6 }, behind: { x: 9, z: -14.4 }, northend: { x: 8, z: -25.2 }, ...ISLE_NODES,
}
/** Which crossings are joined. The third entry is the width of the road; `plot` keeps a road shut until that is built. */
export const ROADS: readonly { a: string; b: string; wide: number; plot?: WorkId; bend?: number }[] = [
  { a: 'plaza', b: 'square', wide: 2.6 }, { a: 'plaza', b: 'west', wide: 2.3 }, { a: 'west', b: 'bridgeE', wide: 2.1, bend: .3 }, { a: 'bridgeE', b: 'bridgeW', wide: 1.8 }, { a: 'bridgeW', b: 'cross', wide: 2 },
  { a: 'cross', b: 'meadow', wide: 1.7, bend: -.3 }, { a: 'meadow', b: 'millhill', wide: 1.5, bend: -.35 }, { a: 'meadow', b: 'fields', wide: 1.5 }, { a: 'cross', b: 'timber', wide: 1.6, bend: .5 }, { a: 'timber', b: 'wood', wide: 1.4, bend: -.3 }, { a: 'timber', b: 'yard', wide: 1.6 }, { a: 'wood', b: 'forest', wide: 1.2, bend: -.5 }, { a: 'forest', b: 'headway', wide: 1.2, bend: .95 }, { a: 'headway', b: 'headland', wide: 1.2, bend: -.8 },
  { a: 'cross', b: 'brae', wide: 1.6, bend: -.4 }, { a: 'brae', b: 'farm', wide: 1.5, bend: .3 }, { a: 'fields', b: 'acre', wide: 1.1, bend: -.15 }, { a: 'acre', b: 'farm', wide: 1.3, bend: .2 },
  { a: 'plaza', b: 'north', wide: 2, bend: .3 }, { a: 'square', b: 'north', wide: 1.6 }, { a: 'north', b: 'stair', wide: 1.8, bend: -.3 }, { a: 'stair', b: 'grove', wide: 1.4, bend: .4 }, { a: 'north', b: 'slope', wide: 1.6, bend: -.9 }, { a: 'slope', b: 'hill', wide: 1.6, bend: .4 },
  { a: 'hill', b: 'ridge', wide: 1.5, bend: -.3 }, { a: 'hill', b: 'pass', wide: 1.3, bend: .5 }, { a: 'pass', b: 'crest', wide: 1.3, bend: -.4 }, { a: 'ridge', b: 'orchard', wide: 1.4, bend: 1.6 },
  { a: 'square', b: 'corner', wide: 2.1, bend: -.4 }, { a: 'square', b: 'east', wide: 2.2, bend: -.5 }, { a: 'corner', b: 'east', wide: 1.6, bend: .4 }, { a: 'east', b: 'orchard', wide: 1.9, bend: .5 }, { a: 'orchard', b: 'gardens', wide: 1.6 }, { a: 'east', b: 'lane', wide: 1.6 },
  { a: 'corner', b: 'southeast', wide: 1.8, bend: .3 }, { a: 'plaza', b: 'south', wide: 1.9, bend: .7 }, { a: 'west', b: 'bank', wide: 1.5, bend: -1.2 }, { a: 'bank', b: 'south', wide: 1.5 }, { a: 'bank', b: 'pier', wide: 1.5 },
  { a: 'south', b: 'southeast', wide: 1.6, bend: .5 }, { a: 'southeast', b: 'glass', wide: 1.5, bend: .3 }, { a: 'glass', b: 'gate', wide: 1.5, bend: -.4 }, { a: 'gate', b: 'spring', wide: 1.5, bend: .5 }, { a: 'spring', b: 'gardens', wide: 1.4, bend: -.8 }, { a: 'lane', b: 'gate', wide: 1.3, bend: 1 },
  { a: 'grove', b: 'foot', wide: 1.2, plot: 'footbridge', bend: -.4 }, { a: 'foot', b: 'yard', wide: 1.2, plot: 'footbridge' },
  { a: 'millhill', b: 'westend', wide: 1.4, plot: 'spanwish', bend: .5 }, { a: 'gardens', b: 'eastend', wide: 1.4, plot: 'spanherb', bend: .4 }, { a: 'stair', b: 'behind', wide: 1.3, plot: 'spanmount', bend: -.5 }, { a: 'behind', b: 'northend', wide: 1.3, plot: 'spanmount', bend: .5 },
  ...ISLE_ROADS,
]
/** A road as a gently bent line of points. */
export function roadLine(road: { a: string; b: string; bend?: number }): XZ[] {
  const a = NODES[road.a], b = NODES[road.b], bend = road.bend ?? 0, len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(len / 1.2)), out: XZ[] = []
  for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * bend; out.push({ x: mix(a.x, b.x, t) - (b.z - a.z) / len * s, z: mix(a.z, b.z, t) + (b.x - a.x) / len * s }) }
  return out
}

/** Places without a building where folk like to be. `kind` says what for. */
export type SpotKind = 'kite' | 'fish' | 'picnic' | 'forest' | 'view' | 'well' | 'play' | 'tree' | 'stall' | 'paint' | 'swim' | 'pasture' | 'bench' | 'garden' | 'main' | 'tower'
export type Spot = XZ & { id: string; kind: SpotKind; gate: string; /** Which way people look there, when it matters. */ face?: number }
export const SPOTS: readonly Spot[] = [
  { id: 'kites', kind: 'kite', x: -20.6, z: -2.2, gate: 'timber' }, { id: 'kites2', kind: 'kite', x: 22.6, z: 12, gate: 'spring' },
  { id: 'angler', kind: 'fish', x: -12.9, z: 6.2, gate: 'cross' }, { id: 'angler2', kind: 'fish', x: -5.6, z: 10.4, gate: 'bank' }, { id: 'angler3', kind: 'fish', x: -4.6, z: 19.2, gate: 'pier' },
  { id: 'picnic', kind: 'picnic', x: -6.4, z: -3.2, gate: 'bridgeE' }, { id: 'picnic2', kind: 'picnic', x: 16.4, z: 11.8, gate: 'southeast' },
  { id: 'clearing', kind: 'forest', x: -26.4, z: -14, gate: 'forest' }, { id: 'pines', kind: 'forest', x: -20.4, z: -15.4, gate: 'forest' }, { id: 'hillwood', kind: 'forest', x: 14.6, z: -17.6, gate: 'pass' },
  { id: 'crest', kind: 'view', x: 31.2, z: -16.4, gate: 'crest' }, { id: 'ledge', kind: 'view', x: 9.2, z: 21.2, gate: 'glass' }, { id: 'ledge2', kind: 'view', x: -27.6, z: 21.4, gate: 'farm' },
  { id: 'well', kind: 'well', x: 7.1, z: 5.9, gate: 'plaza' }, { id: 'hop', kind: 'play', x: 1.6, z: 4.8, gate: 'plaza' }, { id: 'hop2', kind: 'play', x: 23.4, z: 5.4, gate: 'gardens' },
  { id: 'roots', kind: 'tree', x: 3.4, z: -10.6, gate: 'stair' }, { id: 'roots2', kind: 'tree', x: -1, z: -11.2, gate: 'grove' },
  { id: 'easel', kind: 'paint', x: -5.9, z: 5.6, gate: 'west' }, { id: 'easel2', kind: 'paint', x: 29.8, z: -13.2, gate: 'crest' },
  { id: 'pasture', kind: 'pasture', x: -30.8, z: -11.4, gate: 'wood' }, { id: 'bench', kind: 'bench', x: 14.8, z: 3.9, gate: 'corner' },
  { id: 'beds', kind: 'garden', x: 22, z: 1.6, gate: 'orchard' }, { id: 'beds2', kind: 'garden', x: -3.6, z: 5.4, gate: 'west' }, { id: 'years', kind: 'tower', x: 20.4, z: -14.6, gate: 'pass', face: 190 }, ...ISLE_SPOTS,
]
export const spotById = new Map(SPOTS.map(s => [s.id, s]))
/** Things that belong to the square from the first day. */
export const WELL = { x: 8.3, z: 6.3, face: -20 } as const, BOARD = { x: 7.8, z: -1.9, face: -14 } as const, ROOT_GATE = { x: 20.2, z: 17.7, face: 0 } as const

/** Where the keepsakes of finished stories stand for good. */
export const LANDMARKS: Readonly<Record<string, XZ & { face: number }>> = {
  bench: { x: -6.6, z: 5.6, face: -90 }, chimes: { x: 5.6, z: -7.6, face: 10 }, lamb: { x: -30.6, z: -12.4, face: 40 }, postbox: { x: 8.8, z: 3.4, face: -20 },
  sunring: { x: 7.4, z: 10.4, face: 0 }, spyglass: { x: 31.6, z: -17.6, face: -20 }, redsail: { x: -9.2, z: 9.6, face: 0 }, snowlamp: { x: 1.8, z: 5.4, face: 20 },
  scarecrow: { x: -17.6, z: 11.9, face: 20 }, twinlamps: { x: -70.8, z: 12.4, face: 20 }, teapot: { x: 54.8, z: 5.8, face: -20 }, stonepair: { x: -2.6, z: -45.9, face: 10 }, anchor: { x: 62.8, z: -30, face: -20 }, moonswing: { x: -68.2, z: -41.8, face: 30 },
}

/** Corners along the roads that are kept free for something pretty. `big` ones have room for a fountain or a tree. */
export type Slot = XZ & { id: string; face: number; big?: boolean; gate: string }
export const SLOTS: readonly Slot[] = [
  { id: 'v1', x: -1.6, z: 4.2, face: 30, gate: 'west' }, { id: 'v2', x: 5.6, z: 7.4, face: 0, gate: 'plaza' }, { id: 'v3', x: 2, z: -4, face: 20, gate: 'north' }, { id: 'v4', x: -6.8, z: 0, face: 40, gate: 'bridgeE' }, { id: 'v5', x: 22, z: 4.4, face: -20, gate: 'lane' }, { id: 'v6', x: 15.8, z: 5.6, face: -30, gate: 'lane' },
  { id: 'v7', x: 20.6, z: 12.6, face: 0, gate: 'gate' }, { id: 'v8', x: 14.6, z: 12.4, face: 20, gate: 'glass' }, { id: 'v9', x: -14.6, z: 12, face: 40, gate: 'brae' }, { id: 'v10', x: -25, z: 4.4, face: 0, gate: 'fields' }, { id: 'v11', x: -14.6, z: -1, face: -20, gate: 'timber' }, { id: 'v12', x: 16, z: -5, face: 0, gate: 'hill' },
  { id: 'v13', x: -2.4, z: -7.4, face: 20, gate: 'grove' }, { id: 'v14', x: 28.6, z: 12, face: -40, gate: 'spring' }, { id: 'v15', x: -22.2, z: -3, face: 30, gate: 'wood' }, { id: 'v16', x: 28.8, z: 1.8, face: -30, big: true, gate: 'gardens' }, { id: 'v17', x: 8.2, z: -10.6, face: -20, big: true, gate: 'stair' }, { id: 'v18', x: 12, z: -15.4, face: 0, big: true, gate: 'behind' },
  ...ISLE_SLOTS,
]
export const slotById = new Map(SLOTS.map(s => [s.id, s]))

// ---- Ground ----------------------------------------------------------------------------------------------------------
const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz); return d >= 1 ? 0 : (1 - d * d) ** 2 }
function rough(x: number, z: number) {
  let h = .95 + .5 * (noise(x * .11 + 3, z * .11 + 7) - .5)
  const north = ease(-14, -26, z)
  h += north * (1.6 + 3 * noise(x * .1 + 20, z * .08))
  h += 4.6 * bump(x, z, 27.6, -19.4, 13, 11) + 1.2 * ease(15, 24, x) * ease(8, -2, z) * (1 - north)
  h += 2.1 * ease(9, 3.4, Math.hypot(x - TREE.x, z - TREE.z))
  h += 1.7 * bump(x, z, -28, -1.4, 8, 7) + .5 * ease(-19, -30, x) * ease(-4, 4, z)
  // The western shoulder the brook falls from, steep on the side of the pool.
  const shoulder = Math.hypot((x + 25) / 10.4, (z + 30) / 8) - 1, edge = Math.hypot(x + 17.7, z + 22.9)
  h = mix(h, 7 + .8 * noise(x * .2, z * .2), ease(.16, -.1, shoulder) * ease(.2, 1, Math.max(edge / 5, ease(-22, -23.4, z))))
  return h
}
const flat: { x: number; z: number; r: number; soft: number; y: number }[] = []
const level = (x: number, z: number, r: number, soft: number, y?: number) => flat.push({ x, z, r, soft, y: y ?? rough(x, z) })
for (const p of HERE) if (p.id !== 'dock' && p.id !== 'altar') level(p.x, p.z, Math.max(p.w, p.d) * .62, 1.6)
level(SQUARE.x, SQUARE.z, SQUARE.r, 2.4, .95)
level(20.2, 17.8, 1.5, 1.4)
for (const f of FIELDS) for (const s of [-.27, .27]) level(f.x + f.w * s, f.z, f.d * .55, 1.8, rough(f.x, f.z))

/** Ground height, river bed included. Outside the valley it is the height of the nearest isle's meadow, or where the valley would go on. */
export function groundY(x: number, z: number) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0) { const isle = isleAt(x, z, 1.1); if (isle) return isleY(isle, x, z) }
  return valleyY(x, z)
}
/** The valley alone. It runs on smoothly beyond its edges, so the coast can begin there without a seam. */
export function valleyY(x: number, z: number) {
  let h = rough(x, z)
  for (const f of flat) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.soft) h = mix(f.y, h, ease(f.r, f.r + f.soft, d)) }
  const gap = riverGap(x, z)
  if (gap < 1.7) h = mix(-1.05, h, gap > 0 ? .56 + .44 * ease(0, 1.7, gap) : .56 * ease(-1.5, 0, gap))
  const up = brookGap(x, z)
  if (up < 1 && h > 4) h = mix(BROOK_Y - .5, h, ease(-.6, 1, up))
  // A spur of rock carries the brook to its very lip.
  if (up < 2 && z < FALL.z) h = Math.max(h, mix(BROOK_Y - .5 + .85 * ease(-.6, .35, up), -3, Math.max(ease(.7, 2, up), ease(-.75, -.35, z - FALL.z))))
  return h
}
const span = (ax: number, az: number, bx: number, bz: number) => ({ a: { x: ax, z: az, y: groundY(ax, az) }, b: { x: bx, z: bz, y: groundY(bx, bz) } })
type Bridge = ReturnType<typeof span> & { id: string; wide: number; rise: number; plot?: WorkId }
export const BRIDGES: Bridge[] = []
for (const i of ISLES) BRIDGES.push({ id: i.span, ...span(i.from.x, i.from.z, i.to.x, i.to.z), wide: .85, rise: .7, plot: i.span })
BRIDGES.push({ id: 'arch', ...span(-7.4, 2.6, -13, 2.8), wide: 1.1, rise: .95 }, { id: 'footbridge', ...span(-8.9, -6.2, -13.5, -5.2), wide: .7, rise: .45, plot: 'footbridge' })

// ---- Under the roots -------------------------------------------------------------------------------------------------
export type RoomId = 'well' | 'seeds' | 'flutes' | 'moths' | 'doors' | 'mirror' | 'heart'
/** The seven halls show in the cut face of the valley. `x` is the middle, `y` the floor. */
export type Room = { id: RoomId; x: number; y: number; w: number; h: number; name: Text }
export const ROOMS: readonly Room[] = [
  { id: 'well', x: 12.6, y: -5.6, w: 8, h: 3.7, name: { zh: '苔井', en: 'Moss Well' } },
  { id: 'seeds', x: 26.4, y: -5.8, w: 8.2, h: 3.5, name: { zh: '种子窖', en: 'Seed Cellar' } },
  { id: 'flutes', x: 1.6, y: -5.4, w: 8, h: 3.9, name: { zh: '风哨厅', en: 'Hall of Flutes' } },
  { id: 'moths', x: -21, y: -5.7, w: 10, h: 4, name: { zh: '纸蛾书库', en: 'Moth Library' } },
  { id: 'doors', x: 22.4, y: -12.2, w: 8.6, h: 3.8, name: { zh: '双生门', en: 'Hall of Twins' } },
  { id: 'mirror', x: 7.2, y: -12.4, w: 11, h: 4, name: { zh: '镜湖', en: 'Mirror Lake' } },
  { id: 'heart', x: -7, y: -12.6, w: 10.4, h: 5, name: { zh: '根心', en: 'Root Heart' } },
]
export const roomById = new Map(ROOMS.map(r => [r.id, r]))

// ---- Lands -----------------------------------------------------------------------------------------------------------
export const LANDS: readonly LandId[] = ['glen', ...ISLES.map(i => i.id)]
export const LAND_NAMES: Readonly<Record<LandId, Text>> = { glen: T('山谷', 'The valley'), ...Object.fromEntries(ISLES.map(i => [i.id, i.name])) as Record<Exclude<LandId, 'glen'>, Text> }
/** Which land a place belongs to; the bridges count as part of the nearer end. */
export function landAt(x: number, z: number): LandId {
  if (x > BOX.x0 && x < BOX.x1 && z > BOX.z0) return 'glen'
  const near = (i: typeof ISLES[number]) => Math.hypot((x - i.x) / i.rx, (z - i.z) / i.rz), best = ISLES.reduce((a, b) => near(a) < near(b) ? a : b); return near(best) < 1.3 ? best.id : 'glen'
}
const NODE_LANDS = new Map(Object.entries(NODES).map(([name, p]) => [name, landAt(p.x, p.z)]))
export const landOf = (node: string): LandId => NODE_LANDS.get(node) ?? 'glen'
export const landOfPlot = (id: string): LandId => { const p = plotById.get(id); return p ? landOf(p.gate) : 'glen' }
/** Where the people of a land come together. */
export const COURTS: Readonly<Record<LandId, XZ & { r: number; node: string }>> = { glen: { ...SQUARE, node: 'plaza' }, ...Object.fromEntries(ISLES.map(i => [i.id, i.court])) as Record<Exclude<LandId, 'glen'>, XZ & { r: number; node: string }> }
export const spanOf = (land: LandId): SpanId | '' => land === 'glen' ? '' : isleById.get(land)!.span as SpanId
/** The way down begins at the root gate; every tunnel is a line of points on the cut face. */
export const SHAFT = { x: 19.4, y: 1 } as const
export const TUNNELS: readonly { a: RoomId | 'gate'; b: RoomId; via: readonly (readonly [number, number])[] }[] = [
  { a: 'gate', b: 'well', via: [[19.4, 1.6], [19.4, -2.4], [18.9, -4.6], [16, -4.9]] },
  { a: 'gate', b: 'seeds', via: [[19.4, -2.4], [20, -4.7], [23, -5.1]] },
  { a: 'well', b: 'flutes', via: [[9.2, -4.9], [5, -4.7]] },
  { a: 'flutes', b: 'moths', via: [[-1.8, -4.7], [-7, -5], [-12, -4.7], [-16.6, -5]] },
  { a: 'well', b: 'mirror', via: [[12.8, -4.9], [13.8, -7.4], [12.4, -9.6], [10.4, -11.6]] },
  { a: 'seeds', b: 'doors', via: [[27.4, -5.1], [28.8, -7.4], [27.4, -9.6], [25, -11.4]] },
  { a: 'mirror', b: 'heart', via: [[2.4, -11.7], [-.2, -11.5], [-2.6, -11.9]] },
]
/** Points folk pass on their way from the root gate to a hall. */
export function wayDown(id: RoomId): [number, number][] {
  const back = TUNNELS.find(t => t.b === id)!, head = back.a === 'gate' ? [] : wayDown(back.a)
  const room = roomById.get(id)!
  return [...head, ...back.via.map(([x, y]): [number, number] => [x, y - .62]), [room.x, room.y]]
}

// ---- Getting about ---------------------------------------------------------------------------------------------------
type Link = { to: string; len: number; line: XZ[] }
export function roadMap(open: (work: WorkId) => boolean) {
  const links: Record<string, Link[]> = {}
  for (const name of Object.keys(NODES)) links[name] = []
  for (const road of ROADS) {
    if (road.plot && !open(road.plot)) continue
    const line = roadLine(road); let len = 0
    for (let i = 1; i < line.length; i++) len += Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z)
    links[road.a].push({ to: road.b, len, line }); links[road.b].push({ to: road.a, len, line: [...line].reverse() })
  }
  const known = new Map<string, XZ[]>()
  /** The shortest walk between two crossings as a line of points. */
  return (from: string, to: string): XZ[] => {
    if (from === to) return [NODES[to]]
    const key = from + '>' + to, hit = known.get(key)
    if (hit) return hit
    const cost: Record<string, number> = { [from]: 0 }, via: Record<string, { from: string; link: Link }> = {}, left = new Set(Object.keys(NODES))
    while (left.size) {
      let at = '', best = Infinity
      for (const n of left) if ((cost[n] ?? Infinity) < best) { best = cost[n]; at = n }
      if (!at || at === to) break
      left.delete(at)
      for (const link of links[at]) if (best + link.len < (cost[link.to] ?? Infinity)) { cost[link.to] = best + link.len; via[link.to] = { from: at, link } }
    }
    const legs: XZ[][] = []
    for (let at = to; at !== from;) { const step = via[at]; if (!step) throw Error(`No way from ${from} to ${to}`); legs.unshift(step.link.line); at = step.from }
    const line = legs.flatMap((leg, i) => i ? leg.slice(1) : leg)
    known.set(key, line)
    return line
  }
}
