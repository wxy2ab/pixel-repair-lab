// What the ground is made of. From above one sees plates with cracks between them, or the panels of a deck; from close by there is
// something else on every land: cinders in the ash, barnacles on wet stone, ripples of sand, cracks deep in the ice, moss and leaves,
// scratches in worn steel. All of it is computed here once, as two tiles without a seam.
import { seeded } from '../../star-claw/dice'
import { EDGE } from '../../star-claw/terrain'
import { H, W, type Theme } from '../maps'
import { GLARED, LIGHT } from './shade'

/** Dots along a tile, and how many metres of ground the one for close by covers. */
export const TILE = 512, REACH = 3.2
const DOT = REACH / TILE, TAU = Math.PI * 2, WRAP = TILE - 1
const clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/** A tile in the making: how high everything lies, in metres, and what it is. Whoever leaves it on one side comes in again on the other. */
class Sheet {
  readonly high = new Float32Array(TILE * TILE); readonly what = new Float32Array(TILE * TILE); readonly random: () => number
  constructor(seed: number) { this.random = seeded(seed) }
  /** Between two numbers. */
  some(from: number, to: number) { return from + (to - from) * this.random() }
  /** Soft bumps, so many along the tile; `long` of them the other way. */
  noise(per: number, long = per): Float32Array {
    const out = new Float32Array(TILE * TILE), table = Float32Array.from({ length: per * long }, () => this.random()), us = new Float32Array(TILE), is = new Uint16Array(TILE)
    for (let x = 0; x < TILE; x++) { const u = x / TILE * per, i = Math.floor(u), f = u - i; is[x] = i; us[x] = f * f * (3 - 2 * f) }
    for (let y = 0; y < TILE; y++) {
      const v = y / TILE * long, j = Math.floor(v), f = v - j, g = f * f * (3 - 2 * f), a = j * per, b = (j + 1) % long * per
      for (let x = 0; x < TILE; x++) { const i = is[x], n = (i + 1) % per, u = us[x]; out[y * TILE + x] = (table[a + i] * (1 - u) + table[a + n] * u) * (1 - g) + (table[b + i] * (1 - u) + table[b + n] * u) * g }
    }
    return out
  }
  rough(...layers: readonly (readonly [per: number, metres: number])[]) { for (const [per, metres] of layers) { const n = this.noise(per), { high } = this; for (let k = 0; k < high.length; k++) high[k] += (n[k] - .5) * metres } }
  /** Every dot around a spot. */
  around(x: number, y: number, r: number, work: (k: number, dx: number, dy: number) => void) { for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) work((j & WRAP) * TILE + (i & WRAP), i - x, j - y) }
  /** Broken stones: flat sides, one of them lies lower than the other. */
  stones(many: number, small: number, large: number, flat: number, what: (tone: number) => number) {
    const { high, what: kind } = this, groups = this.noise(9)
    for (let n = 0; n < many; n++) {
      const x = this.some(0, TILE), y = this.some(0, TILE); if (groups[(Math.floor(y) & WRAP) * TILE + (Math.floor(x) & WRAP)] < .3 + this.random() * .5) continue
      const r = small + (large - small) * this.random() ** 2.4, sides = 5 + Math.floor(this.random() * 3), turn = this.some(0, TAU), tone = what(this.random()), lean = this.some(0, TAU), base = high[(Math.round(y) & WRAP) * TILE + (Math.round(x) & WRAP)]
      const rim = Array.from({ length: sides }, (_, k) => { const a = turn + k / sides * TAU; return [Math.cos(a), Math.sin(a), r * this.some(.72, 1)] as const })
      this.around(x, y, r * 1.3, (k, dx, dy) => { let d = 0; for (const [c, s, w] of rim) d = Math.max(d, (dx * c + dy * s) / w); if (d > 1.1) return; const top = base + r * DOT * flat * Math.min(1, (1.06 - d) * 2.6) * (1 + (dx * Math.cos(lean) + dy * Math.sin(lean)) / r * .4); if (top > high[k]) { high[k] = top; kind[k] = tone } })
    }
  }
  /** A line that wanders: `bend` is how much it turns with every step, `wide` how many dots it covers to either side. */
  line(x: number, y: number, way: number, steps: number, bend: number, wide: number, draw: (k: number, near: number, along: number) => void, fork = 0) {
    for (let n = 0; n < steps; n++) {
      x += Math.cos(way); y += Math.sin(way); way += (this.random() - .5) * bend; this.around(x, y, wide, (k, dx, dy) => { const d = Math.hypot(dx, dy) / wide; if (d < 1) draw(k, 1 - d, n / steps) })
      if (fork && this.random() < fork) this.line(x, y, way + (this.random() < .5 ? -1 : 1) * this.some(.5, 1.2), Math.round((steps - n) * this.some(.3, .6)), bend, wide * .8, draw, fork * .5)
    }
  }
}

