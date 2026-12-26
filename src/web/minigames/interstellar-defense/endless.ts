// The endless watch: a rift at the far end of the road that nobody can close, and wave after wave out of it, with a rest in between.
// Who comes, when, along which way, and what one may choose in a rest follows from the seed and the number of the wave alone, so
// loading a battle again changes nothing. Waves grow by who is in them and by their gear up to a limit; after that only the rests shrink.
import { seeded, type Dice } from '../star-claw/dice'
import { advice, breakers } from './after'
import { baseMods, drillId, MAX_RANK, outputOf, periodOf, raceById, RADIUS, researchById, squadPower, unitById, unitIndex, UNITS } from './content'
import { rivals } from './counters'
import { CAPACITY, FRONT, LIVING, RAID } from './crowd'
import type { Outcome, Struct } from './engine'
import { buildField, H, W, type Field } from './maps'
import { Mission, type Choice, type Goal, type Run, type Spot } from './missions/kit'
import { guardOf, hostsOf, POST, watchOf, type EndlessRules } from './plan'
import { advise, castOf, judge, whyOf, type Advice } from './radar'
import { skyById } from './sky'
import { t, type Crew, type Klass, type Mods, type RaceId, type Side, type SkyId, type Text } from './types'
import { hyp } from './vec'

/** What a workshop of the enemy can make better. */
export type Gain = 'damage' | 'hp' | 'haste' | 'shield'
/** Everything that was tuned by whole watches, see `scripts/interstellar-endless.ts`. */
export const TUNE = {
  /** Strength of the first wave in riflemen and how much each one adds, how much more than that each one adds after a certain wave, what no common wave ever exceeds, and how much more an elite wave has. */
  first: 70, more: 172, steep: [10, 170] as const, cap: 6500, elite: 1,
  /** Heads of the n-th wave: so many, so many more with each, and never more than this. An elite wave has half as many again, and at the most a tenth more. Whoever finds no room on the field (`SideSetup.most`) waits in the rift. */
  heads: [50, 12, 250] as const,
  /** Strength that is left because there is no room for more heads goes into better gear: from the sixth wave on so much health and damage more with each, and never more than this. */
  finer: [.05, .4] as const,
  /** Waves until gear and drills are one level better, and what they learn on top of that from which wave on: the projects of a workshop, one after the other. Nobody can learn more. */
  gear: 6, drill: 7,
  lore: [[7, 'damage', .14], [10, 'hp', .14], [13, 'damage', .16], [16, 'shield', .16], [19, 'haste', .16], [22, 'hp', .16], [25, 'shield', .16]] as readonly (readonly [wave: number, key: Gain, amount: number])[],
  /** Where light ones leave strength over for want of room, heavy ones take up to this share of what the main force has: in a common wave, and in an elite one, which has a question of its own to ask. */
  spare: [.7, .35] as const,
  /** Seconds before the first wave, before a common one and before an elite one, and how long a common one may last after its last men have come. */
  start: 45, rest: 20, eve: 24, last: 50,
  /** From the twentieth wave on every rest gets this much shorter, down to this. */
  hurry: { rest: 2, least: 10 },
  /** Share of a wave that may be left when it counts as beaten. */
  beaten: .1,
  /** Once this share of the enemy on the road has got past the own line, everybody who has nothing to do there turns back. */
  past: .3,
  /** Seconds after the last of them has stepped out, or since the rest began, until the own squads go out to whoever hangs back; how fast their line moves forward, as a share of the road in half a second, how far at most, and how long before the next wave they are back. */
  sortie: { after: 30, pace: .012, far: .8, back: 8 },
  /** How much sooner a camp gets hands the better its squad answers the wave, and the least and the most it can get of an even share. */
  lean: 3, hands: [.3, 3] as const,
  /** When the guard changes in a rest: how much more there may be of a kind than the camps would send now, up to how many seconds before the next wave somebody still turns round, and how close to the middle of the base he is there. */
  slack: .12, late: 6, home: 9,
  /** From this wave on some of a common one now and then go for a place of the player's: how often, and how much of it. */
  raid: { from: 7, chance: .4, part: .18 },
  /** Whoever draws out an elite wave gets company after so many seconds, again and again, and how strong it is as a share of the wave. */
  drag: 55, again: 12, trickle: .05,
}
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))
/** Dice for one question about one wave: nobody else ever throws them. */
const diceOf = (seed: number, question: number) => seeded(Math.imul(seed + 11, 2654435761) ^ Math.imul(question + 3, 1597334677))
const pick = <T>(list: readonly T[], roll: Dice): T => list[Math.floor(roll() * list.length)]
function shuffled<T>(list: readonly T[], roll: Dice): T[] { const all = [...list]; for (let n = all.length - 1; n > 0; n--) { const m = Math.floor(roll() * (n + 1)); [all[n], all[m]] = [all[m], all[n]] } return all }
/** The n-th out of a list that goes round and round, every time in another order and never the same twice in a row. */
function turnOf<T>(list: readonly T[], n: number, seed: number, question: number): T {
  const size = list.length, block = Math.floor(n / size), order = (b: number) => shuffled(list, diceOf(seed, question + b)), now = order(block)
  if (block && now[0] === order(block - 1)[size - 1]) [now[0], now[1]] = [now[1], now[0]]
  return now[n % size]
}
const powerOf = (unit: string) => unitById.get(unit)!.power
/** The squad a camp sends, or will send as soon as it has changed over. */
const squadOf = (s: Struct): Crew => s.def!.crews![s.retool?.crew ?? s.crew]

// ---------------------------------------------------------------- the ways
/** One of the ways a wave can take: a strip of a broad road, or one of two roads. */
export interface Way { road: number; off: number; lanes: readonly number[]; name: Text }
const STRIPS = [t('左翼', 'Left flank'), t('中路', 'Centre'), t('右翼', 'Right flank')], ROADS = [t('左路', 'Left road'), t('右路', 'Right road')]
const known = new WeakMap<Field, readonly Way[]>()
/** All ways from the left to the right, as seen from the own gate. */
export function waysOf(field: Field): readonly Way[] {
  let ways = known.get(field)
  if (!ways) {
    const { lanes, half } = field, [ax, ay] = field.at(.45), [bx, by] = field.at(.55), broad = half.length < 2, [px, py] = broad ? field.at(.5, -5) : field.at(.5, 0, 0), [qx, qy] = broad ? field.at(.5, 5) : field.at(.5, 0, 1)
    // The map is seen from above with y growing downwards: a positive cross product points to the right.
    const right = (bx - ax) * (qy - py) - (by - ay) * (qx - px) > 0
    if (broad) {
      const order = lanes.map((_, k) => k).sort((a, b) => (lanes[a].off - lanes[b].off) * (right ? 1 : -1)), n = order.length, inner = n > 5 ? 2 : 1
      ways = [order.slice(0, 2), order.slice(inner, n - inner), order.slice(n - 2)].map((list, k) => ({ road: 0, off: list.reduce((sum, l) => sum + lanes[l].off, 0) / list.length, lanes: list, name: STRIPS[k] }))
    } else ways = (right ? [0, 1] : [1, 0]).map((road, k) => ({ road, off: 0, lanes: lanes.flatMap((lane, l) => lane.road === road ? [l] : []), name: ROADS[k] }))
    known.set(field, ways)
  }
  return ways
}

