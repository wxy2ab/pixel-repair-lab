import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Scene, type Mesh, type InstancedBufferGeometry } from 'three'
import { createEnhancedState, stepEnhanced, type EnhancedAction } from '../src/shared/enhancedWarehouse'
import type { WarehouseCell } from '../src/shared/types'
import { enhancedStationFrame } from '../src/web/enhancedStationFrame'
import type { StationFrame } from '../src/web/station3d/types'
import { createWarehouseVfx } from '../src/web/station3d/warehouseVfx'
import { warehouseDocked, warehouseTransition } from '../src/web/warehouseFx'

function room(turn: number, crate: WarehouseCell = { x: turn + 1, y: 0 }): StationFrame {
  return { tiles: ['.....'], gridTurn: turn, items: [], opponents: [], playerPosition: { x: turn, y: 0 },
    warehouse: { boxes: [crate], targets: [{ x: 2, y: 0 }] }, activity: { action: 'move', token: {}, value: 'right' } }
}

function enhanced(design: string, action: EnhancedAction) {
  const board = createEnhancedState(design.replaceAll(' ', ''))
  const step = stepEnhanced(board, action)
  assert.ok(step.ok)
  const before = enhancedStationFrame(board, 'en')
  const next = enhancedStationFrame(step.state, 'en')
  next.activity = { action: 'move', token: {}, warehouseEvents: step.events }
  return { before, next, cues: warehouseTransition(before, next).cues }
}

test('a push only celebrates a matching crate, never a gray blocker or the wrong paint', () => {
  const before = room(0), next = room(1)
  assert.deepEqual(warehouseTransition(before, next).cues.map(c => c.kind), ['push', 'park'])
  const red = room(1, { x: 2, y: 0, color: 'red' })
  red.warehouse!.targets[0].color = 'blue'
  const blocker = room(1, { x: 2, y: 0, type: 'blocker' })
  for (const state of [red, blocker]) {
    assert.deepEqual(warehouseTransition(before, state).cues.map(c => c.kind), ['push'])
    assert.equal(warehouseDocked(state, { x: 2, y: 0 }), false)
  }
  red.warehouse!.targets[0].color = 'red'
  assert.equal(warehouseTransition(before, red).cues[1].kind, 'park')
})

test('blocked actions fire once and replay jumps and undo never emit a delivery', () => {
  const before = room(0), next = room(1)
  const blocked: StationFrame = { ...before, warehouseEffect: { x: 1, y: 0, effect: 'impact', id: 9 } }
  assert.deepEqual(warehouseTransition(before, blocked).cues.map(c => c.kind), ['impact'])
  assert.deepEqual(warehouseTransition(blocked, { ...blocked }).cues, [])
  assert.deepEqual(warehouseTransition(next, { ...next, warehouseArrival: { x: 2, y: 0, id: 42 } }).cues, [])
  for (const change of [warehouseTransition(next, before), warehouseTransition(before, room(3)),
    warehouseTransition(before, { ...next, activity: undefined })]) {
    assert.deepEqual(change, { clear: true, cues: [] })
  }
})

test('enhanced cargo keeps its suit, paired portals light both endpoints without a cross-map skid', () => {
  const direct = enhanced('__@1 __$H .H__', 'R')
  assert.deepEqual(direct.cues.map(c => c.kind), ['push', 'park'])
  assert.deepEqual(warehouseTransition(direct.before, { ...direct.next, enhanced: { ...direct.next.enhanced!, peek: true } }),
    { clear: true, cues: [] })
  assert.deepEqual(enhanced('__@1 __$H .C__ __$C .H__', 'R').cues.map(c => c.kind), ['push'])
  const { cues } = enhanced('##__ ##__ ##__ ##__ ##__ ##__\n##__ __@1 __$H tR__ ____ ##__\n##__ ____ ____ tR__ .H__ ##__\n##__ ##__ ##__ ##__ ##__ ##__', 'R')
  assert.deepEqual(cues.filter(c => c.kind === 'portal').map(c => [c.x, c.y]), [[3, 1], [3, 2]])
  assert.ok(!cues.some(c => c.kind === 'push'))
  assert.ok(cues.some(c => c.kind === 'park' && !c.from && c.x === 4 && c.y === 2))
  assert.deepEqual(enhanced('__@1 ____ __@2 .H$H', 'S').cues, [])
  const blast = enhanced('x0__ __@1 ____ ____ ____\n____ ____ __ob __$X .H$H', 'l')
  assert.deepEqual(blast.cues.filter(c => c.kind === 'impact').map(c => [c.x, c.y]), [[2, 1]])
})

test('skids lead into the delivery burst, a fast second push cancels it and undo clears all draws', t => {
  const scene = new Scene(), fx = createWarehouseVfx(new OrthographicCamera(), 210)
  scene.add(fx.container)
  t.after(() => {
    fx.dispose()
    assert.equal(fx.container.children.length, 0)
    assert.equal(scene.children.length, 0)
  })
  const count = (name: string) => (fx.container.getObjectByName('cargo-' + name) as Mesh<InstancedBufferGeometry>).geometry.instanceCount
  const start = room(0), parked = room(1), away = room(2)
  fx.prepare(start, parked, 0)
  assert.ok(fx.draw(110))
  assert.ok(count('sparks') > 0)
  assert.equal(count('glints'), 0)
  fx.prepare(parked, away, 145)
  fx.draw(240)
  assert.equal(count('glints'), 0)
  fx.prepare(away, parked, 260)
  assert.equal(fx.draw(260), false)
  assert.equal(count('sparks'), 0)
  fx.prepare(start, parked, 310)
  fx.draw(520)
  const glints = count('glints')
  assert.ok(glints > 0)
  fx.prepare(parked, { ...parked }, 520)
  fx.draw(520)
  assert.equal(count('glints'), glints)
  assert.equal(fx.draw(1500), false)
  assert.equal(count('glints'), 0)
})
