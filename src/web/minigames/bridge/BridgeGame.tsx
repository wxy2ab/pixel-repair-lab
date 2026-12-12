import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound } from '../../challengeSound'
import { advice } from './advice'
import { bidLevel, bridgeMove, dealBridge, DOUBLE, isPlayerTurn, legalCards, NORTH, NT, partner, PASS,
  result, SOUTH, suit, suits, vulnerable, type BridgeState } from './bridge'
import { readSession, saveSession, type Session } from './session'
import { useBridgeFlights } from './useBridgeFlights'
import { Auction, BiddingBox, callLabel, cardLabel, contractLabel, Hand, RecordBook, seatName, signed, Summary, text, TrickTable } from './Table'
import './bridge.css'

type Props = { locale: Locale; level?: number; seed?: number; onComplete?: () => void; nextHref?: string }
const randomSeed = () => 1 + Math.floor(Math.random() * 0xffff_ffff)

function Guide({ locale }: { locale: Locale }) {
  const t = text(locale)
  const sections = [
    [t('南北搭档', 'North and South'), t('你坐南家，与北家搭档。每人 13 张牌，南北得正分就赢。轮到你时点「提示」可查看建议，再点确认。点击同一张牌两次也能出牌。', 'You bid as South with North as partner. Each player has 13 cards. Win by scoring above zero for North–South. Hint selects a move and explains it. Confirm it or tap the same card twice.')],
    [t('叫牌决定目标', 'Choose a target'), t('先选阶数，再选花色。叫 2♥ 就是承诺用红心作将，赢下 6 + 2 = 8 墩。同阶按 ♣ ♦ ♥ ♠ NT 递升，NT 表示无将。新叫品必须更高。连续三家不叫后最后的定约生效，开局四家不叫则本副零分。', 'Choose a level and a strain. A bid of 2♥ promises 6 + 2 = 8 tricks with hearts as trump. At one level the order is ♣ ♦ ♥ ♠ NT. NT means no trump. Each bid must outrank the last. Three passes end a live auction. Four initial passes score zero.')],
    [t('看大牌点', 'Read your strength'), t('A、K、Q、J 分别算 4、3、2、1 点。搭档用自然叫牌，通常 12 点起开叫，均型 15 至 17 点可开叫 1NT。有三张以上支持搭档的五张高花，可以考虑加叫。', 'Count 4 for an ace, 3 for a king, 2 for a queen and 1 for a jack. Partner bids naturally, usually opening with 12 points or 1NT on a balanced 15–17. Three-card support can justify raising a five-card major.')],
    [t('庄家和明手', 'Declarer and dummy'), t('定约方最先叫出最终花色或无将的人成为庄家。庄家左手方首攻后，搭档摊牌成为明手。南北坐庄时你代庄家操控两手牌。东西坐庄时你只打南家的牌。', 'The first player on the winning side to bid the final strain declares. The player on declarer’s left leads, then dummy lays down all cards. Play both hands when your side declares, and only South when defending.')],
    [t('每墩四张', 'Taking tricks'), t('按顺时针出牌。有首引花色就必须跟，缺门时可垫牌或将吃。A 最大，2 最小。最大将牌赢墩，没有将牌时首引花色中最大者赢墩。赢家引下一墩。', 'Play clockwise, following the led suit if possible. When void, discard or trump. Aces are high. The highest trump wins, otherwise the highest card in the led suit wins. The winner leads next.')],
    [t('加倍与局况', 'Doubles and vulnerability'), t('对方叫出定约后可加倍，定约方可再加倍。换叫更高定约会取消加倍。有局时成局奖励和宕墩代价都更高。局况随副号轮换。', 'Double an opposing contract or redouble when the opponents double yours. A new bid cancels any double. Vulnerability rotates by board and raises game bonuses and penalties.')],
    [t('复式桥牌计分', 'Duplicate scoring'), t('完成定约后，低花每阶 20 分，高花每阶 30 分，无将第一阶 40 分再每阶 30 分。定约分满 100 即成局，另有超墩和满贯奖励。未完成则防守方按宕墩得分。每副独立结算。', 'A made contract earns 20 per level in minors, 30 in majors, or 40 then 30 in notrump. At 100 contract points earn a game bonus. Overtricks and slams add points. On defeat, defenders score for undertricks. Boards score independently.')],
  ]
  return <>{sections.map(([title, copy]) => <section key={title}><h3>{title}</h3><p>{copy}</p></section>)}</>
}

