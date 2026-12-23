// The fire on the altar of the four seasons: an ember that waits, a tall flame in the colour of whoever has been called and
// that sinks as long as it has to rest, a column of light through the open roof while the god is on its way, and sparks
// that wind up round the altar, more of them with every gift. All of it is one mesh and one picture call.
import * as THREE from 'three'
import { awaited, burning, FLAME, gifted, type Glen } from '../glen'
import { GODS } from '../gods'
import { dice, type Plot } from '../world'
import { loose, sharp } from './loose'
import type { Look } from './look'

/** The light of every god, and of a fire that nobody has asked for anything. */
export const HUES = [[1.5, .56, .8], [.46, 1.4, .62], [1.65, 1, .28], [.46, .92, 1.65]] as const, EMBER = [1.6, .78, .26] as const
/** Metres above the floor of the model: the coals, and the gems round the opening. */
const COALS = 2.16, GEMS = { r: 1.52, y: 5.36 }, FIRES = { r: 4.42, y: 5.62 }, CROWN = 7
/** How many gifts make the altar grow: lamps and banners, tall pillars, the crown. */
export const altarLevel = (g: Pick<Glen, 'gods'>) => 1 + Math.floor(g.gods.gifts.reduce((n, l) => n + l, 0) / 4)
export const altarGems = (g: Pick<Glen, 'gods'>) => g.gods.gifts.flatMap((n, god) => Array.from({ length: n }, (_, i) => `g${god}${i + 1}`))

