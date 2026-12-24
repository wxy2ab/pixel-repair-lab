import { STEP, type Battle } from './engine'
import { getLevel, LESSONS, LEVEL_COUNT, CAMPAIGN, type LevelSpec } from './levels'
import type { Theme } from './maps'
import type { Side, Text, TwistId } from './types'
import { buildById } from './content'

const t = (zh: string, en: string): Text => ({ zh, en })
const arc = [
  [t('河床上的脚印', 'Tracks on the riverbed'), t('石工的绳结', 'The mason’s knot'), t('红月照骨', 'Bones under a red moon'), t('两本粮账', 'The twin ledgers'), t('给河流加冕', 'A crown for the river')],
  [t('关闸那天', 'When the gates shut'), t('一块缺砖', 'The missing brick'), t('蝠翼回信', 'A letter on bat wings'), t('冬粮的价码', 'The price of winter'), t('最后一盏灯', 'The last lantern')],
]

// A page of the field journal before battle, a discovery after it. Both accounts share
// physical details so a second playthrough explains what the first witnesses missed.
type Page = readonly [before: Text, after: Text]
const journals: Page[][] = [
  [
    [t('河龙每年溯流产卵，蜕鳞在水中凝成龙晶。赤城合闸后，下游的卵晒裂了。岚锋带人沿干河床进军，要城里开闸放水。', 'Each spring river dragons swim upstream to lay eggs. Their shed scales set into crystals. Since Red City shut the sluice, eggs have cracked in the sun. Lan Feng marches up the dry bed to force it open.'),
      t('第一座岗楼里堆着空水桶。岚锋把它们挂在马背上，打算装水回家。', 'The first watchtower held empty buckets. Lan Feng tied them to his saddle to take water home.')],
    [t('双桥哨兵把信使当成了骑兵。岚锋朝天射出一封求水书，一支火弩迎面劈断了箭杆。', 'The bridge guard mistakes the courier for a rider. Lan Feng fires a plea for water over the wall. A hot bolt splits his arrow.'),
      t('他把半支断箭系在枪头。对岸的朱焰捡到了另一半。', 'He tied half the shaft to his lance. Zhu Yan took the other half from the far bank.')],
    [t('山隘只容一列车通过。砚山把破城车前的铁锥卸下，让最后一辆车载着木桶跟在弩手身后。', 'Only one wagon can pass Stonegate at a time. Yan Shan removes the iron head of the last ram to carry buckets behind the archers.'),
      t('隘口有往年齐腰深的水痕。砚山用绳子量了量，少了足足九尺。', 'The old waterline stood waist-high on the pass. Yan Shan measured a drop of nine feet.')],
    [t('枫林有两道急弯。秋衡沿途埋下粮袋，总有一排小脚印先一步到达。', 'The maple road doubles back twice. Wherever Qiu Heng buries a sack of grain, small footprints get there first.'),
      t('一队赤城孩子正往高处搬家。有人告诉秋衡，王城每天都在发烫。', 'Children from the city were moving uphill. One told her the palace grew hotter every day.')],
    [t('镜湖是最后一处活水。朱焰带着獠骑沿两岸赶来，护卫队的皮囊上都写着药房的名字。', 'Mirror Lake is the last open water. Zhu Yan charges down both banks. Her riders’ waterskins bear the names of infirmaries.'),
      t('岚锋把一半湖水留给药房。那夜一头母龙落在湖边，烧伤的翅下夹着王城的铜管。', 'Lan Feng spared half the water for the infirmaries. That night a mother dragon landed with palace piping under a scorched wing.')],
[t('商队刚过绿洲。铜管里的水尝起来是咸的，秋衡让骑手们沿着盐渍追。', 'The convoy has just crossed the oasis. The pipe tastes of salt, so Qiu Heng follows the white trail.'),
      t('截下的货单上，七座闸门共用一个炉号。', 'On the captured manifest all seven gates shared a furnace number.')],
    [t('砚山在三岔路各埋一只空桶。他要听听脚下的水声，得先把三路守军引开。', 'Yan Shan buries an empty bucket at each fork to listen for water. He needs the roads clear of soldiers.'),
      t('中路的桶嗡嗡作响。脚下有一条被填死的暗渠。', 'The middle bucket hummed. An old culvert lay silted beneath the road.')],
    [t('暗渠穿过雾沼。爆弹每炸开一块栈板，水面就冒出一团温热的气泡。', 'The culvert runs under the marsh. Every plank the imps blow apart releases a cloud of warm bubbles.'),
      t('砚山从水下捞出一块砖，砖上刻着龙尾和向海的箭头。', 'Yan Shan fished out a brick carved with a dragon tail and an arrow to the sea.')],
    [t('断渠另一端在裂谷。陨石纷纷落桥，砚山却让士兵盯着熔岩退去的地方。', 'The channel ends at the rift. As stars strike the bridges, Yan Shan watches where the lava recedes.'),
      t('黑石上有七道沟。王城原本有另一条通往海边的水路。', 'Seven grooves scarred the black stone. The palace once had another waterway to the sea.')],
    [t('石垒封了山隘，正在缺口下堆砖。砚山认出旧搭档的绳结，把自己的测绳系上车头。', 'Shi Lei piles brick in the broken pass. Yan Shan recognises his old partner’s knot and ties a survey cord to a ram.'),
      t('石垒认出了绳结，递出一张焦黑的炉图。若此刻开闸，沸水会先冲下游。', 'Shi Lei knew the knot and handed over a charred furnace plan. Open the gates now and boiling water would hit the nests first.')],

    [t('风汐要去海上找暗渠的出口。风隼沿长桥侦察，对岸的火蝠却衔着一条白布。', 'Feng Xi seeks the culvert mouth at sea. Falcons scout the bridges. A fire bat carries a white rag across.'),
      t('白布上画着两个潮头。今晚退潮时，海床会露出来。', 'Two tide marks were drawn on the rag. Tonight the seabed would lie bare.')],
    [t('暗渠绕回外城。焰喉炮守着每一口井，破城车要给测水的匠人开一条路。', 'The culvert doubles back to the outer city. Each well has a tower. Rams must clear a way for the surveyors.'),
      t('井里有盐花。暗渠曾把海水送进城，正好能冷炉。', 'Salt bloomed in the well. The old canal had brought seawater into town, enough to cool a furnace.')],
    [t('荒原上的龙骨像一副水车。风汐收了翼，让步兵在罡风里沿着肋骨找车轴。', 'The old ribs look like a water wheel. Feng Xi folds her wings and sends infantry into the gale to seek its axle.'),
      t('轴上结着一圈龙晶。巨龙从前用涨潮的力量抽水。', 'The axle wore a ring of crystals. The dragons once harnessed the tide to pump water.')],
    [t('粮荒逼着两军重返草原。秋衡的粮袋地图上，海井和枯井挨在一起。', 'Hunger brings both armies back to the meadow. On Qiu Heng’s map a salt well stands next to a dry well.'),
      t('掘井的人只隔了一层薄石就摸到海水。开足七口井，需要全城的铁。', 'A thin stone skin separated them from the sea. Seven well shafts would take all the iron in the city.')],
    [t('红月大潮已至。栖霞派火蝠封住三门，风汐领兵抢下河口的观潮台。', 'A red moon draws the tide. Qi Xia sends bats over three gates. Feng Xi moves to take the tide tower.'),
      t('风汐在台上等到了栖霞。两人把潮时刻在同一支箭上，分别带走一半。', 'Qi Xia joined Feng Xi atop the tower. They carved the tide hours on one shaft and each took half.')],

    [t('运铁的路只剩双桥。对岸战鼓一响，赤盾卫就把盾尖压在桥面，连空车也不肯放行。', 'Two bridges carry the iron. At the first drum the wardens plant their shields across the deck. Even empty carts are refused.'),
      t('第一车掀开油布，露出的全是锅。城里人把做饭的家伙也捐了。', 'The first cart carried cooking pots. The townsfolk had given up their kitchens.')],
    [t('雾沼里有人把爆弹埋在旧渠上。秋衡让前队分散，后队在水下找引线。', 'Someone has mined the old channel. Qiu Heng spreads the vanguard and sends the rear ranks to feel for fuses.'),
      t('引线的另一头系着沉在泥里的铁闸。守军也在试着挖渠。', 'The fuses led to a sluice buried in mud. The Guard had been trying to dig it out too.')],
    [t('荒年再到。獠骑抢先占了商路的井，秋衡拿仅剩的空粮袋换来一份赤城粮账。', 'Another lean season. Tusk riders claim the wells, and Qiu Heng trades her last empty sacks for a city ledger.'),
      t('账上的冬粮恰够七天。停炉抽水至少要八天。', 'Stores would last seven days. Changing the pumps would take eight.')],
    [t('骨龙袭营，工匠转到荒原背风处。秋衡打算把粮食埋进旧车轴底下，留给第八天。', 'Bone dragons raid the camps. Qiu Heng sends workers to hide grain under the old axle for the eighth day.'),
      t('石缝里已经放着一包盐。袋口系着赤城司库的铜印。', 'A parcel of salt was already waiting there, sealed with the city treasurer’s coin.')],
    [t('金穗用熔岩巨人押送铁料。秋衡迎面铺开粮袋地图，要拿下渡口让两队粮车会合。', 'Jin Sui brings iron under giant escort. Qiu Heng unrolls her sack map. Taking the crossing will unite the convoys.'),
      t('两本账合在一起，匀出了第八天的口粮。金穗交出炉钥，条件是先把药房撤空。', 'Together the two ledgers fed an eighth day. Jin Sui surrendered the furnace key on condition the infirmaries were evacuated.')],

    [t('镜湖又结了冰。七块营地之外全是伤员，隐舟把船桨钉成雪橇，沿湖开路。', 'Mirror Lake freezes again. Patients fill all but seven plots. Yin Zhou turns oars into sled runners to clear a way.'),
      t('第一批人到了下游，在旧龙巢里点起炉火。', 'The first patients reached the lower bank and lit fires in the empty nests.')],
    [t('要接上海渠，得先把铁管拖过长桥。陨石雨里，隐舟把两条航线画在同一面帆上。', 'Iron pipes must cross the strait. Under falling stars Yin Zhou draws two courses on a single sail.'),
      t('浮桶把管子托过海峡。另一队空船把守军引向了外城。', 'Buckets floated the pipes across. The empty boats drew the Guard towards the outer city.')],
    [t('两道城墙之间布满炮台。隐舟让破城车沿旧车辙走，自己去找闸门的牵索。', 'Towers line the space between two walls. Yin Zhou sends the rams down old wheel tracks and searches for the gate cables.'),
      t('七条牵索全系在王城核心上。只有让核心停转，才能逐扇开闸。', 'All seven cables were tied to the palace core. Only a stalled core would let them raise one gate at a time.')],
    [t('红月染遍枫谷。守军隔树点火，隐舟数了三遍，终于分清哪几盏灯在向桥边移动。', 'The red moon floods the maples. Yin Zhou counts the fires three times before he sees which lanterns move towards the bridge.'),
      t('夜炬留下了一盏活灯，灯下写着退潮的时刻，还有两个字。等我。', 'Ye Ju left one real lantern. Beneath it lay the ebb hour and two words. Wait here.')],
    [t('潮水只停一刻。夜炬还在调动守军，隐舟已看见最后一面药房白旗出城。冲进双墙，停下锁闸的核心。', 'The tide hangs for a moment. Ye Ju still moves her guard as the last infirmary flag leaves. Breach both walls and stop the core that locks the gates.'),
      t('核心停转，夜炬逐闸放水。海潮接过炉火，河水回到龙巢。岚锋和朱焰把两截断箭钉在水尺上，立誓两岸共守。次年春天，七枚新鳞在尺下闪亮，像河流自己的冠冕。', 'The core stopped. Ye Ju opened the gates in turn. The sea cooled the furnace and the river found its nests. Lan Feng and Zhu Yan pinned both arrow halves to a gauge and pledged to watch it together. Next spring seven new scales crowned the river.')],
  ],
  [
    [t('王城地下的龙晶炉炸开一道裂缝。石垒把整条河引进炉膛，保住城中十万户。天刚亮，干涸的草原上就亮起了蓝军火把。', 'A crystal furnace cracked beneath the palace. Shi Lei diverted the river through it to save a hundred thousand homes. At dawn blue torches appear on the dry plain.'),
      t('撤回的哨兵没带水桶。朱焰以为蓝军已经找到水源，决定守住两座桥。', 'The watch came back without buckets. Zhu Yan assumed the invaders had found water and resolved to hold both bridges.')],
    [t('北桥弩手喊了一声有箭。朱焰接住半截焦黑的箭杆，上面缠着一张给赤城的信。', 'An archer on the north bridge cries out. Zhu Yan catches half a charred arrow wrapped in a letter to the city.'),
      t('只剩下“破壳”两个字。她把信送往龙巢，求栖霞辨认。', 'Only the word “hatching” survived. She sent it to Qi Xia at the roost.')],
    [t('石门下的铁锥一阵接一阵。守军在山口排开盾墙，掩护最后几户人家往枫林走。', 'Iron heads ring against Stonegate. Wardens form a shield line in the pass as the last families leave for the maples.'),
      t('最后一辆破城车上只有木桶。石垒把先前的哨报撕成了两半。', 'The last ram carried only buckets. Shi Lei tore up the watch report.')],
    [t('药房的水用完了。朱焰在雪夜里赶往镜湖，山脊上已能听见蓝军的弩声。', 'The infirmaries are dry. Zhu Yan rides through snow to Mirror Lake. Bowstrings sing on the ridge.'),
      t('蓝军给药房留下半湖水，旁边躺着一只折翼的母龙。铜管上刻着炉号。', 'The Legion left half the lake for the sick. Beside it lay a wounded dragon. The pipe bore a furnace number.')],
    [t('岚锋一路追到绿洲。最后一批龙晶得赶在熔炉熄灭前送进城，才能驱动抽水的轮子。', 'Lan Feng follows the last crystal convoy into the oasis. The pumps need its cargo before the furnace goes cold.'),
      t('商队里有位下游接生婆。她带来的龙卵已经裂开，里面连一滴水也没有。', 'A midwife from downstream rode with the convoy. Her dragon egg had split. It held not one drop of water.')],
[t('枫谷的车声又响了。石垒听出铁锥只响了两次，便抽空去看山后的旧渠。', 'Wheels creak again in the maples. Shi Lei hears just two iron rams and slips away to survey the old canal.'),
      t('他找到了当学徒时砌的第一块砖。龙尾朝海，龙头那一块却失踪了。', 'He found the first brick he had laid as a boy. Its dragon tail pointed to sea. The head was gone.')],
    [t('三门同时报警。石垒循着桶声找到暗渠入口，蓝军的测绳已经探进来了。', 'Three bells ring. Shi Lei traces a hollow sound to the culvert mouth. A blue survey line slips inside.'),
      t('石垒没剪断绳子。他在第三个结上系了一张盐袋标签。', 'Shi Lei left the line intact and tied a salt label to its third knot.')],
    [t('沼泽里的潮汐祭司正救治落水的士兵。夜炬要让伤员先过栈道，举起了反向的军旗。', 'Tide priests pull men from the marsh. Ye Ju reverses her standard to give the wounded first passage.'),
      t('一名祭司交回了刻着龙头的砖，告诉她去裂谷找其余的六块。', 'A priest returned the brick bearing the dragon’s head. Six more lay at the rift.')],
    [t('陨石切断了旧桥。三支守军沿窄道折返，把碎砖一车一车运回城。', 'Falling rocks sever the old crossing. Three guard columns carry broken bricks back along the narrow roads.'),
      t('七块砖扣在一起，拼出了海水入城的旧图。', 'Fitted together, the seven bricks traced an old inlet from the sea.')],
    [t('砚山在断墙外立起木桩。石垒要抢回双桥，才能把炉图完整交到老搭档手中。', 'Yan Shan sets stakes beyond the broken wall. Shi Lei needs both bridges to get the furnace plan to his old partner.'),
      t('图纸换回一根绳，绳上挂着七个潮汐结。城墙下的两位石工约好分头试水。', 'The plan bought a cord with seven tide knots. The two masons agreed to test the waters from opposite banks.')],

    [t('海峡上飞隼遮天。栖霞给养大的第一只火蝠系上白布，放它去找风汐。', 'Falcons darken the strait. Qi Xia ties white cloth to the first bat she ever raised and sends it to find Feng Xi.'),
      t('火蝠带回一撮湿沙。海水退尽时，旧渠的出口果然露了出来。', 'The bat returned with wet sand. At low tide the old outlet had emerged.')],
    [t('外城的井被逐口占领。夜炬把内城的灯搬向城墙，用灯影遮住井边的工匠。', 'Wells fall one by one. Ye Ju moves the inner lamps to the wall to hide workers in their shadows.'),
      t('试水的绳索结出了盐花。只要潮水够高，七口井就能一齐出水。', 'Salt bloomed on the sounding ropes. With a high enough tide, all seven wells could feed the furnace.')],
    [t('罡风刮掉了龙骨上的沙。守军得赶在蓝军的巨像踏碎旧轴前，把它拆下来。', 'The gale strips sand off the old ribs. The Guard must salvage the axle before blue colossi tread on it.'),
      t('拆到最后一块，轴孔里滚出七枚透亮的龙晶，正合水轮的尺寸。', 'Seven clear crystals rolled out of the bearing. Each was a perfect fit for a water wheel.')],
    [t('金穗说城里只剩三天粮。石门后的蓝军营地里却堆满粮袋，谁都没法劝饥民后退。', 'Jin Sui reports three days of grain left. Sacks rise high in the blue camp beyond Stonegate. No one can turn back the hungry.'),
      t('一半袋子里是沙。另一半确实救了城里人，但也只多出四天。', 'Half the sacks held sand. The other half bought the city just four more days.')],
    [t('红月照见绿洲的狼群。风汐的隼带来一支箭，要栖霞趁着大潮守住井口。', 'The red moon reveals wolves at the oasis. A falcon brings Feng Xi’s arrow asking Qi Xia to defend the wells at high tide.'),
      t('栖霞赶到观潮台。两人把潮时刻上箭杆，直到掰开时才发现木头上还留着“破壳”二字。', 'Qi Xia reached the tide tower. They cut the tide hours into the shaft. As it split, she saw the word “hatching” still on the wood.')],

    [t('草原上满是爪兵。金穗把粮车藏进人群，只让一排运铁的车停在桥头。', 'The plain swarms with troopers. Jin Sui hides his grain carts in the crowd and parks the iron wagons on the bridge.'),
      t('城里的锅都上了车。守夜人用半片盾牌煮出了第一顿粥。', 'With all the pots on the road, the watch cooked porridge in half a shield.')],
    [t('镜湖结冰，霜龙让整条防线寸步难行。栖霞在冰上凿孔，把仅剩的一点热水倒了下去。', 'Frost drakes freeze the line at Mirror Lake. Qi Xia drills into the ice and pours in her last warm water.'),
      t('冰下传来心跳。裂壳的卵里还有一条活着的小龙。', 'A heartbeat answered. One hatchling still lived inside its cracked shell.')],
    [t('三路同时传来石像的脚步。夜炬把真粮车送向第四条路，暗渠里只能容一人牵车。', 'Colossi march down all three roads. Ye Ju sends the grain by a fourth route. The culvert fits one driver at a time.'),
      t('暗渠尽头卡着一道旧铁闸，守军连夜把引线铺进水里。', 'An iron gate blocked the far end. The Guard ran fuses under the water by night.')],
    [t('黑龙接连扑向兵营。金穗把粮账藏进旧轴底下，又压上一包盐，盼秋衡能认出封印。', 'Black dragons strike the camps. Jin Sui hides his ledger beneath the old axle with a parcel of salt. Qiu Heng will know the seal.'),
      t('再去看时，盐袋旁多了一袋麦子。袋上画着一条通往王城的虚线。', 'When he returned, a sack of grain lay beside the salt. A dotted line ran across it to the palace.')],
    [t('秋衡的破城车堵满了两重城门。金穗得反攻到车阵尽头，找出带粮的那几辆。', 'Qiu Heng’s rams crowd both gates. Jin Sui must fight through to the grain wagons at the far end.'),
      t('第八天的粮食终于进城。金穗交出炉钥，却留下城防的钥匙。他还得护送病人。', 'The eighth day’s grain came through. Jin Sui gave up the furnace key but kept the gate key. The patients still needed an escort.')],

    [t('援兵七日后到，沧海桥头只有七块空地。夜炬把火把隔垛插好，不许城里人往空处看。', 'Seven days until relief and seven free plots by the strait. Ye Ju sets a torch at every other post. No one looks at the gaps.'),
      t('隔海亮起七盏灯。病人已经到了下游。', 'Seven lamps lit across the sea. The patients had reached the lower bank.')],
    [t('雷弩指向雾沼的龙巢。栖霞把小龙藏在衣襟里，随攻城队穿过陨石雨。', 'Ballistas take aim at the marsh roosts. Qi Xia shelters the hatchling inside her coat and crosses under falling stars.'),
      t('小龙第一次睁开眼。它望着水下的引线，一口咬住了火星。', 'The hatchling opened its eyes for the first time. It saw a spark on the wet fuse and snapped it up.')],
    [t('断墙倒进裂谷。石垒带人反推三桥，要抢在火药受潮前把铁闸搬走。', 'The broken wall tips into the rift. Shi Lei pushes across three bridges to move the old gate before the powder gets wet.'),
      t('取掉铁闸才发现，七根牵索若同时松开，下游连一座桥也留不住。', 'Behind the iron gate lay seven cables. Release them together and not one bridge downstream would stand.')],
    [t('风隼掠过枫林，传来隐舟要停炉的消息。夜炬分兵出谷，在真闸旁留下一盏灯。', 'Falcons skim the maples with word of Yin Zhou’s plan to stop the core. Ye Ju splits her guard and leaves one lamp beside the true gate.'),
      t('灯下添了一根测绳，七个结的间距恰好够她从一道闸跑向下一道。', 'Someone laid a survey cord beside the lamp. The spaces between its seven knots gave her just enough time to reach each successive gate.')],
    [t('隐舟的军营还在牵动七根攻城索。夜炬趁红月下令反攻。必须让对岸的绞盘停转，才能在王城熄火时一道道开闸。', 'Yin Zhou’s camp still pulls seven siege lines. Ye Ju orders a counterattack under the red moon. Silence the winches across the river so she can open the gates in turn when the palace goes dark.'),
      t('两岸的绞盘先后停转。夜炬按绳结放水，海水涌入炉膛，河水托起幼龙。朱焰和岚锋把断箭钉在同一把水尺上。从那年起，赤城的第八天不再征粮，家家在桥头分粥。', 'Both sets of winches stopped. Ye Ju counted the knots. Seawater filled the furnace as fresh water lifted the hatchling. Zhu Yan and Lan Feng pinned their arrow halves to one gauge. Every eighth day the city now shares porridge at the bridge.')],
  ],
]

