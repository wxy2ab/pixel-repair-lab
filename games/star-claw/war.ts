// What a battle is fought for and under which rules, and the battle itself together with its two generals and its chronicler.
import { BANDS, STARTING_GOLD } from '../../src/web/minigames/star-claw/bands'
import { Commander, DOCTRINES, type Doctrine } from '../../src/web/minigames/star-claw/commander'
import { Battle, type Fx } from '../../src/web/minigames/star-claw/engine'
import { prepareLesson } from '../../src/web/minigames/star-claw/lessons'
import { getLevel, type LevelSpec } from '../../src/web/minigames/star-claw/levels'
import { LAYOUTS, MAPS } from '../../src/web/minigames/star-claw/maps'
import { readSave } from '../../src/web/minigames/star-claw/save'
import { SKIES } from '../../src/web/minigames/star-claw/sky'
import { capture, restore } from '../../src/web/minigames/star-claw/snapshot'
import { t, type BattleConfig, type RaceId, type SkyId, type Text } from '../../src/web/minigames/star-claw/types'
import { Chronicle } from './chronicle'
import type { Report } from './chronicle'
import { doctrineById } from './expedition/foes'
import { belongs, current } from './expedition/run'
import { sealOf, storeSave, type Save, type Slot } from './store'

export const RACE_IDS: readonly RaceId[] = ['human', 'swarm', 'radiant', 'dark', 'meteor']
/** Crystals both sides start with in a free battle. `plain` is the way it has always been. */
export const PURSES = [
  { id: 'lean', name: t('清贫', 'Bare hands'), tip: t('两边只有 170 晶矿，第一座兵营要想清楚', 'Only 170 crystals each: think twice about the first camp'), gold: 170 },
  { id: 'plain', name: t('标准', 'Standard'), tip: t('经典开局', 'The classic opening'), gold: 0 },
  { id: 'rich', name: t('富足', 'Well off'), tip: t('两边各 1000 晶矿，开场就是一座基地', '1000 crystals each: a whole base from the start'), gold: 1000 },
  { id: 'flood', name: t('决战', 'Showdown'), tip: t('两边各 2600 晶矿，一分钟内大军压境', '2600 crystals each: great armies within a minute'), gold: 2600 },
] as const
export type PurseId = typeof PURSES[number]['id']
export interface Rules {
  race: RaceId; foe: RaceId; map: string; layout: number; band: string
  /** Id of a doctrine, or `any` for one that goes with the seed. */
  doctrine: string
  sky: SkyId | 'none'; purse: PurseId; places: boolean; storm: boolean
}
export const plainRules = (): Rules => { const { free } = readSave(); return { ...free, layout: Math.floor(Math.random() * LAYOUTS), doctrine: 'any', sky: 'none', purse: 'plain', places: true, storm: true } }
/** Whether these are the rules under which best times are kept. */
export const standard = ({ doctrine, sky, purse, places, storm }: Rules) => doctrine === 'any' && sky === 'none' && purse === 'plain' && places && storm
export function anyRules(band = 'soldier'): Rules {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
  return { race: pick(RACE_IDS), foe: pick(RACE_IDS), map: pick(MAPS).id, layout: Math.floor(Math.random() * LAYOUTS), band, doctrine: pick(DOCTRINES).id, sky: Math.random() < .55 ? pick(SKIES).id : 'none', purse: pick(['plain', 'plain', 'rich', 'flood'] as const), places: true, storm: true }
}

export type Order =
  | { kind: 'level'; n: number; seed: number }
  | { kind: 'free'; rules: Rules; seed: number }
  /** A battle of an expedition carries everything with it. `run` and `node` say where it belongs. */
  | { kind: 'expedition'; run: string; node: string; title: Text; config: BattleConfig; wit: number; doctrine: string; seed: number }
