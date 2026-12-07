import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { rankName, words, type Card, type Words } from './table'

export const suits = { S: '♠', H: '♥', C: '♣', D: '♦', J: '★' }
const suitOrder = { J: 4, S: 3, H: 2, C: 1, D: 0 }
const suitNames = { S: words('黑桃', 'Spades'), H: words('红桃', 'Hearts'), C: words('梅花', 'Clubs'), D: words('方块', 'Diamonds') }
export const red = (c: Card) => c.suit === 'H' || c.suit === 'D' || c.rank === 17
export function face(card: Card, locale: Locale) {
  if (card.suit !== 'J' || locale === 'en') return rankName(card.rank)
  return card.rank === 16 ? '小王' : '大王'
}
export function cardName(card: Card, locale: Locale) {
  return card.suit === 'J' ? (card.rank === 16 ? words('小王', 'Small joker') : words('大王', 'Big joker'))[locale]
    : [suitNames[card.suit][locale], rankName(card.rank)].join(locale === 'zh' ? '' : ' ')
}

type Sort = 'rank' | 'suit' | 'trump' | 'group'
const sortNames = { rank: words('点数', 'Rank'), suit: words('花色', 'Suit'), trump: words('主牌', 'Trumps'), group: words('牌组', 'Groups') }
type Group = { number: number; ids: number[] }
type Drag = { pointer: number; start: number; x: number; y: number; initial: number[]; result?: number[] }
type Props = {
  cards: Card[]; locale: Locale; selected: number[]; onSelect: (ids: number[]) => void
  disabled: boolean; required?: number; order: (c: Card) => number
  mark: (c: Card) => Words | undefined; trump?: (c: Card) => boolean
}

