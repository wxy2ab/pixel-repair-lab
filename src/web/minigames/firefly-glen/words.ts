// Everything the valley can say, in both languages. Names stay neutral, so no sentence has to guess who somebody is.
export type Locale = 'zh' | 'en'
export type Text = { readonly zh: string; readonly en: string }
export const T = (zh: string, en: string): Text => ({ zh, en })
/** Fills `{a}`, `{b}`, `{n}` and so on. */
export const fill = (text: Text, locale: Locale, words: Readonly<Record<string, string | number>> = {}) => text[locale].replace(/\{(\w+)\}/g, (_, k: string) => String(words[k] ?? ''))

export const SEASONS = [T('春', 'Spring'), T('夏', 'Summer'), T('秋', 'Autumn'), T('冬', 'Winter')] as const
export const WEATHERS = { clear: T('晴', 'Clear'), cloud: T('多云', 'Cloudy'), rain: T('雨', 'Rain'), mist: T('薄雾', 'Mist'), snow: T('雪', 'Snow') } as const

/** The six small miracles. */
export const MIRACLE_WORDS = {
  rain: { name: T('细雨', 'Soft rain'), how: T('点一处地方，下一阵小雨。冬天会变成雪。', 'Tap a place for a short shower. In winter it falls as snow.') },
  sun: { name: T('暖阳', 'Warm sun'), how: T('点一处地方，照下一束阳光，夜里也行。', 'Tap a place for a shaft of sunlight, even at night.') },
  breeze: { name: T('清风', 'Breeze'), how: T('按住划一道，风顺着手指吹过去，还能推走雨云。', 'Press and draw. The wind follows your finger and can push a rain cloud along.') },
  spark: { name: T('灵感', 'Spark'), how: T('点一位居民，送去一个好点子。', 'Tap somebody to give them a bright idea.') },
  thread: { name: T('牵线', 'Thread'), how: T('先点一位居民，再点另一位，让两个人走近一点。', 'Tap one person, then another, to bring them closer.') },
  lamp: { name: T('萤灯', 'Glowlamp'), how: T('点一处地方挂一盏灯，亮到天明。地下的大厅也靠它点亮。', 'Tap a place to hang a light until dawn. It also lights the halls below.') },
} as const

export const WORK_WORDS = {
  cottage: { name: T('新屋', 'Cottage'), use: T('有新邻居搬来', 'New neighbours move in') },
  field2: { name: T('西边田', 'West field'), use: T('多一块地种粮食', 'More ground for food') }, field3: { name: T('南边田', 'South field'), use: T('多一大块地种粮食', 'A wide new field for food') },
  mill: { name: T('风车磨坊', 'Windmill'), use: T('收成多出三成', 'Harvests go a third further') }, bakery: { name: T('面包房', 'Bakery'), use: T('大家午饭更开心', 'Happier lunches for everyone') },
  teahouse: { name: T('茶馆', 'Teahouse'), use: T('聊天更容易交上朋友', 'Friendships grow faster here') }, school: { name: T('小学堂', 'Schoolhouse'), use: T('孩子们上午来念书', 'Mornings of lessons for the children') },
  smithy: { name: T('铁匠铺', 'Smithy'), use: T('盖房子更快', 'Building goes faster') }, kiln: { name: T('陶艺坊', 'Pottery'), use: T('家家用上好碗好杯', 'Good cups and bowls in every home') },
  library: { name: T('观星书楼', 'Stargazers\' library'), use: T('灵感少花一点光', 'Sparks cost a little less') }, sawmill: { name: T('锯木坊', 'Sawmill'), use: T('木材多出一半', 'Half as much wood again') },
  greenhouse: { name: T('玻璃花房', 'Glasshouse'), use: T('冬天也有收成', 'Something grows even in winter') }, apiary: { name: T('蜂房花圃', 'Apiary'), use: T('蜂蜜和更多野花', 'Honey, and more wild flowers') },
  market: { name: T('集市', 'Market'), use: T('广场上更热闹', 'A livelier square') }, dock: { name: T('小码头', 'Landing stage'), use: T('每天有鱼吃', 'Fresh fish every day') },
  bath: { name: T('温泉汤屋', 'Hot spring'), use: T('疲惫一泡就散', 'Weariness melts away') }, stage: { name: T('月牙戏台', 'Moon stage'), use: T('夜里有戏看', 'Plays in the evening') },
  footbridge: { name: T('木板桥', 'Plank bridge'), use: T('两岸多一条近路', 'A short cut across the river') }, lamps: { name: T('路灯', 'Street lamps'), use: T('夜路亮堂，萤火虫也更多', 'Bright paths and more fireflies') },
} as const

