import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { modelExperiments, runModelChecks } from '../engine/modelLab'
import type { ModelLevel } from '../shared/modelLab'
import type { LabValues } from '../shared/numericLab'
import type { Locale, Localized } from '../shared/types'
import { CommandDesk } from './Classroom'
import { ChallengeFailureReview, type ChallengeReviewData } from './ChallengeFailureReview'
import type { ChallengeRunHandlers } from './challengeScore'
import { DeviceWindow } from './DeviceWindow'
import { useReplayCursor } from './lessonTools'
import { ModelFigure } from './ModelFigure'
import { ReplayControls } from './ReplayControls'
import { tr } from './text'
import './model-lesson.css'

function Measurements({ labels, goal, outputs, locale }: {
  labels: Record<string, Localized>; goal?: LabValues; outputs?: LabValues; locale: Locale
}) {
  const keys = Object.keys(goal ?? outputs ?? {})
  if (!keys.length) return null
  return <table className="model-measures">
    <thead><tr><th>{tr(locale, '观察项', 'Measure')}</th>{goal && <th>{tr(locale, '目标', 'Target')}</th>}
      <th>{tr(locale, '实测', 'Result')}</th></tr></thead>
    <tbody>{keys.map(key => <tr key={key}>
      <th scope="row">{labels[key][locale]}</th>{goal && <td>{goal[key]}</td>}
      <td>{outputs?.[key] ?? '—'} {goal && outputs && <b data-correct={goal[key] === outputs[key]}>{goal[key] === outputs[key] ? '✓' : '≠'}</b>}</td>
    </tr>)}</tbody>
  </table>
}

export default function ModelLesson({ level, locale, onComplete, onMistake, challenge }: {
  level: ModelLevel; locale: Locale; onComplete: () => void; onMistake?: () => void; challenge?: ChallengeRunHandlers
}) {
  const { lab } = level
  const experiment = modelExperiments[lab.mode]
  const [settings, setSettings] = useState(lab.initial)
  const [sample, setSample] = useState(0)
  const [checks, setChecks] = useState<ReturnType<typeof runModelChecks>>()
  const [review, setReview] = useState<ChallengeReviewData>()
  const attempts = useRef(0)
  const scenario = lab.cases?.[sample - 1]
  const run = useMemo(() => experiment.run({ ...settings, ...scenario?.inputs }), [experiment, settings, scenario])
  const end = run.frames.length - 1
  const cursor = useReplayCursor(end, 1150)
  const frame = run.frames[cursor.step]
  const finished = cursor.step === end
  const t = (zh: string, en: string) => tr(locale, zh, en)

  function change(values: LabValues) {
    if (checks?.every(check => check.passed)) attempts.current = 0
    challenge?.onStart()
    cursor.restart(false)
    setChecks(undefined)
    setReview(undefined)
    setSettings(values)
  }
  function reset() {
    change(lab.initial)
    attempts.current = 0
    setSample(0)
  }
  function verify() {
    if (!finished || checks) return
    const result = runModelChecks(lab, settings)
    setChecks(result)
    const failed = result.find(check => !check.passed)
    if (failed) onMistake?.()
    else onComplete()
    if (!challenge) return
    const evidence = { cases: result.map((check, i) => ({ index: i + 1, passed: check.passed })) }
    const score = { kind: 'model' as const, passed: result.filter(check => check.passed).length, total: result.length, checks: ++attempts.current }
    if (failed) {
      const issue = {
        location: failed.label ?? { zh: '起始样本', en: 'Starting sample' },
        gaps: Object.entries(failed.goal).filter(([key, value]) => failed.outputs[key] !== value).map(([key, value]) => ({
          zh: `${experiment.metrics[key].zh}实测为 ${failed.outputs[key]}，目标为 ${value}。`,
          en: `${experiment.metrics[key].en} measured ${failed.outputs[key]}. The target was ${value}.`,
        })),
      }
      setReview(issue)
      challenge.onFailure(score, { ...evidence, issue })
    } else challenge.onWin(score, reset, evidence)
  }

  return <div className="classroom-split model-workbench" data-testid="model-workbench" data-mode={lab.mode}>
    <DeviceWindow locale={locale} kind="instrument" title={level.concept[locale]}>
      <div className="model-screen" aria-live={cursor.playing ? 'off' : 'polite'}>
        <p className="model-caption">{frame.caption[locale]}</p>
        {frame.figure && <ModelFigure figure={frame.figure} locale={locale} />}
        <div className="model-cells" data-explicit={frame.columns !== undefined || undefined}
          style={{ '--columns': frame.columns ?? Math.min(3, frame.cells.length) } as CSSProperties}>
          {frame.cells.map((cell, i) => <div className="model-cell" key={i} data-active={cell.active || undefined} data-tone={cell.tone}>
            <span>{cell.label[locale]}</span><strong>{cell.value}</strong>
            {cell.height !== undefined && <span className="model-cell-bar" aria-hidden="true"><i style={{ width: cell.height + '%' }} /></span>}
          </div>)}
        </div>
        <code className="model-formula">{frame.formula}</code>
      </div>
      <ReplayControls cursor={cursor} count={end} locale={locale} />
    </DeviceWindow>
    <CommandDesk locale={locale}>
      {lab.cases?.length ? <label className="model-sample">{t('试跑样本', 'Trial sample')}
        <select value={sample} onChange={event => { cursor.restart(false); setSample(Number(event.target.value)) }}>
          <option value={0}>{t('起始样本', 'Starting sample')}</option>
          {lab.cases.map((c, i) => <option key={i} value={i + 1}>{c.label[locale]}</option>)}
        </select>
      </label> : null}
      {lab.controls.map(control => <fieldset className="model-control" key={control.key}>
        <legend>{control.label[locale]}</legend>
        <div>{control.options.map(option => <button type="button" className="subtle-button" key={option.value}
          aria-pressed={settings[control.key] === option.value} onClick={() => {
            if (settings[control.key] !== option.value) change({ ...settings, [control.key]: option.value })
          }}>{option.label[locale]}</button>)}</div>
      </fieldset>)}
      <Measurements labels={experiment.metrics} goal={scenario?.goal ?? lab.goal} outputs={finished ? run.outputs : undefined} locale={locale} />
      <div className="model-actions"><button type="button" className="primary-button" onClick={verify} disabled={!finished || !!checks}>
        {lab.goal ? t('验证设置', 'Check settings') : t('记录观察', 'Record observation')}
      </button><button type="button" className="subtle-button" onClick={reset}>{t('重置实验', 'Reset experiment')}</button></div>
      {checks && <div className="model-report">
        <p role="status" data-task-success={checks.every(c => c.passed) || undefined}>
          {!lab.goal ? t('观察已记录。', 'Observation recorded.') : checks.every(c => c.passed)
            ? t('所有目标都达到了。', 'All targets reached.') : t('有读数和目标不同。改一个设置，再试一次。', 'A reading differs from its target. Change a setting and try again.')}
        </p>
        {checks.length > 1 && checks.map((c, i) => <details key={i} open={!c.passed || undefined}>
          <summary>{c.passed ? '✓' : '≠'} {c.label?.[locale] ?? t('起始样本', 'Starting sample')}</summary>
          <Measurements labels={experiment.metrics} goal={c.goal} outputs={c.outputs} locale={locale} />
        </details>)}
      </div>}
      {review && <ChallengeFailureReview review={review} onRetry={reset} />}
    </CommandDesk>
  </div>
}
