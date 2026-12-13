import { useMemo, useState } from 'react'
import type { Locale } from '../../shared/types'
import { runWorkshop } from '../../shared/workshops'
import type { Settings, WorkshopLevel } from '../../shared/workshops/types'
import { CommandDesk, TeachingScreen } from '../Classroom'
import { useReplayCursor } from '../lessonTools'
import { tr } from '../text'
import { Sorter } from './Sorter'
import { Town } from './Town'
import { Traffic } from './Traffic'
import { Training } from './Training'
import { Bridge } from './Bridge'
import { Orbit } from './Orbit'
import { Glider } from './Glider'
import { Ecology } from './Ecology'
import { Reaction } from './Reaction'
import { Harmony } from './Harmony'
import { DemoCode } from './DemoCode'
import './workshop.css'

function Scene({ run, step, locale }: { run: ReturnType<typeof runWorkshop>; step: number; locale: Locale }) {
  switch (run.mode) {
    case 'sorter': return <Sorter frame={run.frames[step]} locale={locale} />
    case 'town': return <Town frame={run.frames[step]} locale={locale} />
    case 'traffic': return <Traffic frame={run.frames[step]} locale={locale} />
    case 'training': return <Training frame={run.frames[step]} locale={locale} />
    case 'bridge': return <Bridge frame={run.frames[step]} locale={locale} />
    case 'orbit': return <Orbit frame={run.frames[step]} locale={locale} />
    case 'glider': return <Glider frame={run.frames[step]} locale={locale} />
    case 'ecology': return <Ecology frame={run.frames[step]} locale={locale} />
    case 'reaction': return <Reaction frame={run.frames[step]} locale={locale} />
    case 'harmony': return <Harmony frame={run.frames[step]} locale={locale} />
  }
}

type Props = { level: WorkshopLevel; locale: Locale; onComplete: () => void; onMistake?: () => void }

export default function WorkshopLesson({ level, locale, onComplete, onMistake }: Props) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { mode, initial, controls } = level.workshop
  const demo = level.stage === 'demo'
  const [settings, setSettings] = useState(initial)
  const [checked, setChecked] = useState(false)
  const [fast, setFast] = useState(false)
  const run = useMemo(() => runWorkshop(mode, settings), [mode, settings])
  const last = run.frames.length - 1
  const cursor = useReplayCursor(last, (fast ? .35 : 1) * Math.min(1100, Math.max(230, 8500 / last)))
  const { step, seek, playing } = cursor
  const finished = step === last
  const passed = demo || run.passed
  function change(next: Settings) {
    seek(0)
    setChecked(false)
    setSettings(next)
  }
  function check() {
    if (!finished || checked) return
    setChecked(true)
    if (passed) onComplete()
    else onMistake?.()
  }
  return <div className="classroom-split workshop-lesson" data-workshop={mode}>
    <TeachingScreen locale={locale} variant="monitor" title={level.unit?.title[locale]}>
      <div className="workshop-playback" aria-live={playing ? 'off' : 'polite'}>
        <Scene run={run} step={step} locale={locale} />
      </div>
      <div className="workshop-position">
        <input type="range" min={0} max={last} value={step} aria-label={t('实验进度', 'Experiment position')}
          onChange={event => seek(Number(event.target.value))} />
        <output>{step} / {last}</output>
      </div>
      <div className="workshop-actions">
        <button type="button" className="primary-button" onClick={cursor.toggle}>
          {playing ? t('暂停', 'Pause') : finished ? t('重播', 'Replay') : step ? t('继续', 'Resume') : t('运行实验', 'Run experiment')}
        </button>
        <button type="button" className="subtle-button" disabled={!step} onClick={() => seek(step - 1)}>{t('上一步', 'Previous')}</button>
        <button type="button" className="subtle-button" disabled={finished} onClick={() => seek(step + 1)}>{t('下一步', 'Step')}</button>
        <button type="button" className="subtle-button" aria-pressed={fast} onClick={() => setFast(!fast)}>{t('加速', 'Fast')}</button>
        <button type="button" className="text-button" disabled={finished} onClick={() => seek(last)}>{t('跳到结果', 'Skip to result')}</button>
      </div>
      {demo && <DemoCode run={run} step={step} locale={locale} />}
    </TeachingScreen>
    <CommandDesk locale={locale} title={level.concept[locale]}>
      <div className="workshop-settings">
        {controls.map(({ key, label, options }) => <fieldset key={key} data-control={key}>
          <legend>{label[locale]}</legend>
          <div>{options.map(option => <button key={option.value} type="button" className="subtle-button"
            data-value={option.value} aria-pressed={settings[key] === option.value}
            onClick={() => settings[key] !== option.value && change({ ...settings, [key]: option.value })}>
            {option.label[locale]}
          </button>)}</div>
        </fieldset>)}
        <div className="workshop-actions">
          <button type="button" className="subtle-button" onClick={() => change(initial)}>{t('复位', 'Reset')}</button>
          <button type="button" className="primary-button" data-testid="workshop-check" disabled={!finished || checked} onClick={check}>
            {demo ? t('记录观察', 'Record observations') : t('验证方案', 'Check solution')}
          </button>
        </div>
        {!finished && <small>{t('运行或单步走到最后，即可' + (demo ? '记录观察。' : '验证方案。'),
          demo ? 'Run or step to the end to record your observations.' : 'Run or step to the end to check your solution.')}</small>}
        {finished && (checked || demo) && <div className="workshop-result" role="status" data-pass={checked ? passed : undefined} data-task-success={checked && passed || undefined}>
          {checked && <strong>{passed ? demo ? t('已记录观察', 'Observation recorded') : t('方案通过', 'Solution passed') : t('再试一次', 'Try again')}</strong>}
          {run.feedback[locale]}
        </div>}
        {level.hints.length > 0 && <details><summary>{t('查看提示', 'Hints')}</summary>
          {level.hints.map(hint => <p key={hint.en}>{hint[locale]}</p>)}
        </details>}
      </div>
    </CommandDesk>
  </div>
}
