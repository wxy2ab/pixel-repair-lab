// Kingdom Guardian and Kingdom Towers draw with this file. It is the one Interstellar Defense had when they were built on it; since then that game has light, stuff and shapes of its own.
// The light everything stands in. All shaders share it: one sun with shadows, the sky above and the ground below, haze in the
// distance, and a handful of flashes that light up whatever happens to be near an explosion.
import { Constants } from '@babylonjs/core/Engines/constants'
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
vec3 spin(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
vec4 chain(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float noise2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
vec3 finished(vec3 c) {
  #ifdef DIRECT
  // The same curve as the pictures with all their finish have, but at once. Light that is added on top of a finished picture counts for more.
  c = max(vec3(0), c * uAir.w); float low = min(c.r, min(c.g, c.b)); c -= low < .08 ? low - 6.25 * low * low : .04; float peak = max(c.r, max(c.g, c.b));
  if (peak > .76) { float next = 1. - .0576 / (peak - .52); c = mix(c * next / peak, vec3(next), 1. - 1. / (.15 * (peak - next) + 1.)); }
  #ifdef VEILED
  return pow(clamp(c, 0., 1.), vec3(1. / 1.45)) * .6;
  #else
  return clamp((pow(clamp(c, 0., 1.), vec3(1. / 2.2)) - .5) * 1.1 + .49, 0., 1.);
  #endif
  #else
  return max(vec3(0), c);
  #endif
}
vec3 real(vec3 c) { return pow(c, vec3(2.2)); }
float fbm2(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise2(p); p = p * 2.03 + 17.3; a *= .5; } return s; }
`
/** For surfaces. `lit` wants a colour of the real world, not one of the screen. */
export const LIGHT = COMMON + /* glsl */`
uniform mat4 uShade; uniform vec4 uShadeMap; uniform sampler2DShadow uShadow;
uniform vec4 uFlash[${FLASHES * 2}];
layout(location = 0) out vec4 outColor;
float shaded(vec3 world, vec3 normal) {
  #ifdef SHADOWS
  vec3 at = (uShade * vec4(world + normal * uShadeMap.z, 1.)).xyz; vec2 uv = at.xy * .5 + .5;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. || at.z > 1.) return 1.;
  float z = at.z * .5 + .5 - uShadeMap.w, s = 0., d = uShadeMap.x;
  #ifdef SOFT
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(uShadow, vec3(uv + vec2(i, j) * d, z));
  s /= 9.;
  #else
  s = (texture(uShadow, vec3(uv + vec2(-.5, -.5) * d, z)) + texture(uShadow, vec3(uv + vec2(.5, .5) * d, z))) * .5;
  #endif
  vec2 rim = smoothstep(vec2(.5), vec2(.42), abs(uv - .5)); return mix(1., s, rim.x * rim.y);
  #else
  return 1.;
  #endif
}
/** What a shiny surface sees when it looks somewhere. */
vec3 mirrored(vec3 way) { float up = way.y; vec3 c = mix(uHaze * .7 + .06, uSkyColor * .9 + .1, smoothstep(0., .7, up)); c = mix(c, uGroundColor * .55, smoothstep(.04, -.35, up)); return c + uSunColor * pow(max(0., dot(way, uSunWay)), 60.) * 2.2; }
vec3 flashes(vec3 world, vec3 n, vec3 base) {
  vec3 sum = vec3(0);
  for (int i = 0; i < ${FLASHES}; i++) { vec4 at = uFlash[i * 2]; if (at.w <= 0.) continue; vec3 d = at.xyz - world; float r = dot(d, d) / (at.w * at.w); if (r < 1.) sum += uFlash[i * 2 + 1].rgb * (1. - r) * (1. - r) * (.35 + .65 * max(0., dot(n, normalize(d)))); }
  return sum * base;
}
vec3 lit(vec3 base, vec3 n, vec3 v, vec3 world, float open, float gloss, float metal, float shade) {
  float sun = dot(n, uSunWay), soft = max(0., (sun + .18) / 1.18), up = n.y * .5 + .5;
  vec3 light = uSunColor * soft * shade + mix(uGroundColor, mix(uSkyColor, vec3(dot(uSkyColor, vec3(.3, .5, .2))), .55), up) * open, h = normalize(v + uSunWay);
  float rough = 1. - gloss * .92, a = rough * rough, nh = max(0., dot(n, h)), nv = max(.04, dot(n, v)), k = a * a / (3.1416 * pow(nh * nh * (a * a - 1.) + 1., 2.) + 1e-4), fresnel = pow(1. - nv, 5.);
  vec3 f0 = mix(vec3(.04), base, metal), spec = (f0 + (1. - f0) * fresnel * gloss) * k * .25 * max(0., sun) * uSunColor * shade;
  vec3 seen = mirrored(reflect(-v, n)) * mix(f0, vec3(1), fresnel * (.25 + .75 * gloss)) * (gloss * gloss * .9 + .06) * (1. + metal * .9) * open;
  return base * light * (1. - metal * .55) + min(spec, vec3(6)) + seen + flashes(world, n, base);
}
vec3 hazy(vec3 c, vec3 world) {
  vec3 d = world - uEye; float far = length(d), t = 1. - exp(-pow(max(0., far - uAir.x) * uAir.y, 1.5));
  // Thicker down where the abyss begins.
  t = max(t, smoothstep(-2., -uAir.z, world.y) * .96);
  vec3 way = d / max(far, 1e-3); return mix(c, uHaze + uSunColor * .22 * pow(max(0., dot(way, uSunWay)), 6.), min(1., t));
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
  readonly shade = Matrix.Identity(); readonly shadeMap = new Vector4(1 / 2048, 0, .06, .0012)
  readonly flash: number[] = Array(FLASHES * 8).fill(0)
  time = 0
  shadow: RenderTargetTexture | null = null
  private readonly all = new Set<ShaderMaterial>()
  private readonly burning = Array.from({ length: FLASHES }, () => ({ until: 0, from: 0, r: 0, g: 0, b: 0, size: 0 }))
  constructor(readonly quality: 0 | 1 | 2 | 3) {}

  mood({ sun, sky, ground, haze, way, strength = 1 }: Mood) {
    this.sun.copyFromFloats(...way).normalize(); this.sunColor.copyFrom(colorOf(sun, 1.25 * strength)); this.sky.copyFrom(colorOf(sky, .72)); this.ground.copyFrom(colorOf(ground, .6)); this.haze.copyFrom(colorOf(haze))
  }
  side(k: number, team: string, tone: string) { const a = real(team), b = real(tone); for (let q = 0; q < 3; q++) { this.teams[k * 3 + q] = a[q]; this.tones[k * 3 + q] = b[q] } }
  /** A short glare that lights up its surroundings. The weakest one makes room for it. */
  flare(now: number, x: number, y: number, z: number, size: number, seconds: number, color: readonly [number, number, number]) {
    let k = 0, least = Infinity
    this.burning.forEach((f, i) => { const left = f.until <= now ? -1 : f.size * (f.until - now) / (f.until - f.from); if (left < least) { least = left; k = i } })
    if (least > size) return
    Object.assign(this.burning[k], { from: now, until: now + seconds, r: color[0], g: color[1], b: color[2], size }); this.flash[k * 8] = x; this.flash[k * 8 + 1] = y; this.flash[k * 8 + 2] = z
  }
  tick(now: number) {
    this.time = now
    this.burning.forEach((f, k) => {
      const left = f.until <= now ? 0 : (f.until - now) / (f.until - f.from), s = left * left
      this.flash[k * 8 + 3] = left > 0 ? f.size * (.7 + .3 * left) : 0; this.flash[k * 8 + 4] = f.r * s; this.flash[k * 8 + 5] = f.g * s; this.flash[k * 8 + 6] = f.b * s
    })
    for (const material of this.all) material.setFloat('uTime', now)
  }
  /** A material for some shader of ours, with everything it has to know about the light. */
  material(scene: Scene, name: string, vertex: string, fragment: string, { attributes = [], uniforms = [], samplers = [], defines = [], blend = false, add = false, mixed = false, both = false, lit = true }: { attributes?: string[]; uniforms?: string[]; samplers?: string[]; defines?: string[]; blend?: boolean; add?: boolean; /** Covers and glows at the same time: colours come multiplied with how much they cover. */ mixed?: boolean; both?: boolean; lit?: boolean } = {}) {
    const shadows = lit && this.quality > 0, all = [...defines.map(d => '#define ' + d), ...shadows ? ['#define SHADOWS'] : [], ...this.quality > 2 ? ['#define SOFT'] : [], ...this.quality < 1 ? ['#define DIRECT', ...blend || add || mixed ? ['#define VEILED'] : []] : []]
    const material = new ShaderMaterial(name, scene, { vertexSource: '#version 300 es\n' + vertex, fragmentSource: '#version 300 es\n' + fragment }, {
      attributes: ['position', ...attributes], needAlphaBlending: blend || add || mixed,
      uniforms: ['viewProjection', 'uEye', 'uTime', 'uSunWay', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uHaze', 'uAir', 'uTeams', 'uTones', ...lit ? ['uShade', 'uShadeMap', 'uFlash'] : [], ...uniforms],
      samplers: [...shadows ? ['uShadow'] : [], ...samplers], defines: all })
    material.setVector3('uEye', this.eye).setFloat('uTime', 0).setVector3('uSunWay', this.sun).setVector3('uSunColor', this.sunColor).setVector3('uSkyColor', this.sky).setVector3('uGroundColor', this.ground).setVector3('uHaze', this.haze).setVector4('uAir', this.air)
    material.setArray3('uTeams', this.teams).setArray3('uTones', this.tones)
    if (lit) material.setMatrix('uShade', this.shade).setVector4('uShadeMap', this.shadeMap).setArray4('uFlash', this.flash)
    if (shadows) material.onBindObservable.add(() => { if (this.shadow) material.getEffect()?.setDepthStencilTexture('uShadow', this.shadow) })
    // Our triangles run to the left when seen from outside.
    material.backFaceCulling = !both; material.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation
    if (blend || add || mixed) { material.disableDepthWrite = true; material.alphaMode = add ? 1 : mixed ? 7 : 2 }
    this.all.add(material); material.onDisposeObservable.add(() => { this.all.delete(material) })
    return material
  }
}
