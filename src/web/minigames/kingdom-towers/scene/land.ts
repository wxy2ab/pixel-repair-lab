// The ground, the water and everything that grows out of it in blades.
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { noise2, PAD_RADIUS, smoothstep } from '../../hero-towers/geo'
import type { Fluid } from '../../hero-towers/types'
import { CELL, type Chart, FLUIDS_LIST, type Rgb, rgb, SURFACES } from './chart'
import { COMMON, type Daylight, LIGHT } from './light'

/** What the ground looks like at a spot, for everything that has to have its colour. */
const GROUND = /* glsl */`
uniform vec4 uArea; uniform vec3 uTurfA; uniform vec3 uTurfB; uniform vec3 uTurfC; uniform vec3 uSoil; uniform vec4 uLand;
vec3 turfAt(vec2 p, vec4 wide, vec4 mid) { float n = clamp(wide.r * .75 + mid.r * .5 - .12, 0., 1.); vec3 c = mix(real(uTurfA), real(uTurfB), smoothstep(.25, .75, n)); return mix(c, real(uTurfC), smoothstep(.58, .95, wide.g * .55 + mid.b * .6 + (n - .5) * .3) * .6); }
`
const VERTEX = /* glsl */`precision highp float; in vec3 position; in vec3 normal; uniform mat4 viewProjection; out vec3 vWorld; out vec3 vNormal; void main() { vWorld = position; vNormal = normal; gl_Position = viewProjection * vec4(position, 1.); }`
const FRAGMENT = LIGHT + GROUND + /* glsl */`
in vec3 vWorld; in vec3 vNormal; uniform sampler2D uChart; uniform sampler2D uOver; uniform sampler2D uTone; uniform sampler2D uKinds; uniform vec3 uRock; uniform vec3 uHigh; uniform vec4 uQuake;
void main() {
  vec2 p = vWorld.xz, uv = (p - uArea.xy) * uArea.zw; vec4 wide = texture(uGrain, p * .034), mid = texture(uGrain, p * .13 + .31), near = texture(uGrain, p * .52), tiny = texture(uGrain, p * 1.9 + .7);
  vec2 wob = (near.gb - .5) * .7 + (tiny.gb - .5) * .3; vec4 chart = texture(uChart, uv + wob * uArea.zw * .3), over = texture(uOver, uv + wob * uArea.zw * 1.3), kinds = texture(uKinds, uv + wob * uArea.zw * 1.1);
  float far = length(vWorld - uEye), close = clamp(1.5 - far * .02, 0., 1.), road = (chart.r - .5) * 4., shore = (chart.g - .5) * 6., laid = chart.b, rough = chart.a, grows = kinds.r;
  // What grows here: short grass seen from above, thinner where the soil comes through.
  vec4 strands = texture(uCells, p * vec2(.62, .5) + wide.gb * .3); vec3 turf = turfAt(p, wide, mid), base = turf * (.8 + .34 * strands.a * close + .17 * (1. - close)) * (.9 + .2 * near.r);
  float bare = smoothstep(.62, .8, mid.r * .6 + near.a * .22 + (1. - uLand.x) * .28) * uLand.y; base = mix(base, real(uSoil) * (.75 + .5 * near.r), bare * .6);
  vec3 dent = vec3(near.g - .5, 0., near.b - .5) * .55 + vec3(tiny.g - .5, 0., tiny.b - .5) * .45 * close; float gloss = .05, wet = uWeather.y, thin = 0.;
  // Bare rock on slopes, and whatever lies on the heights.
  float steep = smoothstep(.93, .74, normalize(vNormal).y), tall = smoothstep(.4, uLand.z * .9 + .6, vWorld.y); vec4 crag = texture(uCells, p * .07 + vWorld.y * .05);
  base = mix(base, real(uHigh) * (.7 + .5 * near.r), tall * .55); base = mix(base, real(uRock) * (.55 + .6 * near.r + .2 * crag.b) * (.6 + .4 * smoothstep(.0, .1, crag.g)), steep); dent += (vec3(mid.g, 0., mid.b) - vec3(.5, 0., .5)) * steep * 1.3;
  // Colours that lie on top: fields, sand, ash, wet earth by the water.
  vec3 laidOver = over.rgb * over.rgb * (.74 + .3 * near.r + .22 * tiny.a); base = mix(base, laidOver, over.a);
  if (kinds.g > .01) {
    // Flagstones, laid in courses.
    vec2 g = p * vec2(.72, 1.02); float row = floor(g.y); g.x += .5 * mod(row, 2.) + hash(row * 7.3) * .3; vec2 id = vec2(floor(g.x), row), f = abs(fract(g) - .5); float rim = min(.5 - f.x, (.5 - f.y) * .8), joint = 1. - smoothstep(.02, .05 + fwidth(g.x), rim), on = smoothstep(.35, .65, kinds.g + (near.r - .5) * .4);
    vec3 slab = laidOver * (.84 + .3 * hash2(id)) * (1. - joint * .5); base = mix(base, mix(slab, turf * .7, joint * .35 * uLand.x), on); dent = mix(dent, dent * .3 + vec3(sign(fract(g.x) - .5) * smoothstep(.09, .02, .5 - f.x), 0., sign(fract(g.y) - .5) * smoothstep(.09, .02, .5 - f.y)) * -.35, on); gloss = mix(gloss, .2, on);
  }
  // ---- roads
  float edge = road + (near.r - .5) * mix(.46, .12, laid) + (mid.r - .5) * .22 * (1. - laid) + (tiny.r - .5) * .06, on = smoothstep(.05, -.07, edge);
  if (on > .001 || edge < .5) {
    vec3 tone = texture(uTone, uv).rgb; tone *= tone; float mid_ = -road, rut = (smoothstep(.2, .04, abs(mid_ - .52 + (mid.r - .5) * .3)) + .55 * smoothstep(.16, .03, abs(mid_ - 1.35 + (wide.r - .5) * .5))) * (1. - laid);
    vec3 way = tone * (.56 + .4 * near.r + .22 * tiny.a + .24 * mid.r) * (1. - .3 * rut * (.4 + .6 * near.a)); way *= .8 + .24 * smoothstep(.0, .6, mid_); vec3 bump = (vec3(near.g, 0., near.b) - vec3(.5, 0., .5)) * .9 + (vec3(tiny.g, 0., tiny.b) - vec3(.5, 0., .5)) * .5 * close;
    // Stones: laid ones side by side, loose ones here and there.
    vec4 cell = texture(uCells, p * mix(.27, .155, step(.85, laid)) + .13), loose = texture(uCells, p * .42 + .57); float wide_ = clamp(far * .0045, 0., .12), gap = 1. - smoothstep(.06, .15 + wide_, cell.g), pebble = smoothstep(.62 - rough * .3, .8, loose.b) * smoothstep(.1, .24, loose.g);
    vec3 stones = tone * (.78 + .44 * cell.b) * (.86 + .26 * near.r) * (1. - .5 * gap); float worn = smoothstep(.0, .55, mid_ + (mid.r - .5) * .9); stones = mix(stones, mix(tone * .42, turf * .55, .45 * uLand.x), gap * .45 * (1.2 - worn));
    way = mix(way, stones, laid); bump = mix(bump, bump * .35 + vec3(dFdx(cell.r), 0., dFdy(cell.r)) * 0. - vec3(near.g - .5, 0., near.b - .5) * gap * .6, laid);
    way = mix(way, tone * (.62 + .5 * loose.b), pebble * (1. - laid) * (.35 + rough * .6)); gloss = mix(gloss, .06 + .2 * laid + .1 * pebble, on);
    // A darker, trodden rim, and the kerb of a paved street.
    float kerb = laid * smoothstep(.0, .05, road + .2) * smoothstep(.06, .0, road - .02); way = mix(way, tone * 1.12 * (.8 + .3 * texture(uCells, p * .2).b), kerb * .8);
    base = mix(base, mix(base * .62, real(uSoil) * (.5 + .4 * near.r), .5 * (1. - laid)), smoothstep(.34, .0, edge) * (1. - on) * .85); base = mix(base, way, on); dent = mix(dent, bump, on); wet = mix(wet, wet + rut * .4 * uWeather.y, on);
  }
  // ---- by the water: the soil drinks, and light dances on the bed
  if (shore < .55) { float damp = smoothstep(.5, .02, shore + (near.r - .5) * .3) * uLand.w; base *= 1. - .34 * damp; gloss = mix(gloss, .55, damp * .7); if (shore < 0.) { vec2 q = p * .16; float a = texture(uCells, q + vec2(uTime * .012, -uTime * .009)).g, b = texture(uCells, q * 1.3 - vec2(uTime * .01, .3 + uTime * .013)).g; base += real(uSkyColor) * pow(max(0., 1. - min(a, b) * 5.), 3.) * .16 * smoothstep(0., -.3, shore) * uLand.w; } }
  if (uQuake.w > 0.) { float d = length(p - uQuake.xy), r = uQuake.z; vec4 c = texture(uCells, p * .11); float crack = smoothstep(.055 * uQuake.w, .0, c.g) * smoothstep(r, r * .55, d); base = mix(base, base * .16, crack); }
  // ---- rain and snow
  float puddle = smoothstep(.56, .7, mid.r * .5 + wide.r * .3 + .2 * on + wet * .12) * step(.05, uWeather.y) * uWeather.y * smoothstep(.98, .995, normalize(vNormal).y); wet = clamp(wet, 0., 1.);
  base *= 1. - .3 * wet; gloss = mix(gloss, .4, wet * .7); if (uWeather.x > 0.) { float lies = uWeather.x * smoothstep(.25, .6, mid.r * .5 + near.r * .4 + .12) * (1. - on * .75) * smoothstep(.0, .5, shore); base = mix(base, vec3(.84, .9, .97) * (.92 + .1 * near.r), lies); gloss = mix(gloss, .22, lies); }
  vec3 n = normalize(vNormal + dent * mix(.85, .5, far * .01)), v = normalize(uEye - vWorld); if (puddle > 0.) { n = normalize(mix(n, vec3((tiny.g - .5) * .06, 1., (tiny.b - .5) * .06), puddle)); base *= 1. - .5 * puddle; gloss = mix(gloss, .95, puddle); }
  float open = kinds.b, shade = shaded(vWorld, normalize(vNormal)); vec3 c = lit(base, n, v, vWorld, open, gloss, 0., mix(shade, shade * open, .35), thin);
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`

