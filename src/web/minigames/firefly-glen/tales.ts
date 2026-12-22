// Wishes, promises and the small things that happen every day. The engine picks them, the chronicle retells them.
import { T, type Text } from './words'
import type { Age, Trait } from './people'
import type { SpotKind, WorkId } from './world'

export type Weather = 'clear' | 'cloud' | 'rain' | 'mist' | 'snow'
export type MiracleId = 'rain' | 'sun' | 'breeze' | 'spark' | 'thread' | 'lamp'
export type Act = 'sleep' | 'eat' | 'rest' | 'farm' | 'chop' | 'saw' | 'bake' | 'serve' | 'sip' | 'teach' | 'learn' | 'read' | 'forge' | 'pot' | 'mill' | 'build' | 'fish' | 'kite' | 'picnic' | 'paint' | 'view' | 'play' | 'chat' | 'dance' | 'bathe' | 'tend' | 'flock' | 'wish' | 'cheer' | 'watch' | 'act' | 'explore' | 'stroll' | 'sell' | 'walk'

// ---- Wishes ----------------------------------------------------------------------------------------------------------
export type WishDef = {
  id: string; needs: readonly MiracleId[]
  /** Where it is waited for: kinds of spots, a field, one's own home, one's workplace or the way there. */
  where: readonly SpotKind[] | 'field' | 'home' | 'work'
  act: Act; hours: readonly [number, number]; weight?: number; ages?: readonly Age[]; traits?: readonly Trait[]; seasons?: readonly number[]; after?: WorkId; jobs?: readonly string[]; weather?: readonly Weather[]
  /** Somebody else is part of it: anyone, or somebody the person has fallen out with. */
  pair?: 'any' | 'cross'; food?: number; ask: Text; done: Text
}
export const WISHES: readonly WishDef[] = [
  { id: 'kite', needs: ['breeze'], where: ['kite'], act: 'kite', hours: [8, 17], weight: 1.4, seasons: [0, 1, 2], ask: T('风筝准备好了，就差一点风。', 'The kite is ready. All it needs is wind.'), done: T('{a}的风筝飞得比大树还高。', '{a}\'s kite flew higher than the great tree.') },
  { id: 'thirst', needs: ['rain'], where: 'field', act: 'farm', hours: [7, 16], weight: 1.6, seasons: [0, 1, 2], jobs: ['farm'], ask: T('苗都蔫了，水桶又漏了。', 'The seedlings are wilting, and the bucket leaks.'), done: T('雨停以后，{a}说听见了菜苗喝水的声音。', 'After the shower, {a} swore the seedlings could be heard drinking.') },
  { id: 'laundry', needs: ['sun'], where: 'home', act: 'cheer', hours: [7, 16], weight: 1.6, weather: ['cloud', 'mist'], ages: ['grown', 'old'], ask: T('衣服晾了两天，还是没干。', 'The washing has been out for two days and is still wet.'), done: T('{a}把晒暖的被子抱回家，整间屋子都是太阳味。', '{a} carried the quilts in, and the whole house smelled of sunshine.') },
  { id: 'idea', needs: ['spark'], where: 'work', act: 'cheer', hours: [8, 16], weight: 1.2, ages: ['grown', 'old'], ask: T('想做点新东西，脑袋里却空空的。', 'I want to make something new, but my head is empty.'), done: T('{a}一拍脑门，跑去把点子画在了墙上。', '{a} slapped the table and ran to draw the idea on a wall.') },
  { id: 'shy', needs: ['thread'], where: ['well', 'bench', 'play'], act: 'chat', hours: [9, 19], weight: 1.3, pair: 'any', ask: T('想跟{b}说句话，走到跟前又绕开了。', 'I want to talk to {b}, but I keep walking past.'), done: T('{a}终于开了口，{b}笑着点了头。', '{a} finally said hello, and {b} smiled back.') },
  { id: 'dark', needs: ['lamp'], where: ['view', 'picnic', 'bench'], act: 'stroll', hours: [18, 22], weight: 1.4, ask: T('回家这段路太黑了。', 'This stretch of the way home is so dark.'), done: T('{a}跟着萤灯走回家，一路都没有跑。', '{a} walked home by the glowlamp and did not run once.') },
  { id: 'kitten', needs: ['lamp'], where: ['forest'], act: 'cheer', hours: [16, 21], ages: ['kid', 'old'], ask: T('小猫跑进林子里了，天就快黑了。', 'My kitten ran into the wood, and it is getting dark.'), done: T('小猫自己朝着灯光走了出来。{a}一句重话也没舍得说。', 'The kitten came walking out towards the light. {a} had no heart to scold it.') },
  { id: 'rainbow', needs: ['rain', 'sun'], where: ['play', 'view'], act: 'view', hours: [8, 17], weight: .8, ages: ['kid', 'old'], seasons: [0, 1, 2], ask: T('听说雨碰上太阳，就会有彩虹。', 'They say a rainbow comes when rain meets sun.'), done: T('{a}数了两遍彩虹的颜色，每次都不一样多。', '{a} counted the colours of the rainbow twice and got two different answers.') },
  { id: 'snowman', needs: ['rain'], where: ['play'], act: 'play', hours: [8, 17], weight: 1.8, seasons: [3], ages: ['kid', 'grown'], ask: T('雪不够，雪人还没有脑袋。', 'Not enough snow. The snowman still has no head.'), done: T('雪人有了脑袋，{a}把自己的围巾送了出去。', 'The snowman got its head, and {a} gave it a scarf.') },
  { id: 'petals', needs: ['breeze'], where: ['bench', 'picnic', 'play'], act: 'dance', hours: [8, 18], weight: 1.4, seasons: [0], ask: T('花开得这么满，却没有一片肯落下来。', 'So many blossoms, and not one petal will let go.'), done: T('花瓣落了{a}一身，好半天都没舍得抖掉。', 'Petals came down all over {a}, who stood very still to keep them.') },
  { id: 'leaves', needs: ['breeze'], where: ['forest', 'picnic'], act: 'dance', hours: [8, 17], weight: 1.2, seasons: [2], ask: T('叶子红透了，想看它们一起跳下来。', 'The leaves have turned. I want to see them all jump at once.'), done: T('叶子下了一场红色的雨，{a}接住了九片。', 'It rained red leaves, and {a} caught nine of them.') },
  { id: 'sails', needs: ['breeze'], where: 'work', act: 'mill', hours: [8, 16], weight: 2, jobs: ['mill'], after: 'mill', ask: T('风车停了，面还差半袋。', 'The sails have stopped, and I am half a sack short.'), done: T('风车转起来，{a}磨出了今年最细的面。', 'The sails turned, and {a} ground the finest flour of the year.') },
  { id: 'mushroom', needs: ['rain'], where: ['forest'], act: 'chop', hours: [8, 16], seasons: [0, 2], food: 2, ask: T('林子太干，蘑菇都不肯冒头。', 'The wood is too dry. No mushroom will show itself.'), done: T('雨一停，{a}脚边冒出一圈蘑菇。', 'When the rain stopped, a ring of mushrooms came up around {a}\'s feet.') },
  { id: 'quarrel', needs: ['thread'], where: ['bench', 'well', 'tree'], act: 'chat', hours: [9, 19], weight: 3, pair: 'cross', ask: T('跟{b}吵了一架，现在想不起是为什么了。', 'I quarrelled with {b} and cannot remember why.'), done: T('{a}和{b}把一个苹果掰成两半，吵架的事就算过去了。', '{a} and {b} split an apple, and that was the end of the quarrel.') },
  { id: 'stars', needs: ['breeze'], where: ['view'], act: 'view', hours: [18, 22], weight: 2, weather: ['cloud', 'mist'], ask: T('云把星星挡住了。', 'Clouds are in front of the stars.'), done: T('风推开了云，{a}找到了最小的那颗星。', 'The wind moved the clouds along, and {a} found the smallest star.') },
  { id: 'bite', needs: ['rain'], where: ['fish'], act: 'fish', hours: [7, 18], seasons: [0, 1, 2], food: 3, ask: T('河太静了，鱼都在睡觉。', 'The river is too still. The fish are all asleep.'), done: T('雨点一落，鱼全醒了。{a}的桶都装不下。', 'The first drops woke every fish. {a} ran out of bucket.') },
  { id: 'cold', needs: ['sun'], where: ['bench', 'well', 'tree'], act: 'rest', hours: [8, 17], weight: 2, seasons: [3], ages: ['old', 'grown'], ask: T('手指冻得拿不住茶杯。', 'My fingers are too cold to hold a cup.'), done: T('{a}在那束阳光里坐了一下午，茶一直是热的。', '{a} sat in that patch of sun all afternoon, and the tea stayed hot.') },
  { id: 'bees', needs: ['sun'], where: 'work', act: 'tend', hours: [8, 15], weight: 2, weather: ['cloud', 'mist'], seasons: [0, 1, 2], jobs: ['apiary', 'greenhouse'], ask: T('天阴着，蜜蜂都不肯出门。', 'It is grey out, and the bees refuse to leave home.'), done: T('太阳一照，蜜蜂排着队出了门。{a}挨个道了早安。', 'The sun came out and so did the bees. {a} said good morning to each of them.') },
  { id: 'puddle', needs: ['rain'], where: ['play'], act: 'play', hours: [8, 18], weight: 1.4, seasons: [0, 1, 2], ages: ['kid'], ask: T('新靴子还没踩过水坑呢。', 'These new boots have never met a puddle.'), done: T('{a}踩遍了广场上的水坑，还给最大的那个起了名字。', '{a} jumped in every puddle on the square and gave the biggest one a name.') },
  { id: 'boat', needs: ['breeze'], where: ['fish'], act: 'play', hours: [8, 18], seasons: [0, 1, 2], ages: ['kid'], ask: T('纸船停在河心，不肯走了。', 'My paper boat has stopped in the middle of the river.'), done: T('纸船漂出山谷，在云海上越走越远。{a}挥手挥到看不见为止。', 'The paper boat sailed out of the valley and on across the clouds. {a} waved until it was out of sight.') },
  { id: 'snails', needs: ['rain'], where: ['bench', 'tree'], act: 'cheer', hours: [8, 18], weight: .8, seasons: [0, 1, 2], traits: ['slow', 'warm', 'curious'], ask: T('答应了给蜗牛赛跑当裁判，可是地太干了。', 'I promised to judge a snail race, but the ground is too dry.'), done: T('蜗牛赛跑花了一整个下午，{a}宣布全体第一。', 'The snail race took all afternoon. {a} declared everyone the winner.') },
  { id: 'poem', needs: ['spark'], where: ['view', 'paint'], act: 'read', hours: [9, 20], traits: ['dreamer', 'shy', 'slow'], ask: T('诗写好了，只差最后一句。', 'The poem is finished except for the last line.'), done: T('{a}写完了那首诗，最后一句只有两个字：回家。', 'The poem is done. {a} says the last line is a single word: home.') },
  { id: 'steps', needs: ['lamp'], where: ['well', 'play'], act: 'dance', hours: [18, 22], weight: .9, ages: ['grown', 'kid'], ask: T('想在夜里练舞，可是看不清自己的脚。', 'I want to practise dancing at night, but I cannot see my feet.'), done: T('{a}在萤灯下转了三十圈，扶着井笑了很久。', '{a} spun thirty times under the glowlamp, then held on to the well and laughed.') },
]
export const wishById = new Map(WISHES.map(w => [w.id, w]))

