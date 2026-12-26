// Everything that flies: bullets, shells, missiles, rays and breaths of fire. Each of them is really somewhere, so a shield
// in the way stops it, a rock swallows it, whoever stands in front takes it for those behind, and a shell can be shot down.
import { ARMS, armNumber, HEIGHT, IS_AIR, OWNER_OF, RADIUS, UNITS } from './content'
import { BLAST, CELL, DEFLECTED, DOME_HIT, DOWN, FIZZLE, FLESH, GH, GROUND, GW, HIT, NOTHING, RICOCHET, SHIELD, STEP, WALL, WAVE } from './crowd'
import type { Battle, Struct } from './engine'
import type { Dome } from './fields'
import { H, W } from './maps'
import type { Weapon } from './types'
import { hyp, hyp3 } from './vec'
import { MIRRORED, PLAINLY } from './witness'

export const SHOTS = 3000
/** Beams, their leaps and breaths, for the picture: they are over at once, so they only exist as events. */
export const BEAM = 40, ARC = 41, BREATH = 42
/** Rocks and ridges are this high, wrecks a share of their body. */
const ROCK = 2.6, WRECK = .55
/** How high buildings stand in the way of shots. */
const TALL = { core: 9, camp: 3.6, tower: 5.2, hall: 4, turret: 2.2, thing: 3, site: 3 } as const
/** Missiles turn by this many radians a second, and shoot up at first. */
const NIMBLE = 5.2
/** Share of a blow that is left at the rim of a blast, for harm and for push. */
const RIM_HARM = .4, RIM_PUSH = .55
/** A shield wall takes this share of a blast off whoever stands behind it. */
const COVERED = .3

/** Who shoots, from where, and how hard. One object is used again and again. */
export interface Origin { side: number; duty: number; post: number; by: number; x: number; y: number; z: number; might: number; force: number; grade: number; /** Everything beyond the plain weapon: how much more it does to buildings. */ raze: number }

const f32 = () => new Float32Array(SHOTS), i32 = () => new Int32Array(SHOTS), u8 = () => new Uint8Array(SHOTS)
export class Shots {
  static readonly fixed = ['lookOf']
  top = 0
  readonly alive = u8(); readonly arm = new Int16Array(SHOTS); readonly side = u8(); readonly duty = u8(); readonly post = new Int8Array(SHOTS); readonly grade = u8()
  readonly x = f32(); readonly y = f32(); readonly z = f32(); readonly px = f32(); readonly py = f32(); readonly pz = f32()
  readonly vx = f32(); readonly vy = f32(); readonly vz = f32(); readonly g = f32()
  readonly born = f32(); private readonly until = f32(); readonly might = f32(); private readonly raze = f32(); private readonly force = f32()
  private readonly by = i32(); private readonly foe = i32(); private readonly foeGen = new Uint16Array(SHOTS); private readonly left = u8(); private readonly hops = u8(); private readonly last = i32()
  /** Can be shot down on its way. */
  readonly soft = u8()
  /** For the books only: why it flies, and who has sent it, for good. */
  private readonly why = u8(); private readonly whose = i32()
  private free: number[] = []
  /** The number of a weapon, for whoever only wants to show it. */
  readonly lookOf = armNumber
  // ---- what the last look along a line has met
  private hitT = 0; private hitKind = NOTHING; private hitBody = -1; private hitStruct: Struct | null = null; private hitDome: Dome | null = null
  private readonly passed: { j: number; t: number }[] = []
  /** Who stands close enough to the line to be looked at. */
  private readonly close: number[] = []

  constructor(private readonly battle: Battle) {}

