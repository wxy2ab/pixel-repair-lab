// What grows, lies and stands about on a map. Everything has its reason: reeds and lilies keep to still water, boulders tumble off the
// ridges, the edge of a wood is thick with bushes, dead trees and bones ring the black gates, and behind the heart of the kingdom
// lies the town that all of this is about.
import { chance } from '../../interstellar-defense/art/forge'
import { HOME } from '../lay'
import type { BattleMap, Biome } from '../maps'
import { clamp, noise2 } from '../rng'
import type { Land } from './land'
import type { Place, Things } from './things'

type Pick_ = readonly [model: string, weight: number, size: number]
interface Flora { trees: readonly Pick_[]; rim: readonly Pick_[]; floor: readonly Pick_[]; lone: readonly Pick_[]; shore: readonly Pick_[]; afloat: readonly Pick_[]; /** What the sides of a ridge are made of, and what grows on top of it. */ face: string; top: readonly Pick_[]; loose: readonly Pick_[]; wild: readonly Pick_[]; /** How thick the woods outside stand. */ thick: number }
const FLORA: Record<Biome, Flora> = {
  meadow: { trees: [['oak', 5, 1], ['elm', 3, .95], ['birch', 3, 1]], rim: [['bush', 6, 1], ['berries', 2, 1], ['birch', 1, .8], ['stump', 1, 1]], floor: [['toadstools', 3, 1], ['log', 1, 1], ['pebbles', 2, 1]], lone: [['bush', 3, .8], ['pebbles', 3, .9], ['berries', 1, .8]], shore: [['reeds', 6, 1], ['pebbles', 2, 1], ['boulder', 1, .7]], afloat: [['lily', 1, 1.3]], face: 'cliff', top: [['crag', 2, 1], ['bush', 3, 1], ['birch', 2, .8], ['boulder', 2, .9]], loose: [['boulder', 4, 1], ['crag', 1, .8], ['pebbles', 3, 1], ['bush', 1, .8]], wild: [['oak', 4, 1.15], ['elm', 3, 1.1], ['birch', 2, 1.1], ['bush', 2, 1.2]], thick: .62 },
  valley: { trees: [['fir', 6, 1], ['pine', 3, 1], ['birch', 1, 1]], rim: [['bush', 4, 1], ['fir', 2, .55], ['stump', 1, 1], ['boulder', 1, .7]], floor: [['toadstools', 3, 1], ['log', 2, 1], ['pebbles', 2, 1]], lone: [['pebbles', 4, 1], ['bush', 2, .8], ['boulder', 1, .6]], shore: [['reeds', 4, 1], ['boulder', 3, .8], ['pebbles', 3, 1]], afloat: [['lily', 1, 1.2]], face: 'cliff', top: [['fir', 4, .8], ['crag', 2, 1.1], ['pine', 1, .8], ['boulder', 2, 1]], loose: [['boulder', 5, 1.1], ['crag', 2, 1], ['pebbles', 3, 1]], wild: [['fir', 7, 1.2], ['pine', 3, 1.15], ['crag', 1, 1.4]], thick: .72 },
  desert: { trees: [['palm', 4, 1], ['bush', 2, 1], ['cactus', 1, 1]], rim: [['bush', 3, .9], ['pebbles', 2, 1], ['cactus', 1, .8]], floor: [['pebbles', 3, 1], ['log', 1, .8]], lone: [['pebbles', 4, 1], ['cactus', 1, .8], ['bush', 1, .7]], shore: [['palm', 3, .95], ['reeds', 4, 1], ['pebbles', 1, 1]], afloat: [['lily', 1, 1]], face: 'cliff', top: [['crag', 2, 1.1], ['cactus', 1, .8], ['boulder', 3, 1.1], ['bare', 1, .7]], loose: [['boulder', 4, 1], ['pebbles', 3, 1], ['cactus', 1, .8]], wild: [['cactus', 4, 1.1], ['boulder', 3, 1.4], ['cliff', 1, 1.2], ['bare', 1, 1], ['palm', 1, 1.1]], thick: .22 },
  snow: { trees: [['fir', 7, 1], ['pine', 2, 1], ['bare', 1, .9]], rim: [['fir', 3, .5], ['stump', 1, 1], ['bush', 2, .9], ['boulder', 1, .7]], floor: [['log', 2, 1], ['pebbles', 2, 1]], lone: [['pebbles', 3, 1], ['bush', 1, .7]], shore: [['icy', 3, .8], ['boulder', 2, .8], ['pebbles', 2, 1]], afloat: [], face: 'cliff', top: [['icy', 3, 1.3], ['fir', 2, .75], ['crag', 2, 1.1], ['boulder', 1, 1]], loose: [['boulder', 4, 1], ['icy', 2, 1], ['pebbles', 2, 1]], wild: [['fir', 8, 1.2], ['pine', 2, 1.1], ['crag', 1, 1.3], ['bare', 1, 1]], thick: .58 },
  volcano: { trees: [['cinder', 4, 1], ['bare', 3, 1]], rim: [['pebbles', 2, 1.1], ['bare', 1, .7], ['stump', 1, 1], ['boulder', 1, .7]], floor: [['log', 2, 1], ['pebbles', 3, 1]], lone: [['pebbles', 5, 1], ['boulder', 1, .6]], shore: [['basalt', 3, .7], ['boulder', 3, .8], ['pebbles', 2, 1]], afloat: [], face: 'cliff', top: [['basalt', 4, .9], ['crag', 2, 1.1], ['cinder', 1, .8]], loose: [['boulder', 4, 1], ['basalt', 2, .7], ['pebbles', 3, 1]], wild: [['bare', 4, 1.1], ['cinder', 3, 1.1], ['basalt', 2, 1.4], ['crag', 2, 1.4]], thick: .34 },
}
const LEAFY = new Set(['oak', 'elm', 'birch', 'fir', 'pine', 'palm', 'cactus', 'cinder', 'bush', 'berries', 'reeds']), STONY = new Set(['boulder', 'crag', 'pebbles', 'cliff', 'basalt'])
const WIDE: Record<string, number> = { oak: 1.7, elm: 1.4, birch: 1.05, fir: 1.25, pine: 1.4, palm: 1.4, cinder: 1.3, bare: 1, bush: .75, berries: .75, cliff: 1.5, crag: .9, boulder: .8, basalt: 1.2, log: 1.1, stump: .5, cactus: .5, icy: .5, reeds: .5, lily: .7, pebbles: .5, toadstools: .4 }
const mixed = (a: number, b: number, t: number) => [16, 8, 0].reduce((n, s) => n | Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * t) << s, 0)

