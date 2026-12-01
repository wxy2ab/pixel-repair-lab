import type { Position, Warehouse } from '../shared/types'

export type ManualWarehouseBoard = { tiles: string[]; start: Position; warehouse: Warehouse }
export type ManualVerification = { status: 'solved'; steps: number; pushes: number }
  | { status: 'unsolvable' | 'limit' | 'too-long' | 'error' }
export type WarehouseBrush = 'wall' | 'floor' | 'box' | 'target' | 'start' | 'erase'
type DrawingIssue = 'start' | 'box' | 'target' | 'count' | 'max' | 'parked'

// Standard Sokoban notation keeps the bay visible beneath a crate (*) or the start (+).
export const firstWarehouseDrawing = ['#######', '#     #', '# @$. #', '#   # #', '#     #', '#######']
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
  for (let y = 0; y < board.tiles.length; y++) {
    for (let x = 0; x < board.tiles[y].length; x++) drawing[y + top][x + left] = board.tiles[y][x] === '.' ? ' ' : '#'
  }
  for (const { x, y } of board.warehouse.targets) drawing[y + top][x + left] = '.'
  for (const { x, y } of board.warehouse.boxes) drawing[y + top][x + left] = drawing[y + top][x + left] === '.' ? '*' : '$'
  const { x, y } = board.start
  drawing[y + top][x + left] = drawing[y + top][x + left] === '.' ? '+' : '@'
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

function tileForBrush(tool: WarehouseBrush, old: string) {
  const hasBay = '.*+'.includes(old)
  switch (tool) {
    case 'wall': return '#'
    case 'floor': return old === '#' ? ' ' : old
    case 'erase': return '*+'.includes(old) ? '.' : ' '
    case 'box': return hasBay ? '*' : '$'
    case 'target': return '$*'.includes(old) ? '*' : '@+'.includes(old) ? '+' : '.'
    case 'start': return hasBay ? '+' : '@'
  }
}

export function paintWarehouseCell(rows: string[], tool: WarehouseBrush, { x, y }: Position) {
  if (x <= 0 || x >= rows[0].length - 1 || y <= 0 || y >= rows.length - 1) return rows
  const tile = tileForBrush(tool, rows[y][x])
  if (tile === rows[y][x]) return rows
  const next = tool === 'start' ? rows.map(row => row.replace('@', ' ').replace('+', '.')) : [...rows]
  next[y] = next[y].slice(0, x) + tile + next[y].slice(x + 1)
  return next
}

export function inspectWarehouseDrawing(rows: string[]): {
  board?: ManualWarehouseBoard; issue?: DrawingIssue; boxes: number; targets: number
} {
  const boxes: Position[] = [], targets: Position[] = []
  let start: Position | undefined, parked = 0
  rows.forEach((row, y) => [...row].forEach((tile, x) => {
    if ('@+'.includes(tile)) start = { x, y }
    if ('$*'.includes(tile)) boxes.push({ x, y })
    if ('.*+'.includes(tile)) targets.push({ x, y })
    if (tile === '*') parked++
  }))
  const issue = !start ? 'start' : boxes.length === 0 ? 'box' : targets.length === 0 ? 'target'
    : boxes.length !== targets.length ? 'count' : boxes.length > 32 ? 'max' : parked === boxes.length ? 'parked' : undefined
  const board: ManualWarehouseBoard | undefined = !issue && start ? {
    tiles: rows.map(row => row.replace(/[^#]/g, '.')), start, warehouse: { boxes, targets },
  } : undefined
  return { board, issue, boxes: boxes.length, targets: targets.length }
}
