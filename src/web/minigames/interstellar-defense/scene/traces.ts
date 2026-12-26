// Everything drawn with light: shots under way, beams, lightning, the sweep of a blade, rings on the ground, domes, fronts that
// roll over the field, and the bars over the buildings.
import type { Scene } from '@babylonjs/core/scene'
import { ball, Layer, QUAD, RIBBON } from './layer'
import { COMMON, type Light } from './shade'
import type { Rgb } from './sparks'

const INSTANCE = 'in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; const vec4 GONE = vec4(0, 0, -2, 1);\n'
const OUT = 'layout(location = 0) out vec4 outColor;\n'
/** What burns hotter gets yellower first and never pink; a line that jumps up and down like lightning, and one that winds like a vein. */
const LINES = 'vec3 hotter(vec3 c) { return c + (max(c.r, max(c.g, c.b)) - c) * vec3(.25, .6, .22); }\nfloat jag(float x) { float i = floor(x); return mix(hash(i), hash(i + 1.), x - i) * 2. - 1.; }\nfloat vein(vec2 p) { return abs(noise2(p) * 2. - 1.); }\n'

// ---- shots under way -------------------------------------------------------------------------------------
/** The last two are a sickle of light and a lump of slime. Flames keep the colour of what burns; whose they are is seen in their tail (the last number but one, a packed colour). */
export const TRACER = 0, ORB = 1, COMET = 2, LANCE = 3, CREST = 4, GLOB = 5
const BOLT_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec2 vSize; flat out vec2 vSun;
void main() {
  // From afar a shot must not get thinner than what the screen can show, and from close by not broader than a finger.
  vec3 way = world1.xyz; float half_ = world0.w * .5; vec3 mid = world0.xyz - way * half_, to = normalize(uEye - mid), side = cross(way, to); float far = distance(uEye, world0.xyz), wide = min(max(world1.w, far * .0011), far * .1), s = length(side); side = s > .03 ? side / s : normalize(cross(vec3(0, 1, 0), to)); vec3 along = mix(cross(to, side), way, smoothstep(.0, .3, s));
  vP = position.xy * vec2(wide, half_ + wide); vec3 at = mid + side * vP.x + along * vP.y; vTone = world2; vMore = world3; vMore.w *= smoothstep(.4, 3., far); vSize = vec2(wide, half_); vSun = vec2(dot(side, uSunWay), dot(along, uSunWay)); gl_Position = viewProjection * vec4(at, 1.);
}`
const BOLT = COMMON + LINES + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec2 vSize; flat in vec2 vSun; ${OUT}
void main() {
  float wide = vSize.x, half_ = vSize.y, kind = vTone.w, seed = vMore.y, y = clamp(vP.y, -half_, half_), d = length(vP - vec2(0, y)) / wide, on = half_ > 0. ? (y + half_) / (half_ * 2.) : 1., u = 1. - on, h = length(vP - vec2(0, half_)) / wide, glow = 0.; vec3 c = vTone.rgb;
  if (kind < .5) { // A tracer bends a little and burns out towards its tail.
    float e = length(vP - vec2((seed - .5) * 2.4 * on * u * wide, y)) / wide * mix(2., 1.2, on); glow = pow(max(0., 1. - e), 1.4) * on * on * 1.3; c = mix(c, vec3(1), vMore.x * smoothstep(.5, .1, e) * on); }
  else if (kind < 1.5) { glow = pow(max(0., 1. - h), 1.8) * 1.3 * (.9 + .1 * sin(uTime * 11. + seed * 50.)) + pow(max(0., 1. - d * (1. + u)), 2.) * on * on * .45; c = mix(c, vec3(1), vMore.x * smoothstep(.45, .1, h)); }
  else if (kind < 2.5) { // Flames that tear off behind whatever comes falling.
    float n = noise2(vec2(vP.x / wide * 1.4 + seed * 30., vP.y / wide * .6 + uTime * 13.)), m = noise2(vec2(vP.x / wide * 3.3 - seed * 20., vP.y / wide * 1.5 + uTime * 21.)), body = smoothstep(1., .25, d / (mix(.78, .2, u) * (.45 + n * 1.1))) * smoothstep(1., .3, u + (m - .5) * .85) * smoothstep(1., .75, d);
    float heat = clamp(body * (1.1 - u * .85) + max(0., 1. - h * 1.7) * .7, 0., 1.4); glow = heat * 1.05; vec3 tail = vMore.z > 1. ? real(vec3(floor(vMore.z / 65536.), mod(floor(vMore.z / 256.), 256.), mod(vMore.z, 256.)) / 255.) * 1.5 : c * vec3(.8, .34, .22);
    c = mix(mix(tail, c, smoothstep(.12, .5, heat)), hotter(c), smoothstep(.75, 1.3, heat) * vMore.x);
  }
  else if (kind < 3.5) { float tip = smoothstep(1., .55, abs(vP.x) / wide / mix(.95, .3, smoothstep(.8, 1., on))), core = smoothstep(.36, .12, d) * smoothstep(0., .25, on); glow = core * 1.35 + pow(max(0., 1. - d), 2.4) * tip * .55 * (.35 + .65 * on); c = mix(c, vec3(1), core * vMore.x * .8); }
  else if (kind < 4.5) { float x = abs(vP.x) / wide, e = length(vP - vec2(0, half_ - wide * .9)) / wide, ahead = smoothstep(half_ - wide * 1.1, half_ - wide * .5, vP.y); glow = (smoothstep(.2 * (1. - x) + .01, 0., abs(e - .86)) * 1.3 + smoothstep(.2, .86, e) * step(e, .86) * .3) * ahead * smoothstep(1., .7, x); c = mix(c, vec3(1), smoothstep(.07, 0., abs(e - .86)) * .5); }
  else {
    // A drop of slime, clear in the middle and dark at its rim, where one looks through more of it. The light gathers on its far side, and one small spot shines.
    // It wobbles, the wind draws it out a little, and thin threads tear off behind it.
    vec2 q = (vP - vec2(0, half_)) / wide / .78; q.y *= .86; q.x /= mix(1., .68, smoothstep(.2, -1., q.y)); float turn = atan(q.x, q.y), beat = uTime * 8. + seed * 40., e = length(q) * (1. + .055 * sin(turn * 2. + beat) + .035 * sin(turn * 3. - beat * 1.3)), rim = smoothstep(.3, 1., e), lump = smoothstep(1., .95, e);
    float s = vP.y / wide, n = noise2(vec2(s * .9 + uTime * 3., seed * 30.)), string = smoothstep(.15, .02, abs(vP.x / wide + (n - .5) * .8 * u)) * smoothstep(.36, .6, noise2(vec2(s * 1.7 + uTime * 5., seed * 70.))) * step(q.y, -.7) * on * .6, a = max(lump * mix(.34, .94, rim), string); if (a < .01) discard;
    // Clear where one looks straight through, a dark hem, the sun gathered in a crescent on the far side, a thin line of light where the edge bends it, and the window it is mirrored in.
    vec2 sun = vSun * .5; float deep = smoothstep(.62, .92, e) * smoothstep(1.02, .93, e), crescent = smoothstep(.34, .0, abs(length(q + sun * .2) - .66)) * smoothstep(.1, .9, dot(normalize(q + 1e-4), -normalize(sun + 1e-4))), hem = smoothstep(.035, 0., abs(e - .955)), spot = smoothstep(.15, .08, length((q - sun * 1.05) * vec2(1., 1.35))) + smoothstep(.07, .03, length(q + sun * 1.25)) * .4;
    vec3 sky = uSkyColor * .5 + uSunColor * .2 + .1, body = c * sky * (.8 - deep * .62 + crescent * 1.5 + hem * .5); outColor = vec4(finished(mix(c * .45, body, lump) + spot * lump * uSunColor * .34) * a, a) * min(1., vMore.w); return;
  }
  glow *= vMore.w; outColor = vec4(finished(c * glow), min(.6, glow * .34));
}`

