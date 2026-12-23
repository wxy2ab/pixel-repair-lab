// Everything the town can build, improve, decorate and grow, with its price and what it is good for.
import { T, type Text } from './words'
import type { CivicId, LandId, MainId, SpanId, WorkId } from './world'

export type Store = 'food' | 'wood' | 'crafts'
/** Wood, food, handicrafts, and hours of building. */
export type Price = readonly [wood: number, food: number, crafts: number, hours: number]
export type WorkDef = {
  land: LandId; price: Price; after?: WorkId
  /** What a day's work there adds to the stores, before skill and improvements. */
  gives?: Partial<Record<Store | 'glow', number>>
  /** Nothing grows there in winter. */
  rests?: boolean
  /** How much it adds to a good day for everybody. */
  comfort?: number
}
const work = (land: LandId, price: Price, more: Omit<WorkDef, 'land' | 'price'> = {}): WorkDef => ({ land, price, ...more })
export const WORKS: Readonly<Record<WorkId, WorkDef>> = {
  cottage: work('glen', [12, 6, 0, 13]), field2: work('glen', [5, 2, 0, 7]), field3: work('glen', [7, 3, 0, 9], { after: 'field2' }),
  mill: work('glen', [14, 4, 0, 16]), bakery: work('glen', [11, 4, 0, 13], { comfort: 1 }), teahouse: work('glen', [13, 4, 0, 14], { comfort: 1 }), school: work('glen', [13, 5, 0, 15], { comfort: 1 }), smithy: work('glen', [13, 4, 0, 14], { after: 'sawmill', gives: { crafts: 1.2 } }), kiln: work('glen', [11, 3, 0, 13], { comfort: 1, gives: { crafts: 1.4 } }),
  library: work('glen', [18, 6, 0, 20], { after: 'school', comfort: 1 }), sawmill: work('glen', [10, 3, 0, 11], { gives: { wood: 1 } }), greenhouse: work('glen', [15, 4, 0, 15], { after: 'field2', comfort: 1, gives: { food: 2.2 } }), apiary: work('glen', [8, 3, 0, 9], { comfort: 1, gives: { food: 1 }, rests: true }), market: work('glen', [8, 3, 0, 9], { comfort: 1 }), dock: work('glen', [10, 3, 0, 11], { gives: { food: 1.6 } }),
  bath: work('glen', [16, 5, 0, 17], { after: 'teahouse', comfort: 1 }), stage: work('glen', [12, 4, 0, 13], { after: 'teahouse', comfort: 1 }),
  footbridge: work('glen', [9, 2, 0, 10]), lamps: work('glen', [9, 2, 0, 8]), paving: work('glen', [8, 4, 4, 10], { after: 'lamps' }), avenue: work('glen', [8, 4, 3, 9], { after: 'lamps' }), plaza: work('glen', [10, 5, 6, 12], { after: 'market' }), riverlight: work('glen', [7, 4, 8, 11], { after: 'lamps' }), woodlight: work('glen', [5, 6, 8, 11], { after: 'avenue' }),
  spanwish: work('glen', [18, 16, 0, 18]), spanherb: work('glen', [22, 20, 6, 22], { after: 'shrine' }), spanmount: work('glen', [26, 24, 10, 26], { after: 'healtree' }), spanhaven: work('herb', [30, 28, 16, 28], { after: 'temple' }), spanstar: work('wish', [34, 32, 22, 30], { after: 'beacon' }),
  shrine: work('wish', [24, 20, 4, 24]), healtree: work('herb', [18, 28, 8, 22]), temple: work('mount', [32, 28, 16, 30]), beacon: work('haven', [34, 28, 22, 30]), dome: work('star', [38, 32, 30, 34]),
  loom: work('wish', [12, 8, 0, 14], { gives: { crafts: 1.8 } }), lanterns: work('wish', [11, 6, 0, 13], { gives: { crafts: 1.4 } }), inn: work('wish', [16, 12, 3, 17], { after: 'loom', comfort: 1 }), post: work('wish', [12, 8, 2, 14], { comfort: .6 }),
  herbalist: work('herb', [14, 10, 3, 15], { comfort: 1 }), orchard: work('herb', [10, 8, 0, 12], { gives: { food: 3.6 }, rests: true }), jam: work('herb', [13, 8, 4, 14], { after: 'orchard', gives: { food: 1.8 }, comfort: .6 }), dairy: work('herb', [14, 12, 3, 15], { gives: { food: 3 } }),
  teagarden: work('mount', [13, 8, 4, 14], { gives: { food: 1.2 }, comfort: 1 }), mason: work('mount', [15, 10, 3, 16], { gives: { crafts: 2 } }), music: work('mount', [14, 8, 8, 16], { gives: { crafts: 1 }, comfort: 1 }), museum: work('mount', [20, 12, 10, 22], { after: 'mason', comfort: 1 }),
  boatyard: work('haven', [20, 12, 6, 20], { gives: { crafts: 1.4 } }), glass: work('haven', [16, 10, 6, 17], { gives: { crafts: 2.2 } }), bazaar: work('haven', [18, 12, 10, 18], { after: 'glass', comfort: 1 }), noodle: work('haven', [15, 12, 5, 15], { gives: { food: 1.6 }, comfort: 1 }),
  clock: work('star', [20, 12, 14, 22], { comfort: .6 }), theatre: work('star', [20, 12, 12, 20], { comfort: 1.2 }), academy: work('star', [22, 16, 12, 22], { after: 'clock', comfort: .6 }), moongarden: work('star', [14, 10, 10, 15], { gives: { glow: 4 }, comfort: .6 }),
  tower: work('glen', [40, 24, 30, 36], { after: 'dome', comfort: 1 }), altar: work('glen', [18, 10, 0, 20], { comfort: 1 }),
}
export const SPAN_IDS: readonly SpanId[] = ['spanwish', 'spanherb', 'spanmount', 'spanhaven', 'spanstar'], MAIN_IDS: readonly MainId[] = ['shrine', 'healtree', 'temple', 'beacon', 'dome'], CIVIC_IDS: readonly CivicId[] = ['footbridge', 'lamps', 'paving', 'avenue', 'plaza', 'riverlight', 'woodlight']
export const isSpan = (w: string): w is SpanId => (SPAN_IDS as readonly string[]).includes(w), isMain = (w: string): w is MainId => (MAIN_IDS as readonly string[]).includes(w), isCivic = (w: string): w is CivicId => (CIVIC_IDS as readonly string[]).includes(w)
/** What the whole town wants to have a hand in: bridges, main buildings, the Tower of Years and the altar of the seasons. */
export const isGrand = (w: string) => isSpan(w) || isMain(w) || w === 'tower' || w === 'altar'
/** Civic works are kept in the list of works, not on a plot of their own. */
export const isShared = (w: string) => isSpan(w) || isCivic(w)
/** The order in which people think of things. */
export const ORDER: readonly WorkId[] = ['bakery', 'cottage', 'mill', 'teahouse', 'field2', 'sawmill', 'lamps', 'school', 'apiary', 'kiln', 'footbridge', 'market', 'dock', 'field3', 'smithy', 'stage', 'greenhouse', 'bath', 'library', 'paving', 'avenue', 'riverlight', 'plaza', 'woodlight',
  'loom', 'lanterns', 'inn', 'post', 'herbalist', 'orchard', 'jam', 'dairy', 'teagarden', 'mason', 'music', 'museum', 'boatyard', 'glass', 'noodle', 'bazaar', 'clock', 'moongarden', 'theatre', 'academy', 'tower', 'altar']

