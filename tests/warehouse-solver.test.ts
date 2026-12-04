import assert from 'node:assert/strict'
import test from 'node:test'
import { initialSnapshot, moveGridPlayer } from '../src/engine/snapshot'
import { solveWarehousePosition } from '../src/engine/solveWarehousePosition'
import type { Direction, GridLevel, Position, WarehouseCell } from '../src/shared/types'
import exchange from '../levels/3206-sokoban-color-exchange.json'
import platformLoop from '../levels/2163-sokoban-platform-loop.json'
import { warehouseParked } from '../src/shared/warehouse'
import { solveWarehouse, warehouseSearchBudgets, type WarehouseSolverBoard } from '../src/shared/warehouseSolver'

function room(rows: string[]): WarehouseSolverBoard {
  let start: Position | undefined
  const boxes: WarehouseCell[] = [], targets: Position[] = []
  for (const [y, row] of rows.entries()) {
    for (const [x, tile] of [...row].entries()) {
      if ('@+'.includes(tile)) start = { x, y }
      if ('$*'.includes(tile)) boxes.push({ x, y })
      if (tile === '?') boxes.push({ x, y, type: 'blocker' })
      if ('.*+'.includes(tile)) targets.push({ x, y })
    }
  }
  assert.ok(start)
  return { tiles: rows.map(row => row.replace(/[^#]/g, '.')), start, warehouse: { boxes, targets } }
}

function checkRoute(board: WarehouseSolverBoard) {
  const before = structuredClone(board)
  const result = solveWarehouse(board)
  assert.equal(result.status, 'solved')
  const scenario = { ...board, objectives: [{ type: 'parkBoxes' as const }] }
  const state = initialSnapshot(scenario)
  let pushes = 0
  for (const move of result.moves) {
    const old = state.boxes!.map(box => ({ ...box }))
    assert.equal(moveGridPlayer(scenario, state, move), undefined)
    if (state.boxes!.some((box, i) => box.x !== old[i].x || box.y !== old[i].y)) pushes++
  }
  assert.equal(warehouseParked(state.boxes!, board.warehouse.targets), board.warehouse.targets.length)
  assert.deepEqual(board, before)
  assert.equal(result.pushes, pushes)
  return result
}

test('solver walks around a crate before pushing it, using the same moves as the game engine', () => {
  const result = checkRoute(room(['######', '#    #', '# $ +#', '######']))
  assert.equal(result.pushes, 2)
  assert.ok(result.moves.length > result.pushes)
})

test('multiple crates can reach different bays and a crate already parked costs no pushes', () => {
  checkRoute(room(['########', '#.   ###', '#  $$  #', '##  @ .#', '########']))
  const parked = checkRoute(room(['#####', '#@* #', '#####']))
  assert.deepEqual(parked.moves, [])
  assert.equal(parked.pushes, 0)
})

test('a static dead square and a player trapped on the wrong side are provably unsolvable', () => {
  assert.deepEqual(solveWarehouse(room(['######', '#$@ .#', '######'])), { status: 'unsolvable' })
  assert.deepEqual(solveWarehouse(room(['#######', '# $@ .#', '#######'])), { status: 'unsolvable' })
})

test('solving may push a grey crate into a dead corner to make the only delivery', () => {
  const board = room(['#######', '###@###', '###?$.#', '### ###', '#######'])
  assert.deepEqual(checkRoute(board).moves, ['down', 'right'])
  const blocked = room(['#######', '#@?$ .#', '#######'])
  assert.deepEqual(solveWarehouse(blocked), { status: 'unsolvable' })
  assert.deepEqual(checkRoute(room(['######', '#@ *?#', '######'])).moves, [])
})

test('the in-game solver distinguishes ordinary and grey crates on a reference checkpoint', () => {
  const board = room(['######', '#@$.?#', '######'])
  const level: GridLevel = { ...platformLoop as GridLevel, ...board, solutionCards: [{ cardId: 'right' }] }
  const state = initialSnapshot(level)
  assert.deepEqual(solveWarehousePosition({ level, state }), { status: 'solved', moves: ['right'], pushes: 1 })
  assert.equal(moveGridPlayer(level, state, 'right'), undefined)
  state.boxes = [{ x: 4, y: 1 }, { x: 3, y: 1, type: 'blocker' }]
  assert.deepEqual(solveWarehousePosition({ level, state }), { status: 'unsolvable' })
})

test('in-game solving uses the current player, crates and remaining turns', () => {
  const level = platformLoop as GridLevel
  for (const [opening, remaining] of [
    [[], 6], [['up', 'left', 'left', 'down', 'right'], 1], [['left'], 7],
  ] as [Direction[], number][]) {
    const state = initialSnapshot(level)
    for (const direction of opening) assert.equal(moveGridPlayer(level, state, direction), undefined)
    const budgeted = { ...level, turnLimit: state.turn + remaining }
    const result = solveWarehousePosition({ level: budgeted, state: structuredClone(state) })
    assert.equal(result.status, 'solved')
    assert.equal(result.moves.length, remaining)
    for (const direction of result.moves) assert.equal(moveGridPlayer(budgeted, state, direction), undefined)
    assert.equal(warehouseParked(state.boxes!, level.warehouse!.targets), 1)
  }
  const trapped = initialSnapshot(level)
  for (const direction of ['left', 'left'] as const) assert.equal(moveGridPlayer(level, trapped, direction), undefined)
  assert.deepEqual(solveWarehousePosition({ level, state: trapped }), { status: 'unsolvable' })
})

test('state or time budget exhaustion is explicitly inconclusive for a solvable room', () => {
  const board = room(['########', '#.   ###', '#  $$  #', '##  @ .#', '########'])
  assert.deepEqual(solveWarehouse(board, { maxStates: 1 }), { status: 'limit' })
  assert.deepEqual(solveWarehouse(board, { maxMs: 0 }), { status: 'limit' })
  checkRoute(board)
})

test('a wider search can finish a live position with a grey blocker and swapped colored crates', () => {
  const { standard, expanded } = warehouseSearchBudgets
  assert.ok(expanded.maxMs > standard.maxMs && expanded.maxStates > standard.maxStates)
  const level = structuredClone(exchange) as GridLevel & WarehouseSolverBoard
  level.warehouse.boxes.push({ x: 3, y: 2, type: 'blocker' })
  level.solutionCards = []
  const state = initialSnapshot(level)
  assert.equal(moveGridPlayer(level, state, 'up'), undefined)
  assert.equal(solveWarehousePosition({ level, state }, { ...standard, maxStates: 1 }).status, 'limit')
  const retry = solveWarehousePosition({ level, state }, expanded)
  assert.equal(retry.status, 'solved')
  for (const move of retry.moves) assert.equal(moveGridPlayer(level, state, move), undefined)
  assert.equal(warehouseParked(state.boxes!, level.warehouse.targets), 2)
})

test('the push search agrees with all legal one-step game states in a small two-crate room', () => {
  const board = room(['#####', '#.  #', '# $$#', '# @.#', '#####'])
  const cells = board.tiles.flatMap((row, y) => [...row].flatMap((tile, x) => tile === '.' ? [{ x, y }] : []))
  const key = (player: Position, boxes: Position[]) => {
    const id = ({ x, y }: Position) => y * 5 + x
    return id(player) + '/' + boxes.map(id).sort((a, b) => a - b).join(',')
  }
  const boards = new Map<string, WarehouseSolverBoard>()
  const previous = new Map<string, string[]>()
  const winning: string[] = []
  for (const [i, first] of cells.entries()) {
    for (const second of cells.slice(i + 1)) {
      for (const player of cells) {
        if (player === first || player === second) continue
        const boxes = [first, second]
        const scenario = { ...board, start: player, warehouse: { boxes, targets: board.warehouse.targets }, objectives: [] }
        const id = key(player, boxes)
        boards.set(id, scenario)
        if (warehouseParked(boxes, board.warehouse.targets) === boxes.length) winning.push(id)
        for (const direction of ['up', 'right', 'down', 'left'] as Direction[]) {
          const state = initialSnapshot(scenario)
          if (moveGridPlayer(scenario, state, direction)) continue
          const next = key(state.player, state.boxes!)
          if (!previous.has(next)) previous.set(next, [])
          previous.get(next)!.push(id)
        }
      }
    }
  }
  const canWin = new Set(winning)
  for (let i = 0; i < winning.length; i++) {
    for (const parent of previous.get(winning[i]) ?? []) {
      if (!canWin.has(parent)) { canWin.add(parent); winning.push(parent) }
    }
  }
  assert.equal(boards.size, 252)
  assert.ok(canWin.size > 7 && canWin.size < boards.size)
  for (const [id, board] of boards) {
    if (canWin.has(id)) checkRoute(board)
    else assert.equal(solveWarehouse(board).status, 'unsolvable', id)
  }
})

test('swapped crates occupy both bays but still require pushes of their own colors', () => {
  const level = exchange as GridLevel & WarehouseSolverBoard
  const state = initialSnapshot(level)
  assert.equal(warehouseParked(state.boxes!, level.warehouse.targets), 0)
  assert.ok(checkRoute(level).pushes >= 6)
  const result = solveWarehousePosition({ level, state })
  assert.equal(result.status, 'solved')
  for (const direction of result.moves) assert.equal(moveGridPlayer(level, state, direction), undefined)
  assert.equal(warehouseParked(state.boxes!, level.warehouse.targets), 2)
  const trapped = room(['######', '#* @*#', '######'])
  trapped.warehouse.boxes[0].color = trapped.warehouse.targets[1].color = 'red'
  assert.deepEqual(solveWarehouse(trapped), { status: 'unsolvable' })
})
