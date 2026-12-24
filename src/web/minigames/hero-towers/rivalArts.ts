// How the rivals of rivals.ts fight. The engine asks here before it aims, blocks, holds or hurts one of them. Nothing in
// this file draws a random number, so a battle without rivals plays exactly as it did before they existed.
import type { Balloon, Enemy, GameEvent, Runner, Tower, Unit } from './engine'
import type { RivalArt } from './rivals'
import type { DamageType, TowerKind } from './types'

/** Every rival has every field: enemies of one shape keep the loops over a crowded road fast. */
export interface RivalState {
  /** Time to the next change of stance, throw or ring of the bell. How long a vaulter still dashes after it landed. */
  t: number
  /** Pole in hand, mirror lit, under the ground, sword drawn, roof whole. */
  on: boolean
  /** Bolts swallowed by a copper sentinel, layers left on a kite, the damage a puppet is proof against (see TEMPER). */
  n: number
  /** Damage of the sort a puppet is learning, and of the sort that breaks its skin. All layers of a kite, and steady damage
   * on it. Where a vaulter's run-up began. */
  a: number; b: number
  /** Until when a night walker stays visible after it has been hit. */
  shownT: number
  /** A leap: seconds left, where it began and where it ends. */
  leapT: number; from: number; to: number
  /** No show of the same trick before this. */
  sayAt: number
}
/** What a puppet can be proof against: nothing yet, weapons, spells, pure force. */
export const TEMPER: (DamageType | null)[] = [null, 'physical', 'magic', 'true']

export type RivalShow = 'block' | 'vault' | 'land' | 'plink' | 'yield' | 'ground' | 'discharge' | 'reveal' | 'snatch' | 'defuse' | 'throw'
  | 'harpoon' | 'dive' | 'surface' | 'unearth' | 'bathe' | 'temper' | 'crack' | 'tear' | 'lift' | 'reflect' | 'mirror' | 'dim' | 'deflect' | 'toll' | 'parry' | 'sheathe' | 'draw'
  | 'glance' | 'devour'
/** Something a rival did that the player should see: from where, to where, and against which tower. */
export interface RivalEvent {
  t: 'rival'; show: RivalShow; kind: string; by: number
  x: number; y: number; z: number; tx: number; tz: number
  tower?: TowerKind
}

/** Part of an arrow or bolt that gets through a pavise. */
export const PAVISE_SHARE = .3

/** The parts of a battle the arts look at ... */
export interface RivalField {
  readonly time: number
  readonly enemies: Enemy[]
  readonly units: Unit[]
  readonly towers: (Tower | null)[]
  readonly barriers: { x: number; z: number }[]
  readonly balloons: Balloon[]
  readonly runners: Runner[]
  readonly mines: { x: number; z: number; dmg: number; tower: Tower }[]
  unit(id: number): Unit | undefined
  stun(e: Enemy, t: number): void
}
/** ... and what they may do to it. */
export interface RivalHooks {
  emit(event: GameEvent): void
  roadLength(path: number): number
  release(e: Enemy): void
  place(e: Enemy): void
  banish(u: Unit): void
  popBalloon(b: Balloon): void
  fellRunner(r: Runner): void
  hurtUnit(u: Unit, dmg: number): void
}

const near2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz)
/** Towers whose shot goes off or spreads at the target, even for the one it was aimed at. */
const BLASTS = new Set(['cannon', 'bomb', 'pulse', 'flame', 'balloon', 'rat'])
/** Those who answer a call from beyond: they are the ones a requiem sends back. */
const CALLED = new Set(['skeleton', 'elf', 'treant', 'wolf', 'bear', 'angel'])
const FIRE = (tower: Tower) => tower.kind === 'fire' || tower.spec === 'pyro'
/** Towers that cast spells, whatever sort of harm those do. */
const CASTS = new Set<TowerKind>(['mage', 'elemental', 'lightning', 'fire', 'binding'])
const LIGHTNING = (tower: Tower) => tower.kind === 'lightning' || (tower.kind === 'balloon' && tower.spec === 'storm')

export class RivalArts {
  // Only these few are looked up by others, so each has a list of its own.
  private readonly shields = new Set<Enemy>()
  private readonly rods = new Set<Enemy>()
  private readonly mirrors = new Set<Enemy>()
  /** Tower damage that came to nothing, by tower and by rival: the defeat report names the worst of it. */
  readonly wasted = new Map<string, number>()