// ---------------------------------------------------------------- who comes
/** A class, or one certain kind of unit, and its share of the strength. */
type Mix = readonly (readonly [who: Klass | 'shade', share: number])[]
interface Kind { main: Klass; mix: Mix; name: Text; tip: Text; /** What the same strength of them is worth against a base that answers them; they come in smaller numbers for it. */ worth?: number }
const THEMES = {
  line: { main: 'shooter', mix: [['shooter', .6], ['shield', .4]], name: t('步兵线', 'Infantry line'), tip: t('盾在前，枪在后，人多', 'Shields in front, guns behind, and many of them') },
  crush: { main: 'breaker', mix: [['breaker', .62], ['shooter', .24], ['shield', .14]], name: t('撞阵队', 'Rams'), tip: t('冲进人堆，把人撞飞', 'They storm into the crowd and send people flying') },
  leap: { main: 'diver', mix: [['diver', .64], ['shooter', .36]], name: t('突后排', 'Over the front row'), tip: t('越过前排，先打后面的枪和炮', 'They get past the front row and go for the guns behind it') },
  shade: { main: 'diver', mix: [['shade', .64], ['shooter', .36]], name: t('隐身队', 'The unseen'), tip: t('走近了才看得见，第一刀最狠', 'Nobody sees them before they are close, and the first cut is the worst') },
  air: { main: 'air', mix: [['air', .68], ['shooter', .32]], name: t('机群', 'Wings'), tip: t('从头顶过去，刀和锤够不着', 'They pass overhead, out of reach of blades and hammers') },
  shells: { main: 'siege', worth: 1.4, mix: [['siege', .52], ['shield', .28], ['sniper', .2]], name: t('炮队', 'Guns'), tip: t('站得远，一炮倒一片', 'They stay far back, and every shell fells a group') },
  steel: { main: 'armour', mix: [['armour', .66], ['shooter', .2], ['shield', .14]], name: t('战车队', 'Armour'), tip: t('小口径打不穿，一路碾过来', 'Small arms do not get through, and they roll straight on') },
  giants: { main: 'giant', mix: [['giant', .42], ['armour', .2], ['shooter', .22], ['shield', .16]], name: t('巨兽', 'Giants'), tip: t('一个顶一队，走到哪踩到哪', 'Each is worth a squad and tramples whatever is below') },
  hunt: { main: 'hunter', mix: [['hunter', .62], ['shield', .24], ['shooter', .14]], name: t('猎甲队', 'Tank hunters'), tip: t('专打战车、巨兽和飞机', 'They are after armour, giants and fliers') },
  control: { main: 'control', mix: [['control', .6], ['shield', .22], ['shooter', .18]], name: t('控场队', 'Pullers and pinners'), tip: t('推倒、拽走、定住，先拆你的阵型', 'They push, pull and pin until the ranks fall apart') },
  brood: { main: 'summoner', worth: 1.9, mix: [['summoner', .62], ['shooter', .24], ['shield', .14]], name: t('越打越多', 'More from each one'), tip: t('大的倒下，小的接着上', 'Where a big one falls, little ones carry on') },
  burst: { main: 'burner', mix: [['burner', .6], ['shield', .24], ['shooter', .16]], name: t('贴身一片', 'Up close'), tip: t('贴上来才动手，一动手就是一片', 'Harmless from afar; up close a whole patch goes at once') },
} satisfies Record<string, Kind>
export type ThemeId = keyof typeof THEMES
export const THEME_IDS = Object.keys(THEMES) as ThemeId[]
export const themeById = (id: ThemeId): Kind => THEMES[id]
const LIGHT: readonly ThemeId[] = ['line', 'crush', 'leap', 'shade', 'air', 'hunt', 'control', 'burst'], HEAVY: readonly ThemeId[] = ['steel', 'giants', 'shells', 'brood']
/** What the four common waves of the first rounds are about: one thing out of each list, the lists in an order of their own. */
const COURSE: readonly (readonly (readonly ThemeId[])[])[] = [
  [['line'], ['crush', 'leap'], ['air'], ['shells', 'steel', 'burst', 'brood']],
  [['steel'], ['crush', 'leap', 'burst'], ['air', 'shells'], ['hunt', 'line', 'brood']],
  [['control'], ['shade', 'leap'], ['shells', 'steel', 'brood'], ['air', 'giants']],
  [['giants'], ['steel'], ['air', 'control'], ['crush', 'leap', 'shells']],
]
/** Part of a wave: who, how much of it, along which way, and how many seconds after the first. */
interface Group { mix: Mix; part: number; way: number; after: number; raid?: true }
export type EliteId = 'wings' | 'column' | 'shadows' | 'flood'
interface Elite { name: Text; tip: Text; groups: (a: number, b: number, c: number) => Group[] }
const ELITES: Record<EliteId, Elite> = {
  // The fifth asks for something that shoots upwards and something that breaks shields.
  wings: { name: t('盾墙和机群', 'Wall and wings'), tip: t('盾墙顶在正面，机群从旁边绕过来', 'Shields hold the front while wings come round the side'),
    groups: (a, b) => [{ mix: [['shield', .6], ['shooter', .4]], part: .46, way: a, after: 0 }, { mix: [['air', 1]], part: .54, way: b, after: 7 }] },
  // The tenth is hard to scratch.
  column: { name: t('重装纵队', 'Heavy column'), tip: t('战车开路，巨兽跟在后面', 'Armour clears the way, giants walk behind it'),
    groups: a => [{ mix: [['armour', .8], ['shooter', .2]], part: .6, way: a, after: 0 }, { mix: [['giant', .84], ['shield', .16]], part: .4, way: a, after: 8 }] },
  // The fifteenth pulls at the front and strikes from the dark.
  shadows: { name: t('看不见的刀', 'Unseen blades'), tip: t('正面拆阵型，暗处下刀，还有一队去摸你的资源点', 'The front is pulled apart, blades come out of the dark, and some go for a place of yours'),
    groups: (a, b) => [{ mix: [['control', .62], ['shield', .2], ['shooter', .18]], part: .52, way: a, after: 0 }, { mix: [['shade', 1]], part: .34, way: b, after: 5 }, { mix: [['shade', 1]], part: .14, way: b, after: 3, raid: true }] },
  // The twentieth is everywhere at once.
  flood: { name: t('每条路都有人', 'Every way at once'), tip: t('几路同时到，资源点也有人来抢', 'They come along every way at the same time, and your places are raided too'),
    groups: (a, b, c) => [{ mix: [['breaker', .6], ['shooter', .4]], part: .27, way: a, after: 0 }, { mix: [['armour', .8], ['shooter', .2]], part: .33, way: b, after: 2 }, { mix: [['air', .7], ['diver', .3]], part: .24, way: c, after: 8 },
      { mix: [['shooter', .6], ['breaker', .4]], part: .08, way: a, after: 4, raid: true }, { mix: [['shooter', .6], ['breaker', .4]], part: .08, way: b, after: 12, raid: true }] },
}
export const ELITE_IDS = Object.keys(ELITES) as EliteId[]
export const eliteById = (id: EliteId): Pick<Elite, 'name' | 'tip'> => ELITES[id]
/** How a common wave is spread over ways and seconds. */
export type Rhythm = 'one' | 'two' | 'stream' | 'pincer' | 'feint'
const RHYTHMS: Record<Rhythm, { name: Text; tip: Text }> = {
  one: { name: t('一路', 'One way'), tip: t('所有人走同一边', 'Everybody comes along the same way') },
  two: { name: t('前后两队', 'Two parts'), tip: t('第二队晚几秒，走另一边', 'The second part comes some seconds later along another way') },
  stream: { name: t('一批接一批', 'One after the other'), tip: t('分三批，中间不停', 'Three parts without a break') },
  pincer: { name: t('两边夹', 'Both sides'), tip: t('两边同时到', 'Both sides at the same moment') },
  feint: { name: t('假动作', 'A feint'), tip: t('先来的是幌子，主力晚几秒走另一边', 'The first to come are a feint; the main force follows along another way') },
}

