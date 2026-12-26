// Shots one can see: shells, missiles, thorns, rocks, feathers. Whatever is only light lives in `traces.ts`.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { EMBER, Forge, GEM, LAMP, METAL, paint, ROCK, TEAM, TONE } from '../art/forge'
import { lasting } from './layer'
import { COMMON, LIGHT, type Light } from './shade'

const steel = paint(0x9aa4b2, METAL, .7), dark = paint(0x2b313c, METAL, .5), white = paint(0xe6e9ee), side = paint(0xffffff, TEAM, .5), lamp = paint(0xffffff, TONE), night = paint(0x15121b, METAL, .75)
const SHAPES = {
  shell: f => { f.pipe(dark, [-.5, 0, 0], .34, .36, .62, 10); f.pipe(steel, [.12, 0, 0], .36, .05, .55, 10); f.pipe(paint(0xffa040, LAMP), [-.56, 0, 0], .2, .3, .08, 8) },
  missile: f => { f.pipe(white, [-.7, 0, 0], .17, .19, 1.05, 10); f.pipe(side, [.35, 0, 0], .19, .02, .42, 10); f.pipe(dark, [-.82, 0, 0], .2, .15, .14, 10); for (const a of [0, 1.571, 3.1416, 4.712]) f.at([-.6, 0, 0], [0, 0, a], () => { f.block(side, [0, .3, 0], [.34, .3, .04], { lean: [-.3, 0], edge: 0 }) }) },
  grenade: f => { f.ball(dark, [0, 0, 0], [.34, .34, .34], { round: 10 }); f.hoop(paint(0xffc24a, LAMP), [0, 0, 0], .34, .05, { round: 12 }) },
  thorn: f => { f.pipe(paint(0x7a4f9e, 0, .6, 0x3c1f58), [-.7, 0, 0], .13, .15, .4, 7); f.pipe(paint(0xc8b6e8, 0, .7), [-.3, 0, 0], .15, .005, 1.05, 7) },
  sting: f => { f.pipe(paint(0x4d2f1a, 0, .7), [-.6, 0, 0], .06, .16, .4, 7); f.pipe(paint(0x9bd238, LAMP), [-.2, 0, 0], .16, .005, .85, 7) },
  // Round ones: the shader beats them into rocks, so that no two look alike and none shows a flat facet.
  stone: f => { f.ball(paint(0x8d8177, ROCK, .2), [0, 0, 0], [.52, .46, .48], { round: 14 }) },
  boulder: f => { f.ball(paint(0x6f655c, EMBER, .25), [0, 0, 0], [.56, .5, .52], { round: 24 }) },
  magma: f => { f.ball(paint(0x54433a, EMBER, .7), [0, 0, 0], [.5, .47, .48], { round: 18 }) },
  nail: f => { f.pipe(steel, [-.62, 0, 0], .07, .07, 1.05, 6); f.pipe(steel, [.43, 0, 0], .07, .004, .3, 6); f.pipe(dark, [-.68, 0, 0], .16, .16, .07, 7) },
  dart: f => { f.pipe(dark, [-.5, 0, 0], .1, .12, .8, 7); f.pipe(lamp, [.3, 0, 0], .1, .004, .34, 7); for (const a of [.785, 2.356, 3.927, 5.498]) f.at([-.42, 0, 0], [0, 0, a], () => { f.block(steel, [0, .2, 0], [.26, .22, .03], { lean: [-.4, 0], edge: 0 }) }) },
  feather: f => { f.plate(paint(0xffe9a8, LAMP), [0, 0, 0], [[.75, 0], [.2, .16], [-.55, .13], [-.75, 0], [-.55, -.13], [.2, -.16]], .03, { edge: 0 }) },
  disc: f => { f.hoop(paint(0xe9c25a, METAL, .85), [0, 0, 0], .62, .09, { round: 22, tall: .7 }); f.hoop(paint(0xffffff, TONE), [0, 0, 0], .74, .04, { round: 22, tall: .5 }); for (let k = 0; k < 3; k++) f.at([0, 0, 0], [k * 2.0944, 0, 0], () => { f.block(paint(0xe9c25a, METAL, .85), [.3, 0, 0], [.6, .05, .1], { edge: 0 }) }) },
  crystal: f => { f.gem(paint(0x7de8ff, GEM, .9), [0, -.5, 0], .3, 1, { sides: 6 }) },
  void: f => { f.ball(paint(0x060409, 0, .95), [0, 0, 0], [.44, .44, .44], { round: 16 }); f.hoop(paint(0xcdb4e6, LAMP), [0, 0, 0], .56, .022, { round: 26, turn: [0, 0, .5] }) },
  arrow: f => { f.pipe(paint(0xfff1c4, LAMP), [-1.1, 0, 0], .012, .035, 1.7, 5); f.pipe(paint(0xfff6dc, LAMP), [.6, 0, 0], .1, .004, .42, 5) },
  /** A bar of black iron with fins, a slug that stays in the ground, a capsule with soldiers in it and a block that falls without a sound. */
  ingot: f => { f.block(night, [0, 0, 0], [1.1, .3, .3], { edge: .3 }); f.pipe(steel, [.5, 0, 0], .17, .02, .42, 4); f.block(lamp, [-.2, 0, 0], [.12, .34, .34], { edge: 0 }); for (const a of [.785, 2.356, 3.927, 5.498]) f.at([-.5, 0, 0], [0, 0, a], () => { f.block(dark, [0, .24, 0], [.34, .26, .04], { lean: [-.3, 0], edge: 0 }) }) },
  spike: f => { f.pipe(steel, [-1.6, 0, 0], .1, .13, 2.2, 8); f.pipe(steel, [.6, 0, 0], .13, .008, 1, 8); f.hoop(lamp, [-1.1, 0, 0], .13, .03, { round: 10, turn: [0, 0, 1.571] }); f.pipe(dark, [-1.75, 0, 0], .17, .17, .2, 8) },
  pod: f => { f.pipe(dark, [.5, 0, 0], .62, .4, .5, 14); f.pipe(white, [-.7, 0, 0], .46, .62, 1.2, 14); f.pipe(side, [-.34, 0, 0], .585, .625, .3, 14); f.pipe(dark, [-1, 0, 0], .26, .46, .3, 12); f.pipe(lamp, [-.02, 0, 0], .626, .632, .06, 14); for (const a of [0, 2.094, 4.189]) f.at([-.75, 0, 0], [0, 0, a], () => { f.block(steel, [-.1, .62, 0], [.7, .3, .07], { lean: [-.3, 0], edge: 0 }) }) },
  slab: f => { f.block(night, [0, 0, 0], [2.4, 1.1, .8], { edge: .2, taper: [.8, .8] }); f.block(lamp, [.2, 0, .41], [1.3, .05, .02], { edge: 0 }); f.block(lamp, [.2, 0, -.41], [1.3, .05, .02], { edge: 0 }) },
  dawn: f => { f.ball(paint(0xfff0b0, LAMP), [0, 0, 0], [.34, .34, .34], { round: 12 }); for (let k = 0; k < 2; k++) f.hoop(paint(0xe9c25a, METAL, .85), [0, 0, 0], .52, .04, { round: 20, turn: [k * 1.571, 1.2, .4] }) },
} satisfies Record<string, (f: Forge) => void>
export type Body = keyof typeof SHAPES

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 normal; in vec4 color; in vec4 meta; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec3 vWorld; out vec3 vNormal; out vec4 vColor; out vec3 vBody; flat out vec4 vLook; flat out float vSide;
vec3 beaten(vec3 p, vec3 o) { vec3 q = p * 2.5 + o; return p * (1. + (noise(q) - .5) * .95 + (noise(q * 2.4) - .5) * .34); }
void main() {
  vec3 f = world1.xyz, s = cross(f, vec3(0, 1, 0)); float l = length(s); s = l > .02 ? s / l : vec3(0, 0, 1); vec3 u = cross(s, f); float a = world1.w, seed = world2.z; vec3 p = position, n = normal.xyz; int kind = int(meta.y + .5); vec3 own = vec3(hash(seed + .3), hash(seed + 1.7), hash(seed + 2.9)) * 19.; vBody = position * 1. + own;
  if (kind == ${ROCK} || kind == ${EMBER}) { vec3 t = normalize(cross(n, abs(n.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), b = cross(n, t), o = beaten(p, own), k = cross(beaten(p + t * .05, own) - o, beaten(p + b * .05, own) - o); n = normalize(dot(k, n) < 0. ? -k : k); p = o; }
  if (world2.y > .5) { vec3 axis = normalize(vec3(hash(seed) - .5, hash(seed + 3.) - .5, hash(seed + 5.) - .5) + .01); vec4 q = vec4(axis * sin(a * .5), cos(a * .5)); p = spin(q, p); n = spin(q, n); }
  else if (world2.y < -.5) { float c = cos(a), e = sin(a); p.xz = vec2(c * p.x - e * p.z, e * p.x + c * p.z); n.xz = vec2(c * n.x - e * n.z, e * n.x + c * n.z); }
  else { float c = cos(a), e = sin(a); p.yz = vec2(c * p.y - e * p.z, e * p.y + c * p.z); n.yz = vec2(c * n.y - e * n.z, e * n.y + c * n.z); }
  p *= world0.w; vWorld = world0.xyz + f * p.x + u * p.y + s * p.z; vNormal = f * n.x + u * n.y + s * n.z; vColor = color; vLook = vec4(meta.y, meta.z / 255., seed, 0.); vSide = world2.x; gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec3 vNormal; in vec4 vColor; in vec3 vBody; flat in vec4 vLook; flat in float vSide;
void main() {
  int kind = int(vLook.x + .5), side = int(vSide + .5); vec3 base = real(vColor.rgb), n = normalize(vNormal), v = normalize(uEye - vWorld), glow = vec3(0); float metal = 0.;
  if (kind == ${TEAM}) base *= uTeams[side]; else if (kind == ${METAL}) metal = .85; else if (kind == ${LAMP}) glow = base * 2.; else if (kind == ${TONE}) glow = base * uTones[side] * 2.2;
  else if (kind == ${GEM}) glow = base * (.6 + pow(1. - max(0., dot(n, v)), 2.));
  else if (kind == ${ROCK} || kind == ${EMBER}) {
    // A rough skin, and in hot ones cracks through which one sees the fire.
    vec3 q = vBody * 9.; float g = noise(q); n = normalize(n + (vec3(noise(q * 1.7 + 3.), noise(q * 1.7 + 11.), noise(q * 1.7 + 23.)) - .5) * .9); base *= .5 + .9 * g;
    if (kind == ${EMBER}) { float vein = 1. - abs(noise(vBody * 4.2 + vec3(0, uTime * .25, 0)) * 2. - 1.), hot = smoothstep(.72 - vLook.y * .22, .98, vein + (g - .5) * .2); glow = mix(vec3(.9, .13, .02), vec3(2.6, 1.15, .28), hot) * hot; base *= 1. - hot * .8; }
  }
  outColor = vec4(finished(hazy(lit(base, n, v, vWorld, 1., vLook.y, metal, 1.) + glow, vWorld)), 1.);
}`

interface Pile { mesh: Mesh; data: Float32Array; many: number }
export class Bodies {
  private readonly piles = new Map<Body, Pile>(); private readonly material: ShaderMaterial
  constructor(private readonly scene: Scene, light: Light, private readonly room = 420) { this.material = light.material(scene, 'flying things', VERTEX, FRAGMENT, { attributes: ['normal', 'color', 'meta'] }) }
  private pile(body: Body) {
    let pile = this.piles.get(body)
    if (pile) return pile
    const f = new Forge(0); f.on(0); SHAPES[body](f)
    const made = f.finish((_, x, y, z) => [x, y, z]), engine = this.scene.getEngine(), mesh = new Mesh('body ' + body, this.scene), bytes = (data: Uint8Array | Int8Array, kind: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, kind, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, made.position, 'position', false, undefined, 3)); bytes(made.normal, 'normal', VertexBuffer.BYTE, true); bytes(made.color, 'color', VertexBuffer.UNSIGNED_BYTE, true); bytes(made.meta, 'meta', VertexBuffer.UNSIGNED_BYTE, false); mesh.setIndices(made.index, made.position.length / 3)
    mesh.material = this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
    const matrix = new Float32Array(this.room * 16); pile = { mesh, data: matrix, many: 0 }; lasting(mesh, () => ({ matrix })); mesh.thinInstanceCount = 0; this.piles.set(body, pile)
    return pile
  }
  begin() { for (const pile of this.piles.values()) pile.many = 0 }
  /** `way` is where its front points. `mode` 0 rolls about that line, 1 tumbles, -1 lies flat and spins. */
  put(body: Body, x: number, y: number, z: number, size: number, wx: number, wy: number, wz: number, angle: number, side: number, mode: number, seed: number) {
    const pile = this.pile(body); if (pile.many >= this.room) return
    const { data } = pile, q = pile.many++ * 16
    data[q] = x; data[q + 1] = y; data[q + 2] = z; data[q + 3] = size; data[q + 4] = wx; data[q + 5] = wy; data[q + 6] = wz; data[q + 7] = angle; data[q + 8] = side; data[q + 9] = mode; data[q + 10] = seed
  }
  /** They all share one shader. It is asked for before the first of them flies. */
  private early = 40
  end() {
    if (this.early-- > 0 && ![...this.piles.values()].some(pile => pile.many)) this.put('stone', 0, -9, 0, 0, 1, 0, 0, 0, 2, 0, 0)
    for (const { mesh, many } of this.piles.values()) { if (mesh.isEnabled(false) !== many > 0) mesh.setEnabled(many > 0); if (many) { mesh.thinInstanceCount = many; mesh.thinInstancePartialBufferUpdate('matrix', many, 0) } }
  }
}
