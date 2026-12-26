// The land under the armies: a broken slab of rock adrift in space, with chasms between its parts. Its surface is worked out
// per pixel from a small map of what the land is like (bright or dark, trodden, glowing, or gone) and a tile of cracked
// plates, so it stays sharp at any zoom. Whatever the battle leaves behind (soot, craters, slime, splinters) is burned into
// a layer of its own and stays.
import * as THREE from 'three'
import { noiseField, seeded } from './dice'
import { buildPaint, life, type Kit, type Mood, type Part } from './kit'
import { distanceToSegment, EDGE, H, smooth, W, type Field, type Point, type Theme } from './terrain'
import type { SiteKind, SkyId } from './types'

type RGB = readonly [number, number, number]
interface Land {
  dark: string; base: string; light: string; dust: string
  /** What glows in the cracks, and how the plates look. */
  ember: string; plates: number
  /** Deep space around it. */
  space: string; cloud: string
  sun: string; sunPower: number; day: string; night: string; dayPower: number
  peaks: readonly Prop[]; edges: readonly Prop[]
  /** What the walls beside the roads are built of, what lies in the middle of a road, and what lights the trails. */
  wall: string; loose: string; lamp: Prop
  /** What drifts in the chasms. */
  adrift: readonly Prop[]
  /** A deck of riveted panels instead of cracked rock, with warning stripes along its brink. */
  deck?: true
  /** The two worlds in its sky, each with a bright and a dark colour; the first one may have a ring. */
  worlds: readonly [string, string, string, string]; ringed: boolean
}
type Prop = readonly [model: string, scale: number]
export const LANDS: Record<Theme, Land> = {
  rift: { dark: '#1d1a30', base: '#38345a', light: '#5c5482', dust: '#8d7c92', ember: '#ff7a30', plates: 17, space: '#05050f', cloud: '#3a1f55',
    sun: '#ffe4cf', sunPower: 2.5, day: '#b4bcff', night: '#4a3a62', dayPower: 1.5,
    peaks: [['spire', 1], ['spire', .8]], edges: [['boulder', 1.3], ['spire', .7], ['crater', 1], ['wreckage', 1.1], ['ribs', 1.1], ['boulder', .9]], adrift: [['boulder', 1.6], ['boulder', 1], ['spire', .8]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#ffb27a', '#5a1f3a', '#9fb4ff', '#1d2450'], ringed: true },
  reef: { dark: '#0d2a33', base: '#1d4d55', light: '#3a7f80', dust: '#79a89a', ember: '#3dffcf', plates: 23, space: '#030b14', cloud: '#0f4a5e',
    sun: '#f2fff0', sunPower: 2.4, day: '#aef0ff', night: '#28505e', dayPower: 1.45,
    peaks: [['crystal', 1], ['crystal', .75]], edges: [['crystals', 1.3], ['coral', 1.3], ['crystal', .7], ['ribs', 1.1], ['boulder', 1], ['coral', 1]], adrift: [['boulder', 1.4], ['crystal', .9], ['crystals', 1.2]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#7fe8d8', '#0c3a5c', '#e8d6ff', '#33285c'], ringed: false },
  dune: { dark: '#2a1d22', base: '#574139', light: '#8a6a50', dust: '#c39c72', ember: '#c58bff', plates: 29, space: '#080510', cloud: '#5a2438',
    sun: '#ffdcb0', sunPower: 2.35, day: '#ffd9bd', night: '#4c3a52', dayPower: 1.35,
    peaks: [['spire', .9], ['boulder', 1.2]], edges: [['ribs', 1.4], ['boulder', 1.2], ['spire', .6], ['ribs', 1], ['wreckage', 1.2], ['boulder', .8]], adrift: [['boulder', 1.7], ['spire', .9], ['ribs', 1.2]], wall: 'ridge', loose: 'boulder', lamp: ['lantern', .85],
    worlds: ['#e7b98a', '#4a1d3e', '#ff9d8a', '#3a1020'], ringed: true },
  ice: { dark: '#16243d', base: '#3a5878', light: '#7ba2c0', dust: '#a9c8dc', ember: '#6fe3ff', plates: 34, space: '#020818', cloud: '#0f5a58',
    sun: '#eef5ff', sunPower: 2.25, day: '#cfe6ff', night: '#2f4d76', dayPower: 1.4,
    peaks: [['icicle', 1], ['icicle', .75]], edges: [['glacier', 1.2], ['icicle', .75], ['frozen', 1.1], ['glacier', .9], ['wreckage', 1], ['icicle', .55]], adrift: [['glacier', 1.7], ['icicle', .9], ['glacier', 1]], wall: 'icewall', loose: 'glacier', lamp: ['icicle', .42],
    worlds: ['#cfe9ff', '#1b3a6b', '#ffd9a8', '#5c2f3a'], ringed: true },
  grove: { dark: '#141f18', base: '#344b2a', light: '#66854a', dust: '#a08f62', ember: '#ff7ad9', plates: 21, space: '#070612', cloud: '#3c1f5e',
    sun: '#fff0cf', sunPower: 2.3, day: '#d6efc4', night: '#363f5c', dayPower: 1.35,
    peaks: [['shrooms', 1.2], ['shroom', .62]], edges: [['shroom', 1], ['fern', 1.1], ['shrooms', 1.3], ['fern', .85], ['shroom', .7], ['boulder', 1]], adrift: [['boulder', 1.5], ['shroom', .7], ['shrooms', 1.3]], wall: 'roots', loose: 'boulder', lamp: ['shrooms', .8],
    worlds: ['#b6f0a0', '#1c4a3a', '#ffb0e0', '#4a1f4e'], ringed: false },
  port: { dark: '#14171e', base: '#394049', light: '#69717c', dust: '#87827a', ember: '#ffb43a', plates: 30, space: '#04060d', cloud: '#1f3558',
    sun: '#fff2dc', sunPower: 2.35, day: '#c4d4ee', night: '#3b4258', dayPower: 1.4,
    peaks: [['mast', .8], ['girder', .8]], edges: [['crates', 1.1], ['girder', 1.2], ['mast', .9], ['wreckage', 1.2], ['crates', .8], ['girder', .9]], adrift: [['girder', 1.4], ['crates', 1], ['wreckage', 1.4]], wall: 'bulkhead', loose: 'crates', lamp: ['mast', .55],
    worlds: ['#9ec6ff', '#17305e', '#ffd27a', '#5a3415'], ringed: true, deck: true },
}
/** What lies about a place, so it is clear from afar why somebody is there. */
const AROUND: Record<SiteKind, readonly Prop[]> = {
  ore: [['crystals', 1.2], ['crystal', .7], ['boulder', .9]], well: [['crystals', .9], ['lantern', 1.1]], arsenal: [['wreckage', 1.1], ['lantern', 1]], gate: [['lantern', 1.2], ['spire', .7]],
  salvage: [['wreckage', 1.2], ['boulder', .9], ['wreckage', .8]], aegis: [['lantern', 1.1], ['crystal', .7]], skygun: [['spire', .9], ['wreckage', 1], ['boulder', 1.1]], drones: [['lantern', 1], ['coral', .9]],
  pulsar: [['spire', .8], ['crystal', .8]], nano: [['coral', 1.1], ['lantern', .9]], mercs: [['lantern', 1.1], ['wreckage', .9], ['boulder', 1]], wrecks: [['wreckage', 1.3], ['ribs', 1.3], ['wreckage', 1]],
}
/** What some skies leave lying along the brink and in the chasms: bare crystals, a convoy that never arrived, lamps that burn again. */
const LEFT: Partial<Record<SkyId, { edges: readonly Prop[]; adrift: readonly Prop[] }>> = {
  rich: { edges: [['crystals', 1.6], ['crystal', .95], ['crystals', 1.2]], adrift: [['crystals', 1.7], ['crystal', 1]] },
  lean: { edges: [['wreckage', 1.3], ['crates', .9], ['girder', 1]], adrift: [['wreckage', 1.9], ['girder', 1.6], ['crates', 1.2]] },
  relics: { edges: [['lantern', 1.35], ['lantern', 1], ['spire', .7]], adrift: [['lantern', 1.5], ['spire', .9]] },
}
const MW = W + EDGE * 2, MH = H + EDGE * 2, MAP = 4

/** Where the ground is trodden and where light comes up through it, worked out once per metre and smooth in between. */
function traces(field: Field) {
  const wide = MW + 1, high = MH + 1, { cores, lanes, way, road, aside } = field
  const sampler = (from: Float32Array) => (x: number, y: number) => {
    const u = Math.max(0, Math.min(wide - 1.001, x + EDGE)), v = Math.max(0, Math.min(high - 1.001, y + EDGE)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, k = j * wide + i
    return (from[k] * (1 - fx) + from[k + 1] * fx) * (1 - fy) + (from[k + wide] * (1 - fx) + from[k + wide + 1] * fx) * fy
  }
  const worn = new Float32Array(wide * high), lit = new Float32Array(wide * high)
  /** Spreads from a line, strongest at its middle. */
  const along = (into: Float32Array, line: readonly Point[], reach: number, shade: (d: number) => number) => {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k], cell = (v: number, most: number) => Math.max(0, Math.min(most - 1, Math.round(v) + EDGE))
      for (let j = cell(Math.min(a[1], b[1]) - reach, high); j <= cell(Math.max(a[1], b[1]) + reach, high); j++) for (let i = cell(Math.min(a[0], b[0]) - reach, wide); i <= cell(Math.max(a[0], b[0]) + reach, wide); i++) {
        const d = distanceToSegment(i - EDGE, j - EDGE, a, b), at = j * wide + i
        if (d < reach) into[at] = Math.max(into[at], shade(d))
      }
    }
  }
  // Where thousands march, the rock is ground to dust; the lanes fan out from the bases like the army does.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x
    if (way[c] < .015 || way[c] > .985) continue
    const home = Math.min(...cores.map(([cx, cy]) => Math.hypot(x - cx, y - cy))), fan = .35 + .65 * smooth(4, 34, home), at = (y + EDGE) * wide + x + EDGE
    for (const { road: r, off } of lanes) if (r === road[c]) worn[at] = Math.max(worn[at], Math.exp(-(((aside[c] - off * fan) / 2.3) ** 2)) * .5 * smooth(7, 20, home))
  }
  for (const line of field.trails) along(worn, line, 5, d => Math.exp(-((d / 1.9) ** 2)) * .72)
  for (const { way: line, r } of field.ridges) along(lit, line, r + 5, d => smooth(r + 5, r, d) * .85)
  for (const { x, y, r } of field.rocks) along(lit, [[x, y], [x + .01, y]], r + 4, d => smooth(r + 4, r, d) * .8)
  return { worn: sampler(worn), lit: sampler(lit) }
}
/** What the land is like, four samples to a metre: brightness, how trodden it is, how much light comes through the cracks, and whether it is there. */
function survey(field: Field, seed: number): THREE.DataTexture {
  const w = MW * MAP, h = MH * MAP, data = new Uint8Array(w * h * 4), noise = noiseField(seed), random = seeded(seed + 9), high = new Float32Array(w * h), { worn, lit } = traces(field)
  // A deck was built level: only dents, scuffs and stains make it uneven.
  const deck = !!LANDS[field.theme].deck, swell = (v: number) => deck ? .5 + (v - .5) * .3 : v
  const bowls: { x: number; y: number; r: number; hot: number }[] = []
  for (let k = 0; k < (deck ? 40 : 90); k++) {
    const r = (k < 9 ? 3.5 + random() * 3 : .8 + random() * 2.4) * (deck ? .7 : 1), x = -4 + random() * (W + 8), y = -4 + random() * (H + 8)
    if (field.shore(x, y) < -r) bowls.push({ x, y, r, hot: field.theme === 'rift' && random() < .45 ? .5 + random() * .5 : 0 })
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / MAP - EDGE, y = j / MAP - EDGE
    high[j * w + i] = swell(noise(x * .06, y * .06)) * 1.5 + swell(noise(x * .17 + 9, y * .17)) * .7 + noise(x * .45, y * .45 + 5) * .26
  }
  for (const { x, y, r } of bowls) {
    const from = (v: number) => Math.max(0, Math.floor((v - r * 1.7 + EDGE) * MAP)), to = (v: number, most: number) => Math.min(most - 1, Math.ceil((v + r * 1.7 + EDGE) * MAP))
    for (let j = from(y); j <= to(y, h); j++) for (let i = from(x); i <= to(x, w); i++) {
      const d = Math.hypot(i / MAP - EDGE - x, j / MAP - EDGE - y) / r
      if (d < 1.7) high[j * w + i] += (d < 1 ? (d * d - 1) * .55 : 0) * Math.min(1.4, r * .5) + Math.exp(-((d - 1.05) ** 2) * 26) * .3 * Math.min(1.3, r * .5)
    }
  }
  // 650,000 points have to be worked out before every battle, so this only looks at what is close enough to matter.
  const byte = (v: number) => Math.max(0, Math.min(1, v)) * 255, hot = bowls.filter(bowl => bowl.hot)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, x = i / MAP - EDGE, y = j / MAP - EDGE, out = field.shore(x, y) + (noise(x * .5, y * .5 + 3) - .5) * 1.8
    // Nobody ever sees what the ground would be like out there.
    if (out > 6) continue
    const v = high[k], slope = (high[Math.min(w * h - 1, k + 1)] - high[Math.max(0, k - 1)]) * -1 + (high[Math.min(w * h - 1, k + w)] - high[Math.max(0, k - w)]) * -.9
    let wear = worn(x, y)
    for (const [cx, cy] of field.cores) { const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < 169) wear = Math.max(wear, smooth(13, 6, Math.sqrt(d)) * .85) }
    for (const s of field.spots) { const d = (x - s.x) ** 2 + (y - s.y) ** 2; if (d < 72.25) wear = Math.max(wear, smooth(8.5, 4, Math.sqrt(d)) * .75) }
    wear *= (.45 + .75 * noise(x * .32 + 40, y * .32)) * (deck ? .55 : 1)
    // ---- light rises near the ridges, the brink and in fresh craters
    let glow = Math.max(smooth(.62, .95, noise(x * .045 + 60, y * .045 + 20) * .75 + noise(x * .13, y * .13 + 70) * .4) * .8, lit(x, y))
    for (const bowl of hot) if (Math.abs(x - bowl.x) < bowl.r) glow = Math.max(glow, smooth(1, .2, Math.hypot(x - bowl.x, y - bowl.y) / bowl.r) * bowl.hot)
    glow = Math.max(glow, smooth(-5, 0, out) * .9) * (1 - wear * .8)
    data[k * 4] = byte(.16 + v * .2 + slope * 1.5); data[k * 4 + 1] = byte(wear); data[k * 4 + 2] = byte(glow); data[k * 4 + 3] = byte(.5 - out * .16)
  }
  const texture = new THREE.DataTexture(data, w, h)
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true
  return texture
}

