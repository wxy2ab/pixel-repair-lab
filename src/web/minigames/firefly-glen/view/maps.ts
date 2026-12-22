// Pictures of the valley seen from straight above that the shaders look things up in: shelter and height of the ground,
// roads and tilled land, and the pools of light around lamps. All of them are plain arrays filled here.
import * as THREE from 'three'
import { approach, BOX, BRIDGES, brookGap, FIELDS, groundY, mix, PLOTS, riverGap, roadLine, ROADS, SQUARE, TREE, WELL, type WorkId, type XZ } from '../world'
import { HEIGHT } from './look'

const WIDE = BOX.x1 - BOX.x0, DEEP = BOX.z1 - BOX.z0
export type Lamp = { x: number; z: number; r: number; color: readonly [number, number, number]; power: number }
export type Shade = { x: number; z: number; w: number; d: number; turn: number; dark: number; soft: number }

/** Heights on a half-metre grid; the exact function is too slow to ask for every blade of grass. */
export class Relief {
  readonly nx = WIDE * 2 + 1; readonly nz = DEEP * 2 + 1
  readonly y = new Float32Array(this.nx * this.nz)
  constructor() { for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.y[j * this.nx + i] = groundY(BOX.x0 + i / 2, BOX.z0 + j / 2) }
  at(x: number, z: number) {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - BOX.x0) * 2)), v = Math.max(0, Math.min(this.nz - 1.001, (z - BOX.z0) * 2)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * this.nx + i
    return mix(mix(this.y[k], this.y[k + 1], a), mix(this.y[k + this.nx], this.y[k + this.nx + 1], a), b)
  }
  slope(x: number, z: number) { const e = .35; return new THREE.Vector3(this.at(x - e, z) - this.at(x + e, z), 2 * e, this.at(x, z - e) - this.at(x, z + e)).normalize() }
}

class Chart {
  readonly data: Uint8Array<ArrayBuffer>; readonly texture: THREE.DataTexture; readonly sx: number; readonly sz: number
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint8Array(w * h * 4); this.sx = w / WIDE; this.sz = h / DEEP
    this.texture = new THREE.DataTexture(this.data, w, h); this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter; this.texture.needsUpdate = true
  }
  /** Visits every cell within `r` metres of a point with its place in metres. */
  around(x: number, z: number, rx: number, rz: number, visit: (k: number, x: number, z: number) => void) {
    const i0 = Math.max(0, Math.floor((x - rx - BOX.x0) * this.sx)), i1 = Math.min(this.w - 1, Math.ceil((x + rx - BOX.x0) * this.sx)), j0 = Math.max(0, Math.floor((z - rz - BOX.z0) * this.sz)), j1 = Math.min(this.h - 1, Math.ceil((z + rz - BOX.z0) * this.sz))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit((j * this.w + i) * 4, BOX.x0 + (i + .5) / this.sx, BOX.z0 + (j + .5) / this.sz)
  }
}

/** Red: how open the ground is. Green: its height. Blue: how deep in the woods. */
export class ShelterMap extends Chart {
  private readonly open: Float32Array
  constructor(relief: Relief) {
    super(544, 400); this.open = new Float32Array(this.w * this.h)
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const y = relief.at(BOX.x0 + (i + .5) / this.sx, BOX.z0 + (j + .5) / this.sz), k = (j * this.w + i) * 4
      this.data[k + 1] = Math.max(0, Math.min(255, (y - HEIGHT.from) / HEIGHT.span * 255)); this.data[k + 3] = 255
    }
  }
  paint(shades: readonly Shade[], trees: readonly (XZ & { r: number })[]) {
    this.open.fill(1)
    for (let k = 2; k < this.data.length; k += 4) this.data[k] = 0
    for (const s of shades) {
      const a = s.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), reach = Math.hypot(s.w, s.d) / 2 + s.soft * 2.4
      this.around(s.x, s.z, reach, reach, (k, x, z) => {
        const dx = x - s.x, dz = z - s.z, u = Math.abs(dx * c - dz * n) - s.w / 2, v = Math.abs(dx * n + dz * c) - s.d / 2, d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0)
        this.open[k >> 2] *= 1 - s.dark * Math.min(1, Math.exp(-Math.max(0, d) / s.soft))
      })
    }
    for (const t of trees) this.around(t.x, t.z, t.r * 2.2, t.r * 2.2, (k, x, z) => {
      const d = Math.hypot(x - t.x, z - t.z) / t.r; this.open[k >> 2] *= 1 - .4 * Math.exp(-d * d * 1.6); this.data[k + 2] = Math.min(255, this.data[k + 2] + 120 * Math.exp(-d * d * .8))
    })
    for (let i = 0; i < this.open.length; i++) this.data[i * 4] = Math.max(0, Math.min(255, this.open[i] * 255))
    this.texture.needsUpdate = true
  }
}

