// The 55 battles: five lessons, then 25 for the blue legion and 25 for the red city.
// LEVEL_TUNE supplies the enemy economy and time target per mission.
import { AIDS, buildById, BUILDS, upgradeCost } from './content'
import type { Doctrine } from './commander'
import type { BattleConfig, Prebuilt, Side, SideSetup, Text, TwistId } from './types'

export type Band = 'lesson' | 'easy' | 'medium' | 'hard' | 'expert'
export const LEVEL_COUNT = 55, LESSONS = 5, CAMPAIGN = 25
export interface LevelSpec {
  n: number
  side: Side
  band: Band
  /** 1-based position inside its own campaign. */
  index: number
  name: Text
  story: Text
  config: BattleConfig
  wit: number
  doctrine: Doctrine
  /** Winning within this many seconds earns a star. */
  par: number
  seed: number
}
export const BANDS: Record<Band, Text> = {
  lesson: { zh: '教学', en: 'Lesson' }, easy: { zh: '简单', en: 'Easy' }, medium: { zh: '中等', en: 'Medium' },
  hard: { zh: '困难', en: 'Hard' }, expert: { zh: '超难', en: 'Expert' },
}
export const TWISTS: Record<TwistId, { name: Text; tip: Text }> = {
  gale: { name: { zh: '罡风', en: 'Gale' }, tip: { zh: '远程兵射程 −25%，龙巢出击变慢', en: 'Ranged troops lose 25% reach, dragons attack less often' } },
  frost: { name: { zh: '严寒', en: 'Deep frost' }, tip: { zh: '建筑磨损快一半，地面部队走得慢', en: 'Buildings wear 50% faster and ground troops march slower' } },
  harvest: { name: { zh: '丰年', en: 'Harvest' }, tip: { zh: '双方核心产出 +40%', en: 'Both cores earn 40% more' } },
  famine: { name: { zh: '荒年', en: 'Famine' }, tip: { zh: '核心产出 −30%，击败奖励 +80%', en: 'Cores earn 30% less, bounties pay 80% more' } },
  bloodmoon: { name: { zh: '血月', en: 'Blood moon' }, tip: { zh: '每分钟最后 15 秒，双方出兵大幅加快', en: 'Camps on both sides surge in the last 15 seconds of every minute' } },
  starfall: { name: { zh: '陨星', en: 'Starfall' }, tip: { zh: '每 14 秒有陨石砸进中部战场', en: 'A meteor hits the middle of the field every 14 seconds' } },
  breach: { name: { zh: '残垣', en: 'Broken wall' }, tip: { zh: '城墙缺了一段，其余只剩六成耐久', en: 'One wall section is gone and the rest stand at 60%' } },
}

interface Row {
  zh: string; en: string; tale: readonly [zh: string, en: string]
  map: string; mirror?: boolean; twist?: TwistId
  /** What the opponent likes to build. */
  taste: Doctrine
  /** Building sites for the player and the opponent. */
  slots?: readonly [number, number]
  /** Standing when the battle opens, on the opponent's side. */
  ready?: readonly Prebuilt[]
}

