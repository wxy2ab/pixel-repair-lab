import { useEffect, useRef } from 'react'
import type { Locale } from '../../../shared/types'
import { bid, bidLevel, canCall, dealBridge, DOUBLE, face, legalCards, partner, PASS, points, REDOUBLE, result,
  SOUTH, suit, suits, vulnerable, winningPlay, type BridgeState, type Contract } from './bridge'

export const text = (locale: Locale) => (zh: string, en: string) => locale === 'zh' ? zh : en
export const seatName = (locale: Locale, seat: number) => (locale === 'zh' ? ['北', '东', '南', '西'] : ['North', 'East', 'South', 'West'])[seat]
export const cardLabel = (card: number) => suits[suit(card)] + face(card)
export const contractLabel = (c: Contract) => c.level + suits[c.strain] + (c.multiplier === 1 ? '' : c.multiplier === 2 ? ' X' : ' XX')
export const callLabel = (locale: Locale, call: number) => call === PASS ? text(locale)('不叫', 'Pass') :
  call === DOUBLE ? text(locale)('加倍', 'Double') : call === REDOUBLE ? text(locale)('再加倍', 'Redouble') : bidLevel(call) + suits[call % 5]
export const signed = (n: number) => n > 0 ? '+' + n : String(n)
type View = { state: BridgeState; locale: Locale }
type Choice = { selected?: number; choose?: (action: number) => void }

