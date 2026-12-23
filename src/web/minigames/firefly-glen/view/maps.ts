// Pictures of the town seen from straight above that the shaders look things up in: shelter and height of the ground,
// roads and tilled land, and the pools of light around lamps. All of them are plain arrays filled here.
import * as THREE from 'three'
import { coastY, HEAD_PATH, QUAY, SEA, SHORE } from '../coast'
import { isleY } from '../isles'
import { approach, BOX, BRIDGES, brookGap, COURTS, FIELDS, groundY, isleAt, isleById, LANDMARKS, landOf, landOfPlot, LANDS, landAt, mix, NODES, PLOTS, POND, rimShare, riverGap, roadLine, ROADS, SLOTS, TREE, WELL, type LandId, type WorkId, type XZ } from '../world'
import { HEIGHT } from './look'

export type Area = { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number }
/** All of the sky the town may grow into. Heights, shelter and lamplight of every land are kept in one picture of it. */
export const SKY: Area = { x0: -86, z0: -73, x1: 90, z1: 24 }
/** A rectangle round one land, rim and all. */
export const areaOf = (land: LandId): Area => { if (land === 'glen') return BOX; const i = isleById.get(land)!; return { x0: Math.floor(i.x - i.rx * 1.1), z0: Math.floor(i.z - i.rz * 1.1), x1: Math.ceil(i.x + i.rx * 1.1), z1: Math.ceil(i.z + i.rz * 1.1) } }
export type Lamp = { x: number; z: number; r: number; color: readonly [number, number, number]; power: number }
export type Shade = { x: number; z: number; w: number; d: number; turn: number; dark: number; soft: number }

/** Heights on a half-metre grid; the exact function is too slow to ask for every blade of grass. */
export class Grid {
  readonly nx: number; readonly nz: number; readonly y: Float32Array
  constructor(readonly area: Area, height: (x: number, z: number) => number) {
    this.nx = (area.x1 - area.x0) * 2 + 1; this.nz = (area.z1 - area.z0) * 2 + 1; this.y = new Float32Array(this.nx * this.nz)
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.y[j * this.nx + i] = height(area.x0 + i / 2, area.z0 + j / 2)
  }
  at(x: number, z: number) {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.area.x0) * 2)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.area.z0) * 2)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * this.nx + i
    return mix(mix(this.y[k], this.y[k + 1], a), mix(this.y[k + this.nx], this.y[k + this.nx + 1], a), b)
  }
}
export const inBox = (x: number, z: number) => x >= BOX.x0 && x <= BOX.x1 && z >= BOX.z0
/** The ground of all lands together; an isle is measured when somebody first asks for it. */
export class Relief {
  readonly glen = new Grid(BOX, groundY); /** The coast around the valley and the floor of the sea. */ readonly coast = new Grid(SHORE, (x, z) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 ? 0 : coastY(x, z)); private readonly isles = new Map<LandId, Grid>()
  of(land: LandId): Grid {
    if (land === 'glen') return this.glen
    let g = this.isles.get(land); if (!g) { const isle = isleById.get(land)!; g = new Grid(areaOf(land), (x, z) => isleY(isle, x, z)); this.isles.set(land, g) } return g
  }
  at(x: number, z: number) { if (inBox(x, z)) return this.glen.at(x, z); const isle = isleAt(x, z, 1.04); return isle ? this.of(isle.id).at(x, z) : Math.max(SEA, this.shore(x, z)) }
  /** The valley and its coast, down to the floor of the sea. */
  shore(x: number, z: number) { return inBox(x, z) ? this.glen.at(x, z) : x > SHORE.x0 && x < SHORE.x1 && z > SHORE.z0 ? this.coast.at(x, z) : SEA - 9 }
  slope(x: number, z: number, on: { at(x: number, z: number): number } = this) { const e = .35; return new THREE.Vector3(on.at(x - e, z) - on.at(x + e, z), 2 * e, on.at(x, z - e) - on.at(x, z + e)).normalize() }
}

