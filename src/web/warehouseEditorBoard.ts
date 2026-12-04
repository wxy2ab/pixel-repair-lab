import { boardMatrix } from '../shared/gridMapIdentity'
import { warehouseColorsBalanced } from '../shared/warehouse'
import { drawingSymbol, drawingTile, type WarehousePaint } from '../shared/warehouseDrawingTile'
import type { Position, Warehouse } from '../shared/types'

export type ManualWarehouseBoard = { tiles: string[]; start: Position; warehouse: Warehouse }
export type ManualVerification = { status: 'solved'; steps: number; pushes: number }
  | { status: 'unsolvable' | 'limit' | 'expanded-limit' | 'too-long' | 'error' }
export type WarehouseBrush = 'wall' | 'floor' | 'box' | 'blocker' | 'target' | 'start' | 'erase'
type DrawingIssue = 'start' | 'box' | 'target' | 'count' | 'colors' | 'max' | 'parked'

// Standard Sokoban notation keeps the bay visible beneath a crate (*) or the start (+).
export const firstWarehouseDrawing = ['#######', '#     #', '# @$. #', '#   # #', '#     #', '#######']
export const colorWarehouseDrawing = ['#######', '#     #', '# r b #', '# R B #', '#  @  #', '#######']
export const minWarehouseSide = 4
export const maxWarehouseSide = 20

function padding(board: ManualWarehouseBoard) {
  const left = Number(board.tiles.some(row => row.startsWith('.')))
  const right = Number(board.tiles.some(row => row.endsWith('.')))
  const top = Number(board.tiles[0].includes('.'))
  const bottom = Number(board.tiles[board.tiles.length - 1].includes('.'))
  return { left, top, width: Math.max(minWarehouseSide, board.tiles[0].length + left + right),
    height: Math.max(minWarehouseSide, board.tiles.length + top + bottom) }
}

export function canEditWarehouseBoard(board: ManualWarehouseBoard) {
  const { width, height } = padding(board)
  return width <= maxWarehouseSide && height <= maxWarehouseSide
}

export function warehouseDrawing(board: ManualWarehouseBoard): string[] {
  const { left, top, width, height } = padding(board)
  const drawing = Array.from({ length: height }, () => Array<string>(width).fill('#'))
  boardMatrix(board).forEach((row, y) => [...row].forEach((tile, x) => { drawing[y + top][x + left] = tile }))
  return drawing.map(row => row.join(''))
}

export function resizeWarehouseDrawing(rows: string[], width: number, height: number): string[] {
  const lastColumn = (rows[0]?.length ?? 0) - 1
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) return '#'
      return x < lastColumn && y < rows.length - 1 ? rows[y][x] : ' '
    }).join(''))
}

function tileForBrush(tool: WarehouseBrush, old: string, paint: WarehousePaint) {
  const tile = drawingTile(old)
  switch (tool) {
    case 'wall': return '#'
    case 'floor': return old === '#' ? ' ' : old
    case 'erase': return drawingSymbol({ bay: tile.crate || tile.start ? tile.bay : undefined })
    case 'box': return drawingSymbol({ bay: tile.bay, crate: paint })
    case 'blocker': return drawingSymbol({ bay: tile.bay, crate: 'blocker' })
    case 'target': return drawingSymbol({ ...tile, bay: paint })
    case 'start': return drawingSymbol({ bay: tile.bay, start: true })
  }
}

export function paintWarehouseCell(rows: string[], tool: WarehouseBrush, { x, y }: Position, paint: WarehousePaint = 'plain') {
  if (x <= 0 || x >= rows[0].length - 1 || y <= 0 || y >= rows.length - 1) return rows
  const tile = tileForBrush(tool, rows[y][x], paint)
  if (tile === rows[y][x]) return rows
  const next = tool === 'start' ? rows.map(row => [...row].map(symbol => {
    const cell = drawingTile(symbol)
    return cell.start ? drawingSymbol({ bay: cell.bay }) : symbol
  }).join('')) : [...rows]
  next[y] = next[y].slice(0, x) + tile + next[y].slice(x + 1)
  return next
}

export function inspectWarehouseDrawing(rows: string[]): {
  board?: ManualWarehouseBoard; issue?: DrawingIssue; cargo: number; blockers: number; targets: number
} {
  const boxes: Warehouse['boxes'] = [], targets: Warehouse['targets'] = []
  let start: Position | undefined, parked = 0, blockers = 0
  rows.forEach((row, y) => [...row].forEach((tile, x) => {
    const { crate, bay, start: player } = drawingTile(tile)
    if (player) start = { x, y }
    if (crate === 'blocker') {
      boxes.push({ x, y, type: 'blocker' })
      blockers++
    } else if (crate) boxes.push(crate === 'plain' ? { x, y } : { x, y, color: crate })
    if (bay) targets.push(bay === 'plain' ? { x, y } : { x, y, color: bay })
    if (crate && crate === bay) parked++
  }))
  const cargo = boxes.length - blockers
  const issue = !start ? 'start' : cargo === 0 ? 'box' : targets.length === 0 ? 'target'
    : cargo !== targets.length ? 'count'
    : boxes.length > 32 ? 'max' : !warehouseColorsBalanced({ boxes, targets }) ? 'colors'
    : parked === cargo ? 'parked' : undefined
  const board: ManualWarehouseBoard | undefined = !issue && start ? {
    tiles: rows.map(row => row.replace(/[^#]/g, '.')), start, warehouse: { boxes, targets },
  } : undefined
  return { board, issue, cargo, blockers, targets: targets.length }
}
