export type SlideDirection = 'left' | 'right' | 'up' | 'down'

const rows = Array.from({ length: 4 }, (_, y) => [0, 1, 2, 3].map(x => 4 * y + x))
const columns = Array.from({ length: 4 }, (_, x) => [0, 1, 2, 3].map(y => 4 * y + x))
const lines = {
  left: rows, right: rows.map(row => row.slice().reverse()),
  up: columns, down: columns.map(column => column.slice().reverse()),
}

export function spawnMergeTile(cells: number[], position: number, value: number) {
  const empty = cells.flatMap((tile, index) => tile ? [] : [index])
  const index = empty[Math.floor(position * empty.length)]
  if (index !== undefined) cells[index] = value < 0.9 ? 2 : 4
  return index ?? -1
}

// Apply one swipe in place. A zero-point slide can move tiles, whereas
// undefined means the board is already blocked in this direction.
export function shiftMergeTiles(cells: number[], direction: SlideDirection, merged?: number[]): number | undefined {
  let score = 0
  let changed = false
  const output = [0, 0, 0, 0]
  for (const slots of lines[direction]) {
    output.fill(0)
    let count = 0
    let canMerge = false
    for (const index of slots) {
      const tile = cells[index]
      if (!tile) continue
      if (canMerge && output[count - 1] === tile) {
        output[count - 1] = 2 * tile
        score += 2 * tile
        merged?.push(slots[count - 1])
        canMerge = false
      } else {
        output[count++] = tile
        canMerge = true
      }
    }
    for (let i = 0; i < 4; i++) {
      const index = slots[i]
      if (cells[index] !== output[i]) changed = true
      cells[index] = output[i]
    }
  }
  return changed ? score : undefined
}