export interface Troop { unit: string; count: number }
export interface Party { way: number; /** Seconds after the first one steps out. */ after: number; /** After one of the own places instead of the core. */ raid: boolean; troops: Troop[] }
export interface Wave {
  n: number
  /** What an elite wave is made of, and what the others are about. */
  elites: EliteId[]; themes: ThemeId[]
  rhythm: Rhythm
  /** Whose orders are played back, and with whose gift. */
  host: RaceId
  parties: Party[]
  /** Strength in riflemen, and heads. */
  power: number; heads: number
  /** Gear and drills of everybody in it, 0 to 3, and what else has been made better. */
  rank: number; drill: number; lore: Partial<Record<Gain, number>>
  sky: SkyId | null
  /** Seconds of rest before it, and how long it may last after its last men have come; null for an elite wave, which has to be beaten. */
  rest: number; last: number | null
}
export const isElite = (n: number) => n % 5 === 0
/** What they have learned by the n-th wave; at the higher difficulties some waves sooner. */
export function loreOf(n: number, band: string): Partial<Record<Gain, number>> {
  const all: Partial<Record<Gain, number>> = {}, ahead = watchOf(band).gear * 4
  for (const [wave, key, amount] of TUNE.lore) if (n + ahead >= wave) all[key] = (all[key] ?? 0) + amount
  return all
}
/** What the n-th wave may cost, in riflemen. */
export const budgetOf = (n: number, band: string) => Math.min(TUNE.cap, (TUNE.first + TUNE.more * (n - 1) + TUNE.steep[1] * Math.max(0, n - TUNE.steep[0])) * watchOf(band).size) * (isElite(n) ? TUNE.elite : 1)
/** Everybody of a class, by people. */
const KIT = new Map<string, readonly string[]>()
for (const { id, race, klass, minor } of UNITS) if (race !== 'neutral' && !minor) KIT.set(race + klass, [...KIT.get(race + klass) ?? [], id])
const INSTEAD: Partial<Record<Klass, Klass>> = { burner: 'bomber' }
const has = (race: RaceId, klass: Klass) => KIT.has(race + klass) || KIT.has(race + INSTEAD[klass])
/** Somebody of a class out of the first people that has one. Dear ones stay away from the first waves. */
function whoOf(who: Klass | 'shade', peoples: readonly RaceId[], n: number, roll: Dice): string {
  // Whoever plays the dark ones meets the other people that nobody sees coming: those below the ground.
  if (who === 'shade') return peoples.includes('dark') ? who : 'digger'
  for (const race of peoples) {
    const list = KIT.get(race + who) ?? KIT.get(race + INSTEAD[who]), fine = list?.filter(id => powerOf(id) <= 8 + n)
    if (list) return fine?.length ? pick(fine, roll) : [...list].sort((a, b) => powerOf(a) - powerOf(b))[0]
  }
  // Nobody has one: then somebody with a plain gun.
  return who === 'shooter' ? 'trooper' : whoOf('shooter', peoples, n, roll)
}
/** From this strength on somebody counts as heavy. */
const WEIGHTY = 9
/** So many of each to make up a budget. Where that would be a bigger crowd than there is room for, fewer light ones come, and a few giants with them. */
function fill(mix: Mix, power: number, heads: number, peoples: readonly RaceId[], n: number, roll: Dice, extra: number = TUNE.spare[0]): Troop[] {
  const all = mix.reduce((sum, [, share]) => sum + share, 0), list = mix.map(([who, share]) => { const unit = whoOf(who, peoples, n, roll); return { unit, count: Math.max(1, Math.round(power * share / all / powerOf(unit))) } })
  const count = (heavy: boolean) => list.reduce((sum, o) => sum + (powerOf(o.unit) >= WEIGHTY === heavy ? o.count : 0), 0), big = count(true), small = count(false)
  if (big + small <= heads) return list
  const room = Math.max(heads * .3, heads - big) / Math.max(1, small), squeeze = Math.min(1, heads * .7 / Math.max(1, big))
  for (const o of list) o.count = Math.max(1, Math.floor(o.count * (powerOf(o.unit) >= WEIGHTY ? squeeze : room)))
  const spare = power - list.reduce((sum, o) => sum + o.count * powerOf(o.unit), 0), lead = list[0].count * powerOf(list[0].unit), giant = whoOf('giant', peoples, n, roll), more = Math.floor(Math.min(spare, lead * extra) / powerOf(giant))
  if (more > 0) { const same = list.find(o => o.unit === giant); if (same) same.count += more; else list.push({ unit: giant, count: more }) }
  return list
}
/** The n-th wave, whole and for good: whoever asks twice gets the same answer. */
export function waveOf(rules: EndlessRules, n: number): Wave {
  const { seed = 1, race, band } = rules, watch = watchOf(band), broad = buildField(rules.map, rules.layout).half.length < 2, round = Math.floor((n - 1) / 5), late = Math.max(0, n - 20), elite = isElite(n)
  const hosts = hostsOf(race, seed, round + 4), host = hosts[round], peoples = [...new Set([...hosts.slice(round), ...hosts])], roll = diceOf(seed, n), ways = broad ? 3 : 2
  const a = Math.floor(roll() * ways), b = (a + 1 + Math.floor(roll() * (ways - 1))) % ways, c = broad ? 3 - a - b : a, themes: ThemeId[] = [], elites: EliteId[] = []
  let groups: Group[], rhythm: Rhythm = 'one'
  if (elite && n <= 20) { const id = ELITE_IDS[n / 5 - 1]; elites.push(id); groups = ELITES[id].groups(a, b, c) }
  else if (elite) {
    // Two that one knows already, together, the second one a breath later and along another way.
    const one = turnOf(ELITE_IDS, n / 5 - 5, seed, 5000), two = turnOf(ELITE_IDS, n / 5 - 4, seed, 5000)
    elites.push(one, two)
    groups = [...ELITES[one].groups(a, b, c).map(g => ({ ...g, part: g.part * .55 })), ...ELITES[two].groups(b, a, c).map(g => ({ ...g, part: g.part * .45, after: g.after + 10 }))]
  } else {
    const fits = (id: ThemeId) => id === 'shade' || has(host, THEMES[id].main)
    if (round < COURSE.length) {
      const [head, ...tail] = COURSE[round], course = diceOf(seed, 1000 + round), lists = round ? shuffled(COURSE[round], course) : [head, ...shuffled(tail, course)], list = lists[(n - 1) % 5], own = list.filter(fits)
      themes.push(pick(own.length ? own : list, roll))
    } else themes.push(turnOf(THEME_IDS, n - 21, seed, 6000))
    // From the sixteenth on somebody else comes along, so there are two things to answer.
    if (n > 15) { const others = LIGHT.includes(themes[0]) ? HEAVY : LIGHT, own = others.filter(fits); themes.push(pick(round < COURSE.length && own.length ? own : others, roll)) }
    rhythm = pick<Rhythm>(n < 3 ? ['one'] : n < 6 ? ['one', 'two'] : n < 11 ? ['one', 'two', 'stream'] : n < 16 ? ['two', 'stream', 'feint'] : ['two', 'stream', 'feint', 'pincer'], roll)
    const [one, two = one] = themes.map(id => THEMES[id].mix as Mix), pair = themes.length > 1, share = pair ? .6 : .55, wing = roll() < .5 ? 0 : ways - 1
    // Somebody who mends the others, or puts them back on their feet.
    const lead: Mix = n > 10 && roll() < .4 ? [...one, ['support', .12]] : one
    switch (rhythm) {
      case 'one': groups = [{ mix: lead, part: 1, way: a, after: 0 }]; break
      case 'two': groups = [{ mix: lead, part: share, way: a, after: 0 }, { mix: two, part: 1 - share, way: b, after: 9 }]; break
      case 'stream': groups = [{ mix: lead, part: share * .55, way: a, after: 0 }, { mix: two, part: 1 - share, way: a, after: 7 }, { mix: one, part: share * .45, way: a, after: 14 }]; break
      case 'pincer': groups = [{ mix: lead, part: share, way: wing, after: 0 }, { mix: two, part: 1 - share, way: ways - 1 - wing, after: 0 }]; break
      case 'feint': groups = [{ mix: pair ? two : THEMES.line.mix, part: pair ? 1 - share : .25, way: a, after: 0 }, { mix: lead, part: pair ? share : .75, way: b, after: 9 }]
    }
    if (n >= TUNE.raid.from && roll() < TUNE.raid.chance) groups = [...groups.map(g => ({ ...g, part: g.part * (1 - TUNE.raid.part) })), { mix: [['shooter', .6], ['breaker', .4]], part: TUNE.raid.part, way: a, after: 4, raid: true }]
  }
  // Light ones are filled in first: the room and the strength they leave go to the heavy ones.
  const [few, step, most] = TUNE.heads, light = (mix: Mix) => mix.reduce((sum, [who, share]) => sum + share / powerOf(whoOf(who, peoples, n, diceOf(seed, n))), 0), order = groups.map((_, k) => k).sort((x, y) => light(groups[y].mix) - light(groups[x].mix) || x - y), parties: Party[] = []
  // Some are worth more than their strength: they come in smaller numbers.
  const budget = budgetOf(n, band) / (themes.reduce((sum, id) => sum + (themeById(id).worth ?? 1), 0) / themes.length || 1)
  let power = budget, heads = elite ? Math.min(most * 1.1, (few + step * n) * 1.5) : Math.min(most, few + step * n), parts = 1
  for (const k of order) {
    // Whoever comes along with the second theme of a late wave may be of another people.
    const { mix, part, way, after, raid } = groups[k], share = part / parts, troops = fill(mix, power * share, Math.max(1, Math.round(heads * share)), round > 3 && k % 2 ? [...peoples.slice(1), host] : peoples, n, roll, TUNE.spare[+elite])
    parties[k] = { way, after, raid: !!raid, troops }
    for (const { unit, count } of troops) { power -= count * powerOf(unit); heads -= count }
    parts = Math.max(1e-6, parts - part)
  }
  const total = (value: (unit: string) => number) => parties.reduce((sum, { troops }) => sum + troops.reduce((s, { unit, count }) => s + count * value(unit), 0), 0)
  const strength = total(powerOf), finer = Math.min(budget / strength - 1, TUNE.finer[0] * (n - 5), TUNE.finer[1]), lore = loreOf(n, band), wings = total(unit => unitById.get(unit)!.armor === 'air' ? powerOf(unit) : 0) / strength, skies: SkyId[] = ['belt', 'flare', 'dust', 'cargo', ...wings < .15 ? ['ion' as const] : []]
  return { n, elites, themes, rhythm, host, parties, power: strength, heads: total(() => 1),
    rank: clamp(Math.floor((n - 1) / TUNE.gear + watch.gear + (elite ? .5 : 0)), 0, MAX_RANK), drill: clamp(Math.floor((n - 1) / TUNE.drill + watch.gear + (elite ? .35 : 0)), 0, MAX_RANK),
    lore: finer > .02 ? { ...lore, damage: (lore.damage ?? 0) + finer, hp: (lore.hp ?? 0) + finer } : lore, sky: late && (elite || roll() < .45) ? pick(skies, roll) : null,
    rest: n === 1 ? TUNE.start : Math.max(TUNE.hurry.least, (elite ? TUNE.eve : TUNE.rest) - late * TUNE.hurry.rest), last: elite ? null : TUNE.last }
}
export const nameOf = ({ elites, themes }: Pick<Wave, 'elites' | 'themes'>): Text => { const all = elites.length ? elites.map(id => ELITES[id].name) : themes.map(id => THEMES[id].name); return t(all.map(o => o.zh).join('加'), all.map((o, k) => k ? o.en.toLowerCase() : o.en).join(' and ')) }
export const tipOf = ({ elites, themes }: Pick<Wave, 'elites' | 'themes'>): Text => elites.length ? ELITES[elites[0]].tip : THEMES[themes[0]].tip
/** Strength of every kind of unit in a wave, the strongest first. */
export function kindsOf({ parties }: Pick<Wave, 'parties'>): { unit: string; count: number; power: number }[] {
  const all = new Map<string, number>()
  for (const { troops } of parties) for (const { unit, count } of troops) all.set(unit, (all.get(unit) ?? 0) + count)
  return [...all].map(([unit, count]) => ({ unit, count, power: count * powerOf(unit) })).sort((x, y) => y.power - x.power)
}
/** The class that brings most of the strength of a wave, who that is, and its share. */
export function mainOf(wave: Pick<Wave, 'parties' | 'power'>): { klass: Klass; unit: string; share: number } {
  const kinds = kindsOf(wave), all = new Map<Klass, number>()
  for (const { unit, power } of kinds) { const { klass } = unitById.get(unit)!; all.set(klass, (all.get(klass) ?? 0) + power) }
  const [[klass, power]] = [...all].sort((x, y) => y[1] - x[1])
  return { klass, unit: kinds.find(o => unitById.get(o.unit)!.klass === klass)!.unit, share: power / wave.power }
}

