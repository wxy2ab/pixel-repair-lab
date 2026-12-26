// The battle on screen. Everything that is drawn hangs together here: the land and what grows on it, the kingdom's buildings, the
// armies, steel, fire and light, and the camera that looks at them. The page tells it what has happened and when to draw a frame.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { cardless } from '../../interstellar-defense/quality'
import { LEAST, Pace } from '../../interstellar-defense/scene/pace'
import { Sparks } from '../../interstellar-defense/scene/sparks'
import { Stage, type Quality } from '../../interstellar-defense/scene/stage'
import { Traces } from '../../interstellar-defense/scene/traces'
import type { Battle, Building, Fx, WallPiece } from '../engine'
import { CHIEF, CLOSE_TILT, distance, gaze, position, Scout, TILT, type Eye, type Watch } from '../lens'
import type { Squad } from '../squads'
import type { UnitKind } from '../types'
import { UNITS } from '../units'
import { Grass } from './grass'
import { Land } from './land'
import { Loot } from './loot'
import { Marks } from './marks'
import { Ropes } from './ropes'
import { furnish } from './scenery'
import { PAINTS, Strikes } from './strikes'
import { Things } from './things'
import { Trails } from './trails'
import { Troops } from './troops'
import { Veils } from './veils'
import { Decals } from './decals'
import { Flips } from './flip'
import { Works } from './works'

export interface Insets { top: number; right: number; bottom: number; left: number }
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t
const eyeAt = new Vector3(), lookAt = new Vector3(), probe = new Vector3(), hit = new Vector3(), NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
/** Royal blue and gold against rust and bone. */
export const COLORS = { king: ['#2c5cb4', '#7fc4ff'], horde: ['#a04a30', '#ff9a4a'] } as const

export class View {
  readonly stage: Stage; readonly land: Land; readonly things: Things; readonly troops: Troops; readonly works: Works; readonly marks: Marks; readonly scout: Scout
  readonly sparks: Sparks; private readonly traces: Traces; private readonly trails: Trails; private readonly loot: Loot; private readonly strikes: Strikes; private readonly grass: Grass; private readonly veils: Veils; readonly decals: Decals; readonly flips: Flips; readonly ropes: Ropes
  private width = 1; private height = 1; private insets = NONE
  /** From where the commander sees the whole field, and how many metres lie between the edges of the picture there. */
  private readonly whole = { x: 36, z: 52, span: 120 }
  private zoom_ = 1; private cx = 36; private cz = 52; private turn = 0; private gx = 36; private gz = 52; private goalZoom = 1; private moved = false; private eye: Eye
  private readonly sight = new Matrix(); private readonly back = new Matrix(); private metre = 8
  private shake = 0; private sway = 0; private slow = 0; private slowAll = 1; private slowTo = 1; private now = 0; private aside = 1
  private readonly pace = new Pace(cardless() ? LEAST : 0)
  /** Keeps the hero in the middle. */
  follow = false
  constructor(readonly canvas: HTMLCanvasElement, readonly battle: Battle, readonly quality: Quality, public calm = false) {
    const stage = this.stage = new Stage(canvas, quality), { scene, light } = stage, { map } = battle
    light.side(0, ...COLORS.horde); light.side(1, ...COLORS.king); light.air.set(80, .0042, 1e4, 1)
    this.land = new Land(scene, light, map); light.mood(this.land.palette.mood)
    this.things = new Things(scene, light, this.land.palette, (m, d) => stage.casts(m, d)); furnish(map, this.land, this.things); this.grass = new Grass(scene, light, this.land)
    this.sparks = new Sparks(scene, light); this.traces = new Traces(scene, light); this.trails = new Trails(scene, light, PAINTS); this.loot = new Loot(this.things, quality, (x, z) => this.land.high(x, z)); this.decals = new Decals(scene, light, [10, 20, 34, 48][quality]); this.flips = new Flips(scene, light, quality); this.veils = new Veils(scene, light, map.gates)
    this.troops = new Troops(scene, light, battle, Object.keys(UNITS) as UnitKind[], quality > 0, (x, z) => this.land.high(x, z)); this.troops.onMesh = mesh => { if (this.troops.depth) stage.casts([mesh], this.troops.depth) }
    this.ropes = new Ropes(scene, light, battle, this.troops, (x, z) => this.land.high(x, z))
    this.works = new Works(battle, this.things, this.traces, this.sparks, this.loot, this.land); this.marks = new Marks(scene, light, battle, this.things, this.traces); this.works.onBar = (x, y, z, share, c, half, tall, up) => this.marks.bar(x, y, z, share, c, half, tall, up)
    this.strikes = new Strikes(battle, { light, sparks: this.sparks, traces: this.traces, trails: this.trails, troops: this.troops, works: this.works, loot: this.loot, land: this.land, decals: this.decals, flips: this.flips, things: this.things, ropes: this.ropes,
      jolt: (force, x, z) => { this.shake = Math.min(1.5, this.shake + force * this.felt(x, z)) }, near: (x, z) => this.near(x, z), linger: (seconds, tempo) => { if (!this.calm) { this.slow = this.slowAll = seconds; this.slowTo = tempo } } })
    this.scout = new Scout(battle); this.eye = this.flat
  }

