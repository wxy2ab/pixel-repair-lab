// Trees, bushes, grass, reeds and flowers. A crown is a cloud of small leaf pictures that always face the viewer but are
// lit as if they sat on a round ball, which gives soft, full trees for very little work.
import * as THREE from 'three'
import { isleById } from '../isles'
import { COURTS, dice, FIELDS, noise, POND, rimShare, river, riverGap, ROADS, roadLine, landOf, TREE, type LandId } from '../world'
import type { Leaf, SeasonLook } from './daylight'
import type { Turf } from './ground'
import { glenMaterial, OVER_ROOM, solidMaterial, type Look } from './look'
import { areaOf, BEDS, freeGround, plotsOn, pondGap, roadGap, slotsOn, type Area, type Relief } from './maps'

// ---- Leaf pictures ---------------------------------------------------------------------------------------------------
const CELL = 128
/** Four little pictures side by side: broad leaves, petals, needles and bare twigs. Brightness and shape only. */
function leafAtlas() {
  const w = CELL * 4, data = new Uint8Array(w * CELL * 4), roll = dice(4711)
  for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 205; data[i + 3] = 0 }
  const dab = (cell: number, cx: number, cy: number, angle: number, long: number, wide: number, tone: number, blunt: number, rib = .16) => {
    const c = Math.cos(angle), s = Math.sin(angle), reach = Math.max(long, wide) + 2
    for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(CELL, cy + reach); y++) for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(CELL, cx + reach); x++) {
      let cover = 0, u = 0, v = 0
      for (let k = 0; k < 4; k++) { const dx = x + (k % 2) * .5 + .25 - cx, dy = y + (k >> 1) * .5 + .25 - cy; u = (dx * c + dy * s) / long; v = (dy * c - dx * s) / wide; if (Math.abs(u) < 1 && Math.abs(v) < (1 - u * u) ** blunt) cover += .25 }
      if (!cover) continue
      const k = (y * w + cell * CELL + x) * 4, light = tone * (1 - rib * (1 - Math.min(1, Math.abs(v) * 5))) * (.9 + .12 * u) * (v > 0 ? 1.05 : .95)
      for (let n = 0; n < 3; n++) data[k + n] = data[k + n] * (1 - cover) + Math.min(255, light * 255) * cover
      data[k + 3] = Math.max(data[k + 3], cover * 255)
    }
  }
  const mid = CELL / 2, within = (r: number) => { const a = roll() * Math.PI * 2, d = Math.sqrt(roll()) * r; return [mid + Math.cos(a) * d, mid + Math.sin(a) * d, a] as const }
  for (let i = 0; i < 74; i++) { const [x, y, a] = within(mid - 17); dab(0, x, y, a + (roll() - .5) * 1.8, 11 + roll() * 5, 5.5 + roll() * 2.4, .62 + .4 * Math.min(1, i / 60) * (.7 + .3 * roll()), .75) }
  for (let i = 0; i < 40; i++) { const [x, y] = within(mid - 15), turn = roll() * 6, size = 5 + roll() * 2.6, tone = .74 + .28 * roll(); for (let p = 0; p < 5; p++) { const a = turn + p * Math.PI * .4; dab(1, x + Math.cos(a) * size * .8, y + Math.sin(a) * size * .8, a, size * .95, size * .62, tone, .5, .05) } dab(1, x, y, 0, 2, 2, .55, .5, 0) }
  for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + roll() * .2, len = mid * (.62 + .34 * roll()); for (let k = 0; k < 9; k++) { const t = .16 + k / 9 * .84, x = mid + Math.cos(a) * len * t, y = mid + Math.sin(a) * len * t; for (const s of [-1, 1]) dab(2, x, y, a + s * .55, 8.4, 1.55, .6 + .36 * t * (.7 + .3 * roll()), .4, 0) } }
  const twig = (x: number, y: number, a: number, len: number, wide: number, depth: number) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; dab(3, (x + ex) / 2, (y + ey) / 2, a, len / 2 + 1, wide, .7 + roll() * .25, .15, 0); if (depth) for (let i = 0; i < 3; i++) { const t = .4 + roll() * .6; twig(x + Math.cos(a) * len * t, y + Math.sin(a) * len * t, a + (roll() - .5) * 1.9, len * .62, wide * .7, depth - 1) } }
  for (let i = 0; i < 5; i++) twig(mid, mid + 34, -Math.PI / 2 + (i - 2) * .42, 34, 1.7, 3)
  const texture = new THREE.DataTexture(data, w, CELL); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.needsUpdate = true
  return texture
}

type Kind = Exclude<Leaf, 'great' | 'reed'> | 'vine'
type Blob = readonly [x: number, y: number, z: number, rx: number, ry: number]
type Crown = { cell: number; blobs: readonly Blob[]; cards: number; size: number; droop?: boolean; trunk: readonly (readonly [number, number, number, number])[][]; bark: [number, number, number] }
/** Shapes for a tree about as tall as the numbers say; trunks are lines of x, y, z and thickness. */
const CROWNS: Record<Kind, Crown> = {
  oak: { cell: 0, cards: 74, size: .92, bark: [.27, .18, .115], blobs: [[0, 2.7, 0, 1.18, .95], [-.75, 2.25, .2, .78, .66], [.78, 2.35, -.12, .8, .68], [.1, 3.35, -.1, .72, .55]], trunk: [[[0, -.2, 0, .24], [.04, .7, 0, .17], [0, 1.6, .02, .13], [.05, 2.7, 0, .06]], [[.02, 1.2, 0, .09], [-.6, 2, .15, .06], [-.95, 2.6, .2, .025]], [[.02, 1.35, 0, .09], [.6, 2.1, -.1, .055], [.95, 2.7, -.15, .025]]] },
  maple: { cell: 0, cards: 70, size: .9, bark: [.25, .15, .11], blobs: [[0, 2.35, 0, 1.05, 1.05], [.35, 3.15, .1, .78, .72], [-.55, 1.95, -.2, .7, .6]], trunk: [[[0, -.2, 0, .2], [-.05, .8, 0, .13], [.05, 1.9, 0, .1], [.2, 3, 0, .04]], [[0, 1.1, 0, .07], [.6, 1.9, .1, .045], [.85, 2.5, .1, .02]], [[0, 1, 0, .07], [-.55, 1.7, -.1, .045], [-.8, 2.3, -.1, .02]]] },
  birch: { cell: 0, cards: 54, size: .72, bark: [.72, .69, .62], blobs: [[0, 2.3, 0, .66, .85], [.12, 3.35, .05, .55, .75], [-.25, 1.75, .12, .5, .45]], trunk: [[[0, -.2, 0, .13], [.06, 1, 0, .1], [-.02, 2.2, 0, .075], [.08, 3.7, 0, .03]], [[0, 1.5, 0, .045], [.4, 2.2, .1, .02]], [[0, 1.9, 0, .045], [-.38, 2.6, .05, .02]]] },
  blossom: { cell: 1, cards: 72, size: .82, bark: [.23, .13, .12], blobs: [[0, 2.35, 0, 1.15, .66], [-.95, 2.05, .25, .72, .5], [.95, 2.15, .05, .75, .5], [.2, 2.75, -.35, .75, .42]], trunk: [[[0, -.2, 0, .21], [.1, .55, 0, .16], [-.04, 1.2, 0, .13], [.12, 2.1, 0, .06]], [[0, .95, 0, .11], [-.62, 1.6, .15, .07], [-1.15, 2.1, .25, .03]], [[0, 1.05, 0, .11], [.62, 1.65, 0, .07], [1.2, 2.15, .05, .03]], [[0, 1.2, 0, .08], [.1, 1.8, -.5, .05], [.2, 2.4, -.7, .025]]] },
  violet: { cell: 1, cards: 74, size: .82, bark: [.4, .35, .36], blobs: [[0, 2.65, 0, 1.18, .56], [-.92, 2.4, .3, .76, .46], [.96, 2.45, -.08, .78, .46], [.12, 3.02, -.22, .8, .42]], trunk: [[[0, -.2, 0, .19], [.07, .7, 0, .14], [-.03, 1.5, 0, .11], [.08, 2.6, 0, .05]], [[0, 1.15, 0, .09], [-.6, 1.85, .18, .06], [-1.08, 2.4, .3, .025]], [[0, 1.3, 0, .09], [.62, 1.95, -.05, .06], [1.15, 2.45, -.1, .025]], [[0, 1.5, 0, .07], [.1, 2.15, -.45, .045], [.2, 2.85, -.6, .02]]] },
  pine: { cell: 2, cards: 66, size: .92, bark: [.22, .135, .09], blobs: [[0, 1.05, 0, 1.12, .32], [0, 1.8, 0, .9, .34], [0, 2.55, 0, .68, .34], [0, 3.25, 0, .46, .32], [0, 3.95, 0, .22, .34]], trunk: [[[0, -.2, 0, .19], [0, 1.6, 0, .13], [0, 3.9, 0, .04]]] },
  willow: { cell: 0, cards: 96, size: .8, droop: true, bark: [.24, .18, .12], blobs: [[0, 2.75, 0, 1.15, .6], [-.7, 2.4, .3, .85, .5], [.75, 2.45, -.1, .85, .5]], trunk: [[[0, -.2, 0, .27], [.12, .7, 0, .2], [0, 1.7, 0, .15], [.1, 2.7, 0, .06]], [[0, 1.4, 0, .1], [-.7, 2.3, .2, .05]], [[0, 1.5, 0, .1], [.7, 2.35, 0, .05]]] },
  vine: { cell: 0, cards: 12, size: .5, droop: true, bark: [.24, .16, .1], blobs: [[0, .05, 0, .42, .18]], trunk: [[[0, -.1, 0, .03], [0, .1, 0, .02]]] },
  bush: { cell: 0, cards: 20, size: .62, bark: [.24, .16, .1], blobs: [[0, .34, 0, .5, .36], [.34, .26, .1, .32, .26], [-.32, .24, -.06, .32, .24]], trunk: [[[0, -.1, 0, .06], [0, .4, 0, .03]]] },
}
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const

