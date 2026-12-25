// How large bosses are drawn. The engine fights with the scale in a boss's own definition (melee reach, hit radii, aim points);
// on screen a boss is as big as its rank asks for: mini bosses stand over the crowd, big bosses over the towers, and a final
// boss over the houses and the castle gate. Purely for show, so changing a size never changes the balance.
import * as THREE from 'three'
import type { ModelLibrary } from './models'
import type { EnemyDef } from './types'

/** Where a flying model's right wing hinges on its body; the left one mirrors it. */
export const WING_MOUNT: Record<string, [number, number, number]> = {
  cloudlancer: [.19, .08, -.04],
  bat: [.1, .04, 0], gargoyle: [.16, .22, -.05], wyvern: [.18, .18, 0], dragon: [.45, .35, -.1], crow: [.06, .03, 0], phoenix: [.3, .25, -.1],
  kite: [.08, .41, .08], ironwing: [.1, .05, 0], spellmoth: [.07, .06, 0],
  swooper: [.13, .16, .02], stormpetrel: [.045, .03, .03], vulture: [.14, .1, -.04], dreadowl: [.22, .04, -.06], emberchick: [.17, 0, -.02], cloudray: [.1, .02, 0],
  dragonfly: [.07, -.03, -.02], hivequeen: [.07, .17, 0], bee: [.04, .13, -.01], silkmoth: [.06, .05, 0], falcon: [.07, .06, .02],
}

/** The space a model fills at scale 1: width and length over the ground, top and bottom, and how far its front reaches. */
export interface Extent {
  w: number; h: number; l: number; front: number; low: number
  /** The point of its body that comes highest on screen, as height and depth from its middle, for headings all the way round. */
  crest: ReadonlyArray<readonly [number, number]>
}
export interface BossBody extends Extent {
  /** Scale the model is drawn at; the extent is already multiplied by it. */
  scale: number
  /** Metres it is drawn behind the spot it fights from, so that its front, not its middle, meets soldiers, walls and the gate. */
  back: number
  /** Height a flying boss's body hangs at: clear of the tower roofs. */
  lift: number
  tier: 1 | 2 | 3
}
/** Most a boss of each rank may measure on the ground: [width, height, length] in metres. A road is about 3.5 wide, an archer
 * tower 3.4 high and a citadel 6. */
const ROOM: Record<1 | 2 | 3, [number, number, number]> = { 1: [3.8, 4.2, 4.6], 2: [6.2, 7, 7.4], 3: [7.2, 8.6, 8.8] }
/** In the air nothing is in the way: [wingspan, height, length]. */
const SKY: Record<1 | 2 | 3, [number, number, number]> = { 1: [5, 4, 5], 2: [9, 7, 8], 3: [12.6, 8, 9.8] }
/** The last boss of the campaign outgrows all others. */
const GRAND: Record<string, number> = { demonKing: 1.2 }
/** Underside of a flying boss over the ground, by rank. */
const CLEARANCE: Record<1 | 2 | 3, number> = { 1: 1.6, 2: 2.6, 3: 3 }

const HEADINGS = 16
/** Up on screen for a camera looking down at 1.02 rad, as Renderer's does by default: height counts, and so does distance. */
const UP = [Math.cos(1.02), Math.sin(1.02)]
function crestOf(at: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, w: number): Array<[number, number]> {
  return Array.from({ length: HEADINGS }, (_, k) => {
    const a = k / HEADINGS * Math.PI * 2, sin = Math.sin(a), cos = Math.cos(a)
    let best: [number, number] = [0, 0], most = -Infinity
    if (at) for (let i = 0; i < at.count; i++) {
      const x = at.getX(i) * cos + at.getZ(i) * sin, z = at.getZ(i) * cos - at.getX(i) * sin, up = at.getY(i) * UP[0] - z * UP[1]
      // A bar is only as wide as the middle of the body: a club held out to the side does not push it up.
      if (Math.abs(x) < w * .3 && up > most) { most = up; best = [at.getY(i), z] }
    }
    return best
  })
}
/** Where the crest of a boss facing this way is, in metres: [height, depth]. */
export function crestAt(body: BossBody, heading: number): readonly [number, number] {
  const k = Math.round(heading / (Math.PI * 2) * HEADINGS) % HEADINGS
  const c = body.crest[k < 0 ? k + HEADINGS : k]
  return c ?? [body.h, 0]
}

