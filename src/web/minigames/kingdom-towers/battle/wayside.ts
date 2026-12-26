// The small scenes by the wayside: somebody fells a tree, stalks a deer, digs for treasure. The rules know nothing of them. Each runs on
// a clock of its own and is drawn from that clock alone, so that it makes no difference whether anybody was looking; only the spirits of
// the rocks mind the armies, and everybody has a look when somebody marches past, and cheers when the battle is won.
import type { Vignette, VignetteKind } from '../../hero-towers/types'
import { ARMS } from '../art/arms'
import { GRIP, WAYSIDE_FOLK as FOLK } from '../art/kin/wayside'
import { WAYSIDE_BEASTS as BEASTS } from '../art/kin/waysideBeasts'
import { BRANCH, LEDGES, SEAT_OF_CHIEF, WAYSIDE_THINGS as THINGS } from '../art/kin/waysideThings'
import { type ClipName, HAND } from '../art/moves'
import { WILD } from '../art/wild'
import { Actor } from '../scene/actor'
import type { Model } from '../scene/cast'
import type { Paint } from '../scene/fx'
import { CHIP, COIN, DROP, DUST, FLAKE, LEAFLET, NOTE, PETAL, SPARK, SPLINT, STAR } from '../scene/motes'
import { SIZE, X, Y, Z } from '../scene/skin'
import { shoreline } from '../scene/yards'
import type { Extra } from './extra'
import { clamp, cos, ease, hypot, max, min, type Piece, random, sin, some, STRIKE, type World } from './world'

const { atan2, floor, PI } = Math
const mix = (a: number, b: number, k: number) => a + (b - a) * k
type Spot2 = readonly [x: number, z: number]
type Spot3 = readonly [x: number, y: number, z: number]
/** What somebody is doing in this picture. `face` is a direction in the scene, `play` a motion with the moment it is at. */
interface Doing {
  y?: number; face?: Spot2 | number; quick?: number; loop?: ClipName; rate?: number; play?: ClipName; at?: number; size?: number; tumble?: number; squash?: number; rank?: number; curious?: boolean
  /** How dark his shadow is, how high the ground is under him, and whether he is only placed and not drawn yet. */
  shade?: number; ground?: number; wait?: boolean
}
class Scene {
  t = 0
  readonly cold: boolean; readonly dry: boolean
  /** What lies on the stones: moss, snow, something dry, or ash. */
  readonly cover: number
  readonly memo: Record<string, number> = {}
  readonly shore: (a: number) => number
  px = 0; pz = 0
  private readonly c: number; private readonly s: number
  private readonly folk = new Map<string, Actor>(); private readonly beats = new Map<string, number>()
  constructor(readonly w: World, readonly v: Vignette, index: number) {
    const { biome } = w.engine.level.map; this.t = 60 + index * 3.7 + v.x * .31; this.c = cos(v.rot); this.s = sin(v.rot); this.shore = shoreline(v)
    this.cold = biome === 'snow' || biome === 'storm'; this.dry = biome === 'desert' || biome === 'volcano'; this.cover = this.cold ? .3 : biome === 'volcano' ? .7 : this.dry ? .5 : .1
  }
  get size() { return this.v.size }
  /** From the scene's metres to the map's. */
  at(x: number, z: number) { const { v, c, s } = this; this.px = v.x + (x * c + z * s) * v.size; this.pz = v.z + (z * c - x * s) * v.size }
  yaw(dx: number, dz: number) { return atan2(dz * this.c - dx * this.s, dx * this.c + dz * this.s) }
  /** A thing that stands there; `turn` is counted in the scene. */
  put(model: Model | undefined, x: number, y: number, z: number, more: Piece = {}) { this.at(x, z); return this.w.piece(model, this.px, y * this.size, this.pz, { ...more, yaw: (more.yaw ?? 0) - this.v.rot, size: (more.size ?? 1) * this.size }) }
  spray(shape: number, x: number, y: number, z: number, tone: Paint, n: number, speed: number, more: Parameters<World['fx']['spray']>[7] = {}) { this.at(x, z); const { size } = this; this.w.fx.spray(shape, this.px, y * size, this.pz, tone, n, speed * size, more) }
  splash(x: number, z: number, much: number) { this.at(x, z); this.w.land.splash(this.px, this.pz, this.w.now, much); if (much > .4) this.w.fx.spray(DROP, this.px, .06, this.pz, 0xd8ecf6, 12 * much, 2.6 * much, { size: .075, end: .03, life: .6, gravity: 9, up: 1.1 }) }
  /** True once for every new number, and never for the first. */
  beat(name: string, n: number) { const old = this.beats.get(name); this.beats.set(name, n); return old !== undefined && old !== n && this.w.dt > 0 }
  /** Somebody of the scene. Where he stands is told in its own metres; what he does is up to the clock. */
  body(name: string, model: Model, x: number, z: number, { y = 0, face, quick = 9, loop = 'idle', rate = .34, play, at = 0, size = .92, tumble = 0, squash = 1, shade = 1, ground = 0, wait = false, rank = 0, curious = false }: Doing = {}) {
    const { w, v } = this; let a = this.folk.get(name); const tall = size * v.size; if (!a) this.folk.set(name, a = new Actor(w.crowd.form(model), tall, (this.folk.size * .37 + v.x * .13) % 1)); else a.become(w.crowd.form(model))
    this.at(x, z); if (face !== undefined) a.face(typeof face === 'number' ? face - v.rot : this.yaw(face[0], face[1]), w.dt, quick)
    a.rank = rank; a.squash = squash; a.tick(w.now, w.dt, loop, rate, play ?? null, at); a.place(this.px, y * v.size, this.pz); if (curious) this.look(a, x, z); else a.rest(w.dt)
    a.tumble = tumble; if (tumble) { a.axisX = sin(a.yaw); a.axisZ = -cos(a.yaw); a.over() }
    a.marks(0); return wait ? a : this.show(a, shade, ground)
  }
  show(a: Actor, shade = 1, ground = 0) { const { w } = this; if (w.crowd.put(a.form, a.n) && shade > 0) w.fx.marks.shade(a.n[X], a.n[Z], a.form.wide * a.n[SIZE] * .8, .28 * shade, ground * this.size + .022); return a }
  /** Looks after whoever marches past. */
  private look(a: Actor, x: number, z: number) { this.at(x, z); const { w } = this, f = w.foes.nearest(this.px, this.pz, 6); if (f) a.aim(atan2(f.z - this.pz, f.x - this.px), 0, w.dt, .9); else a.rest(w.dt) }
  /** Where a hand is, on the map. */
  hand(a: Actor, side: 0 | 1, out: number[]) { a.spot(this.w.crowd, HAND[side], [0, 0, 0], out); return out }
  won() { return this.w.engine.phase === 'won' }
}
const spot = [0, 0, 0]
/** From one place to the next at a walk. */
const between = (a: Spot2, b: Spot2, k: number): Spot2 => [mix(a[0], b[0], k), mix(a[1], b[1], k)]
const toward = (a: Spot2, b: Spot2): Spot2 => [b[0] - a[0], b[1] - a[1]]
const far = (a: Spot2, b: Spot2) => hypot(b[0] - a[0], b[1] - a[1])

