// The light over the kingdom: a warm sun with soft shadows, the colour of the sky from above and of the soil from below, and all the
// weather that lies on things: snow on ledges, rain that darkens stone and makes it shine, wind that goes through leaves and flags.
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { COMMON as BASE, FLASHES, Light } from '../../interstellar-defense/scene/shade'

export { colorOf, type Mood } from '../../interstellar-defense/scene/shade'
export const COMMON = BASE + /* glsl */`
uniform vec4 uWind; uniform vec4 uWeather;
/** How far the wind bends something at a spot, right now. */
vec2 blown(vec3 at) { float gust = sin(uTime * .9 + at.x * .21 + at.z * .17) * .5 + .5, quick = sin(uTime * 3.1 + at.x * 1.3 + at.z * 1.7); return uWind.xy * uWind.z * (.35 + gust * .8 + quick * .16) + vec2(quick, sin(uTime * 2.3 + at.z * 1.9 - at.x)) * .05 * uWind.z; }
vec3 rgbOf(float c) { return vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.; }
`
/** What a glow looks like on snow or sand (`uAir.z`): deeper in its own colour, and a green one turned towards moss, or it would shout. */
export const VIVID = /* glsl */`
vec3 vivid(vec3 c) {
  float hi = max(.01, max(c.r, max(c.g, c.b))), green = clamp((c.g - max(c.r, c.b)) / hi * 2.2, 0., 1.);
  vec3 deep = c * c / hi; deep = mix(deep, deep * vec3(1., .54, .9) + deep.g * vec3(.07, 0., .1), green); return mix(c, deep, uAir.z);
}`
/** The colours of a fire that burns in this colour, from its dying rim at 0 to its heart at 1: the heart leans to the neighbour colour, not to white. */
export const BURN = /* glsl */`
vec3 burning(vec3 c, float heat) {
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); vec3 q = (c - lo) / max(.001, hi - lo), core = (pow(q, vec3(.24)) * .88 + .12) * 1.75, mid = (pow(q, vec3(.62)) * .97 + .03) * 1.3, rim = q * vec3(.42, .3, .34) + .015;
  return mix(mix(rim, mid, smoothstep(.06, .5, heat)), core, smoothstep(.56, 1., heat));
}
`
export const LIGHT = COMMON + /* glsl */`
uniform mat4 uShade; uniform vec4 uShadeMap; uniform sampler2DShadow uShadow;
uniform vec4 uFlash[${FLASHES * 2}];
uniform sampler2D uGrain; uniform sampler2D uCells; uniform vec4 uMist;
layout(location = 0) out vec4 outColor;
/** The shadows of clouds that drift over the country. */
float clouds(vec2 at) { return uWind.w <= 0. ? 1. : 1. - uWind.w * smoothstep(.47, .64, texture(uGrain, at * .0085 + uWind.xy * uTime * .0042).r * .72 + texture(uGrain, at * .021 + uWind.xy * uTime * .0058).g * .28); }
float shaded(vec3 world, vec3 normal) {
  #ifdef SHADOWS
  vec3 at = (uShade * vec4(world + normal * uShadeMap.z, 1.)).xyz; vec2 uv = at.xy * .5 + .5;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. || at.z > 1.) return clouds(world.xz);
  float z = at.z * .5 + .5 - uShadeMap.w, s = 0., d = uShadeMap.x;
  #ifdef SOFT
  // Eight looks around the spot, turned a little differently for every point, so that the edge is soft and not striped.
  float a = 6.283 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), c = cos(a) * d * 1.9, e = sin(a) * d * 1.9; mat2 r = mat2(c, e, -e, c);
  s += texture(uShadow, vec3(uv + r * vec2(-.326, -.406), z)) + texture(uShadow, vec3(uv + r * vec2(-.840, -.074), z)) + texture(uShadow, vec3(uv + r * vec2(-.696, .457), z)) + texture(uShadow, vec3(uv + r * vec2(-.203, .621), z));
  s += texture(uShadow, vec3(uv + r * vec2(.962, -.195), z)) + texture(uShadow, vec3(uv + r * vec2(.473, -.480), z)) + texture(uShadow, vec3(uv + r * vec2(.519, .767), z)) + texture(uShadow, vec3(uv + r * vec2(.185, -.893), z)); s *= .125;
  #else
  s = (texture(uShadow, vec3(uv + vec2(-.6, -.4) * d, z)) + texture(uShadow, vec3(uv + vec2(.6, .4) * d, z)) + texture(uShadow, vec3(uv + vec2(-.4, .6) * d, z)) + texture(uShadow, vec3(uv + vec2(.4, -.6) * d, z))) * .25;
  #endif
  vec2 rim = smoothstep(vec2(.5), vec2(.42), abs(uv - .5)); return mix(1., s, rim.x * rim.y) * clouds(world.xz);
  #else
  return 1.;
  #endif
}
/** What a shiny surface sees when it looks somewhere. */
vec3 mirrored(vec3 way) { float up = way.y; vec3 c = mix(uHaze * .7 + .05, uSkyColor * .95 + .08, smoothstep(0., .7, up)); c = mix(c, uGroundColor * .5, smoothstep(.05, -.3, up)); return c + uSunColor * pow(max(0., dot(way, uSunWay)), 60.) * 2.; }
vec3 flashes(vec3 world, vec3 n, vec3 base) {
  vec3 sum = vec3(0);
  for (int i = 0; i < ${FLASHES}; i++) { vec4 at = uFlash[i * 2]; if (at.w <= 0.) continue; vec3 d = at.xyz - world; float r = dot(d, d) / (at.w * at.w); if (r < 1.) sum += uFlash[i * 2 + 1].rgb * (1. - r) * (1. - r) * (.35 + .65 * max(0., dot(n, normalize(d)))); }
  return sum * base;
}
/** \`thin\` is how much of the sun behind something comes through it: leaves, ears, cloth. */
vec3 lit(vec3 base, vec3 n, vec3 v, vec3 world, float open, float gloss, float metal, float shade, float thin) {
  float sun = dot(n, uSunWay), soft = smoothstep(-.16, .92, sun), up = n.y * .5 + .5, turn = soft * (1. - soft) * 4.;
  // Where light turns into shadow it is a little warmer, as if it had gone under the skin; the shadow itself takes the colour of the sky.
  vec3 light = uSunColor * soft * shade * (1. + vec3(.1, .0, -.07) * turn), air = mix(uGroundColor, mix(uSkyColor, vec3(dot(uSkyColor, vec3(.3, .5, .2))), .4), up) * open;
  light += air + uSunColor * thin * shade * pow(max(0., dot(-v, uSunWay)) * .6 + .4 * max(0., -sun), 1.5);
  vec3 h = normalize(v + uSunWay); float rough = 1. - gloss * .92, a = rough * rough, nh = max(0., dot(n, h)), nv = max(.04, dot(n, v)), k = a * a / (3.1416 * pow(nh * nh * (a * a - 1.) + 1., 2.) + 1e-4), fresnel = pow(1. - nv, 5.);
  vec3 f0 = mix(vec3(.04), base, metal), spec = (f0 + (1. - f0) * fresnel * gloss) * k * .25 * max(0., sun) * uSunColor * shade;
  vec3 seen = mirrored(reflect(-v, n)) * mix(f0, vec3(1), fresnel * (.25 + .75 * gloss)) * (gloss * gloss * .9 + .05) * (1. + metal * .9) * open;
  return base * light * (1. - metal * .5) + min(spec, vec3(6)) + seen + flashes(world, n, base);
}
vec3 hazy(vec3 c, vec3 world) {
  vec3 d = world - uEye; float far = length(d), t = 1. - exp(-pow(max(0., far - uAir.x) * uAir.y, 1.5));
  // Two sheets of mist hang over the ground and drift past each other. What stands in them comes out of them softly: their surface cuts
  // through nothing.
  if (uMist.x > 0.) {
    vec2 back = d.xz / min(-.08, d.y); float clear = 1. - min(1., t);
    for (int i = 0; i < 2; i++) {
      float high = (.45 + 1.1 * float(i)) * uMist.y, deep = clamp((high - world.y) / (.75 * uMist.y), 0., 1.); if (deep <= 0.) continue;
      vec2 at = world.xz + back * (high - world.y) + uTime * (i == 0 ? vec2(.22, .05) : vec2(.34, -.07));
      float bank = texture(uGrain, at * .013 + float(i) * .37, 2.5).r * .62 + texture(uGrain, at * .041, 2.).g * .38; clear *= 1. - uMist.x * deep * deep * (3. - 2. * deep) * (.22 + .78 * smoothstep(.3, .72, bank));
    }
    t = 1. - clear;
  }
  vec3 way = d / max(far, 1e-3); return mix(c, uHaze + uSunColor * .2 * pow(max(0., dot(way, uSunWay)), 6.), min(1., t));
}
`
export interface Extra { attributes?: string[]; uniforms?: string[]; samplers?: string[]; defines?: string[]; blend?: boolean; add?: boolean; mixed?: boolean; both?: boolean; lit?: boolean }
export class Daylight extends Light {
  /** Up to where the air is clear, how thick it is beyond, and how pale the ground is (see `climate`). */
  override readonly air = new Vector4(60, .006, 0, 1)
  /** Where the wind blows to, how strong it is, and how dark the shadows of the clouds are. */
  readonly wind = new Vector4(.8, .5, 1, 0)
  /** Snow that lies, wetness, ash and dust, and how dark it is (0 noon, 1 night). */
  readonly weather = new Vector4(0, 0, 0, 0)
  /** Low mist, steam or blown sand: how thick it hangs there, and how high (1 is a metre and a half). */
  readonly mist = new Vector4(0, 1, 0, 0)
  grain: Texture | null = null; cells: Texture | null = null
  override material(scene: Scene, name: string, vertex: string, fragment: string, extra: Extra = {}): ShaderMaterial {
    const { lit = true, uniforms = [], samplers = [] } = extra, material = super.material(scene, name, vertex, fragment, { ...extra, uniforms: ['uWind', 'uWeather', 'uMist', ...uniforms], samplers: [...lit ? ['uGrain', 'uCells'] : [], ...samplers] })
    material.setVector4('uWind', this.wind).setVector4('uWeather', this.weather).setVector4('uMist', this.mist)
    if (lit && this.grain && this.cells) material.setTexture('uGrain', this.grain).setTexture('uCells', this.cells)
    return material
  }
}
