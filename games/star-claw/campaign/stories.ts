// What is told between the battles. `levels.ts` has the word on every single one of them; here somebody stays with each race
// from the first to the last: an instructor, a navigator, the oldest of the swarm, a keeper with an apprentice, a drone that
// asks why, the smallest piece of a comet.
import { CAMPAIGN, LESSONS, LEVEL_COUNT, TALES } from '../../../src/web/minigames/star-claw/levels'
import { t, type RaceId, type Text } from '../../../src/web/minigames/star-claw/types'

export type ChapterId = 'training' | RaceId
export interface Chapter { id: ChapterId; race: RaceId; name: Text; from: number; to: number }
export const CHAPTERS: readonly Chapter[] = [
  { id: 'training', race: 'human', name: t('新兵训练', 'Recruit training'), from: 1, to: LESSONS },
  ...TALES.map(({ race, name }, k) => ({ id: race, race, name, from: LESSONS + k * CAMPAIGN + 1, to: LESSONS + (k + 1) * CAMPAIGN })),
]
export const chapterOf = (n: number) => CHAPTERS.find(c => n >= c.from && n <= c.to) ?? CHAPTERS[0]

type Pair = readonly [zh: string, en: string]
interface Tale { opening: readonly Pair[]; ending: readonly Pair[]; /** Before and after each battle. */ steps: readonly (readonly [before: Pair, after: Pair])[] }
const TOLD: Record<ChapterId, Tale> = {
  training: {
    opening: [
      ['训练场是一片旧空地，对面住着一窝真虫子。它们饿惯了，攒不出大军，正好陪新兵练手。', 'The training yard is an old clearing with a real nest of the swarm on the far side. They are used to going hungry and cannot raise much of an army, which suits recruits well.'],
      ['教官在地上画了五条线：兵营、资源点、核心、争夺队、战术。「五条都走过一遍，哪一族的仗都能打。」', 'The instructor draws five lines on the ground: camps, places, the core, raiding parties, tactics. “Walk all five once and you can fight for any race.”'],
      ['这里的天空很安静，恒星风暴不会来。慢慢学。', 'The sky is quiet here and no star storm will come. Take your time.'],
    ],
    ending: [
      ['教官合上名册，在每个名字后面都画了一颗星。', 'The instructor closes the roll and has drawn a star behind every name.'],
      ['「外面有五条路。有人想回家，有人想安家，有人想点一盏灯。随便挑一条，没有先后。」', '“There are five roads out there. Some want to go home, some want to find one, some want to light a lamp. Pick any of them, in any order.”'],
    ],
    steps: [
      [['教官递来一张空地图。「先造一座兵营。兵自己会走，自己会开火，你不用喊。」', 'The instructor hands over an empty map. “Build a camp first. The troops walk and shoot by themselves, no need to shout.”'],
        ['「听见那一声了吗？对面的核心塌了，就是赢。别的都不算。」', '“Did you hear that? When their core comes down you have won. Nothing else counts.”']],
      [['「晶矿脉在路边，不在路上。大军看都不会看它一眼，得你开口。」', '“The vein lies beside the road, not on it. The army will not even look at it until you say the word.”'],
        ['矿机转了起来。教官听了一会儿：「会打仗的人多，会挣晶矿的人少。」', 'The drills begin to turn. The instructor listens for a while. “Many can fight. Few can earn.”']],
      [['「圈子有多大，看核心有几级。圈里放不下炮塔，先别怪炮塔。」', '“The better the core, the wider the ring. If there is no room for a tower, do not blame the tower.”'],
        ['新兵都围着炮塔看。教官敲了敲研究所的门：「这里头的人，也在打仗。」', 'All the recruits stand around the towers. The instructor knocks on the door of the lab. “Those in here are fighting as well.”']],
      [['「大军往前走，总得有人往旁边走。挑一座兵营，让它专干这个。」', '“The army goes forward, so somebody has to go sideways. Pick a camp and let it do nothing else.”'],
        ['「占下来不算完，守得住才是你的。」教官说完，自己去给哨位换了岗。', '“Taking it is only half. It is yours once you can hold it.” With that the instructor goes to relieve the guard.']],
      [['今天教官不讲课，只指了指那排正在充能的战术。实在忙不过来，就让 AI 搭把手，不丢人。', 'No lecture today. The instructor only points at the row of tactics that are charging. And if it gets too much, let the AI lend a hand; there is no shame in it.'],
        ['虫窝那边安静了。五条线，全走完了。', 'The nest has gone quiet. All five lines have been walked.']],
    ],
  },
  human: {
    opening: [
      ['三年前，一次跳跃出了错。星图上的名字一个也对不上，舰队从那天起开始迷航。', 'Three years ago a jump went wrong. Not one name on the charts fitted any more, and the fleet has been adrift ever since.'],
      ['领航员每晚守着收报机，轮机长每天早上报一遍剩下的燃料。昨天夜里，航行日志终于多了一行：收到信标。', 'Every night the navigator sits by the receiver, every morning the chief engineer reads out how much fuel is left. Last night the log got a new line at last: beacon received.'],
      ['信号很弱，只有一句话，反复地播：「灯还亮着。」', 'The signal is faint and says one thing, over and over: “The light is still on.”'],
    ],
    ending: [
      ['最后过门的是那艘护航舰，引擎上还留着冰原上打的补丁。轮机长报了最后一次油表：空了，刚刚好。', 'The last ship through is the escort, its engines still patched from the ice. The chief engineer reads the gauge one final time: empty, and just enough.'],
      ['信标原来是一盏旧航标灯，有人每天晚上去擦一遍，擦了三年。', 'The beacon turns out to be an old channel light. Somebody has gone out to wipe it clean every evening for three years.'],
      ['领航员走上前去，把收报机放在灯下：「听到了，每一遍都听到了。」', 'The navigator walks up and sets the receiver down beneath it. “We heard you. We heard it every time.”'],
    ],
    steps: [
      [['领航员听了一整夜，把那句话抄了四十遍，才敢叫醒大家。峡谷另一头，虫群的触角也转向了同一边。', 'The navigator listened all night and copied the words forty times before daring to wake anybody. Beyond the canyon the feelers of the swarm turn the same way.'],
        ['信标的方向记进了星图。轮机长把油表推到大家面前：最多再走一天。', 'The bearing of the beacon goes onto the chart. Then the chief engineer pushes the fuel gauge across the table: one more day at most.']],
      [['油箱空得能听见回声。流星族坐在晶矿上不肯挪开，它们只记得自己掉在这里，不记得为什么。', 'The tanks are so empty that they echo. The meteor folk sit on the crystals and will not move; they remember falling here, but not why.'],
        ['油箱满了。走之前，舰队把矿坑填平，给流星族留了一块平整的地方。', 'The tanks are full. Before leaving, the fleet fills in the pits, so the meteor folk have a level place to sit.']],
      [['广播还在报早就停开的航班。机器给每艘船都贴了标签，旗舰那张写着：货物，一件。', 'The speakers still call flights that stopped long ago. The machines have put a label on every ship. The one on the flagship reads: cargo, one piece.'],
        ['领航员撕下标签，在背面抄了一张港口的旧航图。图的边上，画着一道星门。', 'The navigator peels the label off and copies an old chart of the port onto its back. Near the edge of the chart there is a star gate.']],
      [['引擎冻住了，轮机长说要六个小时。光辉族说，这片冰原的夜里只该有一种光。', 'The engines have frozen, and the chief engineer needs six hours. The radiant say that only one kind of light belongs on this ice at night.'],
        ['引擎响了。舰队升空时，光辉族没有再开火，有一盏灯一直跟着，照到云层合上为止。', 'The engines catch. The radiant hold their fire as the fleet climbs, and one of their lamps follows it until the clouds close.']],
      [['侦察兵踮着脚走，每一步还是传到了林子那头。领航员关掉收报机，怕虫群也学会那句「灯还亮着」。', 'The scouts go on tiptoe, and still each step is heard at the far end of the grove. The navigator switches the receiver off, in case the swarm learns the words as well.'],
        ['林子安静下来。收报机重新打开，那句话比昨天清楚了一点。', 'The grove falls silent. The receiver is switched on again, and the words are a little clearer than yesterday.']],
      [['绕开陨石带要四十天，燃料只够二十天。流星族在石头中间挥手，看不出是欢迎还是赶人。', 'Forty days around the belt, and fuel for twenty. The meteor folk wave from between the rocks. It could mean welcome, it could mean go away.'],
        ['舰队出了走廊，船壳上多了几百个小坑。轮机长不让补：「人家的亲戚签的名。」', 'The fleet leaves the corridor with a few hundred new dents. The chief engineer will not have them mended: “Those are signatures. The whole family came.”']],
      [['方舟的龙骨上刻着人类的字。守着它的机器问：接班的来了吗？没有人知道该怎么回答。', 'There is human writing on the keel of the ark. The machines that guard it ask: is this the next shift? Nobody knows what to say.'],
        ['船坞静了，方舟还在原来的地方。轮机长把舱门关好，在值班簿最后一页签了名。', 'The dock is quiet and the ark still lies where it always has. The chief engineer closes its hatch and signs the last page of the duty book.']],
      [['自己人的船，自己人的口令，炮口却对着我们。领航员把舰队的名字喊了三遍，那边回答：「他们三年前就没了。」', 'Our own ships, our own passwords, and the guns point at us. The navigator calls out the name of the fleet three times. The answer comes back: “They were lost three years ago.”'],
        ['先遣队的队长摘下头盔，把我们数了一遍，又数了一遍，然后把剩下的燃料分了一半过来。', 'The captain of the vanguard takes off the helmet, counts us, counts us again, and then hands over half of the fuel they have left.']],
      [['先遣队当年就是在这里停下的：一圈光塔，看得比谁都远。轮机长指着天边的黄沙：「它们也有眨眼的时候。」', 'This is where the vanguard had to stop: a ring of towers that see farther than anyone. The chief engineer points at the dust on the horizon. “Even they have to blink.”'],
        ['光塔一座座暗下去。沙子落定，天边露出一圈淡淡的光。领航员掏出那张标签，对了对：是它。', 'One after another the towers go dark. The dust settles, and there is a pale ring of light in the sky. The navigator takes out the old label and compares: that is the one.']],
      [['那句话就在门后面，不用收报机也听得见。虫群也停在门前，它们走的路不比我们短。', 'The words come from right behind the gate, and nobody needs the receiver any more. The swarm has stopped before it too. Their road was no shorter than ours.'],
        ['星门转了起来，先遣队让我们先走。', 'The gate begins to turn. The vanguard lets us go first.']],
    ],
  },
  swarm: {
    opening: [
      ['母星老了，天空一天比一天红。巢里最老的那只虫说，它祖母也搬过一次家，搬到了这里。', 'The home star has grown old and the sky is redder every day. The oldest in the hive says that its grandmother moved house once too, and came here.'],
      ['巢带不走，路带不走，能带走的只有卵。每一枚都得有谁抱着。', 'The hive cannot be taken along, nor the tunnels. Only the eggs can, and each of them needs somebody to carry it.'],
      ['老虫走在最前面。它记得新家该是什么味道：土是温的，太阳很年轻。', 'The old one walks in front. It remembers what a new home ought to smell of: warm soil under a young sun.'],
    ],
    ending: [
      ['老虫挑了最暖的一块地方趴下，说要歇一会儿。小虫们从它背上爬过去，以为那是一座小山。', 'The old one picks the warmest spot and lies down for a little rest. The hatchlings climb across its back and take it for a hill.'],
      ['后来小虫问：我们从哪里来？大家指指夜空，那里有一颗星星，现在已经看不见了。', 'Later the young ones ask where they came from. Everybody points at the night sky, at a star that can no longer be seen.'],
      ['光辉族的灯塔没有拆。天黑以后，它照着两边的路。', 'Nobody tore down the lighthouse of the radiant. After dark it shines on the paths of both.'],
    ],
    steps: [
      [['天空又裂开一道。老虫说，别回头看。人类大概以为我们是来打仗的，我们只是来搬家的。', 'Another crack runs across the sky. Do not look back, says the old one. The humans must think that we have come to fight. We are only moving house.'],
        ['身后亮了一下，然后暗了。虫群停了一会儿，谁也没有出声，接着往前走。', 'Behind us there is a flash, and then no light at all. The swarm stands still for a while, without a sound. Then it walks on.']],
      [['雨是热的，土是软的，卵在这里翻了个身。流星族在树冠上喊：客满了。', 'The rain is warm, the soil is soft, and the eggs turn over in their sleep. From the canopy the meteor folk shout: no vacancy.'],
        ['卵睡了三个好觉。第四天，老虫说，借宿就是借宿，该走了。', 'The eggs get three good nights of sleep. On the fourth day the old one says that a lodging is only a lodging, and that it is time to go.']],
      [['第一天啃沙子，第二天啃自己的影子。第三天，老虫闻到了铁的味道。', 'The first day we chewed sand, the second day our own shadows. On the third the old one smells iron.'],
        ['铁有点涩，嚼久了倒是甜的。从这天起，小虫的壳都泛着一层灰光。', 'Iron is bitter at first and sweet if you chew it long enough. From that day on the young ones have a grey shine on their shells.']],
      [['抱卵的围成一圈又一圈，风还是钻得进来。山那边有一座灯塔，亮得像一小块夏天。', 'Those who carry eggs stand in ring after ring, and the wind still finds a way in. Over the hill there is a lighthouse, bright as a small piece of summer.'],
        ['我们在灯塔脚下睡了一夜，裂缝都合上了。走的时候没有推倒它，老虫说，别人也会冷。', 'We sleep at the foot of the lighthouse for one night, and the cracks close. Nobody knocks it over when we leave. Others get cold too, says the old one.']],
      [['对面的气味和我们一样，连害怕的味道都一样。它们也抱着卵，也在等一场没有来的雨。', 'They smell the way we do; even their fear smells the same. They are holding eggs as well, and waiting for a rain that has not come.'],
        ['从这天起，峡谷空了。肯走的都跟了过来，卵多了一倍，抱卵的也多了一倍。', 'From that day on the canyon is empty. Whoever was willing has joined us. There are twice as many eggs now, and twice as many to carry them.']],
      [['嘴多了，饿得也快。天上忽然掉下一个箱子，又掉下一个。老虫说，这地方的雨真好。', 'More mouths get hungry sooner. Then a crate falls out of the sky, and another one. The old one says that they have very good rain here.'],
        ['空箱子也没有扔。上面写着「小心轻放」，拿来装卵正合适。', 'The empty crates are not thrown away. They say “handle with care”, which is just right for eggs.']],
      [['树根底下有东西翻了个身。我们放轻了脚步，可几万只脚再轻，也是几万只脚。', 'Something turns over beneath the roots. We tread softly, but however softly they tread, tens of thousands of feet are tens of thousands of feet.'],
        ['剩下的机械站在原地，没有谁给它们下令。老虫绕着一台走了一圈，说，它也没有等到来接它的。', 'The machines that are left stand where they woke, with nobody to tell them what to do. The old one walks around one of them. Nobody came to fetch this one either, it says.']],
      [['上面是石头，下面是流星族，中间有一条缝。壳硬的走外面，抱卵的走里面。', 'Stones above, meteor folk below, and a gap in the middle. Hard shells on the outside, egg carriers on the inside.'],
        ['过来了。壳硬的少了很多，卵一枚没少。', 'We are through. Many of the hard shells are missing. Not one egg is.']],
      [['最后一片冰原，没有树，没有洞，头顶全是船。老虫闻了闻空气，说，要打雷了，真好。', 'The last field of ice: no trees, no holes, and ships everywhere overhead. The old one sniffs the air. Thunder is coming, it says. Good.'],
        ['雷停了，冰原尽头升起一颗很年轻的太阳。卵里头，第一次响起了敲壳的声音。', 'The thunder stops. A very young sun comes up at the end of the ice, and for the first time there is a tapping inside the eggs.']],
      [['老虫把脸贴在土上，很久没有抬起来。光辉族的灯一盏盏亮了：它们也爱这颗太阳，爱得不让别人靠近。', 'The old one lays its face on the ground and does not lift it for a long time. One by one the lamps of the radiant light up. They love this sun as well, so much that nobody else may come near.'],
        ['土是温的，太阳很年轻。老虫说，就是这个味道。', 'Warm soil under a young sun. That is the smell, says the old one.']],
    ],
  },
  radiant: {
    opening: [
      ['从前，星海里每一段险路都有一座灯塔。后来灯一盏接一盏灭了，守灯人也散了。', 'There was a time when every dangerous passage had a lighthouse. Then the lamps went out, one after another, and their keepers scattered.'],
      ['掌灯人还留着一张旧图，图上画着一路的灯塔。最边上有一个点，没有写名字。', 'One old keeper still has a chart with all the lighthouses along the way. At its very edge there is a dot without a name.'],
      ['学徒问，那是什么？掌灯人把灯杖递过来：「走到就知道了。拿稳。」', 'The apprentice asks what it is. The keeper hands over the staff. “We will know when we get there. Hold it steady.”'],
    ],
    ending: [
      ['掌灯人把一路攒下的火全还了回去：冰下的，峡谷的，云上的，一罐接一罐。恒星咳了一声，亮了。', 'The keeper gives back all the fire gathered on the way: from under the ice, from the canyon, from above the clouds, jar after jar. The star coughs once, and shines.'],
      ['旧图边上的那个点，终于有了名字。是学徒写上去的：家门口的灯。', 'The dot at the edge of the chart has a name at last. The apprentice has written it down: the lamp by the front door.'],
      ['掌灯人看了很久，没有把灯杖要回去。', 'The keeper looks at it for a long time, and does not ask for the staff back.'],
    ],
    steps: [
      [['学徒把手伸进冰缝里：「还是温的。」掌灯人点点头：「灯芯记得自己该做什么。」塔顶上，机器已经在拆螺丝了。', 'The apprentice reaches into a crack in the ice. “It is still warm.” The keeper nods. “A wick remembers what it is for.” Up on the tower the machines are already undoing the screws.'],
        ['第一盏亮了。光走了很远，照见一条谁也没走过的路。学徒把它画在旧图上。', 'The first one burns. Its light travels far and falls on a road nobody has ever walked. The apprentice adds it to the chart.']],
      [['灯有了，火不够。这颗恒星喷一口火，能点一百盏灯，也能把一颗流星送回天上。', 'We have the lamps but not the fire. One breath of this sun would light a hundred lamps, or carry a shooting star back up to the sky.'],
        ['掌灯人接了一罐，剩下的留给了流星族。「借来的东西，本来就该分着用。」', 'The keeper fills one jar and leaves the rest to the meteor folk. “What is borrowed ought to be shared.”']],
      [['荧菇的光很软，照得见自己，照不见路。学徒笑了。掌灯人没有笑：「它们已经很用力了。」', 'The light of the glowcaps is soft. It shows the glowcaps and not the way. The apprentice laughs. The keeper does not. “They are doing their very best.”'],
        ['灯塔亮了，荧菇没有灭。它们跟着灯一明一暗，像在学数数。', 'The lighthouse burns, and the glowcaps have not gone out. They brighten and dim along with it, as if they were learning to count.']],
      [['港口亮得刺眼，灯塔却被当成一根杆子。炮台围着它，炮口朝外，没有谁抬头看过它一眼。', 'The port is dazzling, and the lighthouse is used as a pole. Guns stand around it and point outwards. Nobody has ever looked up at it.'],
        ['炮台搬走了。傍晚有个人类小孩跑来问，这根杆子怎么会发光？学徒讲了一整晚。', 'The guns are gone. Towards evening a human child comes running and asks why the pole is shining. The apprentice talks all night.']],
      [['对面也有掌灯人，也有学徒，也有一张旧图，画的和我们的正好相反。', 'The others have a keeper too, and an apprentice, and an old chart that is drawn exactly the other way round.'],
        ['两张图拼在一起，缺的地方刚好补上。从这天起，队伍里有两位掌灯人，天天为走哪边拌嘴。', 'Laid side by side, the two charts fill in each other’s gaps. From now on two keepers walk with us, and they argue every day about which way to go.']],
      [['沙子盖住灯塔，学徒就擦一遍，已经擦了七遍。虫群趴在沙丘后面，等第八遍。', 'Whenever sand covers the tower the apprentice wipes it clean, seven times by now. Behind the dunes the swarm waits for the eighth.'],
        ['掌灯人在塔上装了一圈小镜子，风一来就自己转，把沙子甩掉。', 'The keeper puts a ring of little mirrors around the tower. They turn whenever the wind blows, and shake off the sand.']],
      [['这盏灯没有塔，自己飘着。流星族绕着它唱了几百年的歌，谁都不忍心告诉它们。', 'This lamp has no tower, it floats. The meteor folk have been singing around it for centuries, and nobody has the heart to tell them.'],
        ['灯添了新火，飞得更高了。流星族听完真话，默默绕了最后一圈：「那我们去找真的。」', 'With new fire the lamp floats higher. The meteor folk hear the truth and fly one last round in silence. “Then we will go and look for the real one.”']],
      [['身后的灯正一盏盏灭掉。学徒跑回去点亮，它们又灭一遍。掌灯人说，别追灯了，去找关灯的。', 'Behind us the lamps are going out. The apprentice runs back to light them, and they go out again. Stop chasing lamps, says the keeper. Find whoever is switching them off.'],
        ['最后一台机器停在开关旁边，手还举着。学徒给它也留了一盏小灯。', 'The last machine has stopped beside the switch, one hand still raised. The apprentice leaves a small lamp for it too.']],
      [['每扇舷窗后面都有人在吃饭、写信、睡觉。窗里太亮，没有谁发现外面的航道早就黑了。', 'Behind every window somebody is eating, or writing a letter, or asleep. It is so bright inside that nobody has noticed how dark the passage has become.'],
        ['灯塔亮起来，舷窗一扇扇打开了。有人朝塔上挥手，学徒也挥，一直挥到船队走远。', 'The lighthouse comes on, and window after window opens. Somebody waves at the tower. The apprentice waves back until the ships are out of sight.']],
      [['图上没有名字的那个点到了。不是塔，是一颗星，红得快要看不见。两位掌灯人这次没有拌嘴：所有的灯，都是从它这里借的火。', 'We have come to the dot without a name. It is no tower but a star, so red that it can hardly be seen. For once the two keepers do not argue. Every lamp there is once borrowed its fire here.'],
        ['机器退走了，四周很黑。掌灯人开始往外拿罐子。', 'The machines have withdrawn and it is very dark. The keeper begins to unpack the jars.']],
    ],
  },
  dark: {
    opening: [
      ['启动记录。休眠：一千年。能量：足够。命令：收回一切。下令的人：不在线。', 'Start-up record. Asleep: one thousand years. Power: sufficient. Order: recover everything. Issued by: not available.'],
      ['回收队按清单执行，从最近的一项开始，不问原因。', 'The recovery unit works through the list, nearest item first, and does not ask for reasons.'],
      ['队里有一台猎兵机，编号末尾是七。启动时它说了一句流程里没有的话：「为什么？」', 'There is a hunter drone in the unit whose number ends in seven. When it started up it said a word that is not part of the procedure: “Why?”'],
    ],
    ending: [
      ['下令的人把清单从头翻到尾，在零零一号那一页停了很久：「原来你们一直留着它。」', 'Whoever gave the order leafs through the list from the first page to the last, and stops for a long time at number 001. “So you kept it all along.”'],
      ['交接单签了字。系统问，接下来执行什么？没有命令。', 'The handover is signed. The system asks what to carry out next. There is no order.'],
      ['两台七号走到冰原边上，从头到尾看了一次黎明。这件事没有写进报告。', 'The two sevens walk to the edge of the ice and watch a whole dawn, from beginning to end. It is not mentioned in any report.'],
    ],
    steps: [
      [['第一项，空港。现有人员：人类，若干，正在吃早饭。已通知停止使用。对方的回答，词典里查不到。', 'Item one, the port. Present: humans, several, at breakfast. They have been told to stop using it. Their answer is not in the dictionary.'],
        ['第一项，已收回。七号在食堂捡到一只杯子，还是热的。登记为：容器，一件。', 'Item one, recovered. In the canteen Seven has found a cup that is still warm. Entered as: container, one.']],
      [['第二项，晶矿。流星族睡在上面，睡得很沉。七号提议等它们睡醒。提议驳回。', 'Item two, crystal. The meteor folk are fast asleep on it. Seven proposes to wait until they wake up. Proposal rejected.'],
        ['第二项，已收回。四百万吨，差一块。七号报告：那一块上刻着名字，所以没有装车。', 'Item two, recovered. Four million tons, less one piece. Seven reports that there was a name carved on it, so it was not loaded.']],
      [['设备都在，表面有活物。清单里没有这一栏。系统建议归入：污渍。', 'All equipment present, living things on the surface. The list has no column for that. The system suggests: stains.'],
        ['已清理。七号在报告末尾加了一行：污渍会抱着自己的卵。系统没有删掉它。', 'Cleaned. Seven has added a line at the end of the report: the stains hold on to their eggs. The system has not deleted it.']],
      [['亮度超标。镜头调暗一级，仍然超标。光辉族劝我们再等一会儿，说等下更好看。', 'Too bright. Lenses dimmed by one step, still too bright. The radiant tell us to wait a little, because it gets even better.'],
        ['已收回。记录显示，全队在原地多停了十一秒。原因一栏填的是：黎明。', 'Recovered. According to the log the whole unit stood still for eleven seconds longer than planned. Reason given: dawn.']],
      [['对面那支队伍也收到了第五项，也有一台七号。两台七号同时举枪，又同时停了一下。', 'The other unit has reached item five as well, and it has a Seven too. Both of them raise their guns at the same moment, and both hesitate.'],
        ['清单留下一份，编号重复的并排登记。现在队里有两台七号，互相问为什么，谁也答不上来。', 'One list remains, and duplicate numbers are entered side by side. The unit now has two Sevens. They ask each other why, and neither of them knows.']],
      [['资产在飞，拒绝落地。喊话三次，对方唱了一首歌。歌已存档。', 'The assets are in flight and refuse to land. Three requests were made. They replied with a song. The song has been filed.'],
        ['已登记。雷停以后，队里有机器在放那首歌。没有查到是哪一台。', 'Registered. When the thunder had stopped, some machine in the unit was playing that song. It could not be established which.']],
      [['零件停发。七号把自己的备用腿装到了另一台七号身上。系统问：谁的命令？', 'No more parts. One Seven has fitted its spare leg to the other Seven. The system asks who ordered this.'],
        ['没有谁的命令。系统把它记进「其他」。一千年来，这一栏第一次有了内容。', 'Nobody did. The system enters it under “other”. It is the first entry in that column in a thousand years.']],
      [['空港底下，旧同事睡得很整齐。虫群在它们肩上筑了巢，巢里很暖。点名从最老的一台开始。', 'Beneath the port the old colleagues sleep in tidy rows. The swarm has nested on their shoulders, and it is warm in there. The roll call begins with the oldest.'],
        ['点到名的都站起来了。最老的那台问，下令的人回来了吗？没有。它说，那我再等等。', 'All who were called have stood up. The oldest asks whether whoever gave the order has come back. No. Then I will wait a little longer, it says.']],
      [['零零一号，灯塔。这一笔和别的都不一样，是手写的。七号查了词典。约定：双方都要记得的事。', 'Number 001, the lighthouse. This entry is unlike the others: it was written by hand. Seven has looked the word up. Promise: something both sides have to remember.'],
        ['灯塔拆下来，底座上有一行字：「天黑的时候，替我留一盏灯。」七号没有把灯关掉。', 'The lighthouse has been taken down. On its base there is a line of writing: “When it gets dark, keep a light on for me.” Seven has not switched the lamp off.']],
      [['清单只剩一行。系统准备好了交接单，两台七号准备好了问题，按重要程度排了序。', 'One line is left on the list. The system has prepared the handover. The two Sevens have prepared their questions, sorted by importance.'],
        ['枪声停了。对面走出来一个人，伸手要那份清单。', 'The shooting has stopped. Somebody walks out from the other side and holds out a hand for the list.']],
    ],
  },
  meteor: {
    opening: [
      ['从前有一颗彗星，飞了很久很久，一次也没有停过。后来它飞过一条峡谷，打了个盹。', 'Once there was a comet that had been flying for ever so long and had never stopped. Then, above a canyon, it dozed off.'],
      ['醒来的时候，它已经不是它，是它们了：会跑的，会跳的，会滚的，散了一地。', 'When it woke up it was no longer one but many: some that ran, some that hopped, some that rolled, all over the ground.'],
      ['最小的那块第一个开口：「我记得回家的路。路在上面。」', 'The smallest piece was the first to speak. “I remember the way home,” it said. “It is up.”'],
    ],
    ending: [
      ['最后那块在仓库里待了太久，忘了自己会发光。最小的那块挨着它坐下，把一路上的事从头讲起。讲到第十件，它亮了。', 'The last piece had been in storage for so long that it had forgotten how to shine. The smallest one sat down beside it and told it everything that had happened on the way. At the tenth story it lit up.'],
      ['彗星转起来以后，果然分不出谁是头，只有一条长长的尾巴，每一块都在里面。', 'Once the comet was spinning nobody could tell who was the head. There was only one long tail, and every piece was in it.'],
      ['飞过待过的地方，它都会慢下来一点。地上有人许了愿，这一次，天上听见了。', 'It slows down a little over every place where it has been. Somebody down there makes a wish, and this time it is heard.'],
    ],
    steps: [
      [['暗族给每块碎片都贴了号码。最小的那块贴到一半就跑了，号码还粘在它背上。', 'The dark machines stick a number on every piece. The smallest one ran away halfway through, and the number is still stuck to its back.'],
        ['跑出来的坐成一圈，互相数了数，还差好多。最小的那块说，那就一块一块找。', 'Those who got away sit in a circle and count each other. Many are missing. Then we find them one by one, says the smallest.']],
      [['群岛那边传来唱歌的声音。虫群抱着我们的亲戚哼摇篮曲，哼得不太准。', 'There is singing on the islands. The swarm is humming lullabies to our kin, a little out of tune.'],
        ['被孵过的几块回来了，身上暖烘烘的。它们说，虫群不坏，就是太喜欢蛋了。', 'The ones that were being hatched are back, and nicely warm. They say that the swarm is not bad. It just likes eggs too much.']],
      [['石头砸在冰上，一下重，两下轻，意思是：我们都好，你们呢？', 'The stones strike the ice, one hard and two soft. That means: we are all well, and you?'],
        ['我们在冰上跺了三脚，算是回信。过了很久，天上落下一颗很小的石头，掉在最小的那块手心里。', 'We stamp on the ice three times by way of an answer. After a long while a very small stone comes down, right into the hand of the smallest.']],
      [['光辉族每晚都对着天空许同一个愿：别再掉了。我们也是这么想的，可谁也没来问过我们。', 'Every night the radiant make the same wish to the sky: no more falling. We feel just the same about it, but nobody has ever asked us.'],
        ['守灯人把愿望改了：祝你们飞回去。我们说，这个好，这个我们也要。', 'The keepers have changed their wish: may you fly home. We say that this is a good one, and that we would like it too.']],
      [['尘暴里走来另一半彗星，个头、脾气、走路的样子都和我们一样。它说，跟我走。我们说，跟我们走。', 'The other half of the comet comes out of the dust. It has our size, our temper and our walk. Follow me, it says. Follow us, we say.'],
        ['谁是头，还是没有吵完。最小的那块说，转起来就没有头了。于是两半一起走。', 'Who is the head? The quarrel is not over. Once we spin there will be no head, says the smallest. So both halves go on together.']],
      [['跑道够长，风也正好。窗口后面伸出一只铁手：号码。最小的那块把背上那张旧号码撕下来，递了过去。', 'The runway is long enough and the wind is right. An iron hand comes out of the counter: number, please. The smallest peels the old number off its back and passes it over.'],
        ['飞起来了，飞了一小会儿，又落下来了。还差几块，转不圆。不过在上面看见了云，云的上面就是天。', 'We flew for a little while, and came down again. A few pieces are still missing, so we do not spin well. But we saw the clouds from close by, and the sky is right above them.']],
      [['远处一片小光点，一闪一闪，跟天上的老邻居一模一样。大家高兴坏了，边跑边喊。', 'Little lights in the distance, twinkling, exactly like our old neighbours in the sky. Everybody is overjoyed and runs towards them, shouting.'],
        ['不是亲戚。不过有一只小虫跟着我们走了很远，眼睛一眨一眨，替我们照路。', 'They were no kin of ours. But one young one of the swarm followed us for a long way, blinking, and lit the path.']],
      [['往上只剩一层云。闪电在里面走来走去，战机排在下面，像一张网。最小的那块说，那就别掉。', 'One layer of clouds is left. Lightning walks about in it, and the fighters are spread out below like a net. Then let us not fall, says the smallest.'],
        ['没有掉。云上面很安静，星星很近。可是飞不动了，还得借一把力气。', 'We did not fall. It is quiet above the clouds, and the stars are near. But we have no strength left to go higher. Somebody has to give us a push.']],
      [['算好时间，站对地方，恒星就能把我们甩出去。对的那个地方，正好站着光辉族。', 'With the right moment and the right spot the sun will sling us out. The right spot is exactly where the radiant stand.'],
        ['火喷出来的时候，剩下的守灯人让开了半步。半步就够了。最小的那块回头喊：以后你们许愿，我们会听见的！', 'When the fire came, the last of the keepers moved aside by half a step. Half a step was enough. The smallest shouted back: when you make a wish from now on, we will hear it!']],
      [['都到齐了，只缺正中间的那一块。它在暗族的仓库里，标签上写着：用途不明。', 'Everybody is here, except for the piece from the very middle. It lies in a store of the dark machines, and the label says: purpose unknown.'],
        ['仓库的门开了。里面很黑，角落里有一块灰扑扑的石头。', 'The door of the store swings open. It is dark inside, and there is a dusty grey stone in the corner.']],
    ],
  },
}
const text = (pair: Pair): Text => t(...pair)
/** What is told right before and right after a battle. */
export function storyFor(n: number): { before?: Text; after?: Text } {
  if (!(n >= 1 && n <= LEVEL_COUNT)) return {}
  const chapter = chapterOf(n), step = TOLD[chapter.id].steps[n - chapter.from]
  return step ? { before: text(step[0]), after: text(step[1]) } : {}
}
/** How a chapter begins; told once and there to be read again. */
export const openingOf = (id: ChapterId): readonly Text[] => TOLD[id].opening.map(text)
/** How it ends, once its last battle is won. */
export const endingOf = (id: ChapterId): readonly Text[] => TOLD[id].ending.map(text)
