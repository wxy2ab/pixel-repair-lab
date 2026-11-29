import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ProgramError } from '../src/engine/python'
import type { RunnerLevel, VerticalRunnerTrack } from '../src/shared/types'
import {
  compileRunnerProgram, createRunnerState, describeRunnerSensors, exportRunnerCode, replayRunner, runnerActions,
  runnerTrackKey, runRunnerProgram, stepRunner, RUNNER_SHIFT_TICKS,
} from '../src/shared/runner'
import { validateLevel } from '../src/shared/validate'

const vertical: VerticalRunnerTrack = {
  id: 'yard', label: { zh: '分拣场', en: 'Yard' }, orientation: 'vertical', length: 510, maxHits: 2,
  obstacles: [{ kind: 'crate', lane: 1, x: 144, width: 30 }, { kind: 'gap', lane: 0, x: 306, width: 48 }],
  cells: [{ x: 180, lane: 0 }, { x: 300, lane: 1 }],
}

test('one swipe moves one lane in six ticks; a second input during a move and an input beyond the edge are ignored', () => {
  const race = replayRunner({ ...vertical, obstacles: [] }, [
    { tick: 0, action: 'left' }, { tick: 1, action: 'right' }, { tick: 6, action: 'left' }, { tick: 7, action: 'right' },
  ])
  const move = race.frames.slice(0, RUNNER_SHIFT_TICKS)
  assert.equal(move[0].before.lane, 1)
  assert.equal(move[0].after.lane, 0)
  for (const frame of move) assert.ok(frame.after.lanePosition < frame.before.lanePosition)
  assert.equal(move.at(-1)?.after.lanePosition, 0)
  assert.equal(move.at(-1)?.after.shiftTicks, 0)
  assert.deepEqual(runnerActions(race.frames), [{ tick: 0, action: 'left' }, { tick: 7, action: 'right' }])
  const edge = race.frames[6].sensors
  assert.equal(edge.state.left_blocked, true)
  assert.equal(edge.rays[0].hit, 'edge')
  assert.equal(race.state.lanePosition, 1)
})

test('lane probes only reveal current reachable lanes; moving late still collides partway through the change', () => {
  const start = createRunnerState()
  const observation = describeRunnerSensors(vertical, { ...start, x: 48 })
  assert.deepEqual(observation.state, { tick: 0, lane: 1, changing: false, left_blocked: false, front_blocked: true, right_blocked: false })
  assert.deepEqual(observation.rays[1], { sensor: 'front_blocked', x1: 56, x2: 144, y1: 1, y2: 1, hit: 'crate' })
  assert.equal(describeRunnerSensors(vertical, { ...start, x: 47 }).state.front_blocked, false)
  assert.equal(describeRunnerSensors(vertical, { ...start, x: 210 }).rays[0].hit, 'gap')
  const hit = stepRunner(vertical, { ...start, x: 132 }, { action: 'left', line: 3 })
  assert.equal(hit.collision, 'crate')
  assert.equal(hit.after.hits, 1)
  assert.ok(hit.after.lanePosition > 0.5)
  assert.equal(hit.decision.line, 3)
  assert.equal(stepRunner(vertical, hit.after, { action: 'run' }).collision, undefined)
  const fall = replayRunner(vertical, [{ tick: 8, action: 'left' }]).frames.at(-1)!
  assert.equal(fall.after.reason, 'gap')
  assert.equal(fall.sensors.state.front_blocked, true)
  const narrowGap: VerticalRunnerTrack = { ...vertical, obstacles: [{ kind: 'gap', x: 2, width: 1, lane: 1 }] }
  assert.equal(stepRunner(narrowGap, start, { action: 'run' }).collision, 'gap')
  for (const source of ['return state["obstacles"]', 'return state["floor_ahead"]', 'return "jump"']) {
    assert.throws(() => compileRunnerProgram('def decide(state):\n    ' + source)(observation.state), ProgramError)
  }
})

test('the three lane courses and all layouts clear with one local sensor policy and reproduce via export and shadow', () => {
  for (const file of ['7904-runner-switchyard', '7905-runner-canal-weave', '7906-runner-night-freight']) {
    const level: RunnerLevel = JSON.parse(readFileSync(new URL('../levels/' + file + '.json', import.meta.url), 'utf8'))
    assert.deepEqual(validateLevel(level).issues, [])
    for (const track of level.tracks) {
      assert.equal(track.orientation, 'vertical')
      const race = runRunnerProgram(track, level.solutionCode)
      assert.equal(race.state.status, 'finished')
      assert.equal(race.state.hits, 0)
      const inputs = runnerActions(race.frames)
      assert.ok(inputs.some(({ action }) => action === 'left') && inputs.some(({ action }) => action === 'right'))
      const python = runRunnerProgram(track, exportRunnerCode(inputs))
      assert.deepEqual(python.frames.map(frame => frame.after), race.frames.map(frame => frame.after))
      assert.deepEqual(replayRunner(track, inputs).state, race.state)
      if (file === '7905-runner-canal-weave') {
        const detour = level.solutionCode.replace('def decide(state):', 'def decide(state):\n    if state["tick"] == 128:\n        return "right"')
        const bonus = runRunnerProgram(track, detour)
        assert.equal(bonus.state.hits, 0)
        assert.equal(bonus.state.cells.length, track.cells.length)
      }
    }
  }
})

test('configuration distinguishes lanes from heights; track signatures preserve old horizontal shadows', () => {
  const level: RunnerLevel = JSON.parse(readFileSync(new URL('../levels/7904-runner-switchyard.json', import.meta.url), 'utf8'))
  const issues = (track: unknown) => validateLevel({ ...level, tracks: [track] }).issues
  assert.ok(issues({ ...vertical, obstacles: [{ kind: 'gap', x: 40, width: 30 }] }).length)
  assert.ok(issues({ ...vertical, obstacles: [{ kind: 'beam', x: 40, width: 30, lane: 0 }] }).length)
  assert.ok(issues({ ...vertical, cells: [{ x: 80, lane: 3 }] }).length)
  assert.ok(issues({ ...vertical, cells: [{ x: 80, y: 8 }] }).length)
  assert.ok(issues({ ...vertical, orientation: 'horizontal' }).length)
  assert.notEqual(runnerTrackKey(vertical), runnerTrackKey({ ...vertical, cells: [{ x: 180, lane: 1 as const }] }))
  const horizontal = { id: 'old', label: vertical.label, maxHits: 2, length: 150, obstacles: [], cells: [{ x: 80, y: 8 }] }
  assert.equal(runnerTrackKey(horizontal), '[1,"old",150,2,[],[[80,8]]]')
  assert.equal(runnerTrackKey(horizontal), runnerTrackKey({ ...horizontal, orientation: 'horizontal' }))
})
