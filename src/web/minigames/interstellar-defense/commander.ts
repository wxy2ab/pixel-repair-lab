// The opposing general, and the steward who takes work off the player's hands. Both play by the player's rules through the
// same commands. The work comes in parts that can be handed over one by one: the base, the places on the map, the tactics,
// and which squads the camps send. `wit` runs from a beginner (0) to a sharp general (1).
//
// Every purchase is weighed in one currency: how many riflemen a second the army gains from it, per crystal.
import { CORE_INCOME, coreForLevel, outputOf, researchById, squadPower, TOWER_POWER, unitById, unitIndex, UNITS, upgradeCost } from './content'
import { FORCES, type Site } from './contest'
import { GUARD, HOLD, LIVING, QUARRY, RAID, YARD } from './crowd'
import type { Battle, Outcome, SideState, Struct } from './engine'
import { advise, judge, look } from './radar'
import { AEGIS, ARSENAL, FLOCK, GATE, HIRED, NANO, ORE, PULSE, SALVAGE, siteById, SKYGUN, TURRET_POWER, WELL } from './sites'
import { NEUTRAL, t, type BuildDef, type Mods, type ResearchDef, type Role, type Side, type SiteKind, type Text } from './types'
import { hyp } from './vec'

export interface Duties { base: boolean; sites: boolean; tactics: boolean; /** Changes camps over to whatever answers the enemy. */ crews: boolean }
/** What a general is fond of: a weight per kind of building, 1 when left out, how eager it is for the places and how much it likes to drill its troops. */
export interface Doctrine { id: string; name: Text; tip: Text; taste: Partial<Record<Role, number>>; greed?: number; drill?: number }
export const DOCTRINES: readonly Doctrine[] = [
  { id: 'even', name: t('稳扎稳打', 'Steady hand'), tip: t('什么都来一点，跟着你的兵种变', 'A bit of everything, answers whatever you field'), taste: {} },
  { id: 'flood', name: t('人海', 'Flood'), tip: t('兵营一座接一座，用数量压过来', 'Camp after camp of cheap troops'), taste: { line: 1.5, assault: 1.35, supply: 1.25, giants: .7 }, drill: .7 },
  { id: 'steel', name: t('重装', 'Heavy metal'), tip: t('偏爱战车和巨型单位', 'Loves vehicles and giants'), taste: { vehicles: 1.6, giants: 1.7, armour: 1.3, wings: .7 } },
  { id: 'sky', name: t('制空', 'Air power'), tip: t('大批飞行单位从头顶压过来', 'Comes at you from above'), taste: { wings: 2, giants: .7 } },
  { id: 'guns', name: t('炮塔流', 'Big guns'), tip: t('巨炮隔着整张地图轰炸', 'Great guns that fire across the whole map'), taste: { rapid: 1.4, beam: 1.6, mortar: 1.8, doom: 1.5, dome: 1.4 } },
  { id: 'drill', name: t('精兵', 'Elite corps'), tip: t('兵不多，个个都练出了绝活', 'Few troops, and every one of them drilled to perfection'), taste: { assault: 1.3, armour: 1.3 }, drill: 2.2 },
  { id: 'reach', name: t('抢点', 'Land grabber'), tip: t('资源点一处都不想放过', 'Wants every place on the map'), taste: { supply: 1.2 }, greed: 1.7 },
]
export interface CommanderOptions {
  wit?: number; doctrine?: Doctrine; seed?: number; duties?: Duties
  /** Squads it swears by: new camps are set to them, unless something else answers the enemy a good deal better. */
  fond?: readonly string[]
}
export type Deed = { k: 'build' | 'upgrade' | 'research' | 'cast' | 'raid' | 'hunt' | 'fortify' | 'dedicate' | 'retool'; id: string; n: number }

