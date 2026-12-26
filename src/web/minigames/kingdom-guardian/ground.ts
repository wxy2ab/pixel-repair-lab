// The battlefield as the crowds see it: open ground, natural obstacles, buildings and walls, plus the flow fields that
// steer thousands of runners around all of it.
import { clamp } from './rng'

export interface Box { id: number; x: number; z: number; hx: number; hz: number }
/** One wall segment: a box turned by `rot`, its long side along the local x axis. */
export interface Plank { id: number; x: number; z: number; c: number; s: number; half: number; thick: number }
export interface Point { x: number; z: number }
/** A smooth way to run, one point per metre. */
export interface Route { x: Float32Array; z: Float32Array; n: number; /** Buildings the route has to break through. */ through: number[] }

export const BLOCKED = 1e9
/** Bodies keep their middle this far from water and rock. */
const MIN_CLEAR = 1
/** A length on the ground. Math.hypot does the same but guards against overflow, which takes five times as long and leaves garbage behind at every call. */
export const dist = (x: number, z: number) => Math.sqrt(x * x + z * z)
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1]
const NL = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2]

/** Extra distance the horde would rather run than break through one metre of building. */
const BUILDING_COST = 7
/** Half the narrowest gap beside a building that thousands of runners still take for a way. Anything tighter they trample. */
export const SQUEEZE = 2.4
/** What a metre of open ground costs the horde: tight spots a little more, for runners like the middle of a passage. */
const tight = (room: number) => (room < 1.5 ? 1.6 : room < 2.5 ? .7 : room < 3.5 ? .3 : room < 5 ? .1 : 0)
/** How far from a road that is felt: a building further off changes nothing about it. */
export const SWAY = 5
/** The same for ground that is taken by a building or squeezed in beside one. Straight through it is the shortest. */
const trample = (inside: boolean) => BUILDING_COST * (inside ? 1 : 1.15)
/** What a metre through a building of their own costs defenders, who cannot trample it: only when they are shut in do they look that way at all. */
const SHUT = 24

export class Ground {
  readonly cells: number
  /** Distance to the nearest natural obstacle at every half metre; negative inside one. */
  readonly sdf: Float32Array
  readonly sw: number
  readonly sh: number
  /** Building standing on each cell, as its id + 1. */
  readonly occ: Int16Array
  /** Cells close enough to a wall that bodies there must check it. */
  readonly nearWall: Uint8Array
  /** Room around each cell's middle, counting terrain and buildings. */
  readonly room: Float32Array
  /** Room counting terrain only. */
  readonly natural: Float32Array
  private costFoe: Float32Array
  private costAlly: Float32Array
  boxes = new Map<number, Box>()
  /** The hero's walls. No way ever leads round them: the horde keeps to its road, runs into them and tears them down. */
  planks: Plank[] = []
  /** Changes whenever a building goes up or down. */
  version = 0

  constructor(readonly w: number, readonly h: number, sample: (x: number, z: number) => number) {
    this.cells = w * h
    this.sw = w * 2 + 1
    this.sh = h * 2 + 1
    this.sdf = new Float32Array(this.sw * this.sh)
    for (let j = 0; j < this.sh; j++) for (let i = 0; i < this.sw; i++) this.sdf[j * this.sw + i] = sample(i / 2, j / 2)
    this.occ = new Int16Array(this.cells)
    this.nearWall = new Uint8Array(this.cells)
    this.room = new Float32Array(this.cells)
    this.natural = new Float32Array(this.cells)
    this.costFoe = new Float32Array(this.cells)
    this.costAlly = new Float32Array(this.cells)
    for (let c = 0; c < this.cells; c++) this.natural[c] = this.clearAt((c % w) + .5, Math.floor(c / w) + .5)
    this.refresh()
  }

  inside(x: number, z: number) { return x >= 0 && z >= 0 && x < this.w && z < this.h }
  cell(x: number, z: number) {
    return clamp(Math.floor(z), 0, this.h - 1) * this.w + clamp(Math.floor(x), 0, this.w - 1)
  }
  /** Distance to natural obstacles, smooth between samples. Off the map everything is open: that is where the horde comes from. */
  clearAt(x: number, z: number) {
    const fx = x * 2, fz = z * 2
    if (fx < 0 || fz < 0 || fx >= this.sw - 1 || fz >= this.sh - 1) return 9
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * this.sw + i, s = this.sdf
    const a = s[k] + (s[k + 1] - s[k]) * tx, b = s[k + this.sw] + (s[k + this.sw + 1] - s[k + this.sw]) * tx
    return a + (b - a) * tz
  }

