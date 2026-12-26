// The duty sheet on the wall, from the morning after the last watch of the story: five watches a round, whose they are, where, how many waves,
// which night order, and the stamps so far. Old sheets can be turned back to and fought again.
import { useState } from 'react'
import { Icon } from '../../../icons'
import { MAPS } from '../maps'
import { watchOf, type EndlessRules } from '../plan'
import { raceById } from '../content'
import { say } from '../desk'
import { Glyph, raceGlyph } from '../glyphs'
import { roundNow, rulesOfShift, SHIFTS, shiftsOf, stamped, stampKey, type Shift } from '../rota'
import { VOICES } from '../story/voices'
import { records, type Save } from '../store'
import type { Locale } from '../../../../shared/types'
import { dayOf } from './parts'
import './rota.css'

/** The seal of whoever has the watch, a little askew, never twice the same way. */
export const Seal = ({ shift, locale }: { shift: Shift; locale: Locale }) => <span className="fl-seal" data-race={shift.race} style={{ rotate: ((shift.seed * 7) % 13) - 8 + 'deg' }} aria-hidden="true"><Glyph name={raceGlyph(shift.race)} size={20} /><b>{VOICES[shift.who].name[locale]}</b></span>
export const standing = () => { const { rota } = records.read(), round = roundNow(rota); return { round, done: stamped(rota, round).length } }

export function Rota({ locale, ready, kept, onStart, onResume }: { locale: Locale; /** Whether it is known by now what has been stored. */ ready: boolean; /** The watch that is still going on. */ kept?: Save; onStart: (rules: EndlessRules) => void; onResume: (save: Save) => void }) {
  const s = say(locale), { rota } = records.read(), now = roundNow(rota), [round, setRound] = useState(now), [sure, setSure] = useState<string | null>(null), sheet = shiftsOf(round), done = stamped(rota, round).length, [{ band, goal }] = sheet
  const mine = (o: Shift) => { const at = kept?.shot.plan.endless; return at?.shift === o.round && at.race === o.race }
  const start = (o: Shift) => { const key = stampKey(o); if (kept && sure !== key) { setSure(key); return } onStart(rulesOfShift(o)) }
  return <section className="fl-rota" aria-label={s('轮值表', 'Night rota')}>
    <header><button type="button" disabled={round < 2} onClick={() => setRound(round - 1)} aria-label={s('上一轮', 'The round before')}><Icon name="previous" size={20} /></button>
      <h2>{s('轮值表', 'Night rota')}<small>{s(`第 ${round} 轮`, `Round ${round}`)}</small></h2>
      <button type="button" disabled={round >= now} onClick={() => setRound(round + 1)} aria-label={s('下一轮', 'The next round')}><Icon name="next" size={20} /></button>
      <p>{s(`${watchOf(band).name.zh}难度，每班守住 ${goal} 波盖一个章。`, `Difficulty: ${watchOf(band).name.en}. Hold ${goal} waves for a stamp. `)}<b>{done === SHIFTS ? s('五个章都齐了', 'All five stamps are there') : s(`已盖 ${done} / ${SHIFTS}`, `${done} of ${SHIFTS} stamped`)}</b></p></header>
    <ol>{sheet.map(o => { const key = stampKey(o), at = rota[key], on = mine(o), who = VOICES[o.who].name[locale]; return <li key={key} data-done={!!at || undefined}>
      <div className="fl-rota-who">{at ? <Seal shift={o} locale={locale} /> : <span className="fl-seal" data-empty="true"><Glyph name={raceGlyph(o.race)} size={24} /></span>}</div>
      <div className="fl-rota-what"><h3>{s(`${who}的班`, `${who}’s watch`)}<small>{raceById.get(o.race)!.name[locale]} · {MAPS.find(m => m.id === o.map)?.name[locale]}</small></h3>
        <p><b>{o.order.name[locale]}</b>{o.order.note[locale]}</p>
        {sure === key && <p className="fl-rota-sure">{s('还有一班没守完。开这一班，那一班就不留了。再按一次确定。', 'Another watch is still going on, and this one takes its place. Press again to go ahead.')}</p>}</div>
      <div className="fl-rota-go">{on ? <button type="button" className="df-go" onClick={() => onResume(kept!)}>{s('接着守', 'Back to it')}</button> : <button type="button" className={at ? 'df-plain' : 'df-go'} disabled={!ready} onClick={() => start(o)}>{sure === key ? s('确定开班', 'Go ahead') : at ? s('再守一次', 'Again') : s('开班', 'Begin')}</button>}{at && <small>{dayOf(at, locale)}</small>}</div>
    </li> })}</ol>
    <footer>{s('下一班到了再走。', 'Leave when the next shift is here.')}</footer>
  </section>
}
