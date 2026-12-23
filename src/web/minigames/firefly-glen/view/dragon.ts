// The cloud dragon. Its body is one long tube that follows a line through the air; head, paws and the tuft of the tail are models.
import * as THREE from 'three'
import type { Seen } from './cranes'
import { graded } from './far'
import type { XZ } from '../world'
import type { Kit } from './kit'
import { glenMaterial, SHY, solidMaterial, type Look } from './look'
import { lightWith } from './pieces'
import { Route, type Rock } from './routes'
import { Sheets } from './sheets'

const KNOTS = 30, D = Math.PI / 180
/** Thickness along the body: a slender neck, a full chest, and a long tail that runs out. */
const GIRTH = /* glsl */`float girth(float v) { return (.62 + .38 * smoothstep(0., .16, v)) * (1. - .16 * smoothstep(.2, .3, v) * smoothstep(.62, .4, v)) * mix(1., .1, pow(smoothstep(.42, 1., v), 1.25)); }`
const girth = (v: number) => { const s = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }; return (.62 + .38 * s(0, .16, v)) * (1 - .16 * s(.2, .3, v) * s(.62, .4, v)) * (1 + (.1 - 1) * s(.42, 1, v) ** 1.25) }
/** `part`: 0 skin, 1 mane; then how far along, how far round or out, and which way. */
function body(fine: number) {
  const s = new Sheets(), rows = Math.round(150 * fine), sides = Math.round(16 * fine)
  s.sheet(sides, rows, (u, v) => [v, Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2)], (u, v) => [0, v, u, 0], true)
  // Two rows of hair on the back that lean apart.
  for (const k of [-1, 1]) s.sheet(rows, 3, (u, v) => [u, .9 + v, k * (.03 + .22 * v)], (u, v) => [1, u, v, k])
  return s.build()
}
const VERTEX = /* glsl */`
  attribute vec4 part; varying vec4 vPart; varying float vSize; uniform vec4 uLine[${KNOTS}]; uniform float uSize; ${GIRTH}
  vec4 knot(int i) { return uLine[clamp(i, 0, ${KNOTS - 1})]; }
  void main() {
    float v = part.y, f = v * ${(KNOTS - 1).toFixed(1)}; int i = int(min(floor(f), ${(KNOTS - 2).toFixed(1)})); float t = f - float(i); vec4 a = knot(i - 1), b = knot(i), c = knot(i + 1), d = knot(i + 2);
    vec4 p = b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a))); vec3 way = normalize((c - a + t * (4. * a - 10. * b + 8. * c - 2. * d + t * (9. * (b - c) + 3. * (d - a)))).xyz);
    vec3 side = normalize(cross(way, vec3(0., 1., 0.))), up = cross(side, way); float lean = p.w, r = girth(v) * uSize; vec3 u2 = up * cos(lean) + side * sin(lean), s2 = side * cos(lean) - up * sin(lean); vec3 at, n; vPart = part; vSize = r;
    if (part.x < .5) { n = normalize(u2 * position.y + s2 * position.z); at = p.xyz + (u2 * position.y * 1.06 + s2 * position.z * .94) * r; }
    else { float o = part.z, wave = sin(v * 46. - uTime * 3.1 + part.w) * .16 * o + sin(v * 13. - uTime * 1.6) * .2 * o; float high = (.62 + .75 * smoothstep(.14, .0, v) + .5 * smoothstep(.9, 1., v)) * uSize * mix(.6, 1., girth(v)); at = p.xyz + u2 * (r * .88 + o * high) + s2 * (part.w * (.03 + .26 * o) + wave) * high + way * o * o * high * .85; n = normalize(s2 * part.w + u2 * .4); }
    place(modelMatrix * vec4(at, 1.), n);
  }`
