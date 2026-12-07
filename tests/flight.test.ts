import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import {
  createFlightState, flightReferenceInput, getFlightProgress, runFlightReference, stepFlight,
  FLIGHT_SPEED, FLIGHT_STEP_MS, type FlightConfig,
} from '../src/shared/flight'
import { buyFlightItem, type FlightShopItemId } from '../src/shared/flightShop'
import type { Level } from '../src/shared/types'

const idle = { x: 0, y: 0 }
const clearSky: FlightConfig = { setting: 'coast', durationSeconds: 60, goal: { kind: 'intercept', count: 30 }, waves: [] }

test('flight uses normalized analog input, bounds the pilot and launches simultaneous formations on schedule', () => {
  const config: FlightConfig = { ...clearSky, waves: [
    { at: 0, enemy: 'scout', formation: 'vee', lane: 0, count: 3 },
    { at: 1, enemy: 'striker', formation: 'sweep', lane: 4, count: 2 },
    { at: 1, enemy: 'gunship', formation: 'line', lane: 2, count: 1 },
  ] }
  const run = createFlightState(config), replay = createFlightState(config)
  stepFlight(run, { x: 1, y: -1 })
  assert.ok(Math.abs(Math.hypot(run.player.x - replay.player.x, run.player.y - replay.player.y) - FLIGHT_SPEED * FLIGHT_STEP_MS / 1000) < .00001)
  assert.equal(run.wave, 1)
  assert.equal(run.enemies.length, 3)
  assert.ok(run.enemies[1].y > run.enemies[0].y)
  assert.ok(run.enemies.every(enemy => enemy.x > 0 && enemy.x < 480))
  stepFlight(replay, { x: 1, y: -1 })
  for (let i = 1; i < 30; i++) {
    stepFlight(run, { x: 1, y: -1 })
    stepFlight(replay, { x: 1, y: -1 })
  }
  assert.equal(run.wave, 3)
  assert.deepEqual(run, replay)
  for (let i = 0; i < 80; i++) stepFlight(run, { x: 1, y: -1 })
  assert.deepEqual([run.player.x, run.player.y], [465, 28])
})

test('pulse clears incoming shots before damage and cannot be reused until its full cooldown expires', () => {
  const run = createFlightState(clearSky)
  const incoming = () => run.shots.push({ id: run.nextId++, x: run.player.x, y: run.player.y - 3,
    owner: 'enemy', radius: 5, vx: 0, vy: 190 })
  incoming()
  stepFlight(run, { ...idle, pulse: true })
  assert.equal(run.player.hp, 5)
  assert.equal(run.pulseReadyAt, 241)
  assert.ok(run.effects.some(effect => effect.kind === 'pulse'))
  assert.ok(run.shots.some(shot => shot.owner === 'player'))
  incoming()
  incoming()
  stepFlight(run, { ...idle, pulse: true })
  assert.equal(run.player.hp, 4)
  assert.equal(run.pulseReadyAt, 241)
  while (run.tick < 240) stepFlight(run, idle)
  incoming()
  stepFlight(run, { ...idle, pulse: true })
  assert.equal(run.player.hp, 4)
  assert.equal(run.pulseReadyAt, 481)
})

test('enemy fire modes produce straight, aimed and fan patterns, and a wounded commander fires more often', () => {
  for (const kind of ['scout', 'striker', 'gunship', 'commander'] as const) {
    const run = createFlightState({ ...clearSky, waves: [{ at: 0, enemy: kind, formation: 'line', lane: 0, count: 1 }] })
    stepFlight(run, idle)
    const enemy = run.enemies[0]
    enemy.originY = 70
    enemy.fireAt = 2
    stepFlight(run, idle)
    const volley = run.shots.filter(shot => shot.owner === 'enemy')
    assert.equal(volley.length, { scout: 1, striker: 1, gunship: 3, commander: 5 }[kind])
    if (kind === 'scout') assert.equal(volley[0].vx, 0)
    if (kind === 'striker') assert.ok(volley[0].vx > 0 && volley[0].vy > 0)
    if (kind === 'gunship') assert.ok(volley[0].vx < 0 && volley[2].vx > 0)
    if (kind === 'commander') {
      const reload = enemy.fireAt - run.tick
      enemy.hp = Math.floor(enemy.maxHp / 2)
      enemy.fireAt = run.tick + 1
      run.shots = []
      stepFlight(run, idle)
      assert.equal(run.shots.filter(shot => shot.owner === 'enemy').length, 3)
      assert.ok(enemy.fireAt - run.tick < reload)
    }
  }
})

test('a destroyed aircraft drops a recoverable core; only collecting it meets a salvage goal', () => {
  const run = createFlightState({ ...clearSky, goal: { kind: 'salvage', count: 1 },
    waves: [{ at: 0, enemy: 'scout', formation: 'line', lane: 2, count: 1 }] })
  stepFlight(run, idle)
  const enemy = run.enemies[0]
  enemy.originY = 180
  enemy.hp = 1
  run.shots.push({ id: run.nextId++, x: enemy.x, y: 197, vx: 0, vy: -490, owner: 'player', radius: 4 })
  stepFlight(run, idle)
  assert.equal(run.kills, 1)
  assert.equal(run.cores, 0)
  assert.equal(run.status, 'running')
  assert.equal(run.pickups[0].kind, 'core')
  run.player.y = run.pickups[0].y
  stepFlight(run, idle)
  assert.equal(getFlightProgress(run), 1)
  assert.equal(run.status, 'won')
  const victory = structuredClone(run)
  stepFlight(run, { x: 1, y: -1, pulse: true })
  assert.deepEqual(run, victory)
})

