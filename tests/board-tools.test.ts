import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceRun, candidateMask, newRun } from '../src/web/minigames/numberSession'
import { kenkenPuzzles, redeemMergeItem, slideTiles, sudokuPuzzles } from '../src/web/minigames/numberPuzzles'

test('pencil marks respect known rows, columns, boxes and complete cage combinations', () => {
  const sudoku = sudokuPuzzles[0], kenken = kenkenPuzzles[0]
  assert.equal(candidateMask(sudoku, sudoku.givens, 2), (1 << 3) | (1 << 7))
  assert.equal(candidateMask(kenken, kenken.givens, 0), 3)
  assert.equal(candidateMask(kenken, kenken.givens, 3), 1 << 2)
  for (const puzzle of [...sudokuPuzzles, ...kenkenPuzzles]) {
    const values = puzzle.givens.slice()
    for (const [index, digit] of puzzle.solution.entries()) {
      const mask = candidateMask(puzzle, values, index)
      if (values[index]) assert.equal(mask, 0)
      else assert.ok(mask & (1 << (digit - 1)))
      values[index] = digit
    }
    assert.deepEqual(values, puzzle.solution)
  }
})

test('a blocked direction preserves a 1024 streak while a purchase ends it without reducing earned points', () => {
  const run = newRun()
  run.board.cells = [32, 32, 64, ...Array<number>(13).fill(0)]
  const first = advanceRun(run, slideTiles(run.board, 'left', 0, 0))
  assert.equal(first.streak, 1)
  assert.equal(advanceRun(first, slideTiles(first.board, 'up', 0, 0)), first)
  const second = advanceRun(first, slideTiles(first.board, 'left', 0, 0))
  assert.equal(second.streak, 2)
  const purchase = advanceRun(second, redeemMergeItem(second.board, 'clear'))
  assert.equal(purchase.streak, 0)
  assert.equal(purchase.longest, 2)
  assert.equal(purchase.board.score, 64)
  assert.equal(purchase.earned, 192)
  assert.equal(purchase.best, 192)
})
