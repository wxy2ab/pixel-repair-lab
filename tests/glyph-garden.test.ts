import assert from 'node:assert/strict'
import test from 'node:test'
import { GARDEN_SIZE, GARDEN_TARGET, gardenHasMove, gardenMatches, gardenNeighbors, gardenOrderFlower, gardenOrderLength, settleGarden, startGarden, swapFlowers } from '../src/web/minigames/glyph-garden-rules'

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}
const quiet = Array.from({ length: 49 }, (_, i) => (i % GARDEN_SIZE + 2 * Math.floor(i / GARDEN_SIZE)) % 4)

test('every new garden starts with four species, no free bloom, and a legal move', () => {
  for (let n = 0; n < 125; n++) {
    const state = startGarden(n ? seeded(n) : () => 0)
    assert.deepEqual([state.moves, state.score, state.chain], [24, 0, 0])
    assert.equal(state.course.orders, 0)
    assert.equal(state.board.length, 49)
    assert.ok(state.board.every(value => value >= 0 && value < 4))
    assert.deepEqual(gardenMatches(state.board), [])
    assert.ok(gardenHasMove(state.board))
  }
})

test('every campaign opening credits only the flower requested from the actual swap', () => {
  let previousOrders = 12
  for (let level = 1; level <= 50; level++) {
    const state = startGarden(Math.random, level)
    assert.ok(state.course.orders >= previousOrders, `Garden ${level} shortened the bouquet`)
    if (level === 7) assert.ok(state.course.orders >= 15)
    if (level === 50) assert.ok(state.course.orders >= 28)
    previousOrders = state.course.orders
    assert.equal(state.ordersFilled, 0)
    const requested = gardenOrderFlower(state.course, state.ordersFilled)
    let legal = 0
    for (let from = 0; from < state.board.length; from++) {
      for (const to of [from + 1, from + GARDEN_SIZE]) {
        let next = swapFlowers(state, from, to)
        if (next === state) continue
        legal++
        const earned = Number(next.matched.some(index => next.board[index] === requested))
        assert.equal(swapFlowers(next, from, to), next, 'a second swap cannot interrupt a cascade')
        while (next.matched.length) {
          next = settleGarden(next)
          assert.equal(next.ordersFilled, earned, `Garden ${level}, swap ${from}–${to}`)
        }
        assert.equal(next.moves, state.moves - 1)
        assert.equal(next.status, 'playing')
      }
    }
    assert.ok(legal > 0)
  }
})

test('four-flower orders require a straight line created by the player', () => {
  const state = startGarden(Math.random, 11)
  const pending = { ...state, ordersFilled: 7 }
  assert.equal(gardenOrderLength(pending.course, 7), 4)
  assert.equal(gardenOrderLength(pending.course, 6), 3)
  assert.equal(gardenOrderLength(startGarden(Math.random, 10).course, 7), 3)
  assert.equal(gardenOrderLength(startGarden(Math.random, 30).course, 16), 3)
  assert.equal(gardenOrderLength(startGarden(Math.random, 31).course, 16), 4)

  const wanted = gardenOrderFlower(pending.course, pending.ordersFilled)
  const rest = [0, 1, 2, 3].filter(kind => kind !== wanted)
  const base = quiet.map((_, i) => rest[(i % GARDEN_SIZE + Math.floor(i / GARDEN_SIZE)) % rest.length])
  function swapIntoCenter(surrounding: number[], from: number) {
    const board = [...base]
    for (const index of [...surrounding, from]) board[index] = wanted
    assert.deepEqual(gardenMatches(board), [])
    return swapFlowers({ ...pending, board }, from, 24)
  }
  const tee = swapIntoCenter([23, 25, 17, 10], 31)
  assert.equal(tee.matched.filter(i => tee.board[i] === wanted).length, 5)
  assert.equal(tee.ordersFilled, 7)
  const horizontal = swapIntoCenter([22, 23, 25], 31)
  const vertical = swapIntoCenter([10, 17, 31], 23)
  assert.equal(horizontal.ordersFilled, 8)
  assert.equal(vertical.ordersFilled, 8)
  // Identical geometry created by a refill is worth points but leaves the order pending.
  const cascade = settleGarden({ ...horizontal, chain: 2, ordersFilled: 7 })
  assert.ok(cascade.gain > 0)
  assert.equal(cascade.ordersFilled, 7)
})

