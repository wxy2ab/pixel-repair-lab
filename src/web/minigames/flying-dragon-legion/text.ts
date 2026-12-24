// Words of the battle screen.
import type { Refusal } from './engine'
import type { Prey, Text } from './types'

const t = (zh: string, en: string): Text => ({ zh, en })
export const SIDES: readonly [Text, Text] = [t('飞龙军团', 'Flying Dragon Legion'), t('赤城守军', 'Crimson city')]
export const REFUSED: Record<Refusal, Text> = {
  path: t('先选一个方向', 'Pick a direction first'), over: t('战斗已经结束', 'The battle is over'), gold: t('龙晶不够', 'Not enough crystals'), locked: t('这一关还没有开放', 'Not available in this battle'),
  core: t('要先升级核心', 'Upgrade the core first'), after: t('还缺前置建筑或研发', 'Something else has to come first'), limit: t('同一时间只能有一座', 'Only one at a time'),
  taken: t('这块地已经有建筑了', 'This site is taken'), max: t('已经满级', 'Already at the top level'), busy: t('已经在队列里了', 'Already in line'),
  cooling: t('还在冷却', 'Still recharging'), points: t('战略点数不够', 'Not enough strategy points'), done: t('已经研发过了', 'Already researched'),
  calm: t('要到绝境才能用', 'Only for an army on the brink'), spent: t('一局只能用一次', 'Once per battle only'), camps: t('没有兵营，召不来人。先造一座兵营', 'No camp stands, so nobody comes. Build a camp first'),
  whole: t('不需要维修', 'Nothing to repair'), unknown: t('现在不能这样做', 'Not possible right now'),
}
export const PREY: Record<Prey, Text> = { units: t('打军队', 'Hits troops'), camps: t('毁出兵建筑', 'Razes camps'), batteries: t('毁攻击建筑', 'Razes attack buildings'), all: t('军队建筑都打', 'Hits everything'), field: t('军队建筑都打，不打核心', 'Hits all but the core') }
export const KINDS = { camp: t('出兵', 'Camps'), battery: t('攻击', 'Attack'), support: t('辅助', 'Support') }
export const ARMORS = { light: t('轻甲', 'Light'), heavy: t('重甲', 'Heavy'), air: t('飞行', 'Flying') }

/** 940, 1.24k, 12.6k */
export const count = (n: number) => n < 1000 ? String(Math.round(n)) : (n / 1000).toFixed(n < 10000 ? 2 : 1) + 'k'
export const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
