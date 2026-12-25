// What the sky does to the picture: specks in the air of every land, dust and thunderclouds that drift over the field, the glare of
// a flare, and the dying light once the storm of the star is there. It reads the battle and never changes it.
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Battle } from '../engine'
import { H, W } from '../maps'
import type { Theme } from '../../star-claw/terrain'
import { Layer, QUAD } from './layer'
import { COMMON, colorOf, type Light } from './shade'

/** What hangs in the air of a land: how it moves, in metres a second, how far it sways, how large it is, how much it glows and blinks, and how much of it there is. */
interface Air { tone: string; way: readonly [x: number, up: number, y: number]; sway: number; size: number; glows: number; blinks: number; share: number }
const AIR: Record<Theme, Air> = {
  rift: { tone: '#ff8d45', way: [.5, 1.05, -.35], sway: .7, size: .1, glows: 1, blinks: .6, share: .7 },
  reef: { tone: '#5dffd6', way: [.25, .42, .12], sway: 1.3, size: .11, glows: 1, blinks: .5, share: .7 },
  dune: { tone: '#ffdcae', way: [5.4, -.12, 1.7], sway: .4, size: .08, glows: .35, blinks: 0, share: .9 },
  ice: { tone: '#e9f6ff', way: [1.3, -1.5, .6], sway: .9, size: .1, glows: .5, blinks: 0, share: 1 },
  grove: { tone: '#ffb8ee', way: [.32, .3, -.2], sway: 1.7, size: .12, glows: .9, blinks: .75, share: .8 },
  port: { tone: '#ffcb7d', way: [.3, -.5, .15], sway: .35, size: .08, glows: 1, blinks: .95, share: .5 },
}
const SPECKS = [0, 500, 1100, 1700] as const, ROOM = [236, 17, 172] as const
const SPECK_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec3 uWay; uniform vec4 uStyle;
out vec2 vP; out float vLight;
void main() {
  vec3 room = vec3(${ROOM.map(v => v.toFixed(1)).join(', ')}), p = mod(world0.xyz * room + uWay * uTime * (.6 + world0.w * .8), room) - vec3(room.x * .5 - ${(W / 2).toFixed(1)}, 0., room.z * .5 - ${(H / 2).toFixed(1)}); float s = world0.w * 6.283;
  p += vec3(sin(uTime * .7 + s * 3.), sin(uTime * .9 + s * 5.) * .4, cos(uTime * .6 + s * 4.)) * uStyle.x;
  vec3 to = normalize(uEye - p), right = normalize(cross(vec3(0, 1, 0), to)), up = cross(to, right); vP = position.xy; float far = distance(uEye, p);
  vLight = (1. - uStyle.w * (.5 + .5 * sin(uTime * (1.3 + world0.w * 2.) + s * 9.))) * smoothstep(0., 1.5, p.y) * smoothstep(17., 12., p.y) * smoothstep(1., 5., far); gl_Position = viewProjection * vec4(p + (right * position.x + up * position.y) * max(uStyle.y * (.6 + world0.w * .8), far * .0011), 1.);
}`
const SPECK = COMMON + /* glsl */`
in vec2 vP; in float vLight; uniform vec3 uTone; uniform vec4 uStyle; layout(location = 0) out vec4 outColor;
void main() { float g = pow(max(0., 1. - length(vP)), 1.6) * vLight; outColor = vec4(finished(uTone * (uStyle.z * 1.6 + (uSkyColor + uSunColor * .4) * (1. - uStyle.z)) * g), g * .5 * (1. - uStyle.z)); }`
const VEIL_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec3 vWorld; flat out float vHigh;
void main() { vWorld = vec3(position.x * 150. + ${(W / 2).toFixed(1)}, world0.y, position.y * 116. + ${(H / 2).toFixed(1)}); vHigh = world0.x; gl_Position = viewProjection * vec4(vWorld, 1.); }`
const VEIL = COMMON + /* glsl */`
in vec3 vWorld; flat in float vHigh; uniform vec4 uForce; uniform vec4 uMore; uniform vec3 uDust; layout(location = 0) out vec4 outColor;
void main() {
  vec2 p = vWorld.xz + vHigh * 37., wind = vec2(.94, .34), across = vec2(-.34, .94); float a = 0.; vec3 c = vec3(0), glow = vec3(0);
  // The nearer the eye, the thinner: nobody wants to look at the inside of a cloud.
  float thin = smoothstep(3., 26., distance(uEye, vWorld)) * smoothstep(1., .72, abs(vWorld.x - ${(W / 2).toFixed(1)}) / 150.) * smoothstep(1., .72, abs(vWorld.z - ${(H / 2).toFixed(1)}) / 116.);
  if (uForce.x > .001) {
    // Banks of dust with clear air between them, and streaks that race along inside.
    float n = fbm2(p * .022 + wind * -uTime * .3), s = noise2(vec2(dot(p, wind) * .035 - uTime * 1.7, dot(p, across) * .24 + n * 2.)) * .6 + noise2(vec2(dot(p, wind) * .09 - uTime * 3.4, dot(p, across) * .7)) * .4, k = smoothstep(.4, .74, n) * (.45 + .55 * smoothstep(.3, .75, s)) * .4 * uForce.x;
    c = mix(c, uDust * (uSkyColor * .8 + uSunColor * .3), k); a = a + k * (1. - a);
  }
  if (uForce.y > .001) {
    float n = fbm2(p * .026 + vec2(uTime * .05, -uTime * .03)), k = smoothstep(.42, .76, n) * .42 * uForce.y, beat = floor(uTime * 9.); vec2 grid = p * .024 + (n - .5) * 1.6, cell = floor(grid); float bolt = step(.94, hash2(cell + beat)) * smoothstep(.5, .06, length(grid - cell - .5)) * smoothstep(.38, .7, n) * hash(beat);
    c = c * (1. - k) + vec3(.09, .1, .2) * k; a = a + k * (1. - a); glow += vec3(.55, .6, 1.5) * bolt * uForce.y * 1.1;
  }
  if (uForce.z > .001) { float ray = noise2(vec2(dot(p, across) * .11 + uTime * .05, dot(p, wind) * .012)) * .6 + noise2(vec2(dot(p, across) * .33 - uTime * .07, 4.)) * .4; glow += vec3(1.5, .95, .35) * smoothstep(.5, .95, ray) * .17 * uForce.z; }
  if (uForce.w > .001) { float n = noise2(vec2(dot(p, wind) * .03 - uTime * .9, dot(p, across) * .2)), k = smoothstep(.45, .85, n) * .18 * uForce.w; c = c * (1. - k) + vec3(.3, .06, .12) * k; a = a + k * (1. - a); glow += vec3(1.4, .3, .12) * pow(n, 5.) * .3 * (uForce.w + uMore.x * 1.4); }
  outColor = vec4(finished(c + glow) * thin, a * thin);
}`

