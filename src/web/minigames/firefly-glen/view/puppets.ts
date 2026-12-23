// Figures made of a few stiff limbs. The place of every limb is kept in one small picture, so a whole crowd shares a
// single material and moves without touching its geometry.
import * as THREE from 'three'
import { facesOf, graded, letGo, stepped } from './far'
import { BONES, solidMaterial, type Look } from './look'

const ROW = 128
export type Limb = { g: THREE.BufferGeometry; bone: number }
/** Where a figure is lit: outside, in a warm room, or in a hall below. */
export const PLACE = { out: 0, room: 1, hall: 2 } as const

/** Joins limbs into one geometry that remembers which bone moves which corner. */
export function joinLimbs(limbs: readonly Limb[], first: number) {
  const n = limbs.reduce((sum, l) => sum + l.g.attributes.position.count, 0), lists = [0, 1, 2].map(s => new Uint32Array(limbs.reduce((sum, l) => sum + facesOf(l.g, s)[1], 0))), done = [0, 0, 0], g = new THREE.BufferGeometry(), bone = new Float32Array(n)
  for (const name of ['position', 'normal', 'color', 'kind'] as const) { const all = new Float32Array(n * 3); let at = 0; for (const l of limbs) { all.set(l.g.attributes[name].array as Float32Array, at * 3); at += l.g.attributes.position.count } g.setAttribute(name, new THREE.BufferAttribute(all, 3)) }
  let at = 0
  for (const l of limbs) { const c = l.g.attributes.position.count, idx = l.g.index!; bone.fill(first + l.bone, at, at + c); for (const [s, faces] of lists.entries()) { const [from, count] = facesOf(l.g, s); for (let k = 0; k < count; k++) faces[done[s]++] = idx.getX(from + k) + at } at += c }
  g.setAttribute('bone', new THREE.BufferAttribute(bone, 1)); return stepped(g, lists, [.045, .09])
}

const DATA = [['position', 3], ['normal', 3], ['color', 3], ['kind', 3], ['bone', 1]] as const
/** What is left of a figure that is only a few dots high: its shortest list of faces and just the corners they need. */
type Few = { n: number; faces: Uint16Array; data: Float32Array[] }
function few(g: THREE.BufferGeometry): Few {
  const [from, count] = facesOf(g, 2), all = g.index!, to = new Map<number, number>(), faces = new Uint16Array(count); for (let i = 0; i < count; i++) { const v = all.getX(from + i); let k = to.get(v); if (k === undefined) to.set(v, k = to.size); faces[i] = k }
  const data = DATA.map(([name, size]) => { const a = g.attributes[name].array, out = new Float32Array(to.size * size); for (const [v, k] of to) for (let c = 0; c < size; c++) out[k * size + c] = a[v * size + c]; return out }); return { n: to.size, faces, data }
}

export class Puppet {
  /** Whether it is to be seen, no matter who draws it. */
  shown = true; /** Whether the crowd contains it right now. */ along = false
  constructor(private readonly home: Puppets, readonly mesh: THREE.Mesh, readonly few: Few, readonly first: number, readonly bones: number) {}
  set(bone: number, m: THREE.Matrix4) { this.home.write(this.first + bone, m) }
  /** Tells all limbs, or a stretch of them, how to be lit and how much to fade. */
  own(place: number, faded = 0, from = 0, count = this.bones) { for (let i = from; i < from + count; i++) this.home.mark(this.first + i, place, faded) }
  set visible(on: boolean) { this.shown = this.mesh.visible = on }
  get visible() { return this.shown }
  remove() { this.home.release(this) }
}

