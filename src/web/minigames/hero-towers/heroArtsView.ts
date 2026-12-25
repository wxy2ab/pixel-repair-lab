// How the skills only one hero has look in battle; what they do is in heroArts.ts. A skill has its moments, shown by cast() and
// beat(), and whatever goes on for a while is drawn from the live state in update(), so a battle that is resumed shows it too.
import * as THREE from 'three'
import { Batch, type Pose } from './batches'
import { samplePath, type Engine } from './engine'
import type { Effects } from './fx'
import type { GateParts } from './gates'
import type { ArtEvent } from './heroArts'
import type { HeroSkillId } from './hero'
import { laid } from './laid'

export interface ArtParts extends GateParts {
  /** For wings, which are seen from both sides. */
  double: THREE.Material
  /** Where an enemy was last drawn, how tall and how wide it is. */
  body(id: number): { x: number; y: number; z: number; tall: number; wide: number } | null
}
/** Draws one animal of a herd among the soldiers. */
export type DrawBeast = (model: string, x: number, y: number, z: number, heading: number, scale: number, pose: Pose) => void

const GOLD = '#ffd45e', PALE = '#fff3c9', VIOLET = '#b58bff', FROST = '#bfeaff', FLAME = '#ff8a3a', WIND = '#7fe8a4', GRAVE = '#a77bff'
const TAU = Math.PI * 2
/** Seconds a lance falls (as in the rules), and how long it stays in the ground after that. */
const FALL = .55, STUCK = 1.7
/** The herd, front to back: how far behind the first one each runs, on which side of the road, what it is and how large. */
const HERD: [behind: number, side: number, model: string, size: number][] = [
  [0, 0, 'boar', 1.65], [.55, -.72, 'wolf', 1.7], [.7, .7, 'boar', 1.4], [1.3, -.15, 'deer', 1.75], [1.75, .82, 'wolf', 1.6], [1.9, -.86, 'boar', 1.45],
  [2.5, .35, 'boar', 1.55], [2.75, -.5, 'deer', 1.6], [3.3, .78, 'wolf', 1.6], [3.55, -.82, 'wolf', 1.5], [4, .05, 'boar', 1.5],
]

const glowing = (color: THREE.ColorRepresentation, opacity: number, more: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...more })

