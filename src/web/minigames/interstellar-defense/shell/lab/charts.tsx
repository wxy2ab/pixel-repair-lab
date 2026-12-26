// The drawings of the laboratory: how both armies shrink, where the damage went, and how several throws of the dice came out. Own squads are
// blue and enemies red, as in every battle; A and B are told apart by their letters and never by a colour.
import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../../../shared/types'
import { hush, say } from '../../desk'
import { margin, POINT, type Books, type Outcome, type Who } from '../../lab'
import { Letter } from './bits'
import { amount, endOf, percent, type Pair } from './words'

const WHO = ['a', 'b'] as const
/** Steps for an axis: 1, 2 or 5 times a power of ten, some three of them. */
function ticks(most: number, about = 3): number[] {
  const rough = most / about, power = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 5, 10].map(n => n * power).find(n => n >= rough * .8) ?? power * 10
  return Array.from({ length: Math.floor(most / step + 1e-6) }, (_, k) => (k + 1) * step)
}
/** Strength of both sides at a moment. */
function standAt({ curve }: Outcome, time: number): [own: number, foe: number] {
  let k = 0
  while (k + POINT < curve.length && curve[k + POINT] <= time + 1e-6) k += POINT
  return [curve[k + 1], curve[k + 2]]
}

/** The strength of both sides over time, A beside B on the same scale. */
export function Curves({ pair, locale }: { pair: Pair; locale: Locale }) {
  const s = say(locale), [at, setAt] = useState<number | null>(null), ends = WHO.map(who => pair[who].curve[pair[who].curve.length - POINT]), long = Math.max(4, ...ends), high = Math.max(1, ...WHO.flatMap(who => pair[who].curve.filter((_, k) => k % POINT))) * 1.06, rows = ticks(high), columns = ticks(long)
  const line = ({ curve }: Outcome, side: 1 | 2) => curve.reduce((path, _, k) => k % POINT ? path : path + `${k ? 'L' : 'M'}${(curve[k] / long * 100).toFixed(2)} ${(100 - curve[k + side] / high * 100).toFixed(2)}`, '')
  const point = (event: PointerEvent<HTMLDivElement>) => { const box = event.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(long, Math.round((event.clientX - box.left) / box.width * long * 2) / 2))) }
  const press = (event: KeyboardEvent) => { const by = ({ ArrowLeft: -1, ArrowRight: 1, PageDown: -5, PageUp: 5 } as Record<string, number>)[event.key]; if (event.key === 'Home') setAt(0); else if (event.key === 'End') setAt(Math.floor(long)); else if (by) setAt(Math.max(0, Math.min(Math.floor(long), Math.round(at ?? 0) + by))); else return; event.preventDefault() }
  return <div className="lb-curves"><p className="lb-key"><span data-side="0"><i />{s('自己', 'Your squad')}</span><span data-side="1"><i />{s('敌人', 'The enemy')}</span><small>{s('纵向是兵力，横向是秒', 'Strength over seconds')}</small></p>
    <div className="lb-two">{WHO.map((who, k) => {
      const outcome = pair[who], end = ends[k], here = at === null ? null : Math.min(at, end), now = here === null ? null : standAt(outcome, here), last = standAt(outcome, end)
      return <figure key={who} data-who={who}><figcaption><Letter post={who} locale={locale} />{now ? <span className="lb-now" role="status"><b>{Math.round(here!)}{s(' 秒', ' s')}</b><span data-side="0"><i />{Math.round(now[0])}</span><span data-side="1"><i />{Math.round(now[1])}</span></span> : <span className="lb-now">{endOf(outcome).word[locale]}</span>}</figcaption>
        <div className="lb-plot" tabIndex={0} role="slider" aria-label={s(`${who.toUpperCase()} 的兵力变化`, `Strength over time, ${who.toUpperCase()}`)} aria-valuemin={0} aria-valuemax={Math.floor(long)} aria-valuenow={Math.round(at ?? 0)} aria-valuetext={now ? s(`第 ${Math.round(here!)} 秒，自己 ${Math.round(now[0])}，敌人 ${Math.round(now[1])}`, `after ${Math.round(here!)} s: own ${Math.round(now[0])}, enemy ${Math.round(now[1])}`) : s('用左右键看每一秒', 'Use the arrow keys')}
          onPointerMove={point} onPointerDown={point} onPointerLeave={event => { if (event.pointerType === 'mouse') setAt(null) }} onKeyDown={press} onBlur={() => setAt(null)}>
          {rows.map(v => <span key={v} className="lb-grid" style={hush({ '--y': v / high })}><em>{v}</em></span>)}{columns.map(v => <span key={v} className="lb-tick" style={hush({ '--x': v / long })}>{v}</span>)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={line(outcome, 2)} data-side="1" /><path d={line(outcome, 1)} data-side="0" /></svg>
          {here !== null && <span className="lb-cross" style={hush({ '--x': here / long })} />}
          {[1, 0].map(side => <span key={side} className="lb-dot" data-side={side} style={hush({ '--x': (here ?? end) / long, '--y': (now ?? last)[side] / high })} />)}
        </div></figure>
    })}</div></div>
}

