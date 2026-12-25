// What decided a battle, read from what it has written down: who broke the core, who felled the most, whom that hurt, and what
// would have helped. The last card says it, so nobody has to wonder why a battle ended the way it did.
import { sendsOf, UNITS } from './content'
import { BEATS, edge, rivals } from './counters'
import { LIVING, YARD } from './crowd'
import type { Battle } from './engine'
import { castOf, whyOf } from './radar'
import { t, type Side, type Text } from './types'
import { hyp } from './vec'

export interface Hero { unit: number; made: number; felled: number; broken: number; /** Share of everything its side has done. */ share: number }
/** Who has done the most for a side. Fighting counts for more than breaking walls. */
export function heroes(battle: Battle, side: Side, most = 3): Hero[] {
  const list = battle.ledger[side], all = [1, 2].map(k => UNITS.reduce((sum, _, unit) => sum + list[unit * 3 + k], 0) || 1)
  return UNITS.map((_, unit) => ({ unit, made: list[unit * 3], felled: list[unit * 3 + 1], broken: list[unit * 3 + 2], share: (list[unit * 3 + 1] / all[0] * 3 + list[unit * 3 + 2] / all[1]) / 4 })).filter(o => o.share > .02).sort((a, b) => b.share - a.share).slice(0, most)
}
export interface Breaker { /** Number of the unit; -1 for towers and tactics, -2 for the storm. */ by: number; share: number }
/** Whom a core has lost its strength to, the biggest part first. */
export function breakers(battle: Battle, loser: Side): Breaker[] {
  const list = battle.toll[loser], all = list.reduce((a, b) => a + b, 0)
  return all > 0 ? [...list].map((v, k) => ({ by: k < UNITS.length ? k : k === UNITS.length ? -1 : -2, share: v / all })).filter(o => o.share > .001).sort((a, b) => b.share - a.share) : []
}
/** The one kind of unit that was the right answer to somebody, and how many of them it has really felled: at least a twentieth of all
 * that its side brought down, and the more it suits them, the better. */