// ---- the woodcutter -------------------------------------------------------------------------------------------------------------------
const TREE: Spot2 = [.8, -.5], FELLING: Spot2 = [.36, .2], BLOCK: Spot2 = [-1.35, .95], SPLITTING: Spot2 = [-.7, .6]
/** Where the halves come to lie, round the block. */
const HALVES: readonly (readonly [x: number, z: number, turn: number])[] = [[-.46, -.12, 1.2], [.12, .48, .2], [-.3, .42, 2.3], [.02, -.44, 1.75], [-.58, .22, .6], [.36, .42, 2.8]]
const FLIGHT_ = .42
function woodcutter(s: Scene) {
  const { w } = s, round = 18.8, n = floor(s.t / round), t = s.t - n * round, felling = t < 6.9, blow = felling ? floor(t / 1.15) : 5, phase = felling ? t / 1.15 - blow : 0
  const { biome } = w.engine.level.map, kind = s.cold ? 'snowpine' : biome === 'meadow' || biome === 'swamp' ? 'oak' : biome === 'crystal' ? 'mushroom' : 'deadtree', since = felling ? (phase - .5) * 1.15 : -1
  const [tx, tz] = TREE, shiver = since > 0 && since < .45 ? sin(since * 42) * .03 * (1 - since / .45) : 0, near = kind === 'mushroom' ? .3 : .19
  s.put(WILD[kind]?.[0], tx, 0, tz, { yaw: 3.1, roll: shiver, size: kind === 'mushroom' ? 1.3 : 1 })
  s.memo.deep = min(1, s.memo.deep ?? .45); s.put(THINGS.notch, tx - .53 * near, .47, tz + .85 * near, { yaw: atan2(.85, -.53), size: 1.2 * s.memo.deep })
  s.put(WILD.logs?.[0], -1.25, 0, -.95, { yaw: .5, size: .85 }); s.put(THINGS.choppingblock, BLOCK[0], 0, BLOCK[1]); s.put(THINGS.chips, .5, 0, .05, { yaw: .4 }); s.put(THINGS.chips, BLOCK[0] + .2, 0, BLOCK[1] + .1, { yaw: 2, size: .9 })
  if (s.beat('chop', n * 10 + (felling && phase >= .5 ? blow + 1 : felling ? blow : 6))) {
    s.memo.deep += .04; s.spray(CHIP, tx - .16, .5, tz + .18, 0xd9b888, 7, 2.3, { size: .075, end: .05, life: .7, gravity: 8, up: .6, dir: [-.3, .3, .5] })
    if (kind !== 'deadtree') for (let k = 0; k < 2; k++) s.spray(s.cold ? FLAKE : LEAFLET, tx + some(.8), 1.9, tz + some(.6), s.cold ? 0xf4f8fc : biome === 'crystal' ? 0xb8a4c8 : 0x8a9c58, 2, .5, { size: .1, end: .07, life: 1.7, gravity: 1.3, up: -.2 })
  }
  let stand = FELLING, doing: Doing = { face: toward(FELLING, TREE), play: 'work', at: phase }, wood: Spot3 | null = null; const [bx, bz] = BLOCK
  let log = -1, u = 0
  if (!felling) {
    if (t < 9.5) doing = { face: [.2, 1], quick: 4, play: 'channel', at: (t - 6.9) / 2.6 }
    else if (t < 10.7) { const k = (t - 9.5) / 1.2; stand = between(FELLING, SPLITTING, k); doing = { face: toward(FELLING, SPLITTING), loop: 'walk', rate: far(FELLING, SPLITTING) / 1.2 * s.size } }
    else if (t < 17.6) { log = floor((t - 10.7) / 2.3); u = t - 10.7 - log * 2.3; stand = SPLITTING; doing = u < 1.1 ? { face: toward(SPLITTING, BLOCK), play: 'cast', at: u / 1.1 } : { face: toward(SPLITTING, BLOCK), play: 'hit', at: (u - 1.1) / 1.2 } }
    else { const k = (t - 17.6) / 1.2; stand = between(SPLITTING, FELLING, k); doing = { face: toward(SPLITTING, FELLING), loop: 'walk', rate: far(FELLING, SPLITTING) / 1.2 * s.size } }
  }
  if (s.won()) doing = { face: [.3, 1], loop: 'cheer', rate: .8 }
  const man = s.body('man', FOLK.woodcutter, ...stand, doing)
  if (log >= 0 && !s.won()) {
    const struck = 1.1 + .5 * 1.2
    if (u > .46 && u < .86) { s.hand(man, 1, spot); w.piece(THINGS.billet, spot[0], spot[1] - .2 * s.size, spot[2], { size: s.size, yaw: .4 }) } else if (u >= .86 && u < struck) wood = [bx, .3, bz]
    if (wood) s.put(THINGS.billet, ...wood)
    if (s.beat('split', n * 10 + log * 2 + Number(u >= struck)) && u >= struck) s.spray(SPLINT, bx, .5, bz, 0xd9b888, 7, 2.2, { size: .07, end: .05, life: .6, gravity: 8, up: .9 })
  }
  HALVES.forEach(([hx, hz, turn], k) => {
    const born = 10.7 + floor(k / 2) * 2.3 + 1.7, q = (t - born) / FLIGHT_; s.put(THINGS.split, bx + hx, .08, bz + hz, { yaw: turn, pitch: k % 3 ? -PI / 2 : PI / 2 }); if (q <= 0 || q >= 1) return
    s.put(THINGS.split, bx + hx * q, mix(.3, .08, q) + sin(q * PI) * .34, bz + hz * q, { yaw: turn, pitch: (k % 3 ? -PI / 2 : PI / 2) * ease(q) })
  })
}

