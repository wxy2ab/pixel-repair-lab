// Plays the wonder of a map: who may do what and when, the hero's work beside it, and what comes of it on the road. The rules of
// each riddle and mechanism are in wonderPlay.ts, their numbers in wonders.ts. Nothing here draws from the engine's random
// numbers, so a wave is the same whether or not somebody rings a bell. A mechanism takes a share of a foe's full health past all
// armour and arts: it is the answer to every rival, held back only by the time it needs to be ready again.
import type { Barrier, Enemy, HeroState, Phase, Tower, Unit } from './engine'
import type { BarrierKind, HeroSkillId } from './hero'
import { ROAD_HALF, seeded } from './maps'
import { tx, type LevelDef, type Point, type SoldierModel, type Text, type TowerKind, type WonderPlace } from './types'
import { RULES, type Rule } from './wonderPlay'
import {
  actsOf, wonderGold, WONDERS, type ActDef, type Dazing, type Deed, type Falling, type Flooding, type Mark, type Play, type Raining, type Rolling,
  type SpotDef, type Striking, type Sweeping, type WonderDef,
} from './wonders'

/** One place of a wonder during a battle. */
export interface Spot extends WonderPlace {
  i: number; def: SpotDef; acts: ActDef[]
  /** Whether it glows, how far it is built, loaded or fed, its own clock, its gauge from 0 to 1, which way it is turned. */
  lit: boolean; stage: number; t: number; gauge: number; turn: number
  mark: Mark | null
  /** Seconds until it can act again, out of how many. */
  cool: number; coolMax: number
  /** How often each act was used here. */
  used: number[]
  /** Nothing is left to do here: opened, burnt down, sealed. */
  gone: boolean
  /** An ally's tower stands beside it. */
  manned: boolean
  line: Text | null
}
/** `ready`: he only takes his place there, to act at the right moment. */
export interface Job { spot: number; act: number; t: number; need: number; paid: number; begun: boolean; ready: boolean }
export interface Roller {
  id: number; what: Rolling; path: number; dist: number; from: number; to: number; speed: number
  x: number; z: number; dx: number; dz: number; hits: number; mass: number
}
export interface Flood { id: number; what: Flooding; pts: { x: number; z: number; dx: number; dz: number }[]; t: number; dur: number }
/** Where a deed happens: on the road beside a spot. */
export interface Place { spot: number; path: number; along: number; x: number; z: number }
type Xyz = { x: number; y: number; z: number }
export type WonderEvent = { t: 'wonder' } & (
  /** The hero sets to work, the act is done, or it was the wrong touch. */
  | { on: 'work' | 'act' | 'wrong'; spot: number; act: string }
  | { on: 'solved' | 'ready' | 'note'; spot: number }
  | { on: 'news'; text: Text; tone: 'good' | 'bad' | 'plain'; spot: number }
  | { on: 'fall'; what: Falling; x: number; z: number; r: number; dur: number; heading: number; spot: number }
  | { on: 'land'; what: Falling; x: number; z: number; r: number; heading: number }
  | { on: 'gate'; what: 'portcullis' | 'gap'; x: number; z: number; heading: number; hold: number }
  | { on: 'open'; what: string; x: number; z: number }
  | { on: 'sweep'; what: Sweeping; pts: { x: number; z: number; dx: number; dz: number }[]; x: number; z: number }
  | { on: 'daze'; what: Dazing; x: number; z: number; r: number; spot: number }
  | { on: 'bolt'; what: Striking; x: number; z: number; to: Xyz[] }
  | { on: 'drop'; what: Raining; x: number; z: number; to: Xyz }
  | { on: 'gust'; x: number; z: number; r: number }
  | { on: 'crash'; what: Rolling; x: number; z: number; end: boolean }
  | { on: 'gold' | 'lives'; amount: number; x: number; z: number }
  | { on: 'ally'; tower: TowerKind | null; x: number; z: number }
  | { on: 'bless'; x: number; z: number; dur: number }
  | { on: 'back' | 'lure'; to: Xyz[]; x: number; z: number }
  | { on: 'bare'; x: number; z: number }
)

