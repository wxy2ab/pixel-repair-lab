// What is told after a battle of the campaign has been won, for the review.
import type { Locale } from '../../../src/shared/types'
import type { Report } from '../chronicle'
import { TINT } from '../ui'
import { chapterOf, endingOf, storyFor } from './stories'
import '../campaign.css'

/** A word after the battle, and the whole end of the chapter after its last one. Nothing for lost battles and other ways to play. The line `end` of the level itself is left to whoever shows the result. */
export function Epilogue({ report, locale }: { report: Report; locale: Locale }) {
  if (!report.won || report.order.kind !== 'level') return null
  const { n } = report.order, chapter = chapterOf(n), after = storyFor(n).after
  if (!after) return null
  return <section className="sm-after" aria-label={chapter.name[locale]} style={{ '--tint': TINT[chapter.race] } as React.CSSProperties}>
    <p>{after[locale]}</p>
    {n === chapter.to && <div><h2>{locale === 'zh' ? `${chapter.name.zh} · 终章` : `${chapter.name.en} · The end`}</h2>{endingOf(chapter.id).map((line, k) => <p key={k}>{line[locale]}</p>)}</div>}
  </section>
}
