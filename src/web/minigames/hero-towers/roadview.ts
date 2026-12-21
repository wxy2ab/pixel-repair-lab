// three.js meshes for the road plan in roads.ts: a shoulder and a surface ribbon per route, coloured stretch by stretch,
// and instanced details that make each surface read from the game's high camera: flagstones and cobbles with kerbs,
// puddles, half-buried rocks, plank decks with beams and posts, pebbles, ripples, tracks and tufts.
import * as THREE from 'three'
import { hash2 } from './geo'
import { PAVED, ROAD_SHOULDER, type RoadKind, type RoadLayout, type RoadPlan } from './roads'
import type { Palette } from './scenery3d'
import type { Biome, MapDef, Point } from './types'

const SURFACE_Y = .04
const SHOULDER_Y = .025
/** Surfaces somebody laid, stone by stone or board by board. */
const LAID = new Set<RoadKind>([...PAVED, 'planks'])
/** Over how many metres the stones of a pavement thin out where it gives way to a country road. */
const THIN = 2.2
/** How far a road is raised where it passes back over an earlier stretch of itself, so the two never z-fight. */
const RECROSS_LIFT = .01

type Detail = 'slab0' | 'slab1' | 'slab2' | 'cobble' | 'hex' | 'brick' | 'rock' | 'pebble' | 'puddle' | 'tuft' | 'shard' | 'ember'
const GLOWING = new Set<Detail>(['shard', 'ember'])

/** Colours of each surface: the ground between its stones (or the surface itself) and the stones laid on it. */
interface Tone { base: string; stone?: string; edge?: string }
const STONE: Record<Biome, string> = {
  meadow: '#bdb4a3', desert: '#dcbb8a', snow: '#b9c5d1', swamp: '#9ea38a', volcano: '#837771', shadow: '#7d7997', crystal: '#b3a6dc',
  storm: '#aaa69b',
}
function tones(kind: RoadKind, biome: Biome, p: Palette, coast: boolean): Tone {
  const stone = STONE[biome]
  switch (kind) {
    case 'dirt': return { base: p.road, edge: p.edge }
    case 'gravel': return { base: mixHex(p.road, '#9c968a', .55), stone: '#a29b8e', edge: p.edge }
    case 'flagstone': return { base: mixHex(stone, '#3a342c', .55), stone, edge: mixHex(p.edge, '#3a342c', .25) }
    case 'cobble': return { base: mixHex(stone, '#2e2a26', .6), stone: mixHex(stone, '#8a7c6a', .3), edge: mixHex(p.edge, '#3a342c', .25) }
    case 'mud': return { base: biome === 'swamp' ? '#6a5236' : '#73583a', stone: '#6a6050', edge: '#57432e' }
    case 'rock': return { base: { snow: '#9aa3ad', volcano: '#85746a', crystal: '#a49ccb', shadow: '#8d88a8', desert: '#ad8a62' }[biome as string] ?? '#8b8477',
      stone: { snow: '#b4bcc6', volcano: '#9c8b80', crystal: '#c6bfe6', shadow: '#aaa5c6', desert: '#c4a07a' }[biome as string] ?? '#a39b8e', edge: p.edge }
    case 'planks': return { base: '#3b2b1d', stone: '#a5733f', edge: p.edge }
    case 'sand': return { base: coast ? '#e7d6a6' : biome === 'desert' ? '#e2c48c' : '#d9c79a', stone: '#cdb48a', edge: coast ? '#d6c294' : '#c7a46e' }
    case 'snow': return { base: '#ccd8e5', stone: '#ffffff', edge: '#a3b4c7' }
    case 'basalt': return { base: '#251f20', stone: '#57514f', edge: '#3a3332' }
    case 'crystal': return { base: '#463c6e', stone: '#a597cf', edge: '#5a4e86' }
    case 'slate': return { base: '#2c2a3a', stone: '#626078', edge: '#3c3a4c' }
  }
}
function mixHex(a: string, b: string, k: number) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString() }

