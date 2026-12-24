import { towerX, type Struct } from './engine'
import { Batch, dice, mix, shade, TAU, type Vec } from './landscapeMesh'
import { condition, fracture, singe } from './landscapeDamage'
import type { School } from './types'
import type { Regalia } from './wardrobe'

const gold = 0xffbd4e, pale = 0xffe497, oak = 0x663e36, wood = 0xb27341, iron = 0x364158
const ashlar = 0xc6c3ae, limestone = 0xf1deaf, slate = 0x736d77, dark = 0x352e42
const crest: Record<School, number> = {
  blood: 0xbc245b, fury: 0xeb6d1a, fire: 0xff5120, siege: 0xc68e32,
  frost: 0x62dfff, wind: 0x50ffc5, storm: 0x9386ff, dark: 0x9b41d9,
  soul: 0x95f67a, guard: 0x537ded, life: 0x31d667,
}
const dyes = [0x1463dc, 0xd93043]
const sparks = [0x63f9ff, 0xffdd56]
export type Flag = { x: number; y: number; z: number; size: number; dye: number; dir: number; cut: number }
const tint = (color?: string) => color && /^#[\da-f]{6}$/i.test(color) ? parseInt(color.slice(1), 16) : undefined

/** Repeatable coursed masonry. One small grey map modulates the stone and tile hues. */
export function masonry() {
  const out = new Uint8Array(256 * 256 * 4)
  const random = dice(71492)
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4
    const row = y >> 5, u = (x + row * 32) & 63, v = y & 31
    const depth = Math.min(u, 63 - u, v, 31 - v)
    const fleck = Math.sin(row * 3.51 + ((x + row * 32) >> 6) * 11)
    const gain = depth < 1 ? 179 : v < 3 ? 202 : v >= 29 ? 252 : 235 + 7 * fleck
    const g = Math.min(255, Math.round(gain - random() * 11 + random() * 8))
    out[i] = out[i + 1] = out[i + 2] = g
    out[i + 3] = 255
  }
  return out
}

function dress(b: Batch) {
  for (let i = 0, k = 0; i < b.xyz.length; i += 3, k += 4) {
    const x = b.xyz[i], y = b.xyz[i + 1], z = b.xyz[i + 2]
    const nx = b.normals[i], ny = b.normals[i + 1], nz = b.normals[i + 2]
    const r = b.rgb[k], g = b.rgb[k + 1], blue = b.rgb[k + 2]
    const stone = Math.abs(ny) < .4 && Math.abs(r - g) < .15 && Math.abs(blue - g) < .16 && g > .25
    const tiles = ny > .16 && ny < .93 && (blue > g * 1.48 || r > g * 2.5)
    if (stone || tiles) {
      const freq = stone ? .232 : .35
      b.uv.push((x * nz - z * nx) * freq, y * freq + .039)
    } else b.uv.push(.18, .113)
  }
}

export function pad(b: Batch, x: number, z: number, y: number, side: number) {
  const dye = dyes[side]
  b.round(x, y - .27, z, 4.08, 3.94, .33, slate, 16)
  b.round(x, y + .055, z, 3.84, 3.66, .085, shade(ashlar, .84), 16)
  b.round(x, y + .13, z, 3.24, 3.22, .03, 0xa48c73, 16)
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16
    b.box(x + 3.75 * Math.sin(a), y + .145, z + 3.75 * Math.cos(a), 1.4, .18, .42,
      i % 4 ? mix(slate, dye, .64) : gold, -a)
  }
  // The cross is inlaid, hidden by the foundations after construction.
  for (const a of [0, Math.PI / 2]) {
    b.box(x, y + .17, z, 2.7, .04, .72, shade(dye, .6), a)
    b.box(x, y + .20 + a * .003, z, 2.46, .03, .51, side ? 0xffc9a0 : 0xd4faff, a)
  }
}

/** Stone vault extruded along Z, with an opening large enough to let a column through. */
function arch(b: Batch, x: number, y: number, z: number, span: number, rise: number, depth: number, trim: number, color: number, cap?: number, damage = 0) {
  const n = 11
  for (let i = 0; i < n; i++) {
    if (damage > 1 && Math.abs(i - 5) < damage - 1) continue
    b.joint()
    const a = Math.PI * (i + .018) / n, e = Math.PI * (i + .982) / n
    const t = i === 5 ? trim * 1.38 : trim, face = depth * .5 + (i === 5 ? .055 : 0)
    const point = (angle: number, delta: number, side: number): Vec => [
      x + Math.cos(angle) * (span / 2 + delta), y + Math.sin(angle) * (rise + delta), z + side * face,
    ]
    const tone = i === 5 ? gold : shade(color, 1 - .035 * (i % 3))
    const l = point(a, 0, 1), r = point(e, 0, 1), p = point(a, t, 1), q = point(e, t, 1)
    const ll = point(a, 0, -1), rr = point(e, 0, -1), pp = point(a, t, -1), qq = point(e, t, -1)
    b.face(l, p, q, tone, r)
    b.face(ll, rr, qq, tone, pp)
    b.face(l, r, rr, shade(tone, .66), ll)
    b.face(q, p, pp, tone, qq)
    if (damage > 1 && i === 6 - damage) b.face(r, q, qq, slate, rr)
    if (damage > 1 && i === 4 + damage) b.face(l, ll, pp, slate, p)
    if (cap) {
      const ll = Math.PI * i / n, rr = Math.PI * (i + 1) / n
      const base = (a: number, side: number): Vec => [x + Math.cos(a) * (span / 2 + trim * .6),
        y + Math.sin(a) * (rise + trim * .52), z + side * (depth / 2 - .16)]
      for (const side of [-1, 1]) {
        const u = base(side > 0 ? ll : rr, side), v = base(side > 0 ? rr : ll, side)
        b.face(u, [u[0], cap, u[2]], [v[0], cap, v[2]], ashlar, v)
      }
    }
    b.joint()
  }
}

