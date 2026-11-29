import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deepMathExperiments } from './modelDeepMath'

const measure = (mode: string, inputs: Record<string, number>) => deepMathExperiments[mode].run(inputs).outputs

test('standardizing speed can reverse the nearest neighbor and a Bayes alert accounts for healthy arrivals', () => {
  const sample = { speed: 28, current: 6 }
  assert.deepEqual(measure('deep-math-distance', { ...sample, scaled: 0 }), { a: 80, b: 484, profile: 1 })
  assert.deepEqual(measure('deep-math-distance', { ...sample, scaled: 1 }), { a: 16.64, b: 4.84, profile: 2 })
  assert.deepEqual(measure('deep-math-diagnosis', { prior: 10, sensitivity: 80, falseRate: 10 }),
    { trueAlerts: 80, falseAlerts: 90, posterior: 47.059 })
  const trial = { ...sample, load: 4, scaled: 1, cutoff: 60, slope: 2, bias: 1 }
  assert.deepEqual(measure('deep-math-dispatch', trial), { profile: 2, posterior: 84.211, inspect: 1, minutes: 9 })
  assert.deepEqual(measure('deep-math-dispatch', { ...trial, speed: 22, current: 2 }), { profile: 1, posterior: 47.059, inspect: 0, minutes: 0 })
})

test('least squares keeps a nonzero residual for noisy, noncollinear labels', () => {
  const outputs = measure('deep-math-line', { slope: 2, bias: 2, bump: 3, probe: 5 })
  assert.deepEqual(outputs, { mse: 2, prediction: 12, residualSum: 0 })
  for (let slope = 0; slope <= 5; slope++) {
    for (let bias = 0; bias <= 5; bias++) {
      const { mse } = measure('deep-math-line', { slope, bias, bump: 3, probe: 5 })
      assert.ok(slope === 2 && bias === 2 || mse > outputs.mse)
    }
  }
})

test('softmax is invariant to a shared shift and cross-entropy reads the labelled class', () => {
  const logits = { a: -1, b: 0, c: 1, target: 2 }
  const first = measure('deep-nn-softmax', logits)
  assert.deepEqual(measure('deep-nn-softmax', { a: 1, b: 2, c: 3, target: 2 }), first)
  assert.deepEqual(first, { winner: 3, targetPct: 24.473, ce: 1.408 })
  const corrected = measure('deep-nn-softmax', { ...logits, target: 3 })
  assert.equal(corrected.winner, first.winner)
  assert.ok(corrected.ce < first.ce)
})

test('a minibatch averages gradients before taking an update', () => {
  const settings = { w: 2, rate: 0.5, labelA: 4, labelB: 2 }
  const a = measure('deep-nn-batch', { ...settings, batch: 1 })
  const b = measure('deep-nn-batch', { ...settings, batch: 2 })
  const both = measure('deep-nn-batch', { ...settings, batch: 3 })
  assert.equal(both.gradient, (a.gradient + b.gradient) / 2)
  assert.deepEqual(both, { gradient: 1, next: 1.5, loss: 1.813 })
})

test('validation changes checkpoint selection while the training trajectory stays fixed', () => {
  const train = { trainLabel: 4, validLabel: 3, rate: 0.5, epochs: 4, keepBest: 1 }
  assert.deepEqual(measure('deep-nn-validation', train), { epoch: 2, weight: 3, trainLoss: 0.5, validLoss: 0 })
  const { frames } = deepMathExperiments['deep-nn-validation'].run(train)
  const checkpoint = frames[1].figure, delivery = frames.at(-1)?.figure
  assert.ok(checkpoint?.kind === 'series' && delivery?.kind === 'series')
  assert.equal(checkpoint.series[0].points.length, 2)
  assert.deepEqual(delivery.series[0].points, [[0, 8], [1, 2], [2, 0.5], [3, 0.125], [4, 0.03125]])
  assert.deepEqual(delivery.series[1].points, [[0, 4.5], [1, 0.5], [2, 0], [3, 0.125], [4, 0.28125]])
  assert.equal(delivery.cursorX, 2)
  assert.equal(measure('deep-nn-validation', { ...train, validLabel: 2 }).epoch, 1)
  const final = measure('deep-nn-validation', { ...train, keepBest: 0 })
  assert.equal(final.weight, 3.75)
  assert.equal(measure('deep-nn-validation', { ...train, keepBest: 0, validLabel: 2 }).weight, final.weight)
})

test('the frozen classifier scores both probe signs without retraining on them', () => {
  const controls = { batch: 1, rate: 2, keepBest: 1, shift: 0, probe: 1 }
  const bright = measure('deep-nn-sorter', controls)
  const dark = measure('deep-nn-sorter', { ...controls, probe: 0 })
  assert.deepEqual(bright, { epoch: 1, validCE: 0.662, routePct: 62.246 })
  assert.equal(bright.routePct + dark.routePct, 100)
  assert.equal(bright.validCE, dark.validCE)
  assert.deepEqual(measure('deep-nn-sorter', { ...controls, shift: 1 }), { epoch: 5, validCE: 0.563, routePct: 73.55 })
})

test('receipt lines intersect at the unique solution or expose dependent and inconsistent equations', () => {
  const experiment = deepMathExperiments['deep-math-equations']
  const ticket = { partA: 4, partB: 3, m: 2, n: 1, misprint: 0, guessA: 4, guessB: 3, verdict: 1 }
  const unique = experiment.run(ticket)
  assert.deepEqual(unique.outputs, { rank: 2, recipeSize: 3, bothFit: 1, verdictRight: 1 })
  const lines = unique.frames[1].figure
  assert.ok(lines?.kind === 'series')
  assert.deepEqual(lines.series.map(s => s.points.filter(([x]) => x === 4)), [[[4, 3]], [[4, 3]]])
  const duplicate = { ...ticket, n: 2, verdict: 2 }
  assert.deepEqual(experiment.run(duplicate).outputs, { rank: 1, recipeSize: 4, bothFit: 1, verdictRight: 1 })
  assert.equal(experiment.run({ ...duplicate, guessA: 5, guessB: 2 }).outputs.bothFit, 1)
  assert.deepEqual(experiment.run({ ...duplicate, misprint: 1, verdict: 0 }).outputs, { rank: 1, recipeSize: 4, bothFit: 0, verdictRight: 1 })
})

test('a direct XOR readout always misses a corner while two ReLU features can separate both diagonals', () => {
  for (let u = -2; u <= 2; u++) {
    for (let v = -2; v <= 2; v++) {
      for (let b = -2; b <= 2; b++) {
        const result = measure('deep-nn-xor', { hidden: 0, firstGain: u, secondGain: v, bias: b, probe: 0 })
        assert.ok(result.matches < 4)
      }
    }
  }
  const result = measure('deep-nn-xor', { hidden: 1, firstGain: 1, secondGain: -2, bias: 0, probe: 3 })
  assert.deepEqual(result, { matches: 4, singleLeft: 1, singleRight: 1, doubleOn: 0 })
})
