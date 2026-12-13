import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { validateLevel } from '../src/shared/validate'
import { runTraining } from '../src/shared/workshops/training'
import type { WorkshopLevel } from '../src/shared/workshops/types'

const levels = new URL('../levels/', import.meta.url)
const setup = { gates: 3, policy: 2, rounds: 128, discount: 90, explore: 50, quota: 0 }

test('training course has two bilingual topics with playable lessons and a separate assessment', () => {
  const files = readdirSync(levels).filter(name => /^95\d\d-training-.*\.json$/.test(name)).sort()
  const stages: string[] = []
  for (const file of files) {
    const definition = JSON.parse(readFileSync(new URL(file, levels), 'utf8'))
    assert.deepEqual(validateLevel(definition).issues, [], file)
    stages.push(definition.stage)
    if (definition.kind !== 'workshop') continue
    const { workshop: { initial, solution } } = definition as WorkshopLevel
    if (solution) {
      assert.equal(runTraining(initial).passed, false, file)
      assert.equal(runTraining({ ...initial, ...solution }).passed, true, file)
    }
  }
  const topic = ['explain', 'demo', 'exercise', 'exercise']
  assert.deepEqual(stages, [...topic, ...topic, 'challenge'])
})

test('the same held-out orders compare a frozen Q table, random choice and greedy parking', () => {
  const run = runTraining(setup)
  assert.deepEqual(runTraining(setup), run)
  const final = run.frames.at(-1)!
  assert.deepEqual(final.scores, [1, 0, 4])
  assert.deepEqual(final.moves.map(move => move.action), final.route)
  assert.equal(final.moves.at(-1)!.reward, 12)
  for (const frame of run.frames) {
    assert.equal(frame.route.filter(Boolean).length % 2, frame.phase === 'test' ? 0 : 1)
    assert.ok(frame.moves.every(move => Boolean(move.update) === (frame.phase === 'train')))
  }
  const greedy = runTraining({ ...setup, policy: 1 })
  assert.deepEqual(greedy.frames.at(-1)!.scores, final.scores)
  assert.equal(greedy.frames.at(-1)!.moves[0].reward, 2)
  assert.equal(greedy.passed, false)
})

test('the trace updates the chosen action using half a TD step, with zero bootstrap on terminal actions', () => {
  const { frames } = runTraining(setup)
  for (const frame of frames.filter(f => f.phase === 'train')) {
    const move = frame.moves.at(-1)!
    const { next, value } = move.update!
    if (move.reward !== -1) assert.equal(next, 0)
    const old = move.estimates[move.action]
    assert.equal(value, old + 0.5 * (move.reward + 0.9 * next - old))
  }
})

test('short training, zero exploration and a small discount lead to different failures on the night shift', () => {
  const final = { ...setup, gates: 5, rounds: 1024, quota: 5, explore: 75 }
  const pass = runTraining(final)
  assert.equal(pass.passed, true)
  assert.equal(pass.frames.at(-1)!.scores![2], 16)
  assert.equal(runTraining({ ...final, rounds: 0 }).passed, false)
  assert.equal(runTraining({ ...final, explore: 0 }).frames.at(-1)!.deliveries, 0)
  assert.equal(runTraining({ ...final, discount: 50 }).frames.at(-1)!.scores![2], 0)
  const alwaysRandom = runTraining({ ...final, explore: 100 })
  assert.equal(alwaysRandom.frames.at(-1)!.scores![2], 16)
  assert.equal(alwaysRandom.passed, false)
})

test('invalid training requests are rejected before allocating simulation data', () => {
  const invalid: Record<string, number>[] = [
    { gates: 31 }, { rounds: 2049 }, { discount: -1 }, { policy: 0.5 }, { explore: 101 }, { quota: NaN }, { extra: 0 },
  ]
  for (const override of invalid) {
    assert.throws(() => runTraining({ ...setup, ...override }), /Invalid training/)
  }
  assert.throws(() => runTraining({}), /Invalid training/)
})
