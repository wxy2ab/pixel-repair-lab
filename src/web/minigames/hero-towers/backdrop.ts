// The country around a battlefield: rivers run on past the map's edge, and its woods, crags or streets carry on as far as the
// camera can see. It is worked out from the planned scenery when a level is drawn; the game's rules never look at it.
import { edgeAt, seeded } from './geo'
import { GIANTS, groundHeight, SIZE } from './scenery'
import type { Decor, MapDef, Point, River, SceneDef } from './types'

/** Metres of dressed country beyond the map's sides, its far edge and its near edge. The camera shows nothing further out. */
export const DRESSED = { side: 46, far: 44, near: 16 }
/** What a landscape may be continued with; set pieces and anything with a story stay unique. */
const FILL = new Set(['oak', 'pine', 'snowpine', 'palm', 'maple', 'deadtree', 'mushroom', 'crag', 'hoodoo', 'cactus', 'lavarock', 'rock', 'stalagmite',
  'crystal', 'bush', 'thorn', 'townhouse', 'rowhouse', 'citytower', 'belltower', 'cliff'])
const LOW = new Set(['bush', 'thorn', 'rock', 'mushroom', 'crystal'])
const TOWN = new Set(['townhouse', 'rowhouse', 'citytower', 'belltower'])
const FULL = Math.PI * 2

const outside = (map: MapDef, x: number, z: number) => Math.hypot(Math.max(-x, x - map.width, 0), Math.max(-z, z - map.height, 0))
const reachOf = (d: Decor) => GIANTS[d.model] ? (GIANTS[d.model].hw + GIANTS[d.model].hd) / 2 * d.scale : (SIZE[d.model] ?? .8) * d.scale * .8
function within(pts: Point[], x: number, z: number) {
  let c = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
    if ((pts[i].z > z) !== (pts[j].z > z) && x < (pts[j].x - pts[i].x) * (z - pts[i].z) / (pts[j].z - pts[i].z) + pts[i].x) c = !c
  return c
}

/** The scene with every river that leaves the map carried on to the horizon, round whatever giant stands in its way. */
export function runOn(map: MapDef): { scene: SceneDef; added: { points: Point[]; half: number }[] } {
  const { scene } = map
  const added: { points: Point[]; half: number }[] = []
  const flats = [...scene.flats]
  const giants = map.decor.filter(d => GIANTS[d.model]).map(d => ({ x: d.x, z: d.z, r: reachOf(d) }))
  giants.push({ x: map.castle.x, z: map.castle.z, r: 4 }, ...map.entrances.map(e => ({ x: e.x, z: e.z, r: 2.5 })))
  const rivers = scene.rivers.map((river): River => {
    const points = [...river.points]
    for (const front of [true, false]) {
      const end = front ? points[0] : points[points.length - 1], back = front ? points[Math.min(3, points.length - 1)] : points[Math.max(0, points.length - 4)]
      if (outside(map, end.x, end.z) <= 0 || scene.pools.some(p => within(p.points, end.x, end.z))) continue
      if (scene.sea && end.z < edgeAt(scene.sea, end.x) + 1) continue
      // Against a mountainside it springs from the cliff's foot.
      if (scene.massif && end.z < edgeAt(scene.massif, end.x) + 2) continue
      const out = Math.atan2(end.x < 0 ? -1 : end.x > map.width ? 1 : 0, end.z < 0 ? -1 : end.z > map.height ? 1 : 0)
      const straight = Math.atan2(end.x - back.x, end.z - back.z)
      let best = straight, bestScore = -Infinity
      for (const turn of [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2]) {
        const a = straight + turn, away = Math.cos(a - out)
        if (away < .35) continue
        let room = 9
        for (let t = 2; t < 56; t += 2) for (const g of giants) room = Math.min(room, Math.hypot(end.x + Math.sin(a) * t - g.x, end.z + Math.cos(a) * t - g.z) - g.r - river.half)
        const score = Math.min(room, 3) * 2 + away - Math.abs(turn) * .8
        if (score > bestScore) { bestScore = score; best = a }
      }
      const run: Point[] = [], phase = scene.seed % 7
      let x = end.x, z = end.z
      for (let t = 1.5; t < 72; t += 1.5) {
        // It turns onto its new course gently and winds a little on the way.
        const k = Math.min(1, t / 6), a = straight + Math.atan2(Math.sin(best - straight), Math.cos(best - straight)) * k + Math.sin(t * .16 + phase) * .35 * k
        x += Math.sin(a) * 1.5
        z += Math.cos(a) * 1.5
        run.push({ x, z })
        flats.push([x, z, river.half + 1.1])
        if (x < -DRESSED.side - 8 || x > map.width + DRESSED.side + 8 || z < -DRESSED.far - 8 || z > map.height + DRESSED.near + 8) break
      }
      added.push({ points: [end, ...run], half: river.half })
      if (front) points.unshift(...run.slice().reverse())
      else points.push(...run)
    }
    return { ...river, points }
  })
  return { scene: { ...scene, rivers, flats }, added }
}

