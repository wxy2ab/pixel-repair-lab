import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound } from '../../challengeSound'
import { Icon } from '../../icons'
import { gamePoint, gameRect } from '../gameGeometry'
import { solveFreeCell } from './freecellSolver'
import { canMove, capacity, collect, dealRow, foundation, rank, runLength, suggest, suit, won, type Board, type Move, type Solitaire, type Suits } from './rules'
import { advance, newSession, persist, restore, type Session } from './session'
import { useSolitaireMotion, type Drop } from './motion'
import './solitaire.css'

type Props = {
  game: Solitaire; locale: Locale; level?: number; seed?: number
  onComplete?: () => void; nextHref?: string
}
type Pick = { from: number; count: number }
type Drag = Pick & { pointer: number; x: number; y: number; left: number; top: number; active: boolean }
type Reset = 'restart' | 'new' | Suits
const symbols = ['♠', '♥', '♣', '♦']
const faces = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const same = (a: Move, b: Move) => a.from === b.from && a.to === b.to && a.count === b.count

function Face({ card, suits }: { card: number; suits: Suits }) {
  const i = suit(card, suits), r = rank(card)
  const corner = <span className="sol-corner"><b>{faces[r]}</b>{symbols[i]}</span>
  return <span className="sol-face" data-red={i % 2 === 1 || undefined} aria-hidden="true">
    {corner}
    <span className="sol-pip">{r > 10 && <svg viewBox="0 0 32 16" fill="currentColor">
      <path d="M2 3 10 8 16 0 22 8 30 3 26 13H6ZM6 14H26V16H6Z" />
    </svg>}{symbols[i]}</span>
    {corner}
  </span>
}

