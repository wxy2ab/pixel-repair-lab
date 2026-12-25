import type { CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { DIFFICULTIES, DIFFICULTY_ORDER } from './levels'
import { hardest, showcase, type Medal } from './ratings'
import type { Difficulty } from './types'

// One star for each difficulty: an outline for easy, gold for normal, a gem of five colours for hard, and the same gem in a
// golden setting for expert. The facets are plain triangles, so any number of them can stand on one page.
const point = (i: number, r: number) => {
  const a = (i * 36 - 90) * Math.PI / 180
  return (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1)
}
const outline = (r: number, waist = .5) => 'M' + Array.from({ length: 10 }, (_, i) => point(i, i % 2 ? r * waist : r)).join('L') + 'Z'
// Ten facets from the middle outwards: the lit half and the shaded half of each point.
const facet = (i: number, r: number, waist = .5) => `M0 0L${point(i, i % 2 ? r * waist : r)}L${point(i + 1, i % 2 ? r : r * waist)}Z`
const GOLD = Array.from({ length: 10 }, (_, i) => (i % 2 ? '#fff0ab' : '#f2a62c'))
const GEM = ['#ff3f68', '#ffc93d', '#ffa51c', '#6ce07b', '#22bd68', '#4fc8ff', '#2486f0', '#b98bff', '#8a43f2', '#ff9a8c']
const ROUND = outline(46), INNER = outline(33), SETTING = outline(50, .6)

export function Star({ tier, title }: { tier: Difficulty | null; title?: string }) {
  return <svg className="ht-star" data-tier={tier ?? 'none'} viewBox="-52 -52 104 104" aria-hidden="true">
    {title && <title>{title}</title>}
    {tier === null ? <circle r="11"/>
      : tier === 'easy' ? <><path d={outline(42)} className="ht-star-rim"/><path d={outline(42)} className="ht-star-line"/></>
      : tier === 'expert' ? <>
        <path d={SETTING} className="ht-star-setting"/>
        <path d={outline(42, .62)} className="ht-star-bed"/>
        {GEM.map((color, i) => <path key={i} d={facet(i, 35)} fill={color}/>)}
        <path d={INNER} className="ht-star-shine"/>
        {[1, 3, 5, 7, 9].map(i => <circle key={i} r="5.4" className="ht-star-pearl" transform={`translate(${point(i, 35).replace(' ', ',')})`}/>)}
      </>
      : <>
        <path d={ROUND} className="ht-star-rim"/>
        {(tier === 'hard' ? GEM : GOLD).map((color, i) => <path key={i} d={facet(i, 43)} fill={color}/>)}
        <path d={outline(43)} className="ht-star-shine"/>
      </>}
  </svg>
}

const words = (medal: Medal | undefined, locale: Locale) => DIFFICULTY_ORDER.flatMap((d, i) => (medal?.[i] ?? -1) < 0 ? []
  : [DIFFICULTIES[d].name[locale] + ' ' + medal![i] + (locale === 'zh' ? ' 星' : medal![i] === 1 ? ' star' : ' stars')])
/** The record of a level in words, one difficulty after the other. */
export const medalText = (medal: Medal | undefined, locale: Locale) => words(medal, locale).join(' · ') || (locale === 'zh' ? '尚未通关' : 'Not cleared yet')

/** The three stars of a level, whatever difficulties they were earned on. */
export function LevelStars({ medal, locale }: { medal: Medal | undefined; locale: Locale }) {
  const text = medalText(medal, locale)
  return <b className="ht-star-row" role="img" aria-label={text} title={text}>{showcase(medal).map((tier, i) => <Star key={i} tier={tier}/>)}</b>
}
/** So many stars earned on one difficulty. */
export function StarRow({ count, tier, locale, pop }: { count: number; tier: Difficulty; locale: Locale; pop?: boolean }) {
  return <b className="ht-star-row" data-pop={pop || undefined} role="img" aria-label={DIFFICULTIES[tier].name[locale] + ' ' + count + ' / 3'}>{[0, 1, 2].map(i =>
    <span key={i} data-on={i < count || undefined} style={pop ? { '--i': i } as CSSProperties : undefined}><Star tier={i < count ? tier : null}/></span>)}</b>
}
/** A chapter on the map: one star for each of its levels, in the colours of the hardest clear. The plate they hang on is
 * made of the plainest among them, once all are cleared. */
export function ChapterStars({ medals }: { medals: (Medal | undefined)[] }) {
  const tiers = medals.map(hardest)
  const plain = tiers.includes(null) ? undefined : DIFFICULTY_ORDER.find(d => tiers.includes(d))
  return tiers.some(Boolean) ? <span className="ht-star-plate" data-plate={plain} aria-hidden="true">{tiers.map((tier, i) => <Star key={i} tier={tier}/>)}</span> : null
}
