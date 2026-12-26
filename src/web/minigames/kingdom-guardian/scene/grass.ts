// Blades of grass, ears and flowers. They stand thick round the eye and thin out with the distance, bend in the wind, and lie flat
// where feet have gone. Only the tiles in the picture are handed to the graphics card, and only when that changes.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { buffers, lasting } from '../../interstellar-defense/scene/layer'
import { colorOf, COMMON, LIGHT, type Light } from '../../interstellar-defense/scene/shade'
import type { Biome } from '../maps'
import { hash2, noise2 } from '../rng'
import type { Land } from './land'

const TILE = 9
/** Tufts on a square metre of good ground, by country. */
const DENSE: Record<Biome, number> = { meadow: 9, valley: 8, desert: 1.3, snow: 1.2, volcano: 1.1 }
/** Flowers among a hundred tufts, and their colours. */
const BLOOMS: Record<Biome, readonly [number, readonly string[]]> = { meadow: [7, ['#d9cfa8', '#c9a24e', '#8d86b8', '#b5706a']], valley: [6, ['#d3d0c0', '#8c8ab4', '#c0a45c']], desert: [3, ['#c08a5a', '#d8c08a']], snow: [2, ['#c7cfe0']], volcano: [4, ['#c86a3a', '#8a4a3a']] }

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 blade; in vec4 world0; in vec4 world1; uniform mat4 viewProjection; uniform sampler2D uTrod, uScars, uDetail; uniform vec4 uField, uReach; out vec3 vAt, vNormal; out vec4 vLook; flat out float vBloom; out vec2 vPatch;
void main() {
  float far = distance(uEye, world0.xyz), rank = world1.y, here = 1. - smoothstep(uReach.x * (1. - rank * .8), uReach.x * (1.12 - rank * .8), far), size = world0.w * here; vec2 q = world0.xz * uField.xy;
  float trod = 0., burnt = 0.; if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) { trod = textureLod(uTrod, q, 0.).r; vec4 s = textureLod(uScars, q, 0.); burnt = max(s.r, abs(s.b - .5) * 3.); }
  float up = blade.x, flat_ = smoothstep(.1, .55, trod), lost = smoothstep(.45, .85, trod) * (1. - rank * .4), fire = smoothstep(.25, .8, burnt); size *= (1. - lost) * (1. - fire * .75);
  float c = cos(world1.x), s = sin(world1.x); vec3 p = position; if (blade.z > .5) p = world1.z > .5 ? p : vec3(0); p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
  float gust = texture(uDetail, world0.xz * .012 - uTime * vec2(.028, .017)).r, blow = (gust - .34) * 1.15 + .1 * sin(uTime * 2.6 + world1.x * 7. + world0.x); vec2 lean = vec2(.86, .5) * blow * (1. - flat_ * .8) + vec2(cos(world1.w * 40.), sin(world1.w * 40.)) * flat_ * 1.1;
  vec3 w = vec3(p.x, p.y * (1. - flat_ * .62), p.z) * size; w.xz += lean * up * up * size * .55; w.y -= dot(lean, lean) * up * size * .12; vec3 at = world0.xyz + w;
  // Blades keep a width that can still be seen from far away.
  { float hu = textureLod(uDetail, world0.xz * .0083 + .17, 0.).r, wi = textureLod(uDetail, world0.xz * .037 + .31, 0.).g, dryness = clamp(hu * 1.9 - .5 + (wi - .5) * .8, 0., 1.); vPatch = vec2(dryness, wi); } vNormal = normalize(vec3(lean.x * .4 + p.x * .5, 1., lean.y * .4 + p.z * .5)); vAt = at; vLook = vec4(up, world1.w, gust, fire); vBloom = blade.z > .5 ? world1.z : 0.;
  gl_Position = viewProjection * vec4(at, 1.);
}`
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vAt, vNormal; in vec4 vLook; in vec2 vPatch; flat in float vBloom; uniform vec3 uTip, uDry, uGrass, uShadeGreen, uBlooms[4];
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vAt), soil = mix(mix(uGrass, uDry, vPatch.x * .85), uShadeGreen, smoothstep(.45, 1., .5 + (.5 - vPatch.x) * 1.4) * .55) * (.82 + .2 * (vPatch.y - .5)), c = mix(soil * .72, mix(soil * 1.12, mix(uTip, uDry, vLook.y * .7), .34 + .3 * vLook.y), vLook.x); if (vBloom > .5) c = uBlooms[int(vBloom - .5)] * (.8 + .4 * vLook.x); c = mix(c, vec3(.03, .025, .022), vLook.w * .8);
  float shade = shaded(vAt, vec3(0, 1, 0)); vec3 light = lit(c * (.72 + .36 * vLook.x), n, v, vAt, .55 + .45 * vLook.x, .12, 0., shade);
  // The sun shines through the thin tips.
  light += c * uSunColor * .16 * shade * vLook.x * pow(max(0., dot(-v, uSunWay)), 3.);
  outColor = vec4(finished(hazy(light, vAt)), 1.);
}`

