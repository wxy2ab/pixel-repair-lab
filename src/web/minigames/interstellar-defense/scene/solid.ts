// Everything that stands: buildings, places, rocks along the brink. One mesh for each model, drawn as often as it stands about.
// Buildings are put up floor by floor, blacken, lose their chunks one after the other, and at last fall to pieces for good.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { EMBER, FLESH, GEM, LAMP, METAL, ROCK, TEAM, TONE } from '../art/forge'
import { diceOf, FACADE, madeAnew } from './facade'
import type { Kit, Shape } from './kit'
import { buffers, lasting } from './layer'
import { COMMON, LIGHT, type Light } from './shade'
import { PEEL, RUSTY, SEAMED } from './things'
import { DEPTH_FRAGMENT } from './troops'

/** One of them: where it stands, how large it is and which way it looks; `aim` turns its gun, `kick` falls from 1 to 0 after a shot. */
export interface Stand {
  x: number; y: number; z: number; size: number; turn: number; side: number
  aim: number; kick: number
  /** How much of it stands already, in metres; 99 when it is finished. */
  rise: number
  /** From 0 untouched to 1 about to fall, a flash when it is hit, and the seconds since it fell. */
  wear: number; flash: number; gone: number
  seed: number
  /** How strongly its lamps burn. */
  power: number
  /** For the things of a task: 0 lost, 1 idle, 2 at work, 3 done, and how far it has got or how strong it still is, from 0 to 1. */
  state?: number; share?: number
}
export const stand = (part: Pick<Stand, 'x' | 'z'> & Partial<Stand>): Stand => ({ y: 0, size: 1, turn: 0, side: 2, aim: 0, kick: 0, rise: 99, wear: 0, flash: 0, gone: 0, seed: (part.x * 7.13 + part.z * 3.77) % 1, power: 1, ...part })