// ---- beams, lightning, ropes ------------------------------------------------------------------------------
/** The last three are a bridge of light, a stream of molten rock and the pull of something heavy. */
export const LASER = 0, ARC_ = 1, PRISM = 2, MEND = 3, ROPE = 4, RAIL = 5, SUNBEAM = 6, BRIDGE = 7, STREAM = 8, DRAG = 9
const BEAM_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out float vLong; out float vNear; flat out vec4 vTone; flat out vec4 vMore; flat out float vAge;
vec3 along(float t) {
  vec3 p = mix(world0.xyz, world1.xyz, t); float kind = world3.x, far = distance(world0.xyz, world1.xyz), arch = sin(t * 3.1416), seed = world3.y;
  if (kind == 1.) { float a = t * 6., i = floor(a), s = seed * 91.; p += (mix(vec3(hash(i + s), hash(i + s + 7.3), hash(i + s + 3.1)), vec3(hash(i + s + 1.), hash(i + s + 8.3), hash(i + s + 4.1)), a - i) - .5) * arch * world3.z * min(1.7, far * .15); p.y += arch * far * .05 * world3.z; }
  if (kind == 3.) p.y += arch * far * .12 + sin(t * 12. - uTime * 9.) * .07;
  if (kind == 4.) p.y -= arch * far * .05;
  if (kind == 7.) p.y += arch * far * .17;
  return p;
}
void main() {
  float age = (uTime - world0.w) / world1.w; if (age < 0. || age >= 1.) { gl_Position = GONE; return; }
  float t = position.x, d = .04; vec3 p = along(t), way = normalize(along(min(1., t + d)) - along(max(0., t - d)) + 1e-5), side = normalize(cross(way, uEye - p));
  float kind = world3.x, wide = max(world2.w * (kind == 6. ? 1. + age * .3 : kind == 5. ? 1. + age * 2. : kind == 1. || kind > 6.5 ? 1. : 1. - age * age * .5), distance(uEye, p) * .0009); vP = vec2(t, position.y); vLong = t * distance(world0.xyz, world1.xyz); vTone = world2; vMore = world3; vAge = age;
  // A bridge lies flat, everything else faces whoever looks.
  if (kind == 7.) side = normalize(cross(way, vec3(0, 1, 0)));
  // Right in front of the eye a beam would cover half the picture.
  vNear = smoothstep(5., 17., distance(uEye, p)); gl_Position = viewProjection * vec4(p + side * position.y * wide, 1.);
}`
const BEAM = COMMON + LINES + /* glsl */`
in vec2 vP; in float vLong; in float vNear; flat in vec4 vTone; flat in vec4 vMore; flat in float vAge; ${OUT}
void main() {
  float kind = vMore.x, w = abs(vP.y), left = 1. - vAge, glow, cover = 0.; vec3 c = vTone.rgb;
  if (kind < .5) { float run = .8 + .2 * noise2(vec2(vLong * 1.3 - uTime * 18., vMore.y * 9.)); glow = (smoothstep(.3, .06, w) * 1.7 + pow(1. - w, 3.) * .5) * run * left * left; c = mix(c, vec3(1), smoothstep(.24, .04, w) * .7); }
  else if (kind < 1.5) {
    // Lightning: one thin thread, another that leaves it and comes back, and a breath of light around them. It keeps its shape and dies in two beats.
    float s = vMore.y * 90., y = jag(vLong * 1.7 + s) * .4 + jag(vLong * 5.1 + s) * .16, a = abs(vP.y - y), b = abs(vP.y - y - jag(vLong * .8 + s + 40.) * .55 - jag(vLong * 4. + s) * .12), beat = left * (.6 + .4 * cos(vAge * 9.4));
    glow = (smoothstep(.12, .0, a) * 1.9 + smoothstep(.075, 0., b) * .8 + smoothstep(.6, 0., a) * .22) * beat; c = mix(c, vec3(1), smoothstep(.08, .0, a) * .7);
  }
  else if (kind < 2.5) { float hue = vP.y * .42 + .5 + sin(vLong * .5 - uTime * 5.) * .1; vec3 bow = mix(vec3(.72), clamp(abs(fract(hue + vec3(0, .67, .33)) * 6. - 3.) - 1., 0., 1.), .5); glow = (smoothstep(.95, .4, w) * .55 + smoothstep(.22, .0, w) * 1.5) * left; c = mix(mix(bow, c, .35), vec3(1), smoothstep(.26, .0, w) * .75); }
  else if (kind < 3.5) { float dash = smoothstep(.35, 1., sin(vLong * 4.2 - uTime * 14.)); glow = (pow(1. - w, 2.) * .45 + smoothstep(.45, .1, w) * dash * 1.15) * smoothstep(1., .7, vAge) * smoothstep(0., .1, vAge); }
  else if (kind < 4.5) { float link = abs(fract(vLong * 2.4) - .5) * 2., body = smoothstep(.8, .55, w) * max(smoothstep(.35, .6, link), smoothstep(.3, .1, w)); cover = body; c = mix(vec3(.16, .15, .17), vec3(.55), smoothstep(.5, .0, w)); outColor = vec4(finished(c * (uSkyColor + uSunColor * .5) + vTone.rgb * .25 * body) * cover, cover); return; }
  else if (kind < 5.5) { float coil = smoothstep(.2, .0, abs(vP.y * .8 - sin(vLong * 5. - vAge * 9.) * .7)); glow = (smoothstep(.3, .05, w) * 2. * pow(left, 3.) + coil * .7 * left * left + pow(1. - w, 2.) * .3 * left); c = mix(c, vec3(1), smoothstep(.2, .0, w) * left * .7); }
  else if (kind < 6.5) {
    // Sunlight falls in strands: a thin white heart, and around it a veil that lets the battle shine through.
    float seed = vMore.y * 40., run = noise2(vec2(vP.y * 3. + seed, vLong * .5 - uTime * 12.)), strand = noise2(vec2(vP.y * 5.5 + seed, vLong * .07 - uTime * 1.9)), sway = abs(vP.y + (noise2(vec2(vLong * .16 - uTime * 2.6, seed)) - .5) * .22);
    float heart = smoothstep(.2, .015, sway) * (.85 + run * .55), veil = pow(1. - w * w, 2.6) * (.1 + strand * strand * .62 + run * .08); glow = (heart + veil) * smoothstep(1., .5, vAge) * smoothstep(0., .08, vAge); c = mix(mix(c * vec3(1., .82, .62), c, heart), vec3(1), heart * .62);
  }
  else if (kind < 7.5) {
    // Planks of light come one after the other, from where it begins to where it leads.
    float there = smoothstep(0., .06, min(1., vAge * 3.2) * 1.08 - vP.x), plank = smoothstep(.5, .44, abs(fract(vLong * .62) - .5)), veil = .5 + .5 * noise2(vec2(vP.y * 7., vLong * .35 - uTime * 3.)); glow = there * smoothstep(1., .62, vAge + hash(floor(vLong * .62)) * .22) * (smoothstep(.12, 0., abs(w - .9)) * 1.3 + step(w, .9) * plank * veil * .42);
    c = mix(c, vec3(1), smoothstep(.06, 0., abs(w - .9)) * .6);
  }
  else if (kind < 8.5) {
    float n = noise2(vec2(vP.y * 2.2 + vMore.y * 30., vLong * .9 - uTime * 17.)), m = noise2(vec2(vP.y * 5.5, vLong * 2.4 - uTime * 24.)), heat = clamp((1. - w * (1.15 + n * 1.5)) * 1.15 + (m - .5) * .9, 0., 1.4); glow = heat * smoothstep(0., .1, vAge) * smoothstep(1., .45, vAge); c = mix(mix(c * vec3(.8, .3, .18), c, smoothstep(.1, .7, heat)), hotter(c), smoothstep(.75, 1.3, heat));
  }
  else {
    // Something heavy pulls: rings run back to where it comes from, around a dark heart.
    float ring = pow(.5 + .5 * sin(vLong * 3.4 + uTime * 11.), 6.), on = smoothstep(0., .12, vAge) * smoothstep(1., .6, vAge); cover = smoothstep(.42, .16, w) * .8 * on; glow = (smoothstep(.16, 0., abs(w - .42 - ring * .3)) * (.45 + ring * .8) + pow(1. - w, 2.) * .16) * on;
    glow *= vMore.w * vNear; outColor = vec4(finished(c * glow + c * .03 * cover), min(.85, max(cover, glow * .34))); return;
  }
  glow *= vMore.w * vNear * smoothstep(0., .02, vP.x) * smoothstep(1., .985, vP.x); if (kind > 5.5 && kind < 6.5 && vMore.z > .5) glow *= smoothstep(0., .4, vP.x); outColor = vec4(finished(c * glow), min(.65, glow * .32));
}`

// ---- the sweep of a blade ---------------------------------------------------------------------------------
/** What the edge is made of: steel, claws and horns, rock, light, shadow, crystal. */
export const STEELY = 0, CLAWED = 1, ROCKY = 2, SHINY = 3, SHADOWY = 4, GLASSY = 5
const SLASH_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec3 vAge;
void main() {
  float age = (uTime - world0.w) / world1.w; if (age < 0. || age >= 1.) { gl_Position = GONE; return; }
  float a = world1.x, tilt = world3.x; vec3 f = vec3(cos(a), 0, sin(a)), r = vec3(-sin(a), 0, cos(a)) * cos(tilt) + vec3(0, 1, 0) * sin(tilt); vP = position.xy * 1.08; vTone = world2; vMore = world3; vAge = vec3(age, world1.z, world1.y);
  gl_Position = viewProjection * vec4(world0.xyz + (f * vP.x + r * vP.y) * world1.y, 1.);
}`
const SLASH = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec3 vAge; ${OUT}
void main() {
  float r = length(vP), a = atan(vP.y, vP.x) * vMore.y, arc = vAge.y, k = vAge.x, edge = vTone.w, seed = vMore.z, run = 1. - pow(1. - min(1., k * 1.8), 2.5), head = mix(-arc, arc, run), behind = (head - a) / (arc * 2.); if (r > 1.04 || behind < 0. || a < -arc) discard;
  // Thin where it began, wide where the blade is now.
  float tail = pow(max(0., 1. - behind * 1.02), 1.7) * smoothstep(-arc, -arc + .45, a), in_ = mix(.46, .93, smoothstep(0., .85, behind) + k * .2), rim = smoothstep(.03, 0., abs(r - .965)), band = smoothstep(in_, .97, r) * smoothstep(1.02, .95, r), fade = 1. - k * k, glow, cover = 0.; vec3 c = vTone.rgb, dark = vec3(0);
  if (edge < .5) { glow = (band * (.12 + noise2(vec2(r * 34., seed * 40. + a * .7)) * .85) + rim * 1.25) * tail; c = mix(c, vec3(1), rim * tail * .6); }
  else if (edge < 1.5) { float q = (r - .55) * 7.6, id = floor(q); glow = smoothstep(min(.034, .07 / vAge.z) * tail + .002, 0., abs(fract(q) - .5) / 7.6) * step(0., q) * step(q, 3.4) * (.55 + .7 * hash(id + seed * 9.)) * sqrt(tail) * 1.2; }
  else if (edge < 2.5) { float n = noise2(vP * 6. + seed * 20.); glow = band * tail * .22 + rim * tail * .4; cover = smoothstep(in_ - .15, .9, r) * smoothstep(1.03, .9, r) * tail * smoothstep(.3, .7, n) * .5; dark = c * .3; }
  else if (edge < 3.5) { glow = (smoothstep(in_ - .12, 1., r) * smoothstep(1.02, .96, r) * .55 + rim * 1.3 + smoothstep(.82, .95, noise2(vP * 17. + seed * 30.)) * band * 1.1) * tail; c = mix(c, vec3(1), rim * tail * .55); }
  else if (edge < 4.5) { cover = smoothstep(in_ - .16, .85, r) * smoothstep(1.02, .96, r) * tail * .8; dark = c * .04; glow = rim * tail * 1.15; }
  else { float q = (r - .5) * 9.5, id = floor(q), h = hash(id + seed * 9.), s = a * (4. + h * 3.) + h * 9., f = fract(s), on = step(.38, hash(floor(s) + id * 7.3 + seed * 5.)) * step(0., q) * step(q, 4.6), long_ = 4. * f * (1. - f); glow = (smoothstep(.46 * long_, .1 * long_, abs(fract(q) - .5)) * on * (.3 + .8 * hash(floor(s) * 3.1 + id)) + rim * .8) * tail; c = mix(c, vec3(1), rim * tail * .5); }
  glow *= vMore.w * fade; cover *= fade; outColor = vec4(finished(c * glow + dark * cover), min(.85, max(cover, glow * .32)));
}`

// ---- on the ground ----------------------------------------------------------------------------------------
export const SHOCK = 0, CRACKS = 1, RUNE = 2, WARN = 3, AURA = 4, SITE = 5, CHOSEN = 6, REACH = 7, AIM = 8, ZONE = 9, FOOT = 10, HOME = 11, SWEEP = 12, VORTEX = 13, ACID = 14, BLAZE = 15, CLOUD = 16, STASIS = 17, DUTY = 18, FURROW = 19, FAN = 20, PATH = 21, GATE = 22
/** How each people announces what is about to come down: a grid that closes, veins that grow, rock that splits, a rose that opens, blades that shut.
 *  `extra` is the share of its time after which it strikes. */
export const TARGET = 23, VEINS = 24, FISSURE = 25, ROSETTE = 26, IRIS = 27
/** What stays for a while: ground that glows and cools, slime that dries, a shadow that grows (as an announcement does), and rings as on water. */
export const HEAT = 28, PUDDLE = 29, SHADE = 30, RIPPLES = 31
/** An order that runs over the whole field; `extra` is the weave of the people that gives it, as for the domes. */
export const CALL = 32
/** At the feet of whoever fights beside himself, for as long as it lasts; `extra` is the weave of his people. */
export const FEVER = 33
const MARK_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vMore; flat out vec4 vAge;
void main() {
  // The last number of the first four tells when it began; below zero it is there as long as somebody asks for it.
  float age = world0.w < 0. ? 0. : (uTime - world0.w) / world2.x; if (age < 0. || age >= 1.) { gl_Position = GONE; return; }
  vP = position.xy; vec2 q = position.xy * world0.z, way = world2.zw; if (abs(way.x) + abs(way.y) > .01) q = vec2(way.x * q.x - way.y * q.y, way.y * q.x + way.x * q.y);
  vWorld = vec3(world0.x + q.x, .05 + world1.w * .0025, world0.y + q.y); vTone = world1; vMore = world3; vAge = vec4(age, world2.y, world2.x, world0.z); gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const MARK = COMMON + LINES + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vAge; ${OUT}
float line(float d, float w) { return smoothstep(w, 0., abs(d)); }
/** Distance to the wall between two cells of an irregular net. */
float wall(vec2 p) { vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(hash2(i + g), hash2(i + g + 31.)); float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return d2 - d1; }
void main() {
  float kind = vTone.w, k = vAge.x, seed = vAge.y, size = vAge.w, r = length(vP), a = atan(vP.y, vP.x), glow = 0., cover = 0., power = vMore.x, m = 1. / size; vec3 c = vTone.rgb, dark = vec3(0); if (r > 1. && kind != 21.) discard;
  if (kind < .5) {
    // A shock front: dust that is swept up in a thin wall, torn here and there, and thinner the further it gets.
    vec2 way = vP / max(r, .001); float n = noise2(way * 3.1 + seed * 40.) * .6 + noise2(vP * 9. + seed * 20.) * .4, R = 1. - pow(1. - k, 2.6), d = r - R * (.88 + .12 * n), left = pow(1. - k, 1.8), band = smoothstep(.0, -.035, d) * smoothstep(-.12 - .16 * k, -.02, d);
    glow = (band * (.2 + n * .7) + line(d + .018, .016) * .8 * (1. - k)) * left * power; cover = band * n * .4 * left; dark = c * .12; c = mix(c, vec3(1), line(d + .018, .012) * (1. - k) * .3);
  }
  else if (kind < 1.5) {
    // The ground bursts: jagged cracks that run outwards, fork, and are hot at first.
    float many = 6. + floor(seed * 4.), wide = 6.2832 / many, R = min(1., k * 9.), w = 0., fine = max(1., size / 2.2); vec2 pick = vec2(floor(a / wide), 0.);
    for (float i = -1.; i < 2.; i++) {
      float id = mod(pick.x + i + many, many), h = hash(id + seed * 57.), far = .5 + .5 * hash(id * 3.1 + seed * 23.), at = (id + .5 + (h - .5) * .7) * wide, bend = (jag(r * 6.5 + h * 60.) * .3 + jag(r * 9. * fine + h * 80.) * .09) * wide * smoothstep(0., .25, r), off = a - at - bend; off = abs(off - 6.2832 * floor(off / 6.2832 + .5)) * r;
      w = max(w, smoothstep((.02 * (1. - r / far) + .003) * (.5 + .9 * noise2(vec2(r * 11. * fine, h * 40.))) / fine, .0, off) * step(r, far));
      float from = .22 + .3 * h, side = h > .5 ? 1. : -1., fork = a - at - bend - side * (r - from) * (.5 + h) - jag(r * 9. * fine + h * 90.) * .05; fork = abs(fork - 6.2832 * floor(fork / 6.2832 + .5)) * r; w = max(w, smoothstep((.012 * (1. - r / far) + .002) / fine, 0., fork) * step(from, r) * step(r, far * .92));
    }
    w *= smoothstep(R, R - .08, r); float heat = pow(1. - k, 3.); cover = w * .85 * smoothstep(1., .55, k) + smoothstep(.34, 0., r) * .3 * smoothstep(1., .4, k); glow = w * heat * 1.3 * smoothstep(.95, .1, r) + smoothstep(.7, 0., r) * heat * .05; dark = vec3(.014); c = mix(c * (c.r > c.b * 1.5 ? vec3(1., .5, .3) : vec3(.8)), hotter(c), heat * smoothstep(.7, 0., r));
  }
  else if (kind < 2.5) { float t = a / 6.2832, s = uTime * .5; glow = line(r - .95, .014) + line(r - .78, .008) + line(r - .86, .04) * step(.45, fract(t * 24. + s)) * .7 + line(r - .55, .01) * step(.3, fract(t * 6. - s * 2.)) + smoothstep(1., .2, r) * .07; for (float i = 0.; i < 3.; i++) { float b = a + i * 2.0944 + s; vec2 q = vec2(cos(b), sin(b)) * r; glow += line(q.x - .39, .01) * step(abs(q.y), .675) * .6; } glow *= smoothstep(0., .12, k) * smoothstep(1., .65, k) * (1. + .2 * sin(uTime * 8.)); }
  else if (kind < 3.5) { float in_ = 1. - k; glow = line(r - .97, .02) * 1.1 + step(r, 1. - in_) * .14 * (.7 + .3 * sin(uTime * 11.)) + line(r - in_, .025) * 1.2 + (line(vP.x, .01) + line(vP.y, .01)) * step(.66, r) + line(r - .5, .007) * step(.5, fract(a * 5.1 + uTime)) * .6; }
  else if (kind < 4.5) { float R = fract(k * vMore.y); float wide = min(.24, 1.6 * m); glow = (smoothstep(wide, 0., abs(r - R)) * step(r, R + .02) * (1. - R) * 1.1 + smoothstep(1., .0, r) * .08) * smoothstep(1., .7, k); }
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
    float near = (1. - r) * size, w = smoothstep(9., 0., near), scale = 1.1, thin = max(.07, fwidth(near) * 1.1); vec2 p = vWorld.xz * scale, s = vec2(1, 1.732), h1 = mod(p, s) - s * .5, h2 = mod(p - s * .5, s) - s * .5, h = dot(h1, h1) < dot(h2, h2) ? h1 : h2; h = abs(h); float hex = max(dot(h, normalize(s)), h.x); glow = (line(near - thin, thin) * .8 + line(near - .2, .3) * .1 + smoothstep(.45, .5, hex) * w * .2 * (.55 + .45 * sin(uTime * 2. + a * 9.)) + w * .03) * power;
  }
  else if (kind < 12.5) { float R = 1. - pow(1. - min(1., k * 1.5), 2.), t = fract(a / 6.2832 - uTime * .55); float thin = min(.02, .22 * m); glow = (line(r - R, thin) * 1.3 + pow(t, 9.) * step(r, R) * smoothstep(1., .5, r) * .2 + (line(r - .33, thin * .5) + line(r - .66, thin * .5)) * step(r, R) * .5) * smoothstep(1., .6, k); }
  else if (kind < 13.5) {
    // Something bends the ground and drags everything in: arms that wind up towards a black heart, and one thin bright ring around it.
    float s = a + 1.5 / (r + .1) - uTime * 3.4, n = noise2(vec2(cos(s), sin(s)) * 2.1 + r * 4.5), fine = noise2(vec2(cos(s), sin(s)) * 5. + r * 11.), arm = smoothstep(.5, .95, n * .7 + fine * .5); cover = (smoothstep(1., .3, r) * .6 + smoothstep(.36, .2, r) * .36) * power;
    glow = (arm * smoothstep(1., .5, r) * smoothstep(.16, .4, r) * .34 + line(r - .235, .016) * 1.3 + line(r - .27, .06) * .2 + line(r - .955, .01) * .35) * power; dark = c * .012; c = mix(c * mix(vec3(1), vec3(.9, .6, .45), step(c.b, c.r)), mix(c, vec3(1), .5), line(r - .235, .012));
  }
  else if (kind < 14.5) {
    // Slime with a wet shine; bubbles rise in it and burst.
    float n = noise2(vP * 2.6 + seed * 20.) * .6 + noise2(vP * 6. - seed * 9.) * .4, e = r + (n - .5) * .46; cover = smoothstep(.93, .85, e) * .86 * power; vec2 cell = vWorld.xz * 2.1, id = floor(cell), f = fract(cell) - .5; float ph = fract(uTime * (.3 + hash2(id) * .4) + hash2(id + 7.)), b = length(f - (vec2(hash2(id + 3.), hash2(id + 5.)) - .5) * .5) / (.08 + ph * .2), bubble = smoothstep(1., .75, b) * smoothstep(1., .92, ph) * step(.35, hash2(id + 11.));
    float wave = noise2(vWorld.xz * 1.7 + uTime * .35), wet = smoothstep(.62, .8, wave) * smoothstep(.95, .8, wave); dark = c * (.05 + n * .07 + smoothstep(.5, .9, e) * .06) + c * bubble * (.05 + .16 * smoothstep(.5, 1., b)) + (uSkyColor * .3 + uSunColor * .12) * wet * .35; glow = (line(e - .87, .05) * .62 + smoothstep(.6, .87, e) * .09 + smoothstep(.35, .1, length(f - vec2(-.06, .06)) / (.08 + ph * .2)) * bubble * .3) * cover;
  }
  else if (kind < 15.5) {
    // Embers under a crust that opens and closes; the flames above them are specks. In a small fire the crust is finer, or one would see but a single crack of it.
    vec2 p = vWorld.xz; float n = noise2(p * 1.5 + seed * 20. + vec2(0, uTime * .3)), w = wall(p * (size < 1.3 ? 4.2 : 1.5) + n * .5), f = smoothstep(.95, .4, r + (n - .5) * .7), breath = noise2(p * 1.1 - uTime * .45), hot = smoothstep(.2, .0, w) * (.25 + 1.1 * breath) + smoothstep(.55, .9, breath) * .3; cover = f * .62 * power; dark = vec3(.014, .008, .006); glow = hot * f * power; c = mix(c * vec3(.9, .3, .16), hotter(c), smoothstep(.4, 1.1, hot));
  }
  else if (kind < 16.5) { float n = fbm2(vP * 2.2 + vec2(uTime * .14, seed * 9.)); cover = smoothstep(1., .3, r + (n - .5) * .8) * .4 * power; dark = c * (.3 + n * .5); }
  else if (kind < 17.5) { float R = min(1., k * 9.), w = wall(vWorld.xz * 1.3), end = smoothstep(1., .85, k); glow = (smoothstep(.07, .0, w) * .75 + smoothstep(.3, .0, w) * .1 + .05 + line(r - R * .96, .022) * 1.1) * step(r, R) * end; cover = step(r, R) * .34 * end; dark = c * .11; }
  else if (kind < 18.5) { float t = a / 6.2832 * 3. - uTime * .2; glow = line(r - .95, .03) * step(.25, fract(t)) * 1.1; }
  else if (kind < 19.5) {
    // The track of a ray: a dark band that is molten in its cracks while it is fresh. Many of them lie over each other, so each is thin, and the pattern belongs to the ground.
    float y = abs(vP.y) / max(.05, vMore.y); if (y > 1.) discard; float n = noise2(vWorld.xz * 1.7), beside = smoothstep(1., .7, abs(vP.x) + (n - .5) * .35), soft = (1. - y * y) * (1. - y * y) * beside, v = vein(vWorld.xz * 1.25 + n);
    cover = soft * .3 * smoothstep(1., .5, k); dark = vec3(.016); glow = soft * (smoothstep(.3, .03, v) * .75 + smoothstep(.6, 0., abs(vP.x)) * .5 * smoothstep(.12, 0., k)) * pow(1. - k, 2.8) * .6; c = mix(c * vec3(1., .5, .28), c, smoothstep(.4, 0., k));
  }
  else if (kind < 20.5) { float half_ = vMore.y, in_ = smoothstep(half_, half_ - .16, abs(a)), R = 1. - pow(1. - k, 2.5), n = noise2(vP * vec2(5., 13.) + seed * 30.); glow = in_ * (smoothstep(.16, .0, abs(r - R)) * step(r, R + .01) * (.5 + n * .9) + step(r, R) * smoothstep(0., 1., r) * n * .22) * (1. - k) * power; cover = in_ * smoothstep(.2, 0., abs(r - R)) * n * .3 * (1. - k); dark = c * .14; }
  else if (kind < 21.5) { float y = abs(vP.y) / max(.02, vMore.y); if (y > 1.) discard; float run = fract(vP.x * size * .32 - uTime * 1.6 + y * .34); glow = smoothstep(.55, .75, run) * smoothstep(1., .85, run) * (1. - y * .4) * smoothstep(1., .8, abs(vP.x)) * 1.1 * power; }
  else if (kind < 22.5) {
    // A star gate lies around the core: a track of metal with twelve lamps, which light up one after the other while it charges. The
    // first of them is the one closest to whoever watches from behind the base.
    float done = vMore.y, t = fract(a / 6.2832 + .0417) * 12., id = floor(t), lamp = length(vec2((fract(t) - .5) * .5236 * r, r - .9)) * size, lit = step(id + .999, done * 12.), next = step(id, done * 12.) * (1. - lit);
    cover = smoothstep(.074, .066, abs(r - .9)) * .84; dark = vec3(.035, .042, .066) * (1. + .7 * step(.5, fract(t * 4.)) * step(abs(r - .9), .03));
    glow = (line(r - .832, .008) + line(r - .968, .008)) * (.22 + .95 * step(t, done * 12.)) + smoothstep(.62, .4, lamp) * (.09 + lit * 1.8 + next * (.6 + .5 * sin(uTime * 5.))) + smoothstep(2.4, .5, lamp) * lit * .3;
    // Shortly before it opens the space inside begins to turn.
    float swirl = pow(.5 + .5 * sin(a * 3. + r * 9. - uTime * 2.6 + noise2(vP * 5.) * 4.), 3.); glow += smoothstep(.83, .77, r) * smoothstep(.72, 1., done) * swirl * .55 + smoothstep(.832, .6, r) * smoothstep(.985, 1., done) * .5;
    glow *= power; c = mix(c, vec3(1), smoothstep(.45, .15, lamp) * lit * .6);
  }
  else if (kind < 27.5) {
    float at = max(.05, vMore.y), t = min(1., k / at), end = smoothstep(1., at, k) * smoothstep(0., .05, k);
    if (kind < 23.5) {
      float turn = (1. - t) * (1. - t) * 1.1, x = cos(turn), z = sin(turn); vec2 q = vec2(x * vP.x + z * vP.y, x * vP.y - z * vP.x), b = abs(q); float s = max(b.x, b.y);
      glow = line(s - .66, .016) * step(.4, min(b.x, b.y)) * 1.3 + line(r - .965, .011) * (.35 + .65 * step(.4, fract(a * 5.7296))) + line(r - mix(.95, .08, t * t), .018) + (line(q.x, .008) + line(q.y, .008)) * step(.1, r) * step(r, .3) + line(r - .9, .026) * step(.88, fract(a * 11.4592)) * .8 + step(r, .965) * .045;
    }
    else if (kind < 24.5) {
      vec2 q = vP * 3. + seed * 20.; q += (vec2(noise2(q * .9), noise2(q * .9 + 9.)) - .5) * 1.4; float front = t * 1.12 - r + (noise2(q * 1.7) - .5) * .16, v1 = vein(q), v2 = vein(q * 2.3 + 5.), on = smoothstep(0., .2, front) * smoothstep(1., .8, r), w = max(smoothstep(.2, .05, v1), smoothstep(.12, .03, v2) * .7) * on;
      // Dark veins with a thin vein of light in them, which beats as they grow.
      glow = (smoothstep(.055, .008, v1) + smoothstep(.045, .008, v2) * .4) * on * (.55 + .3 * sin(r * 8. - uTime * 6.)) + smoothstep(.03, 0., abs(front - .03)) * .4 + line(r - .965, .011) * .9; cover = w * .72; dark = c * .05;
    }
    else if (kind < 25.5) {
      // Rock never breaks in straight lines of one width.
      vec2 bent = vec2(noise2(vP * 7. + seed * 9.), noise2(vP * 7. + 19.)) - .5; float w = wall(vP * 3.4 + bent * .55 + seed * 20.) / (.45 + 1.1 * noise2(vP * 5. + seed * 30.)), front = smoothstep(0., .22, t * 1.15 - r), hot = .35 + .75 * t; glow = (smoothstep(.07, .0, w) * hot * 1.15 + smoothstep(.3, 0., w) * hot * .16) * front * (1.1 - r * .6) + line(r - .965, .011) * .9; cover = smoothstep(.13, .02, w) * front * .6; dark = vec3(.014); c = mix(c * vec3(.9, .36, .2), c, hot);
    }
    else if (kind < 26.5) {
      float open = t * (2. - t), p1 = .32 + .5 * open * pow(abs(cos(a * 4. + uTime * .16)), .7), p2 = .28 + .64 * open * pow(abs(sin(a * 4. - uTime * .1)), .9); glow = line(r - p1, .013) * 1.1 + line(r - p2, .01) * .8 + line(r - .965 * open, .01) + pow(max(0., cos(a * 16.)), 24.) * smoothstep(.95, .4, r) * smoothstep(.24, .5, r) * .4 * open + line(r - .22, .008) + smoothstep(.3, 0., r) * .14;
    }
    else {
      float R = mix(.93, .16, t * t), b = mod(a + r * 1.5 + uTime * .4, 1.0472), hexa = cos(b - .5236) * r / .92, shut = smoothstep(R - .03, R, hexa); cover = shut * smoothstep(1., .95, r) * .58; dark = c * .035; glow = line(hexa - R, .016) * 1.1 + line(r - .965, .01) * .7 + smoothstep(.016, 0., abs(b - .02) * r) * shut * .5;
    }
    glow *= end * power; cover *= end;
  }
  else if (kind < 28.5) {
    // Ground that has been hit hard glows out of its cracks, and cools from the rim inwards.
    vec2 p = vWorld.xz * 1.5; float n = noise2(p * 1.3 + seed * 20.), e = r + (n - .5) * .6 + k * .5, w = wall(p + n * .4), hot = smoothstep(.95, .2, e) * pow(1. - k, 1.5); cover = smoothstep(1., .35, r + (n - .5) * .5) * .42 * smoothstep(1., .5, k); dark = vec3(.018, .015, .014);
    glow = (smoothstep(.02 + .13 * hot, 0., w) * (.35 + .9 * n) + smoothstep(.4, 0., r) * .22 * hot) * hot * power; c = mix(c * vec3(.95, .34, .2), c, smoothstep(.2, .85, hot));
  }
  else if (kind < 29.5) {
    float n = noise2(vP * 2.4 + seed * 20.), grow = min(1., k * 16. + .3), dry = smoothstep(.45, 1., k), e = r / grow + (n - .5) * .6 + (noise2(vP * 6. - seed * 9.) - .5) * .2 + dry * .55; vec2 g = vP * 5. + seed * 30., id = floor(g), f = fract(g) - .5; float h = hash2(id), blob = smoothstep(.34 * h, .34 * h - .07, length(f - (vec2(hash2(id + 3.), hash2(id + 5.)) - .5) * .35)) * step(.6, h) * smoothstep(1., .86, r) * smoothstep(.5, .75, e);
    // Dark and see-through, thicker at its rim, and wet: the sky lies on it in a few small spots. It must not be taken for a pool that eats whoever stands in it.
    float body = max(smoothstep(.76, .69, e), blob), hem = line(e - .68, .09), wet = smoothstep(.7, .8, noise2(vP * 4.4 + seed * 40.)) * smoothstep(.95, .82, noise2(vP * 4.4 + seed * 40.)); cover = body * (.42 + hem * .34 + n * .16) * (1. - dry * .65) * power; dark = c * (.045 + n * .06 - hem * .02) + (uSkyColor * .16 + uSunColor * .07) * wet * (1. - dry); glow = body * line(e - .7, .03) * .1 * (1. - dry);
  }
  else if (kind < 30.5) { float t = min(1., k / max(.05, vMore.y)), end = smoothstep(1., vMore.y, k); cover = smoothstep(1., .1, r) * (.2 + .5 * t) * end * smoothstep(0., .08, k); dark = c * .012; glow = (line(r - .965, .009) * .8 + line(r - mix(1., .3, t), .012) * .7) * end * power; }
  else if (kind > 32.5) {
    float weave = vMore.y, wide = max(.035, fwidth(r) * .9), t = a / 6.2832; float broken = weave < .5 ? step(.22, fract(t * 4. + uTime * .5)) : weave < 1.5 ? smoothstep(.25, .5, noise2(vec2(cos(a), sin(a)) * 3. + uTime * .6)) : weave < 2.5 ? step(.35, hash(floor(t * 14.) + seed * 9.)) : weave < 3.5 ? .6 + .4 * cos(a * 8.) : step(.4, fract(t * 6. - uTime * .7));
    glow = (line(r - .88, wide) * broken * .95 + smoothstep(.95, .1, r) * .16) * (.72 + .28 * sin(uTime * 6. + seed * 6.2832)) * power;
  }
  else if (kind > 31.5) {
    // A thin front, and behind it, for some metres, what this people writes on the ground: lines of a plan, veins, cracks, rays, broken rings.
    float d = (k - r) * size, weave = vMore.y; if (d < -.4 || d > 7.) discard; float thin = max(.12, fwidth(d) * 1.2), band = smoothstep(7., 0., d) * step(0., d), p; vec2 q = vWorld.xz;
    if (weave < .5) { vec2 g = abs(fract(q * .5) - .5); p = smoothstep(.45, .48, max(g.x, g.y)) * step(.3, hash2(floor(q * .5))); }
    else if (weave < 1.5) p = smoothstep(.1, .015, vein(q * .55));
    else if (weave < 2.5) p = smoothstep(.12, .0, wall(q * .5 + noise2(q * 1.3) * .5) / (.4 + 1.2 * noise2(q * .9)));
    else if (weave < 3.5) p = pow(max(0., cos(a * 90.)), 14.);
    else p = step(.55, fract(d * .9)) * step(.42, hash(floor(a * 70.) + floor(d * .9) * 7.));
    glow = (line(d - thin, thin) * 1.1 + p * band * band * .55) * power * smoothstep(1., .55, k); if (vMore.z > 1. && d < thin * 2.) c = real(vec3(floor(vMore.z / 65536.), mod(floor(vMore.z / 256.), 256.), mod(vMore.z, 256.)) / 255.) * 1.5;
  }
  else { for (float i = 0.; i < 3.; i++) { float R = k * 1.35 - i * .17; glow += line(r - R, min(.02 + .015 * k, .11 * m + .004)) * step(0., R) * pow(max(0., 1. - R), 1.4) * (1. - i * .25); } glow = (glow * 1.2 + smoothstep(.5, 0., r) * pow(1. - k, 3.) * .3) * power; }
  // An announcement keeps the colour of what is coming; its edge tells who sends it.
  if (vMore.z > 1. && (kind > 22.5 && kind < 27.5 && r > .93)) c = real(vec3(floor(vMore.z / 65536.), mod(floor(vMore.z / 256.), 256.), mod(vMore.z, 256.)) / 255.) * 1.5;
  outColor = vec4(finished(c * glow + dark * cover), min(1., max(cover, glow * .34)));
}`

