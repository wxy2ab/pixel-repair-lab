import { useEffect, useState } from 'react'
import { lastPortraitYear, readAnnals, type YearViews } from './annals'
import type { Glen } from './glen'
import { fill, SEASONS, T, UI, type Locale } from './words'

const title = T('小镇的成长', 'The town, year by year')
const first = T('最初', 'First'), latest = T('最近', 'Latest')
const waiting = T('白天会自动给小镇拍第一张年照。', 'The first town portrait will be taken in daylight.')
const yearly = T('每年春天，都会从这里再拍一张。', 'Each spring brings another picture from this spot.')
const temporary = T('存储空间不可用，新拍的年照只能在这次游玩时查看。', 'Storage unavailable. New yearly photos are only here for this visit.')

export function Annals({ g, locale }: { g: Glen; locale: Locale }) {
  const [album, setAlbum] = useState<YearViews>(), [chosen, choose] = useState<number>()
  const latestYear = lastPortraitYear(g)
  useEffect(() => {
    if (g.chapter) return
    let active = true
    void readAnnals(g).then(views => { if (active) setAlbum(views) })
    return () => { active = false }
  }, [g, latestYear])
  if (g.chapter || !album) return null
  const last = album.views.length - 1, index = chosen ?? last, view = album.views[index]
  if (!view) return <p className="fg-quiet">{waiting[locale]}</p>
  const year = fill(UI.yearN, locale, { n: view.year }) + ' · ' + SEASONS[view.season][locale]
  return <section className="fg-annals" aria-label={title[locale]}>
    <h3>{title[locale]}<span>{year}</span></h3>
    <figure>
      <img src={view.src} alt={title[locale] + ' · ' + year} />
      <figcaption>{fill(UI.yearLine, locale, { folk: view.folk, homes: view.homes, joy: view.joy })}</figcaption>
    </figure>
    {last > 0 ? <div>
      <button type="button" disabled={index === 0} onClick={() => choose(0)}>{first[locale]}</button>
      <input type="range" aria-label={title[locale]} aria-valuetext={year} min={0} max={last} value={index} onChange={e => choose(e.currentTarget.valueAsNumber)} />
      <button type="button" disabled={index === last} onClick={() => choose(last)}>{latest[locale]}</button>
    </div> : <p className="fg-quiet">{yearly[locale]}</p>}
    {album.temporary && <p className="fg-quiet">{temporary[locale]}</p>}
  </section>
}
