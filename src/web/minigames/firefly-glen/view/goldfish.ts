// Goldfish that swim through the air: round-bellied, with veils for tails. A picture card tells the graphics card how each one
// beats its tail and leans into a bend; the town only has to say where the school is.
import * as THREE from 'three'
import { dice } from '../maths'
import { TREE, type LandId, type XZ } from '../world'
import { isleById } from '../isles'
import { around, graded } from './far'
import { glenMaterial, SHY, type Look } from './look'
import { Route, type Rock } from './routes'
import { Sheets } from './sheets'

// ---- One fish --------------------------------------------------------------------------------------------------------
/** From the nose to the root of the tail: place, height above the middle line, depth below it, half the width. */
const BODY: readonly (readonly [number, number, number, number])[] = [[0, .012, .012, .014], [.03, .062, .06, .062], [.08, .115, .105, .115], [.16, .185, .16, .172], [.27, .262, .222, .22], [.4, .312, .275, .242], [.53, .305, .29, .232], [.66, .245, .24, .188], [.78, .168, .158, .118], [.88, .108, .098, .064], [.96, .088, .08, .04], [1, .084, .076, .034]]
const shapeAt = (t: number): [number, number, number] => {
  let i = 1; while (i < BODY.length - 1 && BODY[i][0] < t) i++; const p = BODY[Math.max(0, i - 2)], a = BODY[i - 1], b = BODY[i], q = BODY[Math.min(BODY.length - 1, i + 1)], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])))
  const out = [1, 2, 3].map(k => { const m0 = (b[k] - p[k]) / Math.max(.02, b[0] - p[0]) * (b[0] - a[0]), m1 = (q[k] - a[k]) / Math.max(.02, q[0] - a[0]) * (b[0] - a[0]), f2 = f * f, f3 = f2 * f; return Math.max(.004, (2 * f3 - 3 * f2 + 1) * a[k] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * b[k] + (f3 - f2) * m1) }); return out as [number, number, number]
}
/** `part`: what it is (0 body, 1 eye, 2 fin, 3 lip), then for fins how far out, how far across, and a number of their own. */
export function goldfish(fine: number): THREE.BufferGeometry {
  const s = new Sheets(), rows = Math.round(22 * fine), sides = Math.round(18 * fine)
  s.sheet(sides, rows, (u, v) => { const t = v ** 1.15, [up, down, wide] = shapeAt(t), a = u * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); return [.5 - t, n > 0 ? n * up : n * down, Math.sign(c) * Math.abs(c) ** .92 * wide] }, () => [0, 0, 0, 0], true)
  for (const side of [-1, 1]) {
    // Large round eyes, a little way out.
    const [, , w] = shapeAt(.17), ex = .33, ey = .052, ez = side * (w * .94), dir = new THREE.Vector3(.42, .12, side).normalize(), r = .07
    s.sheet(Math.round(12 * fine), Math.round(9 * fine), (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI; return [ex + Math.cos(a) * Math.sin(b) * r, ey + Math.cos(b) * r, ez + Math.sin(a) * Math.sin(b) * r] }, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, d = new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)); return [1, d.dot(dir), d.dot(new THREE.Vector3(.5, .72, side * .5).normalize()), side] }, true)
    // Fins at the breast, under the belly and near the tail.
    const fan = (x: number, y: number, z: number, from: number, to: number, long: number, out: number, own: number) => s.sheet(Math.round(7 * fine), Math.round(4 * fine), (u, v) => { const a = from + (to - from) * u, l = long * (.62 + .38 * Math.sin((.15 + u * .85) * Math.PI)) * v; return [x - u * .07 - Math.cos(a) * l, y - Math.sin(a) * l, z + side * out * l * (1 - .3 * v)] }, (u, v) => [2, v, u, own + side], false)
    fan(.17, -.1, side * .2, .1, 1.15, .36, .82, 3); fan(.02, -.24, side * .1, .55, 1.35, .32, .3, 5); fan(-.26, -.17, side * .05, .35, 1.2, .3, .22, 7)
    // Half of the double tail: a long upper lobe, a notch, and a longer lower one.
    s.sheet(Math.round(14 * fine), Math.round(10 * fine), (u, v) => {
      const a = 1.02 - 2.15 * u, long = 1.02 * Math.exp(-(((u - .17) / .2) ** 2)) + 1.36 * Math.exp(-(((u - .8) / .24) ** 2)) + .34, l = long * v
      return [-.47 - Math.cos(a) * l * (.98 - .1 * v), Math.sin(a) * l * .74 + (.5 - u) * .13 * (1 - v) - v * v * .2, side * (.012 + l * (.2 + .2 * Math.sin(u * Math.PI)) * (1 - .32 * v))]
    }, (u, v) => [2, v, u, 11 + side * .5], false)
  }
  // The sail on the back.
  s.sheet(Math.round(10 * fine), Math.round(5 * fine), (u, v) => { const t = .27 + .44 * u, [up] = shapeAt(t), l = (.44 - .3 * u + .05 * Math.cos(u * 9)) * v; return [.5 - t - l * (.45 + .3 * u), up * .95 + l * (.95 - .2 * u), 0] }, (u, v) => [2, v, u, 1], false)
  // A small round mouth.
  s.sheet(Math.round(10 * fine), 5, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, r = .026 + .013 * Math.cos(b); return [.497 + .014 * Math.sin(b), -.005 + Math.sin(a) * r, Math.cos(a) * r] }, () => [3, 0, 0, 0], true)
  return s.build()
}

