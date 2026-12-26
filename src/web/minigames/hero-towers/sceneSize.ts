// How large the scenery is drawn. Towers, heroes and troops have grown since the maps were planned, and a cottage no taller than the
// knight at its door makes a battlefield look like a model railway. So houses, tents, carts, lamps and trees are drawn larger than
// they were planned, each as far as its own place allows: never onto a road, a tower pad or a neighbour, and never so tall that it
// hides a road or a pad behind it.
// Purely for show: the rules keep the planned sizes, and a hero still chops a tree from where he always stood.
import { castleFootprint, SIZE } from './scenery'
import { PAD_RADIUS } from './geo'
import { ROAD_SHOULDER, type RoadLayout } from './roads'
import type { Decor, MapDef, Point } from './types'

/** How many times as wide and as high as planned. */
export interface Drawn { wide: number; high: number }

/** What a model would grow to with nothing in its way: [width, height]. Models that are not listed keep their size. */
const GROW: Record<string, [wide: number, high: number]> = {
  // Where people live. In a street there is no room to the sides, so its houses get another storey instead.
  house: [1.42, 1.5], adobe: [1.42, 1.5], palmhut: [1.28, 1.36], mushhouse: [1.36, 1.42], witchhut: [1.28, 1.34], tent: [1.5, 1.6], stall: [1.38, 1.42],
  townhouse: [1.25, 1.45], rowhouse: [1.15, 1.42], citytower: [1.1, 1.22], belltower: [1.1, 1.16], cathedral: [1.04, 1.12],
  windmill: [1.32, 1.32], millruin: [1.25, 1.3], watermill: [1.3, 1.3], lighthouse: [1.25, 1.25], mine: [1.3, 1.4], forge: [1.14, 1.2],
  // Sections of a wall join end to end and can only grow upwards.
  citywall: [1, 1.4], citywalltower: [1.12, 1.42], gatehouse: [1, 1.34], wallbreach: [1, 1.34], fence: [1, 1.35], ironfence: [1, 1.3],
  // What they use, and what they put up.
  cart: [1.55, 1.55], boat: [1.65, 1.65], pier: [1.25, 1.1], campfire: [1.25, 1.2], haystack: [1.4, 1.45], scarecrow: [1.25, 1.3], signpost: [1.3, 1.4],
  lamp: [1.2, 1.45], spiritlamp: [1.2, 1.4], flag: [1.25, 1.4], logs: [1.35, 1.35], bookshelf: [1.25, 1.35], fountain: [1.25, 1.3], shrine: [1.3, 1.36],
  statue: [1.15, 1.2], menhir: [1.15, 1.2], grave: [1.25, 1.3], ruin: [1.1, 1.2], wheat: [1.1, 1.3], camel: [1.4, 1.4], sheep: [1.15, 1.15],
  // Plants.
  oak: [1.2, 1.28], pine: [1.2, 1.3], snowpine: [1.2, 1.3], maple: [1.2, 1.28], palm: [1.2, 1.3], appletree: [1.35, 1.4], deadtree: [1.2, 1.28],
  cactus: [1.2, 1.25], bush: [1.15, 1.2], mushroom: [1.2, 1.2], reeds: [1.1, 1.2], thorn: [1.1, 1.15],
}
const PLANTS = new Set(['oak', 'pine', 'snowpine', 'maple', 'palm', 'appletree', 'deadtree', 'cactus', 'bush', 'mushroom', 'reeds', 'thorn', 'wheat'])
/** They stand on the road or right beside it by design. */
const ON_ROAD = new Set(['citywall', 'citywalltower', 'gatehouse', 'wallbreach', 'lamp', 'spiritlamp', 'signpost', 'flag', 'fence', 'ironfence'])
const AFLOAT = new Set(['boat', 'pier', 'reeds'])
/** Sails and wheels turn inside the model. Stretched one way only, they would change their length on the way round. */
const TURNING = new Set(['windmill', 'watermill', 'lighthouse', 'camel', 'sheep'])
/** A house may get this much slimmer than it was built, a wall as much as it likes. */
const SLIM = 1.3
/** Ground hidden behind a thing for every metre of its height, seen from the usual camera. */
const HIDES = .615
const NONE: Drawn = { wide: 1, high: 1 }

/** What a piece grows to where nobody has planned anything, such as the woods beyond the map. */
export function freely(model: string): Drawn {
  const g = GROW[model]
  return g ? { wide: g[0], high: g[1] } : NONE
}