// ------------------------------------------------------------------ geometry
/** An irregular prism: a polygon of the given corners at unit radius, its top at y = 1 and sides down to y = 0. */
function prism(corners: number[], top = 1): THREE.BufferGeometry {
  const n = corners.length, pos: number[] = []
  const ring = corners.map((r, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] })
  for (let i = 1; i < n - 1; i++) pos.push(ring[0][0] * top, 1, ring[0][1] * top, ring[i + 1][0] * top, 1, ring[i + 1][1] * top, ring[i][0] * top, 1, ring[i][1] * top)
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n]
    pos.push(a[0], 0, a[1], a[0] * top, 1, a[1] * top, b[0], 0, b[1])
    pos.push(b[0], 0, b[1], a[0] * top, 1, a[1] * top, b[0] * top, 1, b[1] * top)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}
function geometryFor(kind: Detail): THREE.BufferGeometry {
  switch (kind) {
    case 'slab0': return prism([1, .86, .97, .9, 1, .84])
    case 'slab1': return prism([.95, 1, .82, .97, .88])
    case 'slab2': return prism([1, .9, .86, 1, .92, .85, .96])
    case 'cobble': return prism([1, .94, 1, .92, 1, .95, .97], .72)
    case 'hex': return prism([1, 1, 1, 1, 1, 1], .93)
    case 'brick': return new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed()
    case 'rock': return new THREE.DodecahedronGeometry(1, 0)
    case 'pebble': return new THREE.IcosahedronGeometry(1, 0)
    case 'puddle': return new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2)
    case 'tuft': return new THREE.ConeGeometry(1, 1, 4).translate(0, .5, 0).toNonIndexed()
    case 'shard': return new THREE.OctahedronGeometry(1, 0)
    case 'ember': return new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2)
  }
}

interface Item { x: number; y: number; z: number; rot: number; sx: number; sy: number; sz: number; tilt: number; color: THREE.Color }

/** A route sampled for laying out details: centre, direction and half width at any distance along it. */
class Frame {
  constructor(readonly pts: Point[], readonly plan: RoadPlan) {}
  at(s: number) {
    const { along } = this.plan
    let i = Math.max(this.plan.from, Math.min(this.plan.to - 1, Math.floor(s / .4)))
    while (i > this.plan.from && along[i] > s) i--
    while (i < this.plan.to - 1 && along[i + 1] < s) i++
    const a = this.pts[i], b = this.pts[Math.min(this.plan.to, i + 1)]
    const seg = along[Math.min(this.plan.to, i + 1)] - along[i] || 1
    const t = Math.max(0, Math.min(1, (s - along[i]) / seg))
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
    const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l
    return {
      x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx, dz, nx: -dz, nz: dx,
      half: this.plan.half[i] + (this.plan.half[Math.min(this.plan.to, i + 1)] - this.plan.half[i]) * t, index: t < .5 ? i : Math.min(this.plan.to, i + 1),
    }
  }
}

export class RoadView {
  /** Every mesh of each route, so routes that open later can be shown. */
  readonly objects: THREE.Object3D[][] = []
  private disposables: { dispose(): void }[] = []
  private geometries = new Map<Detail, THREE.BufferGeometry>()
  // Details stand only a few centimetres proud of the surface, which is itself pulled forward over the terrain, so
  // they are pulled forward a little further still.
  private stoneMat = new THREE.MeshLambertMaterial({ flatShading: true, polygonOffset: true, polygonOffsetFactor: -2 })
  private wetMat = new THREE.MeshPhongMaterial({ shininess: 60, specular: 0x8a8a8a, polygonOffset: true, polygonOffsetFactor: -2 })
  private glowMat = new THREE.MeshBasicMaterial({ toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })
  private c = new THREE.Color()
  private rng: () => number
  /** Every drawn sample: which road it belongs to and how wide it is there, bucketed for quick lookups. */
  private grid = new Map<number, { road: number; along: number; x: number; z: number; half: number }[]>()

