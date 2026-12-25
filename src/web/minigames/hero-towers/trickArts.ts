// What the newcomers of tricks.ts do in battle. The engine asks here before it aims, blocks, holds or hurts anybody, because
// some of them change what happens to those around them. Battles saved before they existed never get here.
import type { Enemy, GameEvent, Tower, Unit, Zone } from './engine'
import type { HostKind } from './hosts'
import { FORMS, LIFTED, SHED, TRICKS, type Trick } from './tricks'
import type { AttackStyle, DamageType, TowerKind } from './types'

/** Every newcomer has every field: enemies of one shape keep the loops over a crowded road fast. */
export interface TrickState {
  /** Time to the next turn of its trick, or what is left of this one. */
  t: number
  /** Shut, lit, rolling, on stilts, flag in hand, lying down, in the egg: whichever its trick is about. */
  on: boolean
  /** Horses lost, lives used, hits the bell still takes, thefts, comrades eaten. */
  n: number
  /** Momentum, gold in the sack, pain still to come, height in the air. */
  a: number; b: number
  /** Its twin, its queen, the leader of its flight, the tower it works on. */
  by: number
  /** A leap along the road: seconds left, where it began and where it ends. */
  air: number; from: number; to: number
  /** Seconds until something it has begun takes effect. A stun before that spoils it. */
  wind: number
  /** The health it came with. */
  base: number
  /** No show of the same trick before this. */
  sayAt: number
  /** Those it is chained to. */
  links: number[]
  /** Where it was and how it felt over the last seconds. */
  log: { hp: number; dist: number }[]
}

export type TrickShow = 'fuse' | 'boom' | 'bowl' | 'halt' | 'chip' | 'spur' | 'leap' | 'land' | 'shut' | 'open' | 'ping' | 'steal' | 'return' | 'decoy' | 'appear'
  | 'mirage' | 'burst' | 'front' | 'sway' | 'gulp' | 'shed' | 'lay' | 'hatch' | 'fall' | 'rise' | 'share' | 'umbrella' | 'ram' | 'vow' | 'gather' | 'feed'
  | 'rewind' | 'stele' | 'flag' | 'raise' | 'drop' | 'bees' | 'stoop' | 'takeoff' | 'glow' | 'thorns' | 'skate' | 'eat' | 'hook' | 'magnet' | 'scape'
  | 'spin' | 'moth' | 'guard' | 'topple' | 'beneath' | 'coins' | 'up' | 'bell' | 'bellbreak' | 'wrench' | 'ash' | 'reborn' | 'lost' | 'swap' | 'split'
  | 'clang' | 'crack' | 'rivet' | 'plate' | 'roll' | 'gust' | 'baton' | 'null' | 'sweep' | 'echo' | 'ring' | 'windup' | 'phase'
/** Something a newcomer did that the player should see: where, towards whom, and how much of it. */
export interface TrickEvent {
  t: 'trick'; show: TrickShow; kind: string; by: number
  x: number; y: number; z: number; tx: number; tz: number
  to?: number; n?: number
}

/** The parts of a battle the tricks look at ... */
export interface TrickField {
  readonly time: number
  readonly n: number
  readonly gold: number
  readonly enemies: Enemy[]
  readonly units: Unit[]
  readonly towers: (Tower | null)[]
  readonly zones: Zone[]
  enemy(id: number): Enemy | undefined
  unit(id: number): Unit | undefined
}
/** ... and what they may do to it. */
export interface TrickHands {
  emit(event: GameEvent): void
  later(t: number, run: () => void): void
  length(path: number): number
  spawn(kind: string, path: number, dist: number, lateral: number, host?: HostKind): Enemy
  place(e: Enemy): void
  /** Frees a foe from whoever holds it, and a soldier's prisoners from him. */
  release(e: Enemy): void
  loosen(u: Unit): void
  hurtUnit(u: Unit, dmg: number): void
  /** Takes health off a foe, past armour and drills, on somebody else's account. */
  harm(e: Enemy, dmg: number, tower: Tower | null, byHero: boolean): void
  /** It falls by itself, and pays. */
  fall(e: Enemy): void
  /** It is gone, and nobody gets anything for it. */
  vanish(e: Enemy): void
  /** `won` when it was never the player's before. */
  gold(n: number, won?: boolean): void
  /** Lays a stone across its road for so long. */
  slab(e: Enemy, t: number): void
  /** Whether it lies on the ground for a moment because a hero's skill brought it down. */
  grounded(e: Enemy): boolean
}

type Of<K extends Trick['kind']> = Extract<Trick, { kind: K }>
const near2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz)
/** Towers that cast spells, whatever sort of harm those do. */
const CASTS = new Set<TowerKind>(['mage', 'elemental', 'lightning', 'fire', 'binding'])
export const casts = (tower: Tower) => tower.stats.type === 'magic' || CASTS.has(tower.kind)
/** Shots that come down from above, and shots that go off on the ground. */
const FALLING = new Set<AttackStyle>(['cannon', 'bomb', 'rocket', 'balloon'])
const GROUND = new Set<AttackStyle>(['cannon', 'bomb', 'pulse', 'balloon', 'rat'])
/** Towers somebody could put a spell on: they shoot, and nobody has to walk out for them. */
const shoots = (t: Tower) => !t.neutral && !t.stats.soldiers && !t.stats.balloons && !t.stats.runners
const NONE: number[] = [], BLANK: TrickState['log'] = []
/** Seconds between two entries of the hourglass. */
const GRAIN = .25

export class TrickArts {
  // Only these few are looked up by others, so each has a list of its own.
  private readonly umbrellas = new Set<Enemy>()
  private readonly magnets = new Set<Enemy>()
  private readonly guards = new Set<Enemy>()
  private readonly stars = new Set<Enemy>()
  private readonly flags = new Set<Enemy>()
  private readonly flights = new Set<Enemy>()
  private readonly singles = new Set<Enemy>()
  /** Those a death nearby means something to. */
  private readonly watchers = new Set<Enemy>()
  /** Until when each metre of each road is slippery. */
  readonly slime: Float64Array[]
  private slippery = false
  /** Set by the engine while a blow comes down from the sky, and while it is one that everybody saw coming. */
  sky = false
  great = false
  /** Whoever strikes the blow being counted, when it is no tower. */
  from: { x: number; z: number } | null = null

  constructor(private readonly f: TrickField, private readonly act: TrickHands, lengths: number[]) {
    this.slime = lengths.map(l => new Float64Array(Math.ceil(l) + 1))
  }

