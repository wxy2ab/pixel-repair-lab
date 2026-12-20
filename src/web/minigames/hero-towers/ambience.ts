// Weather and air for a level: drifting motes, rain, low mist, birds, an aurora
// and a soft vignette tinted for the time of day. Purely for looks: nothing
// here reads or changes the game.
import * as THREE from 'three'
import { softTexture, type Emitter, type Look } from './scenery3d'
import type { MapDef, Weather } from './types'

const moteVertex = /* glsl */`
attribute float size;
attribute vec4 tint;
uniform float scale;
varying vec4 vTint;
void main() {
  vTint = tint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.0, size * scale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const moteFragment = /* glsl */`
varying vec4 vTint;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vTint.rgb, vTint.a * smoothstep(0.5, 0.12, d));
}`

interface MoteSpec {
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  life: number; size: number; grow?: number; color: THREE.Color; alpha: number
  sway?: number; blink?: number; floor?: number
}
/** A pool of soft points that fade in and out, sway and may blink. */
class Motes {
  readonly points: THREE.Points
  private n = 0
  private pos: Float32Array; private vel: Float32Array; private tint: Float32Array; private size: Float32Array
  private life: Float32Array; private max: Float32Array; private base: Float32Array; private grow: Float32Array
  private alpha: Float32Array; private sway: Float32Array; private blink: Float32Array; private phase: Float32Array; private floor: Float32Array
  constructor(private capacity: number, additive: boolean) {
    const f = (k: number) => new Float32Array(capacity * k)
    this.pos = f(3); this.vel = f(3); this.tint = f(4); this.size = f(1); this.life = f(1); this.max = f(1); this.base = f(1)
    this.grow = f(1); this.alpha = f(1); this.sway = f(1); this.blink = f(1); this.phase = f(1); this.floor = f(1)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage))
    g.setDrawRange(0, 0)
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { scale: { value: 400 } }, vertexShader: moteVertex, fragmentShader: moteFragment, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = additive ? 9 : 8
  }
  get count() { return this.n }
  setScale(v: number) { (this.points.material as THREE.ShaderMaterial).uniforms.scale.value = v }
  emit(s: MoteSpec) {
    if (this.n >= this.capacity) return
    const i = this.n++
    this.pos[i * 3] = s.x; this.pos[i * 3 + 1] = s.y; this.pos[i * 3 + 2] = s.z
    this.vel[i * 3] = s.vx; this.vel[i * 3 + 1] = s.vy; this.vel[i * 3 + 2] = s.vz
    this.tint[i * 4] = s.color.r; this.tint[i * 4 + 1] = s.color.g; this.tint[i * 4 + 2] = s.color.b; this.tint[i * 4 + 3] = 0
    this.life[i] = 0; this.max[i] = s.life; this.base[i] = s.size; this.grow[i] = s.grow ?? 0; this.size[i] = s.size
    this.alpha[i] = s.alpha; this.sway[i] = s.sway ?? 0; this.blink[i] = s.blink ?? 0; this.phase[i] = Math.random() * 6.28
    this.floor[i] = s.floor ?? -1
  }
  update(dt: number, time: number) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] += dt
      const k = this.life[i] / this.max[i]
      if (k >= 1 || this.pos[i * 3 + 1] < this.floor[i]) { this.copy(--this.n, i); i--; continue }
      const sway = this.sway[i] ? Math.sin(time * 1.7 + this.phase[i]) * this.sway[i] : 0
      this.pos[i * 3] += (this.vel[i * 3] + sway) * dt
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt
      this.pos[i * 3 + 2] += (this.vel[i * 3 + 2] + sway * .6) * dt
      const fade = Math.min(1, k / .15, (1 - k) / .25)
      const blink = this.blink[i] ? Math.max(0, Math.sin(time * this.blink[i] + this.phase[i])) ** 2 : 1
      this.tint[i * 4 + 3] = this.alpha[i] * fade * blink
      this.size[i] = this.base[i] + this.grow[i] * k
    }
    const g = this.points.geometry
    g.setDrawRange(0, this.n)
    g.attributes.position.needsUpdate = true; g.attributes.tint.needsUpdate = true; g.attributes.size.needsUpdate = true
  }
  private copy(from: number, to: number) {
    if (from === to) return
    for (let k = 0; k < 3; k++) { this.pos[to * 3 + k] = this.pos[from * 3 + k]; this.vel[to * 3 + k] = this.vel[from * 3 + k] }
    for (let k = 0; k < 4; k++) this.tint[to * 4 + k] = this.tint[from * 4 + k]
    this.size[to] = this.size[from]; this.life[to] = this.life[from]; this.max[to] = this.max[from]; this.base[to] = this.base[from]
    this.grow[to] = this.grow[from]; this.alpha[to] = this.alpha[from]; this.sway[to] = this.sway[from]; this.blink[to] = this.blink[from]
    this.phase[to] = this.phase[from]; this.floor[to] = this.floor[from]
  }
}

/** What each kind of weather releases per second over the view, and how it moves. */
interface WeatherStyle { rate: number; additive: boolean; make: (x: number, z: number, c: (s: string) => THREE.Color) => Omit<MoteSpec, 'x' | 'z'> }
const r = (a: number, b: number) => a + Math.random() * (b - a)
const WEATHER: Partial<Record<Weather, WeatherStyle>> = {
  pollen: { rate: 14, additive: true, make: (_x, _z, c) => ({ y: r(.3, 3), vx: r(-.2, .3), vy: r(-.05, .12), vz: r(-.2, .2), life: r(6, 10), size: .22, color: c('#fff2a0'), alpha: .55, sway: .25 }) },
  leaves: { rate: 7, additive: false, make: (_x, _z, c) => ({ y: r(3, 7), vx: r(.4, 1), vy: r(-.9, -.5), vz: r(-.2, .2), life: 9, size: .34, color: c(['#d8862e', '#c04a26', '#e8b23a', '#9a6a2a'][Math.floor(Math.random() * 4)]), alpha: .95, sway: 1.1, floor: .05 }) },
  sand: { rate: 45, additive: false, make: (_x, _z, c) => ({ y: r(.1, 1.6), vx: r(5, 9), vy: r(-.2, .2), vz: r(-.6, .6), life: r(1.2, 2.2), size: .16, color: c('#e8cf96'), alpha: .5 }) },
  snow: { rate: 40, additive: false, make: (_x, _z, c) => ({ y: r(3, 10), vx: r(.1, .5), vy: r(-1.4, -.8), vz: r(-.2, .2), life: 12, size: r(.22, .34), color: c('#ffffff'), alpha: .9, sway: .45, floor: .05 }) },
  fireflies: { rate: 6, additive: true, make: (_x, _z, c) => ({ y: r(.3, 2), vx: r(-.3, .3), vy: r(-.1, .1), vz: r(-.3, .3), life: r(5, 9), size: .42, color: c('#d8ff70'), alpha: 1, sway: .5, blink: r(1.5, 3) }) },
  embers: { rate: 12, additive: true, make: (_x, _z, c) => ({ y: r(0, 1), vx: r(-.2, .4), vy: r(.5, 1.3), vz: r(-.2, .2), life: r(3, 5), size: .24, color: c('#ff9a3a'), alpha: 1, sway: .35, blink: 9 }) },
  ash: { rate: 16, additive: false, make: (_x, _z, c) => ({ y: r(3, 8), vx: r(.1, .5), vy: r(-.6, -.3), vz: r(-.1, .1), life: 12, size: .24, color: c('#8a8282'), alpha: .7, sway: .5, floor: .05 }) },
  wisps: { rate: 3, additive: true, make: (_x, _z, c) => ({ y: r(.4, 2.6), vx: r(-.3, .3), vy: r(.02, .15), vz: r(-.3, .3), life: r(6, 10), size: .72, color: c(Math.random() < .5 ? '#a58cff' : '#7fe8ff'), alpha: .7, sway: .6 }) },
  sparkles: { rate: 12, additive: true, make: (_x, _z, c) => ({ y: r(.2, 3), vx: 0, vy: r(0, .1), vz: 0, life: r(2, 4), size: .3, color: c(Math.random() < .5 ? '#f0e4ff' : '#b490ff'), alpha: 1, blink: r(3, 6) }) },
  steam: { rate: 0, additive: false, make: (_x, _z, c) => ({ y: .2, vx: 0, vy: .5, vz: 0, life: 3, size: .5, grow: 1.2, color: c('#ffffff'), alpha: .25 }) },
}

const quadVertex = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const vignetteFragment = /* glsl */`
uniform vec3 color;
uniform float strength;
uniform float flash;
varying vec2 vUv;
void main() {
  vec2 p = vUv - 0.5;
  float v = smoothstep(0.32, 0.78, length(p * vec2(1.0, 1.25)));
  gl_FragColor = vec4(mix(color, vec3(1.0), flash), max(v * strength, flash * 0.35));
}`
const auroraFragment = /* glsl */`
uniform float time;
varying vec2 vUv;
void main() {
  float x = vUv.x * 6.2831;
  float band = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y = 0.74 + 0.07 * sin(x * (0.7 + fi * 0.35) + time * (0.18 + fi * 0.07) + fi * 2.0) + fi * 0.06;
    band += exp(-pow((vUv.y - y) / (0.035 + fi * 0.012), 2.0)) * (0.6 + 0.4 * sin(x * 3.0 + time * 0.6 + fi));
  }
  vec3 col = mix(vec3(0.2, 1.0, 0.6), vec3(0.6, 0.35, 1.0), smoothstep(0.7, 0.95, vUv.y));
  gl_FragColor = vec4(col * band * 0.32 * smoothstep(0.5, 0.7, vUv.y), 1.0);
}`

export class Ambience {
  readonly group = new THREE.Group()
  private soft = new Motes(700, true)
  private flat = new Motes(900, false)
  private styles: { style: WeatherStyle; acc: number }[] = []
  private rain: { lines: THREE.LineSegments; drops: Float32Array } | null = null
  private mist: { mesh: THREE.Mesh; vx: number; vz: number; spin: number }[] = []
  private birds: { mesh: THREE.InstancedMesh; flock: { cx: number; cz: number; r: number; y: number; speed: number; phase: number }[] } | null = null
  private vignette: THREE.Mesh
  private aurora: THREE.Mesh | null = null
  private colors = new Map<string, THREE.Color>()
  private nextFlash = 6 + Math.random() * 6
  private flashT = 0
  /** 0..1 lightning flash, for the renderer to brighten the lights. */
  flash = 0
  reduced = false

  constructor(private map: MapDef, private look: Look, private emitters: Emitter[]) {
    this.group.add(this.soft.points, this.flat.points)
    const weather = map.scene.weather
    for (const w of weather) {
      const style = WEATHER[w]
      if (style && style.rate) this.styles.push({ style, acc: 0 })
    }
    if (weather.includes('rain')) this.buildRain()
    if (weather.includes('mist')) this.buildMist()
    if (weather.includes('birds')) this.buildBirds()
    if (weather.includes('aurora')) {
      this.aurora = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 } }, vertexShader: quadVertex, fragmentShader: auroraFragment,
        transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      }))
      this.aurora.frustumCulled = false
      this.aurora.renderOrder = 14
      this.group.add(this.aurora)
    }
    // Time of day tints the lit world; lamps, embers and effects are drawn after it, so they still glow.
    if (look.grade) {
      const grade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { grade: { value: look.grade.clone() } }, vertexShader: quadVertex,
        fragmentShader: 'uniform vec3 grade; void main() { gl_FragColor = vec4(grade, 1.0); }',
        transparent: true, depthTest: false, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      }))
      grade.frustumCulled = false
      grade.renderOrder = -50
      this.group.add(grade)
    }
    this.vignette = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { color: { value: look.vignette.clone() }, strength: { value: look.vignetteStrength }, flash: { value: 0 } },
      vertexShader: quadVertex, fragmentShader: vignetteFragment, transparent: true, depthTest: false, depthWrite: false,
    }))
    this.vignette.frustumCulled = false
    this.vignette.renderOrder = 15
    this.group.add(this.vignette)
  }
  private color(hex: string) {
    let c = this.colors.get(hex)
    if (!c) this.colors.set(hex, c = new THREE.Color(hex))
    return c
  }
  setScale(scale: number) { this.soft.setScale(scale); this.flat.setScale(scale) }

  private buildRain() {
    const count = 420
    const drops = new Float32Array(count * 3)
    const pos = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) { drops[i * 3] = Math.random() * 60 - 30; drops[i * 3 + 1] = Math.random() * 12; drops[i * 3 + 2] = Math.random() * 60 - 30 }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c8d6ea', transparent: true, opacity: .42, depthWrite: false }))
    lines.frustumCulled = false
    lines.renderOrder = 8
    this.group.add(lines)
    this.rain = { lines, drops }
  }
  private buildMist() {
    const tex = softTexture()
    const color = this.look.fog.clone().lerp(new THREE.Color('#ffffff'), .35)
    for (let i = 0; i < 14; i++) {
      const size = 9 + Math.random() * 8
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * .7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
        map: tex, color, transparent: true, opacity: .2 + Math.random() * .12, depthWrite: false, fog: false,
      }))
      mesh.position.set(Math.random() * (this.map.width + 16) - 8, .5 + Math.random() * .9, Math.random() * (this.map.height + 12) - 6)
      mesh.renderOrder = 3
      this.group.add(mesh)
      this.mist.push({ mesh, vx: .25 + Math.random() * .35, vz: (Math.random() - .5) * .15, spin: (Math.random() - .5) * .05 })
    }
  }
  private buildBirds() {
    const wing = new THREE.BufferGeometry()
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .12, 0, 0, -.1, .42, 0, -.02], 3))
    wing.computeVertexNormals()
    const flock: { cx: number; cz: number; r: number; y: number; speed: number; phase: number }[] = []
    const cx = this.map.width * (.3 + Math.random() * .4), cz = this.map.height * (.3 + Math.random() * .4)
    for (let i = 0; i < 9; i++) flock.push({ cx: cx + Math.random() * 4, cz: cz + Math.random() * 4, r: 7 + Math.random() * 5, y: 6.5 + Math.random() * 2.5, speed: .22 + Math.random() * .08, phase: Math.random() * 6.28 })
    const mesh = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#2a2a32', side: THREE.DoubleSide }), flock.length * 2)
    mesh.frustumCulled = false
    this.group.add(mesh)
    this.birds = { mesh, flock }
  }

  update(dt: number, time: number, target: THREE.Vector3, distance: number) {
    const reach = Math.max(10, distance * .75)
    const thin = this.reduced ? .3 : 1
    for (const s of this.styles) {
      s.acc += dt * s.style.rate * thin * (reach / 18) ** 2
      while (s.acc >= 1) {
        s.acc--
        const x = target.x + (Math.random() * 2 - 1) * reach * 1.2, z = target.z + (Math.random() * 2 - 1.15) * reach
        const spec = s.style.make(x, z, h => this.color(h))
        ;(s.style.additive ? this.soft : this.flat).emit({ x, z, ...spec })
      }
    }
    // Chimneys, fires and springs near the view.
    for (const e of this.emitters) {
      if (Math.abs(e.x - target.x) > reach * 1.6 || Math.abs(e.z - target.z) > reach * 1.4) continue
      e.acc += dt * e.rate * (this.reduced ? .4 : 1)
      while (e.acc >= 1) { e.acc--; this.emit(e) }
    }
    this.soft.update(dt, time)
    this.flat.update(dt, time)
    if (this.rain) this.updateRain(dt, target, reach)
    for (const m of this.mist) {
      m.mesh.position.x += m.vx * dt
      m.mesh.position.z += m.vz * dt
      m.mesh.rotation.y += m.spin * dt
      if (m.mesh.position.x > this.map.width + 12) m.mesh.position.x = -12
    }
    if (this.birds) {
      const { mesh, flock } = this.birds
      flock.forEach((b, i) => {
        const a = time * b.speed + b.phase
        const x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r * .7, y = b.y + Math.sin(time * .7 + b.phase) * .4
        const heading = Math.atan2(-Math.sin(a) * b.r, Math.cos(a) * b.r * .7)
        const flap = Math.sin(time * 9 + b.phase * 3) * .6
        for (const side of [1, -1]) {
          _q.setFromEuler(_e.set(0, heading, side * flap, 'YXZ'))
          _m.compose(_v.set(x, y, z), _q, _s.set(side, 1, 1))
          mesh.setMatrixAt(i * 2 + (side > 0 ? 0 : 1), _m)
        }
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    if (this.aurora) (this.aurora.material as THREE.ShaderMaterial).uniforms.time.value = time
    // Thunderstorms flash now and then.
    if (this.rain && !this.reduced) {
      this.nextFlash -= dt
      if (this.nextFlash <= 0) { this.flashT = .45; this.nextFlash = 7 + Math.random() * 9 }
    }
    if (this.flashT > 0) {
      this.flashT -= dt
      const t = .45 - this.flashT
      this.flash = Math.max(0, t < .08 ? 1 - t / .08 : t < .16 ? 0 : t < .24 ? 1 - (t - .16) / .08 : 0) * .8
    } else this.flash = 0
    ;(this.vignette.material as THREE.ShaderMaterial).uniforms.flash.value = this.flash * .5
  }
  private updateRain(dt: number, target: THREE.Vector3, reach: number) {
    const { lines, drops } = this.rain!
    const pos = lines.geometry.attributes.position.array as Float32Array
    const span = reach * 1.6
    for (let i = 0; i < drops.length / 3; i++) {
      let x = drops[i * 3], y = drops[i * 3 + 1], z = drops[i * 3 + 2]
      y -= 16 * dt
      x += 2.5 * dt
      if (y < 0 || Math.abs(x - target.x) > span || Math.abs(z - target.z) > span) {
        x = target.x + (Math.random() * 2 - 1) * span
        z = target.z + (Math.random() * 2 - 1.1) * span
        y = 8 + Math.random() * 6
      }
      drops[i * 3] = x; drops[i * 3 + 1] = y; drops[i * 3 + 2] = z
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z
      pos[i * 6 + 3] = x - .16; pos[i * 6 + 4] = y + .85; pos[i * 6 + 5] = z
    }
    lines.geometry.attributes.position.needsUpdate = true
  }
  private emit(e: Emitter) {
    const s = e.scale, c = (h: string) => this.color(h)
    switch (e.kind) {
      case 'smoke':
        this.flat.emit({ x: e.x + r(-.05, .05), y: e.y, z: e.z, vx: r(.1, .3), vy: r(.5, .8), vz: r(-.1, .1), life: r(2.4, 3.4), size: .55 * s, grow: 1.8 * s, color: c('#d6d2cc'), alpha: .45, sway: .15 })
        break
      case 'darksmoke':
        this.flat.emit({ x: e.x + r(-.1, .1), y: e.y, z: e.z, vx: r(.1, .4), vy: r(.7, 1.1), vz: r(-.1, .1), life: r(2.6, 3.8), size: .9 * s, grow: 2.6 * s, color: c('#3a3434'), alpha: .55, sway: .2 })
        break
      case 'flame':
        this.soft.emit({ x: e.x + r(-.12, .12) * s, y: e.y, z: e.z + r(-.12, .12) * s, vx: 0, vy: r(.8, 1.4), vz: 0, life: r(.35, .6), size: .6 * s, grow: -.42 * s, color: c(Math.random() < .5 ? '#ffb040' : '#ff6a20'), alpha: .95 })
        break
      case 'bubbles':
        this.soft.emit({ x: e.x + r(-.25, .25) * s, y: e.y, z: e.z + r(-.2, .2) * s, vx: 0, vy: r(.3, .6), vz: 0, life: r(.6, 1), size: .3 * s, color: c('#8aff9a'), alpha: .85 })
        break
      case 'steam':
        this.flat.emit({ x: e.x + r(-1, 1), y: .15, z: e.z + r(-.8, .8), vx: r(.05, .2), vy: r(.35, .6), vz: 0, life: r(2.5, 3.5), size: 1.1, grow: 2.6, color: c('#f4f2e8'), alpha: .22 })
        break
      case 'embers':
        this.soft.emit({ x: e.x + r(-.4, .4) * s, y: e.y, z: e.z + r(-.4, .4) * s, vx: r(-.2, .3), vy: r(.8, 1.6), vz: r(-.2, .2), life: r(1.5, 2.6), size: .24, color: c('#ff9a3a'), alpha: 1, sway: .3, blink: 8 })
        break
      case 'spray':
        this.flat.emit({ x: e.x + r(-.8, .8) * s, y: e.y, z: e.z + r(-.2, .3) * s, vx: r(-.2, .2), vy: r(.3, .7), vz: r(.1, .4), life: r(.8, 1.4), size: .6 * s, grow: 1.2 * s, color: c('#ffffff'), alpha: .35 })
        break
      case 'spark':
        for (let i = 0; i < 6; i++) this.soft.emit({ x: e.x, y: e.y, z: e.z, vx: r(-1.5, 1.5), vy: r(-.5, 1.5), vz: r(-1.5, 1.5), life: r(.25, .5), size: .28, color: c('#bfe6ff'), alpha: 1 })
        break
    }
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler()
