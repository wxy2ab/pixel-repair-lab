import type { AlgorithmLevel, AlgorithmResult } from '../shared/advanced'
import type { Locale, RunIssue } from '../shared/types'
import { DeviceWindow } from './DeviceWindow'
import { runIssueText, tr } from './text'
import './rule-change-day.css'

export function OriginalDelivery({ level, locale, pending, issue, onDeliver }: {
  level: AlgorithmLevel; locale: Locale; pending: boolean; issue?: RunIssue; onDeliver: () => void
}) {
  return <DeviceWindow locale={locale} title={tr(locale, '维修站交付台', 'Station delivery desk')}>
    <div className="rule-delivery">
      <h3>{tr(locale, '先交付原玩法', 'Deliver the original game')}</h3>
      <p>{level.ruleChangeDay?.original[locale]}</p>
      <details><summary>{tr(locale, '查看原程序', 'View the original program')}</summary><pre className="sample-code">{level.starterCode}</pre></details>
      <button className="primary-button" type="button" disabled={pending} onClick={onDeliver}>
        {pending ? tr(locale, '正在试跑…', 'Testing…') : tr(locale, '试跑并交付', 'Test and deliver')}
      </button>
      {issue && <p role="alert">{runIssueText(locale, issue)}</p>}
    </div>
  </DeviceWindow>
}

export function ChangeOrders({ config, locale, result, index, select }: {
  config: NonNullable<AlgorithmLevel['ruleChangeDay']>; locale: Locale; result?: AlgorithmResult; index: number; select: (index: number) => void
}) {
  const groups = [{ label: { zh: '原玩法', en: 'Original game' }, cases: config.baselineCases }, ...config.tickets]
  return <section className="rule-orders" aria-label={tr(locale, '改动单验收', 'Change order checks')}>
    {groups.map(({ label, cases }) => {
      const passed = cases.filter(i => result?.cases[i]?.passed).length
      return <button key={cases[0]} type="button" aria-pressed={cases.includes(index)} onClick={() => select(cases.find(i => !result?.cases[i]?.passed) ?? cases[0])}>
        <strong>{label[locale]}</strong>
        <span>{result ? tr(locale, `${passed}/${cases.length} 通过`, `${passed}/${cases.length} passed`) : tr(locale, '等待复测', 'Ready to retest')}</span>
      </button>
    })}
  </section>
}
