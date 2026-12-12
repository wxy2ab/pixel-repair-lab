import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Locale } from '../../shared/types'
import { playGameSound } from '../challengeSound'
import { ContinueCampaign } from './MiniGameScreen'
import { computerMove, goArea, goGroup, gomokuThreats, GO_SIZE, GOMOKU_SIZE, KOMI, longestGomokuLine, passGo, placeStone, type StoneGame, type StoneMatch } from './stoneRules'
import { openStonePuzzle, solvedStonePuzzle, stonePuzzles, type StonePuzzle } from './stoneCampaign'
import { inGoal, nextStarLandings, starEdges, starMoves, starPoints, startCamp, type Side } from './starCheckers'
import { BoardReview } from './BoardReview'
import { boardSlot, readScoreSheet, saveScoreSheet } from './boardSession'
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
  go: ['点棋子查看整串的气。围住所有气即可提子。禁止自杀和立即回提同一劫。双方连续停着后数子，白方贴 6.5 点。', 'Tap a stone to see its group’s liberties. Close all liberties to capture. Suicide and immediate ko recapture are illegal. Two passes start area scoring. White receives 6.5 komi.'],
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

const stonePosition = (match: StoneMatch) => JSON.stringify([match.cells.join(''), match.turn, match.captures, match.passes])

function resumeStones(game: StoneGame, slot: ReturnType<typeof boardSlot>, puzzle?: StonePuzzle) {
  const sheet = readScoreSheet(slot)
  const star = game === 'halma'
  if (!sheet || (puzzle && (sheet.cpu !== !star || (star ? sheet.moves.length : Math.ceil(sheet.moves.length / 2)) >= puzzle.moves))) return
  const history = [openStonePuzzle(game, puzzle)]
  for (const path of sheet.moves) {
    const previous = history.at(-1)!
    if (!Array.isArray(path) || path.length > previous.cells.length ||
      path.some(i => !Number.isInteger(i) || i < 0 || i >= previous.cells.length) || previous.passes === 2) return
    if (!path.length) {
      if (game === 'go' && (!puzzle || previous.turn === 2)) history.push(passGo(previous))
      else if (star && !puzzle && previous.turn === 2) {
        const skipped = computerMove(previous)
        if (skipped.last.length || skipped.turn === previous.turn) return
        history.push(skipped)
      } else return
      continue
    }
    if (star) {
      if (path.length < 2 || (path.length > 2 && starEdges[path[0]].some(edge => edge.step === path[1]))) return
      for (let i = 1; i < path.length; i++) {
        if (!nextStarLandings(previous.cells, path.slice(0, i)).has(path[i])) return
      }
    } else if (path.length !== 1) return
    const move = placeStone(previous, path[path.length - 1], star ? path[0] : undefined)
    if ('error' in move || move.next.winner !== null || (puzzle && solvedStonePuzzle(move.next, puzzle))) return
    if (star) {
      move.next.last = path
      if (puzzle) move.next.turn = 1
    }
    history.push(move.next)
  }
  const current = history.at(-1)!
  if (stonePosition(current) !== sheet.position) return
  // Go scoring remains editable until the players restart or resume play.
  const dead = new Set<number>()
  if (current.passes === 2 && Array.isArray(sheet.dead)) {
    for (const i of sheet.dead) {
      if (!Number.isInteger(i) || !current.cells[i] || dead.has(i)) continue
      for (const point of goGroup(current.cells, i).stones) dead.add(point)
    }
  }
  const pending = sheet.cpu && current.turn === 2 && current.passes < 2
  return { history, dead, cpu: sheet.cpu, assist: sheet.assist === true && !(puzzle && game === 'gomoku'), review: pending ? undefined : sheet.review }
}

