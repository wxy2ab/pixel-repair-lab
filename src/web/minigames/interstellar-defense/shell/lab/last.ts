// What both sides sent most in the last battle, read out of the books at the end of its tape. The battle is not fought again for that.
import { useEffect, useState } from 'react'
import { unitIndex, UNITS } from '../../content'
import { crewWith } from '../../lab'
import type { Snapshot } from '../../snapshot'
import { listReels, tapeOf, type Reel } from '../../store'

/** Kinds of soldiers, by number. */
export interface Last { reel: Reel; own: number; foe: number }

/** Heads sent out by kind, for both sides, or null if the snapshot does not hold them. */
export function sentIn({ parts, nodes }: Pick<Snapshot, 'parts' | 'nodes'>): [number[], number[]] | null {
  const at = (ref: unknown) => { const r = (ref as { r?: unknown } | null | undefined)?.r; return typeof r === 'number' ? nodes[r] as { a?: unknown[]; n?: number; v?: number; d?: ArrayLike<number> } | undefined : undefined }
  const lists = at(parts?.ledger?.sent)?.a?.map(ref => { const flat = at(ref); return flat?.d && flat.n === UNITS.length ? Array.from({ length: flat.n }, (_, k) => Number(flat.d![k] ?? flat.v ?? 0)) : null })
  return lists?.length === 2 && lists[0] && lists[1] ? [lists[0], lists[1]] : null
}
/** The kind of soldier most strength went into, among those a squad can bring along; -1 if there is none. */
export function mostOf(sent: readonly number[], race: string): number {
  let best = -1, most = 0
  sent.forEach((heads, type) => { const { id, power, race: whose } = UNITS[type], worth = heads * power; if (whose === race && worth > most && crewWith(id)?.crew.troops.some(o => unitIndex.get(o.unit) === type)) { most = worth; best = type } })
  return best
}
/** The last battle of the story or a free one that is still on the shelf. Null while nobody knows, and if there is none. */
export function useLast(): Last | null {
  const [last, setLast] = useState<Last | null>(null)
  useEffect(() => {
    let gone = false
    void (async () => {
      for (const reel of (await listReels()).filter(o => o.face.purpose === 'task' || o.face.purpose === 'free').slice(0, 3)) {
        const shot = (await tapeOf(reel.id))?.keys.at(-1), sent = shot && sentIn(shot)
        if (gone) return
        if (!sent) continue
        const own = mostOf(sent[0], reel.face.races[0]), foe = mostOf(sent[1], reel.face.races[1])
        if (own >= 0 && foe >= 0) { setLast({ reel, own, foe }); return }
      }
    })().catch(error => { console.error(error) })
    return () => { gone = true }
  }, [])
  return last
}