const BLUE_ROWS: readonly Row[] = [
  { zh: '晨雾拔营', en: 'Breaking camp', tale: ['飞龙军团在晨雾里拔营，第一座赤城就在草原尽头。', 'The Flying Dragon Legion breaks camp at dawn. The first crimson city lies across the meadow.'], map: 'meadow', taste: { wardens: 1.4 } },
  { zh: '双桥先锋', en: 'Vanguard of two bridges', tale: ['河上只有两座桥，先占住一座，另一座也别放空。', 'Two bridges cross the river. Take one, but do not forget the other.'], map: 'bridges', taste: { gunners: 1.3 } },
  { zh: '风过石门', en: 'Wind through Stonegate', tale: ['山口窄得只容一队并行，火弩手正等在另一头。', 'The pass is narrow and crossbows wait on the far side.'], map: 'pass', taste: { gunners: 1.6, flames: 1.3 } },
  { zh: '枫林急行', en: 'Maple march', tale: ['山路拐了两个大弯，行军越久，前线越缺人。', 'The road bends twice. Every extra step keeps troops from the front.'], map: 'maple', taste: { bombers: 1.5 } },
  { zh: '绕过镜湖', en: 'Around Mirror Lake', tale: ['湖面结了薄冰，大军只能沿岸绕行，寒风正啃着营帐。', 'The ice is thin, so the army goes around while the cold gnaws at the camps.'], map: 'lake', twist: 'frost', taste: { boars: 1.4 } },
  { zh: '截断商道', en: 'Cutting the trade road', tale: ['今年商道丰收，谁先掐住绿洲，谁就有花不完的龙晶。', 'A rich year on the trade road. Whoever holds the oasis never runs short.'], map: 'oasis', twist: 'harvest', taste: { boars: 1.4, court: 1.4 } },
  { zh: '三路并进', en: 'Three columns', tale: ['三座城门同时打开，敌人赌你守不住其中一条路。', 'Three gates open at once, betting that you leave one road bare.'], map: 'fork', taste: { wardens: 1.3, drakes: 1.3 } },
  { zh: '雾沼夜渡', en: 'Night on the marsh', tale: ['栈道下全是爆弹小鬼的笑声，别让步兵挤成一团。', 'Bomb imps giggle beneath the boardwalks. Do not bunch your infantry.'], map: 'marsh', taste: { bombers: 2 } },
  { zh: '裂谷火线', en: 'Rift of fire', tale: ['火山灰里不断有陨石落下，桥头是最危险的地方。', 'Meteors fall through the ash and the bridgeheads are the worst place to stand.'], map: 'lava', twist: 'starfall', taste: { drakes: 1.6 } },
  { zh: '残墙缺口', en: 'The gap in the wall', tale: ['上一场大战留下的缺口还没补，趁他们砌墙之前冲进去。', 'The last battle left a gap. Pour through before they lay new stone.'], map: 'pass', mirror: true, twist: 'breach', taste: { wardens: 1.3, bureau: 1.6 } },
  { zh: '沧海横渡', en: 'Across the strait', tale: ['长桥两端刀枪林立，火蝠却从海面直扑你的后方。', 'The bridges bristle with steel while fire bats cross the open sea.'], map: 'isles', taste: { bats: 2, gunners: 1.2 } },
  { zh: '外城攻坚', en: 'Storming the outer city', tale: ['外墙后面全是焰喉炮台，先让破城车靠上去。', 'Flamethroat towers line the outer wall. Bring up the rams.'], map: 'double', taste: { flames: 2, wardens: 1.2 } },
  { zh: '龙骨罡风', en: 'Gale over the bones', tale: ['风从巨龙的肋骨间呼啸而过，箭射不远，龙也飞不稳。', 'Wind howls through the dragon ribs. Arrows fall short and dragons struggle.'], map: 'bones', twist: 'gale', taste: { boars: 1.6 } },
  { zh: '荒年之战', en: 'War in a lean year', tale: ['粮仓见底，打赢的一方才有饭吃。', 'The granaries are empty. Only the winning side eats.'], map: 'meadow', mirror: true, twist: 'famine', taste: { boars: 1.7, magmas: 1.3 } },
  { zh: '血月冲城', en: 'Charge under a red moon', tale: ['月亮变红的时候，两边的兵营都会疯狂起来。', 'When the moon turns red, the camps on both sides go wild.'], map: 'fork', mirror: true, twist: 'bloodmoon', taste: { drums: 1.8, wardens: 1.3 } },
  { zh: '铁盾方阵', en: 'Wall of shields', tale: ['鼓点一响，赤盾卫便一步一步压过桥来。', 'With every drumbeat the shield wall takes another step across the bridges.'], map: 'bridges', mirror: true, taste: { wardens: 1.9, drums: 1.9 }, ready: [{ build: 'wardens', level: 2 }, { build: 'drums' }] },
  { zh: '爆弹狂潮', en: 'Imp tide', tale: ['整片沼泽都在滴答作响，每一步都可能是最后一步。', 'The whole marsh is ticking.'], map: 'marsh', mirror: true, taste: { bombers: 2.4, magmas: 1.4 }, ready: [{ build: 'bombers', level: 2 }, { build: 'bombers' }] },
  { zh: '獠骑平原', en: 'Plain of tusks', tale: ['荒年里，獠骑把绿洲当成了狩猎场。', 'In a lean year the tusk riders treat the oasis as a hunting ground.'], map: 'oasis', mirror: true, twist: 'famine', taste: { boars: 2.4 }, ready: [{ build: 'boars', level: 2 }, { build: 'gunners' }] },
  { zh: '骨龙蔽日', en: 'Bone dragons overhead', tale: ['骨龙从墓中飞起，你的兵营会一座接一座停工。', 'Bone dragons rise from the crypts and your camps fall silent one by one.'], map: 'bones', mirror: true, taste: { bones: 2.4, meteors: 1.8 }, ready: [{ build: 'drakes' }, { build: 'bones' }, { build: 'gunners', level: 2 }] },
  { zh: '熔岩巨人之路', en: 'Road of the magma giants', tale: ['巨人踏过熔岩，倒下时还要拉上一整队人。', 'Giants wade through lava and take a whole company with them when they fall.'], map: 'lava', mirror: true, taste: { magmas: 2.6, bureau: 1.8 }, ready: [{ build: 'bureau' }, { build: 'wardens', level: 2 }, { build: 'gunners' }] },
  { zh: '极寒孤军', en: 'Alone in the frost', tale: ['补给线被大雪切断，你只有七块地可以落脚。', 'Snow has cut the supply line. You have only seven sites to build on.'], map: 'lake', mirror: true, twist: 'frost', slots: [7, 9], taste: { gunners: 1.6, boars: 1.4 }, ready: [{ build: 'wardens', level: 2 }, { build: 'gunners' }] },
  { zh: '陨星渡海', en: 'Crossing under falling stars', tale: ['流星砸进海峡，桥面上的人无处可躲。', 'Stars crash into the strait and there is nowhere to hide on the bridges.'], map: 'isles', mirror: true, twist: 'starfall', taste: { bats: 2, bones: 1.6 }, ready: [{ build: 'gunners' }, { build: 'bats' }, { build: 'wardens', level: 2 }] },
  { zh: '连环火网', en: 'Web of fire', tale: ['两道城墙之间没有一寸土不在炮口之下。', 'Between the two walls every step lies under a flame tower.'], map: 'double', mirror: true, taste: { flames: 2.2, drakes: 2 }, ready: [{ build: 'flames', level: 2 }, { build: 'flames', level: 2 }, { build: 'wardens', level: 2 }] },
  { zh: '血月枫谷', en: 'Blood moon in Maple Valley', tale: ['红叶、红月、红色的军旗，分不清哪一片在动。', 'Red leaves, red moon, red banners. It is hard to tell which of them moves.'], map: 'maple', mirror: true, twist: 'bloodmoon', taste: { drums: 1.7, magmas: 1.6, bombers: 1.4 }, ready: [{ build: 'wardens', level: 2 }, { build: 'bombers' }, { build: 'drakes' }] },
  { zh: '龙爪加冕', en: 'Crown of the Claw', tale: ['最后一座王城。炎帝就睡在龙庭里，别给他醒来的时间。', 'The last royal city. The Flame Emperor sleeps in his court. Give him no time to wake.'], map: 'double', taste: { emperors: 3, magmas: 1.6, pyre: 1.8 }, slots: [10, 10], ready: [{ build: 'pyre' }, { build: 'drakes', level: 2 }, { build: 'wardens', level: 2 }, { build: 'gunners', level: 2 }] },
]
const RED_ROWS: readonly Row[] = [
  { zh: '城门初警', en: 'First alarm at the gate', tale: ['守夜人看见草原上亮起一排蓝色火把。', 'The night watch counts a line of blue torches on the meadow.'], map: 'meadow', mirror: true, taste: { talons: 1.4 } },
  { zh: '河谷哨火', en: 'Signal fires in the valley', tale: ['两处哨火同时点燃，敌人正从两座桥上过来。', 'Two signal fires burn at once. The enemy is on both bridges.'], map: 'bridges', taste: { galers: 1.5 } },
  { zh: '山口伏兵', en: 'Ambush at the pass', tale: ['苍狼骑冲得很快，可山口只有这么宽。', 'Wolf riders are fast, but the pass is only so wide.'], map: 'pass', taste: { wolves: 1.7 } },
  { zh: '雪夜守湖', en: 'Snow night at the lake', tale: ['大雪压弯了旗杆，城墙上的火盆一刻也不能熄。', 'Snow bends the flagpoles. The braziers on the wall must not go out.'], map: 'lake', mirror: true, twist: 'frost', taste: { galers: 1.4 } },
  { zh: '商队归城', en: 'The caravan comes home', tale: ['满载龙晶的商队刚进城，追兵就到了城外的前哨。', 'The crystal caravan is barely inside when its pursuers reach the outpost.'], map: 'oasis', twist: 'harvest', taste: { wolves: 1.4, wyverns: 1.4 } },
  { zh: '枫谷烽烟', en: 'Smoke over Maple Valley', tale: ['破城车的木轮声从枫林后面传来，城门得有人守。', 'Wooden wheels creak behind the maples. Someone has to hold the gate.'], map: 'maple', taste: { rams: 2 } },
  { zh: '三门告急', en: 'Three gates calling', tale: ['三座城门都在敲钟，你的援军先去哪一边？', 'Bells ring at all three gates. Where do your reinforcements go first?'], map: 'fork', taste: { talons: 1.4, wolves: 1.3 } },
  { zh: '沼泽鼓声', en: 'Drums on the marsh', tale: ['潮汐祭司让倒下的人一次次站起来，要打就打透。', 'Tide priests keep raising the wounded. Hit hard enough to finish the job.'], map: 'marsh', taste: { tides: 1.9, talons: 1.3 } },
  { zh: '裂谷封桥', en: 'Closing the rift bridges', tale: ['守住三座窄桥，陨石会替你解决剩下的人。', 'Hold the three narrow bridges and let the meteors do the rest.'], map: 'lava', twist: 'starfall', taste: { wyverns: 1.7 } },
  { zh: '断墙死守', en: 'Holding the broken wall', tale: ['城墙缺了一段，今晚只能用盾牌去补。', 'A stretch of wall is gone. Tonight shields have to fill it.'], map: 'bridges', mirror: true, twist: 'breach', taste: { wolves: 1.6, smith: 1.5 } },
  { zh: '飞隼越海', en: 'Falcons over the sea', tale: ['长桥上安安静静，天上却黑压压一片。', 'The bridges are quiet, but the sky is dark with wings.'], map: 'isles', taste: { falcons: 2.1 } },
  { zh: '内城灯火', en: 'Lights of the inner city', tale: ['外城的灯一盏盏熄灭，内城的人都在看着你。', 'The lights of the outer city go out one by one and the inner city watches you.'], map: 'double', taste: { rams: 1.8, talons: 1.3 } },
  { zh: '罡风龙骨', en: 'Dragon bones in the gale', tale: ['大风天里火弩手射不远，让獠骑先上。', 'Crossbows fall short in the gale. Let the tusk riders go first.'], map: 'bones', twist: 'gale', taste: { wolves: 1.7, titans: 1.3 } },
  { zh: '荒年征粮', en: 'Requisition in a lean year', tale: ['城里只剩三天存粮，敌人的营地里却堆满了。', 'Three days of grain are left in the city, and the enemy camp is full of it.'], map: 'pass', mirror: true, twist: 'famine', taste: { wolves: 1.8, titans: 1.2 } },
  { zh: '血月狼群', en: 'Wolves of the blood moon', tale: ['月亮一红，狼嚎就从绿洲那边连成一片。', 'When the moon turns red, the howling joins into one voice across the oasis.'], map: 'oasis', mirror: true, twist: 'bloodmoon', taste: { wolves: 2.2, altar: 1.5 } },
  { zh: '千爪叩关', en: 'A thousand claws', tale: ['草原上看不见草，只看得见爪兵的头盔。', 'You cannot see the grass for the helmets.'], map: 'meadow', taste: { talons: 2.4, smith: 1.7 }, ready: [{ build: 'talons', level: 2 }, { build: 'talons', level: 2 }] },
  { zh: '霜龙寒夜', en: 'Night of the frost drake', tale: ['霜龙吐出的寒气让整条战线都慢了下来。', 'The frost drake breathes and the whole line slows to a crawl.'], map: 'lake', twist: 'frost', taste: { frosts: 2.4, galers: 1.6 }, ready: [{ build: 'galers', level: 2 }, { build: 'frosts' }] },
  { zh: '巨像行军', en: 'March of the colossi', tale: ['地面在抖。三条路上都有石像巨人走来。', 'The ground trembles. Stone colossi walk on all three roads.'], map: 'fork', mirror: true, taste: { titans: 2.6, guild: 1.9 }, ready: [{ build: 'guild' }, { build: 'talons', level: 2 }, { build: 'galers' }] },
  { zh: '黑龙毁营', en: 'Black dragons at the camps', tale: ['黑龙不理会士兵，它们只认得你的兵营。', 'Black dragons ignore your soldiers. They only want your camps.'], map: 'bones', mirror: true, taste: { blacks: 2.4, storms: 1.9 }, ready: [{ build: 'wyverns' }, { build: 'blacks' }, { build: 'talons', level: 2 }] },
  { zh: '破城车海', en: 'Sea of rams', tale: ['一辆破城车倒下，后面还有十辆。', 'For every ram that falls, ten more roll up behind it.'], map: 'double', mirror: true, taste: { rams: 2.6, tides: 1.5 }, ready: [{ build: 'rams', level: 2 }, { build: 'talons', level: 2 }] },
  { zh: '孤城七日', en: 'Seven days alone', tale: ['援兵说七天后到，而你只剩七块能盖房子的地。', 'Help is seven days away and you have seven sites left to build on.'], map: 'isles', mirror: true, slots: [7, 9], taste: { falcons: 1.7, wolves: 1.5 }, ready: [{ build: 'galers' }, { build: 'talons', level: 2 }] },
  { zh: '雷泽陨星', en: 'Thunder on the marsh', tale: ['雷霆巨弩从沼泽那头瞄着你的龙巢。', 'From across the marsh, thunder ballistas are aiming at your nests.'], map: 'marsh', mirror: true, twist: 'starfall', taste: { storms: 2.4, tides: 1.6 }, ready: [{ build: 'storms' }, { build: 'galers', level: 2 }, { build: 'talons', level: 2 }] },
  { zh: '断桥血战', en: 'Blood at the broken wall', tale: ['城墙塌了，桥还在，这一夜没有退路。', 'The wall has fallen, the bridges have not, and there is no way back tonight.'], map: 'lava', mirror: true, twist: 'breach', taste: { wolves: 1.9, titans: 1.6 }, ready: [{ build: 'wolves', level: 2 }, { build: 'talons', level: 2 }] },
  { zh: '风隼蔽空', en: 'A sky full of falcons', tale: ['城墙挡不住翅膀，火弩手，抬头。', 'Walls do not stop wings. Crossbows, look up.'], map: 'maple', mirror: true, taste: { falcons: 2.6, wyverns: 1.6 }, ready: [{ build: 'galers', level: 2 }, { build: 'falcons', level: 2 }, { build: 'wyverns' }] },
  { zh: '神龙降临', en: 'Descent of the sky loong', tale: ['苍穹神龙盘旋在王城上空，赤城三百年来第一次点亮了全部烽火。', 'The sky loong circles the royal city. For the first time in three centuries every beacon is lit.'], map: 'double', mirror: true, twist: 'bloodmoon', slots: [10, 10], taste: { loongs: 3, titans: 1.6, altar: 1.8 }, ready: [{ build: 'altar' }, { build: 'wyverns', level: 2 }, { build: 'talons', level: 2 }, { build: 'wolves', level: 2 }] },
]

