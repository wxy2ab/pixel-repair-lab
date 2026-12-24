// What floats: fireflies, smoke, rain and snow, petals, sparks, threads of light, kites and the miracles themselves.
// Small things live on the processor as one list of little pictures; rain and snow fall entirely on the graphics card.
import * as THREE from 'three'
import { isBuilt, REACH, type Cast, type Fly, type Folk, type Glen } from '../glen'
import { isleById } from '../isles'
import type { MiracleId } from '../tales'
import { BOX, dice, ease, FALL, LANDMARKS, landOfPlot, mix, plotById, river, SPILL, TREE, type XZ } from '../world'
import type { Kit } from './kit'
import { loose } from './loose'
import { solidMaterial, type Look } from './look'
import type { Area, Lamp, Relief } from './maps'
import type { Town } from './town'

const D = Math.PI / 180
/** The way of a paper boat once it has left the river: round the western corner of the valley and off over the clouds. */
const VOYAGE = new THREE.CatmullRomCurve3([[-7.8, .03, 22.9], [-9.4, -.9, 26.4], [-15, -3.4, 31], [-26, -6.6, 36], [-42, -9.4, 41], [-61, -11.6, 44.6], [-84, -13.4, 47], [-112, -15, 47]].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
// ---- Little pictures -------------------------------------------------------------------------------------------------
export const MOTE = { glow: 0, puff: 1, petal: 2, flake: 3, star: 4, ring: 5 } as const
type Mote = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; from: number; to: number; r: number; g: number; b: number; solid: number; kind: number; spin: number; turn: number; sway: number; drag: number; aim: 0 | 1 | 2; fade: number }
const MAX = 1300
class Motes {
  readonly mesh: THREE.Mesh; readonly list: Mote[] = []; private readonly a: THREE.InstancedBufferAttribute; private readonly b: THREE.InstancedBufferAttribute; private readonly c: THREE.InstancedBufferAttribute; private readonly g: THREE.InstancedBufferGeometry; n = 0
  /** Fireflies never look smaller than this many metres for each metre of distance. */
  readonly least = { value: .006 }
  constructor(look: Look, direct: boolean) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    const make = () => { const v = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); v.setUsage(THREE.DynamicDrawUsage); return v }
    this.a = make(); this.b = make(); this.c = make(); g.setAttribute('at', this.a); g.setAttribute('tone', this.b); g.setAttribute('way', this.c); g.instanceCount = 0; this.g = g
    this.mesh = new THREE.Mesh(g, loose(look, { direct, extra: { uLeast: this.least },
      vertex: /* glsl */`
        attribute vec4 at, tone, way; varying vec2 vP; varying vec4 vTone, vWay; uniform float uLeast;
        void main() {
          vP = position.xy; vTone = tone; vWay = way; float c = cos(way.y), s = sin(way.y), size = tone.w < 0. ? max(at.w, uLeast * distance(cameraPosition, at.xyz)) : at.w; vTone.w = max(0., tone.w); vec2 q = position.xy * size; if (way.x > 1.5 && way.x < 2.5) q.x *= .35 + .65 * abs(cos(way.y * 1.7)); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
          if (way.x > 4.5) gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + vec3(q.x, 0., q.y), 1.);
          else { vec4 mv = viewMatrix * vec4(at.xyz, 1.); mv.xy += q; gl_Position = projectionMatrix * mv; }
        }`,
      fragment: /* glsl */`
        varying vec2 vP; varying vec4 vTone, vWay;
        void main() {
          float d = length(vP), k = vWay.x, a; vec3 col = vTone.rgb; if (d > 1.) discard;
          if (k < .5) { a = pow(1. - d, 2.6) * .55 + exp(-d * d * 34.) * 1.6; show(col * a * vWay.z, a * vTone.a * vWay.z); return; }
          if (k < 1.5) { float n = nz(vP * .14 + vWay.w * 7.).r, m = nz(vP * .32 + vWay.w * 3.).g; a = smoothstep(1., .3, d + (n - .45) * 1.05 + (m - .5) * .25) * vWay.z; vec3 light = uSky * (.62 + .3 * vP.y) + uSunCol * .3 * clamp(.55 + .6 * dot(vP, vec2(.35, .8)) + (n - .5) * .8, 0., 1.); lay(col * light, a, vTone.a); return; }
          if (k < 2.5) { a = smoothstep(1., .82, length(vec2(vP.x * (1.9 - .5 * vP.y), vP.y))) * vWay.z; lay(col * (uSky * .75 + uSunCol * .42) * (.8 + .3 * vP.y), a, 1.); return; }
          if (k < 3.5) { a = smoothstep(1., .2, d) * vWay.z; lay(col * (uSky * .9 + uSunCol * .35), a, vTone.a); return; }
          if (k < 4.5) { vec2 q = abs(vP); a = max(0., 1. - d) * (1. / (1. + 46. * q.x * q.y * 4. + 5. * d * d)); a = (a * 1.7 + exp(-d * d * 60.)) * vWay.z; show(col * a, a * vTone.a * .5); return; }
          a = (smoothstep(.16, 0., abs(d - .84)) + .2 * smoothstep(.2, .84, d) * step(d, .84)) * vWay.z; show(col * a, a * vTone.a);
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60
  }
  add(m: Partial<Mote> & XZ & { y: number; life: number; from: number; kind: number }) {
    if (this.list.length >= MAX) this.list.splice(0, 60)
    const one: Mote = { vx: 0, vy: 0, vz: 0, age: 0, to: m.from, r: 1, g: 1, b: 1, solid: 0, spin: 0, turn: Math.random() * 6.3, sway: 0, drag: 0, aim: 0, fade: .25, ...m }; this.list.push(one); return one
  }
  begin() { this.n = 0 }
  put(x: number, y: number, z: number, size: number, r: number, g: number, b: number, solid: number, kind: number, turn: number, alpha: number, own: number) { const n = this.n; if (n >= MAX) return; this.a.setXYZW(n, x, y, z, size); this.b.setXYZW(n, r, g, b, solid); this.c.setXYZW(n, kind, turn, alpha, own); this.n++ }
  move(dt: number, now: number, wind: THREE.Vector3, targets: { meter: THREE.Vector3; tree: THREE.Vector3 }) {
    let keep = 0; const list = this.list
    for (const m of list) {
      m.age += dt; if (m.age >= m.life) continue; if (m.age < 0) { list[keep++] = m; continue }
      const t = m.age / m.life
      if (m.aim) { const to = m.aim === 1 ? targets.meter : targets.tree, k = Math.min(1, dt * (m.aim === 1 ? 3 + t * 16 : .6 + t * 5)); m.x += (to.x - m.x) * k + m.vx * dt * (1 - t); m.y += (to.y - m.y) * k + m.vy * dt * (1 - t); m.z += (to.z - m.z) * k + m.vz * dt * (1 - t) }
      else { const w = m.sway ? Math.sin(now * 1.7 + m.turn * 5) * m.sway : 0; m.x += (m.vx + wind.x * wind.z * m.drag + w) * dt; m.y += m.vy * dt; m.z += (m.vz + wind.y * wind.z * m.drag + w * .5) * dt; if (m.kind === MOTE.star || m.kind === MOTE.glow) { m.vx *= 1 - dt * 1.6; m.vz *= 1 - dt * 1.6; m.vy -= dt * m.fade } }
      m.turn += m.spin * dt; const a = Math.min(1, m.age / Math.min(.35, m.life * .25)) * Math.min(1, (1 - t) / .45); this.put(m.x, m.y, m.z, mix(m.from, m.to, t), m.r, m.g, m.b, m.solid, m.kind, m.turn, a, (m.life * 7.77) % 1); list[keep++] = m
    }
    list.length = keep
  }
  end() { this.g.instanceCount = this.n; for (const v of [this.a, this.b, this.c]) { v.clearUpdateRanges(); v.addUpdateRange(0, this.n * 4); v.needsUpdate = true } }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

// ---- Rain and snow ---------------------------------------------------------------------------------------------------
class Downpour {
  readonly mesh: THREE.Mesh; readonly at = { value: new THREE.Vector4() }; readonly much = { value: 0 }; private readonly kind = { value: 0 }
  constructor(look: Look, n: number, round: boolean, top: number, direct: boolean, seed: number) {
    const g = new THREE.InstancedBufferGeometry(), roll = dice(seed), own = new Float32Array(n * 4); for (let i = 0; i < own.length; i++) own[i] = roll()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('own', new THREE.InstancedBufferAttribute(own, 4)); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, loose(look, { direct, extra: { uAt: this.at, uMuch: this.much, uKind: this.kind, uTop: { value: top } }, defines: round ? { ROUND: 1 } : {},
      vertex: /* glsl */`
        attribute vec4 own; uniform vec4 uAt; uniform float uMuch, uKind, uTop; varying vec2 vP; varying float vA;
        void main() {
          #ifdef ROUND
            float a = own.x * 6.283, r = sqrt(own.y); vec2 p = uAt.xy + vec2(cos(a), sin(a)) * r * uAt.zw;
          #else
            vec2 p = uAt.xy + (own.xy - .5) * uAt.zw;
          #endif
          float speed = mix(15. + own.w * 4., 1.1 + own.w * .8, uKind), y = uTop - mod(uTime * speed + own.z * uTop * 3.7, uTop + 1.); vec2 lean = uWind.xy * uWind.z * mix(.16, .55, uKind);
          p += lean * (uTop - y); if (uKind > .5) p += vec2(sin(uTime * 1.3 + own.x * 40.), cos(uTime * 1.1 + own.y * 40.)) * .35;
          float ground = texture2D(uAo, (p - uBox.xy) * uBox.zw).g * 14. - 2.;
          vec3 w = vec3(p.x, y, p.y), right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vP = position.xy; vA = step(own.w, uMuch) * step(ground, y);
          if (uKind > .5) w += (right * position.x + up * (position.y * 2. - 1.)) * (.05 + .045 * own.x); else w += right * position.x * max(.014, distance(cameraPosition, w) * .00034) + vec3(-lean.x, 1., -lean.y) * position.y * (.7 + .4 * own.x);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
        }`,
      fragment: 'varying vec2 vP; varying float vA; uniform float uKind; void main() { if (vA < .5) discard; float a = uKind > .5 ? smoothstep(1., .25, length(vec2(vP.x, vP.y * 2. - 1.))) * .9 : (1. - abs(vP.x)) * vP.y * .62; vec3 col = uKind > .5 ? vec3(.62, .68, .76) * (uSky * 1.1 + uSunCol * .3) : vec3(.78, .9, 1.) * (uSky * 1.15 + uSunCol * .2 + .07); show(col * a, a * mix(.35, .95, uKind)); }' }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 61; this.mesh.visible = false
  }
  fall(x: number, z: number, rx: number, rz: number, much: number, snow: boolean) { this.at.value.set(x, z, rx, rz); this.much.value = much; this.kind.value = snow ? 1 : 0; this.mesh.visible = much > .01 }
  get free() { return !this.mesh.visible }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

// ---- Strands: the golden thread, gusts of wind and the strings of kites ----------------------------------------------
type StrandLook = { color: THREE.Color; wide: number; sag: number; solid: number; wave: number; loop: number }
class Strand {
  readonly mesh: THREE.Mesh; readonly a = { value: new THREE.Vector3() }; readonly b = { value: new THREE.Vector3() }; readonly shape = { value: new THREE.Vector4() }; readonly span = { value: new THREE.Vector4(0, 1, 1, 0) }; readonly color = { value: new THREE.Color() }
  static geometry() { const n = 56, p: number[] = [], index: number[] = []; for (let i = 0; i <= n; i++) { p.push(i / n, -1, 0, i / n, 1, 0); if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); return g }
  constructor(look: Look, g: THREE.BufferGeometry, direct: boolean) {
    this.mesh = new THREE.Mesh(g, loose(look, { direct, extra: { uA: this.a, uB: this.b, uShape: this.shape, uSpan: this.span, uColor: this.color },
      vertex: /* glsl */`
        uniform vec3 uA, uB; uniform vec4 uShape, uSpan; varying vec2 vP;
        // uShape: width, sag, wave, loop. uSpan: from, to, strength, own number.
        vec3 along(float t) { vec3 d = uB - uA, side = normalize(vec3(-d.z, 0., d.x) + 1e-4); vec3 p = uA + d * t; p.y -= uShape.y * 4. * t * (1. - t); p += side * sin(t * 9. + uTime * 2.4 + uSpan.w * 2.) * uShape.z * t * (1. - t * .4); p.y += cos(t * 7. + uTime * 1.9 + uSpan.w) * uShape.z * .5; if (uShape.w > 0.) { float c = smoothstep(.55, .86, t) * (1. - smoothstep(.86, 1., t) * .1), a = c * 6.283; vec3 f = normalize(d); p += (f * sin(a) + vec3(0., 1. - cos(a), 0.)) * uShape.w; } return p; }
        void main() { float t = position.x; vec3 p = along(t), q = along(min(1., t + .01)) - along(max(0., t - .01)); vec3 s = normalize(cross(q, cameraPosition - p)); float ends = smoothstep(0., .1, t) * smoothstep(1., .9, t); p += s * position.y * uShape.x * (uShape.z > 0. ? ends : 1.); vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragment: 'uniform vec4 uSpan, uShape; uniform vec3 uColor; varying vec2 vP; void main() { float a = smoothstep(uSpan.x, uSpan.x + .22, vP.x) * smoothstep(uSpan.y, uSpan.y - .06, vP.x) * (1. - vP.y * vP.y) * abs(uSpan.z); if (uSpan.z < 0.) { show(uColor * (uSky * .8 + uSunCol * .4) * a, a); return; } float spark = pow(max(0., sin(vP.x * 26. - uTime * 7.)), 14.) * 2.2 * step(uShape.w, 0.); show(uColor * a * (1. + spark), a * .12); }' }))
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 59
  }
  lay(a: THREE.Vector3Like, b: THREE.Vector3Like, s: StrandLook, from: number, to: number, power: number, own: number) { this.a.value.copy(a); this.b.value.copy(b); this.shape.value.set(s.wide, s.sag, s.wave, s.loop); this.span.value.set(from, to, s.solid ? -power : power, own); this.color.value.copy(s.color); this.mesh.visible = true }
}
const GOLD: StrandLook = { color: new THREE.Color(2.6, 1.7, .5), wide: .05, sag: .35, solid: 0, wave: .1, loop: 0 }, GUST: StrandLook = { color: new THREE.Color(.75, .9, .95), wide: .085, sag: 0, solid: 0, wave: .5, loop: 1.1 }, STRING: StrandLook = { color: new THREE.Color(.8, .76, .68), wide: .012, sag: .5, solid: 1, wave: 0, loop: 0 }

