import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { runBridge } from '../src/shared/workshops/bridge'
import type { Settings, WorkshopLevel } from '../src/shared/workshops/types'

const bridge = { load: 12, rise: 3, brace: 10, tie: 8, budget: 24 }

test('support reactions balance the load and a 3-4-5 diagonal reaches both ratings exactly', () => {
  const run = runBridge(bridge)
  assert.equal(run.passed, true)
  assert.deepEqual(run.frames.map(f => f.stage), ['ready', 'load', 'supports', 'members', 'test'])
  const result = run.frames.at(-1)!
  assert.equal(result.support, 6)
  assert.equal(result.tension, 8)
  assert.equal(result.compression, 10)
  assert.equal(result.cost, 24)
  assert.equal(runBridge({ ...bridge, prediction: 12 }).passed, false)
  assert.equal(runBridge({ ...bridge, prediction: 6 }).passed, true)
})

test('each member and the budget are checked separately, with no rounding down', () => {
  assert.equal(runBridge({ ...bridge, brace: 9 }).passed, false)
  assert.equal(runBridge({ ...bridge, tie: 7 }).passed, false)
  assert.equal(runBridge({ ...bridge, budget: 23 }).passed, false)
  const close = runBridge({ load: 10, rise: 4, brace: 7, tie: 5 })
  assert.equal(close.passed, false)
  assert.ok(close.frames.at(-1)!.compression > 7)
  assert.equal(runBridge({ load: 10, rise: 4, brace: 8, tie: 5 }).passed, true)
})

test('bridge rejects absent inputs, invalid limits, fractions and undeclared keys', () => {
  assert.throws(() => runBridge({}), /bridge settings/)
  const overrides: Settings[] = [{ load: 0 }, { tie: -1 }, { brace: 0 }, { rise: 6 }, { budget: NaN },
    { rise: 2.5 }, { option: 1 }]
  for (const invalid of overrides) {
    assert.throws(() => runBridge({ ...bridge, ...invalid }), /bridge settings/)
  }
})

test('Bridge exercises each have a unique reachable solution', () => {
  const dir = new URL('../levels/', import.meta.url)
  const files = readdirSync(dir).filter(n => /^96\d\d-bridge-.*\.json$/.test(n))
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
    const winners = choices.filter(s => runBridge(s).passed)
    assert.ok(winners.length, id)
    if (solution) {
      assert.equal(runBridge(initial).passed, false, id)
      assert.deepEqual(winners, [{ ...initial, ...solution }], id)
    }
  }
})
