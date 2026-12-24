import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COLS, ROWS, createCrystals, fallMs, landingY, moveCrystal, type CrystalGame, type CrystalMode,
} from '../src/web/minigames/grid-games/crystals'

test('the opening lesson clears with a single drop or the same number of gravity steps', () => {
  const start = createCrystals(1)
  const initial = structuredClone(start)
  const end = moveCrystal(start, 'drop')
  assert.deepEqual(start, initial)
  assert.equal(end.status, 'won')
  assert.equal(end.lines, 1)
  assert.deepEqual(end.clearedRows, [ROWS - 1])
  assert.equal(end.score, 100 + ROWS - 1)
  assert.equal(moveCrystal(end, 'left'), end)
  let timed = start
  for (let i = 0; i < ROWS; i++) timed = moveCrystal(timed, 'tick')
  assert.deepEqual(timed, { ...end, score: 100 })
})

test('walls, locked cells, rotation and landing guides respect the same boundaries', () => {
  let game = createCrystals(4)
  game = moveCrystal(game, 'rotate')
  assert.equal(landingY(game), ROWS - 3)
  assert.equal(moveCrystal(game, 'drop').lines, 1)
  for (let i = 0; i < 3; i++) game = moveCrystal(game, 'left')
  assert.equal(moveCrystal(game, 'left'), game)
  assert.equal(landingY(game), ROWS - 4)
  const across = moveCrystal(game, 'rotate')
  assert.equal(across.piece.x, 0)
  assert.equal(landingY(across), ROWS - 2)
  while (game.piece.y < ROWS - 4) game = moveCrystal(game, 'down')
  assert.equal(game.score, ROWS - 4)
  game = moveCrystal(game, 'down')
  assert.equal(game.index, 1)
  assert.equal(game.lines, 0)
  assert.equal(game.board[(ROWS - 4) * COLS], 2)
})

function brokenSeam(mode?: CrystalMode) {
  const start = createCrystals(1, undefined, mode)
  // The pair clears row 12. A suspended crystal sits above the gap in row 13.
  start.board.copyWithin((ROWS - 2) * COLS, (ROWS - 1) * COLS)
  start.board.fill(3, (ROWS - 1) * COLS)
  start.board[(ROWS - 1) * COLS] = 0
  start.board[(ROWS - 3) * COLS] = 4
  start.target = 0
  return start
}

test('a broken seam releases isolated crystals into another clear, counting the chain once', () => {
  const start = brokenSeam()
  assert.equal(start.mode, 'cascade')
  const cleared = moveCrystal(start, 'drop')
  assert.equal(cleared.status, 'playing')
  assert.equal(cleared.chain, 2)
  assert.equal(cleared.lines, 2)
  assert.deepEqual(cleared.clearedRows, [ROWS - 2, ROWS - 1])
  assert.equal(cleared.score, 100 + 200 + ROWS - 2)
  assert.ok(cleared.board.every(value => value === 0))
  const next = moveCrystal(cleared, 'drop')
  assert.equal(next.chain, 0)
  assert.deepEqual(next.clearedRows, [])
})

test('classic gravity moves a row intact and leaves the hole below it without chaining', () => {
  const start = brokenSeam('classic')
  const expected = [...Array(COLS).fill(0), ...start.board.slice(0, -2 * COLS), ...start.board.slice(-COLS)]
  const result = moveCrystal(start, 'drop')
  assert.equal(result.mode, 'classic')
  assert.equal(result.chain, 1)
  assert.equal(result.lines, 1)
  assert.deepEqual(result.clearedRows, [ROWS - 2])
  assert.equal(result.score, 100 + ROWS - 2)
  assert.deepEqual(result.board, expected)
})

test('classic gravity clears two separated rows at once and preserves the row between them', () => {
  const start = moveCrystal(createCrystals(4, undefined, 'classic'), 'rotate')
  // The vertical triple completes the two outer rows and leaves its center cell.
  start.board.copyWithin((ROWS - 3) * COLS, (ROWS - 1) * COLS)
  start.board[(ROWS - 2) * COLS] = 5
  start.board[(ROWS - 4) * COLS + 1] = 4
  const result = moveCrystal(start, 'drop')
  assert.equal(result.status, 'won')
  assert.equal(result.lines, 2)
  assert.equal(result.chain, 1)
  assert.deepEqual(result.clearedRows, [ROWS - 3, ROWS - 1])
  assert.deepEqual(result.board, [
    ...Array((ROWS - 2) * COLS).fill(0),
    0, 4, 0, 0, 0, 0, 0, 0,
    5, 0, 0, 2, 0, 0, 0, 0,
  ])
})

test('free play speeds up, shows the next piece and stops when the shaft is blocked', () => {
  let game = createCrystals(undefined, 123)
  assert.deepEqual(game, createCrystals(undefined, 123))
  assert.equal(game.target, 0)
  assert.ok(fallMs({ ...game, lines: 30 }) < fallMs(game))
  for (let i = 0; i < ROWS && game.status === 'playing'; i++) {
    const next = game.next
    game = moveCrystal(game, 'drop')
    assert.deepEqual(game.piece, next)
  }
  assert.equal(game.status, 'lost')
  assert.equal(moveCrystal(game, 'drop'), game)
})

// Try each orientation and reachable column using only the player's controls.
function playPiece(start: CrystalGame) {
  let best = start, bestCost = Infinity, facing = start
  for (let turn = 0; turn < 4; turn++) {
    let game = facing
    for (let i = 0; i < COLS; i++) game = moveCrystal(game, 'left')
    while (true) {
      const result = moveCrystal(game, 'drop')
      // Prefer a low, even surface and avoid trapping holes under the stack.
      let cost = 0, previous = 0
      for (let x = 0; x < COLS; x++) {
        let height = 0
        for (let y = 0; y < ROWS; y++) {
          if (result.board[y * COLS + x]) height ||= ROWS - y
          else if (height) cost += 10
        }
        cost += height ** 2
        if (x) cost += 3 * Math.abs(height - previous)
        previous = height
      }
      if (result.status === 'won') return result
      if (result.status !== 'lost' && cost < bestCost) {
        best = result
        bestCost = cost
      }
      const right = moveCrystal(game, 'right')
      if (right === game) break
      game = right
    }
    facing = moveCrystal(facing, 'rotate')
    if (facing === start) break
  }
  return best
}

for (const mode of ['cascade', 'classic'] as const) {
  test(mode + ' mode clears all 50 numbered shafts by ordinary placements', () => {
    const layouts = new Set<string>()
    for (let level = 1; level <= 50; level++) {
      let game = createCrystals(level, undefined, mode)
      layouts.add(game.board.map(cell => cell ? '#' : '.').join(''))
      assert.ok(game.target > 0 && fallMs(game) > 0)
      for (let step = 0; step < 60 && game.status === 'playing'; step++) game = playPiece(game)
      assert.equal(game.mode, mode)
      assert.equal(game.status, 'won', 'Level ' + level)
    }
    assert.equal(layouts.size, 50)
  })
}