type Rule = 'protect' | 'time' | 'core' | 'level' | 'science' | 'ruins' | 'loss' | 'orders' | 'sites' | 'wings' | 'raze'
interface Assignment {
  name: Text
  story: Text
  after: Text
  field: [Theme, 1 | 2 | 3, TwistId]
  sites: [own: number, foe: number]
  rule: Rule
  target: number
  camp?: string
  points?: number
  foe?: string
  ban?: readonly string[]
}

// Standalone dispatches have their own save numbers and never enter the classic level picker.
// The first five in each block belong to the Legion, the next five to the City.
const assignments: Assignment[] = [
  { name: t('渡桥信使', 'Bridge courier'), field: ['forest', 2, 'harvest'], sites: [6, 5], rule: 'protect', target: 1, camp: 'galers',
    story: t('断箭的信筒落在风弩营。守住桥头的原营，等信使誊好副本。', 'The arrow case landed at the Gale range. Keep the original post until the courier has copied the letter.'),
    after: t('抄本上画着下游干裂的龙卵。', 'A cracked egg from downstream appears on the copy.') },
{ name: t('修渠匠人', 'The canal crew'), field: ['marsh', 3, 'frost'], sites: [8, 6], rule: 'science', target: 2, camp: 'guild',
    story: t('严寒咬着栈道的木桩。天工院带来两张空白图纸，匠人要把军中的新法带回水渠。', 'Frost bites the pilings. The guild brings two blank sheets to copy military inventions for the canals.'),
    after: t('工匠在第一根桩上刻了两个字。共用。', 'The first post bore a single word. Shared.') },
  { name: t('护巢约', 'The roost keepers'), field: ['sea', 2, 'gale'], sites: [9, 7], rule: 'wings', target: 2, camp: 'wyverns', foe: 'flames',
    story: t('两只幼龙正学着顶风飞。岸边已有一座飞龙巢，再添一座，给它们各留一处落脚点。', 'Two hatchlings are learning to fly into the gale. Add a second roost by the sea so each has a place to land.'),
    after: t('幼龙带回了蓝色的海盐，和一片尚未结晶的鳞。', 'They returned with blue sea salt and a scale that had yet to crystallise.') },
  { name: t('借道三村', 'Three village roads'), field: ['meadow', 3, 'famine'], sites: [8, 8], rule: 'sites', target: 3, foe: 'boars',
    story: t('农民把晒谷场借给军团。三村说好了，每村留下一个兵营守粮。', 'The army camps on borrowed threshing floors. Each village asks for one camp to guard its grain.'),
    after: t('三村在秋衡的粮袋地图上连成了一条新路。', 'Three new roads joined on Qiu Heng’s grain sack map.') },
  { name: t('冰下钟声', 'The bell beneath the ice'), field: ['snow', 1, 'frost'], sites: [9, 9], rule: 'time', target: 420, foe: 'drakes',
    story: t('冰下的铜钟每分钟敲一次。第七响前取下城防，潜水员才能赶在援军前拆钟。', 'The submerged bell tolls every minute. Break the fort by the seventh toll so divers can reach it before relief arrives.'),
    after: t('铜钟里藏着当年修闸的誓词。上游和下游各有一份签押。', 'The builders’ oath was hidden inside. Both banks had signed.') },

  { name: t('城头灯医', 'The lamp surgeon'), field: ['meadow', 1, 'gale'], sites: [6, 5], rule: 'core', target: 80, camp: 'gunners',
    story: t('避难所的灯都接在核心上。院长说，若再暗两成，他就看不清缝线了。', 'The shelter lamps draw power from the core. If they dim by a fifth, the surgeon will lose sight of his stitches.'),
    after: t('灯下一碗热汤，一碗留给最先放下弩的蓝军。', 'A second bowl of hot soup waited for the first bowman to put down his bow.') },
  { name: t('火种驿', 'The ember post'), field: ['autumn', 2, 'bloodmoon'], sites: [8, 7], rule: 'protect', target: 1, camp: 'drakes', foe: 'wolves',
    story: t('火种驿寄养了受伤的母龙。修好原来的赤焰飞龙巢，千万别拆。', 'The wounded mother winters in the original Fire drake nest. Keep it in repair and resist moving it.'),
    after: t('母龙第一次当着栖霞的面，展开了两边的翅膀。', 'For the first time the mother spread both wings in front of Qi Xia.') },
  { name: t('深井绞盘', 'The well windlass'), field: ['desert', 1, 'harvest'], sites: [7, 8], rule: 'level', target: 3, foe: 'rams',
    story: t('地下水越来越深。工头催人升级核心，为最后两级绞盘输送动力。', 'The wells grow deeper. The foreman wants a stronger core to drive two more gears on his windlass.'),
    after: t('井绳尽头捞起了一枚飞龙军团的水尺。', 'At the end of the rope hung a water gauge bearing the Legion seal.') },
  { name: t('露天粮仓', 'Open granaries'), field: ['mountain', 3, 'starfall'], sites: [9, 8], rule: 'ruins', target: 2, foe: 'wyverns',
    story: t('粮食就堆在营地里。把维修费留够，最多只能损失两处储粮点。', 'Grain lies in the building yards. Save enough for repairs. We can spare only two depots.'),
    after: t('守军把剩下的粮袋垫在渠底，堵住了最后一道渗水口。', 'The garrison packed the empty sacks into the last leak in the canal.') },
  { name: t('截风索', 'Cut the kite lines'), field: ['maple', 2, 'gale'], sites: [10, 9], rule: 'raze', target: 2, foe: 'galers',
    story: t('蓝军用系在营地上的风筝传递信号。从侧路进军，剪断两处风索。', 'The Legion signals by kites tied to its camps. Flank the line and cut two anchors.'),
    after: t('两只风筝落进旧河道，尾巴恰在水门上相交。', 'The two fallen kites crossed tails exactly over the sluice.') },

  { name: t('暮鼓之前', 'Before the curfew'), field: ['autumn', 1, 'harvest'], sites: [6, 5], rule: 'time', target: 300, foe: 'wardens',
    story: t('渡口的船只等五分钟。趁丰年有余钱，及早把破城车送过桥。', 'The ferry will wait five minutes. Use the harvest income to send rams early.'),
    after: t('渡船赶上了暮鼓。两岸传来同一个节拍。', 'The ferry made the drumbeat. The two banks kept the same time.') },
  { name: t('禁飞谷', 'Grounded'), field: ['waste', 2, 'bloodmoon'], sites: [8, 7], rule: 'core', target: 65, foe: 'bats', ban: ['falcons', 'wyverns', 'frosts', 'blacks'],
    story: t('本阵禁用飞兵和龙巢。敌军火蝠迎着红月飞来，用风弩和射雁诀挡住它们。', 'No flying troops or roosts for the Legion. Use archers and Fowler drill against the bats under the red moon.'),
    after: t('弩手放下武器。谷里最后一枚卵动了动。', 'The archers lowered their bows. The last egg in the valley stirred.') },
  { name: t('孤峰寸土', 'Four ledges'), field: ['mountain', 1, 'breach'], sites: [4, 6], rule: 'sites', target: 3, camp: 'galers',
    story: t('山顶只有四块平地。研发完成后拆去工坊，留够反攻的兵营。', 'Only four ledges are level. Dismantle the forge after research to leave room for a counterattack.'),
    after: t('最窄的石台上刻出了第五块地，专门给山民晾晒药草。', 'A fifth ledge was cut for the villagers to dry herbs.') },
  { name: t('静默渡口', 'Silent crossing'), field: ['marsh', 2, 'famine'], sites: [10, 8], rule: 'orders', target: 1, camp: 'rams', points: 4,
    story: t('攻城坊已在旧渡口收好车轮。手头四点军令，烽火却只能点一次。可先用三点封营，再把战场交给副官。', 'The siege yard stands ready at the ford. Four strategy points, but only one beacon. Consider spending three to blockade the camps before handing over.'),
    after: t('隐舟把多余的火油送给了河边的巡灯人。', 'Yin Zhou gave the spare oil to the lantern keeper.') },
  { name: t('逆火拆城', 'Under a burning sky'), field: ['lava', 3, 'starfall'], sites: [10, 10], rule: 'raze', target: 5, foe: 'flames',
    story: t('敌军把防线分成三段。多处拆墙比冲过一扇城门更有利于后队通行。', 'Their line has three sections. Open multiple breaches so the baggage train can follow.'),
    after: t('拆下的石块运到河口，垒成了第一座分水堤。', 'The broken masonry became the first river divider.') },

  { name: t('半墙立誓', 'The oath at half wall'), field: ['forest', 3, 'breach'], sites: [6, 6], rule: 'ruins', target: 0, foe: 'talons',
    story: t('墙有缺口，后方没有备用木料。守住所有建筑位，别让维修队断粮。', 'The wall has a gap and timber is gone. Guard your building sites and keep the repair crews paid.'),
    after: t('孩子们在墙缝里种下柳枝。春汛来时，柳根已经扎稳。', 'Children planted willow cuttings in the gap. They rooted before spring floods.') },
  { name: t('铁雨', 'Iron rain'), field: ['city', 2, 'starfall'], sites: [8, 7], rule: 'science', target: 3, camp: 'furnace', foe: 'galers',
    story: t('赤铁锻炉已经点火。军匠要在出城前带走三项成果，别把龙晶都花在升级上。', 'The forge is hot. Its smiths need three finished studies before leaving the city. Save crystals for research.'),
    after: t('工匠把试制的铁甲折成小船，试探暗渠里的水流。', 'The smiths bent spare armour into boats to test the current below.') },
  { name: t('地面反击', 'Ground counterattack'), field: ['sea', 3, 'famine'], sites: [9, 8], rule: 'time', target: 390, foe: 'falcons', ban: ['drakes', 'bones', 'emperors', 'bats'],
    story: t('赤城停飞，龙巢和火蝠穴停建。敌方风隼先至，调弩手守住海堤再出骑兵。', 'Roosts and bat caverns are forbidden. Meet the falcons with crossbows on the sea wall before sending the riders.'),
    after: t('海堤的铃声从近到远，第一次为骑兵指路。', 'The bells of the sea wall guided riders for the first time.') },
  { name: t('霜夜点名', 'Frost roll call'), field: ['snow', 2, 'frost'], sites: [8, 8], rule: 'loss', target: 1250, camp: 'drakes', foe: 'talons',
    story: t('营帐不够，折损太多就无法换防。用城门后的飞龙巢掩护重骑，尽快破营。', 'Too many casualties will stop the relief rotation. The fire drake nest behind the gate can cover a strike by heavy riders.'),
    after: t('朱焰念完最后一个名字，河面也开了。', 'Zhu Yan read the last name as the ice broke.') },
  { name: t('五座高台', 'Five high platforms'), field: ['city', 3, 'bloodmoon'], sites: [5, 7], rule: 'level', target: 4, camp: 'gunners', foe: 'talons',
    story: t('内城只剩五处能落脚。守住血月下的三条路，攒够龙晶让核心带动大闸。', 'Five platforms remain. Guard three roads under the red moon and grow the core enough to power the main gate.'),
    after: t('闸门上的五盏小灯一盏接一盏地亮了起来。', 'Five lamps lit one by one above the gate.') },
]

