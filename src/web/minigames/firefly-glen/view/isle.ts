// The isles that come up in the bay beside the valley: a round meadow, the beach or the rocks it runs out in, and the lily
// pond of the first one.
import * as THREE from 'three'
import { footOf, SEA } from '../coast'
import { rimOf, type Isle } from '../isles'
import { BOX, noise, POND } from '../world'
import { geometry, turfMaterial, type GroundTints, type Turf, type WaterWays } from './ground'
import type { Look } from './look'
import { RoadMap, type Relief } from './maps'

/** Hue over the grass and how much of it; sandiness; glow of the small flowers at night. */
const THEMES: Readonly<Record<Isle['id'], { hue: readonly [number, number, number, number]; sand: number; glint: number }>> = {
  wish: { hue: [.82, 1.08, 1, .3], sand: 0, glint: .5 }, herb: { hue: [1, 1.12, .42, .36], sand: 0, glint: 0 }, mount: { hue: [.86, 1.12, .66, .34], sand: 0, glint: 0 },
  haven: { hue: [1.12, 1.02, .6, .4], sand: .52, glint: 0 }, star: { hue: [.62, 1.12, 1.3, .55], sand: 0, glint: 1 },
}
export function turfOf(isle: Isle, road: RoadMap, tints: GroundTints, shift: THREE.Vector3): Turf {
  const t = THEMES[isle.id]; return { road, tints, base: new THREE.Vector3(isle.y, isle.id === 'wish' ? POND.y : -99, t.sand), theme: new THREE.Vector4(...t.hue), glint: t.glint, shift, shore: true }
}
/** Rings from the rim down to the floor of the sea: share of the way to the water's edge. */
const FOOT = [0, .14, .32, .5, .68, .84, 1, 1.4, 2.3, 4] as const
const AROUND = 168, RINGS = 38

/** The meadow of an isle and its shore. */
export function isleGround(look: Look, relief: Relief, isle: Isle, turf: Turf, direct: boolean) {
  const group = new THREE.Group(), grid = relief.of(isle.id), xyz: number[] = [], normals: number[] = [], index: number[] = [], rim = Array.from({ length: AROUND + 1 }, (_, i) => rimOf(isle, i / AROUND * Math.PI * 2))
  const at = (i: number, s: number) => { const a = i / AROUND * Math.PI * 2, r = rim[i] * s; return [isle.x + Math.cos(a) * isle.rx * r, isle.z + Math.sin(a) * isle.rz * r] as const }
  for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= AROUND; i++) {
    const [x, z] = at(i, (j / RINGS) ** .86), n = relief.slope(x, z, grid); xyz.push(x, grid.at(x, z), z); normals.push(n.x, n.y, n.z)
    if (i && j) { const k = j * (AROUND + 1) + i; index.push(k - AROUND - 2, k, k - 1, k - AROUND - 2, k - AROUND - 1, k) }
  }
  // Below the rim: rocks with ribs under the high isles, dunes and here and there a low bank under the others.
  const foot = footOf(isle), high = isle.y > 3, seed = isle.rx + isle.y * 7, body: number[] = [], faces: number[] = []
  for (const [j, s] of FOOT.entries()) for (let i = 0; i <= AROUND; i++) {
    const a = i % AROUND / AROUND * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), [ex, ez] = at(i, 1), edge = grid.at(ex, ez), rib = (noise(c * 5 + 20 + seed, n * 5 + 20) - .5) * 1.5 + (noise(c * 13 + 40 + seed, n * 13 + j) - .5) * .7, bank = high ? 1 : Math.max(0, Math.min(1, (noise(c * 3 + seed, n * 3 + 4) - .52) * 5))
    const out = foot * s * (1 - .3 * bank * (1 - Math.min(1, s))) + (j ? rib * bank * (high ? .9 : .5) * Math.min(1, s * 1.6) : 0), steep = s < 1 ? (high ? 1 - (1 - s) ** 1.5 * (.94 + .12 * noise(c * 9 + seed, n * 9)) - (s > .1 && s < .9 ? .1 * Math.sin(s * 12 + rib * 3) : 0) : (1 - bank) * s ** .8 + bank * (1 - (1 - s) ** 1.8)) : 1
    const y = s <= 1 ? edge + (SEA - edge) * Math.max(0, Math.min(1, j ? steep : 0)) : SEA - (s - 1) * foot * (high ? 1.6 : .42), l = Math.hypot(ex - isle.x, ez - isle.z); body.push(ex + (ex - isle.x) / l * out, y, Math.min(BOX.z1 - .6, ez + (ez - isle.z) / l * out))
    if (i && j) { const k = j * (AROUND + 1) + i; faces.push(k - AROUND - 2, k, k - 1, k - AROUND - 2, k - AROUND - 1, k) }
  }
  const g = geometry(body, faces), nn = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3()
  // Both ends of every ring are the same place, and the first ring goes on from the meadow.
  for (let j = 0; j < FOOT.length; j++) { const a = j * (AROUND + 1), b = a + AROUND; v.set(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize(); nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z) }
  if (!high) for (let i = 0; i <= AROUND; i++) { const k = (RINGS * (AROUND + 1) + i) * 3; nn.setXYZ(i, normals[k], normals[k + 1], normals[k + 2]) }
  const skin = turfMaterial(look, turf, direct), top = new THREE.Mesh(geometry(xyz, index, {}, normals), skin), shore = new THREE.Mesh(g, skin); top.receiveShadow = shore.receiveShadow = true; shore.castShadow = high
  group.add(top, shore); return group
}

