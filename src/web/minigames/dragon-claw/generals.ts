import type { LevelSpec } from './levels'
import type { Side, Text } from './types'

export type Style = 'rush' | 'fort' | 'sky' | 'trade' | 'feint'
export interface General {
  id: string
  side: Side
  style: Style
  name: Text
  title: Text
  personality: Text
  opening: Text
  signal: Text
  counter: Text
}

const t = (zh: string, en: string): Text => ({ zh, en })
function general(side: Side, style: Style, name: Text, title: Text, personality: Text, opening: Text, signal: Text, counter: Text): General {
  return { id: (side ? 'red-' : 'blue-') + style, side, style, name, title, personality, opening, signal, counter }
}

export const GENERALS: readonly General[] = [
  general(0, 'rush', t('岚锋', 'Lan Feng'), t('破晓先锋', 'Daybreak rider'),
    t('枪缨系着半枚断箭。他宁愿折枪，也不让敌人站稳。', 'Half an arrow hangs from his lance. He would break the lance to deny a foothold.'),
    t('爪兵抢桥，苍狼骑撕开后排，延后研发。', 'Troopers claim the bridge and wolves run down archers. Research waits.'),
    t('骑兵受挫后，轮辙会通向城门。', 'If riders stall, look for ram tracks at the gate.'),
    t('散开盾卫接敌。趁攻城坊筹款，向另一条路增兵。', 'Spread wardens across the front. Reinforce a second road while he saves for rams.')),
  general(0, 'fort', t('砚山', 'Yan Shan'), t('石垒军匠', 'Mason of the hills'),
    t('随身带着测绳，沿途记下每座桥能承受的重量。', 'He carries a knotted cord and notes the load each bridge will bear.'),
    t('爪兵配风弩，先补营房，天工院扩编。', 'Troopers screen archers. Repairs and guild training come first.'),
    t('桥头稳住后，石像巨人随弩阵过河。', 'Once the crossing holds, colossi follow the archers.'),
    t('分路逼他分兵。骨龙停工或断粮可打乱重装计划。', 'Split his front. A bone drake or a raid can stall the heavy column.')),
  general(0, 'sky', t('风汐', 'Feng Xi'), t('驭风使', 'Wind caller'),
    t('幼时跟着候鸟过海。她总在军队出发前看三次风向。', 'She crossed the sea with the migrating birds. She checks the wind three times before every march.'),
    t('风弩掩护飞龙巢，再造风隼和黑龙。', 'Gale archers cover a wyvern nest, followed by falcons and black dragons.'),
    t('防空弩阵成形或龙巢失守，她就转投地面军。', 'A screen of crossbows or a fallen nest sends her back to ground troops.'),
    t('火弩拦风隼，陨星炮打龙巢。别为防空耗尽地面预备队。', 'Crossbows stop falcons and meteors hit nests. Keep ground reserves.')),
  general(0, 'trade', t('秋衡', 'Qiu Heng'), t('粮道总领', 'Keeper of stores'),
    t('她把空粮袋缝成地图，记得每一口井。', 'She stitches maps from empty sacks and knows every well.'),
    t('风弩牵制，先升核心，靠军略帐扩充收入。', 'Archers buy time for a core upgrade and council revenue.'),
    t('粮车凑齐便扩编，巨像工坊紧随其后。', 'Once stores fill, the guild expands ranks and prepares colossi.'),
    t('在她攒下一轮投资前抢桥，劫粮拖慢产能。', 'Seize the bridge before her next investment. Raid supplies to delay production.')),
  general(0, 'feint', t('隐舟', 'Yin Zhou'), t('潜渡使', 'The quiet crossing'),
    t('每次落笔都画两条航线，连舵手也只知道其中一条。', 'He draws two courses. Even his helmsman knows only one.'),
    t('用爪兵佯攻一路，祭坛蓄势，骑兵留待变线。', 'Troopers draw fire on one road while an altar and riders prepare the turn.'),
    t('看见主桥屯兵后，侧路会响起狼嚎。', 'When defenders mass at the main bridge, listen for wolves on the flank.'),
    t('两路保留弩手。封营拖住第二队，抢拆第一队的营地。', 'Keep archers on both roads. Delay reinforcements by sabotage and raze the first camps.')),
  general(1, 'rush', t('朱焰', 'Zhu Yan'), t('赤骑前锋', 'Scarlet vanguard'),
    t('她在城墙上长大，听到警钟便第一个冲出城门。', 'Raised on the walls, she is always first through the gate at the bell.'),
    t('赤盾卫前压，爆弹开路，獠骑补上。', 'Wardens press forward. Bomb imps clear a path for tusk riders.'),
    t('折损过多时，盾墙后会换上重骑。', 'When losses mount, heavy riders line up behind the shields.'),
    t('用远程兵分散接战。趁重骑集结时沿边路推进。', 'Spread out archers and push a side road while the riders muster.')),
  general(1, 'fort', t('石垒', 'Shi Lei'), t('城门总督', 'Warden of gates'),
    t('他曾在冬夜亲手砌好半座城门，认得每块门砖。', 'He rebuilt half a gate one winter night and still knows every brick.'),
    t('盾弩守门，焰喉炮台补火力，优先维修。', 'Shields, crossbows and short-range towers guard the gate. Repairs take priority.'),
    t('火网建成后，城防司会筹备巨人反攻。', 'After setting the fire line, his bureau prepares a giant counterattack.'),
    t('远射或破城车拆门。趁他维修，一路牵制，一路攻城。', 'Hit the gates from range or send rams. Split the siege while repairs drain his purse.')),
  general(1, 'sky', t('栖霞', 'Qi Xia'), t('焰翼统领', 'Ember wing'),
    t('她养大的第一只火蝠至今还在城头为她探路。', 'The first bat she raised still scouts the walls for her.'),
    t('火弩守后，赤焰飞龙驱散步兵，火蝠越河。', 'Crossbows cover drakes. Bats cross the river while fire scatters infantry.'),
    t('龙巢失守或风弩成排时，她会换上盾骑。', 'She turns to shields and tusks when nests fall or archers mass.'),
    t('风弩防蝠，雷弩压制龙巢。地面留兵挡住獠骑。', 'Archers down bats and ballistas target nests. Leave a ground screen for riders.')),
  general(1, 'trade', t('金穗', 'Jin Sui'), t('王城司库', 'Keeper of the mint'),
    t('年轻时押运过最后一车冬粮。他把全城的口粮算进每笔军费。', 'He once brought in the last winter wagon. Every order must leave bread for the city.'),
    t('靠火弩争取时间，先升核心，再靠内阁增税。', 'Crossbows buy time for early core upgrades and cabinet taxes.'),
    t('挡住狼骑车队后，他会用城防司和熔岩炉支援反攻。', 'After halting a mounted convoy he can fund a bureau and a magma furnace to counterattack.'),
    t('在巨人出营前断粮，或趁他追击车队时分路夺门。', 'Cut his income before giants march, or split your army and take another gate while he pursues the convoy.')),
  general(1, 'feint', t('夜炬', 'Ye Ju'), t('夜巡总旗', 'Night standard'),
    t('她让巡夜人隔垛举火，城外的人永远数不清守军。', 'She spaces torches along the walls so no one outside can count the watch.'),
    t('盾卫吸引火力，祭坛筹备，獠骑另寻渡口。', 'Shields draw fire, the altar prepares and riders seek another ford.'),
    t('一旦主路聚兵，侧门将放出突击队。', 'When troops mass on the main road, a column leaves by a side gate.'),
    t('不要全军追击。让风弩守桥，封营令延后骑兵出营。', 'Do not give chase with everyone. Guard the bridges with archers and blockade the stables.')),
]

/** The same commander returns at the end of each chapter. Individual battles also reflect the local garrison. */
export function generalFor(spec: LevelSpec & { general?: string }): General {
  const roster = GENERALS.filter(g => g.side !== spec.side)
  const explicit = roster.find(g => g.id === spec.general)
  if (explicit) return explicit
  if (spec.index && spec.index % 5 === 0) return roster[(spec.index / 5 - 1) % roster.length]
  const priority = Object.keys(spec.doctrine).sort((a, b) => spec.doctrine[b] - spec.doctrine[a])[0]
  if (['drakes', 'bats', 'bones', 'wyverns', 'falcons', 'blacks'].includes(priority)) return roster[2]
  if (['boars', 'wolves', 'bombers'].includes(priority)) return roster[0]
  if (['flames', 'gunners', 'galers', 'rams'].includes(priority)) return roster[1]
  return roster[Math.abs(spec.index - 1) % roster.length]
}
