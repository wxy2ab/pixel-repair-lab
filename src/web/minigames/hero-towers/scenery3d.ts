// The static picture of a level: lighting for its time of day, painted ground,
// water, bridges, the planned scenery and the small lights and smoke that make
// the landmarks feel lived in. The renderer owns gameplay objects; this owns
// everything that only sets the scene.
import * as THREE from 'three'
import { DRESSED, flooded, planBackdrop, runOn } from './backdrop'
import { fallbackGeometry, type ModelLibrary } from './models'
import { edgeAt } from './geo'
import { BRIDGE_INNER, bridgeFrame, clearOfParapets, DECK_HALF, type RoadLayout } from './roads'
import { groundHeight } from './scenery'
import { drawnSizes, freely, type Drawn } from './sceneSize'
import type { Biome, Decor, Fluid, MapDef, Mood, PatchKind, Point, SceneDef } from './types'

export type Palette = { ground: [string, string]; road: string; edge: string; fog: string; sky: string; light: string; hemi: [string, string] }
export const BIOMES: Record<Biome, Palette> = {
  meadow: { ground: ['#7dba57', '#67a548'], road: '#d8b57f', edge: '#a17c4b', fog: '#cfe6c6', sky: '#a8d8f5', light: '#fff3dc', hemi: ['#d8f0ff', '#557a3a'] },
  desert: { ground: ['#e6c681', '#d6ae66'], road: '#b98a55', edge: '#93663b', fog: '#f1dcb2', sky: '#f4d9a6', light: '#fff0d0', hemi: ['#fff1d6', '#9a7445'] },
  snow: { ground: ['#eef4fa', '#d4e2ee'], road: '#a9b8c8', edge: '#7f90a3', fog: '#dce8f3', sky: '#c6dcf0', light: '#f2f8ff', hemi: ['#ffffff', '#8aa0b8'] },
  swamp: { ground: ['#66844e', '#526e42'], road: '#b8a274', edge: '#7d6a45', fog: '#a7b89a', sky: '#9fb39a', light: '#e8f2d8', hemi: ['#d0e2c8', '#3f5434'] },
  volcano: { ground: ['#5f4d48', '#4b3c3c'], road: '#93715a', edge: '#5b4336', fog: '#7a5a52', sky: '#6b4a45', light: '#ffd8b8', hemi: ['#ffcfb0', '#3a2626'] },
  shadow: { ground: ['#4f4a68', '#3f3a56'], road: '#87839c', edge: '#5b5774', fog: '#4a4566', sky: '#3c3657', light: '#e2d6ff', hemi: ['#c9bfff', '#2a2640'] },
  crystal: { ground: ['#5b6688', '#4a5476'], road: '#a597c4', edge: '#6b6090', fog: '#6e6c9c', sky: '#4f4d82', light: '#f1e8ff', hemi: ['#ddd3ff', '#363160'] },
  storm: { ground: ['#7c9876', '#698463'], road: '#b6aa8f', edge: '#7c705b', fog: '#9eabb6', sky: '#8193a5', light: '#eef3ff', hemi: ['#e1eaf6', '#45523e'] },
}

/** How one level is lit: colours, sun direction and how strongly lamps and embers glow. */
export interface Look {
  sky: THREE.Color; fog: THREE.Color; fogScale: number
  sun: THREE.Color; sunIntensity: number; sunDir: THREE.Vector3
  hemiSky: THREE.Color; hemiGround: THREE.Color; hemiIntensity: number
  /** Multiplier for unlit surfaces such as water, so they match the light. */
  shade: number
  glow: number
  vignette: THREE.Color; vignetteStrength: number
  /** Colour multiplied over the lit world before lights and effects are added. */
  grade: THREE.Color | null
}
interface MoodStyle {
  sun: [string, number]; sunScale: number; dir: [number, number, number]
  hemiSky: [string, number]; hemiGround: [string, number]; hemiScale: number
  fog: [string, number]; sky: [string, number]; shade: number; glow: number; vignette: [string, number]; grade: [number, number, number] | null
}
const MOODS: Record<Mood, MoodStyle> = {
  morning: { sun: ['#ffd6b0', .45], sunScale: .95, dir: [-30, 22, 16], hemiSky: ['#ffe0c8', .25], hemiGround: ['#6a5a48', .1], hemiScale: .98,
    fog: ['#f6e2d0', .35], sky: ['#ffd8c0', .35], shade: .96, glow: .3, vignette: ['#3a2418', .18], grade: [1, .965, .93] },
  day: { sun: ['#ffffff', 0], sunScale: 1, dir: [-18, 34, 22], hemiSky: ['#ffffff', 0], hemiGround: ['#000000', 0], hemiScale: 1,
    fog: ['#ffffff', 0], sky: ['#ffffff', 0], shade: 1, glow: .2, vignette: ['#141410', .16], grade: null },
  golden: { sun: ['#ffb05a', .55], sunScale: 1.04, dir: [26, 19, 12], hemiSky: ['#ffd49a', .3], hemiGround: ['#6a4a2a', .15], hemiScale: .94,
    fog: ['#f2c48a', .4], sky: ['#f5b870', .45], shade: .95, glow: .45, vignette: ['#4a2408', .26], grade: [1, .9, .76] },
  dusk: { sun: ['#ff9468', .66], sunScale: .98, dir: [30, 15, -4], hemiSky: ['#b898da', .46], hemiGround: ['#4a3658', .4], hemiScale: .92,
    fog: ['#8a6a9e', .5], sky: ['#8a5aa0', .55], shade: .82, glow: .9, vignette: ['#2a1238', .32], grade: [.98, .85, .95] },
  // Moonlight, not darkness: blue enough to tell it from the day, bright enough to tell a troop from the road it walks on.
  night: { sun: ['#a8c0ff', .8], sunScale: .92, dir: [-14, 26, -8], hemiSky: ['#8098d4', .55], hemiGround: ['#24304c', .5], hemiScale: .92,
    fog: ['#24304e', .6], sky: ['#18223c', .72], shade: .74, glow: 1.15, vignette: ['#040816', .38], grade: [.84, .9, 1.06] },
}

