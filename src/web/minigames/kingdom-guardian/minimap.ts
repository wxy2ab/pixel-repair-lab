// The whole field at a glance: rust where the horde runs, blue where the kingdom's soldiers are, brighter the thicker they stand, pale
// where they are shut in, and the manoeuvres under way.
import type { Battle } from './engine'
import { type Lay, PALETTES } from './lay'
import { JAMMED } from './maneuvers'
import { clamp } from './rng'
import { COMMAND_PLANS, STANCE_PLANS } from './tactics'
import { isTower, planOf } from './tech'

/** Pixels to a metre. */
const K = 2
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const RED = [214, 92, 58], BLUE = [104, 152, 240], PALE = [150, 134, 124]
/** From this on somebody is so hemmed in that he reaches nobody, as in the bar at the top. */

export class MiniMap {
  private ctx: CanvasRenderingContext2D | null
  private base: Uint8ClampedArray
  private image: ImageData | null
  private red: Float32Array
  private blue: Float32Array
  private pale: Float32Array
  constructor(readonly canvas: HTMLCanvasElement, private battle: Battle, land: Lay) {
    const { w, h, biome } = battle.map, p = PALETTES[biome], W = canvas.width = w * K, H = canvas.height = h * K
    this.ctx = canvas.getContext('2d')
    this.base = new Uint8ClampedArray(W * H * 4)
    this.red = new Float32Array(w * h)
    this.blue = new Float32Array(w * h)
    this.pale = new Float32Array(w * h)
    const grass = hex(p.grass), dry = hex(p.dry), water = hex(p.water), wood = hex(p.shade), rock = hex(p.rock)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i + .5) / K, z = (j + .5) / K, c = land.lakeAt(x, z) < 0 ? water : land.ridgeAt(x, z) < 0 ? rock : land.woodAt(x, z) < 0 ? wood : null
      const o = (j * W + i) * 4, dim = c ? .62 : .5, t = ((i >> 3) + (j >> 3)) & 1 ? .5 : .42
      for (let k = 0; k < 3; k++) this.base[o + k] = (c ? c[k] : grass[k] * (1 - t) + dry[k] * t) * dim
      this.base[o + 3] = 255
    }
    // The road the horde takes before anything is built.
    for (const r of battle.map.roads) for (let n = 2; n < r.n; n++) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
      const i = Math.round(r.x[n] * K) + a, j = Math.round(r.z[n] * K) + b
      if (a * a + b * b > 9 || i < 0 || j < 0 || i >= W || j >= H) continue
      const o = (j * W + i) * 4, d = hex(p.dirt)
      for (let k = 0; k < 3; k++) this.base[o + k] = d[k] * .66
    }
    this.image = this.ctx?.createImageData(W, H) ?? null
  }

  /** `frame` is the outline of what the camera shows, in metres. */
  draw(frame: { x: number; z: number }[]) {
    const { ctx, image, battle: b, red, blue, pale } = this
    if (!ctx || !image) return
    const { w, h, core } = b.map, c = b.crowd, W = w * K, d = image.data
    red.fill(0); blue.fill(0); pale.fill(0)
    for (let i = 0; i < c.n; i++) {
      if (!c.alive[i] || i === b.hero.i) continue
      const cell = clamp(c.z[i] | 0, 0, h - 1) * w + clamp(c.x[i] | 0, 0, w - 1), heat = c.layer[i] & 1 ? blue : red, k = c.big[i] ? 2.5 : 1
      heat[cell] += k
      if (heat === red && c.jam[i] > JAMMED) pale[cell] += k
      if (c.big[i]) for (const o of [1, -1, w, -w]) if (heat[cell + o] !== undefined) heat[cell + o] += 1.4
    }
    d.set(this.base)
    for (let cell = 0; cell < red.length; cell++) {
      const r = red[cell], u = blue[cell]
      if (!r && !u) continue
      const tint = r >= u ? pale[cell] * 2 > r ? PALE : RED : BLUE, a = Math.min(1, .55 + .16 * Math.max(r, u)), x = cell % w * K, z = Math.floor(cell / w) * K
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        const o = ((z + j) * W + x + i) * 4
        for (let k = 0; k < 3; k++) d[o + k] += (tint[k] - d[o + k]) * a
      }
    }
    ctx.putImageData(image, 0, 0)
    for (const o of b.buildings) {
      const s = o.half * K
      ctx.fillStyle = '#0b1424'
      ctx.fillRect((o.x * K) - s, (o.z * K) - s, s * 2, s * 2)
      ctx.fillStyle = isTower(o.kind) ? '#e8c873' : planOf(o.kind).tint
      ctx.fillRect((o.x * K) - s + 1, (o.z * K) - s + 1, s * 2 - 2, s * 2 - 2)
    }
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    for (const o of b.walls) { ctx.beginPath(); ctx.moveTo((o.x - o.c) * K, (o.z - o.s) * K); ctx.lineTo((o.x + o.c) * K, (o.z + o.s) * K); ctx.stroke() }
    ctx.fillStyle = '#e0915c'
    for (const m of b.mines) { ctx.beginPath(); ctx.arc(m.x * K, m.z * K, 2.4, 0, 7); ctx.fill() }
    const dot = (x: number, z: number, r: number, fill: string) => { ctx.beginPath(); ctx.arc(x * K, z * K, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = '#0b1424'; ctx.lineWidth = 1.6; ctx.stroke() }
    dot(core.x, core.z, 6.5, b.core.hp / b.core.max > .3 ? '#8fd6f0' : '#e2664f')
    for (const o of b.buildings) if (o.flag) dot(o.flag.x, o.flag.z, 3.4, STANCE_PLANS[b.stanceOf(o)].tint)
    if (b.hero.i >= 0) dot(c.x[b.hero.i], c.z[b.hero.i], 4.4, '#f0d078')
    for (const f of b.feats) {
      if (!f.side) continue
      const tint = COMMAND_PLANS[f.kind].tint, r = Math.max(4, f.r || 5) * K, x = (f.phase ? f.cx || f.x : f.x) * K, z = (f.phase ? f.cz || f.z : f.z) * K
      ctx.strokeStyle = tint; ctx.lineWidth = 2.4; ctx.beginPath()
      if (f.kind === 'wedge') { const bx = x - f.dx * r * 1.6, bz = z - f.dz * r * 1.6; ctx.moveTo(bx + f.dz * r * .7, bz - f.dx * r * .7); ctx.lineTo(x, z); ctx.lineTo(bx - f.dz * r * .7, bz + f.dx * r * .7) }
      else if (f.kind === 'snake') ctx.arc(x, z, r, 0, f.phase ? 7 : 4.6)
      else { const a = Math.atan2(f.dz, f.dx); if (f.kind === 'moon') ctx.arc(x, z, r, a - 1.5, a + 1.5); else { ctx.moveTo(x + Math.cos(a - .7) * r * 1.5, z + Math.sin(a - .7) * r * 1.5); ctx.lineTo(x, z); ctx.lineTo(x + Math.cos(a + .7) * r * 1.5, z + Math.sin(a + .7) * r * 1.5) } }
      ctx.stroke()
    }
    if (b.focus) { ctx.beginPath(); ctx.arc(b.focus.x * K, b.focus.z * K, b.focus.r * K, 0, 7); ctx.strokeStyle = COMMAND_PLANS.focus.tint; ctx.lineWidth = 2.5; ctx.stroke() }
    // A raid flashes where it will come in, and a dotted line shows a way nobody has seen the horde take before.
    for (const r of b.raids) if (performance.now() % 500 < 330) {
      const g = b.door(r.gate), way = b.way(r.gate)
      if (r.gate >= b.map.gates.length) for (let i = 8; i < way.n - 6; i += 6) { ctx.beginPath(); ctx.arc(way.x[i] * K, way.z[i] * K, 2.6, 0, 7); ctx.fillStyle = '#e2664f'; ctx.fill() }
      dot(clamp(g.x, 5, w - 5), clamp(g.z, 5, h - 5), 8, '#e2664f')
    }
    ctx.strokeStyle = '#ffffffd0'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    frame.forEach((p, i) => (i ? ctx.lineTo(p.x * K, p.z * K) : ctx.moveTo(p.x * K, p.z * K)))
    ctx.closePath()
    ctx.stroke()
  }
}
