// Levels 46 to 55, the meteor kin: The Hill Wakes. The gate has stopped humming, Old Mountain cannot sleep, and Sprout, for whom a
// thousand years are “just now”, goes round and asks everybody to be a little quieter. On the way it learns what a night shift is, finds
// the rhythm of the doorbell, a name in a dream, and that five sounds from five homes keep the same time.
import { t } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const shanya = by('shanya'), laoshan = by('laoshan'), xiaohui = by('xiaohui'), lingqi = by('lingqi'), xianzhao = by('xianzhao'), cendeng = by('cendeng'), crew = by('crew')

export const METEOR: readonly Script[] = [
  {
    n: 46,
    about: t('老山翻了个身，压扁了刀螳的窝。山芽去道歉，刀螳来算账。', 'Old Mountain rolled over onto a nest of mantises. Sprout comes to apologise, the mantises come to settle up.'),
    brief: [
      laoshan('……静。', '... Quiet.', 'worried', 'own'),
      shanya('嗡嗡声停了，它就醒了。翻了个身，底下咔嚓一声。', 'The humming stopped, so it woke up. It turned over, and something underneath went crunch.', 'worried', 'own'),
      xiaohui('咔嚓的是我们家！刀螳姐姐们气得全乱了拍子！', 'That crunch was our house! My mantis sisters are so cross they’ve lost the beat!', 'worried', 'foe'),
      shanya('对不起。它上次翻身是刚才，那时候底下还没有你们。', 'Sorry. The last time it turned over was just now, and there was nobody underneath.', 'worried'),
      xiaohui('卵一夜没睡，我一夜没睡，守门的也没睡。人家那叫夜班！', 'The eggs are up, I’m up, and so are the people at the gate. With them it’s called a night shift!', 'amused'),
      shanya('夜班是什么？能靠着睡吗？', 'What’s a night shift? Can you lean on it?', 'calm'),
      shanya('刀螳会跳过前排。岩盾者站稳，熔心僧喷火，先让他们的核心静一静。', 'The mantises will leap over us. Slab bearers, stand firm. Ember monks, breathe fire. Then we hush their core.', 'calm', 'front'),
    ],
    calls: [
      { id: 'leap', when: { on: 'skill', unit: 'mantis', side: 1 }, lines: [shanya('跳得真高。刚才它们还只会爬。', 'How high they jump! Just now they could only crawl.', 'amused')] },
      { id: 'wash', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [shanya('下雨了。老山说，像洗脸。', 'It’s raining. Old Mountain says it’s like having its face washed.', 'calm')] },
      { id: 'pieces', when: { on: 'came', unit: 'shard', side: 0 }, lines: [shanya('碎了一个，蹦出一窝小的。都是他，都没睡醒。', 'One broke, and out came a handful of little ones. They’re all him, and all half asleep.', 'amused')] },
      { id: 'newnest', when: { on: 'gift', side: 1 }, lines: [xiaohui('新的一窝！他们没见过老房子，所以不生气。', 'A new nest! They never saw the old house, so they aren’t even cross.', 'glad')] },
      { id: 'crunch', when: { on: 'razed', side: 1 }, lines: [shanya('又咔嚓一声。……这回它没翻身，是我们。', 'Another crunch. ... It wasn’t the hill this time. It was us.', 'worried')] },
    ],
    lost: {
      core: [xiaohui('谁叫你们压我家！……咦，你头掉了。这个是头吧？', 'That’s for our house! ... Oh, your head’s come off. That is your head, isn’t it?', 'worried'), shanya('那是鼻子。', 'That’s the nose.', 'calm'),
        shanya('他们是从头顶跳过来的。下回岩盾者要站密一点。', 'They jumped right over us. Next time the slab bearers should stand closer together.', 'calm')],
      any: [shanya('歇一会儿再来道歉。道歉要赶早，一百年以内。', 'Let’s rest and apologise later. One should be quick about it. Within a hundred years.', 'calm')],
    },
    won: [
      { heard: 'crunch', lines: [
        shanya('第二声是我们弄的。窝赔你们，石头的，没人睡过。', 'The second crunch was our doing. Here’s a new nest. It’s stone, and nobody’s slept in it.', 'worried'),
        xiaohui('石头怎么睡……咦，暖的！', 'You can’t sleep on st... Oh! It’s warm!', 'glad'),
        shanya('你说的夜班，是谁在上？', 'That night shift of yours. Who does it?', 'calm'),
        xiaohui('守门的呀。站了一整夜，也没人来换。', 'The keepers. They’ve been standing there all night, and nobody’s come to take over.', 'worried'),
      ] },
      { lines: [
        shanya('给你们搬了块平石头，老山焐热的。', 'I’ve brought you a nice flat stone. Old Mountain’s warmed it for you.', 'warm'),
        xiaohui('……这条缝，正好卡住卵。那，算你们道过歉了！', '... This crack just fits an egg. All right, that counts as sorry!', 'glad'),
        shanya('夜班的事，再讲讲。有人不睡觉，专门等着？', 'Tell me more about this night shift. Somebody stays awake just to wait?', 'calm'),
        xiaohui('等人来换。可是一直没人来。', 'To wait for whoever comes next. Only, nobody came.', 'worried'),
      ] },
    ],
    page: { item: t('一片压扁的虫窝，捡起来还能立住', 'A piece of flattened nest. It still stands up by itself'), note: t('听说门口有人夜里不睡，在等人来换。等了多久？应该是刚才开始的。', 'They say somebody at the gate stays up at night, waiting to be relieved. For how long? Since just now, I suppose.') },
  },
  {
    n: 47,
    about: t('暗械照着旧图纸拆地基。地基说了一声哎哟。', 'The machines are removing the foundation, just as the old plan says. The foundation says ouch.'),
    brief: [
      lingqi('图纸第九页：旧地基，拆除。锯轮已就位。', 'Plan, page nine: old foundation, to be removed. Saw wheels in position.', 'calm', 'foe'),
      shanya('那是我爷爷。', 'That’s my grandfather.', 'grave', 'own'),
      lingqi('图纸没有标注「爷爷」。', 'There is no “grandfather” marked on the plan.', 'calm'),
      shanya('那你标一个。', 'Then mark one.', 'calm'),
      lingqi('标注需要审批。审批需要五十年。', 'Corrections need approval. Approval takes fifty years.', 'calm'),
      shanya('行，挺快的。可是锯子得先停。', 'Fine, that’s quick. But the saws have to stop first.', 'calm'),
      shanya('岩盾者去挡锯子，别退。把他们的核心按停，锯子就都停了。', 'Slab bearers, stop those saws, and don’t give way. Once their core’s switched off, they’ll all stop.', 'calm', 'front'),
    ],
    calls: [
      { id: 'heart', when: { on: 'raised', side: 0, id: 'core' }, lines: [shanya('挖核心的时候，底下咚了一声。', 'There was a thump when we dug out the core.', 'calm'), shanya('那是爷爷的心跳。一分钟一次。', 'That’s Grandfather’s heart. Once a minute.', 'warm')] },
      { id: 'blunt', when: { on: 'fell', side: 1, unit: 'saw', n: 5 }, lines: [shanya('第五个锯子卷了边。爷爷皮厚。', 'That’s the fifth saw gone blunt. Grandfather has thick skin.', 'amused')] },
      { id: 'numb', when: { on: 'came', unit: 'volcano', side: 0 }, lines: [shanya('火山兽出门了。它说坐久了，脚麻。', 'The volcano beast is up. It says its feet had gone to sleep.', 'amused')] },
      { id: 'grown', when: { on: 'cast', side: 1, id: 'shadowdrop' }, lines: [shanya('从哪儿冒出来的？我们管这个叫「长出来」。', 'Where did those come from? When stones do that, we call it growing.', 'worried')] },
      { id: 'line', when: { on: 'front', beyond: .6 }, lines: [shanya('看见他们的图纸了。爷爷画在上面，是一条直线。', 'I can see their plan from here. They’ve drawn Grandfather as a straight line.', 'worried')] },
      { id: 'backwards', when: { on: 'razed', side: 1 }, lines: [lingqi('厂房被毁。施工进度：倒退。', 'Workshop destroyed. Progress of the work: backwards.', 'worried')] },
    ],
    lost: {
      core: [shanya('爷爷说，锯得挺齐的，就是有点凉。', 'Grandfather says it’s a clean cut. A little draughty, though.', 'worried'), lingqi('作业暂停。被锯物会说话，手册没有这一章。', 'Work suspended. The object talks. The manual has no chapter on that.', 'worried'),
        shanya('下回多叫几个岩盾者。锯子怕硬的。', 'Next time let’s call more slab bearers. Saws hate anything hard.', 'calm')],
      any: [shanya('先回去吧。爷爷不急，它从来没急过。', 'Let’s go home for now. Grandfather’s in no hurry. He never has been.', 'calm')],
    },
    won: [
      { heard: 'heart', lines: [
        lingqi('锯轮停机。地基读数：每分钟一次，稳定。', 'Saws stopped. Reading from the foundation: once a minute, steady.', 'worried'),
        lingqi('图纸第九页，已标注：爷爷。', 'Plan, page nine, now reads: grandfather.', 'warm'),
        shanya('审批呢？', 'What about the approval?', 'amused'),
        lingqi('五十年后补。', 'To follow in fifty years.', 'calm'),
      ] },
      { lines: [
        lingqi('锯轮停机。停机后仍有震动：每分钟一次。', 'Saws stopped. There is still a vibration: once a minute.', 'worried'),
        shanya('那是脉搏。把手放上来。', 'That’s a pulse. Put your hand on it.', 'warm'),
        lingqi('……图纸有误。地基是活的。', '... The plan is wrong. The foundation is alive.', 'worried'),
      ] },
    ],
    page: { item: t('旧图纸第九页，地基旁边写着「爷爷」', 'Page nine of the old plan, with “grandfather” written next to the foundation'),
      note: t('星门原来建在山背上。难怪它一停，我们先醒。一直住在一起，没打过招呼。', 'So the gate was built on a hill’s back. No wonder we were the first to wake. All this time we’ve lived together and never said hello.') },
  },
  {
    n: 48,
    about: t('虫群隔着冰谷吐酸，山芽身上多了一排坑。这排坑，敲起来有点耳熟。', 'The swarm spits acid across the ice, and Sprout has a new row of pits. Tap them, and they sound familiar.'),
    brief: [
      shanya('又一个坑。这个在眉毛上。', 'Another pit. This one’s in my eyebrow.', 'worried', 'own'),
      xiaohui('酸囊虫姐姐在试音！冰谷敲起来特别响！', 'The bloaters are rehearsing! The ice has such a wonderful sound!', 'glad', 'foe'),
      shanya('我们想说句话。可一张嘴，坑就在嘴里。', 'We’d like a word. But whenever I open my mouth, there’s a pit in it.', 'worried'),
      xiaohui('那就别张嘴，听！……哎，又唱错了。', 'Then keep it shut and listen! ... Oh, they’ve got it wrong again.', 'amused'),
      shanya('酸囊虫躲在后排，走着去，到了全身是洞。彗星骑手能从上面过。', 'The bloaters sit at the back. Walk there, and you arrive full of holes. The comet riders can fly over.', 'calm', 'front'),
      shanya('他们的核心在谷那头。敲开它，请他们小点雨。', 'Their core is across the valley. Crack it open, and ask them for a little less rain.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'drip', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [shanya('滴，滴答。……这雨怎么有点耳熟？', 'Drip, drip-drop. ... Why do I know this rain?', 'calm')] },
      { id: 'pits', when: { on: 'captured', side: 0, site: 'ore' }, lines: [shanya('矿脉边的冰上全是坑。一个，隔一下，两个。', 'The ice by the vein is full of pits. One, a gap, then two.', 'calm')] },
      { id: 'messenger', when: { on: 'came', unit: 'comet', side: 0 }, lines: [shanya('彗星骑手去送信了。顺便带点火。', 'The comet riders have left with a message. And a little fire.', 'amused')] },
      { id: 'bass', when: { on: 'fell', side: 1, unit: 'bloater', n: 5 }, lines: [xiaohui('第五个低音没了！合唱只剩高音了！', 'That’s the fifth bass gone! There’s nobody left but sopranos!', 'worried')] },
      { id: 'hum', when: { on: 'front', beyond: .7 }, lines: [shanya('听得见他们的后排了。原来酸囊虫一边吐，一边哼。', 'We can hear their back row now. They hum while they spit.', 'amused')] },
      { id: 'hall', when: { on: 'razed', side: 1 }, lines: [xiaohui('练歌房塌了！……正好，今天谁都没唱准。', 'There goes the rehearsal room! ... Just as well. Nobody was in tune today.', 'worried')] },
    ],
    lost: {
      core: [shanya('……我现在是个筛子。', '... I’m a sieve now.', 'worried'), xiaohui('好听！风一吹，你就有调子！', 'You sound lovely! There’s a tune in you when the wind blows!', 'glad'),
        shanya('后排的酸囊虫一直没人管。下回彗星骑手早点出门。', 'Nobody saw to the bloaters in the back. Next time the comet riders should leave earlier.', 'calm')],
      any: [shanya('雨太大，话没说完。先记着，说到「你好」。', 'Too much rain, and we never finished. Let’s remember where we stopped. We’d got as far as “hello”.', 'calm')],
    },
    won: [
      { heard: 'pits', lines: [
        shanya('一个坑，隔一下，两个坑。你敲敲看。', 'One pit, a gap, two pits. Go on, tap them.', 'calm'),
        xiaohui('咚、咚咚。……这是门铃！大门口那个，哑了好久的！', 'Knock, knock-knock. ... That’s the doorbell! The one at the big gate that hasn’t worked for ages!', 'glad'),
        shanya('酸雨会按门铃？', 'Does acid rain ring doorbells?', 'calm'),
        xiaohui('冰记着呢。酸只是把它挖出来了。', 'The ice remembered it. The acid only dug it out.', 'warm'),
      ] },
      { lines: [
        shanya('先别走，帮我听听。冰上这排坑，我敲给你听。', 'Don’t go yet. Listen to this. I’ll tap the pits in the ice for you.', 'calm'),
        xiaohui('咚、咚咚。……等等！这是大门的门铃！', 'Knock, knock-knock. ... Wait! That’s the bell of the big gate!', 'glad'),
        shanya('难怪耳熟。刚才还有人按过。', 'I knew I’d heard it. Somebody rang it just now.', 'warm'),
      ] },
    ],
    page: { item: t('一块冰，上面三个小坑：一个，隔一下，两个', 'A piece of ice with three small pits: one, a gap, two'), note: t('敲起来是大门的门铃。门铃响了，就该有人来开门，或者有人来换班。', 'Tap it, and it’s the doorbell of the gate. When that rings, somebody opens the door. Or somebody comes to take over.') },
  },
  {
    n: 49,
    about: t('小星门充能的嗡嗡声，哄得老山直点头。还差五分钟，光辉族找上门来了。', 'The hum of a small gate makes Old Mountain nod. It takes five more minutes, and now the Radiants are at the door.'),
    brief: [
      shanya('嘘。它闭上一只眼了。', 'Hush. It’s closed one eye.', 'warm', 'own'),
      xianzhao('打扰了。这座门用的灯芯，是我们的。', 'Forgive the intrusion. The wick in that gate belongs to us.', 'calm', 'foe'),
      shanya('小点声。刚才还两只都睁着呢。', 'Not so loud. Just now they were both still open.', 'worried'),
      xianzhao('（压低声音）那我再说一遍。那根灯芯，是我们的。', '(in a whisper) Then let me say it again. That wick is ours.', 'calm'),
      shanya('门要哼五分钟，它才睡得着。在那以前，核心得好好的。', 'The gate has to hum for five minutes before it can sleep. Until then our core has to last.', 'calm', 'own'),
      shanya('棱镜的光在人堆里会拐弯，滚石早点滚过去。轻点滚。', 'A prism’s ray turns corners in a crowd. Boulders, get over there early. Roll quietly.', 'calm', 'front'),
    ],
    calls: [
      { id: 'eyelid', when: { on: 'cast', side: 1, id: 'sunstorm' }, lines: [shanya('好亮！……它翻了翻眼皮，又合上了。', 'So bright! ... It lifted an eyelid. It’s closed again.', 'worried')] },
      { id: 'barefoot', when: { on: 'skill', unit: 'dancer', side: 1 }, lines: [xianzhao('剑舞者已经脱了鞋。', 'Our dancers have taken off their shoes.', 'calm')] },
      { id: 'nod', when: { on: 'charge', at: .25 }, lines: [shanya('三段灯了。它一点头，山上就掉小石子。', 'Three lights. Whenever it nods, pebbles come down.', 'warm')] },
      { id: 'glass', when: { on: 'fell', side: 1, unit: 'prism', n: 5 }, lines: [xianzhao('第五辆棱镜辇了。碎片请别踩，会响。', 'That is the fifth chariot. Mind the glass, please. It crunches.', 'worried')] },
      { id: 'name', when: { on: 'charge', at: .5 }, must: true, lines: [laoshan('……岑。', '... Cen.', 'warm'), shanya('它在梦里叫一个名字。不是我。', 'It’s calling a name in its sleep. It isn’t mine.', 'worried')] },
      { id: 'pillow', when: { on: 'charge', at: .75 }, lines: [shanya('九段灯。它往左边靠了靠，那边平时没人。', 'Nine lights. It’s leaning to the left. There’s never anybody there.', 'worried')] },
    ],
    lost: {
      core: [xianzhao('抱歉。核心碎的时候，响了一点。', 'I am so sorry. The core made rather a noise when it broke.', 'worried'), shanya('……两只眼都睁开了。得从头哄。', '... Both eyes open. We’ll have to start all over again.', 'worried'),
        shanya('唤岩师能把棱镜辇架起来。下回早点叫醒他们。', 'Stone callers can hang those chariots up in the air. Next time I’ll wake them sooner.', 'calm')],
      any: [shanya('没睡成。不过它说，打个盹也算。', 'No sleep this time. But it says a nap counts as well.', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        shanya('十二段灯，全亮了。两只眼，全闭了。', 'Twelve lights, all on. Two eyes, both closed.', 'glad'),
        xianzhao('……灯芯请留着用。我们从后门走。', '... Do keep the wick. We shall leave by the back door.', 'warm'),
        shanya('它又叫了一声「岑」。岑是谁？', 'There it goes again: “Cen”. Who’s Cen?', 'worried'),
      ] },
      { lines: [
        shanya('他们踮着脚走的，还把门带上了。', 'They tiptoed off and closed the door behind them.', 'warm'),
        laoshan('……岑啊。', '... Cen, mm.', 'warm'),
        shanya('它说梦话呢。「岑」是小小的、陡陡的山。也可能是个人。', 'It’s talking in its sleep. A “cen” is a small, steep hill. It could also be a person.', 'calm'),
      ] },
    ],
    page: { item: t('一粒小石子，老山点头的时候掉下来的', 'A pebble that came down when Old Mountain nodded'), note: t('它在梦里叫「岑」。小小的，陡陡的，是在说我吗？可它叫我，从来不用名字。', 'In its sleep it says “Cen”. Small and steep. Does it mean me? But it has never called me by a name.') },
  },
  {
    n: 50,
    about: t('隔壁山的亲戚也没睡好，见谁都扔石头。扔过来的，也是亲戚。', 'The family from the next hill hasn’t slept either and throws stones at everybody. The stones are family, too.'),
    brief: [
      crew('谁在那边喊？喊什么喊！', 'Who’s shouting over there? Stop shouting!', 'worried', 'foe'),
      shanya('没喊。是你们先喊的。', 'We’re not. You started it.', 'calm', 'own'),
      crew('我们喊的是「谁在那边喊」！', 'All we shouted was “who’s shouting”!', 'worried'),
      shanya('……这是回声。两座山面对面，一句话能吵到明年。', '... It’s the echo. With two hills face to face, one word can keep a quarrel going until next year.', 'amused', 'field'),
      shanya('他们的石头会蹦，打中一个，再蹦向下一个。岩盾者站前面。', 'Their stones bounce. They hit one of us and hop on to the next. Slab bearers to the front.', 'calm', 'front'),
      shanya('让那边的核心静下来。只剩一座山出声，就听得清是谁在喊了。', 'Quieten the core over there. With only one hill making noise, we’ll hear who’s really shouting.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'auntie', when: { on: 'fell', side: 1, unit: 'slinger', n: 5 }, lines: [shanya('别扔了，这是二姑！……接住了。', 'Stop throwing, that’s Auntie! ... Got her.', 'worried')] },
      { id: 'nextdoor', when: { on: 'cast', side: 1, id: 'meteorrain' }, lines: [shanya('天上掉石头了。看着眼熟，是隔壁那批。', 'It’s raining stones. I know those. They’re from next door.', 'amused')] },
      { id: 'climb', when: { on: 'brink', side: 0 }, lines: [shanya('掉下去一个。不急，过几百年就爬上来了。', 'One’s gone over the edge. No hurry. He’ll climb back up in a few hundred years.', 'calm')] },
      { id: 'hands', when: { on: 'came', unit: 'merc', side: 0 }, lines: [shanya('雇来的人问打哪边。我说，石头那边。', 'The hired hands want to know which side to fight. The stones, I said.', 'amused')] },
      { id: 'three', when: { on: 'scan' }, lines: [shanya('观星台听了一圈：三声回声。', 'The stargazer has listened all round: three echoes.', 'worried'), shanya('可是山只有两座。', 'But there are only two hills.', 'worried')] },
      { id: 'playing', when: { on: 'razed', side: 1, id: 'cradle' }, lines: [crew('摇篮塌了！……没事，里面的早出去玩了。', 'The cradle’s down! ... It’s all right, they were out playing.', 'worried')] },
    ],
    lost: {
      core: [crew('哎哟，扔重了。谁的胳膊在我这儿？', 'Oh dear, that was a hard one. Whose arm is this?', 'worried'), shanya('我的。先放你那儿，明年来拿。', 'Mine. Keep it for now. I’ll pick it up next year.', 'amused'),
        shanya('他们人多，石头又会蹦。下回让滚石先滚过去。', 'There are a lot of them, and those stones bounce. Next time the boulders should go first.', 'calm')],
      any: [shanya('今天没吵出结果。回声还在吵。', 'Nobody won that quarrel. The echo’s still at it.', 'calm')],
    },
    won: [
      { heard: 'three', lines: [
        crew('不扔了不扔了，胳膊酸。', 'All right, no more throwing. My arm’s sore.', 'calm'),
        shanya('嘘。现在只有一座山在响，回声怎么还有两个？', 'Hush. Only one hill is making noise now. So why are there still two echoes?', 'worried'),
        crew('……那一个，是从门后面来的。', '... The other one’s coming from behind the gate.', 'worried'),
      ] },
      { lines: [
        crew('扔完了。我们那座山的石头，全在你们这儿了。', 'That was the last one. All the stones of our hill are over here now.', 'calm'),
        shanya('等等。谁在敲？', 'Wait. Who’s knocking?', 'worried'),
        crew('不是我们。', 'Not us.', 'calm'),
        shanya('也不是我们。……是门后面。', 'Not us either. ... It’s behind the gate.', 'worried'),
      ] },
    ],
    page: { item: t('隔壁扔来的一块石头，背面刻着三道波纹', 'A stone from next door with three ripples scratched on the back'), note: t('两座山，三声回声。多的那声在门后面，敲得很有礼貌，敲完还等一等。', 'Two hills, three echoes. The extra one is behind the gate. It knocks politely, and then it waits.') },
  },
  {
    n: 51,
    about: t('守门人开着战车进山，要切石头修门。被切的石头有话要说。', 'The keepers drive into the hills to cut stone for the gate. The stone has something to say about it.'),
    brief: [
      cendeng('我们要十二块方石，修门用。其他石头，麻烦让一让。', 'We need twelve square stones to mend the gate. Would the other stones please step aside.', 'calm', 'foe'),
      shanya('方的？我们家没有方的。', 'Square? There’s nobody square in our family.', 'calm', 'own'),
      cendeng('可以切。', 'We can cut them.', 'calm'),
      shanya('你先切一个你自己看看。', 'You first.', 'grave'),
      cendeng('……没人告诉过我，石头会说话。', '... Nobody told me that stones could talk.', 'worried'),
      shanya('星尘一刮，重炮就看不远了。彗星骑手趁那会儿去找它。', 'When the dust blows, those big guns can’t see far. That’s when our comet riders should pay a visit.', 'calm', 'front'),
      shanya('敲开他们的核心，战车就得回家。石头的事，坐下来说。', 'Crack their core, and the tanks go home. Then we’ll sit down and talk about stones.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'family', when: { on: 'cast', side: 1, id: 'orbital' }, lines: [shanya('天上掉下来的，没有一个是亲戚。', 'Things are falling from the sky, and not one of them is family.', 'worried')] },
      { id: 'blind', when: { on: 'sky', id: 'dust' }, lines: [cendeng('炮手报告：看不见石头，也看不见炮。', 'The gunners report: can’t see the stones. Can’t see the gun, either.', 'worried')] },
      { id: 'stare', when: { on: 'captured', side: 1, site: 'ore' }, lines: [cendeng('矿脉归我们了。……这些石头，好像在看我。', 'The vein’s ours. ... I think those stones are looking at me.', 'worried')] },
      { id: 'sorry', when: { on: 'fell', side: 1, unit: 'cannon', n: 5 }, lines: [cendeng('重炮翻了。炮手没事，在跟一块石头道歉。', 'One of the guns has tipped over. The crew are fine. They’re apologising to a stone.', 'worried')] },
      { id: 'shoulder', when: { on: 'came', unit: 'hill', side: 0 }, lines: [shanya('大块头来了，边走边掉渣。跟在后面的当心。', 'Here comes one of the big ones, shedding bits as it walks. Mind your heads behind it.', 'amused')] },
      { id: 'doorway', when: { on: 'captured', side: 1, site: 'arsenal' }, lines: [cendeng('军械库归我们了。门口有块石头，怎么劝都不挪。', 'The arsenal’s ours. There’s a stone in the doorway that won’t budge, however nicely we ask.', 'worried')] },
    ],
    lost: {
      core: [cendeng('十二块方石，装车了。……有一块一直在哼歌。', 'Twelve square stones, all loaded. ... One of them keeps humming.', 'worried'), shanya('那是我叔叔。别把他码在最底下。', 'That’s my uncle. Don’t put him at the bottom.', 'worried'),
        shanya('战车太硬，扔石头没用。唤岩师能把它们架起来。', 'Throwing stones at tanks is no use. Stone callers can hang them up.', 'calm')],
      any: [shanya('他们先走了，车上空着。方的，一块都没找着。', 'They’ve left with an empty lorry. Not one square stone to be found.', 'amused')],
    },
    won: [
      { heard: 'stare', lines: [
        shanya('看你的那块是我叔叔。他说，你手太凉。', 'The one looking at you is my uncle. He says your hands are cold.', 'calm'),
        cendeng('……不切了。一块都不切了。', '... We won’t cut any. Not one.', 'worried'),
        shanya('老山左肩有块松的，本来就要掉。借你，名字写这儿。', 'There’s a loose one on Old Mountain’s left shoulder. It’s coming off anyway. Borrow it. Sign here.', 'warm'),
        cendeng('岑灯。', 'Cen Deng.', 'calm'),
        laoshan('嗯，岑。', 'Mm. Cen.', 'glad'),
      ] },
      { lines: [
        shanya('老山左肩有块松的，借你们。写张借条，落上名字。', 'There’s a loose stone on Old Mountain’s left shoulder. You can borrow it. Just put your name on an IOU.', 'calm'),
        cendeng('岑灯。上面一个「山」，下面一个「今」。', 'Cen Deng. “Cen”, as in a small, steep hill.', 'calm'),
        shanya('……岑？', '... Cen?', 'worried'),
        laoshan('嗯！', 'Mm!', 'glad'),
        cendeng('它……认得我？', 'Does it ... know me?', 'worried'),
      ] },
    ],
    page: { item: t('一张借条：石头一块，左肩，松的。借用人：岑灯', 'An IOU: one stone, left shoulder, loose. Borrowed by: Cen Deng'), note: t('它梦里叫的名字，有人应了。岑灯说，家里头一个守门的，也姓岑。', 'Somebody has answered to the name in its dream. The very first keeper in the family was a Cen as well, says Cen Deng.') },
  },
  {
    n: 52,
    about: t('光辉族来修灯，一口气挂了四百盏。老山请他们关掉三百九十九盏。', 'The Radiants have come to mend the lamps and hung up four hundred. Old Mountain would like 399 of them off.'),
    brief: [
      xianzhao('四百盏，全部免费。诸位从此可以放心了。', 'Four hundred lamps, free of charge. From now on everybody is safe.', 'glad', 'foe'),
      laoshan('……亮。', '... Bright.', 'worried', 'own'),
      shanya('它说太亮了。它把头埋进土里，土里也亮。', 'It says it’s too bright. It has buried its head, and it’s bright down there, too.', 'worried', 'own'),
      xianzhao('黑暗里容易出事，我们统计过。', 'Accidents happen in the dark. We have statistics.', 'calm'),
      shanya('睡觉就是要黑的！你睡觉不闭眼吗？', 'You need the dark for sleeping! Don’t you close your eyes?', 'worried'),
      xianzhao('……我们觉得那样很浪费。', '... We regard that as a waste.', 'calm'),
      shanya('光翼飞得高，投石者往天上扔。他们的核心一关，灯就暗了。', 'Seraphs fly high, so slingers, aim up. Once their core is off, it gets dark.', 'calm', 'front'),
    ],
    calls: [
      { id: 'leaves', when: { on: 'fell', side: 1, unit: 'seraph', n: 5 }, lines: [shanya('掉下来五个。轻飘飘的，像叶子。', 'Five of them have come down. Ever so lightly, like leaves.', 'calm')] },
      { id: 'sun', when: { on: 'sky', id: 'flare' }, lines: [shanya('更亮了！谁把太阳拧大了？', 'Even brighter! Who’s turned up the sun?', 'worried'), xianzhao('这次与我们无关。', 'That one is not ours.', 'calm')] },
      { id: 'lighthouse', when: { on: 'fell', side: 1, unit: 'beacon' }, lines: [shanya('一座灯塔坐下了。老山睁开一只眼，又闭上了。', 'One lighthouse has sat down. Old Mountain opened one eye and closed it again.', 'warm')] },
      { id: 'cradle', when: { on: 'captured', side: 0, site: 'gate' }, lines: [shanya('小星门拿到了。老山拿它当枕头，它哼得轻。', 'We have the small gate. Old Mountain’s using it as a pillow. It hums so softly.', 'warm')] },
      { id: 'corners', when: { on: 'came', unit: 'prism', side: 1 }, lines: [xianzhao('又添一盏，会拐弯的。这样石头缝里也有光了。', 'One more lamp. This one bends round corners, so there will be light in the cracks as well.', 'glad')] },
      { id: 'lifted', when: { on: 'caged', side: 0 }, lines: [shanya('唤岩师把他们的一位架到半空了。', 'The stone callers have lifted one of them into the air.', 'amused'), shanya('……站得高，照得更远了。', '... Now the light reaches even further.', 'worried')] },
    ],
    lost: {
      core: [xianzhao('灯都挂好了。……请问，睡觉的那位搬到哪里去了？', 'All the lamps are up. ... May I ask where the sleeper has moved to?', 'worried'), shanya('光翼一直在头顶转。下回多叫点投石者。', 'Those seraphs were circling overhead all the time. Next time let’s call more slingers.', 'calm')],
      any: [shanya('它拿手捂着眼睛睡。手大，捂得住。', 'It’s sleeping with a hand over its eyes. It has big hands.', 'warm')],
    },
    won: [
      { heard: 'sun', lines: [
        xianzhao('三百九十九盏，关了。剩一盏，我实在下不了手。', 'Three hundred and ninety-nine are off. The last one I cannot bring myself to touch.', 'worried'),
        shanya('给它戴个帽子，遮住里头。光往门外照。', 'Then give it a hat that covers our side. Let it shine out of the gate.', 'calm'),
        xianzhao('照着路，不照着枕头。……我记下来。', 'Light on the road and none on the pillows. ... I shall make a note of that.', 'warm'),
      ] },
      { lines: [
        shanya('留一盏吧。夜里总有人要走路。', 'Leave one on. There’s always somebody out at night.', 'warm'),
        xianzhao('您不是嫌亮吗？', 'Did you not say it was too bright?', 'calm'),
        shanya('朝里太亮。朝外正好。', 'Facing in, it’s too bright. Facing out, it’s just right.', 'calm'),
        xianzhao('……灯罩。这么简单。', '... A lampshade. How simple.', 'glad'),
      ] },
    ],
    page: { item: t('一只灯罩，口朝门外', 'A lampshade that opens towards the outside'), note: t('里面的人好睡觉，外面的人好认路。老山哼了一声，好听的那种。', 'Those inside can sleep, and those outside can find their way. Old Mountain hummed. The nice sort of hum.') },
  },
  {
    n: 53,
    about: t('门就快充满了，潜地虫在山底下打洞。老山怕痒，一笑就地震。', 'The gate is charging, and burrowers dig under Old Mountain, who is ticklish. Its laughter is an earthquake.'),
    brief: [
      laoshan('呵。', 'Ho.', 'amused', 'own'),
      shanya('坏了，它笑了。谁在挠它脚底板？', 'Oh no. It laughed. Who’s tickling its feet?', 'worried', 'own'),
      xiaohui('潜地虫哥哥在给卵挖新房！底下又软又暖和！', 'The burrowers are digging a new home for the eggs! It’s so soft and warm down there!', 'glad', 'foe'),
      shanya('那是它的胳肢窝。', 'That’s its armpit.', 'worried'),
      laoshan('呵、呵呵。', 'Ho, ho-ho.', 'amused'),
      shanya('门还要五分半钟。守好核心，别让它笑得睡不着。', 'The gate needs five and a half minutes. Keep our core whole, and don’t let it laugh itself awake.', 'calm', 'own'),
      shanya('潜地虫从后排脚底下冒出来，棘晶兽留几只在后面。毒蜂归投石者。', 'Burrowers come up under the back row, so keep some thornbacks there. Wasps are a matter for the slingers.', 'calm', 'front'),
    ],
    calls: [
      { id: 'under', when: { on: 'skill', unit: 'digger', side: 1 }, lines: [shanya('从脚底下出来了！……它又笑了，站稳。', 'They’re coming up under our feet! ... It’s laughing again. Hold on.', 'worried')] },
      { id: 'wrecks', when: { on: 'came', unit: 'ancient', side: 1 }, lines: [shanya('坟场里站起来一台大的。也是被笑醒的。', 'Something big has got up in the graveyard. The laughing must have woken it.', 'worried')] },
      { id: 'yawn', when: { on: 'charge', at: .25 }, lines: [shanya('三段灯了。它笑累了，开始打哈欠。', 'Three lights. It has laughed itself tired. Now it’s yawning.', 'warm')] },
      { id: 'cloud', when: { on: 'captured', side: 1, site: 'nano' }, lines: [xiaohui('软云归我们啦！拿去给卵当被子！', 'The soft cloud’s ours! The eggs can have it for a blanket!', 'glad')] },
      { id: 'lastbeat', when: { on: 'charge', at: .5 }, must: true, lines: [xiaohui('呼，呼呼。……别说话，这就是最后一拍！', 'Snore, snore-snore. ... Be quiet, that’s the last beat!', 'glad'), shanya('哪首歌的？', 'Of which song?', 'calm'), xiaohui('断掉的那首！', 'The one that stopped!', 'glad')] },
      { id: 'nine', when: { on: 'charge', at: .75 }, lines: [shanya('九段灯。鼾声稳了，脚步都放轻点。', 'Nine lights. The snoring is steady. Tread lightly, everybody.', 'warm')] },
    ],
    lost: {
      core: [laoshan('呵呵呵呵。', 'Ho-ho-ho-ho.', 'amused'), shanya('它停不下来了。山顶笑掉了一半。', 'It can’t stop. Half the summit has come off.', 'worried'), shanya('他们是从底下来的。后排该留几只棘晶兽。', 'They came from below. We should have kept some thornbacks in the back row.', 'calm')],
      any: [shanya('它笑出眼泪了。……是泉水。先喝一口再来。', 'It’s laughed until it cried. ... That’s a spring. Have a drink, then we’ll try again.', 'amused')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        shanya('十二段灯，全亮了。它睡着了，胳肢窝里夹着一窝虫。', 'All twelve lights. It’s asleep, with a nest of bugs under its arm.', 'glad'),
        xiaohui('他们说里面暖和，不出来了！', 'They say it’s warm in there and they’re staying!', 'glad'),
        shanya('那就别出来了。它翻身以前，我会喊的。', 'Then let them stay. I’ll shout before it turns over.', 'warm'),
      ] },
      { lines: [
        xiaohui('不挖了，不挖了！……你听，它打呼噜了。', 'All right, we’ll stop digging! ... Listen, it’s snoring.', 'worried'),
        shanya('门哼得轻，它倒睡得沉。', 'The gate’s only humming softly, and it’s fast asleep.', 'warm'),
      ] },
    ],
    missed: { lastbeat: [xiaohui('它打呼噜我听清了。收尾那一下，就是歌里缺的最后一拍。', 'I heard its snore quite clearly. The end of it is the last beat, the one that’s missing from the song.', 'glad')] },
    page: { item: t('一张记谱纸，最后一拍写着「呼」', 'A sheet of music. The last beat says: snore'), note: t('小回说，那首歌缺的就是这一下。老山一睡着，歌就全了。本来就是一首。', 'Echo says that’s the beat the song was missing. When Old Mountain sleeps, the song is whole. It always was one piece.') },
  },
  {
    n: 54,
    about: t('雷暴里飞来一群暗镖机，要切断山里的一个怪信号。老山刚闭上一只眼。', 'Out of the storm come the darts, to cut off an odd signal inside the hill. Old Mountain had just closed one eye.'),
    brief: [
      lingqi('检出异常共振。频率：极低。来源：山体内部。处理方式：切断。', 'Abnormal resonance detected. Frequency: very low. Source: inside the hill. Procedure: cut it off.', 'grave', 'foe'),
      shanya('那是打呼噜。', 'That’s snoring.', 'calm', 'own'),
      lingqi('已比对鼾声样本，不符。这个信号有五个来源。', 'Compared with samples of snoring. No match. This signal has five sources.', 'calm'),
      shanya('五个？它就一个鼻子。', 'Five? It’s only got one nose.', 'worried'),
      lingqi('未登记的信号，一律切断。暗镖机已出发。', 'Unregistered signals are to be cut. The darts are on their way.', 'grave', 'front'),
      shanya('它们成群来，打下来还会一头撞过来。投石者往天上扔，别在雷底下飞。', 'They come in flocks and dive at you when hit. Slingers, aim up. And nobody flies under that thunder.', 'calm', 'front'),
      shanya('把他们的核心关了，大家静一静，再听听是谁在响。', 'Switch off their core. Then we’ll all be quiet and listen who it is.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'hail', when: { on: 'fell', side: 1, unit: 'dart', n: 10 }, lines: [shanya('十个！老山说像冰雹，就是冰雹不会拐弯。', 'That’s ten! Old Mountain says it’s like hail. Only hail doesn’t turn corners.', 'amused')] },
      { id: 'thunder', when: { on: 'sky', id: 'ion' }, lines: [shanya('打雷了。天上飞的都挨劈，不管谁家的。', 'Thunder. It hits whatever’s flying, no matter whose.', 'worried')] },
      { id: 'strip', when: { on: 'scan' }, must: true, lines: [shanya('观星台画了一张纸。', 'The stargazer has drawn a strip of paper.', 'calm'), shanya('五条线，一起一伏，全对得上。', 'Five lines, rising and falling together.', 'worried')] },
      { id: 'nextdoor', when: { on: 'came', unit: 'hill', side: 0 }, lines: [shanya('雷把隔壁那座吵醒了。正好，来帮帮忙。', 'The thunder’s woken the hill next door. Good. It can lend a hand.', 'glad')] },
      { id: 'wrongturn', when: { on: 'turned', side: 1 }, lines: [shanya('有个人掉头了。……算了，困了都会走错路。', 'Somebody’s turned round. ... Never mind. You take wrong turns when you’re sleepy.', 'worried')] },
      { id: 'soon', when: { on: 'time', at: 240 }, lines: [laoshan('……吵。', '... Noisy.', 'worried'), shanya('快了快了，再一会儿。', 'Nearly done. Just a little longer.', 'warm')] },
    ],
    lost: {
      core: [lingqi('信号已切断。……现场过于安静。', 'Signal cut. ... It is too quiet here.', 'worried'), shanya('两只眼都睁开了。看吧，这下谁都睡不着了。', 'Both eyes are open. There, now nobody can sleep.', 'worried'), shanya('暗镖机太多了。一个投石者能赶走一群。', 'Too many darts. One slinger can chase off a whole flock.', 'calm')],
      any: [lingqi('切断失败。信号换了个地方，继续响。', 'Cutting failed. The signal has moved elsewhere and continues.', 'calm')],
    },
    won: [
      { heard: 'strip', lines: [
        shanya('纸给你看。五条线，哪条是鼾声？', 'Here’s the strip. Five lines. Which one’s the snoring?', 'calm'),
        lingqi('第五条。前四条：脚步，虫卵，灯芯，本机的保险丝。', 'The fifth. The other four: footsteps, eggs, a wick, this unit’s own fuse.', 'worried'),
        shanya('它们一直这么一起响？', 'Have they always kept time like that?', 'calm'),
        lingqi('记录开始以前，就在响。……没有故障。', 'Since before the records begin. ... No fault found.', 'warm'),
      ] },
      { lines: [
        lingqi('信号仍在。重新比对。', 'The signal is still there. Comparing again.', 'worried'),
        lingqi('一：守门人的脚步。二：虫卵。三：灯芯。四：本机的保险丝。', 'One: the keepers’ footsteps. Two: the eggs. Three: a wick. Four: this unit’s own fuse.', 'calm'),
        shanya('第五个呢？', 'And the fifth?', 'calm'),
        lingqi('山。……五路同拍。没有故障。', 'The hill. ... All five keep the same time. No fault found.', 'warm'),
      ] },
    ],
    page: { item: t('一条记录纸，五道线，同一个拍子', 'A strip of paper with five lines, all in time'), note: t('脚步，蛋壳，灯芯，保险丝，鼾声。大家一直在哼同一首，就是离得太远。', 'Footsteps, eggshells, a wick, a fuse, a snore. We’ve all been humming the same tune. We were just too far apart.') },
  },
  {
    n: 55,
    about: t('山顶上有一座灯座，恒星撑不了多久。暗械还要先拆开检查。', 'A lamp stands on the hilltop, and the star will not last long. The machines still want to take the lamp apart.'),
    brief: [
      lingqi('山顶的灯，不亮。原因不明。必须拆开检查。', 'The lamp on the hilltop does not light. Cause unknown. It must be taken apart and inspected.', 'grave', 'foe'),
      shanya('不用拆。它在等人。', 'No need. It’s waiting for somebody.', 'calm', 'own'),
      lingqi('灯不会等人。', 'Lamps do not wait.', 'calm'),
      shanya('那你呢？', 'Don’t you?', 'calm'),
      lingqi('……恒星风暴：三分二十秒。核心灼烧：五分二十秒。没有时间讨论。', '... Storm: after 3 minutes 20. Both cores start to burn after 5 minutes 20. No time for discussion.', 'grave', 'field'),
      shanya('那就在烧起来以前，让他们的核心停下。', 'Then we have to stop their core before the burning starts.', 'calm', 'foe'),
      laoshan('……快。', '... Quick.', 'grave', 'own'),
    ],
    calls: [
      { id: 'transfer', when: { on: 'turned', side: 1 }, lines: [lingqi('贵方一名已转岗。新岗位：检查员。', 'One of yours has been transferred. New post: inspector.', 'calm')] },
      { id: 'rude', when: { on: 'skill', unit: 'crane', side: 1 }, lines: [shanya('它把人夹起来看了看，又扔回来了。没礼貌。', 'It picked somebody up, had a look and threw them back. How rude.', 'worried')] },
      { id: 'contract', when: { on: 'came', unit: 'merc', side: 1 }, lines: [lingqi('外聘人员到场。合同上没有写「山」。', 'Contractors on site. Their contract does not mention hills.', 'worried')] },
      { id: 'dip', when: { on: 'captured', side: 0, site: 'well' }, lines: [shanya('星能井归我们了。老山想泡泡脚。', 'The star well’s ours. Old Mountain would like to dip its feet in.', 'warm')] },
      { id: 'sweat', when: { on: 'time', at: 200 }, lines: [shanya('太阳起风了。石头发烫，老山在出汗。', 'There’s a wind coming off the star. The stones are hot, and Old Mountain’s sweating.', 'worried')] },
      { id: 'burn', when: { on: 'time', at: 320 }, must: true, lines: [lingqi('恒星开始灼烧，两边核心都在受损。', 'The star has begun to burn. Both cores are taking damage.', 'grave'), shanya('再撑一会儿。这次是真的一会儿。', 'Hold on a little longer. A real little, this time.', 'worried')] },
      { id: 'half', when: { on: 'core', side: 1, below: .5 }, lines: [lingqi('我方核心损毁过半。……仍建议先检查。', 'Our core is half gone. ... An inspection is still recommended.', 'worried')] },
    ],
    lost: {
      core: [lingqi('灯座拆解完毕。故障：未发现。', 'Lamp dismantled. Faults found: none.', 'calm'), lingqi('……零件多出一个。', '... There is one part left over.', 'worried'), shanya('拆解者把我们一个个拎走了。唤岩师得早点来。', 'The dismantlers picked us off one by one. The stone callers should come sooner.', 'calm')],
      burnt: [shanya('太阳先烧到我们了。灯座还在，就是烫手。', 'The sun got to us first. The lamp’s still there. It’s just too hot to touch.', 'worried'), lingqi('五分二十秒起，每一秒都在损耗核心。下次请早些推进。', 'From 5:20 on, every second costs the core. Next time push forward sooner.', 'calm')],
      any: [shanya('灯还在，山也还在。歇口气。', 'The lamp’s still here, and so is the hill. Let’s catch our breath.', 'warm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'burnt' }, lines: [
        shanya('他们的核心先熄了。老山一直在替我们挡太阳。', 'Their core went out first. Old Mountain’s been keeping the sun off us.', 'warm'),
        lingqi('……检查取消。灯座底下有张纸，请看。', '... Inspection cancelled. There is a sheet of paper under the lamp. Please look.', 'worried'),
        shanya('五个名字，五种字。', 'Five names in five kinds of writing.', 'glad'),
      ] },
      { lines: [
        lingqi('检修队停机。灯座完好，没有拆。', 'Repair crew stopped. The lamp is in one piece.', 'calm'),
        shanya('底下压着一张排班表。五个名字，五种笔迹。', 'There’s a roster underneath. Five names in five different hands.', 'calm'),
        lingqi('第四行……是我写的。', 'Line four ... is mine.', 'worried'),
        shanya('第五行是它按的。手大，占了两格。', 'Line five is Old Mountain’s. It has big hands. It needed two boxes.', 'warm'),
      ] },
    ],
    page: { item: t('一张排班表，五个名字，五种笔迹', 'A roster with five names on it'), note: t('第一格写着「今晚」。后面都空着，一直空到纸边。老山说，够用了。', 'The first box says “tonight”. The rest are empty, all the way to the edge of the paper. Old Mountain says that will do.') },
  },
]
