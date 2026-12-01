import { useEffect, useRef } from 'react'
import type { GridSnapshot, Scenario } from '../shared/types'
import { playGameSound } from './challengeSound'
import { gridMoveSound } from './gridSounds'

export function useRaceMoveSound(scene: Scenario, frames: readonly { player: GridSnapshot }[] | undefined, step: number) {
  const board = useRef<HTMLElement>(null)
  const cursor = useRef<{ frames: typeof frames; step: number } | undefined>(undefined)
  useEffect(() => {
    const previous = cursor.current
    cursor.current = { frames, step }
    if (!board.current?.isConnected || !frames || previous?.frames !== frames || step !== previous.step + 1) return
    const before = frames[step - 1].player
    const after = frames[step].player
    const cue = after.items.length < before.items.length ? 'pick' : gridMoveSound(scene, before, after)
    if (cue) playGameSound(cue)
  }, [scene, frames, step])
  return board
}
