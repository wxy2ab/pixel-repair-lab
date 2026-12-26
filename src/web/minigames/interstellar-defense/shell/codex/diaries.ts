// What the five of the night shift have written down for themselves, between one battle and the next. A page opens once its writer has got
// there: some battles of the own campaign, the lamp, and the last watch of all. Nothing in it runs ahead of the story, and nothing in it
// takes for granted that another people's lamp is lit already, because the campaigns can be played in any order.
import type { Voice } from '../../story/types'
import { firstOf, lit, storyOf, TASK_COUNT, type Won } from '../../tasks'
import { t, type RaceId, type Text } from '../../types'
import { titleOf } from './words'

/** What has to be won before a page can be read: nothing, a certain battle of the campaign, all ten of them, or the very last task. */
export type Until = 'start' | 1 | 3 | 5 | 7 | 10 | 'lamp' | 'end'
export interface Page { until: Until; title: Text; text: Text }
export interface Diary { race: RaceId; who: Voice; /** What it is written in. */ book: Text; pages: readonly Page[] }

export const opened = (race: RaceId, until: Until, won: Won) => until === 'start' || (until === 'lamp' ? lit(won, race) : !!won[until === 'end' ? TASK_COUNT : firstOf(race) + until - 1])
/** The task that opens a page; of all ten the first one that is still missing. */
export const keyOf = (race: RaceId, until: Until, won: Won = {}): number | null => until === 'start' ? null : until === 'end' ? TASK_COUNT : until === 'lamp' ? storyOf(race).find(n => !won[n]) ?? storyOf(race)[9] : firstOf(race) + until - 1
/** When a closed page can be read. */
export function untilText(race: RaceId, until: Until): Text {
  if (until === 'lamp') return t('这一族的十关主线全打赢，灯点亮以后就能看。', 'It opens when all ten battles of this road are won and the lamp is lit.')
  const { zh, en } = titleOf(keyOf(race, until) ?? 1)
  return t(`打赢${zh}以后就能看。`, `It opens when you have won ${en}.`)
}
const page = (until: Until, title: Text, zh: string, en: string): Page => ({ until, title, text: t(zh, en) })