/** The additions are for joints that only some of them have, and for what happens to the whole at last. */
const built = (joints = '', first = '', last = '') => /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 skin; in vec3 pivot; in vec4 chunk; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3;
uniform mat4 viewProjection;
vec2 wheel(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }${joints}
/** Where a corner is right now. Leaves in \`own\` where it is on the finished model. */
vec3 built(out vec3 n, out vec3 own) {
  vec3 p = position; n = normal.xyz; float kind = skin.z, time = uTime + world3.x * 40., seed = pivot.x * 1.7 + pivot.z * 2.3, kick = world1.z;
  vec3 d = p - pivot;
  ${first}if (kind > .5) {
    if (kind < 2.5) { if (kind > 1.5) d.x -= kick * .34; d.xz = wheel(d.xz, world1.y); n.xz = wheel(n.xz, world1.y); }
    else if (kind < 3.5) { d.xz = wheel(d.xz, time * 1.1); n.xz = wheel(n.xz, time * 1.1); }
    else if (kind < 4.5) { d.zy = wheel(d.zy, time * 1.6); n.zy = wheel(n.zy, time * 1.6); }
    else if (kind < 5.5) d.y += .13 * sin(time * 1.5 + seed);
    else if (kind < 6.5) { float k = sin(time * 2.1 + seed) + kick * 2.4; d *= vec3(1. + .035 * k, 1. - .03 * k, 1. + .035 * k); }
    else if (kind < 7.5) { float k = sin(time * .6 + seed), a = .75 * k * (1.5 - .5 * k * k); d.xz = wheel(d.xz, a); n.xz = wheel(n.xz, a); }
    else if (kind < 8.5) d.y -= .22 * (.5 - .5 * cos(time * 2.6 + seed * 3.)) + kick * .1;
    else if (kind < 9.5) { float high = max(0., d.y); d.xz += vec2(sin(time * 1.3 + seed), cos(time * 1.05 + seed * 1.6)) * .075 * high * high / (1. + high * .4); }
    else if (kind < 10.5) d.y += kick * .82;
    else if (kind > 11.5) { d.xz = wheel(d.xz, time * 14.); n.xz = wheel(n.xz, time * 14.); }
    p = pivot + d;
  }
  own = p;
  float s = skin.w * 1.7 + world3.x * 91., luck = hash(s), size = chunk.w * world0.w, wear = world2.x, gone = world2.z;
  // A chunk that comes off slides down to one side and stays lying there.
  float off = gone > 0. ? 0. : size < 2.6 && chunk.y > .5 ? smoothstep(.34 + luck * .6, .4 + luck * .6, wear) : 0.;
  if (off > 0. || gone > 0.) {
    vec2 out_ = normalize(chunk.xz + vec2(hash(s + 1.) - .5, hash(s + 2.) - .5) * 1.4 + .001); vec3 mid = chunk.xyz, q = p - mid; float fall, a;
    if (gone > 0.) {
      float begin = max(0., .75 - chunk.y * .12) * (.3 + luck * .7), t = max(0., gone - begin), light = clamp(2.4 / max(.4, size), .25, 1.6), up = (1.5 + hash(s + 3.) * 5.) * light, land_ = max(.06, min(size * .22, .5)) / world0.w, high = mid.y + up * t - 8.5 * t * t;
      a = min(t, 1.3) * (2. + hash(s + 4.) * 7.) * light; mid.xz += out_ * min(t, 1.15) * (1. + hash(s + 5.) * 5.5) * light; mid.y = max(land_, high); float big = smoothstep(.7, 1.3, size); q *= mix(max(0., 1. - smoothstep(2.6 + luck * 1.2, 4.4 + luck, gone)), 1., big) * mix(1., .72, smoothstep(0., 1., t)); mid.y -= smoothstep(11. + luck * 4., 17. + luck * 3., gone) * size * 1.3 / world0.w;
    } else { fall = off * off; a = off * (1. + luck * 2.); mid.xz += out_ * off * (.5 + hash(s + 6.) * 1.5); mid.y = mix(mid.y, max(.05, size * .2 / world0.w), fall); }
    vec3 axis = normalize(vec3(out_.y, .25 * (luck - .5), -out_.x)); vec4 r = vec4(axis * sin(a * .5), cos(a * .5)); p = mid + spin(r, q); n = spin(r, n);
  }${last}
  float c = cos(world1.x), e = sin(world1.x); p *= world0.w;
  n.xz = vec2(c * n.x - e * n.z, e * n.x + c * n.z);
  return world0.xyz + vec3(c * p.x - e * p.z, p.y, e * p.x + c * p.z);
}
`
const BUILT = built()
const VERTEX = COMMON + BUILT + /* glsl */`
in vec4 rim; out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vOwn; out vec3 vRaw; out vec3 vBare; out vec4 vRim; flat out vec4 vSkin; flat out vec4 vState; flat out vec4 vMore; flat out int vStuff;
void main() { vWorld = built(vNormal, vOwn); gl_Position = viewProjection * vec4(vWorld, 1.); vColor = color; vSkin = skin; vState = world2; vMore = vec4(world1.w, world3.xy, world0.w); vRaw = position; vBare = normal.xyz; vRim = rim; vStuff = int(normal.w * 127. + .5); }`
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vOwn; in vec3 vRaw; in vec3 vBare; in vec4 vRim; flat in vec4 vSkin; flat in vec4 vState; flat in vec4 vMore; flat in int vStuff;
${FACADE}
void main() {
  int side = int(vState.w + .5); float high = vOwn.y * vMore.w, rise = vMore.x, seed = vMore.y, share = vSkin.x / 255., glow = vColor.a, metal = vSkin.y / 255.; vec3 tone = uTones[side], v = normalize(uEye - vWorld), n = normalize(vNormal);
  if (high > rise) {
    // Drawn in light first, built later.
    float far = high - rise; if (far > 3.4) discard;
    float grid = max(smoothstep(.9, 1., fract(vOwn.y * 4.)), smoothstep(.93, 1., fract((vOwn.x + vOwn.z) * 2.2))), rim = pow(1. - abs(dot(n, v)), 2.); if (grid + rim * .6 < .28 + far * .2) discard;
    outColor = vec4(finished(tone * (1.6 + rim) * (1. - far / 3.4)), 1.); return;
  }
  vec3 base = real(vColor.rgb);
  if (share > .01) base = (glow > .05 ? tone : uTeams[side]) * share;
  base *= .84 + .16 * smoothstep(0., .9, high);
  vec3 b = vRaw * vMore.w, shine = vec3(0); float edge = min(vRim.x, min(vRim.y, vRim.z)) * .001 * vMore.w, sky = vRim.w / 65535., gloss = .3 + metal * .45, steel = metal * .8; bool own = share > .01;
  float px = length(fwidth(b)) * .7 + 1e-5, there = smoothstep(.1, .03, px);
  #ifdef DIRECT
  // No two parts are quite alike.
  base *= .93 + .14 * fract(vSkin.w * .618); plain(vStuff, b, vBare, v, edge, px, there, seed, high, vMore.z, tone, base, gloss, glow, shine);
  #else
  float near = there, up = 0.;
  #ifdef WITHIN
  near *= smoothstep(WITHIN + 6., WITHIN, distance(uEye, vWorld));
  #endif
  if (near > .01) made(vStuff, b, vBare, v, edge, px, there, near, seed, high, vMore.z, tone, base, gloss, steel, glow, shine, up);
  else plain(vStuff, b, vBare, v, edge, px, there, seed, high, vMore.z, tone, base, gloss, glow, shine);
  #endif
  // Paint the player has earned runs along the edges of roofs and plinths. The simplest picture knows no edges and has it around the foot.
  vec4 dye = uDyes[side];
  #ifdef DIRECT
  if (dye.a > 0. && !own && glow < .05) base = mix(base, dye.rgb, dye.a * step(.18, high) * step(high, .52));
  #else
  if (dye.a > 0. && !own && glow < .05) base = mix(base, dye.rgb * (.82 + .3 * noise(b * 9.)), dye.a * smoothstep(.05 - px * .5, .06 + px * .5, edge) * smoothstep(.24 + px * .5, .23 - px * .5, edge) * max(step(.62, vBare.y), step(high, .7)));
  #endif
  if (vSkin.z > 10.5 && vSkin.z < 11.5) glow *= .25 + .75 * step(.5, fract(uTime * .8 + vOwn.x * .37 + seed));
  glow *= vMore.z;
  float wear = vState.x, gone = vState.z, soot = 0., crack = 0.;
  if (wear > .02 || gone > 0.) {
    float w = gone > 0. ? 1. : wear, fine = noise(vOwn * 5.2), wide = noise(vOwn * 1.7 + seed * 9.);
    soot = w * smoothstep(.2, .8, wide * .75 + fine * .3 + w * .55 - .12 - high * .04); base *= 1. - soot * .8; glow *= 1. - w * .6; shine *= 1. - w * .75;
    float vein = abs(noise(vOwn * 2.3 + 7.) + fine * .16 - .58); crack = smoothstep(.5, 1., w) * (smoothstep(.05, .012, vein) + smoothstep(.2, .02, vein) * .16) * smoothstep(.38, .7, wide);
    #ifndef DIRECT
    if (near > .01) { float hole = dented(b, w, seed) * near; base *= 1. - hole * .5; up -= hole * .07; }
    #endif
  }
  float shade = shaded(vWorld, n), open = sky * (.72 + .28 * smoothstep(-.1, 1.2, high));
  #ifndef DIRECT
  n = raised(n, vWorld, up);
  #endif
  vec3 c = lit(base, n, v, vWorld, open, gloss * (1. - soot * .7), steel * (1. - soot), shade);
  c = mix(c, base * (2.3 + .35 * sin(uTime * 2.4 + seed * 6.)), glow) + shine;
  // A thin rim of sky, so that it stands out from the dark behind it.
  c += uSkyColor * (pow(1. - max(0., dot(n, v)), 4.) * .34 * open);
  // Embers cover the paint instead of shining through it, or blue walls would crack in pink.
  c *= 1. - smoothstep(0., .24, crack) * .94;
  c += vec3(1., .3, .05) * crack * (2.4 + .8 * sin(uTime * 5. + vOwn.x * 3. + vOwn.z * 2.)) * max(0., 1. - gone * .35);
  c += tone * 3. * smoothstep(.34, 0., rise - high) + vec3(1., .85, .7) * vState.y * .55;
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`
const DEPTH = COMMON + BUILT + 'void main() { vec3 n, own; vec3 at = built(n, own); gl_Position = own.y * world0.w > world1.w ? vec4(0, 0, -2, 1) : viewProjection * vec4(at, 1.); }'
const NAMES = { attributes: ['normal', 'color', 'skin', 'pivot', 'chunk'] }, SURFACED = { attributes: [...NAMES.attributes, 'rim'] }

