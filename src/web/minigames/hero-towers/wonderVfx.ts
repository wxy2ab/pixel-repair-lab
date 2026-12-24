// What a map's wonder does on the road, as the player sees it: logs and bales that roll, rocks that come down, lava, fumes and
// roots over a stretch, walls of water, a dragon passing over. The props beside the road are in wonderView.ts, the rules of all
// of it in wonderWorks.ts. Everything here is drawn as large as it reaches, so that what one sees is what is hit.
import * as THREE from 'three'
import { WING_MOUNT } from './bosslook'
import type { Barrier, Engine } from './engine'
import type { Effects } from './fx'
import type { JointGeometry } from './models'
import type { Falling, Flooding, Raining, Rolling } from './wonders'
import type { Flood, WonderEvent, WonderWorks } from './wonderWorks'

type V3 = [number, number, number]
type Path = { x: number; z: number; dx: number; dz: number }[]
export interface WonderParts {
  has(model: string, joint?: string): boolean
  joints(model: string): string[]
  shape(model: string, joint: string): JointGeometry
  solid: THREE.Material; glow: THREE.Material
  /** Height of the head of the tower that stands there. */
  roof(x: number, z: number): number
  /** How high the planks of a walkway lie over the road there, 0 where there are none, and half the width the road is drawn with. */
  deck(x: number, z: number): number
  wide(x: number, z: number): number
  shake(power: number): void
  screen(x: number, y: number, z: number): { x: number; y: number; visible: boolean }
  /** The static shadows have to be drawn again. */
  shadows(): void
}

/** Where the moving parts of a prop hinge, in scene axes. */
const MOUNT: Record<string, Record<string, V3>> = {
  lever: { arm: [0, .5, 0] }, windlass: { drum: [0, .75, 0] }, bell: { bell: [0, 2.05, 0] }, minecart: { ore: [0, .35, 0] }, steamvent: { cap: [0, .55, 0] },
  ladle: { pot: [0, 1.75, 1.1] }, sluice: { gate: [0, .1, -.13] }, chest: { lid: [0, .5, -.32] }, cauldron: { brew: [0, .95, 0] }, brazier: { flame: [0, 1.15, 0] },
  prism: { gem: [0, .6, 0] }, bigegg: { egg: [0, .22, 0] }, windvane: { arrow: [0, 2.4, 0] }, lectern: { tome: [0, 1.01, 0] }, crocodile: { jaw: [0, .3, .62] },
  core: { orb: [0, 1.25, 0] }, monkey: { arm: [.14, .38, 0] }, goblin: { arm: [.17, .45, 0] }, deer: { head: [0, .62, .32] }, windmill: { sails: [0, 3.7, 1.05] },
  lift: { wheel: [0, 3.75, 0], cage: [0, .05, 0] },
}
export interface Figure { model: string; group: THREE.Group; joints: Map<string, THREE.Group>; own: THREE.Material[] }
/** Puts a model together from its joints. `plain` paints what glows in one colour, for flames of another sort. */
/** `shine` lets a tinted figure glow by itself, or a golden dragon is a brown one on a dark map. */
export function assemble(parts: WonderParts, model: string, joints?: string[], tint?: string, plain?: string, shine = 0): Figure {
  const group = new THREE.Group(), map = new Map<string, THREE.Group>(), own: THREE.Material[] = []
  let solid = parts.solid, glow = parts.glow
  if (tint) own.push(solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: tint, emissive: tint, emissiveIntensity: shine }))
  if (tint || plain) own.push(glow = new THREE.MeshBasicMaterial({ vertexColors: !plain, toneMapped: false, color: plain ?? tint }))
  for (const joint of joints ?? parts.joints(model)) {
    const shape = parts.shape(model, joint), part = new THREE.Group()
    if (shape.solid) part.add(new THREE.Mesh(shape.solid, solid))
    if (shape.glow) part.add(new THREE.Mesh(shape.glow, glow))
    const at = joint === 'wing' ? WING_MOUNT[model] : MOUNT[model]?.[joint]
    if (at) part.position.set(...at)
    group.add(part)
    map.set(joint, part)
    if (joint !== 'wing') continue
    const left = part.clone()
    left.position.x *= -1
    left.scale.x = -1
    group.add(left)
    map.set('left', left)
  }
  return { model, group, joints: map, own }
}
export const flap = (f: Figure, angle: number) => {
  const right = f.joints.get('wing'), left = f.joints.get('left')
  if (right && left) { right.rotation.z = angle; left.rotation.z = -angle }
}

const smooth = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Drawn over the road, whose own layers are pulled towards the camera too. */
const LAID = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -80, side: THREE.DoubleSide } as const

const bandVertex = /* glsl */`
#include <fog_pars_vertex>
attribute vec2 road;
varying vec2 vRoad;
void main() {
  vRoad = road;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`
const bandFragment = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform vec3 low;
uniform vec3 high;
uniform vec3 crust;
uniform float crusted;
uniform float time;
uniform float flow;
uniform float alpha;
uniform float reach;
uniform float len;
uniform float from;
uniform vec2 grain;
varying vec2 vRoad;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vec2((vRoad.x - time * flow) * grain.x, vRoad.y * grain.y);
  float n = noise(p * 1.5 + noise(p * .8 + time * .2) * 1.7), m = noise(p * 3.6 + vec2(7.0 - time * flow * .4, 7.0));
  // Uneven banks and ends, or it looks like a carpet.
  float bank = 1.0 - smoothstep(.7 + .22 * n, .98, abs(vRoad.y));
  float ends = smoothstep(0.0, .7, vRoad.x - n * .8) * smoothstep(0.0, .7, len - vRoad.x - n * .8);
  float open = 1.0 - smoothstep(reach - .7, reach + .1, abs(vRoad.x - from));
  vec3 col = mix(low, high, smoothstep(.32, .8, n * .62 + m * .46));
  col = mix(col, crust, crusted * smoothstep(.42, .62, n * .7 + m * .35));
  gl_FragColor = vec4(col, alpha * bank * ends * open * (.78 + .22 * m));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