const destroy = t('摧毁敌方核心', 'Destroy the enemy core')
const ruleName = (a: Assignment): Text => {
  const k = a.target
  switch (a.rule) {
    case 'protect': {
      const post = buildById.get(a.camp!)!.name
      return t('保住初始' + post.zh, 'Protect the original ' + post.en)
    }
    case 'time': return t(k + ' 秒内决胜', 'Win within ' + k + ' seconds')
    case 'core': return t('核心耐久始终 ≥ ' + k + '%', 'Keep core at ' + k + '% or higher')
    case 'level': return t('将核心升至 ' + k + ' 级', 'Raise the core to level ' + k)
    case 'science': return t('完成 ' + k + ' 项研发', 'Finish ' + k + ' studies')
    case 'ruins': return k ? t('建筑损毁上限 ' + k + ' 座（不含城防）', 'Lose at most ' + k + ' site buildings')
      : t('建筑位上不得有建筑损毁', 'Lose no site buildings')
    case 'loss': return t('士兵阵亡 ≤ ' + k, 'Lose at most ' + k + ' troops')
    case 'orders': return t('召唤援助 ≤ ' + k + ' 次', 'Call aid at most ' + k + ' times')
    case 'sites': return t('胜利时有 ' + k + ' 座兵营', 'Finish with ' + k + ' camps')
    case 'wings': return t('胜利时有 ' + k + ' 座龙巢', 'Finish with ' + k + ' dragon roosts')
    case 'raze': return t('摧毁至少 ' + k + ' 座敌方建筑或城防', 'Raze at least ' + k + ' enemy structures')
  }
}