/** Fills a texture with one pass of a shader, once. */
function print(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}) {
  const material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }', fragmentShader })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material), scene = new THREE.Scene(), before = renderer.getRenderTarget()
  quad.frustumCulled = false; scene.add(quad)
  renderer.setRenderTarget(target); renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(before)
  quad.geometry.dispose(); material.dispose()
}
/** What both tiles of the ground are drawn with. */
const TILE = `varying vec2 vUv;
      vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float value(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash2(mod(i, per)).x, hash2(mod(i + vec2(1., 0.), per)).x, f.x), mix(hash2(mod(i + vec2(0., 1.), per)).x, hash2(mod(i + 1., per)).x, f.x), f.y); }`
/** A tile of cracked plates that repeats without a seam: tone of the plate, distance to the next crack, grain, pebbles. */
const PLATES = `${TILE}
      void main() {
        vec2 bent = vUv + (vec2(value(vUv * 16., 16.), value(vUv * 16. + 5., 16.)) - .5) * .035, p = bent * 9., i = floor(p), f = fract(p); float one = 9., two = 9., id = 0.;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 o = vec2(float(x), float(y)), h = hash2(mod(i + o, 9.)), d = o + h - f; float l = length(d); if (l < one) { two = one; one = l; id = fract(h.x * 7.7 + h.y * 3.3); } else if (l < two) two = l; }
        float grain = value(vUv * 64., 64.) * .5 + value(vUv * 160., 160.) * .3 + value(vUv * 320., 320.) * .2, bit = value(vUv * 210. + 9., 210.);
        gl_FragColor = vec4(id, clamp((two - one) * 1.6, 0., 1.), grain, smoothstep(.86, .97, bit));
      }`