/** Red: trodden paths. Green: paving. Blue: tilled land. */
export class RoadMap extends Chart {
  constructor() { super(1088, 800); this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.texture.generateMipmaps = true }
  private stroke(line: readonly XZ[], wide: number, channel: number, strength: number, soft = .32) {
    const reach = wide / 2 + soft
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz || 1
      this.around((a.x + b.x) / 2, (a.z + b.z) / 2, Math.abs(dx) / 2 + reach, Math.abs(dz) / 2 + reach, (k, x, z) => {
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - wide / 2
        const v = strength * 255 * Math.max(0, Math.min(1, .5 - d / soft)); if (v > this.data[k + channel]) this.data[k + channel] = v
      })
    }
  }
  /** `done` tells what has been built; the square is paved once the town has grown enough. */
  paint(done: (work: WorkId) => boolean, built: (plot: string) => boolean, paved: number) {
    this.data.fill(0)
    for (let k = 3; k < this.data.length; k += 4) this.data[k] = 255
    for (const road of ROADS) {
      if (road.plot && !done(road.plot)) continue
      const line = roadLine(road); this.stroke(line, road.wide, 0, 1)
      if (paved > 0 && ['plaza', 'square', 'west', 'north', 'corner', 'east', 'bridgeE', 'bridgeW', 'stair', 'south'].filter(n => n === road.a || n === road.b).length > 1) this.stroke(line, road.wide - .3, 1, paved)
    }
    this.stroke([SQUARE, { x: SQUARE.x + .01, z: SQUARE.z }], SQUARE.r * 2, 0, 1); this.stroke([SQUARE, { x: SQUARE.x + .01, z: SQUARE.z }], SQUARE.r * 2 - .4, 1, .75 + paved * .25)
    for (const p of PLOTS) if (built(p.id)) { this.stroke(approach(p), .8, 0, .9); if (p.work !== 'dock' && p.work !== 'market') this.stroke([p, { x: p.x + .01, z: p.z }], Math.max(p.w, p.d) * 1.12, 0, .62, 1.1) }
    this.stroke([{ x: 20.2, z: 15.2 }, { x: 20.2, z: 18.8 }], 1.3, 0, 1); this.stroke([{ x: 6.6, z: 4 }, WELL], 1.5, 0, 1); this.stroke([WELL, { x: WELL.x + .01, z: WELL.z }], 3.1, 0, 1)
    for (const b of BRIDGES) if (!b.plot || done(b.plot)) for (const end of [b.a, b.b]) this.stroke([end, { x: end.x + .01, z: end.z }], 2.4, 0, .9)
    for (const f of FIELDS) {
      if (f.id !== 'field1' && !built(f.id)) continue
      const a = f.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a)
      this.around(f.x, f.z, f.w / 2 + 1, f.d / 2 + 1, (k, x, z) => { const dx = x - f.x, dz = z - f.z, u = Math.abs(dx * c - dz * n) - f.w / 2, v = Math.abs(dx * n + dz * c) - f.d / 2; this.data[k + 2] = Math.max(this.data[k + 2], 255 * Math.max(0, Math.min(1, .5 - Math.max(u, v) / .4))) })
    }
    this.texture.needsUpdate = true
  }
}

/** Lamplight on the ground. Standing lamps are summed once, walking ones are added every time. */
export class LampMap extends Chart {
  private readonly fixed: Float32Array; private readonly sum: Float32Array
  constructor() { super(272, 200); this.fixed = new Float32Array(this.w * this.h * 3); this.sum = new Float32Array(this.fixed.length) }
  private add(into: Float32Array, lamp: Lamp) {
    this.around(lamp.x, lamp.z, lamp.r, lamp.r, (k, x, z) => {
      const d = Math.hypot(x - lamp.x, z - lamp.z) / lamp.r; if (d >= 1) return
      const v = (1 - d * d) ** 2 * (.35 + .65 / (1 + d * d * 9)) * lamp.power, i = (k >> 2) * 3
      into[i] += lamp.color[0] * v; into[i + 1] += lamp.color[1] * v; into[i + 2] += lamp.color[2] * v
    })
  }
  stand(lamps: readonly Lamp[]) { this.fixed.fill(0); for (const lamp of lamps) this.add(this.fixed, lamp) }
  refresh(walking: readonly Lamp[], level: number) {
    this.sum.set(this.fixed)
    for (let i = 0; i < this.sum.length; i++) this.sum[i] *= level
    for (const lamp of walking) this.add(this.sum, lamp)
    for (let i = 0, k = 0; i < this.sum.length; i += 3, k += 4) for (let c = 0; c < 3; c++) { const s = this.sum[i + c]; this.data[k + c] = Math.min(255, 255 * Math.sqrt(s / (1 + s * .62) / 1.45)) }
    this.texture.needsUpdate = true
  }
}

/** Whether something tall may grow here. */
export function freeGround(x: number, z: number, room: number) {
  if (x < BOX.x0 + room || x > BOX.x1 - room || z < BOX.z0 + room || z > BOX.z1 - room * .6) return false
  if (riverGap(x, z) < room * .8 + .5 || (z < -20 && brookGap(x, z) < room + .4)) return false
  if (Math.hypot(x - SQUARE.x, z - SQUARE.z) < SQUARE.r + room || Math.hypot(x - TREE.x, z - TREE.z) < 4.6 + room) return false
  for (const p of PLOTS) if (Math.hypot(x - p.x, z - p.z) < Math.max(p.w, p.d) * .66 + room) return false
  for (const f of FIELDS) if (Math.abs(x - f.x) < f.w / 2 + room && Math.abs(z - f.z) < f.d / 2 + room) return false
  return Math.hypot(x - WELL.x, z - WELL.z) > 1.4 + room
}
const LINES = ROADS.map(r => ({ line: roadLine(r), half: r.wide / 2 })).concat(PLOTS.map(p => ({ line: approach(p), half: .45 })))
export function roadGap(x: number, z: number) {
  let best = 99
  for (const { line, half } of LINES) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - half
    if (d < best) best = d
  }
  return best
}
