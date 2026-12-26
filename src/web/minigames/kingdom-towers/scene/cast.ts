// Everybody and everything that has a body: soldiers, monsters, towers with their crews, trees, barrels. Whoever is to be seen says so
// anew in every frame with 32 numbers about himself; the graphics card draws all bodies of one shape in one go.
import '@babylonjs/core/Buffers/buffer.align'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { Body, type ClipName, type Rig } from '../art/moves'
import { Smith, UPPER, type Vec } from '../art/smith'
import type { Daylight } from './light'
import { COLUMN, DEPTH, DEPTH_FRAGMENT, FRAGMENT, INSTANCE, MIX, NUMBERS, OVER, PITCH, ROW, ROW2, SIZE, SQUASH, TALL, TURN, TWIST, VERTEX, WAIST, WEIGHT, X, Y, Z } from './skin'
import { Moves, type Tape } from './tape'

/** One kind of body: its skeleton and how it is forged. */
export interface Model {
  name: string
  rig: Rig
  build: (f: Smith) => void
  /** How tall it stands, in metres before it is drawn larger. Measured when it is left out. */
  tall?: number
  /** How coarse it may be from afar: 0 always fine, 1 normal. */
  coarse?: 0 | 1
  /** Less than 1 for things there are very many of: they lose their finer pieces sooner. */
  fine?: number
}
interface Shape { mesh: Mesh; buffer: Buffer; data: Float32Array; many: number; room: number }
/** A model that is ready to be drawn. */
export interface Form { model: Model; tape: Tape; tall: number; wide: number; /** What it fills at rest: from and to along x, y and z. */ box: readonly number[]; /** Spots the forge has marked: the tip of a blade, a mouth, a muzzle. */ points: Readonly<Record<string, readonly [bone: number, at: Vec]>>; /** The stage of detail is made when somebody first needs it. */ shapes: (Shape | null)[] }

const still = new Body(1)
/** The skeleton of whatever cannot move by itself. */
export const STILL_RIG: Rig = { bones: 1, upper: new Set(), waist: 0, stride: 1, runs: 1, middle: .5, clips: { idle: { frames: 1, loop: false, at: () => still } } }
export const thing = (name: string, build: (f: Smith) => void, more: Partial<Model> = {}): Model => ({ name, rig: STILL_RIG, build, ...more })

