// The battlefield of the Kingdom: takes what the rules know and report, and turns it into a picture sixty times a second.
import type { Climate } from '../scene/climate'
import type { AimShape, BattleView, Pick, Selection } from '../../hero-towers/battleView'
import { flooded } from '../../hero-towers/backdrop'
import { CHAPTER_INTERVAL } from '../../hero-towers/endlessBosses'
import type { Engine, GameEvent } from '../../hero-towers/engine'
import { ENEMIES } from '../../hero-towers/enemies'
import { PAD_RADIUS } from '../../hero-towers/geo'
import { strangeTree } from '../../hero-towers/orchard'
import { equippedRewards, type Reward } from '../../hero-towers/rewards'
import { planRoads } from '../../hero-towers/roads'
import { CASTLES } from '../../hero-towers/scenery'
import { cardless, fittingQuality } from '../../interstellar-defense/quality'
import { LEAST, Pace } from '../../interstellar-defense/scene/pace'
import { FAMILIES, SHELF } from '../art/families'
import { Roster } from '../art/roster'
import type { Skin } from '../art/kin'
import { Cast, type Model } from '../scene/cast'
import { Chart } from '../scene/chart'
import { climate } from '../scene/climate'
import { Country } from '../scene/country'
import { Eye, type Spot } from '../scene/eye'
import { Fx } from '../scene/fx'
import { Land } from '../scene/land'
import { type Quality, Stage } from '../scene/stage'
import { Aim } from './aim'
import { Allies } from './allies'
import { Arts } from './arts'
import { Debris } from './debris'
import { Events } from './events'
import { type Extra, type ExtraMaker, together } from './extra'
import { EXTRAS } from './extras'
import { Fallen } from './fallen'
import { Foes } from './foes'
import { Place } from './place'
import { Shots } from './shots'
import { Signs } from './signs'
import { Sky } from './sky'
import { Towers } from './towers'
import { Trails } from './trails'
import { Words } from './words'
import { clamp, type Finery, hypot, max, min, World, yawOf } from './world'
import { Zones } from './zones'