// ---- the hunter -------------------------------------------------------------------------------------------------------------------------
const LURKS: Spot2 = [-1.75, .35], HOME: Spot2 = [1, -.15], BOLTED: Spot2 = [1.95, -1]
/** Where his arrows have ended up so far. */
const MISSES: readonly Spot2[] = [[1.75, .5], [1.5, .82], [1.98, .16], [1.28, .62]]
function hunter(s: Scene) {
  const { w } = s, n = floor(s.t / 10), t = s.t - n * 10, k = n % MISSES.length, target = MISSES[k], loose = 3.05, there = loose + .34
  s.put(WILD.bush?.[1], -1.28, 0, .72, { size: .95, yaw: 1 }); s.put(WILD.bush?.[0], -2.1, 0, -.35, { size: .85 }); s.put(WILD.stump?.[0], .2, 0, 1.05, { size: .75, yaw: .6 })
  const man = s.body('man', FOLK.hunter, ...LURKS, s.won() ? { face: [.4, 1], loop: 'cheer', rate: .8 } : t < 1.4 ? { face: [1, -.12], loop: 'guard', rate: .45 } : t < loose ? { face: [1, -.05], play: 'hit', at: STRIKE * min(1, (t - 1.4) / 1.25) } : t < 3.7 ? { face: [1, -.05], play: 'hit', at: mix(STRIKE, 1, (t - loose) / .65) }
    : t < 4.1 ? { face: [1, -.2], curious: true } : t < 6 ? { face: [1, -.2], loop: 'channel', rate: 1.1 } : t < 7 ? { face: [1, 0], curious: true } : { face: [1, -.12], loop: 'guard', rate: .45 })
  if (s.beat('loose', n * 2 + Number(t >= loose)) && t >= loose) { man.point(w.crowd, 'muzzle', spot); s.memo.x = spot[0]; s.memo.y = spot[1]; s.memo.z = spot[2]; s.memo.flies = n }
  for (let m = 0; m < MISSES.length; m++) if (m !== k || t >= there) { s.at(...MISSES[m]); const q = m === k ? t - there : 9; w.flying(ARMS.arrow, s.px, .16 * s.size, s.pz, .86 * cos(-s.v.rot + .1 * m), -.72 + sin(q * 46) * .12 * max(0, 1 - q * 2.2), .86 * sin(-s.v.rot + .1 * m), { size: .8 * s.size }) }
  if (t >= loose && t < there && s.memo.flies === n) {
    s.at(...target); const q = (t - loose) / (there - loose), dx = s.px - s.memo.x, dz = s.pz - s.memo.z, dy = .16 * s.size - s.memo.y; w.flying(ARMS.arrow, s.memo.x + dx * q, s.memo.y + dy * q + sin(q * PI) * .45, s.memo.z + dz * q, dx, dy + cos(q * PI) * PI * .45, dz, { size: .8 * s.size })
  }
  if (s.beat('stuck', n * 2 + Number(t >= there)) && t >= there) s.spray(DUST, target[0], .06, target[1], 0xbca888, 5, .9, { size: .12, end: .3, life: .5 })
  // The deer hears the string, not the arrow.
  let where = HOME, doing: Doing = { face: [-1, .1], loop: 'channel', rate: 1 / 4.6 }
  if (t > .5 && t < 1.35) doing = { face: [-1, .1], loop: 'guard', rate: .6, curious: true }
  else if (t >= 3.12 && t < 3.8) { const q = (t - 3.12) / .68; where = between(HOME, BOLTED, q); doing = { face: toward(HOME, BOLTED), quick: 22, loop: 'run', rate: 3.4 * s.size, y: Math.abs(sin(q * PI * 2)) * .42 } }
  else if (t >= 3.8 && t < 6.6) { where = BOLTED; doing = { face: [-1, .75], quick: 6, loop: 'guard', rate: .8, curious: true } }
  else if (t >= 6.6 && t < 8.9) { const q = (t - 6.6) / 2.3; where = between(BOLTED, HOME, q); doing = { face: toward(BOLTED, HOME), quick: 6, loop: 'walk', rate: far(HOME, BOLTED) / 2.3 * s.size } }
  s.body('deer', BEASTS.deer, ...where, { ...doing, size: .84 }); if (s.beat('bolt', n * 2 + Number(t >= 3.12)) && t >= 3.12) s.spray(DUST, HOME[0], .08, HOME[1], 0xa89878, 8, 1.5, { size: .16, end: .4, life: .7 })
}

