// The report of a battle, folded up on the card after it and spread out on a page of its own: what decided it, which star is missing, how
// both armies and both cores fared, what happened when, what became of the decisions, and the books. Every sentence comes from `../report.ts`.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../../shared/types'
import { COLOURS } from '../after'
import { buildById, tacticById, unitIndex, UNITS } from '../content'
import { hush, Pic, say } from '../desk'
import { buildGlyph, Glyph, klassGlyph, raceGlyph, siteGlyph, TACTIC_GLYPH, type GlyphName } from '../glyphs'
import { face, faceOf, type Portraits } from '../portraits'
import { reportOf, SECOND, weighty, type Chain, type Curve, type Moment, type MomentKind, type Party, type Proof, type Report as Facts } from '../report'
import type { Session } from '../session'
import { siteById } from '../sites'
import { clock, count, folds } from '../text'
import type { Side, SiteKind } from '../types'
import './report.css'

/** Steps before a moment at which a replay begins, so that one sees how it comes to it. */
export const LEAD = 5 * SECOND
const SIDES = [0, 1] as const
const at = (step: number) => clock(Math.floor(step / SECOND))
/** What the two sides are called. Whoever has only looked on has no side of his own. */
export const sideName = (side: Side, watched: boolean, locale: Locale) => watched ? COLOURS[side][locale] : side ? locale === 'zh' ? '敌军' : 'Enemy' : locale === 'zh' ? '你' : 'You'

const GLYPHS: Record<MomentKind, GlyphName> = { scan: 'radar', swap: 'swap', out: 'march', right: 'aim', build: 'hammer', raise: 'up', learn: 'flask', cast: 'aim', raze: 'wreck', place: 'flag', raid: 'shield', fell: 'swords', lost: 'warning', core: 'warning', charge: 'gate', task: 'star', duty: 'auto', send: 'march', clash: 'swords', storm: 'nova', radio: 'book', end: 'flag' }
export function momentGlyph({ k, about = '' }: Moment): GlyphName {
  if (k === 'cast') return TACTIC_GLYPH[about] ?? 'aim'
  if (k === 'build') { const def = buildById.get(about); return def ? buildGlyph(def) : 'hammer' }
  if ((k === 'place' || k === 'raid') && siteById.has(about as SiteKind)) return siteGlyph(about as SiteKind)
  return GLYPHS[k]
}

