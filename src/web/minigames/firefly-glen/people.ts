// The people of the valley: names, tempers, small habits and how they look.
import { T, type Text } from './words'

export type Trait = 'shy' | 'curious' | 'slow' | 'worrier' | 'hungry' | 'dreamer' | 'stubborn' | 'warm'
export type Age = 'kid' | 'grown' | 'old'
export const TRAITS: Readonly<Record<Trait, Text>> = { shy: T('害羞', 'Shy'), curious: T('好奇', 'Curious'), slow: T('慢性子', 'Unhurried'), worrier: T('爱操心', 'A worrier'), hungry: T('贪吃', 'Always hungry'), dreamer: T('爱做梦', 'A dreamer'), stubborn: T('倔强', 'Stubborn'), warm: T('热心', 'Warm-hearted') }
export const TRAIT_IDS = Object.keys(TRAITS) as Trait[]
export const AGES: Readonly<Record<Age, Text>> = { kid: T('孩子', 'Child'), grown: T('大人', 'Grown-up'), old: T('老人', 'Elder') }
export const NAMES: readonly Text[] = [
  T('扣子', 'Button'), T('小满', 'Brim'), T('豆蔻', 'Cardy'), T('青禾', 'Reed'), T('葵仔', 'Sunny'), T('松果', 'Pinny'), T('麦穗', 'Barley'), T('雨点', 'Pitter'), T('栗子', 'Conker'), T('桃枝', 'Peach'), T('石榴', 'Garnet'), T('茴香', 'Fennel'),
  T('云朵', 'Puff'), T('核桃', 'Walnut'), T('柚子', 'Pomelo'), T('薄荷', 'Minty'), T('蒲公', 'Dandy'), T('艾草', 'Sage'), T('冬青', 'Holly'), T('杏儿', 'Apricot'), T('芦花', 'Plume'), T('铃兰', 'Lily'), T('山药', 'Yam'), T('桂圆', 'Bramble'),
  T('荞麦', 'Bucky'), T('竹叶', 'Bamboo'), T('小雪', 'Flurry'), T('橙皮', 'Zest'), T('莲子', 'Lotus'), T('榛子', 'Hazel'), T('紫苏', 'Perry'), T('青梅', 'Plum'), T('芝麻', 'Sesame'), T('谷雨', 'Dewey'), T('枫糖', 'Maple'), T('银杏', 'Ginkgo'),
  T('山楂', 'Haw'), T('花生', 'Peanut'), T('糯米', 'Mochi'), T('海棠', 'Begonia'), T('木耳', 'Truffle'), T('豌豆', 'Pea'), T('丁香', 'Clove'), T('甘草', 'Licorice'),
  T('露珠', 'Dewdrop'), T('菱角', 'Caltrop'), T('苔苔', 'Mossy'), T('枇杷', 'Loquat'), T('野莓', 'Berry'), T('南星', 'Aster'), T('小暑', 'Balmy'), T('稻花', 'Rice'), T('芋头', 'Taro'), T('蚕豆', 'Bean'), T('葱花', 'Chive'), T('桑葚', 'Mulberry'),
  T('阿橘', 'Tangy'), T('白术', 'Atlas'), T('木棉', 'Kapok'), T('榆钱', 'Elm'), T('茉莉', 'Jasmine'), T('小寒', 'Frosty'), T('豆花', 'Tofu'), T('麻糖', 'Toffee'), T('蜜枣', 'Date'), T('椰丝', 'Coco'), T('姜花', 'Ginger'), T('茶籽', 'Teaseed'),
  T('石竹', 'Pinks'), T('半夏', 'Midsummer'), T('荷叶', 'Lilypad'), T('松子', 'Pinenut'), T('雪梨', 'Pear'), T('金橘', 'Kumquat'), T('百合', 'Lilith'), T('远志', 'Farley'), T('杜衡', 'Wilder'), T('小麦', 'Wheatley'), T('秋葵', 'Okra'), T('菠萝', 'Piney'),
  T('蒜苗', 'Sprig'), T('花椒', 'Pepper'), T('红豆', 'Adzuki'), T('绿萝', 'Ivy'), T('车前', 'Plantain'), T('连翘', 'Forsyth'), T('杉杉', 'Cedar'), T('桦皮', 'Birch'), T('瓜子', 'Pip'), T('冰糖', 'Candy'), T('奶皮', 'Creamy'), T('米粒', 'Grain'),
  T('毛桃', 'Fuzzy'), T('夏枯', 'Selfheal'), T('朝颜', 'Glory'), T('满天', 'Breath'), T('风信', 'Hyacinth'), T('水仙', 'Daffy'), T('鸢尾', 'Iris'), T('雏菊', 'Daisy'), T('芍药', 'Peony'), T('木槿', 'Marsh'), T('珍珠', 'Pearl'), T('琥珀', 'Amber'),
  T('星砂', 'Sandy'), T('小舟', 'Skiff'), T('归归', 'Homer'), T('晚晴', 'Clearie'), T('微微', 'Whit'), T('叮当', 'Tinker'), T('团团', 'Dumpling'), T('圆圆', 'Roundy'), T('毛豆', 'Edamame'), T('汤圆', 'Tangle'), T('年糕', 'Sticky'), T('小鹿', 'Fawn'),
  T('泡泡', 'Bubbles'), T('棉花', 'Cotton'), T('松鼠', 'Squirrel'), T('萝卜', 'Radish'), T('蘑菇', 'Button Cap'), T('包子', 'Bao'), T('麦冬', 'Lilyturf'), T('南风', 'Zephyr'), T('小雾', 'Misty'), T('秋千', 'Swing'), T('贝壳', 'Shelly'), T('灯花', 'Wick'),
]
/** One small habit each, shown on the person's card. */
export const QUIRKS: readonly Text[] = [
  T('口袋里总有一颗圆石头', 'Always has a round stone in one pocket'), T('怕鹅，不承认', 'Afraid of geese, will not admit it'), T('会用草叶吹曲子', 'Can play a tune on a blade of grass'), T('走路时数台阶', 'Counts steps when walking'), T('给每把椅子起名字', 'Gives every chair a name'), T('收集掉下来的扣子', 'Collects lost buttons'),
  T('下雨前膝盖会痒', 'Knees itch before it rains'), T('从来不走同一条路回家', 'Never walks home the same way'), T('和影子打招呼', 'Says hello to shadows'), T('喜欢闻旧书', 'Loves the smell of old books'), T('把好消息写在叶子上', 'Writes good news on leaves'), T('睡前要跟月亮说晚安', 'Says good night to the moon'),
  T('会学七种鸟叫', 'Can do seven bird calls'), T('总把伞借给别人', 'Is forever lending out umbrellas'), T('泡茶一定要等水安静', 'Waits for the water to go quiet before making tea'), T('记得每个人的生日', 'Remembers every birthday'), T('把面包边留给鸭子', 'Saves the crusts for the ducks'), T('坚持说见过会飞的鱼', 'Insists on having seen a fish fly'),
  T('怕黑，但喜欢星星', 'Afraid of the dark but fond of stars'), T('织的围巾都太长', 'Knits scarves that are far too long'), T('一紧张就打嗝', 'Gets hiccups when nervous'), T('会补任何破掉的东西', 'Can mend anything that is broken'), T('种什么都长歪', 'Everything they plant grows crooked'), T('梦话比白天的话多', 'Talks more asleep than awake'),
  T('吃面从来不咬断', 'Never bites through a noodle'), T('出门前要跟屋子说一声', 'Tells the house before going out'), T('认得每一朵云', 'Is on first-name terms with the clouds'), T('写字越写越小', 'Writing gets smaller towards the end of the line'), T('打喷嚏一次要打三个', 'Sneezes in threes'), T('走到哪里都有猫跟着', 'Is followed everywhere by cats'),
  T('唱歌只记得副歌', 'Only ever remembers the chorus'), T('给每颗种子都起名字', 'Names every seed before planting it'), T('下雪天要倒着走', 'Walks backwards in the snow'), T('把最好吃的留到最后，然后忘了', 'Saves the best bite for last and then forgets it'), T('能听出是谁在敲门', 'Can tell who it is by the knock'), T('口哨吹得比说话好', 'Whistles better than they talk'),
  T('看见水坑就绕不开', 'Cannot walk past a puddle'), T('总觉得今天是星期三', 'Is always sure that it is Wednesday'), T('讲笑话先把自己笑倒', 'Laughs before getting to the end of the joke'), T('每件衣服都有九个口袋', 'Has nine pockets in every coat'),
]

