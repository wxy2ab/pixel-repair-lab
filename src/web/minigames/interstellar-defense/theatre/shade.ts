// The light on the stage. It comes closer to people than the light of a battle does: one great light with soft shadows, up to eight
// lamps that flicker, a cool edge from behind, air that melts into the sky, and faces that are drawn onto the heads.
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { CLOTH, EMBER, FLESH, GEM, LAMP, METAL, ROCK, TEAM, TONE, TREAD } from '../art/forge'
import { PROP } from '../art/moves'
import type { Quality } from '../scene/stage'

export const LAMPS = 8
/** Surfaces only the stage knows, on top of those in `art/forge.ts`. Wood says along which way its grain runs: ahead, up, or across. */
export const FACE = 11, EYE = 12, LENS = 13, WOOD = 14, WOOD_UP = 15, WOOD_OVER = 16, WOVEN = 17, WALL = 18, DECK = 19, FLAG = 20, EARTH = 21, LEAF = 22, PAGE = 23, SCREEN = 24, SHEEN = 25, SKIN = 26, RUG = 27, SHELL = 28, BOARDS = 29
/** Bones a figure can have at most: three rows of four numbers each. */
export const BONES = 40

const NOISE = /* glsl */`
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
/** Turned away from everything in a room, or one sees that the spots on a floor stand in rows. */
const mat3 TILT = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
float noise2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise2(p); p = p * 2.03 + 17.3; a *= .5; } return s; }
/** Paint as the light sees it, a little greyer than it was mixed: the curve at the end makes every colour stronger. */
vec3 real(vec3 c) { c = pow(c, vec3(2.2)); return mix(vec3(dot(c, vec3(.3, .6, .1))), c, .86); }
`
/** Eyes, brows and mouth, drawn with a few strokes. `at` is a spot on the head seen from the front: to its right, and up.
 *  uFace: where the eyes are and how large; where they look, how far the upper lid is down and the lower one up; brows (right, left, how worried) and the size of the pupil; the mouth (height, width, smile, open); whether there is a pupil, warm cheeks, own light, and how thick the brows are. */
