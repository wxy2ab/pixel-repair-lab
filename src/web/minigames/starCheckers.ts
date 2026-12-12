export type Side = 1 | 2
export type Cell = 0 | Side
export const opposite = (side: Side): Side => side === 1 ? 2 : 1

const rows = [1, 2, 3, 4, 13, 12, 11, 10, 9, 10, 11, 12, 13, 4, 3, 2, 1]
export const starPoints = rows.flatMap((width, row) => Array.from({ length: width }, (_, col) => {
  const r = row - 8
  const q = col - (width - 1 + r) / 2
  return { q, r, row, col, x: (q + r / 2 + 6.7) / 13.4, y: (row + .65) / 17.3 }
}))
const position = new Map(starPoints.map(({ q, r }, i) => [q + ',' + r, i]))
const directions = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
export const starEdges = starPoints.map(({ q, r }) => directions.map(([dq, dr]) => ({
  step: position.get((q + dq) + ',' + (r + dr)),
  jump: position.get((q + 2 * dq) + ',' + (r + 2 * dr)),
})))

export function startCamp(row: number): Cell { return row < 4 ? 2 : row > 12 ? 1 : 0 }
export function starBoard(): Cell[] { return starPoints.map(point => startCamp(point.row)) }
export function inGoal(position: number, side: Side) { return startCamp(starPoints[position].row) === opposite(side) }

/** A single adjacent step ends the turn. Only jumped landings can extend a chain. */
export function starMoves(cells: Cell[], from: number): Map<number, number[]> {
  const paths = new Map<number, number[]>()
  if (!cells[from]) return paths
  const queue = [from]
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i]
    for (const { step, jump } of starEdges[current]) {
      if (step === undefined || jump === undefined || step === from || jump === from
        || cells[step] === 0 || cells[jump] !== 0 || paths.has(jump)) continue
      paths.set(jump, [...(paths.get(current) ?? [from]), jump])
      queue.push(jump)
    }
  }
  for (const { step } of starEdges[from]) {
    if (step !== undefined && cells[step] === 0 && !paths.has(step)) paths.set(step, [from, step])
  }
  return paths
}

/** Preview one hop at a time. The original piece has vacated the source hole. */
export function nextStarLandings(cells: Cell[], path: number[]) {
  const choices = new Map<number, number[]>()
  for (const { step, jump } of starEdges[path[path.length - 1]]) {
    if (step === undefined || step === path[0]) continue
    if (!cells[step]) {
      if (path.length === 1) choices.set(step, [...path, step])
    } else if (jump !== undefined && !cells[jump] && !path.includes(jump)) {
      choices.set(jump, [...path, jump])
    }
  }
  return choices
}

function hexDistance(a: number, b: number) {
  const dq = starPoints[a].q - starPoints[b].q
  const dr = starPoints[a].r - starPoints[b].r
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr))
}

export function starComputer(cells: Cell[], side: Side) {
  const targets = starPoints.flatMap((_, i) => inGoal(i, side) && cells[i] !== side ? [i] : [])
  let best: { from: number; to: number } | undefined, high = -Infinity
  for (let from = 0; from < cells.length; from++) {
    if (cells[from] !== side) continue
    const gap = (i: number) => Math.min(...targets.map(t => hexDistance(i, t)))
    for (const to of starMoves(cells, from).keys()) {
      const advance = (starPoints[to].row - starPoints[from].row) * (side === 1 ? -1 : 1)
      const score = (gap(from) - gap(to)) * 9 + advance * 6
        + (inGoal(to, side) ? 15 : 0) - (inGoal(from, side) ? 18 : 0)
        + .35 * gap(from) - .08 * Math.abs(starPoints[to].q + starPoints[to].r / 2)
      if (score > high) { high = score; best = { from, to } }
    }
  }
  return best
}
