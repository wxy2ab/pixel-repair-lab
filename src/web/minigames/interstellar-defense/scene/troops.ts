// Everybody on the battlefield, as the camera sees him. The motions of `moves.ts` are laid down once in a texture; the graphics card
// then bends thousands of bodies by itself. Here is decided what each of them is doing, frame by frame.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Material } from '@babylonjs/core/Materials/material'
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Leaving, Model } from '../art/figure'
import { CLOTH, DYED, EMBER, FLESH, Forge, GEM, LAMP, METAL, SPAN, STUFF, TEAM, TONE, type Vec } from '../art/forge'
import type { ClipName, Spring } from '../art/moves'
import { STRIKE } from '../art/moves'
import { type Quat, spun, times } from '../art/pose'
import { MODELS } from '../art/models'
import { ARMS, HEIGHT, IS_AIR, MAIN_ARM, RADIUS, UNITS } from '../content'
import { CAPACITY, DIG, DOWN, FALLEN, FLY, HELD, LEAP, LIVING, PLUNGE, RISE, RUSH, STAGGER, STAND, STUN, WRECK } from '../crowd'
import type { Battle } from '../engine'
import { hyp } from '../vec'
import { lasting } from './layer'
import { COMMON, LIGHT, type Light } from './shade'

const WIDE = 512
/** What is going on with somebody besides his motion. */
export const BURNING = 1, POISONED = 2, FROZEN = 4, UNSEEN = 8, TURNED = 16, MARKED = 32, GILDED = 256
/** Steps after which the speckles of the fine surfaces repeat. */
const SPECKS = 32
let specks: Uint8Array | null = null
/** Metres from one link of a track to the next. */
const LINK = .115
/** Seconds until nothing is left of somebody, small or big, and how long he takes to crumble at the end. Big wrecks on the ground are cover for as long as
 *  the rules say so, and are seen for just as long: after ten seconds only a low heap of rubble is left of them. */
const LEFT = 6.5, LEFT_BIG = 10, CRUMBLE = 1.5, HEAP = 2, REMAINS = 1200
/** Seconds a hard blow lights somebody up, and until the next one may. */
const FLASH = .07, APART = .34
/** What is remembered of everybody's last frame, in numbers. */
const SLOTS = 13
const LEAVING: Record<Leaving, number> = { pieces: 1, beam: 2, light: 3, melt: 4 }

