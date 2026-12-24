import type { Struct } from './engine'
import { Batch, dice, mix, saturate, shade, smooth, TAU, type Vec } from './landscapeMesh'

export type Site = Pick<Struct, 'x' | 'y' | 'side' | 'slot' | 'kind' | 'wall'>
export function fortYaw(s: Site) {
  return s.wall ? -Math.atan2(s.wall.by - s.wall.ay, s.wall.bx - s.wall.ax) : s.side ? -.39 : .39
}
export function condition(s: Pick<Struct, 'hp' | 'max'>) {
  return s.hp > s.max * .82 ? 0 : s.hp > s.max * .58 ? 1 : s.hp > s.max * .32 ? 2 : 3
}

// Faceted chip and branching cracks in the plane of a wall. The recessed dark
// centre is surrounded by a ragged fresh stone lip that catches grazing light.
export function fracture(b: Batch, x: number, y: number, z: number, radius: number, side: number, stage: number) {
  const random = dice(Math.round(Math.abs(x * 751 + y * 103 + z * 79)))
  const center: Vec = [x, y, z + .014 * side]
  const size = radius * (.085 + stage * .056)
  let inner: Vec = [x + size, y, z + .026 * side], outer: Vec = [x + size * 1.46, y, z + .012 * side]
  b.joint()
  for (let i = 1; i <= 10; i++) {
    const a = TAU * i / 10, dx = Math.cos(a), dy = Math.sin(a), r = i === 10 ? size : (.63 + random() * .66) * size
    const u: Vec = [x + r * dx, y + r * dy, z + .039 * side]
    const v: Vec = [x + r * 1.46 * dx, y + r * 1.46 * dy, z + .011 * side]
    b.face(center, inner, u, i % 3 ? 0x231925 : 0x473438)
    b.face(inner, outer, v, i % 3 ? 0x7b6352 : 0xdfb67a, u)
    inner = u
    outer = v
  }
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i + .21 + random() * .58) / 4, dx = Math.cos(a), dy = Math.sin(a)
    const reach = (i % 2 ? .86 + random() * .32 : .37 + random() * .48) * radius
    let p = x, q = y
    for (let k = 0; k < 5; k++) {
      const h = (k + 1) * reach / 5, u = radius * (random() - .5) * .29
      const l = x + h * dx + u * dy, m = y + h * dy - u * dx
      const w = (.008 + .042 * (1 - k / 5)) * radius
      const edge = z + (.022 + i * .002) * side
      b.face([p - dy * w, q + dx * w, edge], [p + dy * w, q - dx * w, edge],
        [l + dy * w * .75, m - dx * w * .75, edge], 0x251a20, [l - dy * w * .75, m + dx * w * .75, edge])
      if (k === 2 && i % 2) b.face([p - dy * w, q + dx * w, edge], [p + dy * w, q - dx * w, edge],
        [l + dy * reach * .26, m - dx * reach * .26, edge], 0x342527)
      p = l; q = m
    }
  }
  b.joint()
}

/** Darken stone and singe timber around the burned-out side, while preserving
 * some faction colours and the readable silhouette of the remaining wing. */
export function singe(b: Batch, stage: number) {
  const amount = [0, .14, .33, .52][stage]
  for (let i = 0, k = 0; i < b.xyz.length; i += 3, k += 4) {
    const x = b.xyz[i], y = b.xyz[i + 1], z = b.xyz[i + 2]
    const heat = saturate(.51 + x * .093 + y * .038 + .21 * Math.sin(x * 2.3 + z - y * 3.6))
    const soot = heat * amount
    b.rgb[k] *= 1 - soot * .91
    b.rgb[k + 1] *= 1 - soot * 1.04
    b.rgb[k + 2] *= 1 - soot
  }
}

/** A single updatable position buffer, partitioned once on death. Each block
 * rotates about its own centre. The arch gives way before the two towers. */