/** What one more crystal a second is worth: that many riflemen a second, over the next few minutes. */
const COIN = 2.2
/** Towers send nobody, so their fire is rated as if they did. */
const FIRE: Partial<Record<Role, number>> = { rapid: 2.6, beam: 3.2, mortar: 3.6, flak: 7, dome: 1.2, doom: 10 }
/** What each rank of a drill adds to the troops that have had it. */
const DRILLED = [0, .13, .13, .15] as const
/** A kind of troops or tower that is still missing is worth more than its numbers: it answers what the others cannot. */
const NOVELTY = 1.7
/** For how many seconds a sharp general saves up for something better. */
const PATIENCE = 20
/** Strength of a turret at a place, in riflemen. */
const TURRET_WORTH = 9
/** How much of an army's worth depends on sending the right troops, and for how long a camp stays with what it has been set to. */
const ANSWER = .55, SETTLED = 24
/** How much better something else has to be before a general gives up a squad it swears by. */
const HABIT = .12
/** Below this wit a general keeps to the pace of whoever it meets, so that a first-time player who reads and thinks has a slow opponent.
 * For every crystal the other side has spent it spends so many itself, and from the end of the first minute on so many more every
 * second. Without that it would save up while the player reads and overrun him with all of it at once. That holds for somebody who
 * leaves more than a share `SLACK` of his crystals unused; the less he has lying about, the less it holds back. */
const PATIENT = .5, KEEPS = (wit: number) => .75 + wit * .38, CREEPS = (wit: number) => 1 + wit * 2.5, SLACK = .35
/** It always affords its first two camps, those included that stand from the start. */
const FIRST = 240
/** What the buildings of a side would have cost. */
const worthOf = (battle: Battle, side: Side) => battle.structs.reduce((sum, { side: owner, def, level }) => sum + (owner === side && def ? def.cost + Array.from({ length: level - 1 }, (_, k) => upgradeCost(def, k + 1)).reduce((a, b) => a + b, 0) : 0), 0)
/** The same with tactics: as many as whoever leaves so much unused has used, and after a while one more every so many seconds. */
const HOLDS = 90, SPELL = (wit: number) => 60 - wit * 60
/** What it is worth to see the enemy and his weak points, as a share of the own output: close to half of all fire falls on somebody who fears it. */
const SIGHT = .07
interface Plan { gain: number; price: number; run: () => unknown }

export class Commander {
  readonly duties: Duties
  /** The latest order that was carried out. */
  deed: Deed | null = null
  /** How much better another squad has to answer the enemy before a camp changes over to it: the seconds in which nobody marches out have to be worth it. */
  lean: number
  /** What it spends for every crystal of the other side, and on top of that every second; null goes its own way. */
  pace: { keeps: number; creeps: number } | null
  /** What stood from the start on either side, in crystals. */
  private readonly given: readonly [own: number, foe: number]
  private readonly own: SideState
  private readonly foe: SideState
  private readonly wit: number
  private readonly doctrine: Doctrine
  private readonly fond: readonly string[]
  private seed: number
  private wake: number
  private scout: number
  /** Core level at which the base had no room left, and how many buildings stood there then. */
  private full = -1
  // ---- what it makes of the situation, renewed every time it wakes
  private output = 1
  private bought = 0
  /** What the enemy has, by kind of unit, as far as this general knows, and since when he has known it. */
  private mix: Float32Array = new Float32Array(UNITS.length)
  private knownAt = -99
  private pressed = false