export class Grass {
  private readonly mesh: Mesh; private readonly tiles: { x: number; z: number; data: Float32Array; many: number }[] = []
  private data = new Float32Array(0); private room = 0; private shown = ''; many = 0
  readonly reach: number
  constructor(scene: Scene, light: Light, land: Land, share = 1) {
    const { map, lay, palette } = land, { w, h, biome } = map, q = light.quality, blades = q > 2 ? 7 : 5; this.reach = [0, 34, 48, 66][q]
    const position: number[] = [], blade: number[] = [], index: number[] = []
    for (let k = 0; k < blades; k++) {
      const a = k * 2.399, r = .06 + .3 * (k * 5 % 7) / 7, x = Math.cos(a) * r, z = Math.sin(a) * r, tall = .62 + .38 * ((k * 3) % 5) / 4, wide = .042, dx = -Math.sin(a + .7) * wide, dz = Math.cos(a + .7) * wide, ox = Math.cos(a) * .15, oz = Math.sin(a) * .15, i = position.length / 3
      position.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + ox * .4 - dx * .8, tall * .55, z + oz * .4 - dz * .8, x + ox * .4 + dx * .8, tall * .55, z + oz * .4 + dz * .8, x + ox * 1.3, tall, z + oz * 1.3)
      blade.push(0, k, 0, 0, 0, k, 0, 0, .55, k, 0, 0, .55, k, 0, 0, 1, k, 0, 0); index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4)
    }
    // A flower on a stalk, folded away in all tufts that have none.
    const f = position.length / 3; position.push(0, .98, 0); blade.push(.9, 0, 1, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; position.push(Math.cos(a) * (k % 2 ? .1 : .055), 1.0 + (k % 2) * .03, Math.sin(a) * (k % 2 ? .1 : .055)); blade.push(1, 0, 1, 0); index.push(f, f + 1 + (k + 1) % 6, f + 1 + k) }
    const mesh = this.mesh = new Mesh('grass', scene), engine = scene.getEngine(); mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(position), 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(blade), 'blade', false, undefined, 4)); mesh.setIndices(index, position.length / 3)
    const material: ShaderMaterial = light.material(scene, 'grass', VERTEX, FRAGMENT, { attributes: ['blade'], samplers: ['uTrod', 'uScars', 'uDetail'], uniforms: ['uField', 'uReach', 'uTip', 'uDry', 'uGrass', 'uShadeGreen', 'uBlooms'], both: true })
    land.lend(material); material.setVector4('uReach', { x: this.reach, y: 0, z: 0, w: 0 } as never).setVector3('uGrass', colorOf(palette.grass)).setVector3('uShadeGreen', colorOf(palette.shade)).setVector3('uTip', colorOf(palette.tip)).setVector3('uDry', colorOf(palette.dry)).setArray3('uBlooms', BLOOMS[biome][1].concat(BLOOMS[biome][1], BLOOMS[biome][1]).slice(0, 4).flatMap(c => { const v = colorOf(c, 1.15); return [v.x, v.y, v.z] }))
    mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; lasting(mesh, () => ({ matrix: this.data })); mesh.thinInstanceCount = 0; mesh.setEnabled(false)
    if (!q) return
    // ---- where it grows
    const dense = DENSE[biome] * share * [0, .4, .7, 1][q], [bloom] = BLOOMS[biome], out = 14, step = 1 / Math.sqrt(dense)
    for (let tz = -out; tz < h + out; tz += TILE) for (let tx = -out; tx < w + out; tx += TILE) {
      const some: number[][] = []
      for (let z = tz; z < tz + TILE; z += step) for (let x = tx; x < tx + TILE; x += step) {
        const i = Math.round(x * 97), j = Math.round(z * 97), px = x + (hash2(i, j, 1) - .5) * step * 1.6, pz = z + (hash2(i, j, 2) - .5) * step * 1.6, at = land.read(px, pz); if (at.lake < .55 || at.ridge < .15 || at.paved > .3 || at.bare > .4) continue
        const luck = hash2(i, j, 3), thick = noise2(px * .16, pz * .16, map.spec.seed + 31), road = Math.min(1, Math.max(0, (at.road - 1.1) / 1.6)), wood = at.wood < -.4 ? .55 : at.wood < 1 ? 1.25 : 1
        if (luck > (.22 + thick * 1.25) * road * wood) continue
        const dry = noise2(px * .07, pz * .07, map.spec.seed + 32), flower = hash2(i, j, 5) * 100 < bloom * (thick > .55 ? 2.2 : .5), size = (.17 + .2 * thick + .13 * hash2(i, j, 4)) * (biome === 'desert' || biome === 'volcano' ? .8 : 1) * (wood > 1 ? 1.25 : 1)
        some.push([px, lay.height(px, pz) - .02, pz, size, luck * 97 % 6.283, 0, flower ? 1 + Math.floor(hash2(i, j, 6) * 4) : 0, dry])
      }
      if (!some.length) continue
      // Any first part of a tile is spread evenly over it.
      for (let k = some.length - 1; k > 0; k--) { const o = Math.floor(hash2(k, tx * 7 + tz, 7) * (k + 1)); [some[k], some[o]] = [some[o], some[k]] }
      const data = new Float32Array(some.length * 16); some.forEach((t, k) => { t[5] = k / some.length; data.set(t, k * 16) }); this.tiles.push({ x: tx + TILE / 2, z: tz + TILE / 2, data, many: some.length })
    }
  }
  /** Picks the tiles in the picture. */
  frame(view: Matrix, eye: { x: number; y: number; z: number }, share = 1) {
    if (!this.tiles.length) return
    const { m } = view, r = TILE * .78, chosen: [number, number][] = []; let key = '', many = 0
    this.tiles.forEach((t, k) => {
      const far = Math.hypot(t.x - eye.x, eye.y, t.z - eye.z) - r; if (far > this.reach) return
      const w = t.x * m[3] + t.z * m[11] + m[15], u = Math.abs(t.x * m[0] + t.z * m[8] + m[12]), v = Math.abs(t.x * m[1] + t.z * m[9] + m[13]); if (w < -r || u > w + r * 2.4 || v > w + r * 2.8) return
      // The shader lets those of high rank go first; there is no need to send them at all.
      const part = Math.ceil(Math.min(1, Math.max(.05, (1.12 - Math.max(0, far) / this.reach) / .8)) * 6) / 6 * share, n = Math.ceil(t.many * Math.min(1, part)); chosen.push([k, n]); key += k + ':' + n + ','; many += n
    })
    if (key === this.shown) return
    this.shown = key; this.many = many
    if (many > this.room) { this.room = Math.ceil(many * 1.3); this.data = new Float32Array(this.room * 16); buffers(this.mesh, () => ({ matrix: this.data })) }
    let at = 0; for (const [k, n] of chosen) { this.data.set(this.tiles[k].data.subarray(0, n * 16), at * 16); at += n }
    this.mesh.setEnabled(many > 0); this.mesh.thinInstanceCount = many; if (many) this.mesh.thinInstancePartialBufferUpdate('matrix', many, 0)
  }
}