/** Still water with a little drift on it. */
export function lilyPond(ways: WaterWays) {
  const n = 40, xyz: number[] = [], flow: number[] = [], half: number[] = [], normals: number[] = [], index: number[] = []
  for (let j = 0; j <= 6; j++) for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, r = j / 6 * 1.32, x = Math.cos(a) * r * POND.rx, z = Math.sin(a) * r * POND.rz; xyz.push(POND.x + x, POND.y, POND.z + z); flow.push(x / 3, z * 1.2); half.push(3); normals.push(0, 1, 0)
    if (i && j) { const k = j * (n + 1) + i; index.push(k - n - 2, k, k - 1, k - n - 2, k - n - 1, k) }
  }
  const g = geometry(xyz, index, { flow: [flow, 2], half_: [half, 1] }, normals), mesh = new THREE.Mesh(g, ways.surface); mesh.receiveShadow = true; return mesh
}
/** Round leaves on the water with a slit in them, and here and there a flower. Colours as for any sculpted thing. */
export function lilies(roll: () => number) {
  const xyz: number[] = [], normals: number[] = [], colour: number[] = [], kind: number[] = [], index: number[] = [], put = (x: number, y: number, z: number, n: readonly [number, number, number], c: readonly [number, number, number]) => { xyz.push(x, y, z); normals.push(...n); colour.push(...c); kind.push(0, 0, 1); return xyz.length / 3 - 1 }
  const pads: { x: number; z: number; r: number }[] = []
  for (let i = 0; i < 400 && pads.length < 26; i++) {
    const a = roll() * 6.28, d = Math.sqrt(roll()) * .92, x = POND.x + Math.cos(a) * d * POND.rx, z = POND.z + Math.sin(a) * d * POND.rz, r = .16 + roll() * .17; if (noise(x * .7 + 5, z * .7) < .42 || pads.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + .02)) continue
    pads.push({ x, z, r }); const slit = roll() * 6.28, green = [.09 + roll() * .06, .26 + roll() * .1, .1] as const, y = POND.y + .018 + roll() * .01, mid = put(x, y, z, [0, 1, 0], [green[0] * 1.5, green[1] * 1.3, green[2] * 1.4])
    for (let k = 0; k <= 12; k++) { const t = slit + .22 + k / 12 * (Math.PI * 2 - .44), q = put(x + Math.cos(t) * r, y + .012, z + Math.sin(t) * r, [Math.cos(t) * .25, .97, Math.sin(t) * .25], green); if (k) index.push(mid, q, q - 1) }
    if (r > .23 && roll() < .62) {
      const pink = roll() < .6 ? [.92, .42, .56] as const : [.95, .88, .84] as const, fx = x + Math.cos(slit) * r * .3, fz = z + Math.sin(slit) * r * .3
      for (const [n, out, up] of [[8, .15, .05], [7, .1, .12], [5, .05, .16]] as const) for (let k = 0; k < n; k++) { const t = k / n * 6.28 + out * 9, c = Math.cos(t), s = Math.sin(t), w = .045, b = put(fx, y + .02, fz, [0, 1, 0], [pink[0] * .8, pink[1] * .6, pink[2] * .7]), l = put(fx + c * out * .7 - s * w, y + .02 + up * .7, fz + s * out * .7 + c * w, [c * .3, .9, s * .3], pink), e = put(fx + c * out, y + .03 + up, fz + s * out, [c * .4, .9, s * .4], pink), rr = put(fx + c * out * .7 + s * w, y + .02 + up * .7, fz + s * out * .7 - c * w, [c * .3, .9, s * .3], pink); index.push(b, l, e, b, e, rr) }
      const core = put(fx, y + .1, fz, [0, 1, 0], [.95, .7, .15]); for (let k = 0; k <= 6; k++) { const t = k / 6 * 6.28, q = put(fx + Math.cos(t) * .035, y + .085, fz + Math.sin(t) * .035, [Math.cos(t) * .5, .8, Math.sin(t) * .5], [.95, .62, .12]); if (k) index.push(core, q, q - 1) }
    }
  }
  return geometry(xyz, index, { color: [colour, 3], kind: [kind, 3] }, normals)
}
