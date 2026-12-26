// Short names for battles, for menus and lists.
import type { Locale } from '../../src/shared/types'
import { BANDS } from '../../src/web/minigames/star-claw/bands'
import { raceById } from '../../src/web/minigames/star-claw/content'
import { getLevel, LESSONS, TALES } from '../../src/web/minigames/star-claw/levels'
import type { Order } from './war'

export function titleOf(order: Order, locale: Locale): string {
  if (order.kind === 'level') return getLevel(order.n).name[locale]
  if (order.kind === 'expedition') return order.title[locale]
  const { race, foe, band } = order.rules
  return `${raceById.get(race)!.name[locale]} ${locale === 'zh' ? '对' : 'v'} ${raceById.get(foe)!.name[locale]} · ${BANDS.find(b => b.id === band)?.name[locale] ?? ''}`
}
export function kindOf(order: Order, locale: Locale): string {
  const zh = locale === 'zh'
  if (order.kind === 'expedition') return zh ? '星际远征' : 'Expedition'
  if (order.kind === 'free') return zh ? '自由对战' : 'Free battle'
  const { race, index } = getLevel(order.n)
  return order.n <= LESSONS ? (zh ? `新兵训练 ${order.n}` : `Training ${order.n}`) : `${raceById.get(race)!.name[locale]} · ${TALES.find(o => o.race === race)!.name[locale]} ${index}`
}
export const dateOf = (at: number, locale: Locale) => new Date(at).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-GB', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
