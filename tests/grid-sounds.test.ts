import test from 'node:test'
import assert from 'node:assert/strict'
import { runProgram } from '../src/engine/run'
import { initialSnapshot } from '../src/engine/snapshot'
import type { GridLevel } from '../src/shared/types'
import { gridFrameSound } from '../src/web/gridSounds'

const text = { zh: '仓库', en: 'Warehouse' }
const level: GridLevel = {
  version: 1, id: 'sounds', order: 1, kind: 'grid', title: text, brief: text, concept: text, hints: [],
  tiles: ['#######', '#.....#', '#.....#', '#######'], start: { x: 1, y: 1 },
  warehouse: { boxes: [{ x: 3, y: 1 }], targets: [{ x: 5, y: 1 }] },
  objectives: [{ type: 'parkBoxes' }], allowedApi: ['move', 'scan', 'wait', 'pick'], cards: [], solutionCards: [],
}

function footsteps(map: GridLevel, code: string) {
  const frames = runProgram(map, code).frames
  return frames.map((frame, i) => gridFrameSound(map, frames[i - 1]?.state ?? initialSnapshot(map), frame))
}

test('warehouse sounds follow actual steps, pushes, parked crates, trapped crates and blocked attempts', () => {
  const right = 'move("right")\n'.repeat(4)
  // A push along one wall is still movable. A corner on a target is a delivery.
  assert.deepEqual(footsteps(level, right), ['walk', 'push', 'park', 'blocked'])
  const trapped = { ...level, warehouse: { ...level.warehouse!, targets: [{ x: 4, y: 2 }] } }
  assert.deepEqual(footsteps(trapped, right), ['walk', 'push', 'stuck', 'blocked'])
  assert.deepEqual(footsteps(level, 'move("left")'), ['blocked'])
})

test('pushing across a wrong-color bay plays a push, then a matching bay plays a delivery', () => {
  const map: GridLevel = { ...level, warehouse: {
    boxes: [{ x: 3, y: 1, color: 'red' }, { x: 2, y: 2, color: 'blue' }],
    targets: [{ x: 4, y: 1, color: 'blue' }, { x: 5, y: 1, color: 'red' }],
  } }
  assert.deepEqual(footsteps(map, 'move("right")\n'.repeat(3)), ['walk', 'push', 'park'])
})

test('grid steps distinguish scans, key pickups, first switch activation and blocked moves', () => {
  const map: GridLevel = { ...level, warehouse: undefined, objectives: [{ type: 'exit', x: 5, y: 1 }], devices: [
    { kind: 'key', id: 'k', x: 2, y: 1 }, { kind: 'switch', id: 's', x: 3, y: 1 },
  ] }
  const code = ['scan()', 'wait()', 'move("right")', 'move("right")', 'move("left")', 'move("right")', 'pick()'].join('\n')
  assert.deepEqual(footsteps(map, code), ['scan', undefined, 'pick', 'activate', 'walk', 'walk', 'blocked'])
})