export function clash(battle: Battle, side: Side): { unit: number; victim: number; heads: number } | null {
  const list = battle.felled[side], n = UNITS.length, strength = (k: number) => list[k] * UNITS[k % n].power, all = list.reduce((sum, _, k) => sum + strength(k), 0) || 1
  let best = 0, pair: { unit: number; victim: number; heads: number } | null = null
  list.forEach((heads, k) => {
    const unit = Math.floor(k / n), victim = k % n, share = strength(k) / all, suits = edge(unit, victim)
    if (share >= .05 && suits >= BEATS && !UNITS[victim].minor && share * suits > best) { best = share * suits; pair = { unit, victim, heads } }
  })
  return pair
}
/** Whether a core fell although its side still had about as many troops: most of them were at the front, and the others had gone around them. */
export function slipped(battle: Battle, loser: Side): boolean {
  const { crowd, sides } = battle, { core } = sides[loser], here = [0, 0]
  if (sides[loser].power < sides[1 - loser].power * .85) return false
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] < 2 && hyp(crowd.x[i] - core.x, crowd.y[i] - core.y) < YARD) here[crowd.side[i]] += crowd.strength(i)
  return here[1 - loser] > 40 && here[loser] < here[1 - loser] * .5
}
const percent = (share: number) => Math.round(share * 100)
/** Why the battle ended, in one to three sentences. */
export function verdictOf(battle: Battle, side: Side): Text[] {
  const winner = battle.winner!, loser = (1 - winner) as Side, won = winner === side, lines: Text[] = []
  // A gate that has been held is not taken by anybody.
  const held = !!battle.config.hold && winner === 0 && battle.sides[loser].core.alive && battle.sides[loser].core.hp > 0
  const list = breakers(battle, loser), storm = list.find(o => o.by === -2)?.share ?? 0
  if (!held && list.length) {
    const whose = won ? t('敌方核心', 'the enemy core') : t('你的核心', 'your core')
    if (storm >= .4) lines.push(t(`恒星风暴烧掉了${whose.zh}的 ${percent(storm)}%。战线靠谁更近，谁就烧得更快。`, `The star storm burned ${percent(storm)}% of ${whose.en}. Whoever is pushed back burns faster.`))
    else {
      const names = list.filter(o => o.by !== -2).slice(0, list[0].share > .45 ? 1 : 2).map(({ by, share }) => { const name = by < 0 ? t('炮塔和战术', 'towers and tactics') : UNITS[by].name; return t(`${name.zh}打掉 ${percent(share)}%`, `${name.en} ${percent(share)}%`) })
      lines.push(t(`${whose.zh}：${names.map(o => o.zh).join('，')}。`, `Who broke ${whose.en}: ${names.map(o => o.en).join(', ')}.`))
      // The bigger army has lost: that wants an explanation of its own.
      if (slipped(battle, loser)) lines.push(won ? t('敌军兵力并不少，可它的大军都在外面，你的人绕过去直扑核心。', 'The enemy had no fewer troops, but they were all out in the field. Yours went around them, straight for the core.') : t('你的兵力并不少，可大军都在前线，敌军绕过去直扑核心，家里没人守。', 'You had no fewer troops, but they were all at the front. The enemy went around them, straight for the core, and nobody was at home.'))
    }
  }
  const pair = clash(battle, winner)
  if (pair) {
    const { unit, victim, heads } = pair, a = UNITS[unit].name, b = UNITS[victim].name
    lines.push(won ? t(`${a.zh}正好克制敌军的${b.zh}，放倒了 ${heads} 个。`, `Your ${a.en} was the right answer to the enemy’s ${b.en}: ${heads} of them fell.`)
      : t(`敌军的${a.zh}克制你的${b.zh}，放倒了 ${heads} 个。`, `The enemy’s ${a.en} was the right answer to your ${b.en}: ${heads} of them fell.`))
  } else {
    const [hero] = heroes(battle, winner, 1)
    if (hero && hero.felled >= 10) lines.push(won ? t(`${UNITS[hero.unit].name.zh}出力最多，放倒了 ${Math.round(hero.felled)} 兵力。`, `Your ${UNITS[hero.unit].name.en} did the most and felled ${Math.round(hero.felled)} strength.`) : t(`敌军的${UNITS[hero.unit].name.zh}出力最多，放倒了 ${Math.round(hero.felled)} 兵力。`, `The enemy’s ${UNITS[hero.unit].name.en} did the most and felled ${Math.round(hero.felled)} strength.`))
  }
  return lines
}
/** What to do differently, the most useful first. What went up in the whole battle counts: at the end of a lost one most of it is gone. */
export function advice(battle: Battle, side: Side): Text[] {
  const tips: Text[] = [], own = battle.sides[side], foe = 1 - side as Side, { stats } = own, { camps, raised } = stats, pair = clash(battle, foe), hero = pair?.unit ?? heroes(battle, foe, 1)[0]?.unit
  if (hero !== undefined) {
    const [answer] = rivals(hero, castOf(battle, side)).bad
    if (answer !== undefined) { const why = whyOf(answer, hero), camp = own.race.builds.find(def => def.crews && sendsOf(def).includes(UNITS[answer].id))!; tips.push(t(`对付${UNITS[hero].name.zh}，让${camp.name.zh}出${UNITS[answer].name.zh}：${why.zh}。`, `Against ${UNITS[hero].name.en}, have the ${camp.name.en} send ${UNITS[answer].name.en}: ${why.en}.`)) }
  }
  if (battle.winner === foe && slipped(battle, side)) tips.push(t('给家里留两座炮塔。敌军摸到核心旁边时，战术就往自家门口放。', 'Keep two towers at home, and when the enemy is at your core, use your tactics on your own doorstep.'))
  if (!battle.lacks('radar') && !stats.sweeps) tips.push(t('这一局没造雷达。有了它，敌军出什么兵、你该换什么兵，一眼就能看到，克制敌人的兵也打得更狠。', 'There was no radar. With one you see what the enemy sends and what to answer with, and the right answer hits harder.'))
  else if (!battle.lacks('crews') && stats.sweeps > 6 && !stats.retools && camps.length > 1) tips.push(t('雷达给过建议，可兵营一次都没换过编制。换编不花晶矿，几秒钟就好。', 'The radar had advice, but no camp ever changed its squad. It costs no crystals and takes a few seconds.'))
  if (camps.length < 3) tips.push(t('兵营太少了。开局先造三四座，每座出不同的兵。', 'Too few camps. Start with three or four, each for other troops.'))
  if (camps.length > 3 && raised < camps.length * .6) tips.push(t(`造了 ${camps.length} 座兵营，${raised ? `只升级了 ${raised} 次` : '一次都没升级'}。同一种越造越贵，升级更划算，兵也更强。`, `${camps.length} camps went up, but ${raised ? `only ${raised} upgrade${raised > 1 ? 's' : ''}` : 'not one upgrade'}. More of a kind get dearer; a better camp gives more for the crystals.`))
  if (!stats.taken) tips.push(t('这一局没占过资源点。最近的晶矿脉守军只有二十多兵力，派 50 就够。', 'You never held a place. The closest crystal vein has just over twenty strength of guards; 50 will do.'))
  if (own.gold > 500) tips.push(t(`手里还有 ${Math.floor(own.gold)} 晶矿没花。建满了就升级兵营和核心。`, `${Math.floor(own.gold)} crystals were left. When the base is full, upgrade camps and the core.`))
  if (own.core.level < 3 && battle.time > 200) tips.push(t('核心等级偏低。早点升级，后面的晶矿会多很多。', 'The core stayed low. An early upgrade pays off many times over.'))
  if (!battle.lacks('drill') && !stats.drills && battle.time > 150) tips.push(t('兵的绝活一次都没练。点开兵营就能练，场上的老兵也会一起学会。', 'No troops were ever drilled. Tap a camp to do it; the veterans in the field learn it too.'))
  return tips
}
