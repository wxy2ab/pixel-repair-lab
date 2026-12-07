import assert from 'node:assert/strict'
import test from 'node:test'
import { cageMatches, kenkenPuzzles, mergeStatus, puzzleMistakes, slideTiles, startMerge, sudokuPuzzles, type MergeBoard, type NumberPuzzle } from '../src/web/minigames/numberPuzzles'

function board(cells: number[]): MergeBoard {
  return { cells, score: 0, moves: 0, merged: [], spawned: -1 }
}

test('1024 compresses before merging, merges a tile once and spawns only after a successful move', () => {
  assert.equal(startMerge(() => 0).cells.filter(Boolean).length, 2)
  const initial = board([2, 0, 2, 4, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0])
  const shifted = slideTiles(initial, 'left', .99, .95)
  assert.deepEqual(shifted.cells.slice(0, 8), [4, 4, 0, 0, 4, 4, 0, 0])
  assert.deepEqual(shifted.merged, [0, 4, 5])
  assert.equal(shifted.score, 12)
  assert.equal(shifted.cells[shifted.spawned], 4)
  assert.equal(initial.cells[0], 2)
  const still = board([2, 4, 0, 0, ...Array<number>(12).fill(0)])
  assert.equal(slideTiles(still, 'left', 0, 0), still)
  assert.equal(slideTiles(still, 'up', 0, 0), still)
  assert.deepEqual(slideTiles(still, 'right', .9, 0).cells.slice(0, 4), [0, 0, 2, 4])
  assert.deepEqual(slideTiles(still, 'down', 0, 0).cells.slice(12), [2, 4, 0, 0])
})

test('1024 distinguishes reaching the target, a blocked board, and a full board with a legal merge', () => {
  const pair = board([512, 512, ...Array<number>(14).fill(0)])
  const won = slideTiles(pair, 'right', 0, 0)
  assert.equal(won.cells[3], 1024)
  assert.equal(mergeStatus(won.cells), 'won')
  assert.equal(slideTiles(won, 'down', 0, 0), won)
  const blocked = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]
  assert.equal(mergeStatus(blocked), 'lost')
  blocked[4] = 2
  assert.equal(mergeStatus(blocked), 'playing')
})

test('cages implement the displayed operation, including exact ratios in either order', () => {
  for (const values of [[2, 4], [4, 2]]) {
    assert.ok(cageMatches({ operation: '÷', target: 2, cells: [0, 1] }, values))
    assert.ok(cageMatches({ operation: '−', target: 2, cells: [0, 1] }, values))
  }
  assert.ok(!cageMatches({ operation: '÷', target: 2, cells: [0, 1] }, [5, 2]))
  assert.ok(!cageMatches({ operation: '+', target: 2, cells: [0, 1] }, [0, 2]))
  assert.ok(cageMatches({ operation: '×', target: 12, cells: [0, 1, 2] }, [2, 3, 2]))
  assert.ok(cageMatches({ operation: '', target: 3, cells: [3] }, [3]))
})

// Search from just the published givens and cage labels. Stop as soon as a second solution is possible.
function solvePuzzle(puzzle: NumberPuzzle) {
  const { size, cages } = puzzle
  const grid = [...puzzle.givens]
  const solutions: number[][] = []
  function candidates(index: number) {
    const row = Math.floor(index / size), col = index % size
    const used = new Set<number>()
    grid.forEach((value, i) => {
      const r = Math.floor(i / size), c = i % size
      if (r === row || c === col || (!cages && Math.floor(r / 3) === Math.floor(row / 3) && Math.floor(c / 3) === Math.floor(col / 3))) used.add(value)
    })
    const cage = cages?.find(group => group.cells.includes(index))
    return Array.from({ length: size }, (_, i) => i + 1).filter(digit => {
      if (used.has(digit)) return false
      if (!cage) return true
      const contents = cage.cells.map(i => i === index ? digit : grid[i])
      return contents.includes(0) || cageMatches(cage, contents)
    })
  }
  function search() {
    if (solutions.length >= 2) return
    let next = -1
    let options: number[] = []
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]) continue
      const allowed = candidates(i)
      if (!allowed.length) return
      if (next === -1 || allowed.length < options.length) { next = i; options = allowed }
      if (allowed.length === 1) break
    }
    if (next === -1) { solutions.push([...grid]); return }
    for (const value of options) {
      grid[next] = value
      search()
      grid[next] = 0
    }
  }
  search()
  return solutions
}

for (const [game, puzzles] of Object.entries({ sudoku: sudokuPuzzles, kenken: kenkenPuzzles })) {
  test(`all published ${game} boards have exactly one solution and preserve their clues`, () => {
    assert.ok(puzzles.length >= 50)
    assert.equal(new Set(puzzles.map(puzzle => puzzle.solution.join(''))).size, puzzles.length)
    for (const puzzle of puzzles) {
      assert.deepEqual(solvePuzzle(puzzle), [puzzle.solution])
      assert.deepEqual(puzzleMistakes(puzzle, puzzle.givens), [])
      const first = puzzle.givens.indexOf(0), entries = [...puzzle.givens]
      entries[first] = (puzzle.solution[first] % puzzle.size) + 1
      assert.deepEqual(puzzleMistakes(puzzle, entries), [first])
      if (!puzzle.cages) continue
      assert.deepEqual(puzzle.cages.flatMap(cage => cage.cells).sort((a, b) => a - b), puzzle.solution.map((_, index) => index))
      for (const cage of puzzle.cages) {
        const reached = new Set([cage.cells[0]])
        for (const cell of reached) {
          for (const other of cage.cells) {
            if (Math.abs(Math.floor(cell / puzzle.size) - Math.floor(other / puzzle.size)) + Math.abs(cell % puzzle.size - other % puzzle.size) === 1) reached.add(other)
          }
        }
        assert.equal(reached.size, cage.cells.length)
      }
    }
  })
}
