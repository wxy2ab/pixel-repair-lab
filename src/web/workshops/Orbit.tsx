import type { OrbitFrame } from '../../shared/workshops/orbit'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './orbit.css'

const coord = (p: OrbitFrame['ship']) => [200 + 12 * p.x, 139 - 12 * p.y]
const read = (n: number) => String(+n.toFixed(2))

function FlightMap({ frame }: { frame: OrbitFrame }) {
  const { path, targetRadius, ship, station, transfer } = frame
  const [x, y] = coord(ship)
  const [sx, sy] = coord(station)
  const r = targetRadius * 12
  return <svg className="courier-sky" viewBox="0 0 400 278" aria-hidden="true">
    {Array.from({ length: 63 }, (_, i) => <rect key={i} x={i * 147 % 396} y={i * i * 5 % 272} width={i % 3 ? 1 : 2} height="2" fill="#7794c1" />)}
    <g fill="none" stroke="#52698b">
      <path d="M68 139H332M200 25V253" strokeDasharray="2 4" />
      <circle cx="200" cy="139" r={r} stroke="#bb925a" strokeWidth="2" />
      {transfer && <circle cx="200" cy="139" r="48" stroke="#709be6" strokeWidth="2" />}
      {transfer && <polyline points={path.map(point => coord(point).join(',')).join(' ')} stroke="#85eacb" strokeWidth="2" strokeDasharray="4 4" />}
      <path d="M200 139L342 139" stroke="#587393" />
      <path d="M337 134L342 139L337 144" stroke="#587393" />
      <path d={`M200 139L${sx} ${sy}`} stroke="#fcc977" strokeDasharray="4 6" />
      <path d={`M200 139L${x} ${y}`} stroke="#66f2dc" />
    </g>
    <g fill="#c1d1e7" fontSize="16" textAnchor="middle">
      <text x="365" y="144">0°</text><text x="200" y="18">90°</text>
      <text x="39" y="144">180°</text><text x="200" y="273">270°</text>
    </g>
    <g transform="translate(200 139)" shapeRendering="crispEdges">
      <circle r="21" fill="#184071" />
      <circle r="17" fill="#337cb5" />
      <path d="M-17 -2v-5h3v-5h7v-4h9v4h5v6h-8v5h-5v6h-7v-7zm20 4h6v-5h7v9h-5v5H6V8H3Z" fill="#73c59e" />
      <path d="M-13 -8h12v2h-12zM4 0h7v2H4zM-5 10h8v3h-8z" fill="#b0edff" />
    </g>
    <g transform={`translate(${sx} ${sy})`} fill="#ffd281" stroke="#ffd281">
      {transfer && <path d="M-23 -6h11V6h-11zm35 0h11V6H12zM-12 0h24" strokeWidth="2" />}
      <rect x="-12" y="-12" width="24" height="24" transform="rotate(45)" fill="#372f3e" strokeWidth="3" />
    </g>
    <g transform={`translate(${x} ${y}) rotate(${-frame.angle})`} stroke="#10253e" strokeWidth="1.8">
      <path d="M-4 5H4L0 14Z" fill="#ffaa60" />
      <path d="M0 -12l6 7v5l5 7H-11l5-7v-5Z" fill="#83f8df" />
      <circle cy="-3" r="3" fill="#22588c" />
    </g>
  </svg>
}

export function Orbit({ frame, locale }: SceneProps<OrbitFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { transfer, targetRadius, targetAngle, angle, time, phase } = frame
  const status = phase === 'wait' ? t('内轨等待', 'Waiting on inner orbit')
    : phase === 'transfer' ? t('飞向外轨', 'Coasting outward')
      : phase === 'arrival' ? t('抵达远点', 'At the far end') : t('圆轨道巡航', 'Circling')
  return <div className="courier-bench">
    <div className="courier-head"><b>{status}</b><span>{t('第 ' + read(time) + ' 拍', 'Tick ' + read(time))}</span></div>
    <FlightMap frame={frame} />
    <div className="courier-data">
      <span>▲ {t('快递船', 'Ship')} <b>{read(angle)}°</b></span>
      <span>◇ {transfer ? t('货站', 'Station') : t('标记', 'Marker')} <b>{read(targetAngle)}°</b></span>
    </div>
    <div className="courier-info">
      <span>{transfer ? t('货站半径', 'Station radius') : t('半径', 'Radius')} {targetRadius}</span>
      <span>{transfer ? t('货站周期', 'Station period') : t('周期', 'Period')} {t(read(targetRadius ** 1.5) + ' 拍', read(targetRadius ** 1.5) + ' ticks')}</span>
      {transfer && <span>{t('飞行 ' + read(transfer.flight) + ' 拍', 'Flight ' + read(transfer.flight) + ' ticks')}</span>}
    </div>
    <div className="courier-caption">{transfer
      ? t('虚线是计划航线。内轨每拍转 45°，货站也在前进。远点要与货站同轨，角度相差不超过 1°。', 'Dashes show the planned flight. The ship waits at 45° per tick while the station moves. Match its radius and come within 1° at arrival.')
      : t('从右边的 0° 逆时针出发。一圈是 360°。这里用格和拍作单位，周期² = 半径³。', 'Start at 0° on the right and turn counterclockwise. One turn is 360°. In these units, period² = radius³.')}</div>
  </div>
}
