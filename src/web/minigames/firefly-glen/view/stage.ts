// The picture of the town: how it is put together, the camera, light and weather, what lies under a finger, and how much
// of it this device can draw.
import * as THREE from 'three'
import { inland } from '../coast'
import { CHART, CORNERS } from '../cornerStories'
import { DAY, folkById, gathering, gifted, hourOf, isBuilt, opens, seasonOf, seated, STEP, tierOf, yearAt, type Folk, type Glen, type GlenEvent } from '../glen'
import { isleById, POND, rimShare } from '../isles'
import type { OmenId } from '../omens'
import type { MiracleId } from '../tales'
import { isSpan } from '../works'
import { BOARD, BOX, BRIDGES, FIELDS, LANDMARKS, landOfPlot, LANDS, plotById, ROOMS, ROOT_GATE, slotById, SLOTS, SQUARE, TREE, type LandId, type RoomId, type XZ } from '../world'
import { Air } from './air'
import { Coast } from './coast'
import { Critters, Visitors } from './critters'
import { sight } from './far'
import { seasonLook, setDaylight, setSeason, type SeasonLook } from './daylight'
import { Plants } from './flora'
import { People } from './folk'
import { hallLights, water, type WaterWays } from './ground'
import { Kit, type Shapes } from './kit'
import { Lands } from './lands'
import { Lens } from './lens'
import { sharedLook, solidMaterial, type Look } from './look'
import { areaOf, CharmMap, LampMap, Relief, ShelterMap } from './maps'
import { Omens, type View } from './omens'
import { Faces, type Sitter } from './portraits'
import { Puppets } from './puppets'
import { RIVER_BEND, RiverTide } from './riverTide'
import { broadness, GROWTH, Seasons } from './seasons'
import { skyDome, skyLook, type SkyLook } from './sky'
import { inPond, SummerPond } from './summerPond'
import { SHADE, Tokens } from './tokens'
import { courseAt } from './tower'
import { siteSpot, Town } from './town'
import { ValleyBreezes } from './valleyBreezes'
import { decoReach } from './yards'

const D = Math.PI / 180, FOV = 28, /** From this far away people are a crowd without shadows. */ CROWD = 118
/** Good omens that keep their place. The picture follows the others for a while and then comes back. */
const RESTS: ReadonlySet<OmenId> = new Set<OmenId>(['lotus', 'cat', 'turtle', 'islets'])
export type Quality = 'high' | 'mid' | 'low'
/** Pixels in millions, samples per pixel, size of the shadow picture and frames between two of them, share of leaves and grass, and by how many pixels a far shape may be off. */
const PLAN: Readonly<Record<Quality, { direct: boolean; dpr: number; pixels: number; samples: number; shadow: number; every: number; rich: number; blur: number }>> = {
  high: { direct: false, dpr: 2, pixels: 3.3, samples: 4, shadow: 2048, every: 2, rich: 1, blur: 2.2 },
  mid: { direct: false, dpr: 2, pixels: 1.7, samples: 4, shadow: 1536, every: 3, rich: .7, blur: 2.6 },
  low: { direct: true, dpr: 1.4, pixels: 1, samples: 0, shadow: 1024, every: 24, rich: .34, blur: 3.4 },
}
/** Looks at the graphics card once, before anything is built. */
export function guessQuality(): { quality: Quality; soft: boolean } {
  let name = ''
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (gl) { const info = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext() } } catch { /* The stage itself reports a missing card. */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return { quality: 'low', soft: true }
  if (/adreno \(tm\) [2-5]\d\d|mali-[t4]|mali-g[35][12]\b|powervr|sgx|videocore/i.test(name)) return { quality: 'low', soft: false }
  return { quality: matchMedia('(pointer: coarse)').matches || /intel.*(hd|uhd) graphics/i.test(name) ? 'mid' : 'high', soft: false }
}

export type Hit = { kind: 'folk' | 'fly' | 'guest' | 'house' | 'hall' | 'tree' | 'board' | 'site' | 'gate' | 'field' | 'mark' | 'ground' | 'boat' | 'slot' | 'isle' | 'omen' | 'corner'; id: string; n: number; x: number; z: number }
export type Eye = { x: number; y: number; z: number; d: number; tilt: number; az: number }
/** One of several, and the side from which to look at it. */
type Aim = { n: number; az: number }
export type Edges = { top: number; right: number; bottom: number; left: number }
type Parts = { renderer: THREE.WebGLRenderer; look: Look; sky: SkyLook; scene: THREE.Scene; relief: Relief; lampMap: LampMap; tints: SeasonLook; streams: WaterWays; plants: Plants; lands: Lands; coast: Coast; town: Town; puppets: Puppets; people: People; critters: Critters; visitors: Visitors; air: Air; omens: Omens; seasons: Seasons; tokens: Tokens; kit: Kit; trash: (() => void)[] }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Models of the isles, of decorations and boughs come in a file of their own. A young town can begin without it. */
const wantsMore = (g: Glen) => g.stage > 1 || !!g.near || g.sites.some(s => isSpan(s.work)) || g.works.some(isSpan) || Object.keys(g.decos).length > 0 || Object.keys(g.boughs).length > 0 || Object.keys(g.tiers).length > 0 || Object.keys(g.lofts).length > 0 || Object.keys(g.omens).length > 0 || g.form > 0 || g.guest !== null
/** Builds the town in short slices, so the page stays alive and can show how far it is. */
export async function openStage(canvas: HTMLCanvasElement, g: Glen, shapes: Shapes, more: Promise<Shapes>, options: { quality: Quality; soft: boolean; calm: boolean; progress(share: number): void; stopped(): boolean }): Promise<Stage | null> {
  const plan = PLAN[options.quality], { direct } = plan, rich = options.soft ? .16 : plan.rich, trash: (() => void)[] = []
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: direct && !options.soft, alpha: false, stencil: false, powerPreference: options.quality === 'low' ? 'default' : 'high-performance' })
  trash.push(() => { renderer.dispose(); if (!renderer.getContext().isContextLost()) renderer.forceContextLoss() })
  Object.assign(renderer.shadowMap, { enabled: true, type: options.soft ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap, autoUpdate: false }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false
  let last = performance.now(), done = 0; const all = { n: 60 }
  const breathe = async () => { options.progress(Math.min(.97, ++done / all.n)); if (performance.now() - last > 22) { await new Promise<void>(r => setTimeout(r)); last = performance.now() } return options.stopped() }
  const quit = () => { for (const f of trash.reverse()) f(); return null }
  const look = sharedLook(), sky = skyLook(), scene = new THREE.Scene(); trash.push(() => { for (const u of [look.uNoise, look.uAo, look.uLamp, look.uCharm]) u.value.dispose() }); if (await breathe()) return quit()
  const relief = new Relief(); if (await breathe()) return quit()
  const shelter = new ShelterMap(relief), lampMap = new LampMap(); look.uBox.value.copy(shelter.frame); look.uAo.value = shelter.texture; look.uLamp.value = lampMap.texture; const charms = new CharmMap(), square = { value: 0 }; look.uCharm.value = charms.texture; if (await breathe()) return quit()
  const tints = seasonLook(), halls = hallLights(); setSeason(tints, yearAt(g))
  const sweep = (o: THREE.Object3D) => trash.push(() => o.traverse(c => { const m = c as THREE.Mesh; m.geometry?.dispose(); for (const one of [m.material, m.customDepthMaterial].flat()) one?.dispose() }))
  const add = (o: THREE.Object3D) => { scene.add(o); sweep(o); return o }
  add(skyDome(look, sky, direct)); const streams = water(look, direct), night = { value: 0 }, bark = solidMaterial(look, { direct, grows: true }), plants = new Plants(look, tints, bark, night, { direct, rich }); trash.push(() => { plants.dispose(); bark.dispose() }); if (await breathe()) return quit()
  const lands = new Lands({ look, sky, relief, shelter, tints, plants, streams, halls, square, direct, soft: options.soft }); scene.add(lands.group); trash.push(() => lands.dispose())
  const coast = new Coast({ look, sky, relief, shelter, tints, plants, streams, direct, soft: options.soft, rich }); scene.add(coast.group); trash.push(() => coast.dispose())
  const kit = new Kit(shapes), first = lands.wanted(g).filter(l => l === 'glen' || opens(g, l) || l === g.near).flatMap(l => lands.slices(l)); first.push(...coast.slices()); all.n = done + first.length + 40; for (const s of first) { s(); if (await breathe()) return quit() } lands.settle(g)
  let town: Town | null = null; const whole = more.then(m => { kit.add(m); town?.touch() }, () => {}); if (wantsMore(g)) { await whole; if (await breathe()) return quit() }
  town = new Town({ look, kit, relief, shelter, lampMap, charms, wild: coast.trees, square, plants, lands: lands.all, tints, halls, night, direct, rich }); scene.add(town.group); trash.push(() => { town!.dispose(); kit.dispose() }); if (await breathe()) return quit()
  const slices = town.slices(g); all.n = done + slices.length + 4; for (const s of slices) { s(); if (await breathe()) return quit() }
  const puppets = new Puppets(look, halls, direct); puppets.cast = !options.soft; const people = new People(look, kit, puppets, relief, direct), critters = new Critters(kit, puppets, relief), visitors = new Visitors(kit, puppets, relief); scene.add(people.group); trash.push(() => { people.dispose(); puppets.dispose() }); if (await breathe()) return quit()
  const air = new Air(look, kit, relief, direct, rich, options.calm); scene.add(air.group); trash.push(() => air.dispose()); const omens = new Omens({ look, kit, relief, direct, rich }); scene.add(omens.group); trash.push(() => omens.dispose()); const seasons = new Seasons({ look, sky, tints, relief, direct, soft: options.soft, calm: options.calm, rich }); scene.add(seasons.group); trash.push(() => seasons.dispose()); const tokens = new Tokens({ look, relief, direct, rich }); scene.add(tokens.group); trash.push(() => tokens.dispose()); if (await breathe()) return quit()
  const stage = new Stage({ renderer, look, sky, scene, relief, lampMap, tints, streams, plants, lands, coast, town, puppets, people, critters, visitors, air, omens, seasons, tokens, kit, trash }, options, g)
  await renderer.compileAsync(scene, stage.camera).catch(() => {}); if (options.stopped()) { stage.dispose(); return null }
  options.progress(1); return stage
}

