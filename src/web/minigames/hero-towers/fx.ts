// Visual effects for Hero Towers: baked PixelFX sprite strips, pooled particles,
// shockwave rings, rune circles, lightning ribbons and floating numbers. Fire, smoke,
// sparks, rubble and the ribbons behind shots come from the GameFactory kit in vfx.ts.
// Everything is pooled so a busy wave stays within a fixed number of draw calls.
import * as THREE from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { BattleVfx } from './vfx'
import { EnemyVfx } from './enemyVfx'
import { BossVfx } from './bossVfx'

const FRAMES = 16
const sheetUrls = import.meta.glob('./pixelfx/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

/** Playback length (seconds) and anchor of each baked strip in use; a strip not listed here is never loaded. Ground strips put
 * the floor point 13/16 down the tile; fireworks are centred on the burst. */
export const SPRITES: Record<string, { duration: number; anchor: 'ground' | 'center' }> = {
  flamepillar: { duration: 1, anchor: 'ground' },
  thunder: { duration: .5, anchor: 'ground' },
  shatter: { duration: .6, anchor: 'ground' },
  quake: { duration: .8, anchor: 'ground' },
  earthspike: { duration: .8, anchor: 'ground' },
  roots: { duration: 1, anchor: 'ground' },
  poison: { duration: 2.4, anchor: 'ground' },
  holy: { duration: 1, anchor: 'ground' },
  heal: { duration: .9, anchor: 'ground' },
  levelup: { duration: 1.1, anchor: 'ground' },
  darkblast: { duration: .9, anchor: 'ground' },
  summon: { duration: 1.1, anchor: 'ground' },
  poof: { duration: .45, anchor: 'ground' },
  soul: { duration: 1.1, anchor: 'ground' },
  coins: { duration: .8, anchor: 'ground' },
  firework: { duration: 1.1, anchor: 'center' },
  slash: { duration: .3, anchor: 'ground' },
  arcane: { duration: .6, anchor: 'ground' },
}
const GROUND_ANCHOR = .3125

const spriteVertex = /* glsl */`
attribute vec3 offset;
attribute vec4 params;
uniform float frames;
uniform float anchor;
varying vec2 vUv;
varying float vOpacity;
void main() {
  float c = cos(params.w), s = sin(params.w);
  vec2 corner = vec2(c * position.x - s * position.y, s * position.x + c * position.y) + vec2(0.0, anchor);
  vec4 mv = viewMatrix * vec4(offset, 1.0);
  // Slide toward the camera so the near half of floor rings stays above the ground.
  mv.xyz -= normalize(mv.xyz) * params.y * 0.22 * step(0.01, anchor);
  mv.xy += corner * params.y;
  gl_Position = projectionMatrix * mv;
  vUv = vec2((uv.x + floor(params.x)) / frames, uv.y);
  vOpacity = params.z;
}`
const spriteFragment = /* glsl */`
uniform sampler2D map;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vec4 color = texture2D(map, vUv);
  if (color.a < 0.04) discard;
  gl_FragColor = vec4(color.rgb, color.a * vOpacity);
  #include <colorspace_fragment>
}`

interface SpriteItem { x: number; y: number; z: number; t: number; dur: number; size: number; rot: number; delay: number }
class SpriteSheet {
  readonly mesh: THREE.Mesh
  private geometry: THREE.InstancedBufferGeometry
  private offsets: THREE.InstancedBufferAttribute
  private params: THREE.InstancedBufferAttribute
  private items: SpriteItem[] = []
  constructor(texture: THREE.Texture, readonly info: { duration: number; anchor: 'ground' | 'center' }, private capacity = 48) {
    const plane = new THREE.PlaneGeometry(1, 1)
    this.geometry = new THREE.InstancedBufferGeometry()
    this.geometry.index = plane.index
    this.geometry.setAttribute('position', plane.attributes.position)
    this.geometry.setAttribute('uv', plane.attributes.uv)
    this.offsets = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    this.params = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
    this.offsets.setUsage(THREE.DynamicDrawUsage)
    this.params.setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('offset', this.offsets)
    this.geometry.setAttribute('params', this.params)
    this.geometry.instanceCount = 0
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture }, frames: { value: FRAMES }, anchor: { value: info.anchor === 'ground' ? GROUND_ANCHOR : 0 } },
      vertexShader: spriteVertex, fragmentShader: spriteFragment, transparent: true, depthWrite: false,
    })
    this.mesh = new THREE.Mesh(this.geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.mesh.visible = false
  }
  add(x: number, y: number, z: number, size: number, opts: { rot?: number; speed?: number; delay?: number } = {}) {
    if (this.items.length >= this.capacity) this.items.shift()
    this.items.push({ x, y, z, t: 0, dur: this.info.duration / (opts.speed ?? 1), size, rot: opts.rot ?? 0, delay: opts.delay ?? 0 })
  }
  update(dt: number) {
    let n = 0
    const o = this.offsets.array as Float32Array, p = this.params.array as Float32Array
    for (let i = 0; i < this.items.length; i++) {
      const s = this.items[i]
      if (s.delay > 0) { s.delay -= dt; continue }
      s.t += dt
      if (s.t >= s.dur) { this.items.splice(i--, 1); continue }
      const k = s.t / s.dur
      o[n * 3] = s.x; o[n * 3 + 1] = s.y; o[n * 3 + 2] = s.z
      p[n * 4] = Math.min(FRAMES - 1, k * FRAMES); p[n * 4 + 1] = s.size; p[n * 4 + 2] = k > .8 ? (1 - k) * 5 : 1; p[n * 4 + 3] = s.rot
      n++
    }
    this.geometry.instanceCount = n
    this.mesh.visible = n > 0
    if (n) { this.offsets.needsUpdate = true; this.params.needsUpdate = true }
  }
  clear() { this.items.length = 0 }
}

