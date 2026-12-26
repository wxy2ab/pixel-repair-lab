// What a battle was like: the books of a session turned into sentences, moments and numbers, without a screen. Nothing here is guessed.
// Where the books do not show that an order has done something, the report says what is known and leaves it at that; and that one
// decision has decided a battle it never says at all. The same battle taken from a tape gives the same report.
import { advice, COLOURS, culprit, missed, nameOfEscort, nameOfPlace, ranOut, reasonsOf, shortOf } from './after'
import { buildById, IS_GIANT, raceById, researchById, tacticById, unitIndex, UNITS } from './content'
import type { Duties } from './commander'
import { ESCORT, LIVING } from './crowd'
import type { Endless } from './endless'
import { KLASSES } from './klass'
import { BY_GUNS, BY_REST, BY_SPELL, CURVE, type Answer, type Mark } from './ledger'
import { getLevel, LEVEL_COUNT, WHOLE } from './levels'
import type { Hand } from './orders'
import type { End, Session } from './session'
import { siteById } from './sites'
import { SCRIPTS } from './story'
import { VOICES } from './story/voices'
import { missionOf, taskOf } from './tasks'
import { clock } from './text'
import { THINGS } from './things'
import { TURNS, WATCH } from './turns'
import { t, type Klass, type Owner, type RaceId, type Side, type SiteKind, type Text } from './types'

/** Steps of a battle in one second. */
export const SECOND = 30
const time = (step: number) => clock(Math.floor(step / SECOND))
const percent = (share: number) => Math.round(share * 100)
const first = (a: number, b: number) => a < 0 ? b : b < 0 ? a : Math.min(a, b)
const between = (parts: readonly Text[], zh = '，', en = ', ') => t(parts.map(o => o.zh).join(zh), parts.map(o => o.en).join(en))

// ---------------------------------------------------------------- what may be said about a decision
/** How well the books show that an order has done what it was good for: nothing to go by, too late to show anything, in the field without a result, a little, or clearly. */
export type Proof = 'none' | 'late' | 'quiet' | 'some' | 'clear'
/** The one rule for enough evidence. Clear is an order whose own people have felled this much strength of the very enemies they beat, and this share of all
 * the heads of those kinds that have fallen since. Whoever had fewer seconds than `time` in the field and nobody to show for it came too late. */
export const PROOF = { strength: 15, share: .25, time: 20 } as const
export function weigh({ crew, ready, out, foes, right, all, mine }: Pick<Answer, 'crew' | 'ready' | 'out' | 'foes' | 'right' | 'all' | 'mine'>, end: number): Proof {
  const came = crew < 0 ? ready : out
  if (!foes.length) return 'none'
  if (!right) return came < 0 || end - came < PROOF.time * SECOND ? 'late' : 'quiet'
  return mine >= PROOF.strength && right >= all * PROOF.share ? 'clear' : 'some'
}

/** The same order for several buildings at once is one decision; `of` are the numbers of these buildings. */
export interface Decision extends Answer { n: number; of: number[] }
const AT_ONCE = 8 * SECOND
export function decisionsOf(answers: readonly Answer[]): Decision[] {
  const list: Decision[] = []
  for (const a of answers) {
    const same = list.findLast(o => o.def === a.def && o.crew === a.crew && o.by === a.by && (o.before < 0) === (a.before < 0) && (o.s < 0) === (a.s < 0) && a.asked - o.asked <= AT_ONCE)
    if (!same) { list.push({ ...a, foes: [...a.foes], n: 1, of: [a.s] }); continue }
    same.n++; same.of.push(a.s); same.advised ||= a.advised; same.sky ||= a.sky
    for (const key of ['sent', 'felled', 'right', 'mine'] as const) same[key] += a[key]
    // Each of them has counted all that fell since it came into force itself; the one that was first knows the most.
    same.all = Math.max(same.all, a.all)
    for (const key of ['ready', 'out', 'rightAt'] as const) same[key] = first(same[key], a[key])
    for (const kind of a.foes) if (!same.foes.includes(kind)) same.foes.push(kind)
  }
  return list
}
/** Why nobody has marched out of a camp after a change: it was changed once more, it was razed, or the battle was over first. */
function cutShort({ asked, of }: Decision, marks: readonly Mark[]): 'asked' | 'razed' | null {
  const next = of.map(s => marks.find(mark => mark.s === s && mark.t > asked && (mark.k === 'asked' || mark.k === 'razed'))?.k)
  return next.includes(undefined) ? null : next.includes('razed') ? 'razed' : 'asked'
}