class Chart {
  readonly w: number; readonly h: number; readonly data: Uint8Array<ArrayBuffer>; readonly texture: THREE.DataTexture
  /** `per` cells to a metre. */
  constructor(readonly area: Area, readonly per: number) {
    this.w = (area.x1 - area.x0) * per; this.h = (area.z1 - area.z0) * per; this.data = new Uint8Array(this.w * this.h * 4)
    this.texture = new THREE.DataTexture(this.data, this.w, this.h); this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter; this.texture.needsUpdate = true
  }
  /** Corner and size as the shaders want them. */
  get frame() { const { x0, x1, z0, z1 } = this.area; return new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) }
  /** Visits every cell within `r` metres of a point with its place in metres. */
  around(x: number, z: number, rx: number, rz: number, visit: (k: number, x: number, z: number) => void) {
    const { area: { x0, z0 }, per } = this, i0 = Math.max(0, Math.floor((x - rx - x0) * per)), i1 = Math.min(this.w - 1, Math.ceil((x + rx - x0) * per)), j0 = Math.max(0, Math.floor((z - rz - z0) * per)), j1 = Math.min(this.h - 1, Math.ceil((z + rz - z0) * per))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit((j * this.w + i) * 4, x0 + (i + .5) / per, z0 + (j + .5) / per)
  }
  within(area: Area, visit: (k: number, x: number, z: number) => void) { this.around((area.x0 + area.x1) / 2, (area.z0 + area.z1) / 2, (area.x1 - area.x0) / 2 - .5 / this.per, (area.z1 - area.z0) / 2 - .5 / this.per, visit) }
}

/** Red: how open the ground is. Green: its height. Blue: how deep in the woods. */
export class ShelterMap extends Chart {
  private readonly open: Float32Array; /** Which land a cell belongs to: 0 is the coast and the sea. */ private readonly owner: Uint8Array
  constructor(private readonly relief: Relief) { super(SKY, 8); this.open = new Float32Array(this.w * this.h).fill(1); this.owner = new Uint8Array(this.w * this.h); for (let k = 0; k < this.data.length; k += 4) this.data[k] = this.data[k + 3] = 255; this.within({ ...SHORE, z1: SKY.z1 }, (k, x, z) => this.height(k, relief.coast.at(x, z))); this.lay('glen') }
  private height(k: number, y: number) { this.data[k + 1] = Math.max(0, Math.min(255, (y - HEIGHT.from) / HEIGHT.span * 255)) }
  /** Writes the heights of a land into the picture. */
  lay(land: LandId) {
    const grid = this.relief.of(land), isle = isleById.get(land as never), n = LANDS.indexOf(land) + 1
    this.within(areaOf(land), (k, x, z) => { if (isle && rimShare(isle, x, z) > 1.07) return; this.owner[k >> 2] = n; this.height(k, grid.at(x, z)) }); this.texture.needsUpdate = true
  }
  /** Paints what stands on a land; the coast has neither houses nor a name. */
  paint(land: LandId | 'coast', shades: readonly Shade[], trees: readonly (XZ & { r: number })[]) {
    const area = land === 'coast' ? SHORE : areaOf(land), n = land === 'coast' ? 0 : LANDS.indexOf(land) + 1, mine = (visit: (k: number) => void) => this.within(area, k => { if (this.owner[k >> 2] === n) visit(k) }); mine(k => { this.open[k >> 2] = 1; this.data[k + 2] = 0 })
    for (const s of shades) {
      const a = s.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), reach = Math.hypot(s.w, s.d) / 2 + s.soft * 2.4
      this.around(s.x, s.z, reach, reach, (k, x, z) => {
        if (this.owner[k >> 2] !== n) return; const dx = x - s.x, dz = z - s.z, u = Math.abs(dx * c - dz * n) - s.w / 2, v = Math.abs(dx * n + dz * c) - s.d / 2, d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0)
        this.open[k >> 2] *= 1 - s.dark * Math.min(1, Math.exp(-Math.max(0, d) / s.soft))
      })
    }
    for (const t of trees) this.around(t.x, t.z, t.r * 2.2, t.r * 2.2, (k, x, z) => {
      if (this.owner[k >> 2] !== n) return; const d = Math.hypot(x - t.x, z - t.z) / t.r; this.open[k >> 2] *= 1 - .4 * Math.exp(-d * d * 1.6); this.data[k + 2] = Math.min(255, this.data[k + 2] + 120 * Math.exp(-d * d * .8))
    })
    mine(k => { this.data[k] = Math.max(0, Math.min(255, this.open[k >> 2] * 255)) }); this.texture.needsUpdate = true
  }
}

