// The phoenix: a body, two wings and a few long plumes, all sheets. It flies round the top of the great tree, and now and then
// it sits down on a bough and lets its tail hang.
import * as THREE from 'three'
import { TREE } from '../world'
import type { Seen } from './cranes'
import { glenMaterial, SHY, type Look } from './look'
import { Sheets, type V3 } from './sheets'

const PLUMES = 7
/** `part`: 0 body, 1 wing, 2 plume of the tail, 3 crest, 4 beak and legs, 5 eye; then along, across, and a number of its own. */
function phoenix(fine: number) {
  const s = new Sheets(), n = (k: number) => Math.max(3, Math.round(k * fine))
  s.tube(n(16), n(26), [[1.36, .98, .05], [1.24, 1.02, .17], [1.08, 1.0, .2], [.93, .84, .155], [.8, .6, .165], [.62, .36, .25], [.34, .16, .36], [0, .06, .4], [-.36, .05, .32], [-.68, .1, .19], [-.95, .16, .08]], (u, v) => [0, v, u, 0], .92)
  s.tube(n(8), 5, [[1.36, 1.0, .075], [1.47, .985, .055], [1.57, .93, .03], [1.62, .86, .008]], (u, v) => [4, v, u, 0], .8)
  for (const side of [-1, 1]) {
    const eye: V3 = [1.2, 1.06, side * .145]; s.sheet(n(9), n(6), (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, r = .045; return [eye[0] + Math.cos(a) * Math.sin(b) * r, eye[1] + Math.cos(b) * r, eye[2] + Math.sin(a) * Math.sin(b) * r * .8] }, (_u, v) => [5, v, 0, side], true)
    // The wing: short feathers near the shoulder, long ones fanned out at the tip.
    s.sheet(n(30), n(8), (u, v) => {
      const span = .14 + 2.95 * u, lead = .42 + .55 * Math.sin(Math.min(1, u / .42) * Math.PI * .5) - .95 * Math.max(0, u - .36) ** 1.35, fan = (.1 + 1.28 * u ** 1.9), long = (.72 + .5 * Math.sin(u * Math.PI * .62) + .38 * u) * v, ease = 1 - .3 * Math.max(0, u - .86) / .14
      return [lead - Math.cos(fan) * long * ease, .3 + .1 * Math.sin(u * Math.PI) - v * v * .1, side * (span + Math.sin(fan) * long * ease)]
    }, (u, v) => [1, v, u, side])
    s.tube(n(7), 4, [[.12, -.24, .05], [.02, -.44, .032], [.1, -.6, .026], [.14, -.7, .024]].map(p => [p[0], p[1], p[2]] as const), (u, v) => [4, v, u, side], 1)
  }
  // Plumes on the head.
  for (let i = 0; i < 5; i++) { const a = 1.9 + i * .23, z = (i % 2 ? 1 : -1) * .035 * i; s.sheet(2, 6, (u, v) => { const l = (.62 - .05 * Math.abs(i - 2)) * v, w = (.018 + .075 * v ** 3) * (u * 2 - 1) * (v > .97 ? .4 : 1), b = a + v * v * .5; return [1.08 + Math.cos(b) * l - Math.sin(b) * w, 1.16 + Math.sin(b) * l + Math.cos(b) * w, z * (.4 + v)] }, (u, v) => [3, v, u, i]) }
  // The tail: one long plume in the middle, shorter ones to both sides. The shader lets them stream or hang.
  for (let i = 0; i < PLUMES; i++) { const k = i - (PLUMES - 1) / 2, long = 6.6 - Math.abs(k) * .82; s.sheet(4, n(34), (u, v) => [-.86 - long * v, .16 - .012 * Math.abs(k), k * .05 + (u * 2 - 1) * (.05 + .13 * Math.sin(Math.min(1, v * 1.02) * Math.PI) ** .7 + .2 * Math.exp(-(((v - .9) / .07) ** 2)))], (u, v) => [2, v, u, i + long * .01]) }
  return s.build()
}
const VERTEX = /* glsl */`
  attribute vec4 part; varying vec4 vPart; varying vec3 vAt; uniform vec4 uPose; uniform float uPlumes, uBeat;
  // uPose: how far the wings are folded, how far the tail hangs, the bend of the way, the strength of the beat.
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  void main() {
    vec3 p = position, n = normal; vPart = part; vAt = position; float t = uTime;
    if (part.x > .5 && part.x < 1.5) {
      float k = part.w, u = part.z, fold = uPose.x, a = (sin(uBeat) * .72 + .16) * uPose.w, b = sin(uBeat - 1.15) * .85 * uPose.w * u; vec3 q = p - vec3(.3, .3, k * .14);
      q.y += part.y * part.y * .05 * sin(uBeat * 1. - u * 4.); float turn = a + b; turn = mix(turn, -.5 - .35 * u, fold);
      q.xz *= 1. - .42 * fold * vec2(.1, 1.); vec2 back = rot(k * fold * 1.22) * q.xz; q.xz = back; vec2 up = vec2(cos(turn) * q.z - k * sin(turn) * q.y, k * sin(turn) * q.z + cos(turn) * q.y);
      p = vec3(q.x, up.y, up.x) + vec3(.3, .3, k * .14); n = normalize(vec3(n.x, k * sin(turn) * n.z + cos(turn) * n.y, cos(turn) * n.z - k * sin(turn) * n.y));
    } else if (part.x > 1.5 && part.x < 2.5) {
      float i = floor(part.w), k = i - 3., s = part.y, l = -.86 - p.x, across = p.z - k * .05, hang = uPose.y; if (abs(k) > uPlumes) p = vec3(-.86, .16, 0.);
      else {
        float wave = sin(s * 6.5 - t * 1.75 + k * .9) * (.12 + .7 * s) * (1. - .75 * hang), lift = sin(s * 5. - t * 1.35 + i) * (.1 + .5 * s) * (1. - .8 * hang), open = k * (.1 + .34 * s * s) * (1. + .5 * hang);
        // Hanging, it bows over the bough and falls straight down.
        float bow = min(l, 1.1) , fall = max(l - 1.1, 0.), ang = hang * 1.45 * smoothstep(0., 1.1, l); vec2 way = vec2(-(bow * (1. - .3 * hang) + fall * cos(ang)), -fall * sin(ang) - hang * bow * bow * .3);
        p = vec3(-.86 + way.x, .16 + way.y + lift - .35 * s * s * (1. - hang), k * .05 + open + wave + across + uPose.z * l * l * .035); n = normalize(vec3(sin(ang) * -1. * hang, cos(ang), .25 * cos(s * 6.5 - t * 1.75 + k * .9)));
      }
    } else if (part.x > 2.5 && part.x < 3.5) p.y += .03 * part.y * sin(t * 2.6 + part.w);
    place(modelMatrix * vec4(p, 1.), normalize(mat3(modelMatrix) * n));
  }`
