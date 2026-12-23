import type { Biome } from '../../src/web/minigames/horde-rush/maps'
import type { Text } from '../../src/web/minigames/horde-rush/types'
import { dispatches } from './dispatches'
import { catalog } from './catalog'

export interface Chapter {
  id: number
  biome: Biome
  title: Text
  intro: Text
  ending: Text
  boss: Text
}
export interface Mission {
  catalogId: string
  id: number
  chapter: number
  side: boolean
  title: Text
  intro: Text
  victory: Text
  hint: Text
  reward?: Text
  boss?: Text
  requires: number[]
  seed: number
}
const t = (zh: string, en: string): Text => ({ zh, en })
export const chapters: Chapter[] = [
  {
    id: 1, biome: 'meadow', title: t('双桥夜渡', 'Night at Twin Bridges'), boss: t('断桥者·槌牙', 'Maulfang the Breaker'),
    intro: t('洪钟响了三声，双桥镇北岸升起求救的烽火。你接过守核人的旗，桥上还有一百八十七户人家。', 'Three bells. A distress beacon rises over the north bank. You take the Keeper’s banner. There are still 187 families on the bridges.'),
    ending: t('一百八十七户，全员到齐。可车队还没起行，谷口就传来第二声号角。有人比你更早知道下一站。', 'All 187 families are safe. The wagons have yet to leave when horns answer from the valley. Someone knows your next stop.'),
  },
  {
    id: 2, biome: 'valley', title: t('回声峡谷', 'Valley of Echoes'), boss: t('守听者·玄岩', 'Basalt the Listener'),
    intro: t('哨长岚在旧地图上钉下三枚图钉。每一枚都是昨夜亮过的烽塔，每一枚都正被围攻。', 'Scout Lan pins three spots on your map. Every tower that lit up last night is now under siege.'),
    ending: t('求救的明火下，黑玻璃悄悄向荒漠发出另一个信号。岚掀开底座，里面刻着王城烽火署的印。', 'Beneath each open flame, black glass sends a second signal into the desert. Lan lifts the base. The royal beacon office stamped it.'),
  },
  {
    id: 3, biome: 'desert', title: t('沙海盲灯', 'Blind Lights'), boss: t('巡日翼王·赤翎', 'Redquill the Sunhunter'),
    intro: t('天亮前，所有烽火都熄了。追兵停在沙丘上，求救的村民也找不到车队。你得找出是谁动过灯。', 'Before dawn every fire goes dark. The pursuit stalls on the dunes, but the villages cannot find you either. Who changed the beacons?'),
    ending: t('熔印里的命令来自十年前。王城用暗光召回迷途士兵，魔焰君王却把它教给了兽群。那道旧命令仍在生效。', 'The seal carries a decade-old order. The capital once used hidden light to rally lost soldiers. The Flame King taught his horde to follow it. The order still holds.'),
  },
  {
    id: 4, biome: 'snow', title: t('雪岭换旗', 'Signals in Snow'), boss: t('攻城督军·沉钟', 'Knell the Besieger'),
    intro: t('岚把两片黑玻璃对在风雪里。山下的追兵齐齐转身。只要有一座空城，就能让他们一路追到天亮。', 'Lan aligns two panes of black glass in the snow. The entire host below turns. An empty city could keep them chasing light until dawn.'),
    ending: t('最后一辆车出了雪关。岚把王城钥匙塞进你手心。城里的人已经撤空，只剩一座会向万军发令的烽塔。', 'The last wagon clears the pass. Lan presses the capital’s key into your palm. Its streets are empty. One tower still commands an army.'),
  },
  {
    id: 5, biome: 'volcano', title: t('空城长明', 'Light the Empty City'), boss: t('魔焰君王·烬冕', 'Cindercrown the Flame King'),
    intro: t('真正的车队沿地下水道撤向海湾。你和守军把魔法核心推上空城最高处。今夜，由我们告诉敌人该往哪儿去。', 'The convoy takes the aqueduct to the bay. You wheel the core to the highest point in the empty capital. Tonight you choose where the horde goes.'),
    ending: t('天亮时，双桥镇的孩子把一面缝着一百八十七盏小灯的旗挂上城头。往后，烽塔只向人们报平安。', 'At dawn the children of Twin Bridges raise a flag sewn with 187 lamps. From now on the beacons carry news of safe arrivals.'),
  },
]
const banners = [
  t('桥匠公会旗','Bridgemakers’ Guild'), t('白绒旗','White Fleece'), t('麦穗旗','Golden Wheat'), t('风轮旗','Pinwheel'),
  t('山雀旗','Mountain Finch'), t('双桨旗','Crossed Oars'), t('茶花旗','Camellia'), t('水弦旗','River Strings'),
  t('水囊旗','Waterskin'), t('北辰旗','North Star'), t('卷轴旗','Lost Scroll'), t('飞羽旗','Quill'),
  t('冰鳞旗','Ice Scales'), t('雪邮旗','Snow Post'), t('药草旗','Healing Leaves'), t('银角旗','Silver Horn'),
  t('火砧旗','Forge'), t('帷幕旗','Curtain Call'), t('铜钥旗','Brass Key'), t('长桌旗','Long Table'),
]
export const missions: Mission[] = catalog.map(({ scenario, seed, title, id: catalogId }, i) => {
  const side = i >= 30, chapter = 1 + Math.floor(side ? (i - 30) / 4 : i / 6)
  const previous = side ? 6 * (chapter - 1) + [1, 2, 4, 5][(i - 30) % 4] : i
  const [intro, victory, hint] = dispatches[i]
  return {
    id: scenario, catalogId, chapter, side, title, intro, victory, hint,
    requires: previous ? [previous] : [], seed,
    ...(side ? { reward: banners[i - 30] } : (i + 1) % 6 === 0 ? { boss: chapters[chapter - 1].boss } : {}),
  }
})
export function mission(id: number): Mission {
  const row = missions[id - 1]
  if (!row) throw new RangeError('Unknown campaign mission ' + id)
  return row
}
