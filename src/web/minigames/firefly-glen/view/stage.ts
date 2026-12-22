// The picture of the valley: how it is put together, the camera, light and weather, what lies under a finger, and how
// much of it this device can draw.
import * as THREE from 'three'
import { DAY, folkById, gathering, hourOf, seasonOf, STEP, yearAt, type Folk, type Glen, type GlenEvent } from '../glen'
import type { MiracleId } from '../tales'
import { BOARD, BOX, FIELDS, LANDMARKS, plotById, ROOMS, ROOT_GATE, TREE, type RoomId, type XZ } from '../world'
import { Air } from './air'
import { Critters, Visitors } from './critters'
import { seasonLook, setDaylight, setSeason, type SeasonLook } from './daylight'
import { flora, type Flora } from './flora'
import { People } from './folk'
import { cutFaces, hallLights, terrain, water, type WaterWays } from './ground'
import { Kit, type Shapes } from './kit'
import { Lens } from './lens'
import { sharedLook, solidMaterial, type Look } from './look'
import { LampMap, Relief, RoadMap, ShelterMap } from './maps'
import { Faces } from './portraits'
import { Puppets } from './puppets'
import { skyDome, skyLook, type SkyLook } from './sky'
import { Town } from './town'

const D = Math.PI / 180, FOV = 28
export type Quality = 'high' | 'mid' | 'low'
/** Pixels in millions, samples per pixel, size of the shadow picture and frames between two of them, share of leaves and grass. */
const PLAN: Readonly<Record<Quality, { direct: boolean; dpr: number; pixels: number; samples: number; shadow: number; every: number; rich: number }>> = {
  high: { direct: false, dpr: 2, pixels: 3.3, samples: 4, shadow: 2048, every: 2, rich: 1 },
  mid: { direct: false, dpr: 2, pixels: 1.7, samples: 4, shadow: 1536, every: 3, rich: .7 },
  low: { direct: true, dpr: 1.4, pixels: 1, samples: 0, shadow: 1024, every: 24, rich: .34 },
}
/** Looks at the graphics card once, before anything is built. */
export function guessQuality(): { quality: Quality; soft: boolean } {
  let name = ''
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (gl) { const info = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext() } } catch { /* The stage itself reports a missing card. */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return { quality: 'low', soft: true }
  if (/adreno \(tm\) [2-5]\d\d|mali-[t4]|mali-g[35][12]\b|powervr|sgx|videocore/i.test(name)) return { quality: 'low', soft: false }
  return { quality: matchMedia('(pointer: coarse)').matches || /intel.*(hd|uhd) graphics/i.test(name) ? 'mid' : 'high', soft: false }
}