/** The same for a deck: rows of panels of all lengths, brushed one way, with rivets at their corners. */
const PANELS = `${TILE}
      void main() {
        float rows = 7., line = vUv.y * rows, row = floor(line), many = 3. + floor(hash2(vec2(row, 3.)).x * 4.), along = vUv.x * many + hash2(vec2(row, 8.)).y, col = mod(floor(along), many); vec2 f = vec2(fract(along), fract(line));
        // Every third panel is made of two.
        vec2 key = vec2(col, row); float half2 = step(.66, hash2(key + 4.).x), cut = half2 * step(.5, f.y); f.y = mix(f.y, fract(f.y * 2.), half2);
        vec2 room = vec2(min(f.x, 1. - f.x) / many, min(f.y, 1. - f.y) / rows / (1. + half2)) * 9.;
        float gap = min(room.x, room.y), rivet = smoothstep(.055, .03, length(room - vec2(.2)));
        gl_FragColor = vec4(hash2(key + cut * 9.).y, clamp(gap * 2.1, 0., 1.), value(vec2(vUv.x * 32., vUv.y * 320.), 320.) * .45 + value(vUv * 64., 64.) * .4 + value(vUv * 160., 160.) * .15, rivet);
      }`
/** The sky all around, for a camera with depth: stars, clouds in the colours of the land, and two worlds nearby. `uEye` is where that camera
 * hovers and how much depth it has; 0 for the commander, who never sees the sky. */
