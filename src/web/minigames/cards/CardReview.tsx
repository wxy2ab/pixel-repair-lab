import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { cardName, face, red, suits } from './CardHand'
import type { Card, Lead, TableState } from './table'

export type RecordedPlay<S extends TableState> = Lead & { before: S }

export function OpenCards({ cards, locale }: { cards: Card[]; locale: Locale }) {
  return <span className="ct-open-cards">{cards.map((c, index) => <span className="ct-open-card" key={c.id + '-' + index}
    data-open-id={c.id} data-red={red(c)} aria-label={cardName(c, locale)}>{face(c, locale)}<small aria-hidden="true">{suits[c.suit]}</small></span>)}</span>
}

type ReviewProps<S extends TableState> = {
  locale: Locale; history: RecordedPlay<S>[]; initialIndex: number; finished: boolean
  seatName: (seat: number) => string; speed: number; onSpeed: (speed: number) => void
  onClose: () => void; onRestart: () => void; onRetry?: (index: number) => void; onShuffle?: () => void
}

export default function CardReview<S extends TableState>({ locale, history, initialIndex, finished, seatName,
  speed, onSpeed, onClose, onRestart, onRetry, onShuffle }: ReviewProps<S>) {
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState(initialIndex)
  const [confirmShuffle, setConfirmShuffle] = useState(false)
  const entry = history[index]
  const lead = entry?.before.target
  const myLastTurn = history.findLastIndex((record, i) => i < index && record.seat === 0)
  const title = finished ? t('本局复盘', 'Hand review') : t('牌局已暂停', 'Game paused')
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  return <dialog className="ct-review" ref={dialog} aria-label={title} onCancel={onClose}>
    <header><h2>{title}</h2>
      <button type="button" data-action="resume" className="ct-primary" onClick={onClose}>
        {finished ? t('返回结算', 'Back to results') : t('继续对局', 'Resume')}
      </button>
    </header>
    <div className="ct-review-controls" role="group" aria-label={t('自动出牌速度', 'Automatic play speed')}>
      <span>{t('电脑与托管速度', 'Bot and auto-play speed')}</span>
      {[.5, 1, 2, 4].map(rate => <button type="button" key={rate} data-speed={rate} aria-pressed={rate === speed}
        onClick={() => onSpeed(rate)}>{rate}×</button>)}
    </div>
    {entry && <>
      <div className="ct-review-controls">
        <button type="button" data-action="previous-play" disabled={index === 0} onClick={() => setIndex(index - 1)}
          aria-label={t('前一步', 'Previous play')}><Icon name="previous" /></button>
        <input type="range" min={1} max={history.length} value={index + 1} aria-label={t('出牌回放', 'Play timeline')}
          onChange={e => setIndex(Number(e.target.value) - 1)} />
        <output>{index + 1} / {history.length}</output>
        <button type="button" data-action="next-play" disabled={index + 1 === history.length} onClick={() => setIndex(index + 1)}
          aria-label={t('后一步', 'Next play')}><Icon name="next" /></button>
      </div>
      <section className="ct-review-step" aria-live="polite">
        {lead ? <div>{entry.before.trick ? t('首引', 'Lead') : t('上手', 'To beat')} · {seatName(lead.seat)} · {lead.label[locale]}
          <OpenCards cards={lead.cards} locale={locale} /></div> : <span>{t('新一轮领出', 'New lead')}</span>}
        <strong>{seatName(entry.seat)} · {entry.label[locale]}</strong>
        {!!entry.cards.length && <OpenCards cards={entry.cards} locale={locale} />}
        <span>{t('行动后余 ', 'Cards left after this turn · ')}{entry.before.hands[entry.seat].length - entry.cards.length}{t(' 张', '')}</span>
      </section>
      <div className="ct-review-hand">{t('这一步之前你的手牌', 'Your hand before this turn')}
        <OpenCards cards={[...entry.before.hands[0]].sort((a, b) => b.rank - a.rank)} locale={locale} />
        {!entry.before.hands[0].length && t(' · 已出完', ' · No cards left')}
      </div>
      <div className="ct-review-controls">
        <button type="button" data-action="my-turn" disabled={myLastTurn < 0} onClick={() => setIndex(myLastTurn)}>
          {t('上次我行动时', 'My previous turn')}
        </button>
        {onRetry && <button type="button" className="ct-primary" data-action="retry-turn" disabled={entry.seat !== 0}
          onClick={() => onRetry(index)}>{t('从这手再试', 'Retry my play')}</button>}
      </div>
    </>}
    {!finished && <button type="button" data-action="restart-deal" onClick={onRestart}>
      <Icon name="refresh" />{t('从本局开头重来', 'Restart this deal')}
    </button>}
    {onShuffle && <div className="ct-review-controls">
      <button type="button" data-action="shuffle" onClick={() => confirmShuffle ? onShuffle() : setConfirmShuffle(true)}>
        {confirmShuffle ? t('确认清空比分和当前牌局', 'Confirm reset of scores and deal') : t('重新洗牌并清分', 'New match')}
      </button>
      {confirmShuffle && <button type="button" onClick={() => setConfirmShuffle(false)}>{t('取消', 'Cancel')}</button>}
    </div>}
  </dialog>
}
