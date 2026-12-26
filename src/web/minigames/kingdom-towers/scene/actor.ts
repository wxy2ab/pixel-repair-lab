// One body and what it is doing: which motion its legs go through, which blow its arms are at, how it leans, tumbles and lies. The
// battle tells it what happens; everything between two such moments is made up here.
import { type ClipName, STRIKE, type Quat, times, turn } from '../art/moves'
import type { Vec } from '../art/smith'
import { Cast, type Form } from './cast'
import { BITS, BURN, COLUMN, CUT, FLASH, GONE, ICED, MIX, NUMBERS, OVER, PACK, PITCH, ROW, ROW2, SEED, SIZE, SPARE, SQUASH, STONE, TINT, TINTED, TURN, TWIST, VENOM, WEIGHT, X, Y, Z } from './skin'

/** Seconds it takes to go over into another motion. */
const FADE: Partial<Record<ClipName, number>> = { air: .08, hit: .1, hit2: .1, hit3: .1, leap: .06, hurt: .05, die: .06, die2: .06, die3: .06, rise: .05, block: .08 }
export const packed = (sort: number, rank: number, way: number, side: number) => sort + rank * 8 + way * 64 + side * 512
export class Actor {
  readonly n = new Float32Array(NUMBERS)
  /** Which way it looks, and how fast it may turn. */
  yaw = 0; sort = 0; rank = 0; side = 0; way = 0
  private name: ClipName = 'idle'; private share = 0; private began = 0; private weight = 0; private overName: ClipName | null = null
  /** A motion that plays by itself until it is over. */
  private own: { name: ClipName; at: number; long: number; upper: boolean } | null = null
  /** Leaning away from a blow: a direction in the world, how much, and since when. */
  private leanX = 0; private leanZ = 0; private lean = 0
  /** Turned over: an axis on the ground and an angle. */
  tumble = 0; axisX = 0; axisZ = 1
  constructor(public form: Form, size: number, seed = Math.random()) {
    const { n } = this; n[SIZE] = size; n[SEED] = seed; n[SQUASH] = 1; n[TURN + 3] = 1; n[COLUMN] = form.tape.column; n[ROW] = Cast.line(form, 'idle', seed); this.share = seed; this.sort = Math.floor(seed * 4.999)
  }
  get playing() { return this.own?.name ?? this.name }
  /** Takes on another body and keeps everything else. */
  become(form: Form) { if (form === this.form) return; this.form = form; this.n[COLUMN] = form.tape.column; this.n[MIX] = 0; this.n[WEIGHT] = 0; this.name = 'idle' }
  has(name: ClipName) { return !!this.form.tape.clips[name] }
  /** Starts a motion that is played once. `upper` leaves the legs to what they were doing. */
  once(name: ClipName, now: number, seconds: number, upper = false) { if (this.has(name)) { this.own = { name, at: now, long: seconds, upper }; return true } return false }
  halt() { this.own = null }
  /** Pushes it back a little. */
  jolt(x: number, z: number, much: number) { const l = Math.hypot(x, z) || 1; this.leanX = x / l; this.leanZ = z / l; this.lean = Math.min(.7, this.lean + much) }
  private go(name: ClipName, when: number, now: number) {
    const { n, form } = this
    if (name !== this.name) { n[ROW2] = n[ROW]; this.name = name; this.began = now }
    n[ROW] = Cast.line(form, name, when); n[MIX] = Math.max(0, 1 - (now - this.began) / (FADE[name] ?? .18))
  }
  /** One frame. `loop` is what the body does as a whole, `rate` how many rounds of it a second (walking: metres a second).
   *  A blow is given by its name and how far it is, 0 to 1. */
  tick(now: number, dt: number, loop: ClipName, rate: number, blow: ClipName | null = null, at = 0) {
    const { n, form: { tape: { rig, clips } } } = this, name = clips[loop] ? loop : 'idle'
    const walking = name === 'walk' || name === 'run'; this.share += dt * (walking ? rate / (Math.max(.05, name === 'run' ? rig.runs : rig.stride) * n[SIZE]) : rate); this.share -= Math.floor(this.share)
    let whole: ClipName | null = null, when = 0, arms: ClipName | null = null, armsAt = 0
    if (this.own) { const u = (now - this.own.at) / this.own.long; if (u >= 1) this.own = null; else if (this.own.upper) { arms = this.own.name; armsAt = u } else { whole = this.own.name; when = u } }
    if (blow && clips[blow] && !whole) { if (walking || rig.split) { arms = blow; armsAt = at } else { whole = blow; when = at } }
    if (whole) this.go(whole, when, now); else this.go(name, this.share, now)
    if (arms && clips[arms]) { this.overName = arms; n[OVER] = Cast.line(this.form, arms, armsAt); this.weight = Math.min(1, this.weight + dt * 14) } else this.weight = Math.max(0, this.weight - dt * 6)
    n[WEIGHT] = this.weight > .001 && this.overName ? this.weight : 0
    this.lean *= Math.exp(-dt * 6.5); this.root()
  }
  /** Holds one motion at one moment, for the dead and for those who are thrown about. */
  hold(now: number, name: ClipName, when: number) { this.go(this.has(name) ? name : 'idle', when, now); this.n[WEIGHT] = 0; this.weight = 0; this.root() }
  /** How the whole body lies in space: it looks somewhere, leans, and may be turned over about its middle. */
  private root() {
    const { n } = this; let q: Quat = turn(this.yaw)
    if (this.lean > .003) q = times(about(this.leanZ, -this.leanX, this.lean), q)
    n[TURN] = q[0]; n[TURN + 1] = q[1]; n[TURN + 2] = q[2]; n[TURN + 3] = q[3]
  }
  /** Turns it over about its middle. Call it after everything else has been said about where it is. */
  over() {
    if (!this.tumble) return
    const { n } = this, q = times(about(this.axisX, this.axisZ, this.tumble), turn(this.yaw)), mid = this.form.tape.rig.middle * n[SIZE]
    const ox = 2 * (q[0] * q[1] - q[3] * q[2]) * mid, oy = (1 - 2 * (q[0] * q[0] + q[2] * q[2])) * mid, oz = 2 * (q[1] * q[2] + q[3] * q[0]) * mid
    n[TURN] = q[0]; n[TURN + 1] = q[1]; n[TURN + 2] = q[2]; n[TURN + 3] = q[3]; n[X] -= ox; n[Y] += mid - oy; n[Z] -= oz
  }
  place(x: number, y: number, z: number) { const { n } = this; n[X] = x; n[Y] = y; n[Z] = z }
  /** Turns towards somewhere, no faster than `rate`. */
  face(yaw: number, dt: number, rate = 10) { let d = yaw - this.yaw; d -= Math.round(d / 6.28319) * 6.28319; this.yaw += d * Math.min(1, dt * rate) }
  aim(yaw: number, pitch: number, dt: number, reach = 1.2) { let d = yaw - this.yaw; d -= Math.round(d / 6.28319) * 6.28319; d = Math.max(-reach, Math.min(reach, d)); const { n } = this; n[TWIST] += (d - n[TWIST]) * Math.min(1, dt * 11); n[PITCH] += (pitch - n[PITCH]) * Math.min(1, dt * 11) }
  rest(dt: number) { const { n } = this, k = Math.max(0, 1 - dt * 6); n[TWIST] *= k; n[PITCH] *= k }
  marks(bits: number, flash = 0, gone = 0) { const { n } = this; n[BITS] = bits; n[FLASH] = flash; n[GONE] = gone; n[PACK] = packed(this.sort, this.rank, this.way, this.side) }
  mood(ice: number, burn: number, venom: number, stone: number) { const { n } = this; n[ICED] = ice; n[BURN] = burn; n[VENOM] = venom; n[STONE] = stone }
  tint(color: number, much: number) { this.n[TINT] = color; this.n[TINTED] = much }
  /** Multiplies every colour, 0 to 2 each. */
  wash(r: number, g: number, b: number) { const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127.5))); this.n[SPARE] = c(r) << 16 | c(g) << 8 | c(b) }
  set squash(v: number) { this.n[SQUASH] = v }
  set cut(v: number) { this.n[CUT] = v }
  spot(cast: Cast, bone: number, at: Vec, out: number[]) { return cast.spot(this.form, this.n, bone, at, out) }
  /** A point the model has given a name; its middle if there is none. */
  point(cast: Cast, name: string, out: number[]) { const p = this.form.points[name]; if (p) return cast.spot(this.form, this.n, p[0], p[1], out); const { n } = this; out[0] = n[X]; out[1] = n[Y] + this.form.tall * n[SIZE] * .55; out[2] = n[Z]; return out }
}
/** A turn about an axis that lies on the ground. */
export function about(x: number, z: number, a: number): Quat { const l = Math.hypot(x, z) || 1, s = Math.sin(a / 2) / l; return [x * s, 0, z * s, Math.cos(a / 2)] }
/** How far a blow is: it is being drawn back until it falls in `left` seconds, and follows through afterwards. */
export function blowAt(left: number, windup: number, since: number, follow = .45) { if (since < follow) return STRIKE + (1 - STRIKE) * since / follow; return left < windup ? STRIKE * (1 - Math.max(0, left) / windup) : 0 }
