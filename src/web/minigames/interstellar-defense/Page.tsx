// The page of the game. Inside the gallery it shows the one battle that was asked for and tells the gallery how it went; on its own
// it opens with a hall where all battles hang on the wall.
import { useEffect, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { raceById } from './content'
import { say } from './desk'
import { Glyph, raceGlyph } from './glyphs'
import Interstellar from './Interstellar'
import { CAMPAIGN, getLevel, GRADES, LESSONS, LEVEL_COUNT, TALES } from './levels'
import { readSave } from './save'
import './interstellar.css'

const query = new URLSearchParams(location.search), embed = query.has('embed'), asked = Number(query.get('level') ?? NaN)
/** Word to the gallery around it. */
const tell = (type: 'won' | 'next', level: number) => window.parent.postMessage({ game: 'interstellar-defense', type, level }, location.origin === 'null' ? '*' : location.origin)
/** 0 is a free battle. */
const known = (n: number) => Number.isInteger(n) && n >= 0 && n <= LEVEL_COUNT

export function Page() {
  const [locale, setLocale] = useState<Locale>(query.get('lang') === 'en' ? 'en' : 'zh'), [level, setLevel] = useState<number | null>(known(asked) ? asked : embed ? 0 : null)
  useEffect(() => { document.documentElement.lang = locale; document.title = locale === 'zh' ? '星际保卫战' : 'Interstellar Defense' }, [locale])
  if (level === null) return <Hall locale={locale} onLocale={setLocale} onLevel={setLevel} />
  if (embed) return <Interstellar locale={locale} level={level || undefined} onComplete={() => tell('won', level)} next={{ more: query.get('next') === '1', go: () => tell('next', level) }} />
  const last = level === LEVEL_COUNT
  return <Interstellar key={level} locale={locale} level={level || undefined} onLeave={() => setLevel(null)} next={{ more: !last, go: () => setLevel(last ? null : level + 1) }} />
}

/** All battles at a glance: five lessons, five stories of ten battles each, and the free battle. */
function Hall({ locale, onLocale, onLevel }: { locale: Locale; onLocale: (locale: Locale) => void; onLevel: (level: number) => void }) {
  const s = say(locale), { levels } = readSave(), all = Array.from({ length: LEVEL_COUNT }, (_, k) => k + 1), open = all.find(n => !levels[n]), stars = Object.values(levels).reduce((sum, { stars }) => sum + stars, 0)
  const battle = (n: number) => { const { name, index, grade } = getLevel(n), done = levels[n]?.stars ?? 0; return <button type="button" key={n} data-next={n === open || undefined} data-done={!!done || undefined} data-grade={grade} onClick={() => onLevel(n)} aria-label={`${name[locale]}${done ? s(`，${done} 颗星`, `, ${done} stars`) : ''}`} title={GRADES[grade][locale]}><i>{index}</i><b>{name[locale]}</b><span aria-hidden="true">{[1, 2, 3].map(k => <em key={k} data-on={k <= done || undefined} />)}</span></button> }
  return <main className="interstellar df-hall" data-testid="interstellar-hall">
    <header>{query.get('from') === 'minigames' && <a href="../../index.html#minigames"><Icon name="previous" size={18} />{s('返回小游戏', 'All mini games')}</a>}<button type="button" onClick={() => onLocale(locale === 'zh' ? 'en' : 'zh')} lang={locale === 'zh' ? 'en' : 'zh'}>{locale === 'zh' ? 'English' : '中文'}</button></header>
    <div className="df-title"><h1>{s('星际保卫战', 'Interstellar Defense')}</h1><p>{s('五个种族，五十种兵。看清对面出什么，再决定派谁去。', 'Five races, fifty kinds of troops. See what the enemy sends, then decide who goes out to meet it.')}</p>
      <div><button type="button" className="df-go" onClick={() => onLevel(open ?? 0)}><Glyph name="swords" size={22} />{open === 1 ? s('从第一课开始', 'Start with the first lesson') : open ? s(`继续：${getLevel(open).name.zh}`, `Go on: ${getLevel(open).name.en}`) : s('自由对战', 'Free battle')}</button>
        {open && <button type="button" className="df-plain" onClick={() => onLevel(0)}><Glyph name="dice" size={20} />{s('自由对战', 'Free battle')}</button>}{stars > 0 && <span className="df-tally"><Glyph name="star" size={20} />{stars} / {LEVEL_COUNT * 3}</span>}</div></div>
    <section><h2><Glyph name="book" size={22} />{s('教学', 'Lessons')}<small>{s('五局学会：造兵营、看雷达、抢资源、练绝活、调全局', 'Five battles to learn it: camps, radar, places, drills and command')}</small></h2><div className="df-shelf">{all.slice(0, LESSONS).map(battle)}</div></section>
    {TALES.map((tale, k) => <section key={tale.race} data-race={tale.race}><h2><Glyph name={raceGlyph(tale.race)} size={24} />{raceById.get(tale.race)!.name[locale]}<em>{tale.name[locale]}</em><small>{raceById.get(tale.race)!.tip[locale]}</small></h2><div className="df-shelf">{all.slice(LESSONS + k * CAMPAIGN, LESSONS + (k + 1) * CAMPAIGN).map(battle)}</div></section>)}
  </main>
}
