// Everything people have built: houses and workshops, the site of the day, yards, lamps, fields, the great tree and the
// halls below. It follows the simulation and changes only what has changed there.
import * as THREE from 'three'
import { hourOf, isBuilt, seasonOf, type Folk, type Glen } from '../glen'
import type { StoryId } from '../tales'
import { TABLES } from '../places'
import { BOARD, BOX, BRIDGES, dice, doorOf, ease, FIELDS, LANDMARKS, mix, plotById, ROOMS, ROOT_GATE, SHAFT, SQUARE, TREE, WELL, type Plot, type RoomId, type XZ } from '../world'
import type { SeasonLook } from './daylight'
import { crownGeometry, leafDepth, leafMaterial, trunkGeometry } from './flora'
import type { HallLights } from './ground'
import { modelOf } from './folk'
import type { Kit, Paint } from './kit'
import { solidMaterial, type Look } from './look'
import type { Lamp, LampMap, Relief, RoadMap, Shade, ShelterMap } from './maps'

const D = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0)
/** Colours of roofs and woodwork, so that no two neighbours look the same but the town still belongs together. */
const PAINTS: Readonly<Record<string, Paint>> = {
  h1: { trim: [.31, .52, .53] }, h2: { roof: [.36, .5, .58], trim: [.82, .5, .32] }, h3: { roof: [.76, .4, .3], trim: [.36, .5, .38] }, h4: { trim: [.78, .4, .34] }, h5: { roof: [.52, .4, .56], trim: [.84, .68, .36] },
  h6: { roof: [.34, .55, .5], trim: [.86, .56, .4] }, h7: { trim: [.44, .44, .62] }, h8: { roof: [.74, .44, .28], trim: [.34, .5, .56] }, h9: { roof: [.44, .54, .34], trim: [.74, .36, .32] }, h10: { trim: [.84, .66, .34] },
  bakery: { roof: [.8, .47, .27], trim: [.36, .5, .44] }, teahouse: { roof: [.3, .47, .5], trim: [.74, .32, .27] }, school: { roof: [.76, .34, .27], trim: [.32, .5, .6] }, mill: { roof: [.44, .4, .52], trim: [.76, .36, .3] }, smithy: { roof: [.36, .38, .46], trim: [.76, .44, .26] },
  kiln: { roof: [.62, .36, .26], trim: [.34, .52, .5] }, library: { roof: [.28, .4, .58], trim: [.78, .6, .3] }, sawmill: { roof: [.52, .56, .38] }, bath: { roof: [.34, .52, .54] }, stage: { roof: [.66, .32, .4] }, dock: { roof: [.74, .42, .32], trim: [.3, .5, .6] }, apiary: { roof: [.82, .62, .28] }, greenhouse: { trim: [.86, .88, .82] },
}
/** Turning parts: which joint, the point it turns about, and around what. */
const TURNS: Readonly<Record<string, { j: string; at: readonly [number, number, number]; axis: 'x' | 'y' | 'z' }>> = { mill: { j: 'sails', at: [0, 4.75, 1.72], axis: 'z' }, sawmill: { j: 'wheel', at: [2.72, .75, -.3], axis: 'x' }, school: { j: 'bell', at: [0, 5.1, .9], axis: 'z' }, library: { j: 'scope', at: [0, 0, 0], axis: 'y' } }
/** Chimney tops, in metres of the model. */
const CHIMNEYS: Readonly<Record<string, readonly [number, number, number]>> = { 'cottage-a': [1.26, 4.75, -.55], 'cottage-b': [1.4, 6.3, -.7], 'cottage-c': [-1.05, 4.75, -.7], bakery: [2.18, 4.5, -.72], smithy: [.9, 5.15, -1.1], kiln: [1.35, 3.6, -.3] }
/** Lamps along the roads; the last ones come with the lamplighters. */
const POSTS: readonly (readonly [number, number, number])[] = [
  [10.2, 2.4, 180], [1, 3.8, -69], [-5.9, 1, 8], [-13.9, 1.4, 13], [7.1, -4.9, -145], [1, -8.2, 170], [21, .8, 6], [4.9, 11.9, 11],
  [26.2, 1.4, -59], [12.1, 3.8, -57], [-2.4, 12.1, 47], [13.3, 13.2, -47], [21.5, 16.2, -168], [-17.6, 2.4, 74], [-21.4, 3.5, -29], [13.7, -6.2, 170], [20.2, -6.3, -176], [-24.2, .8, -45], [-17.9, -1.3, 151], [-19.3, 12.8, 2], [24.5, -5.3, -112], [17.1, 5, 109], [26.7, 11.8, -79], [.5, 13.1, 155],
]
const FEW = 8
/** Where things stand around a house: metres to its right and to its front. */
const CORNERS: readonly (readonly [number, number, number])[] = [[2.8, 1.35, 0], [-2.85, 1.2, 0], [2.95, -.6, 90], [-2.95, -.7, 90]]
const WORKYARDS: Readonly<Record<string, readonly (readonly [string, number, number, number])[]>> = {
  bakery: [['crates', -2.9, 1.1, 20], ['barrel', -2.95, .1, 0], ['cart', -3.4, -1.5, 160]], mill: [['cart', 2.9, 1.5, 200], ['barrel', -2.6, 1.5, 0], ['crates', -2.9, .5, 90]], sawmill: [['logpile', -3, 1, 20], ['logpile', -3.05, -.6, 0], ['stump', -2.1, 2.7, 0]], smithy: [['barrel', -2.95, 1.6, 0], ['logpile', 3.05, -.5, 0], ['crates', 2.9, 1.2, -20]],
  kiln: [['logpile', 3.05, -.9, 0], ['crates', -2.8, 1.3, 10]], library: [['bench', 3, 1.7, -60]], greenhouse: [['crates', 2.8, 1.5, 10], ['barrel', -2.8, 1.4, 0], ['cabbage', -2.5, 2, 0]], apiary: [['barrel', 2.3, -.8, 0]], market: [['barrel', 2.1, -.5, 0], ['crates', -2.5, -.3, 80]], dock: [['barrel', 1.9, .4, 0], ['crates', -1.6, 1.4, 20]], bath: [['barrel', -3.1, 1.2, 0], ['logpile', 3.2, -1, 0]], school: [['bench', -3, .4, 90]], teahouse: [['barrel', 3.4, -1.2, 0]],
}
const STAY: readonly (readonly [string, number, number, number])[] = [
  ['signpost', -15.2, 5.1, 20], ['signpost', 16.3, 3.6, -10], ['signpost', 20.7, -13.4, 30], ['stump', -26.9, -13.1, 0], ['stump', -25.4, -14.9, 40], ['logpile', -28, -14.6, 70], ['stump', 15.4, -18.3, 0], ['stump', 13.7, -16.9, 0], ['mushrooms', -21.4, -16.2, 0], ['mushrooms', -23.4, -10.6, 80], ['mushrooms', 6.8, -17.6, 30], ['mushrooms', -4.4, -16.6, 0],
]
type Flame = { now: number; to: number }
type House = Flame & { id: string; plot: Plot; model: string; group: THREE.Group; roof: THREE.Mesh | null; inside: THREE.Mesh | null; turning: THREE.Object3D | null; axis: 'x' | 'y' | 'z'; lift: number; pop: number; box: THREE.Box3; grown: boolean }
export type Chimney = XZ & { y: number; plot: string }

