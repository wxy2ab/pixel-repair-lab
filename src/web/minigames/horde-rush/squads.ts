// Marching blocks. A block follows a route with its front rank's middle; every other rank follows the track the front left
// behind, so ranks and files bend round corners like a train. Whatever scatters a block, its slots pull it straight again.
import { TOUCH_BOX, TOUCH_WALL, type Crowd } from './crowd'
import { nearestOn, type FlowField, type Ground, type Route } from './ground'
import type { Chief } from './levels'
import { clamp } from './rng'
import type { Cover, Side, UnitDef } from './types'

const STEP = .5, TRAIL = 160
export type SquadMode = 'march' | 'charge' | 'muster'

export interface Squad {
  id: number
  side: Side
  air: boolean
  layer: number
  def: UnitDef
  /** Unit indexes, rank by rank; -1 is an empty place. */
  slots: number[]
  files: number
  rows: number
  count: number
  /** Files it takes when there is room for them, and how many of those it leaves out to stand beside others at a wall. */
  full: number
  slim: number
  gapF: number
  gapR: number
  /** Half its width, and its depth from the front rank to the last. */
  hw: number
  len: number
  x: number
  z: number
  dx: number
  dz: number
  v: number
  speed: number
  slow: number
  route: Route
  ri: number
  trail: Float32Array
  head: number
  acc: number
  /** Where across the road it wants to march, where it does, and the room it has on both sides. */
  lane: number
  off: number
  left: number
  right: number
  lag: number
  limit: number
  /** The sideways shift the passage ahead will force on it, and whether it is dropping back to let a neighbour through first. */
  aimOff: number
  yields: boolean
  /** Front-rank bodies up against a wall, how far behind its place the most caught one is, and the way to look to face the wall. */
  leaning: number
  caught: number
  faceX: number
  faceZ: number
  /** All of its bodies that touch a wall right now. The rest push from behind. */
  atWall: number
  wait: number
  wide: number
  cover: Cover | null
  /** The vehicle it pushes, or -1; `split` leaves room for it between the files, `lead` puts the ranks behind it. */
  vehicle: number
  vehicleGen: number
  split: number
  lead: number
  /** Distance left to its goal. */
  rem: number
  mode: SquadMode
  /** Heavies on their way to a wall that holds the others up push through the blocks in front. */
  barge: boolean
  /** Its way is worked out again when the ground has changed. */
  version: number
  entry: number
  dirty: boolean
  engaged: boolean
  wave: number
  chief?: Chief
  home: number
  age: number
  /** Metres it started behind its gate. */
  back: number
  /** Everyone for himself: the last sprint at the core, or a block that lost its way. */
  rush: boolean
  goalX: number
  goalZ: number
  stuck: number
  /** The defenders' orders: the block it is after, and when to think again. */
  target: number
  think: number
  near: boolean
  /** Where on that block it means to hit, how far its way leads on beyond, and whether it is going back indoors. */
  hitD: number
  hitL: number
  over: number
  enter: boolean
  /** The block that keeps it waiting, and for how long its people have been far from their places. */
  held: number
  lost: number
}

export class Squads {
  list: Squad[] = []
  byId = new Map<number, Squad>()
  private seq = 1
  private tick = 0
  // Results of `at`, kept out of the way of the garbage collector.
  private ox = 0
  private oz = 0

  constructor(private crowd: Crowd, private ground: Ground) {}

  make(def: UnitDef, x: number, z: number, dx: number, dz: number, route: Route, files: number, o: Partial<Squad> = {}): Squad {
    const l = Math.hypot(dx, dz) || 1
    const q: Squad = {
      id: this.seq++, side: def.side, air: !!def.air, layer: def.side + (def.air ? 2 : 0), def, slots: [], files, rows: 0, count: 0, full: files, slim: 0,
      gapF: def.gapF, gapR: def.gapR, hw: 0, len: 0, x, z, dx: dx / l, dz: dz / l, v: 0, speed: def.speed, slow: 1, route, ri: 0,
      trail: new Float32Array(TRAIL * 2), head: 0, acc: 0, lane: 0, off: 0, left: 6, right: 6, lag: 0, limit: 1e9, aimOff: 0, yields: false, leaning: 0, caught: 0, faceX: 0, faceZ: 0, atWall: 0, wait: 0, wide: 0,
      cover: null, vehicle: -1, vehicleGen: 0, split: 0, lead: 0, rem: 1e6, mode: 'march', barge: false, version: this.ground.version, entry: 0,
      dirty: false, engaged: false, wave: 0, home: -1, age: 0, back: 0, rush: false, goalX: 0, goalZ: 0, stuck: 0, target: 0, think: 0, near: false, hitD: 0, hitL: 0, over: 0, enter: false, held: 0, lost: 0, ...o,
    }
    this.layTrail(q)
    this.list.push(q)
    this.byId.set(q.id, q)
    return q
  }
  /** A straight track behind the front, as if the block had just marched up. */
  layTrail(q: Squad) {
    for (let k = 0; k < TRAIL; k++) { q.trail[k * 2] = q.x - q.dx * k * STEP; q.trail[k * 2 + 1] = q.z - q.dz * k * STEP }
    q.head = 0
    q.acc = 0
  }
  remove(q: Squad) {
    this.byId.delete(q.id)
    const i = this.list.indexOf(q)
    if (i >= 0) this.list.splice(i, 1)
  }

