// Everything that flashes, flies apart or glows: sprites, marks on the ground, ribbons of light and the bars over big targets.
// Each family is one draw call. Sprites are premultiplied, so smoke and light share a single batch.
import * as THREE from 'three'
import { Batch, square } from './batch'
import { clamp } from './rng'

/** Sprite shapes; the shader looks at the number. */
export const PUFF = 0, STAR = 1, STREAK = 2, HALO = 3, CHIP = 4, FLAME = 5, DOT = 6, CROSS = 7
/** Marks on the ground. */
export const SHOCK = 0, GLOW = 1, FIRE = 2, STORM = 3, RANGE = 4, PLOT = 5, FROST = 6, RAYS = 7, CHEVRON = 8, SPOT = 9, DANGER = 10

const SPRITE_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
varying vec2 vUv; varying vec4 vTint; varying vec4 vKind;
void main() {
  vUv = position.xy; vTint = iB; vKind = iC;
  vec2 q = position.xy * vec2(iC.z, 1.0) * iA.w;
  float c = cos(iC.y), s = sin(iC.y);
  vec4 m = viewMatrix * vec4(iA.xyz, 1.0);
  vec2 o = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  m.xy += o;
  gl_Position = projectionMatrix * m;
  // A cloud rests on the ground instead of being cut off by it: in depth alone, its lower edge comes forward along the ground.
  vec3 up = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
  vec4 fore = projectionMatrix * vec4(m.xy, min(m.z + max(0.0, -o.y) * up.y / max(up.z, 0.3), -0.5), 1.0);
  gl_Position.z = fore.z / fore.w * gl_Position.w;
}`
const SPRITE_FRAG = /* glsl */`
varying vec2 vUv; varying vec4 vTint; varying vec4 vKind;
void main() {
  float k = vKind.x, d = length(vUv), a = 0.0; vec3 c = vTint.rgb;
  if (k < 0.5) {
    // A cartoon cloud: three overlapping balls, lit from above.
    float b = min(min(length(vUv - vec2(-0.32, -0.12)) - 0.52, length(vUv - vec2(0.36, -0.2)) - 0.46), length(vUv - vec2(0.02, 0.26)) - 0.56);
    a = smoothstep(0.06, -0.1, b);
    c *= 0.82 + 0.24 * smoothstep(-0.6, 0.6, vUv.y + vUv.x * 0.3);
  } else if (k < 1.5) {
    float t = atan(vUv.y, vUv.x), spikes = 0.42 + 0.5 * pow(abs(cos(t * 2.0)), 5.0) + 0.2 * pow(abs(sin(t * 2.0)), 9.0);
    a = smoothstep(spikes, spikes * 0.45, d);
    c = mix(c, vec3(1.0), smoothstep(0.4, 0.05, d));
  } else if (k < 2.5) { a = smoothstep(1.0, 0.0, abs(vUv.y)) * smoothstep(1.0, 0.25, abs(vUv.x)); c = mix(c, vec3(1.0), a * a * 0.55); }
  else if (k < 3.5) { a = smoothstep(1.0, 0.86, d) * smoothstep(0.6, 0.84, d); }
  else if (k < 4.5) { a = step(abs(vUv.x) + abs(vUv.y) * 0.72, 0.62); c *= 0.8 + 0.35 * step(0.0, vUv.x + vUv.y); }
  else if (k < 5.5) {
    vec2 q = vUv; q.x *= 1.35 + q.y * 0.75;
    float e = length(q * vec2(1.0, 0.86) + vec2(0.0, 0.1));
    a = smoothstep(0.9, 0.62, e);
    c = mix(c, vec3(1.0, 0.93, 0.55), smoothstep(0.62, 0.1, e + max(0.0, vUv.y) * 0.4));
  } else if (k < 6.5) { a = smoothstep(1.0, 0.1, d); a *= a; c = mix(c, vec3(1.0), smoothstep(0.35, 0.0, d) * 0.8); }
  else { a = step(min(abs(vUv.x), abs(vUv.y)), 0.26) * step(max(abs(vUv.x), abs(vUv.y)), 0.9); }
  a *= vTint.a;
  if (a < 0.004) discard;
  // Light has to hide a part of what lies behind it, or it would lose its colour on snow and pale stone.
  gl_FragColor = vec4(c * a, a * (1.0 - vKind.w * 0.45));
}`

const MARK_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
varying vec2 vUv; varying vec4 vTint; varying vec4 vKind; varying vec2 vAt; varying float vR;
void main() {
  vUv = position.xy; vTint = iB; vKind = iC; vR = iA.w;
  float c = cos(iC.z), s = sin(iC.z);
  vec2 q = vec2(c * position.x + s * position.y, c * position.y - s * position.x) * iA.w;
  vec3 w = iA.xyz + vec3(q.x, 0.0, q.y);
  vAt = w.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`
