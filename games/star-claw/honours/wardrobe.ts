// What medals are good for: ranks and things to wear. All of it is for the eye. No item changes a number of any battle.
import { t, type Text } from '../../../src/web/minigames/star-claw/types'
import { DEEDS, MERIT, medalId, medalOf, metalOf, reached, type World } from './deeds'
import { EMBLEMS, type EmblemId } from './emblems'

export const SLOTS = ['paint', 'beam', 'ornament', 'flag', 'emblem', 'victory', 'frame', 'title'] as const
export type Slot = typeof SLOTS[number]
export const SLOT_NAMES: Record<Slot, Text> = { paint: t('军团涂装', 'Paint'), beam: t('弹道光色', 'Shot colour'), ornament: t('核心装饰', 'Core ornament'), flag: t('基地旗帜', 'Banner'), emblem: t('军团徽记', 'Emblem'), victory: t('胜利特效', 'Victory show'), frame: t('头像框', 'Frame'), title: t('称号', 'Title') }
export type OrnamentId = 'lanterns' | 'crystals' | 'orbit' | 'claws' | 'beacon' | 'moons'
export type FlagId = 'pennant' | 'banner' | 'swallow' | 'twin' | 'sail'
export type VictoryId = 'salute' | 'lanterns' | 'aurora' | 'meteors' | 'claw'
export interface Item {
  /** `slot/name`. */
  id: string; slot: Slot; name: Text
  /** The medal it comes with, `deed:tier`, or `rank:n`. */
  from: string
  /** Colours: of the armour and its lamps, or of the shots. */
  paint?: string; lamp?: string; beam?: string
}
const item = (slot: Slot, name: string, zh: string, en: string, from: string, more: Partial<Item> = {}): Item => ({ id: slot + '/' + name, slot, name: t(zh, en), from, ...more })

