import { useCallback, useEffect, useState } from 'react'
import type { Locale } from '../../shared/types'
import type { MiniGameLevel } from '../../shared/miniGameLevel'
import { Icon } from '../icons'
import { miniGameClearEvent } from '../progressGeneration'
import { looks, marksOf, type Marks } from './horde-rush/grades'
import { LevelStars, starText } from './horde-rush/stars'
import { stageSections } from './stageSections'

const storagePrefix = 'pixel-repair-lab:mini-campaign:'
const watchKey = 'pixel-repair-lab:cinderwatch:upgrades'
/** Games that keep `levels: { 1: { stars } }` in a save of their own. */
const ratedKeys: Readonly<Record<string, string>> = {
  'flying-dragon-legion': 'pixel-repair-lab:flying-dragon-legion',
  'dragon-claw': 'pixel-repair-lab:dragon-claw',
  'star-claw': 'pixel-repair-lab:star-claw',
  'interstellar-defense': 'pixel-repair-lab:interstellar-defense',
  'firefly-glen': 'pixel-repair-lab:firefly-glen',
}

/** Legion TD has three difficulties and stars for each of them. */
const gradedKeys: Readonly<Record<string, string>> = { 'horde-rush': 'pixel-repair-lab:minigames:horde-rush:records' }

/** What a game calls playing on without a level. */
export const freeName = (game: string, zh: boolean) => game === 'firefly-glen' ? (zh ? '无尽小镇' : 'Endless town') : zh ? '自由模式' : 'Free play'

/** Use the current catalog so obsolete or unrelated win records never inflate the count. */
export function campaignProgress(game: string, levels: readonly MiniGameLevel[] | undefined, cleared: ReadonlySet<string>, zh: boolean) {
  if (!levels?.length) {
    const text = game === 'p0nic' || game === 'jianghan' ? freeName(game, zh) : zh ? '无尽模式' : 'Endless play'
    return { count: 0, text }
  }
  const count = levels.filter(level => cleared.has(level.id)).length
  const status = count === levels.length ? (zh ? '全部通关' : 'All cleared') : (zh ? '已通关' : 'Cleared')
  return { count, text: status + ' ' + count + ' / ' + levels.length }
}

