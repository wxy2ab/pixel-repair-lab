import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import doudizhu from './doudizhu'
import guandan from './guandan'
import shuangkou from './shuangkou'
import { rankName, words, type Card, type CardEngine, type TableState, type Words } from './table'
import './card-games.css'

type Game = 'doudizhu' | 'guandan' | 'shuangkou'
type Props = { game: Game; locale: Locale }
type PlayRecord = { seat: number; cards: Card[]; label: Words }
const suits = { S: '♠', H: '♥', C: '♣', D: '♦', J: '★' }
const suitNames = { S: words('黑桃', 'Spades'), H: words('红桃', 'Hearts'), C: words('梅花', 'Clubs'), D: words('方块', 'Diamonds') }
const phases = { bid: words('叫分', 'Bidding'), exchange: words('进还贡', 'Tribute'), play: words('出牌', 'Playing'), finished: words('本局结算', 'Hand result') }
const passLabel = words('过牌', 'Pass')
const seats = [words('你', 'You'), words('右家', 'Right'), words('搭档', 'Partner'), words('左家', 'Left')]
const red = (c: Card) => c.suit === 'H' || c.suit === 'D' || c.rank === 17

function face(card: Card, locale: Locale) {
  if (card.suit !== 'J' || locale === 'en') return rankName(card.rank)
  return card.rank === 16 ? '小王' : '大王'
}
function cardName(card: Card, locale: Locale) {
  return card.suit === 'J'
    ? (card.rank === 16 ? words('小王', 'Small joker') : words('大王', 'Big joker'))[locale]
    : [suitNames[card.suit][locale], rankName(card.rank)].join(locale === 'zh' ? '' : ' ')
}

function OpenCards({ cards, locale }: { cards: Card[]; locale: Locale }) {
  return <span className="ct-open-cards">{cards.map((c, index) => <span className="ct-open-card" key={c.id + '-' + index}
    data-red={red(c)} aria-label={cardName(c, locale)}>{face(c, locale)}<small aria-hidden="true">{suits[c.suit]}</small></span>)}</span>
}

