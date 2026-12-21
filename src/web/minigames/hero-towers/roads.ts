// How the 3D view lays each road: the width it is drawn at and what it is paved with, stretch by stretch.
// Purely for show: the simulation keeps its own road width (ROAD_HALF) and never reads this plan, so a road is drawn
// wider wherever the map leaves room beside it, narrows only where a pad, a building, water or a bridge stands close,
// and the levels play exactly as before.
import { distanceToSegment, edgeAt, PAD_RADIUS, ROAD_HALF, seeded } from './geo'
import { SIZE } from './scenery'
import type { Biome, MapDef, Point } from './types'

/** Road surfaces. Clay is dried mud broken into plates; planks are bridge decks and boardwalks. */
export type RoadKind = 'dirt' | 'gravel' | 'flagstone' | 'cobble' | 'mud' | 'clay' | 'rock' | 'planks' | 'sand' | 'snow'
  | 'basalt' | 'crystal' | 'slate'
export const ROAD_KINDS: RoadKind[] = ['dirt', 'gravel', 'flagstone', 'cobble', 'mud', 'clay', 'rock', 'planks', 'sand', 'snow',
  'basalt', 'crystal', 'slate']
/** Surfaces laid in stone, which get a kerb along both edges. */
export const PAVED = new Set<RoadKind>(['flagstone', 'cobble', 'basalt', 'crystal', 'slate'])

/** Half width of the drawn surface where nothing stands in the way, and of the darker shoulder outside it. */
export const ROAD_WIDE = 1.85
export const ROAD_SHOULDER = .2
/** Inner face of a bridge parapet in the model, which the view stretches to fit the road. */
export const BRIDGE_INNER = 1.48
/** Half width of a plank walkway's deck in the model. */
export const DECK_HALF = 1.4

/** Each landscape's road surfaces and how often each comes up. */
const MIX: Record<Biome, [RoadKind, number][]> = {
  meadow: [['dirt', 3], ['flagstone', 2.2], ['gravel', 1.2], ['cobble', .8], ['mud', .7]],
  desert: [['sand', 3], ['clay', 2.2], ['flagstone', 1.6], ['rock', 1.2]],
  snow: [['snow', 3], ['flagstone', 1.6], ['rock', 1.5], ['gravel', .8]],
  swamp: [['mud', 3], ['planks', 2.2], ['dirt', 1.2], ['flagstone', .7]],
  volcano: [['basalt', 2.6], ['rock', 2], ['clay', 1.5], ['gravel', 1]],
  shadow: [['slate', 2.6], ['gravel', 1.5], ['rock', 1.2], ['flagstone', 1]],
  crystal: [['crystal', 2.6], ['rock', 1.5], ['flagstone', 1.2], ['gravel', 1]],
  storm: [['dirt', 2], ['mud', 2], ['flagstone', 1.6], ['cobble', 1.4]],
}
/** The paving of the last stretch before the castle and of the town's streets. */
const PAVING: Record<Biome, [RoadKind, RoadKind]> = {
  meadow: ['cobble', 'flagstone'], desert: ['flagstone', 'cobble'], snow: ['flagstone', 'cobble'], swamp: ['flagstone', 'planks'],
  volcano: ['basalt', 'flagstone'], shadow: ['slate', 'cobble'], crystal: ['crystal', 'flagstone'], storm: ['cobble', 'flagstone'],
}
/** Models that stand on or right beside the road and so do not narrow it. */
const ON_ROAD = new Set(['plankway', 'gatehouse', 'wallbreach'])
/** Small posts beside the road that step out to the edge of the wider surface. */
const KERBSIDE = new Set(['lamp', 'spiritlamp', 'signpost', 'flag'])
const URBAN = new Set(['townhouse', 'rowhouse', 'citytower', 'belltower', 'cathedral', 'fountain', 'stall'])
/** The town gate leaves this much room between its towers' doors. */
const GATE_HALF = 1.55
const APPROACH = 6.5

