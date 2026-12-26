// Kingdom Guardian and Kingdom Towers draw with this file. It is the one Interstellar Defense had when they were built on it; since then that game has light, stuff and shapes of its own.
// Everything drawn with light: shots under way, beams, lightning, the sweep of a blade, rings on the ground, domes, fronts that
// roll over the field, and the bars over the buildings.
import type { Scene } from '@babylonjs/core/scene'
import { ball, Layer, QUAD, RIBBON } from '../interstellar-defense/scene/layer'
import { COMMON, type Light } from './shade'
import type { Rgb } from './sparks'

const INSTANCE = 'in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; const vec4 GONE = vec4(0, 0, -2, 1);\n'
const OUT = 'layout(location = 0) out vec4 outColor;\n'

// ---- shots under way -------------------------------------------------------------------------------------
export const TRACER = 0, ORB = 1, COMET = 2, LANCE = 3
const BOLT_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec2 vSize;
void main() {
  vec3 way = world1.xyz; float wide = world1.w, half_ = world0.w * .5; vec3 mid = world0.xyz - way * half_, to = normalize(uEye - mid), side = cross(way, to); float s = length(side); side = s > .03 ? side / s : normalize(cross(vec3(0, 1, 0), to));
  vP = position.xy * vec2(wide, half_ + wide); vec3 at = mid + side * vP.x + mix(cross(to, side), way, smoothstep(.0, .3, s)) * vP.y; vTone = world2; vMore = world3; vSize = vec2(wide, half_); gl_Position = viewProjection * vec4(at, 1.);
}`
const BOLT = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec2 vSize; ${OUT}
void main() {
  float wide = vSize.x, half_ = vSize.y, kind = vTone.w, y = clamp(vP.y, -half_, half_), d = length(vP - vec2(0, y)) / wide, on = half_ > 0. ? (y + half_) / (half_ * 2.) : 1., glow; vec3 c = vTone.rgb;
  if (kind < .5) { glow = pow(max(0., 1. - d), 1.6) * on * on; c = mix(c, vec3(1), vMore.x * smoothstep(.5, .1, d) * on); }
  else if (kind < 1.5) { float h = length(vP - vec2(0, half_)) / wide, flick = .85 + .15 * sin(uTime * 40. + vMore.y * 50.); glow = pow(max(0., 1. - h), 1.5) * 1.5 * flick + pow(max(0., 1. - d), 2.) * on * on * .6; c = mix(c, vec3(1), vMore.x * smoothstep(.55, .15, h)); }
  else if (kind < 2.5) { float n = noise2(vec2(vP.x / wide * 2.2, (vP.y - uTime * 26.) / wide * .7 + vMore.y * 60.)), w = max(0., 1. - d * (1.35 - on * .5) - (1. - on) * n * .9); glow = w * (.35 + on * 1.3) * (.6 + n * .9); c = mix(c * vec3(1, .55, .4), mix(c, vec3(1), vMore.x), smoothstep(.4, 1.1, glow)); }
  else { float core = smoothstep(.34, .1, d); glow = core * 1.6 + pow(max(0., 1. - d), 2.) * .8; c = mix(c, vec3(1), core * vMore.x); }
  glow *= vMore.w; outColor = vec4(finished(c * glow), min(.85, glow * .4));
}`