function Popup({ title, close, children, locale }: { title: string; close: () => void; children: ReactNode; locale: Locale }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="bridge-popup" aria-label={title}
    onCancel={e => { e.preventDefault(); close() }}>
    <header><h2>{title}</h2><button type="button" onClick={close}>{text(locale)('关闭', 'Close')}</button></header>
    {children}
  </dialog>
}

function ScoreBar({ state, locale }: { state: BridgeState; locale: Locale }) {
  const t = text(locale), c = state.contract!
  const goal = c.declarer % 2 ? 8 - c.level : 6 + c.level
  return <div className="bridge-score">
    <div><b>{t('南北', 'N/S')} {state.nsTricks}</b>
      <span>{t('目标 ', 'Target ')}{goal}{t(' 墩', ' tricks')}</span>
      <b>{t('东西', 'E/W')} {state.history.length - state.nsTricks}</b></div>
    <div className="bridge-tally">{Array.from({ length: 13 }, (_, i) =>
      <i key={i} data-team={state.history[i] ? state.history[i].winner % 2 : undefined} />)}</div>
  </div>
}

function PlayPlan({ state, locale }: { state: BridgeState; locale: Locale }) {
  const t = text(locale), c = state.contract!
  const defending = c.declarer % 2 === 1
  const remaining = (defending ? 8 - c.level : 6 + c.level) - state.nsTricks
  const left = 13 - state.history.length
  const progress = remaining <= 0 ? t('已达标', 'Target met') : remaining > left ? t('目标已落空', 'Out of reach') :
    t('还需 ', 'Need ') + remaining + t(' 墩', ' more')
  const role = defending ? t('你负责南家防守', 'Defend as South') : t('你控制南北两手', 'Play both N/S hands')
  const trumps = c.strain === NT ? t('无将', 'No trump') : t('将牌 ', 'Trump ') + suits[c.strain]
  return <div className="bridge-plan">
    <div><b>{t('第 ', 'Trick ')}{state.history.length + 1} / 13{t(' 墩', '')}</b><span>{progress}</span></div>
    <span>{role} · {trumps}</span>
  </div>
}

