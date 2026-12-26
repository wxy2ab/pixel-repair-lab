// The battle on screen. Everything that is drawn hangs together here: the land, the buildings, the armies, the fire and the light,
// and the camera that looks at them. The page tells it when a step of the battle is done and when to draw a frame.
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { HEIGHT, RADIUS, UNITS } from '../content'
import { FRONT, LIVING, MUSTER } from '../crowd'
import type { Spot } from '../missions/kit'
import type { Battle } from '../engine'
import { CHIEF, CLOSE_TILT, distance, gaze, Pilot, position, TILT, type Eye, type View } from '../lens'
import { H, W } from '../maps'
import { RING } from '../sites'
import { zoneOf } from '../placement'
import { cardless } from '../quality'
import type { BuildDef, RaceId, Side } from '../types'
import { Arms } from './arms'
import { Bodies } from './bodies'
import { unhurried } from './breath'
import { Contact } from './contact'
import { Far, gatework } from './far'
import { Kit, libraryOf, lookOf } from './kit'
import { Ground } from './land'
import { LEAST, Pace } from './pace'
import { colorOf } from './shade'
import { dyed, painted, wardrobe, Worn, type Regalia } from './regalia'
import { stand, Solids } from './solid'
import { pack, SMOKE, GLOW, FIRE, type Rgb } from './sparks'
import { Sparks } from './sparks'
import { Spots } from './spots'
import { Stage, type Quality } from './stage'
import { Tracks } from './tracks'
import { AIM, CHOSEN, DUTY, FOOT, GATE, HOME, REACH, SITE, SUNBEAM, Traces, ZONE } from './traces'
import { Troops } from './troops'
import { Veils } from './veils'
import { Weather } from './weather'
import { RIM, Works } from './works'
import { plinths } from '../../star-claw/plinth'
import { hyp, hyp3 } from '../vec'

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Circle { x: number; y: number; r: number }
/** What the page wants to have shown on the ground: where one may build, what is about to be built, chosen or aimed at. */
export interface Hint { zone?: boolean; ghost?: { def: BuildDef; x: number; y: number; ok: boolean } | null; aim?: Circle | null; chosen?: Circle | null; reach?: Circle | null; /** Kinds of enemies to point out. */ marked?: ReadonlySet<number> | null }
/** What the player wears of what he has earned, and whether the others are only a picture of old orders, as in the last watch of all. */
export interface Dress { regalia?: Regalia; projected?: boolean }
export interface Colors { teams: readonly [string, string, string]; tones: readonly [string, string, string] }
/** The player's side is blue and the other one red, whichever race they are; nobody's things are gold. */
export const COLORS: Colors = { teams: ['#2f8fff', '#ff4a2a', '#e0b13a'], tones: ['#8fd8ff', '#ffb070', '#ffe9a0'] }
const WHITE: Rgb = [1.2, 1.2, 1.2], AMBER: Rgb = [1.5, 1.05, .3], CREAM: Rgb = [1.3, 1.2, .8], GOOD: Rgb = [.3, 1.4, .6], BAD: Rgb = [1.7, .3, .2]
/** Seconds a capsule with supplies takes to come down, and from how high. */
const LOWERING = 1.6, LANE = 38
/** The star gate that is charged in a hold battle: how far it reaches around the core, and its light. */
const GATE_REACH = 11.5, STARLIGHT: Rgb = [.55, 1.05, 1.7]
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t
const eyeAt = new Vector3(), lookAt = new Vector3(), probe = new Vector3(), hit = new Vector3()

export class BattleView {
  readonly pilot: Pilot; hint: Hint = {}
  /** Goes up whenever the camera has moved. */
  revision = 0
  tall = false; turn = 0
  /** Pixels one metre covers in the middle of the picture. */
  metre = 8
  calm = false
  /** The last watch of all has been handed over: the great gate in the east stands open from now on. */
  finished = false
  /** Whose lamps on the great gate burn; null as long as nobody has said. */
  lamps: ReadonlySet<RaceId> | null = null
  private sparks!: Sparks; private traces!: Traces; private bodies!: Bodies; private troops!: Troops; private works!: Works; private arms!: Arms; private ground!: Ground; private weather!: Weather; private far!: Far; private loose!: Solids; private still!: Solids; private contact!: Contact; private tracks!: Tracks
  private width = 1; private height = 1; private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  /** Where the commander sees the whole field from: the spot he looks at, and how many metres lie between the edges of the picture there. */
  private readonly whole = { x: W / 2, y: H / 2, span: 150 }
  private zoom = 1; private cx = W / 2; private cy = H / 2; private moved = false
  /** How often somebody has moved it by hand. */
  hands = 0
  private readonly sight = new Matrix(); private readonly back = new Matrix()
  private shake = 0; private slow = 0; private now = 0
  private eye: Eye; private readonly pace = new Pace(cardless() ? LEAST : 0)
  private readonly tones: Rgb[]
  // ---- what only tasks and rewards bring
  private readonly projected: boolean; private veils!: Veils; private spots!: Spots; private worn: Worn | null = null; private listed = false

