// Clouds that lie on the sea: over every isle that has not come yet, round the bay, and at the foot of the cut in front.
// Each one is a picture of heaped cotton with a direction for every point, so the sun can light it from its side.
import * as THREE from 'three'
import { SEA } from '../coast'
import { ISLES } from '../isles'
import { BOX, dice } from '../world'
import { loose } from './loose'
import type { Look } from './look'
import type { Sea } from './sea'
import type { SkyLook } from './sky'

const CELL = 128, ACROSS = 2
/** Red and green: which way the cotton faces. Blue: how much light finds its way in. Alpha: how thick it is. */
function cotton() {
  const w = CELL * ACROSS, data = new Uint8Array(w * w * 4), roll = dice(4711)
  for (let cell = 0; cell < ACROSS * ACROSS; cell++) {
    const balls: [number, number, number, number][] = [[0, -.12, 0, .5]]
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + roll() * .5, d = .3 + roll() * .2; balls.push([Math.cos(a) * d * 1.15, Math.sin(a) * d * .8 - .06, roll() * .1, .24 + roll() * .13]) }
    for (let i = 0; i < 26; i++) { const a = roll() * 6.28, d = .3 + roll() * .4; balls.push([Math.cos(a) * d * 1.1, Math.sin(a) * d * .82, .1 + roll() * .22, .1 + roll() * .1]) }
    const high = (x: number, y: number) => { let h = 0; for (const [bx, by, bz, r] of balls) { const q = r * r - (x - bx) ** 2 - (y - by) ** 2; if (q > 0) h = Math.max(h, bz + Math.sqrt(q)) } return h }, field = new Float32Array(CELL * CELL)
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) field[j * CELL + i] = high((i + .5) / CELL * 2 - 1, (j + .5) / CELL * 2 - 1)
    // Twice smoothed, so that no ball has a hard outline.
    for (let r = 0; r < 2; r++) { const was = field.slice(); for (let j = 1; j < CELL - 1; j++) for (let i = 1; i < CELL - 1; i++) { const k = j * CELL + i; field[k] = (was[k] * 4 + (was[k - 1] + was[k + 1] + was[k - CELL] + was[k + CELL]) * 2 + was[k - CELL - 1] + was[k - CELL + 1] + was[k + CELL - 1] + was[k + CELL + 1]) / 16 } }
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
      const k = j * CELL + i, h = field[k], l = field[Math.max(0, i - 2) + j * CELL], r = field[Math.min(CELL - 1, i + 2) + j * CELL], d = field[Math.max(0, j - 2) * CELL + i], u = field[Math.min(CELL - 1, j + 2) * CELL + i], s = 13, len = Math.hypot((l - r) * s, (d - u) * s, 1), edge = Math.min(i, j, CELL - 1 - i, CELL - 1 - j) / 9
      const o = (((cell / ACROSS | 0) * CELL + j) * w + (cell % ACROSS) * CELL + i) * 4; data[o] = 127.5 + 127 * (l - r) * s / len; data[o + 1] = 127.5 + 127 * (d - u) * s / len; data[o + 2] = Math.min(255, 255 * h / .72); const a = Math.max(0, Math.min(1, (h - .05) / .42)); data[o + 3] = 255 * a * a * (3 - 2 * a) * Math.min(1, edge)
    }
  }
  const texture = new THREE.DataTexture(data, w, w); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true; return texture
}

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
type Puff = { x: number; y: number; z: number; r: number; seed: number; /** Metres from the coast. */ coast: number; rare: number; /** The isle it lies on, -1 for none, -2 at the foot of the cut. */ on: number; dense: number; far: number; /** Where it is by now. */ px: number; pz: number }
export class Clouds {
  readonly mesh: THREE.Mesh; private readonly puffs: Puff[] = []; private readonly at: THREE.InstancedBufferAttribute; private readonly own: THREE.InstancedBufferAttribute; private readonly g = new THREE.InstancedBufferGeometry(); private readonly texture = cotton(); private asked = -1; private last = new THREE.Vector3(9e9); private live: Puff[] = []
  constructor(look: Look, sky: SkyLook, private readonly bay: Pick<Sea, 'shores' | 'shown' | 'places'>, private readonly hidden: { value: number[] }, options: { direct: boolean; rich: number }) {
    const roll = dice(1206), step = 8.6 / Math.sqrt(Math.max(.4, options.rich)), put = (x: number, y: number, z: number, r: number, on = -1) => this.puffs.push({ x, y, z, r, seed: roll(), coast: on < -1 ? 0 : -bay.shores.at(x, z), rare: roll(), on, dense: 0, far: 0, px: x, pz: z })
    for (let z = -128; z < BOX.z1 - 5; z += step) for (let x = -138; x < 140; x += step) { const px = x + (roll() - .5) * step, pz = z + (roll() - .5) * step, r = (5.4 + roll() * 3.6) * (step / 8.6) ** .6; put(px, SEA + .6 + roll() * 1.6, pz, r) }
    // Every isle to come has a whole hill of them on top.
    for (const [on, i] of ISLES.entries()) for (let n = 0; n < Math.round(26 * Math.max(.5, options.rich)); n++) { const a = roll() * 6.28, d = Math.sqrt(roll()) * .95; put(i.x + Math.cos(a) * d * i.rx, SEA + 2.4 + (1 - d * d) * (4 + i.y * .6) + roll() * 2, i.z + Math.sin(a) * d * i.rz, 5.6 + roll() * 3.4, on) }
    for (let x = -136; x < 138; x += 7.4 / Math.max(.6, options.rich)) put(x + roll() * 4, BOX.floor - 7.6 - roll() * 3.4, BOX.z1 + 2.4 + roll() * 6, 6 + roll() * 3, -2)
    const n = this.puffs.length, g = this.g; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.own = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); this.at.setUsage(THREE.DynamicDrawUsage); this.own.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('own', this.own); g.instanceCount = 0
    this.mesh = new THREE.Mesh(g, loose(look, {
      direct: options.direct, extra: { ...sky, uPuff: { value: this.texture } },
      vertex: /* glsl */`
        attribute vec4 at; attribute vec2 own; varying vec2 vUv; varying vec3 vRight, vUp, vTo, vAt; varying float vDense, vFar, vFlip;
        void main() {
          float s = own.x, turn = (s - .5) * .7 + sin(uTime * .05 + s * 40.) * .06; vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vRight = right * cos(turn) + up * sin(turn); vUp = up * cos(turn) - right * sin(turn); vTo = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vFlip = fract(s * 37.) < .5 ? -1. : 1.; vDense = own.y;
          float swell = 1. + .05 * sin(uTime * .11 + s * 60.); vec3 w = at.xyz + vec3(sin(uTime * .04 + s * 50.) * 1.3, sin(uTime * .07 + s * 30.) * .35, 0.) + (vRight * position.x * 1.18 + vUp * position.y * .92) * at.w * swell; vAt = w;
          vUv = (vec2(position.x * vFlip, position.y) * .496 + .5 + floor(vec2(fract(s * 7.) * 2., fract(s * 13.) * 2.))) * .5; vec4 mv = viewMatrix * vec4(w, 1.); vFar = -mv.z; gl_Position = projectionMatrix * mv;
        }`,
      fragment: /* glsl */`
        varying vec2 vUv; varying vec3 vRight, vUp, vTo, vAt; varying float vDense, vFar, vFlip; uniform sampler2D uPuff; uniform vec3 uEdge, uDisc, uCloudLit, uCloudDark;
        void main() {
          vec4 t = texture2D(uPuff, vUv); float a = t.a * vDense * smoothstep(7., 26., vFar); if (vAt.y > -9.) a *= smoothstep(${(SEA - .1).toFixed(1)}, ${(SEA + 2.6).toFixed(1)}, vAt.y); if (a < .004) discard;
          vec2 q = t.rg * 2. - 1.; vec3 n = normalize(vRight * q.x * vFlip + vUp * q.y + vTo * sqrt(max(.06, 1. - dot(q, q)))), eye = normalize(vAt - cameraPosition);
          float sun = clamp(dot(n, uSun) * .62 + .42, 0., 1.), light = sun * (.5 + .55 * t.b) + .16 * n.y; vec3 col = mix(uCloudDark * 1.04, uCloudLit * 1.72, smoothstep(.05, .8, light));
          // The sun shines through thin places from behind.
          col += uDisc * .02 * pow(max(dot(eye, uSun), 0.), 5.) * (1.2 - t.b); col = mix(col, uEdge, 1. - exp(-vFar * .0019)); lay(col, a, 1.);
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 55
  }
  /** Which clouds are there at all: none over open water, a hill of them on every isle that is still to come. */
  private gather() {
    const shown = this.bay.shown.value, places = this.bay.places.value, hidden = this.hidden.value; this.live = []
    for (const p of this.puffs) {
      if (p.on === -2) { p.dense = .92; this.live.push(p); continue }
      if (p.on >= 0) { p.px = p.x + places[p.on].x - ISLES[p.on].x; p.pz = p.z + places[p.on].y - ISLES[p.on].z; p.dense = hidden[p.on] * .95; if (p.dense > .02) this.live.push(p); continue }
      let beyond = p.coast - 19, cover = 0; for (const [i, at] of places.entries()) { const q = Math.hypot((p.x - at.x) / at.z, (p.z - at.y) / at.w); beyond = Math.min(beyond, mixed(60, (q - 1.62) * at.w, shown[i])); cover = Math.max(cover, hidden[i] * smooth(1.34, 1.02, q)) }
      p.dense = Math.max(cover, smooth(-3, 7, beyond) * (beyond < 15 || p.rare < .34 ? 1 : 1 - smooth(15, 22, beyond))) * .95; if (p.dense > .02) this.live.push(p)
    }
  }
  update(camera: THREE.Camera, changed: boolean) {
    if (changed || this.asked < 0) { this.gather(); this.asked = 0; this.last.set(9e9, 0, 0) }
    const e = camera.matrixWorld.elements, x = e[8], y = e[9], z = e[10]; if (Math.abs(this.last.x - x) + Math.abs(this.last.y - y) + Math.abs(this.last.z - z) < .02) return; this.last.set(x, y, z)
    for (const p of this.live) p.far = p.px * x + p.y * y + p.pz * z; this.live.sort((a, b) => a.far - b.far)
    for (const [i, p] of this.live.entries()) { this.at.setXYZW(i, p.px, p.y, p.pz, p.r); this.own.setXY(i, p.seed, p.dense) } this.at.needsUpdate = this.own.needsUpdate = true; this.g.instanceCount = this.live.length
  }
  dispose() { this.g.dispose(); this.texture.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
const mixed = (a: number, b: number, t: number) => a + (b - a) * t
