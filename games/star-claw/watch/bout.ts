// A battle between two generals of the machine: what each army is like, where they meet, and the fight itself. The same `Fight`
// runs behind the picture and without one, so a match that is watched ends like one that is only worked out.
import { BANDS, STARTING_GOLD } from '../../../src/web/minigames/star-claw/bands'
import { Commander, DOCTRINES, type Doctrine } from '../../../src/web/minigames/star-claw/commander'
import { seeded } from '../../../src/web/minigames/star-claw/dice'
import { Battle } from '../../../src/web/minigames/star-claw/engine'
import { LAYOUTS, MAPS } from '../../../src/web/minigames/star-claw/maps'
import { SKIES } from '../../../src/web/minigames/star-claw/sky'
import type { BattleConfig, RaceId, Side, SkyId } from '../../../src/web/minigames/star-claw/types'
import { Chronicle, reportOf, type Cause, type Report } from '../chronicle'
import { PURSES, RACE_IDS, type Order, type PurseId } from '../war'

/** One army. `doctrine` may be `any` until the battle is drawn. */
export interface Corner { race: RaceId; band: string; doctrine: string; purse: PurseId }
export interface Ground { map: string; layout: number; sky: SkyId | 'none'; places: boolean; storm: boolean }
export interface Bout { corners: readonly [Corner, Corner]; ground: Ground; seed: number }

export const bandOf = (id: string) => BANDS.find(b => b.id === id) ?? BANDS[2]
export const doctrineOf = (id: string): Doctrine => DOCTRINES.find(d => d.id === id) ?? DOCTRINES[0]
export const goldOf = (purse: PurseId) => PURSES.find(p => p.id === purse)?.gold || STARTING_GOLD
/** Decides whatever was left open, always the same way for the same seed. */
export function drawn({ corners, ground, seed }: Bout): Bout {
  const roll = seeded(seed * 13 + 5), settle = (corner: Corner): Corner => { const n = Math.floor(roll() * DOCTRINES.length); return corner.doctrine === 'any' ? { ...corner, doctrine: DOCTRINES[n].id } : corner }
  return { corners: [settle(corners[0]), settle(corners[1])], ground, seed }
}
export function configOf({ corners, ground }: Bout): BattleConfig {
  const side = ({ race, band, purse }: Corner) => ({ race, gold: goldOf(purse), eco: bandOf(band).eco })
  return { map: ground.map, layout: ground.layout, sides: [side(corners[0]), side(corners[1])], ...ground.sky !== 'none' && { sky: ground.sky }, ...!ground.places && { barren: true as const }, ...!ground.storm && { calm: true as const } }
}
/** Told like a free battle, which is what the chronicler needs for a report. Such a report is never kept. */
export const orderOf = ({ corners: [a, b], ground, seed }: Bout): Order => ({ kind: 'free', seed, rules: { ...ground, race: a.race, foe: b.race, band: b.band, doctrine: b.doctrine, purse: b.purse } })
export const swapped = <T extends Pick<Bout, 'corners'>>(bout: T): T => ({ ...bout, corners: [bout.corners[1], bout.corners[0]] })