/** Knows whether there is still room. */
class Room {
  private readonly cells = new Map<number, number[]>()
  free(x: number, z: number, r: number) { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = this.cells.get((i + a) * 4096 + j + b); if (c) for (let k = 0; k < c.length; k += 3) if (Math.hypot(c[k] - x, c[k + 1] - z) < c[k + 2] + r) return false } return true }
  take(x: number, z: number, r: number) { const k = Math.floor(x / 4) * 4096 + Math.floor(z / 4), c = this.cells.get(k); if (c) c.push(x, z, r); else this.cells.set(k, [x, z, r]) }
}

export function furnish(map: BattleMap, land: Land, things: Things) {
  const { w, h, gates, crossings, hurdles, core, biome, spec } = map, { lay, palette } = land, flora = FLORA[biome], random = chance(spec.seed * 13 + 5), room = new Room(), leaf = parseInt(palette.leaf.slice(1), 16), dry = parseInt(palette.dry.slice(1), 16), rock = parseInt(palette.stone.slice(1), 16), wallZ = h + HOME
  const pick = (list: readonly Pick_[]) => { let sum = 0; for (const p of list) sum += p[1]; let r = random() * sum; for (const p of list) if ((r -= p[1]) <= 0) return p; return list[0] }
  const put = (model: string, x: number, z: number, o: { size?: number; yaw?: number; y?: number; level?: number; soft?: boolean; tint?: number; pitch?: number; roll?: number; tall?: number; shade?: number } = {}): Place => {
    const size = o.size ?? 1, r = (WIDE[model] ?? 1) * size, tint = o.tint ?? (LEAFY.has(model) ? mixed(leaf, dry, random() * .34) : STONY.has(model) ? mixed(rock, 0xffffff, random() * .12) : 0xffffff)
    if (r > .45 && model !== 'lily') land.blot(0, x, z, r * 1.5, o.shade ?? .62); return things.plant(model, { x, z, y: o.y ?? lay.height(x, z) - .04, size, yaw: o.yaw ?? random() * 6.283, pitch: o.pitch ?? 0, roll: o.roll ?? 0, tall: o.tall ?? .9 + random() * .22, tint, level: o.level ?? 1, soft: o.soft, seed: random() * .99 })
  }
  const some = ([model, , size]: Pick_, x: number, z: number, by = 1, soft = false) => { const s = size * by * (.78 + random() * .42), r = (WIDE[model] ?? 1) * s * .72; if (!room.free(x, z, r)) return null; room.take(x, z, r); return put(model, x, z, { size: s, soft }) }
  const scorched = (x: number, z: number) => Math.min(...gates.map(g => Math.hypot(x - g.x, z - g.z))), deck = (x: number, z: number) => crossings.some(c => Math.abs(x - c.x) < c.w / 2 + 1.1 && Math.abs(z - c.z) < c.len / 2 + 2), square = w * h / 7488

  // ---- the faces of the ridges, shoulder to shoulder, looking out over the land
  const cliffs = chance(spec.seed * 7 + 11), wall = new Room()
  for (let k = 0, n = Math.round(16000 * square); k < n; k++) {
    const x = cliffs() * (w + 16) - 8, z = cliffs() * (h + 12) - 8, d = lay.ridgeAt(x, z); if (d > -.42 || d < -1.02 || lay.lakeAt(x, z) < .3) continue
    const e = .7, yaw = Math.atan2(lay.ridgeAt(x, z + e) - lay.ridgeAt(x, z - e), lay.ridgeAt(x + e, z) - lay.ridgeAt(x - e, z)), size = .92 + cliffs() * .42; if (!wall.free(x, z, .82 * size)) continue
    wall.take(x, z, .82 * size); room.take(x, z, .9); put(flora.face, x, z, { size, yaw: yaw + (cliffs() - .5) * .3, y: Math.max(-.1, lay.height(x, z) - 2.1 * size), tall: .82 + cliffs() * .3 })
  }
  // ---- on the field: woods, ridges, shores
  for (let k = 0, n = Math.round(9000 * square); k < n; k++) {
    const x = random() * (w + 8) - 4, z = random() * (h + 6) - 5, at = land.read(x, z); if (deck(x, z) || lay.laneAt(x, z) < 7 && (z < 1 || x < 1 || x > w - 1)) continue
    if (at.wood < .35 && at.lake > .8) { if (at.wood > -.55) { if (random() < .5) some(pick(flora.rim), x, z, .9) } else if (random() < .93) { if (some(pick(flora.trees), x, z)) land.blot(1, x, z, 2.2, .75) } else some(pick(flora.floor), x, z); continue }
    if (at.ridge < .9) { if (at.ridge < -1.7) { if (random() < .3) some(pick(at.ridge < -2.6 ? flora.top : flora.loose), x, z, .85) } else if (at.ridge > .05 && at.ridge < .85 && random() < .3 && at.road > 2.4) some(pick(flora.loose), x, z, .55 + .5 * random()); continue }
    if (at.lake < 1 && at.lake > -.45 && at.road > 2.2) { if (random() < .34 * (.3 + noise2(x * .2, z * .2, spec.seed + 71) * 1.4)) some(pick(flora.shore), x, z, .9); continue }
    if (at.lake < -.9 && at.lake > -3.4 && flora.afloat.length && random() < .16 && noise2(x * .13, z * .13, spec.seed + 72) > .52) { const p = pick(flora.afloat); if (room.free(x, z, .8)) { room.take(x, z, .8); put(p[0], x, z, { size: p[2] * (.8 + random() * .5), y: -.41 }) } }
  }
  // Fishing boats on the larger waters.
  if (!palette.lava && !palette.ice) for (const s of map.shapes) if (s.kind === 'lake' && s.r > 3.2) { const p = s.pts[Math.floor(s.pts.length / 2)]; if (p && lay.lakeAt(p[0], p[1]) < -2 && !deck(p[0], p[1])) put('boat', p[0] + 1, p[1], { y: -.46, size: 1.05 }) }
  // ---- in the open, few things, and all of them make room for a building
  for (let k = 0; k < 170 * square; k++) { const x = 1 + random() * (w - 2), z = 2 + random() * (h - 3), at = land.read(x, z); if (at.lake < 1.4 || at.wood < 1 || at.ridge < 1 || at.road < 1.9 || Math.hypot(x - core.x, z - core.z) < 7 || scorched(x, z) < 12) continue; some(pick(flora.lone), x, z, .85, true) }
  // ---- hurdles across the road
  for (const o of hurdles) {
    const dx = o.x2 - o.x1, dz = o.z2 - o.z1, l = Math.hypot(dx, dz), yaw = Math.atan2(dz, dx) - Math.PI / 2
    if (o.kind === 'fence') { const n = Math.max(1, Math.round(l / 2.5)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; put('fence', o.x1 + dx * t, o.z1 + dz * t, { yaw, y: 0, tall: 1, shade: .2, size: l / n / 2.5 }) } }
    if (o.kind === 'log') { const n = Math.max(2, Math.round(l / 2)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; put('trunk', o.x1 + dx * t, o.z1 + dz * t, { yaw, y: -.02, tall: 1.12, level: k === 0 ? 3 : k === n - 1 ? 2 : 1, shade: .5, size: l / n / 2 }) } }
  }
  // ---- stones along the causeways
  for (const c of crossings) for (const s of [-1, 1]) for (let z = c.z - c.len / 2 - .6; z <= c.z + c.len / 2 + .7; z += 1.9) put(biome === 'valley' || biome === 'meadow' ? 'bollard' : 'bollard', c.x + s * (c.w / 2 + .28), z, { yaw: 0, y: 0, tall: 1, shade: .2, tint: rock })
  // ---- the gates of the horde
  for (const g of gates) {
    const yaw = Math.atan2(g.dz, g.dx), x = g.x - g.dx * 3.4, z = g.z - g.dz * 3.4; put('gate', x, z, { yaw, y: -.05, tall: 1, size: 1.12, tint: 0xffffff, shade: 0 }); room.take(x, z, 6)
    for (const s of [-1, 1]) { land.blot(0, x - g.dz * 4.1 * s, z + g.dx * 4.1 * s, 2.6, .8); put('totem', g.x + g.dx * 3.4 - g.dz * 6.4 * s, g.z + g.dz * 3.4 + g.dx * 6.4 * s, { yaw: yaw + s * .3, size: 1.1 }) }
    for (let k = 0; k < 60; k++) { const a = random() * 6.283, d = 6.5 + random() * 11, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, at = land.read(px, pz); if (at.lake < .8 || at.road < 3.2 || lay.laneAt(px, pz) < 4.6 && pz < 2 || at.wood < .4 || at.ridge < .4) continue; const m = random(); some(m < .3 ? ['bare', 1, .8] : m < .62 ? ['blight', 1, 1.25] : m < .78 ? ['bones', 1, .8] : ['pebbles', 1, 1.1], px, pz, 1, pz > 0) }
  }
  // ---- the country around
  const wild = chance(spec.seed * 29 + 3)
  for (let k = 0; k < 6500; k++) {
    const x = -88 + wild() * (w + 176), z = -88 + wild() * (h + 170), side = Math.max(-x, x - w), out = Math.max(side, -z, z - h); if (out < 1.6 || lay.laneAt(x, z) < 8.5 || lay.lakeAt(x, z) < 1) continue
    // Behind the wall people have cleared the land.
    if (z > wallZ - 5 && side < 8 || z > h - 2 && side < 1) continue
    const thick = flora.thick * (.18 + 1.5 * noise2(x * .035 + 3, z * .035 + 3, spec.seed + 81)) * (out > 46 ? .55 : 1) * (z > h ? .6 : 1); if (random() > thick) continue
    some(pick(flora.wild), x, z, out > 30 ? 1.25 : 1)
  }
  town(map, land, room, put, random)
  for (const c of crossings) land.blot(3, c.x, c.z, Math.max(c.w, c.len) * .6, 1)
  land.blot(2, core.x, core.z, 5.4, 1); land.blot(3, core.x, core.z, 4.6, 1)
  land.settle()
}

