import { useState } from 'react'
import type { Level, Locale } from '../shared/types'
import { availableTowerKinds } from '../shared/towerDefense'
import { towerNames } from './towerDefenseText'
import { briefParts, briefSentences, declaredNames } from './briefText'
import { challengeDifficultyLabels, challengeType, challengeTypeLabels, flightClock } from './challengeModel'
import { tr } from './text'
import './mission-brief.css'

const pinKey = 'pixel-repair-lab:pin-brief'
const openKey = 'pixel-repair-lab:brief-open'
const unsavedChoices = new Map<string, boolean>()

function readChoice(key: string) {
  if (unsavedChoices.has(key)) return unsavedChoices.get(key)
  try {
    const value = localStorage.getItem(key)
    if (value === 'on' || value === 'off') return value === 'on'
  } catch { /* No saved choice is available. */ }
}

function saveChoice(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? 'on' : 'off')
    unsavedChoices.delete(key)
  } catch { unsavedChoices.set(key, value) }
}

function facts(level: Level, locale: Locale) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
  const list: string[] = []
  if (level.kind === 'pin-rescue') {
    const { pins, gold, seconds } = level.pinRescue
    list.push(t(`${pins.length} 枚拉针`, plural(pins.length, 'pin', 'pins')), t(`${gold} 枚金币`, plural(gold, 'coin', 'coins')),
      t(`时限 ${seconds} 秒`, `Time limit ${seconds}s`))
  }
  if (level.kind === 'flight') {
    const { waves, goal, durationSeconds } = level.flight
    const sectors = waves.filter(wave => wave.phase).length
    if (sectors) list.push(t(`${sectors} 个航段`, plural(sectors, 'sector', 'sectors')))
    list.push(t(`${waves.length} 波来袭`, plural(waves.length, 'wave', 'waves')))
    if (goal.holdUntil) list.push(t(`最早撤离 ${flightClock(goal.holdUntil)}`, `Earliest extraction ${flightClock(goal.holdUntil)}`))
    list.push(t(`时限 ${flightClock(durationSeconds)}`, `Time limit ${flightClock(durationSeconds)}`))
  }
  if (level.kind === 'survival') {
    const size = `${level.survival.width} × ${level.survival.height}`
    list.push(t(`巡检区域 ${size}`, `Field size ${size}`))
  }
  if (level.kind === 'tower-defense') {
    list.push(t(`${level.defense.waves.length} 波来袭`, plural(level.defense.waves.length, 'wave', 'waves')),
      t(`${level.defense.pads.length} 个塔位`, plural(level.defense.pads.length, 'tower pad', 'tower pads')))
    list.push(availableTowerKinds(level.defense).map(kind => towerNames[kind][locale]).join(t('、', ', ')))
  }
  if (level.kind === 'runner' && level.tracks.length > 1) {
    list.push(t(`${level.tracks.length} 种赛道排列`, `${level.tracks.length} track layouts`))
  }
  if (level.kind === 'grid' && level.warehouse) {
    const blockers = level.warehouse.boxes.filter(box => box.type === 'blocker').length
    const count = level.warehouse.boxes.length - blockers
    list.push(t(`${count} 只货箱`, plural(count, 'crate', 'crates')))
    if (blockers) list.push(t(`${blockers} 只灰色障碍箱`, plural(blockers, 'gray blocker crate', 'gray blocker crates')))
  }
  const turns = level.kind === 'arena' ? level.maxTurns : level.kind === 'grid' ? level.turnLimit : undefined
  const rivals = level.kind === 'arena' ? level.opponents.length : level.kind === 'grid' ? level.enemies?.length ?? 0 : 0
  if (turns !== undefined) list.push(t(`回合上限 ${turns}`, `${turns}-turn budget`))
  if (rivals) list.push(t(`对手 ${rivals} 台`, plural(rivals, 'rival', 'rivals')))
  if (level.kind === 'arena' || level.kind === 'grid') {
    const maps = (level.variants?.length ?? 0) + 1
    if (maps > 1) list.push(level.kind === 'arena'
      ? t(`从容模式用同一程序过 ${maps} 张地图`, `One program for ${maps} maps in relaxed mode`)
      : t(`同一程序过 ${maps} 张地图`, `One program, ${maps} maps`))
  } else if ('cases' in level && level.cases.length > 1) {
    list.push(level.kind === 'machine'
      ? t(`同一程序过 ${level.cases.length} 组数据`, `One program, ${level.cases.length} data sets`)
      : t(`${level.cases.length} 组用例全部通过`, `Pass all ${level.cases.length} cases`))
  }
  if (level.kind === 'data' && level.steps.length > 1) list.push(t(`${level.steps.length} 个步骤`, plural(level.steps.length, 'step', 'steps')))
  return list
}

