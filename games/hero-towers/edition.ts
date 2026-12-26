import { createContext, useContext, type ComponentType } from 'react'
import type { Locale } from '../../src/shared/types'
import type { BattleProps } from '../../src/web/minigames/hero-towers/BattleScreen'
import type { Reward } from '../../src/web/minigames/hero-towers/rewards'
import type { Text } from '../../src/web/minigames/hero-towers/types'

export type Page = 'home' | 'map' | 'intro' | 'ending' | 'endless' | 'saves' | 'hall' | 'bosses'
export type BossAction = 'idle' | 'attack' | 'cast' | 'transform'
export interface BossPreviewProps {
  kind: string
  phase: 1 | 2
  action: BossAction
  paused: boolean
  overhead: boolean
  locale: Locale
  onPhase?: (phase: 1 | 2) => void
}
/** Where the player is, for whoever chooses the music. */
export interface Scene {
  page: Page
  /** Whether the battle lies in the second half of the campaign, and whether its last wave is on. */
  battle: { late: boolean; last: boolean } | null
  paused: boolean
}
/** What Hero Towers and Kingdom Towers do not share: the battlefield, the title, the music, and every live model outside the battle.
 * The menus, the map, the hall and the boss codex are the same in both. */
export interface Edition {
  name: Text
  /** The line under the title. */
  oath: Text
  Battle: ComponentType<BattleProps>
  /** The name as a picture or as lettering, inside the page's heading. */
  Title: ComponentType<{ zh: boolean }>
  /** Behind all menus. */
  Backdrop: ComponentType<{ page: Page }>
  BossPreview: ComponentType<BossPreviewProps>
  RewardPreview: ComponentType<{ item: Reward; zh: boolean }>
  /** Plays the music that belongs to a scene, and returns its switch. A hook: the page calls it whenever it is drawn. */
  useScore: (scene: Scene) => { enabled: boolean; toggle: () => void }
  /** More round buttons beside those for sound and language. */
  Tools?: ComponentType<{ zh: boolean }>
  /** Levels of the mini-game shelf, so that a win here also counts there. */
  stages: readonly { scenario: number; id: string }[]
}
export const EditionContext = createContext<Edition | null>(null)
export const useEdition = () => useContext(EditionContext)!