export function crownGeometry(crown: Pick<Crown, 'cell' | 'blobs' | 'cards' | 'size' | 'droop'> & { /** Every blob is a cloud of its own, lit from above and dark below; leaves inside another cloud are left out. */ tiers?: boolean; /** More leaves, one by one: place and direction. */ more?: readonly (readonly [number, number, number, number, number, number])[] }, seed: number) {
  const roll = dice(seed), at: number[] = [], corner: number[] = [], normal: number[] = [], uv: number[] = [], own: number[] = [], index: number[] = []
  const area = crown.blobs.map(b => b[3] * (b[3] + b[4])), total = area.reduce((a, b) => a + b, 0), tops = Math.max(...crown.blobs.map(b => b[1] + b[4])), feet = Math.min(...crown.blobs.map(b => b[1] - b[4]))
  const put = (x: number, y: number, z: number, n: THREE.Vector3, size: number, turn: number, shade: number, tall = 1) => {
    const first = at.length / 3, c = Math.cos(turn), s = Math.sin(turn), tone = roll(), leave = roll()
    for (const [u, v] of CORNERS) { at.push(x, y, z); corner.push((u * c - v * s) * size, (u * s + v * c) * size * tall); normal.push(n.x, n.y, n.z); uv.push(u * .5 + .5, v * .5 + .5); own.push(tone, shade, leave) }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  for (const [i, b] of crown.blobs.entries()) {
    const n = Math.max(3, Math.round(crown.cards * area[i] / total))
    for (let k = 0; k < n; k++) {
      // Evenly spread directions, a little shaken, with few leaves underneath.
      const up = 1 - (k + .5) / n * 1.62, a = k * 2.39996 + i * 1.3 + roll() * .5, flat = Math.sqrt(Math.max(0, 1 - up * up)), d = new THREE.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat), r = .74 + .26 * roll()
      const x = b[0] + d.x * b[3] * r, y = b[1] + d.y * b[4] * r, z = b[2] + d.z * b[3] * r, high = (y - feet) / (tops - feet)
      if (crown.tiers && crown.blobs.some(o => o !== b && ((x - o[0]) / o[3]) ** 2 + ((y - o[1]) / o[4]) ** 2 + ((z - o[2]) / o[3]) ** 2 < .5)) continue
      const wide = crown.tiers ? .35 * 3.4 / tops * 2.2 : .35, nn = d.clone().multiplyScalar(crown.tiers ? 1 : .8).add(new THREE.Vector3(x * wide, .35, z * wide)).normalize(), shade = crown.tiers ? Math.min(1, .3 + .26 * high + .5 * (d.y * .5 + .5)) : Math.min(1, .42 + .4 * high + .22 * (d.y * .5 + .5))
      put(x, y, z, nn, crown.size * (.42 + .2 * roll()), crown.droop ? (roll() - .5) * .5 : roll() * 6.3, shade)
      // Long hanging strands.
      if (crown.droop && d.y < .55) { const fall = 1 + Math.floor(roll() * 3); for (let f = 1; f <= fall; f++) put(x * (1 + f * .05), y - f * .4, z * (1 + f * .05), nn, crown.size * (.38 - f * .03), (roll() - .5) * .3, shade * (.95 - f * .06), 1.25) }
    }
  }
  for (const q of crown.more ?? []) put(q[0], q[1], q[2], new THREE.Vector3(q[3], q[4], q[5]).normalize(), crown.size * (.2 + .1 * roll()), roll() * 6.3, .55 + .3 * roll())
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3)); g.setIndex(index)
  return g
}
/** One leaf picture that knows its own colour. */
export type Card = { x: number; y: number; z: number; n: readonly [number, number, number]; size: number; turn: number; shade: number; tone: readonly [number, number, number] }
/** Leaves that were placed one by one, for whatever grows over houses and gardens. */
export function crownCards(cards: readonly Card[], seed: number): THREE.BufferGeometry {
  const roll = dice(seed), n = cards.length, at = new Float32Array(n * 12), normal = new Float32Array(n * 12), tone = new Float32Array(n * 12), own = new Float32Array(n * 12), corner = new Float32Array(n * 8), uv = new Float32Array(n * 8), index = new Uint32Array(n * 6)
  for (const [i, q] of cards.entries()) {
    const c = Math.cos(q.turn), s = Math.sin(q.turn), len = Math.hypot(...q.n) || 1, mine = roll()
    for (const [k, [u, v]] of CORNERS.entries()) { const j = (i * 4 + k) * 3, h = (i * 4 + k) * 2; at.set([q.x, q.y, q.z], j); normal.set([q.n[0] / len, q.n[1] / len, q.n[2] / len], j); tone.set(q.tone, j); own.set([mine, q.shade, 1], j); corner[h] = (u * c - v * s) * q.size; corner[h + 1] = (u * s + v * c) * q.size; uv[h] = u * .5 + .5; uv[h + 1] = v * .5 + .5 }
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6)
  }
  const g = new THREE.BufferGeometry(); for (const [name, data, size] of [['position', at, 3], ['normal', normal, 3], ['tone', tone, 3], ['own', own, 3], ['corner', corner, 2], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.BufferAttribute(data, size)); g.setIndex(new THREE.BufferAttribute(index, 1)); if (n) { g.computeBoundingSphere(); g.boundingSphere!.radius += .6 } return g
}
/** Round tubes along lines; a couple of sides are enough at this size. */
export function trunkGeometry(lines: readonly (readonly (readonly [number, number, number, number])[])[], color: readonly [number, number, number], sides = 6) {
  const xyz: number[] = [], normal: number[] = [], col: number[] = [], kind: number[] = [], index: number[] = [], up = new THREE.Vector3(), side = new THREE.Vector3(), other = new THREE.Vector3()
  for (const line of lines) { const first = xyz.length / 3
    for (const [i, p] of line.entries()) { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]; up.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); side.crossVectors(up, Math.abs(up.x) < .8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).normalize(); other.crossVectors(up, side)
      for (let k = 0; k <= sides; k++) { const t = k / sides * Math.PI * 2, nx = side.x * Math.cos(t) + other.x * Math.sin(t), ny = side.y * Math.cos(t) + other.y * Math.sin(t), nz = side.z * Math.cos(t) + other.z * Math.sin(t); xyz.push(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3]); normal.push(nx, ny, nz); col.push(...color); kind.push(8, 0, .72 + .28 * Math.min(1, i / 2)); if (i && k) { const q = first + i * (sides + 1) + k; index.push(q - sides - 2, q - sides - 1, q - 1, q - 1, q - sides - 1, q) } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3)); g.setIndex(index)
  return g
}

