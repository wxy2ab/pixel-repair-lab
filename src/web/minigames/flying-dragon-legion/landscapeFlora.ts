import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Material } from '@babylonjs/core/Materials/material'
import { Batch, dice, mix, shade, TAU, type Vec } from './landscapeMesh'
import type { StageContext } from './stage'
import type { Relief } from './landscapeRelief'
import { H, W } from './maps'

const flowers = [0xffeb58, 0xffecaf, 0xf98b5c, 0xe3c4ff, 0xffcc39]
const wood = 0x60402e

/** Asymmetric, interlocking crowns and rocks. One ring under the widest point, one above it. */
function clump(b: Batch, x: number, y: number, z: number, r: number, h: number, hue: number, seed: number, cliff = false) {
  const n = cliff ? 7 : 5
  const shoulder = cliff ? .77 : .48, ratio = cliff ? .72 : .61
  const base: Vec = [x, y, z], top: Vec = [x + r * .09, y + h, z - r * .21]
  const ring = (j: number, high: boolean): Vec => {
    const a = seed + (high ? .29 : 0) - j * TAU / n
    const width = r * (1 + .15 * Math.sin(a * 7 + seed)) * (high ? ratio : 1)
    return [x + Math.cos(a) * width, y + h * ((high ? .77 : shoulder * .41) + .094 * Math.sin(a * 2)), z + Math.sin(a) * width]
  }
  let a = ring(0, false), c = ring(0, true)
  for (let i = 1; i <= n; i++) {
    const p = ring(i, false), q = ring(i, true)
    if (!cliff) b.face(a, base, p, shade(hue, .69))
    b.face(a, p, q, shade(hue, .97 - .05 * (i % 3)), c, .64, 1.08)
    b.face(c, q, top, shade(hue, cliff ? 1.14 : 1.09), undefined, .93, 1.12)
    a = p
    c = q
  }
}

// Wind effects use pairs of cached offsets. Every other vertex remains anchored.
class Gust {
  private sway: number[] = []
  private mesh?: Mesh
  private xyz?: Float32Array
  private source?: Float32Array
  attach(b: Batch, ctx: StageContext, material: Material, cast: boolean) {
    if (!b.indices.length) return
    const mesh = this.mesh = b.mesh(cast ? 'grove' : 'wildflowers', material, this.sway.length > 0)
    mesh.scaling.setAll(ctx.scale / 2)
    mesh.freezeWorldMatrix()
    if (cast) ctx.cast(mesh)
    if (this.sway.length) {
      this.source = new Float32Array(b.xyz)
      this.xyz = new Float32Array(b.xyz)
    }
    return mesh
  }
  group(count: number, start: number, amount: number, phase: number) {
    this.sway.push(start, start + 3 * count, amount, phase)
  }
  update(now: number) {
    if (!this.source || !this.xyz || !this.mesh || !this.mesh.isEnabled()) return
    const t = now * 2.91
    for (let i = 0; i < this.sway.length; i += 4) {
      const offset = this.sway[i + 2] * Math.sin(t + this.sway[i + 3])
      for (let k = this.sway[i]; k < this.sway[i + 1]; k += 3) this.xyz[k] = this.source[k] + offset
    }
    this.mesh.updateVerticesData('position', this.xyz)
  }
}

