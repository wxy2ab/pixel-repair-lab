import { useRef, useState } from 'react'
import { runPatternTrial } from '../engine/patternLab'
import type { LectureLevel, PatternLab } from '../shared/advanced'
import type { Json, Locale } from '../shared/types'
import { CommandDesk, TeachingScreen } from './Classroom'
import { ActionRobot } from './ActionRobot'
import { Icon } from './icons'
import { runIssueText, tr } from './text'
import './pattern-workbench.css'

type T = (zh: string, en: string) => string
type Run = { trial: number; option: number; actual: Json; line?: number }
type Scene = { args: Json[]; actual?: Json; locale: Locale; t: T }

function direction(value: Json | undefined, t: T) {
  if (value === 'left') return t('左道', 'Left lane')
  if (value === 'right') return t('右道', 'Right lane')
  return t('原地等待', 'Wait here')
}

function Fork({ args, actual, previous, locale, t }: Scene & { previous?: Run }) {
  return <div className="pattern-stage pattern-fork" aria-hidden="true">
    <div className="pattern-fork-road" />
    {['left', 'right'].map((side, i) => <div key={side} className="pattern-fork-lane" data-side={side}
      data-open={args[i] === true} data-chosen={actual === side}>
      <div className="pattern-fork-trail" />
      <div className="pattern-lane-sign"><b>{i === 0 ? t('左道', 'Left lane') : t('右道', 'Right lane')}</b>
        <span>{args[i] === true ? t('开放', 'Open') : t('封闭', 'Closed')}</span></div>
    </div>)}
    {previous && previous.actual !== actual && <div className="pattern-fork-runner pattern-shadow" data-end={String(previous.actual)}>
      <ActionRobot locale={locale} /><small>{t('上次', 'Last run')}</small>
    </div>}
    <div className="pattern-fork-runner" data-end={typeof actual === 'string' ? actual : undefined}>
      <ActionRobot locale={locale} idle={actual === undefined} />
    </div>
  </div>
}

function poseName(pose: Json, t: T) {
  return pose === 'air' ? t('空中', 'Airborne') : pose === 'landed' ? t('刚落地', 'Just landed') : t('地面', 'On the ground')
}

function Slide({ args, actual, locale, t }: Scene) {
  const pose = args[0]
  return <div className="pattern-stage pattern-slide" data-pose={String(pose)} data-action={actual} aria-hidden="true">
    <span className="pattern-instrument-tag">{poseName(pose, t)}</span>
    <span className="pattern-floor" /><span className="pattern-side-shadow" />
    <div className="pattern-side-runner"><ActionRobot locale={locale} idle={pose === 'ground' && actual === undefined} /></div>
    {actual !== undefined && <span className="pattern-command-pulse">↓</span>}
    <span className="pattern-distance-mark" />
  </div>
}

function Receivers({ args, actual, locale, t }: Scene) {
  const score = Array.isArray(actual) ? actual[0] : args[0]
  const flashes = Array.isArray(actual) ? actual[1] : 0
  return <div className="pattern-stage pattern-circuit" data-sent={actual !== undefined}
    data-lit={typeof flashes === 'number' && flashes > 0} aria-hidden="true">
    <div className="pattern-pickup"><ActionRobot locale={locale} idle={actual === undefined} /><i className="pattern-cell" /></div>
    <span className="pattern-bus" /><span className="pattern-wire pattern-wire-score" /><span className="pattern-wire pattern-wire-lamp" />
    <div className="pattern-receiver pattern-score"><small>{t('计分牌', 'Scoreboard')}</small>
      <span className="pattern-digits"><b>{String(args[0])}</b>{actual !== undefined && <b>{String(score)}</b>}</span></div>
    <div className="pattern-receiver pattern-lamp"><i /><small>{t('终点灯', 'Finish light')}</small><b>{String(flashes)} {t('次', flashes === 1 ? 'flash' : 'flashes')}</b></div>
  </div>
}

function resultLabel(kind: PatternLab['kind'], run: Run, args: Json[], t: T) {
  if (kind === 'strategy') return direction(run.actual, t)
  if (kind === 'state') return poseName(args[0], t) + ' · ' + (run.actual === 'slide' ? t('执行滑铲', 'Slide accepted') : t('忽略滑铲', 'Slide ignored'))
  if (Array.isArray(run.actual)) return t('计分牌', 'Scoreboard') + ' ' + String(args[0]) + ' → ' + String(run.actual[0]) +
    ' · ' + t('终点灯闪了 ' + run.actual[1] + ' 次', 'Finish light flashed ' + run.actual[1] + (run.actual[1] === 1 ? ' time' : ' times'))
  return JSON.stringify(run.actual)
}

function PatternSource({ lab, option, line, previous, t }: { lab: PatternLab; option: number; line?: number; previous?: Run; t: T }) {
  const lines = lab.options[option].source.split('\n')
  const before = previous && lab.options[previous.option].source.split('\n')
  let start = 0, end = lines.length
  if (before) {
    while (start < end && lines[start] === before[start]) start++
    let last = before.length
    while (end > start && last > start && lines[end - 1] === before[last - 1]) { end--; last-- }
  }
  return <details className="pattern-source" data-testid="pattern-code">
    <summary>{t('查看 Python', 'View Python')} <code>{lab.functionName}()</code></summary>
    {before && <p className="pattern-diff-label">{t('与上次相比，换了这些行', 'Lines changed since the last rule')}</p>}
    <pre tabIndex={0}><code>{lines.map((text, i) => <span key={i} className="pattern-source-line" data-line={i + 1}
      data-changed={Boolean(before && i >= start && i < end) || undefined} aria-current={line === i + 1 ? 'step' : undefined}>
      {text}{i < lines.length - 1 ? '\n' : ''}</span>)}</code></pre>
  </details>
}