/** A tile takes some time, so everything that is drawn on it can be a step of its own. */
const LYING: Record<Theme, (s: Sheet) => Generator<void>> = {
  // Cold lava full of small holes, a thin crust that has torn, and cinders everywhere.
  *rift(s) {
    s.rough([5, .016], [13, .012]); yield; s.rough([31, .008], [67, .006], [128, .005]); yield
    for (let n = 0; n < 1500; n++) { const r = s.some(1.1, 3.6), deep = s.some(.004, .011); s.around(s.some(0, TILE), s.some(0, TILE), r, (k, dx, dy) => { s.high[k] -= deep * Math.max(0, 1 - (dx * dx + dy * dy) / r / r) }) }
    for (let n = 0; n < 26; n++) s.line(s.some(0, TILE), s.some(0, TILE), s.some(0, TAU), s.some(50, 190), .5, 2.6, (k, near) => { s.high[k] = Math.min(s.high[k], -.012 * near) }, .012)
    yield; s.stones(1300, 1.2, 8.5, .8, v => .3 + v * .7)
  },
  // Silt on wet stone, colonies of barnacles, and strands of weed that the last tide has left behind.
  *reef(s) {
    s.rough([4, .03], [9, .024]); yield; s.rough([23, .015], [61, .007], [128, .003]); yield
    for (let n = 0; n < 420; n++) { const r = s.some(1.4, 6), deep = r * DOT * s.some(.2, .42); s.around(s.some(0, TILE), s.some(0, TILE), r, (k, dx, dy) => { s.high[k] -= deep * Math.max(0, 1 - (dx * dx + dy * dy) / r / r) }) }
    for (let n = 0; n < 36; n++) { const tone = s.some(.16, .3); s.line(s.some(0, TILE), s.some(0, TILE), s.some(0, TAU), s.some(24, 80), .34, 2.6, (k, near, along) => { if (near > along * .7) { s.high[k] += .0016; s.what[k] = tone } }) }
    yield; s.stones(300, 1.4, 5, .7, v => .42 + v * .08); yield
    for (let n = 0; n < 21; n++) {
      const cx = s.some(0, TILE), cy = s.some(0, TILE), wide = s.some(9, 40)
      for (let q = Math.round(wide * s.some(.5, 1)); q > 0; q--) {
        const a = s.some(0, TAU), d = wide * s.random() ** .7, r = s.some(2, 5.6) * (1.1 - d / wide * .4), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, tone = s.some(.72, 1), ribs = s.some(5, 8) | 0, base = s.high[(Math.round(y) & WRAP) * TILE + (Math.round(x) & WRAP)]
        s.around(x, y, r, (k, dx, dy) => { const o = Math.hypot(dx, dy) / r; if (o > 1) return; const rise = o < .36 ? .35 + o * 1.4 : (1 - o) / .64 * .86, top = base + r * DOT * .85 * rise * (1 + .14 * Math.sin(Math.atan2(dy, dx) * ribs)); if (o < .36 || top > s.high[k]) { s.high[k] = top; s.what[k] = o < .3 ? .5 : tone } })
      }
    }
  },
  // The wind always comes from the same side; where the clay below is swept clean there are no ripples.
  *dune(s) {
    const slow = s.noise(4), quick = s.noise(11), bare = s.noise(3), small = s.noise(7); yield
    const blown = (y: number) => { for (let k = y * TILE; k < (y + 1) * TILE; k++) { const phase = y / TILE * TAU * 17 + slow[k] * 7 + quick[k] * 1.5, rise = .5 + .5 * Math.sin(phase + .5 * Math.sin(phase)); s.high[k] = rise ** 1.3 * .017 * smooth(.2, .6, bare[k] * .7 + small[k] * .3) } }
    for (let y = 0; y < TILE; y++) { blown(y); if (y % 64 === 63) yield }
    s.rough([19, .006], [128, .0022], [256, .003]); yield; s.stones(420, 1.1, 6.2, .8, v => .35 + v * .65)
  },
  // Smooth on top. What one sees are the cracks and bubbles inside, and stars of frost where nobody has walked.
  *ice(s) {
    s.rough([4, .016], [9, .006], [31, .0016], [128, .0008]); yield
    const put = (k: number, v: number) => { if (v > s.what[k]) s.what[k] = v }
    for (let n = 0; n < 11; n++) { const bright = s.some(.25, .85), wide = s.some(3, 9); s.line(s.some(0, TILE), s.some(0, TILE), s.some(0, TAU), s.some(90, 330), .1, wide, (k, near, along) => put(k, bright * (1 - along * .7) * (near > 1 - 1.2 / wide ? .7 : near * near * .3)), .007); yield }
    for (let n = 0; n < 360; n++) { const r = s.some(.8, 2.4), v = s.some(.12, .4); s.around(s.some(0, TILE), s.some(0, TILE), r, (k, dx, dy) => put(k, v * smooth(r, r * .5, Math.hypot(dx, dy)))) }
    for (let n = 0; n < 15; n++) {
      const x = s.some(0, TILE), y = s.some(0, TILE), long = s.some(4, 13), turn = s.some(0, TAU), arms = s.random() < .7 ? 6 : 5, v = s.some(.3, .75)
      for (let a = 0; a < arms; a++) { const way = turn + a / arms * TAU + s.some(-.12, .12); s.line(x, y, way, long, 0, 1.5, (k, near) => { put(k, v * Math.min(1, near * 1.6)); s.high[k] += .0007 * near }); for (let o = .35; o < .95; o += .2) for (const side of [-1, 1]) s.line(x + Math.cos(way) * long * o, y + Math.sin(way) * long * o, way + side * 1, long * (1 - o) * .6, 0, 1.2, (k, near) => put(k, v * near)) }
    }
  },
  // Cushions of moss, whatever the great mushrooms have dropped, and twigs.
  *grove(s) {
    const crooked = s.noise(21), torn = s.noise(47); yield
    for (let n = 0; n < 230; n++) { if (n % 40 === 39) yield; const r = 9 + 34 * s.random() ** 1.6, up = r * DOT * s.some(.14, .26), low = s.some(-.012, .008), long = s.some(.6, 1), a = s.some(0, TAU), c = Math.cos(a), q = Math.sin(a); s.around(s.some(0, TILE), s.some(0, TILE), r * 1.4, (k, dx, dy) => { const u = dx * c + dy * q, v = (dy * c - dx * q) / long, d = (u * u + v * v) / r / r + (crooked[k] - .5) * 1.1 + (torn[k] - .5) * .5; if (d < 1) s.high[k] = Math.max(s.high[k], low + up * Math.sqrt(1 - Math.max(0, d))) }) }
    yield; s.rough([7, .024], [61, .008], [128, .013], [256, .013]); yield
    for (let n = 0; n < 24; n++) s.line(s.some(0, TILE), s.some(0, TILE), s.some(0, TAU), s.some(22, 74), .16, 2.3, (k, near) => { s.high[k] += .004 * near; s.what[k] = .3 }, .02)
    for (let n = 0; n < 190; n++) {
      const x = s.some(0, TILE), y = s.some(0, TILE), long = s.some(4.5, 11), wide = long * s.some(.3, .5), a = s.some(0, TAU), c = Math.cos(a), q = Math.sin(a), tone = s.some(.5, 1), base = s.high[(Math.round(y) & WRAP) * TILE + (Math.round(x) & WRAP)] + .006, curl = s.some(.4, 1.4)
      s.around(x, y, long, (k, dx, dy) => { const u = (dx * c + dy * q) / long, v = (dy * c - dx * q) / wide, edge = 1 - u * u; if (Math.abs(v) > edge) return; s.high[k] = base + (Math.abs(v) * curl - (Math.abs(v) < .16 ? .5 : 0) + u * .5) * .006; s.what[k] = tone })
    }
  },
  // Rolled steel: brushed one way, dented, scratched, and the paint has come off where the most has passed.
  *port(s) {
    const brushed = s.noise(22, 256), broad = s.noise(6, 64), old = s.noise(9); yield
    const chips = s.noise(37), fine = s.noise(96); yield
    for (let k = 0; k < s.high.length; k++) { const bare = old[k] * .5 + chips[k] * .32 + fine[k] * .18; s.high[k] = (brushed[k] - .5) * .0016 + (broad[k] - .5) * .0014 - (bare > .6 ? .0012 : 0); s.what[k] = bare > .6 ? .34 : bare > .585 ? .14 : 0 }
    yield; s.rough([5, .008]); yield
    for (let n = 0; n < 26; n++) { const r = s.some(7, 24), deep = r * DOT * s.some(.04, .09); s.around(s.some(0, TILE), s.some(0, TILE), r, (k, dx, dy) => { s.high[k] -= deep * Math.max(0, 1 - (dx * dx + dy * dy) / r / r) ** 2 }) }
    for (let n = 0; n < 210; n++) { const v = s.some(.5, 1), flat = s.random() < .6; s.line(s.some(0, TILE), s.some(0, TILE), flat ? s.some(-.2, .2) : s.some(0, TAU), 10 + 130 * s.random() ** 2, .012, 1.35, (k, near, along) => { const w = near * Math.sin((.06 + along * .94) * Math.PI); s.what[k] = Math.max(s.what[k], v * Math.min(1, w * 1.7)); s.high[k] -= .0007 * w }) }
  },
}
/** The tile for close by: which way every dot leans, how high it lies compared to the others, and what lies there. */
export function* closeTile(theme: Theme): Generator<void, Uint8Array> {
  const s = new Sheet(41); yield* LYING[theme](s); yield; const { high, what } = s, out = new Uint8Array(TILE * TILE * 4), many = high.length
  let sum = 0, square = 0; for (let k = 0; k < many; k++) { sum += high[k]; square += high[k] * high[k] }
  const middle = sum / many, spread = .22 / (Math.sqrt(Math.max(1e-12, square / many - middle * middle)))
  const byte = (v: number) => clamp(v) * 255 + .5
  const row = (y: number) => { for (let x = 0, row = y * TILE; x < TILE; x++) {
    const k = row + x
    out[k * 4] = byte(.5 + (high[row + (x + 1 & WRAP)] - high[row + (x - 1 & WRAP)]) / DOT * .25); out[k * 4 + 1] = byte(.5 + (high[(y + 1 & WRAP) * TILE + x] - high[(y - 1 & WRAP) * TILE + x]) / DOT * .25)
    out[k * 4 + 2] = byte(.5 + (high[k] - middle) * spread); out[k * 4 + 3] = byte(what[k])
  } }
  for (let y = 0; y < TILE; y++) { row(y); if (y % 128 === 127) yield }
  return out
}