  // ---- sending something off ---------------------------------------------------------------
  /** One shot at a body, a building or a spot. */
  fire(arm: number, from: Origin, foe: number, mark: Struct | null, tx?: number, ty?: number, twist = 0) {
    const w = ARMS[arm], { battle } = this, { crowd, random } = battle
    let x = tx ?? 0, y = ty ?? 0, z = 0, vx = 0, vy = 0
    if (foe >= 0) { x = crowd.x[foe]; y = crowd.y[foe]; z = crowd.z[foe] + (crowd.act[foe] === DOWN ? .3 : HEIGHT[crowd.type[foe]] * .55); vx = crowd.vx[foe] + crowd.kx[foe]; vy = crowd.vy[foe] + crowd.ky[foe] }
    else if (mark) { x = mark.x; y = mark.y; z = mark.kind === 'core' ? 3 : 1.5 }
    if (w.kind === 'beam') { this.beam(arm, from, x, y, z); return }
    if (w.kind === 'cone') { this.breathe(arm, from, Math.atan2(y - from.y, x - from.x) + twist); return }
    if (w.kind === 'ray') { this.plough(arm, from, x + vx * .4, y + vy * .4); return }
    const n = this.free.pop() ?? (this.top < SHOTS ? this.top++ : -1)
    if (n < 0) return
    const speed = w.speed ?? 50, near = hyp(x - from.x, y - from.y) || .1, spread = w.spread ?? .02, time = battle.time
    let life = near / speed
    // Everybody aims where the other one is going to be.
    x += vx * life * .8; y += vy * life * .8
    const dx = x - from.x, dy = y - from.y, d = hyp(dx, dy) || .1
    life = d / speed
    this.alive[n] = 1; this.arm[n] = arm; this.side[n] = from.side; this.duty[n] = from.duty; this.post[n] = from.post; this.grade[n] = from.grade
    this.x[n] = this.px[n] = from.x; this.y[n] = this.py[n] = from.y; this.z[n] = this.pz[n] = from.z
    this.might[n] = w.damage * from.might; this.raze[n] = w.damage * from.might * from.raze * (w.vs?.building ?? 1); this.force[n] = from.force
    this.by[n] = from.by; this.foe[n] = foe; this.foeGen[n] = foe >= 0 ? crowd.gen[foe] : 0; this.born[n] = time; this.last[n] = -1
    this.left[n] = w.pierce ?? 0; this.hops[n] = w.bounce ?? 0; this.soft[n] = Number(w.kind === 'lob' || !!w.homing)
    this.why[n] = battle.cause; this.whose[n] = from.by >= 0 ? battle.author || crowd.idOf(from.by) : battle.author
    if (w.kind === 'lob') {
      const off = spread * d, a = random() * Math.PI * 2, r = off * Math.sqrt(random()), gx = x + Math.cos(a) * r, gy = y + Math.sin(a) * r, fly = Math.max(.5, life), top = 1.4 + d * (d > 40 ? .3 : .21)
      this.g[n] = 8 * top / (fly * fly); this.vx[n] = (gx - from.x) / fly; this.vy[n] = (gy - from.y) / fly; this.vz[n] = this.g[n] * fly / 2 - from.z / fly; this.until[n] = time + fly + 1.5
    } else {
      const a = Math.atan2(dy, dx) + (random() + random() - 1) * spread * (w.homing ? 1.6 : 1) + twist, up = (z - from.z) / Math.max(1, d) + (random() + random() - 1) * spread * .5 + (w.homing ? .35 + random() * .4 : 0), pace = w.homing ? speed * .5 : speed
      this.g[n] = 0; this.vx[n] = Math.cos(a) * pace; this.vy[n] = Math.sin(a) * pace; this.vz[n] = up * pace; this.until[n] = time + (w.homing ? 3.4 : Math.max(w.range * 1.45, d * 1.25) / speed)
    }
  }
  /** Sends a shot that is on its way somewhere else. */
  private turnBack(n: number, x: number, y: number, z: number, side: number, by: number) {
    const speed = hyp3(this.vx[n], this.vy[n], this.vz[n]), dx = x - this.x[n], dy = y - this.y[n], dz = z - this.z[n], d = hyp3(dx, dy, dz) || 1
    this.vx[n] = dx / d * speed; this.vy[n] = dy / d * speed; this.vz[n] = dz / d * speed; this.side[n] = side; this.by[n] = by; this.foe[n] = -1; this.last[n] = -1
    this.until[n] = this.battle.time + 24 / speed; this.duty[n] = 0; this.post[n] = -1
  }
  private stop(n: number) { this.alive[n] = 0; this.free.push(n) }