const VERTEX = /* glsl */`
  attribute vec4 part, swim, paint; attribute vec3 hueA, hueB; varying vec4 vPart; varying vec3 vAt, vA, vB; varying vec4 vPaint;
  // swim: phase, beats per second, bend, strength. paint: pattern, own number, glow, size.
  vec3 along(vec3 p, out float slope) {
    float back = max(0., .32 - p.x), t = uTime * swim.y * 6.283 + swim.x, a = swim.w * .115 * pow(back, 1.35), k = back * 3.6 - t;
    p.z += a * sin(k) + swim.z * back * back * .42; slope = -(a * cos(k) * 3.6 + swim.w * .155 * pow(back, .35) * sin(k) + swim.z * back * .84); return p;
  }
  void main() {
    vec3 p = position, n = normal; float t = uTime * swim.y * 6.283 + swim.x;
    if (part.x > 1.5 && part.x < 2.5) {
      float v = part.y, tail = step(9., part.w), breast = step(2.5, abs(part.w)) * step(abs(part.w), 4.5);
      p += n * v * (.055 + .075 * tail) * sin(v * 4.6 + part.z * 3.4 - t * (tail > .5 ? 1. : .8) + part.w * 1.7) * (.5 + .5 * swim.w);
      p.y -= tail * v * v * .05 * sin(t * .5 + part.z * 2.); p.z += tail * v * v * .1 * sin(t * .5 + part.w); p.x += breast * v * .09 * sin(t * .7 + part.w); p.y += breast * v * .1 * cos(t * .7 + part.w);
    }
    float slope; p = along(p, slope); n = normalize(vec3(n.x - slope * n.z, n.y, n.z + slope * n.x)); vAt = position; vPart = part; vA = hueA; vB = hueB; vPaint = paint;
    vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); place(w, normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n));
  }`
