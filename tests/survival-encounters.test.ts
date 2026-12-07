import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createSurvivalState, stepSurvival, type RangedDrone, type SurvivalConfig } from '../src/shared/survival'
import { nextRangedDrone } from '../src/shared/survivalEncounters'
import { parseLevel } from '../src/shared/validate'

const harbor: SurvivalConfig = { width: 2400, height: 1800, durationSeconds: 720, requiredTasks: 3, setting: 'harbor', seed: 2 }
const still = { x: 0, y: 0 }

function shootingRange(kind: RangedDrone) {
  const state = createSurvivalState(harbor, 'medium')
  state.nextFire = Infinity
  state.nextSpawn = Infinity
  const enemy = { ...state.enemies[0], kind, x: state.player.x + 190, y: state.player.y, speed: 0, fireAt: 0, attack: 10 }
  state.enemies = [enemy]
  stepSurvival(state, still)
  return state
}

test('three ranged patterns visibly lock their lanes or impact point before firing; all can be sidestepped', () => {
  for (const kind of ['gunner', 'volley', 'bomber'] as const) {
    const stationary = shootingRange(kind)
    assert.equal(stationary.threats.length, kind === 'volley' ? 3 : 1)
    assert.ok(stationary.threats.every(threat => threat.phase === 'warning' && threat.fireTick > stationary.tick))
    const moving = structuredClone(stationary)
    const warning = stationary.threats[0], target = { ...warning.to }
    for (let tick = stationary.tick + 1; tick <= warning.endTick + 1; tick++) {
      stepSurvival(stationary, still)
      stepSurvival(moving, { x: 0, y: 1 })
      if (tick < warning.fireTick) {
        assert.deepEqual(moving.threats[0].to, target)
        assert.equal(stationary.player.hp, stationary.player.maxHp)
      }
    }
    assert.equal(stationary.threats.length, 0)
    assert.ok(stationary.player.hp < stationary.player.maxHp, kind)
    assert.equal(moving.player.hp, moving.player.maxHp, kind)
  }
})

test('interrupting a windup cancels an attack, fired projectiles survive their source and use the same armor as contact', () => {
  const interrupted = shootingRange('gunner')
  interrupted.enemies = []
  stepSurvival(interrupted, still)
  assert.equal(interrupted.threats.length, 0)
  const fired = shootingRange('gunner')
  while (fired.threats[0].phase === 'warning') stepSurvival(fired, still)
  fired.enemies = []
  fired.items.armor = 2
  const damage = fired.threats[0].damage
  while (fired.threats.length) stepSurvival(fired, still)
  assert.equal(fired.player.maxHp - fired.player.hp, damage - 4)
})

test('the reinforcement director keeps old openings and rotates the specialty group on authored waves', () => {
  const state = createSurvivalState(harbor, 'easy')
  state.spawned = 9
  assert.equal(nextRangedDrone(state), undefined)
  state.wave = 2
  assert.equal(nextRangedDrone(state), 'gunner')
  state.config = { ...harbor, encounters: [
    { fromWave: 1, every: 5, units: ['bomber', 'volley'] },
    { fromWave: 4, every: 4, units: ['gunner'] },
  ] }
  assert.equal(nextRangedDrone(state), 'volley')
  state.spawned = 14
  assert.equal(nextRangedDrone(state), 'bomber')
  state.wave = 4
  state.spawned = 15
  assert.equal(nextRangedDrone(state), 'gunner')
  for (const enemy of state.enemies) enemy.kind = 'bomber'
  assert.equal(nextRangedDrone(state), undefined)
})

test('authored encounter stages must start on distinct, reachable waves', () => {
  const level = JSON.parse(readFileSync(new URL('../levels/8404-survival-breakwater-calibration.json', import.meta.url), 'utf8'))
  assert.deepEqual(parseLevel(JSON.stringify(level)).issues, [])
  for (const wave of [1, 14]) {
    level.survival.encounters[1].fromWave = wave
    assert.ok(parseLevel(JSON.stringify(level)).issues.some(issue => issue.code === 'encounter-wave'))
  }
})

