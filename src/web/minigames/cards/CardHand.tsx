import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { rankName, words, type Card, type HandGuide, type PlayPreview, type TableState, type Words } from './table'
import { layoutHand, layoutModes, layoutNames, type LayoutGame, type LayoutMode } from './handLayout'
import { gamePoint } from '../gameGeometry'
import { useHandMotion } from './tableMotion'

export const suits = { S: '♠', H: '♥', C: '♣', D: '♦', J: '★' }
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

type Sort = LayoutMode | 'group'
export type Group = { number: number; ids: number[] }
type Drag = { pointer: number; start: number; x: number; y: number; initial: number[]; result?: number[] }
type Props = {
  game: LayoutGame; state: TableState; locale: Locale; selected: number[]; onSelect: (ids: number[]) => void
  assessment?: PlayPreview; guide?: HandGuide
  canFollow?: (ids: number[]) => boolean
  groups: Group[]; setGroups: (fn: (groups: Group[]) => Group[]) => void
  disabled: boolean; required?: number
  mark: (c: Card) => Words | undefined; trump?: (c: Card) => boolean
}

export default function CardHand({ game, state, locale, selected, onSelect, disabled, required, mark, trump, assessment, guide, groups, setGroups, canFollow }: Props) {
  const cards = state.hands[0], modes = layoutModes(game)
  const single = required === 1
  const sortKey = 'pixel-repair-lab:cards:sort:' + game
  const [sort, setSort] = useState<Sort>(() => {
    try {
      const saved = localStorage.getItem(sortKey) as LayoutMode
      if (saved === 'rank' || saved === 'suit' || modes.includes(saved)) return saved
    } catch { /* Use this table's default order. */ }
    return modes[0]
  })
  function changeSort(mode: LayoutMode) {
    setSort(mode)
    try { localStorage.setItem(sortKey, mode) } catch { /* Keep the current hand sorted. */ }
  }
  const nextGroup = useRef(1 + Math.max(0, ...groups.map(g => g.number)))
  const drag = useRef<Drag | null>(null)
  const skipClick = useRef(false)
  const [preview, setPreview] = useState<number[] | null>(null)
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en

  useEffect(() => {
    drag.current = null
    setPreview(null)
  }, [cards, disabled, single])

  const groupOf = new Map(groups.flatMap(group => group.ids.map(id => [id, group.number] as const)))
  const mode = sort === 'group' && !groups.length ? 'rank' : sort
  const hand = useHandMotion(mode)
  const layout = useMemo(() => layoutHand(game, state, mode === 'group' ? 'rank' : mode), [game, state, mode])
  const arranged = mode !== 'group' ? layout.cards : [...layout.cards].sort((a,b) =>
    (groupOf.get(a.id) ?? Infinity) - (groupOf.get(b.id) ?? Infinity))
  const cycle = modes.filter(m => m !== 'trump')
  const current = cycle.findIndex(m => m === mode)
  const next = cycle[(current + 1) % cycle.length]
  const nextLabel = t('切换到', 'Switch to ') + layoutNames[next][locale]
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
  function toggleGroup(group: Pick<Group, 'ids'>) {
    const other = selected.filter(id => !group.ids.includes(id))
    if (group.ids.every(id => selected.includes(id))) return onSelect(other)
    const combined = [...other, ...group.ids]
    // Keep kickers if the combination works. A complete response replaces an incompatible selection.
    onSelect(other.length && canFollow?.(group.ids) && !canFollow(combined) ? [...group.ids] : combined)
  }
  function pointCard(event: PointerEvent<HTMLDivElement>) {
    const node = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-card-id]')
    return node && event.currentTarget.contains(node) ? Number(node.dataset.cardId) : undefined
  }
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.isPrimary || event.button !== 0) return
    skipClick.current = false
    const id = pointCard(event)
    if (id !== undefined) drag.current = { pointer: event.pointerId, start: id,
      ...gamePoint(event.currentTarget, event.clientX, event.clientY), initial: [...selected] }
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (!gesture || gesture.pointer !== event.pointerId) return
    if (!gesture.result) {
      const point = gamePoint(event.currentTarget, event.clientX, event.clientY)
      const dx = Math.abs(point.x - gesture.x), dy = Math.abs(point.y - gesture.y)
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

  function renderCard(c: Card) {
    const label = mark(c)?.[locale], group = groupOf.get(c.id)
    const groupLabel = group && t('第 ' + group + ' 组', 'Group ' + group)
    const needed = guide?.required?.includes(c.id)
    const unavailable = guide?.unavailable?.includes(c.id)
    const eligibility = needed ? t('必选', 'Required') : unavailable ? t('本轮不能用', 'Cannot play now') : undefined
    return <button type="button" key={c.id} className="ct-card" data-card-id={c.id} data-red={red(c)} data-joker={c.suit === 'J' || undefined}
      data-trump={trump?.(c) || undefined} data-needed={needed || undefined} data-unavailable={unavailable || undefined}
      data-card-group={group} aria-label={[cardName(c, locale), label, groupLabel, eligibility].filter(Boolean).join(' ')}
      aria-pressed={active.includes(c.id)} disabled={disabled} onClick={() => toggleCard(c.id)}>
      <span className="ct-card-face">
        <b>{face(c, locale)}</b><span aria-hidden="true">{suits[c.suit]}</span>
        {(label || group) && <small>{[label, group && '#' + group].filter(Boolean).join(' ')}</small>}
      </span>
    </button>
  }
  const byId = new Map(cards.map(c => [c.id, c]))
  const grouped = new Set(layout.groups.flatMap(g => g.ids))
  return <section className="ct-hand-panel" data-layout={mode}>
    <div className="ct-hand-tools" role="group" aria-label={t('理牌', 'Sort hand')}>
      <button type="button" data-action="cycle-sort" data-sort="pattern" aria-pressed={current >= 0}
        title={nextLabel} onClick={() => changeSort(next)}>
        <span aria-hidden="true">↻</span> {t('理牌', 'Sort')} · {current < 0 ? t('牌型', 'Pattern') : layoutNames[cycle[current]][locale]}
      </button>
      {(['rank', 'suit', ...(trump ? ['trump'] : [])] as LayoutMode[]).map(m =>
        <button type="button" key={m} data-sort={m} aria-pressed={mode === m}
          onClick={() => changeSort(m)}>{layoutNames[m][locale]}</button>)}
      {groups.length > 0 && <button type="button" data-sort="group" aria-pressed={mode === 'group'}
        onClick={() => setSort('group')}>{t('牌组','Groups')}</button>}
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
      <span aria-live="polite" data-valid={assessment?.valid}>{assessment
        ? (assessment.valid ? t('可出 · ', 'Legal · ') : '') + assessment.label[locale]
        : disabled ? t('手牌', 'Hand') : single ? t('点选一张牌', 'Choose one card') : layout.groups.length
        ? canFollow ? t('✓ 可直接跟牌，点牌型整组选', '✓ can follow. Tap a group to select')
          : t('点牌型整组选，也可单点或横划', 'Tap a group, pick or swipe cards')
        : current >= 0 ? t('无成组牌，点 ↻ 换个排法', 'No groups. Tap ↻ to sort again')
        : t('点选或横划选牌', 'Tap or swipe across cards')}</span>
      {!disabled && <span>{t('已选 ', 'Selected ')}{active.length}{required && ' / ' + required}</span>}
    </div>
    <div ref={hand} className="ct-hand" role="group" aria-label={t('你的手牌', 'Your hand')} onPointerDown={startDrag} onPointerMove={moveDrag}
      onPointerUp={e => endDrag(e, false)} onPointerCancel={e => endDrag(e, true)}
      onLostPointerCapture={e => { if (e.target === e.currentTarget) endDrag(e, true) }}
      onClickCapture={e => { if (skipClick.current && e.detail) { e.stopPropagation(); skipClick.current = false } }}>
      {layout.groups.map(group => <div className="ct-pattern" key={group.ids.join('-')}
        style={{ '--size': group.ids.length } as CSSProperties}>
        <button type="button" data-pattern={group.ids.join(',')} aria-pressed={group.ids.every(id => active.includes(id))}
          disabled={disabled || single} onClick={() => toggleGroup(group)}>
          {canFollow?.(group.ids) && <span className="ct-playable">✓ </span>}{group.label[locale]}
        </button>
        {group.ids.map(id => renderCard(byId.get(id)!))}
      </div>)}
      {arranged.filter(c => !grouped.has(c.id)).map(renderCard)}
    </div>
  </section>
}
