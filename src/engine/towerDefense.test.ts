import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { validateLevel } from '../shared/validate'
import type { Level } from '../shared/types'
import { ProgramError } from './python'
import {
  compileTowerPolicy, createTowerState, runTowerProgram, stepTowerDefense, towerActionIssue,
  TOWER_RULES, towerEnemyPosition, towerObservation, towerWavesCleared, type TowerDefenseConfig, type TowerDefenseLevel, type TowerKind,
} from './towerDefense'

const lane: TowerDefenseConfig = {
  width: 7, height: 3, path: Array.from({ length: 7 }, (_, x) => ({ x, y: 1 })),
  pads: [{ id: 'A', x: 1, y: 0 }, { id: 'B', x: 3, y: 0 }], core: 1, credits: 7,
  waves: [{ start: 1, interval: 2, count: 1, hp: 5, speed: 1, bounty: 2 }],
}

test('defense resolves orders, spawns, shots, income and motion in a repeatable order', () => {
  const start = createTowerState(lane)
  const first = stepTowerDefense(lane, start, 'pulse:A')
  assert.equal(start.turn, 0)
  assert.deepEqual(start.towers, [])
  assert.deepEqual(first.shots, [{ kind: 'pulse', pad: 'A', target: 1, at: { x: 0, y: 1 } }])
  assert.equal(first.enemies[0].progress, 1)
  assert.equal(first.enemies[0].hp, 3)
  assert.equal(first.credits, 3)
  assert.equal(towerWavesCleared(lane, first), 0)
  const saved = structuredClone(first)
  const win = stepTowerDefense(lane, first, 'upgrade:A')
  assert.deepEqual(first, saved)
  assert.deepEqual(win, stepTowerDefense(lane, saved, 'upgrade:A'))
  assert.equal(win.status, 'won')
  assert.equal(win.health, 1)
  assert.equal(win.credits, 2)
  assert.equal(win.kills, 1)
  assert.equal(towerWavesCleared(lane, win), 1)
  assert.equal(stepTowerDefense(lane, win, 'wait'), win)
})

test('ice slows movement on the firing turn, cools down, then retargets the leading enemy', () => {
  const config = { ...lane, waves: [{ ...lane.waves[0], hp: 8, speed: 0.75, count: 3, interval: 1 }] }
  const first = stepTowerDefense(config, createTowerState(config), 'frost:A')
  assert.equal(first.enemies[0].progress, 0.375)
  assert.equal(first.enemies[0].slow, 2)
  const second = stepTowerDefense(config, first, 'wait')
  assert.deepEqual(second.shots, [])
  assert.deepEqual(second.enemies.map(enemy => enemy.progress), [0.75, 0.75])
  const third = stepTowerDefense(config, second, 'wait')
  assert.equal(third.shots[0].target, 1)
  const fourth = stepTowerDefense(config, third, 'wait')
  const fifth = stepTowerDefense(config, fourth, 'wait')
  assert.equal(fifth.shots[0].target, 2)
  assert.equal(fifth.enemies[0].slow, 0)
})

test('rejected orders leave credits and towers intact while the live turn proceeds', () => {
  const config = { ...lane, waves: [{ ...lane.waves[0], start: 10 }] }
  const start = createTowerState(config)
  assert.equal(towerActionIssue(config, start, 'upgrade:A'), 'empty')
  assert.equal(towerActionIssue(config, start, 'pulse:Z'), 'pad')
  assert.equal(towerActionIssue(config, start, 'dance'), 'action')
  const built = stepTowerDefense(config, start, 'pulse:A')
  assert.equal(towerActionIssue(config, built, 'pulse:A'), 'occupied')
  const rejected = stepTowerDefense(config, built, 'pulse:B')
  assert.equal(rejected.rejected, 'credits')
  assert.equal(rejected.turn, 2)
  assert.deepEqual(rejected.towers, built.towers)
  assert.equal(rejected.credits, built.credits)
  const upgraded = stepTowerDefense(config, rejected, 'upgrade:A')
  assert.equal(upgraded.rejected, undefined)
  const max = stepTowerDefense(config, { ...upgraded, credits: 3 }, 'upgrade:A')
  assert.equal(towerActionIssue(config, max, 'upgrade:A'), 'max')
})

