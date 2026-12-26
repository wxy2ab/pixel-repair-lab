// What the great bosses put on when half of their life is gone: a crown, something that spreads from the back, something on the shoulders
// and something that circles them, ten sets of it, one for each power. All parts hover a hand's breadth away from the body, so that they
// suit an ogre as well as a wolf, and each is a thing of its own, so that wings can beat, wheels can turn and pincers can close.
import type { BossAspect } from '../../../hero-towers/bossDuels'
import { type Model, thing } from '../../scene/cast'
import { bone, matt, plain, type Paint, type Point2, type Smith, type Vec, wood } from '../smith'
import { ABYSS, AMBER, BARK, BARK2, BED, BED2, BOLT, BOLTS, BRASS, CHAR, CHITIN, CHITIN2, CLEAR, COAL, crescent, DEEP, DUEL_ARMS, EDGE2, EDGE_, EYE, FOAM, GILT, GLAND, GLAND2, GOLD, GOLD2, GORE, HIDE, HOT, INDIGO, IRON, NIGHT, RAY, RIB, SEA, SHELL, SLATE_, sleek, splinter, sprig, STEEL, STING, THORN, VEIN } from './duelArms'
import { cog, cut, disc, flames, halo, starry } from './regalia'

export interface Mantle {
  /** Stands on the brow; its brim is a metre across. */
  crown: Model
  /** What spreads to the right and to the left; the root lies at the shoulder blades, a wing is about a metre and a half long. */
  wings?: readonly [Model, Model]
  /** A wheel behind the back that looks ahead, two metres across. */
  wheel?: Model
  /** On the right and on the left shoulder, half a metre across. */
  pads: readonly [Model, Model]
  /** Circles him; this many of them. */
  moon: Model; moons: number
  /** Weapons that hover beside him, two metres long, their points up. */
  blades?: Model
  /** The jaws at the end of his pincers, or an eye over his head. */
  more?: Model
}
const PI = Math.PI, TAU = PI * 2, { cos, sin } = Math, loose = { coarse: 1 as const }
const pair = (name: string, make: (f: Smith, s: 1 | -1) => void): readonly [Model, Model] => [thing(name + ' r', f => make(f, 1), loose), thing(name + ' l', f => make(f, -1), loose)]
/** Something cut out of a sheet that spreads to one side: right and up, seen from behind. */
const flap = (f: Smith, look: Paint, s: number, rim: readonly Point2[], thick: number, spot: Vec = [0, 0, 0], yaw = 0) => { const line = rim.map(([x, y]): Point2 => [x * s, y]); f.plate(look, spot, s > 0 ? line : line.reverse(), thick, { sharp: true, turn: [PI / 2 + yaw * s, 0, 0] }) }
const ring = (many: number, r: number, work: (a: number, k: number, at: Vec) => void, from = 0) => { for (let k = 0; k < many; k++) { const a = from + k / many * TAU; work(a, k, [cos(a) * r, 0, sin(a) * r]) } }
/** Along a bent line, from 0 to 1. */
const along = (path: readonly Vec[], t: number): Vec => { const u = Math.min(path.length - 1.001, t * (path.length - 1)), k = Math.floor(u), v = u - k, a = path[k], b = path[k + 1]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v] }

