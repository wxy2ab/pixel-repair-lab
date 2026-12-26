// The swarm: hard shells in rings and wing cases over soft bellies, too many legs, and glands that glow.
import type { Model } from './figure'
import { team } from './figure'
import { dyed, FLESH, type Forge, GEM, LAMP, paint, PLAIN, type Paint, type Point2, type Vec } from './forge'
import { BODY, CLAW, CLAW_TIP, crawler, type Crawler, FEELER, flyer, HULK, JAW, legBone, NOSE, PINION, PINION_TIP, SNOUT, STERN, TAIL, WING } from './moves'
import { AHEAD } from './parts'

const chitin = (low: number, high: number, gloss = .68) => paint(low, PLAIN, gloss, high, 'chitin')
const shell = chitin(0x37243f, 0x6a4a72), rust = chitin(0x54342b, 0x8d6147), under = chitin(0x2a2029, 0x3b2d38, .4), rim = dyed(chitin(0x241b26, 0x453642, .5)), belly = paint(0x8f6656, FLESH, .5, 0xa67a65), plate: Paint = { ...team(0xffffff, .7), of: 'chitin' }
const acid = paint(0xa4f03a, GEM, .9, undefined, 'skin'), blister = paint(0xe8ff9c, GEM, .9, undefined, 'skin'), eye = paint(0xd98f38, LAMP, .9, undefined, 'crystal'), jet = chitin(0x120d14, 0x1c1520, .95), bone = paint(0xcfc09a, PLAIN, .5, undefined, 'bone'), film = paint(0x9d93b0, PLAIN, .7, undefined, 'membrane')

/** Legs with a thick thigh, a knee that sticks out, a shin full of thorns and two claws to stand on. */
const legs = (f: Forge, build: Crawler, look: Paint, thick: number, spikes = 0) => build.legs.forEach(({ a, b }, k) => f.both(s => {
  f.on(legBone(k, s)).bent(look, [[0, .02, 0], [thick * .5, -a * .45, 0], [thick * .1, -a, 0]], [thick * .74, thick * 1.12, thick * .64], { round: 6, open: true }).fine(() => f.ball(under, [0, 0, 0], [thick * 1.05, thick * .9, thick * 1.05], { round: 6 }))
  f.on(legBone(k, s) + 1).ball(rim, [thick * .06, .01, 0], [thick * .88, thick, thick * .84], { round: 7 }).bent(look, [[0, 0, 0], [thick * .3, -b * .24, 0], [thick * .3, -b * .4, 0], [0, -b * .97, 0]], [thick * .46, thick * .64, thick * .54, thick * .14], { round: 6, open: true })
    .fine(() => { for (const z of [-1, 1]) f.rod(bone, [0, -b * .93, 0], thick * .2, 0, thick * .95, { turn: [z * .7, -2.2, 0], round: 4, open: true }); for (let i = 0; i < spikes; i++) f.rod(bone, [thick * .4, -b * (.2 + i * .2), 0], thick * .24, 0, thick * 1.25, { turn: [0, -1.1, 0], round: 4, open: true }) })
}))
/** Big dark eyes with a glint in them, and small ones beside. */
const eyes = (f: Forge, x: number, y: number, z: number, r: number) => f.both(() => f.ball(jet, [x, y, z], [r * 1.25, r * 1.4, r], { round: 9 }).ball(eye, [x + r * .62, y + r * .12, z + r * .42], [r * .66, r * .95, r * .62], { round: 10 }).fine(() => { f.ball(eye, [x + r * .3, y + r * 1.55, z - r * .3], [r * .32, r * .32, r * .32], { round: 7 }); f.ball(eye, [x + r * 1.05, y - r * 1.2, z - r * .1], [r * .26, r * .26, r * .26], { round: 7 }) }))
const feelers = (f: Forge, long: number, z = .06) => f.on(FEELER).fine(() => f.both(() => f.bent(under, [[0, 0, z], [long * .3, long * .46, z * 1.8], [long * .72, long * .6, z * 2.4], [long, long * .5, z * 2.8]], [.022, .016, .011, .004], { round: 4 })))
/** Jaws with teeth on their inner side. */
const jaws = (f: Forge, long: number, thick: number, hook = 1) => f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [long * .5, -.01, thick * hook * 1.3], [long, 0, -thick * hook * .7]], [thick, thick * .8, thick * .12], { round: 6 }).fine(() => { for (let k = 0; k < 2; k++) f.rod(bone, [long * (.45 + k * .22), 0, thick * (.5 - k * .5)], thick * .34, 0, thick * 1.1, { turn: [-1.9, -1.4, 0], round: 4, open: true }) }))
/** A body of rings that slide under each other: each has a lip where it ends towards the tail, every second one may have a colour of its own, and the last but one is a collar that takes a commemorative paint. From afar there are half as many, and the last one keeps the colour. */
const rings = (f: Forge, look: Paint, second: Paint, [x, y, z]: Vec, [rx, ry, rz]: Vec, many: number, { from = -1, to = 1, lip = .06, round = 13, collar = rim }: { from?: number; to?: number; lip?: number; round?: number; collar?: Paint } = {}) => {
  const count = f.far > 1 ? Math.max(2, Math.ceil(many * .5)) : many, at = (u: number) => Math.sqrt(Math.max(0, 1 - u * u)) * ry
  for (let k = 0; k < count; k++) {
    const a = from + (to - from) * k / count, b = from + (to - from) * (k + 1) / count, long = (b - a) * rx, r = Math.max(at(a), at(b) * (k ? .82 : .7)) * (1 + lip), own = k === count - 2 && (k || count === many) ? collar : (count < many ? k === count - 1 : (k + many) % 2) ? second : look
    // The first one closes the body at the tail.
    if (!k) f.turned(own, [x + a * rx, y, z], f.far ? [[0, 0], [r, long * .3], [at(b), long]] : [[0, -long * .06], [r * .55, long * .02], [r * .9, long * .22], [Math.max(at((a + b) / 2), at(b) * .94), long * .55], [at(b), long * 1.04]], { round, wide: rz / ry, turn: AHEAD, crease: 1.4 })
    else f.turned(own, [x + a * rx, y, z], f.far ? [[r, 0], [at(b), long]] : [[r * .9, .004], [r, 0], [Math.max(at((a + b) / 2) * (1 + lip * .5), at(b)), long * .5], [at(b), long * 1.04]], { round, wide: rz / ry, turn: AHEAD, crease: 1 })
  }
}
/** Two wing cases that meet in a line along the back: the colour of the side above, shell below, and a rim. */
const cases = (f: Forge, look: Paint, spot: Vec, r: Vec, { along = [-1, 1], top = .78, cells = 8, knobs = 0 }: { along?: Point2; top?: number; cells?: number; knobs?: number } = {}) => f.both(() => {
  f.husk(plate, spot, [r[0] * 1.012, r[1] * 1.014, r[2] * 1.012], { along, down: [.035, top], cells: [cells, 3] }).husk(rim, spot, [r[0] * 1.006, r[1] * 1.012, r[2] * 1.012], { along, down: [top, top + .17], cells: [cells, 1] }).husk(look, spot, r, { along, down: [top + .17, 1.42], cells: [cells, 2] }).husk(rim, spot, [r[0] * 1.02, r[1], r[2] * 1.05], { along, down: [1.38, 1.78], cells: [cells, 1] })
  if (knobs) f.fine(() => { for (let k = 0; k < knobs; k++) { const u = along[0] + (along[1] - along[0]) * (k + .8) / (knobs + .6), s = Math.sqrt(1 - u * u); f.ball(rim, [spot[0] + u * r[0], spot[1] + Math.cos(top + .3) * r[1] * s, spot[2] + Math.sin(top + .3) * r[2] * s], [r[1] * .07, r[1] * .055, r[1] * .07], { round: 6 }) } })
})
/** A thin wing and the veins that carry it, the first of them along its front edge. */
const wing = (f: Forge, spot: Vec, outline: readonly Point2[], thick: number, turn: Vec, veins: readonly (readonly Point2[])[]) => f.plate(film, spot, outline, thick, { turn, edge: 0 }).fine(() => f.at(spot, turn, () => { for (const vein of veins) f.bent(rim, vein.map(([x, y]): Vec => [x, y, 0]), vein.map((_, k) => thick * (1.5 - k / vein.length)), { round: 4, open: true }) }))
/** Warts all over something soft, from this high on. */
const warts = (f: Forge, look: Paint, [x, y, z]: Vec, [rx, ry, rz]: Vec, many: number, size: number, high = .3) => f.fine(() => { for (let k = 0; k < many; k++) { const a = k * 2.4 + .6, h = high + (1 - high) * ((k * .618) % 1) * .8, s = Math.sqrt(Math.max(0, 1 - h * h)), r = size * (.7 + (k * .37 % 1) * .6); f.ball(look, [x + Math.cos(a) * rx * s, y + h * ry, z + Math.sin(a) * rz * s], [r, r * .8, r], { round: 6 }) } })

