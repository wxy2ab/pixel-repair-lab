// What the player points at and is about to do, painted on the ground: the pad he has chosen, how far a tower reaches, the circle a skill
// will cover, the strip a shot will sweep, where a wall or a flag will stand, and where the hero has been sent.
import type { AimShape } from '../../hero-towers/battleView'
import { ink } from '../scene/fx'
import { CHEVRON, LANE, REACH, RING, SUNBURST } from '../scene/marks'
import { cos, max, min, sin, springy, type World } from './world'

const OK = ink(0x9fe4f4).l, OWN = ink(0xffd87a).l, BAD = ink(0xf2705c).l, CREAM = ink(0xffeec0).l, TAU = Math.PI * 2
export class Aim {
  private went = { x: 0, z: 0, at: -9 }; private pad = -1; private since = 0; private reach = 0
  constructor(private readonly w: World) {}
  moved(x: number, z: number) { this.went = { x, z, at: this.w.now } }
  frame() {
    const { w } = this, { fx, now, chosen } = w, { marks } = fx, pad = chosen.pad ?? -1
    if (pad !== this.pad) { this.pad = pad; this.since = now }
    if (pad >= 0) { const p = w.engine.level.map.pads[pad], r = (1.42 * w.place.wideAt(pad)) * (.8 + .2 * springy((now - this.since) * 4)); marks.put(RING, p.x, p.z, r, CREAM, 1.05, { own: 4, own2: .05, y: .3 }); marks.put(RING, p.x, p.z, r * 1.14, CREAM, .3, { y: .29 }); this.wedges(p.x, p.z, r * 1.08, CREAM, .9, now * .3) }
    // The reach opens like an iris whenever another one is shown.
    if (chosen.range) { const { x, z, r, color } = chosen.range; this.reach += (r - this.reach) * min(1, w.dt * 14); const c = ink(color ?? '#ffffff').l; marks.put(REACH, x, z, this.reach, c, .95, { y: .07 }); marks.put(RING, x, z, this.reach * .985, c, .4, { own: max(8, Math.round(r * 5)), own2: .04, y: .071 }) } else this.reach = max(0, this.reach - w.dt * 30)
    if (chosen.rally) { const { x, z } = chosen.rally; w.piece(w.roster.thing('flag'), x, 0, z, { size: 1.5, when: now }); marks.put(RING, x, z, .5 + .06 * sin(now * 4), CREAM, .9, { own: 6, own2: .12 }) }
    if (chosen.cursor) this.shape(chosen.cursor)
    const gone = (now - this.went.at) / .7; if (gone < 1) { const { x, z } = this.went; marks.put(RING, x, z, .95 - gone * .55, CREAM, 1.2 * (1 - gone)); marks.put(SUNBURST, x, z, .5, CREAM, .5 * (1 - gone)); this.wedges(x, z, 1.25 - gone * .7, CREAM, 1.2 * (1 - gone), 0) }
  }
  /** Four wedges that point at the middle. */
  private wedges(x: number, z: number, r: number, tone: readonly [number, number, number], a: number, turn: number) { for (let k = 0; k < 4; k++) { const at = turn + k * TAU / 4; this.w.fx.marks.put(CHEVRON, x + cos(at) * r, z + sin(at) * r, .2, tone, a, { turn: at + Math.PI }) } }
  private shape(aim: AimShape) {
    const { w } = this, { fx, now } = w, { marks } = fx, tone = !aim.ok ? BAD : aim.own ? OWN : OK, beat = .85 + .15 * sin(now * 5)
    if (aim.line) {
      const dx = aim.x - aim.line.x, dz = aim.z - aim.line.z, turn = Math.atan2(dz, dx), half = aim.line.len / 2, cx = aim.line.x + cos(turn) * half, cz = aim.line.z + sin(turn) * half
      marks.put(LANE, cx, cz, aim.r, tone, beat, { turn, long: half / aim.r, y: .08 }); marks.put(CHEVRON, aim.line.x + cos(turn) * aim.line.len, aim.line.z + sin(turn) * aim.line.len, aim.r * 1.5, tone, 1.3 * beat, { turn, y: .09 }); marks.put(RING, aim.line.x, aim.line.z, .7, tone, .7, { y: .081 })
    } else {
      marks.put(REACH, aim.x, aim.z, aim.r, tone, 1.15 * beat, { y: .08 }); marks.put(RING, aim.x, aim.z, aim.r * .8, tone, .7, { own: max(6, Math.round(aim.r * 5)), own2: .14, y: .082 }); marks.put(SUNBURST, aim.x, aim.z, aim.r * .7, tone, .16 * beat, { y: .083 }); if (aim.r > .5) this.wedges(aim.x, aim.z, aim.r * 1.02, tone, 1.1, 0)
    }
    // A wave of light runs along with where a herd will go.
    aim.way?.forEach((p, k) => marks.put(CHEVRON, p.x, p.z, .5, tone, .5 + .9 * max(0, sin(now * 7 - k * .9)), { turn: Math.PI / 2 - p.heading, y: .09 }))
    aim.spots?.forEach((p, k) => { marks.put(RING, p.x, p.z, .5, tone, 1, { y: .085 }); marks.put(SUNBURST, p.x, p.z, .3, tone, .5 + .3 * sin(now * 6 + k), { y: .086 }) }); if (aim.exit) { marks.put(RING, aim.exit.x, aim.exit.z, 1.1 + .1 * sin(now * 5), tone, 1.1, { own: 8, own2: .2, y: .087 }); marks.put(SUNBURST, aim.exit.x, aim.exit.z, .9, tone, .5, { y: .088 }) }
  }
}