  // ---- looking along a line ----------------------------------------------------------------
  /** Finds the first thing a shot of a side meets between two points. With `through` it lists the bodies it passes on the way instead. */
  private look(side: number, duty: number, post: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, through: boolean, skip = -1, breach = false, needle = false) {
    const { battle, passed, close } = this, { crowd } = battle, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, flat = dx * dx + dy * dy || 1e-6, len = Math.sqrt(flat)
    let best = 1.0001, kind: number = NOTHING, body = -1, struct: Struct | null = null, dome: Dome | null = null
    if (z1 <= 0 && dz < 0) { best = Math.max(0, z0 / -dz); kind = GROUND }
    // ---- rocks and buildings
    if (Math.min(z0, z1) < ROCK) {
      const { wall } = crowd
      for (let k = 1, n = Math.ceil(len / .7); k <= n; k++) {
        const t = k / n
        if (t >= best) break
        const cx = (x0 + dx * t) | 0, cy = (y0 + dy * t) | 0
        if (cx >= 0 && cy >= 0 && cx < W && cy < H && wall[cy * W + cx] && z0 + dz * t < ROCK) { best = t; kind = WALL; break }
      }
    }
    for (let part = 0, parts = Math.ceil(len / 7); part < parts; part++) for (const s of battle.structsNear(x0 + dx * (part + .5) / parts, y0 + dy * (part + .5) / parts)) {
      if (s.side === side || s.kind === 'site') continue
      const ox = s.x - x0, oy = s.y - y0, mid = (ox * dx + oy * dy) / flat, off = (ox * dy - oy * dx) ** 2 / flat, r = s.r * .9
      if (off > r * r) continue
      const t = Math.max(0, mid - Math.sqrt(r * r - off) / len)
      if (t > best || t > 1 || mid < 0 && (ox * ox + oy * oy) > r * r || z0 + dz * t > TALL[s.kind]) continue
      best = t; kind = WALL; struct = s as Struct
    }
    for (const j of crowd.wrecks) {
      if (j === skip) continue
      const r = RADIUS[crowd.type[j]] * .75, ox = crowd.x[j] - x0, oy = crowd.y[j] - y0, mid = (ox * dx + oy * dy) / flat, off = (ox * dy - oy * dx) ** 2 / flat
      if (off > r * r || mid < 0 || mid > 1) continue
      const t = Math.max(0, mid - Math.sqrt(r * r - off) / len)
      if (t < best && z0 + dz * t < HEIGHT[crowd.type[j]] * WRECK) { best = t; kind = WALL; struct = null }
    }
    if (Math.min(z0, z1) < 3) for (const p of battle.fields.pillars) {
      const ox = p.x - x0, oy = p.y - y0, mid = (ox * dx + oy * dy) / flat, off = (ox * dy - oy * dx) ** 2 / flat
      if (off > p.r * p.r || mid < 0 || mid > 1) continue
      const t = Math.max(0, mid - Math.sqrt(p.r * p.r - off) / len)
      if (t < best && z0 + dz * t < p.h) { best = t; kind = WALL; struct = null }
    }
    // ---- domes keep out whatever comes from outside
    if (!needle) for (const d of battle.fields.domes) {
      if (d.side === side || d.hp <= 0) continue
      const ox = x0 - d.x, oy = y0 - d.y, c = ox * ox + oy * oy + z0 * z0 - d.r * d.r
      if (c <= 0) continue
      const a = flat + dz * dz, b = ox * dx + oy * dy + z0 * dz, disc = b * b - a * c
      if (disc < 0 || b >= 0) continue
      const t = (-b - Math.sqrt(disc)) / a
      if (t >= 0 && t < best) { best = t; kind = DOME_HIT; dome = d }
    }
    // ---- shields in the hand stop it for everybody behind them
    if (!breach) for (const j of crowd.bearers) {
      if (crowd.side[j] === side || crowd.guard[j] <= 0 || !crowd.hostile(duty, post, j)) continue
      const type = crowd.type[j], half = crowd.shieldWidth(j), fx = Math.cos(crowd.face[j]), fy = Math.sin(crowd.face[j]), cx = crowd.x[j] + fx * (RADIUS[type] + .3), cy = crowd.y[j] + fy * (RADIUS[type] + .3)
      const s0 = (x0 - cx) * fx + (y0 - cy) * fy
      if (s0 < -.25) continue
      const s1 = (x1 - cx) * fx + (y1 - cy) * fy
      if (s1 >= 0 || s0 <= s1) continue
      const t = Math.max(0, s0) / (s0 - s1)
      if (t >= best || Math.abs((x0 + dx * t - cx) * -fy + (y0 + dy * t - cy) * fx) > half) continue
      const z = z0 + dz * t - crowd.z[j]
      if (z < 0 || z > HEIGHT[type] * 1.12) continue
      best = t; kind = SHIELD; body = j; struct = null
    }
    // ---- bodies
    passed.length = close.length = 0
    const pad = 1.1, bx0 = Math.max(0, ((Math.min(x0, x1) - pad) / CELL) | 0), bx1 = Math.min(GW - 1, ((Math.max(x0, x1) + pad) / CELL) | 0), by0 = Math.max(0, ((Math.min(y0, y1) - pad) / CELL) | 0), by1 = Math.min(GH - 1, ((Math.max(y0, y1) + pad) / CELL) | 0)
    for (let e = 0; e < 3; e++) if (e !== side) { const heads = crowd.first[e]; for (let cy = by0; cy <= by1; cy++) for (let cx = bx0; cx <= bx1; cx++) for (let j = heads[cy * GW + cx]; j >= 0; j = crowd.next[j]) if (RADIUS[crowd.type[j]] <= 1) close.push(j) }
    for (const j of crowd.bigs) close.push(j)
    for (const j of close) {
      if (j === skip || crowd.side[j] === side || crowd.hp[j] <= 0) continue
      const type = crowd.type[j], r = RADIUS[type] * (IS_AIR[type] ? 1.1 : 1) + .06, ox = crowd.x[j] - x0, oy = crowd.y[j] - y0, mid = (ox * dx + oy * dy) / flat, off = (ox * dy - oy * dx) ** 2 / flat
      if (off > r * r) continue
      const t = through ? mid : Math.max(0, mid - Math.sqrt(r * r - off) / len)
      if (through ? t <= 0 || t > 1 : t >= best || mid + Math.sqrt(r * r - off) / len < 0) continue
      const z = z0 + dz * t - crowd.z[j]
      if (z < -.15 || z > (crowd.act[j] === DOWN ? .55 : HEIGHT[type]) + .1 || !crowd.hostile(duty, post, j)) continue
      if (through) passed.push({ j, t }); else { best = t; kind = FLESH; body = j; struct = null }
    }
    if (through) { passed.sort((a, b) => a.t - b.t); while (passed.length && passed[passed.length - 1].t > best) passed.pop() }
    this.hitT = Math.min(1, best); this.hitKind = kind; this.hitBody = body; this.hitStruct = struct; this.hitDome = dome
  }