const FEATURES = /* glsl */`
uniform vec4 uFace[5]; uniform vec3 uInk[4];
float oval(vec2 p, vec2 r) { return (length(p / r) - 1.) * min(r.x, r.y); }
float stroke(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * t) - w; }
/** Colour and cover. What glows by itself comes back in glow. */
vec4 features(vec2 at, float soft, out vec3 glow) {
  glow = vec3(0); vec4 e = uFace[0], g = uFace[1], b = uFace[2], m = uFace[3], s = uFace[4]; vec3 c = vec3(0); float cover = 0.;
  if (s.y > .001) for (int k = 0; k < 2; k++) { float side = k == 0 ? 1. : -1., d = length((at - vec2(side * e.x * 1.55, e.y - e.w * 1.7)) / vec2(e.w * 1.5, e.w * 1.05)), a = s.y * .5 * smoothstep(1., .1, d); c = a > cover ? uInk[3] : c; cover = max(cover, a); }
  for (int k = 0; k < 2; k++) {
    float side = k == 0 ? 1. : -1.; vec2 p = at - vec2(side * e.x, e.y), r = e.zw, q = p / r;
    // Eyeballs and lenses are not drawn but built; only their brows are drawn.
    if (s.x < 1.5) {
    // The upper lid comes down, the lower one bulges up when somebody is glad.
    float bow = 1. - q.x * q.x, high = mix(1.14, -1.1, g.z) - .12 * (1. - bow) - side * q.x * b.z * .28, low = -1.14 + g.w * (1. + .62 * bow);
    float eye = oval(p, r), d = max(eye, max((q.y - high) * r.y, (low - q.y) * r.y)), a = smoothstep(soft, -soft, d);
    if (high - low < .34) { float seam = g.w > g.z ? low * .92 : -.4 + .44 * q.x * q.x, line = max(abs(q.y - seam) * r.y - .003 - r.y * .07, abs(p.x) - r.x * 1.02), l = smoothstep(soft, -soft, line); c = mix(c, uInk[1], l); cover = max(cover, l); glow += uInk[0] * l * s.z; }
    vec2 look = p - g.xy * r * .32; float pupil = s.x > .5 ? smoothstep(soft, -soft, oval(look, r * b.w)) : 1.;
    float light = smoothstep(soft, -soft, oval(look - r * vec2(.27, .36), r * .25)) * .95 + smoothstep(soft, -soft, oval(look + r * vec2(.26, .34), r * .13)) * .45;
    vec3 inside = mix(mix(uInk[0], uInk[1], pupil), vec3(1), min(1., light) * (1. - .5 * min(1., s.z)));
    c = mix(c, inside, a); cover = max(cover, a); glow += uInk[0] * a * s.z * (s.x > .5 ? 1. - .8 * pupil : 1.);
    // The line of the lid, thicker towards the outside.
    if (s.w > 0.) { float edge = min(high, sqrt(max(0., 1. - q.x * q.x))), lash = max(abs(q.y - edge) * r.y - .0016 - r.y * .05 * (1.2 + side * q.x), abs(p.x) - r.x * 1.04), l = smoothstep(soft, -soft, lash) * step(low, high); c = mix(c, uInk[2], l); cover = max(cover, l); }
    }
    if (s.w > 0.) {
      float lift = side > 0. ? b.x : b.y; vec2 inner = vec2(-side * r.x * .9, r.y * (1.7 + lift + b.z * .75)), outer = vec2(side * r.x * 1.35, r.y * (1.62 + lift - b.z * .5)), mid = mix(inner, outer, .55) + vec2(0, r.y * .2);
      float brow = min(stroke(p, inner, mid, s.w), stroke(p, mid, outer, s.w * .8)), w = smoothstep(soft, -soft, brow); c = mix(c, uInk[2], w); cover = max(cover, w); }
  }
  if (m.y > 0.) {
    // One curve for the lips, which talking opens.
    vec2 p = at - vec2(0, m.x); float wide = m.y * (1. - .3 * m.w * (1. - .6 * max(0., m.z))), x = p.x / wide, round_ = sqrt(max(0., 1. - x * x)), arch = m.z * m.y * .6 * (x * x - .45), hole = m.w * m.y * 1.1 * round_;
    float line = .0026 + m.y * .055, d = max(max(p.y - arch - hole * .26, arch - hole * .74 - p.y) - line * (.35 + .65 * round_), abs(p.x) - wide), a = smoothstep(soft, -soft, d);
    vec3 inside = mix(uInk[2], mix(vec3(.05, .016, .016), vec3(.3, .1, .085), smoothstep(-.3, -.75, (p.y - arch) / max(.001, hole))), smoothstep(.14, .34, m.w)); c = mix(c, inside, a); cover = max(cover, a); glow += uInk[0] * a * s.z * mix(.7, .05 + .9 * smoothstep(-line * 2.6, -line * .2, d), smoothstep(.08, .24, m.w));
  }
  return vec4(c, cover);
}
`
const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
#define LAMPS ${LAMPS}
#define BONES ${BONES}
uniform vec3 uEye; uniform float uTime;
/** What is seen through a window has an air of its own: its colour, and how much of it is seen instead of the air of the room. */
uniform vec4 uOwn;
/** The great light: a way, or a spot with a cone. Sky and ground, the haze and the glow at the horizon, the light from behind. */
uniform vec4 uKey, uKeyColor, uCone; uniform vec3 uSky, uGround, uHaze, uGlow, uGlowWay, uRim, uRimWay; uniform vec4 uAir;
/** How bright a halo is, from its middle to its rim. */
float halo(float r) { return (exp(-r * r * 5.) * .8 + .5 * exp(-r * 12.)) * smoothstep(1., .5, r); }
vec3 spin(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
${NOISE}
/** What the air looks like far away in some direction, just above the ground. */
vec3 horizon(vec3 way) { vec2 d = normalize(way.xz + vec2(1e-5)); return mix(uHaze + uGlow * pow(max(0., dot(d, uGlowWay.xz) * .5 + .5), 5.), uOwn.rgb, uOwn.a); }
vec3 curved(vec3 c) {
  c = max(vec3(0), c * uAir.w);
  #ifdef DIRECT
  // The same curve as the pictures with all their finish have, but at once.
  float low = min(c.r, min(c.g, c.b)); c -= low < .08 ? low - 6.25 * low * low : .04; float peak = max(c.r, max(c.g, c.b));
  if (peak > .76) { float next = 1. - .0576 / (peak - .52); c = mix(c * next / peak, vec3(next), 1. - 1. / (.15 * (peak - next) + 1.)); }
  c = clamp(c, 0., 1.);
  #endif
  return c;
}
/** Light that is added to a picture: halos, and what falls from them on a coat. */
vec3 added(vec3 c) {
  c = curved(c);
  #ifdef DIRECT
  c = pow(c, vec3(1. / 1.45)) * .7;
  #endif
  return c;
}
vec3 finished(vec3 c) {
  #ifdef VEILED
  return added(c);
  #else
  c = curved(c);
  #ifdef DIRECT
  c = clamp((pow(c, vec3(1. / 2.2)) - .5) * 1.08 + .49, 0., 1.);
  #endif
  return c;
  #endif
}
`
const LIGHT = COMMON + /* glsl */`
uniform mat4 uShade; uniform vec4 uShadeMap; uniform sampler2DShadow uShadow; uniform vec4 uLamp[LAMPS * 2];
layout(location = 0) out vec4 outColor;
float shaded(vec3 world, vec3 n, vec3 way, float far) {
  #ifdef SHADOWS
  float grow = uKey.w > .5 ? far : 1.; vec4 at = uShade * vec4(world + (n * 1.5 + way * .8) * uShadeMap.z * grow, 1.); at.xyz /= at.w; vec2 uv = at.xy * .5 + .5;
  if (at.w <= 0. || uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. || at.z > 1.) return 1.;
  float z = at.z * .5 + .5 - uShadeMap.w, s = 0., d = uShadeMap.x * uShadeMap.y;
  #ifdef SOFT
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) s += texture(uShadow, vec3(uv + (vec2(i, j) - 1.5) * d, z));
  s /= 16.;
  #else
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) s += texture(uShadow, vec3(uv + (vec2(i, j) - .5) * d * 1.6, z));
  s *= .25;
  #endif
  vec2 rim = smoothstep(vec2(.5), vec2(.45), abs(uv - .5)); return mix(1., s, rim.x * rim.y);
  #else
  return 1.;
  #endif
}
vec3 shine(vec3 l, vec3 n, vec3 v, vec3 f0, float gloss) { float rough = 1. - gloss * .9, a = rough * rough, nh = max(0., dot(n, normalize(l + v))), k = a * a / (3.1416 * pow(nh * nh * (a * a - 1.) + 1., 2.) + 1e-4); return f0 * min(k * .25, 9.); }
/** What is thin lets light through from the other side, as leaves and ears do. */
vec3 lit(vec3 base, vec3 n, vec3 v, vec3 world, float open, float gloss, float metal, float thin) {
  vec3 f0 = mix(vec3(.04), base, metal), body = base * (1. - metal * .62) + .022 * (1. - metal), sum = body * mix(uGround, uSky, n.y * .5 + .5) * open, way = uKey.xyz; float fall = 1., far = 1.;
  if (uKey.w > .5) { vec3 d = uKey.xyz - world; far = length(d); way = d / far; fall = smoothstep(uCone.w, mix(uCone.w, 1., .4), dot(-way, uCone.xyz)) * pow(max(0., 1. - pow(far / uKeyColor.w, 4.)), 2.) * 7. / (3.5 + far * far); }
  if (fall > .002) { float sun = dot(n, way), shade = shaded(world, n, way, far) * mix(1., open, .3); sum += uKeyColor.rgb * fall * shade * (body * (max(0., (sun + .16) / 1.16) + thin * max(0., -sun) * .8) + shine(way, n, v, f0, gloss) * max(0., sun)); }
  float near = mix(1., open, .62);
  for (int k = 0; k < LAMPS; k++) {
    vec4 at = uLamp[k * 2]; if (at.w <= 0.) continue; vec3 d = at.xyz - world; float q = dot(d, d), r = at.w * at.w; if (q > r) continue;
    vec4 hue = uLamp[k * 2 + 1]; vec3 l = d / sqrt(q); float edge = 1. - q / r, soft = edge * edge / (.55 + q) * near, side = dot(n, l);
    if (hue.w > 0.) soft *= mix(.06, 1.2, smoothstep(-.3, .62, dot(-d.xz / (length(d.xz) + .3), vec2(cos(hue.w), sin(hue.w)))));
    sum += hue.rgb * soft * (body * (max(0., (side + .22) / 1.22) + thin * max(0., -side) * .6) + shine(l, n, v, f0, gloss) * max(0., side));
  }
  // What a shiny surface sees around it.
  vec3 back = reflect(-v, n), seen = mix(uGround * 1.2, uSky * 1.5, smoothstep(-.25, .5, back.y)); float fresnel = pow(1. - max(.04, dot(n, v)), 5.);
  return sum + seen * mix(f0, vec3(1), fresnel * (.2 + .8 * gloss)) * (gloss * gloss + .05) * (1. + metal) * open;
}
/** Mist lies low: a valley fills up with it, and the tops of the mountains stand clear above. */
vec3 hazy(vec3 c, vec3 world) { vec3 d = world - uEye; float far = length(d), thick = mix(1.75, .5, smoothstep(-18., 14., world.y)); return mix(c, horizon(d), 1. - exp(-pow(max(0., far - uAir.x) * uAir.y * thick, 1.4))); }
`

const SURFACE = /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vBody; flat in vec4 vLook; flat in float vLive;
/** uMine: a number of its own, how much light from behind it catches, and the middle of the patterns laid into a floor. */
uniform vec3 uTeam, uTone; uniform vec4 uMine; uniform vec3 uHead;
#ifdef LIVING
uniform vec4 uCarried[4];
/** A halo is a flat disc. The coat of whoever carries the lamp stands partly in front of it and would be cut out of the glow with a hard edge: it gets the same glow here, the less the nearer it is to the viewer. A lantern that is a thing of its own keeps its middle clear. */
vec3 aglow(vec3 way) {
  vec3 sum = vec3(0);
  for (int k = 0; k < 4; k += 2) {
    vec4 at = uCarried[k]; if (at.w <= 0.) continue; vec3 to = at.xyz - uEye; float far = length(to), deep; to /= far; far -= .02; deep = dot(way, to);
    float ahead = (far - deep) / at.w, r = length(way / deep - to) * far / at.w, share = clamp(ahead / max(fwidth(ahead), 1e-6) + .5, 0., 1.);
    // Where the coat runs through the disc a pixel belongs to both, in shares that add up to one. Without several samples it belongs to one of them.
    #ifndef SAMPLED
    share = step(0., ahead);
    #endif
    if (r < 1.) sum += uCarried[k + 1].rgb * share * halo(r) * mix(1., smoothstep(.16, .34, r), uCarried[k + 1].w) * (1. - smoothstep(0., .6, ahead));
  }
  return sum;
}
#endif
#ifdef FACED
${FEATURES}
uniform vec4 uEyes[2];
#endif
float ridge(float v, float w) { return smoothstep(w, 0., abs(v)); }
vec3 bumpy(vec3 p) { return vec3(noise(p), noise(p + 5.), noise(p + 9.)) - .5; }
/** Stone: large stains, a grain that goes away before it would flicker, and a crack here and there. */
vec3 stony(vec3 c, vec3 p, inout vec3 n, out float crack) {
  vec3 o = TILT * p, e = TILT * o; float close = smoothstep(.034, .008, fwidth(p.x) + fwidth(p.y) + fwidth(p.z)), s = noise(p * 5.) * .46 + noise(o * 17.) * .3 + mix(.12, noise(e * 49.) * .24, close); crack = ridge(noise(p * 2.1 + 3.) - .5, .02) * smoothstep(.42, .62, noise(p * 1.3 + 8.));
  n = normalize(n + bumpy(o * 13.) * .5 + bumpy(e * 47.) * .55 * close); return c * (.56 + .8 * s) * (1. - .55 * crack);
}
/** Wood whose grain runs along x. */
vec3 grain(vec3 c, vec3 p) { float ring = noise(vec3(p.x * .8, p.yz * 8.)), fine = noise(vec3(p.x * 6., p.yz * 70.)), line = smoothstep(.3, .7, abs(fract(ring * 5.) * 2. - 1.)); return c * (.74 + .3 * ring + .22 * (fine - .5)) * mix(.84, 1.06, line); }
void main() {
  int kind = int(vLook.x + .5); float gloss = vLook.y, open = vColor.a, extra = vLook.z, metal = 0., thin = 0.;
  vec3 base = real(vColor.rgb), n = normalize(vNormal), v = normalize(uEye - vWorld), glow = vec3(0), p = vBody; if (!gl_FrontFacing) n = -n;
  if (kind == ${TEAM}) base *= uTeam;
  else if (kind == ${METAL}) { metal = .85; float s = noise(p * vec3(9., 60., 9.)); base *= .86 + .24 * s; gloss *= .86 + .2 * s; }
  else if (kind == ${CLOTH} || kind == ${WOVEN}) {
    if (kind == ${CLOTH}) base *= mix(vec3(1), uTeam, .82);
    // Long soft folds, and threads for whoever comes close.
    float a = noise(vec3(p.x * 13., p.y * 2.6, p.z * 13.)), b = noise(vec3(p.x * 13. + 7., p.y * 2.6, p.z * 13. + 3.)), near = smoothstep(.0035, .0008, fwidth(p.y) + fwidth(p.z)); vec2 f = p.y * vec2(520.) + (p.x + p.z) * vec2(520., -520.);
    base *= (.8 + .34 * a) * (1. - .16 * near * (.5 + .5 * sin(f.x) * sin(f.y))); n = normalize(n + (vec3(a, .5, b) - .5) * .5); gloss = min(gloss, .22); thin = .06;
  }
  else if (kind == ${LAMP}) { glow = base * 2.7 * vLive; base *= .32; gloss = .8; }
  else if (kind == ${TONE}) { glow = base * uTone * 2.8 * vLive; base *= uTone * .3; }
  else if (kind == ${GEM}) { float edge = pow(1. - max(0., dot(n, v)), 2.); glow = base * (.16 + .5 * edge + .14 * sin(uTime * 1.3 + p.y * 9.)) * vLive; gloss = .94; thin = .6; }
  else if (kind == ${TREAD}) base *= .5 + .5 * step(.5, fract(atan(p.y, p.x) * 3.2));
  else if (kind == ${ROCK}) {
    float crack; vec3 q = p; base = stony(base, p, n, crack); gloss *= .5;
    // In living stone there is an ember at the bottom of the deepest cracks.
    if (extra > .5) { float deep = noise(p * .55 + 2.), vein = ridge(noise(p * .85 + 1.7 + .5 * noise(p * 2.3)) - .5, .017) * smoothstep(.52, .7, deep); base *= 1. - .6 * vein; glow = real(vec3(1., .55, .22)) * vein * (.9 + .35 * sin(uTime * .8 + deep * 9.)) * vLive; }
  }
  else if (kind == ${EMBER}) { float s = noise(p * 5. + vec3(0, -uTime * .35, uMine.x * 9.)); glow = mix(base * .35, base * 2.2 + vec3(.3, .1, 0), smoothstep(.3, .85, s)) * vLive; base *= .15; }
  else if (kind == ${FLESH}) { float edge = pow(1. - max(0., dot(n, v)), 1.6), s = noise(p * 34.); base *= .9 + .2 * s; glow = base * edge * .16; thin = .35; }
  else if (kind == ${WOOD}) base = grain(base, p + extra);
  else if (kind == ${WOOD_UP}) base = grain(base, p.yxz + extra);
  else if (kind == ${WOOD_OVER}) base = grain(base, p.zxy + extra);
  else if (kind == ${BOARDS}) {
    // Planks side by side, each from another tree, worn where people walk.
    vec2 q = vec2(p.x / 2.6, p.z / .19); float row = floor(q.y); q.x += hash(row) * 3.; vec2 id = vec2(floor(q.x), row), f = fract(q) * vec2(2.6, .19), d = min(f, vec2(2.6, .19) - f); float w = max(.0032, fwidth(p.z)), seam = max(smoothstep(w * 2., w * .6, d.y) * min(1., .006 / w), smoothstep(.008, .003, d.x)), nail = smoothstep(.009, .005, length(vec2(d.x - .06, abs(f.y - .095) - .05))), worn = noise(vec3(p.xz * .7, 3.));
    base = grain(base, vec3(p.x + hash2(id) * 30., p.y, p.z + hash(row) * 7.)) * (.74 + .42 * hash2(id + 1.7)) * (.86 + .3 * worn) * (1. - .62 * seam) * (1. - .4 * nail); gloss *= (.55 + .7 * worn) * (1. - seam);
  }
  else if (kind == ${WALL}) { float dirt = noise(p * vec3(1.7, .7, 1.7)) * .6 + noise(p * vec3(9., 3., 9.)) * .4, chip = smoothstep(.74, .8, noise(p * 7. + 3.) * .7 + noise(p * 23.) * .3); base *= .76 + .4 * dirt; base = mix(base, base * .42, chip * .7); gloss *= .7 + .5 * dirt; }
  else if (kind == ${DECK}) {
    // Plates of a hull with seams, bolts at the corners, and the ways that feet have worn bright.
    vec2 q = p.xz / 1.5 + vec2(0, floor(p.x / 1.5) * .5), f = abs(fract(q) - .5), id = floor(q); float seam = smoothstep(.484, .497, max(f.x, f.y)), bolt = smoothstep(.034, .022, length(f - .435)), s = noise(vec3(p.xz * 1.3, 4.)), scratch = noise(vec3(p.x * 3. + p.z * 41., p.z * 2., 1.));
    base *= (.72 + .3 * hash2(id) + .34 * (s - .5)) * (1. - .62 * seam) * (1. - .22 * bolt) * (.9 + .2 * scratch); gloss = clamp(gloss * (.6 + .8 * s) * (1. - seam), 0., .95); metal = min(1., extra * .5); n = normalize(n + vec3(noise(vec3(p.xz * 2.2, 1.)) - .5, 0, noise(vec3(p.xz * 2.2, 7.)) - .5) * .05);
  }
  else if (kind == ${FLAG}) {
    // Slabs in courses, or in rings around the middle of the gate, with a little moss in the joints.
    vec2 off = p.xz - uMine.zw, q = extra > .5 ? vec2(length(off) / .92, atan(off.y, off.x)) : p.xz * vec2(.62, .78); float row = floor(q.x); if (extra > .5) q.y = q.y / 6.2832 * max(6., floor(row * 5.2)) + hash(row); else q.y += hash(row) * .7;
    // From close by one sees that every slab was cut by hand: its edges are worn, and the stone has grain and pits.
    vec2 g = fract(q) - .5, f = abs(g), t = mat2(.8, .6, -.6, .8) * p.xz; float close = smoothstep(.016, .004, fwidth(p.x) + fwidth(p.z)), chip = close > 0. ? (noise(vec3(t * 8., 5.)) - .5) * .022 * close : 0., rim = max(f.x, f.y) + chip, seam = smoothstep(mix(.455, .472, close), .492, rim), id = hash2(floor(q) + 3.1), s = noise(vec3(t * 3.1, id * 7.)) * .6 + noise(vec3(p.xz * 11., 2.)) * .4;
    if (close > 0.) {
      float fine = noise(vec3(t * 41., 3.)), pit = smoothstep(.7, .82, noise(vec3(t * 23., id * 5.))); s += ((fine - .5) * .42 - pit * .3) * close;
      vec2 away = extra > .5 ? normalize(off) : vec2(1, 0), edge = smoothstep(.435, .485, f + chip) * sign(g); n += (vec3(away.x, 0, away.y) * edge.x + vec3(-away.y, 0, away.x) * edge.y) * .55 * (1. - seam) * close + (vec3(noise(vec3(t * 29., 1.)), .5, noise(vec3(t * 29., 7.))) - .5) * .3 * close;
    }
    base *= (.66 + .34 * id + .44 * (s - .5)) * (1. - .6 * seam); base = mix(base, real(vec3(.36, .39, .27)) * (.6 + .5 * s), smoothstep(.62, .82, noise(vec3(p.xz * .8, 9.)) * .6 + seam * .34) * .55 * smoothstep(-.2, .5, n.y)); gloss *= .6 + .7 * s * (1. - seam); n = normalize(n + vec3(noise(vec3(p.xz * 5., 1.)) - .5, 0, noise(vec3(p.xz * 5., 7.)) - .5) * .22);
  }
  else if (kind == ${EARTH}) {
    // Grass where it is level, bare rock where it is steep, and snow on whatever is high up. Nothing finer than what one can see from here.
    float wide = fwidth(p.x) + fwidth(p.y) + fwidth(p.z), close = smoothstep(.3, .05, wide), steep = smoothstep(.62, .9, n.y);
    // Blades stand upright, so the edge of a patch of grass is ragged from wherever one looks at it across the land, and less so right before one's feet.
    vec3 q = p; q.z += (noise(vec3(p.x * 26., p.z * 1.1, 4.)) - .5) * min(.8, .02 + .065 * length(uEye - vWorld)) * steep * smoothstep(.05, .012, fwidth(p.x));
    vec3 o = TILT * q, e = TILT * o; float s = noise(o * .55) * .5 + noise(e * 2.3) * .32 + mix(.09, noise(o * 9.) * .18, close), snow = uMine.w > uMine.z + .5 ? smoothstep(uMine.z, uMine.w, p.y + (noise(p * .21) - .5) * 9.) : 0.;
    o = TILT * p; e = TILT * o; vec3 rock = base * (.5 + .4 * mix(noise(p * .9), noise(e * 6.) * .55 + noise(o * 15.) * .45, close) + .5 * noise(p * vec3(.16, .5, .16)));
    base = mix(rock, uTeam * (.55 + .8 * s), smoothstep(.38, .6, s) * steep * (1. - snow)); // It lies on whatever is not too steep, and in the gullies further down.
    float gully = noise(vec3(p.x * .34, p.y * .05, p.z * .34) + 3.) * .46 + noise(vec3(p.x * .95, p.y * .13, p.z * .95)) * .32 + noise(vec3(p.x * 2.8, p.y * .36, p.z * 2.8)) * .22; base = mix(base, uTone * (.78 + .3 * s), smoothstep(.41, .54, n.y * .8 + snow * .42 - .42 + (gully - .5) * .95) * smoothstep(.04, .4, snow));
    gloss = .08; n = normalize(n + mix(bumpy(p * .8) * .5, bumpy(e * 7.) * .34 + bumpy(o * 19.) * .34, close)); }
  else if (kind == ${LEAF}) { thin = .8; base *= .82 + .36 * noise(p * 2.); }
  else if (kind == ${PAGE}) {
    base *= .92 + .12 * noise(p * 26.); thin = .3;
    // Lines of handwriting across the page, whose last row has been left empty.
    if (extra > .5 && abs(normalize(cross(dFdx(p), dFdy(p))).y) > .7) { float row = p.x * 46., line = floor(row), f = fract(row), z = extra > 2.5 ? p.z + .078 : abs(p.z) - .014, ink = step(.32, f) * step(f, .62) * step(.38, noise2(vec2(line * 7.3 + step(0., p.z) * 40., z * 190.))) * step(0., z) * step(z, .1 + .06 * hash(line + step(0., p.z) * 9.)) * step(abs(p.x), .115); base = mix(base, real(vec3(.2, .23, .32)), ink * .72 * step(extra > 1.5 && p.z > 0. ? -2.5 : -99., line) * smoothstep(.9, .3, fwidth(row))); }
  }
  else if (kind == ${SCREEN}) { float s = .55 + .45 * smoothstep(.2, .5, abs(fract(p.y * 90.) - .5)); vec2 q = vec2((p.x + p.z) * 30., floor(p.y * 30.)); float text = step(.45, noise2(vec2(q.x * 1.6 + hash(q.y) * 40., q.y * 3.1 + floor(uTime * .7)))) * step(.25, fract(p.y * 30.)); glow = base * (.35 + 1.5 * text) * s * vLive; base *= .1; gloss = .9; }
  else if (kind == ${SHEEN}) {
    // Polished stone with veins, and fine lines of gold laid into it around the middle.
    float cloud = noise(p * .9) * .6 + noise(p * 3.1) * .4, vein = ridge(noise(p * 1.7 + cloud * 2.2) - .5, .035); base *= .82 + .26 * cloud; base = mix(base, base * vec3(.7, .68, .74), vein * .5);
    if (extra > .5) { vec2 off = p.xz - uMine.zw; float r = length(off), a = atan(off.y, off.x); vec2 f = abs(fract(p.xz / 2. + .5) - .5); float line = max(max(ridge(r - 3.1, .035), ridge(r - 3.35, .02)), ridge(r - 5.6, .03)), star = ridge(abs(fract(a / 6.2832 * 12.) - .5) * r * .5236 - .5 * max(0., 3.1 - r) * .5236, .02) * step(r, 3.1) * step(.6, r), tile = smoothstep(.487, .497, max(f.x, f.y)) * step(5.7, r), gold = max(line, star); base *= 1. - .3 * tile; base = mix(base, real(vec3(.78, .58, .27)), gold * .85); metal = gold * .8; }
  }
  else if (kind == ${SKIN}) {
    // A living wall: veins under a wet skin, and light that wanders in it.
    float close = smoothstep(.05, .012, fwidth(p.x) + fwidth(p.y) + fwidth(p.z)); vec3 w = p + 1.7 * (vec3(noise(p * .62), noise(p * .62 + 5.), noise(p * .62 + 9.)) - .5), o = TILT * p, e = TILT * o; float s = noise(w * .8) * .5 + noise(TILT * w * 1.9 + 3.) * .3 + noise(e * 4.7) * .2, pore = mix(.5, noise(e * 13.) * .52 + noise(o * 34.) * .48, close), vein = ridge(noise(w * 1.25) - .5, .045) + .6 * ridge(noise(w * 3.1 + 4.) - .5, .045);
    base *= (.6 + .66 * s) * (.76 + .48 * pore); base = mix(base, base * vec3(1.42, .92, .84) + vec3(.008, .003, .002), min(1., vein) * .5); glow = real(vec3(.72, .4, .23)) * extra * smoothstep(.42, .95, s) * (.7 + .3 * sin(uTime * .9 + p.x * 1.3 + p.y)) * .34; gloss = .4 + .4 * s; n = normalize(n + bumpy(o * 4.) * .36 + bumpy(e * 19.) * .4 * close); thin = .15;
  }
  else if (kind == ${SHELL}) {
    // A thin shell with a light behind it, and somebody curled up in there who turns over now and then.
    float inside = pow(max(0., dot(n, v)), 1.7), s = noise(p * 26.) * .6 + noise(p * 70.) * .4, curl = smoothstep(.5, .66, noise(p * 8.5 + vec3(sin(uTime * .31) * .5, uTime * .05, cos(uTime * .23) * .5)));
    glow = base * vec3(1.05, .76, .54) * (.03 + .7 * inside) * mix(1., .26, curl) * (.86 + .28 * s) * vLive; base *= .5 + .3 * s; gloss = .5; thin = .4;
  }
  else if (kind == ${RUG}) { vec2 q = p.xz; float pile = noise(vec3(q * 60., 1.)), stripe = step(.5, fract(q.x * 3.2)), zig = step(.5, fract(q.x * 6.4 + abs(fract(q.y * 2.6) - .5) * 1.6)); base *= .74 + .3 * pile; base = mix(base, base * (stripe > .5 ? vec3(1.5, 1.3, .95) : vec3(.62, .66, .8)), zig * .55 * extra); gloss = .02; }
  #ifdef FACED
  else if (kind == ${FACE}) {
    vec3 at = p - uHead, hot = vec3(0); float soft = max(length(fwidth(at.yz)) * .6, .0004);
    float crack; if (extra > .5) base = stony(base, p, n, crack); else { thin = .3; base *= .96 + .08 * noise(p * 40.); }
    if (at.x > 0.) { vec4 ink = features(vec2(at.z, at.y), soft, hot); base = mix(base, ink.rgb, ink.a); glow += hot; gloss = mix(gloss, .1, ink.a); }
  }
  else if (kind == ${EYE}) {
    // An eyeball: a ring of colour, a pupil that looks somewhere, two lights in it, and lids that close over it.
    vec3 at = p - uHead; float side = at.z > 0. ? 1. : -1.; vec3 d = normalize(at - vec3(uEyes[0].xy, uEyes[0].z * side)), way = normalize(vec3(1., uFace[1].y * .62, uFace[1].x * .62 - side * .16)); float a = acos(clamp(dot(d, way), -1., 1.)), soft = fwidth(a) + .01, black = smoothstep(uEyes[0].w + soft, uEyes[0].w - soft, a);
    vec3 iris = mix(uInk[0] * 1.15, uInk[0] * .45, smoothstep(.2, .95, a)), c = mix(mix(iris, uInk[1], black), uInk[0] * .28, smoothstep(.92, 1.16, a)); glow = iris * uFace[4].z * (1. - black) * (1. - smoothstep(.8, 1.1, a));
    float light = smoothstep(.2, .14, acos(clamp(dot(d, normalize(way + vec3(0, .42, .3))), -1., 1.))) + .5 * smoothstep(.1, .06, acos(clamp(dot(d, normalize(way + vec3(0, -.34, -.3))), -1., 1.)));
    // The upper lid is an arch. The lower one comes up in the middle, as cheeks push it when somebody smiles.
    float out_ = d.z * d.z, shut = smoothstep(.7, 1., uFace[1].z), high = mix(1.05, -.72, uFace[1].z) - side * d.z * uFace[2].z * .5 - .3 * out_ * (1. - shut), low = mix(-1.06 + uFace[1].w * .96 - .62 * out_ * smoothstep(.1, .5, uFace[1].w), -.7, shut), lid = max(smoothstep(high - .03, high, d.y), smoothstep(low + .03, low, d.y)), rim = max(smoothstep(high - .13, high - .05, d.y), smoothstep(low + .1, low + .04, d.y));
    c = mix(c, uInk[1], rim * .7); glow = (glow + vec3(1.1) * light) * (1. - lid); base = mix(c, base * (.9 + .15 * noise(p * 40.)), lid);
    // Shut eyes are a dark line that hangs a little.
    base = mix(base, mix(uInk[1], uInk[2], .4), shut * smoothstep(.09, .05, abs(d.y + .36 - .42 * out_)) * smoothstep(.98, .86, abs(d.z))); gloss = mix(.95, .3, lid); open = max(open, .75);
  }
  else if (kind == ${LENS}) {
    // Glass in rings, and an iris of blades that opens and closes.
    vec3 at = p - uHead - uEyes[0].xyz; vec2 q = vec2(at.z, at.y) / uEyes[0].w - uFace[1].xy * .16; float r = length(q), soft = fwidth(r) + .005, wide = uEyes[1].x, blade = abs(fract((atan(q.y, q.x) + r * 1.3) / 6.2832 * 7.) - .5), ring = ridge(r - .9, .05) + ridge(r - .74, .02), pupil = smoothstep(wide + soft, wide - soft, r), iris = smoothstep(.72, .7, r) * (1. - pupil);
    base = mix(mix(uInk[1], uInk[2], .25 * ring), uInk[1] * (1.2 + 1.6 * blade), iris); glow = uInk[0] * (pupil * (1.5 + .5 * smoothstep(wide, 0., r)) + ridge(r - wide, .045) * 1.4 + iris * .1 * smoothstep(.75, wide, r)) * uFace[4].z + vec3(1.2) * smoothstep(.16, .1, length(q - vec2(.36, .42))) + vec3(.4) * smoothstep(.08, .04, length(q + vec2(.36, .34))); gloss = .96;
  }
  #endif
  vec3 c = lit(base, n, v, vWorld, open, gloss, metal, thin);
  c += uRim * pow(1. - max(0., dot(n, v)), 3.) * smoothstep(-.35, .6, dot(n, uRimWay)) * (.25 + base) * open * uMine.y + glow * mix(1., open, .3);
  #ifdef LIVING
  c = mix(c, c * .5 + vec3(1.5, 1.16, .74) * (.34 + .8 * pow(1. - max(0., dot(n, v)), 2.)), uMine.z);
  #endif
  c = finished(hazy(c, vWorld));
  #ifdef LIVING
  c += added(aglow(vWorld - uEye) * (int(vLook.w + .5) == ${PROP} ? 0. : 1.));
  #endif
  outColor = vec4(c, 1.);
}`

