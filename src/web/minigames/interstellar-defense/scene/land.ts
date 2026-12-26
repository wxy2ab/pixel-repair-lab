// The land: a broken piece of the ring that floats in space. Its brink is cut out of the same numbers the rules use, so whoever is
// pushed over the edge falls past real cliffs. Under everything drift clouds, above it hang two worlds.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { noiseField, seeded } from '../../star-claw/dice'
import { EDGE } from '../../star-claw/terrain'
import { distanceToSegment, H, W, type Field, type Point, type Theme } from '../maps'
import type { SiteKind, SkyId } from '../types'
import { carve, CRAG, CRAG_UNIFORMS, CRAG_VERTEX, type Island } from './crag'
import type { Kit } from './kit'
import { lasting } from './layer'
import { heavenly, HEAVEN_UNIFORMS, SKY, SKY_VERTEX, type Sun } from './heaven'
import { colorOf, COMMON, GLARING, type Light, type Mood } from './shade'
import { closeTile, LANDED, lieOf, plateTile, REACH, SOIL, SOIL_SAMPLERS, SOIL_UNIFORMS, TILE, type Resting } from './soil'
import { stand, type Solids, type Stand } from './solid'

type Prop = readonly [model: string, size: number]
export interface Land {
  dark: string; base: string; light: string; dust: string; ember: string
  /** What lies loose on the ground, ash or sand or snow, and the small things in it: cinders, shells, frost, leaves, bare steel. */
  cover: string; bits: string
  /** Metres one tile of plates covers, how wet or icy the ground shines, and whether it is a deck made of metal. */
  plates: number; gloss: number; deck?: true
  space: string; cloud: string
  mood: Mood
  peaks: readonly Prop[]; edges: readonly Prop[]; adrift: readonly Prop[]; wall: string; loose: string; lamp: Prop
  worlds: readonly [string, string, string, string]; ringed: boolean
}
export const LANDS: Record<Theme, Land> = {
  rift: { dark: '#1d1a30', base: '#3d385f', light: '#6a6191', dust: '#9c8a9c', ember: '#ff7a30', cover: '#8d7f93', bits: '#6a5560', plates: 17, gloss: .22, space: '#05050f', cloud: '#3a1f55',
    mood: { sun: '#ffe2c8', sky: '#a9b2ff', ground: '#5a4468', haze: '#23163c', way: [-.52, .72, .46] },
    peaks: [['spire', 1], ['spire', .8]], edges: [['boulder', 1.3], ['spire', .7], ['crater', 1], ['wreckage', 1.1], ['ribs', 1.1], ['boulder', .9]], adrift: [['boulder', 1.6], ['boulder', 1], ['spire', .8]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#ffb27a', '#5a1f3a', '#9fb4ff', '#1d2450'], ringed: true },
  reef: { dark: '#0d2a33', base: '#1f545c', light: '#439092', dust: '#86b5a5', ember: '#3dffcf', cover: '#8fb3a2', bits: '#d3d6bd', plates: 23, gloss: .5, space: '#030b14', cloud: '#0f4a5e',
    mood: { sun: '#f4fff0', sky: '#9fe4ff', ground: '#2c5e66', haze: '#0b2f42', way: [-.4, .76, .5] },
    peaks: [['crystal', 1], ['crystal', .75]], edges: [['crystals', 1.3], ['coral', 1.3], ['crystal', .7], ['ribs', 1.1], ['boulder', 1], ['coral', 1]], adrift: [['boulder', 1.4], ['crystal', .9], ['crystals', 1.2]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#7fe8d8', '#0c3a5c', '#e8d6ff', '#33285c'], ringed: false },
  dune: { dark: '#2a1d22', base: '#61483d', light: '#9a7658', dust: '#d1a87c', ember: '#c58bff', cover: '#c79c6c', bits: '#8a6853', plates: 29, gloss: .12, space: '#080510', cloud: '#5a2438',
    mood: { sun: '#ffd8a4', sky: '#ffd2b8', ground: '#5c4356', haze: '#3d1a2c', way: [-.62, .58, .4], strength: 1.05 },
    peaks: [['spire', .9], ['boulder', 1.2]], edges: [['ribs', 1.4], ['boulder', 1.2], ['spire', .6], ['ribs', 1], ['wreckage', 1.2], ['boulder', .8]], adrift: [['boulder', 1.7], ['spire', .9], ['ribs', 1.2]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#e7b98a', '#4a1d3e', '#ff9d8a', '#3a1020'], ringed: true },
  ice: { dark: '#2c414c', base: '#7b98a3', light: '#c0d8de', dust: '#e6f0f1', ember: '#6fe3ff', cover: '#f1f6f6', bits: '#f6fafa', plates: 34, gloss: .72, space: '#020818', cloud: '#0f5a58',
    mood: { sun: '#fdf9f2', sky: '#cfe6f2', ground: '#5f7884', haze: '#0d3a4e', way: [-.5, .66, .56], strength: .95 },
    peaks: [['icicle', 1], ['icicle', .75]], edges: [['glacier', 1.2], ['icicle', .75], ['frozen', 1.1], ['glacier', .9], ['wreckage', 1], ['icicle', .55]], adrift: [['glacier', 1.7], ['icicle', .9], ['glacier', 1]], wall: 'icewall', loose: 'glacier', lamp: ['icicle', .42],
    worlds: ['#cfe9ff', '#1b3a6b', '#ffd9a8', '#5c2f3a'], ringed: true },
  grove: { dark: '#141f18', base: '#3a542e', light: '#709450', dust: '#ad9b6a', ember: '#d58fbf', cover: '#7d6846', bits: '#c08a44', plates: 21, gloss: .16, space: '#070612', cloud: '#3c1f5e',
    mood: { sun: '#fff0cc', sky: '#cdeabc', ground: '#46526c', haze: '#21153a', way: [-.46, .7, .52] },
    peaks: [['shrooms', 1.2], ['shroom', .62]], edges: [['shroom', 1], ['fern', 1.1], ['shrooms', 1.3], ['fern', .85], ['shroom', .7], ['boulder', 1]], adrift: [['boulder', 1.5], ['shroom', .7], ['shrooms', 1.3]], wall: 'roots', loose: 'boulder', lamp: ['shrooms', .8],
    worlds: ['#b6f0a0', '#1c4a3a', '#ffb0e0', '#4a1f4e'], ringed: false },
  port: { dark: '#191d26', base: '#535d6b', light: '#8c98a9', dust: '#a29b90', ember: '#ffb43a', cover: '#9a9184', bits: '#c3cad2', plates: 30, gloss: .55, deck: true, space: '#04060d', cloud: '#1f3558',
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
function* survey(field: Field, land: Land, brink: (x: number, y: number) => number, seed: number): Generator<void, { data: Uint8Array; heights: Float32Array }> {
  const wide = MW + 1, high = MH + 1, worn = new Float32Array(wide * high), lit = new Float32Array(wide * high), random = seeded(seed + 5), noise = noiseField(seed + 9)
  const along = (into: Float32Array, line: readonly Point[], reach: number, shade: (d: number) => number) => {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k], cell = (v: number, most: number) => Math.max(0, Math.min(most - 1, Math.round(v) + EDGE))
      for (let j = cell(Math.min(a[1], b[1]) - reach, high); j <= cell(Math.max(a[1], b[1]) + reach, high); j++) for (let i = cell(Math.min(a[0], b[0]) - reach, wide); i <= cell(Math.max(a[0], b[0]) + reach, wide); i++) { const d = distanceToSegment(i - EDGE, j - EDGE, a, b), at = j * wide + i; if (d < reach) into[at] = Math.max(into[at], shade(d)) }
    }
  }
  // Where thousands march, the rock is ground to dust.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; if (field.rock[c]) continue; const half = field.half[field.road[c]] ?? 14, off = Math.abs(field.aside[c]) / half; worn[(y + EDGE) * wide + x + EDGE] = Math.max(0, 1 - off * off * .8) * (field.way[c] > .02 && field.way[c] < .98 ? .85 : .5) }
  for (const line of field.trails) { along(worn, line, 4.6, d => (1 - d / 4.6) * .8); yield }
  for (const { way, r } of field.ridges) { along(lit, way, r + 2.2, d => Math.max(0, 1 - Math.abs(d - r) / 2.2) * .8); yield }
  const sampler = (from: Float32Array) => (x: number, y: number) => { const u = Math.max(0, Math.min(wide - 1.001, x + EDGE)), v = Math.max(0, Math.min(high - 1.001, y + EDGE)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * wide + i; return (from[k] * (1 - fx) + from[k + 1] * fx) * (1 - fy) + (from[k + wide] * (1 - fx) + from[k + wide + 1] * fx) * fy }
  const wear = sampler(worn), glow = sampler(lit), w = MW * MAP, h = MH * MAP, data = new Uint8Array(w * h * 4), heights = new Float32Array(w * h), soft = (v: number) => land.deck ? .5 + (v - .5) * .3 : v, bowls: { x: number; y: number; r: number; hot: number }[] = []
  for (let k = 0; k < (land.deck ? 36 : 90); k++) { const r = (k < 9 ? 3.5 + random() * 3 : .8 + random() * 2.4) * (land.deck ? .7 : 1), x = -4 + random() * (W + 8), y = -4 + random() * (H + 8); if (brink(x, y) < -r) bowls.push({ x, y, r, hot: field.theme === 'rift' && random() < .45 ? .5 + random() * .5 : 0 }) }
  const swell = (j: number) => { for (let i = 0; i < w; i++) { const x = i / MAP - EDGE, y = j / MAP - EDGE; heights[j * w + i] = soft(noise(x * .06, y * .06)) * 1.5 + soft(noise(x * .17 + 9, y * .17)) * .7 + noise(x * .45, y * .45 + 5) * .26 } }
  for (let j = 0; j < h; j++) { swell(j); if (j % 32 === 31) yield }
  for (const { x, y, r } of bowls) for (let j = Math.max(0, Math.floor((y - r * 1.7 + EDGE) * MAP)); j <= Math.min(h - 1, Math.ceil((y + r * 1.7 + EDGE) * MAP)); j++) for (let i = Math.max(0, Math.floor((x - r * 1.7 + EDGE) * MAP)); i <= Math.min(w - 1, Math.ceil((x + r * 1.7 + EDGE) * MAP)); i++) { const d = Math.hypot(i / MAP - EDGE - x, j / MAP - EDGE - y) / r; if (d < 1.7) heights[j * w + i] += (d < 1 ? (d * d - 1) * .55 : 0) * Math.min(1.4, r * .5) + Math.exp(-((d - 1.05) ** 2) * 26) * .3 * Math.min(1.3, r * .5) }
  const byte = (v: number) => Math.max(0, Math.min(1, v)) * 255
  const row = (j: number) => { for (let i = 0; i < w; i++) {
    const k = j * w + i, x = i / MAP - EDGE, y = j / MAP - EDGE, out = brink(x, y)
    let trod = wear(x, y)
    for (const [cx, cy] of field.cores) trod = Math.max(trod, smooth(13, 6, Math.hypot(x - cx, y - cy)) * .85)
    for (const s of field.spots) trod = Math.max(trod, smooth(8.5, 4, Math.hypot(x - s.x, y - s.y)) * .75)
    trod *= (.45 + .75 * noise(x * .32 + 40, y * .32)) * (land.deck ? .55 : 1)
    let ember = Math.max(smooth(.62, .95, noise(x * .045 + 60, y * .045 + 20) * .75 + noise(x * .13, y * .13 + 70) * .4) * .8, glow(x, y))
    for (const bowl of bowls) if (bowl.hot && Math.abs(x - bowl.x) < bowl.r) ember = Math.max(ember, smooth(1, .2, Math.hypot(x - bowl.x, y - bowl.y) / bowl.r) * bowl.hot)
    ember = Math.max(ember, smooth(-5, 0, out) * .9) * (1 - trod * .8)
    data[k * 4] = byte(heights[k] * .34 + .06); data[k * 4 + 1] = byte(trod); data[k * 4 + 2] = byte(ember); data[k * 4 + 3] = byte(.5 - out * .1)
  } }
  yield; for (let j = 0; j < h; j++) { row(j); if (j % 8 === 7) yield }
  return { data, heights }
}
/** Where a model touches the ground: one spot for every piece of its foot, about a hand apart. */
function feetOf(kit: Kit, model: string): Pick<Resting, 'feet' | 'wide' | 'tall'> {
  const { position: p, index, tall } = kit.shape(model), seen = new Map<number, readonly [number, number]>(); let wide = 0
  for (let k = 0; k < index.length; k++) {
    const a = index[k] * 3, b = index[k % 3 === 2 ? k - 2 : k + 1] * 3; if (Math.min(p[a + 1], p[b + 1]) > .42) continue
    const n = Math.ceil(Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2]) / .24) + 1
    for (let i = 0; i < n; i++) { const t = i / n, x = p[a] + (p[b] - p[a]) * t, y = p[a + 1] + (p[b + 1] - p[a + 1]) * t, z = p[a + 2] + (p[b + 2] - p[a + 2]) * t; if (y > .42 || y < -.6) continue; const key = Math.round(x / .22) * 4096 + Math.round(z / .22); if (!seen.has(key)) { seen.set(key, [x, z]); wide = Math.max(wide, Math.hypot(x, z)) } }
  }
  return { feet: [...seen.values()], wide, tall }
}
const GROUND_VERTEX = COMMON + GLARING + 'in vec3 position; uniform mat4 viewProjection; out vec3 vWorld; void main() { vWorld = position; glared(position); gl_Position = viewProjection * vec4(position, 1.); }'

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

/** Where small islands hang: the further out they have drifted, the deeper and the larger they are. */
export function broken(field: Field, seed: number): Island[] {
  const random = seeded(seed + 907), found: Island[] = []
  for (let k = 0; k < 6000 && found.length < 15; k++) {
    const near = found.length < 8, room = near ? 34 : 84, x = random() * (W + room * 2) - room, y = random() * (H + room * 2) - room, r = near ? 3 + random() * 3.6 : 7.5 + random() * 8, beyond = Math.hypot(Math.max(0, -x, x - W), Math.max(0, -y, y - H))
    if ((beyond > EDGE - 1 ? beyond : field.shore(x, y)) < r + (near ? 4.5 : 16) || found.some(o => Math.hypot(o.x - x, o.y - y) < o.r + r + 7)) continue
    found.push({ x, y, r, high: near ? -4 - random() * 11 : -18 - random() * 24 })
  }
  return found
}

// ---- scenery -------------------------------------------------------------------------------------------------
/** Something that drifts in the chasms: how high, how it was turned at first, and a number of its own. */
interface Adrift { model: string; z: number; turn: number; seed: number; at: Stand }
/** Rocks where nobody can walk, things to look at along the brink, and whatever drifts in the chasms. */
function* furnish(field: Field, land: Land, brink: (x: number, y: number) => number, seed: number, kit: Kit, sky: SkyId | undefined, still: Solids, placed: { model: string; x: number; y: number; size: number; turn: number }[], adrift: Adrift[], islands: readonly Island[]): Generator<void> {
  const left = sky && LEFT[sky], random = seeded(seed + 77), put = (m: string, x: number, y: number, s: number, r = random() * 6.283, high = 0) => { if (!kit.has(m)) return; still.put(m, 9, stand({ x, z: y, y: high, size: s, turn: r })); placed.push({ model: m, x, y, size: s, turn: r }) }, pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  for (const { way, r } of field.ridges) for (let k = 1; k < way.length; k++) {
    const [ax, ay] = way[k - 1], [bx, by] = way[k], turn = Math.atan2(by - ay, bx - ax) + Math.PI / 2, n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2.5))
    for (let i = k > 1 ? 1 : 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t
      put(land.wall, x + (random() - .5) * .5, y + (random() - .5) * .5, r * (.5 + random() * .16), turn + (random() < .5 ? Math.PI : 0) + (random() - .5) * .45, -.15)
      if (random() < .5) { const [m, s] = pick(land.peaks); put(m, x + (random() - .5) * r, y + (random() - .5) * r, s * (.55 + random() * .35)) }
      yield
    }
  }
  for (const { x, y, r } of field.rocks) for (let k = 0; k < Math.ceil(r * 2); k++) { const a = random() * 6.283, d = r * .62; put(k % 2 ? land.loose : land.edges[0][0], x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.34 + random() * .2)); yield }
  const taken: Point[] = [], free = (x: number, y: number, room: number) => taken.every(([tx, ty]) => Math.hypot(tx - x, ty - y) > room) && !!taken.push([x, y])
  for (let k = 0, n = 0; k < 9000 && n < 230; k++) {
    const x = random() * (W + 16) - 8, y = random() * (H + 16) - 8, out = brink(x, y)
    if (out < -1.5 || out > -.55 || field.shore(x, y) < -1.2) continue
    const place = field.spots.find(s => Math.hypot(s.x - x, s.y - y) < 17)
    if (!free(x, y, place ? 2.6 : 3.6)) continue
    const [m, s] = pick(place ? AROUND[place.kind] : left && random() < .5 ? left.edges : land.edges)
    put(m, x, y, s * (.62 + random() * .5)); n++; yield
  }
  // ---- lamps along the trails, one side after the other
  for (const line of field.trails) for (let k = 3; k < line.length - 3; k += 7) {
    const [ax, ay] = line[k - 1], [bx, by] = line[k + 1], d = Math.hypot(bx - ax, by - ay) || 1, side = k / 7 & 1 ? 1 : -1
    for (let off = 2.5; off < 9; off += .4) {
      const x = line[k][0] - (by - ay) / d * off * side, y = line[k][1] + (bx - ax) / d * off * side
      if (x < 0 || y < 0 || x >= W || y >= H || field.open[(y | 0) * W + (x | 0)]) break
      if (field.shore(x, y) < -1.05) continue
      if (brink(x, y) < -.4 && free(x, y, 6)) { put(land.lamp[0], x, y, land.lamp[1]); yield }
      break
    }
  }
  // ---- the small islands: a lamp on most of them, and something that grows or lies there
  for (const { x, y, high, r } of islands) {
    taken.push([x, y]); const lone = seeded(seed + Math.round(x * 7 + y * 13)), many = r < 6 ? 2 : 5
    for (let k = 0; k < many; k++) { const [m, s] = k || lone() < .3 ? land.edges[Math.floor(lone() * land.edges.length)] : land.lamp, a = lone() * 6.283, d = k ? r * (.25 + lone() * .3) : r * .1; if (kit.has(m)) still.put(m, 9, stand({ x: x + Math.cos(a) * d, z: y + Math.sin(a) * d, y: high - .1, size: s * (.55 + lone() * .4) * (r < 6 ? .8 : 1.35), turn: lone() * 6.283 })); yield }
  }
  // ---- loose pieces of land, near and far
  for (let k = 0, n = 0; k < 5000 && n < 120; k++) {
    const wide = n < 70 ? 26 : 130, x = random() * (W + wide * 2) - wide, y = random() * (H + wide * 2) - wide, [m, s] = pick(left && random() < .6 ? left.adrift : land.adrift), size = s * (.6 + random() ** 2 * 1.8) * (n < 70 ? 1 : 2.4), room = size * 1.7 + 1.4
    const out = x < -EDGE || y < -EDGE || x > W + EDGE || y > H + EDGE ? 30 : field.shore(x, y)
    if (out < room || !kit.has(m) || !free(x, y, room * 1.5)) continue
    const z = -(1.5 + random() * (n < 70 ? 11 : 30)), turn = random() * 6.283, seed = random(); adrift.push({ model: m, z, turn, seed, at: stand({ x, z: y, size, seed }) }); n++; yield
  }
}

/** Suns one can see: how wide, how bright, and their colours, the hottest first. */
const SUNS: Partial<Record<SkyId, Sun>> = { flare: [.11, '#fff0b0', '#ff8418'], nova: [.24, '#ff9f5a', '#d0220e'] }
export class Ground {
  readonly land: Land; scars!: Scars
  /** What flies up where something hits the ground, as one number. */
  readonly dirt: number
  private readonly adrift: Adrift[] = []
  /** Places along the brink with the way out, and stones that have broken off there: place, speed, size, a number of their own. */
  private lip: readonly number[] = []; private readonly crumbs: { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; seed: number; born: number }[] = []
  private readonly dice = seeded(77); private last = 0; private crumb = ''
  private sky?: ShaderMaterial; private readonly star = new Vector4(.05, 1, 0, 0)
  /** Only what costs next to nothing; `fill` makes the land itself. */
  constructor(private readonly scene: Scene, private readonly light: Light, readonly field: Field) { const land = this.land = LANDS[field.theme]; light.mood(land.mood); this.dirt = parseInt(land.dust.slice(1), 16) }
  /** Makes the land in small steps, so that the page can draw in between. */
  *fill(kit: Kit, solids: Solids, seed: number, sky?: SkyId): Generator<void> {
    const { scene, light, field, land } = this, rough = noiseField(seed + 3), brink = (x: number, y: number) => field.shore(x, y) + (rough(x * .5, y * .5 + 3) - .5) * 1.5, engine = scene.getEngine()
    // What stands there for good comes first: the ground is darker around it, and the wind has left something behind it.
    const placed: { model: string; x: number; y: number; size: number; turn: number }[] = [], known = new Map<string, ReturnType<typeof feetOf>>(), feet = (model: string) => { let own = known.get(model); if (!own) known.set(model, own = feetOf(kit, model)); return own }
    const islands = broken(field, seed); yield; solids.begin(); yield* furnish(field, land, brink, seed, kit, sky, solids, placed, this.adrift, islands); solids.end(); yield
    const { data, heights } = yield* survey(field, land, brink, seed), resting: Resting[] = []; for (const o of placed) { resting.push({ ...o, ...feet(o.model) }); yield }
    const lie = yield* lieOf(heights, MAP, resting)
    const map = (data: Uint8Array, wide: number, long: number) => { const t = new RawTexture(data, wide, long, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = light.quality ? 4 : 2; return t }, sheet = (data: Uint8Array) => { const t = new RawTexture(data, TILE, TILE, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = light.quality > 1 ? 8 : 2; return t }
    this.scars = new Scars(scene, light)
    const tones = (m: ShaderMaterial) => m.setVector3('uDark', colorOf(land.dark)).setVector3('uBase', colorOf(land.base)).setVector3('uLight', colorOf(land.light)).setVector3('uDust', colorOf(land.dust)).setVector3('uEmber', colorOf(land.ember)).setVector3('uCover', colorOf(land.cover)).setVector4('uLand', new Vector4(land.plates, land.gloss, land.deck ? 1 : 0, REACH))
    const ground = light.material(scene, 'ground', GROUND_VERTEX, SOIL, { uniforms: SOIL_UNIFORMS, samplers: SOIL_SAMPLERS, defines: ['LAND ' + LANDED[field.theme]] }), [wall, sunk] = [false, true].map(blend => { const m = tones(light.material(scene, blend ? 'feet of cliffs' : 'cliffs', CRAG_VERTEX, CRAG, { attributes: ['made'], uniforms: CRAG_UNIFORMS, defines: ['LAND ' + LANDED[field.theme], ...blend ? ['FADING'] : []], blend, both: true })); m.disableDepthWrite = false; m.forceDepthWrite = blend; return m })
    tones(ground).setVector3('uBits', colorOf(land.bits))
    yield; ground.setTexture('uMask', map(data, MW * MAP, MH * MAP)); yield; ground.setTexture('uLie', map(lie.data, lie.wide, lie.long)); yield
    const plates = yield* plateTile(field.theme, land.plates); ground.setTexture('uPlates', sheet(plates)); yield
    const close = yield* closeTile(field.theme); ground.setTexture('uClose', sheet(close)).setTexture('uScars', this.scars.target); yield
    const cut = yield* carve(brink, seed, field.theme, islands, !light.quality), corners = (what: string, size: number, numbers: number[]) => new VertexBuffer(engine, new Float32Array(numbers), what, false, undefined, size), add = (name: string, buffers: VertexBuffer[], many: number, index: number[], material: ShaderMaterial, order = 0) => { const mesh = new Mesh(name, scene); for (const buffer of buffers) mesh.setVerticesBuffer(buffer); mesh.setIndices(new Uint32Array(index), many); mesh.material = material; mesh.alphaIndex = order; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.freezeWorldMatrix(); return mesh }
    add('ground', [corners('position', 3, cut.top)], cut.top.length / 3, cut.topIndex, ground); yield; const rock = [corners('position', 3, cut.wall), corners('made', 4, cut.made)], many = cut.wall.length / 3
    add('cliffs', rock, many, cut.firm, wall); add('feet of cliffs', rock, many, cut.fading, sunk, -.25); yield; this.lip = cut.lip; this.crumb = [land.deck ? 'wreckage' : land.loose, 'boulder'].find(m => kit.has(m)) ?? land.loose
    // ---- the sky
    const [[ax, ay], [bx, by]] = field.cores, to = Math.atan2(by - ay, bx - ax), sun = sky && SUNS[sky]; if (sun) this.star.x = sun[0]
    const heaven = this.sky = heavenly(light.material(scene, 'sky', SKY_VERTEX, SKY, { uniforms: HEAVEN_UNIFORMS, both: true, lit: false }), land, to, this.star, sun)
    heaven.disableDepthWrite = true
    const s = 500, box = [-s, -s, -s, s, -s, -s, s, s, -s, -s, s, -s, -s, -s, s, s, -s, s, s, s, s, -s, s, s], dome = [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0]; add('sky', [corners('position', 3, box)], 8, dome, heaven, -1)
    light.air.set(70, .0042, 46, 1)
  }
  /** How bright a sun one can see burns, 1 on a quiet day. */
  blaze(power: number) { this.star.y = power }
  /** When the ground is hit hard, small things break off the brink nearby. */
  crumble(force: number, x: number, y: number) {
    const { lip, crumbs, dice } = this, reach = 6 + Math.min(1, force) * 26, many = Math.min(20, Math.round(force * 12 + dice())), places = lip.length / 4
    for (let k = 0, n = 0; k < many * 14 && n < many && crumbs.length < 70; k++) {
      const q = Math.floor(dice() * places) * 4, [ax, ay, nx, ny] = [lip[q], lip[q + 1], lip[q + 2], lip[q + 3]]; if (Math.hypot(ax - x, ay - y) > reach) continue
      const v = .5 + dice() * 1.6; crumbs.push({ x: ax + nx * .1, y: -.1, z: ay + ny * .1, vx: nx * v, vy: dice() * 1.5, vz: ny * v, size: .1 + dice() ** 3 * .28, seed: dice(), born: this.last + dice() * .5 }); n++
    }
  }
  /** Moves what floats about; the solids of everything that changes have been begun already. */
  drift(solids: Solids, time: number) {
    const { crumbs } = this, dt = Math.max(0, Math.min(.1, time - this.last)); this.last = time
    for (let k = crumbs.length - 1; k >= 0; k--) {
      const o = crumbs[k]; if (time < o.born) continue
      o.vy -= 6.5 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < -34) { crumbs[k] = crumbs[crumbs.length - 1]; crumbs.pop(); continue }
      solids.put(this.crumb, 9, stand({ x: o.x, z: o.z, y: o.y, size: o.size, turn: o.seed * 6.283 + (time - o.born) * (o.seed - .5) * 5, seed: o.seed }))
    }
    for (const { model, z, turn, seed, at } of this.adrift) { at.y = z + Math.sin(time * .22 + seed * 40) * .7; at.turn = turn + time * (seed - .5) * .05; solids.put(model, 9, at) } }
  tick() { this.scars.flush() }
  dispose() { this.sky?.dispose() }
}
