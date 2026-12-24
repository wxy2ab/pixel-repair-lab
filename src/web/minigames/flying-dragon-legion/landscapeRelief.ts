import { Batch, dice, mix, saturate, shade, smooth } from './landscapeMesh'
import { H, W, distanceToLine, type Field, type Point, type Theme } from './maps'

const green = [0x468960, 0xacc953, 0xd6ae69, 0x407b57, 0x8eba43, 0x747782, 0x50ddd1, 0x1683bc] as const
// Meadow shadow & sun, road, canopy shadow & sun, cliff, shallows, channel
const palette: Record<Theme, readonly number[]> = {
  meadow: green,
  forest: [0x328264, 0x9ec74f, 0xd8ad6a, 0x1b695b, 0x8cc447, 0x717789, 0x55e4ce, 0x0b80b4],
  mountain: [0x4a7970, 0xa8bd65, 0xc4a776, 0x31585c, 0x6e9b62, 0x797584, 0x5ac8d0, 0x2674a0],
  autumn: [0x7e8b47, 0xd9ae52, 0xd5965b, 0xa24531, 0xffbc24, 0x8f7875, 0x78c9a9, 0x34849a],
  maple: [0x5b8940, 0xda9b40, 0xe0ac70, 0x9f3137, 0xff8e31, 0x817478, 0x67dcbb, 0x2a83b2],
  snow: [0x87b7cc, 0xe2f3ff, 0xaaa3a3, 0x346079, 0x66a598, 0x646485, 0xb5f9ff, 0x3f94bd],
  desert: [0xbb723d, 0xffd58a, 0xe6a268, 0x4b7a54, 0xb2c053, 0xae633e, 0x74e9c4, 0x218ab1],
  lava: [0x3f293d, 0x89706d, 0xa46e56, 0x75272f, 0xef522c, 0x544255, 0xff5623, 0xffcc23],
  marsh: [0x2c5d52, 0x91a54f, 0xb89c73, 0x235458, 0x84a649, 0x655d67, 0x88cdaa, 0x328d83],
  city: [0x458365, 0x9cbf63, 0xc7ad8b, 0x325969, 0x659a58, 0x716378, 0x65d7d1, 0x247693],
  sea: [0x479b65, 0xd0d461, 0xe3c17d, 0x277c54, 0x86c445, 0x8a7676, 0x81e9c9, 0x087bc3],
  waste: [0x776362, 0xb59668, 0xe7ad64, 0x934242, 0xcdb064, 0x71565c, 0x9eddb9, 0x3672a0],
}

const noiseGrid = Float32Array.from({ length: 65536 }, dice(564))
function noise(x: number, z: number) {
  const u = Math.floor(x), v = Math.floor(z), tx = smooth(0, 1, x - u), tz = smooth(0, 1, z - v)
  const a = u & 255, b = u + 1 & 255, c = (v & 255) << 8, d = (v + 1 & 255) << 8
  return (noiseGrid[a + c] * (1 - tx) + noiseGrid[b + c] * tx) * (1 - tz) +
    (noiseGrid[a + d] * (1 - tx) + noiseGrid[b + d] * tx) * tz
}
const margin = 3
// Nonuniform sampling in the distance. At the boundary, every vertex still meets its neighbour.
const outer = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 27, 30, 34, 38, 42, 46, 50, 56, 62, 70, 78, 88, 100, 115, 132, 150, 179]
const axis = (size: number, rate: number) => [
  ...outer.map(a => -a - margin).reverse(),
  ...Array.from({ length: (size + 2 * margin) * rate + 1 }, (_, i) => i / rate - margin),
  ...outer.map(a => size + a + margin),
]
const edge = (x: number, z: number) => Math.max(-x, -z, x - W, z - H)
export const waterline = -.77

/** Heights in model metres at the default scale, queried by simulation coordinate.
 * Soldiers use precisely the same triangle as the ground mesh. No sampling of decorative meshes. */
