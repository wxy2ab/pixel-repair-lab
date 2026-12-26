// What the training ground says about two trials. Every number comes out of the books of `lab.ts`, and no sentence says more than they do:
// one trial is one throw of the dice, and whoever wins a duel need not win a battle. No picture in here, so all of it is tested headless.
import { unitIndex, UNITS } from '../../content'
import { WEAK } from '../../crowd'
import { better, campOf, causesOf, EVEN, INBORN, margin, measured, mendedOf, type Books, type Cause, type KindBook, type Outcome, type Setup, type Who } from '../../lab'
import { t, type RaceDef, type Text } from '../../types'

export interface Pair { setup: Setup; a: Outcome; b: Outcome }
export const otherOf = (who: Who): Who => who === 'a' ? 'b' : 'a'
/** For English, which minds whether there is one or more. */
export const count = (n: number, one: string, more = one + 's') => `${n}\u00a0${n === 1 ? one : more}`
export const twins = ({ a, b }: Setup) => a.crew === b.crew && a.level === b.level && a.rank === b.rank

// ---------------------------------------------------------------- numbers
export const percent = (v: number) => v > 0 && v < .005 ? '<1%' : Math.round(v * 100) + '%'
/** What a weapon makes of an armour. */
export const times = (v: number) => '×' + (v >= 9.95 ? String(Math.round(v)) : v < .1 ? v.toFixed(2) : v.toFixed(1))
/** Large numbers in groups of three, small ones with a decimal. */
export const amount = (v: number) => v < 20 && v % 1 > .05 && v % 1 < .95 ? v.toFixed(1) : String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',')
export const seconds = (v: number) => String(v < 10 && v % 1 > .05 ? v.toFixed(1) : Math.round(v))
export const lasted = (v: number): Text => t(`${seconds(v)} 秒`, `${seconds(v)} s`)
const nought = (n: number, zh: string, en: string): Text => n ? t(String(n), String(n)) : t(zh, en)
/** A share that is small beside another one. Nothing is only said where it is nothing. */
const low = (v: number, none: string, hardly: string, only: string) => v <= 0 ? none : v < .01 ? hardly : only + percent(v)
const nameOfUnit = (type: number) => UNITS[type].name

// ---------------------------------------------------------------- who and how it ended
/** What tells a squad apart from another one of the same kind: camp level, drill, or both. No number stands alone at the start of a line. */
function oddsOf(setup: Setup, who: Who | 'foe'): Text[] {
  if (who === 'foe') return []
  const team = setup[who], rival = setup[otherOf(who)]
  return team.crew !== rival.crew ? [] : [...team.level === rival.level ? [] : [t(`${team.level} 级兵营`, `camp level\u00a0${team.level}`)], ...team.rank === rival.rank ? [] : [team.rank ? t(`练过 ${team.rank} 级`, `drill\u00a0${team.rank}`) : t('没练过', 'no drill')]]
}
const listed = (odds: readonly Text[]): Text => t(odds.map(o => o.zh).join('、'), odds.map(o => o.en).join(', '))
/** What a squad is called. If both are of the same kind the name says what tells them apart. */
export function nameOf(setup: Setup, who: Who | 'foe'): Text {
  const { name } = campOf(setup[who]).crew, odds = oddsOf(setup, who), { zh, en } = listed(odds)
  return odds.length ? t(`${zh}的${name.zh}`, `${name.en} (${en})`) : name
}
/** The same where there is little room, and the letter stands beside it. */
export const shortOf = (setup: Setup, who: Who | 'foe'): Text => { const odds = oddsOf(setup, who); return odds.length ? capital(listed(odds)) : nameOf(setup, who) }
/** The same inside a sentence. With two differences the name gets too long to be read twice, so the letter does, explained once. */
function callOf(setup: Setup, who: Who): { first: Text; then: Text } {
  const odds = oddsOf(setup, who), { zh, en } = listed(odds), letter = who.toUpperCase(), name = nameOf(setup, who)
  return odds.length > 1 ? { first: t(`${letter} 队（${zh}）`, `${letter} (${en})`), then: t(`${letter} 队`, letter) } : { first: name, then: name }
}
/** How a trial ended, in a word and in a line. */
export function endOf({ winner, end, seconds: at, contact, sides: [own, foe] }: Outcome): { word: Text; line: Text; tone: 'good' | 'bad' | 'even' } {
  const { zh, en } = lasted(at)
  if (winner === 0) return { word: t('守住了阵地', 'Held the ground'), line: t(`${zh}后敌人全部倒下`, `All enemies down after ${en}`), tone: 'good' }
  if (winner === 1) return { word: t('没守住', 'Lost the ground'), line: t(`${zh}后全队倒下`, `All of them down after ${en}`), tone: 'bad' }
  if (end === 'both') return { word: t('两败俱伤', 'Nobody left'), line: t(`${zh}后两边都没人了`, `Both sides gone after ${en}`), tone: 'even' }
  if (end === 'time') return { word: t('没分出胜负', 'No decision'), line: t(`打满 ${zh}，两边都还有人`, `Both sides still standing after ${en}`), tone: 'even' }
  if (contact < 0 || own.first < 0 && foe.first < 0) return { word: t('没打起来', 'They never met'), line: t('谁也没碰着谁', 'Neither side ever landed a blow'), tone: 'even' }
  return { word: t('没分出胜负', 'No decision'), line: t(`${zh}以后，谁也打不到谁`, `After ${en} neither could reach the other`), tone: 'even' }
}

