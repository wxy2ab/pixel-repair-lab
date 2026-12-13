import { bridgeReading, type BridgeFrame } from '../../shared/workshops/bridge'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './bridge.css'

export function Bridge({ frame, locale }: SceneProps<BridgeFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { stage, rise, brace, tie, compression, tension, budget, cost, load, support } = frame
  const top = 215 - 35 * rise
  const reactions = stage !== 'ready' && stage !== 'load'
  const members = stage === 'members' || stage === 'test'
  const bar = (label: string, value: number, cap: number, active: boolean, color: string) =>
    <div className="bridge-meter" data-over={active && value > cap}>
      <span>{label}</span>
      <b>{active ? bridgeReading(value) : '—'} / {cap} N</b>
      <i><span style={{ width: (active ? Math.min(100, 100 * value / cap) : 0) + '%', background: color }} /></i>
    </div>
  const orange = stage === 'test' && compression > brace ? '#ff705f' : '#ffc46c'
  const blue = members && tension > tie ? '#ff705f' : '#69ddf7'
  return <div className="bridge-lab">
    <div className="bridge-stats">
      <span>{t('中央静载', 'Centre load')} <b>{load} N</b></span>
      <span>{t('每端支撑', 'Each end')} <b>{reactions ? support : '—'} N</b></span>
    </div>
    <svg className="bridge-valley" viewBox="0 0 490 292" role="img"
      aria-label={t('八格跨距的对称桁架，蓝色底杆、黄色斜杆，中央吊杆承受载荷。', 'An eight-square symmetric truss. The central hanger carries the load between two diagonals and two ties.')}>
      <path fill="#214964" d="M0 110h35V95h29v27h29v34h45v31h199v-35h42v-26h41v-26h35V86h35v206H0Z" />
      <path fill="#286582" d="M0 265h490v27H0z" />
      <path fill="none" stroke="#75c2cf" strokeWidth="3" d="M125 274h26m10 0h11m50 9h40m55-11h44" />
      {Array.from({ length: 9 }, (_, n) => <path key={n} d={'M' + (105 + n * 35) + ' 17v198'} stroke="#90c2e4" opacity=".16" />)}
      {[0, 1, 2, 3, 4, 5].map(n => <path key={n} d={'M92 ' + (215 - n * 35) + 'h306'} stroke="#90c2e4" opacity=".16" />)}
      {[false, true].map(right => <g key={Number(right)} transform={right ? 'translate(490 0) scale(-1 1)' : undefined}>
        <path d="M0 219h116v24H98v27H80v22H0Z" fill="#374859" />
        <path d="M0 219h116v10H0Z" fill="#7fc89d" />
        <path d="M14 239h24v9H14zm40 14h20v10H54zM28 270h12v9H28z" fill="#597385" />
        <path d="M19 216v-34" stroke="#b39371" strokeWidth="7" />
        <path d="M4 196h6v-16h5v-12h8v12h5v16h6v11H4Z" fill="#4d9c87" />
        <path d={'M105 215L245 ' + top} stroke="#122839" strokeWidth="15" />
        <path d={'M105 215L245 ' + top} stroke={orange} strokeWidth={5 + brace / 3} />
        <path d="M105 215h140" stroke="#132b3d" strokeWidth="15" />
        <path d="M105 215h140" stroke={blue} strokeWidth={5 + tie / 3} />
        <circle cx="105" cy="215" r="7" fill="#d5fff6" stroke="#243649" strokeWidth="3" />
        {reactions && <path fill="#8ef4c9" d="M101 259v-19h-7l11-14 11 14h-7v19Z" />}
        {members && <path fill="#cff6ff" d="M134 191h44v-6l14 10-14 10v-6h-44Z" />}
      </g>)}
      <path d={'M245 ' + top + 'V215'} stroke="#99e3c5" strokeWidth="6" />
      <circle cx="245" cy={top} r="8" fill="#f0f5dd" stroke="#243649" strokeWidth="3" />
      <path d={'M409 ' + top + 'h14m-7 0V215m-7 0h14'} stroke="#d6f2fa" strokeWidth="2" />
      <g transform={'translate(' + (stage === 'ready' ? 65 : 245) + ' 198)'}>
        <path d="M-22 -18h44v28h-44Z" fill="#df8757" stroke="#372f32" strokeWidth="4" />
        <path d="M-12 -15v22M12 -15v22M-9 -12L9 5M9 -12L-9 5" stroke="#ffd49c" strokeWidth="4" />
        <path d="M-17 10h10v7h-10zm24 0h10v7H7z" fill="#10202f" />
      </g>
      {stage !== 'ready' && <path d="M240 224h10v18h8l-13 15-13-15h8Z" fill="#ffae78" />}
      <g fontSize="22" fontWeight="bold" fill="#f6f4de" textAnchor="middle">
        <text x="442" y={(215 + top) / 2 + 7}>{rise}</text>
        <text x="174" y="248">4</text><text x="316" y="248">4</text>
      </g>
    </svg>
    <div className="bridge-readings">
      {bar(t('斜杆受压', 'Diagonal push'), compression, brace, stage === 'test', orange)}
      {bar(t('底杆受拉', 'Tie pull'), tension, tie, members, blue)}
    </div>
    {budget !== undefined && <div className="bridge-tariff" data-over={cost > budget}>
      <span>{t('材料点', 'Cost')} · 2 × {rise} + {brace} + {tie} = {cost}</span>
      <b>{t('预算', 'Budget')} {budget}</b>
    </div>}
    <div className="bridge-caption">{frame.caption[locale]}</div>
  </div>
}
