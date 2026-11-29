import assert from 'node:assert/strict'
import test from 'node:test'
import { deepSequenceExperiments } from './modelDeepSequence'

test('forgetting compounds across quiet ticks and the input gate affects only the new contribution', () => {
  const gate = deepSequenceExperiments['deep-seq-gate']
  assert.deepEqual(gate.run({ tape: 0, keep: 50, write: 100 }).outputs, { middle: 4, final: 2 })
  assert.deepEqual(gate.run({ tape: 1, keep: 50, write: 50 }).outputs, { middle: 4, final: 2 })
  assert.deepEqual(gate.run({ tape: 1, keep: 0, write: 100 }).outputs, { middle: 6, final: 0 })
})

test('stride advances the actual width-three receptive field over both zero-padded borders', () => {
  const scanner = deepSequenceExperiments['deep-seq-sampling']
  const padded = scanner.run({ strip: 0, pad: 1, stride: 2 })
  assert.deepEqual(padded.outputs, { count: 3, first: 5, last: 5 })
  assert.deepEqual(padded.frames.slice(1, -1).map(f => f.cells.flatMap((c, i) => c.active ? [i] : [])),
    [[0, 1, 2], [2, 3, 4], [4, 5, 6]])
  assert.deepEqual(scanner.run({ strip: 2, pad: 0, stride: 1 }).outputs, { count: 3, first: 6, last: 3 })
})

test('signed channel weights remove equal-brightness reflections before thresholding', () => {
  const channels = deepSequenceExperiments['deep-seq-channels']
  assert.deepEqual(channels.run({ photo: 0, mix: 1, threshold: 4 }).outputs, { first: 0, peak: 4, count: 1 })
  assert.deepEqual(channels.run({ photo: 0, mix: 0, threshold: 4 }).outputs, { first: 5, peak: 5, count: 2 })
})

test('the film pipeline reads the same location in both channels and carries a real pooled feature between frames', () => {
  const film = deepSequenceExperiments['deep-seq-inspection']
  const input = { film: 1, mix: 1, stride: 1, keep: 50 }
  assert.deepEqual(film.run(input).outputs, { first: 2, second: 6, final: 7 })
  assert.deepEqual(film.run({ ...input, stride: 2 }).outputs, { first: 2, second: 4, final: 5 })
  assert.equal(film.run({ ...input, keep: 0 }).outputs.final, 6)
})

test('expected reward respects the probabilities, negative slip reward and a safe tie break', () => {
  const trip = deepSequenceExperiments['deep-rl-transition']
  const input = { grip: 3, gain: 8, safe: 5, rule: 2 }
  assert.deepEqual(trip.run(input).outputs, { expected: 5, action: 0, selected: 5 })
  assert.deepEqual(trip.run({ ...input, grip: 0, rule: 1 }).outputs, { expected: -4, action: 1, selected: -4 })
  assert.deepEqual(trip.run({ ...input, grip: 4 }).outputs, { expected: 8, action: 1, selected: 8 })
})

test('synchronous policy evaluation propagates the terminal payout back exactly one edge per sweep', () => {
  const evaluate = deepSequenceExperiments['deep-rl-evaluation']
  const input = { payout: 8, discount: 50, stop: 0 }
  const history = [1, 2, 3].map(sweeps => evaluate.run({ ...input, sweeps }).outputs)
  assert.deepEqual(history, [{ a: -1, b: 0, c: 8 }, { a: -1, b: 4, c: 8 }, { a: 1, b: 4, c: 8 }])
  const secondSweep = evaluate.run({ ...input, sweeps: 2 }).frames[2]
  assert.equal(secondSweep.columns, 3)
  assert.deepEqual(secondSweep.cells.map(c => c.value), ['-1', '0', '8', '-1', '4', '8'])
  assert.deepEqual(secondSweep.cells.filter(c => c.active).map(c => c.label.en), ['New · Fork B'])
  assert.deepEqual(evaluate.run({ ...input, sweeps: 3, stop: 1 }).outputs, { a: 0, b: 2, c: 8 })
})

test('parallel greedy improvement sees the old downstream policy, then reevaluates the new signs', () => {
  const improve = deepSequenceExperiments['deep-rl-policy']
  const input = { grip: 3, gain: 10, discount: 75 }
  assert.deepEqual(improve.run({ ...input, passes: 1 }).outputs, { aAction: 0, bAction: 1, a: 2, b: 7 })
  assert.deepEqual(improve.run({ ...input, passes: 2 }).outputs, { aAction: 1, bAction: 1, a: 5.25, b: 7 })
})

test('value iteration combines transition probability, discount and terminal risk on each station shift', () => {
  const plan = deepSequenceExperiments['deep-rl-dispatch']
  const input = { grip: 3, payout: 8, model: 1, discount: 75, sweeps: 3 }
  assert.deepEqual(plan.run(input).outputs, { a: 2.625, b: 3.5, aAction: 1, bAction: 1 })
  assert.deepEqual(plan.run({ ...input, grip: 1 }).outputs, { a: 2.25, b: 3, aAction: 1, bAction: 0 })
  assert.deepEqual(plan.run({ ...input, grip: 1, model: 0 }).outputs, { a: 4.5, b: 6, aAction: 1, bAction: 1 })
})

test('unrolling a shared recurrence compounds the first input and sums the gradient from every use of the weight', () => {
  const experiment = deepSequenceExperiments['deep-seq-through-time']
  assert.equal(experiment.run({ tape: 0, ticks: 3, weight: 50 }).outputs.early, 0.25)
  assert.equal(experiment.run({ tape: 0, ticks: 3, weight: 200 }).outputs.early, 4)
  const run = (w: number) => experiment.run({ tape: 1, ticks: 4, weight: w * 100 }).outputs
  // For four unit inputs, y = 1 + w + w² + w³. The derivative at w=1.5 is 10.75.
  assert.deepEqual(run(1.5), { output: 8.125, early: 3.375, slope: 10.75 })
  const difference = (run(1.51).output - run(1.49).output) / 0.02
  assert.ok(Math.abs(difference - run(1.5).slope) < 0.005)
})

test('Monte Carlo waits for the observed terminal payout while TD(0) bootstraps from the original next-state estimate', () => {
  const estimate = deepSequenceExperiments['deep-rl-episode']
  const input = { payout: 8, priorB: 4, rate: 50, discount: 50 }
  assert.deepEqual(estimate.run(input).outputs, { mcA: 2.5, tdA: 1.5, terminalB: 6 })
  assert.deepEqual(estimate.run({ ...input, payout: -4 }).outputs, { mcA: -0.5, tdA: 1.5, terminalB: 0 })
  assert.deepEqual(estimate.run({ ...input, priorB: 8, rate: 100 }).outputs, { mcA: 3, tdA: 3, terminalB: 8 })
  assert.deepEqual(estimate.run({ ...input, discount: 0 }).outputs, { mcA: 0.5, tdA: 0.5, terminalB: 6 })
})