// ---------------------------------------------------------------- what to look out for
export interface Risk { id: string; text: Text }
/** Dangers that come with a kind of unit. */
const RISKY: Readonly<Record<string, Text>> = {
  digger: t('潜地虫会从后排脚下冒出来', 'Burrowers come up right under your back rows'), mantis: t('刀螳跳过前排，直扑后面的人', 'Mantises leap over the front row'), dancer: t('剑舞者跳过前排，落在后排中间', 'Blade dancers land in the middle of your back rows'),
  shade: t('影刃隐着身来，雷达练过扫描才照得出', 'Shades come unseen; only a radar with the sweep drill lights them up'), grappler: t('钩锁机会把后排拽到自己跟前', 'Grapplers drag your back rows to their feet'), hacker: t('骇入机连上一秒，步兵就倒戈', 'One second on a hijacker’s line, and infantry changes sides'),
  stasis: t('静滞场定住一片人，巨兽也动不了', 'A stasis field stops a whole group, giants included'), raiser: t('石柱能把战车和巨兽架在半空', 'Pillars lift tanks and giants off the ground'), monk: t('光浪把阵型一排排推倒', 'Waves of light knock over row after row'),
  brood: t('虫母走一路，小虫孵一路', 'Brood mothers hatch little ones all the way'), splitter: t('裂晶怪打碎一个，蹦出两个小的', 'Break a splitter, and two little ones jump out'), popper: t('爆裂虫冲到脚下才炸，得在远处打爆', 'Poppers go off at your feet: burst them far away'), ember: t('熔心僧的火绕过盾牌', 'The fire of ember monks gets around shields'),
  medic: t('医疗机兵一直把人拉回来，先打掉它', 'Medic mechs keep putting the others back on their feet'), kindler: t('续灯人会扶起刚倒下的人', 'Lamplighters raise whoever has just fallen'), sniper: t('鹰眼专挑重炮和治疗的打', 'Hawkeyes pick off guns and healers'),
  cannon: t('天罚重炮隔着大半个战场开火', 'Judgement guns fire across most of the field'), volcano: t('火山兽的熔岩越过盾墙砸下来', 'Lava from volcano beasts comes down behind the shields'), bloater: t('酸囊虫在地上留下一摊摊酸', 'Bloaters leave pools of acid behind'), sunship: t('日轮舰的光从头顶来，盾挡不住', 'The ray of a sunship comes from above, where no shield is'), thorn: t('近身砍棘晶兽，自己也挨一半', 'Whoever strikes a thornback up close takes half of it himself'),
}
const GIFTS: Readonly<Record<string, Text>> = {
  volley: t('每 9 秒，他们一起多打一轮', 'Every 9 s they all fire one more round'), clutch: t('倒下的虫攒成卵，攒满再来一窝', 'The fallen gather into eggs, and a full clutch hatches'), fall: t('倒下的会炸开，别凑太近', 'They burst when they fall: keep a distance'),
  halo: t('人人有层光盾，不挨打就回满', 'Each wears a shield of light that refills when left alone'), reap: t('你的人倒下，旁边的机械就修好自己', 'When yours fall, the machines beside them repair themselves'),
}
/** What a workshop of theirs has made better, as a word for the forecast. */
export const GAINS: Readonly<Record<Gain, Text>> = { damage: t('伤害', 'damage'), hp: t('生命', 'health'), haste: t('攻速', 'attack speed'), shield: t('护盾', 'shields') }
const AIR = t('从头顶来，近战够不着', 'They come from above, out of reach of blades'), WALL = t('前排举盾，正面的子弹打不进', 'Shields up front stop whatever comes from ahead'), RAIDS = t('有一队冲着你的资源点去', 'One party goes for a place of yours')

// ---------------------------------------------------------------- what a rest offers
export type Family = 'supply' | 'repair' | 'scout' | 'skill'
export const FAMILIES: Readonly<Record<Family, Text>> = { supply: t('补给', 'Supplies'), repair: t('修复', 'Repairs'), scout: t('侦察', 'Scouting'), skill: t('技能', 'Skills') }
const SHAPE: Record<Family, string> = { supply: 'diamond', repair: 'cross', scout: 'circle', skill: 'triangle' }
export type OfferId = 'ore' | 'reserve' | 'shift' | 'weld' | 'masons' | 'medics' | 'outpost' | 'mark' | 'ambush' | 'charge' | 'quick' | 'lesson' | 'tune'
const OFFERS: Readonly<Record<Family, Partial<Record<OfferId, Text>>>> = {
  supply: { ore: t('晶矿箱', 'A crate of crystals'), reserve: t('援兵', 'Reserves'), shift: t('加班', 'Overtime') },
  repair: { weld: t('焊补核心', 'Weld the core'), masons: t('全营检修', 'Repair crew'), medics: t('救护车', 'Ambulances') },
  scout: { outpost: t('前出哨', 'Forward post'), mark: t('画靶子', 'Painted targets'), ambush: t('伏击', 'Ambush') },
  skill: { charge: t('战术全满', 'All charged'), quick: t('快充', 'Fast charging'), lesson: t('老兵带练', 'Veterans teach'), tune: t('校枪', 'Weapons check') },
}
const CLAN = Object.keys(OFFERS) as Family[]
export const OFFER_NAMES = Object.assign({}, ...Object.values(OFFERS)) as Readonly<Record<OfferId, Text>>
export interface Offer {
  id: OfferId; family: Family
  /** What it is called, what one gets, whom it helps, and for how long. */
  name: Text; gain: Text; scope: Text; lasts: Text
  /** The number in `gain`, and for how many waves it lasts: 0 for something that happens once. */
  amount: number; waves: number
}
/** Who comes to help: foot soldiers at first, later something heavier. */
function reserveOf(race: RaceId, after: number, much = 0): { crew: Crew; squads: number } {
  const { builds } = raceById.get(race)!, crew = builds.find(b => b.role === (after < 8 ? 'line' : after < 15 ? 'vehicles' : 'giants'))!.crews![0]
  return { crew, squads: Math.max(1, Math.round(much * budgetOf(after + 1, 'captain') / squadPower(crew))) }
}
const percent = (share: number) => Math.round(share * 100)
/** The three things to choose from after the n-th wave: always out of three different families, none of them twice in a row, and more after an elite wave. */
export function offersOf(rules: EndlessRules, after: number): Offer[] {
  const { seed = 1, race } = rules, more = isElite(after) ? 1.5 : 1, waves = isElite(after) ? 3 : 2, out = turnOf(CLAN, after, seed, 20000)
  const once = t('只这一次', 'Once'), span = t(`接下来 ${waves} 波`, `For the next ${waves} waves`), all = t('全军', 'All troops'), tactics = t('所有战术', 'All tactics')
  return shuffled(CLAN.filter(o => o !== out), diceOf(seed, 21000 + after)).map((family): Offer => {
    const id = turnOf(Object.keys(OFFERS[family]) as OfferId[], after, seed, 22000 + CLAN.indexOf(family) * 1000), base = { id, family, name: OFFER_NAMES[id], amount: 0, waves: 0 }
    switch (id) {
      case 'ore': { const n = Math.round((70 + 14 * after) * more / 5) * 5; return { ...base, amount: n, gain: t(`晶矿 +${n}`, `+${n} crystals`), scope: t('马上入账', 'Credited at once'), lasts: once } }
      case 'reserve': { const { crew, squads } = reserveOf(race, after, .12 * more); return { ...base, amount: squads, gain: t(`${squads} 队${crew.name.zh}马上就到`, `${squads} × ${crew.name.en}, here in a moment`), scope: t('口粮满了也照来', 'Even when there is food for nobody else'), lasts: once } }
      case 'shift': return { ...base, amount: .15, waves, gain: t('兵营出兵快一成半', 'Camps work 15% faster'), scope: t('所有兵营', 'All camps'), lasts: span }
      case 'weld': return { ...base, amount: .1 * more, gain: t(`核心 +${percent(.1 * more)}%`, `Core +${percent(.1 * more)}%`), scope: t('只修核心', 'The core alone'), lasts: once }
      case 'masons': return { ...base, amount: .04 * more, gain: t(`建筑全部修满，核心 +${percent(.04 * more)}%`, `Every building whole again, core +${percent(.04 * more)}%`), scope: t('兵营、炮塔和大厅', 'Camps, towers and halls'), lasts: once }
      case 'medics': return { ...base, amount: 1, gain: t('伤员全治好，护盾补满', 'Everybody healed, shields refilled'), scope: t('场上所有的兵', 'All troops on the field'), lasts: once }
      case 'outpost': return { ...base, amount: waves + 1, waves: waves + 1, gain: t(`后面 ${waves + 1} 波的人数和装备全看清`, `Numbers and gear of the next ${waves + 1} waves`), scope: t('不用等雷达', 'No need to wait for the radar'), lasts: t(`接下来 ${waves + 1} 波`, `For the next ${waves + 1} waves`) }
      case 'mark': return { ...base, amount: .2, waves, gain: t('打每波的主力，伤害 +20%', '+20% damage to the main force of each wave'), scope: all, lasts: span }
      case 'ambush': return { ...base, amount: 260 * more, waves: 1, gain: t('敌人一出裂隙，先挨一轮炮', 'The enemy steps out into a barrage'), scope: t('每条来路各一轮', 'One on every way they take'), lasts: t('只打下一波', 'The next wave only') }
      case 'charge': return { ...base, amount: 1, gain: t('战术马上都能用', 'Every tactic is ready at once'), scope: tactics, lasts: once }
      case 'quick': return { ...base, amount: .6, waves, gain: t('战术充能快六成', 'Tactics charge 60% faster'), scope: tactics, lasts: span }
      case 'lesson': return { ...base, amount: 1, gain: t('人数最多的兵，绝活升一级', 'Your most numerous troops learn the next step of their skill'), scope: t('场上的和后来的都算', 'Those on the field and all to come'), lasts: t('这一班都有效', 'For the whole watch') }
      case 'tune': return { ...base, amount: .1, waves, gain: t('开火快一成', 'Weapons fire 10% faster'), scope: all, lasts: span }
    }
  })
}

