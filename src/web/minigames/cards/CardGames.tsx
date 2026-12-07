import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import doudizhu from './doudizhu'
import guandan from './guandan'
import shuangkou from './shuangkou'
import bigTwo from './bigTwo'
import tractor from './tractor'
import CardHand, { cardName, face, red, suits } from './CardHand'
import { rankName, words, type Card, type CardEngine, type TableState, type Words } from './table'
import './card-games.css'

type Game = 'doudizhu' | 'guandan' | 'shuangkou' | 'big-two' | 'tractor'
type Props = { game: Game; locale: Locale; level?: number; seed?: number; onComplete?: () => void }
type PlayRecord = { seat: number; cards: Card[]; label: Words }
const phases = { bid: words('叫分', 'Bidding'), exchange: words('进还贡', 'Tribute'), play: words('出牌', 'Playing'), finished: words('本局结算', 'Hand result') }
const passLabel = words('过牌', 'Pass')
const seats = [words('你', 'You'), words('右家', 'Right'), words('搭档', 'Partner'), words('左家', 'Left')]

function OpenCards({ cards, locale }: { cards: Card[]; locale: Locale }) {
  return <span className="ct-open-cards">{cards.map((c, index) => <span className="ct-open-card" key={c.id + '-' + index}
    data-red={red(c)} aria-label={cardName(c, locale)}>{face(c, locale)}<small aria-hidden="true">{suits[c.suit]}</small></span>)}</span>
}

