import { chapterIndex } from './chapters'
import { ENEMIES } from './enemies'
import { reinforceBattle } from './reinforcements'
import { chapterScenery, DIFFICULTIES, hpMultiplier } from './levels'
import { buildMap } from './maps'
import { paceWaves } from './pacing'
import { questScenery } from './questScenery'
import { EXPEDITIONS } from './routeAtlas'
import { tx, type Difficulty, type LevelDef, type MapEvent, type SpawnGroup, type Text, type TowerKind } from './types'

export type Quest = {
  id: string
  kind: 'side' | 'trial'
  unlock: number
  title: Text
  story: Text
  objective: Text
  after: Text
  difficulty: Difficulty
  template: number
  pads: number
  towers: TowerKind[]
  gold: number
  lives: number
  waves: SpawnGroup[][]
  bossHp: number
  bounty?: number
  ruins?: number
  neutral?: number
  // One-based wave numbers. Cave troops use the path immediately after the regular lanes.
  cave?: number
  detour?: number
  rise?: number
  sink?: number
}

// Space a column over about ten seconds. Dense infantry form ranks. Airships can land troops past the first towers.
function march(kind: string, count = 1, path = 0, delay = 0): SpawnGroup {
  const ranks = ['pikeling', 'terracotta', 'legionary'].includes(kind) ? 4 : 1
  return { kind, count, path, delay, ranks, gap: Math.min(1.6, Math.max(.25, 10 * ranks / count)) }
}
const drop = (kind: string, count: number, path = 0): SpawnGroup =>
  ({ ...march(kind, count, path, 2), gap: .5, drop: [.35, .62] })