export default function CardHand({ cards, locale, selected, onSelect, disabled, required, order, mark, trump }: Props) {
  const single = required === 1
  const [sort, setSort] = useState<Sort>(trump ? 'trump' : 'rank')
  const [groups, setGroups] = useState<Group[]>([])
  const nextGroup = useRef(1)
  const previousHand = useRef(cards)
  const drag = useRef<Drag | null>(null)
  const skipClick = useRef(false)
  const [preview, setPreview] = useState<number[] | null>(null)
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en

  useEffect(() => {
    drag.current = null
    setPreview(null)
    const retained = new Set(previousHand.current)
    const present = new Set(cards.filter(card => retained.has(card)).map(card => card.id))
    previousHand.current = cards
    setGroups(old => old.some(group => group.ids.some(id => !present.has(id)))
      ? old.map(group => ({ ...group, ids: group.ids.filter(id => present.has(id)) })).filter(group => group.ids.length >= 2) : old)
  }, [cards, disabled, single])

  const groupOf = new Map(groups.flatMap(group => group.ids.map(id => [id, group.number] as const)))
  const rank = trump && sort !== 'trump' ? (card: Card) => card.rank === 15 ? 2 : card.rank : order
  const arranged = [...cards].sort((a, b) => {
    const suit = suitOrder[b.suit] - suitOrder[a.suit]
    if (sort === 'group') {
      const group = (groupOf.get(a.id) ?? Infinity) - (groupOf.get(b.id) ?? Infinity)
      if (group) return group
    }
    if (sort === 'trump' && trump) {
      const main = Number(trump(b)) - Number(trump(a))
      if (main) return main
      if (!trump(a) && suit) return suit
    }
    if (sort === 'suit' && suit) return suit
    return rank(b) - rank(a) || suit || a.id - b.id
  })
  const active = preview ?? selected
  const exact = groups.find(group => group.ids.length === selected.length && group.ids.every(id => selected.includes(id)))
  const anchor = cards.find(card => card.id === selected.at(-1))
  const matches = anchor ? cards.filter(card => card.rank === anchor.rank && (!trump || card.suit === anchor.suit)
    && !selected.includes(card.id)) : []

  function makeGroup() {
    if (disabled || single || selected.length < 2 || exact) return
    const number = nextGroup.current++
    setGroups(old => [
      ...old.map(group => ({ ...group, ids: group.ids.filter(id => !selected.includes(id)) })).filter(group => group.ids.length >= 2),
      { number, ids: [...selected] },
    ])
    setSort('group')
  }
  function toggleGroup(group: Group) {
    const other = selected.filter(id => !group.ids.includes(id))
    onSelect(group.ids.every(id => selected.includes(id)) ? other : [...other, ...group.ids])
  }
  function pointCard(event: PointerEvent<HTMLDivElement>) {
    const node = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-card-id]')
    return node && event.currentTarget.contains(node) ? Number(node.dataset.cardId) : undefined
  }
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.isPrimary || event.button !== 0) return
    skipClick.current = false
    const id = pointCard(event)
    if (id !== undefined) drag.current = { pointer: event.pointerId, start: id, x: event.clientX, y: event.clientY, initial: [...selected] }
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (!gesture || gesture.pointer !== event.pointerId) return
    if (!gesture.result) {
      const dx = Math.abs(event.clientX - gesture.x), dy = Math.abs(event.clientY - gesture.y)
      if (Math.max(dx, dy) < 8) return
      if (single || dy >= dx) { drag.current = null; return }
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const id = pointCard(event)
    if (id === undefined) return
    const from = arranged.findIndex(card => card.id === gesture.start), to = arranged.findIndex(card => card.id === id)
    const span = arranged.slice(Math.min(from, to), Math.max(from, to) + 1).map(card => card.id)
    const other = gesture.initial.filter(card => !span.includes(card))
    gesture.result = gesture.initial.includes(gesture.start) ? other : [...other, ...span]
    setPreview(gesture.result)
  }
  function endDrag(event: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const gesture = drag.current
    if (!gesture || gesture.pointer !== event.pointerId) return
    drag.current = null
    setPreview(null)
    if (gesture.result && !cancelled) {
      skipClick.current = true
      onSelect(gesture.result)
    } else if (!cancelled && event.pointerType !== 'mouse' && pointCard(event) === gesture.start) {
      // Mobile browsers can suppress a compatibility click immediately after a swipe.
      skipClick.current = true
      toggleCard(gesture.start)
    }
  }
  function toggleCard(id: number) {
    onSelect(selected.includes(id) ? selected.filter(card => card !== id) : single ? [id] : [...selected, id])
  }

  return <section className="ct-hand-panel">
    <div className="ct-hand-tools" role="group" aria-label={t('理牌', 'Sort hand')}>
      <strong>{t('理牌', 'Sort')}</strong>
      {(['rank', 'suit', ...(trump ? ['trump'] : []), ...(groups.length ? ['group'] : [])] as Sort[]).map(mode =>
        <button type="button" key={mode} data-sort={mode} aria-pressed={(sort === 'group' && !groups.length ? 'rank' : sort) === mode}
          onClick={() => setSort(mode)}>{sortNames[mode][locale]}</button>)}
      {!disabled && !single && <>
        <button type="button" data-action="match-rank" disabled={!matches.length}
          onClick={() => onSelect([...selected, ...matches.map(card => card.id)])}>{trump ? t('选同牌', 'Match card') : t('选同点', 'Match rank')}</button>
        <button type="button" data-action="group" disabled={selected.length < 2 || Boolean(exact)} onClick={makeGroup}>{t('选牌成组', 'Group selected')}</button>
        {groups.length > 0 && <button type="button" data-action="ungroup" disabled={!exact}
          onClick={() => setGroups(old => old.filter(group => group !== exact))}>{t('解组', 'Ungroup')}</button>}
      </>}
    </div>
    {groups.length > 0 && <div className="ct-groups" role="group" aria-label={t('已编牌组', 'Saved groups')}>
      {groups.map(group => <button type="button" key={group.number} data-group={group.number}
        disabled={disabled || single} aria-pressed={group.ids.every(id => active.includes(id))} onClick={() => toggleGroup(group)}>
        {t('第 ' + group.number + ' 组', 'Group ' + group.number)} · {t(group.ids.length + ' 张', group.ids.length + ' cards')}
      </button>)}
    </div>}
    <div className="ct-hand-caption">
      <span>{disabled ? t('手牌', 'Hand') : single ? t('点选一张牌', 'Choose one card') : t('点选或横划选牌', 'Tap or swipe across cards')}</span>
      {!disabled && <span>{t('已选 ', 'Selected ')}{active.length}{required && ' / ' + required}</span>}
    </div>
    <div className="ct-hand" role="group" aria-label={t('你的手牌', 'Your hand')} onPointerDown={startDrag} onPointerMove={moveDrag}
      onPointerUp={e => endDrag(e, false)} onPointerCancel={e => endDrag(e, true)}
      onLostPointerCapture={e => { if (e.target === e.currentTarget) endDrag(e, true) }}
      onClickCapture={e => { if (skipClick.current && e.detail) { e.stopPropagation(); skipClick.current = false } }}>
      {arranged.map(c => {
        const label = mark(c)?.[locale], group = groupOf.get(c.id)
        const groupLabel = group && t('第 ' + group + ' 组', 'Group ' + group)
        return <button type="button" key={c.id} className="ct-card" data-card-id={c.id} data-red={red(c)}
          data-card-group={group} aria-label={[cardName(c, locale), label, groupLabel].filter(Boolean).join(' ')}
          aria-pressed={active.includes(c.id)} disabled={disabled}
          onClick={() => toggleCard(c.id)}>
          <b>{face(c, locale)}</b><span aria-hidden="true">{suits[c.suit]}</span>
          {(label || group) && <small>{[label, group && '#' + group].filter(Boolean).join(' ')}</small>}
        </button>
      })}
    </div>
  </section>
}