export class Relief {
  land: readonly number[]
  theme: Theme
  roads: Point[][]
  readonly field: Field
  readonly crossings: Field['bridges']
  private rate: number
  private x: number[]
  private z: number[]
  private height: Float32Array
  private color: Uint32Array
  private rivers: { line: Point[]; width: number }[]
  private pads: Point[]
  private walls: Point[][]
  constructor(field: Field, quality: number) {
    this.theme = field.map.theme
    this.field = field
    // The navigation raster accepts whole cells whose centres are inside a bridge.
    // Align each parapet with those cell edges, including odd-width bridges.
    this.crossings = field.bridges.map(({ at: [x, z], length, width, angle }) => {
      const x0 = Math.ceil(x - length / 2 - .5), x1 = Math.floor(x + length / 2 + .5)
      const z0 = Math.ceil(z - width / 2 - .5), z1 = Math.floor(z + width / 2 + .5)
      return { at: [(x0 + x1) / 2, (z0 + z1) / 2], length: x1 - x0, width: z1 - z0, angle }
    })
    this.land = palette[this.theme] ?? green
    this.rate = quality === 0 ? 1 : 2
    this.x = axis(W, this.rate)
    this.z = axis(H, this.rate)
    this.height = new Float32Array(this.x.length * this.z.length)
    this.color = new Uint32Array(this.height.length)
    this.roads = field.lanes.map(l => [field.cores[0], ...l.way, field.cores[1]])
    this.pads = [...field.slots[0], ...field.slots[1]]
    this.walls = []
    for (const w of field.walls) {
      const line = this.walls[w.line] ??= [[w.ax, w.ay]]
      line.push([w.bx, w.by])
    }
    this.rivers = field.rivers.map(({ points, width }) => {
      const p = [...points].sort((a, b) => a[1] - b[1])
      return { width, line: [[p[0][0], -16], ...p, [p[p.length - 1][0], H + 30]] }
    })
    for (let j = 0; j < this.z.length; j++) for (let i = 0; i < this.x.length; i++) {
      this.sample(j * this.x.length + i, this.x[i], this.z[j])
    }
  }
  shore(x: number, z: number) {
    let d = 1000
    for (const r of this.rivers) d = Math.min(d, distanceToLine(x, z, r.line) - r.width / 2)
    for (const h of this.field.hills) if (h.kind === 'lake' || h.kind === 'oasis') {
      d = Math.min(d, Math.hypot(x - h.at[0], z - h.at[1]) - h.r * (h.kind === 'oasis' ? .73 : 1))
    }
    return d
  }
  road(x: number, z: number) {
    let d = 1000
    for (const line of this.roads) d = Math.min(d, distanceToLine(x, z, line))
    return d
  }
  pad(x: number, z: number) {
    let dist = 1000
    for (const p of this.pads) dist = Math.min(dist, Math.sqrt((x - p[0]) ** 2 + (z - p[1]) ** 2) - 2.1)
    for (const p of this.field.cores) dist = Math.min(dist, Math.sqrt((x - p[0]) ** 2 + (z - p[1]) ** 2) - 3.5)
    for (const l of this.walls) dist = Math.min(dist, distanceToLine(x, z, l) - 1.25)
    return dist
  }
  bridge(x: number, z: number) {
    for (const b of this.crossings) {
      if (Math.abs(x - b.at[0]) <= b.length / 2 && Math.abs(z - b.at[1]) <= b.width / 2) return b
    }
    return undefined
  }
  private sample(index: number, x: number, z: number) {
    const [shadeGrass, sunGrass, dirt, , , stone] = this.land
    const distant = edge(x, z), d = this.shore(x, z)
    const rough = noise(x * .41, z * .41), grain = noise(x * 1.8, z * 1.8)
    const brush = noise(x * .124, z * .124), cloud = noise(x * .051, z * .051)
    const ridge = smooth(14, 61, distant), forest = smooth(-1, 7, distant)
    let altitude = (brush - .38) * 2.4 + (cloud - .45) * 3.3 + (rough - .5) * .3
    const ledge = smooth(8, 22, distant)
    altitude += forest * (rough + brush * 2.8 + cloud * 8) + ledge * (rough * 3 + brush * 7 + cloud * 4)
    altitude += ridge * ((1 - Math.abs(cloud * 2 - 1)) ** 3 * 30 + (noise(x * .033, z * .02) + brush * .35) * 37)
    let stoneFactor = .8 * ridge + ledge * (.33 + .46 * grain) + (.65 + .35 * grain) * forest * smooth(.52, .92, brush)
    for (const h of this.field.hills) if (h.kind !== 'lake' && h.kind !== 'oasis') {
      const dist = Math.hypot(x - h.at[0], z - h.at[1])
      const rise = smooth(0, h.r * .84, h.r - dist - .33)
      altitude += rise * h.r * (h.kind === 'hill' ? 1.65 + .9 * rough : .48)
      if (h.kind === 'hill') stoneFactor = Math.max(stoneFactor, smooth(.01, .25, rise) * (.72 + .4 * grain))
    }
    const pad = distant > 7 ? 12 : this.pad(x, z)
    const road = distant > 7 ? 12 : this.road(x, z)
    altitude *= smooth(.15, 2, pad) * (.48 + .52 * smooth(.4, 4, road))
    altitude *= smooth(.08, 4.6, d)
    // Fields run up to the two ramps. The actual river bed is recessed below the waterline.
    let terrain = mix(shadeGrass, sunGrass, saturate((brush * .36 + cloud * .32 + rough * .22 + grain * .1) * 1.55 - .16))
    const worn = 1 - smooth(1.6, 3.15, road + (rough - .5) * .82 + (grain - .5) * .42)
    const trampled = .72 * (1 - smooth(-.6, 1.25, pad))
    const rut = 1 - smooth(.02, .6, Math.abs(road - .94))
    terrain = mix(terrain, shade(dirt, .93 + .16 * grain - rut * .12), Math.max(worn, trampled))
    terrain = mix(terrain, stone, saturate(stoneFactor))
    terrain = mix(terrain, 0xdef3f9, this.theme === 'lava' || this.theme === 'desert' ? 0 : smooth(34, 56, altitude + brush * 8))
    const shore = d + (rough - .5) * .26
    const under = smooth(-.23, -1.32, shore)
    altitude -= under * 2.1
    if (Math.abs(d) <= 2.9) {
      // A river bend may graze the corner of an open navigation cell. Every
      // exposed corner stays dry, even at the coarsest terrain resolution.
      for (let j = Math.ceil(z) - 1; j <= Math.floor(z); j++) for (let i = Math.ceil(x) - 1; i <= Math.floor(x); i++) {
        if (i >= 0 && j >= 0 && i < W && j < H && this.field.rock[j * W + i] === 0 && !this.bridge(i + .5, j + .5)) {
          altitude = Math.max(waterline + .14, altitude)
        }
      }
    }
    terrain = mix(terrain, mix(0xd1ae73, stone, rough * .65), 1 - smooth(-.15, 1.05, shore))
    const ao = (.67 + smooth(-.2, 1, pad) * .33) * (.75 + smooth(-.5, 1.5, shore) * .25)
      * (1 - smooth(1, 20, distant) * .52 + ridge * .34)
    this.height[index] = altitude
    this.color[index] = shade(terrain, ao * (.88 + .14 * grain + .14 * brush))
  }
  private coord(t: number, size: number, axis: number[]) {
    if (t >= -margin && t <= size + margin) return outer.length + (t + margin) * this.rate
    if (t < axis[0]) return 0
    for (let i = t < -margin ? 0 : axis.length - outer.length - 1; i < axis.length - 1; i++)
      if (axis[i + 1] > t) return i + (t - axis[i]) / (axis[i + 1] - axis[i])
    return axis.length - 1.001
  }
  bed(x: number, z: number) {
    const fx = this.coord(x, W, this.x), fz = this.coord(z, H, this.z)
    const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j
    const w = this.x.length, p = i + w * j, h = this.height
    return a + b < 1
      ? h[p] * (1 - a - b) + h[p + 1] * a + h[p + w] * b
      : h[p + w + 1] * (a + b - 1) + h[p + 1] * (1 - b) + h[p + w] * (1 - a)
  }
  walk(x: number, z: number) {
    const bridge = this.bridge(x, z)
    return bridge ? deck(x, bridge.at[0], bridge.length) : this.bed(x, z)
  }
  *chunks() {
    const w = this.x.length, h = this.z.length
    const tile = Math.ceil(w / 4)
    for (let top = 0; top < h - 1; top += tile) for (let left = 0; left < w - 1; left += tile) {
      const ground = new Batch(), width = Math.min(tile, w - left - 1) + 1
      for (let j = top; j <= Math.min(h - 1, top + tile); j++) for (let i = left; i < left + width; i++) {
        const p = i + j * w, x = this.x[i] * 2, z = this.z[j] * 2
        const a = i > 0 && i < w - 1 ? (this.height[p - 1] - this.height[p + 1]) / (this.x[i + 1] - this.x[i - 1]) * .5 : 0
        const b = j > 0 && j < h - 1 ? (this.height[p - w] - this.height[p + w]) / (this.z[j + 1] - this.z[j - 1]) * .5 : 0
        const d = Math.hypot(a, b, 1)
        const k = ground.vert(x, this.height[p], z, this.color[p], a / d, 1 / d, b / d)
        ground.uv.push(x / 12, z / 12)
        if (i > left && j > top) ground.indices.push(k - width - 1, k - 1, k - width, k - 1, k, k - width)
      }
      yield ground
    }
  }
}
export function deck(x: number, centre: number, length: number) {
  const t = saturate(.5 + (x - centre) / length)
  return .19 + Math.sin(Math.PI * t) * Math.min(1.12, length * .108)
}
