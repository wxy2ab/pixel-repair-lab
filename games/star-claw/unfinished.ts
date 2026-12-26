import { useEffect, useState } from 'react'
import { listSaves, trouble, type Save } from './store'

/** The battle that broke off in the middle and saved itself: the last free one, or the last one of a level. Null while nobody has looked yet. */
export function useUnfinished(kind: 'level' | 'free', n?: number): Save | null {
  const [save, setSave] = useState<Save | null>(null)
  useEffect(() => {
    let gone = false
    void listSaves().catch(() => [] as Save[]).then(all => { if (!gone) setSave(all.find(({ slot, order }) => slot === `auto:${kind}` && (order.kind !== 'level' || order.n === n)) ?? null) })
    return () => { gone = true }
  }, [kind, n])
  return save && !trouble(save) ? save : null
}