const FRAGMENT = /* glsl */`
  varying vec4 vPart; varying float vSize; uniform float uLong;
  const vec3 JADE = vec3(.035, .25, .25), DEEP = vec3(.022, .11, .2), SHELL = vec3(.6, .5, .33), GOLD = vec3(.7, .37, .045), CORAL = vec3(.66, .13, .06);
  void main() {
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 eye = normalize(cameraPosition - vWorld), c; float v = vPart.y, px = fwidth(v) * uLong / max(vSize, .02), near = 1. - smoothstep(.1, .42, px), glow = .2, gloss = .3, soft = 0.;
    if (vPart.x < .5) {
      // vPart.z runs round the body from the middle of the back.
      float a = abs(vPart.z - .5) * 2., back = a; float belly = smoothstep(.36, .3, a); vec2 s = vec2(v * uLong * 3.1, vPart.z * 14.); s.y += .5 * mod(floor(s.x), 2.); vec2 f = fract(s) - vec2(.06, .5); float r = length(f * vec2(.86, 1.1)), own = rnd(floor(s));
      c = mix(JADE, DEEP, smoothstep(.55, 1., back)); c = mix(c, GOLD, .75 * smoothstep(.9, .97, back)); c *= .86 + .28 * own; c *= 1. - .5 * near * smoothstep(.4, .6, r); c = mix(c, mix(GOLD, vec3(.35, .6, .5), own), near * .5 * smoothstep(.12, .0, abs(r - .43)));
      vec3 plate = SHELL * (1. - .36 * near * smoothstep(.34, .5, abs(fract(v * uLong * 1.9) - .5))); c = mix(c, plate, belly); c = mix(c, GOLD * .9, smoothstep(.05, .02, abs(a - .345)) * .8); gloss = mix((.16 + .16 * own) * (1. - .75 * near * smoothstep(.3, .56, r)), .14, belly);
      // At night a soft light runs along it from head to tail.
      float run = pow(.5 + .5 * sin(v * 15. - uTime * 1.25), 5.); glow = .2 + .3 * belly + 1.5 * run * (1. - belly * .6);
    } else {
      float o = vPart.z, k = v * uLong * 1.7 + vPart.w * .3, lock = abs(fract(k - o * .45) - .5) * 2., tip = 1. - .62 * lock * lock - .1 * rnd(vec2(floor(k - o * .45), 4.)); if (o > tip) discard;
      c = mix(CORAL, GOLD, smoothstep(.05, .6, o)); c = mix(c, vec3(.72, .6, .34), smoothstep(.7, 1., o / tip)); c *= 1. - .3 * near * smoothstep(.55, 1., lock); soft = 1.; glow = .5 + .6 * o;
    }
    vec3 light = lit(c, n, .3 + .4 * soft, 1.); light += soft * c * uSunCol * .16; float rim = pow(1. - clamp(abs(dot(eye, n)), 0., 1.), 2.6); light += (uSky * .3 + uSunCol * .05) * rim * (1. - .5 * soft);
    light += (uSunCol * .4 + uSky * .1) * gloss * pow(max(dot(reflect(-eye, n), uSun), 0.), 14.) * near; light += mix(c, vec3(.1, .5, .45), .35 * (1. - soft)) * vec3(1.1, 1.15, 1.) * uNight * glow; finish(light);
  }`