const HEAVEN = `
  uniform vec4 uEye; uniform vec3 uEmber; uniform vec3 uSpace; uniform vec3 uCloud; uniform vec3 uWorlds[2]; uniform vec3 uTones[4]; uniform float uRinged; uniform float uTime;
  uniform vec4 uSun; uniform vec3 uSunWay; uniform vec3 uHot; uniform vec3 uHue; uniform float uBlaze;
  float speck3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float puff(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
    return mix(mix(mix(speck3(i), speck3(i + e.yxx), f.x), mix(speck3(i + e.xyx), speck3(i + e.yyx), f.x), f.y), mix(mix(speck3(i + e.xxy), speck3(i + e.yxy), f.x), mix(speck3(i + e.xyy), speck3(i + e.yyy), f.x), f.y), f.z);
  }
  float starry(vec2 p) { vec2 i = floor(p), f = fract(p) - .5; float h = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); return step(.93, h) * smoothstep(.09 + .1 * fract(h * 77.), 0., length(f - (vec2(fract(h * 31.), fract(h * 57.)) - .5) * .7)) * (.4 + .6 * fract(h * 19.)); }
  /** A ball in the light of a sun, with clouds running around it. */
  vec3 globe(vec3 c, vec3 d, vec3 at, float size, vec3 tone, vec3 deep, float ringed) {
    float along = dot(d, at);
    if (along < .5) return c;
    vec3 off = d / along - at, east = normalize(cross(vec3(0., 1., 0.), at)), north = cross(at, east);
    vec2 p = vec2(dot(off, east), dot(off, north)) / size; float r = length(p), lit = smoothstep(-.9, 1., dot(p, vec2(-.72, .69)));
    c += tone * exp(-max(0., r - 1.) * 7.) * .3 * lit;
    if (r < 1.) {
      vec3 n = vec3(p, sqrt(1. - r * r)); float day = smoothstep(-.1, .85, dot(n, vec3(-.62, .5, .6))), high = n.y * .92 + n.x * .38;
      float storm = puff(vec3(high * 9., n.x * 1.6, 2.) + puff(n * 3.4) * 1.3) * .62 + puff(vec3(high * 26., n.x * 3., 7.)) * .38;
      vec3 body = mix(deep, tone, smoothstep(.22, .8, storm)) * (day * 1.15 + .02) + tone * pow(1. - n.z, 3.) * day * .9;
      c = mix(c, body, smoothstep(1., .985, r));
    }
    if (ringed > .5) {
      vec2 q = vec2(p.x * .93 + p.y * .37, (p.y * .93 - p.x * .37) * 4.6); float w = length(q);
      float band = smoothstep(1.34, 1.42, w) * smoothstep(2.35, 2.24, w) * (.35 + .65 * puff(vec3(w * 15., 1., 5.))) * (1. - .8 * smoothstep(.05, 0., abs(w - 1.86)));
      // Its far half passes behind the ball.
      c = mix(c, mix(tone, vec3(1.), .25) * .8, band * .8 * (1. - step(r, 1.) * step(0., q.y)));
    }
    return c;
  }
  /** A star close by, whose crown wavers and whose face boils; the spot is measured in its radii. */
  vec3 sunny(vec3 c, vec2 q) {
    float r = length(q);
    if (r > 5.) return c;
    #ifdef STILL
      float t = 1., blaze = 1.;
    #else
      float t = uTime * .05, blaze = uBlaze;
    #endif
    vec2 way = q / max(r, .001);
    float ray = puff(vec3(way * 3.1, t)) * .62 + puff(vec3(way * 9., t * 2. + 5.)) * .38, crown = exp(-max(0., r - 1.) * (3.6 - ray * 2.4) / blaze);
    c += uHue * crown * (.25 + .95 * ray) * (.45 + .55 * blaze) * smoothstep(5., 2., r);
    if (r < 1.) {
      float z = sqrt(1. - r * r); vec3 n = vec3(q, z);
      float cells = puff(n * 6.5 + vec3(t, 0., t)) * .55 + puff(n * 17. - vec3(0., t * 2., t)) * .45, thread = 1. - abs(2. * puff(n * 3.7 + vec3(t * .6, t, 3.)) - 1.);
      vec3 body = mix(uHue * .5, uHot, clamp(smoothstep(.3, .8, cells) * .62 + pow(thread, 8.) * .6 + z * .22, 0., 1.)) * (.62 + .5 * z) + uHue * pow(1. - z, 2.5) * .8;
      c = mix(c, body * (.55 + .45 * blaze), smoothstep(1., .96, r));
    }
    return c;
  }
  vec3 heaven(vec3 d) {
    #ifdef PLAIN
      float veil = smoothstep(.35, .8, puff(d * vec3(2.6, 4.4, 2.6)));
    #else
      float bent = puff(d * 2.3 + 4.) * 1.9, veil = smoothstep(.36, .8, puff(d * vec3(2.6, 4.4, 2.6) + bent) * .58 + puff(d * vec3(6.3, 9., 6.3) + bent) * .28 + puff(d * 17. + bent) * .14);
    #endif
    vec3 a = abs(d); vec2 p = a.x > a.y && a.x > a.z ? d.yz / a.x + 7. * sign(d.x) : a.y > a.z ? d.zx / a.y + 19. * sign(d.y) : d.xy / a.z + 31. * sign(d.z);
    vec3 c = uSpace * 1.2 + uCloud * (veil * 1.1 + .08) + mix(uCloud, uEmber, .4) * veil * veil * veil * .4 + uCloud * exp(-abs(d.y + .03) * 8.) * .8;
    c += vec3(.8, .88, 1.) * (starry(p * 118.) + starry(p * 57. + 9.) * 1.4) * (1. - veil * .7);
    c = globe(globe(c, d, uWorlds[1], .075, uTones[2], uTones[3], 0.), d, uWorlds[0], .2, uTones[0], uTones[1], uRinged);
    float along = dot(d, uSunWay);
    if (uSun.w > 0. && along > .2) { vec3 off = d / along - uSunWay, east = normalize(cross(vec3(0., 1., 0.), uSunWay)); c = sunny(c, vec2(dot(off, east), dot(off, cross(uSunWay, east))) / uSun.w); }
    return c;
  }
  /** What one sees through a spot of the ground where there is none. */
  vec3 through(vec2 p) { return heaven(normalize(vec3(p.x - uEye.x, -uEye.y, p.y - uEye.z))); }`
