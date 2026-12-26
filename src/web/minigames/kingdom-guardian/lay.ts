// The lie of the land: its colours in the five countries, how far everything is from water, wood and rock, and how high the
// ground lies. The picture, the plants and the small map all read it from here; the rules never do.
import type { Mood } from '../interstellar-defense/scene/shade'
import { onDeck, shapeDistance, type BattleMap, type Biome } from './maps'
import { clamp, noise2 } from './rng'

export interface Palette {
  grass: string; dry: string; shade: string; sand: string; rock: string; dirt: string; dust: string; wet: string
  water: string; deep: string; foam: string; lava?: true; ice?: true
  /** Tints laid over boulders, leaves and blades of grass. */
  stone: string; leaf: string; blade: string; tip: string
  /** What settles on roofs and rocks, and how much of it. */
  cap: string; capped: number
  mood: Mood
  /** The sky from the zenith to the horizon, its clouds in the light and in the shade, and the mountains far away. */
  zenith: string; horizon: string; cloud: string; dusk: string; peaks: string; snowline: number; clouded: number
}
export const PALETTES: Record<Biome, Palette> = {
  meadow: {
    grass: '#6f7f4c', dry: '#949160', shade: '#4d613a', sand: '#cdb684', rock: '#8f8a7e', dirt: '#7b6a54', dust: '#c4ae88', wet: '#64543c', water: '#5a95a6', deep: '#2a5b73', foam: '#eef6f6',
    stone: '#99958a', leaf: '#667a45', blade: '#536838', tip: '#a8ae68', cap: '#7f8c54', capped: .32,
    mood: { sun: '#ffe9c4', sky: '#a9c9f2', ground: '#64703f', haze: '#bcd2e4', way: [.52, .74, .43], strength: 1.12 },
    zenith: '#3f7ec4', horizon: '#c4dcec', cloud: '#fffaf0', dusk: '#a9b9cf', peaks: '#7f97b4', snowline: .62, clouded: .48,
  },
  valley: {
    grass: '#5d734a', dry: '#83895a', shade: '#3e533c', sand: '#a99c79', rock: '#7e858c', dirt: '#6a5b4a', dust: '#b5a588', wet: '#4d4434', water: '#4c8590', deep: '#214c5c', foam: '#e6f3f2',
    stone: '#828a93', leaf: '#4a6647', blade: '#445a37', tip: '#909c65', cap: '#64784e', capped: .55,
    mood: { sun: '#fff0d2', sky: '#a6c3dc', ground: '#4f5f45', haze: '#a9c2cc', way: [-.48, .72, .5], strength: 1.05 },
    zenith: '#4a7fae', horizon: '#c3d6da', cloud: '#fbf8f0', dusk: '#93a6b6', peaks: '#5f7a86', snowline: .5, clouded: .62,
  },
  desert: {
    grass: '#ae9a6b', dry: '#cbb083', shade: '#8d8559', sand: '#d6bf93', rock: '#9c7c62', dirt: '#a48a6c', dust: '#dcc49c', wet: '#84694e', water: '#5a9b9a', deep: '#286472', foam: '#f3f8ee',
    stone: '#b69278', leaf: '#728046', blade: '#878150', tip: '#bfb07c', cap: '#d6c29a', capped: .45,
    mood: { sun: '#ffe9cb', sky: '#bccde6', ground: '#94795a', haze: '#e0d0b4', way: [.6, .64, .46], strength: 1.12 },
    zenith: '#5b93c9', horizon: '#f2dcb6', cloud: '#fff6e4', dusk: '#d9bfa2', peaks: '#c0957a', snowline: 9, clouded: .22,
  },
  snow: {
    grass: '#dfe8f0', dry: '#cfdbe6', shade: '#a9bccf', sand: '#c2cfdc', rock: '#7f8a9a', dirt: '#8f8580', dust: '#e9eff5', wet: '#8a9aa8', water: '#a9cfe0', deep: '#5d92b4', foam: '#ffffff', ice: true,
    stone: '#8b95a4', leaf: '#40605a', blade: '#8a8f78', tip: '#cfd2b8', cap: '#f0f5fa', capped: .96,
    mood: { sun: '#ffe6c8', sky: '#a9c4ee', ground: '#93a6c0', haze: '#cfdcec', way: [-.56, .56, .5], strength: .98 },
    zenith: '#5f8fc6', horizon: '#dfe8f2', cloud: '#fffdf8', dusk: '#a9b8d0', peaks: '#8fa3c2', snowline: .12, clouded: .56,
  },
  volcano: {
    grass: '#7b767b', dry: '#989193', shade: '#5b575e', sand: '#827678', rock: '#4a444b', dirt: '#97857c', dust: '#aa9f9b', wet: '#332a2c', water: '#ff8a2c', deep: '#e0480e', foam: '#ffd070', lava: true,
    stone: '#5a5058', leaf: '#7a3f34', blade: '#5c4a40', tip: '#94705a', cap: '#3f373a', capped: .5,
    mood: { sun: '#ffd9b0', sky: '#b9a8b6', ground: '#8f6656', haze: '#9c8580', way: [.54, .6, -.5], strength: 1.12 },
    zenith: '#4f4458', horizon: '#c98f74', cloud: '#e0a890', dusk: '#5d4a56', peaks: '#54434e', snowline: 9, clouded: .7,
  },
}

