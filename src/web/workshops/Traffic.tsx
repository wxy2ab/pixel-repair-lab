import { mainIsGreen, type TrafficFrame } from '../../shared/workshops/traffic'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './traffic.css'

function Van({ id, x, y }: { id: string; x: number; y: number }) {
  const main = id.startsWith('M')
  return <g transform={`translate(${x} ${y})`}>
    <g transform={main ? undefined : 'rotate(-90)'}>
      <path d="M-15 -10h22v3h6v3h2v10h-2v3H7v3h-22z" fill="#102239" />
      <path d="M-13 -8h18v2h6v2h2v9h-2v2H5V9h-18z" fill={main ? '#ffca5a' : '#70dcf7'} />
      <path d="M-12 -7H4v3h-16zM11 -5h2v3h-2zm0 8h2v3h-2z" fill="#fff6cd" />
      <path d="M6 -5h3V6H6zM-13 6H4v3h-17z" fill="#123147" opacity=".65" />
    </g>
    <text x={main ? -4 : 0} y={main ? 5 : 9} textAnchor="middle"
      fill="#102130" fontSize="15" fontWeight="900">{id.slice(1)}</text>
  </g>
}

function Depot({ x }: { x: number }) {
  return <g transform={`translate(${x} 144)`} shapeRendering="crispEdges">
    <path d="M0 12h86v60H0z" fill="#123445" />
    <path d="M4 20h78v44H4z" fill="#457680" />
    <path d="M0 20V8h6V2h74v6h6v12z" fill="#649ea0" />
    <path d="M0 17h86v5H0zM52 26h25v38H52zM12 28h32v18H12z" fill="#17374a" />
    <path d="M15 31h11v12H15zm14 0h12v12H29z" fill="#ffd27b" />
    <path d="M55 31h19v4H55zm0 8h19v4H55zm0 8h19v4H55z" fill="#396068" />
    <path d="M-6 62h25v12H-6zm28 -4h14v16H22zM-2 46h14v14H-2z" fill="#b68754" />
    <path d="M-6 62h25v3H-6zm28 -4h14v3H22zM-2 46h14v3H-2z" fill="#ffd27b" />
  </g>
}

function Junction({ id, x, lane }: { id: string; x: number; lane: TrafficFrame['a'] }) {
  const { main, side, mainGreen, crossing } = lane
  return <g transform={`translate(${x} 0)`}>
    <path d="M-24 0v54M24 0v54m-48 46v132m48 0V100" fill="none" stroke="#709098" strokeWidth="3" />
    <path d="M-22 0h44v232h-44z" fill="#26394c" />
    <path d="M0 48V4m0 106v122" stroke="#536a78" strokeWidth="2" strokeDasharray="7 8" />
    <path d="M-9 25 0 16l9 9M0 16v21M-28 59v36m10 10h36" fill="none" stroke="#cfe2df" strokeWidth="3" />
    <rect x="-93" y="9" width="60" height="34" rx="6" fill="#0a202d" stroke="#528397" />
    <text x="-81" y="33" fill="#effcff" fontSize="20" fontWeight="bold">{id}</text>
    <text x="-55" y="34" fill="#77f6a6" fontSize="24" fontWeight="bold">{mainGreen ? '→' : '↑'}</text>
    <circle cx="-40" cy="53" r="8" fill={mainGreen ? '#69f798' : '#ff7268'} stroke="#0a202d" strokeWidth="3" />
    <circle cx="24" cy="116" r="8" fill={mainGreen ? '#ff7268' : '#69f798'} stroke="#0a202d" strokeWidth="3" />
    {main.map((van, i) => <Van key={van} id={van} x={-46 - 32 * i} y={77} />)}
    {side.map((van, i) => <Van key={van} id={van} x={0} y={123 + 31 * i} />)}
    {crossing && <Van id={crossing} x={0} y={77} />}
  </g>
}

