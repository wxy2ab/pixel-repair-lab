// Dreams: what one person wants to do with a whole life, told in three wishes. Whoever gets there keeps a title for good.
import type { Age, Trait } from './people'
import type { Act, MiracleId } from './tales'
import { T, type Text } from './words'
import type { SpotKind } from './world'

export type DreamId = 'cookbook' | 'flight' | 'choir' | 'pumpkin' | 'starmap' | 'longwalk' | 'spotlight' | 'broom' | 'diver' | 'letters' | 'treetalk' | 'skydye' | 'tower' | 'tune' | 'nightclass' | 'holiday' | 'catnames'
export type DreamStep = { needs: readonly MiracleId[]; where: readonly SpotKind[] | 'home' | 'work' | 'court'; hours: readonly [number, number]; act: Act; ask: Text; done: Text }
export type DreamDef = {
  id: DreamId; name: Text; title: Text; ages: readonly Age[]
  /** Whom it suits: any of these tempers or trades. Left out, it may be anybody's. */
  traits?: readonly Trait[]; jobs?: readonly string[]
  /** The town has to have come this far. */
  stage: number; say: Text; steps: readonly [DreamStep, DreamStep, DreamStep]; end: Text
}
const at = (needs: readonly MiracleId[], where: DreamStep['where'], hours: readonly [number, number], act: Act, ask: Text, done: Text): DreamStep => ({ needs, where, hours, act, ask, done })
const some: readonly Age[] = ['grown', 'old'], any: readonly Age[] = ['kid', 'grown', 'old']
export const DREAMS: readonly DreamDef[] = [
  { id: 'cookbook', name: T('一本菜谱', 'A cookbook'), title: T('会写字的厨子', 'The Cook Who Writes'), ages: some, traits: ['hungry', 'warm', 'slow'], jobs: ['bakery', 'noodle', 'jam', 'teahouse', 'inn'], stage: 1,
    say: T('{a}决定写一本菜谱，把全镇的味道都放进去。', '{a} has decided to write a cookbook with every flavour in town in it.'), steps: [
      at(['spark'], 'home', [8, 19], 'read', T('菜谱第一页就难住了我：白开水该怎么写？', 'I am already stuck on page one. How do you write a recipe for plain water?'), T('{a}写下第一行：先把心情放平，再把水烧开。', '{a} wrote the first line: settle your mood, then boil the water.')),
      at(['thread'], ['well', 'bench', 'tree'], [9, 19], 'chat', T('第七道菜是{b}的拿手菜，可{b}说那是祖传的。', 'Recipe seven belongs to {b}, and {b} says it is a family secret.'), T('{b}把秘方写在手心里。{a}抄完，两个人一起把它洗掉了。', '{b} wrote the secret on one palm. {a} copied it out, and they washed it off together.')),
      at(['sun'], ['view', 'bench', 'picnic'], [8, 16], 'cheer', T('书写完了，封面上的墨还没干。', 'The book is finished, but the ink on the cover is still wet.'), T('墨干了。封面上写着：饿的时候别看。', 'The ink dried. The cover says: not to be read when hungry.'))],
    end: T('{a}的菜谱传遍了全镇。最受欢迎的那一页是空白的，只写着“随便”。', '{a}\'s cookbook went round the whole town. The favourite page is blank except for one word: anything.') },
  { id: 'flight', name: T('飞一次', 'To fly once'), title: T('飞过三分钟的人', 'Who Flew for Three Minutes'), ages: any, traits: ['dreamer', 'curious', 'stubborn'], stage: 1,
    say: T('{a}看了一下午的鸟，回家就开始画翅膀。', '{a} watched the birds all afternoon, then went home and began to draw wings.'), steps: [
      at(['spark'], ['paint', 'view'], [8, 19], 'paint', T('翅膀画了九种，都像伞。', 'I have drawn nine pairs of wings. All of them look like umbrellas.'), T('{a}决定不改了：那就做一把会飞的伞。', '{a} stopped correcting them. It would have to be an umbrella that flies.')),
      at(['thread'], ['kite', 'play'], [8, 18], 'chat', T('试飞要有人在下面喊“小心”。{b}的嗓门最大。', 'A test flight needs somebody below to shout "careful". {b} has the loudest voice.'), T('{b}练了一下午，喊得连云都让开了一点。', '{b} practised all afternoon, until even the clouds moved over a little.')),
      at(['breeze', 'sun'], ['kite', 'view'], [9, 17], 'kite', T('都准备好了。还要一阵好风，和一片不刺眼的太阳。', 'Everything is ready. All it takes is a good wind and a friendly sun.'), T('{a}的脚离开了草地。下面的人都忘了喊“小心”。', '{a}\'s feet left the grass, and everybody below forgot to shout "careful".'))],
    end: T('{a}飞了整整三分钟，落在自家的菜地里。全镇都说看见了。', '{a} flew for three whole minutes and came down in the family vegetable patch. The whole town saw it.') },
  { id: 'choir', name: T('一支合唱团', 'A choir'), title: T('走调合唱团团长', 'Leader of the Off-Key Choir'), ages: some, traits: ['warm', 'stubborn', 'worrier'], stage: 2,
    say: T('{a}想组一支合唱团。会不会唱不要紧，来就行。', '{a} wants to start a choir. Being able to sing is not required.'), steps: [
      at(['thread'], ['well', 'bench'], [9, 19], 'chat', T('第一个团员想找{b}，{b}说自己一开口鸟就搬家。', 'I would like {b} to be the first member. {b} says that birds move house at the sound.'), T('{b}开了口。鸟没有搬家，只是换了根远一点的树枝。', '{b} sang. The birds did not move house. They only took a branch further off.')),
      at(['song'], 'court', [10, 20], 'act', T('十二个人，十二个调。要听一次对的，才知道该往哪儿走。', 'Twelve people, twelve keys. We need to hear it right once to know where we are going.'), T('听完以后，十二个调变成了七个。{a}说，进步很大。', 'Afterwards there were only seven keys. {a} calls that real progress.')),
      at(['lamp', 'song'], 'court', [18, 21], 'act', T('今晚第一次演出，大家躲在暗处，谁也不肯先站出来。', 'Our first concert is tonight, and everybody is hiding in the dark waiting for somebody else to step out.'), T('灯一亮，歌一起，谁也没再想走调的事。', 'The lamp came on, the song began, and nobody gave another thought to the right key.'))],
    end: T('合唱团每个傍晚都唱。住得远的人说，听起来像小镇在打呼噜。', 'The choir sings every evening. From far off, people say, it sounds as if the town were snoring happily.') },
  { id: 'pumpkin', name: T('最大的南瓜', 'The biggest pumpkin'), title: T('南瓜冠军', 'Pumpkin Champion'), ages: any, traits: ['slow', 'stubborn', 'hungry'], jobs: ['farm', 'greenhouse', 'orchard'], stage: 1,
    say: T('{a}在屋后埋了一颗种子，每天量三次。', '{a} planted one seed behind the house and measures it three times a day.'), steps: [
      at(['rain'], 'home', [7, 18], 'tend', T('种子不出来，我已经跟它聊了四天。', 'The seed will not come up, and I have been talking to it for four days.'), T('雨过后，土里冒出一个小弯钩。{a}说它在鞠躬。', 'After the rain a little hook came out of the soil. {a} says it was bowing.')),
      at(['sun'], 'home', [7, 16], 'tend', T('南瓜长到拳头大，就不肯再长了。', 'It has grown to the size of a fist and stopped.'), T('晒了一天太阳，南瓜把篱笆顶歪了。', 'After one day of sun it pushed the fence over.')),
      at(['spark'], ['play', 'well', 'garden'], [8, 18], 'cheer', T('南瓜太大，搬不出院子。明天就要比了。', 'It is too big to get out of the garden, and the contest is tomorrow.'), T('{a}想通了：把比赛搬到院子里来。', '{a} saw it at last: bring the contest to the garden.'))],
    end: T('{a}的南瓜得了第一名，第二名只好坐在它的影子里。', '{a}\'s pumpkin came first. Second place had to sit in its shadow.') },
  { id: 'starmap', name: T('一张夜空图', 'A map of the night'), title: T('数星星的人', 'Counter of Stars'), ages: any, traits: ['dreamer', 'curious', 'shy'], jobs: ['library', 'dome', 'academy'], stage: 1,
    say: T('{a}想把整片夜空画在一张纸上，先借来了最大的一张。', '{a} wants to draw the whole night sky and has borrowed the largest sheet of paper in town.'), steps: [
      at(['breeze'], ['view'], [18, 22], 'view', T('画到一半，云走过来坐下了。', 'I was halfway through when a cloud came and sat down.'), T('云站起来走了。{a}补上了刚才被坐住的十一颗。', 'The cloud got up and left. {a} filled in the eleven stars it had been sitting on.')),
      at(['lamp'], ['view', 'paint'], [18, 22], 'paint', T('点了灯看不见星星，不点灯看不见纸。', 'With a light I cannot see the stars. Without one I cannot see the paper.'), T('那盏萤灯不亮也不暗，刚刚好。{a}画到了天边。', 'The glowlamp was neither bright nor dim but exactly right, and {a} drew all the way to the horizon.')),
      at(['spark'], ['view', 'tree'], [17, 22], 'view', T('多出来一颗星。地图上没有，天上有。', 'There is one star too many. It is in the sky and not on my map.'), T('{a}在纸边写道：这颗是今晚新来的，欢迎。', '{a} wrote in the margin: this one is new tonight, welcome.'))],
    end: T('夜空图挂在广场上，大家发现自己家正好在一颗星下面。', 'The map hangs by the square. Everybody has found out which star their own house stands under.') },
  { id: 'longwalk', name: T('走完一整圈', 'All the way round'), title: T('最慢的冠军', 'The Slowest Champion'), ages: some, traits: ['slow', 'worrier', 'stubborn'], stage: 1,
    say: T('{a}说要把小镇走完一整圈，一步也不跳过。', '{a} is going to walk all the way round the town without leaving out a single step.'), steps: [
      at(['sun'], ['view', 'kite'], [8, 16], 'stroll', T('走到这里，鞋湿了，心也有点湿了。', 'I have come this far. My shoes are damp, and so are my spirits.'), T('鞋晒干了。{a}说，剩下的路看起来短了一点。', 'The shoes dried. {a} says that the rest of the way looks a little shorter.')),
      at(['lamp'], ['forest', 'view', 'fish'], [17, 21], 'stroll', T('天黑了，我不想回头，也不想迷路。', 'It is getting dark. I do not want to turn back, and I do not want to get lost.'), T('萤灯照着前面三步路。{a}说，三步就够了。', 'The glowlamp lit three steps ahead. {a} says three is plenty.')),
      at(['breeze'], ['well', 'tree', 'play'], [9, 18], 'cheer', T('只剩最后一段，腿不听话了。', 'Only the last stretch is left, and my legs have stopped listening.'), T('风在背后推了一把，{a}走回了出发的那块石头。', 'The wind gave a push from behind, and {a} reached the stone where it had all begun.'))],
    end: T('{a}走完了一整圈。蜗牛们派了代表来道喜。', '{a} walked all the way round. The snails sent somebody to offer congratulations.') },
  { id: 'spotlight', name: T('站上戏台', 'On stage'), title: T('台上的人', 'Somebody on Stage'), ages: any, traits: ['shy', 'worrier'], stage: 1,
    say: T('{a}小声说，想上台演一次。说完就跑了。', '{a} whispered about wanting to be on stage, just once, and ran away.'), steps: [
      at(['spark'], ['forest', 'view', 'garden'], [9, 18], 'act', T('台词在心里背得好好的，一出声就跑了。', 'I know every line by heart, until I open my mouth.'), T('{a}对着一棵树演完了整场。树很感动。', '{a} played the whole thing to a tree. The tree was very moved.')),
      at(['thread'], ['well', 'bench'], [9, 19], 'chat', T('想请{b}坐在第一排，这样我就只看着{b}演。', 'I want {b} in the front row, so that I can play to {b} and nobody else.'), T('{b}答应了，还答应不眨眼。', '{b} agreed and even promised not to blink.')),
      at(['lamp'], 'court', [18, 21], 'act', T('大家都到了。灯还没亮，我还来得及逃走。', 'Everybody is here. The lamp is not lit yet. I could still run.'), T('灯亮了，{a}没有逃。第一句台词又轻又稳。', 'The lamp came on, and {a} did not run. The first line was quiet and quite steady.'))],
    end: T('{a}演的是一块石头，只有一句台词。掌声响了三轮。', '{a} played a stone with a single line. The applause went round three times.') },
  { id: 'broom', name: T('会自己扫地的扫帚', 'A broom that sweeps by itself'), title: T('小镇发明家', 'Town Inventor'), ages: some, traits: ['curious', 'stubborn', 'slow'], jobs: ['smithy', 'sawmill', 'mill', 'clock', 'boatyard'], stage: 1,
    say: T('{a}不想扫地，所以花了一个月研究怎么不扫地。', '{a} does not like sweeping and has spent a month working out how not to.'), steps: [
      at(['spark'], 'home', [8, 18], 'mend', T('扫帚做好了，可是它只肯往回走。', 'The broom is finished, but it will only go backwards.'), T('{a}把它掉了个头。问题解决了。', '{a} turned it round. Problem solved.')),
      at(['breeze'], ['kite', 'play', 'view'], [8, 18], 'cheer', T('扫帚要一阵风才学得会自己走。', 'The broom needs a wind to learn how to go by itself.'), T('扫帚跑过整片草地，{a}在后面追了半天。', 'The broom ran across the whole meadow with {a} chasing after it.')),
      at(['thread'], ['well', 'bench'], [9, 19], 'chat', T('想先借给{b}用用看。{b}怕它，因为它会敲门。', 'I would like to lend it to {b} first. {b} is afraid of it, because it knocks.'), T('{b}给扫帚做了一顶小帽子，它们成了朋友。', '{b} made the broom a little hat, and now they are friends.'))],
    end: T('现在扫帚每天清早扫一遍广场，扫完自己靠在墙边休息。', 'The broom sweeps the square every morning now and then leans on a wall for a rest.') },
  { id: 'diver', name: T('潜进云海', 'Into the sea of clouds'), title: T('潜过云海的人', 'Diver of the Cloud Sea'), ages: ['grown'], traits: ['curious', 'stubborn', 'dreamer'], stage: 5,
    say: T('{a}盯着云海看了很久，说：下面一定有东西。', '{a} looked at the sea of clouds for a long time and said: there has to be something down there.'), steps: [
      at(['spark'], ['fish', 'view'], [9, 18], 'mend', T('潜水帽做好了，漏云。', 'The diving helmet is ready. It leaks cloud.'), T('{a}用果酱罐的盖子补上了洞，还带一点草莓味。', '{a} mended it with the lid of a jam jar. It smells faintly of strawberries.')),
      at(['thread'], ['fish', 'view'], [9, 18], 'chat', T('下去要有人在上面拉绳子。想托给{b}。', 'Somebody has to hold the rope. I would like it to be {b}.'), T('{b}把绳子在腰上绕了三圈，说：多久都行。', '{b} wound the rope three times round and said: take as long as you like.')),
      at(['breeze', 'lamp'], ['fish', 'view'], [17, 21], 'explore', T('要一阵风把云拨开，再要一盏灯照着往下的路。', 'I need a wind to part the clouds and a lamp for the way down.'), T('{a}下去了很久。绳子动了三下：一切都好。', '{a} was down there for a long while. The rope moved three times: all is well.'))],
    end: T('{a}带回来一只贝壳，贴着耳朵能听见雨声。', '{a} came back with a shell. Hold it to your ear and you can hear rain.') },
  { id: 'letters', name: T('给每个人一封信', 'A letter for everybody'), title: T('写信的人', 'The Letter Writer'), ages: some, traits: ['warm', 'shy', 'dreamer'], jobs: ['post', 'school', 'library'], stage: 1,
    say: T('{a}列了一张名单，要给镇上每个人写一封信。', '{a} has made a list and is going to write a letter to everybody in town.'), steps: [
      at(['spark'], 'home', [8, 19], 'read', T('写到第十封，“你好”已经写腻了。', 'By the tenth letter I am tired of writing "hello".'), T('{a}换了个开头：今天看见你的窗亮着。', '{a} found another way to begin: I saw the light in your window today.')),
      at(['lamp'], ['bench', 'view'], [18, 22], 'read', T('还差五封，天黑了，写错了三个名字。', 'Five to go. It has got dark, and I have misspelled three names.'), T('有了灯，{a}把五封都写完了，每个名字都写得很大。', 'With the lamp, {a} finished all five and wrote each name very large.')),
      at(['breeze'], 'court', [9, 18], 'cheer', T('信都写好了，想让它们一起飞出去。', 'The letters are done. I would like them all to fly out at once.'), T('一阵风，满天都是信。每一封都落在了对的窗台上。', 'One gust, and the sky was full of letters. Every one landed on the right windowsill.'))],
    end: T('那天晚上，全镇都在回信。{a}的信箱第二天就关不上了。', 'That night the whole town was writing back. By morning {a}\'s letterbox would no longer shut.') },
  { id: 'treetalk', name: T('和树说话', 'Talking with trees'), title: T('听得懂树的人', 'Who Understands Trees'), ages: ['old', 'grown'], traits: ['slow', 'dreamer', 'shy'], jobs: ['wood', 'healtree', 'orchard'], stage: 1,
    say: T('{a}说，活到现在，该学会听树说话了。', '{a} says it is high time to learn what the trees are saying.'), steps: [
      at(['breeze'], ['tree', 'forest'], [8, 18], 'view', T('树好像说了什么，可是没有风，听不清。', 'The tree said something, I think, but without a wind I could not make it out.'), T('叶子响了一阵。{a}点点头，说：原来是这样。', 'The leaves rustled for a while. {a} nodded and said: so that is how it is.')),
      at(['rain'], ['tree', 'forest'], [8, 18], 'rest', T('树今天嗓子哑，要喝口水。', 'The tree is hoarse today and needs a drink.'), T('雨过以后，树讲了一个很长的故事。{a}听睡着了两次。', 'After the rain the tree told a very long story. {a} fell asleep twice.')),
      at(['lamp'], ['tree', 'view'], [18, 22], 'view', T('树说，有些话要到晚上才说。', 'The tree says that some things are only for the evening.'), T('灯下，{a}和树都没有出声，坐到了很晚。', 'Under the lamp neither {a} nor the tree said a word, and they sat there until late.'))],
    end: T('有人问{a}，树到底说了什么。{a}说：它问你最近好不好。', 'Somebody asked {a} what the tree had said. "It wanted to know how you have been," said {a}.') },
  { id: 'skydye', name: T('天空的颜色', 'The colour of the sky'), title: T('天空的染匠', 'Dyer of the Sky'), ages: some, jobs: ['loom', 'lanterns', 'kiln', 'glass'], stage: 2,
    say: T('{a}想调出天空的颜色，手已经蓝了一个星期。', '{a} is trying to mix the colour of the sky and has had blue hands for a week.'), steps: [
      at(['sun'], 'work', [8, 15], 'pot', T('早上的蓝调好了，一到中午就不像了。', 'I had this morning\'s blue exactly, and by noon it was wrong.'), T('{a}在太阳底下调了七遍，把第七遍装进了瓶子。', '{a} mixed it seven times in the sun and bottled the seventh.')),
      at(['bloom', 'rain'], ['garden', 'main', 'view'], [8, 17], 'pick', T('还差雨后那种蓝。要有雨，也要有花。', 'I am still missing the blue that comes after rain. It takes rain, and it takes flowers.'), T('{a}采了一把沾着雨的花，说找到了。', '{a} picked a handful of rainy flowers and said: here it is.')),
      at(['spark'], 'work', [8, 16], 'cheer', T('颜色都齐了，却不知道该染什么。', 'I have all the colours now and no idea what to dye.'), T('{a}说：染一面旗吧，挂起来，天就多了一块。', '{a} decided on a flag. Hang it up, and there will be one more piece of sky.'))],
    end: T('旗子挂起来，谁也找不到它。{a}说，那就是染对了。', 'They hung up the flag, and nobody could find it. {a} says that is how you know it is right.') },
  { id: 'tower', name: T('比自己高的塔', 'A tower taller than me'), title: T('倔强的塔匠', 'Stubborn Tower Builder'), ages: any, traits: ['stubborn', 'slow', 'curious'], jobs: ['mason', 'build'], stage: 1,
    say: T('{a}开始用小石头搭一座塔，说要比自己高。', '{a} has begun to pile up small stones and says the tower will be taller than its builder.'), steps: [
      at(['breeze'], ['view', 'kite'], [8, 17], 'build', T('塔到膝盖高了。想试试它怕不怕风。', 'It is up to my knees. I would like to know if it minds the wind.'), T('风来了，塔晃了晃，站住了。{a}没站住。', 'The wind came. The tower wobbled and stood. {a} did not.')),
      at(['spark'], ['view', 'kite', 'play'], [8, 18], 'build', T('塔到肩膀高，就怎么也放不稳了。', 'At shoulder height nothing will stay on top any more.'), T('{a}发现，缺的不是大石头，是一颗很小的。', '{a} found that what it needed was not a big stone but a very small one.')),
      at(['thread'], ['view', 'well', 'play'], [9, 18], 'chat', T('最后一块要放在头顶上面，够不着。想请{b}帮忙。', 'The last stone goes higher than I can reach. I would like {b} to help.'), T('{a}骑在{b}肩上放好了那一块。塔比两个人都高。', 'Sitting on {b}\'s shoulders, {a} put the last stone in place. The tower is taller than both of them.'))],
    end: T('塔还站着。鸟把它当成路标，{a}每天去跟它比一次高。', 'The tower still stands. The birds steer by it, and {a} goes to measure up against it every day.') },
  { id: 'tune', name: T('一首自己的曲子', 'A tune of my own'), title: T('小镇作曲家', 'Town Composer'), ages: some, traits: ['dreamer', 'shy'], jobs: ['music', 'stage', 'theatre'], stage: 2,
    say: T('{a}走路的脚步声里，好像藏着一首曲子。', 'There seems to be a tune hidden in the way {a} walks.'), steps: [
      at(['breeze'], ['view', 'forest', 'tree'], [8, 18], 'act', T('曲子开头像风，可今天没有风可以抄。', 'The beginning goes like the wind, and today there is none to copy from.'), T('{a}把风记在了五条线上，它坐得很乖。', '{a} wrote the wind down on five lines, and it sat there quite nicely.')),
      at(['song'], ['bench', 'view', 'main'], [9, 19], 'act', T('中间一段怎么都接不上，像楼梯少了一级。', 'The middle will not join up. It is like stairs with one step missing.'), T('听完歌，{a}找到了那一级，踩上去是个高音。', 'After the song {a} found the missing step. It turned out to be a high note.')),
      at(['thread', 'song'], 'court', [10, 20], 'dance', T('曲子写完了，想让{b}第一个听。', 'The tune is finished, and I want {b} to be the first to hear it.'), T('{b}听完没说话，只是又要了一遍。', '{b} said nothing at the end, only asked to hear it again.'))],
    end: T('现在全镇走路都是这个调子。{a}假装没有注意到。', 'The whole town walks to that tune now. {a} pretends not to notice.') },
  { id: 'nightclass', name: T('一堂夜课', 'A night class'), title: T('夜课老师', 'Teacher of the Night Class'), ages: some, jobs: ['school', 'library', 'academy', 'museum'], traits: ['warm', 'curious'], stage: 1,
    say: T('{a}想给白天没空的人开一堂夜课。', '{a} wants to hold a class at night for everybody who is busy by day.'), steps: [
      at(['spark'], 'home', [9, 19], 'read', T('第一课讲什么好？总不能讲“为什么要睡觉”。', 'What should the first lesson be? It can hardly be why people need sleep.'), T('{a}决定第一课讲：夜里都有谁醒着。', '{a} decided on this: who is awake at night.')),
      at(['lamp'], ['view', 'tree', 'main'], [18, 21], 'teach', T('学生来了二十个，黑板却看不见。', 'Twenty pupils came, and nobody can see the blackboard.'), T('有了灯，{a}讲了猫头鹰、烤面包的人和月亮。', 'With the lamp lit, {a} taught them about owls, bakers and the moon.')),
      at(['thread'], ['well', 'bench'], [9, 19], 'chat', T('有个学生比我懂得多，就是{b}。想请{b}来讲一课。', 'One of my pupils knows more than I do. It is {b}, and I would like {b} to teach a lesson.'), T('{b}讲了怎么认出要下雨的味道。{a}坐在第一排记笔记。', '{b} taught them how to smell rain coming. {a} sat in the front row and took notes.'))],
    end: T('夜课现在谁都来讲。上星期是{a}讲打瞌睡，听课的都学会了。', 'Everybody takes a turn at the night class now. Last week {a} spoke about dozing off, and the whole class got the hang of it.') },
  { id: 'holiday', name: T('发明一个节日', 'A new holiday'), title: T('节日发明家', 'Inventor of a Holiday'), ages: any, traits: ['warm', 'dreamer', 'hungry'], stage: 3,
    say: T('{a}数了数日历，说节日不够用。', '{a} counted the days in the calendar and says there are not enough holidays.'), steps: [
      at(['spark'], ['play', 'garden', 'well'], [9, 18], 'cheer', T('新节日要庆祝什么？重要的事都被庆祝过了。', 'What should it be for? Everything important has been celebrated already.'), T('{a}说：那就庆祝不重要的事。', '{a} said: then let us celebrate what is not important.')),
      at(['bloom'], 'court', [8, 17], 'cheer', T('节日总得有点颜色。', 'A holiday needs some colour.'), T('花开了一地，{a}宣布这是节日的地毯。', 'Flowers came up everywhere, and {a} declared them the holiday carpet.')),
      at(['song', 'sun'], 'court', [9, 16], 'dance', T('节日要开始了，就差一首歌和一个好天。', 'The holiday is about to begin. It only wants a song and good weather.'), T('大家庆祝了找到的袜子、煮得刚好的蛋，和没有下雨。', 'They celebrated a sock that was found, an egg boiled just right, and the fact that it was not raining.'))],
    end: T('“小事节”从此每年都过。日期由{a}决定，每次都忘了通知大家。', 'The Day of Small Things is held every year now. {a} picks the date and always forgets to tell anybody.') },
  { id: 'catnames', name: T('猫的名字', 'Names for the cats'), title: T('猫的代言人', 'Spokesperson for the Cats'), ages: ['kid'], stage: 1,
    say: T('{a}说镇上的猫都没有正式的名字，这不公平。', '{a} says that none of the cats in town has a proper name, and that this is not fair.'), steps: [
      at(['sun'], ['play', 'garden', 'well'], [8, 16], 'cheer', T('猫都躲在屋顶上，叫它们也不下来。', 'The cats are all up on the roofs and will not come when I call.'), T('太阳照在草地上，猫一只接一只下来，躺成了一排。', 'The sun fell on the grass, and one by one the cats came down and lay in a row.')),
      at(['spark'], ['play', 'garden'], [9, 18], 'cheer', T('名字想到第九个，全是“小花”。', 'I am on my ninth name, and all of them are Patches.'), T('{a}决定让猫自己选。有一只选了“星期三”。', '{a} let the cats choose for themselves. One of them picked Wednesday.')),
      at(['thread'], ['well', 'play', 'bench'], [9, 18], 'chat', T('最老的那只猫只听{b}的话。', 'The oldest cat listens to nobody but {b}.'), T('{b}在猫耳边说了句悄悄话，猫点了头。', '{b} whispered something into the cat\'s ear, and the cat nodded.'))],
    end: T('镇上的猫都有了名字。叫谁谁也不来，不过它们都知道是在叫自己。', 'Every cat in town has a name now. None of them comes when called, but they all know who is meant.') },
]
export const dreamById = new Map(DREAMS.map(d => [d.id, d]))
