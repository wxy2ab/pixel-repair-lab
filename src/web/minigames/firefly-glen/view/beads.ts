// Strings of little lights along the eaves of houses that have been done up. Where they hang is read off the roof itself.
import * as THREE from 'three'
import type { XZ } from '../world'
import { loose } from './loose'
import type { Look } from './look'
import { fromPlot } from './pieces'
import type { Plot } from '../world'

type Dot = readonly [x: number, z: number, y: number]
/** The outline of some points seen from above, once round. */
function hull(points: Dot[]): Dot[] {
  const p = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), out: Dot[] = [], turn = (a: Dot, b: Dot, c: Dot) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  for (const list of [p, [...p].reverse()]) { const from = out.length; for (const q of list) { while (out.length > from + 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 1e-6) out.pop(); out.push(q) } out.pop() }
  return out
}
const spread = (h: readonly Dot[]) => { let sum = 0; for (const [i, a] of h.entries()) { const b = h[(i + 1) % h.length]; sum += a[0] * b[1] - b[0] * a[1] } return Math.abs(sum) / 2 }
/** The eaves of a building, the widest first: wherever thatch or tiles reach out furthest. */
export function eaves(shapes: readonly (THREE.BufferGeometry | undefined)[], most: number): Dot[][] {
  const bands = new Map<number, Dot[]>(), STEP = .25
  for (const g of shapes) { if (!g) continue; const p = g.attributes.position, k = g.attributes.kind; for (let i = 0; i < p.count; i++) { const stuff = Math.round(k.getX(i)); if (stuff !== 1 && stuff !== 2) continue; const y = p.getY(i), n = Math.floor(y / STEP); let list = bands.get(n); if (!list) bands.set(n, list = []); list.push([p.getX(i), p.getZ(i), y]) } }
  const rows = [...bands.keys()].sort((a, b) => a - b).map(n => { const h = hull([...bands.get(n)!, ...bands.get(n + 1) ?? []].slice()); return { y: n * STEP, h, wide: spread(h) } }).filter(r => r.wide > 1.4), out: typeof rows = []
  const widest = Math.max(0, ...rows.map(r => r.wide))
  // Storey by storey: a row counts if none within reach is wider.
  for (const r of [...rows].sort((a, b) => b.wide - a.wide || a.y - b.y)) { if (out.length >= most || r.wide < widest * .2) break; if (out.every(o => Math.abs(o.y - r.y) > 1.7) && rows.every(o => Math.abs(o.y - r.y) > .8 || o.wide <= r.wide * 1.02)) out.push(r) }
  return out.map(r => r.h)
}

const WARM = [1.5, .86, .32], ROSE = [1.45, .5, .56], MINT = [.42, 1.2, .92], SKY = [.5, .84, 1.5], LILAC = [1.02, .6, 1.5]
/** Every main building has a light of its own. */
const OWN: Readonly<Record<string, readonly number[]>> = { shrine: MINT, healtree: [.7, 1.35, .5], temple: ROSE, beacon: SKY, dome: LILAC }
type House = { plot: Plot; y: number; shapes: readonly (THREE.BufferGeometry | undefined)[]; /** 0 to 3: none, one string, coloured lights, strings on every roof. */ much: number }
export class Beads {
  readonly mesh: THREE.Mesh; private readonly lists = new Map<string, { at: number[]; hue: number[] }>(); private stale = false
  constructor(look: Look, private readonly o: { direct: boolean; rich: number }) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0
    this.mesh = new THREE.Mesh(g, loose(look, { direct: o.direct,
      vertex: 'attribute vec4 at; attribute vec3 hue; varying vec2 vP; varying vec3 vHue; varying float vLit; void main() { vP = position.xy; vHue = hue; float off = overRoom(at.xyz); vec4 mv = viewMatrix * vec4(at.xyz, 1.); float far = -mv.z; vLit = .5 + .5 * pow(.5 + .5 * sin(uTime * 1.5 - at.w * .5), 2.) + .5 * step(.94, fract(at.w * .618 + floor(uTime * 1.6) * .37)); float size = max(.12, far * .00165), wide = size / .12, k = mod(at.w, 4.), stay = k < .5 ? 1. : k > 1.5 && k < 2.5 ? smoothstep(3.1, 2.4, wide) : smoothstep(1.7, 1.3, wide); vLit *= pow(wide, -.55); mv.xy += position.xy * size * (1. - off) * stay; mv.z += .16; gl_Position = projectionMatrix * mv; }',
      fragment: 'varying vec2 vP; varying vec3 vHue; varying float vLit; void main() { float d = dot(vP, vP); if (d > 1.) discard; float body = smoothstep(.2, .06, d), glow = pow(1. - d, 3.); show((vHue * (body * mix(.55, 2.1, uNight) + glow * (.06 + .5 * uNight)) + body * body * .35 * uNight) * vLit, body * .55 * (1. - uNight)); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
  }
  hang(id: string, h: House | null) {
    if (!h || h.much < 1) { if (this.lists.delete(id)) this.stale = true; return }
    const at: number[] = [], hue: number[] = [], own = OWN[id], gap = (h.much > 1 ? .4 : .52) / Math.max(.4, Math.min(1, this.o.rich)); let n = id.length * 7
    for (const line of eaves(h.shapes, h.much > 2 ? 4 : 1)) for (const [i, a] of line.entries()) {
      const b = line[(i + 1) % line.length], dx = b[0] - a[0], dz = b[1] - a[1], long = Math.hypot(dx, dz), steps = Math.round(long / gap); if (!steps) continue
      for (let k = 0; k < steps; k++) { const t = k / steps, sag = Math.sin(t * Math.PI) * Math.min(.22, long * .035), p: XZ = fromPlot(h.plot, a[0] + dx * t + dz / long * .05, a[1] + dz * t - dx / long * .05); at.push(p.x, h.y + a[2] + (b[2] - a[2]) * t - .07 - sag, p.z, n); hue.push(...(own ?? (h.much > 1 ? [WARM, WARM, ROSE, WARM, MINT][n % 5] : WARM))); n++ }
    }
    this.lists.set(id, { at, hue }); this.stale = true
  }
  update() {
    if (!this.stale) return; this.stale = false; const all = [...this.lists.values()], old = this.mesh.geometry as THREE.InstancedBufferGeometry, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', old.attributes.position); g.setIndex(old.index)
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(l => l.at)), 4)); g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(l => l.hue)), 3)); g.instanceCount = g.attributes.at.count; old.dispose(); this.mesh.geometry = g; this.mesh.visible = g.instanceCount > 0
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