// ---- the penguins ------------------------------------------------------------------------------------------------------------------------
/** Round and round: from the back of the queue up the block of ice, into the pool, out again and home on the belly. */
const QUEUE: Spot3 = [-1.15, 0, -1.4], FOOT_: Spot3 = [-2.02, 0, -.3], TOP: Spot3 = [-1.06, .5, -.02], ENTRY: Spot2 = [-.4, -.02], SWIM = [-PI / 2, 1.9] as const, SLIDE: Spot2 = [1.6, -1.3]
const FLOES: readonly (readonly [x: number, z: number, r: number])[] = [[.35, -.45, .3], [-.35, .5, .22], [.75, .3, .17]], LUMPS = [.5, 1.25, 2.7, 3.3, 5.6]
const COURSE = 11, FIVE = 5
function penguins(s: Scene) {
  const { w } = s; s.put(THINGS.iceblock, -1.3, 0, -.02)
  FLOES.forEach(([x, z, r], k) => s.put(THINGS.floe, x, .02 + sin(s.t * 1.4 + k) * .012, z, { size: r, yaw: k * 2 + s.t * .05, roll: sin(s.t * 1.1 + k * 2) * .05 })); LUMPS.forEach((a, k) => { const d = s.shore(a) + .22; s.put(THINGS.icelump, sin(a) * d, 0, cos(a) * d, { size: .8 + (k % 3) * .22, yaw: k * 1.7, seed: k / 5 + .05 }) })
  for (let k = 0; k < FIVE; k++) {
    const clock = s.t + k * COURSE / FIVE, n = floor(clock / COURSE), t = clock - n * COURSE, name = 'pen' + k, chick = k === FIVE - 1, size = chick ? .74 : 1, model = BEASTS[chick ? 'penguin:chick' : 'penguin'], belly = .085 * size
    const go = (a: Spot3, b: Spot3, u: number, seconds: number) => s.body(name, model, mix(a[0], b[0], u), mix(a[2], b[2], u), { y: mix(a[1], b[1], u), ground: mix(a[1], b[1], u), size, face: [b[0] - a[0], b[2] - a[2]], quick: 7, loop: 'walk', rate: hypot(b[0] - a[0], b[2] - a[2]) / seconds * s.size })
    if (s.won() && t < 1.6) s.body(name, model, QUEUE[0] - k * .1, QUEUE[2], { size, face: [.3, 1], loop: 'cheer', rate: 1 })
    else if (t < 1.6) go(QUEUE, FOOT_, t / 1.6, 1.6)
    else if (t < 2.6) go(FOOT_, TOP, t - 1.6, 1)
    else if (t < 3.3) { const u = (t - 2.6) / .7; s.body(name, model, TOP[0], TOP[2], { y: TOP[1] + (u > .6 ? sin((u - .6) / .4 * PI) * .1 : 0), size, face: [1, 0], play: 'guard', at: u, ground: TOP[1], shade: .7 }) }
    else if (t < 3.95) {
      // Every other dive has a somersault in it.
      const u = (t - 3.3) / .65; s.body(name, model, mix(TOP[0], ENTRY[0], u), mix(TOP[2], ENTRY[1], u), { y: mix(TOP[1], -.55, u * u) + sin(PI * u) * .5, size, face: [1, 0], loop: 'air', rate: 1.4, tumble: (n + k) % 2 ? u * 2.3 : u * (PI * 2 + 2.3), shade: .6 })
    } else if (t < 6.4) {
      const u = (t - 3.95) / 2.45, a = mix(SWIM[0], SWIM[1], u), r = s.shore(a) * .56, x = sin(a) * r, z = cos(a) * r, deep = u < .1 ? .5 * (1 - u / .1) : u > .93 ? .5 * (u - .93) / .07 : 0
      s.body(name, model, x, z, { y: -.17 * size - deep + sin(t * 5) * .02, size, face: [cos(a), -sin(a)], quick: 12, loop: 'air', rate: 1.7, tumble: 1.5, shade: 0 })
      if (s.beat('dive' + k, n)) s.splash(...ENTRY, 1.1); if (s.beat('wake' + k, floor(clock * 2.6)) && !deep) s.splash(x, z, .32)
    } else if (t < 6.9) {
      const u = (t - 6.4) / .5, a = SWIM[1], from = s.shore(a) * .56, to = s.shore(a) + .3, r = mix(from, to, u); s.body(name, model, sin(a) * r, cos(a) * r, { y: mix(-.6, 0, u) + sin(PI * u) * .75, size, face: [sin(a), cos(a)], quick: 20, loop: 'air', rate: 1.6, tumble: mix(-.5, 1.45, u), shade: .6 })
      if (s.beat('pop' + k, n)) s.splash(sin(a) * (from + .2), cos(a) * (from + .2), .9)
    } else {
      const a = SWIM[1], r = s.shore(a) + .3, x0 = sin(a) * r, z0 = cos(a) * r
      if (t < 8.1) { const u = 1 - (1 - (t - 6.9) / 1.2) ** 2; s.body(name, model, mix(x0, SLIDE[0], u), mix(z0, SLIDE[1], u), { y: -belly, size, face: [SLIDE[0] - x0 + sin(u * 5) * .5, SLIDE[1] - z0], quick: 8, loop: 'air', rate: .5, tumble: 1.45 }); if (w.often(9 * (1 - u))) s.spray(FLAKE, mix(x0, SLIDE[0], u), .06, mix(z0, SLIDE[1], u), 0xf0f5fa, 1, .7, { size: .1, end: .05, life: .5, gravity: 3 }) }
      else if (t < 9.1) { const u = t - 8.1, up = ease(u / .45); s.body(name, model, ...SLIDE, { y: -belly * (1 - up), size, face: up < .5 ? [SLIDE[0] - x0, SLIDE[1] - z0] : [QUEUE[0] - SLIDE[0], QUEUE[2] - SLIDE[1]], quick: 5, loop: u < .4 ? 'air' : 'cheer', rate: 2.2, tumble: 1.45 * (1 - up) }); if (s.beat('dry' + k, n * 2 + Number(u > .55)) && u > .55) s.spray(DROP, SLIDE[0], .5, SLIDE[1], 0xdcecf6, 9, 1.7, { size: .06, end: .03, life: .5, gravity: 7 }) }
      else go([SLIDE[0], 0, SLIDE[1]], QUEUE, (t - 9.1) / 1.9, 1.9)
    }
  }
}

// ---- the goblins ---------------------------------------------------------------------------------------------------------------------------
const RAIL = 1.15, WAY = 1.15, CIRCUIT = 12
function goblins(s: Scene) {
  s.put(THINGS.lode, 0, 0, -.65); s.put(THINGS.rails, 0, 0, RAIL); s.put(THINGS.oreheap, 1.62, 0, .5)
  for (const [k, x, z] of [[0, -.95, -.18], [1, .95, -.14]]) {
    const clock = (s.t + k * .47) / .9, phase = clock - floor(clock), dir: Spot2 = [-x * .75, -.65 - z + .1]
    s.body('miner' + k, FOLK['miner:goblin'], x, z, s.won() ? { face: [.2, 1], loop: 'cheer', rate: .9 } : { face: dir, play: 'work', at: phase }); if (!s.won() && s.beat('pick' + k, floor(clock + .5))) { s.spray(SPARK, x * .42, .42, -.42, 0xffe0b0, 4, 2.6, { size: .05, end: .015, life: .32, gravity: 8, up: .8, stretch: 4, power: 1.5 }); s.spray(CHIP, x * .42, .42, -.42, random() < .5 ? 0x9a86c4 : 0x807a8a, 4, 2.1, { size: .08, end: .05, life: .6, gravity: 8, up: .9 }) }
  }
  // The cart goes full to the right and empty back; he who pushes it walks round it at either end.
  const t = s.t % CIRCUIT, n = floor(s.t / CIRCUIT); let cart = -WAY, x = -WAY - .82, z = RAIL, face: Spot2 = [1, 0], push = false, step = .5, full = 0
  if (t < 1.5) { full = t > .3 ? 2 : 1; step = 0 }
  else if (t < 5) { const u = ease((t - 1.5) / 3.5); cart = mix(-WAY, WAY, u); x = cart - .82; push = true; full = 2 }
  else if (t < 7) { const u = ease((t - 5) / 2), a = PI * (1 - u); cart = WAY; x = cart + .82 * cos(a); z = RAIL + .62 * sin(a); face = u < .97 ? [sin(a), cos(a) * -.76] : [-1, 0]; full = t < 5.5 ? 2 : t < 6 ? 1 : 0; if (s.beat('dump', n * 3 + (t < 5.5 ? 0 : t < 6 ? 1 : 2))) s.spray(CHIP, WAY + .25, .5, RAIL - .25, 0x867e92, 9, 1.8, { size: .13, end: .09, life: .7, gravity: 9, up: .6, dir: [.3, .2, -.7] }) }
  else if (t < 10.5) { const u = ease((t - 7) / 3.5); cart = mix(WAY, -WAY, u); x = cart + .82; face = [-1, 0]; push = true }
  else { const u = ease((t - 10.5) / 1.5), a = PI * u; x = cart + .82 * cos(a); z = RAIL + .62 * sin(a); face = u < .97 ? [-sin(a), cos(a) * .76] : [1, 0]; full = u > .6 ? 1 : 0 }
  if (s.beat('load', n * 2 + Number(t < 1.5 && t > .3))) s.spray(DUST, -WAY, .55, RAIL, 0xa39aa8, 4, .6, { size: .12, end: .26, life: .5 })
  s.put(THINGS.minecart, cart, .045 + (push ? Math.abs(sin(s.t * 9)) * .008 : 0), RAIL, { clip: 'walk', when: ((cart / .754) % 1 + 1) % 1, rank: full, size: .95 })
  s.body('carter', FOLK.carter, x, z, s.won() ? { face: [.2, 1], loop: 'cheer', rate: .9 } : { face, quick: 12, loop: step ? (push ? 'walk' : 'run') : 'idle', rate: step ? (push ? .66 : 1.35) * s.size : .5 }); if (push && s.w.often(3)) s.spray(SPARK, cart + some(.5), .06, RAIL + (random() < .5 ? .2 : -.2), 0xffd8a0, 1, 1, { size: .04, end: .01, life: .22, gravity: 5, stretch: 4 })
}

