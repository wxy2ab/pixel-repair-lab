import { drawingTile } from './warehouseDrawingTile'
import { challengeZoneId } from './coursePrerequisites'
import { boardMatrix, simpleWarehouse, symmetricWarehouse, warehouseViews } from './gridMapIdentity'
import { mapScenarioAt } from './mapScenarios'
import type { GridLevel, Level, Localized, Position, Scenario } from './types'

type Edit = 'wall' | 'box' | 'start'

export type WarehouseSimilarity = {
  id: string
  title: Localized
  order: number
  kind: Edit
  scenarioIndex: number
  original: string[]
  draft: string[]
  changed: Position[]
  distance: number
}

export function compareWarehouseMatches(a: WarehouseSimilarity, b: WarehouseSimilarity): number {
  return a.changed.length - b.changed.length || a.distance - b.distance || a.order - b.order || a.id.localeCompare(b.id, 'en')
}

function scenariosOf(level: GridLevel): Scenario[] {
  return [level, ...(level.variants ?? []).map((_, index) => mapScenarioAt(level, index + 1))]
}

function warehouseChallenge(level: Level): level is GridLevel {
  return level.kind === 'grid' && level.unit?.id === challengeZoneId && level.stage === 'challenge' &&
    !!level.warehouse && !level.warehouse.enhanced && !level.ferry && !level.laserTrial
}

function floors(scenario: Scenario): number {
  let count = 0
  for (const row of scenario.tiles) {
    for (const tile of row) if (tile === '.') count++
  }
  return count
}

function occupant(cell: string): Edit | undefined {
  if (cell === '#') return 'wall'
  if (drawingTile(cell).crate) return 'box'
  if (drawingTile(cell).start) return 'start'
}

// The targets cannot have moved. In each orientation their first row-major cell
// gives the only possible translation, even when a wall edit changes the bounds.
function targetAnchor(board: string[]): Position {
  for (let y = 0; y < board.length; y++) {
    const x = [...board[y]].findIndex(symbol => drawingTile(symbol).bay)
    if (x >= 0) return { x, y }
  }
  throw new Error('A validated warehouse must contain a target.')
}

type BoardEdit = { kind: Edit; before?: Position; after?: Position; offset: Position }
function boardDifference(original: string[], draft: string[], offset: Position): BoardEdit | 'same' | 'different' {
  let edit: BoardEdit | undefined
  const right = Math.max(draft[0].length, offset.x + original[0].length)
  const bottom = Math.max(draft.length, offset.y + original.length)
  for (let y = Math.min(0, offset.y); y < bottom; y++) {
    for (let x = Math.min(0, offset.x); x < right; x++) {
      const a = original[y - offset.y]?.[x - offset.x] ?? '#'
      const b = draft[y]?.[x] ?? '#'
      if (a === b) continue
      if (drawingTile(a).bay !== drawingTile(b).bay) return 'different'
      const from = occupant(a), to = occupant(b)
      const kind = from ?? to
      if (!kind || (from && to) || (edit && edit.kind !== kind)) return 'different'
      edit ??= { kind, offset }
      const side = from ? 'before' : 'after'
      if (edit[side]) return 'different'
      edit[side] = { x, y }
    }
  }
  if (!edit) return 'same'
  if (edit.kind !== 'wall' && (!edit.before || !edit.after)) return 'different'
  if (edit.kind === 'box' && edit.before && edit.after) {
    const from = original[edit.before.y - offset.y][edit.before.x - offset.x]
    const to = draft[edit.after.y][edit.after.x]
    if (drawingTile(from).crate !== drawingTile(to).crate) return 'different'
  }
  return edit
}

function equalPoint(a?: Position, b?: Position) {
  return a?.x === b?.x && a?.y === b?.y
}

