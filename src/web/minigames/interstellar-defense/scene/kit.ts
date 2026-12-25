// Buildings, places and scenery come from the models of Star Claw Legion, cut into chunks here: every chunk knows the point it
// moves about, so guns turn, lamps blink, and whatever is hit badly enough loses its pieces one after the other.
import type { RaceId } from '../types'
import type { Vec } from '../art/forge'

interface Piece { color: number; metal?: boolean; rough?: number; glow?: number; xyz: number[]; faces: number[] }
type Shapes = Record<string, Record<string, Piece[]>>
/** One file of models: hulls keep their edges, whatever has grown is round. */
export interface Library { shapes: Shapes; crease: number }
const FILES: Record<RaceId | 'neutral', { crease: number; load: () => Promise<{ default: unknown }> }> = {
  human: { crease: 32, load: () => import('../../star-claw/human.generated.json') }, swarm: { crease: 64, load: () => import('../../star-claw/swarm.generated.json') },
  meteor: { crease: 26, load: () => import('../../star-claw/meteor.generated.json') }, radiant: { crease: 46, load: () => import('../../star-claw/radiant.generated.json') },
  dark: { crease: 20, load: () => import('../../star-claw/dark.generated.json') }, neutral: { crease: 32, load: () => import('../../star-claw/neutral.generated.json') },
}
const loaded = new Map<string, Promise<Library>>()
export const libraryOf = (id: RaceId | 'neutral') => { let file = loaded.get(id); if (!file) loaded.set(id, file = FILES[id].load().then(({ default: shapes }) => ({ shapes: shapes as Shapes, crease: FILES[id].crease }))); return file }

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
export interface Shape { position: Float32Array; normal: Int8Array; color: Uint8Array; /** Share of the side's colour, metal, joint, and which chunk it belongs to. */ skin: Uint8Array; pivot: Float32Array; /** Middle of the chunk, and how big it is. */ chunk: Float32Array; index: Uint32Array; tall: number; wide: number }
export class Kit {
  private readonly shapes = new Map<string, Shape>()
  constructor(private readonly libraries: readonly Library[]) {}
  private find(model: string) { return this.libraries.find(library => library.shapes[model]) }
  has(model: string) { return !!this.find(model) }
  /** The lowest level at which a model already looks the way it does at this one. */
  stageAt(name: string, level: number) {
    let stage = 1
    for (const joint of Object.keys(this.find(name)?.shapes[name] ?? {})) { const { from, to } = meaning(joint); if (from <= level) stage = Math.max(stage, from); if (to < level) stage = Math.max(stage, to + 1) }
    return stage
  }
  shape(name: string, level = 9): Shape {
    const key = name + '@' + level, known = this.shapes.get(key)
    if (known) return known
    const library = this.find(name)
    if (!library) throw Error('Missing model ' + name)
    const position: number[] = [], normal: number[] = [], color: number[] = [], skin: number[] = [], pivots: number[] = [], chunks: number[] = [], index: number[] = []
    let number = 0
    for (const [joint, pieces] of Object.entries(library.shapes[name])) {
      const { from, to, motion } = meaning(joint)
      if (level < from || level > to) continue
      for (const piece of pieces) {
        if (piece.color === PIVOT || piece.color === MUZZLE) continue
        const share = shareOf(piece.color), glow = piece.glow ? Math.min(1, .35 + piece.glow * .65) : 0, pivot = turned(...pivotOf(JOINTS[motion], pieces, piece)), metal = piece.metal ? 1 - Math.min(.75, piece.rough ?? .5) : 0
        const { xyz, faces } = piece, limit = Math.cos(library.crease * Math.PI / 180), many = xyz.length / 3, parent = Array.from({ length: many }, (_, k) => k)
        const root = (k: number): number => { while (parent[k] !== k) k = parent[k] = parent[parent[k]]; return k }
        // Corners in the same place belong together, and faces that share a corner are one chunk.
        const spots = new Map<string, number>()
        for (let k = 0; k < many; k++) { const at = `${xyz[k * 3].toFixed(3)},${xyz[k * 3 + 1].toFixed(3)},${xyz[k * 3 + 2].toFixed(3)}`, first = spots.get(at); if (first === undefined) spots.set(at, k); else parent[root(k)] = root(first) }
        const normals: number[][] = [], around: number[][] = Array.from({ length: many }, () => [])
        for (let f = 0; f < faces.length; f += 3) {
          const [a, b, c] = [faces[f] * 3, faces[f + 1] * 3, faces[f + 2] * 3], ux = xyz[b] - xyz[a], uy = xyz[b + 1] - xyz[a + 1], uz = xyz[b + 2] - xyz[a + 2], vx = xyz[c] - xyz[a], vy = xyz[c + 1] - xyz[a + 1], vz = xyz[c + 2] - xyz[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], d = Math.hypot(...n) || 1
          normals.push([n[0], n[1], n[2], d]); parent[root(faces[f + 1])] = root(faces[f]); parent[root(faces[f + 2])] = root(faces[f])
          for (let k = 0; k < 3; k++) around[faces[f + k]].push(f / 3)
        }
        const groups = new Map<number, { id: number; at: number[]; size: number }>(), lists = new Map<number, number[]>()
        for (let k = 0; k < many; k++) { const r = root(k); let list = lists.get(r); if (!list) lists.set(r, list = []); list.push(xyz[k * 3], xyz[k * 3 + 1], xyz[k * 3 + 2]) }
        for (const [r, list] of lists) { const box = bounds([list]); groups.set(r, { id: number++ % 255, at: turned(...middle(box)), size: Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) }) }
        const seen = new Map<string, number>(), tint = share ? [255, 255, 255] : [piece.color >> 16, piece.color >> 8 & 255, piece.color & 255]
        for (let f = 0; f < faces.length; f++) {
          const corner = faces[f], n = normals[Math.floor(f / 3)]; let x = 0, y = 0, z = 0
          for (const other of around[corner]) { const o = normals[other]; if ((n[0] * o[0] + n[1] * o[1] + n[2] * o[2]) / n[3] / o[3] < limit) continue; x += o[0]; y += o[1]; z += o[2] }
          const d = Math.hypot(x, y, z) || 1, way = turned(x / d, y / d, z / d), id = corner + '|' + way.map(v => v.toFixed(2)); let at = seen.get(id)
          if (at === undefined) {
            seen.set(id, at = position.length / 3); const chunk = groups.get(root(corner))!
            position.push(...turned(xyz[corner * 3], xyz[corner * 3 + 1], xyz[corner * 3 + 2])); normal.push(...way.map(v => Math.round(v * 127)), 0); color.push(...tint, Math.round(glow * 255)); skin.push(Math.round(share * 255), Math.round(metal * 255), motion, chunk.id); pivots.push(...pivot); chunks.push(...chunk.at, chunk.size)
          }
          index.push(at)
        }
      }
    }
    const { max, min } = bounds([position]), shape = { position: new Float32Array(position), normal: new Int8Array(normal), color: new Uint8Array(color), skin: new Uint8Array(skin), pivot: new Float32Array(pivots), chunk: new Float32Array(chunks), index: new Uint32Array(index), tall: max[1], wide: Math.max(max[0], max[2], -min[0], -min[2]) }
    this.shapes.set(key, shape)
    return shape
  }
  /** Where shots leave a model of this level, and whether that spot turns with the gun. */
  muzzles(name: string, level = 9): { at: Vec; turns: boolean }[] {
    const out: { at: Vec; turns: boolean }[] = []
    for (const [joint, pieces] of Object.entries(this.find(name)?.shapes[name] ?? {})) {
      const { from, to, motion } = meaning(joint)
      if (level >= from && level <= to) for (const { color, xyz } of pieces) if (color === MUZZLE) for (let i = 0; i + 23 < xyz.length; i += 24) out.push({ at: turned(...middle(bounds([xyz.slice(i, i + 24)]))), turns: JOINTS[motion] === 'turret' || JOINTS[motion] === 'barrel' })
    }
    return out
  }
}
