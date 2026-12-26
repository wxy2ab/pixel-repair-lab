import { useState } from 'react'
import BattleScreen, { type BattleProps } from '../hero-towers/BattleScreen'
import type { MakeView } from '../hero-towers/battleView'
import type { ExtraMaker } from './battle/extra'
import { KingdomView } from './battle/view'
import { picture } from './picture'
import './faces.css'

/** The battle screen of Hero Towers over a battlefield drawn with Babylon.js. `extras` sit in every battle and see what the picture sees. */
export default function KingdomTowers({ extras, ...props }: BattleProps & { extras?: readonly ExtraMaker[] }) {
  const [makeView] = useState((): MakeView => (canvas, overlay, engine) => new KingdomView(canvas, overlay, engine, { quality: picture(), extras }))
  return <BattleScreen {...props} makeView={makeView} />
}