/** Marks a stretch rather than covering it: two clear kerbs, a thin wash, and arrows that run the way things will go. */
const reachFragment = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform vec3 low;
uniform vec3 high;
uniform float time;
uniform float flow;
uniform float alpha;
uniform float len;
varying vec2 vRoad;
void main() {
  float side = abs(vRoad.y), way = sign(flow);
  float kerb = smoothstep(.8, .86, side) * (1.0 - smoothstep(.94, 1.0, side));
  float k = fract((vRoad.x * way - time * abs(flow)) / 2.4 + side * .4);
  float arrow = abs(way) * smoothstep(.0, .07, k) * (1.0 - smoothstep(.3, .38, k)) * (1.0 - smoothstep(.6, .68, side));
  float ends = smoothstep(0.0, .35, vRoad.x) * smoothstep(0.0, .35, len - vRoad.x);
  float stop = (1.0 - smoothstep(.12, .3, min(vRoad.x, len - vRoad.x) - .3)) * (1.0 - smoothstep(.9, 1.0, side));
  float mark = max(max(kerb, stop), arrow * .8);
  gl_FragColor = vec4(mix(low, high, mark * .45), alpha * ends * (.3 + .7 * mark));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
/** `grain` stretches the pattern along the road and across it. */
interface BandLook { low: string; high: string; crust?: string; flow?: number; alpha?: number; light?: boolean; grain?: [number, number]; mark?: boolean }
const BANDS: Record<Flooding, BandLook> = {
  sun: { low: '#ff8a1a', high: '#ffc860', light: true, alpha: .42, flow: .9, grain: [.3, 1.6] },
  lava: { low: '#ff5a0a', high: '#ffd23a', crust: '#6a1606', flow: .5, alpha: 1 },
  iron: { low: '#ff7a14', high: '#fff0a0', crust: '#3a2a26', flow: .25, alpha: 1 },
  sulfur: { low: '#b8a818', high: '#f0ea6a', alpha: .5, flow: .5 },
  spore: { low: '#c03a80', high: '#ff9ad0', alpha: .5, flow: .3 },
  poison: { low: '#3a8a1a', high: '#9aff5a', alpha: .55, flow: .3 },
  roots: { low: '#4a3418', high: '#7a9a3a', alpha: .7, flow: 0 },
  soulfire: { low: '#077a8c', high: '#9affee', alpha: .9, flow: 1.2 },
  birdfire: { low: '#f0320a', high: '#ffd24a', alpha: .92, flow: 1.4 },
  fire: { low: '#e83a08', high: '#ffc23a', alpha: .88, flow: .9 },
  cold: { low: '#9ad4f0', high: '#f4fcff', alpha: .78, flow: .05 },
}
/** Puffs that hang over a stretch: colours, and how many a second for each metre. */
const FUMES: Partial<Record<Flooding, [string[], string, number]>> = {
  sulfur: [['#f2ec7a', '#d8cc3e'], '#8a8420', 1.5], spore: [['#ffb4dc', '#ff7ac0'], '#a83a78', 1.3], poison: [['#b4ff7a', '#6ad43a'], '#2f7a1a', 1.4],
}
const FLAMES: Partial<Record<Flooding, [string[], string]>> = {
  soulfire: [['#d8fff8', '#5af0e0', '#1ec4c4'], '#0a5a78'], birdfire: [['#fff0a0', '#ffb02e', '#ff6a1a'], '#c81e0a'], fire: [['#ffe46a', '#ffa81e', '#ff7a12'], '#c02a0a'],
}

export class Band {
  readonly mesh: THREE.Mesh
  readonly look: THREE.ShaderMaterial
  readonly len: number
  constructor(pts: Path, look: BandLook, half: number | ((x: number, z: number) => number), y: number | ((x: number, z: number) => number), from = .5) {
    const pos: number[] = [], road: number[] = [], idx: number[] = []
    let along = 0
    pts.forEach((p, i) => {
      if (i) along += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)
      const h = typeof y === 'number' ? y : y(p.x, p.z), w = typeof half === 'number' ? half : half(p.x, p.z)
      for (const v of [-1, 0, 1]) { pos.push(p.x - p.dz * w * v, h, p.z + p.dx * w * v); road.push(along, v) }
      if (i) for (const v of [0, 1]) { const k = i * 3 + v; idx.push(k - 3, k, k - 2, k - 2, k, k + 1) }
    })
    this.len = along
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('road', new THREE.Float32BufferAttribute(road, 2))
    g.setIndex(idx)
    const color = (c: string) => ({ value: new THREE.Color(c) })
    this.look = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        low: color(look.low), high: color(look.high), crust: color(look.crust ?? '#000000'), crusted: { value: look.crust ? 1 : 0 }, time: { value: 0 },
        flow: { value: look.flow ?? 0 }, alpha: { value: look.alpha ?? 1 }, reach: { value: along }, len: { value: along }, from: { value: along * from },
        grain: { value: new THREE.Vector2(...look.grain ?? [.85, 1.15]) },
      }]),
      vertexShader: bandVertex, fragmentShader: look.mark ? reachFragment : bandFragment, fog: true, ...LAID, blending: look.light ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.mesh = new THREE.Mesh(g, this.look)
    this.mesh.renderOrder = 2
    this.mesh.frustumCulled = false
  }
  set(name: 'time' | 'alpha' | 'reach' | 'crusted', v: number) { this.look.uniforms[name].value = v }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.look.dispose() }
}

interface Tide { band: Band; alpha: number; t: number; dur: number; gate: boolean; planks: THREE.Mesh[] }
interface FloodView { band: Band; what: Flooding; f: Flood; t: number; roots: THREE.Mesh[]; shafts: THREE.Mesh[]; seen: boolean }
interface RollerView { fig: Figure; what: Rolling; t: number; turned: number; x: number; z: number; fromX: number; fromZ: number; seen: boolean; r: number }
interface Drop { obj: THREE.Object3D; own: Figure | null; what: Falling | Raining; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; rot: number; arch: number; key?: string }
interface Flight { fig: Figure; t: number; dur: number; path: (k: number, out: THREE.Vector3) => void; beat: number; trail: string }
interface Wall { mesh: THREE.Mesh; pts: Path; t: number; dur: number; high: number; own: THREE.Material }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color()

export class WonderVfx {
  private rollers = new Map<number, RollerView>()
  private floods = new Map<number, FloodView>()
  private holes: Tide[] = []
  private drops: Drop[] = []
  private flights: Flight[] = []
  private walls: Wall[] = []
  private blocks = new Map<number, Figure>()
  private ice: { group: THREE.Group; t: number }[] = []
  private readonly ball = new THREE.IcosahedronGeometry(.2, 1)
  private readonly jag = jagged()
  private readonly shaft = new THREE.CylinderGeometry(.5, 1, 1, 16, 1, true).translate(0, .5, 0)
  private readonly root = new THREE.TorusGeometry(.62, .1, 5, 9, Math.PI).toNonIndexed()
  private readonly board = new THREE.BoxGeometry(1.1, .09, .26)
  private readonly bark = new THREE.MeshLambertMaterial({ color: '#7a5a34', flatShading: true })
  private readonly stone = new THREE.MeshLambertMaterial({ color: '#9a9cc4', flatShading: true })
  private readonly frozen = new THREE.MeshLambertMaterial({ color: '#f0faff', emissive: '#5a7a8a', flatShading: true })
  private readonly nut = new THREE.MeshLambertMaterial({ color: '#7a4a28', flatShading: true })
  private readonly iron = new THREE.MeshLambertMaterial({ color: '#3a3a44', flatShading: true })
  private time = 0
  /** Frogs for as long as the draught lasts: foe ids and seconds. */
  readonly frogs = new Map<number, number>()

  constructor(private readonly engine: Engine, private readonly works: WonderWorks, private readonly parts: WonderParts, private readonly parent: THREE.Object3D, private readonly fx: Effects) {
    this.root.computeVertexNormals()
  }
  /** Where something that lies on the road is drawn: on top of the planks, if there are any. */
  readonly level = (x: number, z: number) => .115 + this.parts.deck(x, z)
  /** From kerb to kerb. */
  readonly breadth = (x: number, z: number) => this.parts.wide(x, z) + .12

