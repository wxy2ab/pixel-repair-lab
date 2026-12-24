import { arcadeRandom } from '../arcadeRandom'

export const COLS = 8, ROWS = 14
type Cell = [number, number]
export type Piece = { x: number; y: number; cells: Cell[]; color: number }
export type CrystalMove = 'left' | 'right' | 'rotate' | 'down' | 'drop' | 'tick'
export type CrystalMode = 'cascade' | 'classic'
export type CrystalGame = {
  board: number[]; piece: Piece; next: Piece; status: 'playing' | 'won' | 'lost'
  score: number; lines: number; target: number; chain: number; clearedRows: number[]
  level: number; seed: number; index: number; mode: CrystalMode
}

// A pair, two triples, and three five-cell clusters. Each shipment has one of each.
const clusters: Cell[][] = [
  [[0, 0], [1, 0]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
]
const width = (cells: Cell[]) => 1 + Math.max(...cells.map(([x]) => x))

function spawn(color: number): Piece {
  const cells = clusters[color - 1]
  return { x: Math.floor((COLS - width(cells)) / 2), y: 0, color, cells }
}

function shipment(level: number, seed: number, index: number) {
  const batch = Math.floor(index / clusters.length)
  const random = arcadeRandom(seed + Math.imul(batch, 1299709))
  const colors = clusters.map((_, i) => i + 1)
  let color = 0
  for (let i = 0; i <= index % clusters.length; i++) {
    const tutorial = level > 0 && level <= 5 && batch === 0 && i === 0
    color = colors.splice(tutorial ? (level - 1) % 2 : Math.floor(random() * colors.length), 1)[0]
  }
  return spawn(color)
}

export function createCrystals(level = 0, seed = 14933 + Math.imul(level, 104729), mode: CrystalMode = 'cascade'): CrystalGame {
  const board = Array<number>(ROWS * COLS).fill(0)
  const piece = shipment(level, seed, 0)
  if (level) {
    const random = arcadeRandom(level * 7919)
    const depth = 1 + Math.floor((level + 3) / 9)
    for (let row = 0; row < depth; row++) {
      // Learn to drop, move to each wall, then rotate into a single-cell gap.
      const gap = level <= 3 ? width(piece.cells) : level <= 5 ? 1 : 1 + Math.floor(random() * 3)
      const left = [piece.x, 0, COLS - gap, 3, 5][level - 1] ?? Math.floor(random() * (COLS - gap + 1))
      for (let x = 0; x < COLS; x++) {
        if (x < left || x >= left + gap) {
          board[(ROWS - row - 1) * COLS + x] = 1 + (level + row + Math.floor(x / 2)) % clusters.length
        }
      }
    }
  }
  return {
    board, level, seed, mode, index: 0, piece, next: shipment(level, seed, 1), status: 'playing',
    score: 0, lines: 0, target: level ? 1 + Math.ceil((level - 1) / 4) : 0, chain: 0, clearedRows: [],
  }
}

export function fallMs(game: CrystalGame) {
  return game.level ? 1010 - 12 * game.level : Math.max(220, 850 - 35 * Math.floor(game.lines / 3))
}

function fits(board: number[], piece: Piece, x: number, y: number) {
  return piece.cells.every(([dx, dy]) => x + dx >= 0 && x + dx < COLS && y + dy >= 0 && y + dy < ROWS
    && board[(y + dy) * COLS + x + dx] === 0)
}

export function landingY({ board, piece }: CrystalGame) {
  let y = piece.y
  while (fits(board, piece, piece.x, y + 1)) y++
  return y
}

function rotate(game: CrystalGame): CrystalGame {
  const { piece } = game
  const height = 1 + Math.max(...piece.cells.map(([, y]) => y))
  const cells = piece.cells.map<Cell>(([x, y]) => [height - 1 - y, x])
  if (cells.every(([x, y]) => piece.cells.some(([px, py]) => px === x && py === y))) return game
  const span = width(piece.cells)
  const shift = Math.floor((span - 1) / 2) - Math.floor((height - 1) / 2)
  const y = Math.min(piece.y, ROWS - span)
  for (const offset of [0, -1, 1]) {
    const rotated = { ...piece, cells, x: piece.x + shift + offset, y }
    if (fits(game.board, rotated, rotated.x, y)) return { ...game, piece: rotated }
  }
  return game
}

function clearRows(board: number[], mode: CrystalMode) {
  const clearedRows: number[] = []
  let chain = 0, points = 0
  let falling: boolean
  do {
    const before = clearedRows.length
    for (let i = 0; i < board.length; i += COLS) {
      if (!board.slice(i, i + COLS).includes(0)) {
        board.fill(0, i, i + COLS)
        clearedRows.push(i / COLS)
      }
    }
    if (clearedRows.length > before) {
      chain++
      points += 100 * (clearedRows.length - before) * chain
    }
    if (!chain) break
    if (mode === 'classic') {
      // Removing rows from the bottom keeps the original indices valid.
      // Move each surviving row intact, including any gaps underneath blocks.
      for (let i = clearedRows.length - 1; i >= 0; i--) board.splice(clearedRows[i] * COLS, COLS)
      board.unshift(...Array(clearedRows.length * COLS).fill(0))
      break
    }
    // Check again after each one-cell fall so split stacks can clear in midair.
    falling = false
    for (let i = board.length - 1; i >= COLS; i--) {
      if (!board[i] && board[i - COLS]) {
        board[i] = board[i - COLS]
        board[i - COLS] = 0
        falling = true
      }
    }
  } while (falling)
  return { clearedRows, chain, points }
}

export function moveCrystal(game: CrystalGame, move: CrystalMove): CrystalGame {
  if (game.status !== 'playing') return game
  if (move === 'rotate') return rotate(game)
  const { piece } = game
  if (move === 'left' || move === 'right') {
    const x = piece.x + (move === 'left' ? -1 : 1)
    return fits(game.board, piece, x, piece.y) ? { ...game, piece: { ...piece, x } } : game
  }
  if (move !== 'drop' && fits(game.board, piece, piece.x, piece.y + 1)) {
    return { ...game, piece: { ...piece, y: piece.y + 1 }, score: game.score + (move === 'down' ? 1 : 0) }
  }

  const y = landingY(game)
  const board = game.board.slice()
  for (const [dx, dy] of piece.cells) board[(y + dy) * COLS + piece.x + dx] = piece.color
  const result = clearRows(board, game.mode)
  const lines = game.lines + result.clearedRows.length
  const status = game.target && lines >= game.target ? 'won'
    : fits(board, game.next, game.next.x, game.next.y) ? 'playing' : 'lost'
  return {
    ...game, board, piece: game.next, next: shipment(game.level, game.seed, game.index + 2), index: game.index + 1,
    status, lines, chain: result.chain, clearedRows: result.clearedRows, score: game.score + result.points + y - piece.y,
  }
}