// ---- beams, lightning, ropes ------------------------------------------------------------------------------
export const LASER = 0, ARC_ = 1, PRISM = 2, MEND = 3, ROPE = 4, RAIL = 5, SUNBEAM = 6
const BEAM_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out float vLong; out float vNear; flat out vec4 vTone; flat out vec4 vMore; flat out float vAge;
vec3 along(float t) {
  vec3 p = mix(world0.xyz, world1.xyz, t); float kind = world3.x, far = distance(world0.xyz, world1.xyz), arch = sin(t * 3.1416), seed = world3.y;
  if (kind == 1.) { float roll = floor(uTime * 26.) * 3.7 + seed * 91., k = floor(t * 20. + .5) + roll; p += (vec3(hash(k), hash(k + 7.3), hash(k + 3.1)) - .5) * arch * world3.z * min(2.4, far * .22); p.y += arch * far * .05 * world3.z; }
  if (kind == 3.) { p.y += arch * far * .12 + sin(t * 12. - uTime * 9.) * .07; }
  if (kind == 4.) p.y -= arch * far * .05;
  return p;
}
void main() {
  float age = (uTime - world0.w) / world1.w; if (age < 0. || age >= 1.) { gl_Position = GONE; return; }
  float t = position.x, d = .04; vec3 p = along(t), way = normalize(along(min(1., t + d)) - along(max(0., t - d)) + 1e-5), side = normalize(cross(way, uEye - p));
  float kind = world3.x, wide = world2.w * (kind == 6. ? 1. + age * .3 : kind == 5. ? 1. + age * 2. : 1. - age * age * .5); vP = vec2(t, position.y); vLong = t * distance(world0.xyz, world1.xyz); vTone = world2; vMore = world3; vAge = age;
  // Right in front of the eye a beam would cover half the picture.
  vNear = smoothstep(5., 17., distance(uEye, p)); gl_Position = viewProjection * vec4(p + side * position.y * wide, 1.);
}`
const BEAM = COMMON + /* glsl */`
in vec2 vP; in float vLong; in float vNear; flat in vec4 vTone; flat in vec4 vMore; flat in float vAge; ${OUT}
void main() {
  float kind = vMore.x, w = abs(vP.y), left = 1. - vAge, glow, cover = 0.; vec3 c = vTone.rgb;
  if (kind < .5) { float run = .75 + .25 * noise2(vec2(vLong * 1.3 - uTime * 40., vMore.y * 9.)); glow = (smoothstep(.36, .08, w) * 1.8 + pow(1. - w, 2.5) * .7) * run * left; c = mix(c, vec3(1), smoothstep(.3, .05, w) * .75); }
  else if (kind < 1.5) { glow = (smoothstep(.22, .03, w) * 2.4 + pow(1. - w, 3.) * .6) * (.4 + .6 * step(.18, hash(floor(uTime * 26.) + vMore.y * 71.))) * (1. - vAge * .55); c = mix(c, vec3(1), smoothstep(.2, .02, w) * .85); }
  else if (kind < 2.5) { float hue = vP.y * .42 + .5 + sin(vLong * .5 - uTime * 9.) * .1; vec3 bow = clamp(abs(fract(hue + vec3(0, .67, .33)) * 6. - 3.) - 1., 0., 1.); glow = (smoothstep(.95, .5, w) * .8 + smoothstep(.25, .0, w) * 1.7) * left; c = mix(mix(bow, c, .3), vec3(1), smoothstep(.3, .0, w) * .8); }
  else if (kind < 3.5) { float dash = smoothstep(.35, 1., sin(vLong * 4.2 - uTime * 16.)); glow = (pow(1. - w, 2.) * .55 + smoothstep(.5, .1, w) * dash * 1.5) * smoothstep(1., .7, vAge) * smoothstep(0., .1, vAge); }
  else if (kind < 4.5) { float link = abs(fract(vLong * 2.4) - .5) * 2., body = smoothstep(.8, .55, w) * max(smoothstep(.35, .6, link), smoothstep(.3, .1, w)); cover = body; c = mix(vec3(.16, .15, .17), vec3(.55), smoothstep(.5, .0, w)); outColor = vec4(finished(c * (uSkyColor + uSunColor * .5) + vTone.rgb * .25 * body) * cover, cover); return; }
  else if (kind < 5.5) { float coil = smoothstep(.2, .0, abs(vP.y * .8 - sin(vLong * 5. - vAge * 9.) * .7)); glow = (smoothstep(.3, .05, w) * 2.2 * pow(left, 3.) + coil * .9 * left + pow(1. - w, 2.) * .4 * left); c = mix(c, vec3(1), smoothstep(.2, .0, w) * left * .7); }
  else { float run = noise2(vec2(vP.y * 3. + vMore.y * 9., vLong * .5 - uTime * 12.)); glow = (pow(1. - w * w, 2.) * (.7 + run * .8) + smoothstep(.4, .0, w) * 1.4) * smoothstep(1., .55, vAge) * smoothstep(0., .08, vAge); c = mix(c, vec3(1), smoothstep(.5, .0, w) * .6); }
  glow *= vMore.w * vNear * smoothstep(0., .02, vP.x) * smoothstep(1., .985, vP.x); if (kind > 5.5) glow *= smoothstep(0., .4, vP.x); outColor = vec4(finished(c * glow), min(.85, glow * .4));
}`

// ---- the sweep of a blade ---------------------------------------------------------------------------------
const SLASH_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec2 vAge;
void main() {
  float age = (uTime - world0.w) / world1.w; if (age < 0. || age >= 1.) { gl_Position = GONE; return; }
  float a = world1.x, tilt = world3.x; vec3 f = vec3(cos(a), 0, sin(a)), r = vec3(-sin(a), 0, cos(a)) * cos(tilt) + vec3(0, 1, 0) * sin(tilt); vP = position.xy * 1.08; vTone = world2; vMore = world3; vAge = vec2(age, world1.z);
  gl_Position = viewProjection * vec4(world0.xyz + (f * vP.x + r * vP.y) * world1.y, 1.);
}`
const SLASH = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec2 vAge; ${OUT}
void main() {
  float r = length(vP), a = atan(vP.y, vP.x) * vMore.y, arc = vAge.y, k = vAge.x, run = 1. - pow(1. - min(1., k * 1.7), 2.5), head = mix(-arc, arc, run), behind = (head - a) / (arc * 2.); if (r > 1.04 || behind < 0. || a < -arc) discard;
  float thin = mix(.5, .84, smoothstep(0., .8, behind) + k * .3), edge = smoothstep(thin, .97, r) * smoothstep(1.03, .97, r), tail = pow(max(0., 1. - behind * 1.15), 1.4), streak = .65 + .35 * noise2(vec2(r * 26., vMore.z * 40.));
  float glow = edge * tail * streak * (1. - k * k) * 1.8 + smoothstep(.05, 0., abs(r - .97)) * tail * (1. - k) * 1.5; vec3 c = mix(vTone.rgb, vec3(1), smoothstep(.93, 1., r) * tail * .7); glow *= vMore.w; outColor = vec4(finished(c * glow), min(.8, glow * .4));
}`

// ---- on the ground ----------------------------------------------------------------------------------------
export const SHOCK = 0, CRACKS = 1, RUNE = 2, WARN = 3, AURA = 4, SITE = 5, CHOSEN = 6, REACH = 7, AIM = 8, ZONE = 9, FOOT = 10, HOME = 11, SWEEP = 12, VORTEX = 13, ACID = 14, BLAZE = 15, CLOUD = 16, STASIS = 17, DUTY = 18, FURROW = 19, FAN = 20, PATH = 21, GATE = 22
const MARK_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vMore; flat out vec4 vAge;
void main() {
  // The last number of the first four tells when it began; below zero it is there as long as somebody asks for it.
  float age = world0.w < 0. ? 0. : (uTime - world0.w) / world2.x; if (age < 0. || age >= 1.) { gl_Position = GONE; return; }
  vP = position.xy; vec2 q = position.xy * world0.z, way = world2.zw; if (abs(way.x) + abs(way.y) > .01) q = vec2(way.x * q.x - way.y * q.y, way.y * q.x + way.x * q.y);
  vWorld = vec3(world0.x + q.x, .05 + world1.w * .0025, world0.y + q.y); vTone = world1; vMore = world3; vAge = vec4(age, world2.y, world2.x, world0.z); gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const MARK = COMMON + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vAge; ${OUT}
float line(float d, float w) { return smoothstep(w, 0., abs(d)); }
void main() {
  float kind = vTone.w, k = vAge.x, seed = vAge.y, size = vAge.w, r = length(vP), a = atan(vP.y, vP.x), glow = 0., cover = 0., power = vMore.x, m = 1. / size; vec3 c = vTone.rgb, dark = vec3(0); if (r > 1. && kind != 21.) discard;
  if (kind < .5) { float n = noise2(vP * 5. + seed * 40.), R = 1. - pow(1. - k, 3.); glow = (smoothstep(.05 * (1. - k) + .012, 0., abs(r - R * .95 + (n - .5) * .04)) * .9 + smoothstep(R * .55, R * .95, r) * step(r, R * .95) * (.12 + .16 * n)) * pow(1. - k, 2.2); c = mix(c, vec3(1), (1. - k) * .25); cover = glow * .4; }
  else if (kind < 1.5) {
    // The ground bursts: a few jagged lines that branch out, hot at first.
    float R = min(1., k * 8.), many = 5. + floor(seed * 3.), turn = (a / 6.2832 + seed) * many + (noise2(vec2(r * 6., seed * 30.)) - .5) * .85 + (noise2(vec2(r * 17., seed * 50.)) - .5) * .4, id = floor(turn), far = .55 + .45 * hash(id + seed * 9.);
    float w = smoothstep(.03 * (1. - r / far) + .006, .0, abs(fract(turn) - .5) / many * 6.2832 * r) * step(r, far), side = turn * 2. + (noise2(vec2(r * 9., seed * 70. + id)) - .5) * 1.1, len = .6 + .4 * hash(floor(side) + seed * 5.);
    w = max(w, smoothstep(.016 * (1. - r / len) + .004, .0, abs(fract(side) - .5) / many * 3.1416 * r) * step(.24, r) * step(r, len) * .8) * smoothstep(R, R - .1, r); float heat = pow(1. - k, 3.);
    cover = w * .85 * smoothstep(1., .6, k); glow = w * heat * 1.5 + smoothstep(.8, 0., r) * heat * .07; dark = vec3(.015);
  }
  else if (kind < 2.5) { float t = a / 6.2832, s = uTime * .5; glow = line(r - .95, .018) + line(r - .78, .01) + line(r - .86, .045) * step(.45, fract(t * 24. + s)) * .9 + line(r - .55, .012) * step(.3, fract(t * 6. - s * 2.)) + smoothstep(1., .2, r) * .1; for (float i = 0.; i < 3.; i++) { float b = a + i * 2.0944 + s; vec2 q = vec2(cos(b), sin(b)) * r; glow += line(q.x - .39, .012) * step(abs(q.y), .675) * .8; } glow *= smoothstep(0., .12, k) * smoothstep(1., .65, k) * (1. + .3 * sin(uTime * 14.)); }
  else if (kind < 3.5) { float in_ = 1. - k; glow = line(r - .97, .025) * 1.3 + step(r, 1. - in_) * .22 * (.6 + .4 * sin(uTime * 22.)) + line(r - in_, .03) * 1.4 + (line(vP.x, .012) + line(vP.y, .012)) * step(.62, r) * 1.2 + line(r - .5, .008) * step(.5, fract(a * 5.1 + uTime)) * .7; }
  else if (kind < 4.5) { float R = fract(k * vMore.y); glow = (smoothstep(.3, 0., abs(r - R)) * step(r, R + .02) * (1. - R) * 1.5 + smoothstep(1., .0, r) * .16) * smoothstep(1., .7, k); }
  else if (kind < 5.5) {
    // A place: whose it is, and who is about to take it.
    float t = fract(a / 6.2832 + .25), edge = line(r - .955, .016), dash = step(.5, fract(a * 6.3662 + uTime * .12)); glow = edge * (.5 + .4 * dash) * power + smoothstep(.72, .97, r) * step(r, .955) * .16 * power; float done = vMore.y; if (done > 0.) { float arc = step(t, done) * smoothstep(.045, .03, abs(r - .885)); glow += arc * 1.5; c = mix(c, vMore.y > 0. ? real(vec3(floor(vMore.z / 65536.), mod(floor(vMore.z / 256.), 256.), mod(vMore.z, 256.)) / 255.) : c, arc); }
  }
  else if (kind < 6.5) { float t = a / 6.2832 * 4. + uTime * .35; glow = line(r - .93, .03) * smoothstep(.62, .7, abs(fract(t) - .5) * 2.) * 1.6 + line(r - .82, .012) * .6; }
  else if (kind < 7.5) { float w = 1.6 * m * .1; glow = line(r - .985, max(.006, w)) * step(.4, fract(a * size * .55 / 6.2832 * 3.)) * 1.1 + smoothstep(.8, 1., r) * .09; }
  else if (kind < 8.5) { glow = line(r - .96, .022) * 1.6 + line(r - .9 + .04 * sin(uTime * 6.), .01) + (line(vP.x, .014) + line(vP.y, .014)) * step(.7, r) + smoothstep(1., .0, r) * .1 + line(r - .06, .03); }
  else if (kind < 9.5) { vec2 g = abs(fract(vWorld.xz * .5) - .5); glow = line(r - .985, .009) * 1.1 + smoothstep(.55, 1., r) * .1 + step(.47, max(g.x, g.y)) * .1 * smoothstep(1., .4, r); }
  else if (kind < 10.5) { glow = line(r - .93, .05) * 1.2 + step(r, .93) * .16 + step(.86, fract((vWorld.x + vWorld.z) * 1.4)) * step(r, .93) * .14; }
  else if (kind < 11.5) {
    // The edge of the shield over a base: cells of light that die down as it gives way.
    float near = (1. - r) * size, w = smoothstep(9., 0., near), scale = 1.1; vec2 p = vWorld.xz * scale, s = vec2(1, 1.732), h1 = mod(p, s) - s * .5, h2 = mod(p - s * .5, s) - s * .5, h = dot(h1, h1) < dot(h2, h2) ? h1 : h2; h = abs(h); float hex = max(dot(h, normalize(s)), h.x); glow = (line(near - .16, .16) * .75 + smoothstep(.45, .5, hex) * w * .2 * (.55 + .45 * sin(uTime * 2. + a * 9.)) + w * .03) * power;
  }
  else if (kind < 12.5) { float R = 1. - pow(1. - min(1., k * 1.5), 2.), t = fract(a / 6.2832 - uTime * .55); glow = (line(r - R, .02) * 1.6 + pow(t, 9.) * step(r, R) * smoothstep(1., .5, r) * .38 + (line(r - .33, .006) + line(r - .66, .006)) * step(r, R) * .7) * smoothstep(1., .6, k); }
  else if (kind < 13.5) { float s = a + 3.4 / (r + .12) * .45 - uTime * 4.2, n = noise2(vec2(cos(s), sin(s)) * 2.2 + r * 5.), arm = smoothstep(.35, .8, n + .18 * sin(s * 2.)); cover = smoothstep(1., .35, r) * .85 * power; float rim = smoothstep(.17, .0, abs(r - .24)); glow = (arm * smoothstep(1., .5, r) * smoothstep(.1, .35, r) * 1.1 + rim * 2.2) * power; dark = vec3(0); }
  else if (kind < 14.5) { float n = noise2(vP * 2.6 + seed * 20.) * .6 + noise2(vP * 6. - seed * 9.) * .4, e = r + (n - .5) * .42; cover = smoothstep(.93, .82, e) * power; vec2 cell = vWorld.xz * 2.2; vec2 id = floor(cell), f = fract(cell) - .5; float ph = fract(uTime * (.4 + hash2(id) * .5) + hash2(id + 7.)), b = length(f - (vec2(hash2(id + 3.), hash2(id + 5.)) - .5) * .5), pop = smoothstep(.06, .0, abs(b - ph * .32)) * (1. - ph); dark = c * .22 * (.7 + n); glow = (smoothstep(.1, .0, abs(e - .86)) * .8 + pop * 1.1 + .12) * cover; }
  else if (kind < 15.5) { float n = noise(vec3(vP * 3.4 + seed * 20., uTime * 1.6)) * .6 + noise(vec3(vP * 8., uTime * 3.)) * .4, e = r + (n - .5) * .7; float f = smoothstep(.92, .3, e); cover = f * .5 * power; dark = vec3(.015, .008, .005); glow = smoothstep(.42, .72, n) * f * 2.2 * power; c = mix(c * vec3(.8, .3, .2), c + .3, smoothstep(.55, .8, n)); }
  else if (kind < 16.5) { float n = fbm2(vP * 2.2 + vec2(uTime * .14, seed * 9.)); cover = smoothstep(1., .3, r + (n - .5) * .8) * .5 * power; dark = c * (.3 + n * .5); }
  else if (kind < 17.5) { vec2 p = vWorld.xz * 1.3; vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(hash2(i + g), hash2(i + g + 31.)); float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } float R = min(1., k * 9.); glow = (smoothstep(.09, .0, d2 - d1) * .9 + .1 + line(r - R * .96, .03) * 1.4) * step(r, R) * smoothstep(1., .85, k); cover = step(r, R) * .3 * smoothstep(1., .85, k); dark = c * .15; }
  else if (kind < 18.5) { float t = a / 6.2832 * 3. - uTime * .2; glow = line(r - .95, .03) * step(.25, fract(t)) * 1.1; }
  else if (kind < 19.5) { float y = abs(vP.y) * (1. / max(.05, vMore.y)), n = noise2(vP * vec2(9., 4.) + seed * 9.); if (y > 1.) discard; cover = smoothstep(1., .5, y + (n - .5) * .7) * smoothstep(1., .85, abs(vP.x)) * smoothstep(1., .5, k) * .8; dark = vec3(.02); glow = smoothstep(.5, .1, y + (n - .5) * .8) * pow(1. - k, 1.6) * 2.4 * smoothstep(1., .85, abs(vP.x)); }
  else if (kind < 20.5) { float half_ = vMore.y, in_ = smoothstep(half_, half_ - .12, abs(a)), R = 1. - pow(1. - k, 2.5); glow = in_ * (smoothstep(.22, .0, abs(r - R)) * step(r, R + .01) * 1.6 + step(r, R) * smoothstep(0., 1., r) * .3 * (.5 + .5 * sin(r * 26. - uTime * 30.))) * (1. - k); }
  else if (kind < 21.5) { float y = abs(vP.y) / max(.02, vMore.y); if (y > 1.) discard; float run = fract(vP.x * size * .32 - uTime * 1.6 + y * .34); glow = smoothstep(.55, .75, run) * smoothstep(1., .85, run) * (1. - y * .4) * smoothstep(1., .8, abs(vP.x)) * 1.1 * power; }
  else {
    // A star gate lies around the core: a track of metal with twelve lamps, which light up one after the other while it charges. The
    // first of them is the one closest to whoever watches from behind the base.
    float done = vMore.y, t = fract(a / 6.2832 + .0417) * 12., id = floor(t), lamp = length(vec2((fract(t) - .5) * .5236 * r, r - .9)) * size, lit = step(id + .999, done * 12.), next = step(id, done * 12.) * (1. - lit);
    cover = smoothstep(.074, .066, abs(r - .9)) * .84; dark = vec3(.035, .042, .066) * (1. + .7 * step(.5, fract(t * 4.)) * step(abs(r - .9), .03));
    glow = (line(r - .832, .008) + line(r - .968, .008)) * (.22 + .95 * step(t, done * 12.)) + smoothstep(.62, .4, lamp) * (.09 + lit * 1.8 + next * (.6 + .5 * sin(uTime * 5.))) + smoothstep(2.4, .5, lamp) * lit * .3;
    // Shortly before it opens the space inside begins to turn.
    float swirl = pow(.5 + .5 * sin(a * 3. + r * 9. - uTime * 2.6 + noise2(vP * 5.) * 4.), 3.); glow += smoothstep(.83, .77, r) * smoothstep(.72, 1., done) * swirl * .55 + smoothstep(.832, .6, r) * smoothstep(.985, 1., done) * .5;
    glow *= power; c = mix(c, vec3(1), smoothstep(.45, .15, lamp) * lit * .6);
  }
  outColor = vec4(finished(c * glow + dark * cover), min(1., max(cover, glow * .4)));
}`

