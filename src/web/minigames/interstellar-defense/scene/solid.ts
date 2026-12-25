// Everything that stands: buildings, places, rocks along the brink. One mesh for each model, drawn as often as it stands about.
// Buildings are put up floor by floor, blacken, lose their chunks one after the other, and at last fall to pieces for good.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Kit, Shape } from './kit'
import { buffers, lasting } from './layer'
import { COMMON, LIGHT, type Light } from './shade'
import { DEPTH_FRAGMENT } from './troops'

/** One of them: where it stands, how large it is and which way it looks; `aim` turns its gun, `kick` falls from 1 to 0 after a shot. */
export interface Stand {
  x: number; y: number; z: number; size: number; turn: number; side: number
  aim: number; kick: number
  /** How much of it stands already, in metres; 99 when it is finished. */
  rise: number
  /** From 0 untouched to 1 about to fall, a flash when it is hit, and the seconds since it fell. */
  wear: number; flash: number; gone: number
  seed: number
  /** How strongly its lamps burn. */
  power: number
}
export const stand = (part: Pick<Stand, 'x' | 'z'> & Partial<Stand>): Stand => ({ y: 0, size: 1, turn: 0, side: 2, aim: 0, kick: 0, rise: 99, wear: 0, flash: 0, gone: 0, seed: (part.x * 7.13 + part.z * 3.77) % 1, power: 1, ...part })