// ---- the frogs ------------------------------------------------------------------------------------------------------------------------------
/** The first three are lily pads. */
const SITS: readonly Spot2[] = [[-.62, .4], [.6, -.32], [.18, .74], [1.78, .3], [-1.82, -.4], [.5, -1.42], [-.7, 1.36], [1.35, 1.12]], ROUTES = [[0, 4], [1, 5], [2, 6], [3, 7]], SMALL: readonly (readonly [number, number, number])[] = [[-.1, -.55, .2], [-.95, -.18, .16]]
const HOP = .5
function frogs(s: Scene) {
  const { w } = s, sits: { x: number; z: number; y: number; name: string; calm: boolean }[] = []
  for (let k = 0; k < 3; k++) s.put(THINGS.lilypad, SITS[k][0], .02 + sin(s.t * 1.3 + k * 2) * .008 - (s.memo['dip' + k] = max(0, (s.memo['dip' + k] ?? 0) - w.dt * .18)), SITS[k][1], { size: .36, yaw: k * 2.2, roll: sin(s.t + k) * .02 }); for (const [x, z, r] of SMALL) s.put(THINGS.lilypad, x, .02, z, { size: r, yaw: x * 9 }); s.put(THINGS.waterlily, -.1, .04, -.55, { yaw: s.t * .05 })
  for (let k = 0; k < 9; k++) { const a = k * .42 + 2.3 + (k % 2) * .1, r = s.shore(a) + .06; s.put(WILD.reeds?.[k % 2], sin(a) * r, 0, cos(a) * r, { yaw: k * 1.7, size: .62 + (k % 3) * .1, roll: sin(s.t * 1.2 + k) * .035 }) }
  // A fly over the water, and somebody who has his eye on it.
  const t = s.t % 7, n = floor(s.t / 7), fx = sin(s.t * 1.3) * 1.1 + sin(s.t * 23) * .02, fz = cos(s.t * 1.9) * .8, fy = .62 + sin(s.t * 3.1) * .14, snaps = t > 4.95 && t < 5.35
  ROUTES.forEach((route, k) => {
    const long = 2.8 + k * .55, clock = s.t + k * 1.3, hop = floor(clock / long), u = clock - hop * long, from = SITS[route[hop % 2]], to = SITS[route[(hop + 1) % 2]], name = 'frog' + k, size = [1, .84, .92, 1.08][k], pad = (i: number) => i < 3 ? .035 : 0, high = pad(route[(hop + 1) % 2]), mine = s.memo.catcher === k && snaps
    if (u < HOP) { const q = u / HOP; s.body(name, BEASTS.frog, mix(from[0], to[0], q), mix(from[1], to[1], q), { y: sin(PI * q) * .72 + high, size, face: toward(from, to), quick: 30, play: 'leap', at: q, shade: .7 }) }
    else { const down = max(0, 1 - (u - HOP) / .22), croak = (u > 1.6 && u < 2.7) ? (u - 1.6) % .55 / .55 : 0, away = atan2(to[1] - from[1], to[0] - from[0]) + (k % 2 ? 1 : -1) * 1.5 * ease((u - 1.1) / .4)
      s.body(name, BEASTS.frog, to[0], to[1], { y: high, ground: high, size, face: mine ? toward(to, [fx, fz]) : away, quick: mine ? 40 : 8, squash: 1 - down * .3, ...(mine ? { play: 'cast' as const, at: (t - 4.95) / .4 } : croak ? { play: 'shout' as const, at: croak } : { loop: 'idle' as const, rate: .4 }) })
      if (croak > .3 && s.beat('croak' + k, floor(clock / .55)) && random() < .35) s.spray(NOTE, to[0], .45, to[1], 0xd8d2a0, 1, .4, { size: .14, end: .1, life: .9, gravity: -.5, up: 1 }) }
    if (s.beat('land' + k, hop * 2 + Number(u >= HOP)) && u >= HOP && route[(hop + 1) % 2] < 3) { s.at(...to); w.land.splash(s.px, s.pz, w.now, .6); s.memo['dip' + route[(hop + 1) % 2]] = .05 }
    sits.push({ x: to[0], z: to[1], y: high, name, calm: u > .9 && u < long - .7 })
  })
  if (!snaps) { let best = -1, near = 9; sits.forEach((q, k) => { const d = hypot(q.x - fx, q.z - fz); if (q.calm && d < near) { near = d; best = k } }); s.memo.catcher = best }
  const catcher = sits[s.memo.catcher], reach = snaps && catcher ? sin((t - 4.95) / .4 * PI) : 0
  if (t < 5.15 || !catcher) s.put(BEASTS.gnat, fx, fy, fz, { yaw: s.t * 2, clip: 'idle', when: s.t * 16 % 1, size: 1.5 }); if (s.beat('snap', n * 2 + Number(t > 5.15)) && t > 5.15 && catcher) s.spray(STAR, fx, fy, fz, 0xf2e6b8, 2, .5, { size: .12, life: .3 })
  if (reach > .02 && catcher) {
    s.at(catcher.x, catcher.z); const x0 = s.px, z0 = s.pz, y0 = (catcher.y + .27) * s.size; s.at(fx, fz); const dx = s.px - x0, dy = fy * s.size - y0, dz = s.pz - z0, l = hypot(dx, dz) || 1, out = .22 * s.size / l
    w.flying(THINGS.tongue, x0 + dx * out, y0, z0 + dz * out, dx * (1 - out), dy, dz * (1 - out), { size: max(.02, hypot(dx * (1 - out), dy, dz * (1 - out)) * reach) })
  }
}

