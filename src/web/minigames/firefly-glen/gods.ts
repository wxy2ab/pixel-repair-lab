// The gods of the four seasons: who they are, at what hour they come by, and what each of them can leave with the town for
// good. Their names are the old Chinese names of the seasons themselves.
import { T, type Text } from './words'
import type { Store } from './works'

export type GodId = 'qingyang' | 'zhuming' | 'baizang' | 'xuanying'
export type GiftId = 'petals' | 'peaches' | 'sprites' | 'starfall' | 'shade' | 'sunwheel' | 'kites' | 'ginkgo' | 'barns' | 'icelotus' | 'crystal' | 'aurora'
/** Something the town keeps: what it does, and what can be seen of it from then on. */
export type GodGift = { id: GiftId; name: Text; boon: Text; sign: Text }
export type God = {
  id: GodId; name: Text; title: Text; motto: Text
  /** What people notice an hour before. */
  near: Text
  /** The hour of the day at which it comes by itself, on the second day of its season. */
  hour: number
  /** What it likes to find on the altar, besides light. */
  likes: Store | 'glow'; why: Text
  /** What every visit brings at once. */
  brings: Text; gifts: readonly [GodGift, GodGift, GodGift]
}
const gift = (id: GiftId, zh: string, en: string, boonZh: string, boonEn: string, signZh: string, signEn: string): GodGift => ({ id, name: T(zh, en), boon: T(boonZh, boonEn), sign: T(signZh, signEn) })
/** In the order of the seasons. */
export const GODS: readonly God[] = [
  { id: 'qingyang', name: T('青阳', 'Qingyang'), title: T('春神青阳', 'Qingyang, Spirit of Spring'), motto: T('一路花开，万物有信', 'Wherever it passes, everything breaks into blossom'), hour: 8, likes: 'food', why: T('春天要播种，青阳喜欢一篮饱满的粮食。', 'Spring is for sowing. Qingyang likes a full basket of grain.'),
    near: T('风里忽然全是花香。大家放下手里的活，往天上看。', 'All at once the wind smells of blossom. Everybody puts their work down and looks up.'), brings: T('田里浇足了春雨，庄稼蹿高一截', 'Spring rain on every field, and the crops shoot up'),
    gifts: [gift('petals', '花信风', 'Blossom wind', '每天清晨大家都更开心一点', 'Everybody wakes up a little gladder', '花瓣一年四季都在镇上飘', 'Petals drift over the town all year round'),
      gift('peaches', '长春桃', 'Evergreen peach', '庄稼长得快两成', 'Crops grow a fifth faster', '河边多了一排不谢的桃树', 'A row of peach trees by the river that never stops blooming'),
      gift('sprites', '花灵', 'Flower sprites', '朋友之间更容易亲近', 'Friendships grow faster', '小小的花灵绕着广场和大树转圈', 'Tiny flower sprites dance round the square and the great tree')] },
  { id: 'zhuming', name: T('朱明', 'Zhuming'), title: T('夏神朱明', 'Zhuming, Spirit of Summer'), motto: T('一夜长高，萤火漫天', 'The trees reach up, and fireflies fill the sky'), hour: 19.6, likes: 'glow', why: T('夏夜最亮。朱明喜欢一捧自己攒下来的光。', 'Summer nights are bright. Zhuming likes light that somebody has gathered.'),
    near: T('天还没黑透，树叶先亮了。大家都走到外面来。', 'It is not quite dark, and the leaves have begun to shine. Everybody comes outside.'), brings: T('萤火虫从草丛飞到树梢，光罐也亮了', 'Fireflies rise from the grass to the treetops, and the jar grows brighter'),
    gifts: [gift('starfall', '流萤', 'Firefly dance', '萤火虫多一成半', 'Fifteen in a hundred more fireflies', '每个晴夜都有萤火虫从草间飞起', 'Fireflies rise from the grass on clear nights'),
      gift('shade', '浓荫', 'Deep shade', '光罐能多装 20 点光', 'The jar holds 20 more light', '大树和所有的树都再高一截', 'The great tree and all the others stand taller'),
      gift('sunwheel', '日轮', 'Sun wheel', '每个小奇迹都能照顾到更远', 'Every miracle reaches further', '夜里大树背后有一轮慢慢转的光', 'At night a slow wheel of light turns behind the great tree')] },
  { id: 'baizang', name: T('白藏', 'Baizang'), title: T('秋神白藏', 'Baizang, Spirit of Autumn'), motto: T('金风送叶，百鸢同飞', 'Golden wind, golden leaves, a hundred kites'), hour: 15.4, likes: 'crafts', why: T('秋天是做东西的好天气。白藏喜欢手工扎的小玩意儿。', 'Autumn is the weather for making things. Baizang likes whatever was made by hand.'),
    near: T('远处有哨声，是风筝上的竹哨。大家都在找它从哪儿来。', 'There is a whistle far away, the bamboo kind that is tied to kites. Everybody is looking for it.'), brings: T('一阵金风，粮食和木材都堆得更高', 'One golden gust, and both food and wood are piled higher'),
    gifts: [gift('kites', '百鸢', 'A hundred kites', '访客来得更勤', 'Visitors come more often', '白天总有几只大风筝停在天上', 'By day a few great kites always stand in the sky'),
      gift('ginkgo', '金银杏', 'Golden ginkgo', '收成多两成', 'Harvests are a fifth larger', '田边多了几棵永远金黄的银杏', 'A few ginkgos by the fields that stay golden for ever'),
      gift('barns', '丰藏', 'Full barns', '每天清晨多几份粮食和木材', 'Some extra food and wood every morning', '落叶里夹着金粉，白天一闪一闪', 'There is gold dust among the leaves, and it glints all day')] },
  { id: 'xuanying', name: T('玄英', 'Xuanying'), title: T('冬神玄英', 'Xuanying, Spirit of Winter'), motto: T('雪落成莲，步步生光', 'Snow that opens into lotus, and light at every step'), hour: 17.6, likes: 'wood', why: T('冬天要生火。玄英喜欢劈得整整齐齐的木头。', 'Winter needs a fire. Xuanying likes neatly split wood.'),
    near: T('风停了，云慢慢亮起来。谁都没有大声说话。', 'The wind has stopped, and the clouds are slowly growing light. Nobody speaks loudly.'), brings: T('着凉的人都好了，雪里还捡到不少好料子', 'Everybody who had a cold is well, and there are fine makings in the snow'),
    gifts: [gift('icelotus', '冰莲', 'Ice lotus', '作坊的手作多一成半', 'Workshops turn out fifteen in a hundred more crafts', '透明的莲花一年四季浮在水上', 'Lotuses as clear as glass float on the water all year'),
      gift('crystal', '琼枝', 'Crystal boughs', '盖房子快一成半', 'Building goes fifteen in a hundred faster', '林子里有几棵树结了不化的冰晶', 'A few trees in the woods wear frost that never melts'),
      gift('aurora', '天衣', 'Robe of light', '每个实现的心愿多还 1 点光', 'Every wish gives back 1 more light', '每个晴夜都有极光', 'There are northern lights on every clear night')] },
]
export const godById = new Map(GODS.map((g, i) => [g.id, i]))
export const GIFTS = GODS.flatMap((g, god) => g.gifts.map((q, i) => ({ ...q, god, level: i + 1 })))
export const giftById = new Map(GIFTS.map(q => [q.id, q]))
