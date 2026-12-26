// What the pages around the battles are made of.
import type { ReactNode } from 'react'
import type { Locale } from '../../../../shared/types'
import { Icon } from '../../../icons'
import { RACES } from '../content'
import { say } from '../desk'
import { Glyph, raceGlyph, type GlyphName } from '../glyphs'
import type { RaceId, Side } from '../types'
import { Backdrop } from './Backdrop'

export { RACE_TONE } from './tones'

/** The head of every page: the way back, what it is, and whatever belongs to all of it. Behind the page stands the gate, unless it has a sky of its own. */
export function Head({ title, sub, back, bare = false, children }: { title: ReactNode; sub?: ReactNode; back?: { label: string; go: () => void }; bare?: boolean; children?: ReactNode }) {
  return <header className="fl-head">{!bare && <Backdrop />}{back && <button type="button" className="fl-back" onClick={back.go}><Icon name="previous" size={18} /><span>{back.label}</span></button>}
    <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <nav>{children}</nav>}</header>
}
/** A row of answers to one question. */
export function Choice<T extends string>({ label, value, options, tip, onChoose, aside }: { label: string; value: T; options: readonly { id: T; name: string; glyph?: GlyphName }[]; tip?: ReactNode; onChoose: (value: T) => void; aside?: ReactNode }) {
  return <div className="df-choice" role="group" aria-label={label}><span>{label}{aside}</span><div>{options.map(({ id, name, glyph }) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChoose(id)}>{glyph && <Glyph name={glyph} size={18} />}{name}</button>)}</div>{tip && <small>{tip}</small>}</div>
}
export function RaceChoice({ label, value, side, locale, onChoose, brief = false }: { label: string; value: RaceId; side: Side; locale: Locale; onChoose: (race: RaceId) => void; brief?: boolean }) {
  const s = say(locale), chosen = RACES.find(o => o.id === value)!
  return <div className="df-choice" role="group" aria-label={label}><span>{label}</span><div>{RACES.map(({ id, name }) => <button type="button" key={id} className="df-race" data-side={side} aria-pressed={id === value} onClick={() => onChoose(id)}>
    <Glyph name={raceGlyph(id)} size={26} /><b>{name[locale]}</b></button>)}</div>{!brief && <small>{chosen.tip[locale]}{s('。', '. ')}<b>{chosen.gift.name[locale]}</b>{s('：', ': ')}{chosen.gift.tip[locale]}</small>}</div>
}
export function Switch({ label, tip, on, onTurn }: { label: string; tip?: string; on: boolean; onTurn: (on: boolean) => void }) {
  return <button type="button" className="fl-switch" role="switch" aria-checked={on} onClick={() => onTurn(!on)}><span><b>{label}</b>{tip && <small>{tip}</small>}</span><i aria-hidden="true" /></button>
}
/** `YYYY-MM-DD HH:MM` in the player's own time. */
export function when(at: number, locale: Locale): string { return new Date(at).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }
export const dayOf = (at: number, locale: Locale) => new Date(at).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' })
/** Copies a text, also where the page has no right to the clipboard. Says whether it worked. */
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const box = document.createElement('textarea'); box.value = text; box.style.cssText = 'position:fixed;opacity:0'; document.body.append(box); box.select()
    try { return document.execCommand('copy') } catch { return false } finally { box.remove() }
  }
}