// ---------------------------------------------------------------- the report
export type MomentKind = 'scan' | 'swap' | 'out' | 'right' | 'build' | 'raise' | 'learn' | 'cast' | 'raze' | 'place' | 'raid' | 'fell' | 'lost' | 'core' | 'charge' | 'task' | 'duty' | 'send' | 'clash' | 'storm' | 'radio' | 'end'
/** One entry of the time line. Several things that belong together are one moment. */
export interface Moment {
  /** The step it begins with, and the last one that belongs to it. */
  t: number; till: number
  k: MomentKind
  /** Whose it is: who has done it, or who has lost something. */
  side: Owner
  text: Text
  /** What followed from it, or who has done it, in a few words. */
  note?: Text
  /** How much it matters, from 0 to 100. */
  weight: number
  /** The unit, building, tactic or place it is about, by its id. */
  about?: string
  /** Good or bad for the first side. */
  mood: 1 | 0 | -1
}
/** What was known, what was done, what happened then. */
export interface Chain {
  t: number; by: Hand; proof: Proof
  knew: Text; did: Text; then: Text[]
  /** Steps: when it was in force, when the first ones marched out, when the first enemy they beat fell to them; -1 for never. */
  ready: number; out: number; right: number
  /** The unit that was sent, or the tower. */
  about: string
}
export interface Star { name: Text; got: boolean; /** How much is missing. */ short: Text | null }
/** Everything that is counted by kind. `stolen` are the ones the enemy has taken over, `risen` the ones that were set back on their feet; `harm` is what they have taken from troops, `razed` from buildings. */
export interface Row { unit: number; sent: number; fallen: number; risen: number; stolen: number; /** Heads of the other side that have been made to fight for this one. */ taken: number; felled: number; harm: number; razed: number }
export interface Party {
  race: RaceId; name: Text
  rows: Row[]
  sent: number; fallen: number; risen: number; stolen: number; felled: number
  /** How many of those sent have stood inside a place from the beginning, how many stand inside one at the end, and how many have left the field without having fallen: projections that go out. */
  posted: number; inside: number; gone: number
  /** The most heads at once, and what is left at the end. */
  peak: number; last: number
  /** Guards of places it has beaten. */
  guards: number
  /** What shots of the other side have done that were sent back. They keep the kind of whoever fired them, and nobody of that kind fights here. */
  turned: { felled: number; harm: number; razed: number }
  /** What its fallen fell to. */
  fates: { troops: number; towers: number; tactics: number; other: number }
  towers: { felled: number; harm: number; list: { id: string; name: Text; felled: number }[] }
  tactics: { felled: number; harm: number; list: { id: string; name: Text; times: number; felled: number; heads: number; kept: number; mended: number }[] }
  /** Fire and acid on the ground, and the bursts of those who have fallen. */
  rest: { felled: number; harm: number }
}
/** One entry every five seconds, and one for the end. */
export interface Curve { time: number[]; power: [number[], number[]]; heads: [number[], number[]]; core: [number[], number[]] }
export interface Report {
  end: End | null
  /** Whoever has only looked on has no side of his own. */
  watched: boolean
  title: Text
  reasons: Text[]
  stars: Star[]
  /** The star that is missing, or what was missing for a victory. */
  missing: Text | null
  moments: Moment[]
  chains: Chain[]
  curve: Curve
  /** Whether the other core can be harmed at all, and the seconds a gate has to be held. */
  rift: boolean; hold: number
  sides: [Party, Party]
  tips: Text[]
}
export function reportOf(session: Session): Report {
  const { battle, plan: { purpose } } = session, end = session.end(), watched = purpose === 'watch' || purpose === 'demo', stars = starsOf(session), curve = curveOf(session)
  return {
    end, watched, title: titleOfEnd(session), reasons: reasonsOf(session), stars, missing: missingOf(session, stars), moments: momentsOf(session, curve), chains: watched ? [] : chainsOf(session, curve), curve,
    rift: !!battle.config.rift, hold: battle.config.hold && Number.isFinite(battle.config.hold) ? battle.config.hold : 0, sides: [partyOf(session, 0), partyOf(session, 1)], tips: end && !end.won && !watched ? tipsOf(session) : [],
  }
}
const tipsOf = ({ battle, mission, plan: { purpose } }: Session) => (purpose === 'endless' && mission ? (mission as Endless).summary().advice : advice(battle, 0)).slice(0, 3)

// ---------------------------------------------------------------- how it ended
/** What is to be said first: that it is over, and how. */
export function titleOfEnd(session: Session): Text {
  const { battle, plan: { task, purpose }, mission, ledger } = session, end = session.end()
  if (!end) return t('还没打完', 'Not over yet')
  const own = task && task > LEVEL_COUNT ? missionOf(task).ends[end.why] : undefined, winner = raceById.get(battle.sides[battle.winner!].race.id)!.name
  if (own?.zh) return own
  if (purpose === 'endless' && mission) return (mission as Endless).summary().title
  if (purpose === 'watch' || purpose === 'demo') return t(`${COLOURS[battle.winner!].zh}（${winner.zh}）赢了`, `${COLOURS[battle.winner!].en} (${winner.en}) won`)
  if (ledger.ending === 'burnt') return end.won ? t('恒星风暴先烧垮了敌方核心', 'The star storm broke the enemy core first') : t('恒星风暴烧垮了你的核心', 'The star storm burnt down your core')
  if (ledger.ending === 'task') return end.won ? t('任务完成', 'The task is done') : t('任务没完成', 'The task was not done')
  return end.won ? ledger.ending === 'hold' ? t('星门亮了，守住了！', 'The gate is lit. You held it!') : t('敌方核心已攻下！', 'The enemy core has fallen!') : t('核心失守', 'Your core has fallen')
}
/** The three stars of a task, each with what is missing. Other battles have none. */
export function starsOf(session: Session): Star[] {
  const { battle, mission, plan: { task: n } } = session, end = session.end()
  if (!n || !end) return []
  const { sides: [own, foe], config: { hold } } = battle, task = taskOf(n), left = own.core.hp / own.core.max, goals = mission?.goals() ?? [], old = n <= LEVEL_COUNT ? getLevel(n) : null
  const main = (): Text => {
    if (mission) {
      const open = goals.filter(goal => !goal.extra && goal.state !== 'done')
      // Nothing is left of what had to be kept: what is missing is the time it would still have had to stand.
      const gone = ranOut(session, end.why) ? undefined : open.find(goal => goal.keep && goal.share === 0 && goal.left), lost = open.find(goal => goal.state === 'lost')
      if (gone) return t(`还要守 ${clock(Math.ceil(gone.left!))}`, `${clock(Math.ceil(gone.left!))} more to hold`)
      if (lost) return shortOf(lost)
      const work = missed(goals).filter(goal => goal.of !== undefined || goal.share !== undefined), last = work[work.length - 1] ?? open[0], more = work.length - 1
      if (last) return more > 0 ? (({ zh, en }) => t(`${zh}，另外 ${more} 项也没做完`, `${en}, and ${more === 1 ? 'one more goal was' : `${more} more goals were`} not reached either`))(shortOf(last)) : shortOf(last)
    }
    if (own.core.hp <= 0) return hold && Number.isFinite(hold) ? t(`星门充到 ${percent(battle.time / hold)}%，还差 ${clock(Math.ceil(hold - battle.time))}`, `The gate was ${percent(battle.time / hold)}% charged, ${clock(Math.ceil(hold - battle.time))} short`) : t(`敌方核心还剩 ${percent(Math.max(0, foe.core.hp / foe.core.max))}%`, `${percent(Math.max(0, foe.core.hp / foe.core.max))}% of the enemy core was left`)
    return t('没做完', 'Not done')
  }
  const third = (): Text | null => {
    if (old) {
      if (old.config.hold) return t(`被拆 ${own.stats.ruined} 座，多了 ${own.stats.ruined - old.par} 座`, `${own.stats.ruined} buildings lost, ${own.stats.ruined - old.par} too many`)
      const took = Math.floor(battle.time), over = took - old.par
      return over > 0 ? t(`用了 ${clock(took)}，超出 ${clock(over)}`, `It took ${clock(took)}, ${clock(over)} too long`) : t(`用了 ${clock(took)}，只差不到一秒`, `It took ${clock(took)}, too long by less than a second`)
    }
    const extra = goals.find(goal => goal.extra && goal.state !== 'done')
    return extra ? shortOf(extra) : null
  }
  const called = (text: Text, other: Text | undefined, else_: Text) => text.zh ? text : other ?? else_
  // Without a victory there are no other stars, so nothing is missing for them yet.
  return [
    { name: called(task.goal, goals.findLast(goal => !goal.extra && goal.of !== undefined)?.text, t('完成任务', 'The task itself')), got: end.won, short: end.won ? null : main() },
    { name: t(`核心保住 ${WHOLE * 100}%`, `${WHOLE * 100}% of your core left`), got: end.core, short: end.won && !end.core ? t(`核心剩 ${Math.floor(left * 100)}%，差 ${WHOLE * 100 - Math.floor(left * 100)}%`, `${Math.floor(left * 100)}% of the core was left, ${WHOLE * 100 - Math.floor(left * 100)}% short`) : null },
    { name: called(task.third, goals.find(goal => goal.extra)?.text, t('附加目标', 'The extra goal')), got: end.third, short: end.won && !end.third ? third() : null },
  ]
}
function missingOf(session: Session, stars: readonly Star[]): Text | null {
  const end = session.end()
  if (!end || !stars.length) return null
  if (!end.won) return t(`差在哪：${stars[0].short!.zh}`, `What was missing: ${stars[0].short!.en}`)
  const open = stars.filter(star => !star.got).map(star => star.short ?? star.name)
  return open.length ? t(`还差${open.length > 1 ? '两' : '一'}颗星：${open.map(o => o.zh).join('；')}`, `${open.length > 1 ? 'Two stars' : 'One star'} short: ${open.map(o => o.en).join('; ')}`) : null
}

