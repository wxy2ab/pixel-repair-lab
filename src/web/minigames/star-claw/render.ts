// The battlefield on screen: a fixed, tilted camera over real 3D buildings, thousands of cut-out soldiers and all the fire
// between them. It only reads the battle, never changes it. `stepped` follows every step of the simulation, `settle` copies
// where everybody is, `frame` draws.
import * as THREE from 'three'
import { Effects } from '../dragon-claw/fx'
import { Arms, TEAM_RGB, type Stage } from './arms'
import { Bodies } from './bodies'
import { hallStage, UNITS } from './content'
import { FLY, STEP } from './crowd'
import type { Battle, Struct } from './engine'
import { buildGround, MIST, type Ground } from './ground'
import { buildPaint, Kit, life, mood, type Library, type Life, type Mood } from './kit'
import { depth, distance, FLAT, gaze, Pilot, TILT, type Eye, type View } from './lens'
import { H, W } from './maps'
import { zoneOf } from './placement'
import { founded, LEVEL_SIZE, RIM } from './plinth'
import { modelOf, Shots, WARHEADS, type Landing, type Launch } from './shots'
import { AIM, CHOSEN, DUTY, FOOT, REACH, SHIELD, Signs, SITE, ZONE, type Hue } from './signs'
import { RING, SOLID } from './sites'
import { OPENING } from './sky'
import { Army, LEAN, TEAM, TEAM_LIGHT, type Lookout } from './sprites'
import type { BuildDef, RaceId, ShotLook, Side } from './types'
import { Spectacle } from './vfx'
import { Bloom, SHINING } from './bloom'
import { Weather } from './weather'

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Circle { x: number; y: number; r: number }
/** What the picture may cost. Troops and what happens to them never depend on it. */
export interface Quality {
  /** Whether it gives way by itself when the machine cannot keep up. */
  auto: boolean
  /** Share of the sharpness the screen could show, .4 to 1. */
  sharp: number
  /** Edge of the picture of all shadows, 0 for none. */
  shadows: 0 | 1024 | 2048 | 3072
  /** How strongly light spreads, how much smoke and how many sparks there are, how much the camera shakes: 1 is what the game was made for. */
  glow: number; dust: number; shake: number
}
/** What the player is pointing at or about to do; the view shows it on the ground. */
export interface Hint { zone?: boolean; ghost?: { def: BuildDef; x: number; y: number; ok: boolean } | null; aim?: Circle | null; chosen?: Circle | null; reach?: Circle | null }

const SMOKE: Hue = [.1, .09, .13]
const OUTLINE: readonly Hue[] = [[.3, .66, 1], [1, .36, .26], [1, .78, .36]], AMBER: Hue = [1, .8, .3], WHITE: Hue = [1, 1, 1], GOOD: Hue = [.45, 1, .62], BAD: Hue = [1, .32, .26]
/** Seconds until a new building or level stands. */
const RISING = 1.15
/** Seconds a supply capsule can be seen coming down, and from how high. */
const LOWERING = 1.4, LANE = 34
/** How strongly light spreads into its surroundings. */
const GLOW = 1.1
/** From which angle soldiers are photographed while the camera is low above the field, in radians. */
const LOW = 26 * Math.PI / 180
const probe = new THREE.Vector3()

/** A building or a place: one mesh with a life of its own. A new level grows over the old one, floor by floor. */
class Stand {
  readonly group = new THREE.Group()
  readonly life: Life
  private readonly paint: THREE.MeshLambertMaterial
  private mesh?: THREE.Mesh
  private old?: { mesh: THREE.Mesh; paint: THREE.MeshLambertMaterial }
  private model = ''; level = 0
  private grown = 99
  /** Height of the model. */
  top = 1
  hit = 0; hp = 0; firedAt = -99
  constructor(private readonly kit: Kit, private readonly light: Mood, side: number, x: number, y: number, private readonly phase: number) {
    this.life = life(TEAM[side].clone(), TEAM_LIGHT[side].clone()); this.paint = buildPaint(this.life, light)
    this.group.position.set(x, 0, y)
  }
  /** Returns whether anything has changed. `r` is the footprint of the platform, 0 for none. */
  show(model: string, level: number, grow: boolean, race: RaceId | 'neutral', r: number) {
    if (model === this.model && level === this.level) return false
    this.model = model; this.level = level
    this.settle()
    if (this.mesh && grow) {
      const paint = buildPaint({ ...this.life, rise: { value: 99 } }, this.light)
      this.mesh.material = paint; this.old = { mesh: this.mesh, paint }
    } else if (this.mesh) this.group.remove(this.mesh)
    const geometry = this.kit.build(founded(model, level, race, r))
    this.mesh = new THREE.Mesh(geometry, this.paint); this.mesh.castShadow = this.mesh.receiveShadow = true; this.group.add(this.mesh)
    this.top = geometry.boundingBox!.max.y
    this.grown = grow ? 0 : 99; this.life.rise.value = grow ? 0 : 99
    return true
  }
  private settle() { if (this.old) { this.group.remove(this.old.mesh); this.old.paint.dispose(); this.old = undefined } }
  get rising() { return this.grown < RISING }
  /** `rise` is how much time has passed for a building on its way up. */
  update(now: number, step: number, rise: number, side: number, worn: number, calm: boolean) {
    const { life } = this
    life.time.value = calm ? 0 : now + this.phase
    if (this.rising) {
      this.grown += rise
      if (this.grown >= RISING) { life.rise.value = 99; this.settle() } else life.rise.value = this.top * 1.12 * (this.grown / RISING) ** .85
    }
    this.hit = Math.max(0, this.hit - step * 6); life.heat.value = this.hit * .16
    life.wear.value += (worn - life.wear.value) * Math.min(1, step * 5)
    life.kick.value = Math.max(0, life.kick.value - step * (.6 + life.kick.value * 5))
    life.team.value.lerp(TEAM[side], Math.min(1, step * 4)); life.glow.value.lerp(TEAM_LIGHT[side], Math.min(1, step * 4))
  }
  /** Turns whatever turns towards a direction on the field, given as an angle about the vertical axis. */
  aim(to: number, step: number, at = this.life.aim) {
    let turn = to - this.group.rotation.y - at.value
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2
    at.value += turn * Math.min(1, step * 7)
  }
  dispose() { this.settle(); this.paint.dispose() }
}
/** What a razed building leaves behind: it smoulders for a while and then lies there until something new is built over it. */
interface Heap { mesh: THREE.Mesh; paint: THREE.MeshLambertMaterial; life: Life; age: number; r: number }
const HEAPS = 48, SMOULDER = 26, HEAP_SIZE = 1.85
interface Flying { mesh: THREE.Mesh; launch: Launch; size: number }
/** The light a great projectile sheds on its way. */
const WAKE: Partial<Record<ShotLook, readonly [glow: Hue, spark: Hue]>> = { plague: [[.74, .42, 1], [.5, .9, .3]], newsun: [[1, .8, .3], [1, .96, .7]], singularity: [[1, .12, .08], [.5, .06, .1]], starfall: [[1, .5, .8], [.5, .88, 1]] }
interface Drop { mesh: THREE.Mesh; at: number; seconds: number; done: (() => void) | null; x: number; y: number }