  // ---- camera ----------------------------------------------------------------------------------------------------------
  resize(width: number, height: number, insets: Insets = NONE) {
    this.width = Math.max(1, width); this.height = Math.max(1, height); this.insets = insets; this.rescale(); this.fit()
    if (!this.moved && this.width > 50) { const { core } = this.battle.map, base = this.height / this.whole.span; this.goalZoom = this.zoom_ = clamp(17 / base, 1, this.closest); this.gx = this.cx = core.x; this.gz = this.cz = core.z - 15; this.turn = 0 }
    this.fence(); this.aim(this.flat, 0, 0)
  }
  /** Sharpness and sparks for the quality the player has chosen, less what the machine cannot keep up with. */
  private rescale() {
    const { stage: { engine, quality }, pace: { down } } = this, ratio = Math.min(window.devicePixelRatio || 1, [1, 1, 1.5, 2][quality]) * [1, .88, .75, .62][down]
    engine.setHardwareScalingLevel(1 / ratio); engine.setSize(Math.round(this.width * ratio), Math.round(this.height * ratio)); this.sparks.rich = [.4, .7, 1, 1.25][quality] * .75 ** down
  }
  /** Finds the spot and the distance from which the whole field just fits into the part of the screen that is free. */
  private fit() {
    const { width, height, insets, whole, battle: { map: { w, h } } } = this, fx = (width - insets.left - insets.right) / width, fy = (height - insets.top - insets.bottom) / height, t = Math.tan(CHIEF / 2), aspect = width / height, [, gh, gz] = gaze({ pitch: TILT, yaw: 0 }), uh = Math.cos(TILT), uz = -Math.sin(TILT)
    let x = w / 2, z = h / 2, d = 200
    for (let n = 0; n < 24; n++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9
      for (const [px, pz] of [[2, -1], [w - 2, -1], [w - 2, h], [2, h]]) { const dx = px - x, dh = gh * d, dz = pz - z + gz * d, far = dh * gh + dz * gz, u = dx / (far * t * aspect), v = (dh * uh + dz * uz) / (far * t); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v) }
      const k = Math.max((x1 - x0) / 2 / fx, (y1 - y0) / 2 / fy); x += (x0 + x1) / 2 * t * aspect * d; z -= (y0 + y1) / 2 * t * d / Math.sin(TILT); d *= 1 + (k - 1) * .8
    }
    whole.x = x; whole.z = z; whole.span = 2 * d * t
  }
  private get closest() { return Math.max(2.5, this.whole.span / 8.5) }
  private fence() { const { whole, battle: { map: { w, h } } } = this, k = 1 - 1 / this.goalZoom; this.gx = clamp(this.gx, whole.x - (whole.x + 3) * k, whole.x + (w - whole.x + 3) * k); this.gz = clamp(this.gz, whole.z - (whole.z + 2) * k, whole.z + (h - whole.z + 4) * k) }
  /** What the commander sees. He comes lower the closer he gets. */
  private get flat(): Eye { const t = clamp(Math.log(this.zoom_) / Math.log(this.closest)), s = t * t * (3 - 2 * t); return { x: this.cx, z: this.cz, high: mix(0, .8, s), span: this.whole.span / this.zoom_, pitch: mix(TILT, CLOSE_TILT, s), yaw: this.turn, fov: CHIEF } }
  private aim(eye: Eye, jx: number, jy: number) {
    const { stage, width, height, insets } = this, [x, high, z] = position(eye), c = Math.cos(eye.yaw), s = Math.sin(eye.yaw), k = this.aside; eyeAt.set(x + c * jx, Math.max(.6, high + jy), z + s * jx); lookAt.set(eye.x + c * jx, eye.high + jy, eye.z + s * jx)
    stage.look(eyeAt, lookAt)
    // From high above the whole field would drown in the haze that belongs to the hills behind it.
    stage.light.air.x = Math.max(stage.light.air.x, stage.distance * 1.1 + 24)
    stage.lens(eye.fov, width / height, (insets.left - insets.right) / width * k, (insets.bottom - insets.top) / height * k)
    stage.camera.getViewMatrix(true).multiplyToRef(stage.camera.getProjectionMatrix(true), this.sight); this.sight.invertToRef(this.back); this.metre = height / 2 / Math.tan(eye.fov / 2) / Math.max(1, distance(eye)); this.eye = eye
  }
  zoom(factor: number, atX = this.width / 2, atY = this.height / 2) {
    this.settle()
    if (this.among) { this.scout.zoom(factor); return }
    this.moved = true; const was = [this.zoom_, this.cx, this.cz]; this.zoom_ = this.goalZoom; this.cx = this.gx; this.cz = this.gz; this.aim(this.flat, 0, 0); const before = this.under(atX, atY)
    // The spot under the pointer is still there once the camera has arrived.
    this.zoom_ = this.goalZoom = clamp(this.goalZoom * factor, 1, this.closest); this.aim(this.flat, 0, 0); const after = this.under(atX, atY); this.gx += before[0] - after[0]; this.gz += before[1] - after[1]; this.fence()
    this.zoom_ = was[0]; this.cx = was[1]; this.cz = was[2]; this.aim(this.flat, 0, 0)
  }
  pan(dx: number, dy: number) {
    this.settle()
    if (this.among) { this.scout.swing(-dx / this.height * 2.4, dy / this.height * 1.4); return }
    this.moved = true; this.follow = false; const { pitch } = this.flat, right = -dx / this.metre, on = dy / this.metre / Math.sin(pitch), c = Math.cos(this.turn), s = Math.sin(this.turn); this.gx += c * right + s * on; this.gz += s * right - c * on; this.fence()
  }
  /** Turns the commander's view about the spot he looks at. */
  swing(turn: number, tip = 0) { if (this.among) this.scout.swing(turn, tip); else this.turn += turn }
  get turned() { return this.turn }
  north() { this.turn -= Math.round(this.turn / (Math.PI * 2)) * Math.PI * 2; this.upright = true }
  private upright = false
  /** Glides to a spot; `span` is how many metres the picture shall show from top to bottom there. */
  focus(x: number, z: number, span = this.whole.span / this.goalZoom) { this.moved = true; this.gx = x; this.gz = z; this.goalZoom = clamp(this.whole.span / span, 1, this.closest); this.fence() }
  /** Glides until a spot lies in the middle of the strip between two heights of the page, because something covers the rest of it. */
  present(x: number, z: number, top: number, bottom: number, span?: number) {
    this.focus(x, z, span); if (this.among) return
    const was = [this.zoom_, this.cx, this.cz]; this.zoom_ = this.goalZoom; this.cx = this.gx; this.cz = this.gz; this.aim(this.flat, 0, 0)
    const [ux, uz] = this.under(this.width / 2, (top + bottom) / 2); this.gx += x - ux; this.gz += z - uz; this.fence()
    this.zoom_ = was[0]; this.cx = was[1]; this.cz = was[2]; this.aim(this.flat, 0, 0)
  }
  jump(x: number, z: number, span?: number) { this.focus(x, z, span); this.cx = this.gx; this.cz = this.gz; this.zoom_ = this.goalZoom }
  get centre() { return { x: this.cx, z: this.cz, dist: this.whole.span / this.zoom_ } }
  /** Where the player hears from, how far that carries, and which way is right there: over the middle of the picture, or where the camera stands among the soldiers. */
  get ear() { const { eye } = this, deep = this.scout.deep, [x, , z] = deep ? position(eye) : [eye.x, 0, eye.z]; return { x, z, far: deep ? 24 : eye.span * .85, c: Math.cos(eye.yaw), s: Math.sin(eye.yaw) } }
  look(watch: Watch) { this.scout.choose(watch, this.flat, this.calm) }
  get watch() { return this.scout.watch }
  /** Whether the camera is down among the soldiers, where a hand turns it instead of moving it over the field. */
  private get among() { return this.scout.watch !== 'chief' }
  settle() { this.scout.settle() }
  /** A battle opens low in front of a gate and flies home over the road the horde will take. */
  arrive() { if (this.calm) return; const g = this.battle.map.gates[0]; this.scout.arrive({ x: g.x + g.dx * 3, z: g.z + g.dz * 3, high: 2.4, span: 15, pitch: .34, yaw: .5, fov: CHIEF + .1 }, 3.4) }

  // ---- from the screen to the field and back ------------------------------------------------------------------------------
  /** Where a point of the field is on the page, in CSS pixels. */
  spot(x: number, y: number, z: number): { x: number; y: number } { const { m } = this.sight, w = x * m[3] + y * m[7] + z * m[11] + m[15], u = x * m[0] + y * m[4] + z * m[8] + m[12], v = x * m[1] + y * m[5] + z * m[9] + m[13]; return w < .3 ? { x: this.width / 2 + u * 9999, y: this.height + 9999 } : { x: this.width / 2 * (1 + u / w), y: this.height / 2 * (1 - v / w) } }
  private ray(sx: number, sy: number) { probe.set(sx / this.width * 2 - 1, 1 - sy / this.height * 2, .5); Vector3.TransformCoordinatesToRef(probe, this.back, hit); const from = this.stage.camera.position, d = hit.subtract(from); return { from, d: d.scale(1 / d.length()) } }
  private under(sx: number, sy: number): [number, number] { const { from, d } = this.ray(sx, sy), far = d.y < -.004 ? Math.min(400, from.y / -d.y) : 400; return [from.x + d.x * far, from.z + d.z * far] }
  /** The ground under a point of the screen, or null where the sky is. */
  ground(sx: number, sy: number): { x: number; z: number } | null { const { d } = this.ray(sx, sy); if (d.y > -.01) return null; const [x, z] = this.under(sx, sy); return { x, z } }
  private along<T>(sx: number, sy: number, top: number, test: (x: number, y: number, z: number) => T | null): T | null { const { from, d } = this.ray(sx, sy); if (d.y > -.01) return null; for (let y = Math.min(top, from.y - .5); y >= 0; y -= .35) { const far = (from.y - y) / -d.y, found = test(from.x + d.x * far, y, from.z + d.z * far); if (found) return found } return null }
  building(sx: number, sy: number): Building | null { const { battle, works } = this; return this.along(sx, sy, 9, (x, y, z) => battle.buildings.find(b => Math.abs(b.x - x) < b.half * (y > 2.2 ? .7 : 1) && Math.abs(b.z - z) < b.half * (y > 2.2 ? .7 : 1) && y < works.top(b.id) + .3) ?? null) }
  wall(sx: number, sy: number): WallPiece | null { const { battle } = this; return this.along(sx, sy, 2.4, (x, _, z) => battle.walls.find(w => { const dx = x - w.x, dz = z - w.z; return Math.abs(dx * w.c + dz * w.s) < 1.05 && Math.abs(dz * w.c - dx * w.s) < .7 }) ?? null) }
  hero(sx: number, sy: number) { const { hero: { i }, crowd: c } = this.battle; if (i < 0) return false; const p = this.spot(c.x[i], .9, c.z[i]); return Math.hypot(p.x - sx, p.y - sy) < Math.max(22, this.metre * .9) }
  /** The block whose people stand nearest to a point of the screen. */
  squad(sx: number, sy: number, side?: 0 | 1): Squad | null { const { crowd: c, squads } = this.battle; let best = -1, least = Math.max(20, this.metre * 1.1); for (let i = 0; i < c.n; i++) { if (!c.alive[i] || side !== undefined && (c.layer[i] & 1) !== side) continue; const p = this.spot(c.x[i], (c.def[i].y ?? 0) + c.def[i].height * .5, c.z[i]), d = Math.hypot(p.x - sx, p.y - sy); if (d < least) { least = d; best = i } } return best < 0 ? null : squads.byId.get(c.squad[best]) ?? null }
  /** The block whose badge is under a point of the screen. */
  badge(sx: number, sy: number): Squad | null {
    const { squads } = this.battle; let best: Squad | null = null, least = Math.max(17, 9 + this.metre * .36)
    for (const q of squads.list) { if (!q.count || q.enter || q.count < 5 && !q.def.big || !q.side && (q.form === 'block' || q.form === 'line' || q.form === 'loose')) continue; const at = squads.centre(q), p = this.spot(at.x, (q.def.y ?? 0) + q.def.height + 1.5, at.z), d = Math.hypot(p.x - sx, p.y - sy); if (d < least) { least = d; best = q } }
    return best
  }
  /** The corners of the picture on the ground, for the map. */
  get frameOnGround() { return [[0, 0], [this.width, 0], [this.width, this.height], [0, this.height]].map(([x, y]) => { const [gx, gz] = this.under(x, y); return { x: gx, z: gz } }) }
  /** How much of an event is to be shown there: 0 outside the picture, less where it would be a few pixels anyway. */
  near(x: number, z: number) { const { m } = this.sight, w = x * m[3] + z * m[11] + m[15]; if (w < -6) return 0; const spare = w * .1 + 7; if (Math.abs(x * m[0] + z * m[8] + m[12]) > w + spare || Math.abs(x * m[1] + z * m[9] + m[13]) > w + spare) return 0; return clamp(this.height / 2 / Math.tan(this.eye.fov / 2) / Math.max(1, w) / 26, .3, 1) }
  private felt(x: number, z: number) { const { position: at } = this.stage.camera; return clamp(24 / Math.max(8, Math.hypot(x - at.x, at.y, z - at.z)), .08, 1) }
  /** How fast time is to go by: slower for a moment while something great happens, and gently back to normal. */
  get tempo() { if (this.slow <= 0) return 1; const k = this.slow / this.slowAll; return mix(1, this.slowTo, clamp(k * 3)) }
  jolt(force: number) { this.shake = Math.min(1.5, this.shake + force) }
  ping(x: number, z: number) { this.marks.ping(x, z) }

  // ---- drawing ------------------------------------------------------------------------------------------------------------
  /** What has happened since the last frame. */
  handle(events: readonly Fx[]) { for (const e of events) this.strikes.handle(e) }
  /** `dt` is how much time passes on the battlefield, `real` how long the last frame took; `share` runs from 0 to 1 between the last two steps. */
  frame(dt: number, real: number, share: number) {
    const { stage, sparks, traces, things, works, loot, marks, strikes, land, grass, troops, battle } = this, { light, scene } = stage, step = Math.min(dt, .1), wait = Math.min(real, .1)
    this.now += step; this.slow = Math.max(0, this.slow - real); light.tick(this.now); sparks.now = traces.now = this.now
    // ---- the camera
    if (this.follow && battle.hero.i >= 0) { const i = battle.hero.i; this.gx = battle.crowd.x[i]; this.gz = battle.crowd.z[i] - 1; this.fence() }
    if (this.upright) { this.turn *= Math.exp(-wait * 8); if (Math.abs(this.turn) < .002) { this.turn = 0; this.upright = false } }
    const glide = this.calm ? 1 : 1 - Math.exp(-wait * 13); this.zoom_ *= (this.goalZoom / this.zoom_) ** glide; this.cx += (this.gx - this.cx) * glide; this.cz += (this.gz - this.cz) * glide
    this.shake = Math.max(0, this.shake - real * (1.2 + this.shake * 2.8)); this.sway += real; const eye = this.scout.update(wait, this.flat, share), jolt = this.calm ? 0 : this.shake * this.shake * .34 * clamp(eye.span / 30, .35, 1.5)
    this.aside += ((this.scout.watch === 'chief' ? 1 : 0) - this.aside) * (1 - Math.exp(-real * 3)); this.aim(eye, Math.sin(this.sway * 71) * jolt, Math.cos(this.sway * 57) * jolt)
    const at = stage.camera.position
    // ---- everything that moves. The soldiers come first: the light behind a blade follows the hand that holds it.
    troops.prepare(); troops.draw(this.sight, at, share, step, this.now, [.5, .75, 1, 1.45][this.quality]); this.ropes.frame(step, this.now, 1.4 * Math.tan(eye.fov / 2) / this.height)
    things.begin(this.sight, at, this.height / 2 / Math.tan(eye.fov / 2)); traces.begin(); marks.begin(); marks.chosen = works.selected
    works.frame(step, this.now); strikes.frame(step, share, this.now); loot.frame(step); this.decals.frame(step); this.flips.frame(step); marks.deep = this.scout.watch !== 'chief'; marks.frame(wait, this.now, this.metre, share)
    this.veils.frame(k => battle.phase === 'playing' ? clamp(.25 + (battle.queue.some(g => !g.raid && g.gate % battle.map.gates.length === k && g.due < battle.clock + 2.5) ? .75 : 0)) : .2)
    marks.end(this.width, this.height); things.end(); traces.end(); sparks.flush(); land.frame(this.now); grass.frame(this.sight, at, [1, .85, .65, .4][this.pace.down])
    scene.render(false); if (!document.hidden && this.pace.frame(real)) this.rescale()
  }
  /** Whatever is shown on screen, for tests and measurements. */
  get stats() { return { sparks: this.sparks, things: this.things.drawn, loot: this.loot.count, down: this.pace.down, quality: this.quality, zoom: this.zoom_, metre: this.metre, fallen: this.troops.fallen.length } }
  dispose() { this.flips.dispose(); this.stage.dispose() }
}