// ---- stone: a broken ring of standing stones ------------------------------------------------------------------------------
const stone: Mantle = {
  crown: thing('stone crown', f => { ring(7, .44, (a, k, at) => f.gem(k % 2 ? BED2 : BED, at, .15, k % 2 ? .46 : .74, { sides: 5, tip: .3, foot: .1, turn: [a, -.2, 0] })); halo(f, VEIN, [0, .1, 0], .4, .05, { round: 14 }) }, loose),
  wings: pair('stone slabs', (f, s) => { for (const [k, [y, z, h, w, l]] of ([[.34, .3, 1.1, .34, .16], [.42, .72, .92, .3, .42], [.34, 1.1, .66, .25, .74]] as const).entries()) f.at([-.06 * k, y, z * s], [0, 0, l * s], () => { f.block(k % 2 ? BED2 : BED, [0, 0, 0], [.2, h, w], { edge: .16, taper: [.8, .72] }); f.block(VEIN, [.1, h * .08, 0], [.025, h * .42, .035], { turn: [0, 0, .5] }); f.middle(() => { f.block(VEIN, [.1, h * .2, -.02], [.025, h * .3, .03], { turn: [0, 0, -.7] }); f.gem(BED2, [0, -h * .5, 0], w * .4, -.24, { sides: 5, tip: .6, foot: 0 }) }) }) }),
  pads: pair('stone shoulder', (f, s) => { f.rock(BED, [0, .04, 0], [.27, .19, .25], 12 + s, { rough: .16 }); f.gem(BED2, [0, .08, .06 * s], .12, .42, { sides: 5, tip: .4, foot: 0, turn: [0, 0, .35 * s] }); f.gem(AMBER, [.05, .06, .13 * s], .1, .26, { sides: 5, tip: .5, foot: 0, turn: [0, 0, .7 * s] }) }),
  moon: DUEL_ARMS.stone.lump, moons: 4,
}

// ---- frost: a crown as tall as the head, a fan of ice behind it ------------------------------------------------------------------
const frost: Mantle = {
  crown: thing('ice crown', f => { ring(8, .42, (a, k, at) => f.gem(k % 2 ? DEEP : CLEAR, at, k % 2 ? .085 : .12, k % 2 ? .56 : k ? .96 : 1.24, { sides: 5, tip: .55, foot: .08, turn: [a, -.16, 0] })); halo(f, CLEAR, [0, .08, 0], .43, .07, { round: 16 }) }, loose),
  wings: pair('ice fan', (f, s) => { for (const [k, [a, l]] of ([[.12, 1.12], [.46, 1.42], [.8, 1.36], [1.14, 1.14], [1.5, .84]] as const).entries()) f.at([-.04 * k, 0, 0], [0, 0, a * s], () => { f.gem(k % 2 ? DEEP : CLEAR, [0, .1, 0], .1, l, { sides: 5, tip: .6, foot: .22, wide: 1.25 }); f.middle(() => { for (const q of [-1, 1]) f.gem(CLEAR, [0, l * .5, q * .04], .04, .34, { sides: 4, tip: .7, foot: .1, turn: [0, 0, q * .7] }) }) }) }),
  pads: pair('ice shoulder', (f, s) => { for (const [k, [a, b, l]] of ([[.2, 0, .5], [.75, .3, .44], [.55, -.45, .36], [1.2, 0, .3]] as const).entries()) f.gem(k % 2 ? DEEP : CLEAR, [b * .2, 0, .04 * s], .09, l, { sides: 5, tip: .6, foot: 0, turn: [0, -b, a * s] }); f.ball(matt(0xeaf5fb), [0, .02, 0], [.2, .09, .19], { round: 8 }) }),
  moon: DUEL_ARMS.frost.lump, moons: 4,
}

