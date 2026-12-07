import assert from 'node:assert/strict'
import test from 'node:test'
import { arcadeRandom } from '../src/web/minigames/arcadeRandom'
import {
  GARDEN_SIZE, gardenMatches, settleGarden, startGarden, swapFlowers, useGardenItem, type GardenItem,
} from '../src/web/minigames/glyph-garden-rules'

const opening = startGarden(arcadeRandom(47))
const emptyBag = { bomb: 0, laser: 0, vortex: 0, steps: 0 }
const quiet = Array.from({ length: GARDEN_SIZE ** 2 }, (_, i) => (i % GARDEN_SIZE + Math.floor(i / GARDEN_SIZE)) % 2)

// Refills visit each column from left to right, filling its holes from bottom to top.
function refillFlowers(colors: number[], species = 4) {
  const random = arcadeRandom(39)
  let offset = 0
  return () => offset < colors.length ? (colors[offset++] + 0.1) / species : random()
}

function wave(board: number[]) {
  return { ...opening, board, matched: gardenMatches(board), chain: 1 }
}

test('each natural wave awards only its strongest combination of maximal lines', () => {
  const cases: [string, number[][], GardenItem | null][] = [
    ['three', [[14, 15, 16]], null],
    ['four', [[14, 15, 16, 17]], null],
    ['five across', [[14, 15, 16, 17, 18]], 'bomb'],
    ['seven down cannot split into two triples', [[2, 9, 16, 23, 30, 37, 44]], 'bomb'],
    ['3 + 3 at a corner', [[16, 17, 18], [18, 25, 32]], 'laser'],
    ['3 + 3 in separate colors', [[0, 1, 2], [39, 40, 41]], 'laser'],
    ['3 + 4 crossing', [[14, 15, 16, 17], [9, 16, 23]], 'vortex'],
    ['4 + 4 in separate colors', [[0, 1, 2, 3], [38, 39, 40, 41]], 'vortex'],
    ['3 + 5 crossing', [[7, 8, 9, 10, 11], [2, 9, 16]], 'steps'],
    ['5 + 4 + 3 in one wave', [[0, 1, 2, 3, 4], [21, 22, 23, 24], [45, 46, 47]], 'steps'],
  ]
  for (const [name, lines, reward] of cases) {
    const board = [...quiet]
    for (const line of lines) {
      const color = line === lines[0] || line.some(cell => lines[0].includes(cell)) ? 2 : 3
      for (const cell of line) board[cell] = color
    }
    const pending = wave(board)
    assert.deepEqual(new Set(pending.matched), new Set(lines.flat()), name)
    const resolved = settleGarden(pending, arcadeRandom(81))
    assert.deepEqual(resolved.inventory, reward ? { ...emptyBag, [reward]: 1 } : emptyBag, name)
    assert.equal(resolved.lastReward, reward, name)
    assert.deepEqual(resolved.rewards, reward ? [reward] : [], name)
    assert.equal(resolved.gain, pending.matched.length * 40, name)
  }
})

test('a refill can earn a new item, and consecutive triples cannot combine across waves', () => {
  const board = [...quiet]
  for (const i of [0, 2, 8]) board[i] = 2
  for (const i of [1, 3, 4]) board[i] = 3
  assert.deepEqual(gardenMatches(board), [])
  const swapped = swapFlowers({ ...opening, board }, 1, 8)
  assert.deepEqual(swapped.matched, [0, 1, 2])
  for (const nextColor of [2, 3]) {
    const cascade = settleGarden(swapped, refillFlowers([nextColor, nextColor, nextColor]))
    assert.deepEqual(cascade.inventory, emptyBag)
    assert.deepEqual(cascade.matched, nextColor === 2 ? [0, 1, 2] : [0, 1, 2, 3, 4])
    const result = settleGarden(cascade, arcadeRandom(12))
    assert.deepEqual(result.inventory, { ...emptyBag, bomb: Number(nextColor === 3) })
    assert.equal(result.moves, opening.moves - 1)
  }
})

