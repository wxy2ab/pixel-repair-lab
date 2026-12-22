// Shots in the air and everything that happens in a flash: the engine reports what it did, and this file makes it look like
// something. Arrows fly as little models; explosions, lightning, light and frost are sprites and marks from fx.ts.
import * as THREE from 'three'
import { Batch } from './batch'
import type { Shot } from './combat'
import type { CrowdView } from './crowdview'
import type { Battle, Fx as Event } from './engine'
import { CHIP, CROSS, DANGER, DOT, FIRE, FLAME, FROST, GLOW, PUFF, RAYS, SHOCK, STAR, STORM, STREAK, rgb, type Fx } from './fx'
import type { Land } from './land'
import { PROP, propMaterial } from './style'
import { planOf, type BuildKind } from './tech'
import { WALL_TONES, type Works } from './works'
import { type Omen } from './wrath'

const C = {
  white: rgb('#ffffff'), gold: rgb('#ffd86b'), amber: rgb('#ffae3b'), fire: rgb('#ff7a26'), red: rgb('#ff5147'), smoke: rgb('#6d6570'), soot: rgb('#453c46'), ice: rgb('#a8ecff'), frost: rgb('#5cc8ff'),
  violet: rgb('#b46bff'), lilac: rgb('#e3b8ff'), core: rgb('#63e0ff'), holy: rgb('#fff1a6'), green: rgb('#7dffb0'), wood: rgb('#c98a4e'), stone: rgb('#c9ccd6'), mithril: rgb('#a6fff2'), steel: rgb('#dfe9f7'), pink: rgb('#ff8fc0'),
}

/** Tints of what the horde throws. */
const HOT = [1.25, .72, .55], RUST = [1.25, .7, .62]

/** A small shape in one colour, or with a second colour towards its front. */
function toy(parts: [THREE.BufferGeometry, string, number?][]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], glow: number[] = [], tint = new THREE.Color()
  for (const [g0, hex, light] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal
    tint.set(hex)
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(tint.r, tint.g, tint.b); glow.push(light ?? 0) }
    g.dispose(); g0.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1))
  return out
}
const lay = (g: THREE.BufferGeometry, z: number) => g.rotateX(Math.PI / 2).translate(0, 0, z)

export class Blasts {
  readonly group = new THREE.Group()
  /** Called with a strength and a place whenever the ground should shake. */
  shake: (k: number, x: number, z: number) => void = () => {}
  private arrows: Batch
  private balls: Batch
  private bombs: Batch
  private pots: Batch
  private rocks: Batch
  private axes: Batch
  private trash: { dispose(): void }[] = []
  private pending: { t: number; run: () => void }[] = []