  // ------------------------------------------------------------------ the moment something happens
  event(ev: WonderEvent) {
    const { fx } = this, vfx = fx.vfx
    switch (ev.on) {
      case 'fall': this.falling(ev); break
      case 'land': this.landed(ev.what, ev.x, ev.z, ev.r); break
      case 'gate':
        if (ev.what === 'portcullis') vfx.after(.33, () => { vfx.quake(ev.x, ev.z, 1.8); fx.ring(ev.x, ev.z, .4, 2.6, '#e8dcc0', .45, .9); this.parts.shake(.3) })
        break
      case 'open':
        if (ev.what === 'boulder') { vfx.quake(ev.x, ev.z, 1.2); vfx.play('rock', { position: [ev.x, .6, ev.z], count: 16, scale: 1.4 }) }
        for (const h of this.holes) h.gate = false
        break
      case 'sweep': this.sweep(ev); break
      case 'daze': this.daze(ev); break
      case 'bolt': this.bolt(ev); break
      case 'drop': this.drop(ev.what, ev.x, ev.z, ev.to); break
      case 'gust': {
        for (let i = 0; i < 9; i++) vfx.after(i * .05, () => {
          const a = i * 2.4, y = 1.2 + (i % 4) * .8
          vfx.streak('#ffffff', '#a8dcf0', .16, .8, (k, out) => out.set(ev.x + Math.cos(a + k * 2.2) * (1 + ev.r * k), y + k * 1.2, ev.z + Math.sin(a + k * 2.2) * (1 + ev.r * k)))
        })
        fx.ring(ev.x, ev.z, .8, ev.r, '#d8f4ff', .9, .7)
        vfx.skirt(ev.x, ev.z, ev.r * .5, 18, ['#f4fbff', '#d4e8f0'], '#a8c4d0')
        break
      }
      case 'crash': this.crash(ev.what, ev.x, ev.z, ev.end); break
      case 'gold':
        fx.sprite('coins', ev.x, .8, ev.z, 3)
        fx.text(`+${ev.amount}`, ev.x, 2.4, ev.z, 'ht-gold ht-big', 1.8)
        vfx.rise(ev.x, ev.z, 1, '#ffd84a', 14)
        fx.ring(ev.x, ev.z, .3, 2.4, '#ffd84a', .5)
        break
      case 'lives':
        fx.text(`${ev.amount > 0 ? '+' : ''}${ev.amount} ♥`, ev.x, 2.6, ev.z, ev.amount > 0 ? 'ht-trick ht-chance' : 'ht-trick', 1.8)
        if (ev.amount > 0) { fx.sprite('holy', ev.x, .1, ev.z, 3); vfx.rise(ev.x, ev.z, 1.1, '#ff9ab0', 14) } else fx.sprite('darkblast', ev.x, .4, ev.z, 2.4)
        break
      case 'ally':
        fx.sprite(ev.tower ? 'levelup' : 'summon', ev.x, .1, ev.z, ev.tower ? 3.6 : 3)
        fx.rune(ev.x, ev.z, 1.9, this.works.def.color, 1.1)
        vfx.coil(ev.x, ev.z, 1.2, 3.2, this.works.def.color, '#ffffff', .9)
        fx.ring(ev.x, ev.z, .4, 2.8, this.works.def.color, .6)
        break
      case 'bless': this.bless(ev.x, ev.z); break
      case 'back':
        for (const [i, p] of ev.to.entries()) {
          const hue = ['#ff8a8a', '#ffd27a', '#a8ff9a', '#8ad8ff', '#d0a0ff'][i % 5]
          vfx.streak(hue, '#ffffff', .5, .9, (k, out) => out.set(p.x + Math.sin(k * 9) * .3, .3 + k * k * 9, p.z + Math.cos(k * 9) * .3), true)
          fx.ring(p.x, p.z, 1, .2, hue, .5)
          fx.sprite('holy', p.x, .1, p.z, 2)
        }
        if (!ev.to.length) vfx.spell(ev.x, .8, ev.z, '#ffd0f4', 1.6)
        break
      case 'lure':
        for (const p of ev.to) { fx.sprite('soul', p.x, .4, p.z, 1.7); vfx.coil(p.x, p.z, .6, 1.8, '#6aa8ff', '#d8ecff', .8, 1.2, .12) }
        fx.ring(ev.x, ev.z, .5, 4.8, '#8ab8ff', .8)
        break
      case 'bare':
        fx.ring(ev.x, ev.z, .5, 26, '#f0dcff', 1.1, .9)
        fx.ring(ev.x, ev.z, .3, 18, this.works.def.color, 1.2, .7)
        for (const e of this.engine.enemies) if (!e.dead) { vfx.shatter(e.x, e.y + e.def.height * .6, e.z, .8); vfx.glow(e.x, e.y + e.def.height * .5, e.z, 1.3, this.works.def.color, .22) }
        this.parts.shake(.25)
        break
      default: break
    }
  }

