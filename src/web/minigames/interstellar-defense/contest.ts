// The struggle for the places around the battlefield: gathering troops, marching out, driving off the guards, taking hold,
// and what a captured place does for its owner. The main army never cares about any of it.
import { GEAR_WORTH, MAX_LEVEL, UNITS, unitIndex } from './content'
import { ESCORT, FRONT, GUARD, HOLD, LIVING, MUSTER, RAID, RELIEF, STEP, SIDE_CAP } from './crowd'
import type { Battle, Outcome, Struct } from './engine'
import { H, W } from './maps'
import { CAPTURE_SECONDS, FLOCK, GARRISON, GUARDS, HIRED, NANO, PULSE, RING, siteById, SITE_COST, SKYGUN, TURRET_HP, WATCH } from './sites'
import { NEUTRAL, type Owner, type Side, type SiteDef } from './types'
import { hyp } from './vec'

export interface Site {
  index: number; def: SiteDef; x: number; y: number; dear: 0 | 1 | 2
  owner: Owner; level: number
  turrets: Struct[]
  /** Troops inside, one count per kind and level of gear, and their strength. */
  inside: Uint16Array; force: number
  /** Whether it takes troops in. */
  keep: boolean
  /** Who is about to take it and how far along that is, from 0 to 1. */
  by: Side | -1; progress: number
  /** Seconds towards the next gift of a place that charges up. */
  charge: number
  /** Last moment an attacker was near. */
  hotAt: number
  flips: number
  /** Strength of the attackers of each side around it, and of whoever defends it outside. */
  press: [number, number]; guard: number
  /** Expeditions each side has lost here in a row, and when the last of them fell. */
  losses: [number, number]; lostAt: [number, number]
  /** Where its great gun points, if it has one. */
  aimX: number; aimY: number
}
export interface Raid {
  id: number; side: Side; site: number
  /** Whether it storms the place or strengthens its garrison. */
  mode: 'take' | 'hold'
  wanted: number
  /** Strength signed up so far, then strength still on its feet. */
  force: number
  marching: boolean
  opened: number
  /** Its strength when it was at its strongest. */
  best: number
}
/** Troops of dedicated camps that wait in the base, in riflemen; whoever comes after that joins the front. */
export const RESERVE = 200
export const FORCES = [50, 100, 200, 400] as const
const LINGER = 4
/** Steps between two counts of who stands where. */
const COUNT = 6

export class Contest {
  readonly sites: Site[]
  raids: Raid[] = []
  /** Places the dedicated troops of each side are after, in order. */
  readonly hunts: [number[], number[]] = [[], []]
  /** Strength of the dedicated troops waiting in each base, and on their way to a garrison per place. */
  readonly reserve: [number, number] = [0, 0]
  private readonly coming: Float32Array
  private nextId = 1
  private readonly calm: Float32Array