export interface CampaignInfo {
  kind: 'lesson' | 'main' | 'side' | 'trial'
  chapter: number
  title: Text
  story: Text
  epilogue: Text
  objective: Text
  reward: Text
  unlock: number
  finale: boolean
}
const empty = t('', '')
function dispatch(n: number) {
  const id = n - LEVEL_COUNT - 1
  const side: Side = Math.floor(id / 5) % 2 ? 1 : 0
  const chapter = id % 5 + 1, trial = id >= 10
  const index = (chapter - 1) * 5 + (trial ? 4 : 2)
  const unlock = LESSONS + side * CAMPAIGN + index
  const task = assignments[id]
  if (!task) throw new RangeError('Unknown dispatch ' + n)
  return { side, chapter, trial, unlock, task }
}
export function campaignInfo(n: number): CampaignInfo {
  if (n <= LEVEL_COUNT) {
    const level = getLevel(n), { index, side } = level
    const lesson = level.band === 'lesson', chapter = lesson ? 0 : Math.ceil(index / 5)
    const [story, epilogue] = lesson ? [level.story, empty] : journals[side][index - 1]
    return { kind: lesson ? 'lesson' : 'main', chapter, title: lesson ? t('军营操练', 'Boot camp') : arc[side][chapter - 1],
      story, epilogue, objective: destroy, reward: empty, unlock: lesson || index === 1 ? 0 : n - 1, finale: !lesson && index % 5 === 0 }
  }
  const { side, chapter, trial, unlock, task } = dispatch(n), rule = ruleName(task)
  return { kind: trial ? 'trial' : 'side', chapter, title: arc[side][chapter - 1], story: task.story, epilogue: task.after,
    objective: t(destroy.zh + ' · ' + rule.zh, destroy.en + ' · ' + rule.en), reward: t('军报插页 · ' + task.name.zh, 'Journal leaf · ' + task.name.en),
    unlock, finale: false }
}

