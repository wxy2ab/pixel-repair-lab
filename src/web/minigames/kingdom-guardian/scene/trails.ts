// The light that a blade leaves in the air. Between two pictures the edge of a weapon sweeps over a piece of a surface; each of those
// pieces is drawn once and fades away, so the trail follows the real way of the sword instead of a painted arc.
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON, type Light } from '../../interstellar-defense/scene/shade'
import type { Rgb } from '../../interstellar-defense/scene/sparks'

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec4 uPaints[8]; out vec2 vP; flat out vec4 vTone; out float vAge;
void main() {
  float u = position.x * .5 + .5, v = position.y * .5 + .5, life = world1.w; vec3 a = mix(world0.xyz, world1.xyz, v), b = mix(world2.xyz, world3.xyz, v); vAge = (uTime - world0.w + (1. - u) * .016) / life;
  int k = int(world2.w + .5); vTone = vec4(uPaints[k].rgb, world3.w); vP = vec2(u, v); gl_Position = vAge > 1.1 ? vec4(0, 0, -2, 1) : viewProjection * vec4(mix(a, b, u), 1.);
}`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; in float vAge; layout(location = 0) out vec4 outColor;
void main() { float k = clamp(vAge, 0., 1.), edge = smoothstep(0., .9, vP.y) * smoothstep(1., .96, vP.y), glow = (edge * edge * .75 + smoothstep(.86, .95, vP.y) * smoothstep(1., .97, vP.y) * 1.4) * pow(1. - k, 1.6) * vTone.a; vec3 c = mix(vTone.rgb, vec3(1.2), smoothstep(.8, .97, vP.y) * (1. - k) * .6); outColor = vec4(finished(c * glow), min(.75, glow * .42)); }`

export class Trails {
  private readonly layer: Layer; now = 0
  constructor(scene: Scene, light: Light, paints: readonly Rgb[]) {
    this.layer = new Layer(scene, light, 'trails', QUAD, [300, 900, 2200, 3600][light.quality], VERTEX, FRAGMENT, { mixed: true, order: 55, uniforms: ['uPaints'] })
    this.layer.material.setArray4('uPaints', Array.from({ length: 8 }, (_, k) => [...(paints[k] ?? paints[0]), 1]).flat())
  }
  /** From where the edge was, foot and tip, to where it is now. */
  add(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], paint: number, power: number, life = .17) { this.layer.keep(this.now + life * 1.2, a[0], a[1], a[2], this.now, b[0], b[1], b[2], life, c[0], c[1], c[2], paint, d[0], d[1], d[2], power) }
  flush() { this.layer.flush(this.now) }
}