test('the final allowed swap must satisfy both the remaining order and the score', () => {
  const initial = startGarden(Math.random, 1)
  const { orders, target } = initial.course
  function lastTurn(score: number, completeOrder: boolean) {
    const state = { ...initial, moves: 1, score, ordersFilled: orders - 1 }
    const flower = gardenOrderFlower(state.course, orders - 1)
    for (let from = 0; from < state.board.length; from++) {
      for (const to of [from + 1, from + GARDEN_SIZE]) {
        let next = swapFlowers(state, from, to)
        if (next === state || next.matched.some(i => next.board[i] === flower) !== completeOrder) continue
        assert.equal(next.moves, 0)
        while (next.matched.length) next = settleGarden(next)
        return next
      }
    }
    assert.fail('expected both an on-order swap and an off-order swap in the opening garden')
  }

  const shortOnScore = lastTurn(0, true)
  assert.equal(shortOnScore.ordersFilled, orders)
  assert.ok(shortOnScore.score < target)
  assert.equal(shortOnScore.status, 'lost')

  const missingFlower = lastTurn(target, false)
  assert.equal(missingFlower.ordersFilled, orders - 1)
  assert.equal(missingFlower.status, 'lost')
  assert.equal(lastTurn(target, true).status, 'won')
})

test('crossing lines share a single scoring flower and the board edges do not wrap', () => {
  const crossed = [...quiet]
  const cross = [16, 17, 18, 24, 31]
  for (const cell of cross) crossed[cell] = 4
  assert.deepEqual(gardenMatches(crossed).sort((a,b) => a-b), cross)
  assert.equal(gardenNeighbors(6, 7), false)
  assert.equal(gardenNeighbors(0, 8), false)
  assert.equal(gardenNeighbors(48, 49), false)
  const state = { ...startGarden(), board: quiet }
  assert.equal(swapFlowers(state, 6, 7), state)
  assert.equal(swapFlowers(state, 0, 1), state)
})

test('a successful swap spends one move; subsequent blooms multiply points without spending more moves', () => {
  const state = startGarden(seeded(1))
  const result = swapFlowers(state, 5, 12)
  assert.equal(result.moves, 23)
  assert.equal(result.matched.length, 3)
  assert.equal(swapFlowers(result, 0, 1), result)
  const random = seeded(42)
  const second = settleGarden(result, random)
  assert.equal(second.score, 120)
  assert.equal(second.chain, 2)
  assert.equal(second.matched.length, 3)
  const third = settleGarden(second, random)
  assert.deepEqual([third.score, third.gain, third.moves], [360, 240, 23])
  assert.equal(state.moves, 24)
  assert.deepEqual(state.matched, [])
})

test('columns fall towards the bottom, and the fifth species first enters the refill that crosses 900 points', () => {
  const board = [...quiet]
  for (const i of [21,22,23]) board[i] = 1
  const state = { ...startGarden(), board, score: 780, matched: [21,22,23], chain: 1 }
  const closed = settleGarden({ ...state, score: 779 }, () => .9999)
  assert.equal(closed.score, 899)
  assert.ok(!closed.board.includes(4))
  const open = settleGarden(state, () => .9999)
  assert.equal(open.score, 900)
  assert.deepEqual(open.board.slice(0,3), [4,4,4])
  assert.deepEqual(open.board.slice(21,24), board.slice(14,17))
  assert.deepEqual(open.board.slice(28), board.slice(28))
})

test('a dead flower bed is renewed for free, and the final cascade is counted before an exhausted garden ends', () => {
  assert.equal(gardenHasMove(quiet), false)
  const board = [...quiet]
  board.fill(2, 0, 3)
  const state = { ...startGarden(seeded(1)), board, chain: 1, matched: [0,1,2], moves: 1 }
  function restoreTop(kinds: number) {
    const first = [0,1,2].map(value => (value + .1) / kinds)
    const rest = seeded(104)
    return () => first.shift() ?? rest()
  }
  const reshuffle = settleGarden(state, restoreTop(4))
  assert.equal(reshuffle.reshuffled, true)
  assert.equal(reshuffle.moves, 1)
  assert.ok(gardenHasMove(reshuffle.board))
  assert.deepEqual(gardenMatches(reshuffle.board), [])
  const won = settleGarden({ ...state, moves: 0, score: GARDEN_TARGET - 120 }, restoreTop(5))
  assert.equal(won.status, 'won')
  assert.equal(won.score, GARDEN_TARGET)
  assert.equal(won.reshuffled, false)
  const lost = settleGarden({ ...state, moves: 0 }, restoreTop(4))
  assert.equal(lost.status, 'lost')
  assert.equal(swapFlowers(lost, 0, 1), lost)
})
