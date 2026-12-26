// Everything solid that flies, bounces and comes to rest: swords knocked out of hands, shields, helmets, planks, wheels, bricks, and
// the arrows that stay in the ground. They lie about for a while, so that a field that has been fought over looks like one.
import { WATER_Y } from '../lay'
import { stand, type Stand, type Things } from './things'

interface Piece extends Stand { model: string; level: number; vx: number; vy: number; vz: number; wy: number; wp: number; wr: number; at: number; lies: number; state: 0 | 1; thick: number; r: number; /** Leaves a trail of smoke or fire behind it. */ trail: number; wet: boolean }
const FALL = 14, SINK = 1.3
/** How thick they are where they lie, and how far they reach. */
const BULK: Record<string, readonly [number, number]> = { wheel: [.08, .5], beam: [.09, .9], brick: [.11, .3], stone: [.09, .2], drum: [.2, .4], helm: [.1, .25], horned: [.1, .35], skull: [.08, .2], ember: [.07, .2], pike: [.03, 1.1], lance: [.05, 1], bow: [.03, .5], staff: [.05, .7], hammer: [.1, .5], club: [.1, .5], missile: [.3, .6], wing: [.03, .6] }

export class Loot {
  private readonly pieces: Piece[] = []; readonly most: number
  /** Called when something heavy comes down. */
  onLand: ((x: number, z: number, heavy: number) => void) | null = null
  onSplash: ((x: number, z: number, size: number) => void) | null = null
  onTrail: ((kind: number, x: number, y: number, z: number) => void) | null = null
  constructor(private readonly things: Things, quality: number, private readonly high: (x: number, z: number) => number) { this.most = [110, 260, 480, 720][quality] }
  get count() { return this.pieces.length }
  /** Throws something into the air. `level` 1 belongs to the kingdom, 2 to the horde. */
  toss(model: string, level: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, { size = 1, lies = 7, tint = 0xffffff, trail = 0, spin = 1 }: { size?: number; lies?: number; tint?: number; trail?: number; spin?: number } = {}) {
    if (this.pieces.length >= this.most) this.pieces.splice(0, this.pieces.length - this.most + 1)
    const [thick, r] = BULK[model] ?? [.03, .45], w = () => (Math.random() - .5) * 2 * spin
    this.pieces.push({ ...stand({ x, z, y, size, yaw: Math.random() * 6.283, pitch: w() * 2, roll: w() * 2, tint, seed: Math.random() * .99 }), model, level, vx, vy, vz, wy: w() * 9, wp: w() * 13, wr: w() * 9, at: 0, lies: lies * (.75 + Math.random() * .5), state: 0, thick: thick * size, r: r * size, trail, wet: false })
  }
  /** An arrow in the ground, or in whatever it has struck. `down` is how steeply it came. */
  stick(model: string, level: number, x: number, y: number, z: number, yaw: number, down: number, lies = 6) {
    if (this.pieces.length >= this.most) this.pieces.splice(0, this.pieces.length - this.most + 1)
    this.pieces.push({ ...stand({ x, z, y, size: 1, yaw, pitch: -down, roll: 0, seed: Math.random() * .99 }), model, level, vx: 0, vy: 0, vz: 0, wy: 0, wp: 0, wr: 0, at: 0, lies: lies * (.7 + Math.random() * .6), state: 1, thick: 0, r: .6, trail: 0, wet: false })
  }
  frame(dt: number) {
    const { pieces, things } = this; let kept = 0
    for (const p of pieces) {
      if (!p.state) {
        p.vy -= FALL * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.yaw += p.wy * dt; p.pitch += p.wp * dt; p.roll += p.wr * dt
        const land = this.high(p.x, p.z) + p.thick; if (p.trail) this.onTrail?.(p.trail, p.x, p.y, p.z)
        if (land < WATER_Y && p.y < WATER_Y) { if (!p.wet) { p.wet = true; p.trail = 0; p.lies = 3; if (p.r > .3) this.onSplash?.(p.x, p.z, p.r); p.wp *= .2; p.wr *= .2; p.wy *= .2 } p.vy = Math.max(p.vy, -.7); p.vx *= .9; p.vz *= .9 }
        if (p.y < land && p.vy < 0) {
          if (p.r > .35 && p.vy < -4) this.onLand?.(p.x, p.z, p.r)
          p.y = land; const hard = -p.vy
          if (hard > 2.4) { p.vy = hard * .32; p.vx *= .55; p.vz *= .55; p.wp *= -.55; p.wr *= .5; p.wy *= .6 }
          else { p.state = 1; p.vx = p.vz = p.vy = 0; p.trail = 0; p.pitch = Math.round(p.pitch / Math.PI) * Math.PI + (Math.random() - .5) * .16; p.roll = Math.round(p.roll / Math.PI) * Math.PI + (Math.random() - .5) * .16 }
        }
      } else p.at += dt
      const left = p.lies - p.at; if (left < -SINK) continue
      if (p.state && p.model !== 'ember') p.wear = -Math.min(.82, p.at * 1.1)
      pieces[kept++] = p; const y = p.y; if (left < 0) p.y = y + left * .16
      things.put(p.model, p.level, 0, p, p.r); p.y = y
    }
    pieces.length = kept
  }
  clear() { this.pieces.length = 0 }
}
