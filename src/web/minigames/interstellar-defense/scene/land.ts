// The land: a broken piece of the ring that floats in space. Its brink is cut out of the same numbers the rules use, so whoever is
// pushed over the edge falls past real cliffs. Under everything drift clouds, above it hang two worlds.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { noiseField, seeded } from '../../star-claw/dice'
import { EDGE } from '../../star-claw/terrain'
import { distanceToSegment, H, W, type Field, type Point, type Theme } from '../maps'
import type { SiteKind, SkyId } from '../types'
import type { Kit } from './kit'
import { lasting } from './layer'
import { colorOf, COMMON, LIGHT, type Light, type Mood } from './shade'
import { stand, type Solids } from './solid'

type Prop = readonly [model: string, size: number]
export interface Land {
  dark: string; base: string; light: string; dust: string; ember: string
  /** Metres one tile of plates covers, how wet or icy the ground shines, and whether it is a deck made of metal. */
  plates: number; gloss: number; deck?: true
  space: string; cloud: string
  mood: Mood
  peaks: readonly Prop[]; edges: readonly Prop[]; adrift: readonly Prop[]; wall: string; loose: string; lamp: Prop
  worlds: readonly [string, string, string, string]; ringed: boolean
}
export const LANDS: Record<Theme, Land> = {
  rift: { dark: '#1d1a30', base: '#3d385f', light: '#6a6191', dust: '#9c8a9c', ember: '#ff7a30', plates: 17, gloss: .22, space: '#05050f', cloud: '#3a1f55',
    mood: { sun: '#ffe2c8', sky: '#a9b2ff', ground: '#5a4468', haze: '#23163c', way: [-.52, .72, .46] },
    peaks: [['spire', 1], ['spire', .8]], edges: [['boulder', 1.3], ['spire', .7], ['crater', 1], ['wreckage', 1.1], ['ribs', 1.1], ['boulder', .9]], adrift: [['boulder', 1.6], ['boulder', 1], ['spire', .8]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#ffb27a', '#5a1f3a', '#9fb4ff', '#1d2450'], ringed: true },
  reef: { dark: '#0d2a33', base: '#1f545c', light: '#439092', dust: '#86b5a5', ember: '#3dffcf', plates: 23, gloss: .5, space: '#030b14', cloud: '#0f4a5e',
    mood: { sun: '#f4fff0', sky: '#9fe4ff', ground: '#2c5e66', haze: '#0b2f42', way: [-.4, .76, .5] },
    peaks: [['crystal', 1], ['crystal', .75]], edges: [['crystals', 1.3], ['coral', 1.3], ['crystal', .7], ['ribs', 1.1], ['boulder', 1], ['coral', 1]], adrift: [['boulder', 1.4], ['crystal', .9], ['crystals', 1.2]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#7fe8d8', '#0c3a5c', '#e8d6ff', '#33285c'], ringed: false },
  dune: { dark: '#2a1d22', base: '#61483d', light: '#9a7658', dust: '#d1a87c', ember: '#c58bff', plates: 29, gloss: .12, space: '#080510', cloud: '#5a2438',
    mood: { sun: '#ffd8a4', sky: '#ffd2b8', ground: '#5c4356', haze: '#3d1a2c', way: [-.62, .58, .4], strength: 1.05 },
    peaks: [['spire', .9], ['boulder', 1.2]], edges: [['ribs', 1.4], ['boulder', 1.2], ['spire', .6], ['ribs', 1], ['wreckage', 1.2], ['boulder', .8]], adrift: [['boulder', 1.7], ['spire', .9], ['ribs', 1.2]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#e7b98a', '#4a1d3e', '#ff9d8a', '#3a1020'], ringed: true },
  ice: { dark: '#16243d', base: '#41628a', light: '#8bb2cf', dust: '#b9d6e8', ember: '#6fe3ff', plates: 34, gloss: .72, space: '#020818', cloud: '#0f5a58',
    mood: { sun: '#eef5ff', sky: '#bfdcff', ground: '#3c5f8c', haze: '#0d3a4e', way: [-.5, .66, .56], strength: .95 },
    peaks: [['icicle', 1], ['icicle', .75]], edges: [['glacier', 1.2], ['icicle', .75], ['frozen', 1.1], ['glacier', .9], ['wreckage', 1], ['icicle', .55]], adrift: [['glacier', 1.7], ['icicle', .9], ['glacier', 1]], wall: 'icewall', loose: 'glacier', lamp: ['icicle', .42],
    worlds: ['#cfe9ff', '#1b3a6b', '#ffd9a8', '#5c2f3a'], ringed: true },
  grove: { dark: '#141f18', base: '#3a542e', light: '#709450', dust: '#ad9b6a', ember: '#ff7ad9', plates: 21, gloss: .16, space: '#070612', cloud: '#3c1f5e',
    mood: { sun: '#fff0cc', sky: '#cdeabc', ground: '#46526c', haze: '#21153a', way: [-.46, .7, .52] },
    peaks: [['shrooms', 1.2], ['shroom', .62]], edges: [['shroom', 1], ['fern', 1.1], ['shrooms', 1.3], ['fern', .85], ['shroom', .7], ['boulder', 1]], adrift: [['boulder', 1.5], ['shroom', .7], ['shrooms', 1.3]], wall: 'roots', loose: 'boulder', lamp: ['shrooms', .8],
    worlds: ['#b6f0a0', '#1c4a3a', '#ffb0e0', '#4a1f4e'], ringed: false },
  port: { dark: '#191d26', base: '#535d6b', light: '#8c98a9', dust: '#a29b90', ember: '#ffb43a', plates: 30, gloss: .55, deck: true, space: '#04060d', cloud: '#1f3558',
    mood: { sun: '#fff0d8', sky: '#bcd0f2', ground: '#474e66', haze: '#12213c', way: [-.56, .68, .46] },
    peaks: [['mast', .8], ['girder', .8]], edges: [['crates', 1.1], ['girder', 1.2], ['mast', .9], ['wreckage', 1.2], ['crates', .8], ['girder', .9]], adrift: [['girder', 1.4], ['crates', 1], ['wreckage', 1.4]], wall: 'bulkhead', loose: 'crates', lamp: ['mast', .55],
    worlds: ['#9ec6ff', '#17305e', '#ffd27a', '#5a3415'], ringed: true },
}
/** What lies about a place, so it is clear from afar why somebody is there. */
const AROUND: Record<SiteKind, readonly Prop[]> = {
  ore: [['crystals', 1.2], ['crystal', .7], ['boulder', .9]], well: [['crystals', .9], ['lantern', 1.1]], arsenal: [['wreckage', 1.1], ['lantern', 1]], gate: [['lantern', 1.2], ['spire', .7]],
  salvage: [['wreckage', 1.2], ['boulder', .9], ['wreckage', .8]], aegis: [['lantern', 1.1], ['crystal', .7]], skygun: [['spire', .9], ['wreckage', 1], ['boulder', 1.1]], drones: [['lantern', 1], ['coral', .9]],
  pulsar: [['spire', .8], ['crystal', .8]], nano: [['coral', 1.1], ['lantern', .9]], mercs: [['lantern', 1.1], ['wreckage', .9], ['boulder', 1]], wrecks: [['wreckage', 1.3], ['ribs', 1.3], ['wreckage', 1]],
}
const LEFT: Partial<Record<SkyId, { edges: readonly Prop[]; adrift: readonly Prop[] }>> = {
  rich: { edges: [['crystals', 1.6], ['crystal', .95], ['crystals', 1.2]], adrift: [['crystals', 1.7], ['crystal', 1]] },
  lean: { edges: [['wreckage', 1.3], ['crates', .9], ['girder', 1]], adrift: [['wreckage', 1.9], ['girder', 1.6], ['crates', 1.2]] },
  relics: { edges: [['lantern', 1.35], ['lantern', 1], ['spire', .7]], adrift: [['lantern', 1.5], ['spire', .9]] },
}
const MW = W + EDGE * 2, MH = H + EDGE * 2, MAP = 3
const smooth = (a: number, b: number, v: number) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u) }

/** Tone, wear, light from below and how far the brink is, `MAP` dots to a metre. */
function survey(field: Field, land: Land, brink: (x: number, y: number) => number, seed: number): Uint8Array {
  const wide = MW + 1, high = MH + 1, worn = new Float32Array(wide * high), lit = new Float32Array(wide * high), random = seeded(seed + 5), noise = noiseField(seed + 9)
  const along = (into: Float32Array, line: readonly Point[], reach: number, shade: (d: number) => number) => {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k], cell = (v: number, most: number) => Math.max(0, Math.min(most - 1, Math.round(v) + EDGE))
      for (let j = cell(Math.min(a[1], b[1]) - reach, high); j <= cell(Math.max(a[1], b[1]) + reach, high); j++) for (let i = cell(Math.min(a[0], b[0]) - reach, wide); i <= cell(Math.max(a[0], b[0]) + reach, wide); i++) { const d = distanceToSegment(i - EDGE, j - EDGE, a, b), at = j * wide + i; if (d < reach) into[at] = Math.max(into[at], shade(d)) }
    }
  }
  // Where thousands march, the rock is ground to dust.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; if (field.rock[c]) continue; const half = field.half[field.road[c]] ?? 14, off = Math.abs(field.aside[c]) / half; worn[(y + EDGE) * wide + x + EDGE] = Math.max(0, 1 - off * off * .8) * (field.way[c] > .02 && field.way[c] < .98 ? .85 : .5) }
  for (const line of field.trails) along(worn, line, 4.6, d => (1 - d / 4.6) * .8)
  for (const { way, r } of field.ridges) along(lit, way, r + 2.2, d => Math.max(0, 1 - Math.abs(d - r) / 2.2) * .8)
  const sampler = (from: Float32Array) => (x: number, y: number) => { const u = Math.max(0, Math.min(wide - 1.001, x + EDGE)), v = Math.max(0, Math.min(high - 1.001, y + EDGE)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * wide + i; return (from[k] * (1 - fx) + from[k + 1] * fx) * (1 - fy) + (from[k + wide] * (1 - fx) + from[k + wide + 1] * fx) * fy }
  const wear = sampler(worn), glow = sampler(lit), w = MW * MAP, h = MH * MAP, data = new Uint8Array(w * h * 4), heights = new Float32Array(w * h), soft = (v: number) => land.deck ? .5 + (v - .5) * .3 : v, bowls: { x: number; y: number; r: number; hot: number }[] = []
  for (let k = 0; k < (land.deck ? 36 : 90); k++) { const r = (k < 9 ? 3.5 + random() * 3 : .8 + random() * 2.4) * (land.deck ? .7 : 1), x = -4 + random() * (W + 8), y = -4 + random() * (H + 8); if (brink(x, y) < -r) bowls.push({ x, y, r, hot: field.theme === 'rift' && random() < .45 ? .5 + random() * .5 : 0 }) }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i / MAP - EDGE, y = j / MAP - EDGE; heights[j * w + i] = soft(noise(x * .06, y * .06)) * 1.5 + soft(noise(x * .17 + 9, y * .17)) * .7 + noise(x * .45, y * .45 + 5) * .26 }
  for (const { x, y, r } of bowls) for (let j = Math.max(0, Math.floor((y - r * 1.7 + EDGE) * MAP)); j <= Math.min(h - 1, Math.ceil((y + r * 1.7 + EDGE) * MAP)); j++) for (let i = Math.max(0, Math.floor((x - r * 1.7 + EDGE) * MAP)); i <= Math.min(w - 1, Math.ceil((x + r * 1.7 + EDGE) * MAP)); i++) { const d = Math.hypot(i / MAP - EDGE - x, j / MAP - EDGE - y) / r; if (d < 1.7) heights[j * w + i] += (d < 1 ? (d * d - 1) * .55 : 0) * Math.min(1.4, r * .5) + Math.exp(-((d - 1.05) ** 2) * 26) * .3 * Math.min(1.3, r * .5) }
  const byte = (v: number) => Math.max(0, Math.min(1, v)) * 255
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, x = i / MAP - EDGE, y = j / MAP - EDGE, out = brink(x, y)
    let trod = wear(x, y)
    for (const [cx, cy] of field.cores) trod = Math.max(trod, smooth(13, 6, Math.hypot(x - cx, y - cy)) * .85)
    for (const s of field.spots) trod = Math.max(trod, smooth(8.5, 4, Math.hypot(x - s.x, y - s.y)) * .75)
    trod *= (.45 + .75 * noise(x * .32 + 40, y * .32)) * (land.deck ? .55 : 1)
    let ember = Math.max(smooth(.62, .95, noise(x * .045 + 60, y * .045 + 20) * .75 + noise(x * .13, y * .13 + 70) * .4) * .8, glow(x, y))
    for (const bowl of bowls) if (bowl.hot && Math.abs(x - bowl.x) < bowl.r) ember = Math.max(ember, smooth(1, .2, Math.hypot(x - bowl.x, y - bowl.y) / bowl.r) * bowl.hot)
    ember = Math.max(ember, smooth(-5, 0, out) * .9) * (1 - trod * .8)
    data[k * 4] = byte(heights[k] * .34 + .06); data[k * 4 + 1] = byte(trod); data[k * 4 + 2] = byte(ember); data[k * 4 + 3] = byte(.5 - out * .1)
  }
  return data
}
/** A tile of cracked plates, or of panels, that repeats without a seam: tone of the plate, distance to the next crack, grain, pebbles or rivets. */
function tile(deck: boolean, size = 512): Uint8Array {
  const data = new Uint8Array(size * size * 4), hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
  const value = (x: number, y: number, per: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, fx = u * u * (3 - 2 * u), fy = v * v * (3 - 2 * v), m = (a: number) => (a % per + per) % per, at = (p: number, q: number) => hash(m(p), m(q), per); return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy }
  const N = 9, spots = Array.from({ length: N * N }, (_, k) => [hash(k % N, k / N | 0, 11), hash(k % N, k / N | 0, 12)] as const), byte = (v: number) => Math.max(0, Math.min(255, v * 255))
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, k = (y * size + x) * 4
    if (deck) {
      // Rows of panels of all lengths, brushed one way, with rivets at their corners.
      const row = Math.floor(v * 10), shift = hash(row, 3, 7), long = 3 + Math.floor(hash(row, 4, 7) * 3), px = (u + shift) * long, col = Math.floor(px) % long, fx = px - Math.floor(px), fy = v * 10 - row, half = hash(row, col, 8) > .55 && fy > .5 ? 1 : 0
      const gx = Math.min(fx, 1 - fx) / long * 10, gy = hash(row, col, 8) > .55 ? Math.min(fy % .5, .5 - fy % .5) : Math.min(fy, 1 - fy), gap = Math.min(gx, gy)
      data[k] = byte(hash(row, col * 2 + half, 9)); data[k + 1] = byte(gap * 2.1); data[k + 2] = byte(value(u * 24, v * 240, 240) * .4 + value(u * 64, v * 64, 64) * .4 + value(u * 128, v * 128, 128) * .2); data[k + 3] = byte(smooth(.055, .03, Math.hypot(gx - .17, gy - .17)))
      continue
    }
    const bx = (u + (value(u * 16, v * 16, 16) - .5) * .035) * N, by = (v + (value(u * 16 + 5, v * 16 + 5, 16) - .5) * .035) * N, i = Math.floor(bx), j = Math.floor(by)
    let one = 9, two = 9, id = 0
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const a = ((i + p) % N + N) % N, b = ((j + q) % N + N) % N, [sx, sy] = spots[b * N + a], d = Math.hypot(i + p + sx - bx, j + q + sy - by); if (d < one) { two = one; one = d; id = hash(a, b, 13) } else if (d < two) two = d }
    data[k] = byte(id); data[k + 1] = byte((two - one) * 1.6); data[k + 2] = byte(value(u * 64, v * 64, 64) * .5 + value(u * 128, v * 128, 128) * .3 + value(u * 256, v * 256, 256) * .2); data[k + 3] = byte(smooth(.86, .97, value(u * 190 + 9, v * 190 + 9, 190)))
  }
  return data
}