export class AltarFire {
  readonly mesh: THREE.Mesh; private readonly lit: THREE.InstancedBufferAttribute; private readonly at = { value: new THREE.Vector4() }; private readonly hue = { value: new THREE.Vector3(...EMBER) }; private readonly tall = { value: .4 }; private readonly beam = { value: 0 }; private readonly rise = { value: 0 }; private readonly much = { value: 0 }; private flare = 0; private flame = 0; private readonly to = new THREE.Vector3()
  constructor(look: Look, options: { direct: boolean; rich: number }) {
    const roll = dice(4404), sparks = Math.round(110 * options.rich), kind: number[] = [], spot: number[] = [], own: number[] = [], add = (what: number, god: number, x = 0, y = 0, z = 0, there = 1) => { kind.push(what, god); spot.push(x, y, z, there); own.push(roll(), roll(), roll(), roll()) }
    for (let i = 0; i < 3; i++) add(0, i); add(1, 0)
    for (let i = 0; i < 12; i++) { const a = (195 + i * 30) * Math.PI / 180; add(2, Math.floor(i / 3), Math.cos(a) * GEMS.r, GEMS.y, -Math.sin(a) * GEMS.r, 0) }
    for (let i = 0; i < 4; i++) { const a = (225 + i * 90) * Math.PI / 180; add(2, i, Math.cos(a) * FIRES.r, FIRES.y, -Math.sin(a) * FIRES.r, 0) } add(2, 3, 0, CROWN, 0, 0)
    for (let i = 0; i < sparks; i++) add(3, i % 4)
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('what', new THREE.InstancedBufferAttribute(new Float32Array(kind), 2)); g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4)); this.lit = new THREE.InstancedBufferAttribute(new Float32Array(spot), 4); g.setAttribute('spot', this.lit); g.instanceCount = kind.length / 2
    this.mesh = new THREE.Mesh(g, sharp(loose(look, { direct: options.direct, extra: { uAt: this.at, uHue: this.hue, uTall: this.tall, uBeam: this.beam, uRise: this.rise, uMuch: this.much },
      vertex: /* glsl */`
        attribute vec4 own, spot; attribute vec2 what; uniform vec4 uAt; uniform vec3 uHue; uniform float uTall, uBeam, uMuch; varying vec2 vP; varying vec4 vC; varying vec2 vK;
        vec3 hue(float god) { return god < .5 ? vec3(${HUES[0].map(n => n.toFixed(2)).join()}) : god < 1.5 ? vec3(${HUES[1].map(n => n.toFixed(2)).join()}) : god < 2.5 ? vec3(${HUES[2].map(n => n.toFixed(2)).join()}) : vec3(${HUES[3].map(n => n.toFixed(2)).join()}); }
        void gone() { gl_Position = vec4(2., 2., 2., 1.); }
        void main() {
          vP = position.xy; vK = vec2(what.x, own.x); vC = vec4(uHue, 1.); vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), high = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), p; float h = position.y * .5 + .5;
          if (what.x < .5) {
            // Three sheets of fire, one behind the other. Seen from above they lean back a little, so that they never turn into a line.
            float layer = what.y, tall = uTall * (1. - .16 * layer), wide = mix(.32, 1.75, smoothstep(.3, 5., uTall)) * (1. + .14 * layer); vec3 up = normalize(mix(vec3(0., 1., 0.), high, .35)), eye = normalize(cameraPosition - uAt.xyz);
            p = uAt.xyz + vec3(0., ${COALS}, 0.) + right * position.x * wide + up * h * tall * 1.12 + eye * (.1 - .1 * layer); vC.a = 1. - .2 * layer;
          } else if (what.x < 1.5) {
            if (uBeam < .01) { gone(); return; } p = uAt.xyz + vec3(0., ${COALS + .2}, 0.); float far = distance(cameraPosition, p); p += normalize(vec3(right.x, 0., right.z)) * position.x * max(1.7, far * .011) + vec3(0., h * 96., 0.); vC.a = uBeam;
          } else if (what.x < 2.5) {
            // Every gem that has been lit has a small light of its own.
            if (spot.w < .01) { gone(); return; } float c = cos(uAt.w), s = sin(uAt.w); vec3 at = uAt.xyz + vec3(spot.x * c + spot.z * s, spot.y, spot.z * c - spot.x * s); float far = distance(cameraPosition, at), size = max(.62, far * .0046), dim = min(1., .62 / size); p = at + (right * position.x + high * position.y) * size;
            vC = vec4(hue(what.y), spot.w * mix(.5, 1., dim) * (.72 + .28 * sin(uTime * (1. + own.x) + own.y * 40.)) * mix(.32, 1., uNight));
          } else {
            // Sparks wind inwards and up through the open roof.
            float there = step(fract(own.w * 7.31 + own.y), uMuch), k = fract(uTime * (.032 + .03 * own.w) + own.z), a = own.x * 6.2832 + uTime * (.22 + .2 * own.y) + k * 4.4, r = mix(4.3, .5 + own.y * .7, smoothstep(0., .8, k)); if (there < .5) { gone(); return; }
            vec3 at = uAt.xyz + vec3(cos(a) * r, .5 + 8.6 * k * k + .5 * sin(k * 9. + own.y * 6.), sin(a) * r); float far = distance(cameraPosition, at), size = max(.17 + .1 * own.x, far * .0026), dim = min(1., .22 / size); p = at + (right * position.x + high * position.y) * size;
            vC = vec4(hue(what.y), smoothstep(0., .1, k) * smoothstep(1., .82, k) * mix(.55, 1., dim) * (.55 + .45 * sin(uTime * (2. + 2. * own.x) + own.w * 40.)) * mix(.75, 1., uNight));
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragment: /* glsl */`
        varying vec2 vP; varying vec4 vC; varying vec2 vK; uniform float uRise, uTall;
        void main() {
          if (vC.a < .004) discard; float y = .5 + .5 * vP.y;
          if (vK.x < .5) {
            // Tongues of fire: noise runs upwards through the shape of a drop. The hotter a place, the paler it is.
            float t = uTime * 1.15 + vK.y * 30., s = y * max(1., .5 * uTall); vec2 q = vec2(vP.x * .24 + vK.y * 3., s * .3 - t * .3); float slow = nz(q).r - .5, fast = nz(q * vec2(2.6, 1.9) + vec2(.3, -t * .24)).r - .5, x = vP.x + slow * 1.5 * y;
            float wide = 1.02 * pow(y + .04, .3) * pow(max(0., 1. - y), .66), deep = 1. - abs(x) / max(.03, wide), heat = deep + (fast * 1.5 + slow * .5) * smoothstep(.05, .85, y), a = smoothstep(0., .2, heat) * smoothstep(0., .05, y) * smoothstep(1., .9, y), mid = smoothstep(.14, .5, mix(heat, deep, .4)), core = smoothstep(.46, 1.08, mix(heat, deep, .65) + .12 - y * .42);
            // By day fire is a colour in front of the trees, at night it is light.
            float day = 1. - uNight; vec3 pure = vC.rgb / max(vC.r, max(vC.g, vC.b)), rim = mix(vC.rgb * .72, pow(pure, vec3(2.6)) * .8, day), body = mix(vC.rgb, pow(pure, vec3(1.35)), day), hot = mix(vC.rgb * .6 + .85, pure * .7 + .5, day); a *= vC.a;
            show(mix(mix(rim, body, mid), hot, core) * a * mix(.8 + .5 * core, 1., day), a * mix(.55, .96, day)); return;
          }
          if (vK.x < 1.5) {
            float x = vP.x, line = exp(-x * x * 90.), soft = exp(-x * x * 7.) * (1. - x * x), run = nz(vec2(x * .3 + .5, y * 1.6 - uTime * .14)).r, foot = uTall * .0117, up = smoothstep(uRise, uRise - .16, y) * pow(1. - y, 1.6) * /* It begins where the flame ends. */ smoothstep(foot * .5, foot * 1.25, y), light = (line * 1.25 + soft * .5 * (.35 + run)) * up * vC.a; if (light < .004) discard;
            float day = 1. - uNight; show(mix(mix(vC.rgb, vC.rgb * vC.rgb * .75, day * .8), vec3(1.35, 1.3, 1.2), line * mix(.5, .7, day)) * light, light * .42 * day); return;
          }
          float r = length(vP); if (r > 1.) discard;
          if (vK.x < 2.5) { float star = exp(-abs(vP.x * vP.y) * 120.) * exp(-r * 4.2); show(vC.rgb * (exp(-r * r * 11.) * .75 + star * .9) * (1. - r) * vC.a, 0.); return; }
          show(mix(vC.rgb, vec3(1.4, 1.3, 1.1), .3) * (exp(-r * r * 9.) * .7 + smoothstep(.26, .06, r) * 1.5) * (1. - r) * vC.a, 0.);
        }` }), options.direct)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 56; this.mesh.visible = false
  }
  /** Puts the fire on its altar and lights the gems that have been given. */
  stand(p: Plot, y: number, g: Glen) {
    this.at.value.set(p.x, y, p.z, p.face * Math.PI / 180); this.mesh.visible = true; const level = altarLevel(g), set = (i: number, there: boolean) => this.lit.setW(4 + i, there ? 1 : 0)
    for (const [god, q] of GODS.entries()) { for (const [i, gift] of q.gifts.entries()) set(god * 3 + i, gifted(g, gift.id)); set(12 + god, level > 2) } set(16, level > 3); this.lit.needsUpdate = true
  }
  /** Which light the altar throws on the ground: whose it is, or -1. */
  whose(g: Glen) { return burning(g) ? g.gods.asked : -1 }
  update(g: Glen, now: number, dt: number, dark: number) {
    if (!this.mesh.visible) return; const left = burning(g) / FLAME, v = g.gods.visit, called = !!v?.called && awaited(g), god = called ? v!.god : this.whose(g), p = v ? (g.t - v.from) / (v.until - v.from) : 0
    // Somebody has just laid something on the altar.
    if (g.gods.flame > this.flame + 1) { if (this.flame >= 0 && called && g.t - v!.from < 20) this.flare = 1; this.flame = g.gods.flame } this.flare = Math.max(0, this.flare - dt * .34)
    this.to.fromArray(god < 0 ? EMBER : HUES[god]); this.hue.value.lerp(this.to, Math.min(1, dt * 2.4)); /* It leaps out through the roof and sinks behind its rim while it burns down. */ const tall = (left > 0 ? 1.9 + 3.2 * left : .42) + 3 * this.flare * this.flare; this.tall.value += (tall * (1 + .05 * Math.sin(now * 5.3) * Math.sin(now * 3.1)) - this.tall.value) * Math.min(1, dt * 3.4)
    const bright = called ? p < .5 ? 1 : 1 - .72 * Math.min(1, (p - .5) * 4) : left > 0 ? (.1 + .12 * dark) * left : 0; this.rise.value = bright > .01 ? Math.min(1.2, this.rise.value + dt * (called ? .75 : .3)) : 0; this.beam.value += (bright - this.beam.value) * Math.min(1, dt * 2)
    this.much.value = Math.min(1, g.gods.gifts.reduce((n, l) => n + l, 0) / 18 + (left > 0 ? .22 : 0) + (called ? .5 : 0))
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
