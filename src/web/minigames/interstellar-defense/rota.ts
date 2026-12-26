// The night rota. It goes up on the wall once the last watch of the story has been handed over: every round has five watches at the gate, one with each people,
// the same for everybody, each with a number of waves to hold and a night order that takes away something one is used to. Whoever holds that many gets a stamp,
// and with five stamps the next round goes up. Round and people decide everything here; nothing is drawn by lot while somebody looks.
import { LAYOUTS, MAPS } from './maps'
import type { EndlessRules } from './plan'
import type { Voice } from './story/types'
import { t, type Feature, type RaceId, type Text } from './types'
import { seeded } from '../star-claw/dice'

export interface NightOrder { id: string; name: Text; /** Why it is so tonight, and what it means. */ note: Text; closed: readonly Feature[] }
export const ORDERS: readonly NightOrder[] = [
  { id: 'radar', name: t('雷达在校准', 'The radar is being tuned'), closed: ['radar'],
    note: t('零七把雷达拆下来校准，天亮才装得回去。想看清下一波，只能靠休整里的「前出哨」。', 'Zero-Seven has taken the radar apart and will not have it back together before dawn. Only a forward post, chosen in a rest, tells you more about the next wave.') },
  { id: 'roster', name: t('换编表锁着', 'The change-over sheet is locked away'), closed: ['crews'],
    note: t('老山把换编表锁进柜子，忘了钥匙放哪。今晚兵营只出第一种编制，要克制谁，就得另盖兵营。', 'Old Mountain has locked the change-over sheet away and cannot find the key. Camps send their first squad only, so whoever wants to counter somebody has to put up another camp.') },
  { id: 'hush', name: t('孩子们刚睡着', 'The children have just gone to sleep'), closed: ['strike', 'drop'],
    note: t('小回的弟弟妹妹刚睡下。轰击和空降会震地，今晚都不许放，另外两个战术照常。', 'Echo’s little brothers and sisters have just gone to sleep. Bombardments and landings shake the ground, so neither is allowed tonight. The other two tactics work as always.') },
  { id: 'breakfast', name: t('教官吃早饭去了', 'The drill master is at breakfast'), closed: ['drill'],
    note: t('早饭提前开了，没人在兵营里教绝活。只有休整时选到「老兵带练」，才学得会一样。', 'Breakfast came early, and nobody in the camps teaches any drills. Only “Veterans teach”, chosen in a rest, still does.') },
  { id: 'lent', name: t('重家伙借走了', 'The heavy gear is on loan'), closed: ['giants', 'dome', 'doom'],
    note: t('隔壁的门也在交班，借走了巨型兵、穹顶和最大的炮塔。今晚靠步兵、战车和飞行兵守。', 'The gate next door is handing over as well and has borrowed the giants, the dome and the biggest tower. Tonight it is infantry, vehicles and fliers.') },
]
/** How hard the rounds are, one after the other: difficulty and waves to hold. Every fifth wave is an elite one and only counts once it has been beaten. The last line goes on for good. */
export const ROUNDS: readonly (readonly [band: string, goal: number])[] = [['cadet', 5], ['soldier', 5], ['soldier', 10], ['captain', 10], ['captain', 15], ['admiral', 10], ['admiral', 15], ['legend', 10]]