const FRAGMENT = /* glsl */`
  varying vec4 vPart; varying vec3 vAt; uniform float uPlumes;
  const vec3 RED = vec3(.62, .045, .02), FLAME = vec3(.74, .17, .015), GOLD = vec3(.72, .4, .05), TEAL = vec3(.015, .24, .25), PLUM = vec3(.3, .04, .2);
  void main() {
    if (vPart.x > 1.5 && vPart.x < 2.5 && abs(floor(vPart.w) - 3.) > uPlumes) discard;
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 eye = normalize(cameraPosition - vWorld), c; float px = length(fwidth(vAt)) + 1e-5, near = 1. - smoothstep(.01, .05, px), soft = 0., glow = .5, gloss = .2;
    if (vPart.x < .5) {
      float v = vPart.y; c = mix(mix(TEAL, RED, smoothstep(.12, .26, v)), FLAME, smoothstep(.3, .5, v) * smoothstep(-.1, -.5, n.y + .15)); c = mix(c, GOLD, smoothstep(.0, .5, -n.y) * smoothstep(.34, .5, v) * .85); c = mix(c, GOLD, smoothstep(.03, .0, abs(v - .235)) * .8);
      vec2 s = vec2(v * 34., vPart.z * 15.); s.y += .5 * mod(floor(s.x), 2.); vec2 f = fract(s) - vec2(.1, .5); float r = length(f * vec2(.9, 1.15)); c *= 1. - near * .34 * smoothstep(.42, .62, r); c += c * near * .3 * smoothstep(.35, .1, r); gloss = .5;
    } else if (vPart.x < 1.5) {
      float v = vPart.y, u = vPart.z, rows = 22., q = u * rows, f = abs(fract(q) - .5) * 2., rnds = rnd(vec2(floor(q), 3.)); if (v > .97 - .2 * f * f * smoothstep(.4, .9, v) - .05 * rnds) discard;
      c = mix(RED, FLAME, smoothstep(.2, .5, v)); c = mix(c, GOLD, smoothstep(.5, .78, v)); c = mix(c, TEAL, smoothstep(.84, .93, v) * .9); c = mix(c, PLUM, smoothstep(.62, 1., u) * smoothstep(.86, .95, v) * .8);
      // Three rows of short feathers over the long ones.
      float row = floor(v * 9.), short_ = step(v, .42); vec2 g = vec2(fract(v * 9.), fract(u * 34. + .5 * mod(row, 2.)) - .5); c = mix(c, mix(mix(TEAL, RED, step(1., row)), GOLD, smoothstep(.62, .95, g.x + g.y * g.y * 1.6)), short_ * (.4 + .6 * near));
      c *= 1. - .34 * near * smoothstep(.8, 1., f) * (1. - short_); c *= 1. - .18 * near * smoothstep(.86, 1., 1. - f) * (1. - short_); soft = .8; gloss = .3; glow = .45 + .5 * v;
    } else if (vPart.x < 2.5) {
      float v = vPart.y, a = vPart.z * 2. - 1., barb = sin(v * 260. + abs(a) * 9.) * .5 + .5; c = mix(RED, FLAME, smoothstep(.05, .45, v)); c = mix(c, GOLD, smoothstep(.45, .8, v) * (.55 + .45 * abs(a))); c = mix(c, GOLD * 1.05, smoothstep(.12, .03, abs(a)) * .8);
      // The eye at the end of every plume.
      vec2 e = vec2((v - .9) * 15., a * 1.15); float d = length(e); c = mix(c, GOLD, smoothstep(1.12, 1., d)); c = mix(c, TEAL, smoothstep(.86, .78, d)); c = mix(c, PLUM * .6, smoothstep(.5, .42, d)); c = mix(c, vec3(.7, .55, .2), smoothstep(.18, .12, distance(e, vec2(.1, .1))));
      if (abs(a) > .98 - .22 * barb * near * smoothstep(.02, .2, v) || v > .995 - .04 * a * a) discard; soft = 1.; glow = .6 + .7 * v; gloss = .3;
    } else if (vPart.x < 3.5) { c = mix(RED, GOLD, smoothstep(.2, .8, vPart.y)); c = mix(c, TEAL, smoothstep(.84, .93, vPart.y)); soft = 1.; glow = .8; }
    else if (vPart.x < 4.5) { c = vec3(.6, .36, .06); gloss = .7; glow = .3; }
    else { c = mix(vec3(.62, .4, .08), vec3(.012), smoothstep(.62, .55, abs(vPart.y - .5) + .3)); gloss = 1.4; glow = .2; }
    vec3 light = lit(c, n, .3 + .4 * soft, 1.); light += soft * c * uSunCol * (.06 + .28 * max(dot(-n, uSun), 0.)); float rim = pow(1. - clamp(abs(dot(eye, n)), 0., 1.), 2.4);
    light += (uSky * .12 + uSunCol * .03) * rim; light += uSunCol * .25 * gloss * pow(max(dot(reflect(-eye, n), uSun), 0.), 22.); light += c * vec3(1.6, 1.05, .7) * uNight * glow * 1.35; finish(light);
  }`
