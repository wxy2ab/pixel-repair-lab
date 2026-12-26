// What the tasks from 56 on put on the field: 21 figures, forged like the bodies are and drawn like the buildings. Every piece knows
// how it moves and when its lamps burn, so one number for the state and one for the progress are all it takes to show what is going on.
import { chance, FLESH, Forge, GEM, LAMP, METAL, PLAIN, paint, ROCK, TEAM, TONE, type Paint, type Point2, type Vec } from '../art/forge'
import { THINGS, type ThingId } from '../things'
import type { Shape } from './kit'

// ---- joints and lamps ------------------------------------------------------------------------------------
/** How a piece moves, by the number the shader knows it by. The first ones are those of all buildings. */
export const MOVES = {
  still: 0, turret: 1, barrel: 2, gear: 4, sway: 9,
  /** About the upright axis and about the one that runs across, for as long as it is at work. */
  turn: 13, wheel: 14,
  /** Something inside knocks, a barrier goes up, a sign rises and floats, a flame, a fork that has been struck. */
  knock: 15, boom: 16, hover: 17, flame: 18, gong: 19,
  /** The arm of a quarry machine: turns with its cab and comes down on the rock. */
  hack: 20,
  /** Lies in the water, a hand that shows how far one has got, something asleep, a flag, something that hangs. */
  float: 21, needle: 22, breathe: 23, flutter: 24, dangle: 25,
} as const
export type Move = keyof typeof MOVES
/** When a lamp burns: always, though low while nobody needs it; once it is at work; only when all is done; from its foot up as far as the work has got; one lamp
 * after the other; only as long as it waits; or only while somebody is busy with it. */
export const RULES = { always: 0, lit: 1, won: 2, fill: 3, count: 4, wait: 5, busy: 6 } as const
export type Rule = keyof typeof RULES
/** Three steps of the state, as the shader knows them. */
export const LOST = 0, IDLE = 1, ACTIVE = 2, DONE = 3
const step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** How strongly a lamp burns, from 0 to 1. The shader has the same lines. `t` is where on its way from 0 to 1 a lamp stands, `many` how many there are of it. */
export function burning(rule: number, t: number, many: number, state: number, share: number, now = 0) {
  const on = step(1.2, 1.9, state), won = step(2.2, 2.9, state), here = step(0, .9, state)
  switch (rule) {
    case RULES.lit: return on
    case RULES.won: return won
    case RULES.fill: return share > t ? here : 0
    case RULES.count: return share > t ? here : share > t - 1 / many ? on * (.26 + .2 * Math.sin(now * 2.4)) : 0
    case RULES.wait: return here * (1 - on) * (.55 + .3 * Math.sin(now * 1.3))
    case RULES.busy: return on * (1 - won)
    default: return here * (.4 + .6 * on)
  }
}
/** A lamp that throws a soft light around it: where, how far, and what it obeys. */
export interface Glow { at: Vec; r: number; rgb: readonly [number, number, number]; rule: number; t: number; many: number; /** Moves with the water. */ floats: boolean; /** Lights up the ground below it this far. */ pool: number }
interface Part { move: number; pivot: Vec; rule: number; t: number; many: number; low: number; high: number }
const toLight = (c: number, by = 1): [number, number, number] => [16, 8, 0].map(s => ((c >> s & 255) / 255) ** 2.2 * by) as [number, number, number]

export class Smith extends Forge {
  readonly parts: Part[] = [{ move: 0, pivot: [0, 0, 0], rule: 0, t: 0, many: 1, low: NaN, high: NaN }]; readonly glows: Glow[] = []; readonly muzzles: Vec[] = []
  private id = 0
  constructor() { super(0); this.on(0) }
  private get now() { return this.parts[this.id] }
  /** Pieces that move and burn alike are one part, whenever they are forged. */
  private inside(part: Part, work: () => void) {
    const before = this.id, same = (a: Part) => a.move === part.move && a.rule === part.rule && a.t === part.t && a.many === part.many && Object.is(a.low, part.low) && Object.is(a.high, part.high) && a.pivot.every((v, k) => v === part.pivot[k])
    let id = this.parts.findIndex(same); if (id < 0) id = this.parts.push(part) - 1
    this.on(this.id = id); work(); this.on(this.id = before)
    return this
  }
  /** Everything forged inside moves about a spot of the figure. */
  joint(move: Move, pivot: Vec, work: () => void) { return this.inside({ ...this.now, move: MOVES[move], pivot }, work) }
  /** Lamps forged inside burn by a rule. */
  lamp(rule: Exclude<Rule, 'fill' | 'count'>, work: () => void) { return this.inside({ ...this.now, rule: RULES[rule], t: 0, many: 1 }, work) }
  /** Lamp number `k` of so many. */
  nth(k: number, many: number, work: () => void) { return this.inside({ ...this.now, rule: RULES.count, t: (k + .5) / many, many }, work) }
  /** Fills with light from one height to another. */
  fill(low: number, high: number, work: () => void) { return this.inside({ ...this.now, rule: RULES.fill, low, high }, work) }
  /** Mirrored within whatever is being built, wherever that stands: a chair at the roadside has its second pair of legs under it and not across the road. */
  both(work: (side: 0 | 1) => void) {
    const self = this as unknown as { frame: number[]; flip: number }, { frame: f, flip } = self
    work(0); self.frame = [f[0], f[1], -f[2], f[3], f[4], -f[5], -f[6], -f[7], f[8], f[9], f[10], -f[11]]; self.flip = -flip; work(1); self.frame = f; self.flip = flip
    return this
  }
  /** The soft light around a lamp, with the rule of the lamp it belongs to. */
  glow(at: Vec, r: number, { c }: Paint, pool = 0, t = this.now.t) { this.glows.push({ at, r, rgb: toLight(c, 2.2), rule: this.now.rule, t, many: this.now.many, floats: this.now.move === MOVES.float, pool }); return this }
}

// ---- what they are made of -------------------------------------------------------------------------------
/** Paint that comes off old walls, paint over rusting iron, and rock with warm seams in it: known only to the shader of these things. */
export const PEEL = 11, RUSTY = 12, SEAMED = 13
const iron = paint(0x4d5763, METAL, .45), steel = paint(0x8d98a5, METAL, .6), black = paint(0x2b3038, METAL, .45), dark = paint(0x353c47, PLAIN, .3), soot = paint(0x3a3e46, PLAIN, .25), boiler = paint(0x4c5d66, RUSTY, .4), hull = paint(0x565c63, RUSTY, .35), rust = paint(0x7c5038, PLAIN, .15), brass = paint(0xa9854a, METAL, .6), gilt = paint(0xc09a55, METAL, .7)
const cream = paint(0xd8cfbb, PLAIN, .4), ivory = paint(0xe4ddcd, PLAIN, .45), slate = paint(0x47525f, PLAIN, .35), hazard = paint(0xb68c42, PLAIN, .35), worn = paint(0xa79c86, PLAIN, .2), rubber = paint(0x25282e, PLAIN, .25), teal = paint(0x34676a, PLAIN, .4), navy = paint(0x3d5570, PLAIN, .35)
const concrete = paint(0x8b8780, ROCK, .15), tar = paint(0x454a52, ROCK, .1), basalt = paint(0x6f6873, ROCK, .2), deep = paint(0x4c4551, ROCK, .2), sandstone = paint(0xa8977a, ROCK, .15), pale = paint(0xb5a995, ROCK, .2), felt = paint(0x66734a, ROCK, .1), fern = paint(0x7a8850, ROCK, .1), earth = paint(0x5d5247, ROCK, .1)
const plank = paint(0x8a7a66, PLAIN, .12), board = paint(0x73644f, PLAIN, .12), sack = paint(0x9b8b6d, PLAIN, .08), burlap = paint(0x877858, PLAIN, .08), rope = paint(0xb7a37c, PLAIN, .08), quilt = paint(0x7d5a48, PLAIN, .1), leather = paint(0x6b4d33, PLAIN, .25)
const warm = paint(0x9a7442, LAMP), amber = paint(0xa06a28, LAMP), candle = paint(0xa88a58, LAMP), cool = paint(0x6b8792, LAMP), sea = paint(0x4c857c, LAMP), honey = paint(0x92703a, LAMP), own = paint(0x9fb0b4, TONE), quartz = paint(0xc3b49a, GEM, .95), warmth = paint(0x716a74, SEAMED, .2), depth = paint(0x4c4551, SEAMED, .2)
const side = paint(0xffffff, TEAM, .4), dim = paint(0xb8b8b8, TEAM, .3), linen = paint(0xffffff, TEAM, .12)
const bone = paint(0xc4b28f, PLAIN, .35, 0xd8c9a8), hide = paint(0x5f4a45, FLESH, .4), gristle = paint(0x55403f, PLAIN, .35), root = paint(0x4b3937, PLAIN, .3), shell = paint(0xb39a78, FLESH, .55, 0xd6c4a0), skin = paint(0x9b7d5e, FLESH, .3)
/** Lays a sheet flat: what points up in its outline then points to the right. */
const flat: Vec = [0, 0, Math.PI / 2]
const TAU = Math.PI * 2
/** Around the middle, at an angle and so far out. */
const about = (a: number, r: number, y = 0): Vec => [Math.cos(a) * r, y, Math.sin(a) * r]
const ringed = (many: number, work: (a: number, k: number) => void, from = 0) => { for (let k = 0; k < many; k++) work(from + k / many * TAU, k) }

// ---- things that stand about on more than one of them ------------------------------------------------------
/** A lantern on a post. */
function lantern(f: Smith, x: number, z: number, tall: number, rule: 'always' | 'lit' | 'won' | 'busy' = 'always', { look = iron, light = warm, size = 1, pool = 2.4 } = {}) {
  f.rod(look, [x, 0, z], .075 * size, .05 * size, tall, { round: 8 }).turned(look, [x, 0, z], [[.17 * size, 0], [.16 * size, .1 * size], [.08 * size, .22 * size]], { round: 8 }).turned(look, [x, tall - .04, z], [[.05 * size, 0], [.18 * size, .06 * size], [.18 * size, .1 * size], [0, .1 * size]], { round: 8 })
  f.lamp(rule, () => f.turned(light, [x, tall + .05 * size, z], [[.09 * size, 0], [.15 * size, .12 * size], [.12 * size, .32 * size], [0, .32 * size]], { round: 8 }).glow([x, tall + .2 * size, z], 1.1 * size, light, pool))
  for (const a of [.785, 2.356, 3.927, 5.498]) f.bent(look, [[x + Math.cos(a) * .11 * size, tall + .05 * size, z + Math.sin(a) * .11 * size], [x + Math.cos(a) * .18 * size, tall + .18 * size, z + Math.sin(a) * .18 * size], [x + Math.cos(a) * .13 * size, tall + .36 * size, z + Math.sin(a) * .13 * size]], .014 * size, { round: 4 })
  f.turned(look, [x, tall + .35 * size, z], [[.23 * size, 0], [.2 * size, .05 * size], [.06 * size, .16 * size], [0, .24 * size]], { round: 8 })
}
/** Sandbags along an arc, in rows, none of them quite like its neighbour. */
function bags(f: Smith, r: number, from: number, to: number, rows: number, seed: number) {
  const random = chance(seed), many = Math.round(r * (to - from) / .62)
  for (let q = 0; q < rows; q++) for (let k = 0; k < many - q % 2; k++) {
    const a = from + (to - from) * (k + .5 + q % 2 * .5) / many, d = r - q * .05 + (random() - .5) * .07
    f.block(random() < .3 ? burlap : sack, about(a, d, .12 + q * .215 + (random() - .5) * .02), [.36, .225, .6 + random() * .07], { edge: .42, turn: [a + (random() - .5) * .16, 0, (random() - .5) * .1] })
  }
}
/** Somebody who looks over the parapet. */
function lookout(f: Smith, x: number, z: number, yaw: number, high = 0, arms: 'rifle' | 'glass' | 'none' = 'rifle') {
  f.at([x, high, z], [yaw, 0, 0], () => {
    f.block(dark, [-.03, .42, 0], [.26, .84, .36], { edge: .25, taper: [.95, 1.05] }).joint('sway', [x, high + .5, z], () => {
      f.block(slate, [0, 1.06, 0], [.3, .52, .46], { edge: .3, taper: [.95, .9] }).block(side, [.02, 1.13, 0], [.31, .24, .4], { edge: .3 }).block(burlap, [-.22, 1.04, 0], [.18, .38, .32], { edge: .3 })
      f.ball(skin, [.03, 1.45, 0], [.12, .14, .12], { round: 9 }).ball(side, [.01, 1.49, 0], [.17, .15, .17], { round: 10, from: .42 }).rod(dim, [.01, 1.465, 0], .2, .185, .03, { round: 12 })
      if (arms === 'rifle') f.pipe(black, [.12, 1.2, .06], .025, .02, .72, 6).block(soot, [.16, 1.19, .06], [.36, .08, .05], { edge: .2 }).both(s => f.bent(slate, [[.02, 1.24, .2], [.16, 1.08, s ? .1 : .2], [s ? .34 : .16, 1.18, .07]], .055, { round: 5 }))
      else if (arms === 'glass') f.both(() => f.bent(slate, [[.02, 1.24, .2], [.18, 1.24, .2], [.17, 1.42, .08]], .055, { round: 5 }).pipe(black, [.13, 1.46, .05], .035, .045, .16, 7))
      else f.both(() => f.bent(slate, [[.02, 1.24, .22], [.04, 1.0, .27], [.12, .84, .22]], .055, { round: 5 }))
    })
  })
}
/** A chest with straps. */
const crate = (f: Smith, spot: Vec, [w, h, d]: Vec, yaw: number, look = plank) => { f.at(spot, [yaw, 0, 0], () => { f.block(look, [0, h / 2, 0], [w, h, d], { edge: .07 }); f.both(() => f.block(board, [0, h / 2, d * .32], [w * 1.03, h * 1.03, d * .1], { edge: .1 })) }) }
/** Grass, moss and small stones around the foot of something that has stood there for a long time. */
function overgrown(f: Smith, r: number, seed: number, many = 7, look = felt) {
  const random = chance(seed)
  for (let k = 0; k < many; k++) { const a = (k + random() * .8) / many * TAU, d = r * (.86 + random() * .2), s = .16 + random() * .2; f.rock(random() < .6 ? look : pale, about(a, d, s * .12), [s * 1.5, s * .55, s * 1.2], seed + k, { rough: .22, turn: [a, 0, 0], fine: 0 }) }
}