export interface Plan { title: Text; config: BattleConfig; wit: number; doctrine: Doctrine; battleSeed: number; seed: number; spec?: LevelSpec; band?: string; slot: Slot }
export function planOf(order: Order): Plan {
  if (order.kind === 'level') { const spec = getLevel(order.n); return { title: spec.name, config: spec.config, wit: spec.wit, doctrine: spec.doctrine, battleSeed: spec.seed * 1000 + order.seed, seed: order.seed, spec, slot: 'auto:level' } }
  if (order.kind === 'expedition') return { title: order.title, config: order.config, wit: order.wit, doctrine: doctrineById(order.doctrine), battleSeed: order.seed, seed: order.seed, slot: 'auto:expedition' }
  const { rules, seed } = order, band = BANDS.find(b => b.id === rules.band) ?? BANDS[0], purse = PURSES.find(p => p.id === rules.purse) ?? PURSES[1]
  return { title: band.name, band: band.id, wit: band.wit, doctrine: DOCTRINES.find(d => d.id === rules.doctrine) ?? DOCTRINES[seed % DOCTRINES.length], battleSeed: seed, seed, slot: 'auto:free',
    config: { map: rules.map, layout: rules.layout, sides: [{ race: rules.race, gold: purse.gold || STARTING_GOLD, eco: 1 }, { race: rules.foe, gold: purse.gold || band.gold, eco: band.eco }],
      ...rules.sky !== 'none' && { sky: rules.sky }, ...!rules.places && { barren: true as const }, ...!rules.storm && { calm: true as const } } }
}
export const newSeed = () => 1 + Math.floor(Math.random() * 1e6)

/** One battle of the player: made anew, or taken out of a save. */
export class Front {
  readonly plan: Plan; readonly battle: Battle; readonly general: Commander; readonly aide: Commander; readonly chronicle: Chronicle
  readonly resumed: boolean
  tip: number | undefined
  /** What came of it, once it is decided. */
  report: Report | null = null
  /** Something has happened since it began or was taken out of a save. */
  private moved = false
  constructor(readonly order: Order, save?: Save) {
    const plan = this.plan = planOf(order)
    this.resumed = !!save
    if (save) {
      const { battle, generals: [general, aide] } = restore(save.snapshot, doctrineById)
      this.battle = battle; this.general = general; this.aide = aide; this.chronicle = new Chronicle(battle, structuredClone(save.chronicle)); this.tip = save.tip
      Object.assign(aide.duties, readSave().duties)
    } else {
      const battle = this.battle = new Battle(plan.config, plan.battleSeed)
      if (plan.spec) prepareLesson(plan.spec.n, battle, 0)
      this.general = new Commander(battle, 1, { wit: plan.wit, doctrine: plan.doctrine, seed: plan.seed })
      this.aide = new Commander(battle, 0, { wit: 1, seed: plan.seed + 17, duties: { ...readSave().duties } })
      this.chronicle = new Chronicle(battle)
    }
  }
  hear(events: readonly Fx[]) { if (events.length) this.moved = true; this.chronicle.hear(events) }
  stepped() { this.moved = true; this.chronicle.stepped(this.aide.duties) }
  /** A battle of a voyage that has moved on since. It can be played, but it changes nothing there and does not save itself. */
  loose() { const { order } = this; if (order.kind !== 'expedition') return false; const run = current(); return !run || !belongs(run, { order, slot: 'auto:expedition' }) }
  save(slot: Slot = this.plan.slot): Save {
    const { battle, order } = this, [a, b] = battle.sides, core = [{ snapshot: capture(battle, [this.general, this.aide]), chronicle: structuredClone(this.chronicle.state), order }] as const
    return { v: 1, slot, at: Date.now(), ...core[0], tip: this.tip ?? -1, seal: sealOf(core[0]),
      face: { time: battle.time, races: [a.race.id, b.race.id], cores: [a.core.hp / a.core.max, b.core.hp / b.core.max], heads: [a.count, b.count] } }
  }
  /** Writes it down, by itself or into a slot of the player's choice. False when there was nothing to write; throws when there is no room. */
  async store(slot?: Slot): Promise<boolean> {
    if (this.battle.winner !== null) return false
    // The automatic save belongs to the battle that went on last. One that has only been looked at does not take its place.
    if (!slot && (!this.moved || this.battle.time <= 0 || this.loose())) return false
    await storeSave(this.save(slot))
    return true
  }
}
