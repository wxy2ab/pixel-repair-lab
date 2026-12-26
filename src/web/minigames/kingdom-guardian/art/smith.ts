// A forge that makes one particular outfit. Pieces of other levels and callings are left out instead of hidden, so that nobody
// drags along what he does not wear, and thin trims get along with fewer corners.
import { Forge, type Gate, type Paint, type Vec } from '../../interstellar-defense/art/forge'

export class Smith extends Forge {
  constructor(far: 0 | 1 | 2, readonly gear: number, readonly calling: number) { super(far) }
  /** Whoever sits on something has his own bones behind those of his mount. */
  first = 0
  override on(bone: number) { return super.on(bone + this.first) }
  /** From one level on, up to another one, and for one calling: 1, 2, or 3 for whoever has none. */
  override only({ gear = 0, rank = 0, until }: Gate, work: () => void) {
    if (this.gear >= gear && (until === undefined || this.gear <= until) && (!rank || (rank === 3 ? !this.calling : this.calling === rank))) work()
    return this
  }
  /** Cloth that blows in the wind from some height on downwards, measured in the space of its bone. */
  hung(y: number, work: () => void) { return super.only({ gear: Math.round((y + 1) * 80) + 1 }, work) }
  override hoop(look: Paint, spot: Vec, r: number, thick: number, o: { round?: number; turn?: Vec; tall?: number; from?: number; to?: number } = {}) {
    const { round = 18, turn, tall = 1, from = 0, to = 1 } = o
    if (to - from < .999 || thick > .035) return super.hoop(look, spot, r, thick, o)
    const h = thick * tall
    return this.turned(look, spot, [[r - thick * .6, -h], [r + thick, -h * .5], [r + thick, h * .5], [r - thick * .6, h]], { round, turn, crease: 1.4 })
  }
}
