import assert from 'node:assert/strict'
import test from 'node:test'
import { runReaction } from '../src/shared/workshops/reaction'

const water = { recipe: 0, left: 2, oxygen: 1, product: 2 }
const order = { ...water, stock: 8, gas: 4, target: 6, yieldPct: 75 }

test('each formula requires conservation and the simplest integer ratio', () => {
  for (const recipe of [0, 1, 2, 3]) {
    const coefficients = recipe < 2 ? water : { left: 4, oxygen: 3, product: 2 }
    const run = runReaction({ ...coefficients, recipe })
    assert.equal(run.passed, true)
    assert.ok(run.frames.at(-1)!.counts.every(([a, b]) => a === b))
    assert.equal(runReaction({ ...coefficients, recipe, product: 1 }).passed, false)
  }
  const doubled = runReaction({ recipe: 0, left: 4, oxygen: 2, product: 4 })
  assert.equal(doubled.passed, false)
  assert.deepEqual(doubled.frames.at(-1)!.counts, [[8, 8], [4, 4]])
  assert.match(doubled.feedback.en, /Divide/)
})

test('the limiting reactant caps output before collection losses', () => {
  const run = runReaction(order)
  assert.equal(run.passed, true)
  assert.deepEqual(run.frames.at(-1)!.output, { theory: 8, collected: 6, stockLeft: 0, gasLeft: 0 })
  assert.equal(runReaction({ ...order, target: 8 }).passed, false)
  for (const [stock, gas] of [[10, 4], [8, 6]]) {
    const surplus = runReaction({ ...order, stock, gas })
    assert.equal(surplus.passed, false)
    assert.deepEqual(surplus.frames.at(-1)!.output, { theory: 8, collected: 6, stockLeft: stock - 8, gasLeft: gas - 4 })
  }
  const fractional = runReaction({ ...order, stock: 5 })
  assert.deepEqual(fractional.frames.at(-1)!.output, { theory: 5, collected: 3.75, stockLeft: 0, gasLeft: 1.5 })
  assert.equal(runReaction({ ...order, left: 1 }).frames.at(-1)!.output, undefined)
})

test('reject unknown formulas, missing supplies, and invalid quantities', () => {
  assert.throws(() => runReaction({ ...water, stock: 2 }))
  const invalidSettings: Record<string, number>[] = [{ recipe: 4 }, { left: -1 }, { oxygen: 0 }, { product: 2.5 },
    { stock: Infinity }, { yieldPct: 101 }, { target: 0 }, { other: 1 }]
  for (const invalid of invalidSettings) {
    assert.throws(() => runReaction({ ...order, ...invalid }))
  }
})
