import { distanceToPaths, distanceToSegment, PAD_RADIUS, ROAD_HALF, seeded } from './geo'
import { CASTLE_SETBACKS, castleFootprint, planScene, type RiversidePlan, type SceneStyle, type Site } from './scenery'
import type { Route } from './routeAtlas'
import type { Biome, Cave, Detour, MapDef, Point, TowerKind, TownWall, WallGate } from './types'

export { distanceToPaths, distanceToSegment, PAD_RADIUS, ROAD_HALF, seeded } from './geo'
export { HARVEST, harvestGold } from './scenery'

type Template = { name: string; paths: [number, number][][] }
// Normalised control points, x to the right and z towards the camera. Every
// path of a template ends at the same castle gate, coming in within a few
// degrees of the first path's last stretch, which sets the way the castle faces:
// a road that cut in from the side would leave no room for the larger castles.
const TEMPLATES: Template[] = [
  { name: 'serpent', paths: [[[.02, .2], [.34, .17], [.5, .36], [.36, .56], [.18, .68], [.3, .87], [.62, .86], [.76, .62], [.93, .5]]] },
  { name: 'fork', paths: [
    [[.02, .5], [.14, .5], [.24, .32], [.16, .16], [.32, .1], [.46, .26], [.6, .12], [.72, .22], [.8, .44], [.93, .5]],
    [[.02, .5], [.14, .5], [.24, .68], [.16, .84], [.32, .9], [.46, .74], [.6, .88], [.72, .78], [.8, .56], [.93, .5]]] },
  { name: 'hook', paths: [[[.14, .02], [.17, .44], [.33, .78], [.6, .82], [.73, .52], [.6, .26], [.8, .14], [.93, .34]]] },
  { name: 'twin', paths: [
    [[.02, .14], [.2, .12], [.32, .26], [.22, .38], [.4, .4], [.52, .22], [.66, .26], [.72, .5], [.93, .5]],
    [[.02, .86], [.2, .88], [.32, .74], [.22, .62], [.4, .6], [.52, .78], [.66, .74], [.72, .5], [.93, .5]]] },
  { name: 'zigzag', paths: [[[.02, .14], [.24, .15], [.3, .5], [.13, .8], [.44, .86], [.56, .5], [.5, .17], [.8, .2], [.88, .56], [.93, .78]]] },
  { name: 'cross', paths: [
    [[.02, .22], [.48, .3], [.56, .72], [.92, .8]],
    [[.26, .98], [.38, .56], [.7, .44], [.92, .8]]] },
  { name: 'spiral', paths: [[[.02, .1], [.84, .12], [.9, .84], [.16, .88], [.15, .34], [.68, .32], [.7, .64], [.42, .64], [.44, .5]]] },
  { name: 'triad', paths: [
    [[.02, .5], [.1, .5], [.18, .36], [.28, .34], [.34, .5], [.42, .62], [.52, .6], [.62, .5], [.76, .5], [.93, .5]],
    [[.3, .02], [.28, .14], [.44, .16], [.56, .08], [.68, .16], [.72, .34], [.76, .5], [.93, .5]],
    [[.3, .98], [.28, .86], [.44, .84], [.56, .92], [.68, .84], [.72, .66], [.76, .5], [.93, .5]]] },
  { name: 'loop', paths: [[[.02, .76], [.38, .76], [.62, .56], [.52, .24], [.3, .32], [.37, .6], [.7, .82], [.93, .6]]] },
  { name: 'hairpin', paths: [[[.08, .02], [.11, .8], [.29, .86], [.33, .2], [.51, .14], [.55, .82], [.73, .86], [.76, .26], [.93, .22]]] },
  { name: 'pincer', paths: [
    [[.16, .02], [.12, .22], [.28, .32], [.42, .14], [.58, .16], [.62, .36], [.74, .5], [.93, .5]],
    [[.16, .98], [.12, .78], [.28, .68], [.42, .86], [.58, .84], [.62, .64], [.74, .5], [.93, .5]]] },
  { name: 'longway', paths: [[[.02, .86], [.2, .9], [.12, .5], [.2, .12], [.55, .1], [.82, .14], [.86, .44], [.56, .5], [.6, .78], [.93, .8]]] },
  // Harder layouts for later levels: crossing roads, branches, three or four routes and long mountain roads.
  { name: 'braid', paths: [
    [[.02, .22], [.2, .24], [.36, .62], [.54, .7], [.7, .36], [.82, .34], [.93, .5]],
    [[.02, .78], [.2, .76], [.36, .38], [.54, .3], [.7, .64], [.82, .66], [.93, .5]]] },
  { name: 'delta', paths: [
    [[.02, .5], [.16, .5], [.26, .4], [.38, .58], [.5, .42], [.62, .58], [.7, .52], [.8, .5], [.93, .5]],
    [[.02, .5], [.16, .5], [.22, .3], [.34, .14], [.5, .22], [.62, .1], [.74, .2], [.8, .42], [.93, .5]],
    [[.02, .5], [.16, .5], [.22, .7], [.34, .86], [.5, .78], [.62, .9], [.74, .8], [.8, .58], [.93, .5]]] },
  { name: 'switchback', paths: [[[.04, .04], [.06, .28], [.42, .3], [.46, .08], [.82, .1], [.86, .42], [.52, .5], [.14, .52], [.1, .78], [.46, .88], [.72, .74], [.93, .8]]] },
  { name: 'twinfork', paths: [
    [[.02, .2], [.16, .2], [.26, .32], [.4, .28], [.5, .4], [.62, .32], [.72, .44], [.82, .5], [.93, .5]],
    [[.02, .8], [.16, .8], [.26, .68], [.4, .72], [.5, .6], [.62, .68], [.72, .56], [.82, .5], [.93, .5]],
    [[.02, .2], [.16, .2], [.24, .08], [.4, .06], [.5, .18], [.64, .08], [.76, .16], [.8, .42], [.93, .5]],
    [[.02, .8], [.16, .8], [.24, .92], [.4, .94], [.5, .82], [.64, .92], [.76, .84], [.8, .58], [.93, .5]]] },
  { name: 'maze', paths: [[[.02, .1], [.82, .1], [.9, .26], [.8, .42], [.2, .42], [.1, .58], [.2, .74], [.8, .74], [.93, .88]]] },
  { name: 'ladder', paths: [
    [[.3, .02], [.32, .2], [.24, .4], [.36, .54], [.5, .44], [.62, .58], [.76, .52], [.93, .5]],
    [[.02, .2], [.16, .14], [.26, .26], [.4, .12], [.54, .22], [.66, .14], [.76, .26], [.8, .44], [.93, .5]],
    [[.02, .8], [.16, .86], [.26, .74], [.4, .88], [.54, .78], [.66, .86], [.76, .74], [.8, .56], [.93, .5]]] },
  { name: 'knot', paths: [[[.02, .2], [.4, .2], [.6, .6], [.75, .82], [.88, .6], [.78, .34], [.55, .42], [.36, .74], [.6, .93], [.93, .85]]] },
  { name: 'trident', paths: [
    [[.02, .5], [.14, .5], [.2, .4], [.32, .42], [.4, .6], [.52, .62], [.6, .5], [.76, .5], [.93, .5]],
    [[.3, .02], [.26, .16], [.38, .22], [.5, .12], [.62, .2], [.72, .26], [.8, .42], [.93, .5]],
    [[.3, .98], [.26, .84], [.38, .78], [.5, .88], [.62, .8], [.72, .74], [.8, .58], [.93, .5]]] },
  { name: 'gauntlet', paths: [
    [[.02, .06], [.32, .08], [.36, .24], [.14, .3], [.16, .38], [.52, .36], [.74, .42], [.93, .5]],
    [[.02, .94], [.32, .92], [.36, .76], [.14, .7], [.16, .62], [.52, .64], [.74, .58], [.93, .5]]] },
]
export const TEMPLATE_COUNT = TEMPLATES.length
export const TEMPLATE_PATHS = TEMPLATES.map(t => t.paths.length)