/** Plates of the lands: how many lie side by side in a tile, how crooked they are, how deep the cracks go in metres, and how much each of them leans its own way. */
const PLATES: Record<Theme, readonly [many: number, crooked: number, deep: number, lean: number]> = { rift: [9, .035, .13, .12], reef: [8, .06, .12, .1], dune: [10, .022, .08, .06], ice: [7, .012, .1, .07], grove: [7, .1, -.1, .05], port: [0, 0, .05, .012] }
/** The tile seen from above: which way every dot leans, how far the next crack is, and a number for every plate or panel. `metres` is how much ground it covers. */
export function* plateTile(theme: Theme, metres: number): Generator<void, Uint8Array> {
  const [many, crooked, deep, lean] = PLATES[theme], deck = theme === 'port', gaps = new Float32Array(TILE * TILE), ids = new Float32Array(TILE * TILE), out = new Uint8Array(TILE * TILE * 4)
  const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
  const panels = (y: number) => { for (let x = 0; x < TILE; x++) {
    // Rows of panels of all lengths; some of them are halved.
    const u = x / TILE, v = y / TILE, row = Math.floor(v * 10), shift = hash(row, 3, 7), long = 3 + Math.floor(hash(row, 4, 7) * 3), px = (u + shift) * long, col = Math.floor(px) % long, fx = px - Math.floor(px), fy = v * 10 - row, halved = hash(row, col, 8) > .55, half = halved && fy > .5 ? 1 : 0
    gaps[y * TILE + x] = Math.min(Math.min(fx, 1 - fx) / long * 10, halved ? Math.min(fy % .5, .5 - fy % .5) : Math.min(fy, 1 - fy)) * 2.1; ids[y * TILE + x] = hash(row, col * 2 + half, 9)
  } }
  if (deck) for (let y = 0; y < TILE; y++) { panels(y); if (y % 64 === 63) yield }
  else {
    const s = new Sheet(17), a = s.noise(16), b = s.noise(16), c = s.noise(48), spots = Array.from({ length: many * many }, (_, k) => [hash(k % many, k / many | 0, 11), hash(k % many, k / many | 0, 12), hash(k % many, k / many | 0, 13)] as const); yield
    const stones = (y: number) => { for (let x = 0; x < TILE; x++) {
      const k = y * TILE + x, bx = (x / TILE + (a[k] - .5 + (c[k] - .5) * .3) * crooked) * many, by = (y / TILE + (b[k] - .5 - (c[k] - .5) * .3) * crooked) * many, i = Math.floor(bx), j = Math.floor(by)
      let one = 9, two = 9, id = 0, ox = 0, oy = 0, tx = 0, ty = 0
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const [sx, sy, own] = spots[((j + q) % many + many) % many * many + ((i + p) % many + many) % many], dx = i + p + sx - bx, dy = j + q + sy - by, d = dx * dx + dy * dy; if (d < one) { two = one; tx = ox; ty = oy; one = d; ox = dx; oy = dy; id = own } else if (d < two) { two = d; tx = dx; ty = dy } }
      gaps[k] = (two - one) / 2 / Math.max(.05, Math.hypot(tx - ox, ty - oy)) * (1.9 + c[k] * 1.4); ids[k] = id
    } }
    for (let y = 0; y < TILE; y++) { stones(y); if (y % 32 === 31) yield }
  }
  const step = metres / TILE * 2, up = (k: number) => smooth(0, deck ? .1 : .2, gaps[k]) * deep + ids[k] * (deck ? .01 : .05) * smooth(0, .3, gaps[k]), byte = (v: number) => clamp(v) * 255 + .5
  const turns = (y: number) => { for (let x = 0; x < TILE; x++) {
    const row = y * TILE, k = row + x, flat = smooth(.04, .2, gaps[k]) * lean, own = ids[k] * 97.31
    out[k * 4] = byte(.5 + ((up(row + (x + 1 & WRAP)) - up(row + (x - 1 & WRAP))) / step + (own % 1 - .5) * flat) * .5); out[k * 4 + 1] = byte(.5 + ((up((y + 1 & WRAP) * TILE + x) - up((y - 1 & WRAP) * TILE + x)) / step + (own * 7.7 % 1 - .5) * flat) * .5)
    out[k * 4 + 2] = byte(gaps[k]); out[k * 4 + 3] = byte(ids[k])
  } }
  for (let y = 0; y < TILE; y++) { turns(y); if (y % 64 === 63) yield }
  return out
}

