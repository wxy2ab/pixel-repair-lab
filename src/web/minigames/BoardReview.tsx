import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import './board-review.css'

type Props = {
  locale: Locale
  length: number
  position?: number
  onSeek: (position?: number) => void
  disabled?: boolean
}

/** The last position always returns to the playable board, including its final score. */
export function BoardReview({ locale, length, position, onSeek, disabled }: Props) {
  if (!length) return null
  const zh = locale === 'zh'
  const current = position ?? length
  const seek = (index: number) => onSeek(index === length ? undefined : index)
  return <fieldset className="board-review" disabled={disabled} data-reviewing={position !== undefined || undefined}>
    <legend>{zh ? '复盘' : 'Review'} · {current} / {length}</legend>
    <div>
      <button type="button" aria-label={zh ? '回看上一步' : 'Previous move'} disabled={!current} onClick={() => seek(current - 1)}>
        <Icon name="previous" />
      </button>
      <input type="range" aria-label={zh ? '回看棋局' : 'Review position'} min={0} max={length} value={current}
        onChange={event => seek(event.currentTarget.valueAsNumber)} />
      <button type="button" aria-label={zh ? '回看下一步' : 'Next move'} disabled={current === length} onClick={() => seek(current + 1)}>
        <Icon name="next" />
      </button>
    </div>
    {position !== undefined && <button type="button" onClick={() => onSeek()}>{zh ? '返回当前棋局' : 'Return to game'}</button>}
  </fieldset>
}
