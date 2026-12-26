// Everything that stands: towers, camps, walls, houses, trees and rocks. One mesh for each model and distance, drawn as often as
// it stands about. Buildings rise stone by stone, blacken and crack under the blows, lose pieces of their roofs, and come down in
// the end; trees bend in the wind, flags fly, heads of towers turn.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { type Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { CLOTH, EMBER, GEM, LAMP, METAL, ROCK, TEAM, TONE } from '../../interstellar-defense/art/forge'
import { buffers, lasting } from '../../interstellar-defense/scene/layer'
import { colorOf, COMMON, LIGHT, type Light } from '../../interstellar-defense/scene/shade'
import { ARM, BARK, BOB, BOW, FLAG, FLOAT, GUN, HANG, LEAF, Mason, NEEDLE, PANE, PLANK, PLASTER, PORCH, PULSE, PUMP, SAIL, SAND_, type Shape, SPIN, STONE, SWAY, THATCH, TILE } from '../art/mason'
import { BUILT } from '../art/built'
import { LEATHER, WOOD } from '../art/wear'
import type { Palette } from '../lay'
import { DEPTH_FRAGMENT } from './troops'

/** One of them: where it stands, how large it is and which way it looks. */
export interface Stand {
  x: number; y: number; z: number; size: number
  yaw: number; pitch: number; roll: number; tall: number
  /** Which way its head or its porch looks, and a jerk that falls from 1 to 0 after a shot. */
  aim: number; kick: number
  /** How much of it stands already, in metres; 99 when it is finished. */
  rise: number
  /** From 0 untouched to 1 about to fall, a flash when it is hit, and the seconds since it fell. */
  wear: number; flash: number; gone: number
  /** Laid over its colours, as one number. */
  tint: number
  /** How strongly its lamps burn, from 0 to 1, and what makes it differ from its neighbour. */
  power: number; seed: number
}
export const stand = (o: Pick<Stand, 'x' | 'z'> & Partial<Stand>): Stand => ({ y: 0, size: 1, yaw: 0, pitch: 0, roll: 0, tall: 1, aim: 0, kick: 0, rise: 99, wear: 0, flash: 0, gone: 0, tint: 0xffffff, power: .75, seed: Math.abs(o.x * 7.13 + o.z * 3.77) % 1, ...o })

