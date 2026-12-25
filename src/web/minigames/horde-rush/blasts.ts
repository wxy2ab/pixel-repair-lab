// Shots in the air and everything that happens in a flash: the engine reports what it did, and this file makes it look like
// something. Arrows fly as little models; fire, smoke, sparks and splinters come from vfx.ts, light on the ground and lightning
// from fx.ts.
import * as THREE from 'three'
import { ACES, ACE_PLANS } from './aces'
import { Batch, toy } from './batch'
import type { Shot } from './combat'
import type { CrowdView } from './crowdview'
import type { Battle, Fx as Event } from './engine'
import { CHIP, DANGER, DOT, FIRE, FROST, GLOW, PUFF, RAYS, SHOCK, STAR, STORM, STREAK, rgb, type Fx } from './fx'
import type { Land } from './land'
import { PROP, propMaterial } from './style'
import { COMMAND_PLANS, type Command } from './tactics'
import { planOf, type BuildKind } from './tech'
import type { AceKind } from './types'
import { TONES, stuff, type Kind, type Spray, type Tone, type Vfx } from './vfx'
import { WALL_TONES, type Works } from './works'
import { type Omen } from './wrath'

const C = {
  white: rgb('#ffffff'), gold: rgb('#ffd86b'), amber: rgb('#ffae3b'), fire: rgb('#ff7a26'), red: rgb('#ff5147'), smoke: rgb('#6d6570'), soot: rgb('#453c46'), ice: rgb('#a8ecff'), frost: rgb('#5cc8ff'),
  violet: rgb('#b46bff'), ember: rgb('#e2441c'), deep: rgb('#2f7dff'), lilac: rgb('#e3b8ff'), core: rgb('#63e0ff'), holy: rgb('#fff1a6'), green: rgb('#7dffb0'), leaf: rgb('#6fae45'), wood: rgb('#c98a4e'), stone: rgb('#c9ccd6'), mithril: rgb('#a6fff2'), steel: rgb('#dfe9f7'), pink: rgb('#ff8fc0'),
}

/** Gold as it has to be to look like gold on grass. */
const GOLD = rgb('#ffa21f')
/** Tints of what the horde throws. */
const HOT = [1.25, .72, .55], RUST = [1.25, .7, .62]
const STONE = stuff(C.stone), WOOD = stuff(C.wood), STEAM = stuff(rgb('#eef2f8')), MITHRIL = stuff(C.mithril), PARTY = [TONES.holy, TONES.core, TONES.mint, TONES.arcane, TONES.wrath]
const FLAT = { direction: [0, 1, 0], spread: .9 } as const, UP = { direction: [0, 1, 0], spread: .35 } as const

const CRYSTAL = ['#bff2ff', '#86dcff', '#5cc4ff']
const THUNDER: Tone = { ...TONES.arcane, smoke: [new THREE.Color('#3b3554'), new THREE.Color('#4a4168')], ash: [new THREE.Color('#5f5680')] }
// Level stays visible even when decorative particles have been reduced.
const ARROW = [C.steel, C.core, C.mithril, C.gold, C.green]
const ARC = [C.violet, C.lilac, C.pink, C.violet, C.core]
const FLASH = [C.ember, C.fire, C.amber, C.gold, C.holy]
/** Where something in flight is, from 0 where it set out to 1 where it lands. */
type Path = (u: number) => readonly [number, number, number]

const lay = (g: THREE.BufferGeometry, z: number) => g.rotateX(Math.PI / 2).translate(0, 0, z)

export class Blasts {
  readonly group = new THREE.Group()
  /** Called with a strength and a place whenever the ground should shake. */
  shake: (k: number, x: number, z: number) => void = () => {}
  /** Where the player looks: the middle of the picture on the ground, and how far it reaches from there to the side and up. */
  gaze: () => { x: number; z: number; w: number; h: number } | null = () => null
  private arrows: Batch
  private balls: Batch
  private bombs: Batch
  private pots: Batch
  private rocks: Batch
  private axes: Batch
  private trash: { dispose(): void }[] = []
  private pending: { t: number; run: () => void }[] = []
  /** What goes on burning where something has been torn down. */
  private fires: { x: number; z: number; r: number; t: number; life: number; tone: Tone }[] = []
  /** The soil of this land. */
  private dirt: readonly number[]
  private soil: Tone

