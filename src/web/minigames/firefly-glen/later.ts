// Chapters thirteen to fifty: five more years, one for every isle that comes drifting out of the clouds. Each begins with
// the town as it had grown by then, so any of them can be played alone. A town of the fourth year has a skyline: a few tall
// houses, more with a floor on top, and between them low ones under roses.
import { FEATURES, type Feature, type Setup } from './glen'
import { duo, goal, pair, trio, two, type Chapter } from './pages'
import { T, type Text } from './words'
import type { WorkId } from './world'

const MIX = [pair, trio, two, duo, trio, two, pair, trio, two, duo] as const
/** The first homes of the valley, and some on the isles, each with its usual mix of people. */
const homes = (valley: number, ...isles: string[]): Setup['homes'] => [...Array.from({ length: valley }, (_, i) => 'h' + (i + 1)), ...isles].map((id, i) => [id, MIX[i % MIX.length]] as const)
const some = (...more: Feature[]): readonly Feature[] => ['stage', ...more]

// ---- The town as it was in each year ---------------------------------------------------------------------------------
type Base = Omit<Setup, 'seed' | 'chapter' | 'season' | 'goals' | 'extra' | 'hour'>
const SECOND: Base = {
  homes: homes(8), built: ['bakery', 'mill', 'teahouse', 'sawmill', 'school', 'smithy', 'greenhouse', 'market'], fields: ['field2', 'field3'], works: ['lamps', 'footbridge'], level: 5, gate: true, halls: ['well', 'seeds', 'flutes', 'moths', 'doors', 'mirror', 'heart'], marks: ['bench', 'chimes', 'sunring'],
  food: 60, wood: 30, glow: 40, can: some(), stage: 1, bond: 26, couples: 2, skill: 4,
}
const BRIDGED: Base = { ...SECOND, works: ['lamps', 'footbridge', 'spanwish'], homes: homes(8, 'h11') }
const WISHING: Base = { ...BRIDGED, stage: 2, mains: { shrine: 1 }, built: [...SECOND.built!, 'shrine', 'kiln'], homes: homes(8, 'h11', 'h12'), decos: { v1: 'flowerbed', v2: 'lamppost', v6: 'seat' }, crafts: 8 }
const THIRD: Base = {
  ...WISHING, built: [...WISHING.built!, 'loom', 'lanterns', 'inn'], homes: homes(9, 'h11', 'h12', 'h13'), mains: { shrine: 3 }, marks: ['bench', 'chimes', 'sunring', 'postbox', 'twinlamps'], can: FEATURES, tiers: { h1: 2, h2: 2, bakery: 2, loom: 2, lamps: 2 }, boughs: { lantern: 1, blossom: 1 },
  decos: { ...WISHING.decos, v3: 'birdbath', v5: 'gnome', v9: 'topiary', v16: 'arch', 'w-a': 'flowerbed', 'w-b': 'ringtree', 'w-c': 'lamppost' }, food: 90, wood: 36, crafts: 24, glow: 50, bond: 30, couples: 3, skill: 8,
}
const HERBS: Base = { ...THIRD, works: ['lamps', 'footbridge', 'spanwish', 'spanherb'], homes: homes(9, 'h11', 'h12', 'h13', 'h14') }
const HEALING: Base = { ...HERBS, stage: 3, mains: { shrine: 3, healtree: 1 }, built: [...THIRD.built!, 'healtree'], homes: homes(9, 'h11', 'h12', 'h13', 'h14', 'h15'), boughs: { lantern: 1, blossom: 1, nest: 1, swing: 1 } }
/** From the summer of the third year on the great tree stands above every roof. */
const TOWERING: Base = { ...HEALING, form: 1 }
const FOURTH: Base = {
  ...TOWERING, built: [...HEALING.built!, 'herbalist', 'orchard', 'jam', 'stage', 'bath'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15'), mains: { shrine: 4, healtree: 3 }, marks: [...THIRD.marks!, 'lamb', 'teapot', 'snowlamp'], works: [...HERBS.works!, 'paving'],
  tiers: { ...THIRD.tiers, h1: 3, h3: 2, h4: 2, h11: 2, mill: 2, teahouse: 2, school: 2, orchard: 2 }, omens: { goldfish: 1 }, lofts: { teahouse: ['terrace'], lanterns: ['garden'], h1: ['roses'], h4: ['meadow'], bakery: ['lamps'], h14: ['pond'] },
  decos: { ...THIRD.decos, v4: 'mushlamp', v8: 'flowercart', v11: 'sundial', v17: 'fountain', 'w-d': 'seat', 'e-a': 'birdbath', 'e-b': 'slide', 'e-c': 'lamppost', 'e-d': 'bookbox' }, food: 130, wood: 44, crafts: 34, glow: 60, bond: 34, couples: 4, skill: 12,
}
const STAIRS: Base = { ...FOURTH, works: [...FOURTH.works!, 'spanmount'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h17') }
const TEMPLE: Base = { ...STAIRS, stage: 4, mains: { shrine: 4, healtree: 3, temple: 1 }, built: [...FOURTH.built!, 'temple'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h17', 'h18'),
  lofts: { ...FOURTH.lofts, teahouse: ['terrace', 'music'], herbalist: ['garden'], h6: ['room'], h2: ['lamps'], jam: ['roses'], kiln: ['pond'] } }
const FIFTH: Base = {
  ...TEMPLE, built: [...TEMPLE.built!, 'teagarden', 'mason', 'music', 'museum', 'dairy', 'library'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19'), mains: { shrine: 4, healtree: 4, temple: 4 }, marks: [...FOURTH.marks!, 'stonepair', 'spyglass'], works: [...STAIRS.works!, 'avenue', 'plaza'],
  tiers: { ...FOURTH.tiers, h2: 3, h5: 2, h6: 2, h12: 2, h14: 2, bakery: 3, loom: 3, sawmill: 2, smithy: 2, inn: 2, jam: 2, mason: 2, paving: 2 }, boughs: { lantern: 2, blossom: 2, nest: 1, swing: 1, honey: 1, chime: 1 }, omens: { goldfish: 1, cranes: 1 },
  lofts: { ...TEMPLE.lofts, library: ['books', 'terrace'], lanterns: ['garden', 'stars'], herbalist: ['garden', 'books'], museum: ['stars'], mill: ['craft'], h3: ['room'], h1: ['roses', 'pond'], h2: ['lamps', 'meadow'], h4: ['meadow', 'arbor'], h5: ['doves'], h12: ['pond'], h15: ['lamps'], h17: ['roses'], loom: ['meadow'], bath: ['roses'], mason: ['roses'] },
  decos: { ...FOURTH.decos, v10: 'koipole', v13: 'stove', v18: 'gazebo', 'w-e': 'gnome', 'w-f': 'pergola', 'm-a': 'stonecat', 'm-b': 'pergola', 'm-c': 'lamppost' }, food: 180, wood: 54, crafts: 46, glow: 70, bond: 38, couples: 6, skill: 18,
}
const HARBOUR: Base = { ...FIFTH, works: [...FIFTH.works!, 'spanhaven'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20') }
const HAVEN: Base = { ...HARBOUR, stage: 5, mains: { ...FIFTH.mains, beacon: 1 }, built: [...FIFTH.built!, 'beacon'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20', 'h21'), boats: 2 }
const SIXTH: Base = {
  ...HAVEN, built: [...HAVEN.built!, 'boatyard', 'glass', 'bazaar', 'noodle', 'dock', 'apiary', 'post'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20', 'h21', 'h22'), mains: { shrine: 5, healtree: 5, temple: 4, beacon: 3 }, marks: [...FIFTH.marks!, 'anchor', 'redsail', 'scarecrow'],
  tiers: { ...FIFTH.tiers, h3: 3, h4: 3, h7: 2, h8: 2, h11: 3, h13: 2, h17: 2, h20: 2, mill: 3, teahouse: 3, glass: 2, music: 2, museum: 2, orchard: 3, lamps: 3, plaza: 2 }, boughs: { lantern: 2, blossom: 2, nest: 1, swing: 1, honey: 1, chime: 1, house: 1, moon: 1 }, form: 2, omens: { goldfish: 2, cranes: 1, lotus: 1, cat: 1 },
  lofts: {
    ...FIFTH.lofts, library: ['books', 'terrace', 'garden'], teahouse: ['terrace', 'music', 'garden'], lanterns: ['garden', 'stars', 'terrace'], herbalist: ['garden', 'books', 'garden'], museum: ['stars', 'terrace'], noodle: ['terrace', 'music'], mill: ['craft', 'garden'], h6: ['room', 'garden'], h18: ['room'], h10: ['music'], h11: ['garden'], h16: ['nursery'], inn: ['terrace'], dairy: ['terrace'],
    h1: ['roses', 'pond', 'lamps'], h7: ['roses'], h8: ['lamps', 'arbor'], h9: ['meadow'], h12: ['pond', 'roses'], h13: ['roses'], h14: ['pond', 'roses'], h19: ['meadow'], h20: ['roses', 'lamps'], h22: ['doves'], bakery: ['lamps', 'roses'], greenhouse: ['meadow'], post: ['doves'], jam: ['roses', 'lamps'], bazaar: ['lamps'], boatyard: ['lamps'],
  },
  decos: { ...FIFTH.decos, v7: 'pinwheel', v12: 'flowerbed', v14: 'lamppost', v15: 'topiary', 'e-e': 'sundial', 'e-f': 'fountain', 'm-d': 'flowercart', 'm-f': 'gazebo', 'n-a': 'koipole', 'n-b': 'carousel', 'n-c': 'lamppost', 'n-d': 'birdbath' }, food: 240, wood: 64, crafts: 60, glow: 80, bond: 42, couples: 7, skill: 26,
}
const SILVER: Base = { ...SIXTH, works: [...SIXTH.works!, 'spanstar'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20', 'h21', 'h22', 'h23') }
const STARS: Base = {
  ...SILVER, stage: 6, mains: { ...SIXTH.mains, dome: 1 }, built: [...SIXTH.built!, 'dome'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20', 'h21', 'h22', 'h23', 'h24'), omens: { ...SIXTH.omens, cranes: 2, dragon: 1 },
  lofts: { ...SIXTH.lofts, library: ['books', 'terrace', 'garden', 'stars'], museum: ['stars', 'books', 'terrace'], noodle: ['terrace', 'music', 'terrace'], h18: ['room', 'terrace'], h21: ['garden', 'stars'], music: ['music'], glass: ['craft'], school: ['books'], h23: ['roses'], h2: ['lamps', 'meadow', 'roses'], h13: ['roses', 'lamps'], h17: ['roses', 'lamps'], mason: ['roses', 'lamps'], orchard: ['meadow'] },
}
/** The town at its finest, for the last page. */
const FINEST: Base = {
  ...STARS, homes: SIXTH.homes, built: [...STARS.built!, 'moongarden', 'clock', 'academy', 'theatre'], mains: { shrine: 6, healtree: 6, temple: 6, beacon: 5, dome: 4 }, boughs: { lantern: 2, blossom: 2, nest: 2, swing: 2, honey: 2, chime: 2, house: 2, moon: 2 }, omens: { goldfish: 3, cranes: 2, lotus: 2, cat: 2, turtle: 2, phoenix: 1, dragon: 2, islets: 1 },
  tiers: { ...STARS.tiers, sawmill: 3, smithy: 3, avenue: 3, plaza: 3, paving: 3, stage: 3, market: 3 },
  lofts: { ...STARS.lofts, library: ['books', 'terrace', 'garden', 'terrace', 'stars'], clock: ['craft', 'music', 'craft', 'stars'], academy: ['books'], h4: ['meadow', 'arbor', 'lamps'], h5: ['doves', 'meadow', 'roses'], h9: ['meadow', 'roses'], h15: ['lamps', 'arbor'], h19: ['meadow', 'pond'], h22: ['doves', 'meadow'], theatre: ['roses', 'lamps'], moongarden: ['lamps', 'pond'], smithy: ['lamps'], sawmill: ['meadow'], bakery: ['lamps', 'roses', 'arbor'] },
}

// ---- The story -------------------------------------------------------------------------------------------------------
type More = Partial<Setup> & { goals: Setup['goals']; extra: Setup['extra'] }
const page = (n: number, season: number, days: number, title: Text, open: readonly Text[], close: Text, base: Base, allow: readonly WorkId[], more: More): Chapter =>
  ({ n, title, season, days, open, close, setup: { sky: 'clear', next: ['clear', 'cloud', 'clear', season === 3 ? 'snow' : 'rain'], day: 0, hour: 6.8, ...base, allow, ...more, seed: 100 + n * 7, chapter: n, season } })

export const LATER: readonly Chapter[] = [
  // The second year: the Wishing Isle.
  page(13, 0, 4, T('桥那头的岛', 'The Isle across the Bridge'),
    [T('新的一年，云海里漂来一座岛，在西边停了下来。岛上只有柳树、草地和一片安静。', 'In the new year an isle came drifting out of the clouds and stopped to the west. There was nothing on it but willows, grass and quiet.'), T('大家站在崖边看了三天，终于有人说出口：架一座桥吧。', 'People stood at the edge and looked at it for three days. Then somebody finally said it: let us build a bridge.'), T('桥要攒不少材料。打开告示牌，看看还差什么。', 'A bridge takes some saving up for. The notice board shows what is still missing.')],
    T('第一个走过桥的是一只鸭子。第二个，是追鸭子的人。', 'The first across the bridge was a duck. The second was whoever was chasing the duck.'),
    SECOND, ['spanwish', 'cottage', 'kiln', 'apiary'], { near: 'wish', goals: [goal('build', 1, '架起听愿桥', 'Build the bridge to the Wishing Isle', 'spanwish'), goal('settle', 2, '听愿岛上住进 2 位居民', 'Have 2 people living on the Wishing Isle', 'wish')], extra: [goal('grant', 9, '实现 9 个心愿', 'Grant 9 wishes')] }),
  page(14, 0, 3, T('祈愿所', 'The Wishing House'),
    [T('岛上的柳树特别爱听人说话。有人对着树说了一个愿望，叶子全都翻了过来。', 'The willows on the isle are good listeners. Somebody told one of them a wish, and every leaf turned over.'), T('这里该有一间屋子，专门放愿望。大家画了十一张图，每张都有同一扇圆窗。', 'This is the place for a house of wishes. There are eleven drawings of it already, and each has the same round window.')],
    T('屋子落成那天，檐下挂满了写好的心愿。最高的那一张写着：先谢谢你。', 'On the day it was finished, written wishes hung all along the eaves. The highest of them said: thank you in advance.'),
    BRIDGED, ['shrine', 'cottage', 'kiln'], { wood: 46, food: 80, crafts: 6, goals: [goal('build', 1, '建成祈愿所', 'Build the Wishing House', 'shrine'), goal('cast', 2, '唱起 2 次“歌声”', 'Cast Song twice', 'song')], extra: [goal('grant', 8, '实现 8 个心愿', 'Grant 8 wishes')] }),
  page(15, 0, 3, T('纸灯笼', 'Paper Lanterns'),
    [T('花灯夜快到了。今年要挂的灯比去年多，挂灯的地方却不够了。', 'Lantern Night is close. There are more lanterns this year than there are places to hang them.'), T('路边空着不少角落。摆上花坛、长椅或者路灯，路过的人就会停一停。', 'There are plenty of empty corners along the roads. Put a flower bed, a seat or a lamp there, and people will stop for a while.')],
    T('有一只灯笼糊歪了。挂上去以后，大家都说那只最像月亮。', 'One lantern came out crooked. Once it was up, everybody agreed that it looked the most like the moon.'),
    WISHING, ['lanterns', 'loom', 'cottage'], { day: 1, can: some('deco'), decos: {}, crafts: 14, wood: 34, goals: [goal('deco', 5, '在路边摆上 5 样装饰', 'Put up 5 decorations by the road'), goal('lantern', 20, '在花灯夜放 20 盏灯', 'Let 20 lanterns go on Lantern Night')], extra: [goal('build', 1, '建成纸灯坊', 'Build the lantern workshop', 'lanterns')] }),
  page(16, 1, 3, T('会唱歌的风', 'The Wind That Sings'),
    [T('风从祈愿所里穿过去，出来的时候带着调子。听见的人会放下手里的活，站一会儿。', 'Wind goes into the Wishing House and comes out with a tune. Whoever hears it stops work and stands still for a while.'), T('有几个人正在闹别扭。也许不用劝，唱一支歌就好。', 'A few people are not on speaking terms. Perhaps nobody has to talk them round. Perhaps a song will do.'), T('给祈愿所献上光，它也会像大树一样长大。', 'Give light to the Wishing House, and it will grow just as the tree did.')],
    T('后来大家都忘了是谁先开口唱的。只记得最后一句，是一起唱的。', 'Later nobody could say who had started singing. They only remembered that the last line was sung by everyone.'),
    WISHING, ['loom', 'lanterns', 'cottage', 'apiary'], { cross: 3, glow: 18, can: some('deco'), goals: [goal('main', 2, '祈愿所长到第 2 级', 'Bring the Wishing House to level 2', 'shrine'), goal('cast', 6, '唱起 6 次“歌声”', 'Cast Song 6 times', 'song')], extra: [goal('dear', 4, '有 4 对挚友', 'Have 4 pairs of dear friends')] }),
  page(17, 1, 4, T('织云的人', 'Cloud Weavers'),
    [T('有人发现，西边的云薄得可以抽出丝来。织成伞，雨落在上面都没有声音。', 'Somebody has found that the western clouds are thin enough to draw thread from. Rain makes no sound on an umbrella of cloud cloth.'), T('手作可以用来翻修老房子。点开一间屋子，看看它还能变成什么样。', 'Handicrafts go into doing up old buildings. Open a house or a workshop to see what it could become.')],
    T('翻修完的屋子多了一扇窗。从里面看出去，还是原来的小镇，只是更亮一些。', 'The house they did up has one more window. The town outside is the same, only a little brighter.'),
    WISHING, ['loom', 'lanterns', 'cottage'], { crafts: 14, wood: 36, can: some('deco', 'tier'), goals: [goal('build', 1, '建成织云坊', 'Build the cloud weavery', 'loom'), goal('raise', 2, '翻修 2 处屋子或作坊', 'Do up 2 homes or workshops')], extra: [goal('grant', 11, '实现 11 个心愿', 'Grant 11 wishes')] }),
  page(18, 2, 4, T('客栈的第一位客人', 'The First Guest at the Inn'),
    [T('客栈才盖到一半，门口已经有人坐着等了。那是一只很大的兔子。', 'The inn is only half built, and somebody is already waiting at the door. It is a very large rabbit.'), T('有些心愿不要奇迹，只要一篮吃的、几块木头，或者一件手作。仓里有的，就送过去吧。', 'Some wishes need no miracle, only a basket of food, a few boards or something made by hand. If the stores have it, send it over.')],
    T('客栈的留言本第一页写着：床很软，月亮很近，还会再来。', 'The first page of the guest book says: soft bed, close to the moon, will come again.'),
    { ...WISHING, built: [...WISHING.built!, 'loom', 'lanterns'], mains: { shrine: 2 }, tiers: { h1: 2, bakery: 2 } }, ['inn', 'cottage', 'post', 'apiary'], { food: 80, crafts: 16, can: some('deco', 'tier', 'gift'), plan: [{ day: 0, hour: 9, guest: 'rabbit' }, { day: 0, hour: 9.4, wish: 'potful' }, { day: 0, hour: 13, wish: 'fence' }, { day: 1, hour: 8.6, wish: 'blocks' }, { day: 1, hour: 14, wish: 'quilt' }, { day: 2, hour: 9, wish: 'cradle' }, { day: 2, hour: 10, guest: 'pedlar' }],
      goals: [goal('build', 1, '建成客栈', 'Build the inn', 'inn'), goal('gift', 4, '从仓里送出 4 份东西', 'Send 4 things from the stores')], extra: [goal('guest', 2, '答复 2 位访客', 'Answer 2 visitors')] }),
  page(19, 2, 4, T('一个人的梦想', 'One Person\'s Dream'),
    [T('有人最近总在纸上画东西，画完揉掉，揉掉又展平。', 'Somebody keeps drawing things on paper, crumpling them up and smoothing them out again.'), T('梦想要分三步走。点开一张脸，能看见那个人走到了哪里。', 'A dream takes three steps. Tap a face to see how far somebody has come.')],
    T('梦想成真的那天晚上，全镇都睡得很晚。原来高兴也会传染。', 'On the night the dream came true the whole town went to bed late. Happiness turns out to be catching.'),
    { ...WISHING, built: [...WISHING.built!, 'loom', 'lanterns', 'inn'], mains: { shrine: 2 }, tiers: { h1: 2, h2: 2, bakery: 2 } }, ['post', 'cottage', 'apiary', 'dock'], { skill: 9, dreams: 1, food: 80, crafts: 14, can: some('deco', 'tier', 'gift', 'lives', 'dream'), plan: [{ day: 0, hour: 7.2, dream: 'starmap' }], goals: [goal('dream', 1, '陪一个人走完梦想', 'See one person\'s dream through'), goal('skilled', 3, '3 个人的手艺长进一级', 'Have 3 people get better at their trade')], extra: [goal('grant', 13, '实现 13 个心愿', 'Grant 13 wishes')] }),
  page(20, 3, 4, T('千盏愿灯', 'A Thousand Lights'),
    [T('雪灯节快到了。祈愿所檐下的心愿挂了三层，风一吹，哗啦啦地响。', 'Snowlight is close. Wishes hang three deep under the eaves of the Wishing House and rustle whenever the wind blows.'), T('大树也想热闹一下。它最高的那根枝上，好像要长出点什么。', 'The great tree would like to join in. Something seems to be growing on its highest bough.')],
    T('那天夜里放出去的灯，比天上的星还多一盏。多的那一盏，是给你的。', 'That night there was one more lantern in the air than there were stars. The extra one was for you.'),
    { ...THIRD, mains: { shrine: 2 }, boughs: {}, homes: homes(8, 'h11', 'h12') }, ['cottage', 'post', 'dock', 'kiln'], { can: some('deco', 'tier', 'gift', 'lives', 'dream', 'bough'), goals: [goal('bough', 1, '让大树长出一根新枝', 'Grow a new bough on the great tree'), goal('lantern', 25, '在雪灯节放 25 盏灯', 'Let 25 lanterns go at Snowlight')], extra: [goal('main', 3, '祈愿所长到第 3 级', 'Bring the Wishing House to level 3', 'shrine')] }),

  // The third year: the Herb Isle.
  page(21, 0, 5, T('东边的岛', 'The Isle in the East'),
    [T('东边的云里飘来一股药草香。第二天早上，岛就停在那里了。', 'A smell of herbs came drifting out of the eastern clouds. The next morning the isle was simply there.'), T('镇上没有人懂草药，不过每个人都有一个懂草药的奶奶。', 'Nobody in town knows about herbs, but everyone has a grandmother who does.')],
    T('岛上的第一晚，新邻居闻着薄荷睡着了，一个喷嚏也没有打。', 'On the first night the new neighbours fell asleep to the smell of mint, and nobody sneezed once.'),
    THIRD, ['spanherb', 'cottage', 'post', 'dock'], { near: 'herb', wood: 56, goals: [goal('build', 1, '架起百草桥', 'Build the bridge to the Herb Isle', 'spanherb'), goal('settle', 2, '百草岛上住进 2 位居民', 'Have 2 people living on the Herb Isle', 'herb')], extra: [goal('grant', 12, '实现 12 个心愿', 'Grant 12 wishes')] }),
  page(22, 0, 3, T('健康树', 'The Healing Tree'),
    [T('岛的正中有一棵小树，树干是暖的。靠着它打盹的猫，醒来都跑得特别快。', 'In the middle of the isle stands a small tree, and its trunk is warm. Cats that nap against it wake up and run faster than before.'), T('大家想给它围一圈矮墙，再盖一间小屋，让它安心长大。', 'People would like to build it a low wall and a small house, so that it can grow up in peace.')],
    T('树又高了一截。镇上最老的人说，今天走路的时候，两个膝盖都在唱歌。', 'The tree has grown taller. The oldest person in town says that both knees were singing on the way home.'),
    HERBS, ['healtree', 'cottage', 'orchard', 'herbalist'], { wood: 40, food: 110, crafts: 30, goals: [goal('build', 1, '建成健康树', 'Build the Healing Tree', 'healtree'), goal('cast', 3, '用 3 次“花开”', 'Cast Bloom 3 times', 'bloom')], extra: [goal('deco', 3, '摆上 3 样装饰', 'Put up 3 decorations')] }),
  page(23, 1, 3, T('花开的声音', 'The Sound of Flowers Opening'),
    [T('有人半夜听见“啵”的一声，出去一看，是一朵花开了。', 'Somebody heard a small pop in the middle of the night and went out to look. A flower had opened.'), T('大树也听见了，四根枝条一起伸了个懒腰。把光献给它，它就会长得比屋顶还高。', 'The great tree has heard it as well, and all four of its boughs are stretching. Give it your light, and it will grow taller than the roofs.'), T('“花开”落在田边，庄稼也跟着长。落在人身边，大家会走得慢一点。', 'Where Bloom falls beside a field, the crops grow too. Where it falls beside people, they walk a little more slowly.')],
    T('那个夏天，全镇都走得很慢。谁也没有迟到，因为大家都仰着头看树。', 'Everybody walked slowly that summer. Nobody was late, because everybody was looking up at the tree.'),
    HEALING, ['orchard', 'herbalist', 'cottage', 'stage'], { ripe: .5, given: { form: 60 }, goals: [goal('form', 1, '让大树长成参天树', 'Help the great tree outgrow every roof'), goal('main', 2, '健康树长到第 2 级', 'Bring the Healing Tree to level 2', 'healtree')], extra: [goal('harvest', 60, '收获 60 份粮食', 'Harvest 60 food')] }),
  page(24, 1, 4, T('出师', 'No Longer an Apprentice'),
    [T('铁匠铺里多了一条小围裙。系围裙的人手忙脚乱，眼睛却很亮。', 'There is a new small apron in the smithy. Whoever is wearing it drops everything and beams.'), T('手艺是一天一天长出来的。翻修过的作坊容得下两个人，一个教，一个学。', 'A trade grows a day at a time. A workshop that has been done up has room for two: one to teach and one to learn.')],
    T('徒弟打出了第一把没有弯的勺子。师傅把它挂在墙上，舍不得用。', 'The apprentice made the first spoon that was not bent. The master hung it on the wall and could not bear to use it.'),
    TOWERING, ['orchard', 'cottage', 'dairy', 'stage'], { skill: 11, crafts: 40, wood: 48, goals: [goal('skilled', 6, '6 个人的手艺长进一级', 'Have 6 people get better at their trade'), goal('raise', 3, '翻修 3 处屋子或作坊', 'Do up 3 homes or workshops')], extra: [goal('build', 1, '建成果园', 'Build the orchard', 'orchard')] }),
  page(25, 2, 4, T('果园', 'The Orchard'),
    [T('果树是去年种下的，说好五年才结果。它们大概没有听见。', 'The fruit trees were planted last year and were supposed to take five years. Perhaps they did not hear.'), T('果子一多，篮子就不够。篮子一多，人就不够。先把果园和果酱铺盖起来吧。', 'Too much fruit means too few baskets, and then too few hands. An orchard and a jam kitchen would help.')],
    T('果酱装了一百二十罐。有一罐是空的，标签上写着：没忍住。', 'They filled a hundred and twenty jars with jam. One is empty, and its label says: I could not resist.'),
    TOWERING, ['orchard', 'jam', 'cottage', 'herbalist'], { ripe: .4, mains: { shrine: 3, healtree: 2 }, goals: [goal('build', 1, '建成果园', 'Build the orchard', 'orchard'), goal('build', 1, '建成果酱铺', 'Build the jam kitchen', 'jam')], extra: [goal('harvest', 90, '收获 90 份粮食', 'Harvest 90 food')] }),
  page(26, 2, 4, T('成家', 'Sharing a Home'),
    [T('有两个人总在桥中间碰见。一个说顺路，另一个也说顺路，可两家在相反的方向。', 'Two people keep meeting in the middle of the bridge. Each says it is on the way home. Their homes lie in opposite directions.'), T('在萤灯下牵线，线会系得更牢。两颗心都满了，就会想住到一起。', 'A thread holds twice as well in the light of a glowlamp. Once two hearts are full, the two will want to share a home.')],
    T('搬家只用了一趟：两把椅子，一只锅，还有一个谁也舍不得扔的破茶壶。', 'Moving took a single trip: two chairs, one pot and a cracked teapot that neither of them could throw away.'),
    TOWERING, ['cottage', 'jam', 'orchard', 'dairy'], { mains: { shrine: 3, healtree: 2 }, couples: 0, sweet: true, bond: 40, homes: [['h1', two], ['h2', trio], ['h3', two], ['h4', duo], ['h5', two], ['h6', duo], ['h7', pair], ['h8', two], ['h11', duo], ['h12', two], ['h13', duo], ['h14', two], ['h15', duo]], glow: 78, goals: [goal('wed', 1, '让一对相爱的人住到一起', 'Have a couple move in together'), goal('dear', 8, '有 8 对挚友', 'Have 8 pairs of dear friends')], extra: [goal('grant', 14, '实现 14 个心愿', 'Grant 14 wishes')] }),
  page(27, 3, 3, T('打喷嚏的冬天', 'The Winter of Sneezes'),
    [T('第一个喷嚏是从面包房传出来的。到了中午，连大树都抖了一下。', 'The first sneeze came from the bakery. By noon even the great tree gave a shiver.'), T('着凉的人要暖阳、热汤，或者一点好运气。盖好百草堂，生病的人会少一些。', 'A cold wants warm sun, hot soup or a little luck. Once there is a herbalist, there will be fewer of them.')],
    T('最后一个喷嚏特别响，把屋顶上的雪都震了下来。大家鼓了掌。', 'The last sneeze was so loud that it brought the snow down from the roof. Everybody clapped.'),
    TOWERING, ['herbalist', 'cottage', 'jam', 'bath'], { mains: { shrine: 3, healtree: 1 }, sky: 'snow', joy: 48, food: 120, plan: [{ day: 0, hour: 8.2, wish: 'sneezes' }, { day: 0, hour: 10, wish: 'hoarse' }, { day: 1, hour: 8.6, wish: 'ankle' }, { day: 1, hour: 11, wish: 'sneezes' }, { day: 2, hour: 9, wish: 'hoarse' }], goals: [goal('build', 1, '建成百草堂', 'Build the herbalist\'s', 'herbalist'), goal('heal', 4, '治好 4 个不舒服的人', 'Help 4 people who feel poorly')], extra: [goal('joy', 82, '小镇的暖意达到 82', 'Bring the town\'s warmth to 82')] }),
  page(28, 3, 4, T('百草宴', 'The Herb Feast'),
    [T('冬天最冷的那几天，老人们说应该煮一锅汤，锅要大到能坐进去三个孩子。', 'For the coldest days of the winter the elders suggest soup, in a pot large enough to seat three children.'), T('粮食攒够了，就在告示牌那里摆一次长桌。全镇一起吃饭，晚上的萤火虫也会多起来。', 'When there is enough food, call everybody to the long tables from the notice board. The whole town eats together, and there are more fireflies that night.'), T('过年的桌上该有一条鱼，云海里却钓不到。孩子们说：天那么大，总该有鱼吧？点开大树，看看谁会听见。', 'A feast at the turn of the year needs a fish, and there are none in the clouds. The children say: the sky is so large, there must be fish up there. Tap the great tree and see who is listening.')],
    T('汤喝完了，锅底躺着一把勺子。抬头一看，天上游着一群金鱼。老人们说：勺子归孩子，鱼要留到明年。', 'When the soup was gone, there was a spoon at the bottom of the pot and a shoal of goldfish in the sky. The elders said: the spoon is for the children, and the fish are for next year.'),
    { ...TOWERING, built: [...HEALING.built!, 'herbalist', 'orchard'] }, ['cottage', 'jam', 'dairy', 'bath'], { mains: { shrine: 3, healtree: 2 }, sky: 'cloud', food: 170, tally: { harvest: 320 }, goals: [goal('banquet', 1, '摆一次长桌宴', 'Set the long tables once', undefined), goal('omen', 1, '在大树那里献上光，请来空中金鱼', 'Give light at the great tree and call the goldfish of the sky', 'goldfish')], extra: [goal('lantern', 30, '在雪灯节放 30 盏灯', 'Let 30 lanterns go at Snowlight')] }),

  // The fourth year: Season Peak.
  page(29, 0, 4, T('石阶通天', 'Stairs into the Clouds'),
    [T('北边的云散开一角，露出一座山。山顶还有雪，山脚已经开花。', 'In the north the clouds parted and showed a mountain, with snow still on its peak and flowers already at its foot.'), T('去那里要走石阶。有人数过，上去三百级，回来的时候是三百零一级。', 'The way there is all steps. Somebody has counted three hundred going up and three hundred and one coming back.')],
    T('第一个走到山顶的人喘了很久，然后说：风景很好，下次带椅子。', 'The first person to reach the top was out of breath for a long time and then said: lovely view, next time we bring chairs.'),
    FOURTH, ['spanmount', 'cottage', 'dairy', 'dock'], { near: 'mount', wood: 50, goals: [goal('build', 1, '砌好登云阶', 'Build the cloud stairs', 'spanmount'), goal('settle', 2, '四季峰上住进 2 位居民', 'Have 2 people living on Season Peak', 'mount')], extra: [goal('raise', 2, '翻修 2 处屋子或作坊', 'Do up 2 homes or workshops')] }),
  page(30, 0, 3, T('四季神庙', 'Temple of the Seasons'),
    [T('山顶有四根旧石柱，一根发芽，一根发烫，一根落叶，一根结霜。没有人知道是谁立的。', 'On the mountain stand four old pillars. One is sprouting, one is warm, one sheds leaves and one is covered in frost. Nobody knows who put them there.'), T('给它们盖一个屋顶吧。盖好以后，每个季节都可以去求一个祝福。', 'Let us give them a roof. Once it is finished, the town may ask for one blessing every season.')],
    T('四扇门里，只有春天那一扇开着。从门缝里看进去，另外三个季节正在下棋。', 'Of the four doors only the spring one is open. Through the crack you can see the other three seasons playing chess.'),
    STAIRS, ['temple', 'cottage', 'teagarden', 'mason'], { wood: 56, food: 150, crafts: 40, goals: [goal('build', 1, '建成四季神庙', 'Build the Temple of the Seasons', 'temple'), goal('bless', 1, '求来春天的祝福', 'Ask for a blessing of spring')], extra: [goal('grant', 12, '实现 12 个心愿', 'Grant 12 wishes')] }),
  page(31, 1, 4, T('茶山', 'The Tea Hill'),
    [T('山坡上的野茶没有人管，自己长成了一排一排，像是在等人。', 'Nobody has ever looked after the wild tea on the slope. It has grown in neat rows by itself, as if it were waiting for someone.'), T('好茶要慢慢揉，好屋子要慢慢长。修到最好的屋子，还能往上添一层，或者在门前种一片花。', 'Good tea takes slow hands, and so does a good house. One that is as good as it gets can still put on a floor, or a sea of flowers by the door.')],
    T('新茶装进罐子，每家门口放一罐。那天下午，全镇只听得见吹气的声音。', 'A tin of new tea was left at every door. All that could be heard that afternoon was people blowing on their cups.'),
    TEMPLE, ['teagarden', 'cottage', 'mason', 'dairy'], { crafts: 60, wood: 62, goals: [goal('build', 1, '开出茶山', 'Lay out the tea garden', 'teagarden'), goal('loft', 2, '给 2 处修到最好的屋子添一层楼，或者一院花', 'Give 2 finished houses a new floor or a garden')], extra: [goal('dear', 12, '有 12 对挚友', 'Have 12 pairs of dear friends')] }),
  page(32, 1, 4, T('石匠与雕像', 'The Stonemason'),
    [T('石匠敲了三天石头，只敲出一只耳朵。问是谁的耳朵，回答说：等它自己告诉我。', 'The mason has been tapping at a stone for three days and has found one ear. Asked whose it is, the mason says: I am waiting to be told.'), T('大块的空地放得下喷泉、凉亭和花架。盖好石匠坊，装饰会便宜一些。', 'The larger corners have room for a fountain, a gazebo or a wisteria walk. Once there is a stonemason, decorations cost less.')],
    T('石头里最后出来的是一只猫。有人说它夜里会换姿势，石匠说这可不归石匠管。', 'What came out of the stone in the end was a cat. Some say it changes its pose at night. The mason says that is no business of a mason.'),
    TEMPLE, ['mason', 'teagarden', 'cottage', 'dairy'], { crafts: 44, wood: 60, goals: [goal('build', 1, '建成石匠坊', 'Build the stonemason\'s yard', 'mason'), goal('deco', 10, '摆上 10 样装饰', 'Put up 10 decorations')], extra: [goal('deco', 1, '请回一只石猫', 'Bring home a stone cat', 'stonecat')] }),
  page(33, 2, 4, T('山谷音乐会', 'A Concert for the Valley'),
    [T('山上要有琴坊，谷里有戏台，中间隔着一大片回声。', 'There is going to be a lute maker on the mountain. There is a stage in the valley, and a great deal of echo in between.'), T('挑人多的地方唱，听的人会停下来，朋友也会变多。', 'Sing where there is a crowd. People stop to listen, and friendships grow.')],
    T('音乐会结束了，回声又多唱了一遍，还加了一段自己的。', 'After the concert the echo sang everything once more and added a verse of its own.'),
    { ...TEMPLE, built: [...TEMPLE.built!, 'teagarden', 'mason'] }, ['music', 'cottage', 'dairy', 'museum'], { mains: { shrine: 4, healtree: 3, temple: 2 }, cross: 4, goals: [goal('build', 1, '建成琴坊', 'Build the lute maker\'s', 'music'), goal('cast', 6, '唱起 6 次“歌声”', 'Cast Song 6 times', 'song')], extra: [goal('dear', 16, '有 16 对挚友', 'Have 16 pairs of dear friends')] }),
  page(34, 2, 4, T('时间博物馆', 'Museum of Time'),
    [T('每家的阁楼里都有一样没人认得、又舍不得扔的东西。', 'In every attic there is something that nobody recognises and nobody can bear to throw away.'), T('把它们放到一起，就是一座博物馆。山上还有两块总靠在一起的石头，也该有人讲讲它们的故事。', 'Put them all together and you have a museum. And there are two stones on the mountain that have always leaned against each other. Somebody ought to tell their story.'), T('有一只旧箱子里全是纸鹤，每一只都是一个实现了的心愿。箱子快装不下了，盖子老是自己动。', 'One old chest is full of paper cranes, one for every wish that has come true. It is nearly full, and its lid keeps moving by itself.')],
    T('博物馆的最后一间屋子是空的，门牌上写着：明天。', 'The last room of the museum is empty. The sign on its door says: tomorrow.'),
    { ...TEMPLE, built: [...TEMPLE.built!, 'teagarden', 'mason', 'music'], homes: homes(10, 'h11', 'h12', 'h13', 'h14', 'h15', 'h17', 'h18', 'h19') }, ['museum', 'cottage', 'dairy', 'library'], { mains: { shrine: 4, healtree: 3, temple: 2 }, wood: 60, food: 160, crafts: 44, tally: { grant: 98 }, plan: [{ day: 0, hour: 7.4, story: 'stonepair' }], goals: [goal('build', 1, '建成时间博物馆', 'Build the museum of time', 'museum'), goal('story', 1, '走完约定“两块石头”', 'See the promise "Two stones" through', 'stonepair')], extra: [goal('omen', 1, '凑满 110 个心愿，请来千纸鹤', 'Reach 110 wishes and call the thousand paper cranes', 'cranes')] }),
  page(35, 3, 4, T('长大以后', 'When They Are Grown'),
    [T('去年还够不着门把手的孩子，今年进门要低头了。', 'The child who could not reach the door handle last year has to stoop under the door frame now.'), T('长大了，就要选一件想做的事。手艺、梦想、第一间自己的屋子，都从这个冬天开始。', 'Growing up means choosing something to do. A trade, a dream, a first home of one\'s own: all of it begins this winter.')],
    T('量身高的门框没有再刻新的线。家里人把旧的那几条，又描了一遍。', 'No new line was cut into the door frame where the family marks heights. Somebody went over the old ones once more.'),
    { ...TEMPLE, built: [...TEMPLE.built!, 'teagarden', 'mason', 'music', 'museum'] }, ['cottage', 'dairy', 'library', 'dock'], { mains: { shrine: 4, healtree: 3, temple: 2 }, kids: .71, skill: 15, food: 190, plan: [{ day: 0, hour: 7.2, dream: 'spotlight' }], goals: [goal('grown', 2, '2 个孩子长大成人', 'See 2 children grow up'), goal('dream', 1, '陪一个人走完梦想', 'See one person\'s dream through')], extra: [goal('skilled', 6, '6 个人的手艺长进一级', 'Have 6 people get better at their trade')] }),
  page(36, 3, 4, T('四季同在', 'All Four Seasons at Once'),
    [T('神庙里传出一点动静：四扇门好像都想开，又都不好意思先开。', 'There are small noises from the temple. All four doors would like to open, and none of them wants to be the first.'), T('把神庙点到最亮，冬天也能求来两个祝福。', 'Light the temple up to the very top, and even winter will have two blessings.')],
    T('那天下午，山顶同时下雪、开花、落叶、蝉鸣。大家撑着伞，吃着瓜，看了很久。', 'That afternoon it snowed on the mountain, and flowers opened, and leaves fell, and cicadas sang. People stood under umbrellas eating melon and watched for a long time.'),
    { ...TEMPLE, built: [...TEMPLE.built!, 'teagarden', 'mason', 'music', 'museum'] }, ['cottage', 'dairy', 'library', 'avenue'], { mains: { shrine: 4, healtree: 3, temple: 3 }, glow: 44, food: 190, ripe: .3, goals: [goal('main', 4, '四季神庙长到第 4 级', 'Bring the Temple of the Seasons to level 4', 'temple'), goal('bless', 2, '求来 2 个冬天的祝福', 'Ask for 2 blessings of winter')], extra: [goal('harvest', 40, '在冬天收获 40 份粮食', 'Harvest 40 food in winter')] }),

  // The fifth year: Cloud Haven.
  page(37, 0, 5, T('云上有船', 'Boats on the Clouds'),
    [T('有个孩子说，云海上有一张帆。大人们说那是云。第二天，云靠了岸。', 'A child said there was a sail out on the clouds. The grown-ups said it was a cloud. The next day the cloud came in to shore.'), T('东北边漂来一座有码头的岛。码头很新，一艘船也没有。', 'An isle with a harbour has come drifting in from the north-east. The harbour is new, and there is not one boat in it.')],
    T('大家在码头上坐了一晚，腿垂在云海上晃。有人说，好像已经到了远方。', 'People sat on the quay all evening with their legs dangling over the clouds. It felt, somebody said, as if they were already far away.'),
    FIFTH, ['spanhaven', 'cottage', 'dock', 'apiary'], { near: 'haven', wood: 88, goals: [goal('build', 1, '架起归帆桥', 'Build the homecoming bridge', 'spanhaven'), goal('settle', 2, '云港住进 2 位居民', 'Have 2 people living in Cloud Haven', 'haven')], extra: [goal('deco', 6, '摆上 6 样装饰', 'Put up 6 decorations')] }),
  page(38, 1, 4, T('灯塔', 'The Lighthouse'),
    [T('船要回家，得先看见灯。最高的那块石头上，正好缺一座灯塔。', 'Before a boat can come home it has to see a light. The highest rock on the isle is exactly one lighthouse short.'), T('灯塔亮了，云船就会来。船上的人想要什么，就用镇上多出来的去换。', 'Once the light is burning, skyboats will come. What they ask for can be paid with whatever the town has plenty of.')],
    T('灯转了一整夜。天亮时，守灯人记下：来船一艘，来鸟三十只，来梦一个。', 'The light turned all night. At dawn the keeper wrote: boats, one. Birds, thirty. Dreams, one.'),
    HARBOUR, ['beacon', 'cottage', 'noodle', 'glass'], { wood: 64, food: 210, crafts: 60, goals: [goal('build', 1, '建成云海灯塔', 'Build the cloud lighthouse', 'beacon'), goal('trade', 1, '和云船做成 1 笔买卖', 'Strike 1 bargain with a skyboat')], extra: [goal('main', 2, '云海灯塔长到第 2 级', 'Bring the cloud lighthouse to level 2', 'beacon')] }),
  page(39, 1, 4, T('自己的云船', 'A Skyboat of Our Own'),
    [T('船匠画的船有两只翅膀。问翅膀有什么用，回答说：让船觉得自己会飞。', 'The boat on the builder\'s plans has two wings. Asked what they are for, the builder says: so that the boat believes it can fly.'), T('有了自己的船坞，船会来得更勤。每一艘都带着别处的消息。', 'With a yard of our own, boats will come more often. Each of them brings news from somewhere else.')],
    T('船下水那天，全镇都来推了一把。船其实早就动了，谁也没说。', 'On launch day the whole town gave the boat a push. It had been moving for some time already, but nobody said so.'),
    HAVEN, ['boatyard', 'cottage', 'noodle', 'glass'], { boats: 1, wood: 60, mains: { ...FIFTH.mains, beacon: 2 }, goals: [goal('build', 1, '建成云船坞', 'Build the skyboat yard', 'boatyard'), goal('trade', 4, '和云船做成 4 笔买卖', 'Strike 4 bargains with skyboats')], extra: [goal('grant', 15, '实现 15 个心愿', 'Grant 15 wishes')] }),
  page(40, 2, 4, T('玻璃与火', 'Glass and Fire'),
    [T('琉璃坊的炉子还没砌好，方圆二十步的猫已经搬了过来。', 'The furnace of the glassworks is not finished yet, and every cat for twenty paces around has already moved in.'), T('玻璃吹坏了也很好看。大家把坏掉的那些攒起来，打算种一棵树。', 'Even the glass that goes wrong is pretty. People are saving the pieces and plan to plant a tree with them.')],
    T('风一吹，琉璃树响了。每片叶子说的话都不一样，合起来正好是一首歌。', 'The wind touched the glass tree and it rang. Every leaf said something different, and all together it was a song.'),
    { ...HAVEN, built: [...HAVEN.built!, 'boatyard'] }, ['glass', 'cottage', 'noodle', 'apiary'], { crafts: 26, wood: 60, mains: { ...FIFTH.mains, beacon: 2 }, goals: [goal('build', 1, '建成琉璃坊', 'Build the glassworks', 'glass'), goal('deco', 1, '种下一棵琉璃树', 'Put up a glass tree', 'glasstree')], extra: [goal('crafts', 60, '做出 60 件手作', 'Make 60 handicrafts')] }),
  page(41, 2, 6, T('大集市', 'The Great Bazaar'),
    [T('远方的船排着队靠岸。有人卖会打呼噜的枕头，有人卖去年的夏天，一小瓶一小瓶地卖。', 'Boats from far away are queuing for the quay. Somebody sells pillows that snore. Somebody else sells last summer, in very small bottles.'), T('集市要热闹，就得有人、有货、有笑话。摆摊的那只猫还学会了招手，它一招，客人就真的来了。', 'A bazaar needs people, goods and jokes. The cat at the first stall has learnt to beckon, and when it does, guests really come.')],
    T('收摊以后，地上只剩一张纸条：谢谢惠顾，明年还来，记得带猫。', 'When the stalls were gone, there was one note left on the ground: thank you, see you next year, do bring the cat.'),
    { ...HAVEN, built: [...HAVEN.built!, 'boatyard', 'glass'] }, ['bazaar', 'cottage', 'noodle', 'dock'], { boats: 1, wood: 66, crafts: 60, food: 220, mains: { ...FIFTH.mains, beacon: 2 }, tally: { guest: 13 }, plan: [{ day: 0, hour: 11, guest: 'pedlar' }], goals: [goal('build', 1, '建成云上集', 'Build the cloud bazaar', 'bazaar'), goal('trade', 5, '和云船做成 5 笔买卖', 'Strike 5 bargains with skyboats')], extra: [goal('omen', 1, '请来四方来客的招手猫', 'Call the beckoning cat, who brings guests from all sides', 'cat')] }),
  page(42, 3, 4, T('远行', 'Setting Out'),
    [T('有一位老人把院子扫了三遍，把钥匙交给邻居，又要回来看了一眼。', 'One of the elders swept the yard three times, gave the key to a neighbour and then asked for it back for one last look.'), T('有人想去看看云海那边。送不送，由你来决定：一阵风，一盏灯，就够了。', 'Somebody would like to see what lies beyond the clouds. Whether they go is up to you. A wind and a lamp are all it takes.')],
    T('信上只有一行字：这里的云也是白的。全镇传着看了三遍。', 'There was only one line in the letter: the clouds are white here too. The whole town passed it round three times.'),
    { ...HAVEN, built: [...HAVEN.built!, 'boatyard', 'glass', 'bazaar'] }, ['cottage', 'noodle', 'post', 'dock'], { elders: 6.4, food: 220, mains: { ...FIFTH.mains, beacon: 2 }, plan: [{ day: 0, hour: 9, wish: 'travel' }, { day: 1, hour: 9, wish: 'travel' }], goals: [goal('leave', 1, '送一位老人去看远方', 'Send an elder off to see the world'), goal('letter', 1, '收到远方的第一封信', 'Receive the first letter from far away')], extra: [goal('grant', 20, '实现 20 个心愿', 'Grant 20 wishes')] }),
  page(43, 3, 4, T('风暴之后', 'After the Storm'),
    [T('风暴刮了一整夜。早上，屋顶上有别人家的椅子，椅子上有别人家的鸡。', 'The storm blew all night. In the morning there was somebody else\'s chair on the roof, and on the chair somebody else\'s hen.'), T('没有人受伤，只是大家都有点没精神。该修的修，该唱的唱。', 'Nobody is hurt. Everybody is only a little low. Mend what needs mending, and sing where a song is needed.'), T('大树一根枝也没有断。它把根扎得更深，好像打算再长大一次。', 'The great tree has not lost a single bough. It has dug its roots in deeper and seems to be planning to grow once more.')],
    T('椅子都还回去了。鸡选择留下，在大树新长的根底下安了家。', 'All the chairs went back to where they belonged. The hen decided to stay and has made its home under one of the tree\'s new roots.'),
    { ...HAVEN, built: [...HAVEN.built!, 'boatyard', 'glass', 'bazaar', 'noodle'] }, ['cottage', 'post', 'dock', 'apiary'], { joy: 34, cross: 5, sky: 'cloud', next: ['mist', 'cloud', 'clear', 'clear'], decos: { v1: 'flowerbed', v2: 'lamppost', v16: 'arch', 'w-b': 'ringtree', 'e-b': 'slide', 'm-b': 'pergola' }, crafts: 80, wood: 70, food: 150, mains: { ...FIFTH.mains, beacon: 2 }, given: { form: 120 }, goals: [goal('joy', 78, '小镇的暖意回到 78', 'Bring the town\'s warmth back to 78'), goal('form', 2, '让大树长成神树', 'Help the great tree become the sacred tree')], extra: [goal('deco', 8, '重新摆上 8 样装饰', 'Put up 8 decorations again')] }),

  // The sixth year: Star Isle.
  page(44, 0, 5, T('星星掉下来', 'Something Fell from the Sky'),
    [T('夜里有一颗星掉进西北边的云里，“噗”的一声，像掉进枕头。', 'In the night a star fell into the clouds in the north-west. It went pff, as if into a pillow.'), T('天亮以后，那里多了一座银色的岛。草是凉的，石头会发一点光。', 'By morning there was a silver isle. The grass on it is cool, and the stones give off a little light.')],
    T('掉下来的星星一直没有找到。不过有个孩子，后来每晚都睡得特别香。', 'The star was never found. But there is one child who has slept wonderfully ever since.'),
    SIXTH, ['spanstar', 'cottage', 'stage', 'dock'], { near: 'star', wood: 92, goals: [goal('build', 1, '架起星桥', 'Build the star bridge', 'spanstar'), goal('settle', 2, '星屿住进 2 位居民', 'Have 2 people living on Star Isle', 'star')], extra: [goal('grant', 17, '实现 17 个心愿', 'Grant 17 wishes')] }),
  page(45, 0, 3, T('星穹台', 'The Star Dome'),
    [T('天上的星星太高，擦起来很费力。有人提议，先把梯子盖成一座楼。', 'The stars are too high up to polish. Somebody suggested turning the ladder into a building first.'), T('盖好以后，献上光就能点亮一颗星。七颗连在一起，就是一个星座。', 'Once it is finished, light from the jar can light a star. Seven of them make a constellation.')],
    T('圆顶第一次打开，里面的人一起“哇”了一声。天上好像也有人“哇”了一声。', 'When the dome opened for the first time, everybody inside said oh. It sounded as if somebody up there said oh as well.'),
    SILVER, ['dome', 'cottage', 'clock', 'theatre'], { wood: 76, food: 260, crafts: 80, goals: [goal('build', 1, '建成星穹台', 'Build the Star Dome', 'dome'), goal('star', 3, '点亮 3 颗星', 'Light 3 stars')], extra: [goal('main', 2, '星穹台长到第 2 级', 'Bring the Star Dome to level 2', 'dome')] }),
  page(46, 1, 3, T('第一个星座', 'The First Constellation'),
    [T('有人指着天说：那几颗像风筝的头。没有尾巴，怎么看都差一点。', 'Somebody pointed up and said: those look like the front of a kite. Without a tail it is not quite right.'), T('攒光点星的时候，也别忘了地上的人。地上每实现一个愿望，天上就多一点光。', 'Save up light for the stars, but do not forget the people below. Every wish that comes true down here is a little more light up there.')],
    T('风筝座亮起来的那晚，孩子们都把自己的风筝收好，说今晚让它先飞。', 'On the night the Kite was finished, the children put their own kites away and said that tonight it was the other one\'s turn.'),
    STARS, ['cottage', 'theatre', 'clock', 'moongarden'], { stars: 4, mains: { ...SIXTH.mains, dome: 2 }, goals: [goal('sign', 1, '连成第一个星座', 'Finish the first constellation'), goal('grant', 14, '实现 14 个心愿', 'Grant 14 wishes')], extra: [goal('build', 1, '种下月光花园', 'Plant the moonflower garden', 'moongarden')] }),
  page(47, 1, 5, T('钟楼', 'The Clock Tower'),
    [T('每家的钟都走得不一样。约好三点见面，有人早到，有人昨天就到了。', 'Every clock in town keeps a time of its own. When people agree to meet at three, some are early, and some were there yesterday.'), T('盖好钟楼，工地会快很多。趁这股劲头，让几座屋子再长高一层，或者再开一院子的花。', 'Once there is a clock tower, building goes faster. While everybody is at it, a few houses might put on another floor or another garden.')],
    T('钟楼敲响第一声，全镇对好了表。然后大家决定，吃饭还是听肚子的。', 'The clock struck for the first time, and everybody set their watches. Then the town decided that meals would still go by stomach.'),
    { ...STARS, built: [...STARS.built!, 'moongarden'] }, ['clock', 'cottage', 'theatre', 'academy'], { stars: 7, crafts: 110, wood: 80, mains: { ...SIXTH.mains, dome: 2 }, goals: [goal('build', 1, '建成钟楼', 'Build the clock tower', 'clock'), goal('loft', 3, '给 3 处屋子再添一层楼，或者一院花', 'Give 3 houses another floor or garden')], extra: [goal('skilled', 8, '8 个人的手艺长进一级', 'Have 8 people get better at their trade')] }),
  page(48, 2, 6, T('云上学院', 'The Academy in the Clouds'),
    [T('学院还没盖好，已经有人来报名。有人想学观星，有人想学怎么睡午觉。', 'The academy is not finished, and people are already signing up. One wants to study the stars. Another wants to learn how to nap.'), T('有了学院，大家的手艺长进得更快。师傅多了，小镇就走得远了。', 'With an academy everybody learns faster, and a town with many masters goes a long way.'), T('有人看见一只很老的龟，背着一座小岛，正朝这边游。它见过的事，够讲一整年的课。', 'Somebody has seen a very old turtle swimming this way with an isle on its back. It has seen enough to lecture for a whole year.')],
    T('第一届毕业典礼上，老师讲了三句话，第四句是：下课。', 'At the first graduation the teacher said three sentences. The fourth was: class dismissed.'),
    { ...STARS, built: [...STARS.built!, 'moongarden', 'clock'] }, ['academy', 'cottage', 'theatre', 'library'], { stars: 9, wood: 80, crafts: 80, skill: 33, tally: { dawns: 46 }, mains: { ...SIXTH.mains, dome: 2 }, goals: [goal('build', 1, '建成云上学院', 'Build the cloud academy', 'academy'), goal('skilled', 10, '10 个人的手艺长进一级', 'Have 10 people get better at their trade')], extra: [goal('omen', 1, '请驮岛灵龟来当老师', 'Invite the turtle with an isle to come and teach', 'turtle')] }),
  page(49, 2, 3, T('诸岛同庆', 'A Feast on Every Isle'),
    [T('今年的丰收宴，六块土地各摆一张长桌。桌子和桌子之间隔着云，可云隔不住笑声。', 'For this year\'s Harvest Feast there is a long table on each of the six lands. There are clouds between the tables, but they do not keep out the laughing.'), T('先摆一次长桌，尝尝菜。等到节日那天，再把灯都放出去。', 'Set the long tables once to try the food. Then let the lanterns go on the day of the feast.'), T('神树顶上落下来一根火红的羽毛。老人们说，它在挑地方住，得有人去打个招呼。', 'A feather the colour of fire has come down from the top of the sacred tree. The elders say that it is looking for a place to live, and that somebody ought to say hello.')],
    T('半夜里，六座广场唱起了同一首歌，前后差了几拍，听起来刚好是轮唱。', 'At midnight six squares were singing the same song a few beats apart. It came out as a perfect round.'),
    { ...STARS, built: [...STARS.built!, 'moongarden', 'clock', 'academy', 'theatre'] }, ['cottage'], { day: 1, stars: 10, food: 300, mains: { ...SIXTH.mains, dome: 3 }, given: { omenphoenix: 60 }, goals: [goal('banquet', 1, '摆一次长桌宴', 'Set the long tables once', undefined), goal('lantern', 60, '在丰收宴上放 60 盏灯', 'Let 60 lanterns go at the Harvest Feast')], extra: [goal('omen', 1, '请凤凰在神树上住下', 'Ask the phoenix to stay in the sacred tree', 'phoenix')] }),
  page(50, 3, 5, T('星光城', 'Starlight Town'),
    [T('从云海那边看过来，已经分不清哪些是灯，哪些是星。', 'From beyond the clouds it is no longer possible to tell the lamps from the stars.'), T('还记得第一盏灯吗？那时候只有两座屋子，和一棵很小的树。', 'Do you remember the first lamp? There were two houses then, and a very small tree.'), T('那棵很小的树，如今只差一点，就要长到云的上面去了。', 'That very small tree is only a little short of growing up through the clouds now.'), T('把最后几扇窗也点亮吧。这一次，大家都知道你在这里。', 'Light the last few windows as well. This time everybody knows that you are here.')],
    T('没有人看得见守谷的精灵。可是那天晚上，每家的窗台上都多放了一只杯子。', 'Nobody can see the spirit who keeps the valley. But that night there was one extra cup on every window sill.'),
    FINEST, ['cottage'], { stars: 11, wood: 84, food: 300, crafts: 90, given: { form: 420 }, goals: [goal('homes', 25, '点亮全部 25 座屋子', 'Light all 25 homes'), goal('form', 3, '让大树长成世界树', 'Help the great tree become the world tree'), goal('lantern', 80, '在雪灯节放 80 盏灯', 'Let 80 lanterns go at Snowlight')], extra: [goal('sign', 1, '连成一个新的星座', 'Finish another constellation')] }),
]
