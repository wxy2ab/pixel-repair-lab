// The 55 battles: five lessons, then ten for every race, each of them with a story of its own.
// `LEVEL_TUNE` is written by scripts/tune-star-claw.mjs.
import { DOCTRINES, type Doctrine } from './commander'
import { raceById, upgradeCost } from './content'
import { SITE_COST } from './sites'
import { t, type BattleConfig, type BuildDef, type Feature, type RaceId, type SideSetup, type SiteKind, type SkyId, type Text } from './types'

export type Grade = 'lesson' | 'easy' | 'medium' | 'hard' | 'expert'
export const LEVEL_COUNT = 55, LESSONS = 5, CAMPAIGN = 10
export const GRADES: Record<Grade, Text> = { lesson: t('教学', 'Lesson'), easy: t('简单', 'Easy'), medium: t('中等', 'Medium'), hard: t('困难', 'Hard'), expert: t('超难', 'Expert') }
export interface LevelSpec {
  n: number
  race: RaceId; foe: RaceId
  grade: Grade
  /** 1-based position inside its own campaign. */
  index: number
  name: Text; story: Text
  /** How the journey of a race ends, told once its last battle is won. */
  end?: Text
  config: BattleConfig
  wit: number; doctrine: Doctrine
  /** Winning within this many seconds earns the third star. */
  par: number
  seed: number
}
/** Share of its own core a side needs to keep for the second star. */
export const WHOLE = .7

/** What each race wants, in the order of the campaigns. */
export const TALES: readonly { race: RaceId; name: Text }[] = [
  { race: 'human', name: t('归航', 'The way home') }, { race: 'swarm', name: t('迁徙', 'A new nest') }, { race: 'radiant', name: t('点灯', 'Relighting the lamps') },
  { race: 'dark', name: t('回收', 'The last order') }, { race: 'meteor', name: t('回家', 'Back to the sky') },
]
const STAIRS: Record<RaceId, string> = { human: 'EEEEMMMHHX', swarm: 'EEEMMMHHHX', radiant: 'EEEMMMHHHX', dark: 'EEMMMHHHXX', meteor: 'EEMMMHHHXX' }
const LETTER: Record<string, Grade> = { E: 'easy', M: 'medium', H: 'hard', X: 'expert' }
/** What opens up on both sides with the first five battles of a campaign, by kind, so whoever knows one race knows them all. */
const OPENS: readonly (readonly Feature[])[] = [['infantry', 'veterans', 'vehicles', 'rapid', 'arms', 'armour', 'supply', 'strike', 'drop'], ['wings', 'missile', 'frenzy'], ['giants', 'beam', 'siege', 'mend'], ['fleet'], ['doom']]

type Ready = NonNullable<SideSetup['ready']>[number]
/** A kind of building and how many levels it has: `rapid 2`. A star in front marks one that only fights for places. */
const standing = (list: string): Ready[] => list.split(' ').filter(Boolean).map(word => { const [, star, role, level] = /^(\*?)([a-z]+)(\d?)$/.exec(word)!; return { role: role as BuildDef['role'], level: Number(level) || 1, ...star ? { special: true as const } : {} } })
const holding = (list: string) => list.split(' ').filter(Boolean).map(word => { const [, kind, level] = /^([a-z]+)(\d?)$/.exec(word)!; return { kind: kind as SiteKind, level: Number(level) || 1 } })