// ---- the road through the harbour ---------------------------------------------------------------------------
function siding(f: Smith) {
  f.block(concrete, [0, .05, .1], [5.9, .16, 4.5], { edge: .35 }).block(tar, [.12, .13, .42], [5.3, .05, 3], { edge: 0 })
  for (const z of [-.98, 1.82]) for (let k = 0; k < 5; k++) f.block(worn, [-1.95 + k * 1.02, .16, z], [.62, .02, .08], { edge: 0 })
  for (let k = 0; k < 3; k++) f.plate(k === 2 ? hazard : worn, [-1.05 + k * .8, .162, .42], [[-.02, 0], [-.36, .52], [-.1, .52], [.24, 0], [-.1, -.52], [-.36, -.52]], .02, { edge: 0, turn: flat })
  // The kerb one waits on, with a pillar to charge from, worn tyres and somebody's folding chair.
  f.block(concrete, [-.4, .28, -1.75], [4.9, .36, .92], { edge: .12 }).block(hazard, [-.4, .465, -1.38], [4.9, .02, .12], { edge: 0 })
  f.block(cream, [-1.95, 1.06, -1.86], [.5, 1.2, .42], { edge: .2, taper: [.94, .92] }).block(side, [-1.95, 1.74, -1.86], [.56, .18, .48], { edge: .3 }).lamp('always', () => f.block(sea, [-1.95, 1.36, -1.64], [.3, .2, .03], { edge: .2 }))
  f.bent(rubber, [[-1.72, 1.24, -1.72], [-1.42, .92, -1.5], [-1.3, .58, -1.56], [-1.42, .5, -1.8], [-1.66, .5, -1.84]], .035, { round: 6 }).block(iron, [-1.7, 1.26, -1.7], [.1, .2, .1], { edge: .3 })
  for (let k = 0; k < 3; k++) f.hoop(rubber, [-.72 + k * .035, .55 + k * .18, -1.88 + (k % 2) * .05], .23, .1, { round: 12 })
  f.at([.28, .46, -1.86], [.35, 0, 0], () => { f.block(quilt, [0, .42, 0], [.42, .04, .42], { edge: .3 }).block(quilt, [-.2, .7, 0], [.04, .4, .42], { edge: .3, lean: [-.07, 0] }); f.both(() => f.bent(steel, [[-.2, 0, .2], [.2, .42, .2]], .016, { round: 4 }).bent(steel, [[.2, 0, .2], [-.2, .42, .2], [-.27, .9, .2]], .016, { round: 4 })) })
  crate(f, [1.02, .46, -1.86], [.6, .42, .46], -.12); f.rod(steel, [1.06, .88, -1.82], .06, .055, .24, { round: 8 }).rod(teal, [1.06, 1.12, -1.82], .055, .05, .05, { round: 8 })
  // A barrier closes the way out until one is due.
  f.block(slate, [2.5, .55, -1.24], [.36, .92, .36], { edge: .2, taper: [.86, .86] }).block(side, [2.5, 1.02, -1.24], [.4, .1, .4], { edge: .3 })
  f.joint('boom', [2.5, 1.12, -1.24], () => { for (let k = 0; k < 7; k++) f.block(k % 2 ? hazard : cream, [2.5, 1.12, -1.02 + k * .44], [.09, .14, .44], { edge: .1 }); f.block(iron, [2.5, 1.1, -1.62], [.2, .3, .4], { edge: .2 }); f.lamp('wait', () => f.ball(amber, [2.5, 1.12, 1.86], [.08, .09, .08], { round: 8 })) })
  f.rod(slate, [2.5, 0, 1.9], .05, .05, .98, { round: 6 }).block(slate, [2.5, 1, 1.9], [.16, .06, .16], { edge: .3 })
  // The signal: two lamps, one to wait and one to go, on a mast high enough to be seen above a roof.
  f.rod(iron, [2.1, .1, -1.9], .08, .055, 3.3, { round: 8 }).block(slate, [2.14, 3.05, -1.9], [.18, 1.02, .5], { edge: .28 }).block(side, [2.1, 3.585, -1.9], [.4, .07, .62], { edge: .3 })
  f.lamp('wait', () => f.pipe(amber, [2.2, 3.28, -1.9], .15, .16, .07, 12).glow([2.34, 3.28, -1.9], .8, amber)).lamp('busy', () => f.pipe(sea, [2.2, 2.84, -1.9], .15, .16, .07, 12).glow([2.34, 2.84, -1.9], .9, sea, 2))
  for (const y of [3.28, 2.84]) f.bent(slate, [[2.24, y + .02, -2.07], [2.38, y + .15, -2.02], [2.42, y + .19, -1.9], [2.38, y + .15, -1.78], [2.24, y + .02, -1.73]], .022, { round: 4 })
}
function station(f: Smith) {
  f.block(concrete, [0, .12, 0], [3.5, .3, 5.5], { edge: .16 }).block(hazard, [1.52, .28, 0], [.12, .02, 5.3], { edge: 0 })
  for (let k = 0; k < 4; k++) f.block(k % 2 ? pale : worn, [.2, .275, -2 + k * 1.33], [2.2, .02, 1.28], { edge: 0 })
  // The roof is a wing on four posts, with panes that let the light of the lamps through.
  const arc: Point2[] = Array.from({ length: 7 }, (_, k) => { const u = k / 6; return [-1.55 + u * 2.7, 2.62 + Math.sin(u * 2.5) * .36 + u * .16] as const })
  f.plate(cream, [0, 0, 0], [...arc, ...arc.map(([x, y]): Point2 => [x, y - .1]).reverse()], 4.7, { edge: .006 })
  f.plate(side, [0, .018, 0], [...arc.slice(5), ...arc.slice(5).map(([x, y]): Point2 => [x, y - .15]).reverse()], 4.8, { edge: .004 })
  for (let k = 0; k < 4; k++) f.lamp('always', () => f.at([-.32, 3.045, -1.65 + k * 1.1], [0, .12, 0], () => { f.block(warm, [0, 0, 0], [1.1, .05, .62], { edge: .2 }) })).at([-.32, 3.055, -1.65 + k * 1.1], [0, .12, 0], () => { f.block(slate, [0, .01, 0], [1.14, .05, .04], { edge: 0 }) })
  for (const z of [-2.1, 2.1]) f.rod(iron, [-1.3, .25, z], .07, .06, 2.4, { round: 8 }).bent(iron, [[1.0, .25, z], [.96, 1.7, z], [.75, 2.5, z], [.3, 2.86, z]], .06, { round: 7 })
  // The wall behind the bench: glass, a timetable and a window with a face drawn into the dust.
  f.block(slate, [-1.32, .55, 0], [.1, .55, 4.1], { edge: .2 }); for (let k = 0; k < 3; k++) f.block(iron, [-1.32, 1.7, -1.36 + k * 1.36], [.07, 1.72, .08], { edge: 0 }); for (const y of [1.07, 2.14]) f.block(iron, [-1.325, y, 0], [.05, .06, 2.76], { edge: 0 })
  f.lamp('always', () => f.block(candle, [-1.3, 1.6, -.68], [.05, 1.1, 1.0], { edge: .1 })); for (let k = 0; k < 5; k++) f.block(slate, [-1.265, 2 - k * .2, -.76 + (k % 3) * .07], [.02, .05, .62 - (k * 3 % 5) * .08], { edge: 0 })
  f.block(paint(0x5f7480, PLAIN, .85), [-1.32, 1.6, .68], [.04, 1.4, 1.1], { edge: .1 })
  f.both(() => f.block(iron, [-.95, .48, .82], [.7, .06, .06], { edge: 0 }).bent(iron, [[-.72, .28, .82], [-.74, .7, .82], [-1.12, .72, .82], [-1.2, 1.26, .82]], .03, { round: 5 }))
  for (let k = 0; k < 3; k++) f.block(plank, [-.76 - k * .16, .74, 0], [.13, .05, 2.3], { edge: .2 }).block(plank, [-1.15 - k * .02, .92 + k * .15, 0], [.04, .11, 2.3], { edge: .2 })
  // Somebody has left a cup and a scarf.
  f.rod(cream, [-.84, .77, .5], .045, .06, .1, { round: 8 }).block(linen, [-.9, .8, -.66], [.3, .07, .5], { edge: .4, turn: [.3, 0, 0] })
  // The sign: a round board with twelve dots on the edge, and under it a line of light that grows with everybody who arrives.
  f.rod(iron, [1.18, .2, 2.32], .075, .06, 3.5, { round: 8 }).at([1.18, 3.95, 2.32], () => { f.pipe(side, [-.05, 0, 0], .56, .56, .1, 20).pipe(cream, [.03, 0, 0], .45, .45, .05, 20); ringed(12, a => f.block(slate, [.09, Math.sin(a) * .36, Math.cos(a) * .36], [.02, .07, .07], { edge: 0 })); f.block(slate, [.09, .1, 0], [.02, .24, .05], { edge: 0 }).block(slate, [.09, 0, .08], [.02, .05, .18], { edge: 0 }) })
  f.block(slate, [1.14, 2.98, -.1], [.1, .3, 3.9], { edge: .15 }); for (let k = 0; k < 6; k++) f.nth(k, 6, () => f.block(candle, [1.2, 2.98, -1.72 + k * .65], [.05, .16, .5], { edge: .25 }).glow([1.25, 2.98, -1.72 + k * .65], .5, candle))
  lantern(f, 1.05, -2.45, 2.7, 'always'); f.turned(rust, [-1.0, .27, 2.3], [[.2, 0], [.26, .36], [.22, .36]], { round: 10 }).rock(fern, [-1.0, .74, 2.3], [.3, .24, .3], 71, { rough: .25 })
}
function pier(f: Smith) {
  // Planks low enough for a hovering ship to come in over them.
  const random = chance(12)
  for (let k = 0; k < 13; k++) f.block(k % 3 === 1 ? board : plank, [-2.7 + k * .45, .2 + (random() - .5) * .025, (random() - .5) * .1], [.4, .09, 5.3 + (random() - .5) * .3], { edge: .12, turn: [(random() - .5) * .02, 0, 0] })
  f.both(() => { f.block(board, [0, .09, 2.0], [5.8, .16, .24], { edge: .1 }); for (const x of [-2.7, -.9, .9, 2.7]) f.rod(board, [x, -.7, 2.62], .15, .13, 1.55 + (x > 2 ? .15 : 0), { round: 8 }).rod(teal, [x, .72, 2.62], .15, .145, .12, { round: 8 })
    f.bent(rope, [[-2.7, .72, 2.62], [-1.8, .5, 2.68], [-.9, .72, 2.62], [0, .48, 2.68], [.9, .72, 2.62], [1.8, .5, 2.68], [2.7, .8, 2.62]], .035, { round: 5 })
    for (const x of [-1.9, 1.7]) f.turned(iron, [x, .24, 2.28], [[.14, 0], [.09, .1], [.08, .2], [.17, .26], [.15, .33], [0, .35]], { round: 10 }) })
  for (let k = 0; k < 3; k++) f.hoop(rope, [1.68, .29 + k * .07, -1.72], .26 - k * .03, .05, { round: 12 })
  // Tyres at the edge, so that nobody's paint suffers.
  for (const z of [-1.6, 0, 1.6]) f.hoop(rubber, [2.98, .16, z], .24, .09, { turn: [0, Math.PI / 2, 0], round: 12 })
  lantern(f, 2.55, 2.3, 2.9, 'always', { look: iron }); lantern(f, 2.55, -2.3, 2.9, 'always', { look: iron })
  // A crane with a hook, chests, and the board that says which pier this is.
  f.turned(teal, [-2.1, .24, -1.9], [[.42, 0], [.38, .3], [.2, .5], [.17, 2.4]], { round: 10 }).bent(iron, [[-2.1, 2.5, -1.9], [-1.5, 3.25, -1.75], [-.1, 3.5, -1.4]], [.13, .1, .06], { round: 6 }).bent(iron, [[-2.1, 1.6, -1.9], [-1.1, 3.2, -1.65]], .05, { round: 5 }).block(side, [-2.35, 2.55, -1.96], [.46, .4, .42], { edge: .2 })
  f.joint('dangle', [-.1, 3.46, -1.4], () => f.rod(soot, [-.1, 1.75, -1.4], .015, .015, 1.7, { round: 4 }).block(hazard, [-.1, 1.68, -1.4], [.16, .2, .12], { edge: .2 }).bent(steel, [[-.1, 1.6, -1.4], [-.02, 1.46, -1.4], [-.1, 1.36, -1.4], [-.2, 1.42, -1.4]], .03, { round: 5 }))
  crate(f, [-1.9, .24, 1.55], [.9, .7, .7], .15); crate(f, [-1.05, .24, 1.75], [.62, .5, .56], -.3); crate(f, [-1.85, .94, 1.5], [.6, .44, .5], .5); f.turned(teal, [-2.4, .24, .55], [[.25, 0], [.3, .3], [.25, .62], [0, .62]], { round: 10 })
  f.rod(board, [2.5, .2, -1.35], .05, .05, 1.35, { round: 6 }).block(cream, [2.54, 1.36, -1.35], [.07, .5, .84], { edge: .15 }).lamp('lit', () => { for (let k = 0; k < 3; k++) f.block(sea, [2.585, 1.36, -1.58 + k * .23], [.03, .26, .09], { edge: .2 }) })
}