  begin(e: Enemy, trick: Trick): TrickState {
    const s: TrickState = { t: 0, on: false, n: 0, a: 0, b: 0, by: -1, air: 0, from: 0, to: 0, wind: 0, base: e.maxHp, sayAt: 0, links: NONE, log: BLANK }
    // Neighbours do not all act in the same moment.
    const phase = (e.id % 5) / 5
    switch (trick.kind) {
      case 'leap': s.t = trick.every * (.4 + phase * .6); break
      case 'fog': case 'pack': case 'hush': case 'stitch': case 'stare': case 'plague': s.t = phase * .3; break
      case 'thief': case 'brood': case 'ram': case 'devour': case 'hook': case 'wreck': case 'rivet': s.t = trick.cd * (.35 + phase * .4); break
      case 'umbrella': this.umbrellas.add(e); break
      case 'magnet': this.magnets.add(e); break
      case 'guard': this.guards.add(e); break
      case 'star': this.stars.add(e); break
      case 'mourn': case 'raise': this.watchers.add(e); break
      case 'chained': s.links = []; s.t = .1 + phase * .3; break
      case 'rewind': s.log = []; break
      case 'twin': {
        // The next one through the gate is the other half of the pair.
        for (const o of this.singles) {
          if (o.dead || o.path !== e.path || Math.abs(o.dist - e.dist) > 6) continue
          this.singles.delete(o)
          s.by = o.id
          s.b = 1
          o.trick!.by = e.id
          e.lateral = o.lateral > 0 ? o.lateral - .9 : o.lateral + .9
          return s
        }
        this.singles.add(e)
        break
      }
      case 'flag': {
        s.on = ![...this.flags].some(o => !o.dead && o.path === e.path && Math.abs(o.dist - e.dist) < 9)
        if (s.on) this.flags.add(e)
        break
      }
      case 'flock': {
        const lead = [...this.flights].find(o => !o.dead && o.path === e.path && Math.abs(o.dist - e.dist) < 9)
        if (lead) s.by = lead.id
        else this.crown(e, s)
        break
      }
      case 'barge': case 'stilts': case 'bell': case 'wheel': s.on = true; s.n = trick.kind === 'bell' ? trick.hits : 0; break
      case 'gust': s.on = true; s.t = trick.t * (.5 + phase * .5); break
      case 'phase': s.on = e.id % 2 === 0; s.t = trick.t; break
      case 'queen': s.t = .1; break
      case 'swoop': case 'phoenix': s.a = 1; break
      case 'sham': s.t = trick.life; break
      case 'hatch': s.t = trick.t; break
      default: break
    }
    return s
  }

  private show(e: Enemy, show: TrickShow, tx = e.x, tz = e.z, more: { to?: number; n?: number } = {}, wait = .3) {
    const s = e.trick
    if (s) {
      if (s.sayAt > this.f.time) return
      s.sayAt = this.f.time + wait
    }
    this.act.emit({ t: 'trick', show, kind: e.kind, by: e.id, x: e.x, y: e.y, z: e.z, tx, tz, ...more })
  }
  /** One that must not be missed, whatever was shown just before. */
  private tell(e: Enemy, show: TrickShow, tx = e.x, tz = e.z, more: { to?: number; n?: number } = {}) {
    if (e.trick) e.trick.sayAt = 0
    this.show(e, show, tx, tz, more)
  }

  private near(e: { x: number; z: number }, r: number, filter: (o: Enemy) => boolean) {
    const out: Enemy[] = []
    for (const o of this.f.enemies) if (!o.dead && o !== e && near2(o.x, o.z, e.x, e.z) <= r * r && filter(o)) out.push(o)
    return out
  }
  private closest(e: Enemy, r: number, filter: (o: Enemy) => boolean) {
    let best: Enemy | null = null, d = r * r
    for (const o of this.f.enemies) {
      if (o.dead || o === e) continue
      const at = near2(o.x, o.z, e.x, e.z)
      if (at <= d && filter(o)) { best = o; d = at }
    }
    return best
  }
  private tower(e: Enemy, r: number, filter: (t: Tower) => boolean) {
    let best: Tower | null = null, d = r * r
    for (const t of this.f.towers) {
      if (!t) continue
      const at = near2(t.x, t.z, e.x, e.z)
      if (at <= d && filter(t)) { best = t; d = at }
    }
    return best
  }
  /** Fire, poison, cold and whatever else clings to somebody comes off. */
  private wash(e: Enemy) {
    e.burnT = e.poisonT = e.slowT = e.rootT = 0
    e.boom = null
  }
  private cheer(e: Enemy, mul: number, t: number) {
    if (e.cheerT > 0 && e.cheer > mul) return
    e.cheer = mul
    e.cheerT = Math.max(e.cheerT, t)
  }
  /** The first of a flight is the strongest of it. */
  private crown(e: Enemy, s: TrickState) {
    s.on = true
    s.by = -1
    e.maxHp *= 2.4
    e.hp *= 2.4
    this.flights.add(e)
  }
  private static helper(e: Enemy) { return !!e.def.sham || e.def.trick?.kind === 'worker' || e.kind === 'grublet' }

