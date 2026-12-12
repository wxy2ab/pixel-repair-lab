import { inGoal, opposite, starBoard, starComputer, starMoves, type Cell, type Side } from './starCheckers'

export type StoneGame = 'gomoku' | 'go' | 'halma'
export type StoneMatch = {
  game: StoneGame; cells: Cell[]; turn: Side; winner: Cell | null; last: number[]
  previous?: Cell[]; passes: number; captures: [number, number]
}
type MoveResult = { next: StoneMatch } | { error: 'occupied' | 'suicide' | 'ko' | 'illegal' }
export const GO_SIZE = 9
export const GOMOKU_SIZE = 15
export const KOMI = 6.5
export function newMatch(game: StoneGame): StoneMatch {
  const cells = game === 'halma' ? starBoard() : Array<Cell>((game === 'go' ? GO_SIZE : GOMOKU_SIZE) ** 2).fill(0)
  return { game, cells, turn: 1, winner: null, last: [], passes: 0, captures: [0, 0] }
}

function neighbors(at: number, size: number) {
  const x = at % size, y = Math.floor(at / size)
  const result: number[] = []
  if (x > 0) result.push(at - 1)
  if (x + 1 < size) result.push(at + 1)
  if (y > 0) result.push(at - size)
  if (y + 1 < size) result.push(at + size)
  return result
}
const goNeighbors = Array.from({ length: GO_SIZE ** 2 }, (_, at) => neighbors(at, GO_SIZE))
export function goGroup(cells: Cell[], at: number) {
  const color = cells[at], stones = new Set([at]), rim = new Set<number>()
  for (const point of stones) for (const near of goNeighbors[point]) {
    if (cells[near] === color) stones.add(near)
    else rim.add(near)
  }
  return { stones, rim, liberties: [...rim].filter(p => !cells[p]) }
}

export function goArea(cells: Cell[], dead: ReadonlySet<number> = new Set()) {
  const scored = cells.map((v, i) => dead.has(i) ? 0 : v)
  const owners = scored.slice(), counted = new Set<number>()
  for (let i = 0; i < scored.length; i++) {
    if (scored[i] || counted.has(i)) continue
    const { stones: empty, rim } = goGroup(scored, i)
    const border = new Set([...rim].map(p => scored[p]))
    const owner = border.size === 1 ? [...border][0] : 0
    for (const p of empty) { counted.add(p); owners[p] = owner }
  }
  return { owners, black: owners.filter(side => side === 1).length, white: owners.filter(side => side === 2).length + KOMI }
}

export function goScore(cells: Cell[], dead: ReadonlySet<number> = new Set()) {
  const { black, white } = goArea(cells, dead)
  return { black, white }
}

const axes = [[1, 0], [0, 1], [1, 1], [1, -1]]
function lineThrough(cells: Cell[], at: number, side: Side, dx: number, dy: number) {
  const row = Math.floor(at / GOMOKU_SIZE), col = at % GOMOKU_SIZE
  const points = [at]
  let open = 0
  for (const direction of [-1, 1]) {
    let x = col + dx * direction, y = row + dy * direction
    while (x >= 0 && y >= 0 && x < GOMOKU_SIZE && y < GOMOKU_SIZE) {
      const i = y * GOMOKU_SIZE + x
      if (cells[i] !== side) { if (cells[i] === 0) open++; break }
      points.push(i)
      x += dx * direction; y += dy * direction
    }
  }
  return { points, open }
}

export function longestGomokuLine(cells: Cell[], at: number) {
  const side = cells[at]
  if (!side) return
  return axes.map(([dx, dy]) => lineThrough(cells, at, side, dx, dy))
    .sort((a, b) => b.points.length - a.points.length || b.open - a.open)[0]
}

/** Inspect the empty point itself, so a gap between two pairs counts as a winning move. */
export function gomokuThreats(cells: Cell[], turn: Side) {
  const result = new Map<number, 'win' | 'block'>()
  const wins = (at: number, side: Side) => axes.some(([dx, dy]) => lineThrough(cells, at, side, dx, dy).points.length >= 5)
  cells.forEach((cell, at) => {
    if (cell) return
    if (wins(at, turn)) result.set(at, 'win')
    else if (wins(at, opposite(turn))) result.set(at, 'block')
  })
  return result
}