  constructor(private readonly battle: Battle) {
    this.sites = battle.field.spots.map((spot, index): Site => ({ index, def: siteById.get(spot.kind)!, x: spot.x, y: spot.y, dear: spot.dear, owner: NEUTRAL, level: 1 + Math.min(1, spot.dear), turrets: [],
      inside: new Uint16Array(UNITS.length * MAX_LEVEL), force: 0, keep: true, by: -1, progress: 0, charge: 0, hotAt: -99, flips: 0, press: [0, 0], guard: 0, losses: [0, 0], lostAt: [-999, -999], aimX: spot.x, aimY: spot.y + 9 }))
    this.coming = new Float32Array(this.sites.length); this.calm = new Float32Array(this.sites.length)
  }
  /** Puts up the first turrets and the guards, or the garrisons of places that belong to somebody already. */
  populate() {
    const { battle } = this, more = battle.sky.is('relics') ? 1.6 : 1
    for (const { side } of battle.sides) for (const { kind, level = 1 } of battle.config.sides[side].holds ?? []) {
      const [site] = this.sites.filter(o => o.def.id === kind && o.owner === NEUTRAL).sort((a, b) => battle.field.far(side, a.index) - battle.field.far(side, b.index))
      if (!site) continue
      site.owner = side; site.level = level
      this.settle(site, side)
    }
    for (const site of this.sites) {
      this.arm(site)
      if (site.owner !== NEUTRAL) continue
      let n = 0
      for (const { unit, count } of GUARDS[site.dear]) for (let k = 0; k < Math.round(count * more); k++, n++) {
        const a = n * 2.399, d = 3.6 + n % 5 * .8
        this.battle.crowd.spawn(unit, NEUTRAL, site.x + Math.cos(a) * d, site.y + Math.sin(a) * d, GUARD, site.index)
        site.guard += UNITS[unitIndex.get(unit)!].power
      }
    }
  }
  /** Fills a place with foot soldiers, a little over half of what it can take in. */
  private settle(site: Site, side: Side) {
    const { builds } = this.battle.sides[side].race, [better, plain] = builds.find(b => b.role === 'line')!.crews![0].troops.map(squad => unitIndex.get(squad.unit)!)
    for (let n = 1; ; n++) {
      const type = n % 4 ? plain : better, { power } = UNITS[type]
      if (site.force + power > this.room(site) * .6) return
      site.inside[type * MAX_LEVEL]++; site.force += power
    }
  }
  /** The place an expedition is meant for, or -1 for the reserve, which waits at the base until somebody calls. */
  goalOf(crew: number) { return crew ? this.raids.find(r => r.id === crew)?.site ?? -1 : -1 }
  held(side: Side, kind?: SiteDef['id']) { return this.sites.filter(site => site.owner === side && (!kind || site.def.id === kind)) }
  room(site: Site) { return GARRISON[site.level - 1] * (site.owner === NEUTRAL ? 1 : this.battle.sides[site.owner].mods.sites) }
  dedicated(side: Side) { return this.battle.structs.some(s => s.alive && s.side === side && s.special) }

