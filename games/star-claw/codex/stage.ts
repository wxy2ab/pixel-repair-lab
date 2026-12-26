// The stage of the codex. Bodies, buildings, shots, sparks and glow are drawn by the very parts that draw a battle; this file
// only lights them, points the camera at them and tells them when to act. One renderer serves the whole page, the small
// pictures of the list included.
import * as THREE from 'three'
import { Effects } from '../../../src/web/minigames/dragon-claw/fx'
import { Arms, type Stage as Scene } from '../../../src/web/minigames/star-claw/arms'
import { Bloom, SHINING } from '../../../src/web/minigames/star-claw/bloom'
import { Bodies } from '../../../src/web/minigames/star-claw/bodies'
import { LEVEL_OUTPUT, squadsOf, UNITS, unitById } from '../../../src/web/minigames/star-claw/content'
import { FLY, gunNumber, STEP } from '../../../src/web/minigames/star-claw/crowd'
import type { Fx, Struct } from '../../../src/web/minigames/star-claw/engine'
import { buildPaint, Kit, life, mood, type Library, type Part } from '../../../src/web/minigames/star-claw/kit'
import type { Lookout } from '../../../src/web/minigames/star-claw/sprites'
import { founded, LEVEL_SIZE } from '../../../src/web/minigames/star-claw/plinth'
import { SPECK } from '../../../src/web/minigames/star-claw/render'
import { Shots, WARHEADS, type Landing, type Launch } from '../../../src/web/minigames/star-claw/shots'
import { FLOCK, HIRED, SKYGUN, SOLID } from '../../../src/web/minigames/star-claw/sites'
import { BELT } from '../../../src/web/minigames/star-claw/sky'
import { GROWTH, SIZES, TEAM, TEAM_LIGHT } from '../../../src/web/minigames/star-claw/sprites'
import type { Gun, Owner, RaceId, ShotLook, Side, SiteKind, Squad } from '../../../src/web/minigames/star-claw/types'
import { Spectacle } from '../../../src/web/minigames/star-claw/vfx'
import { gunsOf, type Entry } from './entries'
import { edge, reaches } from './paper'
import { HOME, Range } from './range'

export type Act = 'idle' | 'move' | 'fire'
export interface Cast { entry: Entry; level: number; side: Owner; /** Stands beside it, on the other side. */ rival?: { entry: Entry; level: number } }
export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Taste { calm: boolean; glow: number; dust: number; sharp: number }
type Point = readonly [number, number, number]

/** What an entry can do on the stage. */
export function actsOf(entry: Entry): readonly Act[] {
  const { kind, site, sky, build } = entry
  if (entry.unit) return ['idle', 'move', 'fire']
  if (kind === 'tactic' || kind === 'resort') return ['fire']
  if (sky) return LIVE_SKIES.has(sky.id) ? ['fire'] : []
  return gunsOf(entry).length || build?.troops || site?.every || site?.id === 'gate' ? ['idle', 'fire'] : ['idle']
}
/** Skies that send something down which can be shown on a small stage. */
const LIVE_SKIES = new Set(['belt', 'ion', 'cargo'])
/** Whether there is a model to look at. */
export const shown = (entry: Entry) => entry.kind !== 'sky' || LIVE_SKIES.has(entry.id)
/** Which races have to be loaded for it. */
export const racesFor = ({ entry, rival }: Cast): RaceId[] => [entry, rival?.entry].flatMap(o => o && o.shelf !== 'neutral' && o.shelf !== 'sky' ? [o.shelf] : [])
/** What stands there, as models for the kit. */
export function partsOf({ id, kind, unit, build, site, turret, race }: Entry, level: number): Part[] {
  return unit ? [{ m: id, level }] : build ? founded(id, level, build.race, build.r) : site ? founded(id, level, 'neutral', SOLID) : turret ? founded('outpost', level, 'neutral', 0) : kind === 'core' ? founded(id, level, race!.id, 4.6) : []
}

/** Metres between a shooter and its target on the stage at most; many guns reach much farther. */
const FAR = 7.5, FOV = 28 * Math.PI / 180
/** Where the light comes from, seen by the camera, and where shadows fall per metre of height. */
const SUN = new THREE.Vector3(-.5, 1.25, .62).normalize(), GLOW = 1.05
/** Bodies ask who is close to the camera. Here everybody is. */
const CLOSE: Lookout = { x: 0, y: 0, high: 0, ahead: [0, 0, 0], right: [0, 0, 0], wide: 0 }
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v)), RISING = .9
interface Frame { x: number; y: number; high: number; r: number; tall: number }
interface Flying { mesh: THREE.Mesh; launch: Launch; size: number }
interface Drop { mesh: THREE.Mesh; at: number; seconds: number; done: (() => void) | null; x: number; y: number }

