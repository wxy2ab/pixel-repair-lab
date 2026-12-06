import { TOWER_ARC_REACH, TOWER_BURST_RADIUS, TOWER_SLOW_TURNS, type TowerEnemyKind, type TowerKind } from '../shared/towerDefense'
import type { Localized } from '../shared/types'

export const towerNames: Record<TowerKind, Localized> = {
  pulse: { zh: '脉冲塔', en: 'Pulse tower' },
  frost: { zh: '冰霜塔', en: 'Frost tower' },
  burst: { zh: '震波塔', en: 'Shockwave tower' },
  arc: { zh: '连锁塔', en: 'Arc tower' },
  prism: { zh: '棱镜塔', en: 'Prism tower' },
  barracks: { zh: '兵营', en: 'Barracks' },
  flak: { zh: '高射塔', en: 'Flak tower' },
  cannon: { zh: '重炮塔', en: 'Heavy cannon' },
  rune: { zh: '符文塔', en: 'Rune tower' },
}

export const towerRoles: Record<TowerKind, Localized> = {
  pulse: { zh: '快速单攻', en: 'Rapid fire' },
  frost: { zh: '减速', en: 'Slow' },
  burst: { zh: '范围攻击', en: 'Area damage' },
  arc: { zh: '连锁跳跃', en: 'Chain hits' },
  prism: { zh: '远射强敌', en: 'Target strongest' },
  barracks: { zh: '驻兵拦截', en: 'Roadblock' },
  flak: { zh: '防空速射', en: 'Anti-air' },
  cannon: { zh: '重炮直击', en: 'Heavy shot' },
  rune: { zh: '符文打击', en: 'Rune strike' },
}

export const towerAbilities: Record<TowerKind, Localized> = {
  pulse: { zh: '连续攻击最靠近核心的机器人', en: 'Rapidly hits the robot closest to the core' },
  frost: { zh: `让目标减半速 ${TOWER_SLOW_TURNS} 回合`, en: `Slows the target to half speed for ${TOWER_SLOW_TURNS} turns` },
  burst: { zh: `击中目标周围 ${TOWER_BURST_RADIUS} 格内的整群机器人`, en: `Hits every robot within ${TOWER_BURST_RADIUS} tiles of the target` },
  arc: { zh: `电弧可跳到 ${TOWER_ARC_REACH} 格内的邻近目标，每升一级可多击中一台`, en: `Arcs to robots within ${TOWER_ARC_REACH} tiles of each other. Each upgrade adds one jump` },
  prism: { zh: '优先瞄准射程内当前耐久最高的机器人', en: 'Aims at the robot with the most remaining health in range' },
  barracks: { zh: '在最近的道路格派驻小兵，拦住并攻击地面敌人。小兵阵亡后三回合补员', en: 'Posts a soldier on the nearest road tile to block and strike ground enemies. Replaces a fallen soldier after three turns' },
  flak: { zh: '每回合向射程内的飞行单位开火', en: 'Fires at a flying enemy in range every turn' },
  cannon: { zh: '发射高伤害炮弹，集中打击一个地面目标', en: 'Fires a heavy shell at a single ground target' },
  rune: { zh: '使用魔法攻击地面或空中的敌人', en: 'Strikes ground or flying enemies with magic' },
}

export const towerSpecials: Record<TowerKind, { name: Localized; effect: Localized }> = {
  pulse: { name: { zh: '多重锁定', en: 'Multishot' }, effect: { zh: '每阶多打一个目标', en: 'Hit one more target per rank' } },
  frost: { name: { zh: '深寒', en: 'Deep freeze' }, effect: { zh: '每阶延长两回合减速', en: 'Slow lasts two more turns per rank' } },
  burst: { name: { zh: '扩散震波', en: 'Wide shockwave' }, effect: { zh: '每阶爆炸半径增加 0.75 格', en: 'Add 0.75 tiles to the blast radius per rank' } },
  arc: { name: { zh: '长链电弧', en: 'Long arc' }, effect: { zh: '每阶多跳一次，跳距增加半格', en: 'Add one jump and half a tile of jump range per rank' } },
  prism: { name: { zh: '聚焦光束', en: 'Focused beam' }, effect: { zh: '每阶射程增加一格，对至少半血的敌人多造成一点伤害', en: 'Gain one tile of range and one damage against targets at half health or higher per rank' } },
  barracks: { name: { zh: '坚守阵地', en: 'Hold the line' }, effect: { zh: '每阶多挡一个地面敌人，小兵生命增加两点', en: 'Block one more enemy and gain two soldier health per rank' } },
  flak: { name: { zh: '防空弹幕', en: 'Flak barrage' }, effect: { zh: '每阶多打一架飞行单位', en: 'Hit one more flying enemy per rank' } },
  cannon: { name: { zh: '爆破弹', en: 'Blast shells' }, effect: { zh: '炮弹造成范围伤害，每阶扩大爆炸半径', en: 'Shells explode on impact. Each rank expands the blast' } },
  rune: { name: { zh: '真伤符印', en: 'True sigil' }, effect: { zh: '每阶多造成两点无视抗性的伤害', en: 'Deal two extra damage that bypasses resistance per rank' } },
}

export const towerEnemyNames: Record<TowerEnemyKind, Localized> = {
  scout: { zh: '侦察兵', en: 'Scout' }, armored: { zh: '重甲兵', en: 'Armored' },
  warded: { zh: '魔盾兵', en: 'Warded' }, flier: { zh: '飞行单位', en: 'Flier' },
}