  constructor(private map: MapDef, private palette: Palette, readonly layout: RoadLayout, private world: THREE.Group) {
    let seed = (map.scene.seed * 2654435761) >>> 0
    this.rng = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    this.disposables.push(this.stoneMat, this.wetMat, this.glowMat)
    layout.roads.forEach((r, k) => {
      const pts = map.paths[r.path]
      for (let s = r.from; s <= r.to; s++) {
        const key = this.cell(pts[s].x, pts[s].z)
        const list = this.grid.get(key) ?? []
        list.push({ road: k, along: r.along[s], x: pts[s].x, z: pts[s].z, half: r.half[s] })
        this.grid.set(key, list)
      }
    })
    const count = layout.roads.length
    for (const m of [this.stoneMat, this.wetMat, this.glowMat]) m.polygonOffsetUnits = RoadView.surfaceUnits(-6, count)
    layout.roads.forEach((r, k) => { this.objects[r.path] = this.buildRoad(r, k, count) })
  }

  /** Polygon offset that keeps a road above its shoulders and above the roads drawn after it where they overlap.
   * Layers sit four units apart: one is within the rounding of two differently cut ribbons, which then flicker. */
  static surfaceUnits(index: number, count: number) { return -3 - 4 * (count - index) }

  private cell(x: number, z: number) { return Math.floor(x / 2) * 4096 + Math.floor(z / 2) }
  /** True when a point lies on a surface drawn over this spot: a road drawn before this one, or a later pass of the
   * same road where it loops back across itself (its triangles come later in the same mesh, so they end up on top). */
  private covered(x: number, z: number, road: number, along: number) {
    const cx = Math.floor(x / 2), cz = Math.floor(z / 2)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const s of this.grid.get((cx + i) * 4096 + cz + j) ?? []) {
        const over = s.road < road || (s.road === road && s.along > along + 2 * (s.half + ROAD_SHOULDER) + 1)
        if (over && Math.hypot(s.x - x, s.z - z) < s.half - .12) return true
      }
    }
    return false
  }

  private tone(kind: RoadKind) { return tones(kind, this.map.biome, this.palette, !!this.map.scene.sea) }

  /** Per sample, how far to raise the road: by RECROSS_LIFT where it runs over an earlier stretch of itself, eased in
   * over a couple of samples either side. Both passes sit in one mesh, at one depth, which flickers otherwise. */
  private lifts(plan: RoadPlan, pts: Point[]) {
    const over = new Uint8Array(pts.length)
    for (let s = plan.from; s <= plan.to; s++) {
      const reach = 2 * (plan.half[s] + ROAD_SHOULDER) + 1
      for (let j = plan.from; j <= plan.to && plan.along[j] < plan.along[s] - reach; j++) {
        if (Math.hypot(pts[s].x - pts[j].x, pts[s].z - pts[j].z) < plan.half[s] + plan.half[j] + 2 * ROAD_SHOULDER) { over[s] = 1; break }
      }
    }
    const lift = new Float32Array(pts.length)
    for (let s = plan.from; s <= plan.to; s++) {
      let k = 0
      for (let j = Math.max(plan.from, s - 2); j <= Math.min(plan.to, s + 2); j++) if (over[j]) k = Math.max(k, 1 - Math.abs(j - s) / 3)
      lift[s] = k * RECROSS_LIFT
    }
    return lift
  }

  private buildRoad(plan: RoadPlan, index: number, count: number): THREE.Object3D[] {
    const pts = this.map.paths[plan.path]
    const out: THREE.Object3D[] = []
    const shoulderMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    const units = RoadView.surfaceUnits(index, count)
    const surfaceMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: units })
    this.disposables.push(shoulderMat, surfaceMat)
    const lift = this.lifts(plan, pts)
    out.push(new THREE.Mesh(this.ribbon(plan, pts, true, lift), shoulderMat), new THREE.Mesh(this.ribbon(plan, pts, false, lift), surfaceMat))
    for (const s of plan.caps) {
      for (const shoulder of [true, false]) {
        const kind = plan.kind[s]
        const t = this.tone(kind)
        const r = plan.half[s] + (shoulder ? ROAD_SHOULDER : 0)
        const g = new THREE.CircleGeometry(r, 22).rotateX(-Math.PI / 2)
        const color = new THREE.Color(shoulder ? t.edge ?? this.palette.edge : t.base)
        const col: number[] = []
        for (let i = 0; i < g.attributes.position.count; i++) col.push(color.r, color.g, color.b)
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
        const cap = new THREE.Mesh(g, shoulder ? shoulderMat : surfaceMat)
        cap.position.set(pts[s].x, (shoulder ? SHOULDER_Y : SURFACE_Y) + lift[s], pts[s].z)
        out.push(cap)
      }
    }
    out.push(...this.details(plan, pts, index, lift))
    for (const o of out) { o.receiveShadow = true; this.world.add(o) }
    return out
  }

  /** The base colour of the surface at a sample. Earth, sand and mud run into each other over several metres; the edge of a
   * pavement or a bridge is eased over one. */
  private baseColor(plan: RoadPlan, s: number, out: THREE.Color, shoulder: boolean) {
    out.setRGB(0, 0, 0)
    let n = 0, reach = 3
    while (reach < 11 && !LAID.has(plan.kind[Math.max(plan.from, s - reach - 1)]) && !LAID.has(plan.kind[Math.min(plan.to, s + reach + 1)])) reach++
    for (let j = Math.max(plan.from, s - reach); j <= Math.min(plan.to, s + reach); j++) {
      const t = this.tone(plan.kind[j])
      this.c.set(shoulder ? t.edge ?? this.palette.edge : t.base)
      out.r += this.c.r; out.g += this.c.g; out.b += this.c.b; n++
    }
    return out.multiplyScalar(1 / n)
  }

  private ribbon(plan: RoadPlan, pts: Point[], shoulder: boolean, lift: Float32Array) {
    const cols = shoulder ? [-1, 1] : [-1, -.72, -.42, -.15, .15, .42, .72, 1]
    const pos: number[] = [], col: number[] = [], idx: number[] = []
    const base = new THREE.Color(), c = new THREE.Color(), edge = new THREE.Color()
    const y = shoulder ? SHOULDER_Y : SURFACE_Y
    let row = 0
    for (let s = plan.from; s <= plan.to; s++, row++) {
      const a = pts[Math.max(plan.from, s - 1)], b = pts[Math.min(plan.to, s + 1)]
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
      const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
      const kind = plan.kind[s]
      const paved = PAVED.has(kind) || kind === 'planks'
      const half = plan.half[s] + (shoulder ? ROAD_SHOULDER * (paved ? .7 : 1) : 0)
      this.baseColor(plan, s, base, shoulder)
      if (!shoulder) this.baseColor(plan, s, edge, true)
      const along = plan.along[s]
      for (const u of cols) {
        const x = pts[s].x + nx * half * u, z = pts[s].z + nz * half * u
        pos.push(x, y + lift[s], z)
        c.copy(base)
        // Mottling fixed to the ground, so roads drawn over each other agree.
        const m = .93 + .1 * hash2(Math.round(x * 1.7), Math.round(z * 1.7), 7) + .04 * Math.sin(x * .9 + z * .6)
        c.multiplyScalar(m)
        if (!shoulder) this.pattern(kind, u, along, x, z, c, edge)
        col.push(c.r, c.g, c.b)
      }
      if (row) {
        const w = cols.length, k = row * w
        // Columns run from the left edge to the right one; wind each quad so it faces up.
        for (let i = 0; i < w - 1; i++) idx.push(k - w + i + 1, k + i + 1, k - w + i, k - w + i, k + i + 1, k + i)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    this.disposables.push(g)
    return g
  }

  /** Wheel ruts, ripples, tracks and worn edges, painted into the surface colour. */
  private pattern(kind: RoadKind, u: number, along: number, x: number, z: number, c: THREE.Color, edge: THREE.Color) {
    const a = Math.abs(u)
    const rut = Math.max(0, 1 - Math.abs(a - .42) / .16)
    switch (kind) {
      case 'dirt': c.multiplyScalar(1 - rut * .12 + (a < .15 ? .04 : 0)); break
      case 'gravel': c.multiplyScalar(.95 + .1 * hash2(Math.round(x * 4), Math.round(z * 4), 3)); break
      case 'mud': c.multiplyScalar(1 - rut * .22); break
      case 'sand': c.multiplyScalar(1 + .06 * Math.sin(along * 3.6 + u * 1.4 + Math.sin(x * .4) * 2)); break
      case 'snow': c.lerp(this.c.set('#9fb3c8'), rut * .6); break
      case 'rock': c.multiplyScalar(.92 + .14 * hash2(Math.round(x * 2), Math.round(z * 2), 11)); break
      default: break
    }
    if (a > .9) c.lerp(edge, .35)
  }

  // -------------------------------------------------------------- details
  private details(plan: RoadPlan, pts: Point[], road: number, lift: Float32Array): THREE.Object3D[] {
    const frame = new Frame(pts, plan)
    const lists = new Map<Detail, Item[]>()
    const rng = this.rng
    /** How far along the road the detail being laid sits, and how far the road is raised there: set by `place`,
     * which every detail goes through. */
    let at = 0, raised = 0
    const add = (kind: Detail, x: number, y: number, z: number, rot: number, sx: number, sy: number, sz: number, color: THREE.Color, tilt = 0) => {
      if (this.covered(x, z, road, at)) return
      let list = lists.get(kind)
      if (!list) lists.set(kind, list = [])
      list.push({ x, y: y + raised, z, rot, sx, sy, sz, tilt, color: color.clone() })
    }
    const col = new THREE.Color(), tmp = new THREE.Color()
    const vary = (hex: string, amount: number, warm = .04) => {
      col.set(hex).multiplyScalar(1 - amount / 2 + rng() * amount)
      const w = (rng() - .5) * warm
      col.r *= 1 + w; col.b *= 1 - w
      return col
    }
    const walkway = (x: number, z: number) => [...this.layout.decks.keys()].some(i => {
      const d = this.map.decor[i]
      return Math.hypot(d.x - x, d.z - z) < 1.3
    })
    // Runs of one surface along the drawn stretch.
    for (let s = plan.from; s <= plan.to;) {
      let e = s
      while (e < plan.to && plan.kind[e + 1] === plan.kind[s]) e++
      const kind = plan.kind[s]
      const s0 = plan.along[s] - (s > plan.from ? .2 : 0), s1 = plan.along[e] + (e < plan.to ? .2 : 0)
      const t = this.tone(kind)
      const shared = (along: number) => plan.shared[frame.at(along).index]
      // Where a pavement ends on open ground, its last stones lie further and further apart.
      const thins = [s > plan.from && !LAID.has(plan.kind[s - 1]), e < plan.to && !LAID.has(plan.kind[e + 1])]
      const missing = (along: number) => {
        const left = Math.min(thins[0] ? along - s0 : THIN, thins[1] ? s1 - along : THIN)
        return PAVED.has(kind) && left < THIN && rng() > .15 + .85 * left / THIN
      }
      const place = (along: number, u: number) => {
        const f = frame.at(along)
        at = along
        raised = lift[f.index]
        return { x: f.x + f.nx * u, z: f.z + f.nz * u, rot: Math.atan2(f.dx, f.dz), f }
      }
      /** Lay stones in rows across the road: spacing along and across, how far each may wander and how big it is. */
      const rows = (step: number, across: number, jitter: number, fn: (along: number, u: number, f: ReturnType<Frame['at']>, row: number) => void) => {
        let row = 0
        for (let a = s0 + step / 2; a < s1; a += step, row++) {
          if (shared(a)) continue
          const f = frame.at(a)
          const n = Math.max(2, Math.round(2 * f.half / across))
          const w = 2 * f.half / n
          for (let k = 0; k < n; k++) {
            const u = -f.half + w * (k + .5) + (row % 2 ? w * .25 : -w * .25) + (rng() - .5) * jitter
            if (missing(a)) continue
            fn(a + (rng() - .5) * jitter, u, f, row)
          }
        }
      }
      const scatter = (density: number, fn: (along: number, u: number, f: ReturnType<Frame['at']>) => void) => {
        const len = s1 - s0
        for (let a = s0; a < s1; a += .5) {
          if (shared(a)) continue
          const f = frame.at(a)
          const n = density * .5 * 2 * f.half
          for (let k = Math.floor(n + rng()); k > 0; k--) fn(a + rng() * .5, (rng() * 2 - 1) * f.half, f)
        }
        return len
      }
      const kerbs = (stone: string) => {
        for (let a = s0 + .2; a < s1; a += .42) {
          if (shared(a) || missing(a)) continue
          const f = frame.at(a)
          for (const side of [-1, 1]) {
            const p = place(a, side * (f.half + .07))
            add('brick', p.x, SURFACE_Y - .01, p.z, p.rot, .17, .085, .37, vary(stone, .18))
          }
        }
      }
      const tufts = (density: number, color: string) => {
        for (let a = s0; a < s1; a += .6) {
          if (shared(a) || rng() > density) continue
          const f = frame.at(a)
          const side = rng() < .5 ? -1 : 1
          const p = place(a, side * (f.half + ROAD_SHOULDER * (.2 + rng() * .9)))
          for (let k = 1 + Math.floor(rng() * 3); k > 0; k--) {
            add('tuft', p.x + (rng() - .5) * .18, 0, p.z + (rng() - .5) * .18, rng() * 6, .05 + rng() * .04, .14 + rng() * .14, .05 + rng() * .04, vary(color, .25))
          }
        }
      }
      const pebbles = (density: number, color: string, size = .06, flat = .55, spread = .3) => scatter(density, (a, u) => {
        const p = place(a, u)
        const r = size * (.6 + rng() * .8)
        add('pebble', p.x, SURFACE_Y + r * .2 * flat, p.z, rng() * 6, r, r * flat, r * (.8 + rng() * .4), vary(color, spread))
      })
      const ground = this.palette.ground[1]
      switch (kind) {
        case 'flagstone': case 'crystal': {
          const sparse = this.map.biome === 'swamp' && kind === 'flagstone'
          rows(.64, .64, .08, (a, u, f) => {
            const r = .26 + rng() * .06
            if (Math.abs(u) + r * .85 > f.half || rng() < (sparse ? .3 : .04)) return
            const p = place(a, u)
            const stone = kind === 'crystal' && rng() < .25 ? mixHex(t.stone!, '#d8ccff', .3) : t.stone!
            add(('slab' + Math.floor(rng() * 3)) as Detail, p.x, SURFACE_Y - .01, p.z, rng() * 6, r, .03 + rng() * .025, r * (.85 + rng() * .2), vary(sparse ? mixHex(stone, '#6f8a52', .25) : stone, .24))
            if (kind === 'crystal' && rng() < .09) {
              const q = place(a + .32, u + .32 * (rng() < .5 ? -1 : 1))
              add('shard', q.x, SURFACE_Y + .07, q.z, rng() * 6, .05, .13 + rng() * .08, .05, tmp.set(rng() < .5 ? '#8ff0ff' : '#e0a4ff'), (rng() - .5) * .5)
            }
          })
          kerbs(mixHex(t.stone!, '#ffffff', .12))
          break
        }
        case 'cobble':
          rows(.29, .29, .04, (a, u, f) => {
            const r = .115 + rng() * .03
            if (Math.abs(u) + r > f.half) return
            const p = place(a, u)
            add('cobble', p.x, SURFACE_Y - .01, p.z, rng() * 6, r, .05 + rng() * .025, r * (.85 + rng() * .25), vary(rng() < .3 ? mixHex(t.stone!, '#a0846a', .35) : t.stone!, .3))
          })
          kerbs(mixHex(STONE[this.map.biome], '#ffffff', .1))
          break
        case 'basalt': {
          const R = .27
          let row = 0
          for (let a = s0 + R; a < s1; a += 1.5 * R, row++) {
            if (shared(a)) continue
            const f = frame.at(a)
            const w = Math.sqrt(3) * R
            for (let u = -f.half + w / 2 + (row % 2 ? w / 2 : 0); u < f.half - w * .3; u += w) {
              if (missing(a)) continue
              const p = place(a, u)
              if (rng() < .035) {
                add('ember', p.x, SURFACE_Y + .01, p.z, p.rot, R * .8, 1, R * .8, tmp.set(rng() < .5 ? '#ff7a2a' : '#ffb04a'))
                continue
              }
              add('hex', p.x, SURFACE_Y - .01, p.z, p.rot + Math.PI / 6, R * .95, .04 + rng() * .045, R * .95, vary(t.stone!, .35, .02))
            }
          }
          kerbs('#4a4442')
          break
        }
        case 'slate':
          rows(.42, .68, .03, (a, u, f, row) => {
            if (Math.abs(u) + .3 > f.half) return
            const p = place(a, u)
            add('brick', p.x, SURFACE_Y - .01, p.z, p.rot + (rng() - .5) * .06, .62 + rng() * .06, .03 + rng() * .02, .36, vary(t.stone!, .26, .02))
            if (rng() < .05) {
              const q = place(a + .21, u + (row % 2 ? .34 : -.34))
              add('ember', q.x, SURFACE_Y + .01, q.z, 0, .05, 1, .05, tmp.set('#b98cff'))
            }
          })
          kerbs('#4c4a5e')
          break
        case 'mud':
          scatter(.22, (a, u, f) => {
            if (Math.abs(u) > f.half - .45) return
            const p = place(a, u)
            const r = .16 + rng() * .22
            add('puddle', p.x, SURFACE_Y + .006, p.z, p.rot + (rng() - .5) * .8, r * (1.2 + rng() * .5), 1, r * (.6 + rng() * .3), vary(t.stone!, .2, 0))
          })
          pebbles(.5, '#5e4a36', .07)
          tufts(.55, mixHex(ground, '#3a4a22', .25))
          break
        case 'rock':
          scatter(.75, (a, u, f) => {
            const edgey = Math.abs(u) / f.half
            if (rng() > .35 + edgey * .65) return
            const p = place(a, u)
            const r = .09 + rng() * .17 * (.6 + edgey)
            add('rock', p.x, SURFACE_Y - r * .15, p.z, rng() * 6, r * (1 + rng() * .4), r * (.45 + rng() * .3), r, vary(t.stone!, .3), (rng() - .5) * .4)
          })
          scatter(.14, (a, u, f) => {
            const r = .34 + rng() * .22
            if (Math.abs(u) + r * .8 > f.half) return
            const p = place(a, u)
            add(('slab' + Math.floor(rng() * 3)) as Detail, p.x, SURFACE_Y - .015, p.z, rng() * 6, r, .03, r * (.7 + rng() * .3), vary(mixHex(t.stone!, t.base, .35), .2))
          })
          pebbles(1.2, t.stone!, .05)
          break
        case 'planks': {
          const onWalkway = walkway(frame.at((s0 + s1) / 2).x, frame.at((s0 + s1) / 2).z)
          if (onWalkway) break
          const boardwalk = !this.map.scene.bridges.some(b => Math.hypot(b.x - frame.at((s0 + s1) / 2).x, b.z - frame.at((s0 + s1) / 2).z) < b.length / 2 + 1.5)
          const woods = ['#a5733f', '#8f6236', '#b88a52']
          for (let a = s0 + .15; a < s1; a += .3) {
            if (shared(a)) continue
            const f = frame.at(a)
            const p = place(a, (rng() - .5) * .06)
            // Local X runs across the road, so each board spans it from kerb to kerb.
            add('brick', p.x, .05, p.z, p.rot + (rng() - .5) * .04, 2 * f.half + .06 + (rng() - .5) * .1, .05, .26, vary(woods[Math.floor(rng() * 3)], .18))
          }
          for (let a = s0 + .4; a < s1; a += .8) {
            if (shared(a)) continue
            const f = frame.at(a)
            for (const side of [-1, 1]) {
              const p = place(a, side * (f.half + .04))
              add('brick', p.x, .02, p.z, p.rot, .14, .12, .84, vary('#5a3c22', .12))
            }
          }
          if (boardwalk) for (let a = s0 + 1.2; a < s1 - .6; a += 2.4) {
            if (shared(a)) continue
            const f = frame.at(a)
            for (const side of [-1, 1]) {
              const p = place(a, side * (f.half + .1))
              add('brick', p.x, 0, p.z, p.rot, .14, .38 + rng() * .1, .14, vary('#4e3420', .15))
            }
          }
          break
        }
        case 'sand':
          pebbles(.35, t.stone!, .07)
          if (this.map.biome !== 'desert') tufts(.3, mixHex(ground, '#c8b070', .3))
          break
        case 'snow':
          scatter(.35, (a, u, f) => {
            if (Math.abs(u) < f.half * .7) return
            const p = place(a, u)
            const r = .1 + rng() * .14
            add('pebble', p.x, SURFACE_Y, p.z, rng() * 6, r * 1.3, r * .5, r, vary('#ffffff', .06, 0))
          })
          break
        case 'gravel':
          // Fine and flat, close to the bed's own colour, so a short stretch reads as gravel rather than a heap.
          pebbles(3, mixHex(t.stone!, t.base, .35), .05, .35, .18)
          tufts(.35, ground)
          break
        case 'dirt':
        default:
          pebbles(.9, mixHex(this.palette.edge, this.palette.road, .5), .07)
          tufts(.5, ground)
          break
      }
      s = e + 1
    }

    const out: THREE.Object3D[] = []
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0), xAxis = new THREE.Vector3(1, 0, 0)
    for (const [kind, items] of lists) {
      if (!items.length) continue
      let geo = this.geometries.get(kind)
      if (!geo) { geo = geometryFor(kind); this.geometries.set(kind, geo); this.disposables.push(geo) }
      const material = GLOWING.has(kind) ? this.glowMat : kind === 'puddle' ? this.wetMat : this.stoneMat
      const mesh = new THREE.InstancedMesh(geo, material, items.length)
      items.forEach((it, i) => {
        q.setFromAxisAngle(up, it.rot)
        if (it.tilt) q.multiply(q2.setFromAxisAngle(xAxis, it.tilt))
        m.compose(v.set(it.x, it.y, it.z), q, sc.set(it.sx, it.sy, it.sz))
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, it.color)
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      this.disposables.push(mesh)
      out.push(mesh)
    }
    return out
  }

  dispose() {
    for (const list of this.objects) for (const o of list ?? []) this.world.remove(o)
    for (const d of this.disposables) d.dispose()
  }
}
