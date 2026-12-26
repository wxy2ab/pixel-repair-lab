// The page of the game. Inside the gallery it shows the one battle that was asked for and tells the gallery how it went; on its own it is
// the whole game, with everything `shell/` has to offer.
import { useEffect, useMemo, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { say } from './desk'
import { newSession, planOfFree, type FreeRules } from './plan'
import { Round, type Start } from './Round'
import { readSave, writeSave } from './save'
import { duties, tried } from './shell/again'
import { App } from './shell/App'
import { Net } from './shell/Net'
import { Displaced } from './shell/Saves'
import { FreePage, rulesOf } from './shell/free'
import { Fresh } from './shell/fresh'
import { TASK_COUNT } from './tasks'
import { useSoundHouse } from './tunes'
import { fittingQuality } from './quality'
import type { Quality } from './scene/stage'
import { useStill } from './shell/hooks'
import { AfterReport } from './shell/Reports'
import { options } from './store'
import './interstellar.css'
import './shell/shell.css'
import './shell/honours.css'

const query = new URLSearchParams(location.search), embed = query.has('embed'), asked = Number(query.get('level') ?? NaN)
/** Word to the gallery around it. */
const tell = (type: 'won' | 'next', level: number) => window.parent.postMessage({ game: 'interstellar-defense', type, level }, location.origin === 'null' ? '*' : location.origin)
/** 0 is a free battle. */
const known = (n: number) => Number.isInteger(n) && n >= 0 && n <= TASK_COUNT

export function Page() {
  // The address decides, then what was chosen here last time.
  const [locale, setLocale] = useState<Locale>(() => { const told = query.get('lang'); return told === 'en' || told === 'zh' ? told : !embed && options.read().lang || 'zh' })
  const choose = (next: Locale) => {
    setLocale(next); options.write({ lang: next })
    if (query.has('lang')) try { const url = new URL(location.href); url.searchParams.set('lang', next); history.replaceState(history.state, '', url) } catch { /* A page opened from the disk keeps its address. */ }
  }
  useEffect(() => { document.documentElement.lang = locale; document.title = locale === 'zh' ? '星际保卫战：五盏灯' : 'Interstellar Defense: Five Lights' }, [locale])
  return <Net locale={locale} framed={embed}>{embed ? <Embedded locale={locale} level={known(asked) ? asked : 0} /> : <App locale={locale} onLocale={choose} asked={known(asked) ? asked : undefined} hall={query.get('from') === 'minigames'} />}</Net>
}

/** One battle inside the gallery, which has its own list of levels and its own way on. */
function Embedded({ locale, level }: { locale: Locale; level: number }) {
  const s = say(locale), [rules, setRules] = useState<FreeRules | null>(null), still = useStill(options.read().still)
  useSoundHouse()
  const start = useMemo((): Start | null => {
    // The gallery lets everybody into every level. A finale that is still locked can be tried here as in the full game, and does not count either.
    if (level) return { first: tried(level), again: () => tried(level) }
    return rules && { first: planOfFree(rules, newSession(), duties()), again: () => planOfFree(rules, newSession(), duties()) }
  }, [level, rules])
  if (!start) return <FreePage locale={locale} first={rulesOf(readSave().free)} note={<Displaced locale={locale} slot="auto" framed />} onStart={next => { writeSave({ free: next }); setRules(next) }} />
  return <Round locale={locale} start={start} told back={s('返回', 'Back')} more={(outcome, session) => <><Fresh ids={outcome.honours} locale={locale} /><AfterReport desk={{ locale, still, quality: (readSave().quality ?? fittingQuality()) as Quality }} session={session} outcome={outcome} /></>} onSetup={level ? undefined : () => setRules(null)} onOver={({ end, counted }) => { if (end.won && counted) tell('won', level) }}
    warning={<Displaced locale={locale} slot="auto" framed />} next={level && query.get('next') === '1' ? ({ counted }) => counted ? { label: s('下一关', 'Next battle'), go: () => tell('next', level) } : undefined : undefined} />
}
