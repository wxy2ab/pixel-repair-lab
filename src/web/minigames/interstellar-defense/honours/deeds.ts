// Which achievements a battle has earned, judged while it is fought. See `honours/list.ts` for what they are. Everything rests on what
// `witness.ts` tells and on the books in `ledger.ts`, never on the picture, so a battle earns the same however it is watched, put
// away and taken up again. All of it is plain data. Nothing here touches the battle or its dice.
// Whatever happens to every single hit comes first asks for a number, and most of the time finds that there is nothing to do.
import type { Site } from '../contest'
import { IS_AIR, IS_GIANT, IS_MELEE, IS_WHEELED, MAIN_ARM, MAX_LEVEL, PLACE, researchById, SPARK, tacticById, unitIndex, UNITS } from '../content'
import { beats } from '../counters'
import { CAPACITY, ESCORT, LIVING, SHIELD, STAND, STUN } from '../crowd'
import type { Battle, Struct } from '../engine'
import type { Dome, Wave } from '../fields'
import { KLASSES } from '../klass'
import { COMINGS, RELIT, REVIVED, TURNED, type Answer, type Ledger } from '../ledger'
import { LESSONS } from '../levels'
import type { Given, Hand } from '../orders'
import { standard, type Plan } from '../plan'
import { SITES } from '../sites'
import { skyById } from '../sky'
import { taskOf } from '../tasks'
import { t, type Klass, type Owner, type RaceId, type Side, type SiteKind, type Text, type Weapon } from '../types'
import { BURSTING, FALLING, MIRRORED, SURFACING, TACTIC, VOLLEY, WAVING, Witness, type Coming, type Mending } from '../witness'
import { HONOURS } from './list'

/** Proof of one achievement: the step, what is told about it, and how much of it there was. */
export interface Proof { t: number; note?: Text; n?: number }
/** What several battles have to add up to, under the name of the collection: words, each counted once. */
export type Shelf = 'answers' | 'gates' | 'places' | 'tactics' | 'skies' | 'units' | 'classes'

/** Whether a battle with this plan counts for achievements at all. Whether the chest was opened is asked when it is settled. */
export const formal = ({ purpose, trial, free }: Plan) => !trial && (purpose === 'task' || purpose === 'endless' || purpose === 'free' && !!free && standard(free))
/** Whoever presses a suggestion of the radar still gives the order himself. */
const isOwn = (hand: Hand) => hand === 'player' || hand === 'advice'

const SECOND = 30, NEVER = -99999
/** How long somebody stays a victim of a push, a chain of falls hangs together, and a place has to be quiet before an attack on it is over. */
const PUSHED = 5 * SECOND, LINKED = 3 * SECOND, QUIET = 5
/** The two minutes of the long watch, and how long a place has to be held before its crystals count. */
const WATCH = 120 * SECOND, SETTLED = 5 * SECOND
/** The ring around the own core in which its shield helps: whoever gets in there has slipped past everybody. */
const RING = 42
/** A dome is worn down harder than a body would be, by the heaviest hammer five times as much. */
const HEAVY = 5
/** Places that help without sending anybody: what they do shows in other things that happen. */
const ARSENAL = 1, PULSAR = 2, SKYGUN = 4, AEGIS = 8, SALVAGE = 16, ORE = 32, WELL = 64
const HELP: Partial<Record<SiteKind, number>> = { arsenal: ARSENAL, pulsar: PULSAR, skygun: SKYGUN, aegis: AEGIS, salvage: SALVAGE, ore: ORE, well: WELL }
const STUDY = { forecast: 1, sweep: 2, mark: 4 } as const
const kind = (id: string) => unitIndex.get(id)!
const CANNON = kind('cannon'), ROCKETEER = kind('rocketeer'), POPPER = kind('popper'), WASP = kind('wasp'), MONK = kind('monk'), SUNSHIP = kind('sunship'), HACKER = kind('hacker'), STASIS = kind('stasis'), SHADE = kind('shade'), ROLLER = kind('roller'), RAISER = kind('raiser'), EMBER = kind('ember'), SHARD = kind('shard')
const HELPERS = COMINGS.indexOf('place'), PIECES = COMINGS.indexOf('split')

/** How many of it each one asks for, by its number. */
const OF = Uint16Array.from({ length: 101 }, (_, k) => HONOURS[k - 1]?.of ?? 1)
export const idOf = (k: number) => 'A' + String(k).padStart(2, '0')
/** What a single battle can earn. The others are counted from stars, from several battles, or once a battle is over. */
const JUDGED = Array.from({ length: 90 }, (_, k) => k + 1).filter(k => k > 20 && ![35, 39, 49, 50, 87].includes(k))
const CHAPTER: Record<RaceId, number> = { human: 51, swarm: 56, radiant: 61, dark: 66, meteor: 71 }