/** What has been done to the roads: `works` tells which are open, the rest how far the stone reaches. */
export type Roads = { /** Nobody walks on an isle before its bridge is done. */ open: boolean; works(work: WorkId): boolean; built(plot: string): boolean; /** Paving of the middle of town, 0 to 1. */ square: number; /** Tiers of the paved streets and of the great square. */ paving: number; plaza: number }
const CENTRE = ['plaza', 'square', 'west', 'north', 'corner', 'east', 'bridgeE', 'bridgeW', 'stair', 'south']
/** Red: trodden paths. Green: paving. Blue: tilled land. */
export class Ways extends Chart {
  constructor(area: Area, per: number) { super(area, per); this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.texture.generateMipmaps = true }
  protected stroke(line: readonly XZ[], wide: number, channel: number, strength: number, soft = .32) {
    const reach = wide / 2 + soft
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz || 1
      this.around((a.x + b.x) / 2, (a.z + b.z) / 2, Math.abs(dx) / 2 + reach, Math.abs(dz) / 2 + reach, (k, x, z) => {
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - wide / 2
        const v = strength * 255 * Math.max(0, Math.min(1, .5 - d / soft)); if (v > this.data[k + channel]) this.data[k + channel] = v
      })
    }
  }
  protected spot(p: XZ, wide: number, channel: number, strength: number, soft?: number) { this.stroke([p, { x: p.x + .01, z: p.z }], wide, channel, strength, soft) }
}
/** One picture for the coast. Nobody has to keep it up to date: the quay was there before the town. */
export class CoastMap extends Ways {
  constructor() {
    super(SHORE, 8); for (let k = 3; k < this.data.length; k += 4) this.data[k] = 255
    this.stroke(HEAD_PATH, 1.2, 0, .9)
    this.around((QUAY.x0 + QUAY.x1) / 2, (QUAY.z0 + BOX.z1) / 2, 4, 7, (k, x, z) => { const d = Math.min(x - QUAY.x0, QUAY.x1 + .4 - x, z - QUAY.z0); this.data[k] = Math.max(this.data[k], 255 * Math.max(0, Math.min(1, .5 + d / .5))); this.data[k + 1] = Math.max(this.data[k + 1], 255 * Math.max(0, Math.min(1, .3 + d / .5))) }); this.texture.needsUpdate = true
  }
}
/** One picture for every land. */
export class RoadMap extends Ways {
  constructor(readonly land: LandId) { super(areaOf(land), 16) }
  paint(s: Roads) {
    const { land } = this, glen = land === 'glen', court = COURTS[land]; this.data.fill(0)
    for (let k = 3; k < this.data.length; k += 4) this.data[k] = 255
    if (s.open) for (const road of ROADS) {
      if (landOf(road.a) !== land && landOf(road.b) !== land || road.plot && !s.works(road.plot)) continue
      const line = roadLine(road), middle = glen && CENTRE.includes(road.a) && CENTRE.includes(road.b), stone = middle ? Math.max(s.square, s.paving ? 1 : 0) : s.paving >= (glen ? road.wide >= 1.5 ? 1 : 2 : road.wide >= 1.6 ? 2 : 3) ? 1 : 0
      this.stroke(line, road.wide, 0, 1); if (stone > 0) this.stroke(line, road.wide - .3, 1, stone)
    }
    if (s.open) { this.spot(court, court.r * 2, 0, 1); this.spot(court, court.r * 2 - .4, 1, glen ? .75 + s.square * .25 : .9) }
    if (glen && s.plaza) this.spot(court, court.r * 2 + .5 + s.plaza * .45, 1, 1)
    for (const p of PLOTS) if (landOfPlot(p.id) === land && s.built(p.id)) { this.stroke(approach(p), .8, 0, .9); if (s.paving > 2) this.stroke(approach(p), .6, 1, .9); if (p.work !== 'dock' && p.work !== 'market') this.spot(p, Math.max(p.w, p.d) * 1.12, 0, .62, 1.1) }
    for (const b of BRIDGES) if (!b.plot || s.works(b.plot)) for (const end of [b.a, b.b]) this.spot(end, 2.4, 0, .9)
    if (glen) {
      this.stroke([{ x: 20.2, z: 15.2 }, { x: 20.2, z: 18.8 }], 1.3, 0, 1); this.stroke([{ x: 6.6, z: 4 }, WELL], 1.5, 0, 1); this.spot(WELL, 3.1, 0, 1)
      for (const f of FIELDS) {
        if (f.id !== 'field1' && !s.built(f.id)) continue
        const a = f.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a)
        this.around(f.x, f.z, f.w / 2 + 1, f.d / 2 + 1, (k, x, z) => { const dx = x - f.x, dz = z - f.z, u = Math.abs(dx * c - dz * n) - f.w / 2, v = Math.abs(dx * n + dz * c) - f.d / 2; this.data[k + 2] = Math.max(this.data[k + 2], 255 * Math.max(0, Math.min(1, .5 - Math.max(u, v) / .4))) })
      }
    }
    for (const b of BEDS) if (b.land === land) this.around(b.x, b.z, b.w / 2 + .6, b.d / 2 + .6, (k, x, z) => { this.data[k + 2] = Math.max(this.data[k + 2], 255 * Math.max(0, Math.min(1, .5 - Math.max(Math.abs(x - b.x) - b.w / 2, Math.abs(z - b.z) - b.d / 2) / .4))) })
    this.texture.needsUpdate = true
  }
}