// ---- Promises --------------------------------------------------------------------------------------------------------
export type StoryId = 'bench' | 'chimes' | 'lamb' | 'postbox' | 'sunring' | 'spyglass' | 'redsail' | 'snowlamp'
export type StoryStep = { needs: readonly MiracleId[]; at: readonly [number, number, string]; hours: readonly [number, number]; act: Act; ask: Text; done: Text }
export type StoryDef = { id: StoryId; name: Text; ages: readonly [readonly Age[], readonly Age[]]; seasons?: readonly number[]; steps: readonly [StoryStep, StoryStep, StoryStep]; end: Text; perk: Text }
const some: readonly Age[] = ['grown', 'old'], any: readonly Age[] = ['kid', 'grown', 'old'], kid: readonly Age[] = ['kid'], old: readonly Age[] = ['old', 'grown']
export const STORIES: readonly StoryDef[] = [
  { id: 'bench', name: T('听水长椅', 'A bench for two'), ages: [some, some], steps: [
    { needs: ['thread'], at: [-5.6, 6.2, 'west'], hours: [8, 20], act: 'chat', ask: T('{a}每天都来河边坐一会儿。{b}也是，隔着十步远。', 'Every day {a} sits by the river. So does {b}, ten steps away.'), done: T('今天只隔九步了。', 'Today it was nine steps.') },
    { needs: ['lamp'], at: [-5.6, 6.2, 'west'], hours: [17, 22], act: 'picnic', ask: T('{a}和{b}约好傍晚见，可河边太黑，谁也没看见谁。', '{a} and {b} agreed to meet at dusk, but the bank is so dark that neither can find the other.'), done: T('萤灯底下，{a}和{b}把一个橘子分成了两半。', 'Under the glowlamp, {a} and {b} shared an orange.') },
    { needs: ['spark'], at: [-5.6, 6.2, 'west'], hours: [8, 20], act: 'cheer', ask: T('{b}想送{a}一样东西，想了一整天。', '{b} wants to give {a} something and has been thinking all day.'), done: T('“那就送一个能一起坐的地方吧。”', '"Somewhere to sit together, then."') }],
    end: T('河边多了一张长椅，椅背上刻着一颗心。', 'There is a bench by the river now, with a heart carved into its back.'), perk: T('坐过长椅的人更容易交上朋友', 'Friendships grow faster around the bench') },
  { id: 'chimes', name: T('松风风铃', 'The sound of pines'), ages: [any, some], steps: [
    { needs: ['breeze'], at: [14.6, -17.6, 'pass'], hours: [8, 18], act: 'view', ask: T('{a}想念一种声音，像风穿过很远的松林。', '{a} misses a sound, like wind in pines a long way off.'), done: T('松林响了。{a}闭着眼睛站了很久。', 'The pines began to sound. {a} stood there for a long time with both eyes shut.') },
    { needs: ['sun'], at: [-12.9, 6.2, 'cross'], hours: [8, 17], act: 'cheer', ask: T('{b}从河里捡来一把碎玻璃，想知道哪一片会发光。', '{b} gathered river glass and wants to know which pieces shine.'), done: T('阳光一照，四片全亮了。', 'In the sunlight all four of them lit up.') },
    { needs: ['breeze'], at: [4.6, -9.4, 'stair'], hours: [8, 20], act: 'dance', ask: T('风铃挂好了，可它还不肯开口。', 'The chimes are hung, but they will not speak yet.'), done: T('叮。{a}说，就是这个声音。', 'Ting. "That is the one," said {a}.') }],
    end: T('大树旁的风铃一起风就响，听见的人都会走慢一点。', 'The chimes by the great tree ring whenever the wind rises, and everyone who hears them slows down.'), perk: T('清风能让更多人开心', 'Breezes cheer more people') },
  { id: 'lamb', name: T('小羊铃', 'The lamb bell'), ages: [kid, old], steps: [
    { needs: ['lamp'], at: [-26.4, -14, 'forest'], hours: [16, 22], act: 'cheer', ask: T('{a}听见林子里有小羊在叫。', '{a} can hear a lamb calling in the wood.'), done: T('小羊朝着灯光走出来，头上顶着一片叶子。', 'A lamb walked out into the light with a leaf on its head.') },
    { needs: ['rain'], at: [-30.8, -11.4, 'wood'], hours: [7, 18], act: 'flock', ask: T('小羊饿了，可牧坡上的草又短又黄。', 'The lamb is hungry, but the grass on the pasture is short and yellow.'), done: T('草一口气长高了，小羊吃到打嗝。', 'The grass shot up, and the lamb ate until it hiccuped.') },
    { needs: ['thread'], at: [-30.8, -11.4, 'wood'], hours: [8, 18], act: 'chat', ask: T('{b}从前养过羊。{a}想请教，又怕打扰。', '{b} used to keep sheep. {a} would like to ask about it but does not want to be a bother.'), done: T('{b}教{a}数羊，两个人都数睡着了。', '{b} taught {a} to count sheep. Both of them fell asleep.') }],
    end: T('牧坡上有了一小群羊。铃一响，羊就回家。', 'A small flock lives on the pasture now. When the bell rings, the sheep come home.'), perk: T('每天多一点羊奶', 'A little milk every day') },
  { id: 'postbox', name: T('不寄的信', 'Unsent letters'), ages: [some, some], steps: [
    { needs: ['spark'], at: [14.8, 3.9, 'corner'], hours: [8, 20], act: 'read', ask: T('{a}的信写了七遍，每次都停在“你好”。', '{a} has started the same letter seven times and always stops after "Hello".'), done: T('第八遍写满了两页。', 'The eighth try filled two pages.') },
    { needs: ['breeze'], at: [8.6, 4.6, 'square'], hours: [8, 18], act: 'cheer', ask: T('信被吹到了屋顶上，要再来一阵风才肯下来。', 'The letter blew onto a roof. It will take another breeze to bring it down.'), done: T('信飘进了{b}的篮子里。{a}差点当场变成石头。', 'The letter drifted into {b}\'s basket. {a} very nearly turned to stone.') },
    { needs: ['thread'], at: [8.6, 4.6, 'square'], hours: [8, 20], act: 'chat', ask: T('{b}读完了信，现在换{b}不知道说什么了。', '{b} has read the letter, and now {b} is the one who cannot find the words.'), done: T('{b}只说了一句：“写得真慢。”两个人笑了一路。', '"You write very slowly," said {b}, and they laughed all the way home.') }],
    end: T('广场边立起一只红信箱，专收不打算寄出去的信。', 'A red box stands by the square for letters nobody means to send.'), perk: T('大家更敢说出心愿', 'More people dare to make a wish') },
  { id: 'sunring', name: T('外婆的种子', 'Grandmother\'s seeds'), ages: [any, old], seasons: [0, 1, 2], steps: [
    { needs: ['rain'], at: [7.4, 12, 'southeast'], hours: [7, 18], act: 'farm', ask: T('{b}翻出一包外婆留下的种子，可土太硬了。', '{b} found a packet of a grandmother\'s seeds, but the soil is too hard.'), done: T('土软了，{a}和{b}一共挖了七个坑。', 'The soil gave way, and {a} and {b} dug seven holes.') },
    { needs: ['sun'], at: [7.4, 12, 'southeast'], hours: [7, 17], act: 'view', ask: T('苗长出来了，却各朝各的方向。', 'The shoots are up, but each one leans its own way.'), done: T('太阳一照，七棵苗一起转过了头。', 'The sun came out, and all seven turned their heads together.') },
    { needs: ['breeze'], at: [7.4, 12, 'southeast'], hours: [8, 18], act: 'dance', ask: T('花开了，可蜜蜂还不知道。', 'They have bloomed, and the bees have not heard.'), done: T('风把花香带过了河，蜜蜂来了一整队。', 'The wind took the scent over the river and a whole line of bees came back.') }],
    end: T('向日葵围成了一个圈。坐在里面，会觉得外婆就在旁边。', 'The sunflowers grew into a ring. Sit inside, and it feels as if Grandmother were right there.'), perk: T('暖阳能让庄稼长得更快', 'Warm sun speeds up the crops') },
  { id: 'spyglass', name: T('看远方', 'The far side of the clouds'), ages: [kid, some], steps: [
    { needs: ['breeze'], at: [31, -16.4, 'crest'], hours: [8, 20], act: 'view', ask: T('{a}想看看云海那边有什么，可今天的云太厚了。', '{a} wants to see what lies beyond the clouds, but they are too thick today.'), done: T('云开了一条缝。那边有座山谷，也亮着灯。', 'The clouds parted. There is another valley over there, and its lamps are lit too.') },
    { needs: ['spark'], at: [31, -16.4, 'crest'], hours: [8, 20], act: 'cheer', ask: T('{b}答应做一副望远镜，可镜片怎么磨都不圆。', '{b} promised to build a spyglass, but the lens will not come out round.'), done: T('{b}用两只茶杯底磨出了镜片。', '{b} ground the lenses out of two teacup bottoms.') },
    { needs: ['sun'], at: [31, -16.4, 'crest'], hours: [8, 17], act: 'view', ask: T('望远镜装好了，里面却蒙着一层水汽。', 'The spyglass is ready, but it has fogged up inside.'), done: T('水汽散了。{a}朝远方挥了挥手，觉得那边也有人在挥手。', 'The fog cleared. {a} waved at the far valley and felt sure that somebody waved back.') }],
    end: T('山顶的望远镜永远对着远方那座山谷。', 'The spyglass on the crest always points at that other valley.'), perk: T('访客来得更勤', 'Visitors come more often') },
  { id: 'redsail', name: T('红帆', 'The red sail'), ages: [old, kid], seasons: [0, 1, 2], steps: [
    { needs: ['sun'], at: [-5.6, 10.4, 'bank'], hours: [7, 17], act: 'saw', ask: T('{a}的旧船泡了一冬天的水，木头还没干。', '{a}\'s old boat sat in water all winter, and the wood is still wet.'), done: T('木头晒得噼啪响，像在伸懒腰。', 'The planks crackled in the sun like somebody stretching.') },
    { needs: ['spark'], at: [-5.6, 10.4, 'bank'], hours: [8, 20], act: 'cheer', ask: T('{b}说船得有名字，两个人想了三十个，都不满意。', '{b} says a boat needs a name. They have thought of thirty and like none of them.'), done: T('最后就叫它“第三十一”。', 'In the end they called it Thirty-One.') },
    { needs: ['breeze'], at: [-5.6, 10.4, 'bank'], hours: [8, 19], act: 'dance', ask: T('红帆升起来了，只等风。', 'The red sail is up and waiting for wind.'), done: T('“第三十一”号离了岸，在河湾里转了三圈。', 'Thirty-One left the bank and sailed three circles round the river bend.') }],
    end: T('从此河上常有一片红帆。', 'There is often a red sail on the river now.'), perk: T('每天多几条鱼', 'A few more fish every day') },
  { id: 'snowlamp', name: T('雪灯', 'A lamp of snow'), ages: [kid, some], seasons: [3], steps: [
    { needs: ['rain'], at: [2.4, 5.6, 'plaza'], hours: [8, 19], act: 'play', ask: T('{a}想用雪堆一盏灯，可雪只有薄薄一层。', '{a} wants to build a lamp out of snow, but there is only a thin layer.'), done: T('雪落得又厚又软，{a}的手套全湿了。', 'The snow came down thick and soft, and {a}\'s mittens were soaked.') },
    { needs: ['lamp'], at: [2.4, 5.6, 'plaza'], hours: [15, 22], act: 'cheer', ask: T('雪灯堆好了，里面还是空的。', 'The snow lamp is built, but it is empty inside.'), done: T('光从雪球的缝里漏出来，落了一地星星。', 'Light spilled out between the snowballs and covered the ground with stars.') },
    { needs: ['thread'], at: [2.4, 5.6, 'plaza'], hours: [10, 22], act: 'chat', ask: T('{a}说，灯要两个人守着才不会化。', '{a} says it takes two people to keep the lamp from melting.'), done: T('{a}和{b}守到半夜，聊完了一整年的事。', '{a} and {b} kept watch until midnight and talked through the whole year.') }],
    end: T('广场边的雪灯一直没有化。', 'The lamp of snow by the square has never melted.'), perk: T('冬夜的萤火虫更多', 'More fireflies on winter nights') },
]
export const storyById = new Map(STORIES.map(s => [s.id, s]))

