import { ProgramError, PythonProgram } from '../engine/python'
import { Values } from '../engine/values'
import type { RunnerObstacle, RunnerTrack } from './types'

export { RunnerClock, RUNNER_TICK_MS } from './runnerTiming'
export const RUNNER_JUMP_TICKS = 24
export const RUNNER_SLIDE_TICKS = 24
export const RUNNER_SPEED = 6
export const RUNNER_GEOMETRY = {
  halfWidth: 8, height: 34, slideHeight: 14, jumpHeight: 52, probeReach: 60,
  crateHeight: 20, beamBottom: 17, beamTop: 82, cellRadius: 6,
} as const
const slowSpeed = 2
const slowDuration = 18

export type RunnerAction = 'run' | 'jump' | 'slide'
export type RunnerInput = { tick: number; action: 'jump' | 'slide' }
export type RunnerDecision = { action: RunnerAction; line?: number }
export type RunnerObservation = {
  tick: number
  grounded: boolean
  sliding: boolean
  floor_ahead: boolean
  low_blocked: boolean
  high_blocked: boolean
}
export type RunnerState = {
  tick: number
  x: number
  y: number
  jumpTick: number
  slideTicks: number
  slowTicks: number
  hits: number
  hitObstacles: number[]
  cells: number[]
  status: 'running' | 'finished' | 'failed'
  reason?: 'gap' | 'damage'
}
export type RunnerRay = {
  sensor: 'low_blocked' | 'high_blocked' | 'floor_ahead'
  x1: number
  y1: number
  x2: number
  y2: number
  hit: 'floor' | 'crate' | 'beam' | null
}
export type RunnerSensors = { state: RunnerObservation; rays: RunnerRay[] }
export type RunnerFrame = {
  before: RunnerState
  after: RunnerState
  sensors: RunnerSensors
  decision: RunnerDecision
  executed: RunnerAction
  collision?: RunnerObstacle['kind']
  collected: number[]
}
export type RunnerRace = { state: RunnerState; frames: RunnerFrame[] }

export function createRunnerState(): RunnerState {
  return { tick: 0, x: 0, y: 0, jumpTick: 0, slideTicks: 0, slowTicks: 0, hits: 0,
    hitObstacles: [], cells: [], status: 'running' }
}

function groundAt(track: RunnerTrack, x: number) {
  return !track.obstacles.some(o => o.kind === 'gap' && x >= o.x && x < o.x + o.width)
}

function solidAtHeight(kind: 'crate' | 'beam', bottom: number, top: number) {
  return kind === 'crate' ? bottom < RUNNER_GEOMETRY.crateHeight && top >= 0
    : top > RUNNER_GEOMETRY.beamBottom && bottom < RUNNER_GEOMETRY.beamTop
}

export function describeRunnerSensors(track: RunnerTrack, runner: RunnerState): RunnerSensors {
  const end = runner.x + RUNNER_GEOMETRY.probeReach
  const floor = groundAt(track, end)
  function horizontal(sensor: 'low_blocked' | 'high_blocked', height: number): RunnerRay {
    const y = runner.y + height
    const x1 = runner.x + RUNNER_GEOMETRY.halfWidth
    const ray: RunnerRay = { sensor, x1, y1: y, x2: end, y2: y, hit: null }
    for (const obstacle of track.obstacles) {
      if (obstacle.kind === 'gap' || obstacle.x + obstacle.width <= x1 || obstacle.x > ray.x2) continue
      if (!solidAtHeight(obstacle.kind, y, y)) continue
      ray.x2 = Math.max(x1, obstacle.x)
      ray.hit = obstacle.kind
    }
    return ray
  }
  const low = horizontal('low_blocked', 8)
  const high = horizontal('high_blocked', runner.slideTicks > 0 ? 12 : 27)
  const floorRay: RunnerRay = { sensor: 'floor_ahead', x1: end, y1: runner.y + 21,
    x2: end, y2: floor ? 0 : -12, hit: floor ? 'floor' : null }
  return {
    state: { tick: runner.tick, grounded: runner.jumpTick === 0 && groundAt(track, runner.x),
      sliding: runner.slideTicks > 0, floor_ahead: floor, low_blocked: low.hit !== null, high_blocked: high.hit !== null },
    rays: [floorRay, low, high],
  }
}

