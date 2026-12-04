import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Vector3 } from 'three'
import { createEnhancedState, enhancedObjects, enhancedPinned, enhancedSuits, enhancedTiles, stepEnhanced } from '../src/shared/enhancedWarehouse'
import { createStationModels } from '../src/web/station3d/models'
import { createEnhancedScene } from '../src/web/station3d/enhancedWarehouseScene'

test('each enhanced fitting has cell-sized geometry, including occupied and spent states', () => {
  const models = createStationModels()
  try {
    const tokens = [...enhancedTiles.filter(t => t !== '__' && t !== '##'), ...enhancedObjects.filter(t => t[0] === 'p' || t === 'ob')]
    for (const token of tokens) {
      const states = token === 'OO' ? [false, '$X', '$A'] : token === '00' || token[0] === 'b' ? [false, true] : [false]
      for (const state of states) {
        const size = new Box3().setFromObject(models.enhancedMechanism(token, state)).getSize(new Vector3())
        assert.ok(size.x > 0 && size.x <= 1 && size.z > 0 && size.z <= 1 && size.y > 0, token)
      }
    }
    for (const suit of enhancedSuits) assert.ok(models.cargoCrate(undefined, suit).userData.parkedBadge)
    const top = (token: string, pressed = false) => new Box3().setFromObject(models.enhancedMechanism(token, pressed)).max.y
    assert.ok(top('dC') > top('eC') + .3)
    assert.ok(top('bC') > top('bC', true) + .04)
    assert.ok(top('x0') > top('x1') + .08)
  } finally { models.dispose() }
})

test('the moving crate keeps its model after passing a same-color crate, including a terrain peek', () => {
  const board = createEnhancedState(['##p>__@1________', '______$H.H$H____', '____________.H__'].join('\n'))
  const models = createStationModels()
  try {
    const scene = createEnhancedScene(models)
    const original = scene.update(board)
    const lever = scene.group.children.find(o => o.userData.cell.x === 0 && o.userData.cell.y === 0)
    assert.ok(lever && lever.position.y > .46)
    assert.deepEqual(scene.update(board, true), original)
    assert.ok(!scene.group.children.includes(lever))
    assert.ok(scene.group.children.some(o => o.userData.cell.x === 2 && o.userData.cell.y === 1))
    const push = stepEnhanced(board, 'D')
    assert.ok(push.ok && push.pushed)
    const moved = scene.update(push.state)
    assert.equal(moved.find(o => o.cell === 9)!.key, original.find(o => o.cell === 5)!.key)
    assert.equal(moved.find(o => o.cell === 6)!.key, original.find(o => o.cell === 6)!.key)
  } finally { models.dispose() }
})

test('the visible magnetic latch matches push rules, portal exceptions and board edges', () => {
  const board = createEnhancedState(['.H____@1__$H', 'c>____$H____', '____c>__tR__'].join('\n'))
  assert.equal(enhancedPinned(board, 4), true)
  assert.equal(stepEnhanced(board, 'D').ok, false)
  assert.equal(enhancedPinned(board, 8), false)
  // At x=0 the previous row's last cell cannot pull horizontally.
  assert.equal(enhancedPinned({ ...board, tiles: ['__', '__', 'c>', '__', '__', '__', '__', '__', '__'] }, 3), false)
})
