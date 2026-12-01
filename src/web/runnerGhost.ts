import { isRunnerInputAction, replayRunner, runnerTrackKey, type RunnerInput } from '../shared/runner'
import type { RunnerTrack } from '../shared/types'
import { writeGameStorage } from './progressStorage'

type SavedGhost = { course: string; inputs: RunnerInput[] }
export type RunnerGhost = ReturnType<typeof replayRunner>

function readShelf(levelId: string): Record<string, unknown> {
  try {
    const raw = localStorage.getItem('pixel-repair-lab:runner-ghost:' + levelId)
    if (!raw || raw.length > 1_600_000) return {}
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}
  } catch { return {} }
}

export function lastRunnerGhost(levelId: string, track: RunnerTrack): RunnerGhost | undefined {
  const shelf = readShelf(levelId)
  if (!Object.hasOwn(shelf, track.id)) return
  const record = shelf[track.id] as Partial<SavedGhost> | null
  if (!record || record.course !== runnerTrackKey(track) || !Array.isArray(record.inputs)) return
  // Every accepted action moves the robot forward, even after a collision.
  if (record.inputs.length > track.length || !record.inputs.every((input, index, all) =>
    input && Number.isSafeInteger(input.tick) && input.tick >= 0 && input.tick < track.length
    && (!index || all[index - 1].tick < input.tick) && isRunnerInputAction(track, input.action))) return
  const ghost = replayRunner(track, record.inputs)
  if (ghost.state.status === 'finished') return ghost
}

export function saveRunnerGhost(levelId: string, track: RunnerTrack, inputs: RunnerInput[]) {
  const shelf = readShelf(levelId)
  const entry: SavedGhost = { course: runnerTrackKey(track), inputs }
  try {
    writeGameStorage('pixel-repair-lab:runner-ghost:' + levelId, JSON.stringify({ ...shelf, [track.id]: entry }))
  } catch { /* The current page can still race its in-memory recording. */ }
}
