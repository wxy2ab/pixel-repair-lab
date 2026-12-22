// Trees, bushes, grass, reeds and flowers. A crown is a cloud of small leaf pictures that always face the viewer but are
// lit as if they sat on a round ball, which gives soft, full trees for very little work.
import * as THREE from 'three'
import { BOX, dice, FIELDS, noise, PLOTS, river, riverGap, TREE } from '../world'
import type { Leaf, SeasonLook } from './daylight'
import { glenMaterial, type Look } from './look'
import { freeGround, roadGap, type Relief } from './maps'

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

type Blob = readonly [x: number, y: number, z: number, rx: number, ry: number]
type Crown = { cell: number; blobs: readonly Blob[]; cards: number; size: number; droop?: boolean; trunk: readonly (readonly [number, number, number, number])[][]; bark: [number, number, number] }
/** Shapes for a tree about as tall as the numbers say; trunks are lines of x, y, z and thickness. */
const CROWNS: Record<Exclude<Leaf, 'great' | 'reed'>, Crown> = {
  oak: { cell: 0, cards: 74, size: .92, bark: [.27, .18, .115], blobs: [[0, 2.7, 0, 1.18, .95], [-.75, 2.25, .2, .78, .66], [.78, 2.35, -.12, .8, .68], [.1, 3.35, -.1, .72, .55]], trunk: [[[0, -.2, 0, .24], [.04, .7, 0, .17], [0, 1.6, .02, .13], [.05, 2.7, 0, .06]], [[.02, 1.2, 0, .09], [-.6, 2, .15, .06], [-.95, 2.6, .2, .025]], [[.02, 1.35, 0, .09], [.6, 2.1, -.1, .055], [.95, 2.7, -.15, .025]]] },
  maple: { cell: 0, cards: 70, size: .9, bark: [.25, .15, .11], blobs: [[0, 2.35, 0, 1.05, 1.05], [.35, 3.15, .1, .78, .72], [-.55, 1.95, -.2, .7, .6]], trunk: [[[0, -.2, 0, .2], [-.05, .8, 0, .13], [.05, 1.9, 0, .1], [.2, 3, 0, .04]], [[0, 1.1, 0, .07], [.6, 1.9, .1, .045], [.85, 2.5, .1, .02]], [[0, 1, 0, .07], [-.55, 1.7, -.1, .045], [-.8, 2.3, -.1, .02]]] },
  birch: { cell: 0, cards: 54, size: .72, bark: [.72, .69, .62], blobs: [[0, 2.3, 0, .66, .85], [.12, 3.35, .05, .55, .75], [-.25, 1.75, .12, .5, .45]], trunk: [[[0, -.2, 0, .13], [.06, 1, 0, .1], [-.02, 2.2, 0, .075], [.08, 3.7, 0, .03]], [[0, 1.5, 0, .045], [.4, 2.2, .1, .02]], [[0, 1.9, 0, .045], [-.38, 2.6, .05, .02]]] },
  blossom: { cell: 1, cards: 72, size: .82, bark: [.23, .13, .12], blobs: [[0, 2.35, 0, 1.15, .66], [-.95, 2.05, .25, .72, .5], [.95, 2.15, .05, .75, .5], [.2, 2.75, -.35, .75, .42]], trunk: [[[0, -.2, 0, .21], [.1, .55, 0, .16], [-.04, 1.2, 0, .13], [.12, 2.1, 0, .06]], [[0, .95, 0, .11], [-.62, 1.6, .15, .07], [-1.15, 2.1, .25, .03]], [[0, 1.05, 0, .11], [.62, 1.65, 0, .07], [1.2, 2.15, .05, .03]], [[0, 1.2, 0, .08], [.1, 1.8, -.5, .05], [.2, 2.4, -.7, .025]]] },
  pine: { cell: 2, cards: 66, size: .92, bark: [.22, .135, .09], blobs: [[0, 1.05, 0, 1.12, .32], [0, 1.8, 0, .9, .34], [0, 2.55, 0, .68, .34], [0, 3.25, 0, .46, .32], [0, 3.95, 0, .22, .34]], trunk: [[[0, -.2, 0, .19], [0, 1.6, 0, .13], [0, 3.9, 0, .04]]] },
  willow: { cell: 0, cards: 96, size: .8, droop: true, bark: [.24, .18, .12], blobs: [[0, 2.75, 0, 1.15, .6], [-.7, 2.4, .3, .85, .5], [.75, 2.45, -.1, .85, .5]], trunk: [[[0, -.2, 0, .27], [.12, .7, 0, .2], [0, 1.7, 0, .15], [.1, 2.7, 0, .06]], [[0, 1.4, 0, .1], [-.7, 2.3, .2, .05]], [[0, 1.5, 0, .1], [.7, 2.35, 0, .05]]] },
  bush: { cell: 0, cards: 20, size: .62, bark: [.24, .16, .1], blobs: [[0, .34, 0, .5, .36], [.34, .26, .1, .32, .26], [-.32, .24, -.06, .32, .24]], trunk: [[[0, -.1, 0, .06], [0, .4, 0, .03]]] },
}
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const

