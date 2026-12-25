// The ground, the water and everything painted on them. The same outlines that steer the crowds shape the land: grass grows
// lush by the shore and dries out on the flats, rock breaks through at the ridges, and wherever thousands of feet have run the
// turf turns to dirt while the battle goes on.
import * as THREE from 'three'
import { onDeck, shapeDistance, TRAIL, type BattleMap, type Biome } from './maps'
import { clamp, hash2, lerp, noise2 } from './rng'

export interface Palette {
  grass: string; dry: string; shade: string; sand: string; rock: string; dirt: string; wet: string
  water: string; deep: string; foam: string; lava?: boolean
  fog: string; sky: string; bounce: string; sun: string; sunK: number; skyK: number; rim: string
  /** Tints laid over rocks and tufts. */
  stone: string; tuft: string
}
export const PALETTES: Record<Biome, Palette> = {
  meadow: {
    grass: '#6fc04a', dry: '#a3cf58', shade: '#4c9446', sand: '#f3dda2', rock: '#b9b4a8', dirt: '#dcb77e', wet: '#c9a96a',
    water: '#5ccaf4', deep: '#2f8fdd', foam: '#f4feff', fog: '#cdebff', sky: '#eaf6ff', bounce: '#b9c98a', sun: '#fff0cc', sunK: 2.05, skyK: 1.62, rim: '#cfeeff', stone: '#d9d5cc', tuft: '#8fdc58',
  },
  valley: {
    grass: '#5fbd6b', dry: '#93cf72', shade: '#3f8a58', sand: '#dccf9f', rock: '#a9b0bb', dirt: '#c9a677', wet: '#a98f63',
    water: '#4fc3dc', deep: '#2379b8', foam: '#effcff', fog: '#c5e4e6', sky: '#e2f3f6', bounce: '#9fbf8d', sun: '#fff3d6', sunK: 2.0, skyK: 1.62, rim: '#c4ecff', stone: '#ccd2dc', tuft: '#6fd07a',
  },
  desert: {
    grass: '#dfce7c', dry: '#f4d596', shade: '#b5b563', sand: '#fbe8b8', rock: '#d99a68', dirt: '#dba967', wet: '#c08f55',
    water: '#4fd3cd', deep: '#1f94a8', foam: '#f3fffb', fog: '#ffe9c6', sky: '#fff5e0', bounce: '#e6bd84', sun: '#ffecc2', sunK: 2.1, skyK: 1.55, rim: '#fff0cf', stone: '#f0b083', tuft: '#c9c765',
  },
  snow: {
    grass: '#eaf4fd', dry: '#dbe9f6', shade: '#c2d9ea', sand: '#d5e6f3', rock: '#9fb1c9', dirt: '#c3bdb8', wet: '#a9c6da',
    water: '#a5e2f8', deep: '#5fb2e2', foam: '#ffffff', fog: '#dcecfa', sky: '#f2f9ff', bounce: '#c4d3e4', sun: '#fff2dc', sunK: 1.95, skyK: 1.72, rim: '#dff2ff', stone: '#c3d0e0', tuft: '#cfe6df',
  },
  volcano: {
    grass: '#a58a86', dry: '#b89b8b', shade: '#7d6469', sand: '#8d6a62', rock: '#6d5a68', dirt: '#c7a187', wet: '#5b4048',
    water: '#ff9a34', deep: '#ff6a1c', foam: '#ffe27a', lava: true, fog: '#c99a8a', sky: '#ffe3cf', bounce: '#b0776a', sun: '#ffe2bd', sunK: 2.05, skyK: 1.6, rim: '#ffd0b0', stone: '#8d7a88', tuft: '#a07f70',
  },
}

const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }
/** Texels to a metre in the painted maps, and how far they reach beyond the field. */
const RES = 2, PAD = 18
export const WATER_Y = -.42
/** A deck reaches this far under its kerb, and its bank is this steep. */
const KERB = .5, BANK = .4
const SPAN = 8