/** How a tile tilts, from its height: cracks lie low, pebbles stand out. `metres` is how far one tile reaches. */
function tilts(data: Uint8Array, deck: boolean, metres: number, size = 512): Uint8Array {
  const high = new Float32Array(size * size), out = new Uint8Array(size * size * 4), step = metres / size * 2
  for (let k = 0; k < high.length; k++) { const gap = data[k * 4 + 1] / 255, grain = data[k * 4 + 2] / 255, dot = data[k * 4 + 3] / 255; high[k] = smooth(0, deck ? .1 : .2, gap) * (deck ? .055 : .13) + grain * (deck ? .012 : .05) + dot * (deck ? .02 : .035) + data[k * 4] / 255 * (deck ? .01 : .05) * smooth(0, .3, gap) }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = (i: number, j: number) => high[(j & size - 1) * size + (i & size - 1)], k = (y * size + x) * 4, clip = (v: number) => Math.max(-1, Math.min(1, v)) * 127 + 128
    out[k] = clip((at(x + 1, y) - at(x - 1, y)) / step); out[k + 1] = clip((at(x, y + 1) - at(x, y - 1)) / step); out[k + 2] = high[k / 4] * 255; out[k + 3] = 255
  }
  return out
}

/** Rows of a cliff, from its lip downwards: depth, how far it stands out, and how rugged it is. */
const CLIFF = [[0, 0, 0], [-.3, .2, .12], [-1.2, .1, .5], [-2.7, -.15, .9], [-4.8, -.5, 1.3], [-8, -1.2, 1.8], [-12.5, -2.6, 2.3], [-19, -4.8, 2.8], [-29, -8, 3]] as const
/** Cuts the land out along its brink: a flat top, and cliffs all around it. */
function carve(brink: (x: number, y: number) => number, seed: number) {
  const wide = MW + 1, tall = MH + 1, value = new Float32Array(wide * tall), top: number[] = [], topIndex: number[] = [], ids = new Map<number, number>(), next = new Map<number, number>(), spots = new Map<number, readonly [number, number]>()
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) { const v = i === 0 || j === 0 || i === wide - 1 || j === tall - 1 ? 9 : brink(i - EDGE, j - EDGE); value[j * wide + i] = Math.abs(v) < .02 ? .02 : v }
  // Corners have even numbers, crossings of an edge odd ones.
  const corner = (i: number, j: number) => { const key = (j * wide + i) * 4; if (!spots.has(key)) spots.set(key, [i - EDGE, j - EDGE]); return key }
  const cut = (i: number, j: number, k: number, l: number) => { const key = (Math.min(j, l) * wide + Math.min(i, k)) * 4 + (i === k ? 2 : 1); if (!spots.has(key)) { const a = value[j * wide + i], b = value[l * wide + k], t = a / (a - b); spots.set(key, [i + (k - i) * t - EDGE, j + (l - j) * t - EDGE]) } return key }
  const point = (key: number) => { let id = ids.get(key); if (id === undefined) { ids.set(key, id = top.length / 3); const [x, y] = spots.get(key)!; top.push(x, 0, y) } return id }
  for (let j = 0; j < tall - 1; j++) for (let i = 0; i < wide - 1; i++) {
    const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, land = at.map(([a, b]) => value[b * wide + a] < 0), many = land.filter(Boolean).length
    if (!many) continue
    const saddle = many === 2 && land[0] === land[2], rings: number[][] = []
    if (saddle) for (let k = 0; k < 4; k++) { if (!land[k]) continue; const a = at[(k + 3) % 4], b = at[k], c = at[(k + 1) % 4]; rings.push([cut(a[0], a[1], b[0], b[1]), corner(b[0], b[1]), cut(b[0], b[1], c[0], c[1])]) }
    else { const ring: number[] = []; for (let k = 0; k < 4; k++) { const a = at[k], b = at[(k + 1) % 4]; if (land[k]) ring.push(corner(a[0], a[1])); if (land[k] !== land[(k + 1) % 4]) ring.push(cut(a[0], a[1], b[0], b[1])) } rings.push(ring) }
    for (const ring of rings) {
      for (let k = 2; k < ring.length; k++) topIndex.push(point(ring[0]), point(ring[k]), point(ring[k - 1]))
      // Two crossings after each other are a piece of the brink.
      for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; if (a & 3 && b & 3) next.set(a, b) }
    }
  }
  const wall: number[] = [], wallIndex: number[] = [], noise = noiseField(seed + 31), open = new Set(next.keys())
  while (open.size) {
    const loop: (readonly [number, number])[] = []
    let key: number | undefined = open.values().next().value
    while (key !== undefined && open.delete(key)) { loop.push(spots.get(key)!); key = next.get(key) }
    const many = loop.length; if (many < 5) continue
    const first = wall.length / 3
    loop.forEach(([x, y], k) => {
      const [ax, ay] = loop[(k + many - 1) % many], [bx, by] = loop[(k + 1) % many], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d
      for (const [deep, out, rough] of CLIFF) {
        const r = (noise(x * .33 + deep * .21, y * .33 - deep * .13) - .5) * 2, s = (noise(x * .11 + 30, y * .11 + deep * .06) - .5) * 2, o = out + (r * .7 + s * .9) * rough
        wall.push(x + nx * o, deep + (noise(x * .4 + 7, y * .4 + deep) - .5) * rough * .9, y + ny * o)
      }
      const rows = CLIFF.length, a = first + k * rows, b = first + (k + 1) % many * rows
      for (let r = 0; r + 1 < rows; r++) wallIndex.push(a + r, b + r, a + r + 1, b + r, b + r + 1, a + r + 1)
    })
  }
  return { top, topIndex, wall, wallIndex }
}