  constructor(private readonly field: RivalField, private readonly act: RivalHooks) {}

  /** Until when nobody remembers his art, see `bare`. */
  private bareUntil = -1
  private get mute() { return this.field.time < this.bareUntil }
  /** For some seconds every rival is an ordinary soldier: masks fall, diggers surface, mirrors go dark. */
  bare(t: number) {
    this.bareUntil = Math.max(this.bareUntil, this.field.time + t)
    for (const e of this.field.enemies) {
      if (!e.rival || e.dead) continue
      if (e.def.art!.kind === 'burrow' && e.rival.on) this.surface(e, Math.max(t, (e.def.art as Extract<RivalArt, { kind: 'burrow' }>).up))
      e.veiled = false
    }
  }

  begin(e: Enemy, art: RivalArt): RivalState {
    const s: RivalState = { t: 0, on: false, n: 0, a: 0, b: 0, shownT: 0, leapT: 0, from: 0, to: 0, sayAt: 0 }
    // Neighbours do not dive, dim or draw in step.
    const phase = (e.id % 5) / 5
    switch (art.kind) {
      case 'pavise': this.shields.add(e); break
      case 'rod': this.rods.add(e); break
      case 'vault': s.on = true; s.a = e.dist; break
      case 'veil': e.veiled = true; break
      case 'burrow': s.t = 1 + phase * art.up; break
      case 'kite': s.n = s.a = Math.max(4, Math.min(30, Math.round(e.maxHp / art.layer))); break
      case 'mirror': this.mirrors.add(e); s.on = true; s.t = art.up * (.6 + phase * .4); break
      case 'flawless': s.on = true; s.t = art.guard; break
      case 'harpoon': case 'requiem': case 'ratcatcher': s.t = art.cd * (.5 + phase * .5); break
      default: break
    }
    return s
  }

  private show(e: Enemy, show: RivalShow, tx = e.x, tz = e.z, tower?: TowerKind, wait = .3) {
    const s = e.rival!
    if (s.sayAt > this.field.time) return
    s.sayAt = this.field.time + wait
    this.act.emit({ t: 'rival', show, kind: e.kind, by: e.id, x: e.x, y: e.y, z: e.z, tx, tz, tower })
  }

