// The codex and the fitting room: everything is shown on a real piece of ground by the rules of the game. A boss really casts and changes
// his shape, a tower really fires in the dress it is trying on.
import { BOSSES } from '../../hero-towers/bosses'
import { Engine, type Enemy, STEP } from '../../hero-towers/engine'
import { baseRanks, type HeroId, HEROES, heroStats, heroXpFor, kitOf } from '../../hero-towers/hero'
import type { Reward } from '../../hero-towers/rewards'
import { TOWER_ORDER, TOWERS } from '../../hero-towers/towers'
import type { TowerKind } from '../../hero-towers/types'
import type { ExtraMaker } from '../battle/extra'
import { KingdomView, skinOf } from '../battle/view'
import type { Finery } from '../battle/world'
import type { Quality } from '../scene/stage'
import { Heaven } from '../title/heaven'
import { Orbit } from './orbit'
import { CASTLE, MIDDLE, PAD, plazaLevel, STAND } from './plaza'

const { random, max, min, hypot, sin, cos } = Math
export type Act = 'idle' | 'attack' | 'cast' | 'transform'
interface Exhibit { step(): void; /** Tells the eye what has to be in the picture. */ focus(eye: Orbit): void; act?(act: Act): void }
const NOTHING: Finery = { heroes: {}, towers: {}, kill: undefined, aura: undefined } as unknown as Finery
/** Metres along the ring from its far end to the spot where the hero stands. */
const HALFWAY = .5
export class Showroom {
  readonly engine: Engine; readonly view: KingdomView; readonly eye: Orbit; readonly long: number
  readonly heaven: Heaven; private shown: Exhibit | null = null; private late = 0; private readonly calm: boolean
  constructor(canvas: HTMLCanvasElement, { quality, calm = false, keep, extras }: { quality: Quality; calm?: boolean; keep?: boolean; extras?: readonly ExtraMaker[] }) {
    const engine = this.engine = new Engine({ ...plazaLevel(), towers: [...TOWER_ORDER] }, 7, { hero: { id: 'knight', xp: heroXpFor(20) } }); engine.gold = 1e12; this.calm = calm; this.long = engine.paths[0].length
    let eye!: Orbit; this.view = new KingdomView(canvas, null, engine, { quality, keep, ...(extras && { extras }), finery: NOTHING, plain: true, eye: (stage, map) => eye = new Orbit(stage, map) }); this.eye = eye; this.heaven = new Heaven(this.view.stage)
    const { light, fallen } = this.view.world; light.mood({ sun: '#ffd9ae', sky: '#b9c4ea', ground: '#86765c', haze: '#c4a8a4', way: [-.62, .62, .55], strength: 1.6 }); light.air.y = .012; fallen.vivid = false; this.view.world.fx.reduced = calm; eye.sway = calm ? 0 : .16; this.hide()
  }
  /** Where something on the ring is, by the share of the way round. */
  spot(share: number) { return this.long * share }
  /** The heroine goes out of sight. */
  hide() { const { hero } = this.engine; hero.unit.dead = true; hero.respawnT = 1e9; hero.unit.x = -40; hero.unit.z = -40; this.view.world.allies.redress() }
  /** Everybody leaves, without a fight, and takes along whatever he laid, sent or cast. */
  clear() {
    const { engine: e } = this; for (const en of e.enemies) en.dead = true; e.towers[0] = null
    for (const left of [e.units, e.projectiles, e.zones, e.mines, e.barriers, e.balloons, e.runners, e.posts, (e as unknown as { delayed: unknown[] }).delayed]) left.length = 0
    e.padJams[0] = null; e.warpT = e.rallyT = 0; this.hide(); e.step(); e.drainEvents(); this.late = 0
  }
  show(make: (() => Exhibit) | null, finery: Finery = NOTHING) { this.clear(); this.view.redress(finery); this.shown = make?.() ?? null; this.eye.jump(); for (let k = 0; k < 12; k++) this.step(); this.view.handle(this.engine.drainEvents()) }