interface Row {
  zh: string; en: string; tale: readonly [zh: string, en: string]; end?: readonly [zh: string, en: string]
  /** Map and layout: `rift 4`. */
  map: string; foe: RaceId; style: string; sky?: SkyId
  /** What the opponent owns when the battle opens, and what the player does. */
  ready?: string; holds?: string; mine?: string; own?: string
  /** Both start with a grown base and a full purse. */
  grand?: true
}
const ROWS: Record<RaceId, readonly Row[]> = {
  human: [
    { zh: '家乡信标', en: 'A Beacon from Home', map: 'rift 4', foe: 'swarm', style: 'flood', tale: ['迷航三年，舰队终于收到一束家乡的信标。虫群也听见了。', 'Three years adrift, the fleet hears a beacon from home at last. So does the swarm.'] },
    { zh: '沙海加油', en: 'Fuel in the Dunes', map: 'dune 4', foe: 'meteor', style: 'even', sky: 'rich', tale: ['油箱见底，月牙盆地遍地晶矿。流星族说，这里是他们坠落的地方。', 'The tanks are dry and the basin glitters with crystals. The meteor folk say this is where they fell.'] },
    { zh: '无人空港', en: 'The Empty Port', map: 'port 12', foe: 'dark', style: 'guns', ready: 'rapid', tale: ['老空港还亮着灯，却只剩机器在搬货。它们把整支舰队也登记成了货物。', 'The lights still burn in the old port, but only machines work here. They have booked the whole fleet in as cargo.'] },
    { zh: '极光迫降', en: 'Down on the Ice', map: 'ice 10', foe: 'radiant', style: 'reach', tale: ['护航舰迫降冰原，光辉族要我们熄灯离开。可引擎还没修好。', 'An escort ship is down on the ice. The radiant want our lights out and us gone, but the engines are still cold.'] },
    { zh: '菌丝低语', en: 'Whispering Threads', map: 'grove 6', foe: 'swarm', style: 'sky', ready: 'wings', tale: ['林子里每一步都踩着菌丝，虫群听得一清二楚。先响起来的是翅膀声。', 'Every step in this grove lands on threads, and the swarm listens at the other end. Wings are the first thing we hear.'] },
    { zh: '陨石走廊', en: 'The Rock Corridor', map: 'reef 10', foe: 'meteor', style: 'steel', sky: 'belt', ready: 'vehicles', tale: ['最短的航线要穿过陨石带。那里的居民管石头叫亲戚。', 'The shortest way home runs through a meteor belt. The people there call the rocks family.'] },
    { zh: '千年夜班', en: 'The Thousand-Year Shift', map: 'port 9', foe: 'dark', style: 'reach', sky: 'relics', ready: 'siege', holds: 'wrecks2', tale: ['船坞里停着一艘没造完的方舟。暗族守了它一千年，没人告诉它们可以下班。', 'An unfinished ark lies in the dock. The dark machines have guarded it for a thousand years, and nobody told them the shift is over.'] },
    { zh: '友军误会', en: 'Friendly Fire', map: 'ice 16', foe: 'human', style: 'even', sky: 'cargo', ready: 'infantry2 vehicles', holds: 'arsenal', tale: ['先遣队以为我们早就阵亡，把识别码当成了陷阱。先打赢，再解释。', 'Our own vanguard thinks we are long dead and takes the codes for a trap. Win first, explain later.'] },
    { zh: '黄沙围城', en: 'Siege in the Dust', map: 'dune 16', foe: 'radiant', style: 'guns', sky: 'dust', ready: 'rapid2 rapid beam missile', tale: ['光辉族在盆地里立起一圈光塔。等星尘暴遮住它们的眼睛，就往前冲。', 'The radiant have ringed the basin with towers of light. Charge when the dust covers their eyes.'] },
    { zh: '星门决战', en: 'The Star Gate', map: 'rift 23', foe: 'swarm', style: 'even', grand: true, ready: 'infantry2 veterans2', holds: 'gate', tale: ['星门就在对面，家就在门后。虫群也想过去，双方押上了全部家底。', 'The gate stands on the far side, and home lies behind it. The swarm wants through as well, and both sides stake all they have.'],
      end: ['星门亮起，舰队一艘接一艘穿了过去。三年了，终于到家。', 'The gate lights up and ship after ship slips through. After three years, the fleet is home.'] },
  ],
  swarm: [
    { zh: '暮星离巢', en: 'Leaving the Dying Star', map: 'reef 4', foe: 'human', style: 'even', sky: 'nova', tale: ['母星红得像伤口，撑不了几分钟了。人类的船队却堵在出口。', 'The home star glows like a wound and has minutes left. A human fleet blocks the way out.'] },
    { zh: '萤林借宿', en: 'Lodging in the Grove', map: 'grove 2', foe: 'meteor', style: 'sky', tale: ['菇林又暖又湿，正好产卵。流星族在树冠上飞来飞去，不肯让地方。', 'The grove is warm and damp, perfect for eggs. The meteor folk up in the canopy will not make room.'] },
    { zh: '饿着赶路', en: 'Marching Hungry', map: 'dune 2', foe: 'dark', style: 'steel', sky: 'lean', ready: 'rapid', tale: ['这片沙地什么都不长，补给船也不来。能啃的只有对面那些铁疙瘩。', 'Nothing grows in these dunes and no freighter comes. The only food is that heap of iron over there.'] },
    { zh: '冰上孵化', en: 'Hatching on Ice', map: 'ice 2', foe: 'radiant', style: 'guns', ready: 'rapid2 rapid', tale: ['卵冻得裂开了缝。光辉族的灯塔看上去倒是很暖和。', 'The eggs crack in the cold. The lighthouse of the radiant looks nice and warm.'] },
    { zh: '一谷两巢', en: 'One Canyon, Two Hives', map: 'rift 15', foe: 'swarm', style: 'flood', ready: 'infantry2 infantry', holds: 'salvage', tale: ['峡谷里已经住着另一窝虫群。这里的食物，只够养活一窝。', 'Another hive already lives in the canyon, and there is only food for one.'] },
    { zh: '空港开饭', en: 'Dinner at the Port', map: 'port 6', foe: 'human', style: 'reach', sky: 'cargo', ready: 'missile infantry', tale: ['补给船隔一会儿就往空港扔箱子。人类管这叫后勤，我们管这叫开饭。', 'Freighters keep dropping crates on the port. Humans call it logistics, we call it dinner.'] },
    { zh: '林中铁骨', en: 'Iron in the Woods', map: 'grove 17', foe: 'dark', style: 'steel', sky: 'relics', ready: 'vehicles2 giants', holds: 'wrecks', tale: ['树根缠着旧日的机械，被我们的脚步吵醒了。暗族说，醒来的都归它们。', 'Roots hold machines of old, and our steps have woken them. The dark ones claim whatever wakes.'] },
    { zh: '逆流而上', en: 'Against the Stream', map: 'reef 14', foe: 'meteor', style: 'reach', sky: 'belt', ready: 'wings2 infantry2', tale: ['陨石从头顶往下掉，流星族从地上往天上飞。我们得从中间穿过去。', 'Stones fall down, meteor folk fly up, and we have to get through in between.'] },
    { zh: '雷暴冰原', en: 'Thunder on the Ice', map: 'ice 15', foe: 'human', style: 'sky', sky: 'ion', ready: 'wings2 wings missile2', tale: ['人类的舰队占了天空，闪电也想要天空。让它们先吵，我们从地上走。', 'The human fleet holds the sky, and the lightning wants it too. Let those two argue while we walk.'] },
    { zh: '新的母星', en: 'A New Home', map: 'rift 10', foe: 'radiant', style: 'even', sky: 'flare', grand: true, ready: 'rapid2 beam2', holds: 'ore2', tale: ['年轻的恒星，温热的土地，正适合安家。光辉族守着它，像守着自己的心脏。', 'A young sun and warm soil, just right for a nest. The radiant guard it like their own heart.'],
      end: ['第一批卵在温热的土里裂开了。这一次，谁也不用再搬家。', 'The first eggs crack open in the warm soil. This time nobody has to move on.'] },
  ],
  radiant: [
    { zh: '冰下余烬', en: 'Embers under the Ice', map: 'ice 22', foe: 'dark', style: 'even', tale: ['第一座灯塔埋在冰里，灯芯还温着。暗族正打算把它拆走。', 'The first lighthouse lies under the ice, its wick still warm. The dark machines are about to take it apart.'] },
    { zh: '借来的火', en: 'Borrowed Fire', map: 'rift 6', foe: 'meteor', style: 'flood', sky: 'flare', tale: ['这颗恒星每分钟喷一次火。流星族想借它飞回天上，我们想借它点灯。', 'This sun spits fire once a minute. The meteor folk want it to fly home, we want it to light a lamp.'] },
    { zh: '林中无光', en: 'No Light in the Grove', map: 'grove 11', foe: 'swarm', style: 'flood', ready: 'infantry', tale: ['荧菇以为自己就是灯。虫群喜欢它们，因为它们不刺眼。', 'The glowcaps think they are lamps. The swarm likes them, for they do not hurt the eyes.'] },
    { zh: '空港熄灯', en: 'Lights out at the Port', map: 'port 14', foe: 'human', style: 'guns', ready: 'rapid2 missile', tale: ['人类把灯塔改成航标，还架起炮台看着它。得请他们搬走。', 'Humans turned the lighthouse into a landing light and put guns around it. They will have to move.'] },
    { zh: '两盏孤灯', en: 'Two Lone Lamps', map: 'reef 16', foe: 'radiant', style: 'reach', holds: 'ore', own: 'ore', tale: ['另一群守灯人也在找同一盏灯。他们说，我们才是影子。', 'Other keepers are looking for the same lamp. They say that we are the shadows.'] },
    { zh: '沙里淘光', en: 'Light in the Sand', map: 'dune 18', foe: 'swarm', style: 'steel', sky: 'dust', ready: 'vehicles giants', tale: ['星尘一阵阵盖过灯塔。虫群走路不用眼睛，它们等的就是这个。', 'Dust keeps covering the tower. The swarm does not need eyes to walk, this is what it waits for.'] },
    { zh: '云上灯火', en: 'A Lamp above the Clouds', map: 'ice 8', foe: 'meteor', style: 'sky', sky: 'ion', ready: 'wings2 wings', holds: 'well', tale: ['这盏灯悬在雷云上面。流星族绕着它飞了几百年，以为那就是家。', 'This lamp hangs above the thunderclouds. The meteor folk have circled it for centuries, sure that it was home.'] },
    { zh: '旧日看守', en: 'Wardens of Old', map: 'port 21', foe: 'dark', style: 'guns', sky: 'relics', ready: 'beam2 siege rapid2', holds: 'aegis', tale: ['空港的机械一台接一台醒来，把点亮的灯一盏接一盏关掉。', 'One by one the machines of the port wake up, and one by one they switch our lamps off.'] },
    { zh: '万家灯火', en: 'A Thousand Windows', map: 'grove 18', foe: 'human', style: 'reach', sky: 'cargo', ready: 'infantry2 vehicles2 *infantry2', holds: 'pulsar', tale: ['人类的补给船整夜来往，每扇舷窗都亮着。他们不需要灯塔，可黑夜需要。', 'Human freighters come and go all night, every window lit. They need no lighthouse, but the night does.'] },
    { zh: '最初的灯', en: 'The Very First Lamp', map: 'rift 2', foe: 'dark', style: 'even', sky: 'nova', grand: true, ready: 'vehicles2 beam2', holds: 'nano', tale: ['第一盏灯，就是这颗快要熄灭的恒星。暗族接到的命令，是把它也收回去。', 'The very first lamp is this dying star. The dark machines have orders to collect it too.'],
      end: ['快要熄灭的恒星重新亮了起来。从今晚起，整片星海都看得见路。', 'The dying star burns bright once more. From tonight on, everyone out there can see the way.'] },
  ],
  dark: [
    { zh: '指令重启', en: 'Reboot', map: 'port 18', foe: 'human', style: 'even', tale: ['休眠一千年后，指令又亮了：收回一切。第一件，就是脚下这座空港。', 'After a thousand years asleep the order lights up again: recover everything. First item: the port under our feet.'] },
    { zh: '库存清点', en: 'Taking Stock', map: 'dune 8', foe: 'meteor', style: 'reach', sky: 'rich', tale: ['清单第二项：晶矿，四百万吨。流星族正拿它们当床睡。', 'Item two: crystal, four million tons. The meteor folk are using it for beds.'] },
    { zh: '有机污染', en: 'Organic Residue', map: 'reef 0', foe: 'swarm', style: 'flood', ready: 'infantry2 infantry', tale: ['群岛上的设备长满了虫巢。清单里没有「活物」这一栏。', 'The equipment on the islands is overgrown with nests. The list has no column for living things.'] },
    { zh: '强光故障', en: 'Glare Fault', map: 'rift 17', foe: 'radiant', style: 'guns', sky: 'flare', ready: 'rapid2 beam', tale: ['光线超出额定值。光辉族说，那叫黎明。', 'Light levels exceed the rated maximum. The radiant call it dawn.'] },
    { zh: '编号重复', en: 'Duplicate Numbers', map: 'ice 12', foe: 'dark', style: 'steel', ready: 'vehicles2 vehicles', holds: 'ore', own: 'ore', tale: ['冰原上有另一支回收队，编号和我们一模一样。两份清单，只能留一份。', 'Another recovery unit works on the ice with the very same numbers. Two lists, and only one may stay.'] },
    { zh: '空中资产', en: 'Airborne Assets', map: 'grove 20', foe: 'meteor', style: 'sky', sky: 'ion', ready: 'wings2 wings2', holds: 'drones', tale: ['流星族不肯落地登记。闪电倒是愿意帮忙。', 'The meteor folk refuse to land and be registered. The lightning is glad to help.'] },
    { zh: '预算削减', en: 'Budget Cuts', map: 'dune 15', foe: 'human', style: 'steel', sky: 'lean', ready: 'vehicles2 giants missile', tale: ['航道断了，零件要省着用。好在人类把重炮车送上了门。', 'No freighters, so parts are short. Luckily the humans deliver theirs on wheels.'] },
    { zh: '旧部归队', en: 'Old Hands', map: 'port 22', foe: 'swarm', style: 'flood', sky: 'relics', ready: 'infantry2 veterans2 infantry2', holds: 'aegis2', tale: ['空港底下睡着我们的旧同事，虫群正在上面筑巢。叫醒它们，点名。', 'Old colleagues sleep beneath the port and the swarm is nesting on top. Wake them up and call the roll.'] },
    { zh: '灯塔拆除', en: 'Dismantling the Lighthouse', map: 'reef 22', foe: 'radiant', style: 'reach', ready: 'rapid2 beam2 *veterans2', holds: 'ore2 nano', tale: ['群岛中央的灯塔登记在册，编号零零一。守灯人说，它不是东西，是约定。', 'The lighthouse on the islands is on the list, number 001. Its keepers say it is not a thing but a promise.'] },
    { zh: '最后一行', en: 'The Last Line', map: 'ice 18', foe: 'human', style: 'even', grand: true, ready: 'infantry2 vehicles2 missile2', holds: 'aegis', tale: ['清单只剩最后一行：下令的人。冰原对面的人类，长得和档案里一模一样。', 'One line is left on the list: whoever gave the order. The humans across the ice look exactly like the picture in the file.'],
      end: ['下令的人看完清单，说：可以下班了。这是一千年来的第一条新指令。', 'Whoever gave the order reads the list and says: the shift is over. It is the first new order in a thousand years.'] },
  ],
  meteor: [
    { zh: '坠落之后', en: 'After the Fall', map: 'rift 8', foe: 'dark', style: 'even', tale: ['我们本来是一颗彗星，撞上这条峡谷才碎成了人。暗族正在给碎片编号。', 'We used to be one comet, until this canyon broke us into people. The dark machines are numbering the pieces.'] },
    { zh: '虫窝里的星', en: 'Stars in the Nest', map: 'reef 18', foe: 'swarm', style: 'flood', tale: ['有几块碎片掉进了晶簇群岛，虫群当成蛋孵了三天。', 'Some pieces fell among the crystal islands. The swarm has been hatching them for three days.'] },
    { zh: '石头来信', en: 'Letters of Stone', map: 'ice 6', foe: 'human', style: 'guns', sky: 'belt', ready: 'rapid2', tale: ['陨石一颗接一颗砸下来，是天上的亲戚在报平安。人类只觉得吵。', 'Stone after stone comes down: our kin up there send word. The humans only hear the noise.'] },
    { zh: '向灯许愿', en: 'Wishing on a Lamp', map: 'grove 12', foe: 'radiant', style: 'reach', ready: 'rapid', holds: 'ore', tale: ['光辉族说，看见流星要许愿。他们许的愿，是让我们别再掉下来。', 'One makes a wish on a shooting star, say the radiant. Theirs is that we stop falling.'] },
    { zh: '彗星两半', en: 'Two Halves of a Comet', map: 'dune 6', foe: 'meteor', style: 'even', sky: 'dust', ready: 'infantry2 vehicles', tale: ['尘暴那头站着彗星的另一半。它也想回天上，也觉得自己才是头。', 'The other half of the comet stands beyond the dust. It wants to go home too, and it also thinks it is the head.'] },
    { zh: '空港起飞', en: 'A Slot for Take-off', map: 'port 3', foe: 'dark', style: 'steel', sky: 'cargo', ready: 'vehicles2 giants', holds: 'gate', tale: ['空港有一条够长的跑道。暗族说，没有编号不准起飞。', 'The port has a runway long enough for us. No number, no take-off, say the dark machines.'] },
    { zh: '萤火认亲', en: 'Cousins in the Dark', map: 'grove 8', foe: 'swarm', style: 'flood', ready: 'infantry2 infantry2 veterans2', holds: 'nano', tale: ['林子里到处是小光点。喊了半天没人答应，原来是虫群的眼睛。', 'Little lights all over the grove. We called for a long time before we saw that they were the eyes of the swarm.'] },
    { zh: '逆雷而上', en: 'Up through the Thunder', map: 'rift 19', foe: 'human', style: 'sky', sky: 'ion', ready: 'wings2 wings2 missile2', holds: 'drones', tale: ['最后一层云里全是闪电，人类的战机在云下等着我们掉下来。', 'The last layer of clouds is full of lightning, and human fighters wait below for whoever falls.'] },
    { zh: '太阳弹弓', en: 'The Sun’s Sling', map: 'ice 20', foe: 'radiant', style: 'guns', sky: 'flare', ready: 'beam2 rapid2 missile2', holds: 'ore2', tale: ['借恒星喷火的那一下，就能甩出去。光辉族守着发射的位置，寸步不让。', 'One flare of this sun could sling us out. The radiant stand on the launching spot and will not move an inch.'] },
    { zh: '再成彗星', en: 'A Comet Again', map: 'dune 20', foe: 'dark', style: 'even', sky: 'belt', grand: true, ready: 'vehicles2 wings2 beam2', holds: 'gate2', tale: ['碎片都到齐了，只差暗族手里的最后一块。天上的亲戚已经扔下石头来接人。', 'All the pieces are here but one, and the dark machines hold it. Our kin above are already dropping stones to fetch us.'],
      end: ['最后一块合上了。地上的人抬起头，看见一颗彗星拖着长长的尾巴往上飞。', 'The last piece clicks into place. Down below, people look up and see a comet climbing with a long, bright tail.'] },
  ],
}