const NOISE = /* glsl */`
uniform sampler2D uNoise;
vec4 grain(vec2 p) { return texture2D(uNoise, p); }
`
const GROUND_HEAD = /* glsl */`
uniform sampler2D uField, uWear;
uniform vec4 uRegion;
uniform vec2 uSize;
uniform vec3 cGrass, cDry, cShade, cSand, cRock, cDirt, cWet;
uniform vec3 uGates[3];
uniform vec4 uDecks[2];
uniform float uTime;
varying vec3 vWorld;
float gEmber = 0.0;
` + NOISE
const GROUND_BODY = /* glsl */`
{
  vec2 wp = vWorld.xz;
  vec4 fld = texture2D(uField, (wp - uRegion.xy) * uRegion.zw);
  float lake = fld.r * 16.0 - 8.0, wood = fld.g * 16.0 - 8.0, ridge = fld.b * 16.0 - 8.0, road = fld.a;
  // Turned out of line with the map, or the edges of the turf would run in little steps.
  vec2 askew = mat2(0.82, 0.57, -0.57, 0.82) * wp;
  vec4 big = grain(wp * 0.011), mid = grain(askew * 0.043 + 0.37), fine = grain(askew.yx * vec2(0.17, -0.17) + 0.11);
  float n1 = big.r, n2 = mid.g, n3 = fine.b;
  // Water keeps the grass green; the open flats are paler.
  vec3 g = mix(cGrass, cDry, smoothstep(1.5, 8.5, lake + (n1 - 0.5) * 7.0) * 0.8);
  g *= 0.955 + 0.075 * smoothstep(0.47, 0.53, n1 * 0.55 + n2 * 0.45) + 0.05 * (n3 - 0.5);
  g = mix(g, cShade, smoothstep(1.6, -0.6, wood + (n2 - 0.5) * 2.4) * 0.85);
  float rk = smoothstep(1.2, -0.2, ridge + (n2 - 0.5) * 2.2);
  g = mix(g, cRock * (0.88 + 0.26 * n3), rk);
  g = mix(g, cSand * (0.97 + 0.06 * n3), smoothstep(1.25, 0.55, lake + (n3 - 0.5) * 0.5));
  g = mix(g, cWet, smoothstep(0.35, -0.35, lake));
  // Feet wear the turf away, most of all in the middle of the road.
  vec2 inField = step(vec2(0.0), wp) * step(wp, uSize);
  vec4 feet = texture2D(uWear, wp / uSize) * inField.x * inField.y;
  float worn = max(road * 0.62, feet.r) + (n2 - 0.5) * 0.34 + (n3 - 0.5) * 0.12;
  vec3 dirt = cDirt * (0.95 + 0.1 * n3);
  dirt = mix(dirt, cDirt * 0.88, smoothstep(0.8, 1.15, worn + (n1 - 0.5) * 0.3));
  // The turf darkens where it breaks off, and the lip of the path catches the light.
  float open = (1.0 - rk) * smoothstep(-0.1, 0.5, lake);
  g = mix(g, g * 0.86, smoothstep(0.3, 0.4, worn) * open);
  g = mix(g, mix(dirt * 1.1, dirt, smoothstep(0.43, 0.54, worn)), smoothstep(0.4, 0.44, worn) * open);
  g = mix(g, vec3(0.05, 0.035, 0.035), clamp(feet.g * 1.25 + (n3 - 0.5) * 0.3 * step(0.05, feet.g), 0.0, 0.72));
  // Paving where the road crosses the water.
  for (int i = 0; i < 2; i++) {
    vec4 d = uDecks[i];
    if (d.z <= 0.0) continue;
    vec2 q = abs(wp - d.xy) - d.zw;
    if (max(q.x, q.y) < 0.0) {
      vec2 cell = vec2(wp.x - d.x, wp.y - d.y) / vec2(1.5, 1.05);
      cell.x += 0.5 * mod(floor(cell.y), 2.0);
      vec2 f = abs(fract(cell) - 0.5);
      float line = smoothstep(0.42, 0.47, max(f.x, f.y));
      vec3 slab = mix(vec3(0.62, 0.6, 0.6), vec3(0.74, 0.7, 0.66), grain(floor(cell) * 0.137).r);
      slab = mix(slab, dirt, smoothstep(0.55, 1.05, worn) * 0.45);
      g = mix(mix(slab, slab * 0.68, line), g, smoothstep(-0.25, 0.0, max(q.x, q.y) + (n3 - 0.5) * 0.3) * step(q.x, q.y));
    }
  }
  // The land around a demon gate is scorched and still glowing.
  float curse = 0.0;
  for (int i = 0; i < 3; i++) if (uGates[i].z > 0.0) curse = max(curse, 1.0 - smoothstep(4.0, uGates[i].z, length((wp - uGates[i].xy) * vec2(1.0, 1.1)) + (n2 - 0.5) * 9.0));
  curse *= smoothstep(-0.4, 0.8, lake);
  g = mix(g, mix(vec3(0.115, 0.06, 0.13), vec3(0.2, 0.1, 0.19), n3), curse * 0.92);
  float vein = 1.0 - smoothstep(0.0, 0.045, abs(mid.r - 0.5));
  gEmber = vein * smoothstep(0.35, 0.9, curse) * (0.7 + 0.3 * sin(uTime * 1.7 + n1 * 20.0));
  diffuseColor.rgb = g;
}
`

