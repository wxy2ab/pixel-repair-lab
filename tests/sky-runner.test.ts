import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newSkyRun, skyLane, skyScore, skySpeed, stepSkyRun, type Pickup, type SkyRun } from '../src/web/minigames/sky-runner-rules'

const start = (): SkyRun => ({ ...newSkyRun(), phase: 'running' })
const tick = (r: SkyRun, seconds: number, random = () => .4) => {
  for (let frame = 0; frame < Math.round(seconds * 60); frame++) stepSkyRun(r, 1 / 60, random)
}
function meet(r: SkyRun, kind: Pickup, lane = r.lane) {
  r.objects.push({ lane, z: .879, checked: false, kind })
  stepSkyRun(r, 1 / 60)
}
test('three bounded lanes and an opening five seconds without obstacles', () => {
  const r = start()
  assert.deepEqual([-5, 0, 1.4, 2.99, 4].map(skyLane), [0, 0, 1, 2, 2])
  tick(r, 4.8)
  assert.ok(r.objects.length > 0)
  assert.ok(r.objects.every(o => o.kind === 'coin' || o.kind === 'boost'))
  tick(r, 1)
  const block = r.objects.find(o => o.kind === 'barrier' || o.kind === 'drone')!
  assert.ok(block)
  const reward = r.objects.find(o => o.z === block.z && o.kind === 'coin')!
  assert.notEqual(reward.lane, block.lane)
})
test('pickups resolve once in the occupied lane, boost speed for four seconds, and add ten points per coin', () => {
  const r = start()
  meet(r, 'coin', 0); meet(r, 'coin'); stepSkyRun(r, .02)
  assert.equal(r.coins, 1); assert.equal(skyScore(r), Math.floor(r.distance) + 10)
  const natural = skySpeed(r)
  meet(r, 'boost'); assert.equal(r.boost, 4); assert.ok(skySpeed(r) >= natural + .15)
  tick(r, 4.1)
  assert.equal(r.boost, 0)
})
test('barriers and drones spend a shield, cancel boost and respect collision recovery', () => {
  const r = start(); r.spawn = Infinity
  meet(r, 'boost'); meet(r, 'barrier'); meet(r, 'drone')
  assert.equal(r.hits, 1); assert.equal(r.boost, 0)
  tick(r, 1.2); meet(r, 'drone')
  tick(r, 1.2); meet(r, 'barrier')
  assert.equal(r.hits, 3); assert.equal(r.phase, 'lost')
  const before = structuredClone(r)
  tick(r, 3)
  assert.deepEqual(r, before)
})
test('paused time freezes; skillful steering finishes a 60-second run, then a new run resets', () => {
  const r = start()
  r.phase = 'paused'; tick(r, 15)
  assert.equal(r.elapsed, 0); assert.equal(r.distance, 0)
  r.phase = 'running'
  let seed = 17
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 }
  for (let i = 0; i < 3660 && r.phase === 'running'; i++) {
    const nearestReward = r.objects.filter(o => !o.checked && (o.kind === 'boost' || o.kind === 'coin')).sort((a, b) => b.z - a.z)[0]
    if (nearestReward) r.lane = nearestReward.lane
    stepSkyRun(r, 1 / 60, random)
  }
  assert.equal(r.phase, 'won'); assert.equal(r.elapsed, 60); assert.equal(r.hits, 0)
  assert.ok(r.coins > 20); assert.ok(r.distance > 3000)
  const newRound = newSkyRun()
  assert.deepEqual([newRound.phase, newRound.coins, newRound.hits, newRound.distance, newRound.lane], ['ready', 0, 0, 0, 1])
})