const Q = [0, 0, 0, 1], P = [0, 0, 0, 1], Q2 = [0, 0, 0, 1], P2 = [0, 0, 0, 1]
export class Cast {
  readonly moves: Moves; readonly meshes: Mesh[] = []
  private readonly forms = new Map<Model, Form>(); private readonly active: Shape[] = []
  private readonly material: ShaderMaterial; private readonly depth: ShaderMaterial | null
  private view: Float32Array | readonly number[] = []; private ex = 0; private ey = 0; private ez = 0
  /** Larger than 1 draws fine bodies from further away. */
  detail = 1
  /** What the last frame had in it. */
  seen = 0; triangles = 0
  /** How much of the snow that has fallen stays on what stands still here. */
  set snow(share: number) { this.material.setFloat('uLies', share) }
  /** Told about meshes that throw shadows. */
  onMesh: ((mesh: Mesh, depth: ShaderMaterial | null) => void) | null = null
  constructor(private readonly scene: Scene, light: Daylight) {
    this.moves = new Moves(scene)
    const options = { attributes: ['normal', 'color', 'meta', ...INSTANCE], uniforms: ['uMovesSize', 'uLies'], samplers: ['uMoves', 'uLive'] }
    this.material = this.moves.serve(light.material(scene, 'bodies', VERTEX, FRAGMENT, options)); this.snow = 1
    this.depth = light.quality > 0 ? this.moves.serve(light.material(scene, 'bodies shade', DEPTH, DEPTH_FRAGMENT, { ...options, lit: false })) : null
  }
  /** Makes a model ready: its motions get their place, its shapes follow when they are needed. */
  form(model: Model): Form {
    let form = this.forms.get(model)
    if (!form) {
      const f = new Smith(2), rest = (model.rig.clips.idle ?? Object.values(model.rig.clips)[0]!).at(0); model.build(f)
      let tall = 0, wide = 0; const box = [9, -9, 9, -9, 9, -9]
      for (let k = 0; k < f.p.length; k += 3) { const b = f.meta[k / 3 * 4], [x, y, z] = rest.spot(b, [f.p[k] * rest.s[b], f.p[k + 1] * rest.s[b], f.p[k + 2] * rest.s[b]]); tall = Math.max(tall, y); wide = Math.max(wide, Math.hypot(x, z)); [x, y, z].forEach((v, i) => { box[i * 2] = Math.min(box[i * 2], v); box[i * 2 + 1] = Math.max(box[i * 2 + 1], v) }) }
      this.forms.set(model, form = { model, tape: this.moves.record(model.rig), tall: model.tall ?? Math.max(.1, tall), wide: Math.max(.1, wide), box, points: f.points, shapes: [null, null, null] })
    }
    return form
  }
  private shape(form: Form, far: 0 | 1 | 2): Shape {
    const engine = this.scene.getEngine(), { model } = form, f = new Smith(far), rest = (model.rig.clips.idle ?? Object.values(model.rig.clips)[0]!).at(0); model.build(f)
    const { position, normal, color, meta, index } = f.finish((bone, x, y, z) => { const s = Math.max(.001, rest.s[bone]); return rest.spot(bone, [x * s, y * s, z * s]) }), mesh = new Mesh(model.name + ' ' + far, this.scene)
    for (let k = 0; k < meta.length; k += 4) if (model.rig.upper.has(meta[k])) meta[k + 1] += UPPER
    mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3))
    mesh.setVerticesBuffer(new VertexBuffer(engine, normal, 'normal', { updatable: false, stride: 4, size: 4, type: VertexBuffer.BYTE, normalized: true, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, color, 'color', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: true, useBytes: true }))
    mesh.setVerticesBuffer(new VertexBuffer(engine, meta, 'meta', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: false, useBytes: true }))
    mesh.setIndices(index, position.length / 3)
    mesh.material = this.material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false; mesh.setEnabled(false)
    const shape: Shape = { mesh, buffer: null as unknown as Buffer, data: new Float32Array(0), many: 0, room: 0 }
    this.room(shape, 8); this.meshes.push(mesh); this.onMesh?.(mesh, this.depth)
    return shape
  }
  /** Makes place for so many bodies of one shape. */
  private room(shape: Shape, many: number) {
    const engine = this.scene.getEngine(), data = new Float32Array(many * NUMBERS), old = shape.buffer; data.set(shape.data); shape.data = data; shape.room = many
    const buffer = shape.buffer = new Buffer(engine, data, true, NUMBERS, false, true)
    INSTANCE.forEach((kind, k) => { shape.mesh.setVerticesBuffer(buffer.createVertexBuffer(kind, k * 4, 4, NUMBERS, true), false) })
    if (old) old.dispose()
  }
  /** Makes everything ready that will be needed soon, so that nothing stalls when it first turns up. */
  warm(models: Iterable<Model>, far: 0 | 1 | 2 = 1) { for (const model of models) { const form = this.form(model); form.shapes[far] ??= this.shape(form, far) } }

  begin(view: Matrix, eye: { x: number; y: number; z: number }) {
    for (const shape of this.active) shape.many = 0
    this.active.length = 0; this.view = view.m as unknown as Float32Array; this.ex = eye.x; this.ey = eye.y; this.ez = eye.z; this.seen = 0; this.triangles = 0; this.moves.begin()
  }
  /** Whether something of that size can be seen at a spot. */
  sees(x: number, y: number, z: number, r: number) {
    const { view: m } = this, w = m[3] * x + m[7] * y + m[11] * z + m[15], room = r * 1.7 + .4
    return w > -room && Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) < w + room && Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) < w + room
  }
  /** Draws one body in this frame. `n` are its numbers; false if nobody can see it. */
  put(form: Form, n: Float32Array, always = false): boolean {
    const size = n[SIZE], x = n[X], y = n[Y] + form.tall * size * .5, z = n[Z], r = Math.max(form.tall * .6, form.wide) * size
    // Whatever is just outside may still throw its shadow into the picture.
    if (!always && !this.sees(x, y, z, r + 1.5)) return false
    const far = Math.hypot(x - this.ex, y - this.ey, z - this.ez) / Math.max(.55, r) / this.detail / (form.model.fine ?? 1), stage = form.model.coarse === 0 ? 0 : far < 20 ? 0 : far < 52 ? 1 : 2, shape = form.shapes[stage] ??= this.shape(form, stage)
    if (!shape.many) this.active.push(shape)
    if (shape.many >= shape.room) this.room(shape, shape.room * 2)
    n[WAIST] = form.tape.rig.waist; n[TALL] = form.tall
    shape.data.set(n, shape.many++ * NUMBERS); this.seen++; this.triangles += shape.mesh.getTotalIndices() / 3
    return true
  }
  end() {
    this.moves.end(); this.moves.learn()
    const engine = this.scene.getEngine() as Engine
    for (const shape of this.active) { engine.updateDynamicVertexBuffer(shape.buffer.getBuffer()!, shape.data, 0, shape.many * NUMBERS * 4); shape.mesh.forcedInstanceCount = shape.many }
    for (const form of this.forms.values()) for (const shape of form.shapes) if (shape && shape.mesh.isEnabled(false) !== shape.many > 0) shape.mesh.setEnabled(shape.many > 0)
  }

  // ---- finding a point of a body again ----------------------------------------------------------------
  private pair(column: number, n: Float32Array, q: number[], p: number[]) {
    this.moves.read(column, n[ROW], q, p); const mix = n[MIX]
    if (mix > .001) { this.moves.read(column, n[ROW2], Q2, P2); blend(q, Q2, mix); for (let k = 0; k < 3; k++) p[k] += (P2[k] - p[k]) * mix }
  }
  /** Where in the world a point on a bone is, for a body with these numbers. */
  spot(form: Form, n: Float32Array, bone: number, at: Vec, out: number[]) {
    const { rig } = form.tape, column = n[COLUMN]; this.pair(column + bone, n, Q, P); const s = P[3] || 0
    let v: number[]
    if (rig.upper.has(bone)) {
      if (n[WEIGHT] > .001) { this.moves.read(column + bone, n[OVER], Q2, P2); blend(Q, Q2, n[WEIGHT]); for (let k = 0; k < 3; k++) P[k] += (P2[k] - P[k]) * n[WEIGHT] }
      level(Q); v = turned(Q, at[0] * s, at[1] * s, at[2] * s); v[0] += P[0]; v[1] += P[1] - rig.waist; v[2] += P[2]
      const a = -n[TWIST] / 2, e = n[PITCH] / 2, sa = Math.sin(a), ca = Math.cos(a), se = Math.sin(e), ce = Math.cos(e)
      v = turned([sa * se, sa * ce, ca * se, ca * ce], v[0], v[1], v[2]); v[1] += rig.waist
      this.pair(column, n, Q, P); level(Q); v = turned(Q, v[0], v[1], v[2])
    } else { level(Q); v = turned(Q, at[0] * s, at[1] * s, at[2] * s) }
    const high = n[SQUASH] * n[SIZE], size = n[SIZE] / Math.sqrt(Math.max(.1, n[SQUASH])); v = turned([n[TURN], n[TURN + 1], n[TURN + 2], n[TURN + 3]], (v[0] + P[0]) * size, (v[1] + P[1]) * high, (v[2] + P[2]) * size)
    out[0] = v[0] + n[X]; out[1] = v[1] + n[Y]; out[2] = v[2] + n[Z]
    return out
  }
  /** The line of a motion at a share of it, for `ROW` and `OVER`. */
  static line(form: Form, name: ClipName, when: number) { return form.tape.line(name, when) }
  dispose() { this.moves.dispose(); for (const mesh of this.meshes) mesh.dispose(); this.material.dispose(); this.depth?.dispose() }
}
const level = (q: number[]) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; for (let k = 0; k < 4; k++) q[k] /= l }
const blend = (q: number[], to: number[], by: number) => { const s = q[0] * to[0] + q[1] * to[1] + q[2] * to[2] + q[3] * to[3] < 0 ? -1 : 1; for (let k = 0; k < 4; k++) q[k] += (to[k] * s - q[k]) * by }
export function turned([x, y, z, w]: readonly number[], a: number, b: number, c: number) { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx] }
