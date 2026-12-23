import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { createGlen, STEP } from '../src/web/minigames/firefly-glen/glen'
import { metSpirit, replayVisit } from '../src/web/minigames/firefly-glen/replay'
import { STAY } from '../src/web/minigames/firefly-glen/visits'
import { SLOWLY } from '../src/web/minigames/firefly-glen/view/seasons'

test('only a meeting or an existing gift opens that page of the spirit collection', () => {
  const g = createGlen(freeSetup(117))
  assert.equal(replayVisit(g, 1), null)
  g.gods.gifts[1] = 2
  assert.equal(metSpirit(g, 1), true)
  assert.equal(metSpirit(g, 0), false)
  assert.equal(metSpirit(g, 4), false)
  assert.equal(replayVisit(g, 1)?.scene.gods.visit?.god, 1)
})

test('replaying every season leaves time, a live visit, weather, gifts and progress intact', () => {
  const g = createGlen(freeSetup(215))
  g.gods.met = [1, 2, 1, 1]
  g.gods.visit = { god: 2, from: g.t - 11, until: g.t + 73, called: true }
  const before = JSON.stringify(g)
  for (let god = 0; god < 4; god++) {
    const replay = replayVisit(g, god)!, { scene } = replay
    assert.equal(scene.gods.visit!.god, god)
    assert.equal(scene.gods.visit!.from, scene.t)
    assert.equal(replay.advance(STAY * STEP / SLOWLY / 2), false)
    assert.equal(scene.gods.visit!.from + STAY / 2, scene.t)
    assert.equal(replay.advance(STAY * STEP / SLOWLY / 2), true)
    assert.equal(JSON.stringify(g), before)
  }
})
