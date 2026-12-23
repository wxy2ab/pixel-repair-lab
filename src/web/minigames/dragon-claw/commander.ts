// The opposing general. It plays by the player's rules through the same commands. The player can hand their own army to
// one, and the level checks use it to play the human side, so `wit` runs from a beginner (0) to a sharp general (1).
import { aidById, BUILDS, coreForLevel, CORE_COST, MAX_LEVEL, researchById, resortsOf, skillById, UNITS } from './content'
import { HAND_REPAIR_DELAY, type Battle, type SideState, type Struct } from './engine'
import { W } from './maps'
import { pathsOf } from './paths'
import type { BuildDef, PathDef, Perk, Side } from './types'

/** Preferences on top of the plain plan: a weight per building, 1 when left out. */
export type Doctrine = Readonly<Record<string, number>>
export interface CommanderOptions {
  wit?: number; doctrine?: Doctrine; seed?: number
  /** Works for the player: leaves the switches the player set alone. */
  steward?: boolean
}
export type Deed = { k: 'art' | 'build' | 'upgrade' | 'research' | 'demolish' | 'cast' | 'aid' | 'resort'; id: string }

const RESEARCH_VALUE: Record<string, number> = {
  edge1: 1.25, edge2: 1.1, edge3: .9, scale1: 1.2, scale2: 1.05, scale3: .9, march: .5, breaker: 1,
  beam1: .5, beam2: .3, grease: .55, drill1: 1.15, drill2: 1.05, drill3: .9, saddle1: .6, saddle2: .5,
  muster: 1, howl: 1.1, thunder: 1, renewal: .7, orders1: .7, orders2: .5, relay: .25, tribute1: 1.2, tribute2: 1, spoils: .8,
  blade1: 1.25, blade2: 1.1, blade3: .9, shield1: 1.25, shield2: 1.1, shield3: .9, powder: .5, homeland: .9,
  rampart1: .7, rampart2: .5, brick1: .5, brick2: .4, cast1: 1.15, cast2: 1.05, cast3: .9, bellows1: .6, bellows2: .5,
  drumroll: 1, rage: 1.1, firestorm: 1, bulwark: .9, decree1: .7, decree2: .5, beacon: .25, tax1: 1.2, tax2: 1, reward: .8,
  // ---- the dear ones
  pierce: .5, skybow: .4, reach: .75, thirst: .85, ward1: .65, ward2: .5, ward3: .4, hunt1: .8, hunt2: .7, hunt3: .55,
  levy1: .8, levy2: .75, levy3: .7, sentry1: .65, sentry2: .45, sentry3: .35, dome1: .5, dome2: .4, heart1: .5, heart2: .4, ledger: .65, shifts: .4, surge: .5,
  anvil: .5, quarrel: .45, longbow: .75, thorns: .85, ember1: .65, ember2: .5, ember3: .4, booty1: .8, booty2: .7, booty3: .55,
  draft1: .8, draft2: .75, draft3: .7, pyres1: .65, pyres2: .45, pyres3: .35, vault1: .5, vault2: .4, keep1: .5, keep2: .4, quota: .65, nightwork: .4, blaze: .5,
}
/** A hall is kept, or built again, only for projects worth at least this much. */
const WORTHWHILE = .6
/** How soon a general wants a first building of each kind; siege craft and dragons follow the first camps. */
const BUILD_VALUE: Record<string, number> = {
  talons: 1.15, galers: 1.05, wolves: 1.1, rams: .85, tides: .75, falcons: .8, titans: 1.05,
  wyverns: 1, frosts: .85, blacks: .85, storms: .6, loongs: 1.2,
  wardens: 1.15, gunners: 1.1, bombers: .9, boars: 1.05, drums: .7, bats: .75, magmas: 1.05,
  flames: .8, drakes: 1, bones: .85, meteors: .6, emperors: 1.2,
  smith: .85, guild: .75, altar: .9, council: .8, furnace: .85, bureau: .75, pyre: .9, court: .8,
}
interface Plan { score: number; price: number; run: () => unknown }

