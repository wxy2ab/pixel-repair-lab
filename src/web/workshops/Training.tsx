import type { TrainingFrame } from '../../shared/workshops/training'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './training.css'

function RailMap({ frame, locale }: SceneProps<TrainingFrame>) {
  const { route, moves } = frame
  const last = moves.at(-1)
  const width = 82 + route.length * 124
  const delivered = last?.reward === 12
  const x = delivered ? width - 27 : last ? 130 + (moves.length - 1) * 124 : 26
  const y = !last || delivered ? 88 : last.action ? 141 : 35
  const signals = route.map(s => s ? tr(locale, '菱形', 'diamond') : tr(locale, '圆环', 'ring')).join(' · ')
  return <svg className="training-rail" viewBox={`0 0 ${width} 176`} role="img" aria-label={signals}>
    {route.map((signal, i) => <g key={i} transform={`translate(${34 + i * 124} 0)`}>
      {([0, 1] as const).map(rail => {
        const selected = moves[i]?.action === rail
        const through = rail === signal
        const row = rail ? 141 : 35
        const hue = through ? '#6ef3cb' : '#ffc978'
        const path = `M0 88 L26 ${row} H96` + (through ? ' L124 88' : '')
        return <g key={rail}>
          <path d={path} fill="none" stroke={selected ? hue : '#47627a'} strokeWidth="12" strokeLinejoin="round" />
          <path d={path} fill="none" stroke="#14273b" strokeWidth="4" strokeDasharray="6 4" />
          {!through && <path d={`M96 ${row - 13} v26`} stroke="#e0ac6c" strokeWidth="6" />}
          <rect x="20" y={row - 18} width="56" height="36" rx="6" fill={selected ? hue : '#132538'} stroke={hue} strokeWidth="2" />
          <text x="48" y={row + 9} fill={selected ? '#081b2b' : hue} textAnchor="middle" fontSize="26" fontWeight="bold">
            {through ? i === route.length - 1 ? '+12' : '−1' : '+2'}
          </text>
        </g>
      })}
      <circle cx="0" cy="88" r="8" fill="#adc6df" />
      {signal
        ? <path d="M60 68 80 88 60 108 40 88Z" stroke="#d1b5ff" strokeWidth="6" fill="#352d5c" />
        : <circle cx="60" cy="88" r="16" stroke="#88d2ff" strokeWidth="6" fill="#173d5c" />}
    </g>)}
    <g transform={`translate(${width - 28} 88)`} fill={delivered ? '#61ebb9' : '#ce9654'}>
      <path d="M-19 -18H19V18H-19Z" stroke="#ffe1b0" strokeWidth="3" />
      <path d="M-6 -16H6V-2H-6ZM-12 7H1V11H-12Z" fill="#ffe9bc" />
    </g>
    <g className="training-bot" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <path d="M-17 11H17V21H-17Z" fill="#0b1725" stroke="#89b1ce" strokeWidth="3" />
      <path d="M-20 -13H-14V-18H14V-13H20V13H-20Z" fill="#eaf9ff" stroke="#12253d" strokeWidth="3" />
      <path d="M-12 -9H15V6H-12Z" fill="#143249" />
      <path d="M-7 -5H-3V2H-7ZM6 -5H10V2H6Z" fill="#72fdd7" />
      <path d="M-8 -19V-25H6V-19Z" fill="#ffce71" />
    </g>
  </svg>
}

export function Training({ frame, locale }: SceneProps<TrainingFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { moves, policy, quota, scores, total, trained, deliveries, rounds, phase } = frame
  const drivers = [t('随机', 'Random'), t('即时贪心', 'Greedy'), t('Q 学习', 'Q-learning')]
  const move = moves.at(-1)
  const updated = move?.update
  const completed = phase === 'train' && move?.reward === -1 ? trained - 1 : trained
  const rate = completed ? `${+(100 * deliveries / completed).toFixed(2)}%` : '—'
  const status = phase === 'ready' ? t('派送训练场', 'Delivery depot')
    : phase === 'train' ? t(`训练回放 · 第 ${trained} 趟`, `Practice · Trip ${trained}`)
      : t(`测试回放 · 工单 ${frame.testIndex}`, `Test · Order ${frame.testIndex}`) + ' · ' + drivers[policy]
  const choice = updated ? (updated.explore ? t('探索', 'Exploring') : t('利用', 'Exploiting')) : drivers[policy]
  const result = move?.reward === 2 ? t('停车，未送达', 'Parked early') :
    move?.reward === 12 ? t('交货成功', 'Delivered') : t('通过', 'Pass')
  return <div className="training-scene">
    <div className="training-header">
      <strong>{status}</strong>
      <span>{rounds ? t(`训练进度 ${completed}/${rounds}`, `Trained ${completed}/${rounds}`) : t('未训练', 'Untrained')}</span>
    </div>
    <RailMap frame={frame} locale={locale} />
    <div className="training-key">
      <span>{t('○ 上轨 · ◇ 下轨', '○ Upper · ◇ Lower')}</span>
      <span>{t('通过 −1 · 交货 +12', 'Pass −1 · Deliver +12')}</span>
      <span>{t('停车 +2', 'Park +2')}</span>
    </div>
    <div className="training-turn">
      {!move ? !rounds
        ? t('没有训练经历，Q 表里每个值都是 0。测试时两个动作同分，Q 学习司机会走上轨。',
          'Without practice all Q values are zero. At test time the Q driver breaks ties by taking the upper rail.')
        : phase === 'ready'
        ? t('每次从空白 Q 表开始。回放选取首趟、首次送达和末趟，再用没练过的信号组合测试。',
          'Start with a blank Q-table. Review the first trip, first delivery and final trip, then test on unseen signal patterns.')
        : t('测试不再更新 Q 表。三位司机都要跑完同一批工单。', 'Freeze the Q-table. All three drivers face the same test orders.')
        : <>
          <strong>{t(`第 ${moves.length} 站`, `Stop ${moves.length}`)} · {choice} {move.action ? t('下轨', '↓') : t('上轨', '↑')} · {result}</strong>
          <span>{t('本趟得分', 'Trip points')} {moves.reduce((sum, m) => sum + m.reward, 0)}</span>
          {(updated || policy === 2) && <div>
            {t('选轨前', 'Before')} Q ↑ {move.estimates[0].toFixed(2)}　↓ {move.estimates[1].toFixed(2)}
            {updated && <div>
              {t('目标', 'Target')} {move.reward}
              {move.reward === -1 && ` + ${frame.discount / 100} × ${updated.next.toFixed(2)}`}
              {' · '}{t('更新后', 'New')} Q {move.action ? '↓' : '↑'} {updated.value.toFixed(2)}
            </div>}
          </div>}
        </>}
    </div>
    <div className="training-counts">
      <span>{t('训练送达', 'Training deliveries')} {completed ? `${deliveries}/${completed} · ${rate}` : '—'}</span>
      {quota > 0 && <span>{t('训练目标', 'Training goal')} ≥ {quota}%</span>}
    </div>
    <div className="training-results">
      {drivers.map((driver, i) => <div key={driver} data-current={policy === i}>
        <span>{driver}</span>
        <strong>{scores ? `${scores[i]}/${total} · ${100 * scores[i] / total}%` : t(`${total} 单待测`, `${total} to test`)}</strong>
        <i style={{ width: scores ? `${100 * scores[i] / total}%` : '0%' }} />
      </div>)}
    </div>
  </div>
}
