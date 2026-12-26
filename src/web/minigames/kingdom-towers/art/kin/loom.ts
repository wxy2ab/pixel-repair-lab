// Cloaks, skirts, hair and ribbons, and whatever floats about a hero. Everything that hangs is sewn to a little net of knots. When a
// motion is needed for the first time the knots are carried through it like weights on threads: they swing, drag behind, slide over
// back and legs and come to rest. The graphics card plays the result like any other bone, so real cloth costs nothing in the battle.
import { ARM_L, ARM_R, Body, type Build, CHEST, type Clip, type ClipName, FOOT_L, FOOT_R, HAND_L, HAND_R, HEAD, HIPS, LEG_L, LEG_R, lengths, type Quat, type Rig, SHIN_L, SHIN_R, spun, times, wave } from '../moves'
import type { Paint, Smith, Vec } from '../smith'

/** Seconds a motion lasts: what hangs down has to know how hard it is pulled. */
const LASTS: Record<ClipName, number> = { idle: 3.4, guard: .95, walk: .9, run: .55, air: .7, stun: 1.6, cheer: .8, channel: 1.2, work: .8, hit: .8, hit2: .8, hit3: .9, cast: 1, shout: 1.1, hurt: .4, block: .4, leap: .7, rise: .8, die: .95, die2: 1.15, die3: 1 }

/** Something round that cloth slides over: from a spot on one bone to a spot on another, with a radius. */
export type Solid = readonly [bone: number, at: Vec, to: number, end: Vec, r: number]
export interface Cut {
  /** The bone it is sewn to. */
  on: number
  /** Its shape when nothing moves, in the space of that bone. `u` goes across from -1 to 1, or once around from 0 to 1; `v` goes down from 0 to 1. */
  at: (u: number, v: number) => Vec
  /** Threads side by side and knots on each of them. */
  across: number; down: number
  /** The last thread is next to the first one: a skirt. */
  ring?: boolean
  /** How much of its shape it keeps, at the top and at the hem: 0 hangs like silk, 1 is as stiff as a board. */
  stiff?: readonly [number, number]
  drag?: number
  over?: readonly Solid[]
  /** Stays this much further off whatever it slides over. */
  off?: number
  /** The side of the body it hangs on, in the space of its bone. It never gets to the other side of a limb, however fast that moves. Skirts know theirs: outward all around. */
  way?: Vec
}
export interface Net extends Cut { first: number; home: readonly Vec[] }
type Place = (pose: Body, first: number, t: number, clip: ClipName) => void

/** What there is of a body to slide over. */
export function solids(build: Build, girth = 1): Record<'body' | 'legs' | 'arms' | 'head' | 'skirt', Solid[]> {
  const l = lengths(build), s = l.shoulder[1], w = l.shoulder[2], r = w * .76 * girth, z = w * .34
  return {
    body: [[CHEST, [0, s * .66, -z], CHEST, [0, s * .66, z], r * 1.16], [CHEST, [0, s * .15, -z], CHEST, [0, s * .15, z], r], [HIPS, [0, -.02, -z], HIPS, [0, -.02, z], r * 1.08]],
    legs: [[LEG_R, [0, 0, 0], SHIN_R, [0, 0, 0], .09 * girth], [SHIN_R, [0, 0, 0], FOOT_R, [0, 0, 0], .075 * girth], [FOOT_R, [0, -.03, 0], FOOT_R, [.13, -.03, 0], .055], [LEG_L, [0, 0, 0], SHIN_L, [0, 0, 0], .09 * girth], [SHIN_L, [0, 0, 0], FOOT_L, [0, 0, 0], .075 * girth], [FOOT_L, [0, -.03, 0], FOOT_L, [.13, -.03, 0], .055]],
    arms: [[ARM_R, [0, 0, 0], HAND_R, [0, 0, 0], .075 * girth], [ARM_L, [0, 0, 0], HAND_L, [0, 0, 0], .075 * girth]],
    head: [[HEAD, [0, .17, 0], HEAD, [0, .19, 0], .165]],
    // A cloak lies over the skirt below it.
    skirt: [[HIPS, [0, -.08, -.04], HIPS, [0, -.08, .04], .17], [HIPS, [0, -.24, -.05], HIPS, [0, -.24, .05], .2]],
  }
}

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const less = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: Vec): Vec => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d] }
/** The turn whose x and y axes are these. */
export function axes(x: Vec, y: Vec): Quat {
  const z = cross(x, y), t = x[0] + y[1] + z[2]
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4] }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s] }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s] }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]
}
const back = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w]

