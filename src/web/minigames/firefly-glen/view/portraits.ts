// Little likenesses for cards and lists: people, buildings and pretty things, in the light of a clear morning.
import * as THREE from 'three'
import { lookOf, type Folk } from '../glen'
import { growsUp, isLoft, type GraceId, type LoftId } from '../lofts'
import { Celestial } from './celestial'
import { hatFor, modelOf, personLimbs } from './folk'
import { Cards, sketch } from './graces'
import type { Kit, Part } from './kit'
import { drawn, piled, ROOTED } from './lofts'
import { solidMaterial, type Look } from './look'
import { decoModel, loftPaint, paintOf } from './paints'
import { merged } from './pieces'
import { PLACE, Puppets } from './puppets'
import { isMain } from '../works'
import { courseAt, layers } from './tower'

const SIZE = 192, OUT = 96, THING = 256, SHOWN = 144
/** What a likeness needs to know, so that people who have set out can still have one. */
export type Sitter = Pick<Folk, 'id' | 'name' | 'look' | 'age' | 'job'>
/** What hangs in the great tree is spread wide, so its picture looks at one good piece: middle and radius, in metres of the model. */
const CLOSER: Readonly<Record<string, readonly [number, number, number, number]>> = { lantern: [-.6, 6, 2.3, 1.5], nest: [-2, 5.2, 1.27, 1.8], swing: [2.9, 1.5, .42, 1.3], blossom: [-.4, 5.6, 2.6, 1.7], honey: [2.2, 5.4, 2.9, 1.5], house: [1.7, 4.1, 1.2, 3.1], chime: [-1.25, 5.8, 3.1, 1.2], moon: [-.3, 13.4, 0, 1.7] }
/** Round tufts of leaves for the picture of the healing tree, whose real crown is no part of its model: middle and radius. */
const TUFTS = [[0, 7.4, -.2, 1.9], [-2, 6.3, .2, 1.45], [2, 6.4, 0, 1.5], [-1, 6.5, 1.3, 1.3], [1.2, 6.6, 1.2, 1.3], [.1, 6.2, -1.6, 1.5]] as const
/** Shared works have no building of their own, so their picture is something small that tells what they are. */
const TOYS: Readonly<Record<string, string>> = { home: 'cottage-a', paving: 'toy-paving', avenue: 'toy-avenue', plaza: 'toy-plaza', riverlight: 'toy-river', woodlight: 'toy-woods', field2: 'scarecrow', field3: 'scarecrow' }
/** What could be added to a house: floors are pictures of themselves, gardens show their best piece. */
const GRACED: Readonly<Record<string, readonly [model: string, joints?: readonly string[]]>> = { roses: ['pergola'], meadow: ['flowerbed'], lamps: ['twinlamps'], pond: ['yard-pond'], arbor: ['yard-arbor'], doves: ['yard-doves'] }
/** Backgrounds in screen colours. */
const PAPER = [[.98, .86, .62], [.72, .86, .8], [.96, .76, .68], [.76, .82, .94], [.86, .87, .62], [.9, .78, .9]] as const
/** Draws in a corner of the shared canvas, so call it right before the picture itself is drawn. */
export class Faces {
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(17, 1, .5, 20); private readonly puppets: Puppets; private readonly cache = new Map<string, string>(); private readonly calm: Look; private solid: THREE.ShaderMaterial | null = null; private readonly m = new THREE.Matrix4(); private readonly e = new THREE.Euler(); private readonly q = new THREE.Quaternion()
  constructor(private readonly renderer: THREE.WebGLRenderer, look: Look, private readonly kit: Kit, private readonly atlas: THREE.Texture) {
    // The valley's own light would leave everybody blue at night.
    const calm: Look = this.calm = { ...look, uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uExposure: { value: .72 }, uSun: { value: new THREE.Vector3(.5, .62, .7).normalize() }, uSunCol: { value: new THREE.Color(2.1, 1.75, 1.35) }, uSky: { value: new THREE.Color(.52, .58, .7) }, uBounce: { value: new THREE.Color(.4, .34, .28) }, uCloud: { value: new THREE.Vector4(0, 0, 0, 0) }, uHaze: { value: new THREE.Vector4(1, 1, 1, 0) }, uBox: { value: new THREE.Vector4(500, 500, .001, .001) }, uPeep: { value: new THREE.Vector3(0, 1, 1) }, uRoof: { value: new THREE.Vector4(0, 0, 0, 0) }, uWind: { value: new THREE.Vector3(.8, .6, 0) }, uGust: { value: new THREE.Vector4(0, 0, 1, 0) }, uSpell: { value: new THREE.Vector4() }, uGift: { value: new THREE.Vector4() } }
    this.puppets = new Puppets(calm, { value: Array.from({ length: 7 }, () => new THREE.Vector4()) }, true, 1); this.puppets.cast = false; this.scene.add(this.puppets.group); this.camera.position.set(.62, 1.02, 3.35); this.camera.lookAt(0, .79, 0); this.camera.updateMatrixWorld()
  }
  private key(f: Sitter, cold: boolean) { return `${f.id}|${f.age}|${f.job}|${cold}|${f.look}` }
  known(f: Sitter, cold: boolean) { return this.cache.get(this.key(f, cold)) }
  make(f: Sitter, cold: boolean): string {
    const look = lookOf(f), p = this.puppets.add(personLimbs(this.kit, look, hatFor(look, f.job, cold), cold), 6)
    this.m.identity(); for (let i = 0; i < 6; i++) p.set(i, this.m); const lean = ((f.look * 7) % 11 - 5) * .9
    p.set(1, new THREE.Matrix4().makeTranslation(0, .6, 0).multiply(new THREE.Matrix4().makeRotationFromQuaternion(this.q.setFromEuler(this.e.set(.03, .16, lean * Math.PI / 180)))).multiply(new THREE.Matrix4().makeTranslation(0, -.6, 0))); p.own(PLACE.out); this.puppets.flush()
    const url = this.shoot(SIZE, OUT, PAPER[(f.look + f.name) % PAPER.length], this.camera, this.key(f, cold)); p.remove(); return url
  }
  /** A house that has grown beyond the shape it was sculpted in, such as `work:h3:5:0:room-garden` or `work:shrine:6`. */
  private grown(key: string): THREE.BufferGeometry | null {
    const [kind, id, tier = '1', coat = '0', more = ''] = key.split(':'), floors = more.split('-').filter(isLoft) as LoftId[], storeys = isMain(id) ? +tier - ROOTED : 0; if (kind !== 'work' || !floors.length && storeys < 1) return null
    const { kit } = this, model = modelOf(id), all = kit.shapes[model]; if (!all || !kit.has('main-drum')) return null
    const paint = paintOf(id, +coat), joints = Object.keys(all).filter(j => j !== 'inside' && !/^(open[1-3]|shut0|beam)$/.test(j)), list = piled(kit, model, id, joints, floors, storeys).filter(p => p.j.some(j => kit.has(p.m, j))).map(p => ({ g: kit.build([{ m: p.m, j: p.j, paint: p.floor ? loftPaint(id, +coat) : paint }], { shelter: false, split: 6 }), m: p.at, over: p.over }))
    const g = merged(list); for (const p of list) p.g.dispose(); g.computeBoundingBox(); return g
  }
  /** The pieces of a picture such as `deco:fountain`, `work:bakery:2`, `work:h3:1:5` in another coat, `work:tower:0123` with its seasons, `extra:garden` or `bough:nest`; empty while the models are still on their way. */
  private pieces(key: string): Part[] {
    const [kind, id, tier = '1', coat = '0'] = key.split(':'); if (kind === 'extra') { const [m, j] = GRACED[id] ?? ['loft-' + id, ['square']]; return this.kit.has(m) ? [{ m, j }] : [] }
    const m = kind === 'deco' ? decoModel(id as never) : kind === 'bough' ? 'bough-' + id : id === 'lamps' ? +tier > 1 ? 'flowerpost' : 'lantern' : id.startsWith('span') ? 'spangate' : TOYS[id] ?? modelOf(id), all = this.kit.shapes[m]; if (!all) return []
    if (id === 'tower') { const top = courseAt(tier.length); return [...layers(tier).map(l => ({ m, j: [l.j], at: [0, l.y, 0] as const, r: l.turn, s: l.s })), { m, j: ['cap'], at: [0, top.y, 0], s: top.s }] }
    // The altar with the gems it has been given, one figure for every god.
    if (id === 'altar') { const gifts = tier.length === 4 ? [...tier].map(Number) : [], sum = gifts.reduce((n, l) => n + l, 0); return [{ m, j: ['root', 'glow', 'roof', ...gifts.flatMap((l, god) => Array.from({ length: l }, (_, i) => `g${god}${i + 1}`)), ...[[4, 'l2'], [8, 'l3'], [12, 'l4'], [12, 'crown']].flatMap(([n, j]) => sum >= +n ? [String(j)] : [])] }] }
    const j = Object.keys(all).filter(name => kind !== 'work' || (/^l[2-6]$/.test(name) ? +name[1] <= +tier : name !== 'inside' && !/^(open[1-3]|shut0|beam)$/.test(name))); return [{ m, j, paint: kind === 'work' ? paintOf(id, +coat) : undefined }]
  }
  /** What grows round a low house such as `work:h5:5:0:roses-pond`, together with what has to be thrown away afterwards. */
  private yard(key: string): { group: THREE.Group; box: THREE.Box3; done: () => void } | null {
    const [kind, id, , coat = '0', more = ''] = key.split(':'), list = more.split('-').filter(e => e && !isLoft(e)) as GraceId[]; if (kind !== 'work' || !list.length || growsUp(id) || !this.kit.has(modelOf(id))) return null
    const { leaves, petals, things } = sketch(this.kit, id, paintOf(id, +coat)?.roof ?? [.74, .6, .38], list), group = new THREE.Group(), box = new THREE.Box3(), cards = [new Cards(this.calm, this.atlas, 0, true), new Cards(this.calm, this.atlas, 1, true)]
    cards[0].show(leaves); cards[1].show(petals); for (const c of cards) group.add(c.mesh); for (const p of things) { const mesh = new THREE.Mesh(p.g, this.solid!); mesh.matrixAutoUpdate = false; mesh.matrix.copy(p.m); group.add(mesh); if (!p.g.boundingBox) p.g.computeBoundingBox(); box.union(p.g.boundingBox!.clone().applyMatrix4(p.m)) }
    const v = new THREE.Vector3(); for (const q of [...leaves, ...petals]) box.expandByPoint(v.set(q.x, q.y, q.z)); return { group, box, done: () => { for (const c of cards) c.dispose() } }
  }
  knownThing(key: string) { return this.cache.get('#' + key) }
  /** False when there is nothing to paint yet. */
  thing(key: string): boolean {
    if (key.startsWith('god:')) {
      // Photograph the same figure as in the sky, in a steady light, once per season.
      const god = Number(key.split(':')[1]), pose = key.endsWith(':pose'), spirit = new Celestial(this.calm, god, true, .8)
      const half = pose ? 1.37 : .223, eye = new THREE.OrthographicCamera(-half, half, half, -half, .1, 6)
      spirit.update(new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), 1, 1, 0)
      const centre = pose ? new THREE.Vector3(-.18, .02, 0) : spirit.head.clone()
      if (!pose) centre.y += .035
      eye.position.set(.8, .05, 2).add(centre); eye.lookAt(centre)
      this.puppets.group.visible = false; this.scene.add(spirit.group)
      this.shoot(pose ? 384 : SIZE, pose ? 256 : OUT, PAPER[[2, 1, 0, 3][god]], eye, '#' + key)
      this.scene.remove(spirit.group); spirit.dispose(); this.puppets.group.visible = true
      return true
    }
    const tall = this.grown(key), parts = tall ? [] : this.pieces(key); if (!tall && !parts.length) return false
    const g = tall ?? this.kit.build(parts, { shelter: false, split: 6 }), mesh = new THREE.Mesh(g, this.solid ??= solidMaterial(this.calm, { direct: true })), yard = tall ? null : this.yard(key), near = key.startsWith('bough:') ? CLOSER[key.slice(6)] : undefined, ball = near ? new THREE.Sphere(new THREE.Vector3(near[0], near[1], near[2]), near[3]) : new THREE.Box3().copy(g.boundingBox!).union(yard?.box ?? new THREE.Box3()).getBoundingSphere(new THREE.Sphere()), eye = new THREE.PerspectiveCamera(17, 1, .5, 400), storeys = Math.max(0, +(key.split(':')[2] ?? 1) - ROOTED), crown = key.startsWith('work:healtree') ? this.leaves(storeys) : null; if (crown) { ball.center.y += .9 + storeys * .7; ball.radius *= 1.1 + storeys * .1; mesh.add(crown) } if (yard) { mesh.add(yard.group); ball.radius *= .94 } const d = ball.radius / Math.sin(8.5 * Math.PI / 180) * .93
    eye.position.set(.5, .42, .95).normalize().multiplyScalar(d).add(ball.center); eye.lookAt(ball.center); eye.updateMatrixWorld(); this.puppets.group.visible = false; this.scene.add(mesh)
    this.shoot(THING, SHOWN, [.965, .93, .835], eye, '#' + key); this.scene.remove(mesh); g.dispose(); crown?.geometry.dispose(); yard?.done(); this.puppets.group.visible = true; return true
  }
  private leaves(storeys: number): THREE.Mesh {
    const at: number[] = [], out: number[] = [], color: number[] = [], kind: number[] = [], round = new THREE.IcosahedronGeometry(1, 2).attributes.position.array
    const wide = 1 + .2 * storeys, lift = drawn(storeys)(0, 5.6, 0)[1]; for (const [x0, y0, z0, r0] of TUFTS) { const x = x0 * wide, y = lift + (y0 - 5.6) * wide, z = z0 * wide, r = r0 * wide; for (let i = 0; i < round.length; i += 3) { const a = round[i], b = round[i + 1], c = round[i + 2], k = 1 + .09 * Math.sin(a * 7 + b * 5 + c * 9); at.push(x + a * r * k, y + b * r * .78 * k, z + c * r * k); out.push(a, b, c); const light = .5 + .5 * b; color.push(.1 + .2 * light, .3 + .3 * light, .17 + .16 * light); kind.push(0, 0, .75 + .25 * light) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3)); return new THREE.Mesh(g, this.solid!)
  }
  private shoot(size: number, wide: number, paper: readonly [number, number, number], eye: THREE.Camera, name: string) {
    const r = this.renderer, ratio = r.getPixelRatio(), was = r.getClearColor(new THREE.Color()).clone(), shadows = r.shadowMap.enabled, s = Math.min(size, r.domElement.height, r.domElement.width), at = s / ratio
    r.setRenderTarget(null); r.shadowMap.enabled = false; r.setViewport(0, 0, at, at); r.setScissor(0, 0, at, at); r.setScissorTest(true); r.setClearColor(new THREE.Color().setRGB(paper[0], paper[1], paper[2], THREE.LinearSRGBColorSpace), 1); r.clear(); r.render(this.scene, eye)
    const out = document.createElement('canvas'); out.width = out.height = wide; const ink = out.getContext('2d')!; ink.imageSmoothingQuality = 'high'; ink.drawImage(r.domElement, 0, r.domElement.height - s, s, s, 0, 0, wide, wide)
    r.setScissorTest(false); r.setClearColor(was, 1); r.shadowMap.enabled = shadows; const url = out.toDataURL('image/png'); this.cache.set(name, url); return url
  }
  dispose() { this.puppets.dispose(); this.solid?.dispose() }
}