const BUILT = /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 skin; in vec3 pivot; in vec4 chunk; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3;
uniform mat4 viewProjection;
vec2 wheel(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
/** Where a corner is right now. Leaves in \`own\` where it is on the finished model. */
vec3 built(out vec3 n, out vec3 own) {
  vec3 p = position; n = normal.xyz; float kind = skin.z, time = uTime + world3.x * 40., seed = pivot.x * 1.7 + pivot.z * 2.3, kick = world1.z;
  vec3 d = p - pivot;
  if (kind > .5) {
    if (kind < 2.5) { if (kind > 1.5) d.x -= kick * .34; d.xz = wheel(d.xz, world1.y); n.xz = wheel(n.xz, world1.y); }
    else if (kind < 3.5) { d.xz = wheel(d.xz, time * 1.1); n.xz = wheel(n.xz, time * 1.1); }
    else if (kind < 4.5) { d.zy = wheel(d.zy, time * 1.6); n.zy = wheel(n.zy, time * 1.6); }
    else if (kind < 5.5) d.y += .13 * sin(time * 1.5 + seed);
    else if (kind < 6.5) { float k = sin(time * 2.1 + seed) + kick * 2.4; d *= vec3(1. + .035 * k, 1. - .03 * k, 1. + .035 * k); }
    else if (kind < 7.5) { float k = sin(time * .6 + seed), a = .75 * k * (1.5 - .5 * k * k); d.xz = wheel(d.xz, a); n.xz = wheel(n.xz, a); }
    else if (kind < 8.5) d.y -= .22 * (.5 - .5 * cos(time * 2.6 + seed * 3.)) + kick * .1;
    else if (kind < 9.5) { float high = max(0., d.y); d.xz += vec2(sin(time * 1.3 + seed), cos(time * 1.05 + seed * 1.6)) * .075 * high * high / (1. + high * .4); }
    else if (kind < 10.5) d.y += kick * .82;
    else if (kind > 11.5) { d.xz = wheel(d.xz, time * 14.); n.xz = wheel(n.xz, time * 14.); }
    p = pivot + d;
  }
  own = p;
  float s = skin.w * 1.7 + world3.x * 91., luck = hash(s), size = chunk.w * world0.w, wear = world2.x, gone = world2.z;
  // A chunk that comes off slides down to one side and stays lying there.
  float off = gone > 0. ? 0. : size < 2.6 && chunk.y > .5 ? smoothstep(.34 + luck * .6, .4 + luck * .6, wear) : 0.;
  if (off > 0. || gone > 0.) {
    vec2 out_ = normalize(chunk.xz + vec2(hash(s + 1.) - .5, hash(s + 2.) - .5) * 1.4 + .001); vec3 mid = chunk.xyz, q = p - mid; float fall, a;
    if (gone > 0.) {
      float begin = max(0., .75 - chunk.y * .12) * (.3 + luck * .7), t = max(0., gone - begin), light = clamp(2.4 / max(.4, size), .25, 1.6), up = (1.5 + hash(s + 3.) * 5.) * light, land_ = max(.06, min(size * .22, .5)) / world0.w, high = mid.y + up * t - 8.5 * t * t;
      a = min(t, 1.3) * (2. + hash(s + 4.) * 7.) * light; mid.xz += out_ * min(t, 1.15) * (1. + hash(s + 5.) * 5.5) * light; mid.y = max(land_, high); float big = smoothstep(.7, 1.3, size); q *= mix(max(0., 1. - smoothstep(2.6 + luck * 1.2, 4.4 + luck, gone)), 1., big) * mix(1., .72, smoothstep(0., 1., t)); mid.y -= smoothstep(11. + luck * 4., 17. + luck * 3., gone) * size * 1.3 / world0.w;
    } else { fall = off * off; a = off * (1. + luck * 2.); mid.xz += out_ * off * (.5 + hash(s + 6.) * 1.5); mid.y = mix(mid.y, max(.05, size * .2 / world0.w), fall); }
    vec3 axis = normalize(vec3(out_.y, .25 * (luck - .5), -out_.x)); vec4 r = vec4(axis * sin(a * .5), cos(a * .5)); p = mid + spin(r, q); n = spin(r, n);
  }
  float c = cos(world1.x), e = sin(world1.x); p *= world0.w;
  n.xz = vec2(c * n.x - e * n.z, e * n.x + c * n.z);
  return world0.xyz + vec3(c * p.x - e * p.z, p.y, e * p.x + c * p.z);
}
`
const VERTEX = COMMON + BUILT + /* glsl */`
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vOwn; flat out vec4 vSkin; flat out vec4 vState; flat out vec4 vMore;
void main() { vWorld = built(vNormal, vOwn); gl_Position = viewProjection * vec4(vWorld, 1.); vColor = color; vSkin = skin; vState = world2; vMore = vec4(world1.w, world3.xy, world0.w); }`
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vOwn; flat in vec4 vSkin; flat in vec4 vState; flat in vec4 vMore;
void main() {
  int side = int(vState.w + .5); float high = vOwn.y * vMore.w, rise = vMore.x, seed = vMore.y, share = vSkin.x / 255., glow = vColor.a, metal = vSkin.y / 255.; vec3 tone = uTones[side], v = normalize(uEye - vWorld), n = normalize(vNormal);
  if (high > rise) {
    // Drawn in light first, built later.
    float far = high - rise; if (far > 3.4) discard;
    float grid = max(smoothstep(.9, 1., fract(vOwn.y * 4.)), smoothstep(.93, 1., fract((vOwn.x + vOwn.z) * 2.2))), rim = pow(1. - abs(dot(n, v)), 2.); if (grid + rim * .6 < .28 + far * .2) discard;
    outColor = vec4(finished(tone * (1.6 + rim) * (1. - far / 3.4)), 1.); return;
  }
  vec3 base = real(vColor.rgb);
  if (share > .01) base = (glow > .05 ? tone : uTeams[side]) * share;
  base *= .72 + .28 * smoothstep(0., 1.1, high);
  if (vSkin.z > 10.5 && vSkin.z < 11.5) glow *= .25 + .75 * step(.5, fract(uTime * .8 + vOwn.x * .37 + seed));
  glow *= vMore.z;
  float wear = vState.x, gone = vState.z, soot = 0., crack = 0.;
  if (wear > .02 || gone > 0.) {
    float w = gone > 0. ? 1. : wear, fine = noise(vOwn * 5.2), wide = noise(vOwn * 1.7 + seed * 9.);
    soot = w * smoothstep(.2, .8, wide * .75 + fine * .3 + w * .55 - .12 - high * .04); base *= 1. - soot * .8; glow *= 1. - w * .6;
    float vein = abs(noise(vOwn * 2.3 + 7.) + fine * .16 - .58); crack = smoothstep(.5, 1., w) * (smoothstep(.05, .012, vein) + smoothstep(.2, .02, vein) * .16) * smoothstep(.38, .7, wide);
  }
  vec3 c = lit(base, n, v, vWorld, .55 + .45 * smoothstep(-.1, 1.6, high), .3 + metal * .45, metal * (1. - soot) * .8, shaded(vWorld, n));
  c = mix(c, base * (2.3 + .35 * sin(uTime * 2.4 + seed * 6.)), glow);
  c += vec3(1., .3, .05) * crack * (2.4 + .8 * sin(uTime * 5. + vOwn.x * 3. + vOwn.z * 2.)) * max(0., 1. - gone * .35);
  c += tone * 3. * smoothstep(.34, 0., rise - high) + vec3(1., .85, .7) * vState.y * .55;
  outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`
const DEPTH = COMMON + BUILT + 'void main() { vec3 n, own; vec3 at = built(n, own); gl_Position = own.y * world0.w > world1.w ? vec4(0, 0, -2, 1) : viewProjection * vec4(at, 1.); }'
const NAMES = { attributes: ['normal', 'color', 'skin', 'pivot', 'chunk'] }

interface Batch { mesh: Mesh; shape: Shape; data: Float32Array; many: number; room: number }
/** Draws lots of stands. Whoever wants to be seen has to be put down anew in every frame, or once in a set that never changes. */
export class Solids {
  private readonly batches = new Map<string, Batch>()
  private readonly material: ShaderMaterial; private readonly depth: ShaderMaterial | null
  readonly meshes: Mesh[] = []
  constructor(private readonly scene: Scene, light: Light, private readonly kit: Kit, private readonly cast: (meshes: readonly Mesh[], depth: ShaderMaterial | null) => void) {
    this.material = light.material(scene, 'solids', VERTEX, FRAGMENT, NAMES)
    this.depth = light.quality > 0 ? light.material(scene, 'solids shade', DEPTH, DEPTH_FRAGMENT, { ...NAMES, lit: false }) : null
  }
  private batch(model: string, level: number): Batch {
    const key = model + '@' + level, known = this.batches.get(key)
    if (known) return known
    const shape = this.kit.shape(model, level), engine = this.scene.getEngine(), mesh = new Mesh(key, this.scene), bytes = (data: Uint8Array | Int8Array, kind: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, kind, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, shape.position, 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, shape.pivot, 'pivot', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, shape.chunk, 'chunk', false, undefined, 4))
    bytes(shape.normal, 'normal', VertexBuffer.BYTE, true); bytes(shape.color, 'color', VertexBuffer.UNSIGNED_BYTE, true); bytes(shape.skin, 'skin', VertexBuffer.UNSIGNED_BYTE, false)
    mesh.setIndices(shape.index, shape.position.length / 3)
    mesh.material = this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
    const batch: Batch = { mesh, shape, data: new Float32Array(0), many: 0, room: 0 }
    this.batches.set(key, batch); this.meshes.push(mesh); this.cast([mesh], this.depth); this.grow(batch, 8); lasting(mesh, () => ({ matrix: batch.data }))
    return batch
  }
  private grow(batch: Batch, room: number) {
    const data = new Float32Array(room * 16); data.set(batch.data); batch.data = data; batch.room = room
    buffers(batch.mesh, () => ({ matrix: data })); batch.mesh.thinInstanceCount = batch.many
  }
  shape(model: string, level: number) { return this.kit.shape(model, level) }
  begin() { for (const batch of this.batches.values()) batch.many = 0 }
  put(model: string, level: number, s: Stand) {
    const batch = this.batch(model, level)
    if (batch.many >= batch.room) this.grow(batch, batch.room * 2)
    batch.data.set([s.x, s.y, s.z, s.size, s.turn, s.aim, s.kick, s.rise, s.wear, s.flash, s.gone, s.side, s.seed, s.power, 0, 0], batch.many++ * 16)
  }
  end() {
    for (const { mesh, many } of this.batches.values()) { if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0); if (many) { mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0) } }
  }
}