const stingerB: Crawler = { bite: 'flick', high: .46, head: [.3, .04, 0], tail: [-.26, .08, 0], jaw: [.16, -.05, .07], stride: 1, lift: .14, flat: .2, legs: [{ at: [.16, -.02, .14], foot: [.42, .44], a: .32, b: .52 }, { at: [0, -.02, .16], foot: [0, .54], a: .32, b: .52 }, { at: [-.16, -.02, .14], foot: [-.4, .46], a: .32, b: .52 }] }
const stinger: Model = {
  rig: crawler(stingerB), leaving: 'melt', muzzle: [[TAIL, [-.02, .92, 0]]],
  build(f) {
    legs(f, stingerB, rust, .055, 3)
    f.on(BODY).ball(under, [0, -.01, 0], [.33, .14, .19], { round: 10 }); rings(f, rust, plate, [0, .02, 0], [.37, .185, .235], 5, { from: -.94, to: .9 })
    f.on(SNOUT).ball(rust, [.04, .02, 0], [.18, .12, .16], { round: 11 }).both(() => f.husk(plate, [.03, .03, 0], [.185, .125, .165], { along: [-.8, .3], down: [0, .7], cells: [4, 2] })); eyes(f, .15, .07, .085, .034); feelers(f, .32, .05); jaws(f, .18, .032)
    // The tail rises over the back, joint by joint, and carries a gland with a fan of spines.
    const path: readonly Vec[] = [[0, 0, 0], [-.2, .12, 0], [-.3, .36, 0], [-.22, .62, 0], [-.06, .78, 0]]
    f.on(TAIL).bent(under, path, [.085, .075, .065, .056, .06], { round: 7, open: true })
    for (let k = 0; k < 7; k++) {
      const u = k / 7 * 4, i = Math.floor(u), t = u - i, [a, b] = [path[i], path[i + 1]], r = .112 - k * .0055
      if (f.far < 2 || k % 2 === 0) f.at([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0], [0, Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2, 0], () => f.turned(k % 2 ? plate : rust, [0, 0, 0], [[r * .8, -.005], [r, .015], [r * .74, .1]], { round: 9, crease: 1.4 }))
    }
    f.ball(acid, [-.03, .83, 0], [.1, .092, .09], { round: 10 }).turned(rust, [-.07, .77, 0], [[.075, 0], [.108, .05], [.1, .075]], { round: 9, turn: [0, -.6, 0] })
    for (let k = -1; k <= 1; k++) f.rod(bone, [0, .85, k * .04], .024, 0, .3, { turn: [k * .3, -1.0, 0], round: 5, open: true })
    f.on(BODY).only({ gear: 1 }, () => f.both(() => f.rod(bone, [-.14, .15, .09], .03, 0, .22, { turn: [0, .5, .6], round: 5, open: true }))).only({ gear: 2 }, () => { f.both(() => f.rod(bone, [.14, .15, .1], .03, 0, .26, { turn: [0, .3, .5], round: 5, open: true })) })
  },
}
const shellbackB: Crawler = { bite: 'shove', high: .5, head: [.4, .06, 0], tail: [-.5, .02, 0], jaw: [.12, -.2, .1], stride: 1, lift: .12, flat: .26, legs: [{ at: [.26, -.08, .26], foot: [.5, .58], a: .34, b: .48 }, { at: [0, -.08, .3], foot: [0, .7], a: .34, b: .48 }, { at: [-.28, -.08, .26], foot: [-.52, .58], a: .34, b: .48 }] }
const shellback: Model = {
  rig: crawler(shellbackB), leaving: 'melt', shield: [SNOUT, [.34, .12, 0], .62, 1.0],
  build(f) {
    legs(f, shellbackB, shell, .075, 1)
    f.on(BODY).ball(under, [0, -.02, 0], [.52, .2, .34], { round: 10 }); cases(f, shell, [-.04, .02, 0], [.6, .43, .46], { along: [-1, .72], knobs: 4 })
    // A forehead like a door: a thick rim, scales in the middle of it, ribs that hold it from behind.
    const door: readonly Point2[] = [[-.52, -.36], [-.3, -.5], [.3, -.5], [.52, -.36], [.6, .06], [.44, .42], [.2, .56], [-.2, .56], [-.44, .42], [-.6, .06]]
    f.on(SNOUT).ball(under, [.02, 0, 0], [.2, .17, .2], { round: 9 }).at([.3, .1, 0], [Math.PI / 2, 0, 0], () => {
      f.plate(shell, [0, 0, 0], door, .13, { edge: .45 }).plate(rim, [0, 0, -.05], door.map(([x, y]): Point2 => [x * .88, y * .88]), .06, { edge: .5 }).plate(plate, [0, .19, -.105], [[-.33, -.1], [.33, -.1], [.28, .16], [.12, .27], [-.12, .27], [-.28, .16]], .06, { edge: .45 }).plate(plate, [0, -.27, -.095], [[-.2, -.14], [.2, -.14], [.27, .12], [0, .2], [-.27, .12]], .05, { edge: .45 })
      for (const x of [-1, 1]) f.plate(plate, [x * .37, -.02, -.085], ([[-.1, -.22], [.1, -.16], [.13, .1], [.03, .24], [-.1, .2]] as const).map(([u, v]): Point2 => [u * x, v]), .05, { edge: .45 }).middle(() => f.bent(rim, [[x * .1, .05, .07], [x * .3, .2, .1], [x * .4, .36, .06]], [.05, .045, .02], { round: 5 }))
    }).both(() => f.bent(bone, [[.32, .42, .28], [.44, .58, .36], [.62, .66, .4]], [.062, .046, .004], { round: 6 })).middle(() => f.both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.38, .16 - k * .2, .5 - k * .05], .042, 0, .17, { turn: [.9, -1.3, 0], round: 5, open: true }) }))
    eyes(f, .2, .24, .16, .05); jaws(f, .16, .04); f.on(SNOUT).only({ gear: 1 }, () => f.rod(bone, [.42, .16, 0], .1, 0, .3, { turn: [0, -1.35, 0], round: 6 })).only({ rank: 3 }, () => f.both(() => f.block(acid, [.4, .0, .3], [.03, .3, .05], { edge: .4 })))
    f.on(TAIL).ball(under, [-.02, .02, 0], [.16, .12, .2], { round: 9 }).fine(() => f.both(() => f.rod(bone, [-.12, .02, .1], .03, 0, .14, { turn: [.5, 1.3, 0], round: 5, open: true })))
  },
}
const popperB: Crawler = { bite: 'fangs', high: .5, head: [.24, -.04, 0], tail: [-.06, .06, 0], jaw: [.12, -.04, .06], stride: 1.2, lift: .16, bob: .05, flat: .3, legs: [{ at: [.14, -.1, .14], foot: [.32, .34], a: .3, b: .46 }, { at: [-.02, -.12, .16], foot: [-.04, .4], a: .3, b: .46 }, { at: [-.18, -.1, .14], foot: [-.36, .34], a: .3, b: .46 }] }
const popper: Model = {
  rig: crawler(popperB), leaving: 'melt',
  build(f) {
    legs(f, popperB, under, .045, 1)
    // All belly: a tight skin over something that glows, held by a basket of ribs that is about to give way.
    f.on(TAIL).ball(acid, [-.04, .06, 0], [.33, .32, .32], { round: 15 }).middle(() => { for (let k = 0; k < 6; k++) { const a = k * 1.047 + .52; f.bent(k % 2 ? rim : rust, [[-.37, .06 + Math.sin(a) * .05, Math.cos(a) * .05], [-.27, .06 + Math.sin(a) * .23, Math.cos(a) * .23], [-.04, .06 + Math.sin(a) * .335, Math.cos(a) * .335], [.17, .06 + Math.sin(a) * .25, Math.cos(a) * .25]], [.045, .04, .03, .006], { round: 5 }) } }).turned(rust, [-.4, .06, 0], [[0, -.04], [.09, .0], [.12, .06], [.1, .08]], { round: 9, turn: AHEAD }).both(() => f.husk(plate, [-.04, .06, 0], [.34, .34, .34], { along: [-.72, .5], down: [.1, .62], cells: [5, 2] }))
    warts(f, belly, [-.04, .06, 0], [.33, .33, .33], 7, .038, .1)
    f.on(BODY).ball(rust, [.1, -.06, 0], [.2, .14, .19], { round: 10 }).both(() => f.husk(plate, [.1, -.06, 0], [.21, .15, .2], { along: [-.2, .9], down: [0, .9], cells: [4, 2] })); f.on(SNOUT).ball(rust, [.05, 0, 0], [.13, .11, .13], { round: 10 }); eyes(f, .12, .05, .07, .038); feelers(f, .24); jaws(f, .15, .03)
    f.only({ gear: 2 }, () => { f.on(TAIL).both(() => f.rod(bone, [-.1, .32, .14], .035, 0, .2, { turn: [.3, .2, .5], round: 5, open: true })) })
  },
}
const rhinoB: Crawler = { bite: 'gore', high: .92, head: [.78, .02, 0], tail: [-.86, .02, 0], jaw: [.2, -.22, .12], stride: 2.2, lift: .24, flat: .42, legs: [{ at: [.46, -.16, .42], foot: [.84, .92], a: .6, b: .86 }, { at: [0, -.18, .48], foot: [.02, 1.08], a: .6, b: .86 }, { at: [-.48, -.16, .42], foot: [-.86, .94], a: .6, b: .86 }] }
const rhino: Model = {
  rig: crawler(rhinoB), leaving: 'melt', edge: [[SNOUT, [.5, .1, 0], [1.25, .78, 0]]],
  build(f) {
    legs(f, rhinoB, rust, .15, 3)
    f.on(BODY).ball(under, [0, -.06, 0], [.94, .36, .56], { round: 12 }); cases(f, rust, [-.14, -.04, 0], [.98, .75, .72], { along: [-1, .5], knobs: 5, cells: 9 })
    // A collar over the shoulders, thick as a wall, with a comb of horn on it.
    f.both(() => f.husk(plate, [.52, .04, 0], [.47, .62, .67], { along: [-.6, .95], down: [0, .85], cells: [5, 3] }).husk(rust, [.52, .04, 0], [.46, .61, .66], { along: [-.6, .95], down: [.85, 1.75], cells: [5, 3] }).fine(() => f.husk(rim, [.52, .04, 0], [.475, .64, .69], { along: [-.7, -.52], down: [0, 1.75], cells: [2, 7] }))).middle(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.34 + k * .16, .6 - k * .05, 0], .07, 0, .17, { turn: [0, .5, 0], round: 5, open: true }) })
    // One great horn that curves up, a smaller one behind it.
    f.on(SNOUT).ball(rust, [.1, 0, 0], [.4, .3, .36], { round: 13 }).bent(bone, [[.3, .06, 0], [.66, .12, 0], [.98, .36, 0], [1.14, .62, 0], [1.2, .84, 0]], [.17, .14, .1, .055, .01], { round: 9 }).bent(bone, [[.12, .24, 0], [.22, .46, 0], [.4, .68, 0]], [.1, .07, .01], { round: 6 }).middle(() => { for (let k = 0; k < 4; k++) f.hoop(rim, [.36 + k * .12, .075 + k * k * .018, 0], .155 - k * .014, .026, { turn: [0, .2 + k * .2, Math.PI / 2], round: 11 }) }).fine(() => f.both(() => f.ball(jet, [.42, -.06, .12], [.035, .05, .05], { round: 6 }))); eyes(f, .34, .1, .27, .058); jaws(f, .3, .075, .8)
    f.on(TAIL).ball(under, [-.04, -.04, 0], [.24, .24, .34], { round: 10 })
    f.only({ gear: 1 }, () => { f.on(SNOUT).both(() => f.bent(bone, [[.2, -.12, .24], [.48, -.08, .4], [.78, .12, .44]], [.09, .06, .01], { round: 6 })) }).only({ gear: 2 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.3 - k * .4, .5, .42], .08, 0, .4, { turn: [0, .3, .7], round: 5, open: true }) }) }).only({ rank: 3 }, () => { f.on(SNOUT).ball(acid, [1.02, .4, 0], [.13, .13, .13], { round: 8 }) })
  },
}
const mantisB: Crawler = { bite: 'claws', high: .92, head: [.42, .74, 0], tail: [-.2, .06, 0], jaw: [.1, -.06, .04], wing: [-.02, .2, .1], stride: 2, lift: .24, flat: .24, claw: { at: [.36, .42, .16], a: .46, b: .72, rest: [.62, .12, .16], reach: [1.32, -.22, .0] }, legs: [{ at: [.08, -.02, .12], foot: [.34, .52], a: .62, b: .8 }, { at: [-.16, -.02, .12], foot: [-.5, .56], a: .62, b: .8 }] }
const mantis: Model = {
  rig: crawler(mantisB), leaving: 'melt', edge: [[CLAW_TIP[0], [.06, -.1, 0], [.1, -.74, 0]], [CLAW_TIP[1], [.06, -.1, 0], [.1, -.74, 0]]],
  build(f) {
    legs(f, mantisB, shell, .052, 3)
    f.on(BODY).ball(under, [-.02, 0, 0], [.26, .15, .15], { round: 10 }).bent(under, [[.04, 0, 0], [.22, .22, 0], [.34, .46, 0], [.42, .68, 0]], [.11, .1, .095, .055], { round: 8, open: true })
    // The long neck is covered by plates, one above the other.
    const neck: readonly Vec[] = [[.02, .03, .148], [.14, .16, .142], [.24, .29, .136], [.31, .42, .128], [.37, .55, .108]]
    neck.forEach(([x, y, r], k) => f.at([x, y, 0], [0, -.72 + k * .11, 0], () => f.turned(k === 3 ? rim : k % 2 ? shell : plate, [0, 0, 0], [[r * .82, -.01], [r * 1.04, .012], [r * .84, .15]], { round: 9, crease: 1.4 })))
    f.on(TAIL); rings(f, shell, plate, [-.36, .02, 0], [.5, .165, .185], 6, { from: -.97, to: .85 }); f.ball(belly, [-.34, -.03, 0], [.42, .13, .13], { round: 9 }).fine(() => f.both(() => f.rod(bone, [-.8, .02, .04], .018, .004, .16, { turn: [.3, 1.4, 0], round: 4, open: true })))
    // Two scythes, folded in front of the chest until they are needed.
    f.both(s => {
      f.on(CLAW[s]).ball(rim, [0, 0, 0], [.07, .07, .065], { round: 7 }).bent(shell, [[0, 0, 0], [.03, -.24, 0], [0, -.46, 0]], [.052, .082, .05], { round: 7, open: true }).fine(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.09, -.12 - k * .1, 0], .016, 0, .07, { turn: [0, -1.5, 0], round: 4, open: true }) })
      f.on(CLAW_TIP[s]).ball(rim, [0, 0, 0], [.062, .066, .055], { round: 7 }).bent(shell, [[0, .03, 0], [.05, -.14, 0]], [.056, .062], { round: 7 }).plate(bone, [0, 0, 0], [[-.03, 0], [.09, 0], [.16, -.3], [.12, -.6], [-.02, -.82], [.03, -.5], [.02, -.24]], .045, { sharp: true }).fine(() => { for (let k = 0; k < 6; k++) f.rod(bone, [.115 + Math.sin(k * .6) * .03, -.12 - k * .085, 0], .018, 0, .085, { turn: [0, -1.4, 0], round: 4, open: true }) })
    })
    // A triangle of a head with eyes at its corners.
    f.on(SNOUT).block(shell, [.05, .04, 0], [.2, .16, .22], { taper: [.6, 1.4], edge: .3 }).plate(plate, [.04, .09, 0], [[-.09, 0], [.08, -.02], [.05, .07], [-.05, .09]], .1, { edge: .3 }).both(() => f.ball(jet, [.06, .1, .135], [.075, .095, .058], { round: 9 }).ball(eye, [.092, .108, .152], [.05, .068, .046], { round: 8 }).fine(() => f.ball(jet, [.135, .11, .168], [.014, .034, .014], { round: 5 }))); feelers(f, .44, .04); jaws(f, .11, .024)
    f.both(s => { f.on(WING[s]); wing(f, [0, 0, 0], [[.02, 0], [-.3, .1], [-.86, .04], [-.92, -.05], [-.5, -.1], [-.1, -.07]], .014, [0, 0, 1.25], [[[.02, 0], [-.3, .1], [-.86, .04]], [[0, -.02], [-.4, .02], [-.9, -.03]], [[-.05, -.04], [-.35, -.05], [-.6, -.09]]]); f.husk(rim, [-.34, .02, .02], [.4, .06, .1], { along: [-.9, .95], down: [-1.4, 1.4], cells: [5, 3], turn: [0, 0, .3] }) })
    f.only({ gear: 1 }, () => { f.on(BODY).rod(bone, [.3, .5, 0], .04, 0, .22, { turn: [0, 1, 0], round: 5, open: true }).rod(bone, [.16, .3, 0], .04, 0, .2, { turn: [0, 1, 0], round: 5, open: true }) }).only({ gear: 2 }, () => f.both(s => { f.on(CLAW_TIP[s]).block(plate, [.07, -.3, 0], [.03, .34, .06], { edge: .4 }) }))
  },
}
const bloaterB: Crawler = { bite: 'heave', high: .62, head: [.72, -.1, 0], tail: [-.1, .16, 0], jaw: [.12, -.06, .08], stride: .9, lift: .12, bob: .03, flat: .45, legs: [{ at: [.4, -.16, .4], foot: [.66, .82], a: .44, b: .58 }, { at: [0, -.18, .48], foot: [0, .96], a: .44, b: .58 }, { at: [-.42, -.16, .4], foot: [-.72, .84], a: .44, b: .58 }] }
const bloater: Model = {
  rig: crawler(bloaterB), leaving: 'melt', muzzle: [[TAIL, [.3, 1.0, 0]]],
  build(f) {
    legs(f, bloaterB, under, .1, 2)
    f.on(BODY); rings(f, belly, belly, [-.06, -.07, 0], [.78, .35, .55], 4, { from: -1, to: .2, round: 14, lip: .045, collar: belly }); rings(f, shell, plate, [.2, -.03, 0], [.6, .37, .54], 3, { from: -.3, to: .97, round: 14 })
    // A sac as big as the rest of it, with a chimney. Cords of flesh tie it down.
    f.on(TAIL).ball(acid, [-.12, .3, 0], [.64, .5, .54], { round: 17 }).middle(() => { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.bent(k % 2 ? rim : belly, [[-.02 + Math.cos(a) * .48, -.14, Math.sin(a) * .38], [-.12 + Math.cos(a) * .63, .14, Math.sin(a) * .53], [-.12 + Math.cos(a) * .54, .56, Math.sin(a) * .45], [-.02 + Math.cos(a) * .3, .74, Math.sin(a) * .26], [.1 + Math.cos(a) * .13, .84, Math.sin(a) * .12]], [.12, .062, .048, .04, .05], { round: 6 }) } })
      .turned(belly, [.12, .74, 0], [[.18, -.02], [.13, .1], [.12, .2], [.175, .3], [.12, .28], [.08, .1]], { turn: [0, -.5, 0], round: 12 }).middle(() => f.turned(rim, [.12, .74, 0], [[.15, .055], [.138, .09]], { turn: [0, -.5, 0], round: 12 }).turned(rim, [.12, .74, 0], [[.178, .27], [.186, .305], [.15, .31]], { turn: [0, -.5, 0], round: 12 })); warts(f, blister, [-.12, .3, 0], [.63, .5, .53], 7, .07, .4)
    f.both(() => f.husk(plate, [-.12, .3, 0], [.665, .53, .57], { along: [-.95, -.28], down: [.12, .9], cells: [4, 3] }))
    f.on(SNOUT).ball(shell, [.06, 0, 0], [.24, .17, .22], { round: 11 }).both(() => f.husk(plate, [.06, 0, 0], [.25, .18, .23], { along: [-.9, .3], down: [0, .8], cells: [4, 2] })); eyes(f, .2, .07, .13, .044); jaws(f, .22, .046)
    f.only({ gear: 2 }, () => { f.on(TAIL).both(() => f.rod(bone, [-.4, .56, .3], .07, 0, .32, { turn: [.6, .4, .6], round: 5, open: true })) }).only({ rank: 3 }, () => { f.on(TAIL).ball(paint(0xdcff5a, LAMP), [.27, .95, 0], [.08, .06, .08], { round: 8 }) })
  },
}
const diggerB: Crawler = { bite: 'sweep', high: .58, head: [.74, .0, 0], tail: [-.66, .02, 0], jaw: [.26, -.02, .16], stride: 1.3, lift: .14, flat: .34, legs: [{ at: [.4, -.06, .34], foot: [.76, .72], a: .42, b: .52 }, { at: [0, -.08, .36], foot: [0, .8], a: .42, b: .52 }, { at: [-.4, -.06, .34], foot: [-.72, .72], a: .42, b: .52 }] }
const digger: Model = {
  rig: crawler(diggerB), leaving: 'melt',
  build(f) {
    legs(f, diggerB, rust, .11, 3)
    f.on(BODY).ball(under, [0, -.06, 0], [.74, .3, .4], { round: 11 }); rings(f, rust, plate, [-.02, .02, 0], [.82, .38, .47], 6, { from: -.88, to: .86, lip: .08, round: 14 })
    // Ridges like a drill all along the back, spades instead of jaws.
    f.middle(() => { for (let k = 0; k < 6; k++) f.rod(bone, [.54 - k * .235, .35 - Math.abs(k - 2.5) * .022, 0], .068, 0, .23, { turn: [0, .7, 0], round: 5, open: true }) }).fine(() => f.both(() => { for (let k = 0; k < 4; k++) f.rod(bone, [.4 - k * .27, .24, .3], .034, 0, .13, { turn: [0, .8, .7], round: 4, open: true }) }))
    f.on(SNOUT).turned(rust, [-.05, 0, 0], [[.3, 0], [.31, .05], [.27, .16], [.16, .3], [.02, .38]], { turn: AHEAD, round: 12 }).middle(() => { for (let k = 0; k < 3; k++) f.hoop(bone, [.06 + k * .1, 0, 0], .28 - k * .06, .026, { turn: [0, .16, Math.PI / 2], round: 12 }) }).both(() => f.husk(plate, [-.02, .02, 0], [.3, .31, .31], { along: [-.5, .3], down: [0, .8], cells: [3, 3] })); eyes(f, .1, .17, .2, .043)
    f.both(s => f.on(JAW[s]).plate(bone, [0, 0, 0], [[-.1, -.1], [.2, -.14], [.52, -.02], [.6, .1], [.3, .12], [-.08, .12]], .09, { sharp: true, turn: [0, 0, 1.35] }).ball(rim, [0, 0, 0], [.1, .09, .1], { round: 7 })); f.on(TAIL); rings(f, plate, rust, [0, .02, 0], [.5, .24, .28], 3, { from: -1, to: -.05, collar: plate })
    f.only({ gear: 1 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.34 - k * .34, .1, .42], .055, 0, .26, { turn: [0, .4, 1.3], round: 5, open: true }) }) }).only({ rank: 2 }, () => { f.on(SNOUT).ball(acid, [.34, 0, 0], [.07, .07, .07], { round: 8 }) })
  },
}
const stagB: Crawler = { bite: 'sweep', size: 1.85, high: .98, head: [.86, .08, 0], tail: [-.92, .04, 0], jaw: [.34, .04, .22], stride: 1.9, lift: .24, bob: .02, flat: .46, legs: [{ at: [.46, -.14, .46], foot: [.92, 1.06], a: .66, b: .96 }, { at: [0, -.16, .52], foot: [.02, 1.22], a: .66, b: .96 }, { at: [-.5, -.14, .46], foot: [-.94, 1.08], a: .66, b: .96 }] }
const stag: Model = {
  rig: crawler(stagB), leaving: 'melt', edge: [[JAW[0], [.3, .1, 0], [1.2, .2, -.1]], [JAW[1], [.3, .1, 0], [1.2, .2, .1]]],
  build(f) {
    legs(f, stagB, shell, .15, 4)
    f.on(BODY).ball(under, [0, -.06, 0], [1.0, .34, .6], { round: 13 }); cases(f, shell, [-.26, -.04, 0], [.92, .76, .78], { along: [-1, .62], cells: 11, knobs: 6 })
    f.both(() => f.husk(plate, [.54, .02, 0], [.45, .57, .73], { along: [-.6, .94], down: [0, .8], cells: [5, 4] }).husk(shell, [.54, .02, 0], [.44, .56, .72], { along: [-.6, .94], down: [.8, 1.7], cells: [5, 3] }).husk(rim, [.54, .02, 0], [.455, .585, .75], { along: [-.68, -.52], down: [0, 1.7], cells: [2, 8] })).middle(() => f.both(() => f.turned(rim, [.5, .27, .52], [[.13, 0], [.11, .05]], { round: 9, turn: [0, 0, .9] }).ball(acid, [.5, .3, .56], [.1, .08, .08], { round: 9 })))
    f.on(SNOUT).ball(shell, [.12, .02, 0], [.42, .26, .5], { round: 14 }).both(() => { f.husk(plate, [.12, .02, 0], [.43, .27, .51], { along: [-.8, .5], down: [0, .85], cells: [5, 3] }); f.bent(bone, [[.1, .2, .26], [.16, .36, .36], [.3, .48, .4]], [.08, .055, .006], { round: 6 }) }); eyes(f, .36, .14, .36, .07); feelers(f, .6, .16)
    // Antlers for jaws.
    f.both(s => f.on(JAW[s]).ball(rim, [0, 0, .02], [.17, .15, .16], { round: 9 }).bent(bone, [[0, 0, 0], [.34, .02, .24], [.76, .08, .26], [1.12, .14, .06], [1.3, .18, -.1]], [.14, .13, .1, .07, .012], { round: 8 }).bent(bone, [[.5, .05, .24], [.66, .06, .06], [.7, .07, -.06]], [.07, .05, .01], { round: 6 }).bent(bone, [[.98, .12, .14], [1.02, .2, -.02]], [.06, .01], { round: 5 }).middle(() => f.bent(plate, [[.05, .1, .02], [.36, .13, .25], [.66, .17, .26]], [.05, .06, .02], { round: 6 })).fine(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.28 + k * .1, .05, .13 + k * .02], .03, 0, .09, { turn: [-1.6, -1.5, 0], round: 4, open: true }) }))
    f.on(TAIL); rings(f, belly, belly, [-.02, -.07, 0], [.3, .22, .4], 3, { from: -1, to: .4, round: 12, lip: .06, collar: belly }); f.fine(() => f.both(() => f.ball(acid, [-.22, -.04, .16], [.07, .07, .07], { round: 7 })))
    f.only({ gear: 1 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 4; k++) f.rod(bone, [.5 - k * .34, .46 - (k === 3 ? .1 : 0), .5], .08, 0, .42, { turn: [0, .3, .8], round: 6, open: true }) }) }).only({ gear: 2 }, () => { f.on(SNOUT).bent(bone, [[.2, .24, 0], [.36, .5, 0], [.6, .66, 0]], [.1, .07, .01], { round: 6 }) })
  },
}
const broodB: Crawler = { bite: 'heave', high: .8, head: [.78, .3, 0], tail: [-.42, .04, 0], jaw: [.16, -.08, .08], stride: 1.1, lift: .14, bob: .03, flat: .5, legs: [{ at: [.52, -.1, .3], foot: [.82, .82], a: .54, b: .74 }, { at: [.2, -.12, .36], foot: [.24, .98], a: .54, b: .74 }, { at: [-.14, -.12, .36], foot: [-.34, .98], a: .54, b: .74 }] }
const brood: Model = {
  rig: crawler(broodB), leaving: 'melt', muzzle: [[SNOUT, [.3, 0, 0]]],
  build(f) {
    legs(f, broodB, shell, .085, 2)
    f.on(BODY).ball(under, [.2, .03, 0], [.54, .3, .36], { round: 11 }); cases(f, shell, [.2, .06, 0], [.57, .34, .4], { along: [-.95, .86], cells: 7 }); f.bent(shell, [[.5, .12, 0], [.7, .26, 0], [.8, .32, 0]], [.22, .17, .12], { round: 9 })
    // A long sac full of eggs that one can see through the skin, with a saddle of narrow plates on it.
    const skin = paint(0x96695a, FLESH, .5, 0xb48b72); f.on(TAIL); rings(f, skin, skin, [-.62, 0, 0], [.92, .52, .56], 5, { round: 17, lip: .03, collar: skin }); f.both(() => { for (let k = 0; k < 4; k++) f.husk(k % 2 ? rim : plate, [-.62, .0, 0], [.95, .56 - (k % 2) * .012, .6 - (k % 2) * .012], { along: [.42 - k * .42, .88 - k * .42], down: [0, .58 - Math.abs(k - 1.5) * .06], cells: [3, 2] }) })
    f.middle(() => { for (let k = 0; k < 9; k++) { const x = -.1 - (k % 5) * .26, a = (k % 2 ? 1 : -1) * (.86 + (k * .37 % .42)), s = Math.sqrt(1 - ((x + .62) / .95) ** 2); f.ball(acid, [x, Math.cos(a) * .48 * s, Math.sin(a) * .52 * s], [.13, .11, .11], { round: 8 }) } })
    f.ball(shell, [-1.5, -.06, 0], [.16, .16, .18], { round: 9 }).both(() => f.ball(acid, [-1.3, -.16, .16], [.12, .1, .1], { round: 8 }).rod(bone, [-1.58, -.04, .08], .035, 0, .2, { turn: [.4, 1.5, 0], round: 5, open: true }))
    // A crown on a small head: she is the mother of them all.
    f.on(SNOUT).ball(shell, [.08, .02, 0], [.22, .17, .19], { round: 11 }).turned(rim, [.02, .09, 0], [[.15, 0], [.16, .04], [.12, .07]], { round: 11, turn: [0, .35, 0] }); for (let k = -2; k <= 2; k++) f.bent(k ? bone : plate, [[-.02, .12, k * .07], [-.1 - Math.abs(k) * .02, .28 - Math.abs(k) * .02, k * .11], [-.1, .46 - Math.abs(k) * .05, k * .15]], [.036, .03, .003], { round: 5 }); eyes(f, .22, .08, .1, .043); jaws(f, .19, .04); feelers(f, .4)
    f.both(s => { f.on(WING[s]); wing(f, [-.1, .1, 0], [[0, 0], [-.3, .12], [-.8, .05], [-.7, -.08], [-.2, -.08]], .016, [.3, .3, 1.1], [[[0, 0], [-.3, .12], [-.8, .05]], [[0, -.02], [-.4, .02], [-.76, -.02]]]) }); f.only({ gear: 2 }, () => { f.on(TAIL).both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [-.2 - k * .4, .4, .3], .06, 0, .3, { turn: [0, .4, .8], round: 5, open: true }) }) })
  },
}
const larvaB: Crawler = { bite: 'bite', high: .24, head: [.2, .02, 0], tail: [-.18, 0, 0], jaw: [.08, -.02, .04], stride: .7, lift: .1, bob: .03, flat: .14, legs: [{ at: [.08, -.04, .08], foot: [.2, .26], a: .16, b: .24 }, { at: [-.1, -.04, .08], foot: [-.2, .26], a: .16, b: .24 }] }
const larva: Model = {
  rig: crawler(larvaB), leaving: 'melt',
  build(f) {
    legs(f, larvaB, under, .03)
    f.on(BODY); rings(f, belly, plate, [0, 0, 0], [.2, .125, .135], 3, { from: -.9, to: .9, round: 9, lip: .1 }); f.on(TAIL); rings(f, plate, belly, [-.05, 0, 0], [.17, .11, .12], 2, { from: -.8, to: .5, round: 9, lip: .1, collar: plate }); f.ball(acid, [-.18, .02, 0], [.065, .055, .055], { round: 7 })
    f.on(SNOUT).ball(rust, [.03, .01, 0], [.1, .09, .1], { round: 9 }).both(() => f.ball(jet, [.09, .05, .05], [.03, .034, .026], { round: 6 }).ball(eye, [.108, .054, .056], [.018, .022, .018], { round: 5 })); jaws(f, .12, .02)
  },
}
const wasp: Model = {
  rig: flyer({ wing: { at: [.04, .1, .08], mid: [0, 0, .34], beat: .75, often: 5, held: .35 }, tail: [-.12, .02, 0], head: [.26, .04, 0], sting: true }), leaving: 'melt', muzzle: [[STERN, [-.34, -.52, 0]]],
  build(f) {
    f.on(HULK).ball(rust, [.04, 0, 0], [.2, .15, .15], { round: 10 }).both(() => f.husk(plate, [.04, 0, 0], [.21, .16, .16], { along: [-.8, .8], down: [0, .95], cells: [4, 3] })).fine(() => f.both(() => { for (let k = 0; k < 3; k++) f.bent(under, [[.1 - k * .09, -.1, .06], [.12 - k * .12, -.24, .16], [.02 - k * .12, -.36, .13]], [.024, .017, .005], { round: 4 }) }))
    f.on(NOSE).ball(rust, [.02, 0, 0], [.13, .11, .12], { round: 9 }).both(() => f.ball(jet, [.066, .035, .066], [.058, .07, .05], { round: 9 }).ball(eye, [.094, .042, .088], [.034, .044, .032], { round: 9 })).fine(() => f.both(() => f.bent(under, [[.08, .08, .03], [.2, .16, .07], [.3, .12, .1]], [.012, .01, .004], { round: 4 }))).both(() => f.bent(bone, [[.1, -.04, .04], [.17, -.08, .02]], [.02, .004], { round: 4 }))
    // Striped rings, bent under the body, with a sting at the end.
    const path: readonly Vec[] = [[-.02, 0, .06], [-.12, 0, .13], [-.22, -.03, .15], [-.32, -.09, .15], [-.4, -.18, .13], [-.43, -.28, .095]]
    f.on(STERN).bent(under, path.map(([x, y]): Vec => [x, y, 0]), path.map(([, , r]) => r * .7), { round: 7, open: true }); path.forEach(([x, y, r], k) => { const [u, v] = path[Math.max(0, k - 1)], [p, q] = path[Math.min(path.length - 1, k + 1)]; if (f.far < 2 || k % 2) f.at([x, y, 0], [0, Math.atan2(v - q, u - p) - Math.PI / 2, 0], () => f.turned(k === 2 ? rim : k % 2 ? plate : rust, [0, 0, 0], [[r * .72, -.065], [r * 1.04, -.045], [r * .86, .06]], { round: 9, crease: 1.4 })) }); f.ball(acid, [-.43, -.32, 0], [.066, .075, .066], { round: 8 }).rod(bone, [-.42, -.34, 0], .026, 0, .24, { turn: [0, 2.85, 0], round: 5, open: true })
    f.both(s => {
      f.on(PINION[s]); wing(f, [0, 0, .17], [[-.1, -.18], [.07, -.18], [.1, .18], [-.12, .18]], .01, [0, 0, Math.PI / 2], [[[.06, -.18], [.1, .18]], [[-.02, -.18], [-.03, .18]]])
      f.on(PINION_TIP[s]); wing(f, [0, 0, .17], [[-.12, -.18], [.1, -.18], [.06, .12], [-.04, .22], [-.14, .1]], .01, [0, 0, Math.PI / 2], [[[.1, -.18], [.06, .12], [-.04, .22]], [[-.03, -.18], [-.05, .16]]])
    }); f.only({ gear: 2 }, () => { f.on(HULK).both(() => f.rod(bone, [0, .1, .08], .03, 0, .18, { turn: [0, .5, .5], round: 5, open: true })) })
  },
}
export const SWARM: Record<string, Model> = { stinger, shellback, popper, rhino, mantis, bloater, digger, stag, brood, wasp, larva }
