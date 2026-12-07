import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Locale } from '../../shared/types'
import { computerMove, opposite, RoyalMatch, type RoyalKind, type RoyalResult, type Side } from './royalRules'
import chessMates from './puzzles/chess.json' with { type: 'json' }
import xiangqiMates from './puzzles/xiangqi.json' with { type: 'json' }
import chessLicense from 'chess.js/LICENSE?raw'
import xiangqiLicense from '@weshell/xiangqi.js/LICENSE?raw'
import './royal-games.css'

export type RoyalGamesProps = { game: RoyalKind; locale: Locale; level?: number; onComplete?: () => void }
const chessNames: Record<string, [string, string]> = { k: ['王', 'king'], q: ['后', 'queen'], r: ['车', 'rook'],
  b: ['象', 'bishop'], n: ['马', 'knight'], p: ['兵', 'pawn'] }
const chessGlyph: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟︎' }
const eastern: Record<string, [string, string, string]> = {
  k: ['帅', '将', 'general'], a: ['仕', '士', 'advisor'], b: ['相', '象', 'elephant'],
  n: ['马', '马', 'horse'], r: ['车', '车', 'chariot'], c: ['炮', '砲', 'cannon'], p: ['兵', '卒', 'soldier'],
}
const reasonText: Record<RoyalResult['reason'], [string, string]> = {
  mate: ['将死', 'Checkmate'], trapped: ['困毙', 'No legal move'], stalemate: ['逼和', 'Stalemate'],
  material: ['子力不足', 'Insufficient material'], repetition: ['重复局面', 'Repetition'],
  quiet: ['自然限着', 'Move limit'], longCheck: ['长将判负', 'Perpetual check'], longChase: ['长捉判负', 'Perpetual chase'],
}

function RiverLines() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen) return
    pen.clearRect(0, 0, 900, 1000)
    pen.strokeStyle = '#77502e'
    pen.lineWidth = 2.4
    const line = (x: number, y: number, x2: number, y2: number) => {
      pen.moveTo(50 + x * 100, 50 + y * 100); pen.lineTo(50 + x2 * 100, 50 + y2 * 100)
    }
    pen.beginPath()
    for (let rank = 0; rank < 10; rank++) line(0, rank, 8, rank)
    for (let file = 0; file < 9; file++) {
      if (file === 0 || file === 8) line(file, 0, file, 9)
      else { line(file, 0, file, 4); line(file, 5, file, 9) }
    }
    for (const base of [0, 7]) { line(3, base, 5, base + 2); line(5, base, 3, base + 2) }
    for (const rank of [2, 3, 6, 7]) {
      for (const file of (rank === 2 || rank === 7 ? [1, 7] : [0, 2, 4, 6, 8])) {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          if (file + sx < 0 || file + sx > 8) continue
          line(file + .07 * sx, rank + .18 * sy, file + .07 * sx, rank + .07 * sy)
          line(file + .07 * sx, rank + .07 * sy, file + .18 * sx, rank + .07 * sy)
        }
      }
    }
    pen.stroke()
    pen.strokeRect(44, 44, 812, 912)
  }, [])
  return <><canvas className="royal-river-lines" ref={canvas} width={900} height={1000} aria-hidden="true" />
    <div aria-hidden="true" className="royal-river-name"><span>楚 河</span><span>汉 界</span></div></>
}