/** Income of the opponent, and the par in seconds. */
const LEVEL_TUNE: Record<number, readonly [eco: number, par: number]> = {
// tune:begin
  6: [0.77, 240], 7: [1.05, 410], 8: [0.81, 260], 9: [0.74, 250], 10: [0.99, 300], 11: [1.09, 420], 12: [1.36, 310], 13: [1.05, 340], 14: [1.07, 440], 15: [0.79, 290],
  16: [0.86, 370], 17: [0.71, 350], 18: [0.53, 360], 19: [0.96, 300], 20: [0.94, 540], 21: [0.95, 540], 22: [1.01, 390], 23: [1.21, 260], 24: [1.14, 350], 25: [0.9, 540],
  26: [0.73, 210], 27: [0.72, 230], 28: [0.84, 240], 29: [0.93, 460], 30: [0.9, 310], 31: [1.26, 540], 32: [1.06, 380], 33: [1.08, 430], 34: [0.98, 540], 35: [0.88, 260],
  36: [0.71, 240], 37: [1.03, 380], 38: [0.79, 310], 39: [1, 410], 40: [1.02, 490], 41: [1.18, 540], 42: [1.02, 500], 43: [0.97, 540], 44: [1.11, 310], 45: [1.05, 510],
  46: [0.8, 240], 47: [0.9, 240], 48: [0.92, 410], 49: [0.94, 500], 50: [1.01, 540], 51: [1.83, 220], 52: [0.87, 390], 53: [1.09, 540], 54: [1.21, 340], 55: [0.97, 540],
// tune:end
}