const WATER_VERT = /* glsl */`
varying vec2 vXZ;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }
`
const WATER_FRAG = /* glsl */`
uniform sampler2D uField;
uniform vec4 uRegion;
uniform vec3 uWater, uDeep, uFoam;
uniform float uTime, uLava;
varying vec2 vXZ;
` + NOISE + /* glsl */`
void main() {
  float lake = texture2D(uField, (vXZ - uRegion.xy) * uRegion.zw).r * 16.0 - 8.0;
  if (lake > 1.4) discard;
  float d = -lake;
  vec4 a = grain(vXZ * 0.05 + vec2(uTime * 0.006, uTime * 0.004)), b = grain(vXZ * 0.12 - vec2(uTime * 0.011, 0.0));
  vec3 c;
  // Both surfaces drift: the pattern is bent a little by the slow noise so that it never looks tiled.
  vec2 bend = (vec2(a.r, a.g) - 0.5) * 0.12;
  if (uLava > 0.5) {
    float plate = grain(vXZ * 0.034 + bend + vec2(uTime * 0.0022, uTime * 0.0016)).a, small = grain(vXZ * 0.081 - bend).a;
    float heat = 0.5 + 0.5 * sin(uTime * 0.7 + a.b * 9.0);
    c = mix(uWater, uDeep, smoothstep(0.0, 2.6, d + (b.r - 0.5)));
    float crust = smoothstep(0.1 + 0.05 * heat, 0.3, plate) * smoothstep(0.3, 1.5, d);
    c = mix(c, mix(vec3(0.36, 0.13, 0.13), vec3(0.5, 0.19, 0.15), b.g), crust * 0.94);
    c = mix(c, uDeep, smoothstep(0.1, 0.03, small) * crust * (0.35 + 0.4 * heat));
    c = mix(c, uFoam, smoothstep(0.6, 0.0, d) * (0.65 + 0.35 * sin(uTime * 2.0 + b.r * 9.0)) + smoothstep(0.1, 0.0, plate) * smoothstep(0.8, 2.0, d) * 0.55);
  } else {
    c = mix(uWater, uDeep, smoothstep(0.2, 3.6, d + (a.r - 0.5) * 2.0));
    float ripple = sin(d * 5.2 - uTime * 1.5 + b.r * 7.0) * 0.5 + 0.5;
    float foam = smoothstep(0.42, 0.12, d) + smoothstep(1.9, 0.3, d) * smoothstep(0.72, 0.9, ripple) * 0.75;
    // Light plays over the shallows in a net of bright lines.
    float net = smoothstep(0.16, 0.02, grain(vXZ * 0.06 + bend + vec2(uTime * 0.009, 0.0)).a) * smoothstep(0.35, 1.2, d) * (0.35 + 0.65 * smoothstep(4.5, 1.0, d));
    c = mix(c, mix(uWater, uFoam, 0.45), net * 0.42);
    c = mix(c, uFoam, clamp(foam, 0.0, 0.9));
  }
  gl_FragColor = vec4(c, 1.0);
}
`
/** Colours for shaders that write to the screen directly. */
export const screen = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255) }