// ---------------------------------------------------------------- why
/** One thing that was different, `x` being the name of whoever did better. */
export function causeText({ kind, best, other, unit, rest }: Cause, x: Text, y: Text): Text {
  switch (kind) {
    case 'reach': return t(`${y.zh}的武器够不着这些敌人，一下都没打中`, `${y.en} had no weapon that reaches these enemies`)
    case 'late': return t(`${y.zh}从头到尾没打中过一下`, `${y.en} never landed a blow`)
    case 'safe': return best ? t(`敌人从头到尾没打中过${x.zh}`, `the enemy never landed a blow on ${x.en}`) : t(`敌人的武器够不着${x.zh}，${x.zh}一点伤都没受`, `the enemy had no weapon that reaches ${x.en}`)
    case 'fit': return best > 1.05 && other < 1 ? t(`${x.zh}的武器正克这种护甲，伤害 ${times(best)}，${y.zh}的只有 ${times(other)}`, `${x.en} had the weapon for this armour, with ${times(best)} the damage against ${times(other)} for ${y.en}`)
      : best > 1.05 ? t(`${x.zh}的武器更克这种护甲，伤害 ${times(best)}，${y.zh}是 ${times(other)}`, `the weapons of ${x.en} suited this armour better, with ${times(best)} the damage against ${times(other)} for ${y.en}`)
      : t(`打在这种护甲上，${x.zh}还有 ${times(best)} 的伤害，${y.zh}只剩 ${times(other)}`, `against this armour ${x.en} kept ${times(best)} of the damage, ${y.en} only ${times(other)}`)
    case 'kept': return t(`${y.zh}打出的伤害${rest ? '，过了护甲以后还' : ''}有 ${percent(other)} 被敌人的盾吃掉，${x.zh}${low(best, '的一点也没有', '的几乎没有', '只有 ')}`, `${rest ? 'of the damage that got past the armour, ' : ''}enemy shields swallowed ${percent(other)}${rest ? '' : ' of the damage'} from ${y.en}, ${low(best, 'and none', 'and hardly any', 'but only ')}${rest ? '' : ' of that'} from ${x.en}`)
    case 'spilt': return t(`${y.zh}${rest ? '打到身上的伤害，' : ''}有 ${percent(other)} ${rest ? '' : '的伤害'}打过了头，落在快倒下的敌人身上，${x.zh}${low(best, '一点也没有', '几乎没有', '只有 ')}`, `${percent(other)} of the damage ${rest ? 'that reached a body ' : ''}from ${y.en} was more than the target had left, ${low(best, 'and none', 'and hardly any', 'but only ')} of that from ${x.en}`)
    case 'dashed': return t(`${x.zh}把敌人掀起来摔：敌人丢掉的生命有 ${percent(best)} 是摔没的，和${y.zh}打的时候${low(other, '一点也没有', '几乎没有', '只有 ')}`, `falls took ${percent(best)} of the health the enemy lost against ${x.en}, ${low(other, 'and none', 'and hardly any', 'but only ')} of it against ${y.en}`)
    case 'armour': return t(`敌人的武器打${x.zh}只有 ${times(best)} 的伤害，打${y.zh}有 ${times(other)}`, `enemy weapons did ${times(best)} against the armour of ${x.en}, and ${times(other)} against ${y.en}`)
    case 'cover': return t(`${x.zh}用盾挡掉了${rest ? '护甲没拦住的来袭伤害里的' : ''} ${percent(best)}${rest ? '' : ' 的来袭伤害'}，${y.zh}${low(other, '一点也没挡掉', '几乎没挡掉', '只挡掉 ')}`, `shields took ${percent(best)} of what ${rest ? 'got past the armour of' : 'came at'} ${x.en}, ${low(other, 'and none', 'and hardly any', 'but only ')} of what ${rest ? 'got past that of' : 'came at'} ${y.en}`)
    case 'mend': return t(`${x.zh}边打边治，补回了 ${percent(best)} 的损失，${y.zh}${low(other, '一点也没补回', '几乎没补回', '只补回 ')}`, `${x.en} got back ${percent(best)} of the health they lost, ${y.en} ${low(other, 'nothing', 'next to nothing', 'only ')}`)
    case 'fresh': return t(`${x.zh}打着打着又多出 ${best} 个，${y.zh}${other ? `多出 ${other} 个` : '一个也没有'}`, `${best} more joined ${x.en} during the fight, ${nought(other, '', 'nobody').en} joined ${y.en}`)
    case 'key': return t(`${x.zh}在第 ${seconds(best)} 秒就打光了敌人的${nameOfUnit(unit).zh}，${y.zh}${other < 0 ? '到最后也没做到' : `到第 ${seconds(other)} 秒才做到`}`, `the last enemy ${nameOfUnit(unit).en} fell after ${seconds(best)} s against ${x.en}, and ${other < 0 ? 'never' : `only after ${seconds(other)} s`} against ${y.en}`)
    case 'edge': return t(`和${x.zh}打的时候有 ${best} 个敌人掉下深渊，和${y.zh}打的时候${other ? `有 ${other} 个` : '一个也没有'}`, `${count(best, 'enemy', 'enemies')} went over the edge against ${x.en}, ${nought(other, '', 'none').en} against ${y.en}`)
    case 'turned': return t(`${best} 个敌人倒戈帮了${x.zh}，帮${y.zh}的${other ? `有 ${other} 个` : '一个也没有'}`, `${count(best, 'enemy', 'enemies')} changed sides for ${x.en}, ${nought(other, '', 'none').en} for ${y.en}`)
    case 'held': return t(`${x.zh}让敌人加起来停了 ${seconds(best)} 秒，${y.zh}${other ? `只有 ${seconds(other)} 秒` : '一秒也没有'}`, `${x.en} kept enemies frozen for ${seconds(best)} s in all, ${y.en} ${other ? `for ${seconds(other)} s` : 'not at all'}`)
    case 'floored': return t(`${x.zh}把敌人掀翻了 ${best} 次，${y.zh}${other ? `只有 ${other} 次` : '一次也没有'}`, `${x.en} knocked enemies off their feet ${count(best, 'time')}, ${y.en} ${other ? `only ${count(other, 'time')}` : 'never'}`)
    case 'size': return t(`${x.zh}一开始兵力就更多，${Math.round(best)} 对 ${Math.round(other)}`, `${x.en} started out stronger, with ${Math.round(best)} against ${Math.round(other)}`)
    case 'force': return t(`${x.zh}火力更猛：同样的兵力，每秒打出的伤害是${y.zh}的 ${(best / other).toFixed(1)} 倍`, `${x.en} hit harder: ${(best / other).toFixed(1)} times the damage a second for the same strength`)
  }
}
/** Below this no single cause explains a result. */
const FAINT = .22
export interface Verdict { /** Who did better, or null. */ who: Who | null; /** What happened. */ head: Text; /** The weightiest difference, as the second half of the sentence. */ why: Text | null; more: Text | null; causes: Cause[] }
/** One sentence about the difference between two trials, and a second one where something else weighs nearly as much. */
export function verdictOf({ setup, a, b }: Pair): Verdict {
  if (twins(setup)) return { who: null, head: t('A 和 B 是同一支队伍，两场一模一样', 'A and B are the same squad, so both trials are the same'), why: null, more: null, causes: [] }
  const who = better(a, b), gap = Math.abs(margin(a) - margin(b)), best = who === 'a' ? a : b, rest = who === 'a' ? b : a, { first: x, then: xs } = callOf(setup, who ?? 'b'), { first: y, then: ys } = callOf(setup, who ? otherOf(who) : 'a')
  const held = (o: Outcome) => o.winner === 0, lost = (o: Outcome) => o.winner === 1
  if (!who) {
    // As good as the same, but one of them may have made it by a hair.
    const [one, two] = held(b) && !held(a) || lost(a) && !lost(b) ? [b, a] : [a, b], { first } = callOf(setup, one === a ? 'a' : 'b'), { first: second } = callOf(setup, one === a ? 'b' : 'a')
    const head = held(a) && held(b) ? t('两边都守住了，剩下的也差不多', 'Both held the ground, with about as much left')
      : lost(a) && lost(b) ? t('两边都没守住，打掉的敌人也差不多', 'Neither held the ground, and they took about as much of the enemy down')
      : held(one) || lost(two) ? t(`${first.zh}${held(one) ? '守住了' : '没分出胜负'}，${second.zh}${lost(two) ? '没守住' : '没分出胜负'}，但只差一点点`, `${first.en} ${held(one) ? 'held the ground' : 'got no decision'}, ${second.en} ${lost(two) ? 'did not hold' : 'got no decision'}, but only by a hair`)
      : t('两边都没分出胜负，剩下的也差不多', 'No decision in either trial, with about as much left')
    return { who, head, why: null, more: null, causes: [] }
  }
  const head = held(best) && held(rest) ? t(`两边都守住了，${x.zh}剩得更多`, `Both held the ground, and ${x.en} had more left`)
    : lost(best) && lost(rest) ? t(`两边都没守住，${x.zh}打掉的敌人更多`, `Neither held the ground, but ${x.en} took more of the enemy down`)
    : held(best) ? lost(rest) ? t(`${x.zh}守住了，${y.zh}没守住`, `${x.en} held the ground, ${y.en} did not`) : t(`${x.zh}守住了，${y.zh}没分出胜负`, `${x.en} held the ground, ${y.en} got no decision`)
    : lost(rest) ? t(`${x.zh}没分出胜负，${y.zh}没守住`, `${x.en} got no decision, ${y.en} lost the ground`)
    : t(`两边都没分出胜负，${x.zh}的样子更好`, `No decision in either trial, but ${x.en} stood better`)
  const causes = causesOf(best, rest, { best: setup[who].rank, other: setup[otherOf(who)].rank, foe: setup.foe.rank }), [first, ...others] = causes
  if (!first || first.weight < FAINT) return { who, head, why: gap < EVEN * 2 ? t('差得不多，也没有哪一项特别突出', 'the gap is small, and no single thing stands out') : t('没有哪一项特别突出，是几处小差别加在一起', 'no single thing stands out, several small differences add up'), more: null, causes }
  const next = others.find(o => o.weight >= Math.max(.3, first.weight * .6) || o.weight > .5 && first.weight > 7), size = Math.round(best.sides[0].strength), size2 = Math.round(rest.sides[0].strength)
  // Whoever did better with clearly less has the stronger case.
  const more = next ? causeText(next, xs, ys) : size * 1.16 < size2 ? t(`${xs.zh}一开始的兵力还更少，${size} 对 ${size2}`, `${xs.en} did it with less, a strength of ${size} against ${size2}`) : null
  return { who, head, why: causeText(first, xs, ys), more, causes }
}
/** Head and reason as one sentence. */
export const sentenceOf = ({ head, why }: Verdict): Text => why ? t(`${head.zh}：${why.zh}`, `${head.en}: ${why.en}`) : head
export const capital = ({ zh, en }: Text): Text => t(zh, en.charAt(0).toUpperCase() + en.slice(1))
export const oneThrow = (seed: number): Text => t(`这是种子 ${seed} 的一场。骰子换一把，结果可能不一样`, `This is one fight with seed ${seed}. Other dice may end it differently`)

