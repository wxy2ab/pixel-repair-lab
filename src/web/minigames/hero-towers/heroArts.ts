// What the skills only one hero has do in battle; see signatures.ts for their numbers and heroArtsView.ts for their looks. The
// engine asks in at the few places where one of them bends a rule: a wall that keeps count of the blows it takes, a foe that
// comes back up the road, a man who falls and gets up again. Nothing here runs in a battle saved before these skills existed.
import type { Barrier, Enemy, Engine, GameEvent, Unit } from './engine'
import { heroStats, type HeroSkillId } from './hero'
import type { SignatureEffect } from './signatures'
import type { DamageType, EnemyDef, Point } from './types'

type Of<K extends SignatureEffect['kind']> = Extract<SignatureEffect, { kind: K }>
const at = (values: number[], rank: number) => values[Math.max(1, Math.min(values.length, rank)) - 1]
const sq = (v: number) => v * v
const dist2 = (ax: number, az: number, bx: number, bz: number) => sq(ax - bx) + sq(az - bz)

export type ArtEvent =
  /** Something one of these skills does after it was cast. `tx`, `tz` say where it goes, `by` whose body it is about. */
  | { t: 'art'; id: HeroSkillId; on: ArtBeat; x: number; z: number; y?: number; r?: number; tx?: number; tz?: number; by?: number; n?: number }
export type ArtBeat = 'start' | 'hit' | 'step' | 'burst' | 'end' | 'turn' | 'rise' | 'fall' | 'send'

export interface ArtHands {
  emit(ev: GameEvent): void
  later(t: number, run: () => void): void
  road(path: number, d: number): { x: number; z: number; dx: number; dz: number }
  length(path: number): number
  /** The nearest open road within reach of a point. */
  roadAt(x: number, z: number): { path: number; along: number; x: number; z: number } | null
  /** Where the hero may stand. */
  within(x: number, z: number): Point
  /** Strength of the hero's skills on this map, and of the hero's own weapon. */
  power(): number
  aim(): number
  vigor: number
  roll(range: [number, number]): number
  /** The part of a blow that each of so many foes takes. */
  share(caught: number): number
  freeFoe(e: Enemy): void
  freeUnit(u: Unit): void
  /** The hero drops whatever else he was about. */
  leave(): void
  shove(e: Enemy, d: number): void
  send(e: Enemy, d: number): void
  fling(e: Enemy, aside: number, t: number): void
  /** Takes health straight off, past armour and drills. */
  wound(e: Enemy, amount: number): void
  /** Takes a foe off the road as beaten: it pays, but leaves no brood and no body behind. */
  claim(e: Enemy): void
  slips(e: Enemy): boolean
  firm(e: Enemy): boolean
  unearth(e: Enemy): void
  recruit(e: { def: EnemyDef; kind: string; dmgMul: number }, x: number, z: number, hp: number, life: number, tint: string): Unit
  shoot(target: Enemy, dmg: number): void
  nearest(x: number, z: number, range: number, filter?: (e: Enemy) => boolean): Enemy | null
  wall(at: Point, r: number): Barrier
  unwall(b: Barrier): void
  warn(x: number, z: number, r: number, delay: number): void
}

/** What the pointer shows before a skill is cast: where it will really land and what follows from it. */
export interface Foresight {
  x: number; z: number; r: number; ok: boolean
  line?: { x: number; z: number; len: number }
  /** Mines, one by one. */
  spots?: Point[]
  /** The stretch of road a herd or a drake will take, a mark every so often. */
  way?: { x: number; z: number; heading: number }[]
  /** Where those who step through a gate come out. */
  exit?: Point
}

interface Ride { dx: number; dz: number; left: number; width: number; dmg: number; stun: number; hit: Set<number> }
interface Flash { left: number; more: number; dmg: number; range: number; burn: number; hit: Set<number>; t: number; from: Point; last: number }
export interface Bulwark { x: number; z: number; r: number; t: number; dur: number; hold: number; dmg: number; back: number; stored: number; wall: Barrier }
export interface Falcon { t: number; x: number; y: number; z: number; heading: number; target: number; wait: number; dive: boolean; dmg: number; amp: number; ground: number }
export interface Gate { id: number; path: number; x: number; z: number; r: number; t: number; dur: number; back: number; left: number; out: Point; seen: Set<number>; rot: number }
export interface HeroMine { id: number; x: number; z: number; dmg: number; r: number; stun: number; life: number; arm: number }
export interface Hymn { id: number; x: number; z: number; r: number; t: number; dur: number; heal: number; rise: number; slow: number; risen: Set<number> }
/** A herd or a drake on its way up the road. */
export interface Run { id: number; drake: boolean; path: number; at: number; end: number; speed: number; width: number; dmg: number; push: number; stun: number; burn: number; hit: Set<number>; x: number; z: number; dx: number; dz: number }
export interface Threads { ids: number[]; t: number; dur: number; share: number }
export interface Grave { id: number; x: number; z: number; r: number; t: number; dur: number; left: number; hp: number; life: number }
interface Fallen { e: Enemy; def: EnemyDef; from: number; age: number; t: number }
interface Ice { t: number; dmg: number }

