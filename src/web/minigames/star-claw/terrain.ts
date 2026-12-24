// What a battlefield is made of. A map is a handful of lines: roads for the armies, trails and clearings for whoever is
// after a place. Everything else follows from them: where there is land and where only space, where walls of rock close
// off the open field, how far along a spot lies and which way leads where.
import { noiseField } from './dice'
import type { SiteKind } from './types'

export const W = 196, H = 132
/** Land and space are known this far outside the field as well, for the picture. */
export const EDGE = 20
export type Point = readonly [x: number, y: number]
export type Theme = 'rift' | 'reef' | 'dune' | 'ice' | 'grove' | 'port'
export interface Ridge { way: readonly Point[]; r: number }
export interface Rock { x: number; y: number; r: number }
export interface Spot { kind: SiteKind; x: number; y: number; dear: 0 | 1 | 2 }
/** Every squad keeps to one lane of a road, so the army fills its whole width. */
export interface Lane { road: number; off: number }
/** The lines a field grows from, all of them from the first core to the second one or in between. */
export interface Outline {
  id: string; theme: Theme; layout: number; seed: number
  /** Whether left and right are swapped on the other half, as in a mirror. */
  mirrored: boolean
  cores: readonly [Point, Point]
  roads: readonly { way: readonly Point[]; lanes: number }[]
  trails: readonly (readonly Point[])[]
  /** How wide the trails are, measured from their middle. */
  narrow: number
  spots: readonly Spot[]
  rocks: readonly Rock[]
}

export interface Field {
  id: string; theme: Theme; layout: number; mirrored: boolean
  cores: readonly [Point, Point]
  /** The way out of each base towards the enemy. */
  ahead: readonly [Point, Point]
  spots: readonly Spot[]
  ridges: readonly Ridge[]; rocks: readonly Rock[]; trails: readonly (readonly Point[])[]
  /** Per square metre: 1 where nobody can walk or build. */
  rock: Uint8Array
  /** 1 on the battlefield and in the bases, 0 in the country around them. */
  open: Uint8Array
  /** How far along the closest road a spot lies, from 0 at the first core to 1 at the second one; which road that is and how many
   * metres to the side of it, above zero on the right of whoever comes from the first core. */
  way: Float32Array; road: Uint8Array; aside: Float32Array
  lanes: readonly Lane[]
  /** Half the width of the open field along a road. */
  half: readonly number[]
  /** A spot on a road, or beside it. */
  at(way: number, off?: number, road?: number): [number, number]
  /** Metres to the edge of the land, below zero on land. */
  shore(x: number, y: number): number
  /** Directions towards the enemy core along one of the lanes. */
  lane(side: number, lane: number): Float32Array
  /** Directions towards a place, and how long the way there is from a side's core. */
  site(index: number): Float32Array
  far(side: number, index: number): number
  /** Where troops gather before they leave for a place, and how to get there. Below zero: where the reserve waits. */
  rally(side: number, index: number): Float32Array
  rallyAt(side: number, index: number): [number, number]
}
/** Distance between two lanes. */
const LANE = 6.5
/** Half the width of the open field along a road with so many lanes. */
export const halfOf = (lanes: number) => (lanes - 1) / 2 * LANE + 3.5
/** Everything this close to a core belongs to its base. */
export const BASE = 31
const CLEARING = 12