export interface Water { deep: number; shallow: number; glint: number; crust: number; speed: number; flow: number; /** 0 water, 1 ice, 2 molten, 3 thick, 4 void. */ kind: number; glow: number; clear: number }
export const WATERS: Record<Fluid, Water> = {
  water: { deep: 0x1f5f86, shallow: 0x4f9fb4, glint: 0xf2fbff, crust: 0xe8f4f4, speed: 1, flow: 1, kind: 0, glow: 0, clear: .8 }, ice: { deep: 0x86b2cf, shallow: 0xd6e8f3, glint: 0xffffff, crust: 0xffffff, speed: 0, flow: 0, kind: 1, glow: 0, clear: 0 },
  swamp: { deep: 0x39472f, shallow: 0x67704a, glint: 0xc6cfa8, crust: 0x7f8a52, speed: .35, flow: .4, kind: 3, glow: 0, clear: .35 }, lava: { deep: 0xc83a0c, shallow: 0xffa030, glint: 0xffe6a0, crust: 0x2c1610, speed: .5, flow: .5, kind: 2, glow: 1.5, clear: 0 },
  gold: { deep: 0xb8800f, shallow: 0xffd460, glint: 0xfff4c8, crust: 0x7c4f10, speed: .55, flow: .5, kind: 2, glow: 1, clear: 0 }, toxic: { deep: 0x2c3822, shallow: 0x6b7038, glint: 0xd2d09c, crust: 0x8f8f5e, speed: .5, flow: .3, kind: 3, glow: .03, clear: .25 },
  sulfur: { deep: 0x74642c, shallow: 0xab9950, glint: 0xe2d6a6, crust: 0xbfae72, speed: .5, flow: .2, kind: 3, glow: 0, clear: .3 }, quicksand: { deep: 0x9c7c4a, shallow: 0xc9a870, glint: 0xe2cc9c, crust: 0xb8945c, speed: .12, flow: 0, kind: 3, glow: 0, clear: 0 },
  void: { deep: 0x0a0616, shallow: 0x3a2468, glint: 0xcbb2f4, crust: 0x6a4ab4, speed: .3, flow: .3, kind: 4, glow: .5, clear: 0 }, mirror: { deep: 0x757cb4, shallow: 0xd2d8f4, glint: 0xffffff, crust: 0xf4f4ff, speed: .2, flow: 0, kind: 0, glow: 0, clear: .3 },
}
const WAVES = LIGHT + /* glsl */`
in vec3 vWorld; uniform vec4 uArea; uniform sampler2D uChart; uniform sampler2D uFlow; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uGlint; uniform vec3 uCrust; uniform vec4 uKind; uniform vec4 uClear; uniform vec4 uRipple[8];
void main() {
  vec2 p = vWorld.xz, uv = (p - uArea.xy) * uArea.zw; float t = uTime * uKind.x; vec4 slow = texture(uGrain, p * .09 + vec2(t * .004, -t * .003));
  float shore = (texture(uChart, uv).g - .5) * 6. + (slow.r - .5) * .22 + sin(t * 1.25 + slow.b * 9.) * .028 * step(uKind.z, .5), depth = -shore; if (depth < 0.) discard;
  int kind = int(uKind.z + .5); vec2 way = (texture(uFlow, uv).xy * 2. - 1.) * uKind.y; vec3 v = normalize(uEye - vWorld); float far = length(vWorld - uEye), deep = smoothstep(.05, 1.5, depth);
  // Two layers that take turns, so that running water never tears.
  float a0 = fract(t * .42), a1 = fract(t * .42 + .5), turn = abs(a0 * 2. - 1.); vec2 q = p * .23, drift = vec2(t * .017, t * .012);
  vec4 g = mix(texture(uGrain, q - way * a0 * .42 + drift), texture(uGrain, q + .37 - way * a1 * .42 + drift), turn), h = mix(texture(uGrain, q * 2.7 - way * a0 * 1.1 - drift * 2.1), texture(uGrain, q * 2.7 + .61 - way * a1 * 1.1 - drift * 2.1), turn);
  vec3 n = vec3((g.g - .5) * .8 + (h.g - .5) * .5, 0., (g.b - .5) * .8 + (h.b - .5) * .5); float rings = 0.;
  for (int i = 0; i < 8; i++) { vec4 r = uRipple[i]; float age = uTime - r.z; if (age < 0. || age > 2.2 || r.w <= 0.) continue; vec2 d = p - r.xy; float l = length(d) + .001, w = l - age * 1.5, s = sin(w * 13.) * exp(-w * w * 9.) * (1. - age / 2.2) * r.w; n.xz += d / l * s * .8; rings += max(0., s) * .3; }
  vec3 base, c; float alpha = 1., shade = shaded(vWorld, vec3(0, 1, 0));
  if (kind == 1) {
    vec4 cell = texture(uCells, p * .065 + slow.gb * .12), fine = texture(uCells, p * .21 + .3); float crack = smoothstep(.035, .0, cell.g) + .4 * smoothstep(.02, .0, fine.g) * smoothstep(.4, .7, slow.r), frost = smoothstep(.45, .75, g.r * .6 + h.a * .3) * .6;
    base = mix(real(uShallow), real(uDeep), deep * (.75 - frost * .5)); base = mix(base, vec3(.93, .97, 1.), clamp(crack * .7 + frost * .55 + smoothstep(.45, .0, depth) * .6, 0., 1.)); c = lit(base, normalize(vec3(n.x * .14, 1., n.z * .14)), v, vWorld, 1., .9 - frost * .5, 0., shade, 0.);
  } else if (kind == 2) {
    // A dark skin that breaks open; the seams glow and grow wider where it runs.
    vec4 cell = mix(texture(uCells, p * .075 - way * a0 * .13 + drift * .5), texture(uCells, p * .075 + .4 - way * a1 * .13 + drift * .5), turn); float heat = smoothstep(.36, .02, cell.g + (h.r - .5) * .3) + smoothstep(.56, .8, g.r) * .8 + smoothstep(.35, .0, depth) * .5; heat = clamp(heat, 0., 1.4);
    base = real(uCrust) * (.6 + .8 * h.r); vec3 hot = mix(real(uDeep), real(uShallow), smoothstep(.35, 1., heat)); hot = mix(hot, real(uGlint), smoothstep(1., 1.35, heat)); c = lit(base, normalize(vec3(n.x, 1., n.z)), v, vWorld, 1., .35, 0., shade, 0.) + hot * smoothstep(.1, .8, heat) * uKind.w * 1.2;
  } else if (kind == 4) {
    float s = texture(uGrain, p * .05 + vec2(g.r, h.r) * .22 + t * .01).r, star = smoothstep(.8, .86, texture(uGrain, p * .9).a) * step(.6, hash2(floor(p * 5.))) * (.5 + .5 * sin(uTime * 2. + hash2(floor(p * 5.)) * 40.)); base = mix(real(uDeep), real(uShallow), smoothstep(.42, .8, s) * (1. - deep * .3)); c = base * .8 + real(uCrust) * smoothstep(.55, .85, s) * .5 * uKind.w + real(uGlint) * (star * 1.2 + smoothstep(.22, .0, depth) * .5);
  } else {
    float sky = 1. - max(0., v.y), fresnel = .04 + .96 * pow(sky, 5.); base = mix(real(uShallow), real(uDeep), deep); base *= .86 + .3 * g.r; vec3 m = normalize(vec3(n.x * .55, 1., n.z * .55));
    float foam = 0.; if (kind == 0) { float bands = sin(depth * 8.5 + t * 1.5 + g.r * 7.) * .5 + .5; foam = smoothstep(.5, .85, bands * .55 + h.a * .55) * smoothstep(.75, .05, depth) * .8 + smoothstep(.12, .0, depth) * .7; foam += smoothstep(.72, .86, h.r * .55 + length(way) * .32 + g.a * .12) * .55 * step(.05, length(way)); }
    else { vec4 cell = texture(uCells, p * .1 + drift * .4 + g.gb * .1); foam = smoothstep(.5, .72, cell.b * .5 + g.r * .5) * .55 * smoothstep(.02, .2, cell.g) + smoothstep(.2, .0, depth) * .5; }
    base = mix(base, real(uCrust), clamp(foam + rings, 0., .95)); c = lit(base, m, v, vWorld, 1., kind == 0 ? .82 - foam * .5 : .5, 0., shade, 0.); c = mix(c, mirrored(reflect(-v, m)) * .9, fresnel * (kind == 0 ? .6 : .3)) + base * uKind.w;
    // Sparks of the sun on the crests.
    float spark = smoothstep(.82, .97, h.a * .5 + g.a * .5) * pow(max(0., dot(normalize(vec3(n.x * 1.6, 1., n.z * 1.6)), normalize(v + uSunWay))), 18.); c += real(uGlint) * spark * 2.2 * shade * step(uKind.z, .5);
    alpha = mix(smoothstep(.0, .55, depth) * .72 + .26 * deep + foam * .4, 1., 1. - uClear.x);
  }
  alpha *= smoothstep(0., .05, depth); alpha = clamp(alpha, 0., 1.); outColor = vec4(finished(hazy(c, vWorld)) * alpha, alpha);
}`
const BLADES = COMMON + GROUND + /* glsl */`
uniform sampler2D uGrain; uniform float uShown; in vec3 position; in vec4 world0; in vec4 world1; uniform mat4 viewProjection; uniform vec4 uPress[16]; out vec3 vWorld; out vec3 vTone; out float vUp; out vec3 vHead;
void main() {
  // world0: where, how tall; world1: which way it is turned, what it is, a number of its own, how dry.
  float a = world1.x, c = cos(a), s = sin(a), up = position.y; bool head = up > 2.; if (head && world1.y < .5) { gl_Position = vec4(0., 0., -2., 1.); return; }
  float grown = clamp((uShown - float(gl_InstanceID)) / (uShown * .12 + 1.), 0., 1.); vec3 q = position * world0.w * grown; vHead = vec3(0.);
  if (head) { // A stem's end, and on it a disk that looks outwards a little.
    float k = floor((position.x + 2.) * .25), b = a + k * 2.1 + .6, r = (.045 + .028 * fract(world1.z * (3.7 + k * 5.))) * grown; vec2 corner = vec2(position.x - 4. * k, position.z); vec3 out_ = normalize(vec3(cos(b), -.4, sin(b)));
    q = vec3(cos(b) * (.2 + .16 * k), .74 + .14 * k, sin(b) * (.2 + .16 * k)) * world0.w * grown + (vec3(-sin(b), 0., cos(b)) * corner.x + out_ * corner.y) * r; a = 0.; c = 1.; s = 0.; up = .8; vHead = vec3(corner, 1.);
  }
  vec3 at = vec3(world0.x + c * q.x - s * q.z, world0.y + q.y, world0.z + s * q.x + c * q.z);
  float bend = up * up; vec2 push = blown(at) * .2 * bend * world0.w;
  // Whoever walks through it, and whatever goes off near it, bends it away.
  for (int i = 0; i < 16; i++) { vec4 w = uPress[i]; if (w.w <= 0.) continue; vec2 d = world0.xz - w.xy; float l = length(d); if (l < w.z) push += d / (l + .05) * (1. - l / w.z) * w.w * bend; }
  float l = min(length(push), world0.w * .85); push = length(push) > 0. ? normalize(push + 1e-5) * l : vec2(0); at.xz += push; at.y -= l * l * .5 / max(.1, world0.w);
  vec4 wide = textureLod(uGrain, world0.xz * .034, 0.), mid = textureLod(uGrain, world0.xz * .13 + .31, 1.); vec3 tone = turfAt(world0.xz, wide, mid); tone = mix(tone, real(uTurfC), world1.w * .55) * (.86 + .3 * fract(world1.z * 7.13));
  vWorld = at; vUp = up; vTone = tone * mix(.5, 1.34, up); if (head) vTone = real(rgbOf(world1.y)) * 1.15; gl_Position = viewProjection * vec4(at, 1.);
}`
const BLADE_LIGHT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vTone; in float vUp; in vec3 vHead; void main() {
  vec3 tone = vTone; if (vHead.z > .5) { float r = length(vHead.xy); if (r > .76 + .24 * cos(atan(vHead.y, vHead.x) * 5.)) discard; tone = mix(vec3(.62, .38, .07), tone * (.72 + .4 * r), smoothstep(.2, .32, r)); }
  vec3 v = normalize(uEye - vWorld), n = vec3(0, 1, 0); float shade = shaded(vWorld, n); outColor = vec4(finished(hazy(lit(tone, n, v, vWorld, .55 + .45 * vUp, .04, 0., shade, .35 * vUp), vWorld)), 1.); }`

/** Something that presses the grass down: where, how wide, how hard; and when it is over. */
interface Press { x: number; z: number; r: number; hard: number; until: number; from: number; grows: number }
export class Land {
  readonly ground: Mesh; readonly waters: Mesh[] = []; private readonly tufts: Mesh | null = null
  private readonly engine: Engine; private readonly material: ShaderMaterial; private blades: ShaderMaterial | null = null
  private readonly chartTexture: RawTexture; private readonly toneTexture: RawTexture; private readonly chartData: Uint8Array; private readonly toneData: Uint8Array
  private readonly press = new Float32Array(64); private readonly pushes: Press[] = []; private readonly ripple = new Float32Array(32); private drop = 0
  constructor(private readonly scene: Scene, private readonly light: Daylight, readonly chart: Chart, quality: number) {
    const engine = this.engine = scene.getEngine() as Engine, { nx, nz, soil } = chart, n = nx * nz
    this.chartData = new Uint8Array(n * 4); this.toneData = new Uint8Array(n * 4); const over = new Uint8Array(n * 4), kinds = new Uint8Array(n * 4), flow = new Uint8Array(n * 4), byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
    for (let k = 0; k < n; k++) { const q = k * 4; for (let i = 0; i < 4; i++) over[q + i] = byte(chart.over[q + i]); kinds[q] = byte(chart.grows[k]); kinds[q + 1] = byte(chart.paved[k]); kinds[q + 2] = byte(chart.open[k]); kinds[q + 3] = 255; flow[q] = byte(chart.flow[k * 2] * .5 + .5); flow[q + 1] = byte(chart.flow[k * 2 + 1] * .5 + .5); flow[q + 3] = 255 }
    // The edge of the picture has nothing on it, for that is what is seen beyond it.
    for (let k = 0; k < n; k++) { const i = k % nx, j = Math.floor(k / nx); if ((i === 0 || j === 0 || i === nx - 1 || j === nz - 1) && chart.shore[k] > 0) over[k * 4 + 3] = 0 }
    const picture = (data: Uint8Array) => { const t = new RawTexture(data, nx, nz, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return t }
    this.fill(); this.chartTexture = picture(this.chartData); this.toneTexture = picture(this.toneData)
    const material = this.material = light.material(scene, 'ground', VERTEX, FRAGMENT, { attributes: ['normal'], uniforms: ['uArea', 'uTurfA', 'uTurfB', 'uTurfC', 'uSoil', 'uLand', 'uRock', 'uHigh', 'uQuake'], samplers: ['uChart', 'uOver', 'uTone', 'uKinds'] })
    this.tones(material); const v = (c: number) => new Vector3(...rgb(c)); material.setVector3('uRock', v(soil.rock)).setVector3('uHigh', v(soil.high)).setVector4('uQuake', new Vector4(0, 0, 0, 0)).setTexture('uChart', this.chartTexture).setTexture('uOver', picture(over)).setTexture('uTone', this.toneTexture).setTexture('uKinds', picture(kinds))
    this.ground = this.lay(material)
    // ---- water, one sheet for every fluid
    for (const [f, fluid] of FLUIDS_LIST.entries()) {
      const position: number[] = [], index: number[] = [], step = 2, y = .012
      for (let j = 0; j < nz - step; j += step) for (let i = 0; i < nx - step; i += step) { let wet = false; for (let b = 0; b <= step && !wet; b++) for (let a = 0; a <= step; a++) { const k = (j + b) * nx + i + a; if (chart.fluid[k] === f && chart.shore[k] < .3) { wet = true; break } } if (!wet) continue; const x = chart.x0 + i * CELL, z = chart.z0 + j * CELL, w = step * CELL, at = position.length / 3; const x0 = i ? x : x - 60, x1 = i + step >= nx - step ? x + w + 60 : x + w, z0 = j ? z : z - 60; position.push(x0, y, z0, x0, y, z + w, x1, y, z + w, x1, y, z0); index.push(at, at + 1, at + 2, at, at + 2, at + 3) }
      if (!index.length) continue
      const w = WATERS[fluid], mesh = new Mesh('water ' + fluid, scene), solid = w.clear === 0 && w.kind !== 0; mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(position), 'position', false, undefined, 3)); mesh.setIndices(index, position.length / 3)
      const m = mesh.material = light.material(scene, 'water ' + fluid, `precision highp float; in vec3 position; uniform mat4 viewProjection; out vec3 vWorld; void main() { vWorld = position; gl_Position = viewProjection * vec4(position, 1.); }`, WAVES, { uniforms: ['uArea', 'uDeep', 'uShallow', 'uGlint', 'uCrust', 'uKind', 'uClear', 'uRipple'], samplers: ['uChart', 'uFlow'], blend: true, mixed: true })
      m.setVector4('uArea', this.area()).setVector3('uDeep', v(w.deep)).setVector3('uShallow', v(w.shallow)).setVector3('uGlint', v(w.glint)).setVector3('uCrust', v(w.crust)).setVector4('uKind', new Vector4(w.speed, w.flow, w.kind, w.glow)).setVector4('uClear', new Vector4(w.clear, 0, 0, 0)).setArray4('uRipple', this.ripple as unknown as number[]).setTexture('uChart', this.chartTexture).setTexture('uFlow', picture(flow))
      m.zOffset = -1; mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false; mesh.alphaIndex = solid ? -2 : -1; this.waters.push(mesh)
    }
    if (quality > 0) this.tufts = this.grow(quality)
  }
  private area() { const { chart: c } = this; return new Vector4(c.x0, c.z0, 1 / (c.nx * CELL), 1 / (c.nz * CELL)) }
  private tones(m: ShaderMaterial) { const { soil, scene } = this.chart, v = (c: number) => new Vector3(...rgb(c)); m.setVector4('uArea', this.area()).setVector3('uTurfA', v(soil.turf[0])).setVector3('uTurfB', v(soil.turf[1])).setVector3('uTurfC', v(soil.turf[2])).setVector3('uSoil', v(soil.soil)).setVector4('uLand', new Vector4(soil.lush, this.chart.map.biome === 'snow' ? .25 : 1, Math.max(.8, scene.relief), scene.pools.some(p => p.fluid === 'lava' || p.fluid === 'void' || p.fluid === 'gold') ? .3 : 1)) }
  /** Writes the roads and shores into their pictures. */
  private fill() {
    const { chart, chartData: a, toneData: b } = this, { soil } = chart, kinds = Object.values(SURFACES), tones = Object.entries(SURFACES).map(([, s]): Rgb => rgb(s.tone ?? (s.laid ? soil.stone : soil.road))), byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
    for (let k = 0; k < chart.road.length; k++) { const q = k * 4, s = chart.surface[k], w = kinds[s], t = tones[s]; a[q] = byte(chart.road[k] / 4 + .5); a[q + 1] = byte(chart.shore[k] / 6 + .5); a[q + 2] = byte(w.laid); a[q + 3] = byte(w.rough); b[q] = byte(t[0]); b[q + 1] = byte(t[1]); b[q + 2] = byte(t[2]); b[q + 3] = byte(w.soft) }
  }
  /** Other roads are open now. */
  reroute(closed: ReadonlySet<number>) { this.chart.roads(closed); this.fill(); for (const [t, d] of [[this.chartTexture, this.chartData], [this.toneTexture, this.toneData]] as const) t.update(d) }
  private lay(material: ShaderMaterial) {
    const { chart, engine } = this, { map } = chart, axis = (size: number, far: number) => { const out: number[] = []; for (let v = -far; v < -14; v += 2) out.push(v); for (let v = -14; v < size + 14; v += .5) out.push(v); for (let v = size + 14; v <= size + far; v += 2) out.push(v); return out }
    const xs = axis(map.width, 72), zs = axis(map.height, 72), nx = xs.length, nz = zs.length, position = new Float32Array(nx * nz * 3), normal = new Float32Array(nx * nz * 3), index = new Uint32Array((nx - 1) * (nz - 1) * 6)
    for (let j = 0, q = 0; j < nz; j++) for (let i = 0; i < nx; i++, q += 3) { const x = xs[i], z = zs[j], s = chart.value(chart.shore, x, z); position[q] = x; position[q + 1] = chart.height(x, z) - .42 * smoothstep(.12, 1.3, -s) - (s < .12 ? .03 * smoothstep(.12, -.1, s) : 0); position[q + 2] = z }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const at = (a: number, b: number) => (Math.min(nz - 1, Math.max(0, b)) * nx + Math.min(nx - 1, Math.max(0, a))) * 3, l = at(i - 1, j), r = at(i + 1, j), u = at(i, j - 1), d = at(i, j + 1), gx = (position[r + 1] - position[l + 1]) / (position[r] - position[l] || 1), gz = (position[d + 1] - position[u + 1]) / (position[d + 2] - position[u + 2] || 1), len = Math.hypot(gx, 1, gz), q = at(i, j); normal[q] = -gx / len; normal[q + 1] = 1 / len; normal[q + 2] = -gz / len }
    let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; index[q++] = a; index[q++] = a + nx; index[q++] = a + 1; index[q++] = a + 1; index[q++] = a + nx; index[q++] = a + nx + 1 }
    const mesh = new Mesh('ground', this.scene); mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, normal, 'normal', false, undefined, 3)); mesh.setIndices(index, nx * nz); mesh.material = material; mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false
    return mesh
  }
  /** Tufts of grass, reeds and flowers, thick where nobody walks. */
  private grow(quality: number) {
    const { chart, scene, engine } = this, { map, soil } = chart, { biome } = map, many = Math.round((quality > 2 ? 11500 : quality > 1 ? 7500 : 3000) * Math.max(.05, soil.lush)), mesh = new Mesh('blades', scene)
    const position: number[] = [], index: number[] = [], flowers = { meadow: [0xf2ecdc, 0xe2b34a, 0xc27078, 0x8a86cc], swamp: [0xd8c890], storm: [0xe8e4d8, 0x9aa0d0], shadow: [0xa090d8], crystal: [0xb8a8ec, 0x9cc8e4] }[biome as string]
    // One tuft: blades that lean outwards around a spot, for it is seen from above, each of two bent pieces.
    for (let k = 0; k < (quality > 2 ? 7 : 5); k++) { const a = k * 2.4, r = .04 + (k % 3) * .05, c = Math.cos(a), s = Math.sin(a), h = .62 + ((k * 5) % 7) / 16, lean = .16 + (k % 4) * .15, w = .085, at = position.length / 3, side = [-s * w, c * w]; const p = (t: number, q: number) => position.push(c * (r + lean * t * t * 1.9) + side[0] * q, h * t * (1 - .2 * t * lean), s * (r + lean * t * t * 1.9) + side[1] * q); p(0, -.7); p(0, .7); p(.5, -1); p(.5, 1); p(1, 0); index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4) }
    // And three blossoms that stay shut in most of them: x is their number times four and one corner, a height of 3 tells them from leaves.
    if (flowers) for (let k = 0; k < 3; k++) { const at = position.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) position.push(k * 4 + u, 3, v); index.push(at, at + 1, at + 2, at, at + 2, at + 3) }
    const data = new Float32Array(many * 4), more = new Float32Array(many * 4)
    let seed = 7, n = 0; const roll = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = Math.imul(seed ^ seed >>> 13, 0x5bd1e995); t ^= t >>> 15; return (t >>> 0) / 4294967296 }
    for (let tries = 0; n < many && tries < many * 9; tries++) {
      const close = roll() < .8, x = close ? -9 + roll() * (map.width + 18) : -30 + roll() * (map.width + 60), z = close ? -10 + roll() * (map.height + 17) : -34 + roll() * (map.height + 44), k = chart.index(x, z); if (k < 0) continue
      const road = chart.road[k], shore = chart.shore[k]; if (road < .16 || shore < .12 || chart.grows[k] < .5 || chart.over[k * 4 + 3] > .6 && chart.paved[k] > .2) continue
      // It grows in patches, and stands tallest where no foot and no wheel comes by.
      const thick = noise2(x * .23, z * .23, 21) * .7 + noise2(x * .8, z * .8, 22) * .3, shy = smoothstep(.1, 1.7, road); if (roll() > (.12 + thick) * (.4 + .6 * shy) + (shore < 1.6 ? .35 : 0) + (road < .5 ? .5 : 0)) continue
      if (map.pads.some(p => Math.hypot(p.x - x, p.z - z) < PAD_RADIUS + .16)) continue
      const reeds = shore < 1.1 && biome !== 'snow' && biome !== 'volcano', tall = (reeds ? .42 + roll() * .4 : road < .5 ? .13 + roll() * .12 : .19 + roll() * .16 + thick * .14) * (biome === 'desert' ? 1.2 : 1), q = n * 4, bloom = flowers && !reeds && roll() < (noise2(x * .19, z * .19, 33) > .62 ? .55 : .035) ? flowers[Math.floor(noise2(x * .3, z * .3, 31) * flowers.length * .999)] : 0
      data[q] = x; data[q + 1] = chart.height(x, z) - .02; data[q + 2] = z; data[q + 3] = tall; more[q] = roll() * 6.283; more[q + 1] = bloom; more[q + 2] = roll(); more[q + 3] = Math.max(0, roll() * 1.5 - .6); n++
    }
    mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(position), 'position', false, undefined, 3)); mesh.setIndices(index, position.length / 3)
    const material = this.light.material(scene, 'blades', BLADES, BLADE_LIGHT, { attributes: ['world0', 'world1'], uniforms: ['uArea', 'uTurfA', 'uTurfB', 'uTurfC', 'uSoil', 'uLand', 'uPress', 'uShown'], both: true }); this.tones(material); material.setArray4('uPress', this.press as unknown as number[]); this.blades = material
    mesh.material = material; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.isPickable = false; mesh.setVerticesBuffer(new VertexBuffer(engine, data, 'world0', false, undefined, 4, true)); mesh.setVerticesBuffer(new VertexBuffer(engine, more, 'world1', false, undefined, 4, true)); mesh.forcedInstanceCount = this.grown = n; material.setFloat('uShown', n * 1.2 + 9)
    return mesh
  }
  /** Presses the grass down at a spot: a foot for a moment, a blast in a ring that runs outwards. */
  stir(x: number, z: number, r: number, hard: number, now: number, seconds = .5, grows = 0) { if (this.pushes.length > 40) this.pushes.shift(); this.pushes.push({ x, z, r, hard, from: now, until: now + seconds, grows }) }
  /** Rings on the water where something has fallen in or stepped. */
  splash(x: number, z: number, now: number, much = 1) { const q = this.drop++ % 8 * 4; this.ripple[q] = x; this.ripple[q + 1] = z; this.ripple[q + 2] = now; this.ripple[q + 3] = much }
  /** Cracks open in the ground around a spot. */
  crack(x: number, z: number, r: number, much: number) { this.material.setVector4('uQuake', new Vector4(x, z, r, much)) }
  private grown = 0
  /** `feet` are those heavy enough to bend grass right now: x, z, how wide. From far away every second tuft is enough; they stand in no
   *  order, so that it thins out evenly. */
  tick(now: number, feet: readonly number[] = [], distance = 0) {
    if (this.tufts) { const share = 1 - .45 * smoothstep(16, 46, distance), shown = this.grown * share; this.tufts.forcedInstanceCount = Math.ceil(shown); this.blades?.setFloat('uShown', share > .99 ? this.grown * 1.2 + 9 : shown) }
    const { press, pushes } = this; let n = 0; press.fill(0)
    for (let k = pushes.length - 1; k >= 0 && n < 16; k--) { const p = pushes[k], t = (now - p.from) / (p.until - p.from); if (t >= 1 || t < 0) { pushes.splice(k, 1); continue } press.set([p.x, p.z, p.r * (1 + p.grows * t), p.hard * (1 - t) ** 1.4], n++ * 4) }
    for (let k = 0; k + 2 < feet.length && n < 16; k += 3) press.set([feet[k], feet[k + 1], feet[k + 2], .3], n++ * 4)
    if (this.tufts) this.blades?.setArray4('uPress', press as unknown as number[]); for (const w of this.waters) (w.material as ShaderMaterial).setArray4('uRipple', this.ripple as unknown as number[])
  }
  dispose() { for (const m of [this.ground, this.tufts, ...this.waters]) m?.dispose(false, true) }
}
