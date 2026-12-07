import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Locale } from '../../shared/types'
import { computerMove, goGroup, goScore, GO_SIZE, GOMOKU_SIZE, KOMI, passGo, placeStone, type StoneGame, type StoneMatch } from './stoneRules'
import { openStonePuzzle, solvedStonePuzzle, stonePuzzles } from './stoneCampaign'
import { inGoal, starEdges, starMoves, starPoints, startCamp, type Side } from './starCheckers'
import './stone-games.css'

type Props = { game: StoneGame; locale: Locale; level?: number; onComplete?: () => void }
type Point = { x: number; y: number; row: number; col: number }
function squarePoints(size: number): Point[] {
  return Array.from({ length: size ** 2 }, (_, i) => {
    const row = Math.floor(i / size), col = i % size
    return { row, col, x: (col + .5) / size, y: (row + .5) / size }
  })
}
const layouts = { go: squarePoints(GO_SIZE), gomoku: squarePoints(GOMOKU_SIZE), halma: starPoints }
const tips = {
  gomoku: ['黑方先手。横、竖或斜向连成五子或更多即胜。', 'Black plays first. Connect five or more stones horizontally, vertically or diagonally to win.'],
  go: ['黑方先手。围住一串棋子的所有气即可提子。禁止自杀和立即回提同一劫。双方连续停着后数子，白方贴 6.5 点。', 'Black plays first. Capture a connected group by closing all its liberties. Suicide and immediate ko recapture are illegal. Two passes start area scoring. White receives 6.5 komi.'],
  halma: ['蓝方从下方出发，橙方从上方出发。可走相邻一孔，或跳过任意一子连续跳。点选己方棋子，再点标出的落点。十子全部进入对营即胜。', 'Blue starts at the bottom and orange at the top. Step to an adjacent hole or chain jumps over single pieces of either color. Select a piece, then a marked landing. Bring all ten pieces into the opposite camp to win.'],
}

function BoardLines({ game, last }: { game: StoneGame; last: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const star = game === 'halma', w = 800, h = star ? 895 : 800
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const points = layouts[game]
    const line = (a: Point, b: Point) => { ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h) }
    const dot = (p: Point, radius: number, color: string) => {
      ctx.beginPath(); ctx.arc(p.x * w, p.y * h, radius, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill()
    }
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = star ? '#526c6b80' : '#503619b5'
    ctx.lineWidth = star ? 1.7 : 1.6
    ctx.beginPath()
    if (star) {
      starEdges.forEach((edges, i) => edges.forEach(({ step }) => {
        if (step !== undefined && step > i) line(points[i], points[step])
      }))
      ctx.stroke()
      for (const p of points) {
        const camp = startCamp(p.row)
        dot(p, 10, camp === 1 ? '#367a9a' : camp === 2 ? '#b9673f' : '#687876')
        dot(p, 6.5, camp === 1 ? '#9ed5e8' : camp === 2 ? '#e8b496' : '#becebf')
      }
      if (last.length > 1) {
        ctx.beginPath(); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = '#1f6674'
        ctx.setLineDash([7, 7])
        for (let i = 1; i < last.length; i++) line(points[last[i - 1]], points[last[i]])
        ctx.stroke(); ctx.setLineDash([])
      }
    } else {
      const size = game === 'go' ? GO_SIZE : GOMOKU_SIZE
      for (let i = 0; i < size; i++) {
        line(points[i], points[(size - 1) * size + i])
        line(points[i * size], points[i * size + size - 1])
      }
      ctx.stroke()
      const marks = game === 'go' ? [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]]
        : [3, 7, 11].flatMap(y => [3, 7, 11].map(x => [x, y]))
      for (const [x, y] of marks) dot(points[y * size + x], game === 'go' ? 5.7 : 4, '#523e29')
    }
  }, [game, last, h, star])
  return <canvas ref={ref} width={w} height={h} aria-hidden="true" />
}

export default function StoneGames(props: Props) {
  return <MatchView key={props.game + (props.level ?? '')} {...props} />
}