// ---- lights to steer by ------------------------------------------------------------------------------------
function buoy(f: Smith) {
  f.joint('float', [0, 0, 0], () => {
    f.turned(side, [0, .05, 0], [[.55, -.16], [1.02, -.06], [1.1, .12], [.98, .3], [.6, .36]], { round: 18 }).hoop(dark, [0, .12, 0], 1.1, .06, { round: 20 })
    f.turned(cream, [0, .34, 0], [[.72, 0], [.58, .55]], { round: 14 }).turned(teal, [0, .89, 0], [[.585, 0], [.45, .5]], { round: 14 }).turned(cream, [0, 1.39, 0], [[.455, 0], [.34, .45], [0, .45]], { round: 14 })
    // A cage around the lamp, and above it the two cones that mean: keep to this side.
    f.turned(iron, [0, 1.82, 0], [[.42, 0], [.44, .06], [0, .06]], { round: 14 }).rod(iron, [0, 1.86, 0], .14, .12, .16, { round: 10 })
    ringed(5, a => f.bent(iron, [about(a, .38, 1.86), about(a, .43, 2.2), about(a, .3, 2.62), about(a, .06, 2.8)], .025, { round: 5 })); f.hoop(iron, [0, 2.24, 0], .42, .02, { round: 16 })
    f.lamp('lit', () => f.turned(candle, [0, 2.0, 0], [[.13, 0], [.23, .1], [.25, .3], [.16, .5], [0, .55]], { round: 12 }).glow([0, 2.28, 0], 2, candle, 4.2))
    f.rod(iron, [0, 2.78, 0], .035, .03, .95, { round: 6 }).turned(hazard, [0, 2.98, 0], [[.2, 0], [0, .3]], { round: 10 }).turned(hazard, [0, 3.4, 0], [[.2, 0], [0, .3]], { round: 10 })
    ringed(3, a => f.at(about(a, .84, .36), [-a, 0, 0], () => { f.bent(steel, [[0, 0, -.12], [0, .16, -.1], [0, .16, .1], [0, 0, .12]], .03, { round: 5 }) }), .5)
    f.lamp('wait', () => f.ball(own, [.52, 1.12, 0], [.05, .08, .08], { round: 8 }))
    ringed(4, (a, k) => f.rock(k % 2 ? felt : pale, about(a, 1.0, -.1), [.16, .1, .14], 31 + k, { fine: 0 }), .4)
  })
}
/** Three of them, so that nobody has to go by the colour: a ball, a cone or a square on its top. */
function marker(f: Smith, form: number) {
  const light = [candle, honey, cool][(form - 1) % 3]
  f.turned(concrete, [0, 0, 0], [[1.35, 0], [1.3, .3], [1.05, .42], [.95, .8], [.7, .9]], { round: 12 }); overgrown(f, 1.35, 200 + form, 6)
  f.turned(ivory, [0, .85, 0], [[.42, 0], [.36, 1.1]], { round: 12 }).turned(side, [0, 1.95, 0], [[.365, 0], [.31, .8]], { round: 12 }).turned(ivory, [0, 2.75, 0], [[.315, 0], [.26, 1]], { round: 12 }).turned(side, [0, 3.75, 0], [[.265, 0], [.24, .5]], { round: 12 })
  for (let k = 0; k < 9; k++) f.bent(iron, [[-.38 + k * .013, 1.1 + k * .34, -.12], [-.5 + k * .013, 1.1 + k * .34, 0], [-.38 + k * .013, 1.1 + k * .34, .12]], .018, { round: 4 })
  f.turned(iron, [0, 4.2, 0], [[.3, 0], [.62, .14], [.64, .2], [0, .2]], { round: 14 }).hoop(iron, [0, 4.72, 0], .6, .02, { round: 18 }); ringed(8, a => f.rod(iron, about(a, .6, 4.4), .015, .015, .34, { round: 4 }))
  // A lens of many rings around the lamp.
  f.lamp('lit', () => f.turned(light, [0, 4.42, 0], [[.24, 0], [.31, .2], [.33, .36], [.31, .52], [.24, .72]], { round: 14 }).glow([0, 4.8, 0], 3.1, light, 7)); for (let k = 0; k < 4; k++) f.hoop(brass, [0, 4.5 + k * .19, 0], .32 + (k % 3 ? .02 : 0), .022, { round: 16 })
  f.turned(iron, [0, 5.14, 0], [[.42, 0], [.36, .1], [.08, .34], [0, .36]], { round: 14 }).rod(iron, [0, 5.4, 0], .03, .03, .3, { round: 6 })
  f.at([0, 5.98, 0], () => {
    // The sign on top is painted by day and lit from within once the lamp is on.
    if (form === 2) for (const turn of [0, Math.PI / 2]) f.plate(hazard, [0, 0, 0], [[-.42, -.36], [.42, -.36], [0, .42]], .07, { turn: [turn, 0, 0] }).lamp('lit', () => f.plate(light, [0, 0, 0], [[-.25, -.26], [.25, -.26], [0, .22]], .1, { turn: [turn, 0, 0], edge: 0 }))
    else if (form === 3) for (const turn of [0, Math.PI / 2]) f.plate(hazard, [0, 0, 0], [[-.36, -.36], [.36, -.36], [.36, .36], [-.36, .36]], .07, { turn: [turn, 0, 0] }).lamp('lit', () => f.plate(light, [0, 0, 0], [[-.24, -.24], [.24, -.24], [.24, .24], [-.24, .24]], .1, { turn: [turn, 0, 0], edge: 0 }))
    else f.lamp('lit', () => f.ball(light, [0, 0, 0], [.2, .2, .2], { round: 10 })).hoop(hazard, [0, 0, 0], .36, .06, { round: 18 }).hoop(hazard, [0, 0, 0], .36, .06, { round: 18, turn: [0, 0, Math.PI / 2] }).hoop(hazard, [0, 0, 0], .36, .06, { round: 18, turn: [0, Math.PI / 2, 0] })
  })
  f.block(cream, [.34, 2.35, 0], [.08, .42, .5], { edge: .15 }).lamp('lit', () => { if (form === 2) f.plate(light, [.39, 2.35, 0], [[-.14, -.12], [.14, -.12], [0, .15]], .03, { turn: [Math.PI / 2, 0, 0] }); else if (form === 3) f.block(light, [.39, 2.35, 0], [.03, .24, .24], { edge: .1 }); else f.pipe(light, [.38, 2.35, 0], .14, .14, .03, 14) })
}
function lighthouse(f: Smith) {
  const at = (y: number) => 1.4 - y * .086
  f.turned(basalt, [0, 0, 0], [[2.05, 0], [1.98, .3], [1.6, .5], [1.5, .86]], { round: 12 }); overgrown(f, 1.95, 63, 9)
  // Bands of paint, and the stone that shows wherever it has come off.
  for (let k = 0; k < 6; k++) { const y = .7 + k * 1.0; f.turned(paint(k % 2 ? 0x3f5a78 : 0xe4ddcd, PEEL, .3), [0, 0, 0], [[at(y), y], [at(y + 1), y + 1]], { round: 20 }) }
  // A door with a step, a lamp over it, windows that follow the stair.
  f.block(basalt, [1.5, .5, 0], [.9, .3, 1], { edge: .15 }).block(leather, [1.24, 1.42, 0], [.24, 1.4, .72], { edge: .12 }).block(ivory, [1.24, 2.17, 0], [.34, .12, .92], { edge: .2 }).block(brass, [1.37, 1.4, .22], [.04, .06, .1], { edge: .3 })
  for (const [a, y] of [[.9, 3], [2.5, 4.1], [-1.2, 4.6], [.15, 5.4], [-2.4, 3.3]] as const) f.lamp('always', () => f.at(about(a, at(y) + .02, y), [a, 0, 0], () => { f.block(warm, [0, 0, 0], [.1, .46, .28], { edge: .15 }) })).at(about(a, at(y) + .01, y), [a, 0, 0], () => { f.block(pale, [0, -.29, 0], [.18, .1, .44], { edge: .2 }).block(pale, [0, .28, 0], [.16, .09, .4], { edge: .2 }).block(slate, [.06, 0, 0], [.02, .46, .03], { edge: 0 }) })
  // The gallery and the room of the lamp.
  f.turned(pale, [0, 6.6, 0], [[.8, 0], [1.24, .28], [1.26, .42], [0, .42]], { round: 18 }).hoop(iron, [0, 7.42, 0], 1.18, .03, { round: 24 }).hoop(iron, [0, 7.2, 0], 1.18, .018, { round: 24 }); ringed(12, a => f.rod(iron, about(a, 1.18, 7), .02, .02, .42, { round: 4 }))
  f.turned(ivory, [0, 7, 0], [[.72, 0], [.7, .3], [.62, .32]], { round: 14 }); ringed(8, a => f.rod(iron, about(a, .64, 7.3), .03, .03, .95, { round: 5 }))
  f.turned(side, [0, 8.22, 0], [[.84, 0], [.8, .08], [.56, .42], [.2, .62], [0, .66]], { round: 14 }).ball(brass, [0, 8.98, 0], [.13, .13, .13], { round: 10 }).rod(brass, [0, 9.05, 0], .025, .01, .55, { round: 5 })
  f.lamp('always', () => f.turned(candle, [0, 7.38, 0], [[.17, 0], [.27, .16], [.27, .52], [.15, .72], [0, .74]], { round: 12 }).glow([0, 7.72, 0], 2.8, candle, 0))
  f.joint('turn', [0, 7.7, 0], () => { for (const s of [1, -1]) f.at([0, 7.7, 0], [s > 0 ? 0 : Math.PI, 0, 0], () => { f.hoop(brass, [.42, 0, 0], .24, .03, { round: 14, turn: [0, Math.PI / 2, 0] }).hoop(brass, [.46, 0, 0], .13, .02, { round: 12, turn: [0, Math.PI / 2, 0] }) }) })
  // The keeper's shed leans against it.
  f.block(ivory, [-1.75, .95, .5], [1.3, 1.3, 1.5], { edge: .06 }).at([-1.78, 1.6, .5], () => { f.plate(navy, [0, 0, 0], [[-.8, 0], [.82, .5], [.82, .62], [-.84, .1]], 1.72, { edge: .02 }) }).lamp('always', () => f.block(warm, [-1.75, 1.05, 1.27], [.5, .46, .05], { edge: .15 })).block(slate, [-1.75, 1.05, 1.3], [.04, .46, .03], { edge: 0 }).rod(iron, [-2.1, 1.6, .15], .08, .08, .85, { round: 7 })
}
function relay(f: Smith) {
  const wide = (y: number) => 1.02 - y * .112, legs = [.785, 2.356, 3.927, 5.498], floors = [0, 1.15, 2.25, 3.3, 4.3, 5.25, 6.15]
  for (const a of legs) f.turned(concrete, about(a, 1.44, 0), [[.34, 0], [.3, .24], [0, .26]], { round: 8 }).bent(iron, [about(a, 1.44, .12), about(a, wide(6.15) * 1.414, 6.3)], .062, { round: 5 })
  floors.slice(1).forEach((y, k) => legs.forEach((a, q) => {
    const b = legs[(q + 1) % 4], low = floors[k], r0 = wide(low) * 1.414, r1 = wide(y) * 1.414, rusty = (k * 4 + q) % 5 === 0
    f.bent(rusty ? rust : iron, [about(a, r1, y), about(b, r1, y)], .032, { round: 4 }).bent((k * 3 + q) % 7 === 1 ? rust : iron, (k + q) % 2 ? [about(a, r0, low + .1), about(b, r1, y)] : [about(b, r0, low + .1), about(a, r1, y)], .026, { round: 4 })
  }))
  // Light climbs up inside while the signal is held, until it reaches the lamp on top.
  f.rod(dark, [0, .3, 0], .13, .1, 6.1, { round: 8 }); for (let k = 0; k < 8; k++) f.nth(k, 9, () => f.rod(candle, [0, .62 + k * .7, 0], .19 - k * .008, .182 - k * .008, .46, { round: 10 }).glow([0, .85 + k * .7, 0], .62, candle))
  f.block(iron, [0, 6.28, 0], [.86, .08, .86], { edge: .2 }).hoop(iron, [0, 6.7, 0], .56, .02, { round: 16 }); ringed(6, a => f.rod(iron, about(a, .55, 6.3), .016, .016, .4, { round: 4 }))
  // Two ears: one listens to those before, one speaks to those behind.
  f.joint('turn', [0, 6.62, 0], () => f.rod(steel, [0, 6.32, 0], .12, .1, .36, { round: 8 }).at([.12, 6.9, 0], [0, .35, 0], () => { f.turned(ivory, [.05, 0, 0], [[.06, 0], [.4, .1], [.68, .3], [.71, .31], [.42, .06], [0, -.05]], { round: 16, turn: [0, -Math.PI / 2, 0] }).bent(iron, [[.1, .5, 0], [.62, .02, 0], [.1, -.5, 0]], .018, { round: 4 }).rod(side, [.56, -.05, 0], .06, .06, .12, { round: 7 }) }))
  f.at([.62, 4.7, .3], [.5, .1, 0], () => { f.turned(side, [0, 0, 0], [[.05, 0], [.3, .08], [.48, .22], [.51, .22], [.3, .04], [0, -.04]], { round: 14, turn: [0, -Math.PI / 2, 0] }).bent(iron, [[0, .3, 0], [.42, 0, 0], [0, -.3, 0]], .015, { round: 4 }) })
  f.rod(iron, [-.2, 6.3, -.24], .025, .012, 1.7, { round: 5 }).rod(steel, [0, 7.02, 0], .05, .035, .95, { round: 7 }).turned(iron, [0, 7.92, 0], [[.16, 0], [.18, .05], [0, .05]], { round: 10 })
  f.nth(8, 9, () => f.turned(warm, [0, 7.97, 0], [[.13, 0], [.2, .14], [.18, .36], [0, .44]], { round: 12 }).glow([0, 8.2, 0], 2.4, warm, 3.4)); ringed(4, a => f.bent(iron, [about(a, .15, 7.96), about(a, .25, 8.16), about(a, .04, 8.5)], .015, { round: 4 })); f.lamp('wait', () => f.ball(amber, [0, 7.78, 0], [.07, .07, .07], { round: 8 }))
  // A box with the switches, its door ajar, and ropes that hold it all against the wind.
  f.block(cream, [-1.55, .72, .5], [.8, 1.3, 1], { edge: .08 }).block(side, [-1.55, 1.42, .5], [.94, .12, 1.14], { edge: .25 }).block(slate, [-1.13, .74, .5], [.05, 1.02, .74], { edge: .1 }).lamp('lit', () => { for (let k = 0; k < 3; k++) f.block(sea, [-1.09, 1.04 - k * .2, .42 + (k % 2) * .16], [.03, .08, .2], { edge: .2 }) }).bent(rubber, [[-1.2, .3, .3], [-.8, .12, .2], [-.3, .2, .05], [0, .42, 0]], .045, { round: 5 })
  for (const a of [.1, 2.2, 4.3]) f.bent(soot, [about(a, .5, 5.4), about(a, 1.35, 2.6), about(a, 2.2, .12)], .014, { round: 4 }).block(concrete, about(a, 2.2, .08), [.42, .3, .42], { edge: .2, turn: [a, 0, 0] })
}