interface Lesson { zh: string; en: string; tale: readonly [zh: string, en: string]; map: string; foe: RaceId; par: number; open: readonly Feature[]; mine: Partial<SideSetup>; rival: Partial<SideSetup> }
const LESSON_ROWS: readonly Lesson[] = [
  { zh: '第一座兵营', en: 'The First Camp', map: 'dune 8', foe: 'swarm', par: 180, tale: ['造兵营、升级，看大军自己开火。', 'Build camps, upgrade them and watch the army fire by itself.'],
    open: ['infantry', 'veterans'], mine: { gold: 260, eco: 1.15 }, rival: { gold: 60, eco: .26, ready: standing('infantry') } },
  { zh: '抢下晶矿', en: 'Taking the Vein', map: 'rift 0', foe: 'swarm', par: 240, tale: ['大军只管往前打。资源点要你点名，兵才会去抢。', 'The army only marches on. It takes your word to send troops for a place.'],
    open: ['infantry', 'veterans', 'vehicles'], mine: { gold: 320, eco: 1.1, ready: standing('infantry') }, rival: { gold: 60, eco: .32, ready: standing('infantry') } },
  { zh: '核心与炮塔', en: 'Core and Towers', map: 'reef 14', foe: 'swarm', par: 270, tale: ['核心升级，圈子变大，好东西才造得出来。研发让全军一起变强。', 'A better core means more room and better buildings. Research makes the whole army stronger.'],
    open: ['infantry', 'veterans', 'vehicles', 'wings', 'rapid', 'missile', 'arms', 'armour'], mine: { gold: 460, eco: 1.2, ready: standing('infantry veterans') }, rival: { gold: 100, eco: .4, ready: standing('infantry wings') } },
  { zh: '专职争夺队', en: 'The Raiding Party', map: 'ice 6', foe: 'swarm', par: 300, tale: ['让一部分兵营专门去抢资源点。占下来的地方，修结实，派兵守。', 'Let some camps do nothing but take places. Fortify what you hold and garrison it.'],
    open: ['infantry', 'veterans', 'vehicles', 'wings', 'rapid', 'missile', 'arms', 'armour', 'supply'], mine: { gold: 420, eco: 1.2, core: 2, ready: standing('infantry2 infantry veterans') }, rival: { gold: 120, eco: .42, ready: standing('infantry veterans') } },
  { zh: '运筹帷幄', en: 'The Grand Plan', map: 'grove 6', foe: 'swarm', par: 330, tale: ['战术会自己充能，绝境时还有最后一招。忙不过来就交给 AI。', 'Tactics charge by themselves, and there is one last trick for the brink of defeat. Too much at once? Let the AI help.'],
    open: ['infantry', 'veterans', 'vehicles', 'wings', 'giants', 'rapid', 'missile', 'beam', 'arms', 'armour', 'supply', 'strike', 'drop', 'frenzy', 'mend', 'resort'], mine: { gold: 520, eco: 1.25, core: 3, ready: standing('infantry2 veterans2 rapid') }, rival: { gold: 200, eco: .5, core: 2, ready: standing('infantry2 veterans infantry') } },
]
const EVERYTHING = OPENS.flat()