/** Collects what hangs and floats on a body and gives the bones their numbers. */
export class Loom {
  private bones: number; private readonly nets: Net[] = []; private readonly movers: { first: number; many: number; place: Place }[] = []; private readonly high: number[] = []
  /** `winds` blow through a motion, in metres a second: ahead, up, to the right. */
  constructor(private readonly base: Rig, private readonly winds: Partial<Record<ClipName, (t: number) => Vec>> = {}) { this.bones = base.bones }
  private more(many: number, upper: boolean) { const first = this.bones; this.bones += many; if (upper) for (let k = 0; k < many; k++) this.high.push(first + k); return first }
  /** Cloth or hair. The knots of its uppermost row are the bone itself. */
  net(cut: Cut): Net {
    const { across: C, down: R, ring } = cut, home: Vec[] = []
    for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++) home.push(cut.at(ring ? c / C : C < 2 ? 0 : -1 + 2 * c / (C - 1), r / R))
    const net = { ...cut, home, first: this.more(R * C, this.base.upper.has(cut.on) || this.high.includes(cut.on)) }; this.nets.push(net); return net
  }
  /** Bones with a rule of their own, which gets the pose, the number of the first one and how far the motion is. */
  mover(many: number, upper: boolean, place: Place) { const first = this.more(many, upper); this.movers.push({ first, many, place }); return first }
  rig(): Rig {
    const { base, bones } = this, clips: Rig['clips'] = {}
    for (const [name, clip] of Object.entries(base.clips) as [ClipName, Clip][]) { let film: Body[] | null = null; clips[name] = { frames: clip.frames, loop: clip.loop, at: t => (film ??= this.film(name, clip))[clip.loop ? Math.round(t * clip.frames) % clip.frames : Math.round(t * clip.frames)] } }
    return { ...base, bones, upper: new Set([...base.upper, ...this.high]), clips }
  }
  private film(name: ClipName, { frames, loop, at }: Clip): Body[] {
    const film = Array.from({ length: loop ? frames : frames + 1 }, (_, k) => { const from = at(k / frames), pose = new Body(this.bones); pose.q.set(from.q); pose.p.set(from.p); pose.s.set(from.s); return pose })
    for (const { first, place } of this.movers) film.forEach((pose, k) => place(pose, first, k / frames, name))
    const { stride, runs } = this.base, air = this.winds[name] ?? (name === 'walk' ? (t: number): Vec => [-stride / LASTS.walk, 0, .2 * wave(t)] : name === 'run' ? (): Vec => [-runs / LASTS.run * .8, .3, 0] : (t: number): Vec => [-.45 + .35 * wave(t), 0, .45 * wave(t, .3)])
    for (const net of this.nets) swing(net, film, loop, LASTS[name], air, name.startsWith('die'))
    return film
  }
}