// ---- those who wait for something ----------------------------------------------------------------------------
function nest(f: Smith) {
  const random = chance(58)
  f.turned(gristle, [0, -.05, 0], [[2.75, 0], [2.5, .22], [2.1, .34], [1.75, .22], [0, .16]], { round: 20 })
  ringed(11, (a, k) => f.bent(k % 3 ? root : hide, [about(a, 1.5, .24), about(a + .12, 2.2, .42 + (k % 2) * .12), about(a + .2, 2.75, .2), about(a + .16, 3.15 + (k % 3) * .12, -.04)], [.2, .17, .11, .04], { round: 6 }))
  // Moss and feathers to keep them warm.
  ringed(9, (a, k) => f.rock(k % 2 ? skin : fern, about(a, 1.35 + random() * .3, .26), [.4, .16, .34], 90 + k, { rough: .25, fine: 0 }), .2)
  const eggs: [number, number, number][] = [[0, 0, .82], [.95, .3, .62], [.2, .98, .66], [-.86, .52, .6], [-.72, -.6, .68], [.18, -1.0, .6], [.98, -.62, .5], [-1.42, -.02, .44], [-.42, 1.5, .42], [1.5, .52, .38]]
  for (const [x, z, s] of eggs) f.joint('knock', [x, .24, z], () => {
    f.lamp('always', () => f.at([x, .2 + s * .92, z], [random() * 6, (random() - .5) * .3, (random() - .5) * .3], () => { f.ball(shell, [0, 0, 0], [s * .72, s, s * .72], { round: 14 }) }))
    f.at([x, .2 + s * .92, z], () => { for (let k = 0; k < 5; k++) { const a = random() * TAU, u = random() * .9 - .1; f.ball(k % 2 ? hide : skin, [Math.cos(a) * Math.cos(u) * s * .7, Math.sin(u) * s * .97, Math.sin(a) * Math.cos(u) * s * .7], [.075, .085, .075], { round: 6 }) } })
  })
  // Ribs bend over them and hold the skin that keeps the warmth in.
  ringed(6, (a, k) => f.bent(bone, [about(a, 2.35, .1), about(a, 2.42, 1.0), about(a, 2.0, 1.95), about(a, 1.2, 2.6), about(a, .42, 2.86 + (k % 2) * .1)], [.17, .15, .12, .09, .03], { round: 7 }).bent(bone, [about(a, 2.4, .8), about(a, 2.72, 1.15), about(a, 2.78, 1.5)], [.08, .05, .01], { round: 5 }))
  f.hoop(side, [0, 2.74, 0], .52, .09, { round: 14 }).hoop(side, [0, .3, 0], 2.46, .09, { round: 24, tall: .8 })
  f.lamp('always', () => f.glow([0, 1.1, 0], 2.9, honey, 3.6))
}
/** The outline of a tone: round, with three corners or with four. The point of it looks ahead. */
const outline = (form: number, r: number): Point2[] => form === 1 ? Array.from({ length: 24 }, (_, k) => [Math.cos(k / 24 * TAU) * r, Math.sin(k / 24 * TAU) * r] as const) : form === 2 ? Array.from({ length: 3 }, (_, k) => [Math.cos(k / 3 * TAU) * r * 1.3, Math.sin(k / 3 * TAU) * r * 1.3] as const) : Array.from({ length: 4 }, (_, k) => [Math.cos((k + .5) / 4 * TAU) * r * 1.22, Math.sin((k + .5) / 4 * TAU) * r * 1.22] as const)
function echo(f: Smith, form: number) {
  const light = [honey, sea, cool][form - 1], rim = (r: number, y: number, thick: number, look: Paint) => { const at = outline(form, r); if (form === 1) f.hoop(look, [0, y, 0], r, thick, { round: 28 }); else at.forEach(([x, z], k) => { const [u, v] = at[(k + 1) % at.length]; f.bent(look, [[x, y, z], [u, y, v]], thick, { round: 6 }).ball(look, [x, y, z], [thick * 1.15, thick * 1.15, thick * 1.15], { round: 7 }) }) }
  // A drum with a skin of hide, and the shape of its tone all the way up.
  f.plate(root, [0, .1, 0], outline(form, 2.3), .3, { edge: .4, turn: flat }).plate(hide, [0, .62, 0], outline(form, 1.92), .86, { edge: .12, turn: flat }).plate(side, [0, .92, 0], outline(form, 2.02), .16, { edge: .3, turn: flat }).plate(shell, [0, 1.06, 0], outline(form, 1.8), .1, { edge: .3, turn: flat })
  // Whoever has to answer has three seconds for it: the shape shines as a whole, so that nobody has to look for it.
  f.lamp('always', () => { rim(1.56, 1.14, .075, light) }).lamp('lit', () => { f.plate(light, [0, 1.125, 0], outline(form, 1.36), .03, { edge: 0, turn: flat }).glow([0, 1.5, 0], 3.1, light, 6.4); rim(1.12, 3.235, .045, light) })
  outline(form, form === 1 ? 2.08 : 2.12).forEach(([x, z], k, all) => { if (form === 1 && k % 3) return; const more: Vec[] = form === 1 ? [[x, 0, z]] : [0, .25, .5, .75].map(t => [x + (all[(k + 1) % all.length][0] - x) * t, 0, z + (all[(k + 1) % all.length][1] - z) * t] as Vec); for (const [u, , v] of more) f.bent(bone, [[u * 1.02, .86, v * 1.02], [u * 1.1, .5, v * 1.1], [u * 1.06, .14, v * 1.06]], [.05, .08, .03], { round: 5 }) })
  // The fork, with its prongs held in a crown of the same shape.
  f.turned(bone, [0, 1.1, 0], [[.42, 0], [.26, .16], [.17, .5], [.2, .8]], { round: 10 }).both(() => f.joint('gong', [0, 1.95, 0], () => f.bent(gilt, [[0, 1.9, 0], [0, 2.02, .3], [0, 2.4, .46], [0, 3.3, .46], [0, 4.25, .44]], [.16, .16, .13, .12, .13], { round: 8, flat: .8 }).lamp('lit', () => f.ball(light, [0, 4.36, .44], [.17, .2, .17], { round: 10 }))))
  f.lamp('lit', () => f.glow([0, 4.3, .44], 1.2, light).glow([0, 4.3, -.44], 1.2, light)); rim(1.12, 3.15, .07, bone); for (const z of [1, -1]) f.bent(bone, [[0, 2.2, z * .12], [0, 2.7, z * .7], [0, 3.13, z * (form === 2 ? .72 : 1.08)]], .05, { round: 5 })
  f.bent(bone, [[.1, 2.2, 0], [.66, 2.7, 0], [form === 3 ? .98 : form === 2 ? 1.42 : 1.1, 3.13, 0]], .05, { round: 5 }).bent(bone, [[-.1, 2.2, 0], [-.4, 2.7, 0], [form === 2 ? -.72 : form === 3 ? -.98 : -1.1, 3.13, 0]], .05, { round: 5 })
}
function refuge(f: Smith) {
  f.block(sandstone, [0, .14, 0], [4.5, .34, 4.1], { edge: .22 }); overgrown(f, 2.45, 61, 9)
  f.block(ivory, [0, 1.12, 0], [3.5, 1.7, 3], { edge: .03 }).block(sandstone, [0, .48, 0], [3.62, .44, 3.12], { edge: .1 })
  // Two gables and a roof with six panes that light up one after the other, for those who look from above.
  for (const x of [-1.68, 1.68]) f.at([x, 1.95, 0], [Math.PI / 2, 0, 0], () => { f.plate(ivory, [0, 0, 0], [[-1.5, 0], [1.5, 0], [0, 1.32]], .2, { edge: .1 }) })
  f.both(s => {
    f.at([0, 2.56, .82], [0, 0, .72], () => {
      f.block(navy, [0, 0, 0], [4.05, .14, 2.2], { edge: .15 }); for (let k = 0; k < 5; k++) f.block(slate, [0, .08, -.88 + k * .44], [4.02, .035, .05], { edge: 0 })
      for (let k = 0; k < 3; k++) { const x = -1.2 + k * 1.2; f.block(ivory, [x, .1, .08], [.86, .12, 1.02], { edge: .15 }).nth(s ? k * 2 + 1 : k * 2, 6, () => f.block(warm, [x, .15, .08], [.68, .08, .84], { edge: .1 })).block(ivory, [x, .19, .08], [.05, .04, .84], { edge: 0 }).block(ivory, [x, .19, .08], [.68, .04, .05], { edge: 0 }) }
    })
    for (let k = 0; k < 3; k++) f.nth(s ? k * 2 + 1 : k * 2, 6, () => f.glow([-1.2 + k * 1.2, 2.72, s ? -.95 : .95], .9, warm).block(warm, [-1.2 + k * 1.2, 1.3, 1.5], [.56, .62, .06], { edge: .1 })).block(slate, [-1.2 + k * 1.2, 1.3, 1.535], [.04, .62, .03], { edge: 0 }).block(slate, [-1.2 + k * 1.2, 1.3, 1.535], [.56, .04, .03], { edge: 0 }).block(sandstone, [-1.2 + k * 1.2, .94, 1.54], [.74, .09, .16], { edge: .2 })
  })
  f.block(side, [0, 3.3, 0], [4.1, .12, .26], { edge: .3 })
  // The door, a bench beside it, wood for the stove, and the mirror that waits for a beam.
  f.block(leather, [1.76, 1.12, 0], [.12, 1.38, .82], { edge: .12 }).block(ivory, [1.79, 1.86, 0], [.16, .12, 1.02], { edge: .2 }).lamp('won', () => f.ball(warm, [1.9, 2.04, 0], [.1, .12, .1], { round: 8 }).glow([1.95, 2.0, 0], 1.3, warm, 2.6)).block(pale, [2.12, .2, 0], [.6, .2, 1.1], { edge: .2 })
  for (let k = 0; k < 6; k++) f.pipe(k % 2 ? board : plank, [-1.2, .42 + Math.floor(k / 3) * .22, 1.72 + (k % 3) * .23], .11, .11, 1.1, 7)
  f.block(sandstone, [-1.15, 3.3, -.75], [.5, 1.3, .5], { edge: .08 }).block(pale, [-1.15, 3.98, -.75], [.62, .12, .62], { edge: .2 })
  f.rod(iron, [1.15, 3.3, 0], .06, .05, .62, { round: 7 }).at([1.15, 4.02, 0], [0, .95, 0], () => { f.turned(brass, [0, 0, 0], [[.05, -.06], [.4, .02], [.66, .2], [.7, .2], [.42, -.03], [0, -.1]], { round: 18, turn: [0, -Math.PI / 2, 0] }).lamp('lit', () => f.ball(candle, [.3, 0, 0], [.13, .13, .13], { round: 10 })) }).lamp('lit', () => f.glow([1.35, 4.25, 0], 1.3, candle))
}
function machine(f: Smith) {
  // It has stood still for so long that somebody has used it as a shelf.
  f.block(hull, [0, .16, 0], [4.7, .34, 3.3], { edge: .15 }).block(side, [2.3, .3, 0], [.2, .12, 3.1], { edge: .2 }).block(side, [-2.3, .3, 0], [.2, .12, 3.1], { edge: .2 }); f.both(() => { f.block(iron, [0, .4, 1.3], [4.5, .16, .3], { edge: .1 }); for (const x of [-1.9, 0, 1.9]) f.rod(rust, [x, .46, 1.3], .08, .08, .06, { round: 6 }) }); overgrown(f, 2.4, 62, 6)
  f.pipe(boiler, [-1.75, 1.42, -.3], .82, .82, 2.5, 18).pipe(iron, [-1.85, 1.42, -.3], .7, .86, .12, 18).pipe(iron, [.75, 1.42, -.3], .86, .7, .12, 18); for (const x of [-1.2, -.4, .35]) f.hoop(rust, [x, 1.42, -.3], .84, .05, { round: 18, turn: [0, Math.PI / 2, 0] })
  for (const x of [-1.2, .2]) f.block(iron, [x, .6, -.3], [.3, .7, 1.3], { edge: .1, taper: [.8, .7] })
  f.block(side, [-.55, 2.27, -.3], [1.2, .08, .7], { edge: .2 }); f.both(() => f.block(iron, [-.55, 2.33, .06], [1.24, .05, .05], { edge: 0 }))
  // The wheel, tall enough to see it turn from far away.
  f.joint('wheel', [1.42, 1.52, .72], () => { f.hoop(steel, [1.42, 1.52, .72], 1.16, .12, { round: 24, turn: flat, tall: 1.5 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; f.bent(iron, [[1.42, 1.52, .72], [1.42 + Math.cos(a) * 1.12, 1.52 + Math.sin(a) * 1.12, .72]], .055, { round: 5 }) } f.rod(brass, [1.42, 1.52, .5], .2, .2, .44, { round: 12, turn: flat }).block(side, [1.42, 2.62, .72], [.42, .16, .4], { edge: .2 }) })
  f.joint('wheel', [-.3, 1.0, .72], () => { f.rod(iron, [-.3, 1.0, .62], .42, .42, .2, { round: 16, turn: flat }); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; f.block(iron, [-.3 + Math.cos(a) * .46, 1 + Math.sin(a) * .46, .72], [.14, .14, .18], { edge: .1, turn: [0, a, 0] }) } f.rod(brass, [-.3, 1, .58], .1, .1, .3, { round: 8, turn: flat }) })
  f.bent(rubber, [[-.3, 1.44, .92], [1.42, 2.5, .92], [2.1, 2.1, .92], [2.3, 1.5, .92], [2.1, .8, .92], [1.42, .5, .92], [-.3, .56, .92], [-.72, 1, .92], [-.3, 1.44, .92]], .035, { round: 4 }).block(black, [1.42, .8, .3], [.5, 1.1, .3], { edge: .1, taper: [.6, 1] })
  // Pipes, a funnel, and five lamps that come on one after the other as it is mended.
  f.bent(rust, [[-1.3, 2.2, -.3], [-1.3, 2.9, -.3], [-.9, 3.12, -.3], [-.1, 3.12, -.3], [.16, 2.86, -.3], [.16, 2.2, -.3]], .1, { round: 7 }).turned(boiler, [-1.95, .33, -1.05], [[.3, 0], [.26, 2.2], [.36, 2.36], [.4, 2.8], [.34, 2.8]], { round: 12 }).hoop(side, [-1.95, 2.5, -1.05], .31, .05, { round: 14 })
  f.block(hull, [-1.05, 1.0, 1.1], [1.5, .9, .5], { edge: .1, lean: [0, -.14] }).block(iron, [-1.05, 1.47, 1.02], [1.6, .08, .56], { edge: .2 }); for (let k = 0; k < 5; k++) f.nth(k, 5, () => f.ball(amber, [-1.62 + k * .285, 1.56, 1.06], [.1, .1, .1], { round: 9 }).glow([-1.62 + k * .285, 1.62, 1.08], .5, amber))
  // The plate on which somebody has pasted another word.
  f.block(brass, [-1.05, 1.08, 1.32], [1.1, .44, .05], { edge: .2, turn: [0, 0, -.14] }).block(soot, [-1.05, 1.18, 1.34], [.8, .06, .05], { edge: 0, turn: [0, 0, -.14] }).block(cream, [-.98, 1.0, 1.375], [.62, .15, .04], { edge: .1, turn: [0, .05, -.14] })
  f.lamp('won', () => f.pipe(warm, [.86, 1.42, -.3], .34, .3, .05, 14).glow([1.2, 1.4, -.3], 1.5, warm, 2.4)); f.hoop(iron, [.9, 1.42, -.3], .36, .05, { round: 14, turn: [0, Math.PI / 2, 0] })
  // Whoever mends it needs light to see by.
  lantern(f, -2.05, 1.05, 2.0, 'busy', { light: candle, pool: 3.2 })
  crate(f, [1.7, .33, -1.05], [.6, .4, .5], .2); f.rod(teal, [1.62, .73, -1.0], .1, .12, .2, { round: 8 }).rock(fern, [1.62, 1.0, -1.0], [.16, .18, .16], 5, { fine: 0 })
}