/** Seconds a flyer takes to come down, and to get up into the air again. */
const DOWN = .24, UP = .5
/** A flyer that cannot fly for now. Everybody on the ground can reach it, and walls stop it. */
const lame = new Map<string, EnemyDef>()
// Its height so far was that of the sky it flew in: on the ground only the body counts.
const grounded = (def: EnemyDef) => lame.get(def.id) ?? (lame.set(def.id, { ...def, flying: false, height: def.boss ? def.height : Math.max(.4, def.height - 1.2) }), lame.get(def.id)!)

export class HeroArts {
  ride: Ride | null = null
  flash: Flash | null = null
  bulwark: Bulwark | null = null
  gale: { t: number; dur: number; rate: number; reach: number; stride: number; cd: number } | null = null
  falcon: Falcon | null = null
  bear: { t: number; dur: number; mul: number; every: number; slamT: number; r: number; dmg: number; stun: number } | null = null
  threads: Threads | null = null
  gates: Gate[] = []
  mines: HeroMine[] = []
  hymns: Hymn[] = []
  runs: Run[] = []
  graves: Grave[] = []
  /** Frozen foes and what shattering them does. */
  readonly ice = new Map<number, Ice>()
  readonly fallen = new Map<number, Fallen>()
  private ids = 1

  constructor(private readonly e: Engine, private readonly act: ArtHands) {}

  private get unit() { return this.e.hero.unit }
  private hits(x: number, z: number, r: number, air: boolean) {
    return this.e.enemies.filter(e => !e.dead && (air || !e.def.flying) && dist2(e.x, e.z, x, z) <= r * r)
  }
  /** Strong foes first, whoever of them can be seen. */
  private strongest(foes: Enemy[]) { return foes.filter(e => !e.dead && !e.veiled).sort((a, b) => b.hp - a.hp || a.id - b.id) }

  /** Whether there is anything for the skill to do now. */
  ready(fx: SignatureEffect) {
    const u = this.unit
    switch (fx.kind) {
      case 'flash': return !!this.act.nearest(u.x, u.z, fx.reach)
      case 'detonate': return this.e.enemies.some(e => !e.dead && e.burnT > 0)
      case 'falcon': case 'lances': return this.e.enemies.some(e => !e.dead && !e.veiled)
      case 'charge': return !this.flash
      default: return true
    }
  }

  private stretch(fx: Of<'charge'>, d: number) { return Math.min(fx.len, Math.max(2.5, d)) }
  /** The mines lie zigzag along the road, half of them before and half behind the spot. */
  private row(fx: Of<'mines'>, rank: number, p: { path: number; along: number }) {
    const n = at(fx.count, rank), length = this.act.length(p.path)
    return Array.from({ length: n }, (_, i) => {
      const s = this.act.road(p.path, Math.max(.6, Math.min(length - 2, p.along + (i - (n - 1) / 2) * fx.gap))), side = i % 2 ? .42 : -.42
      return { x: s.x - s.dz * side, z: s.z + s.dx * side }
    })
  }
  private faithful(fx: Of<'convert'>, rank: number, x: number, z: number) {
    const cap = at(fx.cap, rank) * this.act.power()
    // (A flyer that lies on the road for a moment has no legs to march on.)
    return this.strongest(this.hits(x, z, fx.r, false)).filter(e => !e.def.boss && e.hp <= cap && !this.fallen.has(e.id) && !this.act.firm(e) && !this.act.slips(e)).slice(0, at(fx.count, rank))
  }
  /** Where a targeted skill would land if it were cast at this point. */
  foresee(fx: SignatureEffect, rank: number, x: number, z: number): Foresight {
    const u = this.unit
    switch (fx.kind) {
      case 'charge': return { x, z, r: fx.width, ok: true, line: { x: u.x, z: u.z, len: this.stretch(fx, Math.hypot(x - u.x, z - u.z)) } }
      case 'convert': return { x, z, r: fx.r, ok: this.faithful(fx, rank, x, z).length > 0 }
      case 'fate': return { x, z, r: fx.r, ok: this.hits(x, z, fx.r, true).filter(e => !e.veiled).length > 1 }
      case 'gate': case 'mines': case 'stampede': case 'patrol': {
        const p = this.act.roadAt(x, z), r = fx.kind === 'gate' ? fx.r : fx.kind === 'mines' ? .5 : fx.width
        if (!p) return { x, z, r, ok: false }
        const spot = { x: p.x, z: p.z, r, ok: true }
        if (fx.kind === 'gate') return { ...spot, exit: this.act.road(p.path, Math.max(0, p.along - at(fx.back, rank))) }
        if (fx.kind === 'mines') return { ...spot, spots: this.row(fx, rank, p) }
        const way: NonNullable<Foresight['way']> = []
        for (let d = p.along - 1.2; d > Math.max(0, p.along - at(fx.len, rank)); d -= 1.2) {
          const s = this.act.road(p.path, d)
          way.push({ x: s.x, z: s.z, heading: Math.atan2(-s.dx, -s.dz) })
        }
        return { ...spot, way }
      }
      case 'freeze': case 'hymn': case 'risen': return { x, z, r: fx.r, ok: true }
      default: return { x, z, r: 1.4, ok: true }
    }
  }
  /** Seconds that a skill already cast still goes on. */
  lasting(id: HeroSkillId) {
    const longest = (all: { t: number; dur: number }[]) => all.reduce((n, a) => Math.max(n, a.dur - a.t), 0)
    switch (id) {
      case 'oathwall': return this.bulwark ? longest([this.bulwark]) : 0
      case 'galeVolley': return this.gale?.t ?? 0
      case 'falcon': return Math.max(0, this.falcon?.t ?? 0)
      case 'bearForm': return this.bear?.t ?? 0
      case 'fateThreads': return this.threads?.t ?? 0
      case 'starGate': return longest(this.gates)
      case 'dawnHymn': return longest(this.hymns)
      case 'deadMarch': return longest(this.graves)
      default: return 0
    }
  }