const FRAGMENT = /* glsl */`
  varying vec4 vPart, vPaint; varying vec3 vAt, vA, vB;
  void main() {
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 eye = normalize(cameraPosition - vWorld), c; float gloss = 0., soft = 0., glow = 0., px = length(fwidth(vAt)) + 1e-5, seed = vPaint.y;
    if (vPart.x < .5) {
      vec2 q = vec2(vAt.x * .62 + seed * .37, vAt.z * .7 + vAt.y * .5 + seed * .61); vec4 m = nz(q); float high = smoothstep(-.18, .26, vAt.y), patches = m.r * .72 + m.g * .28 + high * .34 - .17;
      float where = smoothstep(vPaint.x - .035, vPaint.x + .035, patches); c = mix(vB, vA, where); c = mix(c, mix(vB, vec3(.6, .47, .32), .4), smoothstep(-.03, -.24, vAt.y) * .6);
      // Scales: small arcs in rows, each with a glint of its own.
      vec2 s = vec2((.5 - vAt.x) * 19., atan(vAt.y, abs(vAt.z) + .001) * 5.4); s.x += .5 * mod(floor(s.y), 2.); vec2 k = floor(s), f = fract(s) - vec2(.12, .5); float r = length(f * vec2(.95, 1.25)), near = (1. - smoothstep(.012, .05, px)) * smoothstep(.29, .2, vAt.x), own = rnd(k + seed);
      c *= 1. - near * (.3 * smoothstep(.44, .62, r) - .1 * smoothstep(.4, .1, r)); n = normalize(n + (vec3(f.x, 0., 0.) * -.5 + vec3(0., f.y, 0.)) * .55 * near); gloss = .55 + .9 * own * near;
      // The edge of the gills, a blush, and a darker nose.
      float gill = abs(length((vAt.xy - vec2(.34, -.03)) * vec2(1., .82)) - .165); c *= 1. - .32 * smoothstep(.016, .004, gill) * step(vAt.x, .32) * smoothstep(.24, .14, abs(vAt.y + .03));
      c = mix(c, vec3(.7, .14, .1), .5 * smoothstep(.085, .02, distance(vAt.xy, vec2(.29, -.075)))); glow = .75;
    } else if (vPart.x < 1.5) {
      // Gold round black, with two lights in it.
      float d = vPart.y; c = mix(vA * .8, vec3(.7, .4, .07), smoothstep(.42, .5, d)); c = mix(c, vec3(.012, .01, .014), smoothstep(.66, .71, d)); gloss = 1.4; float spark = smoothstep(.93, .955, vPart.z);
      vec3 light = lit(c, n, .3, 1.) + vec3(.9, .95, 1.) * spark * (.75 + .5 * uNight); light += uSunCol * .5 * pow(max(dot(reflect(-eye, n), uSun), 0.), 70.); finish(light); return;
    } else if (vPart.x < 2.5) {
      float v = vPart.y, ray = vPart.z * (vPart.w > 9. ? 13. : 7.), line = abs(fract(ray) - .5) * 2., near = 1. - smoothstep(.02, .07, px); if (v > 1. - .1 * near * (1. - line) - .02) discard;
      c = mix(vA, mix(vB, vA + .16, .45), smoothstep(.16, 1.05, v + (nz(vec2(vPart.z * .5 + seed, v * .2)).r - .5) * .5)); c *= 1. - .2 * near * smoothstep(.78, 1., line) * smoothstep(0., .3, v); c = mix(c, vec3(.72, .5, .24), .55 * smoothstep(.86, .98, v)); soft = 1.; gloss = .25; glow = .5 + .35 * v;
    } else { c = mix(vA, vec3(.6, .16, .13), .6) * .8; glow = .5; }
    vec3 light = lit(c, n, .3 + .5 * soft, 1.);
    // Sunlight shines through the veils, and at night the whole fish is a lantern.
    light += soft * c * uSunCol * (.05 + .3 * max(dot(-n, uSun), 0.)) * cloudShade(vWorld.xz); float rim = pow(1. - clamp(dot(eye, n), 0., 1.), 2.6); light += (uSky * .16 + uSunCol * .03) * rim * (1. - .6 * soft); light += (uSunCol * .16 + uSky * .08) * gloss * pow(max(dot(reflect(-eye, n), uSun), 0.), 26.);
    light += c * vec3(1.35, 1.05, .8) * uNight * vPaint.z * glow * (.8 + .4 * (1. - rim)); finish(light);
  }`

// ---- The schools -----------------------------------------------------------------------------------------------------
type RGB = readonly [number, number, number]
/** Back, belly, and how much of the fish the first colour covers. */
const COATS: readonly (readonly [RGB, RGB, number])[] = [
  [[.72, .05, .014], [.56, .5, .43], .5], [[.78, .19, .012], [.72, .36, .06], .4], [[.76, .08, .016], [.74, .27, .035], .46], [[.68, .2, .23], [.58, .5, .47], .5], [[.74, .13, .02], [.58, .53, .45], .58], [[.04, .036, .05], [.6, .22, .035], .47], [[.74, .33, .04], [.6, .5, .34], .5], [[.08, .14, .28], [.5, .52, .53], .52],
]
type Fish = { school: number; s: number; pace: number; size: number; side: number; up: number; own: number; coat: number; trick: number; beat: number }
type School = { land: LandId; route: Route; big: boolean }
/** Loops by land. The first one goes up the river, round the great tree and home along the cliff. */
const UP_RIVER: readonly XZ[] = [{ x: -7.6, z: 21 }, { x: -9.2, z: 12 }, { x: -10.5, z: 4 }, { x: -10.6, z: -4 }, { x: -11.6, z: -10 }, { x: -9.4, z: -17 }, { x: -4.5, z: -22.5 }, { x: 3, z: -24.6 }, { x: 10, z: -21 }, { x: 14.6, z: -15 }, { x: 16.4, z: -8 }, { x: 15.6, z: -1 }, { x: 16.8, z: 5 }, { x: 17.2, z: 12.5 }, { x: 19, z: 19 }, { x: 12, z: 23.6 }, { x: 2, z: 22.6 }]
const FIELDS: readonly XZ[] = [{ x: 5, z: 5.6 }, { x: -1.8, z: 3.4 }, { x: -9.6, z: 6 }, { x: -16.5, z: 10 }, { x: -25, z: 8.6 }, { x: -30.5, z: 3 }, { x: -25, z: -3.6 }, { x: -17, z: -3.6 }, { x: -9.8, z: -1.4 }, { x: -3.4, z: 1.2 }, { x: 4.6, z: -2.6 }, { x: 9.4, z: 1.6 }]
const ring = (x: number, z: number, rx: number, rz: number, n = 12, turn = 0): XZ[] => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + turn, k = 1 + .1 * Math.sin(a * 3 + x); return { x: x + Math.sin(a) * rx * k, z: z + Math.cos(a) * rz * k } })
const MOST = 48
export type Waters = { level: number; lands: readonly LandId[]; rocks: readonly Rock[]; /** Height of the great tree. */ tree: number; ground: (x: number, z: number) => number }