// ---- Improvements ----------------------------------------------------------------------------------------------------
/** Homes and workshops can be made better twice. */
export const TOP_TIER = 3
/** The Tower of Years never has a last course. Four of them make a floor. */
export const topTier = (id: string) => id === 'tower' ? Infinity : TOP_TIER
export const FLOOR = 4
/** What course number `n` of the tower costs. */
const coursePrice = (n: number): Price => { const k = Math.min(n, 20), more = n - k; return [34 + 6 * k + more, 20 + 4 * k + more, 25 + 5 * k + more, 40 + 4 * k] }
export const tierPrice = (work: WorkId | 'home', next: number): Price => {
  if (work === 'tower') return coursePrice(next)
  if (work === 'home') return next === 2 ? [7, 6, 5, 8] : [12, 12, 12, 12]
  const { price: [w, f, c, h], land } = WORKS[work], k = next === 2 ? .7 : 1.05
  return isShared(work) ? [Math.round(w * (next === 2 ? 1 : 1.5)), Math.round(f * (next === 2 ? 2 : 3)), next === 2 ? 8 : 16, Math.round(h * (next === 2 ? 1 : 1.4))] : [Math.round(w * k), Math.round(f * k * (land === 'glen' ? 2 : 1)), Math.round(5 + c * .5 + (next === 3 ? 9 : 0)), Math.round(h * k)]
}
/** Light a main building asks for before it grows to level 2, 3 and 4. */
export const MAIN_LIGHT = [50, 90, 140, 240, 380, 560] as const
export const TOP_MAIN = 7
/** The stage a town has to reach before a main building can grow to a level: from the fifth on, each one is a storey more. */
export const mainStage = (level: number) => level > 5 ? 6 : level > 4 ? 5 : 1

