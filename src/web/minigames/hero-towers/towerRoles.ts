import { tx, type Text, type TowerKind } from './types'

export const TOWER_GUIDE = {
  use: tx('用途', 'Use'),
  limit: tx('短板', 'Limit'),
  previous: tx('查看上一种塔的用途', 'Show previous tower'),
  next: tx('查看下一种塔的用途', 'Show next tower'),
}

type TowerRole = { use: Text; limit: Text }
const role = (useZh: string, useEn: string, limitZh: string, limitEn: string): TowerRole => ({
  use: tx(useZh, useEn), limit: tx(limitZh, limitEn),
})

// Describe the regular attack. A trained skill can cover part of a tower's weakness.
export const TOWER_ROLES: Record<TowerKind, TowerRole> = {
  archer: role('速射点杀轻甲敌人', 'Picks off light targets fast',
    '怕重甲，普攻不溅射', 'Plate blunts it, no splash'),
  barracks: role('步兵堵路，给后排争取时间', 'Footmen hold choke points',
    '伤害低，需要火力支援', 'Needs covering fire'),
  mage: role('无视护甲，3 级起双弹分射', 'Bypasses armor, two bolts at Lv 3',
    '怕魔抗，普攻不溅射', 'Magic resistance cuts damage'),
  cannon: role('炮击扎堆的地面部队', 'Shells packed infantry',
    '敌人分散时难打中多个', 'Poor vs. scattered foes'),
  binding: role('定住少量地面敌人', 'Pins a few ground enemies',
    '伤害低，需搭配输出塔', 'Low damage on its own'),
  bomb: role('大范围轰炸地面敌群', 'Wide blasts clear large packs',
    '装填慢，难追击漏网敌人', 'Long pauses between bombs'),
  quake: role('震击减速周围敌群', 'Slows groups at bends',
    '射程短，打不到飞兵', 'Short reach, ground only'),
  fire: role('持续灼烧，压制回血', 'Burns stop regeneration',
    '射程短，适合贴路建造', 'Needs a spot near the road'),
  lightning: role('闪电在邻近敌人间跳跃', 'Arcs between nearby enemies',
    '每跳衰减，敌人分散会断链', 'Loses power with each jump'),
  necro: role('骷髅快速复活，反复堵路', 'Skeletons return quickly',
    '单兵血少，怕重击', 'Each skeleton is fragile'),
  cavalry: role('重骑冲锋拦截精英', 'Riders charge and hold elites',
    '人数少，容易漏怪', 'Swarms can slip past'),
  ballista: role('沿直道穿透一列敌人', 'Pierces foes in a straight line',
    '装填慢，弯道难连穿', 'Slow reload, poor on bends'),
  elves: role('拦住步兵，也能射击飞兵', 'Holds lanes and hits flyers',
    '护甲薄，怕近战重击', 'Light armor in melee'),
  elemental: role('轮换元素，给强敌施加异常', 'Cycles effects on tough targets',
    '主攻单体，清群较慢', 'Slow to clear large packs'),
  rocket: role('远程追踪，优先打飞兵', 'Targets flyers first at long range',
    '导弹逐个命中，不溅射', 'Missiles have no splash'),
  balloon: role('全图巡航，仅对地面溅射', 'Map-wide, ground splash only',
    '飞抵新目标需要时间', 'Slow to reach new targets'),
  ratnest: role('爆炸鼠沿路突袭地面敌群', 'Bomb rats hunt ground packs',
    '跑到敌人身边才能引爆', 'Rats must reach the target'),
  outriders: role('骑射手沿路游击点杀', 'Riders fire on the move',
    '不会停下堵路', 'Riders do not block'),
  sentinel: role('魔法光束穿透重甲', 'Magic beams ignore armor',
    '怕魔抗，不能专精', 'Weak vs. magic resistance'),
  watchtower: role('快速连射，补杀残血敌人', 'Rapid bolts finish stragglers',
    '重甲减伤，不能专精', 'Armor blunts its bolts'),
}

// Saved battles from earlier versions keep their original attacks until the round ends.
const classicRoles: Partial<Record<TowerKind, TowerRole>> = {
  mage: { ...TOWER_ROLES.mage, use: tx('法术点杀重甲敌人', 'Bolts bypass armor') },
  rocket: role('追踪轰炸空中和地面敌群', 'Homing blasts hit air and ground',
    '装填慢，怕敌人分散', 'Slow reload, poor vs. lone foes'),
  balloon: { ...TOWER_ROLES.balloon, use: tx('全图巡航，轰炸空地敌群', 'Bombs groups across the map') },
}

export function towerRole(kind: TowerKind, classic = false): TowerRole {
  return (classic && classicRoles[kind]) || TOWER_ROLES[kind]
}