export class Weather {
  private readonly specks: Layer | null = null; private readonly veil: Layer
  private readonly force = new Vector4(); private readonly more = new Vector4(); private readonly sun: Vector3; private readonly sky: Vector3; private readonly haze: Vector3
  constructor(scene: Scene, private readonly light: Light, private readonly battle: Battle) {
    const { theme } = battle.field, air = AIR[theme], many = Math.round(SPECKS[light.quality] * air.share)
    this.sun = light.sunColor.clone(); this.sky = light.sky.clone(); this.haze = light.haze.clone()
    if (many) {
      const specks = this.specks = new Layer(scene, light, 'specks', QUAD, many, SPECK_VERTEX, SPECK, { mixed: true, order: 70, uniforms: ['uWay', 'uStyle', 'uTone'] })
      specks.begin(); for (let k = 0; k < many; k++) specks.push(Math.random(), Math.random(), Math.random(), Math.random(), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); specks.end()
      specks.material.setVector3('uWay', new Vector3(...air.way)).setVector4('uStyle', new Vector4(air.sway, air.size, air.glows, air.blinks)).setVector3('uTone', colorOf(air.tone))
    }
    this.veil = new Layer(scene, light, 'veil', QUAD, 2, VEIL_VERTEX, VEIL, { mixed: true, order: 66, uniforms: ['uForce', 'uMore', 'uDust'] })
    this.veil.material.setVector4('uForce', this.force).setVector4('uMore', this.more).setVector3('uDust', colorOf(theme === 'port' ? '#b9a58c' : theme === 'ice' ? '#d8ecfa' : theme === 'reef' ? '#a8d8cc' : theme === 'rift' ? '#b48a9c' : theme === 'grove' ? '#c8b98a' : '#e0b488'))
  }
  /** Returns how brightly the sun burns. */
  frame(step: number): number {
    const { battle, light, force, more, sun, sky, haze } = this, { sky: weather, time } = battle, ease = 1 - Math.exp(-step / 1.1), toward = (now: number, on: boolean) => now + (Number(on) - now) * ease
    force.x = toward(force.x, weather.is('dust') && weather.on); force.y = toward(force.y, weather.is('ion') && weather.on); force.z = toward(force.z, weather.is('flare') && weather.on); force.w = toward(force.w, time > weather.storm); more.x = toward(more.x, time > weather.burning)
    const { x: dust, y: cloud, z: flare, w: storm } = force, any = dust + cloud + flare + storm > .002, veil = this.veil
    veil.begin(); if (any) { veil.push(0, 5.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); if (light.quality > 1) veil.push(1, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) } veil.end()
    const s = (1 - dust * .25) * (1 - cloud * .26) * (1 + flare * .5) * (1 - storm * .22), pulse = 1 + more.x * .12 * Math.sin(time * 2.4)
    light.sunColor.copyFromFloats(sun.x * s * (1 + storm * .35) * pulse, sun.y * s * (1 - storm * .25) * (1 - flare * .06), sun.z * s * (1 - storm * .5) * (1 - flare * .3))
    light.sky.copyFromFloats(sky.x * (1 - cloud * .12) * (1 + storm * .15), sky.y * (1 - cloud * .1) * (1 - storm * .2), sky.z * (1 - storm * .15))
    light.haze.copyFromFloats(haze.x + dust * .1 + storm * .05, haze.y + dust * .075, haze.z + dust * .05); light.air.y = .0042 + dust * .0018 + cloud * .0006
    return 1 + flare * 1.6 + storm * .9 + more.x * 1.2
  }
}
