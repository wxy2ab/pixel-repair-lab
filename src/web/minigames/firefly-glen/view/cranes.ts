// Paper cranes that fly in wedges over the clouds, and lotus lamps that ride down the river: small things in great numbers.
import * as THREE from 'three'
import { dice } from '../maths'
import { BOX, river } from '../world'
import { around, graded } from './far'
import { glenMaterial, type Look } from './look'
import { Route, type Rock } from './routes'
import { each, Sheets, type V3 } from './sheets'

export type Seen = { x: number; y: number; z: number; r: number }
type RGB = readonly [number, number, number]

// ---- Paper cranes ----------------------------------------------------------------------------------------------------
function crane() {
  const s = new Sheets(), both = (list: (k: number) => readonly (readonly [V3, V3, V3])[]) => [...list(1), ...list(-1).map(([a, b, c]) => [a, c, b] as const)]
  s.fold(both(k => {
    const m: V3 = [0, .03, k * .07], f: V3 = [.2, .03, 0], b: V3 = [-.2, .03, 0], top: V3 = [0, .19, 0], q: V3 = [0, -.12, 0], n: V3 = [.53, .42, 0], nf: V3 = [.55, .37, k * .022], tail: V3 = [-.66, .42, 0]
    return [[f, top, m], [top, b, m], [f, m, q], [m, b, q], [n, [.17, .08, 0], [.12, 0, k * .04]], [n, [.12, 0, k * .04], [.12, -.08, 0]], [n, nf, [.71, .29, 0]], [tail, [-.12, 0, k * .04], [-.17, .08, 0]], [tail, [-.12, -.08, 0], [-.12, 0, k * .04]]]
  }), (p, f) => [0, p[0], p[1], f])
  s.fold(both(k => { const a: V3 = [.18, .04, k * .05], b: V3 = [-.18, .04, k * .05], c: V3 = [.14, .05, k * .4], d: V3 = [-.17, .05, k * .4], tip: V3 = [-.05, .07, k * .82]; return [[a, b, c], [c, b, d], [c, d, tip]] }), p => [1, Math.abs(p[2]) - .05, p[0], Math.sign(p[2])])
  return s.build()
}
const PAPERS: readonly (readonly [RGB, RGB])[] = [[[.6, .58, .54], [.62, .07, .05]], [[.6, .07, .045], [.62, .42, .12]], [[.62, .3, .34], [.6, .56, .52]], [[.05, .12, .27], [.56, .56, .54]], [[.6, .4, .07], [.6, .12, .05]], [[.1, .3, .24], [.58, .54, .44]], [[.6, .58, .54], [.09, .2, .42]], [[.3, .16, .42], [.6, .5, .56]]]
const CRANES = 240
/** So many fly together. */
export const WEDGE = 9
export class Cranes {
  readonly group = new THREE.Group(); readonly seen: Seen[] = []
  private readonly mesh: THREE.InstancedMesh; private routes: Route[] = []; private key = ''; private readonly birds: { route: number; s: number; side: number; up: number; own: number; size: number; pace: number; fright: number }[] = []; private readonly beat: THREE.InstancedBufferAttribute
  private readonly m = new THREE.Matrix4(); private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly w = new THREE.Vector3()
  constructor(look: Look, direct: boolean) {
    const g = crane(); this.beat = each(g, 'beat', 4, CRANES, true); each(g, 'hueA', 3, CRANES); each(g, 'hueB', 3, CRANES)
    this.mesh = new THREE.InstancedMesh(g, glenMaterial(look, { direct, side: THREE.DoubleSide,
      vertex: /* glsl */`
        attribute vec4 part, beat; attribute vec3 hueA, hueB; varying vec4 vPart; varying vec3 vA, vB; varying float vOwn;
        void main() {
          vec3 p = position, n = normal; vPart = part; vA = hueA; vB = hueB; vOwn = beat.z;
          if (part.x > .5) {
            float k = part.w, a = sin(beat.x) * beat.y + .16, b = sin(beat.x - 1.) * beat.y * .55 + .1, near = min(part.y, .35), far = max(part.y - .35, 0.);
            p.y += sin(a) * near + sin(a + b) * far; p.z = k * (.05 + cos(a) * near + cos(a + b) * far); float t = a + b * step(.35, part.y); n = vec3(n.x, n.y * cos(t) + k * n.z * sin(t), n.z * cos(t) - k * n.y * sin(t));
          }
          place(modelMatrix * instanceMatrix * vec4(p, 1.), normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n));
        }`,
      fragment: /* glsl */`
        varying vec4 vPart; varying vec3 vA, vB; varying float vOwn;
        void main() {
          vec3 n = normalize(vN); float back = gl_FrontFacing ? 0. : 1.; if (back > .5) n = -n; vec3 c = mix(vA, vec3(.6, .57, .51), .8 * back); float px = fwidth(vPart.y) + 1e-4, near = 1. - smoothstep(.02, .05, px), kind = floor(vOwn * 4.);
          if (vPart.x > .5) {
            vec2 q = vec2(vPart.z, vPart.y) * 9.; float d;
            if (kind < 1.) { q.x += .5 * mod(floor(q.y), 2.); d = smoothstep(.3, .24, length(fract(q) - .5)); }
            else if (kind < 2.) { q.x += .5 * mod(floor(q.y * 1.6), 2.); vec2 f = vec2(fract(q.x) - .5, fract(q.y * 1.6)); float r = length(f * vec2(1., .7)); d = smoothstep(.09, .04, abs(r - .42)) + smoothstep(.07, .03, abs(r - .22)); }
            else if (kind < 3.) d = smoothstep(.12, .07, abs(fract(q.y * .55) - .5)) + smoothstep(.05, .02, abs(fract(q.y * .55) - .22));
            else { vec2 f = fract(q * .8) - .5; float r = length(f), a = atan(f.y, f.x); d = smoothstep(.04, 0., r - .2 - .14 * abs(cos(a * 2.5))); }
            c = mix(c, vB, clamp(d, 0., 1.) * .85 * near * (1. - .7 * back)); c = mix(c, vB, smoothstep(.055, .035, abs(vPart.y - .77)) * .6);
          }
          vec3 light = lit(c, n, .35, 1.) + c * uSunCol * .16 * max(dot(-n, uSun), 0.); light += c * vec3(1.25, 1., .72) * uNight * .62; finish(light);
        }` }), CRANES); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0; this.group.add(this.mesh)
    const roll = dice(1207), A = g.attributes.hueA, B = g.attributes.hueB
    for (let i = 0; i < CRANES; i++) {
      // The first of every wedge flies ahead, the others behind it to the left and right.
      const k = i % WEDGE, wedge = Math.floor(i / WEDGE), row = Math.ceil(k / 2), side = k % 2 ? 1 : -1, paper = PAPERS[Math.floor(roll() * PAPERS.length)]
      this.birds.push({ route: wedge % 3 === 2 ? 1 : 0, s: -wedge * 13.5 - row * 1.55 + (roll() - .5) * .5, side: side * row * 1.35 + (roll() - .5) * .4, up: row * .16 + (roll() - .5) * .5 + (wedge % 3 - 1) * 1.5, own: roll(), size: 1.5 + roll() * .55, pace: 0, fright: 0 }); A.setXYZ(i, ...paper[0]); B.setXYZ(i, ...paper[1])
    }
  }
  sync(w: { level: number; granted: number; rocks: readonly Rock[]; ground: (x: number, z: number) => number }, key: string) {
    this.mesh.count = w.level ? Math.min([45, 126, CRANES][w.level - 1], 27 + Math.floor(w.granted * .3)) : 0; if (key === this.key) return; this.key = key
    const lay = (x: number, z: number, rx: number, rz: number, high: (t: number) => number) => new Route(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, k = 1 + .13 * Math.sin(a * 3 + 1); return { x: x + Math.sin(a) * rx * k, z: z + Math.cos(a) * rz * k } }), w.rocks, w.ground, { low: 10, room: 3.4, over: 15, soft: 3, high })
    const wide = w.level > 2
    this.routes = [lay(wide ? -10 : -44, wide ? -37 : -20, wide ? 72 : 33, wide ? 21 : 19, t => (wide ? 29 : 21) + 4.5 * Math.sin(t * Math.PI * 4 + .6)), lay(-50, -14, 25, 21, t => 17 + 3.4 * Math.sin(t * Math.PI * 6))]
  }
  tickle(i: number) { const first = Math.floor(i / WEDGE) * WEDGE; for (let k = first; k < Math.min(first + WEDGE, this.mesh.count); k++) this.birds[k].fright = 1 }
  update(now: number, dt: number) {
    const { a, b, c, u, w } = this; this.seen.length = this.mesh.count
    for (let i = 0; i < this.mesh.count; i++) {
      const f = this.birds[i], route = this.routes[f.route]; f.fright = Math.max(0, f.fright - dt * .4); f.s += dt * (3.1 + .25 * Math.sin(now * .2 + Math.floor(i / WEDGE)) + f.fright * 2.4); const up = f.up + .3 * Math.sin(now * .9 + f.own * 9) + f.fright * f.fright * 2.2 * f.own, side = f.side * (1 + f.fright) + .25 * Math.sin(now * .6 + f.own * 20)
      route.spot(f.s, a); route.spot(f.s + 1.4, b); route.spot(f.s + 5, c); b.sub(a); b.y *= .8; b.normalize(); const turn = Math.atan2(c.x - a.x, c.z - a.z) - Math.atan2(b.x, b.z), bend = Math.atan2(Math.sin(turn), Math.cos(turn)); w.set(-b.z, 0, b.x).normalize(); a.addScaledVector(w, side); a.y += up
      u.crossVectors(w, b).normalize(); const roll = Math.max(-.6, Math.min(.6, -bend * .9)); u.multiplyScalar(Math.cos(roll)).addScaledVector(w, Math.sin(roll)).normalize(); w.crossVectors(b, u).normalize(); this.m.makeBasis(b, u, w).scale(c.setScalar(f.size)).setPosition(a); this.mesh.setMatrixAt(i, this.m)
      // They beat their wings for a while and then sail on them.
      const sail = Math.sin(now * .42 + f.own * 3 + Math.floor(i / WEDGE) * 1.7) > .45 ? 1 : 0; f.pace += ((sail ? .16 : .62) + f.fright * .2 - f.pace) * Math.min(1, dt * 2); this.beat.setXYZW(i, now * (4.6 + f.own * 1.2) + f.own * 20, f.pace, f.own, 0); this.seen[i] = { x: a.x, y: a.y, z: a.z, r: f.size * .7 }
    }
    if (this.mesh.count) { this.mesh.instanceMatrix.needsUpdate = true; this.beat.needsUpdate = true }
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose() }
}

