import { methodNames, type SortFrame } from '../../shared/workshops/sorter'
import type { SceneProps } from '../../shared/workshops/types'
import { tr } from '../text'
import './sorter.css'

export function Sorter({ frame, locale }: SceneProps<SortFrame>) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { batches, index, focus, values, comparisons, budget, bins, done, caption } = frame
  const { method } = batches[index]
  return <div className="sort-bench">
    <div className="sort-inventory">
      {batches.map((batch, i) => <div key={i} aria-current={i === index}>
        <b>{String.fromCharCode(65 + i)}</b><code>{batch.values.join(' ')}</code>
        <span>{methodNames[batch.method][locale]}</span>
      </div>)}
    </div>
    <div className="sort-readout">
      <span>{t('比较次数', 'Comparisons')} <strong>{comparisons}</strong></span>
      <span data-deficit={comparisons > budget}>{t('剩余电量', 'Charge left')} <strong>{budget - comparisons} / {budget}</strong></span>
    </div>
    <div className="sort-rack" aria-label={t('电池架', 'Battery rack')} role="group">
      {values.map((value, i) => <div key={i} className="sort-cell" data-focus={focus.includes(i)} data-done={done}>
        <div className="sort-case"><i style={{ height: value * 10 + '%' }} /></div>
        <b>{value}</b>
      </div>)}
    </div>
    {method === 4 && <div className="sort-bins">
      <span>{t('格号 / 数量', 'Bin / count')}</span>
      {bins.map((count, i) => <span key={i}>{i + 1} <b>× {count}</b></span>)}
    </div>}
    <p className="sort-caption">{caption[locale]}</p>
  </div>
}
