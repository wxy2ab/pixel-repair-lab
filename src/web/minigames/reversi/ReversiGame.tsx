import { useEffect, useMemo, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { ContinueCampaign } from '../MiniGameScreen'
import { boardSlot, readScoreSheet, saveScoreSheet } from '../boardSession'
import { computerReversi, createReversi, playReversi, reversiMoves } from '../reversiRules'
import { FREE_REVERSI_ROWS, getReversiLevel } from './levels'
import './reversi.css'

type Props = { locale: Locale; level?: number; nextHref?: string; onComplete?: () => void }

export default function ReversiGame(props: Props) {
  return <ReversiMatch key={props.level ?? 'free'} {...props} />
}

function ReversiMatch({ locale, level, onComplete }: Props) {
  const zh = locale === 'zh'
  const rows = level === undefined ? FREE_REVERSI_ROWS : getReversiLevel(level).rows
  const slot = useMemo(() => boardSlot('reversi', level, rows), [level, rows])
  const [history, setHistory] = useState(() => {
    const start = createReversi(rows)
    const saved = readScoreSheet(slot)
    if (!saved || !saved.cpu) return [start]
    const replay = [start]
    for (const entry of saved.moves) {
      if (!Array.isArray(entry) || entry.length !== 1 || !Number.isInteger(entry[0])) return [start]
      const current = replay[replay.length - 1]
      const next = playReversi(current, entry[0])
      if (next === current) return [start]
      replay.push(next)
    }
    const current = replay[replay.length - 1]
    if (current.winner !== null || JSON.stringify([current.cells, current.turn]) !== saved.position) return [start]
    return replay
  })
  const match = history[history.length - 1]
  const moves = useMemo(() => reversiMoves(match), [match])
  const black = match.cells.filter(cell => cell === 1).length
  const white = match.cells.filter(cell => cell === 2).length
  const thinking = match.winner === null && match.turn === 2

  useEffect(() => {
    saveScoreSheet(slot, history.length === 1 || match.winner !== null ? undefined : {
      cpu: true, moves: history.slice(1).map(step => [step.last]), position: JSON.stringify([match.cells, match.turn]),
    })
  }, [slot, history, match])
  useEffect(() => {
    if (level !== undefined && match.winner === 1) onComplete?.()
  }, [level, match.winner, onComplete])
  useEffect(() => {
    if (!thinking) return
    const timer = window.setTimeout(() => {
      const next = computerReversi(match)
      setHistory(previous => previous[previous.length - 1] === match && next !== match ? [...previous, next] : previous)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [thinking, match])

  function place(index: number) {
    if (thinking || match.winner !== null) return
    const next = playReversi(match, index)
    if (next !== match) setHistory(previous => [...previous, next])
  }
  function undo() {
    let index = history.length - 2
    while (index > 0 && history[index].turn !== 1) index--
    setHistory(history.slice(0, index + 1))
  }
  const status = match.winner !== null
    ? match.winner === 0 ? (zh ? '平局！' : 'Draw!') : match.winner === 1 ? (zh ? '你获胜了！' : 'You win!') : (zh ? '电脑获胜' : 'Computer wins')
    : thinking ? (zh ? '电脑正在思考…' : 'Computer is thinking…') : (zh ? '轮到你落黑子' : 'Your turn: play black')
  const pass = match.passed === 1 ? (zh ? '黑方无处可落，跳过一回合。' : 'Black has no legal move and passes.')
    : match.passed === 2 ? (zh ? '白方无处可落，跳过一回合。' : 'White has no legal move and passes.') : ''

  return <div className="reversi-game">
    <div className="reversi-board" style={{ gridTemplateColumns: `repeat(${match.width}, minmax(0, 1fr))` }}
      role="group" aria-label={zh ? '黑白棋棋盘' : 'Reversi board'}>
      {match.cells.map((cell, index) => cell === -1
        ? <span className="reversi-void" key={index} aria-hidden="true" />
        : <button type="button" key={index} className="reversi-cell" data-last={match.last === index || undefined}
          disabled={thinking || match.winner !== null || !moves.includes(index)} onClick={() => place(index)}
          aria-label={`${String.fromCharCode(65 + index % match.width)}${Math.floor(index / match.width) + 1} ${cell === 1 ? (zh ? '黑子' : 'black') : cell === 2 ? (zh ? '白子' : 'white') : moves.includes(index) ? (zh ? '可落子' : 'legal move') : (zh ? '空格' : 'empty')}`}>
          {cell > 0 ? <span className="reversi-disc" data-side={cell} /> : moves.includes(index) && !thinking && <span className="reversi-hint" />}
        </button>)}
    </div>
    <div className="reversi-panel">
      <div className="reversi-score" aria-label={zh ? '当前棋子数' : 'Current score'}>
        <div><span className="reversi-disc" data-side="1" /><span>{zh ? '你 · 黑棋' : 'You · Black'}</span><strong>{black}</strong></div>
        <div><span className="reversi-disc" data-side="2" /><span>{zh ? '电脑 · 白棋' : 'Computer · White'}</span><strong>{white}</strong></div>
      </div>
      <div className="reversi-status" role="status" aria-live="polite"><strong>{status}</strong>{pass && <p>{pass}</p>}
        {match.winner !== null && <p>{zh ? '双方都无法落子，棋子多的一方获胜。' : 'Neither side can move. The player with more discs wins.'}</p>}
        {match.winner === 1 && level !== undefined && <ContinueCampaign />}
      </div>
      <div className="reversi-actions">
        <button type="button" onClick={undo} disabled={history.length < 2}>{zh ? '悔棋' : 'Undo'}</button>
        <button type="button" onClick={() => setHistory([createReversi(rows)])}>{zh ? '重新开始' : 'Restart'}</button>
      </div>
      <p className="reversi-guide">{zh ? '你执黑先行。将白棋沿横、竖或斜线夹在两枚黑棋之间，就能翻转它们。亮点是可以落子的位置；缺口会截断棋线。无法落子时自动跳过，终局棋子多者获胜。' : 'You play black first. Trap white discs between black discs horizontally, vertically or diagonally to flip them. Dots mark legal moves; gaps break a line. A player with no move passes automatically. The most discs wins.'}</p>
    </div>
  </div>
}
