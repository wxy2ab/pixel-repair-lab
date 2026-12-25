import test from 'node:test'
import assert from 'node:assert/strict'
import { computerReversi, createReversi, playReversi, reversiFlips, reversiMoves, reversiScore } from '../src/web/minigames/reversiRules'

test('a move brackets and flips discs in all eight directions', () => {
  const match = createReversi(['B.B.B', '.WWW.', 'BW.WB', '.WWW.', 'B.B.B'])
  assert.equal(reversiFlips(match, 12).length, 8)
  const next = playReversi(match, 12)
  assert.deepEqual(reversiScore(next), { black: 17, white: 0 })
  assert.equal(next.winner, 1)
  assert.equal(match.cells[12], 0, 'moves do not mutate the previous board')
})

test('missing squares and board edges stop capture lines', () => {
  const match = createReversi(['B#W.', '....', '.BW.', '....'])
  assert.deepEqual(reversiFlips(match, 3, 1), [])
  assert.deepEqual(reversiFlips(match, 4, 1), [])
  assert.strictEqual(playReversi(match, 1), match)
  assert.strictEqual(playReversi(match, 3), match)
  assert.strictEqual(playReversi(match, -1), match)
})

test('a player without a move is skipped and game ends when neither can move', () => {
  const start = createReversi(['BW.W.'])
  assert.deepEqual(reversiMoves(start), [2])
  const after = playReversi(start, 2)
  assert.equal(after.turn, 1)
  assert.equal(after.passed, 2)
  assert.equal(after.winner, null)
  assert.deepEqual(reversiMoves(after), [4])
  const end = playReversi(after, 4)
  assert.equal(end.winner, 1)
  assert.deepEqual(reversiScore(end), { black: 5, white: 0 })
  assert.strictEqual(playReversi(end, 0), end)
})

test('a blocked starting board is scored even with empty squares', () => {
  const match = createReversi(['BB#.', 'WW#.'])
  assert.equal(match.winner, 0)
  assert.deepEqual(reversiScore(match), { black: 2, white: 2 })
  assert.strictEqual(computerReversi(match), match)
  assert.throws(() => createReversi(['BW', '.']), /Invalid/)
  assert.throws(() => createReversi(['BX']), /Invalid/)
})

test('computer picks a legal move and does not alter the previous state', () => {
  const match = createReversi(['....', '.WB.', '.BW.', '....'])
  const legal = reversiMoves(match)
  const next = computerReversi(match)
  assert.ok(next.last !== null && legal.includes(next.last))
  assert.equal(match.last, null)
  assert.equal(match.cells.filter(cell => cell !== 0).length, 4)
})

test('an initial side with no legal move is skipped', () => {
  const match = createReversi(['BW.'], 2)
  assert.equal(match.turn, 1)
  assert.equal(match.passed, 2)
  assert.deepEqual(reversiMoves(match), [2])
})