// ---- Boughs of the great tree ----------------------------------------------------------------------------------------
export type BoughId = 'lantern' | 'nest' | 'swing' | 'blossom' | 'honey' | 'house' | 'chime' | 'moon'
export type Bough = { id: BoughId; name: Text; boon: Text; more: Text }
export const BOUGHS: readonly Bough[] = [
  { id: 'lantern', name: T('灯笼枝', 'Lantern bough'), boon: T('光罐能多装 15 点光', 'The jar holds 15 more light'), more: T('灯笼挂满两排，光罐再多装 15 点', 'Two full rows of lanterns, and room for 15 more') },
  { id: 'nest', name: T('鸟巢枝', 'Nest bough'), boon: T('每天清晨小鸟带来 2 份手作材料', 'Every morning the birds bring makings for 2 handicrafts'), more: T('一整个鸟村，每天 4 份', 'A whole village of birds, 4 every morning') },
  { id: 'swing', name: T('秋千枝', 'Swing bough'), boon: T('大家来荡秋千，孩子们更开心', 'A swing for everybody, and gladder children'), more: T('再添一架双人秋千，朋友更亲', 'A second swing for two brings friends closer') },
  { id: 'blossom', name: T('花冠枝', 'Blossom bough'), boon: T('大树四季开花，全镇每天多一点暖意', 'The tree blooms all year, and every day is a little warmer'), more: T('花开得更满，暖意再多一点', 'Fuller blossom and more warmth again') },
  { id: 'honey', name: T('蜜露枝', 'Honeydew bough'), boon: T('每天清晨滴下 4 份蜜露', 'It drips 4 food of honeydew every morning'), more: T('蜜露接满三只罐子，每天 8 份', 'Three full jars, 8 food every morning') },
  { id: 'house', name: T('树屋枝', 'Treehouse bough'), boon: T('访客爱住树屋，来得更勤', 'Visitors love to stay up there and come more often'), more: T('树屋添一层，每位访客留下一份礼物', 'Another floor, and every visitor leaves a present') },
  { id: 'chime', name: T('风铃枝', 'Chime bough'), boon: T('清风、细雨和暖阳都能照顾到更远', 'Breeze, rain and sun reach further'), more: T('风铃连成一串，再远一些', 'A whole string of chimes, further still') },
  { id: 'moon', name: T('月亮枝', 'Moon bough'), boon: T('萤火虫多两成，天亮时更多飞回大树', 'A fifth more fireflies, and more of them fly home at dawn'), more: T('月亮圆了，萤火虫再多两成', 'The moon is full, and there are a fifth more again') },
]
export const boughById = new Map(BOUGHS.map(b => [b.id, b]))
/** Each new bough asks for a little more light than the one before. */
export const boughLight = (grown: number) => 45 + grown * 8
/** A tree that has filled out goes on growing, one ring after another. */
export const ringLight = (rings: number) => 120 + rings * 15 + Math.max(0, rings - 4) * 20