const LEAF_VERTEX = /* glsl */`
  attribute vec2 corner; attribute vec3 own; varying vec2 vUv; varying vec3 vOwn; varying float vBare; varying vec2 vSpell; varying float vCharm; uniform float uBare, uFlutter, uSwing;
  vec3 leafPlace(out vec4 mv) {
    mat4 im = modelMatrix; float grown = 1.;
    #ifdef USE_INSTANCING
      im = modelMatrix * instanceMatrix; grown += uGrown;
    #endif
    vec4 w = im * vec4(position, 1.); w.xyz = mix(im[3].xyz, w.xyz, grown); float scale = length(im[1].xyz) * grown, high = w.y - im[3].y;
    // A blessing brings back lost leaves, and that of summer makes every crown swell.
    vSpell = spell(w.xz); vCharm = charm(im[3].xz).g; float lush = vSpell.x * uGift.y; w.xyz += vec3(w.x - im[3].x, high * .4, w.z - im[3].z) * lush * .15;
    w.xyz = swayed(w.xyz, high * uSwing); vOwn = own; vUv = uv;
    // Leaves drop one by one; some of the cards stay as bare twigs.
    float gone = step(own.z, uBare * 1.02 * (1. - vSpell.x * (1. - uGift.w))); vBare = gone * step(.42, fract(own.z * 7.3)); float size = scale * mix(1., vBare, gone) * (1. + .3 * lush + .3 * vSpell.y);
    // Vines go up with a roof that is taken off, and so do branches that hang over it.
    float off = overRoom(w.xyz); w.y += off * 2.6; size *= 1. - off;
    float turn = sin(uTime * 1.9 + own.x * 40. + w.x) * (.05 + uWind.z * .12) * uFlutter; vec2 c = vec2(corner.x * cos(turn) - corner.y * sin(turn), corner.x * sin(turn) + corner.y * cos(turn));
    mv = viewMatrix * w; mv.xy += c * size; mv.z += corner.y * .12 * size; return w.xyz;
  }`
export function leafMaterial(look: Look, atlas: THREE.Texture, cell: number, tints: readonly [THREE.Color, THREE.Color], bare: { value: number }, direct: boolean, twinkle = false, more: { /** Colours under a blessing; without them the leaves only catch its light. */ blessed?: readonly [THREE.Color, THREE.Color]; /** Every card has a colour of its own. */ toned?: boolean; /** How far the leaves lean in the wind. */ swing?: number; /** Between which heights the light of the great tree fades, and how far its leaves open up for whatever lies behind. */ glow?: { value: THREE.Vector2 }; veil?: { value: THREE.Vector3 }; /** How much of it glitters by day and by night, as if it were cut from glass. */ gleam?: number } = {}) {
  return glenMaterial(look, {
    direct, extra: { uLeaf: { value: atlas }, uCell: { value: cell }, uA: { value: tints[0] }, uB: { value: tints[1] }, uC: { value: (more.blessed ?? tints)[0] }, uD: { value: (more.blessed ?? tints)[1] }, uBare: bare, uFlutter: { value: 1 }, uSwing: { value: more.swing ?? .55 }, ...(twinkle ? { uGlow: more.glow ?? { value: new THREE.Vector2(7.2, 12.5) } } : {}), ...(more.veil ? { uVeil: more.veil } : {}) }, defines: { ...(twinkle ? { TWINKLE: 1 } : {}), ...(more.veil ? { VEIL: 1 } : {}), ...(more.toned ? { TONED: 1 } : {}), ...(more.gleam ? { GLASS: more.gleam.toFixed(2) } : {}) },
    vertex: LEAF_VERTEX + /* glsl */`
      varying vec3 vTone;
      #ifdef TONED
        attribute vec3 tone;
      #endif
      void main() {
        vec4 mv; vec3 w = leafPlace(mv); vec3 n = normal;
        #ifdef USE_INSTANCING
          n = normalize(mat3(instanceMatrix) * n);
        #endif
        vTone = vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          vTone = instanceColor;
        #endif
        #ifdef TONED
          vTone = tone;
        #endif
        place(vec4(w, 1.), n); vWorld = w + (vec4(corner, 0., 0.) * viewMatrix).xyz; vDepth = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */`
      varying vec2 vUv, vSpell; varying vec3 vOwn, vTone; varying float vBare, vCharm; uniform sampler2D uLeaf; uniform float uCell; uniform vec3 uA, uB, uC, uD;
      #ifdef TWINKLE
        uniform vec2 uGlow;
      #endif
      #ifdef VEIL
        uniform vec3 uVeil;
      #endif
      #ifndef TWINKLE
        uniform vec3 uPeep;
      #endif
      void main() {
        #ifdef VEIL
          // What the player looks at behind the tree shows through: strength, distance and half the width of the opening.
          if (uVeil.x > .01) { vec3 q = (viewMatrix * vec4(vWorld, 1.)).xyz; float r = length(q.xy / -q.z) * uVeil.y / uVeil.z; if (-q.z < uVeil.y && rnd(gl_FragCoord.xy + 7.) < uVeil.x * .93 * smoothstep(1.15, .7, r)) discard; }
        #endif
        #ifndef TWINKLE
          if (uPeep.x > .01 && vDepth < uPeep.y) { vec3 q = (viewMatrix * vec4(vWorld, 1.)).xyz; if (rnd(gl_FragCoord.xy + 3.) < uPeep.x * .95 * smoothstep(1.3, .7, length(q.xy / -q.z) * uPeep.y / uPeep.z)) discard; }
        #endif
        vec2 q = clamp(vUv, .012, .988); float cell = mix(uCell, 3., step(.5, vBare)); vec4 t = texture2D(uLeaf, vec2((q.x + cell) * .25, q.y));
        // Leaf pictures thin out with distance; pull their outline back.
        vec2 d = fwidth(vUv) * ${CELL.toFixed(1)}; float lod = max(0., log2(max(d.x, d.y))); float a = t.a * (1. + lod * .32);
        // The alpha channel carries the blur of the lens, so outlines are softened with a little noise instead.
        float far = clamp(lod * .4, 0., 1.) * step(.5, vBare); if (a < .5 - far * .16 + (rnd(gl_FragCoord.xy) - .5) * mix(.34, .12, far)) discard;
        vec3 n = normalize(vN + vec3(vUv.x - .5, 0., vUv.y - .5) * .3), col = mix(uA, uB, vOwn.x * .75 + t.r * .25) * vTone * (.62 + .5 * t.r);
        if (vSpell.x > .001) col = mix(col, mix(uC, uD, vOwn.x * .75 + t.r * .25) * mix(vec3(1.), vTone, .6) * (.66 + .46 * t.r), vSpell.x);
        float shade = vOwn.y; if (vBare > .5) { col = mix(vec3(.2, .14, .11) * (.7 + .6 * t.r), vec3(.27, .235, .23), far); col = mix(col, uD, vSpell.x * uGift.w * .8); shade = min(1., shade + .2); }
        float snow = smoothstep(.25, .7, snowAt(vSpell.x) * (1. - .72 * vSpell.x) * (.45 + n.y * .75) + (vOwn.x - .5) * .3 * (1. - far * .7)) * max(step(.3, t.r), far); col = mix(col, SNOW, snow * mix(.82, .6 - far * .12, vBare));
        vec3 light = lit(col, n, .5, shade * shade * .9 + .1);
        // Sun shining through from behind.
        vec3 eye = normalize(vWorld - cameraPosition); float through = pow(max(dot(eye, uSun), 0.), 3.) * .6 + .05; light += col * uSunCol * through * shade * (1. - snow) * cloudShade(vWorld.xz) * vec3(1., 1.05, .7);
        #ifdef TWINKLE
          // The great tree keeps a light of its own, warmest low in the crown.
          light += col * mix(vec3(1.55, 1.12, .42), uAura * .8, vSpell.x) * uNight * (.16 + .5 * smoothstep(uGlow.y, uGlow.x, vWorld.y)) * (.55 + .45 * shade);
          float spark = step(.955, fract(vOwn.z * 53. + floor(uTime * .35 + vOwn.x * 9.) * .37)) * smoothstep(.2, .0, length(vUv - .5)); light += vec3(1.6, 1.25, .45) * spark * uNight * 5.;
        #endif
        // Leaf after leaf lights up: always a few in a well kept wood, all over the place under a blessing.
        float gleam = max(vCharm * (.2 + .8 * uNight), vSpell.x);
        #ifdef GLASS
          gleam = max(gleam, GLASS); light += (uSky * .5 + vec3(.1, .16, .24) * uNight) * pow(1. - abs(dot(n, eye)), 2.) * shade;
        #endif
        if (gleam > .01) {
          float beat = uTime * (.45 + .5 * fract(vOwn.z * 7.)) + vOwn.z * 40., one = step(1. - (.2 - .07 * vSpell.x) * gleam, fract(vOwn.z * 53. + floor(beat) * .37)) * sin(3.1416 * fract(beat)), wave = pow(.5 + .5 * sin(vWorld.x * .13 + vWorld.z * .1 + vWorld.y * .16 - uTime * .85), 5.);
          vec3 hue = mix(mix(vec3(1.5, 1.05, .42), mix(vec3(1.35, .6, .85), vec3(.55, 1.35, .95), step(.75, vOwn.x)), step(.5, vOwn.x)), mix(uAura * 1.5, vec3(1.7, 1.35, .7), step(.62, fract(vOwn.x * 5.3))), vSpell.x);
          #ifdef GLASS
            hue = mix(vec3(.75, 1.25, 1.75), vec3(1.5, 1.4, 1.6), step(.55, vOwn.x));
          #endif
          float fine = 1. / (.0016 + dot(fwidth(vUv), fwidth(vUv)) * 1.6), dots = 0., thrift = pow(.0016 * fine, .52); for (int k = 0; k < 3; k++) { vec2 o = vUv - .5 - (vec2(fract(vOwn.z * (91. + float(k) * 37.)), fract(vOwn.z * (57. + float(k) * 71.))) - .5) * .62; dots += (exp(-dot(o, o) * fine) + mix(.1, .025, vSpell.x) * exp(-dot(o, o) * 60.)) * thrift; }
          light += hue * one * (1. - .68 * vSpell.x * uGift.y) * (dots * 4.6 + .03 * vSpell.x) * (.55 + .75 * uNight); light += (col * 1.5 + hue * .1) * wave * (vCharm * .55 * uNight + vSpell.x * .4 * (.35 + .65 * uNight)) * shade;
        }
        light += (uAura * .5 + col * uAura * 1.4) * vSpell.y * (.35 + .65 * shade);
        finish(light);
      }`,
  })
}
/** The shadow of a crown: the same cards, turned to the sun. */
export function leafDepth(look: Look, atlas: THREE.Texture, cell: number, bare: { value: number }, swing = .55, /** Share of the leaves that let the light through. */ thin: { value: number } = { value: 0 }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look, uLeaf: { value: atlas }, uCell: { value: cell }, uBare: bare, uFlutter: { value: 0 }, uSwing: { value: swing }, uThin: thin }, side: THREE.DoubleSide,
    vertexShader: `#include <common>\n uniform float uTime, uNight, uSnow, uWet, uExposure, uGrown; uniform vec3 uWind; uniform vec4 uGust;\n varying vec2 vZW; uniform float uThin; uniform vec4 uGift; vec3 swayed(vec3 w, float h) { return w; } vec2 spell(vec2 p) { return vec2(0.); } vec4 charm(vec2 p) { return vec4(0.); } ${OVER_ROOM} ${LEAF_VERTEX} void main() { vec4 mv; leafPlace(mv); gl_Position = projectionMatrix * mv; if (fract(own.x * 37.7) < uThin) gl_Position = vec4(2., 2., 2., 1.); vZW = gl_Position.zw; }`,
    fragmentShader: `#include <packing>\n varying vec2 vUv; varying vec3 vOwn; varying float vBare; varying vec2 vZW; uniform sampler2D uLeaf; uniform float uCell; void main() { float cell = mix(uCell, 3., step(.5, vBare)); if (texture2D(uLeaf, vec2((clamp(vUv, .012, .988).x + cell) * .25, clamp(vUv.y, .012, .988))).a < .45) discard; gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }`,
  })
}

