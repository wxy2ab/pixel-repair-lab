// Levels 26 to 35, the radiant: Borrowed Light. Xianzhao goes out with a note that is a thousand years old to collect five lamps of light,
// and follows them from hand to hand: the gate had passed them on to whoever could not sleep. With every battle one more thing on the
// note can be read, until only the fold under the wax is left.
import { t } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const xianzhao = by('xianzhao'), cendeng = by('cendeng'), xiaohui = by('xiaohui'), lingqi = by('lingqi'), shanya = by('shanya'), laoshan = by('laoshan'), muhou = by('muhou'), crew = by('crew')

export const RADIANT: readonly Script[] = [
  {
    n: 26,
    about: t('弦照带着一张一千年前的借条，来星门收回五盏光。', 'With an IOU a thousand years old, Xianzhao calls at the star gate to collect five lamps of light.'),
    brief: [
      xianzhao('打扰了。光，五盏，借期一夜。逾期三十六万五千二百四十一夜。', 'Pardon the hour. Five lamps of light, lent for one night. They are 365,241 nights overdue.', 'calm', 'foe'),
      cendeng('三点十二分，灯灭了。开关没人碰过。请退到黄线外面。', 'The lamps went out at 3:12. Nobody touched a switch. Please step back behind the yellow line.', 'grave'),
      xianzhao('还没谈到利息，贵方的锤子已经举起来了。', 'We have not even come to the interest, and already your hammers are in the air.', 'amused', 'front'),
      xianzhao('火箭锤兵一锤能砸飞三个。不过推波僧推上一把，他们得退好几步。', 'One blow of a rocket hammer sends three people flying. Our tide monks, however, can push it a long way back.', 'calm'),
      xianzhao('借条上没有名字，只有一个手印。左手，沾着灯油。', 'There is no name on the IOU, only a handprint. A left hand, in lamp oil.', 'calm', 'own'),
      xianzhao('请打开他们的核心，让我比一比。比完就走，不另收上门费。', 'Kindly open up their core and let me compare. Then we shall go. There is no call-out charge.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'volley', when: { on: 'gift', side: 1 }, lines: [xianzhao('他们每隔九秒齐射一轮。', 'They all fire together every nine seconds.', 'calm'), xianzhao('这么守时的人，怎么会忘了还灯？', 'How could people this punctual forget to return a lamp?', 'amused')] },
      { id: 'hammers', when: { on: 'fell', side: 1, unit: 'hammer', n: 5 }, lines: [xianzhao('第五把锤子躺下了。看门的人，用钥匙比较合适。', 'That is the fifth hammer down. People who mind a gate might try a key.', 'amused')] },
      { id: 'warning', when: { on: 'cast', side: 1, id: 'orbital' }, lines: [cendeng('头顶那一串是警告。……打准了，抱歉。', 'That was a warning shot. ... It was meant to miss. Sorry.', 'worried')] },
      { id: 'frame', when: { on: 'front', beyond: .62 }, lines: [xianzhao('岗亭的门框上有一排手印，全是左手。', 'There is a row of handprints on your door frame. All of them left hands.', 'calm'), cendeng('换班时扶一下。右手要提灯。', 'You steady yourself when the shift changes. The right hand holds the lamp.', 'calm')] },
      { id: 'barracks', when: { on: 'razed', side: 1, id: 'barracks' }, lines: [cendeng('兵营没了。里面的人刚睡下，我都叫起来了。', 'The barracks is gone. They’d only just gone to bed. I got them all up in time.', 'worried')] },
    ],
    lost: {
      core: [xianzhao('核心碎了。借条我抱在怀里，一个角都没折。', 'The core is gone. I held the IOU to my chest, and not one corner is bent.', 'grave'), xianzhao('锤子是一路走到门口来的。下次请推波僧到半路去迎。', 'Those hammers walked all the way to our door. Next time the tide monks should meet them halfway.', 'calm')],
      any: [xianzhao('今天谈不拢。债跑不掉，门也跑不掉。', 'We shall not settle this today. A debt cannot run away. Neither can a gate.', 'calm')],
    },
    won: [
      { heard: 'frame', lines: [
        xianzhao('比过了。借条上的手印和你们门框上的一样大，也是左手。', 'I have compared them. The print on the IOU is a left hand, like every print on your door frame.', 'calm'),
        cendeng('那就是守门人按的。……我们借过灯？没人交代过。', 'Then a keeper left it. ... We borrowed lamps? Nobody ever told me.', 'worried'),
        cendeng('有个新兵说，灯灭的时候，几团光往菇林去了。圆的，自己会走。', 'One of the recruits saw some lights head for the grove when ours went out. Round ones. They were walking.', 'calm'),
      ] },
      { lines: [
        xianzhao('签名核对完了。左手，沾着灯油，是守门人换班时按的。', 'I have checked the signature. A left hand, in lamp oil: a keeper, at the change of shift.', 'calm'),
        xianzhao('诸位借过五盏光。看样子，没有人告诉过诸位。', 'You did borrow five lamps. It would seem that nobody has told you.', 'calm'),
        cendeng('……灯灭那会儿，有人看见几团圆圆的光，往菇林里滚。', '... When the lamps went out, somebody saw a few round lights rolling off into the grove.', 'worried'),
      ] },
    ],
    page: { item: t('借条的签名处：一个左手手印，沾着灯油', 'The signature on the IOU: a left hand, in lamp oil'), note: t('守门人说，光往菇林去了，圆的，自己会走。光是什么时候学会走路的？', 'According to the keepers the light has gone to the grove, round and on foot. When did light learn to walk?') },
  },
  {
    n: 27,
    about: t('菇林里滚来一大群发亮的圆灯，弦照翻开图鉴，准备逐盏登记。', 'Round, glowing lamps roll through the grove by the hundred, and Xianzhao starts to enter them one by one.'),
    brief: [
      xianzhao('找到了。圆的，发亮，自己会走。一盏，两盏……比借出去的还多。', 'Found them. Round, bright, on foot. One, two ... There are more of them than we ever lent.', 'glad', 'foe'),
      xianzhao('它们朝我们滚过来了。这么积极还债的，我头一回见。', 'They are rolling straight towards us. I have never met debtors so eager to pay.', 'glad', 'front'),
      xiaohui('什么灯呀，那都是我哥哥！一肚子酸，一夜没睡，越困越亮。', 'Lamps? Those are my brothers! Full of acid, up all night, and the sleepier they get, the more they glow.', 'amused'),
      xiaohui('还有，没一个滚在拍子上。咚、咚咚，很难吗？', 'And not one of them rolls in time. Knock, knock-knock. Is that so hard?', 'amused'),
      xianzhao('……前面那句话，我收回。', '... I withdraw my last remark.', 'worried'),
      xianzhao('晶弓手够得远，请让他们先开口。虫巢的核心不开，这些灯不会回家。', 'Our archers reach far, so let them speak first. Nobody will go home until the core of that nest is open.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'ten', when: { on: 'fell', side: 1, unit: 'popper', n: 10 }, lines: [xianzhao('第十盏。图鉴的「光源」一栏，先把它们划掉。', 'Number ten. Strike them off the list of light sources, please.', 'calm')] },
      { id: 'hug', when: { on: 'fell', side: 0, by: 'popper', n: 4 }, lines: [xianzhao('刚才有人想抱一个回来。', 'Somebody just tried to bring one home.', 'worried'), xianzhao('请在图鉴旁边添两个字：别抱。', 'Please add a line to the bestiary: do not hug.', 'calm')] },
      { id: 'rain', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [xiaohui('下雨啦！是酸的，别张嘴接！', 'It’s raining! It’s the sour kind. Don’t catch it with your mouth!', 'glad')] },
      { id: 'buoy', when: { on: 'captured', side: 0, site: 'ore' }, lines: [xianzhao('矿脉边上有只旧航标，铜壳上刻着我们的纹章。', 'There is an old buoy by the vein. The brass bears our crest.', 'calm'), xianzhao('一千年前，有光从这条路上运过。', 'A thousand years ago light was shipped along this way.', 'warm')] },
      { id: 'hatch', when: { on: 'gift', side: 1 }, lines: [xiaohui('又一窝出来了！咚，咚，咚……三下一样长，谁教的？', 'Another nest is out! Knock, knock, knock ... all the same length. Who taught them that?', 'amused')] },
    ],
    lost: {
      core: [xiaohui('你们抱了，对不对？', 'You hugged them, didn’t you?', 'amused'), xianzhao('……抱了两只。', '... Two of them.', 'worried'), xianzhao('下次弓手早些开口。等滚到脚边，就来不及谈了。', 'Next time the archers must speak up sooner. Once they have reached your feet, talking is no use.', 'calm')],
      any: [xianzhao('清点中断。已经点到的，都炸了。', 'The count has been interrupted. Everything I had counted has gone off.', 'grave')],
    },
    won: [
      { heard: 'hug', lines: [
        xianzhao('图鉴写好了：爆裂虫，会滚，会亮，别抱。', 'The entry is complete. Popper: rolls, glows, do not hug.', 'calm'),
        xiaohui('再写一句，他们很可爱！', 'Put down that they’re lovely, too!', 'glad'),
        xianzhao('写了。写在「别抱」后面。', 'I have. Right after “do not hug”.', 'amused'),
        xianzhao('真正的光走的是旧航线。林子里有只航标，指着堤道那头。', 'The real light took the old route. There is a buoy in the grove, and it points to the causeway.', 'calm'),
      ] },
      { lines: [
        xianzhao('清点完毕。几百盏，没有一盏是灯。', 'I have finished counting. Several hundred lamps, and not one of them is a lamp.', 'calm'),
        xiaohui('早就说了！不过母后讲过，从前真有灯从林子里过。', 'I told you! But Mother says real lamps used to come through here, long ago.', 'glad'),
        xianzhao('航标还立着，上面是我们的纹章。它指着堤道的方向。', 'Their buoy is still standing, with our crest on it. It points towards the causeway.', 'warm'),
      ] },
    ],
    page: { item: t('一只旧航标，铜壳上刻着光辉族的纹章', 'An old buoy with the crest of the Radiants on its brass'), note: t('图鉴补注：别抱。航标指着堤道尽头。当年运光的船，是从那里走的。', 'Added to the bestiary: do not hug. The buoy points to the far end of the causeway. That is where the light ships went.') },
  },
  {
    n: 28,
    about: t('旧航标指着堤道尽头。弦照派出第一艘日轮舰，守门人派出了战车。', 'The old buoy points down the causeway. Xianzhao sends out the first sunship, and the keepers send their tanks.'),
    brief: [
      crew('报告：船帆，薄。船底，薄。船长，也很薄。随时可以起飞。', 'Sunship checked. Sails: thin. Hull: thin. Captain: rather thin. Ready when you are.', 'glad', 'own'),
      xianzhao('造价单就不念了。念完，没人敢站在它下面。', 'I shall not read out what she cost. Nobody would dare to stand underneath her.', 'calm'),
      cendeng('现在四点零五分。钟停了，我自己数的。堤道封闭。', 'It is 4:05. The clock has stopped, so I’m counting by myself. The causeway is closed.', 'grave', 'foe'),
      xianzhao('我们只是路过。旧航线上，从前每一站都有一盏灯。', 'We are only passing through. There used to be a lamp at every stop of the old route.', 'calm', 'field'),
      cendeng('……你们那艘船飞得太低了。我的步枪够得着。', '... That ship of yours flies too low. My rifles can reach it.', 'worried'),
      xianzhao('多谢提醒。那就请棱镜和镜盾走在前面，一直走到他们的核心。', 'Thank you for the warning. Then prisms and mirrors shall go first, all the way to their core.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'ship', when: { on: 'came', unit: 'sunship', side: 0 }, lines: [crew('起飞了！请大家不要咳嗽，也不要打喷嚏。', 'We’re up! No coughing, please. No sneezing, either.', 'glad')] },
      { id: 'pods', when: { on: 'cast', side: 1, id: 'droppods' }, lines: [cendeng('空降舱平时送夜宵。今天里面坐的是人。', 'Those pods usually bring the midnight snack. Today there are people in them.', 'calm')] },
      { id: 'tracks', when: { on: 'fell', side: 1, unit: 'lynx', n: 3 }, lines: [cendeng('第三辆了。履带是上个月新换的。', 'That’s the third one. Those tracks were new last month.', 'worried')] },
      { id: 'vein', when: { on: 'captured', side: 0, site: 'ore' }, lines: [xianzhao('这里的晶矿露在地面上，产量是别处的两倍。', 'The crystals lie bare here. The vein yields twice as much as elsewhere.', 'calm'), xianzhao('造船的钱，有着落了。', 'That will pay for the ship.', 'glad')] },
      { id: 'sunk', when: { on: 'fell', side: 0, unit: 'sunship' }, lines: [crew('船没了！船长没事，自己飘下来的。', 'We’ve lost the ship! The captain is all right. Thin captains float.', 'worried')] },
      { id: 'hook', when: { on: 'razed', side: 1 }, lines: [xianzhao('拆开的墙后面露出一只旧灯钩。', 'There is an old hook behind that wall.', 'calm'), xianzhao('灰里还留着灯的印子。', 'The dust still shows where a lamp used to hang.', 'warm')] },
    ],
    lost: {
      core: [cendeng('堤道守住了。……你们船长在我这儿喝热水，喝完就送回去。', 'The causeway held. ... Your captain is here having something hot. We’ll see them home afterwards.', 'calm'), xianzhao('步枪专挑薄的打。下次让棱镜先走，船跟在后面。', 'Rifles pick on whatever is thin. Next time the prisms go first and the ship follows.', 'calm')],
      any: [xianzhao('航程取消。船票仍然有效，可以改签。', 'The voyage is cancelled. Tickets remain valid for another day.', 'calm')],
    },
    won: [
      { mark: { k: 'fell', side: 0, id: 'sunship' }, lines: [
        crew('船长问，下一艘能不能造厚一点。', 'The captain asks whether the next one could be a little thicker.', 'worried'),
        xianzhao('厚了不透光。……航线尽头有只铁箱，里面是当年的账页。', 'Thick ones let no light through. ... At the end of the route there is a box with a page of the old ledger.', 'calm'),
        xianzhao('利息一栏划掉了，划得笔直。守门人没有这么直的尺子。', 'The interest has been struck out, in a perfectly straight line. The keepers own no ruler like that.', 'calm'),
      ] },
      { heard: 'ship', lines: [
        crew('靠岸！船身完好，船长瘦了两斤。', 'Docked! The hull is whole. The captain has lost two pounds.', 'glad'),
        xianzhao('铁箱里有一张账页，利息那一栏，被一道直线划掉了。', 'The iron box here holds a page of the ledger. The column for the interest has been struck out.', 'calm'),
        cendeng('不是我们划的。我们没有这么直的尺子。', 'That wasn’t us. We don’t own a ruler that straight.', 'calm'),
        xianzhao('我知道。这是我们的尺子。', 'I know. It is one of ours.', 'worried'),
      ] },
      { lines: [
        xianzhao('堤道尽头有只铁箱，锁早就锈没了。里面是当年的账页。', 'There is an iron box at the end of the causeway. The lock has rusted away. Inside is a page of the ledger.', 'calm'),
        cendeng('利息一栏有道横线。……这么直，不是值夜的人画的。', 'Somebody has crossed out the interest. ... Nobody on a night shift draws a line that straight.', 'calm'),
        xianzhao('是我们自己人画的。还描了两遍。', 'One of our own did. And went over it twice.', 'worried'),
      ] },
    ],
    page: { item: t('一张旧账页，利息一栏画着一道笔直的横线', 'A page of the old ledger with a dead straight line through the interest'), note: t('尺子是我们的。背面画着航线的最后一站：碎环上的一座小星门，旁边写着「灯芯要换」。', 'The ruler was ours. The back shows the last stop of the route, a small gate among the broken rings: “wick needs changing”.') },
  },
  {
    n: 29,
    about: t('航线的最后一站是座小星门。灯芯刚点着，还要护它五分钟。', 'The last stop of the route is a small star gate. Its wick has just caught, and it needs five minutes of shelter.'),
    brief: [
      xianzhao('着了。请说话轻一点，关门也轻一点。', 'It has caught. Please speak softly, and do not slam any doors.', 'warm', 'own'),
      lingqi('检出明火，一处。审批编号：无。处理方式：熄灭。', 'Open flame detected: one. Permit number: none. Procedure: extinguish.', 'calm', 'foe'),
      xianzhao('它只有一粒米那么大。', 'It is the size of a grain of rice.', 'worried', 'own'),
      lingqi('已登记：一粒米大的明火。', 'Entered: open flame, size of one grain of rice.', 'calm'),
      xianzhao('五分钟后，门上十二段灯会全部亮起。在那以前，核心不能碎。', 'In five minutes all twelve lights around the gate will be lit. Until then our core must not break.', 'grave', 'own'),
      xianzhao('暗镖机从桥侧没灯的地方来，打中了还要撞人一下。请晶弓手看着天。', 'Darts come from the dark side of the bridge and dive at us even when hit. Archers, please mind the sky.', 'calm', 'front'),
    ],
    calls: [
      { id: 'darts', when: { on: 'fell', side: 1, unit: 'dart', n: 5 }, lines: [lingqi('暗镖机坠落：正常。坠落时撞到人：也正常。', 'Dart has crashed: normal. Dart has crashed into somebody: also normal.', 'calm')] },
      { id: 'hole', when: { on: 'cast', side: 1, id: 'blackhole' }, lines: [xianzhao('它们开了个黑洞，把我们的人吸成一团。', 'They have opened a black hole and pulled our people into a heap.', 'worried'), xianzhao('请轻一点，里面有人戴眼镜。', 'Gently, please. Some of them wear glasses.', 'worried')] },
      { id: 'bean', when: { on: 'charge', at: .25 }, lines: [xianzhao('三段灯亮了。那粒米，长成豆子了。', 'Three lights are on. Our grain of rice has grown into a bean.', 'warm')] },
      { id: 'borrowed', when: { on: 'turned', side: 1 }, lines: [lingqi('临时借用一名。', 'One unit borrowed, temporarily.', 'calm'), xianzhao('请写借条。', 'Sign for it, please.', 'amused')] },
      { id: 'relit', when: { on: 'revived', side: 0 }, lines: [xianzhao('续灯人又点亮了一位。这处明火，也没有审批。', 'The lamplighter has relit one of us. Another flame without a permit.', 'amused')] },
      { id: 'colours', when: { on: 'charge', at: .5 }, lines: [lingqi('光谱不符。灯座里的光，来自不同批次。', 'Spectrum mismatch. The light in this base comes from several batches.', 'calm'), xianzhao('可是我们只送过一批。', 'But we only ever sent one.', 'worried')] },
    ],
    lost: {
      core: [lingqi('明火已熄灭。现场温度：下降一度。', 'Flame extinguished. Temperature on site: down by one degree.', 'calm'), lingqi('……本机没有预料到会冷。', '... This unit had not expected it to get cold.', 'worried'),
        xianzhao('它们是从侧面来的。下次多留几双眼睛看天。', 'They came in from the side. Next time let us keep more eyes on the sky.', 'calm')],
      any: [xianzhao('灯芯还能再点。手稳一点就好。', 'A wick can be lit again. All it takes is a steady hand.', 'warm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        lingqi('十二段灯，全亮。明火改登记为：照明设备。', 'Twelve lights, all on. Open flame re-entered as: lighting.', 'calm'),
        lingqi('审批编号：零零一。', 'Permit number: 001.', 'warm'),
        xianzhao('多谢。……不过请看灯座，里面的光有深有浅。', 'Much obliged. ... But do look into the base. Some of the light is pale, and some is dark.', 'calm'),
        xianzhao('我们只借出过一种。其余的，是谁添的？', 'We lent only one kind. Who added the rest?', 'worried'),
      ] },
      { lines: [
        xianzhao('它们走了。灯芯还亮着，我坐在旁边看着它。', 'They have gone. The wick is still burning. I shall sit beside it for a while.', 'warm'),
        lingqi('提醒：灯座里混有别处来的光。来源不明，无人登记。', 'Notice: some of the light in this base comes from elsewhere. Origin unknown. Never declared.', 'calm'),
        xianzhao('有人悄悄添过灯，还不肯说。', 'So somebody has been topping it up, and never said a word.', 'amused'),
      ] },
    ],
    page: { item: t('从灯座上刮下来的一点光，包在纸里', 'A scraping of light from the lamp base, folded in paper'), note: t('对着看，有深有浅。借出去一种颜色，收回来好几种，账平不了。', 'It has several shades. We lent one colour and got back more than one. The books will not balance.') },
  },
  {
    n: 30,
    about: t('两队收账人在陨坑里碰了面，手里的借条一模一样。', 'Two bands of collectors meet in a crater, each holding the very same IOU.'),
    brief: [
      crew('晚上好。恕我直言，您手里那张借条是假的。', 'Good evening. If I may say so, the IOU in your hand is a forgery.', 'calm', 'foe'),
      xianzhao('晚上好。真巧，我正要对您说这句话。', 'Good evening. How odd. I was about to say the same to you.', 'calm', 'own'),
      crew('我这张有四十六道折痕，每一道我都叫得出年份。', 'Mine has forty-six creases, and I can put a year to each.', 'calm'),
      xianzhao('我这张四十七道。最后一道粘着蜡，打不开，不影响本金。', 'Mine has forty-seven. The last is stuck with wax and will not open. It does not affect the principal.', 'calm'),
      xianzhao('我们会什么，他们就会什么。这一仗，等于跟镜子打。', 'Whatever we can do, they can do. It will be like fighting a mirror.', 'amused', 'front'),
      xianzhao('谁的核心留到最后，谁的借条算数。这规矩不体面，可双方都签了字。', 'Whoever still has a core at the end holds the valid IOU. An undignified rule, but both sides have signed it.', 'calm', 'field'),
    ],
    calls: [
      { id: 'returned', when: { on: 'reflected', side: 0 }, lines: [xianzhao('镜子退回去一支箭，请签收。', 'One arrow, returned to sender. Kindly sign for it.', 'calm'), crew('拒收。', 'Refused.', 'calm')] },
      { id: 'halo', when: { on: 'cast', side: 1, id: 'sanctuary' }, lines: [xianzhao('他们撑起圣域了。灯摆的位置，和我们一模一样。', 'They have raised a sanctuary, and set out its lamps exactly as we do.', 'calm')] },
      { id: 'receipt', when: { on: 'captured', side: 0, site: 'ore' }, lines: [xianzhao('晶矿收下了。收据留在桌上。', 'We have taken the vein. I left a receipt on the table.', 'amused')] },
      { id: 'cloister', when: { on: 'razed', side: 1, id: 'cloister' }, lines: [crew('那是我们的执光院！', 'That was our cloister!', 'worried'), xianzhao('抱歉。它太像我们那座，我看着也心疼。', 'My apologies. It looks so much like ours that it hurt me, too.', 'worried')] },
      { id: 'relit', when: { on: 'revived', side: 0 }, lines: [xianzhao('续灯人点亮了一位。当年那五盏，也是这样点的吧。', 'The lamplighter has relit one of us. That must be how the five lamps were lit, back then.', 'warm')] },
    ],
    lost: {
      core: [crew('承让。您的借条，先由我们保管。', 'Much obliged. We shall look after your IOU for the time being.', 'calm'), xianzhao('请平放。边角很脆。', 'Keep it flat, please. The corners are brittle.', 'worried'),
        xianzhao('他们的光轮专追车和船。下次多派些走路的。', 'Their discs go after carts and ships. Next time we should send more people on foot.', 'calm')],
      any: [crew('天快亮了，改天再对账。', 'It is nearly morning. Let us compare accounts another day.', 'calm')],
    },
    won: [
      { heard: 'returned', lines: [
        crew('刚才那支箭，我补签了。借条也请您过目。', 'I have signed for that arrow after all. And here is our IOU.', 'calm'),
        xianzhao('两张叠在一起，对着灯看……背面有字，压到正面来了。', 'Lay them together and hold them to the lamp ... There is writing on the back. It has pressed through.', 'glad'),
        crew('一式两份，都是真的。这份副本，本该送到星门去。', 'The same IOU, in duplicate. Both are genuine. This copy should have gone to the gate.', 'worried'),
        xianzhao('什么时候？', 'When?', 'calm'),
        crew('……一千年前。路上耽搁了。', '... A thousand years ago. We were held up.', 'worried'),
      ] },
      { lines: [
        crew('等等。把两张叠起来，对着光。', 'Wait. Put one on top of the other and hold them up to the light.', 'glad'),
        xianzhao('笔画全对得上。而且背面还有一行，从这边看是反的。', 'Every stroke matches. And there is another line on the back. From this side it reads backwards.', 'glad'),
        crew('一式两份。我们是来送副本的。', 'It is a duplicate. We only came to deliver the copy.', 'worried'),
        xianzhao('晚了一千年。', 'You are a thousand years late.', 'calm'),
        crew('……路不好走。', '... The roads were bad.', 'worried'),
      ] },
    ],
    page: { item: t('两张借条叠在一起，背面有字，还读不出来', 'Two IOUs, one on top of the other. There is writing on the back that nobody can read yet'),
      note: t('副本里夹着一张送货单。光到了门上，门又把它分给了别人。收件人：孵化室。', 'A delivery slip was tucked into the copy. Once the light had reached the gate, the gate passed some on. To: the hatchery.') },
  },
  {
    n: 31,
    about: t('送货单上写着孵化室。弦照点了盏灯，想请收件人来谈谈，结果全窝都来了。', 'The slip says: the hatchery. Xianzhao lights a lamp to ask the recipient over for a talk. The whole nest comes.'),
    brief: [
      xiaohui('灯！这边有灯！跟着我飞，咚、咚咚！', 'A lamp! Over here, there’s a lamp! Fly along with me: knock, knock-knock!', 'glad', 'foe'),
      xianzhao('我点灯，是想请一位来谈谈。', 'I lit it to invite one person for a talk.', 'worried', 'own'),
      xiaohui('窝里的卵凉了，越敲越慢。谁听了都会出来找火。', 'Our eggs have gone cold. They knock slower and slower. Anyone would go out and look for a fire.', 'worried'),
      xianzhao('送货单写着：孵化室，光一份。签收处是个很小的爪印。', 'The slip says: hatchery, one share of light. It was signed for with a very small claw.', 'calm'),
      xianzhao('等星尘刮起来，谁也看不远，毒蜂会贴着脸飞。晶弓手和光轮手请抬头。', 'Once the dust blows, nobody sees far, and the wasps will be in our faces. Archers, discus throwers: look up.', 'calm', 'front'),
      xiaohui('想见母后？先把我们的核心敲开。记得敲在点子上！', 'You want to see Mother? Knock our core open first. And keep to the beat!', 'amused', 'foe'),
    ],
    calls: [
      { id: 'stag', when: { on: 'skill', unit: 'stag', side: 1 }, lines: [xianzhao('巨锹王叼走一位，又还回来了。还得有点远。', 'A stag king took one of us away and gave them back. From some distance.', 'amused')] },
      { id: 'dust', when: { on: 'sky', id: 'dust' }, lines: [xianzhao('什么都看不见了。灯还亮着，所以他们看得见我们。', 'I cannot see a thing. The lamp is still lit, so they can see us.', 'worried')] },
      { id: 'wasps', when: { on: 'fell', side: 1, unit: 'wasp', n: 5 }, lines: [xiaohui('别打他们！……好吧，是他们先蜇的。', 'Leave them alone! ... All right, they stung first.', 'worried')] },
      { id: 'asleep', when: { on: 'fell', side: 1, unit: 'stag' }, lines: [xianzhao('巨锹王睡着了。请绕着走，它翻身会压到人。', 'The stag king has dropped off. Walk around it, please. It may turn over.', 'calm')] },
      { id: 'shiver', when: { on: 'gift', side: 1 }, lines: [xiaohui('又出来一窝！冻得直抖，好在抖在拍子上。', 'Another nest is out! They’re shivering. At least they shiver in time.', 'worried')] },
      { id: 'warm', when: { on: 'lost', site: 'ore' }, lines: [xianzhao('矿脉让他们占了。上面趴满了虫，看着很暖和。', 'They have taken the vein. It is covered in bugs now. They do look warm.', 'amused')] },
      { id: 'corridor', when: { on: 'razed', side: 1 }, lines: [xiaohui('那是走廊，里面没有人！', 'That was only the corridor! Nobody was in there.', 'worried'), xiaohui('……咦，从这儿看得见你们的灯。', '... Oh. You can see your lamp from here.', 'glad')] },
    ],
    lost: {
      core: [xiaohui('灯归我们啦！……你们别走呀，旁边还有位置。', 'The lamp’s ours! ... Don’t go. There’s room next to it.', 'glad'), xianzhao('巨锹王怕光轮，毒蜂也怕。光轮手我带少了。', 'Stag kings dread the discus, and so do wasps. I brought too few throwers.', 'calm')],
      any: [xianzhao('灯芯我掐了。暗一点，大家都好说话。', 'I have put out the lamp. People talk more easily in the dark.', 'calm')],
    },
    won: [
      { heard: 'dust', lines: [
        xiaohui('星尘都停了，灯怎么还亮着？你没关？', 'The dust has stopped, and your lamp’s still on? You never turned it off?', 'amused'),
        xianzhao('客人还没走，不好关灯。', 'One does not put out the lamp while there are guests.', 'warm'),
        xiaohui('母后说，孵化室收到过光，那盏灯早就……哎呀。', 'Mother says the hatchery did get some light, and that lamp has long been ... oops.', 'worried'),
        xianzhao('我没听见。送货单还有第二行：老山。备注：怕黑。', 'I heard nothing. There is a second line on the slip. To: Old Mountain. Remark: afraid of the dark.', 'amused'),
      ] },
      { lines: [
        xianzhao('请问，送到孵化室的那盏灯，现在在哪里？', 'The lamp that was sent to the hatchery. Where is it now, if I may ask?', 'calm'),
        xiaohui('在……我去问母后！你先别过来！', 'It’s ... I’ll ask Mother! Don’t come any closer!', 'worried'),
        xianzhao('那我先看第二行。收件人：老山。备注：怕黑。', 'Then I shall turn to the second line. To: Old Mountain. Remark: afraid of the dark.', 'amused'),
      ] },
    ],
    page: { item: t('一张送货单，签收处是个小爪印', 'A delivery slip, signed with a tiny claw'), note: t('光借给了门，门拿去哄人睡觉。合同里没写可以，也没写不可以。', 'The light was lent to the gate, and the gate used it to help people sleep. The contract does not allow this. Nor does it forbid it.') },
  },
  {
    n: 32,
    about: t('有一份光送给了怕黑的老山。它抱了一千年，觉得才刚抱热。', 'One share went to a hill that fears the dark. After a thousand years in its arms, the light is just getting warm.'),
    brief: [
      shanya('嘘。它刚抱上没多久。', 'Hush. It’s only just got hold of it.', 'calm', 'foe'),
      xianzhao('送货单上的日期，是一千年前。', 'According to the slip, that was a thousand years ago.', 'calm', 'own'),
      shanya('对呀，刚才。', 'That’s right. Just now.', 'amused'),
      laoshan('……嗯。', '... Mm.', 'worried', 'foe'),
      shanya('它说再抱一会儿。山说的一会儿，你怕是等不完。', 'It says, a little longer. With a hill, I don’t think you can wait that long.', 'warm'),
      xianzhao('棘晶兽满背是刺，谁砍它谁先受伤。光轮手请站远些，巨像也归你们。', 'Whoever strikes a thornback is hurt first. Discus throwers, stand well back. The giants are yours as well.', 'calm', 'front'),
      xianzhao('光就在他们的核心后面，隔着石头。请打开，动作轻一点。', 'The light is behind their core, with stone all around it. Open it, please. Gently.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'rocks', when: { on: 'cast', side: 1, id: 'meteorrain' }, lines: [shanya('它翻了个身，掉了点皮。', 'It turned over. A bit of it came off.', 'amused')] },
      { id: 'stretch', when: { on: 'skill', unit: 'hill', side: 1 }, lines: [shanya('双拳砸地，那是在伸懒腰。', 'Both fists on the ground: that’s just a stretch.', 'calm'), shanya('看见它举手，就往旁边站。', 'When the arms go up, step aside.', 'worried')] },
      { id: 'pillar', when: { on: 'caged', side: 1 }, lines: [xianzhao('石柱把我们的一位顶到了半空。', 'Their pillars have lifted one of us into the air.', 'worried'), xianzhao('据说视野很好。', 'The view is said to be excellent.', 'amused')] },
      { id: 'giant', when: { on: 'fell', side: 1, unit: 'hill', n: 2 }, lines: [shanya('那一座也躺下了。别叫它，让它躺着。', 'That one has lain down, too. Don’t call it. Let it lie.', 'warm')] },
      { id: 'volcano', when: { on: 'came', unit: 'volcano', side: 1 }, lines: [shanya('火山也来了。它怕黑，走到哪儿都自己点着。', 'Here’s a volcano. It’s scared of the dark, too, so it keeps itself lit.', 'amused')] },
      { id: 'drones', when: { on: 'captured', side: 0, site: 'drones' }, lines: [xianzhao('蜂房到手。无人机看见我们的灯，以为下班了。', 'The hive is ours. The drones saw our lamps and thought it was time to go home.', 'amused')] },
      { id: 'glow', when: { on: 'core', side: 1, below: .75 }, must: true, lines: [xianzhao('核心裂了一条缝。光漏出来，在冰上画了个圈。', 'There is a crack in the core. Light leaks out and draws a ring on the ice.', 'glad')] },
    ],
    lost: {
      core: [shanya('你看，吓着它了。现在抱得更紧了。', 'Look, you’ve frightened it. Now it’s holding on even tighter.', 'worried'), xianzhao('巨像还站着，我们先躺下了。光轮手和推波僧，该多请几位。', 'We lay down before the giants did. We should have asked for more discus throwers and tide monks.', 'calm')],
      any: [shanya('明天再来吧。明天，就是一会儿以后。', 'Come back tomorrow. Tomorrow’s only a little while from now.', 'calm')],
    },
    won: [
      { heard: 'glow', lines: [
        xianzhao('冰上那个圈，是星环。圈上留着五个灯位。', 'That ring on the ice is the star ring. It has places for five lamps.', 'glad'),
        shanya('门就长这样。躺着看，最好看。', 'That’s what the gate looks like. It’s prettiest lying down.', 'warm'),
        laoshan('……黑。', '... Dark.', 'worried'),
        xianzhao('给您留一盏小的。利息，就不算了。', 'I shall leave you a small one. We need not talk about interest.', 'warm'),
      ] },
      { lines: [
        xianzhao('石头打开了。光穿过一层层岩石，在冰上画出整座星环。', 'The stone is open. The light shines through layer upon layer and draws the whole star ring on the ice.', 'glad'),
        xianzhao('五个灯位。我们借出去的，正好五盏。', 'Places for five lamps. We lent exactly five.', 'calm'),
        shanya('它问，能不能留一盏。它说它不怕黑，就是问问。', 'It’s asking if one could stay. It isn’t scared of the dark, it says. It’s only asking.', 'warm'),
        xianzhao('留一盏小的。利息免了。', 'A small one, then. Free of interest.', 'warm'),
      ] },
    ],
    page: { item: t('一张拓片：光在冰上画出的星环，五个灯位', 'A rubbing of the star ring as the light drew it on the ice, with places for five lamps'),
      note: t('给老山留了一盏小的，利息一栏空着。从业以来头一回留空，看着不太习惯。', 'Left Old Mountain a small lamp. The column for the interest is blank. My first blank ever. I am not used to the look of it.') },
  },
  {
    n: 33,
    about: t('要读借条背面的字，得有很亮的光。恒星今晚正好爆发，守门人的炮艇也正好要来。', 'It takes a great deal of light to read the back of the IOU. The star obliges, and so do the keepers’ gunships.'),
    brief: [
      cendeng('五点四十分，我数的。五分半钟以后天亮。天亮以前，门要回到我手里。', '5:40, by my count. Sunrise in five and a half minutes. Before that, I want the gate back.', 'grave', 'foe'),
      xianzhao('请问是哪一条规定？', 'Under which rule, if I may ask?', 'calm', 'own'),
      cendeng('没有规定。夜里的门，是我的班。', 'No rule. At night the gate is my shift.', 'grave'),
      xianzhao('我需要很亮的光。借条背面压着字，普通的灯照不透。', 'I need a very bright light. There is writing on the back of this IOU, and no lamp gets through the paper.', 'calm'),
      xianzhao('请守住核心，等十二段灯亮齐。耀斑一来，双方开火都快四成半。', 'Hold the core until all twelve lights are on. During a flare both sides fire 45% faster.', 'calm', 'own'),
      cendeng('炮艇先到，重炮在后面。……我提醒过你们了。', 'The gunships will get there first, the big guns after that. ... You have been warned.', 'worried', 'front'),
    ],
    calls: [
      { id: 'flare', when: { on: 'sky', id: 'flare' }, lines: [xianzhao('耀斑来了。纸透亮，墨水比刚才深了一层。', 'A flare. The paper glows, and the ink is a shade darker than before.', 'glad')] },
      { id: 'pilots', when: { on: 'fell', side: 1, unit: 'swift', n: 5 }, lines: [cendeng('第五架。飞行员都是夜班，再过一会儿就该下班了。', 'That’s five gunships. The pilots are on nights. They were nearly done.', 'worried')] },
      { id: 'polish', when: { on: 'fell', side: 1, unit: 'cannon' }, lines: [cendeng('那门炮，我擦了一下午。', 'I spent a whole afternoon polishing that gun.', 'worried')] },
      { id: 'hired', when: { on: 'captured', side: 1, site: 'mercs' }, lines: [cendeng('佣兵我雇下了。按小时算，算到天亮。', 'I’ve hired the mercenaries. By the hour, until sunrise.', 'calm')] },
      { id: 'words', when: { on: 'charge', at: .5 }, must: true, lines: [xianzhao('认出五个字了：夜里给大家。', 'I can make out four words: “for everyone at night”.', 'glad'), cendeng('给大家什么？', 'What for everyone?', 'calm'),
        xianzhao('没有数字的句子，最难办。', 'A sentence without a figure in it. Those are the hardest.', 'worried')] },
      { id: 'dawn', when: { on: 'charge', at: .8 }, lines: [cendeng('天边发白了。……灯还亮着，我看见了。', 'It’s getting light over there. ... Your lamps are still on. I can see them.', 'calm')] },
    ],
    lost: {
      core: [cendeng('门回来了。……灯芯别动，让它亮着。', 'The gate is back. ... Leave that wick alone. Let it burn.', 'calm'), xianzhao('炮艇怕晶弓手和光轮手，重炮怕飞得高的。我把人派反了。', 'Gunships dread archers and discus throwers, and big guns dread fliers. I sent ours the wrong way round.', 'calm')],
      any: [xianzhao('字没读完，纸也没烧着。下次接着读。', 'I did not finish reading, but the paper did not catch fire. We shall go on next time.', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        cendeng('天亮了。门没丢，是你们守的。……我写进本子里了。', 'It’s morning. The gate is still here, and you kept it. ... I’ve put that in the book.', 'warm'),
        xianzhao('怎么写的？', 'What did you put?', 'calm'),
        cendeng('五点四十五分半，交接正常。', '5:45 and a half. Handover in order.', 'warm'),
        xianzhao('借条上那句「夜里给大家」，给了多少夜，得找个记账更细的人问问。', '“For everyone at night”, says the IOU. For how many nights? I must ask somebody with better books.', 'calm'),
      ] },
      { heard: 'words', lines: [
        cendeng('我的人退了。刚才那句，你再念一遍。', 'My people have pulled back. Read me that line again.', 'calm'),
        xianzhao('夜里给大家。后面的字，还粘在蜡里。', '“For everyone at night.” The rest is still under the wax.', 'calm'),
        cendeng('……听着像交班时说的话。', '... It sounds like something you’d say at a change of shift.', 'worried'),
      ] },
      { lines: [
        cendeng('退了。炮艇要加油，人要吃早饭。', 'We’re pulling out. The gunships need fuel, and the people need breakfast.', 'calm'),
        xianzhao('天还没全亮，墨水倒是醒了。纸背透出五个字：夜里给大家。', 'It is not quite day yet, but the ink has woken up. Four words show through: “for everyone at night”.', 'glad'),
        cendeng('这也算借条？', 'And that’s supposed to be an IOU?', 'calm'),
      ] },
    ],
    page: { item: t('晒过恒星的借条，背面透出五个字', 'The IOU after its time in the sun, with four words showing through'), note: t('夜里给大家。没有数字，没法入账。灯一共亮过多久？暗械有一本精确到秒的账。', '“For everyone at night.” No figures, so I cannot enter it. How long did the lamps burn? The machines keep books to the second.') },
  },
  {
    n: 34,
    about: t('暗械送来一张账单：一千年的照明电费，请光辉族付清。', 'The machines present a bill for a thousand years of lighting, payable by the Radiants.'),
    brief: [
      lingqi('账单一份。项目：照明用电。时长：一千年。应付方：光辉族。', 'One invoice. Item: power for lighting. Period: one thousand years. Payable by: the Radiants.', 'calm', 'foe'),
      xianzhao('……请让我坐一会儿。', '... Allow me to sit down.', 'worried', 'own'),
      xianzhao('光是我们出的。您听说过有人向太阳收电费吗？', 'We supplied the light. Have you ever heard of anyone sending the sun an electricity bill?', 'calm'),
      lingqi('光由贵方提供。开关由我方提供。', 'You supplied the light. We supplied the switch.', 'calm'),
      xianzhao('它们的账精确到秒，我正想借来看看。账本就锁在核心里。', 'Their books are exact to the second, and I should love to see them. They are locked inside that core.', 'calm', 'foe'),
      xianzhao('影刃走路没有影子，第一刀最狠。请镜盾卫站密一些，别留门缝。', 'Shades cast no shadow, and their first cut is the deepest. Mirror guards, stand close and leave no gaps.', 'worried', 'front'),
    ],
    calls: [
      { id: 'pardon', when: { on: 'fell', side: 1, unit: 'shade' }, lines: [xianzhao('原来这里站着一位。失敬。', 'So somebody was standing here. I do beg your pardon.', 'amused')] },
      { id: 'clerk', when: { on: 'skill', unit: 'crane', side: 1 }, lines: [lingqi('清走障碍物一件。', 'One obstacle cleared away.', 'calm'), xianzhao('那是我们的会计。', 'That was our bookkeeper.', 'worried')] },
      { id: 'free', when: { on: 'frozen', side: 0 }, lines: [lingqi('静滞期间，不计电费。', 'Time spent in stasis is not billed.', 'calm'), xianzhao('难得有一项免费。', 'At last, something free of charge.', 'amused')] },
      { id: 'seconded', when: { on: 'turned', side: 1 }, lines: [lingqi('贵方一名员工，已转来我方核对账目。', 'One of your staff has come over to help us check the figures.', 'calm')] },
      { id: 'sweep', when: { on: 'learned', id: 'r-sweep' }, lines: [xianzhao('万象镜转得更勤了。现在，影子也有影子了。', 'Our mirror turns twice as fast. Now even the shadows cast a shadow.', 'glad')] },
      { id: 'tape', when: { on: 'razed', side: 1 }, lines: [xianzhao('拆下来的墙里掉出一卷纸带。', 'A roll of tape has fallen out of that wall.', 'calm'), xianzhao('每一秒旁边，都写着一个人数。', 'Next to every second there is a head count.', 'worried')] },
    ],
    lost: {
      core: [lingqi('贵方核心离线。催款：暂停。', 'Your core is offline. Collection: suspended.', 'calm'), lingqi('……您掉了一截纸带，请收好。', '... You have dropped a length of tape. Please keep it.', 'warm'),
        xianzhao('影刃是从没人看的地方进来的。镜子该转勤一些。', 'The shades came in where nobody was looking. The mirror should turn more often.', 'calm')],
      any: [xianzhao('账单我收下了。付不付，看完再说。', 'I accept the invoice. Whether I pay it is another matter.', 'calm')],
    },
    won: [
      { heard: 'tape', lines: [
        lingqi('纸带移交。左列：时间。右列：门前人数。', 'Tape handed over. Left column: time. Right column: people at the gate.', 'calm'),
        xianzhao('从头看到尾，没有一秒是零。', 'I have been through all of it. There is not one zero.', 'worried'),
        lingqi('确认。灯亮着，就有人在等。等什么：字段为空。', 'Confirmed. Whenever the lamps were on, somebody was waiting. Waiting for: field empty.', 'calm'),
        xianzhao('……电费，我付。', '... I shall pay for the power.', 'warm'),
      ] },
      { lines: [
        xianzhao('这一列是时间。旁边这一列呢？', 'This column is the time. And the one beside it?', 'calm'),
        lingqi('门前人数。最少的一秒：一人。三点十二分。', 'People at the gate. Fewest in any second: one. At 3:12.', 'calm'),
        xianzhao('……那时候，门口只有一个人。', '... So there was only one person at the gate.', 'worried'),
        lingqi('最后一份光在虫巢下方。那里的计数：四千。', 'The last share of the light is beneath a nest. Head count there: four thousand.', 'calm'),
      ] },
    ],
    page: { item: t('一卷计时纸带，每一秒旁边都记着人数', 'A roll of timing tape with a head count for every second'), note: t('一千年，没有一个零。门前一直有人。最后一份光在虫巢底下，纸带上写着：四千。', 'A thousand years and not one zero. There was always somebody at the gate. The last share is beneath a nest. The tape says: four thousand.') },
  },
  {
    n: 35,
    about: t('最后一份光压在虫巢底下，四千颗卵围着它睡觉。', 'The last share of the light lies beneath a nest, with four thousand eggs asleep around it.'),
    brief: [
      xiaohui('轻一点走！四千颗卵刚睡着。……三千九百九十九颗。', 'Walk softly! Four thousand eggs have just dropped off. ... Three thousand nine hundred and ninety-nine.', 'worried', 'foe'),
      xiaohui('醒的那颗在敲壳，说你们走路没有拍子。', 'One’s awake. It’s knocking to tell you that you can’t walk in time.', 'amused'),
      xianzhao('账上只差这一份了。我看一眼就走。', 'It is the only share still open in my books. One look, and I shall be gone.', 'calm', 'own'),
      muhou('带这么多人，来看一眼。', 'So many people, for one look.', 'warm', 'foe'),
      muhou('孩子们怕冷。想拿光，先过我这关。', 'My little ones feel the cold. If you want that light, you must get past me.', 'grave'),
      xianzhao('虫母走到哪里，就产到哪里，请先照看她们。后排的酸囊虫，归飞得高的人管。', 'Brood mothers lay wherever they walk, so see to them first. The bloaters in the back are for our fliers.', 'calm', 'front'),
      xianzhao('他们的核心就是巢门。……这笔账，我情愿收得慢一点。', 'Their core is the door of the nest. ... For once, I would not mind collecting slowly.', 'worried', 'foe'),
    ],
    calls: [
      { id: 'larvae', when: { on: 'came', unit: 'larva', side: 1 }, lines: [xianzhao('脚边全是小虫。请看着路，他们刚出生。', 'There are hatchlings all around our feet. Mind your step. They were just born.', 'worried')] },
      { id: 'rain', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [muhou('下雨了。地上凉，别坐着。', 'It is raining. Do not sit on the ground, you will catch cold.', 'warm')] },
      { id: 'hatch', when: { on: 'gift', side: 1 }, lines: [xiaohui('听，咚、咚咚。……这一窝全对了！', 'Listen. Knock, knock-knock. ... This nest has got it right!', 'glad')] },
      { id: 'brood', when: { on: 'fell', side: 1, unit: 'brood' }, lines: [muhou('她走累了。让她睡一会儿。', 'She is tired from walking. Let her sleep a little.', 'warm')] },
      { id: 'lamps', when: { on: 'came', unit: 'popper', side: 1 }, lines: [xianzhao('圆圆的，会亮的，又来了。……谁也不许抱。', 'Here they are again, round and glowing. ... Nobody hugs them.', 'amused')] },
      { id: 'doorstep', when: { on: 'front', behind: .2 }, lines: [xianzhao('他们快到门口了。请把灯都拿进屋。', 'They are almost at our door. Please bring all the lamps inside.', 'grave')] },
      { id: 'glow', when: { on: 'front', beyond: .62 }, lines: [xianzhao('看见了。巢缝里透出光，暖黄色的。', 'I can see it. A warm yellow light in the cracks of the nest.', 'warm'), xianzhao('他们围着它，睡了一圈又一圈。', 'They are asleep around it, ring after ring.', 'warm')] },
      { id: 'due', when: { on: 'time', at: 480 }, lines: [xianzhao('天热起来了，两边的核心都在发烫。', 'It is getting hot, and both cores are glowing.', 'worried'), xianzhao('这笔账，快到期了。', 'This account is about to fall due.', 'calm')] },
    ],
    lost: {
      core: [muhou('回去吧。外面凉，多穿一点。', 'Go home now. It is cold out. Put something on.', 'warm'), xianzhao('……她还给我披了一条毯子。', '... She put a blanket round my shoulders.', 'worried'),
        xianzhao('虫母走到哪里，哪里就多一窝。下次先请她们歇下。', 'Wherever a brood mother walks there is one more nest. Next time let us see them to bed first.', 'calm')],
      burnt: [xianzhao('恒星先结了我们的账。还亮着的灯，都搬到阴凉处去。', 'The star closed our account first. Whatever is still alight, move it into the shade.', 'grave')],
      any: [xianzhao('今天不收了。那盏灯，有人用着。', 'No more collecting today. That lamp is in use.', 'warm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'burnt' }, lines: [
        xianzhao('太阳把巢门晒开了。请都停在门口，里面的人还睡着。', 'The sun has opened the nest for us. Everybody stop at the door, please. They are still asleep in there.', 'calm'),
        xiaohui('脚擦干净再进来！', 'Wipe your feet before you come in!', 'worried'),
      ] },
      { lines: [
        xianzhao('门开了。请都停在门口，把鞋上的土擦一擦。', 'The door is open. Everybody stop here, please, and wipe your shoes.', 'calm'),
        xiaohui('你怎么不进去拿？', 'Why aren’t you going in to get it?', 'calm'),
        xianzhao('手有点冷。让我先站一会儿。', 'My hands are cold. Let me stand here for a moment.', 'warm'),
      ] },
    ],
    page: { item: t('弦照的账本，翻在最后一行', 'Xianzhao’s ledger, open at the last line'), note: t('光，五盏。应还：无。备注：赠予。这两个字写了三遍，前两遍太小了。', 'Light, five lamps. Due: nothing. Remark: a gift. I had to write that three times. The first two came out too small.') },
  },
]
