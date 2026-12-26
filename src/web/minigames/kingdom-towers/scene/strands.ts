// Everything long and thin: the sweep of a blade, the tail of an arrow, lightning, beams, ropes and chains. They are laid out anew
// in every frame, for they hang on hands and points that move.
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { COMMON, type Daylight, VIVID } from './light'

export type Rgb = readonly [number, number, number]
/** What a strand is made of. */
export const EDGE = 0, LIGHTLINE = 1, SMOKY = 2, BURNING = 3, ARCANE = 4, WINDY = 5, BOLT = 6, BEAM = 7, TETHER = 8, ROPE = 9, CHAIN = 10, WATER = 11, TOXIN = 12, WEB = 13
const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 tone; in vec4 run; uniform mat4 viewProjection; out vec4 vTone; out vec4 vRun; out vec3 vWorld; void main() { vTone = tone; vRun = run; vWorld = position; gl_Position = viewProjection * vec4(position, 1.); }`
const FRAGMENT = COMMON + VIVID + /* glsl */`
in vec4 vTone; in vec4 vRun; in vec3 vWorld; uniform sampler2D uGrain; uniform sampler2D uCells; layout(location = 0) out vec4 outColor;
void main() {
  float u = clamp(vRun.x, 0., 1.), v = clamp(vRun.y, -1., 1.), w = abs(v), kind = floor(vRun.z + .5), seed = fract(vRun.w), long_ = floor(vRun.w) * .05, power = vTone.a, glow = 0., cover = 0.; vec3 c = vTone.rgb;
  // u runs from the old end to the new one, v from one side to the other.
  if (kind < .5) { float streak = texture(uCells, vec2(v * .22 + seed, u * .12)).a, rim = smoothstep(.55, 1., v), body = smoothstep(-1., .9, v); glow = u * u * (body * .5 * (.45 + .9 * streak) + rim * 1.5 + smoothstep(.93, 1., u) * body * .9); c = mix(c, vec3(1.15), rim * .55 * u); cover = glow * .25; }
  else if (kind < 1.5) { glow = pow(1. - w, 1.6) * u * u * 1.5; c = mix(c, vec3(1.1), smoothstep(.4, .0, w) * u * .6); }
  else if (kind < 2.5) { float n = texture(uGrain, vec2(v * .16 + seed, long_ * u * .16 - uTime * .14)).r; float a = smoothstep(1., .2, w + (n - .5) * 1.1) * u * (1. - u * .4) * power; outColor = vec4(finished(c * (uSkyColor * .55 + uSunColor * .3)) * a, a); return; }
  else if (kind < 3.5) { float n = texture(uGrain, vec2(v * .2 + seed, long_ * u * .2 - uTime * .55)).r, heat = u * 1.25 - w * .75 + (n - .5) * 1.5; vec3 f = mix(vec3(.75, .1, .02), vec3(1.5, .55, .08), smoothstep(.15, .55, heat)); f = mix(f, vec3(2., 1.5, .7), smoothstep(.6, 1., heat)); glow = smoothstep(.02, .4, heat) * 1.2; c = f; }
  else if (kind < 4.5) { float n = texture(uGrain, vec2(v * .3 + seed, long_ * u * .3 - uTime * .4)).r, wave = smoothstep(.22, .0, abs(v - sin(u * 14. - uTime * 11.) * .55 * (1. - u * .4))) + smoothstep(.22, .0, abs(v + sin(u * 14. - uTime * 11.) * .55 * (1. - u * .4))); glow = (pow(1. - w, 2.) * (.5 + n * .8) + wave * .7) * u * 1.1; c = mix(c, vec3(1.1), smoothstep(.3, .0, w) * u * .5); }
  else if (kind < 5.5) { float s = texture(uCells, vec2(v * .5 + seed, long_ * u * .05 - uTime * .5)).a; glow = smoothstep(1., .5, w) * smoothstep(.52, .8, s) * u * (1. - u * .5) * 1.1; cover = glow * .3; }
  else if (kind < 6.5) { float f = .55 + .45 * step(.2, hash(floor(uTime * 24.) + seed * 71.)); glow = (smoothstep(.24, .05, w) * 2.6 + pow(1. - w, 2.6) * .75) * f; c = mix(c, vec3(1.3), smoothstep(.22, .04, w) * .85); }
  else if (kind < 7.5) { float n = texture(uGrain, vec2(v * .1 + seed, long_ * u * .12 - uTime * 1.3)).r; glow = smoothstep(.34, .1, w) * 1.9 * (.75 + n * .5) + pow(1. - w, 2.4) * .65; c = mix(c, vec3(1.2), smoothstep(.28, .06, w) * .75); glow *= smoothstep(0., .02, u) * smoothstep(1., .97, u); }
  else if (kind < 8.5) { float bead = smoothstep(.3, .9, sin(long_ * u * 4.4 - uTime * 10.)); glow = pow(1. - w, 2.) * .5 + smoothstep(.5, .1, w) * bead * 1.5; }
  else if (kind < 9.5) { float twist = .62 + .38 * sin((long_ * u * 26. + v * 1.6)); float a = smoothstep(1., .85, w); outColor = vec4(finished(c * twist * (1.1 - w * .6) * (uSkyColor * .7 + uSunColor * .4)) * a, a); return; }
  else if (kind < 10.5) { float s = long_ * u * 5.2, odd = step(.5, fract(s * .5)), f = abs(fract(s) - .5) * 2., ring = odd > .5 ? smoothstep(.34, .22, w) * smoothstep(1., .9, f) : smoothstep(1., .86, max(w, f * .96)) * smoothstep(.28, .42, max(w * .92, f * .8)); if (ring < .05) discard; outColor = vec4(finished(c * (.55 + .8 * smoothstep(.7, -.3, v)) * (uSkyColor * .8 + uSunColor * .5) + c * power * .3) * ring, ring); return; }
  else if (kind < 11.5) { float n = texture(uGrain, vec2(v * .2 + seed, long_ * u * .2 - uTime * .9)).r, a = smoothstep(1., .5, w + (n - .5) * .7) * .8 * power; outColor = vec4(finished(mix(c, vec3(1.), smoothstep(.55, .75, n) * .6) * (uSkyColor + uSunColor * .4)) * a, a); return; }
  else if (kind < 12.5) { float n = texture(uGrain, vec2(v * .25 + seed, long_ * u * .25 - uTime * .35)).r, a = smoothstep(1., .3, w + (n - .5)) * u * .75 * power; outColor = vec4(finished(c * (.5 + n) * (uSkyColor * .7 + uSunColor * .4) + c * .25 * smoothstep(.6, .75, n)) * a, a); return; }
  else { float a = smoothstep(.9, .5, w) * .85 * power; outColor = vec4(finished(c * (uSkyColor + uSunColor * .3)) * a, a); return; }
  // On snow and sand, light added to light is lost: there a glow covers what lies below and keeps to its own colour.
  glow *= power; if (cover == 0.) cover = glow * .35; c = vivid(c); outColor = vec4(finished(c * glow), min(.9, cover * (1. + 1.8 * uAir.z)));
}`
const WIDTH = 11
export class Strands {
  private readonly mesh: Mesh; private readonly material: ShaderMaterial; private readonly buffer: Buffer; private readonly data: Float32Array; private readonly engine: Engine
  private readonly index: Uint32Array; private readonly room: number; private n = 0; private i = 0; private ex = 0; private ey = 0; private ez = 0
  constructor(scene: Scene, light: Daylight) {
    const room = this.room = [3000, 6000, 12000, 18000][light.quality], engine = this.engine = scene.getEngine() as Engine; this.data = new Float32Array(room * WIDTH); this.index = new Uint32Array(room * 3)
    const mesh = this.mesh = new Mesh('strands', scene), buffer = this.buffer = new Buffer(engine, this.data, true, WIDTH)
    mesh.setVerticesBuffer(buffer.createVertexBuffer('position', 0, 3, WIDTH)); mesh.setVerticesBuffer(buffer.createVertexBuffer('tone', 3, 4, WIDTH)); mesh.setVerticesBuffer(buffer.createVertexBuffer('run', 7, 4, WIDTH)); mesh.setIndices(this.index, room, true);
    this.material = light.material(scene, 'strands', VERTEX, FRAGMENT, { attributes: ['tone', 'run'], lit: false, mixed: true, both: true, samplers: ['uGrain', 'uCells'] }); this.material.setTexture('uGrain', light.grain!).setTexture('uCells', light.cells!)
    mesh.material = this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false; mesh.alphaIndex = 55; mesh.setEnabled(false)
  }
  begin(eye: { x: number; y: number; z: number }) { this.n = this.i = 0; this.ex = eye.x; this.ey = eye.y; this.ez = eye.z }
  private vertex(x: number, y: number, z: number, c: Rgb, power: number, u: number, v: number, kind: number, own: number) { const { data } = this, q = this.n++ * WIDTH; data[q] = x; data[q + 1] = y; data[q + 2] = z; data[q + 3] = c[0]; data[q + 4] = c[1]; data[q + 5] = c[2]; data[q + 6] = power; data[q + 7] = u; data[q + 8] = v; data[q + 9] = kind; data[q + 10] = own }
  private join(at: number) { const { index } = this; index[this.i++] = at; index[this.i++] = at + 1; index[this.i++] = at + 2; index[this.i++] = at + 1; index[this.i++] = at + 3; index[this.i++] = at + 2 }
  /** The surface between two lines that run side by side: the foot and the tip of a blade, old to new. Six numbers a step. */
  sweep(pairs: ArrayLike<number>, steps: number, color: Rgb, power: number, kind = EDGE, seed = .3) {
    if (steps < 2 || this.n + steps * 2 > this.room) return
    for (let k = 0; k < steps; k++) { const q = k * 6, at = this.n, u = k / (steps - 1); this.vertex(pairs[q], pairs[q + 1], pairs[q + 2], color, power, u, -1, kind, seed); this.vertex(pairs[q + 3], pairs[q + 4], pairs[q + 5], color, power, u, 1, kind, seed); if (k < steps - 1) this.join(at) }
  }
  /** A line that turns its flat side to the eye. Three numbers a step, old to new; `w0` and `w1` are how wide it is at either end. */
  line(points: ArrayLike<number>, steps: number, w0: number, w1: number, color: Rgb, power: number, kind = LIGHTLINE, seed = .3) {
    if (steps < 2 || this.n + steps * 2 > this.room) return
    let long = 0; for (let k = 1; k < steps; k++) long += Math.hypot(points[k * 3] - points[k * 3 - 3], points[k * 3 + 1] - points[k * 3 - 2], points[k * 3 + 2] - points[k * 3 - 1]); const own = Math.min(4000, Math.floor(long * 20)) + seed % 1
    for (let k = 0; k < steps; k++) {
      const q = k * 3, a = Math.max(0, k - 1) * 3, b = Math.min(steps - 1, k + 1) * 3, dx = points[b] - points[a], dy = points[b + 1] - points[a + 1], dz = points[b + 2] - points[a + 2], x = points[q], y = points[q + 1], z = points[q + 2], tx = this.ex - x, ty = this.ey - y, tz = this.ez - z
      let sx = dy * tz - dz * ty, sy = dz * tx - dx * tz, sz = dx * ty - dy * tx; const l = Math.hypot(sx, sy, sz) || 1, u = k / (steps - 1), w = (w0 + (w1 - w0) * u) / l; sx *= w; sy *= w; sz *= w; const at = this.n
      this.vertex(x - sx, y - sy, z - sz, color, power, u, -1, kind, own); this.vertex(x + sx, y + sy, z + sz, color, power, u, 1, kind, own); if (k < steps - 1) this.join(at)
    }
  }
  private readonly way = new Float32Array(96)
  /** Lightning between two spots. It jumps to another way many times a second. */
  bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, wide: number, color: Rgb, power: number, now: number, seed = 0, jag = 1, forks = 1) {
    const { way } = this, far = Math.hypot(bx - ax, by - ay, bz - az), steps = Math.max(5, Math.min(18, Math.round(far * 2.2) + 4)), roll = Math.floor(now * 22) * 7.31 + seed * 91.7, rnd = (k: number) => { const s = Math.sin((k + roll) * 12.9898) * 43758.5453; return s - Math.floor(s) - .5 }
    for (let k = 0; k < steps; k++) { const t = k / (steps - 1), arch = Math.sin(t * Math.PI), j = arch * jag * Math.min(1.7, far * .19 + .12); way[k * 3] = ax + (bx - ax) * t + rnd(k * 3) * j; way[k * 3 + 1] = ay + (by - ay) * t + rnd(k * 3 + 1) * j + arch * far * .03; way[k * 3 + 2] = az + (bz - az) * t + rnd(k * 3 + 2) * j }
    const points = way.slice(0, steps * 3); this.line(points, steps, wide, wide * .8, color, power, BOLT, seed)
    for (let f = 0; f < forks; f++) { const k = 1 + Math.floor((rnd(90 + f) + .5) * (steps - 2)), x = points[k * 3], y = points[k * 3 + 1], z = points[k * 3 + 2], l = far * .22 + .2, a = rnd(70 + f) * 6.28, twig = new Float32Array(12); for (let q = 0; q < 4; q++) { twig[q * 3] = x + Math.cos(a) * l * q / 3 + rnd(50 + q + f * 9) * .2; twig[q * 3 + 1] = y - l * .5 * q / 3 + rnd(40 + q + f * 9) * .2; twig[q * 3 + 2] = z + Math.sin(a) * l * q / 3 + rnd(30 + q + f * 9) * .2 } this.line(twig, 4, wide * .5, wide * .08, color, power * .7, BOLT, seed + .1) }
  }
  /** Something stretched between two spots. */
  span(ax: number, ay: number, az: number, bx: number, by: number, bz: number, wide: number, color: Rgb, power: number, kind = BEAM, sag = 0, seed = .3) {
    const { way } = this, steps = sag ? 12 : kind === BEAM ? 5 : 8; for (let k = 0; k < steps; k++) { const t = k / (steps - 1); way[k * 3] = ax + (bx - ax) * t; way[k * 3 + 1] = ay + (by - ay) * t - sag * 4 * t * (1 - t); way[k * 3 + 2] = az + (bz - az) * t } this.line(way, steps, wide, wide, color, power, kind, seed)
  }
  end() {
    const { mesh, engine } = this, any = this.i > 0; if (mesh.isEnabled(false) !== any) mesh.setEnabled(any); if (!any) return
    engine.updateDynamicVertexBuffer(this.buffer.getBuffer()!, this.data, 0, this.n * WIDTH * 4); engine.updateDynamicIndexBuffer((mesh.geometry as unknown as { _indexBuffer: Parameters<Engine['updateDynamicIndexBuffer']>[0] })._indexBuffer, this.index, 0)
    const sub = mesh.subMeshes[0]; sub.indexCount = this.i; sub.verticesCount = this.n;
  }
  dispose() { this.mesh.dispose(false, true) }
}

/** Remembers where a line has been: the way of a blade, or the tail of something that flies. */
export class Track {
  private readonly at: Float32Array; private readonly when: Float32Array; private head = 0; private used = 0; private readonly out: Float32Array
  constructor(private readonly width: 3 | 6, private readonly room = 14) { this.at = new Float32Array(room * width); this.when = new Float32Array(room); this.out = new Float32Array(room * 3 * width) }
  add(now: number, ...v: number[]) { this.at.set(v, this.head * this.width); this.when[this.head] = now; this.head = (this.head + 1) % this.room; if (this.used < this.room) this.used++ }
  clear() { this.used = 0 }
  /** Everything younger than `long`, oldest first, rounded off. Returns the numbers and how many steps they are. */
  recent(now: number, long: number): [Float32Array, number] {
    const { width: w, room, at, out } = this; let n = 0; for (let k = 0; k < this.used; k++) if (now - this.when[(this.head - 1 - k + room) % room] <= long) n = k + 1; else break
    if (n < 2) return [out, 0]
    const p = (k: number) => (this.head - n + Math.max(0, Math.min(n - 1, k)) + room * 2) % room * w, fine = 3; let m = 0
    for (let k = 0; k < n - 1; k++) for (let f = 0; f < (k === n - 2 ? fine + 1 : fine); f++) { const t = f / fine, a = p(k - 1), b = p(k), c = p(k + 1), d = p(k + 2); if ((m + 1) * w > out.length) break; for (let q = 0; q < w; q++) { const p0 = at[a + q], p1 = at[b + q], p2 = at[c + q], p3 = at[d + q]; out[m * w + q] = .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t) } m++ }
    return [out, m]
  }
}
