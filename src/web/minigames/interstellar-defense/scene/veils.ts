// What one can see through around the things of a task: the soft light of their lamps, the two beams of a lighthouse, the skin over a
// nest, the space inside a gate, the ripples of a tone and the light that is lent from one place to another. All of it is made when
// the first of them is needed, so battles without a task know nothing of it.
import type { Scene } from '@babylonjs/core/scene'
import { ball, Layer, QUAD, RIBBON } from './layer'
import { COMMON, type Light } from './shade'
import type { Rgb } from './sparks'
import { ACTIVE, burning, RULES, type Glow } from './things'
import type { Stand } from './solid'

const INSTANCE = 'in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;\n'
const OUT = 'layout(location = 0) out vec4 outColor;\n'
const HALO = 0, POOL = 1, BEAM = 2, SPACE = 3, RIPPLE = 4, SHAFT = 5
const LIGHT_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vMore; flat out vec3 vWay;
void main() {
  float kind = world1.w, size = world0.w; vec3 at = world0.xyz, to = normalize(uEye - at), way = world2.xyz, p; vP = position.xy; vTone = vec4(world1.rgb, kind); vMore = world3; vWay = way;
  if (kind < .5) { vec3 s = normalize(cross(vec3(0, 1, 0), to)), u = cross(to, s); p = at + to * size * world3.w + (s * position.x + u * position.y) * size; }
  else if (kind < 1.5) p = at + vec3(position.x, 0, position.y) * size;
  else if (kind < 2.5) { float t = position.x * .5 + .5; vec3 mid = at + way * t * world2.w; p = mid + normalize(cross(way, uEye - mid)) * position.y * mix(.22, 1., t) * size; vP = vec2(t, position.y); }
  else if (kind < 3.5) { vec3 s = normalize(cross(vec3(0, 1, 0), way)), u = cross(way, s); p = at + (s * position.x + u * position.y) * size; }
  else if (kind < 4.5) { float c = cos(world2.x), e = sin(world2.x); vec2 q = position.xy * size; p = at + vec3(c * q.x - e * q.y, 0, e * q.x + c * q.y); }
  else { float t = position.y * .5 + .5; vec3 s = normalize(cross(vec3(0, 1, 0), to)); p = at + vec3(0, t * world2.w, 0) + s * position.x * size * mix(1., .72, t); vP = vec2(position.x, t); }
  vWorld = p; gl_Position = viewProjection * vec4(p, 1.);
}`
const LIGHTS = COMMON + /* glsl */`
in vec2 vP; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vMore; flat in vec3 vWay; ${OUT}
/** How far out of the middle a point is, by the shape of a tone: 1 round, 2 with three corners, 3 with four. */
float shape(vec2 p, float form) { return form < 1.5 ? length(p) : form < 2.5 ? max(-p.x, max(p.x * .5 + p.y * .866, p.x * .5 - p.y * .866)) * 1.54 : max(abs(p.x), abs(p.y)) * 1.16; }
void main() {
  float kind = vTone.w, r = length(vP), power = vMore.x, glow = 0., cover = 0.; vec3 c = vTone.rgb, dark = vec3(0);
  if (kind < .5) { float d = max(0., 1. - r); glow = d * d * d * .9 + pow(d, 9.) * .5; }
  else if (kind < 1.5) { float d = max(0., 1. - r); glow = d * d * (.75 + .25 * noise2(vWorld.xz * 1.7)); }
  else if (kind < 2.5) { float w = abs(vP.y), t = vP.x, dust = .8 + .35 * noise2(vec2(t * 7. - uTime * .25, vP.y * 1.6 + vMore.y * 9.)); glow = pow(max(0., 1. - w * w), 2.6) * pow(1. - t, 1.7) * smoothstep(0., .035, t) * dust; }
  else if (kind < 3.5) {
    // The space inside a gate: still and dark until it is charged, then slow swirls that all lead to its middle.
    if (r > 1.) discard; float share = vMore.y, a = atan(vP.y, vP.x), s = noise2(vec2(cos(a + r * 2.6 - uTime * .3), sin(a + r * 2.6 - uTime * .3)) * (1.3 + r * 2.4) + uTime * .06), arms = smoothstep(.42, .86, s + .16 * sin(a * 3. + r * 7. - uTime * .55)), rim = smoothstep(.72, 1., r);
    cover = power * (.18 + .34 * share) * smoothstep(1., .97, r); dark = vec3(.012, .02, .04); glow = power * (arms * (.12 + .42 * share) + rim * (.1 + .3 * share) + smoothstep(.55, 0., r) * share * share * .5);
  }
  else if (kind < 4.5) { float form = vMore.z, age = vMore.y, d = shape(vP, form), R = mix(.3, .96, 1. - pow(1. - age, 1.8)); glow = smoothstep(.055, 0., abs(d - R)) * pow(1. - age, 1.3) * smoothstep(0., .08, age) * 1.1; }
  else { float w = abs(vP.x), t = vP.y; glow = pow(max(0., 1. - w * w), 2.) * pow(1. - t, 1.4) * smoothstep(.02, .34, t) * (.7 + .3 * noise2(vec2(vP.x * 3. + vMore.y * 7., t * 3. - uTime * .35))); }
  if (kind < 2.5 || kind > 3.5) glow *= power;
  outColor = vec4(finished(c * glow + dark * cover), min(1., cover));
}`
const SKIN_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec3 vWay; out vec3 vWorld; flat out vec4 vTone; flat out vec4 vMore;
void main() {
  // The skin sags a little between the ribs, and breathes.
  float a = atan(position.z, position.x) + 1e-4, sag = abs(sin(a * 3.)), swell = 1. + .012 * sin(uTime * 1.5 + world3.y * 9.) - sag * .05 * (1. - position.y * .4); vec3 p = vec3(position.x * swell, position.y * world1.w * (1. - .03 * sag), position.z * swell); float c = cos(world2.x), s = sin(world2.x);
  p *= world0.w; p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z); vec3 w = vec3(position.x, position.y / world1.w, position.z); w.xz = vec2(c * w.x - s * w.z, s * w.x + c * w.z);
  vWay = w; vWorld = world0.xyz + p; vTone = world1; vMore = world3; gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const SKIN = COMMON + /* glsl */`