export const PLACE_WORDS: Readonly<Record<string, Text>> = {
  home: T('家里', 'home'), square: T('广场', 'the square'), tree: T('大树下', 'the great tree'), river: T('河边', 'the river'), forest: T('林子里', 'the woods'), field: T('田里', 'the fields'), hill: T('山坡上', 'the hill'), pasture: T('牧坡', 'the pasture'), below: T('地下大厅', 'the halls below'),
  kites: T('西坡草地', 'the west slope'), kites2: T('泉边草地', 'the spring meadow'), angler: T('西岸', 'the west bank'), angler2: T('河湾', 'the river bend'), angler3: T('河口', 'the river mouth'), picnic: T('柳树下', 'the willow'), picnic2: T('枫树下', 'the maples'),
  clearing: T('林中空地', 'the clearing'), pines: T('松林', 'the pines'), hillwood: T('后山林', 'the hill wood'), crest: T('山顶', 'the crest'), ledge: T('南崖边', 'the south ledge'), ledge2: T('西崖边', 'the west ledge'), well: T('井边', 'the well'), hop: T('广场边', 'the edge of the square'), hop2: T('花园路', 'garden lane'),
  roots: T('大树下', 'the great tree'), roots2: T('大树下', 'the great tree'), easel: T('听水岸', 'the listening bank'), easel2: T('观景坡', 'the lookout'), bench: T('路边长椅', 'the roadside bench'),
}

export const ACT_WORDS = {
  sleep: T('睡觉', 'asleep'), eat: T('吃饭', 'having a meal'), rest: T('歇着', 'resting'), farm: T('照看庄稼', 'tending the crops'), chop: T('拾柴', 'gathering wood'), saw: T('锯木头', 'sawing planks'), bake: T('烤面包', 'baking'), serve: T('招呼客人', 'looking after guests'), sip: T('喝茶', 'drinking tea'),
  teach: T('教课', 'teaching'), learn: T('上课', 'at lessons'), read: T('看书', 'reading'), forge: T('打铁', 'at the forge'), pot: T('捏陶', 'at the potter\'s wheel'), mill: T('磨面', 'grinding flour'), build: T('盖房子', 'building'), fish: T('钓鱼', 'fishing'), kite: T('放风筝', 'flying a kite'), picnic: T('野餐', 'having a picnic'),
  paint: T('画画', 'painting'), view: T('看风景', 'enjoying the view'), play: T('玩耍', 'playing'), chat: T('聊天', 'chatting'), dance: T('跳舞', 'dancing'), bathe: T('泡汤', 'in the hot spring'), tend: T('照料花和蜂', 'tending bees and flowers'), flock: T('放羊', 'minding the sheep'), wish: T('等一点奇迹', 'waiting for a small miracle'),
  cheer: T('高兴得跳起来', 'jumping for joy'), watch: T('看戏', 'watching a play'), act: T('排戏', 'rehearsing'), explore: T('在地下探险', 'exploring below'), stroll: T('散步', 'out for a walk'), sell: T('摆摊', 'minding a stall'), walk: T('赶路', 'on the way'),
} as const

export const JOB_WORDS: Readonly<Record<string, Text>> = {
  farm: T('种田', 'Farmer'), wood: T('拾柴', 'Woodcutter'), flock: T('放羊', 'Shepherd'), bakery: T('面包师', 'Baker'), mill: T('磨坊主', 'Miller'), teahouse: T('茶馆掌柜', 'Teahouse keeper'), school: T('老师', 'Teacher'), smithy: T('铁匠', 'Blacksmith'), kiln: T('陶匠', 'Potter'), library: T('书楼管理员', 'Librarian'), sawmill: T('锯木匠', 'Sawyer'),
  greenhouse: T('花房园丁', 'Gardener'), apiary: T('养蜂人', 'Beekeeper'), market: T('摊主', 'Stallholder'), dock: T('船家', 'Boat keeper'), bath: T('汤屋掌柜', 'Bathhouse keeper'), stage: T('演员', 'Player'), kid: T('忙着长大', 'Busy growing up'), none: T('享清闲', 'Taking it easy'),
}
export const CROP_WORDS = { cabbage: T('卷心菜', 'Cabbages'), wheat: T('小麦', 'Wheat'), pumpkin: T('南瓜', 'Pumpkins'), sprout: T('冬芽菜', 'Winter greens') } as const

