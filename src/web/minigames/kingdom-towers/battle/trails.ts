// The light a weapon leaves in the air. Whoever strikes is followed for as long as the blow lasts, from the hilt to the tip.
import type { Actor } from '../scene/actor'
import { ink, type Paint } from '../scene/fx'
import { EDGE, Track } from '../scene/strands'
import type { World } from './world'

interface Trail { track: Track; tone: Paint; power: number; kind: number; long: number; until: number; seed: number }
export class Trails {
  private readonly all = new Map<string, Trail>(); private readonly foot = [0, 0, 0]; private readonly tip = [0, 0, 0]
  constructor(private readonly w: World) {}
  /** To be called while the blow falls. `name` tells the second blade of the same body from the first. */
  follow(key: string, actor: Actor, tone: Paint, { power = .8, kind = EDGE, long = .13, name = '' }: { power?: number; kind?: number; long?: number; name?: string } = {}) {
    const { points } = actor.form; if (!points['tip' + name]) return false
    let t = this.all.get(key); if (!t) { if (this.all.size > 60) return false; this.all.set(key, t = { track: new Track(6, 18), tone, power, kind, long, until: 0, seed: Math.random() }) }
    if (this.w.now > t.until + .1) t.track.clear()
    actor.point(this.w.crowd, points['base' + name] ? 'base' + name : 'tip' + name, this.foot); actor.point(this.w.crowd, 'tip' + name, this.tip)
    const [ax, ay, az] = this.foot, [bx, by, bz] = this.tip; t.tone = tone; t.power = power; t.kind = kind; t.long = long; t.until = this.w.now
    // Only the outer part of the blade draws a line, or a whole sheet of light would hang in front of the fighter.
    t.track.add(this.w.now, ax + (bx - ax) * .45, ay + (by - ay) * .45, az + (bz - az) * .45, bx, by, bz); return true
  }
  frame() { for (const [key, t] of this.all) { const left = 1 - (this.w.now - t.until) / t.long; if (left <= 0) { this.all.delete(key); continue } const [points, steps] = t.track.recent(this.w.now, t.long); if (steps > 1) this.w.fx.strands.sweep(points, steps, ink(t.tone).l, t.power * Math.min(1, left * 1.6), t.kind, t.seed) } }
}
