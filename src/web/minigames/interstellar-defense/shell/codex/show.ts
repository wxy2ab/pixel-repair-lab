// Lets the small battles of `acts.ts` be fought: by the rules of the game, on an open stretch of a real field, with nobody giving orders and
// nothing written down. It runs without a screen; `booth.ts` draws it, and the tests run it alone.
import { IS_AIR, unitById, unitIndex } from '../../content'
import { DOWN, FALLEN, FLY, LIVING, SHIELD, STAND, STUN, type Crowd } from '../../crowd'
import type { Battle } from '../../engine'
import type { Plan } from '../../plan'
import { Session } from '../../session'
import { t, type RaceId, type Side, type Text, type Weapon } from '../../types'
import { hyp } from '../../vec'
import { BURSTING, Relay, SPIKES, Witness, type Coming, type Mending } from '../../witness'
import type { Dome } from '../../fields'
import { ACTS, actOf, type Act, type Fact, type Troop } from './acts'

export type How = 'blow' | 'trick'
/** The middle of the stage on the field, and the way the first side looks. Nothing stands within twelve metres to either side of it. */
const FIELD = { map: 'crater', layout: 0 }, AT = [70.3, 20.9] as const, WAY = [.9983, -.0581] as const
const NEVER = 1e9
/** What the soldier himself has brought about, read from the facts of the battle. */
export class Tally extends Witness {
  readonly facts: Record<Fact, number> = { hits: 0, met: 0, row: 0, thrown: 0, felled: 0, tricks: 0, blocked: 0, returned: 0, turned: 0, frozen: 0, raised: 0, healed: 0, caged: 0, kept: 0, brood: 0, split: 0, burst: 0, burnt: 0, pinned: 0, spiked: 0, hole: 0, cloud: 0, pillars: 0 }
  /** Himself, his likes beside him, and whoever has come out of them. */
  readonly mine = new Set<number>()
  private readonly met = new Set<number>(); private readonly flung = new Set<number>(); private readonly stunned = new Set<number>()
  /** Whom he has hit within the last moments. */
  private lately: { at: number; j: number }[] = []
  constructor(private readonly battle: Battle) { super() }
  private foe(j: number) { return this.battle.crowd.side[j] === 1 }
  override hurt(j: number, by: number, side: number, _weapon: Weapon | null, met: number, flesh: number, halo: number, guard: number) {
    const { facts, battle: { time, cause } } = this
    if (side === 1 && this.mine.has(j) && met === SHIELD && guard > 0) facts.blocked++
    if (side !== 0 || !this.mine.has(by) || !(flesh + halo + guard > 0)) return
    facts.hits++; this.met.add(j); facts.met = this.met.size
    if (cause === SPIKES) facts.spiked++
    this.lately = [...this.lately.filter(o => o.at > time - .9 && o.j !== j), { at: time, j }]; facts.row = Math.max(facts.row, this.lately.length)
  }
  override worn(j: number, side: number, amount: number) { if (side === 0 && this.foe(j)) this.facts.burnt += amount }
  override thrown(j: number) { if (this.foe(j)) { this.flung.add(j); this.facts.thrown = this.flung.size } }
  override fell(i: number) { if (this.foe(i)) this.facts.felled++ }
  override mended(_i: number, amount: number, how: Mending, by: number) { if ((how === 'medic' || how === 'wave') && this.mine.has(by)) this.facts.healed += amount }
  override revived(_i: number, by: number) { if (this.mine.has(by)) this.facts.raised++ }
  override turned(_i: number, _from: Side, side: Side, _by: number, back: boolean) { if (side === 0 && !back) this.facts.turned++ }
  override frozen(_j: number, by: number) { if (this.mine.has(by)) this.facts.frozen++ }
  override skill(i: number) { if (this.mine.has(i)) this.facts.tricks++ }
  override reflected(j: number) { if (this.mine.has(j)) this.facts.returned++ }
  override blast(_weapon: Weapon | null, _side: number, by: number) { if (this.battle.cause === BURSTING && this.mine.has(by)) this.facts.burst++ }
  override caged(i: number) { if (this.mine.has(i)) this.facts.caged++ }
  override absorbed(dome: Dome, amount: number) { if (dome.side === 0) this.facts.kept += amount }
  override group(how: Coming, _side: number, list: readonly number[], from: number) {
    if (how !== 'brood' && how !== 'split' || !this.mine.has(from)) return
    this.facts[how] += list.length
    for (const i of list) this.mine.add(i)
  }
  /** What nobody tells: read off the field after every step. */
  look() {
    const { facts, battle: { crowd, fields, time } } = this
    for (let j = 0; j < crowd.top; j++) if (this.foe(j) && crowd.act[j] === STUN && crowd.frozen[j] < time && crowd.alive[j] === LIVING) { if (!this.stunned.has(j)) { this.stunned.add(j); facts.pinned++ } } else this.stunned.delete(j)
    facts.hole = Math.max(facts.hole, fields.holes.length); facts.cloud = Math.max(facts.cloud, fields.pools.filter(p => p.look === 'cloud').length); facts.pillars = Math.max(facts.pillars, fields.pillars.length)
  }
}
/** Which facts are worth a word under the picture, the most telling ones first. */
const WORDS: readonly [Fact, (n: string) => Text][] = [
  ['turned', n => t(`${n} 个倒戈`, `${n} turned`)], ['caged', n => t(`架空 ${n} 辆`, `${n} hung up`)], ['raised', n => t(`扶起 ${n} 人`, `${n} back on their feet`)], ['healed', n => t(`治好 ${n} 点`, `${n} health mended`)],
  ['kept', n => t(`光穹挡下 ${n} 点`, `${n} harm kept outside`)], ['returned', n => t(`弹回 ${n} 发`, `${n} sent back`)], ['blocked', n => t(`盾上挡下 ${n} 次`, `${n} stopped by the shield`)], ['frozen', n => t(`定住 ${n} 人`, `${n} frozen`)],
  ['pinned', n => t(`钉住 ${n} 次`, `${n} pinned`)], ['brood', n => t(`孵出 ${n} 只`, `${n} hatched`)], ['split', n => t(`裂出 ${n} 个`, `${n} little ones`)], ['spiked', n => t(`扎回去 ${n} 次`, `${n} pricked`)],
  ['met', n => t(`打中 ${n} 人`, `${n} hit`)], ['thrown', n => t(`掀翻 ${n} 人`, `${n} off their feet`)], ['felled', n => t(`打倒 ${n} 人`, `${n} down`)],
]
export const worded = (facts: Readonly<Record<Fact, number>>): Text[] => WORDS.filter(([k]) => facts[k] >= 1).slice(0, 4).map(([k, say]) => say(String(Math.round(facts[k]))))

