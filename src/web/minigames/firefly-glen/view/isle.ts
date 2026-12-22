// The isles that drift in beside the valley: a round meadow with a hanging mountain of earth and rock under it, and the
// lily pond of the first one.
import * as THREE from 'three'
import { rimOf, type Isle } from '../isles'
import { mix, noise, POND } from '../world'
import { earthMaterial, geometry, turfMaterial, type GroundTints, type Turf, type WaterWays } from './ground'
import type { Look } from './look'
import { RoadMap, type Relief } from './maps'

/** Hue over the grass and how much of it; sandiness; glow of the small flowers at night. */
const THEMES: Readonly<Record<Isle['id'], { hue: readonly [number, number, number, number]; sand: number; glint: number; deep: number }>> = {
  wish: { hue: [.82, 1.08, 1, .3], sand: 0, glint: .5, deep: 13 }, herb: { hue: [1, 1.12, .42, .36], sand: 0, glint: 0, deep: 13.4 }, mount: { hue: [.86, 1.12, .66, .34], sand: 0, glint: 0, deep: 16 },
  haven: { hue: [1.12, 1.02, .6, .4], sand: .52, glint: 0, deep: 12.6 }, star: { hue: [.62, 1.12, 1.3, .55], sand: 0, glint: 1, deep: 17 },
}
export function turfOf(isle: Isle, road: RoadMap, tints: GroundTints, shift: THREE.Vector3): Turf {
  const t = THEMES[isle.id]; return { road, tints, base: new THREE.Vector3(isle.y, isle.id === 'wish' ? POND.y : -99, t.sand), theme: new THREE.Vector4(...t.hue), glint: t.glint, shift }
}
/** Rings of the underside: share of the way out, share of the depth. */
const UNDER: readonly (readonly [number, number])[] = [[1, 0], [1.012, .02], [1.006, .055], [.985, .1], [.95, .155], [.9, .22], [.83, .3], [.74, .39], [.64, .49], [.53, .6], [.42, .71], [.31, .81], [.2, .9], [.1, .965], [0, 1]]
const AROUND = 168, RINGS = 38

/** The meadow of an isle and the rock it stands on. */
export function isleGround(look: Look, relief: Relief, isle: Isle, turf: Turf, direct: boolean) {
  const group = new THREE.Group(), grid = relief.of(isle.id), xyz: number[] = [], normals: number[] = [], index: number[] = [], rim = Array.from({ length: AROUND + 1 }, (_, i) => rimOf(isle, i / AROUND * Math.PI * 2))
  const at = (i: number, s: number) => { const a = i / AROUND * Math.PI * 2, r = rim[i] * s; return [isle.x + Math.cos(a) * isle.rx * r, isle.z + Math.sin(a) * isle.rz * r] as const }
  for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= AROUND; i++) {
    const [x, z] = at(i, (j / RINGS) ** .86), n = relief.slope(x, z, grid); xyz.push(x, grid.at(x, z), z); normals.push(n.x, n.y, n.z)
    if (i && j) { const k = j * (AROUND + 1) + i; index.push(k - AROUND - 2, k, k - 1, k - AROUND - 2, k - AROUND - 1, k) }
  }
  const top = new THREE.Mesh(geometry(xyz, index, {}, normals), turfMaterial(look, turf, direct)); top.receiveShadow = true

  const deep = THEMES[isle.id].deep, seed = isle.rx + isle.y * 7, body: number[] = [], faces: number[] = []
  for (const [j, [s, d]] of UNDER.entries()) for (let i = 0; i <= AROUND; i++) {
    const a = i % AROUND / AROUND * Math.PI * 2, [ex, ez] = at(i, 1), edge = grid.at(ex, ez), c = Math.cos(a), n = Math.sin(a), free = Math.min(1, j / 4)
    // Ribs run down the rock, and a few points hang lower than the rest.
    const rib = (noise(c * 3.1 + 20 + seed, n * 3.1 + 20) - .5) * .34 + (noise(c * 8 + 40 + seed, n * 8 + d * 5) - .5) * .2, r = s * (1 + rib * free * (1 - d * .4)), [x, z] = at(i, r)
    const point = noise(x * .17 + seed, z * .17 + 7), drop = deep * d * mix(1, .62 + .72 * point, Math.min(1, d * 2.2)), y = mix(edge, isle.y, Math.min(1, d * 3)) - drop - (j ? (noise(c * 14 + seed, n * 14 + j * 3) - .5) * .9 * free : 0)
    body.push(x, y, z); if (i && j) { const k = j * (AROUND + 1) + i; faces.push(k - AROUND - 2, k - 1, k, k - AROUND - 2, k, k - AROUND - 1) }
  }
  const g = geometry(body, faces), nn = g.attributes.normal as THREE.BufferAttribute
  // Both ends of every ring are the same place.
  for (let j = 0; j < UNDER.length; j++) { const a = j * (AROUND + 1), b = a + AROUND, v = new THREE.Vector3(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize(); nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z) }
  const under = new THREE.Mesh(g, earthMaterial(look, { value: turf.tints.grassA }, direct, turf.shift)); under.receiveShadow = true
  group.add(top, under); return group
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
