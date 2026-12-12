import { moves, play, rank, suit, won, type Board, type Move } from './rules'

// Permuting holding cells or entire columns doesn't change the position.
// Column separators are outside the card range.
function key({ piles }: Board) {
  return piles.slice(0, 8).map(p => String.fromCharCode(...p)).sort().join('|') +
    ':' + String.fromCharCode(...piles.slice(8).flat().sort((a, b) => a - b))
}

function score({ piles, home }: Board) {
  let value = home.reduce((a, b) => a + b, 0) * 13
  for (let i = 0; i < piles.length; i++) {
    const p = piles[i]
    if (i >= 8) { if (p.length) value -= 7; continue }
    if (!p.length) value += 13
    for (let j = 0; j < p.length; j++) {
      const card = p[j], s = suit(card, 4)
      if (j && rank(p[j - 1]) === rank(card) + 1 && suit(p[j - 1], 4) % 2 !== s % 2) value += 4
      const needed = rank(card) - home[s]
      if (needed <= 2) value -= (p.length - j - 1) * (needed === 1 ? 4 : 1)
    }
  }
  return value
}

// Bounded best-first layers. Failure to find a path is not proof of a loss.
// The same move validator is used for the live hint, the catalog and tests.
export function solveFreeCell(board: Board, width = 10): Move[] | undefined {
  if (board.game !== 'freecell') return
  type Node = { board: Board; route: Move[]; score: number }
  const seen = new Set([key(board)])
  let layer: Node[] = [{ board, route: [], score: 0 }]
  for (let depth = 0; layer.length && depth < 115; depth++) {
    const next: Node[] = []
    for (const node of layer) {
      if (won(node.board)) return node.route
      for (const move of moves(node.board)) {
        const child = play(node.board, move)!
        const id = key(child)
        if (seen.has(id)) continue
        seen.add(id)
        next.push({ board: child, route: node.route.concat(move), score: score(child) })
      }
    }
    layer = next.sort((a, b) => b.score - a.score).slice(0, width)
  }
}