/** What the wonder sees of the battle. */
export interface WonderField {
  readonly level: LevelDef
  readonly n: number
  readonly phase: Phase
  readonly time: number
  readonly wave: number
  readonly waveCount: number
  gold: number
  lives: number
  readonly maxLives: number
  readonly hero: HeroState
  readonly units: Unit[]
  readonly enemies: Enemy[]
  readonly towers: (Tower | null)[]
  readonly barriers: Barrier[]
  readonly stats: { earned: number; leaked: number }
}
/** What it can have the battle do. */
export interface WonderHands {
  emit(event: WonderEvent): void
  later(t: number, run: () => void): void
  road(path: number, d: number): { x: number; z: number; dx: number; dz: number }
  length(path: number): number
  walk(to: Point): boolean
  /** Takes health past armour and arts. */
  crush(e: Enemy, amount: number): void
  shove(e: Enemy, d: number): void
  sendBack(e: Enemy): void
  /** It turns round and walks back the way it came for a while; nobody holds it up. */
  turn(e: Enemy, t: number, pace: number): void
  stun(e: Enemy, t: number): void
  slow(e: Enemy, f: number, t: number): void
  root(e: Enemy, t: number): void
  /** Whether nothing on the road can touch it now, whether nobody can move it, and whether fire only does it good. */
  slips(e: Enemy): boolean
  firm(e: Enemy): boolean
  bathes(e: Enemy, dt: number): boolean
  bare(t: number): void
  block(what: NonNullable<Barrier['wonder']>, kind: BarrierKind, at: Place, life: number): Barrier
  unblock(b: Barrier): void
  squad(at: Place, i: number, d: Extract<Deed, { do: 'squad' }>): void
  spawn(kind: string, at: Place, i: number): void
  guard(pad: number, tower: TowerKind, level: number, spec: string | null, ranks: Record<string, number>): void
  dismiss(pad: number): void
  echo(at: Place): boolean
  lastSkill(): HeroSkillId | null
}

/** Bosses are too big to be crushed: what a blow takes of a lesser, a greater and a final boss. */
const ON_BOSS = [1, .12, .08, .05]
/** Seconds something needs to come down, before any fuse. */
const FALL: Record<Falling, number> = { boulder: .55, pillar: .8, icehole: .1, blast: .05, steam: .05, lightning: .05, fireball: .7 }
/** What fire does to those who live in it. */
const HOT = new Set<Flooding>(['lava', 'fire', 'birdfire'])
const NONE: readonly Deed[] = []
const near2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz)
const round = (v: number) => Math.max(1, Math.ceil(v))
export const seconds = (v: number): Text => tx(`还要 ${round(v)} 秒`, `Ready in ${round(v)} s`)

interface FloodState extends Flood { deed: Extract<Deed, { do: 'flood' }>; touched: Set<number> }
interface RollerState extends Roller { deed: Extract<Deed, { do: 'roll' }>; done: Set<number> }

export class WonderWorks {
  readonly def: WonderDef
  readonly spots: Spot[]
  readonly rng: () => number
  solved = false
  /** Touches so far, the rule's own clock, a number of its own and the answer it keeps. */
  step = 0; clock = 0; value = 0
  picks: number[] = []
  marks: Mark[] = []
  known = new Set<string>()
  /** Seconds until what a solved riddle opened can act again. */
  cool = 0; coolMax = 0
  job: Job | null = null
  rollers: RollerState[] = []
  floods: FloodState[] = []
  /** What it does for the towers and the purse: damage, rate and bounty. `glow` is a rule's own part, such as burning lamps. */
  might = 1; haste = 1; bounty = 1
  glow = 1
  private blessings: { dmg: number; rate: number; bounty: number; t: number }[] = []
  private scorched = new Map<Enemy, { rate: number; t: number }>()
  private guests: { pad: number; spot: number; t: number }[] = []
  private hushed = 0
  private cut = 1
  private nextId = 1
  private readonly rule: Rule<Play>
  private readonly paths = new Map<string, Flood['pts']>()

  constructor(readonly field: WonderField, readonly act: WonderHands, seed: number) {
    const site = field.level.map.wonder!
    this.def = WONDERS[site.of]
    this.rng = seeded(seed * 6151 + site.of * 7919 + 17)
    this.spots = site.spots.map((at, i) => ({
      ...at, i, def: this.def.spots[i], acts: actsOf(this.def, i), lit: false, stage: 0, t: 0, gauge: 0, turn: 0, mark: this.def.spots[i].mark ?? null,
      cool: 0, coolMax: 0, used: actsOf(this.def, i).map(() => 0), gone: false, manned: false, line: null,
    }))
    this.rule = RULES[this.def.play.kind] as Rule<Play>
    this.rule.start?.(this, this.def.play)
  }

