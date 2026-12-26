// What stands beyond the land. In the east, between the two worlds, there is the great gate everybody here is on watch for: a ring of
// twelve segments with a small lamp at every joint and five great ones on its rim, its foot lost in the haze. Nobody gets anywhere near
// it, so it is one piece without shadows of its own, and whatever is thinner than a metre has been left out.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { chance, Forge, LAMP, METAL, PLAIN, paint, type Paint, type Point2, type Vec } from '../art/forge'
import { RACES } from '../content'
import { H, W, type Field } from '../maps'
import type { RaceId } from '../types'
import type { Land } from './land'
import { Layer, QUAD } from './layer'
import { COMMON, colorOf, type Light } from './shade'

const TAU = Math.PI * 2, RAD = Math.PI / 180
const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }
/** Metres from the middle of the field to the gate, how high its middle is, how far its ring reaches, and how far it is turned away. */
export const GATE = { far: 430, high: 47, inner: 53, outer: 63, aside: -.2, turned: .3 } as const
/** One lamp for each of the five peoples, clockwise from the top. */
const LAMPS: Record<RaceId, number> = { human: 0x7cb8f2, swarm: 0xc2c76a, radiant: 0xf3dd94, dark: 0xe58a72, meteor: 0xc6a5e8 }

// ---- the gate, corner by corner ------------------------------------------------------------------------------
/** Built lying down: the axis of the ring is y, an angle runs clockwise from the right, and -z is up. */
class Yard extends Forge {
  constructor() { super(0); this.on(0) }
  /** An outline drawn along an arc: pairs of the way out and the way ahead, with flat sides and closed ends. */
  arc(look: Paint, outline: readonly Point2[], from: number, to: number, steps: number) {
    const { p, n, c, meta, index } = this, tone = [look.c >> 16 & 255, look.c >> 8 & 255, look.c & 255], part = this.part
    let area = 0
    outline.forEach(([r, y], k) => { const [s, z] = outline[(k + 1) % outline.length]; area += r * z - s * y })
    const rim = area > 0 ? outline : [...outline].reverse(), whole = to - from > TAU - .001
    const put = (r: number, y: number, a: number, nr: number, ny: number, na: number) => { const e = Math.cos(a), s = Math.sin(a); p.push(r * e, y, r * s); n.push(nr * e - na * s, ny, nr * s + na * e); c.push(...tone); meta.push(part, look.kind, Math.round(look.gloss * 255), 0) }
    rim.forEach(([r, y], k) => {
      const [s, z] = rim[(k + 1) % rim.length], d = Math.hypot(s - r, z - y) || 1, nr = (z - y) / d, ny = -(s - r) / d, at = p.length / 3
      for (let i = 0; i <= steps; i++) { const a = from + (to - from) * i / steps; put(r, y, a, nr, ny, 0); put(s, z, a, nr, ny, 0); if (i) { const q = at + i * 2; index.push(q - 2, q - 1, q, q, q - 1, q + 1) } }
    })
    if (!whole) for (const [a, way] of [[from, -1], [to, 1]] as const) { const at = p.length / 3; for (const [r, y] of rim) put(r, y, a, 0, 0, way); for (let k = 2; k < rim.length; k++) if (way < 0) index.push(at, at + k - 1, at + k); else index.push(at, at + k, at + k - 1) }
    return this
  }
  private part = 0
  /** Lamps that burn alike share a number. */
  lamp(part: number, work: () => void) { this.on(this.part = part); work(); this.on(this.part = 0); return this }
  /** Something on the ring: x is the way out, y the way to who looks at it, z along the ring. */
  onRing(angle: number, r: number, work: () => void) { return this.at([Math.cos(angle) * r, 0, Math.sin(angle) * r], [angle, 0, 0], work) }
}
const hull = paint(0x7d8796, PLAIN, .4), plate = paint(0x99a3b0, PLAIN, .45), pale = paint(0xb3bac2, PLAIN, .45), dark = paint(0x353d49, METAL, .4), brass = paint(0xa9854a, METAL, .6), cloth = paint(0x5f7f9c, PLAIN, .3), small = paint(0xffc878, LAMP, .8), warm = paint(0xffd9a0, LAMP, .6), groove = paint(0x9fd0ff, LAMP, .5)
/** Numbers of the lamps: the small ones, the great ones, the line that runs round inside the ring, and whatever simply burns. */
const SMALL = 1, GREAT = 13, GROOVE = 18, BURNS = 19
/** The angle of joint k and of great lamp k. */
const jointAt = (k: number) => (-75 + k * 30) * RAD, lampAt = (k: number) => (-90 + k * 72) * RAD
/** Where the lantern stands that belongs to it, on the ring or beside it, and the turn that makes something stand upright there. */
const standAt = (k: number): Point2 => { const a = lampAt(k), r = GATE.outer + (k ? 8.6 : 4.4); return [Math.cos(a) * r, Math.sin(a) * r] }, UPRIGHT: Vec = [0, 0, -Math.PI / 2], OUTWARD: Vec = [0, -Math.PI / 2, 0]
/** The great gate is large, so it is put together in some steps. */
export function* gatework(): Generator<void, Yard> {
  const f = new Yard(), random = chance(12), { inner, outer } = GATE, mid = (inner + outer) / 2
  // The frame that carries everything shows between the segments and behind missing plates.
  f.arc(dark, [[inner + 1.6, -3.2], [outer - 1.6, -3.2], [outer - 1.6, 3.4], [inner + 1.6, 3.4]], 0, TAU, 96)
  f.lamp(GROOVE, () => f.arc(groove, [[inner - .15, -.55], [inner + .5, -.55], [inner + .5, .55], [inner - .15, .55]], 0, TAU, 96))
  for (let k = 0; k < 12; k++) {
    const a = (-90 + k * 30) * RAD, look = k % 2 ? hull : plate
    f.arc(look, [[inner, -2.4], [inner + 1.9, -4.6], [outer - 2.6, -4.8], [outer, -2.8], [outer, 2.8], [outer - 2.6, 4.8], [inner + 1.9, 4.6], [inner, 2.4]], a - 12.6 * RAD, a + 12.6 * RAD, 5)
    // Plates on its face. One in seven has been missing for a thousand years.
    for (let i = -1; i <= 1; i++) if (random() > .14) f.arc(random() < .3 ? pale : i % 2 ? hull : plate, [[inner + 3.5, 4.4], [outer - 3, 4.4], [outer - 3.4, 5.5], [inner + 3.9, 5.4]], a + (i * 8.2 - 3.8) * RAD, a + (i * 8.2 + 3.8) * RAD, 2)
      else f.onRing(a + i * 8.2 * RAD, mid, () => { for (let q = -2; q <= 2; q++) f.block(q % 2 ? dark : brass, [q * 1.05, 4.9, 0], [.7, .7, 6.4 - Math.abs(q)], { edge: .3 }) })
    // Ribs along the outside, like the teeth of a wheel that nobody turns by hand.
    for (let i = -3; i <= 3; i++) f.onRing(a + i * 3.6 * RAD, outer, () => f.block(i % 3 ? dark : look, [.45, 0, 0], [1.5, i % 3 ? 3 : 4.6, 1.5], { edge: .2 }))
    f.onRing(a, inner, () => f.block(brass, [-.05, 3.2, 0], [1, .8, 15.5], { edge: .3 })); yield
  }
  for (let k = 0; k < 12; k++) f.onRing(jointAt(k), mid, () => {
    f.block(dark, [0, 0, 0], [outer - inner + 1.6, 10.6, 4.4], { edge: .14 }).block(brass, [0, 5.4, 0], [outer - inner - 1, .5, 4.9], { edge: .3 }).turned(pale, [0, 5.2, 0], [[2.6, 0], [2.6, .9], [2.1, 1.7], [1.6, 1.7]], { round: 14 })
    f.lamp(SMALL + k, () => f.ball(small, [0, 6.7, 0], [1.5, 1.2, 1.5], { round: 12 }))
  })
  yield
  // The five: a saddle over the rim, and on it a lantern as tall as a house, with a roof and a brass tip. Wherever on the ring they are, they stand upright.
  for (let k = 0; k < 5; k++) {
    const a = lampAt(k), [x, z] = standAt(k)
    f.onRing(a, outer, () => f.block(hull, [1, 0, 0], [3.6, 9.4, 14], { edge: .2, taper: [1, .8] }).block(brass, [2.6, 0, 0], [.9, 7.4, 10], { edge: .3 }))
    f.at([x, 0, z], UPRIGHT, () => {
      // A console holds whichever of them stands beside the ring.
      if (k) f.bent(dark, [[-Math.cos(a) * 7.4, -5.6, 0], [-Math.cos(a) * 3.4, -3.6, 0], [0, -1.2, 0]], [1.5, 1.2, 1.1], { round: 6 })
      f.turned(dark, [0, -1.6, 0], [[1.4, 0], [3, 1], [4.4, 1.3], [4.4, 2.1], [3.3, 2.7]], { round: 12 }).turned(brass, [0, -.32, 0], [[4.55, 0], [4.55, .5]], { round: 12 })
      f.lamp(GREAT + k, () => f.turned(paint(LAMPS[RACES[k].id], LAMP, .9), [0, 1, 0], [[2.5, 0], [3.3, 1.8], [3.4, 5], [2.5, 7], [0, 7.4]], { round: 14 }))
      for (let q = 0; q < 6; q++) { const e = (q + .5) / 6 * TAU; f.bent(dark, [[Math.cos(e) * 3.2, .8, Math.sin(e) * 3.2], [Math.cos(e) * 3.95, 4.8, Math.sin(e) * 3.95], [Math.cos(e) * 2.9, 8.5, Math.sin(e) * 2.9]], .26, { round: 4 }) }
      f.turned(pale, [0, 8.1, 0], [[4.9, 0], [4.6, .6], [2.2, 2.6], [1, 3.4]], { round: 14 }).turned(brass, [0, 11.4, 0], [[1, 0], [.6, .8], [.28, 3.6], [0, 3.8]], { round: 6 })
    })
    yield
  }
  // Piers reach out where ships used to lie. One of them never left.
  const pier = (angle: number, long: number, moored: boolean) => f.onRing(angle, outer, () => {
    f.block(hull, [2, -1, 0], [5, 6, 9], { edge: .2 }).block(dark, [long / 2, -1, 0], [long, 1.6, 3.2], { edge: .2 }).both(() => f.bent(dark, [[3, -1, 3.6], [long * .6, -1, 1.4]], .5, { round: 5 })).block(plate, [long, -1, 0], [2.4, 3.4, 6.4], { edge: .2 })
    f.lamp(BURNS, () => { for (let q = 0; q < 3; q++) f.ball(warm, [long * (.4 + q * .28), .4, 1.4], [.45, .45, .45], { round: 6 }) })
    if (moored) f.at([long * .62, 1, 5.6], [0, 0, Math.PI / 2], () => {
      f.at([0, 0, 0], OUTWARD, () => f.turned(cloth, [0, -10, 0], [[0, 0], [1.7, .1], [2.7, 2], [2.9, 12], [2.1, 17], [.8, 19.6], [0, 20]], { round: 12 }))
      f.block(pale, [-4, 2.9, 0], [6.4, 1.9, 2.8], { edge: .3, taper: [.7, .8] }).block(dark, [-8.2, 0, 0], [3.2, 2, 8], { edge: .3 }).lamp(BURNS, () => { for (let q = 0; q < 5; q++) f.ball(warm, [-3 + q * 2.4, .8, -2.75], [.42, .36, .2], { round: 6 }) })
    })
  })
  pier(188 * RAD, 24, true); pier(-37 * RAD, 13, false); pier(24 * RAD, 17, false)
  // Masts, a dish that listens to nobody any more, and two towers that carry it all. What they stand on has never been seen from here.
  for (const [deg, tall] of [[-112, 11], [-108, 7], [-61, 9], [-4, 8], [176, 12], [151, 8]] as const) f.onRing(deg * RAD, outer, () => f.at([0, 1, 0], OUTWARD, () => f.rod(dark, [0, 0, 0], .5, .28, tall, { round: 5 }).lamp(BURNS, () => f.ball(warm, [0, tall, 0], [.5, .5, .5], { round: 6 }))))
  f.onRing(-128 * RAD, outer, () => f.at([1, 1, 0], [.4, -.95, 0], () => f.rod(dark, [0, 0, 0], .7, .6, 4.4, { round: 6 }).turned(pale, [0, 4.2, 0], [[.4, 0], [2.8, .9], [4.6, 2.5], [4.4, 2.6], [2.7, 1.2], [0, .5]], { round: 14 }).rod(brass, [0, 4.6, 0], .22, .16, 3.4, { round: 5 })))
  for (const s of [-1, 1]) f.at([s * 43, 0, 62], [0, 0, 0], () => f.block(hull, [0, -1, 14], [21, 15, 62], { edge: .1, taper: [1, 1] }).block(plate, [s * 1.5, 6.6, 6], [9, 1.4, 40], { edge: .2 }).block(dark, [-s * 7, 6.4, 4], [2, 1.6, 48], { edge: .2 }).block(brass, [0, -1, -17.4], [22.4, 16.4, 1.6], { edge: .3 }))
  return f
}

