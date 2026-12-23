// What the gods of the seasons have left with the town for good. Each of the twelve gifts can be seen from then on: petals
// and gold in the air, stars that fall, kites, flowers of ice on the water, a wheel of light behind the great tree, small
// sprites that dance, and trees that keep their blossom, their gold or their frost whatever the time of the year.
import * as THREE from 'three'
import { gifted, type Glen } from '../glen'
import { GIFTS, type GiftId } from '../gods'
import { dice, SQUARE, TREE } from '../world'
import { Halo } from './celestial'
import type { Dress, Tree } from './flora'
import { Lotuses, type Bed } from './icelotus'
import { Kites } from './kites'
import type { Look } from './look'
import { loose } from './loose'
import type { Relief } from './maps'
import { Rain } from './rains'
import { Stars } from './stars'

// ---- Trees ------------------------------------------------------------------------------------------------------------
type Spot = readonly [x: number, z: number, size: number]
const pair = (a: readonly [number, number, number], b: readonly [number, number, number]) => [new THREE.Color(...a), new THREE.Color(...b)] as const
/** Set by hand where neither a road nor a garden nor another tree needs the room: along both banks of the river, round the fields, and at the edge of the woods. */
const PEACHES: readonly Spot[] = [[-13.6, 7.4, .84], [-13.8, 10.2, .78], [-13, 11.9, .82], [-11.8, 14.6, .84], [-11, 16.3, .78], [-10, 18.1, .84], [-9.9, 19.8, .78], [-9.8, 21.4, .8], [-9.2, -9, .84], [-7.5, -4.6, .78], [-7.2, 7, .84], [-6.2, 8.7, .78], [-5.6, 10.6, .84], [-3.2, 17, .8], [-4.1, 20.6, .82]]
const GINKGOS: readonly Spot[] = [[-16.1, 13, 1.02], [-32.8, 11, 1], [-32.8, 7, .94], [-28.5, 4.5, 1.02], [-27, 13.6, .92], [-20, 21, 1.02], [-24, 21, .94], [-28, 21, 1], [-31, 16.4, .96]]
const FIRS: readonly Spot[] = [[-30.2, -8.5, 1], [-23.9, -14.8, .98], [-7.1, -19, .95], [13.2, -19.7, .98], [24.4, -23.2, 1.05]], BIRCHES: readonly Spot[] = [[-29.5, -11.3, 1.02], [-21.1, -14.8, .96], [-5.7, -21.1, 1], [10.4, -23.2, 1.04], [17.4, -21.8, 1]]
const blossom = pair([.64, .18, .3], [.79, .4, .49]), gold = pair([.7, .33, .02], [.86, .5, .05]), fir = pair([.12, .32, .42], [.33, .55, .66]), birch = pair([.17, .36, .52], [.38, .58, .74])
const DRESSES: Readonly<Record<'peaches' | 'ginkgo' | 'crystal', Dress>> = { peaches: { id: 'peaches', tints: () => blossom }, ginkgo: { id: 'ginkgo', tints: () => gold }, crystal: { id: 'crystal', tints: kind => kind === 'pine' ? fir : birch, gleam: .8 } }
const planted = (kind: Tree['kind'], spots: readonly Spot[], seed: number): Tree[] => { const roll = dice(seed); return spots.map(([x, z, s]) => ({ kind, x, z, s, turn: roll() * 6.28, tone: roll() })) }
const GROVES: readonly { id: keyof typeof DRESSES; trees: readonly Tree[] }[] = [{ id: 'peaches', trees: planted('blossom', PEACHES, 7001) }, { id: 'ginkgo', trees: planted('birch', GINKGOS, 7002) }, { id: 'crystal', trees: [...planted('pine', FIRS, 7003), ...planted('birch', BIRCHES, 7004)] }]
/** The trees the town has been given, each kind with its dress. */
export const groves = (g: Glen) => GROVES.filter(q => gifted(g, q.id)).map(q => ({ dress: DRESSES[q.id], trees: q.trees }))
/** By how much every tree has grown, and by how much the great one, once the god of summer has left its shade. */
export const SHADE = { trees: .1, great: .06 } as const