/** The land at a spot: `surface` gives its colour under light and how solid it is there, `ember` how much glows in its cracks, `shine` what needs no light. */
const SURFACE = `${HEAVEN}
  uniform sampler2D uMask; uniform sampler2D uPlates; uniform vec2 uDown; uniform vec2 uDrift; uniform float uTile; uniform float uDeck;
  uniform vec3 uDark; uniform vec3 uBase; uniform vec3 uLight; uniform vec3 uDust;
  vec4 landAt(vec2 p) { return texture2D(uMask, (p + ${EDGE}.) / vec2(${MW}., ${MH}.)); }
  // Far below, everything moves past more slowly; a haze in the colour of the clouds lies around the land.
  #ifdef PLAIN
    // How far it is from one dot to the next, worked out ahead of any branch: inside of one the card does not know it along the rim, and drew a line there.
    vec2 stepX, stepY;
    float cloudy(vec2 p) { return textureGrad(uPlates, p / 1500., stepX / 187., stepY / 187.).b * .6 + textureGrad(uPlates, p.yx / 620. + .3, stepX.yx / 110., stepY.yx / 110.).b * .4; }
  #else
    float cloudy(vec2 p) { return texture2D(uPlates, p / 1500., 3.).b * .6 + texture2D(uPlates, p.yx / 620. + .3, 2.5).b * .4; }
  #endif
  vec3 depths(vec2 p, float haze) {
    vec2 far = p - uDrift;
    float cloud = cloudy(far);
    vec3 c = uSpace + uCloud * (smoothstep(.36, .78, cloud) * .95 + .05) * .75 + vec3(.8, .88, 1.) * (starry(far * .9) + starry(far * .43 + 9.) * 1.2);
    // A ball is as round for the commander, who looks down at a slant.
    if (uSun.w > 0.) { vec2 to = far - uSun.xy; c = sunny(c, vec2(dot(to, vec2(uDown.y, -uDown.x)), -dot(to, uDown) * .81) / uSun.z); }
    return c + uCloud * haze * haze * 1.3;
  }
  vec3 beyond(vec2 p, float haze) { vec3 c = uEye.w < 1. ? depths(p, haze) : vec3(0.); return uEye.w > 0. ? mix(c, through(p) + uCloud * haze * haze * 1.3, uEye.w) : c; }
  /** Above 0 where there is rock. */
  float rocky(vec2 p) { vec4 rock = texture2D(uPlates, p / uTile); return landAt(p).a + (rock.r - .5) * .13 - (.5 - rock.g) * .05 - .5; }
  vec4 surface(vec2 p, vec4 mark, out float ember, out vec3 shine) {
    vec4 m = landAt(p), d = texture2D(uPlates, p / uTile), e = texture2D(uPlates, p.yx / 6.1 + .37), g = texture2D(uPlates, p / 2.3 + .11);
    float worn = m.g, tone = m.r + (d.r - .5) * .3 * (1. - worn * .7) + (e.b - .5) * .42 + (g.b - .5) * .22;
    vec3 c = mix(uDark, uBase, smoothstep(.08, .5, tone)); c = mix(c, uLight, smoothstep(.5, 1., tone));
    c = mix(c, uDust * (.62 + .55 * e.b), worn * .62); c += uDust * d.a * .12;
    float gap = d.g + (e.b - .5) * .05, crack = smoothstep(.1, .015, gap); c *= 1. - crack * .62 * (1. - worn * .85); c *= 1. + smoothstep(.1, .16, gap) * smoothstep(.24, .16, gap) * .16 * (1. - worn);
    if (uDeck > .5) { float band = smoothstep(.60, .62, m.a) * smoothstep(.80, .78, m.a) * (1. - worn * .8); c = mix(c, mix(vec3(.012), vec3(.5, .3, .03), step(.5, fract((p.x + p.y) * .36))) * (.55 + .7 * e.b), band * .72); }
    c = c * (1. - mark.a) + mark.rgb;
    // ---- the rim: rock breaks off, and below its near edge one looks at the side of the slab
    // It breaks along the plates, a little further out for some than for others.
    float there = m.a + (d.r - .5) * .13 - (.5 - d.g) * .05 + (e.b - .5) * .03, over = 0.;
    if (there >= .5) { ember = m.b * smoothstep(.12, 0., gap); shine = uEmber * m.b * m.b * .05; return vec4(mix(c * 1.35, c, smoothstep(.5, .56, there)), 1.); }
    // As far to the side as a look goes while it sinks as deep as the commander's does within a metre.
    float back = 0., seam = 0., strata = 1.;
    if (uEye.w > 0.) {
      vec2 down = (uEye.xz - p) * (1.376 / uEye.y); float len = max(.05, length(down)), at = 0., was = 0., before = there - .5;
      // The picture of the land knows how far away its brink is, so every look jumps that far.
      for (int k = 0; k < 13; k++) {
        was = at; at += max(.24, -before / .16 - .6) / len; if (at > 8.5) break;
        float now = rocky(p - down * at);
        if (now > 0.) { back = max(.01, mix(was, at, before / (before - now))); break; }
        before = min(now, -.002);
      }
      if (back > 0.) {
        // The two walls a cliff can run along are painted separately and meet at its corners.
        vec2 wall = p - down * back, e = vec2(.7, 0.), rise = vec2(landAt(wall + e.xy).a - landAt(wall - e.xy).a, landAt(wall + e.yx).a - landAt(wall - e.yx).a);
        float turned = smoothstep(.3, .7, rise.x * rise.x / max(.00001, dot(rise, rise)));
        #define CLIFF(s) vec3(texture2D(uPlates, vec2(s * .085, back * .1)).g, texture2D(uPlates, vec2(back * .14, s * .035)).r, texture2D(uPlates, vec2(s * .13, back * .05)).b)
        vec3 own = mix(CLIFF(wall.x), CLIFF(wall.y), turned);
        seam = smoothstep(.13, .04, own.x) * uEye.w; strata = (.5 + .5 * own.y) * (.62 + .55 * own.z) * mix(1.12, .8, turned);
      }
    } else {
      for (int k = 1; k <= 9; k++) if (rocky(p - uDown * float(k) * .85) > 0.) { back = float(k) * .85; break; }
      float side = dot(p, vec2(uDown.y, -uDown.x)), fall = dot(p, uDown); strata = (.55 + .45 * texture2D(uPlates, vec2(fall * .16, side * .035)).r) * (.62 + .55 * texture2D(uPlates, vec2(side * .13, fall * .03)).b);
    }
    if (back > 0.) over = min(1., 1. - (back - (uEye.w > 0. ? 0. : .85)) / 7.65);
    float solid = smoothstep(0., .45, over);
    ember = 0.; shine = beyond(p, m.a) * (1. - solid) + uEmber * (smoothstep(.8, 1., over) * mix(.12, .05, uEye.w) + seam * solid * .34 * smoothstep(.95, .6, over));
    return vec4(mix(uDark, uBase, over * .5) * strata * (.25 + over) * solid * (1. - seam * .7), solid);
  }`
/** The land as a picture, `PRINT` dots to a metre: roots of the colours, so the dark ones keep their steps. Its alpha tells empty space (0), rock (.25) and how much glows in it. */
const PRINT = 8, PICTURE = `#define STILL
  varying vec2 vUv; ${SURFACE}
  void main() { float ember; vec3 shine; vec4 c = surface(vUv * vec2(${MW}., ${MH}.) - ${EDGE}., vec4(0.), ember, shine); gl_FragColor = vec4(sqrt(max(vec3(0.), c.rgb + shine)), c.a * .25 + ember * .75); }`
/** How far off haze swallows most of what is there, in metres. */
export const MIST = 260
/** What both ways of painting the land share: soot and slime on it, and light that breathes in the cracks. */
const LAID = `varying vec2 vSpot; uniform sampler2D uScars; vec3 shine = vec3(0.); ${SURFACE}
  vec4 scarAt(vec2 p) { return p.x < 0. || p.y < 0. || p.x > ${W}. || p.y > ${H}. ? vec4(0.) : texture2D(uScars, p / vec2(${W}., ${H}.)); }
  float breath(vec2 p) { return 1.1 * (.6 + .4 * sin(uTime * .9 + p.x * .31 + p.y * .23)); }
  /** Haze between a camera with depth and the land far away. */
  void mist(vec2 p, float solid, inout vec3 lit, inout vec3 shine) {
    if (uEye.w <= 0.) return;
    vec3 way = vec3(p.x - uEye.x, uEye.y, p.y - uEye.z) * (uEye.w * uEye.w / ${MIST}.); float m = (1. - exp(-dot(way, way))) * solid; lit *= 1. - m; shine = mix(shine, uCloud * .8 + uSpace, m);
  }`