export class Puppets {
  readonly group = new THREE.Group()
  /** Whether newcomers throw a shadow; slow devices go without. */
  cast = true
  readonly material: THREE.ShaderMaterial; private readonly depth: THREE.ShaderMaterial
  private readonly data: Float32Array<ArrayBuffer>; private readonly texture: THREE.DataTexture; private readonly spare = new Map<number, number[]>(); private top = 0
  /** From far away everybody is drawn in one go. */
  private readonly all = new Set<Puppet>(); private readonly crowd: THREE.Mesh; private stale = true
  constructor(look: Look, halls: THREE.IUniform, direct: boolean, rows = 10) {
    this.data = new Float32Array(ROW * 4 * rows * 4); this.texture = new THREE.DataTexture(this.data, ROW * 4, rows, THREE.RGBAFormat, THREE.FloatType); this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter; this.texture.needsUpdate = true
    const bones = { value: this.texture as THREE.Texture }
    this.material = solidMaterial(look, { direct, snow: false, bones, halls })
    this.depth = new THREE.ShaderMaterial({ uniforms: { uBones: bones }, side: THREE.DoubleSide,
      vertexShader: `${BONES}\n varying vec2 vZW; void main() { gl_Position = projectionMatrix * viewMatrix * limb() * vec4(position, 1.); vZW = gl_Position.zw; }`,
      fragmentShader: '#include <packing>\n varying vec2 vZW; void main() { gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }' })
    this.crowd = new THREE.Mesh(new THREE.BufferGeometry(), this.material); this.crowd.frustumCulled = false; this.crowd.receiveShadow = true; this.crowd.visible = false; this.group.add(this.crowd)
  }
  add(limbs: readonly Limb[], bones: number): Puppet {
    const first = this.spare.get(bones)?.pop() ?? this.top; if (first === this.top) this.top += bones
    if (this.top * 16 > this.data.length) throw Error('Too many limbs')
    const g = joinLimbs(limbs, first), small = few(g), mesh = new THREE.Mesh(letGo(g), this.material); mesh.customDepthMaterial = this.depth; mesh.castShadow = this.cast; mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh); const d = this.data, i = first * 16; graded(mesh, into => into.set(d[i + 3], d[i + 7], d[i + 11]))
    const p = new Puppet(this, mesh, small, first, bones); p.own(PLACE.out); this.all.add(p); this.stale = true; return p
  }
  write(bone: number, m: THREE.Matrix4) { const d = this.data, e = m.elements, i = bone * 16; d[i] = e[0]; d[i + 1] = e[4]; d[i + 2] = e[8]; d[i + 3] = e[12]; d[i + 4] = e[1]; d[i + 5] = e[5]; d[i + 6] = e[9]; d[i + 7] = e[13]; d[i + 8] = e[2]; d[i + 9] = e[6]; d[i + 10] = e[10]; d[i + 11] = e[14] }
  mark(bone: number, place: number, faded: number) { const i = bone * 16 + 12; this.data[i] = place; this.data[i + 1] = faded }
  release(p: Puppet) { this.all.delete(p); this.stale = true; this.group.remove(p.mesh); p.mesh.geometry.dispose(); const list = this.spare.get(p.bones); if (list) list.push(p.first); else this.spare.set(p.bones, [p.first]) }
  /** Sends all limbs to the graphics card; call once per frame. `far` says that nobody is near enough to need a drawing of their own. */
  flush(far = false) {
    this.texture.needsUpdate = true; this.crowd.visible = far; for (const p of this.all) p.mesh.visible = p.shown && !far; if (!far) return
    let turned = this.stale; if (this.stale) this.muster(); for (const p of this.all) if (p.along !== p.shown) { p.along = p.shown; turned = true } if (!turned) return
    // Whoever has gone indoors is left out.
    const index = this.crowd.geometry.index!, faces = index.array as Uint32Array; let at = 0, i = 0; for (const { shown, few } of this.all) { if (shown) for (const v of few.faces) faces[i++] = v + at; at += few.n } index.needsUpdate = true; this.crowd.geometry.setDrawRange(0, i)
  }
  /** Puts everybody's corners behind each other, because somebody has come, gone or changed clothes. */
  private muster() {
    this.stale = false; this.crowd.geometry.dispose(); const g = this.crowd.geometry = new THREE.BufferGeometry(); let n = 0, m = 0; for (const p of this.all) { n += p.few.n; m += p.few.faces.length }
    for (const [k, [name, size]] of DATA.entries()) { const all = new Float32Array(n * size); let at = 0; for (const { few } of this.all) { all.set(few.data[k], at); at += few.data[k].length } g.setAttribute(name, new THREE.BufferAttribute(all, size)) } g.setIndex(new THREE.BufferAttribute(new Uint32Array(m), 1))
  }
  dispose() { for (const o of [...this.group.children]) (o as THREE.Mesh).geometry.dispose(); this.group.clear(); this.texture.dispose(); this.material.dispose(); this.depth.dispose() }
}
