// Where the player is, and what every page gets handed.
import type { Locale } from '../../src/shared/types'
import type { RaceId } from '../../src/web/minigames/star-claw/types'
import type { Report } from './chronicle'
import type { Save } from './store'
import type { Front, Order } from './war'

export type Route =
  | { page: 'home' } | { page: 'free' } | { page: 'settings' } | { page: 'saves' } | { page: 'watch' } | { page: 'codex' } | { page: 'honours' } | { page: 'expedition' }
  | { page: 'campaign'; race?: RaceId; n?: number }
  | { page: 'brief'; n: number }
  | { page: 'play'; front: Front }
  | { page: 'review'; report: Report; /** Looked up later, not right after the battle. */ old?: boolean }
export type PageId = Route['page']
export interface PageProps {
  locale: Locale
  go: (route: Route) => void
  /** One step back, to wherever this page belongs. */
  back: () => void
  /** Begins a battle right away. */
  start: (order: Order) => void
  /** Takes a battle up again where it was saved. */
  load: (save: Save) => void
}
/** Picks the words of the present language. */
export const words = (locale: Locale) => (zh: string, en: string) => locale === 'zh' ? zh : en