// These local stories start after the indicated dispatch. A returning player can visit them in any order.
export const QUESTS: Quest[] = [
  {
    id: 'apple-cart', kind: 'side', unlock: 2, difficulty: 'normal',
    title: tx('最后一筐青苹果', 'One Last Basket'),
    story: tx('果农的女儿把空筐一只只倒过来。最后一只在发抖，筐外已响起野猪的蹄声。', 'The grower’s daughter turns over the empty baskets. The last one trembles. Hooves pound outside.'),
    objective: tx('守住果园四波，别让猪倌头目撞破篱笆。', 'Hold the orchard for four waves. Keep the swineherd out.'),
    after: tx('筐里钻出一窝小猪。女孩在给弯耳的信里夹了张画，六只猪排着队领苹果。', 'A litter of piglets spills out. The girl sends Crookear a drawing of six piglets lining up for apples.'),
    template: 4, pads: 8, towers: ['archer', 'barracks', 'mage', 'cannon'], gold: 275, lives: 4, bossHp: 1.2,
    waves: [
      [march('grunt', 8)],
      [march('rat', 16), march('grunt', 6, 0, 4)],
      [march('grunt', 10), march('wolf', 6, 0, 5)],
      [march('hogBoss'), march('rat', 18, 0, 2), march('grunt', 8, 0, 6)],
    ],
  },
  {
    id: 'owl-post', kind: 'trial', unlock: 8, difficulty: 'hard',
    title: tx('夜邮禁飞令', 'Night Mail'),
    story: tx('林岚放飞最后一只信鸮。树梢上一片扑翅声，整群夜蝠正沿着它的航线追来。', 'Linlan releases her last post owl. A thousand wings rustle in the treetops as the bats follow its flight.'),
    objective: tx('只用三种对空塔守住五波。仅有 1 点生命，不能漏过一只。', 'Use three anti-air tower types to stop five waves. One life, no leaks.'),
    after: tx('天亮前，信鸮回到林岚肩上。腿上的纸条写着「收到。下次请把邮费绑牢。」', 'The owl returns to Linlan’s shoulder before dawn. “Delivered. Tie the postage on tighter next time.”'),
    template: 0, pads: 7, towers: ['archer', 'mage', 'lightning'], gold: 400, lives: 1, bossHp: 1.5,
    waves: [
      [march('crow', 24)],
      [march('bat', 12), march('crow', 12, 0, 4)],
      [march('gargoyle', 3), march('crow', 24, 0, 3)],
      [march('crow', 32), march('bat', 15, 0, 3)],
      [march('nightBat'), march('bat', 18, 0, 2), march('gargoyle', 4, 0, 5)],
    ],
  },
  {
    id: 'echo-bell', kind: 'side', unlock: 10, difficulty: 'normal',
    title: tx('雪线下的铃声', 'Bells Below the Ice'),
    story: tx('白狼隘口下传来两串驼铃。霜晶把每一声都重复了一遍，林岚却听出了第三串。', 'Two camel bells ring below White Wolf Pass. The crystals echo every note, but Linlan hears a third bell.'),
    objective: tx('看住两条雪道。第 3 波山崩改道，及时转移火力。', 'Cover both trails. A landslide reroutes one on wave 3. Shift your fire.'),
    after: tx('雪堆里探出一只驼脑袋。它把铃铛甩得震天响，背上还驮着睡得正香的小主人。', 'A camel rises from the snow and shakes its bell for all it’s worth. Its little rider sleeps through the noise.'),
    template: 3, pads: 11, detour: 3, towers: ['archer', 'barracks', 'mage', 'binding', 'ballista'], gold: 450, lives: 10, bossHp: 1.1,
    waves: [
      [march('wolf', 9), march('wolf', 7, 1, 3)],
      [march('legionary', 24), march('orc', 6, 1)],
      [march('wolf', 10, 1), march('crossbow', 6), march('crow', 12, 1, 3)],
      [march('knight', 3), march('gargoyle', 4, 1), march('wolf', 12)],
      [march('cragHurler'), march('snowGargoyle', 1, 1, 4), march('wolf', 10, 1, 7)],
    ],
  },
  {
    id: 'sand-tithe', kind: 'trial', unlock: 16, difficulty: 'hard',
    title: tx('赤砂封饷', 'Sealed Payroll'),
    story: tx('驿站的军饷要原封不动送给守军。掌柜掏出自己的钱袋，放在艾琳手中。', 'The garrison’s pay must travel under seal. The innkeeper presses her own purse into Aileen’s hands.'),
    objective: tx('击杀赏金仅剩四分之一。守住六波兵俑，优先用范围攻击。', 'Kills pay one quarter bounty. Use area attacks against six waves of clay soldiers.'),
    after: tx('军饷一枚不少。掌柜收到一封谢信，落款是整营士兵按下的红手印。', 'Every coin arrives. The innkeeper gets a letter of thanks signed with the whole garrison’s red thumbprints.'),
    template: 8, pads: 8, towers: ['archer', 'cannon', 'bomb', 'mage', 'quake'], gold: 550, lives: 3, bossHp: .95, bounty: .25,
    waves: [
      [march('terracotta', 32)],
      [march('scarab', 36), march('terracotta', 24, 0, 3)],
      [march('terracotta', 44), march('drummer', 2)],
      [march('terracotta', 24), march('duneBeetle'), march('scarab', 24, 0, 4)],
      [march('terracotta', 64), march('medic', 3), march('drummer', 2)],
      [march('redsandColossus'), march('terracotta', 48, 0, 2), march('scarab', 32, 0, 6)],
    ],
  },
  {
    id: 'wax-seal', kind: 'side', unlock: 18, difficulty: 'normal',
    title: tx('蜡铺的小学徒', 'The Chandler’s Apprentice'),
    story: tx('蜡铺学徒认出了油桶上的印记。她正把模具藏进蜡烛，叛军已堵住三条街。', 'The apprentice knows the seal on the oil barrels. As she hides the mould in a candle, rebels close in on three streets.'),
    objective: tx('守住三街交汇处。第 3 波工匠会增设两处塔位。', 'Hold the junction of three streets. Engineers raise two pads on wave 3.'),
    after: tx('烛芯烧到一半，铜模叮地落进盘里。学徒在账本上记下第一笔生意，「证物一件，免单」。', 'Halfway down the candle the mould clinks onto a saucer. Her first ledger entry reads “Evidence, one piece. No charge.”'),
    template: 7, pads: 14, rise: 3, towers: ['mage', 'barracks', 'archer', 'lightning', 'cavalry'], gold: 640, lives: 9, bossHp: 1,
    waves: [
      [march('legionary', 16), march('grunt', 8, 1), march('grunt', 8, 2)],
      [march('knight', 3, 1), march('crossbow', 4, 2), march('legionary', 20)],
      [march('legionary', 24, 1), march('legionary', 24, 2), march('medic', 3)],
      [march('shieldCaptain', 1, 2), march('boarrider', 6, 1), march('grunt', 15)],
      [march('rebelSergeant'), march('aegis', 3, 1), march('legionary', 36, 2), march('medic', 4, 1, 4)],
    ],
  },
  {
    id: 'reed-sluice', kind: 'trial', unlock: 24, difficulty: 'hard',
    title: tx('芦苇暗闸', 'The Reed Sluice'),
    story: tx('布隆在旧图纸上摸到一处针眼。湖水涨到刻线时，那里会露出第三条水道。', 'Brom finds a pinhole on his old plans. When the lake reaches its high mark, a third channel will open there.'),
    objective: tx('仅有 2 点生命。第 3 波洞口开启，拦住从近路突袭的泥怪。', 'Two lives. Guard the cave shortcut against mudlings from wave 3.'),
    after: tx('布隆把针眼补成一颗蓝星。学徒问这是什么图例。他说，「上次差点淹死师傅的地方。」', 'Brom inks a blue star over the pinhole. Its legend reads “Where your master almost drowned.”'),
    template: 12, pads: 12, cave: 3, towers: ['archer', 'mage', 'fire', 'binding', 'elves'], gold: 740, lives: 2, bossHp: .8,
    waves: [
      [march('spider', 8), march('mudling', 8, 1)],
      [march('shaman', 3), march('orc', 5, 1), march('rat', 24)],
      [march('mudling', 9, 2), march('spider', 6), march('bat', 10, 1)],
      [march('leechLord', 1, 1), march('mudling', 8, 2), march('orc', 7)],
      [march('crow', 24, 1), march('spider', 10, 2), march('drummer', 3), march('troll', 4)],
      [march('bogHydra'), march('bogWitch', 1, 1), march('mudling', 14, 2, 4)],
    ],
  },
  {
    id: 'hearth-watch', kind: 'side', unlock: 26, difficulty: 'normal',
    title: tx('借一炉火', 'A Borrowed Hearth'),
    story: tx('矿工把最后的木柴送到山口，给冻伤的人取暖。林子里有双蓝眼睛，一直跟着雪橇。', 'Miners haul the last firewood to the pass for frostbitten travellers. Blue eyes track the sled through the trees.'),
    objective: tx('三处塔基需要修复。拦住狼群，守到霜巫现身。', 'Three pads need repairs. Hold off the pack until the frost shaman appears.'),
    after: tx('篝火边多了一排湿漉漉的小靴子。有人用炭笔在雪橇上写道，「柴收到了，人都在。」', 'A row of little boots steams beside the fire. In charcoal on the sled someone writes “Wood received. All safe.”'),
    template: 14, pads: 11, ruins: 3, towers: ['archer', 'fire', 'binding', 'cannon', 'cavalry'], gold: 630, lives: 8, bossHp: 1.6,
    waves: [
      [march('wolf', 22)],
      [march('boarrider', 7), march('wolf', 12, 0, 3)],
      [march('icefang'), march('wolf', 20, 0, 2), march('shaman', 3)],
      [march('golem', 3), march('wolf', 18, 0, 4), march('bat', 12)],
      [march('frostShaman'), march('icefang', 1, 0, 3), march('wolf', 24, 0, 6)],
    ],
  },
  {
    id: 'tide-pools', kind: 'trial', unlock: 32, difficulty: 'hard',
    title: tx('涨潮前一刻', 'Before the Tide'),
    story: tx('潮池里还留着一船伤员。瑟琳点起引航灯，礁石上仅存的两座塔楼也亮了。', 'A boat of wounded lies stranded in a pool. Serin lights a guide lamp and the two old towers on the reef answer.'),
    objective: tx('借两座古塔守住双线。第 4 波潮水会冲走两处塔位，及时重建。', 'Defend both roads with two ancient towers. Rebuild when the tide takes two pads on wave 4.'),
    after: tx('最后一副担架上了船。灯光熄灭前，伤员们用铜镜把海面照成了一片星空。', 'As the last stretcher boards, the wounded raise their mirrors. For a moment the sea is full of stars.'),
    template: 20, pads: 10, neutral: 2, sink: 4, towers: ['ballista', 'mage', 'bomb', 'outriders'], gold: 630, lives: 3, bossHp: .95,
    waves: [
      [march('scarab', 36), march('crow', 32, 1)],
      [march('gullKing'), march('bat', 10, 1), march('legionary', 24, 1)],
      [march('knight', 6, 1), march('scarab', 40), march('shaman', 4, 1)],
      [march('skeleton', 16), march('skeleton', 16, 1), march('gullKing', 1, 1, 4)],
      [march('reefShaman'), march('aegis', 5, 1), march('gargoyle', 8)],
      [march('templeBull', 1, 1), march('gullKing'), march('crow', 32, 1, 4), march('scarab', 40, 0, 5)],
    ],
  },
  {
    id: 'oil-barges', kind: 'side', unlock: 34, difficulty: 'normal',
    title: tx('从天而降的水手', 'Sailors from the Sky'),
    story: tx('灯油刚装上车，一艘飞艇就从桅杆间升起。甲板上的海盗纷纷撑开了白帆。', 'The oil carts are loaded when an airship rises between the masts. Pirates on deck unfold small white sails.'),
    objective: tx('第 2 波起提防空降兵。沿路分散布防，保护灯油车。', 'From wave 2 watch for paratroops. Spread towers along the road to guard the carts.'),
    after: tx('弯耳缝起缴获的白帆，给每只油桶做了一顶小雨帽。', 'Crookear stitches the captured sails into little rain hats, one for each barrel.'),
    template: 11, pads: 12, towers: ['archer', 'ballista', 'lightning', 'bomb', 'outriders'], gold: 740, lives: 8, bossHp: 1.25,
    waves: [
      [march('legionary', 48), march('crow', 28)],
      [march('crossbow', 10), drop('grunt', 12)],
      [march('firstMate'), drop('crossbow', 8), march('rat', 30)],
      [march('boarrider', 12), drop('legionary', 18), march('bat', 16)],
      [march('stormParrot'), march('firstMate', 1, 0, 3), drop('orc', 9), march('crow', 30, 0, 5)],
    ],
  },
  {
    id: 'mine-shift', kind: 'trial', unlock: 40, difficulty: 'hard',
    title: tx('升降梯的配重', 'Counterweight'),
    story: tx('矿工拆下塔楼的铁柱给升降梯配重。托戈掰着手指数完，还能站塔的地方只剩几处。', 'The miners strip iron from the towers to balance the lift. Togo can count the foundations left on his fingers.'),
    objective: tx('只准建三种塔。双线塔位紧张，守到最后一波两名首领同时进攻。', 'Only three tower types. Make scarce pads cover two paths and stop the final pair of bosses.'),
    after: tx('升降梯又动了。最小的矿工在笼门上贴了张纸，「往返免费，唱歌的先上。」', 'The lift runs again. The youngest miner posts a notice. “Free rides both ways. Singers first.”'),
    template: 10, pads: 6, towers: ['archer', 'mage', 'rocket'], gold: 1020, lives: 2, bossHp: .9,
    waves: [
      [march('gremlin', 32), march('scarab', 36, 1)],
      [march('bat', 16, 1), march('terracotta', 40), march('shaman', 3)],
      [march('golem', 3), march('tunnelKing', 1, 1), march('spider', 10)],
      [march('knight', 6, 1), march('gargoyle', 8), march('gremlin', 36, 1)],
      [march('troll', 4), march('summoner', 2, 1), march('drummer', 3, 1)],
      [march('deeprock'), march('gemGremlin', 1, 1), march('scarab', 28, 1, 3)],
    ],
  },
  {
    id: 'clay-stamps', kind: 'side', unlock: 42, difficulty: 'normal',
    title: tx('窑边的手印', 'Handprints in Clay'),
    story: tx('铁牌有假，窑工便让每个孩子在泥片上按下手印。火怪嗅到了湿泥的气味。', 'With metal tags so easily forged, the potter takes a handprint from each child. Emberlings smell the wet clay.'),
    objective: tx('在交叉口前拦住两路敌军，别让泥怪和火怪合成熔岩兽。', 'Intercept mudlings and emberlings before the crossing, or they fuse into magma brutes.'),
    after: tx('孩子们在烧好的泥片上系上彩绳。弯耳也领到一块，上面是两只长长的耳朵。', 'The children thread ribbons through the fired tiles. Crookear gets one too, stamped with a pair of long ears.'),
    template: 5, pads: 13, towers: ['mage', 'archer', 'lightning', 'fire', 'barracks', 'ballista'], gold: 940, lives: 10, bossHp: .9,
    waves: [
      [march('mudling', 14), march('emberling', 14, 1, 4)],
      [march('mudling', 16, 1), march('emberling', 16)],
      [march('emberling', 20, 1), march('mudling', 20), march('drummer', 3)],
      [march('forgeImp'), march('mudling', 14), march('emberling', 14, 1), march('shaman', 3, 1)],
      [march('slagTroll', 1, 1), march('forgeImp'), march('mudling', 18), march('emberling', 18, 1)],
    ],
  },
  {
    id: 'ash-vigil', kind: 'trial', unlock: 48, difficulty: 'hard',
    title: tx('灰烬的第二次生命', 'A Second Life for Ash'),
    story: tx('凤凰神殿的守夜人拿出一把旧信灰。要读出烧掉的名字，必须守住一整夜的火。', 'The shrine keeper brings out the ashes of old letters. To read the names, the flame must last the night.'),
    objective: tx('只有 1 点生命。第 4 波岩浆迫使敌军改道，末波有火龙和火蝠夹击。', 'One life. Lava shifts the road on wave 4. A dragon and a fire bat attack together at the end.'),
    after: tx('灰里浮出了一百零七个名字。守夜人把它们抄在灯罩上，转一圈，满墙都是星光。', 'A hundred and seven names surface. The keeper copies them onto a lampshade. One turn fills the walls with stars.'),
    template: 8, pads: 11, detour: 4, towers: ['lightning', 'ballista', 'rocket', 'elemental'], gold: 940, lives: 1, bossHp: 1.2,
    waves: [
      [march('bat', 22), march('emberling', 16)],
      [march('gargoyle', 9), march('gremlin', 44), march('shaman', 3)],
      [march('cinderBat'), march('wyvern', 6), march('bat', 22, 0, 5)],
      [march('magmabrute', 5), march('emberling', 28), march('crow', 32)],
      [march('ashShaman'), march('golem', 4), march('wyvern', 7, 0, 4)],
      [march('pyreWyrm'), march('cinderBat', 1, 0, 2), march('crow', 40), march('bat', 25, 0, 4)],
    ],
  },
  {
    id: 'quiet-roots', kind: 'side', unlock: 50, difficulty: 'normal',
    title: tx('请轻一点', 'Please Keep Quiet'),
    story: tx('村长刚哄睡整棵树的孩子。林岚指着树下的蛛群，示意大家收起火炮。', 'The elder has just rocked every child in the tree to sleep. Linlan points at the spiders and signals to put the cannons away.'),
    objective: tx('用精灵、骑兵和两种箭塔守住林道。第 3 波新洞口会涌出毒蛛。', 'Defend with elves, cavalry and two bow towers. Spiders pour from a new cave on wave 3.'),
    after: tx('孩子们没醒。村长在感谢信的最后一行小声承认，昨夜打鼾的人正是他。', 'The children never wake. A postscript to the elder’s thank-you note admits it was he who snored last night.'),
    template: 2, pads: 11, cave: 3, towers: ['archer', 'elves', 'cavalry', 'ballista'], gold: 950, lives: 8, bossHp: 1.25,
    waves: [
      [march('spider', 20), march('gremlin', 32)],
      [march('troll', 6), march('spider', 16), march('shaman', 5)],
      [march('spider', 14, 1), march('mosshulk', 4), march('rat', 40)],
      [march('summoner', 4), march('bat', 20, 1), march('spider', 22)],
      [march('mossWitch'), march('pranksprite', 1, 1), march('spider', 18, 1, 4), march('mosshulk', 4)],
    ],
  },
  {
    id: 'mirror-lesson', kind: 'trial', unlock: 56, difficulty: 'expert',
    title: tx('镜子的另一面', 'The Far Side of Glass'),
    story: tx('萝莎清点法师塔的碎镜。一名学徒还困在倒影里，每一声求救都会招来两支一模一样的军队。', 'Rosa sorts the broken mirrors. An apprentice is trapped inside. Every cry for help brings two identical armies.'),
    objective: tx('只用魔法塔、元素塔和束缚塔。两路敌兵完全对称，需兼顾两端。', 'Use only mage, elemental and binding towers. Match the pressure on two mirrored roads.'),
    after: tx('学徒走出镜框，先朝萝莎鞠了一躬。他的倒影慢了半拍，偷偷做了个鬼脸。', 'The apprentice steps out and bows to Rosa. Half a beat behind him, his reflection pulls a face.'),
    template: 1, pads: 13, towers: ['mage', 'elemental', 'binding'], gold: 1170, lives: 3, bossHp: .85,
    waves: [
      [march('skeleton', 16), march('skeleton', 16, 1)],
      [march('gremlin', 28), march('gremlin', 28, 1), march('warlock', 2), march('warlock', 2, 1)],
      [march('grimoireImp'), march('grimoireImp', 1, 1), march('wolf', 12), march('wolf', 12, 1)],
      [march('knight', 7), march('knight', 7, 1), march('shaman', 3), march('shaman', 3, 1)],
      [march('gargoyle', 6), march('gargoyle', 6, 1), march('summoner', 3), march('summoner', 3, 1)],
      [march('runawayApprentice'), march('runawayApprentice', 1, 1), march('troll', 5), march('troll', 5, 1)],
      [march('runeGolem'), march('runeGolem', 1, 1), march('skeleton', 22), march('skeleton', 22, 1)],
    ],
  },
  {
    id: 'paper-cranes', kind: 'side', unlock: 58, difficulty: 'normal',
    title: tx('纸鹤归巢', 'Homebound Cranes'),
    story: tx('纸人胸前藏着一沓没寄出的家书。弯耳把家书折成纸鹤，刚一松手，鸦群就跟了上去。', 'The paper guest carries a bundle of unsent letters. Crookear folds them into cranes. A flock of crows takes off in pursuit.'),
    objective: tx('守住三条航线，提防空降的亡骨兵。第 4 波会增加两处塔位。', 'Cover three flight paths and watch for skeleton drops. Two new pads rise on wave 4.'),
    after: tx('一只纸鹤飞回弯耳手心，翅膀上多了句新添的小字，「娘知道了，饭给你留着。」', 'A crane returns to Crookear. One wing bears a new line. “Mum got your note. I’ll keep your supper warm.”'),
    template: 17, pads: 14, neutral: 2, rise: 4, towers: ['archer', 'mage', 'rocket', 'balloon', 'lightning'], gold: 1200, lives: 10, bossHp: .8,
    waves: [
      [march('crow', 30), march('crow', 28, 1), march('crow', 26, 2)],
      [march('bat', 12, 1), march('gargoyle', 4, 2), drop('skeleton', 6)],
      [march('crowTengu'), march('crow', 28, 2), drop('skeleton', 8, 1)],
      [march('lanternGhost', 1, 1), march('bat', 14), march('wyvern', 4, 2)],
      [march('gargoyle', 6), march('crow', 30, 1), march('crow', 30, 2), drop('skeleton', 8, 2)],
      [march('shadewing', 1, 2), march('crowTengu', 1, 1), march('bat', 16), drop('skeleton', 8)],
    ],
  },
  {
    id: 'four-moorings', kind: 'trial', unlock: 64, difficulty: 'expert',
    title: tx('四缆同断', 'Four Severed Lines'),
    story: tx('四条缆绳一齐崩断。水手爬上摇晃的木桩，布隆把最后一把钉子衔在嘴里。', 'All four mooring lines snap. Sailors scramble onto the pitching piles. Brom holds the last nails between his teeth.'),
    objective: tx('四路同时来袭。第 4 波风暴摧毁两处塔位，防住末波的海空夹击。', 'Guard four lanes at once. A storm claims two pads on wave 4. Stop the final attack by sea and air.'),
    after: tx('新缆绳绷得笔直。布隆翻开值班簿，水手已经替他写好了今晚的值班人，「全船」。', 'The new lines hold. Brom opens the log. The sailors have already filled in tonight’s watch. “All hands.”'),
    template: 15, pads: 16, neutral: 1, sink: 4, towers: ['archer', 'ballista', 'lightning', 'bomb', 'rocket', 'cavalry'], gold: 1450, lives: 4, bossHp: .75,
    waves: [
      [march('grunt', 12), march('grunt', 12, 1), march('crow', 18, 2), march('crow', 18, 3)],
      [march('legionary', 24), march('legionary', 24, 1), march('crossbow', 6, 2), march('crossbow', 6, 3)],
      [march('tidecaller'), march('bat', 15, 1), march('spider', 8, 2), march('drummer', 4, 3)],
      [march('rat', 34), march('spider', 8, 1), march('legionary', 28, 2), march('gargoyle', 5, 3)],
      [march('aegis', 4), march('legionary', 32, 1), march('corsairVanguard', 1, 2), march('medic', 6, 3)],
      [march('wyvern', 5), march('knight', 6, 1), march('crow', 30, 2), march('boarrider', 8, 3)],
      [march('krakenWhelp'), march('thunderRoc', 1, 1), march('crow', 32, 2), march('legionary', 36, 3)],
    ],
  },
  {
    id: 'seed-bank', kind: 'side', unlock: 66, difficulty: 'normal',
    title: tx('一粒种子的远行', 'The Travelling Seed'),
    story: tx('灰港的孩子折了一只叶船，装着井边捡到的种子。树根把小船托到了托戈脚下。', 'A child in Greyharbour sends a seed in a leaf boat. The roots lift it all the way to Togo’s feet.'),
    objective: tx('保护苗圃。第 3 波会有两处新塔位，第 5 波小心巨人从洞口绕行。', 'Guard the nursery. Two pads rise on wave 3. Giants take the cave shortcut on wave 5.'),
    after: tx('托戈在叶船里放了枚橡果。井边传来一阵欢呼，接着又漂来十几只船。', 'Togo puts an acorn in the little boat. A cheer comes up the well, followed by a dozen more boats.'),
    template: 16, pads: 13, rise: 3, cave: 5, towers: ['archer', 'elves', 'binding', 'elemental', 'ratnest'], gold: 1080, lives: 9, bossHp: 1.15,
    waves: [
      [march('rat', 52), march('wolf', 26)],
      [march('spider', 20), march('shaman', 6), march('orc', 14)],
      [march('thornRider'), march('boarrider', 14), march('wolf', 18)],
      [march('troll', 8), march('drummer', 5), march('bat', 25)],
      [march('mosshulk', 5, 1), march('spider', 24), march('barkShaman')],
      [march('canopyBrood'), march('mosshulk', 6, 1), march('spider', 22, 0, 4), march('shaman', 5, 1)],
    ],
  },
  {
    id: 'scale-forge', kind: 'trial', unlock: 72, difficulty: 'expert',
    title: tx('试甲之日', 'Trial by Dragonfire'),
    story: tx('布隆把最后一片龙鳞钉在试甲架上。第一声锤响惊醒了山谷里所有的幼龙。', 'Brom nails the last scale to the test frame. One hammer blow wakes every hatchling in the valley.'),
    objective: tx('只能建重弩塔、雷电塔和火箭塔。逐波击落龙群，守住最后 1 点生命。', 'Ballistas, lightning and rockets only. Bring down the dragons without losing your one life.'),
    after: tx('试甲架成了一堆焦炭。布隆吹掉龙鳞上的烟灰，往鳞片背面贴了一张「合格」。', 'The test frame is charcoal. Brom blows the soot off the scales and sticks a “Passed” label on the back.'),
    template: 6, pads: 10, towers: ['ballista', 'lightning', 'rocket'], gold: 1120, lives: 1, bossHp: 1.4,
    waves: [
      [march('bat', 36), march('gargoyle', 10)],
      [march('drakeling'), march('wyvern', 10), march('crow', 40)],
      [march('drakeling', 2), march('gargoyle', 12), march('bat', 36, 0, 4)],
      [march('wyrmLord'), march('wyvern', 14)],
      [march('drakeling', 3), march('gargoyle', 16), march('crow', 46)],
      [march('wyrmLord', 2), march('drakeling', 2, 0, 3), march('wyvern', 14)],
      [march('boneDragon'), march('wyrmLord', 1, 0, 4), march('bat', 44, 0, 6)],
    ],
  },
  {
    id: 'undelivered', kind: 'side', unlock: 74, difficulty: 'normal',
    title: tx('查无此人', 'Return to Sender'),
    story: tx('邮局柜台下压着一袋退信。瑟琳翻开名册，一个个读下去。每念一个名字，街上就亮起一盏灯。', 'A sack of returned letters lies under the counter. Serin reads the names aloud. With each one, another house lights up.'),
    objective: tx('守住两条邮路。第 3 波起有空降兵，优先清除能不断召兵的敌人。', 'Hold both mail routes against drops from wave 3. Stop the summoners before they raise an army.'),
    after: tx('弯耳在最后一封信背面划掉「查无此人」，工工整整写上「本人签收」。', 'On the last envelope Crookear crosses out “Return to sender” and prints “Delivered in person.”'),
    template: 12, pads: 14, neutral: 1, towers: ['archer', 'cannon', 'lightning', 'fire', 'necro', 'outriders'], gold: 1260, lives: 10, bossHp: .85,
    waves: [
      [march('skeleton', 20), march('wraith', 12, 1)],
      [march('summoner', 3, 1), march('terracotta', 40), march('gremlin', 36, 1)],
      [march('shadeImp'), march('skeleton', 24, 1), drop('grunt', 16, 1)],
      [march('summoner', 4), drop('skeleton', 14), march('bloodlord', 5, 1)],
      [march('doomDrummer', 1, 1), march('knight', 9), march('gargoyle', 8, 1), drop('skeleton', 14, 1)],
      [march('voidOgre'), march('shadeImp', 1, 1), march('summoner', 4, 1), drop('grunt', 18)],
    ],
  },
  {
    id: 'ferry-bell', kind: 'trial', unlock: 80, difficulty: 'expert',
    title: tx('船钟的七次回响', 'Seven Peals'),
    story: tx('新船钟试响。玛拉让孩子们闭上眼睛，听艾琳讲起七场旧仗。每敲一下，旧敌就从回声里走来。', 'At the bell test, Mara tells the children to close their eyes. Aileen recounts seven battles. Each peal calls old foes from the echoes.'),
    objective: tx('七波首领战，只有 1 点生命。守住三路，最后再战魔王的回声。', 'Survive seven boss waves on three roads with a single life. Face the Demon King’s echo last.'),
    after: tx('第七声钟响过，孩子们睁开眼。渡船已经靠岸了。「再讲一遍！」最先喊出来的是弯耳。', 'After the seventh peal the children open their eyes. The ferry has docked. “Tell it again!” Crookear is first to ask.'),
    template: 13, pads: 16, towers: ['archer', 'mage', 'barracks', 'binding', 'ballista', 'rocket', 'lightning'], gold: 1760, lives: 1, bossHp: .75,
    waves: [
      [march('hogBoss'), march('grainThief', 1, 1), march('grunt', 20, 2)],
      [march('frostShaman'), march('icefang', 1, 2), march('wolf', 26, 1)],
      [march('duneBeetle', 1, 1), march('redsandColossus'), march('terracotta', 36, 2)],
      [march('firstMate'), march('stormWyrm', 1, 2), march('stormParrot', 1, 1), march('crow', 32)],
      [march('slagTroll'), march('anvilHurler', 1, 1), march('lavaWyrm', 1, 2), march('emberling', 20, 1)],
      [march('archLich', 1, 2), march('runeGolem', 1, 1), march('grimoireImp'), march('wraith', 12)],
      [march('demonKing'), march('hellhound', 1, 1), march('lairWarlock', 1, 2), march('skeleton', 20, 0, 4)],
    ],
  },
]

