import assert from 'node:assert/strict'
import test from 'node:test'
import firstCrate from '../levels/2161-sokoban-first-nut-crate.json'
import { findSimilarWarehouse, type WarehouseSimilarity } from '../src/shared/warehouseSimilarity'
import { mapIdentity } from '../src/shared/mapIdentity'
import { drawingSymbol, drawingTile } from '../src/shared/warehouseDrawingTile'
import type { GridLevel, Position } from '../src/shared/types'

function warehouse(overrides: Partial<GridLevel> = {}): GridLevel {
  return { ...structuredClone(firstCrate) as GridLevel,
    tiles: ['########', '#......#', '#.#....#', '#....#.#', '##.....#', '########'],
    start: { x: 1, y: 1 }, warehouse: { boxes: [{ x: 3, y: 2 }, { x: 5, y: 2 }], targets: [{ x: 3, y: 2 }, { x: 6, y: 1 }] },
    ...overrides }
}

function setTile(level: GridLevel, x: number, y: number, tile: string) {
  level.tiles[y] = level.tiles[y].slice(0, x) + tile + level.tiles[y].slice(x + 1)
}

function changedTiles(match: WarehouseSimilarity | undefined) {
  assert.ok(match)
  assert.equal(match.original.length, match.draft.length)
  assert.deepEqual(match.original.map(row => row.length), match.draft.map(row => row.length))
  const highlighted = new Set(match.changed.map(({ x, y }) => x + ',' + y))
  match.original.forEach((row, y) => [...row].forEach((tile, x) => {
    assert.equal(highlighted.has(x + ',' + y), tile !== match.draft[y][x])
  }))
  return match.changed.map(({ x, y }) => match.original[y][x] + match.draft[y][x])
}

function transform(level: GridLevel, rotate: boolean, mirror: boolean): GridLevel {
  const height = rotate ? level.tiles[0].length : level.tiles.length
  const width = rotate ? level.tiles.length : level.tiles[0].length
  const board = Array.from({ length: height + 3 }, () => Array<string>(width + 4).fill('#'))
  const convert = ({ x, y }: Position) => {
    const u = rotate ? level.tiles.length - 1 - y : x
    return { x: 2 + (mirror ? width - 1 - u : u), y: 1 + (rotate ? x : y) }
  }
  level.tiles.forEach((row, y) => [...row].forEach((tile, x) => {
    const point = convert({ x, y })
    board[point.y][point.x] = tile
  }))
  return { ...level, tiles: board.map(row => row.join('')), start: convert(level.start),
    warehouse: { boxes: level.warehouse!.boxes.map(box => ({ ...box, ...convert(box) })),
      targets: level.warehouse!.targets.map(bay => ({ ...bay, ...convert(bay) })) } }
}

test('a blocker keeps its identity across rotations, moves and every underlying bay', () => {
  for (const bay of [undefined, 'plain', 'red', 'blue'] as const) {
    const glyph = drawingSymbol({ bay, crate: 'blocker' })
    assert.equal(drawingTile(glyph).crate, 'blocker')
    assert.equal(drawingTile(glyph).bay, bay)
    assert.notEqual(glyph, drawingSymbol({ bay, crate: 'plain' }))
  }
  const original = warehouse()
  original.warehouse!.boxes.push({ x: 4, y: 1, type: 'blocker' })
  const rotated = transform(original, true, true)
  assert.equal(mapIdentity(original), mapIdentity(rotated))
  const moved = structuredClone(original)
  moved.warehouse!.boxes[2].x = 6
  assert.deepEqual(changedTiles(findSimilarWarehouse(moved, [rotated])), ['? ', '.!'])
  const swapped = structuredClone(original)
  delete swapped.warehouse!.boxes[2].type
  swapped.warehouse!.boxes[1].type = 'blocker'
  assert.notEqual(mapIdentity(original), mapIdentity(swapped))
})

test('added, removed and relocated walls are isolated, including edits that change the outer floor bounds', () => {
  const original = warehouse()
  const draft = warehouse()
  setTile(draft, 0, 2, '.')
  const open = findSimilarWarehouse(draft, [original])
  assert.equal(open?.kind, 'wall')
  assert.deepEqual(changedTiles(open), ['# '])
  assert.deepEqual(changedTiles(findSimilarWarehouse(original, [draft])), [' #'])
  setTile(draft, 2, 1, '#')
  const moved = findSimilarWarehouse(draft, [original])
  assert.deepEqual(changedTiles(moved), ['# ', ' #'])
  assert.equal(moved?.distance, 3)
  setTile(draft, 3, 1, '#')
  assert.equal(findSimilarWarehouse(draft, [original]), undefined)
})

