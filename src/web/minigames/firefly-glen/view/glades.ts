// What people see of woods that somebody looks after: caps that shine in the dark, seeds of light that rise from the
// moss, and beams of sun between the trunks. The great square sends up thin pillars of light of its own.
import * as THREE from 'three'
import { dice, SQUARE } from '../world'
import { mushrooms, type Tree } from './flora'
import { loose } from './loose'
import { solidMaterial, type Look } from './look'
import { freeGround, inBox, roadGap, type Relief } from './maps'

const quads = (at: number[], more: Readonly<Record<string, readonly [number[], number]>> = {}) => {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4))
  for (const [name, [data, size]] of Object.entries(more)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size)); g.instanceCount = at.length / 4; return g
}
export class Glades {
  readonly group = new THREE.Group(); private readonly caps: THREE.InstancedMesh; private readonly seeds: THREE.Mesh; private readonly beams: THREE.Mesh; private readonly all: number
  /** How many seeds of light rise, how bright the beams in the woods are and those round the square: 0 to 1. */
  private readonly much = { value: new THREE.Vector3() }
  constructor(o: { look: Look; relief: Relief; trees: readonly Tree[]; night: { value: number }; direct: boolean; rich: number }) {
    const { look, relief, direct, rich, night } = o, roll = dice(6464), woods = o.trees.filter(t => (t.kind === 'pine' || t.kind === 'oak' || t.kind === 'birch') && relief.at(t.x, t.z) > .3), extra = { uMuch: this.much }, one = () => woods[Math.floor(roll() * woods.length)]
    const near = (from: number, to: number) => { for (let i = 0; i < 12; i++) { const t = one(), a = roll() * 6.283, r = from + roll() * (to - from), x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (!inBox(x, z) && Math.abs(relief.at(x, z) - relief.at(t.x, t.z)) < .6 || inBox(x, z) && freeGround(x, z, .3) && roadGap(x, z) > .4) return { x, y: relief.at(x, z), z } } return null }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); this.caps = new THREE.InstancedMesh(mushrooms(), solidMaterial(look, { direct, lamp: night }), Math.round(170 * Math.max(.3, rich))); let n = 0
    if (woods.length) for (let i = 0; i < this.caps.instanceMatrix.count; i++) { const p = near(.45, 1.5); if (!p) continue; const s = .8 + roll() * 1.3; m.compose(new THREE.Vector3(p.x, p.y - .03, p.z), q.setFromAxisAngle(up, roll() * 6.28), new THREE.Vector3(s, s, s)); this.caps.setMatrixAt(n++, m) }
    this.all = n; this.caps.count = 0; this.caps.frustumCulled = false; this.caps.receiveShadow = true
    const at: number[] = []; if (woods.length) for (let i = 0; i < 460 * rich; i++) { const p = near(.3, 2.6); if (p) at.push(p.x, p.y, p.z, roll()) }
    this.seeds = new THREE.Mesh(quads(at), loose(look, { direct, extra,
      vertex: 'attribute vec4 at; varying vec2 vP; varying float vLit; varying vec3 vHue; uniform vec3 uMuch; void main() { vP = position.xy; float s = at.w, life = fract(uTime * (.028 + .03 * fract(s * 7.)) + s * 17.), on = step(fract(s * 97.), uMuch.x); vec3 p = at.xyz + vec3(sin(uTime * .5 + s * 40.) * .8, .2 + life * 5., cos(uTime * .41 + s * 50.) * .8); vec4 mv = viewMatrix * vec4(p, 1.); float far = -mv.z, size = max(.16, far * .0026); vLit = on * sin(3.1416 * life) * (.6 + .4 * sin(uTime * 2.1 + s * 80.)) * (.12 + .88 * uNight) * smoothstep(230., 130., far) * pow(.16 / size, .7); vHue = mix(mix(vec3(.3, 1.35, .95), vec3(1.5, 1.05, .4), step(.45, fract(s * 13.))), vec3(1.4, .55, 1.1), step(.85, fract(s * 13.))); mv.xy += position.xy * size * on; gl_Position = projectionMatrix * mv; }',
      fragment: 'varying vec2 vP; varying float vLit; varying vec3 vHue; void main() { float d = dot(vP, vP); if (d > 1.) discard; show(vHue * (exp(-d * 11.) * 3. + (1. - d) * (1. - d) * .2) * vLit, 0.); }' }))
    const foot: number[] = [], kind: number[] = []; if (woods.length) for (let i = 0; i < 44 * rich; i++) { const p = near(1, 3.2); if (p) { foot.push(p.x, p.y - .3, p.z, roll()); kind.push(0) } }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, x = SQUARE.x + Math.cos(a) * 4.5, z = SQUARE.z + Math.sin(a) * 4.5; foot.push(x, relief.at(x, z) + .02, z, k / 8); kind.push(1) }
    this.beams = new THREE.Mesh(quads(foot, { kind: [kind, 1] }), loose(look, { direct, extra,
      vertex: 'attribute vec4 at; attribute float kind; varying vec2 vP; varying float vSeed, vKind; uniform vec3 uMuch; void main() { vP = position.xy; vSeed = at.w; vKind = kind; float y = position.y * .5 + .5; vec3 axis = kind > .5 ? vec3(0., 1., 0.) : normalize(uSun + vec3(0., .2, 0.)), side = normalize(cross(axis, normalize(cameraPosition - at.xyz))); float high = kind > .5 ? 2.6 + 1.4 * sin(uTime * .9 + at.w * 25.1) * uMuch.z : 8. + 5. * at.w, wide = kind > .5 ? .34 : (.5 + .8 * fract(at.w * 7.)) * (1. + .5 * y); gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + axis * y * high + side * position.x * wide, 1.); if ((kind > .5 ? uMuch.z * uNight : uMuch.y) < .01) gl_Position = vec4(2., 2., 2., 1.); }',
      fragment: /* glsl */`varying vec2 vP; varying float vSeed, vKind; uniform vec3 uMuch;
        void main() {
          float across = max(0., 1. - vP.x * vP.x), y = clamp(vP.y * .5 + .5, 0., 1.); across *= across;
          if (vKind > .5) { vec3 hue = mix(vec3(1.5, 1., .4), .6 + .5 * cos(6.283 * (vec3(0., .33, .66) + vSeed)), .55); show(hue * (across * across * .8 + pow(across, 8.) * 1.6) * pow(1. - y, 1.7) * smoothstep(0., .03, y) * (.7 + .3 * sin(y * 15. - uTime * 3.4 + vSeed * 20.)) * uMuch.z * uNight, 0.); }
          else { float soft = smoothstep(0., .2, y) * smoothstep(1., .5, y), dust = .55 + .9 * nz(vec2(vP.x * .16 + vSeed, y * .1 - uTime * .004)).r; show(uSunCol * across * soft * dust * (.55 + .45 * sin(uTime * .21 + vSeed * 30.)) * uMuch.y * .2 * (1. - uCloud.z * .7), 0.); }
        }` }))
    for (const mesh of [this.seeds, this.beams]) { mesh.frustumCulled = false; mesh.renderOrder = 6 } this.group.add(this.caps, this.seeds, this.beams)
  }
  /** `woods` and `square` are how far the town has got with either: 0 to 3. */
  update(dt: number, woods: number, square: number, far: number) {
    const m = this.much.value, k = dt ? Math.min(1, dt * .4) : 1; m.x += (Math.max(0, woods - 1) / 2 - m.x) * k; m.y += (Math.max(0, woods - 2) - m.y) * k; m.z = Math.max(0, square - 2)
    this.caps.count = Math.round(this.all * Math.min(1, woods / 3)); this.caps.visible = far < 130 && woods > 0; this.seeds.visible = m.x > .01; this.beams.visible = m.y > .01 || m.z > .01
  }
  dispose() { for (const mesh of [this.caps, this.seeds, this.beams]) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() } this.caps.dispose() }
}
