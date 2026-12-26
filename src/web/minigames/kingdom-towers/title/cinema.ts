// The eye of the title page: it stands low beside the road, breathes a little, follows the pointer and trembles when shells come down.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Point } from '../../hero-towers/types'
import { Eye } from '../scene/eye'
import type { Stage } from '../scene/stage'
import { VIEW } from './field'

const { atan, sin, exp, tan, max, min } = Math
export class Cinema extends Eye {
  /** Where the pointer is, from -1 to 1. */
  readonly pointer = { x: 0, y: 0 }; calm = false
  private px = 0; private py = 0; private clock = 0; private readonly spot = new Vector3(); private aside = 0; private above = 0; private fov: number = VIEW.fov
  constructor(private readonly lens: Stage, map: { width: number; height: number }) { super(lens, map) }
  /** The menu lies on the left of a broad page and below on a tall one; the fight keeps to the free part. */
  override resize(width: number, height: number) {
    super.resize(width, height); const aspect = this.width / this.height, tall = aspect < 1.2; this.fov = tall ? max(VIEW.fov, min(1.2, 2 * atan(.37 / aspect))) : VIEW.fov * (aspect > 2 ? max(.72, 2 / aspect) : 1)
    this.aside = tall ? 0 : min(.42, .34 * min(1.2, aspect / 1.5)); this.above = tall ? .3 : 0; this.scale = this.height / 2 / tan(this.fov / 2); this.distance = 15
  }
  override frame(dt: number, _hero: Point | null, trauma: number) {
    this.clock += dt; const k = 1 - exp(-dt * 2.4), t = this.clock, sway = this.calm ? 0 : 1; this.px += (this.pointer.x - this.px) * k; this.py += (this.pointer.y - this.py) * k
    const m = trauma * trauma * .22, { from, to } = VIEW, at = this.at, { spot } = this
    at.set(from.x + sin(t * .11) * .5 * sway + this.px * .55 + sin(t * 71) * m * .5, from.y + sin(t * .17 + 1) * .12 * sway - this.py * .22 + sin(t * 53) * m * .5, from.z + sin(t * .083) * .5 * sway); spot.set(to.x + sin(t * .11) * .25 * sway + sin(t * 47) * m * .7, to.y + sin(t * 61) * m * .6, to.z)
    this.target.x = POINT.x; this.target.z = POINT.z; this.lens.clear = 26; this.lens.look(at, spot, sin(t * 43) * m * .05); this.lens.lens(this.fov, this.width / this.height, this.aside, this.above);
  }
}
/** The middle of the fight, for everything that only happens near what is looked at. */
const POINT: Point = { x: 26, z: 15 }