export function placeStone(match: StoneMatch, to: number, from?: number): MoveResult {
  const { cells, game, turn } = match
  if (match.winner !== null || match.passes === 2 || !Number.isInteger(to) || to < 0 || to >= cells.length) return { error: 'illegal' }
  if (cells[to] !== 0) return { error: 'occupied' }
  const board = cells.slice(), other = opposite(turn)
  const next: StoneMatch = { ...match, cells: board, turn: other, last: [to], passes: 0 }
  board[to] = turn
  if (game === 'halma') {
    if (from === undefined || cells[from] !== turn) return { error: 'illegal' }
    const path = starMoves(cells, from).get(to)
    if (!path) return { error: 'illegal' }
    board[from] = 0; next.last = path
    if (board.filter((v, i) => v === turn && inGoal(i, turn)).length === 10) next.winner = turn
  } else if (game === 'gomoku') {
    for (const [dx, dy] of axes) {
      const { points } = lineThrough(board, to, turn, dx, dy)
      if (points.length >= 5) { next.winner = turn; next.last = points; break }
    }
    if (next.winner === null && !board.includes(0)) next.winner = 0
  } else {
    let removed = 0
    for (const near of goNeighbors[to]) if (board[near] === other) {
      const chain = goGroup(board, near)
      if (chain.liberties.length) continue
      removed += chain.stones.size
      for (const p of chain.stones) board[p] = 0
    }
    if (!goGroup(board, to).liberties.length) return { error: 'suicide' }
    if (match.previous?.every((v, i) => v === board[i])) return { error: 'ko' }
    next.previous = cells
    next.captures = [...match.captures]
    next.captures[turn - 1] += removed
  }
  return { next }
}

export function passGo(match: StoneMatch): StoneMatch {
  if (match.game !== 'go' || match.passes === 2) return match
  return { ...match, turn: opposite(match.turn), previous: match.cells, passes: match.passes + 1, last: [] }
}

function fiveValue(board: Cell[], to: number, side: Side) {
  let score = 0
  for (const [dx, dy] of axes) {
    const { points, open } = lineThrough(board, to, side, dx, dy)
    if (points.length >= 5) return 1_000_000
    if (open) score += (open === 2 ? 4 : 1) * 12 ** (points.length - 1)
  }
  return score
}

export function computerMove(match: StoneMatch): StoneMatch {
  if (match.winner !== null || match.passes === 2) return match
  const { game, cells, turn } = match
  if (game === 'halma') {
    const move = starComputer(cells, turn)
    if (!move) return { ...match, turn: opposite(turn), last: [] }
    const result = placeStone(match, move.to, move.from)
    return 'next' in result ? result.next : match
  }
  const provisional = game === 'go' && match.passes ? goScore(cells) : undefined
  const aheadOnPass = provisional && (turn === 1 ? provisional.black > provisional.white : provisional.white > provisional.black)
  let best: StoneMatch | undefined, high = -Infinity
  for (let to = 0; to < cells.length; to++) {
    if (cells[to]) continue
    if (game === 'gomoku') {
      const center = (GOMOKU_SIZE - 1) / 2
      const score = Math.max(fiveValue(cells, to, turn), fiveValue(cells, to, opposite(turn)) * .90)
        - .02 * Math.hypot(to % GOMOKU_SIZE - center, Math.floor(to / GOMOKU_SIZE) - center)
      if (score <= high) continue
      const result = placeStone(match, to)
      if ('next' in result) { high = score; best = result.next }
      continue
    }
    const result = placeStone(match, to)
    if (!('next' in result)) continue
    const adjacent = goNeighbors[to], own = adjacent.filter(p => cells[p] === turn)
    const enemy = adjacent.some(p => cells[p] === opposite(turn))
    const captured = result.next.captures[turn - 1] - match.captures[turn - 1]
    const liberties = goGroup(result.next.cells, to).liberties.length
    const saved = liberties >= 2 && own.some(p => goGroup(cells, p).liberties.length === 1)
    if ((aheadOnPass && !captured && !saved) || (own.length === adjacent.length && !captured) || (liberties === 1 && !captured)) continue
    const x = to % GO_SIZE, y = Math.floor(to / GO_SIZE), edge = Math.min(x, y, GO_SIZE - 1 - x, GO_SIZE - 1 - y)
    const score = captured * 30 + Number(saved) * 15 + Number(enemy) * 2 + Math.min(liberties, 4)
      - own.length * .7 - Math.abs(edge - 2) * .5
    if (score > high) { high = score; best = result.next }
  }
  return best ?? (game === 'go' ? passGo(match) : match)
}