  // ---- one step ----------------------------------------------------------------------------
  step() {
    const { battle, x, y, z, px, py, pz, vx, vy, vz } = this, { time } = battle
    for (let n = 0; n < this.top; n++) {
      if (!this.alive[n]) continue
      const w = ARMS[this.arm[n]]
      battle.cause = this.why[n]; battle.author = this.whose[n]
      px[n] = x[n]; py[n] = y[n]; pz[n] = z[n]
      if (time > this.until[n]) { if (w.splash && w.kind !== 'lob') this.burst(n, w); this.note(n, FIZZLE); this.stop(n); continue }
      if (w.homing) this.steer(n, w)
      if (this.g[n]) vz[n] -= this.g[n] * STEP
      const nx = x[n] + vx[n] * STEP, ny = y[n] + vy[n] * STEP, nz = z[n] + vz[n] * STEP
      if (w.kind === 'lob') {
        // Goes over everybody's heads; only a dome is in its way.
        const dome = this.vault(n, nx, ny, nz)
        x[n] = nx; y[n] = ny; z[n] = nz
        if (dome) { this.dash(n, w, dome); continue }
        if (nz <= 0 && vz[n] < 0) { z[n] = 0; this.touchdown(n, w) }
        continue
      }
      const through = this.left[n] > 0
      this.look(this.side[n], this.duty[n], this.post[n], x[n], y[n], z[n], nx, ny, nz, through, this.last[n], !!w.breach, !!w.needle)
      const { hitT: t, hitKind: kind, hitBody: j, hitStruct: struct, hitDome: dome, passed } = this
      if (through) for (const { j: victim, t: at } of passed) {
        if (!this.left[n]) break
        this.left[n]--
        this.pierce(n, w, victim, x[n] + vx[n] * STEP * at, y[n] + vy[n] * STEP * at, z[n] + vz[n] * STEP * at)
      }
      x[n] += vx[n] * STEP * t; y[n] += vy[n] * STEP * t; z[n] += vz[n] * STEP * t
      if (through && !this.left[n]) { this.stop(n); continue }
      if (kind === NOTHING) { if (x[n] < -8 || y[n] < -8 || x[n] > W + 8 || y[n] > H + 8) this.stop(n); continue }
      if (dome) { this.dash(n, w, dome); continue }
      this.arrive(n, w, kind, j, struct)
    }
    battle.cause = PLAINLY; battle.author = 0
    while (this.top > 0 && !this.alive[this.top - 1]) this.top--
    if (this.free.length) this.free = this.free.filter(n => n < this.top)
  }
  private note(n: number, kind: number, a = 0, size = 1) { this.battle.crowd.note(kind, this.x[n], this.y[n], this.z[n], this.vx[n], this.vy[n], size, this.side[n], this.arm[n], -1, a, n) }
  /** Missiles bend towards whoever they are after, and find somebody else once he is gone. */
  private steer(n: number, w: Weapon) {
    const { crowd, ticks, time } = this.battle, { vx, vy, vz } = this
    let j = this.foe[n]
    if (j >= 0 && (crowd.alive[j] !== 1 || crowd.gen[j] !== this.foeGen[n] || crowd.hp[j] <= 0)) j = this.foe[n] = -1
    if (j < 0 && (ticks + n) % 5 === 0) { j = this.foe[n] = crowd.nearest(this.side[n], this.duty[n], this.post[n], this.x[n], this.y[n], 9, w); if (j >= 0) this.foeGen[n] = crowd.gen[j] }
    const speed = hyp3(vx[n], vy[n], vz[n]) || 1, wish = Math.min((w.speed ?? 18) * 1.25, speed + (w.speed ?? 18) * 1.6 * STEP), age = time - this.born[n]
    let gx = vx[n] / speed, gy = vy[n] / speed, gz = vz[n] / speed
    if (j >= 0) {
      const ox = crowd.x[j] - this.x[n], oy = crowd.y[j] - this.y[n], oz = crowd.z[j] + HEIGHT[crowd.type[j]] * .55 - this.z[n], d = hyp3(ox, oy, oz) || 1, turn = Math.min(1, NIMBLE * Math.min(1.6, .25 + age * 1.6) * STEP)
      gx += (ox / d - gx) * turn; gy += (oy / d - gy) * turn; gz += (oz / d - gz) * turn
      const len = hyp3(gx, gy, gz) || 1
      gx /= len; gy /= len; gz /= len
    } else gz -= .25 * STEP
    vx[n] = gx * wish; vy[n] = gy * wish; vz[n] = gz * wish
  }
  /** Whether a shell falls onto an enemy dome in this step. */
  private vault(n: number, nx: number, ny: number, nz: number): Dome | null {
    for (const d of this.battle.fields.domes) if (d.side !== this.side[n] && d.hp > 0) {
      const before = (this.x[n] - d.x) ** 2 + (this.y[n] - d.y) ** 2 + this.z[n] ** 2, after = (nx - d.x) ** 2 + (ny - d.y) ** 2 + nz * nz
      if (before > d.r * d.r && after <= d.r * d.r) return d
    }
    return null
  }
  private dash(n: number, w: Weapon, dome: Dome) {
    this.battle.fields.strike(dome, Math.max(this.might[n], this.raze[n] * .5) * (w.crack ?? (w.splash ? 1.5 : 1)))
    this.note(n, DOME_HIT, dome.id, Math.min(3, this.might[n] / 40 + (w.splash ?? 0) * .5))
    this.stop(n)
  }
  private burst(n: number, w: Weapon) { this.blast(w, this.arm[n], this.side[n], this.duty[n], this.post[n], this.x[n], this.y[n], this.z[n], w.splash!, this.might[n], this.raze[n], (w.push ?? 0) * this.force[n], w.lift ?? .4, this.by[n], this.vx[n], this.vy[n]) }
  /** A shell comes down. */
  private touchdown(n: number, w: Weapon) {
    const { fields } = this.battle
    this.burst(n, w)
    if (w.pool) fields.pour({ x: this.x[n], y: this.y[n], r: w.pool[0], side: this.side[n], duty: this.duty[n], post: this.post[n], dps: w.pool[2] * this.might[n] / w.damage, until: this.battle.time + w.pool[1], look: w.look === 'acid' ? 'acid' : 'fire', slow: w.look === 'acid' ? .25 : 0 })
    this.battle.skills.landing(this.arm[n], this.side[n], this.duty[n], this.post[n], this.by[n], this.x[n], this.y[n], this.might[n] / w.damage, this.force[n])
    this.stop(n)
  }
  private pierce(n: number, w: Weapon, j: number, hx: number, hy: number, hz: number) {
    const speed = hyp(this.vx[n], this.vy[n]) || 1
    this.battle.crowd.harm(j, this.might[n], w, this.side[n], this.by[n], this.vx[n] / speed, this.vy[n] / speed, this.force[n], hx, hy, hz, 2)
  }
  /** A shot meets something. */
  private arrive(n: number, w: Weapon, kind: number, j: number, struct: Struct | null) {
    const { battle } = this, { crowd } = battle, speed = hyp(this.vx[n], this.vy[n]) || 1, dx = this.vx[n] / speed, dy = this.vy[n] / speed
    if (w.splash) { this.burst(n, w); this.stop(n); return }
    if (kind === FLESH || kind === SHIELD) {
      const met = crowd.harm(j, this.might[n], w, this.side[n], this.by[n], dx, dy, this.force[n], this.x[n], this.y[n], this.z[n], kind === SHIELD ? 1 : 2)
      if (met === SHIELD) {
        // A mirror sends it back to where it came from.
        const type = crowd.type[j], chance = UNITS[type].skill.chance?.[battle.drillOf(crowd.side[j], type)] ?? 0, by = this.by[n]
        if (chance && by >= 0 && crowd.alive[by] === 1 && crowd.side[by] === this.side[n] && battle.random() < chance) {
          this.note(n, DEFLECTED); crowd.feats.deflected++
          this.turnBack(n, crowd.x[by], crowd.y[by], crowd.z[by] + HEIGHT[crowd.type[by]] * .5, crowd.side[j], j)
          this.why[n] = MIRRORED; this.whose[n] = crowd.idOf(j); battle.witness?.reflected(j, by)
          return
        }
      } else if (this.hops[n]) {
        // Leaps on to the next one.
        const next = this.other(n, j, 7)
        if (next >= 0) { this.hops[n]--; this.note(n, RICOCHET); this.turnBack(n, crowd.x[next], crowd.y[next], crowd.z[next] + HEIGHT[crowd.type[next]] * .5, this.side[n], this.by[n]); this.last[n] = j; this.might[n] *= .85; if (w.homing) { this.foe[n] = next; this.foeGen[n] = crowd.gen[next]; this.until[n] = battle.time + 2 } return }
      }
    } else if (struct) {
      battle.batter(struct, this.raze[n], this.side[n], OWNER_OF[this.arm[n]] ?? -1)
      crowd.note(HIT, this.x[n], this.y[n], this.z[n], dx, dy, Math.min(3, this.raze[n] / 30), this.side[n], this.arm[n], -1, WALL, -1)
    } else crowd.note(HIT, this.x[n], this.y[n], Math.max(0, this.z[n]), dx, dy, Math.min(2, this.might[n] / 40), this.side[n], this.arm[n], -1, kind === GROUND ? GROUND : WALL, -1)
    if (w.pool) battle.fields.pour({ x: this.x[n], y: this.y[n], r: w.pool[0], side: this.side[n], duty: this.duty[n], post: this.post[n], dps: w.pool[2], until: battle.time + w.pool[1], look: 'fire', slow: 0 })
    this.stop(n)
  }
  /** Somebody else close by, for whatever leaps on. */
  private other(n: number, not: number, reach: number): number {
    const { crowd } = this.battle
    let best = -1, near = reach
    for (const j of crowd.around(this.side[n], this.duty[n], this.post[n], this.x[n], this.y[n], reach)) {
      const d = hyp(crowd.x[j] - this.x[n], crowd.y[j] - this.y[n])
      if (j !== not && d < near && Math.abs(crowd.z[j] - this.z[n]) < 3) { near = d; best = j }
    }
    return best
  }

