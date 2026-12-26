// The sky over the title: heaped clouds in the last sun of the evening, with a storm coming up behind them.
import { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON } from '../scene/light'
import type { Stage } from '../scene/stage'

const VERTEX = COMMON + /* glsl */`
in vec3 position; uniform mat4 uBack; out vec3 vWay;
void main() { vec4 far = uBack * vec4(position.xy, 1., 1.); vWay = far.xyz / far.w - uEye; gl_Position = vec4(position.xy, .999999, 1.); }
`
const FRAGMENT = COMMON + /* glsl */`
in vec3 vWay; layout(location = 0) out vec4 outColor; uniform vec4 uStorm;
float heap(vec2 p) { float s = 0., a = .5; for (int i = 0; i < OCTAVES; i++) { s += a * noise2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 9.7; a *= .5; } return s; }
void main() {
  vec3 w = normalize(vWay); float up = max(w.y, 0.), az = atan(w.x, -w.z), toSun = atan(uSunWay.x, -uSunWay.z), side = cos(az - toSun) * .5 + .5, near = pow(side, 2.);
  vec3 low = mix(real(vec3(.72, .58, .60)), real(vec3(1., .78, .50)) * 1.15, near), mid = mix(real(vec3(.44, .46, .62)), real(vec3(.80, .60, .56)), near), high = mix(real(vec3(.13, .20, .37)), real(vec3(.24, .31, .50)), near);
  vec3 c = mix(low, mid, smoothstep(0., .2, up)); c = mix(c, high, smoothstep(.1, .62, up));
  // High thin clouds, drawn out by the wind.
  vec2 flat2 = w.xz / (up + .14); float thin = heap(flat2 * vec2(.55, 1.5) + vec2(uTime * .012, 3.)); c = mix(c, mix(real(vec3(.78, .60, .66)), real(vec3(1., .74, .52)), near), smoothstep(.5, .82, thin) * .55 * smoothstep(.1, .4, up));
  // Heaped ones that stand on the horizon like mountains. Their sunny side glows, the other one is blue and heavy.
  vec2 lean = normalize(vec2(sin(toSun - az), .55));
  for (int k = 0; k < 2; k++) {
    float back = k == 0 ? 1. : 0.; vec2 p = vec2(az * (2.1 + back * .8) + uTime * (.0045 - .002 * back) + 7.3 * back, up * (3.4 + back * 1.2)); float top = (.2 + .2 * back + .22 * noise2(vec2(p.x * .8, 4. + 9. * back))) , body = heap(p * 1.7 + 2.3) , d = body - .3 - smoothstep(0., top * 1.5, up) * .42;
    float cover = smoothstep(.0, .055, d); if (cover <= 0.) continue;
    float past = heap((p + lean * .1) * 1.7 + 2.3), light = clamp(.42 + (body - past) * 3.4, 0., 1.), thick = smoothstep(0., .3, d);
    vec3 dark = mix(real(vec3(.25, .28, .43)), real(vec3(.45, .38, .47)), near) * (1. - .25 * thick), sunny = mix(real(vec3(.80, .58, .56)), real(vec3(1., .80, .54)) * 1.35, near); vec3 cloud = mix(dark, sunny, light * light * (1.15 - .5 * thick));
    // Lightning somewhere inside.
    cloud += real(vec3(.75, .82, 1.)) * uStorm.x * 2.4 * exp(-pow((az - uStorm.y) * 3.2, 2.) - pow((up - .16) * 6., 2.)) * (.35 + body);
    c = mix(c, mix(cloud, low, back * .32 + (1. - smoothstep(0., .1, up)) * .62), cover * (1. - back * .12));
  }
  float s = max(0., dot(w, uSunWay)); c += real(vec3(1., .72, .42)) * (pow(s, 8.) * .35 + pow(s, 90.) * 1.2);
  outColor = vec4(finished(mix(c, uHaze + uSunColor * .1 * near, exp(-up * 26.) * .85)), 1.);
}
`
export class Heaven {
  private readonly layer: Layer; private readonly back = new Matrix(); private readonly storm = new Vector4(); private next = 4; private left = 0
  constructor(private readonly stage: Stage) {
    this.layer = new Layer(stage.scene, stage.light, 'heaven', QUAD, 1, VERTEX, FRAGMENT, { uniforms: ['uBack', 'uStorm'], defines: ['OCTAVES ' + [2, 3, 5, 5][stage.quality]] }); this.layer.material.disableDepthWrite = true
  }
  frame(dt: number, calm: boolean) {
    const { layer, back, storm } = this; if ((this.next -= dt) < 0 && !calm) { this.next = 5 + Math.random() * 9; this.left = .5; storm.y = -.5 + Math.random() * 1.1 }
    this.left = Math.max(0, this.left - dt); storm.x = this.left > 0 ? (this.left > .38 || this.left < .26 ? this.left * 2 : .15) : 0
    this.stage.scene.getTransformMatrix().invertToRef(back); layer.material.setMatrix('uBack', back).setVector4('uStorm', storm); layer.begin(); layer.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); layer.end()
  }
  dispose() { this.layer.dispose() }
}