// ---------------------------------------------------------------- the watch
/** Some who step out of the rift together and march in step. */
interface Company { at: number; way: number; lane: number; raid: number; power: number; troops: Troop[] }
/** Something that was chosen and lasts for a while: until the wave `till` is over. */
export interface Boon { id: OfferId; till: number; /** What it has added to the own side, to be taken back later. */ key?: keyof Mods; amount: number }
export interface Forecast {
  wave: number; elite: boolean
  /** Seconds until it steps out of the rift; 0 while it is on the field. */
  seconds: number
  name: Text; tip: Text; rhythm: Text
  /** Whose old orders these are. */
  host: RaceId
  /** Where they come from: the share of their strength and the seconds after the first, as soon as that is known. `raid` for those who are after a place, by its number. */
  roads: { way: number; name: Text; x: number; y: number; share: number | null; after: number | null }[]
  raids: { site: number; name: Text; x: number; y: number }[]
  /** Who comes, the strongest first. Count and gear are null until somebody has seen them; `hidden` is how many more kinds there are. */
  kinds: { unit: string; klass: Klass; count: number | null; main: boolean }[]
  hidden: number
  /** Level of their gear, 1 to 4, of their drills, 0 to 3, and what their workshops have added. */
  gear: number | null; drill: number | null; lore: Partial<Record<Gain, number>> | null
  /** Whether a radar or a forward post has seen it all. */
  seen: boolean
  risks: Risk[]
  sky: { id: SkyId; name: Text; tip: Text } | null
  /** Whom to send against the main force, and why. */
  answer: { unit: string; against: string; why: Text } | null
}
export interface Chapter { wave: number; name: Text; elite: boolean; /** From the first step out of the rift until it was over. */ seconds: number; /** Share of the core it has cost. */ core: number; beaten: boolean; took: OfferId | null }
export interface Summary {
  held: number; elites: number; seconds: number
  /** `core` when it has fallen, `left` when the watch was handed over. */
  why: string
  title: Text
  /** What stood on the field at the end. */
  last: { wave: number; name: Text; unit: string; left: number } | null
  /** What has hurt the core most, by number of the unit, -1 for towers and tactics, with its share. */
  hurt: { by: number; share: number }[]
  took: { wave: number; name: Text }[]
  lines: Text[]; advice: Text[]
}

export class Endless extends Mission {
  phase: 'announce' | 'attack' | 'rest' = 'announce'
  /** The wave that is announced or on the field, and how many have been held to the end. */
  wave = 1; held = 0
  coming: Wave
  /** When it steps out, and once it is out, when it has been held at the latest; 0 for an elite wave. */
  due = 0
  /** When it has stepped out, and how much of the core was left then. */
  since = 0; private whole = 1
  /** Whoever has not come out of the rift yet, and everybody of this wave who has, for good (`crowd.idOf`). */
  private pending: Company[] = []
  private members: number[] = []
  /** Strength of the whole wave, and the share of it that is still there. */
  private sent = 1; left = 1
  /** Up to which wave everything is known. */
  read = 0
  boons: Boon[] = []
  /** What was chosen in each rest: after which wave, which of the three, and what it was. */
  taken: { after: number; k: number; id: OfferId }[] = []
  log: Chapter[] = []
  /** How many men are on their way home to change, and how much strength each camp still has to send out again for those who came back, by its number. */
  changing = 0
  private owed = new Map<number, number>()
  /** When the last of a wave has stepped out, or the rest began. */
  private quietAt = 0
  /** Shells that are on their way to the rift, and when stragglers come through the next time. */
  private shells: { at: number; x: number; y: number; amount: number }[] = []
  private trickle = 0

  constructor(run: Run, readonly rules: EndlessRules) { super(run); this.coming = waveOf(rules, 1) }
  override open() { this.due = this.coming.rest; this.battle.sides[0].mods.bounty = POST.salvage; this.equip() }

