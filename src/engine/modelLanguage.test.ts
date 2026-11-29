import assert from 'node:assert/strict'
import test from 'node:test'
import { languageExperiments as experiments } from './modelLanguage'

test('position coding changes the position coordinate without changing the token ID', () => {
  const { run } = experiments['lm-tokens']
  const query = { ticket: 0, cursor: 1, positionOn: 1 }
  assert.deepEqual(run(query).outputs, { tokenId: 2, partValue: -1, positionValue: 1 })
  assert.deepEqual(run({ ...query, positionOn: 0 }).outputs, { tokenId: 2, partValue: -1, positionValue: 0 })
})

test('masked attention zeroes future tokens and applies scaled dot-product softmax to the rest', () => {
  const { run } = experiments['lm-attention']
  const settings = { ticket: 0, cursor: 1, causal: 1, recency: 1 }
  assert.deepEqual(run(settings).outputs, { visible: 2, futurePct: 0, context100: 0 })
  assert.ok(run({ ...settings, causal: 0 }).outputs.futurePct > 0)
  const scores = [2, 3, 2].map(dot => Math.exp(dot / Math.sqrt(2)))
  const expected = Math.round(100 * (scores[0] - scores[1]) / scores.reduce((a, b) => a + b))
  assert.equal(run({ ...settings, cursor: 2 }).outputs.context100, expected)
})

test('one gradient update raises the probability of the observed continuation; a frozen head stays fixed', () => {
  const { run } = experiments['lm-pretrain']
  const start = { initialWeight: 0, steps: 0, probe: 0 }
  assert.equal(run(start).outputs.correctPct, 50)
  assert.deepEqual(run({ ...start, steps: 1 }).outputs, { updates: 1, chargePct: 73, correctPct: 73 })
  assert.equal(run({ ...start, steps: 1, probe: 1 }).outputs.chargePct, 27)
  assert.equal(run(start).outputs.chargePct, 50)
})

test('greedy generation reads the most recent part and can only append END on the second call', () => {
  const { run } = experiments['lm-generate']
  const settings = { ticket: 0, steps: 2, window: 2, polarity: 1 }
  assert.deepEqual(run(settings).outputs, { firstId: 5, finalId: 6, generated: 2 })
  assert.deepEqual(run({ ...settings, ticket: 1 }).outputs, { firstId: 4, finalId: 6, generated: 2 })
  assert.equal(run({ ...settings, steps: 1 }).outputs.finalId, 5)
  assert.equal(run({ ...settings, window: 1 }).outputs.firstId, 4)
})
