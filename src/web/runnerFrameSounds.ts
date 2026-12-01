import type { RunnerFrame } from '../shared/runner'
import type { GameSoundCue } from './challengeSound'

export function runnerFrameSounds(frame: RunnerFrame): GameSoundCue[] {
  const { before, after, executed } = frame
  const cues: GameSoundCue[] = []
  if (executed === 'jump' || executed === 'slide') cues.push(executed)
  else if (executed === 'left' || executed === 'right') cues.push('dodge')

  if (frame.collision) cues.push('hit')
  if (frame.collected.length) cues.push('pick')
  if (after.status === 'failed') cues.push('lose')
  if (after.status === 'finished') cues.push('win')
  // Tie footsteps to distance so that a slowed robot sounds slower too.
  if (!cues.length && !after.y && !before.slideTicks && !after.shiftTicks &&
    Math.floor(before.x / 64) !== Math.floor(after.x / 64)) cues.push('walk')
  return cues
}