/** Purses of the player and the opponent. */
const GOLD: Record<Exclude<Grade, 'lesson'>, readonly [mine: number, theirs: number]> = { easy: [380, 220], medium: [340, 300], hard: [330, 330], expert: [330, 360] }
const GRAND = { core: 3, gold: 1500 } as const
const WIT: Record<Grade, number> = { lesson: .1, easy: .28, medium: .55, hard: .85, expert: 1 }
const STEADY = DOCTRINES[0]
const spotOf = (text: string) => { const [map, layout] = text.split(' '); return { map, layout: Number(layout) } }
const wordsOf = ({ zh, en, tale }: { zh: string; en: string; tale: readonly [string, string] }) => ({ name: t(zh, en), story: t(...tale) })
/** What a side's head start would cost. */
function worth(race: RaceId, { ready = [], holds = [] }: Pick<SideSetup, 'ready' | 'holds'>) {
  const { builds } = raceById.get(race)!, dues = (n: number, price: (level: number) => number) => Array.from({ length: n - 1 }, (_, k) => price(k + 1)).reduce((a, b) => a + b, 0)
  return ready.reduce((sum, { role, level = 1 }) => { const def = builds.find(b => b.role === role)!; return sum + def.cost + dues(level, l => upgradeCost(def, l)) }, 0) + holds.reduce((sum, { level = 1 }) => sum + 120 + dues(level, l => SITE_COST[l - 1]), 0)
}