  boss(kind: string) { const show = { made: null as BossShow | null }; this.show(() => show.made = new BossShow(this, kind)); this.eye.rest(-.38, .16); return show.made! }
  reward(item: Reward, plain = false) {
    const skin = plain ? undefined : skinOf(item), finery = { heroes: {}, towers: {} } as Finery; if (skin) { if (item.hero) finery.heroes[item.hero] = skin; else if (item.tower) finery.towers[item.tower] = skin; else if (item.kind === 'castle') finery.castle = skin } if (item.kind === 'kill') finery.kill = item; if (item.kind === 'aura') finery.aura = item
    const { eye } = this; this.show(() => item.hero ? new HeroShow(this, item.hero) : item.tower ? new TowerShow(this, item.tower) : item.kind === 'castle' ? new CastleShow(this) : item.kind === 'kill' ? new KillShow(this) : new HeroShow(this, 'knight', true), finery)
    eye.rest(item.hero ? .5 : item.kind === 'castle' ? .35 : .3, item.kind === 'aura' ? .82 : item.tower ? .36 : .2)
  }
  act(act: Act) { this.shown?.act?.(act) }
  private step() { const { engine: e } = this, u = e.hero.unit; if (!u.dead) u.hp = u.maxHp; for (const q of e.units) q.hp = q.maxHp; this.shown?.step(); e.step() }
  frame(dt: number) {
    this.late = min(.12, this.late + dt); while (this.late >= STEP) { this.late -= STEP; this.step() }
    this.shown?.focus(this.eye); this.view.handle(this.engine.drainEvents().filter(ev => ev.t !== 'leak' && ev.t !== 'boss')); this.heaven.frame(dt, this.calm); this.view.frame(dt)
  }
  resize(width: number, height: number) { this.view.resize(width, height) }
  dispose() { this.heaven.dispose(); this.view.dispose() }
}

