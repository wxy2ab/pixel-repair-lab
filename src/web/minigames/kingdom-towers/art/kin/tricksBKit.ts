// What the second half of the trick troops shares: parts with a will of their own, patches of an egg, rows of teeth, sails and leaves of
// paper, and a worm that crawls on its rings.
import { Body, clamp, type Clip, type ClipName, ease, lerp, loop, once, type Rig, step, STRIKE, times, track, turn, wave } from '../moves'
import type { Paint, Smith, Vec } from '../smith'
import { along } from './tricksKit'

const PI = Math.PI
/** A jaw, a tail, a lid, a second head: where it is tied and how it is turned at every moment of every motion. */
export interface Part { on: number; at: Vec; way: (t: number, name: ClipName) => Vec; /** How far it is pushed out of its place. */ push?: (t: number, name: ClipName) => Vec; size?: (t: number, name: ClipName) => number }
/** Adds one bone for each, in this order, after all the others. A part may hang on one that came before it. */
export const joined = (...list: readonly Part[]) => (rig: Rig): Rig => {
  const n = rig.bones, clips: Rig['clips'] = {}, upper = new Set(rig.upper); list.forEach(({ on }, k) => { if (upper.has(on)) upper.add(n + k) })
  for (const [name, clip] of Object.entries(rig.clips) as [ClipName, Clip][]) clips[name] = { ...clip, at: t => {
    const p = clip.at(t), all = new Body(n + list.length); all.q.set(p.q); all.p.set(p.p); all.s.set(p.s)
    list.forEach(({ on, at: [x, y, z], way, push, size }, k) => { const s = all.s[on], [a, b, c] = push?.(t, name) ?? [0, 0, 0]; all.hang(n + k, on, [(x + a) * s, (y + b) * s, (z + c) * s], turn(...way(t, name))); all.s[n + k] = s * (size?.(t, name) ?? 1) }); return all
  } }
  return { ...rig, bones: n + list.length, upper, clips }
}
/** Motions of his own in place of the common ones. */
export const acting = (clips: Rig['clips']) => (rig: Rig): Rig => ({ ...rig, clips: { ...rig.clips, ...clips } })

/** A spot on an egg: `a` runs around it, 0 is ahead and PI/2 to the right, `e` up and down. */
export const onEgg = ([x, y, z]: Vec, [rx, ry, rz]: Vec, a: number, e: number, k = 1): Vec => [x + Math.cos(e) * Math.cos(a) * rx * k, y + Math.sin(e) * ry * k, z + Math.cos(e) * Math.sin(a) * rz * k]
/** A patch of the skin of an egg between two turns around it and between two heights, which may change along the way. */
export const patch = (f: Smith, look: Paint, at: Vec, r: Vec, [a0, a1]: readonly [number, number], low: (u: number) => number, high: (u: number) => number, { rows = 3, many = 8, thick = .02 }: { rows?: number; many?: number; thick?: number } = {}) => {
  if (f.far) { rows = Math.max(1, rows - 1); many = Math.max(3, Math.round(many * (f.far > 1 ? .5 : .7))) }
  return f.sheet(look, Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: many + 1 }, (_, k): Vec => { const u = k / many, lo = low(u); return onEgg(at, r, a0 + (a1 - a0) * u, lo + (high(u) - lo) * i / rows) })), thick)
}
/** Teeth along the edge of a mouth in an egg. They point up, or down with a negative length. */
export const teeth = (f: Smith, look: Paint, at: Vec, r: Vec, [a0, a1]: readonly [number, number], edge: (u: number) => number, many: number, thick: number, long: number) => f.keep(() => {
  if (f.far) { many = Math.max(3, Math.round(many * .6)); thick *= 1.5 }
  for (let k = 0; k < many; k++) { const u = (k + .5) / many, a = a0 + (a1 - a0) * u, big = 1 + (k % 2 ? 0 : .35), from = onEgg(at, r, a, edge(u)), to = onEgg(at, r, a, edge(u) + long / r[1] * big, 1.02); f.gem(look, from, thick * big, Math.abs(long) * big, { sides: 4, tip: .95, foot: 0, turn: along(from, to)[0] }) }
})
/** A leaf of paper with writing on it, held by its upper end. It lies in the plane that looks along x. */
export const slip = (f: Smith, look: Paint, ink: Paint, [x, y, z]: Vec, [wide, long]: readonly [number, number], way: Vec = [0, 0, 0], bend = .04) => f.at([x, y, z], way, () => {
  f.sheet(look, [0, .5, 1].map((v): Vec[] => [[bend * v * v, -long * v, -wide / 2], [bend * v * v, -long * v, wide / 2]]), .008)
  f.fine(() => { for (const [v, k] of [[.18, .62], [.42, .8], [.68, .5]] as const) { f.block(ink, [bend * v * v + .007, -long * v, 0], [.004, wide * .12, wide * k], { edge: 0 }) } f.block(ink, [bend * .2 + .007, -long * .46, 0], [.004, long * .66, wide * .12], { edge: 0 }) })
})

