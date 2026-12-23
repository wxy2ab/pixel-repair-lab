import { CHAPTER_SIZE, chapterIndex } from './chapters'
import { tx, type Text } from './types'

export const PROLOGUE = tx(
  '十六年前，魔军围住灰港。王都下令封门，守灯人玛拉只来得及把女儿送上最后一班渡船。此后每年秋收，艾琳都会爬上边城的烽火塔，照母亲教的暗号闪两短一长，意思是「我在这儿」。今年，河对岸有人回了一盏灯。',
  'Sixteen years ago, demons laid siege to Greyharbour. As the capital ordered the gate sealed, Mara the keeper put her daughter on the last ferry. Every harvest since, Aileen has climbed the border beacon to flash their private signal. Two short, one long. “I’m here.” This year, a light across the river answers.',
)

export const EPILOGUE = tx(
  '又到秋收，灰港开出了十六年来第一班客船。布隆把旧闸门的铁熔成一口船钟，弯耳当上了售票员。傍晚，艾琳举起灯，正要朝窗外闪两短一长。一只手按住了她的手。母亲从厨房探出头来，围裙上全是面粉。「我在这儿。苹果派要趁热吃。」',
  'At harvest the first passenger ferry in sixteen years sails from Greyharbour. Brom cast its bell from the old gate. Crookear sells tickets. At dusk Aileen lifts a lamp to the window. Before she can flash the signal, a hand covers hers. Her mother leans out of the kitchen, her apron white with flour. “I’m here. Come have some pie while it’s hot.”',
)

interface StoryBeat {
  before: Text
  after: Text
}

interface StoryChapter {
  title: Text
  intro: Text
  levels: StoryBeat[]
}

const beat = (before: Text, after: Text): StoryBeat => ({ before, after })

