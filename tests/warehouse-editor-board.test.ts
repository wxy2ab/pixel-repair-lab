import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canEditWarehouseBoard, firstWarehouseDrawing, inspectWarehouseDrawing, paintWarehouseCell,
  resizeWarehouseDrawing, warehouseDrawing, type ManualWarehouseBoard,
} from '../src/web/warehouseEditorBoard'

test('editing and erasing occupants preserves their bays; moving the start keeps a single robot', () => {
  let rows = paintWarehouseCell(firstWarehouseDrawing, 'target', { x: 2, y: 2 })
  assert.equal(rows[2][2], '+')
  rows = paintWarehouseCell(rows, 'start', { x: 2, y: 1 })
  assert.equal(rows[2][2], '.')
  rows = paintWarehouseCell(rows, 'box', { x: 2, y: 2 })
  assert.equal(rows[2][2], '*')
  rows = paintWarehouseCell(rows, 'erase', { x: 2, y: 2 })
  assert.equal(rows[2][2], '.')
  rows = paintWarehouseCell(rows, 'erase', { x: 2, y: 2 })
  const { board } = inspectWarehouseDrawing(rows)
  assert.deepEqual(board?.start, { x: 2, y: 1 })
  assert.deepEqual(board?.warehouse.targets, [{ x: 4, y: 2 }])
  assert.equal(firstWarehouseDrawing[2], '# @$. #')
})

test('resize preserves interior coordinates and every brush leaves the enclosed boundary intact', () => {
  for (const brush of ['wall', 'floor', 'box', 'target', 'start', 'erase'] as const) {
    assert.equal(paintWarehouseCell(firstWarehouseDrawing, brush, { x: 0, y: 2 }), firstWarehouseDrawing)
  }
  const expanded = resizeWarehouseDrawing(firstWarehouseDrawing, 9, 8)
  assert.deepEqual(resizeWarehouseDrawing(expanded, 7, 6), firstWarehouseDrawing)
  assert.equal(expanded[4][6], ' ')
  assert.ok(expanded.every(row => row.length === 9 && row[0] === '#' && row[8] === '#'))
  assert.equal(expanded[0], '#########')
  assert.equal(expanded[7], '#########')
  const cropped = resizeWarehouseDrawing(firstWarehouseDrawing, 5, 5)
  assert.equal(inspectWarehouseDrawing(cropped).issue, 'target')
})

test('a drawing can be playchecked only with a start and matching unfinished crate and bay sets', () => {
  assert.ok(inspectWarehouseDrawing(firstWarehouseDrawing).board)
  const empty = resizeWarehouseDrawing([], 7, 6)
  assert.equal(inspectWarehouseDrawing(empty).issue, 'start')
  let rows = paintWarehouseCell(empty, 'start', { x: 1, y: 2 })
  assert.equal(inspectWarehouseDrawing(rows).issue, 'box')
  rows = paintWarehouseCell(rows, 'box', { x: 3, y: 2 })
  assert.equal(inspectWarehouseDrawing(rows).issue, 'target')
  rows = paintWarehouseCell(rows, 'target', { x: 3, y: 2 })
  assert.equal(inspectWarehouseDrawing(rows).issue, 'parked')
  assert.equal(inspectWarehouseDrawing(paintWarehouseCell(rows, 'target', { x: 1, y: 2 })).issue, 'count')
})

test('loading older maps encloses open edges without changing the arrangement or exceeding the schema', () => {
  const board: ManualWarehouseBoard = { tiles: ['...#', '#...'], start: { x: 0, y: 0 },
    warehouse: { boxes: [{ x: 1, y: 1 }], targets: [{ x: 3, y: 1 }] } }
  assert.equal(canEditWarehouseBoard(board), true)
  const rows = warehouseDrawing(board)
  assert.deepEqual(rows, ['######', '#@  ##', '##$ .#', '######'])
  assert.deepEqual(inspectWarehouseDrawing(rows).board?.warehouse.boxes, [{ x: 2, y: 2 }])
  assert.equal(canEditWarehouseBoard({ ...board, tiles: ['.'.repeat(20)] }), false)
})