test('overlapping waves each spawn on schedule and the fatal leak never counts as a cleared wave', () => {
  const config = { ...lane, waves: [
    { ...lane.waves[0], count: 2, interval: 2 },
    { ...lane.waves[0], start: 3, count: 1, speed: 2 },
  ] }
  let state = createTowerState(config)
  for (let i = 0; i < 3; i++) state = stepTowerDefense(config, state, 'wait')
  assert.deepEqual(state.enemies.map(enemy => enemy.wave), [1, 1, 2])
  assert.equal(state.wave, 2)
  while (state.status === 'playing') state = stepTowerDefense(config, state, 'wait')
  assert.equal(state.status, 'lost')
  assert.equal(state.turn, 5)
  assert.equal(state.failedWave, 2)
  assert.equal(towerWavesCleared(config, state), 0)
  assert.equal(state.escaped, 1)
})

test('Python receives a snapshot and returns actions through the restricted interpreter', () => {
  const config = { ...lane, path: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }] }
  const state = stepTowerDefense(config, createTowerState(config), 'frost:A')
  const observation = towerObservation(config, state)
  assert.deepEqual(observation.pads, { A: 1, B: 0 })
  assert.deepEqual(observation.towers, { A: 'frost', B: '' })
  assert.equal(observation.remaining, 0)
  assert.equal(observation.enemies[0].x, 0.5)
  assert.deepEqual(towerEnemyPosition(config, 1.75), { x: 1, y: 1.75 })
  const bad = compileTowerPolicy('def decide(state):\n    return 123')
  assert.throws(() => bad(config, state), (err: unknown) =>
    err instanceof ProgramError && err.issue.code === 'wrongAnswer' && err.issue.line === 2)
  const loop = compileTowerPolicy('def decide(state):\n    while True:\n        x = 2\n    return "wait"')
  assert.throws(() => loop(config, state), ProgramError)
})

function formation(kind: TowerKind, level: number, enemies: { progress: number; hp: number }[]) {
  const config: TowerDefenseConfig = {
    ...lane, width: 11, path: Array.from({ length: 11 }, (_, x) => ({ x, y: 1 })),
    allowedTowers: [kind], waves: [{ ...lane.waves[0], start: 40 }],
  }
  const state = createTowerState(config)
  state.towers.push({ kind, level, pad: 'A', cooldown: 0 })
  state.enemies = enemies.map(({ progress, hp }, i) => ({
    progress, hp, maxHp: hp, id: i + 1, wave: 1, speed: .5, bounty: 2, slow: 0,
  }))
  return { config, next: stepTowerDefense(config, state, 'wait') }
}

test('a shockwave hits the area around impact, including robots beyond direct tower range', () => {
  const { next } = formation('burst', 1, [{ progress: 3, hp: 3 }, { progress: 4.5, hp: 3 }, { progress: 4.75, hp: 3 }])
  assert.deepEqual(next.shots.map(shot => [shot.target, shot.from]), [[1, undefined], [2, { x: 3, y: 1 }]])
  assert.deepEqual(next.enemies.map(enemy => enemy.id), [3])
  assert.equal(next.kills, 2)
  assert.equal(next.credits, lane.credits + 4)
})

test('arc jumps from the last robot and upgraded towers hit more distinct robots', () => {
  const enemies = [3, 4.5, 6.5, 8, 8.25].map(progress => ({ progress, hp: 10 }))
  for (const level of [1, 2, 3]) {
    const { next } = formation('arc', level, enemies)
    assert.equal(next.shots.length, level + 1)
    next.shots.forEach((shot, index) => {
      assert.equal(shot.target, index + 1)
      assert.deepEqual(shot.from, index ? next.shots[index - 1].at : undefined)
      assert.equal(next.enemies[index].hp, 10 - (level + 1))
    })
  }
  const separated = formation('arc', 3, [{ progress: 3, hp: 2 }, { progress: 5.25, hp: 2 }])
  assert.equal(separated.next.shots.length, 1)
})