  // ------------------------------------------------------------------ what the player sees
  /** The acts on offer at a spot now. */
  offers(spot: Spot): number[] {
    const out: number[] = []
    spot.acts.forEach((act, a) => {
      if (act.when === 'solved' && !this.solved || act.when === 'unsolved' && this.solved || act.when === 'manned' && !spot.manned) return
      // An ally needs a free place to stand on, and only so many fit on a crowded map.
      if (act.deeds?.some(d => d.do === 'guard' || d.do === 'copy') && (spot.manned || spot.pad < 0)) return
      if (this.rule.offers && !this.rule.offers(this, spot, act)) return
      out.push(a)
    })
    return out
  }
  price(spot: Spot, a: number) {
    const act = spot.acts[a]
    if (act.cost === undefined) return 0
    const n = this.field.level.endless ? Math.min(80, 16 + this.field.wave * 1.6) : this.field.n
    return wonderGold(act.cost + (act.dearer ?? 0) * spot.used[a], n)
  }
  /** Gold a wonder pays out at this point of the campaign. */
  worth(n: number) { return wonderGold(n, this.field.level.endless ? Math.min(80, 16 + this.field.wave * 1.6) : this.field.n) }
  /** Seconds until this act is ready: its spot's own rest, or the one all spots share once a riddle is solved. */
  wait(spot: Spot, act: ActDef) { return act.when === 'solved' ? this.cool : act.uses && !act.cool ? 0 : spot.cool }
  /** Why the player cannot have this now, or null. */
  why(i: number, a: number): Text | null {
    const spot = this.spots[i], act = spot?.acts[a], f = this.field
    if (!act || f.phase === 'won' || f.phase === 'lost' || !this.offers(spot).includes(a)) return tx('现在用不了', 'Not now')
    if (spot.gone) return tx('这里已经没有了', 'Nothing is left here')
    // Hiring is a choice for a quiet hour. Everything else asks for a hero who leaves the fight, and there is none yet.
    if (f.phase === 'prep' && !act.deeds?.some(d => d.do === 'guard')) return tx('第一波出发后再动手', 'Once the first wave is out')
    const rule = this.rule.why?.(this, spot, act, this.def.play)
    if (rule) return rule
    if (act.uses && spot.used[a] >= act.uses) return tx('已经用过了', 'Already used')
    const left = this.wait(spot, act)
    if (left > 0) return seconds(left)
    if (act.deeds?.some(d => d.do === 'lives' && d.n < 0 && f.lives + d.n < 1)) return tx('命不够换了', 'Too few lives left')
    if (f.wave >= f.waveCount && act.deeds?.every(d => d.do === 'sabotage')) return tx('最后一波已经出发了', 'The last wave is already on its way')
    // An echo needs a sound and a reflection something to show, or the rest that follows would be paid for nothing.
    if (act.deeds?.some(d => d.do === 'echo') && !this.act.lastSkill()) return tx('先放一个英雄技能', 'Cast a hero skill first')
    if (act.deeds?.some(d => d.do === 'copy') && !this.dearest()) return tx('先建一座塔', 'Build a tower first')
    const price = this.price(spot, a)
    if (price > f.gold) return tx(`还差 ${price - Math.floor(f.gold)} 金币`, `${price - Math.floor(f.gold)} more gold`)
    if (act.work && f.hero.unit.dead) return tx('英雄倒下了', 'The hero is down')
    if (act.work && f.hero.dragonT > 0) return tx('龙形态干不了细活', 'Dragon claws are no good at this')
    return null
  }
  /** One line on how things stand at a spot. */
  say(spot: Spot): Text | null {
    const said = this.rule.say?.(this, spot, this.def.play)
    if (said) return said
    if (spot.gone) return tx('这里已经没有了', 'Nothing is left here')
    const left = Math.max(spot.cool, this.solved ? this.cool : 0)
    return left > 0 ? seconds(left) : null
  }
  /** Whether a spot has given all it had. */
  spent(spot: Spot) { return spot.acts.every((act, a) => !!act.uses && spot.used[a] >= act.uses) }
  /** How far a spot is with being ready again, 0 to 1. */
  charge(spot: Spot) {
    if (spot.cool > 0) return 1 - spot.cool / spot.coolMax
    if (this.solved && this.cool > 0 && spot.acts.some(a => a.when === 'solved')) return 1 - this.cool / this.coolMax
    return 1
  }
  /** Points along the road between two distances from a place, a metre apart. */
  stretch(at: Place, from: number, to: number) {
    const key = `${at.path}:${at.along.toFixed(2)}:${from}:${to}`
    let pts = this.paths.get(key)
    if (!pts) {
      const end = this.act.length(at.path)
      pts = []
      for (let d = Math.max(.5, at.along + from); d <= Math.min(end - .5, at.along + to) + .01; d += 1) pts.push({ ...this.act.road(at.path, d) })
      if (!pts.length) pts.push({ ...this.act.road(at.path, at.along) })
      this.paths.set(key, pts)
    }
    return pts
  }
  /** An earthquake has closed a piece of road, and everybody takes the bypass. The spots before and after it stand beside that one now,
   * so what rolls, blows and flows from them follows those who walk there. */
  reroute(base: number, alt: number, from: number, to: number, longer: number) {
    for (const s of this.spots) {
      if (s.path !== base || (s.along >= from && s.along < to)) continue
      if (s.along >= to) s.along += longer
      s.path = alt
    }
  }
  place(spot: Spot, shift = 0): Place {
    const along = Math.max(1, Math.min(this.act.length(spot.path) - 1, spot.along + shift))
    const { x, z } = this.act.road(spot.path, along)
    return { spot: spot.i, path: spot.path, along, x, z }
  }
  /** Foes on the stretch an act reaches now. */
  crowd(spot: Spot, act: ActDef) {
    if (!act.span) return this.field.enemies.length
    const pts = this.stretch(this.place(spot), act.span[0], act.span[1])
    let n = 0
    for (const e of this.field.enemies) if (!e.dead && this.on(pts, e, 1.7)) n++
    return n
  }
  /** Whether this is a moment not to miss: a good part of everybody on the road stands where it hurts. */
  ripe(spot: Spot, act: ActDef) {
    const all = this.field.enemies.length
    const n = this.crowd(spot, act)
    return act.span ? n >= 6 || (n >= 3 && n >= all * .3) : n >= 12
  }
  /** What somebody who knows the wonder well would do now, for the autopilot. */
  advice(): [spot: number, act: number] | null {
    if (this.job || this.field.phase !== 'play') return null
    const known = this.rule.hint?.(this, this.def.play)
    if (known !== undefined) {
      if (!known) return null
      const spot = this.spots[known[0]], a = spot.acts.findIndex(x => x.id === known[1])
      return a >= 0 && !this.why(known[0], a) ? [known[0], a] : null
    }
    let best: [number, number] | null = null, most = 0
    for (const spot of this.spots) for (const a of this.offers(spot)) {
      const act = spot.acts[a]
      if (this.why(spot.i, a) || this.price(spot, a) > this.field.gold * .5) continue
      const n = act.span ? this.crowd(spot, act) * 2 : this.field.enemies.length
      if (n > most && this.ripe(spot, act)) { best = [spot.i, a]; most = n }
    }
    return best
  }