function TableGame({ level, seed, locale, nextHref, onComplete }: Props) {
  const t = text(locale)
  const [session, setSession] = useState<Session>(() => readSession(level, seed) ??
    { state: dealBridge(seed ?? level ?? randomSeed(), level), carried: 0 })
  const { state, carried, selected } = session
  const { board, turn, phase, contract: c, trick, history } = state
  const auction = phase === 'auction', finished = phase === 'finished'
  const [step, setStep] = useState<number>()
  const [showHint, hint] = useState(false)
  const [modal, open] = useState<'guide' | 'log' | 'restart' | 'deal'>()
  const [auto, setAuto] = useState(false)
  const [speed, setSpeed] = useState(1)
  const { felt, beforePlay } = useBridgeFlights(state, speed)
  const mine = isPlayerTurn(state) && !auto
  const current = useRef(state)
  const score = result(state)
  const won = (score?.nsScore ?? 0) > 0
  const suggested = showHint && mine ? advice(state) : undefined
  const strain = c?.strain
  const dummy = c ? partner(c.declarer) : undefined
  const vul = [t('双方无局', 'Neither vul.'), t('南北有局', 'N/S vul.'), t('东西有局', 'E/W vul.'), t('双方有局', 'Both vul.')][
    Number(vulnerable(board, 0)) + 2 * Number(vulnerable(board, 1))]
  const bidStep = step ?? (auction && selected !== undefined && selected >= 0 ? bidLevel(selected) :
    c ? Math.min(7, c.level + Number(c.strain === NT)) : 1)

  useLayoutEffect(() => { saveSession(session, level) }, [session, level])
  const advance = useCallback((before: BridgeState, move: number) => {
    if (current.current !== before) return
    const next = bridgeMove(before, move)
    if (next === before) return
    beforePlay(before, move)
    current.current = next
    setSession(old => ({ state: next, carried: old.carried }))
    setStep(undefined)
    hint(false)
    if (next.phase === 'finished') {
      setAuto(false)
      const value = result(next)?.nsScore ?? 0
      playGameSound(value > 0 ? 'win' : value < 0 ? 'lose' : 'activate')
      if (value > 0) onComplete?.()
    } else playGameSound(next.history.length > before.history.length ? 'activate' : 'action')
  }, [beforePlay, onComplete])

  useEffect(() => {
    if (mine || modal || finished) return
    let timer: number
    function schedule() {
      window.clearTimeout(timer)
      const pause = state.phase === 'play' && !state.trick.length ? 1050 : 540
      if (!document.hidden) timer = window.setTimeout(() => {
        const move = advice(state)
        if (move) advance(state, move.action)
      }, pause / speed)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [state, mine, modal, finished, advance, speed])

  function reset(fresh: boolean) {
    const next = fresh ? dealBridge(randomSeed(), board + 1) : dealBridge(state.seed, board)
    current.current = next
    setSession({ state: next, carried: fresh ? carried + (score?.nsScore ?? 0) : carried })
    setAuto(false)
    open(undefined)
    hint(false)
    setStep(undefined)
  }
  function select(action?: number, recommend = false) {
    hint(recommend)
    setSession({ state, carried, selected: action })
    if (auction && action !== undefined && action >= 0) setStep(bidLevel(action))
  }
  function choose(action: number) {
    if (action === selected && !auction) advance(state, action)
    else select(action)
  }
  const view = { state, locale }
  const active = { selected, choose: mine ? choose : undefined }
  const leader = trick[0]
  const canFollow = leader && suit(leader.card) === suit(legalCards(state)[0])
  const callPreview = selected === undefined ? '' : auction ? callLabel(locale, selected) : cardLabel(selected)
  const message = () => {
    if (finished) return !c ? t('四家不叫，本副没有定约。', 'All four players passed.') :
      (won ? t('南北得正分，赢下本副。', 'North–South scored above zero. You win!') :
        t('查看牌谱，试试不同的叫牌和出牌顺序。', 'Review the hand and try a different line of play.'))
    if (suggested) return suggested[locale]
    if (!mine) return auto ? t('电脑正在代打，随时可接管。', 'Autoplay is on. Take over at any time.') :
      seatName(locale, turn) + (auction ? t('家正在叫牌。', ' is bidding.') : t('家正在出牌。', ' is playing.'))
    if (auction) {
      if (selected === PASS) return t('放弃本轮叫牌，轮到你时仍可再叫。', 'Skip this turn. You may bid again if the auction continues.')
      if (selected === DOUBLE) return t('加倍当前定约，宕墩和完成定约的分数都会增加。', 'Double the contract to increase the stakes on both sides.')
      if (selected !== undefined && selected < 0) return t('再加倍，把双方的得失进一步放大。', 'Redouble to raise the stakes even further.')
      const target = bidStep + 6
      return selected === undefined ? t('先选阶数与花色，或选不叫。', 'Choose a level and strain or pass. ') +
        t('本阶需赢 ', 'Target ') + target + t(' 墩。', ' tricks.') :
        callPreview + t(' 需要赢 ', ' requires ') + target + t(' 墩。', ' tricks.') +
        (selected % 5 === NT ? t('不设将牌。', 'No trumps.') : t('将牌为 ', 'Trump is ') + suits[selected % 5])
    }
    if (!leader) return history.length ? t('上一墩赢家引牌，任意选一张。', 'You won the previous trick. Lead any card.') :
      t('你在庄家左手，选一张牌首攻。', 'You sit left of declarer. Choose an opening lead.')
    return canFollow ? t('必须跟出 ', 'Follow ') + suits[suit(leader.card)] + t('。点击两次可直接出牌。', '. Tap a card twice to play it.') :
      (strain === NT ? t('首引花色已缺，可垫任意牌。', 'You are void. Discard any card.') :
        t('首引花色已缺，可将吃或垫牌。', 'You are void. Trump or discard.'))
  }
  return <div className="bridge-game" data-phase={phase} data-my-turn={mine} data-board={board}>
    <header className="bridge-toolbar">
      <div><strong>{t('第 ', 'Board ')}{board}{t(' 副', '')}</strong>
        <span>{seatName(locale, state.dealer)}{t('家发牌', ' deals')} · {vul}</span>
        {!level && <span>{t('累计 ', 'Total ')}{signed(carried + (score?.nsScore ?? 0))}</span>}</div>
      <nav>
        <button type="button" className="bridge-guide" onClick={() => open('guide')}>{t('玩法', 'Guide')}</button>
        <button type="button" className="bridge-log" onClick={() => open('log')}>{t('牌谱', 'Record')}</button>
        {!finished && <><button type="button" className="bridge-speed" title={t('切换速度', 'Change speed')}
          onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}>{speed}×</button>
          <button type="button" className="bridge-auto" aria-pressed={auto}
            onClick={() => { setAuto(!auto); select(); setStep(undefined) }}>{auto ? t('接管', 'Take over') : t('托管', 'Auto')}</button></>}
      </nav>
    </header>
    <div className="bridge-layout">
      <div className="bridge-felt" ref={felt}>
        {auction ? <>
          <div className="bridge-emblem" aria-hidden="true"><i />♠<i /><span className="bridge-stock">♦</span></div>
          <Auction {...view} />
          <Hand {...view} seat={SOUTH} />
        </> : finished ? <Summary {...view} carried={carried} free={!level} /> : <>
          {(trick.length > 0 || history.length > 0) && <Hand {...view} {...active} seat={dummy === SOUTH ? NORTH : dummy!} />}
          <TrickTable {...view} />
          <Hand {...view} {...active} seat={SOUTH} />
        </>}
      </div>
      <aside className="bridge-panel">
        <div className="bridge-contract">
          <span>{auction ? t('当前叫品', 'Current bid') : t('定约', 'Contract')}</span>
          <b>{c ? contractLabel(c) : '—'}</b>
          <span>{c ? seatName(locale, c.declarer) + (auction ? t('家拟坐庄', ' to declare') : t('家坐庄', ' declares')) : t('尚无定约', 'No contract')}</span>
        </div>
        {!auction && c && <ScoreBar {...view} />}
        {phase === 'play' && <PlayPlan {...view} />}
        <div className="bridge-prompt" aria-live="polite">
          <strong>{finished ? t('本副结算', 'Board complete') : auction ?
            (mine ? t('轮到你叫牌', 'Your call') : seatName(locale, turn) + t('家叫牌', ' to call')) :
            (mine && turn === dummy ? t('由你打明手', 'Play dummy') :
              mine && turn === NORTH ? t('由你代北家出牌', 'Play as North') :
              mine ? t('轮到你出牌', 'Your play') : seatName(locale, turn) + t('家出牌', ' to play'))}</strong>
          <p>{message()}</p>
        </div>
        {auction && <BiddingBox {...view} {...active} step={bidStep} setStep={n => { select(); setStep(n) }} />}
        {!finished ? <div className="bridge-actions">
          <button type="button" className="bridge-hint" disabled={!mine} onClick={() => select(advice(state)?.action, true)}>{t('提示', 'Hint')}</button>
          <button type="button" className="bridge-confirm" disabled={!mine || selected === undefined}
            onClick={() => { if (selected !== undefined) advance(state, selected) }}>
            {auction ? t('确认叫牌', 'Confirm') : t('出牌', 'Play')} {callPreview}</button>
        </div> : <>
          {level && won && <a className="bridge-next" href={nextHref ?? '#minigames'}>
            {nextHref ? t('下一关', 'Next level') : t('返回小游戏', 'All mini games')}</a>}
          <button type="button" onClick={() => open('log')}>{t('复盘本副', 'Review this deal')}</button>
        </>}
        <footer>
          <button type="button" className="bridge-restart" onClick={() => finished ? reset(false) : open('restart')}>{t('重玩本副', 'Replay deal')}</button>
          {!level && <button type="button" className="bridge-next-deal" onClick={() => finished ? reset(true) : open('deal')}>{t('下一副', 'Next deal')}</button>}
        </footer>
      </aside>
    </div>
    {modal && <Popup locale={locale} title={modal === 'guide' ? t('桥牌入门', 'Bridge guide') : modal === 'log' ? t('本副牌谱', 'Hand record') :
      modal === 'restart' ? t('重玩本副？', 'Replay this deal?') : t('开始下一副？', 'Deal the next board?')} close={() => open(undefined)}>
      {modal === 'guide' ? <Guide locale={locale} /> : modal === 'log' ? <RecordBook {...view} /> : <>
        <p>{t('本副尚未结束，当前进度会被替换。', 'This will replace the current unfinished deal.')}</p>
        <button className="bridge-confirm" type="button" onClick={() => reset(modal === 'deal')}>{t('确认', 'Confirm')}</button>
      </>}
    </Popup>}
  </div>
}

export default function BridgeGame(props: Props) {
  return <TableGame key={(props.level ?? 'free') + '-' + props.seed} {...props} />
}