const particleVertex = /* glsl */`
attribute float size;
attribute vec4 tint;
uniform float scale;
varying vec4 vTint;
varying float vPuff;
void main() {
  vTint = tint;
  vPuff = size < 0.0 ? 1.0 : 0.0;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.0, abs(size) * scale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const softFragment = /* glsl */`
varying vec4 vTint;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vTint.rgb, vTint.a * smoothstep(0.5, 0.05, d));
  #include <colorspace_fragment>
}`
/** Chips and crumbs are square; smoke and dust, which swell as they fade, are round and soft. Their size is stored negative. */
const chipFragment = /* glsl */`
varying vec4 vTint;
varying float vPuff;
void main() {
  float a = vTint.a;
  if (vPuff > 0.5) a *= smoothstep(0.5, 0.22, length(gl_PointCoord - 0.5));
  if (a < 0.004) discard;
  gl_FragColor = vec4(vTint.rgb, a);
  #include <colorspace_fragment>
}`

export interface ParticleSpec {
  x: number; y: number; z: number; vx?: number; vy?: number; vz?: number
  life: number; size: number; endSize?: number; color: THREE.Color | string | number; alpha?: number
  gravity?: number; drag?: number
}
class Particles {
  readonly points: THREE.Points
  private pos: Float32Array; private vel: Float32Array; private tint: Float32Array; private size: Float32Array
  private life: Float32Array; private maxLife: Float32Array; private size0: Float32Array; private size1: Float32Array
  private grav: Float32Array; private drag: Float32Array; private alpha0: Float32Array
  private count = 0
  private geometry: THREE.BufferGeometry
  private color = new THREE.Color()
  constructor(private capacity: number, private additive: boolean) {
    this.pos = new Float32Array(capacity * 3); this.vel = new Float32Array(capacity * 3); this.tint = new Float32Array(capacity * 4)
    this.size = new Float32Array(capacity); this.life = new Float32Array(capacity); this.maxLife = new Float32Array(capacity)
    this.size0 = new Float32Array(capacity); this.size1 = new Float32Array(capacity); this.grav = new Float32Array(capacity)
    this.drag = new Float32Array(capacity); this.alpha0 = new Float32Array(capacity)
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    this.geometry.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage))
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage))
    this.geometry.setDrawRange(0, 0)
    const material = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 400 } }, vertexShader: particleVertex, fragmentShader: additive ? softFragment : chipFragment,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.points = new THREE.Points(this.geometry, material)
    this.points.frustumCulled = false
    this.points.renderOrder = additive ? 7 : 6
  }
  setScale(scale: number) { (this.points.material as THREE.ShaderMaterial).uniforms.scale.value = scale }
  emit(s: ParticleSpec) {
    let i = this.count
    if (i >= this.capacity) i = Math.floor(Math.random() * this.capacity)
    else this.count++
    this.pos[i * 3] = s.x; this.pos[i * 3 + 1] = s.y; this.pos[i * 3 + 2] = s.z
    this.vel[i * 3] = s.vx ?? 0; this.vel[i * 3 + 1] = s.vy ?? 0; this.vel[i * 3 + 2] = s.vz ?? 0
    this.color.set(s.color as THREE.ColorRepresentation)
    this.tint[i * 4] = this.color.r; this.tint[i * 4 + 1] = this.color.g; this.tint[i * 4 + 2] = this.color.b
    this.alpha0[i] = s.alpha ?? 1
    this.tint[i * 4 + 3] = this.alpha0[i]
    this.life[i] = s.life; this.maxLife[i] = s.life
    this.size0[i] = s.size; this.size1[i] = s.endSize ?? s.size * .3; this.size[i] = !this.additive && this.size1[i] > s.size ? -s.size : s.size
    this.grav[i] = s.gravity ?? 0; this.drag[i] = s.drag ?? 0
  }
  update(dt: number) {
    let n = this.count
    for (let i = 0; i < n; i++) {
      this.life[i] -= dt
      if (this.life[i] <= 0) {
        n--
        if (i !== n) this.move(n, i)
        i--
        continue
      }
      const k = 1 - this.life[i] / this.maxLife[i]
      const drag = Math.max(0, 1 - this.drag[i] * dt)
      this.vel[i * 3] *= drag; this.vel[i * 3 + 2] *= drag
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag - this.grav[i] * dt
      this.pos[i * 3] += this.vel[i * 3] * dt
      this.pos[i * 3 + 1] = Math.max(.02, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt)
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt
      this.size[i] = (this.size0[i] + (this.size1[i] - this.size0[i]) * k) * (!this.additive && this.size1[i] > this.size0[i] ? -1 : 1)
      this.tint[i * 4 + 3] = this.alpha0[i] * (k < .15 ? 1 : 1 - (k - .15) / .85)
    }
    this.count = n
    this.geometry.setDrawRange(0, n)
    const attrs = this.geometry.attributes
    attrs.position.needsUpdate = true; attrs.tint.needsUpdate = true; attrs.size.needsUpdate = true
  }
  private move(from: number, to: number) {
    for (let k = 0; k < 3; k++) { this.pos[to * 3 + k] = this.pos[from * 3 + k]; this.vel[to * 3 + k] = this.vel[from * 3 + k] }
    for (let k = 0; k < 4; k++) this.tint[to * 4 + k] = this.tint[from * 4 + k]
    this.size[to] = this.size[from]; this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from]
    this.size0[to] = this.size0[from]; this.size1[to] = this.size1[from]; this.grav[to] = this.grav[from]
    this.drag[to] = this.drag[from]; this.alpha0[to] = this.alpha0[from]
  }
  clear() { this.count = 0; this.geometry.setDrawRange(0, 0) }
}

interface Ring { mesh: THREE.Mesh; t: number; dur: number; r0: number; r1: number; alpha: number; active: boolean }
interface Rune { mesh: THREE.Mesh; t: number; dur: number; r: number; spin: number; alpha: number; active: boolean }

/** A spell circle drawn once in white: two rims, a ring of glyphs between them, a six-pointed star and a hub. */
function runeTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const size = 256, c = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  if (!g) return null
  g.strokeStyle = '#fff'
  g.fillStyle = '#fff'
  g.lineCap = 'round'
  const circle = (r: number, w: number) => { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke() }
  circle(122, 5)
  circle(98, 3)
  circle(40, 3)
  // Glyphs between the rims: short strokes, ticks and little triangles in turn.
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2
    g.save()
    g.translate(c + Math.cos(a) * 110, c + Math.sin(a) * 110)
    g.rotate(a + Math.PI / 2)
    g.lineWidth = 3
    g.beginPath()
    if (i % 3 === 0) { g.moveTo(-6, -5); g.lineTo(0, 5); g.lineTo(6, -5) }
    else if (i % 3 === 1) { g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(0, -5); g.lineTo(0, 5) }
    else { g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(-5, 5); g.lineTo(-1, 1) }
    g.stroke()
    g.restore()
  }
  g.lineWidth = 3
  for (const turn of [0, Math.PI]) {
    g.beginPath()
    for (let k = 0; k <= 3; k++) {
      const a = turn + k / 3 * Math.PI * 2 - Math.PI / 2
      const x = c + Math.cos(a) * 96, y = c + Math.sin(a) * 96
      if (k) g.lineTo(x, y); else g.moveTo(x, y)
    }
    g.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2
    g.beginPath(); g.arc(c + Math.cos(a) * 98, c + Math.sin(a) * 98, 6, 0, Math.PI * 2); g.fill()
  }
  g.beginPath(); g.arc(c, c, 10, 0, Math.PI * 2); g.fill()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
interface Bolt { glow: Line2; core: Line2; t: number; dur: number; active: boolean }

export class Effects {
  readonly group = new THREE.Group()
  readonly vfx = new BattleVfx()
  readonly foes = new EnemyVfx(this)
  readonly bosses = new BossVfx(this)
  private sheets = new Map<string, SpriteSheet>()
  private glow: Particles
  private dust: Particles
  private rings: Ring[] = []
  private runes: Rune[] = []
  private runeMap: THREE.Texture | null
  private bolts: Bolt[] = []
  private texts: { el: HTMLSpanElement; x: number; y: number; z: number; t: number; dur: number; active: boolean; bounty?: number }[] = []
  private v = new THREE.Vector3()
  private c = new THREE.Color()
  get reduced() { return this.vfx.reduced }
  set reduced(on: boolean) { this.vfx.reduced = on }

  constructor(private overlay: HTMLElement | null) {
    const loader = new THREE.TextureLoader()
    for (const [path, url] of Object.entries(sheetUrls)) {
      const name = path.split('/').pop()!.replace('.webp', '')
      const info = SPRITES[name]
      if (!info) continue
      const texture = loader.load(url)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.magFilter = THREE.NearestFilter
      texture.minFilter = THREE.NearestFilter
      texture.generateMipmaps = false
      const sheet = new SpriteSheet(texture, info)
      this.sheets.set(name, sheet)
      this.group.add(sheet.mesh)
    }
    this.glow = new Particles(1400, true)
    this.dust = new Particles(1000, false)
    this.group.add(this.glow.points, this.dust.points, this.vfx.group, this.foes.group, this.bosses.group)
    const ringGeometry = new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2)
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }))
      mesh.visible = false
      mesh.renderOrder = 4
      this.group.add(mesh)
      this.rings.push({ mesh, t: 0, dur: 1, r0: 0, r1: 1, alpha: 1, active: false })
    }
    this.runeMap = runeTexture()
    if (this.runeMap) {
      const runeGeometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
      for (let i = 0; i < 16; i++) {
        const mesh = new THREE.Mesh(runeGeometry, new THREE.MeshBasicMaterial({
          map: this.runeMap, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        }))
        mesh.visible = false
        mesh.renderOrder = 4
        this.group.add(mesh)
        this.runes.push({ mesh, t: 0, dur: 1, r: 1, spin: 1, alpha: 1, active: false })
      }
    }
    for (let i = 0; i < 18; i++) {
      const make = (width: number, opacity: number) => {
        const line = new Line2(new LineGeometry(), new LineMaterial({
          color: 0xffffff, linewidth: width, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
        }))
        line.visible = false
        line.frustumCulled = false
        line.renderOrder = 8
        this.group.add(line)
        return line
      }
      this.bolts.push({ glow: make(8, .35), core: make(2.6, 1), t: 0, dur: .25, active: false })
    }
  }

  resize(width: number, height: number, pixelRatio: number) {
    const scale = height * pixelRatio * .5
    this.glow.setScale(scale)
    this.dust.setScale(scale)
    for (const b of this.bolts) {
      ;(b.glow.material as LineMaterial).resolution.set(width, height)
      ;(b.core.material as LineMaterial).resolution.set(width, height)
    }
  }

  sprite(name: string, x: number, y: number, z: number, size: number, opts?: { rot?: number; speed?: number; delay?: number }) {
    if (this.reduced) return
    this.sheets.get(name)?.add(x, y, z, size, opts)
  }

  particle(spec: ParticleSpec, additive = true) {
    if (this.reduced && !additive) return
    ;(additive ? this.glow : this.dust).emit(spec)
  }

  burst(x: number, y: number, z: number, color: THREE.ColorRepresentation, count: number, speed: number, opts: Partial<ParticleSpec> & { additive?: boolean } = {}) {
    const n = this.reduced ? Math.ceil(count / 3) : count
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, up = Math.random()
      const s = speed * (.4 + Math.random() * .6)
      this.particle({
        x, y, z, vx: Math.cos(a) * s * (1 - up * .5), vy: up * s * 1.2, vz: Math.sin(a) * s * (1 - up * .5),
        life: opts.life ?? .5 + Math.random() * .3, size: opts.size ?? .25, endSize: opts.endSize, color, alpha: opts.alpha,
        gravity: opts.gravity ?? 4, drag: opts.drag ?? 1.5,
      }, opts.additive ?? true)
    }
  }

  ring(x: number, z: number, r0: number, r1: number, color: THREE.ColorRepresentation, dur = .5, alpha = .9, y = .08) {
    const ring = this.rings.find(r => !r.active) ?? this.rings.reduce((a, b) => (a.t / a.dur > b.t / b.dur ? a : b))
    ring.active = true
    ring.t = 0
    ring.dur = dur
    ring.r0 = r0
    ring.r1 = r1
    ring.alpha = alpha
    ring.mesh.position.set(x, y, z)
    ;(ring.mesh.material as THREE.MeshBasicMaterial).color.set(color)
    ring.mesh.visible = true
  }

  /** A spell circle on the ground that opens, turns and fades: under a caster as the spell goes off. */
  rune(x: number, z: number, r: number, color: THREE.ColorRepresentation, dur = .9, opts: { spin?: number; alpha?: number; y?: number } = {}) {
    if (!this.runes.length) return
    const rune = this.runes.find(q => !q.active) ?? this.runes.reduce((a, b) => (a.t / a.dur > b.t / b.dur ? a : b))
    rune.active = true
    rune.t = 0
    rune.dur = dur
    rune.r = r
    rune.spin = opts.spin ?? 1.4
    rune.alpha = opts.alpha ?? .9
    rune.mesh.position.set(x, opts.y ?? .075, z)
    rune.mesh.rotation.y = Math.random() * Math.PI * 2
    ;(rune.mesh.material as THREE.MeshBasicMaterial).color.set(color)
    rune.mesh.visible = true
  }

  bolt(points: { x: number; y: number; z: number }[], color: THREE.ColorRepresentation, jitter = .28, dur = .22) {
    if (points.length < 2) return
    const bolt = this.bolts.find(b => !b.active) ?? this.bolts[0]
    const flat: number[] = []
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1]
      const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / .45))
      for (let s = 0; s < steps; s++) {
        const k = s / steps
        const j = s === 0 ? 0 : jitter
        flat.push(a.x + (b.x - a.x) * k + (Math.random() - .5) * j, a.y + (b.y - a.y) * k + (Math.random() - .5) * j, a.z + (b.z - a.z) * k + (Math.random() - .5) * j)
      }
    }
    const last = points[points.length - 1]
    flat.push(last.x, last.y, last.z)
    for (const line of [bolt.glow, bolt.core]) {
      const geometry = new LineGeometry()
      geometry.setPositions(flat)
      line.geometry.dispose()
      line.geometry = geometry
      line.computeLineDistances()
      line.visible = true
    }
    this.c.set(color)
    ;(bolt.glow.material as LineMaterial).color.copy(this.c)
    ;(bolt.core.material as LineMaterial).color.copy(this.c).lerp(new THREE.Color(1, 1, 1), .55)
    bolt.t = 0
    bolt.dur = dur
    bolt.active = true
  }

  /** A volley can drop a whole formation. Sum nearby payouts above the kill marks without changing the actual rewards. */
  bounty(amount: number, x: number, y: number, z: number) {
    const near = this.texts.find(t => t.active && t.bounty && t.t < .38 && (t.x-x)**2 + (t.z-z)**2 < 8)
    if (near) {
      near.bounty = (near.bounty ?? 0) + amount
      near.el.textContent = '+' + near.bounty
      near.y = Math.max(near.y, y + 3)
      return
    }
    const slot = this.text('+' + amount, x, y + 2.2, z, 'ht-gold')
    if (slot) slot.bounty = amount
  }

  text(content: string, x: number, y: number, z: number, className: string, dur = .9) {
    if (!this.overlay) return
    let slot = this.texts.find(t => !t.active)
    if (!slot) {
      if (this.texts.length >= 36) slot = this.texts.reduce((a, b) => (a.t > b.t ? a : b))
      else {
        const el = document.createElement('span')
        this.overlay.appendChild(el)
        slot = { el, x: 0, y: 0, z: 0, t: 0, dur, active: false }
        this.texts.push(slot)
      }
    }
    slot.el.textContent = content
    slot.el.className = 'ht-float ' + className
    slot.bounty = undefined
    slot.x = x; slot.y = y; slot.z = z; slot.t = 0; slot.dur = dur; slot.active = true
    slot.el.style.display = ''
    return slot
  }

  update(dt: number, camera: THREE.Camera, width: number, height: number) {
    for (const sheet of this.sheets.values()) sheet.update(dt)
    this.glow.update(dt)
    this.dust.update(dt)
    this.vfx.update(dt, camera)
    for (const r of this.rings) {
      if (!r.active) continue
      r.t += dt
      const k = r.t / r.dur
      if (k >= 1) { r.active = false; r.mesh.visible = false; continue }
      const ease = 1 - (1 - k) * (1 - k)
      const radius = r.r0 + (r.r1 - r.r0) * ease
      r.mesh.scale.set(radius, 1, radius)
      ;(r.mesh.material as THREE.MeshBasicMaterial).opacity = r.alpha * (1 - k)
    }
    for (const q of this.runes) {
      if (!q.active) continue
      q.t += dt
      const k = q.t / q.dur
      if (k >= 1) { q.active = false; q.mesh.visible = false; continue }
      // Opens quickly, keeps turning, then fades.
      const open = k < .2 ? Math.sqrt(k / .2) : 1
      const radius = q.r * (.45 + .55 * open) * (1 + .06 * k)
      q.mesh.scale.set(radius, 1, radius)
      q.mesh.rotation.y += q.spin * dt
      ;(q.mesh.material as THREE.MeshBasicMaterial).opacity = q.alpha * (k < .2 ? k / .2 : 1 - ((k - .2) / .8) ** 2)
    }
    for (const b of this.bolts) {
      if (!b.active) continue
      b.t += dt
      const k = b.t / b.dur
      if (k >= 1) { b.active = false; b.glow.visible = false; b.core.visible = false; continue }
      ;(b.glow.material as LineMaterial).opacity = .4 * (1 - k)
      ;(b.core.material as LineMaterial).opacity = 1 - k * k
    }
    for (const t of this.texts) {
      if (!t.active) continue
      t.t += dt
      if (t.t >= t.dur) { t.active = false; t.el.style.display = 'none'; continue }
      this.v.set(t.x, t.y + t.t * 1.1, t.z).project(camera)
      if (this.v.z > 1) { t.el.style.display = 'none'; continue }
      const k = t.t / t.dur
      t.el.style.display = ''
      t.el.style.transform = `translate(${((this.v.x + 1) / 2 * width).toFixed(1)}px, ${((1 - this.v.y) / 2 * height).toFixed(1)}px) translate(-50%, -50%) scale(${k < .15 ? .6 + k * 2.7 : 1})`
      t.el.style.opacity = String(k > .7 ? (1 - k) / .3 : 1)
    }
  }

  clear() {
    for (const sheet of this.sheets.values()) sheet.clear()
    this.glow.clear()
    this.dust.clear()
    this.vfx.clear()
    this.foes.clear()
    this.bosses.clear()
    for (const r of this.rings) { r.active = false; r.mesh.visible = false }
    for (const q of this.runes) { q.active = false; q.mesh.visible = false }
    for (const b of this.bolts) { b.active = false; b.glow.visible = false; b.core.visible = false }
    for (const t of this.texts) { t.active = false; t.el.style.display = 'none' }
  }

  dispose() {
    this.clear()
    this.vfx.dispose()
    this.foes.dispose()
    this.bosses.dispose()
    this.group.traverse(o => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(material)) material.forEach(m => m.dispose())
      else if (material) {
        const map = (material as THREE.ShaderMaterial).uniforms?.map?.value as THREE.Texture | undefined
        map?.dispose()
        material.dispose()
      }
    })
    this.runeMap?.dispose()
    for (const t of this.texts) t.el.remove()
  }
}
