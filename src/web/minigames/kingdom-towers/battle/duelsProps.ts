// The stage hands of the duels with the great bosses: they set up things that stand for a while and go again in the way of their kind,
// play short pieces frame by frame, and remember what hovers in the air, so that it can come down when somebody breaks the spell.
import { Actor } from '../scene/actor'
import { Cast, type Form, type Model, turned } from '../scene/cast'
import { ink, type Paint } from '../scene/fx'
import { ASHES, BITS, COLUMN, CUT, FLASH, GHOSTLY, GONE, LIGHTS, PACK, ROW, SEED, SIZE, SQUASH, TINT, TINTED, TURN, X, Y, Z } from '../scene/skin'
import { type Quat, turn } from '../art/moves'
import { clamp, ease, max, random, sin, springy, type World } from './world'

/** How something leaves the stage: it sinks back into the ground, collapses like water, melts, burns to ashes, dissolves into light or rises. */
export type Leave = 'sink' | 'splash' | 'melt' | 'ash' | 'light' | 'lift'
export interface Stood { y?: number; yaw?: number; /** Radians ahead of upright. */ lean?: number; roll?: number; size?: number; late?: number; grow?: number; /** Seconds it is there, with coming and going. */ long?: number; leave?: Leave; seed?: number; /** When it is there, and when it goes. */ up?: (x: number, z: number) => void; off?: (x: number, z: number) => void }
interface Stand extends Stood { model: Model; x: number; z: number; from: number; told: number }
interface Play { from: number; long: number; draw: (k: number, t: number) => void; end?: () => void }
export interface Held { model: Model; x: number; y: number; z: number; size: number }
export type Spot = [number, number, number]
const GOING = .42

