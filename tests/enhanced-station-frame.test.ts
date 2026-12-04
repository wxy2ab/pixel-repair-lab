import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEnhancedState, stepEnhanced } from '../src/shared/enhancedWarehouse'
import { enhancedCargoLayout, enhancedStationFrame, newEnhancedDelivery } from '../src/web/enhancedStationFrame'
import { gridGoals } from '../src/web/gridGoalList'
import { gridTrailAt } from '../src/web/playTrail'
import { initialSnapshot, moveGridPlayer } from '../src/engine/snapshot'
import { buildEnhancedWarehouseLevel } from '../src/shared/enhancedWarehouseImport'

test('switching workers moves the focus without exchanging the two character models', () => {
  const board = createEnhancedState('00@1OO____@2.C$H.H$C##__')
  const first = enhancedStationFrame(board, 'en')
  const switched = enhancedStationFrame(stepEnhanced(board, 'S').state, 'en', true)
  assert.deepEqual(first.playerPosition, { x: 0, y: 0 })
  assert.deepEqual(switched.playerPosition, first.playerPosition)
  assert.deepEqual(switched.opponents, first.opponents)
  assert.deepEqual(switched.focusPosition, { x: 2, y: 0 })
  assert.equal(switched.enhanced?.peek, true)
  assert.equal(switched.enhanced?.board.objects[3], '$H')
  const afterFall = enhancedStationFrame(stepEnhanced(board, 'R').state, 'en')
  assert.equal(afterFall.playerDown, true)
  assert.equal(afterFall.opponents[0].id, 'worker-2')
  assert.deepEqual(afterFall.focusPosition, { x: 2, y: 0 })
})

test('program checklist, delivery feedback and trail reflect actual suit and current worker', () => {
  const level = buildEnhancedWarehouseLevel('__@1__$C.C__\n__@2.S$S____', undefined,
    { id: 'station-test', order: 8600, title: { zh: '测试', en: 'Test' } })
  const start = initialSnapshot(level), next = structuredClone(start)
  assert.equal(moveGridPlayer(level, next, 'right'), undefined)
  assert.deepEqual(newEnhancedDelivery(start.enhanced!, next.enhanced!), { x: 2, y: 0 })
  const mismatch = structuredClone(next)
  mismatch.enhanced!.objects[2] = '$S'
  mismatch.enhanced!.objects[4] = '$C'
  assert.equal(newEnhancedDelivery(start.enhanced!, mismatch.enhanced!), undefined)
  assert.equal(gridGoals(level, mismatch, [], 'en')[0].progress, '0 / 2')
  assert.equal(gridGoals(level, next, [], 'en')[0].done, true)
  const swapped = structuredClone(start)
  moveGridPlayer(level, swapped, 'swap')
  assert.deepEqual(gridTrailAt(level, { final: swapped, frames: [{ line: 1, action: 'move', state: swapped }] }, 0),
    [{ x: 0, y: 1 }])
})

test('a moving crate retains its animation identity when it crosses another crate in row order', () => {
  const board = createEnhancedState('__@1________\n__$H______$H\n.H__OO__.H__')
  const initial = enhancedCargoLayout(board)
  const pushed = stepEnhanced(board, 'D').state
  const updated = enhancedCargoLayout(pushed, initial)
  assert.deepEqual(updated.slots.map(({ key, cell }) => [key, cell]), [[1, 5], [0, 6]])
  const replay = enhancedCargoLayout(board, updated)
  assert.equal(replay.slots[1].key, initial.slots[1].key)
  assert.notEqual(replay.slots[0].key, initial.slots[0].key)
})