/** Lamplight on the ground. Standing lamps are summed once; walking ones touch only the few cells around them. */
export class LampMap extends Chart {
  private readonly fixed: Float32Array; private readonly sum: Float32Array; private readonly mark: Uint32Array; private tick = 0; private lit: number[] = []; private touched: number[] = []; private level = -1; private stale = true
  constructor() { super(SKY, 4); this.fixed = new Float32Array(this.w * this.h * 3); this.sum = new Float32Array(this.fixed.length); this.mark = new Uint32Array(this.w * this.h) }
  private add(into: Float32Array, lamp: Lamp, first: (cell: number) => void) {
    this.around(lamp.x, lamp.z, lamp.r, lamp.r, (k, x, z) => {
      const d = Math.hypot(x - lamp.x, z - lamp.z) / lamp.r; if (d >= 1) return
      const cell = k >> 2, v = (1 - d * d) ** 2 * (.35 + .65 / (1 + d * d * 9)) * lamp.power, i = cell * 3; if (this.mark[cell] !== this.tick) { this.mark[cell] = this.tick; first(cell) }
      into[i] += lamp.color[0] * v; into[i + 1] += lamp.color[1] * v; into[i + 2] += lamp.color[2] * v
    })
  }
  private show(cell: number, from: Float32Array, level: number) { for (let c = 0; c < 3; c++) { const s = from[cell * 3 + c] * level; this.data[cell * 4 + c] = Math.min(255, 255 * Math.sqrt(s * 1.41 / (1 + s * 2.4) / 1.45)) } }
  stand(lamps: readonly Lamp[]) {
    for (const cell of this.lit) { this.fixed.fill(0, cell * 3, cell * 3 + 3); this.show(cell, this.fixed, 0) }
    this.tick++; this.lit = []; for (const lamp of lamps) this.add(this.fixed, lamp, cell => this.lit.push(cell)); this.stale = true
  }
  refresh(walking: readonly Lamp[], level: number) {
    const { fixed, sum } = this, whole = this.stale || Math.abs(level - this.level) > .01 || level !== this.level && (level === 0 || level === 1); if (whole) { this.level = level; this.stale = false }
    // Put back what was under the lamps that have walked on.
    for (const cell of this.touched) this.show(cell, fixed, this.level); if (whole) for (const cell of this.lit) this.show(cell, fixed, level)
    this.tick++; const now: number[] = this.touched = []
    for (const lamp of walking) this.add(sum, lamp, cell => { now.push(cell); for (let c = cell * 3; c < cell * 3 + 3; c++) sum[c] = fixed[c] * this.level })
    for (const cell of now) this.show(cell, sum, 1)
    this.texture.needsUpdate = true
  }
}

/** What has been made to shine, seen from above. Red: roofs of houses that have been done up. Green: trees with lights among their leaves. Blue: paving that glows at night. Alpha: moss and mushrooms on the floor of the woods. */
export type Shine = XZ & { r: number; much: number }
export class CharmMap extends Chart {
  constructor() { super(SKY, 2) }
  private dot(s: Shine, channel: number, soft: boolean) { this.around(s.x, s.z, s.r, s.r, (k, x, z) => { const d = Math.hypot(x - s.x, z - s.z) / s.r, v = 255 * s.much * (soft ? Math.max(0, 1 - d * d) : d < 1 ? 1 : 0); if (v > this.data[k + channel]) this.data[k + channel] = v }) }
  paint(roofs: readonly (Pick<Shade, 'x' | 'z' | 'w' | 'd' | 'turn'> & { much: number })[], trees: readonly Shine[], stone: number, moss: readonly Shine[]) {
    this.data.fill(0); if (stone) for (let k = 2; k < this.data.length; k += 4) this.data[k] = 255 * stone
    for (const s of roofs) { const a = s.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), reach = Math.hypot(s.w, s.d) / 2 + 1; this.around(s.x, s.z, reach, reach, (k, x, z) => { const dx = x - s.x, dz = z - s.z; if (Math.max(Math.abs(dx * c - dz * n) - s.w / 2, Math.abs(dx * n + dz * c) - s.d / 2) < .9) this.data[k] = Math.max(this.data[k], 255 * s.much) }) }
    for (const t of trees) this.dot(t, 1, false); for (const t of moss) this.dot(t, 3, true); this.texture.needsUpdate = true
  }
}