// ---- Decorations -----------------------------------------------------------------------------------------------------
export type DecoId = 'flowerbed' | 'lamppost' | 'seat' | 'birdbath' | 'topiary' | 'pinwheel' | 'sundial' | 'stonecat' | 'flowercart' | 'mushlamp' | 'bookbox' | 'koipole' | 'pumpkins' | 'icelamp' | 'stove' | 'gnome' | 'wishjar' | 'armillary'
  | 'fountain' | 'pergola' | 'gazebo' | 'arch' | 'carousel' | 'spirit' | 'chess' | 'lilypool' | 'ribbons' | 'balloon' | 'slide' | 'ringtree' | 'whalebell' | 'glasstree'
export type Deco = {
  id: DecoId; name: Text; say: Text; price: Price; charm: number; big?: boolean
  /** The town has to have reached this stage, or somebody brings it: a visitor, a skyboat, a hope come true. */
  stage?: number; from?: 'guest' | 'boat' | 'hope'
  /** People sit, play or look at it. */
  use?: 'sit' | 'play' | 'look'
}
const deco = (id: DecoId, zh: string, en: string, sayZh: string, sayEn: string, price: Price, charm: number, more: Partial<Deco> = {}): Deco => ({ id, name: T(zh, en), say: T(sayZh, sayEn), price, charm, stage: more.from ? undefined : 1, ...more })
export const DECOS: readonly Deco[] = [
  deco('flowerbed', '花坛', 'Flower bed', '一圈小花，每个季节换一次颜色。', 'A round of flowers that changes with the season.', [2, 2, 0, 0], 2),
  deco('lamppost', '三头灯', 'Three-lamp post', '三盏小灯照着一个路口。', 'Three small lamps for one corner.', [3, 0, 1, 0], 2),
  deco('seat', '花架长椅', 'Trellis seat', '坐久了，头发里会长出花。', 'Sit long enough and flowers grow into your hair.', [4, 0, 1, 0], 2, { use: 'sit' }),
  deco('birdbath', '鸟浴盆', 'Birdbath', '小鸟排队洗澡，洗完不肯走。', 'The birds queue for a bath and then refuse to leave.', [1, 0, 3, 0], 2, { use: 'look' }),
  deco('topiary', '兔子树', 'Rabbit topiary', '每次修剪，耳朵都会长一点。', 'The ears come out longer every time it is trimmed.', [3, 2, 1, 0], 2),
  deco('pinwheel', '大风车', 'Giant pinwheel', '风一来就转，风走了还舍不得停。', 'It spins when the wind comes and is slow to give up after.', [3, 0, 2, 0], 2, { use: 'play' }),
  deco('gnome', '蘑菇小屋', 'Mushroom house', '里面没有人，不过门口总有新脚印。', 'Nobody lives there, yet there are always fresh footprints.', [3, 1, 2, 0], 2, { use: 'look' }),
  deco('sundial', '日晷', 'Sundial', '晴天很准，雨天放假。', 'Very exact when it is sunny. Rainy days are holidays.', [0, 0, 5, 0], 3, { stage: 2 }),
  deco('mushlamp', '蘑菇灯', 'Mushroom lamps', '天一黑就自己亮起来。', 'They light themselves as soon as it is dark.', [2, 0, 3, 0], 3, { stage: 2 }),
  deco('flowercart', '花推车', 'Flower cart', '推车退休了，改行开花。', 'The cart has retired and taken up flowers.', [4, 2, 2, 0], 3, { stage: 2 }),
  deco('bookbox', '借书亭', 'Book box', '拿走一本，放下一本。', 'Take a book, leave a book.', [5, 0, 3, 0], 3, { stage: 2, use: 'look' }),
  deco('stonecat', '石猫', 'Stone cat', '有人说它夜里会换个姿势。', 'Some say it changes its pose at night.', [0, 0, 6, 0], 3, { stage: 4 }),
  deco('koipole', '鲤鱼旗', 'Carp streamers', '三条鱼在风里往上游。', 'Three fish swimming up the wind.', [4, 0, 4, 0], 3, { stage: 3 }),
  deco('stove', '小火炉', 'Street stove', '冬天围着它，话都说得长一些。', 'Winter talks grow longer around it.', [4, 0, 5, 0], 3, { stage: 3, use: 'look' }),
  deco('pumpkins', '南瓜堆', 'Pumpkin pile', '最大的那个负责笑。', 'The biggest one is in charge of smiling.', [1, 6, 1, 0], 3, { from: 'hope' }),
  deco('icelamp', '冰灯', 'Ice lamp', '夏天也不化，没有人问为什么。', 'It does not melt in summer, and nobody asks why.', [0, 0, 6, 0], 3, { from: 'guest' }),
  deco('wishjar', '许愿瓶', 'Wishing jar', '装着半瓶星光和一句悄悄话。', 'Half a jar of starlight and one whisper.', [1, 0, 7, 0], 4, { from: 'boat' }),
  deco('armillary', '星环仪', 'Star rings', '铜环慢慢转，对得上天上的星。', 'Slow brass rings that agree with the sky.', [2, 0, 9, 0], 4, { stage: 6, use: 'look' }),
  deco('arch', '玫瑰拱门', 'Rose arch', '从下面走过的人，都会放慢一步。', 'Everyone who walks through slows down by a step.', [6, 2, 2, 0], 4, { big: true }),
  deco('ringtree', '花树圈椅', 'Blossom seat', '一棵花树，围着一圈坐的人。', 'One blossom tree with people sitting all the way round.', [8, 3, 3, 0], 5, { big: true, use: 'sit' }),
  deco('fountain', '喷泉', 'Fountain', '许愿的硬币是一颗颗光滑的石子。', 'People throw in smooth pebbles and wish.', [4, 0, 10, 0], 6, { big: true, stage: 2, use: 'look' }),
  deco('slide', '树桩滑梯', 'Stump slide', '大人说只是来检查一下结不结实。', 'The grown-ups say they are only testing whether it holds.', [10, 0, 4, 0], 5, { big: true, stage: 2, use: 'play' }),
  deco('pergola', '紫藤花架', 'Wisteria walk', '花串垂下来，像一场停住的雨。', 'The flowers hang down like rain that has stopped to rest.', [9, 3, 4, 0], 5, { big: true, stage: 3, use: 'sit' }),
  deco('gazebo', '六角亭', 'Gazebo', '避雨的人在这里认识了彼此。', 'People have met here while waiting for the rain to stop.', [12, 0, 6, 0], 6, { big: true, stage: 3, use: 'sit' }),
  deco('chess', '大棋盘', 'Great chessboard', '棋子比孩子高，走一步要三个人推。', 'The pieces are taller than the children, and one move takes three of them.', [8, 0, 8, 0], 6, { big: true, stage: 4, use: 'play' }),
  deco('lilypool', '睡莲池', 'Lily pool', '青蛙每晚开会，从不迟到。', 'The frogs meet every evening and are never late.', [4, 2, 9, 0], 6, { big: true, stage: 4, use: 'look' }),
  deco('ribbons', '彩带柱', 'Ribbon pole', '跳完一支舞，彩带刚好编成辫子。', 'By the end of a dance the ribbons have become a braid.', [8, 0, 8, 0], 6, { big: true, from: 'hope', use: 'play' }),
  deco('balloon', '拼布气球', 'Patchwork balloon', '拴在地上，也一直想着天空。', 'Tied to the ground and always thinking of the sky.', [8, 0, 12, 0], 7, { big: true, from: 'guest', use: 'look' }),
  deco('carousel', '旋转木马', 'Carousel', '木马转一圈，要笑三声。', 'Three laughs to every turn.', [16, 0, 16, 0], 9, { big: true, stage: 5, use: 'play' }),
  deco('whalebell', '云鲸钟', 'Whale bell', '远处有鲸鱼经过时，它会先响。', 'It rings by itself just before a whale goes by.', [6, 0, 16, 0], 8, { big: true, from: 'boat', use: 'look' }),
  deco('glasstree', '琉璃树', 'Glass tree', '每片叶子都是一扇很小的窗。', 'Every leaf is a very small window.', [4, 0, 20, 0], 9, { big: true, stage: 5, use: 'look' }),
  deco('spirit', '守谷精灵像', 'Statue of the spirit', '没有人见过守谷的精灵，雕得倒很像。', 'Nobody has ever seen the spirit of the valley. It is a good likeness all the same.', [10, 0, 24, 0], 12, { big: true, stage: 6, use: 'look' }),
]
export const decoById = new Map(DECOS.map(d => [d.id, d]))
/** How pretty a list of decorations makes the town. The second of a kind counts for less, the fourth for hardly anything. */
export function charmOf(list: readonly DecoId[]) { const seen: Partial<Record<DecoId, number>> = {}; let sum = 0; for (const id of list) { const n = seen[id] = (seen[id] ?? 0) + 1; sum += (decoById.get(id)?.charm ?? 0) * [1, .6, .35, .2][Math.min(3, n - 1)] } return Math.round(sum) }