const HEAVEN = /* glsl */`
uniform vec3 uSpace, uCloud, uEmber; uniform vec3 uWorlds[2]; uniform vec3 uHues[4]; uniform vec4 uStar; uniform vec3 uStarHot, uStarHue; uniform float uRinged;
float starry(vec2 p) { vec2 i = floor(p), f = fract(p) - .5; float h = hash2(i + 3.7); return step(.93, h) * smoothstep(.09 + .1 * fract(h * 77.), 0., length(f - (vec2(fract(h * 31.), fract(h * 57.)) - .5) * .7)) * (.4 + .6 * fract(h * 19.)); }
/** A ball in the light of a sun, with clouds running around it. */
vec3 globe(vec3 c, vec3 d, vec3 at, float size, vec3 tone, vec3 deep, float ringed) {
  float along = dot(d, at); if (along < .5) return c;
  vec3 off = d / along - at, east = normalize(cross(vec3(0, 1, 0), at)), north = cross(at, east); vec2 p = vec2(dot(off, east), dot(off, north)) / size; float r = length(p), day0 = smoothstep(-.9, 1., dot(p, vec2(-.72, .69)));
  c += tone * exp(-max(0., r - 1.) * 7.) * .3 * day0;
  if (r < 1.) {
    vec3 n = vec3(p, sqrt(1. - r * r)); float day = smoothstep(-.1, .85, dot(n, vec3(-.62, .5, .6))), high = n.y * .92 + n.x * .38;
    float storm = noise(vec3(high * 9., n.x * 1.6 + uTime * .004, 2.) + noise(n * 3.4) * 1.3) * .62 + noise(vec3(high * 26., n.x * 3., 7.)) * .38;
    c = mix(c, mix(deep, tone, smoothstep(.22, .8, storm)) * (day * 1.15 + .02) + tone * pow(1. - n.z, 3.) * day * .9, smoothstep(1., .985, r));
  }
  if (ringed > .5) { vec2 q = vec2(p.x * .93 + p.y * .37, (p.y * .93 - p.x * .37) * 4.6); float w = length(q), band = smoothstep(1.34, 1.42, w) * smoothstep(2.35, 2.24, w) * (.35 + .65 * noise(vec3(w * 15., 1., 5.))) * (1. - .8 * smoothstep(.05, 0., abs(w - 1.86))); c = mix(c, mix(tone, vec3(1), .25) * .8, band * .8 * (1. - step(r, 1.) * step(0., q.y))); }
  return c;
}
/** A sun one can see, whose crown wavers and whose face boils. */
vec3 sunny(vec3 c, vec3 d) {
  float along = dot(d, uSunWay); if (along < .2) return c;
  vec3 off = d / along - uSunWay, east = normalize(cross(vec3(0, 1, 0), uSunWay)); vec2 q = vec2(dot(off, east), dot(off, cross(uSunWay, east))) / max(.02, uStar.x); float r = length(q); if (r > 6.) return c;
  float t = uTime * .05; vec2 way = q / max(r, .001); float ray = noise(vec3(way * 3.1, t)) * .62 + noise(vec3(way * 9., t * 2. + 5.)) * .38, crown = exp(-max(0., r - 1.) * (3.6 - ray * 2.4) / uStar.y);
  c += uStarHue * crown * (.35 + 1.2 * ray) * uStar.y * smoothstep(6., 2., r);
  if (r < 1.) { float z = sqrt(1. - r * r); vec3 n = vec3(q, z); float cells = noise(n * 6.5 + vec3(t, 0, t)) * .55 + noise(n * 17. - vec3(0, t * 2., t)) * .45; c = mix(c, mix(uStarHue, uStarHot, clamp(smoothstep(.3, .8, cells) * .7 + z * .4, 0., 1.)) * (1.8 + z) * uStar.y, smoothstep(1., .96, r)); }
  return c;
}
vec3 heaven(vec3 d) {
  float bent = noise(d * 2.3 + 4.) * 1.9, veil = smoothstep(.36, .8, noise(d * vec3(2.6, 4.4, 2.6) + bent) * .58 + noise(d * vec3(6.3, 9., 6.3) + bent) * .28 + noise(d * 17. + bent) * .14);
  vec3 a = abs(d); vec2 p = a.x > a.y && a.x > a.z ? d.yz / a.x + 7. * sign(d.x) : a.y > a.z ? d.zx / a.y + 19. * sign(d.y) : d.xy / a.z + 31. * sign(d.z);
  vec3 c = uSpace * 1.4 + uCloud * (veil * 1.5 + .1) + mix(uCloud, uEmber, .4) * veil * veil * veil * .7 + uCloud * exp(-abs(d.y + .03) * 8.) * 1.1;
  c += vec3(.8, .88, 1.) * (starry(p * 118.) + starry(p * 57. + 9.) * 1.6) * (1. - veil * .7) * 1.2;
  c = globe(globe(c, d, uWorlds[1], .075, uHues[2], uHues[3], 0.), d, uWorlds[0], .2, uHues[0], uHues[1], uRinged);
  return sunny(c, d);
}
/** Clouds far below the land; one sees past it how fast the camera moves. */
vec3 abyss(vec3 c, vec3 d) {
  if (d.y > -.015) return c;
  #ifndef DIRECT
  for (int k = 1; k >= 0; k--) {
  #else
  int k = 0; {
  #endif
    float deep = k == 0 ? -46. : -120., t = (deep - uEye.y) / d.y; vec2 p = (uEye.xz + d.xz * t) * (k == 0 ? .016 : .008) + vec2(uTime * .006, k == 0 ? 3. : 40.); float s = fbm2(p + fbm2(p * 2.1 + uTime * .004) * .8);
    float thick = smoothstep(.42, .74, s) * exp(-t * .0016) * (k == 0 ? .62 : .8); vec3 body = uCloud * (.55 + 2.3 * smoothstep(.45, .85, s)) + uEmber * .1 * smoothstep(.62, .85, s);
    c = mix(c, body, thick);
  }
  return c;
}
`
const SKY_VERTEX = COMMON + 'in vec3 position; uniform mat4 viewProjection; out vec3 vWay; void main() { vWay = position; vec4 p = viewProjection * vec4(uEye + position, 1.); gl_Position = p.xyww * vec4(1, 1, .99999, 1); }'
const SKY = COMMON + HEAVEN + 'in vec3 vWay; layout(location = 0) out vec4 outColor; void main() { vec3 d = normalize(vWay), c = abyss(heaven(d), d);\n#ifdef DIRECT\nc = pow(clamp(c * 1.3, 0., 1.), vec3(1. / 2.2));\n#endif\noutColor = vec4(c, 1.); }'