export class Flora {
  private grass = new Gust()
  private leaves = new Gust()
  private last = -1
  constructor(ctx: StageContext, land: Relief, material: Material, reflected: Mesh[]) {
    const random = dice(1169), { theme, field } = land
    const snow = theme === 'snow', dry = theme === 'waste' || theme === 'lava'
    const palm = theme === 'sea' || theme === 'desert'
    const [shadow, sun, road, canopy, fresh, stone] = land.land
    const grass = new Batch(), near = new Batch(), far = new Batch(), rocks = new Batch()
    const wind = ctx.quality > 0, quality = ctx.quality
    const tree = (x: number, z: number, size: number, distant: boolean) => {
      const b = distant ? far : near
      const base = land.bed(x, z) - .33, px = x * 2, pz = z * 2, height = size * 5.86
      const hue = mix(canopy, fresh, random() * .87)
      b.round(px, base - size * .35, pz, .36 * size, .12 * size, height * .74, wood, 5, 0, false)
      if (dry) {
        for (const s of [-1, 1]) {
          const end: Vec = [px + s * size * 1.02, base + .44 * height, pz + size * .69]
          b.beam([px, base + .3 * height, pz], end, .14 * size, wood, .11 * size, 4)
          b.beam(end, [end[0] + .39, end[1] + size * 1.34, end[2] + .2], .11 * size, wood, 0, 4)
        }
        return
      }
      const phase = .7 * x + .33 * z
      if (!distant && quality) for (let j = 0; j < 4; j++) {
        const a = phase + j * TAU / 4
        b.beam([px, base + .84 * size, pz], [px + Math.cos(a) * .85 * size, base, pz + Math.sin(a) * .85 * size],
          .16 * size, wood, .08 * size, 4)
      }
      const fir = snow || theme === 'mountain' || (theme === 'forest' ? random() < .67 : random() < .16)
      if (palm) {
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * TAU
          const p: Vec = [px, base + height * .61, pz], q: Vec = [px + Math.cos(a) * size * 2.65, p[1] - size * .5, pz + Math.sin(a) * size * 2.65]
          const u = (p[0] + q[0]) / 2, v = (p[2] + q[2]) / 2
          b.face(p, [u - .47 * Math.sin(a), p[1] + .67, v + .47 * Math.cos(a)], q, hue,
            [u + .47 * Math.sin(a), p[1] + .67, v - .47 * Math.cos(a)])
        }
      } else if (fir) {
        const levels = distant ? 2 : 3
        for (let k = 0; k < levels; k++) {
          const t = k / levels, py = base + height * (.19 + .55 * t), w = size * (1.71 - t)
          const angles = distant ? 5 : 7
          const start = b.xyz.length
          for (let j = 0; j < angles; j++) {
            const a = phase - j * TAU / angles + .34 * k, u = a - TAU / angles
            b.face([px + Math.cos(a) * w, py + .24 * Math.sin(a * 3), pz + Math.sin(a) * w],
              [px + Math.cos(u) * w, py + .24 * Math.sin(u * 3), pz + Math.sin(u) * w],
              [px, py + size * (2.54 + .43 * (1 - t)), pz], shade(hue, .77 + t * .46), undefined, .74, 1.24)
            if (distant || !quality) continue
            // Each bough forks downward, with lighter new growth angling up toward the sun.
            const v = .5 * (a + u), tip = w * (1.05 + .17 * Math.sin(phase + 47 * j))
            const branch: Vec = [px + tip * Math.cos(v), py - .18 * size, pz + tip * Math.sin(v)]
            const apex: Vec = [px + .43 * w * Math.cos(v), py + size * 1.61, pz + .43 * w * Math.sin(v)]
            const left: Vec = [px + w * Math.cos(a), py + .18 * size, pz + w * Math.sin(a)]
            const right: Vec = [px + w * Math.cos(u), py + .18 * size, pz + w * Math.sin(u)]
            const tipColor = snow ? 0xe2f0ff : mix(hue, fresh, .19 + .19 * t)
            b.face(left, branch, apex, tipColor, undefined, .82, 1.03)
            b.face(branch, right, apex, shade(tipColor, .9), undefined, .84, 1.1)
          }
          if (snow) b.round(px, py + .35 * size, pz, w * .96, 0, 2.43 * size, 0xd9f3ff, angles, phase)
          if (!distant && wind && k === levels - 1) this.leaves.group((b.xyz.length - start) / 3, start, size * .14, phase)
        }
      } else {
        const start = b.xyz.length
        clump(b, px, base + size * 1.72, pz, size * 2.06, size * 3.79, hue, phase)
        if (!distant && quality) for (let k = 0; k < 3; k++) {
          const angle = phase + TAU * k / 3
          b.beam([px, base + 1.31 * size, pz], [px + Math.cos(angle) * 1.48 * size, base + size * (2.28 + .48 * k),
            pz + Math.sin(angle) * 1.48 * size], size * .18, wood, size * .12, 5)
          clump(b, px + Math.cos(angle) * size * 1.39, base + size * (1.79 + .48 * k), pz + Math.sin(angle) * size * 1.39,
            size * (1.4 - .1 * k), size * 2.06, mix(hue, fresh, k * .14), angle)
        }
        if (!distant && wind) this.leaves.group((b.xyz.length - start) / 3, start, size * .10, phase)
      }
    }

