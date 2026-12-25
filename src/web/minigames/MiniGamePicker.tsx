import { useId, useLayoutEffect, useRef, useState } from 'react'
import campaigns from 'virtual:mini-game-levels'
import type { Locale } from '../../shared/types'
import { tr } from '../text'
import { categories as gameCategories, games, groups as gameGroups, type MiniGameId } from './gameCatalog'
import { campaignProgress, useMiniGameProgress } from './MiniGameCampaign'

const gameGenres = [...new Set(Object.values(gameCategories))]

export default function MiniGamePicker({ locale, selected, onChange, disabled }: {
  locale: Locale; selected: MiniGameId[]; onChange: (ids: MiniGameId[]) => void; disabled: boolean
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { cleared } = useMiniGameProgress()
  const progressId = useId()
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const matches = games.filter(game => [game.zh, game.en, game.id].some(name => name.toLowerCase().includes(query)))
  const all = selected.length === games.length
  const searchLabel = t('搜索小游戏', 'Search mini-games')
  const picker = useRef<HTMLFieldSetElement>(null)
  useLayoutEffect(() => {
    picker.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return <fieldset className="progress-game-picker" ref={picker} data-testid="progress-clear-minigame" disabled={disabled}>
    <legend>{t('选择小游戏', 'Choose mini-games')}</legend>
    <div className="progress-game-summary">
      <label><input type="checkbox" checked={all}
        ref={input => { if (input) input.indeterminate = !all && selected.length > 0 }}
        onChange={event => onChange(event.target.checked ? games.map(game => game.id) : [])} />
        {t('全部小游戏', 'All mini-games')}
      </label>
      <span aria-live="polite">{t('已选', 'Selected')} {selected.length} / {games.length}</span>
    </div>
    <div className="settings-form">
      <input type="search" aria-label={searchLabel} placeholder={searchLabel} value={search}
        onChange={event => setSearch(event.target.value)} />
    </div>
    <div className="progress-game-list">
      {gameGenres.map(genre => {
        const items = matches.filter(game => gameCategories[game.id] === genre)
        return items.length > 0 && <div key={genre} className="progress-game-group">
          <h4>{gameGroups[genre][locale === 'zh' ? 0 : 1]}</h4>
          {items.map(game => {
            const { id } = game
            const { count, text } = campaignProgress(id, campaigns[id], cleared, locale === 'zh')
            return <label key={id}>
              <input type="checkbox" aria-label={game[locale]} aria-describedby={progressId + id}
                checked={selected.includes(id)} onChange={event =>
                  onChange(event.target.checked ? [...selected, id] : selected.filter(item => item !== id))} />
              <span>{game[locale]}
                <small id={progressId + id} data-cleared={count > 0 || undefined}>
                  {id === 'horde-rush' && t('经典版 · ', 'Classic · ')}{text}
                </small>
              </span>
            </label>
          })}
        </div>
      })}
      {!matches.length && <p>{t('没有匹配的小游戏', 'No matching mini-games')}</p>}
    </div>
  </fieldset>
}
