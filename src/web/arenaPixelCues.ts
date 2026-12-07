import type { Position } from '../shared/types'
import { arenaShotImpactMs, type ArenaTurnMotion } from './arenaTurnMotion'

export type ArenaPixelCue = Position & {
  effect: 'impact' | 'shield' | 'pickup' | 'spark'
  start: number
  duration: number
}

/** Coordinates and times are taken from the resolved turn in both board views. */
export function arenaPixelCues(turn: ArenaTurnMotion): ArenaPixelCue[] {
  const cues: ArenaPixelCue[] = []
  for (const action of turn.events) {
    if (action.action === 'shoot' && action.targetId && (action.damage || action.absorbed)) {
      const end = action.path?.at(-1)
      if (end) cues.push({ ...end, effect: action.damage ? 'impact' : 'shield',
        start: arenaShotImpactMs(turn, action), duration: turn.impactMs })
    } else if (action.action === 'pick' && action.itemId && !action.blocked) {
      const actor = turn.to.find(actor => actor.id === action.actorId)
      if (actor) cues.push({ x: actor.x, y: actor.y,
        effect: action.buff === 'shield' ? 'shield' : action.buff === 'power' || action.opened?.length ? 'spark' : 'pickup',
        start: 0, duration: Math.min(450, turn.durationMs) })
    }
  }
  return cues
}