// ---- tide: coral and pearls, water that stands up behind him, a trident that hovers ----------------------------------------------------
const CORAL = plain(0x9c5644, 0xc98a6c), PEARL = sleek(plain(0xe9e2d2))
const tide: Mantle = {
  crown: thing('coral crown', f => { halo(f, BRASS, [0, .05, 0], .42, .06, { round: 16 }); ring(6, .42, (a, k, at) => { const l = k ? .5 + .12 * (k % 2) : .8; f.at(at, [a, 0, 0], () => { f.horn(CORAL, [[0, 0, 0], [.03, l * .5, .03], [.12, l, -.02]], .06, { round: 5 }); for (const q of [-1, 1]) f.horn(CORAL, [[.02, l * .36, 0], [.05, l * .58, q * .1], [.1, l * .82, q * .12]], .04, { round: 4 }) }) }); f.middle(() => ring(6, .47, (a, k, at) => f.ball(PEARL, [at[0], .06, at[2]], [.055, .055, .055], { round: 7 }), PI / 6)) }, loose),
  wings: pair('standing wave', (f, s) => {
    for (const [k, [z, h, w]] of ([[.04, 1.3, .3], [.46, 1.06, .27], [.86, .74, .22]] as const).entries()) {
      const p: Vec[] = [[0, -.12, z * .35 * s], [-.2, h * .3, (z * .8 + .08) * s], [-.2, h * .72, (z + .2) * s], [.0, h * 1, (z + .36) * s], [.24, h * .98, (z + .44) * s], [.32, h * .8, (z + .45) * s]]
      f.horn(k % 2 ? ABYSS : SEA, p, w, { round: 9, flat: .52 }); f.ball(FOAM, [.2, h * 1.02, (z + .42) * s], [.13, .08, .13], { round: 7 }); f.ball(FOAM, [.33, h * .84, (z + .45) * s], [.08, .09, .08], { round: 6 }); f.middle(() => { f.ball(FOAM, [.02, h * 1.05, (z + .32) * s], [.12, .06, .12], { round: 6 }); f.ball(FOAM, [-.12, h * .92, (z + .24) * s], [.08, .05, .09], { round: 5 }); f.ball(SEA, [.42, h * .62, (z + .5) * s], [.035, .06, .035], { round: 5 }); f.ball(FOAM, [.05, -.02 + k * .1, (z * .5 + .1) * s], [.1, .06, .12], { round: 5 }) })
    }
  }),
  pads: pair('shell shoulder', (f, s) => { for (let k = 0; k < 7; k++) { const a = -1.15 + k * .38; f.blade(k % 2 ? SHELL : plain(0xc9b79a, 0x9f8468), [0, 0, 0], [sin(a) * .34, .13 + .06 * cos(a), s * (.1 + cos(a) * .32)], .075, .6) } f.ball(PEARL, [0, .1, .06 * s], [.075, .075, .075], { round: 8 }) }),
  moon: DUEL_ARMS.tide.lump, moons: 3, blades: DUEL_ARMS.tide.dart,
}

// ---- flame: horns that burn, wings of embers ------------------------------------------------------------------------------------------------
const WING: readonly Vec[] = [[0, 0, 0], [-.12, .5, .34], [-.2, .92, .86], [-.14, .92, 1.42]]
const flame: Mantle = {
  crown: thing('burning horns', f => { for (const s of [-1, 1]) { const p: Vec[] = [[.02, -.02, s * .34], [.1, .22, s * .62], [.04, .56, s * .7], [-.12, .92, s * .52]]; f.horn(CHAR, p, .15, { round: 7 }); f.horn(HOT, [[.06, .4, s * .69], [.02, .62, s * .69], [-.13, 1, s * .48]], .1, { round: 5 }) } halo(f, IRON, [0, .02, 0], .38, .06, { round: 14 }); flames(f, HOT, [-.05, .1, 0], .5, 6, .12) }, loose),
  wings: pair('ember wing', (f, s) => {
    const path = WING.map(([x, y, z]): Vec => [x, y, z * s]); f.horn(CHAR, path, .1, { round: 6 }); f.horn(CHAR, [path[1], [-.16, .2, .62 * s], [-.2, -.2, .86 * s]], .06, { round: 5 }); const n = 11
    for (let k = 0; k < n; k++) { const t = .12 + .88 * k / (n - 1), [x, y, z] = along(path, t), a = 1.42 - t * 1.28, l = .52 + .62 * sin(Math.min(1, t * 1.1) * PI * .62); f.blade(k % 3 === 0 ? COAL : HOT, [x, y + .02, z], [x - .12 - .1 * t, y - sin(a) * l, z + s * cos(a) * l], .105, .35); f.middle(() => f.blade(COAL, [x - .02, y, z], [x - .16, y - sin(a + .1) * l * .62, z + s * cos(a + .1) * l * .62], .09, .3)) }
  }),
  pads: pair('forge shoulder', (f, s) => { f.at([0, .02, 0], [0, 0, .5 * s], () => { f.plate(IRON, [0, 0, 0], [[-.26, -.02], [.26, -.02], [.18, .14], [0, .2], [-.18, .14]], .4, { edge: .3 }); f.block(HOT, [0, .02, 0], [.42, .05, .44], { edge: .2 }) }); for (const x of [-.12, .06]) f.horn(CHAR, [[x, .1, .05 * s], [x - .03, .28, .16 * s], [x - .02, .44, .14 * s]], .06, { round: 5 }) }),
  moon: DUEL_ARMS.flame.lump, moons: 4,
}

