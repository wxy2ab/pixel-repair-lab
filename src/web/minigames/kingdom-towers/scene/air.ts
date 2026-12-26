// What the air is full of: pollen and leaves, sand, snow, rain and the rings it leaves in puddles, sparks from below, and the
// veils of a northern light. Nobody keeps account of any of it: every speck knows from the clock alone where it is. Mist lies in the light
// itself (`hazy`).
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import type { Weather } from '../../hero-towers/types'
import { ink } from './fx'
import { COMMON, type Daylight } from './light'

const DOT = 0, SNOW = 1, LEAF = 2, RAIN = 3, SPARKLE = 4, SAND = 5, SPLASH = 6, VEIL = 7
const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec4 uBox; uniform vec4 uLand; out vec2 vP; out vec4 vTone; flat out vec2 vMore; out vec3 vWorld;
void main() {
  // world0 a seed for every axis, size; world1 colour, strength; world2 how it drifts, how far it sways; world3 shape, how often it blinks, how long, its own number
  float shape = world3.x, seed = world3.w, reach = uBox.z, size = world0.w, a = world1.a; vec3 way = world2.xyz, p; way.xz *= .5 + uWind.z * .5; vP = position.xy; vMore = vec2(shape, seed);
  vec2 lies = world0.xz * reach * 2.;
  if (shape == 6.) { float t = uTime * 1.7 + seed * 7., cell = floor(t); lies = vec2(hash(cell * 1.7 + seed * 91.), hash(cell * 2.3 + seed * 37.)) * reach * 2.; float k = fract(t); size *= .25 + k; a *= 1. - k; way = vec3(0); }
  p.xz = uBox.xy + mod(lies + way.xz * uTime - uBox.xy + reach, reach * 2.) - reach;
  float high = uBox.w, low = .04; p.y = low + mod(world0.y * high + way.y * uTime, high);
  p.xz += vec2(sin(uTime * 1.7 + seed * 40.), cos(uTime * 1.3 + seed * 63.)) * world2.w;
  vec2 rim = abs(p.xz - uBox.xy) / reach; a *= smoothstep(1., .82, max(rim.x, rim.y)); if (shape != 6.) a *= smoothstep(high, high * .82, p.y - low) * (shape == 3. ? 1. : smoothstep(0., .35, p.y - low));
  if (world3.y > 0.) a *= pow(max(0., sin(uTime * world3.y + seed * 40.)), 2.);
  vec3 to = normalize(uEye - p), right = normalize(cross(vec3(0, 1, 0), to)), up = cross(to, right), at;
  if (shape == 3. || shape == 5.) { vec3 along = normalize(way), side = normalize(cross(along, to)); at = p + along * position.y * size * world3.z + side * position.x * size; }
  else if (shape == 6.) { p.y = .05; at = p + vec3(position.x * size, 0., position.y * size); }
  else if (shape == 2.) { float t = uTime * (1.4 + seed * 2.) + seed * 40.; vec3 axis = normalize(vec3(hash(seed * 91.) - .5, .4, hash(seed * 53.) - .5)); at = p + spin(vec4(axis * sin(t), cos(t)), vec3(position.x * size, 0., position.y * size * .6)); }
  else if (shape == 7.) { p = vec3(uLand.x * (world0.x * 1.5 - .25), 0., uLand.z - world0.z * 9.); float bend = sin(uTime * .11 + p.x * .13 + seed * 9.) * 2.2; at = p + vec3(position.x * 9., (position.y * .5 + .5) * uLand.w + 1., bend + position.x * sin(uTime * .07 + seed * 20.) * 2.); a = world1.a; }
  else at = p + (right * position.x + up * position.y) * size;
  vTone = vec4(world1.rgb, a); vWorld = at; gl_Position = a < .004 ? vec4(0, 0, -2, 1) : viewProjection * vec4(at, 1.);
}`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; in vec4 vTone; flat in vec2 vMore; in vec3 vWorld; uniform sampler2D uGrain; layout(location = 0) out vec4 outColor;
void main() {
  float shape = vMore.x, r = length(vP), a = vTone.a, k = 0., glow = 0.; vec3 c = vTone.rgb, day = uSkyColor * .62 + uSunColor * .4 + uGroundColor * .15;
  if (shape < .5) glow = pow(max(0., 1. - r), 2.) * a * 1.5;
  else if (shape < 1.5) { k = smoothstep(1., .25, r) * a; c *= day * 1.15; }
  else if (shape < 2.5) { float w = .7 * (1. - vP.x * vP.x); k = smoothstep(w, w - .15, abs(vP.y)) * a; c *= day * (.8 + .3 * vP.x) * (1. - .25 * smoothstep(.1, .0, abs(vP.y))); }
  else if (shape < 3.5) { k = smoothstep(1., .2, abs(vP.x)) * smoothstep(1., .3, abs(vP.y)) * a; c *= day * 1.1; }
  else if (shape < 4.5) { float s = max(0., 1. - abs(vP.x) * 5.) * max(0., 1. - abs(vP.y)) + max(0., 1. - abs(vP.y) * 5.) * max(0., 1. - abs(vP.x)); glow = (s * .9 + pow(max(0., 1. - r), 3.)) * a * 1.4; }
  else if (shape < 5.5) { k = smoothstep(1., .0, abs(vP.x)) * smoothstep(1., .2, abs(vP.y)) * a; c *= day; }
  else if (shape < 6.5) { k = smoothstep(.2, .05, abs(r - .8)) * a; c *= day * 1.2; }
  else if (shape < 7.5) { float y = vP.y * .5 + .5, ray = texture(uGrain, vec2(vWorld.x * .05 + vMore.y + uTime * .006, uTime * .012 + vMore.y * 3.)).r, fine = texture(uGrain, vec2(vWorld.x * .19 - uTime * .011, vMore.y)).g; glow = smoothstep(.0, .12, y) * pow(1. - y, 1.5) * smoothstep(1., .5, abs(vP.x)) * smoothstep(.38, .72, ray) * (.35 + fine) * a; c = mix(c, vec3(.42, .26, .72), smoothstep(.12, .7, y)); }
  outColor = vec4(finished(c * glow) + finished(c) * k, min(1., k + min(.5, glow * .2)));
}`
interface Kind { shape: number; many: number; size: readonly [number, number]; tones: readonly number[]; much: number; way: readonly [number, number, number]; loose?: number; sway?: number; blink?: number; long?: number; high?: number }
/** `many` in a picture at the finest, `way` in metres a second, `loose` how much each differs from the others. */
const KINDS: Partial<Record<Weather, readonly Kind[]>> = {
  pollen: [{ shape: DOT, many: 110, size: [.05, .1], tones: [0xfff0b0, 0xffe08a], much: .8, way: [.12, .04, .05], loose: .3, sway: .35, high: 4 }],
  leaves: [{ shape: LEAF, many: 60, size: [.1, .17], tones: [0xc27a34, 0xa8522c, 0xd0a044, 0x8e6a34], much: 1, way: [.8, -.75, .1], loose: .4, sway: .5, high: 8 }],
  sand: [{ shape: SAND, many: 260, size: [.018, .035], tones: [0xe0c48e, 0xd0ac70], much: .5, way: [7, -.1, .8], loose: 2.5, long: 26, high: 2.2 }],
  snow: [{ shape: SNOW, many: 520, size: [.045, .085], tones: [0xffffff, 0xeaf2fc], much: .95, way: [.45, -1.15, .1], loose: .4, sway: .3, high: 11 }],
  rain: [{ shape: RAIN, many: 620, size: [.012, .018], tones: [0xc6d4e6], much: .5, way: [2.6, -17, .6], loose: 1.2, long: 26, high: 13 }, { shape: SPLASH, many: 170, size: [.16, .26], tones: [0xd4e0ee], much: .5, way: [0, 0, 0] }],
  fireflies: [{ shape: DOT, many: 60, size: [.1, .17], tones: [0xffe07a, 0xf0d060], much: 1.8, way: [.05, .02, .04], loose: .3, sway: .7, blink: 1.6, high: 2.6 }],
  embers: [{ shape: DOT, many: 130, size: [.045, .09], tones: [0xffa040, 0xff7a30], much: 2, way: [.3, .85, .1], loose: .4, sway: .35, blink: 2.6, high: 6 }],
  ash: [{ shape: SNOW, many: 170, size: [.04, .075], tones: [0x8e8684, 0x6a6260], much: .8, way: [.3, -.45, .05], loose: .25, sway: .45, high: 8 }],
  wisps: [{ shape: DOT, many: 26, size: [.18, .34], tones: [0xa892f0, 0x8fb4e8], much: 1.1, way: [.05, .05, .05], loose: .3, sway: .8, blink: .7, high: 3.4 }],
  sparkles: [{ shape: SPARKLE, many: 90, size: [.09, .18], tones: [0xefe6ff, 0xbda4ff], much: 1.3, way: [.02, .03, .02], loose: .06, blink: 1.9, high: 3.6 }],
  aurora: [{ shape: VEIL, many: 14, size: [1, 1], tones: [0x5fc8c0, 0x6aa8e0], much: .5, way: [0, 0, 0] }],
}
/** The reach only ever jumps by whole steps, or everything would whirl about while one zooms. */
const STEPS = [9, 13, 19, 27, 38, 54]
export class Air {
  private readonly layers: { layer: Layer; high: number; box: Vector4 }[] = []; private reach = 0
  constructor(scene: Scene, light: Daylight, weather: readonly Weather[], land: { width: number; height: number }) {
    const thin = [.25, .45, .75, 1][light.quality]
    for (const w of weather) for (const k of KINDS[w] ?? []) {
      const n = Math.max(4, Math.round(k.many * (k.many > 40 ? thin : 1))), layer = new Layer(scene, light, 'air ' + w + k.shape, QUAD, n, VERTEX, FRAGMENT, { mixed: true, order: k.shape === SPLASH ? 4 : 60, uniforms: ['uBox', 'uLand'], samplers: ['uGrain'] })
      layer.material.setTexture('uGrain', light.grain!).setVector4('uLand', new Vector4(land.width, land.height, -3, 15)); layer.begin(); const loose = k.loose ?? 0, r = Math.random
      for (let i = 0; i < n; i++) { const c = ink(k.tones[i % k.tones.length]).l, seed = (i * .618034 + .13) % 1; layer.push(k.shape === VEIL ? (i + .5) / n : r(), r(), r(), k.size[0] + (k.size[1] - k.size[0]) * r(), c[0], c[1], c[2], k.much, k.way[0] + (r() - .5) * loose, k.way[1] + (r() - .5) * loose * .5, k.way[2] + (r() - .5) * loose, k.sway ?? 0, k.shape, (k.blink ?? 0) * (.7 + seed * .6), k.long ?? 1, seed) }
      layer.end(); this.layers.push({ layer, high: k.high ?? 8, box: new Vector4() })
    }
  }
  /** Around the middle of the picture, as far as one can see. */
  tick(x: number, z: number, distance: number) {
    const want = distance * .82; if (!this.reach || want > this.reach * 1.02 || want < this.reach * .62) this.reach = STEPS.find(s => s >= want) ?? STEPS[STEPS.length - 1]
    for (const { layer, high, box } of this.layers) { box.set(x, z - distance * .1, this.reach, high); layer.material.setVector4('uBox', box) }
  }
  dispose() { for (const { layer } of this.layers) layer.dispose() }
}
