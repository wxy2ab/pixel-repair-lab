// Kingdom Guardian and Kingdom Towers draw with this file. It is the one Interstellar Defense had when they were built on it; since then that game has light, stuff and shapes of its own.
// Fire, smoke, sparks, dust, splinters. Each speck is written down once, when it is born: where, how fast and for how long.
// From then on the graphics card moves it, so ten thousand of them cost the processor nothing.
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../interstellar-defense/scene/layer'
import { COMMON, type Light } from './shade'

export type Rgb = readonly [number, number, number]
export const GLOW = 0, SPARK = 1, SMOKE = 2, FIRE = 3, SHARD = 4, CHIP = 5, STAR = 6, DROP = 7, PETAL = 8, PLUS = 9, HOOP = 10, DUST = 11, CRACKLE = 12, BUBBLE = 13, EMBER = 14, CASING = 15
/** Three shades from 0 to 1 in one number. */
export const pack = ([r, g, b]: Rgb) => Math.round(Math.min(1, r) * 255) * 65536 + Math.round(Math.min(1, g) * 255) * 256 + Math.round(Math.min(1, b) * 255)

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vP; out float vAge; out vec3 vTone; flat out vec4 vMore;
void main() {
  float t = uTime - world0.w, life = world1.w, k = t / life; vP = position.xy;
  if (t < 0. || k >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; }
  float shape = world3.z, seed = fract(world3.w), stretch = floor(world3.w) * .25, g = world2.z, drag = world2.w, slow = exp(-drag * t), reach = drag > .01 ? (1. - slow) / drag : t;
  vec3 v = world1.xyz, p = world0.xyz + v * reach, speed = v * slow; float size = mix(world2.x, world2.y, shape == 2. || shape == 3. || shape == 11. ? 1. - (1. - k) * (1. - k) : k);
  p.y -= g * t * t * .5; speed.y -= g * t;
  bool solid = shape == 4. || shape == 5. || shape == 8. || shape == 15.; float turn = t;
  if (solid && g > .5) {
    // Hits the ground, jumps once more and stays lying there.
    float floor_ = size * .35, fall = max(0., world0.y - floor_), up = v.y, hit = (up + sqrt(max(0., up * up + 2. * g * fall))) / g;
    if (t > hit) { float after = t - hit, jump = sqrt(max(0., up * up + 2. * g * fall)) * .34, rest = 2. * jump / g; p.y = floor_ + max(0., jump * after - g * after * after * .5); turn = hit + min(after, rest) * .6; float far = hit + (1. - exp(-after * 3.)) / 3. * .5; p.xz = world0.xz + v.xz * (drag > .01 ? (1. - exp(-drag * far)) / drag : far); if (after > rest) speed = vec3(0); }
  }
  if (shape == 8.) p.xz += vec2(sin(t * 3. + seed * 40.), cos(t * 2.4 + seed * 60.)) * .25 * min(1., t);
  if (shape == 11.) p.y = max(p.y, size * .3);
  vec3 to = normalize(uEye - p), right = normalize(cross(vec3(0, 1, 0), to)), up = cross(to, right), at;
  if (solid) {
    vec3 axis = normalize(vec3(hash(seed * 91.) - .5, hash(seed * 17.) - .5, hash(seed * 53.) - .5) + .01); float a = turn * (4. + hash(seed * 7.) * 14.) + seed * 40.;
    if (shape == 8.) a = turn * 2.4 + seed * 40.;
    vec4 q = vec4(axis * sin(a), cos(a)); vec2 c = position.xy * size * (shape == 15. ? vec2(1., .36) : shape == 8. ? vec2(1., .5) : vec2(1., .55 + .45 * seed)); at = p + spin(q, vec3(c, 0.));
    vec3 n = spin(q, vec3(0, 0, 1)); vAge = k; vMore = vec4(shape, seed, abs(dot(n, uSunWay)), world3.y);
  } else {
    if (stretch > 0.) { vec3 way = normalize(speed + vec3(0, 1e-4, 0)), side = cross(way, to); float wide = length(side); side = wide > .02 ? side / wide : right; float tall = size * (1. + stretch * min(3., length(speed) * .12)); at = p + side * position.x * size + way * position.y * tall * max(.25, wide); }
    else { float a = seed * 6.283 + (shape == 2. || shape == 3. || shape == 11. ? (seed - .5) * t * 1.6 : 0.), c = cos(a), s = sin(a); vec2 q = shape == 6. || shape == 9. ? position.xy : vec2(c * position.x - s * position.y, s * position.x + c * position.y); at = p + (right * q.x + up * q.y) * size; }
    // Nothing glows its way through the ground.
    vAge = k; vMore = vec4(shape, seed, 1., world3.y);
  }
  float c = world3.x; vTone = real(vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.);
  gl_Position = viewProjection * vec4(at, 1.);
  // Round things must not be cut off where they reach into the ground, so they stand a little closer than they are.
  if (!solid && stretch <= 0.) { vec4 n = viewProjection * vec4(at + to * size * .95, 1.); gl_Position.z = n.z / n.w * gl_Position.w; }
}`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; in float vAge; in vec3 vTone; flat in vec4 vMore; layout(location = 0) out vec4 outColor;
void main() {
  float shape = vMore.x, seed = vMore.y, r = length(vP), k = vAge, power = vMore.w, a = 0., glow = 0.; vec3 c = vTone;
  if (shape < .5) { glow = pow(max(0., 1. - r), 2.) * (1. - k); }
  else if (shape < 1.5) { float w = abs(vP.x); glow = max(0., 1. - w * w - w * .3) * smoothstep(-1., .6, vP.y) * smoothstep(1., .7, vP.y) * (1. - k * k); c = mix(c, vec3(1), .5 * max(0., 1. - w * 3.)); }
  else if (shape < 2.5) {
    // Smoke: round lumps in the light of the sun, thinning out.
    float n = noise(vec3(vP * 2.1 + seed * 37., k * 1.6 + seed * 9.)) * .65 + noise(vec3(vP * 5. - seed * 11., k * 2.4)) * .35; a = smoothstep(1., .25, r + (n - .5) * 1.05) * smoothstep(0., .08, k) * pow(1. - k, 1.3) * power;
    float round_ = sqrt(max(0., 1. - r * r)); vec3 l = uSkyColor * .55 + uGroundColor * .3 + uSunColor * .3 * clamp(.5 + vP.y * .5 + (n - .5) * 1.4 + round_ * .2, 0., 1.3); outColor = vec4(finished(c * l) * a, a); return;
  }
  else if (shape < 3.5) {
    // Fire: white hot, then yellow, orange and red, and what is left of it is smoke.
    float n = noise(vec3(vP * 2.4 + seed * 37., k * 2.6 + seed * 9.)) * .6 + noise(vec3(vP * 5.6 + seed * 5., k * 4.)) * .4, body = smoothstep(1., .2, r + (n - .5) * 1.25), heat = clamp((1. - k * 1.55) * 1.35 + (n - .5) * 1.1 - r * .35, 0., 1.);
    vec3 fire = mix(c * vec3(.55, .2, .14), c, smoothstep(.08, .42, heat)); fire = mix(fire, mix(c, vec3(1, .86, .5), .6), smoothstep(.4, .7, heat)); fire = mix(fire, vec3(1, .95, .8), smoothstep(.72, 1., heat)); a = body * smoothstep(1., .55, k) * smoothstep(0., .03, k);
    float hot = smoothstep(.04, .4, heat); vec3 soot = vec3(.055, .05, .055) * (uSkyColor + uSunColor * .3) * (1. + n); outColor = vec4(finished(mix(soot, fire * (.95 + heat * heat * 2.1) * power, hot)) * a, a * (1. - hot * .22)); return;
  }
  else if (shape < 4.5) { if (vP.x + abs(vP.y) * 1.2 > .9) discard; glow = (.55 + 1.1 * vMore.z) * smoothstep(1., .6, k); }
  else if (shape < 5.5) { if (abs(vP.x) + abs(vP.y) * .7 > 1.05) discard; a = smoothstep(1., .82, k); outColor = vec4(finished(c * (uSkyColor * .7 + uGroundColor * .3 + uSunColor * vMore.z * .8) + vTone * max(0., power - 1.) * (1. - k)) * a, a); return; }
  else if (shape < 6.5) { vec2 q = abs(vP); float ray = max(0., 1. - q.x) * smoothstep(.09, 0., q.y) + max(0., 1. - q.y) * smoothstep(.09, 0., q.x); glow = (ray * 1.1 + pow(max(0., 1. - r), 3.) * 1.6) * (1. - k); c = mix(c, vec3(1), .45 * max(0., 1. - r * 1.6)); }
  else if (shape < 7.5) { vec2 q = vec2(vP.x, vP.y * .9 - .05); float d = length(q); a = smoothstep(.95, .6, d + max(0., -vP.y) * abs(vP.x) * .8) * smoothstep(1., .8, k); float shine = smoothstep(.5, .1, length(q - vec2(-.25, .35))); outColor = vec4(finished(c * (uSkyColor * .8 + uSunColor * .4) + vTone * .5 * power + shine * .5) * a, a); return; }
  else if (shape < 8.5) { float d = length(vec2(vP.x, vP.y * (1.1 + vP.x * .5))); if (d > 1.) discard; glow = (.6 + .8 * vMore.z) * smoothstep(1., .7, k) * smoothstep(0., .05, k); }
  else if (shape < 9.5) { vec2 q = abs(vP); float d = max(min(q.x, q.y) - .16, max(q.x, q.y) - .62); glow = (smoothstep(.06, 0., d) + smoothstep(.4, 0., d) * .3) * smoothstep(0., .15, k) * (1. - k); }
  else if (shape < 10.5) { float w = .035 + .09 * (1. - k); glow = (smoothstep(w, 0., abs(r - .9)) + smoothstep(.3, .9, r) * step(r, .9) * .18) * (1. - k) * (1. - k); }
  else if (shape < 11.5) {
    float n = noise(vec3(vP * 1.9 + seed * 37., k * 1.2 + seed * 9.)) * .6 + noise(vec3(vP * 4.6 - seed * 11., k * 2.)) * .4; a = smoothstep(1., .2, r + (n - .5) * 1.1) * smoothstep(0., .1, k) * pow(1. - k, 1.5) * power * smoothstep(-1., -.35, vP.y + .3);
    outColor = vec4(finished(c * (uSkyColor * .55 + uGroundColor * .25 + uSunColor * .34 * (.5 + n * .7))) * a, a); return;
  }
  else if (shape < 12.5) { float s = floor(uTime * 24.) + seed * 50., y = vP.y + (noise2(vec2(vP.x * 3.4 + s, s)) - .5) * 1.5; glow = (smoothstep(.12, 0., abs(y)) + smoothstep(.5, 0., abs(y)) * .22) * smoothstep(1., .5, abs(vP.x)) * step(.25, hash(s)) * (1. - k * .6); c = mix(c, vec3(1), .5 * smoothstep(.08, 0., abs(y))); }
  else if (shape < 13.5) { float rim = smoothstep(.2, 0., abs(r - .78)); a = (rim * .8 + smoothstep(.8, .7, r) * .18) * smoothstep(1., .9, k); float shine = smoothstep(.22, .05, length(vP - vec2(-.32, .34))); outColor = vec4(finished(c * (.6 + rim) + shine) * a, a); return; }
  else if (shape < 14.5) { float flick = .6 + .4 * sin(uTime * (17. + seed * 20.) + seed * 40.); glow = pow(max(0., 1. - r), 1.4) * flick * (1. - k * k) * 1.4; }
  else { a = smoothstep(1., .85, k); outColor = vec4(finished(vec3(.75, .5, .16) * (uSkyColor * .6 + uSunColor * vMore.z) + vec3(1, .6, .2) * max(0., .4 - k) * .8) * a, a); return; }
  // Light also outshines what is behind it, or everything would turn pale on bright ground.
  float k_ = glow * power; outColor = vec4(finished(c * k_), min(.9, max(0., k_ - .22) * .6));
}`