/** Size of a model from its geometry, wings spread. */
export function extentOf(lib: ModelLibrary, model: string): Extent {
  const wing = WING_MOUNT[model]
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  const add = (g: THREE.BufferGeometry | null, dx = 0, dy = 0, dz = 0) => {
    const at = g?.getAttribute('position')
    if (at) for (let i = 0; i < at.count; i++) {
      [at.getX(i) + dx, at.getY(i) + dy, at.getZ(i) + dz].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v) })
    }
  }
  let trunk: THREE.BufferGeometry | null
  if (model.startsWith('lord')) {
    // All rigid parts share a single bind pose. Include weapons and luminous crests.
    const xyz: number[] = []
    for (const joint of lib.joints(model)) {
      const { solid, glow } = lib.get(model, joint)
      for (const mesh of [solid, glow]) {
        if (!mesh) continue
        add(mesh)
        for (const v of mesh.getAttribute('position').array) xyz.push(v)
      }
    }
    const w = hi[0] - lo[0]
    return { w, h: hi[1], l: hi[2] - lo[2], front: hi[2], low: lo[1], crest: crestOf(new THREE.Float32BufferAttribute(xyz, 3), w) }
  }
  if (wing) {
    const body = lib.get(model, 'body'), right = lib.get(model, 'wing')
    add(body.solid); add(body.glow)
    add(right.solid, ...wing); add(right.glow, ...wing)
    lo[0] = -hi[0]
    trunk = body.solid
  } else {
    const g = lib.get(model)
    add(g.solid); add(g.glow)
    trunk = g.solid
  }
  if (!Number.isFinite(lo[0])) return { w: .8, h: 1.2, l: .8, front: .4, low: 0, crest: [] }
  const w = hi[0] - lo[0]
  return { w, h: hi[1], l: hi[2] - lo[2], front: hi[2], low: lo[1], crest: crestOf(trunk?.getAttribute('position'), w) }
}

/** How far from its middle the engine lets soldiers fight a boss (see Engine.fight). */
const meleeReach = (def: EnemyDef) => .62 + def.scale * .3

export function bossBody(def: EnemyDef, e: Extent): BossBody {
  const tier = def.boss ?? 1, [w, h, l] = def.flying ? SKY[tier] : ROOM[tier]
  const scale = Math.min(w / e.w, h / (def.flying ? e.h - e.low : e.h), l / e.l) * (GRAND[def.id] ?? 1)
  return {
    w: e.w * scale, h: e.h * scale, l: e.l * scale, front: e.front * scale, low: e.low * scale, scale, tier,
    crest: e.crest.map(([y, z]) => [y * scale, z * scale] as const),
    back: def.flying ? 0 : Math.max(0, e.front * scale * .85 - meleeReach(def)),
    lift: def.flying ? CLEARANCE[tier] - e.low * scale : 0,
  }
}

const hash = (x: number, y: number, z: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return v - Math.floor(v)
}
/**
 * A model made for a man-sized enemy shows large bare faces once it is drawn as a giant. This cuts every face down to facets no
 * longer than edge (model units), chips the new corners slightly inwards, never outwards, so nothing covers an eye or a buckle that
 * lies on the surface, and varies the tone from facet to facet, darker towards the feet. Shared corners move together: no gaps.
 */