// ---- the mountain ----------------------------------------------------------------------------------------------
function quarry(f: Smith) {
  f.both(() => { f.block(soot, [0, .42, 1.25], [4.3, .74, .72], { edge: .35 }); for (let k = 0; k < 11; k++) f.block(iron, [-1.95 + k * .39, .82, 1.25], [.2, .06, .78], { edge: .1 }); for (let k = 0; k < 4; k++) f.rod(iron, [-1.5 + k, .42, 1.55], .26, .22, .12, { round: 10, turn: flat }) })
  f.block(hull, [0, .92, 0], [3, .42, 2.1], { edge: .15 }).turned(iron, [0, 1.1, 0], [[1.05, 0], [1.05, .2], [.9, .28]], { round: 18 })
  f.joint('turret', [0, 1.4, 0], () => {
    f.block(hull, [-.5, 1.85, 0], [2.5, .95, 1.9], { edge: .12, taper: [.9, .92] }).block(side, [-.62, 2.4, 0], [1.9, .2, 1.7], { edge: .2 }).block(black, [-1.85, 1.75, 0], [.5, .8, 1.7], { edge: .2 }).block(hazard, [-1.85, 2.18, 0], [.52, .09, 1.72], { edge: .2 })
    f.block(iron, [.72, 2.15, -.62], [.95, 1.1, .82], { edge: .12, taper: [.8, .9] }).lamp('always', () => f.block(amber, [1.12, 2.3, -.62], [.14, .46, .62], { edge: .15, lean: [-.08, 0] })).block(side, [.68, 2.74, -.62], [.9, .1, .84], { edge: .3 })
    // The funnel, and a chute that throws the pieces out behind.
    f.turned(rust, [-1.25, 2.3, .6], [[.2, 0], [.17, .9], [.24, 1]], { round: 10 }).block(iron, [-2.35, 2.05, 0], [1.9, .12, .7], { edge: .1, turn: [0, -.42, 0] }); f.both(() => f.block(rust, [-2.35, 2.17, .34], [1.9, .22, .07], { edge: .1, turn: [0, -.42, 0] }))
    f.block(black, [.62, 2.0, .42], [.7, .8, .5], { edge: .15 }); f.lamp('always', () => f.pipe(amber, [1.16, 1.78, -.62], .11, .12, .06, 10).pipe(amber, [.76, 1.62, .78], .11, .12, .06, 10)).lamp('always', () => f.glow([1.3, 2.3, -.62], .9, amber))
  })
  // An arm like a pick: it takes its time to go up.
  f.joint('hack', [.75, 2.25, .42], () => {
    f.bent(hazard, [[.7, 2.25, .42], [1.5, 3.45, .42], [2.75, 3.75, .42], [3.45, 3.35, .42]], [.3, .3, .24, .2], { round: 6, flat: 1.3 }).bent(steel, [[1.0, 2.05, .42], [1.9, 3.1, .42]], .09, { round: 6 }).bent(iron, [[1.9, 3.1, .42], [2.75, 3.62, .42]], .13, { round: 6 })
    f.block(iron, [3.4, 3.0, .42], [.62, .7, .74], { edge: .15 }).block(hazard, [3.42, 2.72, .42], [.72, .16, 1.16], { edge: .2 }).block(black, [3.46, 2.42, .42], [.66, .56, 1.1], { edge: .12, taper: [.9, .95] }); for (const z of [-.36, 0, .36]) f.gem(steel, [3.48, 2.22, .42 + z], .21, 1.25, { sides: 4, turn: [0, 0, Math.PI], tip: .75 })
    f.rod(side, [2.72, 3.75, .02], .27, .27, .8, { round: 12, turn: flat }).rod(brass, [2.72, 3.75, -.02], .12, .12, .88, { round: 10, turn: flat })
  })
  ringed(6, (a, k) => f.rock(k % 2 ? basalt : pale, [-2.7 + Math.cos(a) * .5, .12, Math.sin(a) * .7], [.34, .26, .3], 400 + k, { rough: .25, fine: 0 }))
}
function shoulder(f: Smith) {
  // A piece of somebody very large who sleeps on his side. Every lump is a piece of its own, so that it can be broken off.
  f.rock(depth, [0, .1, 0], [3.7, 1.1, 3.4], 640, { rough: .1 })
  const lumps: [number, number, number, number, number, number][] = [[0, 1.1, 0, 2.3, 1.7, 2], [1.4, .9, 1.0, 1.35, 1.2, 1.2], [1.6, .8, -1.0, 1.3, 1.1, 1.25], [-1.5, .95, 1.1, 1.4, 1.2, 1.3], [-1.5, 1.05, -1.0, 1.45, 1.35, 1.3], [.2, 1.5, 1.6, 1.15, 1.0, .95], [.1, 1.45, -1.6, 1.2, 1.05, .95], [-.6, 2.45, .3, 1.3, .8, 1.15], [.75, 2.25, -.45, 1.05, .75, 1], [-.2, 2.9, -.3, .85, .55, .8], [2.6, .45, .1, .9, .7, .85], [-2.6, .5, 0, .95, .75, 1], [.9, 2.0, .9, .85, .7, .8], [-1.4, 2.0, -.2, .9, .7, .9]]
  f.lamp('always', () => lumps.forEach(([x, y, z, a, b, c], k) => f.rock(k % 3 === 1 ? depth : warmth, [x, y, z], [a, b, c], 650 + k, { rough: .11, turn: [k * 1.3, 0, .1] })))
  // Moss where the rain stays, and layers like those of a tree.
  for (const [x, y, z, s, k] of [[-.55, 3.1, .25, .85, 1], [.75, 2.85, -.5, .62, 2], [-1.6, 2.15, -1.0, .8, 3], [1.35, 1.95, 1.0, .72, 4], [-1.4, 2.0, 1.15, .66, 5], [.1, 2.3, -1.65, .6, 6]] as const) f.rock(k % 2 ? felt : fern, [x, y, z], [s, s * .26, s * .85], 670 + k, { rough: .14 })
  f.at([1.72, 1.55, -.95], [-.55, .55, 0], () => { for (let k = 0; k < 4; k++) f.hoop(k % 2 ? quartz : pale, [0, .5 - k * .02, 0], .2 + k * .19, .075, { round: 14 }) })
  for (const [x, y, z, s, yaw, tip] of [[1.05, 2.75, .1, .8, 0, .5], [1.3, 2.55, .35, .55, .6, .8], [-.9, 2.95, -.75, .7, 2.4, .5], [-2.2, 1.35, .7, .6, 2.8, .9], [.4, 2.0, 2.2, .6, 1.5, .8]] as const) f.gem(quartz, [x, y, z], .16 * s / .7, s, { sides: 5, turn: [yaw, -tip, 0] }).gem(quartz, [x + .14, y - .06, z + .1], .1 * s / .7, s * .6, { sides: 5, turn: [yaw + 1, -tip, .2] })
  // Warm to the touch: the seams in it glow as slowly as he breathes.
  f.lamp('always', () => f.glow([1.7, 1.5, .6], 1.3, honey, 2.6).glow([-.5, 1.7, 1.75], 1.3, honey))
  overgrown(f, 3.5, 641, 11, fern)
}
/** Where something large digs its way up: the ground has burst, its slabs lean away from the hole, and the first claws are out already. */
function burrow(f: Smith) {
  const random = chance(617)
  f.rock(earth, [0, -.16, 0], [3.7, .62, 3.6], 611, { rough: .16 }).turned(soot, [0, .3, 0], [[1.5, 0], [1.36, .2], [.7, .12], [0, .05]], { round: 14 })
  for (const [many, r, size, tip] of [[8, 1.62, .78, .72], [11, 2.52, .66, .38]] as const) ringed(many, (a, k) => {
    const s = size * (.8 + random() * .45), stone = () => f.at(about(a, r, .42 + tip * .34), [a, -tip * (.75 + random() * .5), (random() - .5) * .4], () => { f.rock(k % 3 ? earth : deep, [0, 0, 0], [s, .17 + random() * .07, s * .86], 620 + k + many, { rough: .26, fine: 0 }) })
    if (k % 2) f.joint('knock', about(a, r + .5, .15), stone); else stone()
  }, many * .07)
  ringed(13, (a, k) => f.rock(k % 4 ? earth : basalt, about(a + random() * .3, 3.0 + random() * .75, .12), [.16 + random() * .16, .13 + random() * .08, .16 + random() * .12], 650 + k, { rough: .25, fine: 0 }))
  f.lamp('lit', () => f.turned(own, [0, .33, 0], [[1.02, 0], [.7, .07], [0, .09]], { round: 14 }).glow([0, .7, 0], 1.9, honey, 4.2))
  // They hold on to the edge and pull.
  for (const [a, tall] of [[.5, 1.5], [1.35, 1.1], [3.7, 1.35], [4.5, .95]] as const) f.joint('knock', [0, .2, 0], () => f.bent(bone, [about(a, .5, .1), about(a, .62, tall * .62), about(a, 1.02, tall), about(a, 1.44, tall * .82)], [.17, .15, .1, .02], { round: 6 }).bent(gristle, [about(a, .44, .02), about(a, .54, tall * .42)], [.23, .18], { round: 6 }))
}
/** Where somebody comes down from above: the ground is swept, a broken ring says how wide, four flares burn, and a small box calls. */
function flares(f: Smith) {
  f.turned(tar, [0, -.05, 0], [[3.75, 0], [3.55, .12], [1.2, .15], [0, .13]], { round: 28 })
  f.lamp('lit', () => { ringed(20, a => f.block(own, about(a, 3.02, .1), [.1, .03, .5], { turn: [a, 0, 0], edge: 0 })) })
  ringed(4, a => { for (let k = 0; k < 2; k++) f.at(about(a, 2.42 - k * .46, .115), [a, 0, 0], () => { f.lamp('lit', () => f.plate(own, [0, 0, 0], [[-.16, 0], [.15, .36], [.31, .36], [.03, 0], [.31, -.36], [.15, -.36]], .03, { edge: 0, turn: flat })) }) }, Math.PI / 4)
  ringed(4, (a, k) => f.at(about(a, 3.3, 0), [a, .16, 0], () => { f.rock(basalt, [0, .1, 0], [.34, .16, .32], 660 + k, { fine: 0 }).rod(iron, [0, .1, 0], .085, .075, .56, { round: 8 }).rod(hazard, [0, .4, 0], .09, .09, .1, { round: 8 }).lamp('lit', () => f.turned(candle, [0, .64, 0], [[.06, 0], [.12, .12], [.09, .3], [0, .46]], { round: 8 })) }).lamp('lit', () => f.glow(about(a, 3.24, .92), 1.05, amber, 2.6)))
  f.block(dark, [0, .3, 0], [.78, .4, .6], { edge: .12 }).block(hazard, [0, .3, 0], [.8, .08, .62], { edge: .1 }).block(iron, [-.1, .53, 0], [.4, .07, .4], { edge: .2 }); f.both(() => f.bent(iron, [[.26, .2, .3], [.5, .34, .52], [.62, .06, .74]], .035, { round: 5 }).bent(iron, [[-.26, .2, .3], [-.5, .34, .52], [-.62, .06, .74]], .035, { round: 5 }))
  f.rod(iron, [.24, .5, .14], .025, .016, 1.25, { round: 5 }).lamp('lit', () => f.ball(own, [.24, 1.8, .14], [.09, .09, .09], { round: 8 })).turned(steel, [-.12, .55, 0], [[.04, 0], [.05, .19], [.26, .26], [.29, .27], [.04, .14], [0, .14]], { round: 12 })
}
/** Where light is about to turn into somebody: gilded arcs float around a quiet disc, with a crystal at each corner that holds them. */
function sill(f: Smith) {
  f.turned(pale, [0, -.05, 0], [[3.72, 0], [3.5, .13], [2.95, .17], [2.88, .12], [0, .12]], { round: 32 }); ringed(12, a => f.block(sandstone, about(a, 3.24, .12), [.44, .03, .05], { turn: [a, 0, 0], edge: 0 }))
  f.lamp('lit', () => { f.hoop(own, [0, .13, 0], 2.62, .05, { round: 36 }).hoop(own, [0, .13, 0], 1.5, .035, { round: 28 }).glow([0, .5, 0], 2.4, cool, 5.2); ringed(6, a => f.block(own, about(a, 2.06, .125), [1.02, .02, .05], { turn: [a, 0, 0], edge: 0 }), Math.PI / 6) })
  f.joint('hover', [0, .5, 0], () => { ringed(6, a => { f.bent(gilt, [-.36, -.18, 0, .18, .36].map(d => about(a + d, 2.86, .86)), [.03, .11, .15, .11, .03], { round: 6, flat: .5 }).lamp('lit', () => f.bent(own, [-.24, 0, .24].map(d => about(a + d, 2.74, .86)), [.02, .045, .02], { round: 4 })) }) })
  ringed(3, a => { f.turned(brass, about(a, 3.24, .06), [[.27, 0], [.22, .2], [.12, .26]], { round: 8 }).gem(quartz, about(a, 3.24, .26), .19, 1.5, { sides: 6, tip: .3 }) }, Math.PI / 2)
}
/** Whoever is meant to land softly gets a bed of moss; those who come to fight announce themselves in three other ways, see `FORMS`. */
function landing(f: Smith, form: number) {
  if (form > 1) return [burrow, flares, sill][form - 2](f)
  // Somebody has raked the ground, laid a ring of stones and heaped up moss, so that nobody falls hard.
  f.turned(earth, [0, -.05, 0], [[3.95, 0], [3.7, .16], [3.2, .2], [2.6, .1], [0, .06]], { round: 28 }).turned(tar, [0, .02, 0], [[2.6, 0], [2.4, .05], [0, .05]], { round: 24 })
  ringed(22, (a, k) => f.rock(k % 4 ? basalt : pale, about(a, 3.42, .16), [.3, .22, .36], 500 + k, { rough: .2, turn: [a, 0, 0], fine: 0 }))
  ringed(14, (a, k) => f.rock(k % 3 ? felt : fern, about(a, 1.05 + (k % 3) * .28, .14), [.55, .2, .48], 530 + k, { rough: .2, turn: [a, 0, 0], fine: 0 })); f.rock(fern, [0, .12, 0], [1.05, .24, 1], 529, { rough: .12 })
  // Eight lamps count down, and arrows between them point to the middle.
  ringed(8, (a, k) => { f.turned(iron, about(a, 2.98, .1), [[.24, 0], [.2, .22], [0, .22]], { round: 8 }).nth(k, 8, () => f.turned(honey, about(a, 2.98, .32), [[.15, 0], [.17, .1], [0, .24]], { round: 10 }).glow(about(a, 2.98, .5), .8, honey, 1.2)) }, -Math.PI / 2)
  ringed(4, a => { for (let k = 0; k < 2; k++) f.at(about(a, 2.4 - k * .42, .105), [a, 0, 0], () => { f.lamp('lit', () => f.plate(own, [0, 0, 0], [[-.13, 0], [.12, .3], [.26, .3], [.03, 0], [.26, -.3], [.12, -.3]], .03, { edge: 0, turn: flat })) }) }, Math.PI / 4 - Math.PI / 2 + Math.PI / 8)
  // A cloth on a pole tells the wind, and a blanket lies ready.
  f.rod(board, about(2.6, 3.6), .05, .04, 2.5, { round: 6 }).joint('flutter', about(2.6, 3.6, 2.3), () => f.at(about(2.6, 3.6, 2.3), [2.6, 0, 0], () => { f.plate(linen, [0, 0, 0], [[0, .16], [.45, .13], [.9, .06], [.9, -.06], [.45, -.13], [0, -.16]], .025, { edge: 0 }) })); f.at(about(2.95, 3.75), [1, 0, 0], () => { f.block(quilt, [0, .1, 0], [.7, .16, .5], { edge: .35 }).block(linen, [.05, .2, 0], [.5, .1, .46], { edge: .35 }) })
}
function bed(f: Smith) {
  // Ripples run out from where he lies, like those in a pond, and moss has grown over them.
  f.turned(earth, [0, -.05, 0], [[3.95, 0], [3.8, .1], [0, .1]], { round: 30 })
  f.joint('breathe', [0, 0, 0], () => {
    for (const [r, thick, look] of [[3.45, .2, basalt], [2.75, .24, deep], [2.05, .27, basalt], [1.35, .28, deep]] as const) for (let k = 0; k < 3; k++) f.hoop(look, [0, .06, 0], r, thick, { round: 14, from: k / 3 + r * .13, to: k / 3 + r * .13 + .3, tall: .8 })
    f.rock(basalt, [0, .1, 0], [1.02, .52, .92], 750, { rough: .1 }).rock(felt, [-.1, .45, .05], [.72, .22, .62], 751, { rough: .14 }).gem(quartz, [.42, .42, -.28], .1, .42, { sides: 5, turn: [-.6, -.4, 0] })
  })
  ringed(12, (a, k) => f.rock(k % 3 ? felt : fern, about(a + .2, 1.7 + (k % 3) * .68, .2), [.42, .13, .36], 760 + k, { rough: .25, turn: [a, 0, 0], fine: 0 }))
  // Seven stones stand around him, five of them with a night light.
  ringed(7, (a, k) => { const tall = .8 + (k * 5 % 4) * .16; f.rock(k % 2 ? basalt : pale, about(a, 3.55, tall * .5), [.3, tall * .72, .36], 780 + k, { rough: .12, turn: [a, .06, 0] }).rock(felt, about(a, 3.52, tall * 1.12), [.24, .1, .28], 790 + k, { fine: 0 }) }, .3)
  for (let k = 0; k < 5; k++) { const [x, , z] = about(.3 + (k + .5) / 7 * TAU * 1.4, 3.3); f.turned(brass, [x, .08, z], [[.15, 0], [.13, .06], [0, .06]], { round: 8 }).lamp('always', () => f.turned(honey, [x, .14, z], [[.1, 0], [.13, .1], [.08, .24], [0, .27]], { round: 8 }).glow([x, .3, z], .8, honey, 1.5)).turned(brass, [x, .42, z], [[.17, 0], [.04, .12], [0, .16]], { round: 8 }) }
}