// ---- domes and the skins of light around soldiers ----------------------------------------------------------
const DOME_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec3 vWay; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vHit; flat out vec4 vMore;
void main() { float grow = min(1., world3.x * 2.6), pop = 1. + .1 * sin(min(1., world3.x * 1.6) * 6.283) * (1. - min(1., world3.x * 1.6)); vWay = position; vec3 p = position * world0.w * vec3(1., world3.w, 1.) * grow * pop; vWorld = world0.xyz + p; vTone = world1; vHit = world2; vMore = world3; gl_Position = viewProjection * vec4(vWorld, 1.); }`
const DOME = COMMON + /* glsl */`
in vec3 vWay; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vHit; flat in vec4 vMore; ${OUT}
float cells(vec2 p) { vec2 s = vec2(1, 1.732), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5, h = abs(dot(a, a) < dot(b, b) ? a : b); return max(dot(h, normalize(s)), h.x); }
void main() {
  vec3 n = normalize(vWay), v = normalize(uEye - vWorld); float rim = pow(1. - abs(dot(n, v)), 2.4), small = vMore.y, share = vTone.w, up = asin(clamp(n.y, -1., 1.)), hex = cells(vec2(atan(n.z, n.x) * cos(up) * 5.5 + n.x * .001, up * 5.5) * mix(1., .55, small)), net = smoothstep(.43, .5, hex);
  float far = acos(clamp(dot(n, normalize(vHit.xyz + vec3(0, 1e-4, 0))), -1., 1.)), age = vHit.w, hit = age < 1. ? exp(-age * 5.) * (smoothstep(.55 + small * .5, 0., far) * 1.1 + smoothstep(.16, 0., abs(far - age * 3.4)) * 1.4) : 0.;
  float flick = share < .35 ? .7 + .3 * sin(uTime * 23. + n.x * 5.) : 1., birth = smoothstep(.12, 0., abs(n.y - (1. - vMore.x * 1.4))) * step(vMore.x, .9) * 1.4, base = mix(.16 + .2 * share, .02, small);
  float glow = (rim * mix(.85, .35 + hit * .8, small) + net * (base * .8 + hit * 1.5) + hit * .5 + birth + base * .3 + smoothstep(.1, .0, n.y) * (1. - small) * .8) * flick; vec3 c = mix(vTone.rgb, vec3(1), clamp(hit * .6 + net * .1, 0., .8)); if (share < .35) c = mix(c, vec3(1, .35, .2), (.35 - share) * 1.4);
  outColor = vec4(finished(c * glow * vMore.z), glow * .1);
}`

// ---- fronts that roll over the field -----------------------------------------------------------------------
const FRONT_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out vec3 vWorld; flat out vec4 vTone; flat out vec2 vMore;
void main() { float t = position.x * 2. - 1., high = position.y * .5 + .5; vec2 f = world1.xy, s = vec2(-f.y, f.x); vec2 p = world0.xy + s * t * world1.z - f * (t * t * world1.z * .22 + (1. - high) * -.1 + high * high * world0.w * .35); vP = vec2(t, high); vWorld = vec3(p.x, high * world0.w, p.y); vTone = world2; vMore = vec2(world1.w, world3.x); gl_Position = viewProjection * vec4(vWorld, 1.); }`
const FRONT = COMMON + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec2 vMore; ${OUT}
void main() {
  float kind = vMore.x, side = smoothstep(1., .82, abs(vP.x)), h = vP.y, fade = vTone.w, along = (vWorld.x + vWorld.z) * .8; vec3 c = vTone.rgb;
  if (kind < .5) { float n = noise(vec3(along * 1.6, h * 2.6 - uTime * 2.2, uTime)) * .6 + noise(vec3(along * 4., h * 6. - uTime * 4., 3.)) * .4, a = side * smoothstep(1., .1, h + (n - .5) * .9) * .85 * fade; outColor = vec4(finished(c * (uSkyColor * .6 + uSunColor * .4) * (.55 + n * .7)) * a, a); return; }
  float ray = noise2(vec2(along * 2.4 + uTime * .8, uTime * 1.4)) * .6 + noise2(vec2(along * 7., uTime * 2.)) * .4, glow = side * (pow(1. - h, 2.2) * (.7 + ray * 1.5) + smoothstep(.09, 0., h) * 1.8) * fade; c = mix(c, vec3(1), smoothstep(.2, .0, h) * .6); outColor = vec4(finished(c * glow * (kind > 1.5 ? 1.7 : 1.1)), glow * .1);
}`

// ---- bars and arrows that always face the camera -----------------------------------------------------------
const SIGN_VERTEX = COMMON + INSTANCE + /* glsl */`
uniform vec4 uScreen; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore;
void main() { vec4 p = viewProjection * vec4(world0.xyz, 1.); vP = position.xy; vTone = world1; vMore = world2; p.xy += (position.xy * world2.zw + vec2(0., world0.w)) * uScreen.xy * p.w; p.z -= .0006 * p.w; gl_Position = p; }`
const SIGN = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; ${OUT}
void main() {
  vec3 c = vTone.rgb; vec2 size = vMore.zw, p = vP * size; float share = vTone.w, kind = vMore.x, pips = vMore.y;
  if (kind > .5) { vec2 q = vec2(abs(vP.x), vP.y); float d = max(q.x * .82 - (q.y + .82) * .52, q.y - .52), a = smoothstep(.04, -.02, d); outColor = vec4(mix(vec3(.01, .015, .03), c, smoothstep(-.08, -.16, d)) * a, a); return; }
  float bar = size.y - (pips > 0. ? 5. : 0.), y = p.y - (pips > 0. ? 2.5 : 0.), in_ = step(abs(p.x), size.x - 1.) * step(abs(y), bar - 1.), full = step(vP.x * .5 + .5, share), a = 0.; vec3 o = vec3(0);
  if (share >= 0.) { a = step(abs(p.x), size.x) * step(abs(y), bar) * .78; o = vec3(.01, .015, .03) * a; if (in_ > .5) { vec3 b = c * (y > 0. ? 1.15 : .8); o = mix(vec3(.05, .06, .09), b, full); a = .92; o *= a; } }
  if (pips > 0.) { float k = floor(p.x / 7. + pips * .5), mid = (k + .5 - pips * .5) * 7., d = max(abs(p.x - mid), abs(p.y + size.y - 3.)); if (k >= 0. && k < pips && d < 2.5) { a = 1.; o = vec3(1, .78, .3); } }
  outColor = vec4(o, a);
}`

