// What decided a battle, read from what it has written down: who broke the core or whatever else it was about, who felled the most,
// whom that hurt, and what would have helped. The last card says it, so nobody has to wonder why a battle ended the way it did.
import { buildById, sendsOf, unitById, UNITS } from './content'
import { BEATS, edge, rivals } from './counters'
import { LIVING, YARD } from './crowd'
import type { Battle } from './engine'
import { NOBODY, SKY, SPELLS, towerOf, type Ledger, type Mark } from './ledger'
import type { Endless } from './endless'
import type { Goal } from './missions/kit'
import { castOf, whyOf } from './radar'
import type { Session } from './session'
import { siteById } from './sites'
import { missionOf } from './tasks'
import { clock } from './text'
import { THINGS } from './things'
import { t, type Side, type SiteKind, type Text } from './types'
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
/** Whoever only looks on has no side of his own: there the two go by their colours. */
export const COLOURS: readonly [Text, Text] = [t('蓝方', 'Blue'), t('红方', 'Red')]
/** Less than this gone from a core that still stands is not worth a word. */
const SCRATCH = .05
/** Why the battle ended, in one to three sentences. `how` is what the books say about its end: where no core has fallen, no core has decided it either. */
export function verdictOf(battle: Battle, side: Side, { how, watched }: { how?: Ledger['ending']; watched?: boolean } = {}): Text[] {
  const winner = battle.winner!, loser = (1 - winner) as Side, won = winner === side, lines: Text[] = [], [best, beaten] = [COLOURS[winner], COLOURS[loser]], { core } = battle.sides[loser], stands = core.alive && core.hp > 0
  // A gate that has been held is not taken by anybody, and a task may end while both cores stand.
  const held = !!battle.config.hold && winner === 0 && stands, spared = held || stands && (how ? how === 'task' || how === 'hold' : !!battle.config.rift)
  const list = breakers(battle, loser), storm = list.find(o => o.by === -2)?.share ?? 0, nameOf = (by: number) => by < 0 ? t('炮塔和战术', 'towers and tactics') : UNITS[by].name
  if (!spared && list.length) {
    const whose = watched ? t(`${beaten.zh}的核心`, `the core of ${beaten.en}`) : won ? t('敌方核心', 'the enemy core') : t('你的核心', 'your core')
    if (storm >= .4) lines.push(t(`恒星风暴烧掉了${whose.zh}的 ${percent(storm)}%。战线靠谁更近，谁就烧得更快。`, `The star storm burned ${percent(storm)}% of ${whose.en}. Whoever is pushed back burns faster.`))
    else {
      const names = list.filter(o => o.by !== -2).slice(0, list[0].share > .45 ? 1 : 2).map(({ by, share }) => { const name = nameOf(by); return t(`${name.zh}打掉 ${percent(share)}%`, `${name.en} ${percent(share)}%`) })
      lines.push(t(`${whose.zh}：${names.map(o => o.zh).join('，')}。`, `Who broke ${whose.en}: ${names.map(o => o.en).join(', ')}.`))
      // The bigger army has lost: that wants an explanation of its own.
      if (slipped(battle, loser)) lines.push(watched ? t(`${beaten.zh}兵力并不少，可大军都在外面，${best.zh}绕过去直扑核心。`, `${beaten.en} had no fewer troops, but they were all out in the field. ${best.en} went around them, straight for the core.`)
        : won ? t('敌军兵力并不少，可它的大军都在外面，你的人绕过去直扑核心。', 'The enemy had no fewer troops, but they were all out in the field. Yours went around them, straight for the core.') : t('你的兵力并不少，可大军都在前线，敌军绕过去直扑核心，家里没人守。', 'You had no fewer troops, but they were all at the front. The enemy went around them, straight for the core, and nobody was at home.'))
    }
  } else if (spared && !held && !won && core.hp < core.max * (1 - SCRATCH)) {
    // The core has lost something, but that is not what it was lost by.
    const [first] = list, left = percent(core.hp / core.max), name = first && first.by !== -2 ? nameOf(first.by) : null
    lines.push(name ? t(`核心还剩 ${left}%，伤它最多的是${name.zh}。`, `The core still stood at ${left}%. What hurt it most: ${name.en}.`) : t(`核心还剩 ${left}%。`, `The core still stood at ${left}%.`))
  }
  const pair = clash(battle, winner)
  if (pair) {
    const { unit, victim, heads } = pair, a = UNITS[unit].name, b = UNITS[victim].name
    lines.push(watched ? t(`${best.zh}的${a.zh}克制${beaten.zh}的${b.zh}，放倒了 ${heads} 个。`, `${best.en}’s ${a.en} was the right answer to ${beaten.en}’s ${b.en}: ${heads} of them fell.`)
      : won ? t(`${a.zh}正好克制敌军的${b.zh}，放倒了 ${heads} 个。`, `Your ${a.en} was the right answer to the enemy’s ${b.en}: ${heads} of them fell.`)
      : t(`敌军的${a.zh}克制你的${b.zh}，放倒了 ${heads} 个。`, `The enemy’s ${a.en} was the right answer to your ${b.en}: ${heads} of them fell.`))
  } else {
    const [hero] = heroes(battle, winner, 1)
    if (hero && hero.felled >= 10) { const { zh, en } = UNITS[hero.unit].name, n = Math.round(hero.felled); lines.push(watched ? t(`${best.zh}的${zh}出力最多，放倒了 ${n} 兵力。`, `${best.en}’s ${en} did the most and felled ${n} strength.`) : won ? t(`${zh}出力最多，放倒了 ${n} 兵力。`, `Your ${en} did the most and felled ${n} strength.`) : t(`敌军的${zh}出力最多，放倒了 ${n} 兵力。`, `The enemy’s ${en} did the most and felled ${n} strength.`)) }
  }
  return lines
}