function MatchView({ game, locale, level, onComplete }: Props) {
  const zh = locale === 'zh', star = game === 'halma', isGo = game === 'go'
  const puzzle = level === undefined ? undefined : stonePuzzles[game][level - 1]
  const boardRef = useRef<HTMLDivElement>(null)
  const slot = useMemo(() => boardSlot(game, level, puzzle), [game, level, puzzle])
  const [loaded] = useState(() => resumeStones(game, slot, puzzle))
  const [history, setHistory] = useState(() => loaded?.history ?? [openStonePuzzle(game, puzzle)])
  const [cpu, setCpu] = useState(loaded?.cpu ?? Boolean(puzzle && !star))
  const [selected, setSelected] = useState<number | null>(null)
  const [focus, setFocus] = useState(Math.floor(layouts[game].length / 2))
  const [error, setError] = useState<'occupied' | 'ko' | 'illegal' | 'suicide' | ''>('')
  const [dead, setDead] = useState(() => loaded?.dead ?? new Set<number>())
  const [zoom, setZoom] = useState(false)
  const [assist, setAssist] = useState(loaded?.assist ?? false)
  const [trial, setTrial] = useState<StoneMatch>()
  const [hops, setHops] = useState<number[]>([])
  const [review, setReview] = useState(loaded?.review)
  const reviewing = review !== undefined
  const ply = review ?? history.length - 1
  const match = history[ply]
  const turns = puzzle && star ? ply : Math.ceil(ply / 2)
  const live = history[history.length - 1]
  const solved = Boolean(puzzle && solvedStonePuzzle(live, puzzle))
  const expired = Boolean(puzzle && turns >= puzzle.moves && !solved)
  useLayoutEffect(() => {
    const liveTurns = star ? history.length - 1 : Math.ceil((history.length - 1) / 2)
    const finished = live.winner !== null || solved || (puzzle && liveTurns >= puzzle.moves)
    saveScoreSheet(slot, history.length === 1 || finished ? undefined : {
      cpu, review, assist, dead: [...dead], moves: history.slice(1).map(step => step.last), position: stonePosition(live),
    })
  }, [slot, star, history, live, solved, puzzle, cpu, review, assist, dead])
  useEffect(() => { if (solved) onComplete?.() }, [solved, onComplete])
  const scoring = isGo && match.passes === 2
  const previousLength = useRef(history.length)
  useEffect(() => {
    if (history.length > previousLength.current) {
      const current = history.at(-1)!, before = history.at(-2)!
      const captured = current.captures.some((count, i) => count > before.captures[i])
      playGameSound(solved || (!puzzle && current.winner && (!cpu || current.winner === 1)) ? 'win'
        : expired || current.winner ? 'lose' : captured || (star && current.last.length > 2) ? 'pick' : 'action')
    }
    previousLength.current = history.length
  }, [history, solved, expired, star, cpu, puzzle])
  const thinking = !reviewing && cpu && match.turn === 2 && match.winner === null && !scoring && !solved && !expired
  const points = layouts[game]
  const choices = useMemo(() => {
    if (!star || selected === null) return new Map<number, number[]>()
    if (!assist) return starMoves(match.cells, selected)
    return nextStarLandings(match.cells, hops.length ? hops : [selected])
  }, [star, match, selected, hops, assist])
  const canPlay = !thinking && !reviewing && !solved && !expired && !scoring && match.winner === null
  const threats = useMemo(() => game === 'gomoku' && canPlay && assist ? gomokuThreats(match.cells, match.turn) : undefined, [game, canPlay, assist, match])
  const trialLiberties = trial && goGroup(trial.cells, trial.last[0]).liberties
  const trialCaptures = trial && trial.captures[match.turn - 1] - match.captures[match.turn - 1]
  const inspected = isGo && selected !== null ? goGroup(match.cells, selected) : undefined
  const result = useMemo(() => scoring ? goArea(match.cells, dead) : undefined, [match, scoring, dead])
  const line = game === 'gomoku' && match.last.length ? longestGomokuLine(match.cells, match.last[0]) : undefined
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

  function cancelPreview() { setTrial(undefined); setHops([]); setSelected(null); setError('') }
  function clearSelection() { cancelPreview(); setDead(new Set()) }
  function record(next: StoneMatch) {
    clearSelection()
    setHistory(previous => previous[previous.length - 1] === match ? [...previous, next] : previous)
  }
  function finishHops() {
    const move = placeStone(match, hops[hops.length - 1], hops[0])
    if ('next' in move) record({ ...move.next, turn: puzzle ? 1 : move.next.turn, last: hops })
  }
  function choose(at: number) {
    if (reviewing) return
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
    if (!canPlay) return
    if (hops.length && at === hops.at(-1)) { finishHops(); return }
    if ((isGo && match.cells[at]) || (star && match.cells[at] === match.turn)) {
      cancelPreview(); setSelected(selected === at ? null : at); return
    }
    if (star && assist && selected !== null) {
      const path = choices.get(at)
      if (!path) { setError('illegal'); return }
      if (hops.length || !starEdges[selected].some(edge => edge.step === at)) {
        setHops(path); setError(''); return
      }
    }
    const move = placeStone(match, at, selected ?? undefined)
    if ('error' in move) { setTrial(undefined); playGameSound('blocked'); setError(move.error) }
    else if (isGo && assist && trial?.last[0] !== at) {
      setSelected(null); setError(''); setTrial(move.next)
    }
    else record(puzzle && star ? { ...move.next, turn: 1 } : move.next)
  }
  function undo() {
    let i = history.length - 2
    while (cpu && i > 0 && history[i].turn !== 1) i--
    if (i >= 0) { playGameSound('undo'); clearSelection(); setHistory(history.slice(0, i + 1)) }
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
  const status = reviewing ? (zh ? '复盘 · ' + side + '回合' : 'Review · ' + side + ' to move')
    : solved ? (zh ? '本关完成' : 'Puzzle solved') : expired ? (zh ? '步数用完，可悔棋再试' : 'Out of moves. Undo to retry.')
    : result ? (zh ? '数子结果' : 'Area score') : match.winner === 0 ? (zh ? '和局' : 'Draw')
    : match.winner ? name(match.winner) + (zh ? '获胜' : ' wins')
    : thinking ? (zh ? '电脑思考中…' : 'Computer is thinking…') : (zh ? side + '回合' : side + ' to move')
  const flag = result ? result.black > result.white ? 1 : 2 : match.winner || match.turn
  const size = isGo ? GO_SIZE : GOMOKU_SIZE
  const previous = history[ply - 1]
  const lastPoint = match.last[star ? match.last.length - 1 : 0]
  const taken = previous && match.captures[previous.turn - 1] - previous.captures[previous.turn - 1]
  return <section className={'stone-game' + (star ? ' stone-star' : '')}>
    <div className="stone-viewport">
      <div ref={boardRef} className={'stone-surface' + (zoom ? ' stone-zoom' : '')} role="group" aria-disabled={reviewing || undefined} aria-label={zh ? '棋盘' : 'Board'}>
        <BoardLines game={game} last={hops.length ? hops : match.last} />
        {points.map((p, i) => {
          const cell = match.cells[i], path = choices.get(i), coord = pointName(p)
          const jumps = path && path.length > 2 ? path.length - 1 : 0
          const preview = trial?.last[0] === i || hops.at(-1) === i
          const liberty = inspected?.liberties.includes(i) || trialLiberties?.includes(i)
          const takenInTrial = trial && cell && !trial.cells[i]
          const threat = threats?.get(i)
          const threatName = threat === 'win' ? (zh ? '胜' : 'Win') : (zh ? '防' : 'Block')
          const territory = result && (!cell || dead.has(i)) ? result.owners[i] : 0
          const label = preview ? (zh ? '再次点按确认' : 'Tap again to confirm') : threat ? threatName : cell ? name(cell) : jumps ? (zh ? '连跳 ' + jumps + ' 次' : jumps + ' jumps')
            : path ? (zh ? '可达' : 'Landing') : liberty ? (zh ? '气' : 'Liberty') : (zh ? '空位' : 'Empty')
          const mark = star ? match.last.at(-1) === i : match.last.includes(i)
          return <button type="button" key={i} data-point={i} data-side={cell} className={'stone-point' +
            (selected === i || inspected?.stones.has(i) ? ' stone-selected' : '') + (path ? ' stone-target' : '') + (mark ? ' stone-last' : '') + (takenInTrial || (scoring && dead.has(i)) ? ' stone-dead' : '')}
            data-preview={preview ? match.turn : undefined} data-vacated={hops[0] === i || undefined}
            data-connected={line && line.points.length >= 3 && line.points.includes(i) || undefined}
            style={{ left: p.x * 100 + '%', top: p.y * 100 + '%', width: 100 / (star ? 13.4 : size) + '%',
              height: 100 / (star ? 17.3 : size) + '%' }} aria-label={coord + ' · ' + label + (territory ? ' · ' + name(territory) + (zh ? '地' : ' territory') : '')}
            tabIndex={focus === i ? 0 : -1} onKeyDown={e => arrow(e, i)} onFocus={() => setFocus(i)} onClick={() => choose(i)}>
            {cell || preview ? <span className="stone-piece" /> : threat ? <span className="stone-threat" data-threat={threat}>{zh ? threatName : threatName[0]}</span>
              : path ? <span className="stone-destination">{jumps || ''}</span>
              : liberty ? <span className="stone-liberty" /> : null}
            {takenInTrial && liberty ? <span className="stone-liberty stone-freed" /> : null}
            {territory ? <span className="stone-territory" data-owner={territory} /> : null}</button>
        })}
      </div>
    </div>
    <div className="stone-controls">
      {puzzle ? <div className="stone-guide">
        <strong>{isGo ? (zh ? '黑方至少提 ' + puzzle.capture + ' 子' : 'Capture at least ' + puzzle.capture + ' white stones')
          : star ? (zh ? '送全部蓝子入对营' : 'Bring all blue pieces into the far camp') : (zh ? '黑方连成五子' : 'Make five in a row as Black')}</strong>
        <div>{zh ? '已用步数 ' : 'Moves used '}{turns} / {puzzle.moves}</div></div> : <div className="stone-mode" role="group" aria-label={zh ? '对手' : 'Opponent'}>
        {[false, true].map(ai => <button type="button" key={String(ai)} disabled={reviewing} aria-pressed={cpu === ai} onClick={() => { clearSelection(); setCpu(ai) }}>
          {ai ? (zh ? '对电脑' : 'Vs computer') : (zh ? '本地双人' : 'Two players')}</button>)}
      </div>}
      <div className="stone-score" aria-live="polite" data-ended={!reviewing && (solved || expired || !!result || match.winner !== null) || undefined}><span className={'stone-token side-' + flag} aria-hidden="true" /><strong>{status}</strong>
        {result && <p>{name(1)} {result.black} · {name(2)} {result.white}<br />{name(flag)}{zh ? '获胜' : ' wins'}</p>}
        {isGo && !scoring && <p>{zh ? '提子' : 'Captured'} · {name(1)} {match.captures[0]} / {name(2)} {match.captures[1]}
          {match.passes === 1 && <><br />{zh ? '上家已停着' : 'Previous player passed'}</>}</p>}
        {star && <p>{zh ? '已入营' : 'In camp'} · {[1, 2].map(s => name(s as Side) + ' ' + match.cells.filter((v, i) => v === s && inGoal(i, s as Side)).length + '/10').join(' · ')}</p>}
        {inspected && <p className="stone-annotation">{zh ? '选中 ' + inspected.stones.size + ' 子 · ' + inspected.liberties.length + ' 口气'
          : 'Group size ' + inspected.stones.size + ' · Liberties ' + inspected.liberties.length}</p>}
        {star && selected !== null && !assist && <p className="stone-annotation">{zh ? choices.size + ' 个落点 · 圈内数字表示连跳次数' : choices.size + ' landings · Numbers show chained jumps'}</p>}
        {star && assist && hops.length > 0 && <p className="stone-annotation">{zh ? '已跳 ' + (hops.length - 1) + ' 次 · 还能跳到 ' + choices.size + ' 个位置'
          : (hops.length - 1) + ' jumps · ' + choices.size + ' more landings'}</p>}
        {trial && trialLiberties && <p className="stone-annotation">{zh ? '试下 ' + pointName(points[trial.last[0]]) + ' · 提 ' + trialCaptures + ' 子 · 余 ' + trialLiberties.length + ' 口气'
          : 'Preview ' + pointName(points[trial.last[0]]) + ' · Captures ' + trialCaptures + ' · Liberties ' + trialLiberties.length}
          {trialLiberties.length === 1 && <b className="stone-error">{zh ? ' · 只剩一口气' : ' · In atari'}</b>}</p>}
        {previous && lastPoint !== undefined && <p>{name(previous.turn)} · {star && pointName(points[match.last[0]]) + ' → '}{pointName(points[lastPoint])}
          {line && line.points.length > 1 && <span className="stone-annotation"> · {zh ? '连成 ' + line.points.length + ' 子' : line.points.length + ' in a row'}</span>}
          {taken > 0 && <span className="stone-annotation"> · {zh ? '提 ' + taken + ' 子' : 'Captured ' + taken}</span>}
          {star && match.last.length > 2 && <span className="stone-annotation"> · {zh ? '连跳 ' + (match.last.length - 1) + ' 次' : (match.last.length - 1) + ' jumps'}</span>}</p>}
      </div>
      {solved && !reviewing && <ContinueCampaign />}
      {canPlay && (isGo || star || !puzzle) && <>
        <div className="stone-actions stone-assist">
          <button type="button" aria-pressed={assist} onClick={() => { cancelPreview(); setAssist(!assist) }}>
            {star ? (zh ? '逐步连跳' : 'Step through jumps') : isGo ? (zh ? '试下' : 'Preview moves') : (zh ? '显示攻防点' : 'Show threats')}
          </button>
          {hops.length > 0 && <>
            <button type="button" onClick={() => setHops(hops.length === 2 ? [] : hops.slice(0, -1))}>{zh ? '退一跳' : 'Back one hop'}</button>
            <button type="button" onClick={finishHops}>{zh ? '结束连跳' : 'Finish turn'}</button>
          </>}
          {trial && <>
            <button type="button" onClick={cancelPreview}>{zh ? '取消试下' : 'Cancel preview'}</button>
            <button type="button" onClick={() => record(trial)}>{zh ? '确认落子' : 'Place stone'}</button>
          </>}
        </div>
        {assist && <small>{star ? (zh ? '平移一步即落定。跳过棋子后可以接着跳，再点当前位置就结束本步。' : 'An adjacent step ends the turn. After a jump, keep hopping or tap the landing again to finish.')
          : isGo ? (zh ? '点空位查看提子和剩余气数。再点同一处落子。' : 'Tap an empty point to preview captures and liberties. Tap again to play.')
          : (zh ? '胜 · 落子即胜。防 · 对手下一手可在这里连五。' : 'W wins immediately. B blocks a win on the next turn.')}</small>}
      </>}
      <BoardReview locale={locale} length={history.length - 1} position={review} disabled={thinking}
        onSeek={position => { cancelPreview(); setReview(position) }} />
      {error && <p className="stone-error" role="status">{errorText[error][zh ? 0 : 1]}</p>}
      <p className="stone-guide">{reviewing ? (zh ? '拖动进度条回看，当前棋局会保留。' : 'Scrub through the moves without changing the game.')
        : scoring ? (zh ? '黑白方块标出地盘。点选双方认可的死子，整串标记后会重新计分。有争议时可以继续对局。' : 'Squares show territory. Select agreed dead groups to update the score. Resume play to settle disputed groups.')
        : puzzle && star ? (zh ? '橙子固定，可用双方棋子搭桥。连续跳算一步。' : 'The orange pieces stay in place. Jump across either color. A chain of jumps counts as one move.')
        : puzzle && isGo ? (zh ? '点棋子查看整串的气。封住白棋最后一口气即可提子。' : 'Tap a stone to inspect its group. Close the last liberty of a white group to capture it.')
        : tips[game][zh ? 0 : 1]}</p>
      {scoring && <small>{zh ? '白贴' : 'White komi'} {KOMI}</small>}
      <div className="stone-actions">
        {isGo && !puzzle && !reviewing && (scoring ? <button type="button" onClick={() => { clearSelection(); setHistory(history.slice(0, -2)) }}>{zh ? '继续对局' : 'Resume play'}</button>
          : <button type="button" disabled={thinking} onClick={() => record(passGo(match))}>{zh ? '停着' : 'Pass'}</button>)}
        <button type="button" disabled={reviewing || history.length === 1} onClick={undo}>{zh ? '悔棋' : 'Undo'}</button>
        <button type="button" onClick={() => { clearSelection(); setReview(undefined); setHistory([openStonePuzzle(game, puzzle)]) }}>{zh ? '重新开始' : 'Restart'}</button>
        <button type="button" className="stone-zoom-button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? (zh ? '棋盘适屏' : 'Fit board') : (zh ? '放大棋盘' : 'Enlarge board')}</button>
      </div>
    </div>
  </section>
}