// Each beat brackets one battle. Keep the discoveries on the victory side of the gate.
export const STORY: StoryChapter[] = [
  {
    title: tx('河对岸的灯', 'Across the River'),
    intro: tx('回信刚亮，哥布林就涉水而来。艾琳得保住边城，也得找到那盏灯。', 'Goblins wade across in the wake of the light. Aileen must hold the border town and find the sender.'),
    levels: [
      beat(
        tx('磨坊破坏王直奔渡口。风车每转一圈，艾琳就看见对岸的灯闪一下。', 'Millcrusher is charging the ford. With every turn of the sails, Aileen sees a flash across the river.'),
        tx('风车停下，灯却还在闪。一个折耳朵的小哥布林提着它，钻进了苹果园。', 'The sails stop. The light keeps blinking. A little goblin with one bent ear carries it into the orchard.'),
      ),
      beat(
        tx('果农把孩子们藏在空筐里。偷果大王正挨筐翻找，嘴里嚷着要一盏铜灯。', 'The growers hid their children in empty baskets. The Orchard Glutton is turning them over, demanding a copper lamp.'),
        tx('小哥布林叫弯耳。「玛拉给我半袋青苹果，要我在河边闪两短一长。灯得交给艾琳。」', '“Crookear’s my name. Mara paid me half a sack of green apples to flash twice short and once long. This lamp goes to Aileen.”'),
      ),
      beat(
        tx('灰狼母循着灯油的气味追上羊群。弯耳把灯塞给艾琳，自己拔腿往坡上跑。', 'The Grey Wolfmother follows the scent of lamp oil into the flock. Crookear thrusts the lamp at Aileen and bolts uphill.'),
        tx('弯耳用沾了灯油的外套引开了狼。灯底刻着一个歪歪扭扭的「艾」字，是她六岁时刻的。火焰刺客绯岚用刀尖挑起烧焦的衣角。「我去接弯耳。」', 'Crookear drew the wolves away with his oil-stained coat. Under the lamp is the crooked A that Aileen scratched there at six. Faye, the flame assassin, lifts the scorched hem on her blade. “I’ll bring Crookear back.”'),
      ),
      beat(
        tx('石桥巨怪堵住了外城门。桥那头，最后一队牧民正护着弯耳往回赶。', 'The Bridge Troll blocks the town gate. The last shepherds are bringing Crookear home across the bridge.'),
        tx('「灯是从地底送来的。」弯耳指着溪谷磨坊，「送信的路，我只认得这一段。」', '“It came up from underground.” Crookear points to Brookmill. “I only know my stretch of the post road.”'),
      ),
    ],
  },
  {
    title: tx('林间邮路', 'The Woodland Post'),
    intro: tx('沿途的信使接连失踪。林中只剩一位游侠，还在等从灰港来的下一封信。', 'Couriers on the woodland road have vanished. One ranger still waits for the next letter from Greyharbour.'),
    levels: [
      beat(
        tx('水车底下有封信，磨坊鼠王快把信绳咬断了。梁上忽然射下一支绿羽箭。', 'A letter hangs beneath the wheel. As the Mill Rat King gnaws through its string, a green-fletched arrow flies from the rafters.'),
        tx('游侠林岚取回信筒，背起长弓。「这一段归我送。你们可得跟上。」', 'Linlan the ranger retrieves the letter and shoulders her bow. “My stretch of the road. Try to keep up.”'),
      ),
      beat(
        tx('信纸一片空白。林岚要借千年橡树的汁液显字，树皮巨魔却先一步赶到。', 'The page is blank. Linlan needs ancient oak sap to bring out the writing, but the Barkhide Troll is already there.'),
        tx('纸上浮出一张邮路图。灰港还在寄信，每封都在狐狸丘盖过邮戳。', 'A postal map blooms on the page. Letters still leave Greyharbour. Every one bears the Foxhill stamp.'),
      ),
      beat(
        tx('黄昏，立石开始念收信人的名字。赤尾狐王一声长啸，石头便哑了一块。', 'At dusk the stones call out names from the mail. With each howl of the Redtail Fox King, another stone falls silent.'),
        tx('最后一块石头念了十六遍「艾琳」。林岚摘下帽子。每年，都有一封信。', 'The last stone says “Aileen” sixteen times. Linlan takes off her cap. One letter for every year.'),
      ),
      beat(
        tx('灯湖蛛后把信袋缠在灯塔顶。渔船摸黑靠岸，蛛群已经爬上石阶。', 'The Lantern Lake Broodqueen has webbed the mailbags over the lantern. Boats grope ashore as spiders climb the steps.'),
        tx('信袋里只剩信封。月光照出一行小字，「改送白狼隘口」。飞龙领主苍隼翻身上鞍。「改道的车辙，从天上看得最清楚。」', 'Only empty envelopes remain. In moonlight a line appears. “Divert to Whitewolf Pass.” Cael, the drake lord, swings into the saddle. “Let’s trace those wagon tracks from the air.”'),
      ),
    ],
  },
  {
    title: tx('冻住的回声', 'Echoes in Ice'),
    intro: tx('邮差的足迹停在冰瀑前。山里有人收走了信，还学会了模仿守灯人的暗号。', 'The couriers’ tracks end at the frozen falls. Someone in the mountains has collected their letters and learned the keeper’s code.'),
    levels: [
      beat(
        tx('冰层下压着一辆邮车。霜背雪怪每跺一次脚，栈道上就多出一道裂纹。', 'A post cart lies under the ice. Every stamp of the Frostback Yeti opens a crack across the walkway.'),
        tx('车上有十六块薄冰。艾琳捂热一块，冰里传来母亲喊她吃晚饭的声音。', 'Sixteen slivers of ice lie in the cart. Aileen warms one in her hands and hears her mother calling her to supper.'),
      ),
      beat(
        tx('白狼王仰头长嚎。整座山都用玛拉的声音应它，连停顿都一模一样。', 'The White Wolf King howls. The whole mountain answers in Mara’s voice, down to the same little pause.'),
        tx('林岚敲了敲岩壁。山壁里嵌着一排霜晶，连她的敲击也能原样放出来。', 'Linlan taps the rock. A row of rimecrystals set in the cliff plays her taps back perfectly.'),
      ),
      beat(
        tx('狂风鹏掠过栈道，抓走了装着霜晶的网。法师萝莎正拽着绳子的另一头。', 'The Galewing Roc sweeps off with a net of crystals. Rosa the sorceress clings to the other end of the rope.'),
        tx('萝莎曾替王都刻录烽火号令。她认出网里的霜晶，自己只刻过一道令，「封门」。', 'Rosa once recorded beacon orders for the capital. She recognises her crystals. She only ever cut one command. “Seal the gate.”'),
      ),
      beat(
        tx('雪崩巨魔要砸塌山脊。萝莎撑起冰壁，替最后几个赶驼人挡住滚雪。', 'The Avalanche Ogre is bringing the ridge down. Rosa raises an ice wall to shelter the last camel drivers.'),
        tx('获救的驼队捎来刚发的封门令，上面竟有玛拉的署名。萝莎决定随队去查个明白。', 'The caravan carries a fresh order to seal the gate. It bears Mara’s signature. Rosa joins the company to find out why.'),
      ),
    ],
  },
  {
    title: tx('冒名的军令', 'A Stolen Seal'),
    intro: tx('赤砂河沿岸的驿站正把军令送往王都。若令是真的，母亲为什么要封死自己的归路？', 'Relay riders race along the Redsand with the order. Why would Mara cut off her own road home?'),
    levels: [
      beat(
        tx('驿站的驼铃响了一夜。沙匪头子专劫回程的驼队，连空信筒也不放过。', 'Bells ring all night at the inn. The Sand Bandit Chief robs only returning caravans, down to their empty message tubes.'),
        tx('弯耳在赃物里找到了熟悉的青苹果。果皮上烙着灰港的潮纹印。', 'Crookear finds his familiar green apples among the loot. Each skin bears the tide mark of Greyharbour.'),
      ),
      beat(
        tx('绿洲之门外，商人把最后一桶清水让给伤员。绿洲毒蝎爬上了井沿。', 'At the oasis the merchants give their last water to the wounded. The Oasis Stinger climbs onto the well.'),
        tx('卖苹果的商人说，灰港人年年用苹果换灯油。「那边还有整整一座城的人哪。」', 'The fruit seller trades lamp oil for apples every year. “There’s a whole city of people still living over there.”'),
      ),
      beat(
        tx('商人领路去找运油的车。流沙巨口已吞了半条古道，车辙转眼就要消失。', 'The trader leads the way to the oil wagon. Sandmaw has swallowed half the road. The tracks are fading fast.'),
        tx('车厢里塞满同一份军令。每个签名的墨点都落在同一处，连纸角的污渍都一模一样。', 'The cart is stuffed with copies of the order. Every signature has the same ink blot. Even the stains on the corners match.'),
      ),
      beat(
        tx('峡谷回音震耳，赤砂法老下令追杀信使。林岚护着真信往关内冲。', 'The gorge rings with the Redsand Pharaoh’s call to hunt the couriers. Linlan races for the pass with the real letter.'),
        tx('真信只有半页。「若再封门，灰港的灯油只够……」下半页已随粮车进了王都。暗影统领夜铎把手按在车辙上，一队影卫悄然跟了上去。', 'Half a page survives. “If the gate is sealed again, our oil will last…” The rest went to the capital on a grain cart. Vesper, the shadow commander, touches the wheel ruts. A silent patrol slips into the cart’s shadow.'),
      ),
    ],
  },
  {
    title: tx('封门之人', 'The Gatewright'),
    intro: tx('叛军把伪令贴满城墙。十六年前亲手落闸的人，如今就在内城等着处决。', 'Forged orders cover the walls. The man who lowered the gate sixteen years ago awaits execution inside.'),
    levels: [
      beat(
        tx('粮车卡在麦田十字路口，镰刀将军正率军逼近。农夫拿信纸给孩子折了只鸟。', 'A grain cart is stuck at the crossroads as the Scythe General closes in. A farmer has folded the letter into a bird for his child.'),
        tx('孩子摊开纸鸟。「……撑到秋收月圆。请派人来接我们。」离满月只剩半个月了。', 'The child unfolds the bird. “…until the harvest moon. Please come for us.” Just a fortnight to go.'),
      ),
      beat(
        tx('黑市会长把灯油锁进钟楼，叫价一天比一天高。集市里已经有人点起了最后一根蜡烛。', 'The Black-Market Master hoards oil in the bell tower. Prices climb daily. Some stalls are on their last candle.'),
        tx('油桶上的封蜡来自大教堂。账簿里每笔钱都付给同一个人，负责传令的主教。', 'Cathedral wax seals the casks. Every payment in the ledger went to the bishop in charge of relaying orders.'),
      ),
      beat(
        tx('堕落主教要烧掉旧日的守灯名册。修士们把伤员抬进回廊，腾出手来抢救书卷。', 'The Fallen Bishop means to burn the old register. Monks carry the wounded into the cloister and rush back for the books.'),
        tx('玛拉的名字旁边写着「留守」。名册末尾还有一万三千人，都被盖上了同一枚红印。', 'Beside Mara’s name is a red stamp. “To remain.” Thirteen thousand more names carry the same mark.'),
      ),
      beat(
        tx('叛军督帅打进内城。只要工匠布隆一死，就再没人知道怎样打开灰港的闸门。', 'The Rebel Warlord storms the keep. If Brom the engineer dies, the secret of opening Greyharbour dies with him.'),
        tx('布隆把绞索扔在脚下。「十六年前是我落的闸。走吧，图纸藏在一只大乌龟背上。」', 'Brom drops the noose. “I lowered that gate. Come on. I hid the plans on the back of a very large turtle.”'),
      ),
    ],
  },
  {
    title: tx('会游的岛', 'The Wandering Isle'),
    intro: tx('大闸下还有一道仅容油桶通过的小水闸。叛军要封的，正是灰港仅存的这条补给线。', 'A sluice barely wide enough for an oil cask runs under the great gate. The rebels mean to cut Greyharbour’s last supply line.'),
    levels: [
      beat(
        tx('芦苇巨蟹剪断缆绳，龟背岛竟慢慢漂远。布隆抱着一只铁皮箱盖跳进了水里。', 'The Reed Crab snips the moorings. As the island drifts away, Brom leaps in with a tin lid.'),
        tx('「当年箱子漏水，我换了个盖。」布隆敲敲铁皮，湖底传来一声闷响。', '“Had to replace this lid. Leaked something fierce.” Brom knocks on the tin. A muffled knock comes back from below.'),
      ),
      beat(
        tx('渡口鳄魔咬住铁箱拖向深水。渔夫撒开网，想把箱子拦在两岸之间。', 'The Gator Fiend drags an iron chest into deep water. Fishers cast a net from bank to bank to catch it.'),
        tx('网里捞出一箱苹果核。弯耳耳朵一红，原来他也在这儿藏过宝贝。', 'The net yields a chest of apple cores. Crookear’s ears turn pink. He hid his treasure here too.'),
      ),
      beat(
        tx('真正的铁箱拴在巨龟后足。腐泥之王攀上栈桥，船家们还在用长钩解绳结。', 'The real chest hangs from the turtle’s hind foot. As the Rot Mire King climbs the pier, boatmen work at the knot with long hooks.'),
        tx('绳结一松，整座岛翻了个身。布隆摊开滴水的图纸，脸色比纸还白。', 'The knot comes loose. The island rolls over. Brom unfolds the dripping plans and goes paler than the paper.'),
      ),
      beat(
        tx('岩甲巨龟掀起湖浪，背上的怪物纷纷涌上岸。守住堤口，给布隆一点时间。', 'The Cragshell Tortoise churns the lake. Monsters pour off its back. Hold the bank and buy Brom time.'),
        tx('图上有两道锁。水闸听王都号令，大闸却要两岸的烽火同时回应。北方矿工造过那对灯芯。', 'There are two locks. The capital controls the sluice. The great gate needs an answer from both banks at once. Northern miners made the paired wicks.'),
      ),
    ],
  },
  {
    title: tx('一灯分两岸', 'Twin Wicks'),
    intro: tx('霜晶能留住声音，也能留住光。要让熄了十六年的烽火重燃，先得找到造灯的人。', 'Rimecrystals hold light as well as sound. To wake the long-dark beacons, the company must find their makers.'),
    levels: [
      beat(
        tx('伐木人点起篝火给矿工带路。雪松巨魔循着烟味而来，营地里还有人没回来。', 'Woodcutters light a fire to guide the miners. The Cedar Troll follows the smoke. Several miners are still out there.'),
        tx('最后一位矿工拄着冰镐进了营地。她听见玛拉的名字，转身就去找雪橇。', 'The last miner limps in on her pick. At the name Mara she turns straight back for her sled.'),
      ),
      beat(
        tx('造灯的老妇从冰洞里摸出一把钥匙。霜翼巨龙俯冲而下，渡船又冻厚了一层。', 'The old wick maker fishes a key from an ice hole. The Frost Wyrm dives. Another layer of ice coats the ferry.'),
        tx('她当年留了两根备用灯芯，一根埋在极光下，一根镇在矿底。钥匙能指出方向。', 'She kept two spare wicks, one under the aurora and one deep in the mine. The key points the way.'),
      ),
      beat(
        tx('极光巫师拨乱了石阵的影子。老妇跪在雪里，一寸寸试探钥匙的震动。', 'The Aurora Witch tangles the shadows of the stones. On her knees in the snow, the wick maker feels for a tremor in the key.'),
        tx('第一根灯芯亮起，艾琳又听见母亲喊她吃饭。这一回，后面还跟着半声叹息。', 'The first wick glows. Aileen hears her mother call her to supper again. This time she hears half a sigh after it.'),
      ),
      beat(
        tx('冰川巨像把第二根灯芯攥在掌心。矿井里的灯一盏接一盏地灭了。', 'The Glacier Colossus grips the second wick. Down the shaft the miners’ lamps wink out one by one.'),
        tx('两根灯芯碰到一起，竟把铁锁熔穿了。老妇叫他们去落日群岛，找能分光的珊瑚。', 'The wicks touch and burn clean through an iron lock. The old woman sends them to the Sunset Isles for coral that splits light.'),
      ),
    ],
  },
  {
    title: tx('潮退一刻', 'The Ebb Tide'),
    intro: tx('群岛最老的珊瑚长在海底。每逢退潮，通往那里的路只露出一刻钟。', 'The oldest coral grows deep beneath the islands. At low tide the path opens for just a quarter of an hour.'),
    levels: [
      beat(
        tx('落日祭司要把神殿的珊瑚献给海盗。有人在祭台后举起发亮的手，示意大家躲开。', 'The Sunset Priest would pay the pirates in sacred coral. A glowing hand rises behind the altar, waving people clear.'),
        tx('圣光祭司瑟琳把碎珊瑚捧在手里。伤员的脸亮起来，远处的海盗船也看见了光。', 'Serin cups the broken coral in her hands. Light washes over the wounded. Pirate lookouts spot it too.'),
      ),
      beat(
        tx('沙蝎王从椰林里钻出来，堵住集市出口。瑟琳一边包扎，一边用脚给孩子们指路。', 'The Sand Scorpion King blocks the market exit. Both hands tying bandages, Serin points children to safety with her foot.'),
        tx('最后一个孩子交还了药箱。瑟琳背上它，加入队伍。「灰港的人也会有伤口。」', 'The last child returns her medicine bag. Serin joins the company. “They’ll have wounds in Greyharbour too.”'),
      ),
      beat(
        tx('退潮了。石林巨蟹把守着礁间小路，潮池底下隐约闪着铜灯一样的光。', 'The tide ebbs. The Stackshell Crab guards the reef path. A gleam like copper lamplight stirs in the pools.'),
        tx('瑟琳把光折向水底。方尖碑下的珊瑚全被割走了，断口还缠着黑帆布。', 'Serin bends the light down. The coral beneath the obelisk has been cut away. Black sailcloth clings to the stumps.'),
      ),
      beat(
        tx('方尖碑守卫醒了。碑上记着每块珊瑚的去向，潮水已漫过最下面一行。', 'The Obelisk Warden wakes. The stone records every coral shipment. Water has swallowed the bottom line.'),
        tx('林岚拓下最后一个船印。一颗骷髅咬着半只苹果，弯耳认得这艘运油船。', 'Linlan takes a rubbing of the last ship’s mark. A skull biting an apple. Crookear knows this oil runner.'),
      ),
    ],
  },
  {
    title: tx('骷髅船的货', 'The Smuggled Cargo'),
    intro: tx('海盗截走了整季的灯油和珊瑚。有人出重金，要让灰港在月圆之前彻底熄灯。', 'Pirates have taken a season’s oil and coral. Someone is paying handsomely to put Greyharbour in darkness before the full moon.'),
    levels: [
      beat(
        tx('獠牙海寇划进了企鹅湾。弯耳盯上他的舢板，那船吃水很深，舱里却空空如也。', 'The Tusk Corsair rows into Penguin Cove. Crookear watches his skiff. It sits low in the water for an empty boat.'),
        tx('弯耳钻进船底夹层，抱着一大截红珊瑚滚了出来，身后跟着两只小企鹅。', 'Crookear crawls into the false bottom. Out he tumbles with a branch of red coral and two chicks at his heels.'),
      ),
      beat(
        tx('骷髅船长命人点燃码头的酒桶。林岚闻了闻，桶里装的全是灰港的灯油。', 'The Bonecoat Captain orders the rum casks burned. Linlan sniffs the air. Every cask holds Greyharbour oil.'),
        tx('水手推来满满三车油桶。他们肯归还赃物，只求找回困在沉船里的同伴。', 'Sailors roll out three cartloads of oil. They offer it all for a chance to bring their stranded crew home.'),
      ),
      beat(
        tx('沉船幽灵在破甲板上点名。每念到一个名字，舱底就传来一阵拍打声。', 'The Drowned Admiral calls the roll on a broken deck. With every name, someone pounds on the hull from below.'),
        tx('最后一名水手获救时，幽灵也摘下了帽子。「下次开船，记得数清人头。」', 'As the last sailor is pulled free, the ghost doffs his cap. “Next time you sail, count every head.”'),
      ),
      beat(
        tx('炮台女王把炮口转向运油船。海湾只剩断崖上的旧要塞还能掩护船队。', 'The Cannon Queen turns her guns on the oil boats. Only the old clifftop fort can cover the convoy.'),
        tx('油船趁夜进了萤石洞。女王的雇金滚了一地，每一枚都铸着魔王的脸。', 'At nightfall the boats slip into Glowstone Mouth. The queen’s pay spills across the floor. Every coin bears the Demon King’s face.'),
      ),
    ],
  },
  {
    title: tx('地底来客', 'A Caller from Below'),
    intro: tx('地下河直通灰港水闸。一封新的封门令已经送到，留给船队的时间只剩一趟升降梯。', 'The underground river leads to the sluice. Another order to shut it has arrived. The convoy has time for one last trip down the lift.'),
    levels: [
      beat(
        tx('萤光洞蛛把船帆粘在石柱上。岸边的小邮差们扔下信袋，扑过去割断蛛丝。', 'Glowcave Spider silk pins the sails to stone. Little couriers drop their bags and rush to cut the boats free.'),
        tx('邮差们都是弯耳的同伴。信袋上有同一个补丁，是玛拉用旧围裙替他们缝的。', 'The couriers are Crookear’s friends. Their bags bear matching patches that Mara cut from an old apron.'),
      ),
      beat(
        tx('紫晶魔像一步步踏碎河床。布隆得在水流改道之前修好水闸的绞盘。', 'The Amethyst Golem cracks the riverbed with each step. Brom must mend the sluice winch before the water changes course.'),
        tx('绞盘能转了，铁链却被人卸了。弯耳顺着地上的拖痕，一路追到了自家营地。', 'The winch turns, but the chain is gone. Crookear follows the drag marks all the way to his own camp.'),
      ),
      beat(
        tx('哥布林大王正把铁链换成金币。弯耳站上箱子，第一次当着全营人的面说了声「不」。', 'The Goblin King is selling the chain for gold. Crookear climbs a crate and says “No” in front of the whole camp for the first time.'),
        tx('营地里响起第二声、第三声「不」。等铁链送到升降梯，帮忙的手已经多得数不清了。', 'A second “No” rings out. Then a third. By the time the chain reaches the lift, there are more helping hands than anyone can count.'),
      ),
      beat(
        tx('深渊牛魔撞向升降梯。底下传来一声咆哮，两头巨熊扛住了摇摇欲坠的平台。', 'The Abyss Minotaur charges the lift. A roar rises from below. Two bears shoulder the tottering platform.'),
        tx('召唤师托戈帮忙送完油，带着玛拉的口信加入了队伍。「千万别点灯，魔王正等你开门。」', 'Togo the beastcaller helps deliver the oil and joins the company with a warning from Mara. “Keep the lamps dark. The Demon King is waiting for you to open the gate.”'),
      ),
    ],
  },
  {
    title: tx('门外的王', 'The King at the Gate'),
    intro: tx('魔王封小闸、断灯油，原来是要逼守军自己开大闸。到时魔军就能尾随难民进军王都。', 'Now the plan is clear. Starve the lamps of oil, force the guards to open the great gate, then follow the refugees all the way to the capital.'),
    levels: [
      beat(
        tx('托戈的狼在炭烬里嗅到了铁味。炭烬蛮兵押着一队铁匠，往山上的炉火赶。', 'Togo’s wolves smell iron in the ash. The Cinder Brute drives a line of captive smiths uphill towards the forge.'),
        tx('铁匠们摊开磨烂的手掌。他们奉命连夜赶制了一万三千枚灰港居民的名牌。', 'The smiths show their blistered palms. They spent the night hammering out thirteen thousand Greyharbour identity tags.'),
      ),
      beat(
        tx('熔桥魔把一车名牌推到桥中央。桥下熔岩翻滚，铁片上已经烫出了红光。', 'The Lava Bridge Fiend pushes a cart of tags to midspan. Heat from the lava turns the metal red.'),
        tx('玛拉的名牌有两枚。布隆咬紧了牙。「我们若按名册放行，谁都能冒充她。」', 'There are two tags for Mara. Brom grits his teeth. “If we go by the register, anyone could walk through as her.”'),
      ),
      beat(
        tx('黑曜巨像守着一排铸模。最小的模子，连弯耳的指头都伸不进去。', 'The Obsidian Colossus guards a row of casting moulds. The smallest would hardly take the tip of Crookear’s finger.'),
        tx('是灯芯的模子！魔王造好了假灯，唯独缺一束能骗过闸锁的火。', 'Wick moulds! The Demon King has made his own lamps. He still needs a flame that will fool the lock.'),
      ),
      beat(
        tx('熔岩暴君扑向锻炉，矮人们抵死顶住门闩。炉里那一小簇火来自炎凤的巢。', 'Dwarves brace the door against the Magma Tyrant. One small flame inside the forge came from the phoenix nest.'),
        tx('假灯在凤火里亮了。隔着千里，灰港的大闸往上跳了一寸。有人在另一头回了信。', 'A false lamp catches the phoenix flame. Far away, the great gate jumps an inch. Someone on the other bank has answered.'),
      ),
    ],
  },
  {
    title: tx('灰烬里的家书', 'Letters in the Ash'),
    intro: tx('哪一盏灯在替灰港回答？相传凤凰落羽能让烧成灰的纸再现字迹，哪怕只有一瞬。', 'Which lamp is answering for Greyharbour? A fallen phoenix feather can restore the writing on a burnt page for one precious instant.'),
    levels: [
      beat(
        tx('硫磺火灵在泉眼边打滚。托戈脱了靴子，准备用靴筒捞一根还在燃烧的长羽。', 'A Sulfur Spirit tumbles in the spring. Togo pulls off a boot to scoop up a long feather still alight.'),
        tx('长羽烧穿了靴底。弯耳倒出信袋夹缝里的灰，一行小字贴着托戈的脚心亮了起来。', 'The feather burns through the sole. Crookear shakes old ash from a mailbag seam. Words flare across Togo’s bare foot.'),
      ),
      beat(
        tx('「我把原信藏在旧炉里。」灰烬骑士正挨家砸炉，镇民用砖头堵住了最后一条巷子。', '“I hid the letters in the old oven.” The Ash Knight is smashing ovens. The townsfolk brick up the last alley.'),
        tx('邮差保住了一炉信灰。艾琳捧起一把，手心里闪过六岁的自己，满脸都是苹果酱。', 'The postmaster saved an oven full of ash. In Aileen’s cupped hands her six-year-old face flickers into view, covered in apple butter.'),
      ),
      beat(
        tx('熔金龙盘旋在河上。布隆想铸一面金盘，把飞得太快的字照下来。', 'The Molten-Gold Drake circles over the river. Brom plans to cast a golden dish to catch the fleeting words.'),
        tx('金盘留住一行邮差的笔记。「法师塔取走了原信里的声音，连笑声也一并取走。」', 'The dish holds a note from the postmaster. “The spire took the voices out of the letters. Even the laughter.”'),
      ),
      beat(
        tx('炎凤从巢里腾空而起。若让它飞下山，山脚那一炉家书就什么也留不下了。', 'The Blaze Phoenix lifts from its nest. If it reaches the town, nothing will remain of the letters in the oven.'),
        tx('凤火照出了十六封信的末尾。每一年，母亲都在纸上画了两颗小星星和一条长长的尾巴。', 'In the phoenix light the ends of sixteen letters glow. Every year her mother drew two little stars and one long tail.'),
      ),
    ],
  },
  {
    title: tx('会说话的树根', 'The Talking Roots'),
    intro: tx('秘林的树根一路长进法师塔。夜里贴着树皮听，能听到远处被偷走的笑声。', 'Forest roots run right into the spire. Put an ear to the bark at night and you can hear the stolen laughter.'),
    levels: [
      beat(
        tx('萤火女王卷走了路边的光。林岚闭上眼，靠着地底断断续续的笑声辨认方向。', 'The Firefly Queen sweeps the path dark. Linlan shuts her eyes to follow bursts of laughter below ground.'),
        tx('声音停在一棵大蘑菇底下。弯耳礼貌地敲了三下，里面有三十个声音问「谁呀」。', 'The sound stops beneath a giant mushroom. Crookear knocks politely three times. Thirty voices ask, “Who’s there?”'),
      ),
      beat(
        tx('孢子之王顺着菌丝追来了。小精灵们要搬家，最年幼的还在顶层的摇篮里。', 'The Spore Lord follows the threads in the soil. The little folk are moving out. Their youngest is still in a cradle upstairs.'),
        tx('摇篮安全落地。村长说，自从女巫往树根上浇了药水，住在底楼的人天天听见自己打鼾。', 'The cradle lands safely. Since the witch dosed the roots, says the elder, everyone downstairs hears their own snores all day.'),
      ),
      beat(
        tx('林中女巫的小屋里有两口锅。一口熬着许诺的好运药水，另一口正在用艾琳的声音求救。', 'Two pots bubble in the Hedge Witch’s hut. One holds her promised luck potion. The other is crying for help in Aileen’s voice.'),
        tx('锅翻了，女巫的真话也漏了出来。「法师买走了每一声回答。他只肯用狐火付账。」', 'The pot tips over and the truth spills out. “The mage bought every answer. He would only pay in foxfire.”'),
      ),
      beat(
        tx('晶刺魔像正拔起林间的晶簇。每断一条树根，就有一个人的声音永远消失。', 'The Thornshard Golem uproots crystal clusters. Every broken root silences a voice for good.'),
        tx('萝莎把一截活根插进水壶。根须竟穿过壶嘴，笔直地指向法师塔。', 'Rosa plants a living root in her flask. A tendril threads the spout and points straight at the spire.'),
      ),
    ],
  },
  {
    title: tx('昨天的回答', 'Yesterday’s Answer'),
    intro: tx('法师能偷走过去说过的每一句话。艾琳得想个问题，让他翻遍所有的信也找不到答案。', 'The mage can steal anything anyone has ever said. Aileen needs a question he cannot answer from a lifetime of letters.'),
    levels: [
      beat(
        tx('回音法师命令墙壁重复脚步声。长廊里仿佛来了千军万马，林岚却只看见一双脚印。', 'The Echo Mage sets the walls marching. The gallery thunders with an army. Linlan sees a single set of tracks.'),
        tx('脚印尽头是玛拉的镜像。艾琳问她还记不记得那班渡船，镜中人哭着点了头。', 'At the end stands a reflection of Mara. Aileen asks if she remembers the ferry. In the glass her mother nods through tears.'),
      ),
      beat(
        tx('镜中魅影牵着六岁的艾琳走上湖面。镜子里的母亲又哭着点了一次头。', 'The Mirror Wraith leads a six-year-old Aileen out onto the lake. The mother in the glass nods through the very same tears.'),
        tx('「我今天穿的什么颜色的靴子？」镜子里的泪珠停在半空。托戈低头看了看自己的破靴子。', '“What colour are my boots today?” A tear hangs in midair. Togo glances down at his own ruined boot.'),
      ),
      beat(
        tx('棱光巨像把桥分成七道虚影。弯耳从口袋摸出一颗青苹果，朝桥面滚了过去。', 'The Prism Colossus splits the bridge into seven images. Crookear rolls a green apple towards them.'),
        tx('只有一道影子接住了苹果。桥下七面镜子，六面还照着空空的桥面。', 'One bridge catches the apple. Of the seven mirrors below, six still show an empty span.'),
      ),
      beat(
        tx('叛逆大法师要挖走魔核。那里面存了整座灰港十六年的回信，还有一道开闸的灯光。', 'The Rogue Archmage is digging up the core. It holds sixteen years of replies from Greyharbour and a flash that opens the gate.'),
        tx('魔核碎裂，旧日的声音回到了信纸上。最后一道灯光化作一只红狐，叼走了玛拉的影子。', 'The core cracks. Voices fly back into the letters. The last flash becomes a red fox that steals away with Mara’s shadow in its jaws.'),
      ),
    ],
  },
  {
    title: tx('月下的空席', 'A Place at the Feast'),
    intro: tx('妖狐为玛拉留了一张空椅。只要她的影子入席，魔王就能命令它替灰港点灯。', 'The fox spirit has set a place for Mara. Once her shadow takes that chair, the Demon King can make it light the harbour beacon.'),
    levels: [
      beat(
        tx('红枫狐仙一路撒下枫叶。每片叶子落地都变成一把椅子，等着玛拉的影子坐下。', 'The Maple Fox Maiden scatters leaves. Each becomes a chair as it lands, waiting for Mara’s shadow.'),
        tx('瑟琳把椅子一把把摆成了长桌。影子从桌底钻过去，逃向广场。', 'Serin pushes the chairs together into a long table. The shadow slips beneath it and flees towards the plaza.'),
      ),
      beat(
        tx('月影狐藏在宾客脚下。托戈的狼绕着人群打转，冲着一个没有影子的人狂吠。', 'The Moonshadow Fox hides at the guests’ feet. Togo’s wolves circle and bark at a guest who casts no shadow.'),
        tx('那是替魔王来赴宴的纸人。口袋里装着开闸的时辰，正是明晚月圆时。', 'A paper guest sent by the Demon King. In its pocket is the appointed hour for opening the gate. Tomorrow, at moonrise.'),
      ),
      beat(
        tx('狐火灯主举起百盏灯笼。每盏灯后面，都有一位母亲在冲艾琳招手。', 'The Foxfire Lantern Lord raises a hundred lights. Behind each one a mother beckons to Aileen.'),
        tx('艾琳放下铜灯，朝地上伸出手。脚边那团瑟瑟发抖的黑影，终于握住了她的指尖。', 'Aileen puts her lamp down and reaches for the ground. A trembling patch of darkness at her feet finally takes her hand.'),
      ),
      beat(
        tx('九尾妖狐亲自出席。「给我这道影子，我让你回到六岁。那天你就能拉她上船了。」', 'The Ninetail Fox Spirit arrives. “Give me the shadow. Be six again. Pull her onto that boat this time.”'),
        tx('艾琳借珊瑚分光，把影子送回镜中。「妈，你看我靴子什么颜色？」隔了好一会儿，镜里传来笑声。「全是泥，谁看得出！」', 'Aileen splits the light with coral, sending the shadow home through the glass. “Mum, what colour are my boots?” A long pause. Then laughter. “Under all that mud? Who could tell!”'),
      ),
    ],
  },
  {
    title: tx('千帆赴约', 'A Thousand Sails'),
    intro: tx('镜中，玛拉铺开港图。趁魔王还在等明晚的满月，先把船队送到大闸外。', 'In the mirror Mara spreads out a harbour chart. While the Demon King waits for tomorrow’s full moon, the fleet must reach the gate.'),
    levels: [
      beat(
        tx('浪崖哨所点起了集结的烽火。怒潮巨蟹爬上崖顶，海面上一艘帆船也看不见。', 'The cliff beacon calls for ships. The Surfbreaker Crab climbs the headland. There is not a sail in sight.'),
        tx('雨幕里先是探出一颗骷髅，嘴里咬着苹果。接着是商船、渔船，还有一排排小舢板。', 'A skull biting an apple breaks through the rain. Merchantmen follow, then fishing boats and row upon row of little skiffs.'),
      ),
      beat(
        tx('雷霆龙王盘踞尖塔，闪电顺着铁索劈进海峡。船队得在下一场风暴前通过。', 'The Storm Drake King coils round the spire. Lightning runs down its cables into the strait. The fleet must pass before the next storm.'),
        tx('雷声停歇，海底一条触手缠住了领航船。风车那边，有人在拼命挥一件白衬衫。', 'Thunder fades. A tentacle coils round the pilot boat. By the mills, someone waves a white shirt for dear life.'),
      ),
      beat(
        tx('溺亡巨人拔起最后一架风车。磨坊主指着废墟下的水道，那里能避开触手。', 'The Drowned Giant uproots the last mill. A miller points to a channel beneath the ruins, beyond the reach of the tentacles.'),
        tx('小船绕过了海怪，大船却进不了水道。船长把自己的船横在了浪头前。', 'The skiffs slip past the kraken. The big ships cannot fit. The captain turns his own ship broadside to the waves.'),
      ),
      beat(
        tx('深渊海妖撞向礁顶。船长守着断桅大笑，「上次欠你们一条船，今天还了！」', 'The Abyss Spawn lunges for the crag. The captain laughs from his broken mast. “I owed you a boat. Call it even!”'),
        tx('全员抵达闸外，布隆数了两遍。离救走整座城还差一件东西，能把追兵拦在码头外的第二道闸。', 'Everyone makes it to the gate. Brom counts twice. To get a city out, they still need a second gate to hold the pursuers back from the docks.'),
      ),
    ],
  },
  {
    title: tx('活着的城墙', 'The Living Wall'),
    intro: tx('一夜造不出一座闸门。托戈却见过世界之树的根在一场雨里长满一条河谷。', 'No one can build a gate overnight. But Togo once saw the World Tree fill a valley with roots in a single rainstorm.'),
    levels: [
      beat(
        tx('萝莎壶里的活根接上了母树。掘根巨魔从营地下钻出，扑向那根细细的嫩芽。', 'The sprig in Rosa’s flask reaches its mother tree. The Rootdigger Troll bursts out beneath the camp and lunges for the tiny shoot.'),
        tx('嫩芽沿着壶身画出整片树根的走向。最长的一条，恰好穿过灰港的老井。', 'The shoot traces the root network around the flask. The longest root runs right through the old well in Greyharbour.'),
      ),
      beat(
        tx('树冠飞龙借瀑布声掩护俯冲。树顶的居民正在拆水车，好把雨水引向干枯的老根。', 'The Canopy Wyrm dives under cover of the falls. In the crown, villagers dismantle their wheel to send rainwater down the old root.'),
        tx('灰港的井口冒出一片新叶。玛拉小心地折了个角，萝莎手里的叶子也跟着卷了起来。', 'A leaf sprouts at the well in Greyharbour. Mara folds its tip. The leaf in Rosa’s hand curls in answer.'),
      ),
      beat(
        tx('九头蛇用身子挡住水流。托戈听了听蛋壳里的动静，吩咐大家给它的孩子留一块干地。', 'The Nine-Headed Hydra dams the stream with its coils. Togo listens at an egg and asks everyone to leave a patch of dry ground for the brood.'),
        tx('水从巢边绕了过去。第一条小蛇刚探出头，就把弯耳当成了妈妈。', 'Water flows round the nest. The first hatchling pokes its heads out and takes Crookear for its mum.'),
      ),
      beat(
        tx('腐心树王勒紧了树心。松开那些黑根，灰港的老井就能长出一堵活墙。', 'The Rotheart Treant King tightens its grip on the heartwood. Free it and a living wall can grow from the old well.'),
        tx('树根在井下等候号令。玛拉递来一片焦黑的叶子，魔军带来了龙焰。木墙挡不住火。', 'Roots coil under the well, ready to rise. Mara sends back a charred leaf. The demons have dragonfire. Wood alone will burn.'),
      ),
    ],
  },
  {
    title: tx('借龙一片鳞', 'Scales for the Crossing'),
    intro: tx('天快亮了。布隆要赶在日落前，替世界之树打一身能扛住龙焰的铠甲。', 'Dawn is close. By sunset Brom must fit the World Tree with armour that can turn dragonfire.'),
    levels: [
      beat(
        tx('龙骨岭上，骸骨龙从灰烬里爬了起来。它身后有成千上万片完整的旧鳞。', 'The Bone Dragon rises from the ash on the ridge. Behind it lie thousands of unbroken scales.'),
        tx('布隆捏碎了一片老鳞。鳞片一旦离开活龙，竟连纸都不如。得去见新龙王。', 'An old scale crumbles in Brom’s fingers. Off a living dragon it is weaker than paper. Time to see the new king.'),
      ),
      beat(
        tx('龙王听完来意，扇起一阵金币雨。「你们会变龙，怎么不从自己身上拔一片？」', 'The Dragon King beats up a shower of coins. “You can take dragon form. Why not pluck your own scales?”'),
        tx('这话点醒了萝莎。变身只有短短一会儿，足够布隆趁热往铁甲上压出鳞纹。', 'Rosa catches Brom’s eye. A transformation lasts mere moments, but long enough to press a living scale pattern into hot iron.'),
      ),
      beat(
        tx('黑龙母以为他们要偷蛋。瑟琳发现，巢里的蛋被人用一条烧红的细链串在了一起。', 'The Black Dragon Matriarch thinks they have come for her eggs. Serin spots a red-hot chain binding the clutch together.'),
        tx('铁链一断，黑龙母便收起了翅膀。她把一只前爪伸给布隆，鳞片在火里闪着光。', 'The chain snaps. The matriarch folds her wings and offers Brom a forepaw, its scales glittering in the heat.'),
      ),
      beat(
        tx('龙焰督军下令封炉。布隆和黑龙母守着最后一炉铁水，谁也不肯先走。', 'The Dragonfire Warlord orders the furnace sealed. Brom and the matriarch stand over the last pot of iron. Neither will budge.'),
        tx('鳞甲顺着活根一路扣到灰港。布隆收起锤子。「我向烽火起誓，最后一人过闸，我才松手。」', 'Scale armour clasps the living root all the way to Greyharbour. Brom puts down his hammer. “By the beacons, I swear to hold the gate until the last one is through.”'),
      ),
    ],
  },
  {
    title: tx('灰港点名', 'Roll Call at Greyharbour'),
    intro: tx('活根撑开了窄小的地下邮道。艾琳终于爬回故乡。街道沉入暗影，家门上还挂着她的小雨靴。', 'The roots widen the old mail shaft. Aileen climbs home into a city lost to shadow. Her little rain boots still hang by the front door.'),
    levels: [
      beat(
        tx('破门魔撞碎了外城门。城里的人没有乱跑，正两人一组，挨家挨户敲门。', 'The Gatebreaker Fiend smashes the outer gate. Inside, the townsfolk walk calmly in pairs, knocking at every door.'),
        tx('「每年秋收都练一次。」一个少年说。他生在封门之后，还没见过一艘真正的渡船。', '“We practise every harvest,” a boy explains. Born after the gates shut, he has never seen a ferry.'),
      ),
      beat(
        tx('虚空书灵在吞吃城里的新名册。王都送来的旧本子上，没有这十六年出生的孩子。', 'The Void Librarian is eating the new register. The capital’s old copy leaves out every child born in the last sixteen years.'),
        tx('瑟琳数清了最后一页。弯耳举起手，「还有邮差呢！」她笑着又添了一行。', 'Serin finishes counting the last page. Crookear raises a hand. “What about the post?” Smiling, she adds another line.'),
      ),
      beat(
        tx('石像鬼领主盘旋在尖塔之间。老人过桥走得慢，林岚把弓弦绷到了耳根。', 'The Gargoyle Lord circles between the spires. The elders cross slowly. Linlan draws her bow right back to her ear.'),
        tx('桥头站着一个头发全白的女人。艾琳想过一千句见面的话，开口却只喊了声「妈」。', 'A white-haired woman waits at the far end. Aileen had rehearsed a thousand things to say. Only one word comes out. “Mum.”'),
      ),
      beat(
        tx('永夜女王封住了通往码头的大厅。满月升起，两岸的霜晶灯芯同时亮了起来。', 'The Evernight Queen bars the hall to the docks. As the full moon rises, the twin crystal wicks light up on opposite banks.'),
        tx('铁闸升起，披甲的树根在队伍身后合拢。每有一船人离港，玛拉就划去一行名字。', 'The iron gate rises. Armoured roots close behind the crowd. For every boat that leaves, Mara crosses a line off the list.'),
      ),
    ],
  },
  {
    title: tx('烽火之誓', 'Oath of the Beacons'),
    intro: tx('魔军从地下绕过了树墙。守住魔巢通往码头的最后一条路，让每个名字都有人答到。', 'Demons tunnel under the living wall. Hold the last road from the lair to the docks until every name has an answer.'),
    levels: [
      beat(
        tx('鸦王的眼睛盯着每一条航道。弯耳提起当初那盏铜灯，独自跑上废塔。', 'The Raven Lord watches every channel. Crookear takes the old copper lamp and races up the ruined tower alone.'),
        tx('一件沾了灯油的旧外套引走了鸦群。弯耳咧嘴笑了。「这招对长翅膀的也管用。」', 'An old coat soaked in lamp oil draws the flock away. Crookear grins. “Works on things with wings too.”'),
      ),
      beat(
        tx('魔焰铁匠正把假名牌熔成刀剑。每一把剑都会循着上面的名字追到船上。', 'The Hellforge Smith melts the false tags into swords. Each blade will hunt its namesake aboard the ships.'),
        tx('布隆把最后一把剑敲回铁片。玛拉的那一枚，他亲手送回了她手里。', 'Brom hammers the last sword back into a tag. He places Mara’s in her own hand.'),
      ),
      beat(
        tx('魔卵女王催促整座金字塔里的幼魔破壳。码头传来喊声，名册上还差一个人。', 'The Brood Queen calls every egg in the pyramid to hatch. A shout goes up at the docks. One name is still unaccounted for.'),
        tx('「玛拉，守灯人！」十六年前没人念出她的名字。这一次，全码头的人都在等她答到。', '“Mara, beacon keeper!” Sixteen years ago no one called her name. Tonight the whole quay waits for her reply.'),
      ),
      beat(
        tx('魔王从王座上起身。「门一落，你就赢了。」艾琳举剑挡在母亲身后。「等她上船。」', 'The Demon King rises. “Drop the gate and you win.” Aileen takes her stand behind her mother, sword raised. “When she’s aboard.”'),
        tx('王座崩塌。最后一班渡船上，玛拉向岸边闪了两短一长。艾琳纵身跃上船，落在母亲张开的双臂里。', 'The throne falls. From the last ferry Mara flashes two short, one long. Aileen leaps from the quay, straight into her mother’s open arms.'),
      ),
    ],
  },
]

export function storyFor(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > STORY.length * CHAPTER_SIZE) throw new RangeError(`Unknown story level ${n}`)
  const { title, intro, levels } = STORY[chapterIndex(n)]
  return { title, intro, ...levels[(n - 1) % CHAPTER_SIZE] }
}