// ---- Where everything grows ------------------------------------------------------------------------------------------
export type Tree = { kind: Kind; x: number; z: number; s: number; turn: number; tone: number }
/** The patch of shade under a tree. */
export const shadeOf = (t: Tree) => ({ x: t.x, z: t.z, r: t.kind === 'bush' ? .5 * t.s : 1.1 * t.s })
type Setter = (kind: Kind, x: number, z: number, s: number) => void
/** Trees follow the land: pines on the heights, birches at the edge of the wood, willows by the water, blossom near homes. */
export function plantTrees(relief: Relief, land: LandId): Tree[] {
  const roll = dice(20260 + land.length * 97 + land.charCodeAt(0)), out: Tree[] = [], glen = land === 'glen', grid = relief.of(land), area = areaOf(land)
  const add: Setter = (kind, x, z, s) => out.push({ kind, x, z, s, turn: roll() * 6.28, tone: roll() })
  const apart = (x: number, z: number, d: number) => out.every(t => Math.hypot(t.x - x, t.z - z) > d * (t.kind === 'bush' ? .6 : 1))
  const wild = (n: number, x0: number, x1: number, z0: number, z1: number, gap: number, pick: (x: number, z: number, h: number) => Kind | undefined, size = 1) => {
    for (let i = 0; i < n; i++) { const x = x0 + roll() * (x1 - x0), z = z0 + roll() * (z1 - z0); if (!freeGround(x, z, glen ? .8 : .5) || roadGap(x, z) < (glen ? .9 : .65) || !apart(x, z, gap)) continue; const h = grid.at(x, z); if (relief.slope(x, z, grid).y < .74) continue; const kind = pick(x, z, h); if (kind) add(kind, x, z, size * (.82 + .36 * roll())) }
  }
  const row = (kind: Kind, x0: number, z0: number, nx: number, nz: number, gap: number, s: number) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + i * gap, z = z0 + j * gap; if (freeGround(x, z, .45) && roadGap(x, z) > .5) add(kind, x, z, s * (.92 + .16 * roll())) } }
  const set = (list: readonly (readonly [Kind, number, number, number])[]) => { for (const [kind, x, z, s] of list) if (freeGround(x, z, .5)) add(kind, x, z, s) }
  const wood = (x: number, z: number) => noise(x * .13 + 4, z * .13)
  if (land === 'glen') {
    // Set by hand: gardens, avenue and river bank.
    set([['blossom', .2, 5.9, 1.05], ['blossom', 9.6, -.9, .95], ['blossom', -6.8, -1.9, 1.1], ['blossom', 15.6, .1, .95], ['blossom', 23, -5.6, .9], ['blossom', -13.8, 5.7, .95], ['blossom', 6.8, -8.8, 1], ['maple', 16.3, 12.9, 1.05], ['maple', 24.2, 9.6, 1], ['maple', -13.3, .5, .95], ['maple', 9.2, -7.9, .9], ['maple', 31.4, 11.6, 1.05],
      ['willow', -13.9, 13.4, 1.2], ['willow', -7, -6.9, 1.1], ['willow', -3.9, 18.6, 1.1], ['willow', -13.2, -2.6, 1.05], ['willow', -14.6, 19.6, 1.05], ['willow', -13.4, -16.2, 1.1],
      ['oak', -30.8, 3.6, 1.1], ['oak', 31.2, 1.4, 1.1], ['oak', -18.7, 19.6, 1], ['oak', 24.4, 16.8, .95], ['birch', 18.4, 12.2, 1], ['birch', 17.6, 13.4, .9], ['birch', 31.8, 4.6, 1], ['birch', -31.8, 13.8, 1]])
    // An orchard in rows on the sunny side.
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = 29.6 + i * 1.75, z = -8.4 + j * 1.9; if (freeGround(x, z, .4)) add('blossom', x, z, .72) }
    wild(420, -33, -13.4, -26, -9.6, 1.75, (x, z, h) => Math.hypot(x + 26.4, z + 14) < 2.3 || Math.hypot(x + 20.4, z + 15.4) < 1.6 ? undefined : h > 4.6 || wood(x, z) > .62 ? 'pine' : roadGap(x, z) < 2.2 || roll() < .22 ? 'birch' : wood(x, z) > .3 ? 'oak' : 'pine')
    wild(300, -12, 23, -26.4, -17.5, 1.8, (x, z, h) => Math.hypot(x - TREE.x, z - TREE.z) < 7.4 || Math.hypot(x - 14.6, z + 17.6) < 1.8 ? undefined : h > 2.9 || wood(x, z) > .58 ? 'pine' : roll() < .3 ? 'birch' : 'oak')
    wild(150, 20, 33.4, -26, -11.5, 2, (x, z, h) => Math.hypot(x - 31.4, z + 16.6) < 2.6 ? undefined : h > 3.4 ? 'pine' : 'birch')
    wild(70, -33.4, -23, -9, 4, 2.3, (x, z) => Math.hypot(x + 30.7, z + 11.6) < 3 ? undefined : roll() < .5 ? 'oak' : 'birch')
    wild(60, 28, 33.4, -6, 20, 2.4, (_x, z) => z > 13 ? 'birch' : 'oak', .9)
    wild(40, -33.4, -28, 13, 22, 2.3, () => 'oak', .85)
  }
  if (land === 'wish') {
    // Willows lean over the pond, birches ring the shrine.
    for (let i = 0; i < 7; i++) { const a = i * .93 + 1.9, x = POND.x + Math.cos(a) * (POND.rx + 1.5), z = POND.z + Math.sin(a) * (POND.rz + 1.3); if (freeGround(x, z, .3) && roadGap(x, z) > .5) add('willow', x, z, 1 + roll() * .25) }
    set([['blossom', -57.6, -2.4, 1], ['blossom', -66.6, -2.6, .95], ['maple', -55, 6, .95], ['willow', -49.2, 8.2, 1.05], ['blossom', -64, 7.6, .9]])
    wild(500, area.x0, area.x1, -15, -7, 1.6, () => roll() < .7 ? 'birch' : 'oak'); wild(600, area.x0, area.x1, -7, 20, 2.1, (x, z) => pondGap(x, z) < 3 ? 'willow' : roll() < .6 ? 'birch' : 'blossom', .92)
  }
  if (land === 'herb') {
    row('blossom', 66.6, 9.6, 8, 5, 1.95, .74)
    set([['maple', 56.4, -7, 1], ['oak', 68, -8.6, 1.1], ['maple', 57, -.6, .9]])
    wild(600, 64, area.x1, area.z0, -4, 1.65, (_x, _z, h) => h > 2.1 && roll() < .6 ? 'oak' : 'birch', 1.05); wild(500, area.x0, area.x1, -15, 19, 2.2, () => roll() < .5 ? 'oak' : 'maple', .92)
  }
  if (land === 'mount') {
    set([['maple', -1.6, -55, 1.1], ['maple', 9.4, -55.6, 1.1], ['maple', -.6, -44.4, .95], ['maple', 10.6, -41.6, 1], ['maple', 12.4, -52, 1.05], ['maple', .4, -61.4, 1], ['maple', 8, -61.6, 1.05]])
    // Tea grows in curved rows round the tea garden.
    for (let r = 4.4; r < 9.4; r += .98) for (let a = 0; a < 6.28; a += .6 / r) { const x = -11 + Math.cos(a) * r, z = -55.2 + Math.sin(a) * r; if (x < -5.6 && z < -49.8 && freeGround(x, z, .3) && roadGap(x, z) > .5 && relief.slope(x, z, grid).y > .72) add('bush', x, z, .56 + roll() * .08) }
    wild(900, area.x0, area.x1, area.z0, -59, 1.5, (x, z, h) => Math.abs(x - 4) < 5 && z > -64.6 ? undefined : h > 6.6 || roll() < .7 ? 'pine' : 'maple'); wild(500, area.x0, area.x1, -59, -37, 2, () => roll() < .7 ? 'pine' : 'maple', .92)
  }
  if (land === 'haven') {
    set([['pine', 59.4, -51.6, 1], ['pine', 69.4, -53.2, .95], ['maple', 60.4, -46.2, .85]])
    wild(500, area.x0, area.x1, area.z0, -47, 1.9, () => roll() < .75 ? 'pine' : 'birch', .85); wild(260, area.x0, area.x1, -47, -27, 3, () => roll() < .5 ? 'pine' : 'maple', .72)
  }
  if (land === 'star') {
    set([['violet', -58, -45.8, 1.1], ['violet', -66.4, -45.4, 1.05], ['willow', -58.2, -37.6, 1], ['violet', -66.6, -32.4, 1]])
    wild(600, area.x0, area.x1, area.z0, -46, 1.6, () => roll() < .8 ? 'birch' : 'willow', 1.04); wild(500, area.x0, area.x1, -46, -26, 2.1, (x, z) => noise(x * .31 + 70, z * .31) > .46 ? 'violet' : 'birch', .95)
  }
  // Bushes hug walls, banks and the edge of the woods.
  const many = glen ? 120 : out.filter(t => t.kind === 'bush').length + 34, homes = plotsOn(land)
  for (let i = 0; i < (glen ? 1500 : 700) && out.filter(t => t.kind === 'bush').length < many; i++) {
    const x = area.x0 + 1 + roll() * (area.x1 - area.x0 - 2), z = area.z0 + 1 + roll() * (area.z1 - area.z0 - 1); if (!freeGround(x, z, .3) || roadGap(x, z) < .45 || !apart(x, z, 1)) continue
    const near = Math.min(...homes.map(p => Math.abs(Math.hypot(x - p.x, z - p.z) - Math.max(p.w, p.d) * .72))), bank = glen ? riverGap(x, z) : land === 'wish' ? pondGap(x, z) + .3 : 9, wooded = out.some(t => t.kind !== 'bush' && Math.hypot(t.x - x, t.z - z) < 1.9)
    if (near < .5 && roll() < .6 || bank > .7 && bank < 1.5 && roll() < .28 || wooded && roll() < .3) add('bush', x, z, .7 + roll() * .55)
  }
  return out
}
/** Where young trees stand once the town plants its avenues: on both sides of the streets, in step. */
export function avenue(land: LandId, others: readonly Tree[]): Tree[] {
  const roll = dice(811 + land.charCodeAt(1)), out: Tree[] = [], kinds: Record<LandId, readonly Kind[]> = { glen: ['blossom', 'maple'], wish: ['blossom'], herb: ['blossom', 'maple'], mount: ['maple'], haven: ['birch'], star: ['violet'] }
  for (const road of ROADS) {
    if (landOf(road.a) !== land || landOf(road.b) !== land || road.wide < 1.3 || road.plot) continue
    const line = roadLine(road), kind = kinds[land][out.length % kinds[land].length]; let left = 1.7
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz); if (!len) continue; left -= len; if (left > 0) continue; left = 3.3
      for (const side of [-1, 1]) { const off = road.wide / 2 + .82, x = b.x - dz / len * off * side, z = b.z + dx / len * off * side; if (freeGround(x, z, .28) && roadGap(x, z) > .5 && [...others, ...out].every(t => Math.hypot(t.x - x, t.z - z) > (t.kind === 'bush' ? .9 : 1.7))) out.push({ kind, x, z, s: .66 + roll() * .1, turn: roll() * 6.28, tone: roll() }) }
    }
  }
  return out
}