// ---- the goats --------------------------------------------------------------------------------------------------------------------------------
const MEADOW: Spot3 = [1.55, 0, .3], CLIMB: readonly (readonly [at: Spot3, seconds: number])[] = [[MEADOW, 2.6], [LEDGES[0] as Spot3, 1.3], [LEDGES[1] as Spot3, 1.6], [LEDGES[2] as Spot3, 4], [LEDGES[1] as Spot3, 1.2], [LEDGES[0] as Spot3, 1.2]], TOUR = CLIMB.reduce((q, [, d]) => q + d, 0), JUMP = .55
function goats(s: Scene) {
  s.put(THINGS.goatcrag, 0, 0, 0, { seed: s.cover }); let t = s.t % TOUR, k = 0; while (t >= CLIMB[k][1]) t -= CLIMB[k++][1]
  const from = CLIMB[(k + CLIMB.length - 1) % CLIMB.length][0], to = CLIMB[k][0], next = CLIMB[(k + 1) % CLIMB.length][0], round = floor(s.t / TOUR)
  if (t < JUMP) { const q = t / JUMP, up = max(0, to[1] - from[1]); s.body('climber', BEASTS.goat, mix(from[0], to[0], q), mix(from[2], to[2], q), { y: mix(from[1], to[1], q) + sin(PI * q) * (.3 + up * .35), ground: q < .5 ? from[1] : to[1], face: [to[0] - from[0], to[2] - from[2]], quick: 16, loop: 'run', rate: 2.4, tumble: -cos(q * PI) * .42, size: .86 }); if (s.beat('hop', round * 10 + k)) s.spray(DUST, from[0], from[1] + .05, from[2], 0xb4aa94, 4, 1, { size: .12, end: .28, life: .5 }) }
  else s.body('climber', BEASTS.goat, to[0], to[2], { y: to[1], ground: to[1], size: .86, quick: 5, ...(k === 3 ? { face: .4 + sin(s.t * .8) * .8 + PI / 2, ...(t > 1.7 && t < 3 ? { play: 'shout' as const, at: (t - 1.7) / 1.3 } : { curious: true }) } : k === 0 ? { face: [-.6, 1] as Spot2, loop: 'channel' as const, rate: .42 } : { face: [next[0] - to[0], next[2] - to[2]] as Spot2 }) })
  if (k === 3 && s.beat('bleat', round * 2 + Number(t > 2.1)) && t > 2.1) s.spray(NOTE, to[0] + .3, to[1] + 1.1, to[2], 0xe0d2a8, 2, .5, { size: .16, end: .1, life: .9, gravity: -.4, up: 1 })
  // Two rams settle an argument: they step back, rear, charge and lock horns, twice in a row.
  const r = s.t % 8, duel = r > 2.4 && r < 6.2, c = duel ? (r - 2.4) % 1.9 : 0, n = floor(s.t / 8) * 2 + (r > 4.3 ? 1 : 0), mid = -.65, z = 1.2
  for (const side of [-1, 1]) {
    let off = .98, doing: Doing = { loop: 'channel', rate: .42 }
    if (duel) {
      if (c < .7) { const q = ease(c / .7); off = mix(.86, 1.3, q); doing = { loop: 'walk', rate: -.6 } } else if (c < 1.05) { off = 1.3; doing = { play: 'hit', at: STRIKE * .8 * (c - .7) / .35 } }
      else if (c < 1.2) { const q = (c - 1.05) / .15; off = mix(1.3, .86, q); doing = { play: 'hit', at: STRIKE * (.8 + .2 * q) } } else { const q = (c - 1.2) / .7; off = .86 + sin(q * PI) * .07 * side * (n % 2 ? 1 : -1); doing = { loop: 'guard', rate: 2 } }
    }
    s.body(side < 0 ? 'ramA' : 'ramB', BEASTS.goat, mid + side * off, z, { face: [-side, 0], quick: 6, size: .92, ...doing })
  }
  if (duel && s.beat('clash', n * 2 + Number(c >= 1.2)) && c >= 1.2) { s.spray(SPARK, mid, .55, z, 0xffe8b8, 7, 2.6, { size: .05, end: .015, life: .3, gravity: 7, up: .8, stretch: 4, power: 1.6 }); s.spray(DUST, mid, .06, z, 0xb4a480, 9, 1.5, { size: .15, end: .42, life: .7, flat: true, up: .3 }); s.at(mid, z); s.w.fx.star(s.px, .55 * s.size, s.pz, .5, 0xffe8b8, .16) }
  // And the kid bounds about for the joy of it.
  const a = s.t * .5, up = Math.abs(sin(s.t * 4.6)); s.body('kid', BEASTS.kid, 1.35 + sin(a) * .28, 1.3 + cos(a) * .22, { y: up * .3, face: [cos(a), -sin(a)], quick: 8, loop: 'run', rate: 1.4, tumble: -cos(s.t * 4.6) * .22 * Math.sign(sin(s.t * 4.6)), size: .95 })
}

