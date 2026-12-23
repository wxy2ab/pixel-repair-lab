// The tree outgrows itself three times, and eight good omens find their way to a town that is doing well: each of them has
// a reason to come, asks for light before it stays, and grows twice more.
import type { Glen, GoalKind } from './core'
import { T, type Text } from './words'

// ---- Forms of the great tree -----------------------------------------------------------------------------------------
export type Form = { n: number; name: Text; /** What has to be there before it can happen. */ stage: number; boughs: number; light: number; say: Text; boon: Text; /** Light every morning, and room in the jar. */ glow: number; jar: number }
export const FORMS: readonly Form[] = [
  { n: 0, name: T('萤火树', 'The firefly tree'), stage: 1, boughs: 0, light: 0, say: T('小镇就是从这棵树底下开始的。', 'The town began under this tree.'), boon: T('每天夜里引来萤火虫', 'Draws the fireflies every night'), glow: 0, jar: 0 },
  { n: 1, name: T('参天树', 'The towering tree'), stage: 3, boughs: 4, light: 220, say: T('树顶高过了所有屋顶。小鸟要歇一次脚，才飞得到上面。', 'Its top is above every roof. Small birds take a rest on the way up.'), boon: T('每天清晨多 6 点光，光罐多装 15 点', '6 more light every morning, and room for 15 more'), glow: 6, jar: 15 },
  { n: 2, name: T('神树', 'The sacred tree'), stage: 5, boughs: 8, light: 460, say: T('树根从路上跨了过去，大家就从树根底下走。', 'Its roots have stepped across the road, so everybody walks underneath.'), boon: T('每天清晨多 14 点光，光罐多装 35 点', '14 more light every morning, and room for 35 more'), glow: 14, jar: 35 },
  { n: 3, name: T('世界树', 'The world tree'), stage: 6, boughs: 16, light: 900, say: T('云从树枝中间穿过去。有人说，最高那间树屋看得见明天。', 'Clouds pass between its branches. They say that you can see tomorrow from the topmost hut.'), boon: T('每天清晨多 24 点光，光罐多装 60 点', '24 more light every morning, and room for 60 more'), glow: 24, jar: 60 },
]
export const TOP_FORM = FORMS.length - 1