/** Where good omens wait before they have come: over the river, the square, the falls and the open clouds. */
const COMING: Readonly<Record<OmenId, readonly [number, number, number]>> = { goldfish: [-6, 6, 12], cranes: [10, 9, 2], lotus: [-9, 1.6, 9], cat: [18, 11, 4], turtle: [-30, 8, 14], phoenix: [1.5, 11, -14.8], dragon: [-17, 12, -20], islets: [26, 13, -24] }
export class Stage {
  private readonly tide: RiverTide
  private readonly breezes: ValleyBreezes
  private pond?: SummerPond
  private readonly liveTown: Glen
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1100)
  readonly quality: Quality; readonly soft: boolean
  /** Set when even the smallest picture stutters: the caller may open a simpler stage. */
  struggling = false
  /** Seconds since this stage opened. */
  now = 3
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1); private readonly lens: Lens | null; private readonly faces: Faces
  private w = 1; private h = 1; private edges: Edges = { top: 0, right: 0, bottom: 0, left: 0 }; private readonly shift = { x: 0, y: 0 }; private scale = 1; private earlier = 0; private capped = false; private drifting = false; private readonly eye: Eye = { x: 0, y: 0, z: 0, d: 90, tilt: 38, az: 0 }; private readonly goal: Eye = { ...this.eye }; private quick = 0
  /** Lands with a road to them, lands the camera may look at, and what the camera calls home. */
  private trod: readonly LandId[] = ['glen']; private open: readonly LandId[] = ['glen']; private at: LandId | 'all' = 'glen'
  /** What the picture is about, how much steeper than usual one has to look to see it over the roofs, and when to look for another side. */
  private mind: (XZ & { y: number; who?: boolean }) | null = null; private lift = 0; private search = 0; /** The player has chosen the angle. */ private own = false
  private below = false; private following = 0; /** A good omen that the picture stays with for a while, and whether it goes home afterwards. */ private chase: Aim & { id: OmenId; left: number; back: boolean } | null = null; private touched = false; private readonly fling = { x: 0, z: 0, y: 0 }
  private readonly air = { grey: 0, mist: 0, rain: 0, snow: 0, cover: 0, wet: 0, wind: .3 }; private fresh = true; private year = -1; private frames = 0; private lampClock = 1; private lampsOut = false
  private readonly ray = new THREE.Ray(); private readonly v = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly meter = new THREE.Vector3(); private meterAt: [number, number] = [40, 40]; private readonly pace: number[] = []; private cooled = 0
  constructor(private readonly p: Parts, private readonly options: { quality: Quality; soft: boolean; calm: boolean }, g: Glen) {
    this.quality = options.quality; this.soft = options.soft; const plan = PLAN[options.quality]
    this.liveTown = g
    const rich = options.soft ? .16 : plan.rich
    this.tide = new RiverTide(p.look, plan.direct, rich, options.calm)
    this.breezes = new ValleyBreezes(p.look, plan.direct, rich, options.calm, p.air)
    p.scene.add(this.tide.group, this.breezes.group)
    p.trash.push(() => this.breezes.dispose())
    p.trash.push(() => this.tide.dispose())
    const size = options.soft ? 768 : plan.shadow; this.sun.castShadow = true; this.sun.shadow.mapSize.set(size, size); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .06; this.sun.shadow.radius = 2; this.sun.shadow.camera.near = 1; p.scene.add(this.sun, this.sun.target); p.trash.push(() => this.sun.shadow.dispose())
    this.lens = plan.direct ? null : new Lens(p.renderer, p.look, plan.samples); if (this.lens) p.trash.push(() => this.lens!.dispose())
    this.faces = new Faces(p.renderer, p.look, p.kit, p.plants.atlas); p.trash.push(() => this.faces.dispose())
    /* Nobody waits for these programs: what they belong to may be gone again before they are done. */ p.seasons.prepare = p.tokens.prepare = o => { p.renderer.compile(o, this.camera, p.scene) }; this.weather(g, 0); this.light(g); this.live(g, 0, 1); p.puppets.flush(); this.skyline = p.town.tree.full
  }
  get town() { return this.p.town }
  get isBelow() { return this.below }
  get followed() { return this.following }
  /** The picture stays with a good omen for a moment. */
  get watching() { return !!this.chase }
  get size() { return { w: this.w, h: this.h } }
  /** The part of the picture no bar or card covers. */
  get room() { const e = this.edges; return { x0: e.left, y0: e.top, x1: this.w - e.right, y1: this.h - e.bottom } }
  get distance() { return this.eye.d }
  /** For the ears: how dark, wet and windy it is. */
  get nightfall() { return { night: this.p.look.uNight.value, rain: this.air.rain, wind: this.air.wind } }
  /** A snapshot of the visible lens, independent of any ongoing camera motion. */
  viewpoint(): Eye { return { ...this.eye } }
  returnTo(eye: Eye, instant = false) {
    if (!eye || !(['x','y','z','d','tilt','az'] as const).every(k => Number.isFinite(eye[k]) && Math.abs(eye[k]) < 10000)) return
    this.drift(false); this.following = 0; this.below = false; this.fly(eye)
    if (instant || this.options.calm) Object.assign(this.eye, this.goal)
  }
  /** The ground under a place, bridges included. */
  heightAt(x: number, z: number) { return this.p.people.footing(x, z) }
  /** Lands that can be visited, the one in the middle of the picture, and whether the picture shows all of them. */
  get lands() { return this.trod }
  get land(): LandId { const { x, z } = this.goal; if (inland(x, z) > 0) return 'glen'; let best: LandId = 'glen', least = 1e9; for (const l of this.open) { const a = areaOf(l), far = Math.hypot(Math.max(a.x0 - x, 0, x - a.x1), Math.max(a.z0 - z, 0, z - a.z1)); if (far < least) { least = far; best = l } } return best }
  get whole() { return !this.below && this.open.length > 1 && this.goal.d > this.homeEye(this.land).d * 1.4 }
  awayFromCentre(id: number) { const s = this.p.people.seen.get(id); return s ? Math.hypot(s.x - this.eye.x, s.z - this.eye.z) : 999 }

  // ---- Size and camera ---------------------------------------------------------------------------------------------
  /** `edges` are the strips covered by bars and cards: the picture keeps its middle in what is left. */
  resize(w: number, h: number, edges: Edges) {
    if (w < 2 || h < 2) return
    const first = this.w === 1, home = !first && this.atHome, same = w === this.w && h === this.h; this.w = w; this.h = h; this.edges = edges; if (!same) this.fit()
    if (first) { Object.assign(this.goal, this.homeEye()); Object.assign(this.eye, this.goal, { d: this.goal.d * 1.22, tilt: 30, az: -16 }); this.shift.x = (edges.right - edges.left) / 2; this.shift.y = (edges.bottom - edges.top) / 2 } else if (home && !same) Object.assign(this.goal, this.homeEye()); if (!this.attending) this.limit()
  }
  /** Whether the land the camera calls home is in view from end to end. */
  get atHome() { const e = this.homeEye(); return !this.below && !this.following && Math.abs(this.goal.d - e.d) < 2 && Math.hypot(this.goal.x - e.x, this.goal.z - e.z) < 3 }
  private fit() {
    const plan = PLAN[this.quality], ratio = Math.min(devicePixelRatio || 1, plan.dpr, Math.sqrt(plan.pixels * 1e6 / (this.w * this.h))) * this.scale * (this.soft ? .62 : 1)
    this.p.renderer.setPixelRatio(ratio); this.p.renderer.setSize(this.w, this.h, false); this.lens?.resize(Math.round(this.w * ratio), Math.round(this.h * ratio)); this.camera.aspect = this.w / this.h
  }
  /** Pixels that one metre covers at a distance of one metre. */
  private get focal() { return this.h / 2 / Math.tan(FOV / 2 * D) }
  /** What is left between the bars. A page that covers most of the picture does not make the valley tiny. */
  private get free() { const e = this.edges; return { w: Math.max(this.w * .5, this.w - e.left - e.right), h: Math.max(this.h * .5, this.h - e.top - e.bottom) } }
  /** A rectangle round every land the camera may look at. */
  private get bounds() { const b: { x0: number; x1: number; z0: number; z1: number } = { ...BOX }; for (const l of this.open) { const i = isleById.get(l as 'wish'); if (i) { b.x0 = Math.min(b.x0, i.x - i.rx); b.x1 = Math.max(b.x1, i.x + i.rx); b.z0 = Math.min(b.z0, i.z - i.rz); b.z1 = Math.max(b.z1, i.z + i.rz) } } return b }
  private homeEye(at = this.at): Eye {
    const isle = isleById.get(at as 'wish'), f = this.free, k = this.focal, tall = f.h > f.w
    if (isle) { const wide = (isle.rx * 2 + 5) * k / f.w, high = 37 * k / f.h, d = clamp(tall ? Math.min(wide, high) : Math.max(wide, high), 42, 190); return { x: isle.x, y: isle.y, z: isle.z + 1, d, tilt: this.across(isle, d), az: 0 } }
    if (at === 'glen') return this.valleyEye()
    return this.allEye()
  }
  /** How far down to look at an isle. One that lies behind the great tree is seen from above its top, however high it has grown. */
  private across(isle: { x: number; y: number; z: number }, d: number) {
    let tilt = 38; if (isle.z > TREE.z || Math.abs(isle.x - TREE.x) > 16) return tilt; const top = this.p.town.tree.group.position.y + this.skyline * 1.12
    while (tilt < 57 && Math.atan2(isle.y + d * Math.sin(tilt * D) - top, isle.z + 1 + d * Math.cos(tilt * D) - TREE.z) / D - tilt < FOV * .33) tilt++; return tilt
  }
  private broad = { key: '', eye: { x: 0, y: 1, z: 0, d: 100, tilt: 42, az: 0 } }
  /** An eye that has every open land in view. Near lands look larger than far ones, so it tries, looks at what sticks out and moves. */
  private allEye(): Eye {
    const f = this.free, k = this.focal, key = [...this.open, Math.round(f.w), Math.round(f.h), Math.round(this.skyline)].join(); if (this.broad.key === key) return { ...this.broad.eye }
    const dots: [number, number, number][] = [[BOX.x0, 9, BOX.z0], [BOX.x1, 9, BOX.z0], [BOX.x0, 0, BOX.z1], [BOX.x1, 0, BOX.z1], [BOX.x0, -9, BOX.z1], [BOX.x1, -9, BOX.z1], [TREE.x, this.skyline + 1, TREE.z]], tilt = (f.h > f.w * 1.3 ? 50 : this.open.some(l => (isleById.get(l as 'wish')?.z ?? 0) < -30) ? 41 : 34) + 8 * this.grown, up = Math.sin(tilt * D), flat = Math.cos(tilt * D), e = { x: 0, z: 0, d: 150 }
    for (const l of this.open) { const i = isleById.get(l as 'wish'); if (i) for (let n = 0; n < 12; n++) { const a = n * Math.PI / 6; dots.push([i.x + Math.cos(a) * (i.rx + 1.5), i.y + (Math.sin(a) < 0 ? 6 : 0), i.z + Math.sin(a) * (i.rz + 1.5)]) } }
    for (let n = 0; n < 14; n++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [px, py, pz] of dots) { const dy = py - 1, dz = pz - e.z, far = Math.max(8, e.d - dy * up - dz * flat), x = (px - e.x) * k / far, y = (dy * flat - dz * up) * k / far; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      const grow = Math.max((x1 - x0) / (f.w * .97), (y1 - y0) / (f.h * .96)); e.x += (x0 + x1) / 2 * e.d / k; e.z -= (y0 + y1) / 2 * e.d / k / up; e.d = clamp(e.d * grow ** .9, 60, 860)
    }
    this.broad = { key, eye: { x: e.x, y: 1, z: e.z, d: e.d, tilt, az: 0 } }; return { ...this.broad.eye }
  }
  /** How far the town has outgrown its first years, 0 to 1. The higher its skyline, the lower the eye looks across it. */
  private get grown() { return smooth(12.5, 30, this.skyline) }
  private skyline = 11.6
  // On a phone held sideways the halls stay below the picture, so that the valley keeps its size.
  private valleyEye(): Eye { const f = this.free, up = this.grown, more = this.p.town.tree.stretch, wide = 60 * this.focal / f.w, high = (this.h < 430 ? 30 + 17 * up : 45 + 10 * up) * this.focal / f.h, tall = f.h > f.w; return { x: tall ? 3.6 - 1.4 * up : 1, y: (this.h < 430 ? 12 : 9) * up + 20 * more, z: (tall ? -1 : .6) - 2.6 * up, d: clamp((tall ? Math.min(wide, (47 + 8 * up) * this.focal / f.h) : Math.max(wide, high)) * (1 + .5 * more), 46, 200), tilt: 38 - 13 * up, az: 0 } }
  /** Only a little further out than the picture of everything there is, so that the bay always fills it. */
  private get farthest() { const f = this.free, one = this.valleyEye().d; return this.open.length > 1 ? Math.max(one, this.homeEye('all').d) * 1.03 : Math.max(one * 1.12, f.h > f.w ? 58 * this.focal / f.w : 0) }
  /** How freely the picture can be moved: 1 close by, almost nothing when all of the bay is in it. */
  private roomy(d: number) { const near = this.open.length > 1 ? Math.min(this.farthest * .8, this.homeEye(this.open[1]).d * 1.05) : 44; return clamp((this.farthest - d) / (this.farthest - near), .05, 1) }
  /** The nearest place to look at: a land, or the air round a bridge. */
  private within(x: number, z: number): XZ {
    let best: XZ = { x: clamp(x, -44, 41), z: clamp(z, Math.abs(x) > 31 ? -27 : -23, 20) }, least = Math.hypot(best.x - x, best.z - z); const offer = (px: number, pz: number) => { const far = Math.hypot(px - x, pz - z); if (far < least) { least = far; best = { x: px, z: pz } } }
    for (const l of this.open) { const i = isleById.get(l as 'wish'); if (!i) continue; const r = Math.max(1, Math.hypot((x - i.x) / i.rx, (z - i.z) / i.rz) / .9); offer(i.x + (x - i.x) / r, i.z + (z - i.z) / r) }
    for (const b of BRIDGES) { if (!isSpan(b.id) || !this.open.some(l => isleById.get(l as 'wish')?.span === b.id)) continue; const dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, t = clamp(((x - b.a.x) * dx + (z - b.a.z) * dz) / (dx * dx + dz * dz), 0, 1), px = b.a.x + dx * t, pz = b.a.z + dz * t, k = Math.min(1, 12 / Math.max(.01, Math.hypot(x - px, z - pz))); offer(px + (x - px) * k, pz + (z - pz) * k) }
    return best
  }
  private limit() {
    const e = this.goal; e.d = clamp(e.d, 11, this.farthest); const roomy = this.roomy(e.d), wide = 78 - 46 * smooth(.4, 1.02, e.d / this.homeEye(this.open.includes(this.land) ? this.land : 'glen').d); e.az = clamp(e.az, -wide, wide)
    if (this.below) { e.tilt = clamp(e.tilt, 2, 30); e.y = clamp(e.y, BOX.floor + 1, 1); e.z = 20; e.x = clamp(e.x, -29, 29) } else { const c = this.open.length > 1 ? this.homeEye('all') : { x: 0, z: 0 }, p = this.within(c.x + (e.x - c.x) / roomy, c.z + (e.z - c.z) / roomy); e.tilt = clamp(e.tilt, 15, 58 + 14 * roomy); e.y = clamp(e.y, -3, Math.max(14, this.skyline + 4)); e.x = c.x + (p.x - c.x) * roomy; e.z = c.z + (p.z - c.z) * roomy }
  }
  private get step() { return this.eye.d / this.focal }
  /** Whoever takes the picture into their own hands finds it the way it looks right now. */
  private take() { this.attending = false; this.eye.tilt += this.lift; this.goal.tilt += this.lift; this.lift = 0; this.mind = null; this.own = true }
  /** The angle from which a spot can be seen over all the roofs in front of it. */
  private clear(at: XZ & { y: number }, az: number, flat: number) { return Math.atan(this.p.town.steep(at, Math.sin(az * D), Math.cos(az * D), flat)) / D }
  /** The side from which it takes the least climbing, with a liking for the one given. */
  private side(at: XZ & { y: number }, az: number, flat: number, turns: readonly number[]) { let best = az, least = this.clear(at, az, flat) - 8; for (const t of turns) { const to = clamp(az + t, -80, 80), n = this.clear(at, to, flat) + Math.abs(t) * .12; if (n < least) { least = n; best = to } } return best }
  /** Moves the ground with a finger. */
  pan(dx: number, dy: number, held = true) {
    this.take(); this.following = 0; this.chase = null; const s = this.step, a = this.goal.az * D, c = Math.cos(a), n = Math.sin(a), e = this.goal
    if (this.below) { e.x -= dx * s * c; e.y += dy * s } else { const up = dy * s / Math.max(.4, Math.sin(this.goal.tilt * D)); e.x += -dx * s * c - up * n; e.z += dx * s * n - up * c; const isle = isleById.get(this.land as 'wish'); e.y += ((isle?.y ?? 0) - e.y) * .06 }
    this.limit(); this.quick = 26; this.touched = true; if (held) { this.fling.x = dx; this.fling.y = dy }
  }
  /** Lets the ground glide on after a quick swipe. */
  release(speedX: number, speedY: number) { this.touched = false; this.fling.x = this.options.calm ? 0 : clamp(speedX, -2600, 2600); this.fling.y = this.options.calm ? 0 : clamp(speedY, -2600, 2600) }
  zoom(by: number, px = this.w / 2, py = this.h / 2) {
    const e = this.goal, before = e.d; e.d = clamp(e.d * by, 11, this.farthest); const f = this.edges, ox = px - (f.left + this.w - f.right) / 2, oy = py - (f.top + this.h - f.bottom) / 2, k = (before - e.d) / this.focal, a = e.az * D
    if (this.following || this.chase) { this.quick = 12; return } this.take()
    if (this.below) { e.x += ox * k; e.y -= oy * k } else { const up = oy * k / Math.max(.4, Math.sin(e.tilt * D)); e.x += ox * k * Math.cos(a) + up * Math.sin(a); e.z += -ox * k * Math.sin(a) + up * Math.cos(a) }
    this.limit(); this.quick = 14
  }
  turn(az: number, tilt: number) { this.take(); this.goal.az += az; this.goal.tilt += tilt; this.limit(); this.quick = 16 }
  private fly(to: Partial<Eye>) { this.attending = false; this.chase = null; this.mind = null; this.own = false; Object.assign(this.goal, to); this.fling.x = this.fling.y = 0; this.limit(); this.quick = 0 }
  home() { this.goTo(this.land) }
  /** Shows one land from end to end, or all of them. */
  goTo(at: LandId | 'all') { this.below = false; this.following = 0; this.at = at === 'all' && this.open.length < 2 || at !== 'all' && !this.open.includes(at) ? 'glen' : at; this.fly(this.homeEye()) }
  /** Goes down to the halls, or comes back up. */
  under(on: boolean, room?: RoomId) {
    this.below = on; this.following = 0; this.at = 'glen'; if (!on) { this.home(); return }
    const r = room && ROOMS.find(q => q.id === room), f = this.free, all = 60 * this.focal / f.w, high = 21 * this.focal / f.h; this.fly({ x: r ? r.x : f.h > f.w ? 8 : 1, y: r ? r.y + r.h * .42 : f.h > f.w ? -5 : -6.6, z: 20, d: r ? clamp(r.w * 1.9 * this.focal / f.w, 24, 70) : clamp(f.h > f.w ? high * 1.25 : Math.max(all, high), 26, this.farthest), tilt: 9, az: 0 })
  }
  look(at: XZ & { y?: number }, options: { d?: number; tilt?: number; az?: number; /** It is somebody, and leaves in front of them give way. */ who?: boolean } = {}) { this.following = 0; this.below = false; this.fly({ x: at.x, z: at.z, y: at.y ?? Math.max(0, this.heightAt(at.x, at.z)) + .6, d: options.d ?? Math.min(this.goal.d, 34), ...(options.tilt ? { tilt: options.tilt } : { tilt: clamp(this.goal.tilt, 30, 50) }), ...(options.az === undefined ? {} : { az: options.az }) }); this.mind = { x: at.x, y: this.goal.y, z: at.z, who: options.who }; this.search = 0 }
  follow(id: number) { this.following = id; this.chase = null; this.mind = null; this.own = false; if (id) { this.release(0, 0); this.goal.d = clamp(this.goal.d, 13, 24); this.goal.tilt = clamp(this.goal.tilt, 24, 40); this.quick = 0 } }
  /** Keep this view or stay with this resident, even when a previous turn or swipe was still in motion. */
  hold() {
    this.drifting = false; this.chase = null; this.release(0, 0)
    if (!this.following) { this.take(); Object.assign(this.goal, this.eye) }
  }
  /** Lifts a roof and moves close enough to look inside. */
  peek(id: string) { this.p.town.peek(id); const p = this.p.town.open ? plotById.get(id) : undefined; if (p) this.look({ x: p.x, z: p.z, y: this.p.relief.at(p.x, p.z) + 1.5 }, { d: clamp(this.focal * 9 / Math.min(this.free.w, this.free.h), 17, 30), tilt: 46, az: clamp(p.face, -28, 28) }) }
  get peeking() { return this.p.town.open }
  /** A god of the seasons is here: the picture shows the town, and later the place where it is most beautiful. Whoever takes the picture into their own hands keeps it. */
  attend(remember = false) {
    if (remember) this.held = { eye: { ...this.goal }, following: this.following, below: this.below, at: this.at }
    if (this.below || this.following || !this.atHome) this.goTo(this.at === 'all' ? 'all' : 'glen')
    this.attending = true
  }
  private held: { eye: Eye; following: number; below: boolean; at: LandId | 'all' } | null = null
  /** A visit can borrow the view, including a fixed view underground. */
  resumeWatch() {
    const held = this.held; if (!held) return false
    this.held = null; this.below = held.below; this.at = held.at; this.fly(held.eye)
    this.following = held.following; this.own = !this.following
    return true
  }
  private attending = false; /** How close to the river that picture is. */ private near = 0
  /** The picture follows the visit; the player has not taken it away. */
  get attended() { return this.attending }
  /** How far a visit has gone, 0 to 1, or -1. */
  get showing() { return this.p.seasons.p }
  /** The visit of a god as it looks from the best place, whatever the player is looking at. */
  keepsake(w: number, h: number): string { const v = this.p.seasons.view(this.skyline, this.focal, { w: this.h * w / h, h: this.h }); return this.snap(v, v.d, v.tilt, w, h, .6) }
  /** One of the good omens does its trick. */
  tickle(id: OmenId, n: number) { this.p.omens.tickle(id, n) }
  /** Looks at a good omen, wherever it is right now. One that has just come is greeted with sparks. */
  watch(id: OmenId, fresh = false) {
    this.chase = null; if (fresh) this.p.omens.enter(id, at => (this.past(at, 0, 34) - 15) / 30); const aim = this.vantage(id), q = this.framed(id, false, aim), flies = !RESTS.has(id); if (!q) return; this.look(q, { d: q.d, tilt: q.tilt, az: q.az }); Object.assign(this.goal, { x: q.x, y: q.y, z: q.z }); this.mind = null
    if (!this.options.calm && id !== 'lotus') this.chase = { id, ...aim, left: fresh ? 9 : flies ? 14 : 6, back: fresh || flies }; if (fresh) this.p.air.burst('luck', q.x, q.y, q.z, clamp(q.d * .035, .7, 2.4))
  }
  /** Where a good omen is, or where it will first show itself. */
  perch(id: OmenId): { x: number; y: number; z: number } { const q = this.p.omens.spot(id); if (q) return { x: q.x, y: q.y + q.r + .4, z: q.z }; const [x, y, z] = COMING[id]; return { x, y: id === 'phoenix' ? this.p.relief.at(TREE.x, TREE.z) + this.p.town.tree.full * .9 : y, z } }
  /** From how high up something in the air is looked at, so that the great tree is not in between: steeper if need be. */
  private past(q: XZ & { y: number }, az: number, d: number, from = q.y > 14 ? 15 : 24): number {
    const { origin, direction } = this.sight; origin.set(q.x, q.y, q.z)
    for (let tilt = from; tilt < 64; tilt += 5) { direction.set(Math.sin(az * D) * Math.cos(tilt * D), Math.sin(tilt * D), Math.cos(az * D) * Math.cos(tilt * D)); const leaves = this.p.town.tree.meets(this.sight, 2.5); if (leaves === null || leaves > d + 2) return tilt }
    return 64
  }
  /** Which fish or crane to look at and from which side: nothing in front of it, near the middle of the town, and without turning round for no reason. A long one is seen a little from ahead for as long as the picture stays with it. */
  private vantage(id: OmenId): Aim {
    const views = this.p.omens.views(id, this.free.w < this.free.h), from = clamp(this.goal.az, -20, 20); let best: Aim = { n: 0, az: from }, least = 1e9
    for (const [n, q] of views.entries()) for (const az of [from, -72, -60, -48, -36, -24, -12, 0, 12, 24, 36, 48, 60, 72]) {
      const d = this.away(q), steep = (at: XZ & { y: number }) => this.past(at, az, d) / 10, ahead = q.ahead ?? []; let cost = .012 * Math.abs(az - from) + .05 * Math.max(0, this.clear(q, az, 30) - 24) + (views.length > 1 ? .04 * Math.hypot(q.x - 4, q.z - 6) : 0) - .25 * (q.crowd ?? 0) + (ahead.length ? 0 : steep(q))
      for (const at of ahead) cost += (((Math.abs(Math.atan2(Math.sin((az - at.trail) * D), Math.cos((az - at.trail) * D))) / D - 105) / 30) ** 2 + steep(at)) / ahead.length
      if (cost < least) { least = cost; best = { n, az } }
    }
    return best
  }
  private away(q: View, f = this.free) { return clamp(this.focal * Math.max(q.wide / f.w, q.high / f.h), 16, 90) }
  /** Where to stand for a picture of a good omen, on the screen or for the album. */
  framed(id: OmenId, album = false, aim: Aim = this.chase?.id === id ? this.chase : this.vantage(id)): (XZ & { y: number; d: number; tilt: number; az: number }) | null {
    const f = album ? { w: this.h * 1.5, h: this.h } : this.free, q = this.p.omens.views(id, f.w < f.h)[aim.n], { az } = aim; if (!q) return null; const d = this.away(q, f)
    return { x: q.x, z: q.z, y: q.y, d, tilt: this.past(q, az, d, q.tilt), az }
  }
  /** The great tree from its roots to its top. */
  admire() { const high = this.p.town.tree.full, y = this.p.relief.at(TREE.x, TREE.z); this.look({ x: TREE.x, z: TREE.z, y: y + high * .52 }, { d: clamp(this.focal * (high + 5) / (this.w < 620 ? this.h * .5 : this.free.h), 24, 150), tilt: 16, az: 0 }) }
  /** Something tall from its foot to its top. On a phone its card will cover the lower half of the picture. */
  behold(id: string) { const p = plotById.get(id)!, altar = id === 'altar', tall = this.p.town.tall(id) + (altar ? 2.5 : 0); this.look({ x: p.x, z: p.z, y: this.p.relief.at(p.x, p.z) + tall * .5 }, { d: clamp(this.focal * (tall + 2.5) / (this.w < 620 ? this.h * .36 : this.free.h), 20, 86), tilt: 22, ...(altar ? { /* From here the sea lies behind it, and no pillar stands in front of the steps. */ az: 30 } : {}) }) }
  /** Shows a building in another colour for as long as somebody is choosing one. */
  tryCoat(trial: { id: string; coat: number } | null) {
    if (this.p.town.tryCoat(trial) && trial) { const p = plotById.get(trial.id)!; this.look({ x: p.x, z: p.z, y: this.p.relief.at(p.x, p.z) + 2.2 }, { d: clamp(this.focal * 11.5 / (this.w < 620 ? Math.min(this.w, this.h * .42) : Math.min(this.free.w, this.free.h)), 24, 48), tilt: 36, az: clamp(p.face, -28, 28) }) }
  }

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
    if (this.chase) { const q = this.framed(this.chase.id), { back } = this.chase; if (!q || (this.chase.left -= dt) < 0) { this.chase = null; if (back) this.home() } else { t.x = q.x; t.y = q.y; t.z = q.z; t.tilt = q.tilt; t.az = q.az } }
    if (this.attending) { const h = this.homeEye(); h.y += .085 * this.h / this.focal * h.d; h.d *= .96; const { near, ...to } = this.p.seasons.shoot(h, this.skyline, this.focal, { w: this.w, h: this.h }, !!this.options.calm); this.near = near; Object.assign(t, to) } else this.near = 0
    const rate = this.quick || (this.following ? 3.4 : 2.9), k = this.options.calm && !this.quick ? 1 : 1 - Math.exp(-dt * rate); for (const key of ['x', 'y', 'z', 'tilt', 'az'] as const) e[key] += (t[key] - e[key]) * k; e.d *= (t.d / e.d) ** k
    // Tall houses may stand in front of whoever the picture is about: look over them, or from another side if they are too close.
    const at = this.below || this.own ? null : this.following ? t : this.chase ? null : this.mind, flat = Math.max(8, Math.cos(e.tilt * D) * t.d); let up = 0
    if (at) { const n = this.clear(at, t.az, flat); up = clamp(Math.min(n, 62) - t.tilt, 0, 62); if ((this.search -= dt) < 0) { this.search = 1.2; if (n > 60 && !this.drifting) t.az = this.side(at, t.az, flat, [26, -26, 48, -48, 70, -70]) } }
    this.lift += (up - this.lift) * (1 - Math.exp(-dt * (up > this.lift ? 2.6 : .7))); if (this.lift < .01) this.lift = 0
    this.place()
    const k2 = dt ? 1 - Math.exp(-dt * 7) : 1, m = this.edges, s = this.shift; s.x += ((m.right - m.left) / 2 - s.x) * k2; s.y += ((m.bottom - m.top) / 2 - s.y) * k2; this.camera.setViewOffset(this.w, this.h, s.x, s.y, this.w, this.h)
  }
  private place() {
    const e = this.eye, a = e.az * D, b = (e.tilt + this.lift) * D, c = this.camera; c.position.set(e.x + Math.sin(a) * Math.cos(b) * e.d, e.y + Math.sin(b) * e.d, e.z + Math.cos(a) * Math.cos(b) * e.d); c.lookAt(e.x, e.y, e.z); c.updateMatrixWorld()
    this.p.look.uFocus.value.set(e.d, Math.max(this.below ? 3 : 1.5, e.d * (this.attending ? .6 - .32 * this.near : this.p.town.open ? .3 : .13)), 1 / (e.d * .75))
  }

  // ---- What is where -----------------------------------------------------------------------------------------------
  /** From metres to pixels of the canvas; `on` is false behind the camera. */
  project(x: number, y: number, z: number): { x: number; y: number; on: boolean } { const v = this.v.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse), on = v.z < -1; v.applyMatrix4(this.camera.projectionMatrix); return { x: (v.x * .5 + .5) * this.w, y: (.5 - v.y * .5) * this.h, on } }
  private aimRay(px: number, py: number) { const v = this.v.set(px / this.w * 2 - 1, 1 - py / this.h * 2, .5).unproject(this.camera); this.ray.origin.copy(this.camera.position); this.ray.direction.copy(v.sub(this.camera.position).normalize()); return this.ray }
  /** The place on the ground under a pixel. */
  ground(px: number, py: number): THREE.Vector3 | null {
    const { relief } = this.p, r = this.aimRay(px, py), o = r.origin, d = r.direction; if (d.y > -.02) return null
    let best: THREE.Vector3 | null = null, least = 1e9
    for (const l of this.trod) {
      const isle = isleById.get(l as 'wish'), grid = relief.of(l), low = isle ? isle.y - 1 : 0; let t = ((isle?.y ?? 0) - o.y) / d.y; for (let i = 0; i < 7; i++) t = (clamp(grid.at(o.x + d.x * t, o.z + d.z * t), low, 12) - o.y) / d.y
      const x = o.x + d.x * t, z = o.z + d.z * t; if (t > least || (isle ? rimShare(isle, x, z) > 1 : x < BOX.x0 - 1 || x > BOX.x1 + 1 || z < BOX.z0 - 1 || z > BOX.z1 + 1)) continue
      least = t; best = isle ? new THREE.Vector3(x, grid.at(x, z), z) : new THREE.Vector3(clamp(x, BOX.x0 + .5, BOX.x1 - .5), clamp(grid.at(x, z), 0, 12), clamp(z, BOX.z0 + .5, BOX.z1 - .5))
    }
    return best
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
    const boat = this.p.town.crossings.moored; if (boat) { const p = this.project(boat.x, boat.y, boat.z); if (p.on && Math.hypot(p.x - px, p.y - py) < Math.max(reach, 2.6 / this.step)) return { ...none, kind: 'boat', x: boat.x, z: boat.z } }
    const tree = this.p.town.tree, crown = tree.veil.value.x > .5 ? null : tree.meets(ray), front = Math.min(house?.far ?? 1e9, crown ?? 1e9, away)
    // Whoever flies between the eye and the town is caught first.
    const { origin: from, direction: way } = ray, omen = this.p.omens.pick((x, y, z, r) => { const dx = x - from.x, dy = y - from.y, dz = z - from.z, far = dx * way.x + dy * way.y + dz * way.z; if (far < (this.eye.d < 33 ? this.eye.d * .62 : 1) || far > front + r * 2) return 9; return Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - far * far)) / Math.max(r, reach * .7 * far / this.focal) })
    if (omen) return { kind: 'omen', id: omen.id, n: omen.n, x: omen.at.x, z: omen.at.z }
    if (crown !== null && g.form && crown < (house?.far ?? 1e9) - 1 && crown < away) return { ...none, kind: 'tree', x: TREE.x, z: TREE.z }
    if (house && house.far < away + .5) { const p = plotById.get(house.id)!; return { ...none, kind: 'house', id: house.id, x: p.x, z: p.z } }
    // The trunk and crown of the great tree.
    if (crown !== null || spot && Math.hypot(spot.x - TREE.x, spot.z - TREE.z) < 3) return { ...none, kind: 'tree', x: TREE.x, z: TREE.z }
    if (!spot) { const isle = this.p.lands.passing(ray); return isle && !this.trod.includes(isle.land) ? { ...none, kind: 'isle', id: isle.land, ...isleById.get(isle.land as 'wish')!.court } : null }
    const at = (p: XZ, r: number) => Math.hypot(spot.x - p.x, spot.z - p.z) < Math.max(r, reach * this.step * .8), here = { x: spot.x, z: spot.z }
    if (at(BOARD, 1.5)) return { ...none, kind: 'board', ...here }
    if (at(ROOT_GATE, 1.9)) return { ...none, kind: 'gate', ...here }
    for (const s of g.sites) if (at(siteSpot(s), plotById.has(s.plot) ? 3 : 2)) return { ...none, kind: 'site', id: s.plot, ...here }
    for (const s of SLOTS) { const id = g.decos[s.id]; if (id && at(s, decoReach(id))) return { ...none, kind: 'slot', id: s.id, ...here } }
    for (const id of g.marks) if (at(LANDMARKS[id], 1.1)) return { ...none, kind: 'mark', id, ...here }
    if (g.corners) {
      const hit = (p: XZ, y: number, r: number) => {
        const point = this.project(p.x, this.heightAt(p.x, p.z) + y, p.z)
        return at(p, r) || point.on && Math.hypot(px - point.x, py - point.y) < Math.max(r / this.step, reach)
      }
      if (g.corners.chart && hit(CHART, .95, .85)) return { ...none, kind: 'corner', id: 'chart', ...here }
      for (const c of CORNERS) if (g.corners.places?.[c.id]?.ready && this.trod.includes(c.land) && hit(c, .78, c.id === 'shelter' ? 1.4 : .9)) {
        return { ...none, kind: 'corner', id: c.id, ...here }
      }
    }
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
  private firstKite?: { who: number; start: number }
  tell(e: GlenEvent, g: Glen) {
    const { air, people, town } = this.p, up = (x: number, z: number) => Math.max(0, this.heightAt(x, z)), over = (p: XZ | undefined, kind: Parameters<Air['burst']>[0], high = 0, size = 1) => { if (p) air.burst(kind, p.x, up(p.x, p.z) + high, p.z, size) }
    town.touch()
    this.breezes.tell(e, g, up)
    if (e.type === 'built' && e.work === 'riverlight') this.tide.play()
    if (g.corners && g.chapter === 1) {
      if (e.type === 'granted' && folkById(g, e.who)?.act === 'kite' && !this.options.calm) this.firstKite = { who: e.who, start: this.now }
      if (e.type === 'level' && g.level === 2) {
        town.answerLight()
        for (const home of ['h1', 'h2']) over(plotById.get(home), 'lamp', 1.5)
      }
    }
    if (e.type === 'cast') air.cast(e.cast)
    else if (e.type === 'petals') air.petals(seasonOf(g) === 2)
    else if (e.type === 'rainbow') { air.rainbow(e.x, e.z); this.tide.play() }
    else if (e.type === 'granted') { const s = people.seen.get(e.who); air.burst('granted', s?.x ?? e.x, s?.y ?? up(e.x, e.z), s?.z ?? e.z) }
    else if (e.type === 'built') { const span = BRIDGES.find(b => b.id === e.work); if (span) for (let i = 0; i < 4; i++) over({ x: span.a.x + (span.b.x - span.a.x) * (i + .5) / 4, z: span.a.z + (span.b.z - span.a.z) * (i + .5) / 4 }, 'built'); else over(siteSpot(e), 'built') }
    else if (e.type === 'level' || e.type === 'bough' || e.type === 'ring' || e.type === 'form') over(TREE, 'level', 0, e.type === 'form' ? 1.9 : 1)
    else if (e.type === 'main') over(plotById.get(e.id), 'level', 0, .55)
    else if (e.type === 'stage') over(plotById.get(e.n === 2 ? 'shrine' : e.n === 3 ? 'healtree' : e.n === 4 ? 'temple' : e.n === 5 ? 'beacon' : 'dome'), 'level', 0, .8)
    else if (e.type === 'deco') { if (e.id) over(slotById.get(e.slot), 'lamp', .8) }
    else if (e.type === 'paint') over(plotById.get(e.plot), 'fresh', .6)
    else if (e.type === 'carve') over(plotById.get('tower'), 'star', courseAt(e.n - 1).y, .5)
    else if (e.type === 'pray') over(plotById.get('altar'), 'star', 3.4, 1.1)
    else if (e.type === 'star' || e.type === 'sign') over(plotById.get('dome'), e.type === 'sign' ? 'level' : 'star', e.type === 'sign' ? 0 : 7, .6)
    else if (e.type === 'song') air.burst('song', e.x, up(e.x, e.z), e.z)
    else if (e.type === 'bloom') {
      air.burst('bloom', e.x, up(e.x, e.z), e.z)
      if (inPond(e.x, e.z)) this.summerPond()?.play()
    }
    else if (e.type === 'leave') air.leave(e.x, e.z)
    else if (e.type === 'banquet') over(SQUARE, 'built')
    else if (e.type === 'hall') { const r = ROOMS.find(q => q.id === e.room)!; air.burst('hall', r.x, r.y + r.h * .5, 20.8) }
    else if (e.type === 'mark') { over(LANDMARKS[e.id], 'built') }
  }
  gathered(ids: readonly number[]) { this.p.air.gather(ids) }
  touchWater(at: XZ) {
    if (this.below) return
    if (inPond(at.x, at.z)) this.summerPond()?.play()
    else this.tide.play(at)
  }
  private summerPond() {
    if (!this.trod.includes('wish')) return
    if (!this.pond) {
      const plan = PLAN[this.quality]
      this.pond = new SummerPond(this.p.look, plan.direct, this.soft ? .16 : plan.rich, this.options.calm)
      this.p.scene.add(this.pond.group)
      this.p.trash.push(() => this.pond?.dispose())
    }
    return this.pond
  }
  watchPond() {
    const pond = this.summerPond()
    if (!pond) return
    this.look({ ...POND, y: POND.y + .60 }, { d: Math.max(12, 7.6 * this.focal / this.free.w), tilt: 55, az: 40, who: true })
    pond.play()
  }
  watchTide() {
    this.look({ ...RIVER_BEND, y: 1.36 }, { d: Math.max(12, 7.4 * this.focal / this.free.w), tilt: 18, az: 17 })
    this.tide.play(RIVER_BEND, true)
  }
  lantern(at: XZ) {
    this.p.air.lantern(at.x, at.z)
    this.breezes.lantern(at.x, Math.max(0, this.heightAt(at.x, at.z)) + .7, at.z)
  }

  // ---- Time --------------------------------------------------------------------------------------------------------
  /** Call before every step of the simulation. */
  before(g: Glen) { this.p.people.before(g.folk) }
  /** How far the shade that the god of summer left has come. */
  private taller = 0
  private weather(g: Glen, dt: number) {
    const a = this.air, now = g.sky.now, k = this.fresh ? 1 : 1 - Math.exp(-dt * .9), to = (key: 'grey' | 'mist' | 'rain' | 'snow' | 'wind', v: number) => { a[key] += (v - a[key]) * k }, year = yearAt(g), winter = year >= 3
    to('grey', now === 'rain' ? .85 : now === 'snow' ? .6 : now === 'cloud' ? .5 : now === 'mist' ? .3 : 0); to('mist', now === 'mist' ? .75 : now === 'rain' ? .2 : now === 'snow' ? .3 : 0); to('rain', now === 'rain' ? 1 : 0); to('snow', now === 'snow' ? 1 : 0); to('wind', .24 + .16 * Math.sin(g.t * .0021) + (now === 'rain' ? .22 : 0) + this.p.seasons.breeze)
    const cover = winter ? .44 + .24 * smooth(3, 3.3, year) + (now === 'snow' ? .22 : 0) : year < .1 ? .4 * (1 - year / .1) : 0; a.cover += (cover - a.cover) * (this.fresh ? 1 : Math.min(1, dt * .12)); a.wet += ((now === 'rain' ? .85 : 0) - a.wet) * (this.fresh ? 1 : Math.min(1, dt * (now === 'rain' ? .35 : .08)))
    const p = this.p, want = gifted(g, 'shade') ? 1 : 0; this.taller += (want - this.taller) * (this.fresh ? 1 : Math.min(1, dt * .6)); if (Math.abs(want - this.taller) < .002) this.taller = want; p.look.uGrown.value = SHADE.trees * this.taller; p.town.tree.stretch = SHADE.great * this.taller; p.look.uWind.value.z = a.wind; p.streams.rain.value.set(a.rain, 0); p.streams.ice.value = winter ? .92 * smooth(3.02, 3.25, year) : .92 * (1 - smooth(0, .06, year)); if (!winter && year > .2) p.streams.ice.value = 0
    p.plants.bloom.value = winter ? 0 : 1 - .72 * smooth(2.1, 2.9, year) - (year < .1 ? 1 - year * 10 : 0) * .8
    if (Math.abs(year - this.year) > .004) { this.year = year; setSeason(p.tints, year); p.plants.setBare(p.tints.bare) }
    const heart = g.halls.heart > 0 || this.below && this.eye.x < 1 ? 1 : 0; p.streams.part.value += (heart - p.streams.part.value) * (this.fresh ? 1 : Math.min(1, dt * 1.1)); this.fresh = false
  }
  private light(g: Glen) { const a = this.air, day = Math.floor(g.t / DAY); setDaylight(this.p.look, this.p.sky, hourOf(g), { grey: a.grey, mist: a.mist, snow: a.cover, wet: a.wet, aurora: seasonOf(g) === 3 && day % 2 === 0 || gifted(g, 'aurora') ? 1 - a.grey : 0 }); /* The brighter the town at night, the smaller the pupil. */ this.p.look.uExposure.value *= 1 - .16 * this.p.look.uNight.value * Math.min(1, g.stage / 6) }
  private readonly sight = new THREE.Ray(); private readonly view = new THREE.Frustum(); private readonly ball = new THREE.Sphere(new THREE.Vector3(), 3)
  private readonly sees = (x: number, y: number, z: number) => { this.ball.center.set(x, y, z); return this.view.intersectsSphere(this.ball) }
  /** Everything that moves by itself. `part` is how far the clock has gone into the next step. */
  private live(g: Glen, dt: number, part: number) {
    const p = this.p, { now } = this, a = this.air, year = yearAt(g), dark = p.look.uNight.value, hour = hourOf(g), winter = year >= 3, kids = g.folk.filter(f => f.age === 'kid' && !f.inside && f.deep < -90), site = g.sites.map(s => plotById.get(s.plot)).find(q => q && landOfPlot(q.id) === 'glen') ?? null
    this.trod = LANDS.filter(l => p.lands.all.has(l) && opens(g, l)); this.open = LANDS.filter(l => this.trod.includes(l) || l === g.near && (p.lands.all.get(l)?.away ?? 1) < .1)
    this.view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse))
    p.lands.update(g, { now, dt, eye: this.eye, d: this.eye.d, calm: this.options.calm }); p.coast.update({ camera: this.camera, d: this.eye.d, eye: this.eye, away: l => p.lands.away(l) }); p.town.sync(g)
    const first = this.firstKite
    if (first && now - first.start >= 4) this.firstKite = undefined
    const launch = first && { who: first.who, t: now - first.start }
    p.people.update(g.folk, { launch, now, dt, part, cold: winter, raining: g.sky.now === 'rain', peek: p.town.open, sees: this.sees, far: this.eye.d > CROWD })
    p.critters.update({ now, dt, hour, season: Math.floor(year), wet: a.rain > .4, ice: p.streams.ice.value, sheep: g.marks.includes('lamb'), lands: this.trod, kids, perches: p.town.perches, splash: (x, z, big) => p.air.burst('splash', x, 0, z, big) }); p.visitors.update(g.guest, { now, dt, dark, site, kids, puff: (kind, x, y, z) => p.air.burst(kind, x, y, z), roost: p.town.tree.roost, town: p.town })
    p.town.update(g, { now, dt, dark, snow: a.cover, wind: a.wind, party: gathering(g) || g.dance > g.t, feast: seated(g), folk: g.folk as readonly Folk[], boats: this.trod.includes('haven') && isBuilt(g, 'beacon') })
    const river = g.works.includes('riverlight') ? tierOf(g, 'riverlight') : 0; p.streams.stream.value += (river - p.streams.stream.value) * (dt ? Math.min(1, dt * .5) : 1)
    p.omens.update(g, { now, dt, dark, wind: p.look.uWind.value, town: p.town, lands: this.trod, puff: p.air.puff, court: p.seasons.p >= 0 ? 1 : 0 })
    const m = this.aimRay(...this.meterAt); this.meter.copy(m.origin).addScaledVector(m.direction, Math.min(24, this.eye.d * .4))
    p.air.update(g, { launch, now, dt, dark, year, wind: p.look.uWind.value, rain: a.rain, snow: a.snow, town: p.town, folk: g.folk, place: id => p.people.seen.get(id), meter: this.meter, over: this.whole ? this.bounds : areaOf(this.land) }); p.omens.glow(dark, l => p.air.lamps.push(l))
    this.tide.glow(p.air.lamps, dark)
    this.pond?.glow(p.air.lamps, dark)
    // Lamps that move are painted afresh only as often as this device can bear.
    this.lampClock += dt; const lit = dark > .02 || p.air.lamps.length > 0; if (lit ? this.lampClock > (this.quality === 'low' ? .3 : .06) || !dt : !this.lampsOut) { this.lampClock = 0; this.lampsOut = !lit; p.lampMap.refresh(p.air.lamps, smooth(0, .7, dark)) }
  }
  /** The leaves of a giant tree open up for whoever looks at something behind them. */
  private part(dt: number) {
    const tree = this.p.town.tree, v = tree.veil.value, e = this.eye, c = this.camera.position; let want = 0
    if (tree.full > 15 && !this.below && !this.attending) {
      const high = tree.height, x = TREE.x, y = tree.group.position.y + high * .74, z = TREE.z, rx = high * .43, ry = high * .29, ox = (c.x - x) / rx, oy = (c.y - y) / ry, oz = (c.z - z) / rx, dx = (e.x - c.x) / rx, dy = (e.y - c.y) / ry, dz = (e.z - c.z) / rx, a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, k = b * b - a * (ox * ox + oy * oy + oz * oz - 1)
      if (k > 0) { const out = (-b + Math.sqrt(k)) / a; if (out > 0 && out < 1.02) want = 1 }
    }
    const peep = this.p.look.uPeep.value, who = !this.below && (this.following || this.mind?.who) ? 1 : this.near > .3 ? .96 : 0; peep.x += (who - peep.x) * (dt ? Math.min(1, dt * 3) : 1); if (peep.x < .01) peep.x = 0; peep.y = Math.max(1, e.d - (this.near ? 7 : .7)); peep.z = this.near ? e.d * .22 : 1.35 + e.d * .015
    v.x += (want - v.x) * (dt ? Math.min(1, dt * 3) : 1); if (v.x < .01) v.x = 0; v.y = Math.max(1, e.d - 2); v.z = clamp(e.d * .22, 8, 15)
  }
  /** The town has a new highest point. Whoever looks at all of it goes on doing so. */
  private rise() {
    const top = this.p.town.tree.full; if (top === this.skyline) return; const home = this.atHome, whole = this.at === 'all' && this.whole; this.skyline = top
    if (home || whole) Object.assign(this.goal, this.homeEye()); this.limit()
  }
  /** One picture. `steps` tells how far the clock has gone since the last whole step, in seconds. */
  frame(g: Glen, dt: number, rest: number, paused: boolean) {
    const hidden = this.below || g !== this.liveTown, elapsed = paused ? 0 : dt
    this.tide.update(elapsed, hidden)
    this.breezes.update(elapsed, hidden)
    const summer = seasonOf(g) === 1
    const nearPond = this.trod.includes('wish') && Math.hypot(this.eye.x - POND.x, this.eye.z - POND.z) < 10 + this.eye.d * .75
    if (!hidden && nearPond && summer) this.summerPond()
    this.pond?.update(elapsed, summer, hidden || !nearPond)
    this.now += dt; this.frames++; this.p.look.uTime.value = this.now; this.weather(g, dt); this.light(g); this.season(g, dt, paused ? 0 : clamp(rest / STEP, 0, 1) - 1); this.live(g, dt, paused ? 1 : clamp(rest / STEP, 0, 1)); this.p.puppets.flush(this.eye.d > CROWD); this.rise(); this.moveCamera(dt, g); this.part(dt); this.likeness(); this.draw(); this.tune(dt)
  }
  private season(g: Glen, dt: number, part: number) { this.p.seasons.update(g, { now: this.now, dt, part, camera: this.camera, tall: this.p.town.tree.full, wide: this.at === 'all', broad: broadness(this.free) }); this.p.town.tree.lush = 1 + GROWTH * this.p.seasons.lush; if (this.p.seasons.p < 0) this.attending = false
    const { tree } = this.p.town; this.p.tokens.update(g, { now: this.now, dt, camera: this.camera, dark: this.p.look.uNight.value, grey: this.air.grey, rain: this.air.rain, tall: tree.full * tree.lush, foot: tree.group.position.y, show: this.p.seasons.on, below: this.below })
  }
  private shade(now = false) {
    const e = this.eye, far = e.d > 128, every = (this.soft ? 90 : PLAN[this.quality].every) * (far ? 3 : 1); if (!now && this.frames % every && this.frames > 3) return
    // The shadow picture covers what the camera sees; it moves in whole pixels, so edges do not swim.
    const half = e.d < 46 ? clamp(e.d * .62 + 6, 15, 42) : Math.round(clamp(e.d * .5, 42, 108) / 6) * 6, s = this.sun, c = s.shadow.camera, size = s.shadow.mapSize.x, texel = half * 2 / size, sun = this.p.look.uSun.value, valley = this.open.length < 2, x = valley ? clamp(e.x, -26, 26) * (e.d < 46 ? 1 : 0) : e.x, z = valley ? clamp(e.z, -18, 16) * (e.d < 46 ? 1 : 0) : e.z
    s.target.position.set(Math.round(x / texel / 8) * texel * 8, 0, Math.round(z / texel / 8) * texel * 8); s.position.copy(sun).multiplyScalar(half * 2.05).add(s.target.position); s.target.updateMatrixWorld(); s.updateMatrixWorld()
    if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.far = half * 4.1; c.updateProjectionMatrix() }
    this.p.renderer.shadowMap.needsUpdate = true
  }
  private draw(now = false) {
    const e = this.eye; sight.eye.copy(this.camera.position); sight.at.set(e.x, e.y, e.z); sight.scale = this.focal * this.p.renderer.getPixelRatio(); sight.blur = PLAN[this.quality].blur
    this.shade(now); this.p.renderer.info.reset(); if (this.lens) this.lens.render(this.p.scene, this.camera); else this.p.renderer.render(this.p.scene, this.camera)
  }
  /** Trades sharpness for smooth movement while playing. */
  private tune(dt: number) {
    if (this.soft || dt <= 0 || document.hidden) return; this.cooled += dt; this.pace.push(dt); if (this.pace.length < 50 || this.cooled < 2.5) return
    const list = [...this.pace].sort((a, b) => a - b), typical = list[Math.floor(list.length * .6)], { earlier } = this; this.pace.length = 0; this.cooled = 0; this.earlier = 0
    // A screen or a battery saver that only shows thirty pictures a second gains nothing from a coarser one.
    if (earlier && typical > earlier * .93 && !this.capped) { this.capped = true; this.scale = Math.min(1, this.scale / .84); this.fit(); return }
    if (typical > (this.capped ? .045 : .026) && this.scale > .56) { this.earlier = typical; this.scale = Math.max(.55, this.scale * .84); this.fit() } else if (typical > .048) this.struggling = true
  }

  // ---- Pictures ----------------------------------------------------------------------------------------------------
  private readonly wanted = new Map<number, [Sitter, boolean]>()
  /** A likeness of somebody for cards and lists; empty until it has been painted, a moment later. */
  face(f: Sitter, cold: boolean): string { const known = this.faces.known(f, cold); if (!known) this.wanted.set(f.id, [f, cold]); return known ?? '' }
  /** The altar can open over a whole book of unfinished building pictures. Paint its four faces first. */
  private readonly spirits = new Set<string>()
  private readonly things = new Set<string>()
  picture(key: string): string {
    const known = this.faces.knownThing(key)
    if (!known) (key.startsWith('god:') ? this.spirits : this.things).add(key)
    return known ?? ''
  }
  /** A page full of pictures is painted one after the other. The slower the device, the longer the breath in between, so that scrolling stays smooth. */
  private rested = 0
  private likeness() {
    const from = performance.now(), queue = this.spirits.size ? this.spirits : this.things
    if (!this.wanted.size && !queue.size || from < this.rested) return
    let n = 0
    if (!this.spirits.size) for (const [id, [f, cold]] of this.wanted) { this.wanted.delete(id); this.faces.make(f, cold); if (++n > 2) break }
    if (!n) for (const key of queue) { queue.delete(key); if (this.faces.thing(key)) { n++; break } }
    if (n) { this.p.renderer.setViewport(0, 0, this.w, this.h); const now = performance.now(); this.rested = now + Math.min(120, now - from) }
  }
  /** A picture of another place, taken without moving the player's own view. */
  snap(at: XZ & { y?: number; az?: number }, d: number, tilt: number, w: number, h: number, /** How much of the distance is sharp. */ deep = .16): string {
    const e = this.eye, was = { ...e }, lift = this.lift, shift = { ...this.shift }, focus = this.p.look.uFocus.value.clone(), k = this.h / Math.min(this.h, this.w / w * h), y = at.y ?? Math.max(0, this.heightAt(at.x, at.z)) + 1, spot = { x: at.x, y, z: at.z }, flat = d * Math.cos(tilt * D), az = y < 0 ? 0 : at.az ?? (at.y === undefined ? this.side(spot, 14, flat, [-28, 24, -52, 48]) : 14)
    this.lift = 0; Object.assign(e, { ...spot, d: d * k, tilt: at.y === undefined ? clamp(this.clear(spot, az, flat), tilt, 60) : tilt, az }); this.camera.setViewOffset(this.w, this.h, 0, 0, this.w, this.h); this.place(); this.p.look.uFocus.value.set(e.d, e.d * deep, 1 / (e.d * .6))
    for (const c of this.p.lands.all.values()) c.detail.visible = true; this.p.people.reveal(); this.draw(true); const src = this.cut(w, h, this.w / 2, this.h / 2, 'image/jpeg', .74); Object.assign(e, was); this.lift = lift; Object.assign(this.shift, shift); this.camera.setViewOffset(this.w, this.h, shift.x, shift.y, this.w, this.h); this.place(); this.p.look.uFocus.value.copy(focus); this.draw(true); return src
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