  // ---- blasts, beams and breaths -------------------------------------------------------------
  /** Whether a shield of its own side stands between a spot and a body. */
  private screened(j: number, x: number, y: number) {
    const { crowd } = this.battle, side = crowd.side[j], bx = crowd.x[j], by = crowd.y[j]
    for (const k of crowd.bearers) {
      if (k === j || crowd.side[k] !== side || crowd.guard[k] <= 0) continue
      const ox = crowd.x[k] - bx, oy = crowd.y[k] - by
      if (ox * ox + oy * oy > 16) continue
      const type = crowd.type[k], fx = Math.cos(crowd.face[k]), fy = Math.sin(crowd.face[k]), cx = crowd.x[k] + fx * (RADIUS[type] + .3), cy = crowd.y[k] + fy * (RADIUS[type] + .3), s0 = (x - cx) * fx + (y - cy) * fy, s1 = (bx - cx) * fx + (by - cy) * fy
      if (s0 < -.4 || s1 >= 0) continue
      const t = Math.max(0, s0) / (Math.max(0, s0) - s1)
      if (Math.abs((x + (bx - x) * t - cx) * -fy + (y + (by - y) * t - cy) * fx) < crowd.shieldWidth(k)) return true
    }
    return false
  }
  /** Something goes off: it hurts and throws everybody around, less towards the rim, and shakes the buildings. */
  blast(w: Weapon | null, arm: number, side: number, duty: number, post: number, x: number, y: number, z: number, r: number, damage: number, raze: number, push: number, lift: number, by: number, vx = 0, vy = 0, quiet = false) {
    const { battle } = this, { crowd, fields } = battle, speed = hyp(vx, vy) || 1
    let hits = 0
    if (!quiet) crowd.note(BLAST, x, y, z, vx / speed, vy / speed, r, side, arm, -1, damage, by)
    for (const j of [...crowd.around(side, duty, post, x, y, r)]) {
      const type = crowd.type[j], ox = crowd.x[j] - x, oy = crowd.y[j] - y, oz = Math.max(0, crowd.z[j] - z, z - crowd.z[j] - HEIGHT[type]), flat = Math.max(0, hyp(ox, oy) - RADIUS[type]), d = hyp(flat, oz)
      if (d > r || w?.prey === 'ground' && IS_AIR[type] || w?.prey === 'air' && !IS_AIR[type]) continue
      const dome = fields.over(crowd.side[j], crowd.x[j], crowd.y[j], crowd.z[j])
      if (dome && (x - dome.x) ** 2 + (y - dome.y) ** 2 + z * z > dome.r * dome.r) continue
      const far = d / r, len = hyp(ox, oy), a = len > .25 ? Math.atan2(oy, ox) : Math.atan2(vy, vx) + (j % 7 - 3) * .3, dx = Math.cos(a), dy = Math.sin(a), part = w?.kind !== 'lob' && this.screened(j, x, y) ? COVERED : 1
      hits++
      crowd.harm(j, damage * (1 - (1 - RIM_HARM) * far) * part, w, side, by, dx, dy, 0, crowd.x[j] - dx * RADIUS[type], crowd.y[j] - dy * RADIUS[type], Math.max(.3, z), 0, push * (1 - (1 - RIM_PUSH) * far) * part, lift)
    }
    if (hits) battle.witness?.blast(w, side, by, hits, x, y)
    if (raze > 0) battle.shake(side, duty, post, x, y, r, raze, OWNER_OF[arm] ?? -1)
    if (push > 3) for (const j of crowd.litter) {
      // The fallen are thrown about as well.
      const ox = crowd.x[j] - x, oy = crowd.y[j] - y
      if (Math.abs(ox) < r && Math.abs(oy) < r) { const d = hyp(ox, oy) || .1; if (d < r) crowd.shove(j, ox / d, oy / d, push * (1 - d / r * .5), lift) }
    }
  }
  /** A shock through the ground without a weapon behind it. */
  quake(side: number, x: number, y: number, r: number, damage: number, push: number, lift: number, w: Weapon | null, by = -1, duty = 0, post = -1) { this.blast(w, -1, side, duty, post, x, y, .2, r, damage, damage, push, lift, by, 0, 0, true) }