function MatchView({ game, locale, level, onComplete }: Props) {
  const zh = locale === 'zh', star = game === 'halma', isGo = game === 'go'
  const puzzle = level === undefined ? undefined : stonePuzzles[game][level - 1]
  const boardRef = useRef<HTMLDivElement>(null)
  const [history, setHistory] = useState(() => [openStonePuzzle(game, puzzle)])
  const [cpu, setCpu] = useState(Boolean(puzzle && !star))
  const [selected, setSelected] = useState<number | null>(null)
  const [focus, setFocus] = useState(Math.floor(layouts[game].length / 2))
  const [error, setError] = useState<'occupied' | 'ko' | 'illegal' | 'suicide' | ''>('')
  const [dead, setDead] = useState<Set<number>>(new Set())
  const [zoom, setZoom] = useState(false)
  const match = history[history.length - 1]
  const turns = puzzle && star ? history.length - 1 : Math.ceil((history.length - 1) / 2)
  const solved = Boolean(puzzle && solvedStonePuzzle(match, puzzle))
  const expired = Boolean(puzzle && turns >= puzzle.moves && !solved)
  useEffect(() => { if (solved) onComplete?.() }, [solved, onComplete])
  const scoring = isGo && match.passes === 2
  const thinking = cpu && match.turn === 2 && match.winner === null && !scoring && !solved && !expired
  const points = layouts[game]
  const choices = useMemo(() => selected === null ? new Map<number, number[]>() : starMoves(match.cells, selected), [match, selected])
  const result = useMemo(() => scoring ? goScore(match.cells, dead) : undefined, [match, scoring, dead])
  const name = (side: Side) => star ? (side === 1 ? (zh ? '蓝方' : 'Blue') : (zh ? '橙方' : 'Orange'))
    : (side === 1 ? (zh ? '黑方' : 'Black') : (zh ? '白方' : 'White'))
  const pointName = (p: Point) => (star ? String(p.row + 1) + '·' + String(p.col + 1)
    : String.fromCharCode(65 + p.col) + (Math.sqrt(points.length) - p.row))
  useEffect(() => {
    if (!thinking) return
    const timer = window.setTimeout(() => {
      const next = computerMove(match)
      setHistory(previous => previous[previous.length - 1] === match ? [...previous, next] : previous)
    }, 220)
    return () => window.clearTimeout(timer)
  }, [thinking, match])

  function clearSelection() { setSelected(null); setError(''); setDead(new Set()) }
  function record(next: StoneMatch) {
    clearSelection()
    setHistory(previous => previous[previous.length - 1] === match ? [...previous, next] : previous)
  }
  function choose(at: number) {
    setFocus(at)
    if (scoring) {
      if (match.cells[at]) {
        const group = goGroup(match.cells, at).stones
        setDead(old => {
          const fresh = new Set(old)
          for (const stone of group) { if (old.has(at)) fresh.delete(stone); else fresh.add(stone) }
          return fresh
        })
      }
      return
    }
    if (thinking || solved || expired || match.winner !== null) return
    if (star && match.cells[at] === match.turn) {
      setSelected(selected === at ? null : at); setError(''); return
    }
    const move = placeStone(match, at, selected ?? undefined)
    if ('error' in move) setError(move.error)
    else record(puzzle && star ? { ...move.next, turn: 1 } : move.next)
  }
  function undo() {
    let i = history.length - 2
    while (cpu && i > 0 && history[i].turn !== 1) i--
    if (i >= 0) { clearSelection(); setHistory(history.slice(0, i + 1)) }
  }
  function arrow(event: KeyboardEvent<HTMLButtonElement>, at: number) {
    const dir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (!dir[event.key]) return
    event.preventDefault()
    const [dx, dy] = dir[event.key], current = points[at]
    let best = at, weight = Infinity
    for (const [i, p] of points.entries()) {
      const x = p.x - current.x, y = p.y - current.y
      const advance = x * dx + y * dy, lateral = Math.abs(x * dy - y * dx)
      const cost = advance + lateral * 2
      if (advance > .001 && lateral < advance && cost < weight) { weight = cost; best = i }
    }
    setFocus(best); boardRef.current?.querySelector<HTMLButtonElement>('[data-point="' + best + '"]')?.focus()
  }
  const errorText = { occupied: [ '这里已有棋子。', 'That point is occupied.' ],
    ko: ['此处是劫，不能立刻回提。', 'Ko prevents an immediate recapture.'],
    suicide: ['这步会使己方棋串无气。', 'This move would leave your group without a liberty.'],
    illegal: ['先选己方棋子，再选择标出的落点。', 'Select your piece, then choose a marked landing.'] }
  const side = name(match.turn)
  const status = solved ? (zh ? '本关完成' : 'Puzzle solved') : expired ? (zh ? '步数用完，可悔棋再试' : 'Out of moves. Undo to retry.')
    : result ? (zh ? '数子结果' : 'Area score') : match.winner === 0 ? (zh ? '和局' : 'Draw')
    : match.winner ? name(match.winner) + (zh ? '获胜' : ' wins')
    : thinking ? (zh ? '电脑思考中…' : 'Computer is thinking…') : (zh ? side + '回合' : side + ' to move')
  const flag = result ? result.black > result.white ? 1 : 2 : match.winner || match.turn
  const size = isGo ? GO_SIZE : GOMOKU_SIZE
  return <section className={'stone-game' + (star ? ' stone-star' : '')}>
    <div className="stone-viewport">
      <div ref={boardRef} className={'stone-surface' + (zoom ? ' stone-zoom' : '')} role="group" aria-label={zh ? '棋盘' : 'Board'}>
        <BoardLines game={game} last={match.last} />
        {points.map((p, i) => {
          const cell = match.cells[i], target = choices.has(i), coord = pointName(p)
          const label = cell ? name(cell) : target ? (zh ? '可达' : 'Landing') : (zh ? '空位' : 'Empty')
          const mark = star ? match.last.at(-1) === i : match.last.includes(i)
          return <button type="button" key={i} data-point={i} data-side={cell} className={'stone-point' +
            (selected === i ? ' stone-selected' : '') + (target ? ' stone-target' : '') + (mark ? ' stone-last' : '') + (dead.has(i) ? ' stone-dead' : '')}
            style={{ left: p.x * 100 + '%', top: p.y * 100 + '%', width: 100 / (star ? 13.4 : size) + '%',
              height: 100 / (star ? 17.3 : size) + '%' }} aria-label={coord + ' · ' + label}
            tabIndex={focus === i ? 0 : -1} onKeyDown={e => arrow(e, i)} onFocus={() => setFocus(i)} onClick={() => choose(i)}>
            {cell ? <span className="stone-piece" /> : target ? <span className="stone-destination" /> : null}</button>
        })}
      </div>
    </div>
    <div className="stone-controls">
      {puzzle ? <div className="stone-guide">
        <strong>{isGo ? (zh ? '黑方至少提 ' + puzzle.capture + ' 子' : 'Capture at least ' + puzzle.capture + ' white stones')
          : star ? (zh ? '送全部蓝子入对营' : 'Bring all blue pieces into the far camp') : (zh ? '黑方连成五子' : 'Make five in a row as Black')}</strong>
        <div>{zh ? '已用步数 ' : 'Moves used '}{turns} / {puzzle.moves}</div></div> : <div className="stone-mode" role="group" aria-label={zh ? '对手' : 'Opponent'}>
        {[false, true].map(ai => <button type="button" key={String(ai)} aria-pressed={cpu === ai} onClick={() => { clearSelection(); setCpu(ai) }}>
          {ai ? (zh ? '对电脑' : 'Vs computer') : (zh ? '本地双人' : 'Two players')}</button>)}
      </div>}
      <div className="stone-score" aria-live="polite"><span className={'stone-token side-' + flag} aria-hidden="true" /><strong>{status}</strong>
        {result && <p>{name(1)} {result.black} · {name(2)} {result.white}<br />{name(flag)}{zh ? '获胜' : ' wins'}</p>}
        {isGo && !scoring && <p>{zh ? '提子' : 'Captured'} · {name(1)} {match.captures[0]} / {name(2)} {match.captures[1]}
          {match.passes === 1 && <><br />{zh ? '上家已停着' : 'Previous player passed'}</>}</p>}
        {star && <p>{zh ? '已入营' : 'In camp'} · {[1, 2].map(s => name(s as Side) + ' ' + match.cells.filter((v, i) => v === s && inGoal(i, s as Side)).length + '/10').join(' · ')}</p>}
      </div>
      {error && <p className="stone-error" role="status">{errorText[error][zh ? 0 : 1]}</p>}
      <p className="stone-guide">{scoring ? (zh ? '点选双方认可的死子，整串标记后会重新计分。有争议时可以继续对局。' : 'Select agreed dead groups to update the area score. Resume play to settle disputed groups.')
        : puzzle && star ? (zh ? '橙子固定，可用双方棋子搭桥。连续跳算一步。' : 'The orange pieces stay in place. Jump across either color. A chain of jumps counts as one move.')
        : puzzle && isGo ? (zh ? '收紧白棋的气，达到本关提子数。' : 'Close the liberties of white groups to meet the capture target.')
        : tips[game][zh ? 0 : 1]}</p>
      {scoring && <small>{zh ? '白贴' : 'White komi'} {KOMI}</small>}
      <div className="stone-actions">
        {isGo && !puzzle && (scoring ? <button type="button" onClick={() => { clearSelection(); setHistory(history.slice(0, -2)) }}>{zh ? '继续对局' : 'Resume play'}</button>
          : <button type="button" disabled={thinking} onClick={() => record(passGo(match))}>{zh ? '停着' : 'Pass'}</button>)}
        <button type="button" disabled={history.length === 1} onClick={undo}>{zh ? '悔棋' : 'Undo'}</button>
        <button type="button" onClick={() => { clearSelection(); setHistory([openStonePuzzle(game, puzzle)]) }}>{zh ? '重新开始' : 'Restart'}</button>
        <button type="button" className="stone-zoom-button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? (zh ? '棋盘适屏' : 'Fit board') : (zh ? '放大棋盘' : 'Enlarge board')}</button>
      </div>
    </div>
  </section>
}