export type Scar = 'soot' | 'crater' | 'slime' | 'chips' | 'oil'
const SCARS: Record<Scar, number> = { soot: 0, crater: 1, slime: 2, chips: 3, oil: 4 }
const SCAR_LIMIT = 400
/** What the battle leaves on the ground. Every mark is drawn once and stays; very old ones pale a little. */
class Scars {
  readonly target = new THREE.WebGLRenderTarget(W * 11, H * 11, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly spot = new THREE.InstancedBufferAttribute(new Float32Array(SCAR_LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly tone = new THREE.InstancedBufferAttribute(new Float32Array(SCAR_LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly scene = new THREE.Scene(); private readonly pale = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(0, W, H, 0, -1, 1)
  private readonly material: THREE.ShaderMaterial; private readonly fade: THREE.ShaderMaterial
  private readonly plate = new THREE.PlaneGeometry(2, 2)
  private count = 0; private fresh = true; private faded = 0
  /** The way the sunlight runs over the field, for the rims of craters. */
  readonly lean = new THREE.Vector2(.6, .8)
  constructor() {
    this.geometry.index = this.plate.index; this.geometry.setAttribute('position', this.plate.attributes.position)
    this.geometry.setAttribute('spot', this.spot); this.geometry.setAttribute('tone', this.tone)
    this.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uLean: { value: this.lean } },
      vertexShader: `attribute vec4 spot; attribute vec4 tone; varying vec2 vP; varying vec4 vTone; varying float vKind; varying float vSeed; varying vec2 vAway;
        void main() { float a = fract(spot.w) * 6.2832; vP = position.xy; vTone = tone; vKind = floor(spot.w); vSeed = spot.x * 1.37 + spot.y * 2.71 + a; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * spot.z; vAway = q; gl_Position = projectionMatrix * vec4(spot.xy + q, 0., 1.); }`,
      fragmentShader: `uniform vec2 uLean; varying vec2 vP; varying vec4 vTone; varying float vKind; varying float vSeed; varying vec2 vAway;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
        void main() {
          float r = length(vP), n = noise(vP * 3. + vSeed) * .6 + noise(vP * 8. - vSeed) * .4, a = 0.; vec3 c = vTone.rgb;
          if (vKind < .5) { float ray = noise(vec2(atan(vP.y, vP.x) * 4. + vSeed, vSeed)); a = smoothstep(1., .15, r + (n - .5) * .5 + (ray - .5) * .45); }
          else if (vKind < 1.5) {
            // A bowl: dark inside, and the sun reaches the wall on its far side.
            float bowl = smoothstep(.62, .3, r + (n - .5) * .16), rim = smoothstep(.16, 0., abs(r - .62 + (n - .5) * .12)), lit = dot(normalize(vAway + .001), normalize(uLean)); a = max(bowl * .95, rim * .7) + smoothstep(1., .55, r + (n - .5) * .4) * .4 * (1. - bowl);
            c = mix(c, vec3(.46, .4, .46), rim * smoothstep(-.1, .8, lit) * .8); c *= 1. - rim * smoothstep(.1, -.7, lit) * .5; a = min(1., a);
          } else if (vKind < 2.5) { float drops = smoothstep(.62, .7, noise(vP * 6. + vSeed * 3.)) * smoothstep(1., .5, r); a = max(smoothstep(.7, .5, r + (n - .5) * .8), drops * .8); c = mix(c * .55, c * 1.5, smoothstep(.55, .8, n) * .6); }
          else if (vKind < 3.5) { vec2 g = vP * 5. + vSeed, i = floor(g), f = fract(g) - .5; float h = hash(i), s = sin(h * 6.28), k = cos(h * 6.28); f = mat2(k, s, -s, k) * f; a = step(.52, h) * step(abs(f.x), .32 * h) * step(abs(f.y), .16) * step(r, .92); c *= .55 + hash(i + 7.) * .9; }
          else { a = smoothstep(.8, .55, r + (n - .5) * .7); c *= .6 + n * .5; }
          a *= vTone.a; gl_FragColor = vec4(c * a, a);
        }` })
    this.fade = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(.97); }' })
    const marks = new THREE.Mesh(this.geometry, this.material), veil = new THREE.Mesh(this.plate, this.fade)
    marks.frustumCulled = veil.frustumCulled = false; this.scene.add(marks); this.pale.add(veil)
  }
  add(kind: Scar, x: number, y: number, r: number, [cr, cg, cb]: RGB, strength: number) {
    if (this.count >= SCAR_LIMIT) return
    this.spot.setXYZW(this.count, x, y, r, SCARS[kind] + Math.random() * .99); this.tone.setXYZW(this.count++, cr, cg, cb, strength)
  }
  flush(renderer: THREE.WebGLRenderer, time: number) {
    const old = time - this.faded > 5
    if (!this.count && !this.fresh && !old) return
    const before = renderer.getRenderTarget(), auto = renderer.autoClear, tint = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha()
    renderer.autoClear = false; renderer.setRenderTarget(this.target)
    if (this.fresh) { renderer.setClearColor(0, 0); renderer.clear(); this.fresh = false }
    if (old) { this.faded = time; renderer.render(this.pale, this.camera) }
    if (this.count) {
      this.geometry.instanceCount = this.count
      for (const attribute of [this.spot, this.tone]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, this.count * 4); attribute.needsUpdate = true }
      renderer.render(this.scene, this.camera); this.count = 0
    }
    renderer.setRenderTarget(before); renderer.autoClear = auto; renderer.setClearColor(tint, alpha)
  }
  renew() { this.fresh = true }
  dispose() { this.target.dispose(); this.geometry.dispose(); this.material.dispose(); this.fade.dispose(); this.plate.dispose() }
}