export function campaignLevel(n: number): LevelSpec {
  if (n <= LEVEL_COUNT) return { ...getLevel(n), story: campaignInfo(n).story }
  const { side, trial, unlock, task } = dispatch(n)
  const spec = getLevel(unlock)
  const [theme, lanes, twist] = task.field, seed = 1087 * n + 17
  const [mine, theirs] = task.sites
  const player = { ...spec.config.sides[side], slots: mine, gold: trial ? 390 : 420,
    points: task.points ?? spec.config.sides[side].points,
    builds: spec.config.sides[side].builds!.filter(id => !task.ban?.includes(id)),
    prebuilt: task.camp ? [{ build: task.camp }] : [] }
  const rival = { ...spec.config.sides[1 - side], slots: theirs, gold: task.foe ? 190 : 270,
    eco: (trial ? .8 : .67) + Math.floor((spec.index - 1) / 5) * .055,
    prebuilt: task.foe ? [{ build: task.foe }] : [] }
  return { ...spec, n, name: task.name, story: task.story, seed, par: task.rule === 'time' ? task.target : 360,
    config: { metresPerCell: 2, map: 'march-' + theme + '-' + lanes + '-' + seed, twist, sides: side ? [rival, player] : [player, rival] } }
}

/** Checked after every fixed step, including the one in which a core falls. A construction
 * requirement can still be fulfilled until that last step. A broken pledge ends play immediately. */