const clock = (ticks: number) => { const s = Math.floor(ticks / SECOND); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
const low = (name: string) => name[0].toLowerCase() + name.slice(1)
const a = (name: string) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + low(name)
const placeName = (id: string) => SITES.find(site => site.id === id)!.name

/** A camp of the enemy as a forecast has shown it: which squad it is about to send, how many it had sent by then, and since when that is known. */
interface Forecast { s: number; crew: number; batch: number; t: number }

export class Deeds extends Witness {
  static readonly fixed = ['plan', 'on']
  /** Achievements that this battle alone has earned, by their ids. */
  earned: Record<string, Proof> = {}
  /** What this battle adds to those that take several battles. */
  gathered: Partial<Record<Shelf, string[]>> = {}
  /** Whether this battle counts at all. Without it every hook goes home at once. */
  private readonly on: boolean
  private begun = false; private closed = false
  /** What can still be earned in this battle, and the most it has come to in those that count something. */
  private readonly open = new Uint8Array(101); private readonly most = new Uint16Array(101)

  // ---- what the books do not know of everybody on the field, by his slot
  /** Which side has hurt him last: the books name whoever it was, but not for whom he fought then. */
  private readonly last = new Uint8Array(CAPACITY).fill(2)
  /** When we broke the shield in his hand. */
  private readonly cracked = new Int32Array(CAPACITY).fill(NEVER)
  /** 1 thrown through the air by the enemy, 2 down again alive, and since when. */
  private readonly flight = new Uint8Array(CAPACITY); private readonly landAt = new Float32Array(CAPACITY)
  /** Whoever has sent him flying last, and when. */
  private readonly tossBy = new Uint8Array(CAPACITY); private readonly tossAt = new Int32Array(CAPACITY).fill(NEVER)
  /** How many bodies have passed one single push on to him, and when. */
  private readonly link = new Uint8Array(CAPACITY); private readonly linkAt = new Int32Array(CAPACITY).fill(NEVER)
  /** When he was set back on his feet. */
  private readonly backAt = new Float32Array(CAPACITY).fill(-99)
  /** Enemies hit by the one shell or the one burst that is going off right now, by whoever it belongs to. The last entry is for those who are gone. */
  private readonly shell = new Uint8Array(CAPACITY + 1)

  // ---- radar
  private marked: Klass | null = null; private called = 0
  private studies = 0; private sweepAt = NEVER; private scanAt = NEVER; private scanBy = -1; private quick = 0; private dark = false
  private forecast: Forecast[] = []
  private mains: Klass[] = []; private kinds: number[] = []; private downed = 0
  // ---- orders
  /** How many of the orders have been read, whether anything was ever handed over, whether the choice of squads is right now, and when the player took that back for the first time. */
  private heard = 0; private aided: boolean; private lent: boolean; private takenAt = -1
  /** Whether a tactic has worked and a place has been taken that the player himself had ordered. */
  private ownCast = false; private ownPlace = false
  // ---- places, by their numbers
  /** Ours from the first second on, won by us and still ours, and won at level 1. */
  private readonly start: Uint8Array; private readonly mine: Uint8Array; private readonly fresh: Uint8Array
  /** When it became ours, when it was lost last, and when the player himself sent somebody there last: an expedition, or his dedicated camps. */
  private readonly heldAt: Int32Array; private readonly lostAt: Int32Array; private readonly sentAt: Int32Array; private readonly huntAt: Int32Array
  /** Kinds of places that have done something for us, and those that still could, see `HELP`. */
  private gains: string[] = []; private hopes = 0
  // ---- the peoples
  private barges = 0; private clutches = 0; private hatched = 0; private stopped = 0
  private patients: number[] = []
  /** Enemies met by a wave or a ray that is still on its way, by its number. */
  private waves = new Map<number, number>()
  /** Whom a boulder has met on its run, by its slot. */
  private runs = new Map<number, number[]>()
  /** Shades that have done their work, and until when they have to live. */
  private vigils: { id: number; till: number }[] = []
  private lifted: number[] = []
  // ---- command
  private readonly drilledAt = new Float32Array(UNITS.length).fill(-1); private drilled = false
  private tops = 0; private fours: number[] = []
  /** When each kind of assassin has last hurt the own core. */
  private readonly bitten = new Float32Array(UNITS.length).fill(-99)
  /** Tactics that have not shown yet that they do anything: by the number of the cast, or by that of the dome they have raised, below zero. */
  private casts = new Map<number, { id: string; own: boolean }>()
  private domes: number[] = []; private raging = 0; private salve = 0
  private skies: string[] = []

  constructor(private readonly battle: Battle, private readonly ledger: Ledger, private readonly plan: Plan, private readonly given: readonly Given[] = []) {
    super()
    const { race } = battle.sides[0], places = battle.contest.sites.length, { base, sites, tactics, crews } = plan.aide.duties ?? { base: false, sites: false, tactics: false, crews: false }
    this.on = formal(plan)
    if (this.on) for (const k of JUDGED) if (k < 51 || k > 75 || k >= CHAPTER[race.id] && k < CHAPTER[race.id] + 5) this.open[k] = 1
    this.aided = base || sites || tactics || crews; this.lent = crews
    this.start = new Uint8Array(places); this.mine = new Uint8Array(places); this.fresh = new Uint8Array(places); this.heldAt = new Int32Array(places)
    this.lostAt = new Int32Array(places).fill(-1); this.sentAt = new Int32Array(places).fill(-1); this.huntAt = new Int32Array(places).fill(-1)
  }
  /** The best this battle has come to in those that count something. */
  get best(): Record<string, number> { const list: Record<string, number> = {}; this.most.forEach((n, k) => { if (n) list[idOf(k)] = n }); return list }

  // ---------------------------------------------------------------- the list
  private earn(k: number, zh: string, en: string, n?: number) {
    if (!this.open[k]) return
    const { ticks } = this.battle, at = clock(ticks)
    this.open[k] = 0
    this.earned[idOf(k)] = { t: ticks, note: t(`${at}，${zh}`, `${at}, ${en}`), ...n !== undefined && { n } }
  }
  /** The same for those that need so and so many. */
  private count(k: number, n: number, zh: string, en: string) {
    if (n > this.most[k]) this.most[k] = n
    if (this.open[k] && n >= OF[k]) this.earn(k, zh, en, n)
  }
  private gather(shelf: Shelf, word: string) { const list = this.gathered[shelf] ??= []; if (!list.includes(word)) list.push(word) }

  // ---------------------------------------------------------------- bodies
  override came(i: number) {
    if (!this.on) return
    this.last[i] = 2; this.flight[i] = this.link[i] = this.shell[i] = 0
    this.cracked[i] = this.tossAt[i] = this.linkAt[i] = NEVER; this.backAt[i] = -99
  }
  override group(how: Coming, side: Owner, list: readonly number[], from: number, id: string) {
    if (!this.on || side !== 0 || !list.length) return
    if (how === 'camp' || how === 'gate') this.marched(list, from, how === 'gate')
    else if (how === 'tactic') this.show(this.battle.deed)
    else if (how === 'place') { if (this.mine[from]) this.gain(id) }
    else if (how === 'brood') { this.hatched += list.length; this.count(59, this.hatched, '虫母孵出了第十只小虫', 'the tenth little one hatched') }
    else if (how === 'split') this.trick(from)
  }
  /** A squad has stepped out of a camp, or out of the foremost gate. */
  private marched(list: readonly number[], camp: number, gate: boolean) {
    const { battle, ledger } = this, { crowd, contest, sides: [own], field } = battle, part = ledger.part[list[0]], answer = part ? ledger.answers[part - 1] : null, s = battle.structById(camp)
    if (answer && isOwn(answer.by)) {
      if (this.open[22] && answer.advised && answer.crew >= 0 && s?.def?.crews) { const crew = s.def.crews[answer.crew].name; this.earn(22, `按雷达的建议，「${crew.zh}」从${s.def.name.zh}出发`, `${low(crew.en)} marched out of the ${low(s.def.name.en)}, as the radar had advised`) }
      for (const i of list) { const unit = UNITS[crowd.type[i]]; if (!unit.minor && unit.race === own.race.id) this.gather('units', unit.id) }
    }
    if (this.open[86] && this.fours.includes(camp) && s?.def) this.earn(86, `升到四级的${s.def.name.zh}派出一队兵`, `the ${low(s.def.name.en)}, now at level 4, sent out a squad`)
    if (!gate || !this.open[47] && !(this.open[48] && !this.gains.includes('gate'))) return
    // New troops always step out of the gate that is closest to the enemy.
    const [door] = contest.held(0, 'gate').sort((x, y) => field.far(1, x.index) - field.far(1, y.index))
    if (!door || !this.mine[door.index]) return
    this.earn(47, '一队新兵从前线传送门走上战场', 'a new squad stepped onto the field at the front gate')
    this.gain('gate')
  }
  override hurt(j: number, by: number, side: number, weapon: Weapon | null, met: number, flesh: number, halo: number, guard: number) {
    if (!this.on) return
    this.last[j] = side
    const of = this.battle.crowd.side[j]
    if (side === 0) { if (of === 1) this.hit(j, by, weapon, met, flesh + halo, guard) }
    else if (of === 0 && halo > 0 && this.open[63]) {
      if (this.ledger.flags[j] & RELIT && UNITS[this.battle.crowd.type[j]].race === 'radiant') { const { name } = UNITS[this.battle.crowd.type[j]]; this.earn(63, `${name.zh}的光盾耗尽后恢复，又挡下一次伤害`, `the shield of light of ${a(name.en)} had run out, came back and stopped another blow`) }
    }
    if (this.hopes & AEGIS && of === 0 && side !== 0 && this.battle.sides[0].cover > 0) this.gain('aegis')
  }
  /** One of ours has hurt an enemy, or a building or a tactic of ours has. */
  private hit(j: number, by: number, weapon: Weapon | null, met: number, harm: number, guard: number) {
    const { battle, ledger, hopes } = this, { crowd, cause } = battle
    if (guard > 0 && crowd.guard[j] <= 0) this.cracked[j] = battle.ticks
    if (cause === TACTIC) { if (battle.deed) this.show(battle.deed); else if (hopes & SKYGUN && by < 0) this.gain('skygun') }
    else if (by >= 0) {
      if (this.raging && battle.time < battle.sides[0].frenzyUntil) { this.show(this.raging); this.raging = 0 }
      if (this.flight[by] === 2 && harm > 0 && this.open[78] && Math.max(crowd.swingAt[by], crowd.skillAt[by]) > this.landAt[by]) { const me = UNITS[crowd.type[by]].name, foe = UNITS[crowd.type[j]].name; this.earn(78, `${me.zh}被击飞后落地爬起来，打伤了${foe.zh}`, `${a(me.en)} that had been sent flying got up again and wounded ${a(foe.en)}`) }
      if (this.drilled) {
        // Many drills simply make a better weapon of the old one.
        const type = crowd.type[by], arm = ledger.arm[j], rank = battle.drillOf(0, type), arms = MAIN_ARM[type]
        if (cause === BURSTING || arm >= 0 && rank && (arm === SPARK[type] || arm === arms[rank] && arm !== arms[rank - 1])) this.trick(by)
      }
    }
    if (hopes & (ARSENAL | PULSAR)) { if (hopes & ARSENAL && battle.sides[0].edge > 0) this.gain('arsenal'); if (hopes & PULSAR && by >= 0 && battle.time < battle.sides[0].pulseUntil) this.gain('pulsar') }
    // ---- what only one people can do
    const what = ledger.kind[j]
    switch (battle.sides[0].race.id) {
      case 'human':
        if (cause === VOLLEY) { if (this.open[51]) { const { name } = UNITS[crowd.type[j]]; this.earn(51, `「齐射」打中了${name.zh}`, `a volley hit ${a(name.en)}`) } }
        if (what === CANNON && weapon?.splash) this.shell[by < 0 ? CAPACITY : by]++
        return
      case 'swarm':
        if (cause === SURFACING) { const type = crowd.type[j]; if (this.open[57] && PLACE[type] > 2 && !IS_AIR[type] && !IS_GIANT[type]) { const { name } = UNITS[type]; this.earn(57, `潜地虫破土而出，打中了后排的${name.zh}`, `a burrower broke out of the ground and hit ${a(name.en)} in the back row`) } }
        else if (cause === BURSTING && what === POPPER) this.shell[by < 0 ? CAPACITY : by]++
        return
      case 'radiant':
        if (cause === MIRRORED) { if (this.open[61] && harm > 0) { const { name } = UNITS[crowd.type[j]]; this.earn(61, `镜盾卫弹回的攻击打伤了${name.zh}`, `a shot that a mirror guard had sent back wounded ${a(name.en)}`) } }
        else if (cause === WAVING && what === SUNSHIP) this.met(64, battle.deed, '日轮舰一轮扫中', 'one ray of a sunship hit')
        return
      case 'meteor':
        if (met === SHIELD && what === EMBER && harm > 0 && this.open[73]) { const { name } = UNITS[crowd.type[j]]; this.earn(73, `熔心僧的火绕过盾牌，烧伤了${name.zh}`, `the fire of an ember monk went around the shield of ${a(name.en)}`) }
        else if (what === SHARD && by >= 0 && ledger.via[by] === PIECES && harm > 0 && this.open[75]) { const { name } = UNITS[crowd.type[j]]; this.earn(75, `小晶怪打伤了${name.zh}`, `a little splitter wounded ${a(name.en)}`) }
    }
  }
  /** One more enemy that the same wave has met. */
  private met(k: 62 | 64, wave: number, zh: string, en: string) {
    if (!this.open[k]) return
    const n = (this.waves.get(wave) ?? 0) + 1
    this.waves.set(wave, n)
    this.count(k, n, `${zh}了 ${n} 名敌人`, `${en} ${n} enemies`)
  }
  override rolled(wave: Wave) { if (this.waves.size) this.waves.delete(wave.id) }
  /** Everything one shell or one burst has hit has been told by now. */
  override blast(_weapon: Weapon | null, side: number, by: number) {
    if (!this.on || side !== 0) return
    const at = by < 0 ? CAPACITY : by, n = this.shell[at]
    if (!n) return
    this.shell[at] = 0
    if (this.battle.sides[0].race.id === 'human') this.count(53, n, `天罚重炮一发炮弹炸中 ${n} 名敌兵`, `one shell of a Judgement gun hit ${n} enemies`)
    else this.count(58, n, `一只爆裂虫炸中 ${n} 名敌兵`, `one popper hit ${n} enemies`)
  }
  override worn(j: number, side: number, amount: number) { if (this.casts.size && side === 0 && amount > 0 && this.battle.cause === TACTIC && this.battle.deed && this.battle.crowd.side[j] === 1) this.show(this.battle.deed) }
  override thrown(j: number, how: 1 | 2) {
    if (!this.on) return
    const { battle, ledger } = this, { crowd } = battle, by = crowd.bySide[j], of = crowd.side[j]
    this.tossBy[j] = by; this.tossAt[j] = battle.ticks
    if (crowd.alive[j] !== LIVING) return
    if (of === 0) { if (how === 1 && by !== 0) this.flight[j] = 1 }
    else if (of === 1 && by === 0 && battle.cause === WAVING && ledger.kind[j] === MONK) this.met(62, battle.deed, '推波僧一次放倒', 'one push of a tide monk knocked down')
  }
  override landed(i: number) { if (this.flight[i] === 1) { this.flight[i] = 2; this.landAt[i] = this.battle.time } }
  override bowled(i: number, j: number) {
    if (!this.on) return
    const { battle, ledger } = this, { crowd, ticks } = battle, by = crowd.bySide[i]
    this.last[j] = by
    // A chain ends where somebody has been struck anew: the books begin to count again then.
    const n = (ledger.depth[i] && ticks - this.linkAt[i] <= LINKED ? this.link[i] : 0) + 1
    this.link[j] = Math.min(250, n); this.linkAt[j] = ticks
    if (by !== 0 || crowd.side[j] !== 1 || !this.open[76]) return
    const one = UNITS[crowd.type[i]].name, two = UNITS[crowd.type[j]].name
    this.count(76, n, `被撞飞的${one.zh}又撞倒了${two.zh}，已经是第二次相撞`, `${a(one.en)}, itself knocked over by a flying body, ran into ${a(two.en)}`)
  }
  override brink(i: number) {
    if (!this.on || !this.open[77]) return
    const { battle, ledger } = this, { crowd, ticks } = battle, pushed = Math.round(ledger.pushAt[i] * SECOND), tossed = this.tossAt[i]
    if (crowd.side[i] !== 1 || (tossed > pushed ? this.tossBy[i] : ledger.pushSide[i]) !== 0 || ticks - Math.max(pushed, tossed) > PUSHED) return
    const { name } = UNITS[crowd.type[i]]
    this.earn(77, `${name.zh}被打下悬崖`, `${a(name.en)} was knocked over the edge`)
  }
  override fell(i: number) {
    if (!this.on) return
    const { battle, ledger, last } = this, { crowd } = battle
    if (crowd.side[i] !== 1 || crowd.bySide[i] !== 0 || crowd.duty[i] === ESCORT) return
    // Whoever has died of our fire after somebody else had struck him last has been felled by nobody in particular.
    const type = crowd.type[i], who = last[i] === 0 ? ledger.who[i] : 0, what = last[i] === 0 ? ledger.kind[i] : -1, at = who > 0 ? ledger.slot(who) : -1, by = at >= 0 && crowd.side[at] === 0 ? at : -1, { name, klass } = UNITS[type], part = by >= 0 ? ledger.part[by] : 0
    const answer = part ? ledger.answers[part - 1] : who < 0 ? ledger.answers.find(o => o.s === -who) : undefined
    if (answer) this.answered(answer, type, what)
    this.note()
    if (this.marked === klass) this.count(29, ++this.called, `第十名被锁定的${KLASSES[klass].name.zh}敌人倒下`, `the tenth marked enemy fell: ${a(name.en)}`)
    if (this.hopes & SALVAGE && battle.sides[0].scrap > 0 && !UNITS[type].minor) this.gain('salvage')
    if (what >= 0 && beats(what, type) && UNITS[what].race === battle.sides[0].race.id) {
      this.gather('classes', UNITS[what].klass)
      if (this.open[32] && !this.kinds.includes(what)) { this.kinds.push(what); this.count(32, this.kinds.length, `${UNITS[what].name.zh}击败了自己克制的${name.zh}，这是第三种`, `${a(UNITS[what].name.en)} defeated ${a(name.en)}: the third kind that has met its natural prey`) }
    }
    if (this.open[45] && by >= 0 && ledger.via[by] === HELPERS) this.earn(45, `资源点引来的${UNITS[what].name.zh}击败了${name.zh}`, `${a(UNITS[what].name.en)} that a place had called in defeated ${a(name.en)}`)
    const since = (battle.ticks - this.cracked[i]) / SECOND
    if (this.open[79] && since <= 5) this.earn(79, `盾牌打破 ${since.toFixed(1)} 秒后，${name.zh}倒下`, `${a(name.en)} fell ${since.toFixed(1)} s after its shield had been broken`)
    if (klass === 'diver' && this.open[80]) {
      const { core } = battle.sides[0]
      if (this.bitten[type] < ledger.since[i] && (crowd.x[i] - core.x) ** 2 + (crowd.y[i] - core.y) ** 2 <= RING * RING) this.earn(80, `摸进核心防区的${name.zh}被击败，没能伤到核心`, `${a(name.en)} that had slipped into the ring around the core was defeated before it could touch it`)
    }
    switch (battle.sides[0].race.id) {
      case 'human': if (type === SUNSHIP && what === ROCKETEER) this.count(55, ++this.barges, '导弹手击落了第二艘日轮舰', 'a rocketeer brought down the second sunship'); return
      case 'swarm': if (type === CANNON && what === WASP) this.earn(60, '毒蜂击败了一门天罚重炮', 'a wasp defeated a Judgement gun'); return
      case 'radiant':
        if (this.open[65] && by >= 0 && ledger.flags[by] & REVIVED && Math.max(crowd.swingAt[by], crowd.skillAt[by]) > this.backAt[by]) this.earn(65, `被续灯人救起的${UNITS[what].name.zh}击败了${name.zh}`, `${a(UNITS[what].name.en)} that a lamplighter had brought back defeated ${a(name.en)}`)
        return
      case 'dark':
        if (this.open[67] && by >= 0 && ledger.flags[by] & TURNED && crowd.home[by] === 1 && crowd.home[i] === 1) this.earn(67, `倒戈的${UNITS[what].name.zh}击败了${name.zh}`, `${a(UNITS[what].name.en)} that had been brought over defeated ${a(name.en)}`)
        if (this.open[69] && what === SHADE && by >= 0 && PLACE[type] > 2 && !IS_MELEE[type] && !IS_AIR[type]) this.vigils.push({ id: who, till: battle.ticks + 5 * SECOND })
        return
      case 'meteor': if (what >= 0 && ledger.how[i] === FALLING) this.earn(74, `「崩裂」击败了${name.zh}`, `a bursting heart defeated ${a(name.en)}`)
    }
  }
  /** Somebody out of a camp that was put up or changed over as an answer, or a tower, has felled an enemy. */
  private answered(answer: Answer, type: number, what: number) {
    const { name, klass } = UNITS[type]
    if (!answer.foes.includes(type)) return
    if (answer.before >= 0) {
      if (answer.advised && isOwn(answer.by)) { this.gather('answers', this.battle.sides[0].race.id); if (this.open[23] && what >= 0) this.earn(23, `换编出来的${UNITS[what].name.zh}击败了${name.zh}`, `${a(UNITS[what].name.en)} from the camp you had changed defeated ${a(name.en)}`) }
      if (answer.main === klass && !this.mains.includes(klass)) { this.mains.push(klass); this.count(24, this.mains.length, `第二次换编见效，这次针对的是${KLASSES[klass].name.zh}`, `a second change of squads paid off, this time against ${KLASSES[klass].name.en.toLowerCase()} troops`) }
    }
    if (answer.sky && IS_AIR[type]) this.count(33, ++this.downed, `第五名飞行敌人${name.zh}被击落`, `the fifth flier was brought down: ${a(name.en)}`)
  }
  override mended(i: number, amount: number, how: Mending, by: number) {
    if (!this.on || !(amount > 0)) return
    const { battle } = this, { crowd } = battle, { name, race } = UNITS[crowd.type[i]]
    if (crowd.side[i] !== 0) return
    if (how === 'tactic') this.salve = battle.deed
    else if (how === 'nano') {
      this.earn(46, `纳米云治好了${name.zh}的一些伤`, `the nano cloud gave ${a(name.en)} some of its health back`)
      if (this.open[48] && battle.contest.sites.some(site => site.def.id === 'nano' && this.mine[site.index])) this.gain('nano')
    } else if (how === 'medic') {
      const id = crowd.idOf(i)
      if (this.open[52] && by >= 0 && !this.patients.includes(id)) { this.patients.push(id); this.count(52, this.patients.length, `医疗机兵治疗了第五名伤员，一名${name.zh}`, `a medic mech treated the fifth of the wounded, ${a(name.en)}`) }
    } else if (how === 'reap' && race === 'dark') this.earn(70, `「拆解」修好了${name.zh}的一些伤`, `Dismantling mended ${a(name.en)}`)
  }
  override revived(i: number, _by: number) { if (this.on) { this.last[i] = 2; this.flight[i] = 0; this.cracked[i] = NEVER; this.backAt[i] = this.battle.time } }
  override turned(i: number, from: Side, side: Side, by: number, back: boolean) {
    if (!this.on) return
    this.last[i] = 2; this.flight[i] = 0; this.cracked[i] = NEVER
    if (this.open[66] && !back && from === 1 && side === 0 && by >= 0 && this.battle.crowd.type[by] === HACKER) { const { name } = UNITS[this.battle.crowd.type[i]]; this.earn(66, `骇入机让一名${name.zh}转到我方`, `a hijacker brought ${a(name.en)} over`) }
  }
  override frozen(j: number, by: number, _seconds: number) {
    if (!this.on || !this.open[68] || by < 0) return
    const { crowd } = this.battle, { name } = UNITS[crowd.type[j]]
    if (crowd.side[j] === 1 && IS_GIANT[crowd.type[j]] && crowd.type[by] === STASIS && crowd.side[by] === 0) this.earn(68, `静滞机定住了${name.zh}`, `a stasis engine held ${a(name.en)} fast`)
  }
  override revealed(j: number, side: Side) { if (this.on && side === 0 && this.open[27]) { const { name } = UNITS[this.battle.crowd.type[j]]; this.earn(27, `扫描照出一名隐身的${name.zh}`, `a sweep lit up a cloaked ${low(name.en)}`) } }
  override skill(i: number, rank: number) { if (this.drilled && rank > 0) this.trick(i) }
  /** Somebody uses what he has been drilled in. If he was here before the drill was over, he has learned it on the field. */
  private trick(i: number) {
    const { battle, ledger } = this, { crowd } = battle
    if (!this.drilled || i < 0 || crowd.side[i] !== 0) return
    const type = crowd.type[i], rank = battle.drillOf(0, type)
    if (this.drilledAt[type] < 0 || ledger.since[i] >= this.drilledAt[type]) return
    const { name, skill } = UNITS[type]
    this.earn(83, `早就在场的${name.zh}用出了 ${rank} 级的「${skill.name.zh}」`, `${a(name.en)} that had been on the field before the drill used ${skill.name.en} at rank ${rank}`)
    this.drilled = false
  }
  override ran(i: number, j: number, count: number) {
    if (!this.on || !this.open[71]) return
    const { crowd } = this.battle
    if (crowd.type[i] !== ROLLER || crowd.side[i] !== 0) return
    let met = this.runs.get(i)
    if (count === 1 || !met) this.runs.set(i, met = [])
    const id = crowd.idOf(j)
    if (crowd.side[j] !== 1 || met.includes(id)) return
    met.push(id)
    this.count(71, met.length, `滚石一轮碰到了 ${met.length} 名敌人`, `a rolling boulder hit ${met.length} enemies in one run`)
  }
  /** The pillars strike a moment later and lift whoever stands and survives. Whether they have shows at the end of the step. */
  override caged(i: number, foe: number) {
    if (!this.on || !this.open[72]) return
    const { crowd } = this.battle, type = crowd.type[foe]
    if (crowd.type[i] === RAISER && crowd.side[i] === 0 && crowd.side[foe] === 1 && crowd.act[foe] === STAND && (IS_GIANT[type] || IS_WHEELED[type] || UNITS[type].klass === 'armour')) this.lifted.push(crowd.idOf(foe))
  }
  override absorbed(dome: Dome, amount: number) {
    if (!this.on || dome.side !== 0 || !(amount > 0) || !this.domes.length || !this.domes.includes(dome.id)) return
    this.show(-dome.id)
    if (!this.open[54]) return
    this.count(54, ++this.stopped, '应急穹顶挡下了第三次来袭', 'emergency domes stopped the third attack')
    if (!this.open[54]) return
    // Deadly only if somebody below would have died of it even from the weapon that wears domes down most of all.
    const { crowd } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 0 && crowd.hp[i] + crowd.halo[i] <= amount / HEAVY && (crowd.x[i] - dome.x) ** 2 + (crowd.y[i] - dome.y) ** 2 < dome.r * dome.r) {
      const { name } = UNITS[crowd.type[i]]
      return this.earn(54, `应急穹顶挡下一次足以打倒${name.zh}的攻击`, `an emergency dome stopped a blow that would have felled ${a(name.en)}`)
    }
  }
  override gift(side: Side, what: string) { if (this.on && side === 0 && what === 'clutch') this.count(56, ++this.clutches, '「不灭」第二次触发', 'Undying came into its own for the second time') }

  // ---------------------------------------------------------------- buildings and orders
  override raised(s: Struct) {
    if (!this.on || s.side !== 0) return
    if (s.kind === 'core') this.count(85, s.level, '核心升到六级', 'the core reached level 6')
    else if (s.def?.crews && s.level === MAX_LEVEL) this.fours.push(s.id)
  }
  override razed(s: Struct, by: number) { if (this.on && s.side === 0 && by === 1 && s.def?.role === 'radar') this.dark = true }
  override struck(s: Struct, _amount: number, by: number, type: number) { if (type >= 0 && by === 1 && s.kind === 'core' && s.side === 0) this.bitten[type] = this.battle.time }
  override learned(s: Struct, id: string) {
    if (!this.on || s.side !== 0) return
    const { drill, radar } = researchById.get(id)!, { ticks, time } = this.battle
    if (radar) { this.studies |= STUDY[radar]; if (radar === 'sweep') this.sweepAt = ticks }
    if (!drill) return
    const type = kind(drill.unit), { name, skill } = UNITS[type]
    this.drilledAt[type] = time; this.drilled = !!this.open[83]
    this.earn(81, `${name.zh}练成「${skill.name.zh}」${drill.rank} 级`, `the ${low(name.en)} reached rank ${drill.rank} of ${skill.name.en}`)
    this.count(82, drill.rank, `${name.zh}的「${skill.name.zh}」练到三级`, `the ${low(name.en)} reached rank 3 of ${skill.name.en}`)
    if (drill.rank === 3) this.count(84, ++this.tops, `第二种兵${name.zh}也练到了三级`, `a second kind of unit, the ${low(name.en)}, reached rank 3`)
  }
  override scanned(s: Struct, side: Side) {
    if (!this.on || side !== 0) return
    const { battle } = this, { sides: [{ report, quarry, sees }], ticks } = battle
    if (report && report.heads > 0) this.earn(21, `雷达报告了 ${report.heads} 名敌军`, `the radar reported ${report.heads} enem${report.heads > 1 ? 'ies' : 'y'}`, report.heads)
    if (this.dark) this.earn(31, '重建的雷达扫完了一圈', 'the rebuilt radar completed a sweep')
    // A round counts as a fast one only if it was one from its first second on.
    this.quick = this.scanBy === s.id && this.sweepAt >= 0 && this.scanAt >= this.sweepAt && ticks - this.scanAt <= 7.5 * SECOND ? this.quick + 1 : 0
    if (this.quick > 1) this.earn(26, '连续两圈都在七秒左右扫完', 'two rounds in a row took about seven seconds each')
    this.scanAt = ticks; this.scanBy = s.id; this.note()
    if (quarry && sees.has('mark')) this.earn(28, `锁定敌军主力：${KLASSES[quarry].name.zh}`, `the enemy’s main force was marked: ${KLASSES[quarry].name.en}`)
    if (this.studies === 7) this.earn(30, '三项雷达研究都完成以后，又扫完一圈', 'one more sweep with all three radar studies done')
    if (this.open[25] && sees.has('forecast')) this.forecast = battle.structs.filter(o => o.side === 1 && o.alive && o.def?.crews).map(o => {
      const crew = o.retool?.crew ?? o.crew
      return this.forecast.find(old => old.s === o.id && old.crew === crew && old.batch === o.batch) ?? { s: o.id, crew, batch: o.batch, t: ticks }
    })
  }
  override retooled(s: Struct, _before: number) {
    if (!this.on || s.side !== 0 || !this.open[25] || !this.forecast.length) return
    const { battle, ledger } = this, answer = ledger.answers.findLast(o => o.s === s.id && o.ready === battle.ticks), crew = s.def!.crews![s.crew]
    if (!answer) return
    for (const seen of this.forecast) {
      const camp = battle.structById(seen.s)
      if (seen.t > answer.asked || !camp?.alive || camp.batch !== seen.batch || (camp.retool?.crew ?? camp.crew) !== seen.crew) continue
      const theirs = camp.def!.crews![seen.crew]
      if (theirs.troops.some(foe => crew.troops.some(mine => beats(kind(mine.unit), kind(foe.unit))))) return this.earn(25, `敌方「${theirs.name.zh}」还没出发，「${crew.name.zh}」已经换好`, `your ${low(crew.name.en)} stood ready before the enemy’s ${low(theirs.name.en)} had marched`)
    }
  }
  override cast(side: Side, id: string, _x: number, _y: number, deed: number) {
    if (!this.on || side !== 0) return
    const { effect } = tacticById.get(id)!, entry = { id, own: isOwn(this.ledger.hand) }
    if (effect === 'bastion') { const { domes } = this.battle.fields, { id: dome } = domes[domes.length - 1]; this.domes.push(dome); this.casts.set(-dome, entry); return }
    this.casts.set(deed, entry)
    if (effect === 'frenzy') this.raging = deed
    else if (effect === 'mend' && this.salve === deed) this.show(deed)
  }
  /** A tactic has done what it is for. */
  private show(key: number) {
    const cast = this.casts.get(key)
    if (!cast) return
    this.casts.delete(key)
    this.gather('tactics', cast.id)
    if (cast.own) this.ownCast = true
  }
  override omen(id: string) { if (this.on && !this.skies.includes(id)) this.skies.push(id) }

  // ---------------------------------------------------------------- places
  /** A place has given something. What the player has not won himself does not count. */
  private gain(id: string) {
    if (!this.open[48] || this.gains.includes(id)) return
    this.gains.push(id)
    const names = this.gains.map(placeName)
    this.count(48, names.length, `${names[0].zh}和${names[names.length - 1].zh}都派上了用场`, `both the ${low(names[0].en)} and the ${low(names[names.length - 1].en)} did something for you`)
    this.reckon()
  }
  /** Which places that have been won could still help for the first time. */
  private reckon() {
    this.hopes = 0
    if (this.open[48]) for (const site of this.battle.contest.sites) if (this.mine[site.index] && !this.gains.includes(site.def.id)) this.hopes |= HELP[site.def.id] ?? 0
  }
  override captured(site: Site, before: Owner) {
    if (!this.on) return
    this.hear()
    const { index, def, owner } = site, { ticks } = this.battle, name = placeName(def.id), lost = this.lostAt[index]
    if (owner !== 0) { if (before === 0) this.lostAt[index] = ticks; this.mine[index] = this.fresh[index] = 0; this.reckon(); return }
    this.mine[index] = 1; this.heldAt[index] = ticks; this.fresh[index] = Number(site.level === 1)
    if (!this.start[index]) this.earn(40, `打下${name.zh}`, `the ${low(name.en)} was captured`)
    this.count(41, this.mine.reduce((sum, n) => sum + n, 0), '同时握有三处自己打下的资源点', 'three captured places were held at once')
    if (lost >= 0 && this.sent(site, lost)) this.earn(42, `夺回了${name.zh}`, `the ${low(name.en)} was taken back`)
    if (this.sent(site, 0)) { this.gather('places', def.id); this.ownPlace = true }
    this.huntAt[index] = -1
    this.reckon()
  }
  /** Whether those who have just taken a place had been sent there by the player himself, not before that step. An expedition belongs to whoever has called it up, or has made it bigger while it was gathering. */
  private sent({ index }: Site, since: number) {
    const { contest } = this.battle, called = this.sentAt[index], hunt = this.huntAt[index]
    return called >= since && contest.raids.some(raid => raid.side === 0 && raid.site === index && raid.marching && called >= Math.round(raid.opened * SECOND)) || hunt >= since && contest.hunts[0].includes(index)
  }
  override fortified(site: Site) {
    if (!this.on || site.owner !== 0 || !this.fresh[site.index] || site.level !== 4) return
    const name = placeName(site.def.id)
    this.earn(44, `${name.zh}修到四级`, `the ${low(name.en)} was built up to level 4`)
  }

  // ---------------------------------------------------------------- once a step, and once at the end
  step() {
    if (!this.on || this.closed) return
    const { battle } = this, { crowd, ticks } = battle
    if (!this.begun) { this.begun = true; for (const site of battle.contest.sites) if (site.owner === 0 && !this.mine[site.index]) this.start[site.index] = 1 }
    if (this.heard < this.given.length) this.hear()
    this.note()
    if (this.lifted.length) {
      for (const id of this.lifted) { const i = this.ledger.slot(id); if (i >= 0 && crowd.alive[i] === LIVING && crowd.act[i] === STUN) { const { name } = UNITS[crowd.type[i]]; this.earn(72, `唤岩师的石柱抬起了${name.zh}`, `the pillars of a stone caller lifted ${a(name.en)}`) } }
      this.lifted = []
    }
    while (this.vigils.length && ticks >= this.vigils[0].till) {
      const i = this.ledger.slot(this.vigils.shift()!.id)
      if (i >= 0 && crowd.alive[i] === LIVING && crowd.side[i] === 0) this.earn(69, '影刃击败后排的远程兵，五秒后还活着', 'a shade had defeated somebody of the back row and was still alive five seconds later')
    }
    if (ticks % SECOND === 0) this.look()
    if (battle.winner !== null) this.close()
  }
  /** Whom the radar has marked. The count begins anew with every new mark, and ends when it is gone. */
  private note() { const { quarry } = this.battle.sides[0]; if (quarry !== this.marked) { this.marked = quarry; this.called = 0 } }
  /** What shows only over time. */
  private look() {
    const { battle, hopes } = this, { contest, ticks, time, sky, sides: [own] } = battle
    for (const site of contest.sites) if (site.owner === 0) {
      const held = ticks - this.heldAt[site.index]
      // Raiders have been here since we hold it, they are gone, and it is still ours.
      if (this.open[43] && held >= WATCH && site.hotAt * SECOND > this.heldAt[site.index] + 1 && time - site.hotAt > QUIET) { const name = placeName(site.def.id); this.earn(43, `${name.zh}守满两分钟，还击退过一次争夺`, `the ${low(name.en)} had been held for two minutes, and an attack on it beaten off`) }
      if (!(hopes & (ORE | WELL)) || !this.mine[site.index] || held < SETTLED) continue
      if (site.def.id === 'ore') this.gain('ore')
      else if (site.def.id === 'well' && own.tactics.some(tactic => tactic.charge < 1)) this.gain('well')
    }
    // Some skies are there from the first second, some come in gusts, and a dying star has to break out first.
    const def = sky.def
    if (def && !this.skies.includes(def.id) && (def.id === 'nova' ? time >= sky.storm : !skyById.get(def.id)?.beat)) this.skies.push(def.id)
  }
  /** Reads the orders that have been given since the last time. */
  private hear() {
    for (; this.heard < this.given.length; this.heard++) {
      const { t: at, by, o } = this.given[this.heard]
      if (o.k === 'send') { if (isOwn(by)) this.sentAt[o.site] = at }
      // The same order sends the dedicated camps out and calls them back.
      else if (o.k === 'hunt') this.huntAt[o.site] = isOwn(by) && this.battle.contest.hunts[0].includes(o.site) ? at : -1
      else if (o.k === 'duty') {
        const { base, sites, tactics, crews } = o.duties
        if (base || sites || tactics || crews) this.aided = true
        if (this.lent && !crews && this.takenAt < 0) this.takenAt = at
        this.lent = crews
      }
    }
  }
  /** Once it is decided. May be called again. */
  close() {
    const { battle, ledger, plan } = this, { winner, sides: [own] } = battle
    if (!this.on || this.closed || winner === null) return
    this.hear(); this.look()
    this.closed = true
    if (winner !== 0) return
    const { race: { id: race }, core, stats } = own, share = core.hp / core.max, right = ledger.answers.filter(o => o.before >= 0 && isOwn(o.by) && o.right > 0)
    if (ledger.ending === 'hold') {
      this.gather('gates', race)
      this.earn(36, '星门充满，十二段灯全部亮起', 'the gate was charged and all twelve lamps were lit')
      if (!stats.ruined) this.earn(37, '星门充满，建筑一座没少', 'the gate was charged and not a single building had been lost')
      if (share > 0 && share <= .2) this.earn(38, `星门充满，核心还剩 ${Math.max(1, Math.floor(share * 100))}%`, `the gate was charged with ${Math.max(1, Math.floor(share * 100))}% of the core left`)
    }
    if (this.takenAt >= 0 && right.some(o => o.asked >= this.takenAt)) this.earn(34, '从副官手里接过换编，亲自换对，并赢下这一局', 'you had taken the choice of squads back, made a right change and won')
    if (plan.purpose === 'task') {
      if (plan.task! > LESSONS && !this.aided) { const { name } = taskOf(plan.task!); this.earn(88, `「${name.zh}」全程亲自指挥，获胜`, `“${name.en}” was won without any help from the aide`) }
      for (const id of this.skies) this.gather('skies', id)
    }
    if (ledger.ending === 'core' && ledger.lowest[0] < .3) this.earn(89, `核心最低只剩 ${Math.max(1, Math.floor(ledger.lowest[0] * 100))}%，还是攻下了敌方核心`, `the enemy core fell after your own had been down to ${Math.max(1, Math.floor(ledger.lowest[0] * 100))}%`)
    if (right.length && this.ownCast && this.ownPlace) this.earn(90, '亲自换对兵、放中战术、打下资源点，并取胜', 'a right change, a tactic that landed and a captured place, all by your own orders, and the battle won')
  }
}