function catmull(points: Point[], step = .4): Point[] {
  const out: Point[] = []
  const pts = [points[0], ...points, points[points.length - 1]]
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]]
    for (let k = 0; k < 12; k++) {
      const t = k / 12, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) })
    }
  }
  out.push(points[points.length - 1])
  // Resample by arc length so movement and road meshes use even steps.
  const even: Point[] = [out[0]]
  let carry = 0
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i]
    let seg = Math.hypot(b.x - a.x, b.z - a.z)
    let start = 0
    while (carry + seg - start >= step) {
      const need = step - carry
      start += need
      const t = start / seg
      even.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
      carry = 0
    }
    carry += seg - start
  }
  const last = points[points.length - 1]
  if (Math.hypot(even[even.length - 1].x - last.x, even[even.length - 1].z - last.z) > .05) even.push(last)
  return even
}

export interface MapRequest {
  routes?: Route[]
  level: number; template: number; mirrorX: boolean; mirrorZ: boolean; biome: Biome; pads: number; seed: number
  /** Sealed caves whose routes open mid-level, earthquake detours and pre-built neutral towers. */
  caves?: number; detours?: number; neutral?: number
  /** Pads that start ruined, pads engineers raise mid-level, and pads a sinkhole swallows mid-level. */
  ruins?: number; raise?: number; sink?: number
  /** The picture: the site's recipe and what the chapter adds to it. */
  site: Site; style?: SceneStyle
  /** What only this map has: a key of WONDERS. */
  wonder?: number
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
/** Distance from p to the routes, skipping indices lo..hi of route skip. */
function clearance(p: Point, routes: Point[][], skip = -1, lo = 0, hi = -1) {
  let best = Infinity
  routes.forEach((path, r) => {
    for (let i = 1; i < path.length; i++) {
      if (r === skip && i >= lo && i - 1 <= hi) continue
      best = Math.min(best, distanceToSegment(p, path[i - 1], path[i]))
    }
  })
  return best
}

/** Builds a bypass for one stretch of a road; the earthquake closes the old stretch. */
function makeDetour(rng: () => number, base: Point[][], width: number, height: number, castle: Point, starts: Point[], tight: boolean) {
  const order = base.map((p, i) => ({ i, len: pathLength(p) })).sort((a, b) => b.len - a.len)
  for (const { i: b } of order) {
    const route = base[b]
    const n = route.length
    for (let attempt = 0; attempt < (tight ? 180 : 40); attempt++) {
      // Folded mountain roads sometimes only leave room for a short bypass.
      // Preserve all clearance checks and try shorter sections in that case.
      const f0 = .18 + rng() * .3, span = attempt < 40 ? .18 + rng() * .2 : .085 + rng() * .13
      const from = Math.floor(n * f0), to = Math.min(n - 10, Math.floor(n * (f0 + span)))
      if (to - from < 14) continue
      const a = route[from], c = route[to]
      const chord = norm(c.x - a.x, c.z - a.z)
      const amount = (4.6 + rng() * 3.4) * (rng() < .5 ? 1 : -1)
      const p1 = route[from + Math.floor((to - from) / 3)], p2 = route[from + Math.floor((to - from) * 2 / 3)]
      const bulge = (p: Point) => ({ x: p.x - chord.z * amount, z: p.z + chord.x * amount })
      const mid = catmull([a, bulge(p1), bulge(p2), c])
      let ok = mid.length >= 10
      for (let k = 1; ok && k < mid.length - 1; k++) {
        const p = mid[k]
        if (p.x < 1.8 || p.x > width - 1.8 || p.z < 1.8 || p.z > height - 1.8) { ok = false; break }
        // Where the bypass leaves and rejoins the road it naturally runs close to it.
        if (dist(p, a) < 5 || dist(p, c) < 5) continue
        if (clearance(p, base, b, from - 4, to + 4) < 2 * ROAD_HALF + 1.4) ok = false
        else if (clearance(p, [route.slice(from, to + 1)]) < 2 * ROAD_HALF + 1.2) ok = false
        else if (dist(p, castle) < 5.5 || starts.some(st => dist(st, p) < 4)) ok = false
      }
      if (!ok) continue
      const path = [...route.slice(0, from), ...mid, ...route.slice(to + 1)]
      return { path, base: b, from, to, altTo: from + mid.length - 1 }
    }
  }
  return null
}

/** Finds a cave mouth near the edge of the map and a short route from it to a road. */
function makeCave(rng: () => number, base: Point[][], all: Point[][], width: number, height: number, castle: Point, starts: Point[], others: Point[]) {
  for (let attempt = 0; attempt < 240; attempt++) {
    // Later attempts accept spots a little closer to the roads and farther from the edge.
    const relax = attempt >= 120
    const side = Math.floor(rng() * 4), t = .1 + rng() * .8, inset = 2.4 + rng() * (relax ? 5 : 2.4)
    const [x, z, fx, fz] = side === 0 ? [t * width, inset, 0, 1] : side === 1 ? [t * width, height - inset, 0, -1]
      : side === 2 ? [inset, t * height, 1, 0] : [width - inset, t * height, -1, 0]
    const mouth = { x, z }
    if (distanceToPaths(mouth, all) < (relax ? 5.2 : 6.5) || dist(mouth, castle) < (relax ? 11 : 13)) continue
    if (starts.some(st => dist(st, mouth) < 7) || others.some(o => dist(o, mouth) < 10)) continue
    let best: { b: number; k: number; score: number } | null = null
    base.forEach((route, b) => {
      for (let k = Math.floor(route.length * (relax ? .18 : .25)); k < route.length * (relax ? .7 : .62); k += 3) {
        const p = route[k], d = dist(p, mouth)
        if (d < 6 || d > (relax ? 20 : 17)) continue
        const ahead = ((p.x - x) * fx + (p.z - z) * fz) / d
        if (ahead < (relax ? .15 : .35)) continue
        const score = ahead * 2 - Math.abs(d - 10) * .15 + rng() * .5
        if (!best || score > best.score) best = { b, k, score }
      }
    })
    if (!best) continue
    const pick = best as { b: number; k: number; score: number }
    const route = base[pick.b], join = route[pick.k]
    const lead = { x: x + fx * 2.4, z: z + fz * 2.4 }
    const bend = { x: (lead.x + join.x) / 2 + (rng() - .5) * 2, z: (lead.z + join.z) / 2 + (rng() - .5) * 2 }
    const link = catmull([mouth, lead, bend, join])
    let ok = true
    for (let k = 0; ok && k < link.length; k++) {
      const p = link[k]
      if (p.x < 1.2 || p.x > width - 1.2 || p.z < 1.2 || p.z > height - 1.2) ok = false
      else if (dist(p, join) < 5) continue
      else if (distanceToPaths(p, all) < 2 * ROAD_HALF + 1.2 || dist(p, castle) < 5) ok = false
    }
    if (!ok) continue
    return { cave: { x: round(x), z: round(z), rot: Math.atan2(fx, fz), join: link.length - 1 }, path: [...link, ...route.slice(pick.k + 1)] }
  }
  return null
}

// Legacy saves and procedural maps rely on the original sequence of random draws.
function templateControls(template: number, mirrorX: boolean, mirrorZ: boolean, width: number, height: number, rng: () => number) {
  const tpl = TEMPLATES[template % TEMPLATES.length]
  // Shared control points (the same gate and merge points) receive the same jitter.
  const jitter = new Map<string, [number, number]>()
  return tpl.paths.map(path => path.map(([x, z], i) => {
    const key = x + ',' + z
    let offset = jitter.get(key)
    if (!offset) {
      const edge = i === 0 || i === path.length - 1
      offset = edge ? [0, 0] : [(rng() - .5) * .07, (rng() - .5) * .07]
      jitter.set(key, offset)
    }
    let nx = Math.min(.96, Math.max(.02, x + offset[0])), nz = Math.min(.98, Math.max(.02, z + offset[1]))
    if (mirrorX) nx = 1 - nx
    if (mirrorZ) nz = 1 - nz
    return { x: nx * width, z: nz * height }
  }))
}

export function buildMap({ level, template, routes, mirrorX, mirrorZ, biome, pads: padCount, seed, caves: caveCount = 0, detours: detourCount = 0,
  neutral: neutralCount = 0, ruins = 0, raise = 0, sink = 0, site, style, wonder }: MapRequest): MapDef {
  const rng = seeded(seed)
  const width = 46 + Math.round(rng() * 4), height = 30 + Math.round(rng() * 3)
  const controls = routes
    ? routes.map(path => path.map(([x, z]) => ({ x: width * x / 100, z: height * z / 100 })))
    : templateControls(template, mirrorX, mirrorZ, width, height, rng)
  const paths = controls.map(c => catmull(c))
  const gate = paths[0][paths[0].length - 1]
  const before = paths[0][paths[0].length - 4] ?? paths[0][0]
  const dir = norm(gate.x - before.x, gate.z - before.z)
  const castle = { x: gate.x + dir.x * 1.7, z: gate.z + dir.z * 1.7, rot: Math.atan2(-dir.x, -dir.z) }
  const starts = paths.map(path => path[0])
  const lanes = paths.length

  // Map events add routes after the template roads: earthquake detours first, then cave routes.
  const all = [...paths]
  const hidden: number[] = []
  const detours: Detour[] = []
  const caves: Cave[] = []
  for (let d = 0; d < detourCount; d++) {
    const made = makeDetour(rng, paths, width, height, castle, starts, !!routes)
    if (!made) break
    all.push(made.path)
    hidden.push(all.length - 1)
    detours.push({ base: made.base, alt: all.length - 1, from: made.from, to: made.to, altTo: made.altTo, rise: [], collapse: [] })
  }
  for (let c = 0; c < caveCount; c++) {
    const made = makeCave(rng, paths, all, width, height, castle, starts, caves)
    if (!made) break
    all.push(made.path)
    hidden.push(all.length - 1)
    caves.push({ ...made.cave, path: all.length - 1 })
  }
  const entrances = [...starts, ...caves]

  // Chapter terrain that shapes the layout comes before the pads: a river along one road, the town wall round the outer town.
  const features = style?.features ?? []
  const hiddenStretches = [...detours.map(d => all[d.alt].slice(d.from, d.altTo + 1)), ...caves.map(c => all[c.path].slice(0, c.join + 1))]
  const riverside = features.includes('river')
    ? planRiverside(seeded(seed ^ 0x2f71), paths, lanes, all, hiddenStretches, width, height, castle, entrances) : null
  const wall = features.includes('wall') ? planTownWall(all, hidden, width, height, castle, entrances) : null
  // The chapter's castle keeps its ground; a great gate needs a sideways gate for its wall, so elsewhere it becomes a citadel.
  const castleWanted = style?.castle === 'greatgate' && Math.abs(Math.sin(castle.rot)) <= .7 ? 'citadel' : style?.castle
  const yards = castleWanted && castleWanted !== 'keep' ? CASTLE_SETBACKS.map(s => castleFootprint(castleWanted, castle, s)) : []
  const inYard = (p: Point) => yards.some(yard => {
    const dx = p.x - yard.x, dz = p.z - yard.z
    const lx = dx * Math.cos(yard.rot) - dz * Math.sin(yard.rot), lz = dx * Math.sin(yard.rot) + dz * Math.cos(yard.rot)
    return Math.hypot(Math.max(0, Math.abs(lx) - yard.hw), Math.max(0, Math.abs(lz) - yard.hd)) < PAD_RADIUS + .6
  })
  const reserved = (p: Point) => inYard(p) ||
    (!!riverside && (distanceToPaths(p, [riverside.points]) < riverside.half + PAD_RADIUS + .45
      || riverside.ponds.some(o => dist(p, o) < o.r + PAD_RADIUS + .5) || riverside.bridges.some(b => dist(p, b) < 4.2)))
    || (!!wall && (Math.abs(dist(p, wall) - wall.r) < 2.1 || wall.gates.some(g => dist(p, g) < 4.4 + (g.span ?? 0))))

  // Tower pads: close to the road, covering as much of it as possible.
  const samples = all.flatMap(path => path.filter((_, i) => i % 2 === 0))
  const candidates: { p: Point; score: number }[] = []
  for (let x = 2.2; x < width - 2.2; x += .75) {
    for (let z = 2.2; z < height - 2.2; z += .75) {
      const p = { x: x + (rng() - .5) * .3, z: z + (rng() - .5) * .3 }
      const d = distanceToPaths(p, all)
      if (d < ROAD_HALF + PAD_RADIUS + .3 || d > 4.3) continue
      if (Math.hypot(p.x - castle.x, p.z - castle.z) < 4.6) continue
      if (starts.some(s => Math.hypot(p.x - s.x, p.z - s.z) < 3.6)) continue
      if (caves.some(c => Math.hypot(p.x - c.x, p.z - c.z) < 4.2) || reserved(p)) continue
      let score = 0
      for (const s of samples) {
        const dist = Math.hypot(p.x - s.x, p.z - s.z)
        if (dist < 7) score += 1 - dist / 9
      }
      candidates.push({ p, score: score + rng() * 1.5 })
    }
  }
  candidates.sort((a, b) => b.score - a.score)
  const pads: Point[] = []
  const wanted = padCount + neutralCount
  for (const { p } of candidates) {
    if (pads.length >= wanted) break
    if (pads.every(q => Math.hypot(p.x - q.x, p.z - q.z) >= 3.05)) pads.push({ x: round(p.x), z: round(p.z) })
  }
  // Keep at least one pad near every entrance so early waves can be met.
  for (const s of entrances) {
    if (pads.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 11)) continue
    const near = candidates.find(({ p }) => Math.hypot(p.x - s.x, p.z - s.z) < 11 && pads.every(q => Math.hypot(p.x - q.x, p.z - q.z) >= 3.05))
    if (near) pads.push({ x: round(near.p.x), z: round(near.p.z) })
  }