const MARK_FRAG = /* glsl */`
uniform float uTime;
varying vec2 vUv; varying vec4 vTint; varying vec4 vKind; varying vec2 vAt; varying float vR;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float k = vKind.x, t = vKind.y, d = length(vUv), a = 0.0, add = vKind.w; vec3 c = vTint.rgb;
  if (d > 1.0 && (k < 4.5 || k > 5.5) && k < 7.5) discard;
  if (k < 0.5) { float w = 0.34 * (1.0 - t) + 0.03; a = smoothstep(1.0, 0.97, d) * smoothstep(1.0 - w, 1.0, d); }
  else if (k < 1.5) { a = smoothstep(1.0, 0.0, d); a *= a; }
  else if (k < 2.5) {
    float n = soft(vAt * 1.7 + vec2(0.0, -uTime * 1.3)) * 0.6 + soft(vAt * 4.1 + vec2(uTime * 0.9, -uTime * 2.0)) * 0.4;
    float e = smoothstep(1.0, 0.55, d + (n - 0.5) * 0.55);
    c = mix(vec3(0.78, 0.13, 0.05), mix(vec3(1.0, 0.5, 0.1), vec3(1.0, 0.9, 0.45), smoothstep(0.58, 0.74, n)), smoothstep(0.36, 0.56, n));
    a = e * (0.35 + 0.65 * smoothstep(0.3, 0.5, n));
  } else if (k < 3.5) {
    float spin = atan(vUv.y, vUv.x) + uTime * 1.6 + d * 4.0;
    a = smoothstep(1.0, 0.8, d) * (0.24 + 0.4 * smoothstep(0.35, 0.95, sin(spin * 3.0) * 0.5 + 0.5) + 0.5 * smoothstep(0.86, 0.93, d) * smoothstep(1.0, 0.96, d));
  } else if (k < 4.5) {
    float line = 0.09 / vR, dash = step(0.35, fract(atan(vUv.y, vUv.x) * floor(vR * 2.2) / 6.2832 - uTime * 0.25));
    a = max(smoothstep(1.0 - line * 2.4, 1.0 - line, d) * smoothstep(1.0, 1.0 - line * 0.6, d) * (0.4 + 0.6 * dash), 0.1 * smoothstep(0.55, 1.0, d));
  } else if (k < 5.5) {
    // The plot of a building, with rounded corners and a soft fill.
    vec2 q = abs(vUv) - 0.78; float e = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.2, line = 0.1 / vR;
    a = max(smoothstep(line, 0.0, abs(e + line)), step(e, 0.0) * (0.26 + 0.1 * step(0.5, fract((vAt.x + vAt.y) * 0.7 - uTime * 0.6))));
  } else if (k < 6.5) {
    float s = atan(vUv.y, vUv.x), ice = abs(fract(s * 1.9099 + 0.12 * sin(d * 22.0)) - 0.5) * 2.0;
    a = smoothstep(1.0, 0.9, d) * smoothstep(t - 0.75, t, d) * (0.35 + 0.65 * smoothstep(0.55, 0.95, ice)) * step(d, t + 0.02);
    a += smoothstep(0.07, 0.0, abs(d - t)) * 0.9;
  } else if (k < 7.5) {
    float s = atan(vUv.y, vUv.x), ray = smoothstep(0.2, 0.95, sin(s * 12.0 + uTime) * 0.5 + 0.5);
    a = (smoothstep(1.0, 0.0, d) * (0.3 + 0.7 * ray) * 0.6 + smoothstep(0.06, 0.0, abs(d - t)) * 0.9) * step(d, t + 0.05);
  } else if (k < 8.5) {
    float y = vUv.y * 0.9 + abs(vUv.x) * 0.72 - 0.2;
    a = smoothstep(0.3, 0.2, abs(y)) * smoothstep(0.86, 0.74, abs(vUv.x));
  } else if (k < 9.5) { float w = 0.13; a = smoothstep(1.0, 0.95, d) * smoothstep(1.0 - w, 1.0 - w + 0.05, d) + 0.16 * step(d, 1.0 - w); }
  else {
    // A blow is about to land here: the disc fills from the middle, and when the red reaches the rim it is too late.
    float w = 0.16 / vR, full = 1.0 - w, stripe = step(0.45, fract(atan(vUv.y, vUv.x) * floor(vR * 3.0 + 3.0) / 6.2832 + uTime * 0.3)), edge = smoothstep(0.12, 0.0, abs(d - t * full));
    a = smoothstep(1.0, 1.0 - w * 0.25, d) * smoothstep(full - w * 0.2, full, d) * (0.5 + 0.5 * stripe) + 0.17 * step(d, full) + 0.3 * step(d, t * full) + 0.45 * edge * step(d, full);
    c = mix(c, vec3(1.0, 0.85, 0.45), edge * 0.55);
  }
  a *= vTint.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(c * a, a * (1.0 - add * 0.5));
}`

