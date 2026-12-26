// How everything with a body is drawn: first bent by its bones, then painted. What a surface is made of, how it freezes, chars, turns
// to stone or to grey dust is all worked out here, so every figure, every tower and every barrel shows it in the same way.
import { CLOTH, DRUM, EMBER, FEATHER, FLESH, FUR, GEM, GHOST, GLASS, ICE, LAMP, LEAF, METAL, PAPER, PLAIN, ROCK, SCALE, SILK, SKIN, SLATES, SLIME, TEAM, THATCH, TILES, TONE, TREAD, WALL, WOOD } from '../art/smith'
import { COMMON, LIGHT } from './light'

/** What is going on with somebody. The graphics card tests these one by one. */
export const VEILED = 1, HASTE = 2, WARDED = 4, GILDED = 8, MARKED = 16, MENDING = 32, HEXED = 64, RAGING = 128, SHOCKED = 256, SHREDDED = 512, SHINING = 1024, SNOWY = 2048, HOLY = 4096, DIMMED = 8192, SLEEPING = 16384, GHOSTLY = 32768, PICKED = 65536, WET = 131072
/** How somebody goes: he falls and turns to grey dust, flies to pieces, burns to ash, turns to light, melts, bursts like ice. */
export const FALLS = 0, PIECES = 1, ASHES = 2, LIGHTS = 3, MELTS = 4, SHATTERS = 5

export const INSTANCE = ['world0', 'world1', 'world2', 'world3', 'extra', 'trait', 'mood', 'tint'] as const
/** Where things lie in the 32 numbers of one body. */
export const X = 0, Y = 1, Z = 2, SIZE = 3, TURN = 4, ROW = 8, ROW2 = 9, MIX = 10, COLUMN = 11, OVER = 12, WEIGHT = 13, TWIST = 14, PITCH = 15, FLASH = 16, BITS = 17, GONE = 18, PACK = 19, WAIST = 20, SEED = 21, SQUASH = 22, CUT = 23, ICED = 24, BURN = 25, VENOM = 26, STONE = 27, TINT = 28, TINTED = 29, TALL = 30, SPARE = 31, NUMBERS = 32