// ---------------------------------------------------------------- several seeds
export interface Cast { a: number; b: number; none: number }
/** With how many seeds each of the two did better. */
export function castOf(list: readonly Pair[]): Cast { const cast: Cast = { a: 0, b: 0, none: 0 }; for (const { a, b } of list) cast[better(a, b) ?? 'none']++; return cast }
/** What several seeds say together. Seven of eight come about by chance once in some thirty tries, six of eight once in seven. */
export function castText(setup: Setup, { a, b, none }: Cast): Text {
  const n = a + b + none, who: Who = a > b ? 'a' : 'b', most = Math.max(a, b), least = Math.min(a, b), { first: { zh, en }, then } = callOf(setup, who)
  if (twins(setup)) return t('同一支队伍、同样的骰子，每个种子都一样', 'The same squad with the same dice: every seed ends the same')
  if (none > n / 2) return t(`${n} 个种子里有 ${none} 个差不多，分不出谁更合适`, `With ${none} of ${n} seeds they did about as well. No telling who suits better`)
  if (most === n) return t(`${n} 个种子全是${zh}打得更好，不像是碰运气`, `${en} did better with all ${n} seeds. That hardly looks like luck`)
  if (most >= n - 1 && !least) return t(`${n} 个种子里有 ${most} 个是${zh}打得更好，不像是碰运气`, `${en} did better with ${most} of ${n} seeds. That hardly looks like luck`)
  if (most >= n - 1) return t(`${n} 个种子里有 ${most} 个是${zh}打得更好，偶尔也会反过来`, `${en} did better with ${most} of ${n} seeds. Once it went the other way`)
  if (most - least >= 3) return t(`${zh}更好的有 ${most} 个种子，反过来的${least ? `有 ${least} 个` : '一个也没有'}${none ? `，差不多的 ${none} 个` : ''}。偏向${then.zh}，还说不准`, `${en} did better with ${count(most, 'seed')}, worse with ${least || 'none'}${none ? `, about as well with ${none}` : ''}. It leans that way, no more`)
  return t(`有的种子 A 更好（${a} 个），有的种子 B 更好（${b} 个）${none ? `，还有 ${none} 个差不多` : ''}，分不出谁更合适`, `A did better with ${count(a, 'seed')}, B with ${b}${none ? `, and ${none} came out even` : ''}. No telling who suits better`)
}

