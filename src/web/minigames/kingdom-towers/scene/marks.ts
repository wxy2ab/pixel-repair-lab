// What lies flat on the ground: the soft shadow under everybody, pools of light, scorched earth, cracks, frost, magic circles, rings
// that show how far something reaches, and warnings of what is about to come down.
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { BURN, COMMON, type Daylight, VIVID } from './light'

export const SHADOW = 0, POOL = 1, RING = 2, REACH = 3, SCORCH = 4, CRACKS = 5, SPLAT = 6, CIRCLE = 7, FROST = 8, SHOCK = 9, WARN = 10, ROOTS = 11, STEP = 12, VENOM = 13, CHEVRON = 14, VOID = 15, SUNBURST = 16, FLAMES = 17, HEX = 18, SWEEP = 19, RIPPLE = 20, LANE = 21, SPIRAL = 22, GEAR = 23
const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec4 vOwn; out vec3 vWorld;
void main() {
  // world0 where and how large, world1 colour and strength, world2 shape, turn, share, how much longer than wide; world3 since when, how long, two numbers of its own
  float t = world2.z, k = 1.; if (world3.y > 0.) { t = (uTime - world3.x) / world3.y; if (t < 0. || t >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; } }
  float a = world2.y, c = cos(a), s = sin(a); vec2 q = position.xy * vec2(world2.w, 1.) * world0.w; vP = position.xy; vTone = world1; vMore = vec4(world2.x, t, world2.w, world0.w); vOwn = world3; vWorld = world0.xyz + vec3(c * q.x - s * q.y, 0., s * q.x + c * q.y); gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const FRAGMENT = COMMON + BURN + VIVID + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vOwn; uniform sampler2D uGrain; uniform sampler2D uCells; layout(location = 0) out vec4 outColor;
float band(float d, float w) { return smoothstep(w, w * .35, abs(d)); }
void main() {
  float shape = vMore.x, t = vMore.y, r = length(vP), size = vMore.w, a = vTone.a, an = atan(vP.y, vP.x), w = fwidth(r) * 1.2, glow = 0., dark = 0.; vec3 c = vTone.rgb, over = c; vec4 g = texture(uGrain, vWorld.xz * .21), h = texture(uGrain, vWorld.xz * .8), cell = texture(uCells, vWorld.xz * .11);
  float timed = vOwn.y > 0. ? 1. : 0., last = mix(1., smoothstep(1., .7, t) * smoothstep(0., .03, t), timed); if (r > 1. && shape != 21. && shape != 14.) discard;
  if (shape < .5) { dark = pow(1. - r * r, 1.5) * a; over = vec3(.02, .02, .03); }
  else if (shape < 1.5) { glow = pow(1. - r, 1.8) * a * (.92 + .05 * sin(uTime * 7.3 + vWorld.x) + .03 * sin(uTime * 13.1 + vWorld.z)); }
  else if (shape < 2.5) { float k = .045 / max(.3, size * .5) + w; glow = band(r - (1. - k), k) * a * (vOwn.z > 0. ? smoothstep(.2, .3, abs(fract(an * vOwn.z / 6.2832 + uTime * vOwn.w) - .5) * 1.4) : 1.); dark = glow * .4; }
  else if (shape < 3.5) { float k = .07 / size + w; glow = (band(r - (1. - k), k) * 1.1 + smoothstep(.72, 1., r) * .16 + .035 + .05 * smoothstep(.03, .0, abs(fract(r * size * .5 - uTime * .12) - .5) * .4)) * a; dark = smoothstep(.72, 1., r) * .12 * a; }
  else if (shape < 4.5) { float n = g.r * .6 + h.r * .4, k = smoothstep(1., .35, r + (n - .5) * .9); dark = k * a * last * .86; over = vec3(.035, .028, .025); float m = h.r * .5 + cell.b * .18 + texture(uGrain, vWorld.xz * 2.7).r * .32, cold = smoothstep(.0, .45, t), low = mix(.52, .7, cold); glow = smoothstep(low, low + .12, m) * k * (1. - cold) * 1.1 * timed; c = burning(vec3(1., .42, .08), smoothstep(low, low + .3, m) * (1. - cold * .6)); }
  else if (shape < 5.5) { vec4 q = texture(uCells, vWorld.xz * .13 + vOwn.zw); float k = smoothstep(1., .3, r + (g.r - .5) * .5), line = smoothstep(.085, .0, q.g) * k; dark = line * a * last * .92; over = vec3(.02); glow = line * smoothstep(.5, .0, t) * timed * 1.3 * smoothstep(.035, .0, q.g); }
  else if (shape < 6.5) { float n = .72 + .2 * sin(an * 5. + vOwn.z * 9.) + .12 * sin(an * 11. + vOwn.z * 30.) + (h.r - .5) * .3, grow = min(1., t * 9. + 1. - timed), k = smoothstep(n * grow, n * grow - .12, r); dark = k * a * last; over = c * (.55 + .5 * h.r) * (uSkyColor + uSunColor * .3) + smoothstep(.5, .7, h.g) * .12; }
  else if (shape < 7.5) {
    // A circle of signs: two rims, a star, and runes that wander round.
    float turn = uTime * vOwn.w, k = .014 + w, one = band(r - .96, k) + band(r - .8, k * .8), sides = max(3., vOwn.z), q = abs(mod(an + turn, 6.2832 / sides) - 3.1416 / sides), star = band(r * cos(q) - .78 * cos(3.1416 / sides), k), q2 = abs(mod(an - turn * 1.6 + .5, 6.2832 / sides) - 3.1416 / sides), star2 = band(r * cos(q2) - .5 * cos(3.1416 / sides), k * .8);
    float at = (an + turn * .7) * 3.8197, n = floor(at), f = fract(at) - .5; vec2 u = vec2(f * 2.2, (r - .88) * 22.); float s = n + 40., sign_ = 0.; if (abs(u.x) < .8 && abs(u.y) < 1.2) { sign_ = smoothstep(.22, .1, abs(u.x + (hash(s) - .5) * .5)) + smoothstep(.22, .1, abs(u.y - (hash(s + 1.) - .5) * 1.4 + u.x * (hash(s + 2.) - .5) * 2.)); sign_ = min(1., sign_) * step(abs(u.y), .95); }
    glow = (one + star * .8 + star2 * .7 + sign_ * .9 + pow(1. - r, 2.) * .25 + .06) * a * last * (.85 + .15 * sin(uTime * 3.)); dark = .12 * a * last;
  }
  else if (shape < 8.5) { float n = g.r * .5 + h.r * .5, k = smoothstep(1., .55, r + (n - .5) * .9), q = smoothstep(.09, .0, texture(uCells, vWorld.xz * .24).g); dark = k * a * last * (.62 + .3 * q); over = mix(vec3(.52, .74, .95), vec3(.95, .98, 1.), q * .8 + h.a * .3) * (uSkyColor * .7 + uSunColor * .28); glow = k * step(.94, h.a) * (.5 + .5 * sin(uTime * 4. + h.r * 60.)) * a * last * .8; c = vec3(.8, .95, 1.2); }
  else if (shape < 9.5) { // A wave that runs outward: a thin bright front and streaks it leaves behind.
    float f = 1. - t, at = (1. - f * f * sqrt(f)) * .95, k = .012 + .034 * f, ray = texture(uGrain, vec2(an * 1.4324 + vOwn.z, r * .22 - t * .5)).r * .6 + texture(uGrain, vec2(an * 3.1 + vOwn.w, r * .5)).g * .4, wake = smoothstep(at - .16 - .42 * f, at, r) * step(r, at);
    glow = (band(r - at, k + w) * 1.1 + wake * wake * (.16 + .95 * smoothstep(.36, .78, ray))) * sqrt(f) * f * a * 1.15; dark = wake * .1 * f * a; }
  else if (shape < 10.5) { float beat = .6 + .4 * sin(uTime * 11.), k = .05 / size + w, fill = step(r, t), stripes = smoothstep(.4, .5, abs(fract((vWorld.x + vWorld.z) * .9 - uTime * .5) - .5) * 1.4); glow = (band(r - (1. - k), k) * 1.4 + fill * (.16 + .16 * stripes) + band(r - t, .03 + w) * .9 + .06) * a * (.7 + .5 * beat); dark = (.18 + fill * .12) * a; }
  else if (shape < 11.5) { float tw = an * 2.2 + r * 5. + g.r * 3., arm = abs(fract(tw * 1.2732 / 2.) - .5) * 2., grow = min(1., t * 5. + 1. - timed), k = smoothstep(.36 * (1. - r * .7), .1, arm) * smoothstep(grow, grow - .15, r); dark = k * a * last; over = mix(vec3(.1, .065, .035), vec3(.2, .22, .08), h.r) * (uSkyColor + uSunColor * .4); }
  else if (shape < 12.5) { dark = smoothstep(1., .5, r + (h.r - .5) * .5) * a * last; over = c * .1; }
  else if (shape < 13.5) { vec2 p = vWorld.xz * .3; float n = texture(uGrain, p * .5 + vec2(uTime * .02, 0)).r, b = texture(uCells, p * .7 + vec2(0, uTime * .03)).r, k = smoothstep(1., .6, r + (g.r - .5) * .6); dark = k * a * last * .72; over = c * (.35 + .5 * n) * (uSkyColor + uSunColor * .3); glow = k * smoothstep(.2, .05, b) * a * last * .55 + band(r + (g.r - .5) * .6 - .8, .1) * a * last * .5; }
  else if (shape < 14.5) { vec2 p = vP; float d = abs(p.x + abs(p.y) * .8 - .2 + t * .3); glow = smoothstep(.2, .1, d) * step(abs(p.y), .8) * a * (1. - t); dark = glow * .3; }
  else if (shape < 15.5) { float tw = an * 2. - r * 7. + uTime * 2.4, s = .5 + .5 * sin(tw * 1.5 + g.r * 5.), k = smoothstep(1., .75, r + (h.r - .5) * .16); dark = k * a * last * .92; over = vec3(.02, .01, .04); glow = (k * s * smoothstep(.15, .9, r) * .55 + band(r - .93, .05) * 1.1) * a * last; }
  else if (shape < 16.5) { float ray = pow(.5 + .5 * cos(an * 12. + uTime * .5), 4.); glow = ((1. - r) * (.35 + ray * .5) + band(r - .93, .04) * .9 + band(r - .7, .025) * .5) * a * last; }
  else if (shape < 17.5) { float n = texture(uGrain, vWorld.xz * .5 + vec2(uTime * .05, -uTime * .13)).r * .66 + texture(uGrain, vWorld.xz * 1.6 + vec2(-uTime * .09, -uTime * .3)).r * .34, k = smoothstep(1., .45, r + (g.r - .5) * .8), low = mix(.62, .42, last); dark = k * a * last * .5; over = vec3(.03, .02, .015); glow = k * smoothstep(low, low + .18, n) * a * smoothstep(0., .3, last); c = burning(vTone.rgb, smoothstep(.44, .8, n) * .9); }
  else if (shape < 18.5) { vec2 p = vWorld.xz * 1.1; vec2 q = vec2(p.x * 1.1547, p.y + mod(floor(p.x * 1.1547), 2.) * .5), f = abs(fract(q) - .5); float d = abs(max(f.x * 1.5 + f.y, f.y * 2.) - 1.); glow = (smoothstep(.12, .03, d) * smoothstep(1., .3, r) * .6 + band(r - .96, .03) + .05) * a * last * (.8 + .2 * sin(uTime * 4. - r * 9.)); }
  else if (shape < 19.5) { float d = mod(an - vOwn.z + 3.1416, 6.2832) - 3.1416, open = vOwn.w; glow = step(abs(d), open) * (smoothstep(.1, 1., r) * .3 + band(r - .97, .03) + smoothstep(.05, .0, abs(abs(d) - open)) * .5) * a * last; }
  else if (shape < 20.5) { float d = r - t; glow = (band(d, .05) + band(d + .22, .04) * .5) * (1. - t) * a; }
  else if (shape < 21.5) { vec2 p = abs(vP); float k = smoothstep(1., .9, p.y) * smoothstep(1., .96, p.x), run = smoothstep(.55, .75, abs(fract(vP.x * vMore.z * size * .35 - uTime * 1.6 + p.y * .4) - .5) * 1.6); glow = k * (.12 + run * .4 * smoothstep(1., .3, p.y) + smoothstep(.82, .95, p.y) * .7) * a * last; dark = k * .16 * a * last; }
  else if (shape < 22.5) { float s = fract(an / 6.2832 * 2. + r * 2.2 - uTime * .9); glow = smoothstep(.5, .0, abs(s - .5)) * smoothstep(1., .7, r) * smoothstep(.05, .3, r) * a * last * .8; }
  else { float tooth = step(.0, sin(an * 12. + uTime * vOwn.w)), rim = .8 + .12 * tooth; glow = (band(r - rim, .05) + band(r - .45, .04) + smoothstep(.06, .02, abs(sin(an * 3. + uTime * vOwn.w * .25)) * r) * step(.45, r) * step(r, .8)) * a * last; }
  // Lit things on the ground also hide a little of it, or nothing could be seen on snow.
  float cover = min(1., dark + min(.5 + .35 * uAir.z, glow * .26 * (1. + 2. * uAir.z))); c = vivid(c); vec3 sum = finished(c * glow) + finished(over) * dark; outColor = vec4(sum, cover);
}`
export interface MarkMore { turn?: number; share?: number; long?: number; own?: number; own2?: number; y?: number }
export class Marks {
  private readonly low: Layer; private readonly now: Layer; private readonly kept: Layer; private n = 0
  constructor(scene: Scene, light: Daylight) {
    const make = (name: string, room: number, order: number) => { const layer = new Layer(scene, light, name, QUAD, room, VERTEX, FRAGMENT, { mixed: true, order, samplers: ['uGrain', 'uCells'] }); layer.material.setTexture('uGrain', light.grain!).setTexture('uCells', light.cells!); layer.material.zOffset = -2; return layer }
    this.low = make('shades', 1200, 1); this.kept = make('kept marks', 420, 2); this.now = make('marks', 420, 3)
  }
  begin() { this.low.begin(); this.now.begin(); this.n = 0 }
  /** The soft dark spot everybody stands on. */
  shade(x: number, z: number, r: number, much = .5, y = .022) { this.low.push(x, y, z, r, 0, 0, 0, much, SHADOW, 0, 0, 1, 0, 0, 0, 0) }
  /** One mark in this frame. */
  put(shape: number, x: number, z: number, r: number, [cr, cg, cb]: readonly [number, number, number], a = 1, { turn = 0, share = 0, long = 1, own = 0, own2 = 0, y }: MarkMore = {}) { this.now.push(x, y ?? .03 + (this.n++ % 24) * .0007, z, r, cr, cg, cb, a, shape, turn, share, long, 0, 0, own, own2) }
  /** One that stays for a while and fades by itself. */
  keep(now: number, seconds: number, shape: number, x: number, z: number, r: number, [cr, cg, cb]: readonly [number, number, number], a = 1, { turn = Math.random() * 6.283, long = 1, own = Math.random(), own2 = Math.random(), y }: MarkMore = {}, late = 0) { this.kept.keep(now + late + seconds, x, y ?? .026 + (this.n++ % 24) * .0007, z, r, cr, cg, cb, a, shape, turn, 0, long, now + late, seconds, own, own2) }
  end(now: number) { this.low.end(); this.now.end(); this.kept.flush(now) }
  dispose() { for (const l of [this.low, this.now, this.kept]) l.dispose() }
}