// Counterattacks on the routes that one hero could previously cover unaided. The first pack draws a spell.
// A delayed second column or a different lane gives tower placement and saved cooldowns a job.
const reserves: Record<string, Record<number, SpawnGroup[]>> = {
  'apple-cart': {
    2: [march('rat', 20, 0, 7)], 3: [march('wolf', 10, 0, 12)],
    4: [march('rat', 34, 0, 7), march('wolf', 22, 0, 15)],
  },
  'sand-tithe': {
    2: [march('wolf', 20, 0, 8)], 3: [march('terracotta', 48, 0, 8), march('knight', 6)],
    5: [march('scarab', 54, 0, 6), march('boarrider', 9, 0, 14)],
    6: [march('terracotta', 64, 0, 10), march('boarrider', 12, 0, 16)],
  },
  'wax-seal': {
    2: [march('crow', 56, 2, 8)], 3: [march('wolf', 18, 0, 4)],
    5: [march('legionary', 48, 1, 8), march('boarrider', 8, 0, 12)],
  },
  'hearth-watch': {
    2: [march('wolf', 20, 0, 12)], 3: [march('boarrider', 10, 0, 10)],
    4: [march('crow', 48, 0, 6), march('gargoyle', 21, 0, 8)], 5: [march('wolf', 40, 0, 12), march('boarrider', 16, 0, 18)],
  },
  'oil-barges': { 2: [march('crow', 24, 0, 8)], 4: [march('crow', 48, 0, 7)], 5: [march('bat', 30, 0, 12)] },
  'clay-stamps': {
    2: [march('mudling', 10, 0, 6), march('emberling', 10, 1, 6), march('crow', 48, 1, 8)],
    4: [march('gremlin', 44, 1, 5)], 5: [march('gremlin', 64, 0, 6), march('emberling', 16, 1, 12)],
  },
  'ash-vigil': {
    2: [march('wyvern', 8, 0, 9)], 3: [march('crow', 60, 0, 9)],
    4: [march('gremlin', 58, 0, 10)], 5: [march('gargoyle', 16, 0, 12)],
    6: [march('crow', 74, 0, 8), march('wyvern', 20, 0, 16)],
  },
  'quiet-roots': { 3: [march('spider', 20, 0, 8)], 5: [march('gremlin', 72, 1, 9), march('spider', 25, 0, 12)] },
  'mirror-lesson': {
    3: [march('gremlin', 36, 0, 9), march('gremlin', 36, 1, 9)],
    5: [march('wraith', 12, 0, 9), march('wraith', 12, 1, 9)],
    7: [march('wolf', 34, 0, 12), march('wolf', 34, 1, 12)],
  },
  'seed-bank': {
    3: [march('wolf', 40, 0, 12)], 5: [march('rat', 64, 1, 8), march('spider', 20, 0, 6)],
    6: [march('wolf', 40, 1, 12), march('spider', 24, 0, 14)],
  },
  undelivered: {
    3: [march('wraith', 18, 1, 10)], 4: [march('gargoyle', 24, 1, 8)],
    6: [march('terracotta', 52, 0, 6), march('wraith', 22, 1, 12)],
  },
  'ferry-bell': {
    2: [march('wolf', 24, 2, 9), march('crow', 36, 2, 8)], 3: [march('terracotta', 60, 0, 9)],
    4: [march('crow', 54, 2, 9)], 5: [march('gremlin', 64, 1, 9)],
    6: [march('wraith', 24, 2, 8)], 7: [march('skeleton', 34, 1, 8), march('wraith', 24, 2, 12)],
  },
}