    // Plant only inside blocked hills or outside the navigation rectangle.
    for (const h of field.hills) {
      const [cx, cz] = h.at
      if (h.kind === 'lake') continue
      if (h.kind === 'hill') for (let i = 0; i < 23; i++) {
        const a = i * TAU / 23, d = h.r * (.4 + .41 * random())
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
        const size = h.r * (.2 + random() * .16)
        clump(rocks, x * 2, land.bed(x, z) - size * 1.92, z * 2, size, size * 3.42,
          shade(stone, .85 + random() * .4), a, true)
      }
      if (h.kind === 'bones') for (let j = -3; j <= 3; j++) for (const s of [-1, 1]) {
        const x = cx * 2 + j * 1.6
        const rib: Vec = [x, 2.48 + Math.sin(j * .38), cz * 2 + s * 2.2]
        rocks.beam([x, .15, cz * 2], rib, .35, 0xe8d6a3, .27)
        rocks.beam(rib, [x - .6, rib[1] + 1.3, rib[2] - s * 1.66], .27, 0xe8d6a3, .05)
      }
      const count = Math.ceil(h.r * h.r * (h.kind === 'wood' ? 1.12 : .66))
      for (let k = 0; k < count; k++) {
        const a = k * 2.39996, d = h.kind === 'wood' ? Math.sqrt((k + .5) / count) * (h.r - .78) : (h.r - .71) * (.78 + random() * .19)
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
        if (land.shore(x, z) < .14 || land.pad(x, z) < .72 || land.bridge(x, z)) continue
        tree(x, z, h.kind === 'hill' ? .51 + .33 * random() : .71 + .61 * random(), false)
      }
    }
    for (let j = 0; j < (quality ? 9 : 6); j++) for (let axis = 0; axis < 2; axis++) for (const side of [-1, 1]) {
      const max = axis ? H : W, depth = axis ? W : H
      for (let i = -3 - j * 2; i < max + 3 + j * 2; i += 1.6 + random() * (j > 2 ? 2.76 : 1.36)) {
        const u = (side < 0 ? 0 : depth) + side * (1.21 + j * 2.35 + random() * (1.74 + j * .27))
        const x = axis ? u : i, z = axis ? i : u
        if (land.shore(x, z) < .79 || land.pad(x, z) < 1.35) continue
        const size = (.59 + .92 * random()) * (j === 0 && side === 1 ? .69 : 1) * (j > 2 ? 1.2 : 1)
        const isFar = j > 0 || !quality
        if (random() < .26 || dry) {
          const radius = size * (1.51 + random() * 1.2)
          clump(isFar ? far : rocks, 2 * x, land.bed(x, z) - radius * 1.6, 2 * z, radius, radius * (2.2 + random()),
            shade(stone, 1.04 + .32 * random()), i, true)
          if (!dry || random() < .67) continue
        }
        tree(x, z, size, isFar)
      }
    }
    // Break up the distant treeline with spurs extending unevenly up to the snow line.
    // These never reach the playable rectangle, or the outlet of a river.
    for (let i = 0; i < (quality ? 596 : 327); i++) {
      const span = 13 + random() * 26, a = i * 2.399963, u = Math.sin(a), v = Math.cos(a)
      const x = W / 2 + (W / 2 + span) * u / Math.max(Math.abs(u), Math.abs(v))
      const z = H / 2 + (H / 2 + span) * v / Math.max(Math.abs(u), Math.abs(v))
      const size = 1.57 + 3.28 * random()
      if (land.shore(x, z) <= size / 2) continue
      const y = land.bed(x, z)
      const col = snow ? 0x92abbb : mix(stone, canopy, .15 + random() * .31)
      clump(far, x * 2, y - size * 1.95, z * 2, size * 1.15, size * 3.82,
        shade(col, .55 + .49 * random()), i, true)
      if (i % 4 === 0 || dry) continue
      for (let k = 0; k < 3; k++) {
        const px = x + Math.cos(a + k * 1.12) * size * .73, pz = z + Math.sin(a + k * 1.12) * size * .73
        const base = land.bed(px, pz) - 1.23
        far.round(px * 2, base, pz * 2, size * .56, 0, size * 2.34, shade(mix(canopy, fresh, .48 * random()), .73), 5, a, false)
      }
    }
    for (const river of field.rivers) {
      const upper = river.points.reduce((a, p) => p[1] < a[1] ? p : a)
      for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
        const x = upper[0] * 2 + side * (river.width + 1.12 + random() * 1.19)
        clump(rocks, x, -5, -27 + i * .86, 2.6, 18 - i * 1.18, shade(stone, .92 + random() * .22), i, true)
      }
    }
    // Meadow clusters and road gravel. No obstacle geometry in a traversable square.
    for (let k = 0; k < (quality ? 2350 : 870); k++) {
      const x = random() * W, z = random() * H
      if (land.pad(x, z) < .07 || land.bridge(x, z)) continue
      if (field.hills.some(h => h.kind === 'hill' && Math.hypot(x - h.at[0], z - h.at[1]) < h.r * .81)) continue
      const bank = land.shore(x, z), lane = land.road(x, z)
      if (bank < -.72) continue
      if (bank < .17) {
        const size = .33 + random() * .66
        clump(rocks, 2 * x, land.bed(x, z) - size, 2 * z, size, size * 1.42, shade(stone, .79 + random() * .38), k, true)
        continue
      }
      const py = land.bed(x, z)
      if (lane < 2.18) {
        const px = x * 2, pz = z * 2, r = random() * .25 + .08
        const tone = shade(road, random() < .5 ? .75 : 1.15)
        grass.face([px - r, py + .015, pz], [px, py + .022, pz + r * .76], [px + r, py + .025, pz], tone, [px, py + .012, pz - r * .58])
        continue
      }
      const count = quality ? 8 : 4, flower = !snow && !dry && random() < .24
      const color = dry ? stone : mix(shadow, sun, .42 + .56 * random())
      for (let j = 0; j < count; j++) {
        const a = j * 2.4, cx = x + .43 * Math.cos(a) * random(), cz = z + .38 * Math.sin(a) * random()
        const pos = land.bed(cx, cz), h = (.15 + random() * .38) * (bank < .9 ? 1.76 : 1)
        const dx = Math.sin(a) * .11, dz = Math.cos(a) * .11
        const i = grass.vert(cx * 2 - dx, pos - .06, cz * 2 - dz, color, 0, 1, 0, .62)
        grass.vert(cx * 2 + dx, pos - .06, cz * 2 + dz, color, 0, 1, 0, .62)
        grass.vert(cx * 2 + 1.48 * dz, pos + h, cz * 2 - 1.48 * dx, color, 0, 1, 0, 1.37)
        grass.indices.push(i, i + 1, i + 2)
        if (wind && !flower && (j % 3 === 0 || bank < .9)) this.grass.group(1, (i + 2) * 3, h * .34, x + .49 * z)
        if (flower && j % 4 === 0) grass.round(cx * 2 + 1.48 * dz, pos + h - .07, cz * 2 - 1.48 * dx, .046, .15, .12, flowers[k % flowers.length], 5)
      }
    }
    for (const b of [far, rocks]) if (b.indices.length) {
      const mesh = b.mesh(b === far ? 'timberline' : 'stone-spurs', material)
      mesh.scaling.setAll(ctx.scale / 2)
      mesh.freezeWorldMatrix()
      if (b === rocks) ctx.cast(mesh)
      reflected.push(mesh)
    }
    const trees = this.leaves.attach(near, ctx, material, true)
    if (trees) reflected.push(trees)
    this.grass.attach(grass, ctx, material, false)
  }
  update(now: number) {
    if (now - this.last < .082) return
    this.last = now
    this.grass.update(now)
    this.leaves.update(now)
  }
}