export type Hit = { kind: 'folk' | 'fly' | 'guest' | 'house' | 'hall' | 'tree' | 'board' | 'site' | 'gate' | 'field' | 'mark' | 'ground'; id: string; n: number; x: number; z: number }
export type Eye = { x: number; y: number; z: number; d: number; tilt: number; az: number }
export type Edges = { top: number; right: number; bottom: number; left: number }
type Parts = { renderer: THREE.WebGLRenderer; look: Look; sky: SkyLook; scene: THREE.Scene; relief: Relief; lampMap: LampMap; tints: SeasonLook; streams: WaterWays; plants: Flora; town: Town; puppets: Puppets; people: People; critters: Critters; visitors: Visitors; air: Air; kit: Kit; trash: (() => void)[] }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Builds the valley in short slices, so the page stays alive and can show how far it is. */
export async function openStage(canvas: HTMLCanvasElement, g: Glen, shapes: Shapes, options: { quality: Quality; soft: boolean; calm: boolean; progress(share: number): void; stopped(): boolean }): Promise<Stage | null> {
  const plan = PLAN[options.quality], { direct } = plan, rich = options.soft ? .16 : plan.rich, trash: (() => void)[] = []
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: direct && !options.soft, alpha: false, stencil: false, powerPreference: options.quality === 'low' ? 'default' : 'high-performance' })
  trash.push(() => { renderer.dispose(); if (!renderer.getContext().isContextLost()) renderer.forceContextLoss() })
  Object.assign(renderer.shadowMap, { enabled: true, type: options.soft ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap, autoUpdate: false }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false
  let last = performance.now(), done = 0; const all = { n: 60 }
  const breathe = async () => { options.progress(Math.min(.97, ++done / all.n)); if (performance.now() - last > 22) { await new Promise<void>(r => setTimeout(r)); last = performance.now() } return options.stopped() }
  const quit = () => { for (const f of trash.reverse()) f(); return null }
  const look = sharedLook(), sky = skyLook(), scene = new THREE.Scene(); trash.push(() => { for (const u of [look.uNoise, look.uAo, look.uLamp]) u.value.dispose() }); if (await breathe()) return quit()
  const relief = new Relief(); if (await breathe()) return quit()
  const shelter = new ShelterMap(relief), roads = new RoadMap(), lampMap = new LampMap(); look.uAo.value = shelter.texture; look.uLamp.value = lampMap.texture; trash.push(() => roads.texture.dispose()); if (await breathe()) return quit()
  const tints = seasonLook(), halls = hallLights(); setSeason(tints, yearAt(g))
  const sweep = (o: THREE.Object3D) => trash.push(() => o.traverse(c => { const m = c as THREE.Mesh; m.geometry?.dispose(); for (const one of [m.material, m.customDepthMaterial].flat()) one?.dispose() }))
  const add = (o: THREE.Object3D) => { scene.add(o); sweep(o); return o }
  add(terrain(look, relief, roads.texture, tints, direct)); if (await breathe()) return quit()
  add(cutFaces(look, relief, halls, { value: tints.grassA }, direct)); add(skyDome(look, sky, direct)); if (await breathe()) return quit()
  const streams = water(look, direct); add(streams.group); if (await breathe()) return quit()
  const bark = solidMaterial(look, { direct }), plants = flora(look, relief, tints, bark, { direct, rich }); add(plants.group); trash.push(() => plants.atlas.dispose()); if (await breathe()) return quit()
  const kit = new Kit(shapes), town = new Town({ look, kit, relief, shelter, roads, lampMap, trees: plants.trees, atlas: plants.atlas, tints, halls, direct, rich }); scene.add(town.group); trash.push(() => { town.dispose(); kit.dispose() }); if (await breathe()) return quit()
  const slices = town.slices(g); all.n = done + slices.length + 4; for (const s of slices) { s(); if (await breathe()) return quit() }
  const puppets = new Puppets(look, halls, direct); puppets.cast = !options.soft; const people = new People(look, kit, puppets, relief, direct), critters = new Critters(kit, puppets, relief), visitors = new Visitors(kit, puppets, relief); scene.add(people.group); trash.push(() => { people.dispose(); puppets.dispose() }); if (await breathe()) return quit()
  const air = new Air(look, kit, relief, direct, rich); scene.add(air.group); trash.push(() => air.dispose()); if (await breathe()) return quit()
  const stage = new Stage({ renderer, look, sky, scene, relief, lampMap, tints, streams, plants, town, puppets, people, critters, visitors, air, kit, trash }, options, g)
  await renderer.compileAsync(scene, stage.camera).catch(() => {}); if (options.stopped()) { stage.dispose(); return null }
  options.progress(1); return stage
}