  private falling(ev: Extract<WonderEvent, { on: 'fall' }>) {
    const { fx } = this, vfx = fx.vfx, spot = this.works.spots[ev.spot]
    switch (ev.what) {
      case 'boulder': {
        const fig = assemble(this.parts, 'boulder')
        const dx = spot.x - ev.x, dz = spot.z - ev.z, l = Math.hypot(dx, dz) || 1
        this.launch(fig, 'boulder', ev.dur, [ev.x + dx / l * 2.4, 8.5, ev.z + dz / l * 2.4], [ev.x, .7, ev.z], .2)
        fx.ring(ev.x, ev.z, ev.r, ev.r * .5, '#ffb37a', ev.dur, .8)
        break
      }
      case 'pillar': {
        const fig = assemble(this.parts, 'hoodoo')
        fig.group.scale.setScalar(.72 * spot.r / .85)
        // It tips over from its foot, across the road.
        this.launch(fig, 'pillar', ev.dur, [spot.x, 0, spot.z], [spot.x, 0, spot.z], 0, Math.atan2(ev.x - spot.x, ev.z - spot.z))
        break
      }
      case 'fireball': {
        const key = `wonder${this.time.toFixed(3)}${ev.x.toFixed(2)}`
        const at = new THREE.Vector3(spot.x, 2.2, spot.z)
        vfx.muzzle({ x: at.x, y: at.y, z: at.z }, { x: ev.x, y: 3, z: ev.z }, 1.1)
        const ghost = new THREE.Object3D()
        this.drops.push({ obj: ghost, own: null, what: 'fireball', t: 0, dur: ev.dur, from: at, to: new THREE.Vector3(ev.x, .3, ev.z), rot: 0, arch: 6, key })
        fx.ring(ev.x, ev.z, ev.r, ev.r * .7, '#ff8a4a', ev.dur, .9)
        break
      }
      case 'blast':
        if (ev.dur > 1) {
          // The fuse spits, and the reach of the blast is marked until it goes off.
          for (let t = 0; t < ev.dur; t += .4) vfx.after(t, () => fx.ring(ev.x, ev.z, ev.r, ev.r * .92, '#ff5a3a', .38, .5))
          for (let t = 0; t < ev.dur; t += .09) vfx.after(t, () => vfx.play('spark', { position: [spot.x - .5, .25 + t * .22, spot.z + .5], direction: [0, 1, 0], spread: .9, count: 3, scale: .8 }))
        }
        break
      default: break
    }
  }
  private launch(own: Figure, what: Drop['what'], dur: number, from: V3, to: V3, arch: number, rot = 0) {
    own.group.position.set(...from)
    own.group.rotation.order = 'YXZ'
    this.parent.add(own.group)
    this.drops.push({ obj: own.group, own, what, t: 0, dur, from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), rot, arch })
  }

  private landed(what: Falling, x: number, z: number, r: number) {
    const { fx } = this, vfx = fx.vfx
    switch (what) {
      case 'boulder':
        vfx.quake(x, z, r + .4)
        vfx.play('rock', { position: [x, .4, z], count: 12, scale: 1.5 })
        fx.ring(x, z, .4, r + .8, '#ffd9a8', .4)
        this.parts.shake(.26)
        break
      case 'pillar':
        vfx.quake(x, z, r + .6, 1.3)
        fx.ring(x, z, .4, r + .8, '#ffe2b8', .45)
        this.parts.shake(.24)
        break
      case 'icehole': {
        vfx.frost(x, .1, z, r)
        fx.sprite('shatter', x, .5, z, 3)
        // Dark water inside a jagged edge, and the pieces of what covered it.
        const group = new THREE.Group()
        for (const [k, color, opacity] of [[1.1, '#e4f6ff', .85], [.94, '#14405e', .95], [.6, '#0c2c44', .8]] as const) {
          const mesh = new THREE.Mesh(this.jag, new THREE.MeshBasicMaterial({ color, ...LAID, opacity }))
          mesh.scale.setScalar(r * k)
          mesh.userData.opacity = opacity
          mesh.renderOrder = 3
          group.add(mesh)
        }
        for (let i = 0; i < 9; i++) {
          const floe = new THREE.Mesh(this.board, this.frozen), a = i * 2.4, far = r * (.35 + (i * 7 % 10) * .055)
          floe.position.set(Math.cos(a) * far, .05, Math.sin(a) * far)
          floe.rotation.y = i * 1.3
          floe.scale.set(.35 + (i % 3) * .14, 1.3, 1.2 + (i % 4) * .5)
          group.add(floe)
        }
        group.position.set(x, this.level(x, z), z)
        this.parent.add(group)
        this.ice.push({ group, t: 0 })
        this.parts.shake(.2)
        break
      }
      case 'blast':
        vfx.blast(x, .2, z, r, { big: true })
        vfx.blast(x + .9, .2, z - .5, r * .6)
        fx.ring(x, z, .5, r + .6, '#ffd27a', .45)
        this.parts.shake(.45)
        break
      case 'steam':
        for (let i = 0; i < 5; i++) vfx.after(i * .1, () => vfx.play('smoke', { position: [x, .3, z], direction: [0, 1, 0], spread: .55, count: 9, scale: 1.7, speed: [3, 7], colorStart: ['#ffffff', '#f0f4f8'], colorEnd: '#c4ccd4' }))
        fx.ring(x, z, .4, r + .5, '#ffffff', .5)
        vfx.skirt(x, z, r, 20, ['#ffffff', '#eef4f8'], '#b8c4cc')
        this.parts.shake(.22)
        break
      case 'lightning': {
        const sky = { x: x + 1.5, y: 15, z: z - 2.5 }
        for (const wait of [0, .07, .16]) vfx.after(wait, () => fx.bolt([sky, { x: x + (Math.random() - .5) * 1.8, y: 7, z: z - 1 }, { x, y: .1, z }], '#fff2a0', .7, .26))
        fx.sprite('thunder', x, .2, z, 4.2)
        vfx.glow(x, 1, z, 7, '#fff6c0', .3)
        vfx.spell(x, .4, z, '#ffe95a', 2.2)
        fx.ring(x, z, .4, r + .5, '#fff2a0', .45)
        this.parts.shake(.32)
        break
      }
      case 'fireball':
        vfx.blast(x, .2, z, r, { big: true })
        vfx.blaze(x, z, r * .8, 18)
        fx.ring(x, z, .4, r + .4, '#ff9a4a', .45)
        this.parts.shake(.3)
        break
    }
  }

  private sweep(ev: Extract<WonderEvent, { on: 'sweep' }>) {
    const { fx } = this, vfx = fx.vfx, { pts } = ev
    if (ev.what === 'quake') {
      this.parts.shake(.7)
      for (const wait of [0, .15, .3]) vfx.after(wait, () => fx.ring(ev.x, ev.z, .6, 24, '#a8ffd8', 1, .9))
      this.engine.paths.forEach((path, i) => {
        if (this.engine.level.map.hidden.includes(i)) return
        for (let k = 0; k < path.pts.length; k += 7) {
          const p = path.pts[k], far = Math.hypot(p.x - ev.x, p.z - ev.z)
          vfx.after(far * .028, () => { vfx.skirt(p.x, p.z, 1.4, 5); vfx.play('rock', { position: [p.x, .1, p.z], direction: [0, 1, 0], spread: .5, count: 2, scale: 1 }) })
        }
      })
      return
    }
    if (ev.what === 'collapse') {
      const land = this.engine.level.map.biome, sky = land === 'crystal' || land === 'storm' || land === 'shadow'
      const hole: BandLook = land === 'volcano' ? { low: '#ff4a0a', high: '#ffc23a', crust: '#5a1206', flow: .5 } : sky
        ? { low: '#5a6a9a', high: '#c8d4f0', flow: .6 } : { low: '#0f3a52', high: '#3a86a8', flow: .5 }
      const band = new Band(pts, hole, this.breadth, this.level)
      this.parent.add(band.mesh)
      band.set('reach', 0)
      // What is left of the planks drifts about in it.
      const planks = pts.flatMap((p, i) => i % 2 ? [] : [0].map(() => {
        const mesh = new THREE.Mesh(sky ? this.ball : this.board, sky ? this.stone : this.bark), side = Math.sin(i * 5.3) * .9
        mesh.position.set(p.x - p.dz * side, 0, p.z + p.dx * side)
        mesh.userData = { y: this.level(p.x, p.z) + .03, turn: i * 1.7, seed: i }
        mesh.scale.set((sky ? 1.5 : .7) + (i * 3 % 5) * .12, 1, sky ? 1.4 : 1)
        this.parent.add(mesh)
        return mesh
      }))
      this.holes.push({ band, alpha: 1, t: 0, dur: 2.6, gate: true, planks })
      for (const [i, p] of pts.entries()) vfx.after(Math.abs(i - pts.length / 2) * .035, () => {
        vfx.play('rock', { position: [p.x, .3, p.z], direction: [0, 1, 0], spread: .8, count: 5, scale: 1.2, colorStart: ['#a8784a', '#8a5e36', '#c49a62'] })
        if (i % 2) vfx.skirt(p.x, p.z, 1.3, 5)
      })
      if (land !== 'volcano' && !sky) for (const p of pts) vfx.after(.3, () => fx.burst(p.x, .2, p.z, '#d8f2ff', 5, 4, { size: .22, additive: false, gravity: 9, life: .7 }))
      this.parts.shake(.4)
      return
    }
    // A wall of water runs up the road, and the road stays wet behind it.
    const high = ev.what === 'wave' ? 2.7 : 1.5, dur = .3 + pts.length * .06
    const band = new Band(pts, { low: '#1c6f9e', high: '#b8ecff', flow: -3.4, alpha: .74, grain: [.28, 2.1] }, this.breadth, this.level, 1)
    band.set('reach', 0)
    this.parent.add(band.mesh)
    this.holes.push({ band, alpha: .74, t: 0, dur: dur + 1.4, gate: false, planks: [] })
    const own = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .9, side: THREE.DoubleSide, flatShading: true, emissive: '#0c3a52' })
    const mesh = new THREE.Mesh(crest(), own)
    this.parent.add(mesh)
    this.walls.push({ mesh, pts, t: 0, dur, high, own })
    this.parts.shake(ev.what === 'wave' ? .4 : .2)
  }

  private daze(ev: Extract<WonderEvent, { on: 'daze' }>) {
    const { fx, engine } = this, vfx = fx.vfx, color = this.works.def.color
    const all = ev.r === 0, near = (e: { x: number; z: number }) => all || (e.x - ev.x) ** 2 + (e.z - ev.z) ** 2 <= ev.r * ev.r
    const rings = (x: number, z: number, r: number, c: string, n: number) => { for (let i = 0; i < n; i++) vfx.after(i * .24, () => fx.ring(x, z, .5, r, c, 1.1, .85)) }
    switch (ev.what) {
      case 'bell':
        for (const s of this.works.spots) { rings(s.x, s.z, 15, '#ffe08a', 4); fx.sprite('holy', s.x, .1, s.z, 3.4); vfx.glow(s.x, 1.6, s.z, 4, '#ffe08a', .4) }
        this.parts.shake(.16)
        break
      case 'moon':
        for (const s of this.works.spots) {
          rings(s.x, s.z, 11, '#cfe0ff', 2)
          vfx.streak('#ffffff', '#8ab0ff', .7, 1.1, (k, out) => out.set(s.x, 11 * (1 - k) + .4, s.z), true)
        }
        break
      case 'turtle': rings(ev.x, ev.z, 22, '#8fe0a4', 3); break
      case 'fox':
        rings(ev.x, ev.z, 20, '#ffa8d8', 3)
        for (let i = 0; i < 26; i++) { const e = engine.enemies[i]; if (e) fx.burst(e.x, e.y + e.def.height + .4, e.z, '#ffb4dc', 4, 1.2, { size: .2, additive: false, gravity: .8, life: 1.4, drag: 2 }) }
        break
      case 'frog':
        fx.ring(ev.x, ev.z, .5, ev.r, '#8dff7a', .7)
        for (const e of engine.enemies) if (!e.dead && near(e)) { fx.sprite('poof', e.x, e.y + .2, e.z, 1.7); if (!e.def.boss) this.frogs.set(e.id, 3.5) }
        break
      default: {
        // Sleep and cold mist: a cloud that settles.
        const cold = ev.what === 'mist' || this.works.def.id === 'forbidden-books', shade = cold ? ['#eaf8ff', '#bfe4fa'] : ['#c4d4ff', '#8fa8f0']
        fx.ring(ev.x, ev.z, .5, all ? 22 : ev.r, cold ? '#bfe8ff' : '#9fb4ff', 1)
        const spots = all ? engine.enemies.filter(e => !e.dead).slice(0, 34) : Array.from({ length: 16 }, (_, i) => ({ x: ev.x + Math.cos(i * 2.4) * ev.r * Math.sqrt((i + .5) / 16), z: ev.z + Math.sin(i * 2.4) * ev.r * Math.sqrt((i + .5) / 16) }))
        for (const p of spots) vfx.play('smoke', { position: [p.x, .4, p.z], count: 2, scale: 1.3, speed: [.2, .7], lifetime: [1, 1.7], colorStart: shade, colorEnd: cold ? '#8fc0dc' : '#6a7ac8' })
        if (cold) for (const e of engine.enemies) if (!e.dead && near(e)) vfx.shatter(e.x, .5, e.z, .7)
      }
    }
    for (const e of engine.enemies) if (!e.dead && near(e) && Math.random() < .5) vfx.play('mote', { position: [e.x, e.y + e.def.height + .2, e.z], count: 2, colorStart: ['#ffffff', color], colorEnd: color })
  }

  private bolt(ev: Extract<WonderEvent, { on: 'bolt' }>) {
    const { fx } = this, vfx = fx.vfx
    switch (ev.what) {
      case 'bite': break // The crocodile itself does the work, in wonderView.ts.
      case 'ray': {
        const s = this.works.spots[0], top = 3.2 * (s.r / s.def.r)
        vfx.glow(s.x, top, s.z, 4, '#9ff0ff', .3)
        for (const p of ev.to) {
          for (const wait of [0, .08]) vfx.after(wait, () => fx.bolt([{ x: s.x, y: top, z: s.z }, p], '#8fe8ff', .05, .34))
          vfx.after(.16, () => { vfx.spell(p.x, p.y, p.z, '#8fe8ff', 1.8); fx.ring(p.x, p.z, .3, 1.8, '#8fe8ff', .4) })
        }
        this.parts.shake(.18)
        break
      }
      case 'volley':
        for (const [i, p] of ev.to.entries()) vfx.after(i * .02, () => {
          const s = this.works.spots[i % this.works.spots.length], pad = s.pad >= 0 ? this.engine.level.map.pads[s.pad] : s, top = this.parts.roof(pad.x, pad.z)
          vfx.streak('#e8f4ff', '#7ab0f0', .16, .2, (k, out) => out.set(mix(pad.x, p.x, k), mix(top, p.y, k) + Math.sin(k * Math.PI) * 1.2, mix(pad.z, p.z, k)))
          vfx.after(.2, () => vfx.strike(p.x, p.y, p.z, pad.x, pad.z, 9, '#bfe0ff', 1.2))
        })
        break
      default: {
        const azure = ev.what === 'azure', n = ev.to.length, mid = ev.to.reduce((m, p) => ({ x: m.x + p.x / n, z: m.z + p.z / n }), { x: 0, z: 0 })
        const from = this.works.spots.find(s => s.def.mark === 'east') ?? this.works.spots[0]
        this.pass('dragon', azure ? '#5ae0c0' : '#ffd23a', azure ? 1.5 : 1.45, from, mid, .24, 1.9, azure ? '#8ff0e0' : '#ffe27a')
        ev.to.forEach((p, i) => vfx.after(.38 + i * .035, () => {
          if (azure) { fx.bolt([{ x: p.x + 1, y: 10, z: p.z - 1.5 }, p], '#7af0ff', .5, .28); fx.sprite('thunder', p.x, .1, p.z, 2.6) }
          else { vfx.streak('#fff0a0', '#ffb01e', .4, .22, (k, out) => out.set(mix(mid.x, p.x, k), mix(4.6, p.y, k), mix(mid.z, p.z, k))); fx.ring(p.x, p.z, .2, 1.2, '#ffd23a', .4) }
          vfx.spell(p.x, p.y, p.z, azure ? '#7af0ff' : '#ffd23a', 1.6)
        }))
        this.parts.shake(.3)
      }
    }
  }
  /** Something with wings comes from behind a place, is over the target when `at` of the flight has passed, and leaves. */
  pass(model: string, tint: string | undefined, size: number, from: { x: number; z: number }, over: { x: number; z: number }, at: number, dur: number, trail: string, low = 4.4) {
    if (!this.parts.has(model, 'body')) return
    const fig = assemble(this.parts, model, undefined, tint, undefined, .22)
    fig.group.scale.setScalar(size)
    this.parent.add(fig.group)
    const dx = over.x - from.x, dz = over.z - from.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, back = Math.max(l, 9)
    this.flights.push({ fig, t: 0, dur, beat: 9, trail, path: (k, out) => {
      const along = k < at ? -back * (1 - k / at) ** 1.4 : (k - at) / (1 - at) * 22, side = Math.sin(k * 5) * 1.1
      const y = low + (k < at ? (1 - smooth(k / at)) * 3.4 : ((k - at) / (1 - at)) ** 2 * 7)
      out.set(over.x + ux * along - uz * side, y, over.z + uz * along + ux * side)
    } })
  }

  private drop(what: Raining, x: number, z: number, to: { x: number; y: number; z: number }) {
    const { fx } = this, vfx = fx.vfx
    if (what === 'ember') {
      vfx.after(.36, () => { fx.bolt([{ x: to.x + 1.2, y: 11, z: to.z - 2 }, to], '#c8b4ff', .5, .24); vfx.spell(to.x, to.y, to.z, '#d0b8ff', 1.4) })
      return
    }
    const y = what === 'shell' ? this.parts.roof(x, z) : 1.4 + Math.random() * 1.6
    if (what === 'crow') {
      if (!this.parts.has('crow', 'body')) return
      const fig = assemble(this.parts, 'crow')
      fig.group.scale.setScalar(2.3)
      this.launch(fig, 'crow', .42, [to.x + (Math.random() - .5) * 7, to.y + 5.5, to.z - 4 + Math.random() * 2], [to.x, to.y, to.z], 0)
      return
    }
    const mesh = new THREE.Mesh(this.ball, what === 'shell' ? this.iron : this.nut)
    mesh.scale.setScalar(what === 'shell' ? 1.25 : 1.05)
    this.parent.add(mesh)
    this.drops.push({ obj: mesh, own: null, what, t: 0, dur: .42, from: new THREE.Vector3(x, y, z), to: new THREE.Vector3(to.x, to.y, to.z), rot: Math.random() * 6, arch: what === 'shell' ? 2.6 : 2 })
    if (what === 'shell') vfx.muzzle({ x, y, z }, to, .9)
  }

  private crash(what: Rolling, x: number, z: number, end: boolean) {
    const { fx } = this, vfx = fx.vfx
    if (!end) {
      vfx.play('spark', { position: [x, .6, z], direction: [0, 1, 0], spread: .9, count: 6, scale: 1, colorStart: ['#ffffff', '#ffe0a8'], colorEnd: '#c08a4a' })
      if (what === 'bale') vfx.blaze(x, z, .5, 5)
      return
    }
    const color = what === 'log' ? ['#b88a56', '#8a5e36', '#d8b07a'] : what === 'bale' ? ['#f0c85a', '#d8a83a'] : what === 'cart' ? ['#7a8aa8', '#8fd0ff', '#5a5048'] : ['#ffffff', '#dff2ff']
    vfx.play('rock', { position: [x, .5, z], count: what === 'penguin' ? 5 : 14, scale: what === 'penguin' ? .6 : 1.3, colorStart: color })
    vfx.skirt(x, z, 1.4, 12)
    if (what === 'bale') vfx.blast(x, .2, z, 1.2)
    if (what === 'cart') { vfx.blast(x, .2, z, 1.6); this.parts.shake(.2) }
  }

  /** Light rises over every tower: the blessing is theirs. */
  private bless(x: number, z: number) {
    const { fx } = this, vfx = fx.vfx, color = this.works.def.color
    fx.ring(x, z, .4, 7, color, .8)
    vfx.coil(x, z, 1.1, 3, color, '#ffffff', .9)
    for (const [i, t] of this.engine.towers.filter(t => t !== null).entries()) vfx.after(.1 + i * .035, () => { vfx.rise(t.x, t.z, 1, color, 7); fx.ring(t.x, t.z, .5, 1.7, color, .5) })
  }

  // ------------------------------------------------------------------ every frame
  update(dt: number) {
    this.time += dt
    this.roll(dt)
    this.flow(dt)
    this.fly(dt)
    this.block()
    for (const [id, t] of this.frogs) if (t <= dt) this.frogs.delete(id)
      else this.frogs.set(id, t - dt)
    for (let i = 0; i < this.ice.length; i++) {
      const h = this.ice[i]
      h.t += dt
      // Freezes over again, from the edge inwards.
      const left = smooth((7 - h.t) / 2.5), melt = h.group.children as THREE.Mesh[]
      for (const [k, m] of melt.entries()) {
        if (k < 3) (m.material as THREE.MeshBasicMaterial).opacity = (m.userData.opacity as number) * left
        else { m.position.y = .05 + Math.sin(this.time * 1.6 + k) * .03; m.rotation.z = Math.sin(this.time * 1.2 + k * 2) * .1; m.visible = left > .3 }
      }
      if (Math.random() < dt * 3) this.fx.vfx.play('mote', { position: [h.group.position.x, .2, h.group.position.z], count: 1, colorStart: '#e4f8ff', colorEnd: '#5aa8d8' })
      if (h.t < 7) continue
      h.group.removeFromParent()
      for (const m of melt.slice(0, 3)) (m.material as THREE.Material).dispose()
      this.ice.splice(i--, 1)
    }
  }

  private roll(dt: number) {
    const vfx = this.fx.vfx
    for (const v of this.rollers.values()) v.seen = false
    for (const r of this.works.rollers) {
      let v = this.rollers.get(r.id)
      const size = r.what === 'log' ? 1.15 : r.what === 'bale' ? 1.3 : r.what === 'cart' ? 1.25 : 1.7
      if (!v) {
        const model = r.what === 'cart' ? 'minecart' : r.what
        const fig = assemble(this.parts, model), s = this.works.spots.reduce((a, b) => ((a.x - r.x) ** 2 + (a.z - r.z) ** 2 < (b.x - r.x) ** 2 + (b.z - r.z) ** 2 ? a : b))
        fig.group.scale.setScalar(size)
        fig.group.rotation.order = 'YXZ'
        this.parent.add(fig.group)
        this.rollers.set(r.id, v = { fig, what: r.what, t: 0, turned: r.id * 1.7, x: r.x, z: r.z, fromX: s.x, fromZ: s.z, seen: true, r: r.what === 'log' ? .3 * size : r.what === 'bale' ? .62 * size : .3 })
      }
      v.seen = true
      v.t += dt
      // It leaves its rack in a leap, then keeps to the road.
      const k = smooth(v.t / .32), side = r.what === 'penguin' ? ((r.id % 3) - 1) * .62 : 0
      const x = mix(v.fromX, r.x - r.dz * side, k), z = mix(v.fromZ, r.z + r.dx * side, k), leap = Math.sin(k * Math.PI) * .8
      const g = v.fig.group, step = Math.hypot(x - v.x, z - v.z)
      v.x = x; v.z = z
      v.turned += step / v.r
      const face = Math.atan2(-r.dx, -r.dz), hop = Math.abs(Math.sin(v.turned * .9 + r.id)) * .07
      if (r.what === 'log' || r.what === 'bale') { g.position.set(x, v.r + leap + hop, z); g.rotation.set(v.turned, face + Math.sin(r.id * 2.1) * .1, 0) }
      else if (r.what === 'cart') { g.position.set(x, leap * .5 + hop * .3, z); g.rotation.set(Math.sin(v.turned * 2) * .03, face, Math.sin(v.turned * 1.6) * .04) }
      // On its back, head first: seen from above a penguin on its belly could be any dark stone.
      else { g.position.set(x, .3 + leap, z); g.rotation.set(-Math.PI / 2 + .3, face + Math.PI, Math.sin(v.turned * .8 + r.id) * .24) }
      if (r.what === 'bale') {
        vfx.field('bale' + r.id, x, z, .6, 'fire', 26, dt)
        if (Math.random() < dt * 7) vfx.play('smoke', { position: [x, 1.3, z], count: 1, scale: .8 })
      } else if (r.what === 'cart') { if (Math.random() < dt * 26) vfx.play('spark', { position: [x, .1, z], direction: [r.dx, .6, r.dz], spread: .5, count: 3, scale: .9 }) }
      if (Math.random() < dt * (r.what === 'penguin' ? 10 : 15)) vfx.play('dust', { position: [x + r.dx * .5, .15, z + r.dz * .5], count: 1, scale: .7, ...(r.what === 'penguin' && { colorStart: '#ffffff', colorEnd: '#cfe4f0' }) })
    }
    for (const [id, v] of this.rollers) if (!v.seen) { this.scrap(v.fig); this.rollers.delete(id) }
  }
  private scrap(fig: Figure) { fig.group.removeFromParent(); for (const m of fig.own) m.dispose() }

  private flow(dt: number) {
    const { fx } = this, vfx = fx.vfx
    for (const v of this.floods.values()) v.seen = false
    for (const f of this.works.floods) {
      let v = this.floods.get(f.id)
      if (!v) {
        const look = BANDS[f.what], band = new Band(f.pts, look, this.breadth, this.level)
        this.parent.add(band.mesh)
        v = { band, what: f.what, f, t: 0, roots: [], shafts: [], seen: true }
        if (f.what === 'roots') f.pts.forEach((p, i) => {
          for (const side of [-1, 1]) {
            const mesh = new THREE.Mesh(this.root, this.bark)
            mesh.position.set(p.x - p.dz * side * (.35 + (i % 2) * .4), 0, p.z + p.dx * side * (.35 + (i % 2) * .4))
            mesh.rotation.y = i * 1.9 + side
            mesh.userData.size = .75 + (i * 7 % 5) * .13
            mesh.castShadow = true
            this.parent.add(mesh)
            v!.roots.push(mesh)
          }
        })
        if (f.what === 'sun') for (let i = 1; i < f.pts.length; i += 3) {
          const mesh = new THREE.Mesh(this.shaft, new THREE.MeshBasicMaterial({ color: '#ffcf6a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }))
          mesh.position.set(f.pts[i].x, 0, f.pts[i].z)
          // The setting sun stands in the west, on the left of the map.
          mesh.rotation.z = .62
          mesh.scale.set(1.15, 13, 1.15)
          this.parent.add(mesh)
          v.shafts.push(mesh)
        }
        this.floods.set(f.id, v)
        if (f.what === 'lava' || f.what === 'iron') this.parts.shake(.2)
      }
      v.seen = true
      v.t += dt
      const look = BANDS[f.what], left = f.dur - f.t, shown = Math.min(1, left / .7)
      v.band.set('time', this.time)
      v.band.set('reach', v.band.len * Math.min(1, v.t / .55) + .4)
      v.band.set('alpha', (look.alpha ?? 1) * shown)
      if (f.what === 'iron') v.band.set('crusted', smooth((f.t - .7) / 1.4) * 1.6)
      for (const m of v.roots) m.scale.setScalar(m.userData.size as number * smooth(v.t / .35) * smooth(left / .4))
      for (const m of v.shafts) (m.material as THREE.MeshBasicMaterial).opacity = .055 * Math.min(1, v.t / .4) * shown
      const flames = FLAMES[f.what], fumes = FUMES[f.what], any = () => f.pts[Math.floor(Math.random() * f.pts.length)], across = () => (Math.random() - .5) * 2.6
      if (left < .4) continue
      if (flames) for (let n = f.pts.length * 6 * dt; n > 0; n--) {
        if (Math.random() > n) break
        const p = any(), s = across()
        vfx.play('flame', { position: [p.x - p.dz * s, .25, p.z + p.dx * s], count: 1, scale: 1.7, colorStart: flames[0], colorEnd: flames[1] })
      }
      if (fumes && Math.random() < f.pts.length * fumes[2] * dt) {
        const p = any(), s = across()
        vfx.play('smoke', { position: [p.x - p.dz * s, .35, p.z + p.dx * s], direction: [0, 1, 0], spread: .8, count: 1, scale: 1.5, speed: [.3, .9], lifetime: [1.1, 1.8], colorStart: fumes[0], colorEnd: fumes[1] })
      }
      if ((f.what === 'lava' || f.what === 'iron' || f.what === 'sun') && Math.random() < f.pts.length * dt * 1.6) {
        const p = any(), s = across()
        if (f.what === 'lava') vfx.blaze(p.x - p.dz * s, p.z + p.dx * s, .2, 1)
        vfx.play('mote', { position: [p.x - p.dz * s, .2, p.z + p.dx * s], direction: [0, 1, 0], spread: .3, count: 1, speed: [.8, 2], colorStart: ['#fff2b0', '#ffb84a'], colorEnd: '#ff6a1a' })
      }
      if (f.what === 'cold' && Math.random() < f.pts.length * dt) { const p = any(); vfx.play('mote', { position: [p.x + across() * .4, .3, p.z + across() * .4], count: 1, colorStart: '#ffffff', colorEnd: '#8fd0f0' }) }
    }
    for (const [id, v] of this.floods) if (!v.seen) {
      v.band.dispose()
      for (const m of v.roots) m.removeFromParent()
      for (const m of v.shafts) { m.removeFromParent(); (m.material as THREE.Material).dispose() }
      this.floods.delete(id)
    }
    // Holes in a bridge stay until it is mended, wet roads dry.
    const gap = this.engine.barriers.some(b => b.wonder === 'gap')
    for (let i = 0; i < this.holes.length; i++) {
      const h = this.holes[i]
      h.t += dt
      const last = h.gate && gap ? Infinity : h.dur
      h.band.set('time', this.time)
      h.band.set('reach', h.band.len * Math.min(1, h.t / .4) + .4)
      if (h.gate && gap) h.dur = h.t + .5
      h.band.set('alpha', h.alpha * smooth((last - h.t) / .5))
      for (const m of h.planks) {
        const { y, turn, seed } = m.userData as { y: number; turn: number; seed: number }
        m.position.y = y + Math.sin(this.time * 1.7 + seed) * .03 + (h.t < .5 ? Math.sin(h.t / .5 * Math.PI) * 1.1 : 0)
        m.rotation.set(Math.sin(this.time * 1.3 + seed) * .12 + (h.t < .5 ? h.t * 9 : 0), turn + this.time * .06, Math.cos(this.time * 1.1 + seed) * .1)
        m.visible = h.t < last - .3
      }
      if (h.t > last) { h.band.dispose(); for (const m of h.planks) m.removeFromParent(); this.holes.splice(i--, 1) }
    }
    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i]
      w.t += dt
      const k = w.t / w.dur, at = (w.pts.length - 1) * (1 - Math.min(1, k)), lo = Math.floor(at), a = w.pts[lo], b = w.pts[Math.min(w.pts.length - 1, lo + 1)], q = at - lo
      const x = mix(a.x, b.x, q), z = mix(a.z, b.z, q), high = w.high * Math.min(1, k * 6) * Math.max(.15, 1 - Math.max(0, k - .75) * 3.4)
      w.mesh.position.set(x, -.05, z)
      w.mesh.rotation.y = Math.atan2(-a.dx, -a.dz)
      w.mesh.scale.set(1.75, high, 1 + high * .5)
      if (Math.random() < dt * 60) vfx.play('mote', { position: [x + (Math.random() - .5) * 2.6, high, z + (Math.random() - .5) * 2.6], direction: [0, 1, 0], spread: .7, count: 2, size: [.2, .4], colorStart: '#ffffff', colorEnd: '#8fd8ff' })
      fx.burst(x, high * .7, z, '#f0fbff', 2, 3.4, { size: .24, additive: false, gravity: 9, life: .6 })
      // Foam tumbles along the crest and stays behind on the road for a moment.
      for (let n = 0; n < 2; n++) {
        const s = (Math.random() - .5) * 3
        vfx.play('smoke', { position: [x - a.dz * s, high * (n ? .92 : .3), z + a.dx * s], direction: [a.dx, .2, a.dz], spread: .5, count: 1, scale: n ? .85 : .6, speed: [.3, 1.2], lifetime: [.25, .5], colorStart: ['#ffffff', '#eafaff'], colorEnd: '#b8e4f8' })
      }
      if (k < 1.08) continue
      vfx.skirt(x, z, 2, 16, ['#ffffff', '#cfeeff'], '#8fc8e0')
      w.mesh.removeFromParent()
      w.mesh.geometry.dispose()
      w.own.dispose()
      this.walls.splice(i--, 1)
    }
  }

  private fly(dt: number) {
    const { fx } = this, vfx = fx.vfx
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i]
      d.t += dt
      const k = Math.min(1, d.t / d.dur)
      if (d.what === 'pillar') {
        // Slowly at first, then all at once; it lies there for a moment and sinks into its own dust.
        d.obj.rotation.set(Math.PI * .47 * k ** 2.6, d.rot, 0)
        const gone = smooth((d.t - d.dur - 1.1) / .8)
        d.obj.position.y = -gone * 1.2
        if (d.t < d.dur + 1.9) continue
        this.scrap(d.own!)
        this.drops.splice(i--, 1)
        continue
      }
      const heavy = d.what === 'boulder', q = heavy ? k * k : k
      d.obj.position.lerpVectors(d.from, d.to, q)
      d.obj.position.y += Math.sin(k * Math.PI) * d.arch
      if (d.what === 'fireball') vfx.shot(d.key!, 'meteor', d.obj.position, null, dt)
      else if (d.what === 'crow') {
        _a.copy(d.to).sub(d.from)
        d.obj.rotation.set(Math.atan2(-_a.y, Math.hypot(_a.x, _a.z)), Math.atan2(_a.x, _a.z), 0, 'YXZ')
        flap(d.own!, .5 + Math.sin(this.time * 22) * .4)
      } else d.obj.rotation.set(d.t * 7 + d.rot, d.rot, d.t * 4)
      if (k < 1) continue
      if (d.key) vfx.landed(d.key)
      const p = d.to
      if (d.what === 'coconut') { vfx.strike(p.x, p.y, p.z, d.from.x, d.from.z, 5, '#fff0d8', 1); fx.burst(p.x, p.y, p.z, '#fffaf0', 6, 2.6, { size: .18, additive: false, gravity: 9, life: .5 }) }
      else if (d.what === 'shell') vfx.blast(p.x, Math.max(.2, p.y - .4), p.z, .9, { ground: p.y < 1.4 })
      else if (d.what === 'crow') { fx.burst(p.x, p.y, p.z, '#2a2c38', 5, 2.4, { size: .2, additive: false, gravity: 3, life: .8 }); vfx.play('spark', { position: [p.x, p.y, p.z], count: 4, scale: .9 }); this.leave(d) }
      if (d.own && d.what !== 'crow') this.scrap(d.own)
      else if (!d.own) d.obj.removeFromParent()
      this.drops.splice(i--, 1)
    }
    for (let i = 0; i < this.flights.length; i++) {
      const f = this.flights[i]
      f.t += dt
      const k = Math.min(1, f.t / f.dur), g = f.fig.group
      f.path(k, g.position)
      f.path(Math.min(1, k + .02), _b)
      _b.sub(g.position)
      if (_b.lengthSq() > 1e-6) g.rotation.set(-Math.atan2(_b.y, Math.hypot(_b.x, _b.z)) * .7, Math.atan2(_b.x, _b.z), Math.sin(k * 7) * .16, 'YXZ')
      flap(f.fig, Math.sin(f.t * f.beat) * .55 + .1)
      if (f.trail && Math.random() < dt * 50) vfx.play('mote', { position: [g.position.x, g.position.y, g.position.z], count: 2, size: [.2, .36], speed: [.2, 1], colorStart: ['#ffffff', f.trail], colorEnd: f.trail })
      if (k < 1) continue
      this.scrap(f.fig)
      this.flights.splice(i--, 1)
    }
  }
  /** A crow that has pecked climbs away again. */
  private leave(d: Drop) {
    const at = d.to.clone(), turn = Math.random() * Math.PI * 2
    this.flights.push({ fig: d.own!, t: 0, dur: .8, beat: 24, trail: '', path: (k, out) => out.set(at.x + Math.cos(turn) * k * 7, at.y + k * k * 6 + k * 1.5, at.z + Math.sin(turn) * k * 7) })
  }

  /** The rock that lies across the road. A gate and a gap are part of the view beside it, a rebuilt wall looks like any other. */
  private block() {
    const live = new Set<Barrier>()
    for (const b of this.engine.barriers) {
      if (b.wonder !== 'boulder') continue
      live.add(b)
      let fig = this.blocks.get(b.id)
      if (!fig) {
        fig = assemble(this.parts, 'boulder')
        fig.group.position.set(b.x, .72, b.z)
        fig.group.rotation.set(b.id, b.id * 2, 0)
        fig.group.scale.setScalar(1.3)
        fig.group.traverse(o => { o.castShadow = true })
        this.parent.add(fig.group)
        this.blocks.set(b.id, fig)
        this.parts.shadows()
      }
      const hurt = 1 - b.hp / b.maxHp
      fig.group.position.x = b.x + (hurt > 0 ? Math.sin(this.time * 40) * .02 * hurt : 0)
    }
    if (this.blocks.size === live.size) return
    const ids = new Set([...live].map(b => b.id))
    for (const [id, fig] of this.blocks) if (!ids.has(id)) { this.scrap(fig); this.blocks.delete(id); this.parts.shadows() }
  }

  dispose() {
    for (const g of [this.ball, this.jag, this.shaft, this.root, this.board]) g.dispose()
    for (const m of [this.bark, this.stone, this.frozen, this.nut, this.iron]) m.dispose()
  }
}