// ---- Paint -----------------------------------------------------------------------------------------------------------
type Tint = readonly [r: number, g: number, b: number]
/** A fresh coat of paint for a home or a workshop: roof, woodwork and walls. Number 0 is the way it was built. */
export type Coat = { id: string; name: Text; roof: Tint; trim: Tint; wall: Tint }
const coat = (id: string, zh: string, en: string, roof: Tint, trim: Tint, wall: Tint): Coat => ({ id, name: T(zh, en), roof, trim, wall })
export const COATS: readonly Coat[] = [
  coat('brick', '砖红', 'Brick red', [.75, .33, .25], [.3, .48, .46], [.96, .89, .77]), coat('cherry', '樱粉', 'Cherry pink', [.88, .56, .6], [.55, .36, .4], [.98, .89, .87]), coat('wheat', '麦黄', 'Wheat gold', [.88, .66, .27], [.5, .37, .22], [.98, .92, .76]), coat('moss', '苔绿', 'Moss green', [.44, .56, .31], [.82, .6, .34], [.93, .92, .79]),
  coat('lake', '湖蓝', 'Lake blue', [.28, .53, .64], [.95, .91, .8], [.86, .93, .93]), coat('wisteria', '紫藤', 'Wisteria', [.57, .46, .7], [.92, .8, .54], [.93, .88, .95]), coat('night', '夜蓝', 'Night blue', [.25, .31, .5], [.88, .7, .36], [.8, .84, .92]), coat('ash', '炭灰', 'Charcoal', [.35, .35, .38], [.76, .38, .31], [.95, .93, .88]),
]
/** What a pot of paint and a free afternoon cost. */
export const PAINT_PRICE = { wood: 3, food: 0, crafts: 6 } as const