const RIBBON_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;
varying vec2 vUv; varying vec4 vTint; varying vec3 vHot;
void main() {
  vec4 a = viewMatrix * vec4(iA.xyz, 1.0), b = viewMatrix * vec4(iB.xyz, 1.0);
  vec3 dir = b.xyz - a.xyz; float len = max(length(dir), 1e-4); dir /= len;
  vec3 side = normalize(cross(dir, normalize(a.xyz + b.xyz)));
  // Full ends are rounded off; where the ribbon goes on in a thinner piece nothing may stick out.
  float s = position.x * 0.5 + 0.5, full = mix(iD.x, iD.y, s), w = iA.w * full;
  vec3 p = mix(a.xyz, b.xyz, s) + dir * position.x * w * 0.6 * step(0.999, full) + side * position.y * w;
  vUv = position.xy; vTint = iC; vHot = vec3(iB.w, full, iD.z);
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`
const RIBBON_FRAG = /* glsl */`
varying vec2 vUv; varying vec4 vTint; varying vec3 vHot;
void main() {
  float e = abs(vUv.y), glow = (1.0 - e) * (1.0 - e), core = smoothstep(0.42, 0.16, e) * vHot.x;
  float a = min(1.0, glow * 0.7 + core) * vTint.a * vHot.y;
  gl_FragColor = vec4(mix(vTint.rgb, vec3(1.0), core) * a, a * vHot.z);
}`

const BAR_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB;
varying vec2 vUv; varying vec4 vBar; varying float vAspect;
void main() {
  vUv = position.xy * 0.5 + 0.5; vBar = iB;
  vec4 m = viewMatrix * vec4(iA.xyz, 1.0);
  float h = 0.02 + 0.0026 * -m.z, w = max(iA.w, h * 5.0); vAspect = w / h;
  m.xy += position.xy * vec2(w, h);
  gl_Position = projectionMatrix * m;
}`
const BAR_FRAG = /* glsl */`
varying vec2 vUv; varying vec4 vBar; varying float vAspect;
void main() {
  vec2 q = abs(vUv - 0.5) * vec2(vAspect, 1.0) * 2.0 - vec2(vAspect - 1.0, 0.0);
  float e = length(max(q, 0.0));
  if (e > 1.0) discard;
  float edge = max(e, abs(vUv.y - 0.5) * 2.0);
  vec3 c = vUv.x < vBar.x ? vBar.yzw * (0.86 + 0.3 * step(0.52, vUv.y)) : vec3(0.13, 0.12, 0.18);
  if (edge > 0.66) c = vec3(0.07, 0.07, 0.11);
  gl_FragColor = vec4(c, 0.95);
}`

const hexes = new Map<string, [number, number, number]>()
/** Screen colour of a hex string, as three numbers. */
export function rgb(hex: string) {
  let v = hexes.get(hex)
  if (!v) { const n = parseInt(hex.slice(1), 16); hexes.set(hex, v = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]) }
  return v
}