  /** One step of whatever this one is up to. */
  update(e: Enemy, dt: number) {
    const s = e.trick!, trick = e.def.trick!, { f, act } = this
    const held = e.stunT > 0, stopped = held || e.rootT > 0 || e.blockUnit >= 0 || e.blockBarrier >= 0 || e.pauseT > 0
    switch (trick.kind) {
      case 'powder':
        if (!s.on) {
          if (e.blockUnit < 0) return
          s.on = true
          s.t = trick.fuse
          this.tell(e, 'fuse')
        } else if ((s.t -= dt) <= 0) act.fall(e)
        return
      case 'pack':
        if ((s.t -= dt) > 0) return
        s.t = .4
        s.n = this.near(e, trick.r, o => o.kind === e.kind).length
        return
      case 'roll':
        if (stopped) {
          if (s.a > .3) this.tell(e, 'halt')
          s.a = 0
          return
        }
        s.a = Math.min(1, s.a + dt / trick.rise)
        // Snow only sticks to snow, and not while it burns.
        if (trick.grow && e.burnT <= 0 && s.b < trick.most!) this.swell(e, Math.min(trick.grow * dt, trick.most! - s.b))
        return
      case 'spur': if (s.t > 0) s.t -= dt; return
      case 'leap': this.leap(e, s, trick, dt, stopped); return
      case 'fog':
        if ((s.t -= dt) > 0) return
        s.t = .2
        for (const o of this.near(e, trick.r, o => !o.def.boss && o.def.trick?.kind !== 'fog')) o.fogT = .45
        return
      case 'shut':
        if (!s.on || (s.t -= dt) > 0) return
        s.on = false
        this.tell(e, 'open')
        return
      case 'thief': {
        if (s.n >= trick.most || held || (s.t -= dt) > 0) return
        s.t = .25
        const tower = this.tower(e, trick.r, t => !t.neutral), take = Math.min(LIFTED(f.n), Math.floor(f.gold))
        if (!tower || take <= 0) return
        s.n++
        s.a += take
        s.t = trick.cd
        act.gold(-take)
        this.tell(e, 'steal', tower.x, tower.z, { n: take })
        return
      }
      case 'decoy':
        if (!e.veiled || (s.t -= dt) > 0) return
        e.veiled = false
        this.tell(e, 'appear')
        return
      case 'sham': if ((s.t -= dt) <= 0) { this.tell(e, 'burst'); act.vanish(e) } return
      case 'hatch': {
        if ((s.t -= dt) > 0) return
        this.tell(e, 'hatch')
        for (let i = 0; i < trick.count; i++) act.spawn(trick.into, e.path, e.dist + i * .25, e.lateral + (i ? .3 : -.3), e.host)
        act.vanish(e)
        return
      }
      case 'brood':
        if (held || s.n >= trick.most || (s.t -= dt) > 0 || e.dist < 1.5) return
        s.t = trick.cd
        s.n++
        act.spawn(trick.egg, e.path, Math.max(0, e.dist - .7), s.n % 2 ? .45 : -.45, e.host)
        this.tell(e, 'lay')
        return
      case 'dodge': if (s.t > 0) s.t -= dt; return
      case 'twin': {
        if (!s.on) return
        const mate = f.enemy(s.by)
        if (!mate || mate.dead || mate.trick!.on) { act.fall(e); return }
        if ((s.t -= dt) > 0) return
        s.on = e.veiled = false
        e.hp = e.maxHp * trick.hp
        this.tell(e, 'rise')
        return
      }
      case 'chained':
        if ((s.t -= dt) > 0) return
        s.t = .35
        s.links = this.near(e, trick.r, o => o.kind === e.kind).sort((a, b) => near2(a.x, a.z, e.x, e.z) - near2(b.x, b.z, e.x, e.z) || a.id - b.id).slice(0, trick.most).map(o => o.id)
        return
      case 'melt':
        e.hp -= e.maxHp * trick.rate * dt
        if (e.hp <= 0) act.fall(e)
        return
      case 'ram': {
        const holder = e.blockUnit >= 0 ? f.unit(e.blockUnit) : undefined
        if (!holder || holder.role === 'hero' || held) { s.t = Math.max(s.t, trick.cd * .35); return }
        if ((s.t -= dt) > 0) return
        s.t = trick.cd
        act.release(e)
        holder.stunT = Math.max(holder.stunT, trick.stun)
        e.attackAnim = 0
        act.hurtUnit(holder, e.def.dmg[1] * e.dmgMul * .9)
        this.tell(e, 'ram', holder.x, holder.z)
        return
      }
      case 'raise': if (s.t > 0) s.t -= dt; return
      case 'rewind':
        if (s.on || (s.t -= dt) > 0) return
        s.t = GRAIN
        s.log.push({ hp: e.hp, dist: e.dist })
        if (s.log.length > Math.round(trick.back / GRAIN) + 1) s.log.shift()
        return
      case 'flag':
        if (!s.on || (s.t -= dt) > 0) return
        s.t = .25
        for (const o of this.near(e, trick.r, o => !o.def.boss)) this.inspire(o, trick)
        this.inspire(e, trick)
        return
      case 'slime': {
        const road = this.slime[e.path], at = Math.floor(e.dist)
        if (e.moving && at < road.length) { road[at] = f.time + trick.life; this.slippery = true }
        return
      }
      case 'barge':
        if (s.on && e.dist >= act.length(e.path) * trick.at && !held && !act.grounded(e)) this.unload(e, s, trick)
        return
      case 'queen': this.breed(e, s, trick, dt); return
      case 'worker': this.serve(e, s, dt); return
      case 'swoop': this.swoop(e, s, trick, dt, held); return
      case 'hush':
        if ((s.t -= dt) > 0) return
        s.t = .3
        if (held) return
        for (const t of f.towers) {
          if (!t || !casts(t) || near2(t.x, t.z, e.x, e.z) > trick.r * trick.r) continue
          t.hushF = t.hushT > 0 ? Math.min(t.hushF, trick.rate) : trick.rate
          t.hushT = .5
        }
        return
      case 'stitch': case 'stare': {
        if ((s.t -= dt) > 0) return
        s.t = .3
        // It stays with the tower it has chosen for as long as that one is in reach.
        const old = s.by >= 0 && !held ? this.tower(e, trick.r, t => t.id === s.by) : null
        const t = held ? null : old ?? this.tower(e, trick.r, shoots)
        s.by = t?.id ?? -1
        if (!t) return
        if (trick.kind === 'stitch') { t.hushF = t.hushT > 0 ? Math.min(t.hushF, trick.rate) : trick.rate; t.hushT = .5 }
        else { t.dimF = trick.sight; t.dimT = .5 }
        return
      }
      case 'phase':
        if ((s.t -= dt) > 0) return
        s.t = trick.t
        s.on = !s.on
        this.tell(e, 'phase', e.x, e.z, { n: s.on ? 1 : 0 })
        return
      case 'devour': this.devour(e, s, trick, dt, held); return
      case 'hook': this.hook(e, s, trick, dt, held); return
      case 'wreck': this.wreck(e, s, trick, dt, held); return
      case 'cocoon':
        if (!s.on) {
          if (e.dist >= act.length(e.path) * trick.at) this.spin(e, s, trick)
          return
        }
        if ((s.t -= dt) > 0) return
        this.tell(e, 'moth')
        act.spawn(trick.into, e.path, e.dist, e.lateral, e.host)
        act.vanish(e)
        return
      case 'stilts':
        if (s.on && (held || e.blockUnit >= 0 || e.blockBarrier >= 0)) this.topple(e)
        return
      case 'bell': if (s.t > 0) s.t -= dt; return
      case 'phoenix':
        s.a = Math.max(0, Math.min(1, s.a + (s.on ? -4 : 2.2) * dt))
        if (!s.on || (s.t -= dt) > 0) return
        s.on = false
        e.def = TRICKS.emberchick
        e.hp = e.maxHp * trick.hp
        act.release(e)
        this.tell(e, 'reborn')
        return
      case 'flock':
        if (s.on) return
        if (s.t > 0) {
          if ((s.t -= dt) > 0) return
          // The first to find his bearings leads from now on.
          const lead = this.lead(e)
          if (lead) s.by = lead.id
          else { this.crown(e, s); this.tell(e, 'flag') }
          return
        }
        if (!f.enemy(s.by)) { s.t = trick.t * (.75 + (e.id % 5) * .12); this.show(e, 'lost') }
        return
      case 'swap': if (s.t > 0) s.t -= dt; return
      case 'plague': {
        if ((s.t -= dt) > 0) return
        s.t += .5
        for (const u of f.units) {
          if (u.dead || this.away(u) || near2(u.x, u.z, e.x, e.z) > trick.r * trick.r) continue
          // Rot goes past any armour.
          act.hurtUnit(u, u.maxHp * trick.rate * .5 / (1 - Math.min(.85, u.armor)))
        }
        return
      }
      case 'rivet': {
        if (held || (s.t -= dt) > 0) return
        const mates = this.near(e, trick.r, o => o.plate <= 0 && !o.def.boss && !TrickArts.helper(o) && !this.lying(o))
          .sort((a, b) => b.maxHp - a.maxHp || a.id - b.id).slice(0, trick.count)
        s.t = mates.length ? trick.cd : .5
        for (const o of mates) { o.plate = 1; this.tell(e, 'rivet', o.x, o.z, { to: o.id }) }
        return
      }
      case 'wheel':
        if (s.on) {
          if (e.blockUnit < 0 && e.blockBarrier < 0) return
          s.on = false
          s.t = trick.again
          this.tell(e, 'halt')
        } else if (!stopped && (s.t -= dt) <= 0) { s.on = true; this.tell(e, 'roll') }
        return
      case 'gust':
        if ((s.t -= dt) > 0) return
        s.t = trick.t
        s.on = !s.on
        if (s.on) this.tell(e, 'gust')
        return
      case 'nullify': {
        if (s.t > 0) { s.t -= dt; return }
        const zone = f.zones.find(z => z.t < z.dur - .2 && near2(z.x, z.z, e.x, e.z) <= (z.r + .3) ** 2)
        if (!zone || held) return
        zone.dur = Math.min(zone.dur, zone.t + .1)
        s.t = trick.cd
        this.tell(e, 'null', zone.x, zone.z, { n: zone.r })
        return
      }
      case 'echo': {
        if (s.a <= 0) return
        const part = Math.min(s.a, s.b * dt)
        s.a -= part
        act.harm(e, part, null, s.on)
        return
      }
      case 'star':
        if (s.t > 0) s.t -= dt
        if (s.on && s.a <= f.time) s.on = false
        return
      default: return
    }
  }