// ---- Blessings of the seasons ----------------------------------------------------------------------------------------
export type BlessId = 'sprout' | 'blossoms' | 'swallows' | 'longday' | 'fireflies' | 'coolwind' | 'goldears' | 'farguests' | 'fullstores' | 'hearth' | 'quietsnow' | 'longnight'
export type Bless = { id: BlessId; season: number; name: Text; boon: Text }
export const BLESSINGS: readonly Bless[] = [
  { id: 'sprout', season: 0, name: T('新芽', 'New shoots'), boon: T('庄稼长得快一半', 'Crops grow half as fast again') }, { id: 'blossoms', season: 0, name: T('花信', 'Word of blossom'), boon: T('每天早上大家都更开心', 'Everybody wakes up a little gladder') }, { id: 'swallows', season: 0, name: T('燕子回来', 'The swallows are back'), boon: T('朋友之间更容易亲近', 'Friendships grow faster') },
  { id: 'longday', season: 1, name: T('长昼', 'Long days'), boon: T('作坊出的东西多三成', 'Workshops turn out a third more') }, { id: 'fireflies', season: 1, name: T('萤河', 'River of fireflies'), boon: T('萤火虫多四成', 'Two fifths more fireflies') }, { id: 'coolwind', season: 1, name: T('凉风', 'Cool wind'), boon: T('每个小奇迹少花 1 点光', 'Every miracle costs 1 less') },
  { id: 'goldears', season: 2, name: T('金穗', 'Golden ears'), boon: T('收成多四成', 'Harvests are two fifths larger') }, { id: 'farguests', season: 2, name: T('远客', 'Guests from afar'), boon: T('访客两天来一位', 'A visitor every other day') }, { id: 'fullstores', season: 2, name: T('满仓', 'Full stores'), boon: T('拾柴的人带回更多木材', 'Woodcutters bring home more') },
  { id: 'hearth', season: 3, name: T('炉火', 'Hearth fire'), boon: T('没有人着凉，家里更暖', 'Nobody catches cold, and homes are warmer') }, { id: 'quietsnow', season: 3, name: T('静雪', 'Quiet snow'), boon: T('盖房子快一半', 'Building goes half as fast again') }, { id: 'longnight', season: 3, name: T('长夜', 'Long nights'), boon: T('光罐能多装 25 点光', 'The jar holds 25 more light') },
]
export const blessById = new Map(BLESSINGS.map(b => [b.id, b]))