  /** False when it would do nothing there, and then it costs no rest either. */
  cast(id: HeroSkillId, fx: SignatureEffect, rank: number, x: number, z: number): boolean {
    const { act, e: game } = this, u = this.unit, power = act.power()
    switch (fx.kind) {
      case 'charge': {
        const d = Math.hypot(x - u.x, z - u.z)
        if (d < .3) return false
        const dx = (x - u.x) / d, dz = (z - u.z) / d, len = this.stretch(fx, d)
        const caught = game.enemies.filter(e => {
          const along = (e.x - u.x) * dx + (e.z - u.z) * dz
          return !e.dead && !e.def.flying && along >= -.5 && along <= len && Math.abs((e.x - u.x) * dz - (e.z - u.z) * dx) <= fx.width
        }).length
        act.freeUnit(u)
        act.leave()
        this.ride = { dx, dz, left: len, width: fx.width, dmg: at(fx.dmg, rank) * power * act.share(caught), stun: at(fx.stun, rank), hit: new Set() }
        u.heading = Math.atan2(dx, dz)
        act.emit({ t: 'skill', id, x: u.x + dx * len, z: u.z + dz * len })
        break
      }
      case 'bulwark': {
        if (this.bulwark) this.lower(this.bulwark)
        const wall = act.wall({ x: u.x, z: u.z }, fx.r), hold = at(fx.hold, rank)
        this.bulwark = { x: u.x, z: u.z, r: fx.r, t: 0, dur: at(fx.dur, rank), hold, dmg: at(fx.dmg, rank) * power, back: at(fx.back, rank), stored: 0, wall }
        // Whoever already stands inside is thrown out to the rim, as many as the shield can hold.
        let room = hold
        for (const e of this.hits(u.x, u.z, fx.r, false)) {
          const stop = wall.block[e.path]
          if (stop === null || stop === undefined || room <= 0 || e.def.ethereal || act.slips(e)) continue
          const back = e.dist - (stop - .75)
          if (back > 0) { act.shove(e, back + .1); room-- }
        }
        wall.room = hold
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      }
      case 'flash': {
        if (!act.nearest(u.x, u.z, fx.reach)) return false
        act.freeUnit(u)
        this.flash = { left: at(fx.hops, rank), more: fx.more, dmg: at(fx.dmg, rank) * power, range: fx.range, burn: fx.burn, hit: new Set(), t: 0, from: { x: u.x, z: u.z }, last: -1 }
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      }
      case 'detonate': {
        const foes = game.enemies.filter(e => !e.dead && e.burnT > 0)
        if (!foes.length) return false
        const dmg = at(fx.dmg, rank) * power * act.share(foes.length), mul = at(fx.mul, rank)
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        for (const e of foes) act.later(Math.min(.5, Math.hypot(e.x - u.x, e.z - u.z) * .03), () => {
          if (e.dead || e.burnT <= 0) return
          const all = e.burnDps * e.burnT * mul + dmg
          act.emit({ t: 'art', id, on: 'burst', x: e.x, z: e.z, y: e.y, r: fx.r })
          e.burnT = 0
          game.damage(e, all, 'magic', null, 0, true)
          for (const o of this.hits(e.x, e.z, fx.r, true)) if (o !== e) game.damage(o, dmg * .5, 'magic', null, 0, true, true)
        })
        break
      }
      case 'gale':
        this.gale = { t: at(fx.dur, rank), dur: at(fx.dur, rank), rate: at(fx.rate, rank), reach: fx.reach, stride: fx.stride, cd: 0 }
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      case 'falcon':
        if (!this.ready(fx)) return false
        this.falcon = { t: at(fx.dur, rank), x: u.x, y: 1.6, z: u.z, heading: u.heading, target: -1, wait: .7, dive: false,
          dmg: at(fx.dmg, rank) * power, amp: at(fx.amp, rank), ground: at(fx.ground, rank) }
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      case 'freeze': {
        act.emit({ t: 'skill', id, x, z })
        act.warn(x, z, fx.r, fx.delay)
        act.later(fx.delay, () => {
          const foes = this.hits(x, z, fx.r, true), part = power * act.share(foes.length), t = at(fx.t, rank)
          for (const e of foes) {
            game.damage(e, at(fx.dmg, rank) * part, 'magic', null, 0, true)
            if (e.dead) continue
            game.stun(e, t)
            this.ice.set(e.id, { t, dmg: at(fx.shatter, rank) * part })
          }
          act.emit({ t: 'art', id, on: 'hit', x, z, r: fx.r, n: foes.length })
        })
        break
      }
      case 'gate': {
        const p = act.roadAt(x, z)
        if (!p) return false
        const back = at(fx.back, rank), s = act.road(p.path, Math.max(0, p.along - back)), here = act.road(p.path, p.along)
        this.gates.push({ id: this.ids++, path: p.path, x: p.x, z: p.z, r: fx.r, t: 0, dur: at(fx.dur, rank), back, left: at(fx.limit, rank),
          out: { x: s.x, z: s.z }, seen: new Set(), rot: Math.atan2(here.dx, here.dz) })
        act.emit({ t: 'skill', id, x: p.x, z: p.z })
        break
      }
      case 'mines': {
        const p = act.roadAt(x, z)
        if (!p) return false
        for (const [i, spot] of this.row(fx, rank, p).entries())
          this.mines.push({ id: this.ids++, ...spot, dmg: at(fx.dmg, rank) * power, r: fx.r, stun: at(fx.stun, rank), life: fx.life, arm: .35 + i * .06 })
        act.emit({ t: 'skill', id, x: p.x, z: p.z })
        break
      }
      case 'convert': {
        const foes = this.faithful(fx, rank, x, z)
        if (!foes.length) return false
        act.emit({ t: 'skill', id, x, z })
        for (const e of foes) {
          const hp = Math.max(e.hp, e.maxHp * .6)
          act.claim(e)
          const ally = act.recruit(e, e.x, e.z, hp, at(fx.life, rank), '#ffe9a6')
          act.emit({ t: 'art', id, on: 'turn', x: e.x, z: e.z, by: e.id, n: ally.id })
        }
        break
      }
      case 'hymn':
        this.hymns.push({ id: this.ids++, x, z, r: fx.r, t: 0, dur: at(fx.dur, rank), heal: at(fx.heal, rank) * act.vigor, rise: at(fx.rise, rank), slow: fx.slow, risen: new Set() })
        act.emit({ t: 'skill', id, x, z })
        break
      case 'stampede': case 'patrol': {
        const p = act.roadAt(x, z)
        if (!p) return false
        const drake = fx.kind === 'patrol', end = Math.max(0, p.along - at(fx.len, rank)), s = act.road(p.path, p.along)
        const caught = game.enemies.filter(e => !e.dead && (drake || !e.def.flying) && e.path === p.path && e.dist >= end - .5 && e.dist <= p.along + .5).length
        const might = power * act.share(caught)
        this.runs.push({ id: this.ids++, drake, path: p.path, at: p.along, end, speed: fx.speed, width: fx.width, dmg: at(fx.dmg, rank) * might,
          push: fx.kind === 'stampede' ? fx.push : 0, stun: fx.kind === 'stampede' ? fx.stun : 0, burn: fx.kind === 'patrol' ? at(fx.burn, rank) * might : 0,
          hit: new Set(), x: s.x, z: s.z, dx: -s.dx, dz: -s.dz })
        act.emit({ t: 'skill', id, x: p.x, z: p.z })
        break
      }
      case 'bear': {
        if (this.bear) this.shrink()
        const mul = at(fx.mul, rank)
        this.bear = { t: at(fx.dur, rank), dur: at(fx.dur, rank), mul, every: fx.slam.every, slamT: .8, r: fx.slam.r, dmg: at(fx.slam.dmg, rank) * power, stun: fx.slam.stun }
        u.maxHp *= mul
        u.hp *= mul
        u.dmg = [u.dmg[0] * mul, u.dmg[1] * mul]
        u.capacity = at(fx.hold, rank)
        u.leash = 4.4
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      }
      case 'lances': {
        const foes = this.strongest(game.enemies), n = at(fx.count, rank)
        if (!foes.length) return false
        act.emit({ t: 'skill', id, x: u.x, z: u.z })
        for (let i = 0; i < n; i++) {
          const first = foes[i % Math.min(foes.length, n)]
          // The lance is on its way before the point is chosen for good, so it never falls on an empty spot.
          act.later(.12 * i, () => {
            const foe = first.dead ? this.strongest(game.enemies)[0] : first
            if (!foe) return
            act.emit({ t: 'art', id, on: 'fall', x: foe.x, z: foe.z, y: foe.y, by: foe.id })
            act.later(fx.delay, () => {
              if (foe.dead) return
              game.damage(foe, at(fx.dmg, rank) * power, 'physical', null, .35, true)
              act.emit({ t: 'art', id, on: 'hit', x: foe.x, z: foe.z, y: foe.y, by: foe.id })
              if (foe.dead) return
              const pin = at(fx.pin, rank)
              this.fell(foe, pin)
              game.root(foe, pin)
            })
          })
        }
        break
      }
      case 'fate': {
        const foes = this.strongest(this.hits(x, z, fx.r, true)).slice(0, at(fx.count, rank))
        if (foes.length < 2) return false
        this.threads = { ids: foes.map(e => e.id), t: at(fx.dur, rank), dur: at(fx.dur, rank), share: at(fx.share, rank) }
        act.emit({ t: 'skill', id, x, z })
        break
      }
      case 'risen':
        this.graves.push({ id: this.ids++, x, z, r: fx.r, t: 0, dur: at(fx.dur, rank), left: at(fx.count, rank), hp: at(fx.hp, rank), life: fx.life })
        act.emit({ t: 'skill', id, x, z })
        break
    }
    return true
  }

