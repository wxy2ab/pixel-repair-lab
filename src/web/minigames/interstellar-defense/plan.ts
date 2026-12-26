// What a battle is fought for and under which rules: everything it takes to begin it again exactly as it was.
import { BANDS, STARTING_GOLD } from './bands'
import { DOCTRINES, type Doctrine, type Duties } from './commander'
import { RACES } from './content'
import { getLevel, LEVEL_COUNT } from './levels'
import { LAYOUTS } from './maps'
import { shiftOf } from './rota'
import { t, type BattleConfig, type RaceId, type Side, type SkyId, type Text } from './types'
import { seeded } from '../star-claw/dice'

/** `watch`, `lab`, `drill` and `demo` never write anything down: no stars, no records, no achievements, no discoveries. `drill` is a battle that was
 * taken over from watching or from a replay, for practice. */
export type Purpose = 'task' | 'free' | 'endless' | 'watch' | 'lab' | 'drill' | 'demo'
/** Somebody who leads a side: as clever as `wit`, in the manner of a doctrine, with dice of his own. */
export interface Lead { side: Side; wit: number; doctrine?: string; fond?: readonly string[]; seed: number; duties?: Duties }
/** A free battle. `layout` is null when it goes with the seed; `doctrine` may be `any`, which goes with the seed as well. */
export interface FreeRules { race: RaceId; foe: RaceId; map: string; layout: number | null; band: string; sky: SkyId | 'none'; doctrine: string; /** Chosen by the player: every battle with these rules begins the same. */ seed?: number }
/** A watch at the gate without an end, see `endless.ts`. */
export interface EndlessRules { race: RaceId; map: string; layout: number; band: string; /** Decides every wave and everything one may choose between two of them. Left out, it is the number of the attempt. */ seed?: number
  /** The round of the night rota that this watch belongs to, see `rota.ts`. */ shift?: number }
export interface Plan {
  v: 1
  purpose: Purpose
  /** 1 to 80. */
  task?: number
  /** A task that is still locked and is only tried out. It ends as it always does, but nothing is written down. */
  trial?: true
  free?: FreeRules; endless?: EndlessRules
  config: BattleConfig
  /** What the dice of the battle start from, and the number of this attempt that it was made of. */
  battleSeed: number; session: number
  leads: readonly Lead[]
  /** Whoever helps the player, and what he looks after from the first step on. In a battle that is only watched he leads the first side all by himself. */
  aide: Aide
}
export interface Aide { wit: number; seed: number; doctrine?: string; duties?: Duties }
export const ALL: Duties = { base: true, sites: true, tactics: true, crews: true }
export const newSession = () => 1 + Math.floor(Math.random() * 1e6)
/** Rules under which victories of a free battle are counted as such: nothing is bent in anybody's favour. */
export const standard = (rules: FreeRules) => rules.sky === 'none' && rules.doctrine === 'any' && rules.layout === null && rules.seed === undefined
export const doctrineById = (id?: string): Doctrine | undefined => DOCTRINES.find(d => d.id === id)
export const aideOf = (session: number, duties?: Duties): Aide => ({ wit: 1, seed: session + 17, ...duties && { duties: { ...duties } } })

/** How many times the income in `levels.ts` the opponent of a level earns. People hold stars and times from that table, so it stays as it is. But since it was measured,
 * vehicles have stopped getting stuck, and fallen fliers burst only once: some battles had moved far away from how hard they are meant to be. This brings them back.
 * Measured by `tune-interstellar-defense.mjs levels`. */
export const TRIM: Readonly<Record<number, number>> = {
// trim:begin
  9: 0.35, 13: 0.68, 19: 0.93, 20: 0.82, 21: 0.8, 25: 1.07, 31: 0.9, 32: 0.87, 34: 0.68, 35: 0.92, 41: 0.97, 42: 0.9, 43: 0.89, 44: 0.84, 51: 0.91, 52: 0.8, 53: 0.63, 54: 1.86, 55: 0.94,
// trim:end
}
/** How the opponent opens where a smaller income does not help: what stands at the gate within the first minutes was paid for before any of it is earned.
 * `gold` is what it starts with, `levels` the highest its first camps may be, in the order of the table. */
