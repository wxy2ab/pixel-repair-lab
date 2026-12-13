import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { playGameSound } from '../../challengeSound'
import { ContinueCampaign } from '../MiniGameScreen'
import doudizhu from './doudizhu'
import guandan from './guandan'
import shuangkou from './shuangkou'
import bigTwo from './bigTwo'
import tractor from './tractor'
import CardHand, { face, suits, type Group } from './CardHand'
import { readCardSession, saveCardSession } from './cardSession'
import { visibleLead } from './handLayout'
import { useTableMotion } from './tableMotion'
import CardReview, { OpenCards, type RecordedPlay } from './CardReview'
import { previewPlay, rankName, words, type CardEngine, type Lead, type TableState, type Words } from './table'
import './card-games.css'

type Game = 'doudizhu' | 'guandan' | 'shuangkou' | 'big-two' | 'tractor'
type Props = { game: Game; locale: Locale; level?: number; seed?: number; onComplete?: () => void }
const phases = { bid: words('叫分', 'Bidding'), exchange: words('进还贡', 'Tribute'), play: words('出牌', 'Playing'), finished: words('本局结算', 'Hand result') }
const passLabel = words('过牌', 'Pass')
const seats = [words('你', 'You'), words('右家', 'Right'), words('搭档', 'Partner'), words('左家', 'Left')]

const speedKey = 'pixel-repair-lab:cards:speed'
function readSpeed() {
  try {
    const speed = Number(localStorage.getItem(speedKey))
    if ([.5, 1, 2, 4].includes(speed)) return speed
  } catch { /* Optional preference. */ }
  return 1
}

