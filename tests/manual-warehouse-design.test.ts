import assert from 'node:assert/strict'
import test from 'node:test'
import { manualWarehouseLevel } from '../src/web/manualWarehouseDesign'
import { parseLevel } from '../src/shared/validate'
import { checkGameReference } from '../src/server/challengeReference'
import type { Direction } from '../src/shared/types'
import { maxGridActions, maxProgramCards } from '../src/shared/gridLimits'
import { InvalidWarehouseSolution, saveCreation } from '../src/web/creationStore'

const warehouse = { tiles: ['######', '#....#', '#....#', '######'], start: { x: 2, y: 1 },
  warehouse: { boxes: [{ x: 3, y: 1 }], targets: [{ x: 4, y: 1 }] } }
const work = { id: 'work-drawn-test', order: 9000, title: { zh: '手绘仓库', en: 'Drawn warehouse' } }

test('manual solutions round-trip as mouse cards and clear the game through its action limit', () => {
  for (const length of [1, 99, 101, 120, maxGridActions]) {
    const walk: Direction[] = []
    // Return to the pushing square after each detour; an extra first step starts below it.
    const start = length % 2 ? warehouse.start : { x: 2, y: 2 }
    if (length % 2 === 0) walk.push('up')
    while (walk.length + 2 < length) walk.push('left', 'right')
    walk.push('right')
    const level = manualWarehouseLevel({ ...warehouse, start }, walk, work, 'advanced')
    assert.ok(level)
    assert.equal(walk.length, length)
    assert.ok(level.solutionCards.length <= maxProgramCards)
    assert.deepEqual(parseLevel(JSON.stringify(level)).issues, [])
    assert.deepEqual(checkGameReference(level, { path: '' }, []), [])
  }
  assert.equal(manualWarehouseLevel(warehouse, [], work, 'starter'), undefined)
  assert.equal(manualWarehouseLevel(warehouse, Array<Direction>(maxGridActions + 1).fill('up'), work, 'expert'), undefined)
})

test('the shelf rejects an unplayable warehouse before opening storage or replacing a creation', async () => {
  const level = manualWarehouseLevel(warehouse, ['left'], work, 'starter')!
  await assert.rejects(saveCreation(level, []), (error: unknown) =>
    error instanceof InvalidWarehouseSolution && error.issues[0].path === '/solutionCards')
})