const TAILS = [new THREE.Color(1, 1, 1), new THREE.Color(.35, 1.6, 2.6), new THREE.Color(.95, 2.6, .7), new THREE.Color(.75, .8, 3.4)]
/** Colours of the six miracles in linear light. */
export const HUES: Readonly<Record<MiracleId, readonly [number, number, number]>> = { rain: [.35, .8, 1.5], sun: [1.7, 1.1, .35], breeze: [.6, 1.4, 1.05], spark: [1.8, 1.35, .3], thread: [1.7, .6, .7], lamp: [1.7, .9, .3], song: [1.25, .95, 1.9], bloom: [1.75, .75, 1.05] }
type Bug = { x: number; y: number; z: number; gold: boolean; n: number; born: number; ox: number; oy: number; oz: number; cx: number; cz: number; high: number }
type Shower = { cast: Cast; x: number; z: number; power: number; drops: Downpour }
type Beam = { cast: Cast; mesh: THREE.Mesh; power: { value: number } }

/** One of the two long rays of the lighthouse: it widens and fades on its way out. */
class Ray {
  readonly mesh: THREE.Mesh; private readonly a = { value: new THREE.Vector3() }; private readonly b = { value: new THREE.Vector3() }; private readonly power = { value: 0 }
  constructor(look: Look, g: THREE.BufferGeometry, direct: boolean) {
    this.mesh = new THREE.Mesh(g, loose(look, { direct, extra: { uA: this.a, uB: this.b, uPower: this.power },
      vertex: 'uniform vec3 uA, uB; varying vec2 vP; void main() { vP = position.xy; vec3 p = mix(uA, uB, position.x), s = normalize(cross(uB - uA, cameraPosition - p)); p += s * position.y * mix(.24, 3.4, position.x); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragment: 'varying vec2 vP; uniform float uPower; void main() { float side = 1. - vP.y * vP.y, a = side * side * pow(max(1. - vP.x, 0.), 1.5) * uPower * (.75 + .5 * nz(vec2(vP.x * .9 - uTime * .02, vP.y * .1)).r); show(vec3(1.5, 1.12, .62) * a, 0.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 63; this.mesh.visible = false
  }
  lay(a: THREE.Vector3Like, b: THREE.Vector3Like, power: number) { this.a.value.copy(a); this.b.value.copy(b); this.power.value = power; this.mesh.visible = power > .01 }
}

export class Air {
  readonly group = new THREE.Group()
  /** Fireflies by number, with their place right now, so that a finger can gather them. */
  readonly bugs = new Map<number, Bug>()
  readonly lamps: Lamp[] = []
  private readonly motes: Motes; private readonly sky: Downpour; private readonly pours: Downpour[]; private readonly showers: Shower[] = []; private readonly beams: Beam[] = []; private readonly strands: Strand[] = []; private readonly strandShape = Strand.geometry()
  private readonly cone: THREE.BufferGeometry; private readonly bow: THREE.Mesh; private readonly bowPower = { value: 0 }; private bowFor = 0
  private readonly kites: THREE.InstancedMesh; private readonly lanterns: THREE.InstancedMesh; private readonly boats: THREE.InstancedMesh; private readonly afloat: { wish: number; at: number; pace: number; to: number; side: number; past: number }[] = []; private readonly stuff: THREE.ShaderMaterial; private readonly risen: { x: number; y: number; z: number; age: number; own: number }[] = []
  private readonly taken = new Set<number>(); private readonly gusts: { cast: Cast; age: number; petals: boolean; tint: readonly [number, number, number] }[] = []; private readonly debts = new Map<string, number>(); private readonly aimRing: THREE.Mesh; private readonly aimLook = { uHue: { value: new THREE.Color() }, uPower: { value: 0 } }; private readonly aimStrand: Strand; private readonly rays: Ray[]; private readonly balloons: THREE.InstancedMesh; private readonly away: { x: number; y: number; z: number; age: number; own: number }[] = []
  private readonly targets = { meter: new THREE.Vector3(), tree: new THREE.Vector3() }; private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3()
  private flowers?: { shoots: THREE.InstancedMesh; bloom: THREE.Mesh; bees: THREE.InstancedMesh[] }
  private lastPart = -1
  private since = 0
  constructor(private readonly look: Look, private readonly kit: Kit, private readonly relief: Relief, private readonly direct: boolean, private readonly rich: number, private readonly calm = false) {
    this.motes = new Motes(look, direct); this.sky = new Downpour(look, Math.round(3000 * rich), false, 17, direct, 5); this.pours = [0, 1, 2].map(i => new Downpour(look, 420, true, 7, direct, 40 + i)); this.group.add(this.motes.mesh, this.sky.mesh, ...this.pours.map(p => p.mesh))
    this.cone = new THREE.CylinderGeometry(2.2, REACH.sun - .4, 19, 40, 1, true).translate(0, 9.5, 0)
    const bow = new THREE.RingGeometry(12.2, 15, 72, 8, 0, Math.PI); this.bow = new THREE.Mesh(bow, loose(look, { direct, extra: { uPower: this.bowPower }, vertex: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragment: 'varying vec2 vP; uniform float uPower; void main() { float r = (length(vP) - 12.2) / 2.8, h = r * 5.4; vec3 c = clamp(vec3(abs(h - 5.) < 1.8 ? 1. - abs(h - 5.) / 1.8 : 0., 1. - abs(h - 2.7) / 1.9, 1. - abs(h - .9) / 1.7), 0., 1.) + vec3(.35, 0., .5) * smoothstep(.9, 0., h); c = mix(vec3(dot(c, vec3(.4))), c, .5); float a = sin(clamp(r, 0., 1.) * 3.1416) * uPower * smoothstep(0., 4., vP.y); show(c * a * (uSunCol * .15 + uSky * .3), a * .3); }' })); this.bow.visible = false; this.bow.renderOrder = 58; this.bow.frustumCulled = false; this.group.add(this.bow)
    this.stuff = solidMaterial(look, { direct, snow: false }); const paper = kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' })
    this.kites = new THREE.InstancedMesh(kit.build([{ m: 'kite' }], { shelter: false, split: 9, key: 'kite' }), this.stuff, 6); this.lanterns = new THREE.InstancedMesh(paper, this.stuff, 48); this.boats = new THREE.InstancedMesh(kit.build([{ m: 'paperboat' }], { shelter: false, key: 'paperboat' }), this.stuff, 4); this.balloons = new THREE.InstancedMesh(kit.build([{ m: 'balloon' }], { shelter: false, split: 3, key: 'balloon' }), this.stuff, 3); for (const m of [this.kites, this.lanterns, this.boats, this.balloons]) { m.count = 0; m.frustumCulled = false; this.group.add(m) } this.kites.castShadow = true
    for (let i = 0; i < 16; i++) { const s = new Strand(look, this.strandShape, direct); this.strands.push(s); this.group.add(s.mesh) }
    this.aimStrand = new Strand(look, this.strandShape, direct); this.rays = [0, 1].map(() => new Ray(look, this.strandShape, direct)); this.group.add(this.aimStrand.mesh, ...this.rays.map(q => q.mesh))
    // A ring on the ground shows where a miracle would fall.
    const ring = new THREE.RingGeometry(.0, 1, 72, 14).rotateX(-Math.PI / 2); this.aimRing = new THREE.Mesh(ring, loose(look, { direct, extra: this.aimLook, vertex: 'varying vec2 vP; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.); float y = texture2D(uAo, (w.xz - uBox.xy) * uBox.zw).g * 14. - 2.; w.y = max(y, .02) + .14; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0008 * gl_Position.w; }',
      fragment: 'varying vec2 vP; uniform vec3 uHue; uniform float uPower; void main() { float d = length(vP), a = atan(vP.y, vP.x), dash = smoothstep(-.25, .1, sin(a * 18. + uTime * 1.6)); float ring = smoothstep(.055, .015, abs(d - .955)) * mix(.35, 1., dash) + .1 * smoothstep(.2, 1., d) * step(d, .955) + .5 * smoothstep(.04, 0., abs(d - fract(uTime * .45) * .95)) * (1. - fract(uTime * .45)); float c = ring * uPower; show(uHue * c, c * .25); }' })); this.aimRing.visible = false; this.aimRing.renderOrder = 57; this.aimRing.frustumCulled = false; this.group.add(this.aimRing)
  }
  private ground(x: number, z: number) { return Math.max(0, this.relief.at(x, z)) }
  /** A small cloud, for one frame. It is drawn with the next one. */
  readonly puff = (x: number, y: number, z: number, size: number, alpha: number, own: number) => { this.puffs.push([x, y, z, size, alpha, own]) }
  private readonly puffs: [number, number, number, number, number, number][] = []

  // ---- What the player and the valley set off ----
  /** Shows where a miracle would land; `to` is the far end of a gust. */
  aim(kind: MiracleId | null, at?: THREE.Vector3Like, to?: THREE.Vector3Like, r?: number) {
    this.aimRing.visible = !!kind && !!at; this.aimStrand.mesh.visible = false; if (!kind || !at) return
    const h = HUES[kind]; this.aimLook.uHue.value.setRGB(h[0], h[1], h[2]); this.aimLook.uPower.value = 1.15; this.aimRing.position.set(to?.x ?? at.x, 0, to?.z ?? at.z); this.aimRing.scale.setScalar(r ?? REACH[kind])
    if (to && kind === 'breeze') this.aimStrand.lay({ x: at.x, y: this.ground(at.x, at.z) + 1, z: at.z }, { x: to.x, y: this.ground(to.x, to.z) + 1, z: to.z }, { ...GUST, wide: .12, wave: .2, loop: 0, color: new THREE.Color(h[0], h[1], h[2]) }, -.2, 1.05, .9, 1)
  }
  cast(c: Cast) {
    const y = this.ground(c.x, c.z)
    if (c.hall) { this.burst('hall', c.x, y, c.z); return }
    if (c.kind === 'rain') { const drops = this.pours.find(p => p.free && !this.showers.some(s => s.drops === p)); if (drops) this.showers.push({ cast: c, x: c.x, z: c.z, power: 0, drops }) }
    else if (c.kind === 'sun') { const power = { value: 0 }, mesh = new THREE.Mesh(this.cone, loose(this.look, { direct: this.direct, extra: { uPower: power }, vertex: 'varying vec3 vP; varying vec3 vNormal2; varying vec3 vEye; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vNormal2 = normal; vEye = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }', fragment: 'varying vec3 vP, vNormal2, vEye; uniform float uPower; void main() { float a = atan(vP.z, vP.x), ray = nz(vec2(a * .16 + uTime * .006, uTime * .004)).r * .75 + nz(vec2(a * .5 - uTime * .01, .3)).r * .35; float face = pow(abs(dot(normalize(vNormal2), vEye)), 1.6), high = smoothstep(19., 6., vP.y) * smoothstep(-.4, 2.5, vP.y); float c = smoothstep(.3, .85, ray) * face * high * uPower; show(vec3(1.5, 1.08, .5) * c * .5, 0.); }' })); mesh.position.set(c.x, y - .3, c.z); mesh.renderOrder = 62; mesh.frustumCulled = false; this.group.add(mesh); this.beams.push({ cast: c, mesh, power }) }
    else if (c.kind === 'breeze') this.gusts.push({ cast: c, age: 0, petals: false, tint: [1, .7, .78] })
    else if (c.kind === 'spark') this.burst('spark', c.x, y + 1, c.z)
    else if (c.kind === 'lamp') this.burst('lamp', c.x, y + 2, c.z)
  }
  /** A gust that carries petals in spring and leaves in autumn. */
  petals(autumn: boolean) { const g = this.gusts.at(-1); if (g) { g.petals = true; g.tint = autumn ? [.9, .42, .1] : [1, .66, .75] } }
  rainbow(x: number, z: number) { this.bow.position.set(x, this.ground(x, z) - 1.4, z - 5); this.bowFor = 15; this.bow.visible = true }
  lantern(x: number, z: number) { if (this.risen.length >= 48) this.risen.shift(); this.risen.push({ x, y: this.ground(x, z) + .7, z, age: 0, own: Math.random() * 10 }) }
  /** Somebody sets out to see the world. */
  leave(x: number, z: number) { if (this.away.length < 3) this.away.push({ x, y: this.ground(x, z), z, age: 0, own: Math.random() * 9 }) }
  /** One spark of the thread of light behind a finger. */
  spark(x: number, y: number, z: number, size: number) { this.motes.add({ x, y, z, vy: -.2, life: .55, from: size, to: size * .3, kind: MOTE.glow, r: 1.9, g: 1.6, b: .5, fade: 0 }) }
  gather(ids: readonly number[]) { for (const id of ids) this.taken.add(id) }
  burst(kind: 'granted' | 'spark' | 'built' | 'fresh' | 'level' | 'hall' | 'lamp' | 'dust' | 'splash' | 'song' | 'bloom' | 'star' | 'luck', x: number, y: number, z: number, size = 1) {
    const add = this.motes.add.bind(this.motes), r = Math.random, round = (n: number, make: (a: number) => void) => { for (let i = 0; i < n; i++) make(r() * 6.283) }
    if (kind === 'granted') { round(20, a => add({ x, y: y + .9, z, vx: Math.cos(a) * (.6 + r() * 1.5), vz: Math.sin(a) * (.6 + r() * 1.5), vy: 1.4 + r() * 2.2, life: 1.1 + r() * .8, from: .2 + r() * .12, to: .05, kind: MOTE.star, r: 2.6, g: 1.7, b: .55, fade: 1.7, spin: 1.5 })); add({ x, y: y + .12, z, life: 1, from: .3, to: 3.2, kind: MOTE.ring, r: 1.6, g: 1.05, b: .4, solid: .1 }) }
    if (kind === 'spark') { round(18, a => add({ x: x + Math.cos(a) * .3, y: y + r() * .5, z: z + Math.sin(a) * .3, vx: Math.cos(a) * (.4 + r()), vz: Math.sin(a) * (.4 + r()), vy: .6 + r() * 1.6, life: .8 + r() * .9, from: .24, to: .04, kind: MOTE.star, r: 2.8, g: 2, b: .5, fade: .9, spin: 3 })) }
    if (kind === 'lamp' || kind === 'hall') round(12, a => add({ x: x + Math.cos(a) * .5, y: y + r() * .6 - .3, z: z + Math.sin(a) * .3, vx: Math.cos(a) * .5, vy: .3 + r() * .7, vz: Math.sin(a) * .3, life: 1 + r(), from: .22, to: .05, kind: MOTE.glow, r: 2, g: 1.2, b: .4, fade: .2 }))
    if (kind === 'built') round(26, a => add({ x: x + Math.cos(a) * 2.4, y: y + .3, z: z + Math.sin(a) * 2.4, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4, vy: .4 + r() * .5, life: 1.2 + r() * .9, from: .5, to: 1.5, kind: MOTE.puff, r: .9, g: .82, b: .7, solid: .8 }))
    if (kind === 'built' || kind === 'fresh') round(34, a => add({ x: x + Math.cos(a) * r() * 2, y: y + 3 + r() * 2, z: z + Math.sin(a) * r() * 2, vx: Math.cos(a) * (.5 + r() * 1.6), vz: Math.sin(a) * (.5 + r() * 1.6), vy: 1 + r() * 2, life: 1.7 + r() * 1.2, from: .24, to: .05, kind: MOTE.star, r: 2.6, g: 1.8, b: .6, fade: 1.7, spin: 2 }))
    if (kind === 'star') { round(16, a => add({ x: x + Math.cos(a) * r() * .5, y, z: z + Math.sin(a) * r() * .5, vx: Math.cos(a) * .7, vz: Math.sin(a) * .7, vy: 3 + r() * 5, life: 2 + r() * 1.4, from: .3, to: .06, kind: MOTE.star, r: 1.7, g: 2, b: 2.8, fade: -.3, spin: 1.4 })) }
    // Three soft rings and small lights that climb round each other, like a tune.
    if (kind === 'song') { for (let i = 0; i < 4; i++) add({ x, y: y + .2, z, age: -i * .45, life: 2 + i * .45, from: .5, to: 7.5, kind: MOTE.ring, r: 1, g: .8, b: 1.6, solid: .08 }); round(30, a => add({ x: x + Math.cos(a) * (.6 + r() * 4), y: y + .4 + r(), z: z + Math.sin(a) * (.6 + r() * 4), vx: -Math.sin(a) * 1.5, vz: Math.cos(a) * 1.5, vy: .9 + r() * 1.3, life: 2.2 + r() * 1.6, from: .22, to: .06, kind: MOTE.star, ...(r() < .5 ? { r: 1.7, g: 1.2, b: 2.6 } : { r: 2.6, g: 1.9, b: .8 }), fade: -.2, spin: 1 })) }
    if (kind === 'bloom') { add({ x, y: y + .12, z, life: 1.6, from: .4, to: 5.4, kind: MOTE.ring, r: 1.2, g: .6, b: .75, solid: .1 }); round(64, a => { const d = Math.sqrt(r()) * 4.4, h = r(); add({ x: x + Math.cos(a) * d, y: y + .15, z: z + Math.sin(a) * d, age: -d * .16, vy: .5 + r() * 1.1, vx: Math.cos(a) * .3, vz: Math.sin(a) * .3, life: 2.4 + r() * 1.8, from: .15, to: .1, kind: MOTE.petal, r: 1, g: h < .5 ? .55 : h < .8 ? .85 : .95, b: h < .5 ? .68 : h < .8 ? .42 : .9, solid: 1, sway: .5, spin: 2 + r() * 2 }) }) }
    if (kind === 'level') { round(90, a => add({ x: x + Math.cos(a) * (1 + r() * 4) * size, y: y + r() * 10 * size, z: z + Math.sin(a) * (1 + r() * 4) * size, vx: Math.cos(a) * .6, vz: Math.sin(a) * .6, vy: .8 + r() * 1.6, life: 2 + r() * 2, from: .3, to: .06, kind: r() < .5 ? MOTE.glow : MOTE.star, r: 2.4, g: 1.9, b: .6, fade: -.1, spin: 1 })); for (let i = 0; i < 3; i++) add({ x, y: y + .2, z, age: -i * .35, life: 2.4 + i * .35, from: 1, to: 17 * size, kind: MOTE.ring, r: 1.6, g: 1.25, b: .45, solid: .1 }) }
    // Good luck has arrived: red and gold in all directions, and petals that take their time.
    if (kind === 'luck') { round(70, a => { const up = r() * 2 - 1, k = Math.sqrt(1 - up * up), v = (2.2 + r() * 4.4) * size; add({ x, y, z, vx: Math.cos(a) * k * v, vz: Math.sin(a) * k * v, vy: up * v + 1, life: 1.7 + r() * 1.8, from: (.26 + r() * .16) * size, to: .05, kind: MOTE.star, ...(r() < .4 ? { r: 2.7, g: .8, b: .42 } : { r: 2.7, g: 1.9, b: .6 }), fade: 1.1, spin: 2 }) }); round(46, a => { const d = r() * 3.4 * size; add({ x: x + Math.cos(a) * d, y: y + (r() * 3 - .6) * size, z: z + Math.sin(a) * d, age: -r() * 1.4, vy: -.5 - r() * .4, life: 4 + r() * 2.6, from: .13 * size, to: .1 * size, kind: MOTE.petal, r: .95, g: r() < .5 ? .5 : .8, b: r() < .5 ? .6 : .4, solid: 1, sway: .9, drag: 1.6, spin: 2 + r() * 2 }) }) }
    if (kind === 'dust') round(5, a => add({ x: x + Math.cos(a) * .4, y: y + .1, z: z + Math.sin(a) * .4, vx: Math.cos(a) * .5, vz: Math.sin(a) * .5, vy: .2, life: .9, from: .15, to: .5, kind: MOTE.puff, r: .85, g: .78, b: .66, solid: .55 }))
    if (kind === 'splash') { add({ x, y: .04, z, life: 1.1, from: .1, to: .75 * size, kind: MOTE.ring, r: .5, g: .62, b: .7, solid: .2 }); round(Math.round(5 * size), a => add({ x, y: .1, z, vx: Math.cos(a) * .5, vz: Math.sin(a) * .5, vy: 1 + r(), life: .5, from: .07, to: .03, kind: MOTE.flake, r: 1, g: 1.05, b: 1.1, solid: .6 })) }
  }
  /** Pays out `rate` things per second however uneven the frames are. */
  private due(key: string, rate: number, dt: number) { const v = (this.debts.get(key) ?? Math.random()) + rate * dt, n = Math.min(4, Math.floor(v)); this.debts.set(key, v - Math.floor(v)); return n }

  update(g: Glen, s: { launch?: { who: number; t: number }; now: number; dt: number; dark: number; year: number; wind: THREE.Vector3; rain: number; snow: number; town: Town; folk: readonly Folk[]; place: (id: number) => { x: number; y: number; z: number; shown: boolean } | undefined; meter: THREE.Vector3; /** The part of the sky the picture shows. */ over: Area }) {
    const { now, dt, dark, wind, over } = s, motes = this.motes, r = Math.random, season = Math.floor(s.year) % 4; this.lamps.length = 0; motes.begin()
    this.targets.meter.copy(s.meter); this.targets.tree.set(TREE.x, this.relief.at(TREE.x, TREE.z) + Math.max(8, s.town.tree.full * .62), TREE.z)
    this.sky.fall((over.x0 + over.x1) / 2, (over.z0 + over.z1) / 2, over.x1 - over.x0 + 6, over.z1 - over.z0 + 6, Math.max(s.rain, s.snow), s.snow > s.rain)
    // Smoke where somebody keeps a fire, steam over the bath, spray under the falls.
    for (const c of s.town.smoke) { const busy = s.folk.some(f => f.inside === c.plot && (dark > .1 || s.year > 3 || f.act === 'eat' || f.act === 'bake' || f.act === 'pot')) || c.plot === 'smithy' && s.folk.some(f => f.act === 'forge') || c.plot === 'bakery' && g.t % 1440 < 1080 && g.t % 1440 > 300 || c.plot[0] !== 'h' && s.folk.some(f => f.job === c.plot && !f.way.length && (f.inside === c.plot || f.act === 'stir' || f.act === 'blow')); if (busy) for (let i = this.due('c' + c.plot, 1.15 * (.5 + .5 * this.rich), dt); i > 0; i--) motes.add({ x: c.x, y: c.y, z: c.z, vx: (r() - .5) * .15, vy: .75 + r() * .25, vz: (r() - .5) * .15, life: 4.4 + r() * 1.6, from: .2, to: 1.15 + r() * .4, kind: MOTE.puff, r: .92, g: .9, b: .9, solid: .62, drag: 1.5, spin: .25 }) }
    if (s.town.houses.has('bath')) for (let i = this.due('bath', 1.6, dt); i > 0; i--) { const p = plotById.get('bath')!; motes.add({ x: p.x + (r() - .5) * 2.4, y: this.ground(p.x, p.z) + .6, z: p.z + (r() - .5) * 2.4, vy: .35 + r() * .2, life: 3 + r(), from: .35, to: 1.1, kind: MOTE.puff, r: 1, g: 1, b: 1, solid: .35, drag: .5 }) }
    for (let i = this.due('fall', 5 * this.rich, dt); i > 0; i--) motes.add({ x: FALL.x + (r() - .5) * 2.6, y: .1, z: FALL.z + 1.6 + r(), vx: (r() - .5) * .5, vy: .5 + r() * .5, vz: .4 + r() * .4, life: 1.6 + r(), from: .35, to: 1.3, kind: MOTE.puff, r: .95, g: 1.02, b: 1.06, solid: .4, drag: .3 })
    for (let i = this.due('spill', 4 * this.rich, dt); i > 0; i--) motes.add({ x: SPILL.x + (r() - .5) * 4.6, y: BOX.floor + 1.6 + r() * 2, z: BOX.z1 + 1 + r(), vx: (r() - .5) * .6, vy: .1 + r() * .3, vz: .3, life: 2.4 + r(), from: .8, to: 2.4, kind: MOTE.puff, r: .95, g: 1, b: 1.04, solid: .42 })
    // Blossom in late spring, leaves in autumn, drifting down from real trees.
    if (season === 0 || season === 2) for (let i = this.due('leaf', (season ? 5 : 3.6) * this.rich * (.4 + wind.z), dt); i > 0; i--) { const list = s.town.shedding(season), t = list[Math.floor(r() * list.length)]; if (t) motes.add({ x: t.x + (r() - .5) * 2 * t.s, y: this.ground(t.x, t.z) + 2 * t.s + r(), z: t.z + (r() - .5) * 2 * t.s, vy: -.42 - r() * .2, life: 5 + r() * 2, from: .085, to: .085, kind: MOTE.petal, ...(season ? { r: .85, g: .3 + r() * .25, b: .06 } : t.kind === 'violet' ? { r: .62, g: .5, b: .95 } : { r: .95, g: .58, b: .66 }), solid: 1, sway: .7, drag: 2.2, spin: 2 + r() * 2 }) }
    this.fireflies(g, now, dt, dark); this.miracles(g, s); this.wonders(g, s)
    // Halos of standing lamps.
    if (dark > .06) for (const [i, h] of s.town.heads.entries()) motes.put(h.x, h.y, h.z, .95 * h.soft * (1 + .05 * Math.sin(now * 3 + i)), 1.25, .72, .28, 0, MOTE.glow, 0, dark * .75, 0)
    for (const f of s.folk) if (f.held === 'lamp' && !f.inside) { const p = s.place(f.id); if (p?.shown) { if (f.deep < -90) this.lamps.push({ x: p.x, z: p.z, r: 3.6, color: [1, .7, .34], power: .8 * dark }); motes.put(p.x, p.y + .5, p.z, .7, 1.4, .85, .34, 0, MOTE.glow, 0, .4 + .5 * dark, 0) } }
    for (const [x, y, z, size, alpha, own] of this.puffs) motes.put(x, y, z, size, 1.05, 1.06, 1.1, .9, MOTE.puff, own * 6, alpha, own); this.puffs.length = 0
    this.lanternsUp(now, dt, dark, wind); this.boatsOut(g, now, dt); this.leaving(now, dt, wind); this.kitesUp(g, s.place, now, wind, s.launch)
    if (g.corners) this.sunflowers(g, now, dark, s.rain + s.snow)
    motes.move(dt, now, wind, this.targets); motes.end()
  }
  /** Every main building breathes a little light of its own into the evening. */
  private wonders(g: Glen, s: { now: number; dt: number; dark: number; year: number; town: Town }) {
    const { dt, dark, now } = s, r = Math.random, motes = this.motes, at = (id: string) => { const p = plotById.get(id)!; return { x: p.x, y: this.ground(p.x, p.z), z: p.z } }, level = (id: 'shrine' | 'healtree' | 'temple' | 'dome') => s.town.houses.has(id) ? g.mains[id] ?? 0 : 0
    // Wishes rise from their house like small paper lights.
    const a = level('shrine'); if (a && dark > .1) for (let i = this.due('shrine', (.5 + .4 * a) * this.rich, dt); i > 0; i--) { const p = at('shrine'); motes.add({ x: p.x + (r() - .5) * 5, y: p.y + 1 + r() * 2, z: p.z + 2.6 + r() * 1.4, vy: .5 + r() * .4, life: 5 + r() * 3, from: .2, to: .1, kind: MOTE.glow, r: 1.9, g: .95, b: .7, fade: -.02, sway: .3 }) }
    const b = level('healtree'); if (b) for (let i = this.due('healtree', (.7 + .5 * b) * this.rich * (.5 + dark), dt); i > 0; i--) { const p = at('healtree'), t = r() * 6.28, d = 1 + r() * 2.4; motes.add({ x: p.x + Math.cos(t) * d, y: p.y + 3 + r() * 4.4, z: p.z + Math.sin(t) * d, vy: -.16, life: 3.4 + r() * 2, from: .17, to: .05, kind: r() < .3 ? MOTE.star : MOTE.glow, r: .7, g: 1.9, b: 1.15, fade: 0, spin: .6 }) }
    // Petals, seeds, leaves or snow drift out of whichever door of the temple stands open.
    const c = level('temple'); if (c) for (let i = this.due('temple', (.8 + .5 * c) * this.rich, dt); i > 0; i--) { const p = at('temple'), k = Math.floor(s.year) % 4, tint = [[1, .62, .74], [.62, .9, .4], [.95, .45, .12], [.95, .98, 1.05]][k]; motes.add({ x: p.x + (r() - .5) * 5.4, y: p.y + 2 + r() * 1.6, z: p.z + 3 + r() * .5, vx: (r() - .5) * .5, vz: .35 + r() * .5, vy: .15 - r() * .3, life: 4 + r() * 2, from: .1, to: .08, kind: k > 2 ? MOTE.flake : MOTE.petal, r: tint[0], g: tint[1], b: tint[2], solid: 1, sway: .5, drag: 1.4, spin: 1.6 + r() }) }
    const d = level('dome'); if (d && dark > .3) for (let i = this.due('dome', (.4 + .4 * d) * this.rich, dt); i > 0; i--) { const p = at('dome'), t = r() * 6.28, q = 1.5 + r() * 3.4; motes.add({ x: p.x + Math.cos(t) * q, y: p.y + 6.4 + r() * 4.5, z: p.z + Math.sin(t) * q, vy: .12, life: 2 + r() * 1.6, from: .06, to: .24, kind: MOTE.star, r: 1.3, g: 1.6, b: 2.7, fade: 0, spin: .4 }) }
    const beam = s.town.beam, power = beam ? Math.min(1, beam.power) * dark : 0; for (const [i, ray] of this.rays.entries()) { if (!beam || power < .02) { ray.mesh.visible = false; continue } const t = beam.turn + i * Math.PI, far = 24 + 5 * (g.mains.beacon ?? 1); ray.lay(beam, { x: beam.x + Math.sin(t) * far, y: beam.y - 1.6, z: beam.z + Math.cos(t) * far }, power * .5) }
    if (beam && power > .02) motes.put(beam.x, beam.y, beam.z, 2 + .12 * Math.sin(now * 5), 1.7, 1.2, .6, 0, MOTE.glow, 0, power, 0)
  }
  private leaving(now: number, dt: number, wind: THREE.Vector3) {
    let n = 0; for (let i = this.away.length - 1; i >= 0; i--) { const b = this.away[i]; b.age += dt; if (b.age > 34) { this.away.splice(i, 1); continue } const up = Math.min(1, b.age / 7); b.y += dt * 1.9 * up; b.x += dt * (1.2 + wind.z) * up; b.z -= dt * 1.5 * up; const k = Math.min(1, b.age * 1.6) * Math.min(1, (34 - b.age) / 6); this.balloons.setMatrixAt(n++, this.m.compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(.04 * Math.sin(now * .9 + b.own), b.own, .05 * Math.sin(now * .7 + b.own))), this.s.setScalar(k))) }
    this.balloons.count = n; if (n) this.balloons.instanceMatrix.needsUpdate = true
  }
  private fireflies(g: Glen, now: number, dt: number, dark: number) {
    const live = new Set<number>()
    for (const f of g.flies) { live.add(f.id); if (!this.bugs.has(f.id)) this.bugs.set(f.id, this.hatch(f, now, g.form)) }
    let n = 0
    for (const [id, b] of this.bugs) {
      if (!live.has(id)) {
        const mine = this.taken.delete(id); this.bugs.delete(id)
        this.motes.add({ x: b.x, y: b.y, z: b.z, vx: (Math.random() - .5) * 7, vy: 3 + Math.random() * 3, vz: (Math.random() - .5) * 7, life: mine ? .75 + Math.random() * .3 : 2.6 + Math.random() * 1.6, from: b.gold ? .5 : .36, to: mine ? .22 : .16, kind: MOTE.glow, r: b.gold ? 2.8 : 1.7, g: b.gold ? 1.7 : 1.75, b: b.gold ? .4 : .5, aim: mine ? 1 : 2 }); continue
      }
      const age = now - b.born, k = ease(0, 5, age), a = b.n * .0063, t = now * (.42 + (b.n % 13) * .012), x = mix(b.ox, b.cx, k) + (Math.sin(t + a) * 1.15 + Math.sin(t * 2.3 + a * 3) * .4) * k, z = mix(b.oz, b.cz, k) + (Math.cos(t * .87 + a) * 1.05 + Math.sin(t * 1.9 + a * 2) * .35) * k, y = mix(b.oy, this.ground(x, z) + b.high, k) + Math.sin(t * 1.6 + a * 5) * .35
      b.x = x; b.y = y; b.z = z; const beat = .62 + .38 * Math.sin(now * 2.6 + b.n), size = (b.gold ? .52 : .38) * (.85 + .15 * beat) * Math.min(1, age * 1.4); this.motes.put(x, y, z, size, b.gold ? 2.9 : 1.55, b.gold ? 1.75 : 1.7, b.gold ? .4 : .46, -1, MOTE.glow, 0, beat, 0)
      if (n++ < 46 && dark > .1) this.lamps.push({ x, z, r: 1.7, color: b.gold ? [1, .7, .25] : [.75, .85, .3], power: .2 * beat })
    }
    void dt
  }
  private hatch(f: Fly, now: number, form: number): Bug {
    const p = plotById.get(f.home) ?? { x: TREE.x, z: TREE.z, wide: form * .9 }, a = f.n * 2.39996, r = 1.8 + ('wide' in p ? p.wide : 0) + (f.n % 97) / 97 * 5.4, y = this.ground(p.x, p.z) + 3.4; let cx = p.x + Math.cos(a) * r, cz = p.z + Math.sin(a) * r * .9
    const isle = isleById.get(landOfPlot(f.home) as 'wish'); if (isle) { const d = Math.max(1, Math.hypot((cx - isle.x) / isle.rx, (cz - isle.z) / isle.rz) / .86); cx = isle.x + (cx - isle.x) / d; cz = isle.z + (cz - isle.z) / d } else { cx = Math.max(BOX.x0 + 2, Math.min(BOX.x1 - 2, cx)); cz = Math.max(BOX.z0 + 4, Math.min(BOX.z1 - 1.4, cz)) }
    return { x: p.x, y, z: p.z, gold: f.gold, n: f.n, born: now, ox: p.x, oy: y, oz: p.z, cx, cz, high: 2 + (f.n % 11) * .27 }
  }
  private miracles(g: Glen, s: { now: number; dt: number; dark: number; place: (id: number) => { x: number; y: number; z: number; shown: boolean } | undefined; year: number }) {
    const { now, dt } = s, live = new Set(g.casts.map(c => c.id)), motes = this.motes, r = Math.random; let strand = 0; const look = this.look; look.uGust.value.w = 0
    for (let i = this.showers.length - 1; i >= 0; i--) {
      const w = this.showers[i], on = live.has(w.cast.id); w.power += ((on ? 1 : 0) - w.power) * Math.min(1, dt * (on ? 1.6 : 1.1)); w.x += (w.cast.x - w.x) * Math.min(1, dt * 1.1); w.z += (w.cast.z - w.z) * Math.min(1, dt * 1.1)
      if (!on && w.power < .03) { w.drops.fall(0, 0, 1, 1, 0, false); this.showers.splice(i, 1); continue }
      w.drops.fall(w.x, w.z, REACH.rain - .8, REACH.rain - 1.4, w.power, s.year > 3); const y = this.ground(w.x, w.z) + 7.1
      // A plump little cloud, darker underneath.
      for (let k = 0; k < 17; k++) { const a = k * 2.39996 + w.cast.id, q = Math.sqrt((k + .5) / 17), bob = Math.sin(now * .7 + k) * .12, low = k % 3 === 0 ? .62 : 1; motes.put(w.x + Math.cos(a) * q * 4.6, y + bob + (1 - q) * 1.5 - (low < 1 ? .5 : 0), w.z + Math.sin(a) * q * 2.7, (2.5 - q * .9) * (.75 + .25 * w.power), .92 * low, .95 * low, 1.02 * low, .96, MOTE.puff, a, w.power * .9, (k * .137) % 1) }
      for (let n = this.due('rain' + i, 9 * this.rich, dt); n > 0; n--) { const a = r() * 6.283, q = Math.sqrt(r()) * 5.6, x = w.x + Math.cos(a) * q, z = w.z + Math.sin(a) * q * .85; motes.add({ x, y: this.ground(x, z) + .06, z, life: .5, from: .05, to: .34, kind: MOTE.ring, r: .4, g: .52, b: .62, solid: .15 }) }
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i], on = live.has(b.cast.id); b.power.value += ((on ? 1 : 0) - b.power.value) * Math.min(1, dt * 1.5); this.lamps.push({ x: b.cast.x, z: b.cast.z, r: REACH.sun + 1, color: [1, .7, .32], power: (.42 + .6 * s.dark) * b.power.value })
      if (!on && b.power.value < .03) { this.group.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); this.beams.splice(i, 1); continue }
      for (let n = this.due('sun' + i, 9 * this.rich, dt); n > 0; n--) { const a = r() * 6.283, q = Math.sqrt(r()) * 5, x = b.cast.x + Math.cos(a) * q, z = b.cast.z + Math.sin(a) * q; motes.add({ x, y: this.ground(x, z) + .3 + r() * 3, z, vy: .25, life: 1.8 + r(), from: .1, to: .05, kind: MOTE.glow, r: 1.9, g: 1.35, b: .55, fade: 0 }) }
    }
    for (let i = this.gusts.length - 1; i >= 0; i--) {
      const u = this.gusts[i], c = u.cast; u.age += dt; const t = u.age / 2.6; if (t > 1.25) { this.gusts.splice(i, 1); continue }
      const far = Math.hypot(c.x2 - c.x, c.z2 - c.z), dx = far > .5 ? (c.x2 - c.x) / far : look.uWind.value.x, dz = far > .5 ? (c.z2 - c.z) / far : look.uWind.value.y, len = Math.max(7, far), x0 = far > .5 ? c.x : c.x - dx * 3.5, z0 = far > .5 ? c.z : c.z - dz * 3.5, head = Math.min(1.2, t * 1.35)
      look.uGust.value.set(x0 + dx * len * head, z0 + dz * len * head, REACH.breeze + 1, Math.sin(Math.min(1, t) * Math.PI) * .9)
      for (let k = 0; k < 5 && strand < this.strands.length; k++) { const side = (k - 2) * 1.05, y = 1 + (k * 1.7 % 2.3); this.strands[strand++].lay({ x: x0 - dz * side, y: this.ground(x0, z0) + y, z: z0 + dx * side }, { x: x0 + dx * (len + 1) - dz * side * 1.3, y: this.ground(x0 + dx * len, z0 + dz * len) + y + .6, z: z0 + dz * (len + 1) + dx * side * 1.3 }, { ...GUST, loop: .7 + (k % 3) * .3 }, head * 1.3 - .75 - k * .04, head * 1.3 - k * .04, .55 * Math.min(1, (1.25 - t) * 3), k + c.id) }
      if (u.petals && t < .9) for (let n = this.due('gust' + i, 46 * this.rich, dt); n > 0; n--) { const q = (r() - .5) * 5.5; motes.add({ x: x0 + dx * len * head * r() - dz * q, y: this.ground(x0, z0) + .5 + r() * 2.8, z: z0 + dz * len * head * r() + dx * q, vx: dx * (3 + r() * 2.6), vz: dz * (3 + r() * 2.6), vy: .8 - r() * .9, life: 2.2 + r() * 1.6, from: .1, to: .09, kind: MOTE.petal, r: u.tint[0], g: u.tint[1] * (.8 + .4 * r()), b: u.tint[2], solid: 1, sway: 1.2, spin: 4 + r() * 4 }) }
    }
    for (const c of g.casts) {
      if (c.kind === 'thread' && !c.hall && strand < this.strands.length) { const a = s.place(c.who[0]), b = s.place(c.who[1]); if (a && b) { const age = (g.t - c.from) / (c.until - c.from), k = Math.min(1, age * 5) * Math.min(1, (1 - age) * 3); this.strands[strand++].lay({ x: a.x, y: a.y + .75, z: a.z }, { x: b.x, y: b.y + .75, z: b.z }, GOLD, -.25, Math.min(1.08, age * 6), k, c.id); if (r() < dt * 14) { const t = r(); motes.add({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) + .6 + r() * .3, z: mix(a.z, b.z, t), vy: -.1, life: .9, from: .12, to: .03, kind: MOTE.star, r: 2.4, g: 1.3, b: .8, fade: .2, spin: 2 }) } } }
      // A hanging light that stays until morning.
      if (c.kind === 'lamp' && !c.hall) { const y = this.ground(c.x, c.z) + 2.7 + Math.sin(now * .9 + c.id) * .14, k = Math.min(1, (g.t - c.from) / 8) * Math.min(1, (c.until - g.t) / 10); motes.put(c.x, y, c.z, 1.7 * k, 1.9, 1.15, .42, 0, MOTE.glow, 0, .95, 0); motes.put(c.x, y, c.z, .34 * k, 2.6, 1.9, .9, .4, MOTE.glow, 0, 1, 0); for (let j = 0; j < 3; j++) { const a = now * (.8 + j * .2) + j * 2.1 + c.id; motes.put(c.x + Math.cos(a) * .8, y + Math.sin(a * 1.3) * .3, c.z + Math.sin(a) * .8, .16, 2, 1.4, .5, 0, MOTE.glow, 0, .8, 0) } this.lamps.push({ x: c.x, z: c.z, r: REACH.lamp + 1.4, color: [1, .7, .34], power: 1.25 * k * (.35 + .65 * s.dark) }) }
    }
    this.used = strand
    if (this.bowFor > 0) { this.bowFor -= dt; this.bowPower.value = Math.min(1, (15 - this.bowFor) / 2.4, this.bowFor / 4) * 1.5; this.bow.visible = this.bowFor > 0 }
  }
  private used = 0
  private lanternsUp(now: number, dt: number, dark: number, wind: THREE.Vector3) {
    let n = 0; for (let i = this.risen.length - 1; i >= 0; i--) { const l = this.risen[i]; l.age += dt; if (l.age > 46) { this.risen.splice(i, 1); continue } l.y += dt * (.34 + Math.min(.5, l.age * .06)); l.x += dt * (wind.x * wind.z * .7 + Math.sin(now * .5 + l.own) * .12); l.z += dt * (wind.y * wind.z * .4 - .08); const k = Math.min(1, l.age * 2.5) * Math.min(1, (46 - l.age) / 8); this.lanterns.setMatrixAt(n++, this.m.compose(this.v.set(l.x, l.y, l.z), this.q.setFromEuler(this.e.set(.08 * Math.sin(now + l.own), l.own, .08 * Math.cos(now * .8 + l.own))), this.s.setScalar(1.7 * k))); this.motes.put(l.x, l.y + .3, l.z, 1.1 * k, 1.5, .7, .24, 0, MOTE.glow, 0, .2 + .4 * dark, 0); if (l.age < 9) this.lamps.push({ x: l.x, z: l.z, r: 2.8, color: [1, .6, .26], power: .6 * k * (1 - l.age / 9) * dark }) }
    this.lanterns.count = n; if (n) this.lanterns.instanceMatrix.needsUpdate = true
  }
  /** A paper boat lies becalmed for every child who wishes for wind. Then the river takes it, over the edge and away across the clouds. */
  private boatsOut(g: Glen, now: number, dt: number) {
    for (const w of g.wishes) if (w.def === 'boat' && w.open && this.afloat.length < 4 && !this.afloat.some(b => b.wish === w.id)) { let at = 0, near = 1e9; for (const [i, p] of river.entries()) { const d = Math.hypot(p.x - w.x, p.z - w.z); if (d < near) { near = d; at = i } } this.afloat.push({ wish: w.id, at: Math.min(at, river.length - 3), pace: 0, to: 0, side: -.2, past: 0 }) }
    let n = 0; const far = VOYAGE.getLength(), v = this.v, way = this.s
    for (let k = this.afloat.length - 1; k >= 0; k--) {
      const b = this.afloat[k], own = b.wish; if (!b.to && !g.wishes.some(w => w.id === own && w.open)) b.to = 2
      b.pace += (b.past ? 5.2 - b.pace : b.to - b.pace) * Math.min(1, dt * (b.past ? .22 : .7))
      const i = Math.min(river.length - 2, Math.floor(b.at)), p = river[i], q = river[i + 1], dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz), t = Math.min(1, b.at - i), z = mix(p.z, q.z, t)
      if (z < VOYAGE.points[0].z - .1) b.at += b.pace * dt / len; else b.past += b.pace * dt
      if (b.past >= far) { this.afloat.splice(k, 1); continue }
      // It keeps clear of the boats that are tied up along the way, and leaves where the voyage begins.
      const want = z > 10.6 && z < 15.4 && isBuilt(g, 'dock') ? .4 : b.to ? -.45 : -.2; b.side += (want - b.side) * Math.min(1, dt * .9 * b.pace); const off = b.side * mix(p.half, q.half, t)
      if (b.past) { const u = b.past / far; VOYAGE.getPointAt(u, v); VOYAGE.getTangentAt(u, way) } else { v.set(mix(p.x, q.x, t) + dz / len * off, .03, z - dx / len * off); way.set(dx, 0, dz) }
      const roll = Math.sin(now * 1.3 + own), turn = Math.atan2(way.x, way.z) + (b.to ? .14 * Math.sin(now * .8 + own) : 1.1 + .35 * Math.sin(now * .35 + own)), size = 1.55 * (1 + ease(0, 30, b.past) * 1.1) * (1 - ease(far - 26, far, b.past)), x = v.x, y = v.y, zz = v.z
      v.y += roll * (b.past ? .12 : .025); this.boats.setMatrixAt(n++, this.m.compose(v, this.q.setFromEuler(this.e.set(.06 * roll, turn, .07 * Math.sin(now * 1.7 + own), 'YXZ')), this.s.setScalar(size)))
      if (!b.past) for (let j = this.due('boat' + own, b.to ? 0 : .45, dt); j > 0; j--) this.motes.add({ x, y: .05, z: zz, life: 2.2, from: .35, to: 1.15, kind: MOTE.ring, r: .3, g: .37, b: .4, solid: .08 })
      // A small wake: foam on the river, cloud beyond it.
      else if (b.past > 14) for (let j = this.due('boat' + own, 4 * this.rich, dt); j > 0; j--) this.motes.add({ x: x + Math.random() - .5, y: y - .5, z: zz + Math.random() - .5, vy: .08, life: 3.4, from: .7, to: 2.4, kind: MOTE.puff, r: 1, g: 1.02, b: 1.06, solid: .3 * Math.min(1, size / 2) })
      if (b.to && !b.past) for (let j = this.due('wake' + own, 5, dt); j > 0; j--) this.motes.add({ x: x + (Math.random() - .5) * .3, y: .17, z: zz - .45, life: 1, from: .1, to: .26, kind: MOTE.puff, r: .9, g: .97, b: 1, solid: .4 })
    }
    this.boats.count = n; if (n) this.boats.instanceMatrix.needsUpdate = true
  }
  /** The same seven centres as sunring.sculta, reflected in the ground plane.
   * The yard takes over the flower ring as soon as it becomes a landmark. */
  private sunflowers(g: Glen, now: number, dark: number, rain: number) {
    const part = g.corners?.sunring && g.marks.includes('sunring') ? 3 : g.story?.id === 'sunring' ? g.story.part : 0
    if (part !== this.lastPart) {
      this.since = this.calm || this.lastPart < 0 ? now - 10 : now
      this.lastPart = part
    }
    if (!part && !this.flowers) return
    const at = LANDMARKS.sunring, age = now - this.since, n = this.calm ? 2 : this.rich >= .75 ? 5 : 3
    if (!this.flowers) {
      const shoots = new THREE.InstancedMesh(this.kit.build([{ m: 'sprout' }], { key: 'sprout:seven' }), this.stuff, 7)
      const bloom = new THREE.Mesh(this.kit.build([{ m: 'sunring' }], { key: 'still:sunring:' }), this.stuff)
      const bees = ['body','wingL','wingR'].map(j => new THREE.InstancedMesh(
        this.kit.build([{ m: 'honeybee', j: [j] }], { key: 'bee:'+j, shelter: false }), this.stuff, n))
      for (const m of [shoots, ...bees]) m.frustumCulled = false
      bloom.position.set(at.x, this.ground(at.x, at.z) - .01, at.z)
      this.group.add(shoots, bloom, ...bees)
      this.flowers = { shoots, bloom, bees }
    }
    const { shoots, bloom, bees } = this.flowers
    const tall = part === 2 ? ease(1.6, 2.7, age) : 0
    bloom.visible = tall > 0
    if (bloom.visible) bloom.scale.set(1, tall, 1)
    shoots.visible = (part === 1 || part === 2) && tall < 1
    if (shoots.visible) {
      const turn = part === 2 ? ease(.1, 1.45, age) : 0
      for (let i = 0; i < 7; i++) {
        const x = at.x + HEADS[i][0], z = at.z + HEADS[i][1]
        const size = (1-tall) * (2.3 + 1.5*turn) * (part === 1 ? ease(0, 1, age - .07*i) : 1)
        this.e.set(-.18, mix(i*1.94-5.5, .43, turn), mix(i%2 ? -.38 : .38, .1, turn), 'YXZ')
        shoots.setMatrixAt(i, this.m.compose(this.v.set(x, this.ground(x,z), z), this.q.setFromEuler(this.e), this.s.setScalar(Math.max(.01,size))))
      }
      shoots.instanceMatrix.needsUpdate = true
    }
    const awake = part === 3 && (age < 7 || (dark < .55 && rain < .28))
    for (const m of bees) m.visible = awake
    if (!awake) return
    const clock = this.calm ? 0 : now
    for (let i = 0; i < n; i++) {
      const arrival = ease(0, 3.5, age - .26*i), a = clock*.87 + i*6.28/n
      const x = mix(-10.2, at.x + Math.sin(a)*1.38, arrival)
      const z = at.z + Math.cos(a)*1.16
      const h = this.ground(x,z) + 1.77 + Math.sin(a*4.2)*.28 + Math.sin(Math.PI*arrival)*1.9
      this.v.set(x,h,z)
      for (let j = 0; j < bees.length; j++) {
        const flap = j ? (j===1 ? -1 : 1) * Math.sin(clock*41+i)*.46 : 0
        this.e.set(.15, Math.PI*.5 + a*arrival, flap, 'YXZ')
        bees[j].setMatrixAt(i, this.m.compose(this.v, this.q.setFromEuler(this.e), this.s.setScalar(1.45)))
      }
    }
    for (const m of bees) m.instanceMatrix.needsUpdate = true
  }
  private kitesUp(g: Glen, place: (id: number) => { x: number; y: number; z: number; shown: boolean } | undefined, now: number, wind: THREE.Vector3, launch?: { who: number; t: number }) {
    let n = 0
    for (const f of g.folk) {
      if (n >= 6) break
      const waiting = !!g.corners && f.act === 'wish' && g.wishes.some(w => w.id === f.wish && w.def === 'kite')
      if (!waiting && f.act !== 'kite' || f.way.length) continue
      const p = place(f.id)
      if (!p?.shown) continue
      const lift = waiting ? 0 : launch?.who === f.id ? ease(0, 2.4, launch.t) : 1
      const own = f.id * 1.7
      const x = p.x + mix(1.35, wind.x * 3.6 + Math.sin(now * .6 + own) * 1.3, lift)
      const z = p.z + mix(.1, wind.y * 2.2 + Math.cos(now * .5 + own) * .7, lift)
      const y = mix(this.ground(x, z) + .6, p.y + 6.6 + Math.sin(now * .9 + own) * .5, lift)
      this.e.set(mix(-69, -24, lift) * D, 12 * D * Math.sin(now * .7 + own), 18 * D * Math.sin(now * 1.1 + own), 'YXZ')
      this.kites.setMatrixAt(n, this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e), this.s.setScalar(1.6)))
      this.kites.setColorAt(n++, TAILS[f.id % TAILS.length])
      if (this.used < this.strands.length) this.strands[this.used++].lay({ x: p.x + .12, y: p.y + .85, z: p.z + .1 }, { x, y: y - .1, z }, STRING, -.3, 1.1, .8, own)
    }
    this.kites.count = n; if (n) { this.kites.instanceMatrix.needsUpdate = true; if (this.kites.instanceColor) this.kites.instanceColor.needsUpdate = true }
    for (let i = this.used; i < this.strands.length; i++) this.strands[i].mesh.visible = false
  }
  dispose() {
    if (this.flowers) for (const m of [this.flowers.shoots, ...this.flowers.bees]) m.dispose()
    this.motes.dispose(); for (const p of [this.sky, ...this.pours]) p.dispose(); this.strandShape.dispose(); this.cone.dispose(); for (const s of [...this.strands, this.aimStrand, ...this.rays]) (s.mesh.material as THREE.Material).dispose(); for (const m of [this.bow, this.aimRing]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } this.kites.dispose(); this.lanterns.dispose(); this.boats.dispose(); this.balloons.dispose(); this.stuff.dispose()
  }
}
const HEADS = [[1.25,0],[.88,-.88],[-.88,-.88],[-.95,.8],[0,-1.25],[-1.25,0],[.95,.8]] as const
