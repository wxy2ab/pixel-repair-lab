// What people say: the short calls during a battle, the words before it over the resting field, and the list of everything that has been
// said so far. Nobody has to listen: every line can be waved on, and none of them ever covers an order.
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { hush, say } from './desk'
import { Glyph } from './glyphs'
import type { Session } from './session'
import { play } from './signs'
import type { Line } from './story/types'
import { speakerOf } from './story/voices'
import { portraitOf } from './theatre/portraits'
import { clock, folds } from './text'
import type { RaceId } from './types'

/** Seconds it takes to read a line, and a breath. */
export const reading = (text: string) => { const wide = (text.match(/[\u4e00-\u9fff]/g) ?? []).length; return 1.3 + wide / 7 + (text.length - wide) / 16 }

/** The face of whoever speaks. */
export function Face({ line: { who, mood = 'calm', race }, home }: { line: Pick<Line, 'who' | 'mood' | 'race'>; home?: RaceId }) {
  const [src, setSrc] = useState(''), { name, tone, race: people } = speakerOf({ who, race }, home)
  useEffect(() => { let gone = false; void Promise.resolve(portraitOf(who, mood, people)).then(made => { if (!gone) setSrc(made ?? '') }, () => {}); return () => { gone = true } }, [who, mood, people])
  return <i className="df-face" aria-hidden="true" style={hush({ '--tone': tone })}>{src ? <img src={src} alt="" draggable={false} /> : name.zh.slice(-1)}</i>
}
const Speaker = ({ line, home, locale }: { line: Line; home?: RaceId; locale: Locale }) => { const { name, tone } = speakerOf(line, home); return name[locale] ? <b style={{ color: tone }}>{name[locale]}</b> : null }

/** Shows what has come over the radio since it was opened, one line after the other, each as long as it takes to read it. */
export function RadioBox({ session, locale, still, onLook, onSpeak }: { session: Session; locale: Locale; /** Nothing moves on while the page rests. */ still: boolean; onLook: (look: NonNullable<Line['look']>) => void; onSpeak: (line: Line, first: boolean) => void }) {
  const s = say(locale), { heard } = session.radio, home = session.battle.sides[0].race.id, [at, setAt] = useState(() => ({ call: heard.length, line: 0 })), call = heard[at.call] && session.radio.callOf(heard[at.call].id), line = call?.lines[at.line], behind = heard.length - at.call > 2
  const next = () => setAt(({ call: n, line: k }) => { const lines = heard[n] && session.radio.callOf(heard[n].id)?.lines.length || 0; return k + 1 < lines ? { call: n, line: k + 1 } : { call: n + 1, line: 0 } })
  const speak = useRef(onSpeak), go = useRef(next)
  useEffect(() => { speak.current = onSpeak; go.current = next })
  useEffect(() => { if (line) speak.current(line, at.line === 0) }, [line, at.line])
  // The last one has been read, and nobody else has anything to say.
  const talking = useRef(false)
  useEffect(() => { if (talking.current && !line) play('radio:out'); talking.current = !!line }, [line])
  // Somebody who says something nobody has written down is skipped.
  useEffect(() => { if (heard[at.call] && !call) go.current() }, [heard, at.call, call])
  useEffect(() => { if (!line || still) return; const id = setTimeout(() => go.current(), reading(line.say[locale]) * (behind ? 600 : 1000)); return () => clearTimeout(id) }, [line, still, behind, locale])
  if (!call || !line) return null
  return <div className="df-radio" role="status" style={hush({ '--tone': speakerOf(line, home).tone })}>
    <Face line={line} home={home} /><p key={at.line}><Speaker line={line} home={home} locale={locale} />{folds(line.say[locale])}</p>
    <span>{line.look && line.look !== 'field' && <button type="button" onClick={() => onLook(line.look!)} title={s('看看那里', 'Look there')} aria-label={s('看看那里', 'Look there')}><Glyph name="eye" size={16} /></button>}
      <button type="button" onClick={next} title={s('下一句', 'Next')} aria-label={s('下一句', 'Next')}><Icon name="next" size={16} /></button></span>
    {call.lines.length > 1 && <i className="df-beats" aria-hidden="true">{call.lines.map((_, k) => <i key={k} data-on={k <= at.line || undefined} />)}</i>}
  </div>
}

/** The words before a battle. The picture turns to whatever is spoken of. */
export function Briefing({ lines, home, locale, onLook, onSpeak, onDone }: { lines: readonly Line[]; home?: RaceId; locale: Locale; onLook: (look: NonNullable<Line['look']>) => void; onSpeak: (line: Line, first: boolean) => void; onDone: (skipped: boolean) => void }) {
  const s = say(locale), [n, setN] = useState(0), line = lines[n], last = n === lines.length - 1, main = useRef<HTMLButtonElement>(null)
  const tell = useRef({ onLook, onSpeak })
  useEffect(() => { tell.current = { onLook, onSpeak } })
  useEffect(() => { if (!line) return; tell.current.onLook(line.look ?? 'field'); tell.current.onSpeak(line, n === 0); main.current?.focus({ preventScroll: true }) }, [line, n])
  if (!line) return null
  return <div className="df-brief-talk" data-sign="usual" role="dialog" aria-label={s('战前简报', 'Briefing')} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onDone(true) } }}>
    <div className="df-brief-box" style={hush({ '--tone': speakerOf(line, home).tone })}>
      <Face line={line} home={home} />
      <div aria-live="polite"><p className="df-brief-who"><Speaker line={line} home={home} locale={locale} /><small>{speakerOf(line, home).post[locale]}</small></p><p className="df-brief-say" key={n}>{folds(line.say[locale])}</p></div>
      <div className="df-brief-way"><i className="df-beats" aria-label={`${n + 1} / ${lines.length}`}>{lines.map((_, k) => <i key={k} data-on={k <= n || undefined} />)}</i>
        <button type="button" className="df-plain" onClick={() => onDone(true)}>{s('跳过', 'Skip')}</button>
        <button type="button" className="df-go" ref={main} onClick={() => last ? onDone(false) : setN(n + 1)}>{last ? s('看任务', 'To the task') : s('下一句', 'Next')}<Icon name="next" size={18} /></button></div>
    </div>
  </div>
}
/** A few lines one below the other: the answer after a battle, a briefing that is read again, the log. */
export const Lines = ({ lines, home, locale }: { lines: readonly Line[]; home?: RaceId; locale: Locale }) => <div className="df-lines">{lines.map((line, k) => <div key={k} data-voice={line.who} style={hush({ '--tone': speakerOf(line, home).tone })}><Face line={line} home={home} /><p><Speaker line={line} home={home} locale={locale} />{folds(line.say[locale])}</p></div>)}</div>

/** Everything that has been on the air in this battle, with its time. */
export function RadioLog({ session, locale }: { session: Session; locale: Locale }) {
  const s = say(locale), { heard } = session.radio
  if (!heard.length) return <p className="df-note">{s('还没有人说过话。', 'Nobody has said anything yet.')}</p>
  return <ol className="df-log">{[...heard].reverse().map(({ t, id }) => { const call = session.radio.callOf(id); return call && <li key={id}><time>{clock(t / 30)}</time><Lines lines={call.lines} home={session.battle.sides[0].race.id} locale={locale} /></li> })}</ol>
}