  /** Point on the track `d` metres behind the front; ahead of it for negative distances. */
  private at(q: Squad, d: number) {
    const t = q.trail
    if (d <= q.acc) {
      this.ox = q.x - q.dx * d
      this.oz = q.z - q.dz * d
      return
    }
    const f = (d - q.acc) / STEP, i = Math.min(TRAIL - 2, f | 0), k = Math.min(1, f - i)
    const a = ((q.head + i) % TRAIL) * 2, b = ((q.head + i + 1) % TRAIL) * 2
    this.ox = t[a] + (t[b] - t[a]) * k
    this.oz = t[a + 1] + (t[b + 1] - t[a + 1]) * k
  }
  /** Middle of the block, sideways shift included. */
  centre(q: Squad) {
    this.at(q, q.lead + (q.len - q.lead) / 2)
    return { x: this.ox + q.dz * q.off, z: this.oz - q.dx * q.off }
  }
  /** A spot on a block, `d` metres behind its front and `lat` to one side. */
  place(q: Squad, d: number, lat: number) {
    this.at(q, d)
    return { x: this.ox + q.dz * (q.off + lat), z: this.oz - q.dx * (q.off + lat) }
  }

  private side(q: Squad, f: number) {
    const lat = (f - (q.files - 1) / 2) * q.gapF
    return q.split ? lat + (lat < 0 ? -q.split : q.split) : lat
  }
  measure(q: Squad) {
    q.hw = Math.max((q.files - 1) / 2 * q.gapF + q.split + q.def.r, q.vehicle >= 0 ? this.crowd.r[q.vehicle] : 0)
    q.len = q.lead + Math.max(0, q.rows - 1) * q.gapR
  }