  // Neutral towers take good but not the best pads, so the player still chooses the key spots.
  const neutral: { pad: number; kind: TowerKind }[] = []
  if (neutralCount) {
    const ranked = pads.map((pad, i) => ({ i, score: samples.filter(s => dist(s, pad) < 7).length })).sort((a, b) => b.score - a.score)
    const slots = [1, 4, 7, 2, 5]
    for (let k = 0; k < neutralCount && k < slots.length; k++) {
      const slot = ranked[Math.min(ranked.length - 1, slots[k])]
      if (slot && !neutral.some(nt => nt.pad === slot.i)) neutral.push({ pad: slot.i, kind: k % 2 === 0 ? 'sentinel' : 'watchtower' })
    }
  }

  // Pads that change during the level come from their own random stream, so the opening layout stays put.
  const extra = seeded(seed ^ 0x7ad5)
  const late: number[] = []
  const coverage = (p: Point, routes: Point[][]) => {
    let score = 0
    for (const path of routes) for (let i = 0; i < path.length; i += 2) {
      const d = dist(p, path[i])
      if (d < 7) score += 1 - d / 9
    }
    return score
  }
  const roomFor = (p: Point, gap = 3.05) => pads.every(q => dist(p, q) >= gap)
  const open = all.filter((_, i) => !hidden.includes(i))
  for (const d of detours) {
    // When the quake moves the road, new pads rise beside the new stretch...
    const stretch = all[d.alt].slice(d.from, d.altTo + 1)
    const after = all.filter((_, i) => i !== d.base && !caves.some(c => c.path === i))
    const spots: { p: Point; score: number }[] = []
    for (const q of stretch.filter((_, i) => i % 3 === 0)) {
      for (const side of [-1, 1]) {
        const k = stretch.indexOf(q), a = stretch[Math.max(0, k - 1)], b = stretch[Math.min(stretch.length - 1, k + 1)]
        const dir = norm(b.x - a.x, b.z - a.z), off = ROAD_HALF + PAD_RADIUS + .5 + extra() * 1.8
        const p = { x: q.x - dir.z * off * side, z: q.z + dir.x * off * side }
        if (p.x < 2 || p.z < 2 || p.x > width - 2 || p.z > height - 2) continue
        if (distanceToPaths(p, all) < ROAD_HALF + PAD_RADIUS + .3 || dist(p, castle) < 4.6) continue
        if (entrances.some(e => dist(p, e) < 4) || reserved(p)) continue
        spots.push({ p, score: coverage(p, [stretch]) + extra() })
      }
    }
    spots.sort((x, y) => y.score - x.score)
    for (const { p } of spots) {
      if (d.rise.length >= 2) break
      if (!roomFor(p, 2.75)) continue
      pads.push({ x: round(p.x), z: round(p.z) })
      late.push(pads.length - 1)
      d.rise.push(pads.length - 1)
    }
    // ...and pads that only watched the abandoned stretch crack apart.
    const old = all[d.base].slice(d.from, d.to + 1)
    pads.forEach((q, i) => {
      if (d.collapse.length >= 2 || late.includes(i) || neutral.some(nt => nt.pad === i)) return
      if (distanceToPaths(q, [old]) > ROAD_HALF + PAD_RADIUS + 2.2) return
      if (distanceToPaths(q, after) < ROAD_HALF + PAD_RADIUS + 3) return
      d.collapse.push(i)
    })
  }
  // Engineers raise pads at good spots the opening layout left free.
  const raised: number[] = []
  for (const { p } of candidates) {
    if (raised.length >= raise) break
    if (!roomFor(p) || distanceToPaths(p, open) > 4.3) continue
    pads.push({ x: round(p.x), z: round(p.z) })
    late.push(pads.length - 1)
    raised.push(pads.length - 1)
  }
  // Ruined pads and sinkholes take good but not the best pads, away from the first entrance.
  const ranked = pads.map((q, i) => ({ i, score: coverage(q, open) }))
    .filter(({ i }) => !late.includes(i) && !neutral.some(nt => nt.pad === i) && !detours.some(d => d.collapse.includes(i)))
    .sort((x, y) => y.score - x.score)
  const ruined: number[] = []
  const sunk: number[] = []
  for (let k = 2; k < ranked.length && ruined.length < ruins; k += 3) {
    const q = pads[ranked[k].i]
    if (starts.some(st => dist(st, q) < 9)) continue
    ruined.push(ranked[k].i)
  }
  for (let k = 3; k < ranked.length && sunk.length < sink; k += 3) {
    if (ruined.includes(ranked[k].i)) continue
    sunk.push(ranked[k].i)
  }

