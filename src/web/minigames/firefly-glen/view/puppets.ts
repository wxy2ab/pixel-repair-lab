// Figures made of a few stiff limbs. The place of every limb is kept in one small picture, so a whole crowd shares a
// single material and moves without touching its geometry.
import * as THREE from 'three'
import { BONES, solidMaterial, type Look } from './look'

const ROW = 128
export type Limb = { g: THREE.BufferGeometry; bone: number }
/** Where a figure is lit: outside, in a warm room, or in a hall below. */
export const PLACE = { out: 0, room: 1, hall: 2 } as const

/** Joins limbs into one geometry that remembers which bone moves which corner. */
export function joinLimbs(limbs: readonly Limb[], first: number) {
  const n = limbs.reduce((sum, l) => sum + l.g.attributes.position.count, 0), m = limbs.reduce((sum, l) => sum + l.g.index!.count, 0), g = new THREE.BufferGeometry(), bone = new Float32Array(n), index = new Uint32Array(m)
  for (const name of ['position', 'normal', 'color', 'kind'] as const) { const all = new Float32Array(n * 3); let at = 0; for (const l of limbs) { all.set(l.g.attributes[name].array as Float32Array, at * 3); at += l.g.attributes.position.count } g.setAttribute(name, new THREE.BufferAttribute(all, 3)) }
  let at = 0, i = 0
  for (const l of limbs) { const c = l.g.attributes.position.count, idx = l.g.index!; bone.fill(first + l.bone, at, at + c); for (let k = 0; k < idx.count; k++) index[i++] = idx.getX(k) + at; at += c }
  g.setAttribute('bone', new THREE.BufferAttribute(bone, 1)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g
}

export class Puppet {
  constructor(private readonly home: Puppets, readonly mesh: THREE.Mesh, readonly first: number, readonly bones: number) {}
  set(bone: number, m: THREE.Matrix4) { this.home.write(this.first + bone, m) }
  /** Tells all limbs, or a stretch of them, how to be lit and how much to fade. */
  own(place: number, faded = 0, from = 0, count = this.bones) { for (let i = from; i < from + count; i++) this.home.mark(this.first + i, place, faded) }
  set visible(on: boolean) { this.mesh.visible = on }
  get visible() { return this.mesh.visible }
  remove() { this.home.release(this) }
}

export class Puppets {
  readonly group = new THREE.Group()
  /** Whether newcomers throw a shadow; slow devices go without. */
  cast = true
  readonly material: THREE.ShaderMaterial; private readonly depth: THREE.ShaderMaterial
  private readonly data: Float32Array<ArrayBuffer>; private readonly texture: THREE.DataTexture; private readonly spare = new Map<number, number[]>(); private top = 0
  constructor(look: Look, halls: THREE.IUniform, direct: boolean, rows = 10) {
    this.data = new Float32Array(ROW * 4 * rows * 4); this.texture = new THREE.DataTexture(this.data, ROW * 4, rows, THREE.RGBAFormat, THREE.FloatType); this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter; this.texture.needsUpdate = true
    const bones = { value: this.texture as THREE.Texture }
    this.material = solidMaterial(look, { direct, snow: false, bones, halls })
    this.depth = new THREE.ShaderMaterial({ uniforms: { uBones: bones }, side: THREE.DoubleSide,
      vertexShader: `${BONES}\n varying vec2 vZW; void main() { gl_Position = projectionMatrix * viewMatrix * limb() * vec4(position, 1.); vZW = gl_Position.zw; }`,
      fragmentShader: '#include <packing>\n varying vec2 vZW; void main() { gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }' })
  }
  add(limbs: readonly Limb[], bones: number): Puppet {
    const first = this.spare.get(bones)?.pop() ?? this.top; if (first === this.top) this.top += bones
    if (this.top * 16 > this.data.length) throw Error('Too many limbs')
    const mesh = new THREE.Mesh(joinLimbs(limbs, first), this.material); mesh.customDepthMaterial = this.depth; mesh.castShadow = this.cast; mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh)
    const p = new Puppet(this, mesh, first, bones); p.own(PLACE.out); return p
  }
  write(bone: number, m: THREE.Matrix4) { const d = this.data, e = m.elements, i = bone * 16; d[i] = e[0]; d[i + 1] = e[4]; d[i + 2] = e[8]; d[i + 3] = e[12]; d[i + 4] = e[1]; d[i + 5] = e[5]; d[i + 6] = e[9]; d[i + 7] = e[13]; d[i + 8] = e[2]; d[i + 9] = e[6]; d[i + 10] = e[10]; d[i + 11] = e[14] }
  mark(bone: number, place: number, faded: number) { const i = bone * 16 + 12; this.data[i] = place; this.data[i + 1] = faded }
  release(p: Puppet) { this.group.remove(p.mesh); p.mesh.geometry.dispose(); const list = this.spare.get(p.bones); if (list) list.push(p.first); else this.spare.set(p.bones, [p.first]) }
  /** Sends all limbs to the graphics card; call once per frame. */
  flush() { this.texture.needsUpdate = true }
  dispose() { for (const o of [...this.group.children]) (o as THREE.Mesh).geometry.dispose(); this.group.clear(); this.texture.dispose(); this.material.dispose(); this.depth.dispose() }
}