function prismatic(b: Batch, x: number, y: number, z: number, radius: number, color: number) {
  b.round(x, y, z, 0, radius, radius * 1.25, shade(color, .74), 5)
  b.round(x, y + radius * 1.25, z, radius, 0, radius * 1.85, color, 5)
}

/** Architecture built in local two-metre tiles, front at +Z. */
class Mason {
  b = new Batch()
  flags: Flag[] = []
  side: number
  level: number
  dye: number
  cloth: number
  cut: number
  edge: number
  jewel?: number
  accent: number
  dir: number
  detail: boolean
  damage: number
  constructor(s: Struct, quality: number, regalia?: Regalia) {
    this.b.pieces = [0]
    this.damage = condition(s)
    this.level = s.level
    this.side = s.side
    this.dir = s.side ? -1 : 1
    this.dye = dyes[s.side]
    this.cloth = tint(regalia?.banner?.color) ?? this.dye
    this.cut = regalia?.banner?.cut ?? 0
    this.jewel = tint(regalia?.fort?.color)
    this.edge = this.jewel ?? gold
    this.accent = s.path ? crest[s.path.school] : sparks[s.side]
    this.detail = quality !== 0
  }
  flag(x: number, y: number, z: number, size: number) {
    this.b.round(x, y, z, size * .038, size * .025, size * 1.45, oak, 5)
    this.b.round(x, y + 1.43 * size, z, size * .085, 0, .24 * size, this.edge, 5)
    this.flags.push({ x, y: y + 1.41 * size, z, size, dye: this.cloth, dir: this.dir, cut: this.cut })
  }
  lamp(x: number, y: number, z: number, size = 1) {
    this.b.round(x, y, z, size * .12, size * .28, size * .3, iron, 6)
    this.b.round(x, y + .3 * size, z, size * .19, size * .15, size * .27, 0xff8021, 5)
    this.b.round(x, y + .57 * size, z, size * .155, 0, size * .29, 0xffea5a, 5)
  }
  battlements(x: number, z: number, h: number, r: number, n: number) {
    const b = this.b
    b.round(x, h, z, r * .95, r * 1.14, .4, slate, n, Math.PI / n, false)
    b.round(x, h + .4, z, r * 1.14, r * 1.14, .35, ashlar, n)
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n
      if (this.damage >= 2 && i < this.damage && x >= 0) {
        b.round(x + Math.cos(a) * r, h + .71, z + Math.sin(a) * r, .37, .15, .13 + i * .05, slate, 5)
        continue
      }
      b.box(x + Math.cos(a) * r, h + .94, z + Math.sin(a) * r, .24, .52, r * 3.2 / n, limestone, a)
    }
  }
  turret(x: number, z: number, height: number, r: number, pointed: boolean, banner = false, y = 0) {
    const b = this.b, dye = this.dye, n = this.side ? 8 : 10
    const broken = this.damage === 3 && x >= 0 && r > 1.4
    b.round(x, y - .41, z, r * (r > 2.7 ? 1.02 : 1.19), r, 1, slate, n)
    b.round(x, y + .55, z, r, .9 * r, height - .55, ashlar, n)
    b.round(x, y + .55, z, 1.07 * r, 1.04 * r, .21, limestone, n)
    b.round(x, y + height * .61, z, r, r, .24, this.jewel ?? shade(dye, .8), n)
    if (this.damage && r > 1.4) {
      const facing = x < 0 ? -1 : 1
      // The lathed drum has a flat facet on its X axis. Rotate the crack
      // onto that facet and follow the taper of the stone at each height.
      const at = b.xyz.length, h = y + height * .46
      fracture(b, 0, h, 0, Math.min(r * .33, height * .19), 1, this.damage)
      for (let i = at; i < b.xyz.length; i += 3) {
        const dx = b.xyz[i], taper = (b.xyz[i + 1] - y - .55) / (height - .55)
        b.xyz[i] = x + facing * (r * (1 - .1 * taper) * Math.cos(Math.PI / n) + b.xyz[i + 2])
        b.xyz[i + 2] = z - facing * dx
        const nx = b.normals[i]
        b.normals[i] = b.normals[i + 2] * facing
        b.normals[i + 2] = -nx * facing
      }
    }
    // Narrow mullioned arrow slits in each side of the drum.
    for (let i = 0; i < n; i += 2) {
      const a = i * TAU / n, px = Math.cos(a) * r * .86 + x, pz = Math.sin(a) * r * .86 + z
      b.box(px, y + height * .82, pz, r * .125, Math.min(.94, height * .22), r * .24, dark, a)
      if (this.detail) b.box(px, y + height * .82, pz, r * .143, Math.min(.73, height * .16), r * .10, pale, a)
      if (this.detail && height > 4.5) {
        b.box(px, y + height * .82 - .5, pz, r * .27, .126, r * .48, limestone, a)
        const xx = x + Math.cos(a) * r * .901, zz = z + Math.sin(a) * r * .901
        b.box(xx, y + height * .427, zz, r * .15, .86, r * .18, dark, a)
        b.box(xx, y + height * .48, zz, r * .184, .126, r * .35, limestone, a)
      }
    }
    const top = y + height
    if (!pointed) {
      this.battlements(x, z, top, r, n)
      if (banner && !broken) this.flag(x, top + .7, z, 1.8)
      return
    }
    b.round(x, top - .03, z, .9 * r, 1.15 * r, .38, limestone, n)
    b.round(x, top + .33, z, 1.17 * r, 1.23 * r, .18, this.edge, n)
    const roof = r * (this.side ? 1.85 : 2.33)
    const tiers = this.detail ? 5 : 3
    const remaining = broken ? Math.floor(tiers * .5) : tiers
    for (let i = 0; i < remaining; i++) {
      const t = i / tiers, u = (i + 1) / tiers
      b.round(x, top + .5 + roof * t, z, (1 - t) ** 1.28 * r * 1.38,
        (1 - u) ** 1.28 * r * 1.22, roof / tiers + .05, shade(dye, .91 + t * .36), n, Math.PI / n, false, true)
    }
    if (broken) {
      const base = top + .5 + roof * remaining / tiers, rim = (1 - remaining / tiers) ** 1.28 * r * 1.22
      b.round(x, base - .13, z, rim, rim, .16, 0x241b25, n)
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n, px = Math.cos(a) * rim, pz = Math.sin(a) * rim
        b.beam([x + px, base, z + pz], [x + px * .69, base + .29 + (i * 7 % 5) * .26, z + pz * .69],
          .14, i % 3 ? oak : 0xea7e32, .04, 4)
      }
    } else b.round(x, top + roof + .2, z, .18 * r, 0, .83, gold, 6)
    if (r >= 1.54 && this.detail) {
      // Gold ridge caps follow the tapered roof, broken by the same steps as the tiles.
      for (let i = 0; i < n; i += 2) {
        const a = (i + .5) * TAU / n
        const p = (t: number): Vec => [x + Math.cos(a) * (1 - t) ** 1.28 * r * 1.38,
          top + .5 + roof * t, z + Math.sin(a) * (1 - t) ** 1.28 * r * 1.38]
        for (let j = 0; j < remaining; j++) b.beam(p(j / tiers), p((j + 1) / tiers), r * .025, this.edge, r * .021, 4)
      }
    }
    if (banner && !broken) this.flag(x, top + roof + .55, z, r + .48)
  }
  portal(x: number, z: number, y: number, width: number, h: number) {
    const b = this.b
    b.box(x, y + h * .49, z, width + .26, h, .22, dark)
    for (let k = 0; k < 9; k++) {
      const t = (k - 4) / 4.5, length = h + Math.sqrt(1 - t * t) * width * .44
      b.box(x + t * width / 2, y + length / 2, z + .125, width / 9 - .022, length, .1, k % 2 ? oak : shade(wood, .79))
    }
    for (const side of [-1, 1]) {
      b.box(x + side * (width / 2 + .13), y + h / 2, z + .12, .35, h, .4, limestone)
      this.lamp(x + side * (width / 2 + .13), y + h * .68, z + .43, .69)
      for (const row of [.23, .86]) b.box(x + side * width * .254, y + h * row, z + .225, width * .46, .15, .09, iron)
    }
    arch(b, x, y + h, z + .14, width, width * .44, .25, .27, limestone)
  }
  keep() {
    const b = this.b, level = this.level, h = 6.2 + level * .44
    b.round(0, -.5, 0, 7.45, 7.15, .88, slate, 16)
    b.round(0, .37, 0, 7.13, 6.95, .28, limestone, 16)
    b.round(0, .65, 0, 6.9, 6.73, .24, shade(ashlar, .79), 16)
    for (let i = 0; i < 6; i++) b.box(0, .085 + i * .15, 8.53 - i * .35, 3.98 - i * .1, .18, .46, ashlar)
    b.box(0, h / 2, -.42, 6.6, h, 5.7, ashlar)
    for (let i = 0; i < 4; i++) {
      const a = TAU * i / 4
      b.box(Math.cos(a) * 4.25, 2.1, Math.sin(a) * 4.25, 1.1, 2.7, 7.7, ashlar, a)
      b.box(Math.cos(a) * 4.25, 3.42, Math.sin(a) * 4.25, 1.28, .36, 8.1, limestone, a)
      for (let k = -2; k <= 2; k++) b.box(Math.cos(a) * 4.66 - Math.sin(a) * k * 1.13, 3.9,
        Math.sin(a) * 4.66 + Math.cos(a) * k * 1.13, .5, .62, .74, ashlar, a)
    }
    this.portal(0, 4.88, .8, 2.52, 1.74)
    for (const s of [-1, 1]) {
      // Walkway buttresses, shutters and arcades on the two flanks.
      for (const z of [-1.27, 0, 1.27]) {
        b.box(s * 4.76, 1.92, z, .41, 2.53, .25, limestone)
        b.box(s * 3.34, 5.31, z - .52, .22, 1.57, .76, slate)
        b.box(s * 3.47, 5.36, z - .52, .062, 1.34, .54, pale)
        b.box(s * 3.52, 5.32, z - .52, .12, 1.53, .083, oak)
        b.box(s * 3.52, 5.47, z - .52, .12, .12, .75, oak)
      }
      this.lamp(s * 1.93, .85, 6.07, 1.64)
      b.box(s * 1.93, .87, 6.07, .63, .31, .63, slate)
    }
    for (const side of [-1, 1]) {
      this.turret(side * 3.81, -3.77, h + .85, 1.59, true, level >= 2, .73)
      this.turret(side * 3.81, 3.49, h - 1.34, 1.54, level >= 3, level < 3, .73)
      this.banner(side * 2.26, 4.33, 2.52, 1.83)
      if (level >= 4) this.turret(side * 5.24, -.18, 3.6, .96, true, false, .8)
      if (level >= 5) prismatic(b, side * 2.03, 4.0, 4.68, .45, this.accent)
    }
    b.box(0, h, -.42, 6.93, .41, 6.04, limestone)
    b.box(0, h + .25, -.42, 7.06, .16, 6.13, this.edge)
    if (this.jewel !== undefined) {
      // A matching circlet of gold-set crystals around the player's keep.
      for (let i = 0; i < 10; i++) {
        const x = Math.sin(i * TAU / 10) * 3.62, z = Math.cos(i * TAU / 10) * 3.62 - .44
        b.beam([x * .76, h + 2.96, z * .76], [x, h + 3.91, z], .22, gold, .115, 5)
        prismatic(b, x, h + 3.79, z, .41, this.jewel)
      }
    }
    // The central crown is recognisable from either end of the valley.
    this.turret(0, -.44, 2.85, 2.85, true, true, h + .34)
    if (level === 6) for (const side of [-1, 1]) this.turret(side * 2.6, 1.79, 3.92, .73, true, false, h)
    if (this.damage >= 2) {
      fracture(b, 0, 5.41, 2.43, 1.24, 1, this.damage)
      b.beam([-.94, 4.7, 2.59], [.51, 5.96, 2.55], .12, oak, .04, 4)
    } else {
      this.banner(0, 4.18, 2.54, 2.54)
      prismatic(b, 0, 4.57, 2.66, .47, this.jewel ?? this.accent)
    }
  }
  /** Swallow-tailed heraldry and a gilded spear point. */
  banner(x: number, y: number, z: number, h: number) {
    const b = this.b
    b.box(x, y + h * .5, z, h * .55, h, .13, this.cloth)
    b.box(x, y + h, z, h * .71, .13, .2, gold)
    for (const s of [-1, 1]) {
      b.box(x + s * h * .25, y + h / 2, z + .077, h * .04, h, .05, gold)
      b.face([x, y, z + .075], [x + s * h * .275, y - h * .22, z + .075], [x + s * h * .275, y, z + .075], this.cloth)
    }
    b.face([x - h * .19, y + h * .51, z + .1], [x, y + h * .16, z + .1], [x + h * .19, y + h * .51, z + .1], pale,
      [x, y + h * .81, z + .1])
  }
  wall(length: number, gate: boolean) {
    const b = this.b, stage = this.damage
    if (gate) {
      const r = 1.91, span = length - .12
      for (const s of [-1, 1]) {
        const x = s * (span / 2 + r * .94)
        this.turret(x, 0, 5.94, r, true, true)
        this.banner(x, 2.66, r * .94, 2.12)
        this.lamp(x, 2, r + .23, 1.4)
      }
      // Keep the gatehouse in voussoir-width sections, including at full
      // strength, so a single siege blow can still shatter it into blocks.
      for (let i = -4; i <= 4; i++) {
        const width = span / 9, x = i * width, gap = stage > 1 && Math.abs(i) < stage - 1
        if (gap) continue
        const lip = stage > 1 && Math.abs(i) === stage - 1
        if (lip) {
          const dir = Math.sign(i)
          b.box(x, 5.29, 0, width, .86, 3.81, slate)
          for (let j = 0; j < 4; j++) {
            const z = j * .94 - 1.41
            b.box(x + dir * .2, 5.96, z, width - .39, .62, .91, j % 3 ? slate : ashlar, -.12 * dir)
            b.round(x + dir * .25, 6.16, z, .49, .21, .14 + (j % 3) * .21, ashlar, 5)
          }
          b.beam([x, 5.51, .53], [x - dir * .85, 6.49, .62], .15, oak, .06, 4)
          b.beam([x, 5.65, -1.41], [x - dir * .63, 6.04, -.16], .21, oak, .12, 4)
        } else {
          b.box(x, 5.82, 0, width, 1.91, 3.81, ashlar)
          b.box(x, 6.83, 0, width, .3, 4.14, limestone)
          if (!stage || i !== 1) b.box(x, 7.31, 1.64, .88, .68, .74, ashlar)
        }
      }
      arch(b, 0, 2.63, 0, span, 2.07, 4.04, .7, limestone, 5.27, stage)
      for (const s of [-1, 1]) {
        b.box(s * (span / 2 + .05), 1.7, 0, .56, 3.45, 4.03, limestone)
        b.box(s * (span / 2 + .07), 3.92, 0, .71, 2.04, 3.83, ashlar)
        if (stage < 3 || s < 0) this.banner(s * span * .31, 5.3, 2.04, 1.37)
        if (stage) {
          fracture(b, stage < 3 ? -2.76 : -4.91, 5.89, s * 1.905, .88, s, stage)
          fracture(b, stage < 2 ? 1.75 : 4.93, 5.81, s * 1.905, .92, s, stage)
        }
      }
      if (stage < 2) this.banner(0, 5.67, 2.07, 1.61)
      // The red army passes under the raised portcullis, blue must destroy the gateway.
      for (let i = -4; i <= 4; i++) {
        if (stage >= 2 && Math.abs(i) < stage - 1) continue
        const x = i * span / 10
        if (stage >= 2 && i === stage - 1) {
          b.beam([x, 4.95 - .06 * i * i, .87], [x - .59, 4.14 - .06 * i * i, .87], .15, iron, .051, 4)
          continue
        }
        b.round(x, 3.97 - .06 * i * i, .87, .015, .126, .52, iron, 4)
        b.box(x, 4.78 - .03 * i * i, .87, .18, .82 + .06 * i * i, .19, iron)
        if (i < 4 && (stage < 2 || i !== 1 - stage)) b.beam([x, 4.67 - .06 * i * i, .87],
          [x + span / 10, 4.67 - .06 * (i + 1) ** 2, .87], .097, iron, .097, 4)
      }
      return
    }
    b.box(0, .38, 0, length + .09, .76, 2.88, slate)
    const cells = Math.max(3, Math.round(length / 1.55))
    for (let i = 0; i < cells; i++) {
      const width = length / cells, px = ((i + .5) / cells - .5) * length
      const broken = stage >= 2 && Math.abs(px) < length * (stage === 3 ? .28 : .16)
      if (broken) {
        const h = (stage === 3 ? 1.26 : 2.41) + i % 2 * .33
        b.box(px, (h + .72) / 2, 0, width, h - .72, 1.96, 0x584747)
        for (let j = 0; j < 3; j++) {
          b.round(px + (j % 2 ? -.19 : .17), h - .08, (j - 1) * .7, width * .44, .26,
            .31 + (i + j) % 3 * .17, j % 2 ? slate : ashlar, 5, i + j)
        }
        b.beam([px - .48, h, .2], [px + .12, h + .98, .1], .18, oak, .056, 4)
        continue
      }
      b.box(px, 1.6, 0, width, 4.13, 2.46, 0x827c80)
      b.box(px, 3.54, 0, width, .43, 2.85, limestone)
      if (stage && i === Math.floor(cells / 2)) continue
      for (const s of [-1, 1]) b.box(px, 4.09, s * 1.04, .94, .72, .68, ashlar)
    }
    for (const s of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const n = 4 + (row & 1)
        for (let i = 0; i < n; i++) {
          const mid = (i + .5) / n - .5
          if (stage >= 2 && row + stage >= 3 && Math.abs(mid) < (stage === 3 ? .31 : .19)) continue
          const tone = shade(ashlar, .8 + .05 * ((row * 3 + i) % 4))
          b.box(mid * length, 1.08 + row * .65, s * 1.21, length / n - .04, .61, .15, tone)
        }
      }
      if (stage) fracture(b, -length * .35, 2.14, s * 1.285, Math.min(1.2, length * .16), s, stage)
      if (stage > 1) {
        b.box(0, .72, s * 1.39, .86, 1.42, .42, slate)
        if (stage === 2) {
          b.beam([-length * .19, 1.58, s * 1.08], [length * .15, 2.26, s * 1.08], .13, oak, .095, 4)
          b.beam([-length * .16, 2.41, s * 1.09], [-.11, 1.17, s * 1.09], .13, wood, .16, 4)
        }
        b.beam([-.51, .91, s * 1.31], [.43, stage === 3 ? 1.51 : 2.29, s * 1.17], .12, oak, .06, 5)
        fracture(b, length * .37, 1.71, s * 1.285, Math.min(1, length * .14), s, stage)
      } else {
        b.box(0, 1.87, s * 1.39, .86, 3.61, .42, ashlar)
        if (s === 1) this.banner(0, 1.74, 1.66, 1.54)
      }
    }
  }
  nest(id: string) {
    const b = this.b, y = 4 + (this.level - 1) * .5
    const stone = id === 'frosts' ? 0x78b6df : id === 'blacks' || id === 'bones' ? 0x4d485f : 0x786b6c
    const magic = id === 'frosts' ? 0xaafaff : id === 'bones' ? 0xaefc75 : id === 'blacks' ? 0x9657ee : this.accent
    if (id === 'loongs' || id === 'emperors') {
      for (let i = 0; i < 3; i++) {
        const h = (y - .25) / 3, bottom = i * h + .25
        b.round(0, bottom, 0, 2.26, 2.18, h, mix(this.dye, dark, .4), 8)
        for (let k = 0; k < 8; k++) {
          if (this.damage >= 2 && i > 0 && k < this.damage) continue
          b.round(Math.cos(k * TAU / 8) * 2.43, bottom, Math.sin(k * TAU / 8) * 2.43, .14, .14, h, gold, 5)
        }
        b.round(0, bottom + h - .6, 0, 3.94 - i * .19, 2.49, .64, this.dye, 8, 0, false, true)
        b.round(0, bottom + h - .68, 0, 3.64 - i * .19, 3.98 - i * .19, .11, gold, 8, 0, false)
      }
    } else {
      b.round(0, .08, 0, 3.74, 2.68, y - .38, stone, 9)
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12, x = Math.cos(a) * 3.09, z = Math.sin(a) * 3.09
        if (this.damage >= 2 && i < this.damage) {
          b.round(x, .2, z, 1.08, .74, y * .33, slate, 5, a)
          b.round(x + .23, y * .31, z, .54, .24, .68, stone, 5)
          continue
        }
        b.round(x, .2, z, 1.08, i % 2 ? .2 : .74, y * (i % 2 ? .68 : .85), shade(stone, 1 - (i % 3) * .09), 5, a)
        if (i % 2 === 0) prismatic(b, x, y * .79, z, .46, magic)
      }
      this.banner(0, 1, 3.91, 1.76)
    }
    b.round(0, y - .45, 0, 3.05, 3.57, .3, this.edge, 16, Math.PI / 16, false)
    b.round(0, y - .15, 0, 3.6, 3.5, .15, iron, 16)
    b.round(0, y, 0, 2.94, 2.9, .012, this.edge, 16)
    b.round(0, y + .01, 0, 2.67, 2.63, .02, shade(stone, 1.44), 16)
    b.round(0, y + .027, 0, 1.89, 1.78, .019, magic, 16)
    b.round(0, y + .045, 0, 1.64, 1.59, .023, mix(stone, this.dye, .49), 16)
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16, u = Math.sin(a), v = Math.cos(a)
      if (i > 0 && i <= this.damage * 2 - 1) {
        b.round(u * 3.22, y, v * 3.22, .31, .17, .16, slate, 5)
        continue
      }
      b.box(u * 3.22, y + .03, v * 3.22, 1.17, .34, .54, i % 4 ? this.dye : gold, -a)
      b.box(u * 3.22, y + .21, v * 3.22, .69, .041, .24, i % 4 ? gold : magic, -a)
      if (i % 2) continue
      b.face([u * 2.57, y + .081, v * 2.57], [u * .86 + v * .34, y + .077, v * .86 - u * .34],
        [u * .22, y + .074, v * .22], pale, [u * .86 - v * .34, y + .077, v * .86 + u * .34])
      if (!i && id !== 'loongs' && id !== 'emperors') continue
      const middle: Vec = [u * 3.87, y - .91, v * 3.87]
      b.beam([u * 3.22, .57, v * 3.22], middle, .39, this.dye, .28, 6)
      b.beam(middle, [u * 3.56, y + .16, v * 3.56], .33, gold, .16, 6)
      b.round(u * 3.87, y - 1.14, v * 3.87, .37, .36, .27, gold, 6)
    }
  }
  hall(id: string) {
    const b = this.b, dye = this.dye, h = 2.91 + this.level * .24
    const forge = ['rams', 'titans', 'smith', 'furnace', 'bombers', 'magmas', 'guild'].includes(id)
    const stable = id === 'wolves' || id === 'boars'
    const plaster = forge ? 0xb77b65 : stable ? 0xffcc7d : limestone
    b.box(0, h / 2, -.55, 4.59, h, 3.32, plaster)
    b.box(0, .47, -.55, 4.95, .48, 3.52, slate)
    b.box(0, h, 1.17, 4.52, .26, .22, wood)
    b.box(0, h * .59, 1.15, 4.53, .19, .13, wood)
    for (const s of [-1, 1]) {
      b.face([-2.29 * s, h, s * 1.66 - .55], [2.29 * s, h, s * 1.66 - .55], [0, h + 1.94, s * 1.66 - .55], plaster)
      if (this.damage) fracture(b, .59, h + .6, s * 1.66 - .55, .61, s, this.damage)
      for (const z of [-2.14, -.53, 1.07]) b.box(s * 2.22, h / 2, z, .31, h, .28, oak)
      b.box(s * 1.68, h * .63, 1.21, .56, .91, .14, dark)
      b.box(s * 1.68, h * .62, 1.28, .36, .71, .07, pale)
      // Staggered courses overlapping a gold bound ridge.
      for (let i = 0; i < 5; i++) {
        const top = (i + 1) / 5, bottom = i / 5, c = forge ? mix(slate, dye, .6) : dye
        const a: Vec = [s * 2.81 * (1 - bottom), h - .28 + bottom * 2.45, -.55 + s * 2.27]
        const d: Vec = [s * 2.74 * (1 - top), h - .16 + top * 2.45, a[2]]
        const p: Vec = [a[0], a[1], -.55 - s * 2.27], q: Vec = [d[0], d[1], p[2]]
        if (this.damage >= 2 && s > 0 && i > 0 && i <= this.damage) {
          // Exposed trusses under the surviving ends of the tiles.
          const l: Vec = [a[0] - .2, a[1] - .08, 1.1], r: Vec = [d[0] - .2, d[1] - .08, 1.1]
          b.face(l, [l[0], l[1], -2.17], [r[0], r[1], -2.17], 0x2d1d24, r)
          b.face(a, [a[0], a[1], 1.08], [d[0], d[1], 1.08], shade(c, .83), d)
          b.face([a[0], a[1], -1.69], p, q, shade(c, .67), [d[0], d[1], -1.43])
          for (const z of [-1.19, .34]) b.beam([a[0], a[1], z], [d[0], d[1], z], .12, wood, .091, 4)
          b.beam([l[0], l[1], -.95], [a[0] + .21, a[1] + .22, .77], .063, oak, .12, 4)
          continue
        }
        b.face(a, p, q, shade(c, 1 + .04 * i), d, .77, 1.17)
        b.face(a, [a[0], a[1] - .15, a[2]], [p[0], p[1] - .15, p[2]], shade(c, .45), p)
        b.beam(a, d, .103, this.edge)
        b.beam(p, q, .103, this.edge)
      }
      if (stable) {
        for (let j = 0; j < 4; j++) b.round(s * 2.36, .15, .95 + j * .67, .11, .11, 1.14, oak, 5)
        b.box(s * 2.36, .94, 1.94, .16, .24, 2.17, wood)
      }
    }
    b.box(0, h + 2.28, -.54, .27, .28, 4.79, this.edge)
    this.portal(0, 1.22, .38, stable ? 2.36 : 1.78, stable ? 1.86 : 1.53)
    for (let i = 0; i < 3; i++) b.box(0, .2 + i * .092, 2.56 - .37 * i, 2.48, .2, .44, ashlar)
    if (forge) {
      b.box(-1.45, h * .93, -.97, 1.18, h * 1.84, 1.14, slate)
      b.box(-1.45, h * 1.81, -.97, 1.41, .39, 1.47, ashlar)
      b.box(-1.45, h * 1.88, -.97, .92, .12, .93, 0xff5a16)
      for (let i = 0; i < 3; i++) b.beam([1.9, .6 + i * .36, 2.9], [2.88, .6 + i * .36, .9], .21, wood, .21, 7)
    }
    if (id === 'council' || id === 'court') {
      this.banner(0, h, 1.22, 1.53)
      for (const s of [-1, 1]) {
        this.turret(s * 2.35, .31, h, .93, true)
        b.round(s * 1.6, .31, 2.53, .21, .19, h - .07, ashlar, 8)
        b.round(s * 1.6, h, 2.53, .25, .31, .16, gold)
      }
      b.box(0, h + .18, 2.29, 3.86, .19, 1.74, dye)
      b.box(0, h + .08, 3.12, 3.98, .16, .23, this.edge)
    }
    if (id === 'talons' || id === 'wardens') {
      for (const side of [-1, 1]) {
        b.beam([-.52 * side, h + .06, 1.32], [.54 * side, h + 1.28, 1.32], .084, 0xe7f8ff, .052, 5)
        b.beam([-.49 * side, h + .58, 1.34], [-.12 * side, h + .21, 1.34], .076, gold, .06, 5)
        this.banner(2.11 * side, .61, 1.84, 1.37)
        b.round(2.11 * side, .33, 1.78, .081, .074, 1.68, oak, 5)
      }
    }
    if (stable) for (const side of [-1, 1]) {
      b.round(side * 2.6, .28, .92, .73, .62, 1.06, 0xf1bd53, 7)
      b.round(side * 2.6, .68, .92, .73, .72, .13, oak, 7)
      b.round(side * 2.6, 1.31, .92, .62, 0, .41, 0xffd85a, 7)
      if (id === 'boars') {
        b.beam([1.3 * side, h * .48, 1.53], [1.71 * side, h * .67, 2.26], .19, pale, .18)
        b.beam([1.71 * side, h * .67, 2.26], [1.47 * side, h * 1.04, 2.61], .18, limestone, 0)
      }
    }
    if (forge || id === 'bureau') this.workshop(id, h)
    if (this.damage < 3) this.flag(0, h + 2.37, -.8, 1.54)
    else b.beam([0, h + 2.37, -.8], [.47, h + 3.12, -.37], .075, oak, .021)
  }
  workshop(id: string, h: number) {
    const b = this.b
    if (id === 'smith' || id === 'furnace') {
      // A suspended hammer and a blacksmith's anvil with a tapered horn.
      b.beam([-.36, h, 1.39], [.29, h + 1.17, 1.39], .117, oak)
      b.beam([-.26, h + 1.41, 1.39], [.86, h + .86, 1.39], .29, iron, .26, 6)
      b.round(-1.91, .35, 2.07, .68, .58, .81, wood, 7)
      b.round(-1.91, .99, 2.07, .63, .61, .13, iron, 7)
      b.box(-1.91, 1.36, 2.07, .59, .51, .55, iron)
      b.box(-1.91, 1.58, 2.07, 1.14, .22, .61, iron)
      b.beam([-2.4, 1.58, 2.07], [-3.08, 1.66, 2.07], .25, slate, .04, 5)
    } else if (id === 'guild' || id === 'bureau' || id === 'titans') {
      // A lifting crane for heavy castings. The guild's toothed wheel is also visible from above.
      const y = h + 2.92
      b.round(-2.67, .26, .59, .26, .19, y, oak, 7)
      b.beam([-2.66, y - 1.19, .59], [-2.67, y, 1.91], .145, wood)
      b.box(-2.67, y, .67, .4, .38, 4.37, wood)
      b.beam([-2.67, y, 2.66], [-2.67, h * .72, 2.66], .048, iron)
      b.box(-2.67, h * .64, 2.66, .94, .77, .94, id === 'titans' ? 0x869caa : ashlar)
      for (const s of [-1, 1]) b.box(-2.67 + s * .21, h * .64, 2.66, .09, .82, 1, iron)
      const cy = h + .28
      b.beam([0, cy, 1.18], [0, cy, 1.49], .66, this.edge, .66, 10)
      b.beam([0, cy, 1.48], [0, cy, 1.58], .33, iron, .32, 8)
      for (let j = 0; j < 8; j++) {
        const a = j * TAU / 8
        b.beam([0, cy, 1.33], [.9 * Math.cos(a), cy + .9 * Math.sin(a), 1.33], .128, gold, .16, 4)
      }
      if (id === 'titans') this.turret(2.48, -.06, h * 1.43, 1.04, false)
    } else if (id === 'rams') {
      for (const s of [-1, 1]) {
        for (const r of [1.09, .89, .27]) {
          b.beam([s * 2.29, 1.47, .28], [s * (2.79 - r * .21), 1.47, .28], r, r === .89 ? wood : iron, r, 10)
        }
        b.beam([s * .67, h + .27, 1.55], [s * .21, h + .77, 1.55], .136, gold)
      }
      b.beam([0, h + .24, .94], [0, h + .24, 2.23], .39, oak, .38, 7)
      b.beam([0, h + .24, 2.1], [0, h + .37, 2.81], .43, iron, .15, 7)
    } else if (id === 'magmas') {
      for (const s of [-1, 1]) {
        const x = s * 2.32
        b.round(x, .25, .66, 1.12, .69, h + 1.08, 0x652d39, 7)
        b.round(x, h + .97, .66, .77, .91, .41, iron, 7)
        b.round(x, h + 1.38, .66, .85, .72, .16, 0xff571d, 7)
        for (let i = -1; i <= 1; i++) prismatic(b, x + i * .39, h + 1.31, .66, .29 - .11 * Math.abs(i), 0xffb827)
      }
    } else if (id === 'bombers') {
      for (const s of [-1, 1]) {
        const x = s * 1.98
        b.round(x, .32, 2.32, .46, .67, .59, iron)
        b.round(x, .91, 2.32, .67, .38, .48, iron)
        b.round(x, 1.37, 2.32, .33, .29, .21, gold)
        b.beam([x, 1.54, 2.32], [x + s * .38, 2.04, 2.32], .094, oak)
        this.lamp(x + s * .38, 1.88, 2.32, .61)
      }
    }
  }
  stage() {
    const b = this.b, h = 2.94 + this.level * .27
    for (let i = 0; i < 4; i++) b.round(0, .28 + i * .24, 0, 3.54 - i * .24, 3.5 - i * .24, .28, i % 2 ? oak : wood, 12)
    for (const s of [-1, 1]) {
      b.round(s * 2.16, 1.05, -.36, .22, .19, h, oak, 8)
      b.round(s * 2.16, h + 1.02, -.36, .35, .24, .32, gold, 8)
      if (s > 0 && this.damage >= 2) continue
      this.banner(s * 2.16, 1.64, -.1, h - .97)
      this.flag(s * 2.16, h + 1.17, -.36, 1.59)
    }
    b.box(0, h + .75, -.36, 5.56, .39, .46, wood)
    for (const s of [-1, 1]) {
      b.beam([0, h - .41, -.36], [0, h - .41, -.36 + .85 * s], 1.53, this.dye, 1.35, 16)
      b.beam([0, h - .41, -.36 + .81 * s], [0, h - .41, -.36 + .93 * s], 1.41, this.edge, 1.4, 16)
      b.beam([0, h - .41, -.36 + .93 * s], [0, h - .41, -.36 + .98 * s], 1.24, limestone, 1.24, 16)
      b.beam([s * 1.11, 1.21, 1.53], [s * .54, h - .72, 1.05], .097, wood)
      b.round(s * .54, h - .77, 1.05, .24, .18, .28, this.dye)
      if (this.damage) fracture(b, .34, h - .21, -.36 + .98 * s, .84, s, this.damage)
    }
  }
  cavern() {
    const b = this.b, h = 4.33 + this.level * .28
    b.round(0, .32, -.26, 3.34, 2.18, h, 0x654963, 8)
    b.round(0, h + .32, -.26, 2.18, .75, .92, slate, 8)
    b.box(0, 1.69, 2.85, 2.61, 2.66, .12, 0x21192b)
    b.beam([0, 2.63, 2.78], [0, 2.63, 2.92], 1.31, 0x21192b, 1.31, 10)
    arch(b, 0, 2.66, 2.79, 2.45, 1.21, .73, .45, slate, undefined, this.damage)
    for (const s of [-1, 1]) {
      b.round(s * 1.52, .29, 2.66, .73, .54, 2.41, slate, 6)
      b.round(s * .87, 2.77, 3, .04, .22, .81, pale, 6)
      if (this.damage < 2 || s < 0) b.beam([s * 1.55, h - 1, -.67], [s * 2.38, h + 1.46, -.77], 1.17, 0x59334e, .11, 6)
      prismatic(b, s * 2.73, .45, 1.1, .78, 0xf34538)
    }
    if (this.damage < 3) this.flag(0, h + .94, -.26, 1.73)
  }
  tower(id: string, bastion: boolean) {
    const b = this.b, h = 3.65 + this.level * .47
    const archers = ['galers', 'gunners', 'falcons'].includes(id)
    this.turret(0, 0, h, bastion ? 1.75 : 2.29, id === 'falcons', archers || bastion)
    if (bastion) {
      prismatic(b, 0, h + .68, 0, .89, this.accent)
    } else if (archers) {
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.beam([s * 1.74, 1.4, 2.34], [s * 1.74, 1.4, 2.53 + .05 * k], .81 - .26 * k,
        [limestone, 0xe03925, pale][k], .81 - .26 * k, 10)
      this.portal(0, 2.03, .37, 1.43, 1.17)
    } else if (id === 'storms' || id === 'meteors' || id === 'flames') {
      b.beam([0, h + 1.26, -.99], [0, h + 2.48, 2.85], .84, iron, .54, 8)
      b.beam([0, h + 2.35, 2.64], [0, h + 2.51, 2.95], .65, gold, .65, 8)
      b.beam([0, h + 2.5, 2.94], [0, h + 2.52, 3], .43, 0x451d1a, .43, 8)
      for (const s of [-1, 1]) b.box(s * .79, h + 1.27, -.22, .33, 1.49, 1.59, wood)
      if (id === 'storms') for (const s of [-1, 1]) {
        b.beam([0, h + 2.22, 1.93], [3.51 * s, h + 1.64, .39], .24, gold, .16)
        b.beam([3.51 * s, h + 1.64, .39], [0, h + 1.26, -.99], .06, pale)
      }
    } else {
      prismatic(b, 0, h + .74, 0, 1.36, this.accent)
      for (let i = 0; i < 6; i++) this.lamp(2.78 * Math.sin(i * TAU / 6), .18, 2.78 * Math.cos(i * TAU / 6), 1.91)
    }
  }
  ordinary(s: Struct, watch: boolean) {
    const b = this.b, id = s.def!.id
    b.round(0, .13, 0, 3.76, 3.51, .24, ashlar, 12)
    if (['wyverns', 'drakes', 'frosts', 'bones', 'blacks', 'emperors', 'loongs'].includes(id)) this.nest(id)
    else if (['storms', 'meteors', 'flames', 'galers', 'gunners', 'falcons', 'altar', 'tides', 'pyre'].includes(id)) this.tower(id, false)
    else if (id === 'drums') this.stage()
    else if (id === 'bats') this.cavern()
    else this.hall(id)
    if (this.level >= 2) for (const s of [-1, 1]) this.lamp(s * 2.49, .28, 2.81, 1.25)
    if (this.level >= 3) for (const side of [-1, 1]) this.turret(side * 2.9, -1.8, 2.33, .89, this.level >= 4)
    if (this.level >= 4) for (const side of [-1, 1]) this.banner(side * 2.94, .92, -1.01, 1.21)
    if (s.path) for (let i = 0; i < 8; i++) {
      const a = (i + .5) * TAU / 8, x = Math.cos(a) * 3.69, z = Math.sin(a) * 3.69
      b.round(x, .15, z, .34, .23, 1.34, gold, 5)
      prismatic(b, x, 1.49, z, .41, this.accent)
    }
    if (watch) this.turret(2 * (towerX(s) - s.x), 1.17, 2.86, .79, false)
  }
}

export function fort(s: Struct, quality: number, watch: boolean, regalia?: Regalia) {
  const m = new Mason(s, quality, regalia)
  if (s.wall) m.wall(2 * Math.hypot(s.wall.bx - s.wall.ax, s.wall.by - s.wall.ay), s.kind === 'gate')
  else if (s.kind === 'core') m.keep()
  else if (s.kind === 'bastion') m.tower('bastion', true)
  else m.ordinary(s, watch)
  m.b.joint()
  dress(m.b)
  if (m.damage) singe(m.b, m.damage)
  return m
}
