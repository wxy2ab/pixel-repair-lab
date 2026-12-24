// The rivals' tricks as the player sees them; what the tricks do is in rivalArts.ts. A trick has its moment, shown by event(),
// and a stance has a standing sign drawn from the enemy's live state, so one glance tells which tower to use right now.
import * as THREE from 'three'
import { Batch } from './batches'
import type { Enemy } from './engine'
import type { Effects } from './fx'
import { TEMPER, type RivalEvent, type RivalShow } from './rivalArts'

/** How a rival's body differs from its model at this moment. */
export interface Guise {
  /** 0 on the road, 1 with nothing but a mound of earth to see. */
  sink: number
  /** 0 plain to see, 1 a shadow among shadows. */
  veil: number
  /** Colour that shows through its skin, and how strongly. */
  skin: THREE.Color; tone: number
}
/** What the sign of a rival needs from whoever draws the crowd. */
export type DrawRing = (x: number, z: number, r: number, color: string) => void

/** Tints multiply a model's own colours, so these run past 1 in the channel that should shine. */
const SKIN: Record<string, THREE.Color> = {
  physical: new THREE.Color(.42, .86, 2.1), magic: new THREE.Color(1.35, .55, 2.1), true: new THREE.Color(2, 1.55, .45),
  lit: new THREE.Color(1.3, 1.12, 1.7), open: new THREE.Color(1.75, .72, .55), guard: new THREE.Color(1.28, 1.2, .9),
}
/** The same three sorts of damage as light: blue for weapons, purple for spells, gold for pure force. */
export const TEMPER_COLOR: Record<string, string> = { physical: '#57a8ff', magic: '#bd7bff', true: '#ffd25e' }
/** A word over the head is a lesson, not a ticker: each trick names itself at most this often, in seconds. */
const SAY_EVERY = 2.6

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ')
const _c = new THREE.Color(), _white = new THREE.Color(1, 1, 1)
const ease = (from: number, to: number, dt: number, time: number) => (from < to ? Math.min(to, from + dt / time) : Math.max(to, from - dt / time))

export class RivalVfx {
  /** Names a trick in the player's language. */
  words: ((ev: RivalEvent, by: Enemy | undefined) => string) | null = null
  private readonly guises = new Map<number, Guise & { seen: number }>()
  private readonly said = new Map<RivalShow, number>()
  private readonly mounds: Batch
  private readonly discs: Batch
  private readonly blades: Batch
  private readonly beads: Batch
  private readonly circles: { kind: string; x: number; z: number }[] = []
  private time = 0
  private step = 0
  private frame = 0

