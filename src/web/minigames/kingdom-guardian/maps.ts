// Battlefields. A map is a handful of lakes, ridges and woods drawn as thick lines; everything else is open ground that
// runners can cross and buildings can stand on. The same shapes drive the crowd's obstacles and the scenery on screen.
import { FlowField, Ground, layRoute, nearestOn, type Point, type Route } from './ground'
import { Rng, clamp, noise2 } from './rng'

export type Biome = 'meadow' | 'valley' | 'desert' | 'snow' | 'volcano'
export type ShapeKind = 'lake' | 'ridge' | 'wood'
export interface Shape { kind: ShapeKind; pts: number[][]; r: number }
export interface Gate { x: number; z: number; dx: number; dz: number }
/** A narrow path through the brush at the side of the map, where a raid steals in past the gates. */
export interface Trail extends Gate { road: Route }
/** Metres from the woods over which such a path can be made out in the grass. */
export const TRAIL = 30
/** A causeway carrying the road over water. */
export interface Crossing { x: number; z: number; w: number; len: number; dx: number; dz: number }
/** Something low that every runner leaps over: a brook between two lakes, a fallen trunk, a broken wall. */
export interface Hurdle { kind: 'brook' | 'log' | 'fence'; x1: number; z1: number; x2: number; z2: number; half: number; lift: number }
export const TOPOLOGIES = ['bend', 'twin', 'fork', 'pass', 'isles', 'zigzag', 'trident', 'flank', 'ring', 'river', 'bridge'] as const
export type Topology = (typeof TOPOLOGIES)[number]

export interface MapSpec { topology: Topology; biome: Biome; seed: number; mirror?: boolean; w?: number; h?: number; /** Gates left out, for gentler levels. */ gates?: number }
export interface BattleMap {
  spec: MapSpec
  w: number
  h: number
  biome: Biome
  shapes: Shape[]
  gates: Gate[]
  crossings: Crossing[]
  hurdles: Hurdle[]
  core: Point
  ground: Ground
  /** Ways the horde takes before anything is built. */
  roads: Route[]
  /** At most one on the left and one on the right. */
  trails: Trail[]
}

const lake = (r: number, ...pts: number[][]): Shape => ({ kind: 'lake', pts, r })
const ridge = (r: number, ...pts: number[][]): Shape => ({ kind: 'ridge', pts, r })
const wood = (r: number, ...pts: number[][]): Shape => ({ kind: 'wood', pts, r })
interface Plan { shapes: Shape[]; gates: number[][]; crossings?: number[][]; core?: number[] }