/** The wall with its gate, the keep and the houses behind it, and the fields on both sides. */
function town(map: BattleMap, land: Land, room: Room, put: (model: string, x: number, z: number, o?: { size?: number; yaw?: number; y?: number; level?: number; tint?: number; tall?: number; shade?: number }) => Place, random: () => number) {
  const { w, h, core, biome } = map, { lay } = land, z0 = h + HOME, up = -Math.PI / 2, gx = clamp(core.x, 12, w - 12), pave = (x: number, z: number, r: number) => { land.blot(2, x, z, r, 1); land.blot(3, x, z, r, 1) }, first = (x: number, z: number) => lay.height(x, z) - .1, still = { tall: 1, tint: 0xffffff }
  // The wall runs from hill to hill; it bends back a little at its ends.
  const back = (x: number) => z0 + Math.max(0, Math.abs(x - gx) - 24) ** 1.6 * .05, line = (x: number, s: number) => up + Math.atan2(back(x + 2) - back(x - 2), 4) * 1 + (s ? 0 : 0)
  put('gatehouse', gx, z0, { yaw: up, y: 0, ...still }); room.take(gx, z0, 5); for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    const x = gx + s * (8.2 + k * 8), z = back(x); if (x < -34 || x > w + 34) break
    put('curtain', x, z, { yaw: line(x, s), y: Math.min(0, first(x, z)), ...still, shade: .7 }); if (k % 2) put('bastion', gx + s * (12.2 + k * 8), back(gx + s * (12.2 + k * 8)), { yaw: up, y: Math.min(0, first(x, z)), level: k % 4 === 1 ? 2 : 1, ...still }); else if (k < 5) { const lx = x + s * 1.6; put('lamp', lx, back(lx) - 1.7, { yaw: up, y: 0, tall: 1, shade: .1, tint: 0xffffff }) }
  }
  // The road from the heart through the gate up to the keep.
  for (let z = core.z + 2; z < z0 + 26; z += 1.2) pave(core.x + (gx - core.x) * clamp((z - core.z) / (z0 - core.z), 0, 1), z, z > z0 ? 2.7 : 2.1); for (let x = gx - 22; x <= gx + 22; x += 1.4) pave(x, z0 + 9.5, 2)
  put('keep', gx, z0 + 27, { yaw: up, y: first(gx, z0 + 27) + .1, ...still }); room.take(gx, z0 + 27, 7); pave(gx, z0 + 22, 6); put('fountain', gx, z0 + 9.5, { ...still, yaw: 0, y: 0 }); pave(gx, z0 + 9.5, 5); room.take(gx, z0 + 9.5, 3)
  const homes: [string, number, number, number, number][] = []; for (const s of [-1, 1]) { homes.push(['house', gx + s * 8, z0 + 5.4, 2, up + Math.PI], ['house', gx + s * 13.5, z0 + 5.2, s > 0 ? 1 : 3, up + Math.PI], ['house', gx + s * 19.5, z0 + 5.3, 4, up + Math.PI], ['house', gx + s * 7.4, z0 + 14, 4, up], ['house', gx + s * 12.8, z0 + 14.4, s > 0 ? 2 : 1, up], ['house', gx + s * 18.8, z0 + 14, 3, up], ['house', gx + s * 25, z0 + 11, 1, up + Math.PI / 2 * (1 + s)], ['stall', gx + s * 4.4, z0 + 5.6, s > 0 ? 1 : 2, up + Math.PI], ['cart', gx + s * 23, z0 + 6.4, s > 0 ? 1 : 2, 1.2 * s]) }
  homes.push(['church', gx - 27, z0 + 20, 1, -.4], ['mill', gx + 30, z0 + 17, 1, up - .5], ['well', gx - 9.6, z0 + 9.6, 1, 0], ['stall', gx + 9.4, z0 + 9.6, 2, up])
  for (const [m, x, z, level, yaw] of homes) { put(m, x, z, { yaw: yaw + (random() - .5) * .12, level, y: first(x, z) + .1, size: 1, ...still, shade: .7 }); room.take(x, z, 3) }
  // Fields and gardens in the lee of the wall, on ground that the horde never treads.
  const crop = biome === 'desert' ? 0x9a9a58 : biome === 'snow' ? 0xc7d0d8 : biome === 'volcano' ? 0x8a6a50 : 0xffffff
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const x = gx + s * (31 + (k % 3) * 3.1), z = z0 + 5 + Math.floor(k / 3) * 2.4 + k % 3 * .4; put('bed', x, z, { yaw: .1 * s, y: first(x, z) + .1, tall: 1, tint: crop, shade: .1 }) }
  for (const s of [-1, 1]) { const x = clamp(core.x + s * 9.4, 3, w - 3), z = h + 2.6; put('cart', x, z, { yaw: s * 1.1, level: s > 0 ? 2 : 1, y: 0, tall: 1, shade: .3, tint: 0xffffff }); put('signpost', core.x + s * 3.4, h + 1.4, { yaw: up + s * .5, y: 0, tall: 1, shade: .1, tint: 0xffffff }); if (biome !== 'snow' && biome !== 'volcano') put('haystack', clamp(core.x + s * 14, 3, w - 3), h + 2.9, { y: 0, tall: 1, shade: .4, tint: 0xffffff }); else if (biome === 'snow' && s > 0) put('snowman', clamp(core.x + 6.6, 3, w - 3), h + 2.2, { y: 0, yaw: up, tall: 1, tint: 0xffffff }); for (let k = 0; k < 5; k++) put('fence', clamp(core.x + s * (12 + k * 2.55), 0, w), h + 1.3, { yaw: up, y: 0, tall: 1, shade: .1, tint: 0xffffff }) }
}
