// The cameras that only a spectator has: around both bases before the first shots, behind any soldier of either army, and
// around the fallen core at the end. What the title screen shows in between comes from the `Director`.
import { UNITS } from '../../../src/web/minigames/star-claw/content'
import { FLY, HOLD } from '../../../src/web/minigames/star-claw/crowd'
import type { Battle, Fx } from '../../../src/web/minigames/star-claw/engine'
import { between, turned, type Eye } from '../../../src/web/minigames/star-claw/lens'
import { W } from '../../../src/web/minigames/star-claw/maps'
import type { Side } from '../../../src/web/minigames/star-claw/types'
import { Director } from '../director'

const FOV = 48 * Math.PI / 180
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v)), ease = (t: number) => t * t * (3 - 2 * t)
export type Guide = (seconds: number, aspect: number, mixing: number) => Eye
/** From `back` metres away and `up` metres above the ground at a spot, looking along `yaw`. */
function around(x: number, y: number, high: number, yaw: number, back: number, up: number): Eye {
  return { x, y, high, span: 2 * Math.hypot(back, up - high) * Math.tan(FOV / 2), pitch: Math.atan2(up - high, back), yaw, roll: 0, fov: FOV }
}
/** Glides from what was on screen into another camera. */
export function blended(from: Eye, guide: Guide, seconds: number): Guide {
  let t = 0
  return (dt, aspect, mixing) => { const goal = guide(dt, aspect, mixing); t = Math.min(1, t + dt / seconds); return t < 1 ? between(from, goal, ease(t)) : goal }
}

/** Seconds of battle that belong to the two bases. Nobody has met anybody before that. */
const PROLOGUE = 15
export class Highlights {
  private readonly director: Director; private clock = 0; private fell = 0
  /** Seconds since something was laid over the right half of the picture, or over its lower half: the fallen core moves out from under it. */
  private covered = -1; private below = false
  constructor(private readonly battle: Battle, private readonly calm: boolean) { this.director = new Director(battle, [], calm) }
  /** Call after every step, whoever has the camera: it keeps out of blinding light. */
  hear(events: readonly Fx[]) { this.director.hear(events) }
  cover(below: boolean) { this.covered = this.calm ? 9 : 0; this.below = below }
  private core(side: Side, t: number, back: number, up: number): Eye {
    const { cores } = this.battle.field, [x, y] = cores[side], [fx, fy] = cores[1 - side]
    // The enemy lies ahead in the distance, so one sees at once which way it will go.
    return around(x, y, 2.5, Math.atan2(fx - x, -(fy - y)) + (side ? .75 : -.75) + (this.calm ? 0 : t * .055) * (side ? -1 : 1), back, up)
  }
  readonly look: Guide = (dt, aspect, mixing) => {
    this.clock += dt
    const { winner, time } = this.battle
    if (winner !== null) {
      this.fell += dt
      const eye = this.core((1 - winner) as Side, this.fell, 30 + Math.min(8, this.fell), 17)
      if (this.covered < 0) return eye
      this.covered += dt
      const k = ease(Math.min(1, this.covered / 1.6)), { yaw } = eye, right = this.below ? 0 : k * eye.span * aspect * .15, near = this.below ? k * eye.span * .5 : 0
      return { ...eye, x: eye.x + Math.cos(yaw) * right - Math.sin(yaw) * near, y: eye.y + Math.sin(yaw) * right + Math.cos(yaw) * near }
    }
    if (time < PROLOGUE) return this.core(time < PROLOGUE / 2 ? 0 : 1, time % (PROLOGUE / 2), 34, 19)
    return this.director.look(dt, aspect, mixing)
  }
}

/** Behind one soldier. When it falls, the camera stays for a moment and then goes to the next of the same army. */
export class Shadow {
  star = -1; private gen = -1; private lost = 0; private side: Side = 0
  private readonly post = { x: 0, y: 0, high: 1, yaw: 0, fresh: true }; private readonly seen: string[] = []
  near = 1
  private from: Eye | null = null; private t = 1; private now: Eye | null = null
  constructor(private readonly battle: Battle) {}
  get alive() { const { star, battle: { crowd } } = this; return star >= 0 && crowd.alive[star] === 1 && crowd.gen[star] === this.gen }
  take(i: number) {
    const { crowd } = this.battle
    this.from = this.now; this.t = this.now ? 0 : 1; this.post.fresh = true; this.star = i; this.gen = crowd.gen[i]; this.side = crowd.side[i] ? 1 : 0; this.lost = 0
    this.seen.push(i + ':' + this.gen); if (this.seen.length > 8) this.seen.shift()
  }
  /** The mightiest a little behind the front of one army, and none of the last few: in the foremost row nobody lasts long. */
  next(side: Side = this.star < 0 ? 0 : (1 - this.side) as Side) {
    const { crowd, field, front } = this.battle
    let best = -1, most = 0
    for (let i = 0; i < crowd.top; i++) {
      if (!crowd.alive[i] || crowd.side[i] !== side || crowd.duty[i] === HOLD || this.seen.includes(i + ':' + crowd.gen[i])) continue
      const away = Math.abs(field.way[(crowd.y[i] | 0) * W + (crowd.x[i] | 0)] - front), worth = UNITS[crowd.type[i]].power ** .7 * (1 + crowd.rank[i] * .2) * (crowd.hp[i] / crowd.max[i]) ** 2 * (away < .03 ? 1.2 : away < .18 ? 3 : 1)
      if (worth > most) { most = worth; best = i }
    }
    if (best >= 0) this.take(best)
  }
  /** Whoever stands closest to a spot. */
  pick(x: number, y: number, reach = 2.6) {
    const { crowd } = this.battle
    let best = -1
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] < 2) { const d = Math.hypot(crowd.x[i] - x, crowd.y[i] - y) - UNITS[crowd.type[i]].r; if (d < reach) { reach = d; best = i } }
    if (best >= 0) this.take(best)
    return best >= 0
  }
  readonly look: Guide = (dt, aspect, mixing) => {
    const { post, battle: { crowd, field } } = this
    if (!this.alive) { this.lost += dt; if (this.star < 0 || this.lost > 1.5) { this.lost = this.star < 0 ? 0 : 1; this.next(this.side) } }
    const i = this.star, def = i >= 0 ? UNITS[crowd.type[i]] : null
    if (this.alive && def) {
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * mixing, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * mixing, a = crowd.heading[i], yaw = Math.atan2(Math.cos(a), -Math.sin(a)), high = def.armor === 'air' ? FLY : def.r
      if (post.fresh) { Object.assign(post, { x, y, yaw, high }); post.fresh = false }
      const k = 1 - Math.exp(-dt / .22)
      post.x += (x - post.x) * k; post.y += (y - post.y) * k; post.high += (high - post.high) * k; post.yaw += turned(post.yaw, yaw) * (1 - Math.exp(-dt / 1.9))
    } else if (post.fresh) { [post.x, post.y] = field.cores[this.side]; post.high = 2 }
    const far = clamp((def?.r ?? 1) * 9 + 13, 17, 34) * Math.max(1, .8 / aspect) / this.near, goal = around(post.x, post.y, post.high, post.yaw + .22, far * .85, post.high + far * .56)
    if (this.t < 1 && this.from) { this.t = Math.min(1, this.t + dt / 1.2); return this.now = between(this.from, goal, ease(this.t)) }
    return this.now = goal
  }
}