/** What has become of all the damage one side has dealt. */
export function flowParts(books: Books, locale: Locale): { id: string; name: string; value: number }[] {
  const s = say(locale)
  return [{ id: 'through', name: s('打掉生命', 'Health taken'), value: books.through }, { id: 'shield', name: s('被盾挡下', 'Into shields'), value: books.guard + books.halo + books.dome }, { id: 'armour', name: s('被护甲抵掉', 'Into armour'), value: books.armour }, { id: 'over', name: s('打过了头', 'Overkill'), value: books.wasted }]
}
export function Flows({ pair, side, locale }: { pair: Pair; side: 0 | 1; locale: Locale }) {
  const s = say(locale)
  return <div className="lb-two">{WHO.map(who => {
    const books = pair[who].sides[side], parts = flowParts(books, locale), all = Math.max(1e-6, books.dealt)
    return <figure key={who} data-who={who} className="lb-flow" data-side={side}><figcaption><Letter post={who} locale={locale} />{books.dealt < 1 ? <span>{s('一下都没打中', 'Not a single hit')}</span> : <span><b>{amount(books.dealt)}</b>{s(' 伤害', ' damage')}</span>}</figcaption>
      {books.dealt >= 1 && <><div className="lb-bar100" aria-hidden="true">{parts.filter(o => o.value / all >= .004).map(({ id, value }) => <i key={id} data-part={id} style={{ flexGrow: value / all }}>{value / all >= .2 && percent(value / all)}</i>)}</div>
        <ul>{parts.map(({ id, name, value }) => <li key={id} data-none={value / all < .004 || undefined}><i data-part={id} /><span>{name}</span><b>{amount(value)}</b><em>{percent(value / all)}</em></li>)}</ul></>}
      {books.dashed > .02 * (books.through + books.dashed) && <p className="lb-plus"><i aria-hidden="true">+</i><span>{side ? s('自己人摔掉的生命', 'Lost in falls') : s('敌人摔掉的生命', 'Lost in falls')}</span><b>{amount(books.dashed)}</b></p>}</figure>
  })}</div>
}

/** One column for every seed, with whatever A and B have left there. The first one is the fight that has just been looked at. */
export function Throws({ list, now, locale, onOpen }: { list: readonly { seed: number; pair: Pair | null }[]; now: number; locale: Locale; onOpen: (seed: number) => void }) {
  const s = say(locale), word = (o: Outcome) => { const { zh, en } = endOf(o).word; return s(zh, en.charAt(0).toLowerCase() + en.slice(1)) }, left = (o: Outcome) => { const v = margin(o); return `${v >= 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%` }
  const [over, setOver] = useState<number | null>(null), shown = list.find(o => o.seed === over)?.pair
  return <div className="lb-throws"><p className="lb-key"><span><Letter post="a" locale={locale} />{s('A 剩下的', 'What A had left')}</span><span><Letter post="b" locale={locale} />{s('B 剩下的', 'What B had left')}</span></p>
    <div className="lb-columns"><span className="lb-level" data-at="top"><em>{s('自己没伤、敌人倒光', 'Unhurt, enemy gone')}</em></span><span className="lb-level" data-at="mid" /><span className="lb-level" data-at="low"><em>{s('敌人没伤、自己倒光', 'Gone, enemy unhurt')}</em></span>
      {list.map(({ seed, pair }, k) => <button type="button" key={seed} disabled={!pair} aria-current={seed === now || undefined} onClick={() => onOpen(seed)} onPointerEnter={() => setOver(seed)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(seed)} onBlur={() => setOver(null)}
        aria-label={pair ? s(`种子 ${seed}：A ${word(pair.a)}，${left(pair.a)}；B ${word(pair.b)}，${left(pair.b)}`, `Seed ${seed}: A ${word(pair.a)}, ${left(pair.a)}; B ${word(pair.b)}, ${left(pair.b)}`) : s(`种子 ${seed}：还没算`, `Seed ${seed}: not yet`)}>
        <span className="lb-pole">{pair && WHO.map(who => <span key={who} className="lb-pin" data-who={who} style={hush({ '--v': margin(pair[who]) })}><i /><Letter post={who} locale={locale} /></span>)}</span><small>{k ? k : s('这场', 'This')}</small></button>)}</div>
    <p className="lb-reading" aria-live="off">{shown ? s(`种子 ${over}：A ${word(shown.a)}（${left(shown.a)}），B ${word(shown.b)}（${left(shown.b)}）`, `Seed ${over}: A ${word(shown.a)} (${left(shown.a)}), B ${word(shown.b)} (${left(shown.b)})`) : s('越靠上，自己剩得越多；越靠下，敌人剩得越多。点一列就看那一场', 'Higher up more of your own are left, further down more of the enemy. Pick a column to see that fight')}</p></div>
}
export const Two = ({ children }: { children: (who: Who) => ReactNode }) => <div className="lb-two">{WHO.map(who => <div key={who} data-who={who}>{children(who)}</div>)}</div>