// Keep the old chapter-based scene intact when replaying an existing battle.
const questLandmarks: Record<string, [string, string]> = {
  'apple-cart': ['appletree', 'cart'], 'owl-post': ['belltower', 'lamp'],
  'echo-bell': ['belltower', 'snowpine'], 'sand-tithe': ['stall', 'camel'],
  'wax-seal': ['townhouse', 'cart'], 'reed-sluice': ['watermill', 'reeds'],
  'hearth-watch': ['house', 'campfire'], 'tide-pools': ['lighthouse', 'coral'],
  'oil-barges': ['shipwreck', 'cart'], 'mine-shift': ['lift', 'crystal'],
  'clay-stamps': ['forge', 'logs'], 'ash-vigil': ['shrine', 'lavarock'],
  'quiet-roots': ['eldertree', 'mushroom'], 'mirror-lesson': ['bigcrystal', 'pillar'],
  'paper-cranes': ['shrine', 'maple'], 'four-moorings': ['lighthouse', 'flag'],
  'seed-bank': ['bigoak', 'mushroom'], 'scale-forge': ['forge', 'eggs'],
  'undelivered': ['ruin', 'signpost'], 'ferry-bell': ['belltower', 'spiritlamp'],
}

// These trials had different opening purses on the old roads.
const oldRoadGold: Partial<Record<string,number>> = { 'mine-shift':940, 'ferry-bell':1600 }