// ---------------------------------------------------------------- battles that are about something else than a core
/** How many of what, and what has become of it: Chinese has a word of its own for every kind of thing, and nobody destroys a child. */
const WORDS: Readonly<Record<string, readonly [measure: string, fate: string]>> = { shuttle: ['辆', '毁于'], ferry: ['艘', '沉于'], sunship: ['艘', '毁于'], child: ['个', '伤于'], machine: ['台', '毁于'], nest: ['处', '毁于'], post: ['组', '毁于'], quarry: ['台', '毁于'] }
/** Whether a building is one of the things a task has put on the field, by its name in the books. A few camps and halls share theirs with one. */
const isThing = (id: string) => id in THINGS && !buildById.has(id)
/** What something that stands on the field is called: a building, or a thing of the task. */
export const nameOfPlace = (id: string): Text => buildById.get(id)?.name ?? (THINGS as Partial<Record<string, { name: Text }>>)[id]?.name ?? (id === 'core' ? t('核心', 'Core') : id === 'turret' ? t('据点的炮塔', 'Turrets of the places') : t('建筑', 'Building'))
/** What the body is called that a task sends out: in one of them the ship is not the hospital ship. */
export const nameOfEscort = (id: string, task?: number): Text => task === 76 && id === 'ferry' ? t('接班船', 'Relief ship') : unitById.get(id)!.name
/** Who did it, for the entries about something that is gone; `ours` when it was not the first side that has lost it. The only shower that belongs to a task is acid rain. */
export function culprit(by: number | undefined, task?: number, ours = false): Text | null {
  if (by === undefined) return null
  if (by >= 0) return UNITS[by].name
  if (by === NOBODY) return t('天上掉下来的东西', 'what fell from the sky')
  if (by === SKY && task === 67) return t('酸雨', 'the acid rain')
  const tower = towerOf(by), { zh, en } = tower ? nameOfPlace(tower) : by === SPELLS ? t('战术', 'tactics') : by === SKY ? siteById.get('skygun')!.name : t('炮塔', 'towers')
  return ours ? t(zh, en) : t(`敌军的${zh}`, `the enemy’s ${en}`)
}
const at = ({ t: step }: Mark) => clock(step / 30)
/** What of the own side is gone, and to whom, one sentence for every kind. */
function gone({ ledger: { marks }, plan: { task } }: Session, fits: (mark: Mark) => boolean): Text[] {
  const kinds = new Map<string, Mark[]>()
  for (const mark of marks) if (mark.side === 0 && mark.id && fits(mark)) kinds.set(mark.id, [...kinds.get(mark.id) ?? [], mark])
  return [...kinds].map(([id, list]) => {
    const [first] = list, body = first.k !== 'razed', { zh, en } = body ? nameOfEscort(id, task) : nameOfPlace(id), [measure, fate] = WORDS[id] ?? ['座', '毁于'], by = list.map(mark => culprit(body ? mark.n : mark.m, task)), share = first.k === 'lost' && first.m! > 50 ? first.m : 0
    if (list.length > 1 && by[0] && by.every(who => who?.zh === by[0]!.zh)) return t(`${zh}没了 ${list.length} ${measure}（${list.map(at).join('、')}），都${fate}${by[0].zh}。`, `${en}, ${list.length} lost (${list.map(at).join(', ')}), mostly to ${by[0].en}.`)
    if (list.length > 1) return t(`${zh}没了 ${list.length} ${measure}：${list.map((mark, k) => `${at(mark)} ${by[k] ? fate + by[k]!.zh : ''}`.trim()).join('，')}。`, `${en}, ${list.length} lost: ${list.map((mark, k) => at(mark) + (by[k] ? ` (mostly ${by[k]!.en})` : '')).join(', ')}.`)
    return by[0] ? t(`${zh}在 ${at(first)} ${fate}${by[0].zh}${share ? `，伤害里有 ${share}% 是它们打的` : ''}。`, `${en} lost at ${at(first)}, mostly to ${by[0].en}${share ? `: ${share}% of the damage` : ''}.`) : t(`${zh}在 ${at(first)} 没了。`, `${en} lost at ${at(first)}.`)
  })
}
/** Places the enemy has taken from the first side. */
function taken({ ledger: { marks }, battle }: Session): Text[] {
  const lost = new Map<number, Mark[]>()
  for (const mark of marks) if (mark.k === 'captured' && mark.side === 1 && mark.m === 0) lost.set(mark.n!, [...lost.get(mark.n!) ?? [], mark])
  return [...lost].map(([index, list]) => { const { zh, en } = siteById.get(battle.contest.sites[index].def.id as SiteKind)!.name; return list.length > 1 ? t(`${zh}丢过 ${list.length} 次，最后一次在 ${at(list[list.length - 1])}。`, `${en} lost ${list.length} times, last at ${at(list[list.length - 1])}.`) : t(`${zh}在 ${at(list[0])} 被敌军夺走。`, `${en} taken by the enemy at ${at(list[0])}.`) })
}
/** A goal with how far it has got, for whoever has not reached it. */
export function shortOf({ text, name = text, done, of, share, left, state }: Goal): Text {
  const { zh, en } = name
  if (of !== undefined) {
    const n = Math.floor(done ?? 0)
    // Some lists count what must not happen too often.
    if (state === 'lost' && n >= of) return t(`「${zh}」到了上限：${n} / ${of}`, `“${en}” reached its limit: ${n} of ${of}`)
    return t(`「${zh}」${state === 'lost' ? '没守住' : '没做完'}：${n} / ${of}`, `“${en}” ${state === 'lost' ? 'was not kept' : 'was not finished'}: ${n} of ${of}`)
  }
  if (share !== undefined && share < 1) { const n = percent(Math.max(0, share)); return state === 'lost' ? t(`「${zh}」没守住`, `“${en}” was not kept`) : t(`「${zh}」停在 ${n}%`, `“${en}” stopped at ${n}%`) }
  if (left && state !== 'lost') return t(`「${zh}」还差 ${clock(Math.ceil(left))}`, `“${en}” was ${clock(Math.ceil(left))} short`)
  return state === 'lost' ? t(`「${zh}」没做到`, `“${en}” was not kept`) : t(`「${zh}」没做完`, `“${en}” was not finished`)
}
/** Words a task gives for its end when something was lost that is neither an escort nor a thing of its own: which entries tell about it. */
const CAUSES: Readonly<Record<string, (mark: Mark) => boolean>> = {
  pits: mark => mark.k === 'razed' && buildById.get(mark.id!)?.role === 'line', radar: mark => mark.k === 'razed' && buildById.get(mark.id!)?.role === 'radar',
}
/** Whether the clock has decided it. Whoever runs out of time was beaten by the clock, whatever else he may have lost on the way. */
export function ranOut({ battle, ledger, plan: { task } }: Session, why?: string): boolean { return ledger.ending === 'task' && !!task && (battle.time >= missionOf(task).limit - .2 || why === 'late' || why === 'short') }
/** Why it ended, for every kind of battle: first whatever has decided it, then who did the most. Where a task was lost for another reason than the core, that one comes first. */
/** The goals a lost task failed at. What is only announced has nothing to count, whoever has to hold out until the end always has some of the time left, and what still stands has not been missed. */
export function missed(goals: readonly Goal[]): Goal[] {
  const open = goals.filter(goal => !goal.extra && goal.state !== 'done' && !(goal.keep && goal.state === 'open')), counted = open.filter(goal => goal.state === 'lost' || goal.of !== undefined || goal.share !== undefined)
  return counted.length ? counted : open
}
export function reasonsOf(session: Session, most = 4): Text[] {
  const { battle, ledger, mission, plan: { purpose } } = session, end = session.end()
  if (!end) return []
  if (purpose === 'endless' && mission) return (mission as Endless).summary().lines.slice(0, most)
  const lines = verdictOf(battle, 0, { how: ledger.ending, watched: purpose === 'watch' || purpose === 'demo' })
  if (!mission || end.won || ledger.ending !== 'task') return lines.slice(0, most)
  const lost = [...gone(session, mark => mark.k === 'lost' || mark.k === 'razed' && isThing(mark.id!)), ...CAUSES[end.why] ? gone(session, CAUSES[end.why]) : [], ...end.why === 'nests' ? taken(session) : []]
  const short = missed(mission.goals()).slice(0, 2).map(shortOf).map(({ zh, en }) => t(zh + '。', en + '.'))
  return [...(ranOut(session, end.why) || !lost.length ? [...short, ...lost] : lost).slice(0, 2), ...lines].slice(0, most)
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
