// Cuts bodies, furniture and rooms for the stage. It knows everything the forge of the battle knows, and cloth besides: a coat hangs
// on the hips and on both legs at once, a sleeve bends at the elbow without a seam.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Material } from '@babylonjs/core/Materials/material'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { Forge, type Paint, type Vec } from '../art/forge'
import { Pose, spun, times, type Quat } from '../art/pose'

export interface Shape { position: Float32Array; normal: Int8Array; color: Uint8Array; meta: Uint8Array; bind: Uint8Array | null; index: Uint32Array; low: readonly number[]; high: readonly number[] }
/** One or two more bones a point hangs on, and how much of it. */
export type Hang = readonly [bone: number, share: number, other?: number, share2?: number] | null
interface Stretch { from: number; till: number; hang: (x: number, y: number, z: number) => Hang }

export class Tailor extends Forge {
  readonly soft: Stretch[] = []
  constructor() { super(0) }
  private get many() { return this.p.length / 3 }
  /** A rod that begins straight up or down does not know by itself where its side is. */
  override bent(look: Paint, path: readonly Vec[], thick: readonly number[] | number, how: { round?: number; flat?: number; up?: Vec } = {}) {
    const [a, b] = path, steep = Math.hypot(b[0] - a[0], b[2] - a[2]) < Math.abs(b[1] - a[1]) * .05
    return super.bent(look, path, thick, steep && !how.up ? { ...how, up: [1, 0, 0] } : how)
  }
  /** What is made inside hangs on other bones too. `hang` is asked for every point, in the space of the bone the piece is on. */
  drape(hang: Stretch['hang'], work: () => void) { const from = this.many; work(); this.soft.push({ from, till: this.many, hang }); return this }
  /** What is made inside is bent into shape afterwards: a chin, the folds of a skirt, the tip of a leaf. `form` moves a point, in the space of the bone. */
  shaped(form: (x: number, y: number, z: number) => readonly [number, number, number], work: () => void) {
    const from = this.many, e = 1e-3, { p, n } = this
    work()
    for (let k = from; k < this.many; k++) {
      const q = k * 3, x = p[q], y = p[q + 1], z = p[q + 2], at = form(x, y, z), a = form(x + e, y, z), b = form(x, y + e, z), c = form(x, y, z + e)
      const ax = a[0] - at[0], ay = a[1] - at[1], az = a[2] - at[2], bx = b[0] - at[0], by = b[1] - at[1], bz = b[2] - at[2], cx = c[0] - at[0], cy = c[1] - at[1], cz = c[2] - at[2], u = n[q], v = n[q + 1], w = n[q + 2]
      // Where a surface is stretched its normal turns the other way: the columns are the products of the other two.
      const nx = (by * cz - bz * cy) * u + (cy * az - cz * ay) * v + (ay * bz - az * by) * w, ny = (bz * cx - bx * cz) * u + (cz * ax - cx * az) * v + (az * bx - ax * bz) * w, nz = (bx * cy - by * cx) * u + (cx * ay - cy * ax) * v + (ax * by - ay * bx) * w, d = Math.hypot(nx, ny, nz) || 1
      p[q] = at[0]; p[q + 1] = at[1]; p[q + 2] = at[2]; n[q] = nx / d; n[q + 1] = ny / d; n[q + 2] = nz / d
    }
    return this
  }
  /** What is made inside is cut open: triangles that `gone` names by the middle of their corners fall away. */
  open(gone: (corners: readonly (readonly [number, number, number])[]) => boolean, work: () => void) {
    const from = this.index.length, { p, index } = this
    work()
    const kept: number[] = []
    for (let k = from; k < index.length; k += 3) { const corners = [index[k], index[k + 1], index[k + 2]]; if (!gone(corners.map(v => [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]] as const))) kept.push(...corners) }
    index.length = from; for (const v of kept) index.push(v)
    return this
  }
  /** What is made inside can be seen from behind as well: cloth, paper. */
  twice(work: () => void) {
    const from = this.many, start = this.index.length, { p, n, c, meta, index } = this
    work()
    const more = this.many - from, till = index.length
    for (let k = from; k < from + more; k++) { p.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]); n.push(-n[k * 3], -n[k * 3 + 1], -n[k * 3 + 2]); c.push(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]); meta.push(meta[k * 4], meta[k * 4 + 1], meta[k * 4 + 2], meta[k * 4 + 3]) }
    for (let k = start; k < till; k += 3) index.push(index[k] + more, index[k + 2] + more, index[k + 1] + more)
    return this
  }
  /** Sets down something that has been cut elsewhere, just as it stands while nothing moves. It becomes a part of the room. */
  stood({ build, rest }: { build(f: Tailor): void; rest: Pose }, [x, y, z]: Vec, yaw = 0, size = 1) {
    const f = new Tailor(), first = this.many, cy = Math.cos(yaw), sy = Math.sin(yaw)
    build(f)
    for (let k = 0; k < f.p.length / 3; k++) {
      const bone = f.meta[k * 4], a = rest.spot(bone, [f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2]]), b = spun(rest.turned(bone), [f.n[k * 3], f.n[k * 3 + 1], f.n[k * 3 + 2]])
      this.p.push(x + (cy * a[0] - sy * a[2]) * size, y + a[1] * size, z + (sy * a[0] + cy * a[2]) * size); this.n.push(cy * b[0] - sy * b[2], b[1], sy * b[0] + cy * b[2])
      this.c.push(f.c[k * 3], f.c[k * 3 + 1], f.c[k * 3 + 2]); this.meta.push(0, f.meta[k * 4 + 1], f.meta[k * 4 + 2], f.meta[k * 4 + 3])
    }
    for (const v of f.index) this.index.push(v + first)
    return this
  }
  /** What is made inside carries a number that its surface understands: which way slabs are laid, how much a blade of grass sways. */
  mark(n: number, work: () => void) { const from = this.many; work(); for (let k = from; k < this.many; k++) this.meta[k * 4 + 3] = n; return this }
  /** A sheet of points over the ground, for floors and land. The colour may differ from spot to spot. */
  sheet(kind: number, gloss: number, xs: readonly number[], zs: readonly number[], high: (x: number, z: number) => number, tint: (x: number, z: number, y: number) => number, on = 0) {
    const first = this.many, wide = xs.length, e = .05
    for (const z of zs) for (const x of xs) {
      const y = high(x, z), dx = (high(x + e, z) - high(x - e, z)) / (2 * e), dz = (high(x, z + e) - high(x, z - e)) / (2 * e), d = Math.hypot(dx, 1, dz), c = tint(x, z, y)
      this.p.push(x, y, z); this.n.push(-dx / d, 1 / d, -dz / d); this.c.push(c >> 16 & 255, c >> 8 & 255, c & 255); this.meta.push(on, kind, Math.round(gloss * 255), 0)
    }
    for (let j = 1; j < zs.length; j++) for (let i = 1; i < wide; i++) { const a = first + (j - 1) * wide + i - 1, b = a + 1, c = a + wide, d = c + 1; if (zs[j] > zs[j - 1]) this.index.push(a, c, b, b, c, d); else this.index.push(a, b, c, b, d, c) }
    return this
  }
  /** Loose triangles with a colour for each corner: blades, tufts, whatever has no name. */
  blade(kind: number, points: readonly (readonly [x: number, y: number, z: number, color: number, sway: number])[], n: readonly [number, number, number], on = 0) {
    const first = this.many
    for (const [x, y, z, c, sway] of points) { this.p.push(x, y, z); this.n.push(n[0], n[1], n[2]); this.c.push(c >> 16 & 255, c >> 8 & 255, c & 255); this.meta.push(on, kind, 20, sway) }
    for (let k = 2; k < points.length; k++) this.index.push(first, first + k - 1, first + k)
    return this
  }
}