const BODY_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec3 spot; uniform mat4 viewProjection;
out vec3 vWorld; out vec3 vNormal; out vec3 vTint; out vec3 vSpot; flat out vec4 vMeta;
void main() { vWorld = position; vNormal = normal.xyz; vTint = color.rgb; vSpot = spot; vMeta = meta; gl_Position = viewProjection * vec4(position, 1.); }`
const BODY = COMMON + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec3 vTint; in vec3 vSpot; flat in vec4 vMeta; layout(location = 0) out vec4 outColor;
uniform vec3 uSpace, uCloud; uniform vec4 uRing; uniform float uLamps[5]; uniform vec3 uMiddle;
/** A line of some width, drawn as thin as it is without breaking up. */
float line(float d, float wide) { float w = fwidth(d); return smoothstep(wide * .5 + w, max(0., wide * .5 - w), abs(d)) * min(1., wide / max(w, 1e-4) * .8); }
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld), base = real(vTint); float kind = vMeta.y, part = vMeta.x, r = length(vSpot.xz), a = atan(vSpot.z, vSpot.x), glow = 0.; vec3 lamp = vec3(0);
  // How deep it stands in the haze: a little everywhere, all of it at the foot, with wisps that drift past.
  float wisp = fbm2(vec2(dot(vWorld.xz, vec2(.61, .79)) * .021 + uTime * .004, vWorld.y * .034 - uTime * .0015)), rise = vWorld.y + (wisp - .5) * 46., low = smoothstep(62., -4., rise), cover = smoothstep(-16., 17., rise);
  if (kind > 2.5 && kind < 3.5) {
    float power = part < .5 ? .5 : part < 12.5 ? .13 : part < 17.5 ? uLamps[int(part + .5) - 13] : part < 18.5 ? .16 + .5 * uRing.y : .55;
    // The light that runs round, with a tail behind it.
    if (part < 18.5 && (part < 12.5 || part > 17.5)) { float back = fract((uRing.x - a) / 6.2832), run = exp(-back * 9.) + exp(-(1. - back) * 60.); power += run * (part < 12.5 ? 1.25 : .5) * uRing.z; }
    lamp = base * power * (.55 + .6 * max(0., dot(n, v))) * 2.1; base *= .3;
  } else {
    // Plates, their seams, rows of windows, and what a thousand years have left on them.
    float s = a * 58., t = r + vSpot.y * .9; vec2 cell = vec2(s / 7.4 + floor(t / 3.1) * .37, t / 3.1), id = floor(cell), at = fract(cell); float h = hash2(id + 3.);
    float seam = max(line((min(at.x, 1. - at.x)) * 7.4, .28), line((min(at.y, 1. - at.y)) * 3.1, .24)), stain = noise2(vec2(s * .16, t * .9)) * .6 + noise2(vec2(s * .9, t * .22) + 7.) * .4;
    if (kind < .5) { base *= (.8 + .4 * h) * (.68 + .5 * stain) * (1. - seam * .55); }
    else base *= .8 + .4 * stain;
    vec2 pane = vec2(s / 2.3, vSpot.y * 1.2); float row = step(.62, hash2(vec2(floor(pane.x), floor(s / 15.18)))), edge = max(fwidth(pane.x), .02);
    if (kind < .5 && vSpot.y > -3. && vSpot.y < 5.2 && r < 57. && r > 52.) lamp += real(vec3(1., .82, .55)) * row * smoothstep(.34 + edge, .34 - edge, abs(fract(pane.x) - .5)) * smoothstep(.5, .2, abs(r - 54.) * .8) * .8;
  }
  float sun = dot(n, uSunWay), up = n.y * .5 + .5, nv = max(0., dot(n, v)); vec3 h = normalize(v + uSunWay);
  vec3 light = uSunColor * max(0., (sun + .12) / 1.12) * .95 + mix(uGroundColor, uSkyColor, up) * .7, c = base * light + uSunColor * pow(max(0., dot(n, h)), 28.) * (kind > .5 && kind < 1.5 ? .16 : .05) + uSkyColor * pow(1. - nv, 3.) * .1;
  // When it is open the light in it falls on everything that looks at it.
  vec3 in_ = uMiddle - vWorld; float reach = length(in_); c += (base + .02) * vec3(.62, .86, 1.) * uRing.y * 1.5 * max(0., dot(n, in_ / reach) + .1) * smoothstep(90., 40., reach);
  vec3 air = mix(uHaze, uSpace * 1.4 + uCloud * 1.1, .5) + uSunColor * .012;
  c = mix(c, air, .3 + .56 * low) + lamp * (1. - .55 * low);
  outColor = vec4(whole(c) * cover, cover);
}`