/** Buildings each campaign hands out, by the level that first offers them. */
const UNLOCKS: readonly [readonly string[][], readonly string[][]] = [
  [['talons', 'galers', 'wyverns', 'smith'], ['wolves'], ['rams', 'guild'], ['tides', 'altar'], ['frosts', 'council'], ['falcons', 'blacks'], ['storms'], ['titans'], [], [], ['loongs']],
  [['wardens', 'gunners', 'flames', 'furnace'], ['bombers', 'drakes'], ['boars', 'bureau'], ['drums', 'pyre'], ['bones', 'court'], ['bats'], ['meteors'], ['magmas'], [], [], ['emperors']],
]
const AID_UNLOCKS: readonly [readonly string[][], readonly string[][]] = [
  [['wolfpack', 'airdrop'], ['overhaul'], ['blockade'], ['famine'], ['aegis'], ['statues'], [], ['skyfall']],
  [['tuskers', 'treasury'], ['masons'], ['sabotage'], ['raid'], ['bastion'], ['giants'], [], ['inferno']],
]
const upTo = (table: readonly string[][], index: number) => table.slice(0, index + 1).flat()
/** What a campaign level offers for the first time. */
export function newcomers(level: LevelSpec) {
  if (level.band === 'lesson') return { builds: [], aids: [] }
  return { builds: UNLOCKS[level.side][level.index - 1] ?? [], aids: AID_UNLOCKS[level.side][level.index - 1] ?? [] }
}
const bandOf = (index: number): Band => index <= 5 ? 'easy' : index <= 10 ? 'medium' : index <= 15 ? 'hard' : 'expert'