/** Plans are drawn on a 72 by 104 metre sheet with the horde coming from the top and the core near the bottom. */
const PLANS: Record<Topology, (r: Rng) => Plan> = {
  bend: r => {
    const a = r.range(-3, 3), b = r.range(-3, 3)
    return {
      shapes: [lake(7, [-3, 20 + a], [14, 22 + a], [33, 26 + a]), lake(7, [75, 46 + b], [58, 49 + b], [40, 53 + b]), wood(5.5, [-3, 70], [10, 73], [17, 77]), wood(4.5, [70, 16], [75, 24]), ridge(5, [75, 78], [68, 84])],
      gates: [[30, 0, 0, 1], [54, 0, 0, 1]],
    }
  },
  twin: r => {
    const a = r.range(-2.5, 2.5)
    return {
      shapes: [lake(4.6, [-3, 45 + a], [5, 47 + a]), lake(4.8, [24, 50 + a], [36, 48 + a], [47, 51 + a]), lake(4.6, [67, 49 + a], [75, 47 + a]), wood(5, [34, 20], [42, 24]), wood(4.5, [-3, 18], [4, 24]), ridge(4.5, [75, 72], [70, 80]), ridge(4, [-3, 74], [3, 80])],
      gates: [[24, 0, 0, 1], [52, 0, 0, 1]],
      crossings: [[14.3, 48 + a, 10.4, 10.4], [57.3, 50 + a, 10.4, 10.4]],
    }
  },
  fork: r => {
    const a = r.range(-3, 3)
    return {
      shapes: [ridge(6.5, [36 + a, 22], [34 + a, 36], [37 + a, 52]), wood(4.5, [-3, 30], [3, 40]), wood(4.5, [75, 34], [70, 44]), ridge(4, [18, 74], [10, 80], [-3, 80]), ridge(4, [54, 74], [62, 80], [75, 80])],
      gates: [[18, 0, 0, 1], [54, 0, 0, 1]],
    }
  },
  pass: r => {
    const a = r.range(-4, 4)
    return {
      shapes: [ridge(6, [-3, 34], [12 + a, 42], [23 + a, 47]), ridge(6, [75, 38], [60 + a, 45], [47 + a, 50]), wood(5, [30, 18], [40, 20]), lake(5.5, [-3, 68], [12, 70], [18, 72]), lake(5.5, [75, 66], [60, 70], [54, 72])],
      gates: [[18, 0, 0, 1], [56, 0, 0, 1]],
    }
  },
  isles: r => {
    const shapes: Shape[] = []
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
      const x = 14 + col * 22 + (row & 1 ? 9 : -3) + r.range(-2, 2), z = 19 + row * 16 + r.range(-1.6, 1.6)
      if (x < 4 || x > 68) continue
      const s = r.range(3.1, 4.3), k = r.next()
      shapes.push(k < .4 ? lake(s, [x - 1.6, z], [x + 1.6, z + r.range(-1, 1)]) : k < .72 ? wood(s, [x - 1, z], [x + 1.4, z + .6]) : ridge(s, [x - 1.2, z], [x + 1.2, z - .6]))
    }
    return { shapes, gates: [[36, 0, 0, 1], [14, 0, 0, 1], [58, 0, 0, 1]] }
  },
  zigzag: r => {
    const a = r.range(-2, 2)
    return {
      shapes: [ridge(4.2, [-3, 20], [24, 21], [46 + a, 23]), ridge(4.2, [75, 43], [46, 44], [25 + a, 46]), ridge(4.2, [-3, 66], [22, 67], [41 + a, 69]), wood(4, [75, 22], [71, 27]), wood(4, [-3, 44], [2, 48])],
      gates: [[24, 0, 0, 1], [54, 0, 0, 1]],
    }
  },
  trident: r => {
    const a = r.range(-2, 2)
    return {
      shapes: [ridge(4.2, [23 + a, 12], [22 + a, 24], [25 + a, 37]), ridge(4.2, [50 + a, 12], [51 + a, 24], [48 + a, 37]), lake(6.2, [32, 60], [41, 61]), wood(4.5, [-3, 54], [4, 60]), wood(4.5, [75, 54], [69, 60])],
      gates: [[36, 0, 0, 1], [11, 0, 0, 1], [61, 0, 0, 1]],
    }
  },
  flank: r => {
    const a = r.range(-2, 2)
    return {
      shapes: [ridge(5, [75, 20], [60, 24 + a], [45, 25 + a]), lake(6.5, [-3, 46], [9, 48], [18, 52]), wood(4.5, [38, 50], [44, 54]), lake(5.5, [75, 68], [64, 70]), wood(4.2, [-3, 78], [4, 82])],
      gates: [[24, 0, 0, 1], [72, 42, -1, 0]],
    }
  },
  ring: r => {
    const a = r.range(-2, 2)
    return {
      shapes: [lake(9.5, [30 + a, 40], [36 + a, 44], [42 + a, 49]), wood(4.5, [-3, 24], [3, 30]), wood(4.5, [75, 28], [70, 34]), ridge(4.5, [-3, 66], [4, 72]), ridge(4.5, [75, 70], [68, 75])],
      gates: [[36, 0, 0, 1], [14, 0, 0, 1], [60, 0, 0, 1]],
    }
  },
  river: r => {
    const a = r.range(-2, 2)
    return {
      shapes: [lake(3.8, [-3, 24 + a], [6, 27 + a]), lake(3.8, [25, 34 + a], [37, 39 + a], [45, 46 + a]), lake(3.8, [62, 58 + a], [75, 61 + a]), wood(5, [58, 18], [66, 24]), wood(4.8, [12, 60], [18, 66]), ridge(4.2, [-3, 82], [5, 86])],
      gates: [[30, 0, 0, 1], [72, 32, -1, 0]],
      crossings: [[15.4, 30.5 + a, 11, 9], [53.6, 52 + a, 11, 9]],
    }
  },
  // One river and one way over it, for the lesson about standing in the way: too narrow for a building and a horde.
  bridge: r => {
    const a = r.range(-2, 2)
    return {
      shapes: [lake(5, [-3, 44 + a], [12, 47 + a], [27.6, 48 + a]), lake(5, [44.4, 48 + a], [60, 47 + a], [75, 43 + a]), wood(5, [6, 22], [14, 26]), wood(4.5, [75, 20], [68, 26]), ridge(4.2, [-3, 74], [4, 80]), wood(4.5, [75, 72], [69, 78])],
      gates: [[36, 0, 0, 1]],
      crossings: [[36, 48 + a, 8.6, 10.8]],
    }
  },
}

function lineDistance(pts: number[][], x: number, z: number) {
  let best = Infinity
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)]
    const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz
    const t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1) : 0
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
/** Distance to one shape's edge; its outline wanders a little so that no shore is a straight line. */
export function shapeDistance(s: Shape, x: number, z: number, seed: number) {
  const d = lineDistance(s.pts, x, z)
  return d - s.r - (d < s.r + 4 ? (noise2(x * .22 + 40, z * .22 + 40, seed) - .5) * Math.min(2.4, s.r * .4) : 0)
}