const LIGHT_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vP; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vMore;
void main() {
  float kind = world1.w; vec3 at = world0.xyz, to = normalize(uEye - at), p; vP = position.xy; vTone = world1; vMore = world3;
  // Soft light around a lamp; a ship, which shows its side or its bow; a ray or a trail from one point to another; the light that stands in the gate; mist.
  if (kind < .5) { vec3 s = normalize(cross(vec3(0, 1, 0), to)); p = at + (s * position.x + cross(to, s) * position.y) * world0.w; }
  else if (kind < 1.5) { vec3 way = world2.xyz - to * dot(world2.xyz, to); float seen = length(way); vec3 s = normalize(cross(vec3(0, 1, 0), to)); way = seen > .04 ? way / seen : s; vec3 over = cross(to, way); if (over.y < 0.) over = -over; float wide = world0.w, tall = max(wide * mix(1.25, 1., seen), world2.w * seen); vP *= vec2(tall, wide) * 1.35; vMore.w = tall; p = at + way * vP.x + over * vP.y; }
  else if (kind < 2.5) { float t = position.x * .5 + .5; vec3 mid = mix(at, world2.xyz, t); p = mid + normalize(cross(world2.xyz - at, uEye - mid)) * position.y * mix(world0.w, world2.w, t); vP = vec2(t, position.y); }
  else p = at + world2.xyz * position.x * world0.w + vec3(0, 1, 0) * position.y * (kind > 3.5 ? world2.w : world0.w);
  vWorld = p; gl_Position = viewProjection * vec4(p, 1.);
}`
const LIGHTS = COMMON + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vMore; layout(location = 0) out vec4 outColor;
void main() {
  // Haze swallows the foot of the gate, but not the lights that pass deep below the land.
  float kind = vTone.w, power = vMore.x, clear = max(vMore.z, smoothstep(-20., 34., vWorld.y)), cover = 0.; vec3 c = vec3(0), glow = vec3(0);
  if (kind < .5) { float d = max(0., 1. - length(vP)); glow = vTone.rgb * (d * d * d * .55 + pow(d, 10.) * .8) * power * clear; }
  else if (kind < 1.5) {
    // A hull with a bow, its upper side in the light, a row of windows and what drives it.
    float wide = vMore.y, tall = vMore.w, x = vP.x, y = vP.y, bow = smoothstep(tall * .35, tall, x), d = max(abs(y) - wide * (1. - bow * .75) * smoothstep(-tall * 1.02, -tall * .8, x), abs(x) - tall), w = fwidth(d) + .02;
    float house = max(abs(y - wide * .95) - wide * .4, abs(x + tall * .3) - tall * .28); cover = smoothstep(w, -w, min(d, house)) * power * clear;
    float over = clamp(y / wide * .5 + .5, 0., 1.); c = vTone.rgb * mix(uGroundColor * .3, uSunColor * .34 + uSkyColor * .2, over);
    float pane = smoothstep(.36, .2, abs(fract(x / wide * .8) - .5)) * smoothstep(.22, .1, abs(y / wide - .1)) * step(abs(x), tall * .7); c += real(vec3(1., .84, .58)) * pane * .8;
    c = mix(c, mix(uHaze, uSkyColor * .2, .25), .34);
    float back = length(vec2((x + tall * 1.02) * .7, y) / wide); glow = vec3(.5, .75, 1.) * exp(-back * back * 2.2) * .8 * power * clear;
  }
  else if (kind > 3.5) { float r = length(vP), w = fbm2(vP * vec2(2.4, 1.5) + vec2(vMore.y - uTime * .009, vMore.y * 3.)); cover = smoothstep(1., .25, r) * smoothstep(.28, .72, w) * power; c = (uHaze * 2.6 + uSkyColor * .035) * (.7 + .6 * w); }
  else if (kind < 2.5) { float w = 1. - vP.y * vP.y; glow = vTone.rgb * w * w * pow(1. - vP.x, vMore.y) * smoothstep(0., .03, vP.x) * power * clear; }
  else {
    // Still water with a light behind it, brighter towards its edge, and rings where somebody has passed through.
    float r = length(vP); if (r > 1.) discard; float a = atan(vP.y, vP.x), open = vMore.x, edge = smoothstep(open * 1.25, open * 1.25 - .22, r), w = noise2(vP * 3.2 + vec2(uTime * .05, -uTime * .032)) * .6 + noise2(vec2(cos(a + r * 2.2 - uTime * .07), sin(a + r * 2.2 - uTime * .07)) * (2. + r * 4.)) * .4;
    float rim = smoothstep(.62, 1., r), swell = sin(r * 21. - uTime * .7 + w * 4.) * .5 + .5;
    vec3 pale = mix(vec3(.05, .145, .29), vec3(.36, .6, .74), clamp(rim * .6 + w * .5 + swell * .1 - .16, 0., 1.)); cover = edge * (.4 + .32 * rim + .14 * w) * clear; c = pale; glow = vec3(.5, .8, 1.) * edge * pow(rim, 4.) * .2 * clear;
    // While it is closed there is nothing in it but a night that is a little darker than the one around it.
    float shut = (1. - open) * .34 * clear * smoothstep(1., .96, r); c *= cover / max(1e-3, max(cover, shut)); cover = max(cover, shut);
  }
  outColor = vec4(whole(c) * cover + finished(glow), min(1., cover));
}`