/** Ways to look from a point, all around. */
const WAYS = Array.from({ length: 24 }, (_, k) => { const y = 1 - (k + .5) / 12, a = k * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r] as const })
/** How open the sky is above every point, seen from a rough model made of cubes. 1 is free, 0 is a corner. */
function openness(at: Float32Array, way: Float32Array, index: readonly number[], low: readonly number[], high: readonly number[], cell: number): Float32Array {
  const nx = Math.ceil((high[0] - low[0]) / cell) + 5, ny = Math.ceil((high[1] - low[1]) / cell) + 5, nz = Math.ceil((high[2] - low[2]) / cell) + 5, full = new Uint8Array(nx * ny * nz), many = at.length / 3, out = new Float32Array(many)
  const ox = 2 - low[0] / cell, oy = 2 - low[1] / cell, oz = 2 - low[2] / cell, s = 1 / cell
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3, ax = at[a], ay = at[a + 1], az = at[a + 2], bx = at[b] - ax, by = at[b + 1] - ay, bz = at[b + 2] - az, cx = at[c] - ax, cy = at[c + 1] - ay, cz = at[c + 2] - az
    const long = Math.sqrt(Math.max(bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz, (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2)), steps = Math.min(160, Math.ceil(long * s * 1.4) + 1)
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) { const u = i / steps, v = j / steps; full[(((ax + bx * u + cx * v) * s + ox | 0) * ny + ((ay + by * u + cy * v) * s + oy | 0)) * nz + ((az + bz * u + cz * v) * s + oz | 0)] = 1 }
  }
  for (let k = 0; k < many; k++) {
    const nX = way[k * 3], nY = way[k * 3 + 1], nZ = way[k * 3 + 2], x0 = at[k * 3] * s + ox + nX * .9, y0 = at[k * 3 + 1] * s + oy + nY * .9, z0 = at[k * 3 + 2] * s + oz + nZ * .9
    let open = 0, all = 0
    for (const [x, y, z] of WAYS) {
      const dot = x * nX + y * nY + z * nZ
      if (dot < .15) continue
      // Light from above counts more than light from below.
      const weight = dot * (1 + y * .6)
      let free = 1
      all += weight
      for (let r = 2; r <= 7; r++) { const i = x0 + x * r | 0, j = y0 + y * r | 0, l = z0 + z * r | 0; if (i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz) break; if (full[(i * ny + j) * nz + l]) { free = (r - 2) / 9; break } }
      open += weight * free
    }
    out[k] = all ? open / all : 1
  }
  return out
}

