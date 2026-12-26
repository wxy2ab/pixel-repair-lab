// Where something stands on the ground it is darker: under everybody's feet, beneath the bellies of vehicles, around the foot of
// buildings. The sun's shadow map is too coarse for that, and on the simplest quality there is none, so there these spots stand for the shadows as well.
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { HEIGHT, IS_AIR, RADIUS, UNITS } from '../content'
import { CAPACITY, DIG, FALLEN, LIVING, type Crowd } from '../crowd'
import { Layer, QUAD } from './layer'
import { COMMON, type Light } from './shade'

const VERTEX = COMMON + /* glsl */`in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec2 vP; flat out vec2 vHow; flat out vec4 vFoot; flat out vec4 vTurn;
void main() {
  vec2 way = world1.xy, on = position.xy * world1.zw; vec3 at = world0.xyz + vec3(way.x, 0, way.y) * on.x + vec3(-way.y, 0, way.x) * on.y;
  float deep = max(0., length(at - uEye) - uAir.x) * uAir.y, haze = exp(-deep * sqrt(deep)); vHow = vec2(world0.w * haze, world3.w); gl_Position = viewProjection * vec4(at, 1.);
  // Without a shadow map there are two spots in one: the shadow of the whole body, and the darkness right under it.
  #ifdef DIRECT
  vP = on; vFoot = vec4(world2.x * haze, world2.y, world2.zw); vTurn = vec4(world3.xy, 1. / world1.z, world3.z);
  #else
  vP = position.xy; vFoot = vTurn = vec4(0);
  #endif
}`
const FRAGMENT = COMMON + /* glsl */`in vec2 vP; flat in vec2 vHow; flat in vec4 vFoot; flat in vec4 vTurn; layout(location = 0) out vec4 outColor;
float dark(float r2) { float k = max(0., 1. - r2); return k * k * (1.5 - .5 * k); }
void main() {
  #ifdef DIRECT
  vec2 p = vP * vTurn.zw;
  #else
  vec2 p = vP;
  #endif
  if (vHow.y > 0.) { float k = clamp((1. - length(p)) / (1. - vHow.y), 0., 1.); outColor = vec4(0, 0, 0, vHow.x * k * k); return; }
  float all = vHow.x * dark(dot(p, p));
  #ifdef DIRECT
  if (vFoot.x > 0.) { vec2 q = vP + vec2(vFoot.y, 0); q = vec2(q.x * vTurn.x + q.y * vTurn.y, q.y * vTurn.x - q.x * vTurn.y) * vFoot.zw; all = 1. - (1. - all) * (1. - vFoot.x * dark(dot(q, q))); }
  #endif
  outColor = vec4(0, 0, 0, all);
}`

/** How much longer than wide somebody stands on the ground. */
const LONG: Partial<Record<string, readonly [number, number]>> = { tank: [1.22, .92], roller: [1.2, .8], crawler: [1.25, .85] }
export class Contact {
  private readonly layer: Layer; private readonly left = new Float32Array(CAPACITY)
  /** Where the shadow of something one metre high ends, and which way it falls. Only for a picture without shadows. */
  private readonly cast: readonly [x: number, y: number, long: number] | null
  constructor(scene: Scene, light: Light) {
    const { sun } = light, long = Math.min(1.6, Math.hypot(sun.x, sun.z) / Math.max(.2, sun.y)), d = Math.hypot(sun.x, sun.z) || 1
    this.layer = new Layer(scene, light, 'contact', QUAD, CAPACITY + 160, VERTEX, FRAGMENT, { blend: true, order: 2 }); this.cast = light.quality ? null : [-sun.x / d, -sun.z / d, long]
  }
  begin() { this.layer.begin() }
  /** Around something round that reaches so far. */
  around(x: number, y: number, r: number, strength: number) { const out = r + (this.cast ? 1.3 : .95), [cx, cy] = this.cast ?? [0, 0]; this.layer.push(x + cx * .35, .02, y + cy * .35, strength * (this.cast ? .62 : .55), 1, 0, out, out, 0, 0, 0, 0, 0, 0, 1 / out, r / out * .97) }
  /** Everybody whom the camera can see. */
  crowd(crowd: Crowd, view: Matrix, share: number, dt: number, grow: number) {
    const { layer, left, cast } = this, m = view.m
    for (let i = 0; i < crowd.top; i++) {
      const life = crowd.alive[i]; if (life === LIVING) left[i] = 1; else if (life !== FALLEN || left[i] <= 0) { left[i] = 0; continue } else left[i] -= dt * 1.6
      if (left[i] <= 0 || crowd.act[i] === DIG) continue
      const type = crowd.type[i], air = IS_AIR[type] === 1, z = crowd.pz[i] + (crowd.z[i] - crowd.pz[i]) * share; if (!cast && (air || z > 1.7)) continue
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * share, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * share, w = m[3] * x + m[11] * y + m[15]
      if (w < -4 || Math.abs(m[0] * x + m[8] * y + m[12]) > w + 6 || Math.abs(m[1] * x + m[9] * y + m[13]) > w + 6) continue
      const r = RADIUS[type] * grow, form = LONG[UNITS[type].frame], a = crowd.heading[i], c = Math.cos(a), s = Math.sin(a), low = !air && z < 1.7, dark = low ? left[i] * (1 - z / 1.7) * (form ? .74 : .6) : 0, long = form ? r * form[0] + .34 : r * 1.12 + .2, wide = form ? r * form[1] + .3 : r * 1.12 + .2
      if (cast) {
        // One soft shadow for the whole body, laid out away from the sun, and large enough for the spot under it as well.
        const [cx, cy, far] = cast, tall = HEIGHT[type] * grow * far * .42, off = z * far + (air ? 0 : tall * .8), half = low ? Math.max(r * 1.15 + tall, off + long) : r * 1.15 + tall, side = low ? Math.max(r * 1.15, long) : r * 1.15
        layer.push(x + cx * off, .02, y + cy * off, (air ? .4 : .62) * left[i] * Math.max(.35, 1 - z * .05), cx, cy, half, side, dark, off, 1 / long, 1 / wide, c * cx + s * cy, s * cx - c * cy, 1 / (r * 1.15), 0)
      } else layer.push(x, .021, y, dark, c, s, long, wide, 0, 0, 0, 0, 0, 0, 0, 0)
    }
  }
  end() { this.layer.end() }
}