  constructor(private readonly battle: Battle, readonly side: Side, options: CommanderOptions = {}) {
    this.own = battle.sides[side]; this.foe = battle.sides[1 - side]
    this.wit = options.wit ?? 1; this.doctrine = options.doctrine ?? DOCTRINES[0]; this.fond = options.fond ?? []
    this.duties = options.duties ?? { base: true, sites: true, tactics: true, crews: true }
    this.lean = .15 + (1 - this.wit) * .1
    this.pace = this.wit < PATIENT ? { keeps: KEEPS(this.wit), creeps: CREEPS(this.wit) } : null
    this.given = [worthOf(battle, side), worthOf(battle, 1 - side as Side)]
    this.seed = (options.seed ?? 1) * 7919 + side * 31
    this.wake = battle.time + .4 + this.random() * .5
    this.scout = battle.time + (this.wit > .55 ? 9 + this.random() * 5 : 72 - this.wit * 90 + this.random() * 24)
  }
  // Its own dice, so its whims never change the battle's.
  private random() {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff
    return this.seed / 0x7fffffff
  }
  update() {
    const { battle, wit, duties } = this
    if (battle.winner !== null || battle.time < this.wake) return
    this.wake = battle.time + 4 - 3.2 * wit + this.random() * (1.5 - wit)
    this.weigh()
    if (duties.tactics) this.tactics()
    if (duties.sites) this.sites()
    if (duties.crews) this.retune()
    this.spend()
  }
  private did(k: Deed['k'], id: string, refused: Outcome, n = 0) {
    if (refused === null) { this.deed = { k, id, n }; if (k === 'build' || k === 'upgrade' || k === 'research') this.bought++ }
    return refused === null
  }
  private get built() { return this.battle.structs.filter(s => s.side === this.side && s.def) }
  /** 1 while there is time for an investment to pay off, less towards the end. */
  private get outlook() { return Math.max(.15, Math.min(1, (this.end - this.battle.time) / 300)) }
  /** When the battle is over at the latest, more or less. */
  private get end() { const { config: { hold, endless }, sky } = this.battle; return Math.min(hold ?? (endless ? Infinity : 900), sky.burning + 120) }

  /** The share of his crystals the other side leaves lying about: a third and more for somebody who takes his time, next to nothing for a quick player. */
  private get unused() { const { gold, stats: { spent } } = this.foe; return Math.max(.02, gold / (gold + spent + 1)) }
  /** What the camps of a side send to the front, in riflemen a second. */
  private sends(side: number) { return 1 + this.battle.structs.reduce((sum, s) => sum + (s.side === side && s.def?.crews && !s.special ? outputOf(s.def, s.level) : 0), 0) * this.battle.sides[side].mods.muster }
  private weigh() {
    const { battle, own, foe, side } = this, { crowd } = battle
    this.output = this.sends(side)
    let foes = 0, friends = 0
    for (let i = 0; i < crowd.top; i++) {
      const owner = crowd.side[i]
      if (crowd.alive[i] !== LIVING || owner === NEUTRAL || hyp(crowd.x[i] - own.core.x, crowd.y[i] - own.core.y) > 30) continue
      if (owner === side) friends += crowd.strength(i); else foes += crowd.strength(i)
    }
    // A radar tells what the enemy has every few seconds. Without one a general learns it from hearsay, once in a while.
    if (own.expects) this.mix = own.expects
    else if (own.report && own.report.at > this.knownAt) { this.mix = own.report.mix; this.knownAt = own.report.at }
    else if (battle.time > this.knownAt + 80 - this.wit * 35) { this.mix = look(battle, side, false).mix; this.knownAt = battle.time }
    this.pressed = foes > friends * .7 + 12 || own.power < foe.power * .5
  }

  /** Changes camps over to whatever answers the enemy, a few at a time. A beginner never thinks of it. */
  private retune() {
    const { battle, side, wit } = this
    if (wit < .3 || battle.lacks('crews') || this.random() > .2 + wit * .8) return
    let left = wit > .8 ? 2 : 1
    for (const { k, struct, crew, gain, def } of advise(battle, side, this.mix, this.lean)) {
      const s = battle.structById(struct)
      if (k !== 'crew' || !s || s.retool || battle.time < s.retoolAt + SETTLED || gain < .03) continue
      this.did('retool', def.crews![crew].id, battle.retool(s, crew), s.id)
      if (!--left) return
    }
  }