function RoyalBoard({ game, locale, level, onComplete }: RoyalGamesProps) {
  const puzzle = level === undefined ? undefined : (game === 'chess' ? chessMates : xiangqiMates)[level - 1]
  const [match, setMatch] = useState(() => new RoyalMatch(game, puzzle?.fen))
  const [version, refresh] = useState(0)
  const [cpu, setCpu] = useState(Boolean(puzzle))
  const [selected, select] = useState<string>()
  const [promotionTo, promote] = useState<string>()
  const [offer, setOffer] = useState<Side>()
  const [announcing, setAnnouncing] = useState(false)
  const [agreed, setAgreed] = useState<'agreement' | 'repetition' | 'quiet'>()
  const [focus, setFocus] = useState(game === 'chess' ? 'e2' : 'e3')
  const boardRef = useRef<HTMLDivElement>(null)
  const id = useId(), west = game === 'chess', zh = locale === 'zh'
  const t = (cn: string, en: string) => zh ? cn : en
  const name = (side: Side) => side === 'b' ? t('黑方', 'Black') : west ? t('白方', 'White') : t('红方', 'Red')
  const pieceName = (type: string, side: Side) => west ? chessNames[type][zh ? 0 : 1] : eastern[type][zh ? (side === 'w' ? 0 : 1) : 2]
  const side = match.engine.turn()
  const drawn = Boolean(agreed)
  const snapshot = useMemo(() => {
    const engine = match.engine
    const moves = match.legal()
    const announced = moves.flatMap(move => {
      const reason = match.claimWith(move)
      return reason && 'san' in move ? [{ move, reason }] : []
    })
    return { rows: engine.board(), moves, result: match.result(), check: engine.isCheck(), claim: match.claimable(), announced }
  }, [match, version])
  const result = snapshot.result
  const solved = Boolean(puzzle && result?.winner === 'w' && (result.reason === 'mate' || result.reason === 'trapped'))
  const turns = Math.ceil(match.moves.length / 2)
  const expired = puzzle && turns >= puzzle.moves && !solved
  const offTurn = cpu && side === 'b', ended = drawn || Boolean(result) || Boolean(expired)
  useEffect(() => { if (solved) onComplete?.() }, [solved, onComplete])
  const legal = snapshot.moves.filter(m => m.from === selected)
  const last = match.moves.at(-1)
  function update() { select(undefined); promote(undefined); setOffer(undefined); setAnnouncing(false); refresh(v => v + 1) }
  useEffect(() => {
    if (!offTurn || ended) return
    const timer = window.setTimeout(() => {
      if (snapshot.claim) { setAgreed(snapshot.claim); return }
      if (snapshot.announced.length) { setAgreed(snapshot.announced[0].reason); return }
      const move = computerMove(match)
      if (move) { match.play(move.from, move.to, 'promotion' in move ? move.promotion : undefined); update() }
    }, 280)
    return () => window.clearTimeout(timer)
  }, [match, version, offTurn, ended, snapshot])
  function play(to: string, promotion?: string) {
    if (!selected) return
    match.play(selected, to, promotion)
    setFocus(to)
    update()
  }
  function choose(square: string) {
    if (ended || offTurn || promotionTo || offer || announcing) return
    setFocus(square)
    const options = legal.filter(m => m.to === square)
    if (options.length > 1) { promote(square); return }
    if (options.length) { play(square); return }
    select(selected !== square && snapshot.moves.some(m => m.from === square) ? square : undefined)
  }
  function undo() {
    if (agreed) { setAgreed(undefined); update(); return }
    if (promotionTo || offer || announcing) { update(); return }
    match.undo()
    if (cpu && match.engine.turn() === 'b') match.undo()
    update()
  }
  function restart() { setMatch(new RoyalMatch(game, puzzle?.fen)); setAgreed(undefined); update() }
  function arrows(e: KeyboardEvent<HTMLButtonElement>, col: number, row: number) {
    const shifts: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const change = shifts[e.key]
    if (!change) return
    e.preventDefault()
    const c = col + change[0], r = row + change[1]
    if (c < 0 || r < 0 || c >= (west ? 8 : 9) || r >= (west ? 8 : 10)) return
    const destination = String.fromCharCode(97 + c) + (west ? 8 - r : 9 - r)
    setFocus(destination)
    boardRef.current?.querySelector<HTMLButtonElement>(`[data-square="${destination}"]`)?.focus()
  }
  let headline = t(`${name(side)}行棋`, `${name(side)} to move`)
  if (result || agreed) {
    const detail = agreed === 'agreement' ? t('双方同意', 'by agreement') : reasonText[(agreed || result!.reason) as RoyalResult['reason']][zh ? 0 : 1]
    headline = `${result?.winner ? t(name(result.winner) + '胜', name(result.winner) + ' wins') : t('和棋', 'Draw')} · ${detail}`
  } else if (snapshot.check) headline += t(' · 将军', ' · Check')
  if (expired && !result) headline = t('步数已用完，可悔棋再试。', 'Move limit reached. Undo to try again.')
  const files = west ? 'abcdefgh' : 'abcdefghi'
  return <section className="royal-game" data-testid="royal-game" data-game={game} aria-label={t(west ? '国际象棋对局' : '中国象棋对局', west ? 'Chess match' : 'Xiangqi match')}>
    <div className="royal-toolbar">
      {puzzle ? <strong>{t((west ? '白方' : '红方') + '先行，' + puzzle.moves + ' 步内取胜', (west ? 'White' : 'Red') + ' to win in ' + puzzle.moves)}
        {' · '}{turns}/{puzzle.moves}</strong> : <div role="group" aria-label={t('对弈模式', 'Opponent')} className="royal-mode">
        <button type="button" aria-pressed={!cpu} onClick={() => { setCpu(false); update() }}>{t('本地双人', 'Two players')}</button>
        <button type="button" aria-pressed={cpu} onClick={() => { setCpu(true); update() }}>{t('对战电脑', 'Play computer')}</button>
      </div>}
      <div className="royal-controls">
        <button type="button" disabled={!match.moves.length && !offer && !promotionTo && !agreed} onClick={undo}>{t('悔棋', 'Undo')}</button>
        <button type="button" onClick={restart}>{t('重新开局', 'Restart')}</button>
      </div>
    </div>
    <div className="royal-layout">
      <div className={'royal-frame ' + (west ? 'royal-west' : 'royal-east')}>
        <div className="royal-board" ref={boardRef} role="group" aria-label={t('棋盘', 'Board')}>
          {!west && <RiverLines />}
          {snapshot.rows.flatMap((row, r) => row.map((piece, c) => {
            const square = files[c] + (west ? 8 - r : 9 - r)
            const target = legal.some(m => m.to === square)
            return <button type="button" className="royal-cell" key={square} data-square={square} data-dark={(c + r) % 2 === 1 || undefined}
              data-last={last && (last.from === square || last.to === square) || undefined} data-legal={target || undefined}
              data-capture={target && !!piece || undefined} data-check={snapshot.check && piece?.type === 'k' && piece.color === side || undefined}
              aria-pressed={selected === square} tabIndex={focus === square ? 0 : -1}
              aria-label={`${square} · ${piece ? name(piece.color) + ' ' + pieceName(piece.type, piece.color) : t('空位', 'empty')}${target ? t(' · 可走', ' · legal move') : ''}`}
              onFocus={() => setFocus(square)} onKeyDown={e => arrows(e, c, r)} onClick={() => choose(square)}>
              {west && c === 0 && <small aria-hidden="true" className="royal-rank">{8 - r}</small>}
              {west && r === 7 && <small aria-hidden="true" className="royal-file">{files[c]}</small>}
              {piece && <span aria-hidden="true" className={'royal-piece royal-' + piece.color}>
                {west ? chessGlyph[piece.type] : eastern[piece.type][piece.color === 'w' ? 0 : 1]}</span>}
            </button>
          }))}
        </div>
      </div>
      <aside className="royal-sidebar">
        <div className="royal-status" role="status" aria-live="polite"><span className={'royal-turn royal-' + (result?.winner ?? side)} />
          <strong>{headline}</strong></div>
        <p className="royal-instruction">{ended ? t('可以悔棋复盘，或重新开局。', 'Undo to review the position, or start a new match.')
          : offTurn ? t('电脑正在思考…', 'Computer is thinking…') : selected ? t('点选标出的落点。', 'Choose a highlighted destination.')
          : cpu ? t('你执' + name('w').slice(0, 1) + '，点选棋子查看走法。', 'You play ' + name('w') + '. Select a piece to see its moves.')
          : t('点选自己的棋子，再点落点。', 'Select your piece, then its destination.')}</p>
        {promotionTo && <div className="royal-choice" role="group" aria-label={t('兵升变', 'Promotion')}>
          <strong>{t('选择升变棋子', 'Choose a promotion')}</strong>
          {['q', 'r', 'b', 'n'].map(p => <button type="button" key={p} onClick={() => play(promotionTo, p)}>{pieceName(p, side)}</button>)}
          <button type="button" onClick={() => promote(undefined)}>{t('取消', 'Cancel')}</button></div>}
        {!ended && !promotionTo && !offTurn && <div className="royal-draw">
          {!offer && (snapshot.claim ? <button type="button" onClick={() => { setAgreed(snapshot.claim); update() }}>{t('申请和棋', 'Claim draw')}</button>
            : snapshot.announced.length > 0 && (announcing ? <div className="royal-choice" role="group" aria-label={t('预告着法', 'Intended move')}>
              <strong>{t('选定申请和棋的预告着法', 'Declare the move for your draw claim')}</strong>
              {snapshot.announced.map(({ move, reason }) => <button type="button" key={move.san} onClick={() => { setAgreed(reason); update() }}>{move.san}</button>)}
              <button type="button" onClick={() => setAnnouncing(false)}>{t('取消', 'Cancel')}</button></div>
              : <button type="button" onClick={() => setAnnouncing(true)}>{t('预告着法申请和棋', 'Claim draw with a move')}</button>))}
          {!cpu && !announcing && (offer ? <><strong>{t(name(offer) + '提和', name(offer) + ' offers a draw')}</strong>
            <button type="button" onClick={() => { setAgreed('agreement'); update() }}>{t('接受和棋', 'Accept draw')}</button>
            <button type="button" onClick={() => setOffer(undefined)}>{t('继续对局', 'Decline')}</button></>
            : <button type="button" onClick={() => setOffer(side)}>{t('提和', 'Offer draw')}</button>)}</div>}
        {match.moves.length > 0 && <div className="royal-log" aria-labelledby={id}><h3 id={id}>{t('最近着法', 'Recent moves')}</h3>
          <ol>{match.moves.slice(-6).map((m, i, recent) => {
            const ply = match.moves.length - recent.length + i
            return <li key={ply}><span>{Math.floor(ply / 2) + 1}{m.color === 'w' ? '.' : '…'}</span>
              <b>{'san' in m ? m.san : zh ? m.zh : m.iccs}</b></li>
          })}</ol></div>}
        <details className="royal-rules"><summary>{t('对局规则', 'Playing rules')}</summary><p>{west
          ? t('支持王车易位、吃过路兵和四种升变。三次重复或五十回合无吃子、无兵步可申请和棋，五次重复或七十五回合自动和棋。', 'Castling, en passant and all four promotions are available. Claim a draw on three repetitions or 50 moves without a capture or pawn move. Five repetitions or 75 moves draw automatically.')
          : t('红先黑后，炮隔一子吃，马不可蹩腿，象不过河，将帅不可照面。无合法着法的一方输。重复局面会检查长将和长捉。', 'Red moves first. Cannons capture over one screen, horses can be blocked, elephants stay on their bank, and generals cannot face. A player with no legal move loses. Repetitions are checked for perpetual check or chase.')}</p>
          <details><summary>{t('软件许可', 'Software licenses')}</summary><pre>{west ? chessLicense : xiangqiLicense}</pre></details></details>
      </aside>
    </div>
  </section>
}

export default function RoyalGames(props: RoyalGamesProps) { return <RoyalBoard key={props.game + (props.level ?? '')} {...props} /> }
