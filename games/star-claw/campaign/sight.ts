// The eyes over the chart: where they are, how they get from one place to the next, and what they see where on the screen.
import { FOV, hold, pitch, type Frame, type Look } from './chart'

const TAN = Math.tan(FOV * Math.PI / 360), ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10)
export class Sight {
  frame: Frame = { width: 1, height: 1, left: 0, right: 0, top: 0, bottom: 0 }
  /** Changes whenever anything on the screen has moved. */
  revision = 0
  private way: { from: Look; to: Look; at: number; seconds: number; arch: number } | null = null
  private vx = 0; private vz = 0
  /** The middle of the free part of the screen; it glides when a panel opens. */
  private mx = 0; private my = 0; private placed = false
  constructor(public look: Look, private readonly calm: () => boolean) {}
  get flying() { return !!this.way }
  /** Where it is, or where it is going to be. */
  get goal() { return this.way?.to ?? this.look }
  /** When the window is turned or pulled, one unit of the chart goes on covering as many pixels as before. */
  setFrame(frame: Frame) {
    const grown = this.placed ? frame.height / this.frame.height : 1, keep = (look: Look) => hold({ ...look, d: look.d * grown }, frame)
    this.frame = frame; this.look = keep(this.look); if (this.way) { this.way.from = keep(this.way.from); this.way.to = keep(this.way.to) }
    if (!this.placed || this.calm()) { [this.mx, this.my] = this.middle; this.placed = frame.width > 1 }
    this.revision++
  }
  private get middle(): [number, number] { const { width, height, left, right, top, bottom } = this.frame; return [left + (width - left - right) / 2, top + (height - top - bottom) / 2] }
  fly(to: Look, quick = false) {
    const goal = hold(to, this.frame), { look } = this, far = Math.hypot(goal.x - look.x, goal.z - look.z)
    this.vx = this.vz = 0
    if (quick || this.calm()) { this.look = goal; this.way = null; this.revision++; return }
    // Over a long way it climbs first, so one sees where the journey goes.
    this.way = { from: look, to: goal, at: 0, seconds: Math.min(1.9, .55 + far / 75 + Math.abs(Math.log(goal.d / look.d)) * .35), arch: Math.max(0, far * 1.15 - Math.max(goal.d, look.d) * .55) }
  }
  halt() { this.way = null; this.vx = this.vz = 0 }
  /** Moves the chart along with a finger: what was under one spot of the screen is now under the other. */
  drag(x0: number, y0: number, x1: number, y1: number, seconds: number) {
    this.way = null
    const a = this.under(x0, y0), b = this.under(x1, y1), dx = a[0] - b[0], dz = a[1] - b[1]
    this.look = hold({ ...this.look, x: this.look.x + dx, z: this.look.z + dz }, this.frame); this.revision++
    if (seconds > 0) { const k = Math.min(1, seconds * 18); this.vx += (dx / seconds - this.vx) * k; this.vz += (dz / seconds - this.vz) * k }
  }
  /** Closer or farther, with one spot of the screen staying where it is. */
  zoom(factor: number, sx = this.mx, sy = this.my) {
    this.way = null
    const before = this.under(sx, sy); this.look = hold({ ...this.look, d: this.look.d / factor }, this.frame)
    const after = this.under(sx, sy); this.look = hold({ ...this.look, x: this.look.x + before[0] - after[0], z: this.look.z + before[1] - after[1] }, this.frame); this.revision++
  }
  /** Lets go: it glides on for a moment. */
  release() { if (this.calm() || Math.hypot(this.vx, this.vz) < this.look.d * .04) this.vx = this.vz = 0 }
  step(dt: number, held: boolean) {
    const { way } = this, [mx, my] = this.middle
    if (way) {
      way.at += dt / way.seconds
      const k = ease(Math.min(1, way.at)), { from, to } = way
      this.look = { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, d: Math.exp(Math.log(from.d) + (Math.log(to.d) - Math.log(from.d)) * k) + way.arch * Math.sin(k * Math.PI) ** 2 }
      if (way.at >= 1) { this.look = to; this.way = null }
      this.revision++
    } else if (!held && (this.vx || this.vz)) {
      this.look = hold({ ...this.look, x: this.look.x + this.vx * dt, z: this.look.z + this.vz * dt }, this.frame)
      const fade = Math.exp(-dt * 5); this.vx *= fade; this.vz *= fade
      if (Math.hypot(this.vx, this.vz) < .4) this.vx = this.vz = 0
      this.revision++
    } else if (held) { const fade = Math.exp(-dt * 12); this.vx *= fade; this.vz *= fade }
    if (Math.abs(mx - this.mx) + Math.abs(my - this.my) > .4) { const k = 1 - Math.exp(-dt * 7); this.mx += (mx - this.mx) * k; this.my += (my - this.my) * k; this.revision++ }
  }
  get tilt() { return pitch(this.look.d) }
  get focal() { return this.frame.height / 2 / TAN }
  /** How far the middle of the picture lies from the middle of the screen. */
  get aside(): [number, number] { return [this.mx - this.frame.width / 2, this.my - this.frame.height / 2] }
  /** Where the camera stands. */
  get stand(): [number, number, number] { const { x, z, d } = this.look, a = this.tilt; return [x, Math.sin(a) * d, z + Math.cos(a) * d] }
  /** Screen position of a point, and how many pixels one unit covers there. */
  project(x: number, y: number, z: number): [sx: number, sy: number, scale: number] {
    const [cx, cy, cz] = this.stand, a = this.tilt, s = Math.sin(a), c = Math.cos(a), dx = x - cx, dy = y - cy, dz = z - cz, k = this.focal / Math.max(.5, -dy * s - dz * c)
    return [this.mx + dx * k, this.my - (dy * c - dz * s) * k, k]
  }
  /** The spot of the chart under a point of the screen. */
  under(sx: number, sy: number): [number, number] {
    const [cx, cy, cz] = this.stand, a = this.tilt, s = Math.sin(a), c = Math.cos(a), u = (sx - this.mx) / this.focal, v = -(sy - this.my) / this.focal, k = cy / Math.max(.05, s - v * c)
    return [cx + u * k, cz + (-v * s - c) * k]
  }
}