  // ---- tactics -----------------------------------------------------------------------------
  private tactics() {
    const { battle, own, foe, side, wit } = this, { crowd } = battle
    if (!own.tactics.some(o => o.charge >= 1)) return
    const enough = this.pace && this.unused > SLACK ? foe.stats.tactics + Math.max(0, battle.time - HOLDS) / SPELL(wit) : Infinity
    let busy = 0, hurt = 0
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side) { if (crowd.aiming[i]) busy++; if (crowd.hp[i] < crowd.max[i] * .55) hurt++ }
    for (const { def, charge } of own.tactics) {
      if (own.stats.tactics >= enough) return
      if (charge < 1 || this.random() > .12 + wit * .88) continue
      const { effect } = def
      if (effect === 'strike' || effect === 'vortex') {
        const spot = crowd.densest(side, own.core.x, own.core.y, 999)
        if (spot && spot[2] > 9 + wit * 7) this.did('cast', def.id, battle.cast(side, def.id, spot[0], spot[1]))
      } else if (effect === 'drop' || effect === 'bastion' ? busy > 9 || this.pressed : effect === 'frenzy' ? busy > 12 && busy > own.count * .22 : hurt > 8 && hurt > own.count * .16) this.did('cast', def.id, battle.cast(side, def.id))
    }
  }

  // ---- the places on the map ----------------------------------------------------------------
  /** What holding a place gives, in riflemen a second. */
  private worth(kind: SiteKind, level: number): number {
    const { own, output } = this, l = level - 1, every = siteById.get(kind)!.every?.[l] ?? 1
    switch (kind) {
      case 'ore': return ORE[l] * this.battle.sky.ore * own.mods.income * own.eco * COIN * this.outlook
      case 'salvage': return SALVAGE[l] * this.battle.sky.bounty * this.powerLost() / Math.max(60, this.battle.time) * .3 * own.eco * COIN * this.outlook + .4
      case 'well': return WELL[l] * (2 + output * .12)
      case 'arsenal': return output * (ARSENAL[l].damage * .9 + ARSENAL[l].reach * .8)
      case 'gate': return output * (.09 + GATE[l])
      case 'aegis': return output * AEGIS[l] * 1.05
      case 'pulsar': return output * PULSE.haste * PULSE.seconds / every
      case 'nano': return 1 + own.power * NANO.share * .35 / every
      case 'skygun': return SKYGUN.damage[l] * .16 / every
      case 'drones': return UNITS[unitIndex.get('drone')!].power * FLOCK.heads[l] / every
      case 'mercs': return HIRED.squads[l].reduce((sum, { unit, count }) => sum + UNITS[unitIndex.get(unit)!].power * count, 0) / every
      default: return UNITS[unitIndex.get('ancient')!].power * 1.3 / every
    }
  }
  /** What it takes to carry a place: more than stands there, including whoever else is after it. On the doorstep of the other base
   * everybody who waits there joins in, and the closer a place is to that base, the more of theirs are met on the way. Where
   * an expedition has been lost lately, a sharp general comes back with more or goes elsewhere. */
  private strength(site: Site) {
    const { battle: { field, time }, side, wit } = this, own = field.far(side, site.index), deep = Math.max(0, own / (own + field.far(1 - side, site.index)) - .5)
    const sore = wit * Math.min(4, site.losses[side]) * Math.max(0, 1 - (time - site.lostAt[side]) / 200)
    const foe = this.battle.sides[1 - this.side], home = hyp(site.x - foe.core.x, site.y - foe.core.y) < YARD ? 30 + this.battle.contest.reserve[foe.side] * .8 + this.battle.structs.reduce((sum, s) => sum + (s.alive && s.kind === 'tower' && s.side === foe.side ? 9 * TOWER_POWER[s.level - 1] : 0), 0) : 0
    return (site.guard + site.force + home + site.press[1 - this.side] * .8 + site.turrets.reduce((sum, s) => sum + TURRET_WORTH * TURRET_POWER[s.level - 1] * (.3 + .7 * s.hp / s.max), 0)) * 1.45 * (1 + deep * 2) * (1 + sore * .4) + deep * 80 + sore * 15
  }
  private sites() {
    const { battle, side, wit } = this, { contest, time } = battle
    this.staff()
    const mine = contest.raids.filter(raid => raid.side === side)
    for (const raid of mine) {
      if (raid.marching) continue
      const need = raid.mode === 'hold' ? 20 : this.strength(contest.sites[raid.site])
      // Enough is enough, and whoever has waited too long goes with what there is.
      if (raid.force > 10 && (raid.force >= need && wit > .5 || time - raid.opened > 32 && raid.force > need * .8)) contest.launch(raid)
      else if (this.pressed && raid.force < raid.wanted * .4 && wit > .4 || time - raid.opened > 60) contest.recall(raid)
    }
    if (time < this.scout) return
    this.scout = time + (wit > .55 ? 2.5 + this.random() * 4 : 34 - wit * 40 + this.random() * 14)
    const free = contest.dedicated(side) && !contest.hunts[side].length ? contest.reserve[side] : 0, room = (wit < .35 ? 1 : this.output > 30 ? 3 : 2) - mine.length
    let best: { site: Site; need: number } | null = null, high = .0075 / (this.doctrine.greed ?? 1)
    for (const site of contest.sites) {
      if (contest.hunts[side].includes(site.index) || mine.some(raid => raid.site === site.index)) continue
      const need = this.strength(site), far = battle.field.far(side, site.index)
      let gain = this.worth(site.def.id, site.owner === NEUTRAL ? 1 : site.level), cost = need + 25
      if (site.owner === side) {
        // Without a camp of its own for this, a place that has been shaken gets a fresh garrison by hand.
        if (wit < .5 || contest.dedicated(side) || !site.keep || site.force > 25 || time < site.hotAt + 5) continue
        gain *= .16; cost = 50
      } else if (site.owner !== NEUTRAL) gain *= 1.5
      else if (need > FORCES[FORCES.length - 1] * 1.1) continue
      const score = gain / cost / (1 + far / 80) * (1 + (this.random() - .5) * (1.5 - 1.3 * wit))
      if (score > high) { high = score; best = { site, need } }
    }
    if (!best) return
    const { site, need } = best
    if (site.owner !== side && free > need + 8) { this.did('hunt', site.def.id, contest.hunt(side, site.index), site.index); return }
    if (room <= 0 || this.pressed && need > 40 && this.random() < .7) return
    const force = site.owner === side ? 50 : FORCES.find(size => size >= need) ?? FORCES[FORCES.length - 1]
    // Never more than the camps can raise in half a minute or so.
    if (force > this.output * 40) return
    this.did('raid', site.def.id, contest.send(side, site.index, force), site.index)
  }
  /** Keeps about one camp in six for the places. */
  private staff() {
    if (this.wit < .55) return
    const { battle, doctrine } = this, camps = this.built.filter(s => s.kind === 'camp'), special = camps.filter(s => s.special), wanted = camps.length < 5 ? 0 : Math.min(3, Math.round(camps.length * .16 * (doctrine.greed ?? 1)))
    if (special.length >= wanted) return
    const pick = camps.filter(s => !s.special && (s.def!.role === 'line' || s.def!.role === 'assault')).sort((a, b) => b.level - a.level)[0]
    if (pick) this.did('dedicate', pick.def!.id, battle.dedicate(pick, true), pick.id)
  }

  // ---- crystals ----------------------------------------------------------------------------
  private spend() {
    const { duties, wit, own } = this
    if (!duties.base && !duties.sites) return
    // A beginner of a general buys one thing every fourteen seconds. That leaves a first-time player time to look around, and is
    // still enough to hold out against somebody who puts up camp after camp and never upgrades one.
    if (wit < .3 && this.bought > this.battle.time / (14 - wit * 22)) return
    const { pace, given, battle: { time } } = this, theirs = given[1] + this.foe.stats.spent
    const enough = pace ? Math.max(FIRST, pace.keeps * theirs * Math.max(1, SLACK / this.unused)) + Math.max(0, time - 60) * pace.creeps - given[0] : Infinity
    // Looking after the places alone, it leaves the player enough to build with.
    const spare = duties.base ? 0 : 90
    for (let n = wit < .3 ? 4 : 0; n < 5; n++) {
      const plans = [...duties.base ? this.base() : [], ...duties.sites ? this.forts() : []].filter(({ price }) => own.stats.spent + price <= enough)
      if (!plans.length) return
      const ranked = plans.map(plan => ({ plan, score: plan.gain / Math.max(40, plan.price) * (1 + (this.random() - .5) * (1.6 - 1.4 * wit)) })).sort((a, b) => b.score - a.score)
      const [best] = ranked, purse = own.gold - spare
      if (purse >= best.plan.price) { best.plan.run(); continue }
      // Holds out for the better buy as long as it can be had soon, otherwise takes what the purse allows.
      const now = ranked.find(({ plan }) => purse >= plan.price), wait = (best.plan.price - purse) / Math.max(1, this.battle.income(this.side))
      if (!now || wit > .3 && best.score > now.score * 1.2 && wait < 10 + wit * PATIENCE) return
      now.plan.run()
    }
  }
  private forts(): Plan[] {
    const { battle, side } = this, { contest } = battle
    if (this.wit < .25) return []
    return contest.sites.filter(site => site.owner === side && battle.time > site.hotAt + 6).flatMap(site => {
      const price = contest.fortifyPrice(site)
      return price === null ? [] : [{ price, gain: (this.worth(site.def.id, site.level + 1) - this.worth(site.def.id, site.level) + .7) * .85, run: () => this.did('fortify', site.def.id, contest.fortify(side, site.index), site.index) }]
    })
  }
  private taste(def: BuildDef) { return this.doctrine.taste[def.role] ?? 1 }
  /** Which of a camp's squads answers the enemy best. */
  private best(def: BuildDef) {
    const fond = def.crews!.findIndex(crew => this.fond.includes(crew.id))
    if (this.wit < .3 || this.battle.lacks('crews')) return Math.max(0, fond)
    const value = def.crews!.map((crew, k) => judge(this.mix, crew) + (k === fond ? HABIT : 0))
    return value.indexOf(Math.max(...value))
  }
  /** Which camp to put up next leans towards what beats the enemy's current army. Upgrades do not ask for it: what they add for the crystals matters more, and all races should see that at the same time. */
  private fit(def: BuildDef) { return this.wit < .4 ? 1 : Math.max(.7, Math.min(1.4, 1 + ANSWER * judge(this.mix, def.crews![this.best(def)]))) }
  /** What a tower is good for depends on how far its gun reaches and where the front is; a dome on how much falls out of the sky. */
  private fire(def: BuildDef) {
    const { battle, own, side } = this, gun = def.gun
    if (def.role === 'dome') return FIRE.dome! * own.mods.tower * (.5 + 1.5 * battle.structs.reduce((n, s) => n + Number(s.side === 1 - side && (s.def?.role === 'mortar' || s.def?.role === 'doom')), 0))
    if (def.role === 'flak') return FIRE.flak! * own.mods.tower * Math.min(.8, UNITS.reduce((sum, unit, k) => sum + (unit.armor === 'air' ? this.mix[k] : 0), 0))
    const far = (side ? 1 - battle.front : battle.front) * 150, covers = gun!.range > 150 ? 1 : Math.max(.3, Math.min(1.25, (gun!.range + 30 - far) / 50 + .35))
    return FIRE[def.role]! * own.mods.tower * covers
  }
  private lesson({ mods, drill, radar }: ResearchDef) {
    const { own, output, battle } = this
    let gain = radar === 'mark' ? output * (QUARRY - 1) * Math.max(...own.report?.seen.map(s => s.share) ?? [.3]) * .85 : radar === 'sweep' ? output * (this.foe.race.units.some(u => u.skill.kind === 'cloak') ? .04 : .015) : radar ? output * .02 : 0
    if (drill) {
      const { unit, rank } = drill, sent = this.built.reduce((sum, s) => {
        const crew = s.special ? undefined : battle.crewOf(s), heads = crew?.troops.find(squad => squad.unit === unit)?.count
        return heads ? sum + outputOf(s.def!, s.level) * heads * unitById.get(unit)!.power / squadPower(crew!) : sum
      }, 0)
      gain += DRILLED[rank] * sent * own.mods.muster * (this.doctrine.drill ?? 1) * (this.wit < .35 ? .4 : 1)
    }
    for (const [key, value] of Object.entries(mods ?? {}) as [keyof Mods, number][]) {
      gain += key === 'damage' || key === 'hp' || key === 'haste' ? value * output * .85 : key === 'shield' ? value * output * .8 : key === 'reach' ? value * output * .75 : key === 'force' || key === 'footing' ? value * output * .3 : key === 'speed' ? value * output * .15 : key === 'muster' ? value * output
        : key === 'income' ? value * battle.income(this.side) * COIN * this.outlook : key === 'bounty' ? value * this.powerLost() / Math.max(30, battle.time) * .3 * COIN * this.outlook
          : key === 'tactic' ? value * (2 + output * .1) : key === 'tower' ? value * this.built.filter(s => s.kind === 'tower').length * 5 : key === 'build' ? value * 2.4 : value * battle.contest.sites.filter(s => s.owner === own.side).length * .8
    }
    return gain
  }
  /** Strength the enemy has lost so far, more or less. */
  private powerLost() { return this.foe.stats.bled }
  private base(): Plan[] {
    const { battle, own, side, wit } = this, plans: Plan[] = [], { built } = this
    const camps = built.filter(s => s.kind === 'camp').length, towers = built.filter(s => s.kind === 'tower').length, level = own.core.level
    // At a post where all camps share the hands there are, one more of them or a higher level sends nobody more once those are busy; only a larger core does.
    const { pace } = battle.config.sides[side], use = pace && own.pace < pace * .97 ? .3 : 1
    // ---- the core pays for everything else
    const price = battle.upgradePrice(own.core)
    if (price !== null) {
      const gain = (CORE_INCOME[level] - CORE_INCOME[level - 1]) * own.mods.income * own.eco * COIN * this.outlook * (level < 4 ? 1.35 : 1.1)
      plans.push({ price, gain: gain * (camps >= 1 + level * 1.4 ? 1.2 : .4) * (this.pressed ? .5 : 1) * (.45 + .55 * wit) / use, run: () => this.did('upgrade', 'core', battle.upgrade(own.core), own.core.id) })
    }
    // ---- something new
    const studying = wit >= .2
    if (this.full !== level * 1000 + built.length) for (const def of own.race.builds) {
      if (battle.unlocked(side, def.id) !== null) continue
      const cost = battle.buildPrice(side, def)
      let gain = 0
      if (def.kind === 'camp') gain = outputOf(def, 1) * this.fit(def) * (camps < 3 ? 1.7 : 1) * (built.some(s => s.def === def) ? use : NOVELTY)
      else if (def.kind === 'tower') {
        // A side that is pushed back gets more out of its towers: they aim better at whoever comes close.
        gain = this.fire(def) * (camps < 3 ? .25 : towers < camps * .6 ? 1 : .5) * (built.some(s => s.def === def) ? 1 : NOVELTY) * (this.pressed ? 1.25 : 1)
      } else {
        if (!studying || built.some(s => s.def === def) || def.role === 'radar' && (camps < 3 || battle.lacks('crews'))) continue
        const wanted = def.research!.map(id => researchById.get(id)!).filter(o => !own.done.has(o.id) && !o.after && level >= (o.core ?? 1)).map(o => ({ cost: o.cost, gain: this.lesson(o) })).sort((a, b) => b.gain / b.cost - a.gain / a.cost)
        if (!wanted.length) continue
        // The hall itself teaches nothing yet, so its price is judged together with the first two lessons.
        const spent = cost + wanted.slice(0, 2).reduce((sum, o) => sum + o.cost, 0)
        gain = wanted.slice(0, 2).reduce((sum, o) => sum + o.gain, 0) * 1.5 * cost / spent + (def.role === 'radar' ? this.output * SIGHT : 0)
      }
      plans.push({ price: cost, gain: gain * this.taste(def), run: () => {
        const refused = battle.build(side, def.id, undefined, undefined, def.crews ? this.best(def) : 0)
        if (refused === 'full') this.full = level * 1000 + built.length
        this.did('build', def.id, refused)
      } })
    }
    // ---- raise what stands, and learn
    for (const s of built) {
      const def = s.def!, next = battle.upgradePrice(s)
      if (next !== null && level >= coreForLevel(s.level + 1)) {
        const more = def.kind === 'camp' ? (outputOf(def, s.level + 1) - outputOf(def, s.level)) * use : this.fire(def) * (TOWER_POWER[s.level] - TOWER_POWER[s.level - 1])
        plans.push({ price: next, gain: Math.max(.2, more) * this.taste(def) * 1.1, run: () => this.did('upgrade', def.id, battle.upgrade(s), s.id) })
      }
      if (def.kind !== 'tower' && studying && !s.project) for (const project of battle.projects(s)) {
        if (project.after && !own.done.has(project.after) || level < (project.core ?? 1)) continue
        plans.push({ price: project.cost, gain: this.lesson(project) * this.taste(def) * 1.25, run: () => this.did('research', project.id, battle.research(s, project.id), s.id) })
      }
    }
    return plans
  }
}

