import { arcadeRandom } from '../arcadeRandom'

type Cell = { mine: boolean; open: boolean; flag: boolean; count: number }
export type Field = {
  size: number
  mineCount: number
  seed: number
  cells: Cell[]
  status: 'ready' | 'playing' | 'won' | 'lost'
  exploded: number | null
}

// Every opening on these boards can be solved using only visible numbers and the mine total.
const stages = [
  { size: 6, mineCount: 5, seeds: [372, 140, 2, 420, 423, 320, 166, 245, 340, 404] },
  { size: 7, mineCount: 7, seeds: [741, 992, 1275, 1518, 612, 523, 1017, 627, 351, 751] },
  { size: 8, mineCount: 10, seeds: [4010, 4039, 436, 463, 6957, 5362, 6811, 3398, 794, 4486] },
  { size: 9, mineCount: 13, seeds: [9811, 8773, 3150, 17259, 16812, 19167] },
  { size: 10, mineCount: 16, seeds: [8932, 12194, 52292, 24454, 74925, 31767, 47370] },
  { size: 12, mineCount: 23, seeds: [85614, 182652, 189187, 214050, 232668, 193502, 67933] },
].flatMap(({ size, mineCount, seeds }) => seeds.map(seed => ({ size, mineCount, seed })))

export function createField(level: number, seed?: number): Field {
  const stage = stages[level - 1]
  const cells = Array.from({ length: stage.size ** 2 }, () => ({ mine: false, open: false, flag: false, count: 0 }))
  return { ...stage, seed: seed ?? stage.seed, cells, status: 'ready', exploded: null }
}

function neighbors(size: number, index: number) {
  const x = index % size, y = Math.floor(index / size)
  const result: number[] = []
  for (let row = Math.max(0, y - 1); row <= Math.min(size - 1, y + 1); row++) {
    for (let col = Math.max(0, x - 1); col <= Math.min(size - 1, x + 1); col++) {
      if (row !== y || col !== x) result.push(row * size + col)
    }
  }
  return result
}

// Shuffle before reserving the opening, so a different first tap moves only the affected mines.
function plant(field: Field, first: number) {
  const { cells, size, seed, mineCount } = field
  const random = arcadeRandom(seed)
  const order = cells.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const safe = new Set([first, ...neighbors(size, first)])
  let placed = 0
  for (const i of order) {
    if (safe.has(i)) continue
    cells[i].mine = true
    for (const j of neighbors(size, i)) cells[j].count++
    if (++placed === mineCount) break
  }
}

export function toggleFlag(field: Field, index: number): Field {
  const cell = field.cells[index]
  if (!cell || cell.open || field.status === 'won' || field.status === 'lost') return field
  if (!cell.flag && field.cells.filter(c => c.flag).length >= field.mineCount) return field
  const cells = field.cells.slice()
  cells[index] = { ...cell, flag: !cell.flag }
  return { ...field, cells }
}

export function reveal(field: Field, index: number): Field {
  const cell = field.cells[index]
  if (!cell || cell.flag || field.status === 'won' || field.status === 'lost') return field
  const pending = [index]
  if (cell.open) {
    const around = neighbors(field.size, index)
    if (around.filter(i => field.cells[i].flag).length !== cell.count) return field
    if (around.every(i => field.cells[i].flag || field.cells[i].open)) return field
    pending.push(...around)
  }
  const cells = field.cells.map(c => ({ ...c }))
  if (field.status === 'ready') plant({ ...field, cells }, index)
  while (pending.length) {
    const i = pending.pop()!
    const c = cells[i]
    if (c.open || c.flag) continue
    c.open = true
    if (c.mine) return { ...field, cells, status: 'lost', exploded: i }
    if (!c.count) pending.push(...neighbors(field.size, i))
  }
  const won = cells.every(c => c.open || c.mine)
  if (won) for (const c of cells) if (c.mine) c.flag = true
  return { ...field, cells, status: won ? 'won' : 'playing' }
}