export class Commander {
  private readonly own: SideState
  private readonly foe: SideState
  private readonly wit: number
  private readonly doctrine: Doctrine
  private seed: number
  private wake: number
  /** The direction picked for a building, so saving up for it does not end in second thoughts. */
  private readonly chosen = new Map<number, PathDef>()
  /** What the general is saving up for, and until when. */
  private saving = 0
  private readonly steward: boolean
  /** The latest order that was carried out. */
  deed: Deed | null = null
  constructor(private readonly battle: Battle, readonly side: Side, options: CommanderOptions = {}) {
    this.own = battle.sides[side]
    this.foe = battle.sides[1 - side]
    this.wit = options.wit ?? 1
    this.doctrine = options.doctrine ?? {}
    this.steward = options.steward ?? false
    this.seed = (options.seed ?? 1) * 7919 + side * 31
    this.wake = battle.time + .5 + this.random() * .5
  }
  // Its own dice, so its whims never change the battle's.
  private random() {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff
    return this.seed / 0x7fffffff
  }
  update() {
    if (this.battle.winner !== null || this.battle.time < this.wake) return
    this.wake = this.battle.time + 4.2 - 3.4 * this.wit + this.random() * (1.6 - this.wit)
    this.desperate()
    this.emergencies()
    this.skills()
    this.summons()
    this.upkeep()
    this.spend()
  }
  private get camps() { return this.battle.structs.filter(s => s.side === this.side && s.kind === 'camp') }
  /** Enemy strength within reach of the core, against what stands there to meet it. */
  private siege() {
    const { battle, side } = this, core = this.own.core
    let foes = 0, friends = 0
    for (let i = 0; i < battle.top; i++) {
      if (!battle.alive[i] || Math.hypot(battle.x[i] - core.x, battle.y[i] - core.y) > 17) continue
      if (battle.side[i] === side) friends += UNITS[battle.type[i]].bounty
      else foes += UNITS[battle.type[i]].bounty
    }
    return { foes, friends }
  }
  private did(k: Deed['k'], id: string, refused: string | null) {
    if (refused === null) this.deed = { k, id }
    return refused === null
  }
  private summon(id: string) { return this.did('aid', id, this.battle.summon(this.side, id)) }
  private cast(id: string, x?: number, y?: number) { return this.did('cast', id, this.battle.cast(this.side, id, x, y)) }
  /** The summon with the given effect, whatever this side calls it. */
  private aid(effect: string, unit?: string) {
    return this.own.aids.find(id => { const def = aidById.get(id)!; return def.effect === effect && (!unit || def.unit === unit) })
  }
  /** On the brink a general who knows the last resorts uses them, the most telling one first. */
  private desperate() {
    const { battle, own, foe, side } = this
    if (this.wit < .45 || battle.time > own.perilUntil || this.random() > .3 + this.wit * .5) return
    for (const { id, effect } of resortsOf(side)) {
      if (effect === 'wrath' && foe.count < 70 || effect === 'soul' && own.count < 30) continue
      if (this.did('resort', id, battle.resort(side, id))) return
    }
  }
  private emergencies() {
    if (this.random() > .35 + this.wit * .65) return
    const { foes, friends } = this.siege(), health = this.own.core.hp / this.own.core.max
    if (foes < 8 || (foes < friends * 1.1 && health > .5)) return
    const troops = this.own.aids.filter(id => aidById.get(id)!.effect === 'troops')
    for (const id of [this.aid('strike'), ...troops, health < .55 ? this.aid('shield') : undefined, this.aid('jam')]) if (id && this.summon(id)) return
  }
  private skills() {
    const { battle, own, side } = this
    for (const skill of own.skills) {
      if (battle.time < skill.readyAt || this.random() > .3 + this.wit * .7) continue
      const def = skillById.get(skill.id)!
      if (def.area) {
        const spot = battle.densest(side, 0, W)
        if (spot && spot[2] > 9 + this.wit * 5) this.cast(skill.id, spot[0], spot[1])
      } else if (skill.id === 'muster' || skill.id === 'drumroll') { if (this.camps.length >= 3) this.cast(skill.id) }
      else {
        let engaged = 0, hurt = 0
        for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.side[i] === side) {
          if (battle.fighting[i]) engaged++
          if (battle.hp[i] < battle.max[i] * .6) hurt++
        }
        if (skill.id === 'renewal' ? hurt > 25 : engaged > 24) this.cast(skill.id)
      }
    }
  }
  private summons() {
    const { battle, own, side, foe } = this
    if (!own.points || this.random() > .25 + this.wit * .5) return
    // Sharp generals keep something for a siege until the battle nears its end.
    const reserve = this.wit > .55 && battle.time < 270 ? 3 : 0
    const spare = own.points - reserve
    const push = side ? W / 2 - battle.front : battle.front - W / 2
    const use = (effect: string) => {
      const id = this.aid(effect)
      return Boolean(id && aidById.get(id)!.points <= spare && this.summon(id))
    }
    if (battle.time > 12 && battle.time < 110 && use('gold')) return
    const worn = battle.structs.filter(s => s.side === side && s.def)
    const state = worn.reduce((n, s) => n + s.hp / s.max, 0) / (worn.length || 1)
    if (state < .52 && worn.length > 3 && use('mend')) return
    const crowd = battle.densest(side, 0, W)
    if (crowd && crowd[2] > 26 && use('strike')) return
    if (battle.time < 60) return
    if (push > 14 || foe.core.hp < foe.core.max * .5) {
      if (use('jam') || use('troops') || use('starve')) return
    } else if (push < -10 && use('troops')) return
    if (battle.time > 150 && own.power < foe.power * 1.2 && (use('starve') || use('troops'))) return
  }
  private upkeep() {
    const { battle, own, side } = this
    if (!this.steward) own.auto = this.wit > .15 || battle.time < 60
    if (this.wit < .5) return
    // A hammer blow is cheaper than automatic repairs, so shaken buildings get one.
    for (const s of battle.structs) {
      if (s.side !== side || !s.def || s.hp > s.max * .6 || battle.time < s.mendedAt + HAND_REPAIR_DELAY) continue
      if (own.gold > battle.repairPrice(s) * 1.5) battle.repair(s)
    }
  }
  /** Projects of a hall that are open now and worth keeping it for. */
  private wanted(def: BuildDef) {
    return def.research!.filter(id => !this.own.done.has(id) && this.own.core.level >= (researchById.get(id)!.core ?? 1) && (RESEARCH_VALUE[id] ?? .5) >= WORTHWHILE).length
  }
  private taste(id: string) { return (BUILD_VALUE[id] ?? .8) * (this.doctrine[id] ?? 1) }
  private spend() {
    for (let n = 0; n < 4; n++) {
      const plans = this.plans()
      if (!plans.length) return
      for (const plan of plans) plan.score *= 1 + (this.random() - .5) * (1.7 - 1.5 * this.wit)
      plans.sort((a, b) => b.score - a.score)
      const best = plans[0]
      if (this.own.gold >= best.price) { best.run(); this.saving = 0; continue }
      // Hold out for the better buy for a while, then take what the purse allows.
      this.saving += this.battle.time > 5 ? 1 : 0
      const patience = 4 + this.wit * 14
      const now = plans.find(plan => this.own.gold >= plan.price)
      if (!now || (this.saving < patience && best.score > now.score * 1.15 && this.wit > .3)) return
      now.run()
    }
  }
  private plans(): Plan[] {
    const { battle, own, side } = this, plans: Plan[] = []
    const slots = battle.slots[side], built = battle.structs.filter(s => s.side === side && s.def)
    const count = (kind: string) => built.filter(s => s.kind === kind).length
    const camps = count('camp'), batteries = count('battery'), supports = count('support')
    const { foes, friends } = this.siege(), pressed = foes > friends * .8 + 5
    // ---- the core pays for everything else
    if (own.core.level <= CORE_COST.length) {
      const price = battle.upgradePrice(own.core)!
      const ready = camps >= Math.min(slots.length - 1, 1 + own.core.level)
      plans.push({ price, score: (ready ? 2.3 : .9) * (pressed ? .6 : 1) * (.45 + .55 * this.wit), run: () => this.did('upgrade', 'core', battle.upgrade(own.core)) })
    }
    // ---- empty sites
    const open = slots.filter(slot => !slot.struct)
    if (open.length) {
      for (const def of BUILDS) {
        if (def.side !== side || battle.unlocked(side, def.id) !== null) continue
        const same = built.filter(s => s.def === def).length
        let score = this.taste(def.id) / (1 + same * 1.2)
        if (def.kind === 'camp') score *= camps < 2 ? 2.6 : camps < slots.length * .5 ? 1.5 : .8
        else if (def.kind === 'battery') {
          score *= camps < 2 ? .3 : batteries < slots.length * .25 ? 1.15 : .55
          if (def.weapon!.prey === 'batteries' && !battle.structs.some(s => s.side !== side && s.kind === 'battery')) score *= .15
        } else {
          if (same || !this.wanted(def)) continue
          // One hall while the first camps go up, a second one once the line holds.
          const wanted = camps < 3 ? 0 : slots.length > 6 && camps > 3 ? 2 : 1
          score *= supports < wanted ? 1.9 : .3
        }
        if (def.kind === 'camp' && def.unit) score *= this.counter(def)
        const slot = this.site(def, open)
        plans.push({ price: battle.buildPrice(side, def), score, run: () => {
          this.did('build', def.id, battle.build(side, slot.index, def.id))
          if (slot.struct) this.route(slot.struct)
        } })
      }
    }
    // ---- raise what stands
    for (const s of built) {
      const price = battle.upgradePrice(s)
      if (price !== null && own.core.level >= coreForLevel(s.level + 1)) {
        const worth = this.taste(s.def!.id) * (s.kind === 'camp' ? 1.05 : .8) * (open.length ? .62 : 1.25)
        plans.push({ price, score: worth * (1.15 - s.level * .12), run: () => this.did('upgrade', s.def!.id, battle.upgrade(s, s.level === MAX_LEVEL - 1 ? this.direction(s).id : undefined)) })
      }
      // The skills of a grown building, one at a time.
      if (s.path && !s.queue.length) for (const art of s.path.arts) {
        const cost = battle.artPrice(s, art.id)
        if (cost !== null) plans.push({ price: cost, score: this.taste(s.def!.id) * .72 * (open.length ? .62 : 1), run: () => this.did('art', art.id, battle.study(s, art.id)) })
      }
      if (s.kind === 'support' && !s.queue.length) {
        for (const project of battle.projects(s)) {
          if (project.after && !own.done.has(project.after) || own.core.level < (project.core ?? 1)) continue
          plans.push({ price: project.cost, score: (RESEARCH_VALUE[project.id] ?? .5) * (camps >= 3 ? 1.35 : .5), run: () => this.did('research', project.id, battle.research(s, project.id)) })
        }
        // Finished halls make room for more troops; what they taught stays.
        if (!this.wanted(s.def!) && !open.length) plans.push({ price: 0, score: .9 * this.wit + .2, run: () => this.did('demolish', s.def!.id, battle.demolish(s)) })
      }
    }
    return plans
  }
  /** Picks what a building becomes at the last level: mostly what hurts the enemy's mix, with a whim of its own. */
  private direction(s: Struct): PathDef {
    const known = this.chosen.get(s.id)
    if (known) return known
    const { battle } = this
    let air = 0, heavy = 0, light = 0, dragons = 0
    for (const o of battle.structs) {
      if (o.side === this.side || !o.def) continue
      if (o.kind === 'battery') dragons++
      if (o.kind !== 'camp') continue
      const { armor } = UNITS.find(u => u.id === o.def!.unit)!
      if (armor === 'air') air++
      else if (armor === 'heavy') heavy++
      else light++
    }
    const lean: Partial<Record<keyof Perk, number>> = { flak: air * .25 - .2, pierce: heavy * .2 - .2, sweep: light * .06, area: light * .05, chain: light * .06, blast: light * .05, burn: light * .04, screen: dragons * .15 - .25 }
    let best = pathsOf(s.def!.id)[0], top = -Infinity
    for (const path of pathsOf(s.def!.id)) {
      const keys = new Set([path.perk, ...path.arts.map(a => a.perk)].flatMap(perk => Object.keys(perk) as (keyof Perk)[]))
      const score = [...keys].reduce((sum, key) => sum + (lean[key] ?? 0) * this.wit, 0) + this.random()
      if (score > top) { top = score; best = path }
    }
    this.chosen.set(s.id, best)
    return best
  }
  /** Leans towards what beats the enemy's current mix. */
  private counter(def: BuildDef) {
    if (this.wit < .5) return 1
    const { battle } = this
    let air = 0, crowd = 0, heavy = 0
    for (const s of battle.structs) {
      if (s.side === this.side || s.kind !== 'camp') continue
      const unit = UNITS.find(u => u.id === s.def!.unit)!
      if (unit.armor === 'air') air++
      else if (unit.armor === 'heavy') heavy++
      else crowd++
    }
    if (def.unit === 'galer' || def.unit === 'gunner') return 1 + air * .3
    if (def.unit === 'bomber' || def.unit === 'colossus' || def.unit === 'magma') return .85 + crowd * .07
    if (def.unit === 'ram') return battle.structs.some(s => s.wall && s.side !== this.side) ? 1.1 : .7
    return 1 + heavy * .03
  }
  /** Short-range towers and camps go near the front, halls and nests behind them. */
  private site(def: BuildDef, open: readonly { index: number; x: number; y: number; struct: Struct | null }[]) {
    const forward = (slot: { x: number }) => this.side ? -slot.x : slot.x
    const sorted = [...open].sort((a, b) => forward(b) - forward(a))
    return def.kind === 'camp' || def.weapon?.look === 'flame' ? sorted[0] : sorted[sorted.length - 1]
  }
  private route(s: Struct) {
    const lanes = this.battle.field.lanes.length
    if (lanes < 2 || s.kind !== 'camp') return
    // Mostly the nearest road, now and then a joint thrust along one of them.
    if (this.wit > .6 && this.random() < .3) s.lane = Math.floor(this.random() * lanes)
  }
}

export interface RunResult { winner: Side | null; time: number; core: [number, number]; made: [number, number]; peak: number }
/** Plays a whole battle without drawing it. */
export function playOut(battle: Battle, generals: readonly { update(): void }[], limit = 1000): RunResult {
  let peak = 0
  while (battle.winner === null && battle.time < limit) {
    for (const general of generals) general.update()
    battle.step()
    peak = Math.max(peak, battle.sides[0].count + battle.sides[1].count)
  }
  const share = (side: Side) => Math.max(0, battle.sides[side].core.hp / battle.sides[side].core.max)
  return { winner: battle.winner, time: battle.time, core: [share(0), share(1)], made: [battle.sides[0].stats.made, battle.sides[1].stats.made], peak }
}
export const researchCost = (id: string) => researchById.get(id)!.cost
