import assert from 'node:assert/strict'
import test from 'node:test'
import { createField, reveal, toggleFlag, type Field } from '../src/web/minigames/grid-games/mines'

function adjacency(size: number) {
  const positions = Array.from({ length: size * size }, (_, i) => i)
  return positions.map(i => positions.filter(j => j !== i && Math.abs(j % size - i % size) <= 1
    && Math.abs(Math.floor(j / size) - Math.floor(i / size)) <= 1))
}

// Play as a human could, using only uncovered clues, visible flags and the total.
function solve(field: Field, neighbors: number[][]) {
  while (field.status === 'playing') {
    const before = field
    for (const [i, around] of neighbors.entries()) {
      const clue = field.cells[i]
      if (!clue.open || !clue.count) continue
      const covered = around.filter(j => !field.cells[j].open)
      if (covered.length === clue.count) {
        for (const j of covered) if (!field.cells[j].flag) field = toggleFlag(field, j)
      } else if (covered.filter(j => field.cells[j].flag).length === clue.count) {
        field = reveal(field, i)
      }
    }
    if (field.cells.filter(c => c.flag).length === field.mineCount) {
      for (const [i, cell] of field.cells.entries()) if (!cell.open && !cell.flag) field = reveal(field, i)
    }
    if (field === before) break
  }
  return field
}

test('every first tap in all 50 levels opens safely and admits a no-guess solution', () => {
  const layouts = new Set<string>()
  for (let level = 1; level <= 50; level++) {
    const start = createField(level)
    const around = adjacency(start.size)
    for (let i = 0; i < start.cells.length; i++) {
      const board = reveal(start, i)
      const label = `level ${level}, first tap ${i}`
      assert.equal(board.status, 'playing', label)
      assert.equal(board.cells.filter(c => c.mine).length, board.mineCount, label)
      assert.ok([i, ...around[i]].every(j => board.cells[j].open && !board.cells[j].mine), label)
      for (const [j, c] of board.cells.entries()) {
        assert.equal(c.count, around[j].filter(k => board.cells[k].mine).length, label)
      }
      const key = i + '/' + board.cells.map(c => Number(c.mine)).join('')
      assert.ok(!layouts.has(key), label)
      layouts.add(key)
      assert.equal(solve(board, around).status, 'won', label)
    }
    assert.deepEqual(start, createField(level))
  }
})

test('flagging before the first tap reserves neither a mine nor the first move', () => {
  const start = createField(1)
  const tagged = toggleFlag(start, 1)
  assert.equal(tagged.status, 'ready')
  assert.equal(reveal(tagged, 1), tagged)
  const playing = reveal(tagged, 0)
  assert.equal(playing.cells[1].mine, false)
  assert.equal(playing.cells[1].open, false)
  assert.equal(toggleFlag(playing, 0), playing)
  assert.deepEqual(reveal(toggleFlag(playing, 1), 0), reveal(start, 0))
  let full = start
  for (let i = 0; i < full.mineCount; i++) full = toggleFlag(full, i)
  assert.equal(toggleFlag(full, 5), full)
  assert.deepEqual(toggleFlag(tagged, 1), start)
})

test('opening a numbered cell requires matching flags and can expose a misplaced flag', () => {
  const board = reveal(createField(1), 0)
  assert.equal(reveal(board, 11), board)
  const lost = reveal(toggleFlag(board, 5), 11)
  assert.equal(lost.status, 'lost')
  assert.equal(lost.exploded, 4)
  assert.equal(lost.cells[5].flag, true)
  assert.equal(lost.cells[4].open, true)
  assert.equal(reveal(board, 4).exploded, 4)
  const chord = reveal(toggleFlag(board, 4), 11)
  assert.ok(chord.cells[5].open)
  const won = reveal(chord, 31)
  assert.equal(won.status, 'won')
  assert.ok(won.cells.every(c => c.flag === c.mine && c.open !== c.mine))
  for (const end of [won, lost]) {
    assert.equal(reveal(end, 2), end)
    assert.equal(toggleFlag(end, 2), end)
  }
})

test('free play can replay a seed or use a fresh board of the same size', () => {
  const play = (seed: number) => reveal(createField(21, seed), 7)
  assert.deepEqual(play(0), play(0))
  assert.notDeepEqual(play(0).cells, play(1).cells)
  assert.equal(play(1).size, 8)
  assert.equal(play(1).mineCount, 10)
})