/** Leaves of an isle keep to its own hue. */
const HUES: Readonly<Record<LandId, readonly [number, number, number]>> = { glen: [1, 1, 1], wish: [.92, 1.04, 1.04], herb: [1.04, 1.06, .86], mount: [1, 1, 1], haven: [1.08, 1, .9], star: [.94, 1.06, 1.5] }
type Sort = { leaves: THREE.BufferGeometry; wood: THREE.BufferGeometry; skin: THREE.ShaderMaterial; shade: THREE.Material }
/** Leaves that no season changes. */
export type Dress = { id: string; tints: (kind: Kind) => readonly [THREE.Color, THREE.Color]; gleam?: number }
/** Everything that grows, for all lands: shapes and materials are made once and shared. */
export class Plants {
  readonly atlas = leafAtlas(); readonly bloom = { value: 1 }; private readonly bares = new Map<Kind, { value: number }>(); private readonly sorts = new Map<string, Sort>(); private bare = 0
  private readonly tuft: THREE.BufferGeometry; private readonly tall: THREE.BufferGeometry; private readonly reed: THREE.BufferGeometry; private readonly bud: THREE.BufferGeometry; private readonly budSkin: THREE.Material
  constructor(private readonly look: Look, private readonly season: SeasonLook, private readonly trunk: THREE.Material, private readonly night: { value: number }, private readonly options: { direct: boolean; rich: number }) {
    const roll = dice(5150), blade = (n: number, high: number, wide: number, spread: number, lean: number) => {
      const xyz: number[] = [], index: number[] = [], tip: number[] = []
      for (let i = 0; i < n; i++) { const a = i / n * 6.28 + roll(), r = spread * Math.sqrt(roll()), x = Math.cos(a) * r, z = Math.sin(a) * r, t = roll() * 3.14, h = high * (.6 + .5 * roll()), bx = Math.cos(t) * wide, bz = Math.sin(t) * wide, l = lean * (.4 + roll()); const f = xyz.length / 3; xyz.push(x - bx, 0, z - bz, x + bx, 0, z + bz, x + Math.cos(a) * l, h, z + Math.sin(a) * l); tip.push(0, 0, 1); index.push(f, f + 1, f + 2) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(index); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(xyz.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g
    }
    this.tuft = blade(7, .3, .035, .17, .1); this.tall = blade(9, .62, .028, .2, .14)
    this.reed = trunkGeometry(Array.from({ length: 6 }, (_, i): [number, number, number, number][] => { const a = i * 1.1, r = .07 + i * .025, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .7 + (i % 3) * .2; return [[x, 0, z, .014], [x * 1.3, h * .7, z * 1.3, .012], [x * 1.4, h * .72, z * 1.4, .035], [x * 1.5, h, z * 1.5, .03]] }), [.42, .4, .16], 4)
    // Wild flowers: a stem and a five-pointed head, gathered in drifts.
    const petals: number[] = [], pc: number[] = [], pi: number[] = []
    for (let k = 0; k < 5; k++) { const a = k * 1.2566, f = petals.length / 3; petals.push(0, .3, 0, Math.cos(a - .5) * .062, .315, Math.sin(a - .5) * .062, Math.cos(a) * .1, .3, Math.sin(a) * .1, Math.cos(a + .5) * .062, .315, Math.sin(a + .5) * .062); pc.push(.6, 1, 1, 1); pi.push(f, f + 2, f + 1, f, f + 3, f + 2) }
    { const f = petals.length / 3; petals.push(-.012, 0, 0, .012, 0, 0, 0, .3, 0, 0, 0, -.012, 0, 0, .012, 0, .3, 0); pc.push(0, 0, 0, 0, 0, 0); pi.push(f, f + 1, f + 2, f + 3, f + 4, f + 5) }
    this.bud = new THREE.BufferGeometry(); this.bud.setAttribute('position', new THREE.Float32BufferAttribute(petals, 3)); this.bud.setAttribute('head', new THREE.Float32BufferAttribute(pc, 1)); this.bud.setIndex(pi); this.bud.setAttribute('normal', new THREE.Float32BufferAttribute(petals.map((_, i) => i % 3 === 1 ? 1 : 0), 3))
    this.budSkin = glenMaterial(look, { direct: options.direct, side: THREE.DoubleSide, extra: { uBloom: this.bloom, uStem: { value: season.grassB } },
      vertex: 'attribute float head; varying float vHead; varying vec3 vTone; uniform float uBloom; void main() { vHead = head; vTone = vec3(1.);\n#ifdef USE_INSTANCING_COLOR\n vTone = instanceColor;\n#endif\n vec2 gift = spell(instanceMatrix[3].xz); float grow = (1. + .5 * gift.x * (uGift.x + uGift.y)) * smoothstep(0., .3, max(uBloom, gift.x * (1. - uGift.w)) - fract(instanceMatrix[3].x * 3.7) * .7); vec4 w = modelMatrix * instanceMatrix * vec4(position * vec3(mix(1., grow, step(.5, head)), grow, mix(1., grow, step(.5, head))), 1.); w.xyz = swayed(w.xyz, position.y * 3.); place(w, vec3(0., 1., 0.)); }',
      fragment: 'uniform vec3 uStem; varying float vHead; varying vec3 vTone; void main() { vec3 col = mix(uStem, mix(vec3(.95, .7, .16), vTone, smoothstep(.66, .8, vHead)), step(.3, vHead)); finish(lit(col, normalize(vec3(0., 1., 0.) + (vWorld - cameraPosition) * -.006), .4, 1.)); }' })
  }
  private sort(kind: Kind, dress?: Dress): Sort {
    let s = this.sorts.get(dress ? dress.id + kind : kind); if (s) return s
    if (dress) {
      const { leaves, wood } = this.sort(kind), { look, season, options: { direct } } = this, { cell } = CROWNS[kind], bare = { value: 0 }, skin = leafMaterial(look, this.atlas, cell, dress.tints(kind), bare, direct, false, { blessed: season.blessed[kind === 'vine' ? 'bush' : kind], gleam: dress.gleam }); skin.shadowSide = THREE.DoubleSide
      s = { leaves, wood, skin, shade: leafDepth(look, this.atlas, cell, bare) }; this.sorts.set(dress.id + kind, s); return s
    }
    const { look, season, options: { direct, rich } } = this, crown = CROWNS[kind], bare = { value: this.bareness(kind) }; this.bares.set(kind, bare)
    const skin = leafMaterial(look, this.atlas, crown.cell, season.leaves[kind === 'vine' ? 'bush' : kind], bare, direct, false, { blessed: season.blessed[kind === 'vine' ? 'bush' : kind] }); skin.shadowSide = THREE.DoubleSide
    s = { leaves: crownGeometry({ ...crown, cards: Math.round(crown.cards * rich) }, 90 + kind.length * 7), wood: trunkGeometry(crown.trunk, crown.bark), skin, shade: leafDepth(look, this.atlas, crown.cell, bare) }; this.sorts.set(kind, s); return s
  }
  private bareness(kind: Kind) { return kind === 'pine' ? 0 : kind === 'bush' || kind === 'vine' ? this.bare * .6 : this.bare }
  setBare(bare: number) { this.bare = bare; for (const [kind, v] of this.bares) v.value = this.bareness(kind) }
  /** Puts trees on a land. `round` tells the picture when none of them can be seen. */
  stand(list: readonly Tree[], land: LandId, y: (x: number, z: number) => number, round?: THREE.Sphere, dress?: Dress): THREE.InstancedMesh[] {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), out: THREE.InstancedMesh[] = []
    for (const kind of new Set(list.map(t => t.kind))) {
      const hue = HUES[kind === 'violet' ? 'glen' : land], some = list.filter(t => t.kind === kind), s = this.sort(kind, dress), leaves = new THREE.InstancedMesh(s.leaves, s.skin, some.length), wood = new THREE.InstancedMesh(s.wood, this.trunk, some.length)
      for (const [i, t] of some.entries()) { m.compose(new THREE.Vector3(t.x, y(t.x, t.z) - .04, t.z), q.setFromAxisAngle(up, t.turn), new THREE.Vector3(t.s, t.s * (.94 + t.tone * .16), t.s)); leaves.setMatrixAt(i, m); wood.setMatrixAt(i, m); leaves.setColorAt(i, c.setRGB((.86 + t.tone * .28) * hue[0], (.9 + (1 - t.tone) * .2) * hue[1], (.88 + ((t.tone * 7) % 1) * .2) * hue[2])) }
      leaves.customDepthMaterial = s.shade; leaves.castShadow = wood.castShadow = leaves.receiveShadow = true; leaves.renderOrder = 2
      for (const mesh of kind === 'vine' ? [leaves] : [leaves, wood]) { if (round) mesh.boundingSphere = round; else mesh.frustumCulled = false; out.push(mesh) }
    }
    return out
  }
  private blades(turf: Turf) {
    // A blade can be thinner than a pixel. Its values then run past both ends, so the shader clamps them.
    return glenMaterial(this.look, {
      direct: this.options.direct, side: THREE.DoubleSide, extra: { uGrassA: { value: this.season.grassA }, uGrassB: { value: this.season.grassB }, uGrassC: { value: this.season.grassC }, uBase: { value: turf.base }, uTheme: { value: turf.theme } },
      vertex: 'attribute float tip; varying float vTip; varying vec3 vRoot; varying vec2 vSpell; void main() { vRoot = instanceMatrix[3].xyz; vSpell = spell(vRoot.xz); vec4 w = modelMatrix * instanceMatrix * vec4(position * (1. + .35 * vSpell.x * uGift.y + .4 * vSpell.y), 1.); vTip = tip; w.y -= snowAt(vSpell.x) * tip * .1; w.xyz = swayed(w.xyz, tip * 1.5); place(w, vec3(0., 1., 0.)); }',
      fragment: /* glsl */`
        uniform vec3 uGrassA, uGrassB, uGrassC, uBase; uniform vec4 uTheme; varying float vTip; varying vec3 vRoot; varying vec2 vSpell;
        void main() { float tip = clamp(vTip, 0., 1.); vec2 p = vRoot.xz; vec4 a = nz(p * .017), b = nz(p * .083), c = nz(p * .39 + .3); float lush = smoothstep(2.4, .5, vRoot.y - uBase.x) * .35 + a.r * .55 + b.r * .3; vec3 col = mix(uGrassC, uGrassA, smoothstep(.12, .5, lush)); col = mix(col, uGrassB, smoothstep(.5, .92, lush)); col = mix(col, uTheme.rgb * dot(col, vec3(.3, .6, .1)), uTheme.a); col *= (.8 + .24 * c.r + .08) * mix(.72, 1.34, tip); col = mix(col, meadowGift(col), vSpell.x); col = mix(col, SNOW, smoothstep(.3, .9, snowAt(vSpell.x) * 1.2 - b.r * .3) * (.35 + .65 * tip)); vec3 light = lit(col, normalize(vec3(0., 1., 0.) + vec3(c.r - .5, 0., b.g - .5) * .3), .12, 1.); float beat = uTime * .7 + rnd(vRoot.xz) * 30.; light += uAura * tip * (vSpell.y * .5 + vSpell.x * step(.93, rnd(vRoot.xz + floor(beat))) * sin(3.1416 * fract(beat)) * 2.4); finish(light); }`,
    })
  }
  /** Grass on the coast, where nobody keeps a garden. `where` tells how thickly it grows. */
  verge(turf: Turf, y: (x: number, z: number) => number, area: Area, where: (x: number, z: number) => number, round: THREE.Sphere): THREE.Object3D[] {
    const { rich } = this.options, roll = dice(7272), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), skin = this.blades(turf)
    return ([[this.tuft, 2600], [this.tall, 1100]] as const).map(([shape, n]) => {
      const mesh = new THREE.InstancedMesh(shape, skin, Math.round(n * rich)); let k = 0
      for (let i = 0; i < 26000 && k < mesh.instanceMatrix.count; i++) { const x = area.x0 + roll() * (area.x1 - area.x0), z = area.z0 + roll() * (area.z1 - area.z0); if (roll() > where(x, z)) continue; const s = .75 + roll() * .7; m.compose(new THREE.Vector3(x, y(x, z) - .02, z), q.setFromAxisAngle(up, roll() * 6.28), new THREE.Vector3(s, s, s)); mesh.setMatrixAt(k++, m) }
      mesh.count = k; mesh.boundingSphere = round; mesh.receiveShadow = true; return mesh
    })
  }
  /** Grass, reeds and wild flowers of a land. They take their colour from the meadow under them, so only their shape shows. */
  meadow(land: LandId, relief: Relief, turf: Turf, round?: THREE.Sphere): THREE.Object3D[] {
    const { look, season, options: { direct, rich } } = this, out: THREE.Object3D[] = [], roll = dice(5151 + land.length * 31), area = areaOf(land), grid = relief.of(land), glen = land === 'glen', isle = isleById.get(land as never), share = glen ? 1 : .3, court = COURTS[land], homes = plotsOn(land), slots = slotsOn(land), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
    const keep = <M extends THREE.InstancedMesh>(mesh: M) => { if (round) mesh.boundingSphere = round; else mesh.frustumCulled = false; mesh.receiveShadow = true; out.push(mesh); return mesh }
    const skin = this.blades(turf)
    const strew = (geometry: THREE.BufferGeometry, material: THREE.Material, want: number, tries: number, where: (x: number, z: number) => number, size: number, more: readonly (readonly [number, number, number])[] = []) => {
      const at: (readonly [number, number, number])[] = []
      for (let i = 0; i < tries && at.length < want; i++) { const x = area.x0 + .3 + roll() * (area.x1 - area.x0 - .6), z = area.z0 + .3 + roll() * (area.z1 - area.z0 - .6), p = where(x, z); if (p > 0 && roll() < p) at.push([x, z, 1]) }
      at.push(...more); const mesh = keep(new THREE.InstancedMesh(geometry, material, at.length)); for (const [i, [x, z, k]] of at.entries()) { const s = size * k * (.7 + .6 * roll()); m.compose(new THREE.Vector3(x, grid.at(x, z) - .02, z), q.setFromAxisAngle(up, roll() * 6.28), new THREE.Vector3(s, s, s)); mesh.setMatrixAt(i, m) }
      return mesh
    }
    const shore = (x: number, z: number) => glen ? riverGap(x, z) : land === 'wish' ? pondGap(x, z) + .25 : 9
    const lawn = (x: number, z: number) => { if (shore(x, z) < .7 || isle && rimShare(isle, x, z) > .965 || roadGap(x, z) < .14 || glen && FIELDS.some(f => Math.abs(x - f.x) < f.w / 2 + .1 && Math.abs(z - f.z) < f.d / 2 + .1) || homes.some(p => Math.hypot(x - p.x, z - p.z) < Math.max(p.w, p.d) * .5) || slots.some(p => Math.hypot(x - p.x, z - p.z) < (p.big ? 1.35 : .6)) || BEDS.some(b => b.land === land && Math.abs(x - b.x) < b.w / 2 + .1 && Math.abs(z - b.z) < b.d / 2 + .1) || relief.slope(x, z, grid).y < .8 || Math.hypot(x - court.x, z - court.z) < court.r + .2) return 0; return .25 + .75 * Math.max(0, noise(x * .28, z * .28) * 1.7 - .45) }
    strew(this.tuft, skin, Math.round(5200 * rich * share), glen ? 16000 : 6000, lawn, 1)
    strew(this.tall, skin, Math.round(900 * rich * share), glen ? 9000 : 3600, (x, z) => { const g = shore(x, z); return g > .5 && g < 1.5 && noise(x * .5, z * .5) > .42 ? 1 : lawn(x, z) > .8 && noise(x * .2 + 9, z * .2) > .66 ? .5 : 0 }, land === 'star' ? 1.25 : 1)
    // Reeds stand with their feet in the water.
    if (glen || land === 'wish') {
      const n = glen ? 90 : 34, reeds = keep(new THREE.InstancedMesh(this.reed, this.trunk, n)); let r = 0
      for (let i = 0; i < 4000 && r < n; i++) {
        let x = 0, z = 0
        if (glen) { const p = river[Math.floor(roll() * river.length)], side = roll() < .5 ? -1 : 1; x = p.x + side * (p.half - .12 + roll() * .4); z = p.z + (roll() - .5) * 2; const g = riverGap(x, z); if (g > .3 || g < -.42 || z > 22 || noise(x * .45 + 3, z * .45) < .52 || Math.abs(z - 2.7) < 2 || Math.abs(z + 5.7) < 1.4) continue }
        else { const a = roll() * 6.28, d = .98 + roll() * .16; x = POND.x + Math.cos(a) * d * POND.rx; z = POND.z + Math.sin(a) * d * POND.rz; if (noise(x * .6 + 3, z * .6) < .5 || x > POND.x + 2.8) continue }
        const s = .8 + roll() * .5; m.compose(new THREE.Vector3(x, Math.max(glen ? -.25 : POND.y - .25, grid.at(x, z) - .05), z), q.setFromAxisAngle(up, roll() * 6), new THREE.Vector3(s, s, s)); reeds.setMatrixAt(r++, m)
      }
      reeds.count = r; reeds.castShadow = true
    }
    // Herbs stand in rows, one kind to a row.
    const rows: [number, number, number][] = [], tones: number[] = []; for (const [k, b] of BEDS.filter(b => b.land === land).entries()) for (let z = -b.d / 2 + .3, n = 0; z < b.d / 2 - .1; z += .55, n++) for (let x = -b.w / 2 + .2; x < b.w / 2 - .1; x += .2) { rows.push([b.x + x + (roll() - .5) * .08, b.z + z + (roll() - .5) * .1, 1 + (n + k) % 3 * .18]); tones.push((n + k * 2) % HERBS.length) }
    const flowers = strew(this.bud, this.budSkin, Math.round(1100 * rich * share * (land === 'haven' ? .5 : 1)), glen ? 26000 : 9000, (x, z) => { const near = homes.some(p => { const d = Math.hypot(x - p.x, z - p.z) - Math.max(p.w, p.d) * .62; return d > 0 && d < .8 }); return lawn(x, z) && shore(x, z) > .9 ? near ? .7 : noise(x * .23 + 31, z * .23 + 5) > .68 ? .8 : 0 : 0 }, 1.05, rows)
    const palette = PALETTES[land], wild = flowers.count - rows.length
    for (let i = 0; i < flowers.count; i++) { flowers.getMatrixAt(i, m); const x = m.elements[12], z = m.elements[14], k = i < wild ? palette[Math.floor(noise(x * .31 + 7, z * .31) * 11) % palette.length] : HERBS[tones[i - wild]]; flowers.setColorAt(i, c.setRGB(k[0], k[1], k[2]).convertSRGBToLinear()) }
    if (land === 'star') { const caps = keep(new THREE.InstancedMesh(mushrooms(), solidMaterial(look, { direct, lamp: this.night }), 46)); let n = 0; for (let i = 0; i < 3000 && n < 46; i++) { const x = area.x0 + roll() * (area.x1 - area.x0), z = area.z0 + roll() * (area.z1 - area.z0); if (!lawn(x, z) || !freeGround(x, z, .2) || roadGap(x, z) < .4 || noise(x * .3 + 60, z * .3) < .55) continue; const s = .7 + roll() * .9; m.compose(new THREE.Vector3(x, grid.at(x, z) - .02, z), q.setFromAxisAngle(up, roll() * 6.28), new THREE.Vector3(s, s, s)); caps.setMatrixAt(n++, m) } caps.count = n; caps.castShadow = true }
    return out
  }
  /** Ivy that hangs over the rim of an isle. */
  rim(land: Exclude<LandId, 'glen'>, relief: Relief, round: THREE.Sphere) {
    const isle = isleById.get(land)!, roll = dice(77 + land.charCodeAt(0)), list: Tree[] = []
    for (let i = 0; i < 240 && list.length < 58; i++) { const a = roll() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); if (noise(c * 4 + 9, s * 4 + land.length) < .46) continue; const r = 1 / rimShare(isle, isle.x + c * isle.rx, isle.z + s * isle.rz) * (.985 + roll() * .02); list.push({ kind: 'vine', x: isle.x + c * isle.rx * r, z: isle.z + s * isle.rz * r, s: 1.1 + roll() * 1.2, turn: roll() * 6.28, tone: roll() }) }
    return this.stand(list, land, (x, z) => relief.of(land).at(x, z) - .1, round)
  }
  dispose() { this.atlas.dispose(); for (const s of this.sorts.values()) { s.leaves.dispose(); s.wood.dispose(); s.skin.dispose(); s.shade.dispose() } for (const g of [this.tuft, this.tall, this.reed, this.bud]) g.dispose(); this.budSkin.dispose() }
}
type RGB = readonly [number, number, number]
const WILD: readonly RGB[] = [[.95, .93, .86], [.96, .74, .2], [.9, .36, .45], [.55, .42, .9], [.35, .52, .95], [.98, .55, .28]]
const PALETTES: Readonly<Record<LandId, readonly RGB[]>> = { glen: WILD, wish: [[.97, .95, .9], [.93, .62, .74], [.62, .72, .96], [.98, .86, .92]], herb: [[.97, .86, .3], [.95, .93, .86], [.72, .5, .92], [.98, .62, .3]], mount: [[.9, .32, .3], [.95, .93, .86], [.62, .42, .9], [.97, .7, .25]], haven: [[.98, .8, .35], [.95, .93, .86], [.4, .62, .95]], star: [[.72, .82, 1], [.9, .88, 1], [.62, .66, .98], [.8, .7, 1]] }
const HERBS: readonly RGB[] = [[.6, .4, .92], [.98, .9, .45], [.95, .95, .9], [.9, .42, .56], [.5, .66, .95]]
/** Little lanterns of the wood: two or three pale caps that shine once it is dark. */
export function mushrooms() {
  const xyz: number[] = [], normal: number[] = [], colour: number[] = [], kind: number[] = [], index: number[] = []
  for (const [x, z, h, r] of [[0, 0, .3, .13], [.17, .08, .2, .09], [-.1, .15, .15, .075]] as const) {
    const ring = (y: number, rr: number, n: RGB, c: RGB, glow: number) => { const f = xyz.length / 3; for (let k = 0; k <= 8; k++) { const a = k / 8 * 6.283, u = Math.cos(a), v = Math.sin(a), l = Math.hypot(n[0], n[1]); xyz.push(x + u * rr, y, z + v * rr); normal.push(u * n[0] / l, n[1] / l, v * n[0] / l); colour.push(...c); kind.push(0, glow, .9) } return f }
    const join = (a: number, b: number) => { for (let k = 0; k < 8; k++) index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1) }
    const stem: RGB = [.62, .66, .7], cap: RGB = [.42, .68, .95], a = ring(0, .035, [1, 0, 0], stem, 0), b = ring(h, .025, [1, 0, 0], stem, 0), c = ring(h - .02, r, [.4, -.9, 0], [.7, .85, 1], .5), d = ring(h + r * .2, r * .92, [.8, .5, 0], cap, .42), e = ring(h + r * .6, r * .55, [.4, .9, 0], cap, .34), t = ring(h + r * .72, .001, [0, 1, 0], cap, .3); join(a, b); join(b, c); join(c, d); join(d, e); join(e, t)
  }
  const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', xyz], ['normal', normal], ['color', colour], ['kind', kind]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3)); g.setIndex(index); return g
}
