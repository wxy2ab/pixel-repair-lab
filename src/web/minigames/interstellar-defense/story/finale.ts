// What is said in the first night shift, tasks 76 to 80. All five lamps burn, and before anybody can take over, the old gate reads out five
// orders of a thousand years ago. Each shift has a voice of its own that hands something real on to the next one, and in the last of them
// everybody is there. What the last line of the shift book says is told in the scene after it, so nobody quotes it here.
import { t, type RaceId } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice, race?: RaceId) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look, race })
const cendeng = by('cendeng'), xiaohui = by('xiaohui'), xianzhao = by('xianzhao'), lingqi = by('lingqi'), shanya = by('shanya'), muhou = by('muhou'), recruit = by('recruit')
/** The old gate reads from a worn tape. */
const gate = by('tape')
const sister = by('crew', 'swarm'), lampwright = by('crew', 'radiant'), workmate = by('crew', 'dark')

export const FINALE: readonly Script[] = [
  {
    n: 76,
    about: t('有船来接班，旧星门却在念一条不准靠岸的命令。', 'The relief is coming by ship, and the old gate reads out an order that forbids ships.'),
    brief: [
      cendeng('五盏灯都亮着。今晚十点，夜班头一回正式接班，我来开门。', 'All five lamps are burning. At ten tonight the night shift takes over for the first time, and I open the gate.', 'calm', 'own'),
      gate('……第一条……入夜以后……不准来船靠岸……', '... order one ... after nightfall ... no ship may dock ...', 'calm', 'foe'),
      cendeng('一千年前的命令，没人撤过。走过来的是它的影子，样子像暗械，里面没有人。', 'A thousand years old, and nobody ever took it back. Its shadows are coming. They look like machines, with nobody inside.', 'worried', 'front'),
      lingqi('确认。我在你旁边。对面那些没有编号。', 'Confirmed. I am standing next to you. Those over there have no numbers.', 'calm'),
      cendeng('两艘接班船已经在路上了。以前有船夜里来，我当成入侵者赶走过。', 'Two relief ships are on their way. I once took a ship in the night for an intruder and sent it off.', 'worried'),
      cendeng('雷达听得见舱里的动静。三盏航标灯，各等各的客人。', 'The radar can hear what goes on inside. There are three harbour lights, and each one waits for somebody else.', 'calm', { spot: 'light1' }),
    ],
    calls: [
      { id: 'ship', must: true, when: { on: 'task', id: 'ship', n: 1 }, lines: [cendeng('第一艘到了，熄着灯停在外面，没报名字。', 'The first ship is here. It lies out there with its lights off and has given no name.', 'calm', { spot: 'ship0' })] },
      { id: 'knock', when: { on: 'task', id: 'knock' }, lines: [cendeng('咚、咚咚。……这个敲法，我认得。', 'Knock, knock-knock. ... I know that knock.', 'warm')] },
      { id: 'paper', when: { on: 'task', id: 'paper' }, lines: [cendeng('有人在船上算利息，算得很小声。', 'Somebody on board is working out the interest, very quietly.', 'amused')] },
      { id: 'snore', when: { on: 'task', id: 'snore' }, lines: [cendeng('舱里在打呼噜，四秒一次。', 'There’s snoring on board. Once every four seconds.', 'amused')] },
      { id: 'wrong', when: { on: 'task', id: 'wrong' }, lines: [cendeng('灯点错了，它在往外漂。……是我没听清。', 'That was the wrong light, and it’s drifting off. ... I didn’t listen well enough.', 'worried')] },
      { id: 'course', when: { on: 'task', id: 'course' }, lines: [recruit('船头转过来了，朝我们这边开！', 'It’s turning its bow. It’s coming our way!', 'glad')] },
      { id: 'half', when: { on: 'task', id: 'docked', n: 1 }, lines: [cendeng('靠稳了一艘。十点的班，人到了一半。', 'One is in. Half of the ten o’clock shift is here.', 'warm', { spot: 'pier0' })] },
      { id: 'second', when: { on: 'task', id: 'ship', n: 2 }, lines: [cendeng('第二艘。门开着，我在听。', 'The second ship. The gate is open, and I’m listening.', 'calm', { spot: 'ship1' })] },
      { id: 'steps', when: { on: 'task', id: 'column', n: 4 }, lines: [lingqi('又一队影子。步幅和上一队完全相同。', 'Another column of shadows. The steps are exactly as long as before.', 'calm', 'front')] },
    ],
    lost: {
      gone: [cendeng('有一艘走了。它等过我们。雷达一听出舱里是谁，灯就该亮。', 'One of them has left. It did wait for us. As soon as the radar knows who is on board, there has to be a light.', 'grave')],
      sunk: [cendeng('有一艘沉在自己家的航道里。听清是谁就点灯，别等敌人越聚越多。', 'One went down in our own channel. Light the lamp as soon as you know who it is, before more of them gather.', 'grave')],
      late: [cendeng('时间到了，船还在外面。灯再亮得早一点，它就赶上了。', 'Time is up, and a ship is still out there. With its light on a little sooner, it would have made it.', 'worried')],
      core: [cendeng('门没守住，船来了也没处停。门口要多留几个人。', 'We lost the gate, and a ship has nowhere to go. More people have to stay at the door.', 'grave')],
      any: [cendeng('它又从第一条念起了。那我也从头来。', 'It’s back at order one. Then so am I.', 'calm')],
    },
    won: [
      { stars: 3, lines: [cendeng('两艘都靠好了，一盏灯也没认错。早几年就该这么听的。', 'Both are in, and never a wrong light. I ought to have listened like that years ago.', 'warm')] },
      { heard: 'wrong', lines: [cendeng('两艘都靠好了。点错过灯，它没走远。……下回我多听一会儿。', 'Both are in. One got the wrong light and didn’t go far. ... Next time I’ll listen a little longer.', 'warm')] },
      { lines: [cendeng('两艘都靠好了。人一个一个下来，我一个一个签到。', 'Both are in. They came ashore one by one, and I signed them in one by one.', 'warm')] },
    ],
    page: { item: t('一盘录音带，标签写着「给睡不着的人」', 'A tape labelled “for those who can’t sleep”'), note: t('船上的人托我转交的，收件人是小回。旧星门开始念第二条了，它不许任何人出声。这可难办了。', 'Somebody on board asked me to pass this on. It’s addressed to Echo. The old gate has started on order two by now: nobody may make a sound. That will be difficult.') },
  },
  {
    n: 77,
    about: t('旧命令不许出声。小回偏要把一首歌唱完。', 'The old order forbids every sound, and Echo is going to finish a song.'),
    brief: [
      xiaohui('岑灯给我的带子！里面是母后在唱，唱到一半就没了。', 'The tape from Cen Deng! It’s Mother singing, and then she stops halfway.', 'glad', 'own'),
      muhou('……后半句，是留给你们接的。', '... The other half was meant for you.', 'warm', 'own'),
      gate('……第二条……全域静默……不得出声……', '... order two ... silence everywhere ... not a sound ...', 'calm', 'foe'),
      xiaohui('那些兵是影子，走路都没有拍子。真的卫队在门口给我们数拍子呢！', 'Those soldiers are shadows. They can’t even keep step. The real ones are at the gate, counting along with us!', 'amused', 'front'),
      xiaohui('一共三段，一段四拍。回声台亮哪个，就接哪一声。', 'Three phrases, four beats each. Whichever echo tower lights up, that’s your note.', 'calm', { spot: 'tower1' }),
      xiaohui('漏了一拍别慌，下一小节还会转回来。一出声，影子就往窝里来，姐姐们看着点！', 'Missed a beat? It’ll come round again. But the shadows go for the nest when they hear us, so watch out, sisters!', 'worried'),
    ],
    calls: [
      { id: 'first', must: true, when: { on: 'task', id: 'verse', n: 1 }, lines: [xiaohui('第一段快来了。看着灯，别抢拍！', 'Here comes the first phrase. Watch the lights, and don’t rush!', 'glad', { spot: 'tower1' })] },
      { id: 'again', when: { on: 'task', id: 'again' }, lines: [xiaohui('没接全！不要紧，听，它又转回来了。', 'That wasn’t all of it! Never mind. Listen, here it comes again.', 'amused')] },
      { id: 'caught', must: true, when: { on: 'task', id: 'sung', n: 1 }, lines: [muhou('……接得真好。', '... Nicely caught.', 'warm'), xiaohui('影子都愣住了！它们没听过歌。', 'The shadows stopped dead! They’ve never heard a song.', 'glad', 'front')] },
      { id: 'second', when: { on: 'task', id: 'verse', n: 2 }, lines: [xiaohui('第二段！老山在底下跟着哼，慢半拍。', 'The second one! Old Mountain is humming along down there, half a beat late.', 'amused')] },
      { id: 'third', when: { on: 'task', id: 'verse', n: 3 }, lines: [xiaohui('最后一段。带子断在这儿，后面没人听过。', 'The last one. The tape ends here. Nobody has ever heard the rest.', 'worried')] },
      { id: 'end', must: true, when: { on: 'task', id: 'sung', n: 3 }, lines: [muhou('……唱完了。一千年，头一回唱完。', '... So that is how it ends. I’ve waited a thousand years for that.', 'warm', 'own')] },
      { id: 'shaking', when: { on: 'core', side: 0, below: .6 }, lines: [xiaohui('窝在晃！蛋都滚到一边去了。', 'The nest is shaking! All the eggs have rolled to one side.', 'worried', 'own')] },
    ],
    lost: {
      silent: [xiaohui('歌还没唱完，时间就没了。漏掉的拍子会转回来，可是不会一直等。', 'Time ran out before the song did. A missed beat comes round again, but it won’t do that all night.', 'worried')],
      core: [xiaohui('窝塌了，没人接后半句了。唱歌的时候，门口也得有人看着。', 'The nest is gone, and nobody’s left to sing the rest. Somebody has to watch the door while we sing.', 'grave')],
      any: [xiaohui('从头来！一、二，进！', 'From the top! One, two, and in!', 'calm')],
    },
    won: [
      { stars: 3, lines: [xiaohui('三段，一拍都没漏！母后，他们学会了！', 'Three phrases, and not one beat missed! Mother, they’ve got it!', 'glad'), muhou('……嗯。听见了。', '... Yes. I heard.', 'warm')] },
      { heard: 'again', lines: [xiaohui('漏过的都补上了！母后说，人多唱歌就是这样的。', 'We missed some, and we caught them all again! Mother says that’s what a choir is for.', 'glad')] },
      { lines: [xiaohui('三段都接上了！最后那个音，母后拖得好长。', 'All three phrases! And Mother held that last note for ever so long.', 'glad')] },
    ],
    page: { item: t('两片蛋壳做的响板', 'A clapper made of two halves of an eggshell'), note: t('给弦照！送光也要踩着拍子送，拍这个，别拿算盘敲。下一条命令要关灯。我听见冰底下有脚步，好多好多脚。', 'For Xianzhao! Light has to keep the beat as well, so clap this and leave the abacus alone. The next order wants the lights out. I can hear feet under the ice. Lots of feet.') },
  },
  {
    n: 78,
    about: t('旧命令要关灯。弦照要把光借出去，这回不打借条。', 'The old order says lights out. Xianzhao is going to lend some light, and asks for no paper this time.'),
    brief: [
      gate('……第三条……灯火管制……见光即灭……', '... order three ... lights out ... put out whatever shines ...', 'calm', 'foe'),
      xianzhao('这条命令没有写到期日。我查了两遍。', 'That order has no date of expiry. I have checked twice.', 'calm', 'own'),
      xianzhao('三处灯芯，我手里只有两束光，只好轮着照。', 'There are three wicks, and I hold two beams. They will have to take turns.', 'calm', { spot: 'wick1' }),
      xiaohui('跟着响板照！灯芯吸气的时候，等它一下就好。', 'Shine along with the clapper! When a wick breathes in, just wait for it.', 'glad'),
      xianzhao('影子借了虫群的样子。哪里亮，它们就从冰底下往哪里钻。', 'The shadows have borrowed the looks of the swarm. Wherever something shines, they come up through the ice.', 'worried', 'field'),
      xiaohui('一点都不像！我姐姐们看见灯，是会停下来看一会儿的。', 'They’re nothing like us! When my sisters see a lamp, they stop and look at it for a while.', 'amused'),
      xianzhao('灯芯倒了会再立起来，照进去的光一秒也不会少。这一点，我可以担保。', 'A wick that falls is put up again, and not a second of its light is lost. You have my word on that.', 'warm'),
    ],
    calls: [
      { id: 'beam', must: true, when: { on: 'task', id: 'beam' }, lines: [xianzhao('第一束，借出。', 'The first beam is on loan.', 'calm', 'field')] },
      { id: 'moths', when: { on: 'task', id: 'moths' }, lines: [xianzhao('冰在抖。它们看见光了。', 'The ice is trembling. They have seen the light.', 'worried', 'field')] },
      { id: 'snuffed', when: { on: 'task', id: 'snuffed' }, lines: [xianzhao('有一处被踩灭了。里面的光还在，我数过。', 'One has been trampled out. The light is still in it. I have counted.', 'worried')] },
      { id: 'full', must: true, when: { on: 'task', id: 'full', n: 1 }, lines: [xianzhao('满了一处。它自己亮着，不用我扶了。', 'One of them is full. It burns by itself now and does not need my hand.', 'warm')] },
      { id: 'two', when: { on: 'task', id: 'full', n: 2 }, lines: [xiaohui('两处了！最后一处，别赶它。', 'That’s two! And don’t hurry the last one.', 'glad')] },
      { id: 'dim', when: { on: 'core', side: 0, below: .6 }, lines: [xianzhao('核心暗下去了。借光的人，自己也得有光。', 'Our core is growing dim. Whoever lends light should have some left.', 'worried', 'own')] },
    ],
    lost: {
      late: [xianzhao('时间到了，还有一处是黑的。两束光都没闲着的话，是来得及的。', 'Time is up, and one of them is dark. With both beams at work throughout, it would have been enough.', 'grave')],
      short: [xianzhao('我算了三遍，剩下的时间不够了。被影子挡住的那束，可以先照别处。', 'I have added it up three times, and there is not enough time left. A beam that is blocked could shine elsewhere.', 'grave')],
      core: [xianzhao('核心灭了，没有光可借了。家门口也该留几个人。', 'Our core has gone out, and there is no light left to lend. A few of us should have stayed at the door.', 'grave')],
      any: [xianzhao('翻过一页，重新记。光还是两束。', 'I turn the page and start again. Still two beams.', 'calm')],
    },
    won: [
      { stars: 3, lines: [xianzhao('三处都满了，一处也没倒。借出九十秒，应还：无。', 'All three are full, and not one has fallen. Lent: ninety seconds. To be returned: nothing.', 'warm'), xiaohui('最后一拍是我数的！', 'I counted the last beat!', 'glad')] },
      { heard: 'snuffed', lines: [xianzhao('倒过的又立起来了，三处都满了。这一笔，赠予。', 'What had fallen is standing again, and all three are full. This one is a gift.', 'warm')] },
      { lines: [xianzhao('三处都满了。这一笔不记账，赠予。', 'All three are full. This one stays off the books. It is a gift.', 'warm')] },
    ],
    page: { item: t('一盏能折起来的检修灯，签子上写着「赠予」', 'A folding work lamp. The tag says “a gift”'), note: t('给零七。下一条命令专拆没登记的东西，而交班装置哪张单子上都没有。修东西的时候，总得有人在旁边照着。', 'For Zero-Seven. The next order takes apart whatever is not on a list, and the handover device is on none. Whoever mends something needs somebody to hold the light.') },
  },
  {
    n: 79,
    about: t('没登记的东西都要拆掉。零七偏在今晚把它修好。', 'Whatever isn’t on the list is to be taken apart. Tonight of all nights, Zero-Seven mends it.'),
    brief: [
      gate('……第四条……未登记设备……一律拆除……', '... order four ... equipment not on the list ... to be taken apart ...', 'calm', 'foe'),
      lingqi('交班装置一套，拆成两半，登记表上没有。我查过，我也不在登记表上。', 'One handover device, in two halves, not on the list. I have checked. I am not on the list, either.', 'calm', 'own'),
      xianzhao('那些影子像我们的人。我们拆东西之前，是会先打收条的。', 'Those shadows look like us. We would give you a receipt before we took anything apart.', 'amused', 'front'),
      lingqi('流程：校准，接线，试灯。影子比我们多，手就停下，已完成的保留。', 'Procedure: calibrate, wire, test the lamp. With more shadows than friends around, hands stop. What is done stays done.', 'calm', { spot: 'bench0' }),
      lingqi('只有试灯例外。灯一断，从头试。', 'The lamp test is the exception. If it breaks off, it starts over.', 'worried', { spot: 'bench1' }),
      lingqi('最好两边差不多一起亮。只亮一边，那一边就要一直等。', 'Both lamps should come on at about the same time. If only one does, it has to wait.', 'warm'),
    ],
    calls: [
      { id: 'one', must: true, when: { on: 'task', id: 'visit-one' }, lines: [lingqi('光里有拆除组走出来，去一号台。没有预约。', 'A wrecking crew is stepping out of the light. For bench one. No appointment.', 'worried', { spot: 'bench0' })] },
      { id: 'two', when: { on: 'task', id: 'visit-two' }, lines: [lingqi('二号台也有访客。', 'Bench two has visitors as well.', 'calm', { spot: 'bench1' })] },
      { id: 'wire', when: { on: 'task', id: 'wire' }, lines: [lingqi('校准完成，开始接线。弦照的灯很亮。', 'Calibrated. Now for the wiring. Xianzhao’s lamp is very bright.', 'warm')] },
      { id: 'held', when: { on: 'task', id: 'held' }, lines: [lingqi('桌边都是影子。先停手，进度保留。', 'Shadows all around the bench. Hands off for now. Nothing is lost.', 'worried')] },
      { id: 'test', when: { on: 'task', id: 'test' }, lines: [lingqi('开始试灯。请大家不要碰桌子。', 'Testing the lamp. Please do not touch the table, anyone.', 'calm')] },
      { id: 'flicker', when: { on: 'task', id: 'flicker' }, lines: [lingqi('灯闪了一下。从头试。……没关系。', 'It flickered. From the start, then. ... That is all right.', 'worried')] },
      { id: 'lit', must: true, when: { on: 'task', id: 'bench', n: 1 }, lines: [lingqi('一边亮了。它在等另一边。', 'One of them is lit. It is waiting for the other.', 'warm')] },
    ],
    lost: {
      bench: [lingqi('有一处检修台被拆了。零件我都捡回来了。两张桌子旁边，都得有人。', 'One of the benches has been taken apart. I have picked up every piece. Both of them need somebody nearby.', 'grave')],
      late: [lingqi('时间到，还有一边没亮。慢的那台，可以先给人手。', 'Time is up, and one lamp is dark. The bench that is behind could have had more hands.', 'worried')],
      short: [lingqi('剩余工时大于剩余时间。停手的那几回，加起来太长了。', 'More work left than time. The pauses add up to too much.', 'worried')],
      core: [lingqi('核心停机。装置修好了，也没有电。请先保住家里。', 'Core down. A mended device is no use without power. Please look after the house first.', 'grave')],
      any: [lingqi('同一个故障，第二次。那就修第二次。', 'The same fault, a second time. Then I repair it a second time.', 'calm')],
    },
    won: [
      { stars: 3, lines: [lingqi('两盏灯，前后差不到二十秒。谁也没有等太久。', 'Two lamps, less than twenty seconds apart. Neither of them had to wait for long.', 'warm'), lingqi('末页装回手册了。上面四个钉眼，正好穿线。', 'The last page is back in the manual. It had four nail holes, just right for the thread.', 'warm')] },
      { lines: [lingqi('两边都亮了。末页装回手册了，上面四个钉眼，正好穿线。', 'Both lamps are lit. The last page is back in the manual. It had four nail holes, just right for the thread.', 'warm')] },
    ],
    page: { item: t('修好的交班装置，手册夹在里面，末页也在', 'The mended handover device, with the manual inside, last page included'), note: t('它会数人：来了几个，走了几个。交给山芽。旧星门还剩一条没念。它在等我们都不在的时候。', 'It counts people: how many come and how many go. For Sprout. The old gate has one more order left. It is waiting for a moment when nobody is there.') },
  },
  {
    n: 80,
    about: t('旧星门说没有人值班。五族站在它面前，一家一家交班。', 'The old gate says nobody is on duty. Five peoples stand before it and hand over, one after the other.'),
    brief: [
      gate('……第五条……无人值守……关门……', '... order five ... nobody on duty ... lock up ...', 'calm', { spot: 'gate' }),
      shanya('它说没人。我们都站在它面前呢。', 'It says there’s nobody. We’re standing right in front of it, all of us.', 'worried', { spot: 'gate' }),
      cendeng('一家一分钟，我第一个。三座旧塔都在念，先开口的那座才是真的。', 'One minute for each of us, and I go first. Three old masts are reading. The one that speaks first is the real one.', 'calm', { spot: 'mast1' }),
      xiaohui('我第二！卵敲什么，就回什么，三声就睡。', 'I’m second! Whatever the eggs knock, knock it back. Three knocks and they’re asleep.', 'glad'),
      xianzhao('第三班，两处灯芯。光只剩一束了，这回是真的。', 'Third shift: two wicks. I have one beam left, and this time there really is no other.', 'calm'),
      lingqi('第四班，检修。请先看代码，再动手。', 'Fourth shift: repairs. Please read the code before you touch anything.', 'calm'),
      shanya('最后一班是我和爷爷。盖过印的人都不走，叫一声就来。', 'The last one is Grandfather’s and mine. Whoever has set a seal stays around, and comes when we call.', 'warm', 'own'),
    ],
    calls: [
      { id: 'heard', when: { on: 'task', id: 'heard' }, lines: [cendeng('三座都听清了。有一座先开口，另外两座在学它。', 'I can hear all three now. One speaks first, and the other two repeat it.', 'calm', { spot: 'mast1' })] },
      { id: 'echo', when: { on: 'task', id: 'echo' }, lines: [cendeng('认错了，它换了一座塔。……再听一圈。', 'Wrong one, and now it’s using another mast. ... Listen once more.', 'worried')] },
      { id: 'seal1', must: true, when: { on: 'task', id: 'scan-done' }, lines: [cendeng('就是它。第一枚印，我盖的。', 'That’s the one. The first seal is mine.', 'warm', { spot: 'seal0' })] },
      { id: 'nest', must: true, when: { on: 'task', id: 'nest' }, lines: [xiaohui('到我了！卵敲一声，回一声，别敲乱。', 'My turn! One knock from them, one from us, and keep it tidy.', 'glad', { spot: 'nest' })] },
      { id: 'nest-down', when: { on: 'task', id: 'nest-down' }, lines: [xiaohui('卵室塌了！蛋没事，我数过。重新搭，从头数。', 'The nest is down! The eggs are fine, I counted. Up with it, and we start again.', 'worried')] },
      { id: 'seal2', must: true, when: { on: 'task', id: 'nest-done' }, lines: [xiaohui('都睡着了。我的印盖歪了，不许笑。', 'All asleep. My seal is crooked. Don’t laugh.', 'glad', { spot: 'seal1' })] },
      { id: 'light', must: true, when: { on: 'task', id: 'light' }, lines: [xianzhao('第三班。请影子让一让，光要从这儿过。', 'Third shift. Would the shadows kindly step aside? The light has to pass.', 'calm', { spot: 'lamp0' })] },
      { id: 'wick-down', when: { on: 'task', id: 'wick-down' }, lines: [xianzhao('倒了一处。光还在里面，扶起来就好。', 'One has been knocked over. The light is still inside. It only needs a hand.', 'worried')] },
      { id: 'seal3', must: true, when: { on: 'task', id: 'light-done' }, lines: [xianzhao('两处都满了。盖印，不收手续费。', 'Both are full. Here is my seal, free of charge.', 'warm', { spot: 'seal2' })] },
      { id: 'bench', must: true, when: { on: 'task', id: 'bench' }, lines: [lingqi('第四班到岗。故障三处，每次亮一个代码。', 'Fourth shift on site. Three faults, one code at a time.', 'calm', { spot: 'desk' })] },
      { id: 'slip', when: { on: 'task', id: 'slip' }, lines: [lingqi('装错了。没关系，拆下来，再看一眼代码。', 'Wrong part. That is all right. Take it out and have another look at the code.', 'warm')] },
      { id: 'bench-down', when: { on: 'task', id: 'bench-down' }, lines: [lingqi('检修台倒了，正在扶。修好的不用重修。', 'The bench has fallen over. I am picking it up. What is mended stays mended.', 'worried')] },
      { id: 'seal4', must: true, when: { on: 'task', id: 'bench-done' }, lines: [lingqi('修完，已盖印。我可以下班了。……我不走。', 'All done, seal set. I am off duty now. ... I am staying.', 'warm', { spot: 'seal3' })] },
      { id: 'line', must: true, when: { on: 'task', id: 'line' }, lines: [shanya('轮到我们了。爷爷醒着，说它的脚也想帮忙。', 'It’s our turn. Grandfather’s awake, and says its feet would like to help.', 'glad', { spot: 'rail0' })] },
      { id: 'stomp', when: { on: 'task', id: 'stomp' }, lines: [shanya('踩下去了！它说，这回不怕吵醒谁了。', 'Down it went! Nobody’s asleep this time, it says.', 'amused')] },
      { id: 'seal5', must: true, when: { on: 'task', id: 'line-done' }, lines: [shanya('线守住了。爷爷的印占了两格，它手指头粗。', 'The line has held. Grandfather’s seal takes up two boxes. It has a wide thumb.', 'glad', { spot: 'seal4' })] },
      { id: 'open', must: true, when: { on: 'task', id: 'unfinished' }, lines: [cendeng('有一班还没盖印。没人走，接着做。', 'One shift has no seal yet. Nobody is leaving. We carry on with it.', 'calm')] },
      { id: 'guards', when: { on: 'task', id: 'ally-guard' }, lines: [recruit('来了来了！岑灯说跑着来，别喊。', 'Coming, coming! Cen Deng says to run and not to shout.', 'glad', 'front')] },
      { id: 'sisters', when: { on: 'task', id: 'ally-swarm' }, lines: [sister('来啦！地上的洞，明天我们自己填。', 'Here we are! We’ll fill in the holes ourselves, tomorrow.', 'glad', 'front')] },
      { id: 'lamps', when: { on: 'task', id: 'ally-light' }, lines: [lampwright('我们到了。今晚不收加急费。', 'We are here. No charge for the hurry tonight.', 'calm', 'front')] },
      { id: 'crew', when: { on: 'task', id: 'ally-crew' }, lines: [workmate('工友到场。预计离开时间：不填。', 'Crew on site. Expected departure: left blank.', 'calm', 'front')] },
      { id: 'quiet', must: true, when: { on: 'task', id: 'quiet' }, lines: [shanya('听，警报一声比一声小。', 'Listen. The alarm is getting quieter and quieter.', 'warm', 'field'), cendeng('影子一个一个灭了。人都在。', 'The shadows are going out, one by one. All of us are still here.', 'warm', { spot: 'gate' })] },
    ],
    lost: {
      seals: [cendeng('时间到了，还缺印。没做完的那一班，后面随时能接着做。', 'Time is up, and a seal is missing. A shift that isn’t finished can be picked up again at any time.', 'grave')],
      short: [cendeng('有一枚印，剩下的时间盖不上了。该早点回头补那一班。', 'There isn’t time enough left for one of the seals. We should have gone back to that shift sooner.', 'grave')],
      core: [shanya('核心碎了，门真的要关了。大家都在，忙不过来就叫一声。', 'Our core is gone, and now the gate really will shut. They’re all here. When it gets too much, just call.', 'grave')],
      any: [shanya('它又念「没人」。那我们再站一遍。', 'It says “nobody” again. Then we’ll stand here once more.', 'calm')],
    },
    won: [
      { stars: 3, lines: [shanya('五枚印，每一枚都是在自己那一分钟里盖的。', 'Five seals, and every one of them set in its own minute.', 'glad'), gate('……有人……值守……', '... somebody ... on duty ...', 'calm', { spot: 'gate' }), cendeng('这回它念对了。', 'It got that one right.', 'warm')] },
      { heard: 'open', lines: [lingqi('有一班是后来补上的。记录里写「完成」，不写先后。', 'One shift was finished later. The record says “done”. It does not say in what order.', 'warm'), gate('……有人……值守……', '... somebody ... on duty ...', 'calm', { spot: 'gate' }), cendeng('这回它念对了。', 'It got that one right.', 'warm')] },
      { lines: [shanya('五枚印都在。你再看看，有没有人？', 'All five seals are there. Now look again. Is there nobody?', 'glad'), gate('……有人……值守……', '... somebody ... on duty ...', 'calm', { spot: 'gate' }), cendeng('这回它念对了。', 'It got that one right.', 'warm')] },
    ],
    page: { item: t('交班簿的新一页，五枚印，有一枚占了两格', 'A new page of the shift book: five seals, and one of them fills two boxes'), note: t('最后一行还空着，摸上去凹下去一点。外面好黑，里面好亮。门口站着五个人，谁也没走。有人肚子叫了。', 'The last line is still empty, and it feels a little dented. It’s so dark outside, and so bright in here. Five of us are standing by the gate, and nobody has left. Somebody’s stomach is rumbling.') },
  },
]