export type Hair = 'bob' | 'bun' | 'tails' | 'long' | 'curls' | 'tuft' | 'beard'
export type Hat = '' | 'straw' | 'toque' | 'cap' | 'felt' | 'kerchief' | 'crown'
export type Wear = 'tunic' | 'dress' | 'coat'
type RGB = readonly [number, number, number]
export type Looks = { hair: Hair; hat: Hat; wear: Wear; skin: RGB; hairColor: RGB; cloth: RGB; trim: RGB; size: number }
const SKIN: readonly RGB[] = [[.97, .82, .68], [.95, .76, .6], [.86, .64, .46], [.7, .48, .33], [.52, .34, .24]], HAIR: readonly RGB[] = [[.2, .14, .12], [.36, .22, .14], [.55, .33, .17], [.78, .55, .28], [.72, .3, .16], [.14, .15, .2], [.45, .26, .3]], GREY: readonly RGB[] = [[.86, .85, .84], [.72, .72, .74], [.93, .9, .84]]
const CLOTH: readonly RGB[] = [[.82, .36, .3], [.93, .62, .3], [.95, .78, .38], [.5, .66, .36], [.3, .56, .52], [.36, .54, .74], [.52, .44, .7], [.86, .52, .6], [.92, .87, .76], [.62, .42, .3], [.4, .62, .68], [.74, .3, .42]]
export function looksOf(seed: number, age: Age): Looks {
  const roll = (n: number) => { let h = Math.imul(seed + n * 101 + 7, 0x9e3779b1) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }, pick = <V,>(list: readonly V[], n: number) => list[Math.floor(roll(n) * list.length)]
  const cloth = pick(CLOTH, 4), trims = CLOTH.filter(c => c !== cloth), hair = age === 'old' ? pick(['bun', 'beard', 'tuft', 'beard', 'bun', 'curls'] as const, 1) : age === 'kid' ? pick(['bob', 'tails', 'tuft', 'curls', 'tails', 'tuft'] as const, 1) : pick(['bob', 'bun', 'long', 'curls', 'tuft', 'tuft', 'long'] as const, 1)
  return { hair, hat: hair === 'bun' || hair === 'curls' ? pick(['', '', 'crown'] as const, 6) : pick(['', '', 'cap', 'felt', 'kerchief', ''] as const, 6), wear: pick(['tunic', 'dress', 'coat', 'tunic'] as const, 2), skin: pick(SKIN, 3), hairColor: age === 'old' ? pick(GREY, 5) : pick(HAIR, 5), cloth, trim: trims[Math.floor(roll(8) * trims.length)], size: age === 'kid' ? .72 : age === 'old' ? .94 : .97 + roll(9) * .12 }
}