// ---- things of a task: the same way of building and falling, with joints and lamps that show how far it has got -------
const STATE = /* glsl */`
/** How far it is at work, done, and not lost. */
vec3 stage(float state) { return vec3(smoothstep(1.2, 1.9, state), smoothstep(2.2, 2.9, state), smoothstep(0., .9, state)); }`
const STIRRED = STATE + /* glsl */`
float tap(float t) { return step(0., t) * exp(-t * 9.) * sin(t * 32.); }
/** Joints from 13 on, see \`MOVES\` in \`things.ts\`. */
vec3 stirred(vec3 d, inout vec3 n, vec3 pivot, float kind, float seed, float time) {
  float run = world1.y, kick = world1.z, share = world3.w; vec3 at = stage(world3.z); float on = at.x, won = at.y, here = at.z;
  if (kind < 13.5) { d.xz = wheel(d.xz, run); n.xz = wheel(n.xz, run); }
  else if (kind < 14.5) { d.xy = wheel(d.xy, -run); n.xy = wheel(n.xy, -run); }
  else if (kind < 15.5) {
    // Somebody inside knocks twice, waits, and knocks again.
    float t = fract(time * .19 + hash(seed)) / .19, k = (tap(t) + tap(t - .34)) * here, a = k * .14, b = k * (hash(seed + 2.) - .5) * .3; d *= 1. + .012 * sin(time * 1.7 + seed) * here;
    d.xy = wheel(d.xy, a); n.xy = wheel(n.xy, a); d.zy = wheel(d.zy, b); n.zy = wheel(n.zy, b);
  }
  else if (kind < 16.5) { float a = 1.32 * on * (1. - won); vec2 q = vec2(cos(a), sin(a)); d.zy = vec2(d.z * q.x - d.y * q.y, d.z * q.y + d.y * q.x); n.zy = vec2(n.z * q.x - n.y * q.y, n.z * q.y + n.y * q.x); }
  else if (kind < 17.5) { d.xz = wheel(d.xz, run * on); n.xz = wheel(n.xz, run * on); d.y += mix(-.36, .12 + .22 * won + .07 * sin(time * 1.1 + seed), on) * here - (1. - here) * .62; }
  else if (kind < 18.5) { float high = max(0., d.y), k = won * (.94 + .06 * sin(time * 5.3)); d *= vec3(k, k * (1. + .1 * sin(time * 7.1 + 1.)), k); d.xz += vec2(sin(time * 4.1 + d.y * 3.), cos(time * 3.3 + d.y * 2.6)) * .07 * high * high * k; }
  else if (kind < 19.5) { float high = max(0., d.y); d.z += sign(position.z) * sin(time * 47.) * .012 * high * high * (kick * 1.6 + .32 * on); }
  else if (kind < 20.5) {
    // The arm is up when \`kick\` is 1; then the whole cab turns towards the rock.
    float a = mix(-.5, .34, kick); d.xy = wheel(d.xy, a); n.xy = wheel(n.xy, a); vec3 q = pivot + d; q.xz = wheel(q.xz, run); n.xz = wheel(n.xz, run); d = q - pivot;
  }
  else if (kind < 21.5) { float a = .05 * sin(time * .83 + seed), b = .06 * sin(time * .61 + 1.3); d.y += .11 * sin(time * .97 + seed) - (1. - here) * .7; a += (1. - here) * .5; d.xy = wheel(d.xy, a); n.xy = wheel(n.xy, a); d.zy = wheel(d.zy, b); n.zy = wheel(n.zy, b); }
  else if (kind < 22.5) { float a = (clamp(share * 3., 0., 1.) - .5) * -4.4; vec4 q = vec4(vec3(.6594, .7518, 0.) * sin(a * .5), cos(a * .5)); d = spin(q, d); n = spin(q, n); }
  else if (kind < 23.5) d *= 1. + vec3(.008, .05, .008) * sin(time * .62) * here;
  else if (kind < 24.5) { float far = length(d.xz); d.y += sin(far * 3.1 - time * 4.2 + seed) * .055 * far - far * far * .05; d.xz += vec2(-d.z, d.x) / max(.05, far) * sin(far * 2.7 - time * 3.6) * .13 * far; }
  else { float a = .07 * sin(time * 1.1 + seed), b = .05 * sin(time * .87); d.xy = wheel(d.xy, a); d.zy = wheel(d.zy, b); }
  return d;
}`
// What is lost gives way: the higher something reaches, the farther it leans over.
const FORGED = built(STIRRED, 'if (kind > 12.5) { d = stirred(d, n, pivot, kind, seed, time); p = pivot + d; } else ', `
  float low = 1. - smoothstep(0., .9, world3.z); if (low > 0. && gone <= 0.) { float a = world3.x * 6.2832 + .6, up = max(0., p.y - .5); p.xz += vec2(cos(a), sin(a)) * low * .14 * up; p.y -= low * .03 * up; }`)