export const OPENING: Readonly<Record<number, { gold?: number; levels?: readonly number[] }>> = { 9: { gold: 100 }, 13: { levels: [1, 1, 1] }, 15: { gold: 1300 }, 52: { levels: [2, 1, 1] } }
/** The set-up of a level as it is fought: the one from `levels.ts` except for `TRIM` and `OPENING`. */
export function configOfLevel(n: number): BattleConfig {
  const { config } = getLevel(n), [mine, theirs] = config.sides, open = OPENING[n]
  return { ...config, sides: [mine, { ...theirs, eco: theirs.eco * (TRIM[n] ?? 1), ...open?.gold !== undefined && { gold: open.gold }, ...open?.levels && { ready: theirs.ready?.map((camp, i) => ({ ...camp, level: Math.min(camp.level ?? 1, open.levels![i] ?? 1) })) } }] }
}
/** One of the 55 battles that have always been there. Later tasks have their plans in `missions/`. */
export function planOfLevel(n: number, session: number, duties?: Duties): Plan {
  if (!(n >= 1 && n <= LEVEL_COUNT)) throw new RangeError('No such level: ' + n)
  const spec = getLevel(n)
  return { v: 1, purpose: 'task', task: n, config: configOfLevel(n), battleSeed: spec.seed * 1000 + session, session, leads: [{ side: 1, wit: spec.wit, doctrine: spec.doctrine.id, fond: spec.fond, seed: session }], aide: aideOf(session, duties) }
}
export function planOfFree(rules: FreeRules, attempt: number, duties?: Duties): Plan {
  const session = rules.seed ?? attempt
  const band = BANDS.find(b => b.id === rules.band) ?? BANDS[0], doctrine = doctrineById(rules.doctrine) ?? DOCTRINES[session % DOCTRINES.length]
  return { v: 1, purpose: 'free', free: { ...rules }, battleSeed: session, session, leads: [{ side: 1, wit: band.wit, doctrine: doctrine.id, seed: session }], aide: aideOf(session, duties),
    config: { map: rules.map, layout: rules.layout ?? session % LAYOUTS, sides: [{ race: rules.race, gold: STARTING_GOLD, eco: 1 }, { race: rules.foe, gold: band.gold, eco: band.eco }], ...rules.sky !== 'none' && { sky: rules.sky } } }
}
/** Two generals against each other, for whoever wants to look on. `own` leads the first side. */
export function planOfWatch(rules: FreeRules, session: number, own: { wit?: number; doctrine?: string } = {}): Plan {
  const plan = planOfFree(rules, session), [mine, theirs] = plan.config.sides
  return { ...plan, purpose: 'watch', aide: { ...plan.aide, wit: own.wit ?? plan.leads[0].wit, doctrine: own.doctrine ?? DOCTRINES[(plan.session * 3 + 1) % DOCTRINES.length].id, duties: ALL }, config: { ...plan.config, sides: [{ ...mine, gold: theirs.gold, eco: theirs.eco }, theirs] } }
}

// ---------------------------------------------------------------- the watch without an end
/** What a difficulty means for a watch: how much comes with every wave, and how far its gear and its drills are ahead. The post itself is the same at all five. */
export interface Watch { id: string; name: Text; tip: Text; size: number; gear: number }
const WATCH: Record<string, Pick<Watch, 'tip' | 'size' | 'gear'>> = {
  cadet: { tip: t('来的人少，装备也旧，先把各族的兵认全', 'Few of them, in old gear: time to get to know everybody’s troops'), size: .6, gear: -1 },
  soldier: { tip: t('答对兵种就守得住，答错了还来得及改', 'The right troops hold, and there is time to correct a mistake'), size: .8, gear: -.5 },
  captain: { tip: t('每一波都得换兵应付，精英波最难过', 'Every wave wants an answer of its own, and the elite ones are the hardest to get past'), size: 1, gear: 0 },
  admiral: { tip: t('人更多，新装备也来得更早', 'More of them, and better gear sooner'), size: 1.2, gear: .5 },
  legend: { tip: t('第一波就带着好装备，没有热身', 'Good gear from the first wave on: nobody gets to warm up'), size: 1.4, gear: 1 },
}
export const WATCHES: readonly Watch[] = BANDS.map(({ id, name }) => ({ id, name, ...WATCH[id] }))
export const watchOf = (band: string) => WATCHES.find(w => w.id === band) ?? WATCHES[2]
/** The post at the rift. At night there are few hands and little to eat, so nobody wins by sheer numbers; its plates are down, which leaves only a share of any harm to a building, and in the dark only a share of what the fallen leave behind is ever found. */
export const POST = { gold: 320, eco: .4, /** Share of their usual speed at which the first camps work. */ pace: .25,
  /** What all camps together can send in a second, in strength, and how much of it there is food for, by the level of the core. More camps than that share the hands there are. */
  hands: [9, 11, 13, 16, 20, 25] as readonly number[], rations: [460, 540, 630, 740, 910, 1120] as readonly number[],
  most: 300, line: .44, plates: .3, salvage: .5,
  /** Machines hardly eat: more of the dark ones can be kept and sent at a time, by the level of the core. Without that they are the first to fall, because few of their squads are a match for heavy armour;
   * once all their drills are done they need it no longer. */
  guard: { dark: [1.25, 1.25, 1.25, 1.2, 1.15, 1.05] } as Readonly<Partial<Record<RaceId, readonly number[]>>> }
