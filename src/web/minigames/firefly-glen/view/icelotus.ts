// Snow that opens into lotus: a glittering flake sinks down, touches the ground, and a flower as clear as glass unfolds
// where it fell. When the god of winter leaves, all of them rise a little and melt into light.
import * as THREE from 'three'
import { loose } from './loose'
import type { Look } from './look'

/** One flower: where it stands, how large it is, and when in the course of the visit it opens. */
export type Bed = { x: number; y: number; z: number; size: number; birth: number; /** It lies on water. */ afloat?: boolean }
type Fine = 'fine' | 'plain' | 'rough'
/** Petals of each ring from the outside in, and how finely a petal is bent across and along. */
const CUTS: Readonly<Record<Fine, { rings: readonly (readonly [count: number, ring: number])[]; across: number; along: number }>> = {
  fine: { rings: [[10, 0], [9, .36], [8, .7], [5, 1]], across: 4, along: 7 }, plain: { rings: [[8, 0], [7, .5], [5, 1]], across: 2, along: 4 }, rough: { rings: [[7, .1], [5, .75]], across: 2, along: 3 },
}
function flower(fine: Fine) {
  const { rings, across, along } = CUTS[fine], petal: number[] = [], index: number[] = []
  // The heart: first the flake that falls, then the light inside the flower.
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) petal.push(-1, 0, x, y); index.push(0, 1, 2, 0, 2, 3)
  for (const [count, ring] of rings) for (let n = 0; n < count; n++) {
    const at = petal.length / 4, a = (n + ring * 1.7 + (n % 2) * .12) / count * Math.PI * 2 + 7; for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) petal.push(a, ring, i / across * 2 - 1, j / along)
    for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const q = at + j * (across + 1) + i; index.push(q, q + 1, q + across + 2, q, q + across + 2, q + across + 1) }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(petal.length / 4 * 3), 3)); g.setAttribute('petal', new THREE.Float32BufferAttribute(petal, 4)); g.setIndex(index); return g
}