// ---------------------------------------------------------------- the two curves
const LINES = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000], TICKS = [10, 15, 30, 60, 120, 180, 300, 600, 900, 1800]
const LEFT = 34, RIGHT = 42
function useWidth() {
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0)
  useLayoutEffect(() => { const node = box.current!, look = () => setWidth(node.clientWidth), size = new ResizeObserver(look); look(); size.observe(node); return () => size.disconnect() }, [])
  return [box, width] as const
}
/** The entry of the books that is closest to a moment. */
const nearest = (times: readonly number[], seconds: number) => times.reduce((best, time, k) => Math.abs(time - seconds) < Math.abs(times[best] - seconds) ? k : best, 0)
/** Two names at the ends of two lines keep their distance. */
function apart([a, b]: readonly [number, number], least: number, low: number, high: number): [number, number] {
  const mid = Math.min(high - least / 2, Math.max(low + least / 2, (a + b) / 2))
  return Math.abs(a - b) >= least ? [a, b] : a <= b ? [mid - least / 2, mid + least / 2] : [mid + least / 2, mid - least / 2]
}
interface CurvesProps { curve: Curve; moments: readonly Moment[]; rift: boolean; hold: number; watched: boolean; locale: Locale; /** Seconds the pointer stands at, or null for the end. */ now: number | null; low?: boolean; onLook: (seconds: number | null) => void; onPin: (seconds: number) => void; onGo?: () => void }
/** Both armies and both cores on one clock. The names above the lines say the values under the pointer, so that no finger hides them. */
function Curves({ curve, moments, rift, hold, watched, locale, now, low = false, onLook, onPin, onGo }: CurvesProps) {
  const s = say(locale), [box, width] = useWidth(), held = useRef(false), name = useId(), { time, power, core } = curve, end = time[time.length - 1] || 1, k = now === null ? time.length - 1 : nearest(time, now), wide = Math.max(1, width - LEFT - RIGHT)
  const x = (seconds: number) => LEFT + Math.min(1, seconds / end) * wide, most = Math.max(10, ...power[0], ...power[1]), step = LINES.find(o => most / o <= 3) ?? most, high = low ? 84 : 118, deep = low ? 42 : 56, pad = 7
  const up = (value: number) => pad + (1 - value / (most * 1.04)) * (high - pad), down = (share: number) => pad + (1 - share) * (deep - pad), row = deep + 13, tick = TICKS.find(o => end / o <= Math.max(2, wide / 58)) ?? end
  const line = (list: readonly number[], y: (value: number) => number) => list.map((value, n) => `${n ? 'L' : 'M'}${x(time[n]).toFixed(1)} ${y(value).toFixed(1)}`).join('')
  const values = (list: Curve['power'], show: (value: number) => string) => SIDES.map(side => <span key={side} data-side={side}><svg width="20" height="8" aria-hidden="true"><path d="M1 4H19" /></svg>{sideName(side, watched, locale)}<b>{show(list[side][k])}</b></span>)
  const percent = (share: number) => Math.round(share * 100) + '%', ends = (list: Curve['power'], y: (value: number) => number, height: number) => apart([y(list[0][time.length - 1]), y(list[1][time.length - 1])], 14, 6, height - 2)
  const look = (event: PointerEvent<HTMLDivElement>) => {
    const { left } = event.currentTarget.getBoundingClientRect(), seconds = Math.max(0, Math.min(1, (event.clientX - left - LEFT) / wide)) * end, close = moments.reduce<Moment | null>((best, o) => Math.abs(o.t / SECOND - seconds) < Math.abs((best?.t ?? Infinity) / SECOND - seconds) ? o : best, null)
    // Close to one of the marks it is the mark that is meant.
    return close && Math.abs(x(close.t / SECOND) - x(seconds)) < 6 ? close.t / SECOND : time[nearest(time, seconds)]
  }
  const press = (event: KeyboardEvent) => {
    const here = now ?? end, stops = moments.map(o => o.t / SECOND)
    const to = { ArrowLeft: time.findLast(o => o < here - .01), ArrowRight: time.find(o => o > here + .01), PageUp: stops.findLast(o => o < here - .01), PageDown: stops.find(o => o > here + .01), Home: 0, End: end }[event.key]
    if (event.key === 'Enter' && onGo) onGo(); else if (to !== undefined) onPin(to); else if (!event.key.startsWith('Arrow') && !event.key.startsWith('Page')) return
    event.preventDefault()
  }
  const plot = (list: Curve['power'], y: (value: number) => number, height: number, sides: readonly Side[], show: (value: number) => string, lines: readonly number[]) => {
    const names = ends(list, y, height)
    return <>
      {lines.map(value => <g key={value} className="br-grid"><path d={`M${LEFT} ${y(value).toFixed(1)}H${LEFT + wide}`} data-floor={!value || undefined} /><text x={LEFT - 6} y={y(value) + 4} textAnchor="end">{show(value)}</text></g>)}
      <path className="br-area" d={`${line(list[0], y)}L${x(end)} ${y(0)}L${x(time[0]).toFixed(1)} ${y(0)}Z`} />
      {sides.toReversed().map(side => <path key={side} className="br-line" data-side={side} d={line(list[side], y)} />)}
      {now !== null && <path className="br-hair" d={`M${x(time[k]).toFixed(1)} 0V${height + 40}`} />}
      {sides.toReversed().map(side => <circle key={side} className="br-spot" data-side={side} cx={x(time[k])} cy={y(list[side][k])} r="4.5" />)}
      {sides.map(side => <text key={side} className="br-name" x={LEFT + wide + 9} y={names[side] + 4}>{sideName(side, watched, locale)}</text>)}
    </>
  }
  const told = `${clock(time[k])}${s('，场上兵力 ', ', strength ')}${SIDES.map(side => sideName(side, watched, locale) + ' ' + power[side][k]).join(s('，', ', '))}${s('，核心 ', ', cores ')}${(rift ? [0] as const : SIDES).map(side => sideName(side, watched, locale) + ' ' + percent(core[side][k])).join(s('，', ', '))}`
  return <div className="br-curves" ref={box} role="slider" tabIndex={0} aria-labelledby={name} aria-valuemin={0} aria-valuemax={Math.round(end)} aria-valuenow={Math.round(time[k])} aria-valuetext={told} onKeyDown={press}
    onPointerDown={event => { if (event.button) return; held.current = true; event.currentTarget.setPointerCapture(event.pointerId); onPin(look(event)) }}
    onPointerMove={event => { if (held.current) onPin(look(event)); else if (event.pointerType === 'mouse') onLook(look(event)) }} onPointerUp={() => { held.current = false }} onPointerCancel={() => { held.current = false }} onPointerLeave={() => onLook(null)}>
    <span className="br-hidden" id={name}>{s('战局曲线，左右键移动，回车从那里回放', 'Curves of the battle. Move with the arrow keys; Enter replays from there')}</span>
    <p className="br-legend"><b>{s('场上兵力', 'Strength in the field')}</b>{values(power, value => String(value))}<time>{clock(time[k])}</time></p>
    {width > 0 && <svg width={width} height={high + 4} aria-hidden="true">{plot(power, up, high, SIDES, String, Array.from({ length: Math.floor(most / step) + 1 }, (_, n) => n * step))}</svg>}
    <p className="br-legend"><b>{s('核心耐久', 'Cores')}</b>{rift ? <>{values(core, percent)[0]}<small>{s('敌方核心在裂隙里，打不坏', 'The enemy core lies in a rift, beyond harm')}</small></> : values(core, percent)}</p>
    {width > 0 && <svg width={width} height={deep + 40} aria-hidden="true">
      {plot(core, down, deep, rift ? [0] : SIDES, percent, [0, .5, 1])}
      {Array.from({ length: Math.floor(end / tick) + 1 }, (_, n) => n * tick).map(seconds => <g key={seconds} className="br-grid"><path d={`M${x(seconds).toFixed(1)} ${deep}v4`} data-floor /><text x={x(seconds)} y={deep + 38} textAnchor="middle">{clock(seconds)}</text></g>)}
      {moments.map(({ t, k: kind, mood }, n) => <path key={n} className="br-mark" data-mood={mood} data-on={now !== null && Math.abs(t / SECOND - now) < .02 || undefined} transform={`translate(${x(t / SECOND).toFixed(1)} ${row})`} d={kind === 'end' ? 'M-4.500 6V-6.500H5L2.500 -3L5 .500H-2.500V6Z' : mood > 0 ? 'M0 -5L5.500 4.500H-5.500Z' : mood < 0 ? 'M0 5L5.500 -4.500H-5.500Z' : 'M-3.800 0a3.800 3.800 0 1 0 7.600 0a3.800 3.800 0 1 0 -7.600 0'} />)}
    </svg>}
    {hold > 0 && <small className="br-foot">{s(`星门要守 ${clock(hold)}`, `The gate had to be held for ${clock(hold)}`)}</small>}
  </div>
}