  addBox(box: Box) { this.boxes.set(box.id, box); this.refresh() }
  removeBox(id: number) { if (this.boxes.delete(id)) this.refresh() }
  setPlanks(planks: Plank[]) {
    const { w, h, nearWall } = this
    this.planks = planks
    nearWall.fill(0)
    for (const p of planks) {
      const reach = p.half + 3
      const x0 = Math.max(0, Math.floor(p.x - reach)), x1 = Math.min(w - 1, Math.ceil(p.x + reach))
      const z0 = Math.max(0, Math.floor(p.z - reach)), z1 = Math.min(h - 1, Math.ceil(p.z + reach))
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (plankDistance(p, x + .5, z + .5) < 2.6) nearWall[z * w + x] = 1
    }
  }

  private refresh() {
    const { w, h, occ, room, natural } = this
    occ.fill(0)
    room.set(natural)
    for (const b of this.boxes.values()) {
      const x0 = Math.max(0, Math.floor(b.x - b.hx - 5)), x1 = Math.min(w - 1, Math.ceil(b.x + b.hx + 5))
      const z0 = Math.max(0, Math.floor(b.z - b.hz - 5)), z1 = Math.min(h - 1, Math.ceil(b.z + b.hz + 5))
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const c = z * w + x
        const dx = Math.abs(x + .5 - b.x) - b.hx, dz = Math.abs(z + .5 - b.z) - b.hz
        if (dx < 0 && dz < 0) occ[c] = b.id + 1
        const d = dx > 0 || dz > 0 ? dist(Math.max(0, dx), Math.max(0, dz)) : Math.max(dx, dz)
        if (d < room[c]) room[c] = d
      }
    }
    for (let c = 0; c < this.cells; c++) {
      const n = natural[c], r = room[c]
      if (n < MIN_CLEAR) { this.costFoe[c] = this.costAlly[c] = BLOCKED; continue }
      const pen = tight(r)
      this.costFoe[c] = 1 + pen + (occ[c] || (r < SQUEEZE && r < n - .01) ? trample(!!occ[c]) : 0)
      this.costAlly[c] = 1 + pen + (occ[c] ? SHUT : r < .5 ? 4 : 0)
    }
    this.version++
  }

  cost(side: 0 | 1) { return side ? this.costAlly : this.costFoe }
  /** The horde's costs as they would be with one more building, for the placement preview. */
  costWith(box: Box) {
    const out = Float32Array.from(this.costFoe), { w, h } = this
    const x0 = Math.max(0, Math.floor(box.x - box.hx - 5)), x1 = Math.min(w - 1, Math.ceil(box.x + box.hx + 5))
    const z0 = Math.max(0, Math.floor(box.z - box.hz - 5)), z1 = Math.min(h - 1, Math.ceil(box.z + box.hz + 5))
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const c = z * w + x
      if (out[c] >= BLOCKED) continue
      const dx = Math.abs(x + .5 - box.x) - box.hx, dz = Math.abs(z + .5 - box.z) - box.hz
      const d = dx > 0 || dz > 0 ? dist(Math.max(0, dx), Math.max(0, dz)) : Math.max(dx, dz), r = this.room[c]
      if (d >= r) continue
      const taken = this.occ[c] || (r < SQUEEZE && r < this.natural[c] - .01)
      out[c] += tight(d) - tight(r) + (taken ? 0 : d < 0 ? trample(true) : d < SQUEEZE ? trample(false) : 0)
    }
    return out
  }
  /** Whether a cell is taken or squeezed in by a box, so that running there means trampling it. */
  under(box: Box, c: number) { const d = this.apart(box, c); return d < SQUEEZE && d < this.natural[c] - .01 }
  /** How far a cell is from a box, or less than nothing inside it. */
  apart(box: Box, c: number) {
    const dx = Math.abs(c % this.w + .5 - box.x) - box.hx, dz = Math.abs(Math.floor(c / this.w) + .5 - box.z) - box.hz
    return dx > 0 || dz > 0 ? dist(Math.max(0, dx), Math.max(0, dz)) : Math.max(dx, dz)
  }
  roomAt(x: number, z: number) {
    const fx = clamp(x - .5, 0, this.w - 1.001), fz = clamp(z - .5, 0, this.h - 1.001)
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * this.w + i, s = this.room
    const right = i + 1 < this.w ? 1 : 0, down = j + 1 < this.h ? this.w : 0
    const a = s[k] + (s[k + right] - s[k]) * tx, b = s[k + down] + (s[k + down + right] - s[k + down]) * tx
    return a + (b - a) * tz
  }
}