function oldQuestScenery(q: Quest, duels: boolean) {
  const n = q.unlock
  const scenery = chapterScenery(n)
  if (duels && questLandmarks[q.id]) {
    const { site } = scenery
    const [model, prop] = questLandmarks[q.id]
    scenery.site = { ...site, key: q.id, story: q.story, plan(k) {
      const marker = k.landmark(model, { center: true, scale: 1.2 })
      k.around(marker, [[prop, 3]], { r0: 2, r1: 4 })
      site.plan(k)
    } }
  }
  return { ...scenery, seed: 3817 + n * 5783 }
}

/** The quests were won by the hero, who did two thirds of all the damage. With `veterans` he rests longer between two skills, so there is
 * more gold for towers from the start ... */
const LOAN = 1.25
/** ... and as they have no workshop and only a few sorts to choose from, the enemies have less health where that is not enough:
 * so much for every point there was. scripts/tune-hero-towers-curve.mjs measures this. */
export const EASE: Record<string, number> = {
  'apple-cart': 1,
  'owl-post': 0.95,
  'echo-bell': 1,
  'sand-tithe': 0.44,
  'wax-seal': 0.37,
  'reed-sluice': 0.6,
  'hearth-watch': 0.9,
  'tide-pools': 0.66,
  'oil-barges': 0.97,
  'mine-shift': 0.78,
  'clay-stamps': 0.47,
  'ash-vigil': 0.77,
  'quiet-roots': 1,
  'mirror-lesson': 1,
  'paper-cranes': 0.6,
  'four-moorings': 0.75,
  'seed-bank': 1,
  'scale-forge': 0.63,
  'undelivered': 0.84,
  'ferry-bell': 0.48,
}
export function questLevel(q: Quest, legacy = false, currentRules = !legacy, tactics = currentRules, duels = tactics, expedition = duels, reinforced = expedition, paced = reinforced, veterans = paced): LevelDef {
  const n = q.unlock
  const scenery = expedition ? questScenery(q.id, q.story) : oldQuestScenery(q, duels)
  const map = buildMap({
    level: n, template: q.template, routes: duels ? EXPEDITIONS[q.id] : undefined, mirrorX: n % 3 === 1, mirrorZ: n % 5 < 2,
    pads: q.pads, neutral: q.neutral, ruins: q.ruins, caves: q.cave ? 1 : 0, detours: q.detour ? 1 : 0,
    sink: q.sink ? 2 : 0, raise: q.rise ? 2 : 0, ...scenery,
  })
  const events: MapEvent[] = []
  if (q.cave) events.push({ kind: 'cave', wave: q.cave, cave: 0 })
  if (q.detour) {
    const { rise, collapse } = map.detours[0]
    events.push({ kind: 'quake', wave: q.detour, detour: 0, rise, collapse })
  }
  if (q.rise) events.push({ kind: 'rise', wave: q.rise, pads: map.raise })
  if (q.sink) events.push({ kind: 'collapse', wave: q.sink, pads: map.sink })
  const waves = q.waves.map((base, i) => {
    const backup = !legacy && reserves[q.id]?.[i + 1]
    const groups = backup ? [...base, ...backup] : [...base]
    const bosses = groups.filter(g => ENEMIES[g.kind].boss)
    const boss = bosses.map(g => ENEMIES[g.kind].boss).sort().at(-1)
    return { groups, boss, elite: bosses.length > 1 || bosses[0]?.count > 1 }
  })
  if (reinforced) reinforceBattle(waves, n, 'quest')
  if (paced) paceWaves(waves, n, false)
  const tune = DIFFICULTIES[q.difficulty]
  return {
    ...(legacy && { legacy: true }),
    ...(!currentRules && { antiSplash: false }), tactics, duels,
    questId: q.id, reinforced, paced, ...(expedition && { questMap: 2 as const }), ...(veterans && { veterans }),
    number: n, region: chapterIndex(n), difficulty: q.difficulty,
    title: q.title, story: q.story, tip: q.objective,
    map, waves, events, towers: q.towers, lives: q.lives,
    gold: veterans ? Math.round(q.gold * LOAN / 10) * 10 : !currentRules && q.id === 'owl-post' ? 320 : !duels ? oldRoadGold[q.id] ?? q.gold :
      !reinforced && q.id === 'mine-shift' ? 980 : q.gold,
    hpMul: hpMultiplier(n) * tune.hp * (veterans ? EASE[q.id] ?? 1 : 1), bossHpMul: q.bossHp, dmgMul: tune.dmg, crowd: 1,
    bountyMul: (q.bounty ?? 1) * (1 + .02 * (n - 1)), repairCost: 80 + n * 2,
    cameos: [], airdrops: waves.some(w => w.groups.some(g => g.drop)),
  }
}
