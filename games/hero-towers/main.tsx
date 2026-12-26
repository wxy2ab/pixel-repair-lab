import type { CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import HeroTowers from '../../src/web/minigames/hero-towers/HeroTowers'
import { tx } from '../../src/web/minigames/hero-towers/types'
import { ENGLISH_LOGO, PORTRAIT } from './art'
import logo from './art/logo.webp'
import { BossPreview } from './BossPreview'
import type { Edition } from './edition'
import { Game } from './Game'
import { RewardPreview } from './RewardPreview'
import { useScore } from './score'
import './painting.css'

const edition: Edition = {
  name: tx('英雄塔防', 'Hero Towers'), oath: tx('烽火之誓', 'Oath of the Beacons'),
  Battle: HeroTowers, BossPreview, RewardPreview, useScore,
  Title: ({ zh }) => zh ? <img src={logo} alt="英雄塔防" draggable="false"/>
    : ENGLISH_LOGO ? <img src={ENGLISH_LOGO} alt="Hero Towers" draggable="false"/> : <span>Hero Towers</span>,
  Backdrop: () => <div className="painting" aria-hidden="true" data-portrait={PORTRAIT ? true : undefined}
    style={PORTRAIT ? {'--portrait':`url(${PORTRAIT})`} as CSSProperties : undefined}/>,
  // Preserve gallery completion IDs when both editions share a browser origin.
  stages: Object.values(import.meta.glob<{scenario:number; id:string}>('../../levels/minigames/hero-towers/*.json',
    { eager:true, import:'default' })),
}
createRoot(document.getElementById('root')!).render(<Game edition={edition}/>)