export const BONDS = { love: T('伴侣', 'partner'), dear: T('挚友', 'dear friend'), friend: T('朋友', 'friend'), known: T('认识', 'acquaintance'), cross: T('闹别扭', 'not on speaking terms') } as const

/** Six visitors, each with two answers. */
export const GUESTS = {
  stag: { name: T('星鹿', 'Star stag'), say: T('一头角上挂着星星的鹿停在林边，静静看着小镇。', 'A stag with stars in its antlers has stopped at the edge of the wood and is watching the town.'),
    a: { do: T('请它在大树下歇脚', 'Offer it rest under the great tree'), out: T('星鹿睡了一觉，树上多出一圈柔光。今晚的萤火虫会格外多。', 'The stag slept soundly, and the tree kept some of its light. There will be more fireflies tonight.') },
    b: { do: T('请它带孩子们跑一圈', 'Ask it to run with the children'), out: T('孩子们跟着星鹿跑过山坡，笑声一路滚回了镇上。', 'The children raced the stag over the hill, and their laughter rolled all the way back.') } },
  koi: { name: T('云鲤', 'Cloud koi'), say: T('一尾大鲤鱼从云海里游上来，绕着山谷转圈。', 'A great koi has swum up out of the clouds and is circling the valley.'),
    a: { do: T('请它游过田野', 'Ask it to swim over the fields'), out: T('云鲤甩了甩尾巴，每一块田都喝饱了水。', 'One sweep of its tail, and every field had drunk its fill.') },
    b: { do: T('请它跳进河里', 'Ask it to leap into the river'), out: T('水花落下来，全是小鱼。今晚家家有鱼汤。', 'The splash came down as small fish. Every home had soup that night.') } },
  giant: { name: T('老石', 'Old Boulder'), say: T('山上一块长满青苔的大石头站了起来，问能不能待一会儿。', 'A mossy boulder on the hill has stood up and is asking whether it may stay a while.'),
    a: { do: T('请它帮忙搬石头', 'Ask it to help with the building'), out: T('老石一只手就抬起了房梁。工地一下子快了好多。', 'Old Boulder lifted the roof beam with one hand. The building work leapt ahead.') },
    b: { do: T('陪它听一晚河水', 'Listen to the river with it'), out: T('老石说，这条河的声音和一千年前一样好听。', 'Old Boulder said the river sounds as good as it did a thousand years ago.') } },
  band: { name: T('浣熊乐队', 'Raccoon band'), say: T('三只浣熊背着乐器来到广场，问今晚有没有人想跳舞。', 'Three raccoons with instruments have reached the square and want to know if anyone feels like dancing.'),
    a: { do: T('今晚就开舞会', 'Hold a dance tonight'), out: T('全镇跳到鞋底发烫，好几个人记住了舞伴的名字。', 'The town danced until its shoes were warm, and quite a few people learned a new name.') },
    b: { do: T('请它们教孩子们敲鼓', 'Ask them to teach the children drumming'), out: T('现在每口锅都是鼓。大人们假装不介意。', 'Every pot is a drum now. The grown-ups pretend not to mind.') } },
  owl: { name: T('雪鸮', 'Snow owl'), say: T('一只雪白的大鸮落在树梢，好像在找一封信。', 'A great white owl has settled in the treetop. It seems to be looking for a letter.'),
    a: { do: T('托它给远方捎信', 'Send letters with it'), out: T('雪鸮带走了一捆信。大家抬头看了很久。', 'The owl left with a bundle of letters. Everybody looked up for a long while.') },
    b: { do: T('请它讲讲地下的事', 'Ask it about the halls below'), out: T('雪鸮说，地下的灯都在等人。它送了一小把光。', 'The owl said the lamps below are waiting for somebody, and left a handful of light.') } },
  pedlar: { name: T('刺猬货郎', 'Hedgehog pedlar'), say: T('刺猬货郎坐着拼布气球来了，筐里装满别处的东西。', 'The hedgehog pedlar has landed in a patchwork balloon with a basket full of things from elsewhere.'),
    a: { do: T('换一车木料', 'Trade for a load of wood'), out: T('货郎卸下一车好木头，换走了三罐果酱。', 'The pedlar unloaded good timber and left with three jars of jam.') },
    b: { do: T('换一袋种子和干粮', 'Trade for seeds and supplies'), out: T('一袋种子，一筐干粮，还附送一个笑话。', 'A bag of seeds, a crate of supplies, and a joke thrown in for free.') } },
} as const
export type GuestId = keyof typeof GUESTS