// ---- where somebody holds out ----------------------------------------------------------------------------------
function post(f: Smith) {
  f.turned(earth, [0, -.05, 0], [[2.75, 0], [2.6, .1], [0, .08]], { round: 20 }); bags(f, 2.3, -2.25, 2.25, 4, 67); bags(f, 2.62, -1.0, 1.0, 2, 68)
  // Boards to stand on, chests, a wireless, and four who have not slept much.
  for (let k = 0; k < 5; k++) f.block(k % 2 ? plank : board, [-.6 + k * .52, .1, 0], [.44, .06, 2.7 - Math.abs(k - 2) * .5], { edge: .1, turn: [(k % 3 - 1) * .03, 0, 0] })
  lookout(f, 1.62, .12, 0, .1); lookout(f, .85, 1.42, .95, .1, 'glass'); lookout(f, .72, -1.48, -1.0, .1); lookout(f, -.95, .5, 2.6, .1, 'none')
  // A machine gun on the parapet.
  f.at([2.0, .98, -.5], [-.12, 0, 0], () => { f.block(black, [0, .16, 0], [.6, .16, .14], { edge: .15 }).pipe(black, [.28, .18, 0], .045, .04, .72, 8).block(iron, [-.02, .16, .15], [.26, .2, .16], { edge: .15 }); f.both(() => f.bent(iron, [[.1, .1, 0], [.3, -.08, .2]], .02, { round: 4 })) })
  crate(f, [-.62, .08, -1.15], [.72, .42, .46], .3, teal); crate(f, [-.66, .5, -1.1], [.6, .34, .42], -.1, teal); crate(f, [-1.35, .08, -.7], [.5, .36, .42], .9)
  f.block(slate, [-1.55, .5, .95], [.5, .8, .4], { edge: .12, turn: [.6, 0, 0] }).lamp('always', () => f.block(sea, [-1.38, .68, 1.06], [.04, .16, .2], { edge: .2, turn: [.6, 0, 0] })).rod(steel, [-1.7, .85, .85], .018, .008, 2.3, { round: 4 })
  lantern(f, -.2, 2.12, 1.95, 'always', { size: 1.15 }); lantern(f, -.2, -2.12, 1.95, 'always', { size: 1.15 })
  // Their flag.
  f.rod(iron, [-1.95, 0, 0], .06, .045, 3.7, { round: 7 }).ball(brass, [-1.95, 3.72, 0], [.08, .08, .08], { round: 8 }).joint('flutter', [-1.95, 3.1, 0], () => { for (let k = 0; k < 4; k++) f.block(k % 2 ? dim : linen, [-1.95 - .16 - k * .3, 3.25, 0], [.3, .72 - k * .04, .035], { edge: 0 }) })
  f.block(concrete, [-1.95, .1, 0], [.5, .3, .5], { edge: .2 }); overgrown(f, 2.7, 69, 7)
}
function gunpit(f: Smith, form: number) {
  // The second one is only the pit: the gun in it is a building of its own, which is wider, and its crew works behind it.
  const wide = form > 1 ? .42 : 0
  f.turned(tar, [0, -.05, 0], [[2.95 + wide, 0], [2.8 + wide, .12], [1.9 + wide, .14], [0, .1]], { round: 22 }); bags(f, 2.42 + wide, -2.55, 2.55, 3, 68)
  for (const a of [-1.9, -1.15, -.4, .4, 1.15, 1.9]) f.block(concrete, about(a, 2.72 + wide, .38), [.32, .8, .92], { edge: .12, taper: [.7, .94], turn: [a, 0, 0] }).block(hazard, about(a, 2.8 + wide, .72), [.12, .09, .9], { edge: .1, turn: [a, 0, 0] })
  if (form > 1) {
    f.block(tar, [-3.35, .02, 0], [1.7, .14, 3.1], { edge: .3 }).block(hazard, [-3.0, .1, 1.2], [.9, .02, .12], { edge: 0 }).block(hazard, [-3.0, .1, -1.2], [.9, .02, .12], { edge: 0 })
    for (let k = 0; k < 6; k++) f.turned(k === 4 ? iron : brass, [-2.75 - (k % 2) * .26, .09, .32 + k * .15], [[.1, 0], [.1, .42], [.08, .52], [.02, .74]], { round: 8 })
    crate(f, [-3.2, .09, -.62], [.8, .46, .56], .2, teal); crate(f, [-3.72, .09, .1], [.6, .4, .5], -.5); f.rod(iron, [-2.72, .09, -1.12], .19, .19, .46, { round: 10 }).rod(hazard, [-2.72, .3, -1.12], .2, .2, .08, { round: 10 })
    lookout(f, -3.62, 1.0, .5, .09, 'none'); lookout(f, -3.7, -1.0, -.7, .09, 'glass'); lantern(f, -3.02, -1.72, 1.8, 'always', { size: 1.05 }); lantern(f, -3.02, 1.72, 1.8, 'always', { size: 1.05 })
    return
  }
  f.turned(iron, [0, .08, 0], [[1.25, 0], [1.25, .16], [1.0, .24], [0, .24]], { round: 20 }); ringed(8, a => f.rod(steel, about(a, 1.12, .24), .05, .05, .05, { round: 6 }))
  f.joint('turret', [0, .3, 0], () => {
    f.turned(dark, [0, .3, 0], [[.95, 0], [.9, .25], [0, .25]], { round: 18 }); f.both(() => f.plate(slate, [0, .5, .52], [[-1.0, 0], [.7, 0], [.55, .62], [.12, 1.12], [-.3, 1.12], [-1.0, .4]], .16, { edge: .2 }).rod(brass, [.05, 1.28, .5], .15, .15, .16, { round: 10, turn: flat }))
    // The shield, bent like a brow.
    for (const [z, yaw] of [[.95, .42], [0, 0], [-.95, -.42]] as const) f.block(z ? hull : side, [.62 - Math.abs(z) * .16, 1.28, z], [.11, 1.25, 1.04], { edge: .2, turn: [yaw, 0, 0], lean: [-.24, 0] }).block(side, [.5 - Math.abs(z) * .16, 1.86, z], [.17, .16, 1.0], { edge: .25, turn: [yaw, 0, 0] })
    f.block(black, [.68, 1.42, 0], [.16, .66, .52], { edge: .1 }).lamp('always', () => f.block(amber, [.62, 1.62, .74], [.04, .12, .22], { edge: .2 })).block(iron, [-1.25, .55, 0], [.9, .2, .9], { edge: .2 }).block(rust, [-1.55, .72, 0], [.3, .3, 1.1], { edge: .2 })
    f.joint('barrel', [0, 1.3, 0], () => f.at([.1, 1.32, 0], [0, .5, 0], () => {
      f.block(iron, [-.55, 0, 0], [.9, .52, .5], { edge: .14 }).block(steel, [-1.05, 0, 0], [.2, .4, .4], { edge: .2 }).pipe(slate, [-.1, 0, 0], .27, .24, 1.1, 14).pipe(iron, [.95, 0, 0], .19, .15, 1.9, 14).pipe(side, [1.5, 0, 0], .21, .2, .2, 14).pipe(black, [2.75, 0, 0], .2, .24, .42, 14)
      f.both(() => f.pipe(brass, [-.2, .27, .13], .07, .07, 1.3, 8)); f.pipe(soot, [3.1, 0, 0], .13, .13, .08, 10)
    }))
  })
  f.muzzles.push([2.9, 2.85, 0])
  // Shells stand in a row, a loader takes the next one, and nobody can hear a word.
  for (let k = 0; k < 7; k++) { const [x, , z] = about(2.35 + k * .15, 1.85); f.turned(k === 4 ? iron : brass, [x, .1, z], [[.1, 0], [.1, .42], [.08, .52], [.02, .74]], { round: 8 }) }
  lookout(f, -1.35, 1.1, -.6, .08, 'none'); lookout(f, -.7, -1.72, .9, .08, 'glass'); crate(f, [-1.9, .08, -.6], [.8, .46, .56], .3, teal)
  lantern(f, -2.35, -1.75, 1.8, 'always', { size: 1.05 })
}

