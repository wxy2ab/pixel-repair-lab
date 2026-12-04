import { gridOffsets } from './gridDevices'
import type { Direction, Position, Warehouse } from './types'
import { warehouseTapRoute } from './warehouse'

export type WarehouseSolverBoard = { tiles: string[]; start: Position; warehouse: Warehouse }
export const warehouseSearchBudgets = {
  standard: { maxStates: 60_000, maxMs: 3_000 },
  expanded: { maxStates: 480_000, maxMs: 24_000 },
}
export type WarehouseSearchMode = keyof typeof warehouseSearchBudgets
export type WarehouseSolveResult =
  | { status: 'solved'; moves: Direction[]; pushes: number }
  | { status: 'unsolvable' }
  | { status: 'limit' }

type Push = { from: number; direction: Direction; previous?: Push }
type SearchState = { boxes: number[]; player: number; distance: number; depth: number; push?: Push }
const directions: Direction[] = ['up', 'right', 'down', 'left']

// Reverse legal pushes from all bays, ignoring other crates and player reachability.
// A cell with no distance cannot deliver a crate even in an otherwise empty room.
function reversePushDistances(floor: Uint8Array, goals: number[], offsets: number[]) {
  const distance = new Int16Array(floor.length).fill(-1)
  const queue = goals.slice()
  for (const goal of goals) distance[goal] = 0
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index]
    for (const step of offsets) {
      const previous = current - step
      if (floor[previous] && floor[previous - step] && distance[previous] < 0) {
        distance[previous] = distance[current] + 1
        queue.push(previous)
      }
    }
  }
  return distance
}

// For fixed crates, any player cell in this connected region permits exactly the
// same pushes. Use its lowest address as the region's canonical representative.
function markRegion(player: number, boxes: number[], floor: Uint8Array, offsets: number[], marks: Uint8Array, queue: Int16Array) {
  marks.fill(0)
  for (const box of boxes) marks[box] = 2
  marks[player] = 1
  queue[0] = player
  let size = 1, lowest = player
  for (let index = 0; index < size; index++) {
    const current = queue[index]
    for (const step of offsets) {
      const next = current + step
      if (!floor[next] || marks[next]) continue
      marks[next] = 1
      queue[size++] = next
      lowest = Math.min(lowest, next)
    }
  }
  return lowest
}

function solution(board: WarehouseSolverBoard, stride: number, last?: Push): WarehouseSolveResult {
  const pushes: Push[] = []
  for (let push = last; push; push = push.previous) pushes.push(push)
  const state = { player: board.start, boxes: board.warehouse.boxes.slice() }
  const moves: Direction[] = []
  for (const { from, direction } of pushes.reverse()) {
    const x = from % stride - 1, y = Math.floor(from / stride) - 1
    const delta = gridOffsets[direction]
    moves.push(...warehouseTapRoute(board.tiles, state, { x: x - delta.x, y: y - delta.y }), direction)
    const crate = state.boxes.findIndex(box => box.x === x && box.y === y)
    state.boxes[crate] = { ...state.boxes[crate], x: x + delta.x, y: y + delta.y }
    state.player = { x, y }
  }
  return { status: 'solved', moves, pushes: pushes.length }
}

/** Find a playable route for a structurally validated ordinary warehouse. Budget exhaustion is inconclusive. */
export function solveWarehouse(board: WarehouseSolverBoard, {
  maxStates = warehouseSearchBudgets.standard.maxStates, maxMs = warehouseSearchBudgets.standard.maxMs,
} = {}): WarehouseSolveResult {
  const deadline = performance.now() + maxMs
  const stride = board.tiles[0].length + 2
  const floor = new Uint8Array(stride * (board.tiles.length + 2))
  const address = ({ x, y }: Position) => (y + 1) * stride + x + 1
  for (const [y, row] of board.tiles.entries()) {
    for (let x = 0; x < row.length; x++) if (row[x] === '.') floor[address({ x, y })] = 1
  }
  const offsets = directions.map(direction => gridOffsets[direction].y * stride + gridOffsets[direction].x)
  const { targets } = board.warehouse
  const kinds = board.warehouse.boxes.map(box => box.type ?? box.color)
  const distinctKinds = [...new Set(kinds)]
  // A grey blocker can finish on any floor, even a corner from which cargo cannot reach a bay.
  const pullTables = distinctKinds.map(kind => kind === 'blocker'
    ? Int16Array.from(floor, walkable => walkable ? 0 : -1)
    : reversePushDistances(floor, targets.filter(pad => pad.color === kind).map(address), offsets))
  const groups = kinds.map(kind => distinctKinds.indexOf(kind))
  const boxes = board.warehouse.boxes.map(address)
  // Preserve crate roles and colors while treating crates of the same kind as interchangeable.
  const stateKey = (cells: number[], region: number) =>
    cells.map((cell, i) => groups[i] * floor.length + cell).sort((a, b) => a - b).join(',') + ':' + region
  if (boxes.some((box, i) => pullTables[groups[i]][box] < 0)) return { status: 'unsolvable' }
  const distance = boxes.reduce((sum, box, i) => sum + pullTables[groups[i]][box], 0)
  if (!distance) return solution(board, stride)

  // Favor moves toward a bay. Buckets keep priority ordering inexpensive; any
  // reachable goal is sufficient, without promising a shortest walking route.
  const buckets: SearchState[][] = []
  let priority = 2 * distance
  const player = address(board.start)
  buckets[priority] = [{ boxes, player, distance, depth: 0 }]
  const region = new Uint8Array(floor.length), nextRegion = new Uint8Array(floor.length)
  const queue = new Int16Array(floor.length)
  const initialRegion = markRegion(player, boxes, floor, offsets, region, queue)
  const visited = new Set([stateKey(boxes, initialRegion)])
  while (priority < buckets.length) {
    const state = buckets[priority]?.pop()
    if (!state) { priority++; continue }
    if (performance.now() >= deadline || maxStates < 1) return { status: 'limit' }
    markRegion(state.player, state.boxes, floor, offsets, region, queue)
    for (const [index, box] of state.boxes.entries()) {
      const pull = pullTables[groups[index]]
      for (const [side, step] of offsets.entries()) {
        const to = box + step
        if (region[box - step] !== 1 || pull[to] < 0 || region[to] === 2) continue
        const remaining = state.distance - pull[box] + pull[to]
        const push = { from: box, direction: directions[side], previous: state.push }
        if (!remaining) return solution(board, stride, push)
        const nextBoxes = state.boxes.slice()
        nextBoxes[index] = to
        const reachable = markRegion(box, nextBoxes, floor, offsets, nextRegion, queue)
        const key = stateKey(nextBoxes, reachable)
        if (visited.has(key)) continue
        if (visited.size >= maxStates) return { status: 'limit' }
        visited.add(key)
        const depth = state.depth + 1
        const score = depth + 2 * remaining
        const bucket = buckets[score] ??= []
        bucket.push({ boxes: nextBoxes, player: box, distance: remaining, depth, push })
        priority = Math.min(priority, score)
      }
    }
  }
  return { status: 'unsolvable' }
}