  // ------------------------------------------------------------ one by one
  /** Puts on so much of the health it came with. */
  private swell(e: Enemy, share: number) {
    const s = e.trick!, more = s.base * share
    s.b += share
    e.maxHp += more
    e.hp += more
  }
  private leap(e: Enemy, s: TrickState, trick: Of<'leap'>, dt: number, stopped: boolean) {
    if (s.air > 0) {
      s.air -= dt
      e.dist = s.to - (s.to - s.from) * Math.max(0, s.air) / trick.dur
      if (s.air <= 0) { this.act.place(e); this.tell(e, 'land') }
      return
    }
    if (stopped || e.turnT > 0 || this.act.grounded(e) || (s.t -= dt) > 0) return
    // Chilled legs do not carry far.
    const to = Math.min(this.act.length(e.path) - 1.5, e.dist + trick.reach * (e.slowT > 0 ? e.slowF : 1))
    if (to < e.dist + .8) { s.t = .5; return }
    s.t = trick.every
    s.air = trick.dur
    s.from = e.dist
    s.to = to
    this.tell(e, 'leap')
  }
  private inspire(o: Enemy, trick: Of<'flag'>) {
    this.cheer(o, trick.mul, .5)
    o.brace = o.braceT > 0 ? Math.max(o.brace, trick.cut) : trick.cut
    o.braceT = .5
  }
  private unload(e: Enemy, s: TrickState, trick: Of<'barge'>) {
    s.on = false
    e.def = FORMS['airbarge:empty']
    e.pauseT = Math.max(e.pauseT, .8)
    this.tell(e, 'drop', e.x, e.z, { n: trick.count })
    for (let i = 0; i < trick.count; i++) {
      const man = this.act.spawn(trick.crew, e.path, Math.max(0, e.dist - Math.floor(i / 3) * .8), (i % 3 - 1) * .7, e.host)
      man.stunT = .7
    }
  }
  private breed(e: Enemy, s: TrickState, trick: Of<'queen'>, dt: number) {
    if ((s.t -= dt) > 0) return
    s.t = trick.cd
    let alive = 0
    for (const o of this.f.enemies) if (!o.dead && o.trick?.by === e.id && o.def.trick?.kind === 'worker') alive++
    const more = s.on ? 1 : trick.start
    s.on = true
    for (let i = 0; i < more && alive < trick.most; i++, alive++) this.act.spawn(trick.bee, e.path, e.dist, (i % 3 - 1) * .8, e.host).trick!.by = e.id
    if (more === 1) this.show(e, 'bees')
  }
  /** Circles around the queen, and falls with her. */
  private serve(e: Enemy, s: TrickState, dt: number) {
    const queen = this.f.enemy(s.by)
    if (!queen || queen.dead) { if (e.age > .1) this.act.fall(e); return }
    if (e.stunT > 0) return
    const a = this.f.time * 1.7 + e.id * 2.4, pull = Math.min(1, dt * 3.5)
    e.dist += (Math.max(0, queen.dist + Math.cos(a) * 1.35) - e.dist) * pull
    e.lateral += (Math.sin(a) * 1.25 - e.lateral) * pull
  }
  private swoop(e: Enemy, s: TrickState, trick: Of<'swoop'>, dt: number, held: boolean) {
    // A hero's lance has it on the ground anyway.
    if (this.act.grounded(e)) return
    s.a = Math.max(0, Math.min(1, s.a + (s.on ? -4.5 : 2.4) * dt))
    const r = s.on ? trick.r + .8 : trick.r
    const prey = this.f.units.some(u => !u.dead && !this.away(u) && near2(u.x, u.z, e.x, e.z) <= r * r)
    if (!s.on) {
      if (!prey || held || s.a < 1) return
      s.on = true
      s.t = trick.stay
      e.def = FORMS['swooper:down']
      this.tell(e, 'stoop')
      return
    }
    if (prey || e.blockUnit >= 0 || held) { s.t = trick.stay; return }
    if ((s.t -= dt) > 0) return
    s.on = false
    e.def = TRICKS.swooper
    this.tell(e, 'takeoff')
  }
  private devour(e: Enemy, s: TrickState, trick: Of<'devour'>, dt: number, held: boolean) {
    if (s.wind > 0) {
      const prey = held ? undefined : this.f.enemy(s.by)
      if (!prey || prey.dead) { s.wind = 0; s.t = 1; return }
      if ((s.wind -= dt) > 0) return
      // Its purse goes down with it, and comes out again when the gorger falls.
      e.bounty += prey.bounty
      s.n++
      s.t = trick.cd
      this.swell(e, trick.heal)
      this.tell(e, 'eat', prey.x, prey.z, { to: prey.id, n: s.n })
      this.act.vanish(prey)
      return
    }
    if (s.n >= trick.most || held || (s.t -= dt) > 0) return
    const prey = this.closest(e, trick.r, o => !o.def.boss && !o.def.flying && !TrickArts.helper(o) && o.maxHp < e.maxHp * .4 && !this.slips(o))
    if (!prey) { s.t = .3; return }
    s.by = prey.id
    s.wind = .45
    prey.stunT = Math.max(prey.stunT, .6)
    this.tell(e, 'windup', prey.x, prey.z, { to: prey.id })
  }
  private hook(e: Enemy, s: TrickState, trick: Of<'hook'>, dt: number, held: boolean) {
    if (s.wind > 0) {
      const u = held ? undefined : this.f.unit(s.by)
      if (!u || u.dead) { s.wind = 0; s.t = .8; return }
      if ((s.wind -= dt) > 0) return
      s.t = trick.cd
      this.act.loosen(u)
      u.stunT = Math.max(u.stunT, trick.stun)
      this.act.hurtUnit(u, e.def.dmg[1] * e.dmgMul * trick.hurt)
      e.attackAnim = 0
      this.tell(e, 'hook', u.x, u.z)
      return
    }
    if (held || (s.t -= dt) > 0) return
    let best: Unit | null = null, d = trick.r * trick.r
    for (const u of this.f.units) {
      if (u.dead || u.role === 'hero' || u.stunT > 0) continue
      // Whoever holds somebody comes first.
      const at = near2(u.x, u.z, e.x, e.z)
      if (at > trick.r * trick.r) continue
      const rank = at - (u.engaged.length ? 100 : 0)
      if (rank < d) { best = u; d = rank }
    }
    if (!best) { s.t = .25; return }
    s.by = best.id
    s.wind = .4
    this.tell(e, 'windup', best.x, best.z)
  }
  private wreck(e: Enemy, s: TrickState, trick: Of<'wreck'>, dt: number, held: boolean) {
    if (s.wind > 0) {
      const t = held || e.blockUnit >= 0 ? null : this.tower(e, trick.r + 1, t => t.id === s.by)
      if (!t) { s.wind = 0; s.t = 1; return }
      if ((s.wind -= dt) > 0) return
      s.t = trick.cd
      t.disabledT = Math.max(t.disabledT, trick.t)
      this.tell(e, 'wrench', t.x, t.z, { n: trick.t })
      return
    }
    if (held || e.blockUnit >= 0 || (s.t -= dt) > 0) return
    const t = this.tower(e, trick.r, t => !t.neutral && t.disabledT <= 0)
    if (!t) { s.t = .2; return }
    s.by = t.id
    s.wind = .6
    e.pauseT = Math.max(e.pauseT, .6)
    this.tell(e, 'windup', t.x, t.z)
  }
  private spin(e: Enemy, s: TrickState, trick: Of<'cocoon'>) {
    s.on = true
    s.t = trick.t
    this.act.release(e)
    this.wash(e)
    this.tell(e, 'spin')
  }
  private topple(e: Enemy) {
    const s = e.trick!, trick = e.def.trick as Of<'stilts'>
    s.on = false
    e.def = FORMS['stiltman:short']
    e.stunT = Math.max(e.stunT, trick.stun)
    this.tell(e, 'topple')
  }
  /** A shove knocks anybody off his stilts. */
  shoved(e: Enemy) { if (e.trick?.on && e.def.trick!.kind === 'stilts') this.topple(e) }
  private lead(e: Enemy) {
    for (const o of this.flights) if (!o.dead && o !== e && o.path === e.path && Math.abs(o.dist - e.dist) < 9) return o
    return null
  }