const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v))
export const smooth = (from: number, to: number, v: number) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k) }
export function distanceToSegment(x: number, y: number, a: Point, b: Point) {
  const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))
  return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k)
}
/** Rounds off the corners of a line and returns a point for every metre of it. */
export function trace(points: readonly Point[], pace = 1): Point[] {
  const fine: Point[] = []
  for (let k = 0; k + 1 < points.length; k++) {
    const a = points[Math.max(0, k - 1)], b = points[k], c = points[k + 1], d = points[Math.min(points.length - 1, k + 2)]
    for (let i = 0; i < 16; i++) {
      const u = i / 16, v = (p: number, q: number, r: number, s: number) => q + .5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p)))
      fine.push([v(a[0], b[0], c[0], d[0]), v(a[1], b[1], c[1], d[1])])
    }
  }
  fine.push(points[points.length - 1])
  const long = [0]
  for (let k = 1; k < fine.length; k++) long.push(long[k - 1] + Math.hypot(fine[k][0] - fine[k - 1][0], fine[k][1] - fine[k - 1][1]))
  // An even number of steps, so there is a point right in the middle and the line reads the same from both ends.
  const n = Math.max(1, Math.round(long[long.length - 1] / pace / 2)) * 2, even: Point[] = []
  for (let i = 0, k = 1; i <= n; i++) {
    const at = i / n * long[long.length - 1]
    while (k < fine.length - 1 && long[k] < at) k++
    const u = clamp((at - long[k - 1]) / (long[k] - long[k - 1] || 1))
    even.push([fine[k - 1][0] + (fine[k][0] - fine[k - 1][0]) * u, fine[k - 1][1] + (fine[k][1] - fine[k - 1][1]) * u])
  }
  return even
}

// ---- ways ------------------------------------------------------------------------------------
const buckets: number[][] = []
/** Cheapest ways to one spot: what they cost, and the next cell on the way. Stops at `limit`. */
function search(cost: Float32Array, gx: number, gy: number, limit = Infinity) {
  const size = W * H, dist = new Float32Array(size).fill(Infinity), from = new Int32Array(size).fill(-1)
  // Costs are small, so a row of buckets keeps the search linear.
  const first = buckets[0] ??= [], cells = (v: number, size: number) => new Set([v - .01, v + .01].map(at => clamp(Math.floor(at), 0, size - 1)))
  let last = 0
  // A spot on the line between cells belongs to each of them. Otherwise the way to a place would be longer from one base than from the other.
  for (const y of cells(gy, H)) for (const x of cells(gx, W)) { dist[y * W + x] = 0; first.push(y * W + x) }
  for (let b = 0; b <= last; b++) {
    const list = buckets[b]
    if (!list) continue
    for (let k = 0; k < list.length; k++) {
      const i = list[k]
      if (Math.floor(dist[i] * 2) !== b || dist[i] > limit) continue
      const x = i % W, y = (i - x) / W
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const j = ny * W + nx, own = cost[j]
        if (own === Infinity || dx && dy && (cost[y * W + nx] === Infinity || cost[ny * W + x] === Infinity)) continue
        const d = dist[i] + (dx && dy ? 1.4142 : 1) * own
        if (d >= dist[j] - 1e-4) continue
        dist[j] = d; from[j] = i
        const slot = Math.floor(d * 2)
        if (slot > last) { for (let s = last + 1; s <= slot; s++) buckets[s] ??= []; last = slot }
        buckets[slot].push(j)
      }
    }
    list.length = 0
  }
  return { dist, from }
}
/** Whether somebody with elbows can walk straight from the middle of one cell to that of another one. */
function clear(cost: Float32Array, i: number, j: number) {
  const x = i % W, y = (i - x) / W, dx = j % W - x, dy = Math.floor(j / W) - y, steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2, d = Math.hypot(dx, dy) || 1, nx = -dy / d * .4, ny = dx / d * .4
  for (let k = 1; k < steps; k++) for (const side of [-1, 1]) if (cost[Math.floor(y + .5 + dy * k / steps + ny * side) * W + Math.floor(x + .5 + dx * k / steps + nx * side)] === Infinity) return false
  return true
}
/** The same as a direction per cell that looks a few steps ahead. */
function flowTo(cost: Float32Array, gx: number, gy: number, limit?: number): Float32Array {
  const { from } = search(cost, gx, gy, limit), size = W * H, flow = new Float32Array(size * 2)
  for (let i = 0; i < size; i++) {
    if (from[i] < 0) continue
    let j = from[i]
    // Never look around the corner of a rock.
    for (let k = 1; k < 5 && from[j] >= 0 && clear(cost, i, from[j]); k++) j = from[j]
    const x = i % W, dx = j % W - x, dy = Math.floor(j / W) - (i - x) / W, d = Math.hypot(dx, dy) || 1
    flow[i * 2] = dx / d; flow[i * 2 + 1] = dy / d
  }
  return flow
}

