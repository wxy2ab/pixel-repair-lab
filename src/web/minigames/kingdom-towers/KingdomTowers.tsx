import BattleScreen, { type BattleProps } from '../hero-towers/BattleScreen'
import type { MakeView } from '../hero-towers/battleView'
import { KingdomView } from './battle/view'
import { picture } from './picture'
import './faces.css'

const makeView: MakeView = (canvas, overlay, engine) => new KingdomView(canvas, overlay, engine, { quality: picture() })

/** The battle screen of Hero Towers over a battlefield drawn with Babylon.js. */
export default function KingdomTowers(props: BattleProps) { return <BattleScreen {...props} makeView={makeView} /> }