  // ------------------------------------------------------------ what the engine asks
  /** Whether somebody who stands here cannot make it out in the fog. Whoever is marked or burning shines through. */
  hidden(e: Enemy, x: number, z: number) { return e.fogT > 0 && e.markT <= 0 && e.burnT <= 0 && near2(x, z, e.x, e.z) > 4.2 * 4.2 }
  /** The hero in the sky on a dragon's wings: nobody on the road reaches that high. */
  private away(u: Unit) { return this.flying && u.role === 'hero' }
  /** Up in the air over the road, or on stilts: what happens on the ground passes below. */
  aloft(e: Enemy) {
    const s = e.trick
    if (!s || e.def.flying) return false
    return s.air > 0 || (s.on && e.def.trick!.kind === 'stilts')
  }
  /** Set by the engine: whether the hero flies as a dragon. */
  flying = false

  /** How high above the ground it is, where a flyer would hang at `hover`. */
  height(e: Enemy, hover: number) {
    const s = e.trick!, trick = e.def.trick!
    if (trick.kind === 'swoop' || trick.kind === 'phoenix') return this.act.grounded(e) ? 0 : hover * s.a * s.a * (3 - 2 * s.a)
    if (e.def.flying) return hover
    if (s.air > 0 && trick.kind === 'leap') { const k = 1 - s.air / trick.dur; return 4 * k * (1 - k) * 1.35 }
    return 0
  }

  /** How fast it is for its kind right now, and what the road and its comrades add. */
  pace(e: Enemy) {
    let mul = e.cheerT > 0 ? e.cheer : 1
    if (this.slippery && !e.def.flying && e.def.trick?.kind !== 'slime') {
      const road = this.slime[e.path]
      if (road[Math.floor(e.dist)] > this.f.time) mul *= 1.35
    }
    const s = e.trick
    if (!s) return mul
    const trick = e.def.trick!
    switch (trick.kind) {
      case 'leap': return s.air > 0 ? 0 : mul
      case 'pack': return mul * (1 + Math.min(trick.most, trick.step * s.n))
      case 'roll': return mul * (1 + (trick.top - 1) * s.a)
      case 'spur': return s.t > 0 ? mul * trick.mul : mul
      case 'decoy': return e.veiled ? mul * trick.pace : mul
      case 'mourn': return trick.pace ? mul * (1 + trick.pace * s.n) : mul
      case 'worker': return 0
      case 'wheel': return s.on ? mul * trick.mul : mul
      case 'gust': return mul * (s.on ? trick.fast : trick.slack)
      case 'flock': return mul * (s.on || s.t <= 0 ? trick.mul : trick.lost)
      default: return mul
    }
  }
  /** Metres it makes in a second on the whole, for those who aim ahead of it. */
  drift(e: Enemy) {
    const trick = e.def.trick
    if (trick?.kind !== 'leap') return e.def.speed * this.pace(e)
    return (e.def.speed * trick.every + trick.reach) / (trick.every + trick.dur)
  }
  /** What is left of its speed under slows. A skater glides on ice. */
  glide(e: Enemy, slow: number) {
    const trick = e.def.trick!
    if (trick.kind !== 'skate' || slow >= 1) return slow
    this.show(e, 'skate', e.x, e.z, {}, 2)
    return trick.mul
  }

  /** Standing still, and not fighting either. */
  busy(e: Enemy) {
    const s = e.trick!
    if (s.wind > 0) return true
    switch (e.def.trick!.kind) {
      case 'shut': case 'cocoon': case 'phoenix': case 'twin': return s.on
      case 'hatch': return true
      default: return false
    }
  }
  /** On the ground and out of the fight for now. */
  private lying(e: Enemy) {
    const kind = e.def.trick?.kind
    return !!e.trick?.on && (kind === 'twin' || kind === 'phoenix' || kind === 'cocoon')
  }
  /** Not there for any blow: lying among the dead until its twin has held out long enough, or up in the air. */
  absent(e: Enemy) { return !!e.trick && (e.trick.air > 0 || (e.trick.on && e.def.trick!.kind === 'twin')) }
  /** True while neither soldiers nor walls can get hold of it. */
  slips(e: Enemy) {
    const s = e.trick
    if (!s) return false
    const trick = e.def.trick!
    return s.air > 0 || (trick.kind === 'climb' && e.id % trick.of === 0) || (trick.kind === 'decoy' && e.veiled) || (trick.kind === 'twin' && s.on)
  }
  /** Whether slows, snares, stuns and shoves do nothing to it now. */
  firm(e: Enemy) {
    const s = e.trick
    if (!s) return false
    const kind = e.def.trick!.kind
    return s.air > 0 || (s.on && (kind === 'wheel' || kind === 'twin' || kind === 'phoenix' || kind === 'cocoon')) || kind === 'sham' || kind === 'hatch' || kind === 'worker'
  }
  /** What is left of a stun or a snare. */
  grip(e: Enemy) {
    const trick = e.def.trick
    return trick?.kind === 'shed' ? trick.hold ?? 1 : 1
  }
  /** Someone is about to stop it. What rolls fast enough goes straight through soldiers. */
  passes(e: Enemy, over: Unit | null) {
    const s = e.trick!, trick = e.def.trick!
    if (trick.kind !== 'roll' || !over || over.role === 'hero' || s.a < .25 || e.stunT > 0) return false
    s.a *= .5
    over.stunT = Math.max(over.stunT, trick.stun)
    this.act.hurtUnit(over, e.def.dmg[1] * e.dmgMul * 1.2)
    this.tell(e, 'bowl', over.x, over.z)
    return true
  }