const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }
/** Distances beyond this many metres do not matter to anybody. */
export const SPAN = 8
export const WATER_Y = -.42
/** A deck reaches this far under its kerb, and its bank is this steep. */
export const KERB = .5, BANK = .4
/** Behind the core the ground is the kingdom's own: this many metres past the end of the field its wall begins. */
export const HOME = 6

export interface Lay {
  lakeAt(x: number, z: number): number; woodAt(x: number, z: number): number; ridgeAt(x: number, z: number): number
  /** How far a point is from the lanes the horde comes in by, beyond the edge of the map. */
  laneAt(x: number, z: number): number
  height(x: number, z: number): number
}
export function layOf(map: BattleMap): Lay {
  const { w, h, shapes, hurdles, spec } = map
  const of = (kind: string) => shapes.filter(s => s.kind === kind)
  const lakes = of('lake'), woods = of('wood'), ridges = of('ridge'), brooks = hurdles.filter(o => o.kind === 'brook')
  const least = (list: typeof shapes, x: number, z: number) => { let d = SPAN; for (const s of list) d = Math.min(d, shapeDistance(s, x, z, spec.seed)); return d }
  const lakeAt = (x: number, z: number) => {
    let d = Math.max(least(lakes, x, z), onDeck(map.crossings, x, z, KERB))
    for (const o of brooks) {
      const dx = o.x2 - o.x1, dz = o.z2 - o.z1, l = Math.hypot(dx, dz) || 1, u = clamp(((x - o.x1) * dx + (z - o.z1) * dz) / (l * l), -1.5 / l, 1 + 1.5 / l)
      const wind = Math.sin(u * l * .8) * .22
      const q = Math.abs(-(x - o.x1) * dz / l + (z - o.z1) * dx / l + wind)
      const over = Math.max(0, Math.abs(((x - o.x1) * dx + (z - o.z1) * dz) / l - l / 2) - l / 2 - 1.5)
      d = Math.min(d, Math.hypot(q, over) - .78)
    }
    return d
  }
  const woodAt = (x: number, z: number) => least(woods, x, z), ridgeAt = (x: number, z: number) => least(ridges, x, z)
  const laneAt = (x: number, z: number) => {
    let d = Infinity
    for (const g of map.gates) {
      const u = clamp(-(x - g.x) * g.dx - (z - g.z) * g.dz, 0, 90)
      // The lane winds away between the hills instead of running straight to the horizon.
      const bend = Math.sin(u * .055 + g.x) * u * .16
      d = Math.min(d, Math.hypot(x - g.x + g.dx * u - g.dz * bend, z - g.z + g.dz * u + g.dx * bend))
    }
    return d
  }
  const height = (x: number, z: number) => {
    const lake = lakeAt(x, z), wood = woodAt(x, z), ridge = ridgeAt(x, z)
    if (onDeck(map.crossings, x, z, KERB) > -.01) return 0
    let y = 0
    // A ridge is a block of rock with steep sides and a top that still carries grass.
    if (ridge < .5) y = Math.max(y, ease((.35 - ridge) / 1.5) * (1.7 + 1.5 * noise2(x * .24, z * .24, spec.seed + 5)) + ease((-1 - ridge) / 3.4) * (.5 + 1.1 * noise2(x * .5, z * .5, spec.seed + 7)))
    if (wood < .6) y = Math.max(y, .5 * ease((.6 - wood) / 2) * (.6 + .8 * noise2(x * .3, z * .3, spec.seed + 6)))
    const side = Math.max(-x, x - w), out = Math.max(side, -z, z - h)
    if (out > 0) {
      const lane = ease((laneAt(x, z) - 9) / 10), far = ease(out / 46), home = ease((z - h + 2) / 10)
      const swell = noise2(x * .06 + 9, z * .06 + 9, spec.seed + 11), knoll = noise2(x * .022 + 5, z * .022 + 5, spec.seed + 12)
      // The country rises to all sides, gently behind the core, where people live.
      const wild = ease((out - .4) / 9) * (1.2 + 9 * far * (.35 + knoll) + 15 * ease((out - 34) / 60) * knoll) * (.4 + .95 * swell)
      const town = ease((out - 14) / 30) * 5.5 * (.4 + .8 * swell) + ease((side - 2) / 24) * 4 * swell
      y = Math.max(y, lane * (wild * (1 - home) + town * home) * ease((lake + .4) / 4))
    }
    if (lake < 1) y = Math.min(y, 0) - 1.6 * ease((1 - lake) / 3.4)
    return y
  }
  return { lakeAt, woodAt, ridgeAt, laneAt, height }
}
