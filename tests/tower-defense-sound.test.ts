import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTowerState, stepTowerDefense, type TowerDefenseConfig } from '../src/engine/towerDefense'
import { towerRobots, towerSoldierPictures, towerTurnBursts, towerVolley } from '../src/web/towerDefenseArt'
import { towerTurnSounds } from '../src/web/towerDefenseSound'

const lane: TowerDefenseConfig = {
  width: 6, height: 2, path: Array.from({ length: 6 }, (_, x) => ({ x, y: 1 })),
  pads: [{ id: 'A', x: 1, y: 0 }], credits: 10, core: 1,
  waves: [{ start: 2, interval: 1, count: 3, hp: 2, speed: 1, bounty: 2 }],
  allowedTowers: ['pulse', 'frost', 'burst', 'arc', 'prism'],
}

test('defense cues follow accepted orders, robot travel, escape and defeat', () => {
  let state = createTowerState(lane)
  const turn = (order: string) => {
    const next = stepTowerDefense(lane, state, order)
    const sounds = towerTurnSounds(lane, state, next).map(item => item.cue)
    state = next
    return sounds
  }
  assert.deepEqual(turn('wait'), [])
  assert.deepEqual(turn('wait'), ['towerMove'])
  assert.deepEqual(turn('upgrade:A'), ['blocked'])
  assert.deepEqual(turn('wait'), ['towerMove'])
  assert.deepEqual(turn('wait'), ['towerMove'])
  assert.deepEqual(turn('wait'), ['towerMove', 'leak', 'lose'])
  assert.deepEqual(turn('wait'), [])
  assert.deepEqual(towerTurnSounds(lane, state, createTowerState(lane)), [])

  state = createTowerState(lane)
  assert.deepEqual(turn('pulse:A'), ['build'])
  assert.deepEqual(turn('upgrade:A'), ['upgrade', 'pulse', 'intercept'])
})

test('selling a tower plays the removal cue when an upgraded tower stays on the board', () => {
  const config = { ...lane, pads: [...lane.pads, { id: 'B', x: 2, y: 0 }],
    waves: [{ ...lane.waves[0], start: 10 }] }
  const before = ['pulse:A', 'frost:B', 'upgrade:B'].reduce(
    (state, order) => stepTowerDefense(config, state, order), createTowerState(config))
  const after = stepTowerDefense(config, before, 'sell:A')
  assert.deepEqual(towerTurnSounds(config, before, after), [{ cue: 'undo', at: 0 }])
})

test('defense bursts mark accepted pad changes and the actual impact time and height', () => {
  const config: TowerDefenseConfig = { ...lane, waves: [{ ...lane.waves[0], enemies: ['flier'] }] }
  const start = createTowerState(config)
  const built = stepTowerDefense(config, start, 'frost:A')
  assert.deepEqual(towerTurnBursts(config, start, built), [{ effect: 'lock', at: config.pads[0], height: .42, start: 0 }])
  const upgraded = stepTowerDefense(config, built, 'upgrade:A')
  const [{ shot, impact }] = towerVolley(upgraded.shots, upgraded.towers)
  assert.deepEqual(towerTurnBursts(config, built, upgraded), [
    { effect: 'spark', at: config.pads[0], height: .72, start: 0 },
    { effect: 'frost', at: shot.at, height: .94, start: impact },
  ])
  const sold = stepTowerDefense(config, upgraded, 'sell:A')
  assert.deepEqual(towerTurnBursts(config, upgraded, sold).map(burst => burst.effect), ['pickup'])
  assert.deepEqual(towerTurnBursts(config, sold, start), [])
  assert.deepEqual(towerTurnBursts(config, start, stepTowerDefense(config, start, 'sell:A')), [])
})