/** A flat hole of radius one with a broken edge. */
function jagged() {
  const pos: number[] = [], n = 17, at = (i: number) => { const a = i / n * Math.PI * 2, r = .86 + .14 * Math.sin(i * 12.9) * (i % 2 ? 1 : -1); return [Math.cos(a) * r, Math.sin(a) * r] }
  for (let i = 0; i < n; i++) { const [ax, az] = at(i), [bx, bz] = at((i + 1) % n); pos.push(0, 0, 0, bx, 0, bz, ax, 0, az) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return g
}

/** A curling wave, two metres wide, one high, moving towards +z. */
function crest() {
  const line: [number, number][] = [[-1.6, 0], [-1, .22], [-.5, .55], [-.12, .86], [.24, 1], [.52, .93], [.62, .76], [.42, .62], [.3, .34], [.42, 0]]
  const tone = ['#2f8fc0', '#3a9ccc', '#58b4dc', '#9ad8f0', '#ffffff', '#ffffff', '#d8f4ff', '#6ac0e4', '#2f8fc0', '#2a80b0']
  const pos: number[] = [], rgb: number[] = [], wide = 6
  const point = (i: number, w: number) => {
    const [z, y] = line[i], u = w / wide * 2 - 1, uneven = 1 + Math.sin(w * 2.3 + i) * .08
    pos.push(u, y * uneven * (1 - Math.abs(u) ** 4 * .35), z)
    _c.set(tone[i])
    rgb.push(_c.r, _c.g, _c.b)
  }
  for (let i = 1; i < line.length; i++) for (let w = 0; w < wide; w++) for (const [a, b] of [[i - 1, w], [i, w], [i - 1, w + 1], [i - 1, w + 1], [i, w], [i, w + 1]]) point(a, b)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  return g
}
