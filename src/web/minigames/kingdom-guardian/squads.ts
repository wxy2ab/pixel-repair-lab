// Marching blocks. A block follows a route with its front rank's middle; every other rank follows the track the front left
// behind, so ranks and files bend round corners like a train. Whatever scatters a block, its slots pull it straight again.
// Formations are such blocks as well, only that some of their files start further back or further ahead: see formations.ts.
import { REEL, STRIKE, TOUCH_BOX, TOUCH_WALL, type Crowd } from './crowd'
import { BLADE, FORM_PLANS, SHADOW, SHIELD, draw, filesOf, flat, type Form } from './formations'
import { dist, nearestOn, type FlowField, type Ground, type Route } from './ground'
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
  /** How far its ranks are drawn apart so that a ring closes all round, 1 being the usual distance, or 0 for no ring at all. */
  stretch: number
  /** The shape it is drawn up in, how far that has unfolded, how many metres behind the front each file starts, and how many ranks deeper than the others it is meant to be. */
  form: Form
  bend: number
  start: number[]
  want: number[]
  /** How far its foremost files reach ahead of its middle. */
  fore: number
  /** Made up of bands of three (see formations.ts). */
  trio: boolean
  /** What holds it together, from 1 down to 0, how many it was when it came, how often it has broken or been pulled off its feet, until when it runs, and whether it is running right now (see nerve.ts). */
  nerve: number
  muster: number
  broke: number
  rout: number
  flee: boolean
  /** The most it may do while it keeps step with others in a manoeuvre. */
  cap: number
  /** Which rout has last run through its ranks. */
  jolted: number
  /** Some of it are wedged in among the others and cannot raise an arm. */
  packed: boolean
  /** Somebody is winding round it: whoever comes behind holds back. */
  wary: boolean
  /** The block its wedge has run into last. */
  struck: number
  /** Our own: how much harder they fight because they are up against more than they are. */
  resolve: number
  /** The grand manoeuvre it takes part in, or 0. */
  feat: number
  /** Runs right through whoever is in the way, as long as the momentum lasts. */
  drive: boolean
  /** Until when the enemy has it surrounded, and whether that keeps it from getting any further right now. */
  trapped: number
  halt: boolean
  /** On the battle's clock: until when it drives on in its wedge, and until when it has to catch its breath. */
  dash: number
  winded: number
  /** Archers: seconds until the next volley. */
  volley: number
  /** Whether its people have been told to step out of the ranks at somebody. */
  eager: boolean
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
  wave: number
  chief?: Chief
  home: number
  age: number
  /** Metres it started behind its gate. */
  back: number
  /** Everyone for himself: the last sprint at the core, or a block that lost its way. */
  rush: boolean
  /** The horde's: the goal of that sprint. The defenders': where they were `rest` seconds ago on their way home. */
  goalX: number
  goalZ: number
  rest: number
  /** The horde's: seconds without any headway. The defenders': how long they have waited for others on their way home, and below 0 how long they still push through them. */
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
  /** Only blocks that follow the same orders close up into one. `wing` is the side it swings round, and `lurks` means that it lies in ambush. */
  tie: string
  wing: number
  lurks: boolean
  /** The horde's: a band that came in between the waves. */
  raider: boolean
  /** Militia: seconds until they slip away again. Everybody else has 0. */
  levy: number
  /** On the battle's clock: when it last traded blows, and until when no ambush can confuse it again. */
  fray: number
  dazed: number
  /** On the battle's clock: until when it is too stunned even to run. */
  numb: number
  /** The same as `fray`, but only for blows from troops that keep formation. */
  pin: number
  /** Until when an ambush has it in such confusion that it has no front any more. */
  upset: number
  /** The defenders' blocks: which block they are striking, from which side they came at it, and when they last did. */
  foeId: number
  foeSide: number
  foeT: number
}

/** Metres that whoever comes behind keeps from a block that is being surrounded. */
const WARY = 5.5
/** Seconds that defenders on their way home wait behind others, and then for how long they push through. */
const PATIENCE = { wait: 5, push: 3 }

