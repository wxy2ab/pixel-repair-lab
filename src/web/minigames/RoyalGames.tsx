import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Locale } from '../../shared/types'
import { playGameSound } from '../challengeSound'
import { ContinueCampaign } from './MiniGameScreen'
import { computerMove, moveMarkers, opposite, RoyalMatch, type RoyalKind, type RoyalMove, type RoyalResult, type Side } from './royalRules'
import { BoardReview } from './BoardReview'
import { boardSlot, readScoreSheet, saveScoreSheet } from './boardSession'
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
const chessGuide: Record<string, [string, string]> = {
  k: ['沿任一方向走一格，不能走进对方的攻击范围。', 'Step one square in any direction. Stay out of check.'],
  q: ['沿横、竖或斜线移动，不能越子。', 'Move along any clear rank, file or diagonal.'],
  r: ['沿横线或竖线移动，不能越子。', 'Move any distance along a clear rank or file.'],
  b: ['沿斜线移动，始终停在同色格。', 'Move along clear diagonals, always on the same color.'],
  n: ['先走两格，再垂直转一格，可以越子。', 'Move two squares then one at a right angle. Knights can jump over pieces.'],
  p: ['直进一格，起步可进两格，斜前方吃子。', 'Advance one square or two on the first move. Capture diagonally forward.'],
}
const xiangqiGuide: Record<string, [string, string]> = {
  k: ['在九宫内横竖走一格，将帅不能照面。', 'Step straight within the palace. The generals must not face each other.'],
  a: ['在九宫内斜走一格。', 'Step one square diagonally within the palace.'],
  b: ['斜走两格，不能过河，中间不能有子。', 'Move two diagonally on your own bank. The midpoint must be clear.'],
  n: ['先直走一格再斜走一格，第一格不能有子。', 'Step straight then diagonally. A piece on the first point blocks the horse.'],
  r: ['沿横线或竖线移动，不能越子。', 'Move any distance along a clear rank or file.'],
  c: ['平时走直线，吃子时中间必须恰好隔一子。', 'Move straight. A capture requires exactly one intervening piece.'],
  p: ['每次前进一步，过河后也能横走一步。', 'Advance one step. After crossing the river, a sideways step is also legal.'],
}
const markerNames = {
  castle: ['易位', 'Castle'], enPassant: ['过路兵', 'En passant'], promotion: ['升变', 'Promote'],
  screen: ['炮架', 'Screen'], horse: ['蹩马腿', 'Horse block'], elephant: ['塞象眼', 'Elephant block'],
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

const coordinateMove = (move: RoyalMove) => move.from + move.to + ('promotion' in move ? move.promotion ?? '' : '')

function resumeRoyal(game: RoyalKind, slot: ReturnType<typeof boardSlot>, puzzle?: { fen: string; moves: number }) {
  const sheet = readScoreSheet(slot)
  if (!sheet || (puzzle && (!sheet.cpu || Math.ceil(sheet.moves.length / 2) >= puzzle.moves))) return
  try {
    // Replay the moves, not just the final diagram. Repetition, en passant and undo depend on the earlier positions.
    const match = new RoyalMatch(game, puzzle?.fen)
    for (const step of sheet.moves) {
      if (typeof step !== 'string' || !/^[a-i][0-9][a-i][0-9][qrbn]?$/.test(step)) return
      const move = match.play(step.slice(0, 2), step.slice(2, 4), step[4])
      if (coordinateMove(move) !== step || match.result()) return
    }
    if (match.engine.fen() !== sheet.position) return
    return { match, cpu: sheet.cpu, review: sheet.cpu && match.engine.turn() === 'b' ? undefined : sheet.review }
  } catch { return }
}

function RoyalBoard({ game, locale, level, onComplete }: RoyalGamesProps) {
  const puzzle = level === undefined ? undefined : (game === 'chess' ? chessMates : xiangqiMates)[level - 1]
  const slot = useMemo(() => boardSlot(game, level, puzzle), [game, level, puzzle])
  const [loaded] = useState(() => resumeRoyal(game, slot, puzzle))
  const [match, setMatch] = useState(() => loaded?.match ?? new RoyalMatch(game, puzzle?.fen))
  const [version, refresh] = useState(0)
  const [cpu, setCpu] = useState(loaded?.cpu ?? Boolean(puzzle))
  const [selected, select] = useState<string>()
  const [review, setReview] = useState(loaded?.review)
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
    const rows = engine.board()
    const occupied = new Map<string, Side>()
    for (const piece of rows.flat()) if (piece) occupied.set(piece.square, piece.color)
    return { rows, occupied, moves, result: match.result(), check: engine.isCheck(), claim: match.claimable(), announced }
  }, [match, version])
  const result = snapshot.result
  const solved = Boolean(puzzle && result?.winner === 'w' && (result.reason === 'mate' || result.reason === 'trapped'))
  const turns = Math.ceil(match.moves.length / 2)
  const expired = puzzle && turns >= puzzle.moves && !solved
  const offTurn = cpu && side === 'b', ended = drawn || Boolean(result) || Boolean(expired)
  useLayoutEffect(() => {
    saveScoreSheet(slot, ended || !match.moves.length ? undefined : {
      cpu, review, moves: match.moves.map(coordinateMove), position: match.engine.fen(),
    })
  }, [slot, match, version, cpu, review, ended])
  useEffect(() => { if (solved) onComplete?.() }, [solved, onComplete])
  const reviewing = review !== undefined
  const replay = useMemo(() => {
    if (review === undefined) return
    const { engine } = new RoyalMatch(game, match.moves[review].before)
    return { rows: engine.board(), side: engine.turn(), check: engine.isCheck() }
  }, [game, match, review])
  const displayed = replay ?? snapshot
  const visibleMoves = reviewing ? match.moves.slice(0, review) : match.moves
  const legal = snapshot.moves.filter(m => m.from === selected)
  const selectedPiece = selected && snapshot.rows.flat().find(piece => piece?.square === selected)?.type
  const markers = selected && selectedPiece ? moveMarkers(game, selected, selectedPiece, side, legal, snapshot.occupied) : undefined
  const last = visibleMoves.at(-1)
  const captures = visibleMoves.flatMap(m => m.captured ? [pieceName(m.captured, opposite(m.color))] : [])
  const previousPly = useRef(match.moves.length)
  useEffect(() => {
    if (match.moves.length > previousPly.current) {
      playGameSound(solved || (!puzzle && result?.winner && (!cpu || result.winner === 'w')) ? 'win'
        : expired || result?.winner ? 'lose' : snapshot.check ? 'activate' : match.moves.at(-1)?.captured ? 'pick' : 'action')
    }
    previousPly.current = match.moves.length
  }, [match, version, result, puzzle, cpu, solved, expired, snapshot.check])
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
    if (reviewing || ended || offTurn || promotionTo || offer || announcing) return
    setFocus(square)
    const options = legal.filter(m => m.to === square)
    if (options.length > 1) { promote(square); return }
    if (options.length) { play(square); return }
    select(selected !== square && snapshot.occupied.get(square) === side ? square : undefined)
  }
  function undo() {
    if (agreed) { setAgreed(undefined); update(); return }
    if (promotionTo || offer || announcing) { update(); return }
    match.undo()
    if (cpu && match.engine.turn() === 'b') match.undo()
    playGameSound('undo')
    update()
  }
  function restart() { setReview(undefined); setMatch(new RoyalMatch(game, puzzle?.fen)); setAgreed(undefined); update() }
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
  if (replay) headline = t('复盘 · ' + name(replay.side) + '行棋', 'Review · ' + name(replay.side) + ' to move')
  const files = west ? 'abcdefgh' : 'abcdefghi'
  return <section className="royal-game" data-testid="royal-game" data-game={game} aria-label={t(west ? '国际象棋对局' : '中国象棋对局', west ? 'Chess match' : 'Xiangqi match')}>
    <div className="royal-toolbar">
      {puzzle ? <strong>{t((west ? '白方' : '红方') + '先行，' + puzzle.moves + ' 步内取胜', (west ? 'White' : 'Red') + ' to win in ' + puzzle.moves)}
        {' · '}{turns}/{puzzle.moves}</strong> : <div role="group" aria-label={t('对弈模式', 'Opponent')} className="royal-mode">
        <button type="button" disabled={reviewing} aria-pressed={!cpu} onClick={() => { setCpu(false); update() }}>{t('本地双人', 'Two players')}</button>
        <button type="button" disabled={reviewing} aria-pressed={cpu} onClick={() => { setCpu(true); update() }}>{t('对战电脑', 'Play computer')}</button>
      </div>}
      <div className="royal-controls">
        <button type="button" disabled={reviewing || (!match.moves.length && !offer && !promotionTo && !agreed)} onClick={undo}>{t('悔棋', 'Undo')}</button>
        <button type="button" onClick={restart}>{t('重新开局', 'Restart')}</button>
      </div>
    </div>
    <div className="royal-layout">
      <div className={'royal-frame ' + (west ? 'royal-west' : 'royal-east')}>
        <div className="royal-board" ref={boardRef} role="group" aria-disabled={reviewing || undefined} aria-label={t('棋盘', 'Board')}>
          {!west && <RiverLines />}
          {displayed.rows.flatMap((row, r) => row.map((piece, c) => {
            const square = files[c] + (west ? 8 - r : 9 - r)
            const target = legal.some(m => m.to === square)
            const marker = markers?.get(square)
            const title = marker ? markerNames[marker][zh ? 0 : 1] : ''
            return <button type="button" className="royal-cell" key={square} data-square={square} data-dark={(c + r) % 2 === 1 || undefined}
              data-last={last && (last.from === square || last.to === square) || undefined} data-legal={target || undefined}
              data-capture={target && !!piece || undefined} data-check={displayed.check && piece?.type === 'k' && piece.color === (replay?.side ?? side) || undefined}
              aria-pressed={selected === square} tabIndex={focus === square ? 0 : -1}
              data-marker={marker}
              aria-label={`${square} · ${piece ? name(piece.color) + ' ' + pieceName(piece.type, piece.color) : t('空位', 'empty')}${target ? t(' · 可走', ' · legal move') : ''}${title ? ' · ' + title : ''}`}
              onFocus={() => setFocus(square)} onKeyDown={e => arrows(e, c, r)} onClick={() => choose(square)}>
              {west && c === 0 && <small aria-hidden="true" className="royal-rank">{8 - r}</small>}
              {west && r === 7 && <small aria-hidden="true" className="royal-file">{files[c]}</small>}
              {piece && <span aria-hidden="true" className={'royal-piece royal-' + piece.color}>
                {west ? chessGlyph[piece.type] : eastern[piece.type][piece.color === 'w' ? 0 : 1]}</span>}
              {marker && <span aria-hidden="true" className="royal-marker">{zh ? title
                : marker === 'castle' ? (c === 6 ? 'O-O' : 'O-O-O') : marker === 'enPassant' ? 'e.p.' : marker === 'promotion' ? '↑'
                : marker === 'screen' ? 'S' : '×'}</span>}
            </button>
          }))}
          {promotionTo && <div className="royal-choice royal-promotion" role="group" aria-label={t('兵升变', 'Promotion')}>
            <strong>{promotionTo} · {t('选择升变棋子', 'Choose a promotion')}</strong>
            {['q', 'r', 'b', 'n'].map(p => <button type="button" key={p} onClick={() => play(promotionTo, p)}>
              <span aria-hidden="true">{chessGlyph[p]}</span>{pieceName(p, side)}</button>)}
            <button type="button" onClick={() => promote(undefined)}>{t('取消', 'Cancel')}</button></div>}
        </div>
      </div>
      <aside className="royal-sidebar">
        <div className="royal-status" role="status" aria-live="polite" data-ended={ended && !reviewing || undefined}><span className={'royal-turn royal-' + (replay?.side ?? result?.winner ?? side)} />
          <strong>{headline}</strong></div>
        <p className="royal-instruction">{reviewing ? t('拖动进度条回看，当前棋局会保留。', 'Scrub through the moves without changing the game.')
          : ended ? t('可回看每步棋，或悔棋再试。', 'Review each move or undo to try again.')
          : offTurn ? t('电脑正在思考…', 'Computer is thinking…') : selectedPiece ? <>
            <b>{pieceName(selectedPiece, side)} · {new Set(legal.map(m => m.to)).size} {t('个落点', 'destinations')}</b>
            {(west ? chessGuide : xiangqiGuide)[selectedPiece][zh ? 0 : 1]}
            {markers && markers.size > 0 && <em>{[...markers].map(([at, mark]) => at + ' · ' + markerNames[mark][zh ? 0 : 1]).join('   ')}</em>}</>
          : cpu ? t('你执' + name('w').slice(0, 1) + '，点选棋子查看走法。', 'You play ' + name('w') + '. Select a piece to see its moves.')
          : t('点选自己的棋子，再点落点。', 'Select your piece, then its destination.')}</p>
        {solved && !reviewing && <ContinueCampaign />}
        <BoardReview locale={locale} length={match.moves.length} position={review}
          disabled={Boolean((offTurn && !ended) || promotionTo || offer || announcing)} onSeek={position => { select(undefined); setReview(position) }} />
        {!reviewing && !ended && !promotionTo && !offTurn && <div className="royal-draw">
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
        {visibleMoves.length > 0 && <div className="royal-log" aria-labelledby={id}><h3 id={id}>{t('最近着法', 'Recent moves')}</h3>
          <ol>{visibleMoves.slice(-6).map((m, i, recent) => {
            const ply = visibleMoves.length - recent.length + i
            return <li key={ply}><span>{Math.floor(ply / 2) + 1}{m.color === 'w' ? '.' : '…'}</span>
              <b>{'san' in m ? m.san : zh ? m.zh : m.iccs}</b></li>
          })}</ol>
          {captures.length > 0 && <p>{t('已吃子', 'Captures')} · {captures.length}
            {last?.captured && <> · {name(last.color)}{t('吃', ' took ')}{captures.at(-1)}</>}</p>}
        </div>}
        <details className="royal-rules"><summary>{t('对局规则', 'Playing rules')}</summary><p>{west
          ? t('支持王车易位、吃过路兵和四种升变。三次重复或五十回合无吃子、无兵步可申请和棋，五次重复或七十五回合自动和棋。', 'Castling, en passant and all four promotions are available. Claim a draw on three repetitions or 50 moves without a capture or pawn move. Five repetitions or 75 moves draw automatically.')
          : t('红先黑后，炮隔一子吃，马不可蹩腿，象不过河，将帅不可照面。无合法着法的一方输。重复局面会检查长将和长捉。', 'Red moves first. Cannons capture over one screen, horses can be blocked, elephants stay on their bank, and generals cannot face. A player with no legal move loses. Repetitions are checked for perpetual check or chase.')}</p>
          <details><summary>{t('软件许可', 'Software licenses')}</summary><pre>{west ? chessLicense : xiangqiLicense}</pre></details></details>
      </aside>
    </div>
  </section>
}

export default function RoyalGames(props: RoyalGamesProps) { return <RoyalBoard key={props.game + (props.level ?? '')} {...props} /> }
