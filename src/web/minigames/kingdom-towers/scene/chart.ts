// What lies where: how far every spot is from the edge of a road and from a shore, what the road is made of there, which way the
// water runs, and what the soil has been coloured with. Worked out once for a level; the ground, the water, the grass and
// everybody who steps into a puddle ask here.
import { runOn } from '../../hero-towers/backdrop'
import { edgeAt, noise2, PAD_RADIUS, smoothstep } from '../../hero-towers/geo'
import { bridgeFrame, type RoadKind, type RoadLayout } from '../../hero-towers/roads'
import { GIANTS, groundHeight, SIZE } from '../../hero-towers/scenery'
import type { Biome, Decor, Fluid, MapDef, PatchKind, Point, SceneDef } from '../../hero-towers/types'
import { ponds, yards } from './yards'

export type Rgb = readonly [number, number, number]
export const rgb = (c: number): Rgb => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const hex = ([r, g, b]: Rgb) => Math.round(Math.max(0, Math.min(1, r)) * 255) << 16 | Math.round(Math.max(0, Math.min(1, g)) * 255) << 8 | Math.round(Math.max(0, Math.min(1, b)) * 255)

/** The colours of a region: grass or whatever grows there, soil below it, bare rock, and what roads and stones are made of. */
export interface Soil { turf: readonly [number, number, number]; /** How much of it grows, 0 bare to 1 lush. */ lush: number; soil: number; rock: number; high: number; road: number; stone: number }
export const SOILS: Record<Biome, Soil> = {
  meadow: { turf: [0x7a9850, 0x5e7f44, 0xa0a05c], lush: 1, soil: 0x8f7450, rock: 0x8c887a, high: 0x8d8f70, road: 0x9d8465, stone: 0xb0a898 },
  desert: { turf: [0xdcb878, 0xcba262, 0xe6cb92], lush: .08, soil: 0xc39a5e, rock: 0xb98a5c, high: 0xb98650, road: 0xb58a58, stone: 0xd8b98a },
  snow: { turf: [0xc3d0df, 0xa9bacd, 0xd8e2ed], lush: .05, soil: 0x9a978f, rock: 0x8794a3, high: 0xe4ecf4, road: 0xb9c4d0, stone: 0xb0bcc8 },
  swamp: { turf: [0x6c7f48, 0x55693c, 0x8a8748], lush: .8, soil: 0x5f5236, rock: 0x74765f, high: 0x6c7350, road: 0xa08c60, stone: 0x959a82 },
  volcano: { turf: [0x5c4b46, 0x483b3a, 0x6d5a50], lush: .04, soil: 0x4b3a35, rock: 0x574b48, high: 0x3b3130, road: 0x8d6d58, stone: 0x7d716b },
  shadow: { turf: [0x5c5a68, 0x484654, 0x6e6b7a], lush: .4, soil: 0x4c4756, rock: 0x605c6e, high: 0x42404e, road: 0x8a8690, stone: 0x7c7896 },
  crystal: { turf: [0x64728a, 0x526077, 0x7b7f98], lush: .45, soil: 0x60607a, rock: 0x70748c, high: 0x707294, road: 0xa098b0, stone: 0xaca2d2 },
  storm: { turf: [0x76906a, 0x627c58, 0x8f9a72], lush: .75, soil: 0x7d725a, rock: 0x858a8c, high: 0xb8c0c4, road: 0xaea28a, stone: 0xa6a39a },
}
const PATCHES: Record<PatchKind, number> = { dirt: 0xa1855c, paving: 0xb9b2a4, wheat: 0xcfae52, tilled: 0x7a5a3e, pasture: 0x8fb45e, sand: 0xe0cc98, moss: 0x66794a, ash: 0x4c4746, scorch: 0x32292a, snow: 0xf2f6fa, glow: 0x7d72b8, bloom: 0x8a4a5e }
export const SHORES: Record<Fluid, readonly [shore: number, bed: number]> = {
  water: [0xcdbb8c, 0x5f7f78], ice: [0xe8f1f7, 0xa6c4d6], swamp: [0x5a553c, 0x37412c], lava: [0x33241f, 0x3a1810], gold: [0x4a3823, 0x5a3c12], toxic: [0x453d2c, 0x353a24],
  sulfur: [0xb3a468, 0x7c6c34], quicksand: [0xc2a470, 0xa2844f], void: [0x2f2948, 0x0c0818], mirror: [0xb4b6d6, 0x7b80aa],
}
/** In the cold there is shingle along the water, and no sand. */
const SHINGLE = [0xa3adb3, 0x5a7482] as const
export const FLUIDS_LIST: readonly Fluid[] = ['water', 'ice', 'swamp', 'lava', 'gold', 'toxic', 'sulfur', 'quicksand', 'void', 'mirror']
/** What a road is: how much of it is laid stone, how large its stones are, how rough and how soft it is. */
export const SURFACES: Record<RoadKind, { laid: number; rough: number; soft: number; tone?: number; stone?: number }> = {
  dirt: { laid: 0, rough: .25, soft: .3 }, gravel: { laid: 0, rough: 1, soft: 0, tone: 0xa79c86 }, mud: { laid: 0, rough: .1, soft: 1, tone: 0x7a6040 }, rock: { laid: 0, rough: .85, soft: 0 }, sand: { laid: 0, rough: 0, soft: .6, tone: 0xdcc490 }, snow: { laid: 0, rough: .3, soft: .8, tone: 0xa2a5a6 },
  planks: { laid: 0, rough: 0, soft: 0, tone: 0x8a6238 }, flagstone: { laid: 1, rough: 0, soft: 0 }, cobble: { laid: .72, rough: .1, soft: 0 }, basalt: { laid: 1, rough: 0, soft: 0, tone: 0x5a5452 }, crystal: { laid: 1, rough: 0, soft: 0, tone: 0xa598cc }, slate: { laid: 1, rough: 0, soft: 0, tone: 0x64627c },
}
/** What the road is made of where a bridge or a walkway begins: planks are laid as models, the ground below them stays what it is. */
const beside = (plan: RoadLayout['roads'][number], i: number) => { for (let d = 1; d < 60; d++) for (const k of [i - d, i + d]) if (plan.why[k] && plan.kind[k] !== 'planks') return plan.kind[k]; return 'dirt' as const }
export const CELL = .25
const FAR = { side: 48, far: 46, near: 18 }
const TOWNISH = /^(townhouse|rowhouse|citytower|belltower|cathedral|gatehouse|citywall|fountain|stall|lamp|statue)/
export class Chart {
  readonly x0 = -FAR.side; readonly z0 = -FAR.far; readonly nx: number; readonly nz: number
  /** Metres to the edge of the nearest road and to the nearest shore; less than nothing on the road and in the water. */
  readonly road: Float32Array; readonly shore: Float32Array
  readonly surface: Uint8Array; readonly fluid: Int8Array; readonly flow: Float32Array
  /** Colour laid over what grows there, and how thickly; how much still grows; how open it is to the sky. */
  readonly over: Float32Array; readonly grows: Float32Array; readonly paved: Float32Array; readonly open: Float32Array
  readonly scene: SceneDef; readonly drowned = new Set<number>()
  /** The map's scenery where it really stands: lamps have stepped back from wider roads, hills have sunk towards a river. */
  readonly decor: Decor[]
  readonly soil: Soil
  constructor(readonly map: MapDef, readonly layout: RoadLayout, flooded: (d: Decor, added: { points: Point[]; half: number }[]) => boolean) {
    const { scene: planned, added } = runOn(map), { width: W, height: H } = map, scene: SceneDef = { ...planned, pools: [...planned.pools, ...ponds(map)], patches: [...planned.patches, ...yards(map)] }; this.scene = scene; this.soil = SOILS[map.biome]
    this.nx = Math.ceil((W + FAR.side * 2) / CELL); this.nz = Math.ceil((H + FAR.far + FAR.near) / CELL); const n = this.nx * this.nz
    this.road = new Float32Array(n).fill(4); this.shore = new Float32Array(n).fill(4); this.surface = new Uint8Array(n); this.fluid = new Int8Array(n).fill(-1); this.flow = new Float32Array(n * 2); this.over = new Float32Array(n * 4); this.grows = new Float32Array(n).fill(this.soil.lush > .3 ? 1 : .55); this.paved = new Float32Array(n); this.open = new Float32Array(n).fill(1)
    this.decor = map.decor.map((d, i) => {
      // Nobody builds a street into the surf.
      if (scene.sea && TOWNISH.test(d.model) && d.z < edgeAt(scene.sea, d.x)) { this.drowned.add(i); return d }
      const moved = layout.kerbside.get(i); if (moved) return { ...d, x: moved.x, z: moved.z }
      if (!added.length || (d.x > 0 && d.x < W && d.z > 0 && d.z < H)) return d
      if (flooded(d, added)) this.drowned.add(i)
      const sunk = groundHeight(map.scene, W, H, d.x, d.z) - groundHeight(scene, W, H, d.x, d.z); return sunk > .01 ? { ...d, y: (d.y ?? 0) - sunk } : d
    })
    this.water(); this.roads(new Set(map.hidden)); this.patches(); this.shades()
  }
  height(x: number, z: number) { return groundHeight(this.scene, this.map.width, this.map.height, x, z) }
  private box(x0: number, z0: number, x1: number, z1: number, work: (k: number, x: number, z: number) => void) {
    const i0 = Math.max(0, Math.floor((x0 - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.ceil((x1 - this.x0) / CELL)), j0 = Math.max(0, Math.floor((z0 - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.ceil((z1 - this.z0) / CELL))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) work(j * this.nx + i, this.x0 + (i + .5) * CELL, this.z0 + (j + .5) * CELL)
  }
  /** Every spot within `reach` of a line: how far it is from it, and how far along the line. */
  private along(a: Point, b: Point, reach: number, work: (k: number, d: number, t: number, x: number, z: number) => void) {
    const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1
    this.box(Math.min(a.x, b.x) - reach, Math.min(a.z, b.z) - reach, Math.max(a.x, b.x) + reach, Math.max(a.z, b.z) + reach, (k, x, z) => { const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d <= reach) work(k, d, t, x, z) })
  }
  /** Draws the roads anew. Whatever is still closed is left out. */
  roads(closed: ReadonlySet<number>) {
    this.road.fill(4); const { map, layout } = this, kinds = Object.keys(SURFACES)
    for (const plan of layout.roads) {
      if (closed.has(plan.path)) continue
      const path = map.paths[plan.path], first = Math.max(0, plan.from), end = Math.min(path.length - 1, plan.to), made = (i: number) => { const j = Math.max(first, Math.min(end - 1, i)); return kinds.indexOf(plan.kind[j] === 'planks' ? beside(plan, j) : plan.kind[j] ?? 'dirt') }, long = (i: number) => i < first ? 1e9 : i >= end ? 1e9 : Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z)
      for (let i = first; i < end; i++) {
        const h0 = plan.half[i] ?? .9, h1 = plan.half[i + 1] ?? h0, kind = made(i); let changes = false; for (let j = i - 5; j < i + 6; j++) if (made(j) !== kind) changes = true
        this.along(path[i], path[i + 1], Math.max(h0, h1) + 2.2, (k, d, t, x, z) => {
          const s = d - (h0 + (h1 - h0) * t); if (s >= this.road[k]) return; this.road[k] = s; this.surface[k] = kind
          // Where paving ends, its last stones lie scattered and earth has come over them: no line straight across the road.
          if (changes) { let at = t * long(i) + (noise2(x * .7, z * .7, 21) - .5) * 7 + (noise2(x * 2.6, z * 2.6, 22) - .5) * 3, j = i; while (at < 0) at += long(--j); while (at > long(j)) at -= long(j++); this.surface[k] = made(j) }
        })
      }
    }
  }
  private water() {
    const { scene, shore, fluid, flow } = this, sea = scene.sea
    if (sea) { const f = FLUIDS_LIST.indexOf(sea.fluid); this.box(-1e3, -1e3, 1e3, 1e3, (k, x, z) => { const d = z - edgeAt(sea, x); if (d < 4) { shore[k] = d; fluid[k] = f; flow[k * 2 + 1] = .3 } }) }
    for (const river of scene.rivers) { const f = FLUIDS_LIST.indexOf(river.fluid), p = river.points; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; this.along(a, b, river.half + 3, (k, d) => { const s = d - river.half; if (s < shore[k]) { shore[k] = s; fluid[k] = f; const fast = 1 - .5 * Math.min(1, d / river.half) ** 2; flow[k * 2] = (b.x - a.x) / l * fast; flow[k * 2 + 1] = (b.z - a.z) / l * fast } }) } }
    for (const pool of scene.pools) {
      const f = FLUIDS_LIST.indexOf(pool.fluid), p = pool.points, xs = p.map(q => q.x), zs = p.map(q => q.z), near = new Map<number, number>()
      p.forEach((a, i) => this.along(a, p[(i + 1) % p.length], 3, (k, d) => { const o = near.get(k); if (o === undefined || d < o) near.set(k, d) }))
      this.box(Math.min(...xs) - 3, Math.min(...zs) - 3, Math.max(...xs) + 3, Math.max(...zs) + 3, (k, x, z) => {
        let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x) c = !c
        const d = near.get(k) ?? 3, s = c ? -d : d; if (s < shore[k]) { shore[k] = s; fluid[k] = f; flow[k * 2] = flow[k * 2 + 1] = 0 }
      })
    }
  }
  private lay(k: number, c: Rgb, w: number) {
    const { over } = this, q = k * 4, a = over[q + 3], sum = w + a * (1 - w); if (sum <= .001) return
    for (let i = 0; i < 3; i++) over[q + i] = (c[i] * w + over[q + i] * a * (1 - w)) / sum
    over[q + 3] = sum
  }
  private patches() {
    const { scene, map: { biome }, grows, paved, shore, fluid } = this, dim = { shadow: .72, crystal: .78, volcano: .76, swamp: .88 }[biome as string] ?? 1
    for (const p of scene.patches) {
      let c = rgb(PATCHES[p.kind]); if (p.kind !== 'snow') c = [c[0] * dim, c[1] * dim, c[2] * dim]; if (biome === 'snow' && p.kind === 'dirt') c = rgb(0xc2beb8); if (biome === 'snow' && p.kind === 'paving') c = rgb(0xb0bac4)
      const cos = Math.cos(p.rot), sin = Math.sin(p.rot), r = Math.max(p.rx, p.rz) * (p.box ? 1.45 : 1.15) + .5
      this.box(p.x - r, p.z - r, p.x + r, p.z + r, (k, x, z) => {
        const dx = x - p.x, dz = z - p.z, u = dx * cos - dz * sin, v = dx * sin + dz * cos, wob = (noise2(x * .9, z * .9, 7) - .5) * .4 + (noise2(x * 2.3, z * 2.3, 8) - .5) * .16, t = p.box ? Math.max(Math.abs(u) / p.rx, Math.abs(v) / p.rz) + wob * .16 : Math.hypot(u / p.rx, v / p.rz) + wob, w = smoothstep(1, p.box ? .93 : .66, t); if (w <= 0) return
        const row = p.kind === 'tilled' || p.kind === 'wheat' ? .84 + .2 * Math.sin(v * 7.2) : 1
        this.lay(k, [c[0] * row, c[1] * row, c[2] * row], w * (p.kind === 'pasture' ? .55 : p.kind === 'paving' ? 1 : .88)); if (p.kind === 'paving') paved[k] = Math.max(paved[k], w); if (p.kind !== 'pasture' && p.kind !== 'moss' && p.kind !== 'bloom') grows[k] = Math.min(grows[k], 1 - w)
      })
    }
    // Wet earth and sand along the water, and what its bed is made of.
    for (let k = 0; k < shore.length; k++) {
      const f = fluid[k], s = shore[k]; if (f < 0 || s > 2) continue
      const [edge, bed] = biome === 'snow' && FLUIDS_LIST[f] === 'water' ? SHINGLE : SHORES[FLUIDS_LIST[f]], x = k % this.nx, z = Math.floor(k / this.nx), wob = (noise2(x * .13, z * .13, 5) - .5) * .9, w = smoothstep(1.5 + wob, .25 + wob * .4, s)
      if (w > 0) { this.lay(k, rgb(edge), w * .9); grows[k] = Math.min(grows[k], 1 - w) } if (s < .15) this.lay(k, rgb(bed), smoothstep(.15, -.5, s))
    }
  }
  /** It is darker under trees, along walls and around towers. */
  private shades() {
    const { open, map, decor } = this, dim = (x: number, z: number, r: number, much: number) => this.box(x - r, z - r, x + r, z + r, (k, px, pz) => { const d = Math.hypot(px - x, pz - z) / r; if (d < 1) open[k] *= 1 - much * (1 - d * d) })
    decor.forEach((d, i) => { if (this.drowned.has(i)) return; const g = GIANTS[d.model], r = g ? (g.hw + g.hd) * .62 * d.scale : (SIZE[d.model] ?? .7) * d.scale * 1.25; dim(d.x, d.z, Math.max(.5, r), g ? .5 : .42) })
    for (const p of map.pads) dim(p.x, p.z, PAD_RADIUS * 1.75, .38)
    dim(map.castle.x, map.castle.z, 5, .3)
  }
  index(x: number, z: number) { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i }
  value(field: Float32Array, x: number, z: number, none = 4) { const k = this.index(x, z); return k < 0 ? none : field[k] }
  /** The fluid somebody steps into, if there is no bridge, no ice and no firm ground. */
  wetAt(x: number, z: number): Fluid | null {
    const k = this.index(x, z); if (k < 0 || this.shore[k] >= 0) return null
    const f = FLUIDS_LIST[this.fluid[k]]; if (f === 'ice' || f === 'quicksand') return null
    for (let i = 0; i < this.scene.bridges.length; i++) { const b = this.scene.bridges[i], q = bridgeFrame(b, { x, z }); if (Math.abs(q.along) <= b.length / 2 && q.side <= (this.layout.bridges[i] ?? 1.5)) return null }
    return f
  }
}
