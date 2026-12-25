// Star workshop: stars earned across the campaign buy lasting upgrades for every tower of a family, the hero and the
// treasury. Pure data plus the maths the engine applies; the page keeps what was bought in local storage.
import { tx, type Text, type TowerKind, type TowerStats } from './types'

export type TechId = 'archery' | 'arcane' | 'artillery' | 'control' | 'garrison' | 'engineering' | 'salvage' | 'command' | 'heroics'
export const TECH_MAX = 5
/** Stars for each rank of a track; a full track costs 26. */
export const TECH_COSTS = [2, 3, 5, 7, 9]
export interface TechDef {
  id: TechId
  name: Text
  icon: string
  /** Tower families the track strengthens (empty for the economy and hero tracks). */
  towers: TowerKind[]
  desc: (rank: number) => Text
}
const pct = (v: number) => Math.round(v * 100)
/** Part of a tower's price that comes back when it is taken down in battle, and what each rank of salvage adds: all of it at the last. */
const REFUND = .6, SALVAGE = .08
export const TECH: Record<TechId, TechDef> = {
  archery: {
    id: 'archery', name: tx('箭术', 'Archery'), icon: 'archer', towers: ['archer', 'ballista', 'watchtower'],
    desc: r => tx(`箭塔、重弩塔伤害 +${pct(.06 * r)}%${r >= 5 ? '，射程 +8%' : ''}`, `Archer and ballista damage +${pct(.06 * r)}%${r >= 5 ? ', range +8%' : ''}`),
  },
  arcane: {
    id: 'arcane', name: tx('奥术', 'Arcana'), icon: 'mage', towers: ['mage', 'lightning', 'elemental', 'sentinel'],
    desc: r => tx(`魔法塔、雷电塔、元素塔伤害 +${pct(.06 * r)}%${r >= 5 ? '，射程 +8%' : ''}`,
      `Mage, lightning and elemental damage +${pct(.06 * r)}%${r >= 5 ? ', range +8%' : ''}`),
  },
  artillery: {
    id: 'artillery', name: tx('炮术', 'Artillery'), icon: 'cannon', towers: ['cannon', 'bomb', 'rocket', 'balloon', 'quake', 'ratnest'],
    desc: r => tx(`炮塔、炸弹塔、火箭塔、气球塔、地震塔、爆炸鼠巢伤害 +${pct(.06 * r)}%${r >= 5 ? '，有溅射的炮弹范围 +12%' : ''}`,
      `Cannon, bomb, rocket, balloon, quake and bomb rat damage +${pct(.06 * r)}%${r >= 5 ? ', +12% splash radius where applicable' : ''}`),
  },
  control: {
    id: 'control', name: tx('控场', 'Control'), icon: 'binding', towers: ['binding', 'fire'],
    desc: r => tx(`束缚塔、火焰塔伤害 +${pct(.06 * r)}%，减速、定身、灼烧持续时间 +${pct(.05 * r)}%`,
      `Binding and fire damage +${pct(.06 * r)}%; slows, roots and burns last ${pct(.05 * r)}% longer`),
  },
  garrison: {
    id: 'garrison', name: tx('兵营', 'Garrison'), icon: 'barracks', towers: ['barracks', 'cavalry', 'necro', 'elves', 'outriders'],
    desc: r => tx(`各类兵营的士兵生命 +${pct(.08 * r)}%，伤害 +${pct(.05 * r)}%${r >= 5 ? '，复活快 20%' : ''}`,
      `Soldiers from every barracks get ${pct(.08 * r)}% more health and ${pct(.05 * r)}% more damage${r >= 5 ? ', and return 20% sooner' : ''}`),
  },
  engineering: {
    id: 'engineering', name: tx('工程', 'Engineering'), icon: 'repair', towers: [],
    desc: r => tx(`建塔、升级、专精和技能都便宜 ${pct(.03 * r)}%`, `Building, upgrades, specializations and skills cost ${pct(.03 * r)}% less`),
  },
  salvage: {
    id: 'salvage', name: tx('拆建', 'Salvage'), icon: 'sell', towers: [],
    desc: r => tx(`战斗中卖塔和改建退还 ${pct(REFUND + SALVAGE * r)}%${r >= 5 ? '，一分不亏' : ''}`,
      `Selling or refitting a tower in battle gives back ${pct(REFUND + SALVAGE * r)}%${r >= 5 ? ': nothing is lost' : ''}`),
  },
  command: {
    id: 'command', name: tx('统帅', 'Command'), icon: 'flag', towers: [],
    desc: r => tx(`开局金币 +${pct(.05 * r)}%${r >= 5 ? '，额外 2 点生命' : ''}`, `Starting gold +${pct(.05 * r)}%${r >= 5 ? ', and 2 extra lives' : ''}`),
  },
  heroics: {
    id: 'heroics', name: tx('英雄', 'Heroics'), icon: 'sword', towers: [],
    desc: r => tx(`英雄生命和伤害 +${pct(.05 * r)}%，技能冷却 -${pct(.03 * r)}%`, `Hero health and damage +${pct(.05 * r)}%, skill cooldowns -${pct(.03 * r)}%`),
  },
}
export const TECH_ORDER: TechId[] = ['archery', 'arcane', 'artillery', 'control', 'garrison', 'engineering', 'salvage', 'command', 'heroics']
export type TechLevels = Partial<Record<TechId, number>>