const GROUND_VERTEX = COMMON + 'in vec3 position; uniform mat4 viewProjection; out vec3 vWorld; void main() { vWorld = position; gl_Position = viewProjection * vec4(position, 1.); }'
const GROUND = LIGHT + /* glsl */`
in vec3 vWorld; uniform sampler2D uMask, uPlates, uTilts, uScars; uniform vec3 uDark, uBase, uLight, uDust, uEmber; uniform vec4 uLand;
void main() {
  vec2 p = vWorld.xz; vec4 m = texture(uMask, (p + ${EDGE}.) / vec2(${MW}., ${MH}.)), d = texture(uPlates, p / uLand.x), e = texture(uPlates, p.yx / 6.1 + .37), g = texture(uPlates, p / 2.3 + .11), scar = texture(uScars, p / vec2(${W}., ${H}.));
  if (p.x < 0. || p.y < 0. || p.x > ${W}. || p.y > ${H}.) scar = vec4(0, 0, .5, 0);
  float worn = m.g, gap = d.g + (e.b - .5) * .05, crack = smoothstep(.1, .015, gap), tone = m.r * .62 + .12 + (d.r - .5) * .3 * (1. - worn * .7) + (e.b - .5) * .26 + (g.b - .5) * .12;
  vec3 c = mix(real(uDark), real(uBase), smoothstep(.08, .5, tone)); c = mix(c, real(uLight), smoothstep(.5, 1., tone)); c = mix(c, real(uDust) * (.5 + .55 * e.b), worn * .55); c += real(uDust) * d.a * .1;
  c *= 1. - crack * .7 * (1. - worn * .85);
  if (uLand.z > .5) { float band = smoothstep(.62, .64, m.a) * smoothstep(.80, .78, m.a) * (1. - worn * .8); c = mix(c, mix(vec3(.012), vec3(.62, .36, .03), step(.5, fract((p.x + p.y) * .36))) * (.55 + .7 * e.b), band * .72); }
  // ---- what the battle has left: soot, slime, craters
  float bowl = (scar.b - .5) * 2.; c *= 1. - scar.r * .86; c = mix(c, vec3(.1, .2, .02) * (.6 + e.b), scar.g * .8);
  // ---- small hills, plates, craters: how the ground tilts
  vec2 ms = 1. / vec2(${MW}., ${MH}.), mp = (p + ${EDGE}.) * ms, ss = 1. / vec2(${W}., ${H}.); float w = .42;
  vec2 lean = vec2(texture(uMask, mp + vec2(w, 0) * ms).r - texture(uMask, mp - vec2(w, 0) * ms).r, texture(uMask, mp + vec2(0, w) * ms).r - texture(uMask, mp - vec2(0, w) * ms).r) * 5.2 / (2. * w);
  lean += (texture(uTilts, p / uLand.x).rg - .5) * 2. * (1. - worn * .6);
  if (scar.a > .01) lean += vec2(texture(uScars, (p + vec2(.16, 0)) * ss).b - texture(uScars, (p - vec2(.16, 0)) * ss).b, texture(uScars, (p + vec2(0, .16)) * ss).b - texture(uScars, (p - vec2(0, .16)) * ss).b) * 3.4;
  vec3 up = vec3(0, 1, 0), n = normalize(vec3(-lean.x, 1., -lean.y));
  float gloss = uLand.y * (.55 + .6 * e.b) * (1. - worn * .7) * (1. - scar.r * .7) + scar.g * .7, shade = shaded(vWorld, up), v0 = m.b;
  vec3 v = normalize(uEye - vWorld); float open = .66 + .34 * smoothstep(.1, .4, tone) - max(0., -bowl) * .3;
  vec3 l = lit(c, n, v, vWorld, open, min(.95, gloss), uLand.z * .35, shade);
  l += real(uEmber) * v0 * smoothstep(.12, 0., gap) * (1.5 + .9 * sin(uTime * .9 + p.x * .31 + p.y * .23)) * (1. - scar.r * .6);
  outColor = vec4(finished(hazy(l, vWorld)), 1.);
}`
const WALL = LIGHT + /* glsl */`
in vec3 vWorld; uniform vec3 uDark, uBase, uLight, uDust, uEmber; uniform vec4 uLand;
void main() {
  vec3 p = vWorld, v = normalize(uEye - p), n = normalize(cross(dFdx(p), dFdy(p))); if (dot(n, v) < 0.) n = -n;
  float bend = noise(p * .35) * 2.4, strata = noise(vec3(p.x * .07, p.y * .85 + bend, p.z * .07)), fine = noise(p * 2.6), deep = clamp(-p.y / 26., 0., 1.);
  vec3 c = mix(real(uDark) * .8, real(uBase), smoothstep(.2, .75, strata * .7 + fine * .4)); c = mix(c, real(uLight), smoothstep(.62, .9, strata) * .5); c = mix(c, real(uDust), smoothstep(-.9, -.05, p.y) * .4);
  vec3 glow = vec3(0);
  if (uLand.z > .5) { vec2 q = vec2(p.x + p.z, p.y); float seam = min(abs(fract(q.y * .42) - .5), abs(fract(q.x * .16 + floor(q.y * .42) * .5) - .5) * 2.4); c *= .75 + .25 * smoothstep(.0, .05, abs(seam - .46)); vec2 cell = floor(vec2(q.x * .7, q.y * 1.26)); vec2 f = fract(vec2(q.x * .7, q.y * 1.26)); c = mix(c, real(uBase) * (.8 + .4 * hash2(floor(vec2(q.x * .16 + floor(q.y * .42) * .5, q.y * .42)))), .65); glow = real(uEmber) * step(.86, hash2(cell)) * step(.25, f.x) * step(f.x, .75) * step(.4, f.y) * step(f.y, .66) * 2.6 * step(p.y, -1.); }
  else { float vein = abs(noise(p * vec3(.42, .26, .42) + 9.) + fine * .12 - .56); glow = real(uEmber) * (smoothstep(.045, .008, vein) * 1.8 + smoothstep(.16, .02, vein) * .16) * smoothstep(.0, .12, deep) * smoothstep(.85, .3, deep) * (.75 + .25 * sin(uTime * .8 + p.x * .2)); n = normalize(n + (vec3(fine, noise(p * 2.6 + 4.), noise(p * 2.6 + 8.)) - .5) * .7); }
  vec3 l = lit(c, n, v, p, .3 + .7 * smoothstep(-9., 0., p.y), .1 + uLand.y * .4, uLand.z * .4, shaded(p, n));
  outColor = vec4(finished(hazy(l + glow, p)), 1.);
}`