// ---- the monkeys -------------------------------------------------------------------------------------------------------------------------------
const TRUNK = -.35, BOUGH = BRANCH.y, BOUGH_Z = TRUNK + BRANCH.z, CATCHER: Spot2 = [-.5, 1.2]
function monkeys(s: Scene) {
  const { w } = s, { size } = s, t = s.t % 6, n = floor(s.t / 6), sway = sin(s.t * 2.3) * .012; s.put(THINGS.banyan, 0, 0, TRUNK, { roll: sway })
  // One hangs by a hand and swings to and fro; the hand stays where the branch is.
  const swing = sin(s.t * 2.3) * (.34 + .14 * sin(s.t * .37)), a = s.body('swinger', FOLK.monkey, .72, BOUGH_Z, { y: BOUGH - GRIP * .92, face: [.25, 1], loop: 'channel', rate: .37, wait: true }); a.axisX = cos(-s.v.rot); a.axisZ = sin(-s.v.rot); a.tumble = swing || .001; a.over()
  s.hand(a, 0, spot); s.at(.72, BOUGH_Z); a.n[X] += s.px - spot[0]; a.n[Y] += BOUGH * size - spot[1] - .04; a.n[Z] += s.pz - spot[2]; s.show(a, .55)
  // Another has bananas, and a friend below who jumps for them.
  const tx = 1.28, ty = BOUGH + .01, [cx, cz] = CATCHER, calls = t < 1.0, throws = t >= 1.0 && t < 1.9, letGo = 1.0 + .9 * STRIKE, caught = letGo + .72, won = s.won()
  const thrower = s.body('thrower', t < letGo ? FOLK['monkey:thrower'] : FOLK.monkey, tx, BOUGH_Z, { y: ty, face: toward([tx, BOUGH_Z], CATCHER), shade: 0, ...(won ? { loop: 'cheer' as const, rate: 1.2 } : throws ? { play: 'hit' as const, at: (t - 1.0) / .9 } : calls ? { loop: 'idle' as const } : t > 4.5 ? { loop: 'cheer' as const, rate: 1.1 } : { loop: 'idle' as const, curious: true }) })
  if (s.beat('let', n * 2 + Number(t >= letGo)) && t >= letGo) { s.hand(thrower, 0, spot); s.memo.x = spot[0]; s.memo.y = spot[1]; s.memo.z = spot[2]; s.memo.n = n }
  let y = 0, doing: Doing = { loop: 'cheer', rate: 1.25 }; const holds = t >= caught && t < 4.3
  if (t >= letGo && t < caught + .25) { const q = (t - letGo) / .72; y = t < caught ? (q > .5 ? sin((q - .5) * PI) * .42 : 0) : .42 * (1 - ((t - caught) / .25) ** 2); doing = { loop: 'shout', rate: 1 } } else if (holds) doing = { loop: 'guard', rate: .9 }
  else if (t >= 4.6 && t < 5.35) { const q = (t - 4.6) / .75; y = sin(q * PI) * .78; doing = { loop: 'air', rate: 1.4, tumble: -PI * 2 * ease(q) } } else if (t >= 4.3) doing = { loop: 'idle' }
  const friend = s.body('friend', FOLK[holds ? 'monkey:thrower' : 'monkey'], cx, cz, { y, face: holds ? [.4, 1] : toward(CATCHER, [tx, BOUGH_Z]), ...doing })
  if (t >= letGo && t < caught && s.memo.n === n) { s.hand(friend, 0, spot); const q = (t - letGo) / .72; w.piece(THINGS.bananas, mix(s.memo.x, spot[0], q), mix(s.memo.y, spot[1] + .1, q) + sin(q * PI) * .5, mix(s.memo.z, spot[2], q), { yaw: q * 5, pitch: q * 9, size: size * .95 }) }
  if (holds && s.beat('bite', floor(s.t * 2.7))) s.spray(CHIP, cx + .12, .7, cz + .2, 0xe8d6a0, 2, .8, { size: .05, end: .03, life: .5, gravity: 6 })
  // The peel lies where he dropped it.
  const old = t > 4.4 ? n : n - 1, u = t > 4.4 ? clamp((t - 4.4) / .4) : 1; s.put(THINGS.peel, cx + .3 + (old % 3) * .16 * u, max(0, .5 * (1 - u * u)), cz + .22 - (old % 2) * .2 * u, { yaw: old * 1.9 }); for (let k = 1; k < 3; k++) s.put(THINGS.peel, cx + .3 + ((old + 3 - k) % 3) * .16, 0, cz + .22 - ((old - k & 1)) * .2, { yaw: (old - k) * 1.9 })
}

// ---- the spirits of the rocks ---------------------------------------------------------------------------------------------------------------------
const RING_: readonly Spot2[] = [[-1.15, .85], [1.15, .85]]
function rockspirits(s: Scene) {
  const { w } = s, { memo } = s, foe = w.foes.nearest(s.v.x, s.v.z, 4.4 + s.size)
  // They dance while nobody is near. When soldiers come they fold up and are only rocks; after a while they dare to look.
  memo.brave = max(0, (memo.brave ?? 0) - w.dt); memo.hide = max(0, (memo.hide ?? 0) - w.dt); if (foe && !memo.hide && !memo.brave) { memo.hide = 5; memo.brave = 13 }
  const was = memo.fold ?? 0, to = memo.hide > 0 ? 1 : 0; memo.fold = to > was ? min(1, was + w.dt / .3) : max(0, was - w.dt / .45); const { fold } = memo, awake = 1 - fold; memo.float = clamp((memo.float ?? 1) + (to ? -w.dt * 3.2 : w.dt * 1.5))
  s.put(THINGS.chiefstone, 0, 0, -.35, { seed: s.cover }); s.put(WILD.rock?.[1], -1.6, 0, -.65, { size: .6, yaw: 1 }); s.put(WILD.rock?.[2], 1.65, 0, -.4, { size: .5, yaw: 2 })
  const act = (offset: number): Doing => fold > .01 ? { play: 'die', at: ease(fold) } : { play: 'work', at: (s.t / 1.75 + offset) % 1 }
  s.body('chief', FOLK.rockspirit, 0, -.35, { y: SEAT_OF_CHIEF, ground: SEAT_OF_CHIEF, size: .82, face: [sin(s.t * 1.2) * .5 * awake, 1], ...act(.25) })
  RING_.forEach(([x, z], k) => { const a = s.t * .9, beat = floor(s.t / 1.75), turn = beat % 3 === 2 ? ease(s.t / 1.75 - beat) * PI * 2 : 0; s.body('dancer' + k, FOLK.rockspirit, x + sin(a) * .2 * awake, z + cos(a * 2) * .1 * awake, { size: .66, face: PI / 2 + (k ? .5 : -.5) + turn * awake * (k ? 1 : -1), quick: 14, ...act(k * .5) }) })
  if (s.beat('fold', to)) for (const [x, z] of [[0, -.1], ...RING_]) s.spray(DUST, x, .15, z, 0xb0a894, 6, 1.4, { size: .16, end: .42, life: .8, flat: true, up: .4 })
  for (let k = 0; k < 6; k++) { const a = s.t * 1.1 * 1 + k * PI / 3, r = .95 + (k % 2) * .22, high = SEAT_OF_CHIEF + .72 + sin(s.t * 2 + k * 1.3) * .16, up = ease(memo.float); if (!to) memo['a' + k] = a; const b = to ? memo['a' + k] ?? a : a; s.put(THINGS.pebble, sin(b) * (r + (1 - up) * .2), max(.06, high * up), -.35 + cos(b) * (r + (1 - up) * .2) * .8, { yaw: s.t * .9 * up + k, pitch: s.t * 1.3 * up + k, seed: k / 6 }) }
  if (awake > .9 && s.beat('drum', floor(s.t / .875))) { const x = RING_[floor(s.t / .875) % 2]; s.spray(DUST, x[0], .04, x[1], 0xb4ab94, 3, .8, { size: .1, end: .25, life: .5, flat: true, up: .2 }); if (random() < .4) s.spray(NOTE, 0, SEAT_OF_CHIEF + 1, -.35, 0xe2cf98, 1, .5, { size: .15, end: .1, life: 1, gravity: -.4, up: 1 }) }
}