export function chisel(source: THREE.BufferGeometry, edge: number, chip = .09): THREE.BufferGeometry {
  let xyz = Array.from(source.getAttribute('position').array as Float32Array)
  let rgb = Array.from(source.getAttribute('color').array as Float32Array)
  const key = (x: number, y: number, z: number) => `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`
  for (let pass = 0; pass < 6; pass++) {
    const points: number[] = [], tones: number[] = []
    let cut = false
    const face = (...p: number[][]) => { for (const q of p) points.push(q[0], q[1], q[2]) }
    const normals = new Map<string, number[]>(), middles: number[][] = []
    for (let i = 0; i < xyz.length; i += 9) {
      const p = [0, 3, 6].map(k => xyz.slice(i + k, i + k + 3))
      const long = [0, 1, 2].map(k => Math.hypot(p[k][0] - p[(k + 1) % 3][0], p[k][1] - p[(k + 1) % 3][1], p[k][2] - p[(k + 1) % 3][2]) > edge)
      const m = [0, 1, 2].map(k => [0, 1, 2].map(a => (p[k][a] + p[(k + 1) % 3][a]) / 2))
      if (long.some(Boolean)) {
        cut = true
        const u = [0, 1, 2].map(a => p[1][a] - p[0][a]), v = [0, 1, 2].map(a => p[2][a] - p[0][a])
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1
        for (let k = 0; k < 3; k++) if (long[k]) {
          const id = key(m[k][0], m[k][1], m[k][2]), sum = normals.get(id)
          if (sum) for (let a = 0; a < 3; a++) sum[a] += n[a] / len
          else normals.set(id, n.map(c => c / len))
          middles.push(m[k])
        }
      }
      const before = points.length
      const count = long.filter(Boolean).length
      if (count === 0) face(p[0], p[1], p[2])
      else if (count === 3) { face(p[0], m[0], m[2]); face(m[0], p[1], m[1]); face(m[2], m[1], p[2]); face(m[0], m[1], m[2]) }
      else {
        // Turned so that the one cut edge, or the first of two, runs from corner 0 to corner 1.
        const t = count === 1 ? long.indexOf(true) : long[0] && long[1] ? 0 : long[1] && long[2] ? 1 : 2
        const [a, b, c] = [p[t], p[(t + 1) % 3], p[(t + 2) % 3]], ab = m[t], bc = m[(t + 1) % 3]
        if (count === 1) { face(a, ab, c); face(ab, b, c) }
        else { face(a, ab, c); face(ab, bc, c); face(ab, b, bc) }
      }
      for (let k = before; k < points.length; k += 3) tones.push(rgb[i], rgb[i + 1], rgb[i + 2])
    }
    if (!cut) break
    // Every copy of a new corner takes the same small step into the body.
    const moved = new Map<string, number[]>()
    for (const m of middles) {
      const id = key(m[0], m[1], m[2])
      if (moved.has(id)) continue
      const n = normals.get(id)!, len = Math.hypot(...n)
      const step = len < .2 ? 0 : edge * chip * hash(m[0], m[1], m[2]) / len
      moved.set(id, m.map((v, a) => v - n[a] * step))
    }
    for (let i = 0; i < points.length; i += 3) {
      const to = moved.get(key(points[i], points[i + 1], points[i + 2]))
      if (to) { points[i] = to[0]; points[i + 1] = to[1]; points[i + 2] = to[2] }
    }
    xyz = points
    rgb = tones
  }
  let top = -Infinity, low = Infinity
  for (let i = 1; i < xyz.length; i += 3) { top = Math.max(top, xyz[i]); low = Math.min(low, xyz[i]) }
  for (let i = 0; i < xyz.length; i += 9) {
    const x = (xyz[i] + xyz[i + 3] + xyz[i + 6]) / 3, y = (xyz[i + 1] + xyz[i + 4] + xyz[i + 7]) / 3, z = (xyz[i + 2] + xyz[i + 5] + xyz[i + 8]) / 3
    const tone = (.86 + .26 * hash(x, y, z)) * (.8 + .32 * Math.min(1, (y - low) / Math.max(.01, top - low) * 1.35))
    // Bright toy colours read as plastic at this size, so they are muted a little.
    for (let k = 0; k < 9; k += 3) {
      const grey = .3 * rgb[i + k] + .59 * rgb[i + k + 1] + .11 * rgb[i + k + 2]
      for (let c = 0; c < 3; c++) rgb[i + k + c] = (rgb[i + k + c] * .74 + grey * .26) * tone
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  return g
}
/** Longest facet of a boss as it is drawn, in metres. */
export const FACET = .75