/** Opponent economy and par time per level, measured with the headless generals. */
// tune:begin
export const LEVEL_TUNE: Readonly<Record<number, readonly [eco: number, par: number]>> = {
  6: [0.55, 370],
  7: [0.77, 310],
  8: [0.66, 200],
  9: [0.51, 380],
  10: [0.95, 330],
  11: [1.07, 200],
  12: [0.81, 340],
  13: [0.85, 440],
  14: [0.88, 390],
  15: [0.91, 460],
  16: [1.03, 250],
  17: [0.78, 480],
  18: [0.81, 320],
  19: [0.85, 480],
  20: [1.05, 240],
  21: [1.21, 250],
  22: [0.9, 320],
  23: [0.73, 200],
  24: [0.97, 200],
  25: [1, 370],
  26: [1.15, 380],
  27: [1.16, 310],
  28: [1.02, 430],
  29: [0.73, 420],
  30: [0.66, 380],
  31: [0.44, 440],
  32: [0.58, 460],
  33: [0.59, 400],
  34: [0.61, 460],
  35: [0.5, 420],
  36: [1.18, 350],
  37: [0.97, 360],
  38: [0.92, 400],
  39: [0.84, 460],
  40: [0.89, 330],
  41: [0.98, 210],
  42: [1.07, 340],
  43: [0.87, 310],
  44: [1.23, 480],
  45: [0.66, 270],
  46: [1.51, 480],
  47: [1.13, 410],
  48: [1.05, 350],
  49: [1.05, 410],
  50: [1.68, 210],
  51: [1.44, 340],
  52: [1.33, 270],
  53: [1.14, 330],
  54: [0.85, 480],
  55: [1.01, 300],
}
// tune:end