  /** One step of whatever this rival is up to. */
  update(e: Enemy, dt: number) {
    const s = e.rival!, art = e.def.art!, f = this.field, act = this.act
    if (s.shownT > 0) s.shownT -= dt
    if (this.bareUntil > 0 && this.mute && s.leapT <= 0) {
      e.veiled = false
      // The dash of a vaulter that has just landed runs out meanwhile, not afterwards.
      if (art.kind === 'vault' && s.t > 0) s.t -= dt
      return
    }
    if (e.stunT > 0 && art.kind !== 'burrow' && art.kind !== 'veil' && s.leapT <= 0) return
    switch (art.kind) {
      case 'vault':
        if (s.leapT <= 0) {
          if (s.t > 0) s.t -= dt
          // Being held or snared costs it the run-up. s.a is where this run began.
          if (e.blockUnit >= 0 || e.blockBarrier >= 0 || e.rootT > 0) s.a = e.dist
          else if (!s.on && e.dist - s.a >= art.run) s.on = true
          return
        }
        s.leapT -= dt
        e.dist = s.to - (s.to - s.from) * Math.max(0, s.leapT) / art.dur
        if (s.leapT <= 0) { s.a = e.dist; s.t = art.dash; s.sayAt = 0; act.place(e); this.show(e, 'land') }
        return
      case 'veil': {
        const seen = this.seen(e, art.soldier)
        if (seen && e.veiled) this.show(e, 'reveal', e.x, e.z, undefined, 1)
        e.veiled = !seen
        return
      }
      case 'burrow':
        if ((s.t -= dt) > 0) return
        if (s.on || e.dist > act.roadLength(e.path) - 7) this.surface(e, art.up)
        else if (e.stunT <= 0 && e.rootT <= 0) {
          act.release(e)
          s.on = e.veiled = true
          s.t = art.under
          this.show(e, 'dive', e.x, e.z, undefined, 0)
        }
        return
      case 'mirror':
        if ((s.t -= dt) > 0) return
        s.on = !s.on
        s.t = s.on ? art.up : art.down
        s.sayAt = 0
        this.show(e, s.on ? 'mirror' : 'dim')
        return
      case 'flawless':
        if ((s.t -= dt) > 0) return
        s.on = !s.on
        s.t = s.on ? art.guard : art.open
        if (!s.on) e.pauseT = Math.max(e.pauseT, art.open * .7)
        s.sayAt = 0
        this.show(e, s.on ? 'draw' : 'sheathe')
        return
      case 'unmoved': {
        const holder = e.blockUnit >= 0 ? f.unit(e.blockUnit) : undefined
        if (!holder || holder.role === 'hero') { s.t = Math.max(s.t, art.throwCd * .4); return }
        if ((s.t -= dt) > 0) return
        s.t = art.throwCd
        act.release(e)
        holder.stunT = Math.max(holder.stunT, art.stun)
        act.hurtUnit(holder, e.def.dmg[1] * e.dmgMul * .8)
        s.sayAt = 0
        this.show(e, 'throw', holder.x, holder.z)
        return
      }
      case 'ratcatcher': {
        if ((s.t -= dt) > 0) return
        s.t = .25
        const r2 = art.r * art.r
        const rat = f.runners.find(r => r.model === 'bombrat' && near2(r.x, r.z, e.x, e.z) <= r2)
        if (rat) { act.fellRunner(rat); s.t = art.cd; s.sayAt = 0; this.show(e, 'snatch', rat.x, rat.z, 'ratnest'); return }
        const mine = f.mines.find(m => m.dmg > 0 && near2(m.x, m.z, e.x, e.z) <= r2)
        if (mine) {
          f.mines.splice(f.mines.indexOf(mine), 1)
          mine.tower.mines = Math.max(0, mine.tower.mines - 1)
          s.t = art.cd
          s.sayAt = 0
          this.show(e, 'defuse', mine.x, mine.z, 'bomb')
        }
        return
      }
      case 'harpoon': {
        if ((s.t -= dt) > 0) return
        s.t = .3
        const r2 = art.r * art.r
        const balloon = f.balloons.find(b => near2(b.x, b.z, e.x, e.z) <= r2)
        const rider = balloon ? undefined : f.runners.find(r => r.model === 'horsearcher' && near2(r.x, r.z, e.x, e.z) <= r2)
        const at = balloon ?? rider
        if (!at) return
        s.t = art.cd
        s.sayAt = 0
        e.attackAnim = 0
        e.pauseT = Math.max(e.pauseT, .4)
        this.show(e, 'harpoon', at.x, at.z, balloon ? 'balloon' : 'outriders')
        if (balloon) act.popBalloon(balloon)
        else act.fellRunner(rider!)
        return
      }
      case 'requiem': {
        if ((s.t -= dt) > 0) return
        s.t = .3
        let soul: Unit | undefined, best = art.r * art.r
        for (const u of f.units) {
          if (u.dead || !CALLED.has(u.model)) continue
          const d = near2(u.x, u.z, e.x, e.z)
          if (d <= best) { best = d; soul = u }
        }
        if (!soul) return
        s.t = art.cd
        s.sayAt = 0
        e.attackAnim = 0
        this.show(e, 'toll', soul.x, soul.z)
        act.banish(soul)
        return
      }
      default: return
    }
  }

  /** A mine under its feet throws a digger out of its tunnel. */
  unearth(e: Enemy) {
    const art = e.def.art!
    if (art.kind === 'burrow' && e.rival!.on) this.surface(e, art.up)
  }
  private surface(e: Enemy, up: number) {
    const s = e.rival!
    if (s.on) { s.sayAt = 0; this.show(e, 'surface') }
    s.on = e.veiled = false
    s.t = up
  }

  /** A night walker shows itself to everybody beside soldiers and walls, and whenever something clings to it. */
  private seen(e: Enemy, soldier: number) {
    const s = e.rival!, f = this.field
    if (s.shownT > 0 || e.burnT > 0 || e.poisonT > 0 || e.markT > 0 || e.stunT > 0 || e.blockUnit >= 0 || e.blockBarrier >= 0
      || e.dist > this.act.roadLength(e.path) - 6) return true
    for (const u of f.units) if (!u.dead && near2(u.x, u.z, e.x, e.z) <= soldier * soldier) return true
    return f.barriers.some(b => near2(b.x, b.z, e.x, e.z) <= soldier * soldier)
  }

