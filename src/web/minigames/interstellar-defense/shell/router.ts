// Where one is in the game. It stands in the address, so that the back button of a phone leads one page back and a page that is loaded
// anew comes up where it was.
import { useCallback, useEffect, useState } from 'react'
import type { SceneId } from '../story/types'
import { TALES } from '../levels'
import { TASKS } from '../tasks'
import type { RaceId } from '../types'

export type Shelf = 'codex' | 'honours' | 'story' | 'reports' | 'lab'
export const SHELVES: readonly Shelf[] = ['codex', 'honours', 'story', 'reports', 'lab']
export type Chapter = RaceId | 'lessons' | 'gate'
const CHAPTERS: readonly string[] = [...TALES.map(tale => tale.race), 'lessons', 'gate']
export type Route =
  | { at: 'home' | 'free' | 'watch' | 'endless' | 'options' | 'saves' | 'battle' }
  /** `task` is the one that is looked at. */
  | { at: 'map'; chapter?: Chapter; task?: number }
  | { at: 'archive'; shelf: Shelf; id?: string }
  | { at: 'scene'; id: SceneId }

export function write(route: Route): string {
  switch (route.at) {
    case 'home': return ''
    case 'map': return '#map' + (route.task ? '/' + route.task : route.chapter ? '/' + route.chapter : '')
    case 'archive': return '#archive/' + route.shelf + (route.id ? '/' + encodeURIComponent(route.id) : '')
    case 'scene': return '#scene/' + route.id
    default: return '#' + route.at
  }
}
/** An address may have been cut short on its way. */
const plain = (text: string) => { try { return decodeURIComponent(text) } catch { return '' } }
export function read(hash: string): Route {
  const [at, one = '', two = ''] = hash.replace(/^#/, '').split('/')
  switch (at) {
    case 'map': return TASKS.includes(Number(one)) ? { at, task: Number(one) } : CHAPTERS.includes(one) ? { at, chapter: one as Chapter } : { at }
    case 'archive': return { at, shelf: SHELVES.includes(one as Shelf) ? one as Shelf : 'codex', ...plain(two) && { id: plain(two) } }
    case 'scene': return { at, id: one as SceneId }
    case 'free': case 'watch': case 'endless': case 'options': case 'saves': case 'battle': return { at }
    default: return { at: 'home' }
  }
}
export interface Way { route: Route; /** On to another page. */ go: (route: Route) => void; /** Another page in the place of this one: the back button does not come back here. */ swap: (route: Route) => void; back: () => void }
/** What the address asks for besides the page. A battle it asks for is asked for once: whoever has gone on to another page and loads that anew stays there. */
function asking(next: Route) {
  const query = new URLSearchParams(location.search)
  if (next.at === 'battle' || !query.has('level')) return location.search
  query.delete('level')
  return query.size ? '?' + query : ''
}
export function useRoute(): Way {
  const [route, setRoute] = useState<Route>(() => read(location.hash))
  useEffect(() => { const turn = () => setRoute(read(location.hash)); window.addEventListener('popstate', turn); window.addEventListener('hashchange', turn); return () => { window.removeEventListener('popstate', turn); window.removeEventListener('hashchange', turn) } }, [])
  const put = useCallback((next: Route, how: 'pushState' | 'replaceState') => { history[how]({ inside: true }, '', location.pathname + asking(next) + write(next)); setRoute(next); window.scrollTo(0, 0) }, [])
  const go = useCallback((next: Route) => put(next, 'pushState'), [put]), swap = useCallback((next: Route) => put(next, 'replaceState'), [put])
  /** Whoever came straight to a page has nothing behind it but the front page. */
  const back = useCallback(() => { if ((history.state as { inside?: boolean } | null)?.inside) history.back(); else put({ at: 'home' }, 'replaceState') }, [put])
  return { route, go, swap, back }
}
