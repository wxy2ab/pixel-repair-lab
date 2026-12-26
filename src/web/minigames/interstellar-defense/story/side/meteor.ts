// What is said in the two errands and the two trials of the stone people: a shoulder that stands on a list of raw stone, three little ones
// who went out just now, a bridge whose builder has forgotten the rail, and somebody who is finally asleep.
import { t } from '../../types'
import type { Line, Script, Voice } from '../types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const shanya = by('shanya'), laoshan = by('laoshan'), lingqi = by('lingqi'), cendeng = by('cendeng'), xianzhao = by('xianzhao'), recruit = by('recruit')

export const METEOR_SIDE: readonly Script[] = [
  {
    n: 64,
    about: t('老山说肩膀痒。山芽爬上去一看，有三台采石机在凿。', 'Old Mountain says its shoulder itches. Sprout climbs up to look and finds three quarry machines.'),
    brief: [
      laoshan('……痒。', '... Itches.', 'calm', { spot: 'shoulder' }),
      shanya('它说肩膀痒。我爬上去看了，有三台机器在凿它。', 'Its shoulder itches, it says. I climbed up to look. Three machines are chipping away at it.', 'worried', { spot: 'machine1' }),
      lingqi('工单四四〇：山肩一处，石料，今晚取走。签发日期看不清。', 'Work order four-four-zero: one shoulder, raw stone, to be collected tonight. Date of issue illegible.', 'calm', 'foe'),
      shanya('我就住在那个肩膀上。搬走了，我的信往哪儿寄？', 'I live on that shoulder. If they take it away, where will my letters go?', 'worried'),
      lingqi('本机只见过编号，没见过住户。已经开工的机器，听不见停工令。', 'This unit has seen the number, but no residents. A machine that has started cannot hear an order to stop.', 'calm'),
      shanya('机器一口比一口咬得深。它们自己不还手，旁边的工友会。', 'Every bite goes deeper than the last. The machines don’t hit back. The gang around them does.', 'worried', { spot: 'machine0' }),
    ],
    calls: [
      { id: 'bite', must: true, when: { on: 'task', id: 'bite' }, lines: [shanya('第一口。它哼了一声，还没醒透。', 'That was the first bite. It grunted, but it isn’t quite awake yet.', 'worried', { spot: 'shoulder' })] },
      { id: 'gang', when: { on: 'task', id: 'gang', n: 1 }, lines: [lingqi('换班的工友到了。它们也没见过住户。', 'The next gang has arrived. They haven’t met the residents, either.', 'calm', 'foe')] },
      { id: 'one', when: { on: 'task', id: 'machine', n: 1 }, lines: [lingqi('一台停工。登记原因：石头。', 'One machine out of service. Cause, for the record: rocks.', 'calm')] },
      { id: 'two', when: { on: 'task', id: 'machine', n: 2 }, lines: [shanya('两台不响了。剩下那台，听得清清楚楚。', 'Two have gone quiet. I can hear the last one perfectly well.', 'calm')] },
      { id: 'quarter', when: { on: 'task', id: 'crack', n: 1 }, lines: [shanya('少了四分之一。缺口正对着我的窗户。', 'A quarter is gone. The gap is right in front of my window.', 'worried', { spot: 'shoulder' })] },
      { id: 'half', when: { on: 'task', id: 'crack', n: 2 }, lines: [laoshan('……轻了。', '... Lighter.', 'grave', { spot: 'shoulder' }), shanya('它说肩膀变轻了。它不喜欢这样。', 'Its shoulder feels light, it says. It doesn’t like that.', 'worried')] },
      { id: 'home', when: { on: 'core', side: 0, below: .6 }, lines: [shanya('家里也在掉渣。不能光顾着肩膀。', 'Bits are coming off our own house, too. The shoulder isn’t everything.', 'worried', 'own')] },
    ],
    lost: {
      mountain: [shanya('肩膀没了，它现在站不直。机器越咬越深，得早点到那儿。', 'The shoulder is gone, and it can’t stand up straight. The bites get deeper and deeper, so we have to be there sooner.', 'grave')],
      late: [shanya('时间到了，还有机器在响。路再往前推一点，就够得着它了。', 'Time’s up, and I can still hear a machine. A little further up the road and we would have reached it.', 'worried')],
      core: [shanya('机器还没停，我们的核心先塌了。爷爷说，先看好屋子。', 'Our core fell before the machines did. Grandfather says to look after the house first.', 'worried')],
      any: [shanya('它翻了个身，把那边肩膀藏到底下了。再来。', 'It has turned over to hide that shoulder. Let’s try again.', 'calm')],
    },
    won: [
      { stars: 3, lines: [laoshan('……不痒了。', '... Better.', 'warm'), shanya('它又睡了。掉下来的那片石头里有年轮，我数了一晚上。', 'It’s asleep again. There are rings in the piece that came off. I’ve been counting all night.', 'glad')] },
      { heard: 'quarter', lines: [lingqi('工单四四〇，撤销。理由：该石料有家属。', 'Work order four-four-zero: cancelled. Reason: this raw stone has a family.', 'calm'), shanya('缺的那一块，爷爷说留着，给我放信。', 'Grandfather wants to keep the gap. It says I can put my letters there.', 'warm')] },
      { lines: [lingqi('工单四四〇，撤销。理由：该石料有家属。', 'Work order four-four-zero: cancelled. Reason: this raw stone has a family.', 'calm'), shanya('磨下来一小片，里面有年轮。爷爷让我替它数。', 'A thin slice came off, and it has rings in it. Grandfather wants me to count them.', 'warm')] },
    ],
    page: { item: t('一小片年轮般的石英', 'A thin slice of quartz with rings like a tree'), note: t('数到一千多圈，有一圈特别窄。爷爷说那年很冷，三个小的出门以后，一直没回来。', 'A thousand rings in, there is a very narrow one. Grandfather says it was a cold year. Three little ones went out and haven’t come home yet.') },
  },
  {
    n: 65,
    about: t('三个石童要回家，巡逻队等着捡陨石。', 'Three stone children are on their way home, and a patrol is out collecting meteorites.'),
    brief: [
      shanya('陨石带里有三个小的。刚才出的门，那会儿还没有这条路。', 'There are three little ones in the belt. They only went out just now, before there was a road here.', 'warm', 'field'),
      shanya('爷爷一直在叫它们。它嗓门低，它们听了好久才听清。', 'Grandfather has been calling them all this time. Its voice is so low that they’ve only just understood.', 'calm', 'own'),
      recruit('报告，天上掉石头！个头正好，捡回去垫路。', 'Falling rocks reported! Just the right size, too. We’ll take them home for the road.', 'glad', 'foe'),
      shanya('别捡！那个会哭。', 'Please don’t! Those cry.', 'worried'),
      shanya('落地以前，天上会先亮一下。亮在哪个据点旁边，我们就往哪儿去。', 'Before one lands there is a glow. Whatever place it shows up beside, that’s where we’ll go.', 'calm', 'field'),
      shanya('它们胆子小，有自己人在旁边才敢走，等久了会躲起来。', 'They’re shy. They only dare to walk when one of us is beside them, and they won’t wait for ever.', 'worried'),
      shanya('两个到家，爷爷就能睡了。……我想要三个。', 'With two of them home, Grandfather can sleep. ... I’d like all three.', 'warm'),
    ],
    calls: [
      { id: 'glow', must: true, when: { on: 'task', id: 'glow', n: 1 }, lines: [shanya('亮了！第一个要落在晶矿脉旁边。', 'There’s the glow! The first one is coming down by the crystal vein.', 'glad', { spot: 'star0' })] },
      { id: 'landed', when: { on: 'task', id: 'landed', n: 1 }, lines: [shanya('落地了。它说脚麻，先站一会儿。', 'It’s down. Its feet have gone to sleep, it says, so it’s standing still for a bit.', 'warm', { spot: 'star0' })] },
      { id: 'found', when: { on: 'task', id: 'found', n: 1 }, lines: [shanya('手牵上了。它问，家里的门还那么矮吗。', 'Somebody has it by the hand. It wants to know if our door is still that low.', 'warm')] },
      { id: 'home', when: { on: 'task', id: 'home', n: 1 }, lines: [shanya('到了一个。它往爷爷肩上一坐，说有点硌。', 'One’s home. It sat down on Grandfather’s shoulder and says it’s a bit hard.', 'amused', 'own')] },
      { id: 'last', when: { on: 'task', id: 'glow', n: 3 }, lines: [shanya('最后一个，要落在巨械坟场边上。那儿黑。', 'The last one is coming down by the colossus graveyard. It’s dark there.', 'worried', { spot: 'star2' })] },
      { id: 'taken', when: { on: 'task', id: 'taken' }, lines: [recruit('这块石头怎么在抖？……放车上，别颠着。', 'Why is this rock shivering? ... Put it on the cart, and mind the bumps.', 'worried'), shanya('他们把它带走了。', 'They’ve taken it with them.', 'grave')] },
      { id: 'hurt', when: { on: 'task', id: 'hurt' }, lines: [shanya('有一个磕掉了角，躲进石缝里去了。', 'One of them has chipped a corner and crawled into a crack in the rock.', 'grave')] },
      { id: 'two', when: { on: 'task', id: 'home', n: 2 }, lines: [shanya('两个都坐稳了，中间空着一个位置。', 'Two of them are sitting comfortably. There’s a space left in the middle.', 'warm', 'own')] },
    ],
    lost: {
      children: [shanya('有两个没能到家。天上哪儿亮，哪儿就得先有我们的人。', 'Two of them never got home. Wherever it glows, somebody of ours has to be there first.', 'grave')],
      late: [shanya('它们还在半路上，腿短，走得慢。早点接到，就早点到家。', 'They’re still on the road. Their legs are short. The sooner somebody meets them, the sooner they’re home.', 'worried')],
      core: [shanya('家先塌了。它们回来，连门都找不着。门口也得留人。', 'The house fell down first. They’ll never find the door now. Some of us have to stay at home.', 'grave')],
      any: [shanya('爷爷还在叫。它们听得见，再等一次。', 'Grandfather is still calling. They can hear it. Let’s wait for them again.', 'calm')],
    },
    won: [
      { mark: { k: 'task', id: 'all' }, lines: [shanya('三个坐成一排。第三个看了爷爷半天，终于喊了一声：爷爷。', 'All three in a row. The third one looked at it for a long time, and then it said “Grandfather”.', 'glad'), laoshan('……哎。', '... Here.', 'warm')] },
      { lines: [shanya('两个到家了。爷爷把中间那个位置空着，用手挡着风。', 'Two are home. Grandfather is keeping the space between them free, with a hand up against the wind.', 'warm')] },
    ],
    page: { item: t('一块还有点烫的小陨石，上面有个手印', 'A small meteorite, still warm, with a handprint on it'), note: t('巡逻队后来问我，垫路的那些石头会不会冷。他们还说，碎环那边的桥没有栏杆，别让小的过去。', 'The patrol came to ask whether the stones in their road might be cold. They also said that the bridges in the shattered ring have no rail, and to keep the little ones away.') },
  },
  {
    n: 74,
    about: t('桥修好一千年，才发现忘了装栏杆。', 'The bridge has been up for a thousand years, and only now somebody notices that it has no rail.'),
    brief: [
      shanya('这两座桥是爷爷刚才搭的。它不怕掉，就忘了做栏杆。', 'Grandfather put these two bridges up just now. It isn’t afraid of falling, so it forgot the rail.', 'amused', 'field'),
      laoshan('……忘了。', '... Forgot.', 'calm'),
      xianzhao('抵押品在桥那头。贴着边走能省两步，我们一向贴着边走。', 'Our pledge is at the far end. Keeping to the edge saves two steps, so we have always kept to the edge.', 'calm', 'foe'),
      shanya('滚石一过去，他们就往外让。外面没有地方了。', 'When a boulder comes along, they step aside. There’s nothing there to step on.', 'worried', { spot: 'gap0' }),
      xianzhao('请放心，下面挂着我们自己的网。只是每掉一个，要丢一双鞋。', 'Pray do not worry. Our own net hangs below. We merely lose a pair of shoes each time.', 'calm'),
      shanya('撞下去六个，他们就该知道走中间了。', 'Once six of them have gone over, they ought to know that one walks in the middle.', 'calm'),
    ],
    calls: [
      { id: 'dancers', when: { on: 'came', unit: 'dancer', side: 1 }, lines: [shanya('跳舞的来了，踮着脚尖。碰一下就歪。', 'Here come the dancers, up on their toes. One nudge and they tip over.', 'amused', 'front')] },
      { id: 'one', must: true, when: { on: 'task', id: 'edge', n: 1 }, lines: [xianzhao('一人落网，鞋一双。记账。', 'One in the net. One pair of shoes. Noted.', 'calm')] },
      { id: 'six', when: { on: 'task', id: 'edge', n: 6 }, lines: [shanya('第六个了。爷爷，栏杆真的得装。', 'That’s six. Grandfather, we really do need a rail.', 'worried')] },
      { id: 'dozen', when: { on: 'task', id: 'dozen' }, lines: [xianzhao('十二双。下回改穿带扣的。', 'Twelve pairs. Next time we shall wear buckles.', 'amused')] },
      { id: 'ours', when: { on: 'brink', side: 0 }, lines: [shanya('我们也掉下去一个。他说那张网挺软。', 'One of ours went over as well. He says the net is nice and soft.', 'amused')] },
      { id: 'close', when: { on: 'front', behind: .3 }, lines: [shanya('他们过了大半座桥了，走得真快。', 'They’re most of the way across. They do walk fast.', 'worried', 'front')] },
    ],
    lost: {
      few: [shanya('时间到了，他们还是贴着边走。滚石和爆炸推得动人，得在桥上等着他们。', 'Time’s up, and they still keep to the edge. Boulders and blasts can push people, if we meet them on the bridge.', 'worried')],
      core: [shanya('他们走过桥，核心没守住。在桥上拦住，就不用在家里拦。', 'They got across, and our core is gone. If we stop them on the bridge, we needn’t stop them at home.', 'grave')],
      any: [shanya('桥还在。再来一次，我站边上喊他们一声。', 'The bridges are still there. Once more, and this time I’ll stand at the edge and shout.', 'calm')],
    },
    won: [
      { mark: { k: 'task', id: 'dozen' }, lines: [xianzhao('鞋都捞上来了，晾了一排。我提议装栏杆，费用对半。', 'The shoes have been fished out and hung up to dry. I propose a rail, and that we share the cost.', 'calm'), shanya('画进新图纸了。爷爷说做宽一点，累了能坐。', 'It’s in the new plan. Grandfather wants it wide, so that people can sit on it.', 'glad')] },
      { lines: [shanya('桥守住了。我把栏杆画进新图纸，爷爷按了个手印。', 'We’ve held the bridges. I’ve drawn a rail into the new plan, and Grandfather has put its thumb on it.', 'warm'), xianzhao('那张网，我们先不撤。', 'We shall leave the net where it is for now.', 'calm')] },
    ],
    page: { item: t('一张新图纸，桥边多了一道栏杆', 'A new plan of the bridge, now with a rail'), note: t('栏杆画好了，爷爷看着看着就睡着了。图纸我卷起来了，没出声。你们翻页也轻一点。', 'The rail is finished, and Grandfather fell asleep over it. I’ve rolled up the plan without a sound. Please turn this page quietly, too.') },
  },
  {
    n: 75,
    about: t('老山睡着了。卫队听见地底下有声音，要过来看看。', 'Old Mountain has fallen asleep. The Ring Guard hears something underground and comes to look.'),
    brief: [
      laoshan('呼……', 'Hrrr ...', 'calm', { spot: 'lair' }),
      shanya('嘘。小声点，它刚合上眼。', 'Shh. Not so loud, it has only just shut its eyes.', 'worried', 'own'),
      cendeng('地底下有东西在响，四秒一次，本子上没有登记。我派人从两边去看。', 'Something is rumbling underground, once every four seconds. It isn’t in the book. I’m sending people from both sides.', 'calm', 'foe'),
      shanya('那是呼噜。', 'That’s snoring.', 'amused'),
      recruit('新靴子发下来了，铁底的！走起来可神气了！', 'The new boots are here, with iron soles! You should hear us walk!', 'glad', 'foe'),
      shanya('走进圈里一个，它就动一下。满十二个，它准醒。', 'Each one that walks into the circle makes it stir. With twelve of them, it’ll be awake.', 'worried', { spot: 'bed' }),
      shanya('还有从天上下来的，落在我们队伍后头，离它可近了。', 'And some come out of the sky. They land behind our people, and that’s very close to it.', 'worried'),
    ],
    calls: [
      { id: 'boots', must: true, when: { on: 'task', id: 'column', n: 1 }, lines: [recruit('一二一！……怎么都让我们踮着脚？', 'Left, right, left! ... Why does everybody want us on tiptoe?', 'glad', 'foe')] },
      { id: 'left', when: { on: 'task', id: 'left' }, lines: [shanya('左边天上有人要跳下来。能轻点落地吗？', 'Somebody’s about to jump, up on the left. Could they land softly?', 'worried', 'field')] },
      { id: 'one', when: { on: 'task', id: 'step', n: 1 }, lines: [shanya('进来一个。它眉毛动了一下。', 'One of them has walked in. Its eyebrow moved.', 'worried', { spot: 'lair' })] },
      { id: 'who', when: { on: 'task', id: 'step', n: 4 }, lines: [laoshan('……谁……', '... Who ...', 'calm', { spot: 'lair' }), shanya('没人。睡吧。', 'Nobody. Go back to sleep.', 'warm')] },
      { id: 'half', when: { on: 'task', id: 'step', n: 8 }, lines: [shanya('它坐起来一半了，眼睛还闭着。', 'It’s half sitting up, with its eyes still shut.', 'worried', { spot: 'lair' })] },
      { id: 'socks', when: { on: 'task', id: 'right', n: 11 }, lines: [recruit('最后一队。靴子我们拎着走，行吗？', 'We’re the last squad. What if we carried our boots?', 'warm')] },
    ],
    lost: {
      awake: [laoshan('……吵。', '... Loud.', 'worried'), shanya('醒了。等他们走到圈边就晚了，得在更外面拦住。', 'It’s awake. The edge of the circle is too late. They have to be stopped further out.', 'worried')],
      core: [shanya('核心碎了，那么大一声，谁都睡不着。两边都得有人守。', 'Our core went with a bang that nobody could sleep through. Both sides need somebody.', 'grave')],
      any: [shanya('嘘。我再哄它一次。', 'Shh. I’ll get it off to sleep once more.', 'calm')],
    },
    won: [
      { stars: 3, lines: [laoshan('……坐。', '... Sit.', 'warm', { spot: 'lair' }), shanya('它说梦话呢。梦里给大家都留了座位，靴子在门口摆成一排。', 'It’s talking in its sleep. There’s a seat for everybody in its dream, and the boots stand in a row by the door.', 'glad')] },
      { lines: [cendeng('我听明白了。四秒一次，是呼噜。……让他们光着脚回来。', 'I see. Once every four seconds: that is snoring. ... Tell them to come back barefoot.', 'amused'), shanya('它没醒。梦里还让你们坐，给大家都留了座位。', 'It never woke up. It’s dreaming, and has kept a seat for every one of you.', 'warm')] },
    ],
    page: { item: t('一张纸条：「请脱靴」', 'A slip of paper: “Boots off, please”'), note: t('爷爷在梦里摆椅子，摆来摆去少一把。它说，值班的那个总是站着。', 'Grandfather puts out chairs in its dreams, and there is always one too few. It says that whoever is on duty is always standing.') },
  },
]