export const anySeed = () => 1 + Math.floor(Math.random() * 1e6)
const pick = <T,>(list: readonly T[], roll: () => number) => list[Math.floor(roll() * list.length)]
/** Another field under the same rules. */
export const newGround = (ground: Ground, roll: () => number = Math.random): Ground => ({ ...ground, map: pick(MAPS.filter(m => m.id !== ground.map), roll).id, layout: Math.floor(roll() * LAYOUTS) })
/** Two armies that are equally strong and equally rich, so the battle stays open. */
export function anyBout(roll: () => number = Math.random): Pick<Bout, 'corners' | 'ground'> {
  const race = pick(RACE_IDS, roll), foe = pick(RACE_IDS.filter(id => id !== race), roll), band = pick(['captain', 'captain', 'admiral', 'legend'], roll), purse = pick(['plain', 'plain', 'rich', 'flood'] as const, roll)
  return { corners: [{ race, band, purse, doctrine: pick(DOCTRINES, roll).id }, { race: foe, band, purse, doctrine: pick(DOCTRINES, roll).id }], ground: { map: pick(MAPS, roll).id, layout: Math.floor(roll() * LAYOUTS), sky: roll() < .5 ? pick(SKIES, roll).id : 'none', places: true, storm: true } }
}
/** Every pair of races once. Each race stands on the left as often as on the right. */
export const PAIRS: readonly (readonly [RaceId, RaceId])[] = [1, 2].flatMap(step => RACE_IDS.map((race, n) => [race, RACE_IDS[(n + step) % RACE_IDS.length]] as const))

/** What comes after a battle that is only watched. */
export type Mode = 'same' | 'random' | 'races'
export function following(mode: Mode, last: Pick<Bout, 'corners' | 'ground'>, roll: () => number = Math.random): Pick<Bout, 'corners' | 'ground'> {
  if (mode === 'random') return anyBout(roll)
  const ground = newGround(last.ground, roll), [a, b] = last.corners
  if (mode === 'same') return { corners: last.corners, ground }
  // Once through all of them, then once more with the sides changed.
  const at = PAIRS.findIndex(([x, y]) => x === a.race && y === b.race), back = PAIRS.findIndex(([x, y]) => x === b.race && y === a.race)
  const n = at >= 0 ? at + 1 : back >= 0 ? PAIRS.length + back + 1 : 0, [x, y] = PAIRS[n % PAIRS.length], turn = Math.floor(n / PAIRS.length) % 2 === 1
  return { corners: [{ ...a, race: turn ? y : x }, { ...b, race: turn ? x : y }], ground }
}

/** The battle, both generals and the chronicler. */
export class Fight {
  readonly bout: Bout; readonly battle: Battle; readonly generals: readonly Commander[]; readonly chronicle: Chronicle
  constructor(bout: Bout) {
    this.bout = drawn(bout)
    const { corners, seed } = this.bout, battle = this.battle = new Battle(configOf(this.bout), seed)
    // The chronicler needs to be told what happens, with a picture or without.
    battle.drawing = true
    const general = (side: Side) => new Commander(battle, side, { wit: bandOf(corners[side].band).wit, doctrine: doctrineOf(corners[side].doctrine), seed: seed + side * 17 })
    // Who gives the first order of a step changes from field to field.
    this.generals = seed & 1 ? [general(0), general(1)] : [general(1), general(0)]
    this.chronicle = new Chronicle(battle)
  }
  get over() { return this.battle.winner !== null }
  /** `look` sees what has happened in this step before the chronicler goes on. */
  step(look?: () => void) {
    for (const general of this.generals) general.update()
    this.battle.step(); this.chronicle.hear(this.battle.fx); look?.(); this.battle.fx.length = 0; this.chronicle.stepped()
  }
  report(): Report { return reportOf(this.battle, this.chronicle, orderOf(this.bout)) }
}
/** What is remembered of a match. `ace` did the most damage, `ram` the most to buildings; both name troops or a building. */
export interface Score { winner: Side; time: number; cores: [number, number]; cause: Cause; ace: string; ram: string }
export function scoreOf({ won, time, cause, sides }: Report): Score {
  const winner = won ? 0 : 1, all = [...sides[winner].units, ...sides[winner].towers], most = (key: 'harm' | 'siege') => all.reduce((best, o) => o[key] > (best?.[key] ?? 0) ? o : best, all[0])?.id ?? ''
  return { winner, time: Math.round(time * 10) / 10, cores: [Math.round(sides[0].core * 1000) / 1000, Math.round(sides[1].core * 1000) / 1000], cause, ace: most('harm'), ram: most('siege') }
}