export interface RunResult {
  winner: Side | null; time: number; core: [number, number]; made: [number, number]; lost: [number, number]; peak: number
  /** Places taken by each side, and shares of the battle each side held at least one more than the other. */
  taken: [number, number]; lead: number
}
/** Plays a whole battle without drawing it. */
export function playOut(battle: Battle, generals: readonly { update(): void }[], limit = 900): RunResult {
  let peak = 0, ahead = 0, looks = 0
  while (battle.winner === null && battle.time < limit) {
    for (const general of generals) general.update()
    battle.step()
    peak = Math.max(peak, battle.sides[0].count + battle.sides[1].count)
    if (battle.ticks % 60 === 0) { const held = [0, 1].map(side => battle.contest.sites.filter(site => site.owner === side).length); ahead += Math.sign(held[0] - held[1]); looks++ }
  }
  const share = (side: Side) => Math.max(0, battle.sides[side].core.hp / battle.sides[side].core.max), pair = (read: (own: SideState) => number): [number, number] => [read(battle.sides[0]), read(battle.sides[1])]
  return { winner: battle.winner, time: battle.time, core: [share(0), share(1)], made: pair(own => own.stats.made), lost: pair(own => own.stats.lost), peak, taken: pair(own => own.stats.taken), lead: looks ? ahead / looks : 0 }
}
/** Troops that have not moved for a while although they should be going somewhere; for the checks. */
export function idle(battle: Battle) {
  const { crowd } = battle
  let n = 0
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && !crowd.act[i] && !crowd.aiming[i] && crowd.duty[i] !== GUARD && crowd.duty[i] !== HOLD && (crowd.duty[i] === RAID || !crowd.duty[i]) && hyp(crowd.x[i] - crowd.px[i], crowd.y[i] - crowd.py[i]) < .006) n++
  return n
}
export type { Struct }