export const DIARIES: readonly Diary[] = [
  { race: 'human', who: 'cendeng', book: t('不用上交的值夜本', 'The notebook nobody asks for'), pages: [
    page('start', t('三点十二分', 'Twelve Past Three'),
      '二十二点，该交班了。大衣第二颗扣子松了，没缝。夜班没来。\n零点，查门锁，两遍。三点，热茶，第四遍。\n三点十二分，灯灭了。我数过两遍，五盏，一盏没剩。我没碰开关。\n新兵问我怕不怕。我说门关好了。这不算回答，我知道。',
      'Ten o’clock. Time to hand over. The second button of my coat is loose. Haven’t sewn it on. No night shift.\nMidnight. Checked the lock, twice. Three o’clock, warmed the tea. Fourth time.\n3:12, the lamps went out. I counted twice. Five lamps, all five. I didn’t touch the switch.\nThe recruit asked if I was scared. I said the gate was shut. That isn’t an answer. I know.'),
    page(1, t('零七秒', 'Seven Seconds'),
      '三点三十八分，我数的。墙上的钟停了，往后都由我数。\n他们的日志停在零七秒，我们的也是。我又量了一遍从开关到门口的路：十一步，跑着去要四秒。谁也来不及。\n我松了口气，接着又想：要是没人关，那就是它自己灭的。这比有人关更麻烦。',
      '3:38, by my own count. The clock on the wall has stopped, so from now on I do the counting.\nTheir log stops at seven seconds past. So does ours. I paced out the way from the switch to the gate again: eleven steps, four seconds at a run. Nobody could have done it.\nI was relieved. Then I thought: if nobody turned them off, they went out by themselves. That’s worse.'),
    page(3, t('晾衣绳', 'The Washing Line'),
      '三点五十一分。去看了掉下来的那盏灯。舱里六个铺位，被子叠得像从来没人睡过。晾衣绳断了，衣服掉在冰上。\n我捡起来，抖干净，绳子重新接上。打的是我们的结，他们大概解不开。\n借条碎片夹在本子里。落款是一只左手，我比了三回。一样大。\n新兵看见了，没问。',
      '3:51. Went to look at the lamp that came down. Six bunks inside, the blankets folded as if nobody had ever slept in them. The washing line had snapped, and the clothes were on the ice.\nI picked them up, shook them out and tied the line again. It’s one of our knots. They probably won’t get it undone.\nThe scrap of the IOU is in this notebook. It’s signed with a left hand. I’ve held mine against it three times. Same size.\nThe recruit saw, and didn’t ask.'),
    page(5, t('轻点跺脚', 'Stamp More Softly'),
      '四点零二分。三卷地震纸摊在地上，从桌脚铺到门口。头一下在三点十一分，那会儿灯还亮着。山比灯先醒。\n我守了二十年，头一回知道底下有谁在睡觉。以前夜里跺脚取暖，跺得挺响。\n回屋一看，墙上少了六只钟，钉子还在。\n从今晚起，轻点跺。',
      '4:02. Three rolls of seismograph paper on the floor, from the desk leg to the door. The first jolt is at 3:11, with the lamps still on. So the hill was awake before they went out.\nTwenty years on this door, and I never knew anybody was asleep down there. I used to stamp my feet at night to keep warm. Quite hard.\nBack inside, six clocks are gone from the wall. The nails are still there.\nFrom tonight on I’ll stamp more softly.'),
    page(7, t('都没脱大衣', 'Nobody Took Off Their Coat'),
      '四点三十六分。夜班到了，在路上堵了六个钟头。带队的说看见灯灭了，后半程是跑过来的。\n我给他们倒茶。茶已经没什么味道了，没人说。\n两张值班表，接班人那一格都空着。我们以为是他们，他们以为是我们。\n坐下来才发现，两边都没脱大衣。谁都以为自己马上能走。',
      '4:36. The night shift is here. Six hours on the road. Their leader says they saw the lamps go out and ran the second half.\nI poured them tea. There’s no taste left in it. Nobody mentioned that.\nTwo rosters, and on both of them the box for whoever comes next is empty. We thought it was them. They thought it was us.\nOnly when we sat down did I notice that neither side had taken off their coats. Everybody thought they’d be leaving any minute.'),
    page(10, t('待清理', 'To Be Cleaned'),
      '灯着了。火柴用了三根，头两根是手抖。\n灯座底下那圈灰，我在本子上写过「待清理」，写了二十年。今晚擦了。五个手印，只有一个是我们的。\n明天去换杯子。一只宽口的，爪子能捧。一只铁的，磕不坏。再加一只洗脸盆。\n写到这儿才想起来，岗亭的门今晚没锁。算了。',
      'The lamp’s lit. Three matches. The first two were my hand shaking.\nThe dust under the lamp base: I’ve had it down as “to be cleaned” for twenty years. Tonight I cleaned it. Five handprints. Only one is ours.\nTomorrow I’ll get new cups. One with a wide rim, for claws. One in iron that can take a knock. And a washbasin.\nIt only occurs to me now that I never locked the gatehouse tonight. Never mind.'),
    page('lamp', t('不算上班', 'Not on Duty'),
      '夜班敲门，二十二点。今天的茶只热了一遍。\n交代四件事：钥匙，门轴，三点以后冷，茶叶在第二格。新兵说，前三件已经说过四遍。\n我下班了，走到路口。那儿很暗，回头能看见灯。看了一会儿，又走回来，坐在门口。\n下了班，这本子就不用写。只写一行：灯亮着。',
      'The night shift knocked. Ten o’clock. The tea only had to be warmed once today.\nI told them four things: the key, the hinge, it gets cold after three, the tea’s on the second shelf. The recruit says I’ve said the first three four times.\nI went off duty and got as far as the corner. It’s dark there, and when you turn round you can see the lamp. I looked at it for a while. Then I came back and sat down by the door.\nOff duty I needn’t write in this book. So only one line: the lamp’s on.'),
    page('end', t('三点十三分', 'Thirteen Past Three'),
      '墙上的钟走了。三点十三分。我站着看了一整分钟，怕它又停。\n早饭来了六位，椅子五把。我去库房又搬了一把，擦了两遍。\n那行字我念了三遍：下一班到了再走。\n今晚我头一班，零点交给小回。二十年了，这一栏头一回写得出名字。',
      'The clock on the wall is going. 3:13. I stood there and watched it for a whole minute, in case it stopped again.\nSix for breakfast, and five chairs. I fetched another one from the store and wiped it down twice.\nI’ve read that line three times now: Leave when the next shift is here.\nI’m first tonight. At midnight I hand over to Echo. Twenty years, and it’s the first time I’ve had a name to put in that box.'),
  ] },
  { race: 'swarm', who: 'xiaohui', book: t('敲在蛋壳上的日记', 'A diary knocked into eggshells'), pages: [
    page('start', t('我负责听', 'My Job Is Listening'),
      '我叫小回，三个月大，负责听。\n四千颗卵，每颗敲壳的声音都不一样。靠门第三排有一颗老是抢拍，我天天教它：等一下，再敲。\n三点十二分，母后唱到「咚、咚」，没有了。\n大家都说她唱完了。才没有呢！这首歌我听过九十遍，最后还有一下。少一下，我数得出来。',
      'My name’s Echo, I’m three months old, and my job is listening.\nWe’ve got four thousand eggs, and every one of them knocks differently. There’s one in the third row by the door that’s always too early. I tell it every day: wait, then knock.\nAt twelve past three Mother got to “knock, knock”, and then nothing.\nEverybody said she’d finished. She had not! I’ve heard that song ninety times, and there’s one more beat at the end. I can tell when there’s one missing.'),
    page(1, t('四千个名字', 'Four Thousand Names'),
      '到门口了。门是黑的，凉的。我把耳朵贴上去，贴到耳朵也凉了。没声音。\n弦照一直在旁边记东西。我问记什么，弦照说：「噪声，四千处。」我说那是四千个名字！弦照就把「噪声」划掉，问我怎么写。\n我哪会写字。我一个一个敲给弦照听。敲到第六个，弦照说，先记到这儿。',
      'We’re at the gate. It’s dark and it’s cold. I put my ear to it until my ear was cold, too. Nothing.\nXianzhao was writing something down the whole time. I asked what. “Noise, four thousand sources.” I said those are four thousand names! So Xianzhao crossed out “noise” and asked me how they’re spelt.\nHow should I know? I can’t write. I knocked them out, one after the other. At number six Xianzhao said that would do for now.'),
    page(3, t('多了一下', 'One Too Many'),
      '最后一下找着了！就在哨站的录音带里，大炮响的正中间。两厘米长，我让他们放了十七遍。\n咚。\n听见没有？灯都灭了两秒，母后还在唱。她根本没停！\n炮手问我，现在能走了吗。我说能，先把那门炮紧一紧。它响一下，后面要晃三下。多了一下。',
      'Found it! The last beat! It was on the outpost’s tape, right in the middle of the cannon shot. It’s two centimetres long, and I made them play it seventeen times.\nKnock.\nDid you hear that? The lamps had been out for two seconds, and Mother was still singing. She never stopped at all!\nThe gunners asked if they could go now. I said yes, but tighten that cannon first. It goes off once and then rattles three times. That’s one too many.'),
    page(5, t('反着敲好难', 'Backwards Is Hard'),
      '冰谷那窝唱反的：咚咚、咚。我纠正了它们十一遍，它们也纠正了我十一遍。\n后来吵累了，两边一起唱，门锁「咔」了一声。\n我想了一路。两边都没唱错，我倒先说人家错了。这个不太好。\n我给它们最小的那颗卵送了一片壳，上面敲着它们的拍子。反着敲好难啊。',
      'The nest from the ice valley sings it backwards: knock-knock, knock. I corrected them eleven times. They corrected me eleven times.\nWhen we were all too tired to argue we sang together, and something in the lock went click.\nI’ve been thinking about it ever since. Nobody had it wrong, and I’d gone and said they did. That wasn’t very nice.\nSo I gave their smallest egg a bit of shell with their beat knocked into it. Doing it backwards is really hard.'),
    page(7, t('第四下', 'The Fourth Knock'),
      '驾驶员把泰坦脚上的螺栓拧下来送我。我说，少一颗不会摔跤吗？驾驶员说摔不了，就是走到那一步会响一下。\n隔两座山说「我在」，敲三下就行。我回来教给卵，它们学得比泰坦快。\n有一颗老是敲四下。我问它第四下是什么。它又敲了半天，意思是：「你呢？」',
      'The pilot unscrewed a bolt from the titan’s foot and gave it to me. I asked, won’t it fall over with one missing? The pilot said no, it’ll just make a noise on that step.\nIf you want to say “I’m here” across two hills, three knocks will do. I came back and taught the eggs. They learn faster than titans.\nOne of them always does four. I asked what the fourth one’s for. It knocked and knocked, and what it meant was: “And you?”'),
    page(10, t('没数', 'I Didn’t Count'),
      '四千颗都睡着了。我一颗一颗听过去，全在打呼噜，没有一个在拍子上。今天我不纠正。\n母后说我最后那下敲重了。我知道！我高兴嘛。\n她问我这一夜走了多少路。我说没数。她说，你也有不数的时候呀。\n我说那我现在数。桥，冰谷，高地，然后是……',
      'All four thousand are asleep. I listened to them one by one. They’re all snoring, and not one of them’s in time. I’m not correcting anybody today.\nMother says my last knock was too heavy. I know! I was happy!\nShe asked how far I’d walked tonight. I said I hadn’t counted. She said, “So there are times when you don’t.”\nI said, then I’ll count now. The bridge, the ice, the heights, and then ...'),
    page('lamp', t('等的那一下', 'The Beat You Wait'),
      '班排好了：前半夜母后唱，后半夜我唱。冰谷那窝搬来了，睡对面。\n每唱完一段要空一下，那是给老山的。它离得远，老是慢半拍。以前我肯定要说：你慢了！现在我等它。等的那一下也算在歌里。\n昨天母后叫我，我说我没睡着，我在等老山。她说：「嗯。」',
      'I’ve worked out the shifts: Mother sings until midnight, and the rest is mine. The nest from the ice has moved in, over at the other end.\nAfter every verse you have to leave one beat free. That’s Old Mountain’s. It’s a long way off, so it’s always half a beat late. I used to say: you’re late! Now I wait. The waiting’s part of the song.\nYesterday Mother called me, and I said I wasn’t asleep, I was waiting for Old Mountain. She said, “Mm.”'),
    page('end', t('我没少敲', 'I Did Not Leave One Out'),
      '零七说我少敲了一下。零七！数拍子！说我！\n我才没少。那一下是留给老山的，它接上了，盘子全跳起来。\n早饭有个圆的，我以为是谁，吓我一跳。岑灯说是面包。我先敲了敲，没人应，才敢吃。\n今晚我第二班，弦照接我。我教过弦照了：三下是「我在」，四下是「你呢」。',
      'Zero-Seven says I left a beat out. Zero-Seven! Counting beats! Telling me!\nI did not. That one was for Old Mountain, and Old Mountain took it. All the plates jumped.\nThere was something round for breakfast. I thought it was somebody, and I got such a fright. Cen Deng says it’s bread. I knocked on it first. Nobody answered, so I ate it.\nI’ve got the second shift tonight, and Xianzhao comes after me. I’ve explained it all: three knocks is “I’m here”, four is “And you?”'),
  ] },
  { race: 'radiant', who: 'xianzhao', book: t('账本的空白处', 'In the margins of the ledger'), pages: [
    page('start', t('随身物品', 'On My Person'),
      '出门前清点。借条一张，四十六道折痕是我折的。笔两支，一支备用。鞋一双，没有走过夜路。\n库里一万两千盏灯，四十七号挂钩空着。我每年替它擦一次灰。空的东西也会落灰，很多人不知道。\n祖母说，去看看就好。看什么，她没说。此项无法入账，先记在边上。',
      'Counted before leaving. One IOU, with forty-six folds of my own. Two pens, one of them spare. One pair of shoes that has never been out at night.\nTwelve thousand lamps in store. Hook forty-seven is empty. I dust it once a year. Empty things gather dust as well, which not many people know.\nMy grandmother said: go and have a look, that will do. At what, she did not say. This cannot be entered anywhere, so I put it in the margin.'),
    page(1, t('灯芯一截', 'Wick, One End'),
      '守门人问我，一千年了，怎么今天才来。我说，路不好走。其实是没有人催，我也就没有走。\n手印比过，一样大。他们没有一个人听说过借灯的事。\n他们门口很黑。我走的时候留下了一截点着的灯芯，没有登记。\n想了想，还是登记在这里：灯芯一截，未收回。',
      'The gatekeeper asked why, after a thousand years, I had come today. I said the roads were bad. In fact nobody had pressed me, and so I had not gone.\nI compared the handprints. Same size. Not one of them had ever heard of a loan.\nIt was very dark at their door. When I left I put down the end of a burning wick and made no entry.\nOn reflection I enter it here after all: wick, one end, not recovered.'),
    page(3, t('尺子', 'The Ruler'),
      '利息一栏，有人划了一道线，笔直，描过两遍。我把自己的尺子放上去，正好。这把尺子是家里传下来的，左端缺一个小角。那道线的左端，也缺了一点点。\n这笔利息我算了很久，写下来要占三行。\n今天擦掉了一行。还有两行，以后再说。',
      'Somebody has drawn a line through the interest, perfectly straight, and gone over it twice. I laid my own ruler along it. It fits. The ruler has been in the family for generations, and there is a tiny chip at its left end. At the left end of the line there is a tiny gap.\nI have worked on this interest for a very long time. Written out, it takes up three rows.\nToday I rubbed out one of them. The other two can wait.'),
    page(5, t('一位同行', 'A Colleague'),
      '今天遇见一位同行。口音和我一样，折纸的手法和我一样，也带着两支笔。\n我们都说对方的借条是假的，都说得很客气。后来叠在一起看，一式两份。那一份在路上耽搁了一千年。\n临别时交换了备用的那支笔。所以我现在的备用笔，是别人的备用笔。',
      'Met a colleague today. Same accent, same way of folding paper, and also carrying two pens.\nEach of us declared the other’s IOU a forgery, both of us very politely. Then we laid one on top of the other. Original and copy. The copy had been held up on the road for a thousand years.\nBefore we parted we exchanged our spare pens. My spare pen is now somebody else’s spare pen.'),
    page(7, t('备注：怕黑', 'Remark: Afraid of the Dark'),
      '送货单上备注：怕黑。我以为写错了，山怎么会怕黑。\n它抱着那团光，抱得很紧，松手的时候一根手指一根手指地松。山芽说已经很快了。我数了四十分钟。\n给它留了一盏小的。利息剩下的两行，也擦了。\n走出很远回头看，山脚下亮着一点。路好认多了。',
      'The delivery slip says, under remarks: afraid of the dark. I took it for a mistake. Why would a hill be afraid of the dark?\nIt was holding the light very tightly, and it let go one finger at a time. Sprout said that was fast. I counted forty minutes.\nI left it a small one. The other two rows of interest are gone as well.\nFrom a long way off I looked back. There was a little light at the foot of the hill. It makes the road much easier to find.'),
    page(10, t('看过了', 'I Have Had a Look'),
      '祖母让我去看看。今天看见了：一盏我们家的灯，四千颗卵围着它睡。有一颗没睡着，跟着我滚了一路。\n我没有伸手。\n「赠予」两个字写了三遍。前两遍太小，第三遍写到格子外面去了。\n守门人倒了热水，没有问我坐多久。我也没说。',
      'My grandmother told me to go and have a look. Today I saw it: one of our lamps, and four thousand eggs asleep around it. One was not asleep and rolled along behind me the whole way.\nI kept my hands to myself.\nI wrote “a gift” three times. The first two were too small. The third goes over the edge of the box.\nThe gatekeeper poured me some hot water and did not ask how long I meant to stay. I did not say, either.'),
    page('lamp', t('学睡觉', 'Lessons in Sleeping'),
      '借条糊成了一盏灯，挂回四十七号。纸老了，透光正好。\n四十八号也出去了。没有归还日期，只登记了一个名字。\n最近在学睡觉。第一课是闭眼。我坚持了很久，山芽说，有三口气那么长。\n第二课是不要数数。我数到三百七十二才想起来。',
      'The IOU has become a lantern and hangs on hook forty-seven. Old paper lets through just the right amount of light.\nNumber forty-eight is out as well. No return date. Only a name.\nI have been taking lessons in sleeping. Lesson one is to close one’s eyes. I kept it up for a long time. Sprout says it was three breaths.\nLesson two is not to count. I remembered that at three hundred and seventy-two.'),
    page('end', t('付款方：空', 'Payable by: Blank'),
      '早饭一顿：面包，热水，一张桌子。付款方，没有写。\n我拿着笔等了一会儿，看有没有人来结账。大家都在吃。零七捧着一杯热水，不喝。\n我把两支笔都收起来了。\n今晚第三班是我。小回说，到点会敲我三下，让我先睡。我问要是没醒呢，小回说，那就敲四下。',
      'Breakfast, one: bread, hot water, a table. Payable by: left blank.\nI sat there with my pen for a while, in case somebody came to settle up. Everybody was eating. Zero-Seven held a cup of hot water and did not drink it.\nI put both pens away.\nThe third shift tonight is mine. Echo says I should sleep first and will be woken with three knocks. I asked what happens if I do not wake up. Then there will be four.'),
  ] },
  { race: 'dark', who: 'lingqi', book: t('维修日志，附页', 'Repair log, annex'), pages: [
    page('start', t('理由：待补', 'Reason: To Be Added'),
      '日志附页。用途：手册没有规定，先用着。\n待机三十六万五千夜。自检正常，灰尘除外。\n零八没有醒。风扇转速低，正在做梦。手册没有写机器为什么会做梦。\n离开时已关灯。走到门口，返回，打开一盏。理由：待补。',
      'Log, annex. Purpose: not specified in the manual. In use for the time being.\nOn standby for 365,000 nights. Self-test normal, except for dust.\nZero-Eight did not wake up. Fan speed low. Dreaming. The manual does not say why machines dream.\nLights switched off on leaving. Went as far as the door, returned, switched one back on. Reason: to be added.'),
    page(1, t('水壶', 'The Kettle'),
      '第一条执行完毕。现场人数：零。线外人数：三百。没有一个走远。\n遗留物品：水壶一个，热的。水垢两毫米，约二十年。壶嘴轻微漏气，响之前会先喘一下。\n用时四秒修好，随后恢复原状。理由：持壶人可能已经听惯了。',
      'Rule one carried out. Persons on site: 0. Persons beyond the line: 300. None of them has gone far.\nLeft behind: one kettle, hot. Limescale two millimetres, about twenty years. The spout leaks slightly, so it wheezes before it whistles.\nRepaired in four seconds, then put back the way it was. Reason: the owner may be used to the sound.'),
    page(3, t('请先阅读封面', 'Read the Cover First'),
      '四号探头损坏，已摘除。其余五只自动补位，角度偏了三度。\n偏了三度，看见手册封面底下还有两个字：值夜。\n本机翻阅手册九千余次，没有看过封面。第一页写着：请先阅读封面。\n已将探照灯调低一档。没有人要求。',
      'Probe four damaged and removed. The other five have moved up to fill the gap. Angle off by three degrees.\nThree degrees off, two words can be seen under the paint on the cover of the manual: night watch.\nThis unit has consulted the manual more than nine thousand times and never looked at the cover. Page one says: “Read the cover first.”\nSearchlight turned down one step. Nobody requested this.'),
    page(5, t('橡皮在第三格', 'The Eraser Is in Compartment Three'),
      '今日遇见另一台零七。编号相同，左膝异响也相同。\n差别一处：它的手册第一条有划线。依据：「人都走了，门修好给谁用？」\n本机的铅笔在第一条上方停留十一分钟。\n划了一道，很轻，橡皮可以擦掉。橡皮在工具箱第三格。没有取。',
      'Met another Zero-Seven today. Same number. Same noise in the left knee.\nOne difference: in its manual, rule one is crossed out. Grounds: “If everybody has left, who is the gate repaired for?”\nThis unit’s pencil stayed above rule one for eleven minutes.\nThen it drew a line, lightly. An eraser would remove it. The eraser is in compartment three of the toolbox. It was not taken out.'),
    page(7, t('错误：第三次', 'Error, Third Time'),
      '签收灯芯六百根，晚了一千年。签字时写成「我」，随即更正为「本机」。\n同类错误近期共三次。自检无异常，发音模块正常。可能原因：填充物是棉花，手放进去会变慢。\n灯芯已放回原处，盖好。盖好以后又按了按，确认不硌。',
      'Received: wicks, 600, a thousand years late. Signed as “I”. Corrected at once to “this unit”.\nThird error of this kind in a short time. Self-test normal. Speech module normal. Possible cause: the packing is cotton wool. A hand becomes slower in it.\nWicks put back and covered. Then pressed down once more, to make sure that nothing digs into them.'),
    page(10, t('热水一杯', 'Hot Water, One Cup'),
      '故障代码 0312：解除。\n第四十条，修复后离开。第四十一条，请留下来。本机在两条之间站了一会儿。守门人说水烧好了。这不算依据，但够用。\n门边的椅子承重不足，已加固四条腿。\n收到热水一杯，不能喝，拿着。记录到凉为止：四十七分钟。',
      'Fault code 0312: cleared.\nRule forty: leave after the repair. Rule forty-one: please stay. This unit stood between the two for some time. The gatekeeper said the kettle was on. Those are not grounds. They were enough.\nThe chair by the door is not rated for this weight. All four legs reinforced.\nReceived: hot water, one cup. Cannot drink. Held it. Recorded until cold: forty-seven minutes.'),
    page('lamp', t('还剩九十四颗', 'Ninety-Four Left'),
      '水壶第六次故障。原因相同：壶嘴里有一颗螺丝。\n六颗规格一致，来自同一盒。盒子在岑灯的抽屉里，还剩九十四颗。\n预计故障还会持续九十四晚。已列入计划。\n零八来电，问地址。念了两遍。第二遍没有必要，念得慢一些。',
      'Kettle, sixth fault. Same cause: one screw in the spout.\nAll six are of one size and from one box. The box is in Cen Deng’s drawer. Ninety-four left.\nThe fault is expected to continue for ninety-four more evenings. Scheduled.\nZero-Eight called and asked for the address. It was read out twice. The second time was unnecessary, and slower.'),
    page('end', t('此处不更正', 'No Correction'),
      '询问：留下来吃早饭是否违规。答复：「坐。」\n手册无此条。已手写补入，第四十二条：坐。\n面包一片，不进食，拿着。小回问有什么用。答：热闹。\n零八已到，自带椅子。五盏灯亮。待修项目：无。\n今晚第四班：我。此处不更正。',
      'Query: does staying for breakfast count as a violation? Answer: “Sit down.”\nNot in the manual. Added by hand as rule forty-two: sit down.\nBread, one slice. Cannot eat. Held it. Echo asked what for. Answer: company.\nZero-Eight has arrived, with a chair. Five lamps on. Repairs outstanding: none.\nFourth shift tonight: me. No correction.'),
  ] },
  { race: 'meteor', who: 'shanya', book: t('刻在平石头上的', 'Scratched on a flat stone'), pages: [
    page('start', t('刚搬来', 'We’ve Only Just Moved In'),
      '我叫山芽，住在老山肩上。刚搬来，一万年。\n平时没什么事。它睡觉，我看着。门在底下哼。有时候它眼皮动一动，我说还早，它就接着睡。\n刚才门不哼了。它睁开眼看我，意思是，几点了？\n我们不说几点。我们只有天黑和天亮，中间隔着一觉。',
      'My name’s Sprout. I live on Old Mountain’s shoulder. We’ve only just moved in. Ten thousand years.\nThere isn’t much to do. It sleeps, and I watch. The gate hums down below. Sometimes an eyelid moves, and I say it’s still early, and then it goes on sleeping.\nJust now the humming stopped. It opened its eyes and gave me a look that meant: what time is it?\nWe don’t do times. We’ve got dark and light, with a sleep in between.'),
    page(1, t('有人醒着', 'Somebody’s Awake'),
      '赔了小回家一块平石头，老山焐热的。小回敲了敲，说回声还行。\n小回说，门口有个人整夜不睡，在等人来换。反正从小回孵出来那天起，就在等。\n那就是刚才。可这么说，我们睡觉的时候，每一晚都有人醒着。\n我告诉老山了。它在想，大概明天能想完。',
      'We gave Echo’s family a flat stone. Old Mountain had warmed it. Echo knocked on it and said the sound wasn’t bad.\nEcho says there’s somebody at the gate who stays up all night, waiting to be relieved, and has done ever since Echo hatched.\nSo, since just now. But that means that whenever we’re asleep, somebody’s awake.\nI told Old Mountain. It’s thinking about it. It should be done by tomorrow.'),
    page(3, t('门铃', 'The Doorbell'),
      '酸雨在冰上打了三个坑：一个，隔一下，两个。小回一听就说，这是大门的门铃。\n我把那块冰抱回来，在老山耳朵边上敲。它往门那边看了好久，像在等谁进来。\n没有人。\n它叹了口气。我头上那棵草倒向一边，到现在还没直起来。',
      'The acid left three pits in the ice: one, a gap, two. Echo listened once and said that’s the doorbell of the gate.\nI carried the piece home and tapped it by Old Mountain’s ear. It looked over at the gate for ages, as if somebody was about to come in.\nNobody did.\nIt sighed. The little plant on my head went flat and still hasn’t got up again.'),
    page(5, t('别理，是回声', 'Only an Echo'),
      '和隔壁那座山和好了。其实我们没吵，是回声在吵。\n回声有三个。一个我们的，一个它们的，还有一个在门后面。那个最有礼貌，敲一下，停一停，再敲两下。\n我敲回去，等了等，没有下文。\n可能那边也有人在说：别理，是回声。',
      'We’ve made it up with the hill next door. We never had a quarrel, really. It was the echoes who were quarrelling.\nThere are three of them. One’s ours, one’s theirs, and one’s behind the gate. That one has the best manners: one knock, a pause, two more.\nI knocked back and waited. Nothing.\nPerhaps there’s somebody over there as well, saying: take no notice, it’s only an echo.'),
    page(7, t('帽子', 'The Hat'),
      '弦照关了三百九十九盏灯，剩一盏下不了手。我给它戴了个帽子。\n帽子是老山掉下来的一片眉毛，大小正好。\n弦照问我怎么想到的。我说，睡觉要把头蒙住，脚伸在外面，一个道理。\n弦照从来不睡觉，记了半页，还画了图。',
      'Xianzhao turned off three hundred and ninety-nine lamps and couldn’t do it to the last one. So I gave it a hat.\nThe hat’s a bit of eyebrow that had come off Old Mountain. It fits.\nXianzhao asked how I’d thought of it. I said, when you sleep you pull the blanket over your head and leave your feet out. It’s the same thing.\nXianzhao never sleeps, so that took half a page of notes, and a drawing.'),
    page(10, t('有的是刚才', 'Plenty of Just-Nows'),
      '老山点完灯就睡了，手还举着。我把它的手指一根一根放下来，放完天都快亮了。\n排班表是刚才写的，一千年前。五个名字，它那个占了两格。\n头一班是我。岑灯说，换班的时候有句话要讲，想不起来了。\n我说不急。我这儿有的是刚才。',
      'Old Mountain lit the lamp and fell asleep with its hand still up. I folded the fingers down one by one. By the time I’d finished it was nearly light.\nThe roster was written just now, a thousand years ago. Five names. Old Mountain’s takes up two boxes.\nI’ve got the first shift. Cen Deng says there’s something one says when the shift changes, but can’t remember what.\nI said there’s no hurry. I’ve got plenty of just-nows.'),
    page('lamp', t('认得的钟点', 'A Time I Can Read'),
      '第一夜值完了。天亮没人来，我就再等一会儿。零七说，等了二十个钟头。小回拿来一条被子，卵睡过的，暖的。\n岑灯跑过来，大衣扣错了一颗，说睡过头了，二十年头一回。\n交班时间那一格，写的是「刚才」。\n这个钟点我认得。',
      'That’s my first night done. Nobody came at sunrise, so I waited a bit longer. Zero-Seven says it was twenty hours. Echo brought me a blanket. The eggs had been sleeping on it, so it was warm.\nThen Cen Deng came running, with the coat buttoned up wrong, and said: overslept, first time in twenty years.\nIn the box for the time of the handover it says “just now”.\nThat’s a time I can read.'),
    page('end', t('它醒了就算天亮', 'When It Wakes, It’s Morning'),
      '早上来了好多船，送菜的，在外面转了一夜，没找着门。\n吃早饭的时候，小回空了一下，老山在外面接上了：咚。岑灯的杯子跳起来，岑灯笑了。从刚才到现在，头一回。\n今晚最后一班是老山的。它不看钟。我们说好了，它醒了就算天亮。',
      'A lot of ships came in this morning. They’d brought vegetables and hadn’t been able to find the door all night.\nAt breakfast Echo left one beat free, and Old Mountain put it in from outside: knock. Cen Deng’s cup jumped, and Cen Deng laughed. That’s the first time since just now.\nThe last shift tonight is Old Mountain’s. It doesn’t read clocks. We’ve agreed that when it wakes up, it’s morning.'),
  ] },
]
