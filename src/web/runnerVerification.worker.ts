import { ProgramError } from '../engine/python'
import { runRunnerProgram } from '../shared/runner'
import type { RunnerTrack, RunIssue } from '../shared/types'

export type RunnerVerification = {
  trackId: string; finished: boolean; tick: number; cells: number
  reason?: 'gap' | 'damage'; issue?: RunIssue
}

self.onmessage = ({ data }: MessageEvent<{ tracks: RunnerTrack[]; source: string }>) => {
  for (const track of data.tracks) {
    let result: RunnerVerification
    try {
      const { state } = runRunnerProgram(track, data.source)
      result = { trackId: track.id, finished: state.status === 'finished', tick: state.tick, cells: state.cells.length, reason: state.reason }
    } catch (error) {
      result = { trackId: track.id, finished: false, tick: 0, cells: 0,
        issue: error instanceof ProgramError ? error.issue : { code: error instanceof RangeError ? 'limit' : 'internal' } }
    }
    self.postMessage(result)
  }
}