function CardTable<S extends TableState>({ game, locale, engine, level, seed, onComplete }: Props & { engine: CardEngine<S> }) {
  const deal = (previous?: S) => level ? engine.stage(level, seed ?? level) : engine.start(previous)
  const [state, setState] = useState<S>(() => deal())
  const current = useRef(state)
  const [selected, select] = useState<number[]>([])
  const [notice, setNotice] = useState<Words>()
  const [history, setHistory] = useState<PlayRecord[]>([])
  const [auto, setAuto] = useState(false)
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const seatName = (n: number) => game === 'big-two' && n === 2 ? t('对座', 'Across') : seats[game === 'doudizhu' && n === 2 ? 3 : n][locale]
  const finished = state.phase === 'finished'
  const mine = state.turn === 0 && !auto && !finished
  const variants = mine && selected.length ? engine.moves?.(state, selected) ?? [] : []
  const hand = state.hands[0]

  const advance = useCallback((before: S, next: S) => {
    if (before !== current.current || before === next) return
    current.current = next
    if (before.phase === 'play') {
      const seat = before.turn, remaining = new Set(next.hands[seat].map(c => c.id))
      const cards = before.hands[seat].filter(c => !remaining.has(c.id)).sort((a, b) => a.rank - b.rank)
      const trickPlay = [...(next.trick?.length ? next.trick : next.lastTrick ?? [])].reverse().find(play => play.seat === seat)
      const label = cards.length ? (trickPlay?.label ?? (next.target?.seat === seat ? next.target.label : words('出牌', 'Play'))) : passLabel
      setHistory(log => [...log, { seat, cards, label }])
    }
    if (before.turn === 0 || before.phase === 'bid') select([])
    else if (before.hands[0] !== next.hands[0]) select(ids => ids.filter(id => next.hands[0].some(c => c.id === id)))
    setNotice(undefined)
    setState(next)
    if (level && engine.won(next)) onComplete?.()
  }, [level, engine, onComplete])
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
    else setNotice(game === 'tractor' ? words('所选牌不符合本轮要求。点「提示」可选一组合法牌。', 'This selection does not meet the current requirement. Use Hint for a legal selection.')
      : state.phase === 'exchange' ? words('这张牌不能用于本次进还贡。点「提示」可选一张。', 'This card cannot be exchanged. Use Hint to select an eligible card.')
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
    const next = deal(state)
    current.current = next
    setAuto(false); select([]); setNotice(undefined); setHistory([]); setState(next)
  }
  function seatBox(n: number) {
    const count = state.hands[n].length, score = state.scores[n]
    const badge = state.badges?.[n]?.[locale]
    return <div className="ct-seat" data-seat={n} data-current={state.turn === n && !finished}>
      <span className="ct-robot" aria-hidden="true" style={{ backgroundPositionX: n * 25 + '%' }} />
      <div className="ct-seat-copy"><strong>{seatName(n)}</strong>{badge && <span className="ct-badge">{badge}</span>}
        <small>{t('余 ' + count + ' 张', count + ' left')} · {game === 'guandan' || game === 'tractor' ? t('等级 ', 'Lv. ') + rankName(score) : t(score + ' 分', score + ' pts')}</small>
      </div>
    </div>
  }
  const detail = engine.detail?.(state)
  const latest = history.at(-1)
  const showMessage = finished || !state.target || !latest?.cards.length || state.hands[latest.seat].length === 0
  const phaseName = game === 'tractor' && state.phase === 'bid' ? t('亮主', 'Declare trumps')
    : game === 'tractor' && state.phase === 'exchange' ? t('扣底', 'Bury the kitty') : phases[state.phase][locale]
  const displayedTrick = state.trick?.length ? state.trick : state.lastTrick
  return <div className="card-game" data-game={game} data-testid="card-table" data-round={state.round} data-turn={state.turn} data-phase={state.phase}>
    <section className="ct-felt" aria-label={t('牌桌', 'Card table')}>
      <div className="ct-meta"><strong>{t('第 ' + state.round + ' 局', 'Hand ' + state.round)} · {phaseName}</strong>{detail && <span>{detail[locale]}</span>}</div>
      <div className="ct-rivals" data-players={state.hands.length}>
        {state.hands.length === 4 ? <>{seatBox(3)}{seatBox(2)}{seatBox(1)}</> : <>{seatBox(2)}{seatBox(1)}</>}
      </div>
      <div className="ct-center" role="status" aria-atomic="true">
        {Boolean(state.exposed?.length) && <div className="ct-public"><span>{game === 'tractor' && !finished ? t('亮主牌', 'Trump declaration') :
          game === 'doudizhu' || game === 'tractor' ? t('底牌', 'Kitty') : t('贡还牌', 'Exchange')}</span>
          <OpenCards cards={state.exposed!} locale={locale} /></div>}
        {displayedTrick?.length ? <section className="ct-trick"><strong>{state.trick?.length ? t('本墩', 'Current trick') : t('上一墩', 'Last trick')}</strong>
          <div>{displayedTrick.map(play => <div key={play.seat}><b>{seatName(play.seat)}</b> · {play.label[locale]}<OpenCards cards={play.cards} locale={locale} /></div>)}</div>
        </section> : state.target ? <div className="ct-lead"><strong>{seatName(state.target.seat)} · {state.target.label[locale]}</strong>
          <OpenCards cards={state.target.cards} locale={locale} /></div>
          : null}
        {showMessage && <p className="ct-message" data-result={finished}>{state.message[locale]}</p>}
      </div>
      <div className="ct-near">{seatBox(0)}
        {finished ? <button type="button" className="ct-primary" data-action="next" onClick={nextHand}>{level ? t('重玩本关', 'Replay level') : t('下一局', 'Next hand')}</button>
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
        {game !== 'tractor' && <button data-action="pass" disabled={!mine || !state.target} onClick={() => act('pass')}>{passLabel[locale]}</button>}</>}
      {state.phase !== 'play' && engine.actions(state).map(a => <button className="ct-primary" key={a.id} data-action={a.id}
        disabled={!mine || (a.cardCount !== undefined && a.cardCount !== selected.length)} onClick={() => act(a.id)}>{a.label[locale]}</button>)}
      {state.phase !== 'bid' && <><button data-action="hint" disabled={!mine} onClick={showHint}>{t('提示', 'Hint')}</button>
        <button data-action="clear" disabled={!selected.length || auto} onClick={() => { select([]); setNotice(undefined) }}>{t('清除', 'Clear')}</button></>}
    </div>}
    {notice && <p className="ct-notice" role="status">{notice[locale]}</p>}
    {hand.length > 0 && <CardHand key={state.round + '-' + finished} cards={hand} locale={locale} selected={selected}
      disabled={auto || finished} required={state.phase === 'exchange' ? engine.actions(state)[0]?.cardCount : undefined}
      order={card => engine.cardOrder?.(state, card) ?? card.rank} mark={card => engine.cardMark?.(state, card)}
      trump={engine.trump ? card => engine.trump!(state, card) : undefined}
      onSelect={ids => { select(ids); setNotice(undefined) }} />}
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
  if (props.game === 'big-two') return <CardTable {...props} engine={bigTwo} />
  if (props.game === 'tractor') return <CardTable {...props} engine={tractor} />
  return <CardTable {...props} engine={shuangkou} />
}