const LESSON_ROWS: readonly (Omit<Row, 'taste'> & { side: Side; config: Omit<BattleConfig, 'map' | 'mirror' | 'twist'> })[] = [
  { zh: '双桥初战', en: 'Battle of Twin Bridges', side: 0, map: 'bridges', tale: ['学会建兵营，让兵海冲垮城门。', 'Build camps and let the tide break the gate.'],
    config: { sides: [
      { gold: 360, eco: 1.15, points: 3, slots: 7, builds: ['talons', 'galers', 'wolves', 'wyverns', 'rams'], aids: ['wolfpack', 'aegis'],
        prebuilt: [{ build: 'wyverns', slot: 2 }, { build: 'wolves', slot: 3 }] },
      { gold: 85, eco: .47, points: 0, slots: 5, builds: ['wardens','gunners','drakes'], aids: [], prebuilt: [{ build: 'wardens' }, { build: 'gunners' }, { build: 'drakes' }] }] } },
  { zh: '敲敲打打', en: 'Hammer time', side: 0, map: 'bridges', tale: ['建筑会磨损，磨光了就成废墟。学会手动和自动维修。', 'Buildings wear down to ruins. Learn to repair by hand and automatically.'],
    config: { sides: [
      { gold: 260, eco: 1.1, points: 0, slots: 5, core: 2, builds: ['talons', 'galers', 'wolves', 'rams'], aids: [], prebuilt: [{ build: 'talons' }, { build: 'galers' }] },
      { gold: 100, eco: .42, points: 0, slots: 4, builds: ['wardens', 'gunners'], aids: [], prebuilt: [{ build: 'wardens' }] }] } },
  { zh: '城墙后的龙', en: 'Dragons behind the wall', side: 1, map: 'pass', tale: ['换你守城。焰喉炮台守门，飞龙轰炸来敌。', 'Now you hold the city. Towers guard the gate, drakes bomb the attackers.'],
    config: { sides: [
      { gold: 80, eco: .3, points: 0, slots: 4, builds: ['talons', 'galers'], aids: [], prebuilt: [{ build: 'talons' }] },
      { gold: 420, eco: 1.1, points: 0, slots: 6, builds: ['wardens', 'gunners', 'flames', 'drakes'], aids: [] }] } },
  { zh: '拆了也有效', en: 'Learned for good', side: 1, map: 'bridges', mirror: true, tale: ['研发完成就永远有效，研发建筑可以拆掉腾地方。', 'Finished research lasts forever, so the hall can make room for something else.'],
    config: { sides: [
      { gold: 160, eco: .45, points: 0, slots: 5, builds: ['talons', 'galers', 'wolves', 'wyverns'], aids: [], prebuilt: [{ build: 'talons' }] },
      { gold: 520, eco: 1.25, points: 0, slots: 5, core: 2, builds: ['wardens', 'gunners', 'boars', 'flames', 'drakes', 'furnace', 'pyre'], aids: [], prebuilt: [{ build: 'wardens' }] }] } },
  { zh: '运筹帷幄', en: 'The grand plan', side: 0, map: 'meadow', mirror: true, tale: ['战略点数用一点少一点。升级核心，看准时机召唤援军。', 'Strategy points never come back. Raise the core and call for help at the right moment.'],
    config: { sides: [
      { gold: 420, eco: 1.2, points: 9, slots: 7, builds: ['talons', 'galers', 'wolves', 'rams', 'wyverns', 'smith', 'guild', 'altar', 'council'],
        aids: ['wolfpack', 'airdrop', 'aegis', 'blockade', 'famine', 'overhaul'] },
      { gold: 120, eco: .36, points: 2, slots: 4, builds: ['wardens', 'gunners', 'bombers'], aids: ['tuskers'], prebuilt: [{ build: 'wardens' }] }] } },
]