const THING_VERTEX = COMMON + FORGED + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vOwn; out vec3 vRaw; out float vMark; flat out vec4 vSkin; flat out vec4 vState; flat out vec4 vMore; flat out vec2 vTask;
void main() { vWorld = built(vNormal, vOwn); gl_Position = viewProjection * vec4(vWorld, 1.); vColor = color; vRaw = position; vMark = normal.w; vSkin = skin; vState = world2; vMore = vec4(world1.w, world3.xy, world0.w); vTask = world3.zw; }`
const THING_FRAGMENT = LIGHT + STATE + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vOwn; in vec3 vRaw; in float vMark; flat in vec4 vSkin; flat in vec4 vState; flat in vec4 vMore; flat in vec2 vTask;
/** The same rules as \`burning\` in \`things.ts\`. */
float burning(float rule, float t, float many, vec3 at, float share) {
  if (rule < .5) return at.z * (.4 + .6 * at.x);
  if (rule < 1.5) return at.x;
  if (rule < 2.5) return at.y;
  if (rule < 3.5) return at.z * (smoothstep(t - .004, t + .02, share) + smoothstep(.06, 0., abs(t - share)) * step(.004, share) * step(share, .996) * .5);
  if (rule < 4.5) return share > t ? at.z : share > t - 1. / many ? at.x * (.26 + .2 * sin(uTime * 2.4)) : 0.;
  if (rule < 5.5) return at.z * (1. - at.x) * (.55 + .3 * sin(uTime * 1.3));
  return at.x * (1. - at.y);
}
void main() {
  int side = int(vState.w + .5), kind = int(mod(vSkin.y, 16.) + .5); float high = vOwn.y * vMore.w, rise = vMore.x, seed = vMore.y, open = vColor.a, gloss = min(1., vSkin.x / 255.), metal = 0.; vec3 tone = uTones[side], v = normalize(uEye - vWorld), n = normalize(vNormal), glow = vec3(0), at = stage(vTask.x);
  if (high > rise) {
    float far = high - rise; if (far > 3.4) discard;
    float grid = max(smoothstep(.9, 1., fract(vOwn.y * 4.)), smoothstep(.93, 1., fract((vOwn.x + vOwn.z) * 2.2))), rim = pow(1. - abs(dot(n, v)), 2.); if (grid + rim * .6 < .28 + far * .2) discard;
    outColor = vec4(finished(tone * (1.6 + rim) * (1. - far / 3.4)), 1.); return;
  }
  vec3 base = real(vColor.rgb); float lamp = burning(floor(vSkin.y / 16. + .001), vMark, max(1., vSkin.x), at, vTask.y) * vMore.z;
  if (kind == ${TEAM}) base *= uTeams[side];
  else if (kind == ${METAL}) metal = .8;
  else if (kind == ${LAMP} || kind == ${TONE}) { if (kind == ${TONE}) base *= tone; float face = .55 + .45 * max(0., dot(n, v)); glow = base * 2.7 * lamp * face; base = mix(base * .3 + .012, base * .35, lamp); gloss = .8; }
  else if (kind == ${GEM}) { float edge = pow(1. - max(0., dot(n, v)), 2.); glow = base * (.1 + .4 * edge); gloss = .92; }
  else if (kind == ${ROCK}) { float s = noise(vRaw * 3.1 + seed * 3.) * .6 + noise(vRaw * 9.) * .4; base *= .6 + .74 * s; gloss *= .5; n = normalize(n + (vec3(noise(vRaw * 11.), noise(vRaw * 11. + 5.), noise(vRaw * 11. + 9.)) - .5) * .45); }
  else if (kind == ${EMBER}) { float s = noise(vRaw * 3. + vec3(0, -uTime * .16, seed * 9.)), slow = .8 + .2 * sin(uTime * .62); glow = mix(base * .5, base * 1.9 + vec3(.22, .06, 0), smoothstep(.3, .8, s)) * lamp * slow; base *= .25; }
  else if (kind == ${FLESH}) {
    // Something warm shines through from inside.
    float face = max(0., dot(n, v)), beat = .75 + .25 * sin(uTime * 1.6 + vSkin.w * 1.9); base *= .8 + .35 * noise(vRaw * 5.); glow = base * vec3(1.35, .78, .4) * (pow(face, 1.6) * .75 + .1) * lamp * beat + base * pow(1. - face, 1.5) * .22; }
  else if (kind == ${PEEL} || kind == ${RUSTY}) {
    // Most of it still holds, and what has come off has come off in flakes: more of it low down, where the spray gets at it.
    bool old = kind == ${PEEL}; float fine = noise(vRaw * 5.3 + 3.), s = noise(vRaw * vec3(1.25, 1.7, 1.25) + 11.) * .62 + fine * .3 + min(.12, vRaw.y * .016) - (old ? .455 : .36), keep = smoothstep(-.008, .012, s);
    vec3 under = old ? vec3(.36, .29, .19) * (.62 + .7 * noise(vRaw * 7.)) : mix(vec3(.17, .075, .035), vec3(.09, .05, .035), fine); base = mix(under, base * (.86 + .22 * noise(vRaw * 2.1)), keep) * (1. - .45 * smoothstep(.035, 0., abs(s))); gloss *= keep; if (!old) metal = .45 * keep;
  }
  else if (kind == ${SEAMED}) {
    float s = noise(vRaw * 3.1 + seed * 3.) * .6 + noise(vRaw * 9.) * .4, line = abs(noise(vRaw * 1.05 + 3.) - .5 + (noise(vRaw * 4.3) - .5) * .13), where = smoothstep(.48, .66, noise(vRaw * .55 + 9.)); base *= .6 + .74 * s; gloss *= .5; n = normalize(n + (vec3(noise(vRaw * 11.), noise(vRaw * 11. + 5.), noise(vRaw * 11. + 9.)) - .5) * .45);
    glow = (vec3(.95, .42, .15) * smoothstep(.019, .002, line) + vec3(.13, .05, .015) * smoothstep(.12, 0., line)) * where * lamp * (.72 + .28 * sin(uTime * .62 + vRaw.x * .4)); }
  else if (metal == 0.) base *= .88 + .2 * noise(vRaw * 2.3 + seed * 5.);
  base *= .74 + .26 * smoothstep(0., 1.1, high);
  // What is lost has no colour left.
  base = mix(vec3(dot(base, vec3(.3, .5, .2))) * .5, base, .15 + .85 * at.z);
  float wear = vState.x, gone = vState.z, soot = 0., crack = 0., hard = kind == ${ROCK} || kind == ${SEAMED} ? .35 : 1.;
  if (wear > .02 || gone > 0.) {
    float w = gone > 0. ? 1. : wear, fine = noise(vOwn * 5.2), wide = noise(vOwn * 1.7 + seed * 9.);
    soot = w * hard * smoothstep(.2, .8, wide * .75 + fine * .3 + w * .55 - .12 - high * .04); base *= 1. - soot * .8; glow *= 1. - w * .6;
    float vein = abs(noise(vOwn * 2.3 + 7.) + fine * .16 - .58); crack = hard * smoothstep(.5, 1., w) * (smoothstep(.05, .012, vein) + smoothstep(.2, .02, vein) * .16) * smoothstep(.38, .7, wide);
  }
  // It has long gone cold, and ash lies on it.
  float cold = gone > 0. ? 0. : 1. - at.z; if (cold > 0.) { crack *= 1. - cold * .96; base = mix(base, vec3(.15, .155, .17) * (.7 + .5 * noise(vOwn * 3.3 + seed)), cold * (.3 + .55 * smoothstep(.1, .85, n.y)) * smoothstep(.2, .6, noise(vOwn * 1.4 + seed * 7.) + .25)); }
  vec3 c = lit(base, n, v, vWorld, open * (.7 + .3 * smoothstep(-.1, 1.6, high)), gloss * (1. - soot * .7), metal * (1. - soot), shaded(vWorld, n)) + glow;
  // Embers cover the paint instead of shining through it, or blue walls would crack in pink.
  c *= 1. - smoothstep(0., .24, crack) * .94;
  c += vec3(1., .3, .05) * crack * (2.4 + .8 * sin(uTime * 5. + vOwn.x * 3. + vOwn.z * 2.)) * max(0., 1. - gone * .35);
  c += tone * 3. * smoothstep(.34, 0., rise - high) + vec3(1., .85, .7) * vState.y * .55;
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`
const THING_DEPTH = COMMON + FORGED + 'void main() { vec3 n, own; vec3 at = built(n, own); gl_Position = own.y * world0.w > world1.w ? vec4(0, 0, -2, 1) : viewProjection * vec4(at, 1.); }'

