// A battle told by somebody who takes no side.
import type { Locale } from '../../../src/shared/types'
import { buildById, raceById, tacticById, unitById } from '../../../src/web/minigames/star-claw/content'
import type { GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { MAPS } from '../../../src/web/minigames/star-claw/maps'
import { siteById } from '../../../src/web/minigames/star-claw/sites'
import { skyById } from '../../../src/web/minigames/star-claw/sky'
import { count } from '../../../src/web/minigames/star-claw/text'
import type { RaceId, SiteKind } from '../../../src/web/minigames/star-claw/types'
import type { Moment, Report } from '../chronicle'
import { doctrineOf, type Bout, type Ground, type Score } from './bout'

const say = (locale: Locale) => (zh: string, en: string) => locale === 'zh' ? zh : en
export const raceName = (race: RaceId, locale: Locale) => raceById.get(race)!.name[locale]
/** Both armies by race, and by colour where the race alone would not tell them apart. */
export function callsOf([a, b]: readonly [RaceId, RaceId], locale: Locale): [string, string] {
  const s = say(locale)
  return a !== b ? [raceName(a, locale), raceName(b, locale)] : [s('蓝方', 'Blue ') + raceName(a, locale), s('红方', 'Red ') + raceName(b, locale)]
}
export const racesOf = ({ corners: [a, b] }: Pick<Bout, 'corners'>): [RaceId, RaceId] => [a.race, b.race]
export function groundName({ map, layout, sky }: Ground, locale: Locale) {
  const s = say(locale), over = sky === 'none' ? null : skyById.get(sky)
  return `${MAPS.find(m => m.id === map)?.name[locale] ?? map}${s(` · 布局 ${layout + 1}`, ` · layout ${layout + 1}`)}${over ? ' · ' + over.name[locale] : ''}`
}
/** Troops, a building, the core's own gun, the turrets of places, or the gift of the race. */
export const doerName = (id: string, race: RaceId, locale: Locale) => unitById.get(id)?.name[locale] ?? buildById.get(id)?.name[locale] ?? (id === 'core' ? raceById.get(race)!.core.name[locale] : id === 'turret' ? say(locale)('资源点炮塔', 'turrets of places') : raceById.get(race)!.gift.name[locale])
/** Why a match was won, in few words. */
export function briefWhy({ cause, ace, ram }: Score, race: RaceId, locale: Locale): string {
  const s = say(locale), hero = ace && doerName(ace, race, locale), breaker = ram && doerName(ram, race, locale)
  if (cause === 'burned') return s('对方核心被恒星风暴烧毁', 'The star storm burned the other core') + (hero ? s(`，${hero}对部队伤害最高`, `; ${hero} did the most damage to troops`) : '')
  if (hero && hero === breaker) return s(`${hero}打部队、拆建筑都最多`, `${hero} did the most to troops and buildings`)
  return [hero && s(`${hero}对部队伤害最高`, `${hero} did the most damage to troops`), breaker && s(`${breaker}拆建筑最多`, `${breaker} razed the most`)].filter(Boolean).join(s('，', ', ')) || s('攻破核心', 'Core broken')
}
/** The same with what lay behind it, for the page after a battle. */
export function fullWhy(report: Report, locale: Locale): string {
  const s = say(locale), { sides, won, cause } = report, names = callsOf([sides[0].race, sides[1].race], locale), w = won ? 0 : 1, best = sides[w], worst = sides[1 - w], winner = names[w], loser = names[1 - w]
  const all = [...best.units, ...best.towers], ace = [...all].sort((a, b) => b.harm - a.harm)[0], ram = [...all].sort((a, b) => b.siege - a.siege)[0], ratio = best.earned / Math.max(1, worst.earned)
  const how = cause === 'burned' ? s(`恒星风暴烧毁了${loser}的核心，因为它的战线被压得更靠后。`, `The star storm burned the core of the ${loser}, whose lines had been pushed back further.`) : ram?.siege ? s(`${doerName(ram.id, best.race, locale)}拆建筑最多，${winner}攻破了对方核心。`, `${doerName(ram.id, best.race, locale)} did most of the work on buildings, and the ${winner} broke the core.`) : s(`${winner}攻破了对方核心。`, `The ${winner} broke the core.`)
  const who = ace ? s(`${doerName(ace.id, best.race, locale)}对部队打出 ${count(ace.harm)} 伤害，全军最高。`, `${doerName(ace.id, best.race, locale)} did the most damage to troops: ${count(ace.harm)}.`) : ''
  const why = ratio > 1.25 ? s(`${winner}多挣了 ${Math.round((ratio - 1) * 100)}% 晶矿。`, `The ${winner} earned ${Math.round((ratio - 1) * 100)}% more crystals.`) : ratio < .8 ? s(`${loser}挣得更多，却没能换成战线。`, `The ${loser} earned more but could not turn it into ground.`) : best.held > worst.held * 1.4 + 60 ? s(`${winner}占住资源点的时间更长。`, `The ${winner} held places for longer.`) : ''
  return [how, who, why].filter(Boolean).join(s('', ' '))
}
export const cornerLine = (doctrine: string, locale: Locale) => doctrine === 'any' ? say(locale)('打法随机', 'Any doctrine') : doctrineOf(doctrine).name[locale]

/** Moments worth a line while the battle goes on. */
export const NEWS: Partial<Record<Moment['k'], GlyphName>> = { fire: 'swords', capture: 'flag', cast: 'beam', giant: 'robot', resort: 'rage', storm: 'nova', burning: 'flare', coreup: 'up', coreDown: 'star' }
export function newsText({ k, side, id, n }: Moment, races: readonly [RaceId, RaceId], locale: Locale): string {
  const s = say(locale), who = callsOf(races, locale)[side] ?? '', race = raceById.get(races[side === 1 ? 1 : 0])!
  switch (k) {
    case 'fire': return s('两军首次交火', 'The armies open fire')
    case 'capture': return s(`${who}占下${siteById.get(id as SiteKind)?.name.zh}`, `${who} took: ${siteById.get(id as SiteKind)?.name.en}`)
    case 'cast': return s(`${who}施放${tacticById.get(id)?.name.zh ?? id}`, `${who} cast ${tacticById.get(id)?.name.en ?? id}`)
    case 'giant': return s(`${who}第一台${unitById.get(id)?.name.zh}登场`, `${who} fielded the first ${unitById.get(id)?.name.en}`)
    case 'resort': return s(`${who}陷入绝境，发动${race.resort.name.zh}`, `${who} on the brink: ${race.resort.name.en}`)
    case 'storm': return s('恒星风暴逼近，建筑变脆', 'The star storm closes in, buildings grow brittle')
    case 'burning': return s('核心开始被风暴灼烧，战线靠后的一方烧得更快', 'Both cores burn, faster for whoever was pushed back')
    case 'coreup': return s(`${who}核心升到 ${n} 级`, `${who} raised the core to level ${n}`)
    default: return s(`${who}的核心被摧毁`, `The core of the ${who} fell`)
  }
}