export const RANKS: readonly { merit: number; name: Text }[] = [
  { merit: 0, name: t('列兵', 'Private') }, { merit: 8, name: t('军士', 'Sergeant') }, { merit: 22, name: t('尉官', 'Lieutenant') }, { merit: 50, name: t('校官', 'Major') },
  { merit: 95, name: t('舰长', 'Captain') }, { merit: 155, name: t('将军', 'General') }, { merit: 225, name: t('统帅', 'Marshal') }, { merit: 300, name: t('星爪元帅', 'Marshal of the Star Claw') },
]
const sign = (id: EmblemId, from: string) => item('emblem', id, EMBLEMS[id].name.zh, EMBLEMS[id].name.en, from)
export const ITEMS: readonly Item[] = [
  // Quiet colours that can never be taken for the red of the enemy or the amber of nobody's troops.
  item('paint', 'glacier', '冰川', 'Glacier', 'tale-human:2', { paint: '#6db3cf', lamp: '#dcf6ff' }), item('paint', 'ash', '霜灰', 'Hoarfrost', 'tale-swarm:2', { paint: '#a9b3bf', lamp: '#d9ecff' }), item('paint', 'pearl', '月白', 'Moonlight', 'tale-radiant:2', { paint: '#c9d6ec', lamp: '#ffffff' }),
  item('paint', 'steel', '墨钢', 'Ink steel', 'tale-dark:2', { paint: '#4a6590', lamp: '#8fd2f0' }), item('paint', 'iris', '鸢尾', 'Iris', 'tale-meteor:2', { paint: '#8d7fd6', lamp: '#d8ceff' }), item('paint', 'glaze', '青釉', 'Celadon', 'steep:1', { paint: '#2e93b0', lamp: '#b4f1f2' }), item('paint', 'night', '靛夜', 'Indigo night', 'pairs:2', { paint: '#5457c8', lamp: '#b8c0ff' }),
  item('beam', 'frost', '霜白', 'Frost', 'cast:1', { beam: '#d5ecff' }), item('beam', 'azure', '湛蓝', 'Azure', 'tactics:2', { beam: '#4c9dff' }), item('beam', 'violet', '暮紫', 'Dusk violet', 'styles:2', { beam: '#9d86f2' }), item('beam', 'lagoon', '深海青', 'Lagoon', 'skies:2', { beam: '#42bccb' }),
  item('ornament', 'lanterns', '星灯', 'Star lanterns', 'tales:1'), item('ornament', 'crystals', '晶簇', 'Crystal ring', 'sites:2'), item('ornament', 'orbit', '轨道环', 'Orbit rings', 'raised:2'), item('ornament', 'claws', '星爪拱', 'Claw arch', 'tales:2'), item('ornament', 'beacon', '灯塔', 'Beacon', 'brink:2'), item('ornament', 'moons', '双月', 'Twin moons', 'voyages:2'),
  item('flag', 'pennant', '三角旗', 'Pennant', 'ground:1'), item('flag', 'banner', '长幡', 'Long banner', 'taken:2'), item('flag', 'swallow', '燕尾旗', 'Swallowtail', 'most:2'), item('flag', 'twin', '双联旗', 'Twin colours', 'made:2'), item('flag', 'sail', '星帆', 'Star sail', 'flags:1'),
  sign('claw', 'wins:1'), sign('ship', 'tale-human:1'), sign('nest', 'tale-swarm:1'), sign('lamp', 'tale-radiant:1'), sign('edge', 'tale-dark:1'), sign('comet', 'tale-meteor:1'), sign('crown', 'allround:1'), sign('tower', 'guns:1'), sign('hex', 'codex:2'),
  item('victory', 'salute', '礼炮', 'Salute', 'wins:2'), item('victory', 'lanterns', '万灯升空', 'Rising lanterns', 'stars:2'), item('victory', 'aurora', '极光', 'Aurora', 'storm:1'), item('victory', 'meteors', '流星雨', 'Meteor shower', 'summit:1'), item('victory', 'claw', '星爪裂空', 'The claw', 'band:2'),
  item('frame', 'iron', '铁框', 'Iron frame', 'rank:1'), item('frame', 'silver', '银框', 'Silver frame', 'rank:2'), item('frame', 'wing', '飞翼框', 'Winged frame', 'rank:3'), item('frame', 'claw', '利爪框', 'Clawed frame', 'rank:4'), item('frame', 'ray', '日芒框', 'Radiant frame', 'rank:5'), item('frame', 'crystal', '星晶框', 'Star crystal frame', 'rank:6'),
  item('title', 'recruit', '星爪新兵', 'Star Claw recruit', 'lessons:1'), item('title', 'human', '归航者', 'Homebound', 'master-human:2'), item('title', 'swarm', '虫群之友', 'Friend of the swarm', 'master-swarm:2'), item('title', 'radiant', '点灯人', 'Lamplighter', 'master-radiant:2'), item('title', 'dark', '最后一班', 'Last on shift', 'master-dark:2'), item('title', 'meteor', '追彗星的人', 'Comet chaser', 'master-meteor:2'),
  item('title', 'stars', '摘星手', 'Star picker', 'stars:3'), item('title', 'giants', '驯兽师', 'Giant tamer', 'giants:2'), item('title', 'engineer', '总工程师', 'Chief engineer', 'raised:3'), item('title', 'thrift', '精打细算', 'Penny-wise', 'poor:1'), item('title', 'phoenix', '不死鸟', 'Phoenix', 'brink:3'), item('title', 'storm', '风暴老手', 'Storm hand', 'skies:1'),
  item('title', 'voyager', '远行者', 'Far traveller', 'voyages:1'), item('title', 'scholar', '军团学者', 'Legion scholar', 'codex:3'), item('title', 'rival', '传说终结者', 'Legend breaker', 'band:3'), item('title', 'boss', '甩手掌柜', 'Hands-off boss', 'asleep:1'), item('title', 'marshal', '星爪元帅', 'Marshal of the Star Claw', 'rank:7'),
]
export const itemById = new Map(ITEMS.map(o => [o.id, o]))
const byMedal = new Map(ITEMS.map(o => [o.from, o]))
export const rewardOf = (medal: string) => byMedal.get(medal)

/** What the medals that have been won add up to. */
export const meritOf = (world: World) => Object.keys(world.ledger.won).reduce((all, id) => { const medal = medalOf(id); return medal ? all + MERIT[metalOf(medal.deed, medal.tier)] : all }, 0)
export const TOP_MERIT = DEEDS.reduce((all, deed) => all + deed.goals.reduce((sum, _, k) => sum + MERIT[metalOf(deed, k + 1)], 0), 0)
export const rankOf = (merit: number) => RANKS.reduce((best, o, n) => merit >= o.merit ? n : best, 0)
/** Whether the medal or rank an item comes with has been reached. */
export const earned = (world: World, { from }: Item, rank = rankOf(meritOf(world))) => from.startsWith('rank:') ? rank >= +from.slice(5) : from in world.ledger.won
/** Rewards that wait to be fetched. */
export function waiting(world: World): Item[] { const rank = rankOf(meritOf(world)); return ITEMS.filter(o => !world.ledger.got.includes(o.id) && earned(world, o, rank)) }
/** Medals that are due but have not been handed out yet. */
export const due = (world: World): string[] => DEEDS.flatMap(deed => Array.from({ length: reached(deed, world) }, (_, k) => medalId(deed, k + 1))).filter(id => !(id in world.ledger.won))
