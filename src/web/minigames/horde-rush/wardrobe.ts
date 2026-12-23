// Cosmetics live entirely in the view. Each battle gets its own lightweight copy
// of the painted pieces. Mesh coordinates, joints, physics and saved data stay intact.
import type { Shapes } from './models'
import type { TowerKind } from './tech'
import { CHIP, DOT, HALO, SHOCK, STAR, STREAK, rgb, type Fx } from './fx'

export type Slot = TowerKind | 'hero' | 'core' | 'aura' | 'kill'
export interface Paint {
  slot: Slot
  dye: string
  trim: string
  light: string
  motif: number
}
export type Livery = Partial<Record<Slot, Paint>>

// The standalone game supplies its own reader. The arcade never imports reward
// data or reads the standalone game's progress.
let reader: (() => Livery) | undefined
export function registerLivery(provider: () => Livery) { reader = provider }
export function battleLivery(): Livery {
  return typeof document !== 'undefined' && document.documentElement?.dataset.game === 'horde-rush' ? reader?.() ?? {} : {}
}

const preserve = [0x241f33, 0xffc99e, 0x8c4d29]
const hex = (css: string) => parseInt(css.slice(1), 16)
function shade(material: number, paint: Paint, glow = 0) {
  if (material === 0xff00ff || (paint.slot === 'hero' && preserve.includes(material))) return material
  const r = material >> 16, g = material >> 8 & 255, b = material & 255
  const value = Math.max(r, g, b), neutral = value - Math.min(r, g, b) < 45
  // Preserve the highlights of the original stones and the shadows between plates.
  const bright = glow > 0 || g >= 215 && b >= 240 && r < 170
  const cape = paint.slot === 'hero' && material === 0xffb329
  const color = hex(bright ? paint.light : !cape && r > 238 && g > 150 && b < 146 ? paint.trim : paint.dye)
  const k = bright ? .96 : neutral && value > 160 ? .3 : .86
  const mix = (old: number, next: number) => Math.round(old * (1-k) + next * k * (.27 + .73 * value / 255))
  return mix(r, color >> 16) << 16 | mix(g, color >> 8 & 255) << 8 | mix(b, color & 255)
}

export function dress(shapes: Shapes, worn: Livery) {
  let painted = shapes
  for (const paint of Object.values(worn)) {
    if (!paint || !shapes[paint.slot] || paint.slot === 'kill' || paint.slot === 'aura') continue
    if (painted === shapes) painted = { ...shapes }
    const parts = painted[paint.slot] = {} as Shapes[string]
    for (const [joint, pieces] of Object.entries(shapes[paint.slot])) {
      parts[joint] = pieces.map(p => ({ ...p, color: shade(p.color, paint, p.glow) }))
    }
  }
  return painted
}

/** Use the usual ground and sprite batches. Keep the existing hero marker and
 * avoid large circles or red flashes that could be mistaken for a boss warning. */
export function aura(fx: Fx, paint: Paint, x: number, z: number, calm: boolean) {
  const n = 3 + paint.motif % 5, double = paint.motif >= 5, t = calm ? 0 : fx.time.value
  const spin = t * (double ? -.7 : .55), c = rgb(paint.light), edge = rgb(paint.trim)
  for (let i = 0; i < n; i++) {
    const a = spin + i * Math.PI * 2 / n, r = 1.25 + .075 * Math.cos(a + t)
    const px = x + Math.cos(a)*r, pz = z + Math.sin(a)*r
    fx.mark(SHOCK, px, pz, .21, c, .95, .35)
    fx.beam(px,.075,pz,px,.29,pz,.135,edge,.95,.35)
    if (double) fx.mark(SHOCK, x + Math.cos(a+.29)*1.1, z + Math.sin(a+.29)*1.1, .13, edge, .85, .3)
  }
}
export function flourish(fx: Fx, paint: Paint, x: number, y: number, z: number, calm: boolean) {
  const n = calm ? 1 : 3 + paint.motif % 5, inward = paint.motif >= 5 && !calm
  const c = rgb(paint.light), edge = rgb(paint.trim)
  fx.puff(inward ? HALO : STAR, x, y + .75, z, c, { life:.34, size:.68, a:.9, rot:0, grow:.16 })
  if (calm) return
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n, dx = Math.sin(a), dz = Math.cos(a), speed = inward ? -2 : 2.6
    const trail = paint.motif%3 === 1
    fx.puff(trail ? STREAK : inward ? DOT : CHIP, x + (inward ? dx : 0), y + .56, z + (inward ? dz : 0), i%2 ? c : edge,
      { size:trail ? .09 : .155, life:.45, vx:dx*speed, vz:dz*speed, vy:inward ? 2.6 : 1.65, a:.85, spin:5, rot:a, long:trail ? 3.5 : undefined })
  }
}
