import { ProgramError, PythonProgram } from '../engine/python'
import { Values } from '../engine/values'
import type { RunnerLane, RunnerObstacle, RunnerTrack, VerticalRunnerTrack } from './types'

export { RunnerClock, RUNNER_TICK_MS } from './runnerTiming'
export const RUNNER_JUMP_TICKS = 24
export const RUNNER_SLIDE_TICKS = 24
export const RUNNER_SHIFT_TICKS = 6
export const RUNNER_SPEED = 6
export const RUNNER_GEOMETRY = {
  halfWidth: 8, height: 34, slideHeight: 14, jumpHeight: 52, probeReach: 60,
  crateHeight: 20, beamBottom: 17, beamTop: 82, cellRadius: 6,
  laneProbeReach: 96,
} as const
const slowSpeed = 2
const slowDuration = 18

export type RunnerAction = 'run' | 'jump' | 'slide' | 'left' | 'right'
export type RunnerInput = { tick: number; action: Exclude<RunnerAction, 'run'> }
export type RunnerDecision = { action: RunnerAction; line?: number }
type SideObservation = {
  tick: number
  grounded: boolean
  sliding: boolean
  floor_ahead: boolean
  low_blocked: boolean
  high_blocked: boolean
}
type LaneObservation = {
  tick: number
  lane: RunnerLane
  changing: boolean
  left_blocked: boolean
  front_blocked: boolean
  right_blocked: boolean
}
type AbsentKeys<T, U> = { [K in Exclude<keyof T, keyof U>]?: never }
export type RunnerObservation = (SideObservation & AbsentKeys<LaneObservation, SideObservation>)
  | (LaneObservation & AbsentKeys<SideObservation, LaneObservation>)
export type RunnerState = {
  tick: number
  x: number
  y: number
  jumpTick: number
  slideTicks: number
  lane: RunnerLane
  lanePosition: number
  shiftTicks: number
  slowTicks: number
  hits: number
  hitObstacles: number[]
  cells: number[]
  status: 'running' | 'finished' | 'failed'
  reason?: 'gap' | 'damage'
}
export type RunnerRay = {
  sensor: 'low_blocked' | 'high_blocked' | 'floor_ahead' | 'left_blocked' | 'front_blocked' | 'right_blocked'
  x1: number
  y1: number
  x2: number
  y2: number
  hit: 'floor' | 'crate' | 'beam' | 'gap' | 'edge' | null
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
  return { tick: 0, x: 0, y: 0, jumpTick: 0, slideTicks: 0, lane: 1, lanePosition: 1, shiftTicks: 0, slowTicks: 0, hits: 0,
    hitObstacles: [], cells: [], status: 'running' }
}

function groundAt(track: RunnerTrack, x: number) {
  return !track.obstacles.some(o => o.kind === 'gap' && x >= o.x && x < o.x + o.width)
}

function solidAtHeight(kind: 'crate' | 'beam', bottom: number, top: number) {
  return kind === 'crate' ? bottom < RUNNER_GEOMETRY.crateHeight && top >= 0
    : top > RUNNER_GEOMETRY.beamBottom && bottom < RUNNER_GEOMETRY.beamTop
}

function laneSensors(track: VerticalRunnerTrack, runner: RunnerState): RunnerSensors {
  const start = runner.x + RUNNER_GEOMETRY.halfWidth
  function probe(sensor: 'left_blocked' | 'front_blocked' | 'right_blocked', lane: number): RunnerRay {
    if (lane < 0 || lane > 2) {
      return { sensor, x1: start, y1: runner.lanePosition, x2: start, y2: lane < 0 ? -0.5 : 2.5, hit: 'edge' }
    }
    const ray: RunnerRay = { sensor, x1: start, y1: lane, x2: runner.x + RUNNER_GEOMETRY.laneProbeReach, y2: lane, hit: null }
    for (const obstacle of track.obstacles) {
      if (obstacle.lane !== lane || obstacle.x + obstacle.width <= start || obstacle.x > ray.x2) continue
      ray.x2 = Math.max(start, obstacle.x)
      ray.hit = obstacle.kind
    }
    return ray
  }
  const left = probe('left_blocked', runner.lane - 1)
  const front = probe('front_blocked', runner.lane)
  const right = probe('right_blocked', runner.lane + 1)
  return { state: { tick: runner.tick, lane: runner.lane, changing: runner.shiftTicks > 0,
    left_blocked: left.hit !== null, front_blocked: front.hit !== null, right_blocked: right.hit !== null },
    rays: [left, front, right] }
}