export function crownGeometry(crown: Pick<Crown, 'cell' | 'blobs' | 'cards' | 'size' | 'droop'>, seed: number) {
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
      const nn = d.clone().multiplyScalar(.8).add(new THREE.Vector3(x * .35, .35, z * .35)).normalize(), shade = Math.min(1, .42 + .4 * high + .22 * (d.y * .5 + .5))
      put(x, y, z, nn, crown.size * (.42 + .2 * roll()), crown.droop ? (roll() - .5) * .5 : roll() * 6.3, shade)
      // Long hanging strands.
      if (crown.droop && d.y < .55) { const fall = 1 + Math.floor(roll() * 3); for (let f = 1; f <= fall; f++) put(x * (1 + f * .05), y - f * .4, z * (1 + f * .05), nn, crown.size * (.38 - f * .03), (roll() - .5) * .3, shade * (.95 - f * .06), 1.25) }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3)); g.setIndex(index)
  return g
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
  attribute vec2 corner; attribute vec3 own; varying vec2 vUv; varying vec3 vOwn; varying float vBare; uniform float uBare, uFlutter;
  vec3 leafPlace(out vec4 mv) {
    mat4 im = modelMatrix;
    #ifdef USE_INSTANCING
      im = modelMatrix * instanceMatrix;
    #endif
    vec4 w = im * vec4(position, 1.); float scale = length(im[1].xyz), high = w.y - im[3].y;
    w.xyz = swayed(w.xyz, high * .55); vOwn = own; vUv = uv;
    // Leaves drop one by one; some of the cards stay as bare twigs.
    float gone = step(own.z, uBare * 1.02); vBare = gone * step(.42, fract(own.z * 7.3)); float size = scale * mix(1., vBare, gone);
    float turn = sin(uTime * 1.9 + own.x * 40. + w.x) * (.05 + uWind.z * .12) * uFlutter; vec2 c = vec2(corner.x * cos(turn) - corner.y * sin(turn), corner.x * sin(turn) + corner.y * cos(turn));
    mv = viewMatrix * w; mv.xy += c * size; mv.z += corner.y * .12 * size; return w.xyz;
  }`
export function leafMaterial(look: Look, atlas: THREE.Texture, cell: number, tints: readonly [THREE.Color, THREE.Color], bare: { value: number }, direct: boolean, twinkle = false) {
  return glenMaterial(look, {
    direct, extra: { uLeaf: { value: atlas }, uCell: { value: cell }, uA: { value: tints[0] }, uB: { value: tints[1] }, uBare: bare, uFlutter: { value: 1 } }, defines: twinkle ? { TWINKLE: 1 } : {},
    vertex: LEAF_VERTEX + /* glsl */`
      varying vec3 vTone;
      void main() {
        vec4 mv; vec3 w = leafPlace(mv); vec3 n = normal;
        #ifdef USE_INSTANCING
          n = normalize(mat3(instanceMatrix) * n);
        #endif
        vTone = vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          vTone = instanceColor;
        #endif
        place(vec4(w, 1.), n); vWorld = w + (vec4(corner, 0., 0.) * viewMatrix).xyz; vDepth = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */`
      varying vec2 vUv; varying vec3 vOwn, vTone; varying float vBare; uniform sampler2D uLeaf; uniform float uCell; uniform vec3 uA, uB;
      void main() {
        vec2 q = clamp(vUv, .012, .988); float cell = mix(uCell, 3., step(.5, vBare)); vec4 t = texture2D(uLeaf, vec2((q.x + cell) * .25, q.y));
        // Leaf pictures thin out with distance; pull their outline back.
        vec2 d = fwidth(vUv) * ${CELL.toFixed(1)}; float lod = max(0., log2(max(d.x, d.y))); float a = t.a * (1. + lod * .32);
        // The alpha channel carries the blur of the lens, so outlines are softened with a little noise instead.
        float far = clamp(lod * .4, 0., 1.) * step(.5, vBare); if (a < .5 - far * .16 + (rnd(gl_FragCoord.xy) - .5) * mix(.34, .12, far)) discard;
        vec3 n = normalize(vN + vec3(vUv.x - .5, 0., vUv.y - .5) * .3), col = mix(uA, uB, vOwn.x * .75 + t.r * .25) * vTone * (.62 + .5 * t.r);
        float shade = vOwn.y; if (vBare > .5) { col = mix(vec3(.2, .14, .11) * (.7 + .6 * t.r), vec3(.27, .235, .23), far); shade = min(1., shade + .2); }
        float snow = smoothstep(.25, .7, uSnow * (.45 + n.y * .75) + (vOwn.x - .5) * .3 * (1. - far * .7)) * max(step(.3, t.r), far); col = mix(col, SNOW, snow * mix(.82, .6 - far * .12, vBare));
        vec3 light = lit(col, n, .5, shade * shade * .9 + .1);
        // Sun shining through from behind.
        vec3 eye = normalize(vWorld - cameraPosition); float through = pow(max(dot(eye, uSun), 0.), 3.) * .6 + .05; light += col * uSunCol * through * shade * (1. - snow) * cloudShade(vWorld.xz) * vec3(1., 1.05, .7);
        #ifdef TWINKLE
          // The great tree keeps a light of its own, warmest low in the crown.
          light += col * vec3(1.55, 1.12, .42) * uNight * (.16 + .5 * smoothstep(12.5, 7.2, vWorld.y)) * (.55 + .45 * shade);
          float spark = step(.955, fract(vOwn.z * 53. + floor(uTime * .35 + vOwn.x * 9.) * .37)) * smoothstep(.2, .0, length(vUv - .5)); light += vec3(1.6, 1.25, .45) * spark * uNight * 5.;
        #endif
        finish(light);
      }`,
  })
}
/** The shadow of a crown: the same cards, turned to the sun. */
export function leafDepth(look: Look, atlas: THREE.Texture, cell: number, bare: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look, uLeaf: { value: atlas }, uCell: { value: cell }, uBare: bare, uFlutter: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `#include <common>\n uniform float uTime, uNight, uSnow, uWet, uExposure; uniform vec3 uWind; uniform vec4 uGust;\n varying vec2 vZW; vec3 swayed(vec3 w, float h) { return w; } ${LEAF_VERTEX} void main() { vec4 mv; leafPlace(mv); gl_Position = projectionMatrix * mv; vZW = gl_Position.zw; }`,
    fragmentShader: `#include <packing>\n varying vec2 vUv; varying vec3 vOwn; varying float vBare; varying vec2 vZW; uniform sampler2D uLeaf; uniform float uCell; void main() { float cell = mix(uCell, 3., step(.5, vBare)); if (texture2D(uLeaf, vec2((clamp(vUv, .012, .988).x + cell) * .25, clamp(vUv.y, .012, .988))).a < .45) discard; gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }`,
  })
}

