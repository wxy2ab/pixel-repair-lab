// Buildings, places and scenery come from the models of Star Claw Legion, cut into chunks here: every chunk knows the point it
// moves about, so guns turn, lamps blink, and whatever is hit badly enough loses its pieces one after the other.
import type { RaceId } from '../types'
import { fittingsOf } from '../art/fittings'
import { STUFF, type Vec } from '../art/forge'
import { opennessOf } from '../art/openness'

interface Piece { color: number; metal?: boolean; rough?: number; glow?: number; xyz: number[]; faces: number[] }
type Shapes = Record<string, Record<string, Piece[]>>
/** One file of models: hulls keep their edges, whatever has grown is round. */
export interface Library { shapes: Shapes; crease: number; of?: RaceId | 'neutral' }
const FILES: Record<RaceId | 'neutral', { crease: number; load: () => Promise<{ default: unknown }> }> = {
  human: { crease: 32, load: () => import('../../star-claw/human.generated.json') }, swarm: { crease: 64, load: () => import('../../star-claw/swarm.generated.json') },
  meteor: { crease: 26, load: () => import('../../star-claw/meteor.generated.json') }, radiant: { crease: 46, load: () => import('../../star-claw/radiant.generated.json') },
  dark: { crease: 20, load: () => import('../../star-claw/dark.generated.json') }, neutral: { crease: 32, load: () => import('../../star-claw/neutral.generated.json') },
}
const loaded = new Map<string, Promise<Library>>()
export const libraryOf = (id: RaceId | 'neutral') => { let file = loaded.get(id); if (!file) loaded.set(id, file = FILES[id].load().then(({ default: shapes }) => ({ shapes: shapes as Shapes, crease: FILES[id].crease, of: id }))); return file }

/** What a joint does. The first of them stands still. */
export const JOINTS = ['body', 'turret', 'barrel', 'spin', 'gear', 'bob', 'pulse', 'scan', 'pump', 'sway', 'door', 'blink', 'rotor'] as const
const NAMED = /^(?:a([1-6]))?(?:u([1-6]))?(?:_?([a-z]+))?$/
function meaning(joint: string) {
  const found = NAMED.exec(joint), motion = found?.[3] ?? 'body', known = JOINTS.indexOf(motion as 'body')
  return { from: Number(found?.[1] ?? 0), to: Number(found?.[2] ?? 9), motion: Math.max(0, known) }
}
/** Specks that are never drawn: the point a joint turns about, and where shots leave. */
const PIVOT = 0x00ff00, MUZZLE = 0x0000ff
/** Pure magenta of any brightness stands for the colour of a side. */
const shareOf = (color: number) => { const r = color >> 16, g = color >> 8 & 255, b = color & 255; return g === 0 && r > 8 && Math.abs(r - b) < 4 ? r / 255 : 0 }
/** What a piece is made of. The models only know colours, metal and roughness, but every people builds with materials of its own. */
function madeOf(of: Library['of'], { color, metal, rough = .5, glow = 0 }: Piece): number {
  if (glow > .3) return STUFF.light
  const r = color >> 16, g = color >> 8 & 255, b = color & 255, high = Math.max(r, g, b), low = Math.min(r, g, b), own = shareOf(color) > 0
  if (of === 'swarm') return own || metal && low < 90 ? STUFF.chitin : metal || low > 170 ? STUFF.bone : STUFF.skin
  if (of === 'meteor') return glow > .005 || metal ? STUFF.crystal : STUFF.stone
  if (of === 'radiant') return own ? STUFF.painted : rough < .2 ? STUFF.crystal : metal ? STUFF.bare : low > 150 ? STUFF.stone : STUFF.wood
  if (own) return rough > .75 ? STUFF.woven : STUFF.painted
  if (of === 'dark') return metal && high > 60 ? STUFF.bare : STUFF.painted
  if (of === 'human') return rough < .25 ? STUFF.crystal : metal && (r > 230 && b < 120 || high > 70 && high < 170) ? STUFF.bare : STUFF.painted
  return rough < .3 && !metal ? STUFF.crystal : metal ? STUFF.bare : r > 130 && b < 80 ? STUFF.wood : rough > .75 ? STUFF.stone : STUFF.painted
}
/** Star Claw is louder than this game: its pink, cyan and coral become the colours that the soldiers of these peoples wear, and glow no stronger than given here.
 *  The shield dome is one model for everybody, so each people builds it out of its own stuff: `aegis-dark` is the one of the Dark. */