export class Goldfish {
  readonly group = new THREE.Group(); readonly fish: Fish[] = []
  /** Where every fish is right now, for fingers and for lamplight. */
  readonly seen: { x: number; y: number; z: number; r: number }[] = []
  private readonly near: THREE.InstancedMesh; private readonly swim: THREE.InstancedBufferAttribute; private schools: School[] = []; private key = ''; private readonly roll = dice(8808)
  private readonly m = new THREE.Matrix4(); private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly f = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly w = new THREE.Vector3()
  constructor(look: Look, options: { direct: boolean; rich: number }) {
    const g = goldfish(options.direct ? .62 : 1), put = (name: string, size: number) => { const v = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size); g.setAttribute(name, v); return v }
    this.swim = put('swim', 4); this.swim.setUsage(THREE.DynamicDrawUsage); put('paint', 4); put('hueA', 3); put('hueB', 3)
    this.near = new THREE.InstancedMesh(g, glenMaterial(look, { vertex: VERTEX, fragment: FRAGMENT, direct: options.direct, side: THREE.DoubleSide, defines: SHY }), MOST); this.near.castShadow = true; this.near.receiveShadow = false; this.near.frustumCulled = false; this.near.count = 0; this.group.add(graded(this.near, around))
  }
  /** Lays out the loops again whenever the town has changed its shape. */
  sync(w: Waters, key: string) {
    if (key === this.key) return; this.key = key; const { level, ground, rocks } = w, trunk: Rock = { x: TREE.x, z: TREE.z, r: 2.6 + w.tree * .09, top: 60 }, all = [...rocks, trunk], old = this.schools; this.schools = []
    if (!level) { this.fish.length = 0; this.near.count = 0; this.seen.length = 0; return }
    const lay = (land: LandId, points: readonly XZ[], big = false, high?: (t: number) => number) => this.schools.push({ land, big, route: new Route(points, all, ground, big ? { low: 12, room: 4.6, over: 13, high } : { low: 3.6, room: 2.1, over: 11 }) })
    lay('glen', UP_RIVER); if (level > 1) lay('glen', FIELDS); if (level > 2) { const h = Math.max(15, w.tree * .66); lay('glen', ring(-.5, -7.5, 25.5, 20, 14, .4), true, t => h + Math.sin(t * Math.PI * 4 + 1) * 3.4) }
    if (level > 1) for (const l of w.lands) { const i = isleById.get(l as 'wish'); if (i && (level > 2 || l === 'wish' || l === 'herb')) lay(l, ring(i.x, i.z, i.rx * .7, i.rz * .68)) }
    // Each fish keeps its place in the school. New ones join from behind.
    const want: Omit<Fish, 's' | 'trick'>[] = [], school = (n: number, k: number, from: number, to: number) => { for (let i = 0; i < n; i++) { const r = dice(k * 97 + i * 13 + 5); want.push({ school: k, pace: k, size: from + (to - from) * r() * r(), side: (r() - .5) * 4.2, up: (r() - .5) * 2.6, own: r() * 40, coat: Math.floor(r() * COATS.length), beat: 0 }) } }
    for (const [k, s] of this.schools.entries()) if (s.big) want.push({ school: k, pace: k, size: 7.4, side: 0, up: 0, own: 3.3, coat: 2, beat: 0 }); else if (k === 0) school([7, 10, 13][level - 1], k, 1.35, 2.3); else if (k === 1) school(level > 2 ? 9 : 6, k, 1.4, 2.2); else school(4, k, 1.3, 2.1)
    const kept = [...this.fish]; this.fish.length = 0; for (const [i, f] of want.slice(0, MOST).entries()) { const was = kept.find(o => o.school === f.school && o.own === f.own), long = this.schools[f.school].route.long, before = old[f.school]?.route.long ?? long; this.fish.push({ ...f, s: was ? was.s * long / before : i * 2.7 + this.roll() * 1.6, trick: was?.trick ?? 0 }) }
    const g = this.near.geometry, paint = g.attributes.paint, A = g.attributes.hueA, B = g.attributes.hueB; for (const [i, f] of this.fish.entries()) { const [a, b, much] = COATS[f.coat]; paint.setXYZW(i, much, f.own, f.size > 5 ? .8 : 1, f.size); A.setXYZ(i, ...a); B.setXYZ(i, ...b) } paint.needsUpdate = A.needsUpdate = B.needsUpdate = true; this.near.count = this.fish.length
  }
  /** Somersaults, because somebody has touched it. */
  tickle(i: number) { const f = this.fish[i]; if (f && f.trick <= 0) f.trick = 1 }
  update(now: number, dt: number) {
    this.seen.length = this.fish.length; const { a, b, c, f: ahead, u, w } = this
    for (const [i, f] of this.fish.entries()) {
      const { route, big } = this.schools[f.school], lazy = 1 + .22 * Math.sin(now * .23 + f.own), pace = (big ? 1.35 : 1.75) * lazy * (f.trick > 0 ? 1.5 : 1); f.s += pace * dt; f.trick = Math.max(0, f.trick - dt * (big ? .45 : .95))
      const drift = (s: number, into: THREE.Vector3) => { route.spot(s, into); const x = into.x, z = into.z; route.spot(s + .8, w); const l = Math.hypot(w.x - x, w.z - z) || 1, side = f.side + .7 * Math.sin(now * .31 + f.own * 2 + s * .05), nx = -(w.z - z) / l, nz = (w.x - x) / l; into.x = x + nx * side; into.z = z + nz * side; into.y += f.up + .35 * Math.sin(now * .52 + f.own + s * .09); return into }
      drift(f.s, a); drift(f.s + .7 * f.size, b); drift(f.s + 1.9 * f.size, c); ahead.subVectors(b, a); const len = ahead.length() || 1; ahead.divideScalar(len); ahead.y *= .7; ahead.normalize()
      const yaw = Math.atan2(ahead.x, ahead.z), later = Math.atan2(c.x - b.x, c.z - b.z), bend = Math.atan2(Math.sin(later - yaw), Math.cos(later - yaw)), roll = Math.max(-.5, Math.min(.5, -bend * .8)) + .06 * Math.sin(now * .7 + f.own)
      // The body looks along +x; up leans into the bend, and a tickled fish goes once head over heels.
      w.set(-ahead.z, 0, ahead.x).normalize(); u.crossVectors(w, ahead).normalize(); u.multiplyScalar(Math.cos(roll)).addScaledVector(w, Math.sin(roll)).normalize(); w.crossVectors(ahead, u).normalize()
      if (f.trick > 0) { const t = 1 - f.trick, e = t * t * (3 - 2 * t) * Math.PI * 2, s = Math.sin(e), k = Math.cos(e); b.copy(ahead).multiplyScalar(k).addScaledVector(u, s); u.multiplyScalar(k).addScaledVector(ahead, -s); ahead.copy(b); a.y += Math.sin(t * Math.PI) * f.size * .5 }
      this.m.makeBasis(ahead, u, w).scale(b.setScalar(f.size)).setPosition(a); this.near.setMatrixAt(i, this.m); f.beat += dt * (big ? .42 : .95 / Math.sqrt(f.size) * lazy + (f.trick > 0 ? .8 : 0)); this.swim.setXYZW(i, f.own * 3 + f.beat * 6.283, 0, -bend * 1.1, big ? .85 : 1)
      this.seen[i] = { x: a.x, y: a.y, z: a.z, r: f.size * .75 }
    }
    if (this.fish.length) { this.near.instanceMatrix.needsUpdate = true; this.swim.needsUpdate = true }
  }
  dispose() { this.near.geometry.dispose(); (this.near.material as THREE.Material).dispose(); this.near.dispose() }
}
