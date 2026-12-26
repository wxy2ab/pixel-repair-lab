// The page of the game. Inside the gallery it shows the one battle that was asked for and tells the gallery how it went; on its own
// it opens with a hall where all fifty battles hang on the wall.
import { useEffect, useState } from 'react'
import cover from '../../../../games/kingdom-guardian/cover.webp?url'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { Glyph } from './icons'
import KingdomGuardian from './KingdomGuardian'
import { levelDef, LEVEL_COUNT, PER_TIER, TIERS } from './levels'
import { readRecords } from './save'
import './kingdom-guardian.css'
import './hall.css'

const query = new URLSearchParams(location.search), embed = query.has('embed'), asked = Number(query.get('level') ?? NaN)
/** Word to the gallery around it. */
const tell = (type: 'won' | 'next', level: number) => window.parent.postMessage({ game: 'kingdom-guardian', type, level }, location.origin === 'null' ? '*' : location.origin)
/** 0 is the war without end. */
const known = (n: number) => Number.isInteger(n) && n >= 0 && n <= LEVEL_COUNT

export function Page() {
  const [locale, setLocale] = useState<Locale>(query.get('lang') === 'en' ? 'en' : 'zh'), [level, setLevel] = useState<number | null>(known(asked) ? asked : embed ? 0 : null)
  useEffect(() => { document.documentElement.lang = locale; document.title = locale === 'zh' ? '王国守护' : 'Kingdom Guardian' }, [locale])
  if (level === null) return <Hall locale={locale} onLocale={setLocale} onLevel={setLevel} />
  if (embed) return <div className="kg-stage"><KingdomGuardian locale={locale} level={level || undefined} onComplete={() => tell('won', level)} next={{ more: query.get('next') === '1', go: () => tell('next', level) }} /></div>
  const last = level === LEVEL_COUNT
  return <div className="kg-stage"><KingdomGuardian key={level} locale={locale} level={level || undefined} onLeave={() => setLevel(null)} next={{ more: !last, go: () => setLevel(last ? null : level + 1) }} /></div>
}

const TITLES = Array.from({ length: LEVEL_COUNT }, (_, k) => levelDef(k + 1).title)

/** All battles at a glance: ten lessons, four campaigns of ten battles each, and the war without end. */
function Hall({ locale, onLocale, onLevel }: { locale: Locale; onLocale: (locale: Locale) => void; onLevel: (level: number) => void }) {
  const s = (zh: string, en: string) => locale === 'zh' ? zh : en, records = readRecords()
  const all = TITLES.map((_, k) => k + 1), won = (n: number) => records[n]?.stars ?? 0, open = all.find(n => !won(n)), stars = all.reduce((sum, n) => sum + won(n), 0)
  return <main className="kg-hall" data-testid="kingdom-guardian-hall">
    <header>{query.get('from') === 'minigames' && <a href="../../index.html#minigames"><Icon name="previous" size={18} />{s('返回小游戏', 'All mini games')}</a>}
      <button type="button" onClick={() => onLocale(locale === 'zh' ? 'en' : 'zh')} lang={locale === 'zh' ? 'en' : 'zh'}>{locale === 'zh' ? 'English' : '中文'}</button></header>
    <div className="kg-crest">
      <div><h1>{s('王国守护', 'Kingdom Guardian')}</h1><p>{s('敌军成千上万，我军只有几十人。锥形劈开方阵，长蛇合围两翼，三人一组专找破绽，以少胜多。', 'They come in thousands, you have a few dozen. Split their blocks with a wedge, close the ring with a long snake, fight in bands of three, and let the few beat the many.')}</p>
        <div className="kg-choices"><button type="button" className="kg-main" onClick={() => onLevel(open ?? 0)}><Glyph name={open ? 'wedge' : 'horde'} size={22} />{open === 1 ? s('从第一课开始', 'Start with the first lesson') : open ? s(`继续：${TITLES[open - 1].zh}`, `Go on: ${TITLES[open - 1].en}`) : s('无尽模式', 'War without end')}</button>
          {open && <button type="button" onClick={() => onLevel(0)}><Glyph name="horde" size={20} />{s('无尽模式', 'War without end')}</button>}
          {stars > 0 && <span className="kg-tally"><Glyph name="star" size={20} fill />{stars} / {LEVEL_COUNT * 3}</span>}</div></div>
      <img src={cover} alt="" />
    </div>
    {TIERS.map((tier, t) => <section key={t} data-tier={t}><h2>{tier.name[locale]}<small>{tier.about[locale]}</small></h2>
      <div className="kg-shelf">{all.slice(t * PER_TIER, (t + 1) * PER_TIER).map(n => <button type="button" key={n} data-level={n} data-next={n === open || undefined} data-done={won(n) > 0 || undefined} onClick={() => onLevel(n)}
        aria-label={`${n} ${TITLES[n - 1][locale]}${won(n) ? s(`，${won(n)} 颗星`, `, ${won(n)} stars`) : ''}`}>
        <i>{n}</i><b>{TITLES[n - 1][locale]}</b><span aria-hidden="true">{[1, 2, 3].map(k => <Glyph key={k} name="star" size={14} fill={k <= won(n)} />)}</span></button>)}</div></section>)}
  </main>
}