export interface ViewOptions {
  /** Without a wish the graphics card decides. `keep` holds the picture for whoever wants to photograph it. */
  quality?: Quality; keep?: boolean; finery?: Finery
  /** Further parts of the battle beside the common ones, such as the easel of the studio. */
  extras?: readonly ExtraMaker[]
  /** For the title page: an eye of its own, larger towers, and nothing that only helps a player. */
  eye?: (stage: Stage, map: { width: number; height: number }) => Eye; grand?: number; plain?: boolean
}
export const skinOf = ({ colors, variant }: Reward): Skin => { const [main, edge, light] = colors.map(c => parseInt(c.slice(1), 16)); return { main, edge, light, variant } }
/** What the player has put on, as the forge wants it. */
export function worn(): Finery {
  const { heroes, towers, castle, kill, aura } = equippedRewards(), dress = <K extends string>(all: Partial<Record<K, Reward>>) => Object.fromEntries((Object.entries(all) as [K, Reward][]).map(([k, r]) => [k, skinOf(r)])) as Partial<Record<K, Skin>>
  return { heroes: dress(heroes), towers: dress(towers), ...castle && { castle: skinOf(castle) }, kill, aura }
}
/** Seconds after which the last scar on the ground is gone. */
const SWEPT = 90
export class KingdomView implements BattleView {
  lvText = 'LV '; dismountText = ''; dodgeText = ''; bubbleText: BattleView['bubbleText'] = null; abilityText: BattleView['abilityText'] = null; actText: BattleView['actText'] = () => ''; rivalText: BattleView['rivalText'] = null; trickText: BattleView['trickText'] = null; towerText: BattleView['towerText'] = null; artText: BattleView['artText'] = null
  readonly stage: Stage; readonly world: World; readonly events: Events
  private readonly eye: Eye; private readonly fx: Fx; private readonly land: Land; private readonly crowd: Cast; private readonly country: Country; private readonly words: Words; private readonly sky: Sky; private readonly signs: Signs; private readonly aim: Aim; private readonly climate: Climate
  private readonly pace: Pace; private readonly tree: number; private time = 0; private simTime: number; private last = 0; private ratio = 1; private readonly spot: Spot = { x: 0, y: 0, visible: false, far: 0 }; private readonly spot2: Spot = { x: 0, y: 0, visible: false, far: 0 }
  private readonly coming: (() => Model | null | undefined)[] = []; private readonly made = new Set<string>(); private cost = 0; private dropped = -1; private readonly extras: readonly Extra[]; private readonly plain: boolean
  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement | null, private readonly engine: Engine, { quality = fittingQuality(), keep = false, extras = [], finery = worn(), eye, grand = 1, plain = false }: ViewOptions) {
    const { map } = engine.level, stage = this.stage = new Stage(canvas, quality, keep), layout = planRoads(map), chart = new Chart(map, layout, flooded)
    const sky = this.climate = climate(stage, map.biome, map.scene.mood, map.scene.weather); this.land = new Land(stage.scene, stage.light, chart, quality)
    // People sweep their towers, so that they do not vanish in a white field.
    this.crowd = new Cast(stage.scene, stage.light); this.crowd.snow = .3; this.crowd.onMesh = (mesh, depth) => stage.casts([mesh], depth); this.country = new Country(stage, chart, SHELF, sky.dark)
    this.eye = eye ? eye(stage, map) : new Eye(stage, map); this.fx = new Fx(stage.scene, stage.light); this.plain = this.fx.domes.plain = plain; this.words = new Words(overlay, this.eye); this.pace = new Pace(cardless() ? LEAST : 0)
    const w = this.world = new World(engine, stage, this.crowd, this.fx, this.eye, this.land, chart, this.country, new Roster(FAMILIES), this.words, finery)
    w.grand = grand; w.trails = new Trails(w); w.debris = new Debris(w); w.fallen = new Fallen(w); w.towers = new Towers(w); w.foes = new Foes(w); w.allies = new Allies(w); w.shots = new Shots(w); w.place = new Place(w); w.zones = new Zones(w); w.arts = new Arts(w); w.allies.lift = id => w.arts.sunk(id)
    this.sky = new Sky(w, sky, map.scene.weather); this.signs = w.signs = new Signs(w); this.aim = new Aim(w); this.events = new Events(w, this); this.extras = [...EXTRAS, ...extras].map(Make => new Make(w)); this.events.more = together(this.extras); this.events.also = together(this.extras, 'also'); for (const x of this.extras) if ('texts' in x) x.texts = this
    const dress = this.extras.filter(x => x.guise); if (dress.length) w.foes.guise = (en, f) => { for (const x of dress) { const look = x.guise!(en, f); if (look) return look } return null }
    this.fx.reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; this.simTime = engine.time; this.tree = strangeTree(engine.level)
    this.events.arrivals = tier => { const { level, wave } = engine; if (tier < 3 || this.dropped === wave || this.fx.reduced) return; const last = level.endless ? level.bossTeams && (wave + 1) % CHAPTER_INTERVAL === 0 : wave >= engine.waveCount - 1 && level.region >= 4; if (last) { this.dropped = wave; this.eye.drop() } }
    this.expect(engine.wave); this.expect(engine.wave + 1)
  }

  /** Everybody puts on something else, for the fitting room; what is left of the fight before is swept away with it. */
  redress(finery: Finery) { const { world: w } = this; this.time += SWEPT; w.now = this.time; w.fx.halt(); w.foes.all.clear(); w.fallen.clear(); w.debris.clear(); w.shots.clear(); w.finery = finery; w.towers.redress(); w.allies.redress(); w.place.redress(); for (const x of this.extras) x.redress?.() }

  // ---- the camera -------------------------------------------------------------------------------------------
  get follow() { return this.eye.follow } set follow(v) { this.eye.follow = v }
  get distance() { return this.eye.distance } set distance(v) { this.eye.distance = v }
  get minDistance() { return this.eye.minDistance }
  get maxDistance() { return this.eye.maxDistance }
  /** The page tells the pixels that a panel covers; the eye wants shares of the picture. */
  get cover() { return this.covered } set cover(v) { this.covered = v; this.eye.cover = { right: v.right / this.eye.width, bottom: v.bottom / this.eye.height } }
  private covered = { right: 0, bottom: 0 }; private width = 1; private height = 1
  resize(width: number, height: number) { this.width = max(1, width); this.height = max(1, height); this.sharpen(); this.eye.resize(this.width, this.height); this.cover = this.covered }
  private sharpen() { const { engine, quality } = this.stage, ratio = this.ratio = min(window.devicePixelRatio || 1, [1, 1.25, 1.75, 2][quality]) * [1, .86, .72, .58][this.pace.down]; engine.setHardwareScalingLevel(1 / ratio); engine.setSize(Math.round(this.width * ratio), Math.round(this.height * ratio)) }
  zoom(factor: number) { this.eye.zoom(factor) }
  pan(dx: number, dy: number) { this.eye.pan(dx, dy) }
  focus(x: number, z: number) { this.eye.focus(x, z) }
  groundAt(x: number, y: number) { return this.eye.groundAt(x, y) }

  // ---- what the pointer is on ----------------------------------------------------------------------------------
  pick(x: number, y: number): Pick {
    const ground = this.groundAt(x, y), out: Pick = { ground, castle: false, pad: -1, tower: null, hero: false, enemy: -1, node: -1, wonder: -1 }; if (!ground) return out
    const { engine: e, world: w, eye, spot, spot2 } = this, { map } = e.level, touch = this.width < 900 ? 1.25 : 1, h = e.hero.unit
    const wonders = (first: boolean) => { for (const q of this.extras) if (out.wonder < 0) out.wonder = q.wonderAt?.(ground, x, y, touch, first) ?? -1 }; wonders(true)
    if (!h.dead && hypot(h.x - ground.x, h.z - ground.z) < 1.05 * touch) out.hero = true
    let best = 1.1 * touch
    map.pads.forEach((p, i) => { if (e.padState[i] === 'hidden' || e.padState[i] === 'gone') return; const d = hypot(p.x - ground.x, p.z - ground.z); if (d < PAD_RADIUS * touch + .2 && d < best + .4) { out.pad = i; out.tower = e.towers[i]; best = d } })
    // Tall towers can be hit anywhere between foot and top, and whatever a badge hangs over by the badge.
    if (out.pad < 0) for (const t of e.towers) { if (!t) continue; const foot = eye.screenOf(t.x, .5, t.z, spot), top = eye.screenOf(t.x, w.towers.tallAt(t.pad) - .5, t.z, spot2), rise = max(1, foot.y - top.y), k = clamp((foot.y - y) / rise); if (hypot(foot.x + (top.x - foot.x) * k - x, foot.y - rise * k - y) < 28 * touch) { out.pad = t.pad; out.tower = t } }
    if (out.pad < 0) map.pads.forEach((p, i) => { const ruined = e.padState[i] === 'ruined'; if (!e.jamOf(i) && !ruined) return; const s = eye.screenOf(p.x, ruined ? 1.2 : e.towers[i] ? w.towers.tallAt(i) * .8 : 1.4, p.z, spot); if (hypot(s.x - x, s.y - y) < 30 * touch) { out.pad = i; out.tower = e.towers[i] } })
    if (out.pad < 0) wonders(false); if (out.pad < 0 && !out.hero) out.castle = this.onCastle(ground.x, ground.z)
    let near = .9 * touch; const far = eye.distance
    for (const f of w.foes.all.values()) { if (f.e.dead) continue; const s = eye.screenOf(f.x, f.y + f.tall * .5, f.z, spot), wide = f.giant ? max(f.giant.w, f.giant.h) * .42 * eye.scale / far : 0, d = hypot(s.x - x, s.y - y) / max(18, 40 * 26 / far, wide) * .9; if (d < near) { near = d; out.enemy = f.e.id } }
    let node = Infinity; const reach = max(20, 30 * 26 / far) * touch
    for (const n of e.nodes) { if (!n.alive) continue; const flat = hypot(n.x - ground.x, n.z - ground.z), s = eye.screenOf(n.x, n.h * .55, n.z, spot), page = hypot(s.x - x, s.y - y), d = flat < (n.r + .45) * touch ? flat : page < reach ? page / reach * (n.r + .45) : Infinity; if (d < node) { node = d; out.node = n.id } }
    return out
  }
  /** The line of sight against the box the castle fills. */
  private onCastle(gx: number, gz: number) {
    const { at } = this.eye, { castle } = this.engine.level.map.scene, { hw, hd } = CASTLES[castle.style], yaw = yawOf(castle.rot), c = Math.cos(yaw), s = Math.sin(yaw), local = (x: number, z: number): [number, number] => { const dx = x - castle.x, dz = z - castle.z; return [dx * c + dz * s, dz * c - dx * s] }
    const [ax, az] = local(at.x, at.z), [bx, bz] = local(gx, gz), from = [ax, at.y, az], way = [bx - ax, -at.y, bz - az], low = [-hd * .9, 0, -hw * .9], high = [hd * .9, this.world.place.keep.tall * .82, hw * .9]; let t0 = 0, t1 = 1
    for (let k = 0; k < 3; k++) { if (Math.abs(way[k]) < 1e-6) { if (from[k] < low[k] || from[k] > high[k]) return false; continue } const a = (low[k] - from[k]) / way[k], b = (high[k] - from[k]) / way[k]; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)) } return t0 <= t1
  }
  wakeTree() { const node = this.engine.nodes[this.tree]; if (!node?.alive) return; this.world.place.chop(node.id); this.fx.star(node.x, node.h, node.z, 1.6, 0xffdb56, .4); this.fx.ring(node.x, node.z, .25, 1.4, 0xffe27a, .5); this.fx.rise(node.x, node.z, .9, 0xffe27a, 12, .4, 1.4) }
  markMove(x: number, z: number) { this.aim.moved(x, z) }
  setSelection(s: Selection) { this.world.chosen = s; const p = (s.pad ?? -1) >= 0 ? this.engine.level.map.pads[s.pad!] : null; this.eye.place = p ? { x: p.x, z: p.z } : null }

  // ---- the picture ---------------------------------------------------------------------------------------------
  handle(events: GameEvent[]) { if (events.length) { for (const ev of events) if (ev.t === 'wave') { this.expect(ev.index); this.expect(ev.index + 1) } this.events.handle(events) } }
  frame(dt: number) {
    const real = performance.now(); if (this.last && dt > 0 && this.pace.frame((real - this.last) / 1000)) this.sharpen(); this.last = real
    const { world: w, stage, eye, fx, crowd, engine } = this, h = engine.hero.unit; this.time += dt; w.now = this.time; w.dt = dt; w.step = engine.time - this.simTime; this.simTime = engine.time; w.feet.length = 0; eye.tall.length = 0
    eye.frame(dt, h.dead ? null : h, fx.trauma); stage.light.tick(w.now)
    const v = stage.scene.getTransformMatrix(), at = stage.camera.position; crowd.begin(v, at); this.country.draw(v, at, crowd, w.now, dt); fx.begin(w.now, dt, eye.at)
    w.place.frame(); w.zones.frame(); w.arts.frame(); w.towers.frame(); w.foes.frame(); w.allies.frame(); w.shots.frame(); w.debris.frame(); w.fallen.frame(); w.trails.frame(); for (const x of this.extras) x.frame?.(); this.events.frame(); if (!this.plain) { this.signs.frame(); this.aim.frame() } this.sky.frame()
    this.land.tick(w.now, w.feet, eye.distance); crowd.end(); const width = stage.engine.getRenderWidth(), height = stage.engine.getRenderHeight(); fx.end(width, height, eye.scale * this.ratio, this.ratio); this.signs.end(width, height, this.ratio); this.words.frame(w.now)
    stage.scene.render(); this.cost += (performance.now() - real - this.cost) * .05; this.ahead()
  }

  // ---- so that nobody waits for a model --------------------------------------------------------------------------
  /** Whoever comes in this wave is forged before he sets foot on the road. */
  private expect(wave: number) {
    const { engine, world: w } = this; if (wave < 0 || wave >= engine.waveCount) return; const def = engine.waveAt(wave); if (!def) return
    for (const g of def.groups) { if (this.made.has(g.kind)) continue; this.made.add(g.kind); const d = ENEMIES[g.kind]; if (d) this.coming.push(() => w.roster.foe(d.chapterModels?.[0] ?? d.model)) }
    for (const x of this.extras) for (const make of x.soon?.(wave) ?? []) this.coming.push(() => { make(); return null })
  }
  private ahead() { const next = this.coming.shift(); if (!next) return; const model = next(); if (model) this.crowd.warm([model], 1) }
  get state() { return { down: this.pace.down, quality: this.stage.quality, cost: this.cost, triangles: this.crowd.triangles + this.country.cast.triangles, figures: this.crowd.seen, fallen: this.world.fallen.many, weather: this.climate } }
  dispose() { for (const x of this.extras) x.dispose?.(); this.sky.dispose(); this.signs.dispose(); this.words.dispose(); this.fx.dispose(); this.country.dispose(); this.crowd.dispose(); this.land.dispose(); this.stage.dispose() }
}
export type { AimShape }
