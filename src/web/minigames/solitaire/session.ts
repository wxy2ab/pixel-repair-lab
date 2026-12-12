import { deal } from './deals'
import { play, spiderSuits, won, type Board, type Move, type Solitaire, type Suits } from './rules'

export type Session = {
  seed: number; level?: number; index: number
  boards: Board[]; history: Move[]; route: Move[]
}
export const slot = (game: Solitaire, level?: number) =>
  'pixel-repair-lab:solitaire:' + game + (level ? ':level' : ':free')

export function newSession(game: Solitaire, level?: number, seed?: number, suits: Suits = 1): Session {
  const actual = seed ?? (level || 1 + Math.floor(Math.random() * 0xffffffff))
  const { board, route } = deal(game, level ? spiderSuits(level) : suits, actual, !!level)
  return { seed: actual, level, index: 0, boards: [board], history: [], route }
}

export function advance(s: Session, move: Move): Session | null {
  const next = play(s.boards[s.index], move)
  if (!next) return null
  return {
    ...s, index: s.index + 1, boards: s.boards.slice(0, s.index + 1).concat(next),
    history: s.history.slice(0, s.index).concat(move),
  }
}

// Replaying the input log also reconstructs both sides of the undo cursor.
// A stale seed or a move that no longer produces the saved board is ignored.
export function restore(game: Solitaire, level?: number, seed?: number): Session | undefined {
  try {
    const raw = localStorage.getItem(slot(game, level))
    if (!raw || raw.length > 200000) return
    const data = JSON.parse(raw)
    if (data.version !== 1 || data.game !== game || data.level !== level || (level && data.seed !== (seed ?? level)) ||
      !Number.isInteger(data.seed) || data.seed < 1 || data.seed > 0xffffffff || ![1, 2, 4].includes(data.suits) ||
      !Array.isArray(data.history) || data.history.length > 4096 || !Number.isInteger(data.index) ||
      data.index < 0 || data.index > data.history.length) return
    const session = newSession(game, level, data.seed, data.suits)
    for (const move of data.history) {
      const next = play(session.boards.at(-1)!, move)
      if (!next) return
      session.boards.push(next)
    }
    const board = session.boards[data.index]
    if (won(board) || JSON.stringify(board) !== data.position) return
    return { ...session, history: data.history, index: data.index }
  } catch { return }
}

export function persist(session: Session) {
  const { seed, level, index, history } = session
  const board = session.boards[index], { game, suits } = board
  const key = slot(game, level)
  try {
    if (level && !history.length) {
      if (JSON.parse(localStorage.getItem(key) ?? 'null')?.level === level) localStorage.removeItem(key)
    } else if (won(board)) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify({ version: 1, seed, game, level, index, suits, history, position: JSON.stringify(board) }))
  } catch { /* Private browsing or exhausted storage must not block the game. */ }
}