test('prism prioritizes current health in its longer range, breaks ties by progress, and recharges', () => {
  const { config, next } = formation('prism', 1, [
    { progress: 2, hp: 9 }, { progress: 4, hp: 9 }, { progress: 5, hp: 4 }, { progress: 6, hp: 20 },
  ])
  assert.deepEqual(next.shots.map(shot => shot.target), [2])
  assert.equal(next.enemies[1].hp, 4)
  const second = stepTowerDefense(config, next, 'wait')
  const third = stepTowerDefense(config, second, 'wait')
  assert.deepEqual(second.shots, [])
  assert.deepEqual(third.shots, [])
  assert.equal(stepTowerDefense(config, third, 'wait').shots[0].target, 1)
})

test('Python and manual building enforce the same configured inventory; legacy maps keep their original pair', () => {
  const start = createTowerState(lane)
  assert.deepEqual(towerObservation(lane, start).available_towers, ['pulse', 'frost'])
  const source = 'def decide(state):\n    return "prism:A"'
  assert.equal(runTowerProgram(lane, source).rejected, 'unavailable')
  for (const kind of ['prism', 'burst', 'arc'] as const) {
    const config = { ...lane, waves: [{ ...lane.waves[0], start: 2 }], allowedTowers: [kind] }
    const decide = compileTowerPolicy('def decide(state):\n    return state["available_towers"][0] + ":A"')
    const order = decide(config, start)
    const built = stepTowerDefense(config, start, order)
    assert.equal(order, kind + ':A')
    assert.equal(built.towers[0].kind, kind)
    assert.equal(built.credits, lane.credits - (kind === 'prism' ? 6 : 5))
    assert.equal(towerActionIssue(config, start, 'pulse:B'), 'unavailable')
    assert.equal(towerActionIssue(config, { ...start, credits: 0 }, order), 'credits')
  }
})

const directory = new URL('../../levels/', import.meta.url)
const levels = readdirSync(directory).filter(name => name.endsWith('.json'))
  .map(name => JSON.parse(readFileSync(new URL(name, directory), 'utf8')) as Level)
  .filter((level): level is TowerDefenseLevel => level.kind === 'tower-defense')

test('all published defenses pass validation and their Python orders win identically under manual replay', () => {
  assert.ok(levels.length > 60)
  const deployed = new Set<TowerKind>()
  for (const level of levels) {
    assert.deepEqual(validateLevel(level).issues, [])
    const config = level.defense
    const decide = compileTowerPolicy(level.solutionCode)
    let state = createTowerState(config)
    const orders: string[] = []
    while (state.status === 'playing') {
      const action = decide(config, state)
      assert.equal(towerActionIssue(config, state, action), undefined, level.id + ' ' + action)
      orders.push(action)
      state = stepTowerDefense(config, state, action)
    }
    assert.equal(state.status, 'won', level.id)
    for (const tower of state.towers) deployed.add(tower.kind)
    assert.equal(towerWavesCleared(config, state), config.waves.length)
    assert.deepEqual(orders.reduce((last, action) => stepTowerDefense(config, last, action), createTowerState(config)), state)
    assert.equal(runTowerProgram(config, 'def decide(state):\n    return "wait"').status, 'lost')
  }
  assert.deepEqual([...deployed].sort(), Object.keys(TOWER_RULES).sort())
})

test('level validation flags disconnected roads, duplicate or off-board sites and out-of-order waves', () => {
  const bad = structuredClone(levels[0])
  bad.defense.path[2] = { x: 7, y: 0 }
  bad.defense.pads[1] = { ...bad.defense.path[0], id: bad.defense.pads[0].id }
  bad.defense.pads[2].y = bad.defense.height
  bad.defense.waves[1].start = bad.defense.waves[0].start
  const codes = validateLevel(bad).issues.map(issue => issue.code)
  for (const code of ['tower-path', 'tower-overlap', 'tower-pad', 'tower-bounds', 'tower-wave']) assert.ok(codes.includes(code), code)
})

test('declared tower inventories contain at least one distinct, known tower', () => {
  for (const allowedTowers of [[], ['pulse', 'pulse'], ['unknown']]) {
    const level = { ...levels[0], defense: { ...levels[0].defense, allowedTowers } }
    assert.ok(validateLevel(level).issues.length > 0)
  }
})