/** Every kind that can be seen in the two shows of a soldier, so the picture gets all its models at once. */
export function castOf(unit: string): number[] {
  const { blow, trick, ranks = {} } = ACTS[unit], all = new Set([unit, ...[blow, trick, ...Object.values(ranks).filter(o => !!o)].flatMap(o => [...o.foes, ...o.own]).map(o => o.unit)])
  if (unitById.get(unit)!.skill.kind === 'brood') all.add('larva')
  if (unitById.get(unit)!.skill.kind === 'split') all.add('shard')
  return [...all].map(id => unitIndex.get(id)!)
}
const spots = ({ form, n, gap, ahead, aside }: Pick<Troop, 'form' | 'n' | 'gap' | 'ahead' | 'aside'>): [number, number][] => Array.from({ length: n }, (_, k) => {
  if (form === 'row') return [ahead + (k % 2 ? .25 : 0), aside + (k - (n - 1) / 2) * gap]
  if (form === 'file') return [ahead + k * gap, aside + (k % 2 ? .12 : -.12)]
  if (form === 'trail') { const far = gap * k * (1 - (k - 1) / 8); return [ahead + far * .94, aside - far * .34] }
  const a = k * 2.399, d = gap * Math.sqrt(k + .3)
  return [ahead + Math.cos(a) * d, aside + Math.sin(a) * d]
})

export class Show {
  readonly session: Session; readonly battle: Battle; readonly tally: Tally; readonly act: Act
  /** The slot of the soldier everything is about. */
  readonly who: number
  /** Whoever waits where he has been put until he is pushed. */
  private readonly wait: number[] = []
  private readonly foes: number[] = []; private readonly own: number[] = []; private readonly down = new Set<number>()
  /** How far from him the farthest of them stood at first, and a little more. */
  private wide = 0
  /** Where it takes place, and which way he looks. */
  static readonly at = AT; static readonly way = WAY