export interface RoadPlan {
  path: number
  /** First and last sample drawn: bypasses and cave tunnels share the rest of their route with an older road. */
  from: number
  to: number
  /** Samples that end in a round cap: where a road comes in from the edge and where it meets the castle. */
  caps: number[]
  /** Arc length at each sample of the whole route. */
  along: number[]
  /** Half width of the drawn surface at each sample, the shoulder not included. */
  half: number[]
  kind: RoadKind[]
  /** Samples lying on a road drawn earlier, which leaves its surface details to that one. */
  shared: boolean[]
}
export interface RoadLayout {
  roads: RoadPlan[]
  /** Inner faces of each bridge's parapets from the road's middle, in scene.bridges order. */
  bridges: number[]
  /** Half width of each plank walkway's deck, by decor index. */
  decks: Map<number, number>
  /** Lamps and signposts set out beside the wider road: decor index to new position. */
  kerbside: Map<number, Point>
}

const hyp = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
function polylineDistance(p: Point, pts: Point[]) {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) best = Math.min(best, distanceToSegment(p, pts[i - 1], pts[i]))
  return best
}
function polygonDistance(p: Point, pts: Point[]) {
  let best = Infinity, inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j]
    best = Math.min(best, distanceToSegment(p, a, b))
    if ((a.z > p.z) !== (b.z > p.z) && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside ? -best : best
}
function pick<T>(rng: () => number, list: [T, number][], not?: T): T {
  const pool = list.filter(([k]) => k !== not)
  let r = rng() * pool.reduce((t, [, w]) => t + w, 0)
  for (const [k, w] of pool) if ((r -= w) <= 0) return k
  return pool[pool.length - 1][0]
}
/** Where a bridge sits: the stretch of road along its axis, and how far a point lies along and to the side of it. */
function bridgeFrame(b: { x: number; z: number; rot: number }, p: Point) {
  const ax = Math.sin(b.rot), az = Math.cos(b.rot)
  return { along: (p.x - b.x) * ax + (p.z - b.z) * az, side: Math.abs((p.x - b.x) * az - (p.z - b.z) * ax) }
}

/** The drawn stretch of each route, as the view has always drawn it. */
function stretch(map: MapDef, i: number) {
  const n = map.paths[i].length
  const cave = map.caves.find(c => c.path === i)
  const detour = map.detours.find(d => d.alt === i)
  if (cave) return { from: 0, to: Math.min(n - 1, cave.join + 1), caps: [0] }
  if (detour) return { from: Math.max(0, detour.from - 1), to: Math.min(n - 1, detour.altTo + 1), caps: [] }
  return { from: 0, to: n - 1, caps: [0, n - 1] }
}