// ---- the handover --------------------------------------------------------------------------------------------------
function wick(f: Smith) {
  // A stand with three feet, a tall wick behind bars, and petals above that catch the light.
  f.turned(sandstone, [0, 0, 0], [[1.7, 0], [1.6, .16], [1.2, .26], [0, .26]], { round: 18 }).hoop(side, [0, .27, 0], 1.32, .06, { round: 24 }); overgrown(f, 1.7, 78, 6)
  ringed(3, a => f.bent(brass, [about(a, .24, 1.35), about(a, .72, 1.12), about(a, 1.12, .6), about(a, 1.18, .28), about(a, 1.42, .26)], [.1, .1, .09, .1, .06], { round: 7 }).ball(brass, about(a, 1.45, .3), [.12, .1, .12], { round: 8 }).bent(brass, [about(a, .95, .85), about(a + .5, .8, .74), about(a + 1.05, .6, .86), about(a + 1.6, .8, .74), about(a + 2.09, .95, .85)], .035, { round: 5 }), .5)
  f.turned(brass, [0, 1.2, 0], [[.18, 0], [.5, .16], [.62, .3], [.56, .36], [0, .36]], { round: 16 })
  f.rod(paint(0x5a4f45, PLAIN, .2), [0, 1.5, 0], .2, .2, 2.3, { round: 10 }).fill(1.55, 3.85, () => { for (let k = 0; k < 12; k++) f.hoop(candle, [0, 1.66 + k * .19, 0], .2, .09, { round: 14 }); f.glow([0, 1.9, 0], .9, candle, 0, 1 / 7).glow([0, 2.5, 0], .95, candle, 0, 3 / 7).glow([0, 3.1, 0], 1, candle, 0, 5 / 7).glow([0, 3.7, 0], 1.05, candle, 0, .96) })
  ringed(6, a => f.bent(gilt, [about(a, .5, 1.5), about(a, .56, 2.6), about(a, .44, 3.8)], .028, { round: 5 })); for (const y of [2.1, 2.9]) f.hoop(gilt, [0, y, 0], .555, .025, { round: 18 })
  f.turned(brass, [0, 3.78, 0], [[.3, 0], [.5, .06], [.48, .14], [.24, .18]], { round: 14 })
  ringed(6, (a, k) => f.at(about(a, .42, 3.92), [a, 0, 0], () => { f.bent(k % 2 ? gilt : ivory, [[0, 0, 0], [.3, .2, 0], [.52, .56, 0], [.5, .92, 0]], [.1, .17, .15, .02], { round: 6, flat: .3, up: [0, 0, 1] }) }), .3)
  f.lamp('won', () => f.joint('flame', [0, 3.95, 0], () => f.turned(candle, [0, 3.95, 0], [[.05, 0], [.24, .2], [.26, .4], [.12, .8], [0, 1.1]], { round: 10 })).glow([0, 4.4, 0], 2.7, candle, 4.4)).lamp('lit', () => f.ball(warm, [0, 4.0, 0], [.12, .12, .12], { round: 9 }).glow([0, 4.1, 0], .9, warm, 2.4))
}
/** Three stages, each a third of the progress: the hand of the dial turns, the wires begin to glow, the five lamps come on. */
function bench(f: Smith) {
  f.block(concrete, [0, .06, 0], [4.7, .16, 4.1], { edge: .3 }).block(quilt, [.2, .15, -.1], [3.1, .03, 2.7], { edge: 0 }).block(side, [.2, .155, -1.36], [3.1, .035, .14], { edge: 0 }).block(side, [.2, .155, 1.16], [3.1, .035, .14], { edge: 0 })
  // The device: a ring with five sockets, tipped back so that one can work on it.
  const tip = .72, hub: Vec = [-.55, 1.62, 0]
  f.both(() => f.bent(iron, [[-1.5, .14, 1.2], [-.95, .9, 1.12], [-.55, 1.62, 1.18]], [.1, .1, .08], { round: 6 }).bent(iron, [[.35, .14, 1.1], [-.1, .85, 1.1], [-.55, 1.62, 1.18]], [.09, .09, .08], { round: 6 }).rod(brass, [-.55, 1.62, 1.08], .15, .15, .24, { round: 10, turn: flat })).bent(iron, [[-1.45, .3, -1.18], [-1.45, .3, 1.18]], .06, { round: 5 })
  f.at(hub, [0, -tip, 0], () => {
    f.hoop(black, [0, 0, 0], 1.12, .17, { round: 28, tall: .8 }).hoop(brass, [0, .13, 0], 1.12, .05, { round: 28 }).hoop(brass, [0, .06, 0], .62, .05, { round: 20 }).turned(dark, [0, -.08, 0], [[.6, 0], [.6, .12], [0, .12]], { round: 20 })
    ringed(5, (a, k) => {
      f.turned(iron, about(a, 1.12, .08), [[.27, 0], [.26, .16], [.18, .2]], { round: 12 }).bent(rubber, [about(a, .66, .08), about(a + .1, .82, .24), about(a, .95, .14)], .05, { round: 5 })
      f.nth(5 + k, 15, () => f.bent(cool, [about(a - .24, .64, .1), about(a - .2, .84, .22), about(a - .1, .98, .16)], .045, { round: 5 }))
      f.nth(10 + k, 15, () => f.turned(candle, about(a, 1.12, .24), [[.17, 0], [.2, .12], [.12, .28], [0, .32]], { round: 12 }))
    }, Math.PI)
    ringed(12, (a, k) => k % 12 < 10 && f.nth(k / 2, 15, () => f.block(amber, about(a, .47, .06), [.12, .03, .05], { edge: 0, turn: [a, 0, 0] })), Math.PI * .67)
  })
  // Where those lamps are once the ring is tipped back.
  ringed(5, (a, k) => { const [x, , z] = about(a, 1.12), up = .42; f.nth(10 + k, 15, () => f.glow([hub[0] + x * Math.cos(tip) + up * Math.sin(tip), hub[1] - x * Math.sin(tip) + up * Math.cos(tip), z], .85, candle, k ? 0 : 3)) }, Math.PI)
  f.joint('needle', hub, () => f.at(hub, [0, -tip, 0], () => { f.block(cream, [.18, .1, 0], [.42, .035, .06], { edge: .2 }).rod(brass, [0, .04, 0], .09, .07, .1, { round: 10 }) }))
  // The table with the tools, the manual that ends one page too early, and a lamp to see by.
  f.block(plank, [1.42, .92, 0], [.86, .1, 3.1], { edge: .15 }); for (const [x, z] of [[1.1, 1.36], [1.72, 1.36], [1.1, -1.36], [1.72, -1.36]]) f.block(board, [x, .5, z], [.12, .8, .12], { edge: .1 })
  f.block(board, [1.42, .4, 0], [.7, .06, 2.8], { edge: .1 }).block(leather, [1.4, 1.0, .35], [.5, .06, .74], { edge: .2, turn: [.1, 0, 0] }).block(ivory, [1.4, 1.045, .35], [.44, .03, .66], { edge: .1, turn: [.1, 0, 0] }).block(slate, [1.36, 1.065, .2], [.26, .01, .04], { edge: 0, turn: [.1, 0, 0] }).block(slate, [1.42, 1.065, .52], [.3, .01, .04], { edge: 0, turn: [.1, 0, 0] })
  crate(f, [1.45, .97, -.98], [.44, .24, .6], .06, teal); for (let k = 0; k < 4; k++) f.pipe(k % 2 ? steel : brass, [1.14, 1.0, -.5 + k * .13], .022, .03, .34 + (k % 3) * .07, 5)
  f.bent(iron, [[1.75, .96, 1.25], [1.86, 1.6, 1.25], [1.5, 2.15, 1.1], [1.05, 2.1, .9]], .035, { round: 6 }).turned(side, [1.0, 1.9, .88], [[.26, 0], [.2, .16], [.07, .26], [0, .27]], { round: 12, turn: [0, .25, 0] }).lamp('always', () => f.ball(warm, [.98, 1.88, .88], [.14, .08, .14], { round: 9 }).glow([.98, 1.84, .88], 1, warm, 2.2))
  f.turned(rust, [2.15, .14, .5], [[.2, 0], [.22, .46], [.26, .5], [0, .5]], { round: 10 }).rod(cream, [1.6, .97, 1.1], .055, .07, .13, { round: 8 })
  f.block(slate, [-1.85, .8, -1.3], [.5, 1.3, .8], { edge: .1 }); for (let k = 0; k < 3; k++) f.nth(5 + k * 2, 15, () => f.block(cool, [-1.585, 1.2 - k * .3, -1.3], [.04, .1, .5], { edge: .2 })).bent(rubber, [[-1.75, .5 + k * .24, -.95], [-1.5, .3, -.6 + k * .12], [-1.05, .55 + k * .2, -.3 + k * .3]], .035, { round: 5 })
}
function gate(f: Smith) {
  // The ring lies back on its cradle: upright, nobody could see its lamps from above.
  const tip = .7, hub: Vec = [-.3, 3.7, 0], R = 3.9
  f.block(basalt, [0, .16, 0], [6.4, .36, 7.6], { edge: .25 }).block(concrete, [.35, .38, 0], [5.2, .16, 5.6], { edge: .2 }); for (let k = 0; k < 4; k++) f.block(k % 2 ? pale : concrete, [3.3 - k * .42, .1 + k * .1, 0], [.5, .2, 3.2 - k * .1], { edge: .12 }); overgrown(f, 4.35, 80, 12)
  f.at(hub, [0, tip, 0], () => {
    // It stands on its edge ahead and leans back: its face looks ahead and up.
    f.hoop(iron, [0, 0, 0], R, .34, { round: 48, tall: 1.05, turn: [0, Math.PI / 2, 0] }).hoop(gilt, [.3, 0, 0], R - .24, .06, { round: 48, turn: [0, Math.PI / 2, 0] }).hoop(gilt, [.3, 0, 0], R + .24, .06, { round: 48, turn: [0, Math.PI / 2, 0] }).hoop(dark, [-.05, 0, 0], R - .42, .1, { round: 48, turn: [0, Math.PI / 2, 0] })
    for (let k = 0; k < 12; k++) {
      const a = Math.PI / 2 - (k + .5) / 12 * TAU, y = Math.sin(a), z = Math.cos(a)
      f.at([0, y * R, z * R], [0, 0, Math.PI / 2 - a], () => { f.block(k % 3 ? steel : side, [0, 0, 0], [.86, .8, .92], { edge: .16 }).block(black, [.42, 0, 0], [.12, .5, .66], { edge: .2 }).nth(k, 12, () => f.block(candle, [.5, 0, 0], [.1, .34, .5], { edge: .3 })).block(gilt, [-.1, .43, 0], [.5, .1, .5], { edge: .3 }) })
      f.at([0, Math.sin(a - TAU / 24) * R, Math.cos(a - TAU / 24) * R], [0, 0, Math.PI / 2 - a + TAU / 24], () => { f.block(dark, [.3, 0, 0], [.12, .2, .7], { edge: .2 }) })
    }
  })
  for (let k = 0; k < 12; k++) { const a = Math.PI / 2 - (k + .5) / 12 * TAU, y = Math.sin(a) * R, z = Math.cos(a) * R; f.nth(k, 12, () => f.glow([hub[0] + .62 * Math.cos(tip) - y * Math.sin(tip), hub[1] + .62 * Math.sin(tip) + y * Math.cos(tip), z], 1.15, candle, k === 5 || k === 6 ? 3 : 0)) }
  // Two arms hold it, with a counterweight each.
  f.both(() => { f.bent(slate, [[1.6, .3, 4.0], [.6, 1.6, 4.3], [-.3, 3.7, 4.35]], [.42, .36, .3], { round: 8 }).bent(slate, [[-2.6, .3, 4.0], [-1.6, 1.6, 4.3], [-.3, 3.7, 4.35]], [.42, .36, .3], { round: 8 }).rod(brass, [-.3, 3.7, 4.1], .42, .42, .62, { round: 14, turn: flat }).block(side, [-.55, .75, 4.05], [1.7, .5, .66], { edge: .2 }); lantern(f, 2.9, 2.7, 1.9, 'always', { size: 1.2 }) })
  f.bent(rubber, [[-2.4, .4, -1.6], [-2.2, 1.1, -1.2], [-2.0, 1.9, -.8]], .12, { round: 6 }).bent(rubber, [[-2.6, .4, 1.4], [-2.5, .9, 1.1], [-2.2, 1.7, .7]], .12, { round: 6 })
}
/** One for each people: a gate, an egg, a sun, a gear, a peak. */
function seal(f: Smith, form: number) {
  const metal = [steel, bone, gilt, iron, basalt][form - 1], light = [cool, honey, candle, amber, paint(0x8a6a86, LAMP)][form - 1]
  f.turned(basalt, [0, 0, 0], [[1.3, 0], [1.24, .2], [.96, .3], [.82, .34]], { round: 14 }).turned(metal, [0, .3, 0], [[.7, 0], [.46, .22], [.4, .66], [.56, .86], [.74, .94], [.74, 1.04], [.56, 1.04], [.5, .98], [0, .98]], { round: 14 }).hoop(side, [0, .34, 0], .92, .07, { round: 20 })
  ringed(5, (a, k) => f.lamp(k === form - 1 ? 'always' : 'won', () => f.ball(light, about(a, 1.06, .32), [.09, .08, .09], { round: 8 })), -Math.PI / 2)
  f.lamp('lit', () => f.hoop(light, [0, 1.3, 0], .5, .04, { round: 18 }).glow([0, 1.45, 0], 1.3, light, 2.6))
  // The stamp itself floats up out of its bowl once it is asked for.
  f.joint('hover', [0, 1.95, 0], () => f.at([0, 1.95, 0], [0, .5, 0], () => {
    f.pipe(metal, [-.09, 0, 0], .74, .78, .1, 24).pipe(metal, [.01, 0, 0], .78, .72, .08, 24).hoop(side, [0, 0, 0], .79, .055, { round: 28, turn: [0, Math.PI / 2, 0] })
    for (const s of [1, -1]) f.at([0, 0, 0], [s > 0 ? 0 : Math.PI, 0, 0], () => f.lamp('always', () => {
      if (form === 1) f.hoop(light, [.1, .02, 0], .4, .05, { round: 20, turn: [0, Math.PI / 2, 0], from: .08, to: .92 }).block(light, [.1, -.3, 0], [.05, .3, .34], { edge: .2 })
      else if (form === 2) f.ball(light, [.08, 0, 0], [.07, .42, .31], { round: 16 }).block(gristle, [.15, .08, 0], [.03, .05, .3], { edge: 0, turn: [0, 0, .5] }).block(gristle, [.15, -.05, .06], [.03, .05, .24], { edge: 0, turn: [0, 0, -.6] })
      else if (form === 3) { f.pipe(light, [.08, 0, 0], .2, .2, .05, 16); ringed(8, a => f.block(light, [.1, Math.sin(a) * .38, Math.cos(a) * .38], [.05, .2, .075], { edge: .2, turn: [0, 0, Math.PI / 2 - a] })) }
      else if (form === 4) { f.hoop(light, [.1, 0, 0], .28, .075, { round: 18, turn: [0, Math.PI / 2, 0] }); ringed(8, a => f.block(light, [.1, Math.sin(a) * .42, Math.cos(a) * .42], [.06, .15, .13], { edge: .1, turn: [0, 0, Math.PI / 2 - a] })) }
      else f.plate(light, [.1, -.04, 0], [[-.5, -.28], [.5, -.28], [.24, .1], [.13, 0], [-.1, .4], [-.3, .02]], .05, { edge: .2, turn: [Math.PI / 2, 0, 0] }).block(light, [.1, -.44, 0], [.05, .05, .7], { edge: .2 })
    }))
  }))
}