export interface Ground {
  group: THREE.Group; land: Land; scars: Scars
  /** Where on the field's plane a sun can be seen, if there is one so close. */
  sun: readonly [x: number, y: number] | null
  /** How bright that sun burns, 1 on a quiet day. */
  blaze(power: number): void
  /** `down` is the way the screen points on the field, for the cliffs on the far side of every chasm. */
  face(downX: number, downZ: number, lean: readonly [number, number]): void
  /** A camera with depth hovers here, and how much depth it has from 0 to 1; null for the commander's. */
  look(eye: readonly [x: number, high: number, y: number] | null, depth: number): void
  /** The camera looks at this spot; what lies far below moves past more slowly. */
  drift(x: number, z: number): void
  tick(time: number): void
  /** For machines that cannot keep up: from now on the land is a picture. */
  simplify(): void
  /** Draws everything again after the graphics card has forgotten it. */
  restore(): void
  dispose(): void
}
/** Rocks where nobody can walk, things to look at along the brink, and whatever drifts in the chasms. */
function scenery(field: Field, land: Land, kit: Kit, seed: number, sky?: SkyId): { still: Part[]; adrift: Part[][] } {
  const left = sky && LEFT[sky], random = seeded(seed + 77), still: Part[] = [], adrift: Part[][] = [[], [], []], put = (m: string, x: number, y: number, s: number, r = random() * 360, high = 0, into = still) => { if (kit.has(m)) into.push({ m, at: [x, high, y], s, r }) }
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  for (const { way, r } of field.ridges) for (let k = 1; k < way.length; k++) {
    const [ax, ay] = way[k - 1], [bx, by] = way[k], turn = Math.atan2(-(by - ay), bx - ax) * 180 / Math.PI, n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2.5))
    for (let i = k > 1 ? 1 : 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t
      put(land.wall, x + (random() - .5) * .5, y + (random() - .5) * .5, r * (.5 + random() * .16), turn + (random() < .5 ? 180 : 0) + (random() - .5) * 26, -.15)
      if (random() < .5) { const [m, s] = pick(land.peaks); put(m, x + (random() - .5) * r, y + (random() - .5) * r, s * (.55 + random() * .35)) }
    }
  }
  for (const { x, y, r } of field.rocks) for (let k = 0; k < Math.ceil(r * 2); k++) { const a = random() * 6.283, d = r * .62; put(k % 2 ? land.loose : land.edges[0][0], x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.34 + random() * .2)) }
  // ---- on the strip of land that is too close to the brink to walk on; next to a place it tells what the place is
  const taken: Point[] = [], free = (x: number, y: number, room: number) => taken.every(([tx, ty]) => Math.hypot(tx - x, ty - y) > room) && !!taken.push([x, y])
  for (let k = 0, n = 0; k < 9000 && n < 230; k++) {
    const x = random() * (W + 16) - 8, y = random() * (H + 16) - 8, out = field.shore(x, y)
    if (out < -1.15 || out > -.25) continue
    const place = field.spots.find(s => Math.hypot(s.x - x, s.y - y) < 17)
    if (!free(x, y, place ? 2.6 : 3.6)) continue
    const [m, s] = pick(place ? AROUND[place.kind] : left && random() < .5 ? left.edges : land.edges)
    put(m, x, y, s * (.62 + random() * .5)); n++
  }
  // ---- lamps along the trails, one side after the other
  for (const line of field.trails) for (let k = 3; k < line.length - 3; k += 7) {
    const [ax, ay] = line[k - 1], [bx, by] = line[k + 1], d = Math.hypot(bx - ax, by - ay) || 1, side = k / 7 & 1 ? 1 : -1
    for (let off = 2.5; off < 9; off += .4) {
      const x = line[k][0] - (by - ay) / d * off * side, y = line[k][1] + (bx - ax) / d * off * side, out = field.shore(x, y)
      if (x < 0 || y < 0 || x >= W || y >= H || field.open[(y | 0) * W + (x | 0)]) break
      if (out < -1.05) continue
      if (free(x, y, 6)) put(land.lamp[0], x, y, land.lamp[1])
      break
    }
  }
  // ---- loose pieces of land. Whatever hangs below the field shows further down on the screen, on every side the screen may have.
  for (let k = 0, n = 0; k < 4000 && n < 90; k++) {
    const x = random() * (W + 60) - 30, y = random() * (H + 60) - 30, [m, s] = pick(left && random() < .6 ? left.adrift : land.adrift), size = s * (.6 + random() ** 2 * 1.5), deep = 2.5 + random() * 9, low = deep * .73 + 1.2, room = size * 1.5 + 1.4
    if ([[0, 0], [0, low], [low, 0], [-low, 0]].some(([dx, dy]) => field.shore(x + dx, y + dy) < room) || !free(x, y, room * 1.6)) continue
    put(m, x, y, size, random() * 360, -deep, adrift[n++ % 3])
  }
  return { still, adrift }
}

