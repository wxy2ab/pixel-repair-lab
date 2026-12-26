// What the pages read from the store, always as it is now.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { listBattles, listReels, onShelf, type Reel, type Save } from '../store'

/** Everything that has been put away, the newest first. Null until it is known. */
export function useBattles(): Save[] | null {
  const [list, setList] = useState<Save[] | null>(null)
  useEffect(() => { let gone = false; const look = () => void listBattles().then(all => { if (!gone) setList(all) }), off = onShelf(look); look(); return () => { gone = true; off() } }, [])
  return list
}
export function useReels(): Reel[] | null {
  const [list, setList] = useState<Reel[] | null>(null)
  useEffect(() => { let gone = false; const look = () => void listReels().then(all => { if (!gone) setList(all) }), off = onShelf(look); look(); return () => { gone = true; off() } }, [])
  return list
}
export function useMedia(query: string) {
  const listen = useCallback((turn: () => void) => { const media = matchMedia(query); media.addEventListener('change', turn); return () => media.removeEventListener('change', turn) }, [query]), now = () => matchMedia(query).matches
  return useSyncExternalStore(listen, now, () => false)
}
/** Whoever has asked the machine or the game for less motion. */
export const useStill = (wished: boolean) => useMedia('(prefers-reduced-motion: reduce)') || wished