export function objectiveState(spec: LevelSpec, battle: Battle) {
  if (spec.n <= LEVEL_COUNT) return { progress: destroy, failed: false, reason: empty }
  const { task } = dispatch(spec.n)
  const { side } = spec, own = battle.sides[side], { core, stats } = own, k = task.target
  const label = ruleName(task)
  const result = (bad: boolean, detail: string, why: Text) => ({
    progress: t(label.zh + ' · ' + detail, label.en + ' · ' + detail), failed: bad, reason: bad ? why : empty,
  })
  const need = (n: number, why: Text) => result(n < k && battle.winner === side, n + '/' + k, why)
  switch (task.rule) {
    case 'protect': {
      const post = battle.slots[side][0].struct
      const intact = post?.def?.id === task.camp && post?.bornAt === 0
      return result(!intact, (intact ? Math.ceil(100 * post.hp / post.max) : 0) + '%', t('原驻地已失，重建无法挽回。', 'The original post was lost. Rebuilding cannot save it.'))
    }
    case 'time': return result(battle.ticks > Math.round(k / STEP), Math.max(0, Math.ceil(k - battle.ticks * STEP)) + 's', t('时限已过，敌方援军抵达。', 'Time ran out and reinforcements arrived.'))
    case 'core': return result(core.hp * 100 < k * core.max, Math.floor(100 * core.hp / core.max) + '%', t('核心低于安全线。', 'Your core fell below the safety line.'))
    case 'level': return need(core.level, t('核心未达到指定等级。', 'Your core fell short of the required level.'))
    case 'science': return need(own.done.size, t('已完成的研发不足。', 'Too few studies completed.'))
    case 'ruins': return result(stats.ruined > k, k ? stats.ruined + '/' + k : String(stats.ruined), t('损毁的建筑过多。', 'Too many buildings fell.'))
    case 'loss': return result(stats.lost > k, stats.lost + '/' + k, t('战损超出约定。', 'Casualties exceeded the agreed limit.'))
    case 'orders': return result(stats.aids > k, stats.aids + '/' + k, t('调用援助超出配额。', 'You exceeded the aid quota.'))
    case 'sites': return need(battle.camps(side), t('仍在出兵的兵营不足。', 'Too few camps survived.'))
    case 'wings': return need(battle.slots[side].filter(s => s.struct?.def?.weapon && !['bolt', 'flame', 'meteor'].includes(s.struct.def.weapon.look)).length, t('龙巢不足。', 'Too few roosts survived.'))
    case 'raze': return need(stats.razed, t('未摧毁足够的敌方设施。', 'Not enough enemy structures fell.'))
  }
}