export class Lotuses {
  readonly mesh: THREE.Mesh; private readonly p = { value: -1 }; private readonly long = { value: 48 }; private readonly share = { value: 1 }; private readonly spot: THREE.InstancedBufferAttribute
  constructor(look: Look, direct: boolean, fine: Fine, private readonly beds: readonly Bed[], options: { /** Seconds after which a flower fades again; 0 keeps it until the end. */ stay?: number; /** Large flowers have so many petals behind each other that each of them must be fainter. */ dim?: number; order?: number } = {}) {
    const g = flower(fine), n = beds.length; this.spot = new THREE.InstancedBufferAttribute(new Float32Array(beds.flatMap(b => [b.x, b.y, b.z, b.size])), 4); g.setAttribute('spot', this.spot); g.setAttribute('when', new THREE.InstancedBufferAttribute(new Float32Array(beds.flatMap((b, i) => [b.birth, i * 2.399, i * .618 % 1, b.afloat ? 1 : 0])), 4)); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, loose(look, { direct, extra: { uP: this.p, uLong: this.long, uShare: this.share, uStay: { value: options.stay ?? 0 }, uDim: { value: options.dim ?? 1 } },
      vertex: /* glsl */`
        attribute vec4 petal, spot, when; uniform float uP, uLong, uShare, uStay; varying vec4 vPetal; varying vec3 vNorm, vAt; varying vec4 vC;
        /** A point of a petal in the plane of its own: out from the middle, up, and to the side. */
        vec3 bend(float ring, float u, float v, float open) {
          float lean = mix(mix(1.3, 1.45, ring), mix(.14, 1.08, ring), open), a = lean + mix(.3, .95, open) * v * .55, long_ = mix(1., .7, ring), wide = mix(.3, .23, ring) * mix(.6, 1., open) * pow(sin(3.1416 * pow(clamp(v * .97 + .03, 0., 1.), .66)), .8), side = u * wide;
          return vec3(.1 + cos(a) * v * long_, .03 + sin(a) * v * long_ + side * side * 1.5, side);
        }
        void main() {
          float t = (uP - when.x) * uLong, fall = 3.4 + when.z * 2.; vPetal = petal; vNorm = vec3(0., 1., 0.); vAt = vec3(0.); vC = vec4(0.); if (uShare < .01 || t < -fall) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float late = uStay > 0. ? smoothstep(uStay, uStay + 2.5, t) : smoothstep(0., 1., (uP - .9 - .06 * when.z) * uLong / 3.2), size = spot.w * smoothstep(-.05, .7, t) * (1. + .35 * late); vec3 at = spot.xyz; at.y += late * (uStay > 0. ? -.8 : 2.2) + when.w * sin(uTime * 1.1 + when.y) * .05;
          if (petal.x < 0.) {
            // The flake comes down turning, and arrives at the very moment the flower opens.
            float down = max(0., -t), far = distance(cameraPosition, at), glint = pow(abs(sin(uTime * 2.3 + when.y * 3.)), 6.), flash = exp(-max(t, 0.) * 2.2) * step(0., t); vec3 p = at + vec3(sin(down * 1.5 + when.y) * .5 * min(1., down), down * 2.6 + .3 * size, cos(down * 1.2 + when.y) * .5 * min(1., down)); float wide = t < 0. ? max(.24, far * .003) : max(spot.w * (.42 + .8 * flash), far * .0022);
            vC = vec4(t < 0. ? 0. : 1., t < 0. ? smoothstep(-fall, -fall + .8, t) * (.45 + .75 * glint) : (.13 + .6 * flash) * (1. - late), when.z, 0.) ; vC.y *= uShare; vec4 v = viewMatrix * vec4(p, 1.); v.xy += petal.zw * wide; gl_Position = projectionMatrix * v; return;
          }
          if (t < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          // It springs open a little too far, and breathes from then on.
          float open = clamp(1. - exp(-t * 1.5) * cos(t * 2.6) + .03 * sin(uTime * .9 + when.y), 0., 1.06); vec3 a = bend(petal.y, petal.z, petal.w, open), b = bend(petal.y, petal.z, petal.w + .06, open), c = bend(petal.y, petal.z + .12, petal.w, open), n = normalize(cross(c - a, b - a)); float turn = petal.x + when.y, s = sin(turn), k = cos(turn); mat3 m = mat3(k, 0., s, 0., 1., 0., -s, 0., k);
          vec3 w = at + m * a * size; vNorm = m * n; vAt = w; vC = vec4(2., (1. - late) * uShare, when.z, open); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
        }`,
      fragment: /* glsl */`
        varying vec4 vPetal; varying vec3 vNorm, vAt; varying vec4 vC; uniform float uDim;
        void main() {
          if (vC.y < .004) discard; vec3 cool = mix(vec3(.5, .86, 1.25), vec3(.82, .8, 1.3), vC.z);
          if (vC.x < 1.5) { vec2 q = vPetal.zw; float r = length(q); if (r > 1.) discard; float star = exp(-abs(q.x * q.y) * 90.) * exp(-r * 3.4), soft = exp(-r * r * 9.) * .5; show((mix(cool, vec3(1.2, 1.15, 1.1), .5) * star * (vC.x < .5 ? 1.6 : .7) + mix(cool, vec3(1.25, 1., .72), vC.x) * soft) * vC.y * (1. - r) * (vC.x < .5 ? 1. : uDim), 0.); return; }
          vec3 n = normalize(vNorm), eye = normalize(cameraPosition - vAt); if (dot(n, eye) < 0.) n = -n; float u = abs(vPetal.z), v = vPetal.w, rim = pow(1. - max(dot(n, eye), 0.), 2.), line = smoothstep(.7, 1., u) * smoothstep(0., .12, v) + smoothstep(.86, 1., v), vein = .5 + .5 * cos(vPetal.z * 11.), shine = pow(max(dot(reflect(-eye, n), uSun), 0.), 22.), glint = pow(nz(vAt.xz * .9 + vAt.y * .5 + uTime * .012).r, 9.) * 5.;
          vec3 tint = mix(cool, vec3(1.2, .72, 1.02), smoothstep(.55, 1., v) * .62), light = mix(vec3(.05, .17, .42), vec3(.12, .13, .44), vC.z) * (.5 + .4 * vein) + tint * (.03 + .05 * vein * v + .5 * rim + .95 * line) + vec3(1.1, 1.15, 1.2) * (shine * .8 + glint * .5) + vec3(1.2, .95, .66) * .3 * smoothstep(.4, 0., v); light *= .5 + .4 * length(uSky) + .16 * uNight;
          float glass = (.34 + .3 * rim + .34 * line) * mix(.7, 1., uDim); lay(light * mix(.4, 1., uDim) / glass, glass * vC.y, 1.);
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = options.order ?? 60.5; this.mesh.visible = false
  }
  /** Moves the first flower, for the one that is carried along. */
  move(x: number, y: number, z: number, size: number) { this.spot.setXYZW(0, x, y, z, size); this.spot.needsUpdate = true }
  /** How far the visit has gone, and how many seconds all of it takes. */
  set(p: number, seconds: number, share = 1) { this.p.value = p; this.long.value = seconds; this.share.value = share; this.mesh.visible = p >= 0 && share > .01 && this.beds.length > 0 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