/** The lie of the land: distances to water, wood and rock as painted, streams included, and how high the ground is. */
export interface Lay { lakeAt(x: number, z: number): number; woodAt(x: number, z: number): number; ridgeAt(x: number, z: number): number; height(x: number, z: number): number }
export function layOf(map: BattleMap): Lay {
  const { w, h, shapes, hurdles, spec } = map
  const of = (kind: string) => shapes.filter(s => s.kind === kind)
  const lakes = of('lake'), woods = of('wood'), ridges = of('ridge'), brooks = hurdles.filter(o => o.kind === 'brook')
  const least = (list: typeof shapes, x: number, z: number) => { let d = SPAN; for (const s of list) d = Math.min(d, shapeDistance(s, x, z, spec.seed)); return d }
  const lakeAt = (x: number, z: number) => {
    let d = Math.max(least(lakes, x, z), onDeck(map.crossings, x, z, KERB))
    for (const o of brooks) {
      const dx = o.x2 - o.x1, dz = o.z2 - o.z1, l = Math.hypot(dx, dz) || 1, u = clamp(((x - o.x1) * dx + (z - o.z1) * dz) / (l * l), -1.5 / l, 1 + 1.5 / l)
      const wind = Math.sin(u * l * .8) * .22
      const q = Math.abs(-(x - o.x1) * dz / l + (z - o.z1) * dx / l + wind)
      const over = Math.max(0, Math.abs(((x - o.x1) * dx + (z - o.z1) * dz) / l - l / 2) - l / 2 - 1.5)
      d = Math.min(d, Math.hypot(q, over) - .78)
    }
    return d
  }
  const woodAt = (x: number, z: number) => least(woods, x, z)
  const ridgeAt = (x: number, z: number) => least(ridges, x, z)
  /** How far a point is from the lanes the horde comes in by, which must stay flat beyond the edge of the map. */
  const laneAt = (x: number, z: number) => {
    let d = Infinity
    for (const g of map.gates) {
      const u = clamp(-(x - g.x) * g.dx - (z - g.z) * g.dz, 0, 60)
      d = Math.min(d, Math.hypot(x - g.x + g.dx * u, z - g.z + g.dz * u))
    }
    return d
  }
  const height = (x: number, z: number) => {
    const lake = lakeAt(x, z), wood = woodAt(x, z), ridge = ridgeAt(x, z)
    if (onDeck(map.crossings, x, z, KERB) > -.01) return 0
    let y = 0
    if (ridge < .8) y = Math.max(y, 3.1 * ease((.8 - ridge) / 4.4) * (.72 + .56 * noise2(x * .5, z * .5, spec.seed + 5)))
    if (wood < .6) y = Math.max(y, .4 * ease((.6 - wood) / 2))
    const out = Math.max(-x, x - w, -z, z - h)
    if (out > 0) {
      const lane = ease((laneAt(x, z) - 12) / 8), far = ease(out / 30)
      y = Math.max(y, lane * ease((out - .4) / 9) * (1.1 + 7.5 * far) * (.45 + .9 * noise2(x * .07 + 9, z * .07 + 9, spec.seed + 11)) * ease((lake + .4) / 4))
    }
    if (lake < 1) y = Math.min(y, 0) - 1.55 * ease((1 - lake) / 3.4)
    return y
  }
  return { lakeAt, woodAt, ridgeAt, height }
}

export class Land {
  readonly palette: Palette
  readonly group = new THREE.Group()
  readonly time = { value: 0 }
  private wear: Uint8Array
  private tread: Float32Array
  private wearTex: THREE.DataTexture
  private dirty = false
  private trash: { dispose(): void }[] = []
  private lay: Lay

