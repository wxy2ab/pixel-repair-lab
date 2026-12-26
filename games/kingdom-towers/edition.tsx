import KingdomTowers from '../../src/web/minigames/kingdom-towers/KingdomTowers'
import type { BattleProps } from '../../src/web/minigames/hero-towers/BattleScreen'
import { tx } from '../../src/web/minigames/hero-towers/types'
import type { Edition } from '../hero-towers/edition'
import { Backdrop } from './Backdrop'
import { Logo } from './Logo'
import { EARS, useScore } from './music'
import { PictureButton } from './PictureButton'
import { BossPreview, RewardPreview } from './Showcase'
import './kingdom.css'

/** A battle that the music follows. */
export const Battle = (props: BattleProps) => <KingdomTowers {...props} extras={EARS}/>

export const edition: Edition = {
  name: tx('王国塔防', 'Kingdom Towers'), oath: tx('众塔长明', 'The Towers Stand'),
  Battle, BossPreview, RewardPreview, Tools: PictureButton, useScore,
  Title: ({ zh }) => zh ? <Logo/> : <span>Kingdom Towers</span>, Backdrop,
  // The game shelf and this page keep one record of the levels that have been won.
  stages: Object.values(import.meta.glob<{ scenario: number; id: string }>('../../levels/minigames/kingdom-towers/*.json', { eager: true, import: 'default' })),
}
