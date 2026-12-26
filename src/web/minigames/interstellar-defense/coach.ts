// Opening hints of the very first battle: one thing at a time, what to press for it, and when it is done.
import { coreForLevel } from './content'
import type { Site } from './contest'
import type { Battle, Struct } from './engine'
import { suggest } from './placement'
import { NEUTRAL, t, type Role, type Side, type Text } from './types'

/** What the player has open right now, and whether the steward does something for him. */
export interface Screen { menu: boolean; /** What the building is for that is about to be put up. */ choice: Role | null; struct: Struct | null; site: Site | null; intel: boolean; helped: boolean }
export interface Tip {
  text: (battle: Battle, side: Side) => Text
  /** Name of the thing that lights up. */
  mark: (battle: Battle, side: Side, screen: Screen) => string | undefined
  /** Without this the player says when to go on. */
  done?: (battle: Battle, side: Side, screen?: Screen) => boolean
  /** The battle waits until this is done, so nobody loses ground by reading slowly. What takes money waits only while there is enough of it. */
  hold?: true | ((battle: Battle, side: Side) => boolean)
  /** The spots on the field it is about, if that is not the own base. */
  at?: (battle: Battle, side: Side) => readonly { x: number; y: number }[]
}
export const camps = (battle: Battle, side: Side) => battle.structs.filter(s => s.side === side && s.def?.crews)
export const has = (role: Role) => (battle: Battle, side: Side) => battle.structs.some(s => s.side === side && s.def?.role === role)
export const nameOf = (battle: Battle, side: Side, role: Role) => battle.sides[side].race.builds.find(b => b.role === role)!.name
/** The crystal vein next to the own base, or whatever lies closest. */
export function nearestSite(battle: Battle, side: Side) {
  const { far } = battle.field, free = battle.contest.sites.filter(site => site.owner === NEUTRAL && site.dear === 0).sort((a, b) => far(side, a.index) - far(side, b.index))
  return free.find(site => site.def.id === 'ore') ?? free[0]
}
/** The same as the spot a hint is about. */
export const nearest = (battle: Battle, side: Side) => { const site = nearestSite(battle, side); return site ? [site] : [] }
/** There is enough for a building of this kind. */
export const affords = (role: Role) => (battle: Battle, side: Side) => { const own = battle.sides[side]; return own.gold >= battle.buildPrice(side, own.race.builds.find(b => b.role === role)!) }
/** Enough for three camps lies about, nothing has been bought for a while, and there is something to buy: crystals in the purse win nothing. */
export function hoards(battle: Battle, side: Side) {
  const own = battle.sides[side], { gold, core } = own
  if (battle.time < own.paidAt + 12) return false
  const [camp] = own.race.builds.filter(def => def.crews && !battle.unlocked(side, def.id)).sort((a, b) => battle.buildPrice(side, a) - battle.buildPrice(side, b))
  if (!camp || gold <= 3 * battle.buildPrice(side, camp)) return false
  return battle.structs.some(s => s.alive && s.side === side && (battle.upgradePrice(s) ?? Infinity) <= gold && (s.kind === 'core' || core.level >= coreForLevel(s.level + 1))) || suggest(battle, side, camp) !== null
}
export const buying = (role: Role) => (_: Battle, __: Side, { menu, choice }: Screen) => choice === role ? 'auto' : menu ? 'card:' + role : 'build'
export const TIPS: readonly Tip[] = [
  { text: (battle, side) => { const name = nameOf(battle, side, 'line'); return t(`点「建造」，选${name.zh}，再点「自动摆放」。兵会自己出发、自己开火。`, `Press Build, pick the ${name.en}, then “Place it for me”. Its troops march and fight by themselves.`) },
    mark: buying('line'), done: (battle, side) => camps(battle, side).length > 0, hold: true },
  { text: () => t('再造一座突击类的兵营，和射手配合着打。同一种越造越贵。', 'Add an assault camp to go with your shooters. Each further camp of the same kind costs more.'), mark: buying('assault'), done: (battle, side) => camps(battle, side).length > 1 },
  { text: (battle, side) => { const name = nameOf(battle, side, 'radar'); return t(`在「研发」里造一座${name.zh}。它看得清敌军出了什么兵，还会告诉你拿什么兵去克。`, `Put up your radar, the ${name.en}, under Research. It sees what the enemy sends and tells you what beats it.`) }, mark: buying('radar'), done: has('radar') },
  { text: (battle, side) => { const name = nearestSite(battle, side)?.def.name ?? t('资源点', 'a place'); return t(`点发亮的${name.zh}，派 50 兵力去抢。正面的部队不会动。`, `Tap the glowing ${name.en} and send 50. The troops at the front stay where they are.`) },
    mark: (battle, side, { site }) => site ? 'send' : 'site:' + nearestSite(battle, side)?.index, at: nearest, done: (battle, side) => battle.contest.raids.some(raid => raid.side === side) || battle.contest.sites.some(site => site.owner === side) },
  { text: () => t('雷达报告来了。点开它，照着建议给兵营换编制，敌军就难受了。', 'The radar report is in. Open it and change your camps as it says; the enemy will not like that.'), mark: (_, __, { intel }) => intel ? 'answers' : 'radar', done: (battle, side, screen) => !!screen?.intel || battle.sides[side].stats.retools > 0 },
  { text: () => t('接着升级，比再造同一种划算。点一座兵营，再点「升到 2 级」。', 'Now upgrade: it pays more than another camp of the same kind. Tap one, then “Upgrade to 2”.'), mark: (_, __, { struct }) => struct ? 'upgrade' : 'camps', done: (battle, side) => battle.structs.some(s => s.side === side && s.kind !== 'turret' && s.level > 1) },
  { text: () => t('底下的战术充满后点一下，会自己砸向敌人最密的地方。', 'Press a tactic once it is charged. It finds the thickest crowd by itself.'), mark: () => 'tactics', done: (battle, side) => battle.sides[side].stats.tactics > 0 },
  { text: () => t('敌军也会换兵来克你，隔一会儿看一眼雷达。忙不过来就把「换编」交给副官。攻下敌方核心就赢！', 'The enemy changes its troops as well, so look at the radar now and then. Too busy? Leave the squads to your aide. Take the enemy core to win!'), mark: () => 'steward' },
]
