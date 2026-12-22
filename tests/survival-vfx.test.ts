import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, OrthographicCamera, Scene, type InstancedBufferGeometry } from 'three'
import { createSurvivalState, lockSurvivalCoins, stepSurvival, SURVIVAL_EFFECT_TICKS, type SurvivalConfig } from '../src/shared/survival'
import { takeSurvivalHit } from '../src/shared/survivalEncounters'
import { createSurvivalVfx } from '../src/web/survivalVfx'

const field: SurvivalConfig = { width: 2400, height: 1800, durationSeconds: 720, requiredTasks: 3, setting: 'foundry', seed: 8405 }
const idle = { x: 0, y: 0 }
const visible = () => true

function setup() {
  const scene = new Scene()
  const fx = createSurvivalVfx(scene, new OrthographicCamera())
  const batch = (name: string) => (scene.getObjectByName(name) as Mesh<InstancedBufferGeometry>).geometry
  const run = createSurvivalState(field, 'easy')
  run.nextSpawn = Infinity
  fx.paint(run, false, visible)
  return { run, scene, fx, batch }
}

test('a piercing volley resolves at the hit and kill positions without spending combat IDs', () => {
  const { run, fx, batch, scene } = setup()
  const { x, y } = run.player
  const bot = { ...run.enemies[0], kind: 'scout' as const, y, speed: 0, armor: 0, radius: 13, maxHp: 50 }
  run.enemies = [{ ...bot, id: 1, x: x + 115, hp: 50 }, { ...bot, id: 2, x: x + 155, hp: 1 }]
  run.equipped = ['pulse', 'rail']
  run.weapons.rail.level = 1
  const id = run.nextId, random = run.random
  stepSurvival(run, idle)
  assert.equal(run.nextId, id + 2 + 2) // two shots, two drops
  assert.equal(run.random, random)
  assert.equal(run.kills, 1)
  assert.deepEqual(run.effects.map(e => [e.kind, e.x, e.y]), [['hit', x + 115, y], ['burst', x + 155, y]])
  assert.ok(run.shots[1].to.x > x + 155)
  stepSurvival(run, idle) // both ticks reached the screen together
  const snapshot = structuredClone(run)
  fx.paint(run, false, visible)
  const fire = batch('fire'), sparks = batch('spark')
  assert.ok(fire.instanceCount && sparks.instanceCount && batch('muzzle').instanceCount)
  const position = fire.getAttribute('aOffset')
  assert.ok(Math.abs(position.getX(0) - x - 155) < 30 && Math.abs(position.getZ(0) - y) < 30)
  const previous = [fire.instanceCount, sparks.instanceCount, position.getX(0)]
  fx.paint(run, false, visible)
  assert.deepEqual([fire.instanceCount, sparks.instanceCount, position.getX(0)], previous)
  assert.deepEqual(run, snapshot)
  for (let i = 0; i < SURVIVAL_EFFECT_TICKS; i++) stepSurvival(run, idle)
  fx.paint(run, false, visible)
  assert.equal(run.effects.length + fire.instanceCount + sparks.instanceCount, 0)
  fx.dispose()
  assert.equal(scene.children.length, 0)
})

test('a lethal mortar emits a single explosion, and a canceled artillery warning never detonates', () => {
  const { run, fx, batch } = setup()
  const { x, y } = run.player
  run.equipped = ['mortar']
  run.weapons.mortar.level = 1
  run.enemies = [{ ...run.enemies[0], x: x + 180, y, hp: 1, speed: 0 }]
  stepSurvival(run, idle)
  fx.paint(run, false, visible)
  assert.equal(batch('shock').instanceCount, 1)
  for (const interrupt of [true, false]) {
    const patrol = createSurvivalState({ ...field, batteries: [{ wave: 1, x: 80, y: 80 }] }, 'easy')
    patrol.enemies = []
    patrol.nextSpawn = Infinity
    while (patrol.tick < 86) stepSurvival(patrol, idle)
    const target = patrol.threats[0]
    assert.equal(target.phase, 'warning')
    fx.paint(patrol, false, visible)
    assert.equal(batch('fire').instanceCount, 0)
    if (interrupt) patrol.enemies = []
    while (patrol.tick <= target.fireTick) stepSurvival(patrol, { x: 1, y: 0 })
    fx.paint(patrol, false, visible)
    const fire = batch('fire')
    assert.equal(fire.instanceCount > 0, !interrupt)
    if (!interrupt) assert.ok(Math.abs(fire.getAttribute('aOffset').getX(0) - target.to.x) < 42)
  }
  fx.dispose()
})

test('magnet pickups are grouped even with a locked wallet and blocked damage stays distinct', () => {
  const { run, fx, batch } = setup()
  run.enemies = []
  lockSurvivalCoins(run)
  run.drops = Array.from({ length: 100 }, (_, id) => ({ id, kind: id % 2 ? 'part' : 'coin', x: run.player.x, y: run.player.y, value: 1 }))
  stepSurvival(run, idle)
  assert.equal(run.parts, 50)
  assert.deepEqual(run.effects, [{ kind: 'loot', x: run.player.x, y: run.player.y, tick: 1, parts: true, coins: true }])
  run.buffs.barrier = 20
  run.shield = 9
  takeSurvivalHit(run, 9)
  assert.equal(run.shield, 0)
  assert.ok(run.effects.some(e => e.kind === 'hurt' && e.blocked))
  fx.paint(run, false, visible)
  assert.ok(batch('pickup').instanceCount > 0 && batch('shock').instanceCount > 0)
  fx.paint(run, true, visible)
  fx.paint(run, false, visible)
  assert.equal(batch('pickup').instanceCount + batch('shock').instanceCount, 0)
  fx.dispose()
})

test('a full wave shares bounded batches, culls distant bursts and clears on restart', () => {
  const { run, fx, batch, scene } = setup()
  run.enemies = []
  stepSurvival(run, idle)
  run.effects.push({ tick: 1, kind: 'burst', radius: 29, x: 500, y: 200 })
  fx.paint(run, false, point => point.x < 400)
  assert.equal(batch('fire').instanceCount, 0)
  stepSurvival(run, idle)
  for (let i = 0; i < 78; i++) run.effects.push({ tick: 2, kind: 'burst', radius: 13, x: 80 + i * 4, y: 200 })
  fx.paint(run, false, visible)
  assert.equal(scene.children[0].children.length, 5)
  for (const key of ['fire', 'spark', 'shock']) {
    const geometry = batch(key)
    assert.equal(geometry.instanceCount, geometry.getAttribute('aOffset').count)
  }
  fx.paint(createSurvivalState(field, 'hard'), false, visible)
  assert.equal(batch('fire').instanceCount + batch('spark').instanceCount + batch('shock').instanceCount, 0)
  fx.dispose()
})