// ---- marks that stay --------------------------------------------------------------------------------------
export const SOOT = 0, CRATER = 1, SLIME = 2, GOUGE = 3, SCALD = 4
const STAMPS = 256
const STAMP_VERTEX = COMMON + `in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; out vec2 vP; flat out vec4 vMark;
void main() { vP = position.xy; vMark = world1; float c = cos(world0.w), s = sin(world0.w); vec2 q = position.xy * vec2(world0.z, world0.z * world1.z); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + world0.xy; gl_Position = vec4(q / vec2(${W}., ${H}.) * 2. - 1., 0., 1.); }`
const STAMP = COMMON + `in vec2 vP; flat in vec4 vMark; layout(location = 0) out vec4 outColor;
void main() {
  float kind = vMark.x, strong = vMark.y, seed = vMark.w, r = length(vP), n = noise2(vP * 3. + seed) * .6 + noise2(vP * 8. - seed) * .4, a = 0.; vec3 c = vec3(0, 0, .5);
  if (kind < .5) { float ray = noise2(vec2(atan(vP.y, vP.x) * 4. + seed, seed)); a = smoothstep(1., .15, r + (n - .5) * .5 + (ray - .5) * .45); c = vec3(1, 0, .5); }
  else if (kind < 1.5) { float bowl = smoothstep(.66, .2, r + (n - .5) * .16), rim = smoothstep(.2, 0., abs(r - .68 + (n - .5) * .12)); a = max(bowl, max(rim * .8, smoothstep(1., .55, r + (n - .5) * .4) * .55)); c = vec3(.45 + bowl * .5 - rim * .3, 0, .5 - bowl * .42 + rim * .4); }
  else if (kind < 2.5) { float drops = smoothstep(.62, .7, noise2(vP * 6. + seed * 3.)) * smoothstep(1., .5, r); a = max(smoothstep(.75, .5, r + (n - .5) * .8), drops * .8); c = vec3(.15, 1, .47); }
  else if (kind < 3.5) { a = smoothstep(1., .3, abs(vP.y) + (n - .5) * .5) * smoothstep(1., .8, abs(vP.x)); c = vec3(.75, 0, .22); }
  else { a = smoothstep(.95, .5, r + (n - .5) * .5); c = vec3(.7, .0, .5); }
  outColor = vec4(c, a * strong);
}`
class Scars {
  readonly target: RenderTargetTexture
  private readonly mesh: Mesh; private readonly data = new Float32Array(STAMPS * 16); private many = 0; private fresh = true
  constructor(scene: Scene, light: Light) {
    const size = light.quality > 1 ? 10 : light.quality ? 7 : 5, target = this.target = new RenderTargetTexture('scars', { width: W * size, height: H * size }, scene, { generateMipMaps: false, generateDepthBuffer: false, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, type: Constants.TEXTURETYPE_UNSIGNED_BYTE })
    target.wrapU = target.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    const mesh = this.mesh = new Mesh('stamps', scene), material = light.material(scene, 'stamps', STAMP_VERTEX, STAMP, { blend: true, both: true, lit: false })
    mesh.setVerticesBuffer(new VertexBuffer(scene.getEngine(), new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 'position', false, undefined, 3)); mesh.setIndices([0, 1, 2, 0, 2, 3], 4)
    material.disableDepthWrite = true; material.depthFunction = Constants.ALWAYS; mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.layerMask = 0x10000000
    lasting(mesh, () => ({ matrix: this.data })); mesh.thinInstanceCount = 0
    target.renderList = [mesh]; target.refreshRate = 0; target.noPrePassRenderer = true
    // Whatever is there stays there: the picture is wiped once and never again.
    target.onClearObservable.add(engine => { if (this.fresh) { engine.clear(new Color4(0, 0, .5, 0), true, false, false); this.fresh = false } })
    scene.customRenderTargets.push(target)
    // A graphics context that has been lost comes back with an empty picture.
    scene.getEngine().onContextRestoredObservable.add(() => { this.fresh = true })
  }
  add(kind: number, x: number, y: number, r: number, strength: number, turn = Math.random() * 6.283, narrow = 1) { if (this.many < STAMPS) this.data.set([x, y, r, turn, kind, strength, narrow, Math.random() * 90], this.many++ * 16) }
  flush() {
    if (!this.many && !this.fresh) return
    // The shader has to be there, or the first marks would be lost.
    if (!this.mesh.material!.isReady(this.mesh, true)) return
    this.mesh.thinInstanceCount = this.many; if (this.many) this.mesh.thinInstancePartialBufferUpdate('matrix', this.many, 0)
    this.many = 0; this.target.resetRefreshCounter()
  }
  renew() { this.fresh = true; this.many = 0 }
}

