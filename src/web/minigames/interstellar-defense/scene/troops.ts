// Everybody on the battlefield, as the camera sees him. The motions of `moves.ts` are laid down once in a texture; the graphics card
// then bends thousands of bodies by itself. Here is decided what each of them is doing, frame by frame.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Leaving, Model } from '../art/figure'
import { EMBER, Forge, GEM, LAMP, TEAM, TONE, TREAD, ROCK, FLESH, CLOTH, METAL, type Vec } from '../art/forge'
import type { ClipName } from '../art/moves'
import { STRIKE } from '../art/moves'
import { type Quat, spun, times } from '../art/pose'
import { MODELS } from '../art/models'
import { ARMS, HEIGHT, IS_AIR, MAIN_ARM, RADIUS, UNITS } from '../content'
import { CAPACITY, DIG, DOWN, FALLEN, FLY, HELD, LEAP, LIVING, PLUNGE, RISE, RUSH, STAGGER, STUN } from '../crowd'
import type { Battle } from '../engine'
import { hyp } from '../vec'
import { lasting } from './layer'
import { COMMON, LIGHT, type Light } from './shade'

const WIDE = 512
/** What is going on with somebody besides his motion. */
export const BURNING = 1, POISONED = 2, FROZEN = 4, UNSEEN = 8, TURNED = 16, MARKED = 32, MENDING = 64, HALOED = 128, GILDED = 256
const LEAVING: Record<Leaving, number> = { pieces: 1, beam: 2, light: 3, melt: 4 }