  constructor(private battle: Battle, private fx: Fx, private vfx: Vfx, private crowd: CrowdView, private works: Works, private land: Land, rim: { value: THREE.Color }) {
    this.dirt = rgb(land.palette.dirt)
    this.soil = stuff(this.dirt)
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
    const { battle: b, fx, vfx } = this
    for (let i = this.pending.length - 1; i >= 0; i--) if ((this.pending[i].t -= dt) <= 0) { const p = this.pending[i]; this.pending.splice(i, 1); p.run() }
    for (const x of this.toys) x.begin()
    for (const s of b.shots) this.shot(s, Math.min(1, (s.t + alpha * step) / s.dur), dt)
    for (const o of b.omens) if (o.k !== 'powder') this.omen(o, Math.max(0, o.left - alpha * step), dt)
    for (const x of this.toys) x.end()
    for (const p of b.pools) {
      const on = Math.min(1, p.left / .8, (p.total - p.left) / .25)
      if (p.kind === 'fire') {
        fx.mark(FIRE, p.x, p.z, p.r * 1.12, C.white, on * .92, .4)
        vfx.burn(p.x, 0, p.z, p.r * .92, dt, on, on * .5)
      } else {
        fx.mark(STORM, p.x, p.z, p.r * 1.1, C.violet, on * .95, .3)
        const a = Math.random() * 6.28, d = Math.random() * p.r, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d
        vfx.spray('smoke', dt * 26 * on, x, 5.3 + Math.random(), z, THUNDER, { size: [1.5, 2.3], speed: [.3, 1], lifetime: [.7, 1.1] })
        vfx.spray('mote', dt * 9 * on, x, .4, z, TONES.arcane, { ...UP, speed: [2, 5] })
      }
    }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i], left = 1 - (f.t += dt) / f.life
      if (left <= 0) { this.fires.splice(i, 1); continue }
      vfx.burn(f.x, 0, f.z, f.r, dt, Math.min(1.5, left * 2.2), .6 + left * 1.6, f.tone)
    }
  }
  /** A copy of a small model in flight. */
  private put(b: Batch, x: number, y: number, z: number, size: number, yaw: number, pitch: number, roll: number, hot = 0, tint: readonly number[] = C.white) {
    const k = b.next() * 4, [P, O, T] = b.data
    P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = yaw; O[k] = pitch; O[k + 1] = roll; O[k + 2] = size; O[k + 3] = 1; T[k] = tint[0]; T[k + 1] = tint[1]; T[k + 2] = tint[2]; T[k + 3] = hot
  }
  /** Strews `n` particles over the way something has come since the last frame, whatever the pace of the game: from `u0` to `u1`. */
  private strew(at: Path, u0: number, u1: number, kind: Kind, n: number, t: Tone, o?: Spray) {
    for (let k = n + Math.random(); k >= 1; k--) { const [x, y, z] = at(u0 + (u1 - u0) * Math.random()); this.vfx.spray(kind, 1, x, y, z, t, o) }
  }
  /** The red circle where a giant's blow will land, and whatever is on its way there. */
  private omen(o: Omen, left: number, dt: number) {
    const { fx } = this, u = 1 - left / o.total
    if (!o.air) fx.mark(DANGER, o.x, o.z, o.r, C.red, Math.min(1, u * 5) * (o.k === 'sweep' || o.k === 'butt' ? .6 : .95), .2, u, 0, .07)
    if (o.by >= 0 || !o.fly) return
    const dx = o.x - o.x0, dz = o.z - o.z0, at: Path = v => [o.x0 + dx * v, o.y0 * (1 - (o.arc ? v : v * v)) + o.arc * 4 * v * (1 - v), o.z0 + dz * v]
    const v = 1 - left / o.fly, [x, y, z] = at(v), yaw = Math.atan2(dx, dz), way = Math.hypot(dx, dz, o.y0 + o.arc * 2), was = Math.max(0, v - dt / o.fly), gone = way * (v - was)
    fx.mark(GLOW, x, z, .7 + v * o.r * .4, C.soot, .5 * v, 0)
    const trail = (kind: Kind, rate: number, t: Tone, s?: Spray) => this.strew(at, was, v, kind, rate * gone, t, s)
    const tail = (metres: number, w: number, a = .9) => fx.tail(at, Math.max(0, v - metres / way), v, w, C.amber, C.ember, a, .4)
    switch (o.k) {
      case 'rock': this.put(this.rocks, x, y, z, 1, yaw, v * 9, .3, .5, HOT); tail(4.5, .6); trail('mote', 4, TONES.wrath, { size: [1.1, 1.6], speed: [.1, .5], lifetime: [.22, .38] }); trail('smoke', 1.8, TONES.wrath, { size: [.6, 1], speed: [.2, .6] }); trail('ember', .8, TONES.wrath); break
      case 'boulder': this.put(this.rocks, x, y, z, 1.75, yaw, v * 7, .4); trail('dust', 1.9, STONE, { size: [.8, 1.3], speed: [.2, .7] }); break
      case 'stone': this.put(this.rocks, x, y, z, 1.1, yaw, v * 11, .2); trail('dust', 1.2, STONE, { size: [.5, .9], speed: [.2, .6] }); break
      case 'pot': this.put(this.pots, x, y, z, 1, yaw, v * 6, .3); tail(3, .36); trail('flame', 2.6, TONES.wrath, { size: [.7, 1.1], speed: [.2, .6], lifetime: [.25, .45] }); break
      case 'meteor':
        this.put(this.rocks, x, y, z, 1.15, yaw, v * 8, .3, .95, HOT)
        // A comet: one glowing tail, whose light shrinks the longer ago it was there, and soot behind it.
        tail(7, .9, 1); trail('mote', 6, TONES.wrath, { size: [1.7, 2.4], speed: [.1, .7], lifetime: [.28, .46] }); trail('flame', 1.6, TONES.wrath, { size: [1.2, 1.8], speed: [.2, .8], lifetime: [.2, .36] }); trail('smoke', 1.6, TONES.wrath, { size: [.9, 1.4], speed: [.2, .8], lifetime: [.7, 1.1] }); trail('ember', 1.4, TONES.wrath)
        break
      default: this.put(this.bombs, x, y, z, 1.05, yaw, v * 5, .5, 0, RUST); this.fuse(x, y + .5, z, dt); trail('smoke', .8, TONES.wrath, { size: [.35, .6], speed: [.1, .4] })
    }
  }
  /** The fuse of a bomb spits sparks. */
  private fuse(x: number, y: number, z: number, dt: number) { this.vfx.spray('spark', dt * 46, x, y, z, TONES.fire, { ...FLAT, speed: [2, 5], size: [.06, .1], lifetime: [.14, .26] }) }
  private shot(s: Shot, u: number, dt: number) {
    const dx = s.x1 - s.x0, dz = s.z1 - s.z0, dy = s.y1 - s.y0, at: Path = v => [s.x0 + dx * v, s.y0 + dy * v + s.arc * 4 * v * (1 - v), s.z0 + dz * v]
    const [x, y, z] = at(u), vy = dy + s.arc * 4 * (1 - 2 * u), l = Math.hypot(dx, vy, dz) || 1, yaw = Math.atan2(dx, dz), pitch = -Math.asin(vy / l), { fx } = this
    const put = (b: Batch, size: number, pitch: number, roll: number, hot = 0) => this.put(b, x, y, z, size, yaw, pitch, roll, hot)
    const was = Math.max(0, u - dt / s.dur), gone = l * (u - was)
    const trail = (kind: Kind, rate: number, t: Tone, o?: Spray) => this.strew(at, was, u, kind, rate * gone, t, o)
    const tail = (metres: number, w: number, hot: readonly number[], cool: readonly number[], a = .9, core = .5) => fx.tail(at, Math.max(0, u - metres / l), u, w, hot, cool, a, core)
    const rank = (s.s?.level ?? 1) - 1
    switch (s.k) {
      case 'arrow': {
        const burn = !!s.s?.burn, c = burn ? C.fire : ARROW[rank]
        put(this.arrows, .93 + .13 * rank, pitch, 0, .1 * rank)
        const [ax, ay, az] = at(Math.max(0, u - (1.5 + rank * .58) / l))
        fx.beam(ax, ay, az, x, y, z, .08 + .046 * rank, c, .92, .3 + rank * .1, 0, 1)
        if (burn && s.impact) trail('ember', .88, TONES.fire)
        break
      }
      case 'heavy': put(this.arrows, 2.15, pitch, 0, .45); tail(6, .42, C.holy, C.amber); break
      case 'axe': put(this.axes, 1, u * Math.max(6, l * 1.4), 0); break
      case 'ball': {
        put(this.balls, .92 + rank * .23, u * 9, 0, rank * .08)
        tail(1.6 + rank * .88, .16 + rank * .085, FLASH[rank], C.ember, .94, .34 + rank * .12)
        trail('smoke', 1.15 + rank * .24, TONES.fire, { size: [.3, .4 + rank * .09], speed: [.1, .4], lifetime: [.35, .6] })
        if (rank >= 2) trail('ember', .37, TONES.fire)
        break
      }
      case 'shell': put(this.balls, 2.25, u * 9, 0, .27); tail(6, .68, C.holy, C.fire); trail('smoke', 2.4, TONES.fire, { size: [.5, .85], speed: [.1, .5] }); trail('ember', .7, TONES.fire); break
      case 'bomb': case 'quake': {
        const big = s.k === 'quake', size = big ? 2.05 : .86 + rank * .175
        put(this.bombs, size, u * 7, .4, .046 * rank)
        this.fuse(x, y + size * .5, z, dt)
        trail('smoke', 1.18 + rank * .25, TONES.fire, { size: [.35, .45 + rank * .14], speed: [.1, .4] })
        if (rank) tail(1.3 + rank, .13 + rank * .095, big ? C.amber : FLASH[rank], big ? C.soot : C.ember, .85)
        if (s.shards) for (let i = 0; i < 4; i++) {
          const a = Math.PI * .5 * i + u * 8
          this.put(this.balls, x + .74 * Math.cos(a), y + .42 * Math.sin(a), z + .64 * Math.sin(a), .85, yaw, u * 14, 0, .5, HOT)
        }
        // A shadow under the falling bomb tells everyone where it will land.
        fx.mark(GLOW, s.x1, s.z1, .6 + u * (s.s?.splash ?? 2) * .66, C.soot, .55 * u, 0)
        break
      }
      case 'pot': put(this.pots, 1.55, u * 6, .3); tail(4.8, .53, C.amber, C.ember); trail('flame', 2.6, TONES.fire, { size: [.7, 1.1], speed: [.2, .6], lifetime: [.25, .45] }); break
      case 'shard': put(this.balls, .6, u * 14, 0, .3); tail(1.4, .13, C.amber, C.ember); break
      default: tail(3, .3, C.core, C.deep, 1, 1); trail('mote', 1.7, TONES.core, { size: [.3, .6], speed: [.3, 1.1], lifetime: [.25, .45] }); fx.puff(DOT, x, y, z, C.core, { life: .09, size: .42, add: 1 })
    }
  }

  /** A blast of radius `r`: fire, smoke and sparks, light and a ring on the ground, and what it tears out of it. */
  private boom(x: number, z: number, r: number, t: Tone, k = 1, y = .2) {
    const { fx, vfx } = this
    vfx.blast(x, y, z, r, t, k)
    fx.ring(SHOCK, x, z, r * .25, r, t.glow, .34, .95)
    fx.ring(GLOW, x, z, r, r * 1.4, t.glow, .34, .85, 1)
    vfx.spray('chunk', (1.5 + r * 2) * k, x, y + .2, z, this.soil, { ...FLAT, speed: [4 + r, 7 + r * 1.6], size: [.14, .2 + r * .07] })
    this.land.scorch(x, z, r * .85, .8)
  }
  /** Lightning along a line of points: it flickers along a new way every time, and gets thinner. */
  private lightning(pts: number[], c: readonly number[], w: number, again = 2) {
    if (again && !this.vfx.calm) this.later(.05 + Math.random() * .035, () => this.lightning(pts, c, w * .72, again - 1))
    // Kinks between the links make it look like lightning instead of string.
    const path: number[] = [pts[0], pts[1], pts[2]]
    for (let i = 3; i < pts.length; i += 3) {
      const [ax, ay, az] = path.slice(-3), bx = pts[i], by = pts[i + 1], bz = pts[i + 2], l = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.min(6, Math.round(l / 1.1)))
      for (let k = 1; k < n; k++) { const u = k / n, j = .34 * Math.min(1, l / 3); path.push(ax + (bx - ax) * u + (Math.random() - .5) * j * 2, ay + (by - ay) * u + (Math.random() - .5) * j * 2, az + (bz - az) * u + (Math.random() - .5) * j * 2) }
      path.push(bx, by, bz)
    }
    this.fx.line(path, w * 2.8, c, .17, .8)
  }
  private column(x: number, z: number, t: Tone, w = .9) {
    const { fx, vfx } = this
    fx.line([x, 14, z, x, 0, z], w, t.glow, .7, .8)
    fx.ring(SHOCK, x, z, .4, 3, t.glow, .6)
    fx.ring(RAYS, x, z, 0, 2.6, t.glow, .8, .9, 1)
    for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, s = Math.sin(a), c = Math.cos(a), d = w * (.5 + Math.random() * .8); vfx.spray('mote', 1, x + s * d, .2 + Math.random() * 2, z + c * d, t, { direction: [s * .3, 1, c * .3], spread: .2, speed: [4, 9], size: [.35, .75], lifetime: [.6, 1.2] }) }
    vfx.spray('glint', 9, x, 1, z, t, { ...UP, speed: [6, 11], lifetime: [.8, 1.4] })
  }
  /** Crystals of ice shoot out of the ground all over a circle, one ring after the other. */
  private crystals(x: number, z: number, r: number, n: number, size: number) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + Math.random() * .7, u = Math.sqrt((i + .6) / n), s = Math.sin(a), c = Math.cos(a), k = size * (.6 + Math.random() * .8)
      this.later(u * .22, () => this.vfx.spray('spike', 1, x + s * r * u, 0, z + c * r * u, TONES.ice, { direction: [s * (.2 + u * .75), 1, c * (.2 + u * .75)], spread: .14, size: k, colorStart: CRYSTAL }))
    }
  }
  /** The crystal cracks, and a ring of its own light sweeps the ground around it clear. */
  private rift(x: number, z: number, r: number, n: number) {
    const { fx, vfx } = this, t = n > 1 ? TONES.wrath : TONES.core
    vfx.flash(x, 4, z, r * 1.5, TONES.core)
    fx.line([x, 26, z, x, 3, z], 2.2, t.glow, .9, .9)
    for (let k = 0; k < 3; k++) this.later(k * .1, () => fx.ring(SHOCK, x, z, 2, r * (1 + k * .07), k ? t.glow : C.white, .7, 1))
    fx.ring(GLOW, x, z, r * .4, r * 1.15, t.glow, .8, .9, 1)
    fx.ring(RAYS, x, z, 0, r, t.glow, 1.1, .9, 1)
    vfx.roll(36, x, z, 3, r * 2.1, 1.9, t)
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, s = Math.sin(a), c = Math.cos(a); vfx.spray('shard', 2, x + s * 1.2, 4, z + c * 1.2, TONES.ice, { direction: [s, .45, c], spread: .3, speed: [9, 19], size: [.6, 1.3] }) }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + Math.random() * .6, d = r * (.6 + Math.random() * .35); this.lightning([x, 4.2, z, x + Math.sin(a) * d * .5, 2.4, z + Math.cos(a) * d * .5, x + Math.sin(a) * d, .2, z + Math.cos(a) * d], t.glow, .2) }
    vfx.spray('spark', 40, x, 4.2, z, t, { ...FLAT, speed: [10, 22] })
    this.shake(1.1, x, z)
  }
  /** The player gives a command. */
  private order(k: Command, x: number, z: number, r: number) {
    const { fx, vfx, works, soil } = this, tint = rgb(COMMAND_PLANS[k].tint)
    if (k === 'focus') {
      fx.ring(SHOCK, x, z, r * 2.4, r, tint, .35, .95); this.later(.3, () => fx.ring(RAYS, x, z, 0, r, tint, .6, .9, 1))
      for (const o of this.battle.buildings) if (o.tower && o.raise <= 0 && Math.hypot(o.x - x, o.z - z) < o.tower.range) { fx.line([o.x, works.top(o.id) * .85, o.z, x, 1.2, z], .15, tint, .45); works.pop(o.x, o.z) }
      vfx.spray('spark', 16, x, .6, z, TONES.fire, { ...UP, spread: .8, speed: [5, 11] })
    } else if (k === 'drums') {
      for (let i = 0; i < 5; i++) this.later(i * .2, () => { fx.ring(SHOCK, x, z, 2, 34, tint, .95, .6); this.shake(.1, x, z) })
      vfx.spray('mote', 26, x, 2.2, z, TONES.fire, { ...UP, spread: .9, speed: [5, 11] })
    } else {
      vfx.roll(18, x, z, r * .5, r * 2.3, 1.3, soil)
      vfx.spray('chunk', 20, x, .2, z, soil, { ...UP, spread: .7, speed: [6, 12], size: [.16, .36] })
      fx.ring(SHOCK, x, z, .4, r * 1.7, tint, .5, .95); fx.ring(RAYS, x, z, 0, r * 1.2, tint, .8, .8, 1)
      this.land.scorch(x, z, r * .8, .5)
      this.shake(.3, x, z)
    }
  }
  /** A specialist shows what they can do. What goes on for as long as it lasts is drawn in works.ts. */
  private feat(k: AceKind, x: number, z: number, r: number) {
    const { fx, vfx, works, soil, battle: b } = this, tint = rgb(ACE_PLANS[k].tint)
    if (k === 'sapper') { vfx.roll(9, x, z, .5, 3, .7, soil); fx.ring(SHOCK, x, z, .3, 2, tint, .4, .9); return }
    /** A ring that starts fast and slows down; what it comes past answers when it gets there. */
    const wave = (far: number, life: number, c: readonly number[], list: { x: number; z: number }[], answer: (o: { x: number; z: number }) => void) => {
      fx.ring(SHOCK, x, z, 1, far, c, life, .95)
      for (const o of list) this.later(life * (1 - Math.cbrt(1 - Math.min(.99, Math.hypot(o.x - x, o.z - z) / far))), () => answer(o))
    }
    fx.ring(RAYS, x, z, 0, 4.4, k === 'engineer' ? GOLD : tint, .9, .95, .4)
    if (k === 'tambour') {
      for (let i = 1; i < 4; i++) this.later(i * .2, () => fx.ring(SHOCK, x, z, .8, r, i & 1 ? C.amber : tint, .85, .8))
      vfx.flash(x, 1.6, z, 3.6, TONES.fire)
      vfx.spray('mote', 24, x, 1.8, z, TONES.fire, { ...UP, spread: .9, speed: [4, 10] })
      wave(r, .85, tint, b.squads.list.filter(q => q.side && q.count).map(q => b.squads.centre(q)), o => { fx.ring(SHOCK, o.x, o.z, .3, 2.2, C.amber, .4, .9); vfx.spray('glint', 3, o.x, 1.2, o.z, TONES.holy, { ...UP, spread: .6, speed: [3, 6] }) })
    } else if (k === 'sergeant') {
      vfx.flash(x, 1.7, z, 3, TONES.core)
      vfx.spray('mote', 12, x, 1.7, z, TONES.core, { ...UP, spread: 1, speed: [4, 9] })
      this.later(.16, () => fx.ring(SHOCK, x, z, .5, 7, C.white, .5, .9))
      wave(52, 1.3, tint, b.buildings.filter(o => o.camp && o.raise <= 0), o => {
        works.pop(o.x, o.z)
        fx.ring(RAYS, o.x, o.z, 0, 3.6, tint, .8, .9, 1); fx.ring(SHOCK, o.x, o.z, .6, 3.4, C.white, .45, .9)
        vfx.spray('mote', 9, o.x, 1.6, o.z, TONES.core, { ...UP, spread: .7, speed: [4, 8] })
      })
    } else {
      // A wave of light runs out over the town, and whatever tower it comes past is gilded. Yellow light on grass is a poisonous green, so the rings are amber.
      vfx.flash(x, 1.6, z, 6, TONES.holy)
      this.column(x, z, TONES.holy, .8)
      this.later(.2, () => fx.ring(SHOCK, x, z, 1, 40, C.amber, 1.2, .7, .2))
      wave(56, 1.4, GOLD, b.buildings.filter(o => o.tower && o.raise <= 0), o => {
        works.pop(o.x, o.z)
        fx.line([o.x, 13, o.z, o.x, 0, o.z], .75, C.gold, .7, .9)
        fx.ring(RAYS, o.x, o.z, 0, 3.4, GOLD, .9, .95, .3); fx.ring(SHOCK, o.x, o.z, .5, 3.2, C.amber, .5, .9, .2)
        vfx.spray('glint', 8, o.x, 2.6, o.z, TONES.holy, { ...UP, spread: .6, speed: [5, 10], lifetime: [.7, 1.3] })
      })
    }
  }
  /** Dust along the foot of a square building, driven outwards. */
  private skirt(x: number, z: number, half: number, n: number, speed: number, size: number, t: Tone) {
    for (let i = 0; i < n; i++) {
      const s = (i + Math.random() * .9) / n * 4, k = .6 + Math.random() * .8, u = (s % 1) * 2 - 1, side = Math.floor(s), px = side === 0 ? u : side === 1 ? 1 : side === 2 ? -u : -1, pz = side === 0 ? -1 : side === 1 ? u : side === 2 ? 1 : -u
      this.vfx.spray('dust', 1, x + px * half, .3, z + pz * half, t, { direction: [px, .2, pz], spread: .2, speed: [speed * .5, speed * 1.4], size: size * k })
    }
  }
  /** Fire and smoke from the mouth of a gun that points along `a`. */
  private muzzle(x: number, y: number, z: number, a: number, k: number) {
    const { vfx } = this, d = [Math.sin(a), .08, Math.cos(a)] as const
    vfx.flash(x, y, z, 2.6 * k, TONES.fire)
    vfx.spray('fire', 6 * k, x, y, z, TONES.fire, { direction: d, spread: .3, speed: [5 * k, 14 * k], size: [.7 * k, 1.2 * k], lifetime: [.13, .24] })
    vfx.spray('spark', 5 * k, x, y, z, TONES.fire, { direction: d, spread: .35, speed: [9, 17], lifetime: [.14, .26] })
    vfx.spray('smoke', 5 * k, x, y, z, STEAM, { direction: d, spread: .4, speed: [2, 7], size: [.55 * k, .95 * k], lifetime: [.45, .85] })
  }

  /** Shows one thing the engine reported. */
  event(e: Event) {
    const { fx, vfx, works, crowd, dirt, soil } = this, { x, z } = e
    const rank = (e.level ?? 1) - 1
    switch (e.k) {
      case 'die': crowd.fell(e); break
      case 'build': case 'ready': case 'upgrade': case 'sell': {
        const plan = planOf(e.kind as BuildKind), half = plan.size / 2, c = rgb(plan.tint)
        if (e.k === 'build' || e.k === 'sell') this.skirt(x, z, half, 24, 3, 1.05, soil)
        if (e.k === 'sell') { vfx.spray('glint', 18, x, 1.2, z, TONES.holy, { ...UP, spread: .6, speed: [5, 9] }); works.moved = true; break }
        if (e.k === 'build') { this.shake(.12, x, z); break }
        works.pop(x, z)
        fx.ring(SHOCK, x, z, half * .8, half * 2.3, c, .5)
        if (e.k === 'ready') { vfx.spray('glint', 9, x, 1.8, z, TONES.holy, { ...UP, spread: .6 }); this.skirt(x, z, half, 14, 2.6, .85, soil); break }
        // The old walls go down in a cloud, out of which the new ones spring up; the higher the level, the bigger the show.
        const n = e.n ?? 2, t = stuff(c)
        this.skirt(x, z, half, 16, 4.2, 1.05, STEAM); this.skirt(x, z, half * .9, 10, 2.4, .9, soil)
        vfx.flash(x, 1.8, z, half * 2.2, TONES.holy)
        vfx.spray('glint', 7 + n * 4, x, 1.8, z, TONES.holy, { ...UP, spread: .55, speed: [4 + n, 8 + n * 1.4], lifetime: [.7, 1.2] })
        vfx.spray('mote', 6 + n * 4, x, 1.2, z, t, { direction: [0, 1, 0], spread: .8, speed: [3, 7 + n], lifetime: [.5, 1] })
        fx.ring(RAYS, x, z, 0, half * (1.2 + n * .22), C.gold, .7, .85, 1)
        if (n >= 4) this.column(x, z, { ...TONES.holy, glow: c }, n === 5 ? 1.25 : .8)
        break
      }
      case 'horn': fx.ring(SHOCK, x, z, 1, 14, C.gold, .9, .8); fx.ring(RAYS, x, z, 0, 5, C.gold, .9, .8, 1); vfx.spray('mote', 14, x, 3, z, TONES.holy, { ...UP, spread: .9, speed: [4, 9] }); break
      case 'purse': fx.ring(RAYS, x, z, 0, 4.4, C.gold, .8, .9, 1); vfx.spray('glint', 12 + Math.min(18, (e.n ?? 0) / 4), x, 3.2, z, TONES.holy, { ...UP, spread: .8, speed: [6, 12], lifetime: [.7, 1.2] }); break
      case 'order': this.order(e.kind as Command, x, z, e.r ?? 3); break
      case 'flag': fx.ring(SHOCK, x, z, .3, 2.8, C.core, .45, .9); this.skirt(x, z, .3, 10, 2.4, .7, soil); break
      case 'raid': fx.ring(SHOCK, x, z, 1, 11, C.red, .9, .95); this.later(.25, () => fx.ring(SHOCK, x, z, 1, 11, C.red, .9, .8)); vfx.spray('smoke', 9, x, .6, z, TONES.wrath, { ...UP, spread: .6, speed: [3, 7] }); vfx.spray('ember', 20, x, .8, z, TONES.wrath, { ...UP, spread: .7, speed: [6, 13] }); break
      case 'rift': this.rift(x, z, e.r ?? 16, e.n ?? 1); break
      case 'spring': {
        const r = e.r ?? 3
        fx.ring(SHOCK, x, z, .5, r * 1.9, C.green, .45, .95)
        for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, d = Math.random() * r, s = Math.sin(a), c = Math.cos(a); fx.puff(CHIP, x + s * d, .4 + Math.random(), z + c * d, i % 3 ? C.leaf : C.green, { life: .9, size: .14 + Math.random() * .1, vx: s * 4, vy: 4 + Math.random() * 4, vz: c * 4, g: 11, spin: 9 }) }
        break
      }
      case 'ambush': {
        const r = e.r ?? 3
        vfx.flash(x, 1.2, z, r * 1.6, TONES.mint)
        fx.ring(SHOCK, x, z, .4, r * 2, C.green, .5, 1); fx.ring(RAYS, x, z, 0, r * 1.5, C.gold, .6, .8, 1)
        fx.puff(STAR, x, 2.6, z, C.gold, { life: .5, size: 1.5, grow: 1.4 })
        vfx.spray('spark', 16, x, 1.2, z, TONES.holy, { ...FLAT, speed: [6, 13] })
        this.shake(.2, x, z)
        break
      }
      case 'disband': vfx.roll(9, x, z, (e.r ?? 2) * .4, (e.r ?? 2) * 1.5, .8, soil); break
      case 'study': fx.ring(RAYS, x, z, 0, 3.4, C.lilac, .8, .8, 1); vfx.spray('mote', 10, x, 1.4, z, TONES.arcane, { ...UP, speed: [2, 5] }); break
      case 'learnt': { const core = e.kind!.startsWith('core'); this.column(x, z, core ? TONES.core : TONES.arcane, core ? 1.6 : .8); break }
      case 'shoot':
        if (e.kind === 'ball' || e.kind === 'bomb' || e.kind === 'pot') {
          const a = e.a ?? 0
          works.kick(x, z)
          this.muzzle(x + Math.sin(a) * 1.35, (e.y ?? 2) + .1, z + Math.cos(a) * 1.35, a, (e.kind === 'ball' ? .6 : .71) + .18 * rank)
        } else if (e.tower === 'arrow') {
          const a = e.a ?? 0, y = e.y ?? 3, heavy = e.kind === 'heavy'
          fx.puff(STAR, x + Math.sin(a), y, z + Math.cos(a), heavy ? C.gold : ARROW[rank], { life: .14, size: .32 + rank * .16 })
          if (rank > 1) vfx.spray('spark', rank + 1, x, y, z, heavy ? TONES.holy : TONES.core, { direction: [Math.sin(a), .04, Math.cos(a)], spread: .22, speed: [6, 11], lifetime: [.12, .2] })
        }
        else if (e.kind === 'spark') { fx.puff(STAR, x, e.y ?? 1, z, C.core, { life: .1, size: .6, add: 1 }); vfx.spray('mote', 3, x, e.y ?? 1, z, TONES.core, { size: [.2, .4], speed: [1, 3], lifetime: [.2, .4] }) }
        break
      case 'pin': {
        const hot = e.kind === 'fire', heavy = e.kind === 'heavy', y = e.y ?? 1
        fx.puff(STAR, x, y, z, hot ? C.ember : heavy ? C.gold : ARROW[rank], { life: .13 + rank * .02, size: heavy ? .95 : .28 + rank * .1 })
        if (rank >= 2) vfx.spray(hot ? 'flame' : 'spark', heavy ? 6 : 2, x, y, z, hot ? TONES.fire : heavy ? TONES.holy : TONES.core, { ...FLAT, speed: [2, 7], lifetime: [.13, .28] })
        break
      }
      case 'jet':
        fx.puff(DOT, e.x2 ?? x, e.y2 ?? .5, e.z2 ?? z, FLASH[rank], { life: .22, size: .44 + rank * .22, grow: .28, a: .85, add: 1 })
        if (rank > 0) vfx.spray('ember', rank, e.x2 ?? x, e.y2 ?? .5, e.z2 ?? z, TONES.fire, { ...UP, speed: [2, 5] })
        break
      case 'grape': {
        const a = e.a ?? 0, r = e.r ?? 9, y = e.y ?? 2, d = [Math.sin(a), -.1, Math.cos(a)] as const, mx = x + d[0] * 1.3, mz = z + d[2] * 1.3
        works.kick(x, z)
        this.muzzle(mx, y, mz, a, 1.35)
        const half = e.n ?? .5
        for (let i = -4; i <= 4; i++) {
          const turn = a + i * half / 4, d = r * (.85 + .15 * Math.abs(i) / 4)
          fx.line([mx, y, mz, x + Math.sin(turn) * d, .6, z + Math.cos(turn) * d], i % 2 ? .075 : .13, C.amber, .14, .32)
        }
        for (let i = 0; i < 22; i++) { const b = a + (Math.random() - .5) * 2 * half, v = (r - 1.3) / .22 * (.6 + Math.random() * .4); fx.puff(STREAK, mx, y, mz, i % 3 ? C.gold : C.white, { life: .22, size: .07, long: 7, vx: Math.sin(b) * v, vy: -6 + Math.random() * 3, vz: Math.cos(b) * v, add: 1 }) }
        vfx.spray('spark', 18, mx, y, mz, TONES.fire, { direction: d, spread: .5, speed: [r * 1.6, r * 3], lifetime: [.2, .4] })
        vfx.spray('smoke', 9, mx, y - .2, mz, STEAM, { direction: d, spread: .5, speed: [r * .4, r * 1.2], size: [.7, 1.2] })
        this.shake(.16, x, z)
        break
      }
      case 'bolt': {
        const p = e.pts!, core = e.kind === 'core', t = core ? TONES.core : TONES.arcane, n = p.length
        this.lightning(p, core ? t.glow : ARC[rank], core ? .24 : .1 + rank * .058, core || rank > 1 ? 2 : 1)
        if (!core && rank >= 3) this.lightning(p.slice(0, 6), rank === 4 ? C.violet : C.pink, .11, 0)
        for (let i = 3; i < n; i += core ? 6 : 3) {
          fx.puff(DOT, p[i], p[i + 1], p[i + 2], core ? t.glow : ARC[rank], { life: .2, size: core ? .75 : .35 + .15 * rank, add: 1, a: .9 })
          if (!core && i > 3 && i < n - 3 && i % (rank === 4 ? 9 : 6)) continue
          vfx.spray('spark', core ? 2 : 4, p[i], p[i + 1], p[i + 2], t, { ...FLAT, speed: [3, 8] })
          vfx.spray('mote', 2, p[i], p[i + 1], p[i + 2], t, { size: [.35, .7] })
          if (!core) vfx.flash(p[i], p[i + 1], p[i + 2], 1 + .38 * rank, t)
        }
        vfx.flash(p[0], p[1], p[2], core ? 3.4 : 1.2 + rank * .53, t)
        if (core) { vfx.spray('spark', 8, p[n - 3], p[n - 2], p[n - 1], t, { ...FLAT, speed: [4, 10] }); vfx.spray('mote', 5, p[n - 3], p[n - 2], p[n - 1], t); fx.ring(GLOW, p[n - 3], p[n - 1], .8, 1.8, t.glow, .3, .8, 1) }
        break
      }
      case 'beam': {
        const tx = e.x2!, ty = e.y2!, tz = e.z2!, path = [x, e.y!, z, tx, ty, tz]
        fx.line(path, .19 + .16 * rank, C.amber, .21 + rank * .045, .35)
        fx.line(path, .08 + .063 * rank, C.holy, .28 + rank * .043, .92)
        vfx.flash(x, e.y!, z, 1.4 + .53 * rank, TONES.holy); vfx.flash(tx, ty, tz, 1.5 + .87 * rank, TONES.holy)
        if (rank >= 2) vfx.ring(tx, ty, tz, 1.2 + .4 * rank, TONES.holy)
        if (rank >= 3) fx.line([tx, ty + (rank === 4 ? 6 : 2), tz, tx, ty, tz], rank === 4 ? .49 : .19, C.gold, .26)
        if (rank === 4) fx.puff(STAR, tx, ty + .48, tz, C.holy, { grow: .9, life: .33, size: .75 })
        fx.ring(RAYS, tx, tz, 0, .7 + .24 * rank, C.holy, .35 + rank * .06, .9, 1)
        vfx.spray('glint', 2 + rank * 1.5, tx, ty, tz, TONES.holy, { ...FLAT, speed: [3, 7], size: [.4, .75], lifetime: [.35, .7] })
        vfx.spray('mote', 2 + rank, tx, ty, tz, TONES.holy)
        break
      }
      case 'nova':
        if (e.kind === 'frost') {
          fx.ring(FROST, x, z, 0, e.r!, C.ice, .8, .9, .35)
          vfx.roll(16, x, z, e.r! * .3, e.r! * 2.2, 1.5, TONES.ice)
          this.crystals(x, z, e.r! * .95, 22, 1.15)
          vfx.spray('mote', 9, x, .6, z, TONES.ice, { ...FLAT, speed: [4, 10], size: [.3, .6] })
        } else { fx.ring(RAYS, x, z, 0, e.r!, C.holy, .8, .6, 1); vfx.spray('glint', 10, x, .8, z, TONES.holy, { ...FLAT, speed: [4, 9] }) }
        break
      case 'boom': {
        const r = e.r ?? 2, k = e.kind ?? 'ball'
        if (k === 'mine-frost') {
          fx.ring(FROST, x, z, 0, r * 1.05, C.ice, 1.1, 1, .35)
          vfx.flash(x, .8, z, r * 2.6, TONES.ice)
          vfx.roll(20, x, z, r * .3, r * 2.4, 1.8, TONES.ice)
          this.crystals(x, z, r * .95, 34, 1.6)
          vfx.spray('shard', 18, x, .4, z, TONES.ice, { ...FLAT, speed: [6, 12], size: [.5, 1] })
          vfx.spray('mote', 16, x, .8, z, TONES.ice, { ...FLAT, speed: [4, 11], size: [.3, .6] })
          this.shake(.3, x, z)
        } else if (k === 'mine-storm') { this.boom(x, z, r * .8, TONES.arcane, .8); vfx.spray('mote', 18, x, .8, z, TONES.arcane, { ...FLAT, speed: [4, 11] }); this.shake(.25, x, z) }
        else if (k === 'pot' || k === 'mine-fire') { this.boom(x, z, r, TONES.fire, .8); vfx.spray('flame', 6 + r * 4, x, .5, z, TONES.fire, { ...FLAT, speed: [2, 6], size: [.8, 1.5] }); this.shake(.2, x, z) }
        else if (k === 'shard') this.boom(x, z, r, TONES.fire, .4)
        else {
          this.boom(x, z, r, k === 'mine-blast' ? TONES.wrath : TONES.fire, e.tower ? .51 + rank * .15 : 1)
          if (e.tower && rank >= 2) fx.ring(SHOCK, x, z, r * .07, r * .77, FLASH[rank], .48, .92, .2)
          if (e.tower && rank >= 3) fx.ring(RAYS, x, z, 0, r, C.gold, .52, .78, .3)
          if (k === 'shell') vfx.spray('spark', 14, x, .45, z, TONES.holy, { ...UP, speed: [6, 13] })
          if (k === 'quake') { fx.ring(SHOCK, x, z, r * .3, r, dirt, .64, .9, 0); fx.ring(SHOCK, x, z, r * .1, r * .86, C.white, .45, .6); vfx.roll(24, x, z, r * .5, r * 1.4, 1.2, soil) }
          this.shake(k === 'ball' ? .08 + rank * .05 : k === 'quake' || k === 'mine-blast' ? .5 : .3, x, z)
        }
        break
      }
      case 'blow': this.blow(e); break
      case 'windup': if (e.kind === 'stomp' || e.kind === 'slam' || e.kind === 'meteor' || e.kind === 'blaze') fx.ring(RAYS, x, z, 0, (e.r ?? 1) * 2.4, C.red, .6, .5, .4); break
      case 'hurl': if (e.kind !== 'meteor' && e.kind !== 'bomb') vfx.spray('smoke', 6, x, (e.y ?? 2) + .2, z, STEAM, { ...FLAT, speed: [1, 3.5], size: [.4, .8], lifetime: [.35, .6] }); break
      case 'crack': {
        const r = e.r ?? 1.5
        vfx.flash(x, 1.6, z, 2.6, TONES.holy)
        vfx.spray('chunk', 8, x, 1.6, z, STONE, { ...FLAT, spread: 1.2 }); vfx.spray('chunk', 5, x, 1.8, z, stuff(rgb(planOf(e.kind as BuildKind).tint)), { ...FLAT, spread: 1.2 })
        vfx.spray('spark', 8, x, 1.5, z, TONES.fire, { ...FLAT, spread: 1.2 })
        for (let i = 0; i < 7; i++) vfx.spray('dust', 1, x + (Math.random() - .5) * r * 2, .5 + Math.random() * 2, z + (Math.random() - .5) * r * 2, soil)
        works.kick(x, z)
        break
      }
      case 'drum': fx.ring(SHOCK, x, z, .4, e.r ?? 8, C.gold, .7, .32); vfx.spray('mote', 5, x, 2.1, z, TONES.wrath, { ...UP, spread: .8 }); break
      case 'exhume':
        fx.ring(RAYS, x, z, 0, 2.6, C.violet, .8, .9, 1); fx.ring(GLOW, x, z, .6, 2.6, C.violet, .7, .8, 1)
        vfx.spray('chunk', 12, x, .1, z, soil, { ...UP, spread: .6, speed: [4, 8], size: [.15, .34] }); vfx.roll(10, x, z, .7, 2.4, .9, soil)
        vfx.spray('flame', 10, x, .4, z, TONES.arcane, { ...UP, speed: [1.5, 5], size: [.7, 1.2] }); vfx.spray('mote', 9, x, .5, z, TONES.arcane, { ...UP, speed: [3, 7] })
        break
      case 'strike': {
        const h = 6.5, ox = (Math.random() - .5) * 3, oz = (Math.random() - .5) * 3
        this.lightning([x + ox, h, z + oz, x + ox * .4, h * .55, z + oz * .4, x, .2, z], C.violet, .3)
        vfx.flash(x, .6, z, 3.6, TONES.arcane)
        fx.ring(SHOCK, x, z, .3, 1.9, C.violet, .3); fx.ring(GLOW, x, z, .8, 2, C.violet, .3, .8, 1)
        vfx.spray('spark', 9, x, .4, z, TONES.arcane, { ...FLAT, speed: [5, 11] }); vfx.spray('mote', 4, x, .5, z, TONES.arcane)
        this.shake(.1, x, z)
        break
      }
      case 'spark': { const y = e.y ?? 1; vfx.flash(x, y, z, 1.7, TONES.core); vfx.spray('spark', 6, x, y, z, TONES.core, { ...FLAT, speed: [4, 9] }); vfx.spray('mote', 3, x, y, z, TONES.core, { size: [.25, .5] }); break }
      case 'burst': {
        const y = e.y ?? 0, r = e.r ?? 1.5, t = e.kind === 'mech' ? TONES.fire : e.kind === 'balloon' ? TONES.wrath : TONES.core
        vfx.blast(x, y + .3, z, r * .9, t, .7)
        if (y < 1) { fx.ring(SHOCK, x, z, .3, r * 1.15, t.glow, .3); fx.ring(GLOW, x, z, r, r * 1.3, t.glow, .3, .7, 1) }
        else vfx.ring(x, y + .5, z, r * 2, t)
        break
      }
      case 'wardhit': vfx.spray('spark', 4, x, 1.2, z, TONES.arcane, { ...FLAT, speed: [3, 7] }); vfx.spray('mote', 1.5, x, 1.2, z, TONES.arcane, { size: [.3, .55] }); break
      case 'shieldhit': vfx.spray('spark', 5, x, 1.1, z, TONES.fire, { ...FLAT, speed: [4, 9] }); break
      case 'wardbreak': {
        const r = e.r ?? 3
        fx.ring(SHOCK, x, z, 1, r * 1.5, C.violet, .5); fx.ring(GLOW, x, z, r, r * 1.4, C.violet, .5, .9, 1)
        vfx.flash(x, 1.6, z, r * 2.6, TONES.arcane)
        for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, s = Math.sin(a), c = Math.cos(a), d = r * (.5 + Math.random() * .5); vfx.spray('shard', 1, x + s * d, .6 + Math.random() * 2.2, z + c * d, TONES.arcane, { direction: [s, .8, c], spread: .3, speed: [4, 9], size: [.4, .9] }) }
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; vfx.spray('mote', 2, x + Math.sin(a) * r, 1, z + Math.cos(a) * r, TONES.arcane, { direction: [Math.sin(a), .6, Math.cos(a)], spread: .4, speed: [2, 6] }) }
        this.shake(.35, x, z)
        break
      }
      case 'shieldbreak': {
        const r = e.r ?? 3
        crowd.scatter(x, z, r * .7)
        fx.ring(SHOCK, x, z, 1, r * 1.4, C.gold, .45)
        vfx.flash(x, 1.4, z, r * 2, TONES.holy); vfx.roll(14, x, z, r * .5, r * 1.6, .9, soil)
        vfx.spray('spark', 26, x, 1.2, z, TONES.fire, { ...FLAT, spread: 1.2, speed: [6, 14] })
        this.shake(.35, x, z)
        break
      }
      case 'wreck': vfx.spray('chunk', 22, x, 1, z, WOOD, { ...FLAT, speed: [5, 11] }); works.rubble(x, z, 1.4, C.wood, 12); this.boom(x, z, 2.2, TONES.fire, .9); this.kindle(x, z, 1.2, 3.4); this.shake(.4, x, z); break
      case 'aceback': { const c = rgb(ACE_PLANS[e.kind as AceKind].tint); this.column(x, z, { ...TONES.holy, glow: c }, .7); vfx.roll(8, x, z, .4, 3.6, .7, soil); break }
      case 'acefall': { const c = rgb(ACE_PLANS[e.kind as AceKind].tint), t = stuff(c); fx.ring(SHOCK, x, z, .3, 2.6, c, .6, .9); vfx.flash(x, 1, z, 3, t); vfx.spray('mote', 14, x, 1, z, t, { ...FLAT, speed: [3, 7], lifetime: [.6, 1.1] }); break }
      case 'feat': this.feat(e.kind as AceKind, x, z, e.r ?? 8); break
      case 'rested': {
        // A specialist who is ready again lights up for a moment; for a command it is the button that does so.
        if (!ACES.includes(e.kind as AceKind)) break
        const c = rgb(ACE_PLANS[e.kind as AceKind].tint)
        fx.ring(RAYS, x, z, 0, 1.7, c, .6, .8, 1); vfx.spray('glint', 5, x, 1.5, z, stuff(c), { ...UP, spread: .4, speed: [3, 5.5] })
        break
      }
      case 'spade': vfx.spray('chunk', 5, x, .3, z, soil, { ...UP, spread: .7, speed: [3, 6.5], size: [.12, .26] }); vfx.spray('dust', 2, x, .3, z, soil, { size: [.45, .8], speed: [.6, 1.6] }); break
      case 'pit': {
        // The branches break, and dust shoots up out of the hole.
        const r = e.r ?? 2.6
        fx.ring(SHOCK, x, z, r * .5, r * 1.9, C.amber, .45, .9)
        vfx.roll(12, x, z, r, 3.4, 1, soil)
        vfx.spray('dust', 6, x, .4, z, soil, { ...UP, spread: .5, speed: [2, 4.5], size: [.9, 1.5] })
        for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, d = Math.random() * r, s = Math.sin(a), c = Math.cos(a); fx.puff(CHIP, x + s * d, .3, z + c * d, i % 3 ? C.wood : C.leaf, { life: .9, size: .12 + Math.random() * .12, vx: s * 3, vy: 4 + Math.random() * 5, vz: c * 3, g: 15, spin: 10 }) }
        this.shake(.14, x, z)
        break
      }
      case 'pitfull': works.fill(x, z); vfx.roll(10, x, z, (e.r ?? 2.6) * .8, 2.6, .9, soil); break
      case 'snare': {
        // A giant goes in up to the knee.
        const r = e.r ?? 1.5
        fx.ring(SHOCK, x, z, r * .4, r * 2.6, C.amber, .5, .95)
        vfx.roll(12, x, z, r * .7, 5, 1.1, soil)
        vfx.spray('chunk', 12, x, .2, z, soil, { ...UP, spread: .7, speed: [5, 10], size: [.14, .32] })
        this.shake(.3, x, z)
        break
      }
      case 'herofall': fx.ring(SHOCK, x, z, .3, 3, C.white, .6); vfx.flash(x, 1, z, 4, TONES.core); vfx.spray('mote', 20, x, 1, z, TONES.core, { ...FLAT, speed: [3, 8], lifetime: [.6, 1.2] }); vfx.spray('glint', 9, x, 1, z, TONES.core, { ...UP, speed: [5, 9] }); break
      case 'heroback': this.column(x, z, TONES.holy, 1); vfx.roll(12, x, z, .5, 5, .8, soil); break
      case 'wall': for (let i = 0; i < 5; i++) vfx.spray('dust', 1, x + (Math.random() - .5) * 1.8, .3, z + (Math.random() - .5) * 1.2, soil, { size: [.5, .8] }); if (e.n === 3) vfx.spray('glint', 5, x, 1, z, MITHRIL, { ...UP, spread: .6 }); break
      case 'mend': vfx.spray('glint', 3, x, .9, z, MITHRIL, { ...UP, speed: [2, 4], size: [.35, .6] }); break
      case 'slam': {
        // The front rank runs into the stones: dust all along the foot of the wall, splinters above it.
        const c = Math.cos(e.a ?? 0), s = Math.sin(e.a ?? 0), side = e.side ?? 1
        for (let i = 0; i < 4; i++) { const u = (Math.random() - .5) * 2, v = side * (.6 + Math.random() * .6); vfx.spray('dust', 1, x + c * u - s * v, .35, z + s * u + c * v, soil, { direction: [-s * side, .3, c * side], spread: .4, speed: [1.5, 3.5], size: [.55, .95] }) }
        works.rubble(x, z, .6, WALL_TONES[e.n ?? 0], 5)
        this.shake(.09, x, z)
        break
      }
      case 'smite': {
        const c = Math.cos(e.a ?? 0), s = Math.sin(e.a ?? 0), side = e.side ?? 1, k = Math.min(1.6, e.r ?? 1), hx = x - s * side * .6, hz = z + c * side * .6
        fx.puff(STAR, hx, 1.2, hz, C.white, { life: .13, size: .5 + k * .4, add: 1 })
        vfx.spray('spark', 2 + k * 3, hx, 1.2, hz, (e.n ?? 0) === 3 ? TONES.mint : TONES.fire, { direction: [-s * side, .6, c * side], spread: .8, speed: [4, 9] })
        works.rubble(x, z, .7, WALL_TONES[e.n ?? 0], Math.round(3 + k * 3))
        this.shake(.05 + k * .07, x, z)
        break
      }
      case 'wallfall':
        works.topple(x, z, e.a ?? 0, e.n ?? 0, e.side ?? 1)
        works.rubble(x, z, .9, WALL_TONES[e.n ?? 0], 9)
        vfx.spray('chunk', 9, x, 1, z, stuff(WALL_TONES[e.n ?? 0]), { ...FLAT, speed: [3, 8] })
        this.shake(.18, x, z)
        break
      case 'ruin': {
        const c = stuff(rgb(planOf(e.kind as BuildKind).tint)), r = e.r ?? 1.5, far = { ...FLAT, spread: 1, speed: [6, 13], size: [.25, .6] } as const
        vfx.spray('chunk', 18, x, 1.6, z, STONE, far); vfx.spray('chunk', 11, x, 2.2, z, c, far); vfx.spray('chunk', 9, x, 1.4, z, WOOD, far)
        this.boom(x, z, r * 1.7, TONES.fire, 1.2)
        vfx.roll(22, x, z, r * .7, r * 2.6, 1.5, soil)
        for (let i = 0; i < 9; i++) vfx.spray('smoke', 1, x + (Math.random() - .5) * r * 2, .8 + Math.random() * 2.4, z + (Math.random() - .5) * r * 2, TONES.fire, { size: [1.2, 2], lifetime: [1, 1.7] })
        this.kindle(x, z, r * .9, 5.5)
        this.shake(.6, x, z)
        works.moved = true
        break
      }
      case 'mine': fx.ring(SHOCK, x, z, .2, 1.4, C.gold, .35); vfx.spray('dust', 5, x, .2, z, soil, { size: [.4, .7] }); break
      case 'corehit': {
        const k = e.r ?? .4, y = (e.y ?? 0) + .9
        vfx.flash(x, y, z, 2.4 + k * 2, TONES.core)
        fx.ring(SHOCK, this.battle.map.core.x, this.battle.map.core.z, 2, 4.6, C.red, .4)
        vfx.spray('shard', 3 + k * 5, x, y, z, TONES.core, { ...FLAT, speed: [4, 9] }); vfx.spray('spark', 7, x, y, z, TONES.wrath, { ...FLAT, spread: 1.2 })
        this.shake(.12 + k * .25, x, z)
        break
      }
      case 'won':
        // The party takes place wherever the player happens to look.
        for (let i = 0; i < 16; i++) this.later(i * .22, () => { const g = this.gaze() ?? { x, z: z - 8, w: 16, h: 16 }; this.firework(g.x + (Math.random() - .5) * 1.5 * g.w, 4 + Math.random() * 4, g.z + (.45 - Math.random() * 1.2) * g.h) })
        break
      case 'lost':
        this.boom(x, z, 6, TONES.core, 1.6, 1.5); vfx.spray('shard', 60, x, 2.4, z, TONES.core, { ...FLAT, spread: 1.2, speed: [7, 18], size: [.6, 1.6], lifetime: [.9, 1.7] })
        this.later(.25, () => { this.boom(x, z, 8, TONES.core, 1.2, 1); vfx.roll(34, x, z, 2, 14, 2, soil) })
        this.later(.6, () => this.kindle(x, z, 2.6, 9, TONES.core))
        fx.ring(SHOCK, x, z, 2, 26, C.core, 1.4)
        this.shake(1.6, x, z)
        break
    }
  }
  private kindle(x: number, z: number, r: number, life: number, tone = TONES.fire) { if (this.fires.length < 14) this.fires.push({ x, z, r, t: 0, life, tone }) }
  /** A giant's blow has landed. */
  private blow(e: Event) {
    const { fx, vfx, works, dirt, soil } = this, { x, z } = e, r = e.r ?? 3
    /** Lumps of earth, thrown up all over the place that was struck. */
    const lumps = (n: number, up: number, size: number) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.random() * r * .8; vfx.spray('chunk', 1, x + Math.sin(a) * d, .2, z + Math.cos(a) * d, soil, { direction: [Math.sin(a) * .5, 1, Math.cos(a) * .5], spread: .3, speed: [up * .6, up * 1.2], size: [size * .6, size * 1.3] }) } }
    switch (e.kind) {
      case 'sweep': {
        // The club leaves a bright arc behind it.
        const from = Math.random() * 6.28
        for (let i = 0; i < 16; i++) { const a = from + i / 16 * 4.6, s = Math.sin(a), c = Math.cos(a), v = 9; fx.puff(STREAK, x + s * r * .8, .9, z + c * r * .8, i % 3 ? C.gold : C.white, { life: .16 + i * .008, size: .1, long: 7, vx: c * v, vy: .4, vz: -s * v, add: 1 }) }
        fx.ring(SHOCK, x, z, r * .5, r * 1.1, C.steel, .25, .7)
        vfx.roll(9, x, z, r * .5, r * 2, .7, soil)
        this.shake(.08, x, z)
        break
      }
      case 'butt': fx.puff(STAR, x, 1, z, C.white, { life: .13, size: 1.1, add: 1 }); vfx.spray('spark', 5, x, 1, z, TONES.fire, { ...FLAT }); vfx.roll(6, x, z, .5, 4, .6, soil); this.shake(.07, x, z); break
      case 'slam': case 'stomp': {
        const big = e.kind === 'stomp'
        fx.ring(SHOCK, x, z, r * .2, r * 1.12, C.white, .42, .95); fx.ring(SHOCK, x, z, r * .1, r * 1.4, dirt, .7, .8, 0); fx.ring(GLOW, x, z, r * .5, r, C.amber, .3, .7, 1)
        vfx.flash(x, .7, z, r * 1.7, TONES.fire)
        vfx.roll(big ? 34 : 20, x, z, r * .3, r * 2.3, big ? 1.7 : 1.2, soil); if (big) vfx.roll(18, x, z, r * .15, r * 1.1, 1.4, soil)
        lumps(big ? 30 : 16, big ? 14 : 10, big ? .6 : .45)
        vfx.spray('spark', big ? 14 : 7, x, .4, z, TONES.fire, { ...FLAT, speed: [6, 13] })
        this.land.scorch(x, z, r * .7, .5)
        this.shake(big ? 1.15 : .6, x, z)
        break
      }
      case 'blaze':
        this.boom(x, z, r * .75, TONES.wrath, .8)
        // A wall of fire runs outwards from under the giant's feet.
        for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + Math.random() * .2, s = Math.sin(a), c = Math.cos(a); vfx.spray('flame', 1, x + s * r * .35, .4, z + c * r * .35, TONES.wrath, { direction: [s, .5, c], spread: .2, speed: [r * 1.2, r * 2], size: [1.3, 2.1], lifetime: [.45, .75] }) }
        for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r * .8; vfx.spray('flame', 1, x + Math.sin(a) * d, .5, z + Math.cos(a) * d, TONES.wrath, { ...UP, speed: [2, 6], size: [1.3, 2.4], lifetime: [.4, .8] }) }
        this.shake(.6, x, z)
        break
      case 'breath': {
        const y = e.y ?? 5.6
        vfx.flash(x, y, z, r * 2, TONES.wrath)
        for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r; vfx.spray('jet', 1, x + Math.sin(a) * d, y + (Math.random() - .5) * 1.4, z + Math.cos(a) * d, TONES.wrath, { ...FLAT, speed: [1, 4], size: [1.5, 2.6] }) }
        vfx.spray('smoke', 9, x, y, z, TONES.wrath, { scale: r * .5 }); vfx.spray('ember', 8, x, y, z, TONES.wrath, { speed: [2, 6] })
        break
      }
      case 'boulder': case 'stone': {
        const big = e.kind === 'boulder'
        vfx.flash(x, .8, z, r * 1.8, TONES.fire)
        fx.ring(SHOCK, x, z, r * .25, r * 1.15, C.white, .38, .9); fx.ring(SHOCK, x, z, r * .1, r * 1.35, dirt, .6, .8, 0)
        vfx.roll(big ? 20 : 13, x, z, r * .3, r * 2.2, big ? 1.4 : 1.1, soil); lumps(big ? 14 : 8, 10, .42)
        vfx.spray('chunk', big ? 16 : 9, x, .6, z, STONE, { ...FLAT, speed: [5, 11], size: [.3, big ? .85 : .6] })
        vfx.spray('spark', big ? 12 : 7, x, .4, z, TONES.fire, { ...FLAT })
        this.land.scorch(x, z, r * .7, .5)
        this.shake(big ? .42 : .28, x, z)
        break
      }
      case 'powder': this.boom(x, z, r * .9, TONES.wrath, .7); this.shake(.1, x, z); break
      default: {
        const pot = e.kind === 'pot'
        this.boom(x, z, r, TONES.wrath, pot ? .6 : .9)
        vfx.spray('flame', pot ? 7 : 12, x, .5, z, TONES.wrath, { ...FLAT, speed: [2, 6], size: [.8, 1.5] })
        this.shake(pot ? .1 : .3, x, z)
      }
    }
  }
  private firework(x: number, y: number, z: number) {
    const t = PARTY[Math.floor(Math.random() * PARTY.length)], { vfx } = this
    vfx.flash(x, y, z, 6, t); vfx.ring(x, y, z, 7, t)
    const ball = { direction: [0, .25, 0], spread: 4 } as const
    vfx.spray('mote', 26, x, y, z, t, { ...ball, speed: [9, 14], size: [.5, .9], lifetime: [.8, 1.3] })
    vfx.spray('glint', 20, x, y, z, t, { ...ball, speed: [7, 13], lifetime: [.9, 1.5] })
    vfx.spray('spark', 16, x, y, z, t, { ...ball, speed: [9, 18], lifetime: [.5, .9] })
  }
  dispose() { for (const b of this.toys) b.dispose(); for (const t of this.trash) t.dispose() }
}
