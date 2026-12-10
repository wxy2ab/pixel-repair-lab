import { arcadeRandom } from './arcadeRandom'
import { shiftMergeTiles, spawnMergeTile } from './mergeMoves'

function playToRest(layout: number[], random?: () => number) {
  const cells = layout.slice()
  let points = 0
  let rightPoints = 0
  for (const direction of ['right', 'down'] as const) {
    let gain = shiftMergeTiles(cells, direction)
    while (gain !== undefined) {
      points += gain
      if (random) spawnMergeTile(cells, random(), random())
      gain = shiftMergeTiles(cells, direction)
    }
    if (direction === 'right') rightPoints = points
  }
  return { points, corner: cells[15], rightPoints }
}

type Outcome = ReturnType<typeof playToRest>
function compare(a: Outcome, b: Outcome) {
  return a.points - b.points || a.corner - b.corner || a.rightPoints - b.rightPoints
}

// Keep the largest tile anchored and try exchanging any other two tiles.
// Re-evaluate the entire sequence after each exchange, including later swipes.
function improveLayout(start: number[]) {
  let layout = start
  let outcome = playToRest(layout)
  for (;;) {
    const before = layout
    const trial = before.slice()
    for (let i = 0; i < 15; i++) {
      for (let j = i + 1; j < 15; j++) {
        if (before[i] === before[j]) continue
        trial[i] = before[j]
        trial[j] = before[i]
        const next = playToRest(trial)
        if (compare(next, outcome) > 0) {
          layout = trial.slice()
          outcome = next
        }
        trial[i] = before[i]
        trial[j] = before[j]
      }
    }
    if (layout === before) return { layout, outcome }
  }
}

export function planRightThenDown(cells: number[]) {
  const descending = cells.slice().sort((a, b) => b - a)
  if (!descending.some((tile, i) => tile > 0 && tile === descending[i + 1])) return cells

  // Start with descending rows, pairs and columns. Each can expose a different
  // chain of horizontal merges before the vertical phase begins.
  const candidates = [4, 2, 1].map(groupSize => {
    const layout = Array<number>(16)
    for (let i = 0; i < 16; i++) {
      const row = 3 - Math.floor(i / groupSize) % 4
      const column = 3 - Math.floor(i / (4 * groupSize)) * groupSize - i % groupSize
      layout[4 * row + column] = descending[i]
    }
    return improveLayout(layout)
  })
  // Let small tiles build up in the upper rows before dropping into the
  // larger ones. This also covers a partially filled bottom row.
  const ascending = descending.filter(Boolean).reverse()
  const smallFirst = Array<number>(16).fill(0)
  const firstRow = 4 - Math.ceil(ascending.length / 4)
  for (let i = 0; i < ascending.length; i += 4) {
    const group = ascending.slice(i, i + 4)
    const rowEnd = (firstRow + 1) * 4 + i
    smallFirst.splice(rowEnd - group.length, group.length, ...group)
  }
  candidates.push(improveLayout(smallFirst))

  // Merging equal tiles without any board constraints gives an upper bound.
  // When the structured starts miss it, try other placements of the same tiles.
  const singles = new Set<number>()
  let upperBound = 0
  for (let tile of ascending) {
    while (singles.delete(tile)) {
      tile *= 2
      upperBound += tile
    }
    singles.add(tile)
  }
  const random = arcadeRandom(1024)
  for (let attempt = 0; attempt < 6 && candidates.every(c => c.outcome.points < upperBound); attempt++) {
    const layout = descending.slice().reverse()
    for (let i = 14; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      const tile = layout[i]
      layout[i] = layout[j]
      layout[j] = tile
    }
    candidates.push(improveLayout(layout))
  }

  // Keep a good existing layout for free, including on repeat purchases.
  if (cells[15] === descending[0]) candidates.unshift({ layout: cells, outcome: playToRest(cells) })
  // Compare the finalists with the same spawn sequences. Cap the sampled
  // score at the existing tiles' score so lucky new tiles earn no extra credit.
  const ranked = candidates.map(candidate => {
    const scores = [17, 73, 149, 311].map(seed => playToRest(candidate.layout, arcadeRandom(seed)).points)
    return { ...candidate, reliablePoints: Math.min(candidate.outcome.points, ...scores) }
  })
  ranked.sort((a, b) => b.reliablePoints - a.reliablePoints || compare(b.outcome, a.outcome))
  return ranked[0].layout
}
