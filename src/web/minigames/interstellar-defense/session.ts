// A battle with everything that belongs to it: who leads, who helps, what the task asks for, who keeps the books, and every order that has
// been given. The screen, the replays, the tests and the front page all run battles through this one door, so all of them run the same.
import { Commander, type Duties } from './commander'
import { Endless } from './endless'
import { Battle, type Outcome } from './engine'
import { Deeds } from './honours/deeds'
import { Ledger } from './ledger'
import { prepareLesson } from './lessons'
import { getLevel, LESSONS, LEVEL_COUNT, WHOLE } from './levels'
import type { Mission } from './missions/kit'
import type { Given, Hand, Order } from './orders'
import { doctrineById, type Lead, type Plan } from './plan'
import { Radio } from './radio'
import { SCRIPTS } from './story'
import { missionOf } from './tasks'
import type { Side } from './types'
import { Relay } from './witness'

export const CHEST = 99999
const NOTHING: Duties = { base: false, sites: false, tactics: false, crews: false }
/** Tells one battle from all others, also on another device. */
export const ticket = () => Date.now().toString(36) + '-' + Math.floor(Math.random() * 2 ** 40).toString(36)
/** How a battle ended for the player. */
export interface End { won: boolean; /** `core`, `hold`, `burnt`, or a word of the mission. */ why: string; stars: number; /** The second and the third star, each on its own. */ core: boolean; third: boolean; seconds: number }

export class Session {
  static readonly fixed = ['plan', 'id', 'span']
  readonly battle: Battle
  readonly leads: readonly Commander[]
  readonly aide: Commander
  readonly ledger: Ledger
  readonly deeds: Deeds
  readonly radio: Radio
  readonly mission: Mission | null
  /** Every order that has been carried out, for replays. */
  given: Given[] = []
  /** Whether the chest behind the core has been opened, and whether anything has ever been handed over to the aide. */
  chest = false; helped = false
  /** Which part of the list of effects the aide has made in the last step, for whoever turns them into sounds. */
  span: [from: number, till: number] = [0, 0]

  constructor(readonly plan: Plan, readonly id = ticket()) {
    const { config, battleSeed, task, purpose } = plan, battle = this.battle = new Battle(config, battleSeed), lead = ({ side, wit, doctrine, fond, seed, duties }: Lead) => new Commander(battle, side, { wit, doctrine: doctrineById(doctrine), fond, seed, ...duties && { duties: { ...duties } } })
    if (task && task <= LESSONS) prepareLesson(task, battle, 0)
    // The aide has always been there before the enemy's general, and neither of them does anything before the first step.
    this.aide = new Commander(battle, 0, { wit: plan.aide.wit, seed: plan.aide.seed, doctrine: doctrineById(plan.aide.doctrine), duties: { ...plan.aide.duties ?? NOTHING } })
    this.leads = plan.leads.map(lead)
    this.ledger = new Ledger(battle); this.radio = new Radio(battle, this.ledger, purpose === 'task' || purpose === 'drill' ? SCRIPTS.get(task ?? 0) : undefined); this.deeds = new Deeds(battle, this.ledger, plan, this.given)
    const run = { battle, ledger: this.ledger, radio: this.radio }
    this.mission = task && task > LEVEL_COUNT ? missionOf(task).make(run) : plan.endless ? new Endless(run, plan.endless) : null
    this.mission?.open()
    const relay = new Relay()
    relay.ears = [this.ledger, ...this.mission ? [this.mission] : [], this.deeds, this.radio]
    battle.witness = relay
    this.helped = this.aided
  }
  /** Whether the aide looks after anything right now. */
  get aided() { const { base, sites, tactics, crews } = this.aide.duties; return base || sites || tactics || crews }
  get over() { return this.battle.winner !== null }

  /** One order, carried out at once, also while the battle rests. Only those that have been carried out are kept. */
  give(o: Order, by: Hand = 'player'): Outcome {
    this.ledger.hand = by
    const outcome = this.carry(o)
    this.ledger.hand = 'mission'
    if (!outcome) this.given.push({ t: this.battle.ticks, by, o })
    return outcome
  }
  private carry(o: Order): Outcome {
    const { battle } = this, { contest } = battle
    if (battle.winner !== null) return 'over'
    // Everything below works for the first side only: a number from the other side is nobody's.
    const own = 's' in o ? battle.structById(o.s) : undefined
    if ('s' in o && own?.side !== 0) return 'unknown'
    switch (o.k) {
      case 'build': return battle.build(0, o.id, o.x, o.y, o.crew ?? 0)
      case 'upgrade': return battle.upgrade(own!)
      case 'sell': return battle.sell(own!)
      case 'dedicate': return battle.dedicate(own!, o.on)
      case 'retool': return battle.retool(own!, o.crew)
      case 'research': return battle.research(own!, o.id)
      case 'cast': return battle.cast(0, o.id, o.x, o.y)
      case 'send': return contest.send(0, o.site, o.force)
      case 'launch': case 'recall': { const raid = contest.raids.find(raid => raid.id === o.raid && raid.side === 0); return raid ? contest[o.k](raid) : 'unknown' }
      case 'hunt': return contest.hunt(0, o.site)
      case 'fortify': return contest.fortify(0, o.site)
      case 'keep': return contest.setKeep(0, o.site, o.on)
      case 'duty': Object.assign(this.aide.duties, o.duties); this.helped ||= this.aided; return null
      case 'chest': battle.chest(0, CHEST); this.chest = true; return null
      case 'mission': return this.mission ? this.mission.act(o.act, o.a, o.b) : 'unknown'
    }
  }

  /** One step of everything. */
  step() {
    const { battle, ledger } = this
    if (battle.winner !== null) return
    for (const lead of this.leads) { ledger.hand = lead.side ? 'enemy' : 'aide'; lead.update() }
    this.span[0] = battle.fx.length
    if (this.aided) { ledger.hand = 'aide'; this.aide.update() }
    this.span[1] = battle.fx.length
    ledger.hand = 'mission'
    this.mission?.before()
    battle.step()
    ledger.step(); this.mission?.step(); this.deeds.step(); this.radio.step()
  }

  /** How it stands, once it is decided. */
  end(): End | null {
    const { battle, plan: { task }, mission, ledger } = this, [own] = battle.sides
    if (battle.winner === null) return null
    const won = battle.winner === 0, core = own.core.hp >= own.core.max * WHOLE, spec = task && task <= LEVEL_COUNT ? getLevel(task) : null
    // Whoever holds a gate is not in a hurry; there the buildings that still stand count.
    const third = spec ? spec.config.hold ? own.stats.ruined <= spec.par : battle.time <= spec.par : !!mission?.third
    return { won, why: mission?.why || (ledger.ending ?? 'core'), stars: won ? 1 + Number(core) + Number(third) : 0, core: won && core, third: won && third, seconds: battle.time }
  }
  /** Whether what happens here counts for stars, records and achievements. */
  get counts() { const { purpose, trial } = this.plan; return !trial && (purpose === 'task' || purpose === 'free' || purpose === 'endless') }
}
export type { Side }