/** The stage that is on screen right now, for checks. */
export let current: Stage | null = null
export class Stage implements Scene {
  readonly renderer: THREE.WebGLRenderer
  readonly range = new Range(); readonly battle = this.range.battle
  readonly fx = new Effects(); readonly vfx: Spectacle
  /** Nothing here leaves marks on the ground: it is wiped before the next one steps up. */
  readonly ground = { scars: { add() {} } } as unknown as Scene['ground']
  private readonly arms: Arms
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(28, 1, .1, 600)
  private readonly mood = mood()
  private readonly sun = new THREE.DirectionalLight('#fff0dc', 2.6)
  private readonly bloom: Bloom
  private readonly floor: { mesh: THREE.Mesh; size: { value: number }; at: { value: THREE.Vector2 } }
  private readonly sky: THREE.Mesh; private readonly stars: THREE.Points
  /** One paint for the building on show, and one per army for whatever flies or falls. */
  private readonly state = life(TEAM[0].clone(), TEAM_LIGHT[0].clone()); private readonly paint = buildPaint(this.state, this.mood)
  private readonly loose = TEAM.map((team, k) => { const own = life(team, TEAM_LIGHT[k]); return { life: own, paint: buildPaint(own, this.mood) } })
  private readonly stand = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), this.paint)
  private readonly studio = new THREE.Scene(); private readonly sitter = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), this.loose[0].paint); private readonly lens = new THREE.OrthographicCamera(-1, 1, 1, -1, -40, 80)
  private readonly nothing = this.stand.geometry
  private libraries: readonly Library[] = []
  /** Holds the geometry of what is on show and nothing else, so it can be thrown away as a whole. */
  private kit = new Kit([])
  private bodies: Bodies | null = null
  /** Keeps the programs of all bodies alive while the ones on show come and go. */
  private anchor: { bodies: Bodies; kit: Kit } | null = null
  private shots: Shots | null = null
  private trash: (() => void)[] = []
  private landings: Landing[] = []; private flying: Flying[] = []; private drops: Drop[] = []
  private cast: Cast | null = null; private act: Act = 'idle'
  private struct: Struct | null = null
  private actors: number[] = []; private foes: number[] = []
  private next = 0; private grown = 99; private top = 1
  // ---- camera: turn, tilt and closeness as they are and as they should be
  private yaw = .5; private pitch = .24; private zoom = 1; private far = 10
  private look = new THREE.Vector3(HOME[0], 1, HOME[1]); private wanted: Frame = { x: 0, y: 0, high: 1, r: 1, tall: 1 }
  private jump = true; private touched = -99; private held = false; private swing: number | null = null; private shake = 0
  private width = 1; private height = 1; private ratio = 1; private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  private last = 0; private lag = 0; private request = 0; private real = 0
  private wants: { entry: Entry; libraries: readonly Library[]; done: (url: string) => void }[] = []
  private readonly album = document.createElement('canvas')

  constructor(private readonly canvas: HTMLCanvasElement, private readonly taste: Taste) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' })
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false
    this.vfx = new Spectacle(this.scene, this.camera); this.vfx.calm = this.fx.still = taste.calm; this.fx.richness = this.vfx.richness = taste.dust
    for (const { material } of this.fx.group.children as THREE.Mesh[]) if (material instanceof THREE.ShaderMaterial) material.vertexShader = material.vertexShader.replace(...SPECK)
    this.arms = new Arms(this); this.bloom = new Bloom(renderer); this.floor = floor(); [this.sky, this.stars] = space()
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(2048); this.sun.shadow.bias = -.0008; this.sun.shadow.normalBias = .03
    this.stand.position.set(HOME[0], 0, HOME[1]); this.stand.castShadow = this.stand.receiveShadow = true; this.stand.visible = false; this.stand.frustumCulled = false
    this.scene.add(this.sky, this.stars, this.floor.mesh, this.sun, this.sun.target, new THREE.HemisphereLight('#cfdcff', '#453f63', 1.6), this.stand, this.fx.group)
    this.scene.traverse(o => { if (((o as THREE.Mesh).material as THREE.Material | undefined)?.blending === THREE.AdditiveBlending && o !== this.stars) o.layers.enable(SHINING) })
    for (const o of this.fx.group.children) if (o instanceof THREE.Mesh && o.renderOrder >= 6 && (o.material as THREE.Material).blending === THREE.CustomBlending) o.layers.enable(SHINING)
    const lamp = new THREE.DirectionalLight('#fff0dc', 2.5); lamp.position.set(-4, 8, 6); this.studio.add(lamp, new THREE.HemisphereLight('#cfdcff', '#4a4468', 1.7), this.sitter)
    this.album.width = this.album.height = THUMB
    this.range.onFall = event => { this.arms.event(event, 1); this.foes = this.foes.filter(i => this.range.crowd.alive[i]) }
    this.request = requestAnimationFrame(this.frame); current = this
  }
  get calm() { return this.taste.calm }

  // ---- who is on ---------------------------------------------------------------------------------------
  /** Puts something on the stage. What stood there before is gone after the next picture, so its programs live on in the new one. */
  show(cast: Cast, libraries: readonly Library[], act: Act) {
    const before = this.cast, same = before?.entry === cast.entry && before.rival?.entry === cast.rival?.entry, fresh = libraries !== this.libraries, { range, vfx } = this, old = { kit: this.kit, bodies: this.bodies, shots: this.shots }
    this.clearAir(); if (!this.calm) { vfx.calm = true; vfx.calm = false }
    this.cast = cast; this.libraries = libraries; this.kit = new Kit(libraries)
    if (!this.anchor) {
      // One sentry nobody sees.
      const kit = new Kit(libraries), bodies = new Bodies(kit, this.mood, 1)
      range.spawn('sentry', 2, 0, 0, 0); bodies.sync(this.battle, 0, CLOSE, []); range.remove(0); bodies.sync(this.battle, 0, CLOSE, [])
      this.anchor = { kit, bodies }; this.scene.add(bodies.group)
    }
    this.bodies = new Bodies(this.kit, this.mood, 512); this.scene.add(this.bodies.group)
    this.trash.push(() => { old.kit.dispose(); if (old.bodies) { this.scene.remove(old.bodies.group); old.bodies.dispose() } })
    if (old.bodies) old.bodies.group.visible = false
    if (fresh || !old.shots) {
      this.shots = new Shots(new Kit(libraries), this.battle); this.shots.mesh.layers.enable(SHINING); this.scene.add(this.shots.mesh)
      if (old.shots) this.trash.push(() => { this.scene.remove(old.shots!.mesh); old.shots!.dispose() })
    }
    const { entry, level, side } = cast, parts = entry.unit ? [] : partsOf(entry, level)
    this.stand.visible = parts.length > 0; this.stand.geometry = parts.length ? this.kit.build(parts) : this.nothing
    this.top = parts.length ? this.stand.geometry.boundingBox!.max.y : 1
    this.state.team.value.copy(TEAM[side]); this.state.glow.value.copy(TEAM_LIGHT[side]); this.state.burn.value.setRGB(1, .3, .05); this.state.kick.value = 0; if (!same) this.state.aim.value = 0
    if (!same) { this.jump = true; this.zoom = 1; if (!before) this.yaw = .5; this.touched = -99 }
    // A higher level goes up the way it does in a battle.
    const rise = same && !entry.unit && parts.length > 0 && level > before.level && !this.calm
    this.grown = rise ? 0 : 99
    this.perform(act)
    if (rise) this.arms.event(this.note(entry.site || entry.turret ? 'siteup' : 'upgrade', HOME[0], HOME[1], level, (entry.build?.r ?? (entry.kind === 'core' ? 4.6 : SOLID)), entry.kind === 'core' ? 'core' : entry.id, 1), 1)
  }
  private note(k: Fx['k'], x: number, y: number, a = 0, b = 0, id = '', n = 0, side: number = this.cast!.side): Fx { return { k, x, y, side, a, b, id, n } }
  private clearAir() {
    this.landings = []; for (const { mesh } of [...this.flying, ...this.drops]) this.scene.remove(mesh)
    this.flying = []; this.drops = []; this.fx.update(12, 1)
  }

  /** Sets the scene for one of the things it can do. */
  perform(act: Act) {
    const { cast, range } = this
    if (!cast) return
    const { entry, level, side, rival } = cast, own: Side = side === 1 ? 1 : 0, { unit } = entry, [x, y] = HOME, was = this.act
    this.act = act; this.swing = null; this.struct = null; this.actors = []; this.foes = []; this.next = 0
    range.clear(entry.race?.id ?? 'human', own, rival?.entry.race?.id !== entry.race?.id ? rival?.entry.race?.id : undefined)
    if (unit) {
      const size = this.sizeOf(entry, level), high = size.air ? FLY : 0
      if (rival) {
        const other = this.sizeOf(rival.entry, rival.level), gap = act === 'fire' ? Math.min(FAR, Math.max(3.4, Math.min(reachOf(entry), reachOf(rival.entry)) * .8)) : .5 + (size.r + other.r) * .24, half = (gap + size.r + other.r) / 2, facing = Math.PI / 2
        const a = range.spawn(entry.id, side, x - half, y, act === 'fire' ? 0 : facing, level - 1), b = range.spawn(rival.entry.id, side === 1 ? 0 : 1, x + half, y, act === 'fire' ? Math.PI : facing, rival.level - 1)
        this.actors = [a, b]
        const low = Math.min(high, other.air ? FLY : 0), up = Math.max(high + size.tall, (other.air ? FLY : 0) + other.tall)
        this.wanted = { x, y, high: (low + up) / 2, r: half + Math.max(size.r, other.r), tall: up - low }; this.swing = 0
        if (act === 'move') for (const i of this.actors) range.pace[i] = Math.min(unit.speed, rival.entry.unit!.speed)
      } else if (act === 'fire') {
        const main = unit.guns[0], air = reaches(main, 'air') && (edge(unit.guns, 'air') > edge(unit.guns, 'light') + .01 || main.prey === 'air'), target = air ? 'drone' : 'sentry'
        const far = clamp(main.range, 0, FAR) * (main.range > 5 ? .92 : 1) + unit.r + (main.range > 5 ? .55 : .95), many = unit.guns.some(gun => gun.volley || gun.chain) ? 5 : unit.guns.some(gun => gun.splash || gun.pierce) ? 3 : 1
        this.actors = [range.spawn(entry.id, side, x, y, Math.PI / 2, level - 1)]
        this.foes = CLUSTER.slice(0, many).map(([dx, dy]) => range.spawn(target, side === 2 ? 1 : 2, x + dx * 1.5, y + far + dy * 1.5, -Math.PI / 2))
        const up = Math.max(high + size.tall, air ? FLY + .8 : 1.4), low = Math.min(high, air ? FLY - .5 : 0)
        this.wanted = { x, y: y + (far - size.r + (many > 1 ? 1.6 : .6)) / 2, high: (low + up) / 2, r: (far + size.r + (many > 1 ? 1.6 : .6)) / 2, tall: up - low }; this.swing = -Math.PI / 2 + .42
      } else {
        this.actors = [range.spawn(entry.id, side, x, y, Math.PI / 2, level - 1)]
        this.wanted = { x, y, high: high + size.mid, r: size.r, tall: size.tall }
        if (act === 'move') range.pace[this.actors[0]] = unit.speed
      }
    } else if (this.stand.visible) this.build(entry, level, side, act)
    else this.power(entry)
    if (was === 'fire' !== (act === 'fire') && this.swing === null) this.yaw = turned(this.yaw, .5)
    if (this.swing !== null) this.touched = -99
  }
  private sizeOf(entry: Entry, level: number) {
    const type = UNITS.indexOf(entry.unit!), { boundingBox: box } = this.kit.build(entry.id, this.kit.stageAt(entry.id, level)), s = SIZES[type] * (1 + (level - 1) * GROWTH), { min, max } = box!
    return { r: Math.max(-min.x, max.x, -min.z, max.z) * s, tall: (max.y - min.y) * s, mid: (max.y + min.y) / 2 * s, air: entry.unit!.armor === 'air' }
  }
  private build(entry: Entry, level: number, side: Owner, act: Act) {
    const { range } = this, [x, y] = HOME, box = this.stand.geometry.boundingBox!, r = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), tall = box.max.y, [gun] = gunsOf(entry), far = 11 + r * .5
    this.wanted = { x, y, high: tall * .46, r, tall }
    if (gun) {
      const id = 1, kind = entry.turret ? 'turret' as const : entry.kind === 'core' ? 'core' as const : 'tower' as const
      this.struct = { id, side, kind, def: entry.build, level, hp: 1, max: 1, x, y, r: entry.build?.r ?? SOLID, alive: true, gun: gunNumber(gun), clock: 0, born: 0, hurtAt: -99, firedAt: -99, special: false, invested: 0, carry: [0, 0], batch: 0, site: 0, aimX: x, aimY: y + far, aimAt: 0, lit: 0, litAt: 0 }
      range.structs = [this.struct]
    }
    if (entry.site) range.post(entry.site.id, level, side)
    if (act !== 'fire') return
    if (gun || entry.id === 'skygun') {
      const wide = (gun?.splash ?? 2.5) > 4 ? 2.6 : 1.9, n = gun?.volley || (gun?.splash ?? 9) > 4 ? 9 : 5
      this.foes = CLUSTER.slice(0, n).map(([dx, dy]) => range.spawn('sentry', side === 2 ? 1 : 2, x + dx * wide, y + far + dy * wide, -Math.PI / 2))
      this.wanted = { x, y: y + (far + wide * 1.4 - r) / 2, high: Math.max(1.4, tall * .42), r: (far + wide * 1.4 + r) / 2, tall }; this.swing = -Math.PI / 2 + .5
    } else if (entry.build?.troops || entry.site && SENDERS.has(entry.site.id)) this.wanted = { x, y: y + 4, high: tall * .38, r: r + 4, tall }
    else this.wanted = { x, y, high: tall * .5, r: r + 2.5, tall: tall + 2 }
    this.next = range.time + .5
  }
  /** Tactics and skies have no body of their own: they are shown at work. */
  private power({ kind, sky }: Entry) {
    const { range } = this, [x, y] = HOME
    this.wanted = { x, y, high: kind === 'resort' ? 5 : sky ? 3.4 : 2.4, r: kind === 'resort' ? 13 : sky?.id === 'cargo' ? 6 : 8, tall: 7 }
    this.next = range.time + .5
  }
  /** Places in a round crowd. */
  private crowd(n: number, r: number, put: (x: number, y: number, k: number) => void) { for (let k = 0; k < n; k++) { const a = k * 2.399, d = r * Math.sqrt((k + .3) / n); put(HOME[0] + Math.cos(a) * d, HOME[1] + Math.sin(a) * d, k) } }
  private sentries(n: number, r: number, unit = 'sentry') { const { range } = this, side = this.cast!.side === 2 ? 1 : 2; for (const i of this.foes) range.remove(i); this.foes = []; this.crowd(n, r, (x, y, k) => this.foes.push(range.spawn(unit, side, x, y, k * 1.7))) }
  private send(squads: readonly Squad[], rank: number, side: Owner, from: number) {
    const { range } = this, [x, y] = HOME
    for (const { unit, count } of squads) { const { speed, r } = unitById.get(unit)!, gap = Math.max(.8, r * 2.3), wide = Math.max(1, Math.round(Math.sqrt(count * 1.6))); for (let k = 0; k < count; k++) { const i = range.spawn(unit, side, x + (k % wide - (Math.min(wide, count) - 1) / 2) * gap, y + from + Math.floor(k / wide) * gap * .9, Math.PI / 2, rank); if (i >= 0) { range.pace[i] = speed; this.actors.push(i) } } }
  }

  /** What happens on the stage in one step of the battle's clock. */
  private script() {
    const { cast, act, range } = this
    if (!cast || act !== 'fire') return
    const { entry, level, side, rival } = cast, { time, crowd } = range, [x, y] = HOME, own: Side = side === 1 ? 1 : 0
    if (entry.unit) { if (rival) { const [a, b] = this.actors; range.shoot(a, [b]); range.shoot(b, [a]) } else range.shoot(this.actors[0], this.foes); return }
    // Whoever has marched out of the light is gone.
    this.actors = this.actors.filter(i => { const on = crowd.y[i] < y + (entry.kind === 'tactic' || entry.kind === 'resort' ? 13 : 15); if (!on) range.remove(i); return on })
    const { struct } = this, [gun] = gunsOf(entry)
    if (struct && gun) {
      if (time < this.next || !this.foes.length) return
      this.next = time + gun.every
      const foe = this.foes[Math.floor(Math.random() * Math.min(3, this.foes.length))], order = [foe, ...this.foes.filter(i => i !== foe)]
      struct.aimX = crowd.x[foe]; struct.aimY = crowd.y[foe]; struct.firedAt = time; this.state.kick.value = 1
      range.fire(gun, own, -1, 0, [x, y, this.top * .8], order)
      if (struct.kind === 'tower') this.arms.event(this.note('tower', x, y, struct.aimX, struct.aimY, gun.look, 1, own), 1)
      return
    }
    if (time < this.next) return
    const troops = entry.build?.troops && squadsOf(entry.build, level)
    if (troops) { const squad = troops[this.actorsTurn++ % troops.length]; this.state.kick.value = 1; this.send([squad], level - 1, own, entry.build!.r + 1); this.next = time + Math.max(3.4, entry.build!.period! / LEVEL_OUTPUT[level - 1]); return }
    if (entry.site) { this.state.kick.value = 1; this.gift(entry.site.id, level, side); this.next = time + 5.5; return }
    if (entry.tactic || entry.resort) { this.next = time + this.tactic(entry, own); return }
    if (entry.sky) this.next = time + this.omen(entry.id)
  }
  private actorsTurn = 0
  private gift(id: SiteKind, level: number, side: Owner) {
    const { range } = this, [x, y] = HOME, site = range.contest.sites[0], event = (k: Fx['k']) => this.arms.event(this.note(k, x, y, level, 0, id, 0, side), 1)
    if (id === 'gate') { event('gate'); this.fx.mark('ring', x, y, 7, [.5, .9, .95], .6); return }
    if (id === 'skygun') {
      const foe = this.foes[0]
      if (foe === undefined) return
      const tx = site.aimX = range.crowd.x[foe], ty = site.aimY = range.crowd.y[foe]
      event('gift'); range.after(SKYGUN.fall, () => { this.arms.event(this.note('strike', tx, ty, SKYGUN.area * .6, 0, 'skygun', 0, side === 1 ? 1 : 0), 1); range.blast(tx, ty, SKYGUN.area * .6, 0, side) })
      return
    }
    event('gift')
    if (id === 'mercs') this.send(HIRED.squads[level - 1], 0, side, SOLID + 1); else if (id === 'wrecks') this.send([{ unit: 'ancient', count: 1 }], 0, side, SOLID + 1.6); else if (id === 'drones') this.send([{ unit: 'drone', count: FLOCK.heads[level - 1] }], 0, side, 0)
  }
  /** Calls a tactic down and returns how long to wait before the next time. */
  private tactic({ tactic, resort, race }: Entry, side: Side): number {
    const { range } = this, [x, y] = HOME, army = range.sides[side], wipe = () => { for (const i of this.actors) range.remove(i); this.actors = [] }
    wipe()
    /** Troops come down in a circle and walk on. */
    const land = (squads: readonly Squad[], wide: number, wait: number) => range.after(wait, () => { const all = squads.flatMap(({ unit, count }) => Array.from({ length: count }, () => unit)); this.crowd(all.length, wide, (px, py, k) => { const i = range.spawn(all[k * 7 % all.length], side, px, py, Math.PI / 2); if (i >= 0) this.actors.push(i) }); range.after(1.6, () => { for (const i of this.actors) range.pace[i] = UNITS[range.crowd.type[i]].speed }) })
    if (resort) {
      army.core.y = y - 11; range.sides[1 - side].core.y = y + 11
      this.sentries(35, 11); range.after(.8, () => { this.arms.event(this.note('resort', x, army.core.y, 0, 0, resort.id, 0, side), 1); range.after(1.5, () => range.blast(x, y, 14, 999, side)) }); land(resort.troops, 7.5, 3.4)
      return 10
    }
    const { id, effect, area = 6, amount = 0, seconds = 0, troops } = tactic!
    if (effect === 'strike') {
      this.sentries(16, area * .8)
      range.after(.6, () => {
        this.arms.event(this.note('cast', x, y, area, 0, id, 0, side), 1)
        // The same eleven blows as in a battle.
        for (let n = 0; n < 11; n++) { const a = n * 2.399 + Math.random(), d = area * .8 * Math.sqrt((n + .3) / 11), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; range.after(.7 + n * .11, () => { this.arms.event(this.note('strike', px, py, area * .46, 0, id, 0, side), 1); range.blast(px, py, area * .46, amount * .42, side) }) }
      })
      return 5.2
    }
    if (effect === 'drop') { army.core.y = y - 14; range.after(.3, () => this.arms.event(this.note('cast', x, y, 0, 0, id, 0, side), 1)); land(troops!, 6, .95); return 6 }
    // Two ranks of the race's first soldiers at the range; for a frenzy one sees them fire faster.
    const [first] = race!.builds.find(build => build.role === 'infantry')!.troops!
    for (const i of this.foes) range.remove(i)
    this.foes = [-3, 0, 3].map(dx => range.spawn('warder', side === 1 ? 0 : 1, x + dx, y + 6, -Math.PI / 2)); range.crowd.side[this.foes[0]] = 2; for (const i of this.foes) range.crowd.side[i] = 2
    const melee = unitById.get(first.unit)!.guns[0].range < 5
    for (let k = 0; k < 12; k++) { const i = range.spawn(first.unit, side, x + (k % 6 - 2.5) * 1.35, y + (melee ? 4.3 : -2) - Math.floor(k / 6) * 1.2, Math.PI / 2, 1); this.actors.push(i) }
    const long = effect === 'frenzy' ? Math.min(seconds, 6) : 3
    range.after(2, () => { this.arms.event(this.note('cast', x, y, 0, seconds, id, 0, side), 1); if (effect === 'frenzy') army.frenzyUntil = range.time + long })
    const drill = () => { for (const i of this.actors) range.shoot(i, [this.foes[Math.floor(Math.random() * 3)]], range.time < army.frenzyUntil ? 1 + amount : 1) }
    for (let k = 1; k < (2 + long + 1.6) / STEP; k++) range.after(k * STEP, drill)
    return 2 + long + 2
  }
  private omen(id: string): number {
    const { range } = this, [x, y] = HOME
    if (id === 'belt') {
      if (this.foes.length < 6) this.sentries(14, 7)
      const a = Math.random() * 6.283, px = x + Math.cos(a) * 2.6, py = y + Math.sin(a) * 2.6
      this.arms.event(this.note('omen', px, py, BELT.area, BELT.warning, 'belt', 0, 2), 1)
      range.after(BELT.warning, () => { this.arms.event(this.note('strike', px, py, BELT.area, 0, 'belt', 0, 2), 1); range.blast(px, py, BELT.area * .7, 999, 0) })
      return 5.5
    }
    if (id === 'ion') {
      if (this.foes.length < 5) this.sentries(14, 6.5, 'drone')
      const foe = this.foes[Math.floor(Math.random() * this.foes.length)], px = range.crowd.x[foe], py = range.crowd.y[foe]
      this.arms.event(this.note('omen', px, py, 2.4, 0, 'bolt', 0, 2), 1); range.blast(px, py, 1, 130, 0)
      return .55
    }
    this.drops.forEach(({ mesh }) => this.scene.remove(mesh)); this.drops = []
    const prize = (['gold', 'troops', 'pulse'] as const)[this.actorsTurn++ % 3]
    this.arms.event(this.note('omen', x, y, 1.2, 2.2, 'cargo', 0, 2), 1); this.drop('capsule', x, y, 1.4, .8, () => { this.vfx.puff(x, y, 14, 1.7); this.fx.mark('ring', x, y, 5, [1, .8, .3], .5) }, 1.7)
    range.after(5, () => { this.drops.forEach(({ mesh }) => this.scene.remove(mesh)); this.drops = []; this.arms.event(this.note('crate', x, y, 0, 0, prize, 0, this.cast!.side === 1 ? 1 : 0), 1) })
    return 8
  }

  // ---- what the big effects ask of a stage --------------------------------------------------------------
  jolt(force: number) { this.shake = Math.max(this.shake, force) }
  drop(model: string, x: number, y: number, seconds: number, delay: number, done: () => void, size = 1) {
    if (!this.kit.has(model) || this.calm && size === 1) { done(); return }
    const mesh = new THREE.Mesh(this.kit.build(model), this.loose[this.cast?.side ?? 0].paint)
    mesh.rotation.y = Math.random() * 6.3; mesh.visible = false; mesh.castShadow = true; mesh.scale.setScalar(size); this.scene.add(mesh); this.drops.push({ mesh, at: this.fx.now + delay, seconds, done, x, y })
  }
  ray(look: ShotLook, side: number, from: Point, to: Point, flight: number, ago: number) { this.shots!.add(look, side, from, to, this.range.time - ago, flight) }
  wonder(look: ShotLook, size: number, side: number, from: Point, to: Point, seconds: number, arc: number) { this.launch({ at: this.range.time, flight: seconds, from, to, arc, look, side }, size * .55) }
  private launch(launch: Launch, size = 1) {
    const model = WARHEADS[launch.look]
    if (!model || !this.kit.has(model)) return
    const mesh = new THREE.Mesh(this.kit.build(model), this.loose[launch.side].paint)
    mesh.visible = false; mesh.scale.setScalar(size); this.scene.add(mesh); this.flying.push({ mesh, launch, size })
  }
  private spot(name: string, level: number, tx: number, ty: number): Point | null {
    const list = this.kit.muzzles(name, level), [x, y] = HOME
    if (!list.length) return null
    const { at, turns } = list[Math.floor(Math.random() * list.length)], size = name.startsWith('core-') ? 1 : LEVEL_SIZE[level - 1], [mx, my, mz] = at.map(v => v * size), a = turns || name === 'skygun' ? Math.atan2(tx - x, ty - y) : 0, c = Math.cos(a), n = Math.sin(a)
    return [x + mx * c + mz * n, my, y + mz * c - mx * n]
  }
  mouth() { const { cast, struct } = this; return cast && struct ? this.spot(cast.entry.id, cast.level, struct.aimX, struct.aimY) ?? [HOME[0], this.top * .8, HOME[1]] as const : null }
  barrel(): Point { const { aimX, aimY, level, def } = this.range.contest.sites[0]; return this.spot(def.id, level, aimX, aimY) ?? [HOME[0], this.top * .8, HOME[1]] }
  heap() {}
  heightOf() { return this.top }

  // ---- camera ----------------------------------------------------------------------------------------------
  resize(width: number, height: number, insets: Insets) {
    this.width = Math.max(1, width); this.height = Math.max(1, height); this.insets = insets
    this.ratio = Math.min(matchMedia('(pointer: coarse)').matches ? 1.75 : 2, devicePixelRatio || 1) * clamp(this.taste.sharp, .4, 1)
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.width, this.height, false); this.bloom.resize(this.width * this.ratio, this.height * this.ratio); this.jump = true
  }
  hold(on: boolean) { this.held = on; this.touched = this.real }
  /** Turns the exhibit, in shares of the height of the picture. */
  turn(dx: number, dy: number) { this.yaw -= dx * 3.4; this.pitch = clamp(this.pitch + dy * 2.2, -.04, 1.35); this.touched = this.real }
  closer(factor: number) { this.zoom = clamp(this.zoom * factor, .55, 3.2); this.touched = this.real }
  private aim(step: number) {
    const { camera, insets, width, height, wanted, range: { crowd }, actors, mood } = this, mix = this.lag / STEP
    // Whoever walks takes the camera along.
    let dx = 0, dy = 0
    if (this.act === 'move' && actors.length) { const i = actors[0], half = actors.length > 1 ? (crowd.x[actors[1]] - crowd.x[i]) / 2 : 0; dx = crowd.x[i] + half - HOME[0]; dy = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * mix - HOME[1] }
    const idle = !this.held && this.real - this.touched > 2.6 && !this.calm
    if (this.swing !== null) { if (!this.held && this.real - this.touched > 2.6 || this.jump) { const to = this.swing + (this.calm ? 0 : Math.sin(this.real * .32) * .34); this.yaw += turned(this.yaw, to, true) * (this.jump ? 1 : 1 - Math.exp(-step * 2.2)) } }
    else if (idle) this.yaw += step * (this.act === 'fire' ? .1 : .24)
    const free = [Math.max(80, width - insets.left - insets.right), Math.max(80, height - insets.top - insets.bottom)], v = Math.tan(FOV / 2) * free[1] / height, h = Math.tan(FOV / 2) * free[0] / height
    // Seen from above, what is deep on the ground is high in the picture.
    const side = this.swing === null ? 1 : .94, tall = wanted.tall / 2 * Math.cos(this.pitch) + wanted.r * Math.sin(Math.abs(this.pitch)) * (this.swing === null ? 1 : .55), far = Math.max(wanted.r * side / h, tall / v) * 1.16 / this.zoom + (this.swing === null ? wanted.r * .6 : 1.2)
    const ease = this.jump ? 1 : 1 - Math.exp(-step * 5)
    this.far += (far - this.far) * ease
    const { look } = this; look.x += (wanted.x - look.x) * ease; look.y += (wanted.high - look.y) * ease; look.z += (wanted.y - look.z) * ease; this.jump = false
    const c = Math.cos(this.pitch), jolt = this.calm ? 0 : this.shake * this.shake * .22, away = [Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c]
    camera.position.set(look.x + dx + away[0] * this.far, Math.max(.12, look.y + away[1] * this.far), look.z + dy + away[2] * this.far)
    camera.up.set(0, 1, 0); camera.lookAt(look.x + dx, look.y, look.z + dy); camera.translateX(Math.sin(this.real * 71) * jolt); camera.translateY(Math.cos(this.real * 57) * jolt)
    camera.fov = FOV * 180 / Math.PI; camera.aspect = width / height; camera.near = Math.max(.04, this.far * .04); camera.far = this.far + 500
    camera.setViewOffset(width, height, (insets.right - insets.left) / 2, (insets.bottom - insets.top) / 2, width, height); camera.updateMatrixWorld()
    // The light stays with the visitor, so the exhibit turns in it like on a turntable.
    const s = Math.sin(this.yaw), k = Math.cos(this.yaw), lx = SUN.x * k + SUN.z * s, lz = SUN.z * k - SUN.x * s, reach = wanted.r + wanted.tall + 2, { shadow } = this.sun
    this.sun.target.position.set(look.x + dx, 0, look.z + dy); this.sun.position.set(look.x + dx + lx * 60, SUN.y * 60, look.z + dy + lz * 60); this.sun.target.updateMatrixWorld()
    if (shadow.camera.right !== reach) { Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 60 - reach * 2.4, far: 60 + reach * 2.4 }); shadow.camera.updateProjectionMatrix() }
    const lean: readonly [number, number] = [-lx / SUN.y, -lz / SUN.y]; this.bodies!.lean = lean
    mood.sun.value.set(lx, SUN.y, lz).normalize().transformDirection(camera.matrixWorldInverse); mood.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse)
    this.floor.at.value.set(look.x + dx, look.z + dy); this.floor.mesh.position.set(look.x + dx, 0, look.z + dy); this.floor.size.value += (Math.max(2.2, wanted.r * 1.55) - this.floor.size.value) * ease
    this.sky.position.copy(camera.position); this.stars.position.copy(camera.position)
  }

  // ---- every frame -------------------------------------------------------------------------------------------
  private readonly frame = (now: number) => {
    this.request = requestAnimationFrame(this.frame)
    const real = Math.min(.1, this.last ? (now - this.last) / 1000 : 0); this.last = now
    if (document.hidden || this.width < 2) return
    this.real += real
    if (this.wants.length) this.picture(this.wants.shift()!)
    const { shots, bodies, range, fx, vfx, state, scene, camera, renderer } = this
    if (!this.cast || !shots || !bodies) return
    this.lag += real
    while (this.lag >= STEP) {
      this.lag -= STEP; range.step(); this.script(); bodies.sync(this.battle, STEP, CLOSE, []); shots.sync(this.battle)
      if (shots.landings.length) { this.landings.push(...shots.landings); shots.landings.length = 0 }
      for (const launch of shots.launches) this.launch(launch)
      shots.launches.length = 0
    }
    const sim = range.time - STEP + this.lag, step = real
    this.shake = Math.max(0, this.shake - step * 1.7); this.aim(step)
    const px = 2 * Math.tan(FOV / 2) / this.height / this.ratio
    fx.update(step, 1 / px); bodies.frame(sim, this.lag / STEP); this.anchor!.bodies.frame(sim, 0); shots.frame(sim, px, 1)
    const due = this.landings.filter(landing => landing.at <= sim)
    if (due.length) { this.landings = this.landings.filter(landing => landing.at > sim); for (const landing of due) this.arms.landing(landing) }
    this.arms.update(step); this.fly(fx.now, sim, step)
    state.time.value = this.calm ? 0 : fx.now; for (const { life } of this.loose) life.time.value = fx.now
    state.kick.value = Math.max(0, state.kick.value - step * (.6 + state.kick.value * 5))
    if (this.grown < RISING) { this.grown += step; state.rise.value = this.grown < RISING ? this.top * 1.12 * (this.grown / RISING) ** .85 : 99 } else state.rise.value = 99
    const aimed = this.struct && this.act === 'fire' ? Math.atan2(this.struct.aimX - HOME[0], this.struct.aimY - HOME[1]) : 0
    state.aim.value += turned(state.aim.value, aimed, true) * Math.min(1, step * 7)
    vfx.update(step)
    renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera)
    if (this.taste.glow > 0) { shots.shine(true, px * 2); this.bloom.draw(renderer, scene, camera, (this.calm ? .5 : GLOW) * this.taste.glow); shots.shine(false, px) }
    if (this.trash.length) { for (const drop of this.trash) drop(); this.trash = [] }
  }
  private fly(now: number, sim: number, step: number) {
    const { fx, vfx } = this
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const { mesh, size, launch: { at, flight, from, to, arc, look } } = this.flying[i], t = (sim - at) / flight
      if (t >= 1) { this.scene.remove(mesh); this.flying.splice(i, 1); continue }
      if (t < 0) continue
      const place = (k: number, out: THREE.Vector3) => out.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + arc * k * (1 - k), from[2] + (to[2] - from[2]) * k)
      mesh.visible = true; place(t, mesh.position)
      if (look === 'nova' || look === 'starfall') mesh.lookAt(place(Math.min(1, t + .02), new THREE.Vector3())); else mesh.rotation.set(now * 2.2 / size, now * 1.3 / size, 0)
      const { x, y, z } = mesh.position, tone = WAKE[look] ?? [1, 1, 1]
      if (size > 1) mesh.scale.setScalar(size * Math.min(1, t * 5))
      if (look === 'nova') { vfx.flames(x, y, z, 'fire', step * 40, .7); fx.smoke(x, y, z, step * 46, [.6, .58, .66], .4, 1.7, 1.5) } else { fx.glow(x, y, z, step * 30, tone, .8 * size, 1.5 * size ** .8, .6); if (look === 'starfall') vfx.flames(x, y, z, 'star', step * 34, .8 * size ** .7) }
    }
    for (const drop of this.drops) {
      const { mesh, at, seconds, x, y } = drop, t = (now - at) / seconds
      if (t < 0) continue
      mesh.visible = true
      if (t < 1) { const high = 22 * (1 - t) ** (seconds > 1 ? 1.6 : 1); mesh.position.set(x - high * .22, high, y - high * .16); fx.glow(mesh.position.x, high + 1, mesh.position.z, step * 60, [1, .7, .35], .8, 1.5, .35) }
      else { if (drop.done) { drop.done(); drop.done = null } mesh.position.set(x, 0, y); const rest = now - at - seconds - 3; if (rest > 0 && seconds < 1) mesh.position.y = -rest * 1.4 }
    }
  }

  // ---- small pictures for the list ------------------------------------------------------------------------------
  /** Asks for a picture; they are taken one per frame, so the stage keeps moving. */
  want(entry: Entry, libraries: readonly Library[], done: (url: string) => void) { this.wants.push({ entry, libraries, done }) }
  forget() { this.wants = [] }
  private picture({ entry, libraries, done }: { entry: Entry; libraries: readonly Library[]; done: (url: string) => void }) {
    const { renderer, sitter, lens, mood, canvas, album } = this, kit = new Kit(libraries), parts = partsOf(entry, entry.from)
    if (!parts.length || !parts.every(part => kit.has(part.m)) || canvas.width < THUMB || canvas.height < THUMB) return
    const geometry = kit.build(parts), size = new THREE.Vector3(), points = geometry.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3()
    geometry.boundingBox!.getSize(size)
    const down = entry.unit && size.y < Math.max(size.x, size.z) * .38 ? 1.05 : .5, turn = .5, back = new THREE.Vector3(Math.sin(turn) * Math.cos(down), Math.sin(down), Math.cos(turn) * Math.cos(down)), right = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)), up = new THREE.Vector3().crossVectors(back, right)
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (let i = 0; i < points.count; i++) { v.fromBufferAttribute(points, i); const x = v.dot(right), y = v.dot(up); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.05
    lens.position.copy(back).multiplyScalar(20).addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2); lens.lookAt(v.copy(lens.position).sub(back)); lens.updateMatrixWorld()
    Object.assign(lens, { left: -half, right: half, top: half, bottom: -half }); lens.updateProjectionMatrix()
    mood.up.value.set(0, 1, 0).transformDirection(lens.matrixWorldInverse); mood.sun.value.set(-4, 8, 6).normalize().transformDirection(lens.matrixWorldInverse)
    sitter.geometry = geometry; sitter.material = this.loose[entry.shelf === 'neutral' ? 2 : 0].paint
    const s = THUMB / this.ratio, auto = renderer.autoClear, alpha = renderer.getClearAlpha()
    renderer.setViewport(0, 0, s, s); renderer.setScissor(0, 0, s, s); renderer.setScissorTest(true); renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.render(this.studio, lens)
    const ink = album.getContext('2d')!; ink.clearRect(0, 0, THUMB, THUMB); ink.drawImage(canvas, 0, canvas.height - THUMB, THUMB, THUMB, 0, 0, THUMB, THUMB)
    renderer.setScissorTest(false); renderer.setViewport(0, 0, this.width, this.height); renderer.autoClear = auto; renderer.setClearAlpha(alpha)
    sitter.geometry = this.nothing; kit.dispose(); done(album.toDataURL('image/png'))
  }

  dispose() {
    cancelAnimationFrame(this.request); this.wants = []; if (current === this) current = null
    for (const drop of this.trash) drop()
    this.clearAir(); this.bodies?.dispose(); this.kit.dispose(); this.anchor?.bodies.dispose(); this.anchor?.kit.dispose(); this.shots?.dispose()
    this.fx.dispose(); this.vfx.dispose(); this.bloom.dispose(); this.paint.dispose(); this.nothing.dispose(); this.loose.forEach(({ paint }) => paint.dispose()); this.sun.shadow.dispose()
    for (const o of [this.floor.mesh, this.sky, this.stars]) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
    this.renderer.dispose(); this.renderer.forceContextLoss()
  }
}
const THUMB = 112
const SENDERS = new Set<SiteKind>(['mercs', 'wrecks', 'drones'])
const WAKE: Partial<Record<ShotLook, Point>> = { plague: [.59, .52, .81], newsun: [1, .8, .3], singularity: [1, .12, .08], starfall: [1, .5, .8] }
/** Where targets stand, the nearest to the middle first. */
const CLUSTER: readonly (readonly [number, number])[] = [[0, 0], [-1, .35], [1, .3], [-.45, 1.1], [.6, 1.15], [-1.7, 1], [1.75, .95], [0, -.95], [-1, -.7]]
const reachOf = ({ unit }: Entry) => Math.max(...unit!.guns.map((gun: Gun) => gun.range))
/** How far it is from one direction to another the short way; without `by`, the same direction as `to` but close to `from`. */
function turned(from: number, to: number, by = false) { const d = to - from, short = d - Math.round(d / (Math.PI * 2)) * Math.PI * 2; return by ? short : from + short }