  // ------------------------------------------------------------ what the engine asks
  /** How much larger the hero is than usual, so that a new level does not shrink a bear. */
  get bulk() { return this.bear?.mul ?? 1 }
  get stride() { return this.gale?.stride ?? 1 }
  /** On horseback or in a flash of light, the hero neither fights nor follows an order. */
  get away() { return !!this.ride || !!this.flash }
  /** The part of a blow an ally still takes. */
  ward(u: Unit, dmg: number) {
    if (u.role === 'hero' && this.away) return 0
    const w = this.bulwark
    if (!w || dist2(u.x, u.z, w.x, w.z) > w.r * w.r) return dmg
    w.stored += dmg / 2
    return dmg / 2
  }
  /** Somebody would fall. True when the hymn gets him up again. */
  saves(u: Unit) {
    const h = this.hymns.find(h => !h.risen.has(u.id) && dist2(u.x, u.z, h.x, h.z) <= h.r * h.r)
    if (!h) return false
    h.risen.add(u.id)
    u.hp = u.maxHp * h.rise
    u.stunT = Math.max(u.stunT, .35)
    this.act.emit({ t: 'art', id: 'dawnHymn', on: 'rise', x: u.x, z: u.z, by: u.id })
    return true
  }
  /** A foe has just taken a blow of `dealt`, perhaps its last. */
  struck(e: Enemy, dealt: number, splash: boolean, steady: boolean) {
    if (steady || dealt <= 0) return
    const ice = this.ice.get(e.id)
    if (ice && (e.hp <= 0 || dealt >= e.maxHp * .08)) this.shatter(e, ice)
    const th = this.threads
    if (th && !splash && th.ids.includes(e.id)) {
      const pain = dealt * th.share
      for (const o of this.e.enemies) if (o !== e && !o.dead && th.ids.includes(o.id)) {
        this.act.wound(o, pain)
        this.act.emit({ t: 'art', id: 'fateThreads', on: 'hit', x: e.x, z: e.z, tx: o.x, tz: o.z, by: o.id })
      }
    }
  }
  private shatter(e: Enemy, ice: Ice) {
    this.ice.delete(e.id)
    this.act.emit({ t: 'art', id: 'icelock', on: 'burst', x: e.x, z: e.z, y: e.y, r: 1.3, by: e.id })
    // The blow that broke it is still being counted: the ice does its part a moment later.
    this.act.later(.03, () => {
      if (!e.dead) this.e.damage(e, ice.dmg, 'magic', null, 0, true, true)
      for (const o of this.hits(e.x, e.z, 1.3, true)) {
        if (o === e) continue
        const cold = this.ice.get(o.id)
        // One breaks the next; everybody else catches the shards.
        if (cold) this.shatter(o, cold)
        else this.e.damage(o, ice.dmg * .35, 'magic', null, 0, true, true)
      }
    })
  }
  /** A foe died. Inside the circle it gets up again on the other side. */
  died(e: Enemy) {
    if (e.def.boss || e.def.flying || !this.graves.length || this.fallen.has(e.id)) return
    const g = this.graves.find(g => g.left > 0 && dist2(e.x, e.z, g.x, g.z) <= g.r * g.r)
    if (!g) return
    g.left--
    const { x, z } = e, body = { def: e.def, kind: e.kind, dmgMul: e.dmgMul }, hp = e.maxHp * g.hp, life = g.life
    this.act.later(.55, () => {
      const u = this.act.recruit(body, x, z, hp, life, '#b28cff')
      this.act.emit({ t: 'art', id: 'deadMarch', on: 'rise', x, z, by: u.id })
    })
  }
  /** Brings a flyer down for so long. */
  fell(e: Enemy, t: number) {
    const down = this.fallen.get(e.id)
    if (down) { down.t = Math.max(down.t, t); return }
    if (!e.def.flying || (e.def.boss ?? 0) >= 2 || this.act.firm(e)) return
    this.fallen.set(e.id, { e, def: e.def, from: e.y, age: 0, t: (e.def.boss ? t * .5 : t) + DOWN })
    e.def = grounded(e.def)
    this.act.emit({ t: 'art', id: 'falcon', on: 'fall', x: e.x, z: e.z, y: e.y, by: e.id })
  }