// ---- Lotus lamps -----------------------------------------------------------------------------------------------------
function lotus() {
  const s = new Sheets(), petals = (n: number, turn: number, long: number, wide: number, from: number, to: number, ring: number) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + turn, ca = Math.cos(a), sa = Math.sin(a)
      s.sheet(4, 5, (u, v) => { let r = .07, y = .05; const steps = 8; for (let k = 0; k < steps; k++) { const t = (k + .5) / steps * v, tilt = from + (to - from) * t; r += Math.cos(tilt) * long * v / steps; y += Math.sin(tilt) * long * v / steps } const w = wide * Math.sin(Math.PI * Math.min(1, .1 + v * .9) ** .82) * (u * 2 - 1), cup = (u * 2 - 1) ** 2 * .06 * (1 - v * .4); return [ca * (r - cup * .6) - sa * w, y + cup, sa * (r - cup * .6) + ca * w] }, (u, v) => [0, v, u, ring]) }
  }
  petals(9, 0, .56, .15, .02, .75, 0); petals(8, .35, .5, .145, .5, 1.35, 1); petals(6, .1, .4, .12, .95, 1.75, 2)
  s.sheet(8, 4, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI; return [Math.cos(a) * Math.sin(b) * .1, .17 + Math.cos(b) * .13, Math.sin(a) * Math.sin(b) * .1] }, (_u, v) => [2, v, 0, 0], true)
  s.sheet(18, 2, (u, v) => { const a = .16 + u * (Math.PI * 2 - .32), r = v * .74 * (1 + .03 * Math.sin(u * 40)); return [Math.cos(a) * r, .012 + v * v * .035, Math.sin(a) * r] }, (u, v) => [1, v, u, 0])
  return s.build()
}
const LAMPS = 64, STEPS = (() => { let sum = 0; const at = [0]; for (let i = 1; i < river.length; i++) { sum += Math.hypot(river[i].x - river[i - 1].x, river[i].z - river[i - 1].z); at.push(sum) } return at })(), LONG = STEPS[STEPS.length - 1]
/** Over the edge of the valley the lamps go on, out and down to the clouds. */
const BEYOND = 17
export class LotusLamps {
  readonly group = new THREE.Group(); readonly seen: Seen[] = []; private readonly mesh: THREE.InstancedMesh; private readonly paint: THREE.InstancedBufferAttribute; private count = 0; private past = false; private readonly nudge = new Float32Array(LAMPS)
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3(); private readonly own: { at: number; side: number; size: number; hue: number; turn: number }[] = []
  constructor(look: Look, direct: boolean) {
    const g = lotus(); this.paint = each(g, 'paint', 4, LAMPS, true)
    this.mesh = new THREE.InstancedMesh(g, glenMaterial(look, { direct, side: THREE.DoubleSide,
      vertex: 'attribute vec4 part, paint; varying vec4 vPart, vPaint; void main() { vPart = part; vPaint = paint; vec3 p = position; if (part.x < .5) p.xz *= 1. + .05 * sin(uTime * .8 + paint.y * 20.) * part.y; place(modelMatrix * instanceMatrix * vec4(p, 1.), normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal)); }',
      fragment: /* glsl */`
        varying vec4 vPart, vPaint;
        void main() {
          vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c; float glow; float flame = .86 + .14 * sin(uTime * 5. + vPaint.y * 40.) * sin(uTime * 3.1 + vPaint.y * 17.);
          if (vPart.x < .5) { vec3 tip = mix(vec3(.66, .13, .25), vec3(.62, .3, .1), vPaint.x), base = mix(vec3(.62, .5, .48), vec3(.62, .55, .4), vPaint.x); c = mix(base, tip, smoothstep(.2, 1.05, vPart.y + .1 * (1. - vPart.w))); c *= 1. - .16 * smoothstep(.75, 1., abs(fract(vPart.z * 5.) - .5) * 2.) * (1. - vPart.y); glow = (1.3 - vPart.y * .85) * (.75 + .3 * vPart.w); }
          else if (vPart.x < 1.5) { c = mix(vec3(.05, .16, .05), vec3(.1, .24, .07), vPart.y); c *= 1. - .25 * smoothstep(.8, 1., abs(fract(vPart.z * 9.) - .5) * 2.); glow = .12 * (1. - vPart.y); }
          else { c = vec3(.7, .5, .16); glow = 3.4; }
          vec3 light = lit(c, n, .5, 1.) + c * uSunCol * .12; light += c * vec3(2.1, 1.35, .72) * glow * flame * (uNight * 1.15 + .04); finish(light * vPaint.z);
        }` }), LAMPS); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.count = 0; this.group.add(graded(this.mesh, around))
    const roll = dice(515); for (let i = 0; i < LAMPS; i++) this.own.push({ at: 0, side: roll() * 2 - 1, size: .6 + roll() * .34, hue: roll() < .3 ? 1 : 0, turn: roll() * 6.28 })
  }
  sync(level: number, letters: number) {
    const n = level ? Math.min([18, 38, LAMPS][level - 1], 12 + letters) : 0; if (n === this.count && this.past === level > 2) return; this.past = level > 2; const long = LONG + (this.past ? BEYOND : 0)
    // More lamps means less water between them.
    for (let i = this.count; i < n; i++) this.own[i].at = ((i * .618034) % 1) * long; this.count = this.mesh.count = n
  }
  tickle(i: number) { this.nudge[i] = 1 }
  update(now: number, dt: number) {
    const long = LONG + (this.past ? BEYOND : 0); this.seen.length = this.count
    for (let i = 0; i < this.count; i++) {
      const o = this.own[i]; o.at = (o.at + dt * (o.at > LONG ? 1.1 : .52)) % long; this.nudge[i] = Math.max(0, this.nudge[i] - dt * .6); let x: number, z: number, y = .03 + .025 * Math.sin(now * 1.3 + i), fade = Math.min(1, o.at / 2.4), tip = .05 * Math.sin(now * .9 + i * 2)
      if (o.at <= LONG) { let k = 1; while (k < STEPS.length - 1 && STEPS[k] < o.at) k++; const a = river[k - 1], b = river[k], f = (o.at - STEPS[k - 1]) / (STEPS[k] - STEPS[k - 1] || 1), half = a.half + (b.half - a.half) * f, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, side = (o.side + .25 * Math.sin(now * .21 + i)) * Math.max(0, half - .55); x = a.x + dx * f - dz / l * side; z = a.z + dz * f + dx / l * side; if (!this.past) fade *= Math.min(1, (BOX.z1 - .6 - z) / 1.6) }
      else { const t = (o.at - LONG) / BEYOND, end = river[river.length - 1]; x = end.x + o.side * (1.4 + t * 6.5) + Math.sin(now * .4 + i) * .5 * t; z = end.z + t * 11; y = .1 + t * .8 - t * t * 11; fade = Math.min(1, (1 - t) * 3); tip *= 1 + t * 3 }
      const hop = Math.sin(Math.min(1, this.nudge[i] * 1.4) * Math.PI) * .5; this.e.set(tip, o.turn + now * .12 * (o.side > 0 ? 1 : -1) + this.nudge[i] * this.nudge[i] * 7, tip * .8); this.m.compose(this.v.set(x, y + hop, z), this.q.setFromEuler(this.e), this.s.setScalar(Math.max(.001, o.size * fade))); this.mesh.setMatrixAt(i, this.m); this.paint.setXYZW(i, o.hue, i / LAMPS, 1, 0); this.seen[i] = { x, y: y + .25, z, r: .75 * fade }
    }
    if (this.count) { this.mesh.instanceMatrix.needsUpdate = true; this.paint.needsUpdate = true }
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose() }
}