/** Carries one net through a motion. */
function swing({ on, across: C, down: R, ring = false, stiff: [top, hem] = [.03, .01], drag = 2.2, over = [], off = 0, way, home, first }: Net, film: Body[], loop: boolean, lasts: number, air: (t: number) => Vec, dies: boolean) {
  const N = home.length, n = film.length, frames = loop ? n : n - 1, dt = lasts / frames / Math.max(2, Math.ceil(lasts / frames / .012)), steps = Math.round(lasts / frames / dt), keep = Math.exp(-drag * dt)
  const spots = film.map(pose => { const out = new Float32Array(N * 3); home.forEach((h, i) => out.set(pose.spot(on, h), i * 3)); return out })
  const hard = film.map(pose => Float32Array.from(over.flatMap(([a, at, b, end, r]) => [...pose.spot(a, at), ...pose.spot(b, end), r + off])))
  const outward = ring || way ? film.map(pose => { const out = new Float32Array(N * 3), q = pose.turned(on); home.forEach((h, i) => out.set(spun(q, ring ? unit([h[0], 0, h[2]]) : unit(way!)), i * 3)); return out }) : null
  // What lies on a thigh may be lifted by it; everything further down hangs in front of it.
  const thigh = over.map(([a]) => a === LEG_R || a === LEG_L), lap = Float32Array.from(home, (_, i) => { let long = 0; for (let k = i; k >= C; k -= C) long += Math.hypot(...less(home[k], home[k - C])); return long })
  // Threads that hold two knots together; those with a strength below zero only hold them apart.
  const links: number[] = [], tie = (a: number, b: number, k: number) => links.push(a, b, Math.hypot(...less(home[a], home[b])), k)
  for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c, next = c + 1 < C ? 1 : ring && C > 2 ? 1 - C : 0
    if (r < R) { tie(i, i + C, 1); if (next) { tie(i, i + C + next, .3); tie(i + next, i + C, .3) } }
    if (r && next) tie(i, i + next, .6)
    if (r + 2 <= R) tie(i, i + 2 * C, -.35)
  }
  const pulls = Array.from({ length: R + 1 }, (_, r) => r ? 1 - (1 - (top + (hem - top) * (r - 1) / Math.max(1, R - 1))) ** (dt * 60) : 1)
  const x = Float32Array.from(spots[0]), old = Float32Array.from(x), fall = 8 * dt * dt
  // Both ends of every thread, how long it is, how much it pulls, and how much of that moves the one end and the other.
  const T = links.length / 4, ends = Int32Array.from({ length: T * 2 }, (_, l) => links[(l >> 1) * 4 + (l & 1)] * 3), rope = Float64Array.from({ length: T * 4 }, (_, l) => {
    const t = l >> 2, i = ends[t * 2], j = ends[t * 2 + 1], first_ = i < C * 3 ? 0 : j < C * 3 ? 1 : .5; return [links[t * 4 + 2], links[t * 4 + 3], first_, j < C * 3 ? 0 : 1 - first_][l & 3]
  })
  // What the cloth slides over, at this very moment: one end, the way to the other one, the radius, and how long that way is, squared.
  const H = over.length, solid = new Float64Array(H * 8), tries = [0, 0, .5, 1]
  const step = (a: number, b: number, s: number, t: number) => {
    const from = spots[a], to = spots[b], round = hard[a], after = hard[b], blow = air(t), out = outward?.[b]
    for (let i = 0; i < N; i++) for (let q = 0, k = i * 3; q < 3; q++, k++) {
      const goal = from[k] + (to[k] - from[k]) * s
      if (i < C) { old[k] = x[k]; x[k] = goal; continue }
      const w = blow[q] * dt, v = w + (x[k] - old[k] - w) * keep; old[k] = x[k]; x[k] += v - (q === 1 ? fall : 0); x[k] += (goal - x[k]) * pulls[(i / C) | 0]
    }
    for (let h = 0; h < H; h++) {
      const o = h * 7, e = h * 8; for (let q = 0; q < 6; q++) solid[e + q] = round[o + q] + (after[o + q] - round[o + q]) * s
      const bx = solid[e + 3] -= solid[e], by = solid[e + 4] -= solid[e + 1], bz = solid[e + 5] -= solid[e + 2]; solid[e + 6] = round[o + 6]; solid[e + 7] = bx * bx + by * by + bz * bz
    }
    for (let round_ = 0; round_ < 5; round_++) {
      for (let l = 0; l < T; l++) {
        const i = ends[l * 2], j = ends[l * 2 + 1], long = rope[l * 4]; let k = rope[l * 4 + 1]
        const dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        if (k < 0) { if (d > long * .9) continue; k = -k }
        const e = (d - long) / d * k, wi = rope[l * 4 + 2], wj = rope[l * 4 + 3]
        x[i] += dx * e * wi; x[i + 1] += dy * e * wi; x[i + 2] += dz * e * wi; x[j] -= dx * e * wj; x[j + 1] -= dy * e * wj; x[j + 2] -= dz * e * wj
      }
      if (round_ < 2) continue
      for (let k = C * 3; k < N * 3; k += 3) {
        for (let h = 0; h < H; h++) {
          const o = h * 8, ax = solid[o], ay = solid[o + 1], az = solid[o + 2], bx = solid[o + 3], by = solid[o + 4], bz = solid[o + 5], r = solid[o + 6], bb = solid[o + 7]
          if (out) {
            // Along its own way out of the limb: where does that line leave it?
            let wx = out[k], wy = out[k + 1], wz = out[k + 2]
            if (thigh[h]) { const long = Math.sqrt(bb) || 1, ahead = (bx * wx + by * wy + bz * wz) / long; if (ahead > .05 && lap[k / 3] < long * 1.12) { const flat = Math.max(0, -by / long), d = Math.hypot(flat, ahead); wx *= flat / d; wy = wy * flat / d + ahead / d; wz *= flat / d } }
            const sx = ax - x[k], sy = ay - x[k + 1], sz = az - x[k + 2], sa = sx * wx + sy * wy + sz * wz, sb = bx * wx + by * wy + bz * wz
            const fx = sx - wx * sa, fy = sy - wy * sa, fz = sz - wz * sa, gx = bx - wx * sb, gy = by - wy * sb, gz = bz - wz * sb, near = Math.max(0, Math.min(1, -(fx * gx + fy * gy + fz * gz) / (gx * gx + gy * gy + gz * gz || 1)))
            let leave = 0; tries[0] = near
            for (let c = 0; c < 4; c++) { const v = tries[c], cx = fx + gx * v, cy = fy + gy * v, cz = fz + gz * v, left = r * r - cx * cx - cy * cy - cz * cz; if (left > 0) leave = Math.max(leave, sa + sb * v + Math.sqrt(left)); else if (v === near) break }
            if (leave > 0) { x[k] += wx * leave; x[k + 1] += wy * leave; x[k + 2] += wz * leave; old[k] += wx * leave * .8; old[k + 1] += wy * leave * .8; old[k + 2] += wz * leave * .8 }
            continue
          }
          const px = x[k] - ax, py = x[k + 1] - ay, pz = x[k + 2] - az, u = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bb || 1))), ex = px - bx * u, ey = py - by * u, ez = pz - bz * u, d = Math.sqrt(ex * ex + ey * ey + ez * ez)
          if (d < r && d > 1e-5) { const e = r / d - 1; x[k] += ex * e; x[k + 1] += ey * e; x[k + 2] += ez * e }
        }
        if (x[k + 1] < .02) x[k + 1] = .02
      }
    }
  }
  const go = (a: number, b: number, t: number, many = steps) => { for (let s = 1; s <= many; s++) step(a, b, s / many, t + s / many / frames) }
  // It has been hanging, or going round, for a while already.
  if (loop) for (let k = -Math.max(1, Math.ceil(1.8 / lasts)) * n; k < 0; k++) go((k % n + n) % n, ((k + 1) % n + n) % n, ((k % n + n) % n) / n); else for (let k = 0; k < 90; k++) step(0, 0, 0, 0)
  const lie: Float32Array[] = [Float32Array.from(x)]
  for (let k = 1; k <= frames; k++) { go(k - 1, k % n, (k - 1) / frames, dies && k > frames * .6 ? steps * 4 : steps); lie.push(Float32Array.from(x)) }
  if (loop) { const end = lie[frames]; for (let k = frames; k >= 0; k--) for (let i = 0; i < N * 3; i++) lie[k][i] -= (end[i] - lie[0][i]) * k / frames }
  // Every knot turns the way the cloth around it lies.
  const frame = (at: (i: number) => Vec, i: number, side: Vec): Quat => {
    const r = (i / C) | 0, c = i % C, down = unit(less(at(r < R ? i + C : i), at(i - C))), a = c ? i - 1 : ring ? i + C - 1 : i, b = c + 1 < C ? i + 1 : ring ? i + 1 - C : i
    let z = a === b ? side : less(at(b), at(a)); const n = cross(z, down); z = Math.hypot(...n) < 1e-5 ? side : z
    return axes(unit(cross(z, down)), [-down[0], -down[1], -down[2]])
  }
  const still = home.map((_, i) => i < C ? null : back(frame(k => home[k], i, [0, 0, 1])))
  film.forEach((pose, k) => {
    const p = lie[k], at = (i: number): Vec => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], side = spun(pose.turned(on), [0, 0, 1])
    for (let i = C; i < N; i++) { const q = times(frame(at, i, side), still[i]!); pose.put(first + i - C, less(at(i), spun(q, home[i])), q) }
  })
}

