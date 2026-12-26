// Words of the battle screen.
import type { Refusal } from './engine'
import { t, type Aim, type Armor, type BuildKind, type Owner, type Prey, type SiteDef, type Text } from './types'

export { clock, count } from '../dragon-claw/text'
/** Where a short Chinese message may be folded: after a comma or a stop, never between a number and what it counts. */
export const folds = (text: string) => /[\u4e00-\u9fff]/.test(text) ? text.replace(/ /g, '\u00a0').replace(/[，。：；！？、]/g, '$&\u200b') : text
export const REFUSED: Record<Refusal, Text> = {
  over: t('战斗已经结束', 'The battle is over'), unknown: t('现在不能这样做', 'Not possible right now'), closed: t('这一关还没有', 'Not in this battle yet'), gold: t('晶矿不够', 'Not enough crystals'), core: t('要先升级核心', 'Upgrade the core first'),
  after: t('要先研发前一级', 'The step before it has to come first'), limit: t('这种建筑不能再多了', 'No more of this kind'), max: t('已经满级', 'Already at the top level'), busy: t('正在研发', 'Research is under way'),
  done: t('已经是这样了', 'Already done'), full: t('基地圈里没有空地了，升级核心能扩大', 'No room left in the base. A higher core level widens it'), cooling: t('还没充满', 'Still charging'),
  nobody: t('没有可以派出的兵', 'Nobody to send'), nofoe: t('场上还没有敌军可打', 'No enemy in the field to strike yet'), owned: t('这里已经是你的了', 'This place is already yours'),
  foreign: t('这里不是你的', 'This place is not yours'), far: t('超出基地圈了，升级核心能扩大', 'Outside the base. A higher core level widens it'), rock: t('这里有岩石', 'Rocks in the way'),
  tight: t('离别的建筑太近', 'Too close to another building'), edge: t('太靠边了', 'Too close to the edge'),
}
export const KINDS: Record<BuildKind, Text> = { camp: t('兵营', 'Camps'), tower: t('炮塔', 'Towers'), hall: t('研发', 'Research') }
export const AIMS: Record<Aim, Text> = { troops: t('打部队', 'Hits troops'), camps: t('专拆兵营和炮塔', 'Razes camps and towers'), all: t('部队建筑都打', 'Hits everything') }
export const PREY: Record<Prey, Text> = { ground: t('只打地面', 'Ground only'), air: t('只打空中', 'Air only'), both: t('对地对空', 'Ground and air') }
export const ARMORS: Record<Armor, Text> = { light: t('轻甲', 'Light'), heavy: t('重甲', 'Heavy'), air: t('飞行', 'Flying') }
export const FAMILIES: Record<SiteDef['family'], Text> = { resource: t('资源', 'Resources'), trait: t('特性', 'Traits'), buff: t('增益', 'Boosts'), troops: t('中立兵种', 'Neutral troops') }
/** Who a place belongs to, seen from one side. */
export const holder = (owner: Owner, side: number): Text => owner === 2 ? t('中立', 'Neutral') : owner === side ? t('你的', 'Yours') : t('敌方', 'Enemy')
/** What a hall is called while it grows with its research. */
export const BUILD_NAMES: readonly Text[] = [t('刚建成', 'new'), t('1 项', '1 done'), t('2 项', '2 done'), t('全部完成', 'all done')]
