import assert from 'node:assert/strict'
import test from 'node:test'
import { arcadeRandom } from '../src/web/minigames/arcadeRandom'
import {
  GARDEN_SIZE, findGardenMove, gardenHasMove, gardenMatches, gardenNextMilestone, gardenSpecies, settleGarden,
  startGarden, swapFlowers, useGardenItem, type GardenState,
} from '../src/web/minigames/glyph-garden-rules'

const opening = startGarden(arcadeRandom(31))
const quiet = Array.from({ length: GARDEN_SIZE ** 2 }, (_, i) => (i % 7 + 2 * Math.floor(i / 7)) % 4)
// Changing this flower creates just one legal swap, 26–27. It blooms 19, 26 and 33.
const oneMove = [...quiet]
oneMove[27] = 1

function frostAt(cells: number[], layers: number) {
  return opening.frost.map((_, i) => cells.includes(i) ? layers : 0)
}

function refill(colors: number[]) {
  const random = arcadeRandom(73)
  let i = 0
  return () => i < colors.length ? (colors[i++] + 0.1) / 4 : random()
}

function topTriple(state = opening) {
  const board = [...oneMove]
  board.fill(3, 0, 3)
  board[3] = 0
  const matched = gardenMatches(board)
  assert.deepEqual(matched, [0, 1, 2])
  return { ...state, board, matched, chain: 1 }
}

test('only a completed legal exchange advances the turn count or unlocks a new flower', () => {
  const state = { ...opening, board: oneMove, turnsPlayed: 4, inventory: { ...opening.inventory, steps: 1, bomb: 1 } }
  assert.equal(gardenSpecies(state), 4)
  for (const pair of [[0, 1], [0, 48], [6, 7]]) assert.equal(swapFlowers(state, pair[0], pair[1]), state)
  const extra = useGardenItem(state, 'steps')
  assert.equal(extra.moves, state.moves + 2)
  assert.equal(extra.turnsPlayed, 4)
  assert.equal(gardenSpecies(extra), 4)
  const used = useGardenItem(extra, 'bomb', 0)
  assert.equal(settleGarden(used, arcadeRandom(42)).turnsPlayed, 4)
  assert.equal(swapFlowers(used, 26, 27), used)
  const rescued = settleGarden({ ...topTriple(state), moves: 0 }, refill([0, 1, 2]))
  assert.equal(rescued.stepsRescued, true)
  assert.deepEqual([rescued.moves, rescued.turnsPlayed, gardenSpecies(rescued)], [2, 4, 4])
  for (const [turn, kinds] of [[4, 5], [7, 6], [15, 7]]) {
    const before = { ...extra, turnsPlayed: turn }
    assert.equal(gardenSpecies(before), kinds - 1)
    const swapped = swapFlowers(before, 26, 27)
    assert.equal(swapped.turnsPlayed, turn + 1)
    assert.equal(gardenSpecies(swapped), kinds)
    // Even a refill that rolls only the first color must introduce the milestone flower.
    const next = settleGarden(swapped, () => 0)
    assert.equal(next.turnsPlayed, turn + 1)
    assert.ok(next.board.includes(kinds - 1), 'the new flower must enter the actual refill')
  }
})

test('the next-event hint skips the fifth-turn orchid if it has already opened from points', () => {
  const before = { ...opening, turnsPlayed: 4 }
  assert.deepEqual(gardenNextMilestone(before), { turn: 5, species: 5 })
  const earlyOrchid = { ...before, score: before.course.orchidScore }
  assert.equal(gardenSpecies(earlyOrchid), 5)
  assert.deepEqual(gardenNextMilestone(earlyOrchid), { turn: 6, frost: 1, layers: 1 })
  assert.deepEqual(gardenNextMilestone({ ...opening, turnsPlayed: 13 }), { turn: 14, frost: 2, layers: 1 })
  const harder = { ...startGarden(arcadeRandom(4), 31), turnsPlayed: 13 }
  assert.deepEqual(gardenNextMilestone(harder), { turn: 14, frost: 2, layers: 2 })
  assert.equal(gardenNextMilestone({ ...harder, status: 'won' }), null)
})

test('frost blocks either exchange endpoint and hints agree with the move the player can make', () => {
  const state = { ...opening, board: oneMove }
  for (const endpoint of [26, 27]) {
    const blocked = { ...state, frost: frostAt([endpoint], 1) }
    assert.equal(swapFlowers(blocked, 26, 27), blocked)
    assert.equal(swapFlowers(blocked, 27, 26), blocked)
    assert.equal(findGardenMove(oneMove, 1, 3, blocked.frost), undefined)
    assert.equal(gardenHasMove(oneMove, blocked.frost), false)
  }
  const frost = frostAt([19], 2)
  const hint = findGardenMove(oneMove, 1, 3, frost)
  assert.deepEqual(hint, [26, 27])
  assert.ok(hint)
  const swap = swapFlowers({ ...state, frost }, ...hint)
  assert.deepEqual(swap.matched, [19, 26, 33])
  assert.equal(settleGarden(swap, arcadeRandom(17)).frost[19], 1)
})