  /** Whether a tower does better to shoot at somebody else while it can: its crew sees what becomes of its shots. */
  futile(e: Enemy, tower: Tower): boolean {
    const s = e.trick
    if (!s) return false
    const trick = e.def.trick!, { type, style, dmg, splash, interval } = tower.stats
    switch (trick.kind) {
      case 'shut': case 'cocoon': return s.on
      case 'phase': return (type === 'physical' && s.on) || (type === 'magic' && !s.on)
      case 'stilts': return s.on && GROUND.has(style)
      case 'front': return splash <= 0 && this.ahead(e, tower, trick.cone)
      case 'glow': case 'split': return casts(tower)
      case 'spur': return trick.by === 'magic' ? type === 'magic' : false
      case 'skate': return !!tower.stats.slow || !!tower.stats.auraSlow
      // Heavy bolts are too dear to waste on a bell.
      case 'bell': return s.n > 0 && interval >= 1.6 && (dmg[0] + dmg[1]) / 2 > e.maxHp * .06
      default: return false
    }
  }
  private ahead(e: Enemy, from: { x: number; z: number }, cone: number) {
    const dx = from.x - e.x, dz = from.z - e.z, d = Math.hypot(dx, dz)
    return d < .01 || (dx * Math.sin(e.heading) + dz * Math.cos(e.heading)) / d >= cone
  }
  /** The crab a shell, bomb or rocket goes for instead of the one it was meant for. */
  magnet(target: Enemy, style: AttackStyle) {
    if (!this.magnets.size || !FALLING.has(style) || target.def.flying) return target
    for (const g of this.magnets) {
      const trick = g.def.trick as Of<'magnet'>
      if (g.dead || g === target || g.stunT > 0 || near2(g.x, g.z, target.x, target.z) > trick.r * trick.r) continue
      this.show(g, 'magnet', target.x, target.z, {}, .5)
      return g
    }
    return target
  }
  /** A blow everybody can see coming: the starfall guard raises his ring for it. */
  warned(x: number, z: number, r: number, delay: number) {
    for (const g of this.stars) {
      const s = g.trick!, trick = g.def.trick as Of<'star'>
      if (g.dead || g.stunT > 0 || s.t > 0 || near2(g.x, g.z, x, z) > (r + trick.r * .8) ** 2) continue
      s.on = true
      s.a = this.f.time + delay + .2
      s.t = trick.cd
      this.tell(g, 'ring', x, z, { n: delay })
    }
  }

  // ------------------------------------------------------------ blows
  /** What is left of a blow before armour and drills have their say. Nothing means it missed, or was taken by something else. */
  before(e: Enemy, a: number, type: DamageType, tower: Tower | null, splash: boolean, steady: boolean, byHero: boolean): number {
    const s = e.trick, trick = e.def.trick, style = tower?.stats.style
    // Those who are not there for a blow come first: it takes nothing from them.
    if (s && trick) {
      const ground = (!!style && GROUND.has(style)) || (steady && (!!tower || byHero))
      if (s.air > 0 && (e.def.flying ? !splash && !steady && (!!tower || !!this.from) : ground)) { this.show(e, 'beneath'); return 0 }
      if (trick.kind === 'stilts' && s.on && ground) { this.show(e, 'beneath', e.x, e.z, {}, .8); return 0 }
      if (trick.kind === 'twin' && s.on) return 0
      if (trick.kind === 'dodge' && tower && !steady && s.t <= 0 && e.stunT <= 0 && (trick.by === 'shot' ? !splash && e.rootT <= 0 : type === 'magic')) {
        s.t = trick.cd
        this.tell(e, trick.by === 'shot' ? 'sway' : 'gulp', tower.x, tower.z)
        return 0
      }
      if (trick.kind === 'decoy' && !s.on && !steady && e.blockUnit < 0 && e.blockBarrier < 0 && e.stunT <= 0 && e.rootT <= 0) {
        this.slipOut(e, s, trick)
        return 0
      }
    }
    if (e.plate > 0 && !steady) {
      e.plate = 0
      this.act.emit({ t: 'trick', show: 'plate', kind: e.kind, by: e.id, x: e.x, y: e.y, z: e.z, tx: e.x, tz: e.z })
      return 0
    }
    if (s && trick?.kind === 'bell' && s.n > 0) {
      if (steady) { if (s.t > 0) return 0; s.t = .5 }
      s.n--
      if (s.n > 0) this.show(e, 'bell', e.x, e.z, { n: s.n }, .08)
      else { s.on = false; this.tell(e, 'bellbreak') }
      return 0
    }
    if (e.braceT > 0) a *= 1 - e.brace
    if (this.umbrellas.size && !steady && (this.sky || (style && FALLING.has(style)))) a *= this.shelter(e)
    if (this.great && this.stars.size) for (const g of this.stars) {
      const star = g.def.trick as Of<'star'>
      if (!g.dead && g.trick!.on && near2(g.x, g.z, e.x, e.z) <= star.r * star.r) { a *= star.cut; break }
    }
    if (!s || !trick) return a
    switch (trick.kind) {
      case 'shut': if (s.on) { a *= steady ? trick.seep : trick.cut; if (!steady) this.show(e, 'ping', e.x, e.z, {}, .4) } break
      case 'front': {
        const from = tower ?? this.from
        if (from && !splash && !steady && e.stunT <= 0 && this.ahead(e, from, trick.cone)) { a *= trick.cut; this.show(e, 'front', from.x, from.z, {}, .4) }
        break
      }
      case 'magnet': if (style && FALLING.has(style)) a *= trick.own; break
      case 'mourn': if (trick.cut) a *= 1 - trick.cut * s.n; break
      case 'phase': if ((type === 'physical' && s.on) || (type === 'magic' && !s.on)) { a *= trick.cut; if (!steady) this.show(e, 'ping', e.x, e.z, {}, .5) } break
      case 'cocoon': if (s.on) a *= trick.cut; break
      case 'wheel': if (s.on) a *= trick.cut; break
      default: break
    }
    return a
  }
  private shelter(e: Enemy) {
    if (e.def.boss) return 1
    let best = 1
    for (const g of this.umbrellas) {
      if (g.dead || g.stunT > 0) continue
      const trick = g.def.trick as Of<'umbrella'>
      if (g !== e && near2(g.x, g.z, e.x, e.z) > trick.r * trick.r) continue
      this.show(g, 'umbrella', e.x, e.z, {}, .4)
      best = Math.min(best, g === e ? trick.own : trick.cut)
    }
    return best
  }
  private slipOut(e: Enemy, s: TrickState, trick: Of<'decoy'>) {
    s.on = e.veiled = true
    s.t = trick.hide
    const dummy = this.act.spawn('strawman', e.path, e.dist, e.lateral, e.host)
    dummy.hp = dummy.maxHp = e.maxHp * trick.share
    this.tell(e, 'decoy')
  }