/** Marches round the ring; soldiers block him when he shall fight, and he starts over when he has changed his shape. */
export class BossShow implements Exhibit {
  en!: Enemy; phase: 1 | 2 = 1; onPhase: ((phase: 1 | 2) => void) | null = null; private doing: Act = 'idle'; private t = 0; private told = 1; private high = 1; private wide = 1
  constructor(private readonly room: Showroom, private readonly kind: string) { this.guard(); this.enter(room.spot(HALFWAY - .06)) }
  /** A barracks in the middle of the ring sends the men he fights. */
  private guard() { const { engine: e } = this.room; e.build(0, 'barracks'); const t = e.towers[0]!; for (let k = 1; k < 4; k++) e.upgrade(t.id); t.buildT = t.works = 0 }
  private enter(dist: number) {
    const { engine: e, view } = this.room; if (this.en) { this.en.dead = true; view.world.foes.all.delete(this.en.id) } const en = this.en = e.spawnEnemy(this.kind, 0, dist, 0); en.bounty = 0; en.maxHp = 1e9; en.hp = en.maxHp * .9; if (en.duel) en.duel.cooldown = 9; this.t = 0; this.shape()
  }
  private shape() { const { duel } = this.en; if (duel && this.phase === 2) { duel.phase = 2; duel.ascendT = 0; this.en.hp = this.en.maxHp * .45 } }
  set(phase: 1 | 2, act: Act) { if (phase === this.phase && act === this.doing) return; const other = phase !== this.phase || act === 'transform' || this.doing === 'transform'; this.phase = phase; this.doing = act; this.t = 0; if (other) { if (act === 'transform') this.phase = 1; this.enter(this.en.dist) } if (act === 'cast' && this.en.duel && !this.en.duel.cast) this.en.duel.cooldown = .15 }
  act(act: Act) { this.set(this.phase, act) }
  step() {
    const { room, en, doing } = this, { engine: e } = room, { duel } = en; this.t += STEP; if (en.dist > room.long - 1.2) en.dist = .3
    if (doing === 'transform') { if (this.t > 1.2 && duel?.phase === 1) en.hp = en.maxHp * .49; else if (this.t > 4.9) this.enter(en.dist) } else en.hp = en.maxHp * (this.phase === 1 ? .9 : .45)
    if (duel && !duel.cast) { if (doing !== 'cast') duel.cooldown = 9; else if (duel.cooldown > 1.7) duel.cooldown = 1.7 }
    // His sparring partners stand before him, or at ease in the middle.
    const ahead = doing === 'attack', tower = e.towers[0], far = 1.35 + en.def.height * .2; if (tower) { tower.rallyX = ahead ? en.x + sin(en.heading) * far : MIDDLE.x; tower.rallyZ = ahead ? en.z + cos(en.heading) * far : MIDDLE.z - 1.6 }
    e.units.forEach((u, k) => {
      const a = en.heading + (k - 1) * .5; u.anchorX = ahead ? en.x + sin(a) * far : MIDDLE.x + (k - 1) * .9; u.anchorZ = ahead ? en.z + cos(a) * far : MIDDLE.z - 1.6 + (k % 2) * .5
      if (ahead ? hypot(u.x - en.x, u.z - en.z) > 5 : this.t < .3) { const away = ahead ? 1.4 : 0; u.x = u.anchorX + sin(a) * away; u.z = u.anchorZ + cos(a) * away }
    })
    // Whoever he called leaves again after a while.
    for (const o of e.enemies) if (o !== en && o.age > 5) o.dead = true
    const now = duel?.phase ?? 1; if (now !== this.told) { this.told = now; this.onPhase?.(now) }
  }
  focus(eye: Orbit) {
    const { en, room } = this, f = room.view.world.foes.get(en.id); if (f) { this.high += (f.tall - this.high) * .2; this.wide += (max(f.wide, f.giant ? f.giant.w * .5 : 0) - this.wide) * .2 }
    const more = this.doing === 'cast' ? 1.5 : this.doing === 'attack' ? 1.18 : 1.05; eye.goal.x = f?.x ?? en.x; eye.goal.z = f?.z ?? en.z; eye.goal.y = (f?.y ?? 0) + this.high * .5; eye.goal.high = max(.9, this.high * .58) * more; eye.goal.wide = max(.9, this.wide * 1.15) * more
  }
}