/** Woods, crags and streets beyond the planned scenery, each piece taken after its nearest neighbour inside. `tall` gives a
 * model's height, so that nothing in front of the map rises over the battle. */
export function planBackdrop(map: MapDef, scene: SceneDef, tall: (model: string) => number): Decor[] {
  const { width: W, height: H } = map
  const rng = seeded((scene.seed * 48271 + 11) >>> 0)
  const plants = map.decor.filter(d => FILL.has(d.model) && outside(map, d.x, d.z) > 0)
  // The near edge is only fringed with bushes, so the front is modelled on whatever grows round the other sides.
  const full = plants.filter(d => !LOW.has(d.model) && !TOWN.has(d.model) && d.model !== 'cliff')
  if (!plants.length) return []
  const out: Decor[] = []
  const cells = new Map<string, { x: number; z: number; r: number }[]>()
  const CELL = 6
  const put = (x: number, z: number, r: number) => {
    const reach = Math.ceil(r / CELL), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
    for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) {
      const key = i + ':' + j, list = cells.get(key)
      if (list) list.push({ x, z, r })
      else cells.set(key, [{ x, z, r }])
    }
  }
  for (const d of map.decor) if (outside(map, d.x, d.z) > 0 || GIANTS[d.model]) put(d.x, d.z, reachOf(d))
  put(map.castle.x, map.castle.z, 3.6)
  for (const e of map.entrances) { put(e.x, e.z, 2.4); put(e.x - Math.sin(e.rot) * 2.6, e.z - Math.cos(e.rot) * 2.6, 2.6) }
  for (const c of map.caves) put(c.x, c.z, 2.4)
  const wet = (x: number, z: number, r: number) => {
    if (scene.sea && z < edgeAt(scene.sea, x) + r + .8) return true
    for (const p of scene.pools) {
      if (within(p.points, x, z)) return true
      for (const q of p.points) if (Math.hypot(q.x - x, q.z - z) < r + .7) return true
    }
    for (const v of scene.rivers) for (const q of v.points) if (Math.hypot(q.x - x, q.z - z) < v.half + r + .5) return true
    return false
  }
  // Pieces further out are larger and stand further apart: they are seen small, and fewer of them do.
  for (const [step, from, to] of [[2.3, 0, 15], [3.1, 15, 60]]) {
    for (let gx = -DRESSED.side; gx <= W + DRESSED.side; gx += step) for (let gz = -DRESSED.far; gz <= H + DRESSED.near; gz += step) {
      const x = gx + (rng() - .5) * step * .85, z = gz + (rng() - .5) * step * .85, e = outside(map, x, z)
      if (e < .8 || e < from || e >= to) continue
      const front = z > H
      if (rng() > (front ? .82 : .93)) continue
      const pool = front && full.length ? full : plants
      let source = pool[0], near = Infinity
      for (const p of pool) {
        const d = (Math.hypot(p.x - x, front ? (p.z - H) * .25 : p.z - z) + 2) * (.55 + rng() * .9)
        if (d < near) { near = d; source = p }
      }
      let { model } = source
      const town = TOWN.has(model)
      // A town thins out into the country, and a cliff's foot line is not repeated.
      if ((town && e > 13 + rng() * 8) || model === 'cliff') {
        if (!full.length) continue
        source = full[Math.floor(rng() * full.length)]
        model = source.model
      }
      const scale = TOWN.has(model) ? source.scale : (LOW.has(model) ? 1.15 : 1) * (1.05 + Math.min(e, 26) * .022) * (.85 + rng() * .35)
      const r = (SIZE[model] ?? .8) * scale * .8
      // The lower a piece, the closer to the front edge it may stand: seen from above, it must not cover the field behind it.
      if (front && x > -4 && x < W + 4 && z - tall(model) * scale * .62 < H + .6) continue
      if (wet(x, z, r)) continue
      if (cells.get(Math.floor(x / CELL) + ':' + Math.floor(z / CELL))?.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * .82)) continue
      put(x, z, r)
      const d: Decor = { model, x, z, rot: TOWN.has(model) ? source.rot : rng() * FULL, scale }
      if (source.tint) d.tint = source.tint
      if (source.joints) d.joints = source.joints
      const y = groundHeight(scene, W, H, x, z)
      if (y > .005) d.y = y
      out.push(d)
    }
  }
  return out
}
/** Whether carrying a river on has flooded the ground a planned piece stood on. */
export function flooded(d: Decor, added: { points: Point[]; half: number }[]) {
  const r = Math.min(1.2, (SIZE[d.model] ?? .6) * d.scale * .6)
  return !GIANTS[d.model] && added.some(a => a.points.some(p => Math.hypot(p.x - d.x, p.z - d.z) < a.half + r))
}
