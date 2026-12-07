import { useCallback, useEffect, useState } from 'react'
import type { Locale } from '../../shared/types'
import type { MiniGameLevel } from '../../shared/miniGameLevel'
import { Icon } from '../icons'

const storagePrefix = 'pixel-repair-lab:mini-campaign:'
function readProgress() {
  const cleared = new Set<string>(), recent: Record<string, string> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(storagePrefix + 'won:')) cleared.add(key.slice((storagePrefix + 'won:').length))
      if (key?.startsWith(storagePrefix + 'recent:')) recent[key.slice((storagePrefix + 'recent:').length)] = localStorage.getItem(key) ?? ''
    }
  } catch { /* Progress still works for the current visit. */ }
  return { cleared, recent }
}
function save(key: string, value: string) {
  try { localStorage.setItem(storagePrefix + key, value) } catch { /* Limited-storage browser. */ }
}
export function useMiniGameProgress() {
  const [progress, setProgress] = useState(readProgress)
  useEffect(() => {
    const update = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith(storagePrefix)) setProgress(readProgress())
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  const remember = useCallback((game: string, id: string) => {
    save('recent:' + game, id)
    setProgress(old => old.recent[game] === id ? old : { ...old, recent: { ...old.recent, [game]: id } })
  }, [])
  const complete = useCallback((id: string) => {
    save('won:' + id, '1')
    setProgress(old => old.cleared.has(id) ? old : { ...old, cleared: new Set([...old.cleared, id]) })
  }, [])
  return { ...progress, remember, complete }
}

export function miniGameLink(game: string, level?: MiniGameLevel) {
  return '#minigames/' + game + (level ? '/' + level.scenario : '')
}

type Props = {
  locale: Locale; game: string; levels: MiniGameLevel[]; selected?: MiniGameLevel
  recent?: string; cleared: Set<string>
}
export default function MiniGameCampaign({ locale, game, levels, selected, recent, cleared }: Props) {
  const zh = locale === 'zh'
  const index = selected ? levels.indexOf(selected) : -1
  const clearedCount = levels.filter(item => cleared.has(item.id)).length
  const resume = levels.find(level => level.id === recent) ?? levels[0]
  const adjacent = (delta: number) => {
    const level = levels[index + delta]
    if (!level) return
    return <a className="mini-stage-step" href={miniGameLink(game, level)}>{delta < 0
      ? <><Icon name="previous" />{zh ? '上一关' : 'Previous'}</>
      : <>{zh ? '下一关' : 'Next level'}<Icon name="next" /></>}</a>
  }
  return <section className="mini-campaign" aria-label={zh ? '小游戏关卡' : 'Game levels'}>
    <div className="mini-stage-bar">
      <strong>{selected ? (zh ? '第 ' + (index + 1) + ' 关' : 'Level ' + (index + 1)) : (zh ? '自由模式' : 'Free play')}</strong>
      <span className="mini-stage-count" aria-live="polite">{zh ? '已通关 ' : 'Cleared '}{clearedCount} / {levels.length}</span>
      {selected ? <>{adjacent(-1)}{adjacent(1)}<a className="mini-free" href={miniGameLink(game)}>{zh ? '自由模式' : 'Free play'}</a></>
        : <a className="mini-stage-step" href={miniGameLink(game, resume)}>{zh ? '进入关卡' : 'Play levels'}<Icon name="next" /></a>}
    </div>
    <details className="mini-stage-picker">
      <summary>{zh ? '选关' : 'Choose level'}{selected && cleared.has(selected.id) && <span>{zh ? '本关已通关 ✓' : 'Level cleared ✓'}</span>}</summary>
      <div className="mini-stage-grid">{levels.map((level, i) => (
        <a key={level.id} href={miniGameLink(game, level)} aria-current={level === selected ? 'step' : undefined}
          aria-label={level.title[locale] + (cleared.has(level.id) ? (zh ? '，已通关' : ', cleared') : '')}
          data-cleared={cleared.has(level.id) || undefined}>{i + 1}{cleared.has(level.id) && <small aria-hidden="true">✓</small>}</a>
      ))}</div>
    </details>
  </section>
}
