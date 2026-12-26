// An eye that walks around whatever is shown, for the codex and the fitting room.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Eye } from '../scene/eye'
import type { Stage } from '../scene/stage'

const { sin, cos, tan, exp, max, min } = Math
const FOV = .5
export class Orbit extends Eye {
  /** Where one looks from, seen from above, how steeply, and how near one has come. */
  yaw = -.38; pitch = .3; near = 1
  /** It sways a little by itself, until somebody takes hold of it. */
  sway = 0; held = false; private home = { yaw: -.38, pitch: .3 }
  /** What has to be in the picture: its middle, and half of its height and of its width. */
  readonly goal = { x: 0, y: 1, z: 0, high: 1.5, wide: 1.5 }
  private readonly seenAs = { x: 0, y: 1, z: 0, d: 0 }; private readonly spot = new Vector3(); private clock = 0; private cut = true
  constructor(private readonly lens: Stage, map: { width: number; height: number }) { super(lens, map) }
  override resize(width: number, height: number) { super.resize(width, height); this.scale = this.height / 2 / tan(FOV / 2) }
  /** The next picture shows something else, so the eye does not travel there. */
  jump() { this.cut = true }
  /** Where it stands when nobody has turned it. */
  rest(yaw = this.home.yaw, pitch = this.home.pitch) { this.home = { yaw, pitch }; this.yaw = yaw; this.pitch = pitch; this.near = 1; this.held = false }
  turn(dx: number, dy: number) { this.held = true; this.yaw -= dx * .011; this.pitch = max(.06, min(1.3, this.pitch + dy * .007)) }
  zoomBy(factor: number) { this.near = max(.55, min(2.2, this.near * factor)) }
  override frame(dt: number, _hero: unknown, trauma: number) {
    this.clock += dt; const { goal, seenAs: s, spot } = this, half = tan(FOV / 2), aspect = this.width / this.height, d = max(goal.high / half, goal.wide / half / aspect) * 1.06 / this.near + goal.wide * .5, k = this.cut ? 1 : 1 - exp(-dt * 6); this.cut = false
    s.x += (goal.x - s.x) * k; s.y += (goal.y - s.y) * k; s.z += (goal.z - s.z) * k; s.d += (d - s.d) * k; const m = trauma * trauma * .12, t = this.clock, c = cos(this.pitch), yaw = this.yaw + (this.held ? 0 : sin(t * .42) * this.sway)
    spot.set(s.x + sin(t * 47) * m, s.y + sin(t * 61) * m, s.z); this.at.set(s.x + sin(yaw) * c * s.d, max(.35, s.y + sin(this.pitch) * s.d), s.z + cos(yaw) * c * s.d); this.distance = s.d; this.target.x = s.x; this.target.z = s.z
    this.lens.clear = s.d + 22; this.lens.look(this.at, spot, 0); this.lens.lens(FOV, aspect)
  }
}
