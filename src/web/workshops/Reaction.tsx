import { amount, type ReactionFrame } from '../../shared/workshops/reaction'
import type { SceneProps } from '../../shared/workshops/types'
import './reaction.css'

function Formula({ symbol, atoms, oxygens, count, formula, focus }: {
  symbol: string; atoms: number; oxygens: number; count: number; formula: string; focus?: string
}) {
  const circles = (n: number, label: string, y: number) => Array.from({ length: n }, (_, i) =>
    <g key={i} transform={`translate(${50 + (i - (n - 1) / 2) * 31} ${y})`} opacity={focus && focus !== label ? .32 : 1}>
      <circle r="14" fill={label === 'O' ? '#ff907b' : '#83dcff'} stroke="#111d2d" strokeWidth="2" />
      <circle cx="-5" cy="-7" r="3" fill="#fff" opacity=".55" />
      <text textAnchor="middle" y="5" fill="#132637" fontSize="14" fontWeight="800">{label}</text>
    </g>)
  return <div className="rx-formula">
    <svg viewBox="0 0 100 68" aria-hidden="true">
      {circles(atoms, symbol, oxygens ? 19 : 34)}
      {circles(oxygens, 'O', atoms ? 49 : 34)}
    </svg>
    <div><b>{count}</b>{formula}</div>
  </div>
}

export function Reaction({ frame: f, locale }: SceneProps<ReactionFrame>) {
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const { stage, element, supply, output } = f
  const focus = stage === 'element' ? element : stage === 'oxygen' ? 'O' : undefined
  const unlocked = stage === 'setup' ? 0 : stage === 'element' ? 1 : 2
  function tally(n: number) {
    return <span className="rx-tally"><b>{n}</b>
      <span aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>
    </span>
  }
  return <div className="reaction-lab">
    <div className="rx-equation">
      <Formula symbol={element} atoms={f.sourceAtoms} oxygens={0} count={f.left} formula={f.reactant} focus={focus} />
      <span>+</span>
      <Formula symbol={element} atoms={0} oxygens={2} count={f.oxygen} formula="O₂" focus={focus} />
      <span>→</span>
      <Formula symbol={element} atoms={f.productAtoms} oxygens={f.productO} count={f.product} formula={f.oxide} focus={focus} />
    </div>
    <div className="rx-counts">
      <div className="rx-row"><span>{t('原子', 'Atom')}</span><span>{t('反应前', 'Before')}</span><span /><span>{t('反应后', 'After')}</span></div>
      {f.counts.map(([a, b], i) => {
        const symbol = i ? 'O' : element
        const reveal = i < unlocked
        return <div key={symbol} className="rx-row" data-focus={focus === symbol} data-oxygen={i === 1}>
          <strong>{symbol}</strong>{reveal ? tally(a) : <span>·</span>}
          <b data-match={reveal ? a === b : undefined}>{reveal && (a === b ? '=' : '≠')}</b>
          {reveal ? tally(b) : <span>·</span>}
        </div>
      })}
    </div>
    {supply && <div className="rx-supply">
      <div>{t('原料', 'Inputs')} · mol<b>{f.reactant} {supply.stock} + O₂ {supply.gas}</b>
        {t('剩余', 'Left')} {output ? amount(output.stockLeft) + ' / ' + amount(output.gasLeft) : '—'}</div>
      <div>{t('理论产量', 'Theory')}<b>{output ? amount(output.theory) : '—'} mol</b>{t('产率', 'Yield')} {supply.yieldPct}%</div>
      <div>{t('已收集', 'Collected')}<b>{stage === 'yield' && output ? amount(output.collected) : '—'} mol</b>
        {t('目标', 'Goal')} {supply.target} mol</div>
    </div>}
    <p>{f.caption[locale]}</p>
  </div>
}