test('a bloom thaws each hit or edge neighbor once per wave; diagonals and wrapped neighbors stay frozen', () => {
  const pending = { ...topTriple(), frost: frostAt([1, 3, 6, 8, 10], 2) }
  const cascade = settleGarden(pending, refill([2, 2, 2]))
  assert.deepEqual(cascade.matched, [0, 1, 2])
  assert.deepEqual(new Set(cascade.thawed), new Set([1, 3, 8]))
  assert.equal(cascade.frost[1], 1)
  assert.equal(cascade.frost[3], 1)
  assert.equal(cascade.frost[8], 1)
  assert.equal(cascade.frost[6], 2)
  assert.equal(cascade.frost[10], 2)
  assert.equal(pending.frost[1], 2)
  const next = settleGarden(cascade, refill([0, 1, 2]))
  assert.deepEqual(next.frost, frostAt([6, 10], 2))
  assert.equal(next.turnsPlayed, pending.turnsPlayed)
})

test('a targeted tool can clear a frozen flower and each neighboring frost layer without spending a turn', () => {
  const state = { ...opening, board: oneMove, frost: frostAt([0, 1, 9, 15, 16], 2),
    inventory: { ...opening.inventory, bomb: 1 } }
  const used = useGardenItem(state, 'bomb', 0)
  assert.deepEqual(used.matched, [0, 1, 7, 8])
  const resolved = settleGarden(used, arcadeRandom(41))
  assert.deepEqual(new Set(resolved.thawed), new Set([0, 1, 9, 15]))
  assert.equal(resolved.frost[16], 2)
  for (const i of resolved.thawed) assert.equal(resolved.frost[i], 1)
  assert.equal(resolved.moves, state.moves)
  assert.equal(resolved.turnsPlayed, state.turnsPlayed)
})

test('a board whose only swap is frozen reshuffles for free and offers a playable hint with frost in place', () => {
  const board = [...oneMove]
  // Restoring the top row recreates the single-move board, with the swap still sealed.
  board.fill(2, 0, 3)
  const pending = { ...opening, board, matched: gardenMatches(board), chain: 1 }
  assert.deepEqual(pending.matched, [0, 1, 2])
  const frost = frostAt([26], 2)
  const result = settleGarden({ ...pending, frost }, refill([0, 1, 2]))
  assert.equal(result.reshuffled, true)
  assert.deepEqual(result.frost, frost)
  assert.equal(result.moves, pending.moves)
  assert.equal(result.turnsPlayed, pending.turnsPlayed)
  assert.deepEqual(gardenMatches(result.board), [])
  const hint = findGardenMove(result.board, undefined, 3, result.frost)
  assert.ok(hint)
  assert.notEqual(swapFlowers(result, ...hint), result)
})

test('a scheduled frost arrives after the whole cascade just once, even when a tool is then used on the same turn', () => {
  const board = [...oneMove]
  for (const i of [0, 2, 8]) board[i] = 3
  board[3] = 0
  assert.deepEqual(gardenMatches(board), [])
  const swap = swapFlowers({ ...opening, board, turnsPlayed: 5 }, 1, 8)
  assert.equal(swap.turnsPlayed, 6)
  assert.deepEqual(swap.matched, [0, 1, 2])
  const cascade = settleGarden(swap, () => 0.45)
  assert.equal(cascade.chain, 2)
  assert.ok(cascade.matched.length)
  assert.deepEqual(cascade.frostAdded, [])
  assert.ok(cascade.frost.every(layers => layers === 0))
  let settled = cascade
  const random = arcadeRandom(13)
  while (settled.matched.length) settled = settleGarden(settled, random)
  assert.equal(settled.frostAdded.length, 1)
  assert.equal(settled.frost[settled.frostAdded[0]], 1)
  let item = useGardenItem({ ...settled, inventory: { ...settled.inventory, bomb: 1 } }, 'bomb', 48)
  while (item.matched.length) {
    item = settleGarden(item, random)
    assert.deepEqual(item.frostAdded, [])
    assert.equal(item.turnsPlayed, 6)
  }
})

test('numbered gardens replay the same flowers and frost, including later multi-layer rounds', () => {
  let left: GardenState = startGarden(() => 0, 37)
  let right = startGarden(() => 0.99, 37)
  const doubleLayers: number[] = []
  for (let turn = 1; turn <= 18; turn++) {
    const move = findGardenMove(left.board, undefined, 3, left.frost)
    assert.ok(move, 'every live board must have a legal swap')
    left = swapFlowers(left, ...move)
    right = swapFlowers(right, ...move)
    assert.equal(left.turnsPlayed, turn)
    do {
      left = settleGarden(left, () => 0)
      right = settleGarden(right, () => 0.99)
      assert.deepEqual(left, right)
    } while (left.matched.length)
    if (turn < 6 || (turn - 6) % 4 !== 0) assert.deepEqual(left.frostAdded, [])
    if (turn === 6 || turn === 10) assert.equal(left.frostAdded.length, 1)
    assert.ok(left.frost.filter(Boolean).length <= 4)
    if (left.frost.some(layers => layers === 2)) doubleLayers.push(turn)
  }
  assert.ok(doubleLayers.some(turn => turn >= 14))
  assert.equal(gardenSpecies(left), 7)
})