test('bombs clip to the board, lasers hit their intersection once, and vortices follow the chosen flower', () => {
  const state = { ...opening, board: quiet, inventory: { bomb: 2, laser: 1, vortex: 1, steps: 1 } }
  const cases: [GardenItem, number, number[]][] = [
    ['bomb', 0, [0, 1, 7, 8]],
    ['bomb', 27, [19, 20, 26, 27, 33, 34]],
    ['bomb', 24, [16, 17, 18, 23, 24, 25, 30, 31, 32]],
    ['laser', 24, [3, 10, 17, 21, 22, 23, 24, 25, 26, 27, 31, 38, 45]],
    ['vortex', 1, quiet.flatMap((kind, index) => kind === quiet[1] ? [index] : [])],
  ]
  for (const [item, cell, expected] of cases) {
    const used = useGardenItem(state, item, cell)
    assert.equal(used.activeItem, item)
    assert.deepEqual([...used.matched].sort((a, b) => a - b), expected)
    assert.deepEqual(used.inventory, { ...state.inventory, [item]: state.inventory[item] - 1 })
    assert.equal(used.moves, state.moves)
    assert.equal(useGardenItem(used, 'steps'), used)
    assert.equal(swapFlowers(used, 0, 1), used)
  }
  for (const invalid of [undefined, -1, 49, 1.5]) assert.equal(useGardenItem(state, 'bomb', invalid), state)
  assert.equal(useGardenItem(opening, 'laser', 24), opening)
})

test('item hits award points, harvests and flower beds while leaving the requested bouquet intact', () => {
  const campaign = startGarden(arcadeRandom(47), 11)
  const state = { ...campaign, board: quiet,
    course: { ...campaign.course, target: 160, beds: [0, 1, 48], bedGoal: 2, flower: 0, harvest: 2, seed: undefined },
    bedsLeft: [0, 1, 48], inventory: { ...emptyBag, bomb: 1 } }
  const result = settleGarden(useGardenItem(state, 'bomb', 0), refillFlowers([1, 0, 0, 1]))
  assert.equal(result.score, 4 * 40)
  assert.equal(result.harvested, 2)
  assert.deepEqual(result.bedsLeft, [48])
  assert.equal(result.ordersFilled, 0)
  assert.equal(result.status, 'playing')
  assert.equal(result.moves, state.moves)
  assert.deepEqual(result.inventory, emptyBag)
  const complete = { ...state, ordersFilled: state.course.orders }
  const win = settleGarden(useGardenItem(complete, 'bomb', 0), refillFlowers([1, 0, 0, 1]))
  assert.equal(win.status, 'won')
})

test('a laser earns no direct reward but a five-flower line from its refill earns a bomb', () => {
  const state = { ...opening, board: quiet, inventory: { ...emptyBag, laser: 1 } }
  const used = useGardenItem(state, 'laser', 6)
  const cascade = settleGarden(used, refillFlowers([3, 3, 3, 3, 3, 1, 0, 1, 0, 1, 0, 1, 0]))
  assert.deepEqual(cascade.inventory, emptyBag)
  assert.equal(cascade.lastReward, null)
  assert.deepEqual(cascade.matched, [0, 1, 2, 3, 4])
  assert.equal(cascade.activeItem, null)
  const result = settleGarden(cascade, arcadeRandom(29))
  assert.deepEqual(result.inventory, { ...emptyBag, bomb: 1 })
  assert.equal(result.moves, opening.moves)
})

test('step tokens can be used on demand and rescue a last turn only after all blooms and victory checks', () => {
  const state = { ...opening, inventory: { ...emptyBag, steps: 2 } }
  const manual = useGardenItem(state, 'steps')
  assert.equal(manual.moves, state.moves + 2)
  assert.equal(manual.inventory.steps, 1)
  assert.equal(useGardenItem(opening, 'steps'), opening)

  const board = [...quiet]
  board.fill(2, 0, 3)
  const pending = { ...wave(board), inventory: state.inventory, moves: 0 }
  const cascade = settleGarden(pending, refillFlowers([2, 2, 2]))
  assert.deepEqual([cascade.status, cascade.moves, cascade.inventory.steps], ['playing', 0, 2])
  const rescued = settleGarden(cascade, refillFlowers([0, 1, 0]))
  assert.deepEqual([rescued.status, rescued.moves, rescued.inventory.steps], ['playing', 2, 1])
  assert.equal(rescued.stepsRescued, true)
  const lost = settleGarden({ ...pending, inventory: emptyBag }, refillFlowers([0, 1, 0]))
  assert.equal(lost.status, 'lost')
  const won = settleGarden({ ...pending, score: opening.course.target - 120 }, refillFlowers([0, 1, 0], 5))
  assert.deepEqual([won.status, won.moves, won.inventory.steps], ['won', 0, 2])
  assert.equal(useGardenItem(won, 'steps'), won)
})

test('a token earned from the last move can rescue the same move', () => {
  const board = [...quiet]
  for (const cell of [0, 1, 2, 3, 4, 7, 14]) board[cell] = 2
  const result = settleGarden({ ...wave(board), moves: 0 }, refillFlowers([0, 1, 0, 1, 0, 1, 0]))
  assert.deepEqual(result.matched, [])
  assert.deepEqual(result.rewards, ['steps'])
  assert.equal(result.stepsRescued, true)
  assert.deepEqual([result.status, result.moves, result.inventory.steps], ['playing', 2, 0])
})