  // ------------------------------------------------------------------ what the player does
  /** Pays for an act and sends the hero to see to it; what needs no hands happens at once. Null when it is under way. */
  use(i: number, a: number): Text | null {
    const why = this.why(i, a)
    if (why) return why
    const spot = this.spots[i], act = spot.acts[a], f = this.field
    if (act.work && !this.besides(spot)) {
      if (!this.act.walk(spot.stand)) return tx('英雄过不去', 'The hero cannot get there')
    } else if (act.work) this.act.walk({ x: f.hero.unit.x, z: f.hero.unit.z })
    const paid = this.price(spot, a)
    f.gold -= paid
    if (!act.work) { this.perform(spot, a); return null }
    // Where the moment counts he has to stand there first.
    this.job = { spot: i, act: a, t: 0, need: act.work, paid, begun: false, ready: this.def.play.kind === 'moment' && !this.besides(spot) }
    return null
  }
  private besides(spot: Spot) {
    const u = this.field.hero.unit
    return near2(u.x, u.z, spot.stand.x, spot.stand.z) < .8 * .8
  }
  /** The hero is called away: the work stops and what was paid comes back. */
  drop() {
    if (!this.job) return
    this.field.gold += this.job.paid
    this.job = null
  }
  /** One step of the hero's work at a spot he has reached. */
  work(dt: number) {
    const job = this.job!, spot = this.spots[job.spot], act = spot.acts[job.act], u = this.field.hero.unit
    // The tide may have come in while he walked.
    const why = this.rule.why?.(this, spot, act, this.def.play)
    if (why) { this.drop(); this.news(why, 'bad', spot); return }
    u.moving = false
    u.heading = Math.atan2(spot.x - u.x, spot.z - u.z)
    if (job.ready) { this.job = null; this.news(tx('英雄就位了，看准时机再动手', 'The hero is in place. Now wait for the moment'), 'plain', spot); return }
    if (!job.begun) { job.begun = true; this.act.emit({ t: 'wonder', on: 'work', spot: spot.i, act: act.id }) }
    if (job.t === 0 || Math.floor(job.t / .55) !== Math.floor((job.t + dt) / .55)) u.attackAnim = 0
    job.t += dt
    if (job.t < job.need) return
    this.job = null
    this.perform(spot, job.act)
  }
  /** Whether the hero is at work on this act now. */
  working(spot: Spot, id: string) { return !!this.job?.begun && this.job.spot === spot.i && spot.acts[this.job.act].id === id }

