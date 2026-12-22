// Turns the generated Sculta meshes into geometry for the valley: long faces are split, edges softened, and every corner
// learns how sheltered it is, so eaves, steps and foldings come out darker without any texture.
import * as THREE from 'three'
import { STUFF } from './look'

type Piece = { color: number; metal?: boolean; rough?: number; glow?: number; xyz: number[]; faces: number[] }
export type Shapes = Record<string, Record<string, Piece[]>>
export type Paint = Readonly<Record<string, readonly [number, number, number]>>
export type Part = { m: string; j?: readonly string[]; at?: readonly [number, number, number]; r?: number; s?: number | readonly [number, number, number]; tilt?: readonly [number, number]; paint?: Paint }
/** Colours in the model files that a building may change: roof, trim, cloth and so on. Any other colour is named by its hex code. */
export const KEYS = { roof: 0xbd5c40, trim: 0x4f8f8b, cloth: 0xf2e9e4, skin: 0xf2c9a0, hair: 0x6b4630 } as const
/** The last digit of the roughness says what a part is made of. */
const STUFFS: Readonly<Record<number, number>> = { 91: STUFF.thatch, 81: STUFF.tile, 71: STUFF.timber, 61: STUFF.stone, 51: STUFF.plaster, 41: STUFF.cloth, 31: STUFF.glass, 21: STUFF.bark }
const at = (v: number) => Math.round(v * 1000) + 16384, key = (x: number, y: number, z: number) => (at(x) * 32768 + at(y)) * 32768 + at(z)
const RAYS = Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + .5) / 14 * .92, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r] as const })

export class Kit {
  private readonly cache = new Map<string, THREE.BufferGeometry>()
  readonly shapes: Shapes
  /** How many models there are so far: the ones for the isles come a little later. */
  size: number
  constructor(shapes: Shapes) { this.shapes = { ...shapes }; this.size = Object.keys(shapes).length }
  add(more: Shapes) { Object.assign(this.shapes, more); this.size = Object.keys(this.shapes).length }
  has(model: string, joint?: string) { return !!this.shapes[model] && (!joint || !!this.shapes[model][joint]) }