// ---- Eight good omens ------------------------------------------------------------------------------------------------
export type OmenId = 'goldfish' | 'cranes' | 'lotus' | 'cat' | 'turtle' | 'phoenix' | 'dragon' | 'islets'
type Three<A> = readonly [A, A, A]
export type Omen = {
  id: OmenId; name: Text; /** The good wish it stands for. */ motto: Text; /** Why it comes. */ why: Text
  /** What the town has to have done, counted by `measure`, before it comes, and before it grows. */
  kind: GoalKind; needs: Three<number>; calls: Text | Three<Text>; stages: Three<number>
  boons: Three<Text>; /** The strength of its gift by level. */ gives: Three<number>
}
const three = (zh: string, en: string, ns: Three<number | string>): Three<Text> => ns.map(n => T(zh.replace('{n}', String(n)), en.replace('{n}', String(n)))) as unknown as Three<Text>
export const OMENS: readonly Omen[] = [
  { id: 'goldfish', name: T('空中金鱼', 'Goldfish of the sky'), motto: T('年年有余', 'May there always be some to spare'), why: T('收成好的年头，河里的金鱼会以为天上也有水。', 'After good harvests the goldfish in the river begin to think that there is water in the sky, too.'),
    kind: 'harvest', needs: [300, 1300, 3600], calls: T('收获 {n} 份粮食', '{n} food harvested'), stages: [2, 4, 6], boons: three('每天多 {n} 份粮食', '{n} more food every day', [5, 10, 16]), gives: [5, 10, 16] },
  { id: 'cranes', name: T('千纸鹤', 'A thousand paper cranes'), motto: T('心想事成', 'May what you hope for come true'), why: T('每实现一个心愿，就有人折一只纸鹤。折得多了，它们自己飞了起来。', 'Somebody folds a crane for every wish that comes true. One day there were enough of them to fly.'),
    kind: 'grant', needs: [110, 360, 800], calls: T('实现 {n} 个心愿', '{n} wishes come true'), stages: [2, 4, 6], boons: three('每个心愿多还 {n} 点光', 'Every wish gives back {n} more light', [1, 2, 3]), gives: [1, 2, 3] },
  { id: 'lotus', name: T('满河莲灯', 'A river of lotus lamps'), motto: T('岁岁平安', 'Peace, year after year'), why: T('收到远方的信，大家就往河里放一盏莲灯，给写信的人照路。', 'For every letter from far away somebody sets a lotus lamp on the river, to light the way for whoever wrote it.'),
    kind: 'letter', needs: [3, 14, 45], calls: T('收到 {n} 封远方的信', '{n} letters from far away'), stages: [3, 5, 6], boons: three('光罐多装 {n} 点光', 'The jar holds {n} more light', [15, 30, 50]), gives: [15, 30, 50] },
  { id: 'cat', name: T('招手猫', 'The beckoning cat'), motto: T('四方来客', 'Guests from all sides'), why: T('客人越来越多，集市的猫学会了招手。大家照着它缝了一只大气球。', 'With so many guests about, the market cat has learnt to beckon. So people have sewn a balloon in its likeness.'),
    kind: 'guest', needs: [14, 30, 52], calls: T('来过 {n} 位访客', '{n} visitors so far'), stages: [3, 5, 6], boons: three('访客临走多留下 {n} 件手作', 'Every visitor leaves {n} more handicrafts', [4, 8, 14]), gives: [4, 8, 14] },
  { id: 'turtle', name: T('驮岛灵龟', 'The turtle with an isle'), motto: T('福寿绵长', 'A long life and a happy one'), why: T('它游得很慢，要听上好几年的晨钟，才找得到路。', 'It swims so slowly that it has to hear the morning bell for some years before it finds the way.'),
    kind: 'dawns', needs: [48, 80, 128], calls: T('小镇迎来 {n} 个清晨', '{n} mornings in the town'), stages: [4, 5, 6], boons: three('老龟什么都见过，全镇学手艺快 {n}%', 'It has seen everything before: people learn a trade {n}% faster', [8, 16, 25]), gives: [.08, .16, .25] },
  { id: 'phoenix', name: T('栖树凤凰', 'The phoenix in the tree'), motto: T('有凤来仪', 'A phoenix has come to stay'), why: T('凤凰只肯住在最高的树上。树还矮的时候，它来看过一眼，又飞走了。', 'A phoenix will only live in the tallest of trees. It came for a look while the tree was small, and flew on.'),
    kind: 'form', needs: [2, 3, 11], calls: [T('大树长成神树', 'The great tree has become the sacred tree'), T('神树长成世界树', 'The sacred tree has become the world tree'), T('世界树再添 8 圈年轮', 'The world tree has put on 8 more rings')], stages: [5, 6, 6], boons: three('萤火虫多 {n}%', '{n}% more fireflies', [8, 16, 25]), gives: [.08, .16, .25] },
  { id: 'dragon', name: T('行云小龙', 'The cloud dragon'), motto: T('风调雨顺', 'Wind and rain in good time'), why: T('风、雨和太阳总是来得正好，云就慢慢长出了鳞片。', 'When wind, rain and sun keep coming at the right moment, the clouds begin to grow scales.'),
    kind: 'cast', needs: [420, 900, 1700], calls: T('施展 {n} 次小奇迹', '{n} small miracles worked'), stages: [5, 6, 6], boons: three('庄稼不再干渴，长得快 {n}%', 'Crops never go thirsty and grow {n}% faster', [15, 30, 50]), gives: [.15, .3, .5] },
  { id: 'islets', name: T('蓬莱浮岛', 'The floating islets'), motto: T('步步登高', 'Higher with every step'), why: T('主建筑越盖越高，云里那几座小岛终于看见了我们，就慢慢飘过来了。', 'The main buildings have grown so tall that the little isles in the clouds could see us at last, and came drifting over.'),
    kind: 'main', needs: [13, 18, 25], calls: T('主建筑一共升级 {n} 次', 'Main buildings raised {n} times'), stages: [6, 6, 6], boons: three('瀑布每天冲下 {n} 份漂木', 'Their waterfalls wash down {n} wood every day', [6, 12, 20]), gives: [6, 12, 20] },
]
export const omenById: ReadonlyMap<string, Omen> = new Map(OMENS.map(o => [o.id, o]))
export const TOP_OMEN = 3
export const omenLevel = (g: Pick<Glen, 'omens'>, id: OmenId) => g.omens[id] ?? 0
/** What an omen gives at its present level; nothing before it has come. */
export const omenGives = (g: Pick<Glen, 'omens'>, id: OmenId) => { const l = omenLevel(g, id); return l ? omenById.get(id)!.gives[l - 1] : 0 }
export const omenLight = (id: OmenId, level: number) => [120, 280, 600][level - 1] + 10 * level * OMENS.findIndex(o => o.id === id)
export const omenSum = (g: Pick<Glen, 'omens'>) => OMENS.reduce((n, o) => n + omenLevel(g, o.id), 0)
export const callOf = (o: Omen, level: number): Text => Array.isArray(o.calls) ? o.calls[level - 1] : o.calls as Text
