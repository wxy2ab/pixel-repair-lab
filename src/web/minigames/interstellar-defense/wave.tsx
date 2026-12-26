// A watch at the gate, on the screen: which wave comes next, from where, who leads it and whom to send against it, and in every rest the
// three things one may choose from, of which only one can be had.
import { useMemo, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { RETOOL, unitById, unitIndex } from './content'
import { hush, Pic, Price, say } from './desk'
import { FAMILIES, type Endless, type Family, type Forecast } from './endless'
import type { Battle } from './engine'
import { Glyph, klassGlyph, skyGlyph, type GlyphName } from './glyphs'
import { answerText } from './intel'
import { faceOf, type Portraits } from './portraits'
import type { Advice } from './radar'
import type { Shift } from './rota'
import { clock, folds } from './text'
import type { Side } from './types'

const FAMILY_GLYPH: Record<Family, GlyphName> = { supply: 'cargo', repair: 'dome', scout: 'eye', skill: 'rage' }
const share = (value: number) => Math.round(value * 100) + '%'
/** Everybody who is known to come, the strongest first; a mark for those of whom only a shadow is seen. */
function Faces({ forecast: { kinds, hidden, seen }, sheet, locale, most }: { forecast: Forecast; sheet: Portraits | null; locale: Locale; most: number }) {
  const s = say(locale), foe: Side = 1
  return <ul className="df-wave-kinds">{kinds.slice(0, most).map(({ unit, klass, count, main }) => { const def = unitById.get(unit)!; return <li key={unit} data-main={main || undefined} title={def.name[locale]}><Pic sheet={sheet} id={faceOf(foe, unitIndex.get(unit)!)} fallback={klassGlyph(klass)} /><b>{count === null ? '?' : '×' + count}</b><small>{def.name[locale]}</small></li> })}
    {(hidden > 0 || kinds.length > most) && <li data-hidden="true"><i className="df-pic"><Glyph name={seen ? 'k-small' : 'eye'} size={22} /></i><b>+{hidden + Math.max(0, kinds.length - most)}</b><small>{seen ? s('还有', 'more') : s('还没看清', 'unseen')}</small></li>}</ul>
}
export function WavePanel({ endless, battle, locale, sheet, wide, shift, onLook, onAnswer }: { endless: Endless; battle: Battle; locale: Locale; sheet: Portraits | null; /** Whether there is room for all of it. */ wide: boolean; /** The watch of the night rota that this is. */ shift: Shift | null; onLook: (spot: string) => void; onAnswer: (advice: Advice) => void }) {
  const s = say(locale), [open, setOpen] = useState(wide), { forecast, phase, held, running } = endless, { wave, elite, seconds, name, tip, rhythm, roads, raids, risks, seen, gear, drill, sky, answer } = forecast, out = phase === 'attack'
  const list = useMemo(() => endless.answers().filter((o, n, all) => all.findIndex(p => p.k === o.k && p.def === o.def && p.crew === o.crew) === n && (o.k === 'crew' || battle.sides[0].gold >= battle.buildPrice(0, o.def))).slice(0, 2), [endless, battle, wave, seen, Math.floor(battle.time / 3)]) // eslint-disable-line react-hooks/exhaustive-deps
  const { wanted, there } = endless.hands, staffed = Math.min(1, there / wanted || 1), hungry = battle.mouths(0) > battle.rations(0) * .97
  const left = out && endless.due ? Math.max(0, endless.due - battle.time) : seconds, done = out ? Math.min(1, (1 - endless.left) / .9) : 0, ways = [...roads.map(o => ({ key: 'way-' + o.way, name: o.name[locale], note: [o.share !== null && roads.length > 1 && share(o.share), o.after ? s(`晚 ${Math.round(o.after)} 秒`, `${Math.round(o.after)} s later`) : ''].filter(Boolean).join(s('，', ', ')) })), ...raids.map(o => ({ key: 'raid-' + o.site, name: o.name[locale], note: s('有人来抢', 'raided') }))]
  return <section className="df-wave" data-open={open || undefined} data-elite={elite || undefined} data-out={out || undefined} aria-label={s('下一波', 'The next wave')}>
    <button type="button" className="df-wave-head" aria-expanded={open} onClick={() => setOpen(!open)}><b className="df-wave-n">{wave}</b><span><small>{out ? elite ? s('精英波，打掉才算守住', 'Elite: only counts once beaten') : s('正在进攻', 'On the field') : elite ? s('下一波是精英', 'Next: an elite wave') : s('下一波', 'Next wave')}</small><strong>{name[locale]}</strong></span>
      <time data-soon={!out && left < 6 || undefined}>{out && elite ? share(1 - endless.left) : clock(Math.ceil(left))}</time>{out && <i style={hush({ '--share': done })} aria-hidden="true" />}</button>
    {open && <div className="df-wave-body"><p>{folds(tip[locale])}</p><Faces forecast={forecast} sheet={sheet} locale={locale} most={5} />
      <div className="df-wave-roads">{ways.map(o => <button type="button" key={o.key} onClick={() => onLook(o.key)} title={s('看看那里', 'Look there')}><Glyph name={o.key.startsWith('raid') ? 'flag' : 'march'} size={16} />{o.name}{o.note && <small>{o.note}</small>}</button>)}{seen && !elite && <span>{rhythm[locale]}</span>}</div>
      {seen ? <p className="df-wave-gear">{s(`装备 ${gear} 级，训练 ${drill} 级`, `Gear level ${gear}, drill level ${drill}`)}</p> : !battle.lacks('radar') && <p className="df-wave-gear" data-dim="true"><Glyph name="radar" size={16} />{s('雷达扫过一圈，人数、装备和岔路就清楚了', 'One sweep of a radar shows numbers, gear and side roads')}</p>}
      {sky && <p className="df-wave-risk"><Glyph name={skyGlyph(sky.id)} size={17} /><span><b>{sky.name[locale]}</b> {folds(sky.tip[locale])}</span></p>}
      <ul>{risks.slice(0, 4).map(({ id, text }) => <li key={id} className="df-wave-risk"><Glyph name="warning" size={16} /><span>{folds(text[locale])}</span></li>)}</ul>
      {!out && (list.length ? list.map(advice => { const [what, why] = answerText(advice, locale), price = advice.k === 'build' ? battle.buildPrice(0, advice.def) : 0; return <div className="df-wave-answer" key={advice.k + advice.def.id + advice.struct + advice.crew}><p><b>{what}</b><small>{why}{!price && s(`。换装 ${RETOOL} 秒`, `. ${RETOOL} s to change`)}</small></p><button type="button" onClick={() => onAnswer(advice)}>{price ? <Price value={price} short={false} /> : s('照办', 'Do it')}</button></div> })
        : answer && <p className="df-wave-hint"><Glyph name="scale" size={17} /><span><b>{unitById.get(answer.unit)!.name[locale]}</b>{s('打', ' against ')}{unitById.get(answer.against)!.name[locale]}{s('：', ': ')}{answer.why[locale]}</span></p>)}
      {hungry && <p className="df-wave-risk"><Glyph name="cargo" size={16} /><span>{s('口粮满了：有人倒下，或者核心升级，兵营才会再派兵', 'No food for more: camps send again after losses, or with a better core')}</span></p>}
      {!hungry && staffed < .96 && <p className="df-wave-gear"><Glyph name="march" size={16} />{s(`人手只够兵营的 ${share(staffed)}，先分给克制这一波的营`, `Hands for ${share(staffed)} of the camps: those that beat this wave come first`)}</p>}
      {shift && <p className="df-wave-order"><Glyph name="book" size={16} /><span><b>{shift.order.name[locale]}</b> {folds(shift.order.note[locale])}</span></p>}
      {running.length > 0 && <p className="df-wave-boons">{running.map(({ id, name, note }, k) => <span key={id + k} title={note[locale]}>{name[locale]}<small>{note[locale]}</small></span>)}</p>}</div>}
    <p className="df-wave-held" data-done={shift && held >= shift.goal || undefined}><Glyph name="gate" size={15} />{shift ? s(`已守住 ${held} / ${shift.goal} 波`, `${held} of ${shift.goal} held`) : s(`已守住 ${held} 波`, `${held} held`)}<span>{shift && held >= shift.goal ? s('够盖章了，随时交班', 'Enough for the stamp. Hand over any time') : s(`精英在第 ${Math.ceil((held + 1) / 5) * 5} 波`, `elite at ${Math.ceil((held + 1) / 5) * 5}`)}</span></p>
  </section>
}

/** What a rest offers. Nothing is drawn again when a watch is loaded, and nothing can be had twice. */
export function RestPanel({ endless, locale, onTake, onReady }: { endless: Endless; locale: Locale; onTake: (k: number) => void; onReady: () => void }) {
  const s = say(locale), { phase, offers, chosen, forecast: { seconds } } = endless, { k: best, why } = phase === 'rest' && chosen < 0 ? endless.fitting : { k: -1, why: null }
  if (phase === 'attack' || endless.state !== 'running') return null
  const ready = <button type="button" className="df-rest-ready" disabled={seconds < 1.1} onClick={onReady}><Glyph name="swords" size={18} />{s('不等了，让他们来', 'No need to wait')}</button>
  if (!offers.length || chosen >= 0) return <div className="df-rest" data-small="true">{chosen >= 0 && <p><Glyph name={FAMILY_GLYPH[offers[chosen].family]} size={18} />{s(`这次选了「${offers[chosen].name.zh}」`, `Taken: ${offers[chosen].name.en.toLowerCase()}`)}</p>}{ready}</div>
  return <section className="df-rest" aria-label={s('休整', 'Rest')}><header><b>{s('休整：三样里选一样', 'Rest: take one of three')}</b><small>{s('只在这一班有用，读档也不会换', 'Good for this watch only, and the same after loading')}</small><time>{clock(Math.ceil(seconds))}</time></header>
    <div>{offers.map(({ id, family, name, gain, scope, lasts }, k) => <button type="button" key={id} data-family={family} data-best={k === best || undefined} onClick={() => onTake(k)}>
      <Glyph name={FAMILY_GLYPH[family]} size={26} /><span><small>{FAMILIES[family][locale]}</small><b>{name[locale]}</b></span><strong>{folds(gain[locale])}</strong><small>{scope[locale]} · {lasts[locale]}</small>{k === best && why && <em><Glyph name="star" size={14} />{folds(why[locale])}</em>}</button>)}</div>{ready}</section>
}
