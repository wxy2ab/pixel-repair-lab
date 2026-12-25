// War orders. Late in the campaign several hosts press the walls almost at once, and the castle beats its war drums: every
// sort of tower that stands on the field gathers its strength while it fights and lets it go in one blow when the player
// gives the word. One order for each sort, whoever stands in the best place carries it out, so ten towers of one sort
// hear one drum and ten different ones hear ten.
import type { Tower } from './engine'
import { tx, type Active, type Text, type TowerKind } from './types'

export interface WarOrder {
  name: Text
  /** What happens, for the button and the panel. */
  text: Text
  /** Seconds until its crews have gathered their strength again. */
  cd: number
  /** The blow itself, for a tower this mighty. */
  does?: (w: number) => Active[]
  /** For those who fight on the road: how long all soldiers of this sort fight twice as fast after getting up again, how many
   * dead rise, or how many rats run at once. */
  rally?: number
  raise?: number
  tide?: number
}
/** How hard a tower's blow lands, by what it has grown into: 1 for four bare storeys. */
export const mightOf = (t: Pick<Tower, 'level' | 'spec' | 'ranks'>) =>
  [.4, .6, .8, 1][t.level - 1] + (t.spec ? .2 : 0) + Object.values(t.ranks).reduce((n, r) => n + r, 0) * .05

