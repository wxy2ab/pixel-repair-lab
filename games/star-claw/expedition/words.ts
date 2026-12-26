// Everything the expedition says about its own numbers.
import { buildById, raceById, unitById } from '../../../src/web/minigames/star-claw/content'
import { skyGlyph, type GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { skyById } from '../../../src/web/minigames/star-claw/sky'
import { clock, count } from '../../../src/web/minigames/star-claw/text'
import { t, type RaceId, type Text } from '../../../src/web/minigames/star-claw/types'
import { SCHOOLS, type Bond } from './boosts'
import { QUIET, type Deal, type Perk } from './events'
import { doctrineById, eliteById, FINALES, WONDERS, type Battlefield } from './foes'
import { lines, siteNames, type Line } from './gains'
import { FIGHTS, type NodeKind, type Stop } from './route'
import { PRIZE, type Last, type Log } from './run'

export const KINDS: Record<NodeKind, { name: Text; glyph: GlyphName; tip?: Text }> = {
  battle: { name: t('战斗', 'Battle'), glyph: 'swords' }, elite: { name: t('精锐', 'Elite'), glyph: 'chief' }, sky: { name: t('奇异天象', 'Strange sky'), glyph: 'nova' }, finale: { name: t('终点', 'The end of the route'), glyph: 'skygun' },
  planet: QUIET.planet, repair: QUIET.repair, ruins: QUIET.ruins, neutral: QUIET.neutral,
}
/** The picture that stands for a stop. */
export const glyphOf = (stop: Stop): GlyphName => stop.kind === 'elite' ? eliteById.get(stop.what!)!.glyph : stop.kind === 'sky' ? skyGlyph(stop.sky!) : KINDS[stop.kind].glyph
export const percent = (v: number) => Math.round(v * 100) + '%'
const plus = (v: number) => (v < 0 ? '−' : '+') + percent(Math.abs(v))
export function dealLines(deal: Deal | undefined, race: RaceId): Line[] {
  const out: Line[] = [], add = (zh: string, en: string, bad = false) => out.push({ text: t(zh, en), ...bad && { bad: true as const } })
  if (!deal) return out
  if (deal.wear) { if (deal.wear > 0) add(`核心修复 ${percent(deal.wear)}`, `Mends ${percent(deal.wear)} of the core`); else add(`核心损伤 ${percent(-deal.wear)}`, `Costs ${percent(-deal.wear)} of the core`, true) }
  if (deal.hull) add(`核心耐久 ${plus(deal.hull)}，整趟有效`, `Core durability ${plus(deal.hull)} for the whole voyage`)
  if (deal.spare) add('备用核心 +1', 'One more spare core')
  if (deal.boost) { const name = deal.boost === 'any' ? null : SCHOOLS[deal.boost].name; add(name ? `得到一项${name.zh}强化` : '得到一项随机强化', name ? `One boost: ${name.en}` : 'One boost at random') }
  if (deal.draw) add(deal.draw === 2 ? '精锐强化三选一' : '强化三选一', deal.draw === 2 ? 'Choose one of three rare boosts' : 'Choose one of three boosts')
  if (deal.cargo) { if (deal.cargo > 0) add(`货舱晶矿 +${deal.cargo}`, `+${deal.cargo} crystals in the hold`); else add(`货舱晶矿 −${-deal.cargo}`, `−${-deal.cargo} crystals from the hold`, true) }
  if (deal.perk) out.push(...perkLines(deal.perk, race))
  return out
}
export function perkLines({ own, foe, left }: Perk, race: RaceId): Line[] {
  const zh = left === 1 ? '下一场' : `接下来 ${left} 场`, en = left === 1 ? 'Next battle' : `Next ${left} battles`
  return [...own ? lines(own, race).map(({ text, bad }) => ({ text: t(`${zh}：${text.zh}`, `${en}: ${text.en}`), ...bad && { bad } })) : [], ...foe ? lines(foe, race).map(({ text, bad }) => ({ text: t(`${zh}：敌方${text.zh}`, `${en}, enemy: ${text.en}`), ...!bad && { bad: true as const } })) : []]
}
export const prizeOf = (kind: NodeKind): Text => kind === 'finale' ? t('打赢就走完全程', 'Win this and the voyage is complete') : kind === 'elite' ? t(`精锐强化三选一，晶矿 +${PRIZE.elite}`, `One of three rare boosts, +${PRIZE.elite} crystals`) : t(`强化三选一，晶矿 +${PRIZE[kind] ?? 25}`, `One of three boosts, +${PRIZE[kind] ?? 25} crystals`)
/** How sharp the other general is. */
export const sharpness = (wit: number): Text => wit < .2 ? t('反应迟钝', 'slow to react') : wit < .45 ? t('中规中矩', 'by the book') : wit < .75 ? t('经验老到', 'seasoned') : t('几乎不出错', 'hardly ever wrong')
export interface Fact { glyph: GlyphName; head: Text; text: Text; tone?: 'risk' }
export function factsOf(stop: Stop, field: Battlefield): Fact[] {
  const out: Fact[] = [], { config, foe, wit, eco } = field, race = config.sides[1].race, { gift } = raceById.get(race)!, doctrine = doctrineById(field.doctrine), sky = config.sky && skyById.get(config.sky)!
  if (field.tip) out.push({ glyph: config.mission ? 'flag' : 'chief', head: config.mission ? t('任务', 'Task') : t('情报', 'Intelligence'), text: field.tip })
  if (config.colossus) { const { every, first } = config.colossus; out.push({ glyph: 'skygun', head: t('歼星炮', 'World-breaker'), text: t(`开战 ${first} 秒后开始，每 ${every} 秒轰一次你最密的人群。你每占住一处资源点，充能慢 14%`, `From ${first} s on it fires at your thickest crowd every ${every} s. Every place you hold slows it by 14%`), tone: 'risk' }) }
  out.push({ glyph: 'swords', head: doctrine.name, text: t(`${doctrine.tip.zh}。指挥${sharpness(wit).zh}，收入是标准的 ${percent(eco)}`, `${doctrine.tip.en}. Their general is ${sharpness(wit).en}; income ${percent(eco)} of the usual`) })
  const strong = lines(foe, race); if (strong.length) out.push({ glyph: 'up', head: t('敌方底牌', 'What they bring'), text: t(strong.map(o => o.text.zh).join('；'), strong.map(o => o.text.en).join('; ')) })
  const holds = config.sides[1].holds; if (holds?.length) out.push({ glyph: 'flag', head: t('已被占下', 'Already taken'), text: siteNames(holds.map(o => o.kind)) })
  if (sky) { const extra = stop.kind === 'sky' && WONDERS[sky.id]; out.push({ glyph: skyGlyph(sky.id), head: sky.name, text: extra ? t(`${sky.tip.zh}。${extra.tip.zh}`, `${sky.tip.en}. ${extra.tip.en}`) : sky.tip }) }
  out.push({ glyph: 'star', head: gift.name, text: gift.tip })
  return out
}
export const bondText = (o: Bond, race: RaceId): Text => {
  const gives = lines(o.gains, race), zh = gives.map(l => l.text.zh).join('，'), en = gives.map(l => l.text.en).join(', ')
  if (o.kind === 'pair') return t(`${o.name.zh}：${zh}`, `${o.name.en}: ${en}`)
  const { name } = SCHOOLS[o.school]
  if (o.kind === 'per') return t(`每项${name.zh}强化再给 ${zh}，共 ${o.n} 份`, `${en} for every ${name.en} boost, ${o.n} in all`)
  return o.ready ? t(`${name.zh}凑齐 ${o.need} 项：${zh}`, `${o.need} of ${name.en}: ${en}`) : t(`${name.zh} ${o.n}/${o.need}，凑齐得 ${zh}`, `${name.en} ${o.n}/${o.need}; the full set gives ${en}`)
}
export const nameOfHelper = (id: string, race: RaceId): Text => unitById.get(id)?.name ?? buildById.get(id)?.name ?? (id === 'core' ? raceById.get(race)!.core.name : id === 'turret' ? t('资源点炮塔', 'Turrets of places') : raceById.get(race)!.gift.name)
/** Why it is over, from the numbers of its last battle. */
export function whyOf({ result, last, race, finale }: Pick<Log, 'result' | 'last' | 'race' | 'finale'>): Text {
  if (result === 'left' || !last) return t('你在半路收了队。', 'You called the voyage off on the way.')
  const best = last.won ? race : last.foe, ace = last.ace ? nameOfHelper(last.ace, best) : null, ram = last.ram ? nameOfHelper(last.ram, best) : null, parts: Text[] = []
  if (last.won) parts.push(FINALES[finale].end)
  parts.push(last.cause === 'mission' ? t('最后一战完成了任务。', 'The last battle ended with the task done.') : last.cause === 'burned' ? last.won ? t('最后一战拖进了恒星风暴，对方战线更靠后，核心先烧光。', 'The last battle dragged on into the star storm, and their core burned first because their line stood further back.') : t('最后一战拖进了恒星风暴，你的战线更靠后，核心先烧光。', 'The last battle dragged on into the star storm, and your core burned first because your line stood further back.')
    : last.won ? t('对方核心被攻破。', 'Their core fell.') : t('你的核心被攻破。', 'Your core fell.'))
  const whose = last.won ? t('你的', 'your') : t('敌方', 'the enemy’s'), much = count(last.harm)
  if (ace && last.harm > 0) parts.push(last.ace === last.ram ? t(`那一战出力最多、拆建筑也最多的是${whose.zh}${ace.zh}，共打出 ${much} 伤害。`, `Most of the damage in that battle, to buildings too, came from ${whose.en} ${ace.en}: ${much}.`)
    : t(`那一战出力最多的是${whose.zh}${ace.zh}，共打出 ${much} 伤害${ram ? `；拆建筑最多的是${ram.zh}` : ''}。`, `Most of the damage in that battle came from ${whose.en} ${ace.en}: ${much}.${ram ? ` ${ram.en} did most to the buildings.` : ''}`))
  if (last.ratio > 1.25) parts.push(t(`${last.won ? '你' : '对手'}挣的晶矿是对方的 ${last.ratio.toFixed(1)} 倍。`, `${last.won ? 'You' : 'They'} earned ${last.ratio.toFixed(1)} times the crystals.`))
  return t(parts.map(o => o.zh).join(''), parts.map(o => o.en).join(' '))
}
/** The voyage held against the best one of the same step before it. */
export function compare(log: Log, best: Log | undefined): Text {
  if (!best) return t('这个难度的第一份记录。', 'The first record on this step.')
  if (log.result === 'won' && best.result === 'won') { const less = best.seconds - log.seconds; return less > 0 ? t(`战斗总时长比之前最好的一趟少 ${clock(less)}。`, `${clock(less)} less fighting than the best voyage before.`) : t(`之前最好的一趟战斗总时长 ${clock(best.seconds)}，这次多用了 ${clock(-less)}。`, `The best voyage before took ${clock(best.seconds)} of fighting, this one ${clock(-less)} more.`) }
  if (log.result === 'won') return best.reached ? t(`第一次走完这个难度。之前最远到第 ${best.reached} 站。`, `The first time to the end on this step. Before, stop ${best.reached} was the furthest.`) : t('第一次走完这个难度。', 'The first time to the end on this step.')
  if (!log.reached) return best.result === 'won' ? t('这个难度你已经走完过，这次一站都没过就结束了。', 'You have been to the end on this step before; this time it was over before the first stop.') : best.reached ? t(`这次一站都没过就结束了，之前最远到第 ${best.reached} 站。`, `It was over before the first stop. The furthest so far is stop ${best.reached}.`) : t('和之前一样，一站都没过。', 'As far as before: not one stop was passed.')
  const gap = log.reached - best.reached
  return best.result === 'won' ? t(`这个难度你已经走完过，这次停在第 ${log.reached} 站之后。`, `You have been to the end on this step before; this time it was over after stop ${log.reached}.`) : gap > 0 ? t(`比之前最远的一趟多走了 ${gap} 站。`, `${gap} further than ever before on this step.`) : gap ? t(`之前最远到第 ${best.reached} 站，还差 ${-gap} 站追平。`, `The furthest so far is stop ${best.reached}, ${-gap} beyond this one.`) : t(`追平了之前最远的第 ${best.reached} 站。`, `As far as your best on this step: stop ${best.reached}.`)
}
export const quiet = (stop: Pick<Stop, 'kind'>) => !FIGHTS.has(stop.kind)
