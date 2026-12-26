// The few things all pages are made of.
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { Locale } from '../../src/shared/types'
import { Icon } from '../../src/web/icons'
import { Glyph, raceGlyph, type GlyphName } from '../../src/web/minigames/star-claw/glyphs'
import type { RaceId } from '../../src/web/minigames/star-claw/types'
import { words } from './route'
import { asking } from './wayback'

/** The colour of a race in menus and charts. */
export const TINT: Record<RaceId, string> = { human: '#6fb7ff', swarm: '#c9b98a', radiant: '#ffd878', dark: '#e2685c', meteor: '#b3a2ff' }

/** Counts how often the screen was turned or pulled to another size. What had been scrolled into sight has to be found again then. The address bar of a phone, which comes and goes, does not count. */
export function useTurns() {
  const [turns, setTurns] = useState(0)
  useEffect(() => {
    let wide = innerWidth, high = innerHeight, frame = 0
    const look = () => { if (innerWidth === wide && Math.abs(innerHeight - high) < 120) return; wide = innerWidth; high = innerHeight; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setTurns(n => n + 1)) }
    addEventListener('resize', look); return () => { cancelAnimationFrame(frame); removeEventListener('resize', look) }
  }, [])
  return turns
}

/** A page with its title, the way back, and whatever tools it needs at the right. */
export function Page({ title, kicker, locale, onBack, tools, wide, className = '', children }: { title: string; kicker?: ReactNode; locale: Locale; onBack: () => void; tools?: ReactNode; wide?: boolean; className?: string; children: ReactNode }) {
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [])
  return <div className={'sl-page ' + className} data-wide={wide || undefined}>
    <header className="sl-head"><button type="button" className="sl-back" onClick={onBack}><Icon name="previous" size={20} /><span>{words(locale)('返回', 'Back')}</span></button>
      <div>{kicker && <small>{kicker}</small>}<h1 ref={head} tabIndex={-1}>{title}</h1></div>{tools && <div className="sl-tools">{tools}</div>}</header>
    <div className="sl-body">{children}</div>
  </div>
}
export function Button({ kind = 'plain', glyph, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'gold' | 'plain' | 'ghost' | 'risk'; glyph?: GlyphName }) {
  return <button type="button" {...rest} className={`sl-button ${rest.className ?? ''}`} data-kind={kind}>{glyph && <Glyph name={glyph} size={18} />}{children}</button>
}
/** One of a few. */
export function Choice<T extends string | number>({ label, value, options, onChange, tip }: { label: ReactNode; value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (value: T) => void; tip?: ReactNode }) {
  return <div className="sl-choice" role="group" aria-label={typeof label === 'string' ? label : undefined}><span>{label}</span><div>{options.map(([id, name]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>)}</div>{tip && <small>{tip}</small>}</div>
}
export function Switch({ label, on, onChange, tip }: { label: ReactNode; on: boolean; onChange: (on: boolean) => void; tip?: ReactNode }) {
  return <label className="sl-switch"><span>{label}{tip && <small>{tip}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={event => onChange(event.target.checked)} /><i aria-hidden="true" /></label>
}
export function Slider({ label, value, min = 0, max = 1, step = .05, onChange, show = v => Math.round(v * 100) + '%' }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (value: number) => void; show?: (value: number) => string }) {
  return <label className="sl-slider"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} style={{ '--at': (value - min) / (max - min) } as React.CSSProperties} onChange={event => onChange(Number(event.target.value))} /><output>{show(value)}</output></label>
}
export const Panel = ({ title, children, className = '', aside }: { title?: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }) =>
  <section className={'sl-panel ' + className}>{title && <h2>{title}{aside && <span>{aside}</span>}</h2>}{children}</section>
export const StarRow = ({ n, locale }: { n: number; locale: Locale }) => <span className="sl-stars" role="img" aria-label={words(locale)(`${n} 颗星，共 3 颗`, `${n} of 3 stars`)}>{[1, 2, 3].map(k => <i key={k} data-on={k <= n || undefined}><Glyph name="star" size={16} /></i>)}</span>
export const RaceMark = ({ race, size = 24 }: { race: RaceId; size?: number }) => <span className="sl-race" style={{ color: TINT[race] }}><Glyph name={raceGlyph(race)} size={size} /></span>

/** A question that has to be answered before anything else. */
export function Ask({ title, children, onClose, label }: { title: string; children: ReactNode; onClose: () => void; label?: string }) {
  const node = useRef<HTMLDialogElement>(null)
  // Opening puts the focus on the first button, which may stand at the very end of a long text: reading still begins at the top.
  useEffect(() => { const dialog = node.current, answered = asking(); dialog?.showModal(); dialog?.scrollTo(0, 0); return () => { dialog?.close(); answered() } }, [])
  // Whoever swipes back twice closes the browser's dialog even where the game only wanted to go to the page before: then it opens again.
  const shut = () => setTimeout(() => { const dialog = node.current; if (dialog?.isConnected && !dialog.open) dialog.showModal() })
  return <dialog ref={node} className="sl-ask" aria-label={label ?? title} onCancel={event => { event.preventDefault(); onClose() }} onClose={shut} onKeyDown={event => event.stopPropagation()} onClick={event => { if (event.target === node.current) onClose() }}><div><h2>{title}</h2>{children}</div></dialog>
}