/** A disc of old rock that runs out into the dark, with a thin ring of light around whoever stands on it. */
function floor() {
  const size = { value: 3 }, at = { value: new THREE.Vector2(...HOME) }, paint = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false })
  paint.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uSize: size, uAt: at })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.)).xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSpot; uniform float uSize; uniform vec2 uAt;
      float speck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(speck(i), speck(i + vec2(1., 0.)), f.x), mix(speck(i + vec2(0., 1.)), speck(i + 1.), f.x), f.y); }
      /** Distance to the closest gap between uneven plates. */
      float plates(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(speck(i + g), speck(i + g + 37.)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float far = length(vSpot - uAt) / uSize, unit = clamp(uSize * .28, .5, 2.4), wide = fwidth(far);
      float stone = grain(mat2(.8, .6, -.6, .8) * vSpot * 4.3 / unit) * .5 + grain(mat2(.28, .96, -.96, .28) * vSpot * 13.7 / unit) * .5, gap = smoothstep(.0, .07, plates(vSpot * .8 / unit));
      diffuseColor.rgb = mix(vec3(.034, .05, .098), vec3(.066, .088, .155), stone) * (.5 + .5 * gap);
      diffuseColor.a = smoothstep(2.6, .55, far);
      float ring = smoothstep(wide * 1.6, 0., abs(far - 1.)), turn = atan(vSpot.y - uAt.y, vSpot.x - uAt.x) / 6.2832 * 72., tick = smoothstep(1.035, 1.04, far) * smoothstep(1.085, 1.08, far) * smoothstep(.09, .05, abs(fract(turn) - .5)); vec3 rim = vec3(.36, .74, .9) * (ring * .5 + tick * .34);`)
      .replace('#include <opaque_fragment>', 'outgoingLight += rim;\n#include <opaque_fragment>')
  }
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), paint)
  mesh.receiveShadow = true; mesh.renderOrder = -10; mesh.frustumCulled = false
  return { mesh, size, at }
}
/** The same dusk as behind the menus, and a few stars that show how the picture turns. */
function space(): [THREE.Mesh, THREE.Points] {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec4 vAt; void main() { gl_Position = vAt = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec4 vAt; void main() { vec2 p = vAt.xy / vAt.w; vec3 c = vec3(.0196, .0314, .0902);
      c += vec3(.12, .09, .27) * .62 * smoothstep(1.5, 0., length((p - vec2(.62, 1.05)) * vec2(.8, 1.1))) + vec3(.03, .15, .26) * .55 * smoothstep(1.5, 0., length((p - vec2(-.9, -1.)) * vec2(.8, 1.))) + vec3(.05, .1, .17) * .55 * smoothstep(.95, 0., length(p * vec2(1.2, 1.)));
      gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.); }` }))
  const spots: number[] = [], tones: number[] = [], any = (k: number) => { const v = Math.sin(k * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v) }
  for (let k = 0; k < 520; k++) { const a = any(k) * 6.283, y = any(k + 600) * 1.5 - .5, r = Math.sqrt(Math.max(.05, 1 - Math.min(1, y * y))), b = .16 + .62 * any(k + 1300) ** 3; spots.push(Math.cos(a) * r * 300, y * 300, Math.sin(a) * r * 300); tones.push(b * .85, b * .93, b) }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tones, 3)), new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
  sky.renderOrder = -30; stars.renderOrder = -29; sky.frustumCulled = stars.frustumCulled = false
  return [sky, stars]
}