// ---- Stars -----------------------------------------------------------------------------------------------------------
/** Seven stars make a constellation. After these the town names new ones after its own people. */
export const SIGNS: readonly { id: string; name: Text; tale: Text; boon: Text }[] = [
  { id: 'kite', name: T('风筝座', 'The Kite'), tale: T('第一颗星旁边总有一条细细的尾巴。', 'There is always a thin tail beside the first star.'), boon: T('清风少花 1 点光', 'Breezes cost 1 less') },
  { id: 'loaf', name: T('面包座', 'The Loaf'), tale: T('看久了会饿。', 'Look at it for long and you get hungry.'), boon: T('粮食每天多 4 份', '4 more food every day') },
  { id: 'cat', name: T('打盹的猫座', 'The Napping Cat'), tale: T('整个冬天只翻一次身。', 'It turns over only once all winter.'), boon: T('大家醒来更开心', 'Everybody wakes up gladder') },
  { id: 'hammer', name: T('小锤座', 'The Little Hammer'), tale: T('最亮的那颗，是谁钉歪的一颗钉子。', 'The brightest one is a nail somebody knocked in crooked.'), boon: T('盖房子快两成', 'Building goes a fifth faster') },
  { id: 'whale', name: T('云鲸座', 'The Cloud Whale'), tale: T('游得很慢，天亮前刚好游完一圈。', 'It swims slowly and finishes its round just before dawn.'), boon: T('云船带来的货更划算', 'Better bargains on every skyboat') },
  { id: 'cup', name: T('茶杯座', 'The Teacup'), tale: T('有七颗星，也有人数出八颗。', 'It has seven stars. Some people count eight.'), boon: T('朋友更容易亲近', 'People grow close more easily') },
  { id: 'door', name: T('半开的门座', 'The Door Ajar'), tale: T('门后面那点光，谁也说不清是什么。', 'Nobody can say what the light behind the door is.'), boon: T('访客来得更勤', 'Visitors come more often') },
  { id: 'spirit', name: T('守谷者座', 'The Keeper'), tale: T('大家说它一直在那里，只是今晚才连成线。', 'They say it was always there and only got its lines tonight.'), boon: T('每个心愿多还 1 点光', 'Every wish gives back 1 more light') },
]
export const SIGN_STARS = 7
/** Light for the next star. */
export const starLight = (lit: number) => { const signs = Math.floor(lit / SIGN_STARS); return 24 + Math.min(8, signs) * 6 + Math.max(0, signs - 8) * 3 }