/** What waits in the halls under the roots. */
export const HALLS = {
  well: { need: 'rain', tale: T('一口干掉的井，井壁上的青苔还记得水声。', 'A dry well. The moss on its walls still remembers the sound of water.'), keep: T('月牙水瓢', 'the moon ladle'), boon: T('田地干得更慢了', 'Fields stay moist for longer') },
  seeds: { need: 'sun', tale: T('一架子一架子的种子，在黑暗里等了很久。', 'Shelf upon shelf of seeds that have waited a long time in the dark.'), keep: T('第一颗种子', 'the first seed'), boon: T('收成多两成', 'Harvests are a fifth larger') },
  flutes: { need: 'breeze', tale: T('墙上长着一排石笛，谁也没听它们响过。', 'A row of stone pipes. Nobody alive has heard them play.'), keep: T('风哨', 'the wind whistle'), boon: T('清风少花一点光', 'Breezes cost a little less') },
  moths: { need: 'spark', tale: T('书页折成的蛾子停在书架上，翅膀写满半句话。', 'Moths folded out of book pages rest on the shelves, their wings full of half sentences.'), keep: T('自己写字的书', 'the book that writes itself'), boon: T('每个心愿多还一点光', 'Every wish gives back a little more glow') },
  doors: { need: 'thread', tale: T('两扇门面对面站着，像吵过架的朋友。', 'Two doors stand face to face, like friends after a quarrel.'), keep: T('一对铃铛', 'a pair of bells'), boon: T('大家更容易亲近', 'People grow close more easily') },
  mirror: { need: 'lamp', tale: T('一片静水，什么也没照见。它在等一点光。', 'Still water that reflects nothing. It is waiting for some light.'), keep: T('湖心镜', 'the mirror of the lake'), boon: T('萤火虫多两成', 'A fifth more fireflies') },
  heart: { need: 'all', tale: T('大树的根在这里握成一只手，手心里有东西在睡。', 'Here the roots of the great tree close like a hand around something asleep.'), keep: T('醒来的根心', 'the waking heart'), boon: T('大树永远亮着', 'The great tree shines for good') },
} as const

/** Lines for the player's own pictures: day and night of every season. */
export const VIEWS: readonly Text[] = [
  T('风从花树底下走过去，脚步很轻。', 'The wind went past under the blossom on tiptoe.'), T('夜里也闻得到花香。', 'You can smell the blossom even at night.'),
  T('影子很短，午觉很长。', 'Short shadows, long naps.'), T('萤火虫比星星先亮。', 'The fireflies lit up before the stars did.'),
  T('叶子一边落，一边看风景。', 'The leaves took in the view on their way down.'), T('窗子亮着，有人在等汤开。', 'A lit window, and somebody waiting for the soup.'),
  T('雪把声音都收起来了。', 'The snow has put every sound away.'), T('炉火睡得比谁都晚。', 'The hearth stays up later than anybody.'),
]