// ---- Where everything grows ------------------------------------------------------------------------------------------
export type Tree = { kind: Exclude<Leaf, 'great' | 'reed'>; x: number; z: number; s: number; turn: number; tone: number }
/** Trees follow the land: pines on the heights, birches at the edge of the wood, willows by the water, blossom near homes. */
export function plantTrees(relief: Relief): Tree[] {
  const roll = dice(20260), out: Tree[] = []
  const add = (kind: Tree['kind'], x: number, z: number, s: number) => out.push({ kind, x, z, s, turn: roll() * 6.28, tone: roll() })
  const apart = (x: number, z: number, d: number) => out.every(t => Math.hypot(t.x - x, t.z - z) > d * (t.kind === 'bush' ? .6 : 1))
  // Set by hand: gardens, avenue and river bank.
  for (const [kind, x, z, s] of [['blossom', .2, 5.9, 1.05], ['blossom', 9.6, -.9, .95], ['blossom', -6.8, -1.9, 1.1], ['blossom', 15.6, .1, .95], ['blossom', 23, -5.6, .9], ['blossom', -13.8, 5.7, .95], ['blossom', 6.8, -8.8, 1], ['maple', 16.3, 12.9, 1.05], ['maple', 24.2, 9.6, 1], ['maple', -13.3, .5, .95], ['maple', 9.2, -7.9, .9], ['maple', 31.4, 11.6, 1.05],
    ['willow', -13.9, 13.4, 1.2], ['willow', -7, -6.9, 1.1], ['willow', -3.9, 18.6, 1.1], ['willow', -13.2, -2.6, 1.05], ['willow', -14.6, 19.6, 1.05], ['willow', -13.4, -16.2, 1.1],
    ['oak', -30.8, 3.6, 1.1], ['oak', 31.2, 1.4, 1.1], ['oak', -18.7, 19.6, 1], ['oak', 24.4, 16.8, .95], ['birch', 18.4, 12.2, 1], ['birch', 17.6, 13.4, .9], ['birch', 31.8, 4.6, 1], ['birch', -31.8, 13.8, 1]] as const) if (freeGround(x, z, .5)) add(kind, x, z, s)
  // An orchard in rows on the sunny side.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = 29.6 + i * 1.75, z = -8.4 + j * 1.9; if (freeGround(x, z, .4)) add('blossom', x, z, .72) }
  const wild = (n: number, x0: number, x1: number, z0: number, z1: number, gap: number, pick: (x: number, z: number, h: number) => Tree['kind'] | undefined, size = 1) => {
    for (let i = 0; i < n; i++) { const x = x0 + roll() * (x1 - x0), z = z0 + roll() * (z1 - z0); if (!freeGround(x, z, .8) || roadGap(x, z) < .9 || !apart(x, z, gap)) continue; const h = relief.at(x, z); if (relief.slope(x, z).y < .74) continue; const kind = pick(x, z, h); if (kind) add(kind, x, z, size * (.82 + .36 * roll())) }
  }
  const wood = (x: number, z: number) => noise(x * .13 + 4, z * .13)
  wild(420, -33, -13.4, -26, -9.6, 1.75, (x, z, h) => Math.hypot(x + 26.4, z + 14) < 2.3 || Math.hypot(x + 20.4, z + 15.4) < 1.6 ? undefined : h > 4.6 || wood(x, z) > .62 ? 'pine' : roadGap(x, z) < 2.2 || roll() < .22 ? 'birch' : wood(x, z) > .3 ? 'oak' : 'pine')
  wild(300, -12, 23, -26.4, -17.5, 1.8, (x, z, h) => Math.hypot(x - TREE.x, z - TREE.z) < 7.4 || Math.hypot(x - 14.6, z + 17.6) < 1.8 ? undefined : h > 2.9 || wood(x, z) > .58 ? 'pine' : roll() < .3 ? 'birch' : 'oak')
  wild(150, 20, 33.4, -26, -11.5, 2, (x, z, h) => Math.hypot(x - 31.4, z + 16.6) < 2.6 ? undefined : h > 3.4 ? 'pine' : 'birch')
  wild(70, -33.4, -23, -9, 4, 2.3, (x, z) => Math.hypot(x + 30.7, z + 11.6) < 3 ? undefined : roll() < .5 ? 'oak' : 'birch')
  wild(60, 28, 33.4, -6, 20, 2.4, (_x, z) => z > 13 ? 'birch' : 'oak', .9)
  wild(40, -33.4, -28, 13, 22, 2.3, () => 'oak', .85)
  // Bushes hug walls, banks and the edge of the woods.
  for (let i = 0; i < 1500 && out.filter(t => t.kind === 'bush').length < 120; i++) {
    const x = BOX.x0 + 1 + roll() * 66, z = BOX.z0 + 1 + roll() * 49; if (!freeGround(x, z, .3) || roadGap(x, z) < .45 || !apart(x, z, 1)) continue
    const near = Math.min(...PLOTS.map(p => Math.abs(Math.hypot(x - p.x, z - p.z) - Math.max(p.w, p.d) * .72))), bank = riverGap(x, z), wooded = out.some(t => t.kind !== 'bush' && Math.hypot(t.x - x, t.z - z) < 1.9)
    if (near < .5 && roll() < .6 || bank > .7 && bank < 1.5 && roll() < .28 || wooded && roll() < .3) add('bush', x, z, .7 + roll() * .55)
  }
  return out
}