/** How Dragon Claw's effects size their specks, for a picture without depth, and the same for one that may have some. */
export const SPECK = ['gl_PointSize = size * uScale;', 'gl_PointSize = min(420., size * uScale / max(.1, gl_Position.w));'] as const
function deepen({ group }: Effects) {
  for (const { material } of group.children as THREE.Mesh[]) if (material instanceof THREE.ShaderMaterial) material.vertexShader = material.vertexShader.replace(...SPECK)
}

export class BattleView implements Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly fx = new Effects()
  readonly vfx: Spectacle
  readonly ground: Ground
  readonly kit: Kit
  private readonly scene = new THREE.Scene()
  /** The eyes of the commander, and those of the drone, which have depth. */
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 300)
  private readonly drone = new THREE.PerspectiveCamera(50, 1, .5, 600)
  readonly pilot: Pilot
  /** What the drone sees right now; null as long as the commander looks. */
  private eye: Eye | null = null
  /** Pixels one metre covers, one metre away from the drone. */
  private focal = 1
  /** How much the bars around the picture push its middle aside, from 0 to 1. */
  private aside = 1
  /** Seconds since the soldiers were last arranged for the camera, and how far between two steps of the battle it is. */
  private stale = 0; private mix = 1
  private readonly mist: THREE.FogExp2
  private readonly mood = mood(); private readonly noon = this.mood.sun.value.clone(); private readonly sunward = new THREE.Vector3()
  private readonly army: Army
  private readonly bodies: Bodies
  private readonly shots: Shots
  private readonly arms: Arms
  private readonly signs = new Signs()
  private readonly bloom: Bloom
  private readonly sun: THREE.DirectionalLight
  private readonly day: THREE.HemisphereLight
  private readonly weather: Weather
  /** Supply capsules, by their number. */
  private readonly capsules = new Map<number, THREE.Mesh>()
  private readonly stands = new Map<number, Stand>()
  private readonly places: Stand[]
  private readonly flying: Flying[] = []
  private readonly drops: Drop[] = []
  private readonly heaps: Heap[] = []
  private readonly ghost: { mesh: THREE.Mesh; life: Life; paint: THREE.MeshLambertMaterial; id: string }
  private readonly loose: { life: Life; paint: THREE.MeshLambertMaterial }[]
  private landings: Landing[] = []
  private width = 1; private height = 1; private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  /** CSS pixels per metre, and the middle of the picture in screen metres. */
  private scale = 10; private base = 10; private cx = 0; private cy = 0
  private readonly right = new THREE.Vector3(1, 0, 0); private readonly up = new THREE.Vector3()
  /** Turn of the camera about the vertical axis. */
  turn = 0
  private zoom = 1; private panX = 0; private panY = 0
  private moved = false
  private shake = 0
  private shadowsDirty = true; private shadowAge = 0
  private ratio: number; private grade = 0; private slow = 0
  /** How long the page itself was at work during the last few dozen frames, and how long those took, in seconds. */
  private toil = 0; private span = 0
  private drawn = { calls: 0, triangles: 0 }
  /** Changes whenever the projection does, so whatever lies over the picture knows when to move. */
  revision = 0
  /** The field stands upright, own core at the bottom. */
  tall = false
  private fitted = false
  hint: Hint = {}
  /** Nothing but the battle: no circles, no bars, no marks. */
  clean = false
  /** For things that do not belong to the battle itself. */
  readonly extra = new THREE.Group()
  /** Called before every picture, with the time that passes on the battlefield and the time the last picture took, for whoever moves things in there. */
  onFrame?: (dt: number, real: number) => void
  private quality: Quality; private hung = false
  get calm() { return this.vfx.calm }
  set calm(on: boolean) { this.vfx.calm = this.fx.still = on }

  constructor(readonly canvas: HTMLCanvasElement, readonly battle: Battle, libraries: readonly Library[], private readonly side: Side, seed: number, private readonly fine = true, quality?: Partial<Quality>, beam?: string) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' })
    this.quality = { auto: true, sharp: 1, shadows: fine ? 3072 : 2048, glow: 1, dust: 1, shake: 1, ...quality }
    this.ratio = Math.min(fine ? 2 : 1.5, window.devicePixelRatio || 1) * this.quality.sharp
    renderer.setPixelRatio(this.ratio)
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false
    this.kit = new Kit(libraries)
    this.ground = buildGround(renderer, battle.field, this.kit, this.mood, seed, battle.config.sky)
    const { land } = this.ground
    this.scene.background = new THREE.Color(land.space)
    this.scene.fog = this.mist = new THREE.FogExp2(new THREE.Color(land.cloud).multiplyScalar(.8).add(new THREE.Color(land.space)).getHex(), 0)
    this.mood.earth.value.set(land.night).multiplyScalar(.7); this.mood.sky.value.set(land.day)
    this.sun = new THREE.DirectionalLight(land.sun, land.sunPower)
    this.sun.target.position.set(W / 2, 0, H / 2); this.sun.castShadow = this.quality.shadows > 0; this.sun.shadow.mapSize.setScalar(this.quality.shadows || 1024); this.sun.shadow.bias = -.0012; this.sun.shadow.normalBias = .06
    const reach = Math.hypot(W, H) / 2 + 2
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 5, far: 330 })
    this.vfx = new Spectacle(this.scene, this.camera)
    this.army = new Army(renderer, this.kit, battle, this.mood, fine); this.bodies = new Bodies(this.kit, this.mood, fine ? 460 : 140); this.shots = new Shots(this.kit, battle, beam)
    this.arms = new Arms(this); this.pilot = new Pilot(battle, side)
    deepen(this.fx)
    this.army.onCrash = (x, y, owner, type) => this.arms.crash(x, y, owner, type)
    this.army.onReveal = (x, y, high, owner) => this.arms.appear(x, y, high, owner)
    this.day = new THREE.HemisphereLight(land.day, land.night, land.dayPower); this.weather = new Weather(battle, land, battle.field.theme, fine, this.ground.sun)
    this.scene.add(this.sun, this.sun.target, this.day, this.ground.group, this.fx.group, this.army.group, this.bodies.group, this.shots.mesh, this.signs.group, this.weather.group, this.extra)
    this.fx.richness = this.vfx.richness = this.quality.dust
    this.places = battle.contest.sites.map((site, n) => { const stand = new Stand(this.kit, this.mood, site.owner, site.x, site.y, n * 1.7); this.scene.add(stand.group); return stand })
    this.loose = TEAM.map((team, k) => { const own = life(team, TEAM_LIGHT[k]); return { life: own, paint: buildPaint(own, this.mood) } })
    const own = life(TEAM[side].clone(), new THREE.Color('#ffffff')), paint = buildPaint(own, this.mood)
    paint.transparent = true; paint.opacity = .6
    this.ghost = { mesh: new THREE.Mesh(new THREE.BufferGeometry(), paint), life: own, paint, id: '' }
    this.ghost.mesh.visible = false; this.ghost.mesh.renderOrder = 5; this.scene.add(this.ghost.mesh)
    // Shots, beams, lightning and sparks glow; smoke, rubble and soldiers do not.
    this.bloom = new Bloom(renderer); this.shots.mesh.layers.enable(SHINING); this.weather.shining?.layers.enable(SHINING)
    this.scene.traverse(o => { const material = (o as THREE.Mesh).material as THREE.Material | undefined; if (material?.blending === THREE.AdditiveBlending) o.layers.enable(SHINING) })
    for (const o of this.fx.group.children) if (o instanceof THREE.Mesh && o.renderOrder >= 6 && (o.material as THREE.Material).blending === THREE.CustomBlending) o.layers.enable(SHINING)
    canvas.addEventListener('webglcontextrestored', () => { this.ground.restore(); this.army.bake(); this.shadowsDirty = true })
    battle.drawing = true
    this.furnish(); this.settle()
    this.vfx.warm()
  }

  /** Changes what the picture may cost while the battle goes on. */
  tune(quality: Partial<Quality>) {
    const { sun } = this, before = this.quality
    this.quality = { ...before, ...quality }; this.grade = Math.min(this.grade, 1); this.slow = 0
    this.fx.richness = this.vfx.richness = this.quality.dust
    if (before.shadows !== this.quality.shadows) { sun.castShadow = this.quality.shadows > 0; sun.shadow.mapSize.setScalar(this.quality.shadows || 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; this.shadowsDirty = true }
    this.sharpen(Math.min(this.fine ? 2 : 1.5, window.devicePixelRatio || 1) * this.quality.sharp)
  }
  private sharpen(ratio: number) {
    if (ratio === this.ratio) return
    this.ratio = ratio; this.renderer.setPixelRatio(ratio); this.renderer.setSize(this.width, this.height, false); this.bloom.resize(this.width * ratio, this.height * ratio)
  }

  // ---- camera ---------------------------------------------------------------------------
  resize(width: number, height: number, insets: Insets) {
    this.width = Math.max(1, width); this.height = Math.max(1, height); this.insets = insets
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.width, this.height, false); this.bloom.resize(this.width * this.ratio, this.height * this.ratio)
    const free = [this.width - insets.left - insets.right, this.height - insets.top - insets.bottom]
    // Where that shows more of it, the field stands upright with the player's own core at the bottom. A bar that grows by a line does not turn it over.
    const share = (upright: boolean) => Math.min(free[0] / ((upright ? H : W) + 2), free[1] / ((upright ? W : H) * Math.sin(TILT) + 3)), tall = this.tall = share(!this.tall) > share(this.tall) * (this.fitted ? 1.08 : 1) ? !this.tall : this.tall, turn = this.turn = tall ? this.side ? -Math.PI / 2 : Math.PI / 2 : 0
    const s = Math.sin(turn), c = Math.cos(turn), look = new THREE.Vector3(s * Math.cos(TILT), -Math.sin(TILT), -c * Math.cos(TILT))
    this.right.set(c, 0, s); this.up.crossVectors(this.right, look).normalize()
    this.camera.position.set(W / 2, 0, H / 2).addScaledVector(look, -130)
    this.camera.up.set(0, 1, 0); this.camera.lookAt(W / 2, 0, H / 2); this.camera.updateMatrixWorld()
    this.sunward.copy(this.noon).transformDirection(this.camera.matrixWorld)
    // Light keeps coming from the upper left of the screen, whichever way the field is turned.
    const lean = [LEAN[0] * c - LEAN[1] * s, LEAN[0] * s + LEAN[1] * c] as const
    this.army.turn = turn; this.army.lean = this.bodies.lean = lean
    this.sun.position.set(W / 2 - lean[0] * 130, 130, H / 2 - lean[1] * 130)
    this.ground.face(-s, c, lean); this.shots.spin = -turn
    for (const stand of [...this.stands.values(), ...this.places]) { stand.life.aim.value += stand.group.rotation.y + turn; stand.group.rotation.y = -turn }
    this.base = share(tall); this.fitted = width > 50
    this.shadowsDirty = true
    this.frameUp()
    if (this.moved || this.width < 50) return
    // Until the player moves the camera it shows the whole field, or the own half where everybody would be too small to make out.
    const { cores, at } = this.battle.field, [x, y] = cores[this.side], [mx, my] = at(.5)
    if (this.base < 3.7) this.lookAt(x + (mx - x) * .42, y + (my - y) * .42, 4.9 / this.base); else this.lookAt(W / 2, H / 2, 1)
    this.moved = false
  }
  /** Width and height of the whole field on the screen, in pixels. */
  get extent(): readonly [number, number] { return [this.base * (this.tall ? H : W), this.base * (this.tall ? W : H) * Math.sin(TILT)] }
  private get closest() { return Math.max(3.4, 30 / this.base) }
  private frameUp() {
    const { insets } = this
    this.scale = this.base * this.zoom
    const spare = this.zoom > 1 ? 4 : 0, reachX = Math.max(0, (this.zoom - 1) * (this.width - insets.left - insets.right) / 2 / this.scale + spare), reachY = Math.max(0, (this.zoom - 1) * (this.height - insets.top - insets.bottom) / 2 / this.scale + spare)
    this.panX = Math.max(-reachX, Math.min(reachX, this.panX)); this.panY = Math.max(-reachY, Math.min(reachY, this.panY))
    // The middle of the free area shows the middle of the field.
    this.cx = this.panX - (insets.left - insets.right) / 2 / this.scale
    this.cy = this.panY + (insets.top - insets.bottom) / 2 / this.scale + 1
    // Seen from far away, soldiers are drawn a little larger than life, and shots leave them where their guns then are.
    if (!this.eye) this.flatten()
    this.ground.drift(...this.under(this.width / 2, this.height / 2))
    this.revision++
  }
  /** Everything that depends on how large the commander sees the field. */
  private flatten() { this.army.metre = this.scale; this.shots.enlarge = Math.max(1, Math.min(1.6, 11 / this.scale)) }
  /** What the commander sees, told like the view of any other camera. */
  private get flat(): Eye {
    const { insets } = this, [x, y] = this.under((this.width + insets.left - insets.right) / 2, (this.height + insets.top - insets.bottom) / 2)
    return { x, y, high: 0, span: this.height / this.scale, pitch: TILT, yaw: this.turn, roll: 0, fov: FLAT }
  }
  /** Points the camera of the drone where it should look; `jx` and `jy` shake it. */
  private soar(eye: Eye, jx: number, jy: number) {
    const { drone, insets, width, height, mood } = this, far = distance(eye), [gx, gh, gy] = gaze(eye), deep = depth(eye)
    this.focal = height / 2 / Math.tan(eye.fov / 2)
    drone.fov = eye.fov * 180 / Math.PI; drone.aspect = width / height; drone.near = Math.max(.4, far - 240); drone.far = far + 420
    drone.position.set(eye.x - gx * far, eye.high - gh * far, eye.y - gy * far); drone.rotation.set(-eye.pitch, -eye.yaw, -eye.roll, 'YXZ')
    drone.translateX(jx * .4); drone.translateY(jy * .4)
    drone.setViewOffset(width, height, (insets.right - insets.left) / 2 * this.aside, (insets.bottom - insets.top) / 2 * this.aside, width, height)
    drone.updateMatrixWorld()
    mood.sun.value.copy(this.sunward).transformDirection(drone.matrixWorldInverse); mood.up.value.set(0, 1, 0).transformDirection(drone.matrixWorldInverse)
    const { x, y: high, z: y } = drone.position
    this.ground.look([x, high, y], deep); this.mist.density = deep * deep / MIST
    this.army.metre = this.focal; this.shots.enlarge = 1; this.bodies.clear = this.pilot.guide ? 3.4 : 2.2; this.shots.shy = 11
    this.revision++
  }
  /** Where the drone is and which way it looks, for whoever arranges the soldiers. */
  private get lookout(): Lookout | null {
    const { drone, eye } = this
    if (!eye) return null
    const { x, y: high, z: y } = drone.position, e = drone.matrixWorld.elements
    return { x, y, high, ahead: gaze(eye), right: [e[0], e[1], e[2]], wide: drone.aspect * Math.tan(eye.fov / 2) }
  }
  /** Back to the eyes of the commander. */
  private alight() { this.mood.sun.value.copy(this.noon); this.mood.up.value.set(0, 1, 0).transformDirection(this.camera.matrixWorldInverse); this.ground.look(null, 0); this.mist.density = 0; this.bodies.clear = this.shots.shy = 0; this.flatten(); this.revision++ }
  /** Larger or smaller, whoever looks. */
  zoomBy(factor: number, atX?: number, atY?: number) { if (this.pilot.deep) this.pilot.zoom(factor); else this.zoomTo(this.zoom * factor, atX, atY) }
  /** Turns a camera with depth, in shares of the height of the picture. */
  swing(turn: number, tip: number) { if (this.pilot.deep) this.pilot.swing(turn, tip, this.flat) }
  look(view: View) { this.pilot.choose(view, this.flat) }
  /** Once over the whole field and back to the view it came from. */
  survey() { this.pilot.launch(this.flat) }
  land() { this.pilot.land(this.flat) }
  zoomTo(zoom: number, atX = this.width / 2, atY = this.height / 2) {
    this.moved = true
    const before = [(atX - this.width / 2) / this.scale, -(atY - this.height / 2) / this.scale]
    this.zoom = Math.max(1, Math.min(this.closest, zoom))
    const scale = this.base * this.zoom
    this.panX += before[0] - (atX - this.width / 2) / scale; this.panY += before[1] + (atY - this.height / 2) / scale
    this.frameUp()
  }
  get zoomed() { return this.zoom }
  pan(dx: number, dy: number) { if (this.pilot.deep) { this.pilot.drag(dx / this.height, dy / this.height, this.flat); return } this.moved = true; this.panX -= dx / this.scale; this.panY += dy / this.scale; this.frameUp() }
  /** Brings a spot of the field to the middle. */
  lookAt(x: number, y: number, zoom = this.zoom) {
    if (this.pilot.deep) { this.pilot.visit(x, y, this.flat); return }
    this.moved = true
    this.zoom = Math.max(1, Math.min(this.closest, zoom)); this.scale = this.base * this.zoom
    const dx = x - W / 2, dz = y - H / 2
    this.panX = dx * this.right.x + dz * this.right.z; this.panY = dx * this.up.x + dz * this.up.z - 1
    this.frameUp()
  }
  /** Makes sure that the commander sees the land around a spot in one of the `free` parts of the picture, whichever camera is watching at the moment. */
  seek(x: number, y: number, around: number, free: readonly (readonly [left: number, top: number, right: number, bottom: number])[]) {
    const dx = x - W / 2, dz = y - H / 2, u = dx * this.right.x + dz * this.right.z, v = dx * this.up.x + dz * this.up.z
    const spot = () => [this.width / 2 + (u - this.cx) * this.scale, this.height / 2 - (v - this.cy) * this.scale] as const, size = () => [around * this.scale, around * this.scale * Math.sin(TILT)] as const
    /** How many of 24 places around the spot lie in the open. */
    const seen = () => { const [sx, sy] = spot(), [wide, high] = size(); return Array.from({ length: 24 }, (_, k) => { const a = k / 12 * Math.PI, r = [1, .7, .4][k % 3]; return [sx + Math.cos(a) * wide * r, sy + Math.sin(a) * high * r] }).filter(([px, py]) => free.some(([left, top, right, bottom]) => px > left && px < right && py > top && py < bottom)).length }
    /** How often the land around the spot fits into a part of the picture. */
    const room = ([left, top, right, bottom]: typeof free[number]) => { const [wide, high] = size(); return Math.min((right - left) / wide, (bottom - top) / high) / 2 }
    const from = this.zoom, [left, top, right, bottom] = free.reduce((most, box) => room(box) > room(most) ? box : most)
    let best = seen(), view = [from, this.panX, this.panY]
    if (best >= 20) return
    // What is too large for the free part has to be seen from farther away. With the whole field in sight, on the other hand, there is nothing that could be pushed aside; a little nearer there is.
    for (let zoom = Math.max(1, from * Math.min(1, room([left, top, right, bottom]))); best < 20 && zoom <= from * 2.6; zoom *= 1.2) {
      this.zoom = Math.max(1, Math.min(this.closest, zoom)); this.frameUp()
      const [sx, sy] = spot()
      this.panX += (sx - (left + right) / 2) / this.scale; this.panY -= (sy - (top + bottom) / 2) / this.scale; this.frameUp()
      const now = seen(); if (now > best) { best = now; view = [this.zoom, this.panX, this.panY] }
    }
    this.moved = true; [this.zoom, this.panX, this.panY] = view; this.frameUp()
  }
  /** Screen position of a point in CSS pixels. */
  project(x: number, y: number, high = 0): [number, number] {
    if (this.eye) {
      const { insets, aside, focal } = this, { x: u, y: v, z } = probe.set(x, high, y).applyMatrix4(this.drone.matrixWorldInverse), k = focal / Math.max(.3, -z)
      // What lies behind the camera is far out to its side.
      return [this.width / 2 + (insets.left - insets.right) / 2 * aside + u * k * (z > -.3 ? 99 : 1), this.height / 2 + (insets.top - insets.bottom) / 2 * aside - v * k + (z > -.3 ? 9999 : 0)]
    }
    const dx = x - W / 2, dz = y - H / 2, u = dx * this.right.x + dz * this.right.z, v = dx * this.up.x + high * this.up.y + dz * this.up.z
    return [this.width / 2 + (u - this.cx) * this.scale, this.height / 2 - (v - this.cy) * this.scale]
  }
  /** Ground position under a screen point. */
  unproject(sx: number, sy: number): [number, number] {
    if (!this.eye) return this.under(sx, sy)
    const { insets, aside, focal, drone } = this, { x, y: high, z: y } = drone.position
    probe.set((sx - this.width / 2 - (insets.left - insets.right) / 2 * aside) / focal, -(sy - this.height / 2 - (insets.top - insets.bottom) / 2 * aside) / focal, -1).transformDirection(drone.matrixWorld)
    // Whoever points at the sky means the land below it, far away.
    const flat = Math.hypot(probe.x, probe.z), far = probe.y < 0 ? Math.min(230, high / -probe.y * flat) : 230
    return [x + probe.x / flat * far, y + probe.z / flat * far]
  }
  /** The spot of the ground that a point so high above another one hides. */
  behind(x: number, y: number, high: number): [number, number] {
    const { eye, turn, drone: { position: at } } = this, k = eye ? high / at.y : high / Math.tan(TILT)
    return eye ? [x + (at.x - x) * k, y + (at.z - y) * k] : [x - Math.sin(turn) * k, y + Math.cos(turn) * k]
  }
  private under(sx: number, sy: number): [number, number] {
    const u = (sx - this.width / 2) / this.scale + this.cx, v = -(sy - this.height / 2) / this.scale + this.cy
    // `up` flattened onto the ground is foreshortened by the tilt.
    const fx = this.up.x / Math.sin(TILT) ** 2, fz = this.up.z / Math.sin(TILT) ** 2
    return [W / 2 + u * this.right.x + v * fx, H / 2 + u * this.right.z + v * fz]
  }
  get metre() { return this.scale }
  /** Pixels one metre covers at a spot; 0 when it lies behind the camera. */
  metreAt(x: number, y: number, high = 0) { if (!this.eye) return this.scale; const { z } = probe.set(x, high, y).applyMatrix4(this.drone.matrixWorldInverse); return z > -.5 ? 0 : this.focal / -z }
  /** Which way the picture looks, about the vertical axis, and the spot it is taken from if it has depth. */
  get course(): { yaw: number; x: number; y: number; deep: boolean } { const { eye, drone: { position: at } } = this; return eye ? { yaw: eye.yaw, x: at.x, y: at.z, deep: true } : { yaw: this.turn, x: W / 2, y: H / 2, deep: false } }

  // ---- buildings and places -------------------------------------------------------------------
  /** Halls show what has been found out in them, everything else its own level. */
  private stageOf(s: Struct) {
    if (s.def?.kind !== 'hall') return s.level
    return hallStage(s.def, this.battle.sides[s.side as Side].done)
  }
  /** Where the guns of a building point before there is anything to shoot at: to the way out of the base, or to the battlefield. */
  private outlook({ side, x, y }: Struct) {
    const { field } = this.battle
    if (side !== 2) return Math.atan2(...field.ahead[side])
    const c = Math.floor(y) * W + Math.floor(x), [fx, fy] = field.at(field.way[c], 0, field.road[c])
    return Math.atan2(fx - x, fy - y)
  }
  private furnish() {
    const { battle, stands } = this, fresh = battle.time < .2
    for (const s of battle.structs) {
      let stand = stands.get(s.id)
      if (!stand) {
        stand = new Stand(this.kit, this.mood, s.side, s.x, s.y, s.id * 2.39 % 9); stand.hp = s.hp; stand.group.rotation.y = -this.turn
        stand.life.aim.value = this.outlook(s) + this.turn; stand.life.burn.value.setRGB(...this.arms.stuffOf(s.side).burn)
        stands.set(s.id, stand); this.scene.add(stand.group)
        for (const heap of [...this.heaps]) if (Math.hypot(heap.mesh.position.x - s.x, heap.mesh.position.z - s.y) < s.r + heap.r * .8) this.sweep(heap)
      }
      if (stand.show(modelOf(s, battle), this.stageOf(s), !fresh, s.side === 2 ? 'neutral' : battle.sides[s.side].race.id, s.kind === 'turret' ? 0 : s.r)) this.shadowsDirty = true
    }
    for (const [id, stand] of stands) if (!battle.structById(id)?.alive) { this.scene.remove(stand.group); stand.dispose(); stands.delete(id); this.shadowsDirty = true }
    battle.contest.sites.forEach((site, k) => { if (this.places[k].show(site.def.id, site.level, !fresh, 'neutral', SOLID)) this.shadowsDirty = true })
  }

  heap(model: string, x: number, y: number, r: number, side: number) {
    if (!this.kit.has(model)) return
    if (this.heaps.length >= HEAPS) this.sweep(this.heaps[0])
    const state = life(TEAM[side].clone().multiplyScalar(.7), TEAM_LIGHT[side].clone()), paint = buildPaint(state, this.mood), mesh = new THREE.Mesh(this.kit.build(model), paint)
    mesh.position.set(x, 0, y); mesh.scale.setScalar(r / HEAP_SIZE); mesh.rotation.y = Math.random() * 6.283; mesh.castShadow = mesh.receiveShadow = true; state.wear.value = 1; state.burn.value.setRGB(...this.arms.stuffOf(side).burn)
    this.scene.add(mesh); this.heaps.push({ mesh, paint, life: state, age: 0, r }); this.shadowsDirty = true
  }
  private sweep(heap: Heap) { this.scene.remove(heap.mesh); heap.paint.dispose(); this.heaps.splice(this.heaps.indexOf(heap), 1); this.shadowsDirty = true }

  // ---- what arms need ---------------------------------------------------------------------------
  jolt(force: number) { this.shake = Math.max(this.shake, force) }
  drop(model: string, x: number, y: number, seconds: number, delay: number, done: () => void) {
    if (!this.kit.has(model) || this.calm) { done(); return }
    const mesh = new THREE.Mesh(this.kit.build(model), this.loose[this.side].paint)
    mesh.rotation.y = Math.random() * 6.3; mesh.visible = false; this.scene.add(mesh); this.drops.push({ mesh, at: this.fx.now + delay, seconds, done, x, y })
  }
  ray(look: ShotLook, side: number, from: readonly [number, number, number], to: readonly [number, number, number], flight: number, ago: number) { this.shots.add(look, side, from, to, this.battle.time - ago, flight) }
  wonder(look: ShotLook, size: number, side: number, from: readonly [number, number, number], to: readonly [number, number, number], seconds: number, arc: number) { this.launch({ at: this.battle.time, flight: seconds, from, to, arc, look, side }, size) }
  private launch(launch: Launch, size = 1) {
    const model = WARHEADS[launch.look]
    if (!model || !this.kit.has(model)) return
    const mesh = new THREE.Mesh(this.kit.build(model), this.loose[launch.side].paint)
    mesh.visible = false; mesh.scale.setScalar(size); this.scene.add(mesh); this.flying.push({ mesh, launch, size })
  }
  /** Where the shots of a building leave it right now. */
  mouth(id: number): readonly [number, number, number] | null {
    const s = this.battle.structById(id), stand = this.stands.get(id)
    if (!s || !stand) return null
    const list = this.kit.muzzles(modelOf(s, this.battle), stand.level)
    if (!list.length) return [s.x, stand.top * .8, s.y]
    const { at, turns } = list[Math.floor(Math.random() * list.length)], size = s.kind === 'core' ? 1 : LEVEL_SIZE[stand.level - 1], [mx, my, mz] = at.map(v => v * size), a = turns ? Math.atan2(s.aimX - s.x, s.aimY - s.y) : stand.group.rotation.y, c = Math.cos(a), n = Math.sin(a)
    return [s.x + mx * c + mz * n, my, s.y + mz * c - mx * n]
  }
  heightOf(id: number) { return this.stands.get(id)?.top ?? 3 }
  barrel(index: number): readonly [number, number, number] {
    const { x, y, def, level, aimX, aimY } = this.battle.contest.sites[index], [first] = this.kit.muzzles(def.id, level)
    if (!first) return [x, this.places[index].top * .8, y]
    const [mx, my, mz] = first.at.map(v => v * LEVEL_SIZE[level - 1]), a = Math.atan2(aimX - x, aimY - y), c = Math.cos(a), n = Math.sin(a)
    return [x + mx * c + mz * n, my, y + mz * c - mx * n]
  }

  // ---- the battle has moved on ----------------------------------------------------------------
  /** Call after every step of the simulation. */
  stepped() {
    const { battle } = this, crowded = battle.fx.length > 90 ? .5 : 1
    for (const event of battle.fx) {
      const { k, n } = event
      if (k === 'die') this.army.fall(event, battle.time)
      else if (k === 'squad') { const stand = this.stands.get(n); if (stand) stand.life.kick.value = 1 }
      else if (k === 'gift' || k === 'gate' || k === 'siteup') this.places[n].life.kick.value = 1
      else if (k === 'omen') this.weather.event(event)
      this.arms.event(event, crowded)
    }
    battle.fx.length = 0
  }
  /** Call once after the steps that belong to one frame. */
  settle() {
    this.furnish(); this.arrange(STEP); this.shots.sync(this.battle)
    const { landings, launches } = this.shots
    if (landings.length) { this.landings.push(...landings); landings.length = 0 }
    for (const launch of launches) this.launch(launch)
    launches.length = 0
  }

  /** Puts everybody where they are now and shows them the way the camera sees them. */
  private arrange(seconds: number) {
    const { army, bodies, battle } = this
    this.stale = 0; army.lookout = this.lookout; bodies.sync(battle, seconds, army.lookout, army.fallen); army.sync(battle, seconds, bodies.solid)
  }

  // ---- every frame ------------------------------------------------------------------------
  /** `dt` is how much time passes on the battlefield, `real` how long the last frame took; `mix` runs from 0 to 1 between the last two steps. */
  frame(dt: number, real: number, mix: number) {
    const { fx, vfx, battle, arms, scene, pilot, army } = this, step = Math.min(dt, .1), sim = battle.time - (1 - mix) * STEP, before = this.eye
    this.shake = Math.max(0, this.shake - step * 1.7)
    const jolt = this.calm ? 0 : this.shake * this.shake * .8 * this.quality.shake, jx = Math.sin(fx.now * 71) * jolt, jy = Math.cos(fx.now * 57) * jolt
    const eye = this.eye = pilot.update(Math.min(real, .1), this.flat, this.width / this.height, mix)
    this.aside = eye ? this.aside + (Number(!pilot.flight) - this.aside) * (1 - Math.exp(-real * 3)) : 1
    if (eye) this.soar(eye, jx, jy); else if (before) this.alight()
    if (pilot.deep ? pilot.low < .62 : true) army.tilt = pilot.deep ? LOW : TILT; else if (pilot.low > .78) army.tilt = TILT
    this.mix = mix
    // The camera moves on while the armies stand still.
    this.stale += real
    if ((eye || before) && this.stale > .1) this.arrange(0)
    const camera = vfx.camera = eye ? this.drone : this.camera, px = 1 / (eye ? this.focal : this.scale) / this.ratio
    fx.update(step, 1 / px)
    const { now } = fx
    this.ground.tick(now); army.blend(mix); this.bodies.frame(sim, mix); this.shots.frame(sim, px, this.grade > 2 ? 0 : 1)
    if (this.landings.length) {
      const later: Landing[] = []
      for (const landing of this.landings) if (landing.at <= sim) arms.landing(landing); else later.push(landing)
      this.landings = later
    }
    arms.update(step)
    // Orders can be given while the battle stands still, and nobody should have to wait for the building until it goes on.
    this.enliven(now, step, step || Math.min(real, .1))
    this.fly(now, sim, step)
    this.lower(now, sim, step)
    this.mark()
    this.signs.flush(now, px * this.ratio, this.right)
    for (const { life } of this.loose) life.time.value = now
    const { weather, ground: { land } } = this
    weather.frame(step, px, eye ? this.drone.position.y : null, this.calm, fx, this.grade > 2)
    this.sun.intensity = land.sunPower * weather.sun; this.sun.color.copy(weather.tone); this.ground.blaze(weather.blaze); this.day.intensity = land.dayPower * weather.day

    if (camera instanceof THREE.OrthographicCamera) {
      const halfW = this.width / 2 / this.scale, halfH = this.height / 2 / this.scale
      camera.left = this.cx - halfW + jx; camera.right = this.cx + halfW + jx; camera.top = this.cy + halfH + jy; camera.bottom = this.cy - halfH + jy
      camera.updateProjectionMatrix()
    }
    // Shadows only change when something is built, and even then a few times a second is enough.
    this.shadowAge += real
    if (this.shadowsDirty && this.shadowAge > .2) { this.renderer.shadowMap.needsUpdate = true; this.shadowAge = 0; this.shadowsDirty = [...this.stands.values(), ...this.places].some(stand => stand.rising) }
    this.onFrame?.(dt, real)
    vfx.update(step)
    this.ground.scars.flush(this.renderer, now)
    this.renderer.render(scene, camera)
    this.drawn = { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }
    if (this.grade < 2 && this.quality.glow > 0) {
      this.shots.shine(true, px * 2); this.bloom.draw(this.renderer, scene, camera, (this.calm ? .5 : GLOW) * this.quality.glow); this.shots.shine(false, px)
    }
    this.relax(real)
  }
  /** Gives way when the machine cannot keep up: the land turns into a picture of itself, then the glow goes, then smoke and sharpness, never soldiers. */
  private relax(real: number) {
    this.toil = this.toil * .97 + (performance.now() - Number(document.timeline.currentTime)) / 1000; this.span = this.span * .97 + real
    if (!this.quality.auto) return
    // One long frame is a hiccup, two in a row are the machine.
    if (real > .5 && !this.hung) { this.hung = true; return }
    this.hung = real > .5
    this.slow = Math.max(0, this.slow + (real > .024 ? Math.min(6, real / .024) : -.6))
    if (this.slow < 80) return
    this.slow = 0; this.grade = Math.min(4, this.grade + (real > .1 ? 2 : 1)); this.ground.simplify()
    this.fx.richness = this.vfx.richness = [1, .9, .75, .5, .35][this.grade] * this.quality.dust
    // Sharpness is the graphics card's business. Where the page is at work most of the time, as on a phone with thousands of
    // troops at three times the speed, a blurred picture would not come any sooner.
    if (this.toil > this.span * .6) return
    const ratio = Math.max(.75, Math.min(this.ratio, [2, 1.75, 1.5, 1.1, .8][this.grade] * Math.min(1, window.devicePixelRatio || 1)))
    this.sharpen(ratio)
  }
  private enliven(now: number, step: number, rise: number) {
    const { battle, calm } = this
    for (const [id, stand] of this.stands) {
      const s = battle.structById(id)
      if (!s) continue
      if (s.hp < stand.hp - s.max * .002) stand.hit = 1
      stand.hp = s.hp
      const share = s.hp / s.max, worn = Math.max(0, 1 - share)
      if (s.firedAt !== stand.firedAt) { stand.firedAt = s.firedAt; stand.life.kick.value = 1 }
      stand.update(now, step, rise, s.side, worn * .95, calm)
      if (battle.time - s.firedAt < 4) stand.aim(Math.atan2(s.aimX - s.x, s.aimY - s.y), step)
      if (worn > .2 && step) this.arms.ail(s, worn, step)
      if (s.project && step && Math.random() < step * 8) this.fx.motes(s.x, s.y, s.r * .8, 1, TEAM_RGB[s.side], .6, 1.3)
    }
    this.places.forEach((stand, k) => {
      const { owner, def, x, y, aimX, aimY } = battle.contest.sites[k]
      stand.update(now, step, rise, owner, 0, calm)
      if (def.id === 'skygun' && (aimX !== x || aimY !== y)) stand.aim(Math.atan2(aimX - x, aimY - y), step)
    })
    for (const heap of this.heaps) {
      if (heap.age > SMOULDER) continue
      const { x, z } = heap.mesh.position, hot = Math.max(0, 1 - (heap.age += step) / SMOULDER)
      heap.life.time.value = calm ? 0 : now; heap.life.wear.value = .56 + .44 * hot
      if (step && Math.random() < step * hot * 2.6) this.fx.smoke(x + (Math.random() - .5) * heap.r, .5, z + (Math.random() - .5) * heap.r, 1, SMOKE, .5, 2.4, 1.3)
    }
  }
  /** Warheads on their way and pods that fall from orbit. */
  private fly(now: number, sim: number, step: number) {
    const { fx, vfx } = this
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const { mesh, size, launch: { at, flight, from, to, arc, look } } = this.flying[i], t = (sim - at) / flight
      if (t >= 1) { this.scene.remove(mesh); this.flying.splice(i, 1); continue }
      if (t < 0) continue
      const place = (k: number, out: THREE.Vector3) => out.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + arc * k * (1 - k), from[2] + (to[2] - from[2]) * k)
      mesh.visible = true; place(t, mesh.position)
      // A model's front looks along +z, and that is the side `lookAt` turns to the target.
      if (look === 'nova' || look === 'starfall') mesh.lookAt(place(Math.min(1, t + .02), new THREE.Vector3())); else mesh.rotation.set(now * 2.2 / size, now * 1.3 / size, 0)
      const { x, y, z } = mesh.position, [glow, spark] = WAKE[look] ?? [WHITE, WHITE]
      if (look === 'nova') { vfx.flames(x, y, z, 'fire', step * 40, .7); fx.smoke(x, y, z, step * 46, [.6, .58, .66], .4, 1.7, 1.5) }
      else {
        // The great ones come up out of nothing and are gone in one flash.
        if (size > 1) mesh.scale.setScalar(size * Math.min(1, t * 5) * (t > .94 ? 1 + (t - .94) * 9 : 1))
        fx.glow(x, y, z, step * 30, glow, .8 * size, 1.5 * size ** .8, .6); fx.shards(x, y, z, step * 24, spark, 1.6 * size, .22 * size ** .6, .8)
        if (look === 'starfall') { vfx.flames(x, y, z, 'star', step * 34, .8 * size ** .7); fx.smoke(x, y, z, step * 30, [.4, .34, .5], .4 * size, 1.6 * size ** .7, 1.6) }
        if (look === 'singularity') fx.smoke(x, y, z, step * 34, SMOKE, .5 * size, 1.6 * size ** .7, 1.2)
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i], { mesh, at, seconds, x, y } = drop, t = (now - at) / seconds
      if (t < 0) continue
      mesh.visible = true
      if (t < 1) { const high = 34 * (1 - t); mesh.position.set(x - high * .22, high, y - high * .16); fx.glow(mesh.position.x, high + 1, mesh.position.z, step * 60, [1, .7, .35], .8, 1.5, .35); continue }
      if (drop.done) { drop.done(); drop.done = null; mesh.position.set(x, 0, y) }
      // What came down stays for a while and then sinks into the dust.
      const rest = now - at - seconds - 6
      if (rest > 0) mesh.position.y = -rest * 1.2
      if (rest > 2) { this.scene.remove(mesh); this.drops.splice(i, 1) }
    }
  }
  /** Supply capsules: they brake on their way down, stand there with a light over them and wait for somebody to open them. */
  private lower(now: number, sim: number, step: number) {
    const { battle: { sky: { pods } }, capsules, fx, vfx, scene } = this
    if (!pods.length && !capsules.size) return
    for (const [id, mesh] of capsules) if (pods.every(pod => pod.id !== id)) { scene.remove(mesh); capsules.delete(id); this.shadowsDirty = true }
    for (const { id, x, y, at } of pods) {
      let mesh = capsules.get(id)
      if (!mesh) { mesh = new THREE.Mesh(this.kit.build('capsule'), this.loose[2].paint); mesh.visible = false; mesh.rotation.y = id * 2.4; mesh.scale.setScalar(1.7); mesh.receiveShadow = true; scene.add(mesh); capsules.set(id, mesh) }
      const left = (at - sim) / LOWERING
      if (left > 1) continue
      mesh.visible = true
      if (left > 0) {
        const high = LANE * left ** 1.7, px = x - high * .2, py = y - high * .14
        mesh.position.set(px, high, py)
        if (left < .75 && step) { vfx.flames(px, high - .2, py, 'fire', step * 60, .8); fx.smoke(px, high, py, step * 26, SMOKE, .5, 1.6, 1.1); if (high < 5) vfx.puff(x, y, step * 50, 1.5) }
        continue
      }
      if (!mesh.castShadow) { mesh.position.set(x, 0, y); mesh.castShadow = true; this.shadowsDirty = true; vfx.puff(x, y, 14, 1.7); fx.mark('ring', x, y, 5, AMBER, .5); this.ground.scars.add('soot', x, y, 1.9, SMOKE, .7) }
      if (!step) continue
      fx.motes(x, y, 1, step * 7, AMBER, .5, 1.3)
      if (Math.floor(now) !== Math.floor(now - step)) fx.column(x, y, .8, 11, AMBER, 1.7)
    }
  }
  /** Circles on the ground and bars over the buildings. */
  private mark() {
    const { battle, signs, hint, side, pilot } = this
    if (this.clean) { this.ghost.mesh.visible = false; return }
    for (const site of battle.contest.sites) {
      const by = site.by >= 0 ? OUTLINE[site.by] : WHITE
      signs.ring(SITE, site.x, site.y, RING, OUTLINE[site.owner], site.owner === 2 ? 0 : 1, [site.progress, by[0], by[1], by[2]])
    }
    for (const { x, y, at, by, progress } of battle.sky.pods) if (battle.time > at) { const tone = by >= 0 ? OUTLINE[by] : WHITE; signs.ring(SITE, x, y, OPENING, AMBER, 0, [progress, tone[0], tone[1], tone[2]]); if (progress > 0) signs.bar(x, 3.6, y, progress, tone, 0, 4.4, 1.1); signs.arrow(x, 5 + Math.sin(this.fx.now * 4) * .25, y, [1, .8, .3], 1.7) }
    const { r, left } = battle.shield
    if (left > .02) for (const { side: who, core } of battle.sides) signs.ring(SHIELD, core.x, core.y, r, OUTLINE[who], 1, [left, Math.max(0, Math.min(1, ((who ? battle.front : 1 - battle.front) - .56) / .16)), 0, 0])
    if (hint.zone) { const { core } = battle.sides[side]; signs.ring(ZONE, core.x, core.y, zoneOf(battle, side), OUTLINE[side]) }
    if (pilot.following) {
      const { crowd } = battle, i = pilot.star, m = this.mix, x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * m, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * m, { r, armor } = UNITS[crowd.type[i]]
      signs.ring(CHOSEN, x, y, r + .7, [1, .95, .7]); signs.arrow(x, r * 2.1 + 1.7 + (armor === 'air' ? FLY - .4 : 0) + Math.sin(this.fx.now * 4) * .14, y, [1, .85, .32], 1)
    }
    if (hint.reach) signs.ring(REACH, hint.reach.x, hint.reach.y, hint.reach.r, WHITE)
    if (hint.chosen) signs.ring(CHOSEN, hint.chosen.x, hint.chosen.y, hint.chosen.r, [1, .95, .7])
    if (hint.aim) signs.ring(AIM, hint.aim.x, hint.aim.y, hint.aim.r, AMBER)
    const { ghost } = this, wish = hint.ghost
    ghost.mesh.visible = !!wish
    if (wish) {
      if (ghost.id !== wish.def.id) { ghost.id = wish.def.id; ghost.mesh.geometry = this.kit.build(founded(wish.def.id, 1, battle.sides[side].race.id, wish.def.r)) }
      ghost.mesh.position.set(wish.x, 0, wish.y); ghost.mesh.rotation.y = -this.turn; ghost.life.team.value.set(wish.ok ? '#4fd08a' : '#ff4a3a')
      signs.ring(FOOT, wish.x, wish.y, wish.def.r + .5, wish.ok ? GOOD : BAD)
    }
    // Nobody reads bars on a flight.
    if (!pilot.flight) for (const [id, stand] of this.stands) {
      const s = battle.structById(id)
      if (!s) continue
      if (s.special) signs.ring(DUTY, s.x, s.y, s.r + RIM + .25, AMBER)
      const share = Math.max(0, s.hp / s.max), core = s.kind === 'core', hurt = share < .985, turret = s.kind === 'turret', pips = core || turret || s.def?.kind === 'hall' ? 0 : s.level
      if (!core && !hurt && pips < 2) continue
      const metre = this.metreAt(s.x, s.y, stand.top)
      // From low down the far end of the field is a thumb wide; a bar there would only be in the way.
      if (metre < (this.eye ? 7 : 2.4)) continue
      const tone: Hue = share < .3 ? [1, .3, .2] : share < .65 ? [1, .74, .25] : OUTLINE[s.side], thin = (core ? 13 : 9) / metre
      let wide = (core ? 7 : turret ? 1.9 : 3) * Math.max(1, 9.5 / metre), tall = Math.max(core ? 1.5 : turret ? .7 : 1, thin)
      // Close to the drone a bar stays as small as it is anywhere else on the screen.
      if (this.eye) { wide = Math.min(wide, (core ? 130 : turret ? 36 : 56) / metre); tall = thin }
      signs.bar(s.x, stand.top + (core ? 1.6 : .9), s.y, core || hurt ? share : -1, tone, pips, wide, tall)
    }
  }
  /** Whatever is shown on screen, for tests and measurements. */
  get state() { return { ...this.drawn, shots: this.shots.live, grade: this.grade, ratio: this.ratio, vfx: this.vfx.state } }
  dispose() {
    for (const stand of [...this.stands.values(), ...this.places]) stand.dispose()
    this.loose.forEach(({ paint }) => paint.dispose()); this.heaps.forEach(({ paint }) => paint.dispose()); this.ghost.paint.dispose()
    this.weather.dispose(); this.army.dispose(); this.bodies.dispose(); this.shots.dispose(); this.signs.dispose(); this.fx.dispose(); this.vfx.dispose(); this.ground.dispose(); this.kit.dispose(); this.bloom.dispose()
    this.sun.shadow.dispose(); this.renderer.dispose()
  }
}
