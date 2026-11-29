import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mathExperiments } from './modelMath'

test('packing a batch multiplies each recipe row by the same job-count column', () => {
  const settings = { small: 2, large: 3, a: 2, b: 1, c: 1, d: 4 }
  assert.deepEqual(mathExperiments['math-matrix'].run(settings).outputs, { wires: 7, lamps: 14 })
  assert.equal(mathExperiments['math-dot'].run({ blue: 2, amber: 3, blueWeight: 2, amberWeight: -1 }).outputs.score, 1)
})

test('normalizing counts keeps the chance fixed when both colors double', () => {
  const { run } = mathExperiments['math-probability']
  assert.deepEqual(run({ blue: 2, amber: 3 }).outputs, { total: 5, bluePct: 40 })
  assert.deepEqual(run({ blue: 4, amber: 6 }).outputs, { total: 10, bluePct: 40 })
})

test('a gradient step can cross the target while reducing the loss', () => {
  const result = mathExperiments['math-gradient'].run({ weight: 8, target: 4, rate: 1.5 })
  assert.deepEqual(result.outputs, { gradient: 4, newWeight: 2, loss: 2 })
  const figure = result.frames.at(-1)?.figure
  assert.ok(figure?.kind === 'curve')
  assert.ok(figure.points.every(([x, y]) => y === (x - 4) ** 2 / 2))
  assert.ok(figure.markers.some(marker => marker.x === 2 && marker.y === 2))
})

test('opposite ReLU units encode the absolute gap in either battery order', () => {
  for (const [left, right] of [[2, 6], [6, 2], [3, 3]]) {
    const result = mathExperiments['nn-hidden'].run({ left, right, leftGain: 1, rightGain: 1 })
    assert.equal(result.outputs.signal, Math.abs(left - right))
    assert.equal(result.outputs.leftExtra * result.outputs.rightExtra, 0)
  }
})

test('both backprop gradients use the original weights and ReLU blocks a closed path', () => {
  const { run } = mathExperiments['nn-backprop']
  const settings = { x: 1, w: 2, v: 1, target: 4, rate: 0.25, probe: 3 }
  const { outputs } = run(settings)
  const loss = (w: number, v: number) => (v * Math.max(0, w * settings.x) - settings.target) ** 2 / 2
  const h = 0.00001
  assert.ok(Math.abs(outputs.gradW - (loss(2 + h, 1) - loss(2 - h, 1)) / (2 * h)) < 1e-8)
  assert.ok(Math.abs(outputs.gradV - (loss(2, 1 + h) - loss(2, 1 - h)) / (2 * h)) < 1e-8)
  assert.deepEqual([outputs.newW, outputs.newV, outputs.after, outputs.probeOutput], [2.5, 2, 5, 15])
  for (const w of [-1, 0]) {
    const blocked = run({ ...settings, w }).outputs
    assert.equal(Math.abs(blocked.gradW) + Math.abs(blocked.gradV), 0)
    assert.equal(blocked.newW, w)
    assert.equal(blocked.newV, settings.v)
  }
})
