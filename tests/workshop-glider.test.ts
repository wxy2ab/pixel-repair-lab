import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { runGlider } from '../src/shared/workshops/glider'
import type { Settings, WorkshopLevel } from '../src/shared/workshops/types'

const route = { start: 34, legs: 5, speed: 10, lift: 10, loops: 4, returnSpeed: 15, reserve: 8, deadline: 68 }

test('thermal circles gain height without distance, and reaching both required limits counts', () => {
  const run = runGlider(route)
  assert.equal(run.passed, true)
  const circles = run.frames.filter(f => f.stage === 'circle')
  assert.deepEqual(circles.map(f => f.seconds), [29, 34, 39, 44])
  assert.deepEqual(circles.map(f => f.path.at(-1)?.x), [240, 240, 240, 240])
  assert.deepEqual(circles.map(f => f.path.at(-1)?.altitude), [20, 30, 40, 50])
  assert.deepEqual(run.frames[0].path, [{ x: 0, altitude: 34 }])
  const home = run.frames.at(-1)!
  assert.equal(home.stage, 'home')
  assert.equal(home.seconds, 68)
  assert.deepEqual(home.path.at(-1), { x: 600, altitude: 8 })
  assert.equal(runGlider({ ...route, reserve: 9 }).passed, false)
  assert.equal(runGlider({ ...route, deadline: 67 }).passed, false)
})

test('running out of height stops at the point of contact, even next to the thermal', () => {
  const early = runGlider({ ...route, speed: 20, start: 30 })
  assert.equal(early.passed, false)
  const end = early.frames.at(-1)!
  assert.equal(end.stage, 'ground')
  assert.deepEqual(end.path.at(-1), { x: 200, altitude: 0 })
  assert.equal(end.seconds, 10)
  const edge = runGlider({ ...route, start: 24 }).frames.at(-1)!
  assert.equal(edge.stage, 'ground')
  assert.equal(edge.seconds, 24)
})

test('glider rejects missing, out of range and unsupported settings', () => {
  assert.throws(() => runGlider({}), /glider settings/)
  const overrides: Settings[] = [{ speed: 11 }, { returnSpeed: 8 }, { start: 0 }, { lift: 0 }, { deadline: NaN },
    { legs: 2 }, { loops: 1.5 }, { reserve: 0 }, { wind: 3 }]
  for (const invalid of overrides) {
    assert.throws(() => runGlider({ ...route, ...invalid }), /glider settings/)
  }
})

test('Glider exercises each have a unique reachable solution', () => {
  const dir = new URL('../levels/', import.meta.url)
  const files = readdirSync(dir).filter(n => /^96\d\d-glider-.*\.json$/.test(n))
  assert.equal(files.length, 9)
  const levels: WorkshopLevel[] = files.map(n => JSON.parse(readFileSync(new URL(n, dir), 'utf8')))
    .filter(level => level.kind === 'workshop')
  assert.deepEqual(levels.map(l => l.stage), ['demo', 'exercise', 'exercise', 'demo', 'exercise', 'exercise', 'challenge'])
  for (const { id, workshop: { initial, controls, solution } } of levels) {
    let choices = [initial]
    for (const { key, options } of controls) {
      choices = choices.flatMap(s => options.map(({ value }) => ({ ...s, [key]: value })))
    }
    assert.ok(choices.length <= 256)
    const winners = choices.filter(s => runGlider(s).passed)
    assert.ok(winners.length, id)
    if (solution) {
      assert.equal(runGlider(initial).passed, false, id)
      assert.deepEqual(winners, [{ ...initial, ...solution }], id)
    }
  }
})
