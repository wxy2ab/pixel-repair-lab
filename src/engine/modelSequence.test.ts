import assert from 'node:assert/strict'
import test from 'node:test'
import { sequenceExperiments } from './modelSequence'

test('a recurrent cell applies ReLU at each tick and starts each sequence from zero', () => {
  const rnn = sequenceExperiments['seq-recurrence']
  const inputs = { first: -3, middle: 1, last: 2, carry: 2, reverse: 0 }
  assert.deepEqual(rnn.run(inputs).outputs, { middleState: 1, finalState: 4 })
  assert.deepEqual(rnn.run({ ...inputs, reverse: 1 }).outputs, { middleState: 5, finalState: 7 })
})

test('the CNN applies the same signed weights at all four valid windows', () => {
  const { outputs, frames } = sequenceExperiments['seq-convolution'].run({ image: 2, kernel: 1, brightness: 2 })
  assert.deepEqual(outputs, { topLeft: 8, topRight: 8, bottomLeft: -8, bottomRight: -8 })
  assert.deepEqual(frames.slice(1, -1).map(step => step.cells.flatMap((pixel, i) => pixel.active ? [i] : [])),
    [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]])
})

test('pooling takes the mean or max in independent two-by-two patches', () => {
  const pool = sequenceExperiments['seq-pooling']
  assert.deepEqual(pool.run({ tile: 2, mean: 1 }).outputs, { topLeft: 0, topRight: 4, bottomLeft: 0, bottomRight: 2 })
  assert.deepEqual(pool.run({ tile: 2, mean: 0 }).outputs, { topLeft: 0, topRight: 4, bottomLeft: 0, bottomRight: 8 })
})

test('the sequence project passes actual pooled features to the recurrent cell in film order', () => {
  const inspect = sequenceExperiments['seq-inspection']
  const settings = { kernel: 0, mean: 0, carry: 2, reverse: 0 }
  assert.deepEqual(inspect.run(settings).outputs, { firstFeature: 8, finalState: 36 })
  assert.deepEqual(inspect.run({ ...settings, reverse: 1 }).outputs, { firstFeature: 4, finalState: 24 })
})

test('the cart stays put at the fence and pays the dock reward only once', () => {
  const route = sequenceExperiments['rl-route']
  assert.deepEqual(route.run({ first: 0, second: 0, third: 1 }).outputs, { total: 3, steps: 2, dock: 4 })
  assert.deepEqual(route.run({ first: 2, second: 0, third: 0 }).outputs, { total: 1, steps: 3, dock: 4 })
})

test('discounting starts with the first reward at full value', () => {
  const run = sequenceExperiments['rl-return'].run
  assert.deepEqual(run({ route: 1, discount: 0, cargo: 8 }).outputs, { total: 6, discounted: -1 })
  assert.deepEqual(run({ route: 1, discount: 50, cargo: 8 }).outputs, { total: 6, discounted: 0.5 })
})

test('a Q-learning target uses the next best value only in a nonterminal state', () => {
  const learn = sequenceExperiments['rl-update']
  const settings = { estimate: 2, gain: 4, next: 8, discount: 50, rate: 50, terminal: 0 }
  assert.deepEqual(learn.run(settings).outputs, { target: 8, updated: 5 })
  assert.deepEqual(learn.run({ ...settings, terminal: 1 }).outputs, { target: 4, updated: 3 })
})

test('one epsilon-greedy policy reacts differently to rewards under identical draws', () => {
  const trainer = sequenceExperiments['rl-explore']
  const settings = { explore: 25, rate: 100, episodes: 4, farReward: 5 }
  assert.deepEqual(trainer.run(settings).outputs, { total: 18, farTrials: 3, farQ: 5 })
  assert.deepEqual(trainer.run({ ...settings, farReward: 1 }).outputs, { total: 10, farTrials: 1, farQ: 1 })
  assert.deepEqual(trainer.run({ ...settings, explore: 0 }).outputs, { total: 12, farTrials: 0, farQ: 0 })
})