in vec3 vWay; in vec3 vWorld; flat in vec4 vTone; flat in vec4 vMore; ${OUT}
void main() {
  vec3 n = normalize(vWay), v = normalize(uEye - vWorld); if (dot(n, v) < 0.) n = -n; float alive = vMore.x, seed = vMore.y, face = max(0., dot(n, v)), rim = pow(1. - face, 2.2), high = vWay.y;
  vec3 q = vWay * 3.1 + seed * 7.; float vein = abs(noise(q) - .5 + (noise(q * 2.7) - .5) * .22), web = smoothstep(.045, .008, vein) * .55 + smoothstep(.13, .02, vein) * .2, beat = .82 + .18 * sin(uTime * 1.6 + vWay.y * 2.);
  float sun = max(0., dot(n, uSunWay)), shine = pow(max(0., dot(n, normalize(v + uSunWay))), 46.); vec3 flesh = real(vec3(.62, .44, .36)), light = uSunColor * (.18 + .5 * sun) + uSkyColor * .5 + uGroundColor * .2;
  float cover = clamp(.1 + rim * .5 + web * .42 + smoothstep(.25, 0., high) * .28, 0., .82); vec3 c = flesh * light * (1. - web * .55), glow = vTone.rgb * alive * beat * (.05 + .16 * rim + .1 * web) + uSunColor * shine * .22;
  outColor = vec4(finished(c * cover + glow), cover);
}`
const BRIDGE_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; out float vLong; flat out vec4 vTone; flat out vec4 vMore;
vec3 along(float t) { vec3 p = mix(world0.xyz, world1.xyz, t); p.y += 4. * t * (1. - t) * world0.w; return p; }
void main() {
  float t = position.x, d = .03; vec3 p = along(t), way = normalize(along(min(1., t + d)) - along(max(0., t - d)) + 1e-5), side = normalize(cross(way, uEye - p));
  vP = vec2(t, position.y); vLong = t * (distance(world0.xyz, world1.xyz) + world0.w * 1.4); vTone = world2; vMore = world3; gl_Position = viewProjection * vec4(p + side * position.y * world1.w, 1.);
}`
const BRIDGE = COMMON + /* glsl */`
in vec2 vP; in float vLong; flat in vec4 vTone; flat in vec4 vMore; ${OUT}
void main() {
  // Light on its way: a thin thread that never breaks off, and slow drops that run along it.
  float w = abs(vP.y), ends = smoothstep(0., .08, vP.x) * smoothstep(1., .96, vP.x), run = fract(vLong * .11 - uTime * .42 + vMore.y) - .5, drop = exp(-run * run * 60.);
  float glow = (smoothstep(.16, .0, w) * (.2 + drop * .55) + pow(1. - w, 3.) * (.07 + drop * .26)) * ends * vMore.x; outColor = vec4(finished(vTone.rgb * glow), 0.);
}`