export function describeRunnerSensors(track: RunnerTrack, runner: RunnerState): RunnerSensors {
  if (track.orientation === 'vertical') return laneSensors(track, runner)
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

function acceptsManeuver(vertical: boolean, action: unknown): action is RunnerInput['action'] {
  return vertical ? action === 'left' || action === 'right' : action === 'jump' || action === 'slide'
}

export function isRunnerInputAction(track: RunnerTrack, action: unknown): action is RunnerInput['action'] {
  return acceptsManeuver(track.orientation === 'vertical', action)
}

function sideMovement(before: RunnerState, action: RunnerAction, after: RunnerState) {
  const jumpStep = before.jumpTick > 0 ? before.jumpTick + 1 : action === 'jump' ? 1 : 0
  const jumpTick = jumpStep < RUNNER_JUMP_TICKS ? jumpStep : 0
  const slide = action === 'slide' ? RUNNER_SLIDE_TICKS : before.slideTicks
  after.jumpTick = jumpTick
  after.slideTicks = Math.max(0, slide - 1)
  after.y = Math.round(4 * RUNNER_GEOMETRY.jumpHeight * jumpTick * (RUNNER_JUMP_TICKS - jumpTick) / RUNNER_JUMP_TICKS ** 2)
  return after.y + (slide > 0 ? RUNNER_GEOMETRY.slideHeight : RUNNER_GEOMETRY.height)
}

function changeLane(before: RunnerState, action: RunnerAction, after: RunnerState): RunnerAction {
  const offset = action === 'left' ? -1 : action === 'right' ? 1 : 0
  const target = before.lane + offset
  let remaining = before.shiftTicks
  let accepted: RunnerAction = 'run'
  if (remaining === 0 && offset && (target === 0 || target === 1 || target === 2)) {
    after.lane = target
    remaining = RUNNER_SHIFT_TICKS
    accepted = action
  }
  if (remaining > 0) {
    after.lanePosition = remaining === 1 ? after.lane : before.lanePosition + (after.lane - before.lanePosition) / remaining
    after.shiftTicks = remaining - 1
  }
  return accepted
}

function crossesLaneGap(before: RunnerState, after: RunnerState, gap: VerticalRunnerTrack['obstacles'][number]) {
  const farEdge = gap.x + gap.width
  if (after.x < gap.x || before.x >= farEdge) return false
  // A narrow gap can fit between two ticks. Check the part of the move directly over it.
  const travel = after.x - before.x
  const across = after.lanePosition - before.lanePosition
  const enterLane = before.lanePosition + across * Math.max(0, (gap.x - before.x) / travel)
  const exitLane = before.lanePosition + across * Math.min(1, (farEdge - before.x) / travel)
  return Math.min(enterLane, exitLane) < gap.lane + 0.6 && Math.max(enterLane, exitLane) > gap.lane - 0.6
}

/** One decision before movement, then one fixed physics tick. Rejected commands are never queued. */
export function stepRunner(track: RunnerTrack, before: RunnerState, decision: RunnerDecision,
  sensors = describeRunnerSensors(track, before)): RunnerFrame {
  if (before.status !== 'running') throw new Error('Cannot step a completed race')
  const x = Math.min(track.length, before.x + (before.slowTicks ? slowSpeed : RUNNER_SPEED))
  const after: RunnerState = { ...before, tick: before.tick + 1, x,
    slowTicks: Math.max(0, before.slowTicks - 1) }
  let executed: RunnerAction = 'run'
  let fell: boolean
  let contact: number
  let head: number = RUNNER_GEOMETRY.height
  const near = (obstacle: RunnerObstacle) => x + RUNNER_GEOMETRY.halfWidth > obstacle.x
    && x - RUNNER_GEOMETRY.halfWidth < obstacle.x + obstacle.width
  if (track.orientation === 'vertical') {
    executed = changeLane(before, decision.action, after)
    const sameLane = (lane: RunnerLane) => Math.abs(lane - after.lanePosition) < 0.6
    fell = track.obstacles.some(o => o.kind === 'gap' && crossesLaneGap(before, after, o))
    contact = track.obstacles.findIndex((o, index) => o.kind === 'crate' && sameLane(o.lane) && near(o) && !before.hitObstacles.includes(index))
  } else {
    if (sensors.state.grounded && before.slideTicks === 0 && isRunnerInputAction(track, decision.action)) executed = decision.action
    head = sideMovement(before, executed, after)
    fell = after.y === 0 && !groundAt(track, x)
    contact = track.obstacles.findIndex((o, index) => o.kind !== 'gap' && near(o) && !before.hitObstacles.includes(index)
      && solidAtHeight(o.kind, after.y, head))
  }
  let collision: RunnerFrame['collision']
  if (fell) {
    collision = 'gap'
    after.status = 'failed'
    after.reason = 'gap'
  } else if (contact >= 0) {
    collision = track.obstacles[contact].kind
    after.hits++
    after.hitObstacles = [...before.hitObstacles, contact]
    after.slowTicks = slowDuration
    if (after.hits >= track.maxHits) {
      after.status = 'failed'
      after.reason = 'damage'
    }
  }
  const collected: number[] = []
  if (after.status !== 'failed') {
    for (const [index, cell] of track.cells.entries()) {
      if (before.cells.includes(index) || Math.abs(cell.x - x) > RUNNER_GEOMETRY.halfWidth + RUNNER_GEOMETRY.cellRadius) continue
      const touches = 'lane' in cell ? Math.abs(cell.lane - after.lanePosition) <= 0.32
        : cell.y + RUNNER_GEOMETRY.cellRadius >= after.y && cell.y - RUNNER_GEOMETRY.cellRadius <= head
      if (touches) collected.push(index)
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
  return (observation: SideObservation | LaneObservation) => {
    let line = 1
    const { data } = decide([values.fromJson(observation)], returnLine => { line = returnLine })
    if (data === 'run' || acceptsManeuver('lane' in observation, data)) {
      return { action: data, line }
    }
    throw new ProgramError({ code: 'wrongAnswer', detail: 'decide', line })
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
  for (const action of ['jump', 'slide', 'left', 'right'] as const) {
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
  if (track.orientation === 'vertical') return JSON.stringify([1, 'vertical', track.id, track.length, track.maxHits,
    track.obstacles.map(o => [o.kind, o.x, o.width, o.lane]), track.cells.map(cell => [cell.x, cell.lane])])
  return JSON.stringify([1, track.id, track.length, track.maxHits,
    track.obstacles.map(o => [o.kind, o.x, o.width]), track.cells.map(cell => [cell.x, cell.y])])
}