  // Scenery comes last, on its own random stream, so it never moves a road or a pad.
  const { decor, nodes, vignettes, entrances: ways, scene, reach, wonder: planned } = planScene({ level, biome, width, height, seed, paths: all, lanes, caves, detours, pads,
    castle, starts, riverside, wall, wonder }, site, style)
  const map: MapDef = { width, height, paths: all, lanes, hidden, castle, pads, decor, biome, nodes, vignettes, entrances: ways, caves, detours, neutral, scene,
    ruined, late, raise: raised, sink: sunk }
  if (reach) map.reach = reach
  if (wonder && planned) {
    // An ally's pad stays out of sight until he comes to stand on it.
    const first = pads.length
    for (const p of planned.pads) { pads.push(p); late.push(pads.length - 1) }
    map.wonder = { of: wonder, spots: planned.spots.map(s => (s.pad < 0 ? s : { ...s, pad: first + s.pad })) }
  }
  return map
}

/** A river beside one road for a stretch: it bends away to leave the battlefield at both ends, or ends in a pond where it cannot.
 * It is laid out with the roads, before the pads, so the pads keep clear of it and the road runs along its bank. */
function planRiverside(rng: () => number, paths: Point[][], lanes: number, all: Point[][], hidden: Point[][], width: number, height: number,
  castle: Point, entrances: Point[]): RiversidePlan | null {
  const half = .95, off = ROAD_HALF + .6 + half
  const inside = (p: Point, m: number) => p.x > m && p.x < width - m && p.z > m && p.z < height - m
  const kept = (p: Point) => dist(p, castle) >= 5 + half + .7 && entrances.every(e => dist(e, p) >= 3.4 + half + .6)
    && distanceToPaths(p, hidden) >= ROAD_HALF + half + .7
  // From the end of the stretch, turn away from the road and run until off the map.
  const leg = (from: Point, dir: Point, out: Point): Point[] | null => {
    const pts: Point[] = []
    let d = dir, p = from
    for (let s = 0; s < 110; s++) {
      const ang = Math.atan2(d.x * out.z - d.z * out.x, d.x * out.x + d.z * out.z), turn = Math.max(-.11, Math.min(.11, ang))
      const c = Math.cos(turn), sn = Math.sin(turn)
      d = { x: d.x * c - d.z * sn, z: d.x * sn + d.z * c }
      p = { x: p.x + d.x * .5, z: p.z + d.z * .5 }
      pts.push(p)
      if (!inside(p, -1.6)) return pts
      if (inside(p, .6) && !kept(p)) return null
    }
    return null
  }
  // Where a leg cannot leave the map the river ends in a pond, set a little further from the road than the river itself.
  const pond = (end: Point, t: Point, n: Point): Point & { r: number } | null => {
    const c = { x: end.x + t.x * 1.2 + n.x * 1.3, z: end.z + t.z * 1.2 + n.z * 1.3, r: 2.1 }
    return inside(c, c.r + .5) && kept(c) && distanceToPaths(c, all) >= ROAD_HALF + c.r + .45 ? c : null
  }
  let best: { plan: RiversidePlan; score: number } | null = null
  for (let r = 0; r < lanes; r++) {
    const road = paths[r]
    for (const side of [1, -1]) {
      const frame = (i: number) => {
        const a = road[Math.max(0, i - 3)], b = road[Math.min(road.length - 1, i + 3)], l = dist(a, b) || 1
        const t = { x: (b.x - a.x) / l, z: (b.z - a.z) / l }
        return { t, n: { x: -t.z * side, z: t.x * side } }
      }
      const q = road.map((p, i) => { const { n } = frame(i); return { x: p.x + n.x * off, z: p.z + n.z * off } })
      const ok = q.map(p => inside(p, .8) && kept(p) && distanceToPaths(p, all) >= off - .25)
      for (let i = 0; i < q.length;) {
        if (!ok[i]) { i++; continue }
        let j = i
        while (j + 1 < q.length && ok[j + 1]) j++
        const r0 = i, r1 = j
        i = j + 1
        // Shortening the stretch a little gives a leg room to bend away before it meets the castle or a gate.
        let found = false
        for (const trim0 of [0, 6, 14]) for (const trim1 of [0, 6, 14]) {
          const i0 = r0 + trim0, i1 = r1 - trim1
          if (found || i1 - i0 < 32) continue
          const f0 = frame(i0), f1 = frame(i1)
          const head = leg(q[i0], { x: -f0.t.x, z: -f0.t.z }, f0.n), tail = leg(q[i1], f1.t, f1.n)
          const ponds: (Point & { r: number })[] = []
          if (!head) { const p = pond(q[i0], { x: -f0.t.x, z: -f0.t.z }, f0.n); if (!p) continue; ponds.push(p) }
          if (!tail) { const p = pond(q[i1], f1.t, f1.n); if (!p) continue; ponds.push(p) }
          const points = [...(head ?? []).reverse(), ...q.slice(i0, i1 + 1), ...(tail ?? [])]
          const bridges = riverCrossings(points, paths.slice(0, lanes), half)
          if (!bridges) continue
          found = true
          const score = (i1 - i0) * .4 + (head ? 6 : 0) + (tail ? 6 : 0) - bridges.length * 1.5 + rng() * 4
          if (!best || score > best.score) best = { plan: { points, half, ponds, bridges }, score }
        }
      }
    }
  }
  return best?.plan ?? null
}
/** Where a river crosses the roads; null if it meets one at a slant or runs along one away from a crossing. */
function riverCrossings(pts: Point[], roads: Point[][], half: number): Point[] | null {
  const out: Point[] = []
  for (const road of roads) for (let i = 1; i < pts.length; i++) for (let j = 1; j < road.length; j++) {
    const a = pts[i - 1], b = pts[i], c = road[j - 1], d = road[j]
    const den = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x)
    if (Math.abs(den) < 1e-9) continue
    const t = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / den, u = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / den
    if (t < 0 || t > 1 || u < 0 || u > 1) continue
    const hit = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
    if (out.some(o => dist(o, hit) < 3)) continue
    const sin = Math.abs(den) / ((dist(a, b) * dist(c, d)) || 1)
    if (sin < .62) return null
    out.push(hit)
  }
  if (out.length > 3) return null
  for (const p of pts) if (distanceToPaths(p, roads) < ROAD_HALF + half + .25 && !out.some(c => dist(c, p) < 2 * half + 2.4)) return null
  return out
}
/** The town wall: a ring round the castle that every route crosses once, at a gatehouse (a breach for routes that open later),
 * as wide as the entrances allow so the outer town takes in a good part of the battlefield. Roads that reach the wall side by side
 * share one open gateway. */
