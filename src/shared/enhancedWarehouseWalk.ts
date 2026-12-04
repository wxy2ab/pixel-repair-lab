import { enhancedProgramMoves, stepEnhanced, type EnhancedState } from './enhancedWarehouse'
import { warehouseTapRoute } from './warehouse'
import type { Position } from './types'

const directions = ['U', 'R', 'D', 'L'] as const
type Move = typeof directions[number]
type WalkNode = { board: EnhancedState; previous: number; move?: Move }

function route(nodes: WalkNode[], parent: number, last: Move): Move[] {
  const moves = [last]
  for (let node = nodes[parent]; node.move; node = nodes[node.previous]) moves.push(node.move)
  return moves.reverse()
}

/** Walk the selected worker to a resting cell using the actual rules for each input. */
export function enhancedWarehouseWalk(board: EnhancedState, { x, y }: Position, maxMoves = Infinity): Move[] | undefined {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= board.width || y >= board.height || board.fallen) return
  const destination = y * board.width + x, worker = '@' + board.active
  const start = board.objects.indexOf(worker)
  if (start === destination) return []
  const tile = board.tiles[destination]
  if (start < 0 || board.objects[destination] || tile === '##' || 'cqx'.includes(tile[0]) ||
      (tile === 'OO' && !board.states[destination]) || !(maxMoves >= 1)) return

  // Walking alone can alter fragile floors, pressure plates and their gates. All
  // other objects must stay put, even if a portal would move one indirectly.
  const mutableCells = board.tiles.flatMap((tile, i) => tile === '00' || 'bde'.includes(tile[0]) ? [i] : [])
  const hasTransport = board.tiles.some(t => t === '~~' || t[0] === 't' || t[0] === 'i')
  if (!hasTransport) {
    // Each input can travel only one square. Treat doors as open and arrows as
    // ordinary floor to get a shortest candidate, then replay it with the real rules.
    const rows = Array.from({ length: board.height }, (_, y) => board.tiles.slice(y * board.width, (y + 1) * board.width)
      .map((t, x) => {
        const i = y * board.width + x
        return t === '##' || 'cqx'.includes(t[0]) || (t === 'OO' && !board.states[i]) || (i !== start && board.objects[i]) ? '#' : '.'
      }).join(''))
    const player = { x: start % board.width, y: Math.floor(start / board.width) }
    const moves = warehouseTapRoute(rows, { player }, { x, y }).map(d => enhancedProgramMoves[d])
    if (!moves.length || moves.length > maxMoves) return
    let current = board
    for (const move of moves) {
      const next = stepEnhanced(current, move, false)
      if (!next.ok || next.pushed || next.state.fallen || next.state.active !== board.active) break
      current = next.state
    }
    if (current.objects[destination] === worker) return moves
  }
  let terrainChanged = false
  function search(byMechanism: boolean) {
    const nodes: WalkNode[] = [{ board, previous: -1 }]
    const key = (cell: number, s: EnhancedState) => byMechanism
      ? cell + ':' + mutableCells.map(i => s.tiles[i] + (s.states[i] ? '+' : '-')).join('') : cell
    const visited = new Set([key(start, board)])
    // Keep a tap bounded even on custom maps with exponentially many combinations of broken floors.
    const limit = board.tiles.length * 8
    for (let head = 0; head < nodes.length && head < limit; head++) {
      const current = nodes[head].board
      if (current.steps - board.steps + 1 > maxMoves) break
      for (const move of directions) {
        const step = stepEnhanced(current, move)
        if (!step.ok || step.state.fallen || step.state.active !== board.active || step.pushed ||
            step.events.some(event => event.kind === 'fall' || (event.kind === 'move' && event.object !== worker))) continue
        const cell = step.state.objects.indexOf(worker)
        if (cell === destination) return route(nodes, head, move)
        if (step.state.tiles !== current.tiles || step.state.states !== current.states) terrainChanged = true
        const nextKey = key(cell, step.state)
        if (visited.has(nextKey)) continue
        visited.add(nextKey)
        nodes.push({ board: step.state, previous: head, move })
      }
    }
  }

  // Cover the physical board first. This reaches the far side of a room full of
  // fragile tiles without enumerating every way to break the tiles behind us.
  const direct = search(false)
  if (direct || !terrainChanged || (!hasTransport && !board.tiles.some(t => t[0] === 'd' || t[0] === 'e'))) return direct
  return search(true)
}