const BEND = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; in vec4 extra; in vec4 trait;
uniform mat4 viewProjection; uniform sampler2D uMoves; uniform vec2 uMovesSize;
void bone(float column, float row, out vec4 q, out vec3 p) { vec2 at = vec2(column * 2. + .5, row + .5) / uMovesSize; q = textureLod(uMoves, at, 0.); p = textureLod(uMoves, at + vec2(1. / uMovesSize.x, 0), 0.).xyz; }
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
  vec4 q; vec3 p; both(meta.x, q, p);
  bool upper = meta.y >= 16.;
  if (upper) {
    if (world3.y > .001) { vec4 r; vec3 s; bone(meta.x, world3.x, r, s); if (dot(q, r) < 0.) r = -r; q = mix(q, r, world3.y); p = mix(p, s, world3.y); }
    q = normalize(q);
    // Shoulders and weapon turn about the waist, whatever the legs are doing.
    float y = -world3.z * .5, e = world3.w * .5; vec4 turn = chain(vec4(0, sin(y), 0, cos(y)), vec4(0, 0, sin(e), cos(e)));
    p = spin(turn, p - trait.xyz) + trait.xyz; q = chain(turn, q);
    vec4 h; vec3 hp; both(world2.w, h, hp); h = normalize(h); p = spin(h, p) + hp; q = chain(h, q);
  } else q = normalize(q);
  float gone = extra.z;
  if (gone > 0. && way == 1.) {
    // To pieces: every part flies off on its own way, and tumbles.
    float s = trait.w * 17. + meta.x * 3.1; vec3 out_ = normalize(vec3(hash(s) - .5, .35 + hash(s + 1.) * .7, hash(s + 2.) - .5) + vec3(p.x, 0, p.z) * .8); float speed = 2.2 + hash(s + 3.) * 3.4, t = min(gone, 1.1);
    p += out_ * speed * t * (1. - t * .28) / max(.6, world0.w); p.y -= 4.2 * t * t / max(.6, world0.w); p.y = max(p.y, .06);
    vec3 axis = normalize(vec3(hash(s + 4.) - .5, hash(s + 5.) - .5, hash(s + 6.) - .5)); float a = t * (3. + hash(s + 7.) * 7.) * .5; q = chain(vec4(axis * sin(a), cos(a)), q);
  }
  vec3 at = spin(q, position) + p; n = spin(q, normal.xyz);
  if (gone > 0. && way == 4.) { float s = min(1., gone * 1.4); at.xz *= 1. + s * .55; at.y *= max(.04, 1. - s); }
  if (gone > 0. && way == 1.) at = p + (at - p) * max(0., 1. - smoothstep(1.1, 2.4, gone));
  world = world0.xyz + spin(world1, at * world0.w); n = spin(world1, n);
  return true;
}
`
const VERTEX = COMMON + BEND + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vBody; flat out vec4 vLook; flat out vec4 vState;
void main() {
  if (!bent(vWorld, vNormal)) { gl_Position = vec4(0, 0, -2, 1); vColor = vec4(0); vLook = vState = vec4(0); vBody = vec3(0); return; }
  gl_Position = viewProjection * vec4(vWorld, 1.);
  vColor = color; vBody = position; vLook = vec4(mod(meta.y, 16.), meta.z / 255., mod(extra.w, 4.), trait.w); vState = vec4(extra.xyz, floor(extra.w / 64.));
}`
const DEPTH = COMMON + BEND + /* glsl */`
void main() { vec3 at, n; if (!bent(at, n)) { gl_Position = vec4(0, 0, -2, 1); return; } gl_Position = viewProjection * vec4(at, 1.); }`
export const DEPTH_FRAGMENT = 'precision highp float; layout(location = 0) out vec4 outColor; void main() { outColor = vec4(1); }'
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vBody; flat in vec4 vLook; flat in vec4 vState;
uniform float uFar;
bool has(float bits, float bit) { return mod(floor(bits / bit), 2.) > .5; }
void main() {
  int kind = int(vLook.x + .5), side = int(vLook.z + .5); float gloss = vLook.y, open = vColor.a, seed = vLook.w, bits = vState.y, gone = vState.z;
  vec3 team = uTeams[side], tone = uTones[side], base = real(vColor.rgb), n = normalize(vNormal), v = normalize(uEye - vWorld), glow = vec3(0); float metal = 0.;
  if (kind == ${TEAM}) base *= team;
  else if (kind == ${METAL}) metal = .85;
  else if (kind == ${CLOTH}) { base *= mix(vec3(1), team, .82); gloss = .12; }
  else if (kind == ${LAMP}) { glow = base * 2.6; base *= .3; }
  else if (kind == ${TONE}) { glow = base * tone * 2.8; base *= tone * .3; }
  else if (kind == ${GEM}) { float edge = pow(1. - max(0., dot(n, v)), 2.); base = mix(base, base * tone * 1.6, .45); glow = base * (.35 + .5 * edge + .25 * sin(uTime * 1.7 + seed * 6. + vBody.y * 3.)); gloss = .92; }
  else if (kind == ${TREAD}) { float s = step(.5, fract(atan(vBody.y, vBody.x) * 3.2)); base *= .45 + .55 * s; }
  else if (kind == ${ROCK}) { float s = noise(vBody * 9. + seed * 3.); base *= .62 + .62 * s; gloss *= .5; n = normalize(n + (vec3(noise(vBody * 17.), noise(vBody * 17. + 5.), noise(vBody * 17. + 9.)) - .5) * .5); }
  else if (kind == ${EMBER}) { float s = noise(vBody * 5. + vec3(0, -uTime * .5, seed * 9.)); vec3 hot = mix(base * .5, base * 2.8 + vec3(.5, .2, 0), smoothstep(.25, .8, s)); glow = hot; base *= .15; }
  else if (kind == ${FLESH}) { float thin = pow(1. - max(0., dot(n, v)), 1.5); glow = base * thin * .35; }
  // From afar somebody's colours count more than his buttons.
  base = mix(base, base * .35 + team * .4, uFar * (kind == ${TEAM} ? 0. : .32));
  if (has(bits, 256.)) glow += tone * .1 * pow(1. - max(0., dot(n, v)), 2.);
  float shade = shaded(vWorld, n); vec3 c = lit(base, n, v, vWorld, open, gloss, metal, shade);
  // A thin light along the outline keeps people apart in a crowd.
  float rim = pow(1. - max(0., dot(n, v)), 3.); c += mix(vec3(.35), team * 2.6, .75) * rim * (.3 + .4 * uFar) * open;
  c += glow * open;
  if (has(bits, ${BURNING}.)) { float s = noise(vBody * 6. - vec3(0, uTime * 5., 0)); c = mix(c * .55, c, .4) + vec3(3.2, 1., .12) * smoothstep(.45, .85, s); }
  if (has(bits, ${POISONED}.)) { float s = noise(vBody * 4. + uTime); c = mix(c, c * vec3(.6, 1.15, .4) + vec3(.02, .09, .005), .6) + vec3(.16, .6, .03) * smoothstep(.7, .82, s); }
  if (has(bits, ${TURNED}.)) { float s = step(.55, fract(vWorld.y * 5. - uTime * 3.)); c = mix(c, vec3(.5, .12, 1.1) * (dot(c, vec3(.4)) + .35), .5) + vec3(.5, .1, 1.4) * s * .4; }
  if (has(bits, ${MARKED}.)) c += vec3(1.4, .25, .1) * rim * (1. + .6 * sin(uTime * 9.));
  if (has(bits, ${MENDING}.)) c += vec3(.15, 1.2, .55) * (rim + .5 * smoothstep(.12, 0., abs(fract(vWorld.y * .7 - uTime * 1.2) - .5) - .02));
  if (has(bits, ${FROZEN}.)) { float g = dot(c, vec3(.3, .5, .2)); c = mix(vec3(g), vec3(.6, .5, 1.25), .45) * (g + .35) + vec3(.35, .25, .9) * rim * 1.6; }
  c = mix(c, vec3(2.6, 2.4, 2.1), vState.x * vState.x * .6);
  if (gone > 0.) {
    float way = vState.w;
    if (way == 2. || way == 3.) {
      float s = way == 2. ? hash(floor(vWorld.y * 20.) + seed) * .55 + hash3(floor(vWorld * 13.)) * .45 : hash3(floor(vBody * 16.) + seed), cut = gone * 1.35; if (s < cut) discard;
      c = mix(c, tone * 3.4, .25 + .75 * smoothstep(cut + .3, cut, s));
    }
    else if (way == 4.) c = mix(c, vec3(.14, .3, .035) * (.6 + dot(c, vec3(.5))), min(.85, gone * .9));
    else if (kind != ${LAMP}) c *= 1. - .45 * min(1., gone * 2.);
  }
  if (has(bits, ${UNSEEN}.)) { float s = hash2(floor(gl_FragCoord.xy) + floor(uTime * 24.)); if (s > .2 + rim * .75) discard; c = tone * (rim * 1.7 + .12) + uSkyColor * .15; }
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`

/** One round of motions of one kind of unit, as it lies in the texture. */
interface Tape { model: Model; base: number; top: number; clips: Partial<Record<ClipName, readonly [row: number, frames: number, loop: boolean]>>; lods: { mesh: Mesh; a: Float32Array; b: Float32Array; c: Float32Array; many: number }[]; way: number; tall: number }

const half = new Float32Array(1), bitsOf = new Uint32Array(half.buffer)
function toHalf(v: number) {
  half[0] = v; const b = bitsOf[0], sign = b >>> 16 & 0x8000, e = (b >>> 23 & 255) - 112, m = b >>> 13 & 1023
  return e <= 0 ? sign : e >= 31 ? sign | 0x7bff : sign | e << 10 | m
}
export class Troops {
  private readonly tapes: (Tape | undefined)[] = []
  private moves!: Float32Array
  private readonly material: ShaderMaterial; private readonly farMaterial: ShaderMaterial; readonly depth: ShaderMaterial | null
  readonly meshes: Mesh[] = []
  // ---- what the picture remembers about everybody
  private readonly gen = new Int32Array(CAPACITY).fill(-1); private readonly yaw = new Float32Array(CAPACITY); private readonly look = new Float32Array(CAPACITY); private readonly pitch = new Float32Array(CAPACITY)
  private readonly phase = new Float32Array(CAPACITY); private readonly clip = new Uint8Array(CAPACITY); private readonly since = new Float32Array(CAPACITY); private readonly before = new Float32Array(CAPACITY); private readonly over = new Float32Array(CAPACITY)
  private readonly root = new Float32Array(CAPACITY * 4); private readonly deadAt = new Float32Array(CAPACITY); private readonly bow = new Float32Array(CAPACITY * 2)
  /** Rows, weights and turns of the last frame: what `spot` needs to find a point of somebody's body again. */
  private readonly now = new Float32Array(CAPACITY * 12)
  seen = 0
  /** From far away people are drawn a little larger than life. */
  grow = 1
  constructor(private readonly scene: Scene, light: Light, private readonly battle: Battle, types: readonly number[], shadows: boolean) {
    const tapes = types.map(type => ({ type, model: MODELS[UNITS[type].id] })).filter(entry => entry.model)
    // Shelves, as many motions side by side as fit.
    let x = 0, y = 0, tall = 0
    const placed = tapes.map(({ type, model }) => {
      const { rig } = model, frames = Object.values(rig.clips).reduce((sum, clip) => sum + clip.frames + (clip.loop ? 1 : 1), 0)
      if ((x + rig.bones) * 2 > WIDE) { x = 0; y += tall; tall = 0 }
      const at = { type, model, x, y }; x += rig.bones; tall = Math.max(tall, frames); return at
    }), rows = Math.max(1, y + tall)
    const moves = this.moves = new Float32Array(WIDE * rows * 4)
    this.material = light.material(scene, 'troops', VERTEX, FRAGMENT, { attributes: ['normal', 'color', 'meta', 'extra', 'trait'], uniforms: ['uMovesSize', 'uFar'], samplers: ['uMoves'] })
    this.farMaterial = light.material(scene, 'troops far', VERTEX, FRAGMENT, { attributes: ['normal', 'color', 'meta', 'extra', 'trait'], uniforms: ['uMovesSize', 'uFar'], samplers: ['uMoves'] })
    this.depth = shadows ? light.material(scene, 'troops shade', DEPTH, DEPTH_FRAGMENT, { attributes: ['normal', 'color', 'meta', 'extra', 'trait'], uniforms: ['uMovesSize'], samplers: ['uMoves'], lit: false }) : null
    for (const { type, model, x: base, y: top } of placed) this.tapes[type] = this.record(type, model, base, top, moves)
    const data = new Uint16Array(moves.length); for (let k = 0; k < moves.length; k++) data[k] = toHalf(moves[k])
    const texture = new RawTexture(data, WIDE, rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT)
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    for (const material of [this.material, this.farMaterial, this.depth]) material?.setTexture('uMoves', texture).setVector2('uMovesSize', new Vector2(WIDE, rows))
    this.material.setFloat('uFar', 0); this.farMaterial.setFloat('uFar', 1)
  }
  private record(type: number, model: Model, base: number, top: number, moves: Float32Array): Tape {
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
        }
      }
    }
    const rest = rig.clips.idle!.at(0), engine = this.scene.getEngine(), room = UNITS[type].giant ? 24 : UNITS[type].mass > 4 ? 160 : 620
    const lods = ([0, 1, 2] as const).map(far => {
      const f = new Forge(far); model.build(f); const { position, normal, color, meta, index } = f.finish((bone, px, py, pz) => rest.spot(bone, [px, py, pz])), mesh = new Mesh(UNITS[type].id + ' ' + far, this.scene)
      for (let k = 0; k < meta.length; k += 4) { if (rig.upper >> meta[k] & 1) meta[k + 1] += 16; meta[k] += base }
      mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3))
      mesh.setVerticesBuffer(new VertexBuffer(engine, normal, 'normal', { updatable: false, stride: 4, size: 4, type: VertexBuffer.BYTE, normalized: true, useBytes: true }))
      mesh.setVerticesBuffer(new VertexBuffer(engine, color, 'color', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: true, useBytes: true }))
      mesh.setVerticesBuffer(new VertexBuffer(engine, meta, 'meta', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: false, useBytes: true }))
      mesh.setIndices(index, position.length / 3)
      mesh.material = far > 1 ? this.farMaterial : this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
      const many = far ? room * 2 : room, a = new Float32Array(many * 16), b = new Float32Array(many * 4), c = new Float32Array(many * 4)
      lasting(mesh, () => ({ matrix: a, extra: b, trait: c })); mesh.thinInstanceCount = 0; mesh.setEnabled(false)
      this.meshes.push(mesh)
      return { mesh, a, b, c, many: 0 }
    })
    const { rig: { size, middle } } = model
    return { model, base, top, clips, lods, way: LEAVING[model.leaving], tall: Math.max(HEIGHT[type], middle * size * 1.3) }
  }
  modelOf(type: number) { return this.tapes[type]?.model }

  /** Decides for everybody what he is doing right now, and hands it to the graphics card. `share` is how far we are between the last step and the next one. */
  draw(view: Matrix, eye: { x: number; y: number; z: number }, share: number, dt: number, detail: number) {
    const { battle: { crowd, time: at }, tapes } = this, t = at - (1 - share) / 30, m = view.m, spent = this.now
    for (const tape of tapes) if (tape) for (const lod of tape.lods) lod.many = 0
    this.seen = 0
    for (let i = 0; i < crowd.top; i++) {
      const life = crowd.alive[i]
      if (!life) { this.gen[i] = -1; continue }
      const type = crowd.type[i], tape = tapes[type]
      if (!tape) continue
      const { rig } = tape.model, act = crowd.act[i], air = IS_AIR[type] === 1
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * share, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * share, z = crowd.pz[i] + (crowd.z[i] - crowd.pz[i]) * share
      const vx = (crowd.x[i] - crowd.px[i]) * 30, vy = (crowd.y[i] - crowd.py[i]) * 30, speed = hyp(vx, vy), fresh = this.gen[i] !== crowd.gen[i]
      if (fresh) { this.gen[i] = crowd.gen[i]; this.yaw[i] = crowd.heading[i]; this.look[i] = crowd.face[i]; this.pitch[i] = 0; this.phase[i] = (i * .618) % 1; this.clip[i] = 0; this.since[i] = -9; this.over[i] = 0; this.deadAt[i] = life === FALLEN ? t - 3 : 0; this.bow[i * 2] = this.bow[i * 2 + 1] = 0; this.root[i * 4 + 3] = 0 }
      if (life === FALLEN && !this.deadAt[i]) this.deadAt[i] = t
      if (life === LIVING) this.deadAt[i] = 0
      // ---- which way legs and shoulders point
      const fighting = crowd.swing[i] > 0 || t - crowd.firedAt[i] < .6 || crowd.aiming[i] > 0, wheeled = UNITS[type].frame === 'roller' || UNITS[type].frame === 'crawler'
      const turnTo = (list: Float32Array, to: number, rate: number) => { let d = to - list[i]; d -= Math.round(d / 6.28319) * 6.28319; list[i] += d * Math.min(1, dt * rate) }
      const goal = wheeled && fighting && speed < 1.2 ? crowd.face[i] : crowd.heading[i]
      if (life === LIVING) { turnTo(this.yaw, goal, UNITS[type].mass > 6 ? 7 : 13); turnTo(this.look, crowd.face[i], 15) }
      let yaw = this.yaw[i], twist = this.look[i] - yaw, back = 1
      twist -= Math.round(twist / 6.28319) * 6.28319
      const reach = UNITS[type].frame === 'tank' ? 3.2 : wheeled ? .75 : 1.25
      // Who fires backwards while he retreats walks backwards.
      if (Math.abs(twist) > 1.85 && reach < 3 && !wheeled) { yaw += Math.PI; twist -= Math.sign(twist) * Math.PI; back = -1 }
      twist = Math.max(-reach, Math.min(reach, twist))
      // ---- what the legs are doing
      const { clips } = tape
      let name: ClipName = 'idle', when = this.phase[i], still = false
      if (life === FALLEN) { name = act === FLY || act === PLUNGE ? 'air' : 'lie' }
      else if (act === FLY || act === HELD || act === PLUNGE) name = 'air'
      else if (act === DOWN) name = 'lie'
      else if (act === RISE) { name = 'rise'; when = Math.min(1, (t - crowd.actAt[i]) / Math.max(.1, crowd.actFor[i])) }
      else if (act === LEAP) { name = 'leap'; when = Math.min(1, (t - crowd.actAt[i]) / Math.max(.1, crowd.actFor[i])) }
      else if (act === STUN) name = 'stun'
      else if (crowd.dug[i] > .5 && clips.brace) name = 'brace'
      else if (crowd.guardMax[i] > 0 && fighting && speed < .5 && clips.brace) name = 'brace'
      else if (act === RUSH) name = clips.rush ? 'rush' : 'walk'
      else if (speed > .35 && !air) name = 'walk'
      if (crowd.frozen[i] > t) still = true
      if (!still) {
        if (name === 'walk' || name === 'rush') this.phase[i] += back * speed * dt / rig.stride
        else if (name !== 'rise' && name !== 'leap') this.phase[i] += dt * (name === 'air' ? air ? 1.4 : 1.25 : name === 'stun' ? .8 : air ? .95 : .42)
        this.phase[i] -= Math.floor(this.phase[i])
      }
      if (name !== 'rise' && name !== 'leap') when = this.phase[i]
      const own = clips[name] ?? clips.idle!, code = NAMES.indexOf(name) + 1, row = own[0] + (own[1] < 2 ? 0 : (own[2] ? when : Math.min(1, when)) * own[1])
      if (this.clip[i] !== code) { this.before[i] = this.clip[i] ? spent[i * 12] : row; this.since[i] = t; this.clip[i] = code }
      const fade = name === 'air' || act === DOWN ? .1 : name === 'leap' ? .06 : .17, mix = Math.max(0, 1 - (t - this.since[i]) / fade)
      // ---- what the arms are doing
      let c = 0, weight = 0
      const arm = ARMS[MAIN_ARM[type][battle_drill(this.battle, crowd.side[i], type)]], begun = crowd.swingAt[i], lands = crowd.strikeAt[i], melee = arm.kind === 'swing', kicks = (rig.clips.hit?.frames ?? 99) < 13
      if (life === LIVING && !still && act !== FLY && act !== DOWN && act !== HELD && act !== LEAP && act !== STUN && act !== RISE) {
        const cast = clips.cast, since = t - crowd.skillAt[i], hit = clips.hit2 && crowd.turn[i] & 1 ? clips.hit2 : clips.hit
        if (cast && crowd.skillAt[i] > 0 && since >= 0 && since < .62) { c = cast[0] + (STRIKE - .12 + since / .62 * (.67)) * cast[1]; weight = Math.min(1, (.62 - since) * 6) }
        else if (hit && !kicks && (crowd.swing[i] > 0 || t < lands + .42) && t >= begun && lands > 0) {
          const rest = Math.min(.55, Math.max(.24, arm.every * .4)), u = t < lands ? STRIKE * (t - begun) / Math.max(.05, lands - begun) : STRIKE + (1 - STRIKE) * (t - lands) / rest
          if (u < 1) { c = hit[0] + u * hit[1]; weight = Math.min(1, (1 - u) * 5) * Math.min(1, u * 12 + .2) }
        } else if (hit && kicks && t - crowd.firedAt[i] < .34 && t >= crowd.firedAt[i]) { c = hit[0] + (t - crowd.firedAt[i]) / .34 * hit[1]; weight = 1 }
        if (!weight && clips.aim && (fighting || crowd.foe[i] >= 0) && !melee) { c = clips.aim[0]; weight = 1 }
      }
      const had = this.over[i], wish = weight
      this.over[i] = wish > had ? Math.min(wish, had + dt * 12) : Math.max(wish, had - dt * 6)
      if (!c && this.over[i] > .01) c = spent[i * 12 + 4]
      weight = this.over[i]
      if (life === LIVING && fighting && !melee) { const far = hyp(crowd.aimX[i] - x, crowd.aimY[i] - y); this.pitch[i] += (Math.max(-.7, Math.min(.9, arm.kind === 'lob' ? rig.clips.brace ? 0 : .3 : Math.atan2(crowd.aimZ[i] - z - HEIGHT[type] * .7, Math.max(1, far)))) - this.pitch[i]) * Math.min(1, dt * 10) } else this.pitch[i] *= Math.max(0, 1 - dt * 5)
      // ---- how the whole body lies in space
      const cy = Math.cos(-yaw / 2), sy = Math.sin(-yaw / 2), size = rig.size * this.grow
      let qx = 0, qy = sy, qz = 0, qw = cy, up = z, px = x, py = y
      const lying = act === DOWN || life === FALLEN && act !== FLY && act !== PLUNGE, flying = act === FLY || act === HELD || act === PLUNGE
      if ((flying || lying || act === RISE) && !(air && act !== PLUNGE)) {
        let a: number, ax: number, az: number
        if (act === HELD) { a = Math.sin(t * 9 + i) * .35 + .5; ax = 0; az = 1 }
        else if (flying) { const s = hyp(crowd.kx[i] + vx, crowd.ky[i] + vy) || 1, dx = (crowd.kx[i] + vx) / s, dy = (crowd.ky[i] + vy) / s; ax = dy; az = -dx; a = crowd.whirl[i] * (t - crowd.actAt[i]) * 1.1 + .25; this.bow[i * 2] = ax; this.bow[i * 2 + 1] = az }
        else { ax = this.bow[i * 2]; az = this.bow[i * 2 + 1]; if (!ax && !az) { ax = Math.sin(i * 7.7); az = Math.cos(i * 7.7) } const over = rig.shell ? Math.PI * .92 : Math.PI * .47; a = act === RISE ? over * (1 - smooth(Math.min(1, when * 1.7))) : over }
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
        const lx = crowd.joltX[i] * shake + (air ? vx * .035 : 0), lz = crowd.joltY[i] * shake + (air ? vy * .035 : 0), l = hyp(lx, lz)
        if (l > .004) { const a = Math.min(.8, l), n = Math.sin(a / 2) / l, w = Math.cos(a / 2), tx = lz * n, tz = -lx * n; qx = tx * cy - tz * sy; qy = w * sy; qz = tz * cy + tx * sy; qw = w * cy }
      }
      this.root[i * 4] = qx; this.root[i * 4 + 1] = qy; this.root[i * 4 + 2] = qz; this.root[i * 4 + 3] = qw
      const k = i * 12; spent[k] = row; spent[k + 1] = this.before[i]; spent[k + 2] = mix; spent[k + 3] = type; spent[k + 4] = c; spent[k + 5] = weight; spent[k + 6] = twist; spent[k + 7] = this.pitch[i]; spent[k + 8] = px; spent[k + 9] = up; spent[k + 10] = py; spent[k + 11] = size
      if (act === DIG && t - crowd.actAt[i] > .25) continue
      // ---- whether anybody can see it, and from how close
      const tall = tape.tall, mx = x, my = z + tall * .5, mz = y, w = m[3] * mx + m[7] * my + m[11] * mz + m[15], room = (tall + 3) * 1.4
      if (w < -room) continue
      const cxp = m[0] * mx + m[4] * my + m[8] * mz + m[12], cyp = m[1] * mx + m[5] * my + m[9] * mz + m[13]
      if (Math.abs(cxp) > w + room || Math.abs(cyp) > w + room * 1.4) continue
      const dx = x - eye.x, dy = z - eye.y, dz = y - eye.z, far = Math.sqrt(dx * dx + dy * dy + dz * dz) / Math.max(1, tall * .62) / detail, lod = tape.lods[far < 17 ? 0 : far < 46 ? 1 : 2]
      if ((lod.many + 1) * 16 > lod.a.length) continue
      this.seen++
      const p = lod.many++ * 16, q = p / 4, { a, b, c: e } = lod, side = crowd.side[i], gone = life === FALLEN ? Math.max(.001, t - this.deadAt[i] - (tape.way === 1 || tape.way === 3 ? .12 : tape.way === 4 ? .3 : 1.1)) : 0
      a[p] = px; a[p + 1] = up; a[p + 2] = py; a[p + 3] = size; a[p + 4] = qx; a[p + 5] = qy; a[p + 6] = qz; a[p + 7] = qw; a[p + 8] = row; a[p + 9] = this.before[i]; a[p + 10] = mix; a[p + 11] = tape.base; a[p + 12] = c; a[p + 13] = weight; a[p + 14] = twist; a[p + 15] = this.pitch[i]
      const flash = Math.max(0, 1 - (t - crowd.hurtAt[i]) / .13), bits = life === LIVING ? (crowd.burnUntil[i] > t && !crowd.venom[i] ? BURNING : 0) | (crowd.venom[i] && crowd.slowUntil[i] > t ? POISONED : 0) | (still ? FROZEN : 0) | (crowd.cloak[i] && crowd.seenUntil[i] < t ? UNSEEN : 0) | (crowd.turnedUntil[i] > t ? TURNED : 0) | (crowd.marked[i] > t ? MARKED : 0) | (crowd.rank[i] > 2 ? GILDED : 0) : 0
      b[q] = life === LIVING && crowd.hurtAt[i] > 0 ? flash * .55 : 0; b[q + 1] = bits; b[q + 2] = gone > .001 ? gone : 0; b[q + 3] = side + crowd.rank[i] * 4 + battle_drill(this.battle, side, type) * 16 + tape.way * 64
      const [wx, wy, wz] = rig.waist; e[q] = wx; e[q + 1] = wy; e[q + 2] = wz; e[q + 3] = (i * .7548 + crowd.gen[i] * .57) % 1
    }
    for (const tape of tapes) if (tape) for (const { mesh, many } of tape.lods) {
      if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0)
      if (!many) continue
      mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0); mesh.thinInstancePartialBufferUpdate('extra', many, 0); mesh.thinInstancePartialBufferUpdate('trait', many, 0)
    }
  }

  // ---- finding a point of somebody's body again -----------------------------------------------------
  private read(column: number, row: number, q: number[], p: number[]) {
    const { moves } = this, r = Math.floor(row), f = row - r, a = (r * WIDE + column * 2) * 4, b = (Math.min(moves.length / WIDE / 4 - 1, r + 1) * WIDE + column * 2) * 4
    for (let k = 0; k < 4; k++) q[k] = moves[a + k] + (moves[b + k] - moves[a + k]) * f
    for (let k = 0; k < 3; k++) p[k] = moves[a + 4 + k] + (moves[b + 4 + k] - moves[a + 4 + k]) * f
  }
  private read2(column: number, k: number, q: number[], p: number[]) {
    const { now } = this; this.read(column, now[k], q, p)
    const mix = now[k + 2]
    if (mix > .001) { this.read(column, now[k + 1], Q2, P2); const s = q[0] * Q2[0] + q[1] * Q2[1] + q[2] * Q2[2] + q[3] * Q2[3] < 0 ? -1 : 1; for (let j = 0; j < 4; j++) q[j] += (Q2[j] * s - q[j]) * mix; for (let j = 0; j < 3; j++) p[j] += (P2[j] - p[j]) * mix }
  }
  /** Where in the world a point on a bone is at this moment. False if nobody of that kind is being drawn. */
  spot(i: number, bone: number, at: Vec, out: number[]): boolean {
    const { now } = this, k = i * 12, tape = this.tapes[now[k + 3]]
    if (!tape || !now[k + 11] || !this.battle.crowd.alive[i]) return false
    const { rig } = tape.model, size = now[k + 11]
    this.read2(tape.base + bone, k, Q, P)
    let v: number[]
    if (rig.upper >> bone & 1) {
      if (now[k + 5] > .001) { this.read(tape.base + bone, now[k + 4], Q2, P2); const w = now[k + 5], s = Q[0] * Q2[0] + Q[1] * Q2[1] + Q[2] * Q2[2] + Q[3] * Q2[3] < 0 ? -1 : 1; for (let j = 0; j < 4; j++) Q[j] += (Q2[j] * s - Q[j]) * w; for (let j = 0; j < 3; j++) P[j] += (P2[j] - P[j]) * w }
      level(Q); v = turned(Q, at[0], at[1], at[2]); v[0] += P[0] - rig.waist[0]; v[1] += P[1] - rig.waist[1]; v[2] += P[2] - rig.waist[2]
      const a = -now[k + 6] / 2, e = now[k + 7] / 2, sa = Math.sin(a), ca = Math.cos(a), se = Math.sin(e), ce = Math.cos(e)
      v = turned([sa * se, sa * ce, ca * se, ca * ce], v[0], v[1], v[2]); v[0] += rig.waist[0]; v[1] += rig.waist[1]; v[2] += rig.waist[2]
      this.read2(tape.base, k, Q, P); level(Q); v = turned(Q, v[0], v[1], v[2])
    } else { level(Q); v = turned(Q, at[0], at[1], at[2]) }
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
const NAMES: readonly ClipName[] = ['idle', 'walk', 'rush', 'brace', 'air', 'lie', 'rise', 'stun', 'leap'], Q = [0, 0, 0, 1], P = [0, 0, 0], Q2 = [0, 0, 0, 1], P2 = [0, 0, 0]
const smooth = (u: number) => u * u * (3 - 2 * u), battle_drill = (battle: Battle, side: number, type: number) => battle.drillOf(side, type)
const level = (q: number[]) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; for (let k = 0; k < 4; k++) q[k] /= l }
function turned([x, y, z, w]: readonly number[], a: number, b: number, c: number) { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx] }
