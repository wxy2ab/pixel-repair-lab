export type Solitaire = 'spider' | 'freecell'
export type Suits = 1 | 2 | 4
// A card's serial number is unique even when several packs share a suit.
// Columns are ordered from the back to the exposed card. FreeCell's holding
// cells occupy piles 8–11 and its foundations have destinations 12–15.
export type Board = {
  game: Solitaire
  suits: Suits
  piles: number[][]
  down: number[]
  stock: number[]
  home: number[] // Spider: suit of each completed run. FreeCell: rank per suit.
}
export type Move = { from: number; to: number; count: number }
// Optional trace for replaying automatic collections. Physical card IDs matter
// when Spider has multiple copies of the same rank and suit.
export type Collection = { slot: number; cards: number[] }
export const dealRow: Move = { from: -1, to: -1, count: 10 }
export const collect: Move = { from: -2, to: -2, count: 1 }
export const rank = (card: number) => card % 13 + 1
export const suit = (card: number, suits: Suits) => Math.floor(card / 13) % suits
export const foundation = (card: number) => 12 + suit(card, 4)
export const spiderSuits = (level: number): Suits => level <= 15 ? 1 : level <= 35 ? 2 : 4
export const won = (board: Board) => board.game === 'spider' ? board.home.length === 8 : board.home.every(r => r === 13)
export const top = (pile: number[]) => pile[pile.length - 1]

export function layout(game: Solitaire, suits: Suits, deck: number[]): Board {
  const spider = game === 'spider'
  const piles = Array.from({ length: spider ? 10 : 12 }, () => [] as number[])
  const initial = spider ? 54 : 52
  for (let i = 0; i < initial; i++) piles[i % (spider ? 10 : 8)].push(deck[i])
  return {
    game, suits: spider ? suits : 4, piles, down: piles.map(p => spider ? p.length - 1 : 0),
    stock: deck.slice(initial), home: spider ? [] : [0, 0, 0, 0],
  }
}

export function runLength(board: Board, from: number) {
  const p = board.piles[from]
  if (!p?.length) return 0
  let i = p.length - 1
  while (i > board.down[from]) {
    const a = p[i - 1], b = p[i]
    if (rank(a) !== rank(b) + 1) break
    const left = suit(a, board.suits), right = suit(b, board.suits)
    if (board.game === 'spider' ? left !== right : left % 2 === right % 2) break
    i--
  }
  return p.length - i
}

// A vacant destination cannot also be used as scratch space. Each other
// vacant column doubles the number of cards that can be moved one at a time.
export function capacity(board: Board, to: number) {
  let cells = 0, columns = 0
  for (let i = 0; i < 12; i++) {
    if (i === to || board.piles[i].length) continue
    if (i < 8) columns++
    else cells++
  }
  return (cells + 1) * 2 ** columns
}

export function canMove(board: Board, move: Move) {
  const { from, to, count } = move
  const { piles, game, home } = board
  if (from === -1) return game === 'spider' && to === -1 && count === 10 && board.stock.length >= 10 && piles.every(p => p.length)
  if (from === -2) return game === 'freecell' && to === -2 && count === 1 && piles.some(p => p.length && safeHome(home, top(p)))
  if (!Number.isInteger(from) || !Number.isInteger(to) || !Number.isInteger(count) || from === to || count < 1 || count > runLength(board, from)) return false
  const src = piles[from], dest = piles[to], card = src[src.length - count]
  if (game === 'freecell') {
    if (to >= 12) return count === 1 && to === foundation(card) && home[to - 12] + 1 === rank(card)
    if (to >= 8) return count === 1 && !dest.length
    if (count > 1 && count > capacity(board, to)) return false
    if (dest?.length && suit(card, 4) % 2 === suit(top(dest), 4) % 2) return false
  }
  return !!dest && (!dest.length || rank(top(dest)) === rank(card) + 1)
}

function safeHome(home: number[], card: number) {
  const r = rank(card), s = suit(card, 4)
  return home[s] + 1 === r && (r <= 2 || (home[s ^ 1] >= r - 1 && home[s ^ 3] >= r - 1))
}