const RAISED = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec3 pivot; in vec4 chunk; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3;
uniform mat4 viewProjection;
vec2 wheel(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
/** Where a corner is right now; \`own\` is where it is on the finished model. */
vec3 raised(out vec3 n, out vec3 own) {
  vec3 p = position; n = normal.xyz; float joint = meta.x, luck0 = fract(world3.w), time = uTime + luck0 * 40., kick = world2.y, seed = pivot.x * 1.7 + pivot.z * 2.3;
  own = p; vec3 d = p - pivot;
  if (joint > .5) {
    bool turns = joint < 2.5 || joint == ${ARM}. || joint == ${PORCH}. || joint == ${BOW}.;
    if (joint == ${GUN}.) d.x -= kick * .34;
    else if (joint == ${ARM}.) { float a = -kick * 1.5; d.xy = wheel(d.xy, a); n.xy = wheel(n.xy, a); }
    else if (joint == ${BOW}.) d.x -= kick * .08;
    else if (joint == ${SPIN}.) { d.xz = wheel(d.xz, time * .8); n.xz = wheel(n.xz, time * .8); }
    else if (joint == ${SAIL}.) { d.yz = wheel(d.yz, time * .7); n.yz = wheel(n.yz, time * .7); }
    else if (joint == ${BOB}.) { d.xz = wheel(d.xz, time * .5); n.xz = wheel(n.xz, time * .5); d.y += .09 * sin(time * 1.5 + seed) + kick * .12; }
    else if (joint == ${FLOAT}.) d.y += .07 * sin(time * 1.5 + seed);
    else if (joint == ${PULSE}.) { float a = noise(vec3(time * 3.1, seed, 1.)), b = noise(vec3(time * 4.3, seed, 7.)); float up = max(0., d.y); d.xz *= .86 + .3 * a; d.y *= .74 + .6 * b; d.x += (a - .5) * up * .9; d.z += (b - .5) * up * .9; }
    else if (joint == ${PUMP}.) d.y -= .16 * (.5 - .5 * cos(time * 2.6 + seed * 3.));
    else if (joint == ${HANG}.) { float low = max(0., -d.y); vec2 way = normalize(pivot.xz + vec2(1e-3, 0)); d.xz += way * (.05 + .05 * sin(time * 2.3 + d.y * 3. + seed)) * low * 1.1; d.xz += vec2(-way.y, way.x) * sin(time * 1.6 + d.y * 2. + seed) * .03 * low; }
    else if (joint == ${FLAG}.) { float r = length(d.xz), s = time * 5.2 - r * 5.4; d.z += sin(s) * .13 * r; d.y += cos(s * .7) * .06 * r - .1 * r * r; d.x *= .96 + .03 * sin(s); n = normalize(n + vec3(cos(s) * .55, 0, 0)); }
    p = pivot + d;
    if (turns) { p.xz = wheel(p.xz, world2.x); n.xz = wheel(n.xz, world2.x); }
  }
  vec3 at0 = world0.xyz; float gust = 0.;
  if (joint == ${SWAY}.) {
    gust = .35 + 1.1 * noise2(at0.xz * .05 - uTime * .55); float high = max(0., p.y), bend = gust * .012 * high * high / (1. + high * .16);
    p.x += bend * (1. + .5 * sin(time * 1.7)); p.z += bend * .5 * sin(time * 1.3 + 1.);
    float k = meta.y == ${LEAF}. || meta.y == ${NEEDLE}. ? 1. : 0.; p += n * k * (noise(own * 2.7 + luck0 * 9.) - .45) * .34 * min(1.2, chunk.w * .5); p += vec3(sin(time * 5. + own.y * 9. + own.z * 7.), 0, cos(time * 4.3 + own.x * 8.)) * .014 * k * gust;
  }
  float size = world0.w, s = chunk.x * 13.7 + chunk.y * 7.1 + chunk.z * 3.3 + luck0 * 91., luck = hash(s), big = chunk.w * size, wear = world2.w, gone = world3.y, rise = world2.z;
  if (rise < 90.) {
    // Piece by piece it drops into its place.
    float t = clamp((rise - chunk.y * size - luck * .35) / .8, 0., 1.); vec3 q = p - chunk.xyz; p = chunk.xyz + q * smoothstep(0., .45, t); p.y += (1. - t) * (1. - t) * 1.7 / size;
  }
  float off = gone > 0. ? 0. : big < 2.4 && chunk.y * size > .55 ? smoothstep(.42 + luck * .7, .47 + luck * .7, wear) : 0.;
  if (off > 0. || gone > 0.) {
    vec2 out_ = normalize(chunk.xz + vec2(hash(s + 1.) - .5, hash(s + 2.) - .5) * 1.4 + .001); vec3 mid = chunk.xyz, q = p - mid; float a;
    if (gone > 0.) {
      // It comes down from the top; heavy pieces stay lying in a heap until the grass has closed over them.
      float begin = max(0., .7 - chunk.y * .11) * (.3 + luck * .7), t = max(0., gone - begin), light = clamp(1.7 / max(.35, big), .3, 1.5), up = (1. + hash(s + 3.) * 3.4) * light, floor_ = max(.05, min(big * .2, .42)) / size, high = mid.y + (up * t - 8.8 * t * t) / size;
      a = min(t, 1.1) * (1.6 + hash(s + 4.) * 6.) * light; mid.xz += out_ * min(t, 1.05) * (.8 + hash(s + 5.) * 3.2) * light / size; mid.y = max(floor_, high); q *= mix(max(0., 1. - smoothstep(9. + luck * 5., 13. + luck * 5., gone)), 1., smoothstep(.5, 1., big)) * mix(1., .78, smoothstep(0., 1., t)); mid.y -= smoothstep(16. + luck * 6., 25. + luck * 5., gone) * (big * .7 + .3) / size;
    } else { a = off * (1. + luck * 2.); mid.xz += out_ * off * (.5 + hash(s + 6.) * 1.3); mid.y = mix(mid.y, max(.05, big * .2 / size), off * off); }
    vec3 axis = normalize(vec3(out_.y, .25 * (luck - .5), -out_.x)); vec4 r = vec4(axis * sin(a * .5), cos(a * .5)); p = mid + spin(r, q); n = spin(r, n);
  }
  p *= vec3(size, size * world1.w, size); if (world1.w != 1.) n = normalize(n * vec3(world1.w, 1., world1.w));
  if (world1.z != 0.) { p.yz = wheel(p.yz, -world1.z); n.yz = wheel(n.yz, -world1.z); }
  if (world1.y != 0.) { p.xy = wheel(p.xy, world1.y); n.xy = wheel(n.xy, world1.y); }
  p.xz = wheel(p.xz, world1.x); n.xz = wheel(n.xz, world1.x);
  return at0 + p;
}
`
const VERTEX = COMMON + RAISED + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vOwn; out vec3 vFlat; flat out vec4 vSkin; flat out vec4 vState; flat out vec4 vMore; flat out vec4 vMiddle; out float vFar;
void main() {
  vWorld = raised(vNormal, vOwn); gl_Position = viewProjection * vec4(vWorld, 1.); vFar = distance(uEye, vWorld); vFlat = normal.xyz;
  float t = world3.z; vColor = color; vColor.rgb *= vec3(floor(t / 65536.), floor(mod(t, 65536.) / 256.), mod(t, 256.)) / 200.;
  vSkin = meta; vState = vec4(world2.w, world3.xy, floor(world3.w) / 63.); vMore = vec4(world0.w, world2.z, fract(world3.w), world0.y); vMiddle = chunk;
}`
const DEPTH = COMMON + RAISED + 'void main() { vec3 n, own; vec3 at = raised(n, own); gl_Position = viewProjection * vec4(at, 1.); }'
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vOwn; in vec3 vFlat; flat in vec4 vSkin; flat in vec4 vState; flat in vec4 vMore; flat in vec4 vMiddle; in float vFar;
uniform vec4 uCap; uniform vec3 uDirt; uniform float uFine;
float puffs(vec3 p) { return noise(p) * .6 + noise(p * 2.3 + 5.) * .4; }
void main() {
  if (vFar < 6.5 && hash2(floor(gl_FragCoord.xy)) > smoothstep(2.5, 6.5, vFar)) discard;
  int kind = int(vSkin.y + .5); float gloss = vSkin.z / 255., open = vColor.a, seed = vMore.z, power = vState.w, near = uFine * smoothstep(75., 22., vFar);
  vec3 base = real(vColor.rgb), n = normalize(vNormal), v = normalize(uEye - vWorld), glow = vec3(0), q = vOwn, m = normalize(vFlat); float metal = 0., capped = 0., high = (vWorld.y - vMore.w);
  // How far along the wall a spot lies, and how far up.
  vec3 off = q - vMiddle.xyz; float across = vSkin.w > .5 && vSkin.w < 1.5 ? atan(off.z, off.x) * max(.12, length(off.xz)) : dot(q.xz, normalize(vec2(-m.z, m.x) + 1e-4)); bool lies = abs(m.y) > .8;
  vec2 uv = lies ? q.xz : vec2(across, q.y); vec3 side = lies ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), n) + 1e-4), over = cross(n, side);
  if (kind == ${STONE}) {
    vec2 s = vec2(.44, .23); float row = floor(uv.y / s.y); uv.x += mod(row, 2.) * s.x * .5 + hash(row + 3.) * .14; vec2 cell = floor(uv / s), f = uv - cell * s; float luck = hash2(cell * .37 + seed + 2.3), gap = min(min(f.x, s.x - f.x), min(f.y, s.y - f.y)), dents = noise(q * 9.);
    base *= .78 + .34 * luck + .16 * (dents - .5); base = mix(base, base * vec3(1.08, 1., .88), step(.8, fract(luck * 7.)));
    if (near > .01) { base *= 1. - near * .5 * smoothstep(.024, .004, gap); vec2 lean = vec2(smoothstep(.05, .0, f.x) - smoothstep(.05, .0, s.x - f.x), smoothstep(.05, .0, f.y) - smoothstep(.05, .0, s.y - f.y)); n = normalize(n - (side * lean.x + over * lean.y) * .55 * near + (vec3(dents, noise(q * 9. + 4.), noise(q * 9. + 8.)) - .5) * .28 * near); }
    base *= .82 + .22 * noise(q * .9 + seed * 7.); capped = .8;
  }
  else if (kind == ${TILE}) {
    float steep = max(.25, length(m.xz)); vec2 s = vec2(.2, .19), p = vec2(across, q.y / steep); float row = floor(p.y / s.y); p.x += mod(row, 2.) * s.x * .5; vec2 cell = floor(p / s), f = fract(p / s); float luck = hash2(cell * .43 + seed), scale = f.y + (f.x - .5) * (f.x - .5) * 1.5;
    base *= .74 + .42 * luck; base *= mix(1., mix(.42, 1.14, smoothstep(0., .42, scale)), max(.35, near)); n = normalize(n + over * (scale - .45) * .5 * near + side * (f.x - .5) * .35 * near); base *= .86 + .24 * noise(q * 1.1); capped = 1.;
  }
  else if (kind == ${THATCH}) { float steep = max(.25, length(m.xz)); vec2 p = vec2(across, q.y / steep); float s = noise2(vec2(p.x * 46., p.y * 4.)), t = noise2(p * vec2(9., 2.)), f = fract(p.y / .42 + t * .25); base *= .55 + .5 * s + .28 * t; base *= .74 + .34 * smoothstep(0., .4, f); n = normalize(n + side * (s - .5) * .8 * near + over * (f - .5) * .3 * near); capped = .9; }
  else if (kind == ${PLASTER}) { float s = puffs(q * 2.1 + seed * 5.); base *= .8 + .3 * s; base = mix(base, base * vec3(.62, .55, .45), smoothstep(.62, .2, high + s * .5) * .6); n = normalize(n + (vec3(noise(q * 13.), noise(q * 13. + 3.), noise(q * 13. + 6.)) - .5) * .16 * near); }
  else if (kind == ${PLANK}) { float wide = .155, cell = floor(uv.x / wide), f = fract(uv.x / wide), luck = hash(cell * 1.7 + seed), s = noise2(vec2(uv.x * 70., uv.y * 3.2 + luck * 40.)); base *= .7 + .34 * luck + .26 * (s - .4); base *= 1. - .6 * near * smoothstep(.09, .02, min(f, 1. - f)); n = normalize(n + side * ((f - .5) * .5 + (s - .5) * .3) * near); capped = .6; }
  else if (kind == ${WOOD}) { float s = noise(q * vec3(7., 7., 7.)) * .5 + noise(q * vec3(31., 23., 31.)) * .5; base *= .72 + .5 * s; n = normalize(n + (vec3(s, noise(q * 22. + 4.), noise(q * 22. + 8.)) - .5) * .25 * near); capped = .55; }
  else if (kind == ${BARK}) { float s = noise(vec3(q.x * 9., q.y * 2.2, q.z * 9.)), t = noise(vec3(q.x * 26., q.y * 5., q.z * 26.)); base *= .55 + .62 * s * .6 + .3 * t; n = normalize(n + (vec3(s, .5, noise(vec3(q.x * 9., q.y * 2.2, q.z * 9.) + 5.)) - .5) * .9 * near); capped = .7; }
  else if (kind == ${ROCK}) { float s = puffs(q * 2.3 + seed * 9.), t = noise(q * 8.); base *= .62 + .5 * s + .2 * t; float vein = abs(noise(q * 1.5 + 9. + seed) + (t - .5) * .22 - .5); base *= 1. - .4 * smoothstep(.05, .01, vein) * near; n = normalize(n + (vec3(t, noise(q * 8. + 5.), noise(q * 8. + 9.)) - .5) * .5 * max(near, .3)); gloss *= .6; capped = 1.; }
  else if (kind == ${SAND_}) { base *= .84 + .3 * noise(q * 7.); }
  else if (kind == ${LEAF} || kind == ${NEEDLE}) {
    // A crown is a cloud of leaves: ragged at its rim, brighter where the sun shines through it.
    float edge = dot(n, v), s = noise(q * (kind == ${LEAF} ? vec3(7.5) : vec3(9., 4., 9.)) + seed * 7.), t = noise(q * 19. + seed * 3.); if (vSkin.w < 1.5 && s * .55 + t * .45 > edge * 2.1 + .34) discard;
    float lit_ = max(0., dot(-v, uSunWay)), thin = pow(1. - max(0., edge), 1.5); base *= .58 + .5 * s + .3 * (t - .4); base = mix(base, base * vec3(1.22, 1.1, .74), smoothstep(.55, .9, s) * .45); base *= .5 + .58 * smoothstep(-.8, .7, n.y);
    n = normalize(n + (vec3(noise(q * 8. + 2.), noise(q * 8. + 5.), noise(q * 8. + 9.)) - .5) * (vSkin.w > 1.5 ? .5 : 1.3)); glow = base * uSunColor * (thin * (.12 + .3 * lit_ * lit_) + .03); gloss = .12; capped = kind == ${NEEDLE} ? .9 : .5;
  }
  else if (kind == ${METAL}) { metal = .85; float s = noise(q * vec3(23., 7., 23.)); gloss *= 1. - .3 * s; base *= .82 + .28 * noise(q * 3.1 + seed * 5.); }
  else if (kind == ${TEAM}) { base *= uTeams[1] * (.9 + .16 * noise(q * 5.)); gloss = .12; }
  else if (kind == ${CLOTH}) { base *= .86 + .24 * noise(q * 6. + seed * 3.); gloss = .08; }
  else if (kind == ${LEATHER}) base *= .78 + .4 * noise(q * 11.);
  else if (kind == ${LAMP}) { glow = base * (2.2 + .5 * sin(uTime * 7. + seed * 30.)) * (.35 + power); base *= .3; }
  else if (kind == ${TONE}) { glow = base * uTones[1] * 2.5 * (.4 + power); base *= .3; }
  else if (kind == ${PANE}) { float s = .72 + .28 * noise(vec3(uTime * 1.7, seed * 40. + floor(q.x * 2.) + floor(q.z * 2.) * 5., 1.)); glow = base * (.22 + 1.5 * power) * s; base *= .16; gloss = .75; }
  else if (kind == ${GEM}) { float thin = pow(1. - max(0., dot(n, v)), 2.); glow = base * (.35 + .75 * thin + .3 * sin(uTime * 1.9 + seed * 6. + q.y * 2.)) * (.5 + power * .8); gloss = .92; }
  else if (kind == ${EMBER}) { float s = noise(q * 7. + vec3(0, -uTime * .8, seed * 9.)); glow = mix(base * .3, base * 2.6 + vec3(.5, .2, 0), smoothstep(.25, .75, s)) * (.4 + power); base *= .12; }
  else base *= .9 + .18 * noise(q * 3.3 + seed);
  // Snow, sand, moss or ash lies on whatever looks up, and the ground creeps up whatever stands on it.
  if (capped > 0.) { float lie = n.y * .72 + vFlat.y * .28 + (puffs(q * 2.6 + seed * 4.) - .5) * .7; lie = smoothstep(.98 - uCap.w * .5, 1.12 - uCap.w * .5, lie) * min(1., uCap.w * 1.4) * capped; base = mix(base, uCap.rgb * (.86 + .24 * noise(q * 5.)), lie); gloss *= 1. - lie * .7; metal *= 1. - lie; }
  if (high < .5) { float s = smoothstep(.34, .0, high + (noise(vWorld * 5.) - .5) * .3); base = mix(base, uDirt * .8, s * .55); glow *= 1. - s * .5; }
  base *= .74 + .26 * smoothstep(0., .8, high);
  float wear = vState.x, gone = vState.z, soot = 0., crack = 0.;
  // Below nothing: what lies about loses its colours.
  if (wear < 0.) { base = mix(base, vec3(.92, .95, 1.04) * (.06 + dot(base, vec3(.32, .48, .2)) * .66), -wear); metal *= 1. + wear * .6; }
  if (wear > .03 || gone > 0.) {
    float w = gone > 0. ? 1. : wear, fine = noise(q * 5.2), wide = noise(q * 1.5 + seed * 9.);
    soot = w * smoothstep(.2, .8, wide * .75 + fine * .3 + w * .5 - .14 - high * .03); base *= 1. - soot * .72; glow *= 1. - w * .5;
    float vein = abs(noise(q * 2.1 + 7.) + fine * .16 - .58); crack = smoothstep(.25, .85, w) * smoothstep(.05, .012, vein) * smoothstep(.3, .6, wide); base *= 1. - crack * .8;
  }
  float shade = shaded(vWorld, normalize(vNormal)); vec3 c = lit(base, n, v, vWorld, open, gloss, metal * (1. - soot), shade) + glow * mix(open, 1., .5);
  if (wear > .5 && gone <= 0.) c += vec3(1., .26, .04) * crack * (wear - .5) * 5. * (.7 + .3 * sin(uTime * 5. + q.x * 3. + q.z * 2.));
  if (gone > 0.) { float s = hash2(floor(gl_FragCoord.xy)); if (s < smoothstep(20., 27., gone)) discard; }
  c += vec3(1., .82, .62) * vState.y * .5;
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`
const NAMES = { attributes: ['normal', 'color', 'meta', 'pivot', 'chunk'] }

// ---- the models, forged when they are first needed ------------------------------------------------------------
const known = new Map<string, Shape>()
export function shapeOf(model: string, level = 1, calling = 0, far: 0 | 1 | 2 = 0): Shape {
  const key = `${model}@${level}.${calling}/${far}`; let shape = known.get(key)
  if (!shape) { const work = BUILT[model]; if (!work) throw Error('Nobody knows how to build ' + model); const f = new Mason(far, level, calling); work(f); known.set(key, shape = f.shape()) }
  return shape
}

interface Batch { mesh: Mesh; data: Float32Array; many: number; room: number }
/** Something that never moves, and how far it reaches around its middle. */
export interface Place extends Stand { model: string; level: number; calling: number; r: number; /** Gives way when something is built here. */ soft?: boolean; hidden?: boolean }
export class Things {
  private readonly batches = new Map<string, Batch>(); private readonly material: ShaderMaterial; private readonly depth: ShaderMaterial | null
  readonly places: Place[] = []
  private view: Matrix | null = null; private ex = 0; private ey = 0; private ez = 0; private sharp = 1
  constructor(private readonly scene: Scene, light: Light, land: Palette, private readonly cast: (meshes: readonly Mesh[], depth: ShaderMaterial | null) => void) {
    this.material = light.material(scene, 'things', VERTEX, FRAGMENT, { ...NAMES, uniforms: ['uCap', 'uDirt', 'uFine'] }); const cap = colorOf(land.cap)
    this.material.setVector4('uCap', new Vector4(cap.x, cap.y, cap.z, land.capped)).setVector3('uDirt', colorOf(land.dirt)).setFloat('uFine', light.quality > 0 ? 1 : 0)
    this.depth = light.quality > 0 ? light.material(scene, 'things shade', DEPTH, DEPTH_FRAGMENT, { ...NAMES, lit: false }) : null
  }
  private batch(model: string, level: number, calling: number, far: 0 | 1 | 2): Batch {
    const key = `${model}@${level}.${calling}/${far}`, old = this.batches.get(key)
    if (old) return old
    const shape = shapeOf(model, level, calling, far), engine = this.scene.getEngine(), mesh = new Mesh(key, this.scene), bytes = (data: Uint8Array | Int8Array, kind: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, kind, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, shape.position, 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, shape.pivot, 'pivot', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, shape.chunk, 'chunk', false, undefined, 4))
    bytes(shape.normal, 'normal', VertexBuffer.BYTE, true); bytes(shape.color, 'color', VertexBuffer.UNSIGNED_BYTE, true); bytes(shape.meta, 'meta', VertexBuffer.UNSIGNED_BYTE, false)
    mesh.setIndices(shape.index, shape.position.length / 3)
    mesh.material = this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
    const batch: Batch = { mesh, data: new Float32Array(0), many: 0, room: 0 }
    this.batches.set(key, batch); this.cast([mesh], this.depth); this.grow(batch, 8); lasting(mesh, () => ({ matrix: batch.data }))
    return batch
  }
  private grow(batch: Batch, room: number) {
    const data = new Float32Array(room * 16); data.set(batch.data); batch.data = data; batch.room = room
    buffers(batch.mesh, () => ({ matrix: data })); batch.mesh.thinInstanceCount = batch.many
  }
  /** Something that stays where it is. */
  plant(model: string, o: Pick<Stand, 'x' | 'z'> & Partial<Stand> & { level?: number; calling?: number; soft?: boolean }) {
    const s = stand(o), shape = shapeOf(model, o.level ?? 1, o.calling ?? 0, 2), place: Place = { ...s, model, level: o.level ?? 1, calling: o.calling ?? 0, r: Math.max(shape.wide, shape.tall * .6) * s.size, soft: o.soft }
    this.places.push(place); return place
  }
  /** `sharp` is how many pixels one metre covers a metre away from the eye. */
  begin(view: Matrix, eye: { x: number; y: number; z: number }, sharp: number) { this.view = view; this.ex = eye.x; this.ey = eye.y; this.ez = eye.z; this.sharp = sharp; for (const batch of this.batches.values()) batch.many = 0 }
  /** Draws one of them, if it is in the picture. `r` is how far it reaches. */
  put(model: string, level: number, calling: number, s: Stand, r: number) {
    const { m } = this.view!, high = s.y + r * .5, w = s.x * m[3] + high * m[7] + s.z * m[11] + m[15], spare = r * 2.2 + 5
    if (w < -spare) return
    const u = Math.abs(s.x * m[0] + high * m[4] + s.z * m[8] + m[12]), v = Math.abs(s.x * m[1] + high * m[5] + s.z * m[9] + m[13]); if (u > w + spare * 2.6 || v > w + spare * 3) return
    const size = r * this.sharp / Math.max(1, Math.hypot(s.x - this.ex, high - this.ey, s.z - this.ez)), far = size > 110 ? 0 : size > 30 ? 1 : 2
    if (size < 1.6) return
    const batch = this.batch(model, level, calling, far)
    if (batch.many >= batch.room) this.grow(batch, batch.room * 2)
    const d = batch.data; let k = batch.many++ * 16
    d[k++] = s.x; d[k++] = s.y; d[k++] = s.z; d[k++] = s.size; d[k++] = s.yaw; d[k++] = s.pitch; d[k++] = s.roll; d[k++] = s.tall
    d[k++] = s.aim; d[k++] = s.kick; d[k++] = s.rise; d[k++] = s.wear; d[k++] = s.flash; d[k++] = s.gone; d[k++] = s.tint; d[k] = Math.round(Math.max(0, Math.min(1, s.power)) * 63) + Math.min(.999, Math.max(0, s.seed))
  }
  end() {
    for (const p of this.places) if (!p.hidden) this.put(p.model, p.level, p.calling, p, p.r)
    for (const { mesh, many } of this.batches.values()) { if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0); if (many) { mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0) } }
  }
  get drawn() { let n = 0, points = 0; for (const { mesh, many } of this.batches.values()) { n += many; points += many * mesh.getTotalVertices() } return { n, points, meshes: this.batches.size } }
}