  /** The last word on a blow, once armour, arts and drills have taken their part. */
  weigh(e: Enemy, a: number, tower: Tower | null, splash: boolean, steady: boolean, byHero: boolean): number {
    if (a <= 0) return a
    if (this.guards.size && !steady && (e.def.boss || e.def.escort)) {
      for (const g of this.guards) {
        const trick = g.def.trick as Of<'guard'>
        if (g.dead || g === e || g.stunT > 0 || near2(g.x, g.z, e.x, e.z) > trick.r * trick.r) continue
        const part = a * trick.share
        a -= part
        this.show(g, 'guard', e.x, e.z, { to: e.id }, .4)
        this.act.harm(g, part, tower, byHero)
        break
      }
    }
    const s = e.trick
    if (!s) return a
    const trick = e.def.trick!
    switch (trick.kind) {
      case 'spur': {
        const limit = e.maxHp * (trick.at ?? 1)
        if (trick.by !== 'heavy' || steady || a < limit) break
        s.t = trick.t
        this.tell(e, 'spur')
        return limit + (a - limit) * .5
      }
      case 'chained': {
        if (splash || steady || !s.links.length) break
        const mates = s.links.map(id => this.f.enemy(id)).filter((o): o is Enemy => !!o && !o.dead)
        if (!mates.length) break
        const part = a / (mates.length + 1)
        this.show(e, 'share', mates[0].x, mates[0].z, { n: mates.length }, .35)
        for (const o of mates) this.act.harm(o, part, tower, byHero)
        return part
      }
      case 'anvil': {
        if (!steady && a >= e.maxHp * trick.crack) {
          if (s.a > .1) this.tell(e, 'crack')
          s.a = 0
          break
        }
        const left = a * (1 - s.a)
        if (!steady) { s.a = Math.min(trick.most, s.a + trick.step); this.show(e, 'clang', e.x, e.z, { n: s.a }, .5) }
        return left
      }
      case 'echo': {
        const now = e.maxHp * trick.at
        if (steady || a <= now) break
        s.a += a - now
        s.b = s.a / trick.t
        // Whoever dealt most of it lately gets the credit.
        s.on = byHero
        this.show(e, 'echo', e.x, e.z, {}, .5)
        return now
      }
      default: break
    }
    return a
  }