const GOLD: Record<Band, readonly [number, number]> = { lesson: [300, 200], easy: [380, 240], medium: [340, 300], hard: [330, 340], expert: [330, 380] }
const WIT: Record<Band, number> = { lesson: .12, easy: .3, medium: .6, hard: .85, expert: 1 }

export function getLevel(n: number): LevelSpec {
  if (!Number.isInteger(n) || n < 1 || n > LEVEL_COUNT) throw RangeError('No level ' + n)
  if (n <= LESSONS) {
    const row = LESSON_ROWS[n - 1]
    return { n, side: row.side, band: 'lesson', index: n, name: { zh: row.zh, en: row.en }, story: { zh: row.tale[0], en: row.tale[1] },
      config: { metresPerCell: 2, ...row.config, map: row.map, mirror: row.mirror, twist: row.twist }, wit: WIT.lesson, doctrine: {}, par: 420, seed: n * 101 }
  }
  const side: Side = n <= LESSONS + CAMPAIGN ? 0 : 1, index = n - LESSONS - side * CAMPAIGN, k = index - 1
  const row = (side ? RED_ROWS : BLUE_ROWS)[k], band = bandOf(index)
  const [eco, par] = LEVEL_TUNE[n] ?? [band === 'easy' ? .75 : 1, 420]
  const sites = band === 'easy' ? 5 + Math.floor(k / 2) : band === 'medium' ? 8 : band === 'hard' ? 9 : 10
  const [mine, theirs] = row.slots ?? [sites, Math.max(4, sites - (band === 'easy' ? 1 : 0))]
  // An opponent with standing camps keeps a small purse; the player starts with the crystals to answer them.
  const standing = (row.ready ?? []).reduce((sum, { build, level = 1 }) => {
    const def = buildById.get(build)!
    return sum + def.cost + Array.from({ length: level - 1 }, (_, l) => upgradeCost(def, l + 1)).reduce((a, b) => a + b, 0)
  }, 0)
  const player: SideSetup = { gold: GOLD[band][0] + Math.round(standing * .085) * 10, eco: 1, points: Math.min(10, 4 + k), slots: mine, builds: upTo(UNLOCKS[side], k), aids: upTo(AID_UNLOCKS[side], k) }
  const rival: SideSetup = { gold: standing ? 180 : GOLD[band][1], eco, points: Math.min(12, k + (band === 'expert' ? 0 : 1)), slots: theirs, builds: upTo(UNLOCKS[1 - side], k), aids: upTo(AID_UNLOCKS[1 - side], k),
    prebuilt: row.ready }
  return { n, side, band, index, name: { zh: row.zh, en: row.en }, story: { zh: row.tale[0], en: row.tale[1] },
    config: { metresPerCell: 2, map: row.map, mirror: row.mirror, twist: row.twist, sides: side ? [rival, player] : [player, rival] },
    wit: WIT[band], doctrine: row.taste, par, seed: n * 101 }
}