const MAKERS: Record<ThingId, (f: Smith, form: number) => void> = { siding, station, relay, nest, echo, buoy, pier, refuge, machine, lighthouse, quarry, shoulder, landing, post, gunpit, bed, marker, wick, bench, gate, seal }
/** Things that come in several kinds, by their number from 1 on. Echo towers: circle, triangle, square. Harbour lights the same. Landing places: moss for a child, ground
 * that bursts open from below, flares for whoever comes from above, a ring for whoever steps out of the light. Seals: human, swarm, radiant, dark, meteor. */
export const FORMS: Partial<Record<ThingId, number>> = { echo: 3, marker: 3, landing: 4, seal: 5, gunpit: 2 }

// ---- finished -------------------------------------------------------------------------------------------------------
/** Some of them are easier to find if they are a little larger than they were forged. */
const LARGER: Partial<Record<ThingId, number>> = { buoy: 1.4, wick: 1.22, marker: 1.16 }
export interface Figure extends Shape { /** Forged here: another shader draws it. */ forged: true; glows: readonly Glow[]; muzzles: readonly Vec[] }
const PREFIX = 'thing-'
export const modelOfThing = (id: string) => PREFIX + id
const thingOf = (name: string) => { const id = name.startsWith(PREFIX) ? name.slice(PREFIX.length) as ThingId : null; return id && id in MAKERS ? id : null }
export const isThing = (name: string) => !!thingOf(name)

interface Chunk { id: number; min: number[]; max: number[]; size: number }
/** As in the shader: only pieces smaller than this come off, and none that lies on the ground. */
const LOOSE = 2.6, firm = ({ min, max, size }: Chunk) => size >= LOOSE || min[1] + max[1] <= 1
/** Nothing hangs in the air after what carried it has come off: whatever carries something large holds, and whatever stands on a small piece goes down together with it. */
function steady(all: readonly Chunk[]) {
  const near = all.map(a => all.filter(b => b !== a && [0, 1, 2].every(q => a.min[q] - .1 < b.max[q] && a.max[q] + .1 > b.min[q]))), low = all.map(c => c.min[1] < .35), at = new Map(all.map((c, k) => [c, k]))
  for (let round = 0; round < all.length; round++) {
    // The way from the ground to everywhere that leads over the fewest loose pieces.
    const far = all.map((c, k) => low[k] ? Number(!firm(c)) : Infinity), from = all.map((): Chunk | null => null), open = all.filter((_, k) => low[k])
    for (let k = 0; k < open.length; k++) for (const c of near[at.get(open[k])!]) { const way = far[at.get(open[k])!] + Number(!firm(c)); if (way < far[at.get(c)!]) { far[at.get(c)!] = way; from[at.get(c)!] = open[k]; open.push(c) } }
    const loose = all.find((c, k) => c.size >= LOOSE && far[k] > 0 && far[k] < Infinity); if (!loose) break
    for (let c: Chunk | null = loose; c; c = from[at.get(c)!]) c.size = Math.max(c.size, LOOSE + .1)
  }
  const held = new Set(all.filter((c, k) => firm(c) || low[k])), open = [...held]
  for (let k = 0; k < open.length; k++) for (const c of near[at.get(open[k])!]) if (!held.has(c)) { held.add(c); open.push(c); if (!firm(open[k])) c.id = open[k].id }
  // What floats by itself stays together.
  for (const first of all) if (!held.has(first)) { const group = [first]; held.add(first); for (let k = 0; k < group.length; k++) for (const c of near[at.get(group[k])!]) if (!held.has(c)) { held.add(c); group.push(c); c.id = first.id } }
}
/** Corners that share a spot belong together, and faces that share a corner are one chunk: whatever is hit badly enough loses them one by one. */
function chunksOf(p: readonly number[], index: Uint32Array) {
  const many = p.length / 3, parent = Array.from({ length: many }, (_, k) => k), root = (k: number): number => { while (parent[k] !== k) k = parent[k] = parent[parent[k]]; return k }, spots = new Map<string, number>()
  for (let k = 0; k < many; k++) { const at = `${p[k * 3].toFixed(3)},${p[k * 3 + 1].toFixed(3)},${p[k * 3 + 2].toFixed(3)}`, first = spots.get(at); if (first === undefined) spots.set(at, k); else parent[root(k)] = root(first) }
  for (let k = 0; k < index.length; k += 3) { parent[root(index[k + 1])] = root(index[k]); parent[root(index[k + 2])] = root(index[k]) }
  const boxes = new Map<number, Chunk>()
  for (let k = 0; k < many; k++) { const r = root(k); let box = boxes.get(r); if (!box) boxes.set(r, box = { id: boxes.size % 255, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], size: 0 }); for (let q = 0; q < 3; q++) { box.min[q] = Math.min(box.min[q], p[k * 3 + q]); box.max[q] = Math.max(box.max[q], p[k * 3 + q]) } }
  for (const box of boxes.values()) box.size = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2])
  steady([...boxes.values()])
  return (k: number) => boxes.get(root(k))!
}
/** Turns whatever has been forged into something that can be drawn, `by` times as large. */
export function cast(f: Smith, by = 1): Figure {
  if (by !== 1) { for (let k = 0; k < f.p.length; k++) f.p[k] *= by; for (const part of f.parts) { part.pivot = part.pivot.map(v => v * by) as unknown as Vec; part.low *= by; part.high *= by }; for (const glow of f.glows) { glow.at = glow.at.map(v => v * by) as unknown as Vec; glow.r *= by; glow.pool *= by } }
  const { position, normal, color, meta, index } = f.finish((_, x, y, z) => [x, y, z]), many = position.length / 3, chunkOf = chunksOf(f.p, index), skin = new Uint8Array(many * 4), pivot = new Float32Array(many * 3), chunk = new Float32Array(many * 4)
  let tall = 0, wide = 0
  for (let k = 0; k < many; k++) {
    const { move, pivot: at, rule, t, many: of, low, high } = f.parts[meta[k * 4]], kind = meta[k * 4 + 1], box = chunkOf(k), y = position[k * 3 + 1]
    // A lamp has no need for its gloss, but it has to know how many there are of it.
    skin[k * 4] = rule === RULES.count ? of : meta[k * 4 + 2]; skin[k * 4 + 1] = kind + rule * 16; skin[k * 4 + 2] = move; skin[k * 4 + 3] = box.id
    normal[k * 4 + 3] = Math.round(127 * (rule === RULES.fill ? Math.max(0, Math.min(1, (y - low) / (high - low))) : t))
    for (let q = 0; q < 3; q++) { pivot[k * 3 + q] = at[q]; chunk[k * 4 + q] = (box.min[q] + box.max[q]) / 2 }
    chunk[k * 4 + 3] = box.size; tall = Math.max(tall, y); wide = Math.max(wide, Math.abs(position[k * 3]), Math.abs(position[k * 3 + 2]))
  }
  return { position, normal, color, skin, pivot, chunk, index, tall, wide, forged: true, glows: f.glows, muzzles: f.muzzles }
}
const known = new Map<string, Figure>()
export function figureOf(id: ThingId, form = 1): Figure {
  form = Math.max(1, Math.min(FORMS[id] ?? 1, Math.round(form)))
  const key = id + form, before = known.get(key)
  if (before) return before
  const f = new Smith(); MAKERS[id](f, form)
  const made = cast(f, LARGER[id]); known.set(key, made)
  return made
}
/** What the kit asks for when somebody wants a model that begins with `thing-`; its level is the kind of the thing. */
export const FORGED = {
  has: isThing,
  shape: (name: string, level: number) => figureOf(thingOf(name)!, level),
}
export type Forged = typeof FORGED
export const sizeOf = (id: ThingId, r: number) => r / THINGS[id].r
