import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEnhancedState, stepEnhanced } from '../src/shared/enhancedWarehouse'
import { enhancedWarehouseWalk } from '../src/shared/enhancedWarehouseWalk'

const room = (...rows: string[]) => createEnhancedState(rows.map(row => row.replaceAll(' ', '')).join('\n'))

test('a floor click finds a shortest walk around cargo, walls and the other worker within the remaining moves', () => {
  const initial = room('__@1 __$H ____ .H__', '____ ##__ __@2 ____', '____ ____ ____ ____')
  const target = { x: 3, y: 0 }
  const path = enhancedWarehouseWalk(initial, target, 7)
  assert.deepEqual(path, ['D', 'D', 'R', 'R', 'R', 'U', 'U'])
  const end = path.reduce((board, action) => stepEnhanced(board, action).state, initial)
  assert.equal(end.objects[3], '@1')
  assert.equal(end.objects[1], '$H')
  assert.equal(end.objects[6], '@2')
  assert.equal(initial.steps, 0)
  assert.equal(enhancedWarehouseWalk(initial, target, 6), undefined)
  assert.equal(enhancedWarehouseWalk(initial, { x: 1, y: 0 }), undefined)
  assert.equal(enhancedWarehouseWalk(initial, { x: -1, y: 1 }), undefined)
  assert.deepEqual(enhancedWarehouseWalk(initial, { x: 0, y: 0 }, 0), [])
  const other = stepEnhanced(initial, 'S').state
  assert.deepEqual(enhancedWarehouseWalk(other, target), ['U', 'R'])
})

test('walking respects gate latches, broken and filled pits and one-way tiles', () => {
  const gate = room('__@1 bH__ dH__ ____ .H$H')
  assert.deepEqual(enhancedWarehouseWalk(gate, { x: 3, y: 0 }), ['R', 'R', 'R'])
  assert.deepEqual(enhancedWarehouseWalk(gate, { x: 2, y: 0 }), ['R', 'R'])
  const fragile = room('__@1 00__ ____ .H$H')
  const middle = stepEnhanced(stepEnhanced(fragile, 'R').state, 'R').state
  assert.equal(middle.tiles[1], 'OO')
  assert.equal(enhancedWarehouseWalk(middle, { x: 0, y: 0 }), undefined)
  const bridge = stepEnhanced(room('__@1 __$X OO__ ____ .H$H'), 'R').state
  assert.deepEqual(enhancedWarehouseWalk(bridge, { x: 3, y: 0 }), ['R', 'R'])
  const oneWay = room('__@1 w<__ ____ .H$H')
  assert.equal(enhancedWarehouseWalk(oneWay, { x: 2, y: 0 }), undefined)
  const detour = room('__@1 w<__ ____ .H$H', '____ ____ ____ ##__')
  assert.deepEqual(enhancedWarehouseWalk(detour, { x: 2, y: 0 }), ['D', 'R', 'R', 'U'])
  assert.equal(enhancedWarehouseWalk(room('__@1 OO__ ____ __@2 .H$H'), { x: 2, y: 0 }), undefined)
})

test('ice and portals can shorten a walk but transit cells are not destinations', () => {
  const ice = room('__@1 ~~__ ~~__ ____ .H$H')
  assert.deepEqual(enhancedWarehouseWalk(ice, { x: 3, y: 0 }, 1), ['R'])
  assert.equal(enhancedWarehouseWalk(ice, { x: 1, y: 0 }), undefined)
  const portal = room('__@1 tR__ ##__ tR__ ____ .H$H')
  assert.deepEqual(enhancedWarehouseWalk(portal, { x: 4, y: 0 }, 1), ['R'])
  assert.equal(enhancedWarehouseWalk(portal, { x: 1, y: 0 }), undefined)
})

test('a teleport exit that pushes cargo or a bomb cannot be part of a walk', () => {
  for (const token of ['$H', 'ob']) {
    const board = room('__@1 tR__ ##__ tR__ __' + token + ' ____ .H$H')
    const step = stepEnhanced(board, 'R')
    assert.equal(step.ok, true)
    assert.equal(step.pushed, false)
    assert.equal(step.state.objects[5], token)
    assert.equal(enhancedWarehouseWalk(board, { x: 5, y: 0 }), undefined)
  }
})

test('walking past a portal leaves a waiting partner where the player put them', () => {
  const board = room('__@1 ____ tR__ ____ tR@2 .H$H')
  const step = stepEnhanced(board, 'R')
  assert.equal(step.state.objects[1], '@1')
  assert.equal(step.state.objects[3], '@2')
  assert.equal(enhancedWarehouseWalk(board, { x: 1, y: 0 }), undefined)
})

test('walking across the largest fragile floor room reaches the opposite corner', () => {
  const cells = Array<string>(400).fill('00__')
  cells[0] = '__@1'
  cells[19] = '.H$H'
  const board = room(...Array.from({ length: 20 }, (_, y) => cells.slice(y * 20, y * 20 + 20).join('')))
  assert.equal(enhancedWarehouseWalk(board, { x: 19, y: 19 })?.length, 38)
})