// ---------------------------------------------------------------- numbers
function curveOf({ battle, ledger: { curve } }: Session): Curve {
  const { sides: [a, b], time: now } = battle, out: Curve = { time: [], power: [[], []], heads: [[], []], core: [[], []] }
  const add = (at: number, values: readonly number[]) => { out.time.push(at); values.forEach((v, k) => [out.power, out.heads, out.core][k >> 1][k & 1].push(v)) }
  for (let k = 0; k < curve.length; k += CURVE) add(curve[k], curve.slice(k + 1, k + 7))
  // The end seldom falls on one of the entries, and an entry made just before the last blow would not know of it.
  if (out.time.length && now <= out.time[out.time.length - 1] + .5) for (const list of [out.time, ...out.power, ...out.heads, ...out.core]) list.pop()
  add(Math.round(now * 10) / 10, [Math.round(a.power), Math.round(b.power), a.count, b.count, Math.max(0, a.core.hp / a.core.max), Math.max(0, b.core.hp / b.core.max)])
  return out
}
/** What was left of a core at a step of the battle. */
function coreAt({ time: at, core }: Curve, side: Side, step: number) { const k = at.findLastIndex(seconds => seconds <= step / SECOND); return k < 0 ? 1 : core[side][k] }
function partyOf({ battle, ledger }: Session, side: Side): Party {
  const own = battle.sides[side], { sent, posted, fallen, risen, stolen, downed, harm, fates, marks, felledBy, peak, guards } = ledger, all = (list: ArrayLike<number>) => { let sum = 0; for (let k = 0; k < UNITS.length; k++) sum += list[k]; return sum }
  const books = UNITS.map((_, unit): Row => ({ unit, sent: sent[side][unit] + posted[side][unit], fallen: fallen[side][unit], risen: risen[side][unit], stolen: stolen[side][unit], taken: stolen[1 - side][unit], felled: downed[side][unit], harm: Math.round(harm[side][unit]), razed: Math.round(battle.ledger[side][unit * 3 + 2]) }))
  const was = ({ sent, fallen, risen, stolen, taken }: Row) => sent + fallen + risen + stolen + taken > 0, strange = books.filter(row => !was(row)), of = (key: 'felled' | 'harm' | 'razed') => strange.reduce((sum, row) => sum + row[key], 0)
  const rows = books.filter(was).sort((a, b) => b.sent * UNITS[b.unit].power - a.sent * UNITS[a.unit].power || b.felled - a.felled || a.unit - b.unit)
  const { crowd } = battle, sum = { sent: all(sent[side]) + all(posted[side]), fallen: all(fallen[side]), risen: all(risen[side]) }, inside = battle.contest.sites.reduce((n, site) => site.owner === side ? site.inside.reduce((a, b) => a + b, n) : n, 0)
  let left = 0
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.home[i] === side && crowd.duty[i] !== ESCORT) left++
  const casts = new Map<string, Party['tactics']['list'][number]>()
  for (const { k, side: of, id, m = 0, s = 0 } of marks) if (k === 'cast' && of === side && id) {
    const { name, effect } = tacticById.get(id)!, row = casts.get(id) ?? { id, name, times: 0, felled: 0, heads: 0, kept: 0, mended: 0 }
    row.times++; row.heads += s; row[effect === 'bastion' ? 'kept' : effect === 'mend' ? 'mended' : 'felled'] += Math.round(m)
    casts.set(id, row)
  }
  const [troops, towers, tactics, other] = fates[side]
  return {
    race: own.race.id, name: own.race.name, rows, ...sum, posted: all(posted[side]), inside, gone: Math.max(0, sum.sent + sum.risen - sum.fallen - left - inside), stolen: all(stolen[side]), felled: all(downed[side]) + downed[side][BY_GUNS] + downed[side][BY_SPELL] + downed[side][BY_REST],
    turned: { felled: of('felled'), harm: of('harm'), razed: of('razed') }, peak: Math.max(peak[side], own.count), last: own.count, guards: guards[side], fates: { troops, towers, tactics, other },
    towers: { felled: downed[side][BY_GUNS], harm: Math.round(harm[side][BY_GUNS]), list: Object.entries(felledBy[side]).map(([id, felled]) => ({ id, name: id === '?' ? t('已经毁掉的炮塔', 'Towers that are gone') : nameOfPlace(id), felled })).sort((a, b) => b.felled - a.felled) },
    tactics: { felled: downed[side][BY_SPELL], harm: Math.round(harm[side][BY_SPELL]), list: [...casts.values()] }, rest: { felled: downed[side][BY_REST], harm: Math.round(harm[side][BY_REST]) },
  }
}

