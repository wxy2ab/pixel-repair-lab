// The five difficulties of a free battle, and the stand-ins for the checks: a first-time player, one with some practice, and
// somebody who only puts up camps.
import { FORCES } from './contest'
import type { Battle } from './engine'
import { advise, favours, firstCrew } from './radar'
import { t, type BuildDef, type Role, type Side } from './types'

export interface Band { id: string; name: ReturnType<typeof t>; tip: ReturnType<typeof t>; wit: number; eco: number; gold: number }
/** How sharp the opponent is, how rich, and what it starts with. */
export const BANDS: readonly Band[] = [
  { id: 'cadet', name: t('见习', 'Cadet'), tip: t('慢吞吞的，你停下来看说明它也等，不会换兵来克你', 'Slow, waits while you look around, never answers your troops'), wit: 0, eco: .7, gold: 220 },
  { id: 'soldier', name: t('老兵', 'Soldier'), tip: t('会升级，隔一阵子会换兵来克你', 'Upgrades, and now and then answers your troops'), wit: .4, eco: .62, gold: 220 },
  { id: 'captain', name: t('舰长', 'Captain'), tip: t('盯着你的兵种换编制，资源点抢得勤', 'Watches your troops, answers them and fights for every place'), wit: .6, eco: .7, gold: 280 },
  { id: 'admiral', name: t('统帅', 'Admiral'), tip: t('你一换兵，它跟着就换', 'Whatever you change, it changes right after you'), wit: 1, eco: .88, gold: 320 },
  { id: 'legend', name: t('传说', 'Legend'), tip: t('统帅的脑子，加上更厚的家底', 'An admiral with deeper pockets'), wit: 1, eco: 1, gold: 350 },
]
export const STARTING_GOLD = 320

const PLAN: readonly Role[] = ['line', 'assault', 'line', 'rapid', 'vehicles', 'assault', 'wings', 'line']
/** A new camp gets the squad the game proposes, as it does for everybody. */
const putUp = (battle: Battle, side: Side, def: BuildDef) => battle.build(side, def.id, undefined, undefined, firstCrew(battle, side, def))
/** Somebody who is here for the first time: eight seconds between two orders, and a minute of reading. */
export const FIRST_TIME = { every: 8, reads: 60 }
/** Somebody who has played a dozen battles: does what the radar says and uses tactics as they come up. */
export const PRACTISED = { heeds: 3, casts: true }
/** One order every three seconds: builds from a short list, raises whatever is lowest, now and then sends troops to the closest place. No research, and tactics only if he `casts` them. */
export class Novice {
  private next = 1
  private raid = 45
  private built = 0
  private listened = 0
  private read = false
  private raised = 0
  /** `lazy` never looks at the places at all. `heeds` puts up a radar once so many camps stand, and does what it says, one thing at a time.
   * `every` is the time between two orders, `reads` how long he only looks around after the third building he has put up. */
  constructor(private readonly battle: Battle, private readonly side: Side, private readonly habits: { lazy?: boolean; heeds?: number; every?: number; reads?: number; casts?: boolean } = {}) {}
  update() {
    const { battle, side, habits } = this, { contest } = battle, own = battle.sides[side]
    if (battle.winner !== null || battle.time < this.next) return
    this.next = battle.time + (habits.every ?? 3)
    if (habits.reads && !this.read && this.raised > 2) { this.read = true; this.next = battle.time + habits.reads; return }
    // A tactic is an order like any other, and only worth it while the armies are at each other.
    if (habits.casts && own.count > 25 && own.tactics.some(({ def, charge }) => charge >= 1 && !battle.cast(side, def.id))) return
    if (habits.heeds && !battle.lacks('radar') && !battle.lacks('crews')) {
      const radar = own.race.builds.find(def => def.role === 'radar')!, { report } = own
      if (!battle.count(side, radar)) { if (battle.structs.filter(s => s.side === side && s.def?.crews).length >= habits.heeds && !battle.build(side, radar.id)) return }
      else if (report && report.power > 20 && battle.time > this.listened + 15) {
        const [advice] = advise(battle, side, report.mix).filter(({ k, def }) => k === 'crew' || own.gold >= battle.buildPrice(side, def))
        if (advice) { this.listened = battle.time; const s = battle.structById(advice.struct); if (!(advice.k === 'crew' ? s ? battle.retool(s, advice.crew) : 'unknown' : battle.build(side, advice.def.id, undefined, undefined, Math.max(0, advice.crew)))) return }
      }
    }
    if (!habits.lazy && battle.time > this.raid && !contest.raids.some(raid => raid.side === side)) {
      const near = contest.sites.filter(site => site.owner !== side).sort((a, b) => battle.field.far(side, a.index) - battle.field.far(side, b.index))[0]
      if (near) { this.raid = battle.time + 25; contest.send(side, near.index, near.dear > 1 || near.owner < 2 ? FORCES[2] : FORCES[1]); return }
    }
    const plan = PLAN.map(role => own.race.builds.find(def => def.role === role)!), mine = battle.structs.filter(s => s.side === side && s.def), low = mine.filter(s => battle.upgradePrice(s) !== null).sort((a, b) => a.level - b.level)[0]
    // Three camps first, then one new building for every two upgrades. Whatever the menu says is good against the enemy comes first.
    if (mine.length < 3 || this.built % 3 === 0) {
      const next = plan[mine.length % plan.length], told = own.race.builds.find(def => def.crews && !battle.unlocked(side, def.id) && !battle.count(side, def) && favours(battle, side, def))
      const why = putUp(battle, side, told ?? (battle.unlocked(side, next.id) ? plan[0] : next))
      if (why !== 'gold') this.built++
      if (!why) this.raised++
      return
    }
    const why = low ? battle.upgrade(low) : 'core'
    if (!why || why === 'core' && !battle.upgrade(own.core)) this.built++
  }
}
/** Puts up the cheapest camp there is, again and again, and does nothing else. That beats a poor and slow opponent every other time, where
 * somebody who upgrades wins nineteen times out of twenty, and nobody who has as many crystals. */
export class Masher {
  private next = 1
  constructor(private readonly battle: Battle, private readonly side: Side) {}
  update() {
    const { battle, side } = this
    if (battle.winner !== null || battle.time < this.next) return
    this.next = battle.time + 2
    const [camp] = battle.sides[side].race.builds.filter((def: BuildDef) => def.crews && !battle.unlocked(side, def.id)).sort((a, b) => battle.buildPrice(side, a) - battle.buildPrice(side, b))
    if (camp) putUp(battle, side, camp)
  }
}