export const techRank = (tech: TechLevels | undefined, id: TechId) => Math.max(0, Math.min(TECH_MAX, Math.floor(tech?.[id] ?? 0)))
/** Stars spent on all bought ranks. */
export function techSpent(tech: TechLevels) {
  let total = 0
  for (const id of TECH_ORDER) for (let r = 0; r < techRank(tech, id); r++) total += TECH_COSTS[r]
  return total
}
/** Cost of the next rank of a track, or null when it is full. */
export const techNextCost = (tech: TechLevels, id: TechId) => (techRank(tech, id) >= TECH_MAX ? null : TECH_COSTS[techRank(tech, id)])

/** Multiplier on every tower price. */
export const techCostMul = (tech?: TechLevels) => 1 - .03 * techRank(tech, 'engineering')
/** What selling or refitting a tower in battle gives back, never more than was paid. */
export const techRefund = (tech?: TechLevels) => Math.min(1, REFUND + SALVAGE * techRank(tech, 'salvage'))
/** Starting gold multiplier and extra lives. */
export const techGold = (tech?: TechLevels) => 1 + .05 * techRank(tech, 'command')
export const techLives = (tech?: TechLevels) => (techRank(tech, 'command') >= 5 ? 2 : 0)
/** Hero health and damage multiplier, and cooldown multiplier. */
export const techHero = (tech?: TechLevels) => ({ power: 1 + .05 * techRank(tech, 'heroics'), cd: 1 - .03 * techRank(tech, 'heroics') })

/** The track that strengthens a tower kind, if any. */
export function techFor(kind: TowerKind): TechId | null {
  for (const id of TECH_ORDER) if (TECH[id].towers.includes(kind)) return id
  return null
}
/** What the workshop adds to a sort of tower's war order. */
export const techMight = (kind: TowerKind, tech?: TechLevels) => { const id = techFor(kind); return id ? 1 + .05 * techRank(tech, id) : 1 }
/** Applies the workshop's bonuses to freshly computed tower stats, in place. */
export function applyTech(kind: TowerKind, s: TowerStats, tech?: TechLevels) {
  const id = techFor(kind)
  if (!id || !tech) return s
  const r = techRank(tech, id)
  if (!r) return s
  if (id === 'garrison') {
    if (s.soldiers) {
      s.soldiers = { ...s.soldiers, hp: s.soldiers.hp * (1 + .08 * r), dmg: [s.soldiers.dmg[0] * (1 + .05 * r), s.soldiers.dmg[1] * (1 + .05 * r)],
        respawn: s.soldiers.respawn * (r >= 5 ? .8 : 1) }
      if (s.soldiers.special) s.soldiers.special = { ...s.soldiers.special, hp: s.soldiers.special.hp * (1 + .08 * r) }
    }
    if (s.runners?.hp) s.runners = { ...s.runners, hp: s.runners.hp * (1 + .08 * r) }
    if (s.runners && r >= 5) s.interval *= .8
    s.dmg = [s.dmg[0] * (1 + .05 * r), s.dmg[1] * (1 + .05 * r)]
    return s
  }
  const mul = 1 + .06 * r
  s.dmg = [s.dmg[0] * mul, s.dmg[1] * mul]
  if (s.burn) s.burn = { ...s.burn, dps: s.burn.dps * mul }
  if (id === 'archery' && r >= 5) s.range *= 1.08
  if (id === 'arcane' && r >= 5) s.range *= 1.08
  if (id === 'artillery' && r >= 5) s.splash *= 1.12
  if (id === 'control') {
    const longer = 1 + .05 * r
    if (s.slow) s.slow = { ...s.slow, t: s.slow.t * longer }
    if (s.root) s.root = { ...s.root, t: s.root.t * longer }
    if (s.burn) s.burn = { ...s.burn, t: s.burn.t * longer }
  }
  return s
}
