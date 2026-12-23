// Bodies, veils, wings and petals are all sheets: a grid of corners that a formula bends into shape. `part` tells the shader
// what a corner belongs to and where on it it lies.
import * as THREE from 'three'
import { stepped } from './far'

export type V3 = readonly [number, number, number]
export type Four = readonly [number, number, number, number]
export class Sheets {
  private readonly xyz: number[] = []; private readonly part: number[] = []; private readonly lists: [number[], number[], number[]] = [[], [], []]
  private get n() { return this.xyz.length / 3 }
  /** A sheet of `cols` by `rows`; `wrap` closes it to a tube. */
  sheet(cols: number, rows: number, at: (u: number, v: number) => V3, part: (u: number, v: number, p: V3) => Four, wrap = false, flip = false) {
    const from = this.n, wide = wrap ? cols : cols + 1
    for (let r = 0; r <= rows; r++) for (let c = 0; c < wide; c++) { const u = c / cols, v = r / rows, p = at(u, v); this.xyz.push(...p); this.part.push(...part(u, v, p)) }
    // From far away every second or every fourth row does as well. A tube keeps at least four sides.
    for (const [s, list] of this.lists.entries()) {
      const pick = (n: number, by: number) => { const l: number[] = []; for (let i = 0; i < n; i += by) l.push(i); return [...l, n] }, C = pick(cols, Math.max(1, wrap ? Math.min(1 << s, Math.floor(cols / 4)) : 1 << s)), R = pick(rows, 1 << s)
      for (let i = 1; i < R.length; i++) for (let k = 1; k < C.length; k++) { const top = from + R[i - 1] * wide, low = from + R[i] * wide, a = top + C[k - 1], b = top + C[k] % wide, d = low + C[k - 1], e = low + C[k] % wide; if (flip) list.push(a, b, d, b, e, d); else list.push(a, d, b, b, d, e) }
    }
  }
  /** A round body along a line in the x-y plane: place and thickness, given at a few spots. `flat` makes it narrower than it is tall. */
  tube(sides: number, rows: number, line: readonly (readonly [number, number, number])[], part: (u: number, v: number, p: V3) => Four, flat = 1) {
    const last = line.length - 1, at = (t: number, k: number) => { const f = Math.max(0, Math.min(last - 1e-6, t * last)), i = Math.floor(f), g = f - i, a = line[Math.max(0, i - 1)][k], b = line[i][k], c = line[i + 1][k], d = line[Math.min(last, i + 2)][k]; return b + .5 * g * (c - a + g * (2 * a - 5 * b + 4 * c - d + g * (3 * (b - c) + d - a))) }
    this.sheet(sides, rows, (u, v) => { const x = at(v, 0), y = at(v, 1), r = Math.max(.002, at(v, 2)), dx = at(Math.min(1, v + .01), 0) - at(Math.max(0, v - .01), 0), dy = at(Math.min(1, v + .01), 1) - at(Math.max(0, v - .01), 1), l = Math.hypot(dx, dy) || 1, a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [x - dy / l * c * r, y + dx / l * c * r, s * r * flat] }, part, true)
  }
  /** Loose triangles with sharp folds between them, the way paper is folded. */
  fold(corners: readonly (readonly [V3, V3, V3])[], part: (p: V3, face: number) => Four) { for (const [f, tri] of corners.entries()) for (const p of tri) { for (const l of this.lists) l.push(this.n); this.xyz.push(...p); this.part.push(...part(p, f)) } }
  /** `cells`: about how far the corners of the two coarser versions lie apart. */
  build(cells: readonly [number, number] = [.12, .26]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.part, 4)); g.setIndex(this.lists[0]); g.computeVertexNormals(); return stepped(g, this.lists, cells) }
}
/** Numbers of its own for every copy of a shape. */
export const each = (g: THREE.BufferGeometry, name: string, size: number, most: number, moves = false) => { const v = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); if (moves) v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, v); return v }