/** Distance from a point to a wall segment's box. */
export function plankDistance(p: Plank, x: number, z: number) {
  const dx = x - p.x, dz = z - p.z
  const u = Math.abs(dx * p.c + dz * p.s) - p.half, v = Math.abs(-dx * p.s + dz * p.c) - p.thick
  return u > 0 || v > 0 ? dist(Math.max(0, u), Math.max(0, v)) : Math.max(u, v)
}

const CHAINS = 128
/** Distances to a goal over the whole map and, for each cell, the neighbour that leads there. */
export class FlowField {
  readonly dist: Float32Array
  readonly next: Int32Array
  /** Who is waiting to be looked at, in chains: one for every metre of distance, used round and round. */
  private readonly head = new Int32Array(CHAINS)
  private readonly link: Int32Array
  private readonly cell: Int32Array
  private readonly key: Float32Array
  constructor(readonly w: number, readonly h: number) {
    this.dist = new Float32Array(w * h)
    this.next = new Int32Array(w * h)
    this.link = new Int32Array(w * h * 6)
    this.cell = new Int32Array(w * h * 6)
    this.key = new Float32Array(w * h * 6)
  }
  /** No step costs less than a metre, so whoever waits in the nearest chain can be settled in any order, without sorting anybody. */
  run(cost: Float32Array, sources: Iterable<number>) {
    const { w, h, dist, next, head, link, cell, key } = this, most = link.length
    dist.fill(BLOCKED)
    next.fill(-1)
    head.fill(-1)
    let n = 0, waiting = 0, at = 0
    for (const c of sources) { dist[c] = 0; next[c] = c; cell[n] = c; key[n] = 0; link[n] = head[0]; head[0] = n++; waiting++ }
    for (; waiting; at++) {
      let e = head[at % CHAINS]
      head[at % CHAINS] = -1
      while (e >= 0) {
        const c = cell[e], d = key[e], after = link[e]
        waiting--
        if (d >= at + 1) {
          // A very dear step: it goes round once more.
          const b = Math.min(d | 0, at + CHAINS - 1) % CHAINS
          link[e] = head[b]; head[b] = e; waiting++
        } else if (d <= dist[c] + 1e-4) {
          const x = c % w, z = (c / w) | 0
          for (let k = 0; k < 8; k++) {
            const nx = x + NX[k], nz = z + NZ[k]
            if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue
            const m = nz * w + nx
            if (cost[m] >= BLOCKED) continue
            // No cutting corners through rock, and for defenders none between two buildings that touch.
            if (k > 3) { const a = cost[z * w + nx], b = cost[nz * w + x]; if (a >= BLOCKED || b >= BLOCKED || a > SHUT && b > SHUT) continue }
            const nd = d + NL[k] * (cost[m] + cost[c]) * .5
            if (nd < dist[m] - 1e-4 && n < most) {
              const b = Math.min(nd | 0, at + CHAINS - 1) % CHAINS
              dist[m] = nd; next[m] = c; cell[n] = m; key[n] = nd; link[n] = head[b]; head[b] = n++; waiting++
            }
          }
        }
        e = after
      }
    }
  }
  /** The cells that lead from a point to the goal. */
  path(x: number, z: number) {
    const out: number[] = []
    for (let c = this.nearest(x, z); c >= 0 && out.length < 900; c = this.next[c]) { out.push(c); if (this.next[c] === c) break }
    return out
  }
  /** Distance to the goal, smooth between cells. */
  at(x: number, z: number) {
    const fx = clamp(x - .5, 0, this.w - 1.001), fz = clamp(z - .5, 0, this.h - 1.001)
    const i = Math.round(fx), j = Math.round(fz)
    const d = this.dist[Math.min(this.h - 1, j) * this.w + Math.min(this.w - 1, i)]
    return d + (z < 0 ? -z : 0) + (x < 0 ? -x : x > this.w ? x - this.w : 0)
  }
  /** The open cell nearest to a point, for bodies that were pushed into a corner. With `occ` nobody is sent under a building as long as there is another way out. */
  nearest(x: number, z: number, occ?: Int16Array): number {
    const { w, h, dist } = this
    const cx = clamp(Math.floor(x), 0, w - 1), cz = clamp(Math.floor(z), 0, h - 1)
    if (dist[cz * w + cx] < BLOCKED) return cz * w + cx
    let best = -1, bd = 1e9
    for (let r = 1; r < 9 && best < 0; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
        const nx = cx + dx, nz = cz + dz
        if (nx < 0 || nz < 0 || nx >= w || nz >= h || dist[nz * w + nx] >= BLOCKED || occ?.[nz * w + nx]) continue
        const d = (nx + .5 - x) ** 2 + (nz + .5 - z) ** 2
        if (d < bd) { bd = d; best = nz * w + nx }
      }
    }
    return best < 0 && occ ? this.nearest(x, z) : best
  }
}

