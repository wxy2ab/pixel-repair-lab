import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { runTown } from '../src/shared/workshops/town'
import type { WorkshopLevel } from '../src/shared/workshops/types'

const pair = { shops: 1, volts: 6, north: 100, ohms1: 150, target1: 20, parallel1: 0 }

test('matching lamps split voltage in series and add their branch currents in parallel', () => {
  const series = runTown(pair)
  assert.equal(series.passed, true)
  const sign = series.frames[1].signs[0]
  assert.equal(sign.lampVolts, 3)
  assert.equal(sign.lampCurrent, 20)
  assert.equal(sign.demand, 20)
  const parallel = runTown({ ...pair, parallel1: 1 })
  assert.equal(parallel.passed, false)
  const other = parallel.frames[1].signs[0]
  assert.equal(other.lampVolts, 6)
  assert.equal(other.lampCurrent, 40)
  assert.equal(other.demand, 80)
  assert.equal(runTown({ ...pair, parallel1: 1, ohms1: 300 }).passed, true)
})

test('the demand history survives an overload, and line limits apply separately', () => {
  const both = { ...pair, shops: 2, north: 20, south: 30, line1: 0, ohms2: 100, parallel2: 0, target2: 30, line2: 0 }
  const run = runTown(both)
  assert.equal(run.passed, false)
  assert.deepEqual(run.frames.map(frame => frame.lines.map(line => line.demand)), [[0, 0], [20, 0], [50, 0], [50, 0]])
  assert.match(run.feedback.zh, /北线.*50 mA.*20 mA/)
  assert.equal(runTown({ ...both, line1: 1 }).passed, false)
  assert.equal(runTown({ ...both, line2: 1 }).passed, true)
})

test('town rejects missing, non-physical, non-binary and unused inputs', () => {
  for (const invalid of [{}, { ...pair, shops: 4 }, { ...pair, volts: 13 }, { ...pair, ohms1: 0 }, { ...pair, parallel1: -1 },
    { ...pair, target1: NaN }, { ...pair, north: 1.5 }, { ...pair, line1: 0 }]) {
    assert.throws(() => runTown(invalid), /town setting/)
  }
})

test('town coursework builds to a festival that checks both wiring and routing', () => {
  const dir = new URL('../levels/', import.meta.url)
  const files = readdirSync(dir).filter(name => /^93\d\d-town-.*\.json$/.test(name))
  assert.equal(files.length, 9)
  const levels: WorkshopLevel[] = files.map(name => JSON.parse(readFileSync(new URL(name, dir), 'utf8')))
    .filter(level => level.kind === 'workshop')
  assert.deepEqual(levels.map(level => level.stage), ['demo', 'exercise', 'exercise', 'demo', 'exercise', 'exercise', 'challenge'])
  for (const { workshop: { initial, solution }, id } of levels) {
    if (!solution) continue
    assert.equal(runTown(initial).passed, false, id)
    const solved = { ...initial, ...solution }
    const result = runTown(solved)
    assert.equal(result.passed, true, id)
    if (id === 'town-festival') {
      assert.deepEqual(result.frames.at(-1)?.lines.map(l => l.demand), [100, 80])
      for (const key of Object.keys(solution)) {
        assert.equal(runTown({ ...solved, [key]: 1 - solved[key] }).passed, false, key)
      }
    }
  }
})
