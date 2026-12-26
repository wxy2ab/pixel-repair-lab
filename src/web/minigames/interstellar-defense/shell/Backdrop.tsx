// What stands behind every page: the ring of the gate over the roofs of the station, with those of the five lamps lit that the player has
// lit. Drawn once and never moved, so it costs nothing; the pages are laid over it.
import { memo, useMemo } from 'react'
import { RACES } from '../content'
import { hush } from '../desk'
import { progress } from './progress'
import { RACE_TONE } from './tones'

const X = 1150, Y = 985, R = 455, round = (n: number) => Math.round(n * 10) / 10, on = (angle: number, r = R) => [round(X + Math.cos(angle * Math.PI / 180) * r), round(Y + Math.sin(angle * Math.PI / 180) * r)] as const
/** Always the same sky: a small row of dice of its own. */
const STARS = (() => { let seed = 41; const next = () => (seed = seed * 48271 % 2147483647) / 2147483647; return Array.from({ length: 110 }, () => [round(next() * 1600), round(next() ** 1.3 * 760), round(.6 + next() ** 3 * 1.7), round(.25 + next() * .6)] as const) })()
const SEAMS = Array.from({ length: 37 }, (_, k) => -180 + k * 5), LAMPS = [-158, -124, -90, -56, -22]
/** Roofs, masts and tanks along the lower edge, from left to right. */
const ROOFS = 'M0 900V846L38 838V812H92V838L148 832V856H196L214 826H262L280 856H352V822L400 806 448 822V856H520V840H566V776H574V840H640V858H742L758 832H846L862 858H944V842L968 834V802H1002V834L1030 842V858H1120V836H1196V858H1262L1282 820H1348L1366 858H1424V812H1432V788H1436V812H1470V858H1530L1552 838H1600V900Z'
export const Backdrop = memo(function Backdrop() {
  const { lamps, finished } = useMemo(progress, [])
  return <svg className="fl-backdrop" viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    <defs><radialGradient id="fl-bd-glow" cx={X} cy={Y} r="700" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={finished ? '#6fb8f0' : '#2f4bb0'} stopOpacity={finished ? .7 : .5} /><stop offset=".62" stopColor="#24398a" stopOpacity=".26" /><stop offset="1" stopColor="#24398a" stopOpacity="0" /></radialGradient>
      <radialGradient id="fl-bd-world" cx="190" cy="560" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#39488c" /><stop offset=".6" stopColor="#1d2760" /><stop offset="1" stopColor="#0c1236" /></radialGradient>
      <linearGradient id="fl-bd-metal" x1="0" y1="520" x2="0" y2="900" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#25346f" /><stop offset="1" stopColor="#101841" /></linearGradient></defs>
    {STARS.map(([x, y, r, o], k) => <circle key={k} cx={x} cy={y} r={r} fill="#cfdcff" opacity={o} />)}
    <g opacity=".75"><circle cx="246" cy="640" r="128" fill="url(#fl-bd-world)" /><path d="M96 690C40 726 60 744 160 720S440 616 426 584 338 580 300 590" fill="none" stroke="#5667ae" strokeWidth="5" strokeLinecap="round" opacity=".5" /></g>
    <rect x="300" y="200" width="1300" height="700" fill="url(#fl-bd-glow)" />
    <circle cx={X} cy={Y} r={R} fill="none" stroke="url(#fl-bd-metal)" strokeWidth="78" /><circle cx={X} cy={Y} r={R - 39} fill="none" stroke="#5a70c4" strokeOpacity=".6" strokeWidth="2.500" /><circle cx={X} cy={Y} r={R + 39} fill="none" stroke="#6f86d8" strokeOpacity=".7" strokeWidth="3" /><circle cx={X} cy={Y} r={R - 8} fill="none" stroke="#0b1236" strokeWidth="9" />
    {SEAMS.map(angle => { const [ax, ay] = on(angle, R - 38), [bx, by] = on(angle, R + 38); return <path key={angle} d={`M${ax} ${ay}L${bx} ${by}`} stroke="#0c1338" strokeWidth={angle % 15 ? 2 : 5} /> })}
    {LAMPS.map((angle, k) => { const [x, y] = on(angle, R + 58), { id } = RACES[k], lit = lamps.has(id); return <g key={id} transform={`translate(${x} ${y}) rotate(${angle + 90})`} style={hush({ '--race': RACE_TONE[id] })}>
      {lit && <><radialGradient id={'fl-bd-' + id}><stop offset="0" stopColor={RACE_TONE[id]} stopOpacity=".6" /><stop offset=".35" stopColor={RACE_TONE[id]} stopOpacity=".2" /><stop offset="1" stopColor={RACE_TONE[id]} stopOpacity="0" /></radialGradient><circle r="130" fill={`url(#fl-bd-${id})`} /></>}<path d="M-5 18H5V30H-5Z" fill="#33448c" /><path d="M-13 -18H13L19 -8V16L12 22H-12L-19 16V-8Z" fill={lit ? '#5a4326' : '#0e1538'} stroke={lit ? '#ffe7b8' : '#6476bb'} strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M0 -11Q11 3 7 10 4 15 0 15-4 15-7 10-11 3 0 -11Z" fill={lit ? '#fff0c4' : '#3a4886'} /></g> })}
    <path d={ROOFS} fill="#070b22" /><path d="M46 822h10v7H46ZM66 822h10v7H66ZM412 828h9v7h-9ZM980 812h9v7h-9ZM1300 834h10v7h-10ZM1320 834h10v7h-10ZM1446 826h9v7h-9Z" fill="#ffd98a" opacity=".7" />
  </svg>
})
