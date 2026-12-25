// The newcomers' tricks as the player sees them; what the tricks do is in trickArts.ts. Three things tell a trick: the figure that
// stands for its owner at this moment (dress), the signs that stay with it for as long as it lasts (wear and field), and the cue
// when it goes off (event). Counts the player has to know, such as the hits a bell still takes, float around their owner as beads.
import * as THREE from 'three'
import { Batch, type JointBatch, type Pose } from './batches'
import { samplePath, type Enemy, type Engine, type Tower } from './engine'
import type { Effects } from './fx'
import { walks } from './gait'
import { laid } from './laid'
import type { DrawRing } from './rivalVfx'
import type { TrickEvent, TrickShow } from './trickArts'

/** How somebody differs from his model at this moment. */
export interface Dress {
  /** The joint of the model that stands for him; '' for the model itself. */
  joint: string
  /** Still drawn with its wings, though it already counts as standing on the road. */
  winged: boolean
  /** Half gone: a ghost, an image, or somebody who hides. */
  pale: boolean
  /** Metres up and to the side, size of the whole, breadth and height against it. */
  y: number; aside: number; size: number; wide: number; high: number
  pitch: number; roll: number; turn: number
  /** Does not walk. */
  still: boolean
  /** Colour that shows through the skin, and how strongly. */
  skin: THREE.Color; tone: number
}
interface Look extends Dress {
  seen: number
  /** The last thing it did, and when. */
  show: TrickShow | ''; at: number
  /** Metres it has rolled, whether it is a ball right now, and a value of its own that is eased. */
  rolled: number; ball: boolean; k: number
  px: number; pz: number
}
/** What the view borrows from the renderer. */
export interface TrickStage {
  /** The batch of one figure of a model, `clear` for one that can be seen through. */
  figure(model: string, joint: string, clear?: boolean): JointBatch
  /** Roof and width of a tower. */
  shape(t: Tower): { top: number; wide: number }
  shake(amount: number): void
}
/** Something knocked off that flies, lands and lies about for a while. */
interface Bit {
  model: string; joint: string; x: number; y: number; z: number; vx: number; vy: number; vz: number
  heading: number; tumble: number; spin: number; rest: number; low: number; scale: number; t: number; dur: number; down: boolean
}

const skin = (r: number, g: number, b: number) => new THREE.Color(r, g, b)
/** Tints multiply a model's own colours, so these run past 1 in the channel that should shine. */
const SKIN = {
  hot: skin(2.3, .7, .42), rage: skin(1.9, .5, .46), gold: skin(1.95, 1.5, .5), violet: skin(1.3, .62, 2.05), ice: skin(.7, 1.25, 1.9), steel: skin(1.35, 1.5, 1.85),
  spark: skin(1.7, 1.6, .7), mint: skin(.75, 1.7, 1.35), leaf: skin(.75, 1.6, .7), spirit: skin(.62, 1.15, 1.6), fog: skin(.82, .92, 1.16), dead: skin(.42, .4, .46),
}
const WHITE = new THREE.Color(1, 1, 1)
/** Kinds that borrow a figure from somebody else's model. */
const FIGURE: Record<string, string> = { nestdoll2: 'mid', nestdoll3: 'small', broodegg: 'egg', strawman: 'dummy' }
/** Things that happen too often, or say too little, to be called out. */
const QUIET = new Set<TrickShow>(['halt', 'chip', 'land', 'ping', 'appear', 'burst', 'hatch', 'beneath', 'coins', 'clang', 'plate', 'takeoff', 'front', 'bell', 'open', 'lost', 'windup', 'bees',
  'lay', 'moth', 'feed', 'gather', 'boom'])
/** What works in the player's favour is called out in another colour. */
const CHANCE = new Set<TrickShow>(['topple', 'crack', 'bellbreak', 'return', 'coins', 'halt'])
/** Seconds before the same trick is named again. */
const SAY_EVERY = 3.2, SAY_ANY = .28

const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3()
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color(), _ahead = new THREE.Vector3(0, 0, 1), _spot = { x: 0, z: 0, dx: 0, dz: 1 }
const ease = (from: number, to: number, dt: number, time: number) => (from < to ? Math.min(to, from + dt / time) : Math.max(to, from - dt / time))
const hump = (k: number) => Math.sin(Math.max(0, Math.min(1, k)) * Math.PI)

export class TrickVfx {
  /** Names a trick in the player's language. */
  words: ((ev: TrickEvent) => string) | null = null
  /** Says what somebody is doing to a tower. */
  towerWords: ((how: 'hush' | 'stitch' | 'stare') => string) | null = null
  private readonly looks = new Map<number, Look>()
  private readonly said = new Map<string, number>()
  private readonly due = new Map<string, number>()
  private readonly circles: { kind: string; x: number; z: number }[] = []
  private readonly bits: Bit[] = []
  private readonly all: Batch[] = []
  /** Lines pulled tight, cones of light, links of a chain, beads, fog on the ground, slime, hoops and the arc a shield covers. */
  private readonly rods: Batch
  private readonly beams: Batch
  private readonly links: Batch
  private readonly beads: Batch
  private readonly mist: Batch
  private readonly puddles: Batch
  private readonly hoops: Batch
  private readonly arcs: Batch
  private readonly poles: Batch
  private readonly sheen: Batch
  private spoke = -9
  private time = 0
  private step = 0
  private frame = 0