const back = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]]
/** Finishes what has been cut: every point where it is while the body stands still, and every corner as dark as it should be. `ground` darkens feet and table legs as well. */
export function finished(f: Tailor, rest: Pose | null, { cell, ground = true }: { cell?: number; ground?: boolean } = {}): Shape {
  const many = f.p.length / 3, position = new Float32Array(many * 3), way = new Float32Array(many * 3), low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  for (let k = 0; k < many; k++) {
    const q = k * 3
    if (rest) { const bone = f.meta[k * 4], p = rest.spot(bone, [f.p[q], f.p[q + 1], f.p[q + 2]]), n = spun(rest.turned(bone), [f.n[q], f.n[q + 1], f.n[q + 2]]); for (let i = 0; i < 3; i++) { position[q + i] = p[i]; way[q + i] = n[i] } }
    else for (let i = 0; i < 3; i++) { position[q + i] = f.p[q + i]; way[q + i] = f.n[q + i] }
    for (let i = 0; i < 3; i++) { const v = position[q + i]; if (v < low[i]) low[i] = v; if (v > high[i]) high[i] = v }
  }
  const span = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) || 1, open = openness(position, way, f.index, low, high, cell ?? span / 24)
  const normal = new Int8Array(many * 4), color = new Uint8Array(many * 4), bind = f.soft.length ? new Uint8Array(many * 4) : null
  for (let k = 0; k < many; k++) {
    for (let i = 0; i < 3; i++) { normal[k * 4 + i] = Math.round(way[k * 3 + i] * 127); color[k * 4 + i] = f.c[k * 3 + i] }
    color[k * 4 + 3] = Math.round(Math.max(.1, Math.min(1, (.2 + .88 * open[k]) * (ground ? Math.min(1, .62 + (position[k * 3 + 1] - low[1]) / span * 1.1) : 1))) * 255)
  }
  if (bind) for (const { from, till, hang } of f.soft) for (let k = from; k < till; k++) {
    const own = hang(f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2])
    if (own) { bind[k * 4] = own[0]; bind[k * 4 + 1] = Math.round(Math.max(0, Math.min(1, own[1])) * 255); bind[k * 4 + 2] = own[2] ?? 0; bind[k * 4 + 3] = Math.min(255 - bind[k * 4 + 1], Math.round(Math.max(0, own[3] ?? 0) * 255)) }
  }
  return { position, normal, color, meta: Uint8Array.from(f.meta), bind, index: Uint32Array.from(f.index), low, high }
}


