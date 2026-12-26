// Everything small that flies about: fire, smoke and sparks from the common kit, and with them leaves, feathers, snow, coins, bones,
// splinters, notes and runes. Each one is written down once, when it is born; the graphics card does the rest.
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON, type Light } from '../../interstellar-defense/scene/shade'
import { BURN, VIVID } from './light'
import { FIRE as COMMON_FIRE, Sparks } from '../../interstellar-defense/scene/sparks'

export { BUBBLE, CHIP, CRACKLE, DROP, DUST, EMBER, FIRE, GLOW, HOOP, pack, PETAL, PLUS, type Rgb, SHARD, SMOKE, SPARK, STAR } from '../../interstellar-defense/scene/sparks'
export const LEAFLET = 16, PLUME = 17, FLAKE = 18, NOTE = 19, RUNE = 20, COIN = 21, HEART = 22, WISP = 23, BONE = 24, SKULL = 25, ZED = 26, SPLINT = 27, ASH = 28, RISE = 29, SINK = 30, STONE = 31, CROWN = 32, WEBS = 33
/** Fire of our own: it is eaten away from the rim as it burns out, and any colour may burn. */
const BURNS = 34

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vP; out float vAge; out vec3 vTone; flat out vec4 vMore; out float vLight; flat out float vNear;
void main() {
  float t = uTime - world0.w, life = world1.w, k = t / life; vP = position.xy; vLight = 1.;
  if (t < 0. || k >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; }
  float shape = world3.z, seed = fract(world3.w), g = world2.z, drag = world2.w, slow = exp(-drag * t), reach = drag > .01 ? (1. - slow) / drag : t, size = mix(world2.x, world2.y, shape == 34. ? 1. - (1. - k) * (1. - k) : k); vec3 v = world1.xyz, p = world0.xyz + v * reach; p.y -= g * t * t * .5; float turn = t;
  bool drifts = shape == 16. || shape == 17. || shape == 18. || shape == 28., tumbles = drifts && shape != 18. || shape == 24. || shape == 27. || shape == 31., falls = g > .3 && !drifts;
  if (drifts) { p.xz += vec2(sin(t * 2.3 + seed * 40.), cos(t * 1.9 + seed * 60.)) * .32 * min(1., t); p.y = max(p.y, .03); }
  if (shape == 23.) p += vec3(sin(t * 4. + seed * 30.), sin(t * 3.1 + seed * 9.) * .4, cos(t * 3.6 + seed * 50.)) * .14 * min(1., t * 2.);
  if (falls) {
    // Hits the ground, jumps twice and stays lying there.
    float low = size * .32, h = max(0., world0.y - low), hit = (v.y + sqrt(max(0., v.y * v.y + 2. * g * h))) / g;
    if (t > hit) { float after = t - hit, jump = sqrt(max(0., v.y * v.y + 2. * g * h)) * .4, rest = 2. * jump / g, y = jump * after - g * after * after * .5; if (after > rest) { float more = after - rest; y = max(0., jump * .4 * more - g * more * more * .5); } p.y = low + max(0., y); turn = hit + min(after, rest * 1.4) * .7; float far = hit + (1. - exp(-after * 3.)) / 3. * .55; p.xz = world0.xz + v.xz * (drag > .01 ? (1. - exp(-drag * far)) / drag : far); }
  }
  vNear = smoothstep(.35, 1.4, length(uEye - p) / (.5 + size * 1.6)); // Nothing may stick to the lens.
  vec3 to = normalize(uEye - p), right = normalize(cross(vec3(0, 1, 0), to)), up = cross(to, right), at;
  if (tumbles) { vec3 axis = normalize(vec3(hash(seed * 91.) - .5, hash(seed * 17.) - .5, hash(seed * 53.) - .5) + .01); float a = turn * (drifts ? 1.6 : 4. + hash(seed * 7.) * 9.) + seed * 40.; vec4 q = vec4(axis * sin(a), cos(a)); at = p + spin(q, vec3(position.xy * size * (shape == 27. ? vec2(1., .22) : shape == 24. ? vec2(1., .42) : shape == 17. ? vec2(1., .4) : shape == 31. ? vec2(1., .72 + .28 * seed) : vec2(1., .55)), 0.)); vec3 n = spin(q, vec3(0, 0, 1)); vLight = .45 + .55 * abs(dot(n, uSunWay)); }
  else if (shape == 21.) { float a = t * (7. + seed * 5.) + seed * 9., c = cos(a); at = p + (right * position.x * max(.12, abs(c)) + up * position.y) * size; vLight = .6 + .9 * pow(abs(c), 6.); }
  else { float a = shape == 34. ? seed * 6.283 + (seed - .5) * t * 2.2 : shape == 19. || shape == 26. ? sin(t * 3. + seed * 20.) * .3 : shape == 18. ? t * (seed - .5) * 3. : 0., c = cos(a), s = sin(a); at = p + (right * (c * position.x - s * position.y) + up * (s * position.x + c * position.y)) * size; }
  float c = world3.x; vTone = real(vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.); vAge = k; vMore = vec4(shape, seed, t, world3.y); gl_Position = viewProjection * vec4(at, 1.);
  if (shape == 34.) { vec4 n = viewProjection * vec4(at + to * size * .9, 1.); gl_Position.z = n.z / n.w * gl_Position.w; }
}`
const FRAGMENT = COMMON + BURN + VIVID + /* glsl */`
in vec2 vP; in float vAge; in vec3 vTone; flat in vec4 vMore; in float vLight; flat in float vNear; layout(location = 0) out vec4 outColor;
float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
void main() {
  float shape = vMore.x, seed = vMore.y, k = vAge, power = vMore.w, a = 0., glow = 0., r = length(vP), out_ = smoothstep(1., .75, k) * smoothstep(0., .06, k); vec3 c = vTone; vec2 p = vP;
  vec3 day = uSkyColor * .55 + uGroundColor * .2 + uSunColor * .42 * vLight;
  if (shape > 33.5) {
    vec2 q = p * (1. - .22 * k) + (vec2(noise2(p * 1.6 + seed * 21.), noise2(p * 1.6 + seed * 43. + 7.)) - .5) * .7; float n = noise(vec3(q * 1.7 + seed * 37., k * 2. + seed * 9.)) * .5 + noise(vec3(q * 4.2 + seed * 5., k * 3.4)) * .3 + noise(vec3(q * 9.5 - seed * 13., k * 5.)) * .2, d = 1. - r + (n - .5) * 1.45 - k * k * 1.1; a = smoothstep(.02, .14, d) * smoothstep(0., .05, k) * smoothstep(1.02, .84, r); if (a < .01) discard;
    float heat = clamp(d * .9 + (n - .5) * 1.9 + (1. - k) * .55 - .3, 0., 1.); outColor = vec4(finished(burning(c, heat) * power) * a, a * mix(.8, .92, heat)) * vNear; return;
  }
  if (shape < 16.5) { float w = .52 * (1. - p.x * p.x), d = abs(p.y); a = smoothstep(w, w - .1, d); c *= .75 + .35 * smoothstep(.04, .1, d) + .15 * p.x; }
  else if (shape < 17.5) { float w = .8 * (1. - pow(abs(p.x), 2.4)) * (.55 + .45 * smoothstep(-1., .2, p.x)), d = abs(p.y); a = smoothstep(w, w - .14, d) * (.8 + .2 * sin((p.x + d * .6) * 34.)); c = mix(c * 1.15, c * .7, smoothstep(.1, .0, d)); }
  else if (shape < 18.5) { float an = atan(p.y, p.x), arm = abs(sin(an * 3.)); a = max(smoothstep(.5, .1, r), smoothstep(.16, .04, arm * r) * smoothstep(1., .8, r)) * .95; c = c * 1.1; }
  else if (shape < 19.5) { vec2 q = p - vec2(-.28, -.58); q.y += q.x * .35; float d = min(length(q * vec2(1., 1.35)) - .3, line(p, vec2(.0, -.5), vec2(.0, .72)) - .07); d = min(d, line(p, vec2(.0, .72), vec2(.48, .3)) - .09 + p.x * .06); glow = smoothstep(.04, -.02, d) * 1.1 + smoothstep(.35, 0., d) * .25; }
  else if (shape < 20.5) { float s = floor(seed * 40.), d = line(p, vec2(-.25, -.8), vec2(-.25, .8)); d = min(d, line(p, vec2(-.25, .8 - .9 * hash(s)), vec2(.45, .5 - .9 * hash(s + 2.)))); d = min(d, line(p, vec2(-.25, -.8 + .9 * hash(s + 3.)), vec2(.45, -.5 + .9 * hash(s + 5.)))); if (hash(s + 7.) > .5) d = min(d, line(p, vec2(.45, -.4), vec2(.45, .5))); glow = smoothstep(.13, .05, d) * 1.2 + smoothstep(.45, 0., d) * .3; }
  else if (shape < 21.5) { a = smoothstep(1., .92, r); float rim = smoothstep(.72, .8, r), dot_ = smoothstep(.3, .24, abs(p.x) + abs(p.y)); c = mix(c, c * .55, max(smoothstep(.06, .0, abs(r - .74)), dot_)) * (.9 + .5 * vLight) + rim * .08; c += vec3(1.2, 1., .6) * smoothstep(1.35, 1.5, vLight); }
  else if (shape < 22.5) { vec2 q = vec2(abs(p.x), p.y + .12); float d = length(q - vec2(.36, .24)) - .42; d = min(d, max(q.x + -q.y * .9 - .62, -.0 + q.y - .3)); glow = smoothstep(.05, -.05, d) * 1.1 + smoothstep(.35, 0., d) * .2; }
  else if (shape < 23.5) { vec2 q = p; q.x += sin(q.y * 4. + vMore.z * 9. + seed * 20.) * .16 * (1. - q.y) * .6; float w = .42 * smoothstep(-1., .45, q.y) * smoothstep(1., .5, q.y), d = abs(q.x); glow = smoothstep(w + .02, w * .4, d) * .9 + pow(max(0., 1. - r), 2.) * .5; float eyes = smoothstep(.085, .05, length(vec2(abs(q.x) - .14, q.y - .42))); glow *= 1. - eyes * .85; }
  else if (shape < 24.5) { float d = min(abs(p.y) - .34, 9.); d = max(d, abs(p.x) - .62); d = min(d, length(vec2(abs(p.x) - .68, abs(p.y) - .42)) - .36); a = smoothstep(.06, 0., d); c *= .8 + .3 * vLight; }
  else if (shape < 25.5) { float d = min(length(p * vec2(1., 1.05) - vec2(0, .2)) - .62, max(abs(p.x) - .34, abs(p.y + .5) - .3)); d = max(d, -(length(vec2(abs(p.x) - .27, p.y - .12)) - .19)); d = max(d, -(max(abs(abs(p.x) - .11) - .035, abs(p.y + .66) - .16))); glow = smoothstep(.05, -.02, d) * .95 + smoothstep(.4, 0., d) * .22; }
  else if (shape < 26.5) { float d = min(line(p, vec2(-.5, .55), vec2(.5, .55)), min(line(p, vec2(.5, .55), vec2(-.5, -.55)), line(p, vec2(-.5, -.55), vec2(.5, -.55)))); glow = smoothstep(.18, .1, d) + smoothstep(.45, 0., d) * .2; }
  else if (shape < 27.5) { a = smoothstep(1., .9, abs(p.x) + abs(p.y) * .35) * step(abs(p.y), .92 - .3 * abs(p.x)); c *= .75 + .3 * hash2(vec2(floor(p.y * 4.), seed)); }
  else if (shape < 28.5) { float n = noise2(p * 2.4 + seed * 30.); a = smoothstep(.95, .6, r + n * .5); float hot = smoothstep(.35, .0, k) * smoothstep(.5, .8, n); c = mix(c, vec3(1.5, .5, .1) * power, hot); }
  else if (shape < 30.5) { float s = shape < 29.5 ? 1. : -1.; vec2 q = vec2(abs(p.x), p.y * s); float d = min(line(q, vec2(0, .55), vec2(.55, 0.)), line(q, vec2(0, .02), vec2(.55, -.53))); glow = smoothstep(.17, .09, d) * 1.1 + smoothstep(.45, 0., d) * .2; }
  else if (shape < 31.5) { float an = atan(p.y, p.x), rim = .82 + .14 * sin(an * 3. + seed * 20.) + .06 * sin(an * 7. + seed * 50.); a = smoothstep(rim, rim - .06, r); float cut_ = step(0., sin(an * 2. + seed * 9.) * r - .25); c *= .72 + .34 * cut_ + .2 * vLight; }
  else if (shape < 32.5) { float top = abs(fract(p.x * 1.5 + .5) - .5) * 1.1, d = max(max(abs(p.x) - .7, -p.y - .5), p.y - .1 - top); glow = smoothstep(.05, -.03, d) + smoothstep(.4, 0., d) * .25; }
  else { float an = atan(p.y, p.x), arm = abs(fract(an * 1.2732 + .5) - .5) * r * .8, sag = r - .08 * cos(an * 8.); a = max(smoothstep(.05, .015, arm), smoothstep(.05, .015, abs(fract(sag * 3.4) - .5) * .3)) * smoothstep(1., .9, r) * .8; }
  if (a > 0.) { a *= out_; if (a < .01) discard; outColor = vec4(finished(c * day * power) * a, a) * vNear; return; }
  glow *= out_ * power; c = vivid(c); outColor = vec4(finished(c * glow), min(.9, max(0., glow - .15 * (1. - uAir.z)) * .7 * (1. + .8 * uAir.z))) * vNear;
}`

export class Motes extends Sparks {
  readonly bits: Layer
  constructor(scene: Scene, light: Light) { super(scene, light); this.bits = new Layer(scene, light, 'bits', QUAD, [500, 1400, 3000, 5000][light.quality], VERTEX, FRAGMENT, { mixed: true, order: 50 }) }
  /** The clock stands, as in a pause. What lives for a frame only is laid anew in every frame and would pile up to a white ball. */
  still = false; mute = false
  override add(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: number, power = 1, stretch = 0, late = 0) {
    if (this.mute || this.still && life < .07 && !late) return
    if (shape === COMMON_FIRE) shape = BURNS
    if (shape < 16) return super.add(shape, x, y, z, vx, vy, vz, life, from, to, gravity, drag, tone, power, stretch, late)
    const born = this.now + late; this.bits.keep(born + life, x, y, z, born, vx, vy, vz, life, from, to, gravity, drag, tone, power, shape, Math.random() * .998)
  }
  override flush() { super.flush(); this.bits.flush(this.now) }
  override dispose() { super.dispose(); this.bits.dispose() }
}