  // ------------------------------------------------------------ time
  /** The hero's own part. True while a ride or a flash carries the hero. */
  steer(dt: number) {
    const u = this.unit, { act } = this
    const ride = this.ride
    if (ride) {
      const move = Math.min(ride.left, 14 * dt), p = act.within(u.x + ride.dx * move, u.z + ride.dz * move)
      u.x = p.x
      u.z = p.z
      u.heading = Math.atan2(ride.dx, ride.dz)
      u.moving = true
      u.attackAnim = 0
      for (const e of this.hits(u.x, u.z, ride.width, false)) {
        if (ride.hit.has(e.id)) continue
        ride.hit.add(e.id)
        this.e.damage(e, ride.dmg, 'physical', null, 0, true)
        act.emit({ t: 'art', id: 'starCharge', on: 'hit', x: e.x, z: e.z, by: e.id })
        if (e.dead) continue
        this.e.stun(e, ride.stun)
        if (!e.def.boss && !act.firm(e)) act.fling(e, this.sideOf(e, ride), ride.stun)
      }
      if ((ride.left -= move) <= 1e-6) {
        this.ride = null
        this.settle()
        act.emit({ t: 'art', id: 'starCharge', on: 'end', x: u.x, z: u.z, r: 1.6 })
      }
      return true
    }
    const flash = this.flash
    if (flash) {
      u.moving = false
      if ((flash.t -= dt) > 0) return true
      flash.t = .12
      const fresh = flash.left > 0 ? act.nearest(u.x, u.z, flash.hit.size ? flash.range : 7, e => !flash.hit.has(e.id)) : null
      // With nobody else in reach she comes back to one she has already met.
      const foe = fresh ?? (flash.left > 0 ? act.nearest(u.x, u.z, flash.range + 1.5) : null)
      const x = u.x, z = u.z
      if (!foe) {
        this.flash = null
        u.x = flash.from.x
        u.z = flash.from.z
        this.settle()
        act.emit({ t: 'art', id: 'flashfire', on: 'end', x, z, tx: u.x, tz: u.z })
        return true
      }
      flash.left--
      flash.hit.add(foe.id)
      const side = foe.id % 2 ? .5 : -.5, p = act.within(foe.x + side, foe.z + .35)
      u.x = p.x
      u.z = p.z
      u.heading = Math.atan2(foe.x - u.x, foe.z - u.z)
      u.attackAnim = 0
      this.e.damage(foe, flash.dmg, 'physical', null, .15, true)
      act.emit({ t: 'art', id: 'flashfire', on: 'step', x, z, tx: foe.x, tz: foe.z, y: foe.y, by: foe.id })
      if (foe.dead) { if (flash.more > 0) { flash.more--; flash.left++ } }
      else this.e.burn(foe, flash.dmg * flash.burn, 3, null)
      return true
    }
    return false
  }
  /** Which side of his own road a man is thrown to, and how far, so that he is out of the rider's way. */
  private sideOf(e: Enemy, ride: Ride) {
    const u = this.unit, s = this.act.road(e.path, e.dist)
    const away = Math.sign((e.x - u.x) * ride.dz - (e.z - u.z) * ride.dx) || 1
    // The rider's right as it lies across the road.
    const across = -s.dz * ride.dz - s.dx * ride.dx
    return e.aside + (Math.sign(across * away) || 1) * 1.25
  }
  /** The hero stands on this spot from now on, unless he has been told to go somewhere meanwhile. */
  private settle() {
    const h = this.e.hero, u = h.unit
    h.home = { x: u.x, z: u.z }
    u.moving = false
  }
  /** On the dragon's back there is no room for a bear, nor a hand free for the bow. */
  calm() {
    this.ride = this.flash = this.gale = null
    if (this.bear) this.shrink()
  }

