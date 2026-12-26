// `film.go(33)` fights the battle on to that second, `film.eye({...})` looks at it through a camera, `film.keys([...])` tries out another way for the
// camera. `?left=.36` or `?bottom=.45` leaves room for the menu, as the front page does.
import { rail, type Eye, type Key } from '../../../src/web/minigames/interstellar-defense/lens'
import { BattleView } from '../../../src/web/minigames/interstellar-defense/scene/view'
import { filmOf, framed, openReel, REELS } from '../../../src/web/minigames/interstellar-defense/shell/reel'

const query = new URLSearchParams(location.search), reel = REELS.find(o => o.level === Number(query.get('level') ?? 15))!, canvas = document.querySelector('canvas')!
const session = (await openReel(reel, () => true))!, { battle } = session, view = await BattleView.open(canvas, battle, 0, Number(query.get('quality') ?? 2) as 0 | 1 | 2 | 3)
view.resize(innerWidth, innerHeight, { top: 0, right: 0, bottom: innerHeight * Number(query.get('bottom') ?? 0), left: innerWidth * Number(query.get('left') ?? 0) })
const own = filmOf(reel, battle), draw = (seconds = 0) => view.frame(seconds, seconds, 1)
let eye: Eye | null = null, way: ((t: number) => Eye) | null = null
view.pilot.film = aspect => eye ?? (way ? framed(way(battle.time), aspect) : own(aspect, 1))
const film = {
  battle, view, own,
  /** Every step is drawn, so that smoke and sparks are where they belong. */
  go(t: number) { while (battle.time < t - 1e-6 && !session.over) { session.step(); view.stepped(); view.settle(); draw(1 / 30) } return battle.time },
  eye(next: Eye | null) { eye = next; draw(); draw() },
  keys(keys: readonly Key[]) { way = rail(keys); draw() },
}
Object.assign(window, { film })
draw(); document.title = 'ready'