/** Bends a body: every point hangs on one bone, soft ones on two or three. */
const BEND = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec4 bind;
uniform mat4 viewProjection; uniform vec4 uBones[BONES * 3]; uniform vec4 uPlace, uTurn;
void bone(float k, float share, inout vec3 at, inout vec3 way) { int i = int(k + .5) * 3; vec4 q = uBones[i], p = uBones[i + 1]; vec3 s = uBones[i + 2].xyz; at += (spin(q, position * s) + p.xyz) * share; way += spin(q, normal.xyz / max(s, vec3(.02))) * share; }
void bent(out vec3 world, out vec3 n) {
  world = vec3(0); n = vec3(0); float b = bind.y / 255., c = bind.w / 255.; bone(meta.x, 1. - b - c, world, n); if (b > 0.) bone(bind.x, b, world, n); if (c > 0.) bone(bind.z, c, world, n);
  world = uPlace.xyz + spin(uTurn, world * uPlace.w); n = spin(uTurn, n);
}
`
/** Things that stay where they are. Leaves and grass sway by as much as their last number says. */
const STAND = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; uniform mat4 viewProjection;
void bent(out vec3 world, out vec3 n) { world = position; n = normal.xyz; if (int(meta.y + .5) == ${LEAF}) world.xz += (vec2(sin(uTime * 1.1 + position.x * .35 + position.z * .2), sin(uTime * .83 + position.z * .41)) + .5 * vec2(sin(uTime * 2.9 + position.x * 1.7), cos(uTime * 2.3 + position.z * 1.9))) * meta.w / 255. * .16; }
`
const seen = (bend: string) => COMMON + bend + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vBody; flat out vec4 vLook; flat out float vLive;
void main() {
  bent(vWorld, vNormal); gl_Position = viewProjection * vec4(vWorld, 1.); vColor = color; vBody = position; vLook = vec4(meta.y, meta.z / 255., meta.w, meta.x);
  #ifdef LIVING
  vLive = uBones[int(meta.x + .5) * 3 + 1].w;
  #else
  vLive = uAir.z;
  #endif
}`
const depth = (bend: string) => COMMON + bend + 'void main() { vec3 at, n; bent(at, n); gl_Position = viewProjection * vec4(at, 1.); }'
const DEPTH_FRAGMENT = 'precision highp float; layout(location = 0) out vec4 outColor; void main() { outColor = vec4(1); }'

/** The sky all around: from the horizon up to the zenith, with stars, clouds in the last or the first light, and a moon. */
const SKY_VERTEX = COMMON + 'in vec3 position; uniform mat4 viewProjection; out vec3 vWay; void main() { vWay = position; vec4 p = viewProjection * vec4(uEye + position * 50., 1.); gl_Position = p.xyww * vec4(1, 1, .99999, 1); }'
const SKY = COMMON + /* glsl */`
in vec3 vWay; uniform vec3 uZenith, uCloud, uMoonHue; uniform vec4 uHeaven, uMoon; layout(location = 0) out vec4 outColor;
float starry(vec2 p) { vec2 i = floor(p), f = fract(p) - .5; float h = hash2(i + 3.7); return step(.94, h) * smoothstep(.09 + .1 * fract(h * 77.), 0., length(f - (vec2(fract(h * 31.), fract(h * 57.)) - .5) * .7)) * (.4 + .6 * fract(h * 19.)) * (.8 + .2 * sin(uTime * (1. + 3. * fract(h * 91.)) + h * 40.)); }
void main() {
  vec3 d = normalize(vWay); float up = max(0., d.y), low = exp(-up * uHeaven.w); vec3 c = mix(uZenith, horizon(d), low);
  // Veils of dust far behind the stars.
  float bent = noise(d * 2.1 + 4.) * 1.8, veil = smoothstep(.4, .85, noise(d * vec3(2.4, 4.2, 2.4) + bent) * .6 + noise(d * vec3(6.3, 9., 6.3) + bent) * .28 + noise(d * 17. + bent) * .12); c += uCloud * veil * uHeaven.y * (1. - low);
  vec3 a = abs(d); vec2 p = a.x > a.y && a.x > a.z ? d.yz / a.x + 7. * sign(d.x) : a.y > a.z ? d.zx / a.y + 19. * sign(d.y) : d.xy / a.z + 31. * sign(d.z);
  c += vec3(.82, .88, 1.) * (starry(p * 105.) + starry(p * 52. + 9.) * 1.7) * uHeaven.x * (1. - veil * .6) * smoothstep(.02, .3, d.y + .04);
  if (uMoon.w > 0.) {
    float along = dot(d, uMoon.xyz); vec3 off = d / max(along, .01) - uMoon.xyz, east = normalize(cross(vec3(0, 1, 0), uMoon.xyz)); vec2 q = vec2(dot(off, east), dot(off, cross(uMoon.xyz, east))) / uMoon.w; float r = along > 0. ? length(q) : 9.;
    c += uMoonHue * exp(-max(0., r - 1.) * 2.6) * .16 * smoothstep(9., 1., r);
    if (r < 1.) { vec3 n = vec3(q, sqrt(1. - r * r)); float day = smoothstep(-.12, .7, dot(n, normalize(vec3(-.72, .34, .42)))), spots = noise(n * 2.7) * .6 + noise(n * 7.) * .4; c = mix(c, uMoonHue * (.62 + .5 * spots) * (day + .035) + horizon(d) * .25, smoothstep(1., .97, r)); }
  }
  // Clouds in long layers, brighter along their edges.
  if (uHeaven.z > 0. && d.y > -.02) { vec2 q = d.xz / (d.y + .11) * .52 + uTime * vec2(.004, .001); float s = fbm2(q * vec2(.8, 2.2) + fbm2(q * 1.7) * .7), body = smoothstep(.46, .78, s) * smoothstep(0., .1, d.y) * smoothstep(1.1, .12, d.y), edge = smoothstep(.46, .56, s) * (1. - smoothstep(.56, .8, s)); c = mix(c, mix(uCloud, horizon(d) * 1.25 + uGlow * .5, .35 + .65 * edge), body * uHeaven.z); }
  outColor = vec4(finished(c), 1.);
}`

/** Little pictures that always face the viewer: halos and flames, or steam. Each is told by two rows of numbers and a colour. */
export const SPRITES = 28
export const HALO = 0, FLAME = 1, STEAM = 2, BEAM = 3, CONE = 4
const SPRITE_VERTEX = COMMON + /* glsl */`
in vec3 position; uniform mat4 viewProjection; uniform vec4 uSprites[${SPRITES * 2}], uTints[${SPRITES}]; uniform vec3 uRight; out vec2 vAt; flat out vec4 vHow; flat out vec4 vTint;
void main() {
  int k = int(position.z + .5); vec4 a = uSprites[k * 2], b = uSprites[k * 2 + 1]; vAt = position.xy; vHow = b; vTint = uTints[k]; if (a.w <= 0.) { gl_Position = vec4(0, 0, -2, 1); return; }
  vec3 v = normalize(uEye - a.xyz);
  // The light a bowl throws ahead: seen from the side, and hardly at all by whoever looks along it.
  if (b.x > 3.5) { vec3 d = normalize(vec3(cos(b.z), b.w, sin(b.z))), c = cross(d, v); float side = length(c); vTint.a *= smoothstep(.1, .55, side); gl_Position = viewProjection * vec4(a.xyz + d * (position.y * .5 + .5) * b.y + c / max(side, .05) * position.x * a.w, 1.); return; }
  vec3 side = b.x < .5 ? normalize(uRight - v * dot(uRight, v)) : uRight, up = b.x < .5 ? cross(v, side) : vec3(0, 1, 0); gl_Position = viewProjection * vec4(a.xyz + side * position.x * a.w + up * position.y * a.w * b.y + v * b.w, 1.);
}`
const SPRITE = COMMON + /* glsl */`
in vec2 vAt; flat in vec4 vHow; flat in vec4 vTint; layout(location = 0) out vec4 outColor;
void main() {
  float kind = vHow.x, seed = vHow.z, a = 0.; vec3 c = vTint.rgb; vec2 p = vAt;
  if (kind < .5) a = halo(length(p));
  else if (kind < 1.5) {
    // A drop that leans in the draught, hot in the middle.
    float y = p.y * .5 + .5, sway = (noise2(vec2(uTime * 2.3 + seed * 9., y * 1.6)) - .5) * y * .9, wide = .84 * pow(max(0., y + .04), .5) * pow(max(0., 1. - y), .75), d = abs(p.x - sway) / max(.02, wide); a = smoothstep(1., .35, d) * smoothstep(1., .82, y); c = mix(c, vec3(1.7, 1.4, .95) * max(c.r, .4), smoothstep(.62, .1, d) * smoothstep(.75, .15, y));
  }
  else if (kind < 2.5) { float y = p.y * .5 + .5; vec2 q = vec2(p.x * 1.2 + (noise2(vec2(y * 2.2 - uTime * .5, seed * 9.)) - .5) * y * 1.5, y * 1.7 - uTime * .33 + seed * 5.); float s = noise2(q * vec2(2.6, 1.9)) * .6 + noise2(q * vec2(6., 4.4)) * .4; a = smoothstep(.36, .8, s) * smoothstep(0., .16, y) * smoothstep(1., .3, y) * smoothstep(.85, .1, abs(q.x) / (.35 + y * .75)); }
  else if (kind > 3.5) { float y = p.y * .5 + .5, wide = mix(.05, 1., y); a = pow(max(0., 1. - abs(p.x) / wide), 1.5) * smoothstep(0., .025, y) * pow(1. - y, 1.6) * (.78 + .22 * noise2(vec2(p.x * 2.4 + uTime * .05, y * 3. - uTime * .09))); }
  else { float y = .5 - p.y * .5, wide = mix(.16, 1., y); a = smoothstep(1., .1, abs(p.x) / wide) * smoothstep(1., .25, y) * smoothstep(0., .04, y) * .6 * (.75 + .25 * noise2(vec2(p.x * 3. + uTime * .05, p.y * 2. - uTime * .06))); }
  #ifdef VEILS
  outColor = vec4(finished(c), a * vTint.a);
  #else
  outColor = vec4(finished(c * a * vTint.a), 1.);
  #endif
}`
/** Specks in the air. Everybody finds his own way through a box that repeats itself. */
const MOTE_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 seed; uniform mat4 viewProjection; uniform vec4 uBox, uDrift; uniform vec3 uFrom, uRight; out vec2 vAt; out float vBright;
void main() {
  vec3 span = uBox.xyz, at = seed.xyz * span + uDrift.xyz * uTime * (.6 + .8 * seed.w) + vec3(sin(uTime * (.3 + seed.w * .5) + seed.x * 40.), sin(uTime * .4 + seed.y * 40.) * .6, cos(uTime * (.26 + seed.w * .4) + seed.z * 40.)) * uDrift.w; at = uFrom + mod(at, span) - vec3(span.x * .5, 0, span.z * .5);
  vec3 to = uEye - at; float far = length(to), edge = clamp(min(at.y - uFrom.y, uFrom.y + span.y - at.y) * 2., 0., 1.); vAt = position.xy; vBright = edge * smoothstep(.7, 2., far) * (.55 + .45 * sin(uTime * (1. + 2. * seed.w) + seed.x * 60.)); gl_Position = viewProjection * vec4(at + (uRight * position.x + cross(to / far, uRight) * position.y) * uBox.w * (.5 + seed.w), 1.);
}`
const MOTE = COMMON + 'in vec2 vAt; in float vBright; uniform vec3 uHue; layout(location = 0) out vec4 outColor; void main() { float r = length(vAt); outColor = vec4(finished(uHue * exp(-r * r * 4.) * step(r, 1.) * vBright), 1.); }'
/** The dark where something touches the ground: a spot, and in one number its radius (in 64ths of a metre) and how dark it is. */
export const BLOTS = 48
const BLOT_VERTEX = COMMON + `in vec3 position; uniform mat4 viewProjection; uniform vec4 uBlots[${BLOTS}]; uniform float uDark; out vec2 vAt; flat out float vDark; void main() { vec4 b = uBlots[int(position.z + .5)]; float r = floor(b.w) / 64.; vAt = position.xy; vDark = uDark * fract(b.w); gl_Position = r > 0. ? viewProjection * vec4(b.xyz + vec3(position.x * r, 0, position.y * r), 1.) : vec4(0, 0, -2, 1); }`
const BLOT = COMMON + 'in vec2 vAt; flat in float vDark; layout(location = 0) out vec4 outColor; void main() { float r = length(vAt); outColor = vec4(vec3(0), vDark * smoothstep(1., .1, r) * smoothstep(1., .5, r)); }'
/** Glass in a window: next to nothing, except where the light slides over it. */
const PANE_VERTEX = COMMON + 'in vec3 position; in vec3 normal; uniform mat4 viewProjection; out vec3 vWorld; out vec3 vNormal; void main() { vWorld = position; vNormal = normal; gl_Position = viewProjection * vec4(position, 1.); }'
const PANE = COMMON + 'in vec3 vWorld; in vec3 vNormal; layout(location = 0) out vec4 outColor; void main() { vec3 n = normalize(vNormal), v = normalize(uEye - vWorld); float edge = pow(1. - abs(dot(n, v)), 3.), t = fract((vWorld.x + vWorld.z + vWorld.y * .8) * .21), s = smoothstep(.55, .62, t) * smoothstep(.98, .8, t); outColor = vec4(finished((uSky + uKeyColor.rgb * .04) * (.05 + .5 * edge + .16 * s)), 1.); }'

