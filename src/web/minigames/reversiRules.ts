/** Reversi on a rectangular grid with optional missing squares. */
export type ReversiSide = 1 | 2
export type ReversiCell = -1 | 0 | ReversiSide
export type ReversiMatch = {
  width: number
  height: number
  cells: ReversiCell[]
  turn: ReversiSide
  /** null while playing; 0 for a draw, otherwise the winning side. */
  winner: 0 | ReversiSide | null
  last: number | null
  /** The player automatically skipped after the last move, if any. */
  passed: ReversiSide | null
}

const directions = [-1, 0, 1].flatMap(dy => [-1, 0, 1].filter(dx => dx || dy).map(dx => [dx, dy] as const))
const other = (side: ReversiSide): ReversiSide => side === 1 ? 2 : 1

/** '#' is outside the board, '.' is empty, 'B' is black and 'W' is white. */
export function createReversi(rows: readonly string[], turn: ReversiSide = 1): ReversiMatch {
  const width = rows[0]?.length ?? 0
  if (!width || !rows.length || rows.some(row => row.length !== width || /[^#.BW]/.test(row))) {
    throw new Error('Invalid Reversi board')
  }
  const cells = rows.flatMap(row => [...row].map(c => ({ '#': -1, '.': 0, B: 1, W: 2 }[c] as ReversiCell)))
  return settle({ width, height: rows.length, cells, turn, winner: null, last: null, passed: null })
}

/** Find all opponent discs bracketed by a move. Missing squares end a line. */
export function reversiFlips(match: ReversiMatch, at: number, side: ReversiSide = match.turn): number[] {
  if (!Number.isInteger(at) || at < 0 || at >= match.cells.length || match.cells[at] !== 0) return []
  const { width, height, cells } = match
  const startX = at % width, startY = Math.floor(at / width), flips: number[] = []
  for (const [dx, dy] of directions) {
    let x = startX + dx, y = startY + dy
    const line: number[] = []
    while (x >= 0 && x < width && y >= 0 && y < height && cells[y * width + x] === other(side)) {
      line.push(y * width + x)
      x += dx; y += dy
    }
    if (line.length && x >= 0 && x < width && y >= 0 && y < height && cells[y * width + x] === side) flips.push(...line)
  }
  return flips
}

export function reversiMoves(match: ReversiMatch, side: ReversiSide = match.turn): number[] {
  const moves: number[] = []
  for (let at = 0; at < match.cells.length; at++) if (reversiFlips(match, at, side).length) moves.push(at)
  return moves
}

export function reversiScore(match: ReversiMatch): { black: number; white: number } {
  return { black: match.cells.filter(cell => cell === 1).length, white: match.cells.filter(cell => cell === 2).length }
}

function settle(match: ReversiMatch): ReversiMatch {
  if (reversiMoves(match).length) return match
  const skipped = match.turn, next = other(skipped)
  if (reversiMoves(match, next).length) return { ...match, turn: next, passed: skipped }
  const { black, white } = reversiScore(match)
  return { ...match, winner: black === white ? 0 : black > white ? 1 : 2 }
}

/** Illegal moves leave the original match unchanged. Passes and the end of play are automatic. */
export function playReversi(match: ReversiMatch, at: number): ReversiMatch {
  if (match.winner !== null) return match
  const flips = reversiFlips(match, at)
  if (!flips.length) return match
  const cells = match.cells.slice()
  cells[at] = match.turn
  for (const flip of flips) cells[flip] = match.turn
  return settle({ ...match, cells, turn: other(match.turn), last: at, passed: null })
}

/** Prefer positions that limit the opponent's mobility and secure stable outer corners. */
export function computerReversi(match: ReversiMatch): ReversiMatch {
  if (match.winner !== null) return match
  const side = match.turn, moves = reversiMoves(match)
  if (!moves.length) return settle(match)
  const evaluate = (board: ReversiMatch) => {
    if (board.winner !== null) return board.winner === 0 ? 0 : board.winner === side ? 100000 : -100000
    const score = reversiScore(board)
    let value = (side === 1 ? score.black - score.white : score.white - score.black)
    value += 5 * (reversiMoves(board, side).length - reversiMoves(board, other(side)).length)
    // A square with two perpendicular missing neighbors is a corner, including irregular edges.
    const cellAt = (x: number, y: number) => x < 0 || y < 0 || x >= board.width || y >= board.height ? -1 : board.cells[y * board.width + x]
    board.cells.forEach((cell, at) => {
      if (cell !== 1 && cell !== 2) return
      const x = at % board.width, y = Math.floor(at / board.width)
      if ((cellAt(x - 1, y) === -1 || cellAt(x + 1, y) === -1) && (cellAt(x, y - 1) === -1 || cellAt(x, y + 1) === -1)) value += cell === side ? 18 : -18
    })
    return value
  }
  let best = match, bestValue = -Infinity
  for (const at of moves) {
    const next = playReversi(match, at)
    const replies = next.winner === null && next.turn !== side ? reversiMoves(next) : []
    const value = replies.length ? Math.min(...replies.map(reply => evaluate(playReversi(next, reply)))) : evaluate(next)
    if (value > bestValue) { best = next; bestValue = value }
  }
  return best
}