export function Auction({ state, locale, review }: View & { review?: boolean }) {
  const t = text(locale)
  const ref = useRef<HTMLDivElement>(null)
  const live = !review && state.phase === 'auction'
  useEffect(() => {
    if (live && ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [live, state.calls.length])
  return <div className="bridge-auction">
    <div className="bridge-auction-seats">{[0, 1, 2, 3].map(s => <strong key={s} data-us={s % 2 === 0}
      data-turn={live && state.turn === s}>{seatName(locale, s)}{s === SOUTH && t(' · 你', ' · You')}
      <small>{state.dealer === s ? t('发牌', 'Dealer') : s === 0 ? t('搭档', 'Partner') : ''}</small>
    </strong>)}</div>
    <div className="bridge-auction-calls" ref={ref}>
      {Array.from({ length: state.dealer + state.calls.length + Number(live) }, (_, i) => {
        const b = state.calls[i - state.dealer]
        return <span key={i} data-call={b} data-strain={b >= 0 ? b % 5 : undefined}>
          {i < state.dealer ? '—' : b === undefined ? <i>•••</i> : b === DOUBLE ? 'X' : b === REDOUBLE ? 'XX' : callLabel(locale, b)}
        </span>
      })}
    </div>
  </div>
}

export function BiddingBox({ locale, state, selected, choose, step, setStep }: View & Choice & { step: number; setStep: (n: number) => void }) {
  const t = text(locale)
  return <div className="bridge-box">
    <div className="bridge-steps" role="group" aria-label={t('阶数', 'Level')}>
      {[1, 2, 3, 4, 5, 6, 7].map(n => <button key={n} type="button" aria-pressed={n === step}
        disabled={!choose || !canCall(state, bid(n, 4))} onClick={() => setStep(n)}>{n}</button>)}
    </div>
    <div className="bridge-strains">{suits.map((symbol, i) => {
      const b = bid(step, i)
      return <button key={i} className="bridge-bid" data-call={b} data-strain={i} type="button" disabled={!choose || !canCall(state, b)}
        aria-pressed={selected === b} onClick={() => choose?.(b)}>{step}{symbol}</button>
    })}</div>
    <div className="bridge-special">{[PASS, DOUBLE, REDOUBLE].map(b =>
      <button className="bridge-bid" data-call={b} key={b} type="button" disabled={!choose || !canCall(state, b)}
        aria-pressed={selected === b} onClick={() => choose?.(b)}>{callLabel(locale, b)}</button>)}</div>
  </div>
}

function Face({ card }: { card: number }) {
  return <><b>{face(card)}</b><span>{suits[suit(card)]}</span></>
}

export function Hand({ state, locale, seat, selected, choose }: View & Choice & { seat: number }) {
  const t = text(locale), cards = state.hands[seat]
  const active = state.turn === seat && state.phase === 'play'
  const legal = active && choose ? legalCards(state) : []
  const c = state.phase === 'play' ? state.contract : undefined
  const role = !c ? t('你的手牌', 'Your hand') : seat === c.declarer ? t('庄家', 'Declarer') :
    seat === partner(c.declarer) ? t('明手', 'Dummy') : t('防守', 'Defender')
  return <section className="bridge-hand" data-active={active} data-seat={seat}>
    <header><strong>{seatName(locale, seat)} · {role}</strong>
      {c ? <span>{active ? t('正在出牌', 'To play') : cards.length + t(' 张', ' left')}</span>
        : <span>{t('大牌点 ', '')}{points(cards)}{t(' 点', ' HCP')}</span>}</header>
    <div className="bridge-cards">
      {cards.map(card => legal.includes(card)
        ? <button key={card} type="button" className="bridge-playing-card" data-card={card} data-strain={suit(card)}
          aria-label={cardLabel(card)} aria-pressed={selected === card} onClick={() => choose?.(card)}><Face card={card} /></button>
        : <span key={card} className="bridge-playing-card" data-card={card} data-strain={suit(card)} data-muted={active && !!choose}
          aria-label={cardLabel(card)}><Face card={card} /></span>)}
    </div>
  </section>
}

export function TrickTable({ state, locale }: View) {
  const t = text(locale), c = state.contract!
  const last = state.trick.length === 0 ? state.history.at(-1) : undefined
  const cards = state.trick
  const winner = cards.length ? winningPlay(cards, c.strain).seat : undefined
  const dummy = partner(c.declarer)
  return <>
    {!cards.length && !last && <div className="bridge-covered">
      <span>{seatName(locale, dummy)} · {t('首攻后摊开明手', 'Dummy appears after the opening lead')}</span>
      <div aria-hidden="true">{Array.from({ length: 13 }, (_, i) => <i key={i} />)}</div>
    </div>}
    <div className="bridge-trick">
      <div className="bridge-compass" aria-hidden="true">✦</div>
      {[0, 1, 2, 3].map(s => {
        const play = cards.find(p => p.seat === s)
        const hidden = s !== SOUTH && s !== (dummy === SOUTH ? 0 : dummy)
        return <div className="bridge-position" key={s} data-position={s} data-winning={s === winner}>
          <span>{hidden && <i className="bridge-pocket" aria-hidden="true" />}
            {seatName(locale, s)}{s === c.declarer ? t(' · 庄', ' · D') : s === dummy ? t(' · 明', ' · DM') : ''}</span>
          {play ? <div className="bridge-playing-card" key={play.card} data-strain={suit(play.card)}><Face card={play.card} /></div>
            : <div className="bridge-slot" data-turn={s === state.turn}>{s === state.turn ? '•••' : ''}</div>}
        </div>
      })}
    </div>
    <div className="bridge-last">{last ? <>{seatName(locale, last.winner)}{t('家赢得上一墩', ' won') + ' · '}
      {last.plays.map(p => <span key={p.seat} data-win={p.seat === last.winner}>{cardLabel(p.card)} </span>)}</> :
      cards.length ? seatName(locale, cards[0].seat) + t('家引牌 ', ' led ') + cardLabel(cards[0].card) + ' · ' +
        seatName(locale, winner!) + t('家暂时领先', ' leads') : t('等待首攻', 'Opening lead')}</div>
  </>
}

export function Summary({ state, locale, carried, free }: View & { carried: number; free: boolean }) {
  const t = text(locale), score = result(state), c = state.contract
  if (!score || !c) return <div className="bridge-result" role="status"><h2>{t('四家不叫', 'Passed out')}</h2>
    <p>{t('本副计零分，重试叫牌或开始下一副。', 'No score on this board. Try a different bid or deal again.')}</p></div>
  const made = score.delta >= 0
  const breakdown: [string, number][] = [
    [t('定约分', 'Contract'), score.contract], [t('超墩', 'Overtricks'), score.over],
    [score.bonus === 50 ? t('部分定约', 'Partscore') : t('成局奖', 'Game'), score.bonus],
    [t('满贯奖', 'Slam'), score.slam], [t('加倍奖', 'Double bonus'), score.insult], [t('宕墩罚分', 'Penalty'), -score.penalty],
  ]
  return <div className="bridge-result" role="status" data-won={score.nsScore > 0}>
    <span>{seatName(locale, c.declarer)} · {contractLabel(c)} · {vulnerable(state.board, c.declarer) ? t('有局', 'Vulnerable') : t('无局', 'Non-vulnerable')}</span>
    <h2>{score.nsScore > 0 ? (made ? t('完成定约', 'Contract made') : t('防守成功', 'Contract defeated'))
      : made ? t('对方完成定约', 'Opponents made it') : t('定约未完成', 'Contract defeated')}</h2>
    <strong>{signed(score.nsScore)}</strong>
    <p>{t('南北得分', 'North–South score') + ' · ' + (score.delta === 0 ? t('刚好完成', 'Made exactly') :
      (made ? t('超 ', 'Over ') : t('宕 ', 'Down ')) + Math.abs(score.delta) + t(' 墩', ''))}</p>
    <div className="bridge-breakdown">{breakdown.filter(([, n]) => n !== 0).map(([label, n]) =>
      <span key={label}>{label}<b>{signed(c.declarer % 2 ? -n : n)}</b></span>)}</div>
    {free && <p>{t('南北累计 ', 'N/S running total ')}{signed(carried + score.nsScore)}</p>}
  </div>
}

export function RecordBook({ state, locale }: View) {
  const t = text(locale)
  const original = state.phase === 'finished' ? dealBridge(state.seed, state.board) : undefined
  return <div className="bridge-book">
    <h3>{t('叫牌过程', 'Auction')}</h3>
    <Auction state={state} locale={locale} review />
    {state.history.length > 0 && <>
      <h3>{t('每墩按出牌顺序排列，金色为赢家', 'In play order, winners in gold')}</h3>
      {state.history.map((trick, i) => <div className="bridge-log-row" key={i}>
        <b>{i + 1}</b>{trick.plays.map(({ seat, card }) => <span key={card} data-win={seat === trick.winner}>
          <small>{seatName(locale, seat)}</small> {cardLabel(card)}</span>)}
      </div>)}
    </>}
    {original && <><h3>{t('起手牌', 'Original hands')}</h3>
      {original.hands.map((hand, seat) => <p key={seat}><b>{seatName(locale, seat)} · {points(hand)} {t('点', 'HCP')}</b>
        {[3, 2, 1, 0].map(s => <span data-strain={s} key={s}>{suits[s]}{hand.filter(c => suit(c) === s).map(face).join(' ') || '—'}</span>)}
      </p>)}</>}
  </div>
}