export class Collapse {
  private readonly source: Float32Array
  readonly positions: Float32Array
  private readonly motion: Float32Array
  readonly duration: number
  private readonly acceleration: number
  constructor(coords: ArrayLike<number>, private readonly ends: number[], s: Site) {
    this.source = new Float32Array(coords)
    this.positions = this.source.slice()
    const gate = s.kind === 'gate', core = s.kind === 'core'
    const random = dice(671 + Math.round(s.x * 89 + s.y * 113))
    this.duration = core ? 1.26 : gate ? .99 : .92
    this.acceleration = core ? 25 : 31
    const motion = this.motion = new Float32Array(ends.length * 8)
    for (let first = 0, j = 0; j < ends.length; j++) {
      const end = ends[j], k = j * 8
      if (end <= first) continue
      let x = 0, y = 0, z = 0
      for (let i = first; i < end; i += 3) {
        x += coords[i]; y += coords[i + 1]; z += coords[i + 2]
      }
      const n = 3 / (end - first)
      motion[k] = x *= n; motion[k + 1] = y *= n; motion[k + 2] = z *= n
      const dir = x === 0 ? (random() > .5 ? 1 : -1) : Math.sign(x)
      const wing = gate && Math.abs(x) > 5
      motion[k + 3] = (wing ? .15 : 0) + random() * (core ? .21 : .1)
      motion[k + 4] = dir * (wing ? y * .31 : 1.1 + random() * 2.6)
      motion[k + 5] = (random() - .5) * 4.3
      motion[k + 6] = -dir * (.32 + random() * (wing ? .86 : 2.9))
      motion[k + 7] = (random() - .5) * 2.5
      first = end
    }
  }
  step(elapsed: number) {
    const src = this.source, dst = this.positions, motion = this.motion
    if (elapsed <= 0) {
      dst.set(src)
      return dst
    }
    for (let j = 0, first = 0; j < this.ends.length; j++) {
      const k = j * 8, end = this.ends[j]
      const t = Math.max(0, elapsed - motion[k + 3])
      const x = motion[k], y = motion[k + 1], z = motion[k + 2]
      const px = x + t * motion[k + 4], py = y - t * t * this.acceleration, pz = z + t * motion[k + 5]
      const a = motion[k + 6] * t, p = motion[k + 7] * t
      const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p)
      // Settle large roof and wall sections into the debris at grade.
      const f = 1 - smooth(.0, .85, -py)
      for (let i = first; i < end; i += 3) {
        const u = src[i] - x, v = src[i + 1] - y, w = src[i + 2] - z
        const h = sa * u + ca * v
        dst[i] = px + (ca * u - sa * v) * f
        dst[i + 1] = py + (cp * h - sp * w) * f
        dst[i + 2] = pz + (sp * h + cp * w) * f
      }
      first = end
    }
    return dst
  }
}

/** Persistent wreckage hugs the edges of a breach. Scattered gravel in the
 * walking corridor stays below the boots and the rebuild cross remains clear. */
