import assert from 'node:assert/strict'
import test from 'node:test'
import { cageMatches, kenkenPuzzles, mergeItemCosts, mergeStatus, puzzleMistakes, redeemMergeItem, slideTiles, startMerge, sudokuPuzzles, type MergeBoard, type NumberPuzzle } from '../src/web/minigames/numberPuzzles'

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

test('1024 keeps spawning and scoring after reaching the target', () => {
  const initial = board([512, 512, 512, 512, ...Array<number>(12).fill(0)])
  const cleared = slideTiles(initial, 'left', 0, 0)
  assert.deepEqual(cleared.cells.slice(0, 4), [1024, 1024, 2, 0])
  assert.equal(cleared.score, 2048)
  assert.equal(mergeStatus(cleared.cells), 'playing')
  const next = slideTiles(cleared, 'left', 0, 0)
  assert.deepEqual(next.cells.slice(0, 4), [2048, 2, 2, 0])
  assert.equal(next.score, 4096)
  assert.equal(next.moves, 2)
})

test('a full board with a large tile stops only when there is no adjacent pair', () => {
  const blocked = [1024, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]
  assert.equal(mergeStatus(blocked), 'lost')
  const dead = board(blocked)
  assert.equal(slideTiles(dead, 'up', 0, 0), dead)
  blocked[4] = 1024
  assert.equal(mergeStatus(blocked), 'playing')
})

test('1024 sorting spends points once, preserves every tile and skips slides and merges', () => {
  const cells = [0, 8, 0, 2, 64, 8, 128, 4, ...Array<number>(8).fill(0)]
  const initial = { ...board(cells), score: 2 * mergeItemCosts.sort, moves: 14, spawned: 3, merged: [5] }
  const sorted = redeemMergeItem(initial, 'sort')
  assert.deepEqual(sorted, { cells: [128, 64, 8, 8, 4, 2, ...Array<number>(10).fill(0)],
    score: mergeItemCosts.sort, moves: 14, spawned: -1, merged: [] })
  assert.equal(initial.cells[0], 0)
  assert.equal(redeemMergeItem(sorted, 'sort'), sorted)
})

test('1024 bottom-right sorting keeps equal tiles next to each other at every row turn', () => {
  const initial = { ...board([
    4, 1024, 0, 32,
    128, 8, 2048, 256,
    16, 0, 512, 2,
    64, 4, 256, 32,
  ]), score: 128, moves: 10, merged: [1], spawned: 6 }
  const sorted = redeemMergeItem(initial, 'sortBottomRight')
  assert.deepEqual(sorted, { cells: [
    4, 2, 0, 0,
    4, 8, 16, 32,
    256, 128, 64, 32,
    256, 512, 1024, 2048,
  ], score: 64, moves: 10, merged: [], spawned: -1 })
  assert.equal(redeemMergeItem(sorted, 'sortBottomRight'), sorted)
})

test('1024 clearing removes only tiles below 64 and leaves larger tiles in place', () => {
  const initial = { ...board([2, 4, 8, 16, 32, 64, 128, 256, ...Array<number>(8).fill(0)]), score: 2 * mergeItemCosts.clear }
  const cleared = redeemMergeItem(initial, 'clear')
  assert.deepEqual(cleared.cells, [0, 0, 0, 0, 0, 64, 128, 256, ...Array<number>(8).fill(0)])
  assert.equal(cleared.score, mergeItemCosts.clear)
  assert.equal(redeemMergeItem(cleared, 'clear'), cleared)
})

test('1024 merge planning sets up consecutive right swipes followed by consecutive down swipes', () => {
  const initial = { ...board([8, 8, 16, 32, 64, 128, ...Array<number>(10).fill(0)]), score: 128, moves: 12 }
  const planned = redeemMergeItem(initial, 'planBottomRight')
  assert.deepEqual(planned.cells.slice().sort((a, b) => a - b), initial.cells.slice().sort((a, b) => a - b))
  assert.equal(planned.cells[15], 128)
  assert.equal(planned.score, 64)
  assert.equal(planned.moves, 12)
  assert.equal(redeemMergeItem(planned, 'planBottomRight'), planned)

  // Try spawns at either end of the free slots. All six starting tiles can
  // combine into 256, which needs five successive merges of increasing value.
  for (const position of [0, 0.99]) {
    let game = planned
    for (const direction of ['right', 'down'] as const) {
      let steps = 0
      for (;;) {
        const next = slideTiles(game, direction, position, 0)
        if (next === game) break
        game = next
        steps++
        assert.ok(steps < 100)
      }
      assert.ok(steps >= 2)
    }
    assert.equal(game.cells[15], 256)
  }
  const unique = { ...board([8, 16, 32, 64, ...Array<number>(12).fill(0)]), score: 128 }
  assert.equal(redeemMergeItem(unique, 'planBottomRight'), unique)
})

test('1024 items respect the balance, remain available after 1024 and can rescue a blocked board', () => {
  const blocked = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]
  for (const item of ['sort', 'sortBottomRight', 'planBottomRight', 'clear'] as const) {
    const initial = { ...board(blocked), score: mergeItemCosts[item] }
    const short = { ...initial, score: initial.score - 1 }
    assert.equal(redeemMergeItem(short, item), short)
    const won = { ...initial, cells: [1024, ...blocked.slice(1)] }
    assert.equal(redeemMergeItem(won, item).score, 0)
    assert.equal(mergeStatus(initial.cells), 'lost')
    const rescued = redeemMergeItem(initial, item)
    assert.equal(rescued.score, 0)
    assert.equal(mergeStatus(rescued.cells), 'playing')
    if (item === 'clear') {
      assert.deepEqual(rescued.cells, Array(16).fill(0))
      const next = slideTiles(rescued, 'up', 0, 0)
      assert.deepEqual(next.cells.filter(Boolean), [2])
      assert.equal(next.score, 0)
      assert.equal(next.moves, 1)
    }
  }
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