test('crate and start moves preserve the target underneath and highlight both ends in the draft orientation', () => {
  const original = warehouse(), draft = warehouse({ turnLimit: 20 })
  draft.warehouse!.boxes[0] = { x: 3, y: 1 }
  draft.warehouse!.boxes.reverse()
  for (const old of [original, transform(original, true, true), transform(original, false, true), transform(original, true, false)]) {
    const moved = findSimilarWarehouse(draft, [old])
    assert.equal(moved?.kind, 'box')
    assert.deepEqual(changedTiles(moved), ['*.', ' $'])
    assert.deepEqual(moved?.draft, ['########', '#@ $  .#', '# #. $ #', '#    # #', '##     #', '########'])
  }
  const start = findSimilarWarehouse(warehouse({ start: { x: 6, y: 1 } }), [original])
  assert.equal(start?.kind, 'start')
  assert.deepEqual(changedTiles(start), ['@ ', '.+'])
})

test('ranking prefers fewer changed squares then a shorter move, with stable catalog order and ID ties', () => {
  const draft = warehouse({ start: { x: 4, y: 1 } })
  const far = warehouse({ id: 'far', order: 1 }), close = warehouse({ id: 'close', start: { x: 3, y: 1 }, order: 50 })
  assert.equal(findSimilarWarehouse(draft, [far, close])?.id, close.id)
  const first = { ...close, id: 'z', order: 3 }, second = { ...close, id: 'a', order: 3 }
  assert.equal(findSimilarWarehouse(draft, [first, close, second])?.id, 'a')
  assert.equal(findSimilarWarehouse(draft, [second, close, first])?.id, 'a')
  const wall = warehouse({ id: 'wall', start: draft.start, order: 100 })
  setTile(wall, 1, 3, '#')
  assert.equal(findSimilarWarehouse(draft, [close, wall])?.id, wall.id)
})

test('identical geometry in any orientation, changed targets, mixed edits and teaching maps do not trigger the advisory', () => {
  const original = warehouse(), moved = warehouse({ start: { x: 2, y: 1 } })
  assert.equal(findSimilarWarehouse({ ...transform(original, true, true), turnLimit: 15 }, [original]), undefined)
  const symmetric = structuredClone(firstCrate) as GridLevel
  assert.equal(findSimilarWarehouse({ ...symmetric, turnLimit: 5 }, [symmetric]), undefined)
  const target = warehouse()
  target.warehouse!.targets[1].y = 2
  assert.equal(findSimilarWarehouse(target, [original]), undefined)
  const teaching = { ...original, stage: 'exercise' as const }
  assert.equal(findSimilarWarehouse(moved, [teaching]), undefined)
  assert.equal(findSimilarWarehouse({ ...moved, stage: 'demo' }, [original]), undefined)
  const device = warehouse({ devices: [{ kind: 'switch', x: 1, y: 2, id: 'switch' }] })
  assert.equal(findSimilarWarehouse(moved, [device]), undefined)
  setTile(moved, 2, 2, '.')
  assert.equal(findSimilarWarehouse(moved, [original]), undefined)
})

test('variants inherit edits, use one orientation, and identify a change confined to the second map', () => {
  const base = warehouse({ variants: [{ turnLimit: 12 }] })
  const inherited = { ...base, start: { x: 2, y: 1 } }
  assert.equal(findSimilarWarehouse(inherited, [base])?.scenarioIndex, 0)
  const onlyVariant = { ...base, variants: [{ start: { x: 2, y: 1 } }] }
  const match = findSimilarWarehouse(onlyVariant, [base])
  assert.equal(match?.scenarioIndex, 1)
  assert.deepEqual(changedTiles(match), ['@ ', ' @'])
  assert.equal(findSimilarWarehouse({ ...onlyVariant, variants: [] }, [base]), undefined)
  assert.equal(findSimilarWarehouse({ ...inherited, variants: [{ start: { x: 4, y: 1 } }] }, [base]), undefined)
  const reflected = transform(warehouse(), false, true)
  assert.equal(findSimilarWarehouse({ ...inherited, variants: [{ tiles: reflected.tiles, start: reflected.start, warehouse: reflected.warehouse }] }, [base]), undefined)
})
