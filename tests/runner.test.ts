import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ProgramError } from '../src/engine/python'
import {
  compileRunnerProgram, createRunnerState, describeRunnerSensors, exportRunnerCode, replayRunner, runnerActions,
  RunnerClock, runnerTrackKey, runRunnerProgram, stepRunner, type RunnerFrame, type RunnerInput,
} from '../src/shared/runner'
import type { RunnerTrack } from '../src/shared/types'

const track: RunnerTrack = {
  id: 'workshop', label: { zh: '维修站', en: 'Workshop' }, length: 1080, maxHits: 2,
  obstacles: [{ kind: 'crate', x: 240, width: 32 }, { kind: 'beam', x: 480, width: 40 }, { kind: 'gap', x: 810, width: 54 }],
  cells: [{ x: 252, y: 63 }, { x: 496, y: 9 }, { x: 838, y: 68 }],
}
const strategy = [
  'def decide(state):',
  '    if not state["floor_ahead"] or state["low_blocked"]:',
  '        return "jump"',
  '    if state["high_blocked"]:',
  '        return "slide"',
  '    return "run"',
].join('\n')

test('the sensor rays hit visible geometry and report only the current observation to Python', () => {
  const sensorsAt = (x: number) => describeRunnerSensors(track, { ...createRunnerState(), x })
  const floor = sensorsAt(750)
  assert.equal(floor.state.floor_ahead, false)
  assert.deepEqual(floor.rays[0], { sensor: 'floor_ahead', x1: 810, x2: 810, y1: 21, y2: -12, hit: null })
  assert.equal(sensorsAt(749).state.floor_ahead, true)
  const crate = sensorsAt(180)
  assert.equal(crate.rays.find(ray => ray.sensor === 'low_blocked')?.x2, 240)
  assert.equal(crate.rays.find(ray => ray.sensor === 'low_blocked')?.hit, 'crate')
  assert.equal(crate.state.high_blocked, false)
  const beam = sensorsAt(420)
  assert.equal(beam.state.low_blocked, false)
  assert.equal(beam.rays.find(ray => ray.sensor === 'high_blocked')?.hit, 'beam')
  assert.deepEqual(Object.keys(beam.state).sort(), ['floor_ahead', 'grounded', 'high_blocked', 'low_blocked', 'sliding', 'tick'])
  assert.throws(() => runRunnerProgram(track, 'def decide(state):\n    return state["obstacles"]'), ProgramError)
})

test('collisions capture pre-movement beams and the actual return line, slow one contact once and stop at the hit limit', () => {
  const badPolicy = 'def decide(state):\n    if state["low_blocked"]:\n        return "jump"\n    return "run"'
  const race = runRunnerProgram({ ...track, maxHits: 1 }, badPolicy)
  const hit = race.frames.at(-1)!
  assert.equal(race.state.status, 'failed')
  assert.equal(race.state.reason, 'damage')
  assert.equal(hit.collision, 'beam')
  assert.equal(hit.sensors.state.high_blocked, true)
  assert.equal(hit.sensors.state.low_blocked, false)
  assert.deepEqual(hit.decision, { action: 'run', line: 4 })
  assert.equal(hit.before.hits, 0)
  assert.equal(hit.after.hits, 1)

  const withGrace = { ...track, obstacles: [track.obstacles[1]] }
  const slowed = replayRunner(withGrace, [])
  const clear = runRunnerProgram(withGrace, strategy)
  assert.equal(slowed.state.status, 'finished')
  assert.equal(slowed.frames.filter(f => f.collision).length, 1)
  assert.ok(slowed.state.tick > clear.state.tick)
  const fall = replayRunner({ ...track, obstacles: [track.obstacles[2]] }, [])
  assert.equal(fall.state.reason, 'gap')
  assert.equal(fall.frames.at(-1)?.collision, 'gap')
})

