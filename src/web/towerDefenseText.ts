import { TOWER_ARC_REACH, TOWER_BURST_RADIUS, TOWER_SLOW_TURNS, type TowerKind } from '../shared/towerDefense'
import type { Localized } from '../shared/types'

export const towerNames: Record<TowerKind, Localized> = {
  pulse: { zh: '脉冲塔', en: 'Pulse tower' },
  frost: { zh: '冰霜塔', en: 'Frost tower' },
  burst: { zh: '震波塔', en: 'Shockwave tower' },
  arc: { zh: '连锁塔', en: 'Arc tower' },
  prism: { zh: '棱镜塔', en: 'Prism tower' },
}

export const towerRoles: Record<TowerKind, Localized> = {
  pulse: { zh: '快速单攻', en: 'Rapid fire' },
  frost: { zh: '减速', en: 'Slow' },
  burst: { zh: '范围攻击', en: 'Area damage' },
  arc: { zh: '连锁跳跃', en: 'Chain hits' },
  prism: { zh: '远射强敌', en: 'Target strongest' },
}

export const towerAbilities: Record<TowerKind, Localized> = {
  pulse: { zh: '连续攻击最靠近核心的机器人', en: 'Rapidly hits the robot closest to the core' },
  frost: { zh: `让目标减半速 ${TOWER_SLOW_TURNS} 回合`, en: `Slows the target to half speed for ${TOWER_SLOW_TURNS} turns` },
  burst: { zh: `击中目标周围 ${TOWER_BURST_RADIUS} 格内的整群机器人`, en: `Hits every robot within ${TOWER_BURST_RADIUS} tiles of the target` },
  arc: { zh: `电弧可跳到 ${TOWER_ARC_REACH} 格内的邻近目标，每升一级可多击中一台`, en: `Arcs to robots within ${TOWER_ARC_REACH} tiles of each other. Each upgrade adds one jump` },
  prism: { zh: '优先瞄准射程内当前耐久最高的机器人', en: 'Aims at the robot with the most remaining health in range' },
}