// ---------------------------------------------------------------- words for things
const named = (id: string): Text => buildById.get(id)?.name ?? nameOfPlace(id)
const placeName = (session: Session, index: number, id: string): Text => siteById.get(session.battle.contest.sites[index]?.def.id ?? id as SiteKind)?.name ?? t('据点', 'a place')
/** The unit a squad is mostly made of. */
export function unitOf(def: string, crew: number): string {
  const troops = buildById.get(def)?.crews?.[crew]?.troops ?? []
  return troops.reduce((best, o) => UNITS[unitIndex.get(o.unit)!].power * o.count > UNITS[unitIndex.get(best.unit)!].power * best.count ? o : best, troops[0])?.unit ?? def
}
/** Several things of a few kinds: the most frequent ones with their number, the others only as a number. */
function listed(ids: readonly string[], name: (id: string) => Text, most = 3): Text {
  const counts = new Map<string, number>()
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
  const rows = [...counts].sort((a, b) => b[1] - a[1]), rest = rows.slice(most).reduce((sum, [, n]) => sum + n, 0), shown = rows.slice(0, most).map(([id, n]) => { const { zh, en } = name(id); return n > 1 ? t(`${zh} ×${n}`, `${en} ×${n}`) : t(zh, en) })
  return t(shown.map(o => o.zh).join('、') + (rest ? `，还有 ${rest} 座` : ''), shown.map(o => o.en).join(', ') + (rest ? ` and ${rest} more` : ''))
}
/** Up to two kinds of units by name, more of them as a number. */
function kindsOf(foes: readonly number[]): Text {
  const names = foes.map(k => UNITS[k].name), rest = names.length - 2
  return rest > 0 ? t(`${names[0].zh}、${names[1].zh}等 ${names.length} 种`, `${names[0].en}, ${names[1].en} and ${rest} other${rest > 1 ? 's' : ''}`) : between(names, '、')
}
/** What a report of the radar said: how many there were, and what most of them were. */
function force({ id, n = 0, m = 0, s = -1 }: Mark): Text {
  const klass = KLASSES[id as Klass].name, kind = UNITS[s]?.name ?? klass, most = kind === klass ? t('', '') : t(`，其中${kind.zh}最多`, `, mainly ${kind.en}`)
  return !n ? t(`还没看到人，敌方兵营主要在出${kind.zh}`, `nobody out there yet, the enemy camps mostly send ${kind.en}`) : n === 1 ? t(`1 名敌军，是${kind.zh}`, `one enemy, ${kind.en}`)
    : m >= 100 ? t(`${n} 名敌军，全是${klass.zh}${most.zh}`, `${n} enemies, all of them ${klass.en}${most.en}`) : t(`${n} 名敌军，主力是${klass.zh}，占 ${m}%${most.zh}`, `${n} enemies, main force ${klass.en}, ${m}%${most.en}`)
}
const DUTIES: Readonly<Record<keyof Duties, Text>> = { base: t('建造', 'the base'), crews: t('换编', 'squads'), sites: t('资源点', 'places'), tactics: t('战术', 'tactics') }

// ---------------------------------------------------------------- the time line
/** Marks of the same kind that follow each other closely, in the order in which they began. */
function bundles(marks: readonly Mark[], seconds: number, same: (a: Mark, b: Mark) => boolean): Mark[][] {
  const list: Mark[][] = []
  for (const mark of marks) {
    const there = list.findLast(bundle => mark.t - bundle[bundle.length - 1].t <= seconds * SECOND && mark.t - bundle[0].t <= seconds * SECOND * 3 && same(bundle[0], mark))
    if (there) there.push(mark); else list.push([mark])
  }
  return list
}
/** Seconds in which an army melts away, the least share of it, and the least strength that is worth a word. */
const CLASH = { span: 3, share: .35, least: 40, apart: 40, most: 3 } as const