/** Stars the rated games keep for each level. */
function readStars(game: string): Record<number, number> {
  try {
    if (game === 'cinderwatch') return JSON.parse(localStorage.getItem(watchKey) ?? 'null')?.stars ?? {}
    if (game === 'kingdom-guardian') {
      const records: Record<string, { stars: number }> = JSON.parse(localStorage.getItem('pixel-repair-lab:minigames:kingdom-guardian:records') ?? 'null') ?? {}
      return Object.fromEntries(Object.entries(records).map(([n, record]) => [n, record.stars]))
    }
    if (ratedKeys[game]) {
      const levels: Record<string, { stars: number }> = JSON.parse(localStorage.getItem(ratedKeys[game]) ?? 'null')?.levels ?? {}
      return Object.fromEntries(Object.entries(levels).map(([n, level]) => [n, level.stars]))
    }
  } catch { /* Levels then show plain check marks. */ }
  return {}
}
function readMarks(game: string, levels: MiniGameLevel[]): Record<number, Marks> {
  if (!gradedKeys[game]) return {}
  try {
    const records = JSON.parse(localStorage.getItem(gradedKeys[game]) ?? 'null') ?? {}
    return Object.fromEntries(levels.map(level => [level.scenario, marksOf(records, level.scenario)]))
  } catch { return {} }
}
function readProgress() {
  const cleared = new Set<string>(), recent: Record<string, string> = {}
  const favorites = new Set<string>(), freeGames = new Set<string>()
  let lastGame = '', lastFree = false, lastFull = false
  try {
    lastGame = localStorage.getItem(storagePrefix + 'last') ?? ''
    lastFree = lastGame.endsWith('/free')
    lastFull = lastGame.endsWith('/full')
    if (lastFree || lastFull) lastGame = lastGame.slice(0, -5)
    if (lastFree) freeGames.add(lastGame)
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(storagePrefix + 'favorite:')) favorites.add(key.slice((storagePrefix + 'favorite:').length))
      if (key?.startsWith(storagePrefix + 'free:')) freeGames.add(key.slice((storagePrefix + 'free:').length))
      if (key?.startsWith(storagePrefix + 'won:')) cleared.add(key.slice((storagePrefix + 'won:').length))
      if (key?.startsWith(storagePrefix + 'recent:')) recent[key.slice((storagePrefix + 'recent:').length)] = localStorage.getItem(key) ?? ''
    }
  } catch { /* Progress still works for the current visit. */ }
  return { cleared, recent, favorites, lastGame, lastFree, lastFull, freeGames }
}
function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(storagePrefix + key)
    else localStorage.setItem(storagePrefix + key, value)
  } catch { /* Limited-storage browser. */ }
}
// A win in this tab can update both an active game and the open progress picker.
const winListeners = new Set<(id: string) => void>()
export function recordMiniGameWin(id: string) {
  save('won:' + id, '1')
  for (const notify of winListeners) notify(id)
}
export function useMiniGameProgress() {
  const [progress, setProgress] = useState(readProgress)
  useEffect(() => {
    const refresh = () => setProgress(readProgress())
    const won = (id: string) => setProgress(old => old.cleared.has(id) ? old : { ...old, cleared: new Set([...old.cleared, id]) })
    winListeners.add(won)
    const update = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith(storagePrefix)) refresh()
    }
    window.addEventListener('storage', update)
    window.addEventListener(miniGameClearEvent, refresh)
    const restore = (e: PageTransitionEvent) => { if (e.persisted) refresh() }
    window.addEventListener('pageshow', restore)
    return () => {
      winListeners.delete(won)
      window.removeEventListener('storage', update)
      window.removeEventListener(miniGameClearEvent, refresh)
      window.removeEventListener('pageshow', restore)
    }
  }, [])
  const remember = useCallback((game: string, id?: string) => {
    save('last', game + (id ? '' : '/free'))
    save('free:' + game, id ? null : '1')
    if (id) save('recent:' + game, id)
    setProgress(old => {
      const freeGames = new Set(old.freeGames)
      if (id) freeGames.delete(game)
      else freeGames.add(game)
      return { ...old, lastGame: game, lastFree: !id, lastFull: false, freeGames, recent: id ? { ...old.recent, [game]: id } : old.recent }
    })
  }, [])
  /** A full game manages its own saves. Keep the player's classic level and free-play choice intact. */
  function rememberFull(game: string) {
    save('last', game + '/full')
    setProgress(old => ({ ...old, lastGame: game, lastFree: false, lastFull: true }))
  }
  function toggleFavorite(game: string) {
    const favorites = new Set(progress.favorites)
    if (!favorites.delete(game)) favorites.add(game)
    save('favorite:' + game, favorites.has(game) ? '1' : null)
    setProgress(old => ({ ...old, favorites }))
  }
  return { ...progress, remember, rememberFull, complete: recordMiniGameWin, toggleFavorite }
}

/** Keep unfinished saves at the current stage. After a win, wrap around to fill any gaps. */
export function resumeStage(levels: MiniGameLevel[], recent: string | undefined, cleared: Set<string>) {
  const start = Math.max(0, levels.findIndex(item => item.id === recent))
  for (let i = 0; i < levels.length; i++) {
    const stage = levels[(start + i) % levels.length]
    if (!cleared.has(stage.id)) return stage
  }
  return levels[start]
}

export function miniGameLink(game: string, level?: MiniGameLevel) {
  return '#minigames/' + game + (level ? '/' + level.scenario : '')
}