  constructor(private readonly engine: Engine, private readonly fx: Effects, parent: THREE.Object3D, private readonly stage: TrickStage) {
    const batch = (geometry: THREE.BufferGeometry, material: THREE.Material, room: number) => { const b = new Batch(geometry, material, parent, room); this.all.push(b); return b }
    const flat = (opacity = 1, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: opacity < 1, opacity, ...more })
    this.rods = batch(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, .5), flat(), 24)
    this.beams = batch(new THREE.ConeGeometry(1, 1, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, .5), flat(.2, { side: THREE.DoubleSide, depthWrite: false }), 6)
    this.links = batch(new THREE.TorusGeometry(.1, .036, 4, 7).scale(1, 1.5, 1).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 64)
    this.beads = batch(new THREE.OctahedronGeometry(.095), flat(), 64)
    this.mist = batch(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), laid(0xffffff, .24), 8)
    this.puddles = batch(new THREE.CircleGeometry(1, 13).rotateX(-Math.PI / 2), laid(0xffffff, .5), 64)
    this.sheen = batch(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), laid(0xffffff, .55, { polygonOffsetFactor: -5, polygonOffsetUnits: -110 }), 64)
    this.hoops = batch(new THREE.TorusGeometry(1, .045, 5, 34).rotateX(Math.PI / 2), flat(.9), 12)
    this.arcs = batch(new THREE.RingGeometry(.84, 1, 22, 1, Math.PI / 2 - 1.26, 2.52).rotateX(Math.PI / 2), laid(0xffffff, .8, { side: THREE.DoubleSide }), 24)
    this.poles = batch(new THREE.BoxGeometry(.07, 1.35, .07), new THREE.MeshLambertMaterial({ color: '#9a6a3c', flatShading: true }), 8)
  }

  begin(dt: number) {
    this.step = dt
    this.time += dt
    this.frame++
    this.circles.length = 0
    for (const b of this.all) b.begin()
  }
  end() {
    this.scatter()
    for (const b of this.all) b.end()
    if (this.frame % 60 === 0) for (const [id, g] of this.looks) if (this.frame - g.seen > 60) this.looks.delete(id)
  }

  /** At most once in so many seconds. */
  private often(key: string, wait: number) {
    if ((this.due.get(key) ?? -9) > this.time) return false
    this.due.set(key, this.time + wait)
    return true
  }
  private chance(rate: number) { return Math.random() < this.step * rate }

  // ------------------------------------------------------------ the figure
  /** Which figure stands for it now and how it holds itself, or null when it looks like its model. `scale` is the size it is drawn at,
   * `downed` when a hero's skill has it on the ground. */
  dress(e: Enemy, scale: number, downed: boolean): Dress | null {
    const s = e.trick, trick = e.def.trick, joint = FIGURE[e.kind] ?? ''
    if (!s && !joint && !e.ghost && e.fogT <= 0 && !(this.looks.get(e.id)?.tone)) return null
    let g = this.looks.get(e.id)
    if (!g) this.looks.set(e.id, g = { joint: '', winged: false, pale: false, y: 0, aside: 0, size: 1, wide: 1, high: 1, pitch: 0, roll: 0, turn: 0, still: false, skin: WHITE, tone: 0,
      seen: 0, show: '', at: -9, rolled: 0, ball: false, k: 0, px: e.x, pz: e.z })
    g.seen = this.frame
    const moved = Math.min(.6, Math.hypot(e.x - g.px, e.z - g.pz)), side = e.id % 2 ? 1 : -1, dt = this.step, t = this.time, since = t - g.at
    g.px = e.x; g.pz = e.z
    g.joint = joint; g.winged = false; g.pale = e.ghost || e.veiled
    g.y = g.aside = g.pitch = g.roll = g.turn = 0
    g.size = g.wide = g.high = 1
    g.still = joint === 'egg' || joint === 'dummy'
    let tone = 0, colour = WHITE
    const glowing = (c: THREE.Color, how: number) => { if (how > tone) { tone = how; colour = c } }
    /** It rolls over the ground on a radius of so many model units. */
    const ball = (figure: string, r: number) => {
      g.joint = figure; g.still = true
      g.rolled += moved
      g.y = r * scale
      g.pitch = g.rolled / (r * scale)
    }
    /** Whatever is about to come out of a shell shakes it, harder and harder. */
    const hatching = (left: number, whole: number) => {
      const k = 1 - Math.max(0, left) / whole
      g.still = true
      g.roll = Math.sin(t * 27 + e.id) * .11 * k * k
      g.size = 1 + .1 * k + Math.abs(Math.sin(t * (4 + 9 * k))) * .05 * k
    }
    if (s && trick) switch (trick.kind) {
      case 'powder': if (s.on) { const k = 1 - Math.max(0, s.t) / trick.fuse; glowing(SKIN.hot, .35 + .6 * Math.abs(Math.sin(t * (9 + 22 * k)))); g.size = 1 + .2 * k } break
      case 'pack': if (s.n > 1) glowing(SKIN.rage, Math.min(.16, s.n * .022)); break
      case 'roll':
        if (e.kind !== 'boulderer') { g.rolled += moved; break }
        g.ball = s.a > (g.ball ? .1 : .28)
        if (g.ball) ball('ball', .55)
        break
      case 'spur': if (s.t > 0) { glowing(SKIN.spark, .65); g.pitch = .12 } break
      case 'leap':
        if (s.air <= 0) { if (g.show === 'land' && since < .2) g.high = 1 - .28 * hump(since / .2); break }
        if (e.def.flying) { g.pitch = .4; glowing(SKIN.mint, .5) }
        else { g.joint = 'leap'; g.still = true; g.y = -.15 * scale; g.pitch = -.55 + 1.1 * (1 - s.air / trick.dur) }
        break
      case 'shut':
        if (!s.on) { if (g.show === 'open' && since < .25) g.high = 1 + .16 * hump(since / .25); break }
        g.joint = 'shut'; g.still = true
        glowing(SKIN.steel, .42)
        g.roll = g.show === 'ping' && since < .25 ? Math.sin(t * 46) * .07 : 0
        if (g.show === 'shut' && since < .2) g.wide = 1 + .22 * hump(since / .2)
        break
      case 'dodge':
        if (trick.by === 'magic') {
          if (s.t > 0) g.joint = 'full'
          if (g.show === 'gulp' && since < .4) { g.size = 1 + .24 * hump(since / .4); glowing(SKIN.violet, .8) }
        } else if (g.show === 'sway' && since < .4) { g.roll = side * .8 * hump(since / .4); g.aside = side * .5 * hump(since / .4) }
        else if (s.t > 0) g.roll = Math.sin(t * 10 + e.id) * .2
        break
      case 'shed':
        if (e.kind === 'platebearer') { if (s.n >= trick.at.length) g.joint = 'bare'; else g.wide = 1 - .04 * s.n }
        else if (e.kind === 'twinhead' && s.n > 0) g.joint = 'one'
        break
      case 'twin':
        g.pale = false
        if (s.b === 1) g.joint = 'other'
        if (!s.on) { if (g.show === 'rise' && since < .5) glowing(SKIN.gold, .9 * (1 - since / .5)); break }
        {
          const lies = Math.min(1, since / .28, Math.max(0, s.t) / .5)
          g.roll = side * 1.48 * lies; g.y = .16 * scale * lies; g.still = true
          glowing(SKIN.dead, .8 * lies)
        }
        break
      case 'melt': { const left = e.hp / e.maxHp; g.high = .6 + .4 * left; g.wide = 1.16 - .16 * left; break }
      case 'mourn':
        if (trick.might) { glowing(SKIN.rage, Math.min(.85, s.n * .11)); g.size = 1 + s.n * .014 }
        if (trick.grow) g.size = 1 + s.b * .4
        if (g.show === 'feed' && since < .5) glowing(SKIN.leaf, .8 * (1 - since / .5))
        break
      case 'rewind': if (g.show === 'rewind' && since < .8) { glowing(SKIN.gold, 1 - since / .8); g.turn = (1 - since / .8) * 6.3 } break
      case 'barge': if (!s.on) g.pitch = -.07; break
      case 'swoop':
        if (e.def.flying || downed) { if (g.show === 'takeoff' && since < .3) g.pitch = -.4 * (1 - since / .3); break }
        if (s.a > .24) { g.winged = true; g.pitch = .75 } else g.joint = 'stand'
        break
      case 'phoenix': if (s.on && !downed) { g.joint = 'egg'; hatching(s.t, trick.t) } else if (g.show === 'reborn' && since < .6) glowing(SKIN.gold, 1 - since / .6); break
      case 'cocoon': if (s.on) { g.joint = 'cocoon'; hatching(s.t, trick.t) } break
      case 'hatch': hatching(s.t, trick.t); break
      case 'glow': if (g.show === 'glow' && since < .5) { glowing(SKIN.mint, .9 * (1 - since / .5)); g.size = 1 + .14 * hump(since / .5) } break
      case 'skate': if (e.slowT > 0 && e.slowF < .95) { glowing(SKIN.ice, .7); g.pitch = .16 } break
      case 'phase': glowing(s.on ? SKIN.gold : SKIN.violet, s.t < .8 ? .5 + .3 * Math.sin(t * 22) : .8); break
      case 'devour':
        g.size = 1 + s.b * .5
        if (s.wind > 0) { g.pitch = .3 * hump(1 - s.wind / .45); g.high = 1 + .12 * hump(1 - s.wind / .45) }
        else if (g.show === 'eat' && since < .4) g.wide = 1 + .25 * hump(since / .4)
        break
      case 'hook': if (s.wind > 0) g.turn = -.7 * hump((1 - s.wind / .4) * .5); else if (g.show === 'hook' && since < .25) g.turn = .8 * (1 - since / .25); break
      case 'wreck': if (s.wind > 0) { g.turn = Math.sin(t * 20) * .3; g.pitch = .14 } break
      case 'rivet': if (s.t < .4 && e.moving) g.pitch = -.12 * (1 - Math.max(0, s.t) / .4); else if (g.show === 'rivet' && since < .2) g.pitch = .26 * (1 - since / .2); break
      case 'magnet': if (g.show === 'magnet' && since < .35) glowing(SKIN.violet, .7 * (1 - since / .35)); break
      case 'guard': if (g.show === 'guard' && since < .35) { glowing(SKIN.gold, .8 * (1 - since / .35)); g.wide = 1.06 } break
      case 'stilts':
        if (s.on) break
        g.joint = 'short'
        // His head stays where it was and comes down with the rest of him.
        if (g.show === 'topple' && since < .36) { const k = since / .36; g.y = 1.255 * scale * (1 - k * k); g.roll = side * .6 * hump(k) }
        break
      case 'loot': if (g.show === 'coins' && since < .25) g.high = 1 + .2 * hump(since / .25); break
      case 'lives': if (g.show === 'up' && since < .45) { const k = since / .45; g.y = hump(k) * .9; g.turn = k * 6.28; glowing(SKIN.spirit, 1 - k) } break
      case 'flock':
        if (s.on) { g.size = 1.4; glowing(SKIN.gold, .7) }
        else if (s.t > 0) g.roll = Math.sin(t * 8 + e.id * 2.1) * .6
        break
      case 'swap': if (g.show === 'swap' && since < .45) { g.turn = (1 - since / .45) * 6.28; g.high = .4 + .6 * since / .45 } break
      case 'split': g.size = 1 - s.b * .06; break
      case 'anvil':
        glowing(SKIN.steel, s.a / trick.most * .9)
        if (g.show === 'crack' && since < .4) glowing(SKIN.hot, .9 * (1 - since / .4))
        break
      case 'wheel': if (s.on) ball('wheel', .52); break
      case 'gust': g.k = ease(g.k, s.on ? 1 : .15, dt, .5); if (s.on) g.pitch = .04; break
      case 'climb': {
        if (e.id % trick.of) break
        // Over shoulders and battlements alike.
        let up = 0
        for (const u of this.engine.units) if (!u.dead) { const d = Math.hypot(u.x - e.x, u.z - e.z); if (d < .9) up = Math.max(up, (1 - d / .9) * 1.5) }
        for (const b of this.engine.barriers) { const at = b.kind === 'spikes' ? null : b.block[e.path]; if (at != null) up = Math.max(up, Math.min(1, 1.5 - Math.abs(at - e.dist)) * 1.7) }
        const was = g.k
        g.k += (up - g.k) * Math.min(1, dt * 11)
        g.y = Math.max(0, g.k)
        if (dt > 0) g.pitch = Math.max(-1, Math.min(1, (was - g.k) / dt * .22))
        break
      }
      case 'echo': if (s.a > 0) glowing(SKIN.rage, .25 + .2 * Math.sin(t * 9)); break
      case 'star': if (s.on) glowing(SKIN.gold, .55); break
      case 'sham':
        if (e.kind === 'mirage') { g.pale = true; glowing(SKIN.violet, .5) } else g.roll = Math.sin(t * 5 + e.id) * .05
        break
      default: break
    }
    if (e.ghost) { glowing(SKIN.spirit, .95); g.y += .14 + .08 * Math.sin(t * 3 + e.id) }
    else if (e.fogT > 0) glowing(SKIN.fog, .6)
    if (tone > 0) g.skin = colour
    g.tone = ease(g.tone, tone, dt, .12)
    return g
  }

  // ------------------------------------------------------------ the signs that stay
  /** Reach is drawn once for a knot of the same kind; a circle under every one of them would hide the road. */
  private circle(kind: string, e: Enemy, r: number, color: string, ring: DrawRing) {
    if (this.circles.some(c => c.kind === kind && (c.x - e.x) ** 2 + (c.z - e.z) ** 2 < (r * .7) ** 2)) return false
    this.circles.push({ kind, x: e.x, z: e.z })
    ring(e.x, e.z, r, color)
    return true
  }
  private bead(x: number, y: number, z: number, size: number, color: string | THREE.Color) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, this.time * 2, 0)), _s.setScalar(size))
    this.beads.push(_m, typeof color === 'string' ? _c.set(color) : color)
  }
  /** Something to count: `n` of `most` beads in a circle over its head. */
  private count(x: number, y: number, z: number, n: number, most: number, color: string, r = .5) {
    for (let i = 0; i < n; i++) {
      const a = i / most * Math.PI * 2 + this.time * .9
      this.bead(x + Math.cos(a) * r, y + Math.sin(this.time * 3 + i) * .03, z + Math.sin(a) * r * .8, 1, color)
    }
  }
  /** A line pulled tight between two points. */
  private rod(ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, color: string) {
    _t.set(bx - ax, by - ay, bz - az)
    const far = _t.length()
    if (far < .05) return
    _q.setFromUnitVectors(_ahead, _t.divideScalar(far))
    _m.compose(_p.set(ax, ay, az), _q, _s.set(width, width, far))
    this.rods.push(_m, _c.set(color))
  }
  private hoop(x: number, y: number, z: number, r: number, color: string, tilt = 0, turn = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(tilt, turn, 0)), _s.setScalar(r))
    this.hoops.push(_m, _c.set(color))
  }
  /** Another part of the model, placed in the body's own space. */
  private part(model: string, joint: string, body: THREE.Matrix4, color: THREE.Color, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0],
    size: readonly [number, number, number] = [1, 1, 1], pose?: Pose, clear = false) {
    _m.compose(_p.set(...at), _q.setFromEuler(_e.set(...turn)), _s.set(...size))
    this.stage.figure(model, joint, clear).push(_n.multiplyMatrices(body, _m), color, pose)
  }
  /** What is left of a time, as a circle that closes round whoever waits for it. */
  private countdown(e: Enemy, left: number, whole: number, r: number, color: string, ring: DrawRing) { ring(e.x, e.z, .42 + r * Math.max(0, left) / whole, color) }

  /** Everything that goes with it while it is up to something. `body` is the matrix it was drawn with and `tint` its colour,
   * (x, y, z) the foot of the drawn body and `tall` its height. */
  wear(e: Enemy, dress: Dress | null, body: THREE.Matrix4, tint: THREE.Color, x: number, y: number, z: number, tall: number, face: number, scale: number, ring: DrawRing) {
    const { fx } = this, t = this.time, sin = Math.sin(face), cos = Math.cos(face), g = dress as Look | null
    if (e.plate > 0) {
      const h = e.def.height / e.def.scale, big = Math.max(.8, h * .75)
      for (const back of [0, Math.PI]) this.part('rivetsmith', 'plate', body, WHITE, [0, h * .56, back ? -.26 : .26], [back ? .2 : -.2, back, 0], [big, big, big])
    }
    if (e.cheerT > 0 && e.moving && this.chance(3)) fx.particle({ x: x - sin * .3, y: .16, z: z - cos * .3, vx: -sin * 1.4, vy: .2, vz: -cos * 1.4, life: .4, size: .3, endSize: .05, color: '#ffc93e', gravity: 0 }, false)
    if (e.ghost && this.chance(4)) fx.particle({ x: x + (Math.random() - .5) * .5, y: y + tall * Math.random(), z: z + (Math.random() - .5) * .5, vy: .7, life: .7, size: .24, endSize: .04, color: '#8fdcff', gravity: 0 })
    const s = e.trick, trick = e.def.trick
    if (!s || !trick || !g) return
    switch (trick.kind) {
      case 'powder':
        if (!s.on) { if (this.chance(5)) fx.particle({ x: x - sin * .2, y: y + tall * .95, z: z - cos * .2, vy: .8, life: .25, size: .14, endSize: .02, color: '#ffc24a' }); break }
        this.circle(e.kind + e.id, e, trick.r, '#ff4a2a', ring)
        if (this.chance(40)) fx.particle({ x, y: y + tall * .95, z, vx: (Math.random() - .5) * 3, vy: 2.4, vz: (Math.random() - .5) * 3, life: .3, size: .2, endSize: .03, color: '#ffd45e', gravity: 6 })
        break
      case 'roll': {
        const fast = s.a > .3 && e.moving
        if (trick.grow) {
          const k = 1 + s.b * .95, r = .5 * k
          this.part('snowroll', 'ball', body, tint, [0, r, .49 + r], [g.rolled / (r * scale), 0, 0], [k, k, k])
          if (fast && this.chance(12)) fx.particle({ x: x + sin * scale, y: .2, z: z + cos * scale, vx: (Math.random() - .5) * 2, vy: 1, vz: (Math.random() - .5) * 2, life: .5, size: .22, color: '#f4fbff', gravity: 3 }, false)
        } else if (g.ball && this.chance(8 + 16 * s.a)) {
          fx.particle({ x: x - sin * .5 + (Math.random() - .5) * .7, y: .15, z: z - cos * .5 + (Math.random() - .5) * .7, vx: -sin * 1.5, vy: 1.1, vz: -cos * 1.5, life: .55, size: .4, endSize: .75, color: '#a89878', alpha: .6, gravity: 0 }, false)
        }
        break
      }
      case 'spur':
        if (s.t > 0 && this.chance(18)) fx.particle({ x: x - sin * .5, y: y + tall * (.2 + Math.random() * .6), z: z - cos * .5, vx: -sin * 2, vy: .4, vz: -cos * 2, life: .35, size: .24, endSize: .04, color: trick.by === 'magic' ? '#ffe04a' : '#ffa040', gravity: 0 })
        break
      case 'fog': {
        if (e.stunT > 0) break
        _m.compose(_p.set(e.x, .1, e.z), _q.identity(), _s.set(trick.r, 1, trick.r))
        this.mist.push(_m, _c.set('#dfe8f8'))
        this.circle(e.kind, e, trick.r, '#c9d6f0', ring)
        this.bead(x + (-.07 * cos + .31 * sin) * scale, y + 1.18 * scale, z + (.07 * sin + .31 * cos) * scale, 2.6 + Math.sin(t * 7) * .3, '#fff0a8')
        if (this.chance(9)) {
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * trick.r * .9
          fx.particle({ x: e.x + Math.cos(a) * r, y: .5 + Math.random() * .7, z: e.z + Math.sin(a) * r, vx: Math.sin(t + e.id) * .3, vy: .12, life: 1.9, size: 1.3, endSize: 2.3, color: '#e4ebf7', alpha: .34, gravity: 0 }, false)
        }
        break
      }
      case 'thief':
        // One more lump in the sack for every theft.
        for (let i = 0; i < s.n; i++) this.bead(x - sin * .32 + (i - (s.n - 1) / 2) * .2 * cos, y + tall * .72 + Math.sin(t * 9 + i) * .03, z - cos * .32 - (i - (s.n - 1) / 2) * .2 * sin, 1.7, '#ffcf3e')
        if (s.n && this.chance(5)) fx.particle({ x: x - sin * .3, y: y + tall * .7, z: z - cos * .3, vy: .8, life: .5, size: .16, color: '#ffd45e', gravity: 7 })
        break
      case 'front':
        if (e.stunT > 0) break
        _m.compose(_p.set(e.x, .09, e.z), _q.setFromEuler(_e.set(0, face, 0)), _s.setScalar(.86))
        this.arcs.push(_m, _c.set('#8fc2ff'))
        break
      case 'shed':
        if (e.kind !== 'chariot') break
        {
          const left = trick.at.length - s.n, phase = (g.rolled += e.moving ? this.step * e.def.speed : 0) / (.92 * scale) * Math.PI * 2, amp = e.moving ? 1 : 0
          const places = left >= 3 ? TEAM[3] : left === 2 ? TEAM[2] : left === 1 ? TEAM[1] : []
          places.forEach((at, i) => this.part('chariot', 'horse', body, tint, at, [Math.sin(phase + i) * .07 * amp, 0, 0], undefined, [phase + i * 1.1, amp, 0, 0]))
        }
        break
      case 'twin': {
        const mate = this.engine.enemy(s.by)
        if (s.on) { this.countdown(e, s.t, trick.t, 1.1, '#ff7f93', ring); if (this.chance(6)) fx.particle({ x, y: .3, z, vy: 1.4, life: .6, size: .22, endSize: .04, color: '#ff9fb0', gravity: 0 }) }
        // A red thread ties the pair together.
        if (mate && !mate.dead && s.b === 1 && (mate.x - e.x) ** 2 + (mate.z - e.z) ** 2 < 100) this.rod(e.x, .14, e.z, mate.x, .14, mate.z, .05, '#ff5c74')
        break
      }
      case 'chained':
        for (const id of s.links) {
          const o = this.engine.enemy(id)
          // Two who hold on to each other share one chain.
          if (!o || o.dead || (o.trick!.links.includes(e.id) && id < e.id)) continue
          this.chain(x, y + tall * .82, z, o.x, tall * .82, o.z, g.show === 'share' && t - g.at < .25)
        }
        break
      case 'umbrella': if (e.stunT <= 0) this.circle(e.kind, e, trick.r, '#8fb4e6', ring); break
      case 'melt': if (this.chance(16)) fx.particle({ x, y: y + tall * g.high + .05, z, vy: 1.3, life: .35, size: .3, endSize: .05, color: Math.random() < .5 ? '#ffb03a' : '#ffe07a', gravity: 0 }); break
      case 'ram': {
        const held = e.blockUnit >= 0 || e.blockBarrier >= 0, since = t - g.at
        const slide = g.show === 'ram' && since < .3 ? .3 * hump(since / .3) : held && s.t < .7 ? -.3 * (1 - Math.max(0, s.t) / .7) : e.blockBarrier >= 0 && e.attackAnim < .3 ? .3 * hump(e.attackAnim / .3) : 0
        this.part('ramcrew', 'ram', body, tint, [0, .62, slide])
        break
      }
      case 'mourn':
        if (trick.might) this.count(x, y + tall + .22, z, s.n, trick.most, '#ff4a4a', .42)
        else if (trick.grow) this.count(x, y + tall * g.size + .2, z, s.n, trick.most, '#fff4dc', .55)
        break
      case 'flag':
        if (!s.on) break
        this.part('flagheir', 'flag', body, tint, [-.34, .16, .1], [0, Math.sin(t * 3.2 + e.id) * .16, Math.sin(t * 2.3) * .04])
        this.circle(e.kind, e, trick.r, '#ffcf4a', ring)
        break
      case 'raise':
        this.circle(e.kind, e, trick.r, '#7fd4ff', ring)
        // So many it can still call back.
        this.count(x, y + tall + .1, z, trick.most - s.n, trick.most, '#8fe0ff', .5)
        break
      case 'glow':
        this.circle(e.kind, e, trick.r, '#5fe8cf', ring)
        if (this.chance(5)) fx.particle({ x: x + (Math.random() - .5) * .6, y: y - .3, z: z + (Math.random() - .5) * .6, vy: -.4, life: .9, size: .18, endSize: .03, color: '#8dffe8', gravity: 0 })
        break
      case 'skate':
        if (e.slowT > 0 && e.slowF < .95 && this.chance(16)) fx.particle({ x: x - sin * .3, y: .1, z: z - cos * .3, vx: -sin, vy: .5, vz: -cos, life: .5, size: .22, endSize: .03, color: '#bfeeff', gravity: 1 })
        break
      case 'hush':
        if (e.stunT > 0) break
        this.circle(e.kind, e, trick.r, '#a07bff', ring)
        this.hoop(x, y + tall * .55 + Math.sin(t * 1.4) * .35, z, .72 * scale, '#b99aff', .22, t)
        if (this.often('hush' + e.id, 1.6)) fx.ring(e.x, e.z, .4, trick.r, '#a07bff', 1.3, .45)
        break
      case 'stitch': case 'stare': {
        const tower = s.by >= 0 && this.engine.towers.find(o => o?.id === s.by)
        if (!tower) break
        const { top, wide } = this.stage.shape(tower)
        if (trick.kind === 'stare') {
          // Two cold eyes and the light they throw on the tower.
          _t.set(tower.x - x, top * .8 - y - tall * .2, tower.z - z)
          const far = _t.length()
          _q.setFromUnitVectors(_ahead, _t.divideScalar(far || 1))
          _m.compose(_p.set(x, y + tall * .2, z), _q, _s.set(wide * .95, wide * .95, far))
          this.beams.push(_m, _c.set('#ffd25a'))
          this.hoop(tower.x, top * .85, tower.z, wide * (1.05 + .08 * Math.sin(t * 6)), '#ffc23e')
        } else {
          for (const k of [-1, 1]) {
            const a = t * .6 + k * 1.1, r = wide * 1.05
            this.rod(x + cos * .2 * k, y + tall * .55, z - sin * .2 * k, tower.x + Math.cos(a) * r, .16, tower.z + Math.sin(a) * r, .035, '#cf9fd0')
            this.bead(tower.x + Math.cos(a) * r, .2, tower.z + Math.sin(a) * r, 1.4, '#ecd8f0')
          }
          this.hoop(tower.x, .22, tower.z, wide * 1.05, '#cf9fd0')
        }
        break
      }
      case 'phase':
        this.part('twofold', 'disc', body, _c.copy(s.on ? SKIN.gold : SKIN.violet), [0, 1.1, -.44], [0, 0, t * (s.on ? 2 : -2)], [1.25, 1.25, 1.25])
        break
      case 'magnet':
        if (e.stunT > 0) break
        this.circle(e.kind, e, trick.r, '#ff7a6a', ring)
        if (this.often('magnet' + e.id, 1.1)) fx.ring(e.x, e.z, trick.r, .5, '#ff7a6a', .9, .5)
        break
      case 'guard': this.circle(e.kind, e, trick.r, '#e8b04a', ring); break
      case 'loot': if (this.chance(6)) fx.particle({ x: x + (Math.random() - .5) * .8, y: y + tall * Math.random(), z: z + (Math.random() - .5) * .8, vy: .7, life: .5, size: .2, endSize: .03, color: '#ffe27a', gravity: 0 }); break
      case 'lives': this.count(x, y + tall + .2, z, trick.count - s.n, trick.count, '#a8e4ff', .3); break
      case 'bell':
        if (s.n <= 0) break
        {
          const ding = g.show === 'bell' && t - g.at < .22 ? 1 - (t - g.at) / .22 : 0
          this.part('bellmonk', 'bell', body, _c.setRGB(1 + ding * 1.4, 1 + ding, .9 + ding * .4), [0, 0, 0], [Math.sin(t * 44) * .07 * ding, 0, 0], [1.02, 1.02, 1.02], undefined, true)
          this.count(x, y + 1.78 * scale, z, s.n, trick.hits, '#ffcf4a', .6 * scale)
        }
        break
      case 'phoenix': if (s.on) { this.countdown(e, s.t, trick.t, 1.1, '#ffa03a', ring); if (this.chance(12)) fx.particle({ x: x + (Math.random() - .5) * .5, y: .2, z: z + (Math.random() - .5) * .5, vy: 1.8, life: .5, size: .26, endSize: .04, color: '#ff9a3a', gravity: 0 }) } break
      case 'cocoon': if (s.on) this.countdown(e, s.t, trick.t, 1.2, '#fff6dc', ring); break
      case 'hatch': this.countdown(e, s.t, trick.t, .6, '#c4d68c', ring); break
      case 'flock': if (s.on && this.chance(9)) fx.particle({ x: x - sin * .3, y, z: z - cos * .3, vx: -sin, vz: -cos, life: .5, size: .22, endSize: .03, color: '#ffd45e', gravity: 0 }); break
      case 'split': for (let i = 0; i < s.n; i++) this.bead(x + (i - .5) * .3 * cos, y + .22, z - (i - .5) * .3 * sin, 1.5, '#9fdcff'); break
      case 'plague':
        this.circle(e.kind, e, trick.r, '#a3bd58', ring)
        if (this.chance(11)) {
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * trick.r * .85
          fx.particle({ x: e.x + Math.cos(a) * r, y: .25, z: e.z + Math.sin(a) * r, vy: .5, life: 1.4, size: .7, endSize: 1.4, color: '#a8b86a', alpha: .4, gravity: 0 }, false)
        }
        break
      case 'wheel':
        if (s.on && e.moving && this.chance(10)) fx.particle({ x: x - sin * .5, y: .12, z: z - cos * .5, vx: -sin * 1.6, vy: .8, vz: -cos * 1.6, life: .45, size: .3, endSize: .6, color: '#b8a888', alpha: .55, gravity: 0 }, false)
        break
      case 'gust':
        this.part('sailcart', 'sail', body, tint, [0, 0, 0], [0, 0, 0], [1, 1, Math.max(.15, g.k * (1 + .06 * Math.sin(t * 13)))])
        if (s.on && this.chance(14)) fx.particle({ x: x - sin * 1.4 + (Math.random() - .5) * 1.4, y: .6 + Math.random() * 2, z: z - cos * 1.4 + (Math.random() - .5) * 1.4, vx: sin * 6, vz: cos * 6, life: .4, size: .16, endSize: .02, color: '#f4fbff', gravity: 0 }, false)
        break
      case 'baton': this.bead(x + cos * .24 * scale, y + tall * .5, z - sin * .24 * scale, 1.5, '#ffb93e'); break
      case 'echo': if (s.a > 0 && this.often('echo' + e.id, .55)) fx.ring(e.x, e.z, .3, 1.5, '#ffb866', .6, .7, y + tall * .6); break
      case 'star': {
        const ready = s.t <= 0
        if (!ready && !s.on) break
        // Several guards side by side open one ring between them.
        if (s.on && !this.circle(e.kind, e, trick.r, '#ffd45e', ring)) break
        const wide = s.on ? 1.3 + 1.2 * Math.min(1, (t - g.at) / .25) : 1.3
        this.part('astralguard', 'ring', body, WHITE, [0, .5, 0], [0, t * (s.on ? 5 : 1.5), 0], [wide, wide, wide])
        break
      }
      default: break
    }
  }
  /** Iron links that sag between two necks, and flash when they pass a blow on. */
  private chain(ax: number, ay: number, az: number, bx: number, by: number, bz: number, lit: boolean) {
    const far = Math.hypot(bx - ax, bz - az), n = Math.min(14, Math.max(3, Math.round(far / .23)))
    const heading = Math.atan2(bx - ax, bz - az)
    _c.set(lit ? '#ffe6a0' : '#b9c4d4')
    for (let i = 1; i < n; i++) {
      const k = i / n
      _q.setFromEuler(_e.set((k - .5) * -.9, heading, i % 2 ? Math.PI / 2 : 0))
      _m.compose(_p.set(ax + (bx - ax) * k, ay + (by - ay) * k - hump(k) * .22, az + (bz - az) * k), _q, _s.setScalar(1.15))
      this.links.push(_m, _c)
    }
  }

  /** What belongs to the road and the towers and not to anybody on it. */
  field() {
    const e = this.engine, tricks = e.tricks, t = this.time, now = e.time
    if (!tricks) return
    e.paths.forEach((path, i) => tricks.slime[i].forEach((until, at) => {
      if (until <= now) return
      // It dries from the edges, and it is wet for a while after it was laid.
      const left = Math.min(1, (until - now) / 1.4), side = Math.sin(at * 1.9) * .28, p = samplePath(path, at + .5, _spot)
      const x = p.x - p.dz * side, z = p.z + p.dx * side, r = (1.02 + .2 * Math.sin(at * 2.7)) * left
      _m.compose(_p.set(x, .055, z), _q.identity(), _s.set(r, 1, r))
      this.puddles.push(_m, _c.set('#8fa94e'))
      const a = at * 2.4 + t * .5
      _m.compose(_p.set(x + Math.cos(a) * r * .45, .065, z + Math.sin(a) * r * .45), _q, _s.set(r * .2, 1, r * .13))
      this.sheen.push(_m, _c.set('#e6ecc4'))
    }))
    for (const tower of e.towers) {
      if (!tower || (tower.hushT <= 0 && tower.dimT <= 0)) continue
      const { top, wide } = this.stage.shape(tower), how = tower.dimT > 0 ? 'stare' : this.stitched(tower) ? 'stitch' : 'hush'
      if (how === 'hush') {
        // Two hoops close round its head and hold the spell in.
        for (const k of [1, -1]) this.hoop(tower.x, top * .82, tower.z, wide * (.95 + .07 * Math.sin(t * 5 + k)), '#a07bff', .5 * k, t * k * 1.3)
      }
      if (this.chance(3)) this.fx.particle({ x: tower.x + (Math.random() - .5) * wide, y: top * .9, z: tower.z + (Math.random() - .5) * wide, vy: .5, life: .9, size: .3, endSize: .05, color: how === 'stare' ? '#ffcf5a' : how === 'stitch' ? '#e4a6c4' : '#b28cff', gravity: 0 })
      // The player hears of it once, when it begins.
      const key = how + tower.id, last = this.said.get(key) ?? -99
      this.said.set(key, t)
      if (t - last > 5) { const word = this.towerWords?.(how); if (word) this.fx.text(word, tower.x, top + 1.1, tower.z, 'ht-trick ht-harm', 1.5) }
    }
  }
  private stitched(tower: Tower) { return this.engine.enemies.some(o => !o.dead && o.trick?.by === tower.id && o.def.trick?.kind === 'stitch') }

  // ------------------------------------------------------------ bits and pieces
  private fling(model: string, joint: string, x: number, y: number, z: number, away: number, up: number, scale: number, more: Partial<Bit> = {}) {
    if (this.bits.length > 26) this.bits.shift()
    this.bits.push({ model, joint, x, y, z, vx: Math.sin(away) * (1.6 + Math.random()), vy: up, vz: Math.cos(away) * (1.6 + Math.random()), heading: Math.random() * 6.28, tumble: 0, spin: 7 + Math.random() * 5,
      rest: 0, low: .05 * scale, scale, t: 0, dur: 3.2, down: false, ...more })
  }
  /** They fly, bounce once, lie about for a while and sink into the ground. */
  private scatter() {
    const dt = this.step
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i]
      b.t += dt
      if (b.t > b.dur) { this.bits.splice(i--, 1); continue }
      if (!b.down) {
        b.vy -= 13 * dt
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
        b.tumble += b.spin * dt
        if (b.y <= b.low && b.vy < 0) {
          b.y = b.low
          if (b.vy < -3.2) { b.vy *= -.3; b.vx *= .5; b.vz *= .5; b.spin *= .5; this.fx.vfx.skirt(b.x, b.z, .5, 3) } else { b.down = true; b.tumble = b.rest }
        }
      }
      const sink = Math.max(0, b.t - b.dur + .5) / .5
      _m.compose(_p.set(b.x, b.y - sink * .5 * b.scale, b.z), _q.setFromEuler(_e.set(b.joint === 'horse' ? 0 : b.tumble, b.heading, b.joint === 'horse' ? b.tumble : 0)), _s.setScalar(b.scale))
      if (b.joint) this.stage.figure(b.model, b.joint).push(_m, WHITE)
      else this.poles.push(_m, WHITE)
    }
  }

  // ------------------------------------------------------------ the moment it happens
  /** `roof` gives the height of the head of the tower that stands there. */
  event(ev: TrickEvent, e: Enemy | undefined, tall: number, scale: number, roof: (x: number, z: number) => number) {
    const g = this.looks.get(ev.by), { fx } = this, vfx = fx.vfx, { x, z, tx, tz } = ev
    if (g) { g.show = ev.show; g.at = this.time }
    const y = ev.y + tall * .55, far = Math.hypot(tx - x, tz - z), face = far > .05 ? Math.atan2(tx - x, tz - z) : e?.heading ?? 0, dx = Math.sin(face), dz = Math.cos(face)
    /** A line of light between the two, from the first to the second, or `back` again. */
    const cast = (color: string, end: string, width: number, dur: number, fromY: number, toY: number, arch = 0, back = false) =>
      vfx.streak(color, end, width, dur, (k, out) => {
        const q = back ? 1 - k : k
        out.set(x + (tx - x) * q, fromY + (toY - fromY) * q + Math.sin(q * Math.PI) * arch, z + (tz - z) * q)
      })
    const heal = (px: number, pz: number, color: string, n = 5) => { fx.sprite('heal', px, .05, pz, 1.25); vfx.rise(px, pz, .5, color, n) }
    switch (ev.show) {
      case 'fuse':
        fx.ring(x, z, .2, 1.6, '#ff5a2a', .35, .9)
        fx.text('!', x, ev.y + tall + .5, z, 'ht-dodge', .7)
        break
      case 'boom': {
        const r = ev.n ?? 1.6
        // A whole line of kegs goes up at once now and then: only some of the blasts are drawn in full.
        if (this.often('boom', .07)) { vfx.blast(tx, .1, tz, r * 1.15, { big: true, tint: '#ff9a3a' }); this.stage.shake(.1) } else fx.sprite('flamepillar', tx, 0, tz, r * 1.3, { speed: 1.6 })
        fx.ring(tx, tz, .3, r, '#ff7a3a', .35, .9)
        break
      }
      case 'bowl':
        vfx.strike(tx, .8, tz, x, z, 8, '#ffe0a0', 1.3)
        vfx.skirt(tx, tz, 1.2, 10)
        fx.ring(tx, tz, .3, 1.7, '#ffcf8a', .35, .9)
        this.stage.shake(.06)
        break
      case 'halt':
        vfx.skirt(x, z, 1.2, 10)
        vfx.play('rock', { position: [x, .4, z], count: 6, scale: .7 })
        break
      case 'chip':
        vfx.frost(x + dx * .8, y * .7, z + dz * .8, .9)
        fx.burst(x + dx, .6, z + dz, '#f4fbff', 9, 3.4, { size: .2, additive: false, gravity: 9, life: .6 })
        break
      case 'spur':
        vfx.skirt(x, z, .9, 8)
        fx.ring(x, z, .3, 1.5, ev.kind === 'spurox' ? '#ffe04a' : '#ffa040', .35, .9)
        vfx.coil(x, z, .7, tall, ev.kind === 'spurox' ? '#ffe04a' : '#ffa040', '#ffffff', .4, 1.2, .12)
        break
      case 'leap':
        if (e?.def.flying) { vfx.streak('#d8fff4', '#4ad8c0', .16, .45, (_k, out) => out.set(e.x, e.y, e.z)); fx.ring(x, z, .7, .2, '#8df0dc', .25, .7, ev.y); break }
        vfx.skirt(x, z, .7, 7)
        fx.ring(x, z, .2, .9, '#c8f08a', .25, .7)
        break
      case 'land': if (!e?.def.flying) vfx.skirt(x, z, .8, 7); break
      case 'shut':
        fx.ring(x, z, 1.4, .3, '#ffd98a', .3, .95, y)
        vfx.play('spark', { position: [x, y, z], count: 9, scale: 1, colorStart: '#fff4d0', colorEnd: '#d8953a' })
        break
      case 'open': fx.ring(x, z, .3, 1.1, '#ffd98a', .3, .6, y); break
      case 'ping':
        vfx.play('spark', { position: [x + (Math.random() - .5) * .5, y + .2, z + (Math.random() - .5) * .5], count: 5, scale: .8, colorStart: '#ffffff', colorEnd: ev.kind === 'twofold' ? '#ffcf5a' : '#c8a060' })
        fx.ring(x, z, .2, .8, '#ffe2a8', .2, .6, y)
        break
      case 'steal': {
        const top = roof(tx, tz) * .6
        for (let i = 0; i < 5; i++) vfx.after(i * .05, () => cast('#ffe27a', '#e8a020', .16, .35, y, top, 1.2 + i * .15, true))
        fx.sprite('coins', tx, top, tz, 1.4)
        if (ev.n) fx.text('−' + ev.n, tx, roof(tx, tz) + .9, tz, 'ht-lost', 1.4)
        break
      }
      case 'return':
        fx.sprite('coins', x, .4, z, 2.2)
        vfx.rise(x, z, .8, '#ffd45e', 12)
        if (ev.n) fx.text('+' + ev.n, x, ev.y + 2.5, z, 'ht-gold ht-big', 1.4)
        break
      case 'decoy':
        fx.sprite('poof', x, .1, z, 1.7)
        fx.burst(x, .8, z, '#e8c85a', 10, 2.6, { size: .16, additive: false, gravity: 5, life: .7 })
        break
      case 'appear':
        fx.sprite('poof', x, .1, z, 1.4)
        vfx.play('mote', { position: [x, y, z], count: 6, colorStart: ['#ffffff', '#ffe08a'], colorEnd: '#c8963a' })
        break
      case 'mirage':
        for (const k of [-1, 1]) fx.sprite('poof', x + k * .8, .1, z, 1.3)
        fx.ring(x, z, .2, 1.9, '#c08bff', .45, .9)
        vfx.play('mote', { position: [x, y, z], count: 12, colorStart: ['#ffffff', '#c7a8ff'], colorEnd: '#6a45c8' })
        break
      case 'burst':
        if (ev.kind === 'broodegg') { fx.burst(x, .3, z, '#b3c872', 9, 2.8, { size: .2, additive: false, gravity: 9, life: .5 }); fx.ring(x, z, .15, .8, '#b3c872', .3, .7) }
        else if (ev.kind === 'strawman') { fx.sprite('poof', x, .1, z, 1.2); fx.burst(x, .8, z, '#e8c85a', 12, 2.8, { size: .17, additive: false, gravity: 7, life: .8 }) }
        else { vfx.play('mote', { position: [x, y, z], count: 9, colorStart: ['#ffffff', '#c7a8ff'], colorEnd: '#6a45c8' }); fx.ring(x, z, .2, .9, '#c08bff', .25, .7, y) }
        break
      case 'front':
        vfx.slash(x + dx * .3, y, z + dz * .3, .62, face, 2.2, '#ffffff', '#8fc2ff', .16)
        vfx.play('spark', { position: [x + dx * .5, y, z + dz * .5], count: 4, scale: .8, colorStart: '#ffffff', colorEnd: '#8fb4e6' })
        break
      case 'sway':
        // The shot passes where he stood.
        vfx.slash(x, y, z, .7, face, 2.8, '#fff2d8', '#ffb06a', .22)
        fx.ring(x, z, .3, 1, '#ffcf9a', .3, .6)
        break
      case 'gulp':
        fx.ring(x, z, 1.5, .15, '#c08bff', .32, .95, y)
        vfx.glow(x + dx * .3, y, z + dz * .3, 1.8, '#c08bff', .3)
        vfx.play('mote', { position: [x, y + .3, z], count: 8, colorStart: ['#ffffff', '#c7a8ff'], colorEnd: '#6a45c8' })
        break
      case 'shed':
        if (ev.kind === 'platebearer') {
          for (let i = 0; i < 3; i++) this.fling('platebearer', 'plate', x, y, z, i * 2.1 + ev.by, 4 + Math.random() * 1.5, scale)
          vfx.play('spark', { position: [x, y, z], count: 9, colorStart: '#ffffff', colorEnd: '#7fa8e0' })
          fx.ring(x, z, .3, 1.5, '#a9c8f0', .35, .8)
        } else if (ev.kind === 'chariot') {
          const side = (ev.n ?? 1) % 2 ? 1 : -1, h = e?.heading ?? 0
          this.fling('chariot', 'horse', x + Math.sin(h) * 1.4, .15, z + Math.cos(h) * 1.4, h + side * 1.2, 2.2, scale, { heading: h, spin: side * 4, rest: side * 1.45, low: .2 * scale, dur: 3.6 })
          vfx.skirt(x + Math.sin(h) * 1.4, z + Math.cos(h) * 1.4, 1.2, 12)
          this.stage.shake(.05)
        } else {
          fx.sprite('shatter', x, ev.y + tall * .85, z, 1.7)
          fx.ring(x, z, .4, 2, '#ff9a8a', .4, .9, ev.y + tall * .8)
          vfx.play('ray', { position: [x, ev.y + tall * .85, z], count: 9, colorStart: ['#ffffff', '#ffd0a0'], colorEnd: '#ff6a4a' })
        }
        break
      case 'lay': fx.sprite('poof', x - dx * .7, .05, z - dz * .7, .8); break
      case 'hatch':
        fx.burst(x, .3, z, '#c4d68c', 10, 2.8, { size: .2, additive: false, gravity: 9, life: .5 })
        fx.ring(x, z, .15, 1, '#c4d68c', .3, .8)
        break
      case 'fall':
        vfx.skirt(x, z, .9, 8)
        fx.ring(x, z, .2, 1.5, '#ff7f93', .4, .9)
        cast('#ffc0cb', '#ff4a66', .1, .4, .2, .9, .4)
        break
      case 'rise':
        vfx.coil(x, z, .8, tall + .4, '#ff7f93', '#ffe0a0', .7, 2, .18)
        vfx.rise(x, z, .7, '#ff9fb0', 12)
        fx.ring(x, z, .2, 1.8, '#ff9fb0', .4, .95)
        break
      case 'share':
        cast('#ffe6a0', '#d89a3a', .09, .16, y, y, 0)
        vfx.play('spark', { position: [tx, .8, tz], count: 3, scale: .7, colorStart: '#fff4d0', colorEnd: '#c8a060' })
        break
      case 'umbrella':
        // It rains off the iron.
        fx.ring(x, z, .25, 1.1, '#a9c8f0', .25, .85, ev.y + tall)
        fx.burst(x, ev.y + tall, z, '#ffe2a8', 5, 3, { size: .12, gravity: 8, life: .3 })
        break
      case 'ram':
        vfx.strike(tx, .8, tz, x, z, 9, '#ffe0a0', 1.4)
        fx.ring(tx, tz, .3, 1.8, '#ffcf6a', .35, .95)
        vfx.skirt(tx, tz, 1.1, 9)
        this.stage.shake(.08)
        break
      case 'vow':
        cast('#ffb0a8', '#ff3a3a', .12, .4, y, .4, .8, true)
        vfx.coil(x, z, .65, tall, '#ff4a4a', '#ffb8a0', .45, 1.4, .1 + .015 * (ev.n ?? 1))
        break
      case 'gather':
        cast('#fffaf0', '#d8c8a0', .16, .4, y, .3, 1.1, true)
        fx.ring(x, z, 1.1, .3, '#f4e8c8', .35, .7)
        break
      case 'feed':
        cast('#ffd0c0', '#c83a3a', .14, .4, y, .3, .4, true)
        vfx.rise(x, z, .5, '#8de07a', 5)
        break
      case 'rewind': {
        // Sand runs back along the way it came.
        const from = { x: tx, z: tz }
        fx.rune(from.x, from.z, 1.1, '#ffd45e', .8, { spin: -9 })
        fx.rune(x, z, 1.4, '#ffd45e', 1, { spin: -9 })
        for (const lift of [.4, .9, 1.4]) vfx.streak('#fff0b0', '#e8a83a', .16, .45, (k, out) => out.set(from.x + (x - from.x) * k, lift, from.z + (z - from.z) * k))
        vfx.coil(x, z, .9, tall + .6, '#ffd45e', '#fff6d0', .8, 2.4, .16)
        vfx.glow(x, y, z, 2.4, '#ffd45e', .35)
        break
      }
      case 'stele':
        vfx.quake(x, z, 2.2)
        vfx.play('rock', { position: [x, .5, z], count: 16, scale: 1.2 })
        vfx.skirt(x, z, 2, 18)
        fx.ring(x, z, .4, 2.6, '#e0c8a0', .5, .9)
        this.stage.shake(.16)
        break
      case 'flag':
        cast('#fff0b0', '#ffb02a', .2, .45, 1.6, 1.6, 1)
        fx.ring(tx, tz, .3, 2.4, '#ffcf4a', .5, .95)
        vfx.rise(tx, tz, .7, '#ffcf4a', 10)
        break
      case 'raise':
        fx.sprite('soul', tx, 0, tz, 2)
        fx.rune(tx, tz, 1, '#7fd4ff', 1)
        cast('#d8f4ff', '#4aa8e8', .14, .5, ev.y + tall, .3, .6)
        break
      case 'drop':
        vfx.skirt(x, z, 2, 18)
        fx.ring(x, z, .5, 2.6, '#ffd98a', .5, .9)
        for (let i = 0; i < 5; i++) vfx.after(i * .07, () => fx.sprite('poof', x + (i % 3 - 1) * .7, .05, z + (i > 2 ? -.8 : 0), 1.1))
        break
      case 'bees': vfx.play('mote', { position: [x, ev.y, z], count: 4, colorStart: ['#fff4a0', '#ffd03a'], colorEnd: '#c88a1a' }); break
      case 'stoop':
        vfx.streak('#fff2d8', '#ffa85a', .24, .35, (_k, out) => out.set(e?.x ?? x, e?.y ?? 0, e?.z ?? z))
        vfx.after(.2, () => { vfx.skirt(x, z, 1.1, 10); fx.ring(x, z, .2, 1.5, '#ffcf8a', .3, .9) })
        break
      case 'takeoff':
        vfx.skirt(x, z, 1, 8)
        fx.burst(x, .8, z, '#e8dcc8', 5, 1.6, { size: .16, additive: false, gravity: 1.5, life: 1, drag: 2 })
        break
      case 'glow':
        cast('#eafffa', '#4ae0c0', .16, .4, ev.y, .8, .3)
        vfx.glow(x, ev.y, z, 2, '#6affe0', .3)
        heal(tx, tz, '#6affe0', 4)
        break
      case 'thorns':
        vfx.slash(tx, .8, tz, .7, face, 2.2, '#ffd0c0', '#e84a3a', .18)
        for (const k of [-.4, 0, .4]) vfx.streak('#fff0d8', '#c86a3a', .07, .14, (q, out) => out.set(x + Math.sin(face + k) * (.3 + q), .8, z + Math.cos(face + k) * (.3 + q)))
        break
      case 'skate':
        vfx.frost(x, .15, z, .9)
        fx.ring(x, z, .3, 1.6, '#a8e4ff', .4, .9)
        break
      case 'windup': {
        const color = ev.kind === 'wrecker' ? '#ff9a3a' : ev.kind === 'gorger' ? '#ff5a4a' : '#ffd45e'
        fx.ring(tx, tz, 1.7, .4, color, ev.kind === 'wrecker' ? .6 : .42, .95)
        fx.text('!', x, ev.y + tall + .5, z, 'ht-dodge', .6)
        break
      }
      case 'eat':
        vfx.streak('#ffe0c0', '#e87a4a', .3, .22, (k, out) => out.set(tx + (x - tx) * k, .5 + (y - .5) * k + hump(k) * .5, tz + (z - tz) * k))
        fx.sprite('poof', tx, .1, tz, 1.1)
        vfx.after(.2, () => { fx.ring(x, z, 1.4, .3, '#ff8a6a', .3, .9, y); heal(x, z, '#ff9a7a', 8) })
        break
      case 'hook':
        for (const back of [false, true]) vfx.after(back ? .14 : 0, () => cast('#ffffff', '#9fb8d0', .12, .16, y, .7, .1, back))
        vfx.slash(tx, .7, tz, .9, face + Math.PI, 2.6, '#ffffff', '#ffd45e', .2)
        fx.ring(tx, tz, .2, 1.3, '#ffd98a', .3, .9)
        break
      case 'magnet':
        fx.bolt([{ x: tx, y: 1.2, z: tz }, { x: (x + tx) / 2, y: 2.4, z: (z + tz) / 2 }, { x, y, z }], '#ff8a7a', .12, .25)
        fx.ring(x, z, 1.3, .3, '#ff7a6a', .3, .9, y)
        break
      case 'scape':
        fx.ring(x, z, .4, ev.n ?? 3, '#8df09a', .6, .95)
        heal(x, z, '#8df09a', 12)
        vfx.spell(x, 1, z, '#8df09a', 1.6)
        break
      case 'spin':
        vfx.coil(x, z, .7, 1.4, '#ffffff', '#ffe8a8', .9, 4, .12)
        fx.ring(x, z, 1.5, .4, '#fff6dc', .5, .9)
        break
      case 'moth':
        vfx.play('shard', { position: [x, .8, z], count: 12, colorStart: ['#ffffff', '#fff0d0'], colorEnd: '#e0c890' })
        fx.sprite('levelup', x, 0, z, 2)
        break
      case 'guard':
        cast('#fff0c0', '#ffb93e', .16, .22, y, 1.2, .3, true)
        fx.ring(x, z, .3, 1.2, '#ffcf4a', .3, .9, y)
        vfx.play('spark', { position: [x, y, z], count: 6, colorStart: '#fff6d8', colorEnd: '#e89a2a' })
        break
      case 'topple':
        for (const k of [-1, 1]) this.fling('', '', x + k * .2, .7 * scale, z, k * 1.6 + face, 2.4, scale, { rest: Math.PI / 2, spin: 4 * k })
        vfx.after(.3, () => { vfx.skirt(x, z, 1.2, 12); fx.ring(x, z, .2, 1.5, '#e8d0a0', .3, .9) })
        break
      case 'beneath': fx.ring(x, z, .2, .9, '#ffe8b8', .22, .5, e?.def.flying ? ev.y : .1); break
      case 'coins':
        fx.sprite('coins', x, .4, z, 1.5)
        if (ev.n) fx.bounty(ev.n, x, ev.y, z)
        break
      case 'up':
        fx.sprite('soul', x, 0, z, 1.5)
        fx.ring(x, z, .2, 1.3, '#a8e4ff', .4, .95)
        if (ev.n) fx.text('×' + ev.n, x, ev.y + tall + .7, z, 'ht-count', 1)
        break
      case 'bell':
        fx.ring(x, z, .75 * scale, 1.7 * scale, '#ffd45e', .3, .8, y + .3)
        vfx.play('spark', { position: [x + (Math.random() - .5), y + .3, z + (Math.random() - .5)], count: 5, colorStart: '#fff6d8', colorEnd: '#e8a02a' })
        break
      case 'bellbreak':
        fx.sprite('shatter', x, .3, z, 2.4)
        vfx.play('shard', { position: [x, y, z], count: 20, scale: 1.2, colorStart: ['#fff6d8', '#ffcf4a'], colorEnd: '#b87a1a' })
        fx.ring(x, z, .4, 2.6, '#ffd45e', .45, .95)
        this.stage.shake(.08)
        break
      case 'wrench': {
        const top = roof(tx, tz)
        cast('#ffe0b0', '#ff8a2a', .16, .18, y, top * .5, .5)
        vfx.strike(tx, top * .5, tz, x, z, 12, '#ffcf6a', 1.4)
        fx.sprite('shatter', tx, top * .4, tz, 1.8)
        vfx.play('smoke', { position: [tx, top * .7, tz], count: 5, scale: 1 })
        fx.ring(tx, tz, .4, 2, '#ff9a3a', .45, .95)
        this.stage.shake(.06)
        break
      }
      case 'ash':
        fx.sprite('flamepillar', x, 0, z, 1.8)
        fx.burst(x, ev.y, z, '#ffb04a', 9, 2, { size: .18, additive: false, gravity: 2.4, life: 1, drag: 2 })
        break
      case 'reborn':
        fx.sprite('flamepillar', x, 0, z, 2.6)
        vfx.coil(x, z, .8, 2.6, '#ffb02a', '#fff0b0', .8, 2.2, .2)
        vfx.rise(x, z, .8, '#ffb04a', 14)
        fx.ring(x, z, .3, 2, '#ffb04a', .45, .95)
        break
      case 'lost': if (this.often('lost', .3)) fx.text('?', x, ev.y + .7, z, 'ht-count', .8); break
      case 'swap':
        for (const [px, pz] of [[x, z], [tx, tz]]) { fx.sprite('poof', px, .1, pz, 1.7); fx.ring(px, pz, .2, 1.4, '#e4a6c4', .4, .9) }
        cast('#ffe0f0', '#c886ac', .18, .35, 1, 1, 1.4)
        vfx.after(.02, () => cast('#fff0c0', '#ffb93e', .18, .35, 1, 1, .7, true))
        break
      case 'split':
        vfx.play('smoke', { position: [x, ev.y, z], count: 6, scale: 1, colorStart: ['#ffffff', '#d8ecff'], colorEnd: '#9ac0e0' })
        fx.ring(x, z, .3, 1.3, '#bfe2ff', .35, .8, ev.y)
        break
      case 'clang':
        vfx.play('spark', { position: [x + dx * .4, y + .2, z + dz * .4], count: 6, colorStart: '#ffffff', colorEnd: '#8fb4e6' })
        fx.ring(x, z, .3, 1.1, '#c8dcf4', .25, .4 + (ev.n ?? 0), y)
        break
      case 'crack':
        fx.sprite('shatter', x, .4, z, 2.2)
        vfx.play('shard', { position: [x, y, z], count: 16, colorStart: ['#ffffff', '#c8dcf4'], colorEnd: '#5a6a80' })
        fx.ring(x, z, .3, 2.1, '#ffffff', .4, .95)
        break
      case 'rivet':
        cast('#ffe8b0', '#ffa02a', .14, .22, y, .9, .7)
        vfx.after(.2, () => { vfx.play('spark', { position: [tx, 1, tz], count: 7, colorStart: '#fff6d8', colorEnd: '#ff9a2a' }); fx.ring(tx, tz, .8, .2, '#ffc24a', .25, .95, 1) })
        break
      case 'plate':
        vfx.play('spark', { position: [x, y, z], count: 6, colorStart: '#fff6d8', colorEnd: '#e8a02a' })
        if (this.often('plate', .09)) this.fling('rivetsmith', 'plate', x, y, z, Math.random() * 6.28, 3.6, 1, { dur: 1.8, rest: Math.PI / 2 })
        break
      case 'roll':
        vfx.skirt(x, z, .9, 8)
        fx.ring(x, z, .2, 1.2, '#e8d0a0', .3, .8)
        break
      case 'gust': {
        const h = e?.heading ?? 0
        for (const k of [-.7, 0, .7]) vfx.streak('#ffffff', '#a8d8ff', .13, .45, (q, out) => out.set(x + Math.cos(h) * k + Math.sin(h) * (q * 5 - 3), 1.2 + k * .4, z - Math.sin(h) * k + Math.cos(h) * (q * 5 - 3)))
        break
      }
      case 'baton':
        cast('#fff0c0', '#ffa02a', .2, .4, y, 1, 1.8)
        vfx.after(.36, () => { fx.ring(tx, tz, .2, 1.4, '#ffc24a', .35, .95); vfx.rise(tx, tz, .5, '#ffc24a', 7) })
        break
      case 'null':
        fx.ring(tx, tz, ev.n ?? 2, .2, '#c8b8ff', .4, .95)
        fx.sprite('poof', tx, .1, tz, 2)
        vfx.play('smoke', { position: [tx, .4, tz], count: 7, scale: 1.1, colorStart: ['#8a80a8', '#6a6088'], colorEnd: '#3a3450' })
        break
      case 'sweep':
        vfx.slash(x, 1, z, ev.n ?? 1.7, face, 5.4, '#ffffff', '#ff8a5a', .3)
        fx.ring(x, z, .4, ev.n ?? 1.7, '#ffb08a', .3, .8)
        break
      case 'echo':
        for (const wait of [0, .12]) vfx.after(wait, () => fx.ring(x, z, .3, 1.7, '#ffb866', .45, .85, y))
        break
      case 'ring':
        if (!this.often('ring', .25)) break
        fx.ring(e?.x ?? x, e?.z ?? z, .5, 2.8, '#ffd45e', .4, .95)
        vfx.coil(x, z, 2.4, 1.6, '#ffd45e', '#fff6d0', .7, 1.2, .16)
        vfx.glow(x, y, z, 3, '#ffd45e', .3)
        break
      case 'phase': {
        const color = ev.n ? '#ffcf4a' : '#b47bff'
        vfx.coil(x, z, .7, tall + .3, color, '#ffffff', .55, 1.8, .14)
        fx.ring(x, z, 1.3, .3, color, .35, .9)
        break
      }
    }
    this.say(ev, ev.y + tall + .8)
  }

  private say(ev: TrickEvent, y: number) {
    if (QUIET.has(ev.show)) return
    // The first plate, chain or debt says it all; later ones only when the last word is long gone.
    const key = ev.kind + ev.show
    if (this.time - (this.said.get(key) ?? -9) < SAY_EVERY || this.time - this.spoke < SAY_ANY) return
    const text = this.words?.(ev)
    if (!text) return
    this.said.set(key, this.time)
    this.spoke = this.time
    const at = ev.show === 'flag' || ev.show === 'baton' ? { x: ev.tx, z: ev.tz } : ev
    this.fx.text(text, at.x, y, at.z, CHANCE.has(ev.show) ? 'ht-trick ht-chance' : 'ht-trick ht-named', 1.35)
  }

  dispose() { for (const b of this.all) { b.dispose(); (b.mesh.material as THREE.Material).dispose() } }
}
/** Places of the horses before a chariot, by how many are left. */
const TEAM: Record<number, [number, number, number][]> = {
  1: [[0, 0, 1.45]], 2: [[-.28, 0, 1.4], [.28, 0, 1.4]], 3: [[0, 0, 1.45], [-.5, 0, 1.35], [.5, 0, 1.35]],
}
/** Whether a figure takes steps of its own. */
export const figureWalks = (model: string, joint: string) => walks(joint ? model + ':' + joint : model)