export function planRoads(map: MapDef): RoadLayout {
  const { scene, pads, decor, biome } = map
  const bridges = scene.bridges.map(b => {
    // The parapets stretch apart as far as the road is drawn, unless a pad stands close beside the bridge.
    let center = ROAD_WIDE + .05 + .14
    for (const q of pads) {
      const f = bridgeFrame(b, q)
      if (Math.abs(f.along) > b.length / 2 + .5 + PAD_RADIUS) continue
      center = Math.min(center, f.side - PAD_RADIUS - .1 - .3)
    }
    return Math.max(BRIDGE_INNER, center - .14)
  })
  const onBridge = (p: Point) => scene.bridges.findIndex(b => {
    const f = bridgeFrame(b, p)
    return Math.abs(f.along) <= b.length / 2 + .25 && f.side < 2.5
  })
  const nearBridge = (p: Point) => scene.bridges.some(b => {
    const f = bridgeFrame(b, p)
    return Math.abs(f.along) <= b.length / 2 + 1.2 && f.side < 3
  })
  const gates = decor.filter(d => d.model === 'gatehouse' || d.model === 'wallbreach')
  const walkways = decor.map((d, i) => (d.model === 'plankway' ? i : -1)).filter(i => i >= 0)
  const urban = decor.filter(d => URBAN.has(d.model))

  /** Room either side of the road's middle at a point, before smoothing; posts are lamps that could not step aside. */
  const room = (p: Point, posts: Point[]) => {
    let r = ROAD_WIDE
    for (const q of posts) r = Math.min(r, hyp(p, q) - .3)
    // The shoulder may tuck under a pad's raised rim, the surface may not.
    for (const q of pads) r = Math.min(r, hyp(p, q) - PAD_RADIUS - .06)
    for (const d of decor) {
      if (ON_ROAD.has(d.model) || KERBSIDE.has(d.model)) continue
      const s = (SIZE[d.model] ?? .6) * d.scale * .8
      const dist = hyp(p, d) - s
      if (dist < r) r = dist
    }
    for (const g of gates) if (hyp(p, g) < 3.3) r = Math.min(r, GATE_HALF)
    for (const v of map.vignettes) r = Math.min(r, hyp(p, v) - 1.3)
    for (const c of map.caves) r = Math.min(r, hyp(p, c) - 2.4)
    const bridge = onBridge(p)
    if (bridge >= 0) r = Math.min(r, bridges[bridge] - .04)
    if (!nearBridge(p)) {
      for (const river of scene.rivers) r = Math.min(r, polylineDistance(p, river.points) - river.half - .2)
      for (const pool of scene.pools) r = Math.min(r, polygonDistance(p, pool.points) - .2)
    }
    if (scene.sea) r = Math.min(r, p.z - edgeAt(scene.sea, p.x) - .3)
    if (scene.massif) r = Math.min(r, p.z - edgeAt(scene.massif, p.x) - .25)
    return r
  }

  /** Width: what the room allows, with a gentle wobble so a long road is not ruler straight. A minimum over a window
   * followed by an average over a shorter one keeps every sample within its own room and eases the changes in. */
  const widths = (path: Point[], along: number[], phase: number, posts: Point[]) => {
    const n = path.length
    const target = path.map((p, k) => {
      const wobble = .97 + .03 * Math.sin(along[k] / 6.5 + phase) * Math.sin(along[k] / 2.9 + phase * .7)
      return Math.max(ROAD_HALF, Math.min(ROAD_WIDE * wobble, room(p, posts)))
    })
    const W = 4, A = 3
    const low = target.map((_, k) => {
      let m = Infinity
      for (let j = Math.max(0, k - W); j <= Math.min(n - 1, k + W); j++) m = Math.min(m, target[j])
      return m
    })
    return low.map((_, k) => {
      let t = 0, c = 0
      for (let j = Math.max(0, k - A); j <= Math.min(n - 1, k + A); j++) { t += low[j]; c++ }
      return Math.max(ROAD_HALF, t / c)
    })
  }

  const roads: (RoadPlan & { phase: number })[] = []
  map.paths.forEach((path, i) => {
    const { from, to, caps } = stretch(map, i)
    const n = path.length
    const along = [0]
    for (let k = 1; k < n; k++) along.push(along[k - 1] + hyp(path[k], path[k - 1]))
    const total = along[n - 1]
    const rng = seeded((scene.seed * 7919 + i * 104729 + 17) >>> 0)

    const phase = rng() * 100
    const half = widths(path, along, phase, [])

    // Surface: stretches of the landscape's mix, then what the place asks for.
    let mix = MIX[biome]
    if (scene.massif) mix = [...mix, ['rock', 1]]
    if (scene.sea) mix = biome === 'snow' ? mix : [...mix, ['sand', 1.2]]
    const kind: RoadKind[] = new Array(n)
    let at = 0, prev: RoadKind | undefined
    while (at < total + 1e-6) {
      const len = 7 + rng() * 9
      const k = pick(rng, mix, prev)
      for (let s = 0; s < n; s++) if (along[s] >= at && along[s] < at + len) kind[s] = k
      prev = k
      at += len
    }
    for (let s = 0; s < n; s++) kind[s] ??= prev ?? MIX[biome][0][0]
    const [paving, street] = PAVING[biome]
    const wall = scene.wall
    const lane = i < map.lanes
    const cave = map.caves.find(c => c.path === i)
    const detour = map.detours.find(d => d.alt === i)
    for (let s = 0; s < n; s++) {
      const p = path[s]
      if (lane && along[s] > total - APPROACH) kind[s] = paving
      if (wall && Math.hypot(p.x - wall.x, p.z - wall.z) < wall.r - .5) kind[s] = Math.floor(along[s] / 9) % 2 ? street : paving
      if (urban.some(d => hyp(p, d) < (SIZE[d.model] ?? 1.2) * d.scale + 3)) kind[s] = Math.floor(along[s] / 11) % 2 ? street : paving
      if (gates.some(g => hyp(p, g) < 4)) kind[s] = paving
      if (scene.sea && p.z - edgeAt(scene.sea, p.x) < 3.6 && kind[s] !== 'planks') kind[s] = biome === 'snow' ? 'snow' : 'sand'
      if (cave && along[s] < 7) kind[s] = 'rock'
      if (detour && s > detour.from && s < detour.altTo) kind[s] = biome === 'snow' ? 'snow' : 'gravel'
      if (walkways.some(w => hyp(p, decor[w]) < 1.25)) kind[s] = 'planks'
      if (onBridge(p) >= 0) kind[s] = 'planks'
    }
    // Stretches too short to read as their own surface join the one before.
    for (let s = 1; s < n;) {
      let e = s
      while (e < n && kind[e] === kind[s]) e++
      const keep = kind[s] === 'planks' || s === 0 || e === n
      if (!keep && along[e - 1] - along[s] < 2.4) for (let j = s; j < e; j++) kind[j] = kind[s - 1]
      s = e
    }
    roads.push({ path: i, from, to, caps, along, half, kind, shared: new Array(n).fill(false), phase })
  })

  // Where a road runs on top of one drawn earlier (forks share their first stretch, bypasses and cave tunnels join
  // an older road) it takes that road's width and surface, so the two draw as one.
  const share = () => roads.forEach((r, i) => {
    const pts = map.paths[r.path]
    for (let s = r.from; s <= r.to; s++) {
      let best = .35, owner: RoadPlan | null = null, at = -1
      for (const o of roads.slice(0, i)) {
        const other = map.paths[o.path]
        for (let k = o.from; k <= o.to; k++) {
          const d = hyp(pts[s], other[k])
          if (d < best) { best = d; owner = o; at = k }
        }
      }
      if (owner) { r.half[s] = Math.min(r.half[s], owner.half[at]); r.kind[s] = owner.kind[at]; r.shared[s] = true }
    }
  })
  share()

  // Walkway decks widen with the road, and lamps step out to its new edge where no pad stands in the way.
  const nearest = (p: Point) => {
    let best = Infinity, out = { half: ROAD_HALF, x: p.x, z: p.z, nx: 0, nz: 0 }
    for (const r of roads) {
      const pts = map.paths[r.path]
      for (let s = Math.max(1, r.from); s <= Math.min(pts.length - 2, r.to); s++) {
        const d = hyp(p, pts[s])
        if (d >= best) continue
        best = d
        const a = pts[s - 1], b = pts[s + 1], l = hyp(a, b) || 1
        out = { half: r.half[s], x: pts[s].x, z: pts[s].z, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l }
      }
    }
    return { ...out, d: best }
  }
  const kerbside = new Map<number, Point>()
  const posts: Point[] = []
  decor.forEach((d, k) => {
    if (!KERBSIDE.has(d.model)) return
    const n = nearest(d)
    if (n.d > ROAD_WIDE + 1.2) return
    const want = n.half + ROAD_SHOULDER * .5 + .25
    if (n.d >= want) return
    const side = (d.x - n.x) * n.nx + (d.z - n.z) * n.nz >= 0 ? 1 : -1
    const to = { x: n.x + n.nx * side * want, z: n.z + n.nz * side * want }
    const there = nearest(to)
    if (pads.some(q => hyp(q, to) < PAD_RADIUS + .3) || there.d < there.half + .2 || decor.some((o, j) => j !== k && !ON_ROAD.has(o.model)
      && hyp(o, to) < (SIZE[o.model] ?? .6) * o.scale * .6)) posts.push(d)
    else kerbside.set(k, to)
  })
  // A post with nowhere to go narrows the road around it instead.
  if (posts.length) {
    for (const r of roads) r.half = widths(map.paths[r.path], r.along, r.phase, posts)
    share()
  }
  const decks = new Map<number, number>()
  for (const w of walkways) decks.set(w, Math.max(DECK_HALF, nearest(decor[w]).half + .05))
  return { roads: roads.map(({ phase: _, ...r }) => r), bridges, decks, kerbside }
}
