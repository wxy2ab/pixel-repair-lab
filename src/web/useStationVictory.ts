import { useCallback, useEffect, useState } from 'react'
import { stationVictoryDuration } from './station3d/types'

export function useStationVictory() {
  const [victoryAt, setVictoryAt] = useState<number>()
  const celebrate = useCallback(() => setVictoryAt(performance.now()), [])
  const clearVictory = useCallback(() => setVictoryAt(undefined), [])
  useEffect(() => {
    if (victoryAt === undefined) return
    const remaining = Math.max(0, victoryAt + stationVictoryDuration - performance.now())
    const timer = window.setTimeout(() => setVictoryAt(current => current === victoryAt ? undefined : current), remaining)
    return () => window.clearTimeout(timer)
  }, [victoryAt])
  return { victoryAt, celebrate, clearVictory }
}
