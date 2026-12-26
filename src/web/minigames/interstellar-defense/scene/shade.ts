// The light everything stands in. All shaders share it: one sun with shadows, the sky above and the ground below, haze in the
// distance, and a handful of flashes that light up whatever happens to be near an explosion.
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'

export const FLASHES = 8
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform vec3 uEye; uniform float uTime;
uniform vec3 uSunWay, uSunColor, uSkyColor, uGroundColor, uHaze; uniform vec4 uAir;
uniform vec3 uTeams[3]; uniform vec3 uTones[3];
/** Paint a side has earned: its colour, and how strongly it covers whatever takes it. */
uniform vec4 uDyes[3];
vec3 spin(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
vec4 chain(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float noise2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
#ifdef DIRECT
/** The same curve as the pictures with all their finish have, but at once. */
vec3 curved(vec3 c) {
  c = max(vec3(0), c * uAir.w); float low = min(c.r, min(c.g, c.b)); c -= low < .08 ? low - 6.25 * low * low : .04; float peak = max(c.r, max(c.g, c.b));
  if (peak > .76) { float next = 1. - .0576 / (peak - .52); c = mix(c * next / peak, vec3(next), 1. - 1. / (.15 * (peak - next) + 1.)); }
  return clamp(c, 0., 1.);
}
/** For whatever covers what is behind it. */
vec3 whole(vec3 c) { return clamp((pow(curved(c), vec3(1. / 2.2)) - .5) * 1.1 + .49, 0., 1.); }
#else
vec3 whole(vec3 c) { return max(vec3(0), c); }
#endif
vec3 finished(vec3 c) {
  // Light that is added on top of a finished picture counts for more.
  #if defined(DIRECT) && defined(VEILED)
  return pow(curved(c), vec3(1. / 1.45)) * .6;
  #else
  return whole(c);
  #endif
}
vec3 real(vec3 c) { return pow(c, vec3(2.2)); }
float fbm2(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise2(p); p = p * 2.03 + 17.3; a *= .5; } return s; }
`
/** Where flashes burn and how bright; the last number is one divided by the square of how far one reaches. The fourth number of the first one says how many there are: often none, and then nobody has to look for them. */
const GLARE = /* glsl */`
uniform vec4 uFlash[${FLASHES * 2}];
vec3 flashes(vec3 world, vec3 n) {
  vec3 sum = vec3(0); if (uFlash[0].w < .5) return sum;
  for (int i = 0; i < ${FLASHES}; i++) {
    vec3 d = uFlash[i * 2].xyz - world; float k = 1. - dot(d, d) * uFlash[i * 2 + 1].w;
    #ifdef DIRECT
    k = max(0., k); sum += uFlash[i * 2 + 1].rgb * (k * k * .72);
    #else
    if (k > 0.) sum += uFlash[i * 2 + 1].rgb * (k * k * (.35 + .65 * max(0., dot(n, normalize(d)))));
    #endif
  }
  return sum;
}
`
/** For wide surfaces with many corners, ground and cliffs: the corners carry the light of the flashes and where it comes from, so that not every single
 *  dot has to ask for it. A corner calls `glared(world)`, and a fragment with `GLARED` in front of LIGHT takes it from there. */
export const GLARING = GLARE + /* glsl */`
out highp vec3 vGlare; out highp vec3 vToward;
void glared(vec3 world) {
  vGlare = vToward = vec3(0); if (uFlash[0].w < .5) return;
  for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlash[i * 2].xyz - world, c = uFlash[i * 2 + 1].rgb; float k = max(0., 1. - dot(d, d) * uFlash[i * 2 + 1].w); k *= k; vGlare += c * k; vToward += d * (k * (c.r + c.g + c.b) / max(.05, length(d))); }
}
`
export const GLARED = `
in highp vec3 vGlare; in highp vec3 vToward;
#define GLARE_AT(world, n) (vGlare * (.35 + .65 * max(0., dot(n, vToward)) / max(1e-4, length(vToward))))
`
/** For surfaces. `lit` wants a colour of the real world, not one of the screen. */
export const LIGHT = COMMON + GLARE + /* glsl */`
#ifndef GLARE_AT
#define GLARE_AT(world, n) flashes(world, n)
#endif
uniform mat4 uShade; uniform vec4 uShadeMap; uniform sampler2DShadow uShadow;
layout(location = 0) out vec4 outColor;
#ifdef SOFT
/** How much of four spots around this one lies in the shadow of something. */
float beside(vec2 uv, float z, vec2 d) { return 1. - .25 * (texture(uShadow, vec3(uv + d, z)) + texture(uShadow, vec3(uv - d, z)) + texture(uShadow, vec3(uv + vec2(d.x, -d.y), z)) + texture(uShadow, vec3(uv + vec2(-d.x, d.y), z))); }
float blocked(vec2 uv, float z, float d) { return beside(uv, z, vec2(d)); }
#endif
float shaded(vec3 world, vec3 normal) {
  #ifdef SHADOWS
  vec3 at = (uShade * vec4(world + normal * uShadeMap.z, 1.)).xyz; vec2 uv = at.xy * .5 + .5;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. || at.z > 1.) return 1.;
  float z = at.z * .5 + .5 - uShadeMap.w, s = 0., d = uShadeMap.x;
  #ifdef SOFT
  // What stands close above throws a clean edge, what is high above a soft one. Most of the picture lies in full light and is done after eight looks.
  float high = z - uShadeMap.y, wide = clamp(.033 / uShadeMap.z, .8, 2.) * d, all = blocked(uv, z, .5 * d), tall = blocked(uv, high, 1.5 * wide);
  if (all + tall <= 0.) return 1.;
  #ifdef SOFTER
  if (tall > 0. && tall < 1.) tall = tall * .25 + (blocked(uv, high, .5 * wide) + beside(uv, high, vec2(1.5, .5) * wide) + beside(uv, high, vec2(.5, 1.5) * wide)) * .25;
  #endif
  s = 1. - min(1., max(0., all - (tall > 0. ? blocked(uv, high, .5 * d) : 0.)) + tall);
  #else
  s = (texture(uShadow, vec3(uv + vec2(-.5, -.5) * d, z)) + texture(uShadow, vec3(uv + vec2(.5, .5) * d, z))) * .5;
  #endif
  vec2 rim = smoothstep(vec2(.5), vec2(.42), abs(uv - .5)); return mix(1., s, rim.x * rim.y);
  #else
  return 1.;
  #endif
}
/** What a shiny surface sees when it looks somewhere. */
vec3 mirrored(vec3 way) {
  float up = way.y; vec3 c = mix(uHaze * .7 + .06, uSkyColor * .9 + .1, smoothstep(0., .7, up)); c = mix(c, uGroundColor * .55, smoothstep(.04, -.35, up));
  #ifndef DIRECT
  c += uSunColor * pow(max(0., dot(way, uSunWay)), 60.) * 2.2;
  #endif
  return c;
}
vec3 lit(vec3 base, vec3 n, vec3 v, vec3 world, float open, float gloss, float metal, float shade) {
  float sun = dot(n, uSunWay), soft = max(0., (sun + .18) / 1.18), up = n.y * .5 + .5;
  vec3 light = uSunColor * soft * shade + mix(uGroundColor, mix(uSkyColor, vec3(dot(uSkyColor, vec3(.3, .5, .2))), .55), up) * open, h = normalize(v + uSunWay);
  // What the ground throws back is warm, and only reaches from below and whoever stands close to it.
  light += uGroundColor * uSunColor * (1.5 * (1. - up) * (1. - up) * exp(-max(0., world.y) * .3) * open);
  float rough = 1. - gloss * .92, a = rough * rough, nh = max(0., dot(n, h)), nv = max(.04, dot(n, v)), q = nh * nh * (a * a - 1.) + 1., k = a * a / (3.1416 * q * q + 1e-4), away = 1. - nv, fresnel = away * away * away * away * away;
  vec3 f0 = mix(vec3(.04), base, metal), spec = (f0 + (1. - f0) * fresnel * gloss) * k * .25 * max(0., sun) * uSunColor * shade;
  vec3 seen = mirrored(reflect(-v, n)) * mix(f0, vec3(1), fresnel * (.25 + .75 * gloss)) * (gloss * gloss * .9 + .06) * (1. + metal * .9) * open;
  return base * (light * (1. - metal * .55) + GLARE_AT(world, n)) + min(spec, vec3(6)) + seen;
}
vec3 hazy(vec3 c, vec3 world) {
  vec3 d = world - uEye; float far = length(d), deep = max(0., far - uAir.x) * uAir.y, t = 1. - exp(-deep * sqrt(deep));
  // Thicker down where the abyss begins.
  t = max(t, smoothstep(-2., -uAir.z, world.y) * .96);
  float toward = max(0., dot(d, uSunWay)) / max(far, 1e-3); toward *= toward; return mix(c, uHaze + uSunColor * (.22 * toward * toward * toward), min(1., t));
}
`

export interface Mood { sun: string; sky: string; ground: string; haze: string; way: readonly [number, number, number]; strength?: number }
const real = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2) as [number, number, number] }
export const colorOf = (hex: string | number, by = 1) => { const [r, g, b] = real(typeof hex === 'number' ? '#' + hex.toString(16).padStart(6, '0') : hex); return new Vector3(r * by, g * by, b * by) }

/** What all materials know. The vectors stay the same objects, so changing one of them reaches everybody. */
export class Light {
  readonly eye = new Vector3(); readonly sun = new Vector3(.4, .8, .3); readonly sunColor = new Vector3(3, 3, 3); readonly sky = new Vector3(); readonly ground = new Vector3(); readonly haze = new Vector3()
  /** Where the haze begins, how thick it is, how deep down everything is lost in it, and how bright the picture is without after-effects. */
  readonly air = new Vector4(60, .006, 60, 1)
  readonly teams: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0]; readonly tones: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  /** Paint of the player's own for each side: colour and strength, which is 0 for whoever has none. */
  readonly dyes: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  /** One dot of the shadow map, how high above the ground something has to be to throw a soft shadow, how far to move away from a surface, and by how much depths may differ. */
  readonly shade = Matrix.Identity(); readonly shadeMap = new Vector4(1 / 2048, 0, .06, .0012)
  readonly flash: number[] = Array.from({ length: FLASHES * 8 }, (_, k) => k % 8 === 7 ? 1e6 : 0)
  /** Both go up when the colours of the sides or the flashes change, so that shaders only hear of what is new. */
  private painted = 1; private fired = 1; private quiet = false; private known = false
  time = 0
  shadow: RenderTargetTexture | null = null
  private readonly all = new Set<ShaderMaterial>()
  private readonly burning = Array.from({ length: FLASHES }, () => ({ until: 0, from: 0, r: 0, g: 0, b: 0, size: 0, x: 0, y: 0, z: 0 }))
  constructor(readonly quality: 0 | 1 | 2 | 3) {}

  mood({ sun, sky, ground, haze, way, strength = 1 }: Mood) {
    this.sun.copyFromFloats(...way).normalize(); this.sunColor.copyFrom(colorOf(sun, 1.25 * strength)); this.sky.copyFrom(colorOf(sky, .72)); this.ground.copyFrom(colorOf(ground, .6)); this.haze.copyFrom(colorOf(haze))
  }
  side(k: number, team: string, tone: string) { const a = real(team), b = real(tone); for (let q = 0; q < 3; q++) { this.teams[k * 3 + q] = a[q]; this.tones[k * 3 + q] = b[q] } this.painted++ }
  dye(k: number, hex: string | null, strength = .8) { const [r, g, b] = hex ? real(hex) : [0, 0, 0]; this.dyes.splice(k * 4, 4, r, g, b, hex ? strength : 0); this.painted++ }
  /** A short glare that lights up its surroundings. The weakest one makes room for it. */
  flare(now: number, x: number, y: number, z: number, size: number, seconds: number, color: readonly [number, number, number]) {
    let k = 0, least = Infinity
    this.burning.forEach((f, i) => { const left = f.until <= now ? -1 : f.size * (f.until - now) / (f.until - f.from); if (left < least) { least = left; k = i } })
    if (least > size) return
    Object.assign(this.burning[k], { from: now, until: now + seconds, r: color[0], g: color[1], b: color[2], size, x, y, z })
  }
  tick(now: number) {
    this.time = now; const { flash } = this; let many = 0
    for (const { x, y, z, r, g, b, from, until, size } of this.burning) {
      if (until <= now) continue
      const left = (until - now) / (until - from), s = left * left, far = size * (.7 + .3 * left), k = many++ * 8
      flash[k] = x; flash[k + 1] = y; flash[k + 2] = z; flash[k + 4] = r * s; flash[k + 5] = g * s; flash[k + 6] = b * s; flash[k + 7] = 1 / (far * far)
    }
    // What does not burn reaches nowhere.
    for (let k = many; k < FLASHES; k++) flash[k * 8 + 7] = 1e6
    flash[3] = many; if (many || !this.quiet) this.fired++; this.quiet = !many
    for (const material of this.all) material.setFloat('uTime', now)
  }
  /** A material for some shader of ours, with everything it has to know about the light. */
  material(scene: Scene, name: string, vertex: string, fragment: string, { attributes = [], uniforms = [], samplers = [], defines = [], blend = false, add = false, mixed = false, both = false, lit = true }: { attributes?: string[]; uniforms?: string[]; samplers?: string[]; defines?: string[]; blend?: boolean; add?: boolean; /** Covers and glows at the same time: colours come multiplied with how much they cover. */ mixed?: boolean; both?: boolean; lit?: boolean } = {}) {
    const shadows = lit && this.quality > 0, all = [...defines.map(d => '#define ' + d), ...shadows ? ['#define SHADOWS'] : [], ...this.quality > 1 ? ['#define SOFT'] : [], ...this.quality > 2 ? ['#define SOFTER'] : [], ...this.quality < 1 ? ['#define DIRECT', ...blend || add || mixed ? ['#define VEILED'] : []] : []]
    const material = new ShaderMaterial(name, scene, { vertexSource: '#version 300 es\n' + vertex, fragmentSource: '#version 300 es\n' + fragment }, {
      attributes: ['position', ...attributes], needAlphaBlending: blend || add || mixed,
      uniforms: ['viewProjection', 'uEye', 'uTime', 'uSunWay', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uHaze', 'uAir', 'uTeams', 'uTones', 'uDyes', ...lit ? ['uShade', 'uShadeMap', 'uFlash'] : [], ...uniforms],
      samplers: [...shadows ? ['uShadow'] : [], ...samplers], defines: all })
    material.setVector3('uEye', this.eye).setFloat('uTime', 0).setVector3('uSunWay', this.sun).setVector3('uSunColor', this.sunColor).setVector3('uSkyColor', this.sky).setVector3('uGroundColor', this.ground).setVector3('uHaze', this.haze).setVector4('uAir', this.air)
    if (lit) material.setMatrix('uShade', this.shade).setVector4('uShadeMap', this.shadeMap)
    // Lists of numbers are sent anew with every use of a shader, so it only gets them when there is something new in them.
    if (!this.known) { this.known = true; scene.getEngine().onContextRestoredObservable.add(() => { this.painted++; this.fired++ }) }
    let whom: Effect | null = null, painted = 0, fired = 0
    material.onBindObservable.add(() => {
      const effect = material.getEffect(); if (effect !== whom) { whom = effect; painted = fired = 0 }
      if (painted !== this.painted) { painted = this.painted; effect.setArray3('uTeams', this.teams); effect.setArray3('uTones', this.tones); effect.setArray4('uDyes', this.dyes) }
      if (lit && fired !== this.fired) { fired = this.fired; effect.setArray4('uFlash', this.flash) }
      if (shadows && this.shadow) effect.setDepthStencilTexture('uShadow', this.shadow)
    })
    // Our triangles run to the left when seen from outside.
    material.backFaceCulling = !both; material.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation
    if (blend || add || mixed) { material.disableDepthWrite = true; material.alphaMode = add ? 1 : mixed ? 7 : 2 }
    this.all.add(material); material.onDisposeObservable.add(() => { this.all.delete(material) })
    return material
  }
}