function Sentence({ text, names }: { text: string; names: readonly string[] }) {
  return <>{briefParts(text, names).map((part, index) => part.code ? <code key={index}>{part.text}</code> : part.text)}</>
}

/** A brief as a lead sentence and one rule per line. Short briefs stay a single paragraph. */
export function BriefBody({ text, names = [], className = 'mission-brief__goal' }: { text: string; names?: readonly string[]; className?: string }) {
  const [goal, ...rules] = briefSentences(text)
  if (rules.length < 2) return <p className={className}><Sentence text={text} names={names} /></p>
  return <>
    <p className={className}><Sentence text={goal} names={names} /></p>
    <ul className="mission-brief__rules">
      {rules.map((rule, index) => <li key={index}><Sentence text={rule} names={names} /></li>)}
    </ul>
  </>
}

/**
 * The mission brief for a challenge. Long briefs pack a goal and several rules into one paragraph,
 * so the goal leads and each rule gets its own line. The brief can stay in view while coding.
 */
export function ChallengeBrief({ level, locale }: { level: Level; locale: Locale }) {
  const [smallAtEntry] = useState(() => window.matchMedia('(max-width: 700px)').matches)
  const goalFirst = level.kind === 'grid' && Boolean(level.laserTrial || (smallAtEntry && level.ferry?.kind === 'crossing'))
  const [pinned, setPinned] = useState(() => readChoice(pinKey) ?? false)
  const [open, setOpen] = useState(() => readChoice(openKey) ?? (pinned || !goalFirst || !smallAtEntry))
  const [entryPulse, setEntryPulse] = useState(() => open && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const difficulty = level.difficulty ?? 'intermediate'
  // In Chinese text a Latin name can only be an identifier. English prose shares too many of these words.
  const names = locale === 'zh' && 'starterCode' in level && typeof level.starterCode === 'string' ? declaredNames(level.starterCode) : []
  const [goal, ...rules] = goalFirst ? briefSentences(level.brief[locale]) : []

  function changeOpen(next: boolean) {
    setEntryPulse(false)
    setOpen(next)
    saveChoice(openKey, next)
  }

  function togglePin() {
    const next = !pinned
    setPinned(next)
    saveChoice(pinKey, next)
    if (next && readChoice(openKey) === undefined) setOpen(true)
  }

  return <section className="mission-brief" data-goal-first={goalFirst || undefined} data-pinned={pinned || undefined} data-open={open || undefined}
    data-entry-pulse={entryPulse || undefined} onAnimationEnd={event => {
      if (event.target === event.currentTarget) setEntryPulse(false)
    }}
    data-testid="mission-brief" aria-label={t('任务简报', 'Mission brief')}>
    <div className="mission-brief__bar">
      {goalFirst ? <p className="mission-brief__goal">{goal}</p> : <>
        <span className="mission-brief__title" aria-hidden="true">{t('任务简报', 'Mission brief')}</span>
        <ul className="mission-brief__facts" aria-label={t('规则速览', 'Rules at a glance')}>
          <li data-difficulty={difficulty}>{challengeDifficultyLabels[difficulty][locale]}</li>
          <li>{challengeTypeLabels[challengeType(level)][locale]}</li>
          {facts(level, locale).map(fact => <li key={fact}>{fact}</li>)}
        </ul>
      </>}
      <div className="mission-brief__tools">
        <button type="button" className="text-button" aria-pressed={pinned} onClick={togglePin}
          title={t('滚动页面时，简报留在顶部', 'Keep the brief at the top while you scroll')}>
          <span aria-hidden="true">{pinned ? '◆' : '◇'}</span> {pinned ? t('取消固定', 'Unpin') : t('固定简报', 'Pin brief')}
        </button>
        <button type="button" className="text-button" aria-expanded={open} onClick={() => changeOpen(!open)}>
          {goalFirst ? (open ? t('收起规则', 'Hide rules') : t('查看规则', 'Show rules'))
            : (open ? t('收起', 'Collapse') : t('展开', 'Expand'))}
        </button>
      </div>
    </div>
    {open && <div className="mission-brief__body">{goalFirst ? <ul className="mission-brief__rules">
      {rules.map((rule, i) => <li key={i}>{rule}</li>)}
    </ul> : <BriefBody text={level.brief[locale]} names={names} />}</div>}
  </section>
}