export type Rgb = readonly [number, number, number]
/** A colour of the screen as the light sees it. */
export const rgb = (c: number, by = 1): Rgb => [((c >> 16 & 255) / 255) ** 2.2 * by, ((c >> 8 & 255) / 255) ** 2.2 * by, ((c & 255) / 255) ** 2.2 * by]
/** A lamp. `way` is where a bowl throws its light, as an angle from x to z above 0; without it the light goes to all sides. */
export interface Burning { x: number; y: number; z: number; reach: number; color: Rgb; power: number; way?: number }
interface Needs { attributes?: string[]; uniforms?: string[]; defines?: string[]; blend?: 'add' | 'mix'; both?: boolean; lit?: boolean }

/** What all materials on the stage know. The vectors stay the same objects, so changing one of them reaches everybody. */
export class Lights {
  readonly eye = new Vector3(); readonly right = new Vector3(1, 0, 0)
  readonly key = new Vector4(.4, .8, .3, 0); readonly keyColor = new Vector4(1, 1, 1, 12); readonly cone = new Vector4(0, -1, 0, .2)
  readonly sky = new Vector3(); readonly ground = new Vector3(); readonly haze = new Vector3(); readonly glow = new Vector3(); readonly glowWay = new Vector3(1, 0, 0); readonly rim = new Vector3(); readonly rimWay = new Vector3(0, .5, -1)
  /** Where the haze begins and how thick it is; how far down everything that glows in the place itself is turned; how bright the whole picture is. */
  readonly air = new Vector4(20, .02, 1, 1)
  readonly shade = Matrix.Identity(); readonly shadeMap = new Vector4(1 / 2048, 1.5, .01, .001)
  readonly lamps: number[] = Array(LAMPS * 8).fill(0)
  /** The halos of up to two lamps that somebody carries: where, how wide, how bright, and whether the lamp is a thing of its own. */
  readonly carried: number[] = Array(16).fill(0)
  time = 0; shadow: RenderTargetTexture | null = null
  private readonly all = new Set<ShaderMaterial>()
  constructor(readonly quality: Quality) {}
  tick(now: number) { this.time = now; for (const material of this.all) material.setFloat('uTime', now) }
  /** Hangs up the lamps that count most, the strongest first. */
  hang(lamps: readonly Burning[]) {
    const a = this.lamps
    for (let k = 0; k < LAMPS; k++) {
      const q = k * 8, lamp = lamps[k]
      if (!lamp || lamp.power < .002) { a[q + 3] = 0; continue }
      const { x, y, z, reach, color, power, way = 0 } = lamp
      a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = reach; a[q + 4] = color[0] * power; a[q + 5] = color[1] * power; a[q + 6] = color[2] * power; a[q + 7] = way
    }
  }
  private material(scene: Scene, name: string, vertexSource: string, fragmentSource: string, { attributes = [], uniforms = [], defines = [], blend, both, lit = true }: Needs = {}) {
    const { quality } = this, shadows = lit && quality > 0, material = new ShaderMaterial(name, scene, { vertexSource: '#version 300 es\n' + vertexSource, fragmentSource: '#version 300 es\n' + fragmentSource }, {
      attributes: ['position', ...attributes], needAlphaBlending: !!blend, samplers: shadows ? ['uShadow'] : [],
      uniforms: ['viewProjection', 'uEye', 'uTime', 'uOwn', 'uKey', 'uKeyColor', 'uCone', 'uSky', 'uGround', 'uHaze', 'uGlow', 'uGlowWay', 'uRim', 'uRimWay', 'uAir', ...lit ? ['uShade', 'uShadeMap', 'uLamp'] : [], ...uniforms],
      defines: [...defines.map(d => '#define ' + d), ...shadows ? ['#define SHADOWS'] : [], ...quality > 1 ? ['#define SOFT'] : [], ...quality > 2 ? ['#define SAMPLED'] : [], ...quality < 1 ? ['#define DIRECT', ...blend ? ['#define VEILED'] : []] : []] })
    material.setVector3('uEye', this.eye).setFloat('uTime', this.time).setVector4('uKey', this.key).setVector4('uKeyColor', this.keyColor).setVector4('uCone', this.cone).setVector3('uSky', this.sky).setVector3('uGround', this.ground).setVector3('uHaze', this.haze)
      .setVector3('uGlow', this.glow).setVector3('uGlowWay', this.glowWay).setVector3('uRim', this.rim).setVector3('uRimWay', this.rimWay).setVector4('uAir', this.air)
    if (lit) material.setMatrix('uShade', this.shade).setVector4('uShadeMap', this.shadeMap).setArray4('uLamp', this.lamps)
    if (shadows) material.onBindObservable.add(() => { if (this.shadow) material.getEffect()?.setDepthStencilTexture('uShadow', this.shadow) })
    // Triangles run to the left when seen from outside, as in the battle.
    material.backFaceCulling = !both; material.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation
    if (blend) { material.disableDepthWrite = true; material.alphaMode = blend === 'add' ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE }
    this.all.add(material); material.onDisposeObservable.add(() => { this.all.delete(material) })
    return material
  }
  /** Somebody or something with bones. Only whoever has a face pays for drawing one. */
  figure(scene: Scene, faced: boolean) { return this.material(scene, faced ? 'faces' : 'figures', seen(BEND), LIGHT + SURFACE, { attributes: ['normal', 'color', 'meta', 'bind'], uniforms: ['uBones', 'uPlace', 'uTurn', 'uTeam', 'uTone', 'uMine', 'uHead', 'uCarried', ...faced ? ['uFace', 'uInk', 'uEyes'] : []], defines: ['LIVING', ...faced ? ['FACED'] : []] }).setArray4('uCarried', this.carried) }
  figureDepth(scene: Scene) { return this.material(scene, 'figure depth', depth(BEND), DEPTH_FRAGMENT, { attributes: ['normal', 'color', 'meta', 'bind'], uniforms: ['uBones', 'uPlace', 'uTurn'], lit: false, both: true }) }
  scenery(scene: Scene) { return this.material(scene, 'scenery', seen(STAND), LIGHT + SURFACE, { attributes: ['normal', 'color', 'meta'], uniforms: ['uTeam', 'uTone', 'uMine', 'uHead'], both: true }) }
  sceneryDepth(scene: Scene) { return this.material(scene, 'scenery depth', depth(STAND), DEPTH_FRAGMENT, { attributes: ['normal', 'color', 'meta'], lit: false, both: true }) }
  heaven(scene: Scene) { return this.material(scene, 'heaven', SKY_VERTEX, SKY, { uniforms: ['uZenith', 'uCloud', 'uHeaven', 'uMoon', 'uMoonHue'], lit: false, both: true }) }
  sprites(scene: Scene, veils: boolean) { return this.material(scene, veils ? 'steam' : 'flames', SPRITE_VERTEX, SPRITE, { uniforms: ['uSprites', 'uTints', 'uRight'], defines: veils ? ['VEILS'] : [], blend: veils ? 'mix' : 'add', lit: false, both: true }).setVector3('uRight', this.right) }
  motes(scene: Scene) { return this.material(scene, 'motes', MOTE_VERTEX, MOTE, { attributes: ['seed'], uniforms: ['uBox', 'uDrift', 'uFrom', 'uRight', 'uHue'], blend: 'add', lit: false, both: true }).setVector3('uRight', this.right) }
  blots(scene: Scene) { return this.material(scene, 'blots', BLOT_VERTEX, BLOT, { uniforms: ['uBlots', 'uDark'], blend: 'mix', lit: false, both: true }) }
  pane(scene: Scene) { return this.material(scene, 'pane', PANE_VERTEX, PANE, { attributes: ['normal'], blend: 'add', lit: false, both: true }) }
}

/** What the pictures for the radio share with the stage: the noise, the strokes of a face, and nothing else. */
export const STROKES = NOISE + FEATURES
