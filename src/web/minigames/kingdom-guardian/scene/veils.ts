// The curtain of dark light in each gate of the horde. It boils up before a wave comes through and glows on while they march out.
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON, type Light } from '../../interstellar-defense/scene/shade'

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec2 vP; flat out vec4 vMore; out vec3 vWorld;
void main() { vP = position.xy; vMore = world2; vec3 p = world0.xyz + vec3(world1.x, 0., world1.y) * position.x * world1.z + vec3(0., position.y * world1.w, 0.); vWorld = p; gl_Position = viewProjection * vec4(p, 1.); }`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vMore; in vec3 vWorld; layout(location = 0) out vec4 outColor;
void main() {
  float t = uTime, power = vMore.x, y = vP.y * .5 + .5, arch = length(vec2(vP.x, max(0., (y - .45) / .55))), inside = smoothstep(1., .86, arch) * smoothstep(1., .9, abs(vP.x)); if (inside < .01) discard;
  vec2 q = vP * vec2(1.5, 1.3); float r = length(q), a = atan(q.y, q.x) + r * 2.2 - t * (.5 + power * .7); vec2 w = vec2(cos(a), sin(a)) * r;
  float n = fbm2(w * 1.7 + vMore.y + vec2(0., t * .25)), m = fbm2(w * 3.6 - vec2(t * .4, 0.) + n * 1.6), streak = smoothstep(.45, .85, m) * (.5 + power), rim = smoothstep(.62, .96, max(arch, abs(vP.x)));
  vec3 deep = vec3(.035, .018, .05), hot = mix(vec3(.55, .13, .06), vec3(1.5, .55, .16), streak), c = mix(deep, hot, streak * .75) + vec3(1.1, .34, .1) * rim * (.35 + power * .9) * (.7 + .3 * n);
  float alpha = inside * (.78 + .2 * n); outColor = vec4(finished(c * (.75 + power * .6)) * alpha, alpha);
}`

export class Veils {
  private readonly layer: Layer
  constructor(scene: Scene, light: Light, private readonly gates: readonly { x: number; z: number; dx: number; dz: number }[]) { this.layer = new Layer(scene, light, 'veils', QUAD, 8, VERTEX, FRAGMENT, { mixed: true, order: 40 }) }
  /** `power` tells how busy each of the gates is, from 0 to 1. */
  frame(power: (gate: number) => number) { const { layer } = this; layer.begin(); this.gates.forEach((g, k) => layer.push(g.x, 2.25, g.z, 0, -g.dz, g.dx, 3.45, 2.55, power(k), k * 3.7, 0, 0, 0, 0, 0, 0)); layer.end() }
}