/** Dots to a metre in the map of how the land lies, and the side the wind comes from. */
export const LIE = 4
const WIND = [.86, .51] as const
/** Something that lies on the ground for good: where it touches it, in metres from its middle, and how wide and tall it is. */
export interface Resting { x: number; y: number; turn: number; size: number; feet: readonly (readonly [number, number])[]; wide: number; tall: number }
/** How the land lies: which way hills and craters lean, how dark it is beside whatever stands there, and what the wind has left behind it. `high` has `per` heights to a metre. */
export function* lieOf(high: Float32Array, per: number, props: readonly Resting[]): Generator<void, { data: Uint8Array; wide: number; long: number }> {
  const mw = W + EDGE * 2, mh = H + EDGE * 2, wide = mw * LIE, long = mh * LIE, hw = mw * per, hh = mh * per, data = new Uint8Array(wide * long * 4), rest = new Float32Array(wide * long), drift = new Float32Array(wide * long)
  const dots = (x: number, y: number, r: number, work: (k: number, dx: number, dy: number) => void) => { for (let j = Math.max(0, Math.ceil((y + EDGE - r) * LIE)); j <= Math.min(long - 1, (y + EDGE + r) * LIE); j++) for (let i = Math.max(0, Math.ceil((x + EDGE - r) * LIE)); i <= Math.min(wide - 1, (x + EDGE + r) * LIE); i++) work(j * wide + i, i / LIE - EDGE - x, j / LIE - EDGE - y) }
  for (const { x, y, turn, size, feet, wide: own, tall } of props) {
    const c = Math.cos(turn), s = Math.sin(turn), reach = .5 + Math.min(.8, tall * size * .22), strong = Math.min(1, .55 + tall * size * .2), r = own * size, far = r * 3.6
    for (const [fx, fy] of feet) dots(x + (c * fx - s * fy) * size, y + (s * fx + c * fy) * size, reach, (k, dx, dy) => { const d = 1 - Math.sqrt(dx * dx + dy * dy) / reach; if (d > 0) rest[k] = Math.max(rest[k], d * d * (3 - 2 * d) * strong) })
    // Behind it the wind lets go of what it carries.
    if (r > .5 && r < 9) dots(x + WIND[0] * far * .4, y + WIND[1] * far * .4, far, (k, ox, oy) => { const dx = ox + WIND[0] * far * .4, dy = oy + WIND[1] * far * .4, on = dx * WIND[0] + dy * WIND[1], off = (dy * WIND[0] - dx * WIND[1]) / (r * 1.05); const v = Math.exp(-off * off) * smooth(-r * .7, r * .3, on) * smooth(far, r * .9, on); if (v > drift[k]) drift[k] = v })
    yield
  }
  const at = (x: number, y: number) => { const u = Math.max(0, Math.min(hw - 1.001, x * per)), v = Math.max(0, Math.min(hh - 1.001, y * per)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * hw + i; return (high[k] * (1 - fx) + high[k + 1] * fx) * (1 - fy) + (high[k + hw] * (1 - fx) + high[k + hw + 1] * fx) * fy }
  const byte = (v: number) => clamp(v) * 255 + .5, w = .4
  const row = (j: number) => { for (let i = 0; i < wide; i++) {
    const k = j * wide + i, x = i / LIE, y = j / LIE
    data[k * 4] = byte(.5 + (at(x + w, y) - at(x - w, y)) * .72); data[k * 4 + 1] = byte(.5 + (at(x, y + w) - at(x, y - w)) * .72); data[k * 4 + 2] = byte(rest[k]); data[k * 4 + 3] = byte(drift[k])
  } }
  for (let j = 0; j < long; j++) { row(j); if (j % 32 === 31) yield }
  return { data, wide, long }
}

/** The numbers of the lands inside the shader. */
export const LANDED: Record<Theme, number> = { rift: 0, reef: 1, dune: 2, ice: 3, grove: 4, port: 5 }
export const SOIL_UNIFORMS = ['uDark', 'uBase', 'uLight', 'uDust', 'uEmber', 'uCover', 'uBits', 'uLand'], SOIL_SAMPLERS = ['uMask', 'uLie', 'uPlates', 'uClose', 'uScars']
export const SLAB = /* glsl */`
/** The great slabs the land is broken into: metres to the next border, which way it lies, and a number of the slab's own. Whoever is closest is always one of four. */
vec4 slab(vec2 x) {
  vec2 i = floor(x - .5), a = vec2(9), b = vec2(9); float one = 99., two = 99., own = 0.;
  for (int k = 0; k < 4; k++) { vec2 c = i + vec2(k & 1, k >> 1); float h = hash2(c + 5.3); vec2 at = c + .5 + (vec2(h, fract(h * 57.31)) - .5) * .44 - x; float d = dot(at, at); if (d < one) { two = one; b = a; one = d; a = at; own = fract(h * 9.7); } else if (d < two) { two = d; b = at; } }
  vec2 to = b - a; float l = max(1e-3, length(to)); return vec4((two - one) * .5 / l, to / l, own);
}
`
/** `uLand`: metres a tile of plates covers, gloss, 1 for a deck, metres one tile for close by covers. */
export const SOIL = GLARED + LIGHT + SLAB + /* glsl */`
in vec3 vWorld; uniform sampler2D uMask, uLie, uPlates, uClose, uScars; uniform vec3 uDark, uBase, uLight, uDust, uEmber, uCover, uBits; uniform vec4 uLand;
/** Which way something rises that has been worked out for this dot only. */
vec2 slope(float v, vec2 dx, vec2 dy) { vec2 s = vec2(dFdx(v), dFdy(v)); float d = dx.x * dy.y - dx.y * dy.x; return clamp(vec2(s.x * dy.y - s.y * dx.y, s.y * dx.x - s.x * dy.x) / (abs(d) < 1e-9 ? 1e-9 : d), -9., 9.); }
void main() {
  vec2 p = vWorld.xz, dx = dFdx(p), dy = dFdy(p), on = (p + ${EDGE}.) / vec2(${W + EDGE * 2}., ${H + EDGE * 2}.); float foot = max(length(dx), length(dy)), close = smoothstep(.075, .03, foot);
  vec4 m = texture(uMask, on), lie = texture(uLie, on), scar = p.x < 0. || p.y < 0. || p.x > ${W}. || p.y > ${H}. ? vec4(0, 0, .5, 0) : texture(uScars, p / vec2(${W}., ${H}.));
  #ifdef DIRECT
  float mid = noise2(p * 1.15) * .8 + .1;
  #else
  float mid = noise2(p * .83) * .6 + noise2(p * 2.45 + 9.) * .4;
  #endif
  float worn = m.g, line = 9., soft = .1 + .24 * smoothstep(.015, .1, foot); vec2 rough = close > 0. ? (vec2(noise2(p * 21.), noise2(p * 21. + 40.)) - .5) * 1.7 : vec2(0); vec2 lean = (lie.rg - .5) * 1.99;
  // ---- plates or panels. The tile begins anew somewhere else after some metres, so nobody ever sees it repeat, and where it does there is a fault.
  #if LAND == 5
  vec2 u = p / uLand.x, bay = floor(u), edge = fract(u); float h0 = hash2(bay + 3.7); bool across = fract(h0 * 7.) > .5; line = min(min(edge.x, 1. - edge.x), min(edge.y, 1. - edge.y)) * uLand.x; if (across) u = u.yx; u += floor(vec2(h0 * 10., fract(h0 * 31.) * 10.)) * .1; vec2 ux = (across ? dx.yx : dx) / uLand.x, uy = (across ? dy.yx : dy) / uLand.x;
  vec4 d = textureGrad(uPlates, u, ux, uy); if (across) d.rg = d.gr; float id = texelFetch(uPlates, ivec2(fract(u) * ${TILE}.), 0).a, gap = min(d.b * 2.2, max(0., line - .05) * 1.5);
  #elif defined(DIRECT)
  // Square fields whose borders wander.
  vec2 g = p / 27. + (vec2(textureLod(uClose, p * .0045, 4.).b, textureLod(uClose, p.yx * .0045 + .4, 4.).b) - .5) * 1.7, cell = floor(g), e = .5 - abs(fract(g) - .5); float own = hash2(cell + 5.3); line = min(e.x, e.y) * 27.; vec2 u = p / uLand.x + vec2(own, fract(own * 23.7));
  vec4 d = texture(uPlates, u); float id = d.a, gap = min(d.b, line * 15. / uLand.x);
  #else
  vec4 f = slab(p / 27. + (vec2(noise2(p * .031 + 3.), noise2(p * .031 + 50.)) - .5) * .95 + (mid - .5) * .035); line = f.x * 27.; vec2 u = p / uLand.x + vec2(f.w, fract(f.w * 23.7));
  vec4 d = textureGrad(uPlates, u, dx / uLand.x, dy / uLand.x); float id = texelFetch(uPlates, ivec2(fract(u) * ${TILE}. + rough) & ${TILE - 1}, 0).a, gap = min(d.b, line * 15. / uLand.x);
  if (gap < d.b) d.rg = mix(d.rg, vec2(.5) - f.yz * .3, smoothstep(.2, .05, gap));
  #endif
  // ---- what lies there, for whoever comes close. Every plate has its own piece of it.
  vec4 bit = vec4(.5, .5, .5, 0.);
  if (close > 0.) {
    #if LAND == 2
    vec2 w = p / uLand.w + vec2(mid * .06, mid * .16); bool flip = false;
    #elif LAND == 5
    vec2 w = p / uLand.w + vec2(id * 37.3, id * 91.7); bool flip = across;
    #else
    vec2 w = p / uLand.w + vec2(id * 37.3, id * 91.7); bool flip = fract(id * 57.) > .5;
    #endif
    vec4 b = textureGrad(uClose, flip ? w.yx : w, (flip ? dx.yx : dx) / uLand.w, (flip ? dy.yx : dy) / uLand.w); if (flip) b.rg = b.gr; bit = mix(bit, b, close);
  }
  float h = bit.b - .5, what = bit.a, tone = m.r * .62 + .12 + (id - .5) * .3 * (1. - worn * .7) + (mid - .5) * .2 + h * .24 + .03, crack = smoothstep(.1, .02, gap + h * .07 * close), loose = 0., water = 0., metal = 0., gloss = uLand.y * (.6 + .5 * mid), cut = 1. - worn * .6; vec3 eye = normalize(uEye - vWorld), glow = vec3(0);
  vec3 c = mix(uDark, uBase, smoothstep(.08, .5, tone)); c = mix(c, uLight, smoothstep(.5, 1., tone));
  // ---- ash, silt, sand, snow, dust: in the lee of whatever stands there, in hollows, and where thousands march
  // The roads are pale with the dust of everybody who has marched there.
  #if LAND != 4
  c = mix(c, uDust * (.52 + .42 * mid + h * .5), worn * (LAND == 2 ? .26 : .54));
  #endif
  // Close by it ends sharply and has some thickness, from far above it only is a change of colour.
  float lay = lie.a * .8 + (mid - .5) * .34 + (.44 - m.r) * .8, thick = .05;
  #if LAND == 0
  loose = smoothstep(-soft, soft * 1.6, lay + worn * .2 - .3 - h * .5); c = mix(c, uCover * (.6 + .4 * mid + h * .5), loose * .5); c *= 1. - crack * .74 * (1. - worn * .8);
  float cinder = smoothstep(.2, .3, what) * (1. - worn * .35); c = mix(c, uBits * (.35 + 1.5 * what * what), cinder * .85); gloss = mix(gloss, .42, cinder); thick = .03;
  #elif LAND == 1
  loose = smoothstep(-soft, soft * 1.6, lay + worn * .1 - .3 - h * .4); c = mix(c, uCover * (.56 + .4 * mid + h * .4), loose * .5); c *= 1. - crack * .66 * (1. - worn * .8); c *= 1. + h * .9 * close; thick = .02;
  float weed = smoothstep(.1, .16, what) * smoothstep(.4, .34, what), colony = smoothstep(.4, .56, noise2(p * .37 + 21.)) * (1. - worn * .7), shell = smoothstep(.4, .5, what) * (what > .6 || what < .52 ? colony : 1.); c = mix(c, uBits * vec3(.3, .42, .22) * .4, weed * .8); c = mix(c, uBits * (.12 + .5 * smoothstep(.5, 1., what)) * (.75 + h), shell * .86);
  // Pools stand where it is lowest, and around them the stone is dark and wet.
  float deep = .385 - m.r - h * .05 + (mid - .5) * .07 + crack * .03 - worn * .05, pool = smoothstep(-.0012 - foot * .03, .0012 + foot * .03, deep), wet = smoothstep(-.07, 0., deep); c *= 1. - wet * .36; c = mix(c, uDark * vec3(.5, .9, 1.) * .8 + c * .5, pool * smoothstep(-.02, .06, deep)); water = pool; cut *= 1. - pool * .93; loose *= 1. - pool; gloss = mix(mix(gloss, .78, wet * .7), .95, pool); lean *= 1. - pool * .9; lean += pool * .016 * vec2(sin(p.x * 4.7 + uTime * 1.1 + mid * 9.), cos(p.y * 5.3 - uTime * .9 + mid * 8.));
  #elif LAND == 2
  loose = smoothstep(-soft * 1.3, soft * 1.3, lay + worn * .16 + .1 - h * .12); crack *= 1. - loose * .82; c *= 1. - crack * .6; c = mix(c, uCover * (.4 + .36 * mid + h * .5), loose * .62); thick = .03; bit.rg = mix(vec2(.5), bit.rg, .2 + .8 * loose);
  float pebble = smoothstep(.25, .35, what); c = mix(c, uBits * (.4 + 1.2 * what), pebble * .85);
  #elif LAND == 3
  loose = smoothstep(-soft * .6, soft, lay - worn * .3 - .3 - h * .16); c *= 1. - crack * .62 * (1. - worn * .5);
  // One looks into the ice: what is deeper down moves less.
  vec2 in_ = eye.xz / max(.3, eye.y); float inner = close > 0. ? textureGrad(uClose, (p * .62 - in_ * .11) / uLand.w + id * 5.3, dx * .62 / uLand.w, dy * .62 / uLand.w).a * close : 0.; c = mix(c, uBits * .8, clamp(what * .5 + inner * .2, 0., 1.) * (1. - crack)); c *= 1. - .22 * close * (1. - loose) * smoothstep(.1, -.3, h);
  c = mix(c, uCover * (.4 + .26 * mid), loose * .82); thick = .07; crack *= 1. - loose * .7; gloss = mix(gloss + .14 * (1. - worn), .16, loose); cut *= 1. - loose * .5;
  #elif LAND == 4
  // Moss as long as nobody treads on it; below it is black earth, and the great mushrooms have their roots everywhere.
  float earth = smoothstep(.34 - soft, .34 + soft * 1.4, worn * .9 + (mid - .5) * .4 - h * .4); c *= .82 + .7 * max(0., h + .32) + .1 * mid; c = mix(c, uCover * (.52 + .5 * mid + h * .35), earth * .82); bit.rg = mix(bit.rg, vec2(.5), earth * .6); thick = -.05; float root = smoothstep(.13, .05, gap + h * .06 * close); c = mix(c, uBits * vec3(.23, .29, .72) * (.7 + h * 1.4 + .3 * mid), root * (1. - earth * .75)); crack = 0.; loose = earth;
  float leaf = smoothstep(.42, .5, what), twig = smoothstep(.12, .2, what) * (1. - leaf); c = mix(c, uBits * .22, twig * .8); c = mix(c, uBits * mix(vec3(.5, .42, .3), vec3(1.25, .82, .4), smoothstep(.5, 1., what)) * (.62 + h * .5), leaf * .85); gloss = mix(gloss, .34, leaf); cut = mix(1., cut, .6);
  #else
  // Three kinds of panels: plain ones, tread plates and gratings.
  float kind = fract(id * 43.7), fine = smoothstep(.024, .008, foot), bump = 0., slot = step(.9, kind) * smoothstep(.12, .2, gap);
  if (fine > 0.) {
    vec2 q = across ? p.yx : p, cell = q * 9., lo = fract(cell) - .5; if (mod(floor(cell.x) + floor(cell.y), 2.) > .5) lo = lo.yx; bump = step(.66, kind) * step(kind, .9) * fine * smoothstep(.13, .07, abs(lo.x)) * smoothstep(.44, .34, abs(lo.y));
    slot *= mix(.5, smoothstep(.24, .16, abs(fract(q.x * 7.) - .5)) * smoothstep(.02, .07, abs(fract(q.y * 1.4) - .5)), fine); lean += (step(0., lo.xy) - .5) * bump * .5 * (across ? vec2(0, 1) : vec2(1, 0));
  } else slot *= .5;
  c *= .92 + .4 * fract(id * 17.3); float chip = smoothstep(.1, .2, what) * smoothstep(.45, .4, what), scratch = smoothstep(.42, .6, what); c = mix(c, uBits * .3, chip * (.35 + .5 * worn)); c = mix(c, uBits, scratch * (.3 + .4 * worn)); metal = .3 + .4 * max(chip * worn, scratch); c *= 1. - slot * .86; c += uBits * bump * .1;
  loose = smoothstep(-soft, soft * 1.8, lay + worn * .3 - .4 - h * .3); c = mix(c, uCover * (.5 + .5 * mid), loose * .3); thick = .01; c *= 1. - crack * .72; c = mix(c, vec3(.012, .013, .016), smoothstep(.16, .1, line) * .85);
  // Oil where the machines have stood.
  float oil = smoothstep(-.002 - foot * .02, .003 + foot * .02, .43 - m.r + (mid - .5) * .07 - h * .02 - crack * .05); c *= 1. - oil * .66; water = oil * .7; gloss = mix(gloss + metal * .1, .93, oil); cut *= 1. - oil * .8; metal *= 1. - oil; loose *= 1. - oil;
  float band = smoothstep(.62, .635, m.a) * smoothstep(.80, .785, m.a) * (1. - worn * .8) * (1. - chip * .8) * (1. - scratch * .5); c = mix(c, mix(vec3(.012), vec3(.58, .34, .035), smoothstep(.5 - foot, .5 + foot, abs(fract((p.x + p.y) * .36) - .5) * 2.)) * (.6 + .5 * mid), band * .8);
  #endif
  // ---- what the battle has left: soot, slime, craters
  float bowl = (scar.b - .5) * 2., soot = clamp(scar.r * (1. - h * .9), 0., 1.); c *= 1. - soot * .87; c = mix(c, vec3(.1, .2, .02) * (.6 + mid), scar.g * .8);
  #ifndef DIRECT
  lean += slope(loose, dx, dy) * thick * smoothstep(.06, .02, foot);
  #endif
  lean += (d.rg - .5) * 2. * cut * (1. - loose * .55) + (bit.rg - .5) * 2. * cut * (1. - scar.g * .7);
  #ifdef DIRECT
  if (scar.a > .01) { vec2 ss = 1. / vec2(${W}., ${H}.); lean += (vec2(texture(uScars, (p + vec2(.2, 0)) * ss).b, texture(uScars, (p + vec2(0, .2)) * ss).b) - scar.b) * 5.4; }
  #else
  if (scar.a > .01) { vec2 ss = 1. / vec2(${W}., ${H}.); lean += vec2(texture(uScars, (p + vec2(.16, 0)) * ss).b - texture(uScars, (p - vec2(.16, 0)) * ss).b, texture(uScars, (p + vec2(0, .16)) * ss).b - texture(uScars, (p - vec2(0, .16)) * ss).b) * 3.4; }
  #endif
  // ---- light. Beside whatever stands there it is darker, and in every small hollow too.
  float rest = lie.b, open = (.68 + .32 * smoothstep(.1, .4, tone)) * (1. - rest * .72) * (1. - crack * .35) * (1. + min(0., h) * .9 * close) - max(0., -bowl) * .3, shade = shaded(vWorld, vec3(0, 1, 0)) * (1. - rest * .3); gloss *= (1. - soot * .7) * (1. - loose * .45);
  vec3 n = normalize(vec3(-lean.x, 1., -lean.y)), l = lit(c, n, eye, vWorld, max(.1, open), min(.8, gloss + scar.g * .7), metal, shade);
  // Whatever is wet mirrors the sky, the more the flatter one looks at it, and is brightest where the sun stands behind it.
  if (water > 0.) { vec3 way = reflect(-eye, n); float flat_ = 1. - max(0., dot(n, eye)); l += water * (min(mirrored(way), vec3(.55)) * flat_ * flat_ * flat_ * .8 + uSunColor * shade * pow(max(0., dot(way, uSunWay)), 900.) * .3) * open; }
  // The threads in the moss only shimmer, and veins of crystal are no fire.
  if (m.b > .004) { float ember = m.b * (1. - soot * .6) * (LAND == 4 ? .6 : LAND == 2 ? .78 : LAND == 1 ? .85 : 1.), pulse = 1.5 + .9 * sin(uTime * .9 + p.x * .31 + p.y * .23); l += uEmber * ember * pulse * (smoothstep(.12, 0., gap + h * .05 * close) * (1. - close * .5 * smoothstep(.02, .2, h)) + smoothstep(.5, 0., gap) * .035); }
  outColor = vec4(finished(hazy(l, vWorld)), 1.);
}`