const MAX = 4600
export interface Puff {
  life: number; size: number; grow?: number; vx?: number; vy?: number; vz?: number; g?: number; drag?: number; a?: number; add?: number; spin?: number; rot?: number
  /** Streaks point along their flight and are this many times longer than wide. */
  long?: number
}

export class Fx {
  readonly group = new THREE.Group()
  readonly time = { value: 0 }
  /** Share of the sprites to spawn; slow machines get fewer. */
  thrift = 1
  private quad = square()
  private mats: THREE.Material[] = []
  private sprites: Batch
  private marks: Batch
  private over: Batch
  /** Warnings of blows. They lie on the ground too, but no smoke may hide them. */
  private alarms: Batch
  private ribbons: Batch
  private barsBatch: Batch
  private n = 0
  private kind = new Uint8Array(MAX)
  private f = new Float32Array(MAX * 17)
  private lines: { a: number[]; w: number; c: readonly number[]; t: number; life: number; hot: number }[] = []
  private rings: { kind: number; x: number; y: number; z: number; r0: number; r1: number; c: readonly number[]; a: number; t: number; life: number; add: number; rot: number }[] = []
  /** Sine and cosine of the camera's pitch, to lay streaks along their flight. */
  sin = .8
  cos = .6

  constructor() {
    const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const
    const make = (vertexShader: string, fragmentShader: string, o: Partial<THREE.ShaderMaterialParameters> = {}) => {
      const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uTime: this.time }, side: THREE.DoubleSide, ...blend, ...o })
      this.mats.push(m)
      return m
    }
    const three = [['iA', 4], ['iB', 4], ['iC', 4]] as const
    this.marks = new Batch(this.quad, make(MARK_VERT, MARK_FRAG, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), three, 256)
    this.over = new Batch(this.quad, make(MARK_VERT, MARK_FRAG, { depthTest: false }), three, 32)
    this.sprites = new Batch(this.quad, make(SPRITE_VERT, SPRITE_FRAG), three, 2048)
    this.alarms = new Batch(this.quad, this.marks.mesh.material, three, 32)
    this.ribbons = new Batch(this.quad, make(RIBBON_VERT, RIBBON_FRAG), [...three, ['iD', 4]], 256)
    this.barsBatch = new Batch(this.quad, make(BAR_VERT, BAR_FRAG, { depthTest: false, blending: THREE.NormalBlending }), [['iA', 4], ['iB', 4]], 64)
    this.marks.mesh.renderOrder = 2; this.over.mesh.renderOrder = 3; this.alarms.mesh.renderOrder = 5.5; this.ribbons.mesh.renderOrder = 6; this.sprites.mesh.renderOrder = 7; this.barsBatch.mesh.renderOrder = 9
    this.group.add(this.marks.mesh, this.over.mesh, this.alarms.mesh, this.ribbons.mesh, this.sprites.mesh, this.barsBatch.mesh)
    this.open()
  }

  /** One sprite that lives on by itself. */
  puff(kind: number, x: number, y: number, z: number, c: readonly number[], o: Puff) {
    if (this.n >= MAX || (this.thrift < 1 && kind !== STAR && Math.random() > this.thrift)) return
    const i = this.n++, k = i * 17, f = this.f
    this.kind[i] = kind
    f[k] = x; f[k + 1] = y; f[k + 2] = z; f[k + 3] = o.vx ?? 0; f[k + 4] = o.vy ?? 0; f[k + 5] = o.vz ?? 0
    f[k + 6] = 0; f[k + 7] = o.life; f[k + 8] = o.size; f[k + 9] = o.grow ?? 0; f[k + 10] = c[0]; f[k + 11] = c[1]; f[k + 12] = c[2]
    f[k + 13] = o.a ?? 1; f[k + 14] = (o.g ?? 0) + (o.add ? 1000 : 0); f[k + 15] = o.drag ?? 0; f[k + 16] = o.long ? -o.long : o.rot ?? Math.random() * 6.28
    if (o.long) return
    // Spin shares a slot with rotation: whole turns are the angle, and it drifts with the sprite's age.
    this.spin[i] = o.spin ?? 0
  }
  private spin = new Float32Array(MAX)
  /** A ring or glow on the ground that grows from one radius to another. */
  ring(kind: number, x: number, z: number, r0: number, r1: number, c: readonly number[], life: number, a = 1, add = .4, y = .07) {
    if (this.rings.length < 260) this.rings.push({ kind, x, y, z, r0, r1, c, a, t: 0, life, add, rot: Math.random() * 6.28 })
  }
  /** A streak of light through a list of points. */
  line(pts: number[], w: number, c: readonly number[], life: number, hot = 1) { if (this.lines.length < 220) this.lines.push({ a: pts, w, c, t: 0, life, hot }) }

  /** Marks and bars are set out anew every frame, between `open` and `close`. */
  open() { this.marks.begin(); this.over.begin(); this.alarms.begin(); this.barsBatch.begin(); this.ribbons.begin() }
  mark(kind: number, x: number, z: number, r: number, c: readonly number[], a = 1, add = 0, t = 0, rot = 0, y = .06) { this.put(kind === DANGER ? this.alarms : this.marks, kind, x, y, z, r, c, a, add, t, rot) }
  /** Like a mark, but never hidden behind anything. */
  hint(kind: number, x: number, z: number, r: number, c: readonly number[], a = 1, t = 0, rot = 0) { this.put(this.over, kind, x, .08, z, r, c, a, 0, t, rot) }
  private put(b: Batch, kind: number, x: number, y: number, z: number, r: number, c: readonly number[], a: number, add: number, t: number, rot: number) {
    const k = b.next() * 4, [A, B, C] = b.data
    A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = r
    B[k] = c[0]; B[k + 1] = c[1]; B[k + 2] = c[2]; B[k + 3] = a
    C[k] = kind; C[k + 1] = t; C[k + 2] = rot; C[k + 3] = add
  }
  bar(x: number, y: number, z: number, w: number, share: number, c: readonly number[]) {
    const k = this.barsBatch.next() * 4, [A, B] = this.barsBatch.data
    A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = w; B[k] = clamp(share, 0, 1); B[k + 1] = c[0]; B[k + 2] = c[1]; B[k + 3] = c[2]
  }
  /**
   * One frame of a beam or a trail. A trail runs out towards its first end: `from` and `to` say how much is left of it at either
   * end. `cover` is how much it hides what lies behind: light has little, but needs some to keep its colour on snow and stone.
   */
  beam(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number, c: readonly number[], a: number, hot = 1, from = 1, to = 1, cover = .85) {
    const k = this.ribbons.next() * 4, [A, B, C, D] = this.ribbons.data
    A[k] = x0; A[k + 1] = y0; A[k + 2] = z0; A[k + 3] = w
    B[k] = x1; B[k + 1] = y1; B[k + 2] = z1; B[k + 3] = hot
    C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2]; C[k + 3] = a
    D[k] = from; D[k + 1] = to; D[k + 2] = cover
  }
  /** The tail of something in flight, bent the way it flew: `at` tells where it was at each moment, from `u0` until now, `u1`. */
  tail(at: (u: number) => readonly [number, number, number], u0: number, u1: number, w: number, hot: readonly number[], cool: readonly number[], a = 1, core = .6, cover = .85) {
    const n = 7
    let p = at(u0)
    for (let i = 0; i < n; i++) {
      const q = at(u0 + (u1 - u0) * (i + 1) / n), k = (i + .5) / n
      this.beam(p[0], p[1], p[2], q[0], q[1], q[2], w, [cool[0] + (hot[0] - cool[0]) * k, cool[1] + (hot[1] - cool[1]) * k, cool[2] + (hot[2] - cool[2]) * k], a, core * k, i / n, (i + 1) / n, cover)
      p = q
    }
  }

  close(dt: number) {
    this.time.value += dt
    const { rings, lines } = this
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]
      if ((r.t += dt) >= r.life) { rings[i] = rings[rings.length - 1]; rings.pop(); continue }
      const u = r.t / r.life, e = 1 - (1 - u) ** 3
      const grown = r.kind === FROST || r.kind === RAYS
      this.mark(r.kind, r.x, r.z, grown ? r.r1 : r.r0 + (r.r1 - r.r0) * e, r.c, r.a * (1 - u * u), r.add, grown ? e : u, r.rot, r.y)
    }
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i]
      if ((l.t += dt) >= l.life) { lines[i] = lines[lines.length - 1]; lines.pop(); continue }
      const u = l.t / l.life, a = l.a
      for (let k = 0; k + 5 < a.length; k += 3) this.beam(a[k], a[k + 1], a[k + 2], a[k + 3], a[k + 4], a[k + 5], l.w * (1 - u * .5), l.c, 1 - u * u, l.hot)
    }
    this.marks.end(); this.over.end(); this.alarms.end(); this.ribbons.end(); this.barsBatch.end()
    this.drift(dt)
  }

  private drift(dt: number) {
    const { f, kind, spin, sprites } = this
    sprites.begin()
    for (let i = 0; i < this.n; i++) {
      const k = i * 17
      if ((f[k + 6] += dt) >= f[k + 7]) {
        const j = --this.n, m = j * 17
        f.copyWithin(k, m, m + 17); kind[i] = kind[j]; spin[i] = spin[j]
        i--
        continue
      }
      const add = f[k + 14] > 500 ? 1 : 0, g = f[k + 14] - add * 1000, slow = Math.max(0, 1 - f[k + 15] * dt)
      f[k + 4] -= g * dt
      f[k + 3] *= slow; f[k + 4] *= slow; f[k + 5] *= slow
      f[k] += f[k + 3] * dt; f[k + 1] += f[k + 4] * dt; f[k + 2] += f[k + 5] * dt
      if (f[k + 1] < .05 && g > 0) { f[k + 1] = .05; f[k + 4] *= -.35; f[k + 3] *= .6; f[k + 5] *= .6 }
      const u = f[k + 6] / f[k + 7], size = (f[k + 8] + f[k + 9] * (1 - (1 - u) ** 2)) * (kind[i] === PUFF ? 1 - u * u * u * .6 : kind[i] === FLAME ? 1 - u * .75 : 1)
      const fade = kind[i] === PUFF ? 1 - u * u : kind[i] === CHIP || kind[i] === CROSS ? (u > .7 ? (1 - u) / .3 : 1) : 1 - u
      const q = sprites.next() * 4, [A, B, C] = sprites.data, long = f[k + 16] < 0 && kind[i] === STREAK ? -f[k + 16] : 1
      A[q] = f[k]; A[q + 1] = f[k + 1]; A[q + 2] = f[k + 2]; A[q + 3] = size
      B[q] = f[k + 10]; B[q + 1] = f[k + 11]; B[q + 2] = f[k + 12]; B[q + 3] = f[k + 13] * fade
      C[q] = kind[i]
      C[q + 1] = kind[i] === STREAK ? Math.atan2(f[k + 4] * this.cos - f[k + 5] * this.sin, f[k + 3]) : f[k + 16] + spin[i] * f[k + 6]
      C[q + 2] = long; C[q + 3] = add
    }
    sprites.end()
  }
  get count() { return this.n }
  clear() { this.n = 0; this.lines = []; this.rings = [] }
  dispose() { for (const b of [this.marks, this.over, this.alarms, this.ribbons, this.sprites, this.barsBatch]) b.dispose(); for (const m of this.mats) m.dispose(); this.quad.dispose() }
}