  /** Whether someone who stands here can make out a night walker nobody else sees. */
  glimpse(e: Enemy, x: number, z: number) {
    const art = e.def.art
    return art?.kind === 'veil' && near2(x, z, e.x, e.z) <= art.near * art.near
  }

  /** How high above the road a leaping vaulter is. */
  lift(e: Enemy) {
    const s = e.rival!, art = e.def.art!
    if (art.kind !== 'vault' || s.leapT <= 0) return 0
    const k = 1 - s.leapT / art.dur
    return 4 * k * (1 - k) * 2.1
  }

  /** On top of its own speed. */
  pace(e: Enemy) {
    const s = e.rival!, art = e.def.art!
    if (s.leapT > 0) return 0
    if (this.mute) return 1
    if (art.kind === 'vault') return s.t > 0 ? 1.3 : 1
    if (art.kind === 'burrow') return s.on ? art.speed : 1
    if (art.kind === 'firebath') return e.burnT > 0 ? art.haste : 1
    return 1
  }

  /** True while neither soldiers nor walls can get hold of it. */
  slips(e: Enemy) {
    const s = e.rival!, kind = e.def.art!.kind
    return s.leapT > 0 || (!this.mute && ((kind === 'vault' && s.t > 0) || (kind === 'burrow' && s.on)))
  }

  /** Someone is about to block it. A vaulter with its pole goes over them instead: the blocker is left behind, off balance. */
  vault(e: Enemy, over: Unit | null) {
    const s = e.rival!, art = e.def.art!
    if (art.kind !== 'vault' || !s.on || e.stunT > 0 || e.rootT > 0 || this.mute) return false
    this.act.release(e)
    s.on = false
    s.leapT = art.dur
    s.from = e.dist
    s.to = Math.min(this.act.roadLength(e.path) - 2, e.dist + art.leap)
    if (over && over.role !== 'hero') over.stunT = Math.max(over.stunT, .6)
    s.sayAt = 0
    this.show(e, 'vault')
    s.sayAt = 0
    return true
  }

  /** Whether slows, snares, stuns and shoves do nothing to it now. */
  firm(e: Enemy) {
    const s = e.rival!, kind = e.def.art!.kind
    if (this.mute && s.leapT <= 0) return false
    return kind === 'unmoved' || (kind === 'flawless' && s.on) || s.leapT > 0 || (kind === 'burrow' && s.on)
  }

  /** Whether the training of this foe takes more than half of what the tower's own shots do, as things stand. A crew sees
   * its arrows glance off and aims at somebody else while it can. Nobody can choose where a pavise or a lightning rod is
   * concerned: those come and fetch the shot. */
  futile(e: Enemy, tower: Tower): boolean {
    const s = e.rival!, art = e.def.art!, { type, style, dmg, splash } = tower.stats
    if (this.mute) return false
    const casts = type === 'magic' || CASTS.has(tower.kind), blow = (dmg[0] + dmg[1]) / 2
    switch (art.kind) {
      case 'ironwing': return !casts
      case 'spellmoth': return casts
      case 'ironhide': return Math.max(blow * art.floor, blow - art.flat) < blow * .5
      case 'softfist': return blow > art.cap * 2
      case 'ratcatcher': return tower.kind === 'ratnest'
      case 'firebath': return FIRE(tower)
      case 'temper': return s.n > 0 && s.n === TEMPER.indexOf(type)
      // A blast only lifts a kite, and a heavy bolt spends itself on a single layer of paper.
      case 'kite': return (splash > 0 && style !== 'chain' && style !== 'flame' && !LIGHTNING(tower)) || blow > 2 * e.maxHp / s.a
      case 'mirror': return s.on && e.stunT <= 0 && casts
      case 'testudo': return splash > 0 || BLASTS.has(style)
      case 'flawless': return s.on
      default: return false
    }
  }

  /** The bearer whose shield takes an arrow meant for this target: the target itself, or one who covers it. */
  catcher(target: Enemy): Enemy | null {
    if (!this.shields.size || target.def.flying || target.def.boss || (target.rival?.leapT ?? 0) > 0 || this.mute) return null
    if (target.def.art?.kind === 'pavise') return target.stunT > 0 ? null : target
    let best: Enemy | null = null, nearest = Infinity
    for (const g of this.shields) {
      const art = g.def.art!
      if (g.dead || g === target || g.stunT > 0 || art.kind !== 'pavise') continue
      const d = near2(g.x, g.z, target.x, target.z)
      if (d <= art.r * art.r && d < nearest) { best = g; nearest = d }
    }
    if (best) this.show(best, 'block', target.x, target.z, undefined, .25)
    return best
  }