/** Everything that flies about. `rich` says how much of it there may be, from 0 to 1. */
export class Sparks {
  readonly body: Layer; readonly shine: Layer
  now = 0; rich = 1
  constructor(scene: Scene, light: Light) {
    const room = [900, 2400, 5200, 9000][light.quality]
    this.body = new Layer(scene, light, 'smoke', QUAD, room, VERTEX, FRAGMENT, { mixed: true, order: 40 })
    this.shine = new Layer(scene, light, 'sparks', QUAD, room * 2, VERTEX, FRAGMENT, { mixed: true, order: 60 })
  }
  /** One speck. `stretch` draws it out along its way, `late` is how many seconds it waits. */
  add(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: number, power = 1, stretch = 0, late = 0) {
    const born = this.now + late, layer = shape === SMOKE || shape === FIRE || shape === CHIP || shape === DROP || shape === DUST || shape === BUBBLE || shape === CASING ? this.body : this.shine
    layer.keep(born + life, x, y, z, born, vx, vy, vz, life, from, to, gravity, drag, tone, power, shape, Math.min(200, Math.floor(stretch * 4)) + Math.random() * .998)
  }
  /** How many of `n` there are to be, chance deciding about the last one. */
  some(n: number) { const v = n * this.rich; return Math.floor(v) + Number(Math.random() < v % 1) }
  flush() { this.body.flush(this.now); this.shine.flush(this.now) }
  dispose() { this.body.dispose(); this.shine.dispose() }
}