/** The simplest picture knows no edges, so corners that are the same but for that are shared again: only half of them have to be worked out. */
function shared(shape: Shape): Shape {
  const { position, normal, color, skin, pivot, chunk, rim, index } = shape, many = position.length / 3, size = 1 << Math.ceil(Math.log2(many * 2)), table = new Int32Array(size).fill(-1), at = new Uint32Array(many), kept: number[] = []
  const place = new Int32Array(position.buffer, position.byteOffset, position.length), look = new Int32Array(normal.buffer, normal.byteOffset, many), tint = new Int32Array(color.buffer, color.byteOffset, many), part = new Int32Array(skin.buffer, skin.byteOffset, many)
  const same = (a: number, b: number) => place[a * 3] === place[b * 3] && place[a * 3 + 1] === place[b * 3 + 1] && place[a * 3 + 2] === place[b * 3 + 2] && look[a] === look[b] && tint[a] === tint[b] && part[a] === part[b] && rim![a * 4 + 3] === rim![b * 4 + 3]
    && pivot[a * 3] === pivot[b * 3] && pivot[a * 3 + 1] === pivot[b * 3 + 1] && pivot[a * 3 + 2] === pivot[b * 3 + 2] && chunk[a * 4] === chunk[b * 4] && chunk[a * 4 + 1] === chunk[b * 4 + 1] && chunk[a * 4 + 2] === chunk[b * 4 + 2] && chunk[a * 4 + 3] === chunk[b * 4 + 3]
  for (let k = 0; k < many; k++) {
    let h = Math.imul(place[k * 3], 73856093) ^ Math.imul(place[k * 3 + 1], 19349663) ^ Math.imul(place[k * 3 + 2], 83492791) ^ Math.imul(look[k], 2654435761); h = (h ^ h >>> 15) & size - 1
    while (table[h] >= 0 && !same(kept[table[h]], k)) h = h + 1 & size - 1
    if (table[h] < 0) { table[h] = kept.length; kept.push(k) } at[k] = table[h]
  }
  const pick = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array>(from: T, wide: number): T => { const to = new (from.constructor as new (n: number) => T)(kept.length * wide); kept.forEach((k, n) => { for (let q = 0; q < wide; q++) to[n * wide + q] = from[k * wide + q] }); return to }
  const edgeless = pick(rim!, 4); for (let k = 0; k < edgeless.length; k++) if (k % 4 < 3) edgeless[k] = 65535
  return { ...shape, position: pick(position, 3), normal: pick(normal, 4), color: pick(color, 4), skin: pick(skin, 4), pivot: pick(pivot, 3), chunk: pick(chunk, 4), rim: edgeless, index: (index as Uint32Array).map(k => at[k]) }
}

