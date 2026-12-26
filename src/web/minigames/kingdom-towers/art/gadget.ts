// Bodies out of parts that hang on one another: towers with their turning heads, engines, fountains, everything that whirrs and
// strikes without being alive.
import { Body, clamp, loop, once, plus, type Rig, times, turn } from './moves'
import type { Vec } from './smith'

export interface Way { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; size: number }
export interface Moving {
  /** Where it hangs when nothing happens, and how it is turned there. */
  at: Vec; turn?: Vec
  /** The bone it hangs on: 0 is the base, 1 the first part, 2 the second. */
  on?: number
  /** What it does all the time, once round from 0 to 1; how far it is off its place. It must end as it began. */
  idle?: (t: number) => Partial<Way>
  /** What a shot adds to that. The shot leaves at STRIKE; at 0 and at 1 there is nothing to add. */
  fire?: (t: number) => Partial<Way>
}
/** The base is bone 0, the parts follow in their order. Parts in `upper` turn with the aim about a point `waist` above the ground on
 *  the middle axis, and only they take part in a shot; everything else keeps turning meanwhile. */
export function gadget(parts: readonly Moving[], { upper = [], waist = 0, frames = 72, middle = 1 }: { upper?: readonly number[]; waist?: number; frames?: number; middle?: number } = {}): Rig {
  const pose = (t: number, shot: number | null, sag = 0) => {
    const p = new Body(parts.length + 1); p.put(0, [0, 0, 0], turn(0)); const s = [1]
    parts.forEach(({ at, turn: rest = [0, 0, 0], on = 0, idle, fire }, k) => {
      const a = idle?.(t) ?? {}, b = shot === null ? {} : fire?.(shot) ?? {}, sum = (key: keyof Way) => (a[key] ?? 0) + (b[key] ?? 0), size = (a.size ?? 1) * (b.size ?? 1), much = s[on]
      const spot: Vec = [at[0] * much + sum('x'), at[1] * much + sum('y'), at[2] * much + sum('z')]
      p.hang(k + 1, on, spot, times(turn(rest[0], rest[1], rest[2]), turn(sum('yaw'), sum('pitch') - (upper.includes(k + 1) && on === 0 ? sag : 0), sum('roll')))); s.push(much * size); p.s[k + 1] = Math.max(.001, much * size)
    }); return p
  }
  return { bones: parts.length + 1, upper: new Set(upper), waist, stride: 2, runs: 2, middle, split: true, clips: { idle: loop(frames, t => pose(t, null)), hit: once(30, t => pose(0, clamp(t))), stun: loop(2, () => pose(0, null, .34)) } }
}
/** Drawn back until the shot, thrown the other way by it, and home: for `fire`. */
export const kick = (t: number, back: number, forth: number) => t < .45 ? back * (t / .45) ** 2 : forth * Math.exp(-(t - .45) * 7) * Math.cos((t - .45) * 9) * (1 - (t - .45) / .55)
/** Swells until the shot and bursts. */
export const swell = (t: number, much: number) => 1 + (t < .45 ? much * (t / .45) ** 2 : much * .5 * Math.exp(-(t - .45) * 9) * (1 - (t - .45) / .55))
/** Once up and down in a round, `shift` later than others. */
export const sway = (t: number, much: number, shift = 0, often = 1) => Math.sin((t * often + shift) * Math.PI * 2) * much
export { plus }
