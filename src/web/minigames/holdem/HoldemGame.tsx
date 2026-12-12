import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound } from '../../challengeSound'
import { evaluate, face, handName, rank, suit, suits } from './hands'
import { bot } from './opponent'
import { readSession, saveSession } from './session'
import { useHoldemFlights } from './useHoldemFlights'
import {
  alive, choices, deal, nextHand, opening, play, profit, totalPot, won,
  type Entry, type Move, type Table,
} from './table'
import './holdem.css'

type Props = { locale: Locale; level?: number; seed?: number; onComplete?: () => void; nextHref?: string }
const newSeed = () => 1 + Math.floor(Math.random() * 4294967295)
const signed = (n: number) => n > 0 ? '+' + n : String(n)

function Card({ card, best }: { card?: number; best?: boolean }) {
  if (card === undefined) return <span aria-hidden="true" className="he-card he-back" />
  return <span className="he-card" data-card={card} data-red={suit(card) % 2 === 1 || undefined} data-best={best || undefined}>
    <b>{face(rank(card))}</b><span>{suits[suit(card)]}</span>
  </span>
}

function Betting({ table, zh, myTurn, act }: { table: Table; zh: boolean; myTurn: boolean; act: (m: Move) => void }) {
  const [draft, setDraft] = useState<string>()
  const allowed = choices(table)!
  const { call, min, max, raise } = allowed
  const t = (a: string, b: string) => zh ? a : b
  const hero = table.players[0]
  const amount = Number(draft ?? min)
  const valid = amount >= min && amount <= max && Number.isInteger(amount)
  const clamp = (n: number) => Math.max(min, Math.min(max, n))
  const pot = totalPot(table) + call
  const caption = table.bet ? t('加到', 'Raise to') : t('下注', 'Bet')
  const callLabel = !call ? t('过牌', 'Check') : call === hero.chips ? t('全下跟注', 'Call all-in') : t('跟注', 'Call')
  return <>
    <div className="he-actions">
      <button type="button" data-action="fold" disabled={!myTurn || !call} onClick={() => act({ type: 'fold' })}>{t('弃牌', 'Fold')}</button>
      <button type="button" data-action="call" disabled={!myTurn} onClick={() => act({ type: 'call' })}>
        {myTurn ? callLabel : t('跟注', 'Call')}{myTurn && call > 0 && <b>{call}</b>}</button>
      <button type="button" data-action="raise" disabled={!myTurn || !raise || !valid}
        onClick={() => act({ type: 'raise', to: amount })}>
        {myTurn && raise && amount === max ? t('确认全下', 'Go all-in') : caption}
        {myTurn && raise && valid && <b>{amount}</b>}</button>
    </div>
    {myTurn && raise && <div className="he-sizing">
      <div className="he-slider">
        <span>{t('本轮总额', 'Round total')}</span>
        <input aria-label={t('调整下注额', 'Adjust bet')} type="range" min={min} max={max}
          disabled={min === max} value={clamp(amount)} onChange={e => setDraft(e.target.value)} />
        <input aria-label={t('本轮下注总额', 'Total bet this round')} type="number" inputMode="numeric" min={min} max={max}
          value={draft ?? min} onFocus={e => e.target.select()} onChange={e => setDraft(e.target.value)} />
      </div>
      <div className="he-presets">
        <button type="button" onClick={() => setDraft(String(min))}>{t('最小', 'Min')}</button>
        <button type="button" onClick={() => setDraft(String(clamp(table.bet + Math.ceil(pot / 2))))}>{t('半池', '½ pot')}</button>
        <button type="button" onClick={() => setDraft(String(clamp(table.bet + pot)))}>{t('一池', 'Pot')}</button>
        <button type="button" data-action="allin" aria-pressed={amount === max}
          onClick={() => setDraft(String(max))}>{t('全下', 'All-in')}</button>
      </div>
      <small>{valid ? t('确认后再投入 ', 'Add ') + (amount - hero.wager) + t('，余 ', ' · Left ') + (max - amount)
        : t('请输入整数 ', 'Enter a whole number ') + min + '–' + max}</small>
    </div>}
    {myTurn && !raise && <small>{!allowed.reopened ? t('这次全下不足一次完整加注，不能再加注。', 'This short all-in did not reopen betting.')
      : t('剩余筹码或对手筹码不足，不能再加注。', 'No further raise is possible with the remaining stacks.')}</small>}
  </>
}