  /** A ray is there at once. It burns whoever stands in it, and may leap on or go through. */
  beam(arm: number, from: Origin, x: number, y: number, z: number) {
    const w = ARMS[arm], { battle } = this, { crowd, fields } = battle, far = hyp3(x - from.x, y - from.y, z - from.z) || 1, reach = w.pierce ? far + 9 : far + 2, dx = (x - from.x) / far, dy = (y - from.y) / far, dz = (z - from.z) / far, flat = hyp(dx, dy) || 1
    let ex = from.x + dx * reach, ey = from.y + dy * reach, ez = from.z + dz * reach
    if (w.pierce && ez < .6) ez = .6
    this.look(from.side, from.duty, from.post, from.x, from.y, from.z, ex, ey, ez, !!w.pierce)
    const { hitT: t, hitKind: kind, hitBody: j, hitStruct: struct, hitDome: dome } = this, passed = w.pierce ? this.passed.slice(0, w.pierce + 1) : []
    ex = from.x + (ex - from.x) * t; ey = from.y + (ey - from.y) * t; ez = from.z + (ez - from.z) * t
    const damage = w.damage * from.might, note = (what: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, met: number, id: number) => crowd.note(what, x0, y0, z0, x1, y1, z1, from.side, arm, met, from.by, id)
    note(BEAM, from.x, from.y, from.z, ex, ey, ez, kind, j)
    for (const { j: victim, t: at } of passed) crowd.harm(victim, damage, w, from.side, from.by, dx / flat, dy / flat, from.force, from.x + dx * reach * at, from.y + dy * reach * at, -1, 2)
    if (dome) { fields.strike(dome, damage); crowd.note(DOME_HIT, ex, ey, ez, dx, dy, Math.min(3, damage / 40), from.side, arm, -1, dome.id); return }
    if (struct) { battle.batter(struct, damage * from.raze * (w.vs?.building ?? 1), from.side, OWNER_OF[arm] ?? -1); crowd.note(HIT, ex, ey, ez, dx, dy, Math.min(3, damage / 40), from.side, arm, -1, WALL, -1) }
    if (j < 0 || kind !== FLESH && kind !== SHIELD) return
    const met = crowd.harm(j, damage, w, from.side, from.by, dx / flat, dy / flat, from.force, ex, ey, ez, kind === SHIELD ? 1 : 2)
    if (met === SHIELD || !w.chain) return
    // ---- and on to the next one, a little weaker each time
    const seen = new Set([j])
    let at = j, left = damage
    for (let k = 0; k < w.chain; k++) {
      let next = -1, near = 5
      for (const o of crowd.around(from.side, from.duty, from.post, crowd.x[at], crowd.y[at], near)) {
        const d = hyp3(crowd.x[o] - crowd.x[at], crowd.y[o] - crowd.y[at], (crowd.z[o] - crowd.z[at]) * .7)
        if (!seen.has(o) && d < near) { near = d; next = o }
      }
      if (next < 0) break
      const ox = crowd.x[next] - crowd.x[at], oy = crowd.y[next] - crowd.y[at], d = hyp(ox, oy) || 1
      left *= .82; seen.add(next)
      note(ARC, crowd.x[at], crowd.y[at], crowd.z[at] + HEIGHT[crowd.type[at]] * .6, crowd.x[next], crowd.y[next], crowd.z[next] + HEIGHT[crowd.type[next]] * .6, FLESH, next)
      crowd.harm(next, left, w, from.side, from.by, ox / d, oy / d, from.force * .7)
      at = next
    }
  }
  /** A ray from above that ploughs a furrow through whoever stands there. */
  private plough(arm: number, from: Origin, x: number, y: number) {
    const w = ARMS[arm], { battle } = this, { crowd, fields } = battle
    if (from.by < 0) return
    const type = crowd.type[from.by], { skill } = UNITS[type], rank = battle.drillOf(from.side, type), long = skill.reach![rank], half = skill.area![rank], a = Math.atan2(y - from.y, x - from.x) + (battle.random() - .5) * .9, dx = Math.cos(a), dy = Math.sin(a)
    fields.roll({ look: 'sun', side: from.side, duty: from.duty, post: from.post, by: from.by, x: x - dx * long * .4, y: y - dy * long * .4, dx, dy, speed: 9.5, half, left: long, damage: w.damage * from.might, push: (w.push ?? 0) * from.force, lift: w.lift ?? .4, mend: 0, weapon: w })
    crowd.note(WAVE, x - dx * long * .4, y - dy * long * .4, 0, dx, dy, half, from.side, arm, type, long, from.by)
    if (from.raze) battle.shake(from.side, from.duty, from.post, x, y, long * .5, w.damage * from.might * from.raze * (w.vs?.building ?? 1) * 1.6, OWNER_OF[arm] ?? -1)
    if (rank > 1) for (let k = 0; k < 3; k++) fields.pour({ x: x + dx * long * (k * .3 - .3), y: y + dy * long * (k * .3 - .3), r: half * 1.1, side: from.side, duty: from.duty, post: from.post, dps: skill.damage![rank] * from.might, until: battle.time + 3, look: 'fire', slow: 0 })
  }
  /** Washes over everybody in a wedge. Shields and rocks keep it off. */
  breathe(arm: number, from: Origin, facing: number) {
    const w = ARMS[arm], { battle } = this, { crowd } = battle, half = (w.arc ?? .8) / 2, fx = Math.cos(facing), fy = Math.sin(facing), damage = w.damage * from.might
    crowd.note(BREATH, from.x, from.y, from.z, fx, fy, w.range, from.side, arm, -1, w.arc ?? .8, from.by)
    for (const j of [...crowd.around(from.side, from.duty, from.post, from.x, from.y, w.range)]) {
      const type = crowd.type[j], ox = crowd.x[j] - from.x, oy = crowd.y[j] - from.y, d = hyp(ox, oy) || .01
      if (IS_AIR[type] && w.prey === 'ground' || crowd.z[j] > 9 || Math.acos(Math.max(-1, Math.min(1, (ox * fx + oy * fy) / d))) > half + RADIUS[type] / Math.max(1, d) || !crowd.sees(from.x, from.y, crowd.x[j], crowd.y[j])) continue
      const part = this.screened(j, from.x, from.y) ? w.seep ?? 0 : 1
      if (part) crowd.harm(j, damage * (1 - .4 * d / w.range) * part, w, from.side, from.by, ox / d, oy / d, from.force)
    }
    if (from.raze) battle.shake(from.side, from.duty, from.post, from.x + fx * w.range * .7, from.y + fy * w.range * .7, w.range * .45, damage * from.raze * (w.vs?.building ?? 1), OWNER_OF[arm] ?? -1)
    if (w.pool) battle.fields.pour({ x: from.x + fx * w.range * .7, y: from.y + fy * w.range * .7, r: w.pool[0], side: from.side, duty: from.duty, post: from.post, dps: w.pool[2], until: battle.time + w.pool[1], look: 'fire', slow: 0 })
  }

  /** The closest shell or missile of the other side that flies past a spot, or -1. */
  incoming(side: number, x: number, y: number, reach: number): number {
    let best = -1, near = reach * reach
    for (let n = 0; n < this.top; n++) if (this.alive[n] && this.soft[n] && this.side[n] !== side && this.z[n] > 1) {
      const d = (this.x[n] - x) ** 2 + (this.y[n] - y) ** 2
      if (d < near) { near = d; best = n }
    }
    return best
  }
  /** Bursts in the air before it gets there. */
  shootDown(n: number) { this.note(n, FIZZLE, 1, 1.4); this.stop(n) }
}