// ---- sewing ------------------------------------------------------------------------------------------
/** Everything forged inside is made in the space of the bone the net hangs on, and then goes with the knots next to it. */
export function weave(f: Smith, { on, first, home, across: C }: Net, work: () => void) {
  const from = f.p.length / 3; f.on(first + home.length - C - 1).on(on); work()
  for (let v = from; v < f.p.length / 3; v++) {
    let best = Infinity, bone = on; const x = f.p[v * 3], y = f.p[v * 3 + 1], z = f.p[v * 3 + 2]
    for (let i = 0; i < home.length; i++) { const h = home[i], d = (h[0] - x) ** 2 + (h[1] - y) ** 2 + (h[2] - z) ** 2; if (d < best) { best = d; bone = i < C ? on : first + i - C } }
    f.meta[v * 4] = bone
  }
}
/** Everything forged inside goes with one knot: it stands on the cloth at that spot, +x away from it and +y up along it. */
export function pin(f: Smith, net: Net, u: number, v: number, work: () => void, lift = .008) {
  const { on, first, home, across: C } = net, [spot, out] = lay(net, u, v); let best = Infinity, bone = on
  for (let i = 0; i < home.length; i++) { const h = home[i], d = (h[0] - spot[0]) ** 2 + (h[1] - spot[1]) ** 2 + (h[2] - spot[2]) ** 2; if (d < best) { best = d; bone = i < C ? on : first + i - C } }
  f.on(bone); f.at([spot[0] + out[0] * lift, spot[1] + out[1] * lift, spot[2] + out[2] * lift], [Math.atan2(out[2], out[0]), Math.asin(Math.max(-1, Math.min(1, out[1]))), 0], work); f.on(on)
}
/** A spot of the cloth, which way it looks there, and which way is up on it. */
export function lay({ at, ring }: Cut, u: number, v: number): [spot: Vec, out: Vec, up: Vec] {
  const e = .02, spot = at(u, v), du = less(at(u + e, v), at(u - e, v)), dv = less(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))), n = unit(ring ? cross(du, dv) : cross(dv, du)), up = unit(dv)
  return [spot, n, [-up[0], -up[1], -up[2]]]
}
export interface Sewn { folds?: number; deep?: number; /** Cuts the hem: how much of its length is missing at `u`. */ hem?: (u: number) => number; lining?: Paint; across?: number; down?: number; /** A border along the hem, `wide` of its length, and along the open sides too. */ rim?: Paint; wide?: number; sides?: number; from?: number; to?: number; left?: number; right?: number; lift?: number; thick?: number }
/** Cloth in the shape of its net, with folds that grow deeper towards the hem. `from` and `to`, `left` and `right` take only a part of it. */
export function sail(f: Smith, look: Paint, net: Net, o: Sewn = {}): void {
  const { rim, wide = .075, sides = 0, from = 0, to = 1, left = net.ring ? 0 : -1, right = 1 } = o
  if (!rim) return piece(f, look, net, o)
  const part = (paint: Paint, more: Sewn) => piece(f, paint, net, { ...o, lining: paint === rim ? rim : o.lining, ...more }), across = o.across ?? 14, down = o.down ?? 9
  part(look, { from, to: to - wide, left: left + sides, right: right - sides, down: down - 1 }); part(rim, { from: to - wide, to, down: 1 })
  if (sides) for (const [a, b] of [[left, left + sides], [right - sides, right]]) part(rim, { from, to: to - wide, left: a, right: b, across: Math.max(1, Math.round(across * sides / 2)), down: down - 1 })
}
function piece(f: Smith, look: Paint, net: Net, { folds = 3, deep = .02, hem, lining = look, across = 14, down = 9, from = 0, to = 1, left = net.ring ? 0 : -1, right = 1, lift = 0, thick = .007 }: Sewn) {
  const cut = f.far === 0 ? 1 : f.far === 1 ? .55 : .36, many = Math.max(right - left > .9 ? net.ring ? 6 : 3 : 1, Math.round(across * cut)), rows = Math.max(1, Math.round(down * cut)), closed = !!net.ring && right - left > .999
  weave(f, net, () => {
    const points: Vec[] = [], tris: number[] = []
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= many; i++) {
      const u = left + (right - left) * i / many, long = from + (to - from) * j / rows, v = long * (1 - (hem?.(u) ?? 0) * long), [spot, out] = lay(net, u, v), d = Math.cos(u * folds * Math.PI * (net.ring ? 2 : 1)) * deep * (.25 + .75 * v) + lift
      points.push([spot[0] + out[0] * d, spot[1] + out[1] * d, spot[2] + out[2] * d])
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < many; i++) { const a = j * (many + 1) + i, b = a + 1, c = a + many + 1, d = c + 1; if (net.ring) tris.push(a, b, c, b, d, c); else tris.push(a, c, b, b, c, d) }
    const sums = points.map(() => [0, 0, 0])
    for (let k = 0; k < tris.length; k += 3) { const [a, b, c] = [tris[k], tris[k + 1], tris[k + 2]], n = cross(less(points[b], points[a]), less(points[c], points[a])); for (const i of [a, b, c]) for (let q = 0; q < 3; q++) sums[i][q] += n[q] }
    if (closed) for (let j = 0; j <= rows; j++) { const a = j * (many + 1), b = a + many; for (let q = 0; q < 3; q++) sums[a][q] = sums[b][q] = sums[a][q] + sums[b][q] }
    const normals = sums.map(n => unit(n as unknown as Vec))
    f.mesh(look, points, normals, tris)
    f.mesh(lining, points.map((p, i): Vec => [p[0] - normals[i][0] * thick, p[1] - normals[i][1] * thick, p[2] - normals[i][2] * thick]), normals.map((n): Vec => [-n[0], -n[1], -n[2]]), tris.map((_, k) => tris[k - k % 3 + 2 - k % 3]))
  })
}
/** A lock of hair, a ribbon or a braid along one thread of a net, a little beside it if one likes. */
export function strand(f: Smith, look: Paint, net: Net, u: number, thick: number, { flat = .5, from = 0, to = 1, parts = 7, aside = [0, 0, 0], tip = .12, belly = .35, round = 5 }: { round?: number; flat?: number; from?: number; to?: number; parts?: number; aside?: Vec; tip?: number; belly?: number } = {}) {
  const many = f.far > 1 ? 2 : f.far ? 4 : Math.min(5, parts), path: Vec[] = [], r: number[] = []
  for (let k = 0; k <= many; k++) { const t = k / many, [x, y, z] = net.at(u, from + (to - from) * t); path.push([x + aside[0] * t, y + aside[1] * t, z + aside[2] * t]); r.push(thick * (t < belly ? .72 + .28 * t / belly : tip + (1 - tip) * (1 - (t - belly) / (1 - belly)) ** .8)) }
  weave(f, net, () => { f.bent(look, path, r, { round, flat, up: [1, 0, 0] }) })
}