// ---- storm: the drums of the thunder in a ring behind him, lances at his sides ---------------------------------------------------------------------
const storm: Mantle = {
  crown: thing('bolt crown', f => { f.hoop(SLATE_, [0, .05, 0], .42, .055, { round: 16, tall: 1.3 }); for (const [k, a] of [0, .75, -.75, 1.6, -1.6].entries()) f.at([cos(a) * .42, .04, sin(a) * .42], [a + PI / 2, 0, 0], () => { const l = [1, .74, .74, .5, .5][k]; f.plate(k % 2 ? INDIGO : BOLTS, [0, 0, 0], BOLT.map(([x, y]): Point2 => [x * .8 * l, y * l]), .07, { sharp: true }) }) }, loose),
  wheel: thing('thunder drums', f => {
    f.at([0, 0, 0], [0, PI / 2, 0], () => f.hoop(GILT, [0, 0, 0], .98, .034, { round: 28, from: .64, to: 1.36 })); const red = wood(0x5c342c, 0x6e4436)
    for (let k = 0; k < 8; k++) { const a = -.82 + k * (PI + 1.64) / 7, y = sin(a) * .98, z = cos(a) * .98; f.turned(red, [0, y, z], [[.15, -.1], [.2, 0], [.15, .1]], { round: 12, turn: [0, PI / 2, 0] }); for (const q of f.far ? [1] : [1, -1]) f.turned(HIDE, [.1 * q, y, z], [[0, .012], [.14, .012], [.15, 0]], { round: 12, turn: [0, -PI / 2 * q, 0] }); f.middle(() => { f.hoop(GILT, [.1, y, z], .152, .02, { round: 12, turn: [0, PI / 2, 0] }); cut(f, plain(0x39406c), [.112, y, z], starry(3, .1, .32), .01, { behind: 0 }) }) }
  }, loose),
  pads: pair('storm shoulder', (f, s) => { f.at([0, .04, 0], [0, 0, .55 * s], () => { f.turned(GILT, [0, 0, 0], [[0, .16], [.12, .14], [.25, .03], [.27, -.04]], { round: 12 }); f.ball(BOLTS, [0, .16, 0], [.07, .08, .07], { round: 8 }); f.middle(() => halo(f, SLATE_, [0, .02, 0], .27, .03, { round: 12 })) }) }),
  moon: DUEL_ARMS.storm.lump, moons: 0, blades: DUEL_ARMS.storm.dart,
}