  private perform(spot: Spot, a: number) {
    const act = spot.acts[a]
    const deeds = this.rule.act ? this.rule.act(this, spot, act, this.def.play) : act.deeds ?? NONE
    spot.used[a]++
    if (deeds === null) { this.act.emit({ t: 'wonder', on: 'wrong', spot: spot.i, act: act.id }); return }
    this.act.emit({ t: 'wonder', on: 'act', spot: spot.i, act: act.id })
    if (deeds.length && act.cool) this.rest(spot, act.cool, act.when === 'solved')
    this.run(deeds, this.place(spot))
  }
  rest(spot: Spot, t: number, shared = false) {
    if (shared) this.cool = this.coolMax = t
    else spot.cool = spot.coolMax = t
  }
  solve(spot: Spot) {
    if (this.solved) return
    this.solved = true
    this.act.emit({ t: 'wonder', on: 'solved', spot: spot.i })
  }
  news(text: Text, tone: 'good' | 'bad' | 'plain', spot: Spot | number = 0) {
    this.act.emit({ t: 'wonder', on: 'news', text, tone, spot: typeof spot === 'number' ? spot : spot.i })
  }

  // ------------------------------------------------------------------ the passing of time
  /** Runs once a step while the battle does. */
  tick(dt: number) {
    for (const s of this.spots) if (s.cool > 0 && (s.cool -= dt) <= 0) { s.cool = 0; this.act.emit({ t: 'wonder', on: 'ready', spot: s.i }) }
    if (this.cool > 0 && (this.cool -= dt) <= 0) {
      this.cool = 0
      this.act.emit({ t: 'wonder', on: 'ready', spot: this.spots.find(s => this.offers(s).length)?.i ?? 0 })
    }
    this.rule.tick?.(this, dt, this.def.play)
    if (this.rollers.length) this.roll(dt)
    if (this.floods.length) this.flood(dt)
    if (this.scorched.size) this.smoulder(dt)
    for (const b of this.blessings) b.t -= dt
    if (this.blessings.some(b => b.t <= 0)) this.blessings = this.blessings.filter(b => b.t > 0)
    this.might = this.glow
    this.haste = this.bounty = 1
    for (const b of this.blessings) { this.might *= b.dmg; this.haste *= b.rate; this.bounty = Math.max(this.bounty, b.bounty) }
    for (const g of this.guests) if ((g.t -= dt) <= 0) { this.spots[g.spot].manned = false; this.act.dismiss(g.pad) }
    if (this.guests.some(g => g.t <= 0)) this.guests = this.guests.filter(g => g.t > 0)
  }
  /** A wave steps off. Returns what is left of its health. */
  wave() {
    if (this.hushed > 0) this.hushed--
    this.rule.wave?.(this, this.def.play)
    const cut = this.cut
    this.cut = 1
    return cut
  }
  /** Health the next wave will come with, once its stew has been spoilt. */
  get nextCut() { return this.cut }
  /** Whether nobody scouts for the enemy's strategist now. */
  get quiet() { return this.hushed > 0 }
  /** Seconds the longest blessing still lasts. */
  get blessed() { return this.blessings.reduce((t, b) => (b.t < 1e6 ? Math.max(t, b.t) : t), 0) }

  // ------------------------------------------------------------------ deeds
  run(deeds: readonly Deed[], at: Place) { for (const d of deeds) this.deed(d, at) }

  private part(e: Enemy) { return ON_BOSS[e.def.boss ?? 0] }
  /** A blow for a share of full health. */
  private hit(e: Enemy, share: number) { if (share > 0) this.act.crush(e, e.maxHp * share * this.part(e)) }
  private on(pts: Flood['pts'], e: Enemy, r: number) {
    for (const p of pts) if (near2(p.x, p.z, e.x, e.z) <= r * r) return true
    return false
  }
  private reached(e: Enemy, air: boolean) { return !e.dead && (air || !e.def.flying) && !this.act.slips(e) }
  /** Keeps hurting it for a while after the blow. Those who live in fire only enjoy it. */
  private scorch(e: Enemy, share: number, t: number) {
    if (e.dead) return
    // The flames are for all to see, but a tower's fire that has gone out does not burn again in them.
    if (e.burnT <= 0) e.burnDps = 0
    e.burnT = Math.max(e.burnT, t)
    if (this.act.bathes(e, 0)) return
    this.scorched.set(e, { rate: share / t, t })
  }
  private smoulder(dt: number) {
    for (const [e, s] of this.scorched) {
      s.t -= dt
      if (!e.dead) this.hit(e, s.rate * dt)
      if (s.t <= 0 || e.dead) this.scorched.delete(e)
    }
  }
  private strongest(n: number, near: (e: Enemy) => boolean, air: boolean) {
    // Bosses come last: a bite out of one is worth less than somebody swallowed whole.
    return this.field.enemies.filter(e => this.reached(e, air) && near(e))
      .sort((a, b) => (a.def.boss ? 1 : 0) - (b.def.boss ? 1 : 0) || b.hp - a.hp || a.id - b.id).slice(0, n)
  }

