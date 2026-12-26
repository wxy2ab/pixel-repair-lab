// The player's eye: how far back it stands, what it may look at, and how it trembles when something heavy comes down.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DRESSED } from '../../hero-towers/backdrop'
import type { Point } from '../../hero-towers/types'
import type { Stage } from './stage'

/** Half the angle between the upper and the lower edge. */
export const HALF = 21 * Math.PI / 180
const T = Math.tan(HALF)
/** From afar one looks down on the roads; close up the eye sinks, and towers and giants stand up before it. */
const HIGH = 1.02, LOW = .74
const pitchAt = (d: number) => { const k = Math.max(0, Math.min(1, (d - 7) / 17)); return LOW + (HIGH - LOW) * k * (2 - k) }
const { sin, cos, tan, atan, atan2, min, max, exp, abs, hypot } = Math
export interface Spot { x: number; y: number; visible: boolean; far: number }

export class Eye {
  width = 1; height = 1
  /** The hero stays in the middle. */
  follow = false
  distance = 26; minDistance = 10; maxDistance = 60
  /** The shares of the picture at its right and at its bottom that a panel covers, and the place on the map it speaks about. */
  cover = { right: 0, bottom: 0 }; place: Point | null = null
  readonly target = { x: 0, z: 0 }
  /** Where the eye is, and how many pixels a metre has at a distance of one. */
  readonly at = new Vector3(); scale = 1
  /** Heads of giants that want to be in the picture as well; filled anew in every frame. */
  readonly tall: { x: number; z: number; top: number }[] = []
  private seen = 0; private headroom = 0; private asideX = 0; private asideZ = 0; private fall = -1; private heavy = 0; private time = 0
  private readonly look = new Vector3(); private fy = -1; private fz = 0
  /** `clear`: how far one can see before the haze begins, in this weather. */
  constructor(private readonly stage: Stage, private readonly map: { width: number; height: number }, private readonly clear = stage.clear) { this.target.x = map.width / 2; this.target.z = map.height / 2 }