type Paints = Readonly<Record<number, readonly [color: number, glow?: number]>>
const ICE = 0x8ea3bd, HOT = 0xc68850, VIOLET = 0x7a5cb0, dome = (frame: number, rib: number, foot: number, wall: number, pale: number, deep: number, lamp: Paints[number], heart: Paints[number], pool: Paints[number]): Paints => ({ 0xfabd52: [frame], 0xd6994d: [rib], 0xa37036: [foot], 0xbda67d: [wall], 0xdbc79c: [pale], 0x806e52: [deep], 0x59ffe0: lamp, 0xd9fff5: heart, 0x1fa8a8: pool })
const PAINTS: Readonly<Record<string, Paints>> = {
  meteor: { 0x6661ad: [0x776f7b], 0x454585: [0x5d5664], 0x332e80: [0x3d3746], 0xbdc2f2: [0xb3a999], 0x80edff: [ICE, .16], 0x6be6ff: [0x8b9fbf, .3], 0xe0ffff: [0xe0b98a, .52], 0xff80db: [HOT, .46] },
  dark: { 0xff331f: [VIOLET, .62], 0xff4d24: [VIOLET, .62], 0xff7a4d: [0x8ba3b0, .5], 0xffa875: [0xa3a1c4, .6], 0x9e452e: [0x5a4a62] },
  'aegis-human': dome(0xe6edfa, 0x708099, 0x4a566b, 0xb8c4db, 0xe6edfa, 0x293042, [0x9eedff], [0xd8f3ff], [0x5cc2cc, .3]),
  'aegis-swarm': dome(0xe2d6b8, 0xbfae8a, 0x5e4c66, 0x5e4c66, 0xae917f, 0x43364a, [0x8b7bbc, .7], [0xc3b8de, .8], [0x6a5c94, .4]),
  'aegis-radiant': dome(0xf5b545, 0xf5b545, 0xc99a45, 0xede3cc, 0xede3cc, 0xc9bda2, [0xffc247], [0xfff2bd], [0xffc247, .45]),
  'aegis-dark': dome(0x8f94a8, 0x666b80, 0x454759, 0x21212b, 0x454759, 0x21212b, [VIOLET, .62], [0xa3a1c4, .6], [VIOLET, .4]),
  'aegis-meteor': dome(0xb3a999, 0x776f7b, 0x5d5664, 0x776f7b, 0xb3a999, 0x5d5664, [ICE, .3], [0xe0b98a, .52], [HOT, .4]),
}
/** The model of a building: one of them looks different with every people. */
export const lookOf = ({ look, race }: { look: string; race: string }) => look === 'aegis' ? 'aegis-' + race : look
// Those models look along +z, everything here looks along +x.
const turned = (x: number, y: number, z: number): [number, number, number] => [z, y, -x]
interface Box { min: number[]; max: number[] }
function bounds(lists: readonly (readonly number[])[]): Box {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const xyz of lists) for (let i = 0; i < xyz.length; i++) { const k = i % 3; if (xyz[i] < min[k]) min[k] = xyz[i]; if (xyz[i] > max[k]) max[k] = xyz[i] }
  return { min, max }
}
const middle = ({ min, max }: Box): [number, number, number] => [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
function pivotOf(motion: string, joint: readonly Piece[], piece: Piece): [number, number, number] {
  const box = bounds([piece.xyz]), own = middle(box), specks = joint.filter(p => p.color === PIVOT).map(p => middle(bounds([p.xyz])))
  if (specks.length) return specks.reduce((best, p) => Math.hypot(p[0] - own[0], p[1] - own[1], p[2] - own[2]) < Math.hypot(best[0] - own[0], best[1] - own[1], best[2] - own[2]) ? p : best)
  if (motion === 'turret' || motion === 'barrel') return [0, middle(bounds(joint.map(p => p.xyz)))[1], 0]
  if (motion === 'pulse' || motion === 'sway') return [own[0], box.min[1], own[2]]
  return own
}
/** Faces that hang together. Whatever has the same number comes off a damaged building at the same moment. */
interface Chunk { id: number; at: readonly [number, number, number]; size: number; box: Box; /** Nine numbers for each of its triangles. */ skin: number[]; /** Part of a gun: that stays whole as long as it shoots. */ gun: boolean }
/** Chunks of less than 2.6 metres come off unless they lie on the ground, see `solid.ts`, and buildings grow by up to an eighth. Those that are only a little larger come off if what carries them does. */
const LOOSE = 2.3, FIRM = 2.6, LARGE = 4.2, NEAR = .035, HOVER = .9
/** Whatever turns comes off as a whole: its pieces are never where they are drawn at rest. */
const WHEELS = ['spin', 'gear', 'scan', 'rotor']
/** Whether an edge of the first goes through the skin of the second, both a little larger than they are. */
function pierces({ at, skin }: Chunk, { skin: wall, box: { min, max } }: Chunk) {
  const p = [0, 0, 0], d = [0, 0, 0], grown = (i: number, q: number) => { const v = skin[i + q]; return v + (v > at[q] ? NEAR : -NEAR) }
  for (let e = 0; e < skin.length; e += 9) for (let k = 0; k < 9; k += 3) {
    const i = e + k, j = e + (k + 3) % 9; let out = false
    for (let q = 0; q < 3; q++) { p[q] = grown(i, q); d[q] = grown(j, q) - p[q]; if (Math.max(p[q], p[q] + d[q]) < min[q] || Math.min(p[q], p[q] + d[q]) > max[q]) out = true }
    if (out) continue
    for (let t = 0; t < wall.length; t += 9) {
      const ax = wall[t], ay = wall[t + 1], az = wall[t + 2], ux = wall[t + 3] - ax, uy = wall[t + 4] - ay, uz = wall[t + 5] - az, vx = wall[t + 6] - ax, vy = wall[t + 7] - ay, vz = wall[t + 8] - az
      const hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, det = ux * hx + uy * hy + uz * hz; if (Math.abs(det) < 1e-9) continue
      const sx = p[0] - ax, sy = p[1] - ay, sz = p[2] - az, m = (sx * hx + sy * hy + sz * hz) / det; if (m < 0 || m > 1) continue
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, n = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (n < 0 || m + n > 1) continue
      const far = (vx * qx + vy * qy + vz * qz) / det; if (far >= 0 && far <= 1) return true
    }
  }
  return false
}
/** Some of the corners of a chunk, each of them once. */
function cornersOf({ skin }: Chunk) {
  const known = new Set<number>(), list: number[] = []
  for (let i = 0; i < skin.length; i += 3) { const key = (Math.round(skin[i] * 100) * 8192 + Math.round(skin[i + 1] * 100)) * 8192 + Math.round(skin[i + 2] * 100); if (!known.has(key)) { known.add(key); list.push(i) } }
  const step = Math.max(1, list.length / 24); return Array.from({ length: Math.min(24, list.length) }, (_, k) => { const i = list[Math.floor(k * step)]; return [skin[i], skin[i + 1], skin[i + 2]] })
}
/** How far two boxes are from each other. */
const gapOf = ({ box: { min, max } }: Chunk, { box: o }: Chunk) => Math.hypot(Math.max(0, min[0] - o.max[0], o.min[0] - max[0]), Math.max(0, min[1] - o.max[1], o.min[1] - max[1]), Math.max(0, min[2] - o.max[2], o.min[2] - max[2]))
/** Nothing stays up in the air when its mast has gone. From the ground on, everybody is held by somebody he touches: by a wall that stays, or by a chunk that may come off, and then both come off together. */
function settle(parts: readonly Chunk[]) {
  const left = new Set(parts), holder = new Map<Chunk, Chunk>(), firm: Chunk[] = [], loose: Chunk[] = [], fresh: Chunk[] = [], next = new Map<Chunk, { by: Chunk; way: number }>(), spots = new Map<Chunk, number[][]>(), low = (c: Chunk) => c.at[1] <= .5
  const reach = (c: Chunk, by?: Chunk) => {
    left.delete(c); fresh.push(c); if (by) holder.set(c, by)
    if (low(c)) firm.push(c)
    // A gun, or something large on a thin mast: then the mast stays as well.
    else if (c.gun || c.size > (by ? LARGE : LOOSE)) { firm.push(c); for (let o: Chunk | undefined = c; o && !low(o); o = holder.get(o)) o.size = Math.max(o.size, FIRM) }
    else { loose.push(c); if (by) { c.id = by.id; c.size = Math.min(c.size, LOOSE) } }
  }
  const near = ({ box: { min, max } }: Chunk, { box: o }: Chunk) => [0, 1, 2].every(q => min[q] < o.max[q] + NEAR && max[q] > o.min[q] - NEAR)
  for (const c of parts) if (low(c) || c.size >= LOOSE && c.box.min[1] < .3) reach(c)
  const stays = (c: Chunk) => low(c) || c.size >= FIRM, corners = (c: Chunk) => { let own = spots.get(c); if (!own) spots.set(c, own = cornersOf(c)); return own }
  // Between their boxes first of all, and where those overlap from corner to corner.
  const wayOf = (a: Chunk, b: Chunk, most: number) => {
    const gap = gapOf(a, b) * 4; if (gap > HOVER * 4 || gap >= most) return Infinity
    let best = 16; for (const p of corners(a)) for (const q of corners(b)) best = Math.min(best, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)
    return gap + Math.sqrt(best)
  }
  while (left.size || firm.length || loose.length) {
    const by = firm.pop() ?? loose.shift()
    if (!by) {
      // Whatever hovers goes with the nearest thing that is held. If there is none, its largest piece leads.
      for (const one of fresh.splice(0)) for (const c of left) { const most = next.get(c)?.way ?? Infinity, way = wayOf(c, one, most); if (way < most) next.set(c, { by: one, way }) }
      let first: Chunk | undefined; for (const c of left) if (next.has(c) && (!first || next.get(c)!.way < next.get(first)!.way)) first = c
      const over = first && next.get(first)!.by; if (first && over) reach(first, stays(over) ? undefined : over); else reach([...left].reduce((a, b) => b.size > a.size ? b : a))
      continue
    }
    const held = stays(by); for (const c of left) if (near(by, c) && (pierces(c, by) || pierces(by, c))) reach(c, held ? undefined : by)
  }
}
export interface Shape { position: Float32Array; /** The way it looks, and for models from a library which `STUFF` it is made of. */ normal: Int8Array; color: Uint8Array; /** Share of the side's colour, metal, joint, and which chunk it belongs to. */ skin: Uint8Array; pivot: Float32Array; /** Middle of the chunk, and how big it is. */ chunk: Float32Array; index: Uint32Array; tall: number; wide: number; /** Not one of those models but forged, see `things.ts`. */ forged?: true
  /** Four numbers for every corner of a model from a library: how many millimetres it is away from the three sides of its triangle, 65535 where such a side is no edge
   *  of the model, so that the least of them is the way to the nearest edge; and how much of the sky it sees, from 0 to 65535. */
  rim?: Uint16Array }
/** Where models come from that are not in any library. */
export interface Workshop { has(name: string): boolean; shape(name: string, level: number): Shape & { muzzles: readonly Vec[] } }
export class Kit {
  private readonly shapes = new Map<string, Shape>()
  constructor(private readonly libraries: readonly Library[], private readonly workshop?: Workshop) {}
  private find(model: string) {
    const dome = model.startsWith('aegis-'), name = dome ? 'aegis' : model, library = this.libraries.find(library => library.shapes[name])
    return library && { joints: library.shapes[name], crease: library.crease, of: dome ? model.slice(6) as RaceId : library.of, dome }
  }
  has(model: string) { return !!this.find(model) || !!this.workshop?.has(model) }
  /** The lowest level at which a model already looks the way it does at this one. */
  stageAt(name: string, level: number) {
    let stage = 1
    for (const joint of Object.keys(this.find(name)?.joints ?? {})) { const { from, to } = meaning(joint); if (from <= level) stage = Math.max(stage, from); if (to < level) stage = Math.max(stage, to + 1) }
    return stage
  }
  shape(name: string, level = 9): Shape {
    const key = name + '@' + level, known = this.shapes.get(key)
    if (known) return known
    if (this.workshop?.has(name)) { const forged = this.workshop.shape(name, level); this.shapes.set(key, forged); return forged }
    const library = this.find(name)
    if (!library) throw Error('Missing model ' + name)
    const { of, dome } = library, paints = { ...PAINTS[of ?? name.replace('plinth-', '')], ...PAINTS[name] }
    const position: number[] = [], normal: number[] = [], color: number[] = [], skin: number[] = [], pivots: number[] = [], chunks: number[] = [], rim: number[] = [], index: number[] = [], parts: Chunk[] = [], whose: Chunk[] = []
    const put = (joint: string, pieces: readonly Piece[]) => {
      const { from, to, motion } = meaning(joint), turning = WHEELS.includes(JOINTS[motion]), wheels = new Map<string, Chunk>()
      if (level < from || level > to) return
      for (const piece of pieces) {
        if (piece.color === PIVOT || piece.color === MUZZLE) continue
        const [paint, most = 1] = paints[piece.color] ?? [piece.color], share = shareOf(piece.color), glow = piece.glow ? Math.min(most, .35 + piece.glow * .65) : 0, pivot = turned(...pivotOf(JOINTS[motion], pieces, piece)), metal = piece.metal && !(dome && of === 'meteor') ? 1 - Math.min(.75, piece.rough ?? .5) : 0
        const { xyz, faces } = piece, limit = Math.cos(library.crease * Math.PI / 180), many = xyz.length / 3, parent = Array.from({ length: many }, (_, k) => k)
        const root = (k: number): number => { while (parent[k] !== k) k = parent[k] = parent[parent[k]]; return k }
        // Corners in the same place belong together, and faces that share a corner are one chunk.
        const spots = new Map<number, number>(), first: number[] = []
        for (let k = 0; k < many; k++) { const at = (Math.round(xyz[k * 3] * 1000) * 131072 + Math.round(xyz[k * 3 + 1] * 1000)) * 131072 + Math.round(xyz[k * 3 + 2] * 1000); let same = spots.get(at); if (same === undefined) spots.set(at, same = k); else parent[root(k)] = root(same); first.push(same) }
        const normals: number[][] = [], around: number[][] = Array.from({ length: many }, () => [])
        for (let f = 0; f < faces.length; f += 3) {
          const [a, b, c] = [faces[f] * 3, faces[f + 1] * 3, faces[f + 2] * 3], ux = xyz[b] - xyz[a], uy = xyz[b + 1] - xyz[a + 1], uz = xyz[b + 2] - xyz[a + 2], vx = xyz[c] - xyz[a], vy = xyz[c + 1] - xyz[a + 1], vz = xyz[c + 2] - xyz[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], d = Math.hypot(...n) || 1
          normals.push([n[0], n[1], n[2], d]); parent[root(faces[f + 1])] = root(faces[f]); parent[root(faces[f + 2])] = root(faces[f])
          for (let k = 0; k < 3; k++) around[faces[f + k]].push(f / 3)
        }
        const groups = new Map<number, Chunk>(), lists = new Map<number, number[]>()
        for (let k = 0; k < many; k++) { const r = root(k); let list = lists.get(r); if (!list) lists.set(r, list = []); list.push(xyz[k * 3], xyz[k * 3 + 1], xyz[k * 3 + 2]) }
        for (const [r, list] of lists) {
          const own = bounds([list]), box = { min: turned(own.max[0], own.min[1], own.min[2]), max: turned(own.min[0], own.max[1], own.max[2]) }, long = () => Math.hypot(...box.max.map((v, q) => v - box.min[q])); let chunk = turning ? wheels.get(pivot.join()) : undefined
          if (chunk) { const { min, max } = chunk.box; for (let q = 0; q < 3; q++) { box.min[q] = min[q] = Math.min(min[q], box.min[q]); box.max[q] = max[q] = Math.max(max[q], box.max[q]) } chunk.size = long() }
          else { parts.push(chunk = { id: parts.length % 255, at: turning ? pivot : turned(...middle(own)), size: long(), box, skin: [], gun: JOINTS[motion] === 'turret' || JOINTS[motion] === 'barrel' }); if (turning) wheels.set(pivot.join(), chunk) }
          groups.set(r, chunk)
        }
        // Faces that meet at an angle or end somewhere have an edge there. Those that lie in one plane have none, nor do those of a round body.
        const sides = new Map<number, number[]>(), side = (a: number, b: number) => Math.min(first[a], first[b]) * many + Math.max(first[a], first[b])
        for (let f = 0; f < faces.length; f++) { const key = side(faces[f], faces[f % 3 === 2 ? f - 2 : f + 1]), list = sides.get(key); if (list) list.push(Math.floor(f / 3)); else sides.set(key, [Math.floor(f / 3)]) }
        const alike = (a: number, b: number) => { const n = normals[a], o = normals[b]; return (n[0] * o[0] + n[1] * o[1] + n[2] * o[2]) / n[3] / o[3] >= limit }, edged = (a: number, b: number) => { const list = sides.get(side(a, b))!; return list.length !== 2 || !alike(list[0], list[1]) }
        const seen = new Map<number, number>(), stuff = madeOf(of, dome ? { ...piece, color: paint, metal: metal > 0 } : piece), red = share ? 255 : paint >> 16, green = share ? 255 : paint >> 8 & 255, blue = share ? 255 : paint & 255, high = [0, 0, 0]
        for (let f = 0; f < faces.length; f += 3) {
          const face = f / 3, { skin: own } = groups.get(root(faces[f]))!; let plain = true; for (let q = 0; q < 3; q++) { const at = faces[f + q] * 3; own.push(xyz[at + 2], xyz[at + 1], -xyz[at]) }
          for (let q = 0; q < 3; q++) { const a = faces[f + (q + 1) % 3], b = faces[f + (q + 2) % 3]; if (edged(a, b)) { plain = false; high[q] = Math.min(65534, Math.round(normals[face][3] / (Math.hypot(xyz[a * 3] - xyz[b * 3], xyz[a * 3 + 1] - xyz[b * 3 + 1], xyz[a * 3 + 2] - xyz[b * 3 + 2]) || 1) * 1000)) } else high[q] = 65535 }
          for (let place = 0; place < 3; place++) {
            const corner = faces[f + place]; let x = 0, y = 0, z = 0
            for (const other of around[corner]) if (alike(face, other)) { const o = normals[other]; x += o[0]; y += o[1]; z += o[2] }
            const d = Math.hypot(x, y, z) || 1, nx = Math.round(x / d * 127), ny = Math.round(y / d * 127), nz = Math.round(z / d * 127), id = ((corner * 256 + nx + 128) * 256 + ny + 128) * 256 + nz + 128; let at = plain ? seen.get(id) : undefined
            if (at === undefined) {
              at = position.length / 3; if (plain) seen.set(id, at); const chunk = groups.get(root(corner))!
              position.push(xyz[corner * 3 + 2], xyz[corner * 3 + 1], -xyz[corner * 3]); normal.push(nz, ny, -nx, stuff); color.push(red, green, blue, Math.round(glow * 255)); skin.push(Math.round(share * 255), Math.round(metal * 255), motion, 0); pivots.push(...pivot); chunks.push(...chunk.at, 0); whose.push(chunk)
              // A corner lies on two sides of its triangle, and as far as can be from the third.
              for (let q = 0; q < 3; q++) rim.push(high[q] > 65534 || q === place ? high[q] : 0)
              rim.push(65535)
            }
            index.push(at)
          }
        }
      }
    }
    for (const [joint, pieces] of Object.entries(library.joints)) put(joint, pieces)
    // Whatever is added stands on what is there already and does not move.
    const many = index.length, top = (x: number, z: number) => {
      let high = 0
      for (let k = 0; k < many; k += 3) {
        const [a, b, c] = [index[k], index[k + 1], index[k + 2]]; if (skin[a * 4 + 2]) continue
        const ax = position[a * 3] - x, az = position[a * 3 + 2] - z, bx = position[b * 3] - x, bz = position[b * 3 + 2] - z, cx = position[c * 3] - x, cz = position[c * 3 + 2] - z, u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx
        if (u >= 0 && v >= 0 && w >= 0 || u <= 0 && v <= 0 && w <= 0) { const all = u + v + w; if (all) high = Math.max(high, (position[a * 3 + 1] * u + position[b * 3 + 1] * v + position[c * 3 + 1] * w) / all) }
      }
      return high
    }
    for (const [joint, pieces] of fittingsOf(name, level, top)) put(joint, pieces)
    settle(parts); whose.forEach(({ id, size }, k) => { skin[k * 4 + 3] = id; chunks[k * 4 + 3] = size })
    opennessOf(position, normal, 4, index).forEach((open, k) => { rim[k * 4 + 3] = Math.round(open * 65535) })
    const { max, min } = bounds([position]), shape = { position: new Float32Array(position), normal: new Int8Array(normal), color: new Uint8Array(color), skin: new Uint8Array(skin), pivot: new Float32Array(pivots), chunk: new Float32Array(chunks), rim: new Uint16Array(rim), index: new Uint32Array(index), tall: max[1], wide: Math.max(max[0], max[2], -min[0], -min[2]) }
    this.shapes.set(key, shape)
    return shape
  }
  /** Where shots leave a model of this level, and whether that spot turns with the gun. */
  muzzles(name: string, level = 9): { at: Vec; turns: boolean }[] {
    if (this.workshop?.has(name)) return this.workshop.shape(name, level).muzzles.map(at => ({ at, turns: true }))
    const out: { at: Vec; turns: boolean }[] = []
    for (const [joint, pieces] of Object.entries(this.find(name)?.joints ?? {})) {
      const { from, to, motion } = meaning(joint)
      if (level >= from && level <= to) for (const { color, xyz } of pieces) if (color === MUZZLE) for (let i = 0; i + 23 < xyz.length; i += 24) out.push({ at: turned(...middle(bounds([xyz.slice(i, i + 24)]))), turns: JOINTS[motion] === 'turret' || JOINTS[motion] === 'barrel' })
    }
    return out
  }
}