test('both maneuvers last 24 ticks; pressing another button in the air or mid-slide does not buffer it', () => {
  for (const action of ['jump', 'slide'] as const) {
    const race = replayRunner({ ...track, length: 210, obstacles: [], cells: [] }, [
      { tick: 0, action }, { tick: 1, action: 'slide' }, { tick: 23, action: 'jump' }, { tick: 25, action: 'jump' },
    ])
    assert.deepEqual(runnerActions(race.frames), [{ tick: 0, action }, { tick: 25, action: 'jump' }])
    assert.ok(action === 'jump' ? race.frames[11].after.y === 52 : race.frames[11].after.slideTicks > 0)
    assert.equal(race.frames[23].after.jumpTick, 0)
    assert.equal(race.frames[23].after.slideTicks, 0)
    assert.equal(race.frames[24].after.y, 0)
    assert.equal(race.frames[24].executed, 'run')
  }
})

test('manual moves, exported editable Python and the shadow replay match at every tick, including misses and slowdowns', () => {
  const noGap = { ...track, obstacles: track.obstacles.slice(0, 2) }
  const manual = replayRunner(noGap, [{ tick: 1, action: 'jump' }, { tick: 2, action: 'slide' }, { tick: 82, action: 'slide' }])
  const accepted = runnerActions(manual.frames)
  assert.equal(accepted.length, 2)
  assert.equal(manual.state.hits, 1)
  assert.equal(manual.state.status, 'finished')
  const python = runRunnerProgram(noGap, exportRunnerCode(accepted))
  const ghost = replayRunner(noGap, accepted)
  assert.deepEqual(python.frames.map(f => f.after), manual.frames.map(f => f.after))
  assert.deepEqual(ghost.frames.map(f => f.after), manual.frames.map(f => f.after))
  assert.deepEqual(runnerActions(python.frames), accepted)
  assert.deepEqual(runRunnerProgram(track, exportRunnerCode([])).state, replayRunner(track, []).state)
  assert.notEqual(runnerTrackKey(noGap), runnerTrackKey(track))
  assert.equal(runnerTrackKey(noGap), runnerTrackKey({ ...noGap, label: { zh: '甲', en: 'A' } }))
})

test('render frame cadence never changes tick count, landing, score or finishing time', () => {
  const baseline = runRunnerProgram(track, strategy)
  assert.equal(baseline.state.hits, 0)
  assert.equal(baseline.state.cells.length, 3)
  const schedule = new Map(runnerActions(baseline.frames).map(input => [input.tick, input.action]))
  for (const hz of [30, 60, 120, 144]) {
    const clock = new RunnerClock()
    let state = createRunnerState()
    const frames: RunnerFrame[] = []
    let ticks = 0
    for (let refresh = 0; refresh < 8 * hz; refresh++) {
      const count = clock.advance(1000 / hz)
      ticks += count
      for (let i = 0; i < count && state.status === 'running'; i++) {
        const frame = stepRunner(track, state, { action: schedule.get(state.tick) ?? 'run' })
        state = frame.after
        frames.push(frame)
      }
    }
    assert.equal(ticks, 200)
    assert.deepEqual(frames.map(frame => frame.after), baseline.frames.map(frame => frame.after))
  }
})

test('compiled Python is bounded per decision, reports its line, and large valid schedules stay within list limits', () => {
  const observation = describeRunnerSensors(track, createRunnerState()).state
  const bad = compileRunnerProgram('def decide(state):\n    return "dance"')
  assert.throws(() => bad(observation), (error: unknown) => error instanceof ProgramError && error.issue.line === 2)
  const loop = compileRunnerProgram('def decide(state):\n    while True:\n        x = 1')
  assert.throws(() => loop(observation), (error: unknown) => error instanceof ProgramError && error.issue.code === 'limit')
  assert.throws(() => compileRunnerProgram('from network import send\ndef decide(state):\n    return "run"'), ProgramError)
  const schedule: RunnerInput[] = Array.from({ length: 135 }, (_, index) => ({ tick: index * 30, action: 'jump' }))
  const replayCode = compileRunnerProgram(exportRunnerCode(schedule))
  assert.equal(replayCode({ ...observation, tick: 4020 }).action, 'jump')
  assert.equal(replayCode({ ...observation, tick: 4021 }).action, 'run')
})