// ---- grove: antlers in leaf, boughs that have grown out of the back ------------------------------------------------------------------------------------
const branch = (f: Smith, path: readonly Vec[], thick: number, look: Paint = BARK2) => { f.horn(look, path, thick, { round: 6 }) }
const grove: Mantle = {
  crown: thing('antlers', f => { halo(f, BARK, [0, .02, 0], .4, .07, { round: 12 }); for (const s of [-1, 1]) {
    const main: Vec[] = [[0, 0, s * .34], [-.1, .34, s * .74], [-.08, .78, s * 1], [.08, 1.2, s * .86]]; branch(f, main, .1); for (const [t, x, y, z] of [[.3, .22, .34, .12], [.52, -.2, .32, .26], [.7, .22, .32, .22], [.85, -.12, .3, .26]] as const) { const p = along(main, t); branch(f, [p, [p[0] + x * .6, p[1] + y * .5, p[2] + s * z * .7], [p[0] + x, p[1] + y, p[2] + s * z]], .055, BARK) }
    f.middle(() => { for (const [t, a] of [[.42, .5], [.62, 2.2], [.8, -.6], [.98, 1.4]] as const) sprig(f, along(main, t), [a * s, .5, 0], .26) })
  } }, loose),
  wings: pair('boughs', (f, s) => {
    const main: Vec[] = [[0, 0, 0], [-.16, .44, .24 * s], [-.2, .86, .68 * s], [-.1, 1.06, 1.26 * s]], low: Vec[] = [[0, -.02, 0], [-.2, .16, .42 * s], [-.22, .42, .9 * s], [-.12, .4, 1.34 * s]]; branch(f, main, .12); branch(f, low, .095, BARK)
    for (const [path, t, y, z] of [[main, .45, .4, .02], [main, .7, .42, .2], [low, .6, -.26, .24], [low, .85, .26, .2]] as const) { const p = along(path, t); branch(f, [p, [p[0] - .06, p[1] + y * .55, p[2] + s * z * .6], [p[0], p[1] + y, p[2] + s * z]], .05, BARK) }
    for (const [path, list] of [[main, [.35, .5, .62, .74, .86, .98]], [low, [.4, .58, .72, .86, .98]]] as const) for (const [k, t] of list.entries()) if (!f.far || k % 2) sprig(f, along(path, t), [k * 1.9 + (s > 0 ? 0 : 1), .45, 0], .36, f.far ? 2 : 3)
  }),
  pads: pair('bark shoulder', (f, s) => { for (const [k, a] of [.25, .6, .95].entries()) f.at([0, .06 - k * .05, 0], [0, 0, a * s], () => f.block(k % 2 ? BARK : BARK2, [0, .1, 0], [.4 - k * .04, .34, .08], { edge: .3, taper: [.7, 1] })); f.middle(() => { sprig(f, [0, .2, .04 * s], [1.2 * s, .5, 0], .26); f.horn(THORN, [[.05, .2, .1 * s], [.08, .34, .2 * s], [.05, .46, .22 * s]], .035, { round: 4 }) }) }),
  moon: DUEL_ARMS.grove.lump, moons: 0,
}