/** Puts many shapes into one, so that a hundred small things are a single stroke of the brush. */
export function merged(list: readonly { g: THREE.BufferGeometry; m: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const n = list.reduce((s, l) => s + l.g.attributes.position.count, 0), out = new THREE.BufferGeometry(), index = new Uint32Array(list.reduce((s, l) => s + l.g.index!.count, 0)), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), K = new Float32Array(n * 3), v = new THREE.Vector3(), turn = new THREE.Matrix3(); let at = 0, i = 0
  for (const { g, m } of list) {
    const p = g.attributes.position, q = g.attributes.normal, idx = g.index!; turn.getNormalMatrix(m)
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m).toArray(P, (at + k) * 3); v.fromBufferAttribute(q, k).applyMatrix3(turn).normalize().toArray(N, (at + k) * 3) }
    C.set(g.attributes.color.array as Float32Array, at * 3); K.set(g.attributes.kind.array as Float32Array, at * 3)
    for (let k = 0; k < idx.count; k++) index[i++] = idx.getX(k) + at; at += p.count
  }
  for (const [name, data] of [['position', P], ['normal', N], ['color', C], ['kind', K]] as const) out.setAttribute(name, new THREE.BufferAttribute(data, 3))
  out.setIndex(new THREE.BufferAttribute(index, 1)); return out
}
const spot = (x: number, y: number, z: number, turn = 0, size: number | readonly [number, number, number] = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn * D), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size))
/** From metres of a plot to metres of the valley. */
const fromPlot = (p: Plot, u: number, v: number): XZ => { const a = p.face * D, c = Math.cos(a), s = Math.sin(a); return { x: p.x + u * c + v * s, z: p.z - u * s + v * c } }
const lightWith = (o: THREE.Mesh, flame: () => number) => { o.onBeforeRender = (_r, _s, _c, _g, material) => { const m = material as THREE.ShaderMaterial; if (m.uniforms?.uFlame) { m.uniforms.uFlame.value = flame(); m.uniformsNeedUpdate = true } } }

export type TownParts = { look: Look; kit: Kit; relief: Relief; shelter: ShelterMap; roads: RoadMap; lampMap: LampMap; trees: readonly { x: number; z: number; s: number; kind: string }[]; atlas: THREE.Texture; tints: SeasonLook; halls: HallLights; direct: boolean; rich: number }
export class Town {
  readonly group = new THREE.Group()
  readonly houses = new Map<string, House>()
  readonly smoke: Chimney[] = []
  /** Lamp heads, for a little halo at night. */
  readonly heads: { x: number; y: number; z: number; soft: number }[] = []
  /** Tops of roofs where birds like to sit. */
  readonly perches: (XZ & { y: number })[] = []
  private readonly wall: THREE.ShaderMaterial; private readonly ghost: THREE.ShaderMaterial; private readonly room: THREE.ShaderMaterial; private readonly thing: THREE.ShaderMaterial; private readonly cutting: THREE.ShaderMaterial; private readonly hall: THREE.ShaderMaterial; private readonly soft: THREE.ShaderMaterial; private readonly cutDepth: THREE.ShaderMaterial
  private readonly night: { value: number } = { value: 0 }; private readonly own = new Set<THREE.BufferGeometry>()
  private readonly still = new THREE.Group(); private readonly swings: { o: THREE.Object3D; axis: 'x' | 'z'; reach: number; speed: number; own: number }[] = []
  private site: { group: THREE.Group; id: string; base: number; high: number } | null = null; private signature = ''; private lampSignature = ''; private cropSignature = ''; private peeked = ''
  private readonly crops = new Map<string, THREE.InstancedMesh>(); private readonly beds = new Map<string, { x: number; y: number; z: number; turn: number; tone: number }[]>()
  private readonly crown: THREE.Mesh; private readonly bare = { value: 0 }; private readonly tree: Flame & { level: number } = { now: 0, to: 0, level: 0 }; private treeMesh: THREE.Mesh | null = null
  private readonly rooms = new Map<RoomId, { woken: THREE.Mesh | null; prize: THREE.Mesh | null; lamp: THREE.Mesh; now: number; awake: number }>()
  private boats: THREE.Object3D[] = []; private readonly party = new THREE.Group(); private readonly feast = new THREE.Group(); private readonly lampions: THREE.InstancedMesh[] = []; private fire!: THREE.Mesh
  private readonly blankets: THREE.InstancedMesh; private readonly easels: THREE.InstancedMesh; private readonly snowman: THREE.Mesh

