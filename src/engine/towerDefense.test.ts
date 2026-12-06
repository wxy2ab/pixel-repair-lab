import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { validateLevel } from '../shared/validate'
import type { Level } from '../shared/types'
import { ProgramError } from './python'
import {
  compileTowerPolicy, createTowerState, runTowerProgram, stepTowerDefense, towerActionIssue,
  TOWER_RULES, towerDefenseIssues, towerEnemyPosition, towerObservation, towerWavesCleared,
  type TowerBranch, type TowerDefenseConfig, type TowerDefenseLevel, type TowerEnemyKind, type TowerKind,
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
  assert.deepEqual(first.shots, [{ kind: 'pulse', pad: 'A', target: 1, at: { x: 0, y: 1 }, damage: 2 }])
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

test('a locked energy balance survives building, selling, upgrading and a bounty on the winning turn', () => {
  const start = { ...createTowerState(lane), credits: 99, creditsLocked: true }
  const built = stepTowerDefense(lane, start, 'pulse:A')
  assert.equal(built.towers.length, 1)
  assert.equal(towerObservation(lane, built).credits, 99)
  const sold = stepTowerDefense(lane, built, 'sell:A')
  assert.deepEqual(sold.towers, [])
  assert.equal(towerObservation(lane, sold).credits, 99)
  const won = stepTowerDefense(lane, built, 'upgrade:A')
  assert.equal(won.towers[0].level, 2)
  assert.equal(won.kills, 1)
  assert.equal(won.status, 'won')
  assert.equal(towerObservation(lane, won).credits, 99)
})

test('selling refunds all construction and upgrade costs and frees only the selected pad before it can fire', () => {
  const config: TowerDefenseConfig = {
    ...lane, credits: 15, allowedTowers: ['frost', 'prism'], waves: [{ ...lane.waves[0], start: 5 }],
  }
  const built = ['frost:B', 'prism:A', 'upgrade:A', 'upgrade:A']
    .reduce((state, action) => stepTowerDefense(config, state, action), createTowerState(config))
  assert.equal(built.credits, 0)
  assert.equal(towerObservation(config, built).pads.A, 3)
  const sold = stepTowerDefense(config, built, 'sell:A')
  assert.equal(sold.turn, 5)
  assert.equal(sold.rejected, undefined)
  assert.equal(sold.credits, 12)
  assert.deepEqual(sold.towers, [built.towers[0]])
  assert.deepEqual(sold.shots, [])
  assert.equal(sold.enemies[0].hp, config.waves[0].hp)
  assert.equal(towerObservation(config, built).pads.A, 3)
  assert.equal(towerActionIssue(config, sold, 'sell:Z'), 'pad')
  const duplicate = stepTowerDefense(config, sold, 'sell:A')
  assert.equal(duplicate.rejected, 'empty')
  assert.equal(duplicate.credits, sold.credits)
  const rebuilt = stepTowerDefense(config, duplicate, 'frost:A')
  assert.equal(rebuilt.rejected, undefined)
  assert.deepEqual(towerObservation(config, rebuilt).pads, { A: 1, B: 1 })
  assert.deepEqual(towerObservation(config, rebuilt).towers, { A: 'frost', B: 'frost' })
})

test('a Python policy can sell an unupgraded tower and spend its refund on the same pad', () => {
  const config = { ...lane, credits: 4, waves: [{ ...lane.waves[0], start: 3, hp: 2 }] }
  const source = [
    'def decide(state):',
    '    if state["turn"] == 0:',
    '        return "frost:A"',
    '    if state["towers"]["A"] == "frost":',
    '        return "sell:A"',
    '    if state["pads"]["A"] == 0 and state["credits"] == 4:',
    '        return "pulse:A"',
    '    return "wait"',
  ].join('\n')
  const result = runTowerProgram(config, source)
  assert.equal(result.status, 'won')
  assert.equal(result.turn, 3)
  assert.equal(result.credits, config.waves[0].bounty)
  assert.equal(result.towers[0].kind, 'pulse')
  assert.equal(stepTowerDefense(config, result, 'sell:A'), result)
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
  const third = stepTowerDefense(config, { ...upgraded, credits: 6 }, 'upgrade:A')
  const max = stepTowerDefense(config, third, 'upgrade:A')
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

function formation(kind: TowerKind, level: number, enemies: { progress: number; hp: number; kind?: TowerEnemyKind }[],
  branch?: TowerBranch, branchLevel = 0) {
  const config: TowerDefenseConfig = {
    ...lane, width: 11, path: Array.from({ length: 11 }, (_, x) => ({ x, y: 1 })),
    allowedTowers: [kind], waves: [{ ...lane.waves[0], start: 40 }],
  }
  const state = createTowerState(config)
  state.towers.push({ kind, level, pad: 'A', cooldown: 0, branch, branchLevel })
  state.enemies = enemies.map(({ progress, hp, kind }, i) => ({
    progress, hp, kind, maxHp: hp, id: i + 1, wave: 1, speed: .5, bounty: 2, slow: 0,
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

test('waves cycle entrants independently through intersecting routes with their own exits', () => {
  const config: TowerDefenseConfig = {
    ...lane, height: 4, core: 3, pads: [{ id: 'A', x: 0, y: 0 }],
    routes: [[{ x: 3, y: 2 }, { x: 3, y: 1 }, { x: 3, y: 0 }]],
    waves: [{ start: 1, count: 4, interval: 1, hp: 4, speed: 1, bounty: 1,
      routes: [1, 0], enemies: ['warded', 'flier', 'armored'] }],
  }
  assert.deepEqual(towerDefenseIssues(config), [])
  let state = stepTowerDefense(config, createTowerState(config), 'wait')
  const first = towerObservation(config, state).enemies[0]
  assert.deepEqual([first.route, first.x, first.y, first.kind, first.magic_resistance], [1, 3, 1, 'warded', 60])
  state = stepTowerDefense(config, state, 'wait')
  assert.equal(state.escaped, 1)
  assert.equal(towerObservation(config, state).enemies[0].flying, true)
  state = stepTowerDefense(config, state, 'wait')
  assert.deepEqual(state.enemies.map(e => [e.kind, e.route]), [['flier', 0], ['armored', 1]])
  const broken = { ...config, waves: [{ ...config.waves[0], routes: [2] }] }
  assert.equal(towerDefenseIssues(broken)[0].code, 'tower-route')
})

test('damage channels and air targeting affect both primary and secondary hits', () => {
  function damage(kind: TowerKind, enemy: TowerEnemyKind) {
    return formation(kind, 2, [{ progress: 1, hp: 20, kind: enemy }]).next.shots[0]?.damage
  }
  assert.equal(damage('cannon', 'armored'), 2)
  assert.equal(damage('cannon', 'warded'), 7)
  assert.equal(damage('rune', 'armored'), 4)
  assert.equal(damage('rune', 'warded'), 1)
  assert.equal(damage('flak', 'flier'), 5)
  assert.equal(damage('flak', 'scout'), undefined)
  assert.equal(damage('cannon', 'flier'), undefined)
  const mixed = [{ progress: 1, hp: 20 }, { progress: 1, hp: 20, kind: 'flier' as const }]
  assert.deepEqual(formation('burst', 1, mixed).next.shots.map(s => s.target), [1])
  assert.deepEqual(formation('arc', 1, mixed).next.shots.map(s => s.airborne ?? false), [false, true])
})

test('four basic levels unlock one three-rank branch, and sale returns its entire investment', () => {
  const config: TowerDefenseConfig = { ...lane, credits: 25, waves: [{ ...lane.waves[0], start: 30 }] }
  let state = stepTowerDefense(config, createTowerState(config), 'pulse:A')
  assert.equal(towerActionIssue(config, state, 'pierce:A'), 'base')
  for (let turn = 0; turn < 3; turn++) state = stepTowerDefense(config, state, 'upgrade:A')
  const choose = compileTowerPolicy('def decide(state):\n    if state["branch_levels"]["A"] == 0:\n        return "pierce:A"\n    return state["branches"]["A"] + ":A"')
  for (let rank = 1; rank <= 3; rank++) {
    state = stepTowerDefense(config, state, choose(config, state))
    assert.equal(state.towers[0].branchLevel, rank)
    assert.equal(towerActionIssue(config, state, 'special:A'), 'branch')
  }
  assert.equal(state.credits, 0)
  assert.equal(towerActionIssue(config, state, 'pierce:A'), 'max')
  assert.equal(stepTowerDefense(config, state, 'sell:A').credits, 25)
  const armor = [{ progress: 1, kind: 'armored' as const, hp: 100 }]
  assert.deepEqual([1, 2, 3].map(rank => formation('pulse', 4, armor, 'pierce', rank).next.shots[0].damage), [3, 5, 8])
})

test('tower specializations change targeting, crowd control, range and damage', () => {
  const group = [1, 1.25, 1.5, 1.75].map(progress => ({ hp: 40, progress, kind: 'flier' as const }))
  assert.equal(formation('pulse', 4, group, 'special', 2).next.shots.length, 3)
  assert.equal(formation('flak', 4, group, 'special', 3).next.shots.length, 4)
  assert.equal(formation('frost', 4, group, 'special', 2).next.enemies[3].slow, 6)
  const splash = [{ hp: 40, progress: 2 }, { hp: 40, progress: 4.5 }]
  assert.equal(formation('burst', 4, splash, 'special', 2).next.shots.length, 2)
  assert.equal(formation('cannon', 4, splash, 'special', 3).next.shots.length, 2)
  const jump = [{ hp: 40, progress: 2 }, { hp: 40, progress: 5 }]
  assert.equal(formation('arc', 4, jump, 'special', 2).next.shots.length, 2)
  assert.equal(formation('prism', 4, [{ hp: 40, progress: 7 }], 'special', 3).next.shots[0].damage, 11)
  assert.equal(formation('rune', 4, [{ hp: 40, progress: 1, kind: 'warded' }], 'special', 2).next.shots[0].damage, 6)
})

test('barracks guards intercept a fast ground unit on the road, let fliers through, fall and redeploy', () => {
  const config: TowerDefenseConfig = { ...lane, core: 4, allowedTowers: ['barracks'],
    waves: [{ ...lane.waves[0], hp: 30, speed: 2, interval: 1, count: 2, enemies: ['armored', 'flier'] }] }
  let state = stepTowerDefense(config, createTowerState(config), 'barracks:A')
  assert.equal(state.enemies[0].progress, 1)
  assert.deepEqual(state.soldiers, [{ pad: 'A', route: 0, at: { x: 1, y: 1 }, hp: 3, maxHp: 4 }])
  state = stepTowerDefense(config, state, 'wait')
  assert.deepEqual(state.enemies.map(e => e.progress), [1, 2])
  const sold = stepTowerDefense(config, state, 'sell:A')
  assert.deepEqual(sold.soldiers, [])
  assert.equal(sold.enemies[0].progress, 3)
  for (let turn = 3; turn <= 4; turn++) state = stepTowerDefense(config, state, 'wait')
  assert.deepEqual(state.soldiers, [])
  assert.equal(state.escaped, 1)
  for (let turn = 5; turn <= 7; turn++) state = stepTowerDefense(config, state, 'wait')
  assert.equal(state.soldiers?.[0]?.hp, 4)
  assert.equal(state.escaped, 2)
})

test('a specialized barracks holds multiple streams at a shared intersection', () => {
  const config: TowerDefenseConfig = { ...lane, routes: [[{ x: 1, y: 2 }, { x: 1, y: 1 }, { x: 1, y: 0 }]],
    pads: [{ id: 'A', x: 2, y: 2 }], waves: [{ ...lane.waves[0], start: 20 }] }
  const start = createTowerState(config)
  start.towers.push({ kind: 'barracks', level: 4, branch: 'special', branchLevel: 1, pad: 'A', cooldown: 0 })
  start.soldiers = [{ pad: 'A', route: 0, at: { x: 1, y: 1 }, hp: 9, maxHp: 9 }]
  start.enemies = [0, 1, 0].map((route, i) => ({ id: i + 1, route, hp: 20, maxHp: 20, speed: 2, wave: 1, slow: 0, progress: 0, bounty: 1 }))
  const held = stepTowerDefense(config, start, 'wait')
  assert.deepEqual(held.enemies.map(enemy => enemy.progress), [1, 1, 2])
  assert.equal(held.soldiers?.[0]?.hp, 7)
  assert.equal(held.shots.length, 2)
})

test('Python can read eight long routes, 24 garrisons and 96 enemies together', () => {
  const path = Array.from({ length: 96 }, (_, i) => {
    const y = Math.floor(i / 16)
    return { x: y % 2 ? 15 - i % 16 : i % 16, y }
  })
  const pads = Array.from({ length: 24 }, (_, i) => ({ id: 'A' + i, x: i % 16, y: 6 + Math.floor(i / 16) }))
  const config = { ...lane, width: 16, height: 8, path, routes: Array.from({ length: 7 }, () => path), pads }
  const state = createTowerState(config)
  state.soldiers = pads.map(pad => ({ pad: pad.id, route: 0, hp: 4, maxHp: 4, at: { x: pad.x, y: 5 } }))
  state.enemies = Array.from({ length: 96 }, (_, i) => ({
    id: i + 1, route: i % 8, hp: 10, maxHp: 10, speed: 1, wave: 1, slow: 0, progress: 0, bounty: 1,
  }))
  const decide = compileTowerPolicy('def decide(state):\n    if len(state["routes"][7]) == 96 and len(state["enemies"]) == 96 and len(state["soldiers"]) == 24:\n        return "wait"\n    return "bad"')
  assert.equal(decide(config, state), 'wait')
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