function CardTable<S extends TableState>({ game, locale, engine, level, seed, onComplete }: Props & { engine: CardEngine<S> }) {
  const deal = (previous?: S) => level ? engine.stage(level, seed ?? level) : engine.start(previous)
  const [saved] = useState(() => readCardSession<S>(game, level, seed))
  const [state, setState] = useState<S>(() => saved?.state ?? deal())
  const current = useRef(state)
  const initial = useRef(saved?.initial ?? state)
  const [selected, select] = useState<number[]>(saved?.selected ?? [])
  const [groups, setGroups] = useState<Group[]>(saved?.groups ?? [])
  const [notice, setNotice] = useState<Words>()
  const [history, setHistory] = useState<RecordedPlay<S>[]>(saved?.history ?? [])
  const [review, setReview] = useState<number>()
  const [speed, setSpeed] = useState(readSpeed)
  const [dealNumber, setDealNumber] = useState(saved ? 0 : 1)
  const { table, capturePlay } = useTableMotion(state, speed, review !== undefined, dealNumber)
  const [auto, setAuto] = useState(false)
  const [returning, setReturning] = useState(Boolean(saved && saved.state.phase !== 'finished'))
  useLayoutEffect(() => {
    saveCardSession(game, level, seed, { initial: initial.current, state, history, selected, groups })
  }, [game, level, seed, state, history, selected, groups])
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const seatName = (n: number) => game === 'big-two' && n === 2 ? t('对座', 'Across') : seats[game === 'doudizhu' && n === 2 ? 3 : n][locale]
  const finished = state.phase === 'finished'
  const mine = state.turn === 0 && !auto && !finished
  const variants = mine && selected.length ? engine.moves?.(state, selected) ?? [] : []
  const hand = state.hands[0]
  const targetCards = useMemo(() => visibleLead(game, state), [game, state])
  const assessment = variants.length ? { valid: true,
    label: words('有 ' + variants.length + ' 种出法，选一种打出', 'Choose 1 of ' + variants.length + ' plays') }
    : mine ? previewPlay(engine, state, selected) : undefined
  const canFollow = mine && state.phase === 'play' && state.target
    ? (ids: number[]) => previewPlay(engine, state, ids)?.valid === true : undefined
  const guide = !finished ? engine.handGuide?.(state, hand.filter(c => selected.includes(c.id))) : undefined
  const opening = useMemo(() => {
    if (!mine || state.phase !== 'play' || history.length || state.target || state.lastTrick?.length) return
    const ids = engine.hint(state)
    const play = previewPlay(engine, state, ids)
    if (play?.valid) return { ids, label: play.label, cards: hand.filter(card => ids.includes(card.id)).sort((a, b) => a.rank - b.rank) }
  }, [engine, hand, history.length, mine, state])
  const ranks = game === 'guandan' || game === 'tractor'
  const delta = state.scores[0] - initial.current.scores[0]
  const draw = game === 'shuangkou' && delta === 0

  const advance = useCallback((before: S, next: S) => {
    if (before !== current.current || before === next) return
    current.current = next
    setReturning(false)
    if (before.phase === 'play') {
      const seat = before.turn, remaining = new Set(next.hands[seat].map(c => c.id))
      const cards = before.hands[seat].filter(c => !remaining.has(c.id)).sort((a, b) => a.rank - b.rank)
      if (cards.length) capturePlay(next, seat, cards)
      const trickPlay = [...(next.trick?.length ? next.trick : next.lastTrick ?? [])].reverse().find(play => play.seat === seat)
      const label = cards.length ? (trickPlay?.label ?? (next.target?.seat === seat ? next.target.label : words('出牌', 'Play'))) : passLabel
      setHistory(log => [...log, { seat, cards, label, before }])
    } else if (game === 'doudizhu' && before.phase === 'bid' && next.phase === 'bid' && before.hands !== next.hands) {
      // When everyone passes, the new deal replaces the abandoned one.
      initial.current = next
      setGroups([])
    }
    if (before.turn === 0 || before.phase === 'bid') select([])
    else if (before.hands[0] !== next.hands[0]) select(ids => ids.filter(id => next.hands[0].some(c => c.id === id)))
    if (before.hands[0] !== next.hands[0]) {
      const present = new Set(next.hands[0].map(c => c.id))
      setGroups(old => old.map(g => ({ ...g, ids: g.ids.filter(id => present.has(id)) })).filter(g => g.ids.length >= 2))
    }
    setNotice(undefined)
    setState(next)
    if (next.phase === 'finished') {
      const tie = game === 'shuangkou' && next.scores[0] === initial.current.scores[0]
      const victory = engine.won(next)
      playGameSound(victory ? 'win' : tie ? 'activate' : 'lose')
      if (victory) onComplete?.()
    } else if (before.hands[before.turn].length > next.hands[before.turn].length) playGameSound('action')
  }, [game, engine, onComplete, capturePlay])
  useEffect(() => {
    if (finished || returning || review !== undefined || (state.turn === 0 && !auto)) return
    let timer: number
    const schedule = () => {
      window.clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(() => {
        if (current.current === state) advance(state, engine.bot(state))
      }, 720 / speed)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [advance, auto, engine, finished, returning, review, speed, state])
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
  function resetTo(next: S, log: RecordedPlay<S>[] = []) {
    current.current = next
    setReturning(false); setGroups([])
    setAuto(false); select([]); setNotice(undefined); setReview(undefined); setHistory(log); setState(next)
  }
  function dealHand(next: S) {
    initial.current = next
    setDealNumber(n => n + 1)
    resetTo(initial.current)
  }
  function nextHand() {
    if (finished && current.current === state) dealHand(deal(state))
  }
  function seatBox(n: number) {
    const count = state.hands[n].length, score = state.scores[n]
    const badge = state.badges?.[n]?.[locale]
    const full = history[0]?.before.hands[n].length ?? count
    return <div className="ct-seat" data-seat={n} data-current={state.turn === n && !finished} data-low={count > 0 && count <= 2 && !finished}>
      <span className="ct-robot" aria-hidden="true" style={{ backgroundPositionX: n * 25 + '%' }} />
      <div className="ct-seat-copy"><strong>{seatName(n)}</strong>{badge && <span className="ct-badge">{badge}</span>}
        <small>{count ? t('余 ' + count + ' 张', count + ' left') : t('已出完', 'Out')} · {ranks ? t('等级 ', 'Lv. ') + rankName(score) : t(score + ' 分', score + ' pts')}</small>
        <span className="ct-remaining" aria-hidden="true"><span style={{ width: (full ? count / full * 100 : 0) + '%' }} /></span>
      </div>
    </div>
  }
  const detail = engine.detail?.(state)
  const latest = history.at(-1)
  const showMessage = finished || !state.target || !latest?.cards.length || state.hands[latest.seat].length === 0
  const phaseName = game === 'tractor' && state.phase === 'bid' ? t('亮主', 'Declare trumps')
    : game === 'tractor' && state.phase === 'exchange' ? t('扣底', 'Bury the kitty') : phases[state.phase][locale]
  const displayedTrick = state.trick?.length ? state.trick : state.lastTrick
  const wins = finished && engine.won(state)
  const myTurns = history.filter(entry => entry.seat === 0)
  const passes = myTurns.filter(entry => entry.cards.length === 0).length
  return <div ref={table} className="card-game" data-game={game} data-testid="card-table" data-round={state.round} data-turn={state.turn} data-phase={state.phase}>
    <section className="ct-felt" aria-label={t('牌桌', 'Card table')}>
      <div className="ct-board">
        <div className="ct-meta"><strong>{t('第 ' + state.round + ' 局', 'Hand ' + state.round)} · {phaseName}</strong>{detail && <span>{detail[locale]}</span>}</div>
        {!finished && <div className="ct-goal"><Icon name="challenge" />{engine.goal(state)[locale]}</div>}
        <div className="ct-rivals" data-players={state.hands.length}>
          {state.hands.length === 4 ? <>{seatBox(3)}{seatBox(2)}{seatBox(1)}</> : <>{seatBox(2)}{seatBox(1)}</>}
        </div>
        <div className="ct-center" role="status" aria-atomic="true">
          {Boolean(state.exposed?.length) && <div className="ct-public"><span>{game === 'tractor' && !finished ? t('亮主牌', 'Trump declaration') :
            game === 'doudizhu' || game === 'tractor' ? t('底牌', 'Kitty') : t('贡还牌', 'Exchange')}</span>
            <OpenCards cards={state.exposed!} locale={locale} /></div>}
          {displayedTrick?.length ? <section className="ct-trick"><strong>{state.trick?.length ? t('本墩', 'Current trick') : t('上一墩', 'Last trick')}</strong>
            <div>{displayedTrick.map(play => <div key={play.seat}><b>{seatName(play.seat)}</b> · {play.label[locale]}<OpenCards cards={play.cards} locale={locale} /></div>)}</div>
          </section> : state.target ? <div className="ct-lead" key={state.target.cards[0].id}><strong>{seatName(state.target.seat)} · {state.target.label[locale]}</strong>
            <OpenCards cards={targetCards} locale={locale} /></div>
            : null}
          {finished && <div className="ct-outcome" data-outcome={wins ? 'win' : draw ? 'draw' : 'loss'}>
            <strong>{wins ? t('本局胜利', 'You won') : draw ? t('本局平局', 'Draw') : t('本局惜败', 'You lost')}</strong>
            <span>{ranks ? rankName(initial.current.scores[0]) + ' → ' + rankName(state.scores[0])
              : (delta > 0 ? '+' : '') + delta + t(' 分', ' pts')}</span>
          </div>}
          {opening ? <button type="button" className="ct-opening" data-action="opening" onClick={() => { select(opening.ids); setNotice(undefined) }}>
            <span><span className="ct-opening-label">{t('试试这手', 'Try this lead')} · </span>{opening.label[locale]}</span>
            <OpenCards cards={opening.cards} locale={locale} /><Icon name="touch" />
          </button> : showMessage && <p className="ct-message" data-result={finished}>{state.target && !finished && latest && !latest.cards.length
            ? t(seatName(latest.seat) + '过牌。', seatName(latest.seat) + ' passed.') : state.message[locale]}</p>}
          {finished && <span className="ct-summary">{t('你出牌 ' + (myTurns.length - passes) + ' 次', 'Your plays · ' + (myTurns.length - passes))}
            {game !== 'tractor' && t(' · 过牌 ' + passes + ' 次', ' · Passes ' + passes)}</span>}
        </div>
      </div>
      <div className="ct-near">{seatBox(0)}
        {returning && !mine && <button className="ct-primary" data-action="continue-deal" onClick={() => setReturning(false)}>
          {t('继续对局', 'Resume deal')}
        </button>}
        <button type="button" className="ct-auto ct-pause" data-action="review" onClick={() => setReview(history.length - 1)}>
          {finished || (returning && !mine) ? t('复盘', 'Review') : t('暂停', 'Pause')}{!finished && speed !== 1 && ' · ' + speed + '×'}
        </button>
        {finished ? <button type="button" className="ct-primary" data-action="next" onClick={nextHand}>{level ? t('重玩本关', 'Replay level') : t('下一局', 'Next hand')}</button>
          : <button type="button" className="ct-auto" data-action="auto" aria-pressed={auto} onClick={() => {
            setReturning(false); setAuto(!auto); select([]); setNotice(undefined)
          }}>{auto ? t('结束托管', 'Take control') : t('托管', 'Auto-play')}</button>}
      </div>
    </section>
    {wins && <ContinueCampaign />}
    {!finished && <div className="ct-controls">
      {state.target && <div className="ct-to-beat">
        <strong>{seatName(state.target.seat)} · {state.target.label[locale]}</strong>
        <span>{targetCards.map(c => (game === 'big-two' || game === 'tractor' ? suits[c.suit] : '') + face(c, locale)).join(' ')}</span>
      </div>}
      <div className="ct-turn-label">
        {guide?.badge && <strong className="ct-contract" data-red={guide.red}>{guide.badge[locale]}</strong>}
        <strong className="ct-turn">{returning ? (mine ? t('已续局，轮到你', 'Resumed · Your turn') : t('对局已暂停', 'Deal paused'))
          : mine ? t('轮到你了', 'Your turn') : auto && state.turn === 0 ? t('托管中', 'Auto-playing')
          : t(seatName(state.turn) + '行动中', seatName(state.turn) + ' to act')}</strong>
      </div>
      {state.phase === 'play' && <>{variants.length ? variants.map(a =>
        <button key={a.id} className="ct-primary" data-interpretation={a.id} onClick={() => act(a.id)}>{t('出', 'Play ')}{a.label[locale]}</button>)
        : <button className="ct-primary" data-action="play" data-invalid={assessment?.valid === false} disabled={!mine || !selected.length} onClick={() => act('play')}>{t('出牌', 'Play')}</button>}
        {game !== 'tractor' && <button data-action="pass" disabled={!mine || !state.target} onClick={() => act('pass')}>{passLabel[locale]}</button>}</>}
      {state.phase !== 'play' && engine.actions(state).map(a => <button className="ct-primary" key={a.id} data-action={a.id}
        disabled={!mine || (a.cardCount !== undefined && a.cardCount !== selected.length)} onClick={() => act(a.id)}>{a.label[locale]}</button>)}
      {state.phase !== 'bid' && <><button data-action="hint" disabled={!mine} onClick={showHint}>{t('提示', 'Hint')}</button>
        <button data-action="clear" disabled={!selected.length || auto} onClick={() => { select([]); setNotice(undefined) }}>{t('清除', 'Clear')}</button></>}
      {guide?.message && <span className="ct-guide">{guide.message[locale]}</span>}
    </div>}
    {notice && <p className="ct-notice" role="status">{notice[locale]}</p>}
    {hand.length > 0 && <CardHand key={state.round + '-' + finished} game={game} state={state} guide={guide} locale={locale} selected={selected}
      assessment={assessment} disabled={auto || finished} groups={groups} setGroups={setGroups} canFollow={canFollow}
      required={state.phase === 'exchange' ? engine.actions(state)[0]?.cardCount : state.trick?.[0]?.cards.length}
      mark={card => engine.cardMark?.(state, card)}
      trump={engine.trump ? card => engine.trump!(state, card) : undefined}
      onSelect={ids => { select(ids); setNotice(undefined) }} />}
    <details className="ct-details"><summary>{t('本桌规则', 'Table rules')}</summary><ul>{engine.rules.map(rule => <li key={rule.en}>{rule[locale]}</li>)}</ul></details>
    {history.length > 0 && <PlayHistory history={history} locale={locale} seatName={seatName} onReview={setReview} />}
    {review !== undefined && <CardReview history={history} locale={locale} initialIndex={review} finished={finished} seatName={seatName}
      speed={speed} onSpeed={value => {
        setSpeed(value)
        try { localStorage.setItem(speedKey, String(value)) } catch { /* Use this speed for this table. */ }
      }}
      onClose={() => { setReturning(false); setReview(undefined) }} onRestart={() => dealHand(initial.current)}
      onShuffle={!level ? () => dealHand(deal()) : undefined}
      onRetry={level ? index => resetTo(history[index].before, history.slice(0, index)) : undefined} />}
  </div>
}
function PlayHistory({ history, locale, seatName, onReview }: {
  history: Lead[]; locale: Locale; seatName: (n: number) => string; onReview: (index: number) => void
}) {
  const [open, setOpen] = useState(false)
  return <details className="ct-details" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{locale === 'zh' ? '出牌记录' : 'Play history'} ({history.length})</summary>
    {open && <ol reversed>{history.slice().reverse().map((entry, i) => <li key={history.length - i}>
      <button type="button" onClick={() => onReview(history.length - i - 1)}><Icon name="preview" />
        <b>{seatName(entry.seat)}</b> · {entry.label[locale]} {' '}{entry.cards.map(c => face(c, locale) + suits[c.suit]).join(' ')}
      </button></li>)}</ol>}
  </details>
}
export default function CardGames(props: Props) {
  if (props.game === 'doudizhu') return <CardTable {...props} engine={doudizhu} />
  if (props.game === 'guandan') return <CardTable {...props} engine={guandan} />
  if (props.game === 'big-two') return <CardTable {...props} engine={bigTwo} />
  if (props.game === 'tractor') return <CardTable {...props} engine={tractor} />
  return <CardTable {...props} engine={shuangkou} />
}