// ---- the land --------------------------------------------------------------------------------
export function shape(plan: Outline): Field {
  const { cores, spots } = plan, rough = noiseField(plan.seed * 31 + 7)
  // Chance shapes one half of the land, and the other half is the same seen from the other base: nobody has the better ground.
  const [mx, my] = [(cores[0][0] + cores[1][0]) / 2, (cores[0][1] + cores[1][1]) / 2], wide = Math.hypot(cores[1][0] - mx, cores[1][1] - my), ux = (cores[1][0] - mx) / wide, uy = (cores[1][1] - my) / wide
  const wobble = (x: number, y: number, scale: number, shift = 0) => {
    const over = (x - mx) * ux + (y - my) * uy, k = smooth(-14, 14, over), here = k < 1 ? rough(x * scale + shift, y * scale) : 0
    if (!k) return here
    const tx = plan.mirrored ? x - 2 * over * ux : 2 * mx - x, ty = plan.mirrored ? y - 2 * over * uy : 2 * my - y
    return here + (rough(tx * scale + shift, ty * scale) - here) * k
  }
  const roads = plan.roads.map(({ way }) => trace(way)), trails = plan.trails.map(way => trace(way, 2)), half = plan.roads.map(({ lanes }) => halfOf(lanes))
  const lanes: Lane[] = plan.roads.flatMap(({ lanes: n }, road) => Array.from({ length: n }, (_, k) => ({ road, off: (k - (n - 1) / 2) * LANE })))
  const across = (road: number, k: number): Point => { const line = roads[road], a = line[Math.max(0, k - 2)], b = line[Math.min(line.length - 1, k + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] }
  const at = (way: number, off = 0, road = 0): [number, number] => {
    const line = roads[road], v = clamp(way) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(v)), u = v - k, [nx, ny] = across(road, Math.round(v))
    return [line[k][0] + (line[k + 1][0] - line[k][0]) * u + nx * off, line[k][1] + (line[k + 1][1] - line[k][1]) * u + ny * off]
  }
  const home = (x: number, y: number) => Math.min(Math.hypot(x - cores[0][0], y - cores[0][1]), Math.hypot(x - cores[1][0], y - cores[1][1]))

  // ---- which road is closest, and how far it is to the edge of the land, on a grid that reaches a little further than the field
  const BW = W + EDGE * 2, BH = H + EDGE * 2, brink = new Float32Array(BW * BH), way = new Float32Array(W * H), aside = new Float32Array(W * H), road = new Uint8Array(W * H), open = new Uint8Array(W * H)
  const xs = roads.map(line => Float32Array.from(line, p => p[0])), ys = roads.map(line => Float32Array.from(line, p => p[1])), gaps = roads.map(() => 0), nearest = roads.map(() => 0)
  const paths = trails.map(line => ({ x: Float32Array.from(line, p => p[0]), y: Float32Array.from(line, p => p[1]) }))
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
    const x = i - EDGE + .5, y = j - EDGE + .5
    let edge = 99
    // Shapes flow into one another instead of meeting at a corner.
    const join = (d: number) => { const h = Math.max(0, 5 - Math.abs(edge - d)) / 5; edge = Math.min(edge, d) - h * h * 1.25 }
    for (let r = 0; r < roads.length; r++) {
      const lx = xs[r], ly = ys[r], end = lx.length - 1
      let best = Infinity, k = 0
      for (let n = 0; n <= end; n += 6) { const d = (lx[n] - x) ** 2 + (ly[n] - y) ** 2; if (d < best) { best = d; k = n } }
      for (let n = Math.max(0, k - 6), to = Math.min(end, k + 6); n <= to; n++) { const d = (lx[n] - x) ** 2 + (ly[n] - y) ** 2; if (d < best) { best = d; k = n } }
      gaps[r] = Math.sqrt(best); nearest[r] = k
      join(gaps[r] - half[r] - 3.4)
    }
    let best = Infinity
    for (const { x: lx, y: ly } of paths) for (let n = 0; n < lx.length; n++) { const d = (lx[n] - x) ** 2 + (ly[n] - y) ** 2; if (d < best) best = d }
    join(Math.sqrt(best) - plan.narrow)
    const near = home(x, y)
    join(near - BASE - .5)
    for (const s of spots) { const d = Math.hypot(x - s.x, y - s.y) - CLEARING; if (d < 8) join(d) }
    brink[j * BW + i] = edge + (wobble(x, y, .085) - .5) * 4.4 + (wobble(x, y, .23, 40) - .5) * 1.6
    if (x < 0 || y < 0 || x >= W || y >= H) continue
    let r = 0
    for (let n = 1; n < roads.length; n++) if (gaps[n] - half[n] < gaps[r] - half[r]) r = n
    const c = (y | 0) * W + (x | 0), k = nearest[r], [nx, ny] = across(r, k)
    road[c] = r; way[c] = k / (roads[r].length - 1); aside[c] = gaps[r] * ((x - xs[r][k]) * nx + (y - ys[r][k]) * ny < 0 ? -1 : 1)
    open[c] = Number(gaps[r] < half[r] || near < BASE)
  }
  const shore = (x: number, y: number) => {
    const u = clamp(x + EDGE - .5, 0, BW - 1.001), v = clamp(y + EDGE - .5, 0, BH - 1.001), i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * BW + i
    return (brink[k] * (1 - fx) + brink[k + 1] * fx) * (1 - fy) + (brink[k + BW] * (1 - fx) + brink[k + BW + 1] * fx) * fy
  }
  const cell = (x: number, y: number) => clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1)

  // ---- walls of rock between the open field and the country next to it, with a pass wherever a trail comes out
  const passes: Point[] = []
  for (const line of trails) for (let k = 1; k < line.length; k++) if (open[cell(...line[k])] !== open[cell(...line[k - 1])]) passes.push([(line[k][0] + line[k - 1][0]) / 2, (line[k][1] + line[k - 1][1]) / 2])
  const ridges: Ridge[] = []
  roads.forEach((line, r) => {
    for (const side of [-1, 1]) {
      let run: Point[] = []
      const finish = () => { if (run.length > 1) ridges.push({ way: run, r: 1.5 }); run = [] }
      for (let k = 0; k < line.length; k += 2) {
        const [nx, ny] = across(r, k), wall = (deep: number): Point => [line[k][0] + nx * side * deep, line[k][1] + ny * side * deep], off = half[r] + 1.7 + (wobble(...wall(half[r] + 1.7), .16, 90) - .5) * 1.5, p = wall(off)
        const inside = p[0] > 0 && p[1] > 0 && p[0] < W && p[1] < H
        if (inside && home(...p) > BASE + 1.5 && shore(...p) < -1 && shore(...wall(off + 5)) < -.6 && !open[cell(...wall(off + 1.6))] && !passes.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 7)) run.push(p)
        else finish()
      }
      finish()
    }
  })

  const rock = new Uint8Array(W * H), cost = new Float32Array(W * H).fill(1)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = x + .5, cy = y + .5
    if (shore(cx, cy) > -1.3 || plan.rocks.some(o => Math.hypot(o.x - cx, o.y - cy) < o.r)) rock[y * W + x] = 1
  }
  for (const { way: line, r } of ridges) for (let k = 1; k < line.length; k++) {
    const [a, b] = [line[k - 1], line[k]]
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); y <= Math.min(H - 1, Math.max(a[1], b[1]) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)); x <= Math.min(W - 1, Math.max(a[0], b[0]) + r); x++)
      if (distanceToSegment(x + .5, y + .5, a, b) < r) rock[y * W + x] = 1
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (rock[i]) { cost[i] = Infinity; continue }
    // Keep a little clear of rocks and of the brink.
    let close = x < 1 || y < 1 || x >= W - 1 || y >= H - 1
    for (let dy = -1; dy <= 1 && !close; dy++) for (let dx = -1; dx <= 1; dx++) if (rock[i + dy * W + dx]) close = true
    if (close) cost[i] = 3
  }
  // Whoever is after a place keeps out of the middle of the battlefield and walks around whatever stands on the way.
  const quiet = cost.map((c, i) => {
    const x = i % W + .5, y = Math.floor(i / W) + .5
    if (open[i]) c *= home(x, y) < BASE ? 1.3 : 1.3 + 5 * clamp(1 - Math.abs(way[i] - .5) / .34)
    return spots.some(s => Math.hypot(s.x - x, s.y - y) < 3.4) ? c * 3 : c
  })
  const walks = cores.map(([x, y]) => search(quiet, x, y).dist)

  const ahead = cores.map((core, side): Point => { const [x, y] = plan.roads.reduce((sum, _, r) => { const p = at(side ? .86 : .14, 0, r); return [sum[0] + p[0] - core[0], sum[1] + p[1] - core[1]] }, [0, 0]), d = Math.hypot(x, y) || 1; return [x / d, y / d] }) as [Point, Point]
  const flows = new Map<string, Float32Array>(), keep = (key: string, make: () => Float32Array) => { let flow = flows.get(key); if (!flow) flows.set(key, flow = make()); return flow }
  const meets = new Map<number, [number, number]>()
  const site = (index: number) => keep('s' + index, () => flowTo(quiet, spots[index].x, spots[index].y)), far = (side: number, index: number) => walks[side][cell(spots[index].x, spots[index].y)]
  const rallyAt = (side: number, index: number): [number, number] => {
    const key = side * 64 + index + 1, known = meets.get(key)
    if (known) return known
    const [ox, oy] = cores[side], [ax, ay] = ahead[side]
    let best: [number, number] = [ox, oy]
    if (index < 0) {
      // The reserve waits at the back of the base where there is most room.
      let high = -Infinity
      for (let k = 0; k < 48; k++) {
        const a = k / 48 * Math.PI * 2, x = ox + Math.cos(a) * 24, y = oy + Math.sin(a) * 24, front = Math.cos(a) * ax + Math.sin(a) * ay
        if (x < 6 || y < 6 || x > W - 6 || y > H - 6) continue
        const score = Math.min(0, -4 - shore(x, y)) - Math.abs(front + .1) * 3
        if (score > high) { high = score; best = [x, y] }
      }
    } else {
      // Some way down the road, but well before the place itself.
      const flow = site(index), reach = Math.min(27, Math.hypot(spots[index].x - ox, spots[index].y - oy) * .6)
      let x = ox, y = oy
      for (let n = 0; n < 60 && Math.hypot(x - ox, y - oy) < reach; n++) { const c = cell(x, y) * 2; if (!flow[c] && !flow[c + 1]) break; x += flow[c]; y += flow[c + 1] }
      best = [x, y]
    }
    meets.set(key, best)
    return best
  }
  return { id: plan.id, theme: plan.theme, layout: plan.layout, mirrored: plan.mirrored, cores, ahead, spots, ridges, rocks: plan.rocks, trails, rock, open, way, road, aside, lanes, half, at, shore, site, far, rallyAt,
    lane: (side, lane) => keep('l' + side + ':' + lane, () => {
      const own = new Float32Array(W * H), { road: r, off } = lanes[lane], goal = cores[1 - side], lx = xs[r], ly = ys[r]
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x
        if (cost[i] === Infinity) { own[i] = Infinity; continue }
        // The lanes fan out from one base and close in on the other. Whoever is near another road first has to get to his own.
        let gap = aside[i]
        if (road[i] !== r) { let best = Infinity; for (let n = 0; n < lx.length; n += 5) best = Math.min(best, (lx[n] - x - .5) ** 2 + (ly[n] - y - .5) ** 2); gap = Math.sqrt(best) }
        own[i] = cost[i] * (1 + .07 * Math.abs(gap - off * (.35 + .65 * smooth(4, 34, home(x + .5, y + .5)))))
      }
      return flowTo(own, goal[0], goal[1])
    }),
    rally: (side, index) => keep('r' + side + ':' + index, () => flowTo(cost, ...rallyAt(side, index), 130)),
  }
}