// ---- venom: two pincers that reach over the shoulders, a crest of spines ---------------------------------------------------------------------------------
export const PINCER: readonly Vec[] = [[0, 0, 0], [-.34, .4, .34], [-.26, .98, .66], [.2, 1.2, .66]]
const venom: Mantle = {
  crown: thing('chitin crest', f => { for (let k = 0; k < 6; k++) { const a = -.35 + k * .5, l = .5 + .3 * sin(k / 5 * PI); f.horn(k % 2 ? CHITIN2 : CHITIN, [[cos(a) * .3, sin(a) * .22, 0], [cos(a) * (.3 + l * .5), sin(a) * (.22 + l * .5) + .06, 0], [cos(a) * (.3 + l * .8) - .12, sin(a) * (.22 + l) + .1, 0]], .1, { round: 6 }) } for (const s of [-1, 1]) { f.horn(CHITIN, [[.1, .02, s * .34], [.3, .26, s * .56], [.34, .56, s * .5]], .085, { round: 6 }); f.horn(STING, [[.32, .42, s * .54], [.35, .58, s * .49], [.32, .7, s * .4]], .04, { round: 5 }); f.middle(() => { f.ball(GLAND, [.18, .08, s * .36], [.09, .08, .08], { round: 7 }); f.bent(CHITIN2, [[.2, .1, s * .16], [.5, .5, s * .3], [.62, .86, s * .6]], [.03, .02, .008], { round: 4 }) }) } }, loose),
  wings: pair('pincer arm', (f, s) => {
    const p = PINCER.map(([x, y, z]): Vec => [x, y, z * s]); for (let k = 0; k < 3; k++) { const a = p[k], b = p[k + 1], t = [.12, .11, .1][k], m: Vec = [(a[0] + b[0]) / 2 - (k < 2 ? .06 : 0), (a[1] + b[1]) / 2 + (k === 2 ? .06 : 0), (a[2] + b[2]) / 2]; f.bent(k % 2 ? CHITIN2 : CHITIN, [a, m, b], [t * .7, t * 1.15, t * .72], { round: 7 }); f.ball(k < 2 ? GLAND2 : CHITIN, [b[0], b[1], b[2]], [t, t, t], { round: 8 }) }
    f.middle(() => { for (let k = 1; k < 3; k++) f.horn(STING, [[p[k][0] - .06, p[k][1] + .04, p[k][2]], [p[k][0] - .2, p[k][1] + .14, p[k][2] + s * .08], [p[k][0] - .28, p[k][1] + .3, p[k][2] + s * .08]], .045, { round: 5 }) })
  }),
  pads: pair('sac shoulder', (f, s) => { f.ball(CHITIN, [-.03, .02, 0], [.26, .16, .24], { round: 10 }); f.middle(() => { for (const [x, y, z, r] of [[.1, .12, .08, .1], [-.08, .15, .1, .12], [.02, .1, .2, .08]]) f.ball(GLAND, [x, y, z * s], [r, r, r], { round: 8 }) }); f.horn(STING, [[-.1, .1, .1 * s], [-.12, .3, .22 * s], [-.06, .46, .24 * s]], .05, { round: 5 }) }),
  moon: DUEL_ARMS.venom.lump, moons: 0,
  more: thing('jaw of a pincer', f => { f.horn(CHITIN, [[-.04, 0, 0], [.2, .2, 0], [.52, .22, 0], [.8, .02, 0]], .13, { round: 7 }); f.horn(STING, [[.52, .18, 0], [.68, .13, 0], [.84, -.02, 0]], .055, { round: 5 }); f.middle(() => { for (const [x, y] of [[.22, .1], [.36, .12], [.5, .11]]) f.gem(STING, [x, y, 0], .035, -.1, { sides: 4, tip: .8, foot: 0 }) }) }, loose),
}

// ---- void: an eye that opens over his head, a halo that is broken ---------------------------------------------------------------------------------------------
const void_: Mantle = {
  crown: thing('shard crown', f => { ring(6, .46, (a, k, at) => splinter(f, [at[0], .06, at[2]], [a, -.18, 0], k ? .08 : .11, k % 2 ? .44 : k ? .66 : .94)) }, loose),
  wheel: thing('broken halo', f => { f.at([0, 0, 0], [0, PI / 2, 0], () => { for (const [k, [a, b]] of ([[.03, .3], [.36, .55], [.62, .97]] as const).entries()) { f.hoop(NIGHT, [0, (k - 1) * .05, 0], .96, .075, { round: 26, from: a, to: b, tall: .7 }); f.middle(() => f.hoop(EDGE_, [0, (k - 1) * .05, 0], .88, .024, { round: 26, from: a + .01, to: b - .01 })) } }); for (const a of [.33, .585, 0]) f.at([0, sin(-a * TAU) * .97, cos(a * TAU) * .97], [0, 0, a * 9], () => f.gem(EDGE_, [0, -.14, 0], .06, .28, { sides: 4, tip: .5, foot: .5 })); f.middle(() => { for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + .2; f.at([0, sin(a) * 1.1, cos(a) * 1.1], [0, 0, PI / 2 - a], () => f.gem(NIGHT, [0, -.03, 0], .045, .2, { sides: 4, tip: .7, foot: .1 })) } }) }, loose),
  pads: pair('shard shoulder', (f, s) => { for (const [k, [a, x, l]] of ([[.3, 0, .56], [.8, .1, .42], [.75, -.12, .4], [1.3, 0, .28]] as const).entries()) f.at([x, .04, 0], [0, -x, a * s], () => f.gem(k % 2 ? EDGE_ : NIGHT, [0, .06, 0], .085, l, { sides: 5, tip: .5, foot: .2 })) }),
  moon: DUEL_ARMS.void.spikes[0], moons: 5,
  more: thing('eye of the void', f => {
    f.ball(NIGHT, [-.03, 0, 0], [.14, .34, .6], { round: 16 }); f.ball(bone(0xb8a8d8, 0x8a78b4), [.03, 0, 0], [.11, .23, .42], { round: 14 }); f.ball(EDGE_, [.1, 0, 0], [.06, .19, .19], { round: 14 }); f.ball(EYE, [.13, 0, 0], [.045, .165, .05], { round: 10 })
    for (const q of [-1, 1]) f.horn(NIGHT, [[.05, 0, -.72], [.13, q * .27, -.34], [.16, q * .34, 0], [.13, q * .27, .34], [.05, 0, .72]], .06, { round: 6, flat: .8 }); f.middle(() => { for (let k = 0; k < 7; k++) for (const q of [-1, 1]) { const a = (k - 3) * .3; f.gem(NIGHT, [.06, q * .3 * cos(a * 1.2), a * .52], .032, q * (.3 - Math.abs(a) * .12), { sides: 4, tip: .8, foot: 0, turn: [0, 0, a * .9 * q] }) } })
  }, loose),
}