function renderDifference(original: string[], draft: string[], edit: BoardEdit) {
  const { offset } = edit
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const [board, dx, dy] of [[original, offset.x, offset.y], [draft, 0, 0]] as const) {
    for (const [y, row] of board.entries()) {
      const first = row.search(/[^#]/)
      if (first === -1) continue
      left = Math.min(left, first + dx); right = Math.max(right, row.replace(/#+$/, '').length - 1 + dx)
      top = Math.min(top, y + dy); bottom = Math.max(bottom, y + dy)
    }
  }
  // Show one ring around the union of both playable areas, using the same
  // coordinates for the highlights and both drawings. Extra solid padding is immaterial.
  left--; top--; right++; bottom++
  function frame(board: string[], dx: number, dy: number) {
    return Array.from({ length: bottom - top + 1 }, (_, y) =>
      Array.from({ length: right - left + 1 }, (_, x) => board[y + top - dy]?.[x + left - dx] ?? '#').join(''))
  }
  const changed = [edit.before, edit.after].filter((point): point is Position => point !== undefined)
    .map(({ x, y }) => ({ x: x - left, y: y - top }))
  const distance = edit.before && edit.after ? Math.abs(edit.before.x - edit.after.x) + Math.abs(edit.before.y - edit.after.y) : 0
  return { original: frame(original, offset.x, offset.y), draft: frame(draft, 0, 0), changed, distance }
}

type DraftScenario = { board: string[]; target: Position; floors: number; boxes: number }
function compareLevel(level: GridLevel, scenarios: Scenario[], draft: DraftScenario[], symmetric: boolean): WarehouseSimilarity | undefined {
  const views = scenarios.map(scenario => {
    const board = boardMatrix(scenario)
    return symmetric ? warehouseViews(board) : [board]
  })
  let best: WarehouseSimilarity | undefined
  for (let direction = 0; direction < views[0].length; direction++) {
    let first: { edit: BoardEdit; index: number } | undefined
    let compatible = true
    for (const [index, current] of draft.entries()) {
      const original = views[index][direction]
      const anchor = symmetric ? targetAnchor(original) : current.target
      const edit = boardDifference(original, current.board, { x: current.target.x - anchor.x, y: current.target.y - anchor.y })
      if (edit === 'same') continue
      if (edit === 'different' || (first && (edit.kind !== first.edit.kind ||
          !equalPoint(edit.before, first.edit.before) || !equalPoint(edit.after, first.edit.after)))) {
        compatible = false
        break
      }
      first ??= { edit, index }
    }
    if (!compatible) continue
    // A symmetric layout may look one move apart in another orientation.
    // Identical geometry (including rule-only revisions) belongs to the exact check.
    if (!first) return
    const { edit, index } = first
    const match = { id: level.id, title: level.title, order: level.order, kind: edit.kind, scenarioIndex: index,
      ...renderDifference(views[index][direction], draft[index].board, edit) }
    if (!best || compareWarehouseMatches(match, best) < 0) best = match
  }
  return best
}

/** Compare ordinary, validated Sokoban challenges. A single edit may be inherited by variants. */
export function findSimilarWarehouse(candidate: Level, levels: readonly Level[]): WarehouseSimilarity | undefined {
  if (!warehouseChallenge(candidate)) return
  const scenarios = scenariosOf(candidate)
  if (!scenarios.every(simpleWarehouse)) return
  const draft = scenarios.map(scenario => {
    const board = boardMatrix(scenario)
    return { board, target: targetAnchor(board), floors: floors(scenario), boxes: scenario.warehouse!.boxes.length }
  })
  const symmetric = symmetricWarehouse(candidate, scenarios)
  let best: WarehouseSimilarity | undefined
  for (const level of levels) {
    if (!warehouseChallenge(level) || (level.variants?.length ?? 0) + 1 !== draft.length || level.warehouse!.boxes.length !== draft[0].boxes) continue
    const originals = scenariosOf(level)
    // One moved wall changes the floor count by at most one. Filter before building or rotating matrices.
    if (!originals.every((scenario, i) => simpleWarehouse(scenario) && scenario.warehouse!.boxes.length === draft[i].boxes &&
      Math.abs(floors(scenario) - draft[i].floors) <= 1)) continue
    const match = compareLevel(level, originals, draft, symmetric && symmetricWarehouse(level, originals))
    if (match && (!best || compareWarehouseMatches(match, best) < 0)) best = match
  }
  return best
}