/** The size of every piece of scenery: `tall` is the height of a model, `shore` the distance to the nearest water, negative in it. */
export function drawnSizes(map: MapDef, decor: readonly Decor[], roads: RoadLayout | undefined, tall: (model: string) => number, shore: (x: number, z: number) => number): Drawn[] {
  // What has to stay free, and what has to stay in sight.
  const keep: { x: number; z: number; r: number; road: boolean }[] = []
  for (const r of roads?.roads ?? []) {
    const pts = map.paths[r.path]
    for (let i = Math.max(0, r.from); i <= Math.min(pts.length - 1, r.to); i++) keep.push({ x: pts[i].x, z: pts[i].z, r: r.half[i] + ROAD_SHOULDER, road: true })
  }
  if (!roads) for (const path of map.paths) for (const p of path) keep.push({ x: p.x, z: p.z, r: 2, road: true })
  const free = (p: Point, r: number) => keep.push({ x: p.x, z: p.z, r, road: false })
  for (const p of map.pads) free(p, PAD_RADIUS * 1.35)
  for (const e of map.entrances) free(e, 2.6)
  for (const c of map.caves) free(c, 2.4)
  for (const v of map.vignettes) free(v, 1.5 * v.size)
  for (const w of map.wonder?.spots ?? []) { free(w, w.r); free(w.stand, .7) }
  const c = castleFootprint(map.scene.castle.style, map.castle), cos = Math.cos(c.rot), sin = Math.sin(c.rot)
  const toCastle = (p: Point) => {
    const dx = p.x - c.x, dz = p.z - c.z
    return Math.hypot(Math.max(0, Math.abs(dx * cos - dz * sin) - c.hw), Math.max(0, Math.abs(dx * sin + dz * cos) - c.hd))
  }
  const sizeOf = (d: Decor) => (SIZE[d.model] ?? .6) * d.scale
  const CELL = 6, cells = new Map<string, number[]>()
  const key = (x: number, z: number) => Math.floor(x / CELL) + ':' + Math.floor(z / CELL)
  decor.forEach((d, i) => { const k = key(d.x, d.z), list = cells.get(k); if (list) list.push(i); else cells.set(k, [i]) })

  return decor.map((d, i) => {
    const grow = GROW[d.model]
    if (!grow) return NONE
    const r = sizeOf(d), plant = PLANTS.has(d.model), posted = ON_ROAD.has(d.model)
    // The front edge frames the picture from below. It stays low.
    const front = d.z > map.height - .5
    let room = Infinity
    if (!posted) {
      for (const o of keep) room = Math.min(room, Math.hypot(o.x - d.x, o.z - d.z) - o.r)
      room = Math.min(room, toCastle(d) - .3)
      if (!AFLOAT.has(d.model)) { const s = shore(d.x, d.z); if (s > 0) room = Math.min(room, s - .1) }
      // Two houses share the gap between them. Crowns of trees may touch.
      const ci = Math.floor(d.x / CELL), cj = Math.floor(d.z / CELL)
      for (let a = ci - 1; a <= ci + 1; a++) for (let b = cj - 1; b <= cj + 1; b++) for (const j of cells.get(a + ':' + b) ?? []) {
        const o = decor[j]
        if (j === i || (plant && PLANTS.has(o.model))) continue
        const other = sizeOf(o), more = other * ((GROW[o.model]?.[0] ?? 1) - 1), own = r * (grow[0] - 1)
        room = Math.min(room, r + Math.max(0, Math.hypot(o.x - d.x, o.z - d.z) - r - other) * (own / (own + more || 1)))
      }
    }
    let wide = posted ? grow[0] : Math.max(1, Math.min(grow[0], room / r)), high = grow[1]
    if (!posted) high = Math.min(high, Math.max(wide, 1) * SLIM)
    // Nothing gets so tall that a road or a pad vanishes behind it, unless it was that tall before.
    const h = tall(d.model) * d.scale, half = r * wide * (plant ? .55 : .8)
    if (!posted && h * high > 1.6) for (const o of keep) {
      const back = d.z - o.z
      if (back <= 0 || back > h * high * HIDES + o.r + 1 || Math.abs(o.x - d.x) > o.r * .7 + half) continue
      high = Math.min(high, Math.max(1, (back - o.r * .8) / HIDES / h))
    }
    if (front) high = Math.min(high, 1.05)
    if (TURNING.has(d.model)) wide = high = Math.min(wide, high)
    return { wide: Math.min(wide, high * 1.12), high }
  })
}