function clearRuns(board: Board, i: number, trace?: Collection[]) {
  const p = board.piles[i]
  while (true) {
    if (p.length && p.length === board.down[i]) board.down[i]--
    if (p.length < 13 || rank(top(p)) !== 1 || runLength(board, i) !== 13) return
    trace?.push({ slot: board.home.length, cards: p.slice(-13) })
    board.home.push(suit(top(p), board.suits))
    p.length -= 13
  }
}

// Every automatic flip, removal, or safe foundation move belongs to the same
// transaction as the user's move. Undo restores the complete previous board.
export function play(board: Board, move: Move, trace?: Collection[]): Board | null {
  if (!canMove(board, move)) return null
  const { from, to, count } = move
  const next: Board = { ...board, piles: board.piles.map(p => p.slice()), down: board.down.slice(), home: board.home.slice() }
  const { piles, home } = next
  if (from === -1) {
    next.stock = board.stock.slice(10)
    for (let i = 0; i < 10; i++) { piles[i].push(board.stock[i]); clearRuns(next, i, trace) }
  } else if (from >= 0) {
    const cards = piles[from].splice(-count)
    if (to >= 12) {
      trace?.push({ slot: to - 12, cards })
      home[to - 12]++
    }
    else piles[to].push(...cards)
    if (board.game === 'spider') { clearRuns(next, from, trace); clearRuns(next, to, trace) }
  }
  if (board.game === 'freecell') {
    let progress = true
    while (progress) {
      progress = false
      for (const p of piles) if (p.length && safeHome(home, top(p))) {
        const card = p.pop()!, slot = suit(card, 4)
        trace?.push({ slot, cards: [card] })
        home[slot]++
        progress = true
      }
    }
  }
  return next
}

export function moves(board: Board): Move[] {
  const options: Move[] = []
  const spider = board.game === 'spider'
  if (!spider && canMove(board, collect)) options.push(collect)
  for (let from = 0; from < board.piles.length; from++) {
    const p = board.piles[from], max = runLength(board, from)
    if (!max) continue
    const add = (to: number, count: number) => {
      const move = { from, to, count }
      if (canMove(board, move)) options.push(move)
    }
    if (!spider) {
      add(foundation(top(p)), 1)
      const cell = board.piles.findIndex((p, i) => i >= 8 && !p.length)
      if (from < 8 && cell >= 0) add(cell, 1)
    }
    let empty = false
    for (let to = 0; to < (spider ? 10 : 8); to++) {
      if (from === to) continue
      const dest = board.piles[to]
      if (!dest.length) {
        if (empty) continue
        empty = true
        const limit = spider ? max : Math.min(max, capacity(board, to))
        for (let n = limit; n > 0; n--) if (n !== p.length || (!spider && from >= 8)) add(to, n)
      } else {
        const n = rank(top(dest)) - rank(top(p))
        if (n > 0 && n <= max) add(to, n)
      }
    }
  }
  if (spider && canMove(board, dealRow)) options.push(dealRow)
  return options
}

export function suggest(board: Board, previous?: Move) {
  const spider = board.game === 'spider'
  const priority = ({ from, to, count }: Move) => {
    if (from === -2) return 100
    if (from === -1) return 4
    if (to >= 12) return 38
    const p = board.piles[from], dest = board.piles[to]
    let score = previous?.from === to && previous.to === from && previous.count === count ? -100 : 0
    if (count === runLength(board, from)) score += 8
    else score -= 10
    if (p.length === count + board.down[from]) score += 14
    if (!dest.length) score += !spider && to >= 8 ? -13 : -7
    else if (!spider || suit(top(dest), board.suits) === suit(top(p), board.suits)) {
      score += 15 + Math.min(6, count)
      if (spider && runLength(board, to) + count === 13) score += 60
    }
    if (!spider && p.length > count) {
      const below = p[p.length - count - 1]
      if (board.home[suit(below, 4)] + 1 === rank(below)) score += 23
    }
    return score
  }
  return moves(board).sort((a, b) => priority(b) - priority(a))
}