/** Something that crawls on rings: `parts` of them, each `long` metres after the other, as thick as twice `high`. Bone 0 is the head. */
export interface Worm { parts: number; long: number; high: number; /** How many of them it lifts off the ground when it rears up. */ rear?: number; lift?: number }
export const worm = ({ parts, long, high, rear = 3, lift = high * .55 }: Worm): Rig => {
  interface Crawl { up?: number; nod?: number; look?: (k: number) => number; move?: (k: number) => readonly [x: number, y: number]; swell?: (k: number) => number; pull?: number; roll?: number; curl?: number; y?: number }
  const pose = ({ up = 0, nod = 0, look = () => 0, move = () => [0, 0], swell = () => 1, pull = 1, roll = 0, curl = 0, y = 0 }: Crawl) => {
    const p = new Body(parts), at: Vec[] = []; let x = -(parts - 1) / 2 * long * pull, h = high + y, z = 0, yaw = -curl * (parts - 1) / 2
    for (let k = parts - 1; k >= 0; k--) { at[k] = [x, h, z]; const w = clamp(1 - (k - 1) / rear), a = up * w * (2 - w); yaw += curl + look(k); x += Math.cos(a) * Math.cos(yaw) * long * pull; h += Math.sin(a) * long; z += Math.cos(a) * Math.sin(yaw) * long * pull }
    for (let k = 0; k < parts; k++) { const [dx, dy] = move(k); at[k] = [at[k][0] + dx, at[k][1] + dy, at[k][2]] }
    for (let k = 0; k < parts; k++) {
      const a = at[Math.max(0, k - 1)], b = at[Math.min(parts - 1, k + 1)], dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2]
      p.put(k, at[k], times(turn(Math.atan2(dz, dx) + (k ? 0 : look(0)), Math.atan2(dy, Math.hypot(dx, dz)) + (k ? 0 : nod)), turn(0, 0, roll * (1 - k * .02)))); p.s[k] = swell(k)
    }
    return p
  }
  const breath = (t: number) => (k: number) => 1 + wave(t, -k / parts) * .035, crawl = (frames: number, far: number, high_: number) => loop(frames, t => pose({ move: k => { const [x, y] = step(t + k / parts * .9, far, high_, .55); return [x, y] }, swell: k => 1 + Math.max(0, wave(t, k / parts * .9 + .55)) * .07, look: k => wave(t, k * .13) * .03 }))
  const still = (t: number, k: number) => wave(t, k * .1) * .02
  return { bones: parts, upper: new Set(), waist: 0, stride: long * 1.5, runs: long * 2.1, middle: high, clips: {
    idle: loop(64, t => pose({ up: .22 + wave(t) * .08, nod: -.1 + wave(t, .2) * .1, look: k => k < 3 ? wave(t, .1 * k) * .12 : still(t, k), swell: breath(t * 2) })), guard: loop(30, t => pose({ up: .55 + wave(t) * .06, nod: -.4, swell: breath(t), look: k => still(t, k) })), walk: crawl(34, long * .85, lift), run: crawl(24, long * 1.15, lift * 1.3),
    // The front half stands up like a snake and comes down as a whole.
    hit: once(28, t => { const [up, nod, x] = track(t, [[0, [.22, -.1, 0]], [.3, [1.15, -.35, -.05], 'o'], [.37, [1.2, -.3, -.05]], [STRIKE, [-.12, .12, .16], 'i'], [.56, [-.06, .05, .12]], [1, [.22, -.1, 0]]]); return pose({ up, nod, move: k => [x * (1 - k / parts), 0], swell: k => 1 + (t > STRIKE && t < .6 ? .06 : 0) * (1 - k / parts) }) }),
    // Its head draws figures in the air: that is how silk is laid.
    cast: once(48, t => { const [up] = track(t, [[0, [.22]], [.2, [1.05], 'o'], [.82, [1.05]], [1, [.22]]]), k_ = Math.sin(clamp(t) * PI); return pose({ up, nod: -.35 + wave(t * 4, .25) * .3 * k_, look: k => k < 3 ? wave(t * 4) * .34 * k_ : 0, swell: breath(t * 3) }) }), channel: loop(24, t => pose({ up: .9 + wave(t) * .05, nod: -.3 + wave(t, .25) * .25, look: k => k < 3 ? wave(t) * .3 : 0, swell: breath(t) })),
    hurt: once(16, t => { const u = Math.exp(-t * 3.4) * Math.sin(Math.min(1, t * 5) * PI / 2); return pose({ pull: 1 - .2 * u, up: .5 * u, swell: () => 1 + .1 * u, move: k => [0, Math.sin(k / (parts - 1) * PI) * high * .5 * u] }) }), stun: loop(30, t => pose({ up: .3 + wave(t) * .08, nod: .2, look: k => k < 3 ? wave(t, .25) * .2 : wave(t, k * .1) * .04, roll: wave(t) * .12 })),
    air: loop(18, t => pose({ curl: wave(t) * .16, up: wave(t, .25) * .4, roll: wave(t, .1) * .5, move: k => [0, wave(t, k * .16) * high * .6] })), cheer: loop(22, t => pose({ up: .8 + wave(t) * .2, look: k => k < 3 ? wave(t, .25) * .16 : 0 })), shout: once(28, t => pose({ up: .22 + Math.sin(t * PI) * .7, nod: .2 * Math.sin(t * PI) })), rise: once(22, t => { const u = 1 - ease(t); return pose({ curl: .5 * u, y: -high * .3 * u, up: .22 * (1 - u) }) }),
    // It rolls over and curls up.
    die: once(34, t => { const u = ease(clamp(t * 1.3)), k_ = Math.sin(clamp(t * 1.6) * PI); return pose({ roll: PI * .62 * u, curl: 1.9 / parts * u, y: k_ * high * .5 - high * .12 * u, pull: 1 - .12 * u }) }), die2: once(30, t => { const u = ease(clamp(t * 1.25)); return pose({ roll: -PI * .55 * u, curl: -1.5 / parts * u, y: -high * .1 * u, up: .5 * Math.sin(u * PI), pull: lerp(1, .9, u) }) }),
  } }
}