  /** `split` is the longest edge left whole; `ground` counts the floor as something that keeps light away. */
  build(parts: readonly Part[], options: { split?: number; crease?: number; ground?: boolean; shelter?: boolean; key?: string; around?: readonly Part[] } = {}): THREE.BufferGeometry {
    const hit = options.key ? this.cache.get(options.key) : undefined; if (hit) return hit
    const xyz: number[] = [], rgb: number[] = [], kind: number[] = [], piece: number[] = [], plain: number[] = []; let n = 0
    this.gather(parts, options.split ?? .85, (p, color, stuff, glow, id, hex) => { for (let i = 0; i < p.length; i += 3) { xyz.push(p[i], p[i + 1], p[i + 2]); rgb.push(color.r, color.g, color.b); kind.push(stuff, glow); piece.push(id); plain.push(hex) } n += p.length / 3 })
    const faces = n / 3, fn = new Float32Array(faces * 3), corners = new Map<number, number[]>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
    for (let f = 0; f < faces; f++) {
      const i = f * 9; a.set(xyz[i], xyz[i + 1], xyz[i + 2]); b.set(xyz[i + 3], xyz[i + 4], xyz[i + 5]).sub(a); c.set(xyz[i + 6], xyz[i + 7], xyz[i + 8]).sub(a); b.cross(c); fn[f * 3] = b.x; fn[f * 3 + 1] = b.y; fn[f * 3 + 2] = b.z
      for (let k = 0; k < 3; k++) { const id = key(xyz[i + k * 3], xyz[i + k * 3 + 1], xyz[i + k * 3 + 2]), list = corners.get(id); if (list) list.push(f); else corners.set(id, [f]) }
    }
    const limit = Math.cos((options.crease ?? 52) * Math.PI / 180), normal = new Float32Array(n * 3)
    for (let v = 0; v < n; v++) {
      const f = Math.floor(v / 3), len = Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]) || 1; let x = 0, y = 0, z = 0
      for (const g of corners.get(key(xyz[v * 3], xyz[v * 3 + 1], xyz[v * 3 + 2]))!) { if (piece[g * 3] !== piece[v]) continue; const gl = Math.hypot(fn[g * 3], fn[g * 3 + 1], fn[g * 3 + 2]) || 1; if ((fn[f * 3] * fn[g * 3] + fn[f * 3 + 1] * fn[g * 3 + 1] + fn[f * 3 + 2] * fn[g * 3 + 2]) / (len * gl) >= limit) { x += fn[g * 3]; y += fn[g * 3 + 1]; z += fn[g * 3 + 2] } }
      const l = Math.hypot(x, y, z) || 1; normal[v * 3] = x / l; normal[v * 3 + 1] = y / l; normal[v * 3 + 2] = z / l
    }
    const open = options.shelter === false ? null : this.shelter(xyz, normal, options.ground ?? true, options.around)
    // Corners that agree in everything are shared again.
    const seen = new Map<string, number>(), index: number[] = [], P: number[] = [], N: number[] = [], C: number[] = [], K: number[] = [], hexes: number[] = []
    for (let v = 0; v < n; v++) {
      const id = `${key(xyz[v * 3], xyz[v * 3 + 1], xyz[v * 3 + 2])},${Math.round(normal[v * 3] * 40)},${Math.round(normal[v * 3 + 1] * 40)},${Math.round(normal[v * 3 + 2] * 40)},${piece[v]}`; let k = seen.get(id)
      if (k === undefined) { k = P.length / 3; seen.set(id, k); P.push(xyz[v * 3], xyz[v * 3 + 1], xyz[v * 3 + 2]); N.push(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]); C.push(rgb[v * 3], rgb[v * 3 + 1], rgb[v * 3 + 2]); K.push(kind[v * 2], kind[v * 2 + 1], open ? open(v) : 1); hexes.push(plain[v]) }
      index.push(k)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(index); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.hexes = hexes
    if (options.key) this.cache.set(options.key, g)
    return g
  }

  /** The same shape in other colours. Only the colours are new; everything else is shared. */
  painted(from: THREE.BufferGeometry, paint: Paint, key: string): THREE.BufferGeometry {
    const hit = this.cache.get(key); if (hit) return hit
    const g = new THREE.BufferGeometry(), hexes = from.userData.hexes as number[], color = new Float32Array(from.attributes.color.array), c = new THREE.Color(), changes = Object.entries(paint).map(([name, to]) => { c.setRGB(to[0], to[1], to[2], THREE.SRGBColorSpace); return { from: hexOf(name), r: c.r, g: c.g, b: c.b } })
    for (const name of ['position', 'normal', 'kind']) g.setAttribute(name, from.attributes[name]); g.setIndex(from.index)
    for (let i = 0; i < hexes.length; i++) for (const k of changes) if (close(hexes[i], k.from)) { color[i * 3] = k.r; color[i * 3 + 1] = k.g; color[i * 3 + 2] = k.b }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.boundingBox = from.boundingBox; g.boundingSphere = from.boundingSphere; g.userData.hexes = hexes; this.cache.set(key, g); return g
  }

  private gather(parts: readonly Part[], split: number, put: (p: number[], color: THREE.Color, stuff: number, glow: number, id: number, hex: number) => void) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3(), color = new THREE.Color(); let id = 0
    for (const part of parts) {
      const model = this.shapes[part.m]; if (!model) throw Error('Missing model ' + part.m)
      e.set((part.tilt?.[0] ?? 0) * Math.PI / 180, (part.r ?? 0) * Math.PI / 180, (part.tilt?.[1] ?? 0) * Math.PI / 180, 'YXZ'); const size = part.s ?? 1; if (typeof size === 'number') s.setScalar(size); else s.set(size[0], size[1], size[2])
      m.compose(new THREE.Vector3(...(part.at ?? [0, 0, 0])), q.setFromEuler(e), s); const flip = m.determinant() < 0
      for (const [joint, pieces] of Object.entries(model)) {
        if (part.j && !part.j.includes(joint)) continue
        for (const p of pieces) {
          id++; color.setHex(p.color)
          for (const [name, to] of Object.entries(part.paint ?? {})) { if (close(p.color, hexOf(name))) color.setRGB(to[0], to[1], to[2], THREE.SRGBColorSpace) }
          const pts: number[] = []; for (let i = 0; i < p.xyz.length; i += 3) { v.set(p.xyz[i], p.xyz[i + 1], p.xyz[i + 2]).applyMatrix4(m); pts.push(v.x, v.y, v.z) }
          const out: number[] = [], stuff = STUFFS[Math.round((p.rough ?? 0) * 100)] ?? STUFF.plain, glow = (p.glow ?? 0) > .05 ? 1 : 0
          for (let f = 0; f < p.faces.length; f += 3) { const [i, j, k] = [p.faces[f], p.faces[f + (flip ? 2 : 1)], p.faces[f + (flip ? 1 : 2)]].map(t => t * 3); cut(out, [pts[i], pts[i + 1], pts[i + 2]], [pts[j], pts[j + 1], pts[j + 2]], [pts[k], pts[k + 1], pts[k + 2]], split * split, 0) }
          put(out, color, stuff, glow, id, p.color)
        }
      }
    }
  }

  /** Coarse blocks around every surface, then a few rays per corner that count how many of them leave freely. */
  private shelter(xyz: number[], normal: Float32Array, ground: boolean, around?: readonly Part[]) {
    let points = xyz; if (around) { points = [...xyz]; this.gather(around, .85, p => { for (const v of p) points.push(v) }) }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < points.length; i++) { const k = i % 3; if (points[i] < lo[k]) lo[k] = points[i]; if (points[i] > hi[k]) hi[k] = points[i] }
    const size = Math.max(.05, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 40), dim = lo.map((v, k) => Math.ceil((hi[k] - v) / size) + 1), solid = new Uint8Array(dim[0] * dim[1] * dim[2])
    const cell = (x: number, y: number, z: number) => { const i = Math.floor((x - lo[0]) / size), j = Math.floor((y - lo[1]) / size), k = Math.floor((z - lo[2]) / size); return i < 0 || j < 0 || k < 0 || i >= dim[0] || j >= dim[1] || k >= dim[2] ? -1 : (k * dim[1] + j) * dim[0] + i }
    for (let t = 0; t < points.length; t += 9) {
      const ux = points[t + 3] - points[t], uy = points[t + 4] - points[t + 1], uz = points[t + 5] - points[t + 2], vx = points[t + 6] - points[t], vy = points[t + 7] - points[t + 1], vz = points[t + 8] - points[t + 2], steps = Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / size * 1.4) + 1
      for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) { const a = i / steps, b = j / steps, k = cell(points[t] + ux * a + vx * b, points[t + 1] + uy * a + vy * b, points[t + 2] + uz * a + vz * b); if (k >= 0) solid[k] = 1 }
    }
    const known = new Map<string, number>(), floor = ground ? lo[1] : -1e9
    return (v: number) => {
      const x = xyz[v * 3], y = xyz[v * 3 + 1], z = xyz[v * 3 + 2], nx = normal[v * 3], ny = normal[v * 3 + 1], nz = normal[v * 3 + 2], id = `${key(x, y, z)},${Math.round(nx * 6)},${Math.round(ny * 6)},${Math.round(nz * 6)}`, hit = known.get(id); if (hit !== undefined) return hit
      // A frame around the normal; the rays were laid out around the y axis.
      const sx = Math.abs(ny) > .9 ? 1 : 0, sy = sx ? 0 : 1, tx = sy * nz - 0 * ny, ty = 0 * nx - sx * nz, tz = sx * ny - sy * nx, tl = Math.hypot(tx, ty, tz) || 1, ax = tx / tl, ay = ty / tl, az = tz / tl, bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax; let sum = 0, all = 0
      for (const [r, up, t] of RAYS) {
        const dx = ax * r + nx * up + bx * t, dy = ay * r + ny * up + by * t, dz = az * r + nz * up + bz * t; let free = 1
        for (let s = 1.9; s < 9; s += 1.15) { const d = s * size, py = y + dy * d; if (py < floor) { free = Math.min(1, .35 + s * .06); break } const k = cell(x + dx * d, py, z + dz * d); if (k >= 0 && solid[k]) { free = Math.min(1, (s - 1.9) * .11); break } }
        sum += free * up; all += up
      }
      const v01 = Math.max(.12, Math.min(1, .1 + sum / all * 1.05)); known.set(id, v01); return v01
    }
  }
  dispose() { for (const g of this.cache.values()) g.dispose(); this.cache.clear() }
}
const hexOf = (name: string) => KEYS[name as keyof typeof KEYS] ?? parseInt(name, 16)
const close = (a: number, b: number) => Math.abs((a >> 16) - (b >> 16)) < 4 && Math.abs((a >> 8 & 255) - (b >> 8 & 255)) < 4 && Math.abs((a & 255) - (b & 255)) < 4
type P3 = [number, number, number]
const half = (a: P3, b: P3): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], far = (a: P3, b: P3) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
function cut(out: number[], a: P3, b: P3, c: P3, limit: number, depth: number) {
  const ab = far(a, b), bc = far(b, c), ca = far(c, a), most = Math.max(ab, bc, ca)
  if (most <= limit || depth > 6) { out.push(...a, ...b, ...c); return }
  if (most === ab) { const m = half(a, b); cut(out, a, m, c, limit, depth + 1); cut(out, m, b, c, limit, depth + 1) }
  else if (most === bc) { const m = half(b, c); cut(out, b, m, a, limit, depth + 1); cut(out, m, c, a, limit, depth + 1) }
  else { const m = half(c, a); cut(out, c, m, b, limit, depth + 1); cut(out, m, a, b, limit, depth + 1) }
}