// ---- scenery -------------------------------------------------------------------------------------------------
/** Rocks where nobody can walk, things to look at along the brink, and whatever drifts in the chasms. */
function furnish(field: Field, land: Land, brink: (x: number, y: number) => number, seed: number, kit: Kit, sky: SkyId | undefined, still: Solids, adrift: { model: string; x: number; y: number; z: number; size: number; turn: number; seed: number }[]) {
  const left = sky && LEFT[sky], random = seeded(seed + 77), put = (m: string, x: number, y: number, s: number, r = random() * 6.283, high = 0) => { if (kit.has(m)) still.put(m, 9, stand({ x, z: y, y: high, size: s, turn: r })) }, pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  for (const { way, r } of field.ridges) for (let k = 1; k < way.length; k++) {
    const [ax, ay] = way[k - 1], [bx, by] = way[k], turn = Math.atan2(by - ay, bx - ax) + Math.PI / 2, n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2.5))
    for (let i = k > 1 ? 1 : 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t
      put(land.wall, x + (random() - .5) * .5, y + (random() - .5) * .5, r * (.5 + random() * .16), turn + (random() < .5 ? Math.PI : 0) + (random() - .5) * .45, -.15)
      if (random() < .5) { const [m, s] = pick(land.peaks); put(m, x + (random() - .5) * r, y + (random() - .5) * r, s * (.55 + random() * .35)) }
    }
  }
  for (const { x, y, r } of field.rocks) for (let k = 0; k < Math.ceil(r * 2); k++) { const a = random() * 6.283, d = r * .62; put(k % 2 ? land.loose : land.edges[0][0], x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.34 + random() * .2)) }
  const taken: Point[] = [], free = (x: number, y: number, room: number) => taken.every(([tx, ty]) => Math.hypot(tx - x, ty - y) > room) && !!taken.push([x, y])
  for (let k = 0, n = 0; k < 9000 && n < 230; k++) {
    const x = random() * (W + 16) - 8, y = random() * (H + 16) - 8, out = brink(x, y)
    if (out < -1.5 || out > -.55 || field.shore(x, y) < -1.2) continue
    const place = field.spots.find(s => Math.hypot(s.x - x, s.y - y) < 17)
    if (!free(x, y, place ? 2.6 : 3.6)) continue
    const [m, s] = pick(place ? AROUND[place.kind] : left && random() < .5 ? left.edges : land.edges)
    put(m, x, y, s * (.62 + random() * .5)); n++
  }
  // ---- lamps along the trails, one side after the other
  for (const line of field.trails) for (let k = 3; k < line.length - 3; k += 7) {
    const [ax, ay] = line[k - 1], [bx, by] = line[k + 1], d = Math.hypot(bx - ax, by - ay) || 1, side = k / 7 & 1 ? 1 : -1
    for (let off = 2.5; off < 9; off += .4) {
      const x = line[k][0] - (by - ay) / d * off * side, y = line[k][1] + (bx - ax) / d * off * side
      if (x < 0 || y < 0 || x >= W || y >= H || field.open[(y | 0) * W + (x | 0)]) break
      if (field.shore(x, y) < -1.05) continue
      if (brink(x, y) < -.4 && free(x, y, 6)) put(land.lamp[0], x, y, land.lamp[1])
      break
    }
  }
  // ---- loose pieces of land, near and far
  for (let k = 0, n = 0; k < 5000 && n < 120; k++) {
    const wide = n < 70 ? 26 : 130, x = random() * (W + wide * 2) - wide, y = random() * (H + wide * 2) - wide, [m, s] = pick(left && random() < .6 ? left.adrift : land.adrift), size = s * (.6 + random() ** 2 * 1.8) * (n < 70 ? 1 : 2.4), room = size * 1.7 + 1.4
    const out = x < -EDGE || y < -EDGE || x > W + EDGE || y > H + EDGE ? 30 : field.shore(x, y)
    if (out < room || !kit.has(m) || !free(x, y, room * 1.5)) continue
    adrift.push({ model: m, x, y: y, z: -(1.5 + random() * (n < 70 ? 11 : 30)), size, turn: random() * 6.283, seed: random() }); n++
  }
}