export class Props {
  private readonly stands: Stand[] = []; private readonly plays: Play[] = []; private readonly scratch: Actor
  constructor(readonly w: World) { this.scratch = new Actor(w.crowd.form(w.roster.troop('footman')), 1, .5) }
  clear() { this.stands.length = this.plays.length = 0 }
  /** Comes up out of the ground, stands and goes. */
  stand(model: Model, x: number, z: number, more: Stood = {}) { if (this.stands.length > 220) this.stands.shift(); this.stands.push({ seed: random(), ...more, model, x, z, from: this.w.now + (more.late ?? 0), told: 0 }) }
  /** Something laid out anew in every frame; it is told how far it is and how many seconds have gone. */
  play(long: number, draw: (k: number, t: number) => void, late = 0, end?: () => void) { if (this.plays.length > 240) this.plays.shift(); this.plays.push({ from: this.w.now + late, long, draw, end }) }
  /** One thing turned by a quaternion, for whatever hangs on a body that turns every way. */
  put(model: Model, x: number, y: number, z: number, q: Quat, size: number, { squash = 1, flash = 0, seed = .3, gone = 0, way = LIGHTS, tint, much = .5 }: { squash?: number; flash?: number; seed?: number; gone?: number; way?: number; tint?: Paint; much?: number } = {}) {
    if (size < .01) return; const { crowd } = this.w, form = crowd.form(model), { n } = this.scratch
    n.fill(0); n[X] = x; n[Y] = y; n[Z] = z; n[SIZE] = size; n[TURN] = q[0]; n[TURN + 1] = q[1]; n[TURN + 2] = q[2]; n[TURN + 3] = q[3]; n[ROW] = Cast.line(form, 'idle', 0); n[COLUMN] = form.tape.column; n[SQUASH] = squash; n[FLASH] = flash; n[SEED] = seed; n[GONE] = gone; n[PACK] = Math.floor((seed % 1) * 4.999) + way * 64 + 512
    if (tint !== undefined) { n[TINT] = ink(tint).p; n[TINTED] = much } crowd.put(form, n)
  }
  /** Somebody's image as he stands at this moment, somewhere else: a shade, or already falling into light or ashes. */
  image(form: Form, from: Float32Array, x: number, y: number, z: number, { yaw, tone, much = .7, gone = 0, way = LIGHTS, size = 1, shade = true }: { yaw?: number; tone?: Paint; much?: number; gone?: number; way?: number; size?: number; shade?: boolean } = {}) {
    const { n } = this.scratch; n.set(from); n[X] = x; n[Y] = y; n[Z] = z; n[SIZE] *= size; n[FLASH] = 0; n[BITS] = shade ? GHOSTLY : 0; n[GONE] = gone; n[PACK] = n[PACK] % 64 + way * 64 + 512; n[CUT] = 0; if (yaw !== undefined) { const q = turn(yaw); for (let k = 0; k < 4; k++) n[TURN + k] = q[k] }
    if (tone !== undefined) { n[TINT] = ink(tone).p; n[TINTED] = much } this.w.crowd.put(form, n)
  }
  frame() {
    const { w } = this, { now } = w
    for (let k = this.plays.length - 1; k >= 0; k--) { const p = this.plays[k], t = now - p.from; if (t < 0) continue; if (t >= p.long) { this.plays.splice(k, 1); p.end?.(); continue } p.draw(t / p.long, t) }
    for (let k = this.stands.length - 1; k >= 0; k--) {
      const s = this.stands[k], t = now - s.from, long = s.long ?? 1.8, grow = s.grow ?? .16; if (t < 0) continue; if (t >= long) { this.stands.splice(k, 1); continue }
      if (!s.told) { s.told = 1; s.up?.(s.x, s.z) } const size = s.size ?? 1, high = this.tall(s.model) * size, u = clamp((t - long + GOING) / GOING); if (u > 0 && s.told === 1) { s.told = 2; s.off?.(s.x, s.z) }
      const come = springy(t / grow); let y = (s.y ?? 0) - high * (1 - come), squash = 1, gone = 0, way = LIGHTS, big = size, lean = s.lean ?? 0
      switch (u > 0 ? s.leave ?? 'sink' : '') { case 'sink': y -= high * u * u * 1.05; break; case 'splash': lean += 1.1 * u * u; y -= high * 1.25 * u * u; break; case 'melt': squash = max(.12, 1 - u * .86); big *= 1 + u * .22; y -= u * u * .12; break; case 'ash': gone = u; way = ASHES; break; case 'light': gone = u; break; case 'lift': y += u * u * 1.5; big *= 1 - u }
      w.piece(s.model, s.x, y, s.z, { yaw: s.yaw, pitch: -lean, roll: s.roll, size: big, seed: s.seed, squash, gone, way, side: 1, flash: max(0, .35 - t * 2) })
    }
  }
  private readonly heights = new Map<Model, number>()
  tall(model: Model) { let h = this.heights.get(model); if (h === undefined) this.heights.set(model, h = max(.2, this.w.crowd.form(model).box[3])); return h }
  /** What hovered comes down: every piece falls its own way and breaks where it lands. */
  drop(held: readonly Held[], chip: (x: number, y: number, z: number) => void) {
    const many = held.length, step = max(1, Math.ceil(many / 26))
    for (let k = 0; k < many; k += step) { const h = held[k], a = random() * 6.283, v = 1.2 + random() * 2.2; this.w.debris.toss(h.model, h.x, h.y, h.z, Math.cos(a) * v, 1 + random() * 2.4, sin(a) * v, { size: h.size, life: .8 + random() * .5, spin: 9, bounce: .2, side: 1 }); if (k % (step * 3) === 0) chip(h.x, h.y, h.z) }
  }
}
export const spin = (q: Quat, x: number, y: number, z: number) => turned(q, x, y, z)
/** The turn whose way ahead and way up are these two. */
export function facing(fx: number, fy: number, fz: number, ux: number, uy: number, uz: number): Quat {
  const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const d = fx * ux + fy * uy + fz * uz; ux -= fx * d; uy -= fy * d; uz -= fz * d; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m
  const rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux, trace = fx + uy + rz
  if (trace > 0) { const s = Math.sqrt(trace + 1) * 2; return [(uz - ry) / s, (rx - fz) / s, (fy - ux) / s, s / 4] }
  if (fx > uy && fx > rz) { const s = Math.sqrt(1 + fx - uy - rz) * 2; return [s / 4, (ux + fy) / s, (rx + fz) / s, (uz - ry) / s] }
  if (uy > rz) { const s = Math.sqrt(1 + uy - fx - rz) * 2; return [(ux + fy) / s, s / 4, (ry + uz) / s, (rx - fz) / s] }
  const s = Math.sqrt(1 + rz - fx - uy) * 2; return [(rx + fz) / s, (ry + uz) / s, s / 4, (fy - ux) / s]
}
export const fract = (v: number) => v - Math.floor(v)
/** The part of a stretch of time that has passed, eased. */
export const phase = (k: number, from: number, to: number) => ease((k - from) / max(.001, to - from))