function Road({ frame }: Pick<SceneProps<TrafficFrame>, 'frame'>) {
  const { shift, a, b, road, tick } = frame
  const dual = shift.travel > 0
  const start = dual ? 166 : 278
  const end = 444
  return <svg viewBox="0 0 560 232" className="traffic-map" aria-hidden="true">
    <rect width="560" height="232" fill="#19414b" />
    {[30, 78, 238, 350, 518].map((x, index) => <g key={x} transform={`translate(${x} ${index % 2 ? 141 : 191})`}>
      <path d="M-3 0h7v17h-7z" fill="#122d38" />
      <path d="M-12 6v-14h4v-9h16v9h4V6z" fill="#2f776d" />
      <path d="M-8 -8v-9H8v4H-3v5z" fill="#52a079" />
    </g>)}
    <Depot x={dual ? 278 : 424} />
    <path d="M0 54h560v46H0z" fill="#26394c" stroke="#709098" strokeWidth="3" />
    <path d="M0 77h560" stroke="#536a78" strokeWidth="2" strokeDasharray="7 8" />
    <path d="M482 77h47m-9 -9 9 9-9 9" fill="none" stroke="#cfe2df" strokeWidth="3" />
    <Junction id="A" x={start} lane={a} />
    {dual && <>
      <Junction id="B" x={end} lane={b} />
      <path d="M207 27h124m-8 -7 8 7-8 7" fill="none" stroke="#79aaac" strokeWidth="2" strokeDasharray="6 3" />
      {road.map(({ van, arrives }) => {
        // The crossing itself draws the van on the tick it departs.
        const elapsed = shift.travel - (arrives - tick)
        return elapsed > 0 && <Van key={van} x={start + (end - start - 60) * elapsed / shift.travel} y={77} id={van} />
      })}
    </>}
  </svg>
}

export function Traffic({ frame, locale }: SceneProps<TrafficFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const ticks = (n: number) => t(n + ' 拍', n === 1 ? '1 tick' : n + ' ticks')
  const { a, b, cycle, green, offset, shift, tick, wait, delivered, total } = frame
  const lanes = shift.travel ? [a, b] : [a]
  const waiting = lanes.reduce((sum, lane) => sum + lane.main.length + lane.side.length, 0)
  return <div className="traffic-scene">
    <div className="traffic-metrics">
      <span>{tick ? t(`第 ${tick} 拍`, `Tick ${tick}`) : t('放行前', 'Ready')}</span>
      <span>{t('送达', 'Delivered')} <b>{delivered}/{total}</b></span>
      <span>{t('总等候', 'Total wait')} <b>{wait}{shift.waitLimit !== undefined && ' / ' + shift.waitLimit}</b> {t('拍', 'ticks')}</span>
    </div>
    <Road frame={frame} />
    <div className="traffic-key">
      <span>→ {t('主路', 'Main')} {ticks(green)}</span>
      <span>↑ {t('支路', 'Side')} {ticks(cycle - green)}</span>
      {shift.travel > 0 && <span>{t(`A 到 B 开 ${shift.travel} 拍`, `A to B · ${shift.travel} ticks`)}</span>}
    </div>
    {lanes.map((lane, index) => <div key={index} className="traffic-junction">
      <div className="traffic-schedule" aria-hidden="true">
        <b>{index ? 'B' : 'A'}</b>
        {Array.from({ length: shift.duration }, (_, n) => {
          const main = mainIsGreen(n + 1, cycle, green, index ? offset : 0)
          return <span key={n} data-current={tick === n + 1} data-main={main}>{main ? '→' : '↑'}</span>
        })}
      </div>
      <div className="traffic-report">
        <span>{index ? 'B' : 'A'} · {lane.mainGreen ? t('主路绿', 'Main green') : t('支路绿', 'Side green')} · {lane.crossing ?? (tick ? t('空过', 'Idle') : t('就绪', 'Ready'))}</span>
        <span>{t('排队', 'Queued')} → {lane.main.length} ↑ {lane.side.length}</span>
        <span>{t('累计等候', 'Wait')} → {lane.mainWait} ↑ {lane.sideWait}</span>
      </div>
    </div>)}
    <div className="traffic-reading">
      {tick ? t(`放行后还有 ${waiting} 辆排队，总等候增加 ${waiting} 拍。`, `${waiting} still in line after crossings. Added ${ticks(waiting)} of waiting.`)
        : t('看箭头找绿灯方向。每个路口每拍最多放行队头一辆车。', 'Arrows mark the green direction. Each junction lets the first van in that lane cross.')}
    </div>
    <details className="traffic-arrivals">
      <summary>{t('查看到车时刻表', 'Arrival schedule')}</summary>
      {t('每个数字是这一辆车到达的拍数。同一拍可以到多辆车。', 'Each number gives one van’s arrival tick. Repeated ticks mean vans arrive together.')}
      <div>{t('主路 M', 'Main M')} · {shift.main.join(', ')}</div>
      <div>{t('支路 A', 'Side A')} · {shift.sideA.join(', ')}</div>
      {shift.sideB.length > 0 && <div>{t('支路 B', 'Side B')} · {shift.sideB.join(', ')}</div>}
    </details>
  </div>
}