// ---- shapes ------------------------------------------------------------------------------------------
/** A skirt or a robe: from the belt down, wider at the hem. */
export const skirt = (r0: number, r1: number, long: number, { top = .035, wide = 1.22, back = 0 }: { top?: number; wide?: number; back?: number } = {}) => (u: number, v: number): Vec => { const a = u * Math.PI * 2, r = r0 + (r1 - r0) * v ** .8; return [Math.cos(a) * r - back * v, top - long * v, Math.sin(a) * r * wide] }
/** What a cloak lies on that hangs over such a robe: rings of the same size, one below the other. */
export const gown = (r0: number, r1: number, long: number, { top = .035, wide = 1.22, back = 0, many = 5 }: { top?: number; wide?: number; back?: number; many?: number } = {}): Solid[] => Array.from({ length: many }, (_, k): Solid => { const v = (k + .6) / many, r = r0 + (r1 - r0) * v ** .8, y = top - long * v, z = r * (wide - 1); return [HIPS, [-back * v, y, -z], HIPS, [-back * v, y, z], r] })
/** Hair that falls from the back of the head. */
export const fall = (long: number, { wide = .105, hem = wide * 1.15, out = .075, from = .17, back = .125 }: { wide?: number; hem?: number; out?: number; from?: number; back?: number } = {}) => (u: number, v: number): Vec => [-back - out * Math.sin(Math.min(1, v * 1.7) * 1.57) + .02 * u * u, from - long * v, u * (wide + (hem - wide) * v)]
/** A lock that starts at a spot of the head, bends outwards and falls. */
export const lock = (at: Vec, long: number, out: Vec = [0, 0, 0]) => (_: number, v: number): Vec => { const s = Math.sin(Math.min(1, v * 1.6) * 1.57); return [at[0] + out[0] * s, at[1] + out[1] * s - long * v, at[2] + out[2] * s] }
/** Cuts a hem into tongues, leaves or rags: `many` of them, each missing `deep` of its length at its sides. */
export const tongues = (many: number, deep: number, ring = false, wild = 0) => (u: number) => { const k = (ring ? u : u * .5 + .5) * many, n = Math.floor(k); return deep * 2 * Math.abs(k - n - .5) + wild * ((n * 7 + 3) % 5) / 5 }