/** What a veil has to know about a thing: where it stands, what it is, and how far it has got. */
export interface Seen { thing: string; /** Which one of its kind. */ level: number; glows: readonly Glow[]; stand: Stand; tall: number; /** Where the light it is lent comes from, and how much of it is flowing. */ from?: readonly [x: number, y: number, z: number] | null; flow?: number }
const CANDLE: Rgb = [1.5, 1.12, .62], HONEY: Rgb = [1.35, .92, .46], TONES: readonly Rgb[] = [[1.25, .85, .42], [.42, 1.05, .92], [.62, .9, 1.1]], STAR: Rgb = [.62, .84, 1.12]
/** Lights that turn: how high they sit and how far from the middle, how wide and how long their two beams are, and how strong. */
const BEAMS: Readonly<Record<string, readonly [high: number, out: number, wide: number, long: number, power: number]>> = { lighthouse: [7.72, .5, 2.6, 19, .34], beacon: [2.26, .2, .8, 5.5, .22], marker: [5.55, .42, 1.7, 10, .34] }
/** The light that stands over a landing place, by its kind: its colour, its width and its strength. Nothing shines over a burrow. */
const SHAFTS: readonly (readonly [Rgb, number, number] | null)[] = [[HONEY, 1.5, .16], null, [HONEY, .9, .13], [STAR, 2.7, .2]]
export class Veils {
  private lights: Layer | null = null; private skins: Layer | null = null; private bridges: Layer | null = null
  constructor(private readonly scene: Scene, private readonly light: Light) {}
  private get shine() { return this.lights ??= new Layer(this.scene, this.light, 'soft lights', QUAD, 420, LIGHT_VERTEX, LIGHTS, { mixed: true, order: 46 }) }
  begin() { this.lights?.begin(); this.skins?.begin(); this.bridges?.begin() }
  end() { this.lights?.end(); this.skins?.end(); this.bridges?.end() }
  /** Draws what belongs to one thing. `near` is how much of it can be seen, `now` the time of the picture. */
  put({ level, thing, glows, stand: o, tall, from, flow = 0 }: Seen, near: number, now: number) {
    if (!near || o.gone > 0) return
    const c = Math.cos(o.turn), s = Math.sin(o.turn), k = o.size, state = o.state ?? ACTIVE, share = o.share ?? 0, up = o.rise < tall ? Math.max(0, o.rise / tall) : 1, hush = up * (1 - Math.min(1, o.wear) * .55), bob = Math.sin((this.light.time + o.seed * 40) * .97) * .11 * k, on = burning(RULES.lit, 0, 1, state, share), won = burning(RULES.won, 0, 1, state, share), here = Math.min(1, state)
    if (hush < .02) return
    const { shine } = this, spot = (x: number, y: number, z: number): Rgb => [o.x + (x * c - z * s) * k, o.y + y * k, o.z + (x * s + z * c) * k]
    for (const { at, r, rgb, rule, t, many, floats, pool } of glows) {
      const burn = burning(rule, t, many, state, share, now) * hush; if (burn < .03) continue
      const [x, y, z] = spot(...at)
      if (r) shine.push(x, y + (floats ? bob : 0), z, r * k, rgb[0], rgb[1], rgb[2], HALO, 0, 0, 0, 0, burn * .5, 0, 0, thing === 'lighthouse' && y > 5 ? 0 : .35)
      if (pool) shine.push(x, thing === 'landing' ? .2 : .07, z, pool * k, rgb[0], rgb[1], rgb[2], POOL, 0, 0, 0, 0, burn * .3, 0, 0, 0)
    }
    if (BEAMS[thing] && on > .02) {
      // Two beams, slow enough that nobody thinks of an alarm.
      const [high, out, wide, long, power] = BEAMS[thing], [x, y, z] = spot(0, high, 0), tone = thing === 'marker' && level === 3 ? TONES[2] : CANDLE
      for (const turn of [0, Math.PI]) { const a = o.turn + o.aim + turn; shine.push(x + Math.cos(a) * out, y, z + Math.sin(a) * out, wide * k, ...tone, BEAM, Math.cos(a) * .985, -.17, Math.sin(a) * .985, long * k, on * hush * power, turn, 0, 0) }
    } else if (thing === 'gate') {
      const tip = .7, n: Rgb = [Math.cos(tip) * c, Math.sin(tip), Math.cos(tip) * s], [x, y, z] = spot(-.3, 3.7, 0), open = Math.max(won, share * on)
      if (here > .02) shine.push(x, y, z, 3.42 * k, ...STAR, SPACE, ...n, 0, hush * here * (.35 + .65 * on), open, 0, 0)
    } else if (thing === 'echo' && won > .02) {
      // Only a tower that has been rung at the right time sings.
      const [x, y, z] = spot(0, 3.2, 0), tone = TONES[level - 1] ?? TONES[0]
      for (const late of [0, .5]) shine.push(x, y, z, 4.6 * k, ...tone, RIPPLE, o.turn, 0, 0, 0, won * hush * .3, (now * .3 + late) % 1, level, 0)
    } else if (thing === 'landing' && on > .02 && won < .9) { const shaft = SHAFTS[level - 1]; if (shaft) shine.push(o.x, o.y, o.z, shaft[1] * k, ...shaft[0], SHAFT, 0, 0, 0, 8.5 * k, on * (1 - won) * hush * shaft[2], o.seed, 0, 0) }
    else if (thing === 'nest') { const skins = this.skins ??= new Layer(this.scene, this.light, 'skins of nests', ball(12, 36), 12, SKIN_VERTEX, SKIN, { mixed: true, order: 45 }); if (up > .98 && o.wear < .82) skins.push(o.x, o.y + .16, o.z, 2.32 * k, ...HONEY, 1.16, o.turn, 0, 0, 0, here * (.5 + .5 * on) * (1 - o.wear * .6), o.seed, 0, 0) }
    if (from && flow > .02) {
      const [x, y, z] = spot(0, thing === 'wick' ? 4.95 : thing === 'refuge' ? 4.2 : tall * .92 / k, 0), far = Math.hypot(x - from[0], z - from[2])
      const bridges = this.bridges ??= new Layer(this.scene, this.light, 'lent light', RIBBON, 12, BRIDGE_VERTEX, BRIDGE, { mixed: true, order: 47 }); bridges.push(from[0], from[1], from[2], Math.min(9, far * .16), x, y, z, .55, ...CANDLE, 0, flow * hush * .8, o.seed, 0, 0)
    }
  }
  dispose() { for (const layer of [this.lights, this.skins, this.bridges]) layer?.dispose() }
}