const EMPTY: Route = { x: new Float32Array(1), z: new Float32Array(1), n: 1, through: [] }

/** Follows a flow field from a point to its goal and rounds the way off into something a marching block can follow. */
export function layRoute(ground: Ground, field: FlowField, x: number, z: number, side: 0 | 1, options: { passes?: number; end?: Point } = {}): Route {
  const { w } = ground
  const start = field.nearest(x, z)
  if (start < 0) return { ...EMPTY, x: Float32Array.of(x), z: Float32Array.of(z) }
  const px: number[] = [x], pz: number[] = [z]
  const through = new Set<number>()
  let c = start
  for (let guard = 0; guard < 900; guard++) {
    px.push((c % w) + .5)
    pz.push(Math.floor(c / w) + .5)
    if (side === 0) {
      if (ground.occ[c]) through.add(ground.occ[c] - 1)
      else if (ground.room[c] < SQUEEZE && ground.room[c] < ground.natural[c] - .01) {
        for (const b of ground.boxes.values()) if (ground.under(b, c)) through.add(b.id)
      }
    }
    const m = field.next[c]
    if (m < 0 || m === c) break
    c = m
  }
  if (options.end) { px.push(options.end.x); pz.push(options.end.z) }
  // An elastic band pulls the grid's corners round, and is held off obstacles as it tightens.
  const n = px.length, passes = options.passes ?? 36
  const keep = new Float32Array(n)
  for (let i = 0; i < n; i++) keep[i] = Math.min(3.2, ground.roomAt(px[i], pz[i]))
  for (let k = 0; k < passes; k++) {
    for (let i = 1; i < n - 1; i++) {
      px[i] += ((px[i - 1] + px[i + 1]) / 2 - px[i]) * .6
      pz[i] += ((pz[i - 1] + pz[i + 1]) / 2 - pz[i]) * .6
      if (k % 3 || keep[i] <= .2 || pz[i] < 1) continue
      const r = ground.roomAt(px[i], pz[i])
      if (r >= keep[i]) continue
      const gx = ground.roomAt(px[i] + .5, pz[i]) - ground.roomAt(px[i] - .5, pz[i])
      const gz = ground.roomAt(px[i], pz[i] + .5) - ground.roomAt(px[i], pz[i] - .5)
      const l = dist(gx, gz)
      if (l > .05) { px[i] += gx / l * (keep[i] - r) * .8; pz[i] += gz / l * (keep[i] - r) * .8 }
    }
  }
  return resample(px, pz, through)
}

function resample(px: number[], pz: number[], through: Iterable<number>): Route {
  const ox: number[] = [px[0]], oz: number[] = [pz[0]]
  let left = 1
  for (let i = 1; i < px.length; i++) {
    let ax = px[i - 1], az = pz[i - 1]
    let len = dist(px[i] - ax, pz[i] - az)
    while (len >= left && len > 0) {
      const t = left / len
      ax += (px[i] - ax) * t; az += (pz[i] - az) * t
      ox.push(ax); oz.push(az)
      len -= left
      left = 1
    }
    left -= len
  }
  const last = px.length - 1
  if (dist(px[last] - ox[ox.length - 1], pz[last] - oz[oz.length - 1]) > .3 || ox.length < 2) { ox.push(px[last]); oz.push(pz[last]) }
  return { x: Float32Array.from(ox), z: Float32Array.from(oz), n: ox.length, through: [...through] }
}

/** A way through a list of points. */
export const traced = (x: number[], z: number[]): Route => resample(x, z, [])
/** A straight way through the air. */
export function straightRoute(x: number, z: number, tx: number, tz: number): Route {
  return resample([x, tx], [z, tz], [])
}
/** Index of the route point nearest to a position, searched around a hint. */
export function nearestOn(route: Route, x: number, z: number, from = 0, to = route.n - 1) {
  let best = clamp(Math.round(from), 0, route.n - 1), bd = Infinity
  for (let i = clamp(Math.floor(from), 0, route.n - 1); i <= Math.min(route.n - 1, to); i++) {
    const d = (route.x[i] - x) ** 2 + (route.z[i] - z) ** 2
    if (d < bd) { bd = d; best = i }
  }
  return { index: best, distance: Math.sqrt(bd) }
}
