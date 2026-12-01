import assert from 'node:assert/strict'
import test from 'node:test'
import type { ArenaFrame } from '../src/shared/advanced'
import { createRunnerState, stepRunner } from '../src/shared/runner'
import type { RunnerTrack } from '../src/shared/types'
import { arenaFrameSounds } from '../src/web/arenaSounds'
import { arenaShotImpactMs } from '../src/web/arenaTurnMotion'
import { runnerFrameSounds } from '../src/web/runnerFrameSounds'

const track: RunnerTrack = { id: 'track', label: { zh: '试跑', en: 'Test' }, length: 200, maxHits: 1, obstacles: [], cells: [] }

test('runner sounds follow accepted jumps, slides and lane changes; incidental input while airborne stays quiet', () => {
  const initial = createRunnerState()
  const jump = stepRunner(track, initial, { action: 'jump' })
  assert.deepEqual(runnerFrameSounds(jump), ['jump'])
  assert.deepEqual(runnerFrameSounds(stepRunner(track, jump.after, { action: 'slide' })), [])
  assert.deepEqual(runnerFrameSounds(stepRunner(track, initial, { action: 'slide' })), ['slide'])
  const lanes: RunnerTrack = { ...track, orientation: 'vertical', obstacles: [], cells: [] }
  const left = stepRunner(lanes, initial, { action: 'left' })
  assert.deepEqual(runnerFrameSounds(left), ['dodge'])
  assert.deepEqual(runnerFrameSounds(stepRunner(lanes, left.after, { action: 'left' })), [])
})

test('a cell at the finish and a lethal crash have distinct audible results', () => {
  const run = { action: 'run' as const }
  const goal = { ...track, length: 6, cells: [{ x: 6, y: 8 }] }
  const finish = stepRunner(goal, createRunnerState(), run)
  assert.deepEqual(runnerFrameSounds(finish), ['pick', 'win'])
  const crash = stepRunner({ ...track, obstacles: [{ x: 8, width: 12, kind: 'crate' }] }, createRunnerState(), run)
  assert.deepEqual(runnerFrameSounds(crash), ['hit', 'lose'])
  assert.deepEqual(runnerFrameSounds(stepRunner(track, { ...createRunnerState(), x: 62 }, run)), ['walk'])
})

test('arena volleys group shots at launch and separate damage, absorption and the final disabling impact', () => {
  const state = { turn: 2, items: [], actors: [{ id: 'robot', x: 2, y: 1, score: 0, hp: 0 }] }
  const events: ArenaFrame['events'] = [
    { actorId: 'player', action: 'shoot', path: [{ x: 1, y: 0 }], targetId: 'robot', damage: 1 },
    { actorId: 'watcher', action: 'shoot', path: [{ x: 1, y: 1 }, { x: 2, y: 1 }], targetId: 'robot', damage: 1 },
    { actorId: 'idler', action: 'shoot', path: [], targetId: 'player', absorbed: 1 },
    { actorId: 'wing', action: 'shoot', path: [] },
  ]
  for (const speed of [0.5, 1, 2] as const) {
    const timing = { fireAtMs: 750 / speed, attackSpeed: speed }
    assert.deepEqual(arenaFrameSounds({ line: 2, state, events }, timing), [
      { at: timing.fireAtMs, cue: 'shoot' },
      { at: arenaShotImpactMs(timing, events[2]), cue: 'guard' },
      { at: arenaShotImpactMs(timing, events[0]), cue: 'hit' },
      { at: arenaShotImpactMs(timing, events[1]), cue: 'intercept' },
    ])
  }
  const frame = { line: 1, state, events: [{ actorId: 'player', action: 'pick', blocked: true }] } satisfies ArenaFrame
  assert.deepEqual(arenaFrameSounds(frame), [{ at: 0, cue: 'blocked' }])
  assert.deepEqual(arenaFrameSounds({ ...frame, events: [{ actorId: 'player', action: 'wait' }] }), [])
})