// ---- Skyboats --------------------------------------------------------------------------------------------------------
export const PORTS: readonly { id: string; name: Text; say: Text }[] = [
  { id: 'mills', name: T('风车群岛', 'the Windmill Isles'), say: T('船长说那里连猫都顺着风走。', 'The captain says that even the cats there walk with the wind.') },
  { id: 'stone', name: T('石桥镇', 'Stonebridge'), say: T('有三十座桥，只有一条小河。', 'Thirty bridges and only one small river.') },
  { id: 'bay', name: T('萤火海湾', 'Firefly Bay'), say: T('那边的萤火虫会游泳。', 'The fireflies over there can swim.') },
  { id: 'attic', name: T('阁楼城', 'Attic City'), say: T('全城只有屋顶，没有人问楼下去了哪里。', 'The whole city is rooftops. Nobody asks where the downstairs went.') },
  { id: 'moss', name: T('绒草驿', 'Velvet Meadow'), say: T('路是软的，走起来像踩在猫背上。', 'The road is soft, like walking on the back of a cat.') },
  { id: 'lull', name: T('摇篮港', 'Lullaby Harbour'), say: T('潮水会哼歌，大人也睡得早。', 'The tide hums there, and even the grown-ups go to bed early.') },
]
/** What an even trade is worth. */
export const WORTH: Readonly<Record<Store | 'glow', number>> = { food: 1, wood: 1.3, crafts: 2.4, glow: 1.2 }

// ---- Stages ----------------------------------------------------------------------------------------------------------
export type StageDef = { n: number; name: Text; main: MainId | 'tree'; land: LandId; span?: SpanId; /** How much life the town needs before the next isle drifts near. */ needs: number; say: Text }
export const STAGES: readonly StageDef[] = [
  { n: 1, name: T('萤火聚落', 'Firefly Hamlet'), main: 'tree', land: 'glen', needs: 0, say: T('几盏灯，一棵树，一条河。', 'A few lamps, one tree, one river.') },
  { n: 2, name: T('听愿村', 'Wishing Village'), main: 'shrine', land: 'wish', span: 'spanwish', needs: 135, say: T('愿望有了一间自己的屋子。', 'Wishes have a house of their own.') },
  { n: 3, name: T('安康镇', 'Healing Town'), main: 'healtree', land: 'herb', span: 'spanherb', needs: 270, say: T('打喷嚏的人少了，唱歌的人多了。', 'Fewer sneezes, more singing.') },
  { n: 4, name: T('四季镇', 'Town of Seasons'), main: 'temple', land: 'mount', span: 'spanmount', needs: 430, say: T('春夏秋冬都有了可以敲门的地方。', 'Now the four seasons have a door one can knock at.') },
  { n: 5, name: T('云港城', 'Cloud Haven'), main: 'beacon', land: 'haven', span: 'spanhaven', needs: 620, say: T('远方的船看见灯，就知道有人在等。', 'Boats from far away see the light and know that somebody is waiting.') },
  { n: 6, name: T('星光城', 'Starlight Town'), main: 'dome', land: 'star', span: 'spanstar', needs: 840, say: T('地上的灯和天上的星，数起来差不多了。', 'There are nearly as many lamps below as stars above.') },
]
export const stageOf = (n: number) => STAGES[Math.max(0, Math.min(STAGES.length, n) - 1)]