export function moodLook(palette: Palette, mood: Mood, weather: string[]): Look {
  const m = MOODS[mood]
  const mix = (base: string, [to, k]: [string, number]) => new THREE.Color(base).lerp(new THREE.Color(to), k)
  const rain = weather.includes('rain'), mist = weather.includes('mist')
  const look: Look = {
    sky: mix(palette.sky, m.sky), fog: mix(palette.fog, m.fog), fogScale: mist ? .55 : rain ? .75 : 1,
    sun: mix(palette.light, m.sun), sunIntensity: 1.55 * m.sunScale * (rain ? .8 : 1), sunDir: new THREE.Vector3(...m.dir).normalize(),
    hemiSky: mix(palette.hemi[0], m.hemiSky), hemiGround: mix(palette.hemi[1], m.hemiGround), hemiIntensity: 1.25 * m.hemiScale,
    shade: m.shade * (rain ? .9 : 1), glow: m.glow, vignette: new THREE.Color(m.vignette[0]), vignetteStrength: m.vignette[1] + (rain ? .06 : 0),
    grade: m.grade || rain ? new THREE.Color(...(m.grade ?? [1, 1, 1])) : null,
  }
  if (rain) look.grade!.multiply(new THREE.Color(.88, .92, 1))
  if (rain) { look.sky.lerp(new THREE.Color('#5a6676'), .3); look.fog.lerp(new THREE.Color('#7a8696'), .25) }
  return look
}

// ------------------------------------------------------------------ ground
const PATCH_COLOR: Record<PatchKind, string> = {
  dirt: '#a88a5c', paving: '#bdb6a8', wheat: '#d8b64e', tilled: '#7f5c3c', pasture: '#8cc560', sand: '#e6d29a',
  moss: '#5f7c45', ash: '#4a4545', scorch: '#2e2523', snow: '#f4f8fc', glow: '#8f7ae0', bloom: '#93405e',
}
const DIM: Partial<Record<Biome, number>> = { shadow: .9, crystal: .86, volcano: .86, swamp: .9 }
const SHORE: Record<Fluid, string> = {
  water: '#d8c898', ice: '#eef6fc', swamp: '#56553a', lava: '#2a1d1a', gold: '#3a2a1a', toxic: '#5d6a35',
  sulfur: '#d6c46a', quicksand: '#c4a46c', void: '#2a2244', mirror: '#b4b6dc',
}
const BED: Record<Fluid, string> = {
  water: '#3a6a7a', ice: '#a8c8dc', swamp: '#2e3a26', lava: '#3a1208', gold: '#4a3008', toxic: '#2a4a18',
  sulfur: '#8a7420', quicksand: '#9a7a48', void: '#0a0614', mirror: '#7a80b0',
}
interface FluidStyle { deep: string; shallow: string; glint: string; speed: number; flow: number; lit: boolean; crust?: string; glow?: string }
const FLUIDS: Record<Fluid, FluidStyle> = {
  water: { deep: '#2f78b8', shallow: '#58aee0', glint: '#e8f6ff', speed: 1, flow: .35, lit: true },
  ice: { deep: '#9cc8e6', shallow: '#e2f2fc', glint: '#ffffff', speed: .06, flow: 0, lit: true },
  swamp: { deep: '#3a5232', shallow: '#5f7a48', glint: '#b4c890', speed: .45, flow: .15, lit: true },
  lava: { deep: '#c02c08', shallow: '#ffa21c', glint: '#fff2a8', speed: .55, flow: .5, lit: false, crust: '#3a160c', glow: '#ff6a24' },
  gold: { deep: '#c4820c', shallow: '#ffd860', glint: '#fffbe0', speed: .6, flow: .5, lit: false, glow: '#ffc040' },
  toxic: { deep: '#2e7a1c', shallow: '#8ef040', glint: '#eaffb0', speed: .7, flow: .2, lit: false, glow: '#7aff40' },
  sulfur: { deep: '#a88c1c', shallow: '#eedc58', glint: '#fffbd0', speed: .5, flow: .1, lit: true },
  quicksand: { deep: '#a07e4a', shallow: '#d2b27a', glint: '#e8d4a8', speed: .15, flow: 0, lit: true },
  void: { deep: '#0a0516', shallow: '#36186a', glint: '#d6b4ff', speed: .35, flow: .25, lit: false, glow: '#7a44ff' },
  mirror: { deep: '#8a92cc', shallow: '#e6eaff', glint: '#ffffff', speed: .25, flow: 0, lit: true },
}