// ---------------------------------------------------------------- what whole battles say
/** Of all 45 squads put against each other here, three squads each on the open road, so large a share of the clear cases came out the other way round than in whole battles. A test keeps an eye on it. */
export const AGAINST = .24
export interface Table { a: number; b: number; /** Whom the table favours, if anybody. */ who: Who | null; how: 'flat' | 'same' | 'against' | 'open'; text: Text; why: Text[] }
const HARD = .15, CLEAR = .2, holdsShield = (setup: Setup, who: Who) => campOf(setup[who]).crew.troops.some(({ unit }) => UNITS[unitIndex.get(unit)!].klass === 'shield')
/** What the measured table says about the two, beside what has happened here: `gap` is how much better B did than A. */
export function tableOf(setup: Setup, gap: number | null): Table {
  const a = measured(setup.a, setup.foe), b = measured(setup.b, setup.foe), d = b - a, who: Who | null = Math.abs(d) < .05 ? null : d > 0 ? 'b' : 'a', foe = nameOf(setup, 'foe')
  if (setup.a.crew === setup.b.crew) return { a, b, who: null, how: 'flat', text: t('克制表只分编制，不分练兵和兵营等级，在它那里 A 和 B 是同一支队伍', 'The table knows squads, but no drill and no camp levels. For it A and B are the same'), why: [] }
  if (!who) return { a, b, who, how: 'flat', text: t(`大战里，这两支对${foe.zh}差不多，表里分不出高下`, `In whole battles the two did about as well against ${foe.en}`), why: [] }
  const { zh, en } = nameOf(setup, who), favoured = t(`大战里，对付${foe.zh}更管用的是${zh}`, `In whole battles ${en} did better against ${foe.en}`)
  if (gap === null || Math.abs(gap) < CLEAR) return { a, b, who, how: 'open', text: favoured, why: [] }
  if (gap > 0 === d > 0) return { a, b, who, how: 'same', text: t(`${favoured.zh}，和这里一致`, `${favoured.en}, the same as here`), why: [] }
  if (Math.abs(d) < HARD) return { a, b, who, how: 'open', text: t(`${favoured.zh}，不过差得不多`, `${favoured.en}, though not by much`), why: [] }
  return {
    a, b, who, how: 'against', text: t(`${favoured.zh}，和这里正好相反`, `${favoured.en}, the very opposite of what happened here`), why: [
      ...holdsShield(setup, who) ? [] : [t(`${zh}自己没有盾兵。大战里，前面有别的队伍替他们挨打`, `No shield bearer marches with ${en}. In a battle other squads take the blows in front of them`)],
      t('大战里有炮塔、资源点和战术，几路人马同时在打，单挑里都没有', 'A battle has towers, places and tactics, and many squads fighting at once. A duel has none of that'),
      t(`雷达报告出来以后，克制的一方每一击多打 ${Math.round((WEAK - 1) * 100)}%，这里没有雷达`, `Once a radar has reported, whoever has the counter hits ${Math.round((WEAK - 1) * 100)}% harder. There is no radar here`),
      t('给大战选兵，听克制表的', 'When you choose troops for a battle, go by the table'),
    ],
  }
}
/** Stands beside every result. */
export const DUEL: Text = t(`克制表来自几百场大战，训练场只是单挑。把 45 种编制两两放进来各打一场，分得出高下的那些里，大约每四对就有一对和表里相反，所以这里的输赢不能代替它。`,
  'The table comes from hundreds of whole battles, this is only a duel. With all 45 squads put against each other here, about one in four clear cases went the other way than in the table. A result from here does not replace it.')