  private deed(d: Deed, at: Place) {
    const { act, field } = this
    switch (d.do) {
      case 'roll':
        for (let i = 0; i < d.n; i++) act.later(i * d.gap, () => {
          const to = Math.max(2, at.along - d.reach), p = act.road(at.path, at.along)
          this.rollers.push({ id: this.nextId++, what: d.what, path: at.path, dist: at.along, from: at.along, to, speed: d.speed * (1 - i * .03),
            x: p.x, z: p.z, dx: p.dx, dz: p.dz, hits: 0, mass: d.mass, deed: d, done: new Set() })
        })
        break
      case 'fall':
        d.at.forEach((off, i) => act.later(i * (d.gap ?? 0), () => this.fall(d, at, off, i === 0)))
        break
      case 'gate': {
        const p = act.road(at.path, at.along), heading = Math.atan2(p.dx, p.dz), x = p.x, z = p.z
        act.emit({ t: 'wonder', on: 'gate', what: d.what, x, z, heading, hold: d.hold })
        const shut = () => {
          for (const e of [...field.enemies]) if (this.reached(e, false) && near2(e.x, e.z, x, z) <= 1.5 * 1.5) { this.hit(e, d.hit); if (!e.dead) act.stun(e, .8) }
          act.block(d.what, 'stonewall', at, d.hold)
        }
        if (d.hit) act.later(.35, shut)
        else shut()
        break
      }
      case 'flood': {
        const pts = this.stretch(at, d.from, d.to)
        this.floods.push({ id: this.nextId++, what: d.what, pts, t: 0, dur: d.dur, deed: d, touched: new Set() })
        break
      }
      case 'sweep': {
        const pts = this.stretch(at, d.all ? -3 : d.from, d.all ? 3 : d.to)
        act.emit({ t: 'wonder', on: 'sweep', what: d.what, pts, x: at.x, z: at.z })
        const end = pts[pts.length - 1], len = Math.max(1, d.to - d.from)
        for (const e of [...field.enemies]) {
          if (!this.reached(e, false) || (!d.all && !this.on(pts, e, 1.8))) continue
          this.hit(e, d.hit)
          if (e.dead) continue
          if (d.finish && !e.def.boss && e.hp < e.maxHp * d.finish) { act.crush(e, e.hp + 1); continue }
          // Water loses its force on the way.
          const force = d.what === 'water' || d.what === 'wave' ? 1 - .5 * Math.min(1, Math.sqrt(near2(e.x, e.z, end.x, end.z)) / len) : 1
          act.shove(e, d.push * force)
          if (d.stun) act.stun(e, d.stun)
        }
        break
      }
      case 'daze':
        act.emit({ t: 'wonder', on: 'daze', what: d.what, x: at.x, z: at.z, r: d.r, spot: at.spot })
        for (const e of field.enemies) {
          if (!this.reached(e, !!d.air) || (d.r && near2(e.x, e.z, at.x, at.z) > d.r * d.r)) continue
          if (d.stun) act.stun(e, d.stun)
          if (d.slow) act.slow(e, d.slow[0], d.slow[1])
        }
        break
      case 'bolt': {
        const foes = this.strongest(d.n, e => !d.r || near2(e.x, e.z, at.x, at.z) <= d.r * d.r, !!d.air)
        if (!foes.length) break
        act.emit({ t: 'wonder', on: 'bolt', what: d.what, x: at.x, z: at.z, to: foes.map(e => ({ x: e.x, y: e.y + e.def.height * .5, z: e.z })) })
        act.later(d.what === 'dragon' || d.what === 'azure' ? .45 : .2, () => { for (const e of foes) if (!e.dead) this.hit(e, d.hit) })
        break
      }
      case 'rain': {
        const from = this.spots[at.spot]
        for (let i = 0; i < d.n; i++) act.later(i * d.every, () => {
          let foes = field.enemies.filter(e => this.reached(e, true) && (!d.r || near2(e.x, e.z, at.x, at.z) <= d.r * d.r))
          if (d.flyersFirst && foes.some(e => e.def.flying)) foes = foes.filter(e => e.def.flying)
          if (!foes.length) return
          const e = foes[Math.floor(this.rng() * foes.length)]
          act.emit({ t: 'wonder', on: 'drop', what: d.what, x: from.x, z: from.z, to: { x: e.x, y: e.y + e.def.height * .7, z: e.z } })
          act.later(.42, () => { if (e.dead) return; this.hit(e, d.hit); if (!e.dead && d.stun) act.stun(e, d.stun) })
        })
        break
      }
      case 'gust': {
        const s = this.spots[at.spot]
        act.emit({ t: 'wonder', on: 'gust', x: s.x, z: s.z, r: d.r })
        for (const e of [...field.enemies]) {
          if (e.dead || near2(e.x, e.z, s.x, s.z) > d.r * d.r) continue
          if (!e.def.flying) { if (d.slow) act.slow(e, d.slow[0], d.slow[1]); continue }
          this.hit(e, d.hit)
          if (!e.dead) act.shove(e, d.push)
        }
        break
      }
      case 'squad':
        for (let i = 0; i < d.n; i++) act.squad(at, i, d)
        act.emit({ t: 'wonder', on: 'ally', tower: null, x: at.x, z: at.z })
        break
      case 'guard': {
        const s = this.spots[at.spot]
        this.man(s, d.tower, d.level, d.spec ?? null, {})
        if (this.spots.length > 1 && !this.solved && this.spots.every(o => o.pad < 0 || o.manned)) {
          this.solve(s)
          if (this.def.acts.some(a => a.when === 'solved')) this.news(tx('人手都补齐了，可以下令齐射', 'Every post is manned. You can order a volley'), 'good', s)
        }
        break
      }
      case 'copy': {
        const s = this.spots[at.spot], model = this.dearest()
        if (!model) break
        this.man(s, model.kind, model.level, model.spec, model.ranks)
        this.guests.push({ pad: s.pad, spot: s.i, t: d.life })
        break
      }
      case 'bless':
        this.blessings.push({ dmg: d.dmg ?? 1, rate: d.rate ?? 1, bounty: d.bounty ?? 1, t: d.t ?? Infinity })
        act.emit({ t: 'wonder', on: 'bless', x: at.x, z: at.z, dur: d.t ?? 0 })
        break
      case 'gold': {
        const amount = this.worth(d.n), s = this.spots[at.spot]
        field.gold += amount
        field.stats.earned += amount
        act.emit({ t: 'wonder', on: 'gold', amount, x: s.x, z: s.z })
        break
      }
      case 'lives': {
        const s = this.spots[at.spot]
        field.lives = Math.max(1, field.lives + d.n)
        act.emit({ t: 'wonder', on: 'lives', amount: d.n, x: s.x, z: s.z })
        break
      }
      case 'mark':
        for (const e of field.enemies) if (!e.dead && (!d.r || near2(e.x, e.z, at.x, at.z) <= d.r * d.r)) this.mark(e, d.amp, d.t)
        break
      case 'bare':
        if (d.t) act.bare(d.t)
        act.emit({ t: 'wonder', on: 'bare', x: at.x, z: at.z })
        for (const e of [...field.enemies]) if (this.reached(e, true)) { if (d.t) e.shieldT = e.wardT = e.ward = 0; this.hit(e, d.hit ?? 0) }
        break
      case 'back': {
        const pts = this.stretch(at, d.from, d.to)
        const foes = field.enemies.filter(e => this.reached(e, true) && !e.def.boss && !act.firm(e) && this.on(pts, e, 1.8)).sort((a, b) => b.hp - a.hp || a.id - b.id).slice(0, d.n)
        act.emit({ t: 'wonder', on: 'back', x: at.x, z: at.z, to: foes.map(e => ({ x: e.x, y: e.y + .5, z: e.z })) })
        for (const e of foes) act.sendBack(e)
        break
      }
      case 'lure': {
        const pts = this.stretch(at, d.from, d.to)
        const foes = field.enemies.filter(e => this.reached(e, false) && !e.def.boss && !act.firm(e) && this.on(pts, e, 1.8))
        act.emit({ t: 'wonder', on: 'lure', x: at.x, z: at.z, to: foes.map(e => ({ x: e.x, y: e.y + 1, z: e.z })) })
        for (const e of foes) act.turn(e, d.t, d.pace)
        break
      }
      case 'echo': {
        if (act.echo(this.thickest(at))) break
        // Nothing to repeat it on: the horn keeps its breath.
        const s = this.spots[at.spot]
        this.rest(s, 2)
        this.news(tx('附近没有敌人，回声散了', 'Nobody is near, and the echo fades away'), 'plain', s)
        break
      }
      case 'mend':
        for (const u of field.units) if (!u.dead) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * d.heal)
        if (d.cds !== undefined) for (const id of Object.keys(field.hero.cds) as HeroSkillId[]) field.hero.cds[id] *= d.cds
        act.emit({ t: 'wonder', on: 'bless', x: field.hero.unit.x, z: field.hero.unit.z, dur: 0 })
        break
      case 'wake': for (let i = 0; i < d.n; i++) act.spawn(d.kind, at, i); break
      case 'hush': this.hushed = Math.max(this.hushed, d.waves + 1); break
      case 'sabotage': this.cut *= d.hp; break
    }
  }

  mark(e: Enemy, amp: number, t: number) {
    e.mark = Math.max(e.markT > 0 ? e.mark : 0, amp)
    e.markT = Math.max(e.markT, t)
  }
  private man(s: Spot, tower: TowerKind, level: number, spec: string | null, ranks: Record<string, number>) {
    s.manned = true
    this.act.guard(s.pad, tower, level, spec, ranks)
    this.act.emit({ t: 'wonder', on: 'ally', tower, x: this.field.level.map.pads[s.pad].x, z: this.field.level.map.pads[s.pad].z })
  }
  /** The player's costliest tower: the one a lake would mirror. */
  dearest(): Tower | null {
    let best: Tower | null = null
    for (const t of this.field.towers) if (t && !t.neutral && (!best || t.paid > best.paid)) best = t
    return best
  }
  /** The most crowded piece of any road, or the given place when nobody is about. */
  thickest(at: Place, reach = 3): Place {
    let best = at, most = 0
    for (const e of this.field.enemies) {
      if (e.dead || e.def.flying) continue
      let n = 0
      for (const o of this.field.enemies) if (!o.dead && near2(o.x, o.z, e.x, e.z) <= reach * reach) n += o.horde ? .3 : 1
      if (n > most) { most = n; const p = this.act.road(e.path, e.dist); best = { spot: at.spot, path: e.path, along: e.dist, x: p.x, z: p.z } }
    }
    return best
  }
  later(t: number, run: () => void) { this.act.later(t, run) }

  private fall(d: Extract<Deed, { do: 'fall' }>, at: Place, off: number, first: boolean) {
    const { act, field } = this
    const along = Math.max(1, Math.min(act.length(at.path) - 1, at.along + off))
    const p = act.road(at.path, along), x = p.x, z = p.z, heading = Math.atan2(p.dx, p.dz)
    const dur = (d.delay ?? 0) + FALL[d.what]
    act.emit({ t: 'wonder', on: 'fall', what: d.what, x, z, r: d.r, dur, heading, spot: at.spot })
    act.later(dur, () => {
      act.emit({ t: 'wonder', on: 'land', what: d.what, x, z, r: d.r, heading })
      for (const e of [...field.enemies]) {
        if (!this.reached(e, false) || near2(e.x, e.z, x, z) > d.r * d.r) continue
        this.hit(e, d.hit)
        if (e.dead) continue
        if (d.burn) this.scorch(e, d.burn, 3)
        if (d.push) act.shove(e, d.push)
        if (d.stun) act.stun(e, d.stun)
      }
      if (d.hold && first) act.block('boulder', 'stonewall', { ...at, along, x, z }, d.hold)
    })
  }

  private roll(dt: number) {
    const { act, field } = this
    for (const r of this.rollers) {
      const d = r.deed
      r.dist = Math.max(r.to, r.dist - r.speed * dt)
      const p = act.road(r.path, r.dist)
      r.x = p.x; r.z = p.z; r.dx = p.dx; r.dz = p.dz
      for (const e of field.enemies) {
        if (r.hits >= r.mass) break
        if (r.done.has(e.id) || !this.reached(e, false) || near2(e.x, e.z, r.x, r.z) > 1.4 * 1.4) continue
        r.done.add(e.id)
        r.hits++
        act.emit({ t: 'wonder', on: 'crash', what: r.what, x: e.x, z: e.z, end: false })
        this.hit(e, d.hit)
        if (e.dead) continue
        if (d.burn) this.scorch(e, d.burn, 3.2)
        if (d.push) act.shove(e, d.push)
        if (d.stun) act.stun(e, d.stun)
      }
    }
    for (const r of this.rollers) if (r.dist <= r.to || r.hits >= r.mass) act.emit({ t: 'wonder', on: 'crash', what: r.what, x: r.x, z: r.z, end: true })
    this.rollers = this.rollers.filter(r => r.dist > r.to && r.hits < r.mass)
  }

  private flood(dt: number) {
    const { act, field } = this
    for (const f of this.floods) {
      const d = f.deed
      f.t += dt
      for (const e of field.enemies) {
        if (!this.reached(e, !!d.air) || !this.on(f.pts, e, ROAD_HALF + .55)) continue
        if (HOT.has(d.what) && act.bathes(e, dt)) continue
        if (!f.touched.has(e.id)) {
          f.touched.add(e.id)
          this.hit(e, d.hit ?? 0)
          if (e.dead) continue
          if (d.root) act.root(e, d.root)
          // Molten armour does not grow back.
          if (d.strip) { e.shred = e.mrShred = 1; e.shredT = e.mrShredT = Infinity }
        }
        if (d.slow) act.slow(e, d.slow, .3)
        if (d.burn) this.hit(e, d.burn * dt)
      }
    }
    if (this.floods.some(f => f.t >= f.dur)) this.floods = this.floods.filter(f => f.t < f.dur)
  }
}