  constructor(private readonly o: TownParts) {
    const { look, kit, direct, halls, relief } = o, flame = this.night
    this.wall = solidMaterial(look, { direct }); this.ghost = solidMaterial(look, { direct, ghost: true }); this.room = solidMaterial(look, { direct, inside: true, snow: false }); this.thing = solidMaterial(look, { direct, lamp: flame }); this.hall = solidMaterial(look, { direct, halls, snow: false }); this.soft = solidMaterial(look, { direct, sway: true })
    this.cutting = solidMaterial(look, { direct, cut: true, side: THREE.DoubleSide }); const uCut = this.cutting.uniforms.uCut
    this.cutDepth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uCut }, vertexShader: 'varying vec2 vZW; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; vZW = gl_Position.zw; }', fragmentShader: '#include <packing>\n varying vec2 vZW; varying float vY; uniform float uCut; void main() { if (vY > uCut) discard; gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }' })
    this.group.add(this.still, this.party, this.feast)
    // The crown of the great tree.
    const crown = crownGeometry({ cell: 0, size: 1.75, cards: Math.round(430 * o.rich), blobs: [[0, 8.7, 0, 4.1, 2.3], [-3.7, 7.9, .5, 2.5, 1.6], [3.8, 8.1, -.2, 2.5, 1.7], [.3, 10.4, -.3, 2.9, 1.8], [-1.7, 9.7, 1.4, 2.3, 1.5], [2, 9.5, 1.5, 2.3, 1.5], [.1, 8.1, -2.7, 2.7, 1.7], [-.2, 8.3, 2.7, 2.3, 1.2]] }, 77)
    this.crown = new THREE.Mesh(crown, leafMaterial(look, o.atlas, 0, o.tints.leaves.great, this.bare, direct, true)); (this.crown.material as THREE.Material).shadowSide = THREE.DoubleSide; this.crown.customDepthMaterial = leafDepth(look, o.atlas, 0, this.bare); this.crown.castShadow = this.crown.receiveShadow = true; this.crown.position.set(TREE.x, relief.at(TREE.x, TREE.z), TREE.z); this.crown.renderOrder = 2; this.own.add(crown); this.group.add(this.crown)
    // Crops, one shape for all plants of a kind.
    for (const f of FIELDS) { const roll = dice(f.id.length * 31 + f.x), nx = Math.floor((f.w - .5) / .72), nz = Math.floor((f.d - .5) / .85), list: { x: number; y: number; z: number; turn: number; tone: number }[] = [], a = f.turn * D; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const u = (i - (nx - 1) / 2) * .72 + (roll() - .5) * .12, v = (j - (nz - 1) / 2) * .85 + (roll() - .5) * .08, x = f.x + u * Math.cos(a) + v * Math.sin(a), z = f.z - u * Math.sin(a) + v * Math.cos(a); list.push({ x, z, y: relief.at(x, z), turn: roll() * 360, tone: roll() }) } this.beds.set(f.id, list) }
    for (const kind of ['sprout', 'cabbage', 'wheat', 'pumpkin']) { const mesh = new THREE.InstancedMesh(kit.build([{ m: kind }], { split: 9, key: 'crop-' + kind }), this.soft, 240); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = !direct; mesh.receiveShadow = true; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.crops.set(kind, mesh); this.group.add(mesh) }
    const few = (m: string, n: number) => { const mesh = new THREE.InstancedMesh(kit.build([{ m }], { split: 3, key: m }), this.thing, n); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); return mesh }
    this.blankets = few('picnic', 4); this.easels = few('easel', 6)
    this.snowman = this.mesh(kit.build([{ m: 'snowman' }], { key: 'snowman' }), this.thing); this.snowman.position.set(2, relief.at(2, 5.9), 5.9); this.snowman.rotation.y = 14 * D; this.group.add(this.snowman)
    this.decorate(); this.furnish()
  }
  private mesh(g: THREE.BufferGeometry, material: THREE.Material, shadow = true) { const m = new THREE.Mesh(g, material); m.castShadow = shadow; m.receiveShadow = true; return m }
  private shape(m: string, joints: readonly string[], paint?: Paint, split = this.o.direct ? 1.7 : .85) { const have = joints.filter(j => this.o.kit.has(m, j)); if (!have.length) return null; const key = `${m}:${have.join('+')}:${split}`, g = this.o.kit.build([{ m, j: have }], { split, key }); return paint ? this.o.kit.painted(g, paint, key + JSON.stringify(paint)) : g }

  /** The work to be done before `g` can be shown, in slices short enough for a progress bar. */
  slices(g: Glen): (() => void)[] {
    const models = new Set(g.built.map(modelOf)); if (g.site && plotById.has(g.site.plot)) models.add(modelOf(g.site.plot))
    const list = [...models].flatMap(m => [() => { this.shape(m, ['root', 'glow']) }, () => { this.shape(m, ['roof']) }, () => { this.shape(m, ['inside']); this.shape(m, ['grown']) }])
    return [...list, () => { this.growTree(g.level) }, () => { this.sync(g) }]
  }

  /** Compares the town with what is standing here and builds, moves or removes what differs. */
  sync(g: Glen) {
    const now = `${g.built.join()}|${g.works.join()}|${g.site?.plot ?? ''}${g.site?.work ?? ''}|${g.marks.join()}|${g.gate}|${g.fields.map(f => f.id).join()}|${g.folk.map(f => f.home + f.job[0] + f.age[0]).join()}|${seasonOf(g)}`
    if (now === this.signature) return
    const first = !this.signature, ground = (s: string) => s.split('|').slice(0, 3).join('|') + s.split('|')[5], landChanged = first || ground(now) !== ground(this.signature); this.signature = now
    for (const id of g.built) if (!this.houses.has(id) && plotById.has(id)) this.raise(plotById.get(id)!, !first)
    this.found(g); this.dress(g)
    if (landChanged) this.layGround(g)
    this.lampSignature = ''
  }
  private raise(p: Plot, fresh: boolean) {
    const model = modelOf(p.id), paint = PAINTS[p.id], group = new THREE.Group(), y = this.o.relief.at(p.x, p.z) - .02, box = new THREE.Box3(), h: House = { id: p.id, plot: p, model, group, roof: null, inside: null, turning: null, axis: 'x', lift: 0, pop: fresh ? 1 : 0, box, now: 0, to: 0, grown: false }
    const add = (joints: readonly string[], material: THREE.Material) => { const g = this.shape(model, joints, paint); if (!g) return null; const m = this.mesh(g, material); lightWith(m, () => h.now); group.add(m); box.union(g.boundingBox!); return m }
    add(['root', 'glow'], this.wall); h.roof = add(['roof'], this.wall)
    const t = TURNS[model]; if (t) { const g = this.o.kit.build([{ m: model, j: [t.j], at: [-t.at[0], -t.at[1], -t.at[2]] }], { key: model + ':' + t.j, ground: false }), m = this.mesh(g, this.thing); m.position.set(...t.at); group.add(m); h.turning = m; h.axis = t.axis }
    group.position.set(p.x, y, p.z); group.rotation.y = p.face * D; this.houses.set(p.id, h); this.group.add(group)
    const c = CHIMNEYS[model]; if (c) { const q = fromPlot(p, c[0], c[2]); this.smoke.push({ ...q, y: y + c[1], plot: p.id }) }
    if (p.work === 'home' || p.work === 'school' || p.work === 'library') { const q = fromPlot(p, -.6, 0); this.perches.push({ ...q, y: y + box.max.y - (model === 'cottage-a' ? .95 : model === 'cottage-b' ? .62 : 1.2) }) }
  }
  /** The place where something is being built right now. */
  private found(g: Glen) {
    const id = g.site ? g.site.work + g.site.plot : ''; if (this.site?.id === id || !this.site && !id) return
    if (this.site) { this.group.remove(this.site.group); this.site = null } if (!g.site) return
    const p = plotById.get(g.site.plot), group = new THREE.Group(), field = FIELDS.find(f => f.id === g.site!.plot), at = p ?? field ?? (g.site.work === 'footbridge' ? { x: -7.6, z: -7.4 } : { x: SQUARE.x + 4.6, z: SQUARE.z + 1.6 }), y = this.o.relief.at(at.x, at.z); let high = 1
    if (p) {
      const g2 = this.shape(modelOf(p.id), ['root', 'glow', 'roof'], PAINTS[p.id]); if (g2) { const m = this.mesh(g2, this.cutting); m.customDepthMaterial = this.cutDepth; m.position.y = -.02; group.add(m); high = g2.boundingBox!.max.y }
      const s = this.mesh(this.shape('scaffold', ['root'])!, this.thing); s.scale.set(p.w / 4.5, Math.min(1.5, Math.max(.8, high / 4.6)), p.d / 4.1); group.add(s); group.rotation.y = p.face * D
    } else for (const [m, x, z, r] of [['logpile', -.7, 0, 20], ['crates', .6, .3, 0], ['barrel', .2, -.7, 0]] as const) { const s = this.mesh(this.shape(m, ['root'])!, this.thing); s.position.set(x, 0, z); s.rotation.y = r * D; group.add(s) }
    group.position.set(at.x, y, at.z); this.group.add(group); this.site = { group, id, base: y, high }
  }

  /** Yards, lamps, landmarks: every small thing that stands still. */
  private dress(g: Glen) {
    const { kit, relief } = this.o, list: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [], put = (m: string, x: number, z: number, turn = 0, size: number | readonly [number, number, number] = 1, joints?: readonly string[], y = relief.at(x, z)) => { list.push({ g: kit.build([{ m, j: joints }], { split: 2, key: `still:${m}:${joints ?? ''}` }), m: spot(x, y - .01, z, turn, size) }) }
    for (const o of this.still.children) if (this.own.delete((o as THREE.Mesh).geometry)) (o as THREE.Mesh).geometry.dispose(); this.still.clear(); this.swings.length = 0; this.heads.length = 0; this.boats = []
    const alone = (m: string, joint: string, x: number, y: number, z: number, turn: number, pivot: readonly [number, number, number]) => { const mesh = this.mesh(kit.build([{ m, j: [joint], at: [-pivot[0], -pivot[1], -pivot[2]] }], { key: `swing:${m}:${joint}`, ground: false }), this.thing), holder = new THREE.Group(); holder.position.set(x, y, z); holder.rotation.y = turn * D; mesh.position.set(...pivot); holder.add(mesh); this.still.add(holder); return mesh }
    put('well', WELL.x, WELL.z, WELL.face); put('board', BOARD.x, BOARD.z, BOARD.face); for (const [m, x, z, r] of STAY) put(m, x, z, r)
    // A gate of roots; until the tree is grown its light is out.
    put('rootgate', ROOT_GATE.x, ROOT_GATE.z, ROOT_GATE.face, 1, g.gate ? undefined : ['root']); if (g.gate) this.heads.push({ x: ROOT_GATE.x - .98, y: relief.at(ROOT_GATE.x, ROOT_GATE.z) + 1.3, z: ROOT_GATE.z + .62, soft: .8 })
    const lit = g.works.includes('lamps') ? POSTS.length : FEW
    for (const [x, z, r] of POSTS.slice(0, lit)) { put('lantern', x, z, r); this.heads.push({ x: x + Math.sin(r * D) * .4, y: relief.at(x, z) + 1.46, z: z + Math.cos(r * D) * .4, soft: 1 }) }
    for (const b of BRIDGES) if (b.id === 'arch' || g.works.includes('footbridge')) { const x = (b.a.x + b.b.x) / 2, z = (b.a.z + b.b.z) / 2, turn = Math.atan2(-(b.b.z - b.a.z), b.b.x - b.a.x) / D, len = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z); put(b.id === 'arch' ? 'archbridge' : 'footbridge', x, z, turn, b.id === 'arch' ? [len / 5.6, 1, 1] : [len / 4.7, 1, 1], undefined, (b.a.y + b.b.y) / 2) }
    if (g.works.includes('footbridge')) for (const b of BRIDGES) if (b.id === 'arch') for (const s of [-1, 1]) this.heads.push({ x: (b.a.x + b.b.x) / 2 + s * 3.05, y: b.a.y + 1, z: 2.7 + 1.1, soft: .5 })
    // Yards show who lives there: washing where there are children, logs at the woodcutter's, a bench for the old.
    for (const id of g.built) {
      const p = plotById.get(id); if (!p) continue
      if (p.work !== 'home') { for (const [m, u, v, r] of WORKYARDS[p.id] ?? []) { const q = fromPlot(p, u, v); put(m, q.x, q.z, p.face + r) } continue }
      const folk = g.folk.filter(f => f.home === id), jobs = folk.map(f => f.job), n = +id.slice(1), things = [folk.some(f => f.age === 'kid') ? 'laundry' : '', jobs.includes('farm') || jobs.includes('greenhouse') ? 'crates' : '', jobs.includes('wood') || jobs.includes('sawmill') || jobs.includes('smithy') ? 'logpile' : '', folk.some(f => f.age === 'old') ? 'bench' : '', 'barrel'].filter(Boolean).slice(0, 4)
      for (const [i, m] of things.entries()) { const c = CORNERS[(i + n) % 4], q = fromPlot(p, c[0] + (m === 'laundry' ? Math.sign(c[0]) * .7 : 0), c[1]), turn = p.face + c[2] + (m === 'bench' ? c[2] ? Math.sign(c[0]) * 90 - c[2] : 0 : 0); if (m === 'laundry') { put(m, q.x, q.z, turn, 1, ['root']); const cloth = alone('laundry', 'cloths', q.x, relief.at(q.x, q.z), q.z, turn, [0, 1.35, 0]); this.swings.push({ o: cloth, axis: 'x', reach: 16, speed: 2.1, own: n }) } else put(m, q.x, q.z, turn) }
    }
    if (g.fields.length) { const at = fieldSpot('field1', -1.6, .6); put('scarecrow', at.x, at.z, 24); if (seasonOf(g) === 1 || seasonOf(g) === 2) { put('haystack', -16.1, 7.3, 0); put('haystack', -15.2, 8, 50, .8) } }
    if (g.fields.some(f => f.id === 'field3')) put('cart', -18.9, 19.2, 110)
    // Keepsakes of stories that ended well.
    const mark = (id: StoryId) => g.marks.includes(id), L = LANDMARKS
    for (const id of ['bench', 'lamb', 'postbox', 'sunring', 'spyglass', 'snowlamp'] as const) if (mark(id)) put(id, L[id].x, L[id].z, L[id].face)
    if (mark('snowlamp')) this.heads.push({ x: L.snowlamp.x, y: relief.at(L.snowlamp.x, L.snowlamp.z) + .4, z: L.snowlamp.z, soft: .9 })
    if (mark('chimes')) { put('chimes', L.chimes.x, L.chimes.z, L.chimes.face, 1, ['root']); this.swings.push({ o: alone('chimes', 'bells', L.chimes.x, relief.at(L.chimes.x, L.chimes.z), L.chimes.z, L.chimes.face, [0, 1.95, 0]), axis: 'z', reach: 7, speed: 1.7, own: 2 }) }
    if (mark('lamb')) for (let i = 0; i < 9; i++) { const a = (i + .5) / 10 * Math.PI * 2 + .6, x = -30.7 + Math.cos(a) * 2.75, z = -11.7 + Math.sin(a) * 2.75; if (x < BOX.x0 + .4) continue; put('fence', x, z, 90 - a / D) }
    const boat = (m: string, x: number, z: number, turn: number) => { const o = this.mesh(this.shape(m, ['hull'])!, this.thing); o.position.set(x, .02, z); o.rotation.y = turn * D; o.userData.turn = turn; this.still.add(o); this.boats.push(o) }
    boat('rowboat', -6.9, 17.4, 24); if (mark('redsail')) boat('redsail', L.redsail.x, L.redsail.z, 168); if (isBuilt(g, 'dock')) boat('rowboat', -9.1, 13.2, 100)
    const all = merged(list); this.own.add(all); const m = this.mesh(all, this.thing); m.frustumCulled = false; this.still.add(m)
  }
  /** Paths, shade under the eaves and dug earth. */
  private layGround(g: Glen) {
    const { roads, shelter, trees } = this.o, shades: Shade[] = [], has = (id: string) => g.built.includes(id) || g.fields.some(f => f.id === id)
    roads.paint(w => g.works.includes(w) || g.built.includes(w), has, Math.max(0, Math.min(1, (g.built.length - 5) / 9)))
    for (const id of g.site && plotById.has(g.site.plot) ? [...g.built, g.site.plot] : g.built) { const p = plotById.get(id); if (p && p.work !== 'dock') shades.push({ x: p.x, z: p.z, w: p.w * .88, d: p.d * .88, turn: p.face, dark: p.work === 'market' || p.work === 'apiary' ? .4 : .62, soft: .75 }) }
    shades.push({ ...WELL, w: 1.3, d: 1.3, turn: 0, dark: .4, soft: .3 }, { ...BOARD, w: 1.5, d: .2, turn: BOARD.face, dark: .35, soft: .3 }, { ...ROOT_GATE, w: 2.4, d: .6, turn: 0, dark: .45, soft: .4 }, { x: TREE.x, z: TREE.z, w: 2.2, d: 2.2, turn: 0, dark: .55, soft: 1.4 })
    shelter.paint(shades, trees.map(t => ({ x: t.x, z: t.z, r: t.kind === 'bush' ? .5 * t.s : 1.1 * t.s })))
  }

  private growTree(level: number) {
    if (this.tree.level === level) return
    this.tree.level = level; const g = this.shape('greattree', ['root', 'glow', ...['l2', 'l3', 'l4', 'l5'].slice(0, level - 1)]); if (this.treeMesh) this.group.remove(this.treeMesh)
    const m = this.mesh(g!, this.wall); lightWith(m, () => this.tree.now); m.position.copy(this.crown.position); this.treeMesh = m; this.group.add(m)
  }
  private decorate() {
    const { kit, relief } = this.o, lines: [number, number, number, number][][] = [], anchors = Array.from({ length: 6 }, (_, i) => { const a = (i * 60 + 18) * D, x = SQUARE.x + Math.cos(a) * 5, z = SQUARE.z + Math.sin(a) * 5; return { x, z, y: relief.at(x, z) } }), places: THREE.Matrix4[] = []
    for (const [i, p] of anchors.entries()) { lines.push([[p.x, p.y - .1, p.z, .055], [p.x, p.y + 1.4, p.z, .045], [p.x, p.y + 2.5, p.z, .035]]); const n = anchors[(i + 1) % 6], line: [number, number, number, number][] = []; for (let k = 0; k <= 8; k++) { const t = k / 8, x = mix(p.x, n.x, t), z = mix(p.z, n.z, t), y = mix(p.y, n.y, t) + 2.45 - Math.sin(t * Math.PI) * .5; line.push([x, y, z, .012]); if (k && k < 8 && k % 1 === 0) places.push(spot(x, y - .37, z, k * 40, 1.05)) } lines.push(line) }
    const poles = trunkGeometry(lines, [.34, .2, .11], 5); this.own.add(poles); this.party.add(this.mesh(poles, this.thing))
    const colors: Paint[] = [{ ffc266: [1, .62, .36] }, { ffc266: [1, .84, .5] }, { ffc266: [.66, .86, .62] }, { ffc266: [.98, .55, .6] }]
    for (const [i, paint] of colors.entries()) { const mine = places.filter((_, k) => k % 4 === i), g = kit.painted(kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' }), paint, 'lampion' + i), m = new THREE.InstancedMesh(g, this.thing, mine.length); for (const [k, at] of mine.entries()) m.setMatrixAt(k, at); m.frustumCulled = false; this.lampions.push(m); this.party.add(m) }
    this.fire = this.mesh(kit.build([{ m: 'campfire' }], { key: 'campfire' }), this.thing); this.fire.position.set(SQUARE.x, relief.at(SQUARE.x, SQUARE.z), SQUARE.z); this.party.add(this.fire); this.party.visible = false
    for (const [i, t] of TABLES.entries()) { const m = this.mesh(this.shape('feast', ['root', 'glow', 'abc'[i]])!, this.thing); m.position.set(t.x, relief.at(t.x, t.z), t.z); m.rotation.y = t.face * D; this.feast.add(m) } this.feast.visible = false
  }
  private furnish() {
    const { halls } = this.o, z = BOX.z1 - 2
    for (const [i, r] of ROOMS.entries()) {
      const part = (joint: string) => { const g = this.shape('hall-' + r.id, [joint], undefined, 2); if (!g) return null; const m = this.mesh(g, this.hall, false); lightWith(m, () => 1); m.position.set(r.x, r.y + (r.id === 'mirror' ? .13 : 0), z + (r.id === 'mirror' ? .4 : 0)); this.group.add(m); return m }
      part('root'); const woken = part('woken'), prize = part('prize'), lamp = this.mesh(this.shape('hall-lamp', ['root', 'glow'], undefined, 3)!, this.hall, false), v = halls.value[i], room = { woken, prize, lamp, now: 0, awake: 0 }; lightWith(lamp, () => room.now * .9); lamp.position.set(v.x, v.y, v.z); this.group.add(lamp); this.rooms.set(r.id, room)
    }
    const rungs = this.o.kit.build([{ m: 'ladder' }], { key: 'ladder' }), list = Array.from({ length: 6 }, (_, i) => ({ g: rungs, m: spot(SHAFT.x, -5.1 + i, BOX.z1 - 1.62) })), g = merged(list); this.own.add(g); const m = this.mesh(g, this.hall, false); lightWith(m, () => 1); this.group.add(m)
  }

  /** Lifts the roof of one house so that one can look inside; an empty name closes it again. */
  peek(id: string) { this.peeked = this.houses.get(id)?.model && this.o.kit.has(modelOf(id), 'inside') ? id : '' }
  get open() { return this.peeked }

  update(g: Glen, s: { now: number; dt: number; dark: number; snow: number; wind: number; party: boolean; feast: boolean; folk: readonly Folk[]; bridge?: number }) {
    const { now, dt, dark } = s, hour = hourOf(g), slow = Math.min(1, dt * 1.6)
    this.night.value += ((dark > .12 ? 1 : 0) - this.night.value) * Math.min(1, dt * 1.2); this.growTree(g.level)
    const inside = new Map<string, number>(); for (const f of s.folk) if (f.inside) inside.set(f.inside, Math.max(inside.get(f.inside) ?? 0, f.act === 'sleep' ? .13 : 1))
    for (const h of this.houses.values()) {
      h.to = dark > .12 ? inside.get(h.id) ?? (h.plot.work === 'home' ? .1 : hour > 23 || hour < 5 ? .1 : h.model === 'teahouse' || h.model === 'stage' || h.model === 'bath' || h.model === 'market' ? .9 : .4) : h.model === 'bakery' || h.model === 'smithy' || h.model === 'kiln' ? .3 : 0
      h.now += (h.to * (.93 + .07 * Math.sin(now * 3.1 + h.plot.x)) - h.now) * slow
      const up = h.id === this.peeked ? 1 : 0; if (h.lift !== up || h.lift) {
        h.lift = up ? Math.min(1, h.lift + dt * 1.7) : Math.max(0, h.lift - dt * 1.7); const k = h.lift * h.lift * (3 - 2 * h.lift)
        if (h.lift && !h.inside) { const g2 = this.shape(h.model, ['inside'], PAINTS[h.id]); if (g2) { h.inside = this.mesh(g2, this.room); lightWith(h.inside, () => .35 + .65 * Math.max(h.now, this.night.value * .9)); h.group.add(h.inside) } }
        if (h.roof) { h.roof.position.y = k * 2.6; h.roof.material = h.lift ? this.ghost : this.wall; h.roof.visible = k < .98; h.roof.castShadow = k < .5; if (h.lift) h.roof.onBeforeRender = (_r, _s, _c, _g, m) => { const u = m as THREE.ShaderMaterial; u.uniforms.uFlame.value = h.now; if (u.uniforms.uGhost) u.uniforms.uGhost.value = h.lift ? k * 1.05 : 0; u.uniformsNeedUpdate = true } }
        if (h.turning && (h.model === 'school' || h.model === 'library' || h.model === 'mill')) h.turning.visible = !h.lift
        if (h.inside) h.inside.visible = h.lift > 0
      }
      if (h.pop > 0) { h.pop = Math.max(0, h.pop - dt * 1.4); const k = 1 - h.pop, b = 1 - Math.cos(k * 14) * Math.exp(-k * 5) * .22; h.group.scale.set(2 - b, b, 2 - b) }
      if (h.turning) h.turning.rotation[h.axis] = h.model === 'mill' ? now * -(.25 + s.wind * .9) : h.model === 'sawmill' ? now * .9 : h.model === 'school' ? (hour > 7.4 && hour < 7.9 || hour > 11.9 && hour < 12.2 ? .5 * Math.sin(now * 6) : .02 * Math.sin(now)) : (dark > .4 ? now * .03 : .4)
      // Homes where people are glad put up a porch and window boxes.
      if (h.plot.work === 'home' && !h.grown) { const here = s.folk.filter(f => f.home === h.id); if (here.length && here.reduce((n, f) => n + f.joy, 0) / here.length >= 70) { h.grown = true; const g2 = this.shape(h.model, ['grown'], PAINTS[h.id]); if (g2) { const m = this.mesh(g2, this.wall); lightWith(m, () => h.now); h.group.add(m) } } }
    }
    if (this.site && g.site) { const k = Math.min(1, g.site.done / g.site.need); this.cutting.uniforms.uCut.value = this.site.base + .25 + (this.site.high + .4) * k }
    // The tree wakes with every level: fewer bare twigs, a wider crown.
    const t = this.tree; t.to = dark > .1 ? .75 + .1 * g.level : 0; t.now += (t.to - t.now) * slow; const size = .78 + .055 * g.level, want = [.52, .36, .2, .08, 0][g.level - 1]; this.bare.value += (want - this.bare.value) * Math.min(1, dt * .7); const c = this.crown.scale.x + (size - this.crown.scale.x) * Math.min(1, dt * .7); this.crown.scale.setScalar(this.crown.userData.set ? c : size); this.crown.userData.set = true; this.crown.position.y = this.o.relief.at(TREE.x, TREE.z) + (1 - this.crown.scale.x) * 7.4
    for (const w of this.swings) w.o.rotation[w.axis] = Math.sin(now * w.speed + w.own * 3) * w.reach * D * (.25 + s.wind)
    for (const [i, b] of this.boats.entries()) { b.position.y = .03 + .025 * Math.sin(now * 1.1 + i * 2); b.rotation.set(.03 * Math.sin(now * .9 + i), ((b.userData.turn as number) + 4 * Math.sin(now * .23 + i)) * D, .04 * Math.sin(now * 1.2 + i * 3)) }
    this.feast.visible = s.feast; this.party.visible = s.party; if (s.party) { this.fire.visible = dark > .05; this.fire.scale.y = 1 + .12 * Math.sin(now * 11) * Math.sin(now * 7.3) }
    this.snowman.visible = s.snow > .45
    this.plant(g); this.visit(s.folk)
    for (const [i, r] of ROOMS.entries()) { const room = this.rooms.get(r.id)!, state = g.halls[r.id], light = this.o.halls.value[i]; room.now += ((state ? 1 : 0) - room.now) * Math.min(1, dt * 1.1); room.awake += ((state > 1 ? 1 : 0) - room.awake) * Math.min(1, dt * .9); light.w = room.now * (.95 + .3 * room.awake + .06 * Math.sin(now * 2.3 + i * 2)); if (room.woken) { room.woken.visible = room.awake > .02; room.woken.scale.setScalar(.6 + .4 * room.awake); room.woken.position.y = r.y + (r.id === 'mirror' ? .13 : 0) + (1 - room.awake) * .5 + (r.id === 'heart' ? 0 : .02 * Math.sin(now * 1.3 + i)) } if (room.prize) { room.prize.visible = state > 0 && state < 3; room.prize.position.y = r.y + (r.id === 'mirror' ? .13 : .03 * Math.sin(now * 2 + i)) } }
    this.shine(g, dark, s.party)
  }
  /** Tells the ground where lamps throw their light, whenever that has changed. */
  private shine(g: Glen, dark: number, party: boolean) {
    const now = `${this.signature.length}${this.heads.length}|${[...this.houses.values()].map(h => h.to > .5 ? 2 : h.to > .2 ? 1 : 0).join('')}|${g.level}|${party}|${dark > .05}`; if (now === this.lampSignature) return; this.lampSignature = now
    const list: Lamp[] = this.heads.map(h => ({ x: h.x, z: h.z, r: 5.4 * h.soft, color: [1, .68, .32], power: 1.05 * h.soft }))
    for (const h of this.houses.values()) if (h.to > .05) { const p = h.plot, d = doorOf(p, .9), k = Math.min(1, h.to); list.push({ ...d, r: 4, color: [1, .66, .3], power: .85 * k }, { x: p.x, z: p.z, r: 5.2, color: [1, .62, .28], power: .5 * k }) }
    list.push({ x: TREE.x, z: TREE.z + 1.4, r: 7 + g.level, color: [1, .8, .34], power: .5 + .14 * g.level }); if (party) list.push({ x: SQUARE.x, z: SQUARE.z, r: 8.5, color: [1, .56, .24], power: .8 })
    this.o.lampMap.stand(list)
  }
  private plant(g: Glen) {
    const now = g.fields.map(f => `${f.id}${f.crop}${Math.round(f.grow * 40)}${f.wet < .14 ? 'd' : ''}`).join(); if (now === this.cropSignature) return; this.cropSignature = now
    const n: Record<string, number> = {}, c = new THREE.Color()
    for (const f of g.fields) {
      if (f.crop === 'sprout' || f.grow < .015) continue; const young = f.grow < .24, kind = young ? 'sprout' : f.crop, mesh = this.crops.get(kind)!, t = ease(.2, 1, f.grow), wide = kind === 'wheat' ? 2.3 : 1, dry = f.wet < .14
      for (const p of this.beds.get(f.id)!) { const k = n[kind] ?? 0; if (k >= 240) break; n[kind] = k + 1; const s = (young ? 1.5 + f.grow * 5 : .42 + .82 * t) * (.88 + .24 * p.tone); mesh.setMatrixAt(k, spot(p.x, p.y - (young ? .01 : .02), p.z, p.turn, [s * wide, s, s * wide])); const v = .9 + .2 * p.tone; mesh.setColorAt(k, kind === 'wheat' && t < .6 ? c.setRGB(.62 * v, .95 * v, .45 * v) : dry ? c.setRGB(1.05 * v, .86 * v, .6 * v) : c.setRGB(v, v, v)) }
    }
    for (const [kind, mesh] of this.crops) { mesh.count = n[kind] ?? 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }
  /** Easels and blankets are there only while somebody uses them. */
  private visit(folk: readonly Folk[]) {
    let e = 0, b = 0; const seen: XZ[] = [], { relief } = this.o
    for (const f of folk) { if (f.way.length || f.inside) continue
      if (f.act === 'paint' && e < 6 && f.job !== 'kiln') { const a = (f.face + 14) * D, x = f.x + Math.sin(a) * .62, z = f.z + Math.cos(a) * .62; this.easels.setMatrixAt(e++, spot(x, relief.at(x, z), z, f.face + 180)) }
      if (f.act === 'picnic' && b < 4 && !seen.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 1.7)) { seen.push(f); this.blankets.setMatrixAt(b++, spot(f.x + .3, relief.at(f.x + .3, f.z + .2) + .01, f.z + .2, f.face, 1.35)) } }
    this.easels.count = e; this.blankets.count = b; if (e) this.easels.instanceMatrix.needsUpdate = true; if (b) this.blankets.instanceMatrix.needsUpdate = true
  }

  /** Trees that lose petals in spring or leaves in autumn. */
  private readonly loose = new Map<number, readonly { x: number; z: number; s: number }[]>()
  shedding(season: number) { let list = this.loose.get(season); if (!list) { list = this.o.trees.filter(t => season ? t.kind !== 'pine' && t.kind !== 'bush' : t.kind === 'blossom'); this.loose.set(season, list) } return list }

  /** The nearest house a line of sight goes through. */
  private readonly local = new THREE.Ray(); private readonly back = new THREE.Matrix4(); private readonly meet = new THREE.Vector3()
  pick(ray: THREE.Ray): { id: string; far: number } | null {
    let best: { id: string; far: number } | null = null
    for (const h of this.houses.values()) { this.back.copy(h.group.matrixWorld).invert(); this.local.copy(ray).applyMatrix4(this.back); const hit = this.local.intersectBox(h.box, this.meet); if (!hit) continue; const far = hit.applyMatrix4(h.group.matrixWorld).distanceTo(ray.origin); if (!best || far < best.far) best = { id: h.id, far } }
    return best
  }
  dispose() { for (const g of this.own) g.dispose(); for (const m of [this.wall, this.ghost, this.room, this.thing, this.cutting, this.hall, this.soft, this.cutDepth, this.crown.material as THREE.Material, this.crown.customDepthMaterial!]) m.dispose(); for (const m of [...this.crops.values(), ...this.lampions, this.blankets, this.easels]) m.dispose() }
}
const fieldSpot = (id: string, u: number, v: number): XZ => { const f = FIELDS.find(q => q.id === id)!, a = f.turn * D; return { x: f.x + u * Math.cos(a) + v * Math.sin(a), z: f.z - u * Math.sin(a) + v * Math.cos(a) } }