  constructor(readonly map: BattleMap) {
    const { w, h } = map
    this.palette = PALETTES[map.biome]
    this.lay = layOf(map)

    const field = this.paint()
    const noise = this.keep(noiseTexture())
    this.wear = new Uint8Array(w * RES * h * RES * 2)
    this.tread = new Float32Array(w * RES * h * RES * 2)
    this.wearTex = this.keep(new THREE.DataTexture(this.wear, w * RES, h * RES, THREE.RGFormat))
    this.wearTex.magFilter = this.wearTex.minFilter = THREE.LinearFilter
    this.wearTex.unpackAlignment = 1
    this.wearTex.needsUpdate = true
    const region = { value: new THREE.Vector4(-PAD, -PAD, 1 / (w + PAD * 2), 1 / (h + PAD * 2)) }
    this.buildGround(field, noise, region)
    this.buildWater(field, noise, region)
  }
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t }

  /** Distances and the well-trodden road, as one texture. */
  private paint() {
    const { w, h, roads, trails } = this.map, tw = (w + PAD * 2) * RES, th = (h + PAD * 2) * RES, px = new Uint8Array(tw * th * 4)
    const road = new Float32Array(tw * th)
    const tread = (x: number, z: number, wide: number, worn = 1) => {
      const cx = (x + PAD) * RES, cz = (z + PAD) * RES, R = wide * RES
      for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(th - 1, cz + R); j++) for (let k = Math.max(0, Math.floor(cx - R)); k <= Math.min(tw - 1, cx + R); k++) {
        const v = ease(1 - Math.hypot(k - cx, j - cz) / R) * worn
        if (v > road[j * tw + k]) road[j * tw + k] = v
      }
    }
    for (const r of roads) for (let i = 0; i < r.n; i++) tread(r.x[i], r.z[i], 5.4)
    // A side path comes out of the woods and loses itself in the grass.
    for (const t of trails) for (let i = -PAD; i < TRAIL; i += .5) {
      const k = Math.floor(Math.max(0, i)), a = Math.min(1, Math.max(0, i) - k), { x, z } = t.road, winds = Math.sin(i * .5 + t.z) * .4
      tread(x[k] + (x[k + 1] - x[k]) * a + Math.min(0, i) * t.dx, z[k] + (z[k + 1] - z[k]) * a + winds, 2.7, Math.min(1, (TRAIL - i) / 14))
    }
    const code = (d: number) => clamp(Math.round((d + SPAN) / (SPAN * 2) * 255), 0, 255)
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const x = (i + .5) / RES - PAD, z = (j + .5) / RES - PAD, k = (j * tw + i) * 4
      px[k] = code(this.lakeAt(x, z)); px[k + 1] = code(this.woodAt(x, z)); px[k + 2] = code(this.ridgeAt(x, z)); px[k + 3] = Math.round(road[j * tw + i] * 255)
    }
    const t = this.keep(new THREE.DataTexture(px, tw, th, THREE.RGBAFormat))
    t.magFilter = t.minFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }

  lakeAt(x: number, z: number) { return this.lay.lakeAt(x, z) }
  woodAt(x: number, z: number) { return this.lay.woodAt(x, z) }
  ridgeAt(x: number, z: number) { return this.lay.ridgeAt(x, z) }
  height(x: number, z: number) { return this.lay.height(x, z) }

  private buildGround(field: THREE.Texture, noise: THREE.Texture, region: { value: THREE.Vector4 }) {
    const { w, h, gates, crossings } = this.map
    const axis = (n: number, before: number, after: number) => {
      const out: number[] = []
      for (let v = -before; v < -4; v += Math.max(1.6, -v * .13)) out.push(v)
      for (let v = -4; v < n + 4; v += .8) out.push(v)
      for (let v = n + 4; v < n + after; v += Math.max(1.6, (v - n) * .13)) out.push(v)
      out.push(n + after)
      return out
    }
    // A line of its own along each side of a causeway, so that the paving is level right up to the kerb.
    const edges = crossings.flatMap(c => [-1, 1].flatMap(s => [KERB, KERB + BANK].map(k => c.x + s * (c.w / 2 + k))))
    const xs = [...axis(w, 74, 74).filter(x => !edges.some(e => Math.abs(e - x) < .3)), ...edges].sort((a, b) => a - b), zs = axis(h, 66, 40), cols = xs.length, pos = new Float32Array(cols * zs.length * 3)
    zs.forEach((z, j) => xs.forEach((x, i) => { const k = (j * cols + i) * 3; pos[k] = x; pos[k + 1] = this.height(x, z); pos[k + 2] = z }))
    const index: number[] = []
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1
      if ((i + j) & 1) index.push(a, c, b, b, c, d)
      else index.push(a, c, d, a, d, b)
    }
    const geo = this.keep(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const p = this.palette, mat = this.keep(new THREE.MeshLambertMaterial()), tint = (hex: string) => ({ value: new THREE.Color(hex) })
    const gate = [0, 1, 2].map(i => gates[i] ? new THREE.Vector3(gates[i].x - gates[i].dx * 3, gates[i].z - gates[i].dz * 3, 17) : new THREE.Vector3())
    const deck = [0, 1].map(i => crossings[i] ? new THREE.Vector4(crossings[i].x, crossings[i].z, crossings[i].w / 2 + .3, crossings[i].len / 2 + .6) : new THREE.Vector4())
    const wear = { value: this.wearTex }
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, {
        uField: { value: field }, uWear: wear, uNoise: { value: noise }, uRegion: region, uSize: { value: new THREE.Vector2(w, h) }, uTime: this.time,
        cGrass: tint(p.grass), cDry: tint(p.dry), cShade: tint(p.shade), cSand: tint(p.sand), cRock: tint(p.rock), cDirt: tint(p.dirt), cWet: tint(p.wet),
        uGates: { value: gate }, uDecks: { value: deck },
      })
      s.vertexShader = 'varying vec3 vWorld;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = position;')
      s.fragmentShader = GROUND_HEAD + s.fragmentShader
        .replace('#include <color_fragment>', GROUND_BODY)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.16, 0.12) * gEmber;')
    }
    mat.customProgramCacheKey = () => 'hr-land'
    const mesh = new THREE.Mesh(geo, mat)
    mesh.receiveShadow = true
    mesh.castShadow = false
    this.group.add(mesh)
  }

  private buildWater(field: THREE.Texture, noise: THREE.Texture, region: { value: THREE.Vector4 }) {
    if (!this.map.shapes.some(s => s.kind === 'lake') && !this.map.hurdles.some(o => o.kind === 'brook')) return
    const { w, h } = this.map, p = this.palette
    const geo = this.keep(new THREE.PlaneGeometry(w + PAD * 2, h + PAD * 2).rotateX(-Math.PI / 2))
    const mat = this.keep(new THREE.ShaderMaterial({
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
      uniforms: { uField: { value: field }, uNoise: { value: noise }, uRegion: region, uTime: this.time, uLava: { value: p.lava ? 1 : 0 },
        uWater: { value: screen(p.water) }, uDeep: { value: screen(p.deep) }, uFoam: { value: screen(p.foam) } },
    }))
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(w / 2, WATER_Y, h / 2)
    this.group.add(mesh)
  }

  /** One footfall. The dirt shows after a few hundred. */
  tramp(x: number, z: number, k: number) {
    const { w, h } = this.map
    if (x < 0 || z < 0 || x >= w || z >= h) return
    const i = (Math.floor(z * RES) * w * RES + Math.floor(x * RES)) * 2
    this.tread[i] += (1 - this.tread[i]) * k
    this.dirty = true
  }
  /** A burn mark that slowly fades. */
  scorch(x: number, z: number, r: number, k: number) {
    const { w, h } = this.map
    for (let j = Math.max(0, Math.floor((z - r) * RES)); j <= Math.min(h * RES - 1, (z + r) * RES); j++) for (let i = Math.max(0, Math.floor((x - r) * RES)); i <= Math.min(w * RES - 1, (x + r) * RES); i++) {
      const d = Math.hypot((i + .5) / RES - x, (j + .5) / RES - z) / r
      if (d < 1) { const c = (j * w * RES + i) * 2 + 1; this.tread[c] = Math.min(1, Math.max(this.tread[c], k * (1 - d * d))) }
    }
    this.dirty = true
  }
  /** Hands the latest tracks to the graphics card; `dt` is the time since the last call. */
  settle(dt: number) {
    const { tread, wear } = this, fade = Math.exp(-dt / 16)
    if (!this.dirty) return
    for (let i = 0; i < wear.length; i += 2) {
      if (tread[i + 1] > .003) tread[i + 1] *= fade; else tread[i + 1] = 0
      wear[i] = tread[i] * 255; wear[i + 1] = tread[i + 1] * 255
    }
    this.wearTex.needsUpdate = true
  }

  dispose() { for (const t of this.trash) t.dispose(); this.trash = []; this.group.clear() }
}