// ---------------------------------------------------------------- what happened when
export function MomentRow({ moment, locale, on = false, onJump, onLook }: { moment: Moment; locale: Locale; on?: boolean; onJump?: (tick: number) => void; onLook?: (seconds: number | null) => void }) {
  const { t, text, note, mood, k } = moment, s = say(locale), from = Math.max(0, t - LEAD), inner = <><time>{at(t)}</time><i aria-hidden="true"><Glyph name={momentGlyph(moment)} size={17} /></i><span><b>{folds(text[locale])}</b>{note && <small>{folds(note[locale])}</small>}</span></>
  const over = onLook && { onPointerEnter: () => onLook(t / SECOND), onPointerLeave: () => onLook(null), onFocus: () => onLook(t / SECOND), onBlur: () => onLook(null) }
  return <li className="br-moment" data-mood={mood} data-k={k} data-on={on || undefined}>{onJump ? <button type="button" onClick={() => onJump(from)} title={s(`从 ${at(from)} 看回放`, `Replay from ${at(from)}`)} {...over}>{inner}<em aria-hidden="true"><Glyph name="play" size={15} /></em></button> : <p {...over}>{inner}</p>}</li>
}

// ---------------------------------------------------------------- decisions
const PROOFS: Record<Proof, [zh: string, en: string]> = { clear: ['有效果', 'It worked'], some: ['有些作用', 'Some effect'], quiet: ['没看出作用', 'No effect seen'], late: ['来得太晚', 'Too late'], none: ['', ''] }
/** A unit has a face in the colours of its side, a building one of its own. */
const chainFace = (about: string) => unitIndex.has(about) ? faceOf(0, unitIndex.get(about)!) : face(0, about)
function ChainCard({ chain, sheet, locale, onJump }: { chain: Chain; sheet: Portraits | null; locale: Locale; onJump?: (tick: number) => void }) {
  const s = say(locale), { t, proof, knew, did, then, about } = chain, from = Math.max(0, t - LEAD), unit = unitIndex.get(about), def = buildById.get(about)
  return <li className="br-chain" data-proof={proof}>
    <header><Pic sheet={sheet} id={chainFace(about)} fallback={unit !== undefined ? klassGlyph(UNITS[unit].klass) : def ? buildGlyph(def) : 'flag'} /><time>{at(t)}</time>{PROOFS[proof][0] && <em>{s(...PROOFS[proof])}</em>}
      {onJump && <button type="button" onClick={() => onJump(from)} title={s(`从 ${at(from)} 看回放`, `Replay from ${at(from)}`)}><Glyph name="play" size={15} />{s('回放', 'Replay')}</button>}</header>
    <dl><div><dt>{s('当时知道', 'Known then')}</dt><dd>{folds(knew[locale])}</dd></div><div><dt>{s('做了什么', 'What was done')}</dt><dd><b>{folds(did[locale])}</b></dd></div>{then.length > 0 && <div><dt>{s('后来', 'And then')}</dt><dd>{then.map(({ [locale]: text }) => <p key={text}>{folds(text)}</p>)}</dd></div>}</dl>
  </li>
}