/** Beds of herbs on the Herb Isle, long side from west to east. */
export const BEDS: readonly { land: LandId; x: number; z: number; w: number; d: number }[] = [{ land: 'herb', x: 56.5, z: 5.9, w: 4.4, d: 1.7 }, { land: 'herb', x: 47.7, z: -6.7, w: 2, d: 1.6 }, { land: 'herb', x: 56.9, z: -3.6, w: 2.4, d: 1.7 }, { land: 'herb', x: 67.6, z: 1.6, w: 2.8, d: 1.4 }]
// ---- Free ground -----------------------------------------------------------------------------------------------------
const byLand = <V,>(list: readonly V[], land: (v: V) => LandId) => { const out: Partial<Record<LandId, V[]>> = {}; for (const v of list) (out[land(v)] ??= []).push(v); return out }
const PLOTS_ON = byLand(PLOTS, p => landOfPlot(p.id)), SLOTS_ON = byLand(SLOTS, s => landOf(s.gate)), MARKS_ON = byLand(Object.values(LANDMARKS), m => landAt(m.x, m.z))
export const plotsOn = (land: LandId) => PLOTS_ON[land] ?? [], slotsOn = (land: LandId) => SLOTS_ON[land] ?? []
export const pondGap = (x: number, z: number) => (Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) - 1) * POND.rz
/** Whether something tall may grow here. */
export function freeGround(x: number, z: number, room: number) {
  const land = landAt(x, z), court = COURTS[land]
  if (land === 'glen') {
    if (x < BOX.x0 + room || x > BOX.x1 - room || z < BOX.z0 + room || z > BOX.z1 - room * .6) return false
    if (riverGap(x, z) < room * .8 + .5 || (z < -20 && brookGap(x, z) < room + .4)) return false
    if (Math.hypot(x - TREE.x, z - TREE.z) < 4.6 + room || Math.hypot(x - WELL.x, z - WELL.z) <= 1.4 + room) return false
    for (const f of FIELDS) if (Math.abs(x - f.x) < f.w / 2 + room && Math.abs(z - f.z) < f.d / 2 + room) return false
  } else { const isle = isleById.get(land)!; if (rimShare(isle, x, z) > 1 - (room * .8 + .5) / isle.rz || land === 'wish' && pondGap(x, z) < room * .6 + .35) return false }
  if (Math.hypot(x - court.x, z - court.z) < court.r + room) return false
  for (const p of plotsOn(land)) if (Math.hypot(x - p.x, z - p.z) < Math.max(p.w, p.d) * .66 + room) return false
  for (const s of slotsOn(land)) if (Math.hypot(x - s.x, z - s.z) < (s.big ? 1.7 : .8) + room) return false
  for (const b of BEDS) if (b.land === land && Math.abs(x - b.x) < b.w / 2 + room && Math.abs(z - b.z) < b.d / 2 + room) return false
  for (const m of MARKS_ON[land] ?? []) if (Math.hypot(x - m.x, z - m.z) < .8 + room) return false
  return true
}
const LINES = byLand([...ROADS.map(r => ({ land: landOf(r.a), line: roadLine(r), half: r.wide / 2 })), ...ROADS.filter(r => landOf(r.a) !== landOf(r.b)).map(r => ({ land: landOf(r.b), line: roadLine(r), half: r.wide / 2 })), ...PLOTS.map(p => ({ land: landOfPlot(p.id), line: approach(p), half: .45 }))], l => l.land)
/** Distance to the edge of the nearest road, built or still to come. */
export function roadGap(x: number, z: number) {
  let best = 99
  for (const { line, half } of LINES[landAt(x, z)] ?? []) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, px = x - a.x, pz = z - a.z, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz || 1))), u = px - dx * t, v = pz - dz * t, near = best + half
    // Only a stretch that is nearer than all the others is worth a square root.
    if (near > 0 && u * u + v * v < near * near) best = Math.sqrt(u * u + v * v) - half
  }
  return best
}
/** The crossings of a land. */
export const nodesOn = (land: LandId) => Object.entries(NODES).filter(([name]) => landOf(name) === land)
