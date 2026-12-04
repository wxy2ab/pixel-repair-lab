import type { GridMapRun, Position, Scenario } from '../shared/types'

export function gridTrailAt(scenario: Scenario, run: GridMapRun | undefined, frameIndex: number): Position[] {
  const positions = [scenario.start]
  if (!run) return positions
  let active = 1
  for (let index = 0; index <= frameIndex && index < run.frames.length; index++) {
    const { player, enhanced } = run.frames[index].state
    // A handoff is not a walk between the two robots, even when they are adjacent.
    if (enhanced && enhanced.active !== active) {
      active = enhanced.active
      positions.splice(0, positions.length, player)
      continue
    }
    const last = positions[positions.length - 1]
    if (player.x !== last.x || player.y !== last.y) positions.push(player)
  }
  return positions
}
