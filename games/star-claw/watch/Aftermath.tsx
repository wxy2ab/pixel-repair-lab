// After a battle that was only watched: who has won and why, two curves, a few numbers, and what comes next.
import { useEffect, useMemo, useState } from 'react'
import type { Locale } from '../../../src/shared/types'
import { useAwake } from '../../../src/web/minigames/star-claw/awake'
import { clock, count } from '../../../src/web/minigames/star-claw/text'
import { Chart } from '../Chart'
import { column, type Column, type Report } from '../chronicle'
import { words } from '../route'
import { Button, RaceMark } from '../ui'
import { callsOf, fullWhy } from './words'

/** Seconds to read before the next battle begins by itself. */
export const PAUSE = 15
export interface Onward { name: string; /** What it will be. */ what: string; go: () => void }
export default function Aftermath({ report, locale, next, auto, onAuto, onAgain, onLeave, leave, note }: {
  report: Report; locale: Locale; next: Onward | null; /** Whether it goes on by itself. */ auto: boolean; onAuto: (on: boolean) => void; onAgain: () => void; onLeave: () => void; leave: string; note?: string
}) {
  const s = words(locale), { sides } = report, w = report.won ? 0 : 1, names = callsOf([sides[0].race, sides[1].race], locale), [left, setLeft] = useState(PAUSE)
  const times = useMemo(() => column(report.rows, 'time'), [report]), pair = (a: Column, b: Column) => [{ name: names[0], values: column(report.rows, a), tone: 'own' as const }, { name: names[1], values: column(report.rows, b), tone: 'foe' as const }]
  const counting = auto && !!next
  useAwake(counting)
  useEffect(() => { if (!counting) return; const id = setInterval(() => { if (!document.hidden) setLeft(n => n - 1) }, 1000); return () => clearInterval(id) }, [counting])
  useEffect(() => { if (counting && left <= 0) next!.go() }, [counting, left, next])
  const rows: [string, string, string][] = [[s('核心剩余', 'Core left'), ...sides.map(o => Math.round(o.core * 100) + '%') as [string, string]], [s('派出兵力', 'Troops made'), count(sides[0].made), count(sides[1].made)], [s('击败敌军', 'Enemies defeated'), count(sides[1].lost), count(sides[0].lost)], [s('挣得晶矿', 'Crystals earned'), count(sides[0].earned), count(sides[1].earned)], [s('占领时长', 'Time holding places'), clock(sides[0].held), clock(sides[1].held)], [s('战术次数', 'Tactics cast'), String(sides[0].tactics), String(sides[1].tactics)]]
  return <div className="sw-after">
    <header><RaceMark race={sides[w].race} size={46} /><div><h2 data-side={w}>{names[w]}{s('获胜', ' won')}</h2><small>{s('用时 ', 'After ')}{clock(report.time)}</small></div></header>
    <p>{fullWhy(report, locale)}</p>
    {note && <p className="sw-note">{note}</p>}
    <div className="sw-onward">{next && <Button kind="gold" glyph="play" autoFocus onClick={next.go}>{next.name}{counting && <time>{Math.max(0, left)}</time>}</Button>}
      {next && <Button onClick={() => { setLeft(PAUSE); onAuto(!auto) }}>{auto ? s('停止倒计时', 'Stop the countdown') : s('自动接着放', 'Go on by itself')}</Button>}{next && <small>{next.what}</small>}
      <Button kind={next ? 'plain' : 'gold'} onClick={onLeave}>{leave}</Button><Button kind="ghost" onClick={onAgain}>{s('重看这一局', 'Watch it again')}</Button></div>
    <Chart title={s('场上兵力', 'Troops on the field')} times={times} lines={pair('heads0', 'heads1')} locale={locale} />
    <table className="sl-table"><thead><tr><th /><th data-tone="own">{names[0]}</th><th data-tone="foe">{names[1]}</th></tr></thead><tbody>{rows.map(([label, a, b]) => <tr key={label}><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
    <Chart title={s('综合战力', 'Strength')} times={times} lines={pair('power0', 'power1')} locale={locale} />
  </div>
}
