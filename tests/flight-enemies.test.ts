import assert from 'node:assert/strict'
import test from 'node:test'
import { createFlightState, isFlightBoss, stepFlight, type FlightConfig, type FlightEnemyKind } from '../src/shared/flight'

const idle = { x: 0, y: 0 }
const base: FlightConfig = { setting: 'orbit', durationSeconds: 105, goal: { kind: 'intercept', count: 30 }, waves: [] }

function shootingRange(kind: FlightEnemyKind) {
  const state = createFlightState({ ...base, waves: [{ at: 0, enemy: kind, lane: 0, count: 1, formation: 'line' }] })
  state.fireAt = Infinity
  stepFlight(state, idle)
  const enemy = state.enemies[0]
  enemy.originY = 112
  enemy.fireAt = state.tick + 1
  stepFlight(state, idle)
  return state
}

test('interceptors strafe across their lane and bombers deploy mines that can be cleared before splitting', () => {
  const interceptor = shootingRange('interceptor')
  const guns = interceptor.shots.filter(shot => shot.sourceKind === 'interceptor')
  assert.equal(guns.length, 2)
  assert.ok(guns.every(shot => shot.vx > 0))
  const entryX = interceptor.enemies[0].x
  for (let i = 0; i < 45; i++) stepFlight(interceptor, idle)
  assert.ok(interceptor.enemies[0].x - entryX > 70)

  const bomber = shootingRange('bomber')
  const original = bomber.shots.find(shot => shot.sourceKind === 'bomber')
  assert.ok(original?.detonateAt)
  const cleared = structuredClone(bomber)
  stepFlight(cleared, { ...idle, pulse: true })
  while (cleared.tick <= original.detonateAt) stepFlight(cleared, idle)
  assert.equal(cleared.shots.filter(shot => shot.sourceKind === 'bomber').length, 0)
  while (bomber.tick < original.detonateAt) stepFlight(bomber, idle)
  const shards = bomber.shots.filter(shot => shot.sourceKind === 'bomber')
  assert.equal(shards.length, 6)
  assert.ok(shards.some(shot => shot.vy < 0) && shards.some(shot => shot.vy > 0))
  assert.ok(shards.every(shot => shot.detonateAt === undefined))
})

test('the two new bosses fire distinct patterns from the positions of their visible cannons', () => {
  assert.deepEqual(['commander', 'warden', 'dreadnought', 'bomber'].map(kind => isFlightBoss(kind as FlightEnemyKind)), [true, true, true, false])
  const warden = shootingRange('warden')
  const ring = warden.shots.filter(shot => shot.sourceKind === 'warden')
  assert.equal(ring.length, 12)
  assert.ok(ring.every(shot => Math.abs(shot.x - shot.vx / 30 - warden.enemies[0].x) < 1e-6))
  const dread = shootingRange('dreadnought')
  const spread = dread.shots.filter(shot => shot.sourceKind === 'dreadnought')
  assert.equal(spread.length, 6)
  assert.ok(spread.every(shot => shot.vy > 0))
  const muzzleXs = spread.map(shot => Math.round(shot.x - shot.vx / 30))
  assert.equal(new Set(muzzleXs).size, 2)
})

test('sector radar gives a stationary pilot a fixed warning and time to exit the barrage', () => {
  const hover = createFlightState({ ...base, airDefense: true })
  const legacy = createFlightState(base)
  for (let i = 0; i < 91; i++) { stepFlight(hover, idle); stepFlight(legacy, idle) }
  assert.equal(legacy.airstrike, undefined)
  const strike = hover.airstrike
  assert.ok(strike && strike.fireTick > hover.tick + 30)
  const moving = structuredClone(hover)
  while (hover.tick < strike.endTick) {
    if (hover.tick < strike.fireTick) assert.equal(hover.player.hp, hover.player.maxHp)
    stepFlight(hover, idle)
    stepFlight(moving, { x: moving.player.x < strike.x + 90 ? 1 : 0, y: 0 })
    if (moving.tick < strike.endTick) assert.deepEqual(moving.airstrike, strike)
  }
  assert.ok(hover.player.hp < hover.player.maxHp)
  assert.equal(moving.player.hp, moving.player.maxHp)
})