export default function SolitaireGame({ game, locale, level, seed, onComplete, nextHref }: Props) {
  const zh = locale === 'zh', spider = game === 'spider'
  const t = (cn: string, en: string) => zh ? cn : en
  const [session, setSession] = useState(() => restore(game, level, seed) ?? newSession(game, level, seed))
  const { boards, history, index, route } = session
  const motion = useSolitaireMotion(session)
  const board = boards[index], { piles, down, suits, home, stock } = board
  const [picked, pick] = useState<Pick>()
  const [hint, setHint] = useState<Move>()
  const [note, setNote] = useState('')
  const [confirmation, confirm] = useState<Reset>()
  const [help, setHelp] = useState(false)
  const [ghost, setGhost] = useState<{ x: number; y: number; to?: number }>()
  const gesture = useRef<Drag | null>(null)
  const suppress = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const guide = useRef<{ start: number; board: Board; path: Move[] } | null>(null)
  const finished = won(board)
  const options = useMemo(() => suggest(board, history[index - 1]), [board, history, index])
  const columns = spider ? 10 : 8
  const tableStyle = { '--sol-rows': Math.max(6, ...piles.map(p => p.length - 1)),
    '--sol-flight-space': motion.space + 'px' } as CSSProperties
  const progress = spider ? home.length : home.reduce((a, b) => a + b, 0)
  const cardLabel = (c: number) => (zh ? ['黑桃', '红桃', '梅花', '方块'] : ['Spades ', 'Hearts ', 'Clubs ', 'Diamonds '])[suit(c, suits)] + faces[rank(c)]
  const pileName = (i: number) => i < columns ? t('第 ' + (i + 1) + ' 列', 'Column ' + (i + 1))
    : i < 12 ? t('空当 ', 'Cell ') + (i - 7) : symbols[i - 12] + t(' 收牌区', ' foundation')
  const selected = picked ? piles[picked.from].slice(-picked.count) : []
  const target = (to: number) => !!picked && canMove(board, { ...picked, to })
  const dealBlocked = spider && !!stock.length && piles.some(p => !p.length)
  const goal = spider ? t('同花色 K 到 A，集齐 8 组。', 'Collect 8 suited runs from K to A.')
    : t('红黑相间递减，按花色从 A 收到 K。', 'Build down in alternating colors. Collect each suit from A to K.')
  const status = !finished && !options.length ? t('没有可用走法，试试撤销或重开。', 'No moves left. Undo or restart.')
    : note || (picked ? t('已选 ', 'Selected ') + cardLabel(selected[0]) + (picked.count > 1 ? t(' 等 ' + picked.count + ' 张', ' · ' + picked.count + ' cards') : '')
      : dealBlocked ? t('先填满空列，再发下一排。', 'Fill empty columns before dealing.') : goal)

  useEffect(() => { persist(session) }, [session])
  useEffect(() => {
    const element = dialog.current
    if (help || confirmation) element?.showModal()
    else element?.close()
  }, [help, confirmation])

  function clear() {
    pick(undefined); setNote(''); setHint(undefined); setGhost(undefined); gesture.current = null
  }
  function commit(next: Session, reset = false, drop?: Drop) {
    motion.prepare(reset, drop)
    clear()
    persist(next)
    setSession(next)
  }
  function reject(message: string) {
    playGameSound('blocked')
    setNote(message)
  }
  function move(action: Move, drop?: Drop) {
    const next = advance(session, action)
    if (!next) {
      if (drop) motion.snapBack(drop)
      if (action.from === -1) return reject(t('还有空列。请先移入至少一张牌。', 'Fill all empty columns before dealing.'))
      if (!spider && action.to < 8 && action.count > capacity(board, action.to)) {
        return reject(t('空位不足，此处最多移动 ', 'Not enough space. Move at most ') + capacity(board, action.to) + t(' 张。', ' cards here.'))
      }
      return reject(spider ? t('请接在大一点的牌下或移到空列。', 'Place on a card one rank higher or in an empty column.')
        : t('请按红黑交替递减接牌，空当只能放一张。', 'Build down in alternating colors. Each cell holds one card.'))
    }
    commit(next, false, drop)
    const result = next.boards[next.index]
    if (won(result)) { playGameSound('win'); onComplete?.(); return }
    const collected = spider ? result.home.length - progress : result.home.reduce((a, b) => a + b, 0) - progress
    if (collected) {
      playGameSound('park')
      setNote(spider ? t('收齐 ' + collected + ' 组同花顺！', collected + ' suited runs cleared!')
        : t('已归位 ' + collected + ' 张牌。', 'Collected ' + collected + ' cards.'))
    } else playGameSound(action.from === -1 ? 'slide' : 'action')
  }
  function seek(to: number) {
    if (to < 0 || to >= boards.length || to === index || finished) return
    commit({ ...session, index: to })
    playGameSound('undo')
  }
  function reset(choice: Reset) {
    const kind = typeof choice === 'number' ? choice : suits
    commit(newSession(game, level, choice === 'restart' ? session.seed : seed, kind), true)
    confirm(undefined)
    playGameSound('slide')
  }
  function ask(choice: Reset) {
    if (history.length && !finished) confirm(choice)
    else reset(choice)
  }
  function showHint() {
    // A bounded search can miss the rest of a winning line it found earlier.
    // Keep the line while the player follows it, including after undo/redo.
    const follow = (path: Move[], start = 0) => index >= start && path[index - start] &&
      history.slice(start, index).every((m, i) => same(m, path[i])) ? path[index - start] : undefined
    let best = follow(route)
    if (!spider && !hint) {
      let saved = guide.current
      if (level && index && (!saved || saved.board !== boards[saved.start])) {
        saved = guide.current = { start: 0, board: boards[0], path: solveFreeCell(boards[0]) ?? [] }
      }
      if (saved && saved.board === boards[saved.start]) best = follow(saved.path, saved.start)
      if (!best) {
        const path = solveFreeCell(board)
        if (path?.length) {
          guide.current = { start: index, board, path }
          best = path[0]
        }
      }
    }
    const pos = hint ? options.findIndex(m => same(m, hint)) + 1 : 0
    const suggestion = best ?? options[pos % options.length]
    if (!suggestion) return
    clear()
    setHint(suggestion)
    const { from, to, count } = suggestion
    if (from === -1) setNote(t('发下一排，每列补一张牌。', 'Deal one card to each column.'))
    else if (from === -2) setNote(t('先收起可以安全归位的牌。', 'Collect cards that are safe to send home.'))
    else {
      pick({ from, count })
      const name = cardLabel(piles[from].at(-count)!)
      setNote(pileName(from) + ' · ' + name + (count > 1 ? ' × ' + count : '') + ' → ' + pileName(to))
    }
    playGameSound('scan')
  }
  function clickPile(i: number, count?: number) {
    if (finished) return
    if (picked && picked.from !== i && (target(i) || !count || i >= 12)) return move({ ...picked, to: i })
    if (!count) {
      clear()
      if (i >= 12) {
        const from = piles.findIndex((p, from) => p.length && canMove(board, { from, to: i, count: 1 }))
        if (from >= 0) move({ from, to: i, count: 1 })
        else setNote(t('按此花色从 A 到 K 依次收牌。', 'Collect this suit in order from A to K.'))
      }
      return
    }
    if (picked?.from === i && picked.count === count) {
      clear()
      if (!spider && count === 1) {
        const dest = foundation(piles[i].at(-1)!)
        if (canMove(board, { from: i, count, to: dest })) return move({ from: i, count, to: dest })
        const free = piles.findIndex((p, j) => j >= 8 && !p.length)
        if (i < 8 && free >= 0) return move({ from: i, count, to: free })
      }
      return
    }
    if (count > runLength(board, i)) {
      return reject(spider ? t('整组移动需要同花色、连续递减。', 'Only suited descending runs move together.')
        : t('整组移动需要红黑交替、连续递减。', 'Only alternating descending runs move together.'))
    }
    clear(); pick({ from: i, count }); playGameSound('pick')
  }
  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || finished) return
    suppress.current = false
    const node = (event.target as Element).closest<HTMLElement>('[data-sol-card]')
    if (!node) return
    const from = Number(node.closest<HTMLElement>('[data-sol-pile]')?.dataset.solPile), count = Number(node.dataset.count)
    if (count > runLength(board, from)) return
    const { left, top } = gameRect(node)
    const { x, y } = gamePoint(node, event.clientX, event.clientY)
    gesture.current = { from, count, pointer: event.pointerId, x, y, left, top, active: false }
  }
  function dropAt(e: PointerEvent<HTMLDivElement>) {
    const pile = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-sol-pile]')
    if (pile && e.currentTarget.contains(pile)) return Number(pile.dataset.solPile)
  }
  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || g.pointer !== e.pointerId) return
    const felt = e.currentTarget
    const { x, y } = gamePoint(felt, e.clientX, e.clientY)
    const dx = x - g.x, dy = y - g.y
    if (!g.active) {
      if (Math.hypot(dx, dy) < 6) return
      g.active = true
      e.currentTarget.setPointerCapture(e.pointerId)
      pick({ from: g.from, count: g.count }); setHint(undefined); setNote('')
    }
    const bounds = gameRect(felt)
    setGhost({ x: g.left + dx - bounds.left - felt.clientLeft, y: g.top + dy - bounds.top - felt.clientTop, to: dropAt(e) })
  }
  function pointerEnd(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || e.pointerId !== g.pointer) return
    gesture.current = null
    if (g.active) {
      suppress.current = true
      const to = dropAt(e)
      const { x, y } = gamePoint(e.currentTarget, e.clientX, e.clientY)
      const drop = { from: g.from, count: g.count, x: g.left + x - g.x, y: g.top + y - g.y }
      clear()
      if (e.type === 'pointerup' && to !== undefined && to !== g.from) move({ from: g.from, count: g.count, to }, drop)
      else motion.snapBack(drop)
    }
  }
  function pile(i: number) {
    const cards = piles[i], name = pileName(i), n = cards.length
    const available = target(i)
    return <div key={i} data-sol-pile={i} className={'sol-pile' + (i >= 8 && !spider ? ' sol-cell' : '')}
      data-target={available || undefined} data-destination={hint?.to === i || ghost?.to === i || undefined}
      onClick={e => { if (e.target === e.currentTarget) clickPile(i) }}>
      {!n && <button type="button" className="sol-slot" aria-label={name} onClick={() => clickPile(i)}>
        {i < columns ? '+' : t('空当', 'Cell')}</button>}
      {cards.map((c, j) => {
        const count = n - j, active = picked?.from === i && count <= picked.count
        return j < down[i] ? <span key={c} className="sol-hidden"><span className="sol-back" /></span>
          : <button key={c} type="button" data-sol-card={c} data-count={count} className="sol-card"
            aria-label={name + ' · ' + cardLabel(c)} aria-pressed={active} data-source={active && picked.count === count || undefined}
            onClick={() => clickPile(i, count)}><Face card={c} suits={suits} /></button>
      })}
    </div>
  }
  const title = help ? t('玩法', 'How to play') : confirmation === 'restart' ? t('重新开始本局？', 'Restart this deal?') : t('换一局？', 'Start a new deal?')
  return <section className="solitaire-game" data-game={game} data-moves={index} data-suits={suits} data-won={finished || undefined}
    onPointerDownCapture={motion.stop} onKeyDownCapture={motion.stop}
    onKeyDown={e => {
      if (help || confirmation || finished || (e.target as HTMLElement).tagName === 'SELECT') return
      const k = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); seek(index + (e.shiftKey || k === 'y' ? 1 : -1)) }
      else if (e.ctrlKey || e.metaKey || e.altKey) return
      else if (k === 'escape') clear()
      else if (k === 'h') showHint()
      else if (k === 'd' && stock.length) move(dealRow)
    }}>
    <header className="sol-bar">
      <div className="sol-counters">
        {spider && (!level ? <select aria-label={t('花色数', 'Suits')} value={suits} onChange={e => ask(Number(e.target.value) as Suits)}>
          {[1, 2, 4].map(n => <option key={n} value={n}>{t(n + ' 花色', n === 1 ? '1 suit' : n + ' suits')}</option>)}
        </select> : <span>{t(suits + ' 花色', suits === 1 ? '1 suit' : suits + ' suits')}</span>)}
        <span>{t('已收', 'Home')} <b>{progress}/{spider ? 8 : 52}</b></span>
        <span>{t('步数', 'Moves')} <b>{index}</b></span>
      </div>
      <div className="sol-actions">
        <button type="button" data-sol-action="undo" disabled={!index || finished} onClick={() => seek(index - 1)}>{t('撤销', 'Undo')}</button>
        <button type="button" data-sol-action="redo" disabled={index === history.length || finished} onClick={() => seek(index + 1)}>{t('重做', 'Redo')}</button>
        <button type="button" data-sol-action="hint" disabled={!options.length || finished} onClick={showHint}>{t('提示', 'Hint')}</button>
        <button type="button" data-sol-action="restart" onClick={() => ask('restart')}>{t('重开', 'Restart')}</button>
        {!level && <button type="button" data-sol-action="new" onClick={() => ask('new')}>{t('新局', 'New deal')}</button>}
        <button type="button" data-sol-action="help" onClick={() => setHelp(true)}>{t('规则', 'Rules')}</button>
      </div>
    </header>
    <div className="sol-felt" ref={motion.felt} data-dragging={!!ghost || undefined} style={tableStyle} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}
      onClickCapture={e => { if (suppress.current && e.detail) { suppress.current = false; e.stopPropagation() } }}
      onClick={e => { if ((e.target as Element).closest('button,[data-sol-pile]') === null) clear() }}>
      <div className="sol-reserve">
        {spider ? <>
          <button type="button" className="sol-stock" data-sol-action="deal" data-destination={hint?.from === -1 || undefined}
            aria-label={t('发牌，剩余 ' + stock.length / 10 + ' 排', 'Deal · ' + stock.length / 10 + ' rows left')}
            disabled={!stock.length} onClick={() => move(dealRow)}>
            {Array.from({ length: stock.length / 10 }, (_, i) => <span key={i} className="sol-back" style={{ left: i * 14 + '%' }} />)}
            <b>{t('发牌', 'Deal')} {stock.length / 10}</b>
          </button>
          {Array.from({ length: 8 }, (_, i) => <div className="sol-slot sol-completed" key={i}>
            {i < home.length ? <Face suits={suits} card={home[i] * 13 + 12}/> : <span>{i + 1}</span>}
          </div>)}
        </> : <>
          {[8, 9, 10, 11].map(pile)}
          {home.map((r, i) => <button type="button" key={i} className="sol-slot sol-home" data-sol-pile={12 + i}
            data-target={target(12 + i) || undefined} data-destination={hint?.to === 12 + i || ghost?.to === 12 + i || undefined}
            aria-label={pileName(12 + i) + (r ? ' ' + faces[r] : '')} onClick={() => clickPile(12 + i)}>
            {r ? <Face card={13 * i + r - 1} suits={4}/> : <span>{symbols[i]}</span>}
          </button>)}
        </>}
      </div>
      <div className="sol-columns">{Array.from({ length: columns }, (_, i) => pile(i))}</div>
      <div className="sol-air" aria-hidden="true">
        <i />
        {motion.flights.map(({ card, start, end, kind }) => <div key={card} className="sol-flight" data-motion={kind}
          style={{ left: start.x, top: start.y, width: start.width, height: start.height }}>
          {(!start.down || !end.down) && <Face card={card} suits={suits}/>}
          {(start.down || end.down) && <span className="sol-back"/>}
        </div>)}
      </div>
      {ghost && <div className="sol-ghost" style={{ left: ghost.x, top: ghost.y }}>
        {selected.map(c => <div className="sol-card" key={c}><Face card={c} suits={suits}/></div>)}
      </div>}
      {finished && !motion.flights.length && <div className="sol-win" role="status">
        <strong>{t('全部收齐！', 'All cards home!')}</strong>
        <span>{t('用了 ' + index + ' 步', index + ' moves')}</span>
        {nextHref && <a href={nextHref}>{t('下一关', 'Next level')} <Icon name="next" /></a>}
        <button type="button" onClick={() => reset(level ? 'restart' : 'new')}>{t('再来一局', 'Play again')}</button>
      </div>}
    </div>
    <div className="sol-message" role="status">
      <span>{finished ? t('恭喜通关！', 'Cleared!') : status}</span>
      {hint && <button type="button" data-sol-action="apply" onClick={() => move(hint)}>{t('走这一步', 'Make move')}</button>}
      {!hint && picked && <button type="button" onClick={clear}>{t('取消', 'Cancel')}</button>}
      {!hint && !picked && canMove(board, collect) && <button type="button" data-sol-action="collect" onClick={() => move(collect)}>{t('安全收牌', 'Collect safe cards')}</button>}
    </div>
    <dialog className="sol-dialog" ref={dialog} aria-label={title} onCancel={() => { setHelp(false); confirm(undefined) }}>
      <h2>{title}</h2>
      {help ? <>
        <p>{goal}</p>
        <p>{spider ? t('单张可接在任意花色大一点的牌下。整组移动时必须同花色且连续递减。空列可放任意可移动的牌组。', 'Place a card on any suit one rank higher. Move descending runs of one suit together. Empty columns take any movable run.')
          : t('每个空当能暂存一张牌。整组移动的上限是空闲空当数加一，每多一列空列就翻倍。作为目的地的空列不计入。', 'Each cell holds one card. You can move one card plus one per empty cell. Double this limit for each empty column except the destination.')}</p>
        <p>{spider ? t('所有列都有牌时可发下一排。同花色从 K 排到 A 自动收起，翻开的牌和发牌都能撤销。', 'Fill all columns before dealing. Suited K–A runs clear automatically. Undo also reverses deals and flips.')
          : t('安全的牌会自动归位。双击单张可直接归位或暂存到空当。收牌区不能取回，误操作可撤销。', 'Safe cards go home automatically. Double-tap a single card to send it home or to a cell. Use Undo to reverse a foundation move.')}</p>
        <p>{t('点选起始牌再点目标列，也可以拖动。按 H 查看提示，Ctrl + Z 撤销。', 'Tap a card then its destination, or drag. Press H for a hint or Ctrl + Z to undo.')}</p>
        <button type="button" onClick={() => setHelp(false)}>{t('继续游戏', 'Continue')}</button>
      </> : <>
        <p>{t('本局走法和撤销记录会清空。', 'Your current moves and undo history will be cleared.')}</p>
        <button type="button" onClick={() => confirm(undefined)}>{t('保留本局', 'Keep playing')}</button>
        <button type="button" data-sol-action="confirm" onClick={() => confirmation && reset(confirmation)}>{t('确认', 'Confirm')}</button>
      </>}
    </dialog>
  </section>
}