export interface FreeSetup { mass?: boolean | 3000; side: Side; map: string; mirror: boolean; twist: TwistId | 'none'; band: Exclude<Band, 'lesson'> }
const FREE_ECO = { easy: .7, medium: .9, hard: 1.08, expert: 1.3 } as const
/** A single battle on the player's own terms, with everything unlocked. */
export function freeBattle(setup: FreeSetup, seed: number, responsive=true): LevelSpec {
  const fieldReserves=setup.mass===3000 && responsive
  const { side, band } = setup, foe = (1 - side) as Side
  const full = (who: Side, eco: number, gold: number, points: number): SideSetup => ({ gold, eco, points, slots: 10,
    builds: BUILDS.filter(b => b.side === who).map(b => b.id), aids: AIDS.filter(a => a.side === who).map(a => a.id) })
  const mine = full(side, 1, 360, 10), theirs = full(foe, FREE_ECO[band], GOLD[band][1], band === 'easy' ? 4 : 10)
  // Medium grand battles use equal purses and income when switching armies.
  // Other difficulty settings still adjust the enemy, as in regular skirmishes.
  const even=fieldReserves && band==='medium'
  if(even){theirs.gold=mine.gold;theirs.eco=mine.eco}
  return { n: 0, side, band, index: 0, name: setup.mass===3000 ? {zh:'三千人决战',en:'Battle of 3,000'} : setup.mass ? {zh:'千人会战',en:'Mass battle'} : { zh: '自由对战', en: 'Free battle' }, story: { zh: '地图、天气和对手都由你定。', en: 'You choose the map, the weather and the opponent.' },
    config: { fieldReserves, metresPerCell: setup.mass===3000?2.5:2, map: setup.map, mirror: setup.mirror, twist: setup.twist === 'none' ? undefined : setup.twist, sides: side ? [theirs, mine] : [mine, theirs] },
    wit: even?1:WIT[band], doctrine: {}, par: 420, seed }
}