test('each tower has its own attack, timed to the volley; multi-target hits share one intercept', () => {
  for (const kind of lane.allowedTowers!) {
    const config = { ...lane, waves: [1, 2, 3].map(start => ({ ...lane.waves[0], start, count: 1, hp: 1, speed: .25 })) }
    let before = createTowerState(config)
    for (const order of ['wait', 'wait']) before = stepTowerDefense(config, before, order)
    const after = stepTowerDefense(config, before, kind + ':A')
    const sounds = towerTurnSounds(config, before, after)
    const volley = towerVolley(after.shots)
    assert.equal(sounds.filter(sound => sound.cue === kind).length, 1)
    assert.equal(sounds.filter(sound => sound.cue === 'intercept').length, 1)
    assert.equal(sounds.find(sound => sound.cue === 'intercept')!.at, Math.min(...volley.map(hit => hit.impact)))
    if (kind === 'burst') {
      assert.equal(after.kills, 3)
      assert.deepEqual(sounds.map(sound => sound.cue), ['build', 'burst', 'intercept', 'win'])
      assert.ok(sounds.at(-1)!.at > sounds.at(-2)!.at)
    }
  }
})

test('new towers signal a hit on their target and a branch upgrade plays the upgrade cue', () => {
  for (const [kind, cue] of [['flak', 'shoot'], ['cannon', 'hit'], ['rune', 'scan'], ['barracks', 'activate']] as const) {
    const config: TowerDefenseConfig = { ...lane, allowedTowers: [kind], waves: [
      { ...lane.waves[0], start: 1, hp: 1, enemies: [kind === 'flak' ? 'flier' : 'scout'] },
    ] }
    const before = createTowerState(config)
    const after = stepTowerDefense(config, before, kind + ':A')
    const sounds = towerTurnSounds(config, before, after)
    assert.ok(sounds.some(sound => sound.cue === cue))
    assert.ok(sounds.some(sound => sound.cue === 'intercept'))
  }
  const config = { ...lane, credits: 30, waves: [{ ...lane.waves[0], start: 12 }] }
  const before = ['pulse:A', 'upgrade:A', 'upgrade:A', 'upgrade:A'].reduce(
    (state, order) => stepTowerDefense(config, state, order), createTowerState(config))
  const chosen = stepTowerDefense(config, before, 'special:A')
  const raised = stepTowerDefense(config, chosen, 'special:A')
  assert.deepEqual(towerTurnSounds(config, before, chosen), [{ cue: 'upgrade', at: 0 }])
  assert.deepEqual(towerTurnSounds(config, chosen, raised), [{ cue: 'upgrade', at: 0 }])
})

test('the replay moves a newly spawned enemy along its own route to the guard before playing the melee hit', () => {
  const config: TowerDefenseConfig = { ...lane, height: 4, routes: [lane.path.map(({ x }) => ({ x, y: 3 }))],
    pads: [{ id: 'A', x: 1, y: 2 }], allowedTowers: ['barracks'],
    path: lane.path.map(({ x }) => ({ x, y: 0 })),
    waves: [{ ...lane.waves[0], start: 1, hp: 1, enemies: ['armored'], routes: [1] }] }
  const previous = createTowerState(config)
  const state = stepTowerDefense(config, previous, 'barracks:A')
  const volley = towerVolley(state.shots, state.towers)
  const frame = { previous, state, amount: 0, selected: 'A' }
  const [enemy] = towerRobots(config, frame, volley)
  assert.equal(enemy.enemy.kind, 'armored')
  assert.deepEqual(enemy.pos, config.routes![0][0])
  assert.deepEqual(towerSoldierPictures(config, frame)[0].pos, { x: 1, y: 2 })
  const hit = towerTurnSounds(config, previous, state).find(s => s.cue === 'intercept')!
  const [arrived] = towerRobots(config, { ...frame, amount: hit.at }, volley)
  assert.deepEqual(arrived.pos, state.soldiers![0].at)
  assert.equal(arrived.enemy.hp, 0)
  assert.ok(arrived.hit)
})