/** What is different here from a battle. */
export const RULES: readonly Text[] = [
  t('没有炮塔、资源点和战术，也没有雷达。只有两边的兵，谁也不打建筑', 'No towers, no places, no tactics and no radar. Only the soldiers of both sides, and nobody strikes at a building'),
  t('越过中线又看不见敌人的，会回头去找最近的那个。武器够不着任何人的，就停在原地', 'Whoever has passed the middle and sees no enemy turns to the nearest one. Whoever can reach nobody stays where he is'),
  t('虫群倒下的兵在这里不会留下虫卵', 'The fallen of the swarm leave no eggs here'),
  t('一方倒光就结束，最多打 90 秒。连着 12 秒谁也没打着谁，也算结束', 'It ends when one side is gone, after 90 s, or when nobody has landed a blow for 12 s'),
  t('这里的输赢不算星星、成就和图鉴', 'Nothing in here counts for stars, honours or the codex'),
]

// ---------------------------------------------------------------- what to watch
/** For whoever comes here for the first time. */
export const LOOK: readonly Text[] = [
  t('先看谁先开火：射程长的一边能白打几轮', 'See who fires first: the longer reach gets a few free rounds'),
  t('再看盾：子弹落在盾上，后面的人就没事。盾一倒，线就散了', 'Then the shields: as long as they stop the shots, whoever is behind them is safe'),
  t('倒下的会变灰。看哪边的灰影先多起来', 'The fallen turn grey. See on which side there are more of them'),
]