// ---- Everyday happenings ---------------------------------------------------------------------------------------------
export type Happening = { id: string; acts?: readonly Act[]; ages?: readonly Age[]; traits?: readonly Trait[]; seasons?: readonly number[]; weather?: readonly string[]; hours?: readonly [number, number]; joy: number; bond?: number; text: Text }
export const SOLO: readonly Happening[] = [
  { id: 'salt', acts: ['bake'], joy: -1, text: T('{a}把盐当成了糖，烤出一整炉咸面包。鸭子们很满意。', '{a} mistook salt for sugar. The ducks approved of the whole batch.') },
  { id: 'boot', acts: ['fish'], joy: 2, text: T('{a}钓上来一只旧靴子，里面住着一条小鱼。', '{a} reeled in an old boot with a small fish living in it.') },
  { id: 'nap', acts: ['fish'], joy: 2, text: T('{a}钓着鱼睡着了，醒来发现鱼把饵吃完就走了。', '{a} dozed off while fishing. The fish finished the bait and left.') },
  { id: 'brass', acts: ['farm'], joy: 3, text: T('{a}在田里挖出一枚铜扣子，别在了胸前。', '{a} dug up a brass button and has worn it ever since.') },
  { id: 'carrot', acts: ['farm'], joy: 2, text: T('{a}拔出一根长着两条腿的萝卜，没舍得吃。', '{a} pulled up a carrot with two legs and could not bring themselves to eat it.') },
  { id: 'thanks', acts: ['chop'], joy: 1, text: T('{a}先向每棵树道了谢，才去捡树枝。', '{a} thanked every tree before picking up its branches.') },
  { id: 'owlnest', acts: ['chop'], joy: 2, text: T('{a}发现树洞里有一窝小猫头鹰，绕了好远的路回家。', '{a} found owlets in a hollow tree and took the long way home to let them sleep.') },
  { id: 'button', acts: ['read'], joy: 2, text: T('{a}看书入了迷，把书签夹进了三明治。', '{a} was so deep in a book that the bookmark ended up in the sandwich.') },
  { id: 'clouds', acts: ['view', 'rest'], hours: [8, 18], joy: 2, text: T('{a}数云数到一百零七朵，打了个哈欠，从头再数。', '{a} counted one hundred and seven clouds, yawned, and started again.') },
  { id: 'stones', acts: ['play'], ages: ['kid'], joy: 3, text: T('{a}给广场上的每块石头都起了名字，还记错了两个。', '{a} named every stone in the square and mixed up only two of them.') },
  { id: 'hen', acts: ['play', 'stroll'], ages: ['kid'], joy: 1, text: T('{a}被一只母鸡追过了整座桥。', '{a} was chased across the whole bridge by a hen.') },
  { id: 'doorknock', acts: ['forge'], joy: 2, text: T('{a}打了一只新门环，敲起来像下雨。', '{a} forged a door knocker that sounds like rain.') },
  { id: 'teapot', acts: ['pot'], joy: 2, text: T('{a}捏了一只歪嘴茶壶，倒水时会吹口哨。', '{a} made a crooked teapot that whistles when it pours.') },
  { id: 'third', acts: ['sip', 'eat'], joy: 2, text: T('{a}喝到第三杯茶，才想起自己是来还杯子的。', 'On the third cup of tea, {a} remembered coming to return a cup.') },
  { id: 'stove', traits: ['worrier'], acts: ['walk', 'stroll', 'farm', 'rest'], joy: 0, text: T('{a}回家看了三次，炉火是真的灭了。', '{a} went home three times to make sure the stove really was out.') },
  { id: 'halfpie', traits: ['hungry'], acts: ['eat', 'sip', 'picnic', 'serve'], joy: 3, text: T('{a}说只尝一口，然后吃掉了半个派。', '{a} asked for one small taste and finished half the pie.') },
  { id: 'snail', traits: ['slow'], acts: ['stroll', 'walk', 'rest'], joy: 2, text: T('{a}陪一只蜗牛走了一段，还落在了后面。', '{a} walked along with a snail for a while and fell behind.') },
  { id: 'oldsnow', ages: ['old'], acts: ['rest', 'sip', 'chat', 'view'], joy: 2, text: T('{a}说从前的雪比屋顶还高。没有人反驳。', '{a} says the snow used to reach the rooftops. Nobody argued.') },
  { id: 'moonwalk', acts: ['stroll', 'view'], hours: [19, 24], joy: 3, text: T('{a}睡不着，出来替月亮数了数星星。', '{a} could not sleep and went out to count the stars for the moon.') },
  { id: 'leafhat', weather: ['rain'], acts: ['walk', 'stroll', 'farm'], joy: 2, text: T('{a}顶着一片大叶子跑过雨里，叶子看上去比人还高兴。', '{a} ran through the rain under a huge leaf. The leaf looked happier than anyone.') },
  { id: 'sneeze', seasons: [3], acts: ['walk', 'stroll', 'play'], joy: 1, text: T('{a}把围巾借给了雪人，回家打了三个喷嚏。', '{a} lent a scarf to a snowman and went home sneezing.') },
  { id: 'bluer', acts: ['paint'], joy: 3, text: T('{a}画了一条河，颜料不够蓝，又借了一点天空。', '{a} painted the river, ran short of blue, and borrowed some from the sky.') },
  { id: 'dream', acts: ['sleep'], joy: 2, text: T('{a}梦见自己是一棵树，醒来伸了好长一个懒腰。', '{a} dreamed of being a tree and woke up with a very long stretch.') },
  { id: 'sheep', acts: ['flock'], joy: 2, text: T('{a}数羊，数出来多了一只。', '{a} counted the sheep and found one too many.') },
  { id: 'beename', acts: ['tend'], joy: 2, text: T('{a}说有只蜜蜂认得自己，别的蜜蜂都没意见。', '{a} says one of the bees knows them by name. The other bees have no objection.') },
  { id: 'firefly', acts: ['stroll', 'view', 'rest'], seasons: [1], hours: [19, 24], joy: 3, text: T('一只萤火虫停在{a}的鼻尖上，两边都没敢动。', 'A firefly landed on {a}\'s nose. Neither of them dared to move.') },
  { id: 'sevens', acts: ['learn', 'teach'], joy: 2, text: T('课堂上，{a}认真证明了七比八更好看。', 'In class, {a} proved with great care that seven is prettier than eight.') },
  { id: 'nail', acts: ['build'], joy: 1, text: T('{a}钉完最后一颗钉子，才发现把自己的袖子也钉上了。', '{a} drove in the last nail and found their own sleeve under it.') },
  { id: 'soup', acts: ['eat'], joy: 2, text: T('{a}煮了一锅谁也叫不出名字的汤，大家都添了第二碗。', '{a} cooked a soup nobody could name. Everyone asked for seconds.') },
  { id: 'shadow', acts: ['walk', 'stroll'], hours: [16, 19], traits: ['curious', 'dreamer'], joy: 2, text: T('傍晚的影子拉得很长，{a}跟自己的影子比了比谁先到家。', 'The evening shadows grew long, and {a} raced their own all the way home.') },
]
export const PAIRS: readonly Happening[] = [
  { id: 'bread', joy: 3, bond: 6, text: T('{a}和{b}分一个面包，都坚持把大的那半给对方。', '{a} and {b} shared a loaf, and each insisted the other take the bigger half.') },
  { id: 'chess', joy: 1, bond: 4, text: T('{a}和{b}下了一下午棋，最后把棋子种进了花盆。', '{a} and {b} played chess all afternoon, then planted the pieces in a flowerpot.') },
  { id: 'birds', joy: 2, bond: 5, text: T('{a}教{b}认了五种鸟叫，其中两种是现编的。', '{a} taught {b} five bird calls. Two of them were made up on the spot.') },
  { id: 'umbrella', weather: ['rain'], joy: 3, bond: 8, text: T('{a}和{b}挤在一片叶子伞下，两个人都湿了半边。', '{a} and {b} shared one leaf umbrella, and each got half wet.') },
  { id: 'realm', ages: ['kid'], joy: 4, bond: 8, text: T('{a}和{b}在广场上建了一个国家，国土是三块石板。', '{a} and {b} founded a country on the square. It is three paving stones wide.') },
  { id: 'race', ages: ['kid'], joy: 3, bond: 5, text: T('{a}和{b}赛跑，约好一起到终点。', '{a} and {b} ran a race and agreed to finish at the same time.') },
  { id: 'recipe', joy: 2, bond: 5, text: T('{a}把秘方告诉了{b}：多放一点耐心。', '{a} told {b} the secret of the recipe: a little more patience.') },
  { id: 'hats', joy: 2, bond: 4, text: T('{a}和{b}拿错了帽子，发现都挺合适。', '{a} and {b} went home in each other\'s hats and found that both of them fit.') },
  { id: 'oldmap', ages: ['old'], joy: 3, bond: 6, text: T('{a}和{b}凭记忆画了一张老地图，吵了几句，又都笑了。', '{a} and {b} drew an old map from memory, argued a little, and ended up laughing.') },
  { id: 'fire', seasons: [2, 3], hours: [17, 24], joy: 3, bond: 7, text: T('{a}和{b}烤着火，把冻住的话慢慢说开了。', '{a} and {b} sat by a fire until the frozen words thawed.') },
  { id: 'melon', seasons: [1], joy: 3, bond: 5, text: T('{a}和{b}比赛吐瓜子，一颗飞进了井里。', '{a} and {b} held a seed-spitting contest. One seed went down the well.') },
  { id: 'chestnuts', seasons: [2], joy: 3, bond: 5, text: T('{a}和{b}捡了一篮栗子，走到家只剩半篮。', '{a} and {b} filled a basket with chestnuts. It was half empty by the time they got home.') },
  { id: 'starname', hours: [19, 24], joy: 4, bond: 8, text: T('{a}和{b}给同一颗星起了名字，说好谁也不告诉。', '{a} and {b} named a star together and promised not to tell anyone.') },
  { id: 'silence', traits: ['shy'], joy: 3, bond: 7, text: T('{a}和{b}并排坐了很久，一句话也没说，觉得聊得很好。', '{a} and {b} sat side by side without a word and agreed it had been a lovely talk.') },
  { id: 'mend', traits: ['warm'], joy: 3, bond: 7, text: T('{a}替{b}补好了篮子，把一句谢谢也编了进去。', '{a} mended a basket for {b} and wove a thank-you into it.') },
]
export const QUARRELS: readonly Text[] = [
  T('{a}和{b}为一把谁也不记得的伞吵了一架。', '{a} and {b} quarrelled over an umbrella neither of them remembers.'), T('{a}说汤咸，{b}说是话太淡。两个人都没再开口。', '{a} called the soup salty. {b} called the conversation bland. Neither said another word.'),
  T('{a}和{b}争最后一块蛋糕，结果被鸭子叼走了。', '{a} and {b} fought over the last slice of cake until a duck took it.'), T('{a}踩了{b}的新苗，道歉道得不太像道歉。', '{a} stepped on {b}\'s seedlings, and the apology did not sound much like one.'),
]
export const LIFE = {
  friend: T('{a}和{b}成了朋友。', '{a} and {b} are friends now.'), dear: T('{a}和{b}两家之间的路，被走得比别处都平。', 'The path between {a}\'s door and {b}\'s is the most worn in the valley.'), love: T('{a}和{b}在大树下交换了两颗栗子。全镇都来吃了糕点。', 'Under the great tree, {a} and {b} exchanged two chestnuts. The whole town came for cake.'),
  peace: T('{a}在{b}门口放了一颗洗干净的李子。两个人又说话了。', '{a} left a washed plum on {b}\'s doorstep. They are talking again.'), grown: T('{a}长大了，第一次自己系好了围裙。', '{a} has grown up and tied an apron without help for the first time.'),
  arrive: T('{a}搬进了山谷，行李里有一半是种子。', '{a} has moved to the valley. Half the luggage was seeds.'), arrive2: T('{a}和{b}搬进了山谷，第一件事是跟大树打招呼。', '{a} and {b} have moved to the valley. The first thing they did was greet the great tree.'),
  begin: T('山谷里亮起了第一盏灯。', 'The first lamp was lit in the valley.'), page: T('山谷的故事翻开了新的一页。', 'The story of the valley turned to a new page.'), site: T('镇上决定盖一样新东西：{n}。', 'The town has decided to build something new: {n}.'), built: T('{n}建成了。钉子还是热的，大家已经挤在门口。', '{n} is finished. The nails are still warm, and everyone is already at the door.'),
  harvest: T('{n}收获了，篮子不够用，大家用帽子装。', '{n} has been harvested. The baskets ran out, so people used their hats.'), hungry: T('今天的粮食不太够，大家分着吃了。', 'There was not quite enough food today, so everyone shared.'),
  rainbow: T('山谷上空架起一道彩虹。', 'A rainbow stood over the valley.'), petals: T('一阵风过，花瓣下了一场雪。', 'A gust passed through, and it snowed petals.'), tree: T('大树又长高了一截，树上多了几盏灯。', 'The great tree has grown again, and there are new lamps in its branches.'),
  hallLit: T('{n}亮了，那里已经很久没有光。', 'The {n} is lit. It had been dark for a very long time.'), hallWoken: T('{n}醒了过来。', 'The {n} has woken up.'), hallFound: T('{a}从{n}带回了{m}。', '{a} came back from the {n} with {m}.'),
  gate: T('树根门自己开了一条缝，里面吹出凉凉的风。', 'The root gate has opened by itself, just a crack, and a cool wind is blowing out.'),
  spring: T('雪化了，河水的声音变大了。', 'The snow has melted, and the river is louder.'), summer: T('夏天来了，影子都变短了。', 'Summer is here, and the shadows have grown short.'), autumn: T('第一片叶子红了，后面跟着整片林子。', 'One leaf turned red, and the whole wood followed.'), winter: T('下雪了，烟囱们聊了起来。', 'It is snowing, and the chimneys have started to talk.'),
  fest0: T('花灯夜：灯一盏接一盏飘向云海，带着一年的愿望。', 'Lantern Night: one by one the lanterns drifted out over the clouds with a year of wishes.'), fest1: T('萤火夜：大家围着篝火坐到很晚，萤火虫比星星还多。', 'Firefly Night: everyone sat up late around the fire, and there were more fireflies than stars.'), fest2: T('丰收宴：长桌从广场这头摆到那头，南瓜派一转眼就没了。', 'Harvest Feast: the table ran from one end of the square to the other, and the pumpkin pie was gone in no time.'), fest3: T('雪灯节：每扇窗前都有一盏灯，等着新的一年。', 'Snowlight: a lamp in every window, waiting for the new year.'),
  child: T('{a}和{b}家里多了一个孩子，名叫{c}。', '{a} and {b} have a child at home now, called {c}.'),
} as const
export const FESTIVALS = [T('花灯夜', 'Lantern Night'), T('萤火夜', 'Firefly Night'), T('丰收宴', 'Harvest Feast'), T('雪灯节', 'Snowlight')] as const
/** What a spark turns into, by trade. */
export const CREATIONS: Readonly<Record<string, Text>> = {
  bakery: T('{a}发明了星星面包，掰开会冒热气。', '{a} invented star bread. It steams when you break it.'), teahouse: T('{a}调出一壶“雨后”，喝起来像推开窗。', '{a} blended a tea called After Rain. It tastes like opening a window.'), school: T('{a}把乘法表编成了一首歌，全镇都会唱了。', '{a} turned the times table into a song, and now the whole town knows it.'),
  smithy: T('{a}打出一只会自己慢慢转的风向标。', '{a} forged a weather vane that turns by itself, slowly.'), kiln: T('{a}烧出一只蓝碗，盛清水也好看。', '{a} fired a blue bowl that looks lovely with nothing but water in it.'), library: T('{a}在星图上添了一颗星，旁边写着“暂定”。', '{a} added a star to the chart and wrote "for now" beside it.'),
  mill: T('{a}给风车编了号子，磨面快了一倍。', '{a} made up a working song for the mill, and the flour comes twice as fast.'), sawmill: T('{a}用边角料做了一群木头小鸟。', '{a} carved a flock of small birds from offcuts.'), farm: T('{a}把萝卜和向日葵种在一起，两边都很高兴。', '{a} planted carrots next to sunflowers, and both seem delighted.'),
  market: T('{a}的摊子上多了一样新货：现成的好心情。', '{a}\'s stall has something new for sale: good moods, ready made.'), stage: T('{a}写了一出没有坏人的戏，照样很好看。', '{a} wrote a play without a villain. It was gripping all the same.'), other: T('{a}想出了一个好点子，先记在了手心里。', '{a} had a splendid idea and wrote it on the palm of one hand.'),
}