  /** Gives a unit a place at the back of the block. */
  join(q: Squad, i: number) {
    const last = (q.rows - 1) * q.files
    let at = -1
    if (q.rows) for (let k = 0; k < q.files; k++) {
      // Fill the last rank from the middle outwards.
      const f = (q.files >> 1) + (k & 1 ? -((k + 1) >> 1) : k >> 1)
      if (f >= 0 && f < q.files && q.slots[last + f] < 0) { at = last + f; break }
    }
    if (at < 0) {
      at = q.slots.length + (q.files >> 1)
      for (let k = 0; k < q.files; k++) q.slots.push(-1)
      q.rows++
    }
    q.slots[at] = i
    q.count++
    this.crowd.squad[i] = q.id
    this.measure(q)
  }
  /** Puts every member straight onto its place. */
  settle(q: Squad) {
    const c = this.crowd
    for (let k = 0; k < q.slots.length; k++) {
      const i = q.slots[k]
      if (i < 0) continue
      this.at(q, q.lead + ((k / q.files) | 0) * q.gapR)
      const lat = q.off + this.side(q, k % q.files)
      c.x[i] = c.px[i] = this.ox + q.dz * lat
      c.z[i] = c.pz[i] = this.oz - q.dx * lat
      c.hd[i] = Math.atan2(q.dx, q.dz)
    }
    if (q.vehicle >= 0) {
      this.at(q, 1.6)
      c.x[q.vehicle] = c.px[q.vehicle] = this.ox + q.dz * q.off
      c.z[q.vehicle] = c.pz[q.vehicle] = this.oz - q.dx * q.off
      c.hd[q.vehicle] = Math.atan2(q.dx, q.dz)
    }
  }
  leave(i: number) {
    const q = this.byId.get(this.crowd.squad[i])
    if (!q) return
    if (q.vehicle === i) { q.vehicle = -1; q.dirty = true; return }
    const k = q.slots.indexOf(i)
    if (k < 0) return
    q.slots[k] = -1
    q.count--
    q.dirty = true
  }
  /** Those behind step up into the gaps, so the front rank is always full. */
  closeRanks(q: Squad) {
    q.dirty = false
    const { files: n, slots } = q
    const depth: number[] = []
    for (let f = 0; f < n; f++) {
      let w = 0
      for (let r = 0; r < q.rows; r++) {
        const i = slots[r * n + f]
        if (i < 0) continue
        if (w !== r) { slots[w * n + f] = i; slots[r * n + f] = -1 }
        w++
      }
      depth.push(w)
    }
    for (;;) {
      let hi = 0, lo = 0
      for (let f = 1; f < n; f++) { if (depth[f] > depth[hi]) hi = f; if (depth[f] < depth[lo]) lo = f }
      if (depth[hi] - depth[lo] < 2) break
      // The last man of the deepest file closes the shallowest one.
      const from = (depth[hi] - 1) * n + hi, to = depth[lo] * n + lo
      slots[to] = slots[from]
      slots[from] = -1
      depth[hi]--; depth[lo]++
    }
    q.rows = Math.max(...depth)
    slots.length = q.rows * n
    if (q.rows === 1 && q.count < n && q.count > 0) this.reform(q, Math.max(1, q.count))
    else if (q.count * 2 <= n && q.count > 0) this.reform(q, Math.max(2, Math.ceil(n * .6)))
    this.measure(q)
  }
  /** Redraws the block with another number of files. People keep their order front to back and left to right. */
  reform(q: Squad, files: number) {
    if (files === q.files) return
    const c = this.crowd, nx = q.dz, nz = -q.dx
    const all: { i: number; rank: number; lat: number }[] = []
    for (let k = 0; k < q.slots.length; k++) {
      const i = q.slots[k]
      if (i >= 0) all.push({ i, rank: (k / q.files) | 0, lat: (c.x[i] - q.x) * nx + (c.z[i] - q.z) * nz })
    }
    all.sort((a, b) => a.rank - b.rank || a.lat - b.lat)
    q.files = files
    q.slots.length = 0
    for (let k = 0; k < all.length; k += files) {
      const rank = all.slice(k, k + files).sort((a, b) => a.lat - b.lat)
      const pad = (files - rank.length) >> 1
      for (let f = 0; f < files; f++) q.slots.push(f >= pad && f < pad + rank.length ? rank[f - pad].i : -1)
    }
    q.rows = Math.ceil(all.length / files)
    this.measure(q)
  }
  /** Draws a block up afresh where its people actually are, looking a given way. Everybody takes the place nearest to where they stand. */
  rally(q: Squad, dx: number, dz: number, files = q.files) {
    const c = this.crowd, g = this.ground, all: { i: number; a: number; l: number }[] = []
    let mx = 0, mz = 0
    for (const i of q.slots) if (i >= 0) { mx += c.x[i]; mz += c.z[i]; all.push({ i, a: 0, l: 0 }) }
    if (!all.length || q.vehicle >= 0) return
    mx /= all.length; mz /= all.length
    // Stragglers do not pull the whole block their way.
    let n = 0, sx = 0, sz = 0
    for (const e of all) if (Math.hypot(c.x[e.i] - mx, c.z[e.i] - mz) < 9) { n++; sx += c.x[e.i]; sz += c.z[e.i] }
    if (n) { mx = sx / n; mz = sz / n }
    const l = Math.hypot(dx, dz) || 1
    dx /= l; dz /= l
    for (const e of all) { const rx = c.x[e.i] - mx, rz = c.z[e.i] - mz; e.a = rx * dx + rz * dz; e.l = rx * dz - rz * dx }
    all.sort((a, b) => b.a - a.a)
    q.files = Math.max(1, Math.min(files, all.length))
    q.slots.length = 0
    for (let k = 0; k < all.length; k += q.files) {
      const rank = all.slice(k, k + q.files).sort((a, b) => a.l - b.l), pad = (q.files - rank.length) >> 1
      for (let f = 0; f < q.files; f++) q.slots.push(f >= pad && f < pad + rank.length ? rank[f - pad].i : -1)
    }
    q.rows = Math.ceil(all.length / q.files)
    q.off = q.lane = 0
    this.measure(q)
    let half = q.len / 2
    while (half > 0 && !q.air && (g.clearAt(mx + dx * half, mz + dz * half) < q.def.r || g.occ[g.cell(mx + dx * half, mz + dz * half)])) half -= .5
    q.x = mx + dx * half; q.z = mz + dz * half
    q.dx = dx; q.dz = dz
    q.v = 0
    q.lost = 0
    this.layTrail(q)
  }
  /** Moves a block's track under the block itself when it has been marching to one side of it. */
  centreOn(q: Squad) {
    if (Math.abs(q.off) < .05) { q.off = q.lane = 0; return }
    const t: number[] = []
    for (let k = 0; k < TRAIL; k++) {
      const d = k * STEP
      this.at(q, d - .4)
      const ax = this.ox, az = this.oz
      this.at(q, d + .4)
      const tx = ax - this.ox, tz = az - this.oz, l = Math.hypot(tx, tz) || 1
      this.at(q, d)
      t.push(this.ox + tz / l * q.off, this.oz - tx / l * q.off)
    }
    q.x += q.dz * q.off; q.z -= q.dx * q.off
    q.off = q.lane = 0
    q.head = 0
    q.acc = 0
    q.trail.set(t)
  }

  setRoute(q: Squad, route: Route) {
    q.route = route
    q.ri = nearestOn(route, q.x, q.z, 0, Math.min(route.n - 1, 40)).index
    q.version = this.ground.version
  }

