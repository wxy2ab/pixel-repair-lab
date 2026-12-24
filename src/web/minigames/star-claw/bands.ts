// The five difficulties of a free battle, and two stand-ins for the checks: a first-time player, and somebody who only puts up camps.
import { FORCES } from './contest'
import type { Battle } from './engine'
import { t, type BuildDef, type Side } from './types'

export interface Band { id: string; name: ReturnType<typeof t>; tip: ReturnType<typeof t>; wit: number; eco: number; gold: number }
/** How sharp the opponent is, how rich, and what it starts with. */
export const BANDS: readonly Band[] = [
  { id: 'cadet', name: t('见习', 'Cadet'), tip: t('慢吞吞的对手，放心看几千兵对射', 'A slow opponent; lean back and watch the fireworks'), wit: 0, eco: .66, gold: 220 },
  { id: 'soldier', name: t('老兵', 'Soldier'), tip: t('会升级，偶尔来抢资源点', 'Upgrades, and comes for a place now and then'), wit: .4, eco: .6, gold: 220 },
  { id: 'captain', name: t('舰长', 'Captain'), tip: t('会针对你的兵种，资源点抢得勤', 'Answers your army and fights for every place'), wit: .6, eco: .74, gold: 280 },
  { id: 'admiral', name: t('统帅', 'Admiral'), tip: t('一步不错，寸土必争', 'Hardly makes a mistake and never lets go'), wit: 1, eco: .95, gold: 320 },
  { id: 'legend', name: t('传说', 'Legend'), tip: t('统帅的脑子，加上更厚的家底', 'An admiral with deeper pockets'), wit: 1, eco: 1.05, gold: 350 },
]
export const STARTING_GOLD = 320

const PLAN: readonly BuildDef['role'][] = ['infantry', 'veterans', 'infantry', 'rapid', 'vehicles', 'veterans', 'wings', 'infantry']
/** One order every three seconds: builds from a short list, raises whatever is lowest, now and then sends troops to the closest place. No research, no tactics. */
export class Novice {
  private next = 1
  private raid = 45
  private built = 0
  /** `lazy` never looks at the places at all. */
  constructor(private readonly battle: Battle, private readonly side: Side, private readonly lazy = false) {}
  update() {
    const { battle, side } = this, { contest } = battle, own = battle.sides[side]
    if (battle.winner !== null || battle.time < this.next) return
    this.next = battle.time + 3
    if (!this.lazy && battle.time > this.raid && !contest.raids.some(raid => raid.side === side)) {
      const near = contest.sites.filter(site => site.owner !== side).sort((a, b) => battle.field.far(side, a.index) - battle.field.far(side, b.index))[0]
      if (near) { this.raid = battle.time + 25; contest.send(side, near.index, near.dear > 1 || near.owner < 2 ? FORCES[2] : FORCES[1]); return }
    }
    const plan = PLAN.map(role => own.race.builds.find(def => def.role === role)!.id), mine = battle.structs.filter(s => s.side === side && s.def), low = mine.filter(s => battle.upgradePrice(s) !== null).sort((a, b) => a.level - b.level)[0]
    // Three camps first, then one new building for every two upgrades.
    if (mine.length < 3 || this.built % 3 === 0) {
      const id = plan[mine.length % plan.length], why = battle.build(side, battle.unlocked(side, id) ? plan[0] : id)
      if (why !== 'gold') this.built++
      return
    }
    const why = low ? battle.upgrade(low) : 'core'
    if (!why || why === 'core' && !battle.upgrade(own.core)) this.built++
  }
}
/** Puts up the cheapest camp there is, again and again, and does nothing else. No difficulty may let that win: upgrades have to pay more. */
export class Masher {
  private next = 1
  constructor(private readonly battle: Battle, private readonly side: Side) {}
  update() {
    const { battle, side } = this
    if (battle.winner !== null || battle.time < this.next) return
    this.next = battle.time + 2
    const [camp] = battle.sides[side].race.builds.filter(def => def.troops && !battle.unlocked(side, def.id)).sort((a, b) => battle.buildPrice(side, a) - battle.buildPrice(side, b))
    if (camp) battle.build(side, camp.id)
  }
}