/** What they say when they sign, and when there is nothing to sign yet. */
export const WORDS: Readonly<Record<RaceId, { done: Text; missed: Text }>> = {
  human: { done: t('签好了。炉子还热着，先去吃碗面。', 'Signed. The stove is still warm, so have some noodles first.'), missed: t('名字先空着，笔我给你留在这里。', 'I’ll leave the line empty. The pen stays here for you.') },
  swarm: { done: t('我一波一波数着呢，一波都没漏！', 'I counted them, wave by wave, and not one got past!'), missed: t('没关系，我把歌再练一遍，你也再来一遍。', 'Never mind. I’ll practise my song again, and you have another go.') },
  radiant: { done: t('旧账上又划掉一笔，这笔是你还的。', 'One more line struck off the old debt, and this one you paid.'), missed: t('这一笔先记着，不算利息。', 'I will write it down for now. No interest.') },
  dark: { done: t('记录：守住了。附注：我很高兴。', 'Log: held. Note: I am glad.'), missed: t('记录：没到数。附注：先看是谁打破了核心，再选兵营。', 'Log: goal not reached. Note: see who broke the core, then choose the camps.') },
  meteor: { done: t('老山也看见啦，它说你守得比石头还稳。', 'Old Mountain saw it too. It says you stood firmer than a stone.'), missed: t('石头也会滚下山的，再爬一次就好啦。', 'Stones roll down the hill too. Just climb it again.') },
}
export interface Shift { round: number; race: RaceId; who: Voice; map: string; layout: number; seed: number; band: string; goal: number; order: NightOrder }
/** In the order in which they stand on the sheet. */
const SEATS: readonly (readonly [RaceId, Voice])[] = [['human', 'cendeng'], ['swarm', 'xiaohui'], ['radiant', 'xianzhao'], ['dark', 'lingqi'], ['meteor', 'shanya']]
export const SHIFTS = SEATS.length, LAST_ROUND = 999
const sheets = new Map<number, readonly Shift[]>()
/** The five watches of a round, from 1. In five rounds in a row every people gets each of the orders once, and nobody stands on the same ground twice in a round. */
export function shiftsOf(round: number): readonly Shift[] {
  const known = sheets.get(round); if (known) return known
  const roll = seeded(round * 7919 + 4027), [band, goal] = ROUNDS[Math.min(round, ROUNDS.length) - 1], fields = MAPS.map(o => o.id)
  for (let n = fields.length - 1; n > 0; n--) { const m = Math.floor(roll() * (n + 1)); [fields[n], fields[m]] = [fields[m], fields[n]] }
  const sheet = SEATS.map(([race, who], k): Shift => ({ round, race, who, map: fields[k], layout: Math.floor(roll() * LAYOUTS), seed: round * 100 + k + 1, band, goal, order: ORDERS[(k + round - 1) % ORDERS.length] }))
  sheets.set(round, sheet)
  return sheet
}
export const rulesOfShift = ({ round, race, map, layout, band, seed }: Shift): EndlessRules => ({ race, map, layout, band, seed, shift: round })
/** The watch on the sheet that these rules are for. Whoever has bent them has a watch like any other. */
export function shiftOf(rules: EndlessRules): Shift | null {
  if (!rules.shift || !Number.isInteger(rules.shift) || rules.shift < 1 || rules.shift > LAST_ROUND) return null
  return shiftsOf(rules.shift).find(o => o.race === rules.race && o.map === rules.map && o.layout === rules.layout && o.band === rules.band && o.seed === rules.seed) ?? null
}

/** When each watch was stamped, by round and people: `3|dark`. */
export type Stamps = Readonly<Record<string, number>>
export const stampKey = ({ round, race }: Pick<Shift, 'round' | 'race'>) => round + '|' + race
export const stamped = (stamps: Stamps, round: number): Shift[] => shiftsOf(round).filter(o => stamps[stampKey(o)])
/** The round that is up now: the first one with an empty field. */
export function roundNow(stamps: Stamps): number { let round = 1; while (round < LAST_ROUND && stamped(stamps, round).length === SHIFTS) round++; return round }
const races = new Set<string>(SEATS.map(([race]) => race))
/** Only what can be a stamp, from something that was stored or came in from elsewhere. */
export function soundStamps(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (raw && typeof raw === 'object') for (const [key, at] of Object.entries(raw as Record<string, unknown>)) {
    const [round, race, ...rest] = key.split('|'), n = Number(round)
    if (!rest.length && Number.isInteger(n) && String(n) === round && n >= 1 && n <= LAST_ROUND && races.has(race) && typeof at === 'number' && Number.isFinite(at) && at > 0) out[key] = Math.min(at, 1e14)
  }
  return out
}