  update(dt: number, fields: (FlowField | null)[]) {
    this.tick++
    if (this.tick % 3 === 0) this.follow(dt * 3)
    const list = this.list
    for (let k = 0; k < list.length; k++) {
      const q = list[k]
      q.age += dt
      if (q.dirty) this.closeRanks(q)
      const moving = q.mode === 'march' || q.mode === 'charge'
      if (moving) this.advance(q, dt)
      else q.v = 0
      // Held up for good, or cut off from its front: the block closes up where it stands and starts again from there.
      if (q.side && moving && !q.near) { q.lost = q.lag > 1.6 ? q.lost + dt : Math.max(0, q.lost - dt); if (q.lost > 1.2) { this.rally(q, q.dx, q.dz); q.think = 0 } }
      if ((this.tick + q.id) % 6 === 0) this.fit(q, dt * 6)
      q.aimOff = clamp(q.lane, Math.min(0, q.hw - q.left), Math.max(0, q.right - q.hw))
      if (!q.yields) q.off += clamp(q.aimOff - q.off, -2 * dt, 2 * dt)
      if (q.leaning) this.squareUp(q, dt)
      this.steer(q, dt, fields[q.side])
    }
  }

  private advance(q: Squad, dt: number) {
    // The front waits for its rank, for whoever is ahead, and for anybody who is held up by a wall: a block passes whole or not at all.
    const keep = clamp(1.35 - Math.max(q.lag, q.caught) / .85, 0, 1)
    const want = Math.max(0, Math.min(q.speed * q.slow * keep, q.limit))
    q.v += clamp(want - q.v, -16 * dt, 7 * dt)
    const { route } = q
    if (q.ri >= route.n - 1.05) { q.v = Math.min(q.v, .4); if (q.ri >= route.n - 1) q.v = 0 }
    if (q.v <= .001) return
    const f = Math.min(route.n - 1, q.ri + 2.4), i = Math.min(route.n - 1, f | 0), j = Math.min(route.n - 1, i + 1), k = f - i
    let tx = route.x[i] + (route.x[j] - route.x[i]) * k - q.x, tz = route.z[i] + (route.z[j] - route.z[i]) * k - q.z
    const l = Math.hypot(tx, tz)
    if (l > .05) {
      tx /= l; tz /= l
      const turn = Math.min(1, dt * 5)
      q.dx += (tx - q.dx) * turn; q.dz += (tz - q.dz) * turn
      const m = Math.hypot(q.dx, q.dz) || 1
      q.dx /= m; q.dz /= m
    }
    const step = q.v * dt
    q.x += q.dx * step; q.z += q.dz * step
    q.ri = Math.min(route.n - 1, q.ri + step)
    if ((this.tick + q.id) % 5 === 0) {
      const near = nearestOn(route, q.x, q.z, q.ri - 2, q.ri + 3)
      q.ri += clamp(near.index - q.ri, -.5, .5)
    }
    q.acc += step
    while (q.acc >= STEP) {
      q.acc -= STEP
      q.head = (q.head + TRAIL - 1) % TRAIL
      q.trail[q.head * 2] = q.x - q.dx * q.acc
      q.trail[q.head * 2 + 1] = q.z - q.dz * q.acc
    }
  }

  /** A block held up by a wall turns to face it, so its ranks line up along the stones instead of crumpling at an angle. */
  private squareUp(q: Squad, dt: number) {
    const turn = Math.min(1, dt * 2.5), t = q.trail
    q.dx += (q.faceX - q.dx) * turn; q.dz += (q.faceZ - q.dz) * turn
    const m = Math.hypot(q.dx, q.dz) || 1
    q.dx /= m; q.dz /= m
    for (let k = 0; k < 32; k++) {
      const a = ((q.head + k) % TRAIL) * 2, d = q.acc + k * STEP
      const pull = turn * (1 - clamp((d - 5) / 10, 0, 1))
      t[a] += (q.x - q.dx * d - t[a]) * pull
      t[a + 1] += (q.z - q.dz * d - t[a + 1]) * pull
    }
  }

