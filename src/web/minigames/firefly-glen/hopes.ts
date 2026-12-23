// What the town looks forward to. Three of these are open at a time in the free valley; each counts from the day it was
// set, so there is always something nearly done.
import type { Glen, GoalKind } from './core'
import { T, type Text } from './words'

export type HopeDef = { key: string; kind: GoalKind; id?: string; text: Text; /** Counts from the day it was set; otherwise it looks at what the town has. */ count: boolean; n: (g: Glen) => number; ok?: (g: Glen) => boolean }
const hope = (key: string, kind: GoalKind, zh: string, en: string, n: HopeDef['n'], ok?: HopeDef['ok'], more: Partial<HopeDef> = {}): HopeDef => ({ key, kind, text: T(zh, en), count: true, n, ok, ...more })
const season = (g: Glen) => Math.floor((g.t / 1440 - g.late) / 4) % 4
export const HOPES: readonly HopeDef[] = [
  hope('grant', 'grant', '实现 {n} 个心愿', 'Grant {n} wishes', g => 3 + g.stage * 2),
  hope('gather', 'gather', '收集 {n} 只萤火虫', 'Gather {n} fireflies', g => 30 + g.stage * 20),
  hope('harvest', 'harvest', '收获 {n} 份粮食', 'Harvest {n} food', g => 25 + g.stage * 10, g => season(g) < 2),
  hope('build', 'build', '建成 {n} 样新东西', 'Finish {n} building projects', () => 2, g => g.offers.length > 1),
  hope('homes', 'homes', '盖起 {n} 座新屋', 'Build {n} new [home|homes]', () => 1, g => g.offers.includes('cottage')),
  hope('raise', 'raise', '翻修 {n} 处地方', 'Do up {n} [place|places]', g => 1 + (g.stage > 2 ? 1 : 0), g => g.crafts >= 4 && [...g.built, ...g.works].filter(b => b !== 'tower' && b !== 'altar' && (g.tiers[b] ?? 1) < 3).length > 2),
  hope('deco', 'deco', '添 {n} 件装饰', 'Put up {n} decorations', () => 2, g => Object.keys(g.decos).length < 10 + g.stage * 6),
  hope('friends', 'friends', '镇上多 {n} 对朋友', '{n} more pairs of friends', () => 3, g => g.folk.length > 8),
  hope('dear', 'dear', '镇上多 {n} 对挚友', '{n} more pair of dear friends', () => 1, g => g.folk.length > 10),
  hope('story', 'story', '看完一个约定', 'See a promise through', () => 1, g => !!g.story),
  hope('dream', 'dream', '陪一个人实现梦想', 'Help somebody\'s dream come true', () => 1, g => !!g.dream),
  hope('guest', 'guest', '答复 {n} 位访客', 'Answer {n} visitors', () => 2, g => g.t - g.t0 > 1440 * 5),
  hope('rainbow', 'rainbow', '架起 {n} 道彩虹', 'Make {n} rainbows', () => 2, g => season(g) < 2),
  hope('lantern', 'lantern', '节日里放 {n} 盏灯', 'Let {n} festival lanterns go', () => 15),
  hope('loft', 'loft', '给 {n} 处屋子添一层楼，或者一院花', 'Give {n} [house|houses] a new floor or a garden', g => g.stage > 4 ? 2 : 1),
  // Whether the tree, the omens and the main buildings are ready for these is decided in `growth`.
  hope('bough', 'bough', '让大树长出新枝', 'Grow a bough of the great tree', () => 1),
  hope('form', 'form', '让大树再长大一次', 'Help the great tree outgrow itself', () => 1),
  hope('ring', 'ring', '让大树再添 {n} 圈年轮', 'Help the great tree put on {n} [ring|rings]', () => 1),
  hope('omen', 'omen', '迎来一个好兆头，或者让它长大', 'Welcome a good omen, or help one grow', () => 1),
  hope('main', 'main', '让一座主建筑再高一级', 'Raise a main building by one level', () => 1),
  hope('crafts', 'crafts', '做出 {n} 份手作', 'Make {n} handicrafts', g => 8 + g.stage * 8, g => (g.tally.crafts ?? 0) > 6),
  hope('skilled', 'skilled', '有 {n} 个人手艺长进', '{n} people get better at their trade', () => 2, g => g.folk.length > 10),
  hope('star', 'star', '点亮 {n} 颗星', 'Light {n} stars', () => 3, g => !!g.mains.dome),
  hope('trade', 'trade', '和云船做 {n} 笔买卖', 'Trade with skyboats {n} times', () => 3, g => !!g.mains.beacon),
  hope('heal', 'heal', '照顾好 {n} 个小毛病', 'Take care of {n} small [ill|ills]', g => g.stage > 3 ? 1 : 2, g => season(g) > 1),
  hope('song', 'cast', '唱 {n} 次歌', 'Sing {n} times', () => 4, g => g.known.includes('song'), { id: 'song' }),
  hope('bloom', 'cast', '让花开 {n} 次', 'Make flowers bloom {n} times', () => 3, g => g.known.includes('bloom'), { id: 'bloom' }),
  hope('gift', 'gift', '送出 {n} 份心意', 'Help {n} people from the stores', () => 2, g => g.t - g.t0 > 1440 * 4),
  hope('tower', 'raise', '给岁月塔再砌一圈', 'Lay another course of the Tower of Years', () => 1, g => g.tower.length > 0, { id: 'tower' }),
  hope('paint', 'paint', '给 {n} 座房子换个颜色', 'Paint {n} houses another colour', () => 2, g => !g.chapter && g.stage > 1 && g.crafts > 10),
  hope('pray', 'pray', '请一位四季之神来一趟', 'Call one of the spirits of the seasons', () => 1, g => !g.chapter && g.built.includes('altar')),
  hope('arrive', 'folk', '迎来 {n} 位新居民', 'Welcome {n} new people', () => 3, g => g.moving > 0 || g.sites.some(s => s.work === 'cottage')),
]
export const hopeByKey = new Map(HOPES.map(h => [h.key, h]))