export class Traces {
  readonly bolts: Layer; readonly beams: Layer; readonly slashes: Layer; readonly rings: Layer; readonly signs: Layer; readonly plates: Layer; readonly domes: Layer; readonly skins: Layer; readonly fronts: Layer
  now = 0
  constructor(scene: Scene, light: Light) {
    const q = light.quality
    this.plates = new Layer(scene, light, 'marks kept', QUAD, 260, MARK_VERTEX, MARK, { mixed: true, order: 10 })
    this.rings = new Layer(scene, light, 'marks', QUAD, 220, MARK_VERTEX, MARK, { mixed: true, order: 12 })
    this.fronts = new Layer(scene, light, 'fronts', RIBBON, 40, FRONT_VERTEX, FRONT, { mixed: true, order: 44 })
    this.domes = new Layer(scene, light, 'domes', ball(12, 40), 60, DOME_VERTEX, DOME, { mixed: true, order: 52 })
    this.skins = new Layer(scene, light, 'skins', ball(8, 16, -1.2), q > 1 ? 360 : 120, DOME_VERTEX, DOME, { mixed: true, order: 53 })
    this.slashes = new Layer(scene, light, 'slashes', QUAD, 500, SLASH_VERTEX, SLASH, { mixed: true, order: 56 })
    this.beams = new Layer(scene, light, 'beams', RIBBON, 420, BEAM_VERTEX, BEAM, { mixed: true, order: 57 })
    this.bolts = new Layer(scene, light, 'bolts', QUAD, 3000, BOLT_VERTEX, BOLT, { mixed: true, order: 58 })
    this.signs = new Layer(scene, light, 'signs', QUAD, 200, SIGN_VERTEX, SIGN, { mixed: true, order: 80, uniforms: ['uScreen'] })
  }
  // ---- things that end by themselves
  /** From one point to another, `wide` metres to either side. */
  beam(kind: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, [r, g, b]: Rgb, wide: number, seconds: number, power = 1, wild = 1) { this.beams.keep(this.now + seconds, x0, y0, z0, this.now, x1, y1, z1, seconds, r, g, b, wide, kind, Math.random(), wild, power) }
  /** `tilt` 0 sweeps along the ground, a quarter turn comes down from above. */
  slash(x: number, y: number, z: number, heading: number, reach: number, arc: number, [r, g, b]: Rgb, seconds: number, tilt = 0, hand = 1, power = 1) { this.slashes.keep(this.now + seconds, x, y, z, this.now, heading, reach, arc, seconds, r, g, b, 0, tilt, hand, Math.random(), power) }
  mark(kind: number, x: number, z: number, r: number, [cr, cg, cb]: Rgb, seconds: number, power = 1, extra = 1, dx = 0, dz = 0, late = 0) { this.plates.keep(this.now + late + seconds, x, z, r, this.now + late, cr, cg, cb, kind, seconds, Math.random(), dx, dz, power, extra, 0, 0) }
  // ---- things that are there as long as they are shown
  ring(kind: number, x: number, z: number, r: number, [cr, cg, cb]: Rgb, power = 1, extra = 0, tone = 0, seed = .5, dx = 0, dz = 0) { this.rings.push(x, z, r, -1, cr, cg, cb, kind, 1, seed, dx, dz, power, extra, tone, 0) }
  begin() { for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts, this.signs]) layer.begin() }
  end() { for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts, this.signs]) layer.end(); for (const layer of [this.plates, this.slashes, this.beams]) layer.flush(this.now) }
  dispose() { for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts, this.signs, this.plates, this.slashes, this.beams]) layer.dispose() }
}
