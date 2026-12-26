// Everybody on the field, as the camera sees him. The motions of `art/moves.ts` are laid down once in a texture, and the graphics
// card bends thousands of bodies by itself. What each of them is doing is decided here, frame by frame, from what the battle says:
// who strikes with which stroke, who holds his shield up, who is thrown and how he lands, and who stays lying where he fell.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { EMBER, FLESH, GEM, LAMP, METAL, ROCK, TEAM, TONE, type Vec } from '../../interstellar-defense/art/forge'
import { type Quat, spun, times } from '../../interstellar-defense/art/pose'
import { buffers, lasting } from '../../interstellar-defense/scene/layer'
import { COMMON, LIGHT, type Light } from '../../interstellar-defense/scene/shade'
import { CONTACT, SPIN, STROKES } from '../arms'
import type { ClipName, Rig } from '../art/moves'
import { MODELS } from '../art/models'
import { Smith } from '../art/smith'
import { CLOTH, FUR, LEATHER, MAIL, type Model, SKIN, WOOD } from '../art/wear'
import { CAP, DOWN, FALL, FLY, FREE, GUARD, REEL, RISE, STRIKE } from '../crowd'
import type { Battle, Fx } from '../engine'
import type { UnitKind } from '../types'
import { UNITS } from '../units'
import type { Blow } from '../wrath'
import { WATER_Y } from '../lay'
import { ROPES } from '../tactics'
import { HAULS } from './ropes'

const WIDE = 512
/** What is going on with somebody besides his motion. */
export const BURNING = 1, CHILLED = 2, MARKED = 4, BARED = 8, SHUT_IN = 16, FAVOURED = 32, CHOSEN = 64, WARDED = 128
/** How somebody goes: he sinks into the grass, falls to pieces, or turns to light. */
const SINKS = 1, BREAKS = 2, LIGHT_ = 3

