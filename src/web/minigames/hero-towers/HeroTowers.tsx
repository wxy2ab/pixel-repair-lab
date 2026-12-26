import BattleScreen, { type BattleProps } from './BattleScreen'
import type { MakeView } from './battleView'
import type { Shapes } from './models'
import { HeroTowersRenderer } from './render'
import shapes from './sculpts.generated.json'
import './faces.css'

export { campaignProof, readTech, type Adventure } from './BattleScreen'
const makeView: MakeView = (canvas, overlay, engine) => new HeroTowersRenderer(canvas, overlay, shapes as unknown as Shapes, engine)

export default function HeroTowers(props: BattleProps) { return <BattleScreen {...props} makeView={makeView} /> }