  constructor(readonly unit: string, readonly how: How, readonly rank = how === 'trick' ? 3 : 0, readonly gear = 0, act: Act = actOf(unit, how, rank), /** Makes every show different from the one before to whoever tells bodies apart by their number. */ round = 0) {
    this.act = act
    const def = unitById.get(unit)!, rival = act.foes[0] ? unitById.get(act.foes[0].unit)!.race : 'human', race = (id: RaceId) => ({ race: id, gold: 0, eco: 0 })
    const plan: Plan = { v: 1, purpose: 'drill', battleSeed: act.seed, session: 1, leads: [], aide: { wit: 0, seed: 1 }, config: { ...FIELD, calm: true, sides: [race(def.race as RaceId), race(rival as RaceId)] } }
    this.session = new Session(plan, 'show')
    const battle = this.battle = this.session.battle, { crowd } = battle, tally = this.tally = new Tally(battle)
    if (round) crowd.gen.fill(round * 16 & 0xffff)
    if (battle.witness instanceof Relay) battle.witness.ears = [...battle.witness.ears, tally]; else battle.witness = tally
    // What a whole people brings along would only get in the way of what this one can do.
    for (const side of battle.sides) side.gifted = false
    battle.sides[1].mods.damage = act.bite || 1
    battle.drill(0, unit, rank)
    const put = (list: Troop, side: Side, gear: number) => spots(list).map(([ahead, aside]) => {
      const i = crowd.spawn(list.unit, side, AT[0] + WAY[0] * ahead - WAY[1] * aside, AT[1] + WAY[1] * ahead + WAY[0] * aside, 0, -1, 0, 0, gear)
      crowd.hp[i] *= list.hp; crowd.readyAt[i] = NEVER
      if (IS_AIR[crowd.type[i]]) crowd.z[i] = crowd.pz[i] = LOW
      if (!list.walks) this.wait.push(i)
      return i
    })
    const self: Troop = { unit, n: act.n, ahead: -act.back, aside: 0, form: 'row', gap: act.gap, hp: act.hp, walks: act.walks }, mine = put(self, 0, gear)
    this.who = mine[act.n >> 1]
    for (const i of mine) { tally.mine.add(i); crowd.readyAt[i] = how === 'trick' ? act.ready : NEVER; if (how === 'blow') crowd.cloak[i] = 0 }
    for (const list of act.own) this.own.push(...put(list, 0, 0))
    for (const list of act.foes) this.foes.push(...put(list, 1, 0))
    this.own.push(...mine)
    battle.drawing = true
  }
  get over() { return this.battle.time >= this.act.seconds }
  /** Who still stands of the enemies. */
  get left() { const { crowd } = this.battle; return this.foes.filter(j => crowd.alive[j] === LIVING && crowd.side[j] === 1).length }
  step() {
    const { battle, session, act } = this, { crowd } = battle
    if (!act.bite) for (const j of this.foes) crowd.cool[j] = crowd.cool2[j] = 9
    session.step()
    const quiet = !this.left
    this.stay(crowd, this.wait)
    // With nobody left to fight he would set out for the enemy's base.
    if (quiet) this.stay(crowd, this.own)
    this.settle(crowd)
    for (let i = 0; i < crowd.top; i++) if (IS_AIR[crowd.type[i]] && crowd.side[i] < 2 && crowd.alive[i] === LIVING && crowd.act[i] === STAND && crowd.z[i] > LOW) { crowd.z[i] = Math.max(LOW, crowd.pz[i] - .1); crowd.vz[i] = 0 }
    this.tally.look()
    return !this.over
  }
  private stay(crowd: Crowd, list: readonly number[]) {
    for (const i of list) if (crowd.act[i] === STAND && crowd.alive[i] === LIVING && hyp(crowd.kx[i], crowd.ky[i]) < .4) { crowd.x[i] = crowd.px[i]; crowd.y[i] = crowd.py[i]; crowd.vx[i] = crowd.vy[i] = 0 }
  }
  /** A flier that has come down lies where it is. Its own blast would toss it up again, and again. */
  private settle(crowd: Crowd) {
    for (let j = 0; j < crowd.top; j++) {
      if (!IS_AIR[crowd.type[j]] || crowd.alive[j] !== FALLEN) { this.down.delete(j); continue }
      if (!this.down.has(j)) { if (crowd.act[j] === FLY && (crowd.z[j] > 1.2 || crowd.vz[j] <= 0)) continue; this.down.add(j); crowd.enter(j, DOWN, 1) }
      crowd.x[j] = crowd.px[j]; crowd.y[j] = crowd.py[j]; crowd.z[j] = crowd.pz[j] = crowd.vz[j] = crowd.kx[j] = crowd.ky[j] = 0
    }
  }
  /** The place around which everything happens right now: somewhere between him and whomever he fights. */
  middle(out: { x: number; y: number }) {
    const { battle: { crowd }, who } = this
    let x = 0, y = 0, n = 0
    const own = crowd.alive[who] ? [crowd.x[who], crowd.y[who]] : AT
    // Whoever is flung far away is no longer what this is about.
    this.wide ||= 2.5 + Math.max(0, ...this.foes.map(j => hyp(crowd.x[j] - own[0], crowd.y[j] - own[1])))
    for (const j of this.foes) if (crowd.alive[j] && crowd.z[j] > -1 && hyp(crowd.x[j] - own[0], crowd.y[j] - own[1]) < this.wide) { x += crowd.x[j]; y += crowd.y[j]; n++ }
    out.x = n ? own[0] + (x / n - own[0]) * .42 : own[0]; out.y = n ? own[1] + (y / n - own[1]) * .42 : own[1]
    return out
  }
  /** Runs it to its end at once. */
  run() { while (this.step()); return this.tally.facts }
}
/** Fliers keep lower here than over a battle, or they and whoever they strike at would not fit into one picture. */
export const LOW = 4.6
