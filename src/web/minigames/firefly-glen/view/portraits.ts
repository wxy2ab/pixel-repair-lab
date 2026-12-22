// Little likenesses for cards and lists: people, buildings and pretty things, in the light of a clear morning.
import * as THREE from 'three'
import { lookOf, type Folk } from '../glen'
import { hatFor, modelOf, personLimbs } from './folk'
import type { Kit, Part } from './kit'
import { solidMaterial, type Look } from './look'
import { decoModel, paintOf } from './paints'
import { PLACE, Puppets } from './puppets'
import { courseAt, layers } from './tower'

const SIZE = 192, OUT = 96, THING = 256, SHOWN = 144
/** What a likeness needs to know, so that people who have set out can still have one. */
export type Sitter = Pick<Folk, 'id' | 'name' | 'look' | 'age' | 'job'>
/** What hangs in the great tree is spread wide, so its picture looks at one good piece: middle and radius, in metres of the model. */
const CLOSER: Readonly<Record<string, readonly [number, number, number, number]>> = { lantern: [-.6, 6, 2.3, 1.5], nest: [-2, 5.2, 1.27, 1.8], swing: [2.9, 1.5, .42, 1.3], blossom: [-.4, 5.6, 2.6, 1.7], honey: [2.2, 5.4, 2.9, 1.5], house: [1.7, 4.1, 1.2, 3.1], chime: [-1.25, 5.8, 3.1, 1.2], moon: [-.3, 13.4, 0, 1.7] }
/** Round tufts of leaves for the picture of the healing tree, whose real crown is no part of its model: middle and radius. */
const TUFTS = [[0, 7.4, -.2, 1.9], [-2, 6.3, .2, 1.45], [2, 6.4, 0, 1.5], [-1, 6.5, 1.3, 1.3], [1.2, 6.6, 1.2, 1.3], [.1, 6.2, -1.6, 1.5]] as const
/** Shared works have no building of their own, so their picture is something small that tells what they are. */
const TOYS: Readonly<Record<string, string>> = { home: 'cottage-a', paving: 'toy-paving', avenue: 'toy-avenue', plaza: 'toy-plaza', field2: 'scarecrow', field3: 'scarecrow' }
/** Backgrounds in screen colours. */
const PAPER = [[.98, .86, .62], [.72, .86, .8], [.96, .76, .68], [.76, .82, .94], [.86, .87, .62], [.9, .78, .9]] as const
/** Draws in a corner of the shared canvas, so call it right before the picture itself is drawn. */
export class Faces {
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(17, 1, .5, 20); private readonly puppets: Puppets; private readonly cache = new Map<string, string>(); private readonly calm: Look; private solid: THREE.ShaderMaterial | null = null; private readonly m = new THREE.Matrix4(); private readonly e = new THREE.Euler(); private readonly q = new THREE.Quaternion()
  constructor(private readonly renderer: THREE.WebGLRenderer, look: Look, private readonly kit: Kit) {
    // The valley's own light would leave everybody blue at night.
    const calm: Look = this.calm = { ...look, uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uExposure: { value: .72 }, uSun: { value: new THREE.Vector3(.5, .62, .7).normalize() }, uSunCol: { value: new THREE.Color(2.1, 1.75, 1.35) }, uSky: { value: new THREE.Color(.52, .58, .7) }, uBounce: { value: new THREE.Color(.4, .34, .28) }, uCloud: { value: new THREE.Vector4(0, 0, 0, 0) }, uHaze: { value: new THREE.Vector4(1, 1, 1, 0) }, uBox: { value: new THREE.Vector4(500, 500, .001, .001) } }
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
  /** The pieces of a picture such as `deco:fountain`, `work:bakery:2`, `work:h3:1:5` in another coat, `work:tower:0123` with its seasons, or `bough:nest`; empty while the models are still on their way. */
  private pieces(key: string): Part[] {
    const [kind, id, tier = '1', coat = '0'] = key.split(':'), m = kind === 'deco' ? decoModel(id as never) : kind === 'bough' ? 'bough-' + id : id === 'lamps' ? +tier > 1 ? 'flowerpost' : 'lantern' : id.startsWith('span') ? 'spangate' : TOYS[id] ?? modelOf(id), all = this.kit.shapes[m]; if (!all) return []
    if (id === 'tower') { const top = courseAt(tier.length); return [...layers(tier).map(l => ({ m, j: [l.j], at: [0, l.y, 0] as const, r: l.turn, s: l.s })), { m, j: ['cap'], at: [0, top.y, 0], s: top.s }] }
    const j = Object.keys(all).filter(name => kind !== 'work' || (/^l[2-6]$/.test(name) ? +name[1] <= +tier : name !== 'inside' && !/^(open[1-3]|shut0|beam)$/.test(name))); return [{ m, j, paint: kind === 'work' ? paintOf(id, +coat) : undefined }]
  }
  knownThing(key: string) { return this.cache.get('#' + key) }
  /** False when there is nothing to paint yet. */
  thing(key: string): boolean {
    const parts = this.pieces(key); if (!parts.length) return false
    const g = this.kit.build(parts, { shelter: false, split: 6 }), mesh = new THREE.Mesh(g, this.solid ??= solidMaterial(this.calm, { direct: true })), near = key.startsWith('bough:') ? CLOSER[key.slice(6)] : undefined, ball = near ? new THREE.Sphere(new THREE.Vector3(near[0], near[1], near[2]), near[3]) : new THREE.Box3().copy(g.boundingBox!).getBoundingSphere(new THREE.Sphere()), eye = new THREE.PerspectiveCamera(17, 1, .5, 400), crown = key.startsWith('work:healtree') ? this.leaves() : null; if (crown) { ball.center.y += .9; ball.radius *= 1.1; mesh.add(crown) } const d = ball.radius / Math.sin(8.5 * Math.PI / 180) * .93
    eye.position.set(.5, .42, .95).normalize().multiplyScalar(d).add(ball.center); eye.lookAt(ball.center); eye.updateMatrixWorld(); this.puppets.group.visible = false; this.scene.add(mesh)
    this.shoot(THING, SHOWN, [.965, .93, .835], eye, '#' + key); this.scene.remove(mesh); g.dispose(); crown?.geometry.dispose(); this.puppets.group.visible = true; return true
  }
  private leaves(): THREE.Mesh {
    const at: number[] = [], out: number[] = [], color: number[] = [], kind: number[] = [], round = new THREE.IcosahedronGeometry(1, 2).attributes.position.array
    for (const [x, y, z, r] of TUFTS) for (let i = 0; i < round.length; i += 3) { const a = round[i], b = round[i + 1], c = round[i + 2], k = 1 + .09 * Math.sin(a * 7 + b * 5 + c * 9); at.push(x + a * r * k, y + b * r * .78 * k, z + c * r * k); out.push(a, b, c); const light = .5 + .5 * b; color.push(.1 + .2 * light, .3 + .3 * light, .17 + .16 * light); kind.push(0, 0, .75 + .25 * light) }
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
