import assert from 'node:assert/strict'
import test from 'node:test'
import { firstJumpPad, jumpWindow, maxDistance, maxHoldMs, planJump } from '../src/web/minigames/jumpRules'
import { createLegionRun, stepLegion } from '../src/web/minigames/gate-legion-rules'
import { gardenHint, settleGarden, startGarden, swapFlowers } from '../src/web/minigames/glyph-garden-rules'
import { newSkyRun, SKY_REPAIR_STREAK, SKY_SHIELDS, skyApproach, skyShields, stepSkyRun, type Pickup } from '../src/web/minigames/sky-runner-rules'

test('jump timing bands follow diagonal approaches from either corner of the previous pad', () => {
  const target = { x: 132, y: 0, radius: 25, index: 1 }
  for (const start of [{ x: 32, y: 37 }, { x: -28, y: -30 }]) {
    const zone = jumpWindow(start, target)
    for (let ms = 0; ms <= maxHoldMs; ms++) {
      const distance = maxDistance * ms / maxHoldMs
      const jump = planJump(start, firstJumpPad, target, ms)
      assert.equal(jump.landed === 'next', distance >= zone.near && distance <= zone.far)
      assert.equal(jump.points === 2, distance >= zone.centerNear && distance <= zone.centerFar)
    }
  }
})

test('gate review compares each choice against the same incoming army and stops at defeat', () => {
  const run = createLegionRun()
  run.phase = 'march'
  stepLegion(run, 7)
  run.x = 110
  stepLegion(run, 30)
  assert.equal(run.phase, 'lost')
  assert.deepEqual(run.crossings.map(c => [c.prior, c.op, c.army, c.other, c.alternate]), [
    [12, '−5', 7, '+10', 22], [7, '÷2', 3, '×2', 14], [3, '−8', 0, '+18', 21],
  ])
})

test('a pickup streak repairs a missing shield once per five, never banks a fourth shield and resets on a miss', () => {
  const run = newSkyRun()
  run.phase = 'running'
  run.spawn = Infinity
  function meet(kind: Pickup, miss = false) {
    run.objects.push({ lane: miss ? 0 : 1, z: .879, checked: false, kind })
    stepSkyRun(run, 1 / 60)
  }
  for (let i = 0; i < SKY_REPAIR_STREAK; i++) meet('coin')
  assert.equal(run.repairs, 0)
  meet('barrier')
  assert.equal(run.streak, 0)
  meet('coin')
  meet('boost', true)
  assert.equal(run.streak, 0)
  for (let i = 0; i < SKY_REPAIR_STREAK - 1; i++) meet('coin')
  assert.equal(skyShields(run), SKY_SHIELDS - 1)
  meet('boost')
  assert.equal(skyShields(run), SKY_SHIELDS)
  assert.equal(run.repairs, 1)
  assert.equal(run.hits, 1)
  meet('coin')
  assert.equal(run.longest, SKY_REPAIR_STREAK + 1)
  assert.equal(run.repairs, 1)
})

test('a paused runner sees the closest unpassed row without mixing in an obstacle from a later row', () => {
  const run = newSkyRun()
  run.phase = 'paused'
  run.objects = [
    { checked: true, lane: 1, z: .9, kind: 'boost' },
    { checked: false, lane: 1, z: .3, kind: 'drone' },
    { checked: false, lane: 2, z: .75, kind: 'coin' },
    { checked: false, lane: 0, z: .75, kind: 'barrier' },
  ]
  assert.deepEqual(skyApproach(run), { distance: 16, lanes: ['barrier', null, 'coin'] })
  stepSkyRun(run, 1)
  assert.equal(run.elapsed, 0)
  run.objects.forEach(object => { object.checked = true })
  assert.equal(skyApproach(run), null)
})

test('garden hints choose a playable order over a larger unrelated match and report actual cascades', () => {
  const garden = startGarden(Math.random, 1)
  const hint = gardenHint(garden)
  assert.ok(hint?.fillsOrder)
  const swap = swapFlowers(garden, ...hint.cells)
  assert.equal(swap.ordersFilled, 1)
  assert.equal(swap.matched.length, hint.blooms)
  let cascade = swapFlowers(garden, 16, 17)
  assert.equal(cascade.ordersFilled, 0)
  while (cascade.matched.length) cascade = settleGarden(cascade)
  assert.equal(cascade.turnGain, 1800)
  assert.equal(cascade.longest, 5)
  let next = swapFlowers(cascade, 4, 11)
  while (next.matched.length) next = settleGarden(next)
  assert.equal(next.turnGain, 840)
  assert.equal(next.longest, 5)
})