// ---- sun: a halo of rays that turns behind him, blades of dawn ---------------------------------------------------------------------------------------------------
const sun: Mantle = {
  crown: thing('ray crown', f => { f.hoop(GOLD, [0, .05, 0], .42, .05, { round: 18, tall: 1.4 }); for (let k = 0; k < 9; k++) { const a = (k - 4) * .5, l = k === 4 ? .92 : .66 - Math.abs(k - 4) * .06 - (k % 2) * .16; f.at([cos(a) * .42, .06, sin(a) * .42], [a + PI / 2, 0, 0], () => f.plate(k % 2 ? GOLD2 : GOLD, [0, 0, 0], [[-.07, 0], [.07, 0], [.045, l * .6], [0, l], [-.045, l * .6]], .05, { sharp: true })) } f.ball(RAY, [.47, .16, 0], [.06, .1, .08], { round: 8 }) }, loose),
  wheel: thing('sun halo', f => {
    f.at([0, 0, 0], [0, PI / 2, 0], () => { f.hoop(GOLD, [0, 0, 0], .68, .045, { round: 28 }); f.middle(() => { halo(f, RAY, [0, 0, 0], .58, .028, { round: 28 }); halo(f, GOLD2, [0, 0, 0], .48, .022, { round: 24 }) }) })
    for (let k = 0; k < 24; k++) { const long = k % 3 === 0; if (f.far > 1 && !long) continue; f.at([0, 0, 0], [0, 0, k / 24 * TAU], () => flap(f, long ? GOLD : k % 3 === 1 ? RAY : GOLD2, 1, long ? [[-.08, .74], [.08, .74], [.05, .98], [0, 1.26], [-.05, .98]] : [[-.045, .76], [.045, .76], [0, 1.02]], .045)) }
    f.middle(() => { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; f.ball(RAY, [.03, sin(a) * .68, cos(a) * .68], [.045, .05, .05], { round: 7 }) } })
  }, loose),
  pads: pair('sun shoulder', (f, s) => { f.at([0, .06, 0], [PI / 2 * s, .95, 0], () => { disc(f, GOLD, [0, 0, 0], cog(.27, 12, .22, true), .05); f.ball(RAY, [.02, 0, 0], [.07, .11, .11], { round: 9 }) }); f.middle(() => f.at([0, 0, 0], [PI / 2 * s, .5, 0], () => disc(f, GOLD2, [-.03, -.06, 0], cog(.3, 10, .12, true), .04))) }),
  moon: DUEL_ARMS.sun.lump, moons: 0, blades: DUEL_ARMS.sun.dart,
}