  tick(dt: number) {
    const { e: game, act } = this, u = this.unit
    if (u.dead && (this.ride || this.flash || this.gale || this.bear)) { this.ride = this.flash = this.gale = null; if (this.bear) this.shrink() }
    if (this.fallen.size) this.fly(dt)
    if (this.ice.size) for (const [id, ice] of this.ice) if ((ice.t -= dt) <= 0) this.ice.delete(id)
    if (this.threads && (this.threads.t -= dt) <= 0) this.threads = null
    const w = this.bulwark
    if (w) {
      w.t += dt
      w.wall.room = w.hold - game.enemies.reduce((n, e) => n + (!e.dead && e.blockBarrier === w.wall.id ? 1 : 0), 0)
      if (w.t >= w.dur || !game.barriers.includes(w.wall)) this.lower(w)
    }
    const g = this.gale
    if (g) {
      if ((g.t -= dt) <= 0) this.gale = null
      else if ((g.cd -= dt) <= 0 && game.hero.dragonT <= 0) this.volley(g)
    }
    if (this.falcon) this.hunt(this.falcon, dt)
    const b = this.bear
    if (b) {
      if ((b.t -= dt) <= 0) { this.shrink(); act.emit({ t: 'art', id: 'bearForm', on: 'end', x: u.x, z: u.z }) }
      else if ((b.slamT -= dt) <= 0 && game.hero.dragonT <= 0) {
        const foes = this.hits(u.x, u.z, b.r, false)
        if (!foes.some(e => dist2(e.x, e.z, u.x, u.z) < sq(b.r - .4))) b.slamT = .2
        else {
          b.slamT = b.every
          const dmg = b.dmg * act.share(foes.length)
          for (const e of foes) { game.damage(e, dmg, 'physical', null, 0, true, true); if (!e.dead) game.stun(e, b.stun) }
          act.emit({ t: 'art', id: 'bearForm', on: 'hit', x: u.x, z: u.z, r: b.r })
        }
      }
    }
    for (const gate of this.gates) this.pass(gate, dt)
    if (this.gates.some(g => g.t >= g.dur || g.left <= 0)) this.gates = this.gates.filter(g => {
      const open = g.t < g.dur && g.left > 0
      if (!open) act.emit({ t: 'art', id: 'starGate', on: 'end', x: g.x, z: g.z, tx: g.out.x, tz: g.out.z })
      return open
    })
    if (this.mines.length) this.tread(dt)
    for (const h of this.hymns) {
      h.t += dt
      for (const a of game.units) if (!a.dead && dist2(a.x, a.z, h.x, h.z) <= h.r * h.r) a.hp = Math.min(a.maxHp, a.hp + h.heal * dt)
      for (const e of this.hits(h.x, h.z, h.r, false)) game.slow(e, h.slow, .25)
    }
    if (this.hymns.some(h => h.t >= h.dur)) this.hymns = this.hymns.filter(h => h.t < h.dur)
    for (const run of this.runs) this.gallop(run, dt)
    if (this.runs.some(r => r.at <= r.end)) this.runs = this.runs.filter(r => r.at > r.end)
    for (const g of this.graves) g.t += dt
    if (this.graves.some(g => g.t >= g.dur)) this.graves = this.graves.filter(g => g.t < g.dur)
  }