const DOME_VERTEX = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
  gl_Position = projectionMatrix * mv;
}`
/** Light gathers at the rim and at the foot; the middle stays clear, so that one sees who stands inside. */
const DOME_FRAGMENT = /* glsl */`
uniform vec3 color; uniform float glow; uniform float time;
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
  float band = smoothstep(0.93, 1.0, sin(vP.y * 17.0 - time * 3.2));
  float ribs = smoothstep(0.965, 1.0, abs(cos(atan(vP.z, vP.x) * 6.0)));
  float foot = smoothstep(0.3, 0.0, vP.y);
  gl_FragColor = vec4(color, (rim * 0.8 + band * 0.12 + ribs * 0.16 * (1.0 - vP.y) + foot * 0.42) * glow);
  #include <colorspace_fragment>
}`
const PORTAL_VERTEX = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
/** Three arms of stars turning into a dark middle. */
const PORTAL_FRAGMENT = /* glsl */`
uniform float time; uniform float open;
varying vec2 vUv;
void main() {
  float r = length(vUv), a = atan(vUv.y, vUv.x);
  float arm = smoothstep(-0.1, 1.0, sin(a * 3.0 + r * 8.0 - time * 4.2));
  float speck = smoothstep(0.92, 1.0, sin(a * 23.0 + time * 1.3) * sin(r * 41.0 - time * 6.0));
  vec3 c = mix(vec3(0.09, 0.03, 0.34), vec3(0.5, 0.42, 1.0), arm * (0.35 + 0.65 * r));
  c += vec3(0.7, 0.9, 1.0) * (speck + pow(r, 9.0) * 0.8);
  gl_FragColor = vec4(c, smoothstep(1.0, 0.94, r) * open);
  #include <colorspace_fragment>
}`

interface Circle { group: THREE.Group; disc: THREE.MeshBasicMaterial; rim: THREE.MeshBasicMaterial; rune: THREE.MeshBasicMaterial | null; sign: THREE.Object3D; seen: number }
interface GateView { group: THREE.Group; portal: THREE.Mesh; pool: THREE.Mesh; seen: number }
interface Bird { root: THREE.Group; right: THREE.Object3D; left: THREE.Object3D }
interface Band { id: number; drake: boolean; path: number; at: number; from: number; end: number; speed: number; t: number; loose: boolean; puff: number; view: Bird | null }
interface Lance { x: number; y: number; z: number; by: number; t: number; hit: boolean; lean: number; turn: number; view: THREE.Group }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3()
const _c = new THREE.Color(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _z = new THREE.Vector3(0, 0, 1), _road = { x: 0, z: 0, dx: 0, dz: 1 }
const clamp = (v: number) => Math.max(0, Math.min(1, v))
/** Up quickly at the start and away at the end. */
const swell = (t: number, dur: number, up = .3, down = .5) => Math.min(1, t / up, Math.max(0, dur - t) / down)

export class HeroArtsView {
  /** Names something in the player's language: a foe that changes sides, a blow that is given back. */
  words: ((ev: ArtEvent) => string) | null = null
  private readonly dome: THREE.Mesh
  private readonly domeLook: { color: { value: THREE.Color }; glow: { value: number }; time: { value: number } }
  private readonly portalLook = { time: { value: 0 }, open: { value: .95 } }
  private readonly portalPaint: THREE.ShaderMaterial
  private readonly poolPaint: THREE.ShaderMaterial
  private shields: THREE.Group[] = []
  private readonly circles = new Map<string, Circle>()
  private spare: Circle[] = []
  private readonly gates = new Map<number, GateView>()
  private falcon: { bird: Bird; flap: number; pitch: number; gone: number; x: number; y: number; z: number } | null = null
  private horse: { root: THREE.Group; t: number; x: number; z: number; heading: number } | null = null
  private readonly bands = new Map<number, Band>()
  private drakes: Bird[] = []
  private lances: Lance[] = []
  private spears: THREE.Group[] = []
  private readonly threads: Batch
  private readonly blocks: Batch
  private readonly hulls: Batch
  private readonly lamps: Batch
  private readonly beads: Batch
  private readonly halos: Batch
  private readonly mineSeen = new Set<number>()
  private readonly risen = new Map<number, number>()
  private time = 0
  private frame = 0
  private windT = 0
  private pulse = 0
  private bolts = 0
  private marked = 0

  constructor(private readonly engine: Engine, private readonly parts: ArtParts, private readonly world: THREE.Object3D, private readonly fx: Effects) {
    this.domeLook = { color: { value: new THREE.Color(GOLD) }, glow: { value: 0 }, time: { value: 0 } }
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 12, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.domeLook, vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }))
    this.dome.visible = false
    this.dome.renderOrder = 6
    world.add(this.dome)
    const portal = (flat: boolean) => new THREE.ShaderMaterial({ uniforms: this.portalLook, vertexShader: PORTAL_VERTEX, fragmentShader: PORTAL_FRAGMENT, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, ...(flat && { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -90 }) })
    this.portalPaint = portal(false)
    this.poolPaint = portal(true)
    this.threads = new Batch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), world, 24)
    // A block of ice with a cut top, half as wide again at the foot.
    this.blocks = new Batch(new THREE.CylinderGeometry(.42, .6, 1, 6).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0xd6f2ff, emissive: 0x3f86b0, flatShading: true, transparent: true, opacity: .55 }), world, 16)
    this.hulls = new Batch(new THREE.CylinderGeometry(.2, .36, .13, 10).translate(0, .075, 0), new THREE.MeshLambertMaterial({ color: 0x5b5247, flatShading: true }), world, 16)
    this.lamps = new Batch(new THREE.SphereGeometry(.095, 8, 5).translate(0, .15, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), world, 16)
    this.beads = new Batch(new THREE.OctahedronGeometry(.1), glowing(0xffffff, 1), world, 24)
    this.halos = new Batch(new THREE.TorusGeometry(.27, .035, 5, 20).rotateX(Math.PI / 2), glowing(0xffffff, .95), world, 24)
  }

  // ------------------------------------------------------------ moments
  /** The skill is cast; (x, z) is where it lands. */
  cast(id: HeroSkillId, x: number, z: number) {
    const { fx } = this, { vfx } = fx, u = this.engine.hero.unit
    switch (id) {
      case 'starCharge': {
        const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1, sx = u.x, sz = u.z
        for (const side of [-1, 1]) vfx.streak(PALE, '#ffb02e', .4, .46, (k, out) => { out.set(sx + dx * k - dz / d * side * .6, .5 + .3 * Math.sin(k * Math.PI), sz + dz * k + dx / d * side * .6) }, true)
        vfx.skirt(sx, sz, 1.7, 12)
        fx.ring(sx, sz, .4, 2, GOLD, .4)
        this.mount()
        break
      }
      case 'oathwall':
        fx.ring(x, z, .5, 3, '#ffe08a', .5, .95)
        fx.ring(x, z, .3, 2, '#ffffff', .4, .7)
        vfx.glow(x, 1.2, z, 5, GOLD, .28)
        vfx.rise(x, z, 3, GOLD, 22)
        this.shake(.14)
        break
      case 'flashfire':
        vfx.blaze(x, z, .8, 9)
        vfx.coil(x, z, 1, 2.2, '#ffe28a', '#ff5a1e', .35, 1.3)
        fx.ring(x, z, .3, 1.8, FLAME, .35)
        break
      case 'emberburst':
        fx.ring(x, z, .5, 9, '#ff9d3a', .55, .95)
        fx.ring(x, z, .5, 18, '#ff5a1e', .85, .7)
        vfx.coil(x, z, 1.4, 3, '#ffe28a', '#ff4a14', .5, 1.6)
        vfx.glow(x, 1.2, z, 4, '#ffb04a', .25)
        break
      case 'galeVolley':
        vfx.coil(x, z, 1.5, 2.8, '#f0fff4', WIND, .6, 1.8)
        vfx.skirt(x, z, 1.8, 14, ['#eafbe9', '#c9e8c2'], '#9cc79a')
        fx.ring(x, z, .3, 2.6, WIND, .5)
        break
      case 'falcon':
        vfx.coil(x, z, .9, 4, '#ffffff', GOLD, .55, 1.2)
        fx.burst(x, 2.2, z, '#fff6dc', 8, 2, { size: .2, additive: false, gravity: 1.2, life: .9 })
        break
      case 'icelock':
        fx.rune(x, z, 2.4, FROST, .6, { spin: 3.2 })
        fx.ring(x, z, 2.5, .3, '#e6f8ff', .4, .95)
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU
          vfx.streak('#ffffff', '#7fd0ff', .16, .38, (k, out) => { out.set(x + Math.cos(a + k * 1.4) * 2.3 * (1 - k), .3 + 1.6 * Math.sin(k * Math.PI), z + Math.sin(a + k * 1.4) * 2.3 * (1 - k)) })
        }
        break
      case 'starGate':
        fx.rune(x, z, 2, VIOLET, 1, { spin: 2.2 })
        vfx.coil(x, z, 1.4, 3.2, '#d9ecff', '#8a4dff', .7, 1.8)
        vfx.spell(x, 1.4, z, VIOLET, 1.8)
        break
      case 'conversion':
        fx.sprite('holy', x, 0, z, 4)
        fx.rune(x, z, 2.3, '#ffe9a6', 1, { spin: 1.2 })
        vfx.rise(x, z, 2.3, GOLD, 20)
        break
      case 'dawnHymn':
        fx.sprite('holy', x, 0, z, 5)
        for (let i = 0; i < 3; i++) vfx.after(i * .16, () => fx.ring(x, z, .4, 3.2, i % 2 ? '#ffffff' : '#ffe58a', .7, .8))
        vfx.rise(x, z, 3.2, '#ffe58a', 26)
        break
      case 'stampede':
        vfx.quake(x, z, 1.7, 1.2)
        fx.ring(x, z, .4, 2.6, '#d9b38c', .5)
        this.shake(.18)
        break
      case 'bearForm':
        vfx.coil(x, z, 1.7, 3, '#ffe9b0', '#a8743f', .6, 1.7)
        fx.sprite('poof', x, .3, z, 3.2)
        fx.ring(x, z, .4, 2.8, '#e0a860', .5)
        vfx.quake(x, z, 1.8)
        this.shake(.2)
        break
      case 'drakePatrol':
        fx.rune(x, z, 1.8, FLAME, .9, { spin: 2 })
        fx.ring(x, z, 2.4, .4, '#ffb04a', .4)
        break
      case 'skyLances':
        fx.rune(x, z, 1.9, '#7fd8ff', .9, { spin: 2 })
        vfx.coil(x, z, 1.1, 4.4, '#ffffff', '#4fb4ff', .5, 1.4)
        break
      case 'fateThreads':
        fx.rune(x, z, 2.8, '#c48bff', .8, { spin: -2.4 })
        fx.ring(x, z, 2.8, .4, '#e6ccff', .45, .9)
        vfx.spell(x, 1.8, z, '#c48bff', 1.4)
        break
      case 'deadMarch':
        fx.sprite('darkblast', x, 0, z, 6)
        fx.ring(x, z, .4, 4, GRAVE, .8, .9)
        vfx.rise(x, z, 4, GRAVE, 26)
        this.shake(.12)
        break
      default: break
    }
  }

  /** Something one of the skills does after it was cast. */
  beat(ev: ArtEvent) {
    const { fx } = this, { vfx } = fx, { x, z } = ev, y = ev.y ?? 0, r = ev.r ?? 1
    switch (ev.id) {
      case 'starCharge':
        if (ev.on === 'hit') {
          fx.sprite('slash', x, .6, z, 1.7, { rot: Math.random() * TAU, speed: 1.4 })
          vfx.strike(x, .8, z, this.engine.hero.unit.x, this.engine.hero.unit.z, 7, '#ffe08a', 1.2)
          vfx.skirt(x, z, .9, 4)
        } else {
          fx.ring(x, z, .4, 2.6, GOLD, .45)
          vfx.quake(x, z, 1.7)
          vfx.spell(x, .8, z, GOLD, 1.3)
          this.shake(.2)
        }
        break
      case 'oathwall': {
        // All it took goes out again: the more there was, the wider the light.
        const more = Math.min(1, (ev.n ?? 0) / 900)
        fx.ring(x, z, .6, r + .8, '#ffffff', .45, 1)
        fx.ring(x, z, .4, r, GOLD, .65, .95)
        vfx.glow(x, 1, z, 6 + more * 3, '#ffe08a', .3)
        vfx.quake(x, z, r, 1.3 + more)
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * TAU
          vfx.play('ray', { position: [x + Math.cos(a) * 1.2, .7, z + Math.sin(a) * 1.2], direction: [Math.cos(a), .25, Math.sin(a)], spread: .2, count: 3, scale: 1.3 + more * .6, colorStart: ['#ffffff', GOLD], colorEnd: '#ff9d1e' })
        }
        this.say(ev, x, 2.8, z)
        this.shake(.28 + more * .15)
        break
      }
      case 'flashfire': {
        const tx = ev.tx ?? x, tz = ev.tz ?? z, h = ev.on === 'step' ? y + .8 : .8
        vfx.streak('#fff0b8', '#ff4a14', .5, .13, (k, out) => { out.set(x + (tx - x) * k, .8 + (h - .8) * k + .35 * Math.sin(k * Math.PI), z + (tz - z) * k) }, true)
        if (ev.on === 'step') {
          const turn = Math.random() * TAU
          vfx.slash(tx, h, tz, 1.25, turn, 3.4, '#ffffff', '#ff7a1e', .16)
          vfx.slash(tx, h + .2, tz, 1, turn + 2.4, 2.6, '#ffe28a', '#ff3a10', .2)
          vfx.play('fire', { position: [tx, h, tz], count: 4, scale: .8 })
          vfx.strike(tx, h, tz, x, z, 6, '#ffb04a')
        } else vfx.blaze(tx, tz, .7, 8)
        break
      }
      case 'emberburst':
        vfx.blast(x, y, z, r, { ground: y < 1, tint: '#ff7a1e' })
        fx.ring(x, z, .3, r + .3, '#ffd24a', .35, .85, y > 1 ? y : .08)
        this.shake(.05)
        break
      case 'icelock':
        if (ev.on === 'hit') { vfx.frost(x, 0, z, r); fx.ring(x, z, .3, r, '#ffffff', .4, .9); this.shake(.08) }
        else {
          vfx.shatter(x, y + .8, z, 2)
          vfx.glow(x, y + .8, z, 2.6, '#9fe2ff', .16)
          fx.ring(x, z, .3, r + .3, '#d7f4ff', .35, .95, y > 1 ? y : .08)
          this.shake(.06)
        }
        break
      case 'starGate': {
        const tx = ev.tx ?? x, tz = ev.tz ?? z
        if (ev.on === 'send') {
          fx.sprite('arcane', x, .5, z, 1.7)
          vfx.streak('#e6f4ff', '#8a4dff', .34, .32, (k, out) => { out.set(x + (tx - x) * k, .9 + Math.sin(k * Math.PI) * 3.4, z + (tz - z) * k) }, true)
          vfx.after(.3, () => { fx.sprite('arcane', tx, .4, tz, 1.7); fx.ring(tx, tz, .2, 1.3, VIOLET, .35) })
        } else { vfx.spell(x, 1.4, z, VIOLET, 1.5); vfx.spell(tx, .5, tz, VIOLET, .9) }
        break
      }
      case 'minefield':
        vfx.blast(x, 0, z, r)
        fx.ring(x, z, .3, r + .3, '#ffb04a', .4, .9)
        this.shake(.1)
        break
      case 'conversion':
        fx.sprite('holy', x, 0, z, 2.4)
        vfx.coil(x, z, .8, 2.6, '#ffffff', GOLD, .6, 1.6)
        fx.ring(x, z, .2, 1.3, '#ffe9a6', .5)
        this.say(ev, x, 2.3, z)
        break
      case 'dawnHymn':
        fx.sprite('holy', x, 0, z, 2.6)
        vfx.coil(x, z, .8, 2.4, '#ffffff', '#ffe58a', .5, 1.4)
        this.say(ev, x, 2.3, z)
        break
      case 'stampede':
        if (ev.on === 'hit') { vfx.strike(x, .6, z, x - .1, z, 5, '#ffe2b0'); vfx.skirt(x, z, .9, 4); this.shake(.03) }
        break
      case 'drakePatrol':
        if (ev.on === 'hit') { vfx.play('fire', { position: [x, y + .7, z], count: 5, scale: .85 }); vfx.glow(x, y + .8, z, 1.8, '#ff9d3a') }
        break
      case 'bearForm':
        if (ev.on === 'hit') {
          vfx.quake(x, z, r, 1.3)
          fx.ring(x, z, .4, r + .2, '#ffd9a0', .45, .95)
          this.shake(.2)
        } else { fx.sprite('poof', x, .3, z, 2.8); vfx.coil(x, z, 1.2, 2.2, '#ffe9b0', '#a8743f', .45, 1.3) }
        break
      case 'skyLances':
        if (ev.on === 'fall') this.throwLance(ev)
        else {
          vfx.strike(x, y + .8, z, x, z - 1, 10, '#bfeaff', 1.4)
          vfx.spell(x, y + .8, z, '#6fc8ff', 1.5)
          fx.ring(x, z, .3, 1.7, '#9fe2ff', .4, .95)
          if (y < 1) vfx.quake(x, z, 1.2, .9)
          this.shake(.12)
        }
        break
      case 'fateThreads': {
        this.pulse = 1
        // The pain runs along the threads. A machine gun would fill the screen with it, so only so many at a time.
        if (this.bolts <= 0) break
        this.bolts--
        const a = this.parts.body(ev.by ?? -1), high = .9
        fx.bolt([{ x, y: high, z }, { x: ev.tx ?? x, y: (a?.y ?? 0) + high, z: ev.tz ?? z }], '#e0a8ff', .12, .16)
        vfx.play('mote', { position: [ev.tx ?? x, (a?.y ?? 0) + high, ev.tz ?? z], count: 3, size: [.12, .24], colorStart: ['#ffffff', '#d8a8ff'], colorEnd: '#9b5cff' })
        break
      }
      case 'deadMarch':
        if (ev.by !== undefined) this.risen.set(ev.by, 0)
        fx.sprite('soul', x, 0, z, 2)
        vfx.coil(x, z, .7, 2, '#e6d4ff', GRAVE, .55, 1.4)
        vfx.skirt(x, z, .8, 6)
        break
      case 'falcon':
        if (ev.on === 'hit') {
          vfx.strike(x, y + .7, z, x, z + 1, 9, '#ffe08a', 1.2)
          fx.burst(x, y + .8, z, '#fff6dc', 7, 2.4, { size: .22, additive: false, gravity: 1.6, life: 1 })
          fx.sprite('slash', x, y + .4, z, 1.5, { rot: Math.random() * TAU, speed: 1.4 })
        } else if (ev.on === 'fall') this.say(ev, x, y + 1.2, z)
        else if (ev.on === 'step') { vfx.skirt(x, z, 1, 8); vfx.play('rock', { position: [x, .2, z], count: 4, scale: .7 }); this.shake(.05) }
        else if (this.falcon) this.falcon.gone = .001
        break
      default: break
    }
  }

  private jolt = 0
  private shake(v: number) { this.jolt = Math.max(this.jolt, v) }
  /** How hard the ground shook since the last look. */
  get shaken() { const v = this.jolt; this.jolt = 0; return v }
  private say(ev: ArtEvent, x: number, y: number, z: number) {
    const words = this.words?.(ev)
    if (words) this.fx.text(words, x, y, z, 'ht-art-word', 1.1)
  }

  // ------------------------------------------------------------ standing things
  update(dt: number, step: number) {
    const arts = this.engine.heroArts
    if (!arts) return
    const { fx } = this, { vfx } = fx, u = this.engine.hero.unit, t = this.time += dt
    this.frame++
    this.bolts = Math.min(5, this.bolts + dt * 22)
    this.pulse = Math.max(0, this.pulse - dt * 4)
    this.domeLook.time.value = this.portalLook.time.value = t
    for (const b of [this.threads, this.blocks, this.hulls, this.lamps, this.beads]) b.begin()

    this.drawWall(dt)
    for (const g of arts.gates) this.drawGate(g, dt)
    for (const [id, v] of this.gates) if (v.seen !== this.frame) { this.world.remove(v.group, v.pool); this.gates.delete(id) }
    for (const h of arts.hymns) {
      const k = swell(h.t, h.dur)
      this.circle('hymn' + h.id, h.x, h.z, h.r, '#ffdf7a', k, .35)
      vfx.field('hymn' + h.id, h.x, h.z, h.r * .95, '#ffe58a', 16 * k, step)
      // The hymn goes out in waves, one for each breath.
      if (step > 0 && Math.floor(h.t / 1.4) !== Math.floor((h.t - step) / 1.4)) fx.ring(h.x, h.z, .4, h.r, '#fff0b8', 1, .55)
    }
    for (const g of arts.graves) {
      const k = swell(g.t, g.dur)
      this.circle('grave' + g.id, g.x, g.z, g.r, '#8f5cff', k, -.25)
      vfx.field('grave' + g.id, g.x, g.z, g.r * .95, GRAVE, 18 * k, step)
      this.count(g.x, .5, g.z, g.r * .62, g.left, '#c9a4ff', true)
    }
    for (const c of this.circles.values()) if (c.seen !== this.frame && c.group.visible) c.group.visible = false
    if (this.frame % 90 === 0) for (const [key, c] of this.circles) if (!c.group.visible) { this.circles.delete(key); this.spare.push(c) }

    this.drawMines()
    for (const [id, ice] of arts.ice) {
      const b = this.parts.body(id)
      if (!b) continue
      const thaw = Math.min(1, ice.t / .3), wide = Math.max(.75, b.wide) * 1.25
      _m.compose(_p.set(b.x, Math.max(0, b.y - .1), b.z), _q.setFromEuler(_e.set(0, id * 1.7, 0)), _s.set(wide, (b.tall + .25) * thaw, wide))
      this.blocks.push(_m, _c.set('#ffffff'))
    }
    if (arts.threads) this.drawThreads(arts.threads.ids, arts.threads.t)
    this.drawFalcon(dt, step)
    this.drawBands(step)
    this.drawLances(step)
    this.drawHorse(dt)
    if (arts.gale && !u.dead && step > 0) {
      if ((this.windT -= step) <= 0) {
        this.windT = .26
        const ux = u.x, uz = u.z
        vfx.coil(ux, uz, 1.15, 1.9, '#f4fff7', WIND, .42, 1.1, .1)
      }
      if (u.moving && Math.random() < step * 26) fx.particle({ x: u.x + (Math.random() - .5) * .8, y: .3 + Math.random() * 1.3, z: u.z + (Math.random() - .5) * .8, vx: -Math.sin(u.heading) * 3, vz: -Math.cos(u.heading) * 3, life: .35, size: .2, endSize: .03, color: '#c9ffd9', gravity: 0 })
    }
    for (const b of [this.threads, this.blocks, this.hulls, this.lamps, this.beads]) b.end()
    for (const [id, age] of this.risen) { if (age > .7) this.risen.delete(id); else this.risen.set(id, age + step) }
  }

  /** A ring of light that lies on the ground for as long as something goes on there. */
  private circle(key: string, x: number, z: number, r: number, color: string, k: number, spin: number) {
    let c = this.circles.get(key)
    if (!c) {
      c = this.spare.pop()
      if (!c) {
        // Paint rather than light: light alone would turn white on sand and snow.
        const disc = laid(color, 0, { toneMapped: false }), rim = laid(color, 0, { toneMapped: false })
        const rune = this.fx.runeMap && laid(color, 0, { map: this.fx.runeMap, toneMapped: false })
        const group = new THREE.Group(), sign = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), rune ?? disc)
        group.add(new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), disc), new THREE.Mesh(new THREE.RingGeometry(.955, 1, 64).rotateX(-Math.PI / 2), rim), sign)
        for (const o of group.children) o.renderOrder = 2
        this.world.add(group)
        c = { group, disc, rim, rune, sign, seen: 0 }
      }
      this.circles.set(key, c)
    }
    c.seen = this.frame
    c.group.visible = true
    c.group.position.set(x, .07, z)
    c.group.scale.set(r * (.6 + .4 * k), 1, r * (.6 + .4 * k))
    c.sign.rotation.y = this.time * spin
    c.disc.color.set(color).multiplyScalar(.55)
    c.rim.color.set(color)
    c.rune?.color.set(color)
    c.disc.opacity = (.26 + .04 * Math.sin(this.time * 3)) * k
    c.rim.opacity = .95 * k
    if (c.rune) c.rune.opacity = .72 * k
  }
  /** Beads that stand for how many more it can take, in a ring or in an arch overhead. */
  private count(x: number, y: number, z: number, r: number, n: number, color: string, flat: boolean, turn = 0) {
    for (let i = 0; i < n; i++) {
      const a = flat ? i / n * TAU + this.time * .4 : Math.PI * (i + .5) / n
      const across = Math.cos(a) * r, up = flat ? .06 * Math.sin(this.time * 3 + i) : Math.sin(a) * r
      _m.compose(flat ? _p.set(x + across, y + up, z + Math.sin(a) * r) : _p.set(x + across * Math.cos(turn), y + up, z - across * Math.sin(turn)), _q.setFromEuler(_e.set(0, this.time * 2 + i, 0)), _s.setScalar(1))
      this.beads.push(_m, _c.set(color))
    }
  }

  private wallK = 0
  private wall: { x: number; z: number; r: number } | null = null
  private drawWall(dt: number) {
    const w = this.engine.heroArts!.bulwark
    if (w && (!this.wall || this.wall.x !== w.x || this.wall.z !== w.z)) {
      this.wall = { x: w.x, z: w.z, r: w.r }
      // A shield comes down wherever a road crosses the rim, its face to the enemy; without a road, one stands before the hero.
      const at = w.wall.block.map((d, i) => d == null ? null : samplePath(this.engine.paths[i], d, { x: 0, z: 0, dx: 0, dz: 1 })).filter(p => p !== null)
      const spots = at.filter((p, i) => at.findIndex(o => Math.hypot(o.x - p.x, o.z - p.z) < .8) === i)
      if (!spots.length) spots.push({ x: w.x, z: w.z + w.r, dx: 0, dz: -1 })
      for (const s of this.shields) s.visible = false
      spots.forEach((p, i) => {
        const s = this.shields[i] ??= this.make('oathshield', '#e8c25a')
        s.position.set(p.x, 0, p.z)
        s.rotation.y = Math.atan2(-p.dx, -p.dz)
        s.visible = true
      })
    }
    const target = w ? Math.min(1, w.t / .22, 1) : 0
    this.wallK = w ? target : Math.max(0, this.wallK - dt * 5)
    const k = this.wallK
    this.dome.visible = k > 0
    if (!this.wall) return
    if (k <= 0) { this.wall = null; for (const s of this.shields) s.visible = false; return }
    const stored = w ? w.stored + Math.max(0, w.wall.maxHp - w.wall.hp) : 0, full = clamp(stored / 900)
    const last = w && w.dur - w.t < 1.2 ? .55 + .45 * Math.abs(Math.sin(this.time * 12)) : 1
    this.dome.position.set(this.wall.x, .02, this.wall.z)
    this.dome.scale.set(this.wall.r * (w ? .7 + .3 * k : 1.5 - .5 * k), this.wall.r * .82 * (w ? k : 1), this.wall.r * (w ? .7 + .3 * k : 1.5 - .5 * k))
    // The more it has taken, the hotter it glows.
    this.domeLook.color.value.set(GOLD).lerp(_c.set('#ff7a3a'), full * .75)
    this.domeLook.glow.value = (w ? .8 + full * .55 : 1.2 * k) * last
    const drop = w ? Math.max(0, 1 - w.t / .2) : 0
    for (const s of this.shields) if (s.visible) { s.position.y = drop * drop * 7 - (w ? 0 : (1 - k) * .5); s.scale.setScalar(1.3 * (w ? 1 : k)) }
    if (w && w.t > .2 && w.t - dt <= .2) for (const s of this.shields) if (s.visible) { this.fx.vfx.quake(s.position.x, s.position.z, 1.1); this.shake(.16) }
    this.circle('wall', this.wall.x, this.wall.z, this.wall.r, full > .5 ? '#ffae4a' : GOLD, k * .8, .2)
  }

  private drawGate(g: NonNullable<Engine['heroArts']>['gates'][number], dt: number) {
    let v = this.gates.get(g.id)
    if (!v) {
      const group = this.make('stargate', '#8a6bd6'), portal = new THREE.Mesh(this.disc, this.portalPaint), pool = new THREE.Mesh(this.puddle, this.poolPaint)
      group.position.set(g.x, 0, g.z)
      // It opens towards those who come up the road.
      group.rotation.y = g.rot + Math.PI
      portal.position.set(0, 1.2, 0)
      portal.renderOrder = 5
      pool.renderOrder = 3
      group.add(portal)
      this.world.add(pool)
      this.gates.set(g.id, v = { group, portal, pool, seen: 0 })
    }
    v.seen = this.frame
    const k = swell(g.t, g.dur, .3, .3), size = 1.35 * (.25 + .75 * k)
    v.group.scale.set(size, size * (.4 + .6 * k), size)
    v.portal.scale.setScalar(.86 + Math.sin(this.time * 5) * .02)
    v.pool.position.set(g.out.x, .08, g.out.z)
    v.pool.scale.set(1.15 * k, 1, 1.15 * k)
    this.circle('exit' + g.id, g.out.x, g.out.z, 1.5, VIOLET, k * .8, -1.4)
    this.count(g.x, 1.75 * k, g.z, 1.72, g.left, '#ffe08a', false, g.rot)
    if (!this.fx.reduced && Math.random() < dt * 14) this.fx.particle({ x: g.out.x + (Math.random() - .5) * 1.6, y: .1, z: g.out.z + (Math.random() - .5) * 1.6, vy: 1.6 + Math.random(), life: .8, size: .24, endSize: .03, color: '#b9a0ff', gravity: 0 })
  }
  private readonly disc = new THREE.CircleGeometry(1, 40)
  private readonly puddle = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)

  private drawMines() {
    const { mines } = this.engine.heroArts!
    if (!mines.length) { if (this.mineSeen.size) this.mineSeen.clear(); return }
    for (const m of mines) {
      if (!this.mineSeen.has(m.id)) {
        this.mineSeen.add(m.id)
        this.fx.vfx.after(Math.max(0, m.arm - .3), () => this.fx.vfx.skirt(m.x, m.z, .55, 3))
      }
      const laying = clamp(1 - (m.arm - .15) / .2), last = m.life < 3 ? .5 + .5 * Math.sin(this.time * 14) : 1
      _m.compose(_p.set(m.x, (1 - laying) * .8, m.z), _q.setFromEuler(_e.set(0, m.id, 0)), _s.setScalar(.95 * Math.max(.01, laying)))
      this.hulls.push(_m, _c.set('#ffffff'))
      // The light blinks slowly while it waits.
      const on = m.arm > 0 || (this.time * 1.1 + m.id * .37) % 1 < .3
      this.lamps.push(_m, _c.set(on ? '#ff5a3a' : '#7a2418').multiplyScalar(last))
    }
  }

  /** One knot over their heads and a thread down to each of them. */
  private drawThreads(ids: number[], left: number) {
    const ends = ids.map(id => this.parts.body(id)).filter(b => b !== null)
    if (ends.length < 2) return
    let x = 0, y = 0, z = 0
    for (const b of ends) { x += b.x / ends.length; z += b.z / ends.length; y = Math.max(y, b.y + b.tall) }
    y += .9 + Math.sin(this.time * 2.4) * .12
    const width = .045 + this.pulse * .05, blink = left < 1 ? .4 + .6 * Math.abs(Math.sin(this.time * 12)) : 1
    const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number) => {
      _d.set(bx - ax, by - ay, bz - az)
      const l = _d.length()
      if (l < .05) return
      _m.compose(_p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q.setFromUnitVectors(_z, _d.divideScalar(l)), _s.set(w, w, l))
      this.threads.push(_m, _c.set('#a44dff').lerp(_white, this.pulse * .75).multiplyScalar(blink))
    }
    for (const b of ends) {
      const chest = b.y + b.tall * .7
      line(x, y, z, b.x, chest, b.z, width)
      _m.compose(_p.set(b.x, chest, b.z), _q.setFromEuler(_e.set(0, this.time * 3, 0)), _s.setScalar(1 + this.pulse * .8))
      this.beads.push(_m, _c.set('#ecc9ff'))
    }
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(this.time, this.time * 2.2, 0)), _s.setScalar(2.4 + this.pulse * 1.6))
    this.beads.push(_m, _c.set('#d8a8ff'))
  }

  private bird(model: string, hinge: [number, number, number], size: number): Bird | null {
    if (!this.parts.has(model, 'body')) return null
    const root = new THREE.Group()
    root.rotation.order = 'YXZ'
    root.add(this.parts.joint(model, 'body'))
    const wing = (side: number) => {
      const g = this.parts.joint(model, 'wing')
      g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).type === 'MeshLambertMaterial') m.material = this.parts.double })
      g.position.set(hinge[0] * side, hinge[1], hinge[2])
      g.scale.x = side
      root.add(g)
      return g
    }
    const right = wing(1), left = wing(-1)
    root.scale.setScalar(size)
    this.world.add(root)
    return { root, right, left }
  }
  private drawFalcon(dt: number, step: number) {
    const f = this.engine.heroArts!.falcon
    if (f && !this.falcon) {
      const bird = this.bird('falcon', [.07, .04, 0], 2.7) ?? this.bird('crow', [.06, .03, 0], 4.2)
      if (bird) this.falcon = { bird, flap: 0, pitch: 0, gone: 0, x: f.x, y: f.y, z: f.z }
    }
    const v = this.falcon
    if (!v) return
    const { root, right, left } = v.bird, was = _d.set(v.x, v.y, v.z)
    if (f) { v.gone = 0; v.x = f.x; v.y = f.y; v.z = f.z }
    else {
      // Its hunt is over: it climbs away and is gone.
      v.gone += step
      v.x += Math.sin(root.rotation.y) * step * 6
      v.z += Math.cos(root.rotation.y) * step * 6
      v.y += step * 6
      if (v.gone > 1.1) { this.world.remove(root); this.fx.vfx.landed('falcon'); this.falcon = null; return }
    }
    const dive = !!f?.dive, dx = v.x - was.x, dy = v.y - was.y, dz = v.z - was.z, flat = Math.hypot(dx, dz)
    root.position.set(v.x, v.y + .3, v.z)
    if (flat > .002) {
      const turn = Math.atan2(dx, dz) - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 14)
      v.pitch += (-Math.atan2(dy, flat) - v.pitch) * Math.min(1, dt * 12)
    }
    root.rotation.x = v.pitch
    root.rotation.z = dive ? 0 : -.35
    v.flap += dt * (dive ? 0 : 13)
    // Folded back in the dive, wide and beating otherwise.
    const beat = dive ? .15 : Math.sin(v.flap) * .5, sweep = dive ? .95 : 0
    right.rotation.set(0, -sweep, beat)
    left.rotation.set(0, sweep, -beat)
    if (step > 0) this.fx.vfx.shot('falcon', 'slipstream', root.position, dive ? '#ffe9b0' : null, dt)
  }

  private drawBands(step: number) {
    const { runs } = this.engine.heroArts!, { fx } = this, { vfx } = fx
    for (const r of runs) {
      let b = this.bands.get(r.id)
      if (!b) this.bands.set(r.id, b = { id: r.id, drake: r.drake, path: r.path, at: r.at, from: r.at + r.speed * step, end: r.end, speed: r.speed, t: 0, loose: false, puff: 0, view: null })
      b.at = r.at
    }
    for (const b of this.bands.values()) {
      b.t += step
      if (!runs.some(r => r.id === b.id)) { b.loose = true; b.at -= b.speed * step }
      if (b.loose && b.at < b.end - (b.drake ? 9 : 5.5)) {
        if (b.view) { b.view.root.visible = false; this.drakes.push(b.view) }
        this.bands.delete(b.id)
        continue
      }
      if (b.drake) this.drawDrake(b, step)
      else if (step > 0) {
        // Clods and dust under the whole herd.
        b.puff += step * 34
        for (; b.puff >= 1; b.puff--) {
          const d = b.at + Math.random() * 4.2
          if (d > b.from + .4 || d < b.end - 1) continue
          const s = samplePath(this.engine.paths[b.path], Math.max(0, d), _road), side = (Math.random() - .5) * 2
          vfx.play('dust', { position: [s.x - s.dz * side, .22, s.z + s.dx * side], count: 1, scale: .95 })
          if (Math.random() < .3) vfx.play('rock', { position: [s.x - s.dz * side, .15, s.z + s.dx * side], count: 1, scale: .6 })
        }
        if (!b.loose) this.shake(.045)
      }
    }
  }
  private drawDrake(b: Band, step: number) {
    const { fx } = this, { vfx } = fx, path = this.engine.paths[b.path]
    if (!b.view) {
      b.view = this.drakes.pop() ?? this.bird('herodrake', [.17, .12, -.1], 1.45)
      if (!b.view) return
      b.view.root.visible = true
    }
    const { root, right, left } = b.view, s = samplePath(path, Math.max(0, b.at), _road)
    // It drops out of the sky at the start and pulls up at the end; before the road begins it flies straight on.
    const over = Math.max(0, -b.at), away = Math.max(0, b.end - b.at), come = Math.max(0, 1 - b.t / .32)
    const x = s.x - s.dx * over, z = s.z - s.dz * over, y = 2.5 + come * come * 6 + away * away * .09
    root.position.set(x, y, z)
    root.rotation.set(come > 0 ? .5 * come : -Math.min(.7, away * .12), Math.atan2(-s.dx, -s.dz), Math.sin(this.time * 2.2) * .12)
    const flap = Math.sin(this.time * 11) * (come > 0 ? .2 : .55)
    right.rotation.z = flap
    left.rotation.z = -flap
    if (step <= 0 || b.loose || come > .6) return
    vfx.shot('patrol-r' + b.id, 'wingtip', right.localToWorld(_p.set(1.27, 0, .045)), null, step)
    vfx.shot('patrol-l' + b.id, 'wingtip', left.localToWorld(_p.set(1.27, 0, .045)), null, step)
    // A stream of fire from the jaws to the road a little way ahead, and the road goes on burning behind it.
    b.puff += step
    while (b.puff >= .045) {
      b.puff -= .045
      const from = root.localToWorld(_p.set(0, .1, 1.05)), fx0 = from.x, fy = from.y, fz = from.z, to = { x: x - s.dx * 2.6, y: .3, z: z - s.dz * 2.6 }
      vfx.jet({ x: fx0, y: fy, z: fz }, to, 8)
      vfx.after(.12, () => { vfx.blaze(to.x, to.z, 1.1, 3); if (Math.random() < .35) vfx.play('fire', { position: [to.x, .4, to.z], count: 2, scale: .8 }) })
      vfx.after(.55, () => vfx.blaze(to.x, to.z, 1.1, 2))
    }
  }
  /** The animals of every herd that is out, one by one. */
  herd(draw: DrawBeast) {
    for (const b of this.bands.values()) {
      if (b.drake) continue
      const path = this.engine.paths[b.path]
      for (const [i, [behind, side, model, size]] of HERD.entries()) {
        const d = b.at + behind
        // Each bursts out of the dust where the herd was called, and runs on into it at the end.
        const k = Math.min(1, (b.from + .3 - d) / .9 + (d <= b.from - .6 ? 1 : 0), (d - (b.end - 1.6)) / 1.2)
        if (k <= .02 || d < 0) continue
        const s = samplePath(path, d, _road), phase = (b.from - d) * 3.1 + i * 1.7, leap = Math.abs(Math.sin(phase))
        const x = s.x - s.dz * side, z = s.z + s.dx * side
        _pose[0] = phase; _pose[1] = 1; _pose[2] = 0; _pose[3] = 0
        draw(model, x, leap * .24 * size * .6, z, Math.atan2(-s.dx, -s.dz) + Math.sin(phase * .4 + i) * .1, size * Math.max(.05, k), _pose)
      }
    }
  }

  private throwLance(ev: ArtEvent) {
    const view = this.spears.pop() ?? this.make('skylance', '#6fc8ff')
    view.visible = true
    const { vfx } = this.fx, { x, z } = ev, turn = Math.random() * TAU
    this.lances.push({ x, y: ev.y ?? 0, z, by: ev.by ?? -1, t: 0, hit: false, lean: .1 + Math.random() * .1, turn, view })
    this.fx.ring(x, z, 1.5, .3, '#9fe2ff', FALL, .95)
    vfx.streak('#ffffff', '#4fb4ff', .42, FALL, (k, out) => { out.set(x + Math.sin(turn) * (1 - k) * 1.2, (ev.y ?? 0) + 1.6 + 15 * (1 - k * k), z + Math.cos(turn) * (1 - k) * 1.2) })
  }
  private drawLances(step: number) {
    for (let i = 0; i < this.lances.length; i++) {
      const l = this.lances[i], foe = this.parts.body(l.by)
      l.t += step
      if (foe && l.t < FALL + STUCK) { l.x = foe.x; l.z = foe.z; l.y += (Math.max(0, foe.y) - l.y) * Math.min(1, step * 14) }
      else if (l.t > FALL) l.y = Math.max(0, l.y - step * 9)
      const gone = clamp((l.t - FALL - STUCK) / .35)
      if (gone >= 1) { l.view.visible = false; this.spears.push(l.view); this.lances.splice(i--, 1); continue }
      const k = Math.min(1, l.t / FALL), high = 15 * (1 - k * k)
      l.view.position.set(l.x + Math.sin(l.turn) * (1 - k) * 1.2, l.y + high - gone * 1.4, l.z + Math.cos(l.turn) * (1 - k) * 1.2)
      l.view.rotation.set(Math.cos(l.turn) * l.lean, l.turn, -Math.sin(l.turn) * l.lean)
      // It quivers for a moment where it stuck.
      const shiver = l.t > FALL ? Math.sin(l.t * 70) * .05 * Math.max(0, 1 - (l.t - FALL) / .3) : 0
      l.view.rotation.x += shiver
      l.view.scale.setScalar(1.45 * (1 - gone * .6))
    }
  }

  /** The knight's horse, only there for the ride. */
  private mount() {
    if (!this.horse) {
      if (!this.parts.has('chariot', 'horse')) return
      const root = this.parts.joint('chariot', 'horse')
      root.rotation.order = 'YXZ'
      this.world.add(root)
      this.horse = { root, t: 0, x: 0, z: 0, heading: 0 }
    }
    this.horse.t = .0001
    this.horse.root.visible = true
  }
  private drawHorse(dt: number) {
    const h = this.horse, ride = this.engine.heroArts!.ride, u = this.engine.hero.unit
    if (!h || h.t <= 0) return
    if (ride) { h.t = Math.min(1, h.t + dt * 9); h.x = u.x; h.z = u.z; h.heading = u.heading } else h.t -= dt * 4.5
    if (h.t <= 0) { h.t = 0; h.root.visible = false; this.fx.vfx.spell(h.x, .8, h.z, GOLD, 1); return }
    const beat = this.time * 17
    h.root.position.set(h.x, Math.abs(Math.sin(beat)) * .16, h.z)
    h.root.rotation.set(Math.sin(beat) * .13, h.heading, 0)
    h.root.scale.setScalar(1.75 * Math.min(1, h.t * 2.5))
    if (ride && !this.fx.reduced) this.fx.vfx.skirt(u.x, u.z, .8, 2)
  }
  /** How high the rider sits, from the ground up. */
  get saddle() { return this.horse && this.horse.t > 0 && this.engine.heroArts?.ride ? 1.02 * Math.min(1, this.horse.t * 2.5) : 0 }

  // ------------------------------------------------------------ those who changed sides
  beginAllies() { this.halos.begin(); this.marked = 0 }
  endAllies() { this.halos.end() }
  /** How far out of the ground one of the risen has come, 1 once he stands. */
  rise(id: number) { const age = this.risen.get(id); return age === undefined ? 1 : clamp(age / .6) }
  /** A ring over the head tells them from those who still march for the other side. */
  halo(x: number, y: number, z: number, tint: string) {
    this.marked++
    _m.compose(_p.set(x, y + Math.sin(this.time * 3 + this.marked) * .04, z), _q.identity(), _s.setScalar(1))
    this.halos.push(_m, _c.set(tint))
  }

  private make(model: string, color: string) {
    const g = this.parts.has(model) ? this.parts.joint(model, 'root') : this.parts.model(model, color)
    g.rotation.order = 'YXZ'
    g.traverse(o => { o.castShadow = false })
    this.world.add(g)
    return g
  }

  dispose() {
    for (const b of [this.threads, this.blocks, this.hulls, this.lamps, this.beads, this.halos]) b.dispose()
    this.portalPaint.dispose()
    this.poolPaint.dispose()
    ;(this.dome.material as THREE.Material).dispose()
  }
}
const _white = new THREE.Color(1, 1, 1)
const _pose: [number, number, number, number] = [0, 1, 0, 0]
