import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { ecologyControls, ecologyExample, runEcology } from '../src/shared/workshops/ecology'
import type { WorkshopLevel } from '../src/shared/workshops/types'

const reserve = { deer: 48, wolves: 3, capacity: 80, floor: 40, minDeer: 48, maxDeer: 55, minWolves: 4 }

test('the carrying capacity slows growth and reduces oversized herds', () => {
  const census = (deer: number) => runEcology({ ...reserve, deer, capacity: 48, wolves: 0 }).frames
  assert.equal(census(24)[1].deer, 30)
  assert.equal(census(24).at(-1)!.deer, 47)
  assert.ok(census(48).every(f => f.deer === 48 && f.wolves === 0))
  assert.equal(census(72)[1].deer, 54)
})

test('both species update from the same starting census with inclusive food thresholds', () => {
  const oneWinter = (deer: number) => runEcology({ ...reserve, deer, wolves: 2 }).frames[1]
  assert.deepEqual([15, 16, 27, 28].map(n => oneWinter(n).wolves), [1, 2, 2, 3])
  const { frames, passed } = runEcology(reserve)
  assert.ok(passed)
  assert.deepEqual(frames.map(f => f.history.length), Array.from({ length: 11 }, (_, i) => i + 1))
  assert.deepEqual(frames[1].change, { growth: 10, eaten: 6, wolfDelta: 1 })
  assert.deepEqual(frames[10].history[10], { deer: 51, wolves: 5 })
  assert.match(ecologyExample(frames[2], 'zh').code, /d, w = 52, 4/)
})

test('an early dip matters even if both final counts recover', () => {
  const dip = runEcology({ ...reserve, wolves: 8 })
  assert.deepEqual(dip.frames[10].history[10], { deer: 48, wolves: 4 })
  assert.ok(!dip.passed)
  assert.match(dip.feedback.en, /Winter 2 had only 38 deer/)
  assert.ok(runEcology({ ...reserve, wolves: 8, floor: 36 }).passed)
  const crash = runEcology({ ...reserve, deer: 18, wolves: 8 })
  assert.ok(crash.frames.slice(5).every(f => f.deer === 0))
  assert.ok(crash.frames.slice(8).every(f => f.wolves === 0))
})

test('implausible or malformed reserve parameters are rejected', () => {
  for (const patch of [{ wolves: -1 }, { deer: 3.5 }, { capacity: 0 }, { floor: NaN }, { minDeer: 56 }]) {
    assert.throws(() => runEcology({ ...reserve, ...patch }))
  }
  assert.throws(() => runEcology({ ...reserve, growth: 1 }))
})

test('ecology lessons offer valid controls and one solution per graded task', () => {
  const dir = new URL('../levels/', import.meta.url)
  const levels: WorkshopLevel[] = readdirSync(dir).filter(f => /^97\d\d-ecology-/.test(f))
    .map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))).filter(l => l.kind === 'workshop')
  assert.equal(levels.length, 7)
  for (const { id, workshop: { initial, controls, solution } } of levels) {
    let rows = [initial]
    for (const { key, options } of controls) {
      assert.ok(ecologyControls.includes(key))
      rows = rows.flatMap(row => options.map(option => ({ ...row, [key]: option.value })))
    }
    assert.ok(rows.length <= 256)
    const valid = rows.filter(row => runEcology(row).passed)
    if (solution) {
      assert.ok(!runEcology(initial).passed, id)
      assert.deepEqual(valid, [{ ...initial, ...solution }], id)
    }
  }
})