export type Flora = { group: THREE.Group; trees: Tree[]; setBare(bare: number): void; crops: THREE.InstancedMesh[]; bloom: { value: number } }
export function flora(look: Look, relief: Relief, season: SeasonLook, trunk: THREE.Material, options: { direct: boolean; rich: number }): Flora & { atlas: THREE.Texture } {
  const group = new THREE.Group(), atlas = leafAtlas(), trees = plantTrees(relief), bares: { kind: Leaf; v: { value: number } }[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
  for (const kind of Object.keys(CROWNS) as (keyof typeof CROWNS)[]) {
    const list = trees.filter(t => t.kind === kind), crown = CROWNS[kind], bare = { value: 0 }; if (!list.length) continue
    bares.push({ kind, v: bare })
    const leaves = new THREE.InstancedMesh(crownGeometry({ ...crown, cards: Math.round(crown.cards * options.rich) }, 90 + kind.length * 7), leafMaterial(look, atlas, crown.cell, season.leaves[kind], bare, options.direct), list.length)
    const wood = new THREE.InstancedMesh(trunkGeometry(crown.trunk, crown.bark), trunk, list.length)
    for (const [i, t] of list.entries()) { m.compose(new THREE.Vector3(t.x, relief.at(t.x, t.z) - .04, t.z), q.setFromAxisAngle(up, t.turn), new THREE.Vector3(t.s, t.s * (.94 + t.tone * .16), t.s)); leaves.setMatrixAt(i, m); wood.setMatrixAt(i, m); leaves.setColorAt(i, c.setRGB(.86 + t.tone * .28, .9 + (1 - t.tone) * .2, .88 + ((t.tone * 7) % 1) * .2)) }
    leaves.material.shadowSide = THREE.DoubleSide; leaves.customDepthMaterial = leafDepth(look, atlas, crown.cell, bare); leaves.castShadow = wood.castShadow = leaves.receiveShadow = true; leaves.frustumCulled = wood.frustumCulled = false; leaves.renderOrder = 2; group.add(leaves, wood)
  }

  // Grass takes its colour from the meadow under it, so only its shape shows.
  const roll = dice(5150), blade = (n: number, high: number, wide: number, spread: number, lean: number) => {
    const xyz: number[] = [], index: number[] = [], tip: number[] = []
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + roll(), r = spread * Math.sqrt(roll()), x = Math.cos(a) * r, z = Math.sin(a) * r, t = roll() * 3.14, h = high * (.6 + .5 * roll()), bx = Math.cos(t) * wide, bz = Math.sin(t) * wide, l = lean * (.4 + roll()); const f = xyz.length / 3; xyz.push(x - bx, 0, z - bz, x + bx, 0, z + bz, x + Math.cos(a) * l, h, z + Math.sin(a) * l); tip.push(0, 0, 1); index.push(f, f + 1, f + 2) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(index); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(xyz.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g
  }
  // A blade can be thinner than a pixel. Its values then run past both ends, so the shader clamps them.
  const grassy = (tall: number) => glenMaterial(look, {
    direct: options.direct, side: THREE.DoubleSide, extra: { uGrassA: { value: season.grassA }, uGrassB: { value: season.grassB }, uGrassC: { value: season.grassC }, uTall: { value: tall } },
    vertex: 'attribute float tip; varying float vTip; varying vec3 vRoot; void main() { vec4 w = instanceMatrix * vec4(position, 1.); vRoot = instanceMatrix[3].xyz; vTip = tip; w.y -= uSnow * tip * .1; w.xyz = swayed(w.xyz, tip * 1.5); place(w, vec3(0., 1., 0.)); }',
    fragment: /* glsl */`
      uniform vec3 uGrassA, uGrassB, uGrassC; varying float vTip; varying vec3 vRoot;
      void main() { float tip = clamp(vTip, 0., 1.); vec2 p = vRoot.xz; vec4 a = nz(p * .017), b = nz(p * .083), c = nz(p * .39 + .3); float lush = smoothstep(2.4, .5, vRoot.y) * .35 + a.r * .55 + b.r * .3; vec3 col = mix(uGrassC, uGrassA, smoothstep(.12, .5, lush)); col = mix(col, uGrassB, smoothstep(.5, .92, lush)); col *= (.8 + .24 * c.r + .08) * mix(.72, 1.34, tip); col = mix(col, SNOW, smoothstep(.3, .9, uSnow * 1.2 - b.r * .3) * (.35 + .65 * tip)); finish(lit(col, normalize(vec3(0., 1., 0.) + vec3(c.r - .5, 0., b.g - .5) * .3), .12, 1.)); }`,
  })
  const strew = (geometry: THREE.BufferGeometry, material: THREE.Material, want: number, tries: number, where: (x: number, z: number) => number, size: number, sink = .02) => {
    const at: [number, number, number][] = []
    for (let i = 0; i < tries && at.length < want; i++) { const x = BOX.x0 + .3 + roll() * 67.4, z = BOX.z0 + .3 + roll() * 49.4, p = where(x, z); if (p > 0 && roll() < p) at.push([x, z, p]) }
    const mesh = new THREE.InstancedMesh(geometry, material, at.length); for (const [i, [x, z]] of at.entries()) { const s = size * (.7 + .6 * roll()); m.compose(new THREE.Vector3(x, relief.at(x, z) - sink, z), q.setFromAxisAngle(up, roll() * 6.28), new THREE.Vector3(s, s, s)); mesh.setMatrixAt(i, m) }
    mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh); return mesh
  }
  const meadow = (x: number, z: number) => { if (riverGap(x, z) < .7 || roadGap(x, z) < .14 || FIELDS.some(f => Math.abs(x - f.x) < f.w / 2 + .1 && Math.abs(z - f.z) < f.d / 2 + .1) || PLOTS.some(p => Math.hypot(x - p.x, z - p.z) < Math.max(p.w, p.d) * .5) || relief.slope(x, z).y < .8 || Math.hypot(x - 4.5, z - 2) < 4.8) return 0; return .25 + .75 * Math.max(0, noise(x * .28, z * .28) * 1.7 - .45) }
  strew(blade(7, .3, .035, .17, .1), grassy(.3), Math.round(5200 * options.rich), 16000, meadow, 1)
  strew(blade(9, .62, .028, .2, .14), grassy(.6), Math.round(900 * options.rich), 9000, (x, z) => { const g = riverGap(x, z); return g > .5 && g < 1.5 && noise(x * .5, z * .5) > .42 ? 1 : meadow(x, z) > .8 && noise(x * .2 + 9, z * .2) > .66 ? .5 : 0 }, 1)
  // Reeds stand with their feet in the water.
  const reedGeometry = trunkGeometry(Array.from({ length: 6 }, (_, i): [number, number, number, number][] => { const a = i * 1.1, r = .07 + i * .025, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .7 + (i % 3) * .2; return [[x, 0, z, .014], [x * 1.3, h * .7, z * 1.3, .012], [x * 1.4, h * .72, z * 1.4, .035], [x * 1.5, h, z * 1.5, .03]] }), [.42, .4, .16], 4)
  const reeds = new THREE.InstancedMesh(reedGeometry, trunk, 90); let r = 0
  for (let i = 0; i < 4000 && r < 90; i++) { const p = river[Math.floor(roll() * river.length)], side = roll() < .5 ? -1 : 1, x = p.x + side * (p.half - .12 + roll() * .4), z = p.z + (roll() - .5) * 2, g = riverGap(x, z); if (g > .3 || g < -.42 || z > 22 || noise(x * .45 + 3, z * .45) < .52 || Math.abs(z - 2.7) < 2 || Math.abs(z + 5.7) < 1.4) continue; const s = .8 + roll() * .5; m.compose(new THREE.Vector3(x, Math.max(-.25, relief.at(x, z) - .05), z), q.setFromAxisAngle(up, roll() * 6), new THREE.Vector3(s, s, s)); reeds.setMatrixAt(r++, m) }
  reeds.count = r; reeds.castShadow = true; reeds.frustumCulled = false; group.add(reeds)
  // Wild flowers: a stem and a five-pointed head, gathered in drifts.
  const bloom = { value: 1 }, petals: number[] = [], pc: number[] = [], pi: number[] = []
  for (let k = 0; k < 5; k++) { const a = k * 1.2566, f = petals.length / 3; petals.push(0, .3, 0, Math.cos(a - .5) * .062, .315, Math.sin(a - .5) * .062, Math.cos(a) * .1, .3, Math.sin(a) * .1, Math.cos(a + .5) * .062, .315, Math.sin(a + .5) * .062); pc.push(.6, 1, 1, 1); pi.push(f, f + 2, f + 1, f, f + 3, f + 2) }
  { const f = petals.length / 3; petals.push(-.012, 0, 0, .012, 0, 0, 0, .3, 0, 0, 0, -.012, 0, 0, .012, 0, .3, 0); pc.push(0, 0, 0, 0, 0, 0); pi.push(f, f + 1, f + 2, f + 3, f + 4, f + 5) }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(petals, 3)); fg.setAttribute('head', new THREE.Float32BufferAttribute(pc, 1)); fg.setIndex(pi); fg.setAttribute('normal', new THREE.Float32BufferAttribute(petals.map((_, i) => i % 3 === 1 ? 1 : 0), 3))
  const flowers = strew(fg, glenMaterial(look, { direct: options.direct, side: THREE.DoubleSide, extra: { uBloom: bloom, uStem: { value: season.grassB } },
    vertex: 'attribute float head; varying float vHead; varying vec3 vTone; uniform float uBloom; void main() { vHead = head; vTone = vec3(1.);\n#ifdef USE_INSTANCING_COLOR\n vTone = instanceColor;\n#endif\n float grow = smoothstep(0., .3, uBloom - fract(instanceMatrix[3].x * 3.7) * .7); vec4 w = instanceMatrix * vec4(position * vec3(mix(1., grow, step(.5, head)), grow, mix(1., grow, step(.5, head))), 1.); w.xyz = swayed(w.xyz, position.y * 3.); place(w, vec3(0., 1., 0.)); }',
    fragment: 'uniform vec3 uStem; varying float vHead; varying vec3 vTone; void main() { vec3 col = mix(uStem, mix(vec3(.95, .7, .16), vTone, smoothstep(.66, .8, vHead)), step(.3, vHead)); finish(lit(col, normalize(vec3(0., 1., 0.) + (vWorld - cameraPosition) * -.006), .4, 1.)); }' }),
  Math.round(1100 * options.rich), 26000, (x, z) => { const near = PLOTS.some(p => { const d = Math.hypot(x - p.x, z - p.z) - Math.max(p.w, p.d) * .62; return d > 0 && d < .8 }); return meadow(x, z) && riverGap(x, z) > .9 ? near ? .7 : noise(x * .23 + 31, z * .23 + 5) > .68 ? .8 : 0 : 0 }, 1.05)
  const palette = [[.95, .93, .86], [.96, .74, .2], [.9, .36, .45], [.55, .42, .9], [.35, .52, .95], [.98, .55, .28]] as const
  for (let i = 0; i < flowers.count; i++) { flowers.getMatrixAt(i, m); const x = m.elements[12], z = m.elements[14], k = palette[Math.floor(noise(x * .31 + 7, z * .31) * 11) % palette.length]; flowers.setColorAt(i, c.setRGB(k[0], k[1], k[2]).convertSRGBToLinear()) }
  const setBare = (bare: number) => { for (const { kind, v } of bares) v.value = kind === 'pine' ? 0 : kind === 'bush' ? bare * .6 : bare }
  return { group, trees, setBare, crops: [], bloom, atlas }
}