export function momentsOf(session: Session, curve = curveOf(session)): Moment[] {
  const { battle, ledger, plan, radio, mission, given } = session, { marks } = ledger, { task = 0, purpose } = plan, watched = purpose === 'watch' || purpose === 'demo', last = battle.ticks, list: Moment[] = []
  const who = (side: Owner, by?: Hand): Text => side === 2 ? t('中立守军', 'The guards') : watched ? COLOURS[side] : side ? t('敌军', 'The enemy') : by === 'aide' ? t('副官', 'Your aide') : t('你', 'You')
  const whose = (side: Side): Text => watched ? t(`${COLOURS[side].zh}的`, `${COLOURS[side].en}’s `) : side ? t('敌方', 'the enemy’s ') : t('你的', 'your ')
  /** From the point of view of the first side: what happens to the other one is good. */
  const mood = (side: Owner, good: boolean): Moment['mood'] => side === 2 ? 0 : (side === 0) === good ? 1 : -1
  const add = (k: MomentKind, at: Mark | readonly Mark[] | number, side: Owner, weight: number, text: Text, more: Partial<Moment> = {}) => {
    const [from, till] = typeof at === 'number' ? [at, at] : Array.isArray(at) ? [(at as Mark[])[0].t, (at as Mark[])[at.length - 1].t] : [(at as Mark).t, (at as Mark).t]
    list.push({ t: Math.max(0, Math.min(last, from)), till: Math.max(0, Math.min(last, till)), k, side, text, weight: Math.max(0, Math.min(100, Math.round(weight))), mood: 0, ...more })
  }
  const of = (k: Mark['k']) => marks.filter(mark => mark.k === k)

  // ---- what the radar said: the first report, and every one that shows another main force
  const before: (string | undefined)[] = [undefined, undefined]
  for (const mark of of('scan')) {
    const side = mark.side as Side, { id, n = 0, s: unit = -1 } = mark, news = before[side] !== id
    if (side && !watched || !id) continue
    const saw = force(mark), radar = watched ? t(`${COLOURS[side].zh}的雷达`, `${COLOURS[side].en}’s radar`) : t('雷达', 'Radar')
    add('scan', mark, side, before[side] === undefined ? 50 : news ? 44 : 10, t(`${radar.zh}${n ? '看到 ' : ''}${saw.zh}`, `${radar.en}: ${saw.en}`), { about: UNITS[unit]?.id })
    before[side] = id
  }

  // ---- squads that change, and what answers the enemy
  for (const o of decisionsOf(ledger.answers)) {
    const def = buildById.get(o.def)!, crew = def.crews?.[o.crew], counts = o.foes.length > 0, unit = unitOf(o.def, o.crew), actor = who(0, o.by), name = crew?.name ?? def.name
    if (o.before >= 0 && crew) {
      const note = o.s < 0 ? t('没换完就改了主意', 'Called off before it was done')
        : o.ready < 0 ? t('战斗结束时还没换完', 'The battle was over before it was done')
        : t(`${time(o.ready)} 生效` + (o.out < 0 ? cutShort(o, marks) === 'asked' ? '，没出过人又换了' : '，没等到出场' : `，${time(o.out)} 第一批出场`),
          `In force at ${time(o.ready)}` + (o.out < 0 ? cutShort(o, marks) === 'asked' ? ', changed again before anybody marched out' : ', but nobody marched out in time' : `, first ones out at ${time(o.out)}`))
      add('swap', o.asked, 0, (o.s < 0 ? 14 : counts || o.advised ? 68 : 46) - (o.by === 'aide' ? 12 : 0), t(`${actor.zh}把${o.n > 1 ? ` ${o.n} 座` : ''}${def.name.zh}换成「${crew.name.zh}」`, `${actor.en} changed ${o.n > 1 ? `${o.n} × ` : ''}${def.name.en} to “${crew.name.en}”`), { note, about: unit })
    }
    if (!counts || o.s < 0) continue
    if (crew && o.out >= 0) add('out', o.out, 0, o.before >= 0 ? 42 : 16, t(`「${crew.name.zh}」第一批${UNITS[unitIndex.get(unit)!].name.zh}出场`, `The first of “${crew.name.en}” marched out: ${UNITS[unitIndex.get(unit)!].name.en}`), { about: unit })
    const right = o.rightAt >= 0 && ledger.marks.find(mark => mark.k === 'right' && mark.t === o.rightAt && mark.id === o.def)
    if (right) add('right', o.rightAt, 0, o.before >= 0 || def.role === 'flak' ? 58 : 26, t(`「${name.zh}」放倒了第一个${UNITS[right.m!].name.zh}`, `“${name.en}” brought down its first ${UNITS[right.m!].name.en}`), { about: crew ? unit : o.def, mood: 1 })
  }
  for (const bundle of bundles(of('asked').filter(mark => mark.side === 1), 8, (a, b) => a.id === b.id && a.n === b.n)) {
    const [{ id, n = 0 }] = bundle, def = buildById.get(id!)!, crew = def.crews?.[n]
    if (crew) add('swap', bundle, 1, 28, t(`${who(1).zh}把${bundle.length > 1 ? ` ${bundle.length} 座` : ''}${def.name.zh}换成「${crew.name.zh}」`, `${who(1).en} changed ${bundle.length > 1 ? `${bundle.length} × ` : ''}${def.name.en} to “${crew.name.en}”`), { about: unitOf(id!, n) })
  }

  // ---- buildings: what went up, what grew, what was learned, what is gone
  for (const bundle of bundles(of('built').filter(mark => mark.by !== 'mission'), 10, (a, b) => a.side === b.side && a.by === b.by)) {
    const [{ side, by }] = bundle, radar = bundle.some(mark => buildById.get(mark.id!)?.role === 'radar'), own = side === 0
    add('build', bundle, side, radar && own ? 42 : own ? 18 : 8, (o => t(`${who(side, by).zh}造了${o.zh}`, `${who(side, by).en} built: ${o.en}`))(listed(bundle.map(mark => mark.id!), named)), { about: bundle.find(mark => buildById.get(mark.id!)?.role === 'radar')?.id ?? bundle[0].id })
  }
  for (const bundle of bundles(of('raised').filter(mark => mark.by !== 'mission'), 10, (a, b) => a.side === b.side && a.id === b.id && a.by === b.by)) {
    const [{ side, by, id }] = bundle, level = Math.max(...bundle.map(mark => mark.n ?? 0)), core = id === 'core', { zh, en } = named(id!)
    add('raise', bundle, side, core ? side ? 26 : 38 : side ? 6 : 12, t(`${who(side, by).zh}把${zh}升到 ${level} 级`, `${who(side, by).en} raised ${core ? 'the core' : en} to level ${level}`), { about: id })
  }
  for (const mark of of('learned')) { const def = researchById.get(mark.id!), side = mark.side as Side; if (def) add('learn', mark, side, side ? 8 : def.radar ? 28 : 20, t(`${watched || side ? who(side).zh : ''}练成「${def.name.zh}」`, `${watched || side ? who(side).en + ' learned' : 'Learned'}: ${def.name.en}`), { about: mark.id }) }
  const thing = (id: string) => id in THINGS && !buildById.has(id)
  for (const bundle of bundles(of('razed').filter(mark => mark.id !== 'core'), 10, (a, b) => a.side === b.side && thing(a.id!) === thing(b.id!))) {
    const [{ side, id }] = bundle, tasks = thing(id!), what = listed(bundle.map(mark => mark.id!), named), by = [...new Set(bundle.map(mark => mark.m))].slice(0, 2).flatMap(m => culprit(m, task, side !== 0 || watched) ?? []), role = Math.max(...bundle.map(mark => ({ radar: 66, giants: 54, vehicles: 50 } as Record<string, number>)[buildById.get(mark.id!)?.role ?? ''] ?? 42))
    add('raze', bundle, side, tasks ? side === 0 ? 90 : 60 : side === 0 ? role + Math.min(14, (bundle.length - 1) * 5) : 28 + Math.min(16, (bundle.length - 1) * 4), side === 2 ? t(`${what.zh}没了`, `Gone: ${what.en}`) : side === 0 && !watched ? t(`你失去了${what.zh}`, `You lost: ${what.en}`) : t(`${whose(side).zh}${what.zh}被拆掉`, `${watched ? COLOURS[side].en : 'The enemy'} lost: ${what.en}`),
      { about: id, mood: mood(side, false), ...by.length && { note: t(`主要是${by.map(o => o.zh).join('和')}打的`, `Mostly by ${by.map(o => o.en).join(' and ')}`) } })
  }

  // ---- tactics and what they brought about
  for (const mark of of('cast')) {
    const { side, id, by, m = 0, s: heads = 0 } = mark, def = tacticById.get(id!)
    if (!def || side === 2) continue
    const n = Math.round(m), felled = n ? t(`放倒 ${n} 个`, `${n} felled`) : t('一个也没放倒', 'Nobody felled')
    const note = def.effect === 'bastion' ? n ? t(`挡下 ${n} 点伤害`, `${n} damage kept off`) : t('没有挡到什么', 'There was nothing to keep off')
      : def.effect === 'mend' ? t(`回了 ${n} 点血`, `${n} health given back`)
      : def.effect === 'drop' ? t(`来了 ${heads} 人，${felled.zh}`, `${heads} came with it. ${felled.en}`)
      : def.effect === 'frenzy' ? t(`持续期间全军${n ? `放倒 ${n} 个` : '一个也没放倒'}`, `While it lasted the whole army felled ${n || 'nobody'}`) : felled
    const force = def.effect === 'bastion' ? m / 200 : def.effect === 'mend' ? m / 500 : def.effect === 'frenzy' ? m * .15 : m * 1.5
    add('cast', mark, side, (side ? 24 : 32) + Math.min(34, force), t(`${who(side, by).zh}放了「${def.name.zh}」`, `${who(side, by).en} used ${def.name.en}`), { note, about: id, mood: n ? mood(side, true) : 0 })
  }

  // ---- places
  for (const mark of of('captured')) {
    const { side, n = -1, m: former = 2 } = mark, { zh, en } = placeName(session, n, mark.id!), own = side === 0
    if (side === 2) continue
    add('place', mark, side, own ? former === 1 ? 54 : 40 : former === 0 ? 64 : 24, former === 1 - side ? t(watched || own ? `${who(side).zh}从${watched ? COLOURS[former as Side].zh : '敌军'}手里夺下${zh}` : `${zh}被敌军夺走`, `${who(side).en} took the ${en.toLowerCase()} from ${watched ? COLOURS[former as Side].en : own ? 'the enemy' : 'you'}`) : t(`${who(side).zh}占下${zh}`, `${who(side).en} took the ${en.toLowerCase()}`), { about: mark.id, mood: mood(side, true) })
  }
  for (const mark of of('repelled')) {
    const { side: holder, n = -1, m: beaten = 0 } = mark, { zh, en } = placeName(session, n, mark.id!), own = beaten === 0
    add('raid', mark, beaten as Side, own ? 46 : holder === 0 ? 44 : 10, t(`${watched ? COLOURS[beaten as Side].zh : own ? '你' : '敌军'}去${zh}的小队被打退`, `${watched ? `${COLOURS[beaten as Side].en}’s` : own ? 'Your' : 'The enemy’s'} party was beaten back from the ${en.toLowerCase()}`), { about: mark.id, mood: mood(beaten as Side, false) })
  }

  // ---- whoever is big enough to be told by name, and what a task had to protect
  const lost = of('lost'), gone = (mark: Mark) => lost.some(o => o.t === mark.t && o.id === mark.id)
  for (const bundle of bundles(of('fell').filter(mark => !gone(mark)), 9, (a, b) => a.side === b.side && a.id === b.id)) {
    const [{ side, id }] = bundle, unit = unitIndex.get(id!)!, { zh, en } = UNITS[unit].name, own = side === 0, n = bundle.length,
      by = [...new Set(bundle.map(mark => mark.n))].slice(0, 2).flatMap(k => k === undefined || k < 0 ? [] : [UNITS[k].name]), giant = IS_GIANT[unit]
    add('fell', bundle, side, giant ? own ? 62 : 64 : 26 + Math.min(20, UNITS[unit].power * n / 6),
      watched || own ? t(`${watched ? COLOURS[side as Side].zh : '你'}失去 ${n} 个${zh}`, `${watched ? COLOURS[side as Side].en : 'You'} lost ${en}${n > 1 ? ` ×${n}` : ''}`) : t(`放倒 ${n} 个${zh}`, `Brought down: ${en}${n > 1 ? ` ×${n}` : ''}`),
      { about: id, mood: mood(side, false), ...by.length && { note: t(`出手的是${by.map(o => o.zh).join('和')}`, `By ${by.map(o => o.en).join(' and ')}`) } })
  }
  const fate = ({ side, n, m = 0 }: Mark): Text | undefined => { const by = culprit(n, task, side !== 0 || watched); return by ? m > 50 ? t(`伤害里有 ${m}% 是${by.zh}打的`, `${m}% of the damage was done by ${by.en}`) : t(`伤它最多的是${by.zh}`, `Hurt most by ${by.en}`) : undefined }

  // ---- what the task had to tell
  const words = purpose === 'endless' ? WATCH : TURNS[task] ?? {}, script = SCRIPTS.get(task), took = purpose === 'endless' && mission ? (mission as Endless).summary().took : []
  const told = bundles(of('task'), 9, (a, b) => a.id === b.id && (a.n ?? 1) !== (b.n ?? 1)), merged = new Set<Mark>()
  for (const bundle of told) {
    const mark = bundle[bundle.length - 1], turn = words[mark.id!], near = (o: Mark) => Math.abs(o.t - mark.t) <= 3
    const escort = lost.find(near), ruin = mark.id === 'lost' || mark.id === 'hurt' ? escort : undefined, wreck = marks.find(o => o.k === 'razed' && near(o) && thing(o.id!))
    // A word that is missing in the table is told with what the people of the task have said to it. Whoever has not said a thing leaves it out.
    const call = turn ? undefined : script?.calls.findLast(o => o.when.on === 'task' && o.when.id === mark.id && (o.when.n ?? 1) <= (mark.n ?? 1) && radio.has(o.id)), line = call?.lines[0]
    if (!turn && !line) continue
    if (ruin) merged.add(ruin)
    const note = ruin ? fate(ruin) : wreck?.m !== undefined ? (o => o && t(`主要是${o.zh}打的`, `Mostly by ${o.en}`))(culprit(wreck.m, task, wreck.side !== 0 || watched)) ?? undefined : mark.id === 'take' ? took.find(o => o.wave === mark.n)?.name : undefined
    add('task', bundle, mark.side, turn ? turn[0] : 46, turn ? turn[1](mark.n ?? 1) : t(VOICES[line!.who].name.zh + (line!.who === 'narrator' ? '' : '：') + line!.say.zh, VOICES[line!.who].name.en + (line!.who === 'narrator' ? '' : ': ') + line!.say.en), { about: mark.id, ...note && { note } })
  }
  for (const mark of lost) if (!merged.has(mark)) {
    const { zh, en } = nameOfEscort(mark.id!, task), own = mark.side === 0
    // Heavies of the enemy that a task has marked are told by the task itself.
    if (own || !of('task').some(o => Math.abs(o.t - mark.t) <= 3)) add('lost', mark, mark.side, own ? 88 : 60, own ? t(`${zh}没了`, `${en} lost`) : t(`放倒了带标记的${zh}`, `Marked ${en} brought down`), { about: mark.id, mood: mood(mark.side, false), ...fate(mark) && { note: fate(mark) } })
  }

  // ---- cores, gates and the star
  for (const bundle of bundles(of('core'), 12, (a, b) => a.side === b.side)) {
    const [{ side, n: first }] = bundle, end = bundle[bundle.length - 1], low = end.n!, weight = low >= 75 ? 58 : low >= 50 ? 72 : low >= 30 ? 82 : 88, seconds = Math.round((end.t - bundle[0].t) / SECOND), { zh, en } = whose(side as Side)
    add('core', bundle, side, side ? weight - 8 : weight, t(`${zh}核心跌破 ${first}%` + (low < first! ? seconds ? `，${seconds} 秒后跌破 ${low}%` : `，紧接着跌破 ${low}%` : ''), `${en.replace(/^./, c => c.toUpperCase())}core fell below ${first}%` + (low < first! ? seconds ? ` and, ${seconds} s later, below ${low}%` : ` and at once below ${low}%` : '')), { about: 'core', mood: mood(side, false) })
  }
  for (const mark of of('charge')) if (mark.n! < 100) add('charge', mark, 0, 34 + mark.n! / 10, t(`星门充到 ${mark.n}%`, `The gate was ${mark.n}% charged`), { mood: 1 })
  const { storm, burning } = battle.sky
  if (storm < battle.time) add('storm', Math.round(storm * SECOND), 2, 54, t('恒星风暴来了，建筑越来越脆', 'The star storm came, and buildings grew weaker and weaker'))
  if (burning < battle.time) add('storm', Math.round(burning * SECOND), 2, 58, t('两座核心都开始被灼烧', 'Both cores began to burn'))

  // ---- the moments in which an army melts away
  const { time: at, power } = curve, falls: { k: number; side: Side; lost: number }[] = []
  for (let k = 0; k + CLASH.span < at.length; k++) for (const side of [0, 1] as const) { const full = power[side][k], drop = full - power[side][k + CLASH.span]; if (drop >= CLASH.least && drop >= full * CLASH.share) falls.push({ k, side, lost: drop }) }
  // The curve counts in tenths of a second, so its last entry may lie a step beyond the end.
  const chosen: typeof falls = [], stepAt = (k: number) => Math.min(last, Math.round(at[k] * SECOND))
  for (const fall of falls.sort((a, b) => b.lost - a.lost)) if (chosen.length < CLASH.most && !chosen.some(o => Math.abs(at[o.k] - at[fall.k]) < CLASH.apart)) chosen.push(fall)
  for (const { k, side } of chosen) {
    const other = (1 - side) as Side, till = k + CLASH.span, [a, b] = [side, other].map(o => [power[o][k], power[o][till]]), [x, y] = [side, other].map(o => watched ? COLOURS[o] : o ? t('敌军', 'the enemy') : t('你', 'you')), seconds = Math.round(at[till] - at[k])
    list.push({ t: stepAt(k), till: stepAt(till), k: 'clash', side, weight: side ? 64 : 70, mood: mood(side, false), text: t(`${seconds} 秒里${x.zh}的兵力从 ${a[0]} 掉到 ${a[1]}`, `Within ${seconds} s ${x.en} went from ${a[0]} strength to ${a[1]}`), note: t(`${y.zh}从 ${b[0]} 到 ${b[1]}`, `${y.en.replace(/^./, c => c.toUpperCase())} went from ${b[0]} to ${b[1]}`) })
  }

  // ---- what the player has handed over or sent out, and what people said
  if (!watched) {
    let held: Duties = { base: false, sites: false, tactics: false, crews: false, ...plan.aide.duties }
    for (const { t: step, by, o } of given) {
      if (o.k === 'duty') {
        const now = o.duties, was = held, keys = Object.keys(DUTIES) as (keyof Duties)[], over = keys.filter(key => now[key] && !was[key]), back = keys.filter(key => !now[key] && was[key]), told = (list: (keyof Duties)[]) => between(list.map(key => DUTIES[key]), '、')
        if (over.length) add('duty', step, 0, 48, over.length === keys.length ? t('你把指挥全交给了副官', 'You handed everything over to your aide') : t(`你把${told(over).zh}交给了副官`, `You handed over to your aide: ${told(over).en}`))
        if (back.length) add('duty', step, 0, 46, t(`你收回了${told(back).zh}`, `You took back: ${told(back).en}`))
        held = { ...now }
      } else if (by !== 'mission' && (o.k === 'send' || o.k === 'hunt')) { const { zh, en } = placeName(session, o.site, 'ore'); add('send', step, 0, 15, o.k === 'send' ? t(`你派 ${o.force} 兵力去${zh}`, `You sent ${o.force} strength to the ${en.toLowerCase()}`) : t(`你让主力去打${zh}`, `You turned the main army against the ${en.toLowerCase()}`), { about: battle.contest.sites[o.site]?.def.id }) }
      else if (o.k === 'chest') add('duty', step, 0, 60, t('你打开了核心后面的箱子', 'You opened the chest behind the core'))
    }
  }
  for (const { t: step, id } of radio.heard) { const line = radio.callOf(id)?.lines[0]; if (line) add('radio', step, 2, 5, t(line.who === 'narrator' ? line.say.zh : `${VOICES[line.who].name.zh}：${line.say.zh}`, line.who === 'narrator' ? line.say.en : `${VOICES[line.who].name.en}: ${line.say.en}`), { about: line.who }) }
  if (session.over) add('end', last, battle.winner!, 100, titleOfEnd(session), { mood: watched ? 0 : battle.winner ? -1 : 1 })
  return list.map((moment, k) => ({ moment, k })).sort((a, b) => a.moment.t - b.moment.t || Number(a.moment.k === 'end') - Number(b.moment.k === 'end') || b.moment.weight - a.moment.weight || a.k - b.k).map(o => o.moment)
}
/** The moments that matter most, in their order. Whatever happens close to one that has been chosen already has to matter a little more. */
export function weighty(moments: readonly Moment[], most = 14): Moment[] {
  const left = moments.filter(o => o.weight >= 24), chosen: Moment[] = [], close = (a: Moment, b: Moment) => Math.abs(a.t - b.t) < 6 * SECOND
  while (chosen.length < most && left.length) {
    let best = 0, high = -Infinity
    left.forEach((moment, k) => { const worth = moment.weight - 9 * chosen.filter(o => close(o, moment)).length - 7 * chosen.filter(o => o.k === moment.k && o.side === moment.side).length; if (worth > high) { high = worth; best = k } })
    chosen.push(...left.splice(best, 1))
  }
  return moments.filter(moment => chosen.includes(moment))
}