function planTownWall(all: Point[][], hiddenRoutes: number[], width: number, height: number, castle: Point, entrances: Point[]): TownWall | null {
  for (let R = 21; R >= 11; R -= .5) {
    if (entrances.some(e => dist(e, castle) < R + 3.6)) continue
    const crossings: { at: number; p: Point; rot: number; hidden: boolean }[] = []
    const fits = all.every((path, pi) => {
      let count = 0
      for (let i = 1; i < path.length; i++) {
        const da = dist(path[i - 1], castle) - R, db = dist(path[i], castle) - R
        if ((da < 0) === (db < 0)) continue
        count++
        const t = da / (da - db)
        const p = { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t }
        const a = path[Math.max(0, i - 4)], b = path[Math.min(path.length - 1, i + 3)], l = dist(a, b) || 1
        const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l
        // Square enough to the wall for a gate, and inside the picture.
        if (Math.abs(dx * (p.x - castle.x) + dz * (p.z - castle.z)) / R < .62 || p.x < 2 || p.x > width - 2 || p.z < 2 || p.z > height - 2) return false
        // The passage runs along the road; the gate's face looks out of town.
        crossings.push({ at: Math.atan2(p.x - castle.x, p.z - castle.z), p, rot: Math.atan2(-dx, -dz), hidden: hiddenRoutes.includes(pi) })
      }
      return count === 1
    })
    if (!fits || !crossings.length) continue
    // Crossings closer than a gatehouse and its towers need become one gate; wrap round so the groups can start anywhere.
    crossings.sort((a, b) => a.at - b.at)
    const gap = (a: number, b: number) => ((b - a + Math.PI * 2) % (Math.PI * 2)) * R
    let start = 0
    for (let k = 0; k < crossings.length; k++) if (gap(crossings[(k + crossings.length - 1) % crossings.length].at, crossings[k].at) >= 7.4) { start = k; break }
    const groups: (typeof crossings)[] = []
    for (let k = 0; k < crossings.length; k++) {
      const c = crossings[(start + k) % crossings.length], g = groups[groups.length - 1]
      if (g && gap(g[g.length - 1].at, c.at) < 7.4) g.push(c)
      else groups.push([c])
    }
    if (groups.length > 1 && gap(groups[groups.length - 1].slice(-1)[0].at, groups[0][0].at) < 7.4) continue
    const gates: WallGate[] = []
    let ok = true
    for (const g of groups) {
      const width = gap(g[0].at, g[g.length - 1].at)
      const hidden = g.every(c => c.hidden)
      if (width < 1.8) {
        const c = g.find(c => !c.hidden) ?? g[0]
        const gate: WallGate = { x: round(c.p.x), z: round(c.p.z), rot: round(c.rot) }
        if (hidden) gate.breach = true
        gates.push(gate)
        continue
      }
      if (width > 9) { ok = false; break }
      const at = g[0].at + width / R / 2
      const p = { x: castle.x + Math.sin(at) * R, z: castle.z + Math.cos(at) * R }
      const gate: WallGate = { x: round(p.x), z: round(p.z), rot: round(at), span: round(width / 2 + ROAD_HALF + .5) }
      if (hidden) gate.breach = true
      gates.push(gate)
    }
    if (ok) return { x: round(castle.x), z: round(castle.z), r: R, gates }
  }
  return null
}


const round = (v: number) => Math.round(v * 100) / 100
function norm(x: number, z: number) {
  const l = Math.hypot(x, z) || 1
  return { x: x / l, z: z / l }
}

export function pathLength(path: Point[]) {
  let total = 0
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z)
  return total
}