/** One decision before movement, then one fixed physics tick. Rejected commands are never queued. */
export function stepRunner(track: RunnerTrack, before: RunnerState, decision: RunnerDecision,
  sensors = describeRunnerSensors(track, before)): RunnerFrame {
  if (before.status !== 'running') throw new Error('Cannot step a completed race')
  const free = sensors.state.grounded && before.slideTicks === 0
  const executed = free ? decision.action : 'run'
  const jumpStep = before.jumpTick > 0 ? before.jumpTick + 1 : executed === 'jump' ? 1 : 0
  const jumpTick = jumpStep < RUNNER_JUMP_TICKS ? jumpStep : 0
  const slide = executed === 'slide' ? RUNNER_SLIDE_TICKS : before.slideTicks
  const y = Math.round(4 * RUNNER_GEOMETRY.jumpHeight * jumpTick * (RUNNER_JUMP_TICKS - jumpTick) / RUNNER_JUMP_TICKS ** 2)
  const x = Math.min(track.length, before.x + (before.slowTicks ? slowSpeed : RUNNER_SPEED))
  const head = y + (slide > 0 ? RUNNER_GEOMETRY.slideHeight : RUNNER_GEOMETRY.height)
  const after: RunnerState = { ...before, tick: before.tick + 1, x, y, jumpTick, slideTicks: Math.max(0, slide - 1),
    slowTicks: Math.max(0, before.slowTicks - 1) }
  let collision: RunnerFrame['collision']
  if (y === 0 && !groundAt(track, x)) {
    collision = 'gap'
    after.status = 'failed'
    after.reason = 'gap'
  } else {
    const contact = track.obstacles.findIndex((o, index) => o.kind !== 'gap' && !before.hitObstacles.includes(index)
      && x + RUNNER_GEOMETRY.halfWidth > o.x && x - RUNNER_GEOMETRY.halfWidth < o.x + o.width && solidAtHeight(o.kind, y, head))
    if (contact >= 0) {
      collision = track.obstacles[contact].kind
      after.hits++
      after.hitObstacles = [...before.hitObstacles, contact]
      after.slowTicks = slowDuration
      if (after.hits >= track.maxHits) {
        after.status = 'failed'
        after.reason = 'damage'
      }
    }
  }
  const collected: number[] = []
  if (after.status !== 'failed') {
    for (const [index, cell] of track.cells.entries()) {
      if (!before.cells.includes(index) && Math.abs(cell.x - x) <= RUNNER_GEOMETRY.halfWidth + RUNNER_GEOMETRY.cellRadius
        && cell.y + RUNNER_GEOMETRY.cellRadius >= y && cell.y - RUNNER_GEOMETRY.cellRadius <= head) collected.push(index)
    }
    if (collected.length) after.cells = [...before.cells, ...collected]
    if (x === track.length) after.status = 'finished'
  }
  return { before, after, decision, sensors, executed, collision, collected }
}

export function compileRunnerProgram(source: string): (observation: RunnerObservation) => RunnerDecision {
  const values = new Values()
  const program = new PythonProgram(source, values, (name, _args, line) => {
    throw new ProgramError({ code: 'unknownName', detail: name, line })
  }, { stepBudget: 2_000 })
  const decide = program.preparePureFunction('decide')
  return observation => {
    let line = 1
    const { data } = decide([values.fromJson(observation)], returnLine => { line = returnLine })
    if (data !== 'run' && data !== 'jump' && data !== 'slide') {
      throw new ProgramError({ code: 'wrongAnswer', detail: 'decide', line })
    }
    return { action: data, line }
  }
}

function runRace(track: RunnerTrack, decide: (state: RunnerObservation) => RunnerDecision): RunnerRace {
  let state = createRunnerState()
  const frames: RunnerFrame[] = []
  while (state.status === 'running') {
    const sensors = describeRunnerSensors(track, state)
    const frame = stepRunner(track, state, decide(sensors.state), sensors)
    frames.push(frame)
    state = frame.after
  }
  return { state, frames }
}

export function runRunnerProgram(track: RunnerTrack, source: string) {
  return runRace(track, compileRunnerProgram(source))
}

export function runnerActions(frames: readonly RunnerFrame[]): RunnerInput[] {
  return frames.flatMap(({ before, executed }) => executed === 'run' ? [] : [{ tick: before.tick, action: executed }])
}

export function replayRunner(track: RunnerTrack, inputs: readonly RunnerInput[]) {
  const schedule = new Map(inputs.map(input => [input.tick, input.action]))
  return runRace(track, state => ({ action: schedule.get(state.tick) ?? 'run' }))
}

export function exportRunnerCode(inputs: readonly RunnerInput[]): string {
  const lines = ['def decide(state):']
  if (inputs.length) lines.push('    tick = state["tick"]')
  for (const action of ['jump', 'slide'] as const) {
    const ticks = inputs.filter(input => input.action === action).map(input => input.tick)
    // Each literal stays within the interpreter's list limit, even on long tracks.
    for (let start = 0; start < ticks.length; start += 64) {
      const group = ticks.slice(start, start + 64)
      lines.push('    if ' + (group.length === 1 ? 'tick == ' + group[0] : 'tick in [' + group.join(', ') + ']') + ':',
        '        return "' + action + '"')
    }
  }
  lines.push('    return "run"')
  return lines.join('\n')
}

/** Excludes translated names. Gameplay edits invalidate a previous personal shadow. */
export function runnerTrackKey(track: RunnerTrack): string {
  return JSON.stringify([1, track.id, track.length, track.maxHits,
    track.obstacles.map(o => [o.kind, o.x, o.width]), track.cells.map(cell => [cell.x, cell.y])])
}
