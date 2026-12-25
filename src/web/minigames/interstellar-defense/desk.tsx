// What all panels around the battlefield are made of: pictures, prices, sheets, and the marks that say what a kind of
// soldier is for and how it does against another one.
import type { CSSProperties, ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { MAX_LEVEL, UNITS } from './content'
import type { Battle } from './engine'
import { Glyph, klassGlyph, type GlyphName } from './glyphs'
import { KLASSES } from './klass'
import { face, portraitStyle, type Portraits } from './portraits'
import type { Klass, Owner, Side } from './types'

/** What every panel needs to know. `glow` is the thing the opening hints want pressed next. */
export interface Desk { battle: Battle; side: Side; locale: Locale; sheet: Portraits | null; glow: (key: string) => true | undefined }
export const say = (locale: Locale) => (zh: string, en: string) => locale === 'zh' ? zh : en
export const hush = (style: Record<string, number | string>) => style as CSSProperties

export function Pic({ sheet, id, fallback = 'flag' }: { sheet: Portraits | null; id: string; fallback?: GlyphName }) {
  const there = sheet?.at.has(id)
  return <i className="df-pic" aria-hidden="true" style={sheet && there ? portraitStyle(sheet, id) : undefined}>{!there && <Glyph name={fallback} size={26} />}</i>
}
export const LEVELS = Array.from({ length: MAX_LEVEL }, (_, k) => k + 1)
/** The same thing at several levels, side by side. */
export const Ranks = ({ sheet, side, id, levels = LEVELS, name }: { sheet: Portraits | null; side: Owner; id: string; levels?: readonly number[]; name: (level: number) => string }) => <p className="df-ranks">{levels.map(level => <span key={level}><Pic sheet={sheet} id={face(side, id, level)} />{name(level)}</span>)}</p>
export const Price = ({ value, short }: { value: number; short?: boolean }) => <span className="df-price" data-short={short || undefined}><Glyph name="crystal" size={14} />{value}</span>

/** What a kind of soldier is for: a sign and a word. */
export const Role = ({ klass, locale }: { klass: Klass; locale: Locale }) => <span className="df-role" title={KLASSES[klass].tip[locale]}><Glyph name={klassGlyph(klass)} size={14} />{KLASSES[klass].name[locale]}</span>
/** Whom somebody beats, or by whom he is beaten: faces with their names. */
export function Rivals({ units, good, sheet, side, locale }: { units: readonly number[]; good: boolean; sheet: Portraits | null; side: Owner; locale: Locale }) {
  if (!units.length) return null
  return <span className="df-rivals" data-good={good || undefined}><b>{good ? locale === 'zh' ? '克制' : 'Beats' : locale === 'zh' ? '害怕' : 'Fears'}</b>{units.map(k => <span key={k}><Pic sheet={sheet} id={face(side, UNITS[k].id)} fallback={klassGlyph(UNITS[k].klass)} />{UNITS[k].name[locale]}</span>)}</span>
}
/** How a squad does against what the enemy has: a needle between red and green, and the word for it. */
export function Balance({ value, locale }: { value: number; locale: Locale }) {
  const s = say(locale), word = value >= .15 ? s('克制敌军', 'Beats them') : value >= .05 ? s('占便宜', 'Does well') : value > -.05 ? s('不分上下', 'Even') : value > -.15 ? s('吃亏', 'Struggles') : s('被克制', 'Loses to them')
  return <span className="df-balance" data-tone={value >= .05 ? 'good' : value > -.05 ? 'even' : 'bad'} style={hush({ '--at': Math.max(0, Math.min(1, .5 + value * 1.5)) })}><i aria-hidden="true" />{word}</span>
}

export function Sheet({ title, pic, sub, onClose, children, locale, away, kind }: { away: boolean; kind?: string; title: ReactNode; pic?: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; locale: Locale }) {
  return <section className="df-sheet" data-away={away || undefined} data-kind={kind}>
    <header>{pic}<div><h2>{title}</h2>{sub && <p>{sub}</p>}</div><button type="button" className="df-close" onClick={onClose} aria-label={locale === 'zh' ? '关闭' : 'Close'}><Icon name="close" size={20} /></button></header>
    {children}
  </section>
}
/** What a building does now and what it does one level up. */
export type Gain = readonly [label: string, now: number, then: number]
/** Small numbers keep one decimal. */
export const figure = (n: number) => n < 20 && n % 1 > .05 ? n.toFixed(1) : String(Math.round(n))
export const Gains = ({ gains }: { gains: readonly Gain[] }) => <small className="df-gains">{gains.map(([label, now, then]) => <span key={label}>{label} {figure(now)}<i>→</i><b>{figure(then)}</b></span>)}</small>
