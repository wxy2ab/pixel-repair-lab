import type { EcologyFrame } from '../../shared/workshops/ecology'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './ecology.css'

function Snowfield({ deer, wolves }: { deer: number; wolves: number }) {
  return <svg className="winter-valley" aria-hidden="true" viewBox="0 0 400 98" shapeRendering="crispEdges">
    <rect width="400" height="98" fill="#325774" />
    <circle cx="287" cy="25" r="17" fill="#ffe2b0" />
    {Array.from({ length: 36 }, (_, i) => <rect key={i} width="2" height="2" fill="#c1e4ec" x={i * 137 % 399} y={i * i % 80} />)}
    <path fill="#4d8599" d="M0 32L40 12L94 54L150 13L169 28L190 20L243 54L270 42L313 53L363 16L400 33V98H0Z" />
    <path fill="#c4ecfa" d="M11 27L40 12L68 34L40 23L33 30L28 24ZM122 34L150 13L169 28L190 20L224 42L186 30L167 37L150 25ZM333 39L363 16L395 31L366 26Z" />
    <path fill="#9bbfd7" d="M0 56L96 65L170 54L250 61L400 52V100H0Z" />
    <path fill="#d8edf2" d="M0 65L88 72L190 66L295 75L400 61V98H0Z" />
    {[20, 48, 65, 174, 198, 213, 350, 370, 389].map((x, i) => <g key={x} transform={`translate(${x} 69) scale(${i % 2 ? 0.82 : 1.13})`}>
      <path fill="#19414c" d="M-2 0v-14h4V0ZM-16 -6l10 -16h-7l9 -14h-5l9 -15 9 15H4l9 14H6l10 16Z" />
      <path fill="#80c6bd" d="M-9 -36L0 -51l9 15 -10 -6ZM-13 -22l9 -14 2 5Z" />
    </g>)}
    {deer > 0 && <g transform="translate(116 69)">
      <path d="M-24 14h51v3h-51z" fill="#7596ae" />
      <path fill="#9e5432" d="M-20 -12h28v-10h5v-9h18v7H21v17h-7v21H9V0h-20v14h-5V-3h-4z" />
      <path fill="#ffc277" d="M-20 -13h29v8H-8v-3h-12zm40-13h11v3H20zm-44 11h5v6h-5z" />
      <path d="M15 -29v-9h-5v-6m10 14v-9h6v-5" stroke="#ffd496" strokeWidth="3" fill="none" />
      <rect x="21" y="-29" width="3" height="3" fill="#182f42" />
      <path d="M-13 -11h3v3H-13zM-5 -10h3v3H-5zM3 -12h3v3H3z" fill="#fff4db" />
    </g>}
    {wolves > 0 && <g transform="translate(276 73)">
      <path d="M-26 12h55v3h-55z" fill="#7596ae" />
      <path fill="#253950" d="M-31 -12h7v-8l5 -5 4 9 6 -7v11h25l9 7h8v6H21l-5 -3v14h-5V1h-23v11h-5V-4h-10v-3h-4Z" />
      <path fill="#70899c" d="M-18 -13h8v6H15v6H-8v-3h-10zM22 -3h10v4H22z" />
      <rect x="-22" y="-15" width="3" height="3" fill="#ffe79f" />
    </g>}
  </svg>
}

function Trend({ frame, species, label }: { frame: EcologyFrame; species: 'deer' | 'wolves'; label: string }) {
  const { history, capacity, floor, year } = frame
  const limit = species === 'deer' ? Math.max(100, capacity) : 12
  const y = (n: number) => 54 - 48 * n / limit
  return <div className="winter-trend" data-species={species}>
    <span>{label} <b>{frame[species]}</b></span>
    <svg viewBox="0 0 272 60" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${6 + i * 26} 6v48`} stroke="#2a475e" />)}
      <path d="M6 54H266" stroke="#587087" />
      {species === 'deer' && <>
        <path d={`M6 ${y(capacity)}H266`} stroke="#88e4b4" strokeWidth="1.6" strokeDasharray="4 4" />
        {floor > 0 && <path d={`M6 ${y(floor)}H266`} stroke="#ff99a1" strokeWidth="1.6" strokeDasharray="2 3" />}
      </>}
      <polyline points={history.map((p, i) => (6 + i * 26) + ',' + y(p[species])).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" />
      {history.map((p, i) => <circle key={i} fill={species === 'deer' && p.deer < floor && i > 0 ? '#ff99a1' : 'currentColor'}
        cx={6 + i * 26} cy={y(p[species])} r={i === year ? 4.5 : 2.7} />)}
    </svg>
    <small>{limit}<br />0</small>
  </div>
}

export function Ecology({ frame, locale }: SceneProps<EcologyFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { year, deer, wolves, history, capacity, floor, change: { growth, eaten, wolfDelta } } = frame
  const before = history[Math.max(year - 1, 0)]
  return <div className="winter-lab">
    <div className="winter-census">
      <b>{t(year ? '第 ' + year + ' 冬' : '初始调查', year ? 'Winter ' + year : 'First census')}</b>
      <span>{t('鹿承载量', 'Deer capacity')} K = {capacity}</span>
      {floor > 0 && <span>{t('每冬至少', 'Winter minimum')} {floor}</span>}
    </div>
    <Snowfield deer={deer} wolves={wolves} />
    <Trend frame={frame} species="deer" label={t('鹿', 'Deer')} />
    <Trend frame={frame} species="wolves" label={t('狼', 'Wolves')} />
    <div className="winter-scale"><span>{t('起点', 'Start')}</span><span>{t('第 5 冬', 'Year 5')}</span><span>{t('第 10 冬', 'Year 10')}</span></div>
    <div className="winter-log">{year ? <>
      <span>{t('鹿群自然增减', 'Net deer growth')} {growth > 0 ? '+' : ''}{growth} · {t('被捕食', 'Taken')} {eaten}</span>
      <b>{before.deer} {growth < 0 ? '−' : '+'} {Math.abs(growth)} − {eaten} = {deer}</b>
      <span>{!before.wolves ? t('没有狼迁入，狼群仍为 0。', 'No wolves arrive. The pack stays at zero.')
        : t(`年初每只狼分到约 ${+(before.deer / before.wolves).toFixed(1)} 只鹿。狼群`,
          `Starting ratio ≈ ${+(before.deer / before.wolves).toFixed(1)} deer per wolf. Wolves `) +
          (wolfDelta ? (wolfDelta > 0 ? '+1' : '−1') : t('不变', 'unchanged'))}</span>
    </> : t('虚构保护区每年调查一次。两条曲线的刻度不同。绿虚线表示鹿承载量，每走一格就是一年。', 'The fictional reserve counts once a year. Each graph has its own scale. Green dashes show deer capacity. Each step is one year.')}</div>
    <details><summary>{t('查看十年记录', 'View census log')}</summary>
      <table><thead><tr><th>{t('冬', 'Winter')}</th><th>{t('鹿', 'Deer')}</th><th>{t('狼', 'Wolves')}</th></tr></thead>
        <tbody>{history.map(({ deer, wolves }, i) => <tr key={i}><td>{i}</td><td>{deer}</td><td>{wolves}</td></tr>)}</tbody>
      </table>
    </details>
  </div>
}