// ---- Flower sprites ----------------------------------------------------------------------------------------------------
/** Small winged lights: two rings over the square, one with the sun and one against it, and a third that climbs round the great tree. */
class Sprites {
  readonly mesh: THREE.Mesh; private readonly much = { value: 0 }; private readonly tree = { value: new THREE.Vector4() }
  constructor(look: Look, relief: Relief, options: { direct: boolean; rich: number }) {
    const roll = dice(5511), floor = relief.at(SQUARE.x, SQUARE.z), rings = [[5, 3.1, 2.1, .42], [6, 4.7, 3.3, -.3], [7, 0, 0, .34]] as const, trail = options.rich > .5 ? 9 : 4, way: number[] = [], own: number[] = [], xyz: number[] = [], part: number[] = [], index: number[] = []
    for (const [k, [n, r, y, w]] of rings.entries()) for (let i = 0; i < n; i++) { way.push(SQUARE.x, SQUARE.z, r, k === 2 ? -1 : floor + y + roll() * .5); own.push((i + .3 * roll()) / n, w * (.9 + .2 * roll()), roll(), .36 + .1 * roll()) }
    // One light, four wings, and a trail of sparks.
    for (let k = 0; k < 5 + trail; k++) { xyz.push(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0); part.push(k, k, k, k); index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3) }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index); g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(way), 4)); g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4)); g.instanceCount = way.length / 4
    this.mesh = new THREE.Mesh(g, loose(look, { direct: options.direct, extra: { uMuch: this.much, uTree: this.tree },
      vertex: /* glsl */`
        attribute float part; attribute vec4 way, own; uniform float uMuch; uniform vec4 uTree; varying vec2 vP; varying vec4 vC; varying float vKind;
        vec3 path(float t) {
          float a = own.x * 6.2832 + t * own.y;
          if (way.w < 0.) { float up = .5 + .5 * sin(t * .11 + own.x * 6.2832); return vec3(uTree.x + cos(a) * uTree.w * (1.15 - .35 * up + .1 * sin(a * 3.)), uTree.y + uTree.z * (.12 + .4 * up) + .4 * sin(t * 1.3 + own.x * 30.), uTree.x * 0. + ${TREE.z.toFixed(1)} + sin(a) * uTree.w * (1.15 - .35 * up)); }
          float r = way.z * (1. + .16 * sin(a * 3. + own.x * 20.)); return vec3(way.x + cos(a) * r, way.w + .55 * sin(a * 2. + own.x * 9.) + .18 * sin(t * 1.7 + own.x * 30.), way.y + sin(a) * r);
        }
        void main() {
          float t = uTime, there = smoothstep(own.x, own.x + .1, uMuch * 1.1); vP = position.xy; vKind = part; if (there < .01) { vC = vec4(0.); gl_Position = vec4(2., 2., 2., 1.); return; }
          vec3 at = path(t), right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), high = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), p; float far = distance(cameraPosition, at), size = max(own.w, far * .0042), dim = min(1., own.w / size), h = own.z * 4.;
          vec3 hue = h < 1. ? vec3(1., .5, .68) : h < 2. ? vec3(1., .72, .42) : h < 3. ? vec3(.74, .6, 1.) : vec3(.55, .92, .74);
          if (part < .5) { p = at + (right * position.x + high * position.y) * size * 1.5; vC = vec4(hue, there * mix(.6, 1., dim) * (.8 + .2 * sin(t * 3. + own.x * 50.))); }
          else if (part < 4.5) {
            // Two wings on each side, the front pair longer than the one behind it.
            vec3 ahead = normalize(path(t + .1) - at), side = normalize(cross(vec3(0., 1., 0.), ahead)), up = cross(ahead, side); float s = part < 2.5 ? 1. : -1., front = mod(part, 2.), flap = sin(t * 12. + own.x * 40. - (1. - front) * .7) * .8 + .42;
            vec3 out_ = normalize(side * s * cos(flap) + up * sin(flap)), along = normalize(out_ + ahead * mix(-.8, .5, front)), across = normalize(cross(along, cross(ahead, out_))); float len = size * mix(.95, 1.3, front); p = at + along * (position.y * .5 + .5) * len + across * position.x * len * .42; vC = vec4(hue, there);
          } else {
            float age = (part - 5. + fract(t * 8. + own.x * 7.)) * .13, k = age / ${(trail * .13).toFixed(2)}; p = path(t - age) - vec3(0., age * age * .7, 0.) + vec3(sin(part * 9.), cos(part * 7.), sin(part * 5.)) * .12 * age; p += (right * position.x + high * position.y) * max(.13, far * .0016) * (1. - .5 * k); vC = vec4(hue, there * (1. - k) * mix(.5, 1., dim));
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragment: /* glsl */`
        varying vec2 vP; varying vec4 vC; varying float vKind;
        void main() {
          if (vC.a < .004) discard; float r = length(vP);
          if (vKind < .5) { if (r > 1.) discard; show((mix(vC.rgb, vec3(1.), .35) * exp(-r * r * 5.) * mix(.32, .7, uNight) + vec3(1.5, 1.4, 1.2) * exp(-r * r * 90.) * 1.3) * (1. - r) * vC.a, exp(-r * r * 90.) * .6 * vC.a); return; }
          if (vKind < 4.5) {
            // A petal for a wing: narrow at its root, round at the tip, pale along its rim.
            float y = vP.y * .5 + .5, wide = sin(3.1416 * pow(y, .72)) * .5 + .5 * smoothstep(0., .35, y) * smoothstep(1.02, .7, y), x = abs(vP.x), a = smoothstep(wide, wide - .22, x) * smoothstep(1., .93, y); if (a < .02) discard;
            vec3 c = mix(vec3(1.), vC.rgb, smoothstep(.05, .7, y)); c = mix(c, vec3(1.), smoothstep(wide - .42, wide - .1, x) * .55); lay(c * (uSky * .62 + uSunCol * .3 + uNight * .72), a * vC.a * .94, 1.); return;
          }
          if (r > 1.) discard; show(mix(vC.rgb, vec3(1.3, 1.2, 1.), .4) * (exp(-r * r * 7.) * .8 + smoothstep(.3, .05, r) * 1.3) * (1. - r) * vC.a * mix(.8, 1.1, uNight), 0.);
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 61.5; this.mesh.visible = false
  }
  set(share: number, foot: number, tall: number) { this.much.value = share; this.tree.value.set(TREE.x, foot, tall, 2.6 + tall * .2); this.mesh.visible = share > .01 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

// ---- All of it --------------------------------------------------------------------------------------------------------
/** Flowers of ice on the river, close to its banks, where neither a boat nor the jetty is in their way. */
const AFLOAT: readonly Bed[] = (([[-15.8, -13.6, .8], [-13, -11.5, .65], [-13.2, -9.4, .95], [-13, -8.4, .5], [-9.5, -4, .7], [-10.9, -1.9, .9], [-9.2, .2, .75], [-11.6, 4.8, .9], [-11.9, 5.9, .5], [-9.2, 7.1, .65], [-11.5, 9.2, 1], [-7.4, 11.3, .75], [-8.9, 15.2, .9], [-6.1, 19.1, .75], [-7.9, 21, .85]]) as readonly Spot[]).map(([x, z, size], i) => ({ x, z, y: .04, size: size * 1.05, birth: -1 - i * .03, afloat: true }))
export type TokenParts = { look: Look; relief: Relief; direct: boolean; rich: number }
export type TokenView = { now: number; dt: number; camera: THREE.Camera; dark: number; /** 0 a clear sky, 1 heavy cloud. */ grey: number; rain: number; /** How high the great tree is, and where its foot stands. */ tall: number; foot: number; /** How much of the picture belongs to a god that is here right now. */ show: number; /** The way down to the halls is in the picture. */ below: boolean }
type Token = { there: number; show(k: number, s: TokenView): void; object: THREE.Object3D; dispose(): void }

export class Tokens {
  readonly group = new THREE.Group(); /** Set by the stage: gets the shaders of something ready before it is seen. */ prepare: (o: THREE.Object3D) => void = () => {}
  private readonly kept = new Map<GiftId, Token | null>(); private fresh = true; private readonly crown = new THREE.Vector3()
  constructor(private readonly o: TokenParts) { this.group.name = 'tokens' }
  private make(id: GiftId): Omit<Token, 'there'> | null {
    const { look, direct, rich, relief } = this.o, few = (n: number) => Math.round(n * rich), air = (r: Rain, at: readonly [number, number, number], half: readonly [number, number, number], much: (s: TokenView) => number) => { r.at.value.set(...at); r.half.value.set(...half); return { object: r.mesh, show: (k: number, s: TokenView) => { const w = look.uWind.value; r.blow.value.set(w.x, w.y, .2 + w.z * .35); r.set(k * much(s)) }, dispose: () => r.dispose() } }
    if (id === 'petals') return air(new Rain(look, 'petal', few(520), direct, { size: .26, fall: 1, seed: 71 }), [0, 15, -4], [40, 16, 27], s => (.62 + .3 * Math.sin(s.now * .06)) * (1 - s.show) * (1 - .6 * s.rain))
    if (id === 'barns') return air(new Rain(look, 'gold', few(260), direct, { size: .075, fall: .7, seed: 73 }), [0, 9, 0], [36, 9.5, 23], s => (1 - s.dark) * (1 - s.show) * (1 - .7 * s.grey))
    if (id === 'starfall') { const o = new Stars(look, few(130), direct, { seed: 81 }); o.at.value.set(0, 0, -2); o.half.value.set(38, 0, 24); return { object: o.mesh, show: (k, s) => o.set(k * s.dark * (1 - s.grey) * (1 - s.show)), dispose: () => o.dispose() } }
    if (id === 'sunwheel') { const o = new Halo(look, 1, direct, 57); return { object: o.mesh, show: (k, s) => { o.update(this.crown.set(TREE.x, s.foot + s.tall * .66, TREE.z), s.camera.position, s.tall * .6, k * s.dark * .62 * (1 - .5 * s.grey) * (1 - s.show), 1, s.tall * .34) }, dispose: () => o.dispose() } }
    if (id === 'kites') { const o = new Kites(look, direct, 'few'); return { object: o.group, show: (k, s) => o.set(.7, k * (1 - s.dark) * (1 - s.rain) * (1 - s.show), s.tall), dispose: () => o.dispose() } }
    if (id === 'icelotus') { const o = new Lotuses(look, direct, rich > .5 ? 'plain' : 'rough', AFLOAT); return { object: o.mesh, show: k => o.set(.5, 60, k), dispose: () => o.dispose() } }
    if (id === 'sprites') { const o = new Sprites(look, relief, { direct, rich }); return { object: o.mesh, show: (k, s) => o.set(k * (1 - s.show) * (1 - .8 * s.rain), s.foot, s.tall), dispose: () => o.dispose() } }
    return null
  }
  update(g: Glen, s: TokenView) {
    const next = GIFTS.find(q => gifted(g, q.id) && !this.kept.has(q.id)); if (next) { const made = this.make(next.id); this.kept.set(next.id, made && { ...made, there: this.fresh ? 1 : 0 }); if (made) { this.group.add(made.object); this.prepare(made.object) } } else this.fresh = false
    // Something new comes slowly out of the light.
    for (const t of this.kept.values()) if (t) { t.there = Math.min(1, t.there + s.dt / 5); t.show(s.below ? 0 : t.there * t.there * (3 - 2 * t.there), s) }
  }
  dispose() { for (const t of this.kept.values()) t?.dispose() }
}