export default function PatternWorkbench({ level, locale, onComplete, onPhase }: {
  level: LectureLevel; locale: Locale; onComplete: () => void; onPhase?: (phase: number) => void
}) {
  const t: T = (zh, en) => tr(locale, zh, en)
  const lab = level.patternLab!
  const [option, setOption] = useState(0)
  const [trial, setTrial] = useState(0)
  const [runs, setRuns] = useState<Run[]>([])
  const [shown, setShown] = useState<{ current: Run; previous?: Run; sequence: number }>()
  const [problem, setProblem] = useState('')
  const complete = useRef(false)
  const experiment = lab.trials[trial]
  const current = shown?.current
  const scene = { args: experiment.args, actual: current?.actual, locale, t }
  const compared = (history: Run[]) => history.some(a => history.some(b => a.trial === b.trial &&
    a.option !== b.option && JSON.stringify(a.actual) !== JSON.stringify(b.actual)))
  const comparisonTrial = lab.trials.find(item => new Set(item.expected.map(value => JSON.stringify(value))).size > 1)
  const untried = lab.trials.find((_, i) => !runs.some(run => run.trial === i))
  const coach = compared(runs) && untried ? t('再试一次', 'Try next') + ' · ' + untried.label[locale]
    : comparisonTrial ? t('在这个场景比较两种规则', 'Compare both rules here') + ' · ' + comparisonTrial.label[locale] : ''
  const verb = lab.kind === 'strategy' ? t('跑过岔口', 'Run the fork')
    : lab.kind === 'state' ? t('按下滑铲', 'Press slide') : t('拾取电芯', 'Pick up a cell')

  function run() {
    const result = runPatternTrial(lab, option, trial)
    setProblem('')
    if (result.issue || result.actual === undefined) {
      setShown(undefined)
      setProblem(result.issue ? runIssueText(locale, result.issue) : t('程序没有返回结果。', 'The program returned no result.'))
      return
    }
    const latest: Run = { option, trial, actual: result.actual, line: result.line }
    const previous = runs.findLast(item => item.trial === trial && item.option !== option)
    setShown(old => ({ current: latest, previous, sequence: (old?.sequence ?? 0) + 1 }))
    if (JSON.stringify(result.actual) !== JSON.stringify(experiment.expected[option])) {
      setProblem(t('这次的结果和场景记录不一致。', 'This result differs from the configured example.'))
      return
    }
    const next = [...runs.filter(item => item.trial !== trial || item.option !== option), latest]
    setRuns(next)
    if (!runs.length) onPhase?.(1)
    if (!complete.current && compared(next) && lab.trials.every((_, i) => next.some(item => item.trial === i))) {
      complete.current = true
      onComplete()
    }
  }

  function select(value: number, section: 'trial' | 'option') {
    if (value === (section === 'trial' ? trial : option)) return
    if (section === 'trial') setTrial(value)
    else setOption(value)
    setShown(undefined)
    setProblem('')
  }

  return <div className="pattern-workbench classroom-split" data-testid="pattern-workbench" data-kind={lab.kind}>
    <TeachingScreen locale={locale} variant="monitor" title={experiment.label[locale]}>
      <div className="pattern-display" key={shown?.sequence ?? 'ready'}>
        {lab.kind === 'strategy' ? <Fork {...scene} previous={shown?.previous} /> :
          lab.kind === 'state' ? <Slide {...scene} /> : <Receivers {...scene} />}
      </div>
      <p className="pattern-readout" role="status" data-testid="pattern-result" data-actual={JSON.stringify(current?.actual)}>
        {current ? <><b>{lab.options[current.option].label[locale]}</b><span>{resultLabel(lab.kind, current, experiment.args, t)}</span>
          {lab.kind === 'strategy' && shown?.previous && <small>{t('上次', 'Last run')} · {direction(shown.previous.actual, t)}</small>}</>
          : <span>{lab.kind === 'strategy' ? t('芽芽在岔口等你发车。', 'Sprout is waiting at the fork.')
            : lab.kind === 'state' ? poseName(experiment.args[0], t) : t('计分牌', 'Scoreboard') + ' · ' + String(experiment.args[0])}</span>}
      </p>
    </TeachingScreen>
    <CommandDesk locale={locale}>
      <div className="pattern-controls">
        <fieldset><legend>{t('场景', 'Setup')}</legend>
          {lab.trials.map((item, i) => <button key={i} type="button" className="subtle-button"
            data-testid={'pattern-trial-' + i} aria-pressed={trial === i} onClick={() => select(i, 'trial')}>
            {item.label[locale]}</button>)}
        </fieldset>
        <fieldset><legend>{lab.kind === 'observer' ? t('连接到', 'Connect to') : t('规则', 'Rule')}</legend>
          {lab.options.map((item, i) => <button key={i} type="button" className="subtle-button"
            data-testid={'pattern-option-' + i} aria-pressed={option === i} onClick={() => select(i, 'option')}>
            {item.label[locale]}</button>)}
        </fieldset>
        <div className="pattern-actions">
          <button type="button" className="primary-button" onClick={run} data-testid="pattern-run">
            <Icon name={current ? 'refresh' : 'next'} />{verb}
          </button>
          {runs.length > 0 && !complete.current && <small>{coach}</small>}
        </div>
        {problem && <p className="error-message" role="alert">{problem}</p>}
        {runs.length > 0 && <PatternSource lab={lab} option={option} line={current?.line} previous={shown?.previous} t={t} />}
      </div>
    </CommandDesk>
  </div>
}
