// Words of the battle screen.
import { count as brief } from '../dragon-claw/text'
import type { Refusal } from './engine'
import { t, type Aim, type Armor, type BuildKind, type Owner, type Prey, type SiteDef, type Text } from './types'

export { clock } from '../dragon-claw/text'
/** Short, for damage as well: that runs into the millions. */
export const count = (v: number) => v >= 1e6 ? (v / 1e6).toFixed(v < 1e7 ? 2 : 1) + 'M' : brief(v)
export const REFUSED: Record<Refusal, Text> = {
  over: t('战斗已经结束', 'The battle is over'), unknown: t('现在不能这样做', 'Not possible right now'), closed: t('这一关还没有', 'Not in this battle yet'), gold: t('晶矿不够', 'Not enough crystals'), core: t('要先升级核心', 'Upgrade the core first'),
  after: t('要先研发前一级', 'The step before it has to come first'), limit: t('同一时间只能有一座', 'Only one at a time'), max: t('已经满级', 'Already at the top level'), busy: t('正在研发', 'Research is under way'),
  done: t('已经研发过了', 'Already researched'), full: t('基地圈里没有空地了，升级核心能扩大', 'No room left in the base. A higher core level widens it'), cooling: t('还没充满', 'Still charging'),
  calm: t('要到绝境才能用', 'Only for an army on the brink'), spent: t('一局只能用一次', 'Once per battle only'), nobody: t('没有可以派出的兵', 'Nobody to send'), owned: t('这里已经是你的了', 'This place is already yours'),
  foreign: t('这里不是你的', 'This place is not yours'), far: t('超出基地圈了，升级核心能扩大', 'Outside the base. A higher core level widens it'), rock: t('这里有岩石', 'Rocks in the way'),
  tight: t('离别的建筑太近', 'Too close to another building'), edge: t('太靠边了', 'Too close to the edge'),
}
/** What fingers can do in a battle. */
export const GESTURES: readonly (readonly [what: Text, does: Text])[] = [
  [t('单指拖动', 'Drag one finger'), t('移动画面', 'moves the view')], [t('双指张合', 'Spread or pinch'), t('放大、缩小', 'zooms')],
  [t('双指扭转或上下推', 'Twist or push two fingers'), t('转动镜头，前线、跟随、自由视角可用', 'turns the camera in the front, follow and free views')],
  [t('点建筑或资源点', 'Tap a building or a place'), t('打开它的面板', 'opens its panel')],
  [t('按住战术拖到战场上', 'Drag a tactic onto the field'), t('自己选落点', 'picks the spot yourself')], [t('按住按钮不放', 'Hold a button'), t('看它的说明', 'tells you what it does')],
]
export const KINDS: Record<BuildKind, Text> = { camp: t('兵营', 'Camps'), tower: t('炮塔', 'Towers'), hall: t('研发', 'Research') }
export const AIMS: Record<Aim, Text> = { troops: t('打部队', 'Hits troops'), camps: t('专拆兵营和炮塔', 'Razes camps and towers'), towers: t('专拆炮塔', 'Razes towers'), all: t('部队建筑都打', 'Hits everything') }
export const PREY: Record<Prey, Text> = { ground: t('只打地面', 'Ground only'), air: t('只打空中', 'Air only'), both: t('对地对空', 'Ground and air') }
export const ARMORS: Record<Armor | 'building', Text> = { light: t('轻甲', 'Light'), heavy: t('重甲', 'Heavy'), air: t('飞行', 'Flying'), building: t('建筑', 'Buildings') }
export const FAMILIES: Record<SiteDef['family'], Text> = { resource: t('资源', 'Resources'), trait: t('特性', 'Traits'), buff: t('增益', 'Boosts'), troops: t('中立兵种', 'Neutral troops') }
/** Who a place belongs to, seen from one side. */
export const holder = (owner: Owner, side: number): Text => owner === 2 ? t('中立', 'Neutral') : owner === side ? t('你的', 'Yours') : t('敌方', 'Enemy')
