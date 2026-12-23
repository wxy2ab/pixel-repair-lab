// A rain of stars. Every star falls on a slant, opens a ring of light where it meets the ground, and goes on as a firefly
// that rises out of the grass and wanders. High behind the town the long ones cross the whole sky.
import * as THREE from 'three'
import { dice } from '../world'
import { loose } from './loose'
import type { Look } from './look'

/** Two squares for every star: one for the streak that later becomes a firefly, one that lies on the ground for the ring. */
function pairs(n: number, seed: number) {
  const g = new THREE.InstancedBufferGeometry(), roll = dice(seed), own = new Float32Array(n * 4); for (let i = 0; i < own.length; i++) own[i] = roll()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g.setAttribute('own', new THREE.InstancedBufferAttribute(own, 4)); g.instanceCount = n; return g
}

export class Stars {
  readonly mesh: THREE.Mesh; /** Share of the stars that are out, and the middle and half size of the land they fall on. */ readonly much = { value: 0 }; readonly at = { value: new THREE.Vector3(0, 0, -14) }; readonly half = { value: new THREE.Vector3(60, 0, 37) }
  /** `far` are the long ones high behind the town; they never reach the ground. */
  constructor(look: Look, n: number, direct: boolean, options: { seed: number; far?: boolean }) {
    this.mesh = new THREE.Mesh(pairs(n, options.seed), loose(look, { direct, defines: options.far ? { FAR: 1 } : {}, extra: { uMuch: this.much, uAt: this.at, uHalf: this.half },
      vertex: /* glsl */`
        attribute vec4 own; uniform float uMuch; uniform vec3 uAt, uHalf; varying vec2 vP; varying vec4 vC; varying vec3 vForm;
        void gone() { vP = vec2(0.); vC = vec4(0.); vForm = vec3(0.); gl_Position = vec4(2., 2., 2., 1.); }
        float ground(vec2 p) { vec2 uv = (p - uBox.xy) * uBox.zw; return uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. ? max(texture2D(uAo, uv).g * 14. - 2., p.x > -34. && p.x < 34. && p.y > -20. ? .02 : -1.15) : -1.15; }
        void main() {
          float id = fract(own.w * 7.31 + own.x), there = smoothstep(id, id + .06, uMuch * 1.06), kind = position.z; if (there < .01) { gone(); return; }
          #ifdef FAR
            float span = 6. + 7. * own.w; vec3 back = normalize(vec3(-.8, .5 + .2 * own.y, .1));
          #else
            float span = 9. + 6. * own.w; vec3 back = normalize(vec3(-.5 - .16 * own.x, 1., -.14));
          #endif
          // Every time it falls somewhere else.
          float beat = uTime / span + own.z * 17., n = floor(beat), q = fract(beat) * span; vec2 h = fract(vec2(own.x * 91.7 + n * .754877, own.y * 57.3 + n * .569840)), spot = uAt.xz + (h * 2. - 1.) * uHalf.xz; vec3 warm = mix(vec3(1., .9, .55), vec3(.6, 1., .72), own.x); vForm = vec3(0.);
          #ifdef FAR
            float speed = 58. + 30. * own.x, k = q / 1.5, len = 17. + 12. * own.y, wide = .2; if (k > 1. || kind > .5) { gone(); return; } vec3 head = vec3(spot.x, uAt.y + uHalf.y * (own.w * 2. - 1.), spot.y) - back * (q - .75) * speed; float a = sin(k * 3.1416) * .85;
          #else
            if (spot.y > 22.4) { gone(); return; } float g = ground(spot), high = 30. + 16. * own.x, speed = 15. + 7. * own.y, fall = high / speed, len = 3.6 + 1.6 * own.y, wide = .1; vec3 land = vec3(spot.x, g + .12, spot.y);
            if (kind > .5) {
              float k = (q - fall) / 1.1; if (k < 0. || k > 1.) { gone(); return; } vP = position.xy; vForm = vec3(1., k, 0.); vC = vec4(warm, there * (1. - k) * (1. - k)); gl_Position = projectionMatrix * viewMatrix * vec4(land + vec3(position.x, 0., position.y) * (.3 + 1.75 * sqrt(k)), 1.); return;
            }
            if (q > fall) {
              // A firefly now: up out of the grass, and off on its own errands.
              float age = q - fall, t = uTime, r = min(1.9, age * .35); vec3 p = land + vec3(sin(t * .8 + own.x * 40.) * r + sin(t * 1.7 + own.z * 30.) * r * .35, .25 + (.7 + 2.2 * own.y) * (1. - exp(-age * .55)) + sin(t * 1.2 + own.w * 50.) * .3, cos(t * .7 + own.y * 40.) * r); float far = distance(cameraPosition, p), size = max(.34, far * .0036), dim = min(1., .34 / size);
              vP = position.xy; vForm = vec3(2., 0., 0.); vC = vec4(mix(vec3(.72, 1.1, .32), vec3(1.2, .95, .36), own.y), there * smoothstep(0., .5, age) * smoothstep(span, span - 1.4, q) * (.35 + .65 * pow(.5 + .5 * sin(t * (1.5 + 2. * own.x) + own.y * 40.), 1.5)) * mix(.55, 1., dim));
              vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * size; gl_Position = projectionMatrix * v; return;
            }
            vec3 head = land + back * (fall - q) * speed; float a = smoothstep(0., .4, q);
          #endif
          // The streak lies along its way and turns its broad side to the eye. Far off it keeps a certain width and pales instead.
          vec3 toEye = cameraPosition - head; float far = length(toEye), w = max(wide, far * .0011), pale = mix(.5, 1., min(1., wide / w)), glow = w * 5.; vec3 side = normalize(cross(back, toEye)); float along = position.y > 0. ? len : -glow; vP = vec2(position.x * glow, along); vForm = vec3(0., w, len); vC = vec4(warm, a * there * pale); gl_Position = projectionMatrix * viewMatrix * vec4(head + back * along + side * vP.x, 1.);
        }`,
      fragment: /* glsl */`
        varying vec2 vP; varying vec4 vC; varying vec3 vForm;
        void main() {
          if (vC.a < .003) discard; float light;
          if (vForm.x < .5) {
            float w = vForm.y, up = clamp(vP.y / vForm.z, 0., 1.), thin = w * mix(1., .25, up), d = length(vP) / (w * 5.); light = exp(-vP.x * vP.x / (thin * thin) * 1.3) * step(0., vP.y) * pow(1. - up, 2.) * 1.7 + exp(-d * d * 7.) * max(0., 1. - d) * .8 + exp(-dot(vP, vP) / (w * w) * .8) * 2.6;
          } else if (vForm.x < 1.5) { float r = length(vP), e = (r - .8) / mix(.05, .16, vForm.y); light = exp(-e * e) * 1.5 + max(0., 1. - r) * .7 * (1. - vForm.y); }
          else { float r = length(vP); light = (exp(-r * r * 26.) * 2.4 + exp(-r * r * 5.) * .42) * max(0., 1. - r); }
          light *= vC.a; if (light < .004) discard; show(mix(vC.rgb, vec3(1.15, 1.1, .95), clamp(light - 1., 0., .7)) * light, 0.);
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = options.far ? 58 : 61; this.mesh.visible = false
  }
  /** `share` 0 to 1. */
  set(share: number) { this.much.value = share; this.mesh.visible = share > .004 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
