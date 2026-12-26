// Lots of small things that share one shape and one shader, each of them told by sixteen numbers.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Light } from './shade'

/** Numbers for every instance of a mesh, asked for again whenever the buffers have to be made: `matrix` has sixteen, others four. */
type Numbers = () => Readonly<Record<string, Float32Array>>
const WIDTH = (kind: string) => kind === 'matrix' ? 16 : 4
/** Makes the buffers as long as the numbers are. */
export function buffers(mesh: Mesh, numbers: Numbers) {
  const many = mesh.thinInstanceCount, all = numbers()
  for (const kind in all) mesh.thinInstanceSetBuffer(kind, all[kind], WIDTH(kind), false)
  mesh.thinInstanceCount = many
}
/** Browsers take the graphics away now and then, on phones above all, and give them back empty. Babylon makes these buffers only
 *  as long as whatever was sent last; the next crowd would not fit in, so they are made anew. */
export function lasting(mesh: Mesh, numbers: Numbers) {
  const engine = mesh.getEngine(); buffers(mesh, numbers)
  const back = engine.onContextRestoredObservable.add(() => buffers(mesh, numbers))
  mesh.onDisposeObservable.addOnce(() => { engine.onContextRestoredObservable.remove(back) })
}

export interface Form { position: readonly number[]; index: readonly number[] }
/** One square, from -1 to 1. */
export const QUAD: Form = { position: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], index: [0, 1, 2, 0, 2, 3] }
/** A ribbon of many squares, x from 0 to 1. */
export const RIBBON: Form = (() => { const position: number[] = [], index: number[] = [], n = 20; for (let k = 0; k <= n; k++) { position.push(k / n, -1, 0, k / n, 1, 0); if (k < n) { const a = k * 2; index.push(a, a + 2, a + 3, a, a + 3, a + 1) } } return { position, index } })()
/** The upper half of a ball, and all of one. */
export const ball = (rows: number, around: number, from = 0): Form => {
  const position: number[] = [], index: number[] = []
  for (let j = 0; j <= rows; j++) { const up = from + (Math.PI / 2 - from) * j / rows; for (let i = 0; i <= around; i++) { const a = i / around * Math.PI * 2; position.push(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)) } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, a + 1, b, b + 1) }
  return { position, index }
}
export interface Options { uniforms?: string[]; blend?: boolean; add?: boolean; mixed?: boolean; both?: boolean; lit?: boolean; defines?: string[]; order?: number; samplers?: string[] }

/** `begin`, `push` and `end` in every frame, or `keep` for things that know themselves when they are over. */
export class Layer {
  readonly mesh: Mesh; readonly material: ShaderMaterial; readonly data: Float32Array
  private n = 0
  /** Where the next one goes, how many have been there at all, and what has changed since the last frame. */
  private head = 0; private used = 0; private fresh = 0; private last = -1
  constructor(scene: Scene, light: Pick<Light, 'material'>, name: string, { position, index }: Form, readonly room: number, vertex: string, fragment: string, { order = 0, ...rest }: Options = {}) {
    const mesh = this.mesh = new Mesh(name, scene)
    mesh.setVerticesBuffer(new VertexBuffer(scene.getEngine(), new Float32Array(position), 'position', false, undefined, 3)); mesh.setIndices(index as number[], position.length / 3)
    mesh.material = this.material = light.material(scene, name, vertex, fragment, { lit: false, both: true, ...rest })
    mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false; mesh.alphaIndex = order
    const matrix = this.data = new Float32Array(room * 16); lasting(mesh, () => ({ matrix }))
    // One of them, too small to be seen, so that the shader is made ready for many before the first shot is fired.
    mesh.thinInstanceCount = 1; mesh.setEnabled(false)
  }
  private show(many: number) { if (this.mesh.isEnabled(false) !== many > 0) this.mesh.setEnabled(many > 0); if (many) this.mesh.thinInstanceCount = many }
  get count() { return this.n || this.used }
  get full() { return this.n >= this.room }
  begin() { this.n = 0 }
  push(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) {
    if (this.n >= this.room) return
    this.write(this.n++, a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p)
  }
  private write(at: number, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) {
    const { data } = this, q = at * 16
    data[q] = a; data[q + 1] = b; data[q + 2] = c; data[q + 3] = d; data[q + 4] = e; data[q + 5] = f; data[q + 6] = g; data[q + 7] = h
    data[q + 8] = i; data[q + 9] = j; data[q + 10] = k; data[q + 11] = l; data[q + 12] = m; data[q + 13] = n; data[q + 14] = o; data[q + 15] = p
  }
  end() { this.show(this.n); if (this.n) this.mesh.thinInstancePartialBufferUpdate('matrix', this.n, 0) }
  /** The oldest one makes room. `until` is when it is over. */
  keep(until: number, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) {
    this.write(this.head, a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p)
    this.head = (this.head + 1) % this.room; this.used = Math.min(this.room, Math.max(this.used, this.head || this.room)); this.fresh = Math.min(this.room, this.fresh + 1); if (until > this.last) this.last = until
  }
  /** Sends whatever is new to the graphics card. */
  flush(now: number) {
    if (this.fresh) {
      const from = this.head - this.fresh
      if (from >= 0) this.mesh.thinInstancePartialBufferUpdate('matrix', this.fresh, from)
      else { this.mesh.thinInstancePartialBufferUpdate('matrix', this.head, 0); this.mesh.thinInstancePartialBufferUpdate('matrix', -from, this.room + from) }
      this.fresh = 0
    } else if (this.used && now > this.last) { this.used = this.head = 0; this.last = -1 }
    this.show(this.used)
  }
  dispose() { this.mesh.dispose(false, true) }
}