const BEND = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; in vec4 extra; in vec4 trait;
uniform mat4 viewProjection; uniform sampler2D uMoves; uniform vec2 uMovesSize;
void bone(float column, float row, out vec4 q, out vec3 p) { vec2 at = vec2(column * 2. + .5, row + .5) / uMovesSize; q = textureLod(uMoves, at, 0.); p = textureLod(uMoves, at + vec2(1. / uMovesSize.x, 0), 0.).xyz; }
void both(float column, out vec4 q, out vec3 p) {
  bone(column, world2.x, q, p);
  if (world2.z > .001) { vec4 r; vec3 s; bone(column, world2.y, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, world2.z); p = mix(p, s, world2.z); }
}
/** Where a point of the body is in the world, and which way its surface looks. */
void bent(out vec3 world, out vec3 n) {
  float way = floor(extra.w / 4.); vec4 q; vec3 p; both(meta.x, q, p);
  if (meta.y >= 16.) {
    if (world3.y > .001) { vec4 r; vec3 s; bone(meta.x, world3.x, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, world3.y); p = mix(p, s, world3.y); }
    q = normalize(q);
    // Shoulders and weapon turn about the waist, whatever the legs are doing.
    float y = -world3.z * .5, e = world3.w * .5; vec4 turn = chain(vec4(0, sin(y), 0, cos(y)), vec4(0, 0, sin(e), cos(e)));
    p = spin(turn, p - trait.xyz) + trait.xyz; q = chain(turn, q);
    vec4 h; vec3 hp; both(world2.w, h, hp); h = normalize(h); p = spin(h, p) + hp; q = chain(h, q);
  } else q = normalize(q);
  float gone = extra.z, kind = mod(meta.y, 16.);
  if (gone > 0. && way == ${BREAKS}.) {
    // To pieces: every part goes its own way, tumbles, and stays lying there for a while.
    float s = trait.w * 17. + meta.x * 3.1; vec3 out_ = normalize(vec3(hash(s) - .5, .35 + hash(s + 1.) * .7, hash(s + 2.) - .5) + vec3(p.x, 0, p.z) * .8); float speed = 1.6 + hash(s + 3.) * 2.6, t = min(gone, .95);
    p += out_ * speed * t * (1. - t * .28) / max(.6, world0.w); p.y -= 4.6 * t * t / max(.6, world0.w); p.y = max(p.y, .07);
    vec3 axis = normalize(vec3(hash(s + 4.) - .5, hash(s + 5.) - .5, hash(s + 6.) - .5)); float a = t * (3. + hash(s + 7.) * 7.) * .5; q = chain(vec4(axis * sin(a), cos(a)), q);
    p.y -= smoothstep(7., 10., gone) * .6;
  }
  vec3 own = position;
  // Whatever is loose blows in the wind, more so the further down it hangs.
  if ((kind == ${CLOTH}. || kind == ${TEAM}.) && meta.z > 217.) { float low = max(0., (meta.w > .5 ? (meta.w - 1.) / 80. - 1. : 0.) - own.y), s = uTime * 6.5 + trait.w * 40.; own.x += (sin(s + own.y * 11. + own.z * 7.) * .06 + sin(s * 1.7 - own.y * 17.) * .03) * low * 1.6; own.z += sin(s * .8 + own.y * 9.) * .05 * low; }
  vec3 at = spin(q, own) + p; n = spin(q, normal.xyz);
  world = world0.xyz + spin(world1, at * world0.w); n = spin(world1, n);
  if (gone > 0. && way == ${SINKS}.) world.y -= smoothstep(0., 2.2, gone) * .3 * world0.w;
  // Whatever the fallen held has flown out of their hands.
  if (extra.y < 0.) { float arm = floor(-extra.y), off = meta.x - arm; if (arm > .5 && (abs(off - .5) < .9 || abs(off - 4.) < .4)) world = world0.xyz - vec3(0, 60., 0); }
}
`
const VERTEX = COMMON + BEND + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vBody; flat out vec4 vLook; flat out vec4 vState; out float vFar;
void main() {
  bent(vWorld, vNormal);
  gl_Position = viewProjection * vec4(vWorld, 1.); vFar = distance(uEye, vWorld);
  vColor = color; vBody = position; vLook = vec4(mod(meta.y, 16.), meta.z / 255., mod(extra.w, 4.), trait.w); vState = vec4(extra.xyz, floor(extra.w / 4.));
}`
const DEPTH = COMMON + BEND + /* glsl */`
void main() { vec3 at, n; bent(at, n); gl_Position = viewProjection * vec4(at, 1.); }`
export const DEPTH_FRAGMENT = 'precision highp float; layout(location = 0) out vec4 outColor; void main() { outColor = vec4(1); }'
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vBody; flat in vec4 vLook; flat in vec4 vState; in float vFar;
uniform float uFar;
bool has(float bits, float bit) { return mod(floor(bits / bit), 2.) > .5; }
/** Small rings, one row shifted against the next. */
float rings(vec2 p) { p.x += step(.5, fract(p.y * .5)) * .5; vec2 d = fract(p) - .5; float r = length(d); return smoothstep(.12, .3, r) * smoothstep(.55, .38, r); }
void main() {
  int kind = int(vLook.x + .5), side = int(vLook.z + .5); float gloss = vLook.y, open = vColor.a, seed = vLook.w, bits = vState.y, gone = vState.z, near = (1. - uFar) * smoothstep(24., 7., vFar);
  vec3 team = uTeams[side], tone = uTones[side], base = real(vColor.rgb), n = normalize(vNormal), v = normalize(uEye - vWorld), glow = vec3(0); float metal = 0., thin = pow(1. - max(0., dot(n, v)), 2.);
  vec3 q = vBody;
  if (kind == ${TEAM}) { base *= team * (.93 + .14 * hash(seed * 91.)); if (gloss < .4 || gloss > .85) { base *= 1. - near * .16 * step(.5, fract((q.x + q.z) * 46. + step(.5, fract(q.y * 46.)) * .5)); base *= .86 + .2 * smoothstep(-.35, .3, q.y); gloss = .1; } }
  else if (kind == ${METAL}) { metal = .85; if (near > .02) { float s = noise(q * vec3(70., 14., 70.)); gloss *= 1. - near * .3 * s; base *= 1. - near * .16 * smoothstep(.55, .9, noise(q * 21. + seed * 5.)); } }
  else if (kind == ${CLOTH}) { base *= .94 + .12 * hash(seed * 53. + 1.); base *= 1. - near * .14 * step(.5, fract((q.x + q.z) * 46. + step(.5, fract(q.y * 46.)) * .5)); gloss = .08; }
  else if (kind == ${SKIN}) {
    if (side == 1) { float s = hash(seed * 37.); base *= s > .78 ? vec3(.36, .25, .2) : s > .5 ? vec3(.7, .56, .46) : vec3(1); } else base *= mix(vec3(.82, .84, .92), vec3(1.14, 1.02, .92), hash(seed * 37.));
    glow = base * vec3(.42, .13, .08) * thin * .8; base *= 1. - near * .1 * noise(q * 30.);
  }
  else if (kind == ${FUR}) {
    if (gloss > .7) { float s = hash(seed * 71. + side_(side)); base = real(s > .82 ? vec3(.86, .8, .7) : s > .62 ? vec3(.85, .62, .28) : s > .4 ? vec3(.6, .29, .14) : s > .18 ? vec3(.32, .19, .13) : vec3(.13, .11, .13)); gloss = .35; }
    float s = noise(q * vec3(34., 9., 34.)); base *= .74 + .5 * mix(.5, s, max(near, .25)); n = normalize(n + (vec3(noise(q * 40.), noise(q * 40. + 5.), noise(q * 40. + 9.)) - .5) * .5 * near);
  }
  else if (kind == ${LEATHER}) { base *= .82 + .34 * mix(.5, noise(q * 26.), .3 + near * .7); }
  else if (kind == ${MAIL}) { float a = atan(q.z, q.x); vec2 p = vec2(a * 9., q.y * 62.); float s = mix(.62, rings(p), near); metal = .7; base *= .4 + .85 * s; gloss = .5; }
  else if (kind == ${WOOD}) { float s = noise(vec3(q.x * 5., q.y * 34., q.z * 34.)); base *= .74 + .46 * s; }
  else if (kind == ${LAMP}) { glow = base * 2.7; base *= .3; }
  else if (kind == ${TONE}) { glow = base * tone * 2.8; base *= tone * .3; }
  else if (kind == ${GEM}) { glow = base * (.4 + .6 * thin + .28 * sin(uTime * 2.3 + seed * 6. + q.y * 3.)); gloss = .92; }
  else if (kind == ${ROCK}) { float s = noise(q * 9. + seed * 3.); base *= .62 + .62 * s; gloss *= .5; n = normalize(n + (vec3(noise(q * 17.), noise(q * 17. + 5.), noise(q * 17. + 9.)) - .5) * .5); }
  else if (kind == ${EMBER}) { float s = noise(q * 6. + vec3(0, -uTime * .6, seed * 9.)); glow = mix(base * .5, base * 2.8 + vec3(.5, .2, 0), smoothstep(.25, .8, s)); base *= .15; }
  else if (kind == ${FLESH}) { float lit_ = max(0., dot(-n, uSunWay)); glow = base * uSunColor * lit_ * .3 + base * thin * .2; base *= .8 + .3 * noise(q * 12.); }
  // From afar somebody's colours count more than his buttons.
  base = mix(base, base * .5 + team * .34, uFar * (kind == ${TEAM} ? 0. : .3));
  // The fallen lose their colours at once: nobody should take them for somebody who still stands.
  float grey = bits < 0. ? clamp((fract(-bits) - .05) / .9, 0., 1.) : 0.;
  if (grey > 0.) { float g = dot(base, vec3(.32, .48, .2)); base = mix(base, vec3(.92, .95, 1.04) * (.075 + g * .62), grey); glow *= 1. - grey; metal *= 1. - grey * .8; gloss *= 1. - grey * .6; }
  float shade = shaded(vWorld, n); vec3 c = lit(base, n, v, vWorld, open, gloss, metal, shade);
  // A thin light along the outline keeps people apart in a crowd.
  float rim = pow(1. - max(0., dot(n, v)), 3.); c += mix(vec3(.34), team * 2.2, .55) * rim * (.24 + .4 * uFar) * open * (1. - grey);
  c += glow * open;
  if (bits > .5) {
    if (has(bits, ${BURNING}.)) { float s = noise(q * 7. - vec3(0, uTime * 5., 0)); c = mix(c * .55, c, .4) + vec3(3.2, 1., .12) * smoothstep(.45, .85, s); }
    if (has(bits, ${CHILLED}.)) { float g = dot(c, vec3(.3, .5, .2)); c = mix(c, vec3(.45, .75, 1.1) * (g + .2), .5) + vec3(.3, .6, .95) * rim * .9; }
    if (has(bits, ${MARKED}.)) c += vec3(1.3, .9, .25) * rim * (1. + .5 * sin(uTime * 8.));
    // His guard is down: whoever sees that in time strikes home.
    if (has(bits, ${BARED}.)) c += vec3(2.6, .85, .18) * (rim * 1.35 + .03 + .05 * uFar) * (.7 + .3 * sin(uTime * 22.));
    if (has(bits, ${SHUT_IN}.)) { float g = dot(c, vec3(.3, .5, .2)); c = mix(c, vec3(g) * vec3(.62, .68, .86), .5); }
    if (has(bits, ${FAVOURED}.)) c += vec3(1.1, .72, .22) * rim * 1.1;
    if (has(bits, ${CHOSEN}.)) c += vec3(.35, .85, 1.5) * rim * (1.2 + .5 * sin(uTime * 5.));
    if (has(bits, ${WARDED}.)) c += vec3(.75, .35, 1.35) * rim * .7;
  }
  c = mix(c, vec3(2.8, 2.5, 2.1), vState.x * vState.x * .62);
  if (gone > 0.) {
    float way = vState.w;
    if (way == ${LIGHT_}.) { float s = hash3(floor(q * 18.) + seed), cut = gone * .95; if (s < cut) discard; c = mix(c, tone * 3.2, .15 + .75 * smoothstep(cut + .3, cut, s)); }
    else if (way == ${SINKS}.) { float s = hash2(floor(gl_FragCoord.xy)); if (s < smoothstep(.7, 2.2, gone)) discard; }
    else { float s = hash2(floor(gl_FragCoord.xy)); if (s < smoothstep(7.5, 10., gone)) discard; }
  }
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`.replace('void main() {', 'float side_(int side) { return float(side) * 3.; }\nvoid main() {')

type Row = readonly [row: number, frames: number, loop: boolean]
interface Reel { base: number; clips: Partial<Record<ClipName, Row>> }
/** One outfit from one distance: a mesh, and everybody who wears it. */
interface Lod { mesh: Mesh; a: Float32Array; b: Float32Array; c: Float32Array; many: number }
/** One kind of unit, and one with a calling that is built differently, ready to be drawn. */
interface Tape { kind: UnitKind; model: Model; reel: Reel; looks: (Lod[] | undefined)[]; tall: number; way: number; called: (Tape | undefined)[] }
/** Somebody who has fallen. The battle has forgotten him already. */
interface Fallen { tape: Tape; side: number; gear: number; calling: number; seed: number; size: number; x: number; y: number; z: number; vx: number; vz: number; vy: number; yaw: number; from: number; turns: number; back: boolean; at: number; clip: ClipName; hold: number; lies: number; way: number; dust: boolean; slide: number; wet: boolean; over: boolean }

const half = new Float32Array(1), bitsOf = new Uint32Array(half.buffer)
function toHalf(v: number) {
  half[0] = v; const b = bitsOf[0], sign = b >>> 16 & 0x8000, e = (b >>> 23 & 255) - 112, m = b >>> 13 & 1023
  return e <= 0 ? sign : e >= 31 ? sign | 0x7bff : sign | e << 10 | m
}
const smooth = (u: number) => u * u * (3 - 2 * u)
/** Seconds the fallen stay lying before the grass takes them. */
const LIES = [5.5, 8] as const

export class Troops {
  private readonly tapes = new Map<UnitKind, Tape>()
  private moves!: Float32Array
  private readonly material: ShaderMaterial; private readonly farMaterial: ShaderMaterial; readonly depth: ShaderMaterial | null
  readonly meshes: Mesh[] = []
  // ---- what the picture remembers about everybody
  private readonly gen = new Int32Array(CAP).fill(-1); private readonly yaw = new Float32Array(CAP); private readonly phase = new Float32Array(CAP); private readonly clip = new Uint8Array(CAP); private readonly since = new Float32Array(CAP)
  private readonly before = new Float32Array(CAP); private readonly over = new Float32Array(CAP); private readonly row = new Float32Array(CAP); private readonly gear = new Uint8Array(CAP); private readonly calling = new Uint8Array(CAP)
  /** The act of the last frame, when it began, whether he fell on his back, and a stroke of his own that the battle does not count: at a wall, or a throw. */
  private readonly acted = new Uint8Array(CAP); private readonly began = new Float32Array(CAP); private readonly onBack = new Uint8Array(CAP); private readonly swung = new Float32Array(CAP); private readonly hewn = new Float32Array(CAP); private readonly tilt = new Float32Array(CAP); private readonly jolt = new Float32Array(CAP * 3)
  /** Rows, weights and turns of the last frame: what `spot` needs to find a point of somebody's body again. */
  private readonly now = new Float32Array(CAP * 12); private readonly root = new Float32Array(CAP * 4)
  /** How hard a giant is struggling against ropes, from 0 up to a little more than 1, and when somebody threw his (see ropes.ts). */
  readonly strain = new Float32Array(CAP); readonly cast = new Float32Array(CAP).fill(-9)
  /** When a big one last lit up from a blow. With forty people at it it would otherwise do nothing else, and look like chalk. */
  private readonly lit = new Float32Array(CAP).fill(-9)
  readonly fallen: Fallen[] = []
  /** Told of every new mesh, so that it can throw a shadow. */
  onMesh?: (mesh: Mesh) => void
  /** Reported when somebody who was thrown hits the ground. */
  onLand?: (x: number, z: number, mass: number, hard: number) => void
  /** Somebody drops into the water. */
  onSplash?: (x: number, z: number, mass: number) => void
  most = 360
  /** The block somebody has pointed at. */
  picked = 0
  seen = 0
  time = 0
  constructor(private readonly scene: Scene, light: Light, private readonly battle: Battle, kinds: readonly UnitKind[], shadows: boolean, private readonly high: (x: number, z: number) => number = () => 0) {
    // Shelves, as many motions side by side as fit. Whoever has the same build and the same weapon shares them.
    let x = 0, y = 0, tall = 0
    const rigs = new Map<Rig['clips'], { rig: Rig; x: number; y: number }>()
    for (const { rig } of kinds.flatMap(kind => [MODELS[kind], ...Object.values(MODELS[kind].called ?? {})])) {
      if (rigs.has(rig.clips)) continue
      const clips = new Set(Object.values(rig.clips)), rows = [...clips].reduce((sum, clip) => sum + clip.frames + 1, 0)
      if ((x + rig.bones) * 2 > WIDE) { x = 0; y += tall; tall = 0 }
      rigs.set(rig.clips, { rig, x, y }); x += rig.bones; tall = Math.max(tall, rows)
    }
    const rows = Math.max(1, y + tall), moves = this.moves = new Float32Array(WIDE * rows * 4), reels = new Map([...rigs].map(([clips, at]) => [clips, this.record(at.rig, at.x, at.y, moves)]))
    const own = { attributes: ['normal', 'color', 'meta', 'extra', 'trait'], samplers: ['uMoves'] }
    this.material = light.material(scene, 'troops', VERTEX, FRAGMENT, { ...own, uniforms: ['uMovesSize', 'uFar'] })
    this.farMaterial = light.material(scene, 'troops far', VERTEX, FRAGMENT, { ...own, uniforms: ['uMovesSize', 'uFar'] })
    this.depth = shadows ? light.material(scene, 'troops shade', DEPTH, DEPTH_FRAGMENT, { ...own, uniforms: ['uMovesSize'], lit: false }) : null
    const tape = (kind: UnitKind, model: Model, called: Tape['called'] = []): Tape => ({ kind, model, reel: reels.get(model.rig.clips)!, looks: [], tall: Math.max(UNITS[kind].height, .6), way: model.breaks ? BREAKS : SINKS, called })
    for (const kind of kinds) { const model = MODELS[kind], { called } = model; this.tapes.set(kind, tape(kind, model, called && [undefined, called[1] && tape(kind, called[1]), called[2] && tape(kind, called[2])])) }
    const data = new Uint16Array(moves.length); for (let k = 0; k < moves.length; k++) data[k] = toHalf(moves[k])
    const texture = new RawTexture(data, WIDE, rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT)
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    for (const material of [this.material, this.farMaterial, this.depth]) material?.setTexture('uMoves', texture).setVector2('uMovesSize', new Vector2(WIDE, rows))
    this.material.setFloat('uFar', 0); this.farMaterial.setFloat('uFar', 1)
  }
  private record(rig: Rig, base: number, top: number, moves: Float32Array): Reel {
    const clips: Reel['clips'] = {}, known = new Map<object, Row>(), last = new Float32Array(rig.bones * 4)
    let row = top
    for (const [name, clip] of Object.entries(rig.clips) as [ClipName, NonNullable<(typeof rig.clips)[ClipName]>][]) {
      const old = known.get(clip)
      if (old) { clips[name] = old; continue }
      const entry: Row = [row, clip.frames, clip.loop]
      clips[name] = entry; known.set(clip, entry)
      for (let k = 0; k <= clip.frames; k++, row++) {
        const pose = clip.at(clip.loop ? k % clip.frames / clip.frames : clip.frames < 2 ? 0 : k / clip.frames), h: Quat = pose.turned(0), hp: Vec = [pose.p[0], pose.p[1], pose.p[2]], back: Quat = [-h[0], -h[1], -h[2], h[3]]
        for (let b = 0; b < rig.bones; b++) {
          let q = pose.turned(b), p: Vec = [pose.p[b * 3], pose.p[b * 3 + 1], pose.p[b * 3 + 2]]
          if (rig.upper >> b & 1) { q = times(back, q); p = spun(back, [p[0] - hp[0], p[1] - hp[1], p[2] - hp[2]]) }
          // The same turn can be written down in two ways; frames next to each other have to agree on one.
          if (q[0] * last[b * 4] + q[1] * last[b * 4 + 1] + q[2] * last[b * 4 + 2] + q[3] * last[b * 4 + 3] < 0) q = [-q[0], -q[1], -q[2], -q[3]]
          last.set(q, b * 4); const at = (row * WIDE + (base + b) * 2) * 4; moves.set(q, at); moves.set(p, at + 4)
        }
      }
    }
    return { base, clips }
  }
  /** One outfit, seen from one distance. */
  private forge({ kind, model, reel }: Tape, gear: number, calling: number, far: 0 | 1 | 2): Lod {
    const { rig } = model, rest = rig.clips.idle!.at(0), engine = this.scene.getEngine(), f = new Smith(far, gear, calling)
    model.build(f)
    const { position, normal, color, meta, index } = f.finish((bone, px, py, pz) => rest.spot(bone, [px, py, pz])), mesh = new Mesh(`${kind} ${gear}${calling} ${far}`, this.scene)
    for (let k = 0; k < meta.length; k += 4) { if (rig.upper >> meta[k] & 1) meta[k + 1] += 16; meta[k] += reel.base }
    const bytes = (data: Int8Array | Uint8Array, name: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, name, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3))
    bytes(normal, 'normal', VertexBuffer.BYTE, true); bytes(color, 'color', VertexBuffer.UNSIGNED_BYTE, true); bytes(meta, 'meta', VertexBuffer.UNSIGNED_BYTE, false)
    mesh.setIndices(index, position.length / 3)
    mesh.material = far > 1 ? this.farMaterial : this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
    const room = UNITS[kind].big ? 4 : 32, lod: Lod = { mesh, a: new Float32Array(room * 16), b: new Float32Array(room * 4), c: new Float32Array(room * 4), many: 0 }
    lasting(mesh, () => ({ matrix: lod.a, extra: lod.b, trait: lod.c })); mesh.thinInstanceCount = 0; mesh.setEnabled(false)
    this.meshes.push(mesh); this.drawn.push(lod); this.onMesh?.(mesh)
    return lod
  }
  /** Outfits that nobody wears yet are made one piece at a time while the battle goes on; until then the closest one has to do. */
  private readonly wanted: { tape: Tape; key: number }[] = []
  private look(tape: Tape, gear: number, calling: number): Lod[] {
    const key = gear + calling * 4, look = tape.looks[key]
    if (look && look.length > 2) return look
    if (!look) { tape.looks[key] = []; this.wanted.push({ tape, key }) }
    const others = tape.looks.filter(l => l && l.length > 2)
    if (others.length) return others[others.length - 1]!
    while (tape.looks[key]!.length < 3) tape.looks[key]!.push(this.forge(tape, gear, calling, tape.looks[key]!.length as 0 | 1 | 2))
    return tape.looks[key]!
  }
  /** Makes what is missing. Returns whether anything is left to do. */
  prepare(milliseconds = 4) {
    const from = performance.now()
    while (this.wanted.length) {
      const { tape, key } = this.wanted[0], look = tape.looks[key]!
      if (look.length < 3) look.push(this.forge(tape, key % 4, key >> 2, look.length as 0 | 1 | 2)); else this.wanted.shift()
      if (performance.now() - from > milliseconds) break
    }
    return this.wanted.length > 0
  }
  /** What will be needed soon: somebody has ordered it. */
  order(kind: UnitKind, gear: number, calling = 0) { const tape = this.tapeOf(kind, calling); if (tape && !tape.looks[gear + calling * 4]) { tape.looks[gear + calling * 4] = []; this.wanted.push({ tape, key: gear + calling * 4 }) } }
  private tapeOf(kind: UnitKind, calling: number) { const tape = this.tapes.get(kind); return tape?.called[calling] ?? tape }
  modelOf(kind: UnitKind, calling = 0) { return this.tapeOf(kind, calling)?.model }

  /** What somebody wears: the level and the calling of his camp, or how far the war has come. */
  private dress(i: number) {
    const { battle: b } = this, { crowd: c } = b
    if (c.layer[i] & 1) { const o = c.home[i] >= 0 ? b.byId(c.home[i]) : undefined; this.gear[i] = i === b.hero.i ? 3 : o ? Math.min(3, o.level - 1) : 0; this.calling[i] = o?.spec ?? 0; return }
    const late = b.level.endless ? Math.min(1, b.wave / 24) : b.wave / Math.max(1, b.level.waves.length), luck = (i * .618 + c.gen[i] * .37) % 1
    this.gear[i] = Math.min(3, Math.floor(late * (1.6 + b.level.tier * .5) + luck * .9)); this.calling[i] = b.squads.byId.get(c.squad[i])?.chief ? 1 : 0
  }

  /** Which blow a giant is winding up for. */
  private readonly wound = new Map<number, ClipName>()
  windup(i: number, blow: string) { this.wound.set(i, WOUND[blow as Blow] ?? 'slash') }

  /** Decides for everybody what he is doing right now, and hands it to the graphics card. `share` is how far we are between the last step and the next one. */
  draw(view: Matrix, eye: { x: number; y: number; z: number }, share: number, dt: number, time: number, detail: number) {
    const { battle: { crowd: c, squads, hero }, now } = this, t = this.time = time
    for (const lod of this.drawn) lod.many = 0
    this.seen = 0
    for (let i = 0; i < c.n; i++) {
      if (!c.alive[i]) { this.gen[i] = -1; continue }
      const def = c.def[i], fresh = this.gen[i] !== c.gen[i]
      if (fresh) this.dress(i)
      const tape = this.tapeOf(def.kind, this.calling[i])
      if (!tape) continue
      const { rig } = tape.model, { clips } = tape.reel, act = c.act[i], air = c.layer[i] > 1
      const x = c.px[i] + (c.x[i] - c.px[i]) * share, z = c.pz[i] + (c.z[i] - c.pz[i]) * share, speed = c.pace[i]
      if (fresh) { this.gen[i] = c.gen[i]; this.yaw[i] = c.hd[i]; this.phase[i] = (i * .618) % 1; this.clip[i] = 0; this.since[i] = -9; this.over[i] = 0; this.acted[i] = FREE; this.swung[i] = 0; this.hewn[i] = this.cast[i] = -9; this.strain[i] = this.tilt[i] = 0; this.jolt[i * 3] = this.jolt[i * 3 + 1] = this.jolt[i * 3 + 2] = 0 }
      let up = (def.y ?? 0) + c.y[i] + this.high(x, z)
      const q = squads.byId.get(c.squad[i]), u = c.actD[i] > 0 ? Math.min(1, (c.actT[i] + share / 30) / c.actD[i]) : 0
      if (act !== this.acted[i]) {
        this.began[i] = t; this.acted[i] = act
        // Whoever is thrown back comes down on his back, whoever is thrown forward on his face.
        if (act === FLY) this.onBack[i] = Math.sin(c.hd[i]) * c.vx[i] + Math.cos(c.hd[i]) * c.vz[i] < .4 ? 1 : 0
        else if (act === DOWN && def.big) this.onBack[i] = 0
        else if (act === DOWN && this.now[i * 12 + 3] >= 0 && t - this.since[i] > .5) this.onBack[i] = i * 7 % 3 ? 1 : 0
      }
      // ---- which way he looks
      let goal = c.hd[i]
      if (act === FLY || act === DOWN || act === RISE) goal = act === FLY && Math.hypot(c.vx[i], c.vz[i]) > .6 ? Math.atan2(c.vx[i], c.vz[i]) + (this.onBack[i] ? Math.PI : 0) : this.yaw[i]
      let d = goal - this.yaw[i]; d -= Math.round(d / 6.28319) * 6.28319; this.yaw[i] += d * Math.min(1, dt * (def.big ? 6 : 13))
      let yaw = this.yaw[i]
      // ---- what the legs are doing
      let name: ClipName = 'idle', when = this.phase[i], hard = false
      const busy = q && this.battle.clock - q.fray < 1.6, stroke = act === STRIKE ? STROKES[c.move_[i]] : null, still = speed < (def.big ? .5 : 1), wound = c.raise[i]
      const roped = c.rope[i] >= 0 && (act === FREE || act === GUARD) && t >= this.cast[i], sprawls = act === DOWN && def.big && !air
      if (act === FLY) name = 'fly'
      // Giants fall over their own feet as slowly as a tree, and try to get up again while everybody is upon them.
      else if (sprawls) { const at = (c.actT[i] + share / 30) / ROPES.falls * HITS; name = 'die1'; when = at < .86 ? at : .86 - .09 * Math.max(0, Math.sin(at * 6)) * Math.min(1, at - .86) }
      else if (act === DOWN) name = this.onBack[i] ? 'limp' : 'prone'
      else if (act === RISE) { name = this.onBack[i] ? 'riseB' : 'riseF'; when = u; hard = true }
      else if (act === REEL) { name = 'reel'; when = u }
      else if (stroke && still && !air) { name = stroke; when = u; }
      else if (c.stunT[i] > 0) { name = 'reel'; when = .45 + Math.sin(t * 9 + i) * .05 }
      else if (q?.flee && still) name = q.trapped > this.battle.clock ? 'cower' : 'ready'
      else if (q?.flee) name = 'flee'
      else if (roped && still && clips.haul) { const since = t - this.cast[i]; name = since < CASTS ? 'cast' : 'haul'; when = since / CASTS }
      else if (def.big && still && this.strain[i] > .1 && !wound && clips.strain) name = 'strain'
      else if (act === GUARD && still) { name = 'guard'; when = 0 }
      else if (!still && !air) name = speed < 1.9 && !def.big ? 'walk' : c.mom[i] > .55 && (busy || q?.drive || q?.rush) && clips.charge ? 'charge' : clips.run && speed > 2.1 ? 'run' : 'walk'
      else if (busy || c.foe[i] >= 0) name = 'ready'
      const own = clips[name] ?? clips.idle!
      if (own[2]) {
        const long = name === 'walk' ? rig.walk : rig.run
        this.phase[i] += name === 'walk' || name === 'run' || name === 'charge' || name === 'flee' ? speed * dt / Math.max(.3, long) : dt * (name === 'fly' ? 1.5 : air ? (rig.beat?.[name === 'ready' ? 1 : 0] ?? 1.5) * (.94 + (i % 5) * .03) : name === 'ready' ? .95 : name === 'cower' ? 1.6 : name === 'strain' ? .35 + this.strain[i] * .4 : .42)
        this.phase[i] -= Math.floor(this.phase[i]); when = name === 'haul' ? (t * HAULS + (i % 7) * .012) % 1 : this.phase[i]
      }
      const code = NUMBER[name], row = own[0] + (own[1] < 2 ? 0 : Math.min(1, when) * own[1])
      if (this.clip[i] !== code) { this.before[i] = this.clip[i] ? this.row[i] : row; this.since[i] = hard ? -9 : t; this.clip[i] = code }
      this.row[i] = row
      const fade = name === 'fly' ? .07 : stroke && name === stroke ? .07 : name === 'reel' ? .06 : name === 'guard' ? .08 : def.big ? .22 : .15, mix = Math.max(0, 1 - (t - this.since[i]) / fade)
      // ---- what the arms are doing on top of that
      let over = 0, weight = 0
      if (act < REEL && !q?.flee) {
        if (stroke && name !== stroke) { const s = clips[stroke]; if (s) { over = s[0] + u * s[1]; weight = Math.min(1, u * 9) * Math.min(1, (1 - u) * 6) } }
        else if (act === GUARD && name !== 'guard' && clips.guard) { over = clips.guard[0]; weight = 1 }
        else if (wound && !stroke) {
          // Giants wind up for as long as the red circle on the ground takes to fill.
          const s = clips[this.wound.get(i) ?? 'slash'] ?? clips.chop; if (s) { const v = wound > 0 ? wound * CONTACT : CONTACT + (1 + wound) * (1 - CONTACT); over = s[0] + v * s[1]; weight = wound > 0 ? Math.min(1, wound * 5) : Math.min(1, -wound * 4) }
        } else if (!stroke) {
          if (c.swing[i] > this.swung[i] + .05) this.hewn[i] = t
          const since = t - this.hewn[i], long = def.big ? .9 : .5
          if (since < long && i !== hero.i) { const s = clips[i & 1 ? 'chop' : 'slash']; if (s) { const v = .2 + since / long * .8; over = s[0] + v * s[1]; weight = Math.min(1, since * 14) * Math.min(1, (1 - v) * 6) } }
          else if (i === hero.i && hero.fired < .42 && clips.shot) { const v = .28 + hero.fired / .42 * .72; over = clips.shot[0] + v * clips.shot[1]; weight = Math.min(1, (1 - v) * 5) }
        }
      }
      this.swung[i] = c.swing[i]
      const had = this.over[i]
      this.over[i] = weight > had ? Math.min(weight, had + dt * 14) : Math.max(weight, had - dt * 8)
      if (!over && this.over[i] > .01) over = now[i * 12 + 4]
      weight = this.over[i]
      if (stroke && c.move_[i] === SPIN) yaw += smooth(Math.max(0, Math.min(1, (u - .14) / .58))) * Math.PI * 2
      // ---- how the whole body lies in space
      const size = rig.size * (.965 + ((i * 7 + c.gen[i] * 3) % 8) * .01), turn = yaw - Math.PI / 2, cy = Math.cos(turn / 2), sy = Math.sin(turn / 2), r4 = i * 4
      let pitch = 0, px = x, pz = z
      if (air && act === STRIKE && c.foe[i] >= 0 && c.alive[c.foe[i]]) {
        // Whoever fights in the air swoops down on his foe and is carried on past him.
        const f = c.foe[i], k = smooth(u < CONTACT ? u / CONTACT : (1 - u) / (1 - CONTACT)) * (def.big ? .3 : .55); px += (c.x[f] - x) * k; pz += (c.z[f] - z) * k; up += ((c.def[f].y ?? .6) + this.high(c.x[f], c.z[f]) - up) * k * .8
      }
      if (act === FLY && !air) { const down = (c.vy[i] + Math.sqrt(Math.max(0, c.vy[i] ** 2 + 2 * FALL * c.y[i]))) / FALL, past = t - this.began[i], whole = past + down; pitch = (this.onBack[i] ? 1 : -1) * (Math.PI / 2 + (whole > .85 ? Math.PI * 2 : 0)) * smooth(Math.min(1, past / Math.max(.12, whole) * 1.06)); this.tilt[i] = pitch }
      else if (act === DOWN && !air && !sprawls) pitch = (this.onBack[i] ? 1 : -1) * Math.PI / 2
      // The ropes pull its legs away from under it: the middle of a giant comes to lie where it stood.
      if (def.big && (act === DOWN || act === RISE) && !air) { const k = -def.height * SLIDES * (act === DOWN ? smooth(Math.min(1, c.actT[i] / ROPES.falls)) : 1 - smooth(u)); px += Math.sin(yaw) * k; pz += Math.cos(yaw) * k }
      let qx = 0, qy = sy, qz = 0, qw = cy
      if (pitch) {
        // Head over heels about the middle of the body, not about its feet.
        toppled(rig.falls, cy, sy, pitch, T); [qx, qy, qz, qw] = T
        const mid = rig.middle * size, ox = 2 * (qx * qy - qw * qz) * mid, oy = (1 - 2 * (qx * qx + qz * qz)) * mid, oz = 2 * (qy * qz + qw * qx) * mid, lift = act === DOWN ? rig.flat * size : Math.max(rig.flat * size, mid * Math.min(1, 1 - Math.min(1, Math.abs(pitch) / 1.4) * .5))
        px = x - ox; pz = z - oz; up += lift - oy
      } else if (act !== RISE && !sprawls) {
        // Leaning away from a blow, and into a turn.
        const j = i * 3; if (c.hurt[i] < .05 && this.jolt[j + 2] < .5) { const f = c.foe[i], a = f >= 0 ? Math.atan2(c.x[i] - c.x[f], c.z[i] - c.z[f]) : yaw + Math.PI; this.jolt[j] = Math.sin(a); this.jolt[j + 1] = Math.cos(a); this.jolt[j + 2] = 1 }
        this.jolt[j + 2] *= Math.max(0, 1 - dt * 8)
        const k = this.jolt[j + 2] * (def.big ? .05 : .2), g = def.big ? this.strain[i] : 0, bend = g * g * .11, sway = g * Math.sin(t * 5.3 + i) * .05, lx = this.jolt[j] * k + (air ? c.vx[i] * .04 : 0) + Math.sin(yaw) * bend + Math.cos(yaw) * sway, lz = this.jolt[j + 1] * k + (air ? c.vz[i] * .04 : 0) + Math.cos(yaw) * bend - Math.sin(yaw) * sway, l = Math.hypot(lx, lz)
        if (l > .004) { const a = Math.min(.7, l), s = Math.sin(a / 2) / l, w = Math.cos(a / 2), tx = lz * s, tz = -lx * s; qx = tx * cy - tz * sy; qy = w * sy; qz = tz * cy + tx * sy; qw = w * cy }
      }
      this.root[r4] = qx; this.root[r4 + 1] = qy; this.root[r4 + 2] = qz; this.root[r4 + 3] = qw
      const k = i * 12; now[k] = row; now[k + 1] = this.before[i]; now[k + 2] = mix; now[k + 3] = tape.reel.base; now[k + 4] = over; now[k + 5] = weight; now[k + 6] = 0; now[k + 7] = 0; now[k + 8] = px; now[k + 9] = up; now[k + 10] = pz; now[k + 11] = size
      if (def.big && c.hurt[i] < .05 && (t - this.lit[i] > GLINT || t < this.lit[i])) this.lit[i] = t
      const flash = Math.max(0, 1 - (def.big ? t - this.lit[i] : c.hurt[i]) / .12), bits = (c.burnT[i] > 0 ? BURNING : 0) | (c.slowT[i] > 0 && c.slowK[i] < 1 ? CHILLED : 0) | (c.weakT[i] > 0 && !sprawls ? MARKED : 0) | (c.open[i] > 0 && act !== FLY && act !== DOWN ? BARED : 0) | (c.jam[i] > .5 && !(c.layer[i] & 1) ? SHUT_IN : 0) | (q && q.side && q.resolve > .12 ? FAVOURED : 0) | (q && this.picked === q.id ? CHOSEN : 0) | (q?.cover?.kind === 'ward' ? WARDED : 0)
      this.push(view, eye, detail, tape, px, up, pz, size, qx, qy, qz, qw, row, this.before[i], mix, over, weight, x, up, z, flash * (def.big ? .22 : .5), bits, 0, c.layer[i] & 1, (i * .7548 + c.gen[i] * .57) % 1, this.gear[i], this.calling[i])
    }
    this.bury(view, eye, dt, t, detail)
    for (const { mesh, many } of this.drawn) {
      if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0)
      if (!many) continue
      mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0); mesh.thinInstancePartialBufferUpdate('extra', many, 0); mesh.thinInstancePartialBufferUpdate('trait', many, 0)
    }
  }
  /** All outfits there are, from all distances. */
  private readonly drawn: Lod[] = []
  /** Whether anybody can see it, from how close, and then off to the graphics card. */
  private push(view: Matrix, eye: { x: number; y: number; z: number }, detail: number, tape: Tape, px: number, py: number, pz: number, size: number, qx: number, qy: number, qz: number, qw: number, row: number, before: number, mix: number, over: number, weight: number, x: number, y: number, z: number, flash: number, bits: number, gone: number, side: number, seed: number, gear: number, calling: number) {
    const m = view.m, { tall } = tape, my = y + tall * .5, w = m[3] * x + m[7] * my + m[11] * z + m[15], room = (tall + 2) * 1.4
    if (w < -room) return
    const cx = m[0] * x + m[4] * my + m[8] * z + m[12], cy = m[1] * x + m[5] * my + m[9] * z + m[13]
    if (Math.abs(cx) > w + room || Math.abs(cy) > w + room * 1.4) return
    const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, far = Math.sqrt(dx * dx + dy * dy + dz * dz) / Math.max(1, tall * .7) / detail, lod = this.look(tape, gear, calling)[far < 15 ? 0 : far < 42 ? 1 : 2]
    if ((lod.many + 1) * 16 > lod.a.length) this.widen(lod)
    this.seen++
    const p = lod.many++ * 16, q = p / 4, { a, b, c } = lod, [wx, wy, wz] = tape.model.rig.waist
    a[p] = px; a[p + 1] = py; a[p + 2] = pz; a[p + 3] = size; a[p + 4] = qx; a[p + 5] = qy; a[p + 6] = qz; a[p + 7] = qw; a[p + 8] = row; a[p + 9] = before; a[p + 10] = mix; a[p + 11] = tape.reel.base; a[p + 12] = over; a[p + 13] = weight; a[p + 14] = 0; a[p + 15] = 0
    b[q] = flash; b[q + 1] = bits; b[q + 2] = gone; b[q + 3] = side + (gone > 0 ? this.way * 4 : 0); c[q] = wx; c[q + 1] = wy; c[q + 2] = wz; c[q + 3] = seed
  }
  private way = 0
  /** Twice the room for a crowd that has grown. */
  private widen(lod: Lod) { const more = (old: Float32Array) => { const wide = new Float32Array(old.length * 2); wide.set(old); return wide }; lod.a = more(lod.a); lod.b = more(lod.b); lod.c = more(lod.c); buffers(lod.mesh, () => ({ matrix: lod.a, extra: lod.b, trait: lod.c })) }

  // ---- the fallen --------------------------------------------------------------------------------------
  /** Somebody has fallen. Whoever was only cut down sinks to the ground where he stood, whoever was struck hard flies. */
  fall(e: Fx) {
    const { battle: { crowd: c } } = this, i = e.i ?? -1, known = i >= 0 && this.gen[i] === c.gen[i], tape = this.tapeOf(e.kind as UnitKind, known ? this.calling[i] : 0)
    if (!tape) return
    const def = UNITS[e.kind as UnitKind], { rig } = tape.model, hard = e.r ?? 0, vx = e.vx ?? 0, vz = e.vz ?? 0, v = Math.hypot(vx, vz), yaw = known ? this.yaw[i] : e.a ?? 0
    const thrown = !def.big && !def.air && (hard > 2.3 || (e.side === 0 && e.n === 1) || (e.side === 1 && e.n === 1) || known && c.act[i] === FLY), away = Math.sin(yaw) * vx + Math.cos(yaw) * vz, back = v < .3 ? Math.random() < .5 : away < .3 * v, yielded = e.n === 5
    const f: Fallen = {
      tape, side: e.side ?? 0, gear: known ? this.gear[i] : 1, calling: known ? this.calling[i] : 0, seed: known ? (i * .7548 + c.gen[i] * .57) % 1 : Math.random(), size: known && now(this, i) ? this.now[i * 12 + 11] : rig.size, x: e.x, y: Math.max(0, e.y ?? 0), z: e.z, vx: 0, vz: 0, vy: 0, yaw, from: 0, turns: 0, back, at: this.time, hold: 0, lies: LIES[0] + Math.random() * (LIES[1] - LIES[0]), way: tape.way, dust: false, slide: 0, wet: false, over: false,
      clip: yielded ? 'yield' : (['die0', 'die1', 'die2', 'die3'] as const)[back ? (Math.random() < .62 ? 0 : 2) : Math.random() < .6 ? 1 : 3],
    }
    // Whoever is struck where he lies stays there: nobody gets up only to fall again.
    const laid = known && !yielded && !def.air && c.act[i] === DOWN
    if (laid) { f.back = !!this.onBack[i]; f.yaw = this.yaw[i]; f.vx = vx * .3; f.vz = vz * .3; f.slide = .3; if (def.big) { f.clip = 'die1'; f.x -= Math.sin(yaw) * def.height * SLIDES; f.z -= Math.cos(yaw) * def.height * SLIDES; f.over = true } else { f.clip = 'fly'; f.dust = true; f.hold = this.time } }
    else if (yielded) { f.lies = 2.6 + Math.random() * 1.6; f.way = LIGHT_ }
    else if (def.air || thrown) {
      const k = Math.min(1.5, .8 + hard * .12); f.vx = vx * k; f.vz = vz * k; f.vy = def.air ? 1 : Math.min(8.5, 2.6 + hard * .72 + Math.random() * 1.6); f.clip = 'fly'
      if (v > .5) f.yaw = Math.atan2(vx, vz) + (back ? Math.PI : 0)
      f.from = known ? this.tilt[i] : 0; f.turns = f.vy > 5.4 ? 1 : 0
    } else { f.vx = vx * .5; f.vz = vz * .5; f.slide = .35 }
    if (tape.model.breaks && !f.over) f.clip = known && c.act[i] < FLY ? 'reel' : 'fly'
    if (this.fallen.length >= this.most) this.fallen.splice(0, this.fallen.length - this.most + 1)
    this.fallen.push(f)
  }
  private bury(view: Matrix, eye: { x: number; y: number; z: number }, dt: number, t: number, detail: number) {
    const { fallen } = this
    let kept = 0
    for (const f of fallen) {
      const { tape } = f, { rig, breaks } = tape.model, { clips } = tape.reel, age = t - f.at, land = this.high(f.x, f.z)
      let row = 0, pitch = 0, lift = 0, gone = 0, rest = age - .8
      if (breaks) gone = Math.max(.001, age)
      if (f.clip === 'fly' && !f.dust) {
        f.vy -= FALL * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.z += f.vz * dt
        if (land < WATER_Y - .15 && f.y < WATER_Y) { if (!f.wet) { f.wet = true; this.onSplash?.(f.x, f.z, UNITS[tape.kind].mass) } f.vy = Math.max(f.vy, -.55); f.vx *= 1 - Math.min(1, dt * 5); f.vz *= 1 - Math.min(1, dt * 5) }
        const left = Math.max(0, (f.vy + Math.sqrt(Math.max(0, f.vy ** 2 + 2 * FALL * Math.max(0, f.y - land)))) / FALL), whole = age + left
        const done = Math.min(1, age / Math.max(.1, whole))
        // Wings turn over once on the way down and come to lie on the belly; whatever is heavy goes down nose first.
        pitch = rig.falls === 'belly' ? UNITS[tape.kind].big ? -.62 * smooth(Math.min(1, done * 2.4)) * (1 - smooth(Math.max(0, done * 6 - 5))) : (f.back ? 1 : -1) * Math.PI * 2 * smooth(done) : f.from + ((f.back ? 1 : -1) * (Math.PI / 2 + f.turns * Math.PI * 2) - f.from) * smooth(done)
        const clip = clips.fly ?? clips.idle!; row = clip[0] + (t * 1.7 + f.seed * 3) % 1 * clip[1]
        if (f.y <= land) { this.onLand?.(f.x, f.z, UNITS[tape.kind].mass, -f.vy); f.y = land; if (f.vy < -4.5 && !UNITS[tape.kind].big) { f.vy *= -.24; f.vx *= .45; f.vz *= .45; f.from = pitch; f.turns = 0; f.at = t - .001 - Math.min(age, .001); f.lies += age } else { f.dust = true; f.hold = t; f.slide = .5 } }
        const mid = rig.middle * f.size; lift = Math.max(rig.flat * f.size, mid * (1 - Math.min(1, Math.abs(pitch) / 1.4) * .5))
      } else if (f.clip === 'fly') { pitch = rig.falls === 'belly' ? 0 : (f.back ? 1 : -1) * Math.PI / 2; row = (clips[f.back ? 'limp' : 'prone'] ?? clips.fly ?? clips.idle!)[0]; lift = rig.flat * f.size; rest = t - f.hold - .35 }
      else { const clip = clips[f.clip] ?? clips.idle!; row = clip[0] + (clip[2] ? (t * .6 + f.seed) % 1 : f.over ? 1 : Math.min(1, age / (f.clip === 'die3' ? 1.05 : .72))) * clip[1]; f.y = Math.max(land, f.y - 6 * dt) }
      if (f.slide > 0) { f.x += f.vx * dt; f.z += f.vz * dt; const k = Math.max(0, 1 - dt * 6); f.vx *= k; f.vz *= k; f.slide -= dt }
      if (!breaks && age > f.lies) gone = age - f.lies
      if (gone > (breaks ? 10 : f.way === LIGHT_ ? 1.2 : 2.3)) continue
      fallen[kept++] = f
      toppled(rig.falls, Math.cos(f.yaw / 2 - Math.PI / 4), Math.sin(f.yaw / 2 - Math.PI / 4), pitch, T); const [qx, qy, qz, qw] = T
      let px = f.x, py = f.y, pz = f.z
      if (pitch || rig.falls === 'belly' && f.clip === 'fly') { const mid = rig.middle * f.size; px -= 2 * (qx * qy - qw * qz) * mid; pz -= 2 * (qy * qz + qw * qx) * mid; py += lift - (1 - 2 * (qx * qx + qz * qz)) * mid }
      this.way = f.way
      // Grey as soon as he is down, and soon no more than a third of him shows above the grass.
      const flying = f.clip === 'fly' && !f.dust, grey = f.way !== SINKS ? 0 : flying ? Math.min(.6, age * .9) : Math.min(1, f.clip === 'fly' ? .6 + (t - f.hold) * 2 : age * 1.8), deep = f.way === SINKS && !flying ? smooth(Math.max(0, Math.min(1, rest / 1.5))) : 0; py -= deep * rig.flat * f.size * 1.15
      this.push(view, eye, detail * (deep > .9 ? .36 : .7), tape, px, py, pz, f.size, qx, qy, qz, qw, row, row, 0, 0, 0, f.x, f.y, f.z, Math.max(0, .4 - age * 4), breaks ? 0 : -((rig.arms ?? 0) + .05 + grey * .9), gone, f.side, f.seed, f.gear, f.calling)
    }
    fallen.length = kept
  }

  // ---- finding a point of somebody's body again -----------------------------------------------------
  private read(column: number, row: number, q: number[], p: number[]) {
    const { moves } = this, r = Math.floor(row), f = row - r, a = (r * WIDE + column * 2) * 4, b = (Math.min(moves.length / WIDE / 4 - 1, r + 1) * WIDE + column * 2) * 4
    for (let k = 0; k < 4; k++) q[k] = moves[a + k] + (moves[b + k] - moves[a + k]) * f
    for (let k = 0; k < 3; k++) p[k] = moves[a + 4 + k] + (moves[b + 4 + k] - moves[a + 4 + k]) * f
  }
  private laid(column: number, row: number, weight: number) {
    this.read(column, row, Q2, P2); const s = Q[0] * Q2[0] + Q[1] * Q2[1] + Q[2] * Q2[2] + Q[3] * Q2[3] < 0 ? -1 : 1
    for (let j = 0; j < 4; j++) Q[j] += (Q2[j] * s - Q[j]) * weight
    for (let j = 0; j < 3; j++) P[j] += (P2[j] - P[j]) * weight
  }
  /** Where in the world a point on a bone is at this moment. False if nobody of that kind is being drawn. */
  spot(i: number, bone: number, at: Vec, out: number[]): boolean {
    const { now, battle: { crowd } } = this, k = i * 12
    if (!crowd.alive[i] || !now[k + 11] || this.gen[i] !== crowd.gen[i]) return false
    const rig = this.tapeOf(crowd.def[i].kind, this.calling[i])!.model.rig, base = now[k + 3], size = now[k + 11]
    this.read(base + bone, now[k], Q, P); if (now[k + 2] > .001) this.laid(base + bone, now[k + 1], now[k + 2])
    let v: number[]
    if (rig.upper >> bone & 1) {
      if (now[k + 5] > .001) this.laid(base + bone, now[k + 4], now[k + 5])
      level(Q); v = turned(Q, at[0], at[1], at[2]); v[0] += P[0]; v[1] += P[1]; v[2] += P[2]
      this.read(base, now[k], Q, P); if (now[k + 2] > .001) this.laid(base, now[k + 1], now[k + 2])
      level(Q); v = turned(Q, v[0], v[1], v[2])
    } else { level(Q); v = turned(Q, at[0], at[1], at[2]) }
    const r = i * 4; v = turned([this.root[r], this.root[r + 1], this.root[r + 2], this.root[r + 3]], (v[0] + P[0]) * size, (v[1] + P[1]) * size, (v[2] + P[2]) * size)
    out[0] = v[0] + now[k + 8]; out[1] = v[1] + now[k + 9]; out[2] = v[2] + now[k + 10]
    return true
  }
  gearOf(i: number) { return this.gear[i] }
  /** How much larger than drawn. */
  sizeOf(i: number) { return this.now[i * 12 + 11] || 1 }
  callingOf(i: number) { return this.calling[i] }
}
const WOUND: Record<Blow, ClipName> = { stomp: 'stomp', sweep: 'slash', slam: 'pound', butt: 'bash', blaze: 'chop', breath: 'shot', rock: 'shot', boulder: 'shot', stone: 'shot', pot: 'shot', bomb: 'chop', meteor: 'shot', powder: 'chop' }
/** Head over heels, over the flank, or not at all: a turn by `angle` after one about the upright axis, whose half angle is given by its cosine and sine. */
function toppled(falls: Rig['falls'], cy: number, sy: number, angle: number, out: number[]) { const s = Math.sin(angle / 2), w = Math.cos(angle / 2); if (falls === 'side') { out[0] = cy * s; out[2] = -sy * s } else { out[0] = sy * s; out[2] = cy * s } out[1] = sy * w; out[3] = cy * w }
const T = [0, 0, 0, 1]
/** At which part of the motion `die1` the body hits the ground, how far a giant's feet slide back for every metre of its height, and seconds it takes to throw a rope. */
const HITS = .62, SLIDES = .28, CASTS = .5
/** Seconds between two glints of a giant under a hail of blows. */
const GLINT = .5
const now = (t: Troops, i: number) => (t as unknown as { now: Float32Array }).now[i * 12 + 11] > 0
const NUMBER = Object.fromEntries(['', 'idle', 'ready', 'walk', 'run', 'charge', 'guard', 'reel', 'fly', 'limp', 'prone', 'riseB', 'riseF', 'die0', 'die1', 'die2', 'die3', 'cower', 'yield', 'flee', 'cheer', 'cast', 'haul', 'strain', ...STROKES].map((name, k) => [name, k])) as Record<ClipName, number>, Q = [0, 0, 0, 1], P = [0, 0, 0], Q2 = [0, 0, 0, 1], P2 = [0, 0, 0]
const level = (q: number[]) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; for (let k = 0; k < 4; k++) q[k] /= l }
function turned([x, y, z, w]: readonly number[], a: number, b: number, c: number) { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx] }