  // ---- once a step -------------------------------------------------------------------------
  override before() {
    const { battle } = this, { time } = battle, [own] = battle.sides
    if (battle.ticks % 15 === 0) { this.redirect(); this.rally(); this.staff() }
    if (battle.ticks % 5 === 0) { this.change(); this.ebb() }
    if (this.phase !== 'attack') { if (time < this.due) return this.mark(); this.attack() }
    for (const company of this.pending.length ? [...this.pending] : []) if (company.at <= time && this.room(company.troops)) { this.pending.splice(this.pending.indexOf(company), 1); this.members.push(...this.release(company)) }
    if (this.shells.length) {
      const id = own.race.tactics.find(o => o.effect === 'strike')?.id ?? 'orbital'
      for (const shell of this.shells) if (shell.at <= time) battle.strike(0, shell.x, shell.y, 8, shell.amount, id)
      this.shells = this.shells.filter(shell => shell.at > time)
    }
    // An elite wave that is drawn out does not stay alone.
    if (this.coming.elites.length && !this.pending.length && time >= this.trickle) this.follow()
    this.mark()
  }
  /** What all own camps could send in a second, and how much of that there are hands for, in strength. */
  get hands(): { wanted: number; there: number } {
    const { structs, sides: [{ core, race }] } = this.battle, extra = this.boons.reduce((sum, { id, amount }) => id === 'shift' ? sum + amount : sum, 1) * guardOf(race.id, core.level)
    return { wanted: structs.reduce((sum, s) => s.side === 0 && s.def?.crews ? sum + outputOf(s.def, s.level) : sum, 0) * POST.pace * extra, there: POST.hands[core.level - 1] * extra }
  }
  /** What is known of the wave that is announced or on the field, as shares of strength by number of the unit. */
  private get known(): Float32Array {
    const { kinds, seen } = this.forecast, mix = new Float32Array(UNITS.length)
    let all = 0
    // Nobody can count them from afar, but it is plain to see who leads.
    for (const { unit, count, main } of kinds) { const p = seen ? count! * powerOf(unit) : main ? 2 : 1; mix[unitIndex.get(unit)!] = p; all += p }
    for (let k = 0; k < mix.length; k++) mix[k] /= all
    return mix
  }
  /** At night the camps share the hands there are, and whoever answers the wave is staffed first: one more camp gives a choice, but not more soldiers. */
  private staff() {
    const { battle: { structs, sides: [own] }, known, hands: { wanted, there } } = this, extra = there / POST.hands[own.core.level - 1], camps = structs.filter(s => s.side === 0 && !!s.def?.crews)
    own.pace = POST.pace * extra * Math.min(1, there / wanted || 1); own.expects = known
    const weight = camps.map(s => clamp(1 + TUNE.lean * judge(known, squadOf(s)), ...TUNE.hands)), sum = (of: (k: number) => number) => camps.reduce((all, s, k) => all + outputOf(s.def!, s.level) * of(k), 0), even = sum(() => 1) / (sum(k => weight[k]) || 1)
    camps.forEach((s, k) => { s.hands = weight[k] * even })
  }
  /** In a rest the guard changes. Whoever there is too many of for the way the camps are set now walks home, and as much strength as has come home steps out again with the squads that are missing. */
  private change() {
    const { battle, owed, phase } = this, { crowd, field, fight, structs } = battle, { alive, duty, side, type } = crowd, camps = structs.filter(s => s.side === 0 && !!s.def?.crews && !s.special), [gx, gy] = field.rallyAt(0, -1), size = UNITS.length
    const out = (s: Struct) => outputOf(s.def!, s.level) * s.hands, all = camps.reduce((sum, s) => sum + out(s), 0), far = (i: number) => hyp(crowd.x[i] - gx, crowd.y[i] - gy)
    const parts = camps.map(s => { const squad = squadOf(s), whole = squadPower(squad); return squad.troops.map(({ unit, count }) => ({ k: unitIndex.get(unit)!, p: out(s) * count * powerOf(unit) / whole })) })
    // Only those a camp of the player could send take part: hired ones and gifts stay where they are.
    const able = new Set(camps.flatMap(s => s.def!.crews!.flatMap(crew => crew.troops.map(o => unitIndex.get(o.unit)!)))), sends = new Float32Array(size), here = new Float32Array(size)
    for (const list of parts) for (const { k, p } of list) sends[k] += p
    let men = 0, back = 0, every = 0
    for (let i = 0; i < crowd.top; i++) if (alive[i] === LIVING && !side[i] && duty[i] === FRONT) {
      const p = UNITS[type[i]].power
      if (!all) fight.homeward[i] = 0
      else if (!fight.homeward[i]) { if (able.has(type[i])) { here[type[i]] += p; every += p } }
      // The wounded count for less: a change of the guard is no hospital.
      else if (far(i) < TUNE.home) { back += p * crowd.hp[i] / crowd.max[i]; crowd.remove(i) } else { men++; every += p }
    }
    const right = (k: number) => every * sends[k] / (all || 1)
    if (phase !== 'attack' && all && battle.time < this.due - TUNE.late) for (const k of able) {
      const { power } = UNITS[k]
      if (here[k] <= right(k) * (1 + TUNE.slack) + power) continue
      const list: number[] = []
      for (let i = 0; i < crowd.top; i++) if (type[i] === k && alive[i] === LIVING && !side[i] && duty[i] === FRONT && !fight.homeward[i]) list.push(i)
      for (const i of list.sort((a, b) => far(a) - far(b) || a - b)) { if (here[k] - power < right(k)) break; fight.recall(i); here[k] -= power; men++ }
    }
    this.changing = men
    if (back) {
      const claims = parts.map(list => list.reduce((sum, { k, p }) => sum + Math.max(0, right(k) - here[k]) * p / sends[k], 0)), sum = claims.reduce((a, b) => a + b, 0)
      camps.forEach((s, k) => { owed.set(s.id, (owed.get(s.id) ?? 0) + back * (sum ? claims[k] / sum : out(s) / all)) })
    }
    for (const s of camps) {
      const due = owed.get(s.id), squad = squadPower(squadOf(s)) * battle.sides[0].mods.muster, period = periodOf(s.def!, squadOf(s))
      if (!due || s.retool || s.clock >= period) continue
      if (due < squad) { s.clock += period * due / squad; owed.delete(s.id) } else if (battle.feeds(0, squad)) { s.clock += period; owed.set(s.id, due - squad) }
    }
  }
  /** The rift works like a tide: it washes a wave out, and when that one has been held it pulls back whoever is left. */
  private ebb() {
    const { battle: { crowd, fight, field }, phase } = this, [gx, gy] = field.rallyAt(1, -1)
    // Own ones who fight for the other side for a moment stay.
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && !crowd.turnedUntil[i]) {
      if (fight.homeward[i]) { if (hyp(crowd.x[i] - gx, crowd.y[i] - gy) < TUNE.home) crowd.remove(i) } else if (phase === 'rest') { crowd.toFront(i); fight.recall(i, true) }
    }
  }
  /** The line across the road where the own squads halt. It falls back with them when a good part of the enemy is behind it. Once everybody has had time to walk up to it, it goes out to those who hang back with their guns, so nobody can shell the line from out of reach for ever. */
  private rally() {
    const { battle: { crowd, field, fight, time }, phase, due, quietAt } = this, share = new Float32Array(41), { after, pace, far, back } = TUNE.sortie
    let all = 0, seen = 0, k = 0
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.duty[i] === FRONT && crowd.z[i] > -1) {
      const c = Math.min(H - 1, crowd.y[i] | 0) * W + Math.min(W - 1, crowd.x[i] | 0), p = UNITS[crowd.type[i]].power
      if (field.open[c]) { share[(field.way[c] * 40) | 0] += p; all += p }
    }
    while (k < 40 && (seen += share[k]) < all * TUNE.past) k++
    const theirs = k / 40 + .04, out = all > 0 && theirs > POST.line && time > quietAt + after && (phase === 'attack' || time < due - back)
    fight.line = !all ? POST.line : out ? Math.min(fight.line + pace, theirs, far) : clamp(theirs, .1, POST.line)
  }
  /** Keeps the main force marked while somebody has painted it. */
  private mark() { if (this.boons.length && this.boons.some(boon => boon.id === 'mark')) this.battle.sides[0].quarry = mainOf(this.coming).klass }
  private attack() {
    const { battle, coming } = this, { field, time } = battle, ways = waysOf(field), rows = new Map<string, number>()
    this.phase = 'attack'; this.since = time; this.whole = battle.sides[0].core.hp / battle.sides[0].core.max; this.members = []; this.pending = []
    for (const { unit } of kindsOf(coming)) battle.drill(1, unit, coming.drill)
    let raids = 0
    for (const { way, after, raid, troops } of coming.parties) {
      const heads = troops.reduce((sum, o) => sum + o.count, 0), number = raid ? 1 : Math.max(1, Math.ceil(heads / 13)), { lanes } = ways[way]
      for (let k = 0; k < number; k++) {
        const part = troops.map(({ unit, count }) => ({ unit, count: Math.floor(count * (k + 1) / number) - Math.floor(count * k / number) })).filter(o => o.count > 0), key = way + ':' + after, row = rows.get(key) ?? 0
        rows.set(key, row + 1)
        // As many abreast as the way has lanes, the next row a moment later.
        if (part.length) this.pending.push({ at: time + after + Math.floor(row / lanes.length) * 1.3, way, lane: lanes[row % lanes.length], raid: raid ? raids : -1, power: part.reduce((sum, { unit, count }) => sum + count * powerOf(unit), 0), troops: part })
      }
      if (raid) raids++
    }
    this.pending.sort((a, b) => a.at - b.at)
    this.sent = coming.power; this.left = 1
    const end = this.pending[this.pending.length - 1].at
    this.due = coming.last === null ? 0 : end + coming.last; this.trickle = end + TUNE.drag; this.quietAt = end
    const ambush = this.boons.find(boon => boon.id === 'ambush')
    if (ambush) for (const way of new Set(coming.parties.filter(o => !o.raid).map(o => o.way))) { const first = Math.min(...this.pending.filter(o => o.way === way && o.raid < 0).map(o => o.at)), [x, y] = field.at(.88, ways[way].off, ways[way].road); this.shells.push({ at: first + 2.2, x, y, amount: ambush.amount }) }
    this.tell('wave', coming.n, 1)
  }
  /** Sets a company down in front of the rift, each man in his place, and lets it march. */
  private release({ way, lane, raid, troops }: Company): number[] {
    const { battle } = this, { crowd, field, random, sides: [, { stats }] } = battle, { rank } = this.coming, site = raid < 0 ? -1 : this.prey(raid), list: number[] = []
    const { road, off } = site < 0 ? { road: waysOf(field)[way].road, off: field.lanes[lane].off } : { road: 0, off: 0 }, [x, y] = site < 0 ? field.at(.945, off, road) : field.rallyAt(1, site), [ax, ay] = field.ahead[1]
    let n = 0
    for (const { unit, count } of troops) {
      const type = unitIndex.get(unit)!, wide = Math.max(1.1, RADIUS[type] * 2.3)
      for (let k = 0; k < count; k++, n++) {
        const file = (n % 4 - 1.5) * wide, row = -Math.floor(n / 4) * wide * .85, px = x + ax * row - ay * file + (random() - .5) * .4, py = y + ay * row + ax * file + (random() - .5) * .4
        const free = px > 1 && py > 1 && px < W - 1 && py < H - 1 && !field.rock[(py | 0) * W + (px | 0)], i = crowd.spawn(type, 1, free ? px : x, free ? py : y, site < 0 ? FRONT : RAID, site, 0, 0, rank)
        if (i < 0) continue
        if (site < 0) crowd.lane[i] = lane
        list.push(i); stats.made++
      }
    }
    if (site < 0) battle.fight.form(list, x, y)
    battle.witness?.group('task', 1, list, -1, site < 0 ? 'wave' : 'raid')
    return list.map(i => crowd.idOf(i))
  }
  private room(troops: readonly Troop[]) { const { count, most } = this.battle.sides[1]; return count + troops.reduce((sum, o) => sum + o.count, 0) <= most }
  /** The own place that somebody is after: the best one first. */
  private prey(nth = 0) { const list = this.battle.contest.held(0).sort((a, b) => b.level - a.level || a.index - b.index); return list.length ? list[nth % list.length].index : -1 }
  /** Whoever was after a place that is no longer the player's joins the others. */
  private redirect() {
    const { crowd, contest } = this.battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.duty[i] === RAID && contest.sites[crowd.post[i]]?.owner !== 0) crowd.toFront(i)
  }
  private follow() {
    const { battle, coming, rules } = this, ways = waysOf(battle.field), roll = diceOf(rules.seed ?? 1, 40000 + coming.n * 64 + Math.round((this.trickle - this.since) / TUNE.again)), way = Math.floor(roll() * ways.length), { lanes } = ways[way]
    const troops = fill(THEMES.line.mix, Math.max(18, coming.power * TUNE.trickle), 24, [coming.host], 1, roll)
    if (this.room(troops)) this.release({ at: 0, way, lane: pick(lanes, roll), raid: -1, power: 0, troops })
    this.trickle = battle.time + TUNE.again
  }
  /** Strength of the wave that is still there, on the field or in the rift. */
  private strength() {
    const { crowd } = this.battle
    let sum = 0
    for (const company of this.pending) sum += company.power
    for (const id of this.members) { const i = (id - 1) % CAPACITY; if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.idOf(i) === id) sum += UNITS[crowd.type[i]].power }
    return sum
  }
  protected override judge() {
    const { battle } = this
    if (this.phase !== 'attack' || battle.ticks % 6) return
    this.left = this.strength() / this.sent
    if (this.left <= TUNE.beaten || this.due && battle.time >= this.due) this.rest()
  }
  /** This one has been held. The next is announced at once, and there is something to choose from. */
  private rest() {
    const { battle, coming, rules } = this, { core } = battle.sides[0], now = core.hp / core.max
    this.held = this.wave
    this.log.push({ wave: this.wave, name: nameOf(coming), elite: coming.elites.length > 0, seconds: battle.time - this.since, core: Math.max(0, this.whole - now), beaten: this.left <= TUNE.beaten, took: null })
    this.tell('held', this.held)
    this.pending = []; this.members = []
    for (const boon of this.boons.filter(o => o.till <= this.held)) this.expire(boon)
    this.phase = 'rest'; this.wave++
    const next = this.coming = waveOf(rules, this.wave)
    this.due = battle.time + next.rest; this.left = 1
    // Whoever is out already goes on from where he stands.
    this.quietAt = Math.min(this.quietAt, battle.time - TUNE.sortie.after)
    this.equip()
    // The sky comes over the field a little after those it belongs to.
    if (next.sky || battle.sky.def) battle.sky.turn(next.sky, next.rest + 6)
  }
  /** Whose orders are played back from now on, with the gift that is theirs and all they have learned so far. Whoever is on the field already keeps the health he came with. */
  private equip() {
    const { battle: { sides: [, foe], time, crowd }, coming: { host, lore } } = this, race = raceById.get(host)!, { gift } = race, { damage = 0, hp = 0, haste = 0, shield = 0 } = lore
    foe.mods = { ...baseMods(), damage: 1 + damage, hp: 1 + hp, haste: 1 + haste, shield: shield + (gift.kind === 'halo' ? gift.share : 0), raze: POST.plates }
    if (foe.race !== race) {
      foe.race = race
      foe.eggs = foe.heat = 0; foe.volleyAt = gift.kind === 'volley' ? time + gift.every : 0
      foe.tactics = race.tactics.map(def => ({ def, charge: 0 }))
    }
    crowd.refit(1)
  }
  /** Everything about the next wave is known once the ring of the radar has been all the way round. */
  override scanned(_s: Struct, side: Side) { if (!side && this.phase !== 'attack') this.read = Math.max(this.read, this.wave) }

  // ---- what one can choose -----------------------------------------------------------------
  /** What this rest offers, or nothing. */
  get offers(): Offer[] { return this.phase === 'rest' ? offersOf(this.rules, this.held) : [] }
  /** Which of the three has been taken in this rest, or -1. */
  get chosen() { const last = this.taken[this.taken.length - 1]; return this.phase === 'rest' && last?.after === this.held ? last.k : -1 }
  override act(act: string, a = -1): Outcome {
    const { battle } = this
    if (this.state !== 'running') return 'over'
    switch (act) {
      case 'take': {
        if (this.phase !== 'rest') return 'cooling'
        if (this.chosen >= 0) return 'done'
        const offer = this.offers[a]
        if (!offer) return 'unknown'
        this.taken.push({ after: this.held, k: a, id: offer.id }); this.log[this.log.length - 1].took = offer.id
        this.grant(offer)
        this.tell('take', this.held)
        return null
      }
      case 'ready': {
        if (this.phase === 'attack') return 'busy'
        if (this.due <= battle.time + 1.05) return 'done'
        this.due = battle.time + 1
        return null
      }
      case 'leave': this.fail('left'); return null
      default: return 'unknown'
    }
  }
  /** The kind of own soldiers there are most of that still has something to learn, by its number, or -1. */
  private get pupil() {
    const { battle } = this, { race } = battle.sides[0], busy = new Set(battle.structs.flatMap(s => s.side === 0 && s.project ? [s.project.id] : []))
    let best = -1, most = -1
    for (const { id, minor } of race.units) { const k = unitIndex.get(id)!, rank = battle.drillOf(0, k), heads = battle.crowd.census[0][k]; if (!minor && rank < MAX_RANK && researchById.has(drillId(id, rank + 1)) && !busy.has(drillId(id, rank + 1)) && heads > most) { most = heads; best = k } }
    return best
  }
  private lend(id: OfferId, waves: number, key?: Boon['key'], amount = 0) {
    const [own] = this.battle.sides
    if (key) own.mods[key] += amount
    this.boons.push({ id, till: this.held + waves, ...key && { key }, amount })
  }
  private expire(boon: Boon) {
    const [own] = this.battle.sides, { key, amount } = boon
    if (key) own.mods[key] -= amount
    if (boon.id === 'mark') own.quarry = null
    this.boons = this.boons.filter(o => o !== boon)
    this.staff()
  }
  private grant({ id, amount, waves }: Offer) {
    const { battle } = this, [own] = battle.sides, { core } = own, weld = (share: number) => { core.hp = Math.min(core.max, core.hp + core.max * share) }
    switch (id) {
      case 'ore': own.gold += amount; own.stats.earned += amount; battle.note('gold', core.x, core.y, 0, amount); break
      case 'reserve': { const { crew } = reserveOf(own.race.id, this.held), [x, y] = battle.field.at(.1, 0, 0); battle.deploy(0, crew.troops.map(({ unit, count }) => ({ unit, count: count * amount })), x, y, 6, 'task', 'reserve'); break }
      case 'weld': weld(amount); break
      case 'masons': for (const s of battle.structs) if (s.side === 0 && s.kind !== 'core') s.hp = s.max; weld(amount); break
      case 'medics': battle.crowd.heal(0, 1, true, 'tactic'); break
      case 'outpost': this.read = Math.max(this.read, this.held + waves); break
      case 'shift': case 'mark': case 'ambush': this.lend(id, waves, undefined, amount); this.staff(); break
      case 'charge': for (const tactic of own.tactics) tactic.charge = 1; break
      case 'quick': this.lend(id, waves, 'tactic', amount); break
      case 'tune': this.lend(id, waves, 'haste', amount); break
      case 'lesson': { const k = this.pupil; if (k >= 0) { const { id: unit } = UNITS[k], rank = battle.drillOf(0, k) + 1; battle.drill(0, unit, rank); own.done.add(drillId(unit, rank)); own.stats.drills++ } }
    }
  }
  /** Which of the three helps most right now, and why, for a hint on the screen. -1 when there is nothing to choose. */
  get fitting(): { k: number; why: Text } {
    const { offers, battle, coming } = this, { sides: [own], crowd } = battle, core = own.core.hp / own.core.max
    if (!offers.length || this.chosen >= 0) return { k: -1, why: t('', '') }
    let hp = 0, max = 0, broken = 0
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 0) { const p = UNITS[crowd.type[i]].power; hp += crowd.hp[i] / crowd.max[i] * p; max += p }
    for (const s of battle.structs) if (s.side === 0 && s.kind !== 'core') broken += (1 - s.hp / s.max) * s.invested
    const charged = own.tactics.reduce((sum, o) => sum + o.charge, 0), full = !battle.feeds(0, battle.rations(0) * .05), urgent = core < .35 ? 5 : core < .65 ? 2.2 : 1, blind = this.read < this.wave ? 1 : .3
    // Everything in riflemen, roughly.
    const worth = (o: Offer): [number, Text] => {
      const weld = Math.min(o.amount, 1 - core) * 2600 * urgent, hurt = t(`核心只剩 ${percent(core)}%`, `The core is down to ${percent(core)}%`)
      switch (o.id) {
        case 'ore': return [o.amount * (this.wave < 14 ? 1.5 : .9), t('趁早多升一级兵营', 'An early upgrade pays for the whole watch')]
        case 'reserve': return [squadPower(reserveOf(own.race.id, this.held).crew) * o.amount * (max < coming.power * .7 ? 1.7 : 1), t('场上的人不够挡下一波', 'There are too few of yours for the next wave')]
        case 'shift': return [full ? 60 : coming.power * .3, t('口粮还有余，多出点人', 'There is food for more')]
        case 'weld': return [weld, hurt]
        case 'masons': return [weld + broken * .9, broken > 80 ? t('不少建筑破了', 'Many buildings are damaged') : hurt]
        case 'medics': return [max - hp, t(`场上的兵伤了 ${percent(1 - hp / (max || 1))}%`, `Your troops have lost ${percent(1 - hp / (max || 1))}% of their health`)]
        case 'outpost': return [coming.power * .12 * blind, t('看清了再换兵', 'See first, then change your squads')]
        case 'mark': return [coming.power * .2, t(`下一波主力占 ${percent(mainOf(coming).share)}%`, `The main force is ${percent(mainOf(coming).share)}% of the next wave`)]
        case 'ambush': return [coming.power * .16 + 60, t('先打掉一截，少扛一点', 'What falls at the rift never gets here')]
        case 'charge': return [(own.tactics.length - charged) * 90 + coming.power * .03, t('战术都还没充好', 'Your tactics are far from charged')]
        case 'quick': return [120 + coming.power * .08, t('下两波多放几次战术', 'A few more tactics in the next waves')]
        case 'lesson': { const k = this.pupil; return [k < 0 ? 0 : 90 + max * .16, k < 0 ? t('都练到头了', 'Nothing left to learn') : t(`现在人最多的是${UNITS[k].name.zh}`, `Most of your troops right now: ${UNITS[k].name.en}`)] }
        case 'tune': return [max * .22, t(`场上 ${own.count} 人都用得上`, `All ${own.count} on the field get it`)]
      }
    }
    const list = offers.map(worth), k = list.reduce((best, [value], n) => value > list[best][0] ? n : best, 0)
    return { k, why: list[k][1] }
  }

  // ---- what is known about the next one ----------------------------------------------------
  /** The wave that is announced or on the field, as far as it is known. */
  get forecast(): Forecast { return this.foresee(this.coming) }
  /** All waves of which everything is known already, the next one first. */
  get ahead(): Forecast[] { const list = [this.forecast]; for (let n = this.wave + 1; n <= this.read; n++) list.push(this.foresee(waveOf(this.rules, n))); return list }
  private foresee(wave: Wave): Forecast {
    const { battle } = this, { field, contest, time } = battle, ways = waysOf(field), kinds = kindsOf(wave), main = mainOf(wave), here = wave.n === this.wave, out = here && this.phase === 'attack', seen = out || wave.n <= this.read
    // From afar one sees who leads: the main force, and in an elite wave the second one as well.
    const plain = kinds.filter(o => unitById.get(o.unit)!.klass === main.klass || wave.elites.length > 0 && o === kinds.find(p => unitById.get(p.unit)!.klass !== main.klass)), shown = seen ? kinds : plain, among = castOf(battle, 0)
    const roads = [...new Set(wave.parties.filter(o => !o.raid).map(o => o.way))].map(way => { const mine = wave.parties.filter(o => o.way === way && !o.raid), { road, off, name } = ways[way], [x, y] = field.at(.86, off, road); return { way, name, x, y, share: seen ? mine.reduce((sum, { troops }) => sum + troops.reduce((s, o) => s + o.count * powerOf(o.unit), 0), 0) / wave.power : null, after: seen ? Math.min(...mine.map(o => o.after)) : null } })
    const raiding = wave.parties.filter(o => o.raid).length, raids = seen ? [...new Set(Array.from({ length: raiding }, (_, k) => this.prey(k)))].filter(k => k >= 0).map(site => { const { x, y, def } = contest.sites[site]; return { site, name: def.name, x, y } }) : []
    const risks: Risk[] = [], share = (test: (klass: Klass) => boolean) => shown.reduce((sum, o) => sum + (test(unitById.get(o.unit)!.klass) ? o.power : 0), 0) / wave.power
    if (share(k => k === 'air') > .2) risks.push({ id: 'air', text: AIR })
    for (const { unit } of shown) if (RISKY[unit]) risks.push({ id: unit, text: RISKY[unit] })
    if (share(k => k === 'shield') > .24) risks.push({ id: 'wall', text: WALL })
    if (raids.length) risks.push({ id: 'raid', text: RAIDS })
    if (seen && !wave.elites.length && wave.rhythm !== 'one') risks.push({ id: wave.rhythm, text: RHYTHMS[wave.rhythm].tip })
    const better = Object.entries(wave.lore) as [Gain, number][]
    if (seen && better.length) risks.push({ id: 'lore', text: t(`装备改良过：${better.map(([key, v]) => `${GAINS[key].zh} +${percent(v)}%`).join('，')}`, `Improved by their workshops: ${better.map(([key, v]) => `+${percent(v)}% ${GAINS[key].en}`).join(', ')}`) })
    risks.push({ id: 'gift', text: GIFTS[raceById.get(wave.host)!.gift.kind] })
    const [best] = rivals(unitIndex.get(main.unit)!, among).bad, sky = wave.sky && skyById.get(wave.sky)!
    return { wave: wave.n, elite: wave.elites.length > 0, seconds: out ? 0 : here ? Math.max(0, this.due - time) : 0, name: nameOf(wave), tip: tipOf(wave), rhythm: RHYTHMS[wave.rhythm].name, host: wave.host, roads, raids,
      kinds: shown.map(({ unit, count }) => ({ unit, klass: unitById.get(unit)!.klass, count: seen ? count : null, main: unit === main.unit })), hidden: kinds.length - shown.length, gear: seen ? wave.rank + 1 : null, drill: seen ? wave.drill : null, lore: seen ? wave.lore : null, seen, risks,
      sky: sky ? { id: sky.id, name: sky.name, tip: sky.tip } : null, answer: best === undefined ? null : { unit: UNITS[best].id, against: main.unit, why: whyOf(best, unitIndex.get(main.unit)!) } }
  }
  /** What the radar would change to answer the wave that is announced, as far as it is known: the same buttons as in any other battle. */
  answers(): Advice[] { return advise(this.battle, 0, this.known) }

  // ---- for the screen ----------------------------------------------------------------------
  goals(): Goal[] {
    const { battle, wave, coming, phase } = this, left = Math.max(0, this.due - battle.time), elite = coming.elites.length > 0, name = nameOf(coming), next = Math.ceil((this.held + 1) / 5) * 5
    const main: Goal = phase === 'attack' ? { text: elite ? t(`打掉第 ${wave} 波精英：${name.zh}`, `Beat elite wave ${wave}: ${name.en}`) : t(`第 ${wave} 波，${name.zh}：打掉，或撑到退潮`, `Wave ${wave}, ${name.en.toLowerCase()}: beat it or hold until it ebbs`), state: 'open', share: clamp((1 - this.left) / (1 - TUNE.beaten), 0, 1), ...!elite && { left } }
      : { text: elite ? t(`第 ${wave} 波是精英：${name.zh}`, `Wave ${wave} is an elite one: ${name.en}`) : t(`第 ${wave} 波快到了：${name.zh}`, `Wave ${wave} is on its way: ${name.en}`), state: 'open', left }
    const list: Goal[] = [main]
    if (phase === 'rest') list.push({ text: t('休整：三样里选一样', 'Rest: take one of three'), state: this.chosen < 0 ? 'open' : 'done', left })
    list.push({ text: t(`守住的波数，第 ${next} 波是精英`, `Waves held; wave ${next} is an elite one`), state: 'open', done: this.held, of: next })
    return list
  }
  override spots(): Spot[] {
    const { forecast: { roads, raids, seconds, kinds }, phase, wave, coming } = this, main = unitById.get(kinds[0].unit)!.name, share = phase === 'attack' ? undefined : clamp(1 - seconds / coming.rest, 0, 1)
    return [...roads.map((road): Spot => ({ key: 'way-' + road.way, x: road.x, y: road.y, r: 5, kind: 'danger', name: road.name, state: phase === 'attack' ? 'active' : 'idle', ...share !== undefined && { share },
      note: road.share === null ? t(`第 ${wave} 波从这边来，${main.zh}打头`, `Wave ${wave} comes this way, ${main.en} first`) : t(`第 ${wave} 波的 ${percent(road.share)}% 从这边来${road.after ? `，晚 ${Math.round(road.after)} 秒` : ''}`, `${percent(road.share)}% of wave ${wave} comes this way${road.after ? `, ${Math.round(road.after)} s later` : ''}`) })),
    ...raids.map((raid): Spot => ({ key: 'raid-' + raid.site, x: raid.x, y: raid.y, r: 6.5, kind: 'guard', name: raid.name, state: phase === 'attack' ? 'active' : 'idle', note: t('有一队要来抢这里', 'One party is coming for this') }))]
  }
  override choices(): Choice[] {
    const { phase, chosen, battle, offers } = this
    if (phase === 'attack' || this.state !== 'running') return []
    const pupil = offers.some(o => o.id === 'lesson') ? this.pupil : -1
    return [...offers.map(({ id, family, name, gain, lasts }, k): Choice => { const who = id === 'lesson' && pupil >= 0 && chosen < 0 ? t(`（${UNITS[pupil].name.zh}）`, ` (${UNITS[pupil].name.en})`) : t('', ''); return { act: 'take', a: k, name, tip: t(`${gain.zh}${who.zh}。${lasts.zh}`, `${gain.en}${who.en}. ${lasts.en}`), ready: chosen < 0, chosen: chosen === k, glyph: SHAPE[family] } }),
      { act: 'ready', name: t('现在就开始', 'Begin now'), tip: t('不等了，让他们来', 'No need to wait for them'), ready: this.due > battle.time + 1.05, glyph: 'square' }]
  }
  /** What was chosen before and still works, with the last wave it is good for. */
  get running(): { id: OfferId; name: Text; note: Text }[] {
    return this.boons.map(({ id, till }) => ({ id, name: OFFER_NAMES[id], note: t(`到第 ${till} 波为止`, `Until wave ${till} is over`) }))
  }
  /** How the watch went, for the card at the end. The record itself is kept elsewhere. */
  summary(): Summary {
    const { battle, held, coming, log, taken } = this, main = mainOf(coming), hurt = breakers(battle, 0).slice(0, 3), left = this.why === 'left', out = this.phase === 'attack', elites = log.filter(o => o.elite).length, name = nameOf(coming), lines: Text[] = [], tips: Text[] = [], full = ({ zh, en }: Text) => t(zh + '。', en + '.')
    const last = out ? { wave: coming.n, name, unit: main.unit, left: this.left } : null, foe = unitById.get(main.unit)!.name
    lines.push(held ? t(`守住 ${held} 波${elites ? `，打掉 ${elites} 次精英` : ''}`, `${held} wave${held > 1 ? 's' : ''} held${elites ? `, ${elites} of them elite` : ''}`) : t('第一波还没守完', 'The first wave was not over yet'))
    if (last) lines.push(t(`第 ${last.wave} 波「${name.zh}」还剩 ${percent(last.left)}%，主力是${foe.zh}${coming.elites.length ? '。精英没打掉，不算守住' : ''}`, `${percent(last.left)}% of wave ${last.wave} was left: ${name.en}, led by the ${foe.en}${coming.elites.length ? '. An elite wave only counts once beaten' : ''}`))
    if (hurt.length) { const who = hurt.slice(0, 2).map(({ by, share }) => { const o = by < 0 ? t('炮塔和战术', 'towers and tactics') : UNITS[by].name; return t(`${o.zh} ${percent(share)}%`, `${o.en} ${percent(share)}%`) }); lines.push(t(`核心主要伤在：${who.map(o => o.zh).join('，')}`, `What hurt the core: ${who.map(o => o.en).join(', ')}`)) } else lines.push(t('核心没被碰过', 'Nobody has touched the core'))
    const worst = log.reduce<Chapter | null>((most, o) => o.core > (most?.core ?? .04) ? o : most, null)
    if (worst) lines.push(t(`最疼的是第 ${worst.wave} 波「${worst.name.zh}」，核心少了 ${percent(worst.core)}%`, `Wave ${worst.wave} hurt most: ${worst.name.en} took ${percent(worst.core)}% of the core`))
    // First of all an answer to whoever stood there at the end, then what is true of every battle.
    const { answer } = this.foresee(coming)
    if (answer && (last || !left)) { const own = unitById.get(answer.unit)!.name, camp = battle.sides[0].race.builds.find(b => b.crews?.some(c => c.troops.some(o => o.unit === answer.unit)))?.name; tips.push(full(t(`对付${foe.zh}，让${camp?.zh ?? '兵营'}出${own.zh}：${answer.why.zh}`, `Against ${foe.en}, have the ${camp?.en ?? 'camp'} send ${own.en}: ${answer.why.en}`))) }
    if (taken.length < held - 1) tips.push(full(t(`有 ${held - taken.length} 次休整什么都没选`, `Nothing was chosen in ${held - taken.length} rests`)))
    for (const o of advice(battle, 0)) if (tips.length < 3 && !tips.some(p => p.zh.slice(0, 6) === o.zh.slice(0, 6))) tips.push(o)
    return { held, elites, seconds: battle.time, why: this.why, title: left ? t('交班了', 'Handed over') : t('核心灭了', 'The core went dark'), last, hurt, took: taken.map(({ after, id }) => ({ wave: after, name: OFFER_NAMES[id] })), lines: lines.map(full), advice: tips }
  }
}