// ---- the prospector --------------------------------------------------------------------------------------------------------------------------------
const PIT: Spot2 = [.6, .1], DIGS: Spot2 = [-.08, .2]
function prospector(s: Scene) {
  const { w } = s, round = 14, n = floor(s.t / round), t = s.t - n * round, [px, pz] = PIT; s.put(THINGS.pit, px, 0, pz); s.put(w.country.kinds('tent')[0], -1.2, 0, -1.05, { yaw: .9, size: .72 }); s.put(WILD.rock?.[0], 1.35, 0, -1.1, { size: .7, yaw: 1 })
  // Dig, listen, heave it out and look; and then bury it again, for nobody must know.
  const digging = t < 6 || t >= 12, spade = t < 6 ? t / 1.5 : (t - 12) / 1.5 + 4, phase = spade - floor(spade), rise = t < 7 ? 0 : t < 7.6 ? ease((t - 7) / .6) : t < 11.6 ? 1 : 1 - ease((t - 11.6) / .8), open = t < 7.8 || t > 11.4 ? 0 : t < 8.3 ? ease((t - 7.8) / .5) : t < 11 ? 1 : 1 - ease((t - 11) / .4)
  if (rise > 0) s.put(THINGS.strongbox, px - .02, -.42 * (1 - rise) + .0 * open, pz, { yaw: 2.35, size: 1.12, clip: 'hit', when: open * .999, roll: rise < 1 ? sin(s.t * 30) * .03 : 0 })
  s.body('man', FOLK.prospector, ...DIGS, s.won() ? { face: [.3, 1], loop: 'cheer', rate: .9 } : digging ? { face: toward(DIGS, PIT), play: 'work', at: phase } : t < 7.6 ? { face: toward(DIGS, PIT), play: 'channel', at: ((t - 6) / 1.4) % 1 } : t < 8.1 ? { face: toward(DIGS, PIT), loop: 'channel', rate: .7 } : t < 11 ? { face: [.7 + sin(s.t * 1.6) * .5, 1], quick: 5, loop: 'cheer', rate: 1.05 } : { face: toward(DIGS, PIT), loop: 'idle', curious: true })
  if (digging && !s.won() && s.beat('dig', n * 20 + floor(spade) * 2 + Number(phase >= .72)) && phase >= .72) s.spray(CHIP, DIGS[0] + .15, .85, DIGS[1] - .55, 0x8a7054, 8, 1.9, { size: .11, end: .08, life: .75, gravity: 8, up: .3, dir: t < 6 ? [.75, .1, -.1] : [.35, 0, .7] })
  if (s.beat('clunk', n * 2 + Number(t >= 7)) && t >= 7) s.spray(DUST, px, .08, pz, 0xa08a6a, 8, 1.1, { size: .16, end: .42, life: .8 })
  if (open > .5) { if (w.often(8)) s.spray(STAR, px + some(.35), .42 + random() * .3, pz + some(.3), 0xffe39a, 1, .5, { size: .15, end: .03, life: .6, gravity: -.6, up: 1.1, power: 1.3 }); if (s.beat('found', n)) { s.at(px, pz); w.fx.coins(s.px, .45 * s.size, s.pz, 7); w.fx.ring(s.px, s.pz, .2, 1.1 * s.size, 0xe8bc58, .6, .8); w.fx.flash(s.px, .6, s.pz, 2.4, 0xffd070, .5, .6) } else if (w.often(1.4)) s.spray(COIN, px, .4, pz, 0xf0c048, 1, 1.6, { size: .12, end: .1, life: .7, gravity: 7, up: 1.2 }) }
}

// ---- the herbalist ---------------------------------------------------------------------------------------------------------------------------------
const PATCHES_: readonly Spot2[] = [[-1.45, .1], [-.7, -.75], [.35, -.35], [1.35, .35], [.15, .95]], BLOOMS = [0xb07888, 0xd0a452, 0x8496bc, 0xbe7452, 0x9680ae], STAGE_ = 3.6, REACH_ = .5
function herbalist(s: Scene) {
  const n = floor(s.t / STAGE_), t = s.t - n * STAGE_, many = PATCHES_.length, target = (i: number) => PATCHES_[(i * 2 % many + many) % many]
  s.put(WILD.rock?.[3], 1.25, 0, -1.05, { size: .75, yaw: .6 }); s.put(WILD.bush?.[2], -1.55, 0, -1.05, { size: .85, yaw: .4 })
  // From whichever side she comes she stops an arm's length away.
  const stop = (i: number): Spot2 => { const to = target(i), from = target(i - 1), d = far(from, to) || 1; return [to[0] + (from[0] - to[0]) / d * REACH_, to[1] + (from[1] - to[1]) / d * REACH_ + .12] }, a = stop(n), b = stop(n + 1), here = target(n + 1), picks = (t - 1.65) / 1.9, cut = 1.65 + 1.9 * .4
  if (t >= cut) s.memo['cut' + ((n + 1) * 2 % many)] = s.t; if (s.beat('pick', n * 2 + Number(t >= cut)) && t >= cut) { const tone = BLOOMS[(n + 1) * 2 % many]; s.spray(PETAL, here[0], .34, here[1], tone, 7, 1.2, { size: .09, end: .06, life: 1.1, gravity: 2.4, up: .9 }); s.spray(LEAFLET, here[0], .25, here[1], 0x8a9c58, 3, .9, { size: .09, end: .06, life: .9, gravity: 3 }) }
  PATCHES_.forEach(([x, z], k) => { const grown = clamp((s.t - (s.memo['cut' + k] ?? -99)) / 9), high = .16 + .84 * ease(grown); s.put(THINGS.herbs, x, 0, z, { seed: k / 5 + .1, squash: high, roll: sin(s.t * 1.6 + k) * .04, size: 1.05 }) })
  const walk = t < 1.6, k = t / 1.6, x = walk ? mix(a[0], b[0], k) : b[0], z = walk ? mix(a[1], b[1], k) : b[1]
  s.body('she', FOLK.herbalist, x, z, s.won() ? { face: [.2, 1], loop: 'cheer', rate: .8 } : walk ? { face: toward(a, b), loop: 'walk', rate: far(a, b) / 1.6 * s.size } : { face: toward(b, here), quick: 8, play: 'hit', at: clamp(picks) })
  const fx = x + sin(s.t * 1.7) * .5, fz = z + cos(s.t * 1.3) * .45; if (!s.cold) s.put(BEASTS.butterfly, fx, 1.35 + sin(s.t * 2.9) * .18, fz, { yaw: s.t * 1.7, clip: 'idle', when: s.t * 5 % 1, size: .9 });
}

const PLAYS: Readonly<Record<VignetteKind, (s: Scene) => void>> = { woodcutter, hunter, penguins, goblins, frogs, goats, monkeys, rockspirits, prospector, herbalist }
export class Wayside implements Extra {
  private readonly scenes: readonly Scene[]
  constructor(private readonly w: World) { this.scenes = w.engine.level.map.vignettes.map((v, k) => new Scene(w, v, k)) }
  frame() { const { w } = this; for (const s of this.scenes) { s.t += w.dt; if (w.near(s.v.x, 1, s.v.z, 3.2 * s.size)) PLAYS[s.v.kind](s) } }
}
