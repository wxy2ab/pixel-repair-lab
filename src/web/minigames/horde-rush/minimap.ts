// The whole field at a glance: red where the horde runs, blue where the defenders are, brighter the thicker they stand.
import { ACE_PLANS } from './aces'
import type { Battle } from './engine'
import { PALETTES, type Land } from './land'
import { clamp } from './rng'
import { COMMAND_PLANS, STANCE_PLANS } from './tactics'
import { isTower, planOf } from './tech'

/** Pixels to a metre. */
const K = 2
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const RED = [255, 74, 66], BLUE = [66, 170, 255]

export class MiniMap {
  private ctx: CanvasRenderingContext2D | null
  private base: Uint8ClampedArray
  private image: ImageData | null
  private red: Float32Array
  private blue: Float32Array
  constructor(readonly canvas: HTMLCanvasElement, private battle: Battle, land: Land) {
    const { w, h, biome } = battle.map, p = PALETTES[biome], W = canvas.width = w * K, H = canvas.height = h * K
    this.ctx = canvas.getContext('2d')
    this.base = new Uint8ClampedArray(W * H * 4)
    this.red = new Float32Array(w * h)
    this.blue = new Float32Array(w * h)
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
    const { ctx, image, battle: b, red, blue } = this
    if (!ctx || !image) return
    const { w, h, core } = b.map, c = b.crowd, W = w * K, d = image.data
    red.fill(0); blue.fill(0)
    for (let i = 0; i < c.n; i++) {
      if (!c.alive[i] || b.solo(i)) continue
      const cell = clamp(c.z[i] | 0, 0, h - 1) * w + clamp(c.x[i] | 0, 0, w - 1), heat = c.layer[i] & 1 ? blue : red, k = c.big[i] ? 2.5 : 1
      heat[cell] += k
      if (c.big[i]) for (const o of [1, -1, w, -w]) if (heat[cell + o] !== undefined) heat[cell + o] += 1.4
    }
    d.set(this.base)
    for (let cell = 0; cell < red.length; cell++) {
      const r = red[cell], u = blue[cell]
      if (!r && !u) continue
      const tint = r >= u ? RED : BLUE, a = Math.min(1, .55 + .16 * Math.max(r, u)), x = cell % w * K, z = Math.floor(cell / w) * K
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
      ctx.fillStyle = isTower(o.kind) ? '#ffe08a' : planOf(o.kind).tint
      ctx.fillRect((o.x * K) - s + 1, (o.z * K) - s + 1, s * 2 - 2, s * 2 - 2)
    }
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    for (const o of b.walls) { ctx.beginPath(); ctx.moveTo((o.x - o.c) * K, (o.z - o.s) * K); ctx.lineTo((o.x + o.c) * K, (o.z + o.s) * K); ctx.stroke() }
    ctx.fillStyle = '#ff8f5a'
    for (const m of b.mines) { ctx.beginPath(); ctx.arc(m.x * K, m.z * K, 2.4, 0, 7); ctx.fill() }
    const dot = (x: number, z: number, r: number, fill: string) => { ctx.beginPath(); ctx.arc(x * K, z * K, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = '#0b1424'; ctx.lineWidth = 1.6; ctx.stroke() }
    dot(core.x, core.z, 6.5, b.core.hp / b.core.max > .3 ? '#5be0ff' : '#ff6a6a')
    for (const o of b.buildings) if (o.flag) dot(o.flag.x, o.flag.z, 3.4, STANCE_PLANS[b.stanceOf(o)].tint)
    for (const p of b.pits) { ctx.beginPath(); ctx.arc(p.x * K, p.z * K, 2.6 * K, 0, 7); ctx.fillStyle = p.open ? '#1a1018' : '#1a101870'; ctx.fill(); ctx.strokeStyle = ACE_PLANS.sapper.tint; ctx.lineWidth = 1.6; ctx.stroke() }
    for (const a of b.aces) if (a.i >= 0) dot(c.x[a.i], c.z[a.i], 3.6, ACE_PLANS[a.kind].tint)
    if (b.hero.i >= 0) dot(c.x[b.hero.i], c.z[b.hero.i], 4.4, '#ffe27a')
    if (b.focus) { ctx.beginPath(); ctx.arc(b.focus.x * K, b.focus.z * K, b.focus.r * K, 0, 7); ctx.strokeStyle = COMMAND_PLANS.focus.tint; ctx.lineWidth = 2.5; ctx.stroke() }
    // A raid flashes where it will come in, and a dotted line shows a way nobody has seen the horde take before.
    for (const r of b.raids) if (performance.now() % 500 < 330) {
      const g = b.door(r.gate), way = b.way(r.gate)
      if (r.gate >= b.map.gates.length) for (let i = 8; i < way.n - 6; i += 6) { ctx.beginPath(); ctx.arc(way.x[i] * K, way.z[i] * K, 2.6, 0, 7); ctx.fillStyle = '#ff5b4a'; ctx.fill() }
      dot(clamp(g.x, 5, w - 5), clamp(g.z, 5, h - 5), 8, '#ff3b3b')
    }
    ctx.strokeStyle = '#ffffffd0'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    frame.forEach((p, i) => (i ? ctx.lineTo(p.x * K, p.z * K) : ctx.moveTo(p.x * K, p.z * K)))
    ctx.closePath()
    ctx.stroke()
  }
}
