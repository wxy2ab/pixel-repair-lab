// Loose things that fly through the air: boulders thrown on a tower, lumps the earth spits out, planks of a wall that breaks, the helmet
// of somebody a shell has found. They turn over, bounce and lie for a moment before the ground takes them.
import type { Model } from '../scene/cast'
import { DUST, FIRE, SMOKE } from '../scene/motes'
import { max, min, random, some, type World } from './world'

export interface Toss { size?: number; life?: number; spin?: number; seed?: number; gravity?: number; trail?: 'fire' | 'smoke'; tint?: number; much?: number; side?: number; late?: number; ice?: number; bounce?: number }
interface Loose extends Toss { model: Model; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; roll: number; sy: number; sp: number; t: number; low: number; still: boolean }
interface Lob { model: Model | null; ax: number; ay: number; az: number; bx: number; by: number; bz: number; t: number; long: number; arc: number; size: number; spin: number; seed: number; trail?: 'fire' | 'smoke' | 'shadow' | 'frost'; land?: (x: number, y: number, z: number) => void; along?: boolean }
export class Debris {
  private readonly loose: Loose[] = []; private readonly lobs: Lob[] = []
  constructor(private readonly w: World) {}
  clear() { this.loose.length = this.lobs.length = 0 }
  toss(model: Model | null | undefined, x: number, y: number, z: number, vx: number, vy: number, vz: number, more: Toss = {}) {
    if (!model) return; if (this.loose.length > 170) this.loose.shift()
    const spin = more.spin ?? 7; this.loose.push({ ...more, model, x, y, z, vx, vy, vz, yaw: random() * 6.28, pitch: random() * 6.28, roll: random() * 6.28, sy: some(spin), sp: some(spin * 2), t: -(more.late ?? 0), low: 0, still: false, seed: more.seed ?? random() })
  }
  /** Flies in an arc from here to there and tells when it has landed. */
  lob(model: Model | null, from: readonly [number, number, number], to: readonly [number, number, number], seconds: number, arc: number, { size = 1, spin = 6, seed = random(), trail, land, along }: Partial<Pick<Lob, 'size' | 'spin' | 'seed' | 'trail' | 'land' | 'along'>> = {}) {
    this.lobs.push({ model, ax: from[0], ay: from[1], az: from[2], bx: to[0], by: to[1], bz: to[2], t: 0, long: max(.05, seconds), arc, size, spin, seed, trail, land, along })
  }
  frame() {
    const { w } = this, { dt, fx } = w, { motes } = fx
    for (let k = this.loose.length - 1; k >= 0; k--) {
      const d = this.loose[k], life = d.life ?? 2, size = d.size ?? 1; d.t += dt; if (d.t < 0) continue; if (d.t > life) { this.loose.splice(k, 1); continue }
      if (!d.still) {
        d.vy -= (d.gravity ?? 13) * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.yaw += d.sy * dt; d.pitch += d.sp * dt; const floor = .1 * size
        if (d.y < floor && d.vy < 0) { if (w.chart.wetAt(d.x, d.z)) { w.land.splash(d.x, d.z, w.now, .7); this.loose.splice(k, 1); continue } d.y = floor; if (d.vy > -2) d.still = true; if (-d.vy > 3.5 && size > .3) fx.add(DUST, d.x, .1, d.z, some(.5), .4, some(.5), .6, .12 * size + .06, .5 * size + .1, 0, 1.6, 0xcbb692, .5); d.vy *= -(d.bounce ?? .32); d.vx *= .55; d.vz *= .55; d.sy *= .5; d.sp *= .4 }
        if (d.trail && w.often(26)) motes.add(d.trail === 'fire' && random() < .6 ? FIRE : SMOKE, d.x, d.y, d.z, some(.3), .4, some(.3), .5 + random() * .4, .1 * size + .05, .36 * size + .1, -.2, 1, d.trail === 'fire' ? 0xff8a34 : 0x5a5048, .8)
      }
      w.piece(d.model, d.x, d.y - max(0, d.t - life + .5) * .5 * size, d.z, { yaw: d.yaw, pitch: d.pitch, roll: d.roll, size: size * min(1, (life - d.t) * 4), seed: d.seed, tint: d.tint, much: d.much, side: d.side, ice: d.ice })
    }
    for (let k = this.lobs.length - 1; k >= 0; k--) {
      const l = this.lobs[k]; l.t += dt; const u = min(1, l.t / l.long), x = l.ax + (l.bx - l.ax) * u, z = l.az + (l.bz - l.az) * u, high = 4 * l.arc * u * (1 - u), y = l.ay + (l.by - l.ay) * u + high
      if (u >= 1) { this.lobs.splice(k, 1); l.land?.(l.bx, l.by, l.bz); continue }
      if (l.along) w.flying(l.model, x, y, z, (l.bx - l.ax) / l.long, (l.by - l.ay + 4 * l.arc * (1 - 2 * u)) / l.long, (l.bz - l.az) / l.long, { size: l.size, seed: l.seed }); else w.piece(l.model, x, y, z, { yaw: l.seed * 6.28 + l.t * l.spin * .4, pitch: l.t * l.spin, size: l.size, seed: l.seed })
      fx.marks.shade(x, z, .4 * l.size + .1, .25); if (!l.trail || !w.often(55)) continue
      if (l.trail === 'fire') motes.add(FIRE, x, y, z, some(.5), some(.5), some(.5), .4, .16 * l.size, .4 * l.size, -.6, 1, 0xff8a34, 1.2); else if (l.trail === 'smoke') motes.add(SMOKE, x, y, z, some(.3), .2, some(.3), .8, .14 * l.size, .5 * l.size, 0, 1, 0x8a8074, .5); else fx.linger(l.trail, x, y, z, .2 * l.size, 1, 1.2)
    }
  }
}