  /** The copper sentinel that draws a bolt or a chain which would strike near it. */
  rod(x: number, z: number): Enemy | null {
    if (!this.rods.size || this.mute) return null
    let best: Enemy | null = null, nearest = Infinity
    for (const g of this.rods) {
      const art = g.def.art!
      if (g.dead || art.kind !== 'rod') continue
      const d = near2(g.x, g.z, x, z)
      if (d <= art.r * art.r && d < nearest) { best = g; nearest = d }
    }
    return best
  }

  /** What is left of a tower's spell for someone standing beside a lit mirror. */
  shelter(e: Enemy, a: number, type: DamageType, tower: Tower | null) {
    if (type !== 'magic' || !tower || !this.mirrors.size || e.def.boss || this.mute) return a
    for (const g of this.mirrors) {
      const art = g.def.art!
      if (g.dead || g === e || !g.rival!.on || g.stunT > 0 || art.kind !== 'mirror') continue
      if (near2(g.x, g.z, e.x, e.z) <= art.r * art.r) { this.waste(tower, g, a * (1 - art.share)); return a * art.share }
    }
    return a
  }

  private waste(tower: Tower | null, e: Enemy, amount: number) {
    if (!tower || amount <= 0) return
    const key = tower.kind + ':' + e.kind
    this.wasted.set(key, (this.wasted.get(key) ?? 0) + amount)
  }

