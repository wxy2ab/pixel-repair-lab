// Both sides over time, with a line that follows the pointer and says the numbers.
import { useMemo, useState, type ReactNode } from 'react'
import type { Locale } from '../../src/shared/types'
import { clock, count } from '../../src/web/minigames/star-claw/text'
import { words } from './route'

export interface Line { name: string; values: readonly number[]; tone: 'own' | 'foe' | 'one' }
const W = 460, H = 190, L = 44, R = 10, T = 10, B = 24
const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p }
export function Chart({ title, times, lines, locale, show = count, top, marks = [], note }: { title: string; times: readonly number[]; lines: readonly Line[]; locale: Locale; show?: (v: number) => string; /** Fixed end of the scale. */ top?: number; /** Moments to mark on the time axis. */ marks?: readonly number[]; note?: ReactNode }) {
  const s = words(locale), [at, setAt] = useState<number | null>(null), end = times.at(-1) || 1, high = top ?? nice(Math.max(1, ...lines.flatMap(l => l.values)))
  const x = (t: number) => L + t / end * (W - L - R), y = (v: number) => T + (1 - Math.min(1, v / high)) * (H - T - B)
  const paths = useMemo(() => lines.map(l => l.values.map((v, n) => `${n ? 'L' : 'M'}${(L + times[n] / end * (W - L - R)).toFixed(1)} ${(T + (1 - Math.min(1, v / high)) * (H - T - B)).toFixed(1)}`).join('')), [lines, times, end, high])
  const step = [15, 30, 60, 120, 240, 480].find(o => end / o <= 5) ?? 960, ticks = Array.from({ length: Math.floor(end / step) + 1 }, (_, n) => n * step)
  const seek = (share: number) => { const t = Math.max(0, Math.min(end, (share * W - L) / (W - L - R) * end)); let near = 0; times.forEach((o, n) => { if (Math.abs(o - t) < Math.abs(times[near] - t)) near = n }); setAt(near) }
  return <figure className="sl-chart"><figcaption><b>{title}</b>{lines.length > 1 && <span>{lines.map(l => <i key={l.name} data-tone={l.tone}>{l.name}</i>)}</span>}</figcaption>
    <div tabIndex={0} role="group" aria-label={title + s('，左右方向键查看各时刻', '. Arrow keys go through the battle')} onKeyDown={event => { const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (by) { event.preventDefault(); setAt(n => Math.max(0, Math.min(times.length - 1, (n ?? times.length - 1) + by))) } }} onBlur={() => setAt(null)}
      onPointerMove={event => { const box = event.currentTarget.getBoundingClientRect(); seek((event.clientX - box.left) / box.width) }} onPointerDown={event => { const box = event.currentTarget.getBoundingClientRect(); seek((event.clientX - box.left) / box.width) }} onPointerLeave={() => setAt(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {[0, .5, 1].map(k => <g key={k}><path className="sl-grid" d={`M${L} ${y(high * k)}H${W - R}`} /><text x={L - 7} y={y(high * k) + 4} textAnchor="end">{show(high * k)}</text></g>)}
        {ticks.map(t => <text key={t} x={x(t)} y={H - 6} textAnchor={t ? 'middle' : 'start'}>{clock(t)}</text>)}
        {marks.map((t, n) => <path key={n} className="sl-tick" d={`M${x(t)} ${H - B - 6}v6`} />)}
        {lines.map((l, n) => <path key={l.name} className="sl-line" data-tone={l.tone} d={paths[n]} />)}
        {at !== null && <><path className="sl-cross" d={`M${x(times[at])} ${T}V${H - B}`} />{lines.map(l => <circle key={l.name} data-tone={l.tone} cx={x(times[at])} cy={y(l.values[at])} r="4.500" />)}</>}
      </svg>
      {at !== null && <output style={{ left: `${x(times[at]) / W * 100}%` }} data-left={times[at] > end * .6 || undefined}><b>{clock(times[at])}</b>{lines.map(l => <span key={l.name} data-tone={l.tone}>{l.name} <strong>{show(l.values[at])}</strong></span>)}</output>}
    </div>{note && <small>{note}</small>}</figure>
}