/** Suns one can see: how wide, how bright, and their colours, the hottest first. */
const SUNS: Partial<Record<SkyId, readonly [wide: number, hot: string, hue: string]>> = { flare: [.11, '#fff0b0', '#ff8418'], nova: [.24, '#ff9f5a', '#d0220e'] }
export class Ground {
  readonly land: Land; readonly scars: Scars
  /** What flies up where something hits the ground, as one number. */
  readonly dirt: number
  private readonly adrift: { model: string; x: number; y: number; z: number; size: number; turn: number; seed: number }[] = []
  private readonly sky: ShaderMaterial; private readonly star = new Vector4(.05, 1, 0, 0)
  constructor(scene: Scene, light: Light, readonly field: Field, kit: Kit, solids: Solids, seed: number, sky?: SkyId) {
    const land = this.land = LANDS[field.theme], rough = noiseField(seed + 3), brink = (x: number, y: number) => field.shore(x, y) + (rough(x * .5, y * .5 + 3) - .5) * 1.5, engine = scene.getEngine()
    light.mood(land.mood); this.dirt = parseInt(land.dust.slice(1), 16)
    const tiles = tile(!!land.deck), mask = new RawTexture(survey(field, land, brink, seed), MW * MAP, MH * MAP, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE), sheet = (data: Uint8Array) => { const t = new RawTexture(data, 512, 512, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = light.quality > 1 ? 8 : 2; return t }
    mask.wrapU = mask.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; mask.anisotropicFilteringLevel = 4
    this.scars = new Scars(scene, light)
    const hue = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255) }, names = ['uDark', 'uBase', 'uLight', 'uDust', 'uEmber', 'uLand']
    const paint = (name: string, fragment: string, samplers: string[]) => { const m = light.material(scene, name, GROUND_VERTEX, fragment, { uniforms: names, samplers }); m.setVector3('uDark', hue(land.dark)).setVector3('uBase', hue(land.base)).setVector3('uLight', hue(land.light)).setVector3('uDust', hue(land.dust)).setVector3('uEmber', hue(land.ember)).setVector4('uLand', new Vector4(land.plates, land.gloss, land.deck ? 1 : 0, 0)); return m }
    const ground = paint('ground', GROUND, ['uMask', 'uPlates', 'uTilts', 'uScars']), wall = paint('cliffs', WALL, [])
    ground.setTexture('uMask', mask).setTexture('uPlates', sheet(tiles)).setTexture('uTilts', sheet(tilts(tiles, !!land.deck, land.plates))).setTexture('uScars', this.scars.target); wall.backFaceCulling = false
    const cut = carve(brink, seed), add = (name: string, position: number[], index: number[], material: ShaderMaterial) => { const mesh = new Mesh(name, scene); mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(position), 'position', false, undefined, 3)); mesh.setIndices(new Uint32Array(index), position.length / 3); mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.freezeWorldMatrix(); return mesh }
    add('ground', cut.top, cut.topIndex, ground); add('cliffs', cut.wall, cut.wallIndex, wall)
    // ---- the sky
    const [[ax, ay], [bx, by]] = field.cores, to = Math.atan2(by - ay, bx - ax), at = (turn: number, up: number) => [Math.cos(to + turn) * Math.cos(up), Math.sin(up), Math.sin(to + turn) * Math.cos(up)]
    const heaven = this.sky = light.material(scene, 'sky', SKY_VERTEX, SKY, { uniforms: ['uSpace', 'uCloud', 'uEmber', 'uWorlds', 'uHues', 'uStar', 'uStarHot', 'uStarHue', 'uRinged'], both: true, lit: false }), sun = sky && SUNS[sky]
    if (sun) this.star.x = sun[0]
    heaven.setVector3('uSpace', colorOf(land.space)).setVector3('uCloud', colorOf(land.cloud)).setVector3('uEmber', colorOf(land.ember)).setArray3('uWorlds', [...at(.42, .1), ...at(-.5, .3)]).setArray3('uHues', land.worlds.flatMap(hex => colorOf(hex).asArray())).setVector4('uStar', this.star).setVector3('uStarHot', colorOf(sun ? sun[1] : '#ffffff')).setVector3('uStarHue', colorOf(sun ? sun[2] : land.mood.sun)).setFloat('uRinged', land.ringed ? 1 : 0)
    heaven.disableDepthWrite = true
    const s = 500, box = [-s, -s, -s, s, -s, -s, s, s, -s, -s, s, -s, -s, -s, s, s, -s, s, s, s, s, -s, s, s], dome = add('sky', box, [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0], heaven); dome.alphaIndex = -1
    solids.begin(); furnish(field, land, brink, seed, kit, sky, solids, this.adrift); solids.end()
    light.air.set(70, .0042, 46, 1)
  }
  /** How bright a sun one can see burns, 1 on a quiet day. */
  blaze(power: number) { this.star.y = power }
  /** Moves what floats about; the solids of everything that changes have been begun already. */
  drift(solids: Solids, time: number) { for (const o of this.adrift) solids.put(o.model, 9, stand({ x: o.x, z: o.y, y: o.z + Math.sin(time * .22 + o.seed * 40) * .7, size: o.size, turn: o.turn + time * (o.seed - .5) * .05, seed: o.seed })) }
  tick() { this.scars.flush() }
  dispose() { this.sky.dispose() }
}
