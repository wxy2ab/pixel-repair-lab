// Levels 6 to 15, the keepers: The Gatekeepers. Cen Deng looks for whoever has touched the switch. Two logs stop at the same second,
// an eggshell knocks, an old tape counts to four, a seismograph was awake first, two rosters name nobody as relief, and in the end
// there are five handprints on the lamp that nobody but the keepers was ever supposed to touch.
import { t } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const cendeng = by('cendeng'), xiaohui = by('xiaohui'), xianzhao = by('xianzhao'), lingqi = by('lingqi'), laoshan = by('laoshan'), recruit = by('recruit'), tape = by('tape'), crew = by('crew')

export const HUMAN: readonly Script[] = [
  {
    n: 6,
    about: t('光辉族来讨灯，守门人要个说法。两边都认定，是对方碰了开关。', 'The Radiants want their lamps back, the keepers want an explanation. Each side is sure that the other touched the switch.'),
    brief: [
      xianzhao('冒昧来访。五盏灯，点交时全是亮的。请问现在呢？', 'Forgive the late call. We handed over five lamps, all of them burning. And now?', 'calm', 'foe'),
      cendeng('三点十二分灭的。不是我关的。', 'They went out at 3:12. It wasn’t me.', 'grave', 'own'),
      xianzhao('那时候离开关最近的，是贵方。', 'At that moment, the ones nearest to the switch were you.', 'calm', 'foe'),
      cendeng('离门最近的是你们。弓都拉满了。', 'The ones nearest to the gate were you. With your bows drawn.', 'grave', 'foe'),
      recruit('他们有人举着镜子。枪打过去，会回来。', 'Some of them carry mirrors. Shoot at those, and it comes back.', 'worried', 'front'),
      cendeng('长堤就一条路，他们站在那一头。核心不拿下来，没人肯坐下对表。', 'There’s one road, and they hold the far end. Until we have their core, nobody will sit down and compare clocks.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'mirror', when: { on: 'reflected', side: 1 }, lines: [recruit('有一发子弹原路回来了，完好无损。', 'One of my bullets came straight back. In perfect condition.', 'worried', 'front'), crew('收好。子弹也要登记。', 'Keep it. Ammunition has to be accounted for.', 'amused')] },
      { id: 'sun', when: { on: 'cast', side: 1, id: 'sunstorm' }, lines: [xianzhao('失礼了。天黑，借一道光看路。', 'Do excuse us. It is dark, and we needed a light to see by.', 'calm', 'front')] },
      { id: 'boards', when: { on: 'scan', foe: 'archer' }, lines: [crew('报告出来了。弓手背后挂着块板，密密麻麻全是时间。', 'The report’s in. Every archer has a little board on the back, covered in times.', 'calm', 'foe')] },
      { id: 'lamps', when: { on: 'front', behind: .4 }, lines: [cendeng('退到灯底下了。不亮，也是我们的灯。', 'We’re back under the lamps. Dark or not, they’re ours.', 'worried', 'front')] },
      { id: 'rented', when: { on: 'razed', side: 1 }, lines: [xianzhao('那栋是租来的。', 'That building was rented.', 'worried', 'foe'), cendeng('……押金我赔。', '... I’ll pay the deposit.', 'worried')] },
    ],
    lost: {
      core: [cendeng('核心碎了。他们在碎片里找开关，没找到。', 'The core broke. They went through the pieces for a switch and didn’t find one.', 'grave'), cendeng('弓手怕人贴近。盾卫和锤兵早点上去。', 'Archers hate company. Get the shields and the hammers up close.', 'calm')],
      burnt: [xianzhao('太热了。请双方先退到阴影里，账稍后再算。', 'It is too hot. Let us all step into the shade and settle this later.', 'worried'), cendeng('恒星风暴一来，两边的核心都会着。不能耗到那时候。', 'Once the star storms, both cores burn. We mustn’t let it drag on that long.', 'calm')],
    },
    won: [
      { heard: 'boards', lines: [
        xianzhao('既然看见了，板子请拿去。最后一行：三点十二分零七秒。', 'Since you have seen our boards, do keep one. The last line reads 3:12 and seven seconds.', 'calm'),
        cendeng('我们的日志，也停在零七秒。', 'Our log stops at seven seconds, too.', 'worried'),
        xianzhao('……那么，贵方来不及碰开关。', '... Then you had no time to touch the switch.', 'worried'),
        cendeng('你们也来不及。', 'Neither did you.', 'calm'),
      ] },
      { lines: [
        xianzhao('贵方的日志，能借我看一眼吗？', 'Might I have a look at your log?', 'calm'),
        cendeng('三点十二分零七秒。后面没有了。', '3:12 and seven seconds. There’s nothing after that.', 'grave'),
        xianzhao('……我方的也是。', '... Nor is there in ours.', 'worried'),
      ] },
    ],
    page: { item: t('两张停在同一秒的日志', 'Two logs that stop at the same second'), note: t('他们的停在 03:12:07，我们的也停在 03:12:07。谁去碰开关，另一边总会晚一点点。先查线路。', 'Theirs stops at 03:12:07, and so does ours. If somebody had touched a switch, one of us would be a moment behind. I’m having the cables checked.') },
  },
  {
    n: 7,
    about: t('查线队进菇林时是六个人。走到一半，报数报出七个。', 'Six people went into the grove to check the cables. Halfway through they count seven.'),
    brief: [
      crew('查线队报告，线走菇林底下。我们蹲着走，一步一摸。', 'Cable team here. The line runs under the mushrooms. We’re on our knees, feeling our way.', 'worried', 'front'),
      cendeng('几个人？', 'How many are you?', 'calm', 'front'),
      crew('进来六个。……现在数，七个。', 'Six went in. ... I count seven now.', 'worried', 'front'),
      cendeng('别回头。往亮处走。', 'Don’t turn round. Walk towards the light.', 'grave', 'own'),
      recruit('刀螳从头顶跳过来，专挑后排。枪手后面得有人。', 'Mantises jump right over the front and land among the rifles. Somebody ought to stand behind them.', 'worried', 'front'),
      cendeng('它们的核心压着线路的另一头。拿下来，线才查得完。', 'Their core sits on the other end of the cable. Until it’s ours, nobody can check the rest.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'seven', when: { on: 'fell', side: 1, unit: 'mantis' }, lines: [crew('第七个倒了。……是只刀螳，戴着我们的安全帽。', 'Number seven is down. ... It’s a mantis. It was wearing one of our helmets.', 'worried', 'front')] },
      { id: 'acid', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [crew('下雨了。帽子在冒烟。', 'It’s raining. My hat is smoking.', 'worried', 'front')] },
      { id: 'count', when: { on: 'fell', side: 1, unit: 'mantis', n: 20 }, lines: [cendeng('报数。', 'Count off.', 'worried', 'front'), crew('六个。这回是六个。', 'Six. This time it’s six.', 'glad')] },
      { id: 'shell', when: { on: 'gift', side: 1 }, lines: [crew('它们孵了一窝。蛋壳还在动……在敲：咚、咚咚。', 'A clutch has hatched. The shells are still moving ... knocking. Knock, knock-knock.', 'worried', 'foe')] },
    ],
    lost: {
      core: [cendeng('线没查完，人先回来。', 'Leave the cable. Come back, all of you.', 'grave'), cendeng('刀螳爱落在后排。步枪队里的盾卫缠得住它们，多派几队。', 'Mantises like to land at the back. The shield guards in a rifle squad can hold them, so send more squads.', 'calm')],
      burnt: [crew('线皮都烤软了。……先撤。', 'Even the cable’s going soft in this heat. ... We’re pulling out.', 'worried'), cendeng('风暴里，被堵在家门口的先着火。早点把它们推回林子那头。', 'In a star storm, whoever is pinned to their own door burns first. Push them back through the grove sooner.', 'calm')],
    },
    won: [
      { heard: 'shell', lines: [
        crew('线从头到尾是好的。蛋壳我揣兜里了，还在敲。', 'The cable is sound from end to end. I put one of the shells in my pocket. It’s still knocking.', 'calm'),
        cendeng('敲给我听听。', 'Let me hear it.', 'calm'),
        cendeng('……像有人在门外等。', '... Like somebody waiting outside a door.', 'worried'),
      ] },
      { lines: [
        crew('回来了，六个。线是好的，一根没断。', 'All six of us are back. The cable’s fine. Not a single break.', 'glad'),
        cendeng('那灯怎么不亮？', 'Then why are the lamps dark?', 'worried'),
        crew('不知道。不过我们捡到个东西，会敲。', 'No idea. But we found something. It knocks.', 'calm'),
      ] },
    ],
    page: { item: t('一片会敲拍子的蛋壳', 'A piece of eggshell that knocks'), note: t('放在桌上，它敲：咚、咚咚。我跟着敲了一遍，它停下来，又敲了一遍，像在说我敲错了。冰原岗哨说，那边亮了。', 'Put it on the table and it goes knock, knock-knock. I knocked along. It stopped, then did it once more, as if I’d got it wrong. The outpost on the ice reports a light.') },
  },
  {
    n: 8,
    about: t('冰面亮了三次。第四次，光扫过了岗亭。', 'The ice lit up three times. The fourth time, the light passed over the gatehouse.'),
    brief: [
      crew('冰原岗哨报告，冰面亮了三次。', 'Ice outpost here. The ice has lit up three times.', 'worried', 'field'),
      crew('第四次了，正从岗亭上扫过去！', 'There goes the fourth. It’s passing right over the gatehouse!', 'worried', 'own'),
      cendeng('把探照灯关了。等等，我们没有那么大的灯。', 'Switch off that searchlight. Wait. We don’t have one that big.', 'grave', 'own'),
      recruit('那是谁的？', 'Then whose is it?', 'worried', 'foe'),
      crew('不知道。它飞得高，影子很薄，照过的冰上都留一道沟。', 'No idea. It flies high, its shadow is thin, and wherever it shines there’s a trench in the ice.', 'worried', 'foe'),
      cendeng('它们的核心在冰那头。拿下来，我亲自去关灯。', 'Their core is across the ice. Take it, and I’ll go and switch that thing off myself.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'report', when: { on: 'scan', foe: 'sunship' }, must: true, lines: [crew('报告出来了：日轮舰。飞得高，甲薄得像纸。', 'The report’s in: sunships. They fly high, and their hulls are as thin as paper.', 'calm', 'foe'), crew('够得着的：导弹手、步枪手、雨燕炮艇、防空导弹架。', 'What can reach them: rocketeers, rifles, Swift gunships, missile racks.', 'calm')] },
      { id: 'lamp', when: { on: 'fell', side: 1, unit: 'sunship', by: 'rocketeer' }, lines: [crew('灯掉下来了。看清楚了，是艘船。', 'The lamp has come down. I can see it now. It’s a ship.', 'worried', 'front')] },
      { id: 'dark', when: { on: 'fell', side: 1, unit: 'sunship', by: 'trooper' }, lines: [crew('步枪把那盏灯打灭了。冰上黑了一块。', 'The rifles have shot one of those lamps out. There’s a dark patch on the ice.', 'calm', 'front')] },
      { id: 'portholes', when: { on: 'fell', side: 1, unit: 'sunship', by: 'sniper' }, lines: [crew('狙击手说，那盏灯上有舷窗。', 'Our sniper says that lamp had portholes.', 'worried', 'front')] },
      { id: 'deck', when: { on: 'fell', side: 1, unit: 'sunship', by: 'swift' }, lines: [crew('雨燕凑近看了：甲板上有人在收灯笼。', 'The Swifts had a closer look. Somebody on deck was taking in the lanterns.', 'worried', 'front')] },
      { id: 'bridge', when: { on: 'cast', side: 1, id: 'lightbridge' }, lines: [crew('冰上多了一座光做的桥。他们排着队走下来了。', 'There’s a bridge of light on the ice, and they’re coming down it in single file.', 'worried', 'front')] },
      { id: 'ice', when: { on: 'captured', side: 0, site: 'ore' }, lines: [crew('晶矿拿下了。冰底下冻着一角纸，正在化。', 'We have the vein. There’s a corner of paper frozen into the ice. We’re thawing it out.', 'calm', { site: 'ore' })] },
    ],
    lost: {
      core: [cendeng('它还在上面照着。它一照，我们只能趴下。', 'It’s still up there, shining. And while it shines, all we can do is lie flat.', 'grave'), cendeng('够得着天的人，得一开始就派。', 'Whoever can reach the sky has to go out from the start.', 'calm')],
      burnt: [crew('恒星比那盏灯还亮。冰都化了。', 'The star’s brighter than that lamp now. The ice is melting.', 'worried'), cendeng('前线离家越近，核心烧得越快。往前推，别等。', 'The closer the front is to home, the faster our core burns. Push forward. Don’t wait.', 'calm')],
    },
    won: [
      { heard: 'lamp', lines: [
        cendeng('船上的人呢？', 'What about the people on board?', 'worried'),
        crew('都下来了。有一个一直在问，灯还修不修得好。', 'All off. One of them keeps asking whether the lamp can be mended.', 'calm'),
        cendeng('……说实话，我也想问。', '... To be honest, I’d like to know that, too.', 'worried'),
      ] },
      { mark: { k: 'fell', side: 1, id: 'sunship' }, lines: [
        cendeng('掉下来的那盏，我去看了。有船舵，有铺位，还有晾着的衣服。', 'I went to look at the one that came down. It has a helm, bunks, and washing on a line.', 'calm'),
        cendeng('那不是灯。上面住着人。', 'That’s no lamp. People live up there.', 'worried'),
      ] },
      { lines: [
        crew('它们掉头了，一艘没沉。', 'They’ve turned round. Not one of them went down.', 'calm'),
        cendeng('没沉就好。我还想问问，那么大的灯是怎么挂上去的。', 'Good. I wanted to ask how you hang a lamp that size.', 'warm'),
      ] },
    ],
    missed: {
      report: [crew('补一句：天上那种叫日轮舰。飞得高，甲很薄，导弹手够得着。', 'One thing more: those are called sunships. High up, thin hulls, and rocketeers can reach them.', 'calm')],
      ice: [crew('收队的时候看见的：冰底下冻着一角纸。', 'Something we saw on the way back: a corner of paper, frozen into the ice.', 'calm')],
    },
    page: { item: t('一张贴着冰霜的借条碎片', 'A scrap of an IOU, still covered in frost'), note: t('上面写着「借光」，落款只剩半个手印，左手的。我拿自己的比了比，一样大。备用电源接好了，接下来给门充电。', 'It says “light, on loan”. All that’s left of the signature is half a left hand. I held mine against it. Same size. The spare power is connected. Next, the gate.') },
  },
  {
    n: 9,
    about: t('星门要充四分半钟。一通电，值班室的旧录音机自己转了起来。', 'The gate needs four and a half minutes of charge. As soon as the power is on, the old recorder in the guardroom starts to turn.'),
    brief: [
      tape('……喂……听得见……吗……', '... hello ... can you ... hear ...', 'calm', 'own'),
      crew('一通电，值班室那台旧录音机自己转起来了。', 'The moment we had power, the old recorder in the guardroom started up by itself.', 'worried', 'own'),
      cendeng('门充一分，它就多说一点。四分半钟，让它说完。', 'The further the gate charges, the more it says. Four and a half minutes. Let it finish.', 'calm', 'own'),
      crew('暗械推着引力炮车来了，要把门整扇吸走。', 'Machines are coming down the road with gravity guns. They mean to drag the whole gate away.', 'worried', 'foe'),
      cendeng('守满时间就行。先拿下它们的核心，也行。', 'Hold out until it’s full. Or take their core first. Either will do.', 'grave', 'foe'),
      crew('房子坏两座以内，我自己修。再多就得写报告了。', 'Up to two buildings I can mend myself. Any more, and I have to write a report.', 'amused', 'own'),
    ],
    calls: [
      { id: 'roll', when: { on: 'charge', at: .1 }, lines: [tape('……都到了吗……报数……', '... everybody here? ... count off ...', 'calm', 'own')] },
      { id: 'four', when: { on: 'charge', at: .25 }, lines: [tape('……一……二……三……四……', '... one ... two ... three ... four ...', 'calm', 'own'), crew('四个声音，四种嗓子。', 'Four voices, and no two alike.', 'worried')] },
      { id: 'behind', when: { on: 'charge', at: .38 }, lines: [crew('磁带卡住了，可是还有人在敲：咚、咚咚。', 'The tape’s stuck, and still somebody goes knock, knock-knock.', 'worried', 'own'), crew('是从门后面传来的。', 'It’s coming from behind the gate.', 'grave')] },
      { id: 'yours', when: { on: 'charge', at: .6 }, lines: [tape('……灯……就交给你们了……', '... the lamps ... are yours now ...', 'warm', 'own')] },
      { id: 'next', when: { on: 'charge', at: .85 }, lines: [tape('……下一班……', '... the next shift ...', 'warm', 'own'), crew('又卡住了。', 'Stuck again.', 'worried')] },
      { id: 'hole', when: { on: 'cast', side: 1, id: 'blackhole' }, lines: [crew('那边开了个黑洞。磁带差点被它拽走。', 'They’ve opened a black hole. It nearly had the tape.', 'worried', 'front')] },
      { id: 'half', when: { on: 'core', side: 0, below: .5 }, lines: [crew('核心掉了一半！录音机我抱着呢。', 'Half the core is gone! I’ve got the recorder in my arms.', 'worried', 'own')] },
    ],
    lost: {
      core: [cendeng('录音停在半句话上。', 'The recording stopped in the middle of a sentence.', 'grave'), crew('引力炮车怕导弹，也怕锤子。别等它们到了门口再派。', 'Rockets hurt a gravity gun, and so do hammers. Don’t wait until they’re at the gate.', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        crew('充满了。磁带也转到头了。', 'Fully charged. And the tape has run out.', 'glad'),
        cendeng('最后一句是「下一班」。后面呢？', 'The last words were “the next shift”. And then?', 'worried'),
        crew('后面是空的。机器还在转。', 'Then it’s blank. It’s still turning, though.', 'calm'),
      ] },
      { lines: [
        crew('暗械撤了。剩下的电，门自己慢慢充满的。', 'The machines have gone. The gate took its time with the rest of the charge.', 'calm'),
        tape('……好……那就……下一班……', '... good ... so then ... the next shift ...', 'warm'),
        cendeng('下一班怎么了？', 'The next shift what?', 'worried'),
      ] },
    ],
    missed: {
      four: [crew('磁带倒回去听了：四个人在报数，没有两个嗓子一样。', 'I’ve wound the tape back. Four people are counting off, and no two voices are alike.', 'calm')],
      behind: [crew('还有件怪事。录音机关着，门后面有人在敲：咚、咚咚。', 'One more odd thing. The recorder was off, and behind the gate somebody went knock, knock-knock.', 'worried')],
    },
    page: { item: t('一盘转到头的旧磁带', 'An old tape, run to its end'), note: t('四个人报数，四种嗓子。第五个没出声，只敲了三下。桌上的杯子在抖。不是我碰的。', 'Four people count off, in four different voices. The fifth says nothing and knocks three times. The cup on my desk is rattling. I’m not touching it.') },
  },
  {
    n: 10,
    about: t('桌上的杯子自己会走。地震仪说，震源长了腿。', 'The cups walk across the table by themselves. According to the seismograph, the epicentre has legs.'),
    brief: [
      recruit('我的杯子自己走到桌边去了。', 'My cup has walked to the edge of the table. All by itself.', 'worried', 'own'),
      crew('地震仪画满了三卷纸。震源在高地上，正往这边挪。', 'The seismograph has filled three rolls. The epicentre’s up on the heights, and it’s moving this way.', 'worried', 'front'),
      cendeng('震源不会挪。', 'Epicentres don’t move.', 'calm', 'front'),
      crew('这个会。它长了腿。', 'This one does. It has legs.', 'worried', 'foe'),
      cendeng('那就别等它进门。它们的核心在高地那头，先过去。', 'Then we won’t wait for it to come in. Their core is on the far side of the heights. We go there first.', 'grave', 'foe'),
      cendeng('今晚陨石也多。听见哨声，抬头。', 'There are meteors about as well. When you hear a whistle, look up.', 'calm', 'field'),
    ],
    calls: [
      { id: 'egg', when: { on: 'sky', id: 'belt' }, lines: [crew('掉下来一块。热的，能煎蛋。', 'Here comes one. Hot enough to fry an egg on.', 'amused', 'front')] },
      { id: 'yawn', when: { on: 'cast', side: 1, id: 'meteorrain' }, lines: [laoshan('嗯——', 'Mmmm ...', 'calm', 'front'), crew('那不是炮声。是一声哈欠。', 'That was no gun. That was a yawn.', 'worried')] },
      { id: 'near', when: { on: 'front', behind: .3 }, lines: [cendeng('离门只剩这点路了。……杯子别管了。', 'That’s all the road we have left. ... Never mind the cup.', 'worried', 'front')] },
      { id: 'out', when: { on: 'fell', side: 1, unit: 'volcano' }, lines: [crew('火山熄了一座。旁边的蹲下来，给它盖了点土。', 'One volcano has gone out. The one beside it knelt down and covered it with earth.', 'calm', 'front')] },
      { id: 'paper', when: { on: 'scan', foe: 'volcano' }, lines: [crew('报告里夹着一条旧记录：三点十一分，高地震了一下。', 'There’s an old entry in the report. 3:11, one tremor on the heights.', 'calm', 'foe'), cendeng('灯是三点十二分灭的。', 'The lamps went out at 3:12.', 'worried')] },
    ],
    lost: {
      core: [recruit('杯子掉地上了。', 'The cup fell off.', 'worried'), cendeng('火山兽隔着老远就砸。雨燕飞得过去，狙击手也够得着。', 'Volcano beasts throw from a long way off. The Swifts can fly to them, and snipers can reach them.', 'calm')],
      burnt: [laoshan('……烫。', '... Hot.', 'worried'), crew('连山都喊烫了。下次趁恒星没发作，先翻过高地。', 'Even the hill says so. Next time let’s be over the heights before the star starts.', 'calm')],
    },
    won: [
      { heard: 'paper', lines: [
        cendeng('三点十一分那一下，对过了吗？', 'That tremor at 3:11. Have you checked it?', 'calm'),
        crew('对过了。比灯灭早五十多秒。不是炮，是有人翻身。', 'I have. Fifty-odd seconds before the lamps. It wasn’t a gun. Somebody rolled over in bed.', 'calm'),
        cendeng('……有人比警报先醒。', '... So somebody was awake before the alarm.', 'worried'),
      ] },
      { lines: [
        crew('三卷纸对完了。头一下在三点十一分，灯还亮着。', 'I’ve been through all three rolls. The first tremor came at 3:11. The lamps were still on.', 'calm'),
        cendeng('灯还亮着，谁会醒？', 'Who wakes up while the lamps are still on?', 'worried'),
        laoshan('嗯。', 'Mm.', 'calm'),
      ] },
    ],
    page: { item: t('一卷地震仪的纸', 'A roll of paper from the seismograph'), note: t('三点十一分，山翻了个身。三点十二分，灯灭。先醒的那个，也许知道是什么吵醒了它。回来一看，墙上少了六只钟。', '3:11, the hill rolled over. 3:12, the lamps went out. Whoever woke first may know what woke it. Back here, six clocks are gone from the wall.') },
  },
  {
    n: 11,
    about: t('值班室少了六只钟。陨坑里多了一地的卵，孵得比人数得快。', 'Six clocks are missing from the guardroom, and the crater is full of eggs that hatch faster than anyone can count.'),
    brief: [
      cendeng('值班室少了六只钟。钉子都还在墙上。', 'Six clocks are missing from the guardroom. The nails are still in the wall.', 'grave', 'own'),
      recruit('陨坑里全是卵。我数到三百，前面的已经孵出来了。', 'The crater’s full of eggs. I got to three hundred, and by then the first ones had hatched.', 'worried', 'front'),
      crew('大的那几只在产卵。圆的会滚，一碰就炸。', 'The big ones lay. The round ones roll, and they go off when you touch them.', 'worried', 'foe'),
      cendeng('先找产卵的。小的打不完。', 'Look for the ones that lay. There’s no end to the little ones.', 'calm', 'foe'),
      cendeng('它们的核心在坑那边，孵化室也在。进去以后，脚步放轻。', 'Their core is across the crater, and so is the hatchery. Once you’re in, walk softly.', 'warm', 'foe'),
    ],
    calls: [
      { id: 'pop', when: { on: 'fell', side: 1, unit: 'popper', n: 12 }, lines: [recruit('它朝我滚过来的时候，还挺可爱的。', 'It was rather sweet, the way it rolled towards me.', 'worried', 'front')] },
      { id: 'lamp', when: { on: 'came', unit: 'larva', side: 1 }, lines: [crew('刚孵出来的，先抬头找灯。没找着，才朝我们跑。', 'The new ones look up for a lamp first. Only when there isn’t one do they run at us.', 'worried', 'front')] },
      { id: 'mother', when: { on: 'fell', side: 1, unit: 'brood' }, lines: [crew('产卵的倒了一只。小的没跑，围着它站了一圈。', 'One of the mothers is down. The little ones didn’t run. They’re standing round her.', 'worried', 'front')] },
      { id: 'tick', when: { on: 'front', beyond: .5 }, lines: [crew('坑那边有钟在响，好几只。没有一只走得准。', 'There are clocks ticking over there. Several of them, and not one keeps time.', 'worried', 'foe')] },
    ],
    lost: {
      core: [recruit('我数到一千，它们还没孵完。', 'I counted to a thousand, and they were still hatching.', 'worried'), cendeng('产卵的虫母怕狙击手，也怕重炮。先让它们停下。', 'A sniper can stop a brood mother, and so can a Judgement gun. Deal with whoever lays first.', 'calm')],
      burnt: [recruit('热得连卵都往阴凉里滚。', 'It’s so hot that even the eggs are rolling into the shade.', 'worried'), cendeng('拖过八分钟，两边的核心都会着。坑得早点过。', 'After eight minutes both cores catch fire. We have to cross that crater sooner.', 'calm')],
    },
    won: [
      { heard: 'tick', lines: [
        recruit('找到了，六只钟，挂在卵中间。', 'Found them. All six, hanging among the eggs.', 'glad'),
        cendeng('几点？', 'What do they say?', 'calm'),
        recruit('三点零九，三点十分……没有一只走过三点十二分。', 'Nine past three, ten past ... Not one of them has got as far as twelve past.', 'worried'),
      ] },
      { lines: [
        recruit('孵化室里挂着六只钟，是我们的。', 'There are six clocks in the hatchery. They’re ours.', 'calm'),
        cendeng('它们要钟干什么？', 'What do they want with clocks?', 'worried'),
        recruit('好像是哄卵用的。每一只都让人拨慢了。', 'I think they’re for the eggs. Somebody has slowed down every single one.', 'worried'),
      ] },
    ],
    page: { item: t('一只走得很慢的小挂钟', 'A small wall clock that runs very slow'), note: t('六只都让人拨慢了。钟不到三点十二分，歌就还没停，卵就还能睡。我没拨回来。桥那头来了一长串灯，像是夜班。', 'Somebody has slowed all six. As long as they don’t reach 3:12, the song hasn’t stopped, and the eggs can sleep. I left them as they were. A long row of lights beyond the bridges. It looks like the night shift.') },
  },
  {
    n: 12,
    about: t('夜班总算来了，推着重炮。两边都说，灯是对方关的。', 'The night shift is here at last, with cannons. Each shift says the other turned off the lamps.'),
    brief: [
      crew('夜班到岗。路上堵了六个钟头。你们怎么还没走？', 'Night shift, reporting. The road was jammed for six hours. Why are you lot still here?', 'calm', 'foe'),
      cendeng('十点的岗，现在四点二十。人没到齐，我就没走。', 'You were due at ten. It’s twenty past four. You weren’t all here, so I didn’t leave.', 'grave', 'own'),
      crew('那三点十二分，开关在谁手边？', 'So who was standing by the switch at 3:12?', 'grave', 'foe'),
      cendeng('我。可我没碰。', 'I was. I didn’t touch it.', 'worried', 'own'),
      recruit('他们推了重炮来。桥就两座，又窄，炮一响没处躲。', 'They’ve brought cannons. There are two bridges, both of them narrow, and nowhere to hide.', 'worried', 'front'),
      cendeng('先拿下他们的核心，再请他们坐下。茶我还热着。', 'First we take their core. Then we ask them to sit down. I’ve kept the tea warm.', 'warm', 'foe'),
    ],
    calls: [
      { id: 'same', when: { on: 'cast', side: 1, id: 'orbital' }, lines: [recruit('他们也叫轨道上那门炮！', 'They’re calling the same gun in orbit!', 'worried', 'front'), cendeng('就那一门，两边的电话都接。', 'There’s only the one. It takes calls from both of us.', 'amused')] },
      { id: 'roster', when: { on: 'captured', side: 0, site: 'ore' }, lines: [recruit('矿上贴着他们的值班表。每一格都签了，就一格空着。', 'Their roster is up on the wall here. Every box is signed but one.', 'calm', { site: 'ore' }), cendeng('哪一格？', 'Which one?', 'calm'), recruit('接班人。', 'The relief.', 'worried')] },
      { id: 'pushed', when: { on: 'fell', side: 1, unit: 'cannon' }, lines: [crew('那门炮我们推了六个钟头！', 'We pushed that cannon for six hours!', 'worried', 'front')] },
      { id: 'breakfast', when: { on: 'core', side: 0, below: .7 }, lines: [crew('白班，别撑了。我们带了早饭。', 'Give it up, day shift. We brought breakfast.', 'warm', 'own')] },
      { id: 'cold', when: { on: 'core', side: 1, below: .5 }, lines: [crew('行了行了，再打饭就凉了。', 'All right, all right. The food’s getting cold.', 'worried', 'foe')] },
    ],
    lost: {
      core: [crew('白班下班了。钥匙放门口就行。', 'Day shift, you can go home. Just leave the key by the door.', 'calm'), cendeng('重炮打不着贴身的人。锤兵靠上去，狙击手专找它们。', 'A cannon can’t hit what stands right beside it. Send the hammers up close, and let the snipers look for the guns.', 'calm')],
      burnt: [crew('这么大的太阳，夜班不上了。', 'Broad daylight. This isn’t what the night shift signed up for.', 'worried'), cendeng('过桥太晚了。恒星风暴先烧的，是缩在桥后面的那边。', 'We crossed the bridges too late. The star burns whoever hangs back behind them first.', 'calm')],
    },
    won: [
      { heard: 'roster', lines: [
        cendeng('你们那张表，接班人是空的。', 'There’s no relief on that roster of yours.', 'calm'),
        crew('空着是因为……我们以为接班的是你们。', 'That’s because ... we thought it was you.', 'worried'),
        cendeng('我们也以为是你们。', 'And we thought it was you.', 'worried'),
      ] },
      { lines: [
        crew('这是我们的值班表，签过字的。', 'Here’s our roster. Signed.', 'calm'),
        cendeng('这是我们的，也签过。', 'Here’s ours. Signed as well.', 'calm'),
        crew('……接班人那一格，两张都空着。', '... The box for the relief is empty on both.', 'worried'),
        cendeng('先喝茶。', 'Have some tea first.', 'warm'),
      ] },
    ],
    page: { item: t('两张签过字的值班表', 'Two signed rosters'), note: t('白班写着「交给夜班」，夜班写着「交给下一班」。下一班是谁，两边都没写。冰谷里来了台机器，说要拆门。', 'Ours says: hand over to the night shift. Theirs says: hand over to the next shift. Who that is, neither of them says. A machine has turned up in the ice valley. It says it’s here to take down the gate.') },
  },
  {
    n: 13,
    about: t('检修机拿着图纸上门，要把坏门整扇拆走。灯芯却刚刚发红。', 'An inspection machine arrives with plans to take the broken gate apart, just as the wick begins to glow.'),
    brief: [
      lingqi('故障代码 0312。处理意见：整扇拆除。', 'Fault code 0312. Recommended action: remove entire gate.', 'calm', 'foe'),
      cendeng('灯芯刚发红。再等五分半钟。', 'The wick has just begun to glow. Give it five and a half minutes.', 'worried', 'own'),
      lingqi('手册里没有「再等」。请站到黄线后面。', 'The manual has no entry for “wait”. Please stand behind the yellow line.', 'calm', 'foe'),
      recruit('拆解者、静滞机、引力炮车……它们真带了黄线来。', 'Dismantlers, stasis engines, gravity guns ... They actually brought a yellow line.', 'worried', 'front'),
      cendeng('守满五分半，灯芯就能着。先拿下它们的核心，也算数。', 'If we hold for five and a half minutes, the wick will catch. Taking their core first counts as well.', 'calm', 'own'),
      cendeng('房子让它们拆两座，不要紧。门上的螺丝，一颗都不行。', 'They may have two of the buildings. Of the gate, not a single screw.', 'grave', 'own'),
    ],
    calls: [
      { id: 'frozen', when: { on: 'frozen', side: 0 }, lines: [recruit('我动不了了。……哦，又能动了。', 'I can’t move. ... Oh. Now I can.', 'worried', 'front')] },
      { id: 'claw', when: { on: 'fell', side: 1, unit: 'crane' }, lines: [crew('拆解者倒了一台。爪子里还攥着一卷图纸。', 'A dismantler is down. It’s still clutching a roll of plans.', 'calm', 'front')] },
      { id: 'warm', when: { on: 'charge', at: .3 }, lines: [lingqi('灯芯温度上升。与图纸不符。', 'Wick temperature rising. This does not match the plans.', 'calm', 'own')] },
      { id: 'doubt', when: { on: 'charge', at: .6 }, lines: [lingqi('重新测量。……图纸可能有误。', 'Measured again. ... The plans may be wrong.', 'worried', 'own')] },
      { id: 'minute', when: { on: 'charge', at: .85 }, lines: [lingqi('建议：再等一会儿。', 'Recommendation: wait a little longer.', 'calm', 'own'), lingqi('……手册里没有这一条。', '... The manual has no such entry.', 'worried')] },
      { id: 'sign', when: { on: 'razed', side: 0 }, lines: [lingqi('已拆除一座。请在此签字。', 'One building removed. Please sign here.', 'calm', 'own'), recruit('我才不签！', 'I will not!', 'worried')] },
    ],
    lost: {
      core: [lingqi('现场清理完毕。黄线已收回。', 'Site cleared. Yellow line rolled up.', 'calm'), cendeng('拆解者会把人夹起来扔。导弹手站得远，打它正好。', 'Dismantlers pick people up and throw them. Rocketeers can hit them from a safe distance.', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        crew('灯芯着了！就比火柴头大一点。', 'The wick has caught! It’s hardly bigger than a match head.', 'glad'),
        lingqi('亮度不足。', 'Insufficient brightness.', 'calm'),
        lingqi('……但确实是亮的。', '... It is, however, light.', 'warm'),
      ] },
      { lines: [
        lingqi('检修队撤场。图纸遗留一卷，请妥善保管。', 'Crew withdrawing. One roll of plans left on site. Please look after it.', 'calm'),
        recruit('它们是忘了，还是故意的？', 'Did they forget it, or did they leave it?', 'calm'),
        cendeng('机器不忘事。', 'Machines don’t forget.', 'warm'),
      ] },
    ],
    page: { item: t('一卷磨破了角的图纸', 'A roll of plans with a worn corner'), note: t('每张右下角都有一行小字：「等待下一班」。画图纸的机器，也在等人来换它。菇林那边亮起来了，亮光在走路。', 'In the corner of every sheet, very small: “Waiting for the next shift”. Whoever drew these was waiting to be relieved as well. There are lights in the grove. They’re walking.') },
  },
  {
    n: 14,
    about: t('光辉族把灯塔一座座送上门来，要照一照是谁碰过灯座。', 'The Radiants march their lighthouses up to the gate, to see whose hands have been on the lamp base.'),
    brief: [
      recruit('那座灯塔，刚才不是在左边吗？', 'That lighthouse. Wasn’t it further to the left just now?', 'worried', 'foe'),
      cendeng('都在走。腿比菇伞还高。', 'They’re all walking. On legs taller than the mushrooms.', 'grave', 'foe'),
      xianzhao('贵方没有灯，我方只好把灯塔送上门来。', 'Since you have no lamps, we are delivering some lighthouses to your door.', 'calm', 'foe'),
      xianzhao('照一照，就知道谁的手碰过灯座。', 'A little light will show whose hands have been on that lamp base.', 'calm', 'own'),
      cendeng('门口照得这么亮，几里外都看得见。什么都会找过来。', 'Lit up like that, the gate can be seen for miles. By anything that’s out there.', 'worried', 'own'),
      crew('星尘也要来了。一刮起来，谁都看不远。', 'And there’s star dust on the way. Once it blows, nobody sees very far.', 'worried', 'front'),
      cendeng('拿下他们的核心，灯塔自己会停。', 'Take their core, and the lighthouses will stop by themselves.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'dust', when: { on: 'sky', id: 'dust' }, lines: [crew('起尘了。灯塔看不见了，只看得见影子。', 'Here comes the dust. The lighthouses are gone. Only their shadows are left.', 'worried', 'front'), cendeng('影子往哪边倒？', 'Which way do they fall?', 'calm')] },
      { id: 'hands', when: { on: 'cast', side: 1, id: 'sunstorm' }, lines: [xianzhao('请各位看这边。手都举起来，让我看看。', 'This way, everybody, please. Hands up, so that I may see them.', 'calm', 'front')] },
      { id: 'shadow', when: { on: 'fell', side: 1, unit: 'beacon' }, lines: [crew('倒了一座灯塔。影子扫过来，正好停在灯座上。', 'One of the lighthouses is down. Its shadow swept round and stopped right on our lamp base.', 'worried', 'front'), cendeng('别动。那儿有个印子。', 'Nobody move. There’s a mark there.', 'grave')] },
      { id: 'relit', when: { on: 'revived', side: 1 }, lines: [crew('躺下的又站起来了。他们有人挨个儿点火。', 'The ones who fell are getting up. Somebody over there goes round and relights them.', 'worried', 'front')] },
    ],
    lost: {
      core: [xianzhao('很抱歉。照得太亮，反而什么都没看清。', 'I am so sorry. It was far too bright. We could not see a thing.', 'worried'), cendeng('灯塔怕导弹，也怕狙击手。别等它们走到门口。', 'Lighthouses can’t take rockets, or snipers. Don’t wait until they’re standing at the gate.', 'calm')],
      burnt: [xianzhao('这下真的够亮了。', 'Now there really is enough light.', 'worried'), cendeng('亮得都着火了。下次早点穿过菇林，别在家门口等天亮。', 'Enough to set us on fire. Next time we get through the grove early and don’t sit at home until it’s light.', 'calm')],
    },
    won: [
      { heard: 'shadow', lines: [
        cendeng('灯座上有个手印。不是守门人的，指头太长，还在发光。', 'There’s a handprint on the base. It isn’t one of ours. The fingers are too long, and it glows.', 'worried'),
        xianzhao('是我方的。可我方从没靠近过灯座。', 'It is one of ours. And yet none of us has ever been near that base.', 'worried'),
        cendeng('那是谁按的？', 'Then who left it?', 'grave'),
      ] },
      { lines: [
        cendeng('尘落了。灯座边上露出一个手印，细长的，会发光。', 'The dust has settled. There’s a handprint on the rim of the base. Long, thin. It glows.', 'worried'),
        xianzhao('……像我祖母的手。', '... It looks like my grandmother’s hand.', 'worried'),
      ] },
    ],
    page: { item: t('一张拓下来的手印', 'A rubbing of a handprint'), note: t('指头细长，拓在纸上还会发亮。他们说没碰过，手印说碰过。我谁也没抓，先收着。门后面又有声音，今晚听得出是在唱。', 'Long, thin fingers. It glows even on paper. They say they never touched it. The print says they did. I’ve arrested nobody. I’m keeping it. There’s a voice behind the gate again. Tonight you can tell that it’s singing.') },
  },
  {
    n: 15,
    about: t('门后有歌声，一整窝虫都往门里挤。可灯没亮，门后面没有地。', 'There is singing behind the gate, and a whole nest wants in. But the lamp is out, and there is no ground behind that gate.'),
    brief: [
      xiaohui('让开让开，歌在里面！你们听，就在门后面！', 'Move, move, the song’s in there! Listen, it’s right behind the gate!', 'glad', 'foe'),
      cendeng('我听见了。可灯没亮。', 'I hear it. But the lamp isn’t lit.', 'worried', 'own'),
      cendeng('灯没亮，门后面就没有地。踩出去，没有底。', 'No lamp, no ground behind the gate. One step, and you never stop falling.', 'grave', 'own'),
      xiaohui('骗人。有人唱歌的地方，就站得住。', 'Liar. Where somebody’s singing, there’s somewhere to stand.', 'amused', 'foe'),
      crew('整窝都来了。巨锹王开路，毒蜂在上面。', 'The whole nest is here. Stag kings in front, wasps above.', 'worried', 'foe'),
      cendeng('拦住它们，一只也别掉下去。拿下它们的核心，我就能去点灯。', 'Stop them. Not one of them may fall. Once we have their core, I can go and light the lamp.', 'grave', 'foe'),
    ],
    calls: [
      { id: 'dent', when: { on: 'fell', side: 1, unit: 'stag' }, lines: [crew('巨锹王倒了。地上的坑，够停一辆车。', 'The stag king is down. You could park a car in that dent.', 'calm', 'front')] },
      { id: 'beat', when: { on: 'gift', side: 1 }, lines: [xiaohui('又孵了一窝！出来头一件事，就是找拍子。', 'Another clutch! First thing out of the shell, they look for the beat.', 'glad', 'foe')] },
      { id: 'near', when: { on: 'front', behind: .35 }, lines: [xiaohui('我都听见歌词了！', 'I can hear the words!', 'glad', 'front'), cendeng('别再往前了。求你。', 'Please. Not one step further.', 'worried')] },
      { id: 'pushed', when: { on: 'front', beyond: .6 }, lines: [xiaohui('别推呀！歌都听不清了！', 'Stop pushing! I can’t hear the song any more!', 'worried', 'front')] },
      { id: 'crack', when: { on: 'core', side: 0, below: .75 }, lines: [cendeng('门震开一道缝。外面……什么都没有。', 'The gate has opened a crack. Out there ... there’s nothing.', 'grave', 'own')] },
    ],
    lost: {
      core: [cendeng('门开了一道缝。我们几个用背顶着，还能顶一会儿。', 'The gate is open a crack. A few of us have our backs against it. We can hold it for a little while.', 'grave'), crew('毒蜂先到，巨锹王后到。导弹手两样都打得动。', 'The wasps get here first, then the stag kings. Rocketeers can deal with both.', 'calm')],
      burnt: [cendeng('两边都在烧，门也在烧。', 'Both sides are burning, and so is the gate.', 'grave'), crew('别在长堤上耗。谁往前推了，谁烧得慢。', 'Don’t get stuck on the causeway. Whoever has pushed forward burns more slowly.', 'calm')],
    },
    won: [
      { heard: 'pushed', lines: [
        xiaohui('你们推我们，是怕我们掉下去？', 'You were pushing so that we wouldn’t fall?', 'worried'),
        cendeng('嗯。', 'Yes.', 'calm'),
        xiaohui('……那你早说呀。', '... You could have said so.', 'worried'),
        cendeng('我说了。歌太响。站着别动，我去点灯。', 'I did. The song was too loud. Stay where you are. I’ll light the lamp.', 'warm'),
      ] },
      { lines: [
        cendeng('都站着别动。我去点灯。', 'Everybody, stand still. I’m going to light the lamp.', 'calm'),
        xiaohui('快点快点！副歌要来了！', 'Hurry, hurry! It’s nearly the chorus!', 'glad'),
        cendeng('……火柴我带了二十年，头一回用。', '... I’ve carried these matches for twenty years. Never had to use one.', 'worried'),
      ] },
    ],
    page: { item: t('一块擦过灯座的抹布', 'The cloth that wiped the lamp base'), note: t('灰擦掉，底下有印子。我数了两遍，和交班簿上的格子一样多。', 'I wiped off the dust. There are marks underneath. I counted them twice: as many as there are boxes in the shift book.') },
  },
]