type Props = {
  locale: Locale; game: string; levels: MiniGameLevel[]; selected?: MiniGameLevel
  recent?: string; cleared: Set<string>
}
export default function MiniGameCampaign({ locale, game, levels, selected, recent, cleared }: Props) {
  const [stars, setStars] = useState(() => readStars(game)), [marks, setMarks] = useState(() => readMarks(game, levels))
  const refresh = useCallback(() => { setStars(readStars(game)); setMarks(readMarks(game, levels)) }, [game, levels])
  useEffect(() => {
    // The embedded game can improve an already cleared level without
    // changing the campaign's cleared count.
    const update = (e: StorageEvent) => {
      if (e.key === watchKey || e.key === ratedKeys[game] || e.key === gradedKeys[game] || e.key === null) refresh()
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [game, refresh])
  const zh = locale === 'zh'
  const index = selected ? levels.indexOf(selected) : -1
  const clearedCount = levels.filter(item => cleared.has(item.id)).length
  const resume = resumeStage(levels, recent, cleared)
  const won = selected && cleared.has(selected.id)
  const allClear = clearedCount === levels.length
  const adjacent = (delta: number) => {
    const level = levels[index + delta]
    if (!level) return
    return <a className="mini-stage-step" href={miniGameLink(game, level)}>{delta < 0
      ? <><Icon name="previous" />{zh ? '上一关' : 'Previous'}</>
      : <>{zh ? '下一关' : 'Next level'}<Icon name="next" /></>}</a>
  }
  const sections = stageSections[game]
  function stageLink(level: MiniGameLevel) {
    const done = cleared.has(level.id)
    const n = stars[level.scenario]
    const rated = done && [1, 2, 3].includes(n)
    const graded = marks[level.scenario]?.some(Boolean) ? marks[level.scenario] : undefined
    const status = graded ? (zh ? '，已通关，' : ', cleared, ') + starText(graded, locale)
      : rated ? (zh ? `，已通关，${n} 星` : `, cleared, ${n} of 3 stars`) : done ? (zh ? '，已通关' : ', cleared') : ''
    return <a key={level.id} href={miniGameLink(game, level)} aria-current={level === selected ? 'step' : undefined}
      aria-label={level.title[locale] + status} title={sections && level.title[locale]} data-cleared={done || undefined}
      data-crest={graded && Math.max(...looks(graded))}>
      {levels.indexOf(level) + 1}{graded ? <small className="mini-graded-stars" aria-hidden="true"><LevelStars marks={graded} locale={locale} /></small> : done && <small className={rated ? 'mini-watch-stars' : undefined} aria-hidden="true">
        {rated ? '★'.repeat(n) + '☆'.repeat(3 - n) : '✓'}
      </small>}
    </a>
  }
  return <section className="mini-campaign" data-won={won || undefined} aria-label={zh ? '小游戏关卡' : 'Game levels'}>
    <div className="mini-stage-bar">
      <strong>{selected ? (zh ? '第 ' + (index + 1) + ' 关' : 'Level ' + (index + 1)) : freeName(game, zh)}</strong>
      <span className="mini-stage-count" aria-live="polite">{zh ? '已通关 ' : 'Cleared '}{clearedCount} / {levels.length}</span>
      {selected ? <>{adjacent(-1)}{adjacent(1)}{won && !allClear && resume !== levels[index + 1] &&
        <a className="mini-stage-step" href={miniGameLink(game, resume)}>{zh ? '挑战第 ' + (levels.indexOf(resume) + 1) + ' 关' : 'Try level ' + (levels.indexOf(resume) + 1)}</a>}
        <a className="mini-free" href={miniGameLink(game)}>{freeName(game, zh)}</a></>
        : <a className="mini-stage-step" href={miniGameLink(game, resume)}>{zh ? '进入关卡' : 'Play levels'}<Icon name="next" /></a>}
    </div>
    <details className="mini-stage-picker" onToggle={refresh}>
      <summary>{zh ? '选关' : 'Choose level'}{won && <span>{zh ? '本关已通关 ✓' : 'Level cleared ✓'}</span>}</summary>
      {sections ? <div className="mini-stage-sections">{sections.map(section => <section key={section.from}>
        <h3>{section.name[locale]}</h3>
        <div className="mini-stage-grid">{levels.filter(({ scenario }) => scenario >= section.from && scenario <= section.to).map(stageLink)}</div>
      </section>)}</div> : <div className="mini-stage-grid">{levels.map(stageLink)}</div>}
    </details>
    <div className="mini-stage-track" aria-hidden="true">
      {levels.map(level => <i key={level.id} data-cleared={cleared.has(level.id) || undefined} data-active={selected === level || undefined} />)}
    </div>
    {allClear && <strong className="mini-all-clear"><Icon name="challenge" />{zh ? '全部关卡已完成！' : 'All levels cleared!'}</strong>}
  </section>
}
