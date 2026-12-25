// How the 3D view lays each road: the width it is drawn at and what it is made of. The surface follows the place: one
// country road for the whole level, paved streets inside a town wall and before the castle, planks over water and marsh,
// sand along a beach. It never changes for variety's sake.
// Purely for show: the simulation keeps its own road width (ROAD_HALF) and never reads this plan, so a road is drawn
// wider wherever the map leaves room beside it, narrows only where a pad, a building, water or a bridge stands close,
// and the levels play exactly as before.
import { distanceToSegment, edgeAt, PAD_RADIUS, ROAD_HALF, seeded } from './geo'
import { SIZE } from './scenery'
import type { MapDef, Point, RoadKind } from './types'

export type { RoadKind } from './types'
export const ROAD_KINDS: RoadKind[] = ['dirt', 'gravel', 'flagstone', 'cobble', 'mud', 'rock', 'planks', 'sand', 'snow',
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

/** Why a stretch is made of what it is: open country, a town's streets, the castle's forecourt, a beach, a
 * boardwalk along a marsh, a cave's mouth, a bridge or a walkway on the mountainside. */
export type RoadReason = 'country' | 'town' | 'court' | 'beach' | 'marsh' | 'cave' | 'bridge' | 'walkway'
/** Shortest stretch of a place that shows, and the longest gap between two stretches of it that is closed: a road skirting a
 * shore should not flicker between sand and dirt. Bridges and walkways are exactly as long as they are. */
const SHORTEST = 5, GAP = 9
/** Models that stand on or right beside the road and so do not narrow it. */
const ON_ROAD = new Set(['plankway', 'gatehouse', 'wallbreach'])
/** Small posts beside the road that step out to the edge of the wider surface. */
const KERBSIDE = new Set(['lamp', 'spiritlamp', 'signpost', 'flag'])
/** The town gate leaves this much room between its towers' doors. */
const GATE_HALF = 1.55
/** Paving before a castle that has no town around it, and how far the change to it lies outside a town gate. */
const COURT = 7, APRON = 2.6
const MARSHY = new Set(['swamp', 'toxic'])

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
  why: RoadReason[]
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
/** Where a bridge sits: the stretch of road along its axis, and how far a point lies along and to the side of it. */
export function bridgeFrame(b: { x: number; z: number; rot: number }, p: Point) {
  const ax = Math.sin(b.rot), az = Math.cos(b.rot)
  return { along: (p.x - b.x) * ax + (p.z - b.z) * az, side: Math.abs((p.x - b.x) * az - (p.z - b.z) * ax) }
}
/** The nearest place where something with this radius lies clear of a bridge's parapets, whose inner faces stand this far from its axis:
 * on the planks, or out on the water for whoever went over the wall. */
export function clearOfParapets(b: { x: number; z: number; rot: number; length: number }, inner: number, p: Point, r: number): Point {
  const ax = Math.sin(b.rot), az = Math.cos(b.rot), along = (p.x - b.x) * ax + (p.z - b.z) * az, side = (p.x - b.x) * az - (p.z - b.z) * ax
  const wall = inner + .14, room = r + .2, over = Math.abs(side) - wall
  if (Math.abs(along) > b.length / 2 + r || Math.abs(over) >= room) return p
  const by = Math.sign(side) * (over > 0 ? room - over : -room - over)
  return { x: p.x + by * az, z: p.z - by * ax }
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
  const { scene, pads, decor } = map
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

  const marshes = scene.pools.filter(p => MARSHY.has(p.fluid))
  const marshSea = !!scene.sea && MARSHY.has(scene.sea.fluid)
  /** What the ground at a point of road asks for. It depends on the place alone, so roads that meet agree. */
  const placeAt = (p: Point): RoadReason => {
    if (onBridge(p) >= 0) return 'bridge'
    if (walkways.some(w => hyp(p, decor[w]) < 1.25)) return 'walkway'
    if (scene.wall && (hyp(p, scene.wall) < scene.wall.r || gates.some(g => hyp(p, g) < APRON))) return 'town'
    if (map.caves.some(c => hyp(p, c) < 4.5)) return 'cave'
    if (marshes.some(m => polygonDistance(p, m.points) < ROAD_WIDE + .7)) return 'marsh'
    if (scene.sea && p.z - edgeAt(scene.sea, p.x) < 3.6) return marshSea ? 'marsh' : 'beach'
    return 'country'
  }
  const SURFACE: Record<RoadReason, RoadKind> = {
    country: scene.road, town: scene.street, court: scene.street, bridge: 'planks', walkway: 'planks', marsh: 'planks',
    beach: 'sand', cave: 'rock',
  }
  const FIXED = new Set<RoadReason>(['bridge', 'walkway', 'town', 'court'])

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
    const rng = seeded((scene.seed * 7919 + i * 104729 + 17) >>> 0)

    const phase = rng() * 100
    const half = widths(path, along, phase, [])

    // Surface: what the place asks for, with short gaps closed and scraps too short to read left out.
    const why = path.map((p, k): RoadReason => {
      const place = placeAt(p)
      return i < map.lanes && along[n - 1] - along[k] < COURT && place !== 'bridge' && place !== 'walkway' && place !== 'town' ? 'court' : place
    })
    const runs = (fn: (from: number, to: number) => void) => {
      for (let a = 0, b = 0; a < n; a = b) {
        while (b < n && why[b] === why[a]) b++
        fn(a, b)
      }
    }
    runs((a, b) => {
      if (a > 0 && b < n && why[a] === 'country' && !FIXED.has(why[a - 1]) && why[a - 1] === why[b] && along[b] - along[a - 1] < GAP) why.fill(why[b], a, b)
    })
    runs((a, b) => {
      if (why[a] !== 'country' && !FIXED.has(why[a]) && along[b - 1] - along[a] < SHORTEST) why.fill('country', a, b)
    })
    // A step or two of earth between a bridge and a gate is paved as well.
    runs((a, b) => {
      if (a === 0 || b === n || why[a] !== 'country' || along[b] - along[a - 1] > 3) return
      const paved = [why[a - 1], why[b]].find(w => w === 'town' || w === 'court')
      if (paved && FIXED.has(why[a - 1]) && FIXED.has(why[b])) why.fill(paved, a, b)
    })
    const kind = why.map(w => SURFACE[w])
    roads.push({ path: i, from, to, caps, along, half, kind, why, shared: new Array(n).fill(false), phase })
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
      if (owner) { r.half[s] = Math.min(r.half[s], owner.half[at]); r.kind[s] = owner.kind[at]; r.why[s] = owner.why[at]; r.shared[s] = true }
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
