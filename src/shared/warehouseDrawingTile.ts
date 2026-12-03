import type { WarehouseColor } from './types'

export type WarehousePaint = WarehouseColor | 'plain'
export type WarehouseDrawingTile = { crate?: WarehousePaint; bay?: WarehousePaint; start?: boolean }

// One character per square keeps drawings rotatable and preserves classic Sokoban notation.
// Columns are no bay, plain bay, red bay, blue bay. Rows are empty, player, plain, red, blue crate.
const glyphs = [' .rb', '@+pq', '$*ij', 'RkAC', 'BlDE']
const paints: WarehousePaint[] = ['plain', 'red', 'blue']
const tiles = new Map<string, WarehouseDrawingTile>()
for (const [row, symbols] of glyphs.entries()) {
  for (const [column, symbol] of [...symbols].entries()) {
    tiles.set(symbol, { bay: paints[column - 1], crate: paints[row - 2], start: row === 1 })
  }
}

export function drawingTile(symbol: string): WarehouseDrawingTile {
  return tiles.get(symbol) ?? {}
}

export function drawingSymbol({ crate, bay, start }: WarehouseDrawingTile): string {
  const row = start ? 1 : crate ? 2 + paints.indexOf(crate) : 0
  return glyphs[row][bay ? 1 + paints.indexOf(bay) : 0]
}

export function paintColor(paint?: WarehousePaint) {
  return paint === 'plain' ? undefined : paint
}