/** How far inside the deck of a causeway a point is; less than nothing beside it. Water ends where a deck begins. */
export function onDeck(crossings: readonly Crossing[], x: number, z: number, wider = 0) {
  let d = -99
  for (const c of crossings) d = Math.max(d, Math.min(c.w / 2 + wider - Math.abs(x - c.x), c.len / 2 + 1.2 - Math.abs(z - c.z)))
  return d
}

export function buildMap(spec: MapSpec): BattleMap {
  const w = spec.w ?? 72, h = spec.h ?? 104, kx = w / 72, kz = h / 104
  const rng = new Rng(spec.seed * 7919 + 17)
  const plan = PLANS[spec.topology](rng)
  const fx = (x: number) => (spec.mirror ? w - x * kx : x * kx)
  const shapes = plan.shapes.map(s => ({ ...s, r: s.r * Math.min(kx, kz), pts: s.pts.map(([x, z]) => [fx(x), z * kz]) }))
  const gates = plan.gates.slice(0, spec.gates ?? plan.gates.length).map(([x, z, dx, dz]) => ({ x: fx(x), z: z * kz, dx: spec.mirror ? -dx : dx, dz }))
  const core = { x: fx(plan.core?.[0] ?? 36), z: h - 13 }
  const crossings = (plan.crossings ?? []).map(([x, z, cw, len]) => ({ x: fx(x), z: z * kz, w: cw, len, dx: 0, dz: 1 }))
  // A few extra copses and boulders where they leave a wide berth to everything else.
  const spare = (x: number, z: number) => Math.min(...shapes.map(s => shapeDistance(s, x, z, spec.seed)), Math.hypot(x - core.x, z - core.z) - 8, ...gates.map(g => Math.hypot(x - g.x, z - g.z) - 7))
  for (let k = 0, placed = 0; k < 60 && placed < 3; k++) {
    const x = rng.range(5, w - 5), z = rng.range(12, h - 8), r = rng.range(2.1, 3)
    if (spare(x, z) < r + 9.5) continue
    shapes.push({ kind: rng.next() < .55 ? 'wood' : 'ridge', r, pts: [[x - 1, z], [x + 1, z + rng.range(-1, 1)]] })
    placed++
  }
  const open = (x: number, z: number) => gates.some(g => g.dx && (g.dx > 0 ? x < 6 : x > w - 6) && Math.abs(z - g.z) < 8)
  const ground = new Ground(w, h, (x, z) => {
    let d = Math.min(open(x, z) ? 9 : Math.min(x, w - x) + 1.2, h + 1 - z)
    const deck = onDeck(crossings, x, z)
    for (const s of shapes) { const e = shapeDistance(s, x, z, spec.seed); d = Math.min(d, s.kind === 'lake' ? Math.max(e, deck) : e) }
    return d
  })
  const field = new FlowField(w, h)
  field.run(ground.cost(0), coreCells(ground, core))
  const roads = gates.map(g => layRoute(ground, field, g.x - g.dx * 2, g.z - g.dz * 2, 0, { end: core }))
  return { spec, w, h, biome: spec.biome, shapes, gates, crossings, hurdles: layHurdles(ground, roads, shapes, crossings, spec.seed, rng), core, ground, roads, trails: blazeTrails(ground, field, gates, roads, core) }
}
/** Raiders come in where open ground reaches the side of the map: on each side at the spot whose way to the core has least to do with the roads. */
function blazeTrails(ground: Ground, field: FlowField, gates: Gate[], roads: Route[], core: Point): Trail[] {
  const { w, h } = ground, out: Trail[] = []
  for (const dx of [1, -1]) {
    const x = dx > 0 ? 0 : w
    let best: Trail | null = null, least = Infinity
    for (let z = Math.round(h * .28); z < h * .66; z += 2) {
      if (gates.some(g => Math.abs(g.x - x) < 8 && Math.abs(g.z - z) < 18)) continue
      // Room for eight abreast, as far as the edge of the map itself allows.
      if ([1, 2.5, 4, 5.5, 7, 8.5].some(d => [-3.5, 0, 3.5].some(k => ground.clearAt(x + dx * d, z + k) < Math.min(d + 1.2, 3.2) - .05))) continue
      const road = layRoute(ground, field, x - dx * 2, z, 0, { end: core }), own = road.n - 14
      if (own < 22) continue
      let shared = 0
      for (let i = 0; i < own; i++) if (roads.some(r => nearestOn(r, road.x[i], road.z[i]).distance < 6)) shared++
      const cost = shared / own * 40 + Math.abs(road.n - 58) * .3
      if (cost < least) { least = cost; best = { x, z, dx, dz: 0, road } }
    }
    if (best) out.push(best)
  }
  return out
}
/** The cells the horde runs to. */
export function coreCells(ground: Ground, core: Point) {
  const out: number[] = []
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, z) < 2.6) out.push(ground.cell(core.x + x, core.z + z))
  return out
}