  constructor(private readonly fx: Effects, parent: THREE.Object3D, earth: string) {
    const light = (opacity: number) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })
    this.mounds = new Batch(new THREE.IcosahedronGeometry(.62, 1).scale(1, .5, 1), new THREE.MeshLambertMaterial({ color: earth, flatShading: true }), parent, 24)
    this.discs = new Batch(new THREE.CircleGeometry(.5, 24), light(.72), parent, 12)
    this.blades = new Batch(new THREE.TorusGeometry(1, .035, 4, 28, Math.PI * .8).rotateX(Math.PI / 2), light(.9), parent, 12)
    this.beads = new Batch(new THREE.OctahedronGeometry(.1), light(1), parent, 48)
  }

  begin(dt: number) {
    this.step = dt
    this.time += dt
    this.frame++
    this.circles.length = 0
    for (const b of [this.mounds, this.discs, this.blades, this.beads]) b.begin()
  }
  end() {
    for (const b of [this.mounds, this.discs, this.blades, this.beads]) b.end()
    if (this.frame % 60 === 0) for (const [id, g] of this.guises) if (this.frame - g.seen > 60) this.guises.delete(id)
  }

  /** How deep it has dug itself in, how far it has faded, and what its skin shows. Eased, so that nothing pops. */
  guise(e: Enemy): Guise {
    const s = e.rival!, art = e.def.art!, dt = this.step
    let g = this.guises.get(e.id)
    if (!g) this.guises.set(e.id, g = { sink: 0, veil: art.kind === 'veil' && e.veiled ? 1 : 0, skin: _white, tone: 0, seen: 0 })
    g.seen = this.frame
    let tone = 0
    switch (art.kind) {
      case 'burrow': g.sink = ease(g.sink, s.on ? 1 : 0, dt, s.on ? .34 : .22); break
      case 'veil': g.veil = ease(g.veil, e.veiled ? 1 : 0, dt, e.veiled ? .5 : .1); break
      case 'temper': {
        // The colour creeps in while it learns and stands full once it is proof.
        const sort = TEMPER[s.n || s.t]
        if (sort) { g.skin = SKIN[sort]; tone = s.n ? .85 : Math.min(1, s.a / (e.maxHp * art.learn)) * .4 }
        break
      }
      case 'mirror': g.skin = SKIN.lit; tone = s.on ? .55 : 0; break
      case 'flawless': g.skin = s.on ? SKIN.guard : SKIN.open; tone = s.on ? .3 : .5 + Math.sin(this.time * 9) * .2; break
      default: break
    }
    g.tone = ease(g.tone, tone, dt, .3)
    return g
  }

  /** Reach is drawn once for a knot of the same kind; a circle under every soldier would hide the road. */
  private circle(kind: string, x: number, z: number, r: number, color: string, ring: DrawRing) {
    if (this.circles.some(c => c.kind === kind && (c.x - x) ** 2 + (c.z - z) ** 2 < (r * .7) ** 2)) return
    this.circles.push({ kind, x, z })
    ring(x, z, r, color)
  }

  /** The signs that stay while a stance lasts. (x, y, z) is the foot of the drawn body, tall its drawn height. */
  signs(e: Enemy, g: Guise, x: number, y: number, z: number, tall: number, face: number, ring: DrawRing) {
    const s = e.rival!, art = e.def.art!, { fx } = this, t = this.time, sin = Math.sin(face), cos = Math.cos(face)
    switch (art.kind) {
      case 'pavise':
        if (e.stunT <= 0) this.circle(e.kind, e.x, e.z, art.r, '#e0a860', ring)
        break
      case 'rod':
        this.circle(e.kind, e.x, e.z, art.r, '#ff9d5c', ring)
        // One spark on the rod for every bolt it has swallowed: six of them, and it strikes back.
        for (let i = 0; i < s.n; i++) {
          const a = t * 3 + i / art.load * Math.PI * 2, r = .34 + .05 * Math.sin(t * 9 + i)
          _m.compose(_p.set(x + Math.cos(a) * r, y + tall * 1.02 + Math.sin(t * 4 + i) * .05, z + Math.sin(a) * r), _q.identity(), _s.setScalar(1 + s.n / art.load * .6))
          this.beads.push(_m, _c.set('#a8e4ff'))
        }
        break
      case 'mirror':
        if (!s.on || e.stunT > 0) break
        this.circle(e.kind, e.x, e.z, art.r, '#c79bff', ring)
        _q.setFromEuler(_e.set(-.22, face, 0))
        _m.compose(_p.set(x + sin * .5, y + tall * .56, z + cos * .5), _q, _s.setScalar(.95 + Math.sin(t * 6 + e.id) * .06))
        // It flickers for its last second.
        this.discs.push(_m, _c.set('#d9b8ff').multiplyScalar(s.t < 1 ? .55 + .45 * Math.sin(t * 24) : 1))
        break
      case 'flawless':
        if (!s.on) {
          if (Math.random() < this.step * 9) fx.particle({ x: x + (Math.random() - .5) * .7, y: y + tall * (.3 + Math.random() * .6), z: z + (Math.random() - .5) * .7, vy: 1.1, life: .55, size: .26, endSize: .04, color: '#ff7a5c', gravity: 0 })
          break
        }
        // Two arcs of a blade too quick to follow.
        for (const side of [0, 1]) {
          _q.setFromEuler(_e.set(side ? .42 : -.34, t * (side ? -11 : 13), side ? .2 : -.24))
          _m.compose(_p.set(x, y + tall * (side ? .62 : .42), z), _q, _s.setScalar(.82 + side * .12))
          this.blades.push(_m, _c.set(side ? '#ffd98a' : '#fff6da'))
        }
        break
      case 'burrow': {
        if (g.sink < .04) break
        // A furrow of three heaps runs along above it.
        for (let i = 0; i < 3; i++) {
          const size = g.sink * (1 - i * .24) * (1 + Math.sin(t * 13 + i * 2) * .07)
          _m.compose(_p.set(x - sin * i * .52, -.03, z - cos * i * .52), _q.setFromEuler(_e.set(0, face + i * 1.7, 0)), _s.set(size, size * (.85 + .15 * Math.sin(t * 17 + i)), size))
          this.mounds.push(_m, _white)
        }
        if (Math.random() < this.step * 16 * g.sink) fx.particle({ x: x + (Math.random() - .5) * .6, y: .3, z: z + (Math.random() - .5) * .6, vx: (Math.random() - .5) * 1.4, vy: 1.6, vz: (Math.random() - .5) * 1.4, life: .5, size: .22, color: '#a98a62', gravity: 7 }, false)
        break
      }
      case 'veil':
        // Cold smoke trails from a shadow that walks.
        if (g.veil > .5 && Math.random() < this.step * 5) fx.particle({ x: x + (Math.random() - .5) * .5, y: y + tall * Math.random() * .8, z: z + (Math.random() - .5) * .5, vy: .5, life: .8, size: .34, endSize: .7, color: '#5a4a86', alpha: .5, gravity: 0 }, false)
        break
      case 'firebath':
        if (e.burnT > 0 && Math.random() < this.step * 7) fx.particle({ x: x - sin * .3, y: y + tall * .7, z: z - cos * .3, vx: -sin * 1.2, vy: .9, vz: -cos * 1.2, life: .5, size: .34, endSize: .06, color: '#8dff7a', gravity: 0 })
        break
      case 'spellmoth':
        // Dust that eats magic drifts down behind it.
        if (Math.random() < this.step * 6) fx.particle({ x: x - sin * .3 + (Math.random() - .5) * .9, y: y + .05, z: z - cos * .3 + (Math.random() - .5) * .5, vy: -.35, life: 1.1, size: .15, endSize: .03, color: Math.random() < .5 ? '#8dffe4' : '#c79bff', gravity: .1 })
        break
      default: break
    }
  }

  /** The moment a trick is done. `roof` gives the height of the head of the tower that stands there. */
  event(ev: RivalEvent, e: Enemy | undefined, tall: number, roof: (x: number, z: number) => number) {
    const { fx } = this, vfx = fx.vfx, { x, z, tx, tz } = ev
    const y = ev.y + tall * .55, far = Math.hypot(tx - x, tz - z), face = far > .05 ? Math.atan2(tx - x, tz - z) : e?.heading ?? 0
    const dx = Math.sin(face), dz = Math.cos(face)
    /** A line of light from the rival to where its trick lands, with a sag. */
    const cast = (color: string, end: string, width: number, dur: number, toY: number, arch = 0, back = false) =>
      vfx.streak(color, end, width, dur, (k, out) => {
        const q = back ? 1 - k : k
        out.set(x + (tx - x) * q, y + (toY - y) * q + Math.sin(q * Math.PI) * arch, z + (tz - z) * q)
      })
    switch (ev.show) {
      case 'block':
        // The arrow meant for a neighbour is pulled into the wood.
        if (far > .3) cast('#fff3d0', '#d8923e', .1, .12, .8, .35, true)
        vfx.play('spark', { position: [x + dx * .35, y, z + dz * .35], count: 4, scale: .8, colorStart: '#fff0c4', colorEnd: '#c07a34' })
        fx.burst(x + dx * .35, y, z + dz * .35, '#a8763e', 3, 2, { size: .12, additive: false, gravity: 8, life: .45 })
        break
      case 'vault':
        vfx.skirt(x, z, .9, 9)
        if (e) vfx.streak('#fff4c8', '#ffb648', .16, .85, (_k, out) => out.set(e.x, e.y + .7, e.z))
        fx.ring(x, z, .2, 1.1, '#ffe2a0', .32, .6)
        break
      case 'land':
        vfx.skirt(x, z, 1, 11)
        fx.ring(x, z, .2, 1.3, '#ffe2a0', .3, .6)
        break
      case 'plink':
        vfx.play('spark', { position: [x + (Math.random() - .5) * .4, y + .2, z + (Math.random() - .5) * .4], count: 4, scale: .7, colorStart: '#ffffff', colorEnd: '#8ea6c2' })
        fx.ring(x, z, .15, .6, '#c8d6e6', .2, .5, y)
        break
      case 'yield':
        // The blow slides round it in a half circle.
        vfx.slash(x, y, z, .72, face, 3.4, '#eafcff', '#7fd6e8', .22)
        fx.ring(x, z, .2, 1, '#bff0f7', .34, .55, y)
        break
      case 'ground':
        vfx.glow(x, ev.y + tall, z, 1.3, '#ffd08a')
        fx.bolt([{ x, y: ev.y + tall, z }, { x: x + (Math.random() - .5) * .8, y: .05, z: z + (Math.random() - .5) * .8 }], '#ffcf8a', .16, .2)
        vfx.play('ray', { position: [x, .1, z], count: 5, scale: .8, colorStart: ['#ffffff', '#ffcf8a'], colorEnd: '#d8742a' })
        break
      case 'discharge': {
        const top = roof(tx, tz)
        fx.bolt([{ x, y: ev.y + tall, z }, { x: (x + tx) / 2, y: Math.max(top, tall) + 1.4, z: (z + tz) / 2 }, { x: tx, y: top, z: tz }], '#9fdcff', .5, .34)
        vfx.glow(x, ev.y + tall, z, 2.6, '#9fdcff', .24)
        vfx.spell(tx, top, tz, '#7fc8ff', 1.5)
        fx.sprite('thunder', tx, top * .5, tz, 2)
        fx.ring(x, z, .3, 2.6, '#9fdcff', .4, .8)
        break
      }
      case 'reveal':
        fx.sprite('poof', x, .2, z, 1.5)
        vfx.play('smoke', { position: [x, y, z], count: 5, scale: .8, colorStart: ['#6a58a0', '#4a3f74'], colorEnd: '#2a2344' })
        vfx.play('mote', { position: [x, y, z], count: 6, colorStart: ['#ffffff', '#c7a8ff'], colorEnd: '#6a45c8' })
        break
      case 'snatch':
        cast('#ffe9b0', '#d08a3a', .16, .18, .25, .5)
        fx.sprite('poof', tx, .1, tz, 1.1)
        fx.burst(tx, .3, tz, '#c9a25c', 6, 2.4, { size: .13, additive: false, gravity: 9, life: .5 })
        break
      case 'defuse':
        cast('#e8d0a0', '#8a6a44', .14, .2, .15, .3)
        vfx.play('rock', { position: [tx, .15, tz], count: 5, scale: .7 })
        vfx.play('smoke', { position: [tx, .3, tz], count: 2, scale: .6 })
        fx.ring(tx, tz, .7, .15, '#ffb15a', .3, .8)
        break
      case 'throw':
        vfx.slash(x, y, z, 1.1, face, 2.6, '#fff0d0', '#c8a070', .2)
        cast('#f0e2c8', '#a08a68', .22, .22, .5, 1.1)
        vfx.after(.2, () => { vfx.skirt(tx, tz, .9, 9); fx.ring(tx, tz, .2, 1.2, '#e8d0a0', .3, .6) })
        break
      case 'harpoon': {
        // The line stays taut for as long as it pulls.
        const height = ev.tower === 'balloon' ? 3 : 1.1
        fx.bolt([{ x, y, z }, { x: tx, y: height, z: tz }], '#cfeaf5', .03, .5)
        cast('#ffffff', '#86c6de', .14, .16, height, .1)
        vfx.after(.14, () => { vfx.play('spark', { position: [tx, height, tz], count: 8, colorStart: '#ffffff', colorEnd: '#7fc4de' }); fx.ring(tx, tz, .9, .2, '#aee2f4', .3, .8, height) })
        break
      }
      case 'dive':
        vfx.skirt(x, z, 1, 12)
        vfx.play('rock', { position: [x, .2, z], count: 9, scale: .8 })
        break
      case 'surface':
        vfx.skirt(x, z, 1.1, 10)
        vfx.play('rock', { position: [x, .3, z], count: 10, scale: .9 })
        fx.ring(x, z, .2, 1.3, '#d9b98a', .35, .6)
        break
      case 'unearth':
        vfx.quake(x, z, 1.7)
        vfx.play('rock', { position: [x, .4, z], count: 16, scale: 1.3 })
        fx.ring(x, z, .3, 2, '#ffd166', .45, .9)
        break
      case 'bathe':
        fx.sprite('heal', x, .1, z, 1.2)
        vfx.rise(x, z, .55, '#8dff7a', 5)
        break
      case 'temper': {
        const color = TEMPER_COLOR[TEMPER[e?.rival?.n ?? 0] ?? 'physical']
        vfx.coil(x, z, .8, tall, color, '#ffffff', .6, 1.6, .16)
        vfx.glow(x, y, z, 2.6, color, .3)
        fx.ring(x, z, 1.6, .3, color, .4, .9)
        break
      }
      case 'crack':
        fx.sprite('shatter', x, y, z, 1.7)
        vfx.play('shard', { position: [x, y, z], count: 14, colorStart: ['#ffffff', '#cfe4ff'], colorEnd: '#7a86b8' })
        fx.ring(x, z, .3, 1.8, '#ffffff', .35, .8)
        break
      case 'tear':
        fx.burst(x, ev.y + .25, z, '#fff6e2', 4, 1.8, { size: .17, additive: false, gravity: 1.6, life: 1.1, drag: 2.4 })
        break
      case 'lift':
        fx.ring(x, z, .8, .25, '#eaf7ff', .32, .55, Math.max(.2, ev.y - .3))
        vfx.play('mote', { position: [x, ev.y, z], direction: [0, 1, 0], spread: .4, count: 3, colorStart: '#ffffff', colorEnd: '#bfe2ff' })
        break
      case 'glance': {
        // The shaft skids off along the feathers.
        const side = Math.random() < .5 ? -1 : 1
        vfx.play('spark', { position: [x, y, z], direction: [dz * side, .35, -dx * side], spread: .3, count: 6, scale: .85, colorStart: '#ffffff', colorEnd: '#9fc0e8' })
        vfx.slash(x, y, z, .55, face + side * .9, 1.7, '#ffffff', '#a9c6ea', .13)
        break
      }
      case 'devour':
        // Everything runs together into its wings and is gone.
        fx.ring(x, z, 1.15, .12, '#b98bff', .32, .85, y)
        vfx.glow(x, y, z, 1.2, '#7dffe0', .2)
        fx.burst(x, y, z, '#c7a2ff', 4, 1.1, { size: .12, gravity: .6, life: .7, drag: 2 })
        break
      case 'reflect': {
        const top = roof(tx, tz)
        vfx.glow(x + dx * .5, y, z + dz * .5, 1.9, '#e2c8ff', .2)
        fx.bolt([{ x: x + dx * .5, y, z: z + dz * .5 }, { x: tx, y: top, z: tz }], '#d3a6ff', .06, .26)
        vfx.spell(tx, top, tz, '#c58bff', 1.2)
        fx.ring(tx, tz, .4, 1.5, '#d3a6ff', .35, .7, top * .6)
        break
      }
      case 'mirror':
        vfx.glow(x + dx * .5, y, z + dz * .5, 2.2, '#e8d4ff', .3)
        vfx.play('ray', { position: [x + dx * .5, y, z + dz * .5], count: 8, scale: .8, colorStart: ['#ffffff', '#d9b8ff'], colorEnd: '#9a5cff' })
        fx.rune(x, z, 1.5, '#c79bff', .7)
        break
      case 'dim':
        vfx.play('mote', { position: [x + dx * .4, y, z + dz * .4], count: 5, colorStart: '#b99ae0', colorEnd: '#4a3a70' })
        break
      case 'deflect':
        vfx.play('spark', { position: [x, ev.y + tall, z], direction: [0, 1, 0], spread: 1, count: 8, scale: .9, colorStart: '#ffeab8', colorEnd: '#c8843a' })
        fx.ring(x, z, .3, 1.5, '#ffcf8a', .28, .6, ev.y + tall * .9)
        break
      case 'toll':
        // The sound of the bell goes out; the one it was meant for goes home.
        for (const wait of [0, .16, .32]) vfx.after(wait, () => fx.ring(x, z, .3, 3.6, '#ffe6a0', .6, .55, 1))
        fx.sprite('soul', tx, 0, tz, 1.9)
        vfx.rise(tx, tz, .5, '#fff0b8', 10)
        break
      case 'parry':
        vfx.slash(x, y, z, .95, face, 2.3, '#ffffff', '#ffcf5e', .14)
        vfx.play('spark', { position: [x + dx * .8, y, z + dz * .8], count: 5, scale: .9, colorStart: '#ffffff', colorEnd: '#ffc24a' })
        break
      case 'sheathe':
        fx.ring(x, z, 1.7, .35, '#ff8a5c', .4, .9)
        vfx.glow(x, y, z, 2, '#ff8a5c', .3)
        break
      case 'draw':
        vfx.slash(x, y, z, 1.3, face, 5.6, '#ffffff', '#ffd877', .3)
        vfx.glow(x, y, z, 2.2, '#ffe9a8', .2)
        fx.ring(x, z, .3, 1.9, '#ffe9a8', .35, .8)
        break
    }
    this.say(ev, e, ev.y + tall + .75)
  }

  private say(ev: RivalEvent, e: Enemy | undefined, y: number) {
    if (this.time - (this.said.get(ev.show) ?? -9) < SAY_EVERY) return
    const text = this.words?.(ev, e)
    if (!text) return
    this.said.set(ev.show, this.time)
    this.fx.text(text, ev.x, y, ev.z, ev.show === 'unearth' || ev.show === 'crack' || ev.show === 'sheathe' ? 'ht-trick ht-chance' : 'ht-trick', 1.15)
  }

  /** The circles and lights go with the scene; the batches take their shapes along. */
  dispose() { for (const b of [this.mounds, this.discs, this.blades, this.beads]) { b.dispose(); (b.mesh.material as THREE.Material).dispose() } }
}