export const UI = {
  title: T('萤谷小镇', 'Firefly Glen'), start: T('开始', 'Begin'), again: T('再来一次', 'Play again'), next: T('下一章', 'Next chapter'), stay: T('留在小镇', 'Stay in the valley'), free: T('自由山谷', 'Free valley'), fresh: T('新开一座山谷', 'Start a new valley'), back: T('返回', 'Back'), close: T('关闭', 'Close'),
  glow: T('萤光', 'Glow'), food: T('粮食', 'Food'), wood: T('木材', 'Wood'), folk: T('居民', 'People'), joy: T('暖意', 'Warmth'), day: T('第 {n} 天', 'Day {n}'), pause: T('暂停', 'Pause'), play: T('继续走', 'Play'), speed: T('速度 {n} 倍', 'Speed ×{n}'), dawn: T('睡到天亮', 'Sleep till dawn'),
  book: T('小镇手册', 'Town book'), story: T('镇志', 'Story'), people: T('居民', 'People'), works: T('建设', 'Works'), below: T('地下', 'Below'), album: T('相册', 'Album'), goals: T('目标', 'Goals'), watch: T('静静看', 'Just watch'), photo: T('拍照', 'Take a photo'), follow: T('跟着看', 'Follow'), unfollow: T('不跟了', 'Stop following'), home: T('回到全景', 'Whole valley'), under: T('看地下', 'Look below'), over: T('回地面', 'Back above'),
  brim: T('光装满了，先用掉一些吧。', 'The jar is full. Spend some light first.'),
  needGlow: T('萤光不够。夜里去收萤火虫吧。', 'Not enough glow. Gather fireflies at night.'), pickPlace: T('点一处地方', 'Tap a place'), pickFolk: T('点一位居民', 'Tap somebody'), pickSecond: T('再点另一位', 'Now tap somebody else'), drawWind: T('按住划一道', 'Press and draw a line'), cancel: T('取消', 'Cancel'), locked: T('大树第 {n} 级解锁', 'Opens at tree level {n}'),
  offer: T('献上 {n} 点光', 'Offer {n} glow'), tree: T('萤火大树', 'The great firefly tree'), treeSay: T('光越多，大树越高，能做的小奇迹也越多。', 'The more light it holds, the taller it grows and the more small miracles you can work.'), treeLevel: T('第 {n} 级', 'Level {n}'), treeFull: T('大树已经长到最高。小奇迹都少花一点光。', 'The tree is fully grown. Every miracle costs a little less.'),
  wish: T('心愿', 'Wish'), promise: T('约定', 'Promise'), miracles: T('小奇迹', 'Small miracles'), hoursLeft: T('还会等 {n} 小时', 'Will wait {n} more hours'), lives: T('住在', 'Lives in'), bonds: T('心里的人', 'People in mind'), memories: T('记得的事', 'Memories'), noBonds: T('还没有熟悉的人。', 'Nobody close yet.'), noMemories: T('新的故事正要开始。', 'The story is just beginning.'),
  board: T('接下来盖什么？', 'What shall we build next?'), site: T('正在盖：{n}', 'Building: {n}'), noOffer: T('居民们还没商量好下一件事。', 'Nobody has settled on the next plan yet.'), built: T('已经建成', 'Finished'),
  hallDark: T('一片漆黑。先挂一盏萤灯。', 'Pitch dark. Hang a glowlamp first.'), hallLit: T('灯亮了。它还在等：{n}。', 'The lamp is lit. It is still waiting for: {n}.'), hallWoken: T('大厅醒了，有人正要下来看看。', 'The hall is awake. Somebody is on the way down.'), hallDone: T('找到了{n}：{m}', 'Found: {n}. {m}'), hallShut: T('先点亮前一间大厅。', 'Light the hall before it first.'), gateShut: T('树根门还没有打开。', 'The root gate is still shut.'),
  festival: T('点一下画面，放一盏灯', 'Tap anywhere to let a lantern go'), sweep: T('划过夜空，收集萤火虫', 'Sweep across the fireflies to gather them'), offline: T('此设备无法启动 3D 画面。', 'This device cannot start the 3D picture.'), loading: T('山谷正在醒来……', 'The valley is waking up…'), saved: T('山谷会自动保存。', 'The valley saves itself.'), help: T('怎么玩', 'How to play'), sound: T('声音', 'Sound'), empty: T('还没有照片。大事发生时会自动留影，也可以自己拍。', 'No pictures yet. Big moments are kept for you, and you can take your own.'), save: T('保存图片', 'Save picture'),
  hintCast: T('点一下亮着的小奇迹，送过去。', 'Tap the glowing miracle to send it.'), hintBoard: T('公告板上有新主意，点开选一个。', 'There are new plans on the notice board. Tap it and choose one.'), hintTree: T('光攒够了。点一点大树，把光献给它。', 'You have enough light. Tap the great tree and offer it.'), hintGuest: T('来了一位访客，点开听听。', 'A visitor is here. Tap to listen.'), hintGate: T('树根门开了。去看看山谷下面吧。', 'The root gate is open. Have a look below the valley.'), hintHall: T('点一间大厅，先用萤灯照亮它。', 'Tap a hall and light it with a glowlamp first.'), hintWait: T('等一等，天黑以后萤火虫就会出来。', 'Wait a little. The fireflies come out after dark.'),
  gather: T('收集萤火虫', 'Gather fireflies'), move: T('移动画面', 'Move the view'), restart: T('重新开始', 'Start over'), paused: T('已暂停', 'Paused'), sleeping: T('夜慢慢过去……', 'The night goes by…'), settings: T('设置', 'Settings'), finish: T('画质', 'Picture'), auto: T('自动', 'Auto'), high: T('精致', 'Fine'), mid: T('均衡', 'Balanced'), low: T('流畅', 'Smooth'), on: T('开', 'On'), off: T('关', 'Off'),
  chapter: T('第 {n} 章', 'Chapter {n}'), keepOn: T('接着上次', 'Carry on'), freeSay: T('没有期限，也没有必须做的事。看着小镇一年一年长大。', 'No deadline and nothing you have to do. Watch the town grow, year after year.'), freeKept: T('{season} · 第 {n} 天 · {folk} 位居民', '{season} · day {n} · {folk} people'),
  home1: T('{a}的家', '{a}\'s home'), home2: T('{a}和{b}的家', 'Home of {a} and {b}'), homeN: T('{a}一家', '{a}\'s household'), nobody: T('现在没有人在里面。', 'Nobody is inside right now.'), whoHere: T('在屋里', 'Inside'), whoWorks: T('在这里做事', 'Works here'), field: T('田地', 'Field'), ripeness: T('长势', 'Growth'), moisture: T('水分', 'Moisture'), fieldSay: T('细雨让庄稼长得快，土湿的时候再照一照太阳，长得更快。', 'Soft rain speeds the crop along, and sun on wet soil speeds it even more.'), fieldWinter: T('冬天的地在睡觉。', 'The ground is asleep for the winter.'),
  unlocks: T('下一级学会：{n}', 'The next level brings: {n}'), unlockGate: T('下一级打开树根门', 'The next level opens the root gate'), unlockCheap: T('下一级让每个小奇迹都省一点光', 'The next level makes every miracle cheaper'), give: T('献光', 'Offer light'), feastIn: T('{n}还有 {d} 天', '{n} is {d} days away'), feastToday: T('今晚是{n}', '{n} is tonight'), tomorrow: T('往后几天', 'The days ahead'),
  photoTaken: T('收进相册了', 'Added to the album'), remove: T('删掉', 'Remove'), wander: T('镜头会自己在镇上走一走', 'The view wanders through town on its own'), locks: T('大树长高后再来', 'Come back when the tree has grown'), noLog: T('故事还没开始。', 'The story has not begun yet.'), perk: T('带来的好处', 'What it brings'),
  help1: T('点居民头上的气泡，用小奇迹实现心愿，就能收回一点光。', 'Tap the bubble over somebody\'s head and grant the wish with a small miracle. Some light comes back to you.'), help2: T('夜里用手指划过萤火虫，把光收起来。天亮时，剩下的会有一半飞回大树。', 'At night sweep your finger across the fireflies to gather their light. At dawn half of the rest fly home to the tree.'), help3: T('把光献给大树。大树长高，你就能学会新的小奇迹。', 'Offer light to the great tree. As it grows, you learn new miracles.'), help4: T('公告板上会有新的盖房主意。选一个，大家会自己动手。', 'New building plans appear on the notice board. Pick one and the town gets to work.'), help5: T('大树长到第 4 级，树根门会打开，下面有七间沉睡的大厅。', 'At tree level 4 the root gate opens. Seven sleeping halls lie below.'), help6: T('单指拖动画面，双指缩放和旋转。鼠标用右键旋转，滚轮缩放。', 'Drag with one finger, pinch and twist with two. With a mouse, turn with the right button and zoom with the wheel.'), help7: T('点屋顶看看屋里，点居民读读故事。', 'Tap a roof to look inside. Tap people to read their stories.'),
  done: T('这一章写完了', 'This chapter is written'), stars: T('{n} 颗星', '{n} stars'), starDays: T('{n} 天内完成', 'Finish within {n} days'), ending: T('故事还在继续。你可以留下来多看一会儿。', 'The story goes on. Stay and watch for as long as you like.'), tapWish: T('有心愿的居民头上会冒出气泡，点它看看。', 'A bubble means somebody has a wish. Tap it.'),
} as const