const BEND = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; in vec4 extra; in vec4 trait; in vec4 mood; in vec4 tint;
uniform mat4 viewProjection; uniform sampler2D uMoves; uniform sampler2D uLive; uniform vec2 uMovesSize;
void bone(float column, float row, out vec4 q, out vec4 p) {
  if (row < 0.) { ivec2 at = ivec2(int(column + .5) * 2, int(-row + .5) - 1); q = texelFetch(uLive, at, 0); p = texelFetch(uLive, at + ivec2(1, 0), 0); }
  else { vec2 at = vec2(column * 2. + .5, row + .5) / uMovesSize; q = textureLod(uMoves, at, 0.); p = textureLod(uMoves, at + vec2(1. / uMovesSize.x, 0), 0.); }
}
void both(float column, out vec4 q, out vec4 p) {
  bone(column, world2.x, q, p);
  if (world2.z > .001) { vec4 r, s; bone(column, world2.y, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, world2.z); p = mix(p, s, world2.z); }
}
/** Where a point of the body is in the world. \`turn\` brings its bone there, \`rise\` is how high up in the body it is. */
bool bent(out vec3 world, out vec3 n, out vec4 turn, out float rise) {
  float pack = extra.w; int sort = int(mod(pack, 8.) + .5), rank = int(mod(floor(pack / 8.), 8.) + .5), way = int(mod(floor(pack / 64.), 8.) + .5), gate = int(meta.w + .5), kind = int(mod(meta.y, 32.) + .5);
  world = vec3(0); n = vec3(0, 1, 0); turn = vec4(0, 0, 0, 1); rise = 0.;
  if (rank < (gate >> 5) || ((gate & 31) != 0 && ((gate >> sort) & 1) == 0)) return false;
  float column = world2.w + meta.x; vec4 q, p; both(column, q, p);
  if (meta.y >= 31.5) {
    if (world3.y > .001) { vec4 r, s; bone(column, world3.x, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, world3.y); p = mix(p, s, world3.y); }
    q = normalize(q);
    // Shoulders and weapon turn about the waist, whatever the legs are doing.
    float y = -world3.z * .5, e = world3.w * .5; vec4 t = chain(vec4(0, sin(y), 0, cos(y)), vec4(0, 0, sin(e), cos(e))); vec3 waist = vec3(0, trait.x, 0);
    p.xyz = spin(t, p.xyz - waist) + waist; q = chain(t, q);
    vec4 h, hp; both(world2.w, h, hp); h = normalize(h); p.xyz = spin(h, p.xyz) + hp.xyz; q = chain(h, q);
  } else q = normalize(q);
  if (p.w < .004) return false;
  float gone = extra.z, seed = trait.y; vec3 at = position;
  // Cloth and flags are never quite still.
  if (kind == ${SILK}) { float far = min(1.2, length(position)); at += normal.xyz * sin(dot(position, vec3(5.1, 6.3, 4.7)) - uTime * (4.5 + uWind.z * 2.5) + seed * 6.3) * far * (.05 + .05 * uWind.z) * step(mood.w, .5); }
  if (gone > 0. && (way == ${PIECES} || way == ${SHATTERS})) {
    // Every part flies off on its own way and tumbles.
    float s = seed * 17. + meta.x * 3.1, g = max(.6, world0.w); vec3 away = normalize(vec3(hash(s) - .5, .35 + hash(s + 1.) * .7, hash(s + 2.) - .5) + vec3(p.x, 0, p.z) * .8); float speed = 2. + hash(s + 3.) * 3., t = min(gone, 1.1);
    p.xyz += away * speed * t * (1. - t * .28) / g; p.y -= 4.4 * t * t / g; p.y = max(p.y, .06);
    vec3 axis = normalize(vec3(hash(s + 4.) - .5, hash(s + 5.) - .5, hash(s + 6.) - .5)); float a = t * (3. + hash(s + 7.) * 7.) * .5; q = chain(vec4(axis * sin(a), cos(a)), q);
    at *= max(0., 1. - smoothstep(way == ${SHATTERS} ? .5 : 1.1, way == ${SHATTERS} ? 1.3 : 2.4, gone));
  }
  if (mood.x > .5) at += normal.xyz * (mood.x - .5) * .02;
  at = spin(q, at * p.w) + p.xyz; n = spin(q, normal.xyz);
  float squash = trait.z; if (gone > 0. && way == ${MELTS}) { float s = min(1., gone * 1.3); squash *= max(.05, 1. - s); at.xz *= 1. + s * .35; }
  if (squash != 1.) { at.y *= squash; at.xz *= 1. / sqrt(max(.1, squash)); n = normalize(n * vec3(sqrt(max(.1, squash)), 1. / max(.1, squash), sqrt(max(.1, squash)))); }
  rise = at.y / max(.1, tint.z);
  // What is left of the dead is low, uneven and without any detail.
  if (gone > 1.6 && way == ${FALLS}) { float s = smoothstep(1.6, 2.4, gone); at.y = mix(at.y, min(at.y, .34 * tint.z * (.35 + .3 * hash(floor(at.x * 7.) + floor(at.z * 7.) * 3.7 + seed * 40.))), s); }
  world = world0.xyz + spin(world1, at * world0.w); n = spin(world1, n); turn = chain(world1, q);
  if (kind == ${LEAF}) { float h = max(0., world.y - world0.y); vec2 b = blown(world0.xyz); world.xz += b * h * h * .018 * min(1., 3. / max(.5, h)) + vec2(sin(uTime * 2.7 + position.x * 9. + position.y * 5.), cos(uTime * 2.2 + position.z * 8. + seed * 9.)) * .018 * uWind.z; }
  return true;
}
`
export const VERTEX = COMMON + BEND + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec4 vBody; out vec3 vFace; flat out vec4 vTurn; flat out vec4 vLook; flat out vec4 vState; flat out vec4 vMood; flat out vec4 vTint;
void main() {
  float rise; vec4 turn;
  if (!bent(vWorld, vNormal, turn, rise)) { gl_Position = vec4(0, 0, -2, 1); vColor = vBody = vTurn = vLook = vState = vMood = vTint = vec4(0); vFace = vec3(0); return; }
  gl_Position = viewProjection * vec4(vWorld, 1.);
  vColor = tint.w > 0. ? vec4(color.rgb * sqrt(rgbOf(tint.w) * 2.), color.a) : color; vBody = vec4(position, rise); vFace = normal.xyz; vTurn = turn; vMood = mood; vTint = vec4(rgbOf(tint.x), tint.y);
  vLook = vec4(mod(meta.y, 32.), meta.z / 255., floor(extra.w / 512.), trait.y); vState = vec4(extra.xyz, mod(floor(extra.w / 64.), 8.) + 8. * floor(max(0., trait.w) * 1000. + .5));
}`
export const DEPTH = COMMON + BEND + /* glsl */`
void main() { vec3 at, n; vec4 t; float rise; if (!bent(at, n, t, rise) || int(mod(meta.y, 32.) + .5) == ${GHOST} || extra.z > 1.2 || (trait.w > 0. && rise > trait.w)) { gl_Position = vec4(0, 0, -2, 1); return; } gl_Position = viewProjection * vec4(at, 1.); }`
export const DEPTH_FRAGMENT = 'precision highp float; layout(location = 0) out vec4 outColor; void main() { outColor = vec4(1); }'
export const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec4 vBody; in vec3 vFace; flat in vec4 vTurn; flat in vec4 vLook; flat in vec4 vState; flat in vec4 vMood; flat in vec4 vTint; uniform float uLies;
/** A spot on the surface, seen flat from the side it looks to most. */
vec2 flatly(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy; }
/** Courses of stones: x how light this one is, y how deep in the joint, zw which way it is bent there. */
vec4 courses(vec2 uv, float size, float seed) {
  vec2 g = uv / vec2(size, size * .52); float row = floor(g.y), wide = fwidth(g.x) + .001; g.x += .5 * mod(row, 2.) + hash(row + seed) * .3; vec2 id = vec2(floor(g.x), row), f = fract(g) - .5;
  vec2 d = abs(f) * vec2(1., .52), rim = vec2(.5, .26) - d; float near = min(rim.x, rim.y), joint = 1. - smoothstep(.02, .055 + wide * .7, near), much = clamp(1.3 - wide * 2.4, 0., 1.);
  // HLSL sign returns int. Float zeros keep ANGLE's vec2 overloads unambiguous on D3D11.
  vec2 lean = rim.x < rim.y ? vec2(sign(f.x), 0.) : vec2(0., sign(f.y)); return vec4(1. + (hash2(id + seed) - .5) * .3 * much, joint * much, lean * (1. - smoothstep(.02, .11, near)) * much);
}
void main() {
  int kind = int(vLook.x + .5), side = int(vLook.z + .5), way = int(mod(vState.w, 8.) + .5); uint bits = uint(vState.y + .5); float gloss = vLook.y, open = vColor.a, seed = vLook.w, gone = vState.z, cut = floor(vState.w / 8.) / 1000., rise = vBody.w, metal = 0., thin = 0.;
  vec3 v = normalize(uEye - vWorld), face = normalize(vFace), base = real(vColor.rgb), glow = vec3(0), p = vBody.xyz;
  if (cut > 0.) { float edge = cut + (hash3(floor(p * 9.)) - .5) * .05; if (rise > edge) discard; glow += vec3(1.6, 1.05, .4) * smoothstep(.05, 0., edge - rise) * step(cut, .995); }
  vec2 uv = flatly(p, face); float far = length(vWorld - uEye), near = clamp(1.5 - far * .022, 0., 1.);
  vec4 grain = texture(uGrain, uv * .55 + seed * 3.1); vec3 dent = vec3(0);
  bool still = kind == ${WALL} || kind == ${DRUM} || kind == ${TILES} || kind == ${SLATES} || kind == ${WOOD} || kind == ${THATCH} || kind == ${ROCK} || kind == ${LEAF};
  // Below nothing the colour is that of his own hide: skin, fur, scales, feathers and jelly take it, cloth and stone take some of it, iron and wood hardly any.
  if (vTint.a != 0.) { bool hide = kind == ${SKIN} || kind == ${FUR} || kind == ${SCALE} || kind == ${FEATHER} || kind == ${FLESH} || kind == ${SLIME} || kind == ${PLAIN} && gloss > .85; base = mix(base, (dot(base, vec3(.35, .5, .15)) * 2.4 + (vTint.a < 0. ? .035 : .0)) * real(vTint.rgb), vTint.a > 0. ? vTint.a : -vTint.a * (hide ? 1. : kind == ${PLAIN} && gloss < .1 || kind == ${ROCK} ? .62 : .2)); }
  if (kind == ${TEAM}) base *= uTeams[side] * 1.15;
  else if (kind == ${CLOTH}) { base *= mix(vec3(1), uTeams[side] * 1.12, .97); base *= .84 + grain.a * .3; }
  else if (kind == ${SILK}) { base *= .86 + grain.a * .26; thin = .35; }
  else if (kind == ${METAL}) { metal = .85; base *= .8 + .4 * grain.r; gloss *= .82 + .36 * grain.a; dent = (grain.gbg - .5) * .22 * near; }
  else if (kind == ${SKIN}) { base *= .9 + .2 * grain.r; float edge = pow(1. - max(0., dot(normalize(vNormal), v)), 2.); base = mix(base, base * vec3(1.25, .82, .72), edge * .5); thin = .18; }
  else if (kind == ${FUR}) {
    // It lies backwards on the back and falls on the sides: fine hair in thicker tufts, with a soft light around the edge.
    vec3 a = abs(face); vec2 s = a.y > a.x && a.y > a.z ? p.zx : a.x > a.z ? p.zy : vec2(p.x + p.y * .3, p.y);
    float hair = texture(uCells, s * vec2(1.7, 2.9) + seed).a, tuft = texture(uGrain, s * vec2(1.5, .5) + seed * 1.7).r, edge = pow(1. - max(0., dot(normalize(vNormal), v)), 3.);
    base *= (.8 + .4 * mix(.5, hair, near)) * (.72 + .56 * tuft) * (1. + .4 * edge); dent = vec3(hair - .5, -.1, tuft - .5) * .42 * near; thin = .12;
  }
  else if (kind == ${FEATHER}) { vec2 g = uv * vec2(9., 7.); g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g) - .5; float d = length(f * vec2(1., .7) - vec2(0, .2)); base *= .72 + .42 * smoothstep(.62, .3, d) + (hash2(floor(g)) - .5) * .16; dent = vec3(f.x, -f.y, f.x) * .3 * near; thin = .15; }
  else if (kind == ${SCALE}) { vec2 g = uv * 11.; g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g) - .5; float d = length(f * vec2(1., .82) - vec2(0, .24)), w = fwidth(g.x); base *= mix(1., .66 + .5 * smoothstep(.62, .28, d) + (hash2(floor(g)) - .5) * .18, clamp(1.4 - w * 2., 0., 1.)); dent = vec3(f.x, .1 - f.y, f.x) * .5 * near; }
  else if (kind == ${WOOD}) { bool along = gloss > .5; if (along) gloss -= .5; vec2 s = along ? vec2(uv.y == p.y ? p.y : p.z, p.x) : vec2(uv.x, p.y); float strand = texture(uCells, s * vec2(1.4, .22) + seed * .37).a; base *= .58 + .74 * strand; dent = (grain.gbg - .5) * .5 * near; }
  else if (kind == ${WALL} || kind == ${DRUM}) {
    float size = max(.08, gloss), r = length(p.xz); vec2 at = kind == ${DRUM} && abs(face.y) < .75 ? vec2(atan(p.z, p.x) * r, p.y) : uv; vec4 c = courses(at, size, floor(seed * 7.)); gloss = .16;
    base *= c.x * (.82 + .36 * grain.r); base = mix(base, base * .4, c.y); vec3 t = kind == ${DRUM} ? normalize(vec3(-p.z, 0, p.x) + 1e-4) : abs(face.x) > abs(face.z) ? vec3(0, 0, 1) : vec3(1, 0, 0);
    dent = (t * c.z + (abs(face.y) > .75 ? vec3(0, 0, 1) : vec3(0, 1, 0)) * c.w) * .55 * near + (grain.gbg - .5) * .5 * near;
    // Moss and damp where the wall meets the ground.
    float damp = smoothstep(.16, 0., rise + grain.r * .1 - .05) * (1. - uWeather.x); base = mix(base, base * vec3(.62, .68, .42), damp * .6);
  }
  else if (kind == ${TILES} || kind == ${SLATES}) {
    float size = max(.06, gloss), r = length(p.xz); vec2 at = kind == ${TILES} ? vec2(atan(p.z, p.x) * max(.35, r), length(vec2(r, p.y))) : vec2(abs(face.x) > abs(face.z) ? p.z : p.x, p.y * 1.25); gloss = .3;
    vec2 g = at / vec2(size * .8, size); if (kind == ${TILES}) g.y = -g.y; g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g) - .5; float w = fwidth(g.y), much = clamp(1.35 - w * 1.8, 0., 1.), lap = smoothstep(.5, .28, f.y + .5 * f.x * f.x * 2.), low = smoothstep(-.5, -.36, f.y);
    base *= mix(1., (.7 + .36 * low) * (1. + (hash2(floor(g) + floor(seed * 9.)) - .5) * .34) * (.8 + .2 * lap) * mix(.5, 1., smoothstep(.5, .44, abs(f.x))), much) * (.88 + .24 * grain.r); dent = vec3(0, -f.y * .5, 0) * much * near;
  }
  else if (kind == ${THATCH}) { // It runs down the roof, whether that is a cone or a gable.
    vec2 h = vFace.xz; float slant = length(h); h = slant > .05 ? h / slant : vec2(1., 0.); vec2 s = vec2(atan(h.y, h.x) * .9 + dot(p.xz, vec2(-h.y, h.x)), p.y * .35); float straw = texture(uCells, s * vec2(1.8, .5)).a; base *= .55 + .85 * straw; dent = vec3(straw - .5, 0, straw - .5) * .6 * near; }
  else if (kind == ${ROCK}) { vec4 c = texture(uCells, (uv + (grain.gb - .5) * .9) * .22 + seed); base *= .68 + .5 * grain.r + .12 * c.b; base *= 1. - .3 * (1. - smoothstep(.02, .1, c.g)) * smoothstep(.46, .66, texture(uGrain, uv * .11 + seed * 1.7).r); dent = (grain.gbg - .5) * 1.1; }
  else if (kind == ${LEAF}) {
    // Leaves stand in clumps: light tips, dark gaps, and a ragged outline where a crown ends against the sky.
    bool crown = gloss > .3; vec4 clump = texture(uCells, uv * .58 + seed), small = texture(uCells, uv * 1.9 + seed * 1.9);
    if (crown) { float e = dot(normalize(vNormal), v); if (e < .5 && (1. - small.r) * .4 + e * .9 < .36) discard; base *= (.52 + .74 * (1. - small.r * 1.5)) * (.7 + .46 * (1. - clump.r)) * (.9 + .24 * small.b) * (.94 + .1 * sin(seed * 40.)); dent = (vec3(grain.g, .5, grain.b) - .5) * 1.2; }
    else { base *= .74 + .5 * grain.r + .1 * sin(seed * 40.); dent = (grain.gbg - .5) * 1.3 * near; }
    base = mix(base, base * vec3(1.2, 1.08, .64), .3 * smoothstep(.3, 1., rise)); thin = .5; gloss = .14; open = mix(open, 1., .12);
  }
  else if (kind == ${LAMP}) { glow += base * (2.3 + .5 * sin(uTime * 9. + seed * 30.) * step(.5, uWeather.w)) * mix(.7, 1.15, uWeather.w); base *= .3; }
  else if (kind == ${TONE}) { glow += base * uTones[side] * 2.6; base *= uTones[side] * .3; }
  else if (kind == ${GEM}) { float edge = pow(1. - max(0., dot(normalize(vNormal), v)), 2.); glow += base * (.3 + .55 * edge + .2 * sin(uTime * 1.7 + seed * 6. + p.y * .4)); gloss = .92; thin = .4; }
  else if (kind == ${TREAD}) { float s = step(.5, fract(atan(p.y, p.x) * 3.2)); base *= .45 + .55 * s; }
  else if (kind == ${EMBER}) { float s = texture(uGrain, uv * .5 + vec2(seed, -uTime * .09)).r; vec3 hot = mix(base * .4, base * 2.9 + vec3(.55, .2, 0), smoothstep(.38, .72, s)); glow += hot; base *= .15; }
  else if (kind == ${FLESH}) { thin = .5; base *= .85 + .3 * grain.r; glow += base * pow(1. - max(0., dot(normalize(vNormal), v)), 1.5) * .22; }
  else if (kind == ${ICE}) { float crack = texture(uCells, uv * .35 + v.xz * .06 + seed).g, e = pow(1. - max(0., dot(normalize(vNormal), v)), 2.2); base = mix(base * .75, vec3(.92, .97, 1.), .25 * smoothstep(.1, .0, crack) + .35 * grain.r); glow += base * (.1 + .5 * e) + vec3(.6, .8, 1.) * smoothstep(.03, 0., crack) * .12; gloss = .94; thin = .7; dent = (grain.gbg - .5) * .35; }
  else if (kind == ${PAPER}) { thin = .9; base *= .9 + .16 * grain.a; }
  else if (kind == ${GLASS}) { gloss = .95; glow += base * uWeather.w * 1.6; thin = .3; }
  else if (kind == ${SLIME}) { float e = pow(1. - max(0., dot(normalize(vNormal), v)), 1.6), b = texture(uCells, uv * .5 + vec2(0, -uTime * .05) + seed).r; base = mix(base * .95, base * .4, e * .6) * (.7 + .5 * smoothstep(.12, .3, b)); glow += base * .05 + base * e * .22; gloss = .93; thin = .5; dent = (grain.gbg - .5) * .5; }
  else if (kind == ${GHOST}) { float e = pow(1. - max(0., dot(normalize(vNormal), v)), 1.4), s = texture(uGrain, uv * .4 + vec2(seed, uTime * .06)).r; if (hash2(floor(gl_FragCoord.xy)) > .3 + e * .7 + s * .35) discard; glow += base * (.35 + 1.1 * e); base *= .5; }
  // ---- weather that lies on whatever does not move
  if (still && uWeather.x > 0.) { float lies = smoothstep(.45, .75, normalize(vNormal).y + (grain.r - .5) * .7) * uWeather.x * uLies; base = mix(base, vec3(.83, .89, .96), lies); gloss = mix(gloss, .3, lies); }
  if (uWeather.y > 0.) { float wet = uWeather.y * (.4 + .6 * smoothstep(-.1, .6, vNormal.y)); base *= 1. - .28 * wet; gloss = mix(gloss, max(gloss, .72), wet * .8); }
  // ---- what has been done to it
  float heat = 0.; vec3 n0 = normalize(vNormal);
  if (vMood.w > 0.) { float up = vMood.w * 1.3 - rise - (grain.r - .5) * .4, k = smoothstep(0., .1, up); vec4 c = texture(uCells, uv * .45 + seed); vec3 stone = vec3(.32, .31, .29) * (.62 + .55 * grain.r + .25 * c.b) * (.55 + .45 * smoothstep(.02, .1, c.g)); base = mix(base, stone, k); gloss = mix(gloss, .1, k); metal *= 1. - k; glow = mix(glow, vec3(.9, .75, .4) * smoothstep(.1, 0., abs(up)) * .8, k); dent += (grain.gbg - .5) * k; }
  if (vMood.x > 0.) {
    // Frost creeps up from the feet, white at its edge, blue and clear where it is thick.
    float up = vMood.x * 1.45 - rise - (grain.r - .5) * .55, k = smoothstep(0., .14, up); vec4 c = texture(uCells, uv * .6 + seed); vec3 frost = mix(vec3(.42, .66, .9), vec3(.9, .97, 1.), .35 + .65 * smoothstep(.12, .0, c.g) + .25 * (grain.a - .5));
    base = mix(base, frost, k * (.55 + .35 * vMood.x)); base = mix(base, vec3(.95, .98, 1.), smoothstep(.12, 0., abs(up - .06)) * .8); gloss = mix(gloss, .85, k); metal *= 1. - .7 * k; thin = mix(thin, .5, k); dent += (c.rbg - .5) * .5 * k;
    glow += vec3(.25, .5, .85) * k * pow(1. - max(0., dot(n0, v)), 2.) * .7 + vec3(.8, .95, 1.) * step(.93, grain.a) * k * (.5 + .5 * sin(uTime * 3. + grain.r * 60.));
  }
  if (vMood.y > 0.) {
    // Fire eats black holes into it; their rims glow, and flames lick over what is charred.
    float s = grain.r * .55 + texture(uGrain, uv * 1.2 + seed).r * .45 + .17 - rise * .1, lim = 1.04 - vMood.y * .66, k = smoothstep(lim, lim + .08, s), edge = smoothstep(.06, 0., abs(s - lim - .02)), lick = texture(uGrain, uv * .8 + vec2(seed, -uTime * .24)).r;
    base *= 1. - k * .8; metal *= 1. - k; gloss = mix(gloss, .08, k); glow += mix(vec3(1.2, .2, .02), vec3(2.5, 1.05, .18), lick) * (edge * (.45 + .7 * lick) + k * smoothstep(.58, .8, lick) * .55) * min(1., vMood.y * 1.8);
  }
  if (vMood.z > 0.) {
    // Poison: the skin goes sallow, dark veins crawl up from the wound and throb.
    float c = texture(uCells, uv * .6 + seed).g, c2 = texture(uCells, uv * 1.15 + seed * 2.3).g, beat = .55 + .45 * sin(uTime * 3.4 - rise * 7.), reach = smoothstep(0., .25, vMood.z * 1.35 - rise * .5 + (grain.r - .5) * .5), vein = max(smoothstep(.1, .015, c), smoothstep(.06, .01, c2) * .7) * reach;
    float g = dot(base, vec3(.35, .5, .15)); base = mix(base, vec3(.62, .52, .5) * (g + .05) * 1.15, reach * .55); base = mix(base, vec3(.1, .03, .13), vein * .85); glow += vec3(.5, .2, .66) * vein * beat * .75; gloss = mix(gloss, .55, reach * .5);
  }
  if ((bits & ${WET}u) != 0u) { float k = smoothstep(.36, .22, rise + (grain.r - .5) * .1); base *= 1. - .42 * k; gloss = mix(gloss, .85, k); }
  if ((bits & ${SNOWY}u) != 0u) { float k = smoothstep(.5, .75, n0.y + (grain.r - .5) * .5) * smoothstep(.5, .62, noise(vBody.xyz * 2.7 + seed * 9.) + (grain.g - .5) * .25) * .92; base = mix(base, vec3(.83, .89, .96), k); gloss = mix(gloss, .25, k); metal *= 1. - k; }
  if ((bits & ${SHREDDED}u) != 0u) { float c = texture(uCells, uv * .5 + seed * 2.).g, crack = smoothstep(.045, .0, c); base = mix(base, vec3(.03), crack * .9); glow += vec3(1.1, .5, .15) * smoothstep(.02, 0., c) * .8; }
  if ((bits & ${GILDED}u) != 0u) { base = mix(base, vec3(.95, .62, .18), .6); metal = max(metal, .7); gloss = max(gloss, .75); }
  if ((bits & ${DIMMED}u) != 0u) { float g = dot(base, vec3(.35, .5, .15)); base = mix(vec3(g), base, .35) * .55; glow *= .18; }
  vec3 n = normalize(n0 + spin(vTurn, dent));
  if (gone > 0. && way == ${FALLS}) { float k = smoothstep(0., .22, gone), g = dot(base, vec3(.35, .5, .15)); vec3 dust = vec3(.235, .225, .215) * (.7 + .5 * grain.r) + g * .07; base = mix(base, dust, k); glow *= 1. - k; gloss = mix(gloss, .04, k); metal *= 1. - k; thin *= 1. - k; float worn = smoothstep(1.4, 2.4, gone); n = normalize(mix(n, vec3(0, 1, 0) + (grain.gbg - .5) * 1.3, k * .35 + worn * .45)); }
  float shade = shaded(vWorld, n0); vec3 c = lit(base, n, v, vWorld, open, gloss, metal, shade, thin);
  // A thin light along the outline keeps people apart in a crowd.
  float rim = pow(1. - max(0., dot(n, v)), 3.); if (!still && gone <= 0.) c += (uSkyColor * (.45 + .5 * uWeather.w) + uTeams[side] * .25) * rim * (.55 + .45 * max(0., n.y)) * open;
  c += glow * (.35 + .65 * open);
  if (bits != 0u) {
    if ((bits & ${WARDED}u) != 0u) c += vec3(.35, .75, 1.5) * (rim * 1.2 + .12 * smoothstep(.08, 0., abs(fract(rise * 1.4 - uTime * .7) - .5) - .03));
    if ((bits & ${HASTE}u) != 0u) c += vec3(1.2, .95, .4) * (rim * .8 + .3 * smoothstep(.1, 0., abs(fract(rise * 2. + uTime * 2.6) - .5) - .05));
    if ((bits & ${MARKED}u) != 0u) c += vec3(1.7, .3, .12) * rim * (1. + .7 * sin(uTime * 9.));
    if ((bits & ${MENDING}u) != 0u) { float s = abs(fract(rise * 1.2 - uTime * .9) - .5); c += vec3(.95, .92, .46) * (rim * .3 + .16 * smoothstep(.1, 0., s) + .3 * smoothstep(.022, 0., s)); }
    if ((bits & ${HEXED}u) != 0u) { float s = texture(uCells, vec2(atan(p.z, p.x) * .3, rise * .5 - uTime * .08) + seed).g; c = mix(c, vec3(.36, .25, .5) * (dot(c, vec3(.4)) + .3), .32) + vec3(.62, .36, .98) * smoothstep(.05, 0., s) * .6; }
    if ((bits & ${RAGING}u) != 0u) c = c * vec3(1.16, .92, .86) + vec3(1.8, .32, .08) * rim * (1.05 + .45 * sin(uTime * 7. + seed * 9.));
    if ((bits & ${SHOCKED}u) != 0u) { float s = texture(uCells, uv * .5 + floor(uTime * 22.) * .37).g; c = c * .82 + vec3(.9, 1.3, 2.1) * (smoothstep(.035, 0., s) * 1.6 + rim * .7); }
    if ((bits & ${HOLY}u) != 0u) c += vec3(1.4, 1.15, .6) * (rim + .1);
    if ((bits & ${PICKED}u) != 0u) c += vec3(1.3, 1.2, .9) * rim * (1.2 + .5 * sin(uTime * 5.));
    if ((bits & ${SHINING}u) != 0u) c += vec3(2.4, 2., 1.2) * smoothstep(.16, 0., abs(rise - vState.x * 1.5 + .2 + (grain.r - .5) * .08));
  }
  // A blow lights up the outline more than the body, or people would turn into white cut-outs.
  if ((bits & ${SHINING}u) == 0u) { float hit = vState.x * vState.x; c = c * (1. + hit * .8) + vec3(2.5, 2.25, 1.8) * hit * (.14 + 1.1 * pow(1. - max(0., dot(n, v)), 1.6)); }
  if (gone > 0.) {
    if (way == ${ASHES}) { float s = grain.r * .5 + hash3(floor(p * 16.) + seed) * .35 + rise * .15, k = gone * .95; if (s < k - .12) discard; c = mix(c, vec3(.05), min(1., gone * 3.)) + vec3(3., .9, .15) * smoothstep(.12, 0., abs(s - k)); }
    else if (way == ${LIGHTS}) { float s = hash3(floor(p * 22.) + seed) * .3 + grain.r * .3 + rise * .4, k = gone * 1.2 - .12; if (s < k) discard; float gold = min(1., gone * 3.); c = mix(c, c * .55 + vec3(1.05, .82, .42) * (.22 + rim * 1.6), gold * .85) + vec3(3., 2.2, 1.) * smoothstep(.13, 0., s - k) * gold; }
    else if (way == ${MELTS}) c = mix(c, c * .6 + base * .3, min(1., gone));
    else if (way == ${PIECES}) c *= 1. - .45 * min(1., gone * 2.);
  }
  if ((bits & ${VEILED}u) != 0u) { float s = hash2(floor(gl_FragCoord.xy) + floor(uTime * 24.)); if (s > .16 + rim * .85) discard; c = uSkyColor * (rim * 1.5 + .2) + vec3(.35, .4, .6) * rim; }
  else if ((bits & ${GHOSTLY}u) != 0u) { if (hash2(floor(gl_FragCoord.xy)) > .5 + rim) discard; c = mix(c, vec3(.55, .75, 1.1), .45) + vec3(.4, .6, 1.) * rim; }
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`