interface Batch { mesh: Mesh; shape: Shape; data: Float32Array; many: number; room: number }
/** Draws lots of stands. Whoever wants to be seen has to be put down anew in every frame, or once in a set that never changes. */
export class Solids {
  private readonly batches = new Map<string, Batch>()
  private readonly material: ShaderMaterial; private readonly depth: ShaderMaterial | null
  /** For the things of a task, made when the first of them is put down. */
  private forged: { material: ShaderMaterial; depth: ShaderMaterial | null } | null = null
  readonly meshes: Mesh[] = []
  constructor(private readonly scene: Scene, private readonly light: Light, private readonly kit: Kit, private readonly cast: (meshes: readonly Mesh[], depth: ShaderMaterial | null) => void) {
    // Walls are drawn in full where one can see them; from farther away than that only the finest picture still goes to the trouble.
    const { quality } = light; this.material = light.material(scene, 'solids', VERTEX, FRAGMENT, { ...SURFACED, samplers: quality ? ['uDice'] : [], defines: quality && quality < 3 ? ['WITHIN 22.'] : [] }); if (quality) this.material.setTexture('uDice', diceOf(scene))
    this.depth = light.quality > 0 ? light.material(scene, 'solids shade', DEPTH, DEPTH_FRAGMENT, { ...NAMES, lit: false }) : null
  }
  private get own() {
    const { scene, light } = this
    return this.forged ??= { material: light.material(scene, 'things', THING_VERTEX, THING_FRAGMENT, NAMES), depth: light.quality > 0 ? light.material(scene, 'things shade', THING_DEPTH, DEPTH_FRAGMENT, { ...NAMES, lit: false }) : null }
  }
  private batch(model: string, level: number): Batch {
    const key = model + '@' + level, known = this.batches.get(key)
    if (known) return known
    const whole = this.kit.shape(model, level), shape = whole.rim && !this.light.quality ? shared(whole) : whole, engine = this.scene.getEngine(), mesh = new Mesh(key, this.scene), bytes = (data: Uint8Array | Int8Array, kind: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, kind, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, shape.position, 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, shape.pivot, 'pivot', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, shape.chunk, 'chunk', false, undefined, 4))
    bytes(shape.forged ? shape.normal : madeAnew(model, shape.normal), 'normal', VertexBuffer.BYTE, true); bytes(shape.color, 'color', VertexBuffer.UNSIGNED_BYTE, true); bytes(shape.skin, 'skin', VertexBuffer.UNSIGNED_BYTE, false)
    if (shape.rim) mesh.setVerticesBuffer(new VertexBuffer(engine, shape.rim, 'rim', { updatable: false, stride: 8, size: 4, type: VertexBuffer.UNSIGNED_SHORT, normalized: false, useBytes: true }))
    mesh.setIndices(shape.index, shape.position.length / 3)
    const { material, depth } = shape.forged ? this.own : { material: this.material, depth: this.depth }
    mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
    const batch: Batch = { mesh, shape, data: new Float32Array(0), many: 0, room: 0 }
    this.batches.set(key, batch); this.meshes.push(mesh); this.cast([mesh], depth); this.grow(batch, 8); lasting(mesh, () => ({ matrix: batch.data }))
    return batch
  }
  private grow(batch: Batch, room: number) {
    const data = new Float32Array(room * 16); data.set(batch.data); batch.data = data; batch.room = room
    buffers(batch.mesh, () => ({ matrix: data })); batch.mesh.thinInstanceCount = batch.many
  }
  shape(model: string, level: number) { return this.kit.shape(model, level) }
  /** Has everything at hand for the moment when the first of them is put down. */
  ready(model: string, level: number) { this.batch(model, level) }
  begin() { for (const batch of this.batches.values()) batch.many = 0 }
  put(model: string, level: number, s: Stand) {
    const batch = this.batch(model, level)
    if (batch.many >= batch.room) this.grow(batch, batch.room * 2)
    const { data } = batch, q = batch.many++ * 16
    data[q] = s.x; data[q + 1] = s.y; data[q + 2] = s.z; data[q + 3] = s.size; data[q + 4] = s.turn; data[q + 5] = s.aim; data[q + 6] = s.kick; data[q + 7] = s.rise
    data[q + 8] = s.wear; data[q + 9] = s.flash; data[q + 10] = s.gone; data[q + 11] = s.side; data[q + 12] = s.seed; data[q + 13] = s.power; data[q + 14] = s.state ?? 2; data[q + 15] = s.share ?? 0
  }
  end() {
    for (const { mesh, many } of this.batches.values()) { if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0); if (many) { mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0) } }
  }
}