/** Hands a finished shape to the graphics card. Only bodies need to know about their other bones. */
export function meshOf(scene: Scene, name: string, { position, normal, color, meta, bind, index }: Shape, material: Material, body: boolean): Mesh {
  const engine = scene.getEngine(), mesh = new Mesh(name, scene), small = (data: Uint8Array | Int8Array, kind: string, type: number, normalized: boolean) => mesh.setVerticesBuffer(new VertexBuffer(engine, data, kind, { updatable: false, stride: 4, size: 4, type, normalized, useBytes: true }))
  mesh.setVerticesBuffer(new VertexBuffer(engine, position, 'position', false, undefined, 3))
  small(normal, 'normal', VertexBuffer.BYTE, true); small(color, 'color', VertexBuffer.UNSIGNED_BYTE, true); small(meta, 'meta', VertexBuffer.UNSIGNED_BYTE, false)
  if (body) small(bind ?? new Uint8Array(meta.length), 'bind', VertexBuffer.UNSIGNED_BYTE, false)
  mesh.setIndices(index, position.length / 3)
  mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false
  return mesh
}

/** A posture with two things more for every bone: how large it is, and how brightly its lamps burn. */
export class Body extends Pose {
  readonly scale: Float32Array; readonly live: Float32Array
  constructor(bones: number) { super(bones); this.scale = new Float32Array(bones * 3).fill(1); this.live = new Float32Array(bones).fill(1) }
  size(b: number, x: number, y = x, z = x) { this.scale[b * 3] = x; this.scale[b * 3 + 1] = y; this.scale[b * 3 + 2] = z }
  /** Writes down what the graphics card needs to bring every point from where it was cut to where it is now. */
  write(rest: Pose, out: number[] | Float32Array) {
    for (let b = 0; b < this.bones; b++) {
      const q = times(this.turned(b), back(rest.turned(b))), s = b * 3, from = spun(q, [rest.p[s] * this.scale[s], rest.p[s + 1] * this.scale[s + 1], rest.p[s + 2] * this.scale[s + 2]]), k = b * 12
      out[k] = q[0]; out[k + 1] = q[1]; out[k + 2] = q[2]; out[k + 3] = q[3]
      out[k + 4] = this.p[s] - from[0]; out[k + 5] = this.p[s + 1] - from[1]; out[k + 6] = this.p[s + 2] - from[2]; out[k + 7] = this.live[b]
      out[k + 8] = this.scale[s]; out[k + 9] = this.scale[s + 1]; out[k + 10] = this.scale[s + 2]; out[k + 11] = 0
    }
  }
}
