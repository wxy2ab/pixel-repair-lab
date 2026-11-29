import assert from 'node:assert/strict'
import test from 'node:test'
import { deepLanguageExperiments as experiments } from './modelDeepLanguage'

test('weighted BPE reapplies ranked merges to a held-out word and reconstructs it exactly', () => {
  const { run } = experiments['deep-lm-bpe']
  const result = run({ corpus: 0, word: 2, merges: 2 })
  assert.deepEqual(result.outputs, { pieces: 2, longest: 3, rules: 2 })
  assert.equal(result.frames.at(-1)!.cells[0].value, 'pin · e')
  assert.equal(result.frames.at(-1)!.cells[1].value, 'pine')
  assert.equal(result.frames[1].cells[0].value, '6')
  assert.equal(run({ corpus: 1, word: 2, merges: 2 }).outputs.pieces, 4)
})

test('two independently normalized heads preserve both the component and the condition', () => {
  const { run } = experiments['deep-lm-heads']
  const settings = { ticket: 0, first: 0, second: 1 }
  assert.deepEqual(run(settings).outputs, { partRead: 50, statusRead: -50, independent: 2 })
  assert.deepEqual(run({ ...settings, first: 1, second: 0 }).outputs, { partRead: -50, statusRead: 50, independent: 2 })
  assert.deepEqual(run({ ...settings, second: 0 }).outputs, { partRead: 50, statusRead: 50, independent: 1 })
})

test('the normalized branch can switch off while the residual still carries an equal pair', () => {
  const { run } = experiments['deep-lm-block']
  assert.deepEqual(run({ profile: 2, delta: 0, residual: 1, gain: 2 }).outputs, { residualFirst: 2, hidden100: 0, output100: 200 })
  assert.deepEqual(run({ profile: 0, delta: 1, residual: 1, gain: 1 }).outputs, { residualFirst: 4, hidden100: 200, output100: 600 })
  assert.deepEqual(run({ profile: 1, delta: 0, residual: 0, gain: 2 }).outputs, { residualFirst: 0, hidden100: 0, output100: 0 })
})

test('top-k renormalizes probabilities, temperature changes their spread, and draws on an interval boundary enter the next interval', () => {
  const { run } = experiments['deep-lm-sample']
  const s = { row: 0, temperature: 100, keep: 3, draw: 80 }
  assert.deepEqual(run(s).outputs, { choice: 2, firstPct: 67, candidates: 3 })
  assert.deepEqual(run({ ...s, temperature: 50 }).outputs, { choice: 1, firstPct: 87, candidates: 3 })
  assert.deepEqual(run({ ...s, keep: 1 }).outputs, { choice: 1, firstPct: 100, candidates: 1 })
  assert.equal(run({ ...s, row: 2, keep: 2, draw: 50 }).outputs.choice, 2)
  assert.equal(run({ ...s, row: 2, keep: 1, draw: 0 }).outputs.choice, 1)
})

test('caching preserves every emitted signal while removing repeated key/value projections', () => {
  const { run } = experiments['deep-lm-cache']
  for (const tape of [0, 1, 2]) {
    const n = tape === 2 ? 4 : 3
    for (const steps of [1, 2, 3, 4]) {
      const full = run({ tape, steps, cache: 0 })
      const cached = run({ tape, steps, cache: 1 })
      assert.deepEqual(cached.frames.filter(f => f.formula.startsWith('z =')), full.frames.filter(f => f.formula.startsWith('z =')))
      assert.equal(full.outputs.projections, steps * n + steps * (steps - 1) / 2)
      assert.equal(cached.outputs.projections, n + steps - 1)
      assert.equal(cached.outputs.comparisons, full.outputs.comparisons)
      assert.equal(cached.outputs.stored, n + steps - 1)
      assert.equal(full.outputs.stored, 0)
    }
  }
})

test('the same decoder handles four part/temperature combinations, stops, and performs only one append after prefill', () => {
  const { run } = experiments['deep-lm-dispatch']
  for (const [ticket, action] of [1, 4, 2, 3].entries()) {
    const settings = { ticket, second: 1, keep: 1, cache: 1, draw: 95 }
    assert.deepEqual(run(settings).outputs, { action, finalId: 5, projections: 4 })
    assert.deepEqual(run({ ...settings, cache: 0 }).outputs, { action, finalId: 5, projections: 7 })
  }
  assert.notEqual(run({ ticket: 0, second: 0, keep: 1, cache: 1, draw: 95 }).outputs.action, 1)
  assert.notEqual(run({ ticket: 0, second: 1, keep: 5, cache: 1, draw: 95 }).outputs.action, 1)
})

test('a template shortcut wins the training set but reverses both unseen repairs', () => {
  const { run } = experiments['deep-lm-tuning']
  const start = { batch: 0, steps: 0, probe: 1 }
  assert.deepEqual(run(start).outputs, { templateHits: 1, heldHits: 1, outsideHits: 0, goldPct: 33 })
  const trained = run({ ...start, steps: 1 })
  // At w = [0, 0], p(CHARGE) − p(SPIN) = 0 and the mean gradient is [−1, −2].
  assert.equal(trained.frames[1].cells.at(-1)!.value, '[0, 0] → [0.5, 1]')
  const correct = Math.exp(-.5) / (Math.exp(-.5) + Math.exp(.5) + 1)
  assert.deepEqual(trained.outputs, { templateHits: 2, heldHits: 0, outsideHits: 0, goldPct: Math.round(100 * correct) })
})

test('balanced phrasings cancel the surface gradient and holdout selection cannot influence training', () => {
  const { run } = experiments['deep-lm-tuning']
  for (const steps of [1, 2, 3, 4]) {
    const results = [0, 1, 2].map(probe => run({ batch: 1, steps, probe }))
    const updates = results[0].frames.slice(1, steps + 1)
    assert.equal(updates[0].cells.at(-1)!.value, '[0, 0] → [0.5, 0]')
    for (const outcome of results) {
      assert.deepEqual(outcome.frames.slice(1, steps + 1), updates)
      assert.equal(outcome.outputs.heldHits, 2)
      assert.equal(outcome.outputs.templateHits, 2)
    }
    assert.equal(results[2].outputs.goldPct, 33)
    assert.equal(results[2].outputs.outsideHits, 0)
  }
})