  /** The shield comes down, and everything it stopped goes back out. */
  private lower(w: Bulwark) {
    this.bulwark = null
    // What the wall lost is what was struck against it.
    const stored = w.stored + Math.max(0, w.wall.maxHp - w.wall.hp)
    this.act.unwall(w.wall)
    const foes = this.hits(w.x, w.z, w.r + 2, false), dmg = w.dmg * this.act.share(foes.length) + stored * w.back / Math.max(1, foes.length)
    this.act.emit({ t: 'art', id: 'oathwall', on: 'burst', x: w.x, z: w.z, r: w.r + 2, n: Math.round(stored) })
    for (const e of foes) {
      this.e.damage(e, dmg, 'physical', null, 0, true)
      if (e.dead) continue
      this.e.stun(e, .7)
      this.act.shove(e, .9)
    }
  }
  private shrink() {
    const b = this.bear!, u = this.unit, part = u.hp / u.maxHp
    this.bear = null
    u.maxHp /= b.mul
    u.hp = u.dead ? 0 : u.maxHp * part
    u.dmg = [u.dmg[0] / b.mul, u.dmg[1] / b.mul]
    u.capacity = 2
    u.leash = 3.2
    // More of them than one man can hold.
    while (u.engaged.length > u.capacity) { const id = u.engaged.pop()!, e = this.e.enemies.find(o => o.id === id); if (e?.blockUnit === u.id) e.blockUnit = -1 }
  }
  private volley(g: NonNullable<HeroArts['gale']>) {
    const h = this.e.hero, u = h.unit, s = heroStats(h.level, h.id), range = s.rangedRange + g.reach
    const first = this.act.nearest(u.x, u.z, range)
    if (!first) { g.cd = .1; return }
    g.cd = s.rangedInterval / g.rate
    const second = this.act.nearest(u.x, u.z, range, e => e !== first) ?? first
    if (!h.order) u.heading = Math.atan2(first.x - u.x, first.z - u.z)
    u.attackAnim = 0
    for (const foe of [first, second]) this.act.shoot(foe, this.act.roll(u.dmg) * s.rangedMul * this.act.aim())
  }
  private hunt(f: Falcon, dt: number) {
    const { act, e: game } = this
    f.t -= dt
    const u = this.unit
    let foe = game.enemies.find(e => e.id === f.target && !e.dead && !e.veiled)
    if (!foe && f.dive) { f.dive = false; f.wait = .5 }
    if (f.t <= 0 && !f.dive) { this.falcon = null; act.emit({ t: 'art', id: 'falcon', on: 'end', x: f.x, z: f.z, y: f.y }); return }
    const go = (x: number, y: number, z: number, speed: number) => {
      const dx = x - f.x, dy = y - f.y, dz = z - f.z, d = Math.hypot(dx, dy, dz), move = speed * dt
      if (Math.hypot(dx, dz) > .05) f.heading = Math.atan2(dx, dz)
      if (d <= move) { f.x = x; f.y = y; f.z = z; return true }
      f.x += dx / d * move; f.y += dy / d * move; f.z += dz / d * move
      return false
    }
    if (f.dive && foe) {
      if (!go(foe.x, foe.y + foe.def.height * .6, foe.z, 17)) return
      f.dive = false
      f.wait = 1.35
      game.damage(foe, f.dmg, 'physical', null, .2, true)
      act.emit({ t: 'art', id: 'falcon', on: 'hit', x: foe.x, z: foe.z, y: foe.y, by: foe.id })
      if (foe.dead) return
      foe.mark = Math.max(foe.markT > 0 ? foe.mark : 0, f.amp)
      foe.markT = Math.max(foe.markT, 4)
      this.fell(foe, f.ground)
      return
    }
    // It circles high above its prey while it looks for the next one.
    f.wait -= dt
    if (!foe || f.wait <= .35) {
      const prey = game.enemies.filter(e => !e.dead && !e.veiled)
      const worth = (e: Enemy) => (e.def.flying ? 1e7 : 0) + e.hp
      foe = prey.length ? prey.reduce((a, b) => (worth(b) > worth(a) ? b : a)) : undefined
      f.target = foe?.id ?? -1
    }
    const a = game.time * 2.4, c = foe ?? u
    go(c.x + Math.cos(a) * 1.7, 4.6, c.z + Math.sin(a) * 1.7, 9)
    if (foe && f.wait <= 0 && dist2(f.x, f.z, foe.x, foe.z) < 9) f.dive = true
  }
  private pass(g: Gate, dt: number) {
    g.t += dt
    if (g.t < .3) return
    for (const e of this.hits(g.x, g.z, g.r, false)) {
      if (g.left <= 0) break
      if (g.seen.has(e.id) || this.act.firm(e) || this.act.slips(e)) continue
      g.seen.add(e.id)
      g.left--
      const x = e.x, z = e.z
      this.act.send(e, e.def.boss ? g.back * .25 : g.back)
      e.stunT = Math.max(e.stunT, .4)
      this.act.emit({ t: 'art', id: 'starGate', on: 'send', x, z, tx: e.x, tz: e.z, by: e.id })
    }
  }
  private tread(dt: number) {
    let gone = false
    for (const m of this.mines) {
      m.life -= dt
      m.arm -= dt
      if (m.life <= 0) { gone = true; continue }
      if (m.arm > 0 || !this.e.enemies.some(e => !e.dead && !e.def.flying && !e.def.ethereal && dist2(e.x, e.z, m.x, m.z) <= .7 * .7)) continue
      m.life = 0
      gone = true
      const foes = this.hits(m.x, m.z, m.r, false), dmg = m.dmg * this.act.share(foes.length)
      this.act.emit({ t: 'art', id: 'minefield', on: 'burst', x: m.x, z: m.z, r: m.r })
      for (const e of foes) {
        this.act.unearth(e)
        this.e.damage(e, dmg, 'physical', null, 0, true, true)
        if (!e.dead) this.e.stun(e, m.stun)
      }
    }
    if (gone) this.mines = this.mines.filter(m => m.life > 0)
  }
  private gallop(run: Run, dt: number) {
    run.at -= run.speed * dt
    const s = this.act.road(run.path, Math.max(run.end, run.at)), id = run.drake ? 'drakePatrol' as const : 'stampede' as const
    run.x = s.x
    run.z = s.z
    run.dx = -s.dx
    run.dz = -s.dz
    for (const e of this.hits(run.x, run.z, run.width, run.drake)) {
      if (run.hit.has(e.id)) continue
      run.hit.add(e.id)
      this.e.damage(e, run.dmg, run.drake ? 'magic' : 'physical' as DamageType, null, 0, true)
      this.act.emit({ t: 'art', id, on: 'hit', x: e.x, z: e.z, y: e.y, by: e.id })
      if (e.dead) continue
      if (run.burn) this.e.burn(e, run.burn, 3, null)
      if (run.push) this.act.shove(e, run.push)
      if (run.stun) this.e.stun(e, run.stun)
    }
    if (run.at <= run.end) this.act.emit({ t: 'art', id, on: 'end', x: run.x, z: run.z })
  }
  /** Flyers on the ground, on their way down to it and up again. */
  private fly(dt: number) {
    for (const [id, f] of this.fallen) {
      if (f.e.dead) { this.fallen.delete(id); continue }
      const before = f.age
      f.age += dt
      f.t -= dt
      if (f.age < DOWN) f.e.y = f.from * (1 - sq(f.age / DOWN))
      else if (f.t > UP) f.e.y = 0
      else if (f.t > 0) f.e.y = 2.1 * (1 - f.t / UP)
      else {
        f.e.def = f.def
        this.act.freeFoe(f.e)
        this.fallen.delete(id)
        continue
      }
      if (before < DOWN && f.age >= DOWN) {
        this.e.stun(f.e, .5)
        this.act.emit({ t: 'art', id: 'falcon', on: 'step', x: f.e.x, z: f.e.z, by: id })
      }
    }
  }
  sweep() {
    if (!this.ice.size) return
    const live = new Set(this.e.enemies.map(e => e.id))
    for (const id of this.ice.keys()) if (!live.has(id)) this.ice.delete(id)
  }
}