/** Puts low hurdles across the road where it is straight and hemmed in, tied to whatever stands on both sides. */
function layHurdles(ground: Ground, roads: Route[], shapes: Shape[], crossings: Crossing[], seed: number, rng: Rng): Hurdle[] {
  const out: Hurdle[] = []
  const nearest = (x: number, z: number) => shapes.reduce<{ s: Shape | null; d: number }>((b, s) => { const d = shapeDistance(s, x, z, seed); return d < b.d ? { s, d } : b }, { s: null, d: 3 }).s
  for (const road of roads) {
    let last = -20
    for (let i = 12; i < road.n - 24; i += 2) {
      if (i - last < 22) continue
      const x = road.x[i], z = road.z[i]
      let dx = road.x[i + 4] - road.x[i - 4], dz = road.z[i + 4] - road.z[i - 4]
      const l = Math.hypot(dx, dz)
      if (l < 7.6) continue
      dx /= l; dz /= l
      if (crossings.some(c => Math.abs(x - c.x) < c.w / 2 + 3 && Math.abs(z - c.z) < c.len / 2 + 3)) continue
      const reach = (sx: number, sz: number) => { let d = 0; while (d < 14 && ground.inside(x + sx * d, z + sz * d) && ground.clearAt(x + sx * d, z + sz * d) > .1) d += .4; return d }
      const a = reach(-dz, dx), b = reach(dz, -dx)
      if (a + b > 19 || a + b < 8 || a > 13.5 || b > 13.5) continue
      const x1 = x - dz * a, z1 = z + dx * a, x2 = x + dz * b, z2 = z - dx * b
      if (out.some(o => Math.hypot((o.x1 + o.x2) / 2 - x, (o.z1 + o.z2) / 2 - z) < 14)) { last = i; continue }
      const sa = nearest(x1, z1), sb = nearest(x2, z2)
      const kind: Hurdle['kind'] = sa?.kind === 'lake' || sb?.kind === 'lake' ? 'brook' : sa?.kind === 'wood' || sb?.kind === 'wood' ? 'log' : 'fence'
      out.push({ kind, x1, z1, x2, z2, half: kind === 'brook' ? .8 : .35, lift: kind === 'brook' ? .85 : rng.range(.8, .95) })
      last = i
    }
  }
  return out.slice(0, 5)
}

/** How high a runner is in its leap at each half metre of the map. */
export function liftGrid(map: BattleMap) {
  const sw = map.w * 2 + 1, sh = map.h * 2 + 1, out = new Float32Array(sw * sh)
  for (const o of map.hurdles) {
    const dx = o.x2 - o.x1, dz = o.z2 - o.z1, l = Math.hypot(dx, dz) || 1, cx = dx / l, cz = dz / l, span = o.half + 1.35
    const x0 = Math.max(0, Math.floor((Math.min(o.x1, o.x2) - span) * 2)), x1 = Math.min(sw - 1, Math.ceil((Math.max(o.x1, o.x2) + span) * 2))
    const z0 = Math.max(0, Math.floor((Math.min(o.z1, o.z2) - span) * 2)), z1 = Math.min(sh - 1, Math.ceil((Math.max(o.z1, o.z2) + span) * 2))
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const px = i / 2 - o.x1, pz = j / 2 - o.z1, u = px * cx + pz * cz, v = Math.abs(-px * cz + pz * cx)
      if (u < -.6 || u > l + .6 || v > span) continue
      out[j * sw + i] = Math.max(out[j * sw + i], o.lift * (1 - (v / span) ** 2))
    }
  }
  return out
}

/** Narrowest free width along a road, for checking a new map. */
export function narrowest(map: BattleMap, road: Route) {
  let best = Infinity
  for (let i = 3; i < road.n - 6; i++) {
    let dx = road.x[i + 1] - road.x[i - 1], dz = road.z[i + 1] - road.z[i - 1]
    const l = Math.hypot(dx, dz) || 1
    dx /= l; dz /= l
    let d = 0
    for (const s of [-1, 1]) for (let k = 0; k < 14; k += .4) { if (!map.ground.inside(road.x[i] - dz * s * k, road.z[i] + dx * s * k) || map.ground.clearAt(road.x[i] - dz * s * k, road.z[i] + dx * s * k) < 0) break; d += .4 }
    best = Math.min(best, d)
  }
  return best
}
