// The land around the valley that belongs to nobody: a beach, a harbour, woods, and the mountain the brook comes from. The
// sea lies around it. Nothing here has a part in the simulation; it is there so that the picture has no edge.
import { ISLES, rimShare, type Isle } from './isles'
import { clamp, ease, mix, noise } from './maths'
import { BOX, BROOK_Y, valleyY, type XZ } from './world'

/** Height of the sea; the river lies at zero. */
export const SEA = -1.2
/** The coast lies inside this. Beyond it there is open water. */
export const SHORE = { x0: -56, z0: -58, x1: 56, z1: BOX.z1 } as const
/** The clearing on the north-western headland. */
export const HEAD = { x: -42.2, z: -19.2, r: 4.4, y: 3.7 } as const
/** The stone quay of the harbour: its western, eastern and northern edges, and how high it stands. */
export const QUAY = { x0: 34.8, x1: 40.4, z0: 13, y: .4 } as const
/** The spring on the mountain: a tarn above, a fall, and the pool the brook begins in. */
export const SPRING = { x: -26.4, z: -33.5, top: 15.4, half: 1.25, pool: { x: -25.9, z: -31, r: 2.1 }, tarn: { x: -27.4, z: -37.4, r: 1.9 } } as const

type Egg = readonly [x: number, z: number, rx: number, rz: number]
/** Metres to the outline of an ellipse, positive inside. */
const egg = (x: number, z: number, [cx, cz, rx, rz]: Egg) => { const dx = x - cx, dz = z - cz, k = Math.hypot(dx / rx, dz / rz), least = Math.min(rx, rz); return k < .05 ? least : Math.min(least, Math.hypot(dx, dz) * (1 - k) / k) }
/** The larger of two, with a soft bend between them. */
const most = (a: number, b: number, k: number) => { const h = clamp(.5 + .5 * (a - b) / k); return mix(b, a, h) + k * h * (1 - h) }
const least = (a: number, b: number, k: number) => -most(-a, -b, k)
const EGGS: readonly Egg[] = [
  [-42, -19.4, 10.4, 8.8], /* the north-western headland */ [-37, 25, 10.8, 13.2], /* the beach */ [39.4, -20.4, 10.4, 8.4], /* the north-eastern headland */
  [34.2, -36.4, 8, 7.2], /* the hill behind it */ [-29, -41.2, 9, 12.8], /* the mountain */ [-25, -30.2, 8.6, 6.4], /* its foot, with the pool and the brook */ [19, -28.6, 10.5, 5.6], [-8, -27.6, 10, 4.8],
]
/** Metres from the rim of an isle outwards, negative on its meadow. */
export const offIsle = (i: Isle, x: number, z: number) => { const s = rimShare(i, x, z); return s < .02 ? -i.rz : Math.hypot(x - i.x, z - i.z) * (1 - 1 / s) }
/** How far an isle's foot reaches out beyond its rim, down to the sea: high rock stands straighter than a beach. */
export const footOf = (i: Isle) => i.y > 3 ? 1.5 : 2.3
/** Metres to the water's edge of the coast: positive on land, negative at sea. */
export function inland(x: number, z: number) {
  const far = Math.hypot(Math.max(BOX.x0 - x, x - BOX.x1, 0), Math.max(BOX.z0 - z, 0)); let l = Math.min(BOX.x1 + 2.3 - Math.abs(x), z - BOX.z0 + 2.3)
  if (x > BOX.x1 - 2 && l < 2.4 && z < BOX.z0 + 3 || x < BOX.x0 + 2 && l < 2.4 && z < BOX.z0 + 3) l = 2.3 - far
  for (const e of EGGS) l = most(l, egg(x, z, e), 2.6)
  const wild = ease(0, 6, far); l += ((noise(x * .17 + 9, z * .17 + 2) - .5) * 3 + (noise(x * .5, z * .5 + 7) - .5) * 1.1) * mix(.35, 1, wild)
  // A channel stays open between the coast and every isle.
  if (far > 0) for (const i of ISLES) if (Math.abs(x - i.x) < i.rx + 9 && Math.abs(z - i.z) < i.rz + 9) l = least(l, offIsle(i, x, z) - footOf(i) - 2.4, 1.2)
  // The quay is built of squared stone.
  return Math.max(l, Math.min(QUAY.x1 - x, z - QUAY.z0, x - 30))
}
const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz); return d >= 1 ? 0 : (1 - d * d) ** 2 }
/** Rocks of the mountain: place, height above the sea and reach. */
const PEAKS: readonly (readonly [number, number, number, number])[] = [[-30.4, -43.4, 25, 8.4], [-25.4, -47.2, 18.6, 6.8], [-34, -38.2, 14.6, 5.4], [-27, -38.6, 17, 6.2], [-31.4, -50, 12.5, 5.4]]
function mountain(x: number, z: number) {
  let h = 0
  for (const [px, pz, high, r] of PEAKS) {
    const d = Math.hypot(x - px, z - pz) / r, a = Math.atan2(z - pz, x - px), rib = 1 + .16 * Math.sin(a * 5 + high) + .22 * (noise(x * .5 + high, z * .5) - .5); if (d > 1.5) continue
    h = Math.max(h, high * ease(1.16, .1, d / rib) * (1 - .22 * d))
  }
  // Every few metres the rock steps back and leaves room for a pine.
  return h ? h - .62 * Math.sin(h * 1.75) * Math.min(1, h / 4) + (noise(x * .8, z * .8) - .5) * Math.min(1.5, h * .16) : 0
}
/** How gently the land runs into the water: 0 a beach, 1 rocks. */
export const steepness = (x: number, z: number) => {
  const beach = ease(5.5, 12, z) * ease(BOX.x0 + 3, BOX.x0 - 1, x), cove = .75 * ease(7, 3, Math.hypot(x + 37.6, z + 9.6)), bay = .7 * ease(7, 3, Math.hypot(x - 38, z + 9.4)); return clamp(1 - Math.max(beach, cove, bay) - .3 * ease(.52, .7, noise(x * .12 + 40, z * .12)))
}
/** The few steps of the brook between its pool and the valley. */
export const RUN: readonly XZ[] = [{ x: SPRING.pool.x + .6, z: SPRING.pool.z + 1 }, { x: -24.4, z: -28.9 }, { x: -23.5, z: -28 }, { x: -22.6, z: -27 }]
const runGap = (x: number, z: number) => { let best = 99; for (let i = 1; i < RUN.length; i++) { const a = RUN[i - 1], b = RUN[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)) } return best - .95 }
/** Ground around the valley, and the floor of the sea. */
export function coastY(x: number, z: number) {
  const far = Math.hypot(Math.max(BOX.x0 - x, x - BOX.x1, 0), Math.max(BOX.z0 - z, 0)), l = inland(x, z), rock = steepness(x, z)
  if (l < -.6) { const m = -l; return SEA - Math.min(9.4 + 1.6 * noise(x * .1, z * .1 + 30), mix(.13 * m + .014 * m * m, .75 * m + .02 * m * m, rock)) }
  let h = valleyY(x, z)
  h += 1.5 * bump(x, z, -42, -20, 13, 11) + 2 * bump(x, z, 40.5, -21, 11, 9) + 6.4 * bump(x, z, 34.4, -37, 10, 9) + (noise(x * .24, z * .24 + 50) - .5) * 1.3 * ease(2, 8, far)
  // The headland is levelled for whoever builds there.
  const head = Math.hypot(x - HEAD.x, z - HEAD.z); h = mix(HEAD.y, h, ease(HEAD.r, HEAD.r + 3.4, head))
  // The dunes stay low.
  h = mix(h, 1 + .7 * noise(x * .3, z * .3 + 9), ease(1, 5, BOX.x0 - x) * ease(6, 11, z))
  // The mountain stands back from its pool.
  const pool = Math.min(Math.hypot(x - SPRING.pool.x, z - SPRING.pool.z), runGap(x, z) + SPRING.pool.r), front = ease(SPRING.z + .7, SPRING.z - 1, z + .16 * (x - SPRING.x) ** 2 * .1), near = ease(9, 5.4, Math.abs(x - SPRING.x)), m = SEA + mountain(x, z) * mix(ease(-30.5, -34, z), front, near)
  h = Math.max(h, m); if (pool < SPRING.pool.r + 1.2) h = mix(BROOK_Y - .7, Math.min(h, BROOK_Y + .9), ease(SPRING.pool.r - 1, SPRING.pool.r + 1.2, pool))
  const tarn = Math.hypot(x - SPRING.tarn.x, (z - SPRING.tarn.z) * .8), lip = Math.max(Math.abs(x - SPRING.x) - SPRING.half, z - SPRING.z + .2, SPRING.tarn.z - z); if (Math.min(tarn - SPRING.tarn.r, lip) < 1) h = mix(SPRING.top - .55, h, ease(-.3, 1, Math.min(tarn - SPRING.tarn.r, lip)))
  // Whatever stands by the water has to come down to it.
  const e = Math.max(0, l + .6), lid = SEA - .6 * mix(.25, 1, rock) + mix(.17 * e + .022 * Math.max(0, e - 3) ** 2, 1.5 * e + .5 * e * e, rock); h = least(h, lid, mix(.5, .9, rock))
  if (z > QUAY.z0 - 2.4 && x > BOX.x1) h = mix(QUAY.y - .06, h, ease(0, 2.2, Math.max(QUAY.x0 - 1 - x, QUAY.z0 + .8 - z)))
  // At the edge of the valley the two are one.
  return mix(valleyY(x, z), h, ease(0, 1.8, far))
}
/** The way up to the clearing on the headland, from the end of the forest road. */
export const HEAD_PATH: readonly XZ[] = [{ x: -22, z: -11.6 }, { x: -26, z: -14.4 }, { x: -30.4, z: -15.4 }, { x: -34.6, z: -15.2 }, { x: -38.2, z: -16.6 }, { x: HEAD.x + 1.2, z: HEAD.z + 1.4 }]
