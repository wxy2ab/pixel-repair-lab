// Opening hints of the very first battle: one thing at a time, what to press for it, and when it is done.
import type { Site } from './contest'
import type { Battle, Struct } from './engine'
import { NEUTRAL, t, type Side, type Text } from './types'

/** What the player has open right now, and whether the steward does something for him. */
export interface Screen { menu: boolean; choice: boolean; struct: Struct | null; site: Site | null; helped: boolean }
export interface Tip {
  text: (battle: Battle, side: Side) => Text
  /** Name of the thing that lights up. */
  mark: (battle: Battle, side: Side, screen: Screen) => string | undefined
  /** Without this the player says when to go on. */
  done?: (battle: Battle, side: Side, screen?: Screen) => boolean
  /** The battle waits until this is done. */
  hold?: true
  /** The spot on the field it is about, if that is not the own base. */
  at?: (battle: Battle, side: Side) => { x: number; y: number } | undefined
}
export const camps = (battle: Battle, side: Side) => battle.structs.filter(s => s.side === side && s.def?.troops)
/** The crystal vein next to the own base, or whatever lies closest. */
export function nearestSite(battle: Battle, side: Side) {
  const { far } = battle.field, free = battle.contest.sites.filter(site => site.owner === NEUTRAL && site.dear === 0).sort((a, b) => far(side, a.index) - far(side, b.index))
  return free.find(site => site.def.id === 'ore') ?? free[0]
}
export const buying = (role: string) => (_: Battle, __: Side, { menu, choice }: Screen) => choice ? 'auto' : menu ? 'card:' + role : 'build'
export const TIPS: readonly Tip[] = [
  { text: (battle, side) => { const { name } = battle.sides[side].race.builds.find(b => b.role === 'infantry')!; return t(`点「建造」，选${name.zh}，再点「自动摆放」。兵会自己出发、自己开火。`, `Press Build, pick the ${name.en}, then “Place it for me”. Its troops march and fire by themselves.`) },
    mark: buying('infantry'), done: (battle, side) => camps(battle, side).length > 0, hold: true },
  { text: () => t('再造两座兵营，选不一样的兵。同一种越造越贵。', 'Build two more camps of other kinds. Each further one of the same kind costs more.'), mark: buying('veterans'), done: (battle, side) => camps(battle, side).length > 2 },
  { text: (battle, side) => { const name = nearestSite(battle, side)?.def.name ?? t('资源点', 'a place'); return t(`点发亮的${name.zh}，派 50 兵力去抢。正面的部队不会动。`, `Tap the glowing ${name.en} and send 50. The troops at the front stay where they are.`) },
    mark: (battle, side, { site }) => site ? 'send' : 'site:' + nearestSite(battle, side)?.index, at: nearestSite, done: (battle, side) => battle.contest.raids.some(raid => raid.side === side) || battle.contest.sites.some(site => site.owner === side) },
  { text: () => t('接着升级，比再造同一种划算。点一座兵营，再点「升到 2 级」。', 'Now upgrade: it pays more than another camp of the same kind. Tap one, then “Upgrade to 2”.'), mark: (_, __, { struct }) => struct ? 'upgrade' : 'camps', done: (battle, side) => battle.structs.some(s => s.side === side && s.kind !== 'turret' && s.level > 1) },
  { text: () => t('底下的战术充满后点一下，会自己砸向敌人最密的地方。', 'Press a tactic once it is charged. It finds the thickest crowd by itself.'), mark: () => 'tactics', done: (battle, side) => battle.sides[side].stats.tactics > 0 },
  { text: () => t('忙不过来就点「托管」，AI 接手，也能只交一部分。攻下敌方核心就赢！', 'Too much at once? Press AI and it takes over, all of it or just a part. Take the enemy core to win!'), mark: () => 'steward' },
]