  // ---- how far --------------------------------------------------------------------------------------------
  private get aspect() { return this.width / this.height }
  resize(width: number, height: number) {
    this.width = max(1, width); this.height = max(1, height); this.scale = this.height / 2 / T; this.minDistance = this.width < 700 ? 6.5 : 7.5
    // It starts with the whole map in view, unless a metre would be narrower than 15 pixels: then closer, and one has to pan.
    const { width: w, height: h } = this.map, fit = this.fit(), readable = this.width / (2 * 15 * T * this.aspect), start = max(10, min(fit, readable)), top = this.row(1, 40), bottom = this.row(-1, 40)
    // Nor does it ever back off so far that the country beyond the dressed one comes into view.
    const dressed = min((h + DRESSED.far + DRESSED.near) / (bottom.z - top.z), (w + 2 * DRESSED.side) / (2 * top.half))
    this.maxDistance = max(this.minDistance, min(dressed, max(fit, start)))
    if (!this.seen) this.seen = this.distance = min(start, this.maxDistance)
    this.distance = min(this.maxDistance, max(this.minDistance, this.distance)); this.seen = min(this.maxDistance, max(this.minDistance, this.seen))
  }
  /** The distance at which the whole map fits between the upper and the lower bar. */
  private fit() {
    const { width: w, height: h } = this.map; let lo = 4, hi = 160
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2, p = pitchAt(d), l = hypot(sin(p), cos(p) + .04), fy = -sin(p) / l, fz = -(cos(p) + .04) / l
      const fits = [[-.5, -.5], [w + .5, -.5], [-.5, h + .5], [w + .5, h + .5]].every(([x, z]) => { const dx = x - w / 2, dy = -d * sin(p), dz = z - h / 2 - d * cos(p), deep = dy * fy + dz * fz, sx = dx / (deep * T * this.aspect), sy = (dy * -fz + dz * fy) / (deep * T); return deep > 0 && abs(sx) <= .97 && sy <= .82 && sy >= -.84 })
      if (fits) hi = d; else lo = d
    }
    return hi
  }
  zoom(factor: number) { this.distance = min(this.maxDistance, max(this.minDistance, this.distance * factor)) }
  /** By a drag over the picture, in pixels of the page. */
  pan(dx: number, dy: number) { const s = this.seen / this.scale; this.target.x -= dx * s; this.target.z -= dy * s / sin(pitchAt(this.seen)); this.follow = false; this.clamp() }
  focus(x: number, z: number) { this.target.x = x; this.target.z = z; this.clamp() }
  /** The strip of ground along one row of the picture, 1 at its top and -1 at its bottom, for an eye one metre away: how far behind the target it lies and half its width. */
  private row(y: number, d = this.seen) { const p = pitchAt(d), off = atan(y * T), down = atan2(sin(p), cos(p) + .04) - off, deep = sin(p) / sin(down) * cos(off); return { z: cos(p) - sin(p) / tan(down), half: deep * T * this.aspect } }
  private clamp() {
    const { width, height } = this.map, d = this.seen, { target } = this, keep = (v: number, lo: number, hi: number, rest = (lo + hi) / 2) => lo > hi ? max(hi, min(lo, rest)) : max(lo, min(hi, v))
    const top = this.row(1), bottom = this.row(-1), middle = this.row(0).half * d * .94, x = keep(target.x, middle - .5, width - middle + .5), z = keep(target.z, -.5 - this.row(.8).z * d, height + .5 - this.row(-.8).z * d, height / 2)
    target.x = keep(x, top.half * d - DRESSED.side, width + DRESSED.side - top.half * d); target.z = keep(z, -DRESSED.far - top.z * d, height + DRESSED.near - bottom.z * d)
  }

  // ---- each frame -----------------------------------------------------------------------------------------
  /** A last boss sets his foot on the road: everything drops and swings back. */
  drop(much = 1) { this.fall = 0; this.heavy = much }
  frame(dt: number, hero: Point | null, trauma: number) {
    this.time += dt; this.seen += (this.distance - this.seen) * (1 - exp(-dt * 16)); if (abs(this.seen - this.distance) < .004) this.seen = this.distance
    const { target } = this
    if (this.follow && hero) { const k = 1 - exp(-dt * 4); target.x += (hero.x - target.x) * k; target.z += (hero.z - target.z) * k }
    this.clamp()
    const { stage } = this, d = this.seen, p = pitchAt(d); this.makeRoom(dt, d, p); this.makeAside(dt, d)
    let sx = 0, sy = 0, roll = 0; const t = this.time, m = trauma * trauma * d / 30
    if (m > 0) { sx = sin(t * 73) * .37 * m; sy = sin(t * 51) * .26 * m; roll = sin(t * 43) * .012 * trauma * trauma }
    if (this.fall >= 0) { this.fall += dt; const u = this.fall, f = this.heavy * max(0, 1 - u / .5) ** 2; if (u > .5) this.fall = -1; sx += .006 * d * sin(u * 43) * f; sy -= .016 * d * sin(u * 34) * f; roll += .013 * sin(u * 27) * f }
    const tx = target.x + this.asideX + sx, tz = target.z - this.headroom + this.asideZ - sy * sin(p), ty = sy * cos(p), l = hypot(sin(p), cos(p) + .04)
    this.fy = -sin(p) / l; this.fz = -(cos(p) + .04) / l; this.at.set(tx, d * sin(p) + ty, tz + d * cos(p)); this.look.set(tx, ty, tz - d * .04)
    stage.clear = max(this.clear, d * (1 + this.clear * .01)); stage.look(this.at, this.look, roll); stage.lens(HALF * 2, this.aspect)
  }
  /** Moves the view up for the head of a giant near its upper edge. */
  private makeRoom(dt: number, d: number, p: number) {
    let want = 0; const { x, z: base } = this.target, half = this.row(0).half * d, top = this.row(1).z * d, bottom = this.row(-1).z * d, down = atan2(sin(p), cos(p) + .04) - atan(.8 * T)
    for (const g of this.tall) { if (abs(g.x - x) > half || g.z < base + top || g.z > base + bottom) continue; want = max(want, base + d * cos(p) - (d * sin(p) - g.top) / tan(down) - g.z) }
    want = max(0, min(want, d * .16, base + top + DRESSED.far)); this.headroom += (want - this.headroom) * min(1, dt * 1.6); if (this.headroom < .01) this.headroom = 0
  }
  /** Moves the view aside while a panel would hide the very place it is about. */
  private makeAside(dt: number, d: number) {
    const { place, cover, target } = this, { width, height } = this.map; let x = 0, z = 0
    if (place && cover.bottom) z = place.z - (target.z + this.row(min(.62, cover.bottom * 2 - .78)).z * d)
    if (place && cover.right) x = place.x - (target.x + (.86 - cover.right * 2) * this.row(0).half * d)
    x = max(0, min(x, width + DRESSED.side - this.row(1).half * d - target.x)); z = max(0, min(z, height + DRESSED.near - this.row(-1).z * d - target.z)); const k = min(1, dt * 5); this.asideX += (x - this.asideX) * k; this.asideZ += (z - this.asideZ) * k
  }

  // ---- from the page to the world and back ------------------------------------------------------------------
  groundAt(px: number, py: number): Point | null {
    const nx = (px / this.width * 2 - 1) * T * this.aspect, ny = (1 - py / this.height * 2) * T, dy = this.fy + ny * -this.fz, dz = this.fz + ny * this.fy; if (dy > -.001) return null
    const k = this.at.y / -dy; return { x: this.at.x + nx * k, z: this.at.z + dz * k }
  }
  screenOf(x: number, y: number, z: number, out: Spot = { x: 0, y: 0, visible: false, far: 0 }): Spot {
    const dx = x - this.at.x, dy = y - this.at.y, dz = z - this.at.z, deep = dy * this.fy + dz * this.fz, k = this.scale / max(.01, deep)
    out.far = deep; out.x = this.width / 2 + dx * k; out.y = this.height / 2 - (dy * -this.fz + dz * this.fy) * k; out.visible = deep > .5 && out.x > -60 && out.x < this.width + 60 && out.y > -60 && out.y < this.height + 60; return out
  }
}
