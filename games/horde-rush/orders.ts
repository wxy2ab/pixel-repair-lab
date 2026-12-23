import type { Group } from '../../src/web/minigames/horde-rush/levels'
import { Rng } from '../../src/web/minigames/horde-rush/rng'
import type { FoeKind, Text } from '../../src/web/minigames/horde-rush/types'

type Block = [kind: FoeKind, count: number, delay: number, cover?: Group['cover']]
interface Order { name: Text; counter: Text; blocks: Block[] }
function order(zh: string, en: string, tip: string, counter: string, ...blocks: Block[]): Order {
  return { name: { zh, en }, counter: { zh: tip, en: counter }, blocks }
}

// A single order shares a gate. Faster rear ranks close the gap after the front draws fire.
const orders = [
  order('盾后飞斧', 'Axes behind shields', '用炮火打开盾阵，英雄避开飞斧。', 'Shell the shields and move your hero clear of the axes.',
    ['legion',16,0,'shields'], ['hurler',6,1.8]),
  order('石翼掩护', 'Wing screen', '沿飞行直线设箭塔，别让蝠群漏过。', 'Cover the direct flight path with arrows to catch the trailing bats.',
    ['gargoyle',4,0], ['bat',20,2]),
  order('鼓骑冲锋', 'Drum charge', '战鼓会加速骑兵，在路口铺减速。', 'Slow riders at the junction before they cross the drum aura.',
    ['drummer',1,0], ['rider',6,2], ['runner',16,2.7]),
  order('铁甲破墙', 'Iron sappers', '先炸开重甲前锋，再用火焰扫过后排。', 'Blast the armoured vanguard, then burn the rear rank.',
    ['brute',5,0], ['bomber',10,3]),
  order('咒阵连袭', 'Ward rush', '用圣光打碎护罩，留墙拦住狂战士。', 'Break the ward with holy light and wall off the berserkers.',
    ['acolyte',16,0,'ward'], ['berserker',5,1.6]),
  order('亡者前线', 'Grave march', '沿路集火亡灵法师，截断骷髅增援。', 'Focus the necromancer to stop new skeletons joining the column.',
    ['legion',10,0,'shields'], ['necromancer',1,1], ['grunt',12,1.8]),
  order('投石压阵', 'Siege line', '投石车会远砸建筑。前线塔位分开。', 'Spread forward towers to limit catapult splash.',
    ['brute',4,0], ['catapult',1,1.2]),
  order('两翼齐进', 'High and low', '地面塔拦截步兵，飞鹰守住空中。', 'Block the march on foot and launch eagles against the flyers.',
    ['grunt',20,0], ['bat',12,2.6]),
  order('双层护卫', 'Double guard', '盾阵之后还有护罩，圣光和炮塔交叠覆盖。', 'Wards follow shields. Overlap holy light with cannon fire.',
    ['legion',14,0,'shields'], ['acolyte',12,2,'ward'], ['hurler',3,3]),
  order('巨棒开道', 'Club rush', '食人魔会横扫。把兵营集结点往后放。', 'Keep troops back until the ogre finishes its sweep.',
    ['ogre',1,0], ['berserker',5,2], ['runner',14,3.8]),
  order('火药连环', 'Powder trail', '快兵身后紧跟火药桶，在墙外引爆。', 'Detonate the kegs behind the runners outside your walls.',
    ['runner',18,0], ['bomber',12,.9], ['rider',5,3]),
  order('鼓阵围攻', 'Marching drums', '用范围攻击清掉扰乱防线的战鼓手。', 'Clear the drummers in the pack with area attacks.',
    ['brute',4,0], ['drummer',2,1], ['hurler',6,1.8]),
]
const airRaid = order('飞艇轰炸', 'Bombing run', '把防空火力铺到兵营前，拦截低速飞艇。', 'Cover barracks with anti-air fire before the slow airship arrives.',
  ['airship',1,0], ['bat',12,2.2])
const breakthrough = order('铁甲炮列', 'Iron battery', '用炮火破盾，分散建筑应对投石。', 'Blast the shield screen and space out buildings against stones.',
  ['legion',12,0,'shields'], ['catapult',1,1], ['brute',6,1.8])
const pincer = order('龙骑夹攻', 'Drake pincer', '飞龙投弹与骑兵同时逼近，防空和拦截分工。', 'Split your defences between aerial firebombs and a cavalry rush.',
  ['drake',1,0], ['rider',5,.8])

export interface AttackOrder extends Order { gate: number; at: number }
export function planOrders(n: number, seed: number, gates: number, bossGate?: number): AttackOrder[] {
  if (n < 21) return []
  const count = n < 36 ? 1 : n < 61 ? 2 : n < 86 ? 3 : n < 111 ? 4 : 5
  const deck = orders.slice(0, n < 31 ? 8 : orders.length)
  const rng = new Rng(seed ^ Math.imul(1 + Math.floor((n - 21) / deck.length), 0x4e671))
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.int(0, i)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const lead = bossGate ?? (n + seed) % gates
  const spacing = bossGate !== undefined ? 4 : n % 5 === 4 ? 5.5 : 23 / Math.max(1, count - 1)
  return Array.from({ length: count }, (_, i) => {
    let row = deck[(n - 21 + i) % deck.length]
    if (i === count - 1) {
      if (n >= 91 && n % 5 === 1) row = pincer
      else if (n === 71 || n >= 72 && n % 5 === 2) row = breakthrough
      else if (n >= 51 && (n % 5 === 1 || n % 5 === 4)) row = airRaid
    }
    return { ...row, gate: (lead + i) % gates, at: 2 + i * spacing }
  })
}

export function dispatchOrders(groups: Group[], plans: AttackOrder[]) {
  for (const { gate, at, blocks } of plans) for (const [kind, count, delay, cover] of blocks) {
    groups.push({ kind, count, at: at + delay, files: Math.min(count, 6), gate, lane: 0, ...(cover && { cover }) })
  }
}
