import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, OrthographicCamera, Scene, type InstancedBufferGeometry } from 'three'
import { createFlightState, stepFlight, type FlightConfig, type FlightShot } from '../src/shared/flight'
import { createFlightVfx } from '../src/web/flightVfx'

const config: FlightConfig = {
  variant: 'plane-fight-arcade', setting: 'orbit', durationSeconds: 60,
  goal: { kind: 'intercept', count: 10 }, waves: [],
}
const idle = { x: 0, y: 0 }

test('both flight routes use swept hull contact for nonlethal hits and missile kills without spending a combat ID', () => {
  for (const variant of [undefined, 'plane-fight-arcade'] as const) {
    const run = createFlightState({ ...config, variant, waves: [
      { at: 0, enemy: 'gunship', formation: 'line', count: 1, lane: 2 },
    ] })
    run.fireAt = 100
    stepFlight(run, idle)
    const enemy = run.enemies[0]
    enemy.originY = 160
    // Cross the hull in a single step. Neither end of the shot's path is inside the target.
    const id = run.nextId++
    run.shots.push({ id, x: enemy.x, y: 220, vx: 0, vy: -3600, radius: 4, owner: 'player' })
    stepFlight(run, idle)
    assert.equal(run.nextId, id + 1)
    assert.equal(enemy.hp, enemy.maxHp - 1)
    assert.equal(run.shots.length, 0)
    const event = run.effects[0]
    assert.equal(event.kind, 'impact')
    assert.equal(event.id, id)
    assert.equal(event.x, enemy.x)
    assert.equal(event.y, enemy.y + enemy.radius)
    assert.equal(event.ny, 1)
    assert.equal(event.missile, false)
    run.shots.push({ id: run.nextId++, x: enemy.x, y: enemy.y + 30, vx: 0, vy: -315,
      kind: 'missile', targetId: enemy.id, damage: enemy.hp, radius: 5, owner: 'player' })
    stepFlight(run, idle)
    assert.equal(run.effects.filter(e => e.kind === 'impact' && e.missile).length, 1)
    assert.equal(run.effects.filter(e => e.kind === 'burst').length, 1)
    assert.equal(run.kills, 1)
    assert.equal(run.pickups.length, 1)
  }
})

test('pilot thrust follows banking without advancing on pause, and a pulse emits once per charge', () => {
  const scene = new Scene()
  const fx = createFlightVfx(scene, new OrthographicCamera(), (point, x, y, lift) => point.set(x, -y, lift ?? 0))
  const run = createFlightState({ ...config, variant: undefined })
  fx.paint(run)
  const exhaust = (scene.getObjectByName('thruster') as Mesh<InstancedBufferGeometry>).geometry
  const sparks = (scene.getObjectByName('spark') as Mesh<InstancedBufferGeometry>).geometry
  assert.equal(exhaust.instanceCount, 0)
  stepFlight(run, { x: 1, y: 0, pulse: true })
  fx.paint(run)
  const count = exhaust.instanceCount
  assert.ok(count > 0)
  const offsets = exhaust.getAttribute('aOffset')
  assert.ok(offsets.getX(0) < run.player.x)
  assert.ok(offsets.getY(0) < -run.player.y)
  assert.ok(offsets.getZ(0) < 0)
  const burst = sparks.instanceCount
  assert.ok(burst > 0)
  fx.paint(run)
  assert.equal(exhaust.instanceCount, count)
  assert.equal(sparks.instanceCount, burst)
  stepFlight(run, { ...idle, pulse: true })
  fx.paint(run)
  assert.equal(sparks.instanceCount, burst)
  for (let i = 0; i < 20; i++) stepFlight(run, idle)
  fx.paint(run)
  assert.equal(sparks.instanceCount, 0)
  assert.ok(exhaust.instanceCount > 0)
  fx.dispose()
  assert.equal(scene.children.length, 0)
})

test('3D salvos isolate trails, reuse spent slots and clear particles on restart', () => {
  const scene = new Scene()
  const camera = new OrthographicCamera()
  camera.position.z = 500
  const fx = createFlightVfx(scene, camera, (point, x, y) => point.set(x, -y, 0))
  const run = createFlightState(config)
  const missile = (x: number): FlightShot => ({
    id: run.nextId++, owner: 'player', kind: 'missile', x, y: 400, vx: 0, vy: -315, radius: 5,
  })
  run.shots.push(missile(110), missile(340))
  run.effects.push({ id: run.nextId++, kind: 'impact', missile: true, age: 0, x: 150, y: 200, nx: 0, ny: 1 })
  const before = structuredClone(run)
  fx.paint(run)
  const trails = scene.children.filter((item): item is Mesh => item instanceof Mesh)
  const sparks = (scene.getObjectByName('spark') as Mesh<InstancedBufferGeometry>).geometry
  assert.equal(trails.length, 2)
  const initial = sparks.instanceCount
  assert.ok(initial > 0)
  fx.paint(run)
  assert.deepEqual(run, before)
  assert.equal(sparks.instanceCount, initial)
  run.shots.shift()
  run.shots.push(missile(430))
  stepFlight(run, idle)
  fx.paint(run)
  assert.equal(scene.children.filter(item => item instanceof Mesh).length, 2)
  assert.ok(trails[0].geometry.boundingSphere!.radius < 15, 'reused trail must not bridge the screen')
  assert.equal(sparks.instanceCount, initial)
  fx.paint(createFlightState(config))
  assert.ok(trails.every(trail => !trail.visible))
  assert.equal(sparks.instanceCount, 0)
  fx.dispose()
  assert.equal(scene.children.length, 0)
})
