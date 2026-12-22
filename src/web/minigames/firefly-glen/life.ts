// The life story of one person, put together from what the town remembers.
import { DAY, folkById, nameOf, rankOf, SEASON_DAYS, yearOf, type Folk, type Glen, type Traveller } from './glen'
import { closest, nameById } from './lives'
import { dreamById } from './dreams'
import { NAMES, QUIRKS, TRAITS } from './people'
import { PORTS } from './works'
import { BIO, fill, JOB_WORDS, RANKS, SEASONS, TRADE_WORDS, type Locale, type Text } from './words'

/** Year and season of any moment since the town began. */
export const dateAt = (g: Glen, t: number) => ({ y: Math.max(1, yearOf(g, t)), s: ((Math.floor((t / DAY - g.late) / SEASON_DAYS) % 4) + 4) % 4 })
export const nameFor = (g: Glen, id: number, locale: Locale) => { const n = nameById(g, id); return n === undefined ? '' : NAMES[n][locale] }
/** Children of somebody who still lives here, and those who have set out. */
export const childrenOf = (g: Glen, id: number) => [...g.folk.filter(f => f.up.includes(id)).map(f => f.id)]
export type Tie = 'partner' | 'parent' | 'child' | 'sibling' | 'sameRoof'
/** Everybody who belongs to somebody's family, the closest first. */
export function kin(g: Glen, f: Folk): { f: Folk; tie: Tie }[] {
  const tie = (o: Folk): Tie | '' => o.id === f.love ? 'partner' : f.up.includes(o.id) ? 'parent' : o.up.includes(f.id) ? 'child' : o.up.some(id => f.up.includes(id)) ? 'sibling' : o.home === f.home ? 'sameRoof' : '', order: readonly Tie[] = ['partner', 'parent', 'child', 'sibling', 'sameRoof']
  return g.folk.filter(o => o !== f).map(o => ({ f: o, tie: tie(o) })).filter((q): q is { f: Folk; tie: Tie } => !!q.tie).sort((a, b) => order.indexOf(a.tie) - order.indexOf(b.tie))
}
/** A few paragraphs about somebody, as the town would tell them. */
export function bio(g: Glen, f: Folk, locale: Locale): string[] {
  const a = nameOf(f, locale), say = (text: Text, more: Record<string, string | number> = {}) => fill(text, locale, { a, ...more }), join = (list: string[]) => list.filter(Boolean).join(locale === 'zh' ? '' : ' '), names = (ids: readonly number[]) => ids.map(id => nameFor(g, id, locale)).filter(Boolean)
  const at = dateAt(g, f.came), season = locale === 'zh' ? SEASONS[at.s].zh : SEASONS[at.s].en.toLowerCase(), here = f.came === f.born, up = names(f.up), love = folkById(g, f.love), best = closest(g, f), kids = names(childrenOf(g, f.id)), job = TRADE_WORDS[f.job] ?? JOB_WORDS[f.job], dream = g.dream?.who === f.id ? dreamById.get(g.dream.id) : undefined
  return [
    join([here ? say(BIO.born, { y: at.y, s: season }) : f.came <= g.t0 ? say(BIO.first) : say(BIO.came, { y: at.y, s: season }), up.length > 1 ? say(BIO.child, { b: up[0], c: up[1] }) : up.length ? say(BIO.child1, { b: up[0] }) : '']),
    join([say(BIO.temper, { t: TRAITS[f.trait][locale].toLowerCase(), q: QUIRKS[f.quirk][locale] }), f.title ? say(BIO.title, { t: dreamById.get(f.title)!.title[locale] }) : '']),
    join([f.age === 'kid' ? say(BIO.kidTrade) : job ? say(BIO.trade, { j: job[locale].toLowerCase(), r: RANKS[rankOf(f.skill)][locale] }) : say(BIO.noTrade), dream ? say(BIO.dreaming, { n: dream.name[locale] }) : '']),
    join([love ? say(love.home === f.home ? BIO.partner : BIO.partnerFar, { b: nameOf(love, locale) }) : '', best ? say(BIO.best, { b: nameOf(best, locale) }) : '', kids.length ? say(BIO.kids, { n: kids.join(locale === 'zh' ? '、' : ', ') }) : '', f.granted ? say(BIO.granted, { n: f.granted }) : '']),
  ].filter(Boolean)
}
export function farewell(g: Glen, t: Traveller, locale: Locale) { const at = dateAt(g, t.left); return fill(BIO.away, locale, { a: NAMES[t.name][locale], y: at.y, s: locale === 'zh' ? SEASONS[at.s].zh : SEASONS[at.s].en.toLowerCase(), p: PORTS[t.port].name[locale] }) }