const BEND = /* glsl */`
in vec3 position; in vec4 meta; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; in vec4 extra; in vec4 trait;
uniform mat4 viewProjection; uniform sampler2D uMoves; uniform vec2 uMovesSize;
void bone(float column, float row, out vec4 q, out vec3 p) { vec2 at = vec2(column * 2. + .5, row + .5) / uMovesSize; q = textureLod(uMoves, at, 0.); p = textureLod(uMoves, at + vec2(1. / uMovesSize.x, 0), 0.).xyz; }
/** Lays another motion over what a bone is doing. */
void lay(float column, float share, inout vec4 q, inout vec3 p) { vec4 r; vec3 s; bone(column, world3.x, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, share); p = mix(p, s, share); }
void both(float column, out vec4 q, out vec3 p) {
  bone(column, world2.x, q, p);
  if (world2.z > .001) { vec4 r; vec3 s; bone(column, world2.y, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, world2.z); p = mix(p, s, world2.z); }
}
/** Where a point of the body is in the world, and which way its surface looks. */
bool bent(out vec3 world, out vec3 n) {
  float pack = extra.w, side = mod(pack, 4.), gear = mod(floor(pack / 4.), 4.), drill = mod(floor(pack / 16.), 4.), way = floor(pack / 64.), gate = meta.w;
  float needGear = mod(gate, 8.), needDrill = mod(floor(gate / 8.), 4.), until = floor(gate / 32.);
  world = vec3(0); n = vec3(0, 1, 0);
  if (gear < needGear || drill < needDrill || (until > .5 && drill > until - .5)) return false;
  // Somebody who has fallen: extra.x is how far he has settled, from 1 to 2 how far a wreck has turned into a heap, from 2 to 3 how far all of it has crumbled;
  // extra.y the ground under him, world3.w how high he may still be. Once he lies there, trait.xz is his place and trait.y how far he reaches.
  float gone = extra.z; bool dead = gone > 0.; vec4 q; vec3 p; both(meta.x, q, p);
  // Hips, tails and claws take their share of a blow even if the legs go on walking; whole numbers in world3.y say how many eighths.
  float flags = floor(meta.y / 16.), laid = fract(world3.y), blow = flags > 1.5 ? laid * floor(world3.y) / 8. : 0.;
  if (mod(flags, 2.) > .5) {
    if (laid > .001) lay(meta.x, laid, q, p);
    q = normalize(q);
    // Shoulders and weapon turn about the waist, whatever the legs are doing.
    float y = -world3.z * .5, e = dead ? 0. : world3.w * .5; vec4 turn = chain(vec4(0, sin(y), 0, cos(y)), vec4(0, 0, sin(e), cos(e)));
    p = spin(turn, p - trait.xyz) + trait.xyz; q = chain(turn, q);
    vec4 h; vec3 hp; both(world2.w, h, hp); if (blow > .001) lay(world2.w, blow, h, hp); h = normalize(h); p = spin(h, p) + hp; q = chain(h, q);
  } else { if (blow > .001) lay(meta.x, blow, q, p); q = normalize(q); }
  vec4 root = world1; vec3 mid = world0.xyz + spin(world1, p * world0.w);
  if (dead && way == 1.) {
    // To pieces: every part flies off on its own way, tumbles, and comes to lie close by. The heaviest one hardly moves.
    float part = meta.x - world2.w, s = trait.w * 17. + part * 3.1, air = .45 + hash(s + 2.) * .4, t = min(gone, air), far = (part < .5 ? .2 : .8 + hash(s + 3.) * 1.7) * (.5 + world3.w * 1.2);
    vec2 away = normalize(vec2(hash(s) - .5, hash(s + 1.) - .5) + .001); mid.xz += away * far * t * (2. - t / air); mid.y += (part < .5 ? 0. : 2.4 + hash(s + 4.) * 1.8) * t - 5. * t * t; mid.y = max(mid.y, extra.y + .03);
    vec3 axis = normalize(vec3(away.y, hash(s + 5.) - .5, -away.x)); float a = part < .5 ? 0. : t * (1.5 + hash(s + 7.) * 3.); root = chain(vec4(axis * sin(a), cos(a)), root);
  }
  world = mid + spin(root, spin(q, position) * world0.w); n = spin(root, spin(q, normal.xyz));
  if (dead) {
    // He sinks in until a third of him is left, and nothing stands up any more: whatever would, gets squeezed together. His outline becomes a rough one.
    float settled = min(1., extra.x), heap = clamp(extra.x - 1., 0., 1.) * step(1.5, trait.y), end = max(0., extra.x - 2.), cap = world3.w, high = max(0., world.y - extra.y), low = cap * (1. - exp(-high / cap));
    vec2 rough = vec2(noise(world * 4.3), noise(world * 4.3 + 7.)) - .5; world.xz += rough * cap * 1.1 * settled; world.y = extra.y + mix(world.y - extra.y, low * 1.15 - cap * (.34 + end * .8) + (rough.x + rough.y) * cap * .3, settled); n = normalize(n * vec3(1, 1. + settled * 1.6, 1));
    if (heap > 0.) {
      // Every part moves in to a place of its own, so that the middle fills up as well.
      vec2 way_ = mid.xz - trait.xz; float reach = trait.y - 1.; world.xz -= way_ * (1. - min(1., reach * .7 * sqrt(hash(meta.x * 1.7 + trait.w * 9.)) / max(length(way_), .01))) * heap;
      vec2 off = world.xz - trait.xz; float far = length(off) / reach, top = .5 * (1. - .7 * min(1., far * far)) * (.55 + .9 * noise(world * 1.9));
      world.xz = trait.xz + off * mix(1., min(1., .92 / max(far, .01)), heap); world.y = mix(world.y, extra.y + min(top, low / cap * .75) - .06 - end * .5, heap); n = normalize(mix(n, vec3(off.x * .3, 1., off.y * .3) + vec3(rough.x, 0, rough.y) * 1.6, heap * .6));
    }
  }
  return true;
}
`
const VERTEX = COMMON + 'in vec4 normal; in vec4 color;\n' + BEND + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vBody; flat out vec4 vLook; flat out vec4 vState;
#ifdef FINE
in vec4 grain; out vec4 vGrain;
#endif
void main() {
  #ifdef FINE
  vGrain = grain * ${SPAN}.;
  #endif
  if (!bent(vWorld, vNormal)) { gl_Position = vec4(0, 0, -2, 1); vColor = vec4(0); vLook = vState = vec4(0); vBody = vec3(0); return; }
  gl_Position = viewProjection * vec4(vWorld, 1.);
  vColor = color; vBody = position; vLook = vec4(mod(meta.y, 16.) + 16. * floor(normal.w * 127. + .5), meta.z / 255., mod(extra.w, 4.), trait.w); vState = vec4(extra.xyz, extra.z > 0. ? floor(extra.w / 64.) : world0.y);
}`
const DEPTH = COMMON + 'const vec4 normal = vec4(0, 1, 0, 0);\n' + BEND + /* glsl */`
void main() { vec3 at, n; if (!bent(at, n)) { gl_Position = vec4(0, 0, -2, 1); return; } gl_Position = viewProjection * vec4(at, 1.); }`
export const DEPTH_FRAGMENT = 'precision highp float; layout(location = 0) out vec4 outColor; void main() { outColor = vec4(1); }'
/** What surfaces look like from close by. All of it is drawn by rules, in metres of the body itself, and fades before it gets finer than the picture. */
const FINELY = /* glsl */`
in vec4 vGrain; uniform highp sampler3D uSpecks;
/** The same as noise(), but looked up instead of worked out. It repeats after ${SPECKS} steps, which nobody sees. */
float speck(vec3 x) { vec3 i = floor(x), f = x - i; return textureLod(uSpecks, (i + f * f * (3. - 2. * f) + .5) / ${SPECKS}., 0.).r; }
/** A line of this width where \`d\` is nought. The picture cannot show less than a pixel: a finer line gets paler instead. */
float drawn(float d, float wide, float px) { return smoothstep(max(wide, px), max(wide, px) * .3, abs(d)) * min(1., 1.5 * wide / px); }
/** The normal of a surface that is \`high\` metres higher here than next to it. */
vec3 raised(vec3 n, vec3 at, float high) { vec3 a = dFdx(at), b = dFdy(at), u = cross(b, n), w = cross(n, a); float det = dot(a, u); return normalize(abs(det) * n - sign(det) * (dFdx(high) * u + dFdy(high) * w)); }
void worked(int stuff, vec3 n, vec3 v, float seed, float open, float roll, inout vec3 base, inout float gloss, inout float metal, inout vec3 glow, inout float high) {
  float px = length(fwidth(vBody)) * .75 + 1e-5, turns = length(fwidth(vNormal)) / px, near = smoothstep(FROM, .012, px);
  if (near <= 0.) return;
  vec3 b = vBody; vec2 q = vGrain.xy, room = abs(vGrain.zw); bool even = vGrain.z > 0., ends = vGrain.w > 0.; float edge = min(even ? room.x - abs(q.x) : 9., ends ? room.y - abs(q.y) : 9.), small = min(room.x, room.y), wear = 0., relief = smoothstep(.0032, .0012, px);
  // Blocks have their edges cut off at an angle. There the normal turns quickly, and there everybody bumps into things.
  float rubbed = even ? smoothstep(15., 40., turns) : 0., rough = speck(b * 21. + seed * 9.);
  if (stuff == ${STUFF.painted}) {
    float deep = clamp(small * .3, .012, .045), sheet = even && ends ? smoothstep(.04, .05, small) * (1. - rubbed) : 0., seam = drawn(edge - deep, .0035, px) * sheet, bolt = smoothstep(.0085 + px * .5, .0055, length(abs(q) - room + deep * 1.75)) * step(.065, small) * sheet * min(1., .009 / px);
    float streak = speck(vec3(b.x * 24., b.y * 3.2, b.z * 24.) + seed * 5.), chip = smoothstep(.6, .78, rough * .66 + rubbed * .4 + (edge < 1. ? smoothstep(.012, 0., edge) * .15 : 0.));
    base *= mix(1., .82 + .3 * streak, near) * (1. - .6 * seam * near); wear = chip * near; base = mix(base, vec3(.36, .375, .4), wear * .75); base = mix(base, base * .55 + .045, bolt * .75 * near); metal = max(metal, wear * .7); gloss = mix(gloss * mix(1., .7 + .5 * streak, near), .6, wear);
    high = (bolt * .0022 - seam * .0024 - chip * .0006) * relief;
  } else if (stuff == ${STUFF.bare}) {
    float line = speck(vec3(b.x * 150., b.y * 11., b.z * 150.) + seed), stain = speck(b * 13. + 4.); line = mix(line, .8, .8 * smoothstep(.4, .7, 1. - base.b / max(.01, base.r))); base *= mix(1., (.74 + .34 * line) * (.78 + .4 * stain), near); base = mix(base, base * 1.5 + .04, max(rubbed, edge < 1. ? smoothstep(.007, .001, edge) * .6 : 0.) * near); gloss *= mix(1., .68 + .45 * stain, near);
  } else if (stuff == ${STUFF.woven}) {
    float fold = speck(vec3(q.x * 17., q.y * 3.1, seed * 13.)), thread = sin(q.x * 820.) * sin(q.y * 820.) * smoothstep(.0028, .0009, px), hem = even && ends ? drawn(edge - .012, .0025, px) : 0.; base *= mix(1., (.78 + .36 * fold + .1 * thread) * (1. - .35 * hem), near); high = fold * .016 - hem * .001 * relief;
  } else if (stuff == ${STUFF.leather}) {
    float stitch = even && ends ? drawn(edge - .011, .0022, px) * step(.45, fract((room.x - abs(q.x) < room.y - abs(q.y) ? q.y : q.x) * 55.)) : 0.; base *= mix(1., .72 + .5 * rough, near); base += .08 * stitch * near; high = rough * .003; gloss *= .7 + .5 * rough;
  } else if (stuff == ${STUFF.skin}) {
    float spot = speck(b * 15. + seed * 3.), wide = speck(b * 5.2 + spot * .7), vein = smoothstep(.05, .0, abs(speck(b * 7.4 + spot * 1.1 + 5.) - .5)); base *= mix(1., (.62 + .4 * wide + .34 * spot) * (1. - .22 * vein), near); glow *= mix(1., (.66 + .44 * wide + .3 * spot) * (1. - .3 * vein), near); high = wide * .012 + spot * .005;
  } else if (stuff == ${STUFF.chitin}) {
    // It grows ring by ring and is full of small pits.
    vec3 cell = b * 40.; float ring = sin(q.y * 74. + rough * 3.4), some = hash3(floor(cell) + 7.), pit = smoothstep(.36, .16, length(fract(cell) - .5 + (some - .75) * vec3(.5, -.4, .3))) * step(.5, some) * smoothstep(.0075, .003, px); wear = max(rubbed, edge < 1. ? smoothstep(.014, .001, edge) * .7 : 0.) * near;
    base *= mix(1., (.78 + .34 * rough) * (.9 + .1 * ring) * (1. - .34 * pit), near); base = mix(base, base * 1.6 + vec3(.05, .04, .028), wear * .5); high = (ring * .0011 - pit * .0024) * relief; gloss *= 1. - .3 * pit;
  } else if (stuff == ${STUFF.crystal}) {
    // Planes within it light up as one walks past.
    float inside = speck(b * 9. + v * 1.9 + seed * 4.), flaw = smoothstep(.06, .01, abs(speck(b * 6.4 - v * 1.1 + 8.) - .52)), rim = edge < 1. ? smoothstep(.009 + px, 0., edge) : 0.; base *= mix(1., .6 + .6 * inside, near); glow *= mix(1., .45 + 1.05 * inside, near); glow += base * (flaw * .3 + rim * .5) * near; high = flaw * .001;
  } else if (stuff == ${STUFF.stone} || stuff == ${STUFF.seared}) {
    float wide = speck(b * 6.1 + seed * 3.), fine = speck(b * 34.), crack = smoothstep(.04, .008, abs(speck(b * 4.1 + b.yzx * vec3(1.9, 1.3, 2.3) + seed * 6. + 2.) + (rough - .5) * .3 + (fine - .5) * .06 - .47)) * smoothstep(.26, .5, wide); base *= mix(1., (.6 + .55 * wide) * (.8 + .4 * fine) * (1. - .62 * crack), near); wear = (edge < 1. ? smoothstep(.022, .002, edge) : rubbed) * (.35 + .5 * rough) * near; base = mix(base, base * 1.5 + .012, wear);
    high = wide * .016 + rough * .006 + (fine * .0022 - crack * .007) * smoothstep(.009, .003, px); gloss *= .55;
    // Lichen settles where rain falls on dark stone. In a seared one it is still burning below, here and there.
    float grown = smoothstep(.5, .64, speck(b * 5.3 + seed * 11.) + .14 * fine) * smoothstep(.25, .75, vNormal.y) * smoothstep(.3, .16, dot(base, vec3(.3, .5, .2))); base = mix(base, mix(vec3(.12, .102, .078), vec3(.21, .185, .145), fine), grown * .55 * near);
    if (stuff == ${STUFF.seared}) glow += vec3(1.05, .3, .045) * smoothstep(.45, 1., crack) * smoothstep(.42, .56, speck(b * 2.6 + seed * 5.)) * (.62 + .38 * sin(uTime * .8 + seed * 6. + b.y * 3.)) * near;
  } else if (stuff == ${STUFF.bone}) {
    float line = speck(vec3(q.x * 74., q.y * 7., 3.)), old = speck(b * 9. + seed); base *= mix(vec3(1), (.76 + .34 * line) * mix(vec3(.84, .74, .58), vec3(1.06), old), near); high = line * .0022 * relief;
  } else if (stuff == ${STUFF.wood}) {
    float ring = speck(vec3(q.x * 46., q.y * 3.2, seed * 3.)); base *= mix(1., .62 + .68 * ring, near); high = ring * .0036;
  } else if (stuff == ${STUFF.membrane}) {
    float along = q.y / max(.01, room.y), side = q.x / max(.01, room.x), vein = max(drawn((fract(side * 2.5 + along * .8) - .5) * room.x * .4, .0055, px), drawn((fract(along * 4. + side * .7) - .5) * room.y * .25, .0035, px) * .7); base = mix(base, base * .3, vein * .8 * near); glow *= 1. - .8 * vein * near; high = vein * .003 * relief;
  } else if (stuff == ${STUFF.rubber}) {
    bool face = ends && room.x > room.y * 1.9; float lug = face ? smoothstep(.3, .42, abs(fract(q.x / max(.01, room.x) * 9. + sign(q.y) * .25) - .5)) : smoothstep(.36, .46, abs(fract(q.y * 26.) - .5)); base *= mix(1., (.62 + .6 * rough) * (1. - .55 * lug), near); high = -lug * (face ? .014 : .003);
  } else if (stuff == ${STUFF.track}) {
    if (ends) { float link = fract(q.x / ${LINK} + roll), gap = smoothstep(.1, .03, min(link, 1. - link)), bar = smoothstep(.15, .1, abs(link - .5)); base *= mix(1., (.7 + .5 * rough) * (1. - .75 * gap), near); base = mix(base, vec3(.3, .29, .28), bar * .55 * near); high = bar * .014 - gap * .02; metal = mix(metal, .5, near); gloss = .42; }
    else base *= mix(1., .7 + .5 * rough, near);
  } else if (stuff == ${STUFF.light}) {
    float frame = edge < 1. ? smoothstep(0., .006 + px, edge) : 1.; glow *= mix(1., (.22 + .78 * frame) * (.75 + .35 * max(0., dot(n, v))), near); base *= mix(1., frame, near);
  }
  high *= near;
}
`
const SEEN = 'in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vBody; flat in vec4 vLook; flat in vec4 vState;\n'
const fragment = (fine: boolean, from = '') => LIGHT + SEEN + (fine ? `#define FROM ${from}\n` + FINELY : '') + /* glsl */`
// One by the way at which the simplest figures begin, and very large for those themselves.
uniform float uFar;
#ifdef PROJECTED
uniform float uScan;
const int PALE = PROJECTED;
#else
const int PALE = -1;
#endif
bool has(float bits, float bit) { return mod(floor(bits / bit), 2.) > .5; }
void main() {
  int kind = int(mod(vLook.x, 16.) + .5), stuff = int(mod(vLook.x / 16. + .01, ${DYED}.)), side = int(vLook.z + .5); float gloss = vLook.y, open = vColor.a, seed = vLook.w, gone = vState.z, bits = gone > 0. ? 0. : vState.y;
  vec3 team = uTeams[side], tone = uTones[side], base = real(vColor.rgb), n = normalize(vNormal), v = normalize(uEye - vWorld), glow = vec3(0); float metal = 0.;
  if (kind == ${TEAM}) base *= team;
  else if (kind == ${METAL}) metal = .85;
  else if (kind == ${CLOTH}) { base *= mix(vec3(1), team, .93) * .87; gloss = .12; }
  else if (kind == ${LAMP}) { glow = base * 2.6; base *= .3; }
  else if (kind == ${TONE}) { glow = base * tone * 2.8; base *= tone * .3; }
  else if (kind == ${GEM}) { float edge = pow(1. - max(0., dot(n, v)), 2.); base = mix(base, base * tone * 1.6, .45); glow = base * (.35 + .5 * edge + .25 * sin(uTime * 1.7 + seed * 6. + vBody.y * 3.)); gloss = .92; }
  else if (kind == ${EMBER}) { float s = noise(vBody * 5. + vec3(0, -uTime * .5, seed * 9.)); vec3 hot = mix(base * .5, base * 2.8 + vec3(.5, .2, 0), smoothstep(.25, .8, s)); glow = hot; base *= .15; }
  else if (kind == ${FLESH}) { float thin = pow(1. - max(0., dot(n, v)), 1.5); glow = base * thin * .35; }
  // A thing of chitin shimmers when one looks along it. Whatever is thin lets the sun through.
  if (stuff == ${STUFF.chitin}) { float nv = max(0., dot(n, v)); base += dot(base, vec3(.33)) * (.5 + .5 * cos(6.283 * (nv * .9 + vec3(.05, .36, .66)))) * pow(1. - nv, 1.6) * .75; gloss = max(gloss, .5); }
  else if (stuff == ${STUFF.membrane}) { glow += base * (.1 + .5 * max(0., -dot(n, uSunWay))); gloss = .7; }
  else if (stuff == ${STUFF.woven}) gloss = .05;
  // A commemorative paint that somebody has earned.
  vec4 dye = uDyes[side]; if (vLook.x >= ${16 * DYED}. && dye.a > 0.) base = mix(base, dye.rgb * (.86 + .3 * smoothstep(0., .5, dot(base, vec3(.3, .5, .2)))), dye.a);
  // Dust and shade gather wherever the sky does not reach.
  base *= mix(.58, 1., smoothstep(.16, .72, open));
  #ifdef FINE
  float high = 0.; vec3 whole = n; worked(stuff, n, v, seed, open, fract(bits), base, gloss, metal, glow, high); n = raised(n, vWorld, high);
  #endif
  if (gone > 0. && side != PALE) {
    // Whoever has fallen is grey at once, all of him, and shines no more: his colours belong to the living.
    float l = sqrt(dot(base + glow * .12, vec3(.3, .5, .2))); base = mix(vec3(.03, .032, .037), vec3(.17, .172, .182) * (1. - .45 * clamp(vState.x - 1., 0., 1.)), clamp(l * 1.15, 0., 1.)) * (.72 + .5 * noise(vWorld * 5.)); glow = vec3(0); metal = 0.; gloss = .06; team = vec3(.1); tone = vec3(0);
    float end = vState.x - 2.; if (end > 0. && noise(vWorld * 9. + seed * 7.) < end * 1.15 - .08) discard;
  }
  // Red light on white armour is pink. Whatever is pale gets stained instead, like paint, and only dark bodies are lit in the colour of their side.
  vec3 stain = gone > 0. ? vec3(0) : log(max(team, vec3(.02)));
  // From afar somebody's colours count more than his buttons. That grows with the way, so nobody changes at once when a simpler figure takes over.
  float away = clamp(length(vWorld - uEye) * uFar * 2.6 - 1.8, 0., uFar > 1. ? 1. : .8);
  if (gone <= 0. && kind != ${TEAM}) { float pale = smoothstep(.12, .42, dot(base, vec3(.3, .5, .2))); base = mix(base, base * .35 + team * .4, away * .32 * (1. - pale)) * exp(stain * .09 * away * pale); }
  if (has(bits, 256.)) glow += tone * .1 * pow(1. - max(0., dot(n, v)), 2.);
  float shade = shaded(vWorld, n); vec3 c = lit(base, n, v, vWorld, open, gloss, metal, shade);
  // A thin light along the outline keeps people apart in a crowd.
  float rim = pow(1. - max(0., dot(n, v)), 3.), apart = .3 + .4 * away;
  #ifdef FINE
  rim = pow(1. - max(0., dot(whole, v)), 3.);
  // Close by there is no crowd to keep apart, and dark metal should not look red-hot.
  apart *= mix(.32, 1., smoothstep(.006, .022, length(vWorld - uEye) * .0009));
  #endif
  float edge = rim * apart * open, pale = min(1., dot(c, vec3(.3, .5, .2)) * 1.5); c = c * exp(stain * edge * .8 * pale) + mix(vec3(.35), team * 2.6, .75) * edge * (1. - .75 * pale);
  c += glow * open;
  if (bits >= 1.) {
    // What has happened to somebody is a hint on him. The colour of his side stays the first thing one reads. It covers what lies below: light added to red or blue would be pink.
    float feet = smoothstep(1.1, .1, vWorld.y - vState.w), light = dot(c, vec3(.3, .5, .2));
    if (has(bits, ${BURNING}.)) { float s = smoothstep(.66, .92, noise(vBody * 6. - vec3(0, uTime * 4., 0))) * (.35 + .65 * feet); c = c * (.84 - .2 * feet) * (1. - min(1., s * 2.4)) + vec3(2.6, .85, .12) * s; }
    if (has(bits, ${POISONED}.)) { float s = noise(vec3(vBody.x * 11., vBody.y * 5. + uTime * .8, vBody.z * 11.) + seed * 7.); c = mix(c, c * vec3(.62, .58, .42) + vec3(.014, .012, .003), .6 * feet); c = mix(c, vec3(.33, .27, .09) * (.4 + light), smoothstep(.74, .82, s) * (.35 + .5 * feet)); }
    if (has(bits, ${TURNED}.)) { float s = step(.86, fract(vWorld.y * 2.6 - uTime * 1.1)) * (1. - smoothstep(.5, .9, n.y)); c = mix(c, vec3(.24, .14, .5), min(1., s * .85 + rim * .7)); }
    if (has(bits, ${MARKED}.)) c = mix(c, vec3(1., .36, .1), min(1., rim * (.95 + .4 * sin(uTime * 6.))));
    if (has(bits, ${FROZEN}.)) { float s = noise(vBody * 9. + seed * 5.) + .2 * smoothstep(.1, .9, n.y) + .25 * rim - (kind == ${TEAM} || kind == ${CLOTH} ? .17 : 0.); c = mix(c * vec3(.8, .85, .98), vec3(.44, .5, .68) * (light + .3), .92 * smoothstep(.62, .7, s)); }
  }
  if (gone <= 0.) c = mix(c, vec3(1.25, 1.17, 1.05), vState.x * .2);
  else if (side == PALE) { float s = hash3(floor(vBody * 16.) + seed), cut = gone * 1.35 - 1.1; if (s < cut) discard; c = mix(c, tone * 3.4, smoothstep(cut + .3, cut, s)); }
  #ifdef PROJECTED
  // An order from long ago, played back once more: the same figure, paler, with lines running through it and light along its edge.
  if (side == PROJECTED) {
    float lines = mod(floor(gl_FragCoord.y * uScan + uTime * 9.), 3.), thin = pow(1. - max(0., dot(n, v)), 1.6); if (lines < .5 && hash2(floor(gl_FragCoord.xy) + 3.) > .34 + thin) discard;
    float grey = dot(c, vec3(.3, .5, .2)); vec3 pale = vec3(.62, .78, .95); c = mix(c, (vec3(grey) * .75 + .05) * mix(pale, vec3(1), .3), kind == ${TEAM} || kind == ${CLOTH} ? .22 : .58); c *= lines < 1.5 ? .86 : 1.08; c += pale * thin * .5 + team * thin * .5;
  }
  #endif
  if (has(bits, ${UNSEEN}.)) { float s = hash2(floor(gl_FragCoord.xy) + floor(uTime * 24.)); if (s > .2 + rim * .75) discard; c = tone * (rim * 1.7 + .12) + uSkyColor * .15; }
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`

/** From how many metres on a small soldier is drawn as the simplest of the three figures. */
const SIMPLEST = 46
/** One round of motions of one kind of unit, as it lies in the texture. */
interface Tape { model: Model; base: number; top: number; clips: Partial<Record<ClipName, readonly [row: number, frames: number, loop: boolean]>>; lods: { mesh: Mesh; a: Float32Array; b: Float32Array; c: Float32Array; many: number }[]; way: number; tall: number }

const half = new Float32Array(1), bitsOf = new Uint32Array(half.buffer)
function toHalf(v: number) {
  half[0] = v; const b = bitsOf[0], sign = b >>> 16 & 0x8000, e = (b >>> 23 & 255) - 112, m = b >>> 13 & 1023
  return e <= 0 ? sign : e >= 31 ? sign | 0x7bff : sign | e << 10 | m
}
type Outline = Pick<ReturnType<Forge['finish']>, 'position' | 'meta' | 'index'>
/** All a shadow needs: corners in the same place that move together are one, whatever they look like. That leaves a third of them. */
function outlined({ position, meta, index }: Outline): Outline {
  const many = position.length / 3, size = 1 << Math.ceil(Math.log2(many * 2)), table = new Int32Array(size).fill(-1), at = new Uint32Array(many), kept: number[] = [], place = new Int32Array(position.buffer, position.byteOffset, position.length)
  const joint = (k: number) => meta[k * 4] | meta[k * 4 + 1] >> 4 << 8 | meta[k * 4 + 3] << 16
  for (let k = 0; k < many; k++) {
    const x = place[k * 3], y = place[k * 3 + 1], z = place[k * 3 + 2], own = joint(k); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(own, 2654435761); h = (h ^ h >>> 15) & size - 1
    for (let n = table[h]; n >= 0; n = table[h = h + 1 & size - 1]) { const o = kept[n]; if (place[o * 3] === x && place[o * 3 + 1] === y && place[o * 3 + 2] === z && joint(o) === own) break }
    if (table[h] < 0) { table[h] = kept.length; kept.push(k) } at[k] = table[h]
  }
  const spots = new Float32Array(kept.length * 3), joints = new Uint8Array(kept.length * 4)
  kept.forEach((k, n) => { spots.set(position.subarray(k * 3, k * 3 + 3), n * 3); joints.set(meta.subarray(k * 4, k * 4 + 4), n * 4) })
  return { position: spots, meta: joints, index: index.map(k => at[k]) }
}
/** Room for some more numbers at the end of a list. */
function longer<T extends Float32Array | Int8Array | Uint8Array | Int16Array>(list: T, by: number): T { const out = new (list.constructor as new (size: number) => T)(list.length + by); out.set(list); return out }
/** Every mesh holds two figures, the one the camera sees and a plainer one that throws its shadow. Each of the two passes leaves the other one out. */
class Either extends MultiMaterial {
  constructor(name: string, scene: Scene, material: Material, shade: boolean) { super(name, scene); this.subMaterials = shade ? [null, material] : [material, null] }
  override dispose(effect?: boolean, textures?: boolean) { super.dispose(effect, textures, true) }
}
export class Troops {
  private readonly tapes: (Tape | undefined)[] = []
  private moves!: Float32Array
  private readonly material: ShaderMaterial; private readonly farMaterial: ShaderMaterial; private readonly shade: ShaderMaterial | null
  /** What the meshes wear for the camera, near and far, and for the shadow map. */
  private readonly worn: readonly Material[]; readonly depth: Material | null
  readonly meshes: Mesh[] = []
  // ---- what the picture remembers about everybody
  private readonly gen = new Int32Array(CAPACITY).fill(-1); private readonly yaw = new Float32Array(CAPACITY); private readonly look = new Float32Array(CAPACITY); private readonly pitch = new Float32Array(CAPACITY)
  private readonly phase = new Float32Array(CAPACITY); private readonly clip = new Uint8Array(CAPACITY); private readonly since = new Float32Array(CAPACITY); private readonly before = new Float32Array(CAPACITY); private readonly over = new Float32Array(CAPACITY)
  private readonly root = new Float32Array(CAPACITY * 4); private readonly deadAt = new Float32Array(CAPACITY); private readonly sunk = new Float32Array(CAPACITY); private readonly bow = new Float32Array(CAPACITY * 2)
  /** Strength and state at the last look, and when the last hard blow landed. */
  private readonly had = new Float32Array(CAPACITY); private readonly did = new Uint8Array(CAPACITY); private readonly struckAt = new Float32Array(CAPACITY).fill(-9); private seenAt = 0
  /** How low a flier that was shot down has come, and whether it has hit the ground. */
  private readonly low = new Float32Array(CAPACITY); private readonly crashed = new Uint8Array(CAPACITY)
  /** How far a track has run, in shares of one link. */
  private readonly rolled = new Float32Array(CAPACITY)
  /** Rows, weights and turns of the last frame: what `spot` needs to find a point of somebody's body again. */
  private readonly now = new Float32Array(CAPACITY * SLOTS)
  /** How far everybody leans and how fast that changes; the speed he is used to; his last shot and his last wince; where somebody idle is looking. */
  private readonly tilt = new Float32Array(CAPACITY * 4); private readonly pace = new Float32Array(CAPACITY * 2); private readonly shotAt = new Float32Array(CAPACITY); private readonly winceAt = new Float32Array(CAPACITY); private readonly gaze = new Float32Array(CAPACITY)
  /** The blow for which somebody has planted his feet, and whether he still does; seconds since the battle was won. */
  private readonly blowAt = new Float32Array(CAPACITY); private readonly rooted = new Uint8Array(CAPACITY); private glad = 0
  /** Traces of the fallen. The rules clear small ones away after a few seconds and need the place for somebody else, so the picture keeps them itself. */
  private readonly remains = new Float32Array(REMAINS * 24); private readonly kindOf = new Int16Array(REMAINS).fill(-1); private readonly fellAt = new Float32Array(REMAINS); private readonly goneAt = new Float32Array(REMAINS); private readonly covers = new Uint8Array(REMAINS); private readonly placeOf = new Int16Array(CAPACITY).fill(-1); private readonly whose = new Int16Array(REMAINS).fill(-1); private nextTrace = 0
  private readonly fine: boolean
  /** How far the finer figures reach. Triangles of a pixel or two are what costs the card most, and nobody sees them. */
  private readonly reach: number; private detail = 0
  seen = 0
  /** From far away people are drawn a little larger than life. */
  grow = 1
  /** Only what costs next to nothing: nobody can be seen before `fill` has run to its end. `projected` is the side that is only a picture of old orders, if any. */
  constructor(private readonly scene: Scene, light: Light, private readonly battle: Battle, private readonly types: readonly number[], shadows: boolean, private readonly projected = -1) {
    const extras: { uniforms: string[]; defines: string[] } = projected < 0 ? { uniforms: ['uMovesSize', 'uFar'], defines: [] } : { uniforms: ['uMovesSize', 'uFar', 'uScan'], defines: ['PROJECTED ' + projected] }
    // The simplest picture does without everything that can only be seen from close by.
    const fine = this.fine = light.quality > 0; this.reach = [1, .7, .7, .85][light.quality]
    this.material = light.material(scene, 'troops', VERTEX, fragment(fine, light.quality > 2 ? '.036' : '.026'), { attributes: ['normal', 'color', 'meta', 'extra', 'trait', ...fine ? ['grain'] : []], samplers: ['uMoves', ...fine ? ['uSpecks'] : []], ...extras, defines: [...extras.defines, ...fine ? ['FINE'] : []] })
    if (fine) {
      specks ??= Uint8Array.from({ length: SPECKS ** 3 }, () => Math.random() * 256)
      const texture = new RawTexture3D(specks, SPECKS, SPECKS, SPECKS, Constants.TEXTUREFORMAT_RED, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); texture.wrapU = texture.wrapV = texture.wrapR = Constants.TEXTURE_WRAP_ADDRESSMODE; this.material.setTexture('uSpecks', texture)
    }
    this.farMaterial = light.material(scene, 'troops far', VERTEX, fragment(false), { attributes: ['normal', 'color', 'meta', 'extra', 'trait'], samplers: ['uMoves'], ...extras })
    const shade = this.shade = shadows ? light.material(scene, 'troops shade', DEPTH, DEPTH_FRAGMENT, { attributes: ['meta', 'extra', 'trait'], uniforms: ['uMovesSize'], samplers: ['uMoves'], lit: false }) : null
    this.worn = [this.material, this.farMaterial].map(material => shade ? new Either(material.name, scene, material, false) : material); this.depth = shade && new Either(shade.name, scene, shade, true)
    this.farMaterial.setFloat('uFar', 1e4)
  }
  /** Prepares one kind of unit with every step, so that whoever opens a battle can draw something in between. All of them turn up together, after the last step. */
  *fill(): Generator<void> {
    // Shelves, as many motions side by side as fit.
    let x = 0, y = 0, tall = 0
    const placed = this.types.map(type => ({ type, model: MODELS[UNITS[type].id] })).filter(entry => entry.model).map(({ type, model }) => {
      const { rig } = model, frames = Object.values(rig.clips).reduce((sum, clip) => sum + clip.frames + 1, 0)
      if ((x + rig.bones) * 2 > WIDE) { x = 0; y += tall; tall = 0 }
      const at = { type, model, x, y }; x += rig.bones; tall = Math.max(tall, frames); return at
    }), rows = Math.max(1, y + tall), moves = this.moves = new Float32Array(WIDE * rows * 4), halves = new Uint16Array(moves.length), ready: [type: number, tape: Tape][] = []
    for (const { type, model, x: base, y: top } of placed) { ready.push([type, this.record(type, model, base, top, moves, halves)]); yield }
    const texture = new RawTexture(halves, WIDE, rows, Constants.TEXTUREFORMAT_RGBA, this.scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT)
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    for (const material of [this.material, this.farMaterial, this.shade]) material?.setTexture('uMoves', texture).setVector2('uMovesSize', new Vector2(WIDE, rows))
    for (const [type, tape] of ready) this.tapes[type] = tape
  }
  private record(type: number, model: Model, base: number, top: number, moves: Float32Array, halves: Uint16Array): Tape {
    const { rig } = model, clips: Tape['clips'] = {}
    let row = top
    const last = new Float32Array(rig.bones * 4)
    for (const [name, clip] of Object.entries(rig.clips) as [ClipName, NonNullable<(typeof rig.clips)[ClipName]>][]) {
      clips[name] = [row, clip.frames, clip.loop]
      for (let k = 0; k <= clip.frames; k++, row++) {
        const pose = clip.at(clip.loop ? k % clip.frames / clip.frames : clip.frames < 2 ? 0 : k / clip.frames), h: Quat = pose.turned(0), hp: Vec = [pose.p[0], pose.p[1], pose.p[2]], back: Quat = [-h[0], -h[1], -h[2], h[3]]
        for (let b = 0; b < rig.bones; b++) {
          let q = pose.turned(b), p: Vec = [pose.p[b * 3], pose.p[b * 3 + 1], pose.p[b * 3 + 2]]
          if (rig.upper >> b & 1) { q = times(back, q); p = spun(back, [p[0] - hp[0], p[1] - hp[1], p[2] - hp[2]]) }
          // The same turn can be written down in two ways; frames next to each other have to agree on one.
          if (q[0] * last[b * 4] + q[1] * last[b * 4 + 1] + q[2] * last[b * 4 + 2] + q[3] * last[b * 4 + 3] < 0) q = [-q[0], -q[1], -q[2], -q[3]]
          last.set(q, b * 4); const at = (row * WIDE + (base + b) * 2) * 4; moves.set(q, at); moves.set(p, at + 4)
          for (let j = at; j < at + 7; j++) halves[j] = toHalf(moves[j])
        }
      }
    }
    const rest = rig.clips.idle!.at(0), engine = this.scene.getEngine(), room = UNITS[type].giant ? 24 : UNITS[type].mass > 4 ? 160 : 620
    const forms = ([0, 1, 2] as const).map(far => {
      const f = new Forge(far); model.build(f); const form = f.finish((bone, px, py, pz) => rest.spot(bone, [px, py, pz])), { meta } = form
      for (let k = 0; k < meta.length; k += 4) { const up = rig.upper >> meta[k] & 1; meta[k + 1] += up * 16 + (rig.strikes >> (up ? 0 : meta[k]) & 1) * 32; meta[k] += base }
      return form
    })
    const lods = forms.map((form, far) => {
      // The sun looks at everybody from far away: for the shadow the next simpler figure will do. It lies behind the other one in the same buffers.
      const mesh = new Mesh(UNITS[type].id + ' ' + far, this.scene), own = form.position.length / 3, under = this.shade ? outlined(forms[Math.min(2, far + 1)]) : null, more = under ? under.position.length / 3 : 0
      const position = longer(form.position, more * 3), meta = longer(form.meta, more * 4), index = new Uint32Array(form.index.length + (under?.index.length ?? 0)); index.set(form.index)
      if (under) { position.set(under.position, own * 3); meta.set(under.meta, own * 4); under.index.forEach((k, n) => { index[form.index.length + n] = own + k }) }
      mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3))
      mesh.setVerticesBuffer(new VertexBuffer(engine, longer(form.normal, more * 4), 'normal', { updatable: false, stride: 4, size: 4, type: VertexBuffer.BYTE, normalized: true, useBytes: true }))
      mesh.setVerticesBuffer(new VertexBuffer(engine, longer(form.color, more * 4), 'color', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: true, useBytes: true }))
      mesh.setVerticesBuffer(new VertexBuffer(engine, meta, 'meta', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: false, useBytes: true }))
      if (far < 2 && this.fine) mesh.setVerticesBuffer(new VertexBuffer(engine, longer(form.grain, more * 4), 'grain', { updatable: false, stride: 8, size: 4, type: VertexBuffer.SHORT, normalized: true, useBytes: true }))
      mesh.setIndices(index, own + more)
      if (under) { mesh.subMeshes = []; new SubMesh(0, 0, own, 0, form.index.length, mesh, undefined, false); new SubMesh(1, own, more, form.index.length, under.index.length, mesh, undefined, false) }
      mesh.material = this.worn[far > 1 ? 1 : 0]; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
      const many = far ? room * 2 : room, a = new Float32Array(many * 16), b = new Float32Array(many * 4), c = new Float32Array(many * 4)
      lasting(mesh, () => ({ matrix: a, extra: b, trait: c })); mesh.thinInstanceCount = 0; mesh.setEnabled(false)
      this.meshes.push(mesh)
      return { mesh, a, b, c, many: 0 }
    })
    const { rig: { size, middle } } = model
    return { model, base, top, clips, lods, way: LEAVING[model.leaving], tall: Math.max(HEIGHT[type], middle * size * 1.3) }
  }
  modelOf(type: number) { return this.tapes[type]?.model }
  /** Lines through a projection are as wide as the screen shows them, whatever its sharpness. */
  set sharpness(ratio: number) { if (this.projected >= 0) for (const material of [this.material, this.farMaterial]) material.setFloat('uScan', .8 / Math.max(.5, ratio)) }

  /** Decides for everybody what he is doing right now, and hands it to the graphics card. `share` is how far we are between the last step and the next one. */
  draw(view: Matrix, eye: { x: number; y: number; z: number }, share: number, dt: number, detail: number) {
    const { battle: { crowd, time: at }, tapes } = this, t = at - (1 - share) / 30, m = view.m, spent = this.now
    for (const tape of tapes) if (tape) for (const lod of tape.lods) lod.many = 0
    this.seen = 0; if (detail !== this.detail) { this.detail = detail; this.material.setFloat('uFar', 1 / (SIMPLEST * detail * this.reach)) }
    const { winner } = this.battle, over = winner === 0 || winner === 1
    this.glad = over ? this.glad + Math.min(.1, dt) * 2 : 0
    const steps = Math.max(1, (at - this.seenAt) * 15), before = this.seenAt - .001; this.seenAt = at
    for (let i = 0; i < crowd.top; i++) {
      const life = crowd.alive[i]
      if (!life) { this.gen[i] = -1; this.part(i); continue }
      const type = crowd.type[i], tape = tapes[type]
      if (!tape) continue
      const { rig } = tape.model, air = IS_AIR[type] === 1, fresh = this.gen[i] !== crowd.gen[i]
      let act = crowd.act[i], z = crowd.pz[i] + (crowd.z[i] - crowd.pz[i]) * share
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * share, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * share, vx = over ? 0 : (crowd.x[i] - crowd.px[i]) * 30, vy = over ? 0 : (crowd.y[i] - crowd.py[i]) * 30, speed = hyp(vx, vy)
      // For the rules a flier climbs back to its height after every blow, even a dead one. Here it stays where it has crashed.
      if (life === LIVING || !air) { this.crashed[i] = 0; this.low[i] = z }
      else { if (fresh) { this.crashed[i] = 0; this.low[i] = act === DOWN ? 0 : z } if (act === DOWN || crowd.z[i] <= 0) this.crashed[i] = 1; if (this.crashed[i]) { act = DOWN; z = Math.min(z, this.low[i]) } this.low[i] = z }
      // Who gets up again or is thrown about leaves no trace behind.
      if (this.placeOf[i] >= 0) { if (!fresh && life === FALLEN && act === DOWN) continue; if (!fresh) this.kindOf[this.placeOf[i]] = -1; this.part(i) }
      if (fresh) { this.gen[i] = crowd.gen[i]; this.yaw[i] = crowd.heading[i]; this.look[i] = crowd.face[i]; this.pitch[i] = 0; this.phase[i] = (i * .618) % 1; this.clip[i] = 0; this.since[i] = -9; this.over[i] = 0; this.deadAt[i] = life === FALLEN ? t - 3 : 0; this.sunk[i] = 0; this.bow[i * 2] = this.bow[i * 2 + 1] = 0; this.root[i * 4 + 3] = 0; this.had[i] = crowd.hp[i]; this.did[i] = act; this.struckAt[i] = this.winceAt[i] = -9; this.shotAt[i] = crowd.firedAt[i]; this.gaze[i] = this.rooted[i] = 0; this.tilt.fill(0, i * 4, i * 4 + 4); this.pace[i * 2] = vx; this.pace[i * 2 + 1] = vy }
      if (life === FALLEN && !this.deadAt[i]) this.deadAt[i] = t
      if (life === LIVING) this.deadAt[i] = this.sunk[i] = 0
      // Only a single hard blow lights somebody up. Acid, fire and hails of bullets hurt all the time, he would never get his colours back. Ground that hurts gives nobody a push.
      const lost = this.had[i] - crowd.hp[i]
      if (life === LIVING && t - this.struckAt[i] > APART && (lost >= crowd.max[i] / 8 * steps && crowd.joltAt[i] > before || act !== this.did[i] && (act === FLY || act === STUN))) this.struckAt[i] = t
      this.had[i] = crowd.hp[i]; this.did[i] = act
      // ---- which way legs and shoulders point
      const fighting = !over && (crowd.swing[i] > 0 || t - crowd.firedAt[i] < .6 || crowd.aiming[i] > 0), wheeled = UNITS[type].frame === 'roller' || UNITS[type].frame === 'crawler'
      const turnTo = (list: Float32Array, to: number, rate: number) => { let d = to - list[i]; d -= Math.round(d / 6.28319) * 6.28319; list[i] += d * Math.min(1, dt * rate) }
      const goal = wheeled && fighting && speed < 1.2 ? crowd.face[i] : crowd.heading[i]
      if (life === LIVING) { turnTo(this.yaw, goal, UNITS[type].mass > 6 ? 7 : 13); turnTo(this.look, crowd.face[i], 15) }
      let yaw = this.yaw[i], twist = this.look[i] - yaw, back = 1
      twist -= Math.round(twist / 6.28319) * 6.28319
      const reach = UNITS[type].frame === 'tank' ? 3.2 : wheeled ? .75 : 1.25
      // Who fires backwards while he retreats walks backwards.
      if (Math.abs(twist) > 1.85 && reach < 3 && !wheeled) { yaw += Math.PI; twist -= Math.sign(twist) * Math.PI; back = -1 }
      // ---- what the legs are doing
      const { clips } = tape, giant = rig.size > 2
      let name: ClipName = 'idle', when = this.phase[i], still = false, timed = false
      if (life === FALLEN) { name = act === FLY || act === PLUNGE ? 'air' : 'lie' }
      else if (act === FLY || act === HELD || act === PLUNGE) name = 'air'
      else if (act === DOWN) name = 'lie'
      else if (act === RISE || act === LEAP) { name = act === RISE ? 'rise' : 'leap'; when = Math.min(1, (t - crowd.actAt[i]) / Math.max(.1, crowd.actFor[i])); timed = true }
      else if (act === STUN) name = 'stun'
      else if (crowd.dug[i] > .5 && clips.brace) name = 'brace'
      else if (crowd.guardMax[i] > 0 && fighting && speed < .5 && clips.brace) name = 'brace'
      else if (act === RUSH) name = clips.rush ? 'rush' : 'walk'
      else if (speed > .35 && !air) name = 'walk'
      if (crowd.frozen[i] > t) still = true
      // The winners are glad, one a little sooner than the next.
      if (over && crowd.side[i] === winner && life === LIVING && !still && clips.cheer && (name === 'idle' || name === 'brace')) { const since = this.glad - (i * .618 % 1) * .7; if (since > 0) { name = 'cheer'; when = since * (giant ? .75 : 1.15) % 1; timed = true } }
      // Whoever has nothing to do looks about, and now and then does something of his own.
      const bored = name === 'idle' && life === LIVING && !fighting && !still && !air && crowd.foe[i] < 0
      if (bored && clips.fidget) { const u = ((t + i * 1.37) % (8 + i % 5)) / (giant ? 3.6 : 2.4); if (u < 1) { name = 'fidget'; when = u; timed = true } }
      const sight = bored && !timed ? Math.sin(Math.floor(t * .31 + i * .618) * 12.99 + i * 7.7) * (UNITS[type].frame === 'tank' ? .8 : .32) : 0
      this.gaze[i] += (sight - this.gaze[i]) * Math.min(1, dt * (bored ? 1.8 : 9))
      twist = Math.max(-reach, Math.min(reach, twist + this.gaze[i]))
      if (!still) {
        // Wings have to work harder on the way up.
        const climb = air && life === LIVING ? 1 + Math.max(-.4, Math.min(1.1, (crowd.z[i] - crowd.pz[i]) * 6.6)) : 1
        if (name === 'walk' || name === 'rush') this.phase[i] += back * speed * dt / rig.stride
        else if (!timed) this.phase[i] += dt * (name === 'air' ? air ? 1.4 : 1.25 : name === 'stun' ? .8 : air ? .95 * climb : .42)
        this.phase[i] -= Math.floor(this.phase[i])
        // Links that run faster than the eye can follow would only flicker.
        if (UNITS[type].frame === 'tank') { this.rolled[i] += back * Math.min(16, speed / LINK) * dt; this.rolled[i] -= Math.floor(this.rolled[i]) }
      }
      if (!timed) when = this.phase[i]
      // ---- what the arms are doing
      let c = 0, weight = 0, blow = 0, quick = .17
      const arm = ARMS[MAIN_ARM[type][battle_drill(this.battle, crowd.side[i], type)]], begun = crowd.swingAt[i], lands = crowd.strikeAt[i], melee = arm.kind === 'swing', kicks = (rig.clips.hit?.frames ?? 99) < 13
      if (life === LIVING && !still && !over && act !== FLY && act !== DOWN && act !== HELD && act !== LEAP && act !== STUN && act !== RISE) {
        const cast = clips.cast, since = t - crowd.skillAt[i], shot = t - crowd.firedAt[i], hit = clips.hit2 && crowd.turn[i] & 1 ? clips.hit2 : clips.hit
        if (cast && crowd.skillAt[i] > 0 && since >= 0 && since < .62) { c = cast[0] + (STRIKE - .12 + since / .62 * (.67)) * cast[1]; weight = Math.min(1, (.62 - since) * 6); blow = crowd.skillAt[i] }
        else if (hit && !kicks && (crowd.swing[i] > 0 || t < lands + .42) && t >= begun && lands > 0) {
          const rest = Math.min(.55, Math.max(.24, arm.every * .4)), u = t < lands ? STRIKE * (t - begun) / Math.max(.05, lands - begun) : STRIKE + (1 - STRIKE) * (t - lands) / rest
          if (u < 1) { c = hit[0] + u * hit[1]; weight = Math.min(1, (1 - u) * 5) * Math.min(1, u * 12 + .2); blow = begun; quick = Math.min(.17, Math.max(.05, (lands - begun) * .6)) }
        } else if (hit && kicks && shot < .34 && shot >= 0) { c = hit[0] + shot / .34 * hit[1]; weight = 1; if (air) blow = -1 }
        else if (clips.load && shot >= .34 && shot < 3) { const u = (shot - .34) / Math.min(UNITS[type].frame === 'tank' ? 2.4 : 1.2, arm.every - .5 - (arm.wind ?? 0)); if (u < 1) { c = clips.load[0] + u * clips.load[1]; weight = 1 } }
        if (!weight && clips.aim && (fighting || crowd.foe[i] >= 0) && !melee) { c = clips.aim[0]; weight = 1 }
      }
      // Whoever stands plants his feet and puts his whole body into the blow. Whoever is on the move goes on walking, only hips, tail and claws join in.
      if (blow > 0 && blow !== this.blowAt[i]) { this.blowAt[i] = blow; this.rooted[i] = Number(speed < .5 && name === 'idle') }
      if (!blow || speed > 1.6) this.rooted[i] = 0
      const whole = this.rooted[i] > 0 && c > 0
      let part = blow && !whole ? rig.share : 0
      const own = clips[name] ?? clips.idle!, code = whole ? 20 : NAMES.indexOf(name) + 1, row = whole ? c : own[0] + (own[1] < 2 ? 0 : (own[2] ? when : Math.min(1, when)) * own[1])
      if (this.clip[i] !== code) { this.before[i] = this.clip[i] ? spent[i * SLOTS] : row; this.since[i] = t; this.clip[i] = code }
      const fade = name === 'air' || act === DOWN ? .1 : name === 'leap' ? .06 : whole ? quick : .17, mix = Math.max(0, 1 - (t - this.since[i]) / fade)
      const had = this.over[i], wish = weight
      this.over[i] = wish > had ? Math.min(wish, had + dt * 12) : Math.max(wish, had - dt * 6)
      if (!c && this.over[i] > .01) { c = spent[i * SLOTS + 4]; part = spent[i * SLOTS + 12] }
      weight = this.over[i]
      if (life === LIVING && fighting && !melee) { const far = hyp(crowd.aimX[i] - x, crowd.aimY[i] - y); this.pitch[i] += (Math.max(-.7, Math.min(.9, arm.kind === 'lob' ? rig.clips.brace ? 0 : .3 : Math.atan2(crowd.aimZ[i] - z - HEIGHT[type] * .7, Math.max(1, far)))) - this.pitch[i]) * Math.min(1, dt * 10) } else this.pitch[i] *= Math.max(0, 1 - dt * 5)
      if (!still) this.rock(i, rig.spring, vx, vy, t, dt, life === LIVING && (act === STAND || act === RUSH || act === STAGGER || act === STUN), lost, UNITS[type].mass > 6)
      // ---- how the whole body lies in space
      const cy = Math.cos(-yaw / 2), sy = Math.sin(-yaw / 2), size = rig.size * this.grow
      let qx = 0, qy = sy, qz = 0, qw = cy, up = z, px = x, py = y
      const lying = act === DOWN || life === FALLEN && act !== FLY && act !== PLUNGE, flying = act === FLY || act === HELD || act === PLUNGE
      if ((flying || lying || act === RISE) && !(air && act !== PLUNGE)) {
        let a: number, ax: number, az: number
        if (act === HELD) { a = Math.sin(t * 9 + i) * .35 + .5; ax = 0; az = 1 }
        else if (flying) { const s = hyp(crowd.kx[i] + vx, crowd.ky[i] + vy) || 1, dx = (crowd.kx[i] + vx) / s, dy = (crowd.ky[i] + vy) / s; ax = dy; az = -dx; a = crowd.whirl[i] * (t - crowd.actAt[i]) * 1.1 + .25; this.bow[i * 2] = ax; this.bow[i * 2 + 1] = az }
        else { ax = this.bow[i * 2]; az = this.bow[i * 2 + 1]; if (!ax && !az) { ax = Math.sin(i * 7.7); az = Math.cos(i * 7.7) } const over = rig.shell ? Math.PI * .92 : UNITS[type].frame === 'tank' ? .14 : Math.PI * .47; a = act === RISE ? over * (1 - smooth(Math.min(1, when * 1.7))) : over }
        // A turn about the middle of the body, not about its feet.
        const s = Math.sin(a / 2), w = Math.cos(a / 2), tx = ax * s, tz = az * s
        qx = tx * cy - tz * sy; qy = w * sy; qz = tz * cy + tx * sy; qw = w * cy
        const mid = rig.middle * size, ox = 2 * (qx * qy - qw * qz) * mid, oy = (1 - 2 * (qx * qx + qz * qz)) * mid, oz = 2 * (qy * qz + qw * qx) * mid
        const lift = act === RISE ? mid * (1 - Math.min(1, a / 1.4)) + rig.flat * size * .8 * Math.min(1, a / 1.4) : lying ? rig.flat * size * .8 : mid
        px = x - ox; py = y - oz; up = z + lift - oy
        if (lying || act === RISE) { const r = i * 4, old = this.root[r + 3] || this.root[r] || this.root[r + 1] || this.root[r + 2]; if (old && t - crowd.actAt[i] < .3) { const k = Math.min(1, dt * 14); let ox2 = this.root[r], oy2 = this.root[r + 1], oz2 = this.root[r + 2], ow2 = this.root[r + 3]; if (ox2 * qx + oy2 * qy + oz2 * qz + ow2 * qw < 0) { ox2 = -ox2; oy2 = -oy2; oz2 = -oz2; ow2 = -ow2 } qx = ox2 + (qx - ox2) * k; qy = oy2 + (qy - oy2) * k; qz = oz2 + (qz - oz2) * k; qw = ow2 + (qw - ow2) * k; const l = Math.hypot(qx, qy, qz, qw) || 1; qx /= l; qy /= l; qz /= l; qw /= l } }
      } else {
        // Leaning: into the run, away from a blow, and into the turn when flying.
        const hurt = t - crowd.joltAt[i], sway = hurt < .5 ? Math.min(.55, crowd.jolt[i] * (act === STAGGER ? .13 : .05)) * Math.exp(-hurt * 7) * (UNITS[type].mass > 6 ? .35 : 1) : 0, shake = still ? 0 : sway
        const lx = crowd.joltX[i] * shake + (air ? vx * .035 : 0) + this.tilt[i * 4], lz = crowd.joltY[i] * shake + (air ? vy * .035 : 0) + this.tilt[i * 4 + 1], l = hyp(lx, lz)
        if (l > .004) { const a = Math.min(.8, l), n = Math.sin(a / 2) / l, w = Math.cos(a / 2), tx = lz * n, tz = -lx * n; qx = tx * cy - tz * sy; qy = w * sy; qz = tz * cy + tx * sy; qw = w * cy }
      }
      this.root[i * 4] = qx; this.root[i * 4 + 1] = qy; this.root[i * 4 + 2] = qz; this.root[i * 4 + 3] = qw
      const k = i * SLOTS; spent[k] = row; spent[k + 1] = this.before[i]; spent[k + 2] = mix; spent[k + 3] = type; spent[k + 4] = c; spent[k + 5] = weight; spent[k + 6] = twist; spent[k + 7] = this.pitch[i]; spent[k + 8] = px; spent[k + 9] = up; spent[k + 10] = py; spent[k + 11] = size; spent[k + 12] = part
      if (act === DIG && t - crowd.actAt[i] > .25) continue
      // ---- whether anybody can see it, and from how close
      const gone = life === FALLEN ? Math.max(.001, t - this.deadAt[i]) : 0, settled = !gone ? 0 : this.sunk[i] = Math.max(this.sunk[i], act === DOWN ? smooth(Math.max(0, Math.min(1, (t - crowd.actAt[i] - .2) / (UNITS[type].giant ? 1.1 : .55)))) : 0), cap = Math.max(.17, Math.min(.62, rig.flat * rig.size * .8))
      if (settled >= 1 && act === DOWN && crowd.side[i] !== this.projected) {
        const cover = RADIUS[type] > 1.05 && !air
        this.lay(i, type, cover ? crowd.actAt[i] + WRECK : this.deadAt[i] + (UNITS[type].giant || RADIUS[type] > 1.05 ? LEFT_BIG : LEFT), cover, [px, up, py, size, qx, qy, qz, qw, row, row, 0, tape.base, 0, 0, 0, cap, 1, z, gone, crowd.side[i] + crowd.rank[i] * 4 + battle_drill(this.battle, crowd.side[i], type) * 16 + tape.way * 64, x, cover ? RADIUS[type] + 1 : 0, y, (i * .7548 + crowd.gen[i] * .57) % 1]); continue
      }
      const tall = tape.tall, mx = x, my = z + tall * .5, mz = y, w = m[3] * mx + m[7] * my + m[11] * mz + m[15], room = (tall + 3) * 1.4
      if (w < -room) continue
      const cxp = m[0] * mx + m[4] * my + m[8] * mz + m[12], cyp = m[1] * mx + m[5] * my + m[9] * mz + m[13]
      if (Math.abs(cxp) > w + room || Math.abs(cyp) > w + room * 1.4) continue
      const dx = x - eye.x, dy = z - eye.y, dz = y - eye.z, far = Math.sqrt(dx * dx + dy * dy + dz * dz) / Math.max(1, tall * .62) / detail / this.reach, lod = tape.lods[far < 17 ? 0 : far < SIMPLEST ? 1 : 2]
      if ((lod.many + 1) * 16 > lod.a.length) continue
      this.seen++
      const p = lod.many++ * 16, q = p / 4, { a, b, c: e } = lod, side = crowd.side[i], way = side === this.projected ? 0 : tape.way
      a[p] = px; a[p + 1] = up; a[p + 2] = py; a[p + 3] = size; a[p + 4] = qx; a[p + 5] = qy; a[p + 6] = qz; a[p + 7] = qw; a[p + 8] = row; a[p + 9] = this.before[i]; a[p + 10] = mix; a[p + 11] = tape.base; a[p + 12] = c; a[p + 13] = Math.min(.998, weight) + Math.round(part * 8); a[p + 14] = twist; a[p + 15] = gone ? cap : this.pitch[i]
      const bits = life === LIVING ? (crowd.burnUntil[i] > t && !crowd.venom[i] ? BURNING : 0) | (crowd.venom[i] && crowd.slowUntil[i] > t ? POISONED : 0) | (still ? FROZEN : 0) | (crowd.cloak[i] && crowd.seenUntil[i] < t ? UNSEEN : 0) | (crowd.turnedUntil[i] > t ? TURNED : 0) | (crowd.marked[i] > t ? MARKED : 0) | (crowd.rank[i] > 2 ? GILDED : 0) : 0
      b[q] = gone ? settled : Math.max(0, 1 - (t - this.struckAt[i]) / FLASH); b[q + 1] = gone ? z : bits + Math.min(.998, this.rolled[i]); b[q + 2] = gone; b[q + 3] = side + crowd.rank[i] * 4 + battle_drill(this.battle, side, type) * 16 + way * 64
      const [wx, wy, wz] = rig.waist; e[q] = wx; e[q + 1] = wy; e[q + 2] = wz; e[q + 3] = (i * .7548 + crowd.gen[i] * .57) % 1
    }
    // ---- whoever has come to rest
    for (let k = 0; k < REMAINS; k++) {
      const kind = this.kindOf[k]; if (kind < 0) continue
      const tape = tapes[kind], age = t - this.fellAt[k], left = this.goneAt[k] - t
      if (!tape || left < 0 || age < 0) { this.kindOf[k] = -1; continue }
      const from = k * 24, { remains } = this, mx = remains[from], my = remains[from + 17], mz = remains[from + 2], w = m[3] * mx + m[7] * my + m[11] * mz + m[15], room = (tape.tall + 3) * 1.4, lod = tape.lods[2]
      if (w < -room || Math.abs(m[0] * mx + m[4] * my + m[8] * mz + m[12]) > w + room || Math.abs(m[1] * mx + m[5] * my + m[9] * mz + m[13]) > w + room * 1.4 || (lod.many + 1) * 16 > lod.a.length) continue
      const p = lod.many++ * 16, q = p / 4
      for (let j = 0; j < 16; j++) lod.a[p + j] = remains[from + j]
      for (let j = 0; j < 4; j++) { lod.b[q + j] = remains[from + 16 + j]; lod.c[q + j] = remains[from + 20 + j] }
      lod.b[q] = left < CRUMBLE ? 3 - left / CRUMBLE : this.covers[k] ? 1 + smooth(Math.max(0, Math.min(1, (age - LEFT_BIG + HEAP) / HEAP))) : 1; lod.b[q + 2] = age
    }
    for (const tape of tapes) if (tape) for (const { mesh, many } of tape.lods) {
      if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0)
      if (!many) continue
      mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0); mesh.thinInstancePartialBufferUpdate('extra', many, 0); mesh.thinInstancePartialBufferUpdate('trait', many, 0)
    }
  }

  /** Bodies rock: when they start and stop, when they fire, and when something hurts. `tilt` says how far the top of somebody leans which way, in radians. */
  private rock(i: number, { pace, calm, lean, kick }: Spring, vx: number, vy: number, t: number, dt: number, up: boolean, lost: number, large: boolean) {
    const { tilt, battle: { crowd } } = this, k = i * 4, j = i * 2, w = pace * 6.283, h = Math.min(.04, dt), ox = vx - this.pace[j], oy = vy - this.pace[j + 1]
    if (!up) { tilt.fill(0, k, k + 4); this.pace[j] = vx; this.pace[j + 1] = vy; this.shotAt[i] = crowd.firedAt[i]; return }
    if (!h) return
    this.pace[j] += ox * h * 7; this.pace[j + 1] += oy * h * 7
    if (crowd.firedAt[i] !== this.shotAt[i]) { this.shotAt[i] = crowd.firedAt[i]; if (kick) { const push = kick * w * 1.6; tilt[k + 2] -= Math.cos(crowd.face[i]) * push; tilt[k + 3] -= Math.sin(crowd.face[i]) * push } }
    if (lost > crowd.max[i] * .04 && t - this.winceAt[i] > .35) {
      this.winceAt[i] = t
      const push = Math.min(.08, .025 + lost / crowd.max[i] * .25) * w * (large ? 1 : 3.2), known = t - crowd.joltAt[i] < .15 && crowd.jolt[i] > .01
      tilt[k + 2] += (known ? crowd.joltX[i] : -Math.cos(crowd.face[i])) * push; tilt[k + 3] += (known ? crowd.joltY[i] : -Math.sin(crowd.face[i])) * push
    }
    tilt[k + 2] += ((ox * lean - tilt[k]) * w - 2 * calm * tilt[k + 2]) * w * h; tilt[k + 3] += ((oy * lean - tilt[k + 1]) * w - 2 * calm * tilt[k + 3]) * w * h
    tilt[k] = Math.max(-.2, Math.min(.2, tilt[k] + tilt[k + 2] * h)); tilt[k + 1] = Math.max(-.2, Math.min(.2, tilt[k + 1] + tilt[k + 3] * h))
  }
  /** Writes down how somebody lies there. The oldest trace makes room if there are too many. */
  private lay(i: number, type: number, until: number, cover: boolean, row: readonly number[]) {
    const k = this.nextTrace; this.nextTrace = (k + 1) % REMAINS
    if (this.whose[k] >= 0 && this.placeOf[this.whose[k]] === k) this.placeOf[this.whose[k]] = -1
    this.remains.set(row, k * 24); this.kindOf[k] = type; this.fellAt[k] = this.deadAt[i]; this.goneAt[k] = until; this.covers[k] = Number(cover); this.whose[k] = i; this.placeOf[i] = k
  }
  /** Somebody and his trace go separate ways from now on. */
  private part(i: number) { const k = this.placeOf[i]; if (k >= 0) { this.whose[k] = -1; this.placeOf[i] = -1 } }

  // ---- finding a point of somebody's body again -----------------------------------------------------
  private read(column: number, row: number, q: number[], p: number[]) {
    const { moves } = this, r = Math.floor(row), f = row - r, a = (r * WIDE + column * 2) * 4, b = (Math.min(moves.length / WIDE / 4 - 1, r + 1) * WIDE + column * 2) * 4
    for (let k = 0; k < 4; k++) q[k] = moves[a + k] + (moves[b + k] - moves[a + k]) * f
    for (let k = 0; k < 3; k++) p[k] = moves[a + 4 + k] + (moves[b + 4 + k] - moves[a + 4 + k]) * f
  }
  private read2(column: number, k: number, q: number[], p: number[]) {
    const { now } = this; this.read(column, now[k], q, p)
    this.join(column, now[k + 1], now[k + 2], q, p)
  }
  /** Lays another motion over what a bone is doing. */
  private join(column: number, row: number, share: number, q: number[], p: number[]) {
    if (share < .001) return
    this.read(column, row, Q2, P2)
    const s = q[0] * Q2[0] + q[1] * Q2[1] + q[2] * Q2[2] + q[3] * Q2[3] < 0 ? -1 : 1
    for (let j = 0; j < 4; j++) q[j] += (Q2[j] * s - q[j]) * share
    for (let j = 0; j < 3; j++) p[j] += (P2[j] - p[j]) * share
  }
  /** Where in the world a point on a bone is at this moment. False if nobody of that kind is being drawn. */
  spot(i: number, bone: number, at: Vec, out: number[]): boolean {
    const { now } = this, k = i * SLOTS, tape = this.tapes[now[k + 3]]
    if (!tape || !now[k + 11] || !this.battle.crowd.alive[i]) return false
    const { rig } = tape.model, size = now[k + 11]
    const share = now[k + 12] * now[k + 5]
    this.read2(tape.base + bone, k, Q, P)
    let v: number[]
    if (rig.upper >> bone & 1) {
      this.join(tape.base + bone, now[k + 4], now[k + 5], Q, P)
      level(Q); v = turned(Q, at[0], at[1], at[2]); v[0] += P[0] - rig.waist[0]; v[1] += P[1] - rig.waist[1]; v[2] += P[2] - rig.waist[2]
      const a = -now[k + 6] / 2, e = now[k + 7] / 2, sa = Math.sin(a), ca = Math.cos(a), se = Math.sin(e), ce = Math.cos(e)
      v = turned([sa * se, sa * ce, ca * se, ca * ce], v[0], v[1], v[2]); v[0] += rig.waist[0]; v[1] += rig.waist[1]; v[2] += rig.waist[2]
      this.read2(tape.base, k, Q, P); if (rig.strikes & 1) this.join(tape.base, now[k + 4], share, Q, P)
      level(Q); v = turned(Q, v[0], v[1], v[2])
    } else { if (rig.strikes >> bone & 1) this.join(tape.base + bone, now[k + 4], share, Q, P); level(Q); v = turned(Q, at[0], at[1], at[2]) }
    const r = i * 4; v = turned([this.root[r], this.root[r + 1], this.root[r + 2], this.root[r + 3]], (v[0] + P[0]) * size, (v[1] + P[1]) * size, (v[2] + P[2]) * size)
    out[0] = v[0] + now[k + 8]; out[1] = v[1] + now[k + 9]; out[2] = v[2] + now[k + 10]
    return true
  }
  /** Where a shot leaves somebody: his `n`th weapon, or somewhere in front of him. */
  muzzle(i: number, n: number, out: number[], turn = 0): boolean {
    const model = this.tapes[this.battle.crowd.type[i]]?.model, list = model?.muzzle
    if (!model || !list?.length) return this.spot(i, 0, [RADIUS[this.battle.crowd.type[i]], 0, 0], out)
    const [bone, at] = list[Math.min(list.length - 1, n)] ?? list[0]
    // Twin guns take turns.
    return this.spot(i, bone, turn & 1 && n === 0 && list.length > 2 ? list[2][1] : at, out)
  }
}
const NAMES: readonly ClipName[] = ['idle', 'walk', 'rush', 'brace', 'air', 'lie', 'rise', 'stun', 'leap', 'fidget', 'cheer'], Q = [0, 0, 0, 1], P = [0, 0, 0], Q2 = [0, 0, 0, 1], P2 = [0, 0, 0]
const smooth = (u: number) => u * u * (3 - 2 * u), battle_drill = (battle: Battle, side: number, type: number) => battle.drillOf(side, type)
const level = (q: number[]) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; for (let k = 0; k < 4; k++) q[k] /= l }
function turned([x, y, z, w]: readonly number[], a: number, b: number, c: number) { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx] }
