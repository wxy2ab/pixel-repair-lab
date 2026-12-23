// Whoever stands far away does not see a window bar. Every sculpted shape keeps two shorter lists of faces behind the full
// one, over the same corners. The distance of the camera decides which list is drawn, and the shadow follows suit.
import * as THREE from 'three'

type Range = readonly [start: number, count: number]
/** Where the camera stands, what it looks at, how many dots of the screen a metre fills from one metre away, and by how many dots a far shape may be off. */
export const sight = { eye: new THREE.Vector3(), at: new THREE.Vector3(), scale: 2500, blur: 2.2 }
/** For shapes that are all over the town at once: they count as being where the camera looks. */
export const around = (into: THREE.Vector3) => { into.copy(sight.at) }

/** Hands out numbers: whoever asks with the same key gets the same one, and a new key gets the next. It does what a Map would
 *  do, but a town asks a few million times while it is being built, and this is several times quicker. */
export class Numbers {
  size = 0; private readonly keys: Float64Array; private readonly given: Int32Array; private readonly mask: number
  constructor(most: number) { let n = 16; while (n < most * 1.6) n *= 2; this.keys = new Float64Array(n).fill(-1); this.given = new Int32Array(n); this.mask = n - 1 }
  of(key: number): number {
    const { keys, given, mask } = this, high = Math.floor(key / 4294967296); let h = Math.imul((key - high * 4294967296) ^ Math.imul(high, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 15
    for (let i = h & mask; ; i = i + 1 & mask) { const k = keys[i]; if (k === key) return given[i]; if (k < 0) { keys[i] = key; return given[i] = this.size++ } }
  }
}
/** Draws all corners inside one small cube together and leaves out the faces that shrink to nothing. `base` is the list to begin with. */
export function lighter(g: THREE.BufferGeometry, base: ArrayLike<number>, cell: number): number[] {
  const p = g.attributes.position.array, n = g.attributes.normal.array, count = g.attributes.position.count, colors = g.userData.hexes as number[] | undefined, tints = new Numbers(256), out: number[] = []
  const cube = (v: number) => ((Math.floor(p[v * 3] / cell) + 4096) * 8192 + Math.floor(p[v * 3 + 1] / cell) + 4096) * 8192 + Math.floor(p[v * 3 + 2] / cell) + 4096
  /** Which of six ways a corner looks. */
  const way = (v: number) => { const x = n[v * 3], y = n[v * 3 + 1], z = n[v * 3 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); return ay >= ax && ay >= az ? y > 0 ? 0 : 1 : ax > az ? x > 0 ? 2 : 3 : z > 0 ? 4 : 5 }
  // One corner gives the cube its place. For every colour and every way to look, the corner nearest to it stands in for the others.
  const place = new Int32Array(count).fill(-1), kind = new Int32Array(count), cubes = new Numbers(count), kinds = new Numbers(count), lead: number[] = [], pick: number[] = [], off = (v: number, l: number) => Math.abs(p[v * 3] - p[l * 3]) + Math.abs(p[v * 3 + 1] - p[l * 3 + 1]) + Math.abs(p[v * 3 + 2] - p[l * 3 + 2])
  for (let i = 0; i < base.length; i++) { const v = base[i]; if (place[v] >= 0) continue; const c = place[v] = cubes.of(cube(v)); if (c === lead.length) lead.push(v); const k = kind[v] = kinds.of((c * 8 + way(v)) * 1024 + tints.of(colors?.[v] ?? 0)), l = lead[c]; if (k === pick.length) pick.push(v); else if (off(v, l) < off(pick[k], l)) pick[k] = v }
  const seen = new Numbers(base.length / 3)
  for (let i = 0; i < base.length; i += 3) {
    const a = base[i], b = base[i + 1], c = base[i + 2]; if (place[a] === place[b] || place[b] === place[c] || place[c] === place[a]) continue
    const x = pick[kind[a]], y = pick[kind[b]], z = pick[kind[c]], was = seen.size; seen.of(x < y && x < z ? (x * count + y) * count + z : y < z ? (y * count + z) * count + x : (z * count + x) * count + y); if (seen.size > was) out.push(x, y, z)
  }
  return out
}
/** Puts the full list and the shorter ones behind each other. Only the full one is drawn until somebody asks for less. */
export function stepped(g: THREE.BufferGeometry, lists: readonly ArrayLike<number>[], cells: readonly number[]) {
  const steps: Range[] = [], used: ArrayLike<number>[] = []; let at = 0
  // A list that hardly saves anything is not worth keeping.
  for (const l of lists) if (steps.length && l.length > steps[steps.length - 1][1] * .9) steps.push(steps[steps.length - 1]); else { steps.push([at, l.length]); used.push(l); at += l.length }
  const all = new (g.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(at); let i = 0; for (const l of used) { all.set(l, i); i += l.length }
  g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, steps[0][1]); g.userData.steps = steps; g.userData.cells = cells; return g
}
/** Where the faces of a step lie: 0 are all of them, 1 and 2 ever fewer. */
export const facesOf = (g: THREE.BufferGeometry, step = 0): Range => (g.userData.steps as Range[] | undefined)?.[step] ?? [0, g.index!.count]

const nothing = new Uint8Array(0)
/** For a shape that nobody will read again: once the graphics card has it, the page forgets its own copy. A large town saves some seventy megabytes that way. */
export function letGo(g: THREE.BufferGeometry) {
  if (!g.boundingSphere) g.computeBoundingSphere(); for (const a of [...Object.values(g.attributes), g.index]) if (a instanceof THREE.BufferAttribute) a.onUpload(() => { a.array = nothing }); return g
}

const middle = new THREE.Vector3()
/** From now on this shape is drawn with as many faces as its distance deserves. `where` helps out if its own place says nothing. */
export function graded<T extends THREE.Mesh>(o: T, where?: (into: THREE.Vector3) => void): T {
  const before = o.onBeforeRender, step = () => {
    const g = o.geometry, cells = g.userData.cells as readonly number[] | undefined; if (!cells) return 0; let near = 0, size = 1
    if (where) where(middle); else { const round = (o as unknown as THREE.InstancedMesh).boundingSphere ?? (g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere))!; size = o.matrixWorld.getMaxScaleOnAxis(); middle.copy(round.center).applyMatrix4(o.matrixWorld); near = round.radius * size * .5 }
    const dots = size * sight.scale / Math.max(1, sight.eye.distanceTo(middle) - near); return cells[1] * dots < sight.blur ? 2 : cells[0] * dots < sight.blur ? 1 : 0
  }, show = (n: number) => { const [at, count] = facesOf(o.geometry, n); o.geometry.setDrawRange(at, count) }
  o.onBeforeRender = (...all) => { before.apply(o, all); show(step()) }; o.onAfterRender = o.onAfterShadow = () => show(0)
  // Seen from far away nobody can tell where a shadow comes from.
  o.onBeforeShadow = () => { show(step() && 2) }; return o
}
