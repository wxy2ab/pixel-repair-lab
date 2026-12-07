import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ARCADE_WING_X, ARCADE_WING_Y, FLIGHT_HULL_RADIUS, FLIGHT_MAX_BOMBS, FLIGHT_STEP_MS,
  createFlightState, stepFlight,
  type FlightConfig, type FlightShot, type FlightState,
} from '../src/shared/flight'

const idle = { x: 0, y: 0 }
const pressBomb = { ...idle, pulse: true }
const arcade: FlightConfig = {
  variant: 'plane-fight-arcade', setting: 'orbit', durationSeconds: 60,
  goal: { kind: 'intercept', count: 20 }, waves: [],
}
const stepSeconds = FLIGHT_STEP_MS / 1000

function dropAtPilot(run: FlightState, kind: 'power' | 'bomb') {
  run.pickups.push({ id: run.nextId++, x: run.player.x, y: run.player.y, kind })
}

function shotOrigin(shot: FlightShot) {
  return { x: shot.x - shot.vx * stepSeconds, y: shot.y - shot.vy * stepSeconds }
}

test('arcade cannons fire from both wings; each power-up adds a wider beam on each side', () => {
  const run = createFlightState(arcade)
  let spread = 0
  for (const level of [1, 2, 3]) {
    if (level > 1) dropAtPilot(run, 'power')
    const nextShot = Math.max(1, run.fireAt)
    while (run.tick < nextShot - 1) stepFlight(run, idle)
    const firstId = run.nextId
    stepFlight(run, idle)
    const shots = run.shots.filter(s => s.id >= firstId)
    assert.equal(shots.length, level * 2)
    for (const side of [-1, 1]) {
      const beams = shots.filter(s => Math.sign(s.vx) === side)
      assert.equal(beams.length, level)
      for (const shot of beams) {
        assert.ok(shot.vy < 0)
        assert.ok(Math.abs(shotOrigin(shot).x - (run.player.x + side * ARCADE_WING_X)) < .00001)
        assert.ok(Math.abs(shotOrigin(shot).y - (run.player.y + ARCADE_WING_Y)) < .00001)
      }
    }
    const widest = Math.max(...shots.map(s => Math.abs(s.vx)))
    assert.ok(widest > spread)
    spread = widest
  }
  const normal = createFlightState({ ...arcade, variant: undefined })
  stepFlight(normal, idle)
  assert.equal(normal.bombs, 0)
  assert.equal(normal.shots.length, 1)
  assert.equal(shotOrigin(normal.shots[0]).x, normal.player.x)
})

test('a bomb clears hostile fire and damages visible enemies across the screen; empty stocks cannot protect the pilot', () => {
  const run = createFlightState({ ...arcade, waves: [
    { at: 0, enemy: 'gunship', formation: 'line', count: 1, lane: 0 },
    { at: 0, enemy: 'commander', formation: 'line', count: 1, lane: 4 },
    { at: 0, enemy: 'scout', formation: 'line', count: 1, lane: 1 },
  ] })
  assert.equal(run.bombs, 2)
  stepFlight(run, idle)
  const [gunship, boss, offscreen] = run.enemies
  gunship.originY = boss.originY = 70
  offscreen.originY = -100
  const incoming = (x: number, y: number) => run.shots.push({
    id: run.nextId++, x, y, vx: 0, vy: 100, radius: 4, owner: 'enemy',
  })
  const friendly = run.shots[0].id
  incoming(8, 20)
  incoming(run.player.x, run.player.y)
  stepFlight(run, pressBomb)
  assert.equal(run.bombs, 1)
  assert.equal(run.player.hp, run.player.maxHp)
  assert.ok(run.shots.some(s => s.id === friendly))
  assert.ok(!run.shots.some(s => s.owner === 'enemy'))
  assert.equal(gunship.hp, 0)
  assert.equal(offscreen.hp, offscreen.maxHp)
  assert.equal(boss.hp, boss.maxHp - 16)
  assert.ok(run.effects.some(e => e.kind === 'bomb'))
  stepFlight(run, pressBomb)
  assert.equal(run.bombs, 0)
  incoming(run.player.x, run.player.y)
  stepFlight(run, pressBomb)
  assert.equal(boss.hp, boss.maxHp - 32)
  assert.equal(run.player.hp, run.player.maxHp - 1)
  assert.equal(run.kills, 1)
  assert.equal(run.effects.filter(e => e.kind === 'bomb').length, 2)
})

test('the seventh downed aircraft drops a bomb which the pilot must recover; stock is capped', () => {
  const run = createFlightState({ ...arcade, waves: [
    { at: 0, enemy: 'scout', formation: 'line', count: 7, lane: 2 },
  ] })
  stepFlight(run, idle)
  for (const enemy of run.enemies) enemy.originY = 80
  stepFlight(run, pressBomb)
  assert.equal(run.kills, 7)
  assert.equal(run.bombs, 1)
  const drops = run.pickups.filter(p => p.kind === 'bomb')
  assert.equal(drops.length, 1)
  run.player.x = drops[0].x
  run.player.y = drops[0].y
  stepFlight(run, idle)
  assert.equal(run.bombs, 2)
  assert.ok(!run.pickups.includes(drops[0]))
  dropAtPilot(run, 'bomb')
  dropAtPilot(run, 'bomb')
  stepFlight(run, idle)
  assert.equal(run.bombs, FLIGHT_MAX_BOMBS)
})

test('the mothership alternates a gapped curtain from the nose and aimed volleys from both wings', () => {
  const run = createFlightState({ ...arcade, waves: [{ at: 0, enemy: 'commander', formation: 'line', count: 1, lane: 2 }] })
  stepFlight(run, idle)
  const boss = run.enemies[0]
  boss.originY = 80
  function nextVolley() {
    boss.fireAt = run.tick + 1
    run.shots = []
    stepFlight(run, idle)
    return run.shots.filter(s => s.owner === 'enemy')
  }
  const curtain = nextVolley()
  assert.equal(curtain.length, 7)
  const crossingX = curtain.map(shot => {
    assert.ok(Math.abs(shotOrigin(shot).x - boss.x) < .00001)
    return shotOrigin(shot).x + 140 * shot.vx / shot.vy
  })
  for (let i = 1; i < crossingX.length; i++) {
    assert.ok(crossingX[i] - crossingX[i - 1] > 2 * (FLIGHT_HULL_RADIUS + curtain[i].radius))
  }
  const pincer = nextVolley()
  assert.equal(pincer.length, 6)
  for (const side of [-1, 1]) {
    const wing = pincer.filter(s => Math.sign(shotOrigin(s).x - boss.x) === side)
    assert.equal(wing.length, 3)
    const aimed = wing.some(s => {
      const origin = shotOrigin(s)
      return Math.abs(origin.x + (run.player.y - origin.y) * s.vx / s.vy - run.player.x) < .00001
    })
    assert.ok(aimed)
  }
})