  /** Burning is a bath for a salamander. Returns true when the fire did it no harm. */
  bathe(e: Enemy, dt: number) {
    const art = e.def.art!
    if (art.kind !== 'firebath' || this.mute) return false
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * art.heal * dt)
    this.show(e, 'bathe', e.x, e.z, undefined, 1.2)
    return true
  }

  /** What is left of a hit once the rival has done its trick. `steady` is damage that keeps ticking: burns, poison, ground
   * on fire. The hero's own blows go through where the art says so. */
  mitigate(e: Enemy, a: number, type: DamageType, tower: Tower | null, splash: boolean, steady: boolean, byHero: boolean, shock: boolean): number {
    const s = e.rival!, art = e.def.art!, before = a
    const style = tower?.stats.style
    if (this.bareUntil > 0 && this.mute && s.leapT <= 0) return a
    switch (art.kind) {
      case 'vault':
        // Nothing that sweeps the ground reaches it in the air.
        if (s.leapT > 0 && (splash || !tower)) return 0
        break
      case 'pavise':
        if ((style === 'arrow' || style === 'bolt' || style === 'rider') && e.stunT <= 0 && !steady) { a *= art.share; this.show(e, 'block', e.x, e.z, tower!.kind, .25) }
        break
      case 'ironhide':
        a = steady ? a * art.tick : Math.max(a * art.floor, a - art.flat)
        if (!steady && a < before * .5) this.show(e, 'plink', e.x, e.z, tower?.kind, .4)
        break
      case 'softfist':
        if (!byHero && !steady && a > art.cap) { a = art.cap; this.show(e, 'yield', e.x, e.z, tower?.kind, .4) }
        break
      case 'rod':
        if (tower && !steady && (shock || LIGHTNING(tower) || tower.kind === 'binding')) { a *= art.share; this.charge(e, art, tower) }
        break
      case 'veil':
        s.shownT = Math.max(s.shownT, art.shown)
        break
      case 'ratcatcher':
        if (tower?.kind === 'ratnest') a *= art.share
        break
      case 'burrow':
        if (!s.on) break
        if (tower?.kind === 'quake') {
          a *= art.quake
          this.surface(e, art.up)
          this.field.stun(e, 1.2)
          s.sayAt = 0
          this.show(e, 'unearth', e.x, e.z, 'quake')
        } else a = 0
        break
      case 'firebath':
        if (tower && FIRE(tower)) { a *= art.share; this.show(e, 'bathe', e.x, e.z, tower.kind, 1.2) }
        break
      case 'temper': {
        const sort = TEMPER.indexOf(type)
        if (s.n === sort) a *= 1 - art.cut
        // It learns from the blow that landed, and forgets under another sort.
        if (s.n && s.n !== sort) {
          if ((s.b += a) >= e.maxHp * art.forget) { s.n = 0; s.a = s.b = 0; s.sayAt = 0; this.show(e, 'crack') }
        } else if (!s.n) {
          // One sort leads at a time: a different one starts the count again from what it did itself.
          if (s.t === sort) s.a += a
          else { s.t = sort; s.a = a }
          if (s.a >= e.maxHp * art.learn) { s.n = sort; s.b = 0; s.sayAt = 0; this.show(e, 'temper', e.x, e.z, tower?.kind) }
        }
        break
      }
      case 'kite': {
        // A blast wave only lifts it. Lightning that jumps over and flames that lick at it do burn a layer.
        if (splash && !shock && style !== 'chain' && style !== 'flame') { this.show(e, 'lift', e.x, e.z, tower?.kind, .5); return 0 }
        if (steady) { if ((s.b += 1 / 30) < art.every) return 0; s.b = 0 }
        s.n--
        this.show(e, 'tear', e.x, e.z, tower?.kind, .1)
        // Its health bar shows the layers it has left. The rest of a heavy shot flies on through the hole.
        a = s.n > 0 ? Math.max(0, e.hp - e.maxHp * s.n / s.a) : e.hp + 1
        this.waste(tower, e, Math.max(0, before - e.maxHp / s.a))
        return a
      }
      case 'ironwing':
        // Elves and archers on a wall shoot arrows too, though no tower signs for them.
        if (type !== 'magic' && !byHero && !(tower && CASTS.has(tower.kind))) { a *= art.share; if (!steady) this.show(e, 'glance', e.x, e.z, tower?.kind, .3) }
        break
      case 'spellmoth':
        // Burns and what blows up when a burning neighbour falls come from a tower's flames, though nobody signs for them.
        if ((type === 'magic' && !byHero) || (tower && CASTS.has(tower.kind))) { a *= art.share; this.show(e, 'devour', e.x, e.z, tower?.kind, .4) }
        break
      case 'mirror':
        if (!s.on || e.stunT > 0) break
        if (steady && type === 'magic') { a *= .2; break }
        if (!tower || (type !== 'magic' && !CASTS.has(tower.kind))) break
        a = 0
        if (tower.disabledT < art.daze * .5) {
          tower.disabledT = Math.max(tower.disabledT, art.daze)
          s.sayAt = 0
          this.show(e, 'reflect', tower.x, tower.z, tower.kind)
        }
        break
      case 'testudo':
        if (splash || (style && BLASTS.has(style))) { a *= art.share; this.show(e, 'deflect', e.x, e.z, tower?.kind, .4) }
        break
      case 'flawless': {
        if (!s.on) { a *= art.wound; break }
        const holder = e.blockUnit >= 0 ? this.field.unit(e.blockUnit) : undefined
        a *= holder?.role === 'hero' ? art.held : byHero ? .5 : art.share
        this.show(e, 'parry', tower?.x ?? e.x, tower?.z ?? e.z, tower?.kind, .22)
        break
      }
      default: break
    }
    if (tower && a < before) this.waste(tower, e, before - a)
    return a
  }

  /** Something past all arts has taken health from it. A kite is worth as many layers as its health bar shows. */
  wear(e: Enemy) {
    const s = e.rival!
    if (e.def.art!.kind === 'kite') s.n = Math.min(s.n, Math.max(1, Math.ceil(e.hp / e.maxHp * s.a - 1e-9)))
  }

  private charge(e: Enemy, art: Extract<RivalArt, { kind: 'rod' }>, from: Tower) {
    const s = e.rival!
    this.show(e, 'ground', from.x, from.z, from.kind, .3)
    if (++s.n < art.load) return
    s.n = 0
    let hit: Tower | null = null, best = art.reach * art.reach
    for (const t of this.field.towers) {
      if (!t || t.disabledT > 0) continue
      const d = near2(t.x, t.z, e.x, e.z)
      if (d <= best) { best = d; hit = t }
    }
    if (!hit) return
    hit.disabledT = Math.max(hit.disabledT, art.daze)
    s.sayAt = 0
    this.show(e, 'discharge', hit.x, hit.z, hit.kind)
  }

  /** Forgets the fallen, once a step. */
  sweep() {
    for (const list of [this.shields, this.rods, this.mirrors]) for (const e of list) if (e.dead) list.delete(e)
  }
}