// ---- blood: torn wings, two scythes ----------------------------------------------------------------------------------------------------------------------------------
const VELLUM = plain(0x5e2420, 0x37161a), HAFT = wood(0x3a2622, 0x5a3c30)
const blood: Mantle = {
  crown: thing('crescent horns', f => { halo(f, STEEL, [0, .03, 0], .4, .06, { round: 14 }); for (const s of [-1, 1]) { f.horn(STEEL, [[.02, .02, s * .36], [.08, .3, s * .74], [.06, .72, s * .8], [.12, 1.08, s * .5]], .13, { round: 7 }); f.horn(EDGE2, [[.05, .62, s * .81], [.08, .86, s * .7], [.13, 1.14, s * .45]], .075, { round: 5 }) } ring(5, .4, (a, k, at) => f.gem(k % 2 ? EDGE2 : STEEL, at, .07, k ? .34 : .5, { sides: 4, tip: .7, foot: 0, turn: [a, -.2, 0] })); f.gem(GORE, [.42, .02, 0], .07, .2, { sides: 5, tip: .5, foot: .5 }) }, loose),
  wings: pair('torn wing', (f, s) => {
    flap(f, VELLUM, s, [[.02, -.22], [.16, -.62], [.3, -.36], [.46, -.84], [.6, -.34], [.74, -.7], [.84, -.16], [.84, .72], [.44, .62], [0, .1]], .025); flap(f, VELLUM, s, [[0, -.16], [.12, -.52], [.26, -.08], [.46, -.34], [.5, .1], [.78, .02], [.66, .42], [.36, .66], [0, .72]], .025, [0, 0, .83 * s], .28)
    f.horn(RIB, [[.02, 0, 0], [.02, .44, .34 * s], [0, .74, .82 * s], [-.02, .62, 1.24 * s], [-.1, .26, 1.6 * s]], .07, { round: 6 }); for (const [z, y] of [[.16, -.62], [.46, -.84], [.74, -.7]]) f.horn(RIB, [[.02, .72, .82 * s], [.03, (y + .7) * .4, (z * .7 + .24) * s], [.01, y, z * s]], .035, { round: 4 }); f.middle(() => { f.horn(EDGE2, [[0, .72, .82 * s], [.02, .95, .86 * s], [.1, 1.12, .78 * s]], .055, { round: 5 }); f.horn(RIB, [[0, .72, .84 * s], [-.06, .2, 1.1 * s], [-.12, -.34, 1.26 * s]], .032, { round: 4 }) })
  }),
  pads: pair('spiked shoulder', (f, s) => { f.at([0, .02, 0], [0, 0, .5 * s], () => { f.turned(STEEL, [0, 0, 0], [[0, .18], [.14, .15], [.26, .02], [.27, -.05]], { round: 10 }); for (const [x, l] of [[0, .4], [.14, .28], [-.14, .28]]) f.gem(x ? STEEL : EDGE2, [x, .12, 0], .055, l, { sides: 4, tip: .8, foot: 0, turn: [0, -x, 0] }) }) }),
  moon: DUEL_ARMS.blood.lump, moons: 0,
  blades: thing('war scythe', f => { f.pipe(HAFT, [-1, 0, 0], .035, .03, 1.86, 6); f.at([.84, 0, 0], [0, 0, 0], () => { f.plate(STEEL, [0, 0, 0], crescent(.62, .24, 1.25, -.5).map(([x, y]): Point2 => [x + .1, y - .5]), .05, { sharp: true }); f.plate(EDGE2, [0, 0, 0], crescent(.64, .1, 1.25, -.5).map(([x, y]): Point2 => [x + .1, y - .5]), .035, { sharp: true }) }); f.middle(() => { f.gem(GORE, [.8, 0, 0], .06, .16, { sides: 5, tip: .5, foot: .5, turn: [0, -PI / 2, 0] }); for (const x of [-.5, .1]) f.ball(STEEL, [x, 0, 0], [.07, .055, .055], { round: 6 }) }) }, loose),
}

export const MANTLES: Readonly<Record<BossAspect, Mantle>> = { stone, frost, tide, flame, storm, grove, venom, void: void_, sun, blood }
