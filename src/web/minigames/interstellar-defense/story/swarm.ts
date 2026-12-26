// Levels 16 to 25, the swarm: The Broken Song. The queen's lullaby broke off one beat before its end, four thousand eggs lie awake, and
// Echo goes out to find the last knock: under marching boots, on a scrap of tape, in another nest, below the voice of a hill, and
// at last behind a gate that Cen Deng has shut, out of fear for everybody else.
import { t } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const xiaohui = by('xiaohui'), cendeng = by('cendeng'), xianzhao = by('xianzhao'), lingqi = by('lingqi'), shanya = by('shanya'), laoshan = by('laoshan'), muhou = by('muhou'), crew = by('crew')

export const SWARM: readonly Script[] = [
  {
    n: 16,
    about: t('母后的歌断在最后一下。四千颗卵全醒了，邻居嫌吵。', 'The queen’s song breaks off one beat before the end. Four thousand eggs are wide awake, and the neighbours complain.'),
    brief: [
      xiaohui('都醒了。四千颗卵，一颗没睡着。', 'They’re all awake. Four thousand eggs, and not one asleep.', 'worried', 'own'),
      xiaohui('母后的歌断在最后一下。咚、咚……然后就没了。', 'Mother’s song broke off one beat before the end. Knock, knock ... and then nothing.', 'worried', 'own'),
      xiaohui('大家都在等那一下。等不到，谁睡得着？', 'Now everyone’s waiting for the last one. How is anybody supposed to sleep?', 'worried', 'own'),
      xianzhao('夜间噪声，四千处。请贵巢逐一安静。', 'Disturbances after dark: four thousand. Kindly silence them, one at a time.', 'calm', 'foe'),
      xiaohui('他们扔的光轮会拐弯，躲到谁背后都没用。', 'Their discs go round corners. There’s no use hiding behind anybody.', 'worried', 'front'),
      xiaohui('歌是从桥那头来的。他们的核心正好挡在路上，拿下它！', 'The song comes from beyond the bridges, and their core’s right in the way. Take it!', 'glad', 'foe'),
    ],
    calls: [
      { id: 'early', when: { on: 'reflected', side: 1 }, lines: [xiaohui('刺打出去，又回来了。……回来还快了半拍！', 'Our spines go out and come straight back. ... Half a beat early!', 'worried', 'front')] },
      { id: 'bedtime', when: { on: 'cast', side: 1, id: 'sunstorm' }, lines: [xianzhao('恕我提醒，现在是睡觉时间。', 'May I point out that it is bedtime.', 'calm', 'front'), xiaohui('我们就是在说这个！', 'That’s what we keep telling you!', 'worried')] },
      { id: 'vein', when: { on: 'captured', side: 0, site: 'ore' }, lines: [xiaohui('这块矿有回声。我敲了两下，等着……没有第三下。', 'This vein has an echo. I knocked twice and waited ... There’s no third.', 'worried', { site: 'ore' })] },
      { id: 'asked', when: { on: 'gift', side: 0 }, lines: [xiaohui('孵了一窝！一出来就问我，最后那下呢？', 'A clutch has hatched! The first thing they ask me: where’s the last beat?', 'glad', 'own')] },
      { id: 'across', when: { on: 'front', beyond: .7 }, lines: [xiaohui('过桥了。听，风里有半句。', 'We’re across. Listen, there’s half a line in the wind.', 'glad', 'front')] },
    ],
    lost: {
      core: [xiaohui('更吵了。现在连我也睡不着。', 'Now it’s even louder. I can’t sleep either.', 'worried'), xiaohui('光轮手怕人扎堆贴上去。爆裂虫多派点。', 'Discus throwers hate a crowd at close quarters. Send more poppers.', 'calm')],
      burnt: [xiaohui('连太阳都来吵。烧起来噼里啪啦，一点拍子也没有。', 'Even the sun’s joined in. It crackles and pops, and there’s no beat in it at all.', 'worried'), xiaohui('谁站得靠后，谁烧得快。下次早点过桥！', 'Whoever hangs back burns faster. Next time we cross those bridges early!', 'calm')],
    },
    won: [
      { heard: 'bedtime', lines: [
        xianzhao('贵巢的噪声，好像有节奏。', 'Your disturbance appears to have a rhythm.', 'calm'),
        xiaohui('当然有！咚、咚……就差最后一下。', 'Of course it does! Knock, knock ... There’s just one missing.', 'glad'),
        xianzhao('差一下。记下了。', 'One outstanding. Noted.', 'warm'),
      ] },
      { lines: [
        xiaohui('到门口了。门是黑的，歌也没有。', 'This is the gate. It’s dark, and nobody’s singing.', 'worried'),
        xiaohui('我敲在蛋壳上给你们听：咚、咚……后面我不会。', 'I’ll knock it on a shell for you. Knock, knock ... I don’t know the rest.', 'worried'),
      ] },
    ],
    page: { item: t('一片敲出两道印子的蛋壳', 'A bit of eggshell with two dents'), note: t('第一道是咚，第二道也是咚。第三道的位置我留着。谁听见了，谁来敲。回声往人类哨站那边去了。', 'First dent: knock. Second dent: knock. I’ve left room for the third. Whoever hears it can put it in. The echo went off towards the human outpost.') },
  },
  {
    n: 17,
    about: t('顺着回声找过去，是一座人类哨站。他们一走路，回声就没了。', 'The echo leads to a human outpost. Whenever they march, it’s gone.'),
    brief: [
      crew('一、二一。一、二一。后面的跟上。', 'Left, left-right. Left, left-right. Keep up at the back.', 'calm', 'foe'),
      xiaohui('听见没有？回声到这儿就没了，全让他们踩没了。', 'Hear that? The echo ends right here. They’ve trampled all over it.', 'worried', 'front'),
      xiaohui('站得真整齐。一口酸吐过去，能放倒一整排。', 'Such neat rows. One mouthful of acid would do for a whole one.', 'amused', 'front'),
      xiaohui('今晚补给船来不了，晶矿省着花。不过放倒一个，赚得比平时多。', 'No freighters tonight, so go easy on the crystals. Then again, everyone we knock over pays more.', 'calm', 'own'),
      xiaohui('他们的核心在高地那头。拿下它，让他们歇歇脚！', 'Their core’s on the far side of the heights. Take it, and give those feet a rest!', 'glad', 'foe'),
    ],
    calls: [
      { id: 'volley', when: { on: 'gift', side: 1 }, lines: [crew('预备——放！', 'Ready ... fire!', 'calm', 'front'), xiaohui('连开枪都要数拍子！', 'They even count before they shoot!', 'amused')] },
      { id: 'pods', when: { on: 'cast', side: 1, id: 'droppods' }, lines: [xiaohui('天上掉下来一队，落地就排好了。', 'A squad just fell out of the sky, and it landed in line.', 'worried', 'front')] },
      { id: 'rows', when: { on: 'fell', side: 1, unit: 'trooper', n: 10 }, lines: [xiaohui('倒了十个，剩下的还排得整整齐齐！', 'That’s ten down, and the rest are still in perfect rows!', 'amused', 'front')] },
      { id: 'boots', when: { on: 'front', beyond: .7 }, lines: [xiaohui('等等。从背后听，他们的脚步是……咚、咚咚？', 'Wait. From behind, their boots go ... knock, knock-knock?', 'worried', 'front')] },
    ],
    lost: {
      core: [crew('立定。……谁去拿把扫帚。', 'Halt. ... Somebody fetch a broom.', 'calm'), xiaohui('他们排得密。酸囊虫、犀角虫，一下能带倒一片。', 'They stand so close together. A bloater or a rhino beetle takes out a whole bunch at a time.', 'calm')],
      burnt: [xiaohui('恒星风暴来了，他们连撑伞都撑成一排。', 'In a star storm they even put up their umbrellas in a row.', 'amused'), xiaohui('我们堵在自己家门口，烧得最快。下次早点翻过高地。', 'We were stuck on our own doorstep, so we burned fastest. Next time, over the heights, and early.', 'calm')],
    },
    won: [
      { heard: 'boots', lines: [
        xiaohui('你们刚才走的是什么步子？', 'What’s that step you were doing?', 'calm'),
        crew('一、二一。守门的都这么走，教官教的。', 'Left, left-right. Everyone at the gate walks like that. The drill sergeant taught us.', 'calm'),
        xiaohui('那谁教的教官？', 'And who taught the drill sergeant?', 'glad'),
        crew('……没问过。', '... Never asked.', 'worried'),
      ] },
      { lines: [
        crew('……你们老盯着我们的脚看什么？', '... Why do you keep staring at our feet?', 'worried'),
        xiaohui('你们走路带拍子。咚、咚咚，一步不差。', 'You walk to a beat. Knock, knock-knock. Never a step out.', 'glad'),
        crew('这叫一、二一。', 'That’s called marching.', 'calm'),
      ] },
    ],
    page: { item: t('哨站值夜的录音带', 'The outpost’s own tape of that night'), note: t('母后的歌也录在里面。咚、咚——轰！最后一下让大炮盖住了。谁大半夜的开炮？', 'Mother’s song is on it, too. Knock, knock ... BOOM. A cannon went off right on the last beat. Who fires a cannon in the middle of the night?') },
  },
  {
    n: 18,
    about: t('录音里的最后一拍让炮声盖住了。小回带着毒蜂，去请他们安静。', 'A cannon drowned out the last beat on the tape. Echo takes the wasps along to ask for some quiet.'),
    brief: [
      xiaohui('你说什么？……我说，你说什么！', 'What? ... I said, WHAT?', 'worried', 'own'),
      xiaohui('看，就是这样。炮一响，谁也听不见谁。', 'See? That’s how it is. One bang, and nobody can hear anybody.', 'worried', 'foe'),
      crew('我们也不想开炮。天太黑，壮壮胆。', 'We don’t like it either. It’s so dark. The noise helps.', 'worried', 'foe'),
      xiaohui('重炮又贵又脆，就怕头顶有虫。毒蜂已经在扇翅膀了。', 'Cannons cost a lot and break easily, and they hate wings overhead. Our wasps are warming up.', 'glad', 'own'),
      xiaohui('这儿的晶矿厚，一处顶两处。', 'The veins are rich here. One is worth two.', 'glad', { site: 'ore' }),
      xiaohui('光让炮哑了不算完，得拿下他们的核心。', 'Silencing the guns isn’t enough. We need their core.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'quiet', when: { on: 'fell', side: 1, unit: 'cannon' }, lines: [xiaohui('哑了一门！……耳朵里还在响。', 'One’s gone quiet! ... My ears are still ringing.', 'glad', 'front')] },
      { id: 'louder', when: { on: 'cast', side: 1, id: 'orbital' }, lines: [xiaohui('天上还有一门！比地上的还吵！', 'There’s another one up in the sky! It’s even louder!', 'worried', 'front')] },
      { id: 'heard', when: { on: 'fell', side: 1, unit: 'cannon', n: 5 }, lines: [xiaohui('你说什么？……哦，这回听见了。', 'What? ... Oh. I heard you that time.', 'glad', 'front')] },
      { id: 'beat', when: { on: 'captured', side: 0, site: 'gate' }, lines: [xiaohui('毒蜂贴着传送门底下飞过来，翅膀上带着一下：咚。', 'The wasps came skimming in under the gate with one beat on their wings: knock.', 'glad', { site: 'gate' })] },
    ],
    lost: {
      core: [xiaohui('我喊了三遍「快躲」，一遍都没人听见。', 'I shouted “duck” three times. Nobody heard me once.', 'worried'), xiaohui('毒蜂要成群去。一只一只去，他们还有空擦汗。', 'Send the wasps in a crowd. One at a time, and the gunners can stop to wipe their foreheads.', 'calm')],
      burnt: [xiaohui('太阳比大炮还吵。', 'The sun’s even louder than the cannons.', 'worried'), xiaohui('一过八分钟，两边的核心都要着。下次早点绕过坑去。', 'After eight minutes both cores catch fire. Next time we go round that crater sooner.', 'calm')],
    },
    won: [
      { heard: 'beat', lines: [
        xiaohui('最后一下找回来了。听：咚。', 'Found the last one. Listen: knock.', 'glad'),
        crew('就为了这个？', 'All that, for that?', 'calm'),
        xiaohui('三点十二分零九秒。灯都灭了，母后还在唱。', '3:12 and nine seconds. The lamps were out, and Mother was still singing.', 'warm'),
      ] },
      { lines: [
        crew('炮不响了。你们到底要听什么？', 'The guns are quiet. What is it you want to hear?', 'calm'),
        xiaohui('嘘。', 'Shh.', 'calm'),
        crew('……远远的，是有一下。', '... There is something. One beat, a long way off.', 'worried'),
      ] },
    ],
    page: { item: t('一截两厘米长的磁带', 'Two centimetres of tape'), note: t('接上了：咚、咚咚。可这一下录在三点十二分零九秒，灯早灭了两秒，母后还在唱。得找一扇门，把她的声音放出来。', 'Mended: knock, knock-knock. But this beat was recorded at 3:12 and nine seconds. The lamps had been out for two, and Mother was still singing. We need a gate to let her out.') },
  },
  {
    n: 19,
    about: t('虫群围着一座小星门哼歌，哼满五分钟它就会亮。检修机来查噪声了。', 'The swarm hums to a small star gate. Five minutes, and it will light up. An inspection machine comes to look into the noise.'),
    brief: [
      lingqi('检测到未登记的合唱。', 'Unregistered choir detected.', 'calm', 'foe'),
      xiaohui('我们在哼门！哼满五分钟，它就亮了。', 'We’re humming to the gate! Five minutes, and it’ll light up.', 'glad', 'own'),
      lingqi('手册里没有「哼」。最接近的条目：设备振动。处理方式：拧紧。', 'The manual does not list “humming”. Nearest entry: equipment vibration. Procedure: tighten.', 'calm', 'foe'),
      xiaohui('它们有带钩子的，会把人拖走。还有一种，会让虫替它们干活。', 'Some of them have hooks and drag you off. Others make our own bugs work for them.', 'worried', 'front'),
      xiaohui('五分钟别停！要不先拿下它们的核心，咱们再慢慢哼。', 'Don’t stop for five minutes! Or take their core first, and then we can hum in peace.', 'glad', 'own'),
      xiaohui('房子塌两座还行，塌到第三座，卵就要跑调了。', 'We can spare two buildings. If a third one goes, the eggs go flat.', 'worried', 'own'),
    ],
    calls: [
      { id: 'loan', when: { on: 'turned', side: 1 }, lines: [xiaohui('那只怎么掉头了？喂！你是我们这边的！', 'Why’s that one turned round? Hey! You’re one of ours!', 'worried', 'front'), lingqi('已登记：志愿者。', 'Entered as: volunteer.', 'calm')] },
      { id: 'east', when: { on: 'charge', at: .12 }, lines: [xiaohui('东边那排跟上来了！慢半拍，没关系。', 'The east row has joined in! Half a beat behind, never mind.', 'glad', 'own')] },
      { id: 'harmony', when: { on: 'charge', at: .3 }, lines: [xiaohui('两千颗了。有一颗在唱和声，谁教它的？', 'Two thousand now. One of them’s singing harmony. Who taught it that?', 'glad', 'own')] },
      { id: 'tune', when: { on: 'charge', at: .45 }, lines: [lingqi('设备振动加剧。……振动有旋律。', 'Vibration increasing. ... The vibration has a tune.', 'worried', 'own')] },
      { id: 'whole', when: { on: 'charge', at: .65 }, lines: [xiaohui('全窝都在唱！别停，别停！', 'The whole nest’s singing! Don’t stop, don’t stop!', 'glad', 'own')] },
      { id: 'last', when: { on: 'charge', at: .88 }, lines: [xiaohui('最后一段了，慢一点，谁也别抢。', 'Last verse. Slowly now, and nobody rush.', 'warm', 'own')] },
    ],
    lost: {
      core: [lingqi('振动已停止。设备恢复正常。……有点太安静了。', 'Vibration has ceased. Equipment back to normal. ... It is rather quiet.', 'worried'), xiaohui('钩子一次只能拖一只。派多得拖不完的去！', 'A hook can only take one at a time. Send more than they can drag!', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        xiaohui('亮了！小小的，黄黄的，像蛋黄！', 'It’s lit! Small and yellow, like a yolk!', 'glad'),
        lingqi('登记：设备振动，持续三百秒。附注：请勿拧紧。', 'Entry: equipment vibration, three hundred seconds. Note: do not tighten.', 'warm'),
      ] },
      { lines: [
        lingqi('检修队撤离。振动……可以继续。', 'Crew withdrawing. The vibration ... may continue.', 'calm'),
        xiaohui('你也可以一起哼呀。', 'You could hum along, you know.', 'glad'),
        lingqi('本机无此功能。……嗡。', 'This unit has no such function. ... Hmm.', 'warm'),
      ] },
    ],
    page: { item: t('零七开的一张单子', 'A slip made out by Zero-Seven'), note: t('它写的是「设备振动，正常」。「正常」描了两遍。背面说，冰谷里还有一处振动，拍子是反的。', 'It says “Equipment vibration, normal”. “Normal” has been gone over twice. On the back: there is a second vibration in the ice valley, with the beat the wrong way round.') },
  },
  {
    n: 20,
    about: t('冰谷里另一窝虫也在唱这首歌，拍子正好是反的。', 'Another nest on the ice sings the same song, with the beat exactly the wrong way round.'),
    brief: [
      crew('咚咚、咚。咚咚、咚。', 'Knock-knock, knock. Knock-knock, knock.', 'glad', 'foe'),
      xiaohui('反了反了！是咚、咚咚！', 'That’s backwards! It’s knock, knock-knock!', 'worried', 'own'),
      crew('我们从蛋里就这么唱。反的是你们。', 'We’ve sung it like this since we were eggs. You’re the ones who’ve got it backwards.', 'calm', 'foe'),
      xiaohui('说不通。那就老办法：谁的核心还在，听谁的。', 'There’s no talking to them. So we do it the old way: whoever still has a core sets the beat.', 'worried', 'foe'),
      xiaohui('它们的刀螳跳得远，毒蜂也多。唱得不怎么样，飞得倒齐。', 'Their mantises jump a long way, and there are plenty of wasps. They can’t sing, but they do fly in time.', 'amused', 'front'),
    ],
    calls: [
      { id: 'rain', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [xiaohui('它们也下酸雨！连雨点都是反的。', 'They do acid rain, too! Even the drops come down backwards.', 'worried', 'front')] },
      { id: 'hum', when: { on: 'fell', side: 1, unit: 'wasp', n: 3 }, lines: [xiaohui('打下来的那只还在哼。哼的也是反的。', 'The one we brought down is still humming. Backwards.', 'amused', 'front')] },
      { id: 'both', when: { on: 'captured', side: 0, site: 'ore' }, lines: [xiaohui('矿上两边都听得见。咚、咚咚……咚咚、咚……', 'From the vein you can hear both. Knock, knock-knock ... knock-knock, knock ...', 'calm', { site: 'ore' }), xiaohui('……等等，别停。', '... Wait. Don’t stop.', 'glad')] },
      { id: 'loud', when: { on: 'gift', side: 1 }, lines: [crew('我们又孵了一窝！个个嗓门大！', 'That’s another clutch for us! Loud ones, too!', 'glad', 'foe')] },
      { id: 'closer', when: { on: 'front', beyond: .6 }, lines: [xiaohui('再近一点，两边就对上了。', 'A bit closer, and the two will fit together.', 'glad', 'front')] },
    ],
    lost: {
      core: [crew('那听谁的？', 'So whose beat is it?', 'glad'), xiaohui('……你们的。就今晚。', '... Yours. Just for tonight.', 'worried'), xiaohui('毒蜂在天上，光靠地上跑的够不着。多派刺虫。', 'Wasps are up in the air, and most of us can’t reach them. Send more stingers.', 'calm')],
      burnt: [crew('太阳底下谁都唱不动了。', 'Nobody can sing in this heat.', 'worried'), xiaohui('谁让人堵在家门口，谁的核心先化。早点把它们往回推！', 'Whoever gets pinned at home melts first. Push them back sooner!', 'calm')],
    },
    won: [
      { heard: 'both', lines: [
        xiaohui('别停！你们唱你们的，我们唱我们的。一、二……', 'Don’t stop! You sing yours, we’ll sing ours. One, two ...', 'glad'),
        crew('……合上了？', '... It fits?', 'worried'),
        xiaohui('一直合得上。是咱们一直在抢着唱。', 'It always did. We just kept singing over each other.', 'warm'),
      ] },
      { lines: [
        crew('行，听你们的。咚、咚咚。', 'Fine, we’ll do it your way. Knock, knock-knock.', 'calm'),
        xiaohui('……不对。你们还是唱原来那个。', '... No. Go back to what you had.', 'worried'),
        crew('啊？', 'What?', 'worried'),
        xiaohui('刚才两边一起唱，门锁响了一下。', 'When we both sang at once, the lock on the gate clicked.', 'glad'),
      ] },
    ],
    page: { item: t('两片拼得上的蛋壳', 'Two bits of eggshell that fit together'), note: t('我们那片敲：咚、咚咚。它们那片敲：咚咚、咚。拼起来敲，门锁里「咔」了一声。底下好像还有一个声音，特别低。', 'Ours goes knock, knock-knock. Theirs goes knock-knock, knock. Fit them together, and something in the lock on the gate goes click. And there’s one more voice underneath, a very low one.') },
  },
  {
    n: 21,
    about: t('小回敲过三百块石头，没有一块回应。今晚有一块开口了。', 'Echo has knocked on three hundred stones, and not one has ever answered. Tonight one does.'),
    brief: [
      xiaohui('石头不会唱歌。我敲过三百块，没有一块回我。', 'Stones can’t sing. I’ve knocked on three hundred of them, and not one has answered.', 'calm', 'own'),
      xiaohui('陨岩族说，山也在等那首歌。可它们一张嘴，出来的全是石头。', 'The meteor kin say their hill is waiting for the song as well. But every time they open their mouths, out come boulders.', 'amused', 'foe'),
      xiaohui('底下还有个声音，特别低。不是我们的，也不是它们的。', 'And there’s this voice underneath, very low. It isn’t ours, and it isn’t theirs.', 'worried', 'front'),
      xiaohui('今晚天上掉两种石头。陨石不瞄人，彗星瞄。', 'Two kinds of rock are falling tonight. The meteors don’t aim. The comets do.', 'worried', 'field'),
      xiaohui('我要到跟前去听。先拿下它们的核心，路才走得通！', 'I want to hear it up close. We need their core before we can get there!', 'glad', 'foe'),
    ],
    calls: [
      { id: 'aim', when: { on: 'fell', side: 1, unit: 'comet' }, lines: [xiaohui('打中一颗会瞄人的！', 'Got one of the ones that aim!', 'glad', 'front')] },
      { id: 'deep', when: { on: 'sky', id: 'belt' }, lines: [xiaohui('又掉了一块。……你听，落地以后还有一声，很低。', 'There’s another. ... Listen. After it lands there’s one more sound. A very low one.', 'calm', 'front')] },
      { id: 'sprout', when: { on: 'fell', side: 1, unit: 'slinger' }, must: true, lines: [shanya('喂——下面那只会唱的！', 'Hey! You down there, the one who sings!', 'glad', 'front'), xiaohui('石头说话了？', 'Did that stone just talk?', 'worried'), shanya('我一直在说。刚才山太响了。', 'I’ve been talking all along. The hill was louder.', 'calm')] },
      { id: 'pillow', when: { on: 'lost', site: 'ore' }, lines: [laoshan('嗯。', 'Mm.', 'calm', { site: 'ore' }), shanya('它说，这块矿它枕过。', 'It says it used to have that vein for a pillow.', 'amused')] },
    ],
    lost: {
      core: [xiaohui('我还没听清，就让石头埋了。', 'I’d hardly started listening when they buried me.', 'worried'), xiaohui('彗星归刺虫管。投石者站着扔，让犀角虫去撞。', 'Stingers can deal with the comets. The slingers just stand there and throw, so let the rhino beetles run into them.', 'calm')],
      burnt: [shanya('太阳也翻了个身。烫吧？', 'The sun turned over, too. Hot, isn’t it?', 'calm'), xiaohui('下次别磨蹭，先翻过高地再听。退在后面的先着火。', 'No more dawdling. Next time we get over the heights first and listen afterwards. Whoever’s behind burns first.', 'worried')],
    },
    won: [
      { heard: 'sprout', lines: [
        shanya('你唱的那个，山也会。就是慢一点。', 'The hill knows that song of yours. It’s just a bit slower.', 'warm'),
        xiaohui('慢多少？', 'How much slower?', 'calm'),
        shanya('刚才那一下，要到明天才响完。', 'The beat it’s on now will be finished by tomorrow.', 'calm'),
      ] },
      { lines: [
        shanya('喂，会唱的！别敲我脑袋，我听得见。', 'Hey, singer! Stop knocking on my head. I can hear you.', 'amused'),
        xiaohui('你会说话？', 'You can talk?', 'glad'),
        shanya('刚学会的。一千年前吧。', 'I’ve only just learnt. A thousand years ago or so.', 'calm'),
      ] },
    ],
    page: { item: t('一块会嗡嗡响的石子', 'A pebble that hums'), note: t('贴着耳朵有一声特别低的，比母后还低。山芽说那是老山，在等人唱完，好接着睡。地又抖了，这回有人在跺脚。', 'Hold it to your ear and there’s one very low note, lower than Mother’s. Sprout says that’s Old Mountain, waiting for somebody to finish the song so it can go back to sleep. The ground’s shaking again. This time somebody’s stamping.') },
  },
  {
    n: 22,
    about: t('天上掉补给箱，地上踩大脚印，小回的拍子全乱了。', 'Crates from above, giant feet below: Echo cannot keep a beat any more.'),
    brief: [
      crew('补给船呼叫。箱子已投放，落地请签收。', 'Freighter to ground: crates away. Please sign for them.', 'glad', 'field'),
      xiaohui('又掉箱子，又踩大脚。我的拍子全乱了！', 'Crates coming down, great big feet coming up. How am I supposed to keep a beat?', 'worried', 'front'),
      xiaohui('泰坦一脚一个坑，回声掉进去就出不来。我量过。', 'Every step from a titan leaves a hole. The echo falls in and doesn’t come out again. I’ve measured.', 'worried', 'foe'),
      xiaohui('箱子落在路中间，谁先推到那儿，归谁。', 'The crates land in the middle of the road. Whoever gets there first can keep them.', 'glad', 'front'),
      xiaohui('拿下他们的核心，那些大脚就没处充电了。', 'Take their core, and those feet have nowhere to recharge.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'bowl', when: { on: 'cast', side: 1, id: 'bastion' }, lines: [xiaohui('他们扣了个大碗。里面闷闷的，什么都听不清。', 'They’ve put a great big bowl over themselves. Everything in there sounds muffled.', 'worried', 'front')] },
      { id: 'crate', when: { on: 'sky', id: 'cargo' }, lines: [xiaohui('箱子！……这回掉在拍子上了。', 'A crate! ... And for once it landed on the beat.', 'glad', 'front')] },
      { id: 'stamp', when: { on: 'skill', unit: 'titan', side: 1 }, lines: [xiaohui('别乱踩！踩在我的拍子上了！', 'Stop stamping! That was my beat!', 'worried', 'front'), crew('……哪个是你的拍子？', '... Which one’s yours?', 'worried'), xiaohui('咚、咚咚！', 'Knock, knock-knock!', 'glad')] },
      { id: 'steps', when: { on: 'front', behind: .3 }, lines: [xiaohui('大脚越走越近，脚步倒对上了。', 'The big feet keep coming closer. At least they’ve got the beat now.', 'worried', 'front')] },
      { id: 'three', when: { on: 'fell', side: 1, unit: 'titan' }, lines: [xiaohui('大脚倒了一个。地抖了三下：咚、咚咚。', 'One of the big ones is down. The ground shook three times: knock, knock-knock.', 'calm', 'front')] },
    ],
    lost: {
      core: [xiaohui('让大脚踩扁了。……踩得倒是挺准。', 'We got trodden on. ... Right on the beat, too.', 'worried'), xiaohui('泰坦就怕一窝一窝往上扑的。虫母、爆裂虫都行。', 'Titans can’t stand being swarmed. Brood mothers will do it, or poppers.', 'calm')],
      burnt: [crew('补给船呼叫。箱子落地前就着了，抱歉。', 'Freighter to ground: your crate caught fire on the way down. Sorry.', 'worried'), xiaohui('我们离自己家太近，所以先着的是我们。', 'We were too close to home, so we were the first to burn.', 'calm')],
    },
    won: [
      { heard: 'stamp', lines: [
        crew('驾驶舱太吵，听不见你们说话。踩地倒听得见。', 'It’s too loud in the cockpit to hear a word you say. The ground comes through fine.', 'calm'),
        xiaohui('那以后就踩！三下是「我在」。', 'Then stamp! Three means “I’m here”.', 'glad'),
        crew('……咚、咚咚。', '... Stomp, stomp-stomp.', 'warm'),
      ] },
      { lines: [
        crew('驾驶员投降了。……刚才是谁在敲地？咚、咚咚的。', 'The pilot gives up. ... Who was that, knocking on the ground? Knock, knock-knock.', 'calm'),
        xiaohui('我呀！你听见了？那是「我在」。', 'That was me! You heard it? It means “I’m here”.', 'glad'),
        crew('隔着两层铁皮都听见了。我还回了你三脚。', 'Right through two layers of steel. I stamped back three times.', 'warm'),
      ] },
    ],
    page: { item: t('泰坦脚上的一颗螺栓', 'A bolt from a titan’s foot'), note: t('驾驶员拧下来送我的。敲在地上，隔两座山都听得见。三下是「我在」。卵自己滚到光底下去了，叫不回来。', 'The pilot unscrewed it for me. Knock it on the ground, and they can hear it two hills away. Three means “I’m here”. The eggs have rolled off towards a light, and they won’t come when I call.') },
  },
  {
    n: 23,
    about: t('卵都往一扇快亮的门边挤。光辉族说，这里的亮光全归他们。', 'The eggs crowd around a gate that is about to light up. The Radiants say all the light here is theirs.'),
    brief: [
      xianzhao('此处亮光，均属我方。请勿倚靠。', 'All light on these premises is ours. Kindly do not lean on it.', 'calm', 'foe'),
      xiaohui('门一亮，歌就过得来。五分半钟，谁也别关灯。', 'Once this gate is lit, the song can get through. Five and a half minutes, and nobody touches the lamp.', 'glad', 'own'),
      xiaohui('奇怪，卵都滚到门边上睡，叫也叫不走。', 'It’s odd. All the eggs have rolled up to the gate to sleep, and they won’t come away.', 'worried', 'own'),
      xiaohui('灯塔围了一圈，腿长，看得远。天上还有长翅膀的。', 'There are lighthouses all round us, with long legs, and they can see for miles. And winged ones above.', 'worried', 'foe'),
      xiaohui('守满就行，先拿下他们的核心也行。房子最多塌两座，卵没处搬。', 'Hold out, or take their core first. And no more than two buildings, please. There’s nowhere to move the eggs.', 'calm', 'own'),
    ],
    calls: [
      { id: 'feather', when: { on: 'fell', side: 1, unit: 'seraph', n: 5 }, lines: [xiaohui('掉下来一根羽毛，热的。卵抢着要。', 'One of them dropped a feather. It’s warm. The eggs are fighting over it.', 'glad', 'front')] },
      { id: 'shuffle', when: { on: 'charge', at: .13 }, lines: [xiaohui('门暖了一点。卵又往里挤了挤。', 'The gate’s a bit warmer. The eggs have all shuffled closer.', 'calm', 'own')] },
      { id: 'warm', when: { on: 'charge', at: .25 }, lines: [xiaohui('找到了！灯座里有一束旧光，暖的，卵都贴着它。', 'Found it! There’s an old ray of light in the lamp base. It’s warm, and they’re all snuggled up to it.', 'glad', 'own'), xianzhao('……请问是哪一年的光？', '... From which year, if I may ask?', 'worried')] },
      { id: 'entry', when: { on: 'charge', at: .5 }, lines: [xianzhao('查到了。借出：一束。用途：给怕冷的。', 'I have found the entry. Lent: one ray. Purpose: for whoever is cold.', 'warm', 'own')] },
      { id: 'low', when: { on: 'core', side: 0, below: .6 }, lines: [xiaohui('别怕。挤一挤，还暖和。', 'Don’t be scared. Squeeze up, it’s still warm.', 'worried', 'own')] },
    ],
    lost: {
      core: [xianzhao('亮光已收回。……底下那些圆的，是什么？', 'The light has been reclaimed. ... What are those round things underneath?', 'worried'), xiaohui('长翅膀的在天上，得靠刺虫。多派几群，别省。', 'The winged ones are up in the air. That takes stingers, and plenty of them.', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        xiaohui('亮了！……嘘，都睡着了。', 'It’s lit! ... Shh. They’re all asleep.', 'glad'),
        xianzhao('账上这一笔，我先不收。', 'I shall leave this entry open for now.', 'warm'),
        xiaohui('你怎么也小声了？', 'Why are you whispering, too?', 'amused'),
      ] },
      { lines: [
        xiaohui('门还在慢慢亮。卵都睡了，你小声点。', 'The gate’s still getting brighter. The eggs are asleep, so keep it down.', 'calm'),
        xianzhao('……我一直很小声。', '... I have been whispering all along.', 'warm'),
      ] },
    ],
    missed: {
      warm: [xiaohui('还有，灯座里有一束旧光，暖的。卵夜夜都贴着它睡。', 'And there’s an old ray of light in the lamp base. It’s warm, and the eggs sleep up against it every night.', 'calm')],
      entry: [xianzhao('账上翻到了。借出：一束。用途一栏写着，给怕冷的。', 'It is in my ledger. Lent: one ray. Under purpose it says: for whoever is cold.', 'warm')],
    },
    page: { item: t('一块还温着的灯罩碎片', 'A chip of lamp glass, still warm'), note: t('放在蛋壳边上，一整夜都不凉。原来是别人借给我们的，母后从没提过。我听见半句歌，后来忽然什么都听不见了。', 'Put it next to a shell, and it stays warm all night. So somebody lent it to us. Mother never said. I heard half a line of the song. Then, all of a sudden, nothing.') },
  },
  {
    n: 24,
    about: t('暗械开了静音模式，碰到谁就定住谁。虫群最怕安静。', 'The machines have switched to silent mode and hold whatever they touch. Silence is the one thing that frightens the swarm.'),
    brief: [
      xiaohui('你听。……对，什么都没有。', 'Listen. ... Exactly. Nothing.', 'worried', 'field'),
      lingqi('静音模式：开启。发声物体将被定住。', 'Silent mode: on. Anything that makes a sound will be held.', 'calm', 'foe'),
      xiaohui('一安静，每颗卵都以为只剩自己。', 'When it’s quiet, every egg thinks it’s the only one left.', 'worried', 'own'),
      xiaohui('这片全是旧机械，守着的也比别处多。占下来倒划算。', 'It’s all old machines round here, with more guards than anywhere else. They’re worth the trouble, though.', 'calm', { site: 'ore' }),
      xiaohui('拿下它们的核心，把静音关掉！', 'Take their core and turn that silence off!', 'glad', 'foe'),
    ],
    calls: [
      { id: 'still', when: { on: 'frozen', side: 0 }, lines: [xiaohui('它停住了，嘴还张着，停在「咚」上。', 'It’s stopped with its mouth open, right in the middle of a knock.', 'worried', 'front')] },
      { id: 'volume', when: { on: 'fell', side: 1, unit: 'stasis', n: 3 }, lines: [lingqi('静滞机离线三台。音量上升。', 'Three stasis engines offline. Volume rising.', 'calm', 'front')] },
      { id: 'louder', when: { on: 'cast', side: 0, id: 'frenzy' }, lines: [xiaohui('大点声！再大点声！', 'Louder! Louder than that!', 'glad', 'front')] },
      { id: 'faint', when: { on: 'captured', side: 0, site: 'gate' }, lines: [xiaohui('旧机械里有声音！很轻……是从星门那边传过来的。', 'There’s a sound in these old machines! Very faint ... It’s coming from the star gate.', 'glad', { site: 'gate' })] },
    ],
    lost: {
      core: [lingqi('已安静。', 'Quiet restored.', 'calm'), xiaohui('……它们一次只定得住几个。下次多派小的。', '... They can only hold a few at a time. Next time, send lots of little ones.', 'worried')],
      burnt: [lingqi('温度超标。静音模式下，警报未能响起。', 'Temperature over the limit. In silent mode no alarm could sound.', 'worried'), xiaohui('下次动静大一点，早点冲过桥！恒星才不管静不静音。', 'Next time let’s be louder, and over the bridges sooner! The star doesn’t care about silent mode.', 'calm')],
    },
    won: [
      { heard: 'faint', lines: [
        xiaohui('静音关了！你们听，还在，就在门后面！', 'It’s off! Listen, it’s still there, right behind the gate!', 'glad'),
        lingqi('该声源未登记。本机曾将其归类为噪声。', 'This source is not on file. This unit had classed it as noise.', 'calm'),
        lingqi('……更正。', '... Corrected.', 'warm'),
      ] },
      { lines: [
        lingqi('静音模式：关闭。检测到声源一处，位于门后。', 'Silent mode: off. One source of sound detected, behind the gate.', 'calm'),
        xiaohui('我早就说过！一直有人在唱！', 'I’ve been saying so all night! Somebody’s been singing all along!', 'glad'),
      ] },
    ],
    page: { item: t('一截旧传声筒', 'A length of old speaking tube'), note: t('从旧机械肚子里拆下来的。凑上去听，真的有人在唱，拍子一下没错。门就在前面，守门人不肯开。', 'It came out of the belly of one of the old machines. Put your ear to it, and somebody really is singing, every beat in place. The gate is right ahead, and the keepers won’t open it.') },
  },
  {
    n: 25,
    about: t('歌就在最后一扇门后面。守门人守着门，说什么也不开。', 'The song is right behind the last gate. The keepers stand in front of it and will not open.'),
    brief: [
      cendeng('门不能开。里面没有灯。', 'The gate stays shut. There’s no light in there.', 'grave', 'foe'),
      xiaohui('里面有歌！你把耳朵贴上去！', 'There’s a song in there! Put your ear to it!', 'glad', 'foe'),
      cendeng('我贴了一夜。', 'I’ve had my ear to it all night.', 'calm', 'foe'),
      xiaohui('……那你还不开？', '... And you still won’t open it?', 'worried', 'foe'),
      cendeng('我怕听错。', 'I’m afraid I heard wrong.', 'worried', 'foe'),
      xiaohui('泰坦和重炮都堵在门口了。拿下他们的核心，我们自己开！', 'They’ve put titans and cannons in front of it. Take their core, and we’ll open it ourselves!', 'glad', 'foe'),
    ],
    calls: [
      { id: 'sorry', when: { on: 'cast', side: 1, id: 'orbital' }, lines: [cendeng('……对不住了。', '... I’m sorry about this.', 'worried', 'front')] },
      { id: 'singers', when: { on: 'gift', side: 0 }, lines: [xiaohui('又孵了一窝！这窝一出壳就会唱，没人教。', 'Another clutch! These came out singing. Nobody taught them.', 'glad', 'own')] },
      { id: 'tea', when: { on: 'captured', side: 0, site: 'aegis' }, lines: [xiaohui('穹顶底下一股茶味。他们也在这儿坐了一夜。', 'It smells of tea under this dome. They’ve been sitting up all night, too.', 'calm', { site: 'aegis' })] },
      { id: 'mother', when: { on: 'front', beyond: .6 }, lines: [muhou('……咚、咚咚……', '... knock, knock-knock ...', 'warm', 'foe'), xiaohui('母后！', 'Mother!', 'glad')] },
      { id: 'draught', when: { on: 'front', beyond: .75 }, lines: [cendeng('门缝里有风。……是暖的。', 'There’s a draught through the gate. ... It’s warm.', 'worried', 'foe')] },
    ],
    lost: {
      core: [cendeng('回去吧。路上黑，慢点走。', 'Go home. It’s dark out there. Take it slowly.', 'worried'), xiaohui('重炮怕毒蜂，泰坦怕虫母。下回两样一起带！', 'Cannons can’t stand wasps, and titans can’t stand brood mothers. Next time we bring both!', 'calm')],
      burnt: [cendeng('天亮了。可惜是这么个亮法。', 'It’s light at last. Not the way I’d have liked.', 'grave'), xiaohui('长堤上别跟他们耗。越往后退，烧得越快！', 'Let’s not get stuck on that causeway. The further back we are, the faster we burn!', 'calm')],
    },
    won: [
      { heard: 'mother', lines: [
        xiaohui('你也听见了吧？那是我母后！', 'You heard that, too, didn’t you? That’s my mother!', 'glad'),
        cendeng('……听见了。我以为，又是我听错。', '... I did. I thought I’d heard wrong again.', 'worried'),
        xiaohui('没听错。谁也没有她拍子准。', 'You hadn’t. Nobody keeps time like her.', 'warm'),
      ] },
      { lines: [
        cendeng('钥匙在这儿。……我手有点抖。', 'Here’s the key. ... My hand is shaking a little.', 'worried'),
        xiaohui('那我扶着你。', 'I’ll hold it steady, then.', 'warm'),
      ] },
    ],
    page: { item: t('摇篮上的一只小铃铛', 'A little bell from the cradle'), note: t('母后一整夜都没停过。只是每唱完一段，她会等一下，像在等谁接。不是等我们。是等谁？', 'Mother never stopped, not once all night. But after every verse she waits a moment, as if somebody else came in there. It isn’t us. Who is it?') },
  },
]