test('each introductory formation spawns and fires its own pattern in the playable first wave', () => {
  const maps = [
    ['8404-survival-breakwater-calibration', 'bolt'],
    ['8405-survival-slag-crossing', 'blast'],
    ['8406-survival-meridian-alignment', 'fan'],
  ] as const
  for (const [name, expected] of maps) {
    const { survival } = JSON.parse(readFileSync(new URL('../levels/' + name + '.json', import.meta.url), 'utf8'))
    const state = createSurvivalState(survival, 'easy')
    const fired = new Set<string>()
    while (state.elapsed < 58 && state.status === 'running') {
      stepSurvival(state, still)
      for (const threat of state.threats) if (threat.phase === 'active') fired.add(threat.kind)
    }
    assert.deepEqual(fired, new Set(survival.batteries?.some((post: { wave: number }) => post.wave === 1)
      ? [expected, 'artillery'] : [expected]), name)
  }
})

test('fixed guns survive outside the viewport, telegraph at any range, and can be dodged or destroyed', () => {
  const post = { wave: 1, x: 75, y: 75 }
  const state = createSurvivalState({ ...harbor, batteries: [post] }, 'easy')
  state.enemies = []
  state.nextSpawn = state.nextFire = Infinity
  stepSurvival(state, still)
  const gun = state.enemies[0]
  assert.equal(gun.kind, 'battery')
  assert.ok(Math.hypot(gun.x - state.player.x, gun.y - state.player.y) > 1000)
  const firstLock = gun.fireAt!
  while (state.tick < firstLock) stepSurvival(state, still)
  const warning = state.threats[0]
  assert.equal(warning.kind, 'artillery')
  assert.equal(warning.phase, 'warning')
  assert.deepEqual(warning.to, { x: state.player.x, y: state.player.y })
  const dodge = structuredClone(state), assault = structuredClone(state)
  Object.assign(assault.player, { x: gun.x + 40, y: gun.y })
  assault.enemies[0].hp = 1
  assault.nextFire = 0
  stepSurvival(assault, still)
  assert.equal(assault.enemies.length, 0)
  assert.equal(assault.kills, 1)
  stepSurvival(assault, still)
  assert.ok(assault.tick < warning.fireTick)
  assert.equal(assault.threats.length, 0)
  while (state.tick <= warning.endTick) {
    stepSurvival(state, still)
    stepSurvival(dodge, { x: 0, y: 1 })
    stepSurvival(assault, still)
  }
  assert.equal(gun.x, post.x)
  assert.equal(gun.y, post.y)
  assert.ok(state.player.hp < state.player.maxHp)
  assert.equal(dodge.player.hp, dodge.player.maxHp)
  assert.equal(assault.threats.length, 0)
  assert.equal(assault.player.hp, assault.player.maxHp)
})

test('gun sites activate on their authored wave and must fit in the playable map', () => {
  const level = JSON.parse(readFileSync(new URL('../levels/8407-survival-twin-docks.json', import.meta.url), 'utf8'))
  const state = createSurvivalState(level.survival, 'medium')
  stepSurvival(state, still)
  assert.equal(state.enemies.some(enemy => enemy.kind === 'battery'), false)
  state.tick = 2 * 60 * 20
  stepSurvival(state, still)
  const guns = state.enemies.filter(enemy => enemy.kind === 'battery')
  assert.equal(guns.length, 1)
  assert.equal(guns[0].x, level.survival.batteries[0].x)
  assert.deepEqual(parseLevel(JSON.stringify(level)).issues, [])
  Object.assign(level.survival.batteries[0], { wave: 24, x: level.survival.width })
  const issues = parseLevel(JSON.stringify(level)).issues
  assert.ok(issues.some(issue => issue.code === 'battery-wave'))
  assert.ok(issues.some(issue => issue.code === 'battery-position'))
})
