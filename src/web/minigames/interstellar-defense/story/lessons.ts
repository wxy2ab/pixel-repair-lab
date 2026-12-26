// Levels 1 to 5: the night shift has not turned up, a recruit takes over its empty post, and Cen Deng, who has done everything alone
// for twenty years, lets go of one thing after another. The guide on the screen explains the buttons, so nobody in here does.
import { t } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const cendeng = by('cendeng'), recruit = by('recruit'), crew = by('crew')

export const LESSONS: readonly Script[] = [
  {
    n: 1,
    about: t('夜班没来接岗。新兵头一天上班，就碰上灯灭。', 'The night shift never came. A recruit takes the empty post on the very night the lamps go out.'),
    brief: [
      cendeng('三点十二分，灯灭了。五盏。我数过两遍。', 'The lamps went out at 3:12. All five. I counted twice.', 'grave', 'own'),
      cendeng('夜班十点就该到。岗亭到现在还空着。', 'The night shift was due at ten. Their post is still empty.', 'worried', 'own'),
      recruit('我来站！头一天上岗，鞋都是新的。', 'I’ll take it! It’s my first day. Even the boots are new.', 'glad', 'own'),
      cendeng('坑对面来了一群虫。来干什么，没说。', 'There are bugs across the crater. They haven’t said what they want.', 'calm', 'foe'),
      cendeng('对面的核心拿下来，这个岗就算站稳了。自家的丢了，就没有岗可站了。', 'Take their core, and this post is safe. Lose ours, and there’s no post left to stand at.', 'calm', 'foe'),
      cendeng('坑是真的坑。走路看脚。', 'The crater is as deep as it looks. Mind your step.', 'worried', 'front'),
    ],
    calls: [
      { id: 'clock', when: { on: 'came', unit: 'trooper', side: 0 }, must: true, lines: [crew('步枪一队到位。门口的钟停了，停在三点十二分。', 'Rifles, squad one, in place. The clock by the gate has stopped. It says 3:12.', 'worried', 'own'), cendeng('和我记的一样。', 'Same as in my book.', 'grave')] },
      { id: 'stocks', when: { on: 'raised', id: 'barracks', level: 2 }, lines: [crew('新枪发下来了。旧的那批，枪托上还刻着夜班的名字。', 'New rifles are in. The old ones have the night shift’s names cut into the stocks.', 'calm', 'own')] },
      { id: 'down', when: { on: 'fell', side: 1 }, lines: [recruit('倒了一只！……它刚才是不是在哼歌？', 'One down! ... Was it humming just now?', 'worried', 'front'), cendeng('我也听见了。记下来。', 'I heard it, too. Write it down.', 'calm')] },
      { id: 'hole', when: { on: 'brink', side: 1 }, lines: [crew('有一只掉进坑里了。底下还在嗡嗡地骂。', 'One of them went over the edge. You can still hear it grumbling down there.', 'amused', 'field')] },
      { id: 'beyond', when: { on: 'front', beyond: .75 }, lines: [recruit('我们站到坑那边来了！', 'We’ve made it to the far side!', 'glad', 'front'), cendeng('站稳了再高兴。', 'Stand firm first. Then be glad.', 'warm')] },
      { id: 'half', when: { on: 'core', side: 0, below: .5 }, lines: [cendeng('核心破了一半。新兵，站到我后面来。', 'Half the core is gone. Recruit, get behind me.', 'grave', 'own')] },
    ],
    lost: {
      core: [cendeng('岗没守住。记我的名字，不记你的。', 'We’ve lost the post. That goes under my name, not yours.', 'grave'), cendeng('锤兵一锤能放倒好几只刺虫。突击营早点搭起来。', 'One swing of a rocket hammer lays out several stingers. Get that assault camp up early.', 'calm')],
    },
    won: [
      { heard: 'hole', lines: [
        recruit('坑里那只爬上来了。没咬人，先问灯什么时候亮。', 'The one from the crater has climbed out. It didn’t bite. It only asked when the lamps would be back.', 'calm'),
        cendeng('它也在等灯？……跟它说实话，我也不知道。', 'So it’s waiting for the lamps as well? ... Tell it the truth. I don’t know.', 'worried'),
      ] },
      { stars: 3, lines: [
        cendeng('头一班就没出错。鞋脱了，歇五分钟。', 'Your first shift, and not one mistake. Boots off. Take five minutes.', 'warm'),
        recruit('夜班还来吗？', 'Is the night shift still coming?', 'calm'),
        cendeng('该来的。兴许堵在路上了。', 'They ought to be. Stuck on the road, I suppose.', 'worried'),
      ] },
      { lines: [
        cendeng('岗站住了。夜班还是没来。', 'The post is ours. Still no night shift.', 'calm'),
        recruit('那这班算谁的？', 'Then whose shift is this?', 'calm'),
        cendeng('算你的。签名。', 'Yours. Sign here.', 'warm'),
      ] },
    ],
    missed: { clock: [cendeng('门口的钟停在三点十二分。我自己去看过。', 'The clock by the gate has stopped at 3:12. I went and looked.', 'worried')] },
    page: { item: t('一只停在三点十二分的挂钟', 'A wall clock that stopped at 3:12'), note: t('没坏，也没人碰过。换了电池还是不走。头顶上老有嗡嗡声，得架座雷达听一听。', 'Not broken, and nobody has touched it. New battery, still no tick. Something keeps buzzing overhead. We need a radar to listen to it.') },
  },
  {
    n: 2,
    about: t('天上嗡嗡响，锤兵只能干站着。岑灯擦了擦老雷达，请它先说。', 'Something buzzes overhead, and the hammers can only stand there. Cen Deng dusts off the old radar and asks it to speak first.'),
    brief: [
      recruit('头顶上一直有声音。抬头看，什么也没有。', 'There’s a noise right above us. I look up, and there’s nothing there.', 'worried', 'front'),
      cendeng('天太黑。别看，听。不止一只。', 'It’s too dark. Don’t look. Listen. That’s more than one.', 'calm', 'front'),
      crew('锤兵举着锤子等了半天，没一个敢放下来。', 'The hammers have been holding their hammers up for ages. Nobody dares put one down.', 'worried', 'own'),
      cendeng('雷达比我还老。它说什么，先听完。', 'That radar is older than I am. Whatever it says, hear it out.', 'warm', 'own'),
      cendeng('它们的核心在冰谷那头。拿下来，头顶就清静了。', 'Their core is at the far end of the ice. Take it, and it’ll be quiet up there.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'polite', when: { on: 'came', unit: 'rocketeer', side: 0 }, must: true, lines: [crew('导弹手出营了。锤兵给他们让路，头一回这么客气。', 'Rocketeers coming out. The hammers are making way for them. They’ve never been this polite.', 'amused', 'own')] },
      { id: 'echo', when: { on: 'scan', foe: 'wasp' }, lines: [recruit('雷达上写着：毒蜂在天上，锤子够不着。', 'The radar says: wasps, up in the air, out of reach for hammers.', 'calm', 'front'), cendeng('它值过的班比我多。', 'It has stood more watches than I have.', 'amused')] },
      { id: 'sting', when: { on: 'fell', side: 1, unit: 'wasp', by: 'rocketeer' }, lines: [crew('打下来一只。翅膀还在抖，抖得很有节奏。', 'Got one. Its wings are still going, and they keep good time.', 'calm', 'front')] },
      { id: 'stung', when: { on: 'fell', side: 0, unit: 'hammer', n: 3 }, lines: [recruit('锤兵只能站着挨蜇……蜂飞得太高了。', 'All the hammers can do is get stung ... Those wasps fly too high.', 'worried', 'front')] },
      { id: 'foot', when: { on: 'came', unit: 'stinger', side: 1 }, lines: [cendeng('地上也来了。它们也分两班走。', 'Now they’re coming on foot as well. So they have two shifts, too.', 'calm', 'foe')] },
      { id: 'rack', when: { on: 'razed', side: 1, id: 'chrysalis' }, lines: [crew('飞虫蛹架倒了。', 'Their chrysalis rack is down.', 'glad', 'foe'), cendeng('抬头听听，还响不响。', 'Look up and listen. Is it still buzzing?', 'worried')] },
    ],
    lost: {
      core: [recruit('它们一直在头顶，我们一直看着脚下。', 'They were above us the whole time, and we kept looking at our feet.', 'worried'), cendeng('锤子够不着天。下次先听雷达的，再决定派谁。', 'No hammer reaches the sky. Next time hear the radar first, then decide whom to send.', 'calm')],
    },
    won: [
      { heard: 'polite', lines: [
        recruit('新队真的出营了！报告上怎么写，他们就怎么打。', 'The new squad really did march out! And it all went just as the report said.', 'glad'),
        cendeng('报告不会走路。是你派的。', 'Reports don’t walk. You sent them.', 'warm'),
      ] },
      { lines: [
        cendeng('天上没声音了。', 'It’s gone quiet up there.', 'calm'),
        recruit('毒蜂走之前，绕着门上的灯转了三圈。', 'Before the wasps left, they flew round the lamps on the gate. Three times.', 'calm'),
        cendeng('……在等它亮。', '... Waiting for them to come on.', 'worried'),
      ] },
    ],
    missed: { echo: [cendeng('补记一条：天上的毒蜂，锤子够不着，步枪和导弹够得着。', 'For the book: a hammer can’t reach a wasp. A rifle can, and so can a rocket.', 'calm')] },
    page: { item: t('雷达打出来的一张纸条', 'A slip of paper from the radar'), note: t('毒蜂的数目对得上。只多出一处：每次扫过星门，它都多响一声。门是关着的。值班室的灯刚才也闪了一下。', 'Its count of the wasps was right. One thing is left over: whenever it sweeps across the star gate, it beeps once more. The gate is shut. And the guardroom light has just flickered.') },
  },
  {
    n: 3,
    about: t('晶矿断了供，值班室的灯一闪一闪。得点几个人，专门去把矿夺回来。', 'The vein has been cut off, and the guardroom light flickers. Somebody has to be named to go and get it back.'),
    brief: [
      crew('值班室的灯也在闪。晶矿断了供，撑不过今晚。', 'Now the guardroom light’s flickering, too. The vein is cut off. It won’t last the night.', 'worried', 'own'),
      cendeng('矿就在路边。大军从它旁边走过去，没一个拐弯。', 'The vein is right by the road. The army marches past, and nobody turns.', 'calm', { site: 'ore' }),
      recruit('为什么不拐？', 'Why not?', 'calm', { site: 'ore' }),
      cendeng('命令上写的是「往前」。要往边上走，得有人点名。', '“Forward”, it says in their orders. To go sideways, somebody has to be named.', 'calm', { site: 'ore' }),
      crew('矿上蹲着几个没主的守卫，谁来打谁。', 'There are guards at the vein that belong to nobody. They shoot at everybody.', 'worried', { site: 'ore' }),
      cendeng('打赢靠的是拿下对面的核心。晶矿只管让我们看得见路。', 'We win by taking the core at the far end. The vein only lets us see the road.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'power', when: { on: 'captured', side: 0, site: 'ore' }, lines: [crew('晶矿接上了。值班室的灯不闪了。', 'The vein is back. The guardroom light has stopped flickering.', 'glad', { site: 'ore' }), cendeng('去矿上的是哪几个？名字报给我。', 'Who went to the vein? I want their names.', 'warm')] },
      { id: 'column', when: { on: 'front', beyond: .6 }, lines: [crew('大军过了路中间，头都没回一下。', 'The army is past the halfway mark. Nobody has looked back once.', 'calm', 'front')] },
      { id: 'gloves', when: { on: 'built', id: 'garage' }, lines: [crew('战车厂搭好了。墙上挂着夜班的手套，一双没动过。', 'The tank works is up. The night shift’s gloves are still on their hooks, every last pair.', 'worried', 'own')] },
      { id: 'well', when: { on: 'captured', side: 0, site: 'well' }, lines: [crew('星能井拿下了。井沿上一圈杯子印，夜班常来坐。', 'We have the star well. Cup rings all along the rim: this is where the night shift sits.', 'calm', { site: 'well' })] },
      { id: 'taken', when: { on: 'lost', site: 'ore' }, lines: [cendeng('矿又丢了。灯又闪了。', 'The vein is gone again. So is the light.', 'worried', { site: 'ore' })] },
    ],
    lost: {
      core: [cendeng('核心没了，矿再亮也没处接线。', 'Without the core there’s nowhere left to run the cable.', 'grave'), crew('抢矿去一小队就够，多数人得留在大路上。', 'A small party is enough for the vein. Most of us belong on the road.', 'calm')],
    },
    won: [
      { mark: { k: 'captured', side: 0, id: 'ore' }, lines: [
        crew('电是够了。门上的灯照样不亮。', 'We have all the power we need. The lamps on the gate are still dark.', 'worried'),
        cendeng('那就不是电的事。', 'Then it isn’t the power.', 'worried'),
      ] },
      { lines: [
        cendeng('路通了。矿上的线，我叫人接回来了。', 'The road is open. I’ve had the vein wired up again.', 'calm'),
        crew('电满了。门上五盏灯，一盏没亮。', 'Full power. Five lamps on the gate, and not one of them lit.', 'worried'),
        cendeng('毛病在别处。', 'Then the trouble is somewhere else.', 'worried'),
      ] },
    ],
    page: { item: t('一张晶矿的接线单', 'A wiring slip from the vein'), note: t('电压正常，灯不亮。电工在背面写了一句：「不像断电，像有人睡着了。」高地那边有东西在撞墙，一下一下，很准时。', 'Voltage normal, lamps dark. On the back the electrician has written: “Not like a power cut. More like somebody asleep.” Something up on the heights is ramming a wall, very regularly.') },
  },
  {
    n: 4,
    about: t('站了十九年岗的老兵，头一回被叫去练绝活。', 'After nineteen years at the gate, an old hand is told to learn a trick.'),
    brief: [
      crew('我守门十九年，没练过什么绝活。站着就行。', 'Nineteen years at this gate, and I never learnt a trick. Standing was enough.', 'amused', 'own'),
      cendeng('今晚光站着不行。高地上来了犀角虫，撞人不绕路。', 'Not tonight. There are rhino beetles on the heights, and they don’t go round people.', 'grave', 'foe'),
      recruit('那练什么？跳高？', 'What do we practise, then? The high jump?', 'glad', 'own'),
      crew('腿是老了，锤子上的火箭是新的。', 'The legs are old. The rocket on this hammer is new.', 'amused', 'own'),
      cendeng('它们也站了一夜。在等什么，我还不知道。', 'They’ve been up all night as well. What they’re waiting for, I don’t know yet.', 'worried', 'foe'),
      cendeng('对面的核心在高地后头。拿下它，大家都能坐一会儿。', 'Their core is behind the heights. Take it, and everybody gets to sit down.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'bulls', when: { on: 'skill', unit: 'rhino', side: 1 }, lines: [recruit('它低头冲过来了！', 'It’s put its head down! It’s coming!', 'worried', 'front'), crew('别跟它比力气。', 'Don’t try to out-push it.', 'calm')] },
      { id: 'trick', when: { on: 'skill', unit: 'trooper', side: 0, rank: 1 }, lines: [crew('前线那几个没回来上课，榴弹打得比教官还勤。', 'The ones at the front never came back for the lesson. Now they fire more grenades than the instructor.', 'amused', 'front'), recruit('谁教的？', 'Who taught them?', 'calm'), crew('喊了一嗓子。', 'Somebody shouted it down the line.', 'amused')] },
      { id: 'flew', when: { on: 'skill', unit: 'hammer', side: 0, rank: 1 }, lines: [crew('十九年，我头一回飞起来。落地还挺稳。', 'Nineteen years, and that was my first flight. I even landed on my feet.', 'glad', 'front')] },
      { id: 'tower', when: { on: 'built', id: 'gatling' }, lines: [crew('炮塔转起来了。比我年轻，脾气比我大。', 'The tower’s turning. It’s younger than me, and it has a worse temper.', 'amused', 'own')] },
      { id: 'floor', when: { on: 'raised', id: 'core' }, lines: [crew('核心升上去了。脚底下那点晃，没了。', 'The core has gone up a level. The floor’s stopped shaking.', 'calm', 'own')] },
    ],
    lost: {
      core: [crew('十九年，头一回没站住。', 'Nineteen years, and for once I couldn’t stay on my feet.', 'grave'), cendeng('犀角虫怕盾墙。步枪队里有盾卫，前头多放几队。', 'Rhino beetles hate a wall of shields. Every rifle squad brings two. Put more of them up front.', 'calm')],
    },
    won: [
      { heard: 'flew', lines: [
        recruit('您刚才飞起来了！', 'You flew! I saw it!', 'glad'),
        crew('别往交班簿上写。', 'Don’t put that in the shift book.', 'worried'),
        cendeng('已经写了。', 'It’s already in.', 'amused'),
      ] },
      { lines: [
        crew('站住了。膝盖也还行。', 'Still standing. The knees, too.', 'warm'),
        cendeng('坐吧。椅子给你搬来了。', 'Sit down. I brought you a chair.', 'warm'),
      ] },
    ],
    missed: { trick: [crew('有件事记一下：练成一样，前线的老兵当场就会，不用回营。', 'Worth knowing: whatever you drill, the old hands at the front can do at once. Nobody has to come back for it.', 'calm')] },
    page: { item: t('一本盖满章的值班证', 'A duty pass full of stamps'), note: t('十九年，每一格都有夜班的章，那是有人来接班。今晚这格空着。菇林里有动静，从背后来的。', 'Nineteen years, and in every box the stamp of the night shift: somebody came to take over. Tonight’s box is empty. There are noises in the grove, and they come from behind us.') },
  },
  {
    n: 5,
    about: t('岑灯一个人管了二十年的事，今晚终于分出去几样。', 'For twenty years Cen Deng has looked after everything alone. Tonight some of it goes to the aide next door.'),
    brief: [
      cendeng('炮塔、雷达、兵营、换岗。二十年，全是我一个人记。', 'Towers, radar, camps, reliefs. For twenty years I’ve kept all of it in my head.', 'calm', 'own'),
      recruit('副官就坐在隔壁。您从来没叫过。', 'The aide sits right next door. You’ve never once asked.', 'amused', 'own'),
      cendeng('我怕交出去，就要不回来。', 'I was afraid I wouldn’t get it back.', 'worried', 'own'),
      crew('菇林里来了两群，有一群专走我们背后。', 'Two swarms in the grove. One of them only ever comes from behind.', 'worried', 'foe'),
      crew('轨道上有门炮，叫一声就到。就是得攒。', 'There’s a gun in orbit that comes when it’s called. It just takes its time between calls.', 'calm', 'field'),
      cendeng('老规矩。拿下它们的核心，守住自己的。', 'The usual. Take their core, keep ours.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'strike', when: { on: 'cast', side: 0, id: 'orbital' }, lines: [crew('轨道上那门炮回话了。林子里多了一块空地。', 'The gun in orbit has answered. There’s a new clearing in the grove.', 'amused', 'front')] },
      { id: 'jumper', when: { on: 'fell', side: 1, unit: 'mantis' }, lines: [recruit('刀螳倒了一只。它从哪儿跳过来的，我都没看清。', 'One mantis down. I never saw where it jumped from.', 'worried', 'front')] },
      { id: 'theirs', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [crew('它们也会叫天。下的是酸。', 'They can call the sky as well. Theirs rains acid.', 'worried', 'front')] },
      { id: 'dome', when: { on: 'cast', side: 0, id: 'bastion' }, lines: [crew('应急穹顶撑开了。值班室里，茶杯都没响一声。', 'The emergency dome is up. Not a cup has rattled in the guardroom.', 'calm', 'front')] },
      { id: 'eggs', when: { on: 'gift', side: 1 }, lines: [crew('对面孵了一窝。出壳就跑，谁也没教。', 'A clutch has hatched over there. Out of the shell and off they went. Nobody taught them.', 'calm', 'foe')] },
    ],
    lost: {
      core: [cendeng('我什么都想自己看着，最后哪样都没看住。', 'I wanted to keep an eye on everything, and lost sight of all of it.', 'grave'), cendeng('战术满了就用。放着不会更满。', 'When a tactic is full, use it. It won’t get any fuller.', 'calm')],
    },
    won: [
      { heard: 'strike', lines: [
        crew('轨道上问，明晚还用不用他们。', 'Orbit’s asking whether you’ll need them tomorrow night.', 'calm'),
        cendeng('先看看明晚是谁的班。……这页怎么有五格？', 'Let me see whose shift it is. ... Why are there five boxes on this page?', 'worried'),
        recruit('昨天也有五格吗？', 'Were there five yesterday?', 'calm'),
        cendeng('昨天只有一格。', 'Yesterday there was one.', 'worried'),
      ] },
      { lines: [
        cendeng('班我让副官排了一会儿。还回来了，一格没错。', 'I let the aide do the roster for a while. It came back without a mistake.', 'warm'),
        recruit('那这页怎么有五格？', 'Then why does this page have five boxes?', 'calm'),
        cendeng('……以前没有。', '... It never used to.', 'worried'),
      ] },
    ],
    page: { item: t('交班簿，翻到新的一页', 'The shift book, open at a new page'), note: t('签名栏有五格。昨天只有一格，是我的。线不是我画的，纸也没换过。门外有人敲门，很客气，用的是箭。', 'Five boxes for signatures. Yesterday there was one, and it was mine. I drew no lines, and it’s the same paper. Somebody has knocked at the door, very politely. With an arrow.') },
  },
]