  private reach(x: number, z: number, nx: number, nz: number, q: Squad) {
    const g = this.ground
    let d = 0
    for (; d < 10; d += .6) {
      const px = x + nx * (d + .6), pz = z + nz * (d + .6)
      if (px < .5 || px > g.w - .5) break
      if (g.clearAt(px, pz) < q.def.r + .05) break
      if (pz > 0 && pz < g.h) {
        const id = g.occ[g.cell(px, pz)]
        if (id && !q.route.through.includes(id - 1)) break
      }
    }
    return d
  }
  /** Measures the passage around and just ahead of the front, and gives the block as many files as fit. */
  private fit(q: Squad, dt: number) {
    if (q.air) { q.left = q.right = 12; return }
    if (q.mode === 'muster') { q.left = q.right = 9; return }
    const { route } = q
    const g = this.ground
    let left = 10, right = 10
    if (q.x > .5 && q.x < g.w - .5 && q.z > 0) { left = this.reach(q.x, q.z, -q.dz, q.dx, q); right = this.reach(q.x, q.z, q.dz, -q.dx, q) }
    // How narrow the road gets behind a wall is no concern of theirs before it is down.
    const wall = q.side ? Infinity : this.toWall(q)
    if (wall === Infinity) q.slim = 0
    for (const ahead of [3, 6, 10]) {
      const i = Math.round(q.ri + ahead)
      if (i < 1 || i >= route.n - 1 || ahead > wall + 1) continue
      let dx = route.x[i + 1] - route.x[i - 1], dz = route.z[i + 1] - route.z[i - 1]
      const l = Math.hypot(dx, dz)
      if (l < .1 || !g.inside(route.x[i], route.z[i])) continue
      dx /= l; dz /= l
      left = Math.min(left, this.reach(route.x[i], route.z[i], -dz, dx, q))
      right = Math.min(right, this.reach(route.x[i], route.z[i], dz, -dx, q))
    }
    q.left = left; q.right = right
    if (q.vehicle >= 0) return
    const fit = clamp(Math.floor((left + right - q.def.r * 2) / q.gapF) + 1, 2, q.full - q.slim)
    if (fit < q.files) { q.wide = 0; this.reform(q, fit) }
    else if (fit > q.files && q.count > q.files) {
      q.wide += dt
      if (q.wide > .5) {
        q.wide = 0
        const files = Math.min(fit, q.count, q.files + 3), hw = (files - 1) / 2 * q.gapF + q.def.r
        // The last rank has to be through the narrow part too, and a neighbour is only pushed aside by a block that has become a snake.
        if (this.clearBehind(q, hw) && (q.len > 15 || this.roomFor(q, hw))) this.reform(q, files)
      }
    } else q.wide = 0
  }