export default function HoldemGame({ locale, level, seed = level, onComplete, nextHref }: Props) {
  const zh = locale === 'zh'
  const t = (a: string, b: string) => zh ? a : b
  const fresh = () => deal(opening(seed ?? newSeed(), level))
  const [table, setTable] = useState(() => readSession(level, seed) ?? fresh())
  const current = useRef(table)
  const [auto, setAuto] = useState(false)
  const [fast, setFast] = useState(false)
  const felt = useHoldemFlights(table, fast)
  const [confirmReset, setConfirmReset] = useState(false)
  const finished = table.phase === 'finished'
  const hero = table.players[0]
  const mine = !finished && !auto && !confirmReset && table.turn === 0
  const showdown = finished && alive(table).length > 1
  const win = won(table)
  const delta = profit(table)
  const over = !hero.chips || table.players.slice(1).every(p => !p.chips)
  const names = zh ? ['你', '阿岚', '星河', '小枫'] : ['You', 'Gale', 'River', 'Maple']
  const streets = zh ? { preflop: '翻牌前', flop: '翻牌', turn: '转牌', river: '河牌', finished: '结算' }
    : { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River', finished: 'Result' }
  const labels = zh ? { small: '小盲', big: '大盲', fold: '弃牌', call: '跟注', check: '过牌', bet: '下注', raise: '加到', allin: '全下', refund: '退回' }
    : { small: 'SB', big: 'BB', fold: 'Fold', call: 'Call', check: 'Check', bet: 'Bet', raise: 'Raise to', allin: 'All-in', refund: 'Refund' }
  const describe = (e: Entry) => labels[e.type] + (e.amount ? ' ' + e.amount : '')
  const hand = (seat: number) => evaluate([...table.players[seat].hole, ...table.board])
  const made = table.board.length >= 3 ? hand(0) : undefined
  const [a, b] = hero.hole
  const pocket = rank(a) === rank(b) ? t('口袋对子', 'Pocket pair') + ' · ' + face(rank(a)) :
    t('高牌 ', 'High card ') + face(Math.max(rank(a), rank(b))) + (suit(a) === suit(b) ? t(' · 同花色', ' · Suited') : '')

  useLayoutEffect(() => { saveSession(table) }, [table])
  const act = useCallback((action: Move) => {
    if (current.current !== table) return
    const next = play(table, action)
    if (next === table) return
    current.current = next
    setTable(next)
    if (next.phase === 'finished') {
      setAuto(false)
      if (won(next)) onComplete?.()
      playGameSound(won(next) ? 'win' : profit(next) < 0 ? 'lose' : 'activate')
    } else playGameSound(next.phase !== table.phase ? 'activate' : 'action')
  }, [table, onComplete])
  useEffect(() => {
    if (finished || confirmReset || (!auto && table.turn === 0)) return
    let timer: number
    const schedule = () => {
      window.clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(() => act(bot(table)), fast ? 125 : hero.folded ? 270 : 600)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', schedule) }
  }, [act, auto, confirmReset, fast, finished, hero.folded, table])

  function start(again: boolean) {
    const next = again ? fresh() : nextHand(table, newSeed())
    current.current = next
    setTable(next)
    setAuto(false)
    setConfirmReset(false)
  }
  function role(i: number) {
    return <span className="he-role">{i === table.opening.dealer && <b title={t('庄家', 'Dealer')}>D</b>}
      {i === table.small ? labels.small : i === table.big ? labels.big : ''}</span>
  }
  function status(i: number) {
    const p = table.players[i]
    if (!p.hole.length) return t('已出局', 'Out')
    if (p.folded) return labels.fold
    if (showdown) return handName(hand(i), zh)
    if (finished) return t('收池', 'Winner')
    if (!p.chips) return labels.allin + ' ' + p.paid
    if (table.turn === i) return t('行动中', 'To act')
    const last = table.log.findLast(e => e.seat === i && e.street === table.phase)
    return last ? describe(last) : t('等待', 'Waiting')
  }
  const last = table.log.at(-1)!
  const call = choices(table)?.call ?? 0
  const message = finished ? showdown ? t('亮牌比大小', 'Showdown') : t('其余玩家弃牌', 'Won without showdown')
    : mine ? call ? t('轮到你 · 跟注需 ', 'Your turn · Call ') + call : t('轮到你 · 可以过牌', 'Your turn · Check for free')
      : names[table.turn] + t(' 正在行动', ' to act')

  return <section className="he-game" data-testid="holdem" data-phase={table.phase} data-turn={table.turn}
    data-result={finished ? win ? 'win' : delta < 0 ? 'loss' : 'even' : undefined}>
    <div className="he-bar">
      <div><strong>{level ? t('本手净赢筹码过关', 'Finish this hand ahead') : t('第 ', 'Hand ') + table.opening.hand + t(' 手', '')}</strong>
        <small>{t('盲注 ', 'Blinds ')}{table.blind / 2}/{table.blind} · {t('虚拟筹码', 'Play chips')}</small></div>
      <button type="button" data-action="speed" aria-label={t('快速模式', 'Fast play')} aria-pressed={fast}
        onClick={() => setFast(!fast)}>{fast ? '4×' : '1×'}</button>
      <button type="button" data-action="auto" aria-pressed={auto} disabled={finished || confirmReset}
        onClick={() => setAuto(!auto)}>{auto ? t('接管', 'Take over') : t('托管', 'Auto')}</button>
    </div>
    <div className="he-felt" ref={felt}>
      <div className="he-rivals">{[1, 2, 3].map(i => {
        const p = table.players[i]
        const revealed = showdown && !p.folded
        return <div key={i} className="he-seat" data-seat={i} data-active={table.turn === i || undefined} data-folded={p.folded || undefined}>
          <div><strong>{names[i]}</strong>{role(i)}</div>
          <b className="he-stack">{p.chips}</b>
          <div className="he-hole">{p.hole.map((card, n) => <Card key={n} card={revealed ? card : undefined} />)}</div>
          <small>{status(i)}</small>
        </div>
      })}</div>
      <div className="he-pot"><span>{streets[table.phase]}</span>
        <strong>{t('底池 ', 'Pot ')}<b data-pot={totalPot(table)}>{totalPot(table)}</b></strong>
        <span>{!finished ? t('当前注 ', 'Bet ') + table.bet : message}</span></div>
      <div className="he-runout">
        <span className="he-stock he-back" aria-hidden="true" />
        <div className="he-board" aria-label={t('公共牌', 'Community cards')}>
          {[0, 1, 2, 3, 4].map(i => table.board[i] !== undefined
            ? <Card key={table.board[i]} card={table.board[i]} best={!hero.folded && made?.cards.includes(table.board[i])} />
            : <span key={'empty-' + i} className="he-space">{['', '', '', 'Ⅳ', 'Ⅴ'][i]}</span>)}
        </div>
      </div>
      <div className="he-hero" data-seat="0" data-active={mine || undefined} data-folded={hero.folded || undefined}>
        <div><strong>{names[0]}</strong>{role(0)}<b className="he-stack">{hero.chips}</b></div>
        <div className="he-hole">{hero.hole.map(card => <Card key={card} card={card} best={!hero.folded && made?.cards.includes(card)} />)}</div>
        <div><strong>{hero.folded ? labels.fold : made ? handName(made, zh) : pocket}</strong>
          <small>{finished ? t('起始 ', 'Start ') + table.opening.stacks[0] : t('已投入 ', 'In pot ') + hero.paid}</small></div>
      </div>
    </div>
    <div className="he-controls">
      {finished ? <div className="he-result" role="status">
        <strong>{!level && over ? hero.chips ? t('赢下整桌！', 'Table won!') : t('筹码用尽', 'Out of chips')
          : win ? level ? t('本关通过！', 'Level cleared!') : t('本手获胜', 'Hand won')
            : hero.folded ? t('本手已弃牌', 'You folded') : delta === 0 ? t('本手持平', 'Break even') : t('本手未胜', 'Hand lost')}
          <b>{signed(delta)}</b></strong>
        {table.pots.map((pot, i) => <div key={i} className="he-award">
          <span>{i ? t('边池 ', 'Side pot ') + i : t('主池', 'Main pot')} · {pot.amount}</span>
          <span>{pot.awards.map(share => names[share.seat] + ' +' + share.chips).join(' / ')}</span>
        </div>)}
        <div className="he-actions">
          <button type="button" data-action="next" onClick={() => start(Boolean(level) || over)}>
            {level ? t('重玩本关', 'Replay hand') : over ? t('新牌桌', 'New table') : t('下一手', 'Next hand')}</button>
          {win && nextHref && <a href={nextHref}>{t('下一关', 'Next level')} →</a>}
        </div>
      </div> : <>
        <div className="he-turn" aria-live="polite"><strong>{message}</strong>
          <span>{names[last.seat]} · {describe(last)}</span></div>
        {confirmReset ? <div className="he-reset">
          <strong>{level ? t('重新发本关的牌？', 'Restart this deal?') : t('清空本桌进度，重新开桌？', 'Reset stacks and start a new table?')}</strong>
          <div className="he-actions"><button type="button" onClick={() => setConfirmReset(false)}>{t('继续本局', 'Keep playing')}</button>
            <button type="button" onClick={() => start(true)}>{t('确认重开', 'Restart')}</button></div>
        </div> : <Betting key={table.moves.length} table={table} myTurn={mine} zh={zh} act={act} />}
      </>}
    </div>
    <div className="he-info">
      <details><summary>{t('本手记录', 'Hand log')}</summary>
        <ol>{table.log.map((e, index) => <li key={index}><span>{streets[e.street]}</span> {names[e.seat]} · {describe(e)}</li>)}</ol>
      </details>
      <details><summary>{t('玩法与牌型', 'How to play')}</summary>
        <p>{t('每人两张底牌。翻牌、转牌、河牌依次亮出 3、1、1 张公共牌。任选最强五张，金边标出你的最佳组合。', 'Two hole cards and five shared cards make your best five. The flop reveals three, then the turn and river reveal one each. Gold marks your best five.')}</p>
        <p>{t('从大到小依次为同花顺、四条、葫芦、同花、顺子、三条、两对、一对、高牌。同牌型逐张比较，花色不分大小。', 'Strongest first — straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card. Compare kickers to break ties. Suits are equal.')}</p>
        <p>{t('D 是庄家。小盲和大盲先支付盲注。跟注补齐本轮差额，过牌无需投入。加注框填写本轮总额，点全下后还要确认。', 'D is the dealer. The small and big blinds post first. Call to match or check for free. Choose a new total for this round, then confirm the raise or all-in.')}</p>
        <p>{t('全下只争夺自己跟到的底池。多出的投入另算边池，同牌平分，零头从庄家左手起发。自由模式每 6 手提高盲注，赢下全部筹码即获胜。', 'An all-in can only win matched chips. Further bets go into side pots. Ties split, with odd chips starting left of the dealer. In free play, blinds rise every six hands. Win every chip to take the table.')}</p>
      </details>
      {!finished && <button type="button" data-action="restart" onClick={() => { setAuto(false); setConfirmReset(!confirmReset) }}>
        {level ? t('重新发牌', 'Redeal') : t('重开牌桌', 'Reset table')}</button>}
    </div>
  </section>
}