  /** Takes most of a second, in small steps between which the page goes on living. As soon as `gone` says yes nobody waits for the picture any more: whatever is there of it is thrown away, and it ends with an Error('gone'). */
  static async open(canvas: HTMLCanvasElement, battle: Battle, side: Side, quality: Quality, calm = false, colors = COLORS, dress: Dress = {}, gone?: () => boolean) {
    const stage = new Stage(canvas, quality), races = [...new Set([...battle.sides.map(s => s.race.id), ...battle.config.endless ?? []])]
    try { const kit = new Kit([...await Promise.all((['neutral', ...races] as const).map(libraryOf)), ...plinths()], wardrobe(dress.regalia)), view = new BattleView(stage, kit, battle, side, calm, colors, dress); await unhurried(view.build(dress), gone); return view } catch (error) { stage.dispose(); throw error }
  }
  private constructor(readonly stage: Stage, private readonly kit: Kit, readonly battle: Battle, private readonly side: Side, calm: boolean, { teams, tones }: Colors, { regalia, projected }: Dress) {
    const { light } = stage
    // Side 0 is the player's: blue.
    for (let k = 0; k < 3; k++) { const own = k === 2 ? 2 : side ? 1 - k : k; light.side(k, teams[own], tones[own]) }
    this.tones = [0, 1, 2].map(k => [light.tones[k * 3] * 1.5, light.tones[k * 3 + 1] * 1.5, light.tones[k * 3 + 2] * 1.5])
    // Paint of the player's own only reaches the lights on bodies and buildings: rings, shots and bars keep the colour of the side.
    if (regalia?.paint) { light.side(side, teams[0], painted(tones[0], regalia.paint, tones[1])); light.dye(side, dyed(regalia.paint, teams[1])) }
    this.calm = calm; this.projected = !!projected; this.pilot = new Pilot(battle, side); this.pilot.calm = calm; this.eye = this.flat
  }
  /** Everything there is to see, one thing after the other. */
  private *build({ regalia, projected }: Dress): Generator<Promise<void> | void> {
    const { stage, kit, battle, side, calm } = this, { scene, light, quality } = stage, cast = (meshes: readonly import('@babylonjs/core/Meshes/mesh').Mesh[], depth: import('@babylonjs/core/Materials/material').Material | null) => stage.casts(meshes, depth)
    this.still = new Solids(scene, light, kit, cast); this.loose = new Solids(scene, light, kit, cast)
    this.ground = new Ground(scene, light, battle.field); yield* this.ground.fill(kit, this.still, 3, battle.config.sky); yield* stage.announce()
    stage.grade(battle.field.theme, battle.config.sky); this.weather = new Weather(scene, light, battle); yield; this.far = new Far(scene, light, battle.field, this.ground.land, calm, yield* gatework()); yield* stage.announce()
    this.sparks = new Sparks(scene, light); this.traces = new Traces(scene, light); this.bodies = new Bodies(scene, light); yield* stage.announce()
    const there = new Set<string>(['neutral', battle.sides[0].race.id, battle.sides[1].race.id, ...battle.config.endless ?? []])
    this.troops = new Troops(scene, light, battle, UNITS.flatMap((u, k) => there.has(u.race) ? [k] : []), quality > 0, projected ? 1 - side : -1); yield* this.troops.fill(); if (this.troops.depth) stage.casts(this.troops.meshes, this.troops.depth)
    yield* stage.announce()
    this.works = new Works(battle, kit, this.loose); yield* this.works.fill(); this.contact = new Contact(scene, light); this.works.onGround = (x, y, r, share) => { if (this.near(x, y)) this.contact.around(x, y, r, share) }
    this.tracks = new Tracks(scene, light, battle.field, colorOf(this.ground.land.dust), [battle.sides[0].race.id, battle.sides[1].race.id], 3); yield
    this.arms = new Arms(battle, { light, sparks: this.sparks, traces: this.traces, bodies: this.bodies, troops: this.troops, works: this.works, solids: this.loose,
      scar: (kind, x, y, r, strength, turn, narrow) => this.ground.scars.add(kind, x, y, r, strength, turn, narrow),
      jolt: (force, x, y) => { this.shake = Math.min(1.6, this.shake + force * this.felt(x, y)); if (!this.calm) this.ground.crumble(force, x, y) }, near: (x, y) => this.near(x, y), linger: seconds => { if (!this.calm) this.slow = seconds }, sweep: (who, x, y) => who === side && !!this.worn?.sweep(x, y, this.now) }, this.tones)
    this.arms.dirt = this.ground.dirt; this.arms.calm = calm; if (projected) this.arms.projected = 1 - side; yield
    this.veils = new Veils(scene, light); this.spots = new Spots(scene, light); this.worn = regalia?.banner || regalia?.halo || regalia?.lamp || regalia?.sweep ? new Worn(scene, light, battle, side, regalia) : null; yield* stage.announce()
    // Whoever is on the way already asks for directions in the first step. They depend on nothing but the land, and each of them takes a while to work out: so that is done here, one after the other.
    const { crowd, field, contest, fight } = battle, asked = new Map<string, () => unknown>()
    for (let i = 0; i < crowd.top; i++) {
      const own = crowd.side[i], lane = crowd.lane[i], front = crowd.duty[i] === FRONT, back = front && !!fight.homeward[i], muster = crowd.duty[i] === MUSTER, goal = muster ? contest.goalOf(crowd.crew[i]) : back ? -1 : crowd.post[i]; if (crowd.alive[i] !== LIVING || own > 1) continue
      if (front && !back) asked.set(`lane ${own} ${lane}`, () => field.lane(own, lane)); else if (goal >= 0) asked.set('site ' + goal, () => field.site(goal))
      if (muster || back) asked.set(`rally ${own} ${goal}`, () => field.rally(own, goal))
    }
    for (const work of asked.values()) { work(); yield }
    yield* stage.settled(); battle.drawing = true
  }