export const WAR_ORDERS: Record<TowerKind, WarOrder> = {
  archer: { name: tx('万箭齐发', 'Arrow Storm'), text: tx('一大片箭雨落在敌人最密的地方，飞的也躲不掉。', 'Arrows darken the sky over the thickest crowd, flyers included.'), cd: 26,
    does: w => [{ kind: 'rain', cd: 0, dmg: 300 * w, type: 'physical', r: 3.2, air: true, fx: 'arrows' }] },
  barracks: { name: tx('全军压上', 'All In'), text: tx('倒下的士兵全部站起来，八秒内出手快一倍，并震退身边的敌人。', 'Fallen soldiers get up, strike twice as fast for eight seconds, and stagger those around them.'), cd: 30, rally: 8,
    does: w => [{ kind: 'nova', cd: 0, r: 2.8, dmg: 160 * w, type: 'physical', stun: 1.4, fx: 'slash' }] },
  mage: { name: tx('奥能齐射', 'Arcane Volley'), text: tx('六枚法球砸向血最厚的六个敌人。', 'Six orbs hit the six toughest enemies.'), cd: 26,
    does: w => [{ kind: 'multiStrike', cd: 0, count: 6, dmg: 620 * w, type: 'magic', fx: 'arcane' }] },
  cannon: { name: tx('震天雷', 'Thunderclap'), text: tx('一发巨弹炸开，圈里的敌人眩晕片刻。', 'One huge shell bursts and stuns everyone in the ring.'), cd: 28,
    does: w => [{ kind: 'rain', cd: 0, dmg: 520 * w, type: 'physical', r: 3.2, stun: 1.2, fx: 'blast' }] },
  binding: { name: tx('天罗地网', 'Snare'), text: tx('锁链从地下钻出，把一大片敌人钉在原地。', 'Chains rise from the ground and pin a whole crowd in place.'), cd: 26,
    does: w => [{ kind: 'nova', cd: 0, r: 4, dmg: 120 * w, type: 'magic', root: 3.5, fx: 'roots' }] },
  bomb: { name: tx('连环爆', 'Chain Blast'), text: tx('一车火药全倒出去，大范围重伤。', 'A cartload of powder goes up at once over a wide area.'), cd: 28,
    does: w => [{ kind: 'rain', cd: 0, dmg: 560 * w, type: 'physical', r: 3.7, fx: 'blast' }] },
  lightning: { name: tx('雷暴', 'Thunderstorm'), text: tx('一道闪电连跳十四个敌人，几乎不减弱。', 'One bolt leaps through fourteen enemies and hardly fades.'), cd: 25,
    does: w => [{ kind: 'chainOrb', cd: 0, chains: 14, falloff: .94, dmg: 330 * w, type: 'magic' }] },
  ballista: { name: tx('穿城弩', 'Wallbreaker'), text: tx('一支巨箭沿路贯穿，路上的敌人全部重伤。', 'One great bolt rakes the road and wounds everyone on it.'), cd: 28,
    does: w => [{ kind: 'line', cd: 0, len: 13, dmg: 620 * w, type: 'physical', air: true, fx: 'impact' }] },
  fire: { name: tx('火海', 'Sea of Flames'), text: tx('一段路烧成火海，走过的敌人继续烧。', 'A stretch of road goes up in flames, and whoever stood on it burns on.'), cd: 26,
    does: w => [{ kind: 'line', cd: 0, len: 11, dmg: 240 * w, type: 'magic', burn: 70 * w, air: true, fx: 'flamepillar' }] },
  quake: { name: tx('山崩', 'Landslide'), text: tx('一段路裂开，路上的敌人受伤并站立不稳。', 'A stretch of road cracks open: everyone on it is hurt and loses their footing.'), cd: 28,
    does: w => [{ kind: 'line', cd: 0, len: 12, dmg: 420 * w, type: 'physical', stun: 1.3, fx: 'earthspike' }] },
  elves: { name: tx('月下疾射', 'Moonlit Volley'), text: tx('八支月光箭追着敌人飞，天上地下都中。', 'Eight moonlit arrows find their marks, on the ground and in the air.'), cd: 26, rally: 6,
    does: w => [{ kind: 'multiStrike', cd: 0, count: 8, dmg: 380 * w, type: 'physical', fx: 'impact' }] },
  cavalry: { name: tx('铁骑冲阵', 'Charge'), text: tx('骑兵沿路冲过去，撞翻一整队敌人。', 'Riders sweep down the road and bowl over a whole column.'), cd: 28, rally: 5,
    does: w => [{ kind: 'line', cd: 0, len: 11, dmg: 460 * w, type: 'physical', stun: .8, fx: 'slash' }] },
  necro: { name: tx('亡者军团', 'Legion of the Dead'), text: tx('六具骷髅从路边爬起来，替你挡住十六秒。', 'Six skeletons climb out of the ground and hold the road for sixteen seconds.'), cd: 30, raise: 6 },
  elemental: { name: tx('元素狂潮', 'Elemental Surge'), text: tx('冰与火搅成一团，圈里的敌人变慢并持续受伤。', 'Ice and fire whirl together: enemies inside slow down and keep taking damage.'), cd: 28,
    does: w => [{ kind: 'zone', cd: 0, r: 3.4, dur: 5, dps: 160 * w, type: 'magic', slow: .5, fx: 'frostnova' }] },
  rocket: { name: tx('火力覆盖', 'Saturation'), text: tx('五枚重火箭落向五个目标，先打飞的。', 'Five heavy rockets come down on five targets, flyers first.'), cd: 30,
    does: w => [{ kind: 'barrage', cd: 0, dmg: 860 * w, type: 'physical', stun: .8, burn: 30 * w }] },
  balloon: { name: tx('低空轰炸', 'Low Pass'), text: tx('全图敌人最密的地方挨一轮炸，飞的也算。', 'Bombs fall on the thickest crowd anywhere on the map, flyers included.'), cd: 30,
    does: w => [{ kind: 'rain', cd: 0, dmg: 460 * w, type: 'physical', r: 3.5, air: true, fx: 'blast' }] },
  ratnest: { name: tx('鼠潮', 'Rat Tide'), text: tx('一窝炸弹鼠同时冲上大路。', 'A whole litter of bomb rats storms the road at once.'), cd: 28, tide: 9 },
  outriders: { name: tx('连珠箭', 'Parting Shots'), text: tx('骑手们一口气放出十支箭。', 'The riders let ten arrows fly in one breath.'), cd: 26, rally: 6,
    does: w => [{ kind: 'multiStrike', cd: 0, count: 10, dmg: 300 * w, type: 'physical', fx: 'impact' }] },
} as Record<TowerKind, WarOrder>
/** Part of its strength a sort of tower already has when the first of it goes up, or takes the field in a new battle. */
export const HEAD_START = .5