export function getLevel(n: number): LevelSpec {
  if (!Number.isInteger(n) || n < 1 || n > LEVEL_COUNT) throw RangeError('No level ' + n)
  if (n <= LESSONS) {
    const row = LESSON_ROWS[n - 1]
    return { n, race: 'human', foe: row.foe, grade: 'lesson', index: n, ...wordsOf(row), wit: WIT.lesson, doctrine: STEADY, par: row.par, seed: n * 101,
      config: { ...spotOf(row.map), calm: true, closed: [...EVERYTHING, 'resort' as const].filter(o => !row.open.includes(o)), sides: [{ race: 'human', gold: 300, eco: 1, ...row.mine }, { race: row.foe, gold: 100, eco: .3, ...row.rival }] } }
  }
  const k = (n - LESSONS - 1) % CAMPAIGN, { race } = TALES[Math.floor((n - LESSONS - 1) / CAMPAIGN)], row = ROWS[race][k], grade = LETTER[STAIRS[race][k]] as Exclude<Grade, 'lesson'>
  const [eco, par] = LEVEL_TUNE[n] ?? [grade === 'easy' ? .6 : 1, 420]
  const rival = { ready: standing(row.ready ?? ''), holds: holding(row.holds ?? '') }, player = { ready: standing(row.mine ?? ''), holds: holding(row.own ?? '') }
  // Whoever faces a standing base starts with the crystals to answer it.
  const ahead = worth(row.foe, rival) - worth(race, player), [mine, theirs] = GOLD[grade], purse = row.grand ? GRAND.gold : mine
  return { n, race, foe: row.foe, grade, index: k + 1, ...wordsOf(row), end: row.end && t(...row.end), wit: WIT[grade], doctrine: DOCTRINES.find(d => d.id === row.style)!, par, seed: n * 101,
    config: { ...spotOf(row.map), sky: row.sky, closed: OPENS.slice(k + 1).flat(), sides: [
      { race, gold: purse + Math.max(0, Math.round(ahead * .085) * 10), eco: 1, core: row.grand && GRAND.core, ...player },
      { race: row.foe, gold: row.grand ? GRAND.gold : ahead ? 200 : theirs, eco, core: row.grand && GRAND.core, ...rival }] } }
}
/** What the player gets to know with this level: nothing after the first five of a campaign. */
export function newcomers({ race, grade, index, config }: LevelSpec): BuildDef[] {
  const { builds } = raceById.get(race)!, before = grade === 'lesson' ? LESSON_ROWS.slice(0, index - 1).flatMap(row => row.open) : OPENS.slice(0, index - 1).flat()
  return builds.filter(b => !config.closed?.includes(b.role) && !before.includes(b.role))
}
