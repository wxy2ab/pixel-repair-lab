import KingdomTowers from '../../src/web/minigames/kingdom-towers/KingdomTowers'
import { tx } from '../../src/web/minigames/hero-towers/types'
import type { Edition } from '../hero-towers/edition'
import { useScore } from '../hero-towers/score'
import { Backdrop } from './Backdrop'
import { Logo } from './Logo'
import { PictureButton } from './PictureButton'
import { BossPreview, RewardPreview } from './Showcase'
import './kingdom.css'

export const edition: Edition = {
  name: tx('王国塔防', 'Kingdom Towers'), oath: tx('众塔长明', 'The Towers Stand'),
  Battle: KingdomTowers, BossPreview, RewardPreview, Tools: PictureButton, useScore,
  Title: ({ zh }) => zh ? <Logo/> : <span>Kingdom Towers</span>, Backdrop,
  // The game shelf and this page keep one record of the levels that have been won.
  stages: Object.values(import.meta.glob<{ scenario: number; id: string }>('../../levels/minigames/kingdom-towers/*.json', { eager: true, import: 'default' })),
}