  // ---- camera ----------------------------------------------------------------------------------
  resize(width: number, height: number, insets: Insets) {
    this.width = Math.max(1, width); this.height = Math.max(1, height); this.insets = insets
    this.rescale()
    const free = [width - insets.left - insets.right, height - insets.top - insets.bottom], tall = this.tall = free[0] < free[1] * .95 || width < 620 && width < height * .8
    // On a tall screen the field stands upright with the player's own core at the bottom. A short phone counts as well, though its bars leave no more than a square: sheets need the width there.
    this.turn = tall ? this.side ? -Math.PI / 2 : Math.PI / 2 : 0
    this.fit()
    if (!this.moved && this.width > 50) {
      const { cores } = this.battle.field, [x, y] = cores[this.side], [ox, oy] = cores[1 - this.side], base = this.height / this.whole.span
      this.zoom = 1; this.cx = this.whole.x; this.cy = this.whole.y
      // Where everybody would be too small to make out, it shows the own half first. Roads may lead round both sides, so it looks towards the other core and not along one of them.
      if (base < 4) { this.zoom = Math.min(this.closest, 5.4 / base); this.cx = x + (ox - x) * .21; this.cy = y + (oy - y) * .21 }
    }
    this.fence(); this.revision++
  }
  /** Sharpness and sparks for the quality the player has chosen, less what the machine cannot keep up with. */
  private rescale() {
    const { stage: { engine, quality }, pace: { down } } = this, ratio = Math.min(window.devicePixelRatio || 1, [1, 1, 1.5, 2][quality]) * [1, .88, .75, .62][down]
    engine.setHardwareScalingLevel(1 / ratio); engine.setSize(Math.round(this.width * ratio), Math.round(this.height * ratio))
    this.sparks.rich = [.45, .7, 1, 1.25][quality] * .75 ** down; this.troops.sharpness = ratio
  }
  /** Finds the spot and the distance from which the whole field just fits into the part of the screen that is free. */
  private fit() {
    const { width, height, insets, turn, whole } = this, fx = (width - insets.left - insets.right) / width, fy = (height - insets.top - insets.bottom) / height, t = Math.tan(CHIEF / 2), aspect = width / height, c = Math.cos(turn), s = Math.sin(turn)
    const [gx, gh, gy] = gaze({ pitch: TILT, yaw: turn }), ux = s * Math.sin(TILT), uh = Math.cos(TILT), uy = -c * Math.sin(TILT)
    let x = W / 2, y = H / 2, d = 220
    for (let n = 0; n < 24; n++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9
      for (const [px, py] of [[-1, 1], [W + 1, 1], [W + 1, H + 2], [-1, H + 2]]) for (const high of [0, py < 9 === (c > .5) ? 5 : 0]) {
        const dx = px - x + gx * d, dh = high + gh * d, dy = py - y + gy * d, w = dx * gx + dh * gh + dy * gy, u = (dx * c + dy * s) / (w * t * aspect), v = (dx * ux + dh * uh + dy * uy) / (w * t)
        x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v)
      }
      const k = Math.max((x1 - x0) / 2 / fx, (y1 - y0) / 2 / fy), right = (x0 + x1) / 2 * t * aspect * d, on = (y0 + y1) / 2 * t * d / Math.sin(TILT)
      x += c * right + s * on; y += s * right - c * on; d *= 1 + (k - 1) * .8
    }
    whole.x = x; whole.y = y; whole.span = 2 * d * t
  }
  private get closest() { return Math.max(2.5, this.whole.span / 13) }
  /** Nobody gets lost beyond the edge of the land. */
  private fence() {
    const { whole, zoom } = this, k = 1 - 1 / zoom, spare = zoom > 1.02 ? 3 : 0
    this.cx = clamp(this.cx, whole.x - (whole.x + spare) * k, whole.x + (W - whole.x + spare) * k); this.cy = clamp(this.cy, whole.y - (whole.y + spare) * k, whole.y + (H - whole.y + spare) * k)
  }
  /** What the commander sees. He comes lower the closer he gets. */
  private get flat(): Eye {
    const t = Math.log(this.zoom) / Math.log(this.closest), s = t * t * (3 - 2 * t)
    return { x: this.cx, y: this.cy, high: mix(0, 1, s), span: this.whole.span / this.zoom, pitch: mix(TILT, CLOSE_TILT, s), yaw: this.turn, roll: 0, fov: CHIEF }
  }
  private aim(eye: Eye, jx: number, jy: number) {
    const { stage, width, height, insets } = this, [x, high, y] = position(eye), c = Math.cos(eye.yaw), s = Math.sin(eye.yaw), k = this.aside
    // Not below the ground, however hard it is shaken.
    eyeAt.set(x + c * jx, Math.max(.7, high + jy), y + s * jx); lookAt.set(eye.x + c * jx, eye.high + jy, eye.y + s * jx)
    stage.look(eyeAt, lookAt, eye.roll)
    stage.lens(eye.fov, width / height, (insets.left - insets.right) / width * k, (insets.bottom - insets.top) / height * k)
    stage.camera.getViewMatrix(true).multiplyToRef(stage.camera.getProjectionMatrix(), this.sight); this.sight.invertToRef(this.back)
    this.metre = height / 2 / Math.tan(eye.fov / 2) / Math.max(1, distance(eye)); this.eye = eye
  }
  /** On a flight the picture fills the whole screen, panels or not; also when somebody has put them away (`bare`). */
  private aside = 1; bare = false
  zoomBy(factor: number, atX?: number, atY?: number) { if (this.pilot.deep) this.pilot.zoom(factor); else this.zoomTo(this.zoom * factor, atX, atY) }
  zoomTo(zoom: number, atX = this.width / 2, atY = this.height / 2) {
    this.moved = true; this.hands++
    const before = this.under(atX, atY); this.zoom = clamp(zoom, 1, this.closest); this.aim(this.flat, 0, 0)
    // The spot under the pointer stays there.
    const after = this.under(atX, atY); this.cx += before[0] - after[0]; this.cy += before[1] - after[1]; this.fence(); this.aim(this.flat, 0, 0); this.revision++
  }
  /** The whole field at once, however small everybody gets: for whoever only watches. */
  showAll() { this.moved = true; this.hands++; this.zoom = 1; this.fence(); this.revision++ }
  get zoomed() { return this.zoom }
  /** Size of the picture on the page. */
  get size(): readonly [number, number] { return [this.width, this.height] }
  pan(dx: number, dy: number) {
    this.hands++
    if (this.pilot.deep) this.pilot.drag(dx / this.height, dy / this.height, this.flat); else this.shift(dx, dy)
  }
  private shift(dx: number, dy: number) {
    this.moved = true
    const { pitch } = this.flat, right = -dx / this.metre, on = dy / this.metre / Math.sin(pitch), c = Math.cos(this.turn), s = Math.sin(this.turn)
    this.cx += c * right + s * on; this.cy += s * right - c * on; this.fence(); this.aim(this.flat, 0, 0); this.revision++
  }
  lookAt(x: number, y: number, zoom = this.zoom) { if (this.pilot.deep) { this.pilot.visit(x, y, this.flat); return } this.moved = true; this.hands++; this.zoom = clamp(zoom, 1, this.closest); this.cx = x; this.cy = y; this.fence(); this.aim(this.flat, 0, 0); this.revision++ }
  /** Draws back and moves over, just as far as it takes to have all these spots in the free part of the picture. If they are there already, nothing moves. `low`: pixels below a spot in which something else lies over the picture. */
  embrace(spots: readonly { x: number; y: number; low?: number }[], over = 0, under = 0) {
    if (this.pilot.away || !spots.length || this.width < 50) return
    const { insets, width, height } = this, rim = 34, left = insets.left + rim, right = width - insets.right - rim, top = insets.top + over + rim, bottom = height - insets.bottom - under - rim
    this.aim(this.flat, 0, 0)
    for (let n = 0; n < 40; n++) {
      const at = spots.map(({ x, y }) => this.project(x, y)), xs = at.map(([x]) => x), ys = at.map(([, y]) => y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys.map((y, k) => y + (spots[k].low ?? 0)))
      if (x0 >= left && x1 <= right && y0 >= top && y1 <= bottom) return
      if (x1 - x0 > right - left || y1 - y0 > bottom - top) { if (this.zoom <= 1) return; this.moved = true; this.zoom = Math.max(1, this.zoom * .93) }
      const dx = x0 < left ? left - x0 : x1 > right ? right - x1 : 0, dy = y0 < top ? top - y0 : y1 > bottom ? bottom - y1 : 0, before = [this.cx, this.cy]
      if (dx || dy) this.shift(dx, dy); else this.aim(this.flat, 0, 0)
      // At the edge of the land it cannot move over any further, so it draws back.
      if (Math.hypot(this.cx - before[0], this.cy - before[1]) < .02) { if (this.zoom <= 1) return; this.moved = true; this.zoom = Math.max(1, this.zoom * .93); this.fence(); this.aim(this.flat, 0, 0) }
      this.revision++
    }
  }
  swing(turn: number, tip: number) { this.pilot.swing(turn, tip, this.flat) }
  look(view: View) { this.pilot.choose(view, this.flat) }
  glimpse(to: Partial<Eye>, seconds: number) { this.pilot.glimpse(to, seconds, this.flat) }
  survey() { this.pilot.launch(this.flat) }
  land() { this.pilot.land(this.flat) }
  /** Screen position of a point in CSS pixels. */
  project(x: number, y: number, high = 0): [number, number] {
    const { m } = this.sight, w = x * m[3] + high * m[7] + y * m[11] + m[15], u = x * m[0] + high * m[4] + y * m[8] + m[12], v = x * m[1] + high * m[5] + y * m[9] + m[13]
    // What lies behind the camera is far out to its side.
    if (w < .3) return [this.width / 2 + u * 9999, this.height + 9999]
    return [this.width / 2 * (1 + u / w), this.height / 2 * (1 - v / w)]
  }
  /** The ground under a point of the screen. */
  unproject(sx: number, sy: number): [number, number] { return this.under(sx, sy) }
  private under(sx: number, sy: number): [number, number] {
    probe.set(sx / this.width * 2 - 1, 1 - sy / this.height * 2, .5); Vector3.TransformCoordinatesToRef(probe, this.back, hit)
    const from = this.stage.camera.position, dx = hit.x - from.x, dh = hit.y - from.y, dy = hit.z - from.z, flat = hyp(dx, dy) || 1e-6
    // Whoever points at the sky means the land below it, far away.
    const far = dh < 0 ? Math.min(330, from.y / -dh * flat) : 330
    return [from.x + dx / flat * far, from.z + dy / flat * far]
  }
  /** The spot of the ground that a point so high above another one hides. */
  behind(x: number, y: number, high: number): [number, number] { const { position: at } = this.stage.camera, k = high / Math.max(1, at.y - high); return [x + (x - at.x) * k, y + (y - at.z) * k] }
  /** Pixels one metre covers at a spot; 0 when it lies behind the camera. */
  metreAt(x: number, y: number, high = 0) { const { m } = this.sight, w = x * m[3] + high * m[7] + y * m[11] + m[15]; return w < .5 ? 0 : this.height / 2 / Math.tan(this.eye.fov / 2) / w }
  /** Which way the picture looks, about the vertical axis, and the spot it is taken from. */
  get course(): { yaw: number; x: number; y: number; deep: boolean } { const { position: at } = this.stage.camera; return { yaw: this.eye.yaw, x: at.x, y: at.z, deep: this.pilot.deep } }
  /** How much of an event is to be shown there: 0 outside the picture, less where it would be a few pixels anyway. */
  private near(x: number, y: number) {
    const { m } = this.sight, w = x * m[3] + y * m[11] + m[15]
    if (w < -8) return 0
    const spare = w * .1 + 9
    if (Math.abs(x * m[0] + y * m[8] + m[12]) > w + spare || Math.abs(x * m[1] + y * m[9] + m[13]) > w + spare) return 0
    return clamp(this.height / 2 / Math.tan(this.eye.fov / 2) / Math.max(1, w) / 20, .28, 1)
  }
  private felt(x: number, y: number) { const { position: at } = this.stage.camera; return clamp(26 / Math.max(8, hyp3(x - at.x, at.y, y - at.z)), .1, 1) }
  /** How fast time is to go by, from 0 to 1: slower while something great falls down. */
  get tempo() { return this.slow > 0 ? .3 : 1 }

  // ---- the battle has moved on -------------------------------------------------------------------
  /** Call after every step of the simulation. */
  stepped() { this.arms.stepped() }
  /** Call once after the steps that belong to one frame. */
  settle() { this.works.settle() }
  /** What the task says about its places, whenever it has something to say: what stands there, how it fares, and which marks belong there. Everything glides from
   * one list to the next, and the first one is simply there. */
  show(spots: readonly Spot[]) {
    const fresh = !this.listed; this.listed = true
    // The first list counts even if it is empty: from then on whatever turns up rises from the ground.
    if (!fresh && !spots.length && !this.spots.list.length) return
    this.works.tasks(spots, this.side, fresh, this.turn); this.spots.set(spots)
  }
  /** The places as they were shown last, for the small map. */
  get shown(): readonly Spot[] { return this.spots.list }
  /** The place whose sign lies under a point of the screen. */
  /** The upper edge of the sign of one of these places. */
  crest(key: string) { return this.spots.top(key, (x, y, high) => this.project(x, y, high)) }
  spotAt(sx: number, sy: number): Spot | null { return this.spots.at(sx, sy, (x, y, high) => this.project(x, y, high)) }

  /** `dt` is how much time passes on the battlefield, `real` how long the last frame took; `share` runs from 0 to 1 between the last two steps. */
  frame(dt: number, real: number, share: number) {
    const { stage, sparks, traces, bodies, loose, works, arms, ground, troops, pilot, battle } = this, { light } = stage, step = Math.min(dt, .1)
    this.now += step; this.slow = Math.max(0, this.slow - real)
    ground.blaze(this.weather.frame(step)); light.tick(this.now); sparks.now = traces.now = this.now
    // ---- the camera
    this.shake = Math.max(0, this.shake - real * (1.1 + this.shake * 2.6))
    const eye = pilot.update(Math.min(real, .1), this.flat, this.width / this.height, share) ?? this.flat, jolt = this.calm ? 0 : this.shake * this.shake * .5 * Math.min(1.6, eye.span / 40)
    this.aside += (Number(!pilot.flight && !this.bare) - this.aside) * (1 - Math.exp(-real * 3)); this.sway += real
    const before = this.eye; this.aim(eye, Math.sin(this.sway * 71) * jolt, Math.cos(this.sway * 57) * jolt)
    if (Math.abs(before.x - eye.x) + Math.abs(before.y - eye.y) + Math.abs(before.span - eye.span) + Math.abs(before.yaw - eye.yaw) + Math.abs(before.pitch - eye.pitch) > 1e-4) this.revision++
    // ---- everything that moves
    loose.begin(); traces.begin(); bodies.begin(); this.contact.begin(); this.tracks.tick(this.metre)
    works.frame(step, Math.min(real, .1)); this.shine(step, Math.min(real, .1), share); ground.drift(loose, this.now); arms.frame(step, share); arms.ail(step); this.lower(step, battle.time - (1 - share) / 30); this.mark(share)
    loose.end(); bodies.end(); traces.end(); sparks.flush(); ground.tick(); this.far.open = this.projected || this.finished; this.far.lamps = this.lamps; this.far.tick(this.now, Math.min(real, .1))
    troops.grow = clamp(1 + (11 - this.metre) * .09, 1, 1.5)
    this.contact.crowd(battle.crowd, this.sight, share, step, troops.grow); this.contact.end()
    troops.draw(this.sight, stage.camera.position, share, step, [.45, .7, 1, 1.5][this.stage.quality])
    traces.signs.material.setVector4('uScreen', this.screen.set(2 / this.width, 2 / this.height, 0, 0) as Vector4); this.spots.screen = this.screen
    stage.scene.render(false)
    if (!document.hidden && this.pace.frame(real)) this.rescale()
  }
  private readonly screen = new Vector4(); private sway = 0
  /** Whatever the things of a task shine with, the marks around them, and what the player wears. */
  private shine(step: number, real: number, share: number) {
    const { veils, works, spots, pilot, battle: { crowd }, turn } = this
    veils.begin(); for (const seen of works.shown()) veils.put(seen, this.near(seen.stand.x, seen.stand.z), this.now); this.worn?.frame(this.loose, veils, step, real, this.now, turn); veils.end()
    for (const { x, y } of works.bites.splice(0)) this.arms.bite(x, y)
    spots.draw({ crowd, share, real, now: this.now, grow: this.troops.grow, yaw: pilot.deep ? this.eye.yaw : turn, deep: pilot.deep, hidden: !!pilot.flight || !!pilot.film, metreAt: this.metreOf, heightOf: this.heightOf })
  }
  private readonly metreOf = (x: number, y: number, high: number) => this.metreAt(x, y, high); private readonly heightOf = (spot: Spot) => this.works.heightOf(spot)
  /** Capsules with supplies: they brake on their way down, stand there under a light and wait for somebody to open them. */
  private lower(step: number, sim: number) {
    const { battle: { sky: { pods } }, loose, sparks, traces } = this
    for (const { id, x, y, at } of pods) {
      const left = (at - sim) / LOWERING; if (left > 1) continue
      const high = left > 0 ? LANE * left ** 1.7 : 0, px = x - high * .2, py = y - high * .14
      loose.put('capsule', 9, stand({ x: px, z: py, y: high, size: 1.7, turn: id * 2.4, side: 2, seed: id * .37 % 1 }))
      if (!step) continue
      if (left > 0) for (let n = sparks.some(step * 70); n > 0; n--) { sparks.add(FIRE, px, high - .2, py, (Math.random() - .5) * 2, -5 - Math.random() * 5, (Math.random() - .5) * 2, .35, .5, .9, 0, 2, EXHAUST, 1); if (n % 2) sparks.add(SMOKE, px, high, py, (Math.random() - .5) * 3, 1, (Math.random() - .5) * 3, 1.3, .6, 1.8, 0, 1, SOOT, .5) }
      else { if (Math.random() < step * 9) sparks.add(GLOW, x + (Math.random() - .5) * 2.4, .3, y + (Math.random() - .5) * 2.4, 0, 1.6, 0, 1.2, .14, .05, 0, 0, GOLD, 1.5); if (Math.floor(this.now / 1.6) !== Math.floor((this.now - step) / 1.6)) traces.beam(SUNBEAM, x, 15, y, x, .1, y, AMBER, .9, 1.9, .8) }
    }
  }
  /** Circles on the ground, bars and arrows over what stands there. */
  private mark(share: number) {
    const { battle, traces, hint, side, pilot, works, tones } = this, packed = (k: number) => pack([tones[k][0] / 1.5, tones[k][1] / 1.5, tones[k][2] / 1.5].map(v => v ** (1 / 2.2)) as [number, number, number])
    const bar = (x: number, high: number, y: number, part: number, tone: Rgb, pips: number, wide: number, thin: number) => traces.signs.push(x, high, y, 0, tone[0], tone[1], tone[2], part, 0, pips, wide, thin, 0, 0, 0, 0)
    const arrow = (x: number, high: number, y: number, tone: Rgb, size: number) => traces.signs.push(x, high, y, size, tone[0], tone[1], tone[2], -1, 1, 0, size, size, 0, 0, 0, 0)
    for (const site of battle.contest.sites) traces.ring(SITE, site.x, site.y, RING, tones[site.owner], site.owner === 2 ? .8 : 1.2, site.progress, site.by >= 0 ? packed(site.by) : 0xffffff)
    for (const { x, y, at, by, progress } of battle.sky.pods) if (battle.time > at) { traces.ring(SITE, x, y, 3.4, AMBER, 1, progress, by >= 0 ? packed(by) : 0xffffff); if (progress > 0) bar(x, 3.8, y, progress, by >= 0 ? tones[by] : WHITE, 0, 26, 4); arrow(x, 5.2 + Math.sin(this.now * 4) * .25, y, AMBER, 9) }
    const { hold } = battle.config
    if (hold) { const { core } = battle.sides[0], [ax, ay] = battle.field.ahead[0]; traces.ring(GATE, core.x, core.y, GATE_REACH, STARLIGHT, 1.1, Math.min(1, battle.time / hold), 0, .5, -ax, -ay) }
    const { r, left } = battle.shield
    if (left > .02) for (const { side: who, core } of battle.sides) traces.ring(HOME, core.x, core.y, r, tones[who], left)
    if (hint.zone) { const { core } = battle.sides[side]; traces.ring(ZONE, core.x, core.y, zoneOf(battle, side), tones[side]) }
    if (hint.reach) traces.ring(REACH, hint.reach.x, hint.reach.y, hint.reach.r, WHITE)
    if (hint.chosen) traces.ring(CHOSEN, hint.chosen.x, hint.chosen.y, hint.chosen.r, CREAM)
    if (hint.aim) traces.ring(AIM, hint.aim.x, hint.aim.y, hint.aim.r, AMBER)
    const { crowd } = battle
    if (pilot.following) { const i = pilot.star, x = mix(crowd.px[i], crowd.x[i], share), y = mix(crowd.py[i], crowd.y[i], share), z = mix(crowd.pz[i], crowd.z[i], share), type = crowd.type[i]; traces.ring(CHOSEN, x, y, RADIUS[type] + .7, CREAM); arrow(x, z + HEIGHT[type] + 1 + Math.sin(this.now * 4) * .14, y, AMBER, 8) }
    if (hint.marked?.size) for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 - side && hint.marked.has(crowd.type[i])) { const type = crowd.type[i]; arrow(mix(crowd.px[i], crowd.x[i], share), mix(crowd.pz[i], crowd.z[i], share) + HEIGHT[type] + .7, mix(crowd.py[i], crowd.y[i], share), BAD, 7) }
    const wish = hint.ghost
    if (wish) { this.loose.put(lookOf(wish.def), 1, stand({ x: wish.x, z: wish.y, side, turn: side ? Math.PI : 0, power: .6, flash: wish.ok ? .1 : 0, wear: wish.ok ? 0 : .5 })); traces.ring(FOOT, wish.x, wish.y, wish.def.r + RIM, wish.ok ? GOOD : BAD) }
    // Nobody reads bars on a flight, or behind a menu.
    if (pilot.flight || pilot.film) return
    for (const s of battle.structs) {
      if (!s.alive) continue
      if (s.special) traces.ring(DUTY, s.x, s.y, s.r + RIM + .3, AMBER)
      const part = Math.max(0, s.hp / s.max), core = s.kind === 'core', hurt = part < .985, turret = s.kind === 'turret', pips = core || turret || s.kind === 'thing' || s.def?.kind === 'hall' ? 0 : s.level, high = works.tallOf(s.id)
      // Around the sign of a place its strength is shown already.
      const about = s.kind === 'thing' ? works.aboutOf(s.id) : null; if (about?.share !== undefined && Math.abs(about.share - part) < .02) continue
      if (!core && !hurt && !s.retool && pips < 2) continue
      const metre = this.metreAt(s.x, s.y, high); if (metre < 3) continue
      const tone: Rgb = part < .3 ? [1, .22, .12] : part < .65 ? [1, .62, .12] : tones[s.side].map(v => v * .75) as unknown as Rgb, wide = clamp((core ? 3.4 : turret ? 1 : 1.5) * metre, core ? 34 : 13, core ? 62 : 30)
      bar(s.x, high + (core ? 1.8 : 1), s.y, core || hurt ? part : -1, tone, pips, wide, core ? 5 : pips ? 6 : 3.4)
      if (s.retool) bar(s.x, high + 1.9, s.y, 1 - s.retool.left / 7, AMBER, 0, wide, 3)
    }
  }
  /** Whatever is shown on screen, for tests and measurements. */
  get state() { return { seen: this.troops.seen, bodies: this.sparks.body.count, sparks: this.sparks.shine.count, bolts: this.traces.bolts.count, down: this.pace.down, quality: this.stage.quality, zoom: this.zoom, metre: this.metre } }
  dispose() { this.ground.dispose(); this.stage.dispose() }
}
const EXHAUST = pack([1, .6, .2]), SOOT = pack([.5, .48, .48]), GOLD = pack([1, .82, .36])