const waterVertex = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute float flow;
varying vec3 vWorld;
varying float vFlow;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vFlow = flow;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`
const waterFragment = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform vec3 deep;
uniform vec3 shallow;
uniform vec3 glint;
uniform vec3 crust;
uniform float crusted;
uniform float time;
uniform float speed;
uniform float flowAmp;
uniform float light;
varying vec3 vWorld;
varying float vFlow;
void main() {
  vec2 p = vWorld.xz;
  float t = time * speed;
  float w = sin(p.x * 1.25 + t * 1.1) * sin(p.y * 1.05 - t * .9) + .5 * sin((p.x + p.y) * 2.1 + t * 1.7);
  w += flowAmp * sin(vFlow * 2.4 - time * 2.6 + sin(p.x * .7) * 1.5);
  vec3 col = mix(deep, shallow, clamp(.5 + .3 * w, 0.0, 1.0));
  // Glints on a warped grid, so they scatter instead of lining up.
  vec2 q = p * 1.6 + vec2(sin(p.y * .83 + t * .7), cos(p.x * .77 - t * .6)) * 1.3;
  float s = smoothstep(.93, 1.0, sin(q.x * 2.3 + t * 1.3 + vFlow * .8) * sin(q.y * 2.1 - t * 1.1 + sin(q.x * .7) * 2.0));
  col += glint * s * .5;
  if (crusted > 0.5) {
    float c = sin(p.x * .9 + t * .3) * sin(p.y * .8 - t * .25) + .6 * sin(p.x * 2.3 - p.y * 1.9 + t * .4);
    col = mix(col, crust, smoothstep(.35, .9, c) * .85);
  }
  gl_FragColor = vec4(col * light, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

/** Signed distance to the water (negative under it), sampled from a coarse bucket grid. */
class WaterField {
  private cells = new Map<number, number[]>()
  private segs: number[] = []
  private polys: { pts: Point[]; box: [number, number, number, number]; fluid: Fluid }[] = []
  private fluids: Fluid[] = []
  private sea: SceneDef['sea'] | null
  constructor(scene: SceneDef, private reach: number) {
    this.sea = scene.sea ?? null
    for (const pool of scene.pools) {
      const xs = pool.points.map(p => p.x), zs = pool.points.map(p => p.z)
      this.polys.push({ pts: pool.points, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], fluid: pool.fluid })
      for (let i = 0; i < pool.points.length; i++) {
        const a = pool.points[i], b = pool.points[(i + 1) % pool.points.length]
        this.add(a, b, 0, pool.fluid)
      }
    }
    for (const river of scene.rivers) for (let i = 1; i < river.points.length; i++) this.add(river.points[i - 1], river.points[i], river.half, river.fluid)
  }
  private key(i: number, j: number) { return (i + 512) * 4096 + j + 512 }
  private add(a: Point, b: Point, half: number, fluid: Fluid) {
    const id = this.segs.length / 5
    this.segs.push(a.x, a.z, b.x, b.z, half)
    this.fluids.push(fluid)
    const r = half + this.reach
    for (let i = Math.floor((Math.min(a.x, b.x) - r) / 4); i <= Math.floor((Math.max(a.x, b.x) + r) / 4); i++)
      for (let j = Math.floor((Math.min(a.z, b.z) - r) / 4); j <= Math.floor((Math.max(a.z, b.z) + r) / 4); j++) {
        const k = this.key(i, j)
        let list = this.cells.get(k)
        if (!list) this.cells.set(k, list = [])
        list.push(id)
      }
  }
  /** Distance to the nearest shore (negative inside), and which fluid. */
  sample(x: number, z: number): [number, Fluid | null] {
    let best = Infinity, fluid: Fluid | null = null
    // The sea: everything beyond the shore line.
    if (this.sea) { best = z - edgeAt(this.sea, x); fluid = this.sea.fluid }
    const list = this.cells.get(this.key(Math.floor(x / 4), Math.floor(z / 4)))
    if (!list) return [best, fluid]
    for (const id of list) {
      const s = this.segs
      const ax = s[id * 5], az = s[id * 5 + 1], bx = s[id * 5 + 2], bz = s[id * 5 + 3], half = s[id * 5 + 4]
      const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l))
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - half
      if (d < best) { best = d; fluid = this.fluids[id] }
    }
    // Pool edges have no width: inside a pool the distance turns negative.
    for (const poly of this.polys) {
      const [x0, z0, x1, z1] = poly.box
      if (x < x0 || x > x1 || z < z0 || z > z1) continue
      if (inside(poly.pts, x, z)) {
        let edge = Infinity
        for (let i = 0; i < poly.pts.length; i++) {
          const a = poly.pts[i], b = poly.pts[(i + 1) % poly.pts.length]
          const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l))
          edge = Math.min(edge, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
        }
        if (-edge < best) { best = -edge; fluid = poly.fluid }
      }
    }
    return [best, fluid]
  }
}
function inside(pts: Point[], x: number, z: number) {
  let c = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j]
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c
  }
  return c
}
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }

let radialTexture: THREE.Texture | null = null
export function softTexture() {
  if (radialTexture) return radialTexture
  const size = 64
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
  if (!canvas) return radialTexture = new THREE.Texture()
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(.35, 'rgba(255,255,255,.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  radialTexture = new THREE.CanvasTexture(canvas)
  return radialTexture
}

// ------------------------------------------------------------- landmarks
/** Moving parts of landmarks. Mounts are in scene axes (sculta x, z, -y). */
interface Motion { joint: string; mount: [number, number, number]; axis: 'x' | 'y' | 'z'; kind: 'spin' | 'nod' | 'lift'; speed: number }
const MOTIONS: Record<string, Motion[]> = {
  windmill: [{ joint: 'sails', mount: [0, 3.7, 1.05], axis: 'z', kind: 'spin', speed: .8 }],
  watermill: [{ joint: 'wheel', mount: [1.6, .8, -.1], axis: 'x', kind: 'spin', speed: -1.1 }],
  lighthouse: [{ joint: 'lamp', mount: [0, 4.5, 0], axis: 'y', kind: 'spin', speed: .9 }],
  lift: [{ joint: 'wheel', mount: [0, 3.75, 0], axis: 'x', kind: 'spin', speed: 1.4 }, { joint: 'cage', mount: [0, .05, 0], axis: 'y', kind: 'lift', speed: .35 }],
  sheep: [{ joint: 'head', mount: [0, .42, .33], axis: 'x', kind: 'nod', speed: .7 }],
  camel: [{ joint: 'head', mount: [0, 1.0, .5], axis: 'x', kind: 'nod', speed: .45 }],
}
type EmitKind = 'smoke' | 'darksmoke' | 'flame' | 'bubbles' | 'steam' | 'embers' | 'spray' | 'spark' | 'beam'
/** Smoke, flames and sparks, at points in scene axes on each model. */
const EMITTERS: Record<string, [EmitKind, number, number, number][]> = {
  house: [['smoke', .55, 2.75, -.35]],
  witchhut: [['smoke', -.5, 3.1, -.35], ['bubbles', 0, .42, 1.4]],
  mushhouse: [['smoke', .45, 2.6, -.3]],
  forge: [['darksmoke', .95, 3.5, -.7], ['embers', .95, 3.4, -.7]],
  volcano: [['darksmoke', 0, 3.6, 0], ['embers', 0, 3.4, 0]],
  campfire: [['flame', 0, .2, 0], ['smoke', 0, .7, 0]],
  rodspire: [['spark', 0, 5.1, 0]],
  falls: [['spray', 0, .2, .9]],
  lighthouse: [['beam', 0, 4.5, 0]],
  mountain: [['steam', -1, 12, -.8]],
  icepeak: [['steam', .3, .3, 3.6]],
  darkspire: [['darksmoke', 0, 16.6, 0]],
  crystalpeak: [['spark', .1, 12.1, -.25]],
  phoenixpeak: [['flame', 0, 14.9, .45], ['embers', 4.2, 13.7, -.45], ['embers', -4.2, 13.7, -.45], ['flame', 2.75, 3.6, .95], ['flame', -2.8, 3.5, .85]],
  dragonmount: [['darksmoke', 0, 12.35, 3.45], ['embers', -.25, 3.85, 1.55], ['embers', 2, 3.2, 1.35]],
  kraken: [['spray', -6.15, .05, 3.05], ['spray', 6.1, .05, 2.8], ['spray', 0, .05, 2.3]],
  turtleisle: [['smoke', 2.15, 5, .95], ['spray', -4.85, .1, 4.7]],
  foxgiant: [['flame', 0, 10.91, -4.73], ['flame', 2.65, 10.13, -4.52], ['flame', -2.65, 10.13, -4.52], ['embers', 4.3, 8.67, -4.13], ['embers', -4.3, 8.67, -4.13]],
  demonthrone: [['flame', 4.45, 5.27, 2.49], ['flame', -4.45, 5.27, 2.49], ['flame', 1.2, 12.18, .01], ['flame', -1.2, 12.18, .01], ['embers', 2.95, .95, 4.3],
    ['embers', -2.95, .95, 4.3]],
  wizardtower: [['smoke', -1.95, 8, -.95], ['spark', -2.55, 13.7, .9], ['spark', 2.75, 14.4, -.1], ['spark', 2.85, 10.2, 1.9]],
  cavepillar: [['spark', 2.3, 13.9, .5], ['spark', -3.5, 11.6, .9], ['spark', 2.65, 5.85, 2.75]],
  hive: [['darksmoke', -.1, 2.76, .14]],
}
/** Light pooled on the ground around lamps, fires and crystals. */
const GLOWS: Record<string, [string, number, number]> = {
  lamp: ['#ffcf7a', 2.6, 1], spiritlamp: ['#a08cff', 2.6, 1], campfire: ['#ff9440', 3.4, 1.1], crystal: ['#b48cff', 1.8, .6],
  bigcrystal: ['#b48cff', 4.6, 1], forge: ['#ff7a30', 3.4, 1], lighthouse: ['#ffe08a', 3.2, .9], mine: ['#ffb060', 2.4, .8],
  witchhut: ['#8aff9a', 2.6, .8], rodspire: ['#9fd8ff', 2.8, .8], eldertree: ['#8aff9a', 4.6, .7], mushhouse: ['#ffd27a', 2, .6],
  house: ['#ffd27a', 1.8, .4], adobe: ['#ffc070', 1.6, .35], throne: ['#c8a0ff', 3.2, .7], spire: ['#a070ff', 2.2, .6],
  stall: ['#ffc070', 1.6, .4], tent: ['#ffb060', 1.4, .3], lavarock: ['#ff6a30', 1.25, .3], volcano: ['#ff5a20', 6, .8],
  nest: ['#ff8a40', 2.6, .5], obelisk: ['#ffd27a', 1.4, .25], temple: ['#ffd27a', 3, .4], statue: ['#a08cff', 1.6, .3],
  crystalpeak: ['#b48cff', 6.5, .8], darkspire: ['#a070ff', 4.5, .55], worldtree: ['#ffd27a', 5, .4],
  phoenixpeak: ['#ff8a40', 7.5, .7], dragonmount: ['#ff6a30', 6.5, .55], foxgiant: ['#ff9a50', 6.5, .5], demonthrone: ['#ff5a20', 7, .7],
  wizardtower: ['#b48cff', 5.5, .5], cavepillar: ['#8fd8ff', 6.5, .6], galleon: ['#ffcf7a', 4, .35],
  shrine: ['#ffb060', 1.6, .6], hive: ['#ff48d8', 2.6, .6], eggs: ['#ff48d8', 1.4, .4],
  townhouse: ['#ffd27a', 1.6, .35], rowhouse: ['#ffd27a', 2.2, .4], cathedral: ['#ffd9a0', 3.5, .45],
}
/** Each region's colour for the trim of its final throne. */
const ACCENT: Record<Biome, [number, number, number]> = {
  meadow: [1.25, 1.02, .45], desert: [1.3, 1, .4], snow: [.72, 1.05, 1.35], swamp: [.6, 1.2, .55],
  volcano: [1.35, .6, .3], shadow: [.9, .55, 1.35], crystal: [1.15, .75, 1.4], storm: [.75, 1, 1.4],
}
const NIGHT_ONLY = new Set(['house', 'adobe', 'stall', 'tent', 'mushhouse', 'obelisk', 'temple', 'statue', 'worldtree', 'galleon', 'townhouse',
  'rowhouse', 'cathedral'])
/** Plants that grow in groups: each one gets its own slight shade. */
const VARIED = new Set(['oak', 'pine', 'snowpine', 'bush', 'appletree', 'maple', 'palm', 'cactus', 'reeds', 'wheat'])

function varied(c: THREE.Color, x: number, z: number) {
  // Neighbouring plants differ a little in brightness and warmth, so a forest is not one flat colour.
  const light = .9 + hash(x, z) * .2, warm = (hash(z, x) - .5) * .14
  return c.setRGB(c.r * light * (1 + warm), c.g * light, c.b * light * (1 - warm))
}

export interface Emitter { kind: EmitKind; x: number; y: number; z: number; acc: number; rate: number; scale: number }
export interface DecorSlot { meshes: THREE.InstancedMesh[]; k: number; x: number; z: number; rot: number; scale: number; high: number }
interface Mover { pivot: THREE.Group; motion: Motion; phase: number }

export class SceneryView {
  readonly decorSlots: DecorSlot[] = []
  readonly emitters: Emitter[] = []
  private movers: Mover[] = []
  private waters: THREE.ShaderMaterial[] = []
  private glowMesh: THREE.InstancedMesh | null = null
  private beams: { mesh: THREE.Mesh; phase: number }[] = []
  readonly casters: THREE.Object3D[] = []
  readonly ground: THREE.Mesh
  /** The map's scenery as drawn: lamps beside the wider roads stand at their new edges. */
  private decor: Decor[]
  /** The planned scene with its rivers carried on beyond the map. */
  private scene: SceneDef
  private water: WaterField
  /** How much larger than planned each of them is drawn. */
  private sizes: Drawn[]
  /** Pieces that stood where a river now runs on; they are not drawn. */
  private drowned = new Set<number>()

  constructor(private map: MapDef, private palette: Palette, private look: Look, private lib: ModelLibrary,
    private world: THREE.Group, private solid: THREE.Material, private glow: THREE.Material, private roads?: RoadLayout) {
    const { scene, added } = runOn(map)
    this.scene = scene
    this.water = new WaterField(scene, 1.6)
    const { width: W, height: H } = map
    this.decor = map.decor.map((d, i) => {
      const moved = roads?.kerbside.get(i)
      if (moved) return { ...d, x: moved.x, z: moved.z }
      if (!added.length || (d.x > 0 && d.x < W && d.z > 0 && d.z < H)) return d
      if (flooded(d, added)) this.drowned.add(i)
      // The ground sinks towards a river's new course, and what stands on it goes down with it.
      const sunk = groundHeight(map.scene, W, H, d.x, d.z) - groundHeight(scene, W, H, d.x, d.z)
      return sunk > .01 ? { ...d, y: (d.y ?? 0) - sunk } : d
    })
    this.sizes = drawnSizes(map, this.decor, roads, model => this.tall(model), (x, z) => this.water.sample(x, z)[0])
    this.ground = this.buildGround()
    this.buildWater()
    this.buildBridges()
    this.buildDecor()
    this.buildBackdrop()
    this.buildGlows()
  }

  /** Use the painted shoreline for footfalls. Bridge decks and ice carry solid tracks. */
  splashAt(p: Point) {
    const [d, fluid] = this.water.sample(p.x, p.z)
    if (d >= 0 || !fluid || fluid === 'ice' || fluid === 'quicksand') return null
    for (let i = 0; i < this.scene.bridges.length; i++) {
      const b = this.scene.bridges[i], f = bridgeFrame(b, p)
      if (Math.abs(f.along) <= b.length / 2 && f.side <= (this.roads?.bridges[i] ?? BRIDGE_INNER)) return null
    }
    return FLUIDS[fluid]
  }
  /** Where something with this radius comes to lie that falls here: not in the wall of a bridge. */
  offWalls(p: Point, r: number): Point {
    return this.scene.bridges.reduce((q, b, i) => clearOfParapets(b, this.roads?.bridges[i] ?? BRIDGE_INNER, q, r), p)
  }

  private buildGround() {
    const { width: W, height: H, biome } = this.map
    const scene = this.scene
    const axis = (size: number) => {
      const out: number[] = []
      for (let v = -64; v < -14; v += 2) out.push(v)
      for (let v = -14; v < size + 14; v += .5) out.push(v)
      for (let v = size + 14; v <= size + 64; v += 2) out.push(v)
      return out
    }
    const xs = axis(W), zs = axis(H)
    const nx = xs.length, nz = zs.length
    const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3)
    const water = this.water
    const a = new THREE.Color(this.palette.ground[0]), b = new THREE.Color(this.palette.ground[1])
    const dim = DIM[biome] ?? 1
    const patchColors = new Map<PatchKind, THREE.Color>()
    for (const [k, v] of Object.entries(PATCH_COLOR)) patchColors.set(k as PatchKind, new THREE.Color(v).multiplyScalar(k === 'snow' ? 1 : dim))
    if (biome === 'snow') { patchColors.get('dirt')!.set('#c9c6c0'); patchColors.get('paving')!.set('#b4bcc6') }
    const high = new THREE.Color(biome === 'snow' || biome === 'storm' ? '#f2f6fa' : biome === 'desert' ? '#c99a62'
      : biome === 'volcano' ? '#3a302e' : biome === 'crystal' ? '#6a6aa0' : biome === 'shadow' ? '#3a3650' : '#8a8a72')
    const tmp = new THREE.Color(), shore = new THREE.Color(), bed = new THREE.Color()
    const patches = scene.patches.map(p => ({ p, c: patchColors.get(p.kind)!, cos: Math.cos(p.rot), sin: Math.sin(p.rot), r: Math.max(p.rx, p.rz) + .5 }))
    let i = 0
    for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const x = xs[k], z = zs[j]
      let y = groundHeight(scene, W, H, x, z)
      const n = .5 + .25 * Math.sin(x * .21 + z * .07) + .18 * Math.sin(z * .33 - x * .12) + .07 * Math.sin(x * 1.3 + z * 1.1)
      tmp.copy(a).lerp(b, Math.max(0, Math.min(1, n)))
      // Hillsides fade toward bare rock or snow as they climb.
      if (y > .2) tmp.lerp(high, smooth(.4, scene.relief * .9 + .5, y) * .55)
      for (const { p, c, cos, sin, r } of patches) {
        const dx = x - p.x, dz = z - p.z
        if (Math.abs(dx) > r || Math.abs(dz) > r) continue
        const du = dx * cos - dz * sin, dv = dx * sin + dz * cos
        const wobble = (hash(Math.round(x * 2), Math.round(z * 2)) - .5) * .12
        const t = p.box ? Math.max(Math.abs(du) / p.rx, Math.abs(dv) / p.rz) : Math.hypot(du / p.rx, dv / p.rz)
        const wgt = smooth(1 + wobble, p.box ? .9 : .7, t)
        if (wgt <= 0) continue
        shore.copy(c)
        if (p.kind === 'paving') {
          const checker = (Math.floor(du / .9 + 100) + Math.floor(dv / .9 + 100)) % 2
          shore.multiplyScalar(checker ? 1 : .9)
          if (t > .86) shore.multiplyScalar(.82)
        } else if (p.kind === 'tilled' || p.kind === 'wheat') shore.multiplyScalar(.88 + .12 * Math.sin(dv * 5.5))
        else if (p.kind === 'pasture') shore.lerp(tmp, .35)
        tmp.lerp(shore, wgt * .9)
      }
      const [d, fluid] = water.sample(x, z)
      if (fluid) {
        if (d < 0) tmp.copy(bed.set(BED[fluid]))
        else if (d < 1.6) tmp.lerp(shore.set(SHORE[fluid]), (1 - smooth(.2, 1.6, d)) * .85)
        // Water lies in a shallow bed that starts at the shore line.
        if (d < 0) y -= .2 * smooth(0, .8, -d)
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b
    }
    const index: number[] = []
    for (let j = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) {
      const p = j * nx + k
      index.push(p, p + nx, p + 1, p + 1, p + nx, p + nx + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }))
    ground.receiveShadow = true
    this.world.add(ground)
    return ground
  }

  waterMaterial(fluid: Fluid) {
    const f = FLUIDS[fluid]
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        deep: { value: new THREE.Color(f.deep) }, shallow: { value: new THREE.Color(f.shallow) }, glint: { value: new THREE.Color(f.glint) },
        crust: { value: new THREE.Color(f.crust ?? '#000000') }, crusted: { value: f.crust ? 1 : 0 },
        time: { value: 0 }, speed: { value: f.speed }, flowAmp: { value: f.flow }, light: { value: f.lit ? this.look.shade : 1 },
      }]),
      vertexShader: waterVertex, fragmentShader: waterFragment, fog: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -.5, polygonOffsetUnits: -.5,
    })
    this.waters.push(m)
    return m
  }
  private buildWater() {
    const scene = this.scene
    const level = (f: Fluid) => (f === 'lava' || f === 'gold' ? .02 : .012)
    if (scene.sea) {
      // The sea: a strip from the shore line out past the horizon.
      const sea = scene.sea, y = level(sea.fluid)
      const pos: number[] = [], flow: number[] = [], idx: number[] = []
      for (let x = -70, k = 0; x <= this.map.width + 70; x += 1, k++) {
        pos.push(x, y, edgeAt(sea, x), x, y, -80)
        flow.push(0, 0)
        if (k) idx.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 1))
      g.setIndex(idx)
      this.world.add(new THREE.Mesh(g, this.waterMaterial(sea.fluid)))
    }
    for (const pool of scene.pools) {
      const pos: number[] = [pool.x, level(pool.fluid), pool.z], flow: number[] = [0], idx: number[] = []
      pool.points.forEach((p, i) => {
        pos.push(p.x, level(pool.fluid), p.z); flow.push(0)
        idx.push(0, 1 + ((i + 1) % pool.points.length), 1 + i)
      })
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 1))
      g.setIndex(idx)
      const mesh = new THREE.Mesh(g, this.waterMaterial(pool.fluid))
      mesh.receiveShadow = false
      this.world.add(mesh)
    }
    for (const river of scene.rivers) {
      const pos: number[] = [], flow: number[] = [], idx: number[] = []
      const pts = river.points, y = level(river.fluid)
      let along = 0
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
        const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
        if (i) along += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
        pos.push(pts[i].x + nx * river.half, y, pts[i].z + nz * river.half, pts[i].x - nx * river.half, y, pts[i].z - nz * river.half)
        flow.push(along, along)
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) }
      }
      // Round the two ends.
      for (const [end, d] of [[pts[0], 0], [pts[pts.length - 1], along]] as [Point, number][]) {
        const c = pos.length / 3
        pos.push(end.x, y, end.z); flow.push(d)
        for (let s = 0; s <= 16; s++) {
          const ang = s / 16 * Math.PI * 2
          pos.push(end.x + Math.cos(ang) * river.half, y, end.z + Math.sin(ang) * river.half); flow.push(d)
          if (s) idx.push(c, c + s + 1, c + s)
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 1))
      g.setIndex(idx)
      this.world.add(new THREE.Mesh(g, this.waterMaterial(river.fluid)))
    }
  }
  /** The country beyond the planned scenery. It is drawn in blocks, so that a close view skips what lies behind the camera's sides. */
  private buildBackdrop() {
    const { width: W, height: H } = this.map
    const pieces = planBackdrop(this.map, this.scene, model => this.tall(model))
    // The woods go on as tall as they grow inside. Only the near edge stays low, or it would cover the battle.
    const size = (d: Decor): Drawn => d.z > H ? { wide: 1, high: 1 } : freely(d.model)
    const blocks = new Map<string, Decor[]>()
    for (const d of pieces) {
      const column = d.x < W * .2 ? 0 : d.x > W * .8 ? 2 : 1, row = d.z < -DRESSED.far * .4 ? 0 : d.z < H * .5 ? 1 : d.z < H ? 2 : 3
      for (const joint of ['root', ...(d.joints ?? [])]) {
        if (!this.lib.has(d.model, joint)) continue
        const key = d.model + '|' + joint + '|' + column + row, list = blocks.get(key)
        if (list) list.push(d)
        else blocks.set(key, [d])
      }
    }
    const tint = new THREE.Color()
    for (const [key, list] of blocks) {
      const [model, joint] = key.split('|'), g = this.lib.get(model, joint)
      ;[g.solid, g.glow].forEach((geo, gi) => {
        if (!geo) return
        const mesh = new THREE.InstancedMesh(geo, gi ? this.glow : this.solid, list.length)
        list.forEach((d, k) => {
          mesh.setMatrixAt(k, this.matrixFor(d, size(d), _m))
          if (joint === 'root' && d.tint) tint.setRGB(...d.tint)
          else tint.setRGB(1, 1, 1)
          mesh.setColorAt(k, joint === 'root' && VARIED.has(model) ? varied(tint, d.x, d.z) : tint)
        })
        // The sun's shadow map reaches a dozen metres beyond the map; what stands further out gets a plain dark spot instead.
        mesh.castShadow = !gi
        mesh.computeBoundingSphere()
        this.world.add(mesh)
      })
    }
    const far = pieces.filter(d => Math.hypot(d.x - W / 2, d.z - H / 2) > Math.hypot(W, H) / 2 + 9)
    if (!far.length) return
    const spots = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .16, depthWrite: false, fog: true }), far.length)
    const lean = this.look.sunDir
    far.forEach((d, k) => {
      const r = this.tall(d.model) * d.scale * size(d).high * .34
      spots.setMatrixAt(k, _m.compose(_v.set(d.x - lean.x * r * .8, (d.y ?? 0) + .12, d.z - lean.z * r * .8), _q.identity(), _s.setScalar(r)))
    })
    this.world.add(spots)
  }
  private buildBridges() {
    const bridges = this.scene.bridges
    if (!bridges.length) return
    const parts = this.lib.has('bridge') ? [this.lib.get('bridge').solid, this.lib.get('bridge').glow] : [fallbackGeometry('prop', '#8a7a68'), null]
    parts.forEach((geo, i) => {
      if (!geo) return
      const mesh = new THREE.InstancedMesh(geo, i ? this.glow : this.solid, bridges.length)
      bridges.forEach((b, k) => {
        // The parapets stand apart as far as the road is drawn across the bridge.
        const wide = this.roads ? (this.roads.bridges[k] + .14) / (BRIDGE_INNER + .14) : 1
        const m = new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion().setFromAxisAngle(UP, b.rot),
          new THREE.Vector3(wide, 1, b.length / 4.6))
        mesh.setMatrixAt(k, m)
      })
      mesh.castShadow = !i
      this.world.add(mesh)
      this.casters.push(mesh)
    })
  }

  private heights = new Map<string, number>()
  /** Height of a model as it was sculpted. */
  private tall(model: string) {
    let h = this.heights.get(model)
    if (h === undefined) {
      const g = this.lib.get(model).solid
      g?.computeBoundingBox()
      this.heights.set(model, h = g?.boundingBox?.max.y ?? 2)
    }
    return h
  }
  private matrixFor(d: Decor, size: Drawn, out: THREE.Matrix4) {
    _q.setFromAxisAngle(UP, d.rot)
    if (d.tilt) _q.multiply(_q2.setFromAxisAngle(X_AXIS, d.tilt))
    return out.compose(_v.set(d.x, d.y ?? 0, d.z), _q, _s.set(d.scale * size.wide, d.scale * size.high, d.scale * size.wide))
  }
  private buildDecor() {
    const decor = this.decor
    const stretch = new THREE.Matrix4()
    const groups = new Map<string, number[]>()
    const motions = new Map<string, Set<string>>()
    decor.forEach((d, i) => {
      this.decorSlots.push({ meshes: [], k: 0, x: d.x, z: d.z, rot: d.rot, scale: d.scale * this.sizes[i].wide, high: d.scale * this.sizes[i].high })
      if (this.drowned.has(i)) return
      const moving = (MOTIONS[d.model] ?? []).filter(m => this.lib.has(d.model, m.joint))
      motions.set(d.model, new Set(moving.map(m => m.joint)))
      for (const joint of ['root', ...(d.joints ?? [])]) {
        if (motions.get(d.model)!.has(joint)) continue
        const key = d.model + '|' + joint
        const list = groups.get(key) ?? []
        list.push(i)
        groups.set(key, list)
      }
    })
    const white = new THREE.Color(1, 1, 1), tint = new THREE.Color()
    const icy = this.scene.pools.some(p => p.fluid === 'ice') || this.scene.rivers.some(r => r.fluid === 'ice')
    const tintOf = (model: string, joint: string, t: [number, number, number] | undefined) =>
      joint === 'root' ? t : model === 'throne' && joint === 'trim' ? ACCENT[this.map.biome]
        : model === 'falls' && joint === 'water' ? (icy ? [.86, 1.04, 1.22] as [number, number, number] : [.58, .82, 1.12] as [number, number, number]) : undefined
    for (const [key, list] of groups) {
      const [model, joint] = key.split('|')
      if (joint !== 'root' && !this.lib.has(model, joint)) continue
      const g = this.lib.get(model, joint)
      const geos = g.solid || g.glow ? [g.solid, g.glow] : [fallbackGeometry('prop', '#6b8f4e'), null]
      geos.forEach((geo, gi) => {
        if (!geo) return
        const mesh = new THREE.InstancedMesh(geo, gi ? this.glow : this.solid, list.length)
        list.forEach((index, k) => {
          const d = decor[index]
          this.matrixFor(d, this.sizes[index], _m)
          // Walkway decks span the wider road, the railing moving out with them.
          const deck = this.roads?.decks.get(index)
          if (deck) _m.multiply(stretch.makeScale(deck / DECK_HALF, 1, 1))
          mesh.setMatrixAt(k, _m)
          const t = tintOf(model, joint, d.tint)
          if (t) tint.setRGB(t[0], t[1], t[2])
          else tint.copy(white)
          mesh.setColorAt(k, joint === 'root' && VARIED.has(model) ? varied(tint, d.x, d.z) : tint)
          this.decorSlots[index].meshes.push(mesh)
          this.decorSlots[index].k = k
        })
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        mesh.castShadow = !gi
        this.world.add(mesh)
        this.casters.push(mesh)
      })
    }
    // Landmarks with moving parts get their own pivots.
    decor.forEach((d, i) => {
      if (this.drowned.has(i)) return
      for (const motion of MOTIONS[d.model] ?? []) {
        if (!this.lib.has(d.model, motion.joint)) continue
        const holder = new THREE.Group()
        this.matrixFor(d, this.sizes[i], holder.matrix)
        holder.matrixAutoUpdate = false
        const pivot = new THREE.Group()
        pivot.position.set(...motion.mount)
        const g = this.lib.get(d.model, motion.joint)
        // Joints are exported in model space; move them so the mount becomes the pivot.
        g.solid?.computeBoundingBox()
        const box = (g.solid ?? g.glow)?.boundingBox ?? null
        const center = box ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3()
        const baked = center.distanceTo(_v.set(...motion.mount)) < center.length()
        for (const [geo, mat] of [[g.solid, this.solid], [g.glow, this.glow]] as [THREE.BufferGeometry | null, THREE.Material][]) {
          if (!geo) continue
          const mesh = new THREE.Mesh(geo, mat)
          if (baked) mesh.position.set(-motion.mount[0], -motion.mount[1], -motion.mount[2])
          pivot.add(mesh)
        }
        holder.add(pivot)
        this.world.add(holder)
        this.movers.push({ pivot, motion, phase: hash(d.x, d.z) * 6.28 })
      }
      for (const [kind, lx, ly, lz] of EMITTERS[d.model] ?? []) {
        const c = Math.cos(d.rot), s = Math.sin(d.rot), { wide, high } = this.sizes[i], w = d.scale * wide
        const x = d.x + (lx * c + lz * s) * w, z = d.z + (-lx * s + lz * c) * w, y = (d.y ?? 0) + ly * d.scale * high
        if (kind === 'beam') { this.addBeam(x, y, z, w); continue }
        const rate = kind === 'flame' ? 14 : kind === 'embers' ? 4 : kind === 'spark' ? .25 : kind === 'bubbles' ? 3 : kind === 'spray' ? 10 : 2.2
        this.emitters.push({ kind, x, y, z, acc: hash(x, z), rate, scale: w })
      }
    })
    // Hot springs and toxic pools steam; lava pops.
    for (const pool of this.scene.pools) {
      if (pool.fluid === 'sulfur' || pool.fluid === 'toxic') this.emitters.push({ kind: 'steam', x: pool.x, y: .1, z: pool.z, acc: 0, rate: 1.6, scale: 1 })
      if (pool.fluid === 'lava') this.emitters.push({ kind: 'embers', x: pool.x, y: .1, z: pool.z, acc: 0, rate: 3, scale: 1 })
    }
    for (const river of this.scene.rivers) if (river.fluid === 'lava' || river.fluid === 'gold')
      for (let i = 4; i < river.points.length; i += 14) this.emitters.push({ kind: 'embers', x: river.points[i].x, y: .1, z: river.points[i].z, acc: 0, rate: 1.2, scale: 1 })
  }
  private addBeam(x: number, y: number, z: number, scale: number) {
    if (this.look.glow < .4) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 9, -2, -1, 9, -2, 1], 3))
    const k = .26 * this.look.glow
    g.setAttribute('color', new THREE.Float32BufferAttribute([k, k * .94, k * .7, 0, 0, 0, 0, 0, 0], 3))
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }))
    mesh.position.set(x, y, z)
    mesh.scale.setScalar(scale)
    mesh.renderOrder = 4
    this.world.add(mesh)
    this.beams.push({ mesh, phase: hash(x, z) * 6 })
  }
  private buildGlows() {
    const spots: [number, number, number, THREE.Color][] = []
    const night = this.look.glow > .6
    const hot = new Set(['lavarock', 'volcano', 'forge'])
    for (const [i, d] of this.decor.entries()) {
      const g = GLOWS[d.model]
      if (!g || (NIGHT_ONLY.has(d.model) && !night)) continue
      if (d.model === 'lavarock' && this.map.biome !== 'volcano') continue
      const strength = g[2] * (hot.has(d.model) ? Math.max(.6, this.look.glow) : this.look.glow)
      const color = new THREE.Color(g[0])
      if (d.tint && (d.model === 'crystal' || d.model === 'bigcrystal' || d.model === 'throne')) color.multiply(new THREE.Color(d.tint[0], d.tint[1], d.tint[2]))
      spots.push([d.x, d.z, g[1] * d.scale * this.sizes[i].wide, color.multiplyScalar(strength)])
    }
    const fluidGlow = (fluid: Fluid) => FLUIDS[fluid].glow
    for (const pool of this.scene.pools) {
      const c = fluidGlow(pool.fluid)
      if (!c) continue
      const r = Math.max(...pool.points.map(p => Math.hypot(p.x - pool.x, p.z - pool.z)))
      spots.push([pool.x, pool.z, r * 2.4, new THREE.Color(c).multiplyScalar(Math.max(.5, this.look.glow) * .7)])
    }
    for (const river of this.scene.rivers) {
      const c = fluidGlow(river.fluid)
      if (!c) continue
      const k = river.fluid === 'void' ? .32 : .5
      for (let i = 0; i < river.points.length; i += 5)
        spots.push([river.points[i].x, river.points[i].z, river.half * 4.2, new THREE.Color(c).multiplyScalar(Math.max(.45, this.look.glow) * k)])
    }
    for (const p of this.scene.patches) if (p.kind === 'glow')
      spots.push([p.x, p.z, Math.max(p.rx, p.rz) * 2.6, new THREE.Color('#8f7ae0').multiplyScalar(Math.max(.4, this.look.glow) * .8)])
    if (!spots.length) return
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      map: softTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }), spots.length)
    spots.forEach(([x, z, r, c], k) => {
      mesh.setMatrixAt(k, _m.compose(_v.set(x, .07, z), _q.identity(), _s.set(r * 2, 1, r * 2)))
      mesh.setColorAt(k, c)
    })
    mesh.renderOrder = 2
    this.world.add(mesh)
    this.glowMesh = mesh
  }

  update(dt: number, time: number) {
    for (const m of this.waters) m.uniforms.time.value = time
    for (const mv of this.movers) {
      const { motion, pivot } = mv
      if (motion.kind === 'spin') pivot.rotation[motion.axis] = time * motion.speed + mv.phase
      else if (motion.kind === 'nod') pivot.rotation[motion.axis] = Math.max(0, Math.sin(time * motion.speed + mv.phase)) * .55
      else pivot.position.y = motion.mount[1] + (1 - Math.cos(time * motion.speed + mv.phase)) * 1.25
    }
    for (const b of this.beams) b.mesh.rotation.y = time * .9 + b.phase
    if (this.glowMesh) {
      const flicker = .92 + Math.sin(time * 7.3) * .05 + Math.sin(time * 13.1) * .03
      ;(this.glowMesh.material as THREE.MeshBasicMaterial).opacity = flicker
    }
    void dt
  }
}

const UP = new THREE.Vector3(0, 1, 0), X_AXIS = new THREE.Vector3(1, 0, 0)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3()
