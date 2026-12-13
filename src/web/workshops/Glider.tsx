import { sinkRates, type GliderFrame } from '../../shared/workshops/glider'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './glider.css'

export function Glider({ frame, locale }: SceneProps<GliderFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { start, distance, speed, returnSpeed, reserve, deadline, lift, loops, seconds, path, caption } = frame
  const here = path.at(-1)!
  const px = (x: number) => 45 + 452 * x / distance
  const py = (height: number) => 211 - 166 * height / Math.max(start + loops * lift, reserve)
  return <div className="glider-scene">
    <div className="glider-totals">
      <span>{t('航程', 'Route')} <b>{Math.round(here.x)} / {distance} m</b></span>
      <span>{t('用时', 'Time')} <b data-miss={seconds > deadline}>{Number(seconds.toFixed(1))} / {deadline} s</b></span>
      <span>{t('高度', 'Height')} <b data-miss={here.altitude < reserve}>{here.altitude} m</b></span>
    </div>
    <svg className="glider-valley" viewBox="0 0 540 258" role="img" aria-label={t('滑翔机的高度轨迹，虚线标出飞过终点所需的高度。', 'Glider height trace. The dashed line marks the reserve needed at the finish.')}>
      <circle cx="415" cy="54" r="30" fill="#ffcd78" />
      <path d="M0 143H36v-22h28V97h21V82h24v14h25v23h29v17h32v17h126v-21h52v-21h23V98h20V78h26v20h22v12h19v16h57v90H0Z" fill="#64809a" />
      <path d="M0 165h56v-23h30v16h23v11h68v-16h38v-22h45v19h39v13h41v9h43v-16h61v-16h45v-18h51v93H0Z" fill="#3e6575" />
      <path d="M0 210h540v48H0Z" fill="#284744" />
      <path d="M0 211h540" stroke="#a0db90" strokeWidth="6" />
      <path d="M403 161h37v7h-37zm-335 64h80v4H68zm293 15h52v4h-52z" fill="#638b78" />
      <g stroke="#cef5f6" opacity=".4" strokeDasharray="3 4">
        {Array.from({ length: distance / 120 + 1 }, (_, i) => <path key={i} d={'M' + px(i * 120) + ' 22v187'} />)}
      </g>
      {lift > 0 && <g transform={'translate(' + px(240) + ' 0)'}>
        <rect x="-27" y="21" width="54" height="188" fill="#ffac5050" />
        {[39, 86, 133, 180].map(y => <path key={y} d={'M-14 ' + y + 'l14 -10 14 10m-14 -8v22'} stroke="#ffd784" strokeWidth="5" fill="none" />)}
        <text y="240" textAnchor="middle" fontSize="21" fontWeight="bold" fill="#ffe7af">+{lift} m</text>
      </g>}
      <path d={'M45 ' + py(reserve) + 'H497'} stroke="#f7eabc" strokeWidth="2" strokeDasharray="8 5" />
      <path d="M497 212V22h-30l6 10-6 10h30" stroke="#e6ebf3" fill="#fc705d" strokeWidth="3" />
      <path d="M16 208v-12h12v-10h20v10h16v12Z" fill="#213c51" />
      <g fontSize="20" fontWeight="bold" fill="#d7efef" textAnchor="middle">
        <text x="45" y="240">0 m</text><text x="486" y="240">{distance} m</text>
      </g>
      <polyline stroke="#193450" strokeWidth="8" fill="none" points={path.map(p => px(p.x) + ',' + py(p.altitude)).join(' ')} />
      <polyline stroke="#8cffd6" strokeWidth="4" fill="none" points={path.map(p => px(p.x) + ',' + py(p.altitude)).join(' ')} />
      {path.map((p, i) => <circle key={i} cx={px(p.x)} cy={py(p.altitude)} r="5" fill="#eaffee" stroke="#16374a" strokeWidth="2" />)}
      <g transform={'translate(' + px(here.x) + ' ' + py(here.altitude) + ')'}>
        <path d="M-27 -15h8l8 10 20-3 11 2 8 6-11 5-30 1-14-6Z" fill="#f8fffa" stroke="#152e45" strokeWidth="3" />
        <path d="M-7 1h17L-6 18h-14Z" fill="#ffcb6e" stroke="#152e45" strokeWidth="3" />
        <path d="M0-5l10-1 7 4H1Z" fill="#3089b1" />
      </g>
    </svg>
    <div className="glider-reserve">{t('终点备用高度', 'Finish reserve')} ≥ {reserve} m
      {lift > 0 && <span>{t('盘旋', 'Circles')} {path.filter(p => p.x === 240).slice(1).length} / {loops}</span>}
    </div>
    <table>
      <thead><tr><th>{t('水平速度', 'Speed')}</th><th>{t('下沉速度', 'Sink')}</th><th>{t('每段用时', 'Time / leg')}</th><th>{t('每段损失', 'Loss / leg')}</th></tr></thead>
      <tbody>{[10, 15, 20].map(v => <tr key={v} data-selected={v === (here.x > 240 || frame.stage === 'circle' ? returnSpeed : speed)}>
        <td>{v} m/s</td><td>{sinkRates[v]} m/s</td><td>{120 / v} s</td><td>{120 / v * sinkRates[v]} m</td>
      </tr>)}</tbody>
    </table>
    <div className="glider-caption">{caption[locale]}</div>
  </div>
}