export function rubble(s: Site) {
  const b = new Batch(), random = dice(13553 + Math.round(s.x * 131 + s.y * 211))
  const gate = s.kind === 'gate', core = s.kind === 'core', plinth = s.slot >= 0
  const wall = s.wall
  const half = wall ? Math.hypot(wall.bx - wall.ax, wall.by - wall.ay) : core ? 6.4 : plinth ? 3.05 : 2.18
  const floor = plinth ? .13 : 0
  const stone = 0x948072, black = 0x412d32, beam = 0x593321, pale = 0xf3c980
  const blocks = gate ? 74 : core ? 92 : wall ? 30 : 42
  for (let j = 0; j < blocks; j++) {
    const a = random() * TAU, side = j % 2 ? -1 : 1
    const scatter = j % 5 === 0, radius = half * (.67 + random() * .47)
    const x = wall ? side * half * (scatter ? random() * .7 : .69 + random() * .31) : Math.cos(a) * radius
    const z = wall ? (random() - .5) * (gate ? 4.9 : 3.86) : Math.sin(a) * radius
    const tone = mix(stone, j % 3 ? black : 0xffdfad, random() * .69)
    const r = scatter ? .11 + .16 * random() : .29 + random() * .39
    const h = scatter ? .04 + .074 * random() : (.21 + .55 * random()) * (wall && !gate ? .64 : 1)
    if (j % 3) b.round(x, floor - .05, z, r, r * (.3 + random() * .53), h + .05, tone, 5, a)
    else b.box(x, floor + h * .49, z, r * 1.64, h, r, tone, a)
  }
  for (const side of [-1, 1]) {
    const x = side * half
    b.beam([x * .72, floor + .12, -1.52], [x, floor + (gate ? 1.14 : .65), 1.62],
      .21, beam, .17, 4)
    b.beam([x, floor + .18, -.96], [x * .78, floor + (gate ? 1.8 : .79), .46],
      .17, shade(beam, .66), .11, 5)
    if (gate || core) {
      b.round(x * 1.16, -.14, 0, 1.81, 1.54, .73, stone, 8)
      for (let j = 0; j < 6; j++) {
        const a = j * TAU / 6, px = x * 1.16 + Math.cos(a) * 1.08, pz = Math.sin(a) * 1.08
        b.box(px, .72, pz, .84, .38 + random() * 1.01, 1.02, mix(stone, pale, random() * .74), a)
      }
      // Snapped finial, fallen roof tiles and a slanted iron grille.
      b.beam([x * .86, .32, 1.89], [x * 1.29, .82, 2.23], .23, 0xd69742, .01, 6)
      for (let i = 0; i < 5; i++) {
        b.box(x * .92 + random() * 1.27, .52 + random() * .3, 1 + random() * .74,
          .71, .18, .66, s.side ? 0x9e2b36 : 0x204f99, random() * 2)
        if (gate) b.beam([x * .62, .11, 1.22 - i * .57], [x * .93, .68, 1.11 - i * .57], .084, 0x443b42, .072, 4)
      }
    }
  }
  if (core) {
    // The final camera lingers on the keep. Its inner court retains the
    // shattered capstone, a chimney stub and the fallen gilded crown.
    b.round(0, -.08, 0, 4.67, 4.25, .38, 0x51444a, 12)
    b.round(.65, .27, -.56, 3.71, 2.54, .81, 0x645453, 9)
    for (let j = 0; j < 44; j++) {
      const a = j * 2.4, r = Math.sqrt(random()) * 4.85
      const x = r * Math.cos(a), z = r * Math.sin(a)
      const h = .29 + Math.max(0, 4.18 - r) * .3
      const tone = mix(stone, j % 2 ? black : 0xe9d2a4, .17 + random() * .51)
      b.box(x, h, z, .9 + random() * .66, .48 + random() * .51, .83, tone, a)
    }
    b.round(2.51, .32, -1.56, 1.44, 1.23, 1.17, stone, 8)
    b.round(2.51, 1.48, -1.56, 1.28, 1.32, .19, 0xd2903a, 8)
    for (let j = 0; j < 4; j++) {
      const a = j * Math.PI / 4
      b.box(2.51 + Math.cos(a), 1.85, -1.56 - Math.sin(a), .67, .51 + random(), .81, stone, -a)
    }
    const tiles = s.side ? 0xb42f3c : 0x154891
    b.beam([-1.14, 1.06, -.49], [-.79, 1.78, .14], 1.91, 0xc88831, 1.86, 9)
    b.beam([-.79, 1.78, .14], [.25, 1.05, 2.82], 1.96, tiles, .47, 9)
    b.beam([-.39, 1.39, 1.39], [.51, .92, 3.39], 1.34, shade(tiles, .7), .21, 9)
    b.beam([.48, .93, 3.21], [1.31, .51, 4.83], .29, 0xf5b94a, .018, 6)
    b.beam([-3.45, .64, 2.53], [1.49, 2.26, -.59], .21, black, .12, 5)
    b.beam([-2.87, .91, 3.19], [-1.62, 2.79, .39], .14, 0x884424, .08, 4)
  }
  return b
}