/** Turns a body towards a direction. */
function look({ hd, stare }: Crowd, i: number, dx: number, dz: number, dt: number) {
  let a = Math.atan2(dx, dz) - hd[i]
  if (a > Math.PI) a -= Math.PI * 2
  else if (a < -Math.PI) a += Math.PI * 2
  hd[i] += a * Math.min(1, dt * 6)
  stare[i] = 1
}
/** How much faster a block runs once it has broken into a charge, and while it winds round another as a snake: that has to be quick, or the enemy walks out of the open end. */
export const DRIVE = 1.4, WIND = 1.8
/** Bends a body's speed towards the one it wants, which is `most` at most, by no more than `grip`. */
function drive({ vx, vz }: Crowd, i: number, wx: number, wz: number, most: number, grip: number) {
  const m = dist(wx, wz)
  if (m > most) { wx *= most / m; wz *= most / m }
  let dx = wx - vx[i], dz = wz - vz[i]
  const n = dist(dx, dz)
  if (n > grip) { dx *= grip / n; dz *= grip / n }
  vx[i] += dx; vz[i] += dz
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
    const l = dist(dx, dz) || 1
    const q: Squad = {
      id: this.seq++, side: def.side, air: !!def.air, layer: def.side + (def.air ? 2 : 0), def, slots: [], files, rows: 0, count: 0, full: files, slim: 0,
      gapF: def.gapF, gapR: def.gapR, stretch: 0, form: 'block', bend: 1, start: [], want: [], fore: 0, trio: false, nerve: 1, muster: 0, broke: 0, rout: -9, flee: false, cap: 1e9, jolted: 0, packed: false, wary: false, struck: 0, resolve: 0, feat: 0, drive: false, trapped: -9, halt: false, dash: 0, winded: 0, volley: 0, eager: false, hw: 0, len: 0, x, z, dx: dx / l, dz: dz / l, v: 0, speed: def.speed, slow: 1, route, ri: 0,
      trail: new Float32Array(TRAIL * 2), head: 0, acc: 0, lane: 0, off: 0, left: 6, right: 6, lag: 0, limit: 1e9, aimOff: 0, yields: false, leaning: 0, caught: 0, faceX: 0, faceZ: 0, atWall: 0, wait: 0, wide: 0,
      cover: null, vehicle: -1, vehicleGen: 0, split: 0, lead: 0, rem: 1e6, mode: 'march', barge: false, version: this.ground.version, entry: 0,
      dirty: false, wave: 0, home: -1, age: 0, back: 0, rush: false, goalX: 0, goalZ: 0, rest: 0, stuck: 0, target: 0, think: 0, near: false, hitD: 0, hitL: 0, over: 0, enter: false, held: 0, lost: 0,
      tie: '', wing: 0, lurks: false, raider: false, levy: 0, fray: -9, pin: -9, dazed: 0, numb: 0, upset: 0, foeId: 0, foeSide: 0, foeT: -9, ...o,
    }
    this.trim(q)
    this.layTrail(q)
    this.list.push(q)
    this.byId.set(q.id, q)
    return q
  }
  /** Works out where each file starts, for the number of files the block has right now. */
  private trim(q: Squad) {
    const plan = FORM_PLANS[q.form]
    q.gapF = q.def.gapF * plan.gapF; q.gapR = q.def.gapR * plan.gapR * (q.stretch || 1)
    draw(q.form, q.files, q.count, q.gapF, q.gapR, q.bend, q.start, q.want, q.trio)
    q.fore = Math.max(0, -Math.min(0, ...q.start))
  }
  /** Files it takes when there is room: as many as its shape asks for, or as many as it came with. */
  private span(q: Squad) { return q.form === 'block' || q.stretch ? q.full : Math.max(1, Math.min(q.count, filesOf(q.form, q.count, q.def, 24, q.trio))) }
  /** Draws a block up in another shape. Everybody goes to the nearest place in it. */
  shape(q: Squad, form: Form, files?: number, trio = q.trio, stretch = 0) {
    if (q.form === form && q.trio === trio && q.stretch === stretch && !files || q.vehicle >= 0 || q.air) return
    q.stretch = stretch
    if (q.trio && !trio) for (const i of q.slots) if (i >= 0) this.crowd.role[i] = 0
    q.form = form
    q.trio = trio
    q.bend = form === 'vee' ? 0 : 1
    q.full = files ?? filesOf(form, Math.max(1, q.count), q.def, 24, trio)
    const n = Math.max(1, Math.min(q.count || q.full, q.full))
    if (q.count) this.redeal(q, n)
    else { q.files = n; this.trim(q); this.measure(q) }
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

  /** The way a block looks `d` metres behind its front, bends in the road included. */
  heading(q: Squad, d: number) {
    this.at(q, Math.max(0, d - .8))
    const ax = this.ox, az = this.oz
    this.at(q, d + .8)
    const dx = ax - this.ox, dz = az - this.oz, l = dist(dx, dz) || 1
    return { x: dx / l, z: dz / l }
  }

  private side(q: Squad, f: number) {
    const lat = (f - (q.files - 1) / 2) * q.gapF
    return q.split ? lat + (lat < 0 ? -q.split : q.split) : lat
  }
  measure(q: Squad) {
    q.hw = Math.max((q.files - 1) / 2 * q.gapF + q.split + q.def.r, q.vehicle >= 0 ? this.crowd.r[q.vehicle] : 0)
    q.len = q.lead + Math.max(0, q.rows - 1) * q.gapR
    if (flat(q.form)) { if (q.trio) q.len += q.gapR * .45; return }
    // The last man of any file, wherever that file starts.
    let far = 0
    for (let k = q.slots.length - 1; k >= 0 && k >= q.slots.length - q.files * 3; k--) if (q.slots[k] >= 0) far = Math.max(far, ((k / q.files) | 0) * q.gapR + q.start[k % q.files])
    q.len = q.lead + far
  }
  /** Metres behind the front at which the place of a rank and a file is. */
  private depth(q: Squad, r: number, f: number) { return q.lead + r * q.gapR + (q.start[f] ?? 0) }

  /** Gives a unit a place at the back of the block. */
  join(q: Squad, i: number) {
    const last = (q.rows - 1) * q.files
    let at = -1
    if (!flat(q.form) && q.rows) {
      // The file that is furthest from being as deep as it should.
      let least = Infinity, best = 0
      for (let f = 0; f < q.files; f++) { let d = 0; while (d < q.rows && q.slots[d * q.files + f] >= 0) d++; const v = d - (q.want[f] ?? 0); if (v < least) { least = v; best = d * q.files + f } }
      if (best < q.slots.length) at = best
      else { for (let k = 0; k < q.files; k++) q.slots.push(-1); q.rows++; at = best }
    } else if (q.rows) for (let k = 0; k < q.files; k++) {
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
    if (++q.count > q.muster) q.muster = q.count
    this.crowd.squad[i] = q.id
    this.crowd.role[i] = 0
    this.measure(q)
  }
  /** Puts every member straight onto its place. */
  settle(q: Squad) {
    const c = this.crowd
    for (let k = 0; k < q.slots.length; k++) {
      const i = q.slots[k]
      if (i < 0) continue
      this.at(q, this.depth(q, (k / q.files) | 0, k % q.files))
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
    const { want } = q
    for (;;) {
      let hi = -1, lo = 0
      for (let f = 0; f < n; f++) { if (depth[f] > 0 && (hi < 0 || depth[f] - want[f] > depth[hi] - want[hi])) hi = f; if (depth[f] - want[f] < depth[lo] - want[lo]) lo = f }
      if (hi < 0 || depth[hi] - want[hi] - depth[lo] + want[lo] < 2) break
      // The last man of the deepest file closes the shallowest one.
      const from = (depth[hi] - 1) * n + hi, to = depth[lo] * n + lo
      while (slots.length <= to) slots.push(-1)
      slots[to] = slots[from]
      slots[from] = -1
      depth[hi]--; depth[lo]++
    }
    q.rows = Math.max(...depth)
    while (slots.length < q.rows * n) slots.push(-1)
    slots.length = q.rows * n
    if (q.form !== 'block' && !q.stretch && q.count > 0) { const files = filesOf(q.form, q.count, q.def, 24, q.trio); if (files < n - 1 || files < n && q.form === 'snake') this.redeal(q, files) }
    else if (q.rows === 1 && q.count < n && q.count > 0) this.reform(q, Math.max(1, q.count))
    else if (q.count * 2 <= n && q.count > 0) this.reform(q, Math.max(2, Math.ceil(n * .6)))
    this.measure(q)
  }
  /** Hands out the places of a shape: so many to each file as it is meant to be deep, the files from left to right and each from front to back. */
  private deal(q: Squad, all: { i: number; a: number; l: number }[], files: number) {
    q.files = files
    q.slots.length = 0
    q.count = all.length
    this.trim(q)
    const depth = new Array<number>(files).fill(0), { want } = q
    for (let k = 0; k < all.length; k++) { let lo = 0; for (let f = 1; f < files; f++) if (depth[f] - want[f] < depth[lo] - want[lo] - 1e-6) lo = f; depth[lo]++ }
    all.sort((a, b) => a.l - b.l)
    q.rows = Math.max(1, ...depth)
    for (let k = q.rows * files; k > 0; k--) q.slots.push(-1)
    let at = 0
    for (let f = 0; f < files; f++) { const file = all.slice(at, at += depth[f]).sort((a, b) => b.a - a.a); for (let r = 0; r < file.length; r++) q.slots[r * files + f] = file[r].i }
    this.measure(q)
  }
  /** The same people in the same shape with another number of files. */
  private redeal(q: Squad, files: number) {
    const c = this.crowd, all: { i: number; a: number; l: number }[] = []
    for (const i of q.slots) if (i >= 0) { const rx = c.x[i] - q.x, rz = c.z[i] - q.z; all.push({ i, a: rx * q.dx + rz * q.dz, l: rx * q.dz - rz * q.dx }) }
    if (all.length) this.deal(q, all, Math.max(1, Math.min(files, all.length)))
  }
  /** Redraws the block with another number of files. People keep their order front to back and left to right. */
  reform(q: Squad, files: number) {
    if (files === q.files) return
    if (q.form !== 'block') { this.redeal(q, files); return }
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
    this.trim(q)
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
    for (const e of all) if (dist(c.x[e.i] - mx, c.z[e.i] - mz) < 9) { n++; sx += c.x[e.i]; sz += c.z[e.i] }
    if (n) { mx = sx / n; mz = sz / n }
    const l = dist(dx, dz) || 1
    dx /= l; dz /= l
    for (const e of all) { const rx = c.x[e.i] - mx, rz = c.z[e.i] - mz; e.a = rx * dx + rz * dz; e.l = rx * dz - rz * dx }
    if (q.form !== 'block') this.deal(q, all, Math.max(1, Math.min(files, all.length)))
    else {
      all.sort((a, b) => b.a - a.a)
      q.files = Math.max(1, Math.min(files, all.length))
      q.slots.length = 0
      for (let k = 0; k < all.length; k += q.files) {
        const rank = all.slice(k, k + q.files).sort((a, b) => a.l - b.l), pad = (q.files - rank.length) >> 1
        for (let f = 0; f < q.files; f++) q.slots.push(f >= pad && f < pad + rank.length ? rank[f - pad].i : -1)
      }
      q.rows = Math.ceil(all.length / q.files)
      this.trim(q)
      this.measure(q)
    }
    q.off = q.lane = 0
    let half = q.len / 2
    while (half > 0 && !q.air && (g.clearAt(mx + dx * half, mz + dz * half) < q.def.r || g.occ[g.cell(mx + dx * half, mz + dz * half)])) half -= .5
    q.x = mx + dx * half; q.z = mz + dz * half
    q.dx = dx; q.dz = dz
    q.v = 0
    q.lost = 0
    this.layTrail(q)
  }
  /** Parts a block down the middle: its right half falls in as a block of its own, as deep as the files allow. */
  part(q: Squad, files: number, o: Partial<Squad> = {}): Squad {
    const c = this.crowd, nx = q.dz, nz = -q.dx, lat = (i: number) => (c.x[i] - q.x) * nx + (c.z[i] - q.z) * nz
    const all = q.slots.filter(i => i >= 0).sort((a, b) => lat(a) - lat(b)), n = this.make(q.def, q.x, q.z, q.dx, q.dz, q.route, files, { home: q.home, mode: q.mode, speed: q.speed, full: files, tie: q.tie, ...o })
    for (const i of all.slice(all.length >> 1)) { this.leave(i); this.join(n, i) }
    for (const k of [q, n]) { k.full = files; this.rally(k, k.dx, k.dz, files) }
    return n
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
      const tx = ax - this.ox, tz = az - this.oz, l = dist(tx, tz) || 1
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
      if (moving && !q.flee) this.advance(q, dt)
      else q.v = 0
      // Held up for good, or cut off from its front: the block closes up where it stands and starts again from there. A front that waits in vain for a tail caught among others does so as well, only later.
      if (q.side && moving && !q.near && !q.feat) { q.lost = q.lag > 1.6 ? q.lost + dt : q.lag > 1.1 && q.v < .05 ? q.lost + dt * .4 : Math.max(0, q.lost - dt); if (q.lost > 1.2) { this.rally(q, q.dx, q.dz); q.think = 0 } }
      if ((this.tick + q.id) % 6 === 0) this.fit(q, dt * 6)
      if (q.form === 'vee') this.unfold(q, dt)
      q.aimOff = clamp(q.lane, Math.min(0, q.hw - q.left), Math.max(0, q.right - q.hw))
      if (!q.yields) q.off += clamp(q.aimOff - q.off, -2 * dt, 2 * dt)
      if (q.leaning) this.squareUp(q, dt)
      this.steer(q, dt, fields[q.side])
    }
  }

  /** The wings of a V reach out once it stands or fights, and fold in again on the march. */
  private unfold(q: Squad, dt: number) {
    const to = q.mode === 'march' && q.side ? 0 : 1
    if (q.bend === to) return
    q.bend += clamp(to - q.bend, -.7 * dt, .7 * dt)
    this.trim(q)
    this.measure(q)
  }
  private advance(q: Squad, dt: number) {
    // The front waits for its rank, for whoever is ahead, and for anybody who is held up by a wall: a block passes whole or not at all.
    const keep = clamp(1.35 - Math.max(q.lag, q.caught) / .85, q.drive ? .55 : 0, 1)
    const want = q.halt ? 0 : Math.max(0, Math.min(q.speed * q.slow * keep * FORM_PLANS[q.form].pace * (q.drive ? q.form === 'snake' ? WIND : DRIVE : 1), q.limit, q.cap))
    q.v += clamp(want - q.v, -16 * dt, 7 * dt)
    const { route } = q
    if (q.ri >= route.n - 1.05) { q.v = Math.min(q.v, .4); if (q.ri >= route.n - 1) q.v = 0 }
    if (q.v <= .001) return
    const f = Math.min(route.n - 1, q.ri + 2.4), i = Math.min(route.n - 1, f | 0), j = Math.min(route.n - 1, i + 1), k = f - i
    let tx = route.x[i] + (route.x[j] - route.x[i]) * k - q.x, tz = route.z[i] + (route.z[j] - route.z[i]) * k - q.z
    const l = dist(tx, tz)
    if (l > .05) {
      tx /= l; tz /= l
      const turn = Math.min(1, dt * 5)
      q.dx += (tx - q.dx) * turn; q.dz += (tz - q.dz) * turn
      const m = dist(q.dx, q.dz) || 1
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
    const m = dist(q.dx, q.dz) || 1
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
    // A wedge at a run keeps its shape: whoever meets a rock slips past it.
    if (q.drive && q.form === 'wedge') return
    if (q.mode === 'muster' && q.form === 'block') { q.left = q.right = 9; return }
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
      const l = dist(dx, dz)
      if (l < .1 || !g.inside(route.x[i], route.z[i])) continue
      dx /= l; dz /= l
      left = Math.min(left, this.reach(route.x[i], route.z[i], -dz, dx, q))
      right = Math.min(right, this.reach(route.x[i], route.z[i], dz, -dx, q))
    }
    q.left = left; q.right = right
    if (q.vehicle >= 0) return
    const most = this.span(q) - q.slim, fit = clamp(Math.floor((left + right - q.def.r * 2) / q.gapF) + 1, Math.min(2, Math.max(1, most)), Math.max(1, most))
    // A shape that has shrunk to fit a passage or its losses keeps its file in the middle.
    if (fit < q.files - (q.form === 'wedge' || q.form === 'circle' ? 1 : 0)) { q.wide = 0; this.reform(q, q.form === 'wedge' && fit % 2 === 0 ? Math.max(1, fit - 1) : fit) }
    else if (fit > q.files + (q.form === 'wedge' || q.form === 'circle' ? 1 : 0) && q.count > q.files) {
      q.wide += dt
      if (q.wide > .5) {
        q.wide = 0
        const files = q.form === 'wedge' ? Math.min(fit - (fit % 2 ? 0 : 1), q.files + 4) : Math.min(fit, q.count, q.files + 3), hw = (files - 1) / 2 * q.gapF + q.def.r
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
      if (q.barge || q.mode === 'muster' || q.drive || q.feat || q.flee) { q.held = 0; continue }
      const fx = q.x + q.dz * q.off, fz = q.z - q.dx * q.off
      const look = 1.1 + q.def.r + q.v * .45 + (q.side ? 0 : q.fore)
      let blocker: Squad | null = null, stuck: Squad | null = null, first: Squad | null = null, room = 1e9
      for (const o of list) {
        if (o === q || o.layer !== q.layer || o.mode === 'muster' || o.flee) continue
        // Those with further to go give way when two are in each other's way; otherwise nobody pushes into anybody's ranks.
        const later = o.rem > q.rem || (o.rem === q.rem && o.id > q.id)
        if (later && o.held && this.ring(q, o)) continue
        const reach = o.len + look + 12
        if (Math.abs(o.x - fx) > reach || Math.abs(o.z - fz) > reach) continue
        const wide = q.hw + o.hw - .2, keep = o.wary ? WARY : 0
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
          if (along < (later ? -.7 : -1.6) || along > look + keep) continue
          if (Math.abs(rx * q.dz - rz * q.dx) > wide) continue
          const cap = Math.max(0, (along - keep) * 2.4) + Math.max(0, o.v * (o.dx * q.dx + o.dz * q.dz)) * .97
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
      // Defenders on their way home do not wait for one another for ever: whoever has stood long enough shoulders his way through for a moment.
      if (q.side && q.mode === 'march') {
        if (q.stuck >= 0) q.stuck = q.held && q.v < .3 ? q.stuck + dt : Math.max(0, q.stuck - dt)
        if (q.stuck > PATIENCE.wait) q.stuck = -PATIENCE.push
        if (q.stuck < 0) { q.stuck = Math.min(0, q.stuck + dt); q.limit = q.speed * .6; q.held = 0; q.yields = false; continue }
      }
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
      const tx = ax - this.ox, tz = az - this.oz, l = dist(tx, tz) || 1, nx = tz / l, nz = -tx / l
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
    const dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = dist(dx, dz) || 1, rx = x - r.x[i], rz = z - r.z[i]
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
    const files = Math.min(this.span(q), Math.floor((best - .3 - q.def.r * 2) / q.gapF) + 1)
    if (files < 3) return
    q.slim = this.span(q) - files
    if (files < q.files) this.reform(q, files)
    q.lane = at
  }

  private steer(q: Squad, dt: number, field: FlowField | null) {
    const c = this.crowd, g = this.ground
    const { x, z, speed, slowT, slowK, stunT, foe, press, aim, big, barge, touch, touchId, pace, stare, act, actT, actD, reach, mom } = c
    let lag = 0, lagN = 0, slow = 0, slowN = 0, leaning = 0, caught = 0, wall = -1
    const still = q.mode === 'muster' || q.v < .3, even = flat(q.form) && !q.trio, rigid = q.form === 'turtle' || q.form === 'circle', mounted = q.def.r > .5 && !q.def.big && !q.air
    const { files, rows, slots, gapR, off, v } = q
    if (q.vehicle >= 0) {
      const i = q.vehicle
      this.at(q, 1.6)
      const sx = this.ox + q.dz * off, sz = this.oz - q.dx * off
      const k = stunT[i] > 0 ? 0 : slowT[i] > 0 ? slowK[i] : 1
      barge[i] = q.barge ? 1 : 0
      stare[i] = 0
      if (q.leaning) look(c, i, q.dx, q.dz, dt)
      lag = (sx - x[i]) * q.dx + (sz - z[i]) * q.dz
      lagN = 1; slow = k; slowN = 1
      if (touch[i] === TOUCH_WALL) { leaning = 1; caught = lag; wall = touchId[i] }
      const top = speed[i] * k
      let wx = q.dx * v + (sx - x[i]) * 3, wz = q.dz * v + (sz - z[i]) * 3
      if (q.rush) {
        const to = this.way(q, i, field), dx = to < 0 ? q.goalX - x[i] : (to % g.w) + .5 - x[i], dz = to < 0 ? q.goalZ - z[i] : Math.floor(to / g.w) + .5 - z[i], m = dist(dx, dz) || 1
        wx = dx / m * top; wz = dz / m * top
      }
      drive(c, i, wx, wz, q.rush ? top : top * 1.5, 9 * dt)
    }
    // Everybody on the same stretch of the track shares the same bearings, so they are only worked out when the depth changes.
    let last = NaN, tx = 0, tz = 0, mx = 0, mz = 0
    for (let r = 0; r < rows; r++) for (let f = 0; f < files; f++) {
      const i = slots[r * files + f]
      if (i < 0) continue
      const d = q.lead + r * gapR + (even ? 0 : q.start[f])
      if (d !== last) {
        last = d
        this.at(q, d - .8)
        const ax = this.ox, az = this.oz
        this.at(q, d + .8)
        tx = ax - this.ox; tz = az - this.oz
        const l = dist(tx, tz) || 1
        tx /= l; tz /= l
        this.at(q, d)
        mx = this.ox; mz = this.oz
      }
      stare[i] = 0
      const state = act[i]
      // Thrown, on the ground or reeling: nobody marches like that.
      if (state >= REEL) { stare[i] = 1; if (state === REEL) { c.vx[i] *= .9; c.vz[i] *= .9 } continue }
      const lat = off + this.side(q, f)
      const ex = mx + tz * lat - x[i], ez = mz - tx * lat - z[i]
      const k = stunT[i] > 0 ? 0 : slowT[i] > 0 ? slowK[i] : 1
      if (q.flee) {
        // Back the way they came, every man for himself, all over the road, but not off the map: raiders come in from the side. Whoever is shut in huddles in the middle.
        const top = speed[i] * k * 1.24, sway = Math.sin(this.tick * .03 + i * 1.7) * .5 - ((lat - off) - (ez * -tx + ex * tz)) * .06
        if (q.halt) { const dx = q.x - q.dx * q.len / 2 - x[i], dz = q.z - q.dz * q.len / 2 - z[i], m = dist(dx, dz) || 1; drive(c, i, dx / m * Math.min(top * .4, m), dz / m * Math.min(top * .4, m), top, 12 * dt) }
        else if (z[i] > 3 && x[i] > 3 && x[i] < g.w - 3) drive(c, i, (-tx + tz * sway) * top, (-tz - tx * sway) * top, top, 22 * dt)
        else drive(c, i, 0, 0, top, 22 * dt)
        continue
      }
      const along = ex * tx + ez * tz
      if (r < 2) {
        slow += k; slowN++
        if (q.vehicle < 0) { lag += Math.min(3, along); lagN++ }
        if (touch[i] === TOUCH_WALL) { leaning++; if (along >= caught) { caught = along; wall = touchId[i] } }
      }
      barge[i] = q.barge && big[i] ? 1 : 0
      // This runs for thousands of bodies thirty times a second, so what each of them wants stays in plain variables until the one call at the end.
      const top = speed[i] * k, a = aim[i], j = foe[i]
      let wx = 0, wz = 0, most = top, grip = 20
      // A charge does not stop at the first man in its way, as long as there is any push left in it.
      const through = j >= 0 && (q.drive && q.form === 'snake' || mom[i] > .22 && (q.drive || mounted)), holds = j >= 0 && !through && (rigid || r > 0 && reach[i] > .9)
      if (j >= 0 && press[i] > 0 && !through && !holds && !q.rush) {
        const dx = x[j] - x[i], dz = z[j] - z[i], m = dist(dx, dz) || 1, ux = dx / m, uz = dz / m, gap = m - c.r[i] - c.r[j]
        if (big[i] && !q.side) {
          // Giants do not dance round anybody: they walk on and hit whoever is there.
          wx = tx * top * .34; wz = tz * top * .34; grip = 14
          look(c, i, ux, uz, dt * .5)
        } else {
          // Face to face: a step in with the blow, a step back after it, and round each other in between.
          const close = Math.min(reach[i] * .6, .62), lunge = state === STRIKE && actT[i] < actD[i] * .45 ? 1 : state === STRIKE ? -.35 : 0
          const go = clamp((gap - close) * 4 + lunge, -1.3, 1.9)
          let round = Math.sin(this.tick * .045 + i * 2.17) * (big[i] ? .25 : .5)
          const g3 = c.role[i] > SHIELD ? c.lead[i] : -1
          if (g3 >= 0 && c.alive[g3] && c.foe[g3] === j) {
            // The shield has him from the front. The one with the blade goes to one side of him, the third gets behind.
            const gx = x[g3] - x[j], gz = z[g3] - z[j], gm = dist(gx, gz) || 1, away = (gx * ux + gz * uz) / -gm, side = (gx * uz - gz * ux) / gm
            // `away` is 1 right behind him. Everybody keeps to his own side on the way there.
            const way = c.role[i] === BLADE ? 1 : -1, far = c.role[i] === SHADOW ? .55 : -.25
            if (away < far) round = way * 1.25
            else if (side * way > 0) round = way * .6
          }
          wx = ux * go - uz * round; wz = uz * go + ux * round
          if (!q.side) { wx += tx * top * .1; wz += tz * top * .1 }
          most = top * .8; grip = 26
          look(c, i, ux, uz, dt * 1.7)
        }
      } else if (q.rush) {
        // Straight at the core, or along the way everyone runs when that is still far.
        const to = this.way(q, i, field), dx = to < 0 ? q.goalX - x[i] : (to % g.w) + .5 - x[i], dz = to < 0 ? q.goalZ - z[i] : Math.floor(to / g.w) + .5 - z[i], m = dist(dx, dz) || 1
        wx = dx / m * top; wz = dz / m * top
        if (j >= 0 && press[i] > 0) { wx *= .3; wz *= .3; look(c, i, x[j] - x[i], z[j] - z[i], dt * 1.5) }
      } else if (a >= 0 && !holds && !through) {
        const dx = x[a] - x[i], dz = z[a] - z[i], m = dist(dx, dz) || 1
        most = top * 1.3; grip = 30
        wx = dx / m * most; wz = dz / m * most
      } else {
        const e2 = ex * ex + ez * ez
        if (holds) look(c, i, x[j] - x[i], z[j] - z[i], dt * 1.5)
        // Whoever has a giant on his rope keeps his eyes on it.
        else if (c.rope[i] >= 0) look(c, i, x[c.rope[i]] - x[i], z[c.rope[i]] - z[i], dt * 1.5)
        // A ring looks outwards, whoever may be there.
        else if (q.form === 'circle' && still && e2 < 2) { const mid = q.lead + (q.len - q.lead) / 2, back = d - mid; look(c, i, tz * (lat - off) - tx * back, -tx * (lat - off) - tz * back, dt) }
        // Standing in the ranks, on parade or up against a wall, everybody looks the same way.
        else if (e2 < 5 && (q.leaning || still && pace[i] < .8)) look(c, i, tx, tz, dt)
        wx = tx * v + ex * 3.4; wz = tz * v + ez * 3.4; most = top * (through ? 1.35 : q.drive ? 1.8 : 1.5); grip = big[i] ? 9 : 28
        if ((e2 > 22 || (e2 > 1.2 && touch[i] === TOUCH_BOX)) && along > 0 && field && !q.air && z[i] > .5) {
          // Far from its place: it runs along the way everyone runs instead of straight at a rock.
          let n1 = field.next[g.cell(x[i], z[i])]
          // Pushed right up against the water there is no way marked: first back to where one is.
          if (n1 < 0) n1 = field.nearest(x[i], z[i], g.occ)
          const n2 = n1 >= 0 ? field.next[n1] : -1, n3 = n2 >= 0 ? field.next[n2] : -1
          if (n3 >= 0) {
            const dx = (n3 % g.w) + .5 - x[i], dz = Math.floor(n3 / g.w) + .5 - z[i], m = dist(dx, dz)
            if (m > .3) { most = top * 1.4; grip = 24; wx = dx / m * most; wz = dz / m * most }
          }
        }
      }
      drive(c, i, wx, wz, most, grip * dt)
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
  }
  /** The cell somebody who storms the core runs to next, or -1 when it is near enough to run straight at it. */
  private way(q: Squad, i: number, field: FlowField | null): number {
    const { x, z } = this.crowd, dx = q.goalX - x[i], dz = q.goalZ - z[i]
    if (dx * dx + dz * dz <= 120 || !field || q.air) return -1
    const next = field.next[this.ground.cell(x[i], z[i])]
    // Where rock and water leave no way under its feet it first goes back to where there is one.
    return next >= 0 ? field.next[next] : field.nearest(x[i], z[i], this.ground.occ)
  }

  /** Everybody in one block falls in at the back of another. */
  pour(q: Squad, into: Squad) {
    for (const i of q.slots) if (i >= 0) this.join(into, i)
    q.slots.length = q.rows = q.count = 0
  }
  /** Two thinned-out blocks of the same runners close up into one. */
  merge(max: number) {
    const list = this.list
    for (let a = 0; a < list.length; a++) {
      const q = list[a]
      if (q.cover || q.vehicle >= 0 || q.count >= q.full * 4 || q.def.big || q.age < 3 || q.feat || q.halt || q.flee) continue
      for (let b = 0; b < list.length; b++) {
        const o = list[b]
        if (o === q || o.halt || o.wary || o.flee || o.side !== q.side || o.def !== q.def || o.cover || o.vehicle >= 0 || o.mode !== q.mode || o.home !== q.home && (q.mode !== 'charge' && q.side === 1) || o.enter !== q.enter || o.tie !== q.tie || o.raider !== q.raider || o.feat) continue
        if (o.count + q.count > max || o.count + q.count > o.files * 12 || o.rem > q.rem || (o.rem === q.rem && o.id > q.id)) continue
        this.at(o, o.len)
        const rx = q.x - this.ox, rz = q.z - this.oz
        if (rx * rx + rz * rz > 16 || o.dx * q.dx + o.dz * q.dz < .5) continue
        this.pour(q, o)
        this.remove(q)
        a--
        break
      }
    }
  }
}
