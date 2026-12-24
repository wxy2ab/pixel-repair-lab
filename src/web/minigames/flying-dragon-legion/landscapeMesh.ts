// Small indexed mesh builder. Surfaces are CCW in the right-handed battlefield.
// Keep the bevels, roof courses, mouldings and trim in one draw per structure.
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Material } from '@babylonjs/core/Materials/material'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'

export type Vec = readonly [x: number, y: number, z: number]
export const TAU = Math.PI * 2
export const saturate = (a: number) => Math.max(0, Math.min(1, a))
export function smooth(low: number, high: number, n: number) {
  const t = saturate((n - low) / (high - low))
  return t * t * (3 - 2 * t)
}
export function mix(a: number, b: number, t: number) {
  return (((a >> 16) * (1 - t) + (b >> 16) * t) << 16) |
    (((a >> 8 & 255) * (1 - t) + (b >> 8 & 255) * t) << 8) |
    ((a & 255) * (1 - t) + (b & 255) * t)
}
export function shade(a: number, factor: number) {
  return (Math.min(255, (a >> 16) * factor) << 16) |
    (Math.min(255, (a >> 8 & 255) * factor) << 8) | Math.min(255, (a & 255) * factor)
}
export function dice(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export class Batch {
  /** Only forts record primitive boundaries, so cut stone and timbers can tumble whole. */
  pieces?: number[]
  joint() {
    if (this.pieces && this.pieces.at(-1) !== this.xyz.length) this.pieces.push(this.xyz.length)
  }
  xyz: number[] = []
  normals: number[] = []
  rgb: number[] = []
  indices: number[] = []
  uv: number[] = []
  vert(x: number, y: number, z: number, color: number, nx = 0, ny = 1, nz = 0, gain = 1) {
    const i = this.xyz.length / 3
    this.xyz.push(x, y, z)
    this.normals.push(nx, ny, nz)
    this.rgb.push((color >> 16 & 255) / 255 * gain, (color >> 8 & 255) / 255 * gain, (color & 255) / 255 * gain, 1)
    return i
  }
  /** Hard edges. Angle these faces outwards even when the top projects over the bottom. */
  face(a: Vec, b: Vec, c: Vec, color: number, d?: Vec, lower = 1, upper = 1) {
    const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2]
    const i = c[0] - a[0], j = c[1] - a[1], k = c[2] - a[2]
    const x = v * k - w * j, y = w * i - u * k, z = u * j - v * i, l = 1 / (Math.hypot(x, y, z) || 1)
    const first = this.vert(...a, color, x * l, y * l, z * l, lower)
    this.vert(...b, color, x * l, y * l, z * l, lower)
    this.vert(...c, color, x * l, y * l, z * l, upper)
    this.indices.push(first, first + 1, first + 2)
    if (d) {
      this.vert(...d, color, x * l, y * l, z * l, upper)
      this.indices.push(first, first + 2, first + 3)
    }
  }
  box(x: number, y: number, z: number, width: number, height: number, depth: number, color: number, yaw = 0) {
    if (this.pieces) this.joint()
    const dx = width * Math.cos(yaw) / 2, dz = width * Math.sin(yaw) / 2
    const sx = -depth * Math.sin(yaw) / 2, sz = depth * Math.cos(yaw) / 2, bottom = y - height / 2, top = y + height / 2
    const a: Vec = [x - dx - sx, bottom, z - dz - sz], b: Vec = [x - dx + sx, bottom, z - dz + sz]
    const c: Vec = [x + dx + sx, bottom, z + dz + sz], d: Vec = [x + dx - sx, bottom, z + dz - sz]
    const e: Vec = [a[0], top, a[2]], f: Vec = [b[0], top, b[2]], g: Vec = [c[0], top, c[2]], h: Vec = [d[0], top, d[2]]
    this.face(e, f, g, color, h)
    this.face(a, d, c, color, b)
    this.face(a, b, f, color, e, .84)
    this.face(b, c, g, color, f, .84)
    this.face(c, d, h, color, g, .84)
    this.face(d, a, e, color, h, .84)
    if (this.pieces) this.joint()
  }
  /** Vertical lathe. Angles decrease so that the top faces the sun. */
  round(x: number, y: number, z: number, lower: number, upper: number, height: number,
    color: number, n = 8, turn = Math.PI / n, cap = true, base = false) {
    if (this.pieces) this.joint()
    let a: Vec = [x + Math.cos(turn) * lower, y, z + Math.sin(turn) * lower]
    let d: Vec = [x + Math.cos(turn) * upper, y + height, z + Math.sin(turn) * upper]
    for (let i = 1; i <= n; i++) {
      const t = turn - i * TAU / n
      const b: Vec = [x + Math.cos(t) * lower, y, z + Math.sin(t) * lower]
      const c: Vec = [x + Math.cos(t) * upper, y + height, z + Math.sin(t) * upper]
      if (lower > 0) this.face(a, b, c, color, upper ? d : undefined, .78)
      else this.face(d, a, c, color)
      if (upper > 0 && cap) this.face(d, c, [x, y + height, z], color)
      if (base && lower > 0) this.face(b, a, [x, y, z], color)
      a = b
      d = c
    }
    if (this.pieces) this.joint()
  }
  beam(a: Vec, b: Vec, r: number, color: number, top = r, n = 5) {
    if (this.pieces) this.joint()
    const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2]
    const length = Math.hypot(u, v, w) || 1, lengthXZ = Math.hypot(u, w)
    const sx = lengthXZ ? w / lengthXZ : 1, sz = lengthXZ ? -u / lengthXZ : 0
    const tx = sz * v / length, ty = (sx * w - sz * u) / length, tz = -sx * v / length
    const point = (p: Vec, radius: number, t: number): Vec => [
      p[0] + (sx * Math.cos(t) + tx * Math.sin(t)) * radius,
      p[1] + ty * Math.sin(t) * radius,
      p[2] + (sz * Math.cos(t) + tz * Math.sin(t)) * radius,
    ]
    let p = point(a, r, 0), q = point(b, top, 0)
    for (let i = 1; i <= n; i++) {
      const x = point(a, r, i * TAU / n), y = point(b, top, i * TAU / n)
      this.face(p, x, y, color, top ? q : undefined)
      if (top) this.face(q, y, b, color)
      this.face(x, p, a, color)
      p = x
      q = y
    }
    if (this.pieces) this.joint()
  }
  mesh(name: string, material: Material, dynamic = false) {
    const mesh = new Mesh(name, material.getScene()), data = new VertexData()
    data.positions = new Float32Array(this.xyz)
    data.normals = new Float32Array(this.normals)
    data.colors = new Float32Array(this.rgb)
    data.indices = this.xyz.length / 3 > 65535 ? new Uint32Array(this.indices) : new Uint16Array(this.indices)
    if (this.uv.length) data.uvs = new Float32Array(this.uv)
    data.applyToMesh(mesh, dynamic)
    mesh.material = material
    mesh.sideOrientation = Material.CounterClockWiseSideOrientation
    mesh.isPickable = false
    mesh.receiveShadows = true
    return mesh
  }
}
