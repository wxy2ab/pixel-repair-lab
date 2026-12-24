import type { Act, MiracleId } from './tales'
import { T, type Text } from './words'
import type { LandId } from './world'

type Path = { action: Text; result: Text; need: MiracleId }
const path = (need: MiracleId, zh: string, en: string, result: string, translation: string): Path => ({
  need, action: T(zh, en), result: T(result, translation),
})
export type Side = 'a' | 'b'
export type Corner = {
  id: string; land: LandId; gate: string; x: number; z: number; face: number
  name: Text; question: Text; a: Path; b: Path; echo: Text; use: Act
}

// These are on open ground, outside the 53 decoration slots. The approach is from the given crossing.
// The keys also occur in old letters, so names and translations can change, but ids must stay put.
export const CORNERS = [
  {
    id: 'storyseat', land: 'glen', gate: 'stair', x: 2, z: -11.4, face: 18, use: 'watch',
    name: T('树下的小台', 'The stump theatre'),
    question: T('“故事讲到一半，听的人站累了。”{a}在树下量了量，正好摆得下一张小台。', '“Everyone gets tired of standing halfway through a story.” {a} measured the shade. Just room for a little stage.'),
    a: path('breeze', '让风翻书', 'Let the wind turn the pages', '{a}在树桩上摊开了书。风总爱偷看下一页。', '{a} opened a book on the stump. The wind keeps peeking at the next page.'),
    b: path('sun', '给小台铺一方野餐布', 'Spread a picnic cloth', '{a}晒暖了野餐布，坐在最前面的人可以光脚。', '{a} warmed a picnic cloth in the sun. Bare feet are welcome in the front row.'),
    echo: T('{a}听完了树下的故事。明天轮到{a}来讲，结尾先保密。', '{a} stayed for the whole story. Tomorrow is {a}’s turn to tell one. The ending is a secret.'),
  },
  {
    id: 'windpost', land: 'glen', gate: 'bridgeE', x: -6.2, z: 8.1, face: 25, use: 'view',
    name: T('给风的路标', 'A sign for the wind'),
    question: T('{a}说风也许会迷路。就在河边立个路标吧，写点什么好？', '“What if the wind gets lost?” {a} found a spot on the riverbank for a sign. What shall it say?'),
    a: path('breeze', '这里可以放风筝', 'Kites welcome here', '{a}把一只红风筝系在路标上，风远远就能认出来。', '{a} tied a red kite to the sign where the wind could see it from far away.'),
    b: path('sun', '这里可以歇歇脚', 'Rest your feet here', '{a}在路标旁放了一只小树墩，和风约好谁先来谁坐。', '{a} put a stool by the sign. Whoever gets there first, wind or neighbour, may sit.'),
    echo: T('{a}来看路标，草齐齐往河那头倒。看来风认得路了。', '{a} went to check the sign. Every blade of grass pointed across the river. The wind knows its way now.'),
  },
  {
    id: 'bridgebell', land: 'wish', gate: 'wgate', x: -44.2, z: 1.5, face: -8, use: 'view',
    name: T('桥头暗号', 'A sign across the bridge'),
    question: T('“隔着桥喊话，声音一半落进云里。”{a}想让对岸知道晚饭好了。', '“Half a shout disappears into the clouds.” {a} wants a way to call across the bridge for supper.'),
    a: path('breeze', '让小铃先开口', 'Give the bell a voice', '{a}装好桥铃，试了一下，两岸的人都端着碗来了。', '{a} tried the new bridge bell. People came with bowls from both shores.'),
    b: path('lamp', '挂一盏饭灯', 'Hang a supper light', '{a}挂起一盏饭灯，远看像一碗刚盛好的粥。', '{a} hung a supper light. From the far bank it looks like a steaming bowl of porridge.'),
    echo: T('{a}在桥头等了一会儿，对岸有一双筷子朝这边挥了挥。', '{a} waited by the bridge. A pair of chopsticks waved from across the way.'),
  },
  {
    id: 'swap', land: 'wish', gate: 'wcourt', x: -64.4, z: 6.4, face: 38, use: 'sort',
    name: T('旧物换新家', 'Old things, new homes'),
    question: T('{a}家有只空着的柜子。不收钱的铺子，第一件货物摆什么呢？', '{a} has an empty cupboard. What should go in a shop where everything is free?'),
    a: path('sun', '晒干一本淋湿的书', 'Dry a rain-soaked book', '{a}把书放进旧物柜。翘起的书页里还夹着上一位主人的书签。', '{a} shelved the book. A bookmark from its last home still sits between the curled pages.'),
    b: path('breeze', '试试一只纸船', 'Test a paper boat', '{a}把折纸船的图留在旧物柜上。用完的地图也有了新去处。', '{a} left boat-folding instructions on the cupboard. A second life for old maps.'),
    echo: T('{a}带来一粒纽扣，换走了一只恰好少了一粒纽扣的布熊。', '{a} brought a button and took home a cloth bear missing exactly one button.'),
  },
  {
    id: 'seedbox', land: 'herb', gate: 'hcross', x: 57.1, z: 6.8, face: -32, use: 'paint',
    name: T('借一颗春天', 'Borrow a spring'),
    question: T('{a}留了半袋花种，袋上写着“借一颗，还一捧”。要怎样照看它们？', 'A half-full seed bag from {a} reads “Borrow one, return a handful.” How shall we tend it?'),
    a: path('rain', '浇透一方苗床', 'Soak a bed of seedlings', '{a}把小苗移到路旁。每一朵花都有自己的小名。', '{a} moved the seedlings to the roadside. Every flower has a nickname.'),
    b: path('bloom', '让花挤满小车', 'Fill a cart with flowers', '{a}拿小车做了花盆，明年开到哪里就停在哪里。', '{a} turned a cart into a planter. Next year it will stop wherever it flowers.'),
    echo: T('{a}来画花。画纸上的花比地里少一朵，那朵在耳朵上。', '{a} painted the flowers. One fewer on paper than in the garden. The last one is tucked behind an ear.'),
  },
  {
    id: 'bath', land: 'herb', gate: 'heast', x: 68.9, z: 6.8, face: 24, use: 'tend',
    name: T('给麻雀的大海', 'A sea for sparrows'),
    question: T('“小鸟也想泡澡吧。”{a}在果园旁找来一只石盆，先请谁来试试？', '“Birds might like a bath too.” {a} found a stone basin near the orchard. Who will try it first?'),
    a: path('rain', '留一盆新雨', 'Catch the rain', '{a}装满了石盆。麻雀抖抖翅膀，盆里又只剩一半。', '{a} filled the basin. One shake of a sparrow’s wings left it half empty again.'),
    b: path('sun', '暖一池浮莲', 'Warm the water lilies', '{a}放了几片浮叶，蜗牛也能坐船去泡澡。', '{a} added floating leaves. Even snails can sail to their bath.'),
    echo: T('{a}来添水时，看见小小的爪印一路跳到果树底下。', 'While topping up the water, {a} spotted tiny tracks hopping to the orchard.'),
  },
  {
    id: 'shadow', land: 'mount', gate: 'mcourt', x: .4, z: -45.8, face: 30, use: 'read',
    name: T('迟到的下午', 'The late afternoon'),
    question: T('{a}说山上的下午总是太短，想留住一截最长的影子。', 'Afternoons on the peak are too short. {a} wants to keep a little of the longest shadow.'),
    a: path('sun', '用日影记时', 'Tell time by shadows', '{a}在日晷旁写下“适合打盹的时刻”，留了很大一段。', '{a} marked off nap time by the sundial. A generous stretch.'),
    b: path('rain', '请石猫守着', 'Let a stone cat keep watch', '{a}给石猫洗干净了脸。猫的影子比猫勤快，每天走一圈。', '{a} washed the stone cat’s face. Its shadow takes a daily walk. The cat stays put.'),
    echo: T('{a}读了半本书，抬头一看，影子早已悄悄翻了篇。', '{a} looked up halfway through a book. The shadow had turned a page too.'),
  },
  {
    id: 'weather', land: 'mount', gate: 'mgate', x: 9.2, z: -41.6, face: -36, use: 'dance',
    name: T('四季的袖子', 'Sleeves for the seasons'),
    question: T('{a}拾到几条庆典剩下的布。风想借去穿一穿。', '{a} found ribbons left from a celebration. The wind would like to try them on.'),
    a: path('breeze', '扎成长长的袖子', 'Tie long sleeves', '{a}把彩带系在山口。风拐个弯，袖子还留在原地。', '{a} tied ribbons at the pass. The wind can turn a corner before its sleeves catch up.'),
    b: path('sun', '叠成会转的花', 'Fold a spinning flower', '{a}把布晒得挺挺的，折出一朵会打转的花。', '{a} dried the cloth until it was stiff enough to fold into a spinning flower.'),
    echo: T('{a}在山口学风跳舞，转得太快，只好扶着膝盖笑。', '{a} tried dancing like the wind, spun too fast and doubled over laughing.'),
  },
  {
    id: 'shelter', land: 'haven', gate: 'ncross', x: 59, z: -31.8, face: 0, use: 'rest',
    name: T('还早一班船', 'One boat early'),
    question: T('{a}每回接船都来得太早。一起搭个候船亭吧，亭里留点什么？', '{a} always comes early to meet the boat. What shall we put in a new waiting shelter?'),
    a: path('sun', '晒热一壶茶', 'Warm a pot of tea', '{a}在候船亭里留了茶。等到第三杯，船还没来，已经不着急了。', '{a} left tea at the shelter. Three cups later the boat was still missing, but the hurry had gone.'),
    b: path('lamp', '为夜航留灯', 'Leave a light for late boats', '{a}给候船亭留了盏小灯，夜里靠岸也认得出回家的路。', '{a} left a light beside the shelter to show the way home after dark.'),
    echo: T('{a}坐在亭里数云。数到第三十七朵，两朵并成了一朵。', '{a} sat in the shelter counting clouds. At thirty-seven, two of them merged.'),
  },
  {
    id: 'post', land: 'haven', gate: 'ncross', x: 68.4, z: -37.6, face: -35, use: 'sort',
    name: T('寄给明天', 'To tomorrow'),
    question: T('{a}写了一封信，收信地址只有“明天”。邮差把信交给了风。', '{a} wrote a letter addressed simply to “Tomorrow”. The post passed it to the wind.'),
    a: path('breeze', '给信找一个红屋顶', 'Find a red roof for it', '{a}立起了迟一天才开的小信箱，谁也不许催。', '{a} put up a little mailbox that opens a day late. No rushing it.'),
    b: path('rain', '洗净一只玻璃瓶', 'Rinse a glass jar', '{a}把信装进玻璃瓶，盖子留了一道风能钻进来的缝。', '{a} put the letter in a jar with a gap in the lid just big enough for the wind.'),
    echo: T('{a}翻到一张字条。上面说，“你看，我就知道你会来。”', '{a} found a note. “See? I knew you would come.”'),
  },
  {
    id: 'orbit', land: 'star', gate: 'scourt', x: -58.7, z: -42, face: -46, use: 'view',
    name: T('装不下的月亮', 'The moon that would not fit'),
    question: T('{a}想让没带望远镜的人也能看月亮。留个什么在广场边呢？', '{a} wants everyone to see the moon, even without a telescope. What should stand by the square?'),
    a: path('lamp', '点亮一轮小月亮', 'Light a tiny moon', '{a}做了一座小浑仪，连月亮走过的路也放进去了。', '{a} made a pocket sky with room even for the path of the moon.'),
    b: path('breeze', '拨开镜片前的云', 'Clear the lens', '{a}调整了望远镜，最矮的人也够得着了。', '{a} lowered the telescope so even the smallest neighbour could reach.'),
    echo: T('{a}来数月亮上的坑，数到一半，发现镜头上沾了一粒面包屑。', '{a} lost count of the craters after spotting a breadcrumb on the lens.'),
  },
  {
    id: 'dawn', land: 'star', gate: 'scourt', x: -63.7, z: -36.4, face: 20, use: 'sip',
    name: T('第一杯晨光', 'A cup of dawn'),
    question: T('{a}想在星屿留个喝早茶的角落，给最早起来的那一位。', '{a} would like a tea corner for the first one awake on Star Isle.'),
    a: path('sun', '摆一只圆茶壶', 'Set out a round teapot', '{a}把壶嘴转向初升的太阳，倒出来的茶有一点金色。', '{a} turned the spout towards sunrise. The tea pours out tinged with gold.'),
    b: path('lamp', '请最后一颗星留下', 'Ask the last star to stay', '{a}在冰灯下放好茶杯，杯底还有一颗星没睡。', '{a} set a cup by the ice lamp. One star is still awake at the bottom.'),
    echo: T('{a}来喝茶，多倒了一杯，等一阵谁也看不见的风。', '{a} came for tea, poured an extra cup and waited for a wind nobody could see.'),
  },
] as const satisfies readonly Corner[]

export type CornerId = (typeof CORNERS)[number]['id']
export const cornerById: ReadonlyMap<string, Corner> = new Map(CORNERS.map(c => [c.id, c]))
export const CHART = { x: -4.6, z: 4.4, gate: 'bridgeE', face: 22 }
export const cornerText = (id: string, part: string): Text | undefined => {
  const c = cornerById.get(id)
  if (!c) return undefined
  if (part === 'echo') return c.echo
  if (part === 'a' || part === 'b') return c[part].result
  if (part === 'child') return T('{a}仔细修好了{b}当年留下的手艺。小手如今也握得稳锤子了。', '{a} carefully mended the work of {b}. Those small hands hold a hammer steadily now.')
  return undefined
}
