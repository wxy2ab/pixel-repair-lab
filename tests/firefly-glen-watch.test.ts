import assert from 'node:assert/strict'
import test from 'node:test'
import { freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { createGlen, step, STAY, visited } from '../src/web/minigames/firefly-glen/glen'
import { keep, readKept } from '../src/web/minigames/firefly-glen/save'
import { Stage } from '../src/web/minigames/firefly-glen/view/stage'
import { expectVisit, nextResident } from '../src/web/minigames/firefly-glen/watch'

test('only repeat natural visits can pass quietly, and dismissing a visit keeps it dismissed', () => {
  const g = createGlen(freeSetup(7)), from = g.t + 1
  g.gods.visit = { god: 1, from, until: from + STAY, called: false }
  assert.equal(expectVisit(g, true, -1), false, 'the natural prelude runs at the chosen speed')
  step(g)
  const v = visited(g)!
  assert.equal(g.gods.met[1], 1)
  assert.equal(expectVisit(g, false, -1), true, 'even with quiet visits, the first summer plays')
  assert.equal(expectVisit(g, true, v.from), false)
  g.gods.met[1]++
  assert.equal(expectVisit(g, false, -1), false)
  assert.equal(expectVisit(g, true, -1), true)
  v.called = true
  assert.equal(expectVisit(g, false, -1), true)
  v.from += 8
  assert.equal(expectVisit(g, false, -1), true, 'offerings keep the time by the fire')
  assert.equal(expectVisit(g, false, v.from), false)
  g.t = v.until - 1
  assert.equal(expectVisit(g, true, -1), false, 'no automatic cut to the last instant of a visit')
})

test('Next cycles past sleepers, people underground and people indoors', () => {
  const outside = { id: 1, inside: '', deep: -100, act: 'walk' } as const
  const folk = [outside, { ...outside, id: 2, inside: 'bakery' }, { ...outside, id: 3, deep: -5 }, { ...outside, id: 4, act: 'sleep' }, { ...outside, id: 5 }] as const
  assert.equal(nextResident(folk, 0), 1)
  assert.equal(nextResident(folk, 1), 5)
  assert.equal(nextResident(folk, 5), 1)
  assert.equal(nextResident(folk.slice(0, 4), 1), 0)
  assert.equal(nextResident([], 0), 0)
})

test('a visit gives back the held view and the resident it was following', () => {
  // Exercise camera state without a renderer. The landscape normally supplies the bounds and overview.
  const eye = { x: 10, y: -4, z: 20, az: 12, d: 20, tilt: 8 }, goal = { ...eye, x: 11 }, fling = { x: 900, y: 100 }
  const stage: Stage = Object.assign(Object.create(Stage.prototype), {
    goal, eye, fling, at: 'glen', open: ['glen'], lift: 0, options: { calm: false }, below: true,
    homeEye: () => ({ x: 0, y: 0, z: 0, az: 0, d: 90, tilt: 38 }), limit() {},
  })
  stage.hold()
  assert.deepEqual(goal, eye)
  assert.deepEqual(fling, { x: 0, y: 0 })
  for (const id of [0, 7]) {
    stage.follow(id)
    const before = { ...goal }
    stage.attend(true)
    assert.equal(stage.attended, true)
    assert.equal(stage.isBelow, false)
    assert.equal(stage.followed, 0)
    assert.equal(stage.resumeWatch(), true)
    assert.equal(stage.attended, false)
    assert.equal(stage.isBelow, true)
    assert.equal(stage.followed, id)
    assert.deepEqual(goal, before)
    assert.equal(stage.resumeWatch(), false)
  }
})

test('older saves start with both automatic options and remember later choices independently', () => {
  let data = JSON.stringify({ speed: 4 })
  Object.assign(globalThis, { localStorage: { getItem: () => data, setItem: (_key: string, next: string) => { data = next } } })
  assert.equal(readKept().autoWatch, true)
  assert.equal(readKept().autoVisits, true)
  keep({ autoWatch: false })
  assert.equal(readKept().autoVisits, true)
  keep({ autoVisits: false })
  assert.equal(readKept().autoWatch, false)
  assert.equal(readKept().autoVisits, false)
  assert.equal(readKept().speed, 4)
})