/** Soft tiling noise in three channels and a tiling pattern of cells in the fourth, cheaper than working them out for every pixel. */
function noiseTexture() {
  const n = 256, out = new Uint8Array(n * n * 4)
  const layer = (seed: number, cells: number, x: number, y: number) => {
    const fx = x / n * cells, fy = y / n * cells, i = Math.floor(fx), j = Math.floor(fy), u = ease(fx - i), v = ease(fy - j)
    const at = (a: number, b: number) => hash2((a % cells + cells) % cells, (b % cells + cells) % cells, seed)
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v)
  }
  const cells = 9, wrap = (v: number) => (v % cells + cells) % cells
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4
    for (let c = 0; c < 3; c++) out[k + c] = 255 * clamp(layer(c * 7 + 1, 8, x, y) * .58 + layer(c * 7 + 2, 16, x, y) * .28 + layer(c * 7 + 3, 32, x, y) * .14, 0, 1)
    const fx = x / n * cells, fy = y / n * cells, i = Math.floor(fx), j = Math.floor(fy)
    let near = 9, next = 9
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const d = Math.hypot(i + a + .15 + .7 * hash2(wrap(i + a), wrap(j + b), 91) - fx, j + b + .15 + .7 * hash2(wrap(i + a), wrap(j + b), 92) - fy)
      if (d < near) { next = near; near = d } else if (d < next) next = d
    }
    out[k + 3] = 255 * clamp((next - near) * 1.6, 0, 1)
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
