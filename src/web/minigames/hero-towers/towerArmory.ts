import type { Reward } from './rewards'
import type { Shapes } from './models'
import { tx, type Text, type TowerKind } from './types'

export const TOWER_WEAPONS: Partial<Record<TowerKind, Text[]>> = {
  archer: [tx('青羽折翼弓', 'Jade Feather Bow'), tx('夕阳轮弩', 'Sunwheel Crossbow')],
  barracks: [tx('狮鬃双斧', 'Lion Axes'), tx('雪峰长戟', 'Frostpeak Halberds')],
  mage: [tx('深海三叉戟', 'Tidal Trident'), tx('紫晶星盘', 'Amethyst Orrery')],
  cannon: [tx('赤铜双炮', 'Twin Brass Guns'), tx('霜晶轨道炮', 'Ice Railgun')],
  binding: [tx('藤花缚阵', 'Wisteria Blossom'), tx('金丝困兽笼', 'Gilded Snare')],
  bomb: [tx('熔炉臼炮', 'Foundry Mortar'), tx('糖星花火筒', 'Sugarstar Launcher')],
  lightning: [tx('风暴音叉', 'Storm Fork'), tx('金雷战矛', 'Thunder Lance')],
  ballista: [tx('翠翼猎弩', 'Jade Wing Arbalest'), tx('银刃裂空弩', 'Skycleaver')],
  fire: [tx('赤凤火喙', 'Phoenix Beak'), tx('幽焰龙首', 'Ghostflame Drake')],
  quake: [tx('金晶重锤', 'Goldvein Maul'), tx('黑曜地钻', 'Obsidian Auger')],
  elves: [tx('清风铃刃', 'Chiming Blades'), tx('银月长弓', 'Moonlit Longbow')],
  cavalry: [tx('玫瑰骑枪', 'Rose Lances'), tx('苍蓝战斧', 'Azure Battleaxes')],
  necro: [tx('幽魂提灯', 'Spirit Lanterns'), tx('血月镰刀', 'Blood Moon Scythes')],
  elemental: [tx('晶冠星杖', 'Crystal Crown'), tx('虹光法环', 'Prismatic Rings')],
  rocket: [tx('逐日双翼弹', 'Sunwing Rockets'), tx('星舰导弹舱', 'Starship Battery')],
  balloon: [tx('蔷薇浮空雷', 'Rose Bombardier'), tx('晨曦飞艇', 'Dawn Airship')],
  ratnest: [tx('莓果滚雷', 'Berry Roller'), tx('蜂巢炸轮', 'Honeycomb Wheel')],
  outriders: [tx('日落苍鹰弓', 'Sunset Eagle Bow'), tx('夜行金月弓', 'Nightfall Moonbow')],
}

/**
 * Install the matching weapon on the existing turret pivot. The chassis is
 * shared with the original tower, so mastery, moving crews and tier changes
 * still use the same joints. Do not change the library used for plain skins.
 */
export function fitTower(source: Shapes, dressed: Shapes, reward: Reward, model: string): void {
  const kit = source['bastion-' + reward.tower + '-' + (reward.variant + 1)]
  const body = dressed[model]
  if (!kit || !body || body === source[model]) return
  body.base.push(...kit.base)
  if (kit.head && body.head) {
    // The four elemental stones are gameplay indicators and must remain visible.
    body.head = reward.tower === 'elemental' ? [...body.head, ...kit.head] : kit.head
  }
  if (kit.tier4) body.tier4 = kit.tier4
}