/** How much more than others a people can keep and send at a certain level of the core. */
export const guardOf = (race: RaceId, level: number) => POST.guard[race]?.[level - 1] ?? 1
/** Whose old orders the rift plays back, for each five waves in turn: the four other peoples, over and over, never the same twice in a row. The third to come is one that knows how to hide or to hold somebody fast. */
export function hostsOf(race: RaceId, seed: number, rounds: number): RaceId[] {
  const all: RaceId[] = []
  for (let k = 0; k * 4 < rounds; k++) {
    const roll = seeded(seed * 97 + k * 7919 + 5), list = RACES.map(r => r.id).filter(id => id !== race)
    for (let n = 3; n > 0; n--) { const m = Math.floor(roll() * (n + 1)); [list[n], list[m]] = [list[m], list[n]] }
    if (!k) { const at = list.findIndex(id => id === 'dark' || id === 'radiant'); if (list[2] !== 'dark' && list[2] !== 'radiant') [list[2], list[at]] = [list[at], list[2]] }
    if (list[0] === all[all.length - 1]) [list[0], list[1]] = [list[1], list[0]]
    all.push(...list)
  }
  return all.slice(0, rounds)
}
export function planOfEndless(rules: EndlessRules, session: number, duties?: Duties): Plan {
  const seed = rules.seed ?? session, { race, map, layout } = rules, order = shiftOf(rules)?.order, { gold, eco, pace, most, line } = POST, rations = POST.rations.map((food, k) => Math.round(food * guardOf(race, k + 1) / 5) * 5)
  return { v: 1, purpose: 'endless', endless: { ...rules, seed }, battleSeed: seed, session, leads: [], aide: aideOf(session, duties),
    config: { map, layout, calm: true, rift: true, ...order && { closed: order.closed }, line, endless: RACES.map(r => r.id).filter(id => id !== race), sides: [{ race, gold, eco, pace, rations, most }, { race: hostsOf(race, seed, 1)[0], gold: 0, eco: 0, most }] } }
}
/** How a watch works, for the page before it. */
export const RULES_OF_ENDLESS: readonly Text[] = [
  t('裂隙合不上，也打不坏。敌人像涨潮，一波接一波涌出来，守得越久越好。', 'The rift can be neither closed nor broken. Like a tide it washes out wave after wave, and the longer you hold the better.'),
  t('每波先报方向和主力，雷达扫过一圈，人数和装备也清楚了。打掉九成或撑到退潮就算守住，剩下的会被卷回裂隙。每五波来一次精英，那一波不退潮，得打掉才算。', 'You hear which way a wave comes and who leads it, and one sweep of a radar adds numbers and gear. Beat nine tenths of it or hold out until it ebbs, and the rift takes back whoever is left. Every fifth is an elite one: it does not ebb and has to be beaten.'),
  t('夜里人手和口粮有限，多建兵营只是分人手，核心升级才会变多。人手先分给克制这一波的营。', 'At night hands and food are short. More camps only share them; a larger core adds to both. Camps whose squads beat this wave are staffed first.'),
  t('休整时换岗：多出来的兵回营，按各营现在的设置重新出发。所以换兵要趁休整。', 'In a rest the guard changes: whoever is one too many walks home and sets out again with the squads your camps are set to now. So change squads while it is quiet.'),
  t('每次休整三样里选一样，只在这一班有用。核心不会自己修好。想走随时交班。', 'Each rest offers one of three things, good for this watch only. The core never mends itself. You may hand over whenever you like.'),
]