// ---------------------------------------------------------------- lists
/** What the special ability of everybody in a squad has done, `foe` being the books of the other side. */
export function tricksOf(books: Books, foe: Books, rank: number): { type: number; name: Text; gives: Text; facts: Text[] }[] {
  return books.kinds.filter(({ type, start }) => start && UNITS[type].skill.kind !== 'none').map(({ type, took, felled, thrown, dashed }) => {
    const { skill } = UNITS[type], trick = books.tricks.find(o => o.type === type), always = INBORN.has(skill.kind), falls = (always ? dashed : trick?.dashed) ?? 0, facts: Text[] = [], add = (n: number | undefined, zh: (n: string) => string, en: (n: string) => string) => { if (n && n >= .5) facts.push(t(zh(amount(n)), en(amount(n)))) }
    if (skill.kind === 'bulwark') add(foe.guard, n => `挡下 ${n} 伤害`, n => `stopped ${n} damage`)
    if (always) add(took, n => `每一击都是它，一共打掉 ${n} 生命`, n => `every hit is one, ${n} health taken in all`)
    else { add(trick?.used, n => `用了 ${n} 次`, n => n === '1' ? 'used once' : `used ${n} times`); add(trick?.harm, n => `打掉 ${n} 生命`, n => `${n} health taken`) }
    add(always ? felled : trick?.felled, n => `打倒 ${n} 个`, n => `felled ${n}`); add(always ? thrown : trick?.thrown, n => `掀翻 ${n} 次`, n => `knocked over ${n}`); add(falls >= 10 ? falls : 0, n => `摔掉 ${n} 生命`, n => `${n} health lost in falls`)
    add(trick?.mended, n => `治好 ${n} 生命`, n => `healed ${n}`); add(trick?.raised, n => `扶起 ${n} 个`, n => `raised ${n}`); add(trick?.born, n => `多出 ${n} 个`, n => `brought ${n} more`)
    add(trick?.turned, n => `策反 ${n} 个`, n => `turned ${n} over`); if (trick?.held) facts.push(t(`定住 ${trick.held} 次，加起来 ${seconds(trick.seconds)} 秒`, `froze ${trick.held}, ${seconds(trick.seconds)} s in all`))
    add(trick?.kept, n => `拦下 ${n} 伤害`, n => `kept off ${n} damage`); add(trick?.back, n => `弹回 ${n} 发`, n => `sent ${n} shots back`)
    if (!facts.length) facts.push(skill.kind === 'split' ? t('一个也没碎开', 'none of them broke apart') : skill.cool || always ? t('没用上', 'never came into play') : t('没伤到谁', 'hurt nobody'))
    return { type, name: t(skill.name.zh + (rank ? ` ${rank} 级` : ''), skill.name.en + (rank ? `, rank ${rank}` : '')), gives: skill.gives[rank], facts }
  })
}
/** What the gift of a race has done for its side, `foe` being the books of the other one. Null where it has no part in a trial. */
export function giftOf({ gift: { harm, felled, mended } }: Books, foe: Books, { gift }: RaceDef): { name: Text; gives: Text; facts: Text[] } | null {
  if (gift.kind === 'clutch') return null
  const facts: Text[] = [], add = (n: number, zh: (n: string) => string, en: (n: string) => string) => { if (n >= .5) facts.push(t(zh(amount(n)), en(amount(n)))) }
  add(harm, n => `打掉 ${n} 生命`, n => `${n} health taken`); add(felled, n => `打倒 ${n} 个`, n => `felled ${n}`)
  if (gift.kind === 'halo') add(foe.halo, n => `挡下 ${n} 伤害`, n => `stopped ${n} damage`)
  add(mended, n => `补回 ${n} 生命`, n => `${n} health back`)
  return { name: gift.name, gives: gift.tip, facts: facts.length ? facts : [t('没帮上忙', 'made no difference')] }
}
/** Who has felled whom, for one side of a trial: the busiest killers first, everything nobody signs for last. */
export function killsOf({ kills }: Outcome, side: 0 | 1): { by: number; heads: number; foes: { type: number; heads: number }[] }[] {
  const list = new Map<number, { by: number; heads: number; foes: { type: number; heads: number }[] }>()
  for (const { side: whose, by, foe, heads } of kills) if (whose === side) { const own = list.get(by) ?? { by, heads: 0, foes: [] }; own.heads += heads; own.foes.push({ type: foe, heads }); list.set(by, own) }
  return [...list.values()].map(o => ({ ...o, foes: o.foes.sort((x, y) => y.heads - x.heads) })).sort((x, y) => Number(y.by >= 0) - Number(x.by >= 0) || y.heads - x.heads)
}
/** Everybody whom no blow has felled, or whose end nobody signs for. */
export const NOBODY_DID: Text = t('掉下去、烧光或自己耗尽的', 'Fallen off, burnt out or used up')

