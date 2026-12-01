import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTowerState, stepTowerDefense, type TowerDefenseConfig } from '../src/engine/towerDefense'
import { towerVolley } from '../src/web/towerDefenseArt'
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