test('repairs and weapon pickups have caps; completion on the deadline counts and a missed goal times out', () => {
  const config: FlightConfig = { ...clearSky, durationSeconds: 1, goal: { kind: 'salvage', count: 1 } }
  const run = createFlightState(config), late = createFlightState(config)
  run.player.hp = 3
  for (const kind of ['repair', 'power', 'power', 'power'] as const) run.pickups.push({ id: run.nextId++, ...run.player, kind })
  stepFlight(run, idle)
  assert.deepEqual([run.player.hp, run.player.weapon], [4, 3])
  while (run.tick < 29) stepFlight(run, idle)
  run.pickups.push({ id: run.nextId++, ...run.player, kind: 'core' })
  stepFlight(run, idle)
  for (let i = 0; i < 30; i++) stepFlight(late, idle)
  assert.equal(run.status, 'won')
  assert.equal(late.reason, 'time')
})

test('a completed objective still needs a surviving pilot at extraction', () => {
  const config: FlightConfig = { ...clearSky, durationSeconds: 3, goal: { kind: 'intercept', count: 1, holdUntil: 3 } }
  const run = createFlightState(config)
  run.kills = 1
  for (let i = 0; i < 89; i++) stepFlight(run, idle)
  assert.equal(run.status, 'running')
  const destroyed = structuredClone(run)
  destroyed.player.hp = 0
  stepFlight(destroyed, idle)
  assert.equal(destroyed.reason, 'hull')
  stepFlight(run, idle)
  assert.equal(run.status, 'won')
  assert.equal(run.elapsed, 3)
})

const longSorties = {
  flight: ['flight-fogbank-manifest', 'flight-skyhook-convoy', 'flight-meridian-lattice', 'flight-dawn-armada'],
  'plane-fight-arcade': ['plane-fight-prism-breakwater', 'plane-fight-comet-tail-recovery', 'plane-fight-crown-relay', 'plane-fight-meridian-eclipse'],
}
const levelsDirectory = new URL('../levels/', import.meta.url)
const flightLevels = readdirSync(levelsDirectory).filter(file => file.endsWith('.json')).flatMap(file => {
  const level = JSON.parse(readFileSync(new URL(file, levelsDirectory), 'utf8')) as Level
  return level.kind === 'flight' ? [level] : []
})

test('both campaigns publish all four of their long sorties', () => {
  for (const [route, required] of Object.entries(longSorties)) {
    const published = flightLevels.filter(level => (level.flight.variant ?? 'flight') === route)
    assert.equal(new Set(published.map(level => level.id)).size, published.length)
    for (const id of required) assert.ok(published.some(level => level.id === id), id)
  }
})

for (const { flight, id } of flightLevels) {
  test(`public flight controls can finish ${id} with a surviving pilot`, () => {
    const run = createFlightState(flight)
    let lastEnemyAt = -1
    while (run.status === 'running') {
      stepFlight(run, flightReferenceInput(run))
      if (run.enemies.length || run.shots.some(shot => shot.owner === 'enemy')) lastEnemyAt = run.elapsed
    }
    assert.equal(run.status, 'won')
    assert.ok(run.player.hp > 0)
    assert.ok(getFlightProgress(run) >= flight.goal.count)
    assert.ok(run.elapsed >= (flight.goal.holdUntil ?? 0) && run.elapsed <= flight.durationSeconds)
    if (longSorties[flight.variant ?? 'flight'].includes(id)) {
      assert.ok(run.elapsed >= 240 && run.elapsed <= 600, `actual flight took ${run.elapsed}s`)
      const lastSector = flight.waves.findLastIndex(wave => Boolean(wave.phase))
      assert.ok(lastSector > 0 && run.wave > lastSector, 'pilot reached the final sector')
      assert.ok(lastEnemyAt >= flight.waves[lastSector].at, 'pilot faced live opposition in the final sector')
    }
    if (flight.variant === 'plane-fight-arcade') assert.deepEqual(runFlightReference(flight), run)
  })
}

test('boss sorties require flying even with periodic screen clears and automatic shopping', () => {
  const priorities: FlightShopItemId[][] = [
    ['shield', 'wingman', 'missiles', 'bomb'],
    ['missiles', 'wingman', 'shield', 'bomb'],
  ]
  const stages = flightLevels.filter(({ flight, difficulty }) =>
    flight.goal.kind === 'commander' && (difficulty === 'advanced' || difficulty === 'expert'))
  assert.ok(stages.length > 0)
  for (const { id, flight } of stages) {
    for (const items of priorities) {
      const run = createFlightState(flight)
      while (run.status === 'running') {
        if (run.tick % 15 === 0) {
          if (run.player.hp <= 3) buyFlightItem(run, 'repair')
          for (const item of items) buyFlightItem(run, item)
        }
        stepFlight(run, { ...idle, pulse: run.tick % 210 === 0 })
      }
      assert.equal(run.status, 'lost', id)
    }
  }
})
