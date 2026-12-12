import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deal } from '../src/web/minigames/solitaire/deals'
import { solveFreeCell } from '../src/web/minigames/solitaire/freecellSolver'
import { canMove, capacity, collect, dealRow, moves, play, runLength, spiderSuits, suit, won, type Board, type Solitaire } from '../src/web/minigames/solitaire/rules'
import { advance, newSession, persist, restore, slot } from '../src/web/minigames/solitaire/session'

function position(game: Solitaire): Board {
  const piles = Array.from({ length: game === 'spider' ? 10 : 12 }, () => [] as number[])
  return { game, piles, suits: 4, down: piles.map(() => 0), home: game === 'spider' ? [] : [0, 0, 0, 0], stock: [] }
}

for (const game of ['spider', 'freecell'] as const) {
  test(game + ' · all 50 campaign seeds replay from a distinct complete deal to victory', () => {
    const openings = new Set<string>()
    for (let level = 1; level <= 50; level++) {
      const n = String(level).padStart(2, '0')
      const item = JSON.parse(readFileSync(new URL('../levels/minigames/' + game + '/' + n + '.json', import.meta.url), 'utf8'))
      assert.equal(item.id, 'mini-' + game + '-' + n)
      assert.equal(item.scenario, level)
      const opening = deal(game, spiderSuits(level), item.seed, true)
      let board = opening.board
      const cards = [...board.piles.flat(), ...board.stock]
      assert.deepEqual(cards.sort((a, b) => a - b), Array.from({ length: game === 'spider' ? 104 : 52 }, (_, i) => i))
      assert.equal(board.stock.length, game === 'spider' ? 50 : 0)
      assert.deepEqual(board.down, game === 'spider' ? [5, 5, 5, 5, 4, 4, 4, 4, 4, 4] : Array(12).fill(0))
      assert.deepEqual(board.piles.map(p => p.length), game === 'spider'
        ? [6, 6, 6, 6, 5, 5, 5, 5, 5, 5] : [7, 7, 7, 7, 6, 6, 6, 6, 0, 0, 0, 0])
      openings.add(JSON.stringify(board.piles))
      const path = game === 'spider' ? opening.route : solveFreeCell(board)
      assert.ok(path?.length, item.id)
      for (const action of path!) {
        assert.ok(!won(board))
        const next = play(board, action)
        assert.ok(next, item.id + ' illegal ' + JSON.stringify(action))
        board = next
      }
      assert.equal(board.piles.flat().length, 0)
      assert.ok(won(board), item.id)
      assert.deepEqual(deal(game, board.suits, item.seed, true).board, opening.board)
    }
    assert.equal(openings.size, 50)
  })
}

test('Spider moves cross-suit singles but only same-suit runs and flips newly exposed cards', () => {
  const board = position('spider')
  board.piles[0] = [41, 7, 19, 18]
  board.piles[1] = [33]
  board.down[0] = 1
  assert.equal(runLength(board, 0), 2)
  assert.equal(play(board, { from: 0, to: 2, count: 3 }), null)
  const next = play(board, { from: 0, to: 1, count: 2 })!
  assert.deepEqual(next.piles[1], [33, 19, 18])
  assert.equal(runLength(next, 1), 2)
  assert.equal(play(next, { from: 0, to: 2, count: 1 })!.down[0], 0)
  assert.deepEqual(board.piles[0], [41, 7, 19, 18])
  assert.equal(board.down[0], 1)
})

test('Spider cannot deal into a vacancy, deals one per column and collects an entire suited run', () => {
  const board = position('spider')
  board.stock = [0, 23, 45, 31, 48, 30, 38, 52, 72, 67]
  assert.equal(canMove(board, dealRow), false)
  board.piles = Array.from({ length: 10 }, (_, i) => [13 + i])
  board.piles[0] = [75, ...Array.from({ length: 12 }, (_, i) => 12 - i)]
  board.down[0] = 1
  const next = play(board, dealRow)!
  assert.deepEqual(next.home, [0])
  assert.deepEqual(next.piles[0], [75])
  assert.equal(next.down[0], 0)
  assert.equal(next.stock.length, 0)
  assert.equal(next.piles[9].at(-1), 67)
  assert.equal(board.stock.length, 10)
  for (const suits of [1, 2, 4] as const) {
    const deal1 = deal('spider', suits, 834).board
    const cards = deal1.piles.flat().concat(deal1.stock)
    for (let i = 0; i < suits; i++) assert.equal(cards.filter(c => suit(c, suits) === i).length, 104 / suits)
  }
})

test('FreeCell capacity excludes the destination and considers only free columns and cells', () => {
  const board = position('freecell')
  board.piles = [[32, 18, 4, 16], [20], [9], [10], [11], [24], [25], [], [33], [34], [35], []]
  assert.equal(runLength(board, 0), 4)
  assert.equal(capacity(board, 7), 2)
  assert.equal(capacity(board, 1), 4)
  assert.equal(canMove(board, { from: 0, to: 7, count: 4 }), false)
  assert.equal(canMove(board, { from: 0, to: 1, count: 4 }), true)
  assert.equal(canMove(board, { from: 0, to: 11, count: 2 }), false)
  assert.equal(canMove(board, { from: 0, to: 8, count: 1 }), false)
  board.piles[1] = [7]
  assert.equal(canMove(board, { from: 0, to: 1, count: 4 }), false)
})

test('FreeCell automatic collection waits for both opposite colors before moving higher cards', () => {
  const board = position('freecell')
  board.piles[0] = [2, 1, 0]
  board.piles[1] = [14, 13]
  board.piles[8] = [39]
  const next = play(board, collect)!
  assert.deepEqual(next.home, [2, 2, 0, 1])
  assert.deepEqual(next.piles[0], [2])
  assert.equal(canMove(next, { from: 0, to: 13, count: 1 }), false)
  assert.equal(canMove(next, { from: 0, to: 12, count: 1 }), true)
  next.piles[2] = [40]
  assert.deepEqual(play(next, collect)!.home, [3, 2, 0, 2])
})

test('The input log preserves a pending redo and isolates free, numbered and stale seeds', () => {
  const storage = new Map<string, string>()
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  } })
  try {
    for (const game of ['spider', 'freecell'] as const) {
      const free = newSession(game, undefined, 79, 2), initial = newSession(game, 12, 51)
      const next = advance(initial, moves(initial.boards[0])[0])!
      const pending = { ...next, index: 0 }
      persist(free); persist(pending)
      assert.deepEqual(restore(game), free)
      assert.deepEqual(restore(game, 12, 51), pending)
      assert.equal(restore(game, 12, 52), undefined)
      persist(newSession(game, 14, 55))
      assert.deepEqual(restore(game, 12, 51), pending)
      persist(initial)
      assert.equal(restore(game, 12, 51), undefined)
      persist(next)
      const key = slot(game, 12)
      storage.set(key, storage.get(key)!.replace('"from":', '"from":9999,"old":'))
      assert.equal(restore(game, 12, 51), undefined)
      storage.set(key, '{')
      assert.equal(restore(game, 12, 51), undefined)
    }
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