// ---- domes and the skins of light around soldiers ----------------------------------------------------------
/** What a shell is woven of: panes, a membrane with veins, facets of crystal, arches of light, shutters. The number goes into the shader twice over, with 1 added for the small skins. */
export const PANES = 0, MEMBRANE = 1, FACETS = 2, ARCHES = 3, SHUTTERS = 4
const DOME_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec3 vWay; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vHit; flat out vec4 vMore;
void main() {
  // Below zero its strength tells how far it has fallen apart.
  float broken = max(0., -world1.w), wave = mod(floor(world3.y * .5), 8.) == 1. ? sin(position.x * 6. + uTime * 2.1) * sin(position.z * 5. - uTime * 1.7) * .014 : 0.;
  vWay = position; vec3 p = position * world0.w * vec3(1., world3.w, 1.) * (1. + broken * .05 + wave); vWorld = world0.xyz + p; vTone = world1; vHit = world2; vMore = world3; gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const DOME = COMMON + /* glsl */`
in vec3 vWay; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vHit; flat in vec4 vMore; ${OUT}
void main() {
  vec3 n = normalize(vWay), v = normalize(uEye - vWorld); float weave = floor(vMore.y * .5), small = vMore.y - weave * 2., share = max(0., vTone.w), broken = max(0., -vTone.w), facing = abs(dot(n, v)), rim = pow(1. - facing, 4.), up = asin(clamp(n.y, -1., 1.)), a = atan(n.z, n.x), net = 0., veil = 0., id = 0.;
  // The net is laid out flat and wrapped around the ball in a way that keeps every cell in shape; lines are as thin as the screen can show.
  vec2 flat_ = n.xz / (1. + abs(n.y)) * mix(8.4, 5., small);
  if (weave < .5) { // panes with six sides
    vec2 p = flat_, s = vec2(1, 1.732), g = mod(p, s) - s * .5, h = mod(p - s * .5, s) - s * .5, q = dot(g, g) < dot(h, h) ? g : h; id = hash2(floor((p - q) * 3.1 + .5) + 7.); q = abs(q); float d = max(dot(q, normalize(s)), q.x), thin = max(.014, min(.1, fwidth(p.x) + fwidth(p.y)) * .8); net = smoothstep(.5 - thin, .5 - thin * .2, d); veil = smoothstep(.25, .5, d) * .12 + step(.94, id) * .3;
  } else if (weave < 1.5) { // a skin with veins
    vec3 p = n * mix(4., 2.2, small) + vec3(0, uTime * .05, 0); float w = abs(noise(p + noise(p * 1.7) * .9) * 2. - 1.), f = abs(noise(p * 2.6 + 9.) * 2. - 1.); net = smoothstep(.1, .01, w) + smoothstep(.07, .01, f) * .35; veil = .2 + .4 * noise(p * 1.3 - 4.); id = noise(p * 1.9);
  } else if (weave < 2.5) { // facets that catch the light one by one
    vec2 p = flat_ * .8; p = vec2(p.x - p.y * .5774, p.y * 1.1547); vec2 i = floor(p), f = p - i; float half_ = step(1., f.x + f.y), thin = max(.02, min(.1, fwidth(p.x) + fwidth(p.y)) * .7); id = hash2(i + half_ * 17.); vec3 w = half_ > .5 ? vec3(1. - f.x, 1. - f.y, f.x + f.y - 1.) : vec3(f.x, f.y, 1. - f.x - f.y); net = smoothstep(thin, thin * .2, min(w.x, min(w.y, w.z))); veil = pow(id, 3.) * 1.1 * pow(max(0., facing), 2.);
  } else if (weave < 3.5) { // arches that cross each other, and a rose at the top
    float e = 1.5708 - up, w1 = abs(sin(a * 6. + e * 3.4)), w2 = abs(sin(a * 6. - e * 3.4)), t = max(.12, sin(e)); net = smoothstep(.1 / t, 0., w1) * .8 + smoothstep(.1 / t, 0., w2) * .8 + smoothstep(.02, .0, abs(e - .42)) + smoothstep(.016, 0., abs(e - 1.12)) * .7; veil = pow(max(0., 1. - w1 * w2), 6.) * .5; id = hash2(mod(floor(vec2(a * 6. + e * 3.4, a * 6. - e * 3.4) / 3.14159), 12.) + 3.);
  } else { // bands that turn against each other
    float e = up * 5.5, row = floor(e), f = fract(e), b = a * (3. + floor(cos(up) * 4.)) / 1.5708 + (mod(row, 2.) * 2. - 1.) * uTime * .12 + row * 1.7, col = floor(b), g = fract(b); id = hash(row * 13. + mod(col, 40.) * 7.); net = max(smoothstep(.09, .02, min(f, 1. - f)), smoothstep(.05, .01, min(g, 1. - g))) * .8; veil = step(.6, id) * .5;
  }
  float far = acos(clamp(dot(n, normalize(vHit.xyz + vec3(0, 1e-4, 0))), -1., 1.)), age = vHit.w, struck = 0.;
  // A blow lights up what it hits, and a ring runs over the whole of it from there.
  if (age < 1.2) struck = exp(-age * 6.) * smoothstep(.24 + small * .7, 0., far + (id - .5) * .16) + exp(-age * 2.8) * smoothstep(.1, 0., abs(far - age * 2.7)) * .9;
  // It is woven from the ground up, and falls apart from where it was struck last.
  float woven = vMore.x * 1.25 - n.y * .95 - id * .16, birth = small > .5 ? 0. : smoothstep(.16, 0., abs(woven - .05)) * 1.3, on = small > .5 ? 1. : smoothstep(-.02, .06, woven);
  if (broken > 0.) { float gone = broken * 1.5 - far * .2 - id * .55; if (gone > .12) discard; birth = smoothstep(-.16, .12, gone) * 1.8 * (1. - broken); on = 1. - broken * .6; }
  // Whoever is nearly through sees panes that have gone dark.
  float worn = small > .5 ? 1. : 1. - smoothstep(share * 1.25, share * 1.25 + .1, id) * .75;
  // It is glass: one sees its hem and whatever is struck, and hardly anything of the wall one looks through. The far wall is fainter still, and what is close to the eye fades.
  float back = dot(n, v) < 0. ? .45 : 1., edge = smoothstep(.022, .006, n.y) * (1. - small);
  float glow = (rim * mix(.5, .3 + struck * .7, small) + net * (mix(.05 + .06 * share + rim * .4 + smoothstep(.3, 0., n.y) * .1, .05, small) + struck * 1.1) * worn * back + veil * (mix(.03 + rim * .1, .02, small) * worn + struck * .4) * back + struck * .1 + edge * .5) * on + birth * (.09 + net * .8 + rim * .3);
  glow *= mix(smoothstep(1., 9., distance(uEye, vWorld)), 1., small); vec3 c = mix(vTone.rgb, vec3(1), clamp(struck * .45 + birth * .25, 0., .7)); outColor = vec4(finished(c * glow * vMore.z), min(.5, glow * .12));
}`

// ---- fronts that roll over the field -----------------------------------------------------------------------
const FRONT_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out vec3 vWorld; flat out vec4 vTone; flat out vec2 vMore;
void main() { float t = position.x * 2. - 1., high = position.y * .5 + .5; vec2 f = world1.xy, s = vec2(-f.y, f.x); vec2 p = world0.xy + s * t * world1.z - f * (t * t * world1.z * .22 + (1. - high) * -.1 + high * high * world0.w * .35); vP = vec2(t, high); vWorld = vec3(p.x, high * world0.w, p.y); vTone = world2; vMore = vec2(world1.w, world3.x); gl_Position = viewProjection * vec4(vWorld, 1.); }`
const FRONT = COMMON + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec2 vMore; ${OUT}
void main() {
  float kind = vMore.x, side = smoothstep(1., .72, abs(vP.x)), h = vP.y, fade = vTone.w, along = (vWorld.x + vWorld.z) * .8; vec3 c = vTone.rgb;
  if (kind < .5) { float n = noise2(vec2(along * 1.6, h * 2.6 - uTime * 2.2)) * .6 + noise2(vec2(along * 4., h * 6. - uTime * 4.)) * .4, a = side * smoothstep(1., .1, h + (n - .5) * .9) * .7 * fade; outColor = vec4(finished(c * (uSkyColor * .55 + uSunColor * .38) * (.5 + n * .75)) * a, a); return; }
  // A curtain that is thin below and curls over in a bright crest; the sun's own is made of rays.
  if (kind < 1.5) { float n = noise2(vec2(along * 1.4, h * 1.3 - uTime * 1.5)), top = .72 + (n - .5) * .3, crest = smoothstep(.07, 0., abs(h - top)), foot = smoothstep(.1, 0., h), glow = side * (crest * .95 + step(h, top) * (.1 + .4 * pow(noise2(vec2(along * 3.1, h * 2. - uTime * 2.4)), 2.)) * h + foot * .6) * fade; c = mix(c, vec3(1), crest * .4); outColor = vec4(finished(c * glow), glow * .12); return; }
  float ray = noise2(vec2(along * 2.4 + uTime * .8, uTime * 1.4)) * .6 + noise2(vec2(along * 7., uTime * 2.)) * .4, glow = side * (pow(1. - h, 2.2) * (.5 + ray * 1.3) + smoothstep(.09, 0., h) * 1.4) * fade; c = mix(c, vec3(1), smoothstep(.2, .0, h) * .5); outColor = vec4(finished(c * glow * 1.25), glow * .1);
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
    this.rings = new Layer(scene, light, 'marks', QUAD, 700, MARK_VERTEX, MARK, { mixed: true, order: 12 })
    this.fronts = new Layer(scene, light, 'fronts', RIBBON, 40, FRONT_VERTEX, FRONT, { mixed: true, order: 44 })
    this.domes = new Layer(scene, light, 'domes', ball(12, 40), 60, DOME_VERTEX, DOME, { mixed: true, order: 52 })
    this.skins = new Layer(scene, light, 'skins', ball(q > 1 ? 11 : 8, q > 1 ? 24 : 16, -1.2), q > 1 ? 360 : 120, DOME_VERTEX, DOME, { mixed: true, order: 53 })
    this.slashes = new Layer(scene, light, 'slashes', QUAD, 500, SLASH_VERTEX, SLASH, { mixed: true, order: 56 })
    this.beams = new Layer(scene, light, 'beams', RIBBON, 420, BEAM_VERTEX, BEAM, { mixed: true, order: 57 })
    this.bolts = new Layer(scene, light, 'bolts', QUAD, 3000, BOLT_VERTEX, BOLT, { mixed: true, order: 58 })
    this.signs = new Layer(scene, light, 'signs', QUAD, 200, SIGN_VERTEX, SIGN, { mixed: true, order: 80, uniforms: ['uScreen'] })
  }
  // ---- things that end by themselves
  /** From one point to another, `wide` metres to either side. `wild`: how much lightning jumps about; for sunlight, 1 falls out of the sky and 0 leaves a muzzle. */
  beam(kind: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, [r, g, b]: Rgb, wide: number, seconds: number, power = 1, wild = 1) { this.beams.keep(this.now + seconds, x0, y0, z0, this.now, x1, y1, z1, seconds, r, g, b, wide, kind, Math.random(), wild, power) }
  /** `tilt` 0 sweeps along the ground, a quarter turn comes down from above. `edge` is what the blade is made of. */
  slash(x: number, y: number, z: number, heading: number, reach: number, arc: number, [r, g, b]: Rgb, seconds: number, tilt = 0, hand = 1, power = 1, edge = STEELY) { this.slashes.keep(this.now + seconds, x, y, z, this.now, heading, reach, arc, seconds, r, g, b, edge, tilt, hand, Math.random(), power) }
  mark(kind: number, x: number, z: number, r: number, [cr, cg, cb]: Rgb, seconds: number, power = 1, extra = 1, dx = 0, dz = 0, late = 0, tone = 0) { const l = Math.hypot(dx, dz); if (l) { dx /= l; dz /= l } this.plates.keep(this.now + late + seconds, x, z, r, this.now + late, cr, cg, cb, kind, seconds, Math.random(), dx, dz, power, extra, tone, 0) }
  // ---- things that are there as long as they are shown
  ring(kind: number, x: number, z: number, r: number, [cr, cg, cb]: Rgb, power = 1, extra = 0, tone = 0, seed = .5, dx = 0, dz = 0) { this.rings.push(x, z, r, -1, cr, cg, cb, kind, 1, seed, dx, dz, power, extra, tone, 0) }
  begin() { for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts, this.signs]) layer.begin() }
  /** So many pictures long everything is drawn once in no size at all: the shaders are asked for before the first shot, which would come without its light. */
  private early = 40
  end() {
    if (this.early > 0) { for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts]) if (!layer.count) layer.push(0, -9, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); if (this.early-- === 40) for (const layer of [this.plates, this.slashes, this.beams]) layer.keep(this.now + 1, 0, -9, 0, this.now, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0) }
    for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts, this.signs]) layer.end(); for (const layer of [this.plates, this.slashes, this.beams]) layer.flush(this.now)
  }
  dispose() { for (const layer of [this.rings, this.bolts, this.domes, this.skins, this.fronts, this.signs, this.plates, this.slashes, this.beams]) layer.dispose() }
}