export interface Row { name: Text; a: Text; b: Text }
const same = (v: string): Text => t(v, v)
/** Every number of both trials, for whoever wants to see them all. */
export function numbersOf({ a, b }: Pair): { title: Text; rows: Row[] }[] {
  const row = (name: Text, of: (o: Outcome) => string | Text): Row => { const read = (o: Outcome) => { const v = of(o); return typeof v === 'string' ? same(v) : v }; return { name, a: read(a), b: read(b) } }
  const men = (k: 0 | 1, title: Text) => ({ title, rows: [
    row(t('上场', 'At the start'), o => t(`${o.sides[k].heads} 人，兵力 ${amount(o.sides[k].strength)}`, `${count(o.sides[k].heads, 'head')}, strength ${amount(o.sides[k].strength)}`)),
    ...a.sides[k].born || b.sides[k].born ? [row(t('后来多出的', 'Joined later'), o => String(o.sides[k].born))] : [],
    row(t('倒下', 'Fallen'), o => String(o.sides[k].lost)),
    ...a.sides[k].brink || b.sides[k].brink ? [row(t('其中掉下深渊', 'Of these over the edge'), o => String(o.sides[k].brink))] : [],
    row(t('还站着', 'Still standing'), o => t(`${o.sides[k].left} 人，兵力 ${amount(o.sides[k].rest)}`, `${count(o.sides[k].left, 'head')}, strength ${amount(o.sides[k].rest)}`)),
    row(t('还站着的，按剩下的生命算', 'The same, by the health they have left'), o => percent(o.sides[k].health / o.sides[k].strength)),
    row(t('补回的生命', 'Health given back'), o => amount(mendedOf(o.sides[k]))),
  ] })
  const harm = (k: 0 | 1, title: Text) => ({ title, rows: [
    row(t('打出的伤害', 'Damage dealt'), o => amount(o.sides[k].dealt)), row(t('真正打掉的生命', 'Health really taken'), o => amount(o.sides[k].through)), row(t('手里的盾挡下的', 'Stopped by shields in the hand'), o => amount(o.sides[k].guard)),
    row(t('罩身的护盾挡下的', 'Stopped by shields around the body'), o => amount(o.sides[k].halo)), row(t('穹顶挡下的', 'Stopped by domes'), o => amount(o.sides[k].dome)), row(t('被护甲抵掉的', 'Lost on armour'), o => amount(o.sides[k].armour)),
    row(t('打过头的', 'More than the target had left'), o => amount(o.sides[k].wasted)), row(t('因为克制多打的（已算在上面）', 'Extra from the right weapon (included above)'), o => amount(o.sides[k].keen)), row(t('掀翻敌人', 'Enemies knocked over'), o => String(o.sides[k].thrown)), row(t('敌人因此摔掉的生命', 'Health these lost in falls'), o => amount(o.sides[k].dashed)),
    row(t('第一下打中', 'First blow landed'), o => o.sides[k].first < 0 ? t('一直没有', 'never') : t(`第 ${seconds(o.sides[k].first)} 秒`, `after ${seconds(o.sides[k].first)} s`)),
  ] })
  return [
    { title: t('结局', 'The end'), rows: [row(t('结果', 'Result'), o => endOf(o).word), row(t('用时', 'Time'), o => lasted(o.seconds)), row(t('碰面', 'First sight'), o => o.contact < 0 ? t('一直没有', 'never') : t(`第 ${seconds(o.contact)} 秒`, `after ${seconds(o.contact)} s`))] },
    men(0, t('自己人', 'Own squads')), men(1, t('敌人', 'The enemy')), harm(0, t('自己打出去的', 'What the own squads dealt')), harm(1, t('敌人打过来的', 'What the enemy dealt')),
  ]
}
/** Whoever is left, for a heading: heads now and at the start. */
export const leftOf = ({ kinds }: Books): readonly KindBook[] => kinds.filter(({ start, born }) => start || born)
