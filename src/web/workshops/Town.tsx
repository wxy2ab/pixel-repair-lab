import { townReading, type TownFrame } from '../../shared/workshops/town'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './town.css'

function Shopfront({ index }: { index: number }) {
  const roof = ['#ce6549', '#3f9288', '#6476bb'][index]
  return <svg className="town-house" viewBox="0 0 104 76" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#162a42" d="M4 74V28h8V14h80v14h8v46Z" />
    <path fill="#bb846b" d="M10 32h84v40H10z" />
    <path fill="#e3b680" d="M14 38h76v32H14z" />
    {index === 0 && <>
      <path fill="#945758" d="M74 21V4h10v17z" />
      <path fill="#efaa79" d="M72 3h14v4H72z" />
      <path fill={roof} d="M4 28h4v-6h6v-6h6v-6h64v6h6v6h6v6h4v8H4z" />
      <path fill="#eb9b69" d="M20 10h64v3H20zm-6 6h12v3H14zm42 5h14v3H56z" />
    </>}
    {index === 1 && <>
      <path fill={roof} d="M6 34V16h10v-6h22V6h28v4h22v6h10v18z" />
      <path fill="#79c5a0" d="M6 18h92v4H6zm10-8h22v4H16zm50 0h22v4H66z" />
      <path fill="#ffedbe" d="M42 11h8v2h4v-2h8v6h-8v2h-4v-2h-8z" />
    </>}
    {index === 2 && <>
      <path fill={roof} d="M4 35V23h8v-6h26V8h8V4h12v4h8v9h26v6h8v12z" />
      <path fill="#9aa8de" d="M12 17h26v4H12zm54 0h26v4H66z" />
      <circle cx="52" cy="16" r="9" fill="#ffedbe" />
      <path fill="none" stroke="#28364c" strokeWidth="2" d="M52 10v6h5" />
    </>}
    <path fill="#28354b" d="M4 35h96v4H4zm38 10h20v27H42z" />
    <path fill={roof} d="M45 48h14v24H45z" />
    <path fill="#ffde90" d="M55 59h2v3h-2z" />
    {[16, 66].map(x => <g key={x} transform={'translate(' + x + ' 0)'}>
      <path fill="#223149" d="M0 42h22v22H0z" />
      <path className="town-window" d="M2 44h8v8H2zm10 0h8v8h-8zM2 54h8v7H2zm10 0h8v7h-8z" />
      <path fill="#ffe5aa" d="M-2 63h26v3H-2z" />
      <circle className="town-bulb" cx="11" cy="32" r="6" stroke="#273348" strokeWidth="2" />
    </g>)}
    <path fill="#8496a1" d="M0 72h104v4H0z" />
  </svg>
}

function LampPair({ parallel }: { parallel: boolean }) {
  return <svg className="town-pair" viewBox="0 0 110 44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <path d={parallel ? 'M4 22h18V11h66v22H22V22M88 22h18' : 'M4 22h102'} />
    {(parallel ? [[55, 11], [55, 33]] : [[36, 22], [74, 22]]).map(([x, y]) =>
      <g key={x + '-' + y} transform={'translate(' + x + ' ' + y + ')'}>
        <circle r="9" fill="#172b39" />
        <path d="M-6-6L6 6M-6 6L6-6" />
      </g>)}
    <circle cx="4" cy="22" r="2" /><circle cx="106" cy="22" r="2" />
  </svg>
}

export function Town({ frame, locale }: SceneProps<TownFrame>) {
  const { signs, lines, volts, active, caption } = frame
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const lineName = (n: number) => lines.length === 1 ? t('线路', 'Line')
    : n === 0 ? t('北线', 'North') : t('南线', 'South')
  return <div className="town-scene">
    <div className="town-sky">
      <div className="town-volts">{t('模拟直流电源', 'Virtual DC supply')} · {volts} V</div>
      <div className="town-street">
        {signs.map((sign, index) => {
          const on = index < active
          const line = lines[sign.line]
          const paused = on && line.demand > line.limit
          const met = on && !paused && sign.lampCurrent === sign.target
          const name = sign.name[locale]
          return <div key={name} className="town-shop" data-lit={on && !paused} data-met={met} data-line={sign.line}>
            <Shopfront index={index} />
            <div className="town-sign">
              <b>{name}</b>
              <span className="town-route">{lineName(sign.line)}<span> · </span>{sign.parallel ? t('并联', 'Parallel') : t('串联', 'Series')}</span>
              <LampPair parallel={sign.parallel} />
              <span>{t('每盏', 'Each')} {sign.ohms} Ω</span>
              <span className="town-target">{t('目标', 'Goal')} {sign.target} mA</span>
              <strong>{!on ? t('待点灯', 'Waiting') : paused ? t('停供', 'Paused')
                : (met ? '✓ ' : '') + townReading(sign.lampCurrent) + ' mA'}</strong>
              <span className="town-load">{t('合计', 'Load')} <span>{on ? townReading(sign.demand) : '—'} mA</span></span>
            </div>
          </div>
        })}
      </div>
    </div>
    <div className="town-lines">
      {lines.map(({ demand, limit }, i) => <div key={i} data-line={i} data-over={demand > limit}>
        <b>{lineName(i)}</b>
        <span className="town-track"><i style={{ width: Math.min(100, demand * 100 / limit) + '%' }} /></span>
        <span>{demand > limit && t('过载 ', 'Over ')}{townReading(demand)} / {limit} mA</span>
      </div>)}
    </div>
    <div className="town-caption">{caption[locale]}</div>
  </div>
}