  constructor(private battle: Battle, private fx: Fx, private crowd: CrowdView, private works: Works, private land: Land, rim: { value: THREE.Color }) {
    const mat = this.keep(propMaterial(rim, land.time))
    const make = (g: THREE.BufferGeometry, cap: number) => { const b = new Batch(this.keep(g), mat, PROP, cap); this.group.add(b.mesh); return b }
    this.arrows = make(toy([[lay(new THREE.CylinderGeometry(.035, .035, .8, 5), 0), '#c99a5f'], [lay(new THREE.ConeGeometry(.1, .3, 5), .5), '#f2f6ff', .3], [new THREE.BoxGeometry(.24, .02, .22).translate(0, 0, -.36), '#5bb4ff', .3], [new THREE.BoxGeometry(.02, .24, .22).translate(0, 0, -.36), '#ffffff', .3]]), 256)
    this.balls = make(toy([[new THREE.IcosahedronGeometry(.26, 1), '#4a5268']]), 32)
    this.bombs = make(toy([[new THREE.IcosahedronGeometry(.42, 1), '#3b3f58'], [new THREE.CylinderGeometry(.16, .16, .14, 7).translate(0, .42, 0), '#ffcf5c'], [new THREE.TorusGeometry(.43, .06, 4, 12).rotateX(Math.PI / 2), '#ff5d6e']]), 32)
    this.pots = make(toy([[new THREE.IcosahedronGeometry(.36, 1).scale(1, .9, 1), '#a4532f'], [new THREE.CylinderGeometry(.2, .26, .2, 8).translate(0, .32, 0), '#ffb03b', 1]]), 16)
    // A lump of rock with veins that glow; how hot they look and how large it is depends on who throws it.
    this.rocks = make(toy([[new THREE.IcosahedronGeometry(.62, 0), '#8b7f86'], [new THREE.IcosahedronGeometry(.4, 0).translate(.34, .22, .1), '#6f656f'], [new THREE.IcosahedronGeometry(.34, 0).translate(-.3, -.2, .26), '#9d9198']]), 48)
    this.axes = make(toy([[new THREE.BoxGeometry(.07, .62, .07), '#8a5a34'], [new THREE.CylinderGeometry(.24, .24, .06, 7, 1, false, 0, Math.PI).rotateX(Math.PI / 2).translate(0, .22, 0), '#d9dfea', .15]]), 128)
  }
  private get toys() { return [this.arrows, this.balls, this.bombs, this.pots, this.rocks, this.axes] }
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t }
  private later(t: number, run: () => void) { this.pending.push({ t, run }) }

  draw(alpha: number, dt: number, step: number) {
    const { battle: b, fx } = this
    for (let i = this.pending.length - 1; i >= 0; i--) if ((this.pending[i].t -= dt) <= 0) { const p = this.pending[i]; this.pending.splice(i, 1); p.run() }
    for (const x of this.toys) x.begin()
    for (const s of b.shots) this.shot(s, Math.min(1, (s.t + alpha * step) / s.dur), dt)
    for (const o of b.omens) if (o.k !== 'powder') this.omen(o, Math.max(0, o.left - alpha * step), dt)
    for (const x of this.toys) x.end()
    for (const p of b.pools) {
      const on = Math.min(1, p.left / .8, (p.total - p.left) / .25)
      if (p.kind === 'fire') {
        fx.mark(FIRE, p.x, p.z, p.r * 1.12, C.white, on * .92, .55)
        for (let n = dt * p.r * p.r * 2.6 + Math.random(); n >= 1; n--) {
          const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * p.r * .95
          fx.puff(FLAME, p.x + Math.sin(a) * d, .35, p.z + Math.cos(a) * d, Math.random() < .35 ? C.gold : C.fire, { life: .55, size: .42, grow: .1, vy: 1.6, add: 1, a: .8 * on, rot: (Math.random() - .5) * .4 })
          if (Math.random() < .12) fx.puff(PUFF, p.x + Math.sin(a) * d, 1.2, p.z + Math.cos(a) * d, C.soot, { life: 1.1, size: .3, grow: .7, vy: 1.8, a: .35 })
        }
      } else {
        fx.mark(STORM, p.x, p.z, p.r * 1.1, C.violet, on * .95, .5)
        if (Math.random() < dt * 30) { const a = Math.random() * 6.28, d = Math.random() * p.r; fx.puff(PUFF, p.x + Math.sin(a) * d, 5.4 + Math.random(), p.z + Math.cos(a) * d, C.soot, { life: .8, size: .8, grow: .7, a: .62 }) }
      }
    }
  }
  /** A copy of a small model in flight. */
  private put(b: Batch, x: number, y: number, z: number, size: number, yaw: number, pitch: number, roll: number, hot = 0, tint: readonly number[] = C.white) {
    const k = b.next() * 4, [P, O, T] = b.data
    P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = yaw; O[k] = pitch; O[k + 1] = roll; O[k + 2] = size; O[k + 3] = 1; T[k] = tint[0]; T[k + 1] = tint[1]; T[k + 2] = tint[2]; T[k + 3] = hot
  }
  /** The red circle where a giant's blow will land, and whatever is on its way there. */
  private omen(o: Omen, left: number, dt: number) {
    const { fx } = this, u = 1 - left / o.total
    if (!o.air) fx.mark(DANGER, o.x, o.z, o.r, C.red, Math.min(1, u * 5) * (o.k === 'sweep' || o.k === 'butt' ? .6 : .95), .2, u, 0, .07)
    if (o.by >= 0 || !o.fly) return
    const v = 1 - left / o.fly, x = o.x0 + (o.x - o.x0) * v, z = o.z0 + (o.z - o.z0) * v, y = o.y0 * (1 - (o.arc ? v : v * v)) + o.arc * 4 * v * (1 - v), yaw = Math.atan2(o.x - o.x0, o.z - o.z0)
    fx.mark(GLOW, x, z, .7 + v * o.r * .4, C.soot, .5 * v, 0)
    const trail = (rate: number, c: readonly number[], size: number, kind = PUFF, add = 0) => { if (Math.random() < dt * rate) fx.puff(kind, x + (Math.random() - .5) * .4, y + (Math.random() - .5) * .4, z + (Math.random() - .5) * .4, c, { life: .5, size, grow: size, a: .6, add, vy: .4 }) }
    switch (o.k) {
      case 'rock': this.put(this.rocks, x, y, z, 1, yaw, v * 9, .3, .5, HOT); trail(60, C.fire, .34, FLAME, 1); trail(30, C.soot, .3); break
      case 'boulder': this.put(this.rocks, x, y, z, 1.75, yaw, v * 7, .4); trail(30, C.smoke, .34); break
      case 'stone': this.put(this.rocks, x, y, z, 1.1, yaw, v * 11, .2); trail(16, C.smoke, .22); break
      case 'pot': this.put(this.pots, x, y, z, 1, yaw, v * 6, .3); trail(50, C.fire, .26, FLAME, 1); break
      case 'meteor': {
        this.put(this.rocks, x, y, z, 1.15, yaw, v * 8, .3, .95, HOT)
        fx.beam(o.x0 + (x - o.x0) * .72, y + (o.y0 - y) * .3, o.z0 + (z - o.z0) * .72, x, y, z, .55, C.fire, .85, .5, true)
        trail(70, C.fire, .55, FLAME, 1); trail(30, C.soot, .5)
        break
      }
      default: this.put(this.bombs, x, y, z, 1.05, yaw, v * 5, .5, 0, RUST); if (Math.random() < dt * 60) fx.puff(DOT, x, y + .5, z, C.amber, { life: .25, size: .2, vy: 1, add: 1 })
    }
  }
  private shot(s: Shot, u: number, dt: number) {
    const x = s.x0 + (s.x1 - s.x0) * u, z = s.z0 + (s.z1 - s.z0) * u, y = s.y0 + (s.y1 - s.y0) * u + s.arc * 4 * u * (1 - u), { fx } = this
    const vx = s.x1 - s.x0, vz = s.z1 - s.z0, vy = s.y1 - s.y0 + s.arc * 4 * (1 - 2 * u), l = Math.hypot(vx, vy, vz) || 1
    const put = (b: Batch, size: number, yaw: number, pitch: number, roll: number, hot = 0) => this.put(b, x, y, z, size, yaw, pitch, roll, hot)
    const yaw = Math.atan2(vx, vz), pitch = -Math.asin(vy / l), back = (d: number) => [x - vx / l * d, y - vy / l * d, z - vz / l * d] as const
    if (s.k === 'arrow') { put(this.arrows, 1, yaw, pitch, 0); const [a, b, c] = back(1.5); fx.beam(a, b, c, x, y, z, .07, C.steel, .5, .2, true) }
    else if (s.k === 'heavy') { put(this.arrows, 1.7, yaw, pitch, 0, .25); const [a, b, c] = back(3); fx.beam(a, b, c, x, y, z, .14, C.gold, .8, .5, true) }
    else if (s.k === 'ball' || s.k === 'shell') { put(this.balls, s.k === 'shell' ? 1.7 : 1, yaw, u * 9, 0); if (Math.random() < dt * 40) fx.puff(PUFF, x, y, z, C.smoke, { life: .5, size: .16, grow: .3, a: .5 }) }
    else if (s.k === 'bomb' || s.k === 'quake') {
      put(this.bombs, s.k === 'quake' ? 1.6 : 1, yaw, u * 7, .4)
      if (Math.random() < dt * 60) fx.puff(DOT, x, y + .5, z, C.amber, { life: .25, size: .2, vy: 1, add: 1 })
      // A shadow under the falling bomb tells everyone where it will land.
      fx.mark(GLOW, s.x1, s.z1, .6 + u * 1.6, C.soot, .55 * u, 0)
    } else if (s.k === 'pot') { put(this.pots, 1, yaw, u * 6, .3); if (Math.random() < dt * 50) fx.puff(FLAME, x, y + .2, z, C.fire, { life: .3, size: .3, vy: .5, add: 1, rot: 0 }) }
    else if (s.k === 'axe') put(this.axes, 1, yaw, u * Math.max(6, l * 1.4), 0)
    else if (s.k === 'shard') { put(this.balls, .6, yaw, u * 14, 0, .3); if (Math.random() < dt * 24) fx.puff(DOT, x, y, z, C.amber, { life: .2, size: .16, add: 1 }) }
    else { const [a, b, c] = back(1.3); fx.beam(a, b, c, x, y, z, .16, C.core, .9, 1, true); fx.puff(DOT, x, y, z, C.core, { life: .09, size: .3, add: 1 }) }
  }

  /** Smoke, sparks and a ring for a blast of radius `r`. */
  private boom(x: number, z: number, r: number, hot: readonly number[], k = 1, y = .2) {
    const { fx } = this, dirt = rgb(this.land.palette.dirt)
    fx.puff(STAR, x, y + .7, z, C.white, { life: .13, size: r * .85, add: 1 })
    fx.puff(DOT, x, y + .5, z, hot, { life: .3, size: r * 1.05, add: 1, a: .95 })
    fx.ring(SHOCK, x, z, r * .25, r * 1.2, hot, .34, .9)
    fx.ring(GLOW, x, z, r, r * 1.35, hot, .3, .8, 1)
    for (let i = 0, n = Math.min(18, 5 + r * 3.4) * k; i < n; i++) {
      const a = Math.random() * 6.28, v = (1.4 + Math.random() * 3.2) * Math.sqrt(r)
      fx.puff(PUFF, x + Math.sin(a) * r * .3, y + .2, z + Math.cos(a) * r * .3, i % 3 ? C.smoke : i % 2 ? dirt : C.fire, { life: .55 + Math.random() * .55, size: r * .13, grow: r * .26, vx: Math.sin(a) * v, vy: 1.6 + Math.random() * 3.2, vz: Math.cos(a) * v, drag: 2.6, a: .82 })
    }
    for (let i = 0; i < (6 + r * 3) * k; i++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 7; fx.puff(STREAK, x, y + .4, z, C.gold, { life: .26 + Math.random() * .16, size: .07, long: 5, vx: Math.sin(a) * v, vy: 3 + Math.random() * 7, vz: Math.cos(a) * v, g: 18, add: 1 }) }
    for (let i = 0; i < r * 2.4 * k; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 5; fx.puff(CHIP, x, y + .2, z, dirt, { life: .8, size: .13, vx: Math.sin(a) * v, vy: 4 + Math.random() * 5, vz: Math.cos(a) * v, g: 18, spin: 8 }) }
    this.land.scorch(x, z, r * .85, .8)
  }
  private lightning(pts: number[], c: readonly number[], w: number) {
    // Kinks between the links make it look like lightning instead of string.
    const path: number[] = [pts[0], pts[1], pts[2]]
    for (let i = 3; i < pts.length; i += 3) {
      const [ax, ay, az] = path.slice(-3), bx = pts[i], by = pts[i + 1], bz = pts[i + 2], l = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.min(6, Math.round(l / 1.1)))
      for (let k = 1; k < n; k++) { const u = k / n, j = .34 * Math.min(1, l / 3); path.push(ax + (bx - ax) * u + (Math.random() - .5) * j * 2, ay + (by - ay) * u + (Math.random() - .5) * j * 2, az + (bz - az) * u + (Math.random() - .5) * j * 2) }
      path.push(bx, by, bz)
    }
    this.fx.line(path, w, c, .19)
    this.fx.line(path.map((v, i) => v + (i % 3 === 1 ? .06 : .05)), w * .45, C.white, .12)
  }
  private burst(kind: number, x: number, y: number, z: number, c: readonly number[], n: number, speed: number, size: number, life = .5, up = 3, add = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = speed * (.4 + Math.random() * .8); this.fx.puff(kind, x, y, z, c, { life: life * (.7 + Math.random() * .6), size, vx: Math.sin(a) * v, vy: up * (.4 + Math.random()), vz: Math.cos(a) * v, g: 9, add, spin: 6 }) }
  }
  private column(x: number, z: number, c: readonly number[], w = .9) {
    this.fx.line([x, 14, z, x, 0, z], w, c, .7, .8)
    this.fx.ring(SHOCK, x, z, .4, 3, c, .6)
    this.fx.ring(RAYS, x, z, 0, 2.6, c, .8, .9, 1)
    for (let i = 0; i < 16; i++) this.fx.puff(DOT, x + (Math.random() - .5) * 1.8, .3 + Math.random() * 1.5, z + (Math.random() - .5) * 1.8, c, { life: .9, size: .16, vy: 2 + Math.random() * 3, add: 1 })
  }

  /** Shows one thing the engine reported. */
  event(e: Event) {
    const { fx, works, crowd } = this, { x, z } = e, dirt = rgb(this.land.palette.dirt)
    switch (e.k) {
      case 'die': crowd.fell(e); break
      case 'build': case 'ready': case 'upgrade': case 'sell': {
        const plan = planOf(e.kind as BuildKind), half = plan.size / 2, c = rgb(plan.tint)
        if (e.k === 'build' || e.k === 'sell') for (let i = 0; i < 20; i++) { const s = i / 20 * 4, u = (s % 1) * 2 - 1, side = Math.floor(s), px = side === 0 ? u : side === 1 ? 1 : side === 2 ? -u : -1, pz = side === 0 ? -1 : side === 1 ? u : side === 2 ? 1 : -u; fx.puff(PUFF, x + px * half, .2, z + pz * half, dirt, { life: .75, size: .26, grow: .5, vx: px * 2.2, vy: .8, vz: pz * 2.2, drag: 2.5, a: .8 }) }
        if (e.k === 'sell') { this.burst(DOT, x, 1.2, z, C.gold, 16, 3, .17, .7, 6); works.moved = true; break }
        if (e.k === 'build') { this.shake(.12, x, z); break }
        works.pop(x, z)
        fx.ring(SHOCK, x, z, half * .8, half * 2.3, c, .5)
        fx.puff(STAR, x, 2.6, z, c, { life: .3, size: 1.5, grow: 1, add: 1 })
        if (e.k === 'ready') { this.burst(DOT, x, 1.6, z, c, 9, 2.6, .17, .8, 5); break }
        // The old walls go down in a cloud, out of which the new ones spring up; the higher the level, the bigger the show.
        const n = e.n ?? 2
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, s = Math.sin(a), k = Math.cos(a); fx.puff(PUFF, x + s * half, .3 + Math.random() * .8, z + k * half, i & 1 ? C.white : dirt, { life: .7, size: .38, grow: .95, vx: s * 2.6, vy: 1.1, vz: k * 2.6, drag: 2.2, a: .85 }) }
        this.burst(CROSS, x, 1.6, z, C.gold, 8 + n * 4, 2.2 + n * .3, .17, .9, 5 + n * .5)
        fx.ring(RAYS, x, z, 0, half * (1.2 + n * .22), C.gold, .7, .85, 1)
        if (n >= 4) this.column(x, z, c, n === 5 ? 1.25 : .8)
        break
      }
      case 'study': fx.ring(RAYS, x, z, 0, 3.4, C.lilac, .8, .8, 1); break
      case 'learnt': this.column(x, z, e.kind!.startsWith('core') ? C.core : C.lilac, e.kind!.startsWith('core') ? 1.6 : .8); break
      case 'shoot':
        if (e.kind === 'ball' || e.kind === 'bomb' || e.kind === 'pot') {
          const sx = Math.sin(e.a ?? 0), sz = Math.cos(e.a ?? 0), mx = x + sx * 1.35, mz = z + sz * 1.35, y = e.y ?? 2
          works.kick(x, z)
          fx.puff(STAR, mx, y + .1, mz, C.gold, { life: .1, size: 1.15, add: 1 })
          for (let i = 0; i < 5; i++) fx.puff(PUFF, mx, y, mz, C.steel, { life: .5, size: .2, grow: .45, vx: sx * (2 + i) + (Math.random() - .5) * 2, vy: .6 + Math.random(), vz: sz * (2 + i) + (Math.random() - .5) * 2, drag: 2.5, a: .75 })
        } else if (e.kind === 'spark') fx.puff(STAR, x, e.y ?? 1, z, C.core, { life: .1, size: .6, add: 1 })
        break
      case 'grape': {
        const a = e.a ?? 0, r = e.r ?? 9, y = e.y ?? 2
        works.kick(x, z)
        fx.puff(STAR, x + Math.sin(a) * 1.4, y, z + Math.cos(a) * 1.4, C.gold, { life: .13, size: 1.8, add: 1 })
        for (let i = 0; i < 34; i++) { const b = a + (Math.random() - .5) * 1, v = r / .24 * (.6 + Math.random() * .5); fx.puff(STREAK, x + Math.sin(a) * 1.3, y, z + Math.cos(a) * 1.3, i % 3 ? C.gold : C.white, { life: .22, size: .07, long: 7, vx: Math.sin(b) * v, vy: -6 + Math.random() * 3, vz: Math.cos(b) * v, add: 1 }) }
        for (let i = 0; i < 9; i++) { const b = a + (Math.random() - .5) * .9; fx.puff(PUFF, x + Math.sin(b) * 2, y - .3, z + Math.cos(b) * 2, C.steel, { life: .7, size: .3, grow: .7, vx: Math.sin(b) * 6, vy: .4, vz: Math.cos(b) * 6, drag: 3, a: .7 }) }
        this.shake(.16, x, z)
        break
      }
      case 'bolt': {
        const p = e.pts!, core = e.kind === 'core'
        this.lightning(p, core ? C.core : C.violet, core ? .24 : .17)
        for (let i = 3; i < p.length; i += core ? 6 : 3) fx.puff(DOT, p[i], p[i + 1], p[i + 2], core ? C.core : C.lilac, { life: .2, size: core ? .75 : .5, add: 1, a: .9 })
        if (core) { fx.puff(STAR, p[0], p[1], p[2], C.core, { life: .14, size: 1.6, add: 1 }); this.burst(DOT, p[p.length - 3], .5, p[p.length - 1], C.core, 5, 4, .13, .3) }
        break
      }
      case 'beam':
        fx.line([x, e.y!, z, e.x2!, e.y2!, e.z2!], .34, C.holy, .24)
        fx.puff(STAR, x, e.y!, z, C.holy, { life: .16, size: 1, add: 1 })
        fx.puff(DOT, e.x2!, e.y2!, e.z2!, C.holy, { life: .3, size: 1.1, add: 1 })
        fx.ring(RAYS, e.x2!, e.z2!, 0, 1.7, C.holy, .45, .9, 1)
        this.burst(DOT, e.x2!, e.y2!, e.z2!, C.holy, 6, 3, .13, .5, 4)
        break
      case 'nova':
        if (e.kind === 'frost') {
          fx.ring(FROST, x, z, 0, e.r!, C.ice, .7, .8, .55)
          for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = e.r! * (.3 + Math.random() * .7); fx.puff(i % 2 ? CROSS : DOT, x + Math.sin(a) * d, .3, z + Math.cos(a) * d, C.ice, { life: .8, size: .13, vy: 1 + Math.random(), add: 1, spin: 3 }) }
        } else fx.ring(RAYS, x, z, 0, e.r!, C.holy, .8, .6, 1)
        break
      case 'boom': {
        const r = e.r ?? 2, k = e.kind ?? 'ball'
        if (k === 'mine-frost') {
          fx.ring(FROST, x, z, 0, r * 1.05, C.ice, 1, 1, .5)
          fx.puff(DOT, x, .8, z, C.ice, { life: .35, size: r, add: 1 })
          this.burst(CHIP, x, .5, z, C.ice, 26, 6, .2, .8, 6, .4)
          this.shake(.3, x, z)
        } else if (k === 'mine-storm') { fx.puff(DOT, x, .8, z, C.violet, { life: .4, size: r, add: 1 }); fx.ring(SHOCK, x, z, .4, r * 1.2, C.lilac, .4); this.shake(.25, x, z) }
        else if (k === 'pot' || k === 'mine-fire') { this.boom(x, z, r, C.fire, .8); this.burst(FLAME, x, .5, z, C.fire, 14, 4, .5, .6, 4); this.shake(.2, x, z) }
        else if (k === 'shard') this.boom(x, z, r, C.amber, .35)
        else {
          this.boom(x, z, r, k === 'mine-blast' ? C.red : C.amber, k === 'ball' ? .8 : 1)
          if (k === 'quake') { fx.ring(SHOCK, x, z, r * .3, r * 1.7, dirt, .6, .9, 0); fx.ring(SHOCK, x, z, r * .1, r * 1.35, C.white, .45, .6) }
          this.shake(k === 'ball' ? .14 : k === 'quake' || k === 'mine-blast' ? .5 : .3, x, z)
        }
        break
      }
      case 'blow': this.blow(e, dirt); break
      case 'windup': if (e.kind === 'stomp' || e.kind === 'slam' || e.kind === 'meteor' || e.kind === 'blaze') fx.ring(RAYS, x, z, 0, (e.r ?? 1) * 2.4, C.red, .6, .5, .4); break
      case 'hurl':
        if (e.kind !== 'meteor' && e.kind !== 'bomb') for (let i = 0; i < 6; i++) fx.puff(PUFF, x, (e.y ?? 2) + .2, z, C.steel, { life: .35, size: .2, grow: .4, vx: (Math.random() - .5) * 4, vy: 1 + Math.random() * 2, vz: (Math.random() - .5) * 4, drag: 3, a: .55 })
        break
      case 'crack': {
        const r = e.r ?? 1.5
        works.rubble(x, z, r, C.stone, 9); works.rubble(x, z, r, rgb(planOf(e.kind as BuildKind).tint), 5)
        fx.puff(STAR, x, 1.6, z, C.white, { life: .14, size: 1.3, add: 1 })
        for (let i = 0; i < 7; i++) fx.puff(PUFF, x + (Math.random() - .5) * r * 2, .5 + Math.random() * 2, z + (Math.random() - .5) * r * 2, dirt, { life: .8, size: .34, grow: .7, vy: .9, drag: 1.5, a: .7 })
        works.kick(x, z)
        break
      }
      case 'drum': fx.ring(SHOCK, x, z, .4, e.r ?? 8, C.gold, .7, .26); fx.puff(STAR, x, 2.1, z, C.gold, { life: .18, size: .8, add: 1 }); break
      case 'exhume':
        fx.ring(RAYS, x, z, 0, 2.6, C.violet, .8, .9, 1); fx.ring(GLOW, x, z, .6, 2.6, C.violet, .7, .8, 1)
        for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, d = .6 + Math.random() * 1; fx.puff(i % 3 ? CHIP : PUFF, x + Math.sin(a) * d, .1, z + Math.cos(a) * d, dirt, { life: .7, size: i % 3 ? .15 : .4, vx: Math.sin(a), vy: 3 + Math.random() * 3, vz: Math.cos(a), g: 14, a: .85, spin: 6 }) }
        this.burst(DOT, x, .4, z, C.lilac, 9, 1.6, .15, .8, 4)
        break
      case 'strike': {
        const h = 6.5, ox = (Math.random() - .5) * 3, oz = (Math.random() - .5) * 3
        this.lightning([x + ox, h, z + oz, x + ox * .4, h * .55, z + oz * .4, x, .2, z], C.lilac, .3)
        fx.puff(DOT, x, .5, z, C.lilac, { life: .22, size: 1.4, add: 1 })
        fx.ring(SHOCK, x, z, .3, 1.9, C.lilac, .3)
        this.burst(DOT, x, .5, z, C.lilac, 6, 5, .12, .35)
        this.shake(.1, x, z)
        break
      }
      case 'spark': this.burst(DOT, x, e.y ?? 1, z, C.core, 7, 4, .13, .3); fx.puff(STAR, x, e.y ?? 1, z, C.white, { life: .14, size: .8, add: 1 }); break
      case 'burst': {
        const y = e.y ?? 0, r = e.r ?? 1.5, c = e.kind === 'mech' ? C.amber : e.kind === 'balloon' ? C.red : C.core
        fx.puff(DOT, x, y + .7, z, c, { life: .26, size: r, add: 1 })
        fx.puff(STAR, x, y + .7, z, C.white, { life: .12, size: r * .8, add: 1 })
        if (y < 1) fx.ring(SHOCK, x, z, .3, r * 1.15, c, .3)
        for (let i = 0; i < 4; i++) fx.puff(PUFF, x, y + .5, z, C.smoke, { life: .5, size: .2, grow: .5, vx: (Math.random() - .5) * 4, vy: 1.5, vz: (Math.random() - .5) * 4, drag: 2, a: .7 })
        break
      }
      case 'wardhit': fx.puff(STAR, x, 1.2, z, C.lilac, { life: .16, size: .7, add: 1 }); this.burst(DOT, x, 1.2, z, C.violet, 3, 3, .12, .35); break
      case 'shieldhit': crowd.spark(x, 1.1, z, C.gold, 4); break
      case 'wardbreak':
        fx.ring(SHOCK, x, z, 1, (e.r ?? 3) * 1.5, C.lilac, .5); fx.ring(GLOW, x, z, e.r ?? 3, (e.r ?? 3) * 1.4, C.violet, .5, .9, 1)
        fx.puff(STAR, x, 1.8, z, C.white, { life: .2, size: (e.r ?? 3) * .9, add: 1 })
        for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, d = (e.r ?? 3) * (.5 + Math.random() * .5); fx.puff(CHIP, x + Math.sin(a) * d, .6 + Math.random() * 2.2, z + Math.cos(a) * d, i % 2 ? C.lilac : C.violet, { life: .9, size: .24, vx: Math.sin(a) * 5, vy: 2 + Math.random() * 5, vz: Math.cos(a) * 5, g: 13, spin: 7, add: .8 }) }
        this.shake(.35, x, z)
        break
      case 'shieldbreak':
        crowd.scatter(x, z, (e.r ?? 3) * .7)
        fx.ring(SHOCK, x, z, 1, (e.r ?? 3) * 1.4, C.gold, .45); fx.puff(STAR, x, 1.4, z, C.white, { life: .18, size: (e.r ?? 3) * .8, add: 1 })
        this.burst(CHIP, x, 1, z, C.gold, 20, 7, .17, .8, 6, 0)
        this.shake(.35, x, z)
        break
      case 'wreck': works.rubble(x, z, 1.4, C.wood, 30); this.boom(x, z, 2.2, C.amber, .7); this.shake(.4, x, z); break
      case 'herofall': fx.ring(SHOCK, x, z, .3, 3, C.white, .6); this.burst(DOT, x, 1, z, C.core, 24, 5, .18, .9, 6); break
      case 'heroback': this.column(x, z, C.gold, 1); break
      case 'wall': for (let i = 0; i < 6; i++) fx.puff(PUFF, x + (Math.random() - .5) * 1.8, .2, z + (Math.random() - .5) * 1.2, dirt, { life: .55, size: .2, grow: .4, vy: .8, a: .75 }); if (e.n === 3) this.burst(DOT, x, 1, z, C.mithril, 6, 2, .14, .6, 3); break
      case 'mend': this.burst(DOT, x, .8, z, C.mithril, 4, 1.2, .12, .8, 2.4); break
      case 'slam': {
        // The front rank runs into the stones: dust all along the foot of the wall, splinters above it.
        const c = Math.cos(e.a ?? 0), s = Math.sin(e.a ?? 0), side = e.side ?? 1
        for (let i = 0; i < 6; i++) { const u = (Math.random() - .5) * 2, v = side * (.6 + Math.random() * .6); fx.puff(PUFF, x + c * u - s * v, .3, z + s * u + c * v, dirt, { life: .6, size: .24, grow: .6, vx: -s * v * 3, vy: 1.4, vz: c * v * 3, drag: 2.6, a: .8 }) }
        works.rubble(x, z, .6, WALL_TONES[e.n ?? 0], 5)
        this.shake(.09, x, z)
        break
      }
      case 'smite': {
        const c = Math.cos(e.a ?? 0), s = Math.sin(e.a ?? 0), side = e.side ?? 1, k = Math.min(1.6, e.r ?? 1)
        fx.puff(STAR, x - s * side * .6, 1.2, z + c * side * .6, C.white, { life: .13, size: .6 + k * .5, add: 1 })
        works.rubble(x, z, .7, WALL_TONES[e.n ?? 0], Math.round(3 + k * 3))
        this.shake(.05 + k * .07, x, z)
        break
      }
      case 'wallfall':
        works.topple(x, z, e.a ?? 0, e.n ?? 0, e.side ?? 1)
        works.rubble(x, z, .9, WALL_TONES[e.n ?? 0], 16)
        this.shake(.18, x, z)
        break
      case 'ruin': {
        const c = rgb(planOf(e.kind as BuildKind).tint), r = e.r ?? 1.5
        works.rubble(x, z, r, C.stone, 26); works.rubble(x, z, r, c, 14); works.rubble(x, z, r, C.wood, 12)
        this.boom(x, z, r * 1.7, C.amber, 1.2)
        for (let i = 0; i < 16; i++) fx.puff(PUFF, x + (Math.random() - .5) * r * 2, .4 + Math.random() * 2, z + (Math.random() - .5) * r * 2, dirt, { life: 1.3, size: .5, grow: 1.1, vx: (Math.random() - .5) * 3, vy: .9, vz: (Math.random() - .5) * 3, drag: 1.5, a: .8 })
        this.shake(.6, x, z)
        works.moved = true
        break
      }
      case 'mine': fx.ring(SHOCK, x, z, .2, 1.4, C.gold, .35); break
      case 'corehit':
        fx.puff(STAR, x, (e.y ?? 0) + .9, z, C.red, { life: .18, size: 1.1 + (e.r ?? .4), add: 1 })
        fx.ring(SHOCK, this.battle.map.core.x, this.battle.map.core.z, 2, 4.6, C.red, .4)
        this.burst(DOT, x, 1.2, z, C.pink, 5, 4, .15, .4)
        this.shake(.12 + (e.r ?? .4) * .25, x, z)
        break
      case 'won':
        for (let i = 0; i < 16; i++) this.later(i * .22, () => this.firework(x + (Math.random() - .5) * 34, 6 + Math.random() * 6, z - 4 - Math.random() * 26))
        break
      case 'lost':
        this.boom(x, z, 6, C.core, 2.4, 1.5); this.later(.25, () => this.boom(x, z, 9, C.white, 2, 1)); fx.ring(SHOCK, x, z, 2, 26, C.core, 1.4); works.rubble(x, z, 2.5, C.core, 60)
        this.shake(1.6, x, z)
        break
    }
  }
  /** A giant's blow has landed. */
  private blow(e: Event, dirt: readonly number[]) {
    const { fx, works } = this, { x, z } = e, r = e.r ?? 3
    /** Dust that rolls outwards along the ground. */
    const roll = (n: number, speed: number, size: number) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * .3, v = speed * (.8 + Math.random() * .4); fx.puff(PUFF, x + Math.sin(a) * r * .4, .25, z + Math.cos(a) * r * .4, dirt, { life: .75, size, grow: size * 1.7, vx: Math.sin(a) * v, vy: .8, vz: Math.cos(a) * v, drag: 2.4, a: .8 }) } }
    const chips = (n: number, up: number, size: number) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.random() * r * .8, v = 1 + Math.random() * 4; fx.puff(CHIP, x + Math.sin(a) * d, .2, z + Math.cos(a) * d, dirt, { life: 1, size, vx: Math.sin(a) * v, vy: up * (.5 + Math.random() * .6), vz: Math.cos(a) * v, g: 19, spin: 8 }) } }
    switch (e.kind) {
      case 'sweep': {
        // The club leaves a bright arc behind it.
        const from = Math.random() * 6.28
        for (let i = 0; i < 16; i++) { const a = from + i / 16 * 4.6, s = Math.sin(a), c = Math.cos(a), v = 9; fx.puff(STREAK, x + s * r * .8, .9, z + c * r * .8, i % 3 ? C.gold : C.white, { life: .16 + i * .008, size: .1, long: 7, vx: c * v, vy: .4, vz: -s * v, add: 1 }) }
        fx.ring(SHOCK, x, z, r * .5, r * 1.1, C.steel, .25, .7)
        roll(8, r * 1.8, .24)
        this.shake(.08, x, z)
        break
      }
      case 'butt': fx.puff(STAR, x, 1, z, C.white, { life: .13, size: 1.1, add: 1 }); roll(6, 4, .22); this.shake(.07, x, z); break
      case 'slam': case 'stomp': {
        const big = e.kind === 'stomp'
        fx.ring(SHOCK, x, z, r * .2, r * 1.12, C.white, .42, .95); fx.ring(SHOCK, x, z, r * .1, r * 1.4, dirt, .7, .8, 0); fx.ring(GLOW, x, z, r * .5, r, C.amber, .3, .7, 1)
        fx.puff(STAR, x, .7, z, C.white, { life: .16, size: r * .8, add: 1 })
        roll(big ? 34 : 20, r * 1.9, big ? .55 : .4); chips(big ? 34 : 18, big ? 11 : 8, big ? .26 : .2)
        this.land.scorch(x, z, r * .7, .5)
        this.shake(big ? 1.15 : .6, x, z)
        break
      }
      case 'blaze': {
        for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r; fx.puff(FLAME, x + Math.sin(a) * d, .4, z + Math.cos(a) * d, i % 4 ? C.fire : C.gold, { life: .5 + Math.random() * .4, size: .8, grow: .3, vy: 3 + Math.random() * 4, add: 1, a: .9, rot: (Math.random() - .5) * .5 }) }
        this.boom(x, z, r * .8, C.fire, .9)
        this.shake(.6, x, z)
        break
      }
      case 'breath': {
        const y = e.y ?? 5.6
        for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r; fx.puff(FLAME, x + Math.sin(a) * d, y + (Math.random() - .5) * 1.4, z + Math.cos(a) * d, i % 4 ? C.fire : C.gold, { life: .3 + Math.random() * .3, size: .7, grow: .5, vy: 1, add: 1, a: .9, rot: Math.random() * 6 }) }
        break
      }
      case 'boulder': case 'stone': {
        const big = e.kind === 'boulder'
        this.boom(x, z, r * .85, C.amber, big ? .8 : .6); roll(big ? 16 : 10, r * 2, .4); chips(big ? 22 : 12, 9, .24)
        works.rubble(x, z, 1, C.stone, big ? 16 : 9)
        this.shake(big ? .42 : .28, x, z)
        break
      }
      case 'powder': this.boom(x, z, r * .9, C.amber, .5); this.shake(.1, x, z); break
      default: this.boom(x, z, r, C.fire, e.kind === 'pot' ? .55 : .9); this.burst(FLAME, x, .5, z, C.fire, e.kind === 'pot' ? 8 : 14, 4, .5, .6, 4); this.shake(e.kind === 'pot' ? .1 : .3, x, z)
    }
  }
  private firework(x: number, y: number, z: number) {
    const c = [C.gold, C.core, C.pink, C.green, C.lilac][Math.floor(Math.random() * 5)]
    this.fx.puff(STAR, x, y, z, C.white, { life: .2, size: 2, add: 1 })
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1), v = 7 + Math.random() * 3; this.fx.puff(DOT, x, y, z, i % 4 ? c : C.white, { life: 1.1, size: .26, vx: Math.sin(b) * Math.sin(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.cos(a) * v, g: 5, drag: 1.1, add: 1 }) }
  }
  dispose() { for (const b of this.toys) b.dispose(); for (const t of this.trash) t.dispose() }
}