type Limb = { mesh: THREE.Mesh; at: number; side: number }
export class Dragon {
  readonly group = new THREE.Group(); readonly seen: Seen[] = []
  private readonly skin: THREE.Mesh; private readonly line = { value: Array.from({ length: KNOTS }, () => new THREE.Vector4()) }; private readonly size = { value: .6 }; private readonly long = { value: 16 }
  private route: Route | null = null; private key = ''; private s = 0; private level = 0; private fright = 0; private readonly limbs: Limb[] = []; private head: THREE.Group | null = null; private jaw: THREE.Mesh | null = null; private tuft: THREE.Mesh | null = null; private pearl: THREE.Mesh | null = null; private readonly stuff: THREE.ShaderMaterial; private readonly flame = { value: 0 }; private now = 0
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly w = new THREE.Vector3()
  constructor(look: Look, private readonly kit: Kit, direct: boolean) {
    this.skin = new THREE.Mesh(body(direct ? .55 : 1), glenMaterial(look, { vertex: VERTEX, fragment: FRAGMENT, direct, side: THREE.DoubleSide, defines: SHY, extra: { uLine: this.line, uSize: this.size, uLong: this.long } })); this.skin.frustumCulled = false; this.skin.castShadow = false; this.stuff = solidMaterial(look, { direct, snow: false, inside: true, shy: true }); this.group.add(this.skin); this.group.visible = false
  }
  private dress() {
    if (this.head || !this.kit.has('omen-dragon')) return; const make = (j: string) => { const g = this.kit.build([{ m: 'omen-dragon', j: [j] }], { split: 2, ground: false, key: 'omen-dragon:' + j }), m = new THREE.Mesh(g, this.stuff); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; return lightWith(graded(m), () => this.flame.value), m }
    this.head = new THREE.Group(); this.head.add(make('head')); this.jaw = make('jaw'); this.head.add(this.jaw); this.tuft = make('tuft'); this.pearl = make('pearl'); this.group.add(this.head, this.tuft, this.pearl)
    for (const [at, j] of [[.24, 'paw'], [.6, 'foot']] as const) for (const side of [-1, 1]) { const mesh = make(j); this.limbs.push({ mesh, at, side }); this.group.add(mesh) }
  }
  sync(w: { level: number; rocks: readonly Rock[]; tree: number; ground: (x: number, z: number) => number }, key: string) {
    this.group.visible = w.level > 0; if (key === this.key || !w.level) return; this.key = key; this.level = w.level; this.size.value = [.62, .85, 1.12][w.level - 1]; this.long.value = [17, 29, 46][w.level - 1]; this.dress()
    const big = w.level - 1, z = [-41, -43, -45][big], rx = [28, 38, 48][big], rz = [10, 13, 16][big], from = Math.max(16, w.tree * .62), was = this.route?.long
    this.route = new Route(Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2, k = 1 + .07 * Math.sin(a * 4 + 2); return { x: 1 + Math.sin(a) * rx * k, z: z + Math.cos(a) * rz * k } }), w.rocks, w.ground, { low: 10, room: 3 + this.size.value * 1.4, over: 13, soft: 5, high: t => from + 3.2 * Math.sin(t * Math.PI * 6) + 2.4 * Math.sin(t * Math.PI * 4 + 1) }); if (was) this.s *= this.route.long / was
  }
  tickle() { this.fright = 1 }
  /** Goes to the part of its round where somebody in front of the town sees it from the side for the longest while. `veiled` says how much is in the way at a place. */
  enter(veiled: (at: XZ & { y: number }) => number) {
    if (!this.route) return; let best = this.s, least = 1e9; for (let s = 0; s < this.route.long; s += 5) { this.s = s; let cost = 0; for (const on of [0, 10, 20, 30, 40]) { const at = this.later(on); cost += ((Math.abs(at.trail) - 100) / 30) ** 2 + 4 * veiled(at) } if (cost < least) { least = cost; best = s } }
    this.s = best; this.update(this.now, 0, this.flame.value / .4)
  }
  /** How long it is. */
  get metres() { return this.long.value }
  /** Where its head will be once it has flown so many metres more, and which way the front half of its body trails behind it, in degrees. */
  later(on: number) { const { a, b } = this; this.route?.spot(this.s + on, a); this.route?.spot(this.s + on - this.long.value * .48, b); return { x: a.x, y: a.y, z: a.z, trail: Math.atan2(b.x - a.x, b.z - a.z) / D } }
  /** A place on the body, `back` metres behind the nose. It winds as it goes, more so towards the tail. */
  private at(back: number, now: number, into: THREE.Vector3) { const r = this.size.value, k = back / this.long.value; this.route!.spot(this.s - back, into); this.route!.spot(this.s - back + .8, this.w); const dx = this.w.x - into.x, dz = this.w.z - into.z, l = Math.hypot(dx, dz) || 1, swing = Math.sin(back / (r * 5.2) - now * 1.15) * r * (.35 + 1.25 * k); into.x += -dz / l * swing; into.z += dx / l * swing; into.y += Math.sin(back / (r * 4.1) - now * 1.5 + 1) * r * (.3 + .85 * k) + Math.sin(this.fright * Math.PI) * 2.4 * Math.exp(-k * 5); return into }
  update(now: number, dt: number, dark: number) {
    this.now = now; if (!this.group.visible || !this.route) return; if (!this.head) this.dress()
    const { a, b, c, u, w } = this, r = this.size.value, long = this.long.value; this.fright = Math.max(0, this.fright - dt * .5); this.s += dt * (3.3 + this.level * .35) * (1 + .2 * Math.sin(now * .27) + this.fright * .8); this.flame.value = dark * .4
    for (let i = 0; i < KNOTS; i++) { this.at(i / (KNOTS - 1) * long + r * 1.1, now, a); this.line.value[i].set(a.x, a.y, a.z, .24 * Math.sin(i * .55 - now * .9)) }
    // Head, paws and tuft are carried by the line.
    const lay = (o: THREE.Object3D, back: number, size: number, nod: number, twist: number, drop: number, side: number) => { this.at(back, now, a); this.at(back - r * 1.2, now, b); b.sub(a).normalize(); b.y += nod; b.normalize(); w.set(-b.z, 0, b.x).normalize(); u.crossVectors(w, b).normalize(); a.addScaledVector(u, -drop).addScaledVector(w, side); w.multiplyScalar(-1); c.copy(w).multiplyScalar(Math.cos(twist)).addScaledVector(u, Math.sin(twist)); u.multiplyScalar(Math.cos(twist)).addScaledVector(w, -Math.sin(twist)); o.matrixAutoUpdate = false; o.matrix.makeBasis(c.multiplyScalar(size), u.multiplyScalar(size), b.multiplyScalar(size)).setPosition(a); o.matrixWorldNeedsUpdate = true }
    if (this.head) {
      lay(this.head, r * 1.02, r * 1.28, -.1 * Math.sin(now * .7), .08 * Math.sin(now * .5), -.1 * r, 0); this.jaw!.rotation.x = (6 + 7 * Math.max(0, Math.sin(now * .6)) + this.fright * 22) * D; lay(this.tuft!, long + r * 1.05, r * 1.15, 0, .3 * Math.sin(now * 1.4), 0, 0)
      for (const l of this.limbs) { const v = l.at, g = girth(v) * r; lay(l.mesh, v * long + r, r, .12 * Math.sin(now * 1.7 + l.side * 1.2 + v * 9), l.side * (.2 + .16 * Math.sin(now * 1.7 + v * 8 + l.side)), g * .55, l.side * g * .8); if (l.side > 0) l.mesh.matrix.scale(b.set(-1, 1, 1)) }
      // The pearl it plays with stays a little ahead.
      this.at(-r * 3.4, now, a); this.pearl!.position.set(a.x + Math.sin(now * 1.1) * r * .7, a.y + Math.sin(now * 1.9) * r * .5 + r * .3, a.z + Math.cos(now * .9) * r * .5); this.pearl!.scale.setScalar(r * 1.05); this.pearl!.rotation.y = now * .6
    }
    this.seen.length = 6; for (let i = 0; i < 6; i++) { const q = this.line.value[Math.round(i * i * .9)]; this.seen[i] = { x: q.x, y: q.y, z: q.z, r: r * 1.7 } }
  }
  dispose() { this.skin.geometry.dispose(); (this.skin.material as THREE.Material).dispose(); this.stuff.dispose() }
}