/** Where the two worlds hang: a great one low behind the enemy's base, a small one higher up behind the own one. */
function skies({ cores: [[ax, ay], [bx, by]] }: Field) {
  const to = Math.atan2(by - ay, bx - ax), at = (turn: number, up: number) => new THREE.Vector3(Math.cos(to + turn) * Math.cos(up), Math.sin(up), Math.sin(to + turn) * Math.cos(up))
  return [at(.36, .1), at(3.5, .3)]
}
/** Suns one can see: how large on the field's plane and in the sky, and their colours, the hottest first. */
const SUNS: Partial<Record<SkyId, readonly [r: number, wide: number, hot: string, hue: string]>> = { flare: [16, .11, '#ffdc72', '#ff8418'], nova: [25, .24, '#ff8f4a', '#cc1c0c'] }
/** The emptiest corner of the picture. The upper ones lie behind the scores and only come next. */
function sunspot(field: Field): readonly [number, number] {
  const corners = [[1, H - 3, 6], [W - 1, H - 3, 5], [1, 5, 0], [W - 1, 5, 0]] as const
  const [x, y] = corners.reduce((best, now) => field.shore(now[0], now[1]) + now[2] > field.shore(best[0], best[1]) + best[2] ? now : best)
  return [x, y]
}
export function buildGround(renderer: THREE.WebGLRenderer, field: Field, kit: Kit, mood: Mood, seed: number, sky?: SkyId): Ground {
  const land = LANDS[field.theme], group = new THREE.Group(), mask = survey(field, seed), scars = new Scars(), color = (hex: string) => ({ value: new THREE.Color(hex) })
  const plates = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 })
  const pattern = land.deck ? PANELS : PLATES
  print(renderer, plates, pattern)
  const uniforms = { uTime: { value: 0 }, uMask: { value: mask }, uPlates: { value: plates.texture }, uScars: { value: scars.target.texture }, uDown: { value: new THREE.Vector2(0, 1) }, uDrift: { value: new THREE.Vector2() }, uTile: { value: land.plates }, uDeck: { value: Number(!!land.deck) },
    uDark: color(land.dark), uBase: color(land.base), uLight: color(land.light), uDust: color(land.dust), uEmber: color(land.ember), uSpace: color(land.space), uCloud: color(land.cloud),
    uEye: { value: new THREE.Vector4(0, 1, 0, 0) }, uWorlds: { value: skies(field) }, uTones: { value: land.worlds.map(hex => new THREE.Color(hex)) }, uRinged: { value: Number(land.ringed) },
    uSun: { value: new THREE.Vector4(0, 0, 1, 0) }, uSunWay: { value: new THREE.Vector3(0, 0, -1) }, uHot: color('#ffffff'), uHue: color('#ffffff'), uBlaze: { value: 1 } }
  const star = sky && SUNS[sky], sun = star ? sunspot(field) : null
  if (star && sun) {
    const [r, wide, hot, hue] = star, { cores: [[ax, ay], [bx, by]] } = field, way = Math.atan2(by - ay, bx - ax) - .52
    uniforms.uSun.value.set(...sun, r, wide); uniforms.uSunWay.value.set(Math.cos(way), .2, Math.sin(way)).normalize(); uniforms.uHot.value.set(hot); uniforms.uHue.value.set(hue)
  }
  /** For pictures of the land, which are always taken with the eyes of the commander. */
  const still = { uEye: { value: new THREE.Vector4(0, 1, 0, 0) } }
  // Everything stands on the ground, so it never has to hide anything and soldiers' feet are never cut off.
  const paintWith = (own: Record<string, THREE.IUniform>, head: string, colour: string) => {
    const paint = new THREE.MeshLambertMaterial({ depthWrite: false, fog: false })
    paint.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms, own)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.)).xz;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${head}\n${LAID}`).replace('#include <color_fragment>', `#include <color_fragment>\n{ vec4 mark = scarAt(vSpot); ${colour} }`)
        .replace('#include <opaque_fragment>', 'outgoingLight += shine;\n#include <opaque_fragment>')
    }
    paint.customProgramCacheKey = () => head + colour
    return paint
  }
  const paint = paintWith({}, '', 'float ember; vec4 own = surface(vSpot, mark, ember, shine); diffuseColor.rgb = own.rgb; shine += uEmber * ember * breath(vSpot) * (1. - mark.a * .7); mist(vSpot, own.a, diffuseColor.rgb, shine);')
  // The same land for machines that cannot work it out anew in every frame: one look at the picture instead of thirty at its parts, and shadows with a plain edge.
  const printed = { value: null as THREE.Texture | null }; let picture: THREE.WebGLRenderTarget | undefined
  const standing = { value: new THREE.Vector2() }, plain = paintWith({ uPicture: printed, uDrift: standing }, '#define PLAIN\n#define STILL\n#undef SHADOWMAP_TYPE_PCF_SOFT\nuniform sampler2D uPicture;', `stepX = dFdx(vSpot); stepY = dFdy(vSpot); vec2 at = (vSpot + ${EDGE}.) / vec2(${MW}., ${MH}.); vec4 seen = texture2D(uPicture, at);
    if (at.x < 0. || at.y < 0. || at.x > 1. || at.y > 1.) { diffuseColor.rgb = vec3(0.); shine = beyond(vSpot, 0.); }
    else { vec3 c = seen.rgb * seen.rgb; float solid = smoothstep(0., .25, seen.a); diffuseColor.rgb = (c * (1. - mark.a) + mark.rgb) * solid; shine = (uEye.w > 0. ? mix(c, through(vSpot), uEye.w) : c) * (1. - solid) + uEmber * max(0., seen.a - .25) / .75 * breath(vSpot) * (1. - mark.a * .7); mist(vSpot, solid, diffuseColor.rgb, shine); }`)
  const develop = () => { if (picture) print(renderer, picture, PICTURE, { ...uniforms, ...still, uDrift: standing }) }
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W + 150, H + 150).rotateX(-Math.PI / 2), paint)
  plane.position.set(W / 2, 0, H / 2); plane.receiveShadow = true; plane.renderOrder = -10; group.add(plane)
  const pulse = life(new THREE.Color('#ffffff'), new THREE.Color('#ffffff')), stone = buildPaint(pulse, mood), dim = buildPaint(pulse, mood), { still: fixed, adrift } = scenery(field, land, kit, seed, sky)
  dim.color.set(land.cloud).lerp(new THREE.Color('#ffffff'), .5)
  // The land is painted flat and hides nothing by itself, so rocks below it look whether there is any of it in front of them.
  const plainly = dim.onBeforeCompile
  dim.onBeforeCompile = (shader, gl) => {
    plainly.call(dim, shader, gl); Object.assign(shader.uniforms, { uEye: uniforms.uEye, uMask: uniforms.uMask })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vThere;').replace('#include <project_vertex>', 'vThere = (modelMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vThere; uniform vec4 uEye; uniform sampler2D uMask;')
      .replace('#include <color_fragment>', `if (uEye.w > 0. && vThere.y < 0.) { vec2 at = mix(uEye.xz, vThere.xz, uEye.y / (uEye.y - vThere.y)); if (texture2D(uMask, (at + ${EDGE}.) / vec2(${MW}., ${MH}.)).a > .5) discard; }\n#include <color_fragment>`)
  }
  dim.customProgramCacheKey = () => 'adrift'
  // The sky is one triangle behind everything; every corner of it knows which way one looks through it.
  const dome = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = transpose(mat3(viewMatrix)) * vec3(position.xy / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.); gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec3 vWay; ${HEAVEN} void main() { gl_FragColor = vec4(heaven(normalize(vWay)), 1.);\n#include <colorspace_fragment>\n}` }))
  dome.frustumCulled = dome.visible = false; dome.renderOrder = -20; group.add(dome)
  if (fixed.length) {
    const rocks = new THREE.Mesh(kit.build(fixed), stone)
    rocks.castShadow = rocks.receiveShadow = true; group.add(rocks)
  }
  const loose = adrift.filter(parts => parts.length).map(parts => { const rocks = new THREE.Mesh(kit.build(parts), dim); rocks.renderOrder = -5; group.add(rocks); return rocks })
  return { group, land, scars, sun, blaze: power => { uniforms.uBlaze.value = power }, face: (x, z, lean) => { const down = uniforms.uDown.value, turned = Math.hypot(down.x - x, down.y - z) > .01; down.set(x, z); scars.lean.set(...lean); if (turned) develop() },
    simplify() {
      if (picture) return
      picture = new THREE.WebGLRenderTarget(MW * PRINT, MH * PRINT, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
      printed.value = picture.texture; develop(); plane.material = plain
    },
    look(eye, depth) { dome.visible = !!eye; if (eye) uniforms.uEye.value.set(eye[0], eye[1], eye[2], Math.max(.0001, depth)); else uniforms.uEye.value.w = 0 },
    restore() { print(renderer, plates, pattern); scars.renew(); develop() }, drift: (x, z) => { uniforms.uDrift.value.set((x - W / 2) * .42, (z - H / 2) * .42) },
    tick: time => { uniforms.uTime.value = pulse.time.value = time; loose.forEach((rocks, k) => { rocks.position.y = Math.sin(time * (.21 + k * .07) + k * 2) * .5 }) },
    dispose() { dome.geometry.dispose(); (dome.material as THREE.Material).dispose(); plane.geometry.dispose(); paint.dispose(); plain.dispose(); picture?.dispose(); stone.dispose(); dim.dispose(); mask.dispose(); plates.dispose(); scars.dispose() } }
}