  /** It has just lost health, and lives. */
  felt(e: Enemy, a: number, type: DamageType, tower: Tower | null, steady: boolean, byHero: boolean) {
    const s = e.trick!, trick = e.def.trick!, left = e.hp / e.maxHp
    const spell = type === 'magic' && !steady && (!!tower || byHero)
    switch (trick.kind) {
      case 'roll':
        if (!trick.grow || steady || a < e.maxHp * .07) return
        s.a *= .5
        if (s.b <= 0) return
        this.swell(e, -Math.min(s.b, .12))
        e.hp = Math.max(1, e.hp)
        this.tell(e, 'chip')
        return
      case 'spur': if (trick.by === 'magic' && spell) { s.t = trick.t; this.show(e, 'spur', e.x, e.z, {}, .6) } return
      case 'shut': {
        const stage = Math.floor((1 - left) / trick.step + 1e-6)
        if (s.on || stage <= s.n) return
        s.n = stage
        s.on = true
        s.t = trick.t
        this.tell(e, 'shut')
        return
      }
      case 'shed': {
        const stage = trick.at.filter(at => left <= at).length
        if (stage <= s.n) return
        s.n = stage
        e.def = FORMS[e.kind + ':' + stage]
        this.tell(e, 'shed', e.x, e.z, { n: stage })
        return
      }
      case 'mirage':
        if (s.on || steady) return
        s.on = true
        this.tell(e, 'mirage')
        for (let i = 0; i < trick.count; i++) {
          const shade = this.act.spawn('mirage', e.path, e.dist + .5 - i, Math.max(-1.1, Math.min(1.1, e.lateral + (i ? -.8 : .8))), e.host)
          shade.maxHp = shade.hp = 1
        }
        return
      case 'glow': {
        if (!spell) return
        const hurt = this.near(e, trick.r, o => o.hp < o.maxHp && !o.def.boss && !this.lying(o)).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp || x.id - y.id).slice(0, 4)
        if (!hurt.length) return
        for (const o of hurt) o.hp = Math.min(o.maxHp, o.hp + a * trick.share / hurt.length)
        this.show(e, 'glow', hurt[0].x, hurt[0].z, { to: hurt[0].id }, .5)
        return
      }
      case 'split':
        if (!spell || s.b >= trick.most || ++s.n < trick.spells) return
        s.n = 0
        s.b++
        this.act.spawn(trick.into, e.path, Math.max(0, e.dist - .4), e.lateral + (s.b % 2 ? .7 : -.7), e.host)
        this.tell(e, 'split')
        return
      case 'rewind': {
        const past = s.log[0]
        if (s.on || left > trick.at || !past) return
        s.on = true
        const { x, z } = e
        this.act.release(e)
        this.wash(e)
        e.hp = Math.max(e.hp, past.hp)
        e.dist = Math.min(e.dist, past.dist)
        this.act.place(e)
        this.tell(e, 'rewind', x, z)
        return
      }
      case 'cocoon': if (!s.on && left <= trick.hp) this.spin(e, s, trick); return
      case 'swap': {
        if (left > trick.at || s.t > 0) return
        const mate = this.f.enemies.filter(o => !o.dead && o !== e && o.path === e.path && o.dist < e.dist - 1 && o.dist > e.dist - trick.reach && !o.def.boss && !o.def.flying
          && o.hp >= o.maxHp * .85 && !TrickArts.helper(o) && !this.lying(o) && o.maxHp < e.maxHp * 5).sort((x, y) => x.dist - y.dist)[0]
        if (!mate) return
        s.t = trick.cd
        const { x, z, dist, lateral } = e
        this.act.release(e)
        this.act.release(mate)
        e.dist = mate.dist; e.lateral = mate.lateral
        mate.dist = dist; mate.lateral = lateral
        this.act.place(e)
        this.act.place(mate)
        this.tell(e, 'swap', x, z, { to: mate.id })
        return
      }
      case 'loot': this.spill(e, s); return
      default: return
    }
  }
  /** Gold for every tenth of its health gone by now. */
  private spill(e: Enemy, s: TrickState) {
    const due = Math.min(10, Math.floor((1 - Math.max(0, e.hp) / e.maxHp) * 10 + 1e-6)) - s.n
    if (due <= 0) return
    s.n += due
    const coins = due * SHED(this.f.n)
    this.act.gold(coins, true)
    this.tell(e, 'coins', e.x, e.z, { n: coins })
  }
  /** Whoever strikes it up close. */
  prick(e: Enemy, u: Unit, dmg: number) {
    const trick = e.def.trick
    if (trick?.kind !== 'thorns' || u.dead) return
    this.show(e, 'thorns', u.x, u.z, {}, .4)
    this.act.hurtUnit(u, Math.min(dmg * trick.share, u.maxHp * trick.most) / (1 - Math.min(.85, u.armor)))
  }
  /** It strikes a soldier or a wall. How much harder it hits the wall, and who else catches the blow. */
  siege(e: Enemy) { const trick = e.def.trick; return trick?.kind === 'ram' ? trick.siege : 1 }
  might(e: Enemy) { const trick = e.def.trick; return trick?.kind === 'mourn' && trick.might ? 1 + trick.might * e.trick!.n : 1 }
  swings(e: Enemy, at: Unit, dmg: number) {
    const trick = e.def.trick
    if (trick?.kind !== 'sweep') return
    this.show(e, 'sweep', at.x, at.z, { n: trick.r }, .3)
    for (const u of this.f.units) if (u !== at && !u.dead && !this.away(u) && near2(u.x, u.z, e.x, e.z) <= trick.r * trick.r) this.act.hurtUnit(u, dmg * trick.share)
  }

  // ------------------------------------------------------------ the end
  /** It should fall now. True when it does not, for the time being. */
  fell(e: Enemy): boolean {
    const s = e.trick
    if (!s) return false
    const trick = e.def.trick!
    switch (trick.kind) {
      case 'twin': {
        const mate = s.on ? undefined : this.f.enemy(s.by)
        if (!mate || mate.dead || mate.trick!.on) return false
        s.on = e.veiled = true
        s.t = trick.t
        e.hp = 1
        this.act.release(e)
        this.wash(e)
        this.tell(e, 'fall', mate.x, mate.z)
        return true
      }
      case 'lives':
        if (s.n >= trick.count) return false
        s.n++
        e.hp = e.maxHp * trick.hp
        this.wash(e)
        e.pauseT = Math.max(e.pauseT, .35)
        this.tell(e, 'up', e.x, e.z, { n: trick.count - s.n + 1 })
        return true
      case 'phoenix':
        if (s.on || s.n >= trick.most || this.act.grounded(e)) return false
        s.n++
        s.on = true
        s.t = trick.t
        e.def = FORMS['emberchick:egg']
        e.hp = e.maxHp * trick.egg
        this.act.release(e)
        this.wash(e)
        e.stunT = 0
        this.tell(e, 'ash')
        return true
      default: return false
    }
  }

  /** It leaves the battle beaten, whichever way: what it had taken comes back, and somebody else picks up what it carried. */
  parted(e: Enemy) {
    const s = e.trick
    if (!s) return
    const trick = e.def.trick!
    if (trick.kind === 'thief' && s.a > 0) {
      this.act.gold(s.a)
      this.tell(e, 'return', e.x, e.z, { n: s.a })
      s.a = 0
    } else if (trick.kind === 'flag' && s.on) {
      s.on = false
      this.flags.delete(e)
      const heir = this.closest(e, trick.pass, o => o.kind === e.kind && !o.trick!.on)
      if (!heir) return
      heir.trick!.on = true
      this.flags.add(heir)
      this.tell(e, 'flag', heir.x, heir.z, { to: heir.id })
    } else if (trick.kind === 'loot') { e.hp = 0; this.spill(e, s) }
  }
  /** An image, a dummy or an egg has gone to pieces. */
  burst(e: Enemy) { this.tell(e, 'burst') }

  /** It is dead. What it leaves behind, and what the others make of it. */
  died(e: Enemy) {
    const s = e.trick, { act } = this
    this.parted(e)
    if (s) {
      const trick = e.def.trick!
      switch (trick.kind) {
        case 'powder': {
          const hurt = (e.def.dmg[0] + e.def.dmg[1]) / 2 * e.dmgMul * trick.hurt, blast = e.maxHp * trick.share, { x, z } = e
          // One keg sets off the next a moment later.
          act.later(.1, () => {
            this.tell(e, 'boom', x, z, { n: trick.r })
            for (const u of [...this.f.units]) if (!u.dead && !this.away(u) && near2(u.x, u.z, x, z) <= trick.r * trick.r) act.hurtUnit(u, hurt)
            for (const o of [...this.f.enemies]) if (!o.dead && !o.def.flying && !this.absent(o) && near2(o.x, o.z, x, z) <= trick.r * trick.r) act.harm(o, blast, null, false)
          })
          break
        }
        case 'stele': act.slab(e, trick.t); this.tell(e, 'stele', e.x, e.z, { n: trick.t }); break
        case 'scape': {
          const mates = this.near(e, trick.r, o => !o.def.boss && !TrickArts.helper(o) && !this.lying(o))
          for (const o of mates) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * trick.heal); this.wash(o) }
          if (mates.length) this.tell(e, 'scape', e.x, e.z, { n: trick.r })
          break
        }
        case 'baton': {
          const mate = this.closest(e, trick.reach, o => !o.def.boss && !o.def.flying && !TrickArts.helper(o) && !this.lying(o))
          if (!mate) break
          this.cheer(mate, trick.mul, trick.t)
          mate.hp = Math.min(mate.maxHp, mate.hp + mate.maxHp * trick.heal)
          this.tell(e, 'baton', mate.x, mate.z, { to: mate.id })
          break
        }
        case 'chained':
          for (const id of s.links) { const o = this.f.enemy(id); if (o && !o.dead) o.stunT = Math.max(o.stunT, trick.daze) }
          break
        default: break
      }
    }
    if (!this.watchers.size || e.def.sham || e.def.trick?.kind === 'worker') return
    for (const w of this.watchers) {
      const trick = w.def.trick!
      if (w.dead || w === e || (trick.kind !== 'mourn' && trick.kind !== 'raise') || near2(w.x, w.z, e.x, e.z) > trick.r * trick.r) continue
      const own = w.trick!
      if (trick.kind === 'raise') { this.raise(w, own, trick, e); continue }
      if (own.n >= trick.most) continue
      own.n++
      if (trick.grow) { this.swell(w, trick.grow); this.show(w, 'gather', e.x, e.z, { n: own.n }) }
      if (trick.heal) { if (w.hp >= w.maxHp) { own.n--; continue } w.hp = Math.min(w.maxHp, w.hp + w.maxHp * trick.heal); this.show(w, 'feed', e.x, e.z) }
      if (trick.pace) this.show(w, 'vow', e.x, e.z, { n: own.n })
    }
  }
  private raise(w: Enemy, s: TrickState, trick: Of<'raise'>, e: Enemy) {
    if (s.t > 0 || s.n >= trick.most || w.stunT > 0 || e.ghost || e.def.boss || e.def.spawnOnDeath || e.def.trick?.kind === 'raise' || TrickArts.helper(e)) return
    s.n++
    s.t = trick.cd
    const { path, dist, lateral, host, maxHp, kind } = e
    this.tell(w, 'raise', e.x, e.z, { n: trick.most - s.n })
    this.act.later(.8, () => {
      const ghost = this.act.spawn(kind, path, dist, lateral, host)
      ghost.hp = ghost.maxHp = maxHp * trick.hp
      if (ghost.trick) ghost.trick.base = ghost.maxHp
      ghost.ghost = true
      ghost.bounty = 0
      ghost.stunT = .4
    })
  }

  /** Forgets the fallen, once a step. */
  sweep() {
    for (const list of [this.umbrellas, this.magnets, this.guards, this.stars, this.flags, this.flights, this.singles, this.watchers]) for (const e of list) if (e.dead) list.delete(e)
  }
}