// ---------------------------------------------------------------- the books of one side
function Army({ party, side, watched, sheet, locale }: { party: Party; side: Side; watched: boolean; sheet: Portraits | null; locale: Locale }) {
  const s = say(locale), { rows, fates, towers, tactics, rest, turned } = party, taken = rows.some(row => row.stolen), again = rows.some(row => row.risen)
  const sums: [string, number, string?][] = [
    [s('累计派出', 'Sent out'), party.sent, party.posted ? s(`其中 ${party.posted} 人开局就在场上`, `${party.posted} of them were there from the beginning`) : undefined],
    [s('最多时在场', 'Most at once'), party.peak], [s('结束时在场', 'Left at the end'), party.last],
    ...party.inside ? [[s('驻守据点', 'In garrisons'), party.inside, s('结束时在据点里面，不算在场', 'Inside a place at the end, not in the field')] as [string, number, string]] : [],
    ...party.gone ? [[s('自行离场', 'Left on their own'), party.gone, s('没有阵亡，自己停下离开了', 'They have not fallen, they stopped and were gone')] as [string, number, string]] : [],
    [s('阵亡', 'Fallen'), party.fallen], ...taken ? [[s('被对方控制', 'Taken over'), party.stolen, s('没有阵亡，换了一方作战', 'They did not fall. They fought on for the other side')] as [string, number, string]] : [],
    ...again ? [[s('重新站起', 'Back on their feet'), party.risen] as [string, number]] : [], [s('击败对方', 'Enemies felled'), party.felled], ...party.guards ? [[s('击败守军', 'Guards felled'), party.guards, s('据点里的中立守军', 'Neutral guards of the places')] as [string, number, string]] : []]
  const fell: [string, number][] = [[s('部队', 'Troops'), fates.troops], [s('炮塔', 'Towers'), fates.towers], [s('战术', 'Tactics'), fates.tactics], [s('其他', 'Other'), fates.other]], worst = Math.max(1, ...fell.map(([, n]) => n)), felled = (n: number) => n ? s(`放倒 ${n} 个`, `${n} felled`) : s('没有放倒谁', 'nobody felled')
  const mixed = tactics.list.some(({ id }) => ['drop', 'frenzy'].includes(tacticById.get(id)?.effect ?? ''))
  return <section className="br-army" data-side={side}>
    <h4><Glyph name={raceGlyph(party.race)} size={24} />{party.name[locale]}<small>{watched ? COLOURS[side][locale] : side ? s('敌军', 'The enemy') : s('你和副官', 'You and your aide')}</small></h4>
    <dl className="br-sums">{sums.map(([label, n, tip]) => <div key={label} title={tip}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
    {rows.length > 0 && <table><caption className="br-hidden">{s('各兵种的出兵、阵亡、击败和伤害', 'Sent, fallen, felled and damage of every kind of soldier')}</caption>
      <thead><tr><th scope="col">{s('兵种', 'Kind')}</th><th scope="col">{s('派出', 'Sent')}</th><th scope="col">{s('阵亡', 'Fallen')}</th><th scope="col">{s('击败', 'Felled')}</th>
        <th scope="col" title={s('打在部队身上的伤害', 'Damage done to troops')}>{s('伤害', 'Damage')}</th><th scope="col" title={s('打在建筑和核心上的伤害', 'Damage done to buildings and cores')}>{s('拆建筑', 'Razing')}</th></tr></thead>
      <tbody>{rows.map(({ unit, sent, fallen, risen, stolen, taken, felled, harm, razed }) => <tr key={unit}>
        <th scope="row"><span><Pic sheet={sheet} id={faceOf(side, unit)} fallback={klassGlyph(UNITS[unit].klass)} />
          <span>{UNITS[unit].name[locale]}{stolen > 0 && <small>{s(`${stolen} 个被对方控制`, `${stolen} taken over`)}</small>}{taken > 0 && <small>{s(`${taken} 个是控制来的`, `${taken} taken from the enemy`)}</small>}{risen > 0 && <small>{s(`${risen} 个重新站起`, `${risen} up again`)}</small>}</span></span></th>
        {[sent, fallen, felled].map((n, k) => <td key={k} data-none={!n || undefined}>{n}</td>)}{[harm, razed].map((n, k) => <td key={k} data-none={!n || undefined}>{count(n)}</td>)}</tr>)}</tbody></table>}
    {party.fallen > 0 && <div className="br-fates"><h5>{s('阵亡的倒在谁手里', 'What the fallen fell to')}</h5><dl>{fell.map(([label, n]) => <div key={label}><dt>{label}</dt><dd style={hush({ '--share': n / worst })}>{n > 0 && <i aria-hidden="true" />}{n}</dd></div>)}</dl></div>}
    {(towers.harm > 0 || tactics.list.length > 0 || rest.felled > 0 || turned.felled + turned.razed > 0) && <div className="br-aids"><h5>{s('炮塔和战术', 'Towers and tactics')}</h5><ul>
      {towers.harm > 0 && <li><Glyph name="turret" size={18} /><span><b>{s('炮塔和核心', 'Towers and core')}</b>{felled(towers.felled)}{s(`，伤害 ${count(towers.harm)}`, `, ${count(towers.harm)} damage`)}{towers.list.length > 0 && <small>{towers.list.slice(0, 5).map(o => `${o.name[locale]} ${o.felled}`).join(s('，', ', '))}</small>}</span></li>}
      {tactics.list.map(({ id, name, times, felled: n, heads, kept, mended }) => {
        const effect = tacticById.get(id)?.effect
        return <li key={id}><Glyph name={TACTIC_GLYPH[id] ?? 'aim'} size={18} /><span><b>{name[locale]} ×{times}</b>
          {effect === 'bastion' ? s(`挡下 ${count(kept)} 点伤害`, `${count(kept)} damage kept off`) : effect === 'mend' ? s(`回了 ${count(mended)} 点血`, `${count(mended)} health given back`)
            : (heads ? s(`来了 ${heads} 人，`, `${heads} came with it, `) : effect === 'frenzy' ? s('持续期间', 'While it lasted, ') : '') + felled(n)}</span></li>
      })}
      {rest.felled > 0 && <li><Glyph name="burst" size={18} /><span><b>{s('地上的火和酸、倒下时的爆炸', 'Fire and acid on the ground, bursts of the fallen')}</b>{felled(rest.felled)}{rest.harm > 0 && s(`，伤害 ${count(rest.harm)}`, `, ${count(rest.harm)} damage`)}</span></li>}
      {turned.felled + turned.razed > 0 && <li><Glyph name="shield" size={18} /><span><b>{s('弹回去的子弹', 'Shots sent back')}</b>{felled(turned.felled)}{turned.razed > 0 && s(`，拆建筑 ${count(turned.razed)}`, `, ${count(turned.razed)} damage to buildings`)}</span></li>}</ul>
      {mixed && <p className="df-note">{s('战术带来的兵、士气高涨的兵放倒的敌人，也算在上面的兵种里', 'Whoever was felled by troops of a tactic also counts for these troops in the table above')}</p>}</div>}
  </section>
}

// ---------------------------------------------------------------- all of it
/** A part of the report: open on a page, folded up on the card until somebody wants to know. */
function Part({ glyph, title, sub, card, children }: { glyph: GlyphName; title: string; sub?: string; card: boolean; children: ReactNode }) {
  const head = <><Glyph name={glyph} size={19} /><b>{title}</b>{sub && <small>{sub}</small>}</>
  return card ? <details className="br-part"><summary>{head}</summary><div>{children}</div></details> : <section className="br-part"><h3>{head}</h3><div>{children}</div></section>
}
export interface ReportProps {
  /** The battle after its end, or one that was restored from its tape. */
  session: Session
  locale: Locale
  sheet: Portraits | null
  /** On the card after the battle, which says itself who has won and why. */
  card?: boolean
  /** Shows the battle from a step on. */
  onJump?: (tick: number) => void
  /** Shows it from the beginning. */
  onReplay?: () => void
}
export function Report({ session, locale, sheet, card = false, onJump, onReplay }: ReportProps) {
  const facts: Facts = useMemo(() => reportOf(session), [session]), { watched, title, reasons, stars, missing, moments, chains, curve, rift, hold, sides, tips, end } = facts, s = say(locale), top = useMemo(() => weighty(moments), [moments])
  const [all, setAll] = useState(false), [pin, setPin] = useState<number | null>(null), [seen, setSeen] = useState<number | null>(null), now = seen ?? pin, list = all ? moments : top, close = now === null ? null : top.find(o => Math.abs(o.t / SECOND - now) < 2.6) ?? null
  useEffect(() => { setPin(null); setSeen(null); setAll(false) }, [session])
  const go = () => { if (pin === null) (onReplay ?? (() => onJump?.(0)))(); else onJump?.(Math.round(pin * SECOND)) }, plays = !!(onJump ?? onReplay)
  return <div className="br" data-card={card || undefined} data-won={end?.won || undefined} data-testid="interstellar-report">
    {!card && <header className="br-head"><h2>{folds(title[locale])}</h2>
      {reasons.length > 0 && <ul className="br-reasons">{reasons.map(({ [locale]: text }) => <li key={text}>{folds(text)}</li>)}</ul>}
      {stars.length > 0 && <ul className="br-stars">{stars.map(({ name, got, short }) => <li key={name.en + name.zh} data-on={got || undefined}><Glyph name="star" size={20} /><span><b>{folds(name[locale])}</b><small>{got ? s('拿到了', 'Earned') : folds(short?.[locale] ?? s('没拿到', 'Not earned'))}</small></span></li>)}</ul>}</header>}
    {missing && <p className="br-missing"><Glyph name="aim" size={18} /><span>{folds(missing[locale])}</span></p>}
    <div className="br-over">
      <Curves curve={curve} moments={top} rift={rift} hold={hold} watched={watched} locale={locale} now={now} low={card} onLook={setSeen} onPin={seconds => { setPin(seconds); setSeen(null) }} onGo={plays ? go : undefined} />
      <div className="br-here"><p>{close ? <><time>{at(close.t)}</time>{folds(close.text[locale])}</> : <small>{now === null ? s('在曲线上点一下，选回放的起点', 'Tap the curves to choose where a replay begins') : s('▲ 对己方有利　▼ 对己方不利　● 其他', '▲ good for this side  ▼ bad for it  ● neither')}</small>}</p>
        {plays && <button type="button" className={card ? 'df-plain' : 'df-go'} onClick={go}><Glyph name="play" size={18} />{pin === null ? s('看回放', 'Watch the replay') : s(`从 ${clock(pin)} 看回放`, `Replay from ${clock(pin)}`)}</button>}</div>
    </div>
    <Part glyph="clock" title={s('时间轴', 'Time line')} sub={all ? s(`共 ${moments.length} 件事`, `All ${moments.length} entries`) : s(`最要紧的 ${top.length} 件事`, `The ${top.length} that mattered most`)} card={card}>
      <ol className="br-moments" data-all={all || undefined}>{list.map((moment, n) => <MomentRow key={n + ':' + moment.t} moment={moment} locale={locale} on={now !== null && Math.abs(moment.t / SECOND - now) < .02} onJump={onJump} onLook={setSeen} />)}</ol>
      {moments.length > top.length && <button type="button" className="br-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? s('只看要紧的', 'Only what mattered most') : s(`看全部 ${moments.length} 件事`, `Show all ${moments.length} entries`)}</button>}</Part>
    {chains.length > 0 && <Part glyph="scale" title={s('关键决定', 'Decisions')} sub={s('当时知道什么、做了什么、后来怎样', 'What was known, what was done, what came of it')} card={card}><ul className="br-chains">{chains.map((chain, n) => <ChainCard key={n} chain={chain} sheet={sheet} locale={locale} onJump={onJump} />)}</ul></Part>}
    <Part glyph="swords" title={s('兵种和战损', 'Troops and losses')} sub={s('派出、阵亡、击败和伤害', 'Sent, fallen, felled and damage')} card={card}><div className="br-armies">{SIDES.map(side => <Army key={side} party={sides[side]} side={side} watched={watched} sheet={sheet} locale={locale} />)}</div></Part>
    {!card && tips.length > 0 && <Part glyph="wand" title={s('下一局试试', 'Try this next time')} card={false}><ul className="br-tips">{tips.map(({ [locale]: text }) => <li key={text}>{folds(text)}</li>)}</ul></Part>}
  </div>
}