// ---------------------------------------------------------------- decisions
const RANK: Readonly<Record<Proof, number>> = { clear: 3, late: 2, quiet: 2, some: 1, none: 0 }, IDLE: ReadonlySet<Proof> = new Set<Proof>(['late', 'none'])
/** The decisions of the player and of his aide against what the enemy had sent, with what became of them. */
export function chainsOf(session: Session, curve = curveOf(session), most = 5): Chain[] {
  const { battle, ledger: { answers, marks, lowest } } = session, { ticks } = battle, scans = marks.filter(mark => mark.k === 'scan' && mark.side === 0 && mark.id)
  // A squad that was changed again before it had sent anybody is no decision any more.
  const all = decisionsOf(answers).filter(o => o.s >= 0 && (o.foes.length > 0 || o.before >= 0 && o.main !== null) && (o.crew < 0 || o.out >= 0 || cutShort(o, marks) !== 'asked')).map(o => ({ o, proof: weigh(o, ticks) }))
  // Whatever came too late in a battle that was won all the same is worth telling only when there is nothing else.
  const told = all.filter(({ proof }) => battle.winner !== 0 || !IDLE.has(proof)), list = told.length ? told : all
  // What the player has decided himself comes before what his aide has done for him.
  const rank = ({ o, proof }: typeof list[number]) => RANK[proof] + (o.by === 'aide' ? 0 : 1.5)
  const chosen = new Set([...list].sort((a, b) => rank(b) - rank(a) || b.o.mine - a.o.mine || Number(b.o.before >= 0) - Number(a.o.before >= 0) || a.o.asked - b.o.asked).slice(0, most))
  return list.filter(one => chosen.has(one)).map(({ o, proof }): Chain => {
    const def = buildById.get(o.def)!, crew = def.crews?.[o.crew], tower = !crew, came = tower ? o.ready : o.out, kinds = kindsOf(o.foes), report = scans.findLast(mark => mark.t <= o.asked), then: Text[] = []
    const klass = (id: string) => KLASSES[id as Klass].name
    const saw = !session.plan.endless && report && force(report), knew = saw ? t(`${time(report.t)} 的雷达：${saw.zh}`, `Radar at ${time(report.t)}: ${saw.en}`)
      : o.main && session.plan.endless ? t(`预告说，主力是${klass(o.main).zh}`, `The forecast: main force ${klass(o.main).en}`)
      : o.main ? t(`开战前的消息：敌军主力是${klass(o.main).zh}`, `Word before the battle: main force ${klass(o.main).en}`) : t('那时还没有雷达报告', 'No radar had reported yet')
    const actor = o.by === 'aide' ? t('副官', 'Your aide') : o.by === 'advice' ? t('你照雷达的建议', 'As the radar advised, you') : t('你', 'You'), good = o.foes.length ? t(`，它克制${kinds.zh}`, `, which beats ${kinds.en}`) : t('，那时看到的敌军它并不克制', ', which beats none of those that had been seen')
    const place = `${o.n > 1 ? ` ${o.n} 座` : ''}`, count = o.n > 1 ? `${o.n} × ` : ''
    const did = tower ? t(`${actor.zh}造了${place}${def.name.zh}${good.zh}`, `${actor.en} built ${count}${def.name.en}${good.en}`) : o.before < 0 ? t(`${actor.zh}造了${place}${def.name.zh}，出「${crew.name.zh}」${good.zh}`, `${actor.en} built ${count}${def.name.en} for “${crew.name.en}”${good.en}`)
      : t(`${actor.zh}把${place}${def.name.zh}换成「${crew.name.zh}」${good.zh}`, `${actor.en} changed ${count}${def.name.en} to “${crew.name.en}”${good.en}`)
    if (!tower && o.out < 0 && cutShort(o, marks) === 'razed') then.push(t('第一批人还没出场，兵营就被拆了', 'The camp was razed before anybody marched out'))
    else if (!tower && o.ready < 0) then.push(t('还没换完，战斗就结束了', 'The battle was over before the change was done'))
    else if (!tower && o.out < 0) then.push(t(`${time(o.ready)} 生效，第一批人还没出场，战斗就结束了`, `In force at ${time(o.ready)}, but the battle was over before anybody marched out`))
    else {
      const start = tower ? t(`${time(o.ready)} 造好`, `Up at ${time(o.ready)}`) : o.before < 0 ? t(`${time(o.out)} 第一批出场，一共派出 ${o.sent} 人`, `First ones out at ${time(o.out)}, ${o.sent} sent in all`) : t(`${time(o.ready)} 生效，${time(o.out)} 第一批出场，一共派出 ${o.sent} 人`, `In force at ${time(o.ready)}, first ones out at ${time(o.out)}, ${o.sent} sent in all`)
      // Whoever changes sides or belongs to a place may be counted among the felled, but not among the enemies of that kind.
      const all = Math.max(o.all, o.right), share = percent(o.right / Math.max(1, all)), those = o.foes.length > 1 ? '这几种敌军' : UNITS[o.foes[0]]?.name.zh ?? ''
      then.push(start, proof === 'none' ? t(`放倒 ${o.felled} 个敌军`, `They felled ${o.felled}`)
        : proof === 'late' ? t(`${Math.max(1, Math.round((ticks - came) / SECOND))} 秒后战斗就结束了，它没放倒过${those}`, `The battle was over ${Math.max(1, Math.round((ticks - came) / SECOND))} s later, and it had felled none of these`)
        : proof === 'quiet' ? all ? t(`${those}那之后倒下 ${all} 个，没有一个是它放倒的`, `${all} of these fell from then on, none of them to it`) : t(`那之后没有${those}倒下过`, 'None of these fell from then on')
        : t(o.foes.length > 1 ? `放倒${those} ${o.right} 个，占同期倒下的 ${share}%` : `放倒 ${o.right} 个${those}，占同期倒下的 ${share}%`, `It felled ${o.right} of these, ${share}% of all that fell from then on`))
    }
    if (came >= 0 && proof !== 'late') {
      const from = coreAt(curve, 0, came), to = Math.max(0, battle.sides[0].core.hp / battle.sides[0].core.max), [a, b] = [percent(from), percent(to)]
      then.push(lowest[0] === 1 ? t('你的核心始终没掉血', 'Your core never lost anything') : a === b ? t(`那时和结束时，你的核心都是 ${b}%`, `Your core stood at ${b}% then and at the end`) : t(`从那时到结束，你的核心从 ${a}% ${b < a ? '掉' : '回'}到 ${b}%`, `From then to the end your core went from ${a}% to ${b}%`))
      // Only whoever was set against the main force has a say in what became of it.
      const later = scans.filter(mark => mark.t > came), turned = later.find(mark => mark.id !== o.main), final = later[later.length - 1]
      if (o.main && o.foes.some(k => UNITS[k].klass === o.main) && final) then.push(turned ? t(`${time(turned.t)} 起，雷达看到的主力换成了${klass(turned.id!).zh}`, `From ${time(turned.t)} on the radar saw another main force: ${klass(turned.id!).en}`) : t(`到 ${time(final.t)} 的最后一次扫描，敌军主力还是${klass(o.main).zh}，占 ${final.m}%`, `At the last sweep, ${time(final.t)}, the main force was still ${klass(o.main).en}, ${final.m}%`))
    }
    return { t: o.asked, by: o.by, proof, knew, did, then, ready: o.ready, out: came, right: o.rightAt, about: crew ? unitOf(o.def, o.crew) : o.def }
  })
}