export class Stage {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 700)
  readonly quality: Quality; readonly soft: boolean
  /** Set when even the smallest picture stutters: the caller may open a simpler stage. */
  struggling = false
  /** Seconds since this stage opened. */
  now = 3
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1); private readonly lens: Lens | null; private readonly faces: Faces
  private w = 1; private h = 1; private edges: Edges = { top: 0, right: 0, bottom: 0, left: 0 }; private readonly shift = { x: 0, y: 0 }; private scale = 1; private earlier = 0; private capped = false; private drifting = false; private readonly eye: Eye = { x: 0, y: 0, z: 0, d: 90, tilt: 38, az: 0 }; private readonly goal: Eye = { ...this.eye }; private quick = 0
  private below = false; private following = 0; private touched = false; private readonly fling = { x: 0, z: 0, y: 0 }
  private readonly air = { grey: 0, mist: 0, rain: 0, snow: 0, cover: 0, wet: 0, wind: .3 }; private fresh = true; private year = -1; private frames = 0; private lampClock = 1; private lampsOut = false
  private readonly ray = new THREE.Ray(); private readonly v = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly meter = new THREE.Vector3(); private meterAt: [number, number] = [40, 40]; private readonly pace: number[] = []; private cooled = 0
  constructor(private readonly p: Parts, private readonly options: { quality: Quality; soft: boolean; calm: boolean }, g: Glen) {
    this.quality = options.quality; this.soft = options.soft; const plan = PLAN[options.quality]
    const size = options.soft ? 768 : plan.shadow; this.sun.castShadow = true; this.sun.shadow.mapSize.set(size, size); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .06; this.sun.shadow.radius = 2; Object.assign(this.sun.shadow.camera, { near: 1, far: 170 }); p.scene.add(this.sun, this.sun.target); p.trash.push(() => this.sun.shadow.dispose())
    this.lens = plan.direct ? null : new Lens(p.renderer, p.look, plan.samples); if (this.lens) p.trash.push(() => this.lens!.dispose())
    this.faces = new Faces(p.renderer, p.look, p.kit); p.trash.push(() => this.faces.dispose())
    this.weather(g, 0); this.light(g); this.live(g, 0, 1); p.puppets.flush()
  }
  get town() { return this.p.town }
  get isBelow() { return this.below }
  get followed() { return this.following }
  get size() { return { w: this.w, h: this.h } }
  /** The part of the picture no bar or card covers. */
  get room() { const e = this.edges; return { x0: e.left, y0: e.top, x1: this.w - e.right, y1: this.h - e.bottom } }
  get distance() { return this.eye.d }
  /** For the ears: how dark, wet and windy it is. */
  get nightfall() { return { night: this.p.look.uNight.value, rain: this.air.rain, wind: this.air.wind } }
  heightAt(x: number, z: number) { return this.p.relief.at(x, z) }
  awayFromCentre(id: number) { const s = this.p.people.seen.get(id); return s ? Math.hypot(s.x - this.eye.x, s.z - this.eye.z) : 999 }

  // ---- Size and camera ---------------------------------------------------------------------------------------------
  /** `edges` are the strips covered by bars and cards: the picture keeps its middle in what is left. */
  resize(w: number, h: number, edges: Edges) {
    if (w < 2 || h < 2) return
    const first = this.w === 1, home = !first && this.atHome, same = w === this.w && h === this.h; this.w = w; this.h = h; this.edges = edges; if (!same) this.fit()
    if (first) { Object.assign(this.goal, this.homeEye()); Object.assign(this.eye, this.goal, { d: this.goal.d * 1.22, tilt: 30, az: -16 }); this.shift.x = (edges.right - edges.left) / 2; this.shift.y = (edges.bottom - edges.top) / 2 } else if (home && !same) Object.assign(this.goal, this.homeEye()); this.limit()
  }
  /** Whether the whole valley is in view. */
  get atHome() { const e = this.homeEye(); return !this.below && !this.following && Math.abs(this.goal.d - e.d) < 2 && Math.hypot(this.goal.x - e.x, this.goal.z - e.z) < 3 }
  private fit() {
    const plan = PLAN[this.quality], ratio = Math.min(devicePixelRatio || 1, plan.dpr, Math.sqrt(plan.pixels * 1e6 / (this.w * this.h))) * this.scale * (this.soft ? .62 : 1)
    this.p.renderer.setPixelRatio(ratio); this.p.renderer.setSize(this.w, this.h, false); this.lens?.resize(Math.round(this.w * ratio), Math.round(this.h * ratio)); this.camera.aspect = this.w / this.h
  }
  /** Pixels that one metre covers at a distance of one metre. */
  private get focal() { return this.h / 2 / Math.tan(FOV / 2 * D) }
  /** What is left between the bars. A page that covers most of the picture does not make the valley tiny. */
  private get free() { const e = this.edges; return { w: Math.max(this.w * .5, this.w - e.left - e.right), h: Math.max(this.h * .5, this.h - e.top - e.bottom) } }
  // On a phone held sideways the halls stay below the picture, so that the valley keeps its size.
  private homeEye(): Eye { const f = this.free, wide = 60 * this.focal / f.w, high = (this.h < 430 ? 30 : 45) * this.focal / f.h, tall = f.h > f.w; return { x: tall ? 3.6 : 1, y: 0, z: tall ? -1 : .6, d: clamp(tall ? Math.min(wide, 47 * this.focal / f.h) : Math.max(wide, high), 46, 190), tilt: 38, az: 0 } }
  private get farthest() { return Math.max(this.homeEye().d * 1.3, 58 * this.focal / this.free.w) }
  private limit() {
    const e = this.goal, roomy = clamp(1.15 - e.d / this.farthest, .2, 1); e.d = clamp(e.d, 11, this.farthest); e.az = clamp(e.az, -80, 80)
    if (this.below) { e.tilt = clamp(e.tilt, 2, 30); e.y = clamp(e.y, BOX.floor + 1, 1); e.z = 20; e.x = clamp(e.x, -29, 29) } else { e.tilt = clamp(e.tilt, 15, 74); e.y = clamp(e.y, -3, 12); e.x = clamp(e.x, -31 * roomy, 31 * roomy); e.z = clamp(e.z, -21 * roomy, 20 * roomy) }
  }
  private get step() { return this.eye.d / this.focal }
  /** Moves the ground with a finger. */
  pan(dx: number, dy: number, held = true) {
    this.following = 0; const s = this.step, a = this.goal.az * D, c = Math.cos(a), n = Math.sin(a), e = this.goal
    if (this.below) { e.x -= dx * s * c; e.y += dy * s } else { const up = dy * s / Math.max(.4, Math.sin(this.goal.tilt * D)); e.x += -dx * s * c - up * n; e.z += dx * s * n - up * c }
    this.limit(); this.quick = 26; this.touched = true; if (held) { this.fling.x = dx; this.fling.y = dy }
  }
  /** Lets the ground glide on after a quick swipe. */
  release(speedX: number, speedY: number) { this.touched = false; this.fling.x = this.options.calm ? 0 : clamp(speedX, -2600, 2600); this.fling.y = this.options.calm ? 0 : clamp(speedY, -2600, 2600) }
  zoom(by: number, px = this.w / 2, py = this.h / 2) {
    const e = this.goal, before = e.d; e.d = clamp(e.d * by, 11, this.farthest); const f = this.edges, ox = px - (f.left + this.w - f.right) / 2, oy = py - (f.top + this.h - f.bottom) / 2, k = (before - e.d) / this.focal, a = e.az * D
    if (this.following) { this.quick = 12; return }
    if (this.below) { e.x += ox * k; e.y -= oy * k } else { const up = oy * k / Math.max(.4, Math.sin(e.tilt * D)); e.x += ox * k * Math.cos(a) + up * Math.sin(a); e.z += -ox * k * Math.sin(a) + up * Math.cos(a) }
    this.limit(); this.quick = 14
  }
  turn(az: number, tilt: number) { this.goal.az += az; this.goal.tilt += tilt; this.limit(); this.quick = 16 }
  private fly(to: Partial<Eye>) { Object.assign(this.goal, to); this.fling.x = this.fling.y = 0; this.limit(); this.quick = 0 }
  home() { this.below = false; this.following = 0; this.fly(this.homeEye()) }
  /** Goes down to the halls, or comes back up. */
  under(on: boolean, room?: RoomId) {
    this.below = on; this.following = 0; if (!on) { this.home(); return }
    const r = room && ROOMS.find(q => q.id === room), f = this.free, all = 60 * this.focal / f.w, high = 21 * this.focal / f.h; this.fly({ x: r ? r.x : f.h > f.w ? 8 : 1, y: r ? r.y + r.h * .42 : f.h > f.w ? -5 : -6.6, z: 20, d: r ? clamp(r.w * 1.9 * this.focal / f.w, 24, 70) : clamp(f.h > f.w ? high * 1.25 : Math.max(all, high), 26, this.farthest), tilt: 9, az: 0 })
  }
  look(at: XZ & { y?: number }, options: { d?: number; tilt?: number; az?: number } = {}) { this.following = 0; this.below = false; this.fly({ x: at.x, z: at.z, y: at.y ?? this.p.relief.at(at.x, at.z) + .6, d: options.d ?? Math.min(this.goal.d, 34), ...(options.tilt ? { tilt: options.tilt } : { tilt: clamp(this.goal.tilt, 30, 50) }), ...(options.az === undefined ? {} : { az: options.az }) }) }
  follow(id: number) { this.following = id; if (id) { this.goal.d = clamp(this.goal.d, 13, 24); this.goal.tilt = clamp(this.goal.tilt, 24, 40); this.quick = 0 } }
  /** Lifts a roof and moves close enough to look inside. */
  peek(id: string) { this.p.town.peek(id); const p = this.p.town.open ? plotById.get(id) : undefined; if (p) this.look({ x: p.x, z: p.z, y: this.p.relief.at(p.x, p.z) + 1.5 }, { d: clamp(this.focal * 9 / Math.min(this.free.w, this.free.h), 17, 30), tilt: 46, az: clamp(p.face, -28, 28) }) }
  get peeking() { return this.p.town.open }

  /** A slow turn while nobody holds the camera. */
  drift(on: boolean) { if (this.drifting && !on) this.goal.az = clamp(this.goal.az, -20, 20); this.drifting = on }
  private moveCamera(dt: number, g: Glen) {
    const e = this.eye, t = this.goal, fling = this.fling
    if (this.drifting && !this.options.calm && !this.below) { t.az = Math.sin(this.now * .05) * 26; t.tilt = 34 + Math.sin(this.now * .037) * 6 }
    if (!this.touched && (Math.abs(fling.x) > 8 || Math.abs(fling.y) > 8)) { this.pan(fling.x * dt, fling.y * dt, false); this.touched = false; const k = Math.exp(-dt * 4.2); fling.x *= k; fling.y *= k }
    if (this.following) {
      const s = this.p.people.seen.get(this.following), f = folkById(g, this.following); if (!s || !f) this.following = 0
      else { const deep = s.below, p = f.inside ? plotById.get(f.inside) : undefined; if (deep !== this.below) { this.below = deep; t.tilt = deep ? 9 : 32; t.az = deep ? 0 : t.az } t.x = p ? p.x : s.x; t.z = deep ? 20 : p ? p.z : s.z; t.y = (p ? this.p.relief.at(p.x, p.z) + 1 : s.y) + .5 }
    }
    const rate = this.quick || (this.following ? 3.4 : 2.9), k = this.options.calm && !this.quick ? 1 : 1 - Math.exp(-dt * rate); for (const key of ['x', 'y', 'z', 'tilt', 'az'] as const) e[key] += (t[key] - e[key]) * k; e.d *= (t.d / e.d) ** k
    this.place()
    const k2 = dt ? 1 - Math.exp(-dt * 7) : 1, m = this.edges, s = this.shift; s.x += ((m.right - m.left) / 2 - s.x) * k2; s.y += ((m.bottom - m.top) / 2 - s.y) * k2; this.camera.setViewOffset(this.w, this.h, s.x, s.y, this.w, this.h)
  }
  private place() {
    const e = this.eye, a = e.az * D, b = e.tilt * D, c = this.camera; c.position.set(e.x + Math.sin(a) * Math.cos(b) * e.d, e.y + Math.sin(b) * e.d, e.z + Math.cos(a) * Math.cos(b) * e.d); c.lookAt(e.x, e.y, e.z); c.updateMatrixWorld()
    this.p.look.uFocus.value.set(e.d, Math.max(this.below ? 3 : 1.5, e.d * (this.p.town.open ? .3 : .13)), 1 / (e.d * .75))
  }

  // ---- What is where -----------------------------------------------------------------------------------------------
  /** From metres to pixels of the canvas; `on` is false behind the camera. */
  project(x: number, y: number, z: number): { x: number; y: number; on: boolean } { const v = this.v.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse), on = v.z < -1; v.applyMatrix4(this.camera.projectionMatrix); return { x: (v.x * .5 + .5) * this.w, y: (.5 - v.y * .5) * this.h, on } }
  private aimRay(px: number, py: number) { const v = this.v.set(px / this.w * 2 - 1, 1 - py / this.h * 2, .5).unproject(this.camera); this.ray.origin.copy(this.camera.position); this.ray.direction.copy(v.sub(this.camera.position).normalize()); return this.ray }
  /** The place on the ground under a pixel. */
  ground(px: number, py: number): THREE.Vector3 | null {
    const r = this.aimRay(px, py), o = r.origin, d = r.direction; if (d.y > -.02) return null
    let t = -o.y / d.y; for (let i = 0; i < 7; i++) t = (clamp(this.p.relief.at(o.x + d.x * t, o.z + d.z * t), 0, 12) - o.y) / d.y
    const x = o.x + d.x * t, z = o.z + d.z * t; if (x < BOX.x0 - 1 || x > BOX.x1 + 1 || z < BOX.z0 - 1 || z > BOX.z1 + 1) return null
    return new THREE.Vector3(clamp(x, BOX.x0 + .5, BOX.x1 - .5), clamp(this.p.relief.at(x, z), 0, 12), clamp(z, BOX.z0 + .5, BOX.z1 - .5))
  }
  /** Fireflies within `r` pixels of a line drawn by the finger. */
  flies(x0: number, y0: number, x1: number, y1: number, r: number): number[] {
    const out: number[] = [], dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy
    for (const [id, b] of this.p.air.bugs) { const p = this.project(b.x, b.y, b.z); if (!p.on) continue; const t = l ? clamp(((p.x - x0) * dx + (p.y - y0) * dy) / l, 0, 1) : 0; if (Math.hypot(p.x - x0 - dx * t, p.y - y0 - dy * t) < r) out.push(id) }
    return out
  }
  /** Leaves a thread of light behind the finger. */
  trail(px: number, py: number) { const r = this.aimRay(px, py), d = Math.min(this.eye.d * .8, 60); this.p.air.spark(r.origin.x + r.direction.x * d, r.origin.y + r.direction.y * d, r.origin.z + r.direction.z * d, d * .006) }
  nearestFolk(px: number, py: number, g: Glen, reach: number, skip = 0): number {
    let best = 0, least = 1; for (const f of g.folk) { const s = this.p.people.seen.get(f.id); if (!s?.shown || f.id === skip) continue; const p = this.project(s.x, s.y + .5 * s.size, s.z); if (!p.on) continue; const far = Math.hypot(p.x - px, (p.y - py) * .8) / Math.max(reach, .62 * s.size / this.step); if (far < least) { least = far; best = f.id } } return best
  }
  pick(px: number, py: number, g: Glen, touch: boolean): Hit | null {
    const reach = touch ? 26 : 17, none = { n: 0, id: '' }, spot = this.ground(px, py)
    if (this.below) {
      const r = this.aimRay(px, py), t = (BOX.z1 - 1 - r.origin.z) / r.direction.z, x = r.origin.x + r.direction.x * t, y = r.origin.y + r.direction.y * t, who = this.nearestFolk(px, py, g, reach)
      if (who) { const s = this.p.people.seen.get(who)!; return { ...none, kind: 'folk', n: who, x: s.x, z: s.z } }
      const room = ROOMS.find(q => Math.abs(x - q.x) < q.w / 2 + .6 && y > q.y - 1 && y < q.y + q.h + .8); if (room) return { ...none, kind: 'hall', id: room.id, x: room.x, z: 21 }
      if (y < -1) return null
    }
    const bug = this.flies(px, py, px, py, reach + 8); if (bug.length) return { ...none, kind: 'fly', x: 0, z: 0 }
    const ray = this.aimRay(px, py), house = this.p.town.pick(ray), away = spot ? spot.distanceTo(ray.origin) : 1e9, who = this.nearestFolk(px, py, g, reach)
    if (who) { const s = this.p.people.seen.get(who)!, far = this.u.set(s.x, s.y, s.z).distanceTo(this.camera.position); if (!house || house.far > far - 1.2 || s.room === house.id) return { ...none, kind: 'folk', n: who, x: s.x, z: s.z } }
    const v = this.p.visitors.spot
    if (v.r && g.guest) { const p = this.project(v.x, v.y, v.z); if (p.on && Math.hypot(p.x - px, p.y - py) < Math.max(reach + 6, v.r / this.step)) return { ...none, kind: 'guest', id: g.guest.id, x: v.x, z: v.z } }
    if (house && house.far < away + .5) { const p = plotById.get(house.id)!; return { ...none, kind: 'house', id: house.id, x: p.x, z: p.z } }
    // The trunk and crown of the great tree.
    const base = this.p.relief.at(TREE.x, TREE.z); this.v.set(TREE.x, base + 9, TREE.z); if (ray.distanceToPoint(this.v) < 4.4 || spot && Math.hypot(spot.x - TREE.x, spot.z - TREE.z) < 3) return { ...none, kind: 'tree', x: TREE.x, z: TREE.z }
    if (!spot) return null
    const at = (p: XZ, r: number) => Math.hypot(spot.x - p.x, spot.z - p.z) < Math.max(r, reach * this.step * .8), here = { x: spot.x, z: spot.z }
    if (at(BOARD, 1.5)) return { ...none, kind: 'board', ...here }
    if (at(ROOT_GATE, 1.9)) return { ...none, kind: 'gate', ...here }
    if (g.site) { const p = plotById.get(g.site.plot) ?? FIELDS.find(f => f.id === g.site!.plot); if (p && at(p, 3)) return { ...none, kind: 'site', ...here } }
    for (const id of g.marks) if (at(LANDMARKS[id], 1.1)) return { ...none, kind: 'mark', id, ...here }
    for (const f of g.fields) { const q = FIELDS.find(k => k.id === f.id)!; if (Math.abs(spot.x - q.x) < q.w / 2 && Math.abs(spot.z - q.z) < q.d / 2) return { ...none, kind: 'field', id: f.id, ...here } }
    return { ...none, kind: 'ground', ...here }
  }
  /** Shows where a miracle would fall. */
  aim(kind: MiracleId | null, at?: THREE.Vector3 | null, from?: THREE.Vector3 | null, who?: number) {
    if (!kind) { this.p.air.aim(null); return }
    const s = who ? this.p.people.seen.get(who) : undefined; if (s) { this.p.air.aim(kind, s, undefined, .75); return }
    if (!at || kind === 'spark' || kind === 'thread') this.p.air.aim(null); else if (kind === 'breeze' && from && from.distanceTo(at) > 1) this.p.air.aim(kind, from, at, 2.6); else this.p.air.aim(kind, at)
  }
  /** Where the glow meter is on the page: gathered fireflies fly there. */
  setMeter(px: number, py: number) { this.meterAt = [px, py] }
  /** The place above somebody's head, for bubbles. */
  above(id: number): { x: number; y: number; z: number; foot: number; shown: boolean; below: boolean } | null { const s = this.p.people.seen.get(id); return s ? { x: s.x, y: s.y + 1.3 * s.size, z: s.z, foot: s.y, shown: s.shown, below: s.below } : null }
  get visitor() { return this.p.visitors.spot }

  // ---- What happens ------------------------------------------------------------------------------------------------
  tell(e: GlenEvent, g: Glen) {
    const { air, relief, people } = this.p, up = (x: number, z: number) => Math.max(0, relief.at(x, z))
    if (e.type === 'cast') air.cast(e.cast)
    else if (e.type === 'petals') air.petals(seasonOf(g) === 2)
    else if (e.type === 'rainbow') air.rainbow(e.x, e.z)
    else if (e.type === 'granted') { const s = people.seen.get(e.who); air.burst('granted', s?.x ?? e.x, s?.y ?? up(e.x, e.z), s?.z ?? e.z) }
    else if (e.type === 'built') { const p = plotById.get(e.plot) ?? FIELDS.find(f => f.id === e.plot); if (p) air.burst('built', p.x, up(p.x, p.z), p.z) }
    else if (e.type === 'level') air.burst('level', TREE.x, up(TREE.x, TREE.z), TREE.z)
    else if (e.type === 'hall') { const r = ROOMS.find(q => q.id === e.room)!; air.burst('hall', r.x, r.y + r.h * .5, 20.8) }
    else if (e.type === 'mark') { const p = LANDMARKS[e.id]; air.burst('built', p.x, up(p.x, p.z), p.z) }
  }
  gathered(ids: readonly number[]) { this.p.air.gather(ids) }
  lantern(at: XZ) { this.p.air.lantern(at.x, at.z) }

  // ---- Time --------------------------------------------------------------------------------------------------------
  /** Call before every step of the simulation. */
  before(g: Glen) { this.p.people.before(g.folk) }
  private weather(g: Glen, dt: number) {
    const a = this.air, now = g.sky.now, k = this.fresh ? 1 : 1 - Math.exp(-dt * .9), to = (key: 'grey' | 'mist' | 'rain' | 'snow' | 'wind', v: number) => { a[key] += (v - a[key]) * k }, year = yearAt(g), winter = year >= 3
    to('grey', now === 'rain' ? .85 : now === 'snow' ? .6 : now === 'cloud' ? .5 : now === 'mist' ? .3 : 0); to('mist', now === 'mist' ? .75 : now === 'rain' ? .2 : now === 'snow' ? .3 : 0); to('rain', now === 'rain' ? 1 : 0); to('snow', now === 'snow' ? 1 : 0); to('wind', .24 + .16 * Math.sin(g.t * .0021) + (now === 'rain' ? .22 : 0))
    const cover = winter ? .44 + .24 * smooth(3, 3.3, year) + (now === 'snow' ? .22 : 0) : year < .1 ? .4 * (1 - year / .1) : 0; a.cover += (cover - a.cover) * (this.fresh ? 1 : Math.min(1, dt * .12)); a.wet += ((now === 'rain' ? .85 : 0) - a.wet) * (this.fresh ? 1 : Math.min(1, dt * (now === 'rain' ? .35 : .08)))
    const p = this.p; p.look.uWind.value.z = a.wind; p.streams.rain.value.set(a.rain, 0); p.streams.ice.value = winter ? .92 * smooth(3.02, 3.25, year) : .92 * (1 - smooth(0, .06, year)); if (!winter && year > .2) p.streams.ice.value = 0
    p.plants.bloom.value = winter ? 0 : 1 - .72 * smooth(2.1, 2.9, year) - (year < .1 ? 1 - year * 10 : 0) * .8
    if (Math.abs(year - this.year) > .004) { this.year = year; setSeason(p.tints, year); p.plants.setBare(p.tints.bare) }
    const heart = g.halls.heart > 0 || this.below && this.eye.x < 1 ? 1 : 0; p.streams.part.value += (heart - p.streams.part.value) * (this.fresh ? 1 : Math.min(1, dt * 1.1)); this.fresh = false
  }
  private light(g: Glen) { const a = this.air, day = Math.floor(g.t / DAY); setDaylight(this.p.look, this.p.sky, hourOf(g), { grey: a.grey, mist: a.mist, snow: a.cover, wet: a.wet, aurora: seasonOf(g) === 3 && day % 2 === 0 ? 1 - a.grey : 0 }) }
  /** Everything that moves by itself. `part` is how far the clock has gone into the next step. */
  private live(g: Glen, dt: number, part: number) {
    const p = this.p, { now } = this, a = this.air, year = yearAt(g), dark = p.look.uNight.value, hour = hourOf(g), winter = year >= 3, kids = g.folk.filter(f => f.age === 'kid' && !f.inside && f.deep < -90), site = g.site ? plotById.get(g.site.plot) ?? null : null
    p.town.sync(g); p.people.update(g.folk, { now, dt, part, cold: winter, raining: g.sky.now === 'rain', peek: p.town.open })
    p.critters.update({ now, dt, hour, season: Math.floor(year), wet: a.rain > .4, ice: p.streams.ice.value, sheep: g.marks.includes('lamb'), kids, perches: p.town.perches, splash: (x, z, big) => p.air.burst('splash', x, 0, z, big) }); p.visitors.update(g.guest, { now, dt, site, kids })
    p.town.update(g, { now, dt, dark, snow: a.cover, wind: a.wind, party: gathering(g) || g.dance > g.t, feast: gathering(g) && seasonOf(g) === 2, folk: g.folk as readonly Folk[] })
    const m = this.aimRay(...this.meterAt); this.meter.copy(m.origin).addScaledVector(m.direction, Math.min(24, this.eye.d * .4))
    p.air.update(g, { now, dt, dark, year, wind: p.look.uWind.value, rain: a.rain, snow: a.snow, town: p.town, folk: g.folk, place: id => p.people.seen.get(id), meter: this.meter })
    // Lamps that move are painted afresh only as often as this device can bear.
    this.lampClock += dt; const lit = dark > .02 || p.air.lamps.length > 0; if (lit ? this.lampClock > (this.quality === 'low' ? .3 : .06) || !dt : !this.lampsOut) { this.lampClock = 0; this.lampsOut = !lit; p.lampMap.refresh(p.air.lamps, smooth(0, .7, dark)) }
  }
  /** One picture. `steps` tells how far the clock has gone since the last whole step, in seconds. */
  frame(g: Glen, dt: number, rest: number, paused: boolean) {
    this.now += dt; this.frames++; this.p.look.uTime.value = this.now; this.weather(g, dt); this.light(g); this.live(g, dt, paused ? 1 : clamp(rest / STEP, 0, 1)); this.p.puppets.flush(); this.moveCamera(dt, g); this.likeness(); this.draw(); this.tune(dt)
  }
  private shade(now = false) {
    const every = this.soft ? 90 : PLAN[this.quality].every; if (!now && this.frames % every && this.frames > 3) return
    // The shadow picture covers what the camera sees; it moves in whole pixels, so edges do not swim.
    const e = this.eye, near = e.d < 46, half = near ? clamp(e.d * .62 + 6, 15, 42) : 42, s = this.sun, c = s.shadow.camera, size = s.shadow.mapSize.x, texel = half * 2 / size, sun = this.p.look.uSun.value, x = near ? clamp(e.x, -26, 26) : 0, z = near ? clamp(e.z, -18, 16) : 0
    s.target.position.set(Math.round(x / texel / 8) * texel * 8, 0, Math.round(z / texel / 8) * texel * 8); s.position.copy(sun).multiplyScalar(85).add(s.target.position); s.target.updateMatrixWorld(); s.updateMatrixWorld()
    if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix() }
    this.p.renderer.shadowMap.needsUpdate = true
  }
  private draw(now = false) { this.shade(now); this.p.renderer.info.reset(); if (this.lens) this.lens.render(this.p.scene, this.camera); else this.p.renderer.render(this.p.scene, this.camera) }
  /** Trades sharpness for smooth movement while playing. */
  private tune(dt: number) {
    if (this.soft || dt <= 0 || document.hidden) return; this.cooled += dt; this.pace.push(dt); if (this.pace.length < 50 || this.cooled < 2.5) return
    const list = [...this.pace].sort((a, b) => a - b), typical = list[Math.floor(list.length * .6)], { earlier } = this; this.pace.length = 0; this.cooled = 0; this.earlier = 0
    // A screen or a battery saver that only shows thirty pictures a second gains nothing from a coarser one.
    if (earlier && typical > earlier * .93 && !this.capped) { this.capped = true; this.scale = Math.min(1, this.scale / .84); this.fit(); return }
    if (typical > (this.capped ? .045 : .026) && this.scale > .56) { this.earlier = typical; this.scale = Math.max(.55, this.scale * .84); this.fit() } else if (typical > .048) this.struggling = true
  }

  // ---- Pictures ----------------------------------------------------------------------------------------------------
  private readonly wanted = new Map<number, [Folk, boolean]>()
  /** A likeness of somebody for cards and lists; empty until it has been painted, a moment later. */
  face(f: Folk, cold: boolean): string { const known = this.faces.known(f, cold); if (!known) this.wanted.set(f.id, [f, cold]); return known ?? '' }
  private likeness() { let n = 0; for (const [id, [f, cold]] of this.wanted) { this.wanted.delete(id); this.faces.make(f, cold); if (++n > 2) break } if (n) this.p.renderer.setViewport(0, 0, this.w, this.h) }
  /** A picture of another place, taken without moving the player's own view. */
  snap(at: XZ & { y?: number }, d: number, tilt: number, w: number, h: number): string {
    const e = this.eye, was = { ...e }, shift = { ...this.shift }, focus = this.p.look.uFocus.value.clone(), k = this.h / Math.min(this.h, this.w / w * h); Object.assign(e, { x: at.x, z: at.z, y: at.y ?? this.p.relief.at(at.x, at.z) + 1, d: d * k, tilt, az: at.y !== undefined && at.y < 0 ? 0 : 14 }); this.camera.setViewOffset(this.w, this.h, 0, 0, this.w, this.h); this.place(); this.p.look.uFocus.value.set(e.d, e.d * .16, 1 / (e.d * .6))
    this.draw(true); const src = this.cut(w, h, this.w / 2, this.h / 2, 'image/jpeg', .74); Object.assign(e, was); Object.assign(this.shift, shift); this.camera.setViewOffset(this.w, this.h, shift.x, shift.y, this.w, this.h); this.place(); this.p.look.uFocus.value.copy(focus); this.draw(true); return src
  }
  /** What the camera sees right now, cut to the wanted shape. */
  shot(w: number, h: number): string { this.draw(); const e = this.edges; return this.cut(w, h, (e.left + this.w - e.right) / 2, (e.top + this.h - e.bottom) / 2, 'image/jpeg', .86) }
  private cut(w: number, h: number, x: number, y: number, kind: string, quality: number): string {
    const from = this.p.renderer.domElement, out = document.createElement('canvas'), k = Math.min(from.width / w, from.height / h), sw = w * k, sh = h * k, r = from.width / this.w; out.width = w; out.height = h
    const cx = clamp(x * r, sw / 2, from.width - sw / 2), cy = clamp(y * r, sh / 2, from.height - sh / 2), ink = out.getContext('2d')!; ink.imageSmoothingQuality = 'high'; ink.drawImage(from, cx - sw / 2, cy - sh / 2, sw, sh, 0, 0, w, h); return out.toDataURL(kind, quality)
  }
  stats() { const i = this.p.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, scale: this.scale, quality: this.quality, soft: this.soft } }
  dispose() { for (const f of [...this.p.trash].reverse()) f(); this.p.trash.length = 0 }
}
