import gomoku from './puzzles/gomoku.json' with { type: 'json' }
import go from './puzzles/go.json' with { type: 'json' }
import halma from './puzzles/halma.json' with { type: 'json' }
import { newMatch, type StoneGame, type StoneMatch } from './stoneRules'

export interface StonePuzzle {
  black: number[]
  white: number[]
  moves: number
  capture?: number
}

export const stonePuzzles: Record<StoneGame, StonePuzzle[]> = { gomoku, go, halma }

export function openStonePuzzle(game: StoneGame, puzzle?: StonePuzzle) {
  const match = newMatch(game)
  if (puzzle) {
    match.cells.fill(0)
    for (const point of puzzle.black) match.cells[point] = 1
    for (const point of puzzle.white) match.cells[point] = 2
  }
  return match
}

export function solvedStonePuzzle(match: StoneMatch, puzzle: StonePuzzle) {
  return puzzle.capture !== undefined ? match.captures[0] >= puzzle.capture : match.winner === 1
}