  /** Blocks queue up behind one another instead of running into the ranks in front, and pass slower ones where there is room. */
  private follow(dt: number) {
    const list = this.list
    for (const q of list) {
      q.limit = 1e9
      q.yields = false
      if (q.barge || q.mode === 'muster') { q.held = 0; continue }
      const fx = q.x + q.dz * q.off, fz = q.z - q.dx * q.off
      const look = 1.1 + q.def.r + q.v * .45
      let blocker: Squad | null = null, stuck: Squad | null = null, first: Squad | null = null, room = 1e9
      for (const o of list) {
        if (o === q || o.layer !== q.layer || o.mode === 'muster') continue
        // Those with further to go give way when two are in each other's way; otherwise nobody pushes into anybody's ranks.
        const later = o.rem > q.rem || (o.rem === q.rem && o.id > q.id)
        if (later && o.held && this.ring(q, o)) continue
        const reach = o.len + look + 12
        if (Math.abs(o.x - fx) > reach || Math.abs(o.z - fz) > reach) continue
        const wide = q.hw + o.hw - .2
        const parallel = !later && o.dx * q.dx + o.dz * q.dz > .75
        let beside = 1e9, track = 0, tail = 0
        for (let d = 0; d <= o.len + 1.3; d += 1.4) {
          this.at(o, Math.min(d, o.len))
          const rx = this.ox + o.dz * o.off - fx, rz = this.oz - o.dx * o.off - fz
          const along = rx * q.dx + rz * q.dz - o.def.r - q.def.r - .3
          if (parallel) {
            tail = along
            if (Math.abs(along) < beside) { beside = Math.abs(along); track = (rx * q.dz - rz * q.dx) - o.off + q.off }
          }
          if (along < (later ? -.7 : -1.6) || along > look) continue
          if (Math.abs(rx * q.dz - rz * q.dx) > wide) continue
          const cap = Math.max(0, along * 2.4) + Math.max(0, o.v * (o.dx * q.dx + o.dz * q.dz)) * .97
          if (cap < room) { room = cap; blocker = o }
        }
        // Side by side with no room for both ahead: the one further back lets the other through first.
        if (parallel && o.held !== q.id && beside < 5 && tail < .6 && Math.abs(track + o.aimOff - q.aimOff) < wide - .1) {
          q.yields = true
          if (o.v * .3 < q.limit) { q.limit = o.v * .3; first = o }
          if (o.leaning) stuck = o
        }
      }
      // Whoever gives way waits as well: that is how a ring of blocks which all wait for one another is found out.
      q.held = room < 1 ? blocker!.id : q.limit < 1 ? first!.id : 0
      q.limit = Math.min(q.limit, room)
      if (blocker && blocker.v < q.speed * .75) {
        q.wait += dt
        if (blocker.leaning) stuck = blocker
        if (q.wait > .6) { q.wait = 0; if (!this.overtake(q, blocker) && stuck) this.flank(q, stuck) }
      } else if (stuck) {
        q.wait += dt
        if (q.wait > .6) { q.wait = 0; this.flank(q, stuck) }
      } else q.wait = 0
    }
  }
  /** Whether a block that is in our way is itself waiting, over however many others, for us. */
  private ring(q: Squad, o: Squad) {
    let k: Squad | undefined = o
    for (let n = 0; k && n < 8; n++) {
      if (k.held === q.id) return true
      // Of all that wait for each other in a ring, only the one with the least way to go may push on.
      k = this.byId.get(k.held)
      if (k && k.rem < q.rem) return false
    }
    return false
  }
  /** Whether there is room for a half width all the way back to the last rank. */
  private clearBehind(q: Squad, hw: number) {
    for (let d = 1.5; d < q.len; d += 2.5) {
      this.at(q, d - .5)
      const ax = this.ox, az = this.oz
      this.at(q, d + .5)
      const tx = ax - this.ox, tz = az - this.oz, l = Math.hypot(tx, tz) || 1, nx = tz / l, nz = -tx / l
      const x = ax + nx * q.off, z = az + nz * q.off
      if (z < .5) return true
      if (this.reach(x, z, -nx, -nz, q) < hw - .5 || this.reach(x, z, nx, nz, q) < hw - .5) return false
    }
    return true
  }
  /** Whether a block could spread to a half width without running into its neighbours. */
  private roomFor(q: Squad, hw: number) {
    for (const o of this.list) {
      if (o === q || o.layer !== q.layer) continue
      if (Math.abs(o.x - q.x) > o.len + q.len + 14 || Math.abs(o.z - q.z) > o.len + q.len + 14) continue
      for (let d = 0; d <= o.len + .7; d += 1.4) {
        this.at(o, Math.min(d, o.len))
        const x = this.ox + o.dz * o.off, z = this.oz - o.dx * o.off
        for (let e = 0; e <= q.len + .7; e += 1.4) {
          this.at(q, Math.min(e, q.len))
          const rx = x - this.ox - q.dz * q.off, rz = z - this.oz + q.dx * q.off
          if (Math.abs(rx * q.dx + rz * q.dz) < 1 && Math.abs(rx * q.dz - rz * q.dx) < hw + o.hw + .1) return false
        }
      }
    }
    return true
  }
  /** Where a spot lies as seen from a block's road: how far ahead of the block, and how far to one side of the road. Nothing if it is beside no part of the road ahead. */
  seenFrom(q: Squad, x: number, z: number) {
    const { route: r } = q, i = nearestOn(r, x, z, q.ri - 1, q.ri + 40).index, a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1)
    const dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = Math.hypot(dx, dz) || 1, rx = x - r.x[i], rz = z - r.z[i]
    const along = (rx * dx + rz * dz) / l
    return Math.abs(along) > 1.5 ? null : { ahead: i + along - q.ri, lat: (rx * dz - rz * dx) / l, dx: dx / l, dz: dz / l }
  }
  /** The parts of the road ahead that walls bar: how far ahead, and from where to where across the road. */
  private bars(q: Squad) {
    const out: { ahead: number; from: number; to: number }[] = []
    for (const p of this.ground.planks) {
      const s = this.seenFrom(q, p.x, p.z)
      if (!s || s.ahead < 0) continue
      const half = Math.abs(p.c * s.dz - p.s * s.dx) * p.half + p.thick
      out.push({ ahead: s.ahead, from: s.lat - half, to: s.lat + half })
    }
    return out
  }
  /** How far ahead of a block the first wall stands that it will run into. */
  toWall(q: Squad) {
    let d = Infinity
    if (this.ground.planks.length) for (const b of this.bars(q)) if (b.ahead < d && b.from < q.off + q.hw && b.to > q.off - q.hw) d = b.ahead
    return d
  }
  private overtake(q: Squad, slow: Squad): boolean {
    const gap = q.hw + slow.hw + .35, bars = this.ground.planks.length ? this.bars(q) : []
    const options = [slow.off - gap, slow.off + gap].filter(o => o >= q.hw - q.left && o <= q.right - q.hw).sort((a, b) => Math.abs(a - q.off) - Math.abs(b - q.off))
    for (const lane of options) {
      // While a wall holds up the road nobody slips past its end: only a lane that it bars as well is free to take.
      if (bars.length && !bars.some(b => b.from < lane + q.hw && b.to > lane - q.hw)) continue
      const fx = q.x + q.dz * lane, fz = q.z - q.dx * lane
      const free = this.list.every(o => {
        if (o === q || o.layer !== q.layer) return true
        for (let d = 0; d <= o.len + 1.3; d += 1.4) {
          this.at(o, Math.min(d, o.len))
          const rx = this.ox + o.dz * o.off - fx, rz = this.oz - o.dx * o.off - fz
          const along = rx * q.dx + rz * q.dz
          if (along > -q.len - 1 && along < 5 && Math.abs(rx * q.dz - rz * q.dx) < q.hw + o.hw - .1) return false
        }
        return true
      })
      if (free) { q.lane = lane; return true }
    }
    return false
  }
  /** A block that waits for one that is held up by a wall comes up beside it, as narrow as it must be, wherever the wall has nobody at it yet. */
  private flank(q: Squad, held: Squad) {
    const s = this.seenFrom(q, held.x + held.dz * held.off, held.z - held.dx * held.off), bars = this.bars(q)
    if (!s || !bars.length) return
    const x = q.route.x[Math.min(q.route.n - 1, Math.round(q.ri + s.ahead))], z = q.route.z[Math.min(q.route.n - 1, Math.round(q.ri + s.ahead))]
    const lo = Math.max(-this.reach(x, z, -s.dz, s.dx, q), Math.min(...bars.map(b => b.from))), hi = Math.min(this.reach(x, z, s.dz, -s.dx, q), Math.max(...bars.map(b => b.to)))
    // What the others take up of the ground between here and the wall.
    const taken: [number, number][] = [[hi, 99]]
    for (const o of this.list) {
      if (o === q || o.layer !== q.layer || o.barge || Math.abs(o.x - q.x) > o.len + s.ahead + 14 || Math.abs(o.z - q.z) > o.len + s.ahead + 14) continue
      let a = 99, b = -99
      for (let d = 0; d <= o.len + 1.3; d += 1.4) {
        this.at(o, Math.min(d, o.len))
        const e = this.seenFrom(q, this.ox + o.dz * o.off, this.oz - o.dx * o.off)
        if (e && e.ahead > -.5 && e.ahead < s.ahead + 4) { a = Math.min(a, e.lat - o.hw); b = Math.max(b, e.lat + o.hw) }
      }
      if (a < b) taken.push([a, b])
    }
    taken.sort((a, b) => a[0] - b[0])
    let from = lo, best = 0, at = 0
    for (const [a, b] of taken) { if (a - from > best) { best = a - from; at = (a + from) / 2 } from = Math.max(from, b) }
    const files = Math.min(q.full, Math.floor((best - .3 - q.def.r * 2) / q.gapF) + 1)
    if (files < 3) return
    q.slim = q.full - files
    if (files < q.files) this.reform(q, files)
    q.lane = at
  }

  private steer(q: Squad, dt: number, field: FlowField | null) {
    const c = this.crowd, g = this.ground
    const { x, z, vx, vz, speed, slowT, slowK, stunT, foe, press, aim, big, barge, touch, touchId, hd, pace, stare } = c
    let lag = 0, lagN = 0, slow = 0, slowN = 0, leaning = 0, caught = 0, wall = -1
    const still = q.mode === 'muster' || q.v < .3
    const { files, rows, slots, gapR, off, v } = q
    if (q.vehicle >= 0) {
      const i = q.vehicle
      this.at(q, 1.6)
      const sx = this.ox + q.dz * off, sz = this.oz - q.dx * off
      const k = stunT[i] > 0 ? 0 : slowT[i] > 0 ? slowK[i] : 1
      barge[i] = q.barge ? 1 : 0
      stare[i] = 0
      if (q.leaning) look(i, q.dx, q.dz)
      lag = (sx - x[i]) * q.dx + (sz - z[i]) * q.dz
      lagN = 1; slow = k; slowN = 1
      if (touch[i] === TOUCH_WALL) { leaning = 1; caught = lag; wall = touchId[i] }
      if (q.rush) storm(i, speed[i] * k, 9)
      else drive(i, q.dx * v + (sx - x[i]) * 3, q.dz * v + (sz - z[i]) * 3, speed[i] * k * 1.5, 9)
    }
    for (let r = 0; r < rows; r++) {
      const d = q.lead + r * gapR
      this.at(q, d - .8)
      const ax = this.ox, az = this.oz
      this.at(q, d + .8)
      let tx = ax - this.ox, tz = az - this.oz
      const l = Math.hypot(tx, tz) || 1
      tx /= l; tz /= l
      this.at(q, d)
      const mx = this.ox, mz = this.oz
      for (let f = 0; f < files; f++) {
        const i = slots[r * files + f]
        if (i < 0) continue
        stare[i] = 0
        const lat = off + this.side(q, f)
        const ex = mx + tz * lat - x[i], ez = mz - tx * lat - z[i]
        const k = stunT[i] > 0 ? 0 : slowT[i] > 0 ? slowK[i] : 1
        const along = ex * tx + ez * tz
        if (r < 2) {
          slow += k; slowN++
          if (q.vehicle < 0) { lag += Math.min(3, along); lagN++ }
          if (touch[i] === TOUCH_WALL) { leaning++; if (along >= caught) { caught = along; wall = touchId[i] } }
        }
        barge[i] = q.barge && big[i] ? 1 : 0
        const top = speed[i] * k
        if (foe[i] >= 0 && press[i] > 0) { const s = big[i] ? .45 : .25; drive(i, tx * top * s, tz * top * s, top, 40); continue }
        if (q.rush) { storm(i, top, 20); continue }
        const a = aim[i]
        if (a >= 0) {
          const dx = x[a] - x[i], dz = z[a] - z[i], m = Math.hypot(dx, dz) || 1
          drive(i, dx / m * top * 1.3, dz / m * top * 1.3, top * 1.3, 30)
          continue
        }
        const e2 = ex * ex + ez * ez
        if (e2 < 5 && (q.leaning || still && pace[i] < .8)) {
          // Standing in the ranks, on parade or up against a wall, everybody looks the same way.
          look(i, tx, tz)
        }
        if ((e2 > 22 || (e2 > 1.2 && touch[i] === TOUCH_BOX)) && along > 0 && field && !q.air && z[i] > .5) {
          // Far from its place: it runs along the way everyone runs instead of straight at a rock.
          let n1 = field.next[g.cell(x[i], z[i])]
          // Pushed right up against the water there is no way marked: first back to where one is.
          if (n1 < 0) n1 = field.nearest(x[i], z[i])
          const n2 = n1 >= 0 ? field.next[n1] : -1, n3 = n2 >= 0 ? field.next[n2] : -1
          if (n3 >= 0) {
            const dx = (n3 % g.w) + .5 - x[i], dz = Math.floor(n3 / g.w) + .5 - z[i], m = Math.hypot(dx, dz)
            if (m > .3) { drive(i, dx / m * top * 1.4, dz / m * top * 1.4, top * 1.4, 24); continue }
          }
        }
        drive(i, tx * v + ex * 3.4, tz * v + ez * 3.4, top * 1.5, big[i] ? 9 : 28)
      }
    }
    q.leaning = leaning
    q.caught = caught
    if (leaning) {
      const p = g.planks.find(k => k.id === wall), s = p ? -p.s * q.dx + p.c * q.dz : 0
      // Whoever only runs into the end of one that lies along the road does not turn to it.
      if (p && Math.abs(s) > .5) { q.faceX = -p.s * Math.sign(s); q.faceZ = p.c * Math.sign(s) }
      else { q.faceX = q.dx; q.faceZ = q.dz }
    }
    q.lag = lagN ? lag / lagN : 0
    q.slow = slowN ? slow / slowN : 1

    /** Straight at the core, or along the way everyone runs when that is still far. */
    function storm(i: number, top: number, grip: number) {
      let dx = q.goalX - x[i], dz = q.goalZ - z[i]
      if (dx * dx + dz * dz > 120 && field && !q.air) {
        const n1 = field.next[g.cell(x[i], z[i])]
        // Where rock and water leave no way under its feet it first goes back to where there is one.
        const to = n1 >= 0 ? field.next[n1] : field.nearest(x[i], z[i])
        if (to >= 0) { dx = (to % g.w) + .5 - x[i]; dz = Math.floor(to / g.w) + .5 - z[i] }
      }
      const m = Math.hypot(dx, dz) || 1
      drive(i, dx / m * top, dz / m * top, top, grip)
    }
    function look(i: number, dx: number, dz: number) {
      let a = Math.atan2(dx, dz) - hd[i]
      if (a > Math.PI) a -= Math.PI * 2
      else if (a < -Math.PI) a += Math.PI * 2
      hd[i] += a * Math.min(1, dt * 6)
      stare[i] = 1
    }
    function drive(i: number, wx: number, wz: number, top: number, grip: number) {
      const m = Math.hypot(wx, wz)
      if (m > top) { const k = top / m; wx *= k; wz *= k }
      let dx = wx - vx[i], dz = wz - vz[i]
      const n = Math.hypot(dx, dz), max = grip * dt
      if (n > max) { dx *= max / n; dz *= max / n }
      vx[i] += dx; vz[i] += dz
    }
  }

  /** Two thinned-out blocks of the same runners close up into one. */
  merge(max: number) {
    const list = this.list
    for (let a = 0; a < list.length; a++) {
      const q = list[a]
      if (q.cover || q.vehicle >= 0 || q.count >= q.full * 4 || q.def.big || q.age < 3) continue
      for (let b = 0; b < list.length; b++) {
        const o = list[b]
        if (o === q || o.side !== q.side || o.def !== q.def || o.cover || o.vehicle >= 0 || o.mode !== q.mode || o.home !== q.home && (q.mode !== 'charge' && q.side === 1) || o.enter !== q.enter) continue
        if (o.count + q.count > max || o.count + q.count > o.files * 12 || o.rem > q.rem || (o.rem === q.rem && o.id > q.id)) continue
        this.at(o, o.len)
        const rx = q.x - this.ox, rz = q.z - this.oz
        if (rx * rx + rz * rz > 16 || o.dx * q.dx + o.dz * q.dz < .5) continue
        for (const i of q.slots) if (i >= 0) this.join(o, i)
        q.slots = []
        q.count = 0
        this.remove(q)
        a--
        break
      }
    }
  }
}