/** The foes that come along when a hero or a tower shall show what it can do. */
class Foes {
  private left = 0; private pour = 0
  constructor(private readonly room: Showroom, private readonly from: number, private readonly wide: number) {}
  call(many: number) { this.left = many; this.pour = 0 }
  step(until: number) {
    const { engine: e, long } = this.room; if (this.left > 0 && (this.pour -= STEP) <= 0) { this.pour = .16; this.left--; const en = e.spawnEnemy(['grunt', 'pikeling', 'orc'][this.left % 3], 0, long * this.from - random() * 1.4, (random() - .5) * this.wide); en.bounty = 0; en.maxHp *= 1.4; en.hp = en.maxHp }
    for (const en of e.enemies) if (!en.dead && en.dist > long * until) e.damage(en, 1e15, 'physical', e.towers[0], 1)
  }
}
class HeroShow implements Exhibit {
  private readonly foes: Foes; private wait = -1; private turn = 0
  constructor(private readonly room: Showroom, id: HeroId, private readonly aura = false) {
    const { engine: e } = room, h = e.hero, u = h.unit, stats = heroStats(20, id), kit = kitOf(id, true), ranks = baseRanks(id, 20, kit); for (const k of kit) ranks[k] = max(2, ranks[k])
    ;(e as unknown as { kit: typeof kit }).kit = kit; Object.assign(h, { id, def: HEROES[id], level: 20, ranks, cds: Object.fromEntries(kit.map(k => [k, 0])), respawnT: 0, order: null, dragonT: 0, home: { ...STAND } }); Object.assign(u, { dead: false, x: STAND.x, z: STAND.z, hp: stats.hp, maxHp: stats.hp, dmg: stats.dmg, armor: stats.armor, interval: stats.interval, speed: stats.speed, heading: 1.0 })
    this.foes = new Foes(room, HALFWAY - (h.def.base.rangedRange ? .135 : .085), 1.4); room.view.world.allies.redress()
  }
  act(act: Act) { this.foes.call(act === 'cast' ? 6 : 4); this.wait = act === 'cast' ? .85 : -1 }
  step() {
    const { room } = this, { engine: e } = room, h = e.hero; if (!e.enemies.length && !h.order && hypot(h.unit.x - STAND.x, h.unit.z - STAND.z) < .4) h.unit.heading = 1
    this.foes.step(HALFWAY + .03); if (this.wait > 0 && (this.wait -= STEP) <= 0) { const foe = e.enemies.find(o => !o.dead), id = e.kit[this.turn++ % e.kit.length]; h.cds[id] = 0; e.castSkill(id, foe?.x ?? STAND.x + 2, foe?.z ?? STAND.z) }
  }
  focus(eye: Orbit) { const { hero } = this.room.view.world.allies, { goal } = eye, busy = this.room.engine.enemies.length > 0, tall = hero?.tall ?? 1.7; goal.x = hero?.x ?? STAND.x; goal.z = hero?.z ?? STAND.z; goal.y = this.aura ? .25 : tall * .54; goal.high = this.aura ? 1.35 : tall * (busy ? .95 : .66); goal.wide = this.aura ? 1.6 : busy ? 1.75 : .95 }
}
class TowerShow implements Exhibit {
  private readonly foes: Foes; private wait = -1
  constructor(private readonly room: Showroom, kind: TowerKind) {
    const { engine: e } = room; e.build(0, kind); const t = e.towers[0]!, spec = TOWERS[kind].specs[0]; for (let k = 1; k < 4; k++) e.upgrade(t.id); if (spec) { e.chooseSpec(t.id, spec.id); for (const s of spec.skills) for (let k = 0; k < 3; k++) e.upgradeSkill(t.id, s.id) } t.buildT = t.works = 0; this.foes = new Foes(room, HALFWAY - .16, 1.8)
  }
  act(act: Act) { this.foes.call(9); this.wait = act === 'cast' ? 1.3 : -1 }
  step() { const t = this.room.engine.towers[0]; this.foes.step(HALFWAY + .12); if (t && this.wait > 0 && (this.wait -= STEP) <= 0) t.activeT.fill(0) }
  focus(eye: Orbit) { const { view, engine } = this.room, tall = view.world.towers.tallAt(0), { goal } = eye, busy = engine.enemies.length > 0; goal.x = PAD.x + (busy ? .4 : 0); goal.z = PAD.z + (busy ? 1 : 0); goal.y = tall * .46; goal.high = tall * (busy ? .72 : .6); goal.wide = busy ? 3.4 : 1.7 }
}
class CastleShow implements Exhibit {
  constructor(private readonly room: Showroom) { room.engine.castleLevel = 4; room.view.world.place.redress() }
  step() {}
  focus({ goal }: Orbit) { const { tall } = this.room.view.world.place.keep; goal.x = CASTLE.x; goal.z = CASTLE.z; goal.y = tall * .44; goal.high = tall * .6; goal.wide = 4 }
}
/** One after the other falls, so that the mark over them can be seen. */
class KillShow implements Exhibit {
  private t = .4
  constructor(private readonly room: Showroom) {}
  step() {
    const { engine: e, long } = this.room; for (const en of e.enemies) if (!en.dead && en.age > .75) e.damage(en, 1e15, 'physical', null, 1)
    if ((this.t -= STEP) <= 0) { this.t = 1.15; const en = e.spawnEnemy(['grunt', 'orc', 'pikeling'][Math.floor(random() * 3)], 0, long * HALFWAY + (random() - .5), (random() - .5) * 1.2); en.bounty = 0 }
  }
  focus({ goal }: Orbit) { goal.x = STAND.x; goal.z = STAND.z; goal.y = 1.05; goal.high = 1.25; goal.wide = 1.6 }
}
export const isBoss = (kind: string) => !!BOSSES[kind]