const LAND = 3.6, SIT = 24, RISE = 3
export class Phoenix {
  readonly group = new THREE.Group(); readonly seen: Seen[] = [{ x: 0, y: -99, z: 0, r: 0 }]
  private readonly mesh: THREE.Mesh; private readonly pose = { value: new THREE.Vector4(0, 0, 0, 1) }; private readonly plumes = { value: 1 }; private readonly beat = { value: 0 }
  private turn = 0; private state: 'fly' | 'land' | 'sit' | 'rise' = 'fly'; private clock = 0; private rounds = 0; private tall = 0; private size = 1; private readonly perch = new THREE.Vector3(); private ring = 12; /** Somebody of higher rank is in the sky: it keeps below and further out. */ court = 0; private yields = 0
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly w = new THREE.Vector3(); private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly r = new THREE.Quaternion()
  constructor(look: Look, direct: boolean) {
    this.mesh = new THREE.Mesh(phoenix(direct ? .6 : 1), glenMaterial(look, { vertex: VERTEX, fragment: FRAGMENT, direct, side: THREE.DoubleSide, defines: SHY, extra: { uPose: this.pose, uPlumes: this.plumes, uBeat: this.beat } })); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.group.add(this.mesh)
  }
  /** `perch` is the bough it likes to sit on, `ring` how far the crown reaches up there. */
  sync(level: number, tall: number, perch: THREE.Vector3Like, ring: number) { this.group.visible = level > 0; this.plumes.value = level; this.size = [1.15, 1.4, 1.7][level - 1] ?? 1; this.tall = tall; this.perch.copy(perch); this.ring = ring }
  tickle() { if (this.state === 'sit') { this.state = 'rise'; this.clock = 0 } else this.beat.value += 1.5 }
  /** Where it would be on its round, by angle. */
  private way(t: number, into: THREE.Vector3) { const y = this.yields, k = (1 + .16 * Math.sin(t * 2 + 1)) * (1 + .5 * y); return into.set(TREE.x + Math.sin(t) * this.ring * 1.3 * k, this.tall * (.9 - .42 * y) + Math.sin(t * 1.5) * this.tall * .1 + 1.4, TREE.z + Math.cos(t) * this.ring * k) }
  update(now: number, dt: number) {
    if (!this.group.visible) return
    this.yields += (this.court - this.yields) * Math.min(1, dt * .7); const { a, b, c, u, w } = this, home = Math.atan2((this.perch.x - TREE.x) / 1.3, this.perch.z - TREE.z), pace = 3.9 / (this.ring * 1.15); this.clock += dt
    if (this.state !== 'sit') { const before = this.turn; this.turn += pace * dt * (this.state === 'land' ? .55 : 1); if (Math.floor((before - home) / 6.283) !== Math.floor((this.turn - home) / 6.283)) this.rounds++ }
    const left = ((home - this.turn) % 6.2832 + 6.2832) % 6.2832; if (this.state === 'fly' && this.rounds > 1 && left < pace * LAND * .62) { this.state = 'land'; this.clock = 0 } if (this.state === 'land' && this.clock > LAND) { this.state = 'sit'; this.clock = 0; this.rounds = 0 } if (this.state === 'sit' && this.clock > SIT) { this.state = 'rise'; this.clock = 0 } if (this.state === 'rise' && this.clock > RISE) { this.state = 'fly'; this.clock = 0 }
    const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }, down = this.state === 'land' ? ease(this.clock / LAND) : this.state === 'sit' ? 1 : this.state === 'rise' ? 1 - ease(this.clock / RISE) : 0
    this.way(this.turn, a); this.way(this.turn + .12, b); this.way(this.turn + .5, c); b.sub(a).normalize(); const turn = Math.atan2(c.x - a.x, c.z - a.z) - Math.atan2(b.x, b.z), bend = Math.atan2(Math.sin(turn), Math.cos(turn)), roll = Math.max(-.6, Math.min(.6, -bend * .9)) * (1 - down)
    w.set(-b.z, 0, b.x).normalize(); u.crossVectors(w, b).normalize(); u.multiplyScalar(Math.cos(roll)).addScaledVector(w, Math.sin(roll)).normalize(); w.crossVectors(b, u).normalize(); this.q.setFromRotationMatrix(this.m.makeBasis(b, u, w))
    // Sitting, it looks out over the town, half to one side, and now and then the other way.
    if (down > 0) { const yaw = .35 + .3 * Math.sin(now * .13); b.set(Math.sin(yaw), .12, Math.cos(yaw)).normalize(); w.set(-b.z, 0, b.x).normalize(); u.crossVectors(w, b).normalize(); this.r.setFromRotationMatrix(this.m.makeBasis(b, u, w)); this.q.slerp(this.r, down); a.lerp(this.perch, down); a.y += Math.sin(down * Math.PI) * 1.6 + down * .72 * this.size }
    this.mesh.position.copy(a); this.mesh.quaternion.copy(this.q); this.mesh.scale.setScalar(this.size); const sail = Math.sin(now * .33) > .5 && down === 0 ? 1 : 0
    this.beat.value += dt * (this.state === 'land' ? 7.5 : this.state === 'rise' ? 8 : sail ? 1.2 : 4.1); const p = this.pose.value, soon = Math.min(1, dt * 3); p.x += ((this.state === 'sit' ? 1 : 0) - p.x) * soon; p.y += ((down > .8 ? 1 : 0) - p.y) * Math.min(1, dt * 1.6); p.z += (-bend * (1 - down) * 1.6 - p.z) * soon; p.w += ((sail ? .3 : 1) - p.w) * soon
    const s = this.seen[0]; s.x = a.x; s.y = a.y + .5; s.z = a.z; s.r = 1.7 * this.size
  }
  /** Where the end of its tail is, for sparks. */
  get sheds() { return this.seen[0] }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