function CardTable<S extends TableState>({ game, locale, engine }: Props & { engine: CardEngine<S> }) {
  const [state, setState] = useState<S>(() => engine.start())
  const current = useRef(state)
  const [selected, select] = useState<number[]>([])
  const [notice, setNotice] = useState<Words>()
  const [history, setHistory] = useState<PlayRecord[]>([])
  const [auto, setAuto] = useState(false)
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const seatName = (n: number) => seats[game === 'doudizhu' && n === 2 ? 3 : n][locale]
  const finished = state.phase === 'finished'
  const mine = state.turn === 0 && !auto && !finished
  const canSelect = !auto && (state.phase === 'play' || state.phase === 'exchange')
  const variants = mine && selected.length ? engine.moves?.(state, selected) ?? [] : []
  const hand = [...state.hands[0]].sort((a, b) => (engine.cardOrder?.(state, b) ?? b.rank) - (engine.cardOrder?.(state, a) ?? a.rank)
    || a.suit.localeCompare(b.suit) || a.id - b.id)

  const advance = useCallback((before: S, next: S) => {
    if (before !== current.current || before === next) return
    current.current = next
    if (before.phase === 'play') {
      const seat = before.turn, remaining = new Set(next.hands[seat].map(c => c.id))
      const cards = before.hands[seat].filter(c => !remaining.has(c.id)).sort((a, b) => a.rank - b.rank)
      const label = cards.length ? (next.target?.seat === seat ? next.target.label : words('出牌', 'Play')) : passLabel
      setHistory(log => [...log, { seat, cards, label }])
    }
    if (before.turn === 0 || before.phase === 'bid') select([])
    else if (before.hands[0] !== next.hands[0]) select(ids => ids.filter(id => next.hands[0].some(c => c.id === id)))
    setNotice(undefined)
    setState(next)
  }, [])
  useEffect(() => {
    if (finished || (state.turn === 0 && !auto)) return
    const timer = window.setTimeout(() => {
      if (current.current === state) advance(state, engine.bot(state))
    }, 720)
    return () => window.clearTimeout(timer)
  }, [advance, auto, engine, finished, state])
  function act(action: string) {
    if (!mine || current.current !== state) return
    const result = engine.act(state, action, selected)
    if (result) advance(state, result)
    else setNotice(state.phase === 'exchange' ? words('这张牌不能用于本次进还贡。点「提示」可选一张。', 'This card cannot be exchanged. Use Hint to select an eligible card.')
      : words('所选牌不能这样出。请检查牌型和大小，或点「提示」。', 'This play is invalid. Check its shape and rank, or use Hint.'))
  }
  function showHint() {
    if (!mine) return
    const ids = engine.hint(state)
    select(ids)
    setNotice(ids.length ? undefined : words('建议这轮过牌。', 'Pass is suggested this turn.'))
  }
  function nextHand() {
    if (!finished || current.current !== state) return
    const next = engine.start(state)
    current.current = next
    setAuto(false); select([]); setNotice(undefined); setHistory([]); setState(next)
  }
  function seatBox(n: number) {
    const count = state.hands[n].length, score = state.scores[n]
    const badge = state.badges?.[n]?.[locale]
    return <div className="ct-seat" data-seat={n} data-current={state.turn === n && !finished}>
      <span className="ct-robot" aria-hidden="true" style={{ backgroundPositionX: n * 25 + '%' }} />
      <div className="ct-seat-copy"><strong>{seatName(n)}</strong>{badge && <span className="ct-badge">{badge}</span>}
        <small>{t('余 ' + count + ' 张', count + ' left')} · {game === 'guandan' ? t('等级 ', 'Lv. ') + rankName(score) : t(score + ' 分', score + ' pts')}</small>
      </div>
    </div>
  }
  const detail = engine.detail?.(state)
  const latest = history.at(-1)
  const showMessage = finished || !state.target || !latest?.cards.length || state.hands[latest.seat].length === 0
  return <div className="card-game" data-game={game} data-testid="card-table" data-round={state.round} data-turn={state.turn} data-phase={state.phase}>
    <section className="ct-felt" aria-label={t('牌桌', 'Card table')}>
      <div className="ct-meta"><strong>{t('第 ' + state.round + ' 局', 'Hand ' + state.round)} · {phases[state.phase][locale]}</strong>{detail && <span>{detail[locale]}</span>}</div>
      <div className="ct-rivals" data-players={state.hands.length}>
        {state.hands.length === 4 ? <>{seatBox(3)}{seatBox(2)}{seatBox(1)}</> : <>{seatBox(2)}{seatBox(1)}</>}
      </div>
      <div className="ct-center" role="status" aria-atomic="true">
        {Boolean(state.exposed?.length) && <div className="ct-public"><span>{game === 'doudizhu' ? t('底牌', 'Kitty') : t('贡还牌', 'Exchange')}</span>
          <OpenCards cards={state.exposed!} locale={locale} /></div>}
        {state.target ? <div className="ct-lead"><strong>{seatName(state.target.seat)} · {state.target.label[locale]}</strong>
          <OpenCards cards={state.target.cards} locale={locale} /></div>
          : null}
        {showMessage && <p className="ct-message" data-result={finished}>{state.message[locale]}</p>}
      </div>
      <div className="ct-near">{seatBox(0)}
        {finished ? <button type="button" className="ct-primary" data-action="next" onClick={nextHand}>{t('下一局', 'Next hand')}</button>
          : <button type="button" className="ct-auto" data-action="auto" aria-pressed={auto} onClick={() => {
            setAuto(!auto); select([]); setNotice(undefined)
          }}>{auto ? t('结束托管', 'Take control') : t('托管', 'Auto-play')}</button>}
      </div>
    </section>
    {!finished && <div className="ct-controls">
      <strong className="ct-turn">{mine ? t('轮到你了', 'Your turn') : auto && state.turn === 0 ? t('托管中', 'Auto-playing')
        : t(seatName(state.turn) + '行动中', seatName(state.turn) + ' to act')}</strong>
      {state.phase === 'play' && <>{variants.length ? variants.map(a =>
        <button key={a.id} className="ct-primary" data-interpretation={a.id} onClick={() => act(a.id)}>{a.label[locale]}</button>)
        : <button className="ct-primary" data-action="play" disabled={!mine || !selected.length} onClick={() => act('play')}>{t('出牌', 'Play')}</button>}
        <button data-action="pass" disabled={!mine || !state.target} onClick={() => act('pass')}>{passLabel[locale]}</button></>}
      {state.phase !== 'play' && engine.actions(state).map(a => <button className="ct-primary" key={a.id} data-action={a.id}
        disabled={!mine || (a.cardCount !== undefined && a.cardCount !== selected.length)} onClick={() => act(a.id)}>{a.label[locale]}</button>)}
      {state.phase !== 'bid' && <><button data-action="hint" disabled={!mine} onClick={showHint}>{t('提示', 'Hint')}</button>
        <button data-action="clear" disabled={!selected.length || auto} onClick={() => { select([]); setNotice(undefined) }}>{t('清除', 'Clear')}</button></>}
    </div>}
    {notice && <p className="ct-notice" role="status">{notice[locale]}</p>}
    {hand.length > 0 && <div className="ct-hand" role="group" aria-label={t('你的手牌', 'Your hand')}>{hand.map(c => {
      const mark = engine.cardMark?.(state, c)?.[locale]
      return <button type="button" key={c.id} className="ct-card" data-card-id={c.id} data-red={red(c)}
        aria-label={[cardName(c, locale), mark].filter(Boolean).join(' ')} aria-pressed={selected.includes(c.id)}
        disabled={!canSelect} onClick={() => {
          select(prev => prev.includes(c.id) ? prev.filter(id => id !== c.id) : state.phase === 'exchange' ? [c.id] : [...prev, c.id])
          setNotice(undefined)
        }}><b>{face(c, locale)}</b><span aria-hidden="true">{suits[c.suit]}</span>{mark && <small>{mark}</small>}</button>
    })}</div>}
    <details className="ct-details"><summary>{t('本桌规则', 'Table rules')}</summary><ul>{engine.rules.map(rule => <li key={rule.en}>{rule[locale]}</li>)}</ul></details>
    {history.length > 0 && <PlayHistory history={history} locale={locale} seatName={seatName} />}
  </div>
}
function PlayHistory({ history, locale, seatName }: { history: PlayRecord[]; locale: Locale; seatName: (n: number) => string }) {
  const [open, setOpen] = useState(false)
  return <details className="ct-details" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{locale === 'zh' ? '出牌记录' : 'Play history'} ({history.length})</summary>
    {open && <ol reversed>{history.slice().reverse().map((entry, i) => <li key={history.length - i}><b>{seatName(entry.seat)}</b> · {entry.label[locale]}
      {' '}{entry.cards.map(c => face(c, locale) + suits[c.suit]).join(' ')}</li>)}</ol>}
  </details>
}
export default function CardGames(props: Props) {
  if (props.game === 'doudizhu') return <CardTable {...props} engine={doudizhu} />
  if (props.game === 'guandan') return <CardTable {...props} engine={guandan} />
  return <CardTable {...props} engine={shuangkou} />
}
