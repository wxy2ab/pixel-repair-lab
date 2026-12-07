import assert from 'node:assert/strict'
import test from 'node:test'
import { campDistance, createLegionRun, gateDistance, gateLegionCourse, legionGarrison, marchSpeed, passLegionGate, steerLegion, stepLegion } from '../src/web/minigames/gate-legion-rules'

function play(gates: ('left' | 'right')[]) {
  const run = createLegionRun()
  run.phase = 'march'
  for (const [i, side] of gates.entries()) {
    steerLegion(run, side === 'left' ? 100 : 260)
    stepLegion(run, (gateDistance(i) + .01 - run.distance) / marchSpeed)
  }
  return run
}
test('Gate Legion uses the template arithmetic, eight lane pairs and the original enemy garrison', () => {
  assert.equal(passLegionGate(7, '÷2'), 3)
  assert.equal(passLegionGate(4, '−8'), 0)
  assert.equal(passLegionGate(800, '×2'), 999)
  assert.deepEqual(gateLegionCourse[1], ['÷2', '×2'])
  assert.equal(legionGarrison, 443)
  const run = play(['left','right','right','left','left','right','right','left'])
  assert.equal(run.gates, 8)
  assert.equal(run.army, 616)
  stepLegion(run, (campDistance - run.distance) / marchSpeed + .01)
  assert.equal(run.phase, 'battle')
  stepLegion(run, 4)
  assert.deepEqual([run.phase, run.army, run.enemies], ['won', 173, 0])
})

test('a bad route can empty the army at a gate or lose at camp, and losers cannot keep collecting gates', () => {
  const wiped = play(['right','left','left'])
  assert.deepEqual([wiped.phase, wiped.gates, wiped.army], ['lost', 3, 0])
  stepLegion(wiped, 60)
  assert.equal(wiped.gates, 3)
  const weak = play(['left','right','right','left','left','right','right','right'])
  stepLegion(weak, 20)
  assert.deepEqual([weak.phase, weak.enteringArmy, weak.army, weak.enemies], ['lost', 154, 0, 289])
  const tie = { ...createLegionRun(), phase: 'battle' as const, enteringArmy: 443 }
  stepLegion(tie, 3)
  assert.equal(tie.phase, 'lost')
})

test('a gate only applies once, center chooses right, steering stays on the road and simulation is independent of frame rate', () => {
  const run = createLegionRun()
  stepLegion(run, 300)
  assert.equal(run.distance, 0)
  steerLegion(run, -100)
  assert.equal(run.x, 62)
  steerLegion(run, 600)
  assert.equal(run.x, 298)
  run.phase = 'march'
  steerLegion(run, 180)
  stepLegion(run, (gateDistance(0) - 1) / marchSpeed)
  assert.equal(run.gates, 0)
  stepLegion(run, 2 / marchSpeed)
  assert.deepEqual([run.gates, run.army], [1, 7])
  const slower = structuredClone(run), quicker = structuredClone(run)
  stepLegion(slower, 6)
  for (let i = 0; i < 360; i++) stepLegion(quicker, 1/60)
  assert.deepEqual([quicker.gates, quicker.army], [slower.gates, slower.army])
  assert.equal(quicker.gates, 2)
  assert.ok(Math.abs(slower.distance - quicker.distance) < 1e-6)
})