/** One that is on its way: where from, where to, how long it takes, and what it looks like. */
interface Ship { way: readonly Vec[]; takes: number; from: number; long: number; wide: number; tone: Vector3 }
const curve = (way: readonly Vec[], t: number): Vec => {
  const many = way.length - 1, k = Math.min(many - 1, Math.floor(clamp(t) * many)), u = clamp(t) * many - k, at = (i: number) => way[Math.max(0, Math.min(many, i))], [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]
  return [0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u)) as unknown as Vec
}
export class Far {
  /** Light stands in the gate and ships pass through it. */
  open = false
  /** Whose great lamps burn. As long as nobody says so, all of them are there but turned low. */
  lamps: ReadonlySet<RaceId> | null = null
  private readonly body: ShaderMaterial; private readonly lights: Layer
  /** Where the running light is, how far the gate is open, and how bright the running light burns. */
  private readonly ring: number[] = [0, 0, 1, 0]; private readonly burning = [0, 0, 0, 0, 0]
  private readonly middle: Vector3; private readonly right: Vector3; private readonly ahead: Vector3
  private readonly ships: readonly Ship[]; private readonly tugs: readonly { at: number; pace: number; r: number; off: number }[]
  /** Lights that pass far below and beside the land, whatever happens on it: which lane, how long it takes, where they are at the start, how large, and their colour. */
  private readonly passing: readonly { way: readonly Vec[]; takes: number; from: number; size: number; tone: Vector3; blinks: boolean }[]
  private shown = -1; private readonly gate: Mesh
  constructor(private readonly scene: Scene, light: Light, field: Field, land: Land, private readonly calm: boolean, f: Yard) {
    const [[ax, ay], [bx, by]] = field.cores, to = Math.atan2(by - ay, bx - ax) + GATE.aside, look = to + GATE.turned
    const middle = this.middle = new Vector3(W / 2 + Math.cos(to) * GATE.far, GATE.high, H / 2 + Math.sin(to) * GATE.far), ahead = this.ahead = new Vector3(-Math.cos(look), 0, -Math.sin(look)), right = this.right = new Vector3(-Math.sin(look), 0, Math.cos(look))
    const many = f.p.length / 3, position = new Float32Array(many * 3), normal = new Int8Array(many * 4), color = new Uint8Array(many * 4), engine = scene.getEngine(), mesh = this.gate = new Mesh('great gate', scene)
    for (let k = 0; k < many; k++) {
      const [x, y, z] = [f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2]], [nx, ny, nz] = [f.n[k * 3], f.n[k * 3 + 1], f.n[k * 3 + 2]]
      position[k * 3] = middle.x + right.x * x + ahead.x * y; position[k * 3 + 1] = middle.y - z; position[k * 3 + 2] = middle.z + right.z * x + ahead.z * y
      normal[k * 4] = Math.round((right.x * nx + ahead.x * ny) * 127); normal[k * 4 + 1] = Math.round(-nz * 127); normal[k * 4 + 2] = Math.round((right.z * nx + ahead.z * ny) * 127)
      color.set([f.c[k * 3], f.c[k * 3 + 1], f.c[k * 3 + 2], 255], k * 4)
    }
    const bytes = (data: Uint8Array | Int8Array, kind: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, kind, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(f.p), 'spot', false, undefined, 3))
    bytes(normal, 'normal', VertexBuffer.BYTE, true); bytes(color, 'color', VertexBuffer.UNSIGNED_BYTE, true); bytes(new Uint8Array(f.meta), 'meta', VertexBuffer.UNSIGNED_BYTE, false); mesh.setIndices(new Uint32Array(f.index), many)
    const body = this.body = light.material(scene, 'great gate', BODY_VERTEX, BODY, { attributes: ['normal', 'color', 'meta', 'spot'], uniforms: ['uSpace', 'uCloud', 'uRing', 'uLamps', 'uMiddle'], mixed: true, lit: false })
    body.setVector3('uSpace', colorOf(land.space)).setVector3('uCloud', colorOf(land.cloud)).setVector3('uMiddle', middle).setArray4('uRing', this.ring).setFloats('uLamps', this.burning)
    // Its foot fades away, but nothing of it shines through the rest of it.
    body.disableDepthWrite = false; body.needDepthPrePass = true
    mesh.material = body; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false; mesh.alphaIndex = -.5; mesh.freezeWorldMatrix()
    this.lights = new Layer(scene, light, 'lights far away', QUAD, 128, LIGHT_VERTEX, LIGHTS, { mixed: true, order: 0 })
    // ---- who comes and goes
    const random = chance(31), tones = [0xc9c2b0, 0x7f97a8, 0xa9764e, 0x6d8578, 0xb9a06a]
    this.ships = Array.from({ length: 9 }, (_, k): Ship => {
      const side = k % 2 ? 1 : -1, gx = (random() - .5) * 46, gu = (random() - .3) * 40, out = side * (70 + random() * 90)
      return { way: [[-side * (40 + random() * 130), 34 + random() * 26, -330], [gx * 1.6, gu + 9, -120], [gx, gu, 0], [gx + out * .32, gu - 6, 74], [gx + out, -24 - random() * 14, 120], [gx + out * 1.7, -76, 130]], takes: 52 + random() * 18, from: k / 9, long: 4 + random() * 4.4, wide: 1.1 + random() * .8, tone: colorOf(tones[k % tones.length]) }
    })
    const goal: Vec = [middle.x, middle.y - 18, middle.z], lanes: readonly (readonly Vec[])[] = [
      [[-210, -44, 30], [-40, -52, 98], [104, -50, 74], [236, -38, 30], goal], [[70, -62, 280], [36, -58, 152], [92, -56, 60], [150, -60, -70], [210, -70, -230]],
      [[-170, -30, -70], [-34, -25, -46], [96, -30, -58], [226, -26, -22], goal], [[-150, -26, 176], [26, -21, 166], [186, -27, 160], [340, -34, 70], [470, -30, -60]],
    ]
    this.passing = Array.from({ length: 26 }, (_, k) => { const way = lanes[k % lanes.length], back = random() < .4, long = way.reduce((s, p, q) => q ? s + Math.hypot(p[0] - way[q - 1][0], p[1] - way[q - 1][1], p[2] - way[q - 1][2]) : 0, 0); return { way: back ? [...way].reverse() : way, takes: long / (5.5 + random() * 5), from: random(), size: .8 + random() * .9, tone: TRAFFIC[Math.floor(random() * TRAFFIC.length)], blinks: random() < .3 } })
    this.tugs = Array.from({ length: 5 }, (_, k) => ({ at: random() * TAU, pace: (k % 2 ? 1 : -1) * TAU / (110 + random() * 60), r: 70 + random() * 14, off: 9 + random() * 7 }))
  }
  private put(x: number, u: number, d: number): [number, number, number] { const { middle: m, right: r, ahead: a } = this; return [m.x + r.x * x + a.x * d, m.y + u, m.z + r.z * x + a.z * d] }
  tick(now: number, seconds: number) {
    const { ring, burning, lights, lamps } = this, goal = this.open ? 1 : 0, first = this.shown < 0
    // It opens within some seconds, and lamps come up slowly; whatever has been so from the start simply is.
    this.shown = first ? goal : this.shown + Math.max(-seconds / 4, Math.min(seconds / 7, goal - this.shown)); const open = smooth(this.shown)
    RACES.forEach(({ id }, k) => { const to = open > .5 ? 1 : !lamps ? .3 : lamps.has(id) ? .85 : .1; burning[k] = first ? to : burning[k] + (to - burning[k]) * Math.min(1, seconds * .8) })
    ring[0] = (this.calm ? -1.9 : now * TAU / 44) % TAU; ring[1] = open; ring[2] = 1
    // From the commander's height nobody sees it, and then it costs nothing. The edges are those of the last picture, with room to spare.
    const seen = !this.scene.frustumPlanes || this.scene.frustumPlanes.every(o => o.dotCoordinate(this.middle) > -REACH); if (this.gate.isEnabled(false) !== seen) this.gate.setEnabled(seen)
    lights.begin()
    for (const { way, takes, from, size, tone, blinks } of this.passing) {
      const t = ((this.calm ? 0 : now / takes) + from) % 1, [x, y, z] = curve(way, t), [a, b, c] = curve(way, Math.max(0, t - 9 / takes / 8)), power = smooth(t * 12) * smooth((1 - t) * 12) * (blinks && !this.calm ? .7 + .3 * Math.sin(now * 1.9 + from * 40) : 1)
      lights.push(x, y, z, size * .16, tone.x, tone.y, tone.z, 2, a, b, c, size * .05, power * .5, 1.5, 1, 0); lights.push(x, y, z, size, tone.x, tone.y, tone.z, 0, 0, 0, 0, 0, power * 1.3, 0, 1, 0)
    }
    if (!seen) { lights.end(); return }
    const { x, y, z } = this.middle, R = GATE.inner + 1, time = this.calm ? 20 : now
    const ship = (at: Vec, to: Vec, long: number, wide: number, { x: r, y: g, z: b }: Vector3, power: number) => {
      const d = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]) || 1, w: Vec = [(to[0] - at[0]) / d, (to[1] - at[1]) / d, (to[2] - at[2]) / d], tail = long * 5
      lights.push(at[0] - w[0] * long, at[1] - w[1] * long, at[2] - w[2] * long, wide * .5, .34, .5, .7, 2, at[0] - w[0] * (long + tail), at[1] - w[1] * (long + tail), at[2] - w[2] * (long + tail), wide * .3, power * .5, 1.6, 0, 0)
      lights.push(at[0], at[1], at[2], wide, r, g, b, 1, w[0], w[1], w[2], long, power, wide, 0, 0)
    }
    const passing = open > .02 ? this.ships.map(o => { const t = (time / o.takes + o.from) % 1, a = curve(o.way, t), b = curve(o.way, Math.min(1, t + .004)); return { o, t, a, b } }) : [], sail = (behind: boolean) => { for (const { o, t, a, b } of passing) if (a[2] < 0 === behind) ship(this.put(...a), this.put(...b), o.long, o.wide, o.tone, open * smooth(t * 9) * smooth((1 - t) * 7)) }
    sail(true)
    lights.push(x, y, z, R, 0, 0, 0, 3, this.right.x, 0, this.right.z, 0, open, 0, 0, 0)
    // The great light around it all, and one around every lamp.
    if (open > .01) lights.push(x + this.ahead.x * 6, y, z + this.ahead.z * 6, R * 2.1, .2, .34, .48, 0, 0, 0, 0, 0, .22 * open, 0, 0, 0)
    const halo = (angle: number, r: number, off: number, size: number, hue: Vector3, power: number) => { const [a, b, c] = this.put(Math.cos(angle) * r, -Math.sin(angle) * r, off); lights.push(a, b, c, size, hue.x, hue.y, hue.z, 0, 0, 0, 0, 0, power, 0, 0, 0) }
    for (let k = 0; k < 12; k++) { const a = jointAt(k), back = ((ring[0] - a) / TAU % 1 + 1) % 1; halo(a, (GATE.inner + GATE.outer) / 2, 8, 10, AMBER, .08 + .7 * (Math.exp(-back * 9) + Math.exp(-(1 - back) * 60))) }
    for (let k = 0; k < 5; k++) {
      const a = lampAt(k), hue = HUES[k], [sx, sz] = standAt(k), foot = this.put(sx, -sz + 5, 4); lights.push(...foot, 21, hue.x, hue.y, hue.z, 0, 0, 0, 0, 0, burning[k] * .7, 0, 0, 0)
      // Open, the five shine out into the night, each a long way.
      if (open > .01) { const s = Math.sin(time * .11 + k * 1.7) * .05, to = this.put(sx + Math.cos(a + s) * 105, 5 - sz - Math.sin(a + s) * 105, -20); lights.push(...foot, 3, hue.x, hue.y, hue.z, 2, ...to, 13, .13 * open, 1.7, 0, 0) }
    }
    if (!this.calm) for (const { at, pace, r, off } of this.tugs) { const a = at + pace * now, b = a + pace, bob = Math.sin(now * .21 + at) * 4; ship(this.put(Math.cos(a) * (r + bob), -Math.sin(a) * (r + bob), off), this.put(Math.cos(b) * (r + bob), -Math.sin(b) * (r + bob), off), 1.7, .8, PALE, .9) }
    sail(false)
    for (let k = 0; k < 5; k++) lights.push(...this.put((k - 2) * 31 + Math.sin(time * .013 + k * 2.1) * 9, -34 + (k % 2) * 12, 16 + k % 3 * 6), 58, 0, 0, 0, 4, this.right.x, 0, this.right.z, 27, .8, k * 3.7, 0, 0)
    lights.end()
    this.body.setArray4('uRing', ring).setFloats('uLamps', burning)
  }
}
/** Metres from the middle of the ring within which everything lies that belongs to it, ships on their way included. */
const REACH = 210
const TRAFFIC = ['#ffd9a0', '#ffc070', '#cfe2ff', '#e8e2d0'].map(hex => colorOf(hex, .9)), AMBER = colorOf('#ffb45e', .9), PALE = colorOf('#c9c2b0'), HUES = RACES.map(({ id }) => colorOf(LAMPS[id], .72).add(new Vector3(.16, .16, .16)))