  // ---- orders ------------------------------------------------------------------------------
  /** Calls up the next troops of all ordinary camps for a place. */
  send(side: Side, index: number, force: number): Outcome {
    const site = this.sites[index], { battle } = this
    if (battle.winner !== null) return 'over'
    if (!site || !(force > 0)) return 'unknown'
    const mode = site.owner === side ? 'hold' : 'take', open = this.raids.find(r => r.side === side && r.site === index && !r.marching)
    // A second order for the same place makes the first one bigger.
    if (open) { open.wanted += force; return null }
    this.raids.push({ id: this.nextId++, side, site: index, mode, wanted: force, force: 0, marching: false, opened: battle.time, best: 0 })
    battle.note('raid', site.x, site.y, side, force, 0, mode, index)
    return null
  }
  /** Marches with whoever has come so far. */
  launch(raid: Raid): Outcome {
    if (raid.marching) return 'busy'
    if (raid.force <= 0) return 'nobody'
    raid.marching = true
    const { crowd } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.crew[i] === raid.id) crowd.duty[i] = raid.mode === 'take' ? RAID : RELIEF
    const [x, y] = this.battle.field.rallyAt(raid.side, raid.site)
    this.battle.note('march', x, y, raid.side, raid.force, 0, raid.mode, raid.site)
    return null
  }
  /** Calls it off; everybody goes to the front instead. */
  recall(raid: Raid): Outcome {
    this.release(raid.id, raid.side)
    this.raids = this.raids.filter(r => r !== raid)
    return null
  }
  private release(crew: number, side: Side) {
    const { crowd } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && crowd.crew[i] === crew && !crowd.special[i]) crowd.toFront(i)
  }
  /** Sends the dedicated camps and towers after a place, or calls them back. */
  hunt(side: Side, index: number): Outcome {
    const site = this.sites[index], list = this.hunts[side], at = list.indexOf(index)
    if (this.battle.winner !== null) return 'over'
    if (at >= 0) { list.splice(at, 1); this.standDown(side, index); return null }
    if (!site || site.owner === side) return 'owned'
    if (!this.dedicated(side)) return 'nobody'
    list.push(index)
    if (list.length === 1) this.rouse(side, index)
    this.battle.note('hunt', site.x, site.y, side, this.reserve[side], 0, '', index)
    return null
  }
  private rouse(side: Side, index: number) {
    const { crowd } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && crowd.special[i] && (crowd.duty[i] === MUSTER || crowd.duty[i] === FRONT && crowd.crew[i] === 0 && this.atHome(i, side))) { crowd.duty[i] = RAID; crowd.post[i] = index }
  }
  private atHome(i: number, side: Side) { const { crowd, sides } = this.battle; return hyp(crowd.x[i] - sides[side].core.x, crowd.y[i] - sides[side].core.y) < 30 }
  private standDown(side: Side, index: number) {
    const { crowd } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && crowd.special[i] && crowd.duty[i] === RAID && crowd.post[i] === index) { crowd.duty[i] = MUSTER; crowd.post[i] = -1; crowd.crew[i] = 0 }
    if (this.hunts[side].length) this.rouse(side, this.hunts[side][0])
  }
  fortifyPrice(site: Site) { return site.level < 4 ? SITE_COST[site.level - 1] : null }
  fortify(side: Side, index: number): Outcome {
    const site = this.sites[index], own = this.battle.sides[side], price = this.fortifyPrice(site)
    if (this.battle.winner !== null) return 'over'
    if (site.owner !== side) return 'foreign'
    if (price === null) return 'max'
    if (own.gold < price) return 'gold'
    this.battle.pay(side, price)
    site.level++
    this.arm(site)
    this.battle.note('siteup', site.x, site.y, side, site.level, 0, site.def.id, index)
    this.battle.witness?.fortified(site)
    return null
  }
  setKeep(side: Side, index: number, keep: boolean): Outcome {
    const site = this.sites[index]
    if (site.owner !== side) return 'foreign'
    site.keep = keep
    if (!keep) this.empty(site, FRONT)
    return null
  }

  // ---- turrets -----------------------------------------------------------------------------
  /** One turret per level, all as sturdy as the place has become. */
  private arm(site: Site) {
    const { battle } = this, mods = site.owner === NEUTRAL ? null : battle.sides[site.owner].mods
    const max = TURRET_HP[site.level - 1] * (mods ? mods.build * mods.sites : 1)
    for (const s of site.turrets) { s.level = site.level; s.hp = max * s.hp / s.max; s.max = max }
    while (site.turrets.length < site.level) {
      const taken = site.turrets.map(s => s.batch)
      let place = 0
      while (taken.includes(place)) place++
      // Towards the battlefield first, then around the ring.
      const { field } = battle, c = Math.min(H - 1, site.y | 0) * W + Math.min(W - 1, site.x | 0), [fx, fy] = field.at(field.way[c], 0, field.road[c]), a = Math.atan2(fy - site.y, fx - site.x) + [.55, -.55, 2.45, -2.45][place]
      site.turrets.push(battle.raiseTurret(site, site.x + Math.cos(a) * 4.6, site.y + Math.sin(a) * 4.6, max, place))
    }
  }
  /** A turret has fallen. */
  disarmed(s: Struct) { const site = this.sites[s.site]; site.turrets = site.turrets.filter(o => o !== s) }

  // ---- new troops --------------------------------------------------------------------------
  /** Tells a new squad what it is for. */
  assign(side: Side, special: boolean): { duty: number; post: number; crew: number; gate: Site | null } {
    if (special) {
      const [hunt] = this.hunts[side]
      if (hunt !== undefined) return { duty: RAID, post: hunt, crew: 0, gate: null }
      const needy = this.needy(side)
      if (needy) return { duty: RELIEF, post: needy.index, crew: 0, gate: null }
      if (this.reserve[side] < RESERVE) return { duty: MUSTER, post: -1, crew: 0, gate: null }
      return { duty: FRONT, post: -1, crew: 0, gate: null }
    }
    const raid = this.raids.find(r => r.side === side && !r.marching && r.force < r.wanted)
    if (raid) return { duty: MUSTER, post: raid.site, crew: raid.id, gate: null }
    // New troops step out of the foremost gate.
    const { far } = this.battle.field, gates = this.held(side, 'gate').sort((a, b) => far(1 - side, a.index) - far(1 - side, b.index))
    return { duty: FRONT, post: -1, crew: 0, gate: gates[0] ?? null }
  }
  private needy(side: Side) {
    let best: Site | null = null, gap = 6
    for (const site of this.sites) {
      if (site.owner !== side || !site.keep || this.battle.time < site.hotAt + LINGER) continue
      const lack = this.room(site) - site.force - site.guard - this.coming[site.index]
      if (lack > gap) { gap = lack; best = site }
    }
    return best
  }

  // ---- one step ----------------------------------------------------------------------------
  step() {
    const { battle, sites } = this, { crowd } = battle
    // Heads are counted a few times a second, which is plenty.
    if (battle.ticks % COUNT === 0) {
      for (const site of sites) { site.press[0] = site.press[1] = 0; site.guard = 0 }
      this.coming.fill(0); this.reserve[0] = this.reserve[1] = 0
      const near = sites.map(() => [0, 0]), force = new Map<number, number>()
      for (let i = 0; i < crowd.top; i++) {
        const duty = crowd.duty[i]
        if (crowd.alive[i] !== LIVING || duty === FRONT && !crowd.crew[i] || duty === ESCORT) continue
        const power = crowd.strength(i), side = crowd.side[i], post = crowd.post[i]
        if (crowd.crew[i]) force.set(crowd.crew[i], (force.get(crowd.crew[i]) ?? 0) + power)
        if (duty === MUSTER) {
          // After a contest more may come home than there is room for: whoever no longer fits in joins the front.
          if (crowd.special[i]) if (this.reserve[side as Side] + power > RESERVE) crowd.toFront(i); else this.reserve[side as Side] += power
          continue
        }
        if (post < 0) continue
        const site = sites[post], d = hyp(crowd.x[i] - site.x, crowd.y[i] - site.y)
        if (duty === RAID) {
          if (d < WATCH) site.press[side as Side] += power
          if (d < RING) near[post][side] += power
        } else if (duty === GUARD || duty === HOLD) site.guard += power
        else if (duty === RELIEF) {
          this.coming[post] += power
          if (site.owner !== side) { crowd.duty[i] = RAID; continue }
          if (d < RING * .8) {
            if (site.keep && site.force + power <= this.room(site)) this.enter(site, i)
            else this.dismiss(i)
          }
        }
      }
      for (const raid of this.raids) raid.force = force.get(raid.id) ?? 0
      for (const site of sites) this.struggle(site, near[site.index])
      this.manage()
    }
    for (const site of sites) if (site.owner !== NEUTRAL) this.yield(site, site.owner)
  }
  private manage() {
    for (const raid of [...this.raids]) {
      if (!raid.marching) { if (raid.force >= raid.wanted) this.launch(raid); continue }
      const site = this.sites[raid.site]
      raid.best = Math.max(raid.best, raid.force)
      // A handful of survivors who get nowhere give up and join the front.
      if (raid.force > 0 && (raid.force > raid.best * .12 || site.owner !== raid.side && site.by === raid.side)) continue
      this.release(raid.id, raid.side)
      this.raids = this.raids.filter(r => r !== raid)
      if (raid.mode !== 'take' || site.owner === raid.side) continue
      site.losses[raid.side]++; site.lostAt[raid.side] = this.battle.time
      this.battle.note('beaten', site.x, site.y, raid.side, 0, 0, site.def.id, site.index)
      this.battle.witness?.repelled(site, raid.side)
    }
  }
  /** Someone inside comes out or goes in, somebody takes hold, or everything stays as it is. */
  private struggle(site: Site, near: number[]) {
    const { battle } = this, { time } = battle, threat = site.owner === NEUTRAL ? site.press[0] + site.press[1] : site.press[1 - site.owner]
    if (threat > 0) site.hotAt = time
    if (site.owner !== NEUTRAL) {
      if (threat > 0 && site.force > 0) this.empty(site, HOLD)
      else if (threat <= 0 && site.guard > 0) {
        this.calm[site.index] += STEP * COUNT
        if (this.calm[site.index] > LINGER) this.gather(site)
      }
      if (threat > 0) this.calm[site.index] = 0
    }
    // ---- the ring fills while exactly one side stands in it and nobody defends the place any more
    const defended = site.guard > 0 || site.turrets.length > 0 || site.owner !== NEUTRAL && site.force > 0
    const here = near[0] > 0 && near[1] > 0 ? -1 : near[0] > 0 ? 0 : near[1] > 0 ? 1 : -1
    if (!defended && here >= 0 && here !== site.owner) {
      if (site.by !== here) { site.by = here as Side; site.progress = 0 }
      site.progress += STEP * COUNT / CAPTURE_SECONDS
      if (site.progress >= 1) this.capture(site, here as Side)
    } else if (site.progress > 0 && !(near[0] > 0 && near[1] > 0)) {
      site.progress = Math.max(0, site.progress - STEP * COUNT / CAPTURE_SECONDS)
      if (!site.progress) site.by = -1
    }
  }
  /** The level a place has for whoever has just taken it, however strong it was before. */
  get fresh() { return this.battle.sky.is('relics') ? 2 : 1 }
  /** What a place gives, or what it would give whoever takes it while nobody holds it. */
  gives(site: Site) { return site.def.gives[(site.owner === NEUTRAL ? this.fresh : site.level) - 1] }
  private capture(site: Site, side: Side) {
    const { battle } = this, { crowd } = battle, before = site.owner
    site.owner = side; site.level = this.fresh; site.progress = 0; site.by = -1; site.charge = 0; site.keep = true; site.flips++; site.force = 0; site.inside.fill(0); site.losses[side] = 0
    this.arm(site)
    battle.sides[side].stats.taken++
    if (before !== NEUTRAL) battle.sides[before].stats.lostSites++
    battle.note('capture', site.x, site.y, side, before, 0, site.def.id, site.index)
    battle.witness?.captured(site, before)
    // The victors fill the place up; whoever finds no room goes back to what the camp is for.
    let room = this.room(site)
    for (let i = 0; i < crowd.top; i++) {
      if (crowd.alive[i] !== LIVING || crowd.side[i] !== side || crowd.duty[i] !== RAID || crowd.post[i] !== site.index) continue
      const power = crowd.strength(i)
      if (room >= power) { room -= power; crowd.duty[i] = RELIEF; crowd.crew[i] = 0 } else this.dismiss(i)
    }
    this.raids = this.raids.filter(raid => {
      if (raid.site !== site.index) return true
      // Whoever still gathers for it now marches as a relief, or as an attack if it has changed hands.
      raid.mode = raid.side === side ? 'hold' : 'take'
      return !raid.marching || raid.side !== side
    })
    for (const own of [0, 1] as const) {
      const at = this.hunts[own].indexOf(site.index)
      if (own === side && at >= 0) { this.hunts[own].splice(at, 1); if (this.hunts[own].length) this.rouse(own, this.hunts[own][0]) }
    }
  }
  /** Back to the front, or back to the base for troops of a dedicated camp. */
  private dismiss(i: number) {
    const { crowd } = this.battle
    if (!crowd.special[i]) { crowd.toFront(i); return }
    crowd.post[i] = -1; crowd.crew[i] = 0; crowd.duty[i] = MUSTER
  }
  private enter(site: Site, i: number) {
    const { crowd } = this.battle
    site.inside[crowd.type[i] * MAX_LEVEL + crowd.rank[i]]++; site.force += crowd.strength(i)
    crowd.remove(i)
  }
  /** Everybody comes out, to defend the place or for good. */
  private empty(site: Site, duty: number) {
    const { battle } = this, side = site.owner as Side, own = battle.sides[side]
    let n = 0
    for (let kind = 0; kind < site.inside.length; kind++) {
      const type = Math.floor(kind / MAX_LEVEL), rank = kind % MAX_LEVEL
      while (site.inside[kind] > 0 && n < 90 && own.count < SIDE_CAP + 200) {
        const a = n * 2.399, d = 2.6 + n % 9 * .4
        battle.crowd.spawn(type, side, site.x + Math.cos(a) * d, site.y + Math.sin(a) * d, duty, duty === HOLD ? site.index : -1, 0, 0, rank)
        site.inside[kind]--; site.force -= UNITS[type].power * GEAR_WORTH[rank]; n++
      }
    }
    if (n && duty === HOLD) battle.note('sally', site.x, site.y, side, n, 0, site.def.id, site.index)
    if (site.force < .01) site.force = 0
  }
  private gather(site: Site) {
    const { crowd } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.duty[i] === HOLD && crowd.post[i] === site.index && hyp(crowd.x[i] - site.x, crowd.y[i] - site.y) < RING + 1) {
      if (site.keep && site.force + crowd.strength(i) <= this.room(site) + 1) this.enter(site, i); else this.dismiss(i)
    }
  }
  /** What a captured place gives, step by step. */
  private yield(site: Site, side: Side) {
    const { every, id } = site.def, { battle } = this, own = battle.sides[side], l = site.level - 1
    if (!every) return
    site.charge += STEP / every[l]
    if (id === 'skygun') {
      // The crew keeps its eye on the thickest crowd, and waits with a loaded gun while there is none.
      const mark = battle.ticks % 20 && site.charge < 1 || site.charge < .6 ? null : battle.crowd.densest(side, own.core.x, own.core.y, 999)
      if (mark) { site.aimX = mark[0]; site.aimY = mark[1] }
      if (site.charge < 1) return
      if (!mark || mark[2] < 5) { site.charge = 1; return }
      // It aims where they will be by the time the shell is there.
      const [x, y] = battle.crowd.ahead((1 - side) as Side, mark[0], mark[1], 6, SKYGUN.fall)
      site.charge -= 1; site.aimX = x; site.aimY = y
      battle.note('gift', site.x, site.y, side, site.level, 0, id, site.index)
      battle.plunge(x, y, SKYGUN.area, SKYGUN.damage[l], SKYGUN.damage[l] * 1.5, side, id, SKYGUN.fall, SKYGUN.push)
      battle.witness?.yielded(site, side)
      return
    }
    if (site.charge < 1) return
    site.charge -= 1
    battle.note('gift', site.x, site.y, side, site.level, 0, id, site.index)
    battle.witness?.yielded(site, side)
    if (id === 'pulsar') { own.pulseUntil = battle.time + PULSE.seconds; own.pulseBy = PULSE.haste }
    else if (id === 'nano') battle.crowd.heal(side, NANO.share, false, 'nano')
    else {
      const squads = id === 'mercs' ? HIRED.squads[l] : id === 'drones' ? [{ unit: 'drone', count: FLOCK.heads[l] }] : [{ unit: 'ancient', count: 1 }]
      let n = 0
      const list: number[] = []
      for (const { unit, count } of squads) for (let k = 0; k < count && own.count < own.most && battle.feeds(side, 0); k++, n++) {
        const a = n * 2.399, d = 2.6 + n % 7 * .5, i = battle.crowd.spawn(unitIndex.get(unit)!, side, site.x + Math.cos(a) * d, site.y + Math.sin(a) * d)
        if (i >= 0) list.push(i)
      }
      battle.witness?.group('place', side, list, site.index, id)
    }
  }
  /** What dedicated towers fire at: the place their own side is after, or one of its own that is under attack. */
  focus(side: Side): { site: Site; duty: number } | null {
    const [hunt] = this.hunts[side]
    if (hunt !== undefined && (this.sites[hunt].press[side] > 0 || this.sites[hunt].owner !== side)) return { site: this.sites[hunt], duty: RAID }
    let worst: Site | null = null
    for (const site of this.sites) if (site.owner === side && site.press[1 - side] > 0 && (!worst || site.press[1 - side] > worst.press[1 - side])) worst = site
    return worst && { site: worst, duty: HOLD }
  }
}
