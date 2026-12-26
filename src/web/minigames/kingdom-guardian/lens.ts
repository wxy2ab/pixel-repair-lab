// Where the battle is watched from. The commander looks down on the field and comes lower the closer he gets; the other two views
// stand among the soldiers: one behind the hero, and one wherever the fighting is thickest. Here is only the arithmetic.
import { STRIKE } from './crowd'
import type { Battle } from './engine'

export type Watch = 'chief' | 'hero' | 'front'
/** The spot a camera looks at and how high that is, how many metres lie between the upper and the lower edge of the picture there,
 * how far it looks down, its turn about the vertical axis (0 looks from the castle towards the gates), and its opening angle. */
export interface Eye { x: number; z: number; high: number; span: number; pitch: number; yaw: number; fov: number }

/** How far the commander looks down when he sees the whole field, and right in front of the soldiers. */
export const TILT = 56 * Math.PI / 180, CLOSE_TILT = 31 * Math.PI / 180
export const CHIEF = .54, NEAR_FOV = .86
export const distance = ({ span, fov }: Eye) => span / 2 / Math.tan(fov / 2)
export const gaze = ({ pitch, yaw }: Pick<Eye, 'pitch' | 'yaw'>): [x: number, high: number, z: number] => [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
export function position(eye: Eye): [x: number, high: number, z: number] { const d = distance(eye), [x, high, z] = gaze(eye); return [eye.x - x * d, eye.high - high * d, eye.z - z * d] }
export const turned = (from: number, to: number) => { const d = to - from; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2 }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** One view on its way to another one, `t` from 0 to 1. */
export function between(a: Eye, b: Eye, t: number): Eye {
  const span = a.span * (b.span / a.span) ** t, along = Math.abs(Math.log(b.span / a.span)) > .05 ? (a.span - span) / (a.span - b.span) : t
  return { x: mix(a.x, b.x, along), z: mix(a.z, b.z, along), high: mix(a.high, b.high, along), span, pitch: mix(a.pitch, b.pitch, t), yaw: a.yaw + turned(a.yaw, b.yaw) * t, fov: 2 * Math.atan(mix(Math.tan(a.fov / 2), Math.tan(b.fov / 2), t)) }
}

/** The camera among the soldiers. */
export class Scout {
  watch: Watch = 'chief'
  private from: Eye | null = null; private t = 1; private takes = 1; private now: Eye | null = null
  private x = 0; private z = 0; private yaw = 0; private fresh = true; private seek = 0; private tx = 0; private tz = 0; private tyaw = 0; private side = .35
  /** What the player has turned and drawn nearer by hand. */
  private turn = 0; private tip = 0; private near = 1
  constructor(private readonly battle: Battle) {}
  get deep() { return this.watch !== 'chief' || this.t < 1 }
  choose(watch: Watch, flat: Eye, calm: boolean) { if (watch === this.watch) return; this.from = this.now ?? flat; this.t = calm ? 1 : 0; this.takes = watch === 'chief' ? 1.1 : 1.3; this.watch = watch; this.fresh = true; this.turn = this.tip = 0; this.near = 1; this.seek = 0 }
  /** Starts from a view of its own and glides to where the commander stands. */
  arrive(from: Eye, seconds: number) { this.from = from; this.t = 0; this.takes = seconds; this.now = from }
  /** A flight of its own is cut short as soon as the player lays a hand on the battle. */
  settle() { if (this.t < 1 && this.takes > 2 && this.now) { this.from = this.now; this.t = 0; this.takes = .5 } }
  swing(turn: number, tip: number) { this.turn += turn; this.tip = Math.max(-.25, Math.min(.7, this.tip + tip)) }
  zoom(factor: number) { this.near = Math.max(.55, Math.min(2.6, this.near / factor)) }
  /** Where the fighting is thickest, and which way our people look there. */
  private search() {
    const { crowd: c } = this.battle, cell = 6, heat = new Map<number, [n: number, x: number, z: number, dx: number, dz: number]>()
    for (let i = 0; i < c.n; i++) { if (!c.alive[i] || c.layer[i] > 1) continue; const v = c.act[i] === STRIKE ? 3 : c.foe[i] >= 0 ? .6 : 0; if (!v) continue; const k = Math.floor(c.x[i] / cell) * 64 + Math.floor(c.z[i] / cell), h = heat.get(k) ?? [0, 0, 0, 0, 0], own = c.layer[i] & 1 ? 1 : -1; h[0] += v; h[1] += c.x[i] * v; h[2] += c.z[i] * v; h[3] += Math.sin(c.hd[i]) * own; h[4] += Math.cos(c.hd[i]) * own; heat.set(k, h) }
    let best: [number, number, number, number, number] | null = null, most = 0
    for (const h of heat.values()) { const x = h[1] / h[0], z = h[2] / h[0], v = h[0] * (1.4 - Math.min(1, Math.hypot(x - this.tx, z - this.tz) / 40)); if (v > most) { most = v; best = h } }
    if (best && most > 4) { this.tx = best[1] / best[0]; this.tz = best[2] / best[0]; this.tyaw = Math.atan2(best[3], -best[4]) }
    else { const q = this.battle.squads.list.find(o => !o.side && !o.air && o.count && this.battle.entered(o)), core = this.battle.map.core; if (q) { const p = this.battle.squads.centre(q); this.tx = p.x; this.tz = p.z; this.tyaw = Math.atan2(-q.dx, q.dz) } else { this.tx = core.x; this.tz = core.z - 9; this.tyaw = 0 } }
  }
  update(dt: number, flat: Eye, share: number): Eye {
    let goal = flat
    if (this.watch !== 'chief') {
      const { hero, crowd: c } = this.battle
      if (this.watch === 'hero' && hero.i >= 0) {
        const i = hero.i, x = c.px[i] + (c.x[i] - c.px[i]) * share, z = c.pz[i] + (c.z[i] - c.pz[i]) * share; this.tx = x; this.tz = z; this.tyaw = Math.atan2(Math.sin(c.hd[i]), -Math.cos(c.hd[i])); if (this.fresh) this.yaw = this.tyaw
        this.x = this.fresh ? x : this.x + (x - this.x) * (1 - Math.exp(-dt * 9)); this.z = this.fresh ? z : this.z + (z - this.z) * (1 - Math.exp(-dt * 9)); this.yaw += turned(this.yaw, this.tyaw) * (1 - Math.exp(-dt * 1.5)); this.fresh = false
        goal = { x: this.x + Math.sin(this.yaw + this.turn) * 2.2, z: this.z - Math.cos(this.yaw + this.turn) * 2.2, high: 1.1, span: 7.6 * this.near, pitch: Math.max(.12, .3 + this.tip), yaw: this.yaw + this.turn, fov: NEAR_FOV }
      } else {
        if ((this.seek -= dt) <= 0) { this.search(); this.seek = 1.1; if (this.fresh) { this.x = this.tx; this.z = this.tz; this.yaw = this.tyaw + this.side; this.fresh = false } }
        const k = 1 - Math.exp(-dt * .9); this.x += (this.tx - this.x) * k; this.z += (this.tz - this.z) * k; this.yaw += turned(this.yaw, this.tyaw + this.side) * (1 - Math.exp(-dt * .35))
        goal = { x: this.x, z: this.z, high: .9, span: 10.5 * this.near, pitch: Math.max(.12, .3 + this.tip), yaw: this.yaw + this.turn, fov: NEAR_FOV }
      }
    }
    if (this.t < 1 && this.from) { this.t = Math.min(1, this.t + dt / this.takes); goal = between(this.from, goal, ease(this.t)) }
    return this.now = goal
  }
}
