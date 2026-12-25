// The swarm: polished shells over soft bellies, too many legs, and glands that glow.
import type { Model } from './figure'
import { team } from './figure'
import { FLESH, Forge, GEM, LAMP, paint, type Paint, type Vec } from './forge'
import { BODY, CLAW, CLAW_TIP, crawler, type Crawler, FEELER, flyer, HULK, JAW, legBone, NOSE, PINION, PINION_TIP, SNOUT, STERN, TAIL, WING } from './moves'

const shell = paint(0x3f2650, 0, .72, 0x6d4378), rust = paint(0x7c3b34, 0, .68, 0xb5683c), under = paint(0x2a1c30, 0, .3), belly = paint(0xd2906f, FLESH, .5), acid = paint(0xa4f03a, GEM, .9), eye = paint(0xffb63d, LAMP), bone = paint(0xeadbb8, 0, .55), film = paint(0xd9c7ff, GEM, .8), plate = team(0xffffff, .7)

/** Legs with a thick thigh, a spiky shin and a claw. */
const legs = (f: Forge, build: Crawler, look: Paint, thick: number, spikes = 0) => build.legs.forEach(({ a, b }, k) => f.both(s => {
  f.on(legBone(k, s)).bent(look, [[0, .02, 0], [thick * .5, -a * .5, 0], [0, -a, 0]], [thick * .8, thick * 1.05, thick * .62], { round: 6 })
  f.on(legBone(k, s) + 1).bent(look, [[0, .01, 0], [thick * .3, -b * .35, 0], [0, -b, 0]], [thick * .72, thick * .55, thick * .1], { round: 5 })
  if (spikes) f.fine(() => { for (let i = 0; i < spikes; i++) f.rod(bone, [thick * .4, -b * (.2 + i * .22), 0], thick * .26, 0, thick * 1.3, { turn: [0, -1.1, 0], round: 4 }) })
}))
const eyes = (f: Forge, x: number, y: number, z: number, r: number, look = eye) => f.both(() => f.ball(look, [x, y, z], [r, r * 1.15, r * .8], { round: 8 }))
const feelers = (f: Forge, long: number, z = .06) => f.on(FEELER).fine(() => f.both(() => f.bent(under, [[0, 0, z], [long * .35, long * .5, z * 1.8], [long, long * .55, z * 2.6]], [.02, .014, .006], { round: 4 })))
/** The line where two wing cases meet, along the top of a round back. */
const seam = (f: Forge, [x, y, z]: Vec, [rx, ry]: Vec, from: number, to: number, thick: number) => f.middle(() => f.bent(under, Array.from({ length: 6 }, (_, k): Vec => { const u = from + (to - from) * k / 5; return [x + u * rx, y + Math.sqrt(1 - u * u) * ry * 1.03, z] }), thick, { round: 5 }))
/** Bands across a round abdomen. */
const bands = (f: Forge, look: Paint, x: number, y: number, r: Vec, many: number) => f.middle(() => { for (let k = 0; k < many; k++) { const u = (k + 1) / (many + 1) * 2 - 1, s = Math.sqrt(1 - u * u); f.hoop(look, [x + u * r[0], y, 0], s * r[1] * 1.0, r[1] * .06, { turn: [0, 0, Math.PI / 2], round: 14, tall: 1.4 }) } })

const stingerB: Crawler = { bite: 'flick', high: .46, head: [.3, .04, 0], tail: [-.26, .08, 0], jaw: [.16, -.05, .07], stride: 1, lift: .14, flat: .2, legs: [{ at: [.16, -.02, .14], foot: [.42, .44], a: .32, b: .52 }, { at: [0, -.02, .16], foot: [0, .54], a: .32, b: .52 }, { at: [-.16, -.02, .14], foot: [-.4, .46], a: .32, b: .52 }] }
const stinger: Model = {
  rig: crawler(stingerB), leaving: 'melt', muzzle: [[TAIL, [-.02, .92, 0]]],
  build(f) {
    legs(f, stingerB, rust, .055, 2)
    f.on(BODY).ball(under, [0, 0, 0], [.34, .15, .2]).ball(rust, [.02, .03, 0], [.36, .19, .23], { from: .5 }).cap(plate, [.02, .03, 0], [.36, .19, .23], .74)
    f.on(SNOUT).ball(rust, [.04, .02, 0], [.18, .12, .16]); eyes(f, .15, .07, .09, .035); feelers(f, .3, .05)
    f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.1, -.01, .03], [.17, -.02, -.02]], [.03, .024, .004], { round: 5 }))
    // The tail rises over the back and carries a fan of spines.
    f.on(TAIL).bent(rust, [[0, 0, 0], [-.2, .12, 0], [-.3, .36, 0], [-.22, .62, 0], [-.06, .78, 0]], [.11, .1, .085, .075, .085], { round: 8 }).middle(() => { for (const [x, y] of [[-.2, .12], [-.3, .36], [-.22, .62]] as const) f.ball(plate, [x - .03, y + .02, 0], [.09, .09, .1], { round: 8 }) }).ball(acid, [-.03, .82, 0], [.1, .09, .09], { round: 8 })
    for (let k = -1; k <= 1; k++) f.rod(bone, [-.0, .84, k * .04], .024, 0, .3, { turn: [k * .3, -1.0, 0], round: 5 })
    f.only({ gear: 1 }, () => f.both(() => f.rod(bone, [-.1, .16, .1], .03, 0, .22, { turn: [0, .5, .6], round: 5 }))).only({ gear: 2 }, () => { f.on(BODY).both(() => f.rod(bone, [.14, .15, .1], .03, 0, .26, { turn: [0, .3, .5], round: 5 })) })
  },
}
const shellbackB: Crawler = { bite: 'shove', high: .5, head: [.4, .06, 0], tail: [-.5, .02, 0], jaw: [.12, -.2, .1], stride: 1, lift: .12, flat: .26, legs: [{ at: [.26, -.08, .26], foot: [.5, .58], a: .34, b: .48 }, { at: [0, -.08, .3], foot: [0, .7], a: .34, b: .48 }, { at: [-.28, -.08, .26], foot: [-.52, .58], a: .34, b: .48 }] }
const shellback: Model = {
  rig: crawler(shellbackB), leaving: 'melt', shield: [SNOUT, [.34, .12, 0], .62, 1.0],
  build(f) {
    legs(f, shellbackB, shell, .075)
    f.on(BODY).ball(under, [0, -.02, 0], [.52, .2, .34]).ball(shell, [-.04, .02, 0], [.6, .42, .46], { from: .5, round: 16 }).cap(plate, [-.04, .02, 0], [.6, .42, .46], .76); seam(f, [-.04, .02, 0], [.6, .44, .46], -.85, .7, .025)
    // A forehead like a door.
    f.on(SNOUT).ball(under, [.02, 0, 0], [.2, .17, .2]).at([.3, .1, 0], [Math.PI / 2, -0, 0], () => { const rim = [[-.52, -.36], [-.3, -.5], [.3, -.5], [.52, -.36], [.6, .06], [.44, .42], [.2, .56], [-.2, .56], [-.44, .42], [-.6, .06]] as const; f.plate(shell, [0, 0, 0], rim, .13, { edge: .45 }).plate(plate, [0, .03, -.08], rim.map(([x, y]) => [x * .66, y * .66] as const), .06, { edge: .45 }) })
    f.both(() => f.rod(bone, [.36, .42, .3], .06, 0, .34, { turn: [.4, -.9, .3], round: 6 })).middle(() => { f.both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.38, .16 - k * .2, .5 - k * .05], .04, 0, .16, { turn: [.9, -1.3, 0], round: 5 }) }) })
    eyes(f, .2, .24, .16, .05); f.only({ gear: 1 }, () => f.rod(bone, [.42, .16, 0], .1, 0, .3, { turn: [0, -1.35, 0], round: 6 })).only({ rank: 3 }, () => f.both(() => f.block(acid, [.4, .0, .3], [.03, .3, .05], { edge: .4 })))
    f.on(TAIL).ball(shell, [-.02, .02, 0], [.16, .14, .2])
  },
}
const popperB: Crawler = { bite: 'fangs', high: .5, head: [.24, -.04, 0], tail: [-.06, .06, 0], jaw: [.12, -.04, .06], stride: 1.2, lift: .16, bob: .05, flat: .3, legs: [{ at: [.14, -.1, .14], foot: [.32, .34], a: .3, b: .46 }, { at: [-.02, -.12, .16], foot: [-.04, .4], a: .3, b: .46 }, { at: [-.18, -.1, .14], foot: [-.36, .34], a: .3, b: .46 }] }
const popper: Model = {
  rig: crawler(popperB), leaving: 'melt',
  build(f) {
    legs(f, popperB, under, .045)
    // All belly: a tight skin over something that glows.
    f.on(TAIL).ball(acid, [-.04, .06, 0], [.34, .33, .33], { round: 16 }).middle(() => { for (let k = 0; k < 5; k++) { const a = k * 1.257; f.bent(shell, [[-.36, .06 + Math.sin(a) * .06, Math.cos(a) * .06], [-.2, .06 + Math.sin(a) * .28, Math.cos(a) * .28], [.02, .06 + Math.sin(a) * .345, Math.cos(a) * .345], [.22, .06 + Math.sin(a) * .22, Math.cos(a) * .22]], [.05, .035, .02, .008], { round: 5 }) } }).fine(() => { for (let k = 0; k < 6; k++) f.ball(belly, [-.12 + k * .05, .36 - Math.abs(k - 2.5) * .02, Math.sin(k * 2.4) * .12], [.045, .035, .045], { round: 6 }) })
    f.on(BODY).ball(rust, [.1, -.06, 0], [.2, .14, .19]).cap(plate, [.1, -.06, 0], [.2, .14, .19], .7); f.on(SNOUT).ball(rust, [.05, 0, 0], [.13, .11, .13]); eyes(f, .13, .05, .07, .04); feelers(f, .24)
    f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.08, 0, .04], [.14, -.02, -.02]], [.028, .02, .004], { round: 5 })); f.only({ gear: 2 }, () => { f.on(TAIL).both(() => f.rod(bone, [-.1, .32, .14], .035, 0, .2, { turn: [.3, .2, .5], round: 5 })) })
  },
}
const rhinoB: Crawler = { bite: 'gore', high: .92, head: [.78, .02, 0], tail: [-.86, .02, 0], jaw: [.2, -.22, .12], stride: 2.2, lift: .24, flat: .42, legs: [{ at: [.46, -.16, .42], foot: [.84, .92], a: .6, b: .86 }, { at: [0, -.18, .48], foot: [.02, 1.08], a: .6, b: .86 }, { at: [-.48, -.16, .42], foot: [-.86, .94], a: .6, b: .86 }] }
const rhino: Model = {
  rig: crawler(rhinoB), leaving: 'melt', edge: [[SNOUT, [.5, .1, 0], [1.25, .78, 0]]],
  build(f) {
    legs(f, rhinoB, rust, .15, 2)
    f.on(BODY).ball(under, [0, -.06, 0], [.94, .36, .56]).ball(rust, [-.12, -.02, 0], [1.0, .74, .72], { from: .5, round: 18 }).cap(plate, [-.12, -.02, 0], [1.0, .74, .72], .74, { round: 18 }).ball(rust, [.56, .06, 0], [.42, .56, .62], { from: .42, round: 14 }); seam(f, [-.12, -.02, 0], [1, .77, .72], -.9, .5, .035)
    f.cap(plate, [.56, .06, 0], [.42, .56, .62], .8)
    // One great horn that curves up, a smaller one behind it.
    f.on(SNOUT).ball(rust, [.1, 0, 0], [.4, .3, .36]).bent(bone, [[.3, .06, 0], [.66, .12, 0], [.98, .36, 0], [1.2, .84, 0]], [.17, .14, .1, .012], { round: 8 }).bent(bone, [[.12, .24, 0], [.22, .46, 0], [.4, .68, 0]], [.1, .07, .01], { round: 6 }).middle(() => { for (let k = 0; k < 3; k++) f.hoop(rust, [.42 + k * .14, .08 + k * .05, 0], .14 - k * .016, .03, { turn: [0, .35 + k * .25, Math.PI / 2], round: 10 }) }); eyes(f, .36, .1, .26, .06)
    f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.16, -.02, .04], [.28, .04, -.03]], [.07, .05, .01], { round: 5 })); f.on(TAIL).ball(under, [-.04, -.04, 0], [.24, .24, .34])
    f.only({ gear: 1 }, () => { f.on(SNOUT).both(() => f.bent(bone, [[.24, .02, .22], [.5, .1, .34], [.78, .3, .38]], [.09, .06, .01], { round: 6 })) }).only({ gear: 2 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.3 - k * .4, .5, .42], .08, 0, .4, { turn: [0, .3, .7], round: 5 }) }) }).only({ rank: 3 }, () => { f.on(SNOUT).ball(acid, [1.02, .4, 0], [.13, .13, .13], { round: 8 }) })
  },
}
const mantisB: Crawler = { bite: 'claws', high: .92, head: [.42, .74, 0], tail: [-.2, .06, 0], jaw: [.1, -.06, .04], wing: [-.02, .2, .1], stride: 2, lift: .24, flat: .24, claw: { at: [.36, .42, .16], a: .46, b: .72, rest: [.62, .12, .16], reach: [1.32, -.22, .0] }, legs: [{ at: [.08, -.02, .12], foot: [.34, .52], a: .62, b: .8 }, { at: [-.16, -.02, .12], foot: [-.5, .56], a: .62, b: .8 }] }
const mantis: Model = {
  rig: crawler(mantisB), leaving: 'melt', edge: [[CLAW_TIP[0], [.06, -.1, 0], [.1, -.74, 0]], [CLAW_TIP[1], [.06, -.1, 0], [.1, -.74, 0]]],
  build(f) {
    legs(f, mantisB, shell, .05)
    f.on(BODY).ball(shell, [-.02, 0, 0], [.26, .15, .15]).bent(shell, [[.04, 0, 0], [.22, .22, 0], [.34, .46, 0], [.42, .68, 0]], [.13, .12, .115, .06], { round: 8 }).bent(plate, [[.0, .1, 0], [.15, .3, 0], [.27, .5, 0]], [.05, .1, .06], { round: 7, flat: .6 })
    f.on(TAIL).ball(belly, [-.34, .02, 0], [.46, .15, .17]).ball(shell, [-.34, .05, 0], [.5, .16, .19], { from: .5 }); bands(f, under, -.34, .03, [.46, .165, .17], 4)
    // Two scythes, folded in front of the chest until they are needed.
    f.both(s => { f.on(CLAW[s]).bent(shell, [[0, 0, 0], [.03, -.24, 0], [0, -.46, 0]], [.055, .075, .05], { round: 6 }); f.on(CLAW_TIP[s]).bent(shell, [[0, .03, 0], [.05, -.14, 0]], [.06, .06], { round: 6 }).plate(bone, [0, 0, 0], [[-.03, 0], [.09, 0], [.16, -.3], [.12, -.6], [-.02, -.82], [.03, -.5], [.02, -.24]], .045, { sharp: true }).fine(() => { for (let k = 0; k < 4; k++) f.rod(bone, [.1, -.12 - k * .12, 0], .018, 0, .09, { turn: [0, -1.4, 0], round: 4 }) }) })
    f.on(SNOUT).block(shell, [.05, .04, 0], [.2, .16, .26], { taper: [.6, 1.3], edge: .35 }); eyes(f, .07, .09, .13, .07, paint(0xffd24a, LAMP)); feelers(f, .42, .04); f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.06, -.05, .01], [.07, -.1, -.01]], [.022, .016, .004], { round: 4 }))
    f.both(s => f.on(WING[s]).plate(film, [0, 0, 0], [[.02, 0], [-.3, .1], [-.86, .04], [-.92, -.05], [-.5, -.1], [-.1, -.07]], .014, { turn: [0, 0, 1.25] }))
    f.only({ gear: 1 }, () => { f.on(BODY).rod(bone, [.3, .5, 0], .04, 0, .22, { turn: [0, 1, 0], round: 5 }).rod(bone, [.16, .3, 0], .04, 0, .2, { turn: [0, 1, 0], round: 5 }) }).only({ gear: 2 }, () => f.both(s => { f.on(CLAW_TIP[s]).block(plate, [.07, -.3, 0], [.03, .34, .06], { edge: .4 }) }))
  },
}
const bloaterB: Crawler = { bite: 'heave', high: .62, head: [.72, -.1, 0], tail: [-.1, .16, 0], jaw: [.12, -.06, .08], stride: .9, lift: .12, bob: .03, flat: .45, legs: [{ at: [.4, -.16, .4], foot: [.66, .82], a: .44, b: .58 }, { at: [0, -.18, .48], foot: [0, .96], a: .44, b: .58 }, { at: [-.42, -.16, .4], foot: [-.72, .84], a: .44, b: .58 }] }
const bloater: Model = {
  rig: crawler(bloaterB), leaving: 'melt', muzzle: [[TAIL, [.3, 1.0, 0]]],
  build(f) {
    legs(f, bloaterB, under, .1)
    f.on(BODY).ball(belly, [0, -.04, 0], [.8, .36, .56]).ball(shell, [.36, .02, 0], [.42, .32, .48], { from: .45 }).cap(plate, [.36, .02, 0], [.42, .32, .48], .76)
    // A sac as big as the rest of it, with a chimney.
    f.on(TAIL).ball(acid, [-.12, .3, 0], [.66, .52, .56], { round: 18 }).middle(() => { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.bent(belly, [[-.12 + Math.cos(a) * .6, .12, Math.sin(a) * .5], [-.12 + Math.cos(a) * .5, .56, Math.sin(a) * .42], [.1 + Math.cos(a) * .14, .84, Math.sin(a) * .13]], [.09, .05, .05], { round: 6 }) } }).turned(belly, [.12, .74, 0], [[.17, 0], [.13, .1], [.12, .2], [.17, .29], [.12, .28], [.08, .1]], { turn: [0, -.5, 0], round: 12 }).fine(() => { for (let k = 0; k < 7; k++) f.ball(paint(0xe8ff9c, GEM, .9), [-.3 + (k * .37 % .7), .55 + (k * .23 % .24), Math.sin(k * 2.1) * .32], [.07, .06, .07], { round: 7 }) })
    f.on(SNOUT).ball(shell, [.06, 0, 0], [.24, .17, .22]); eyes(f, .2, .07, .13, .045); f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.12, 0, .03], [.2, .02, -.03]], [.045, .03, .006], { round: 5 }))
    f.only({ gear: 2 }, () => { f.on(TAIL).both(() => f.rod(bone, [-.4, .56, .3], .07, 0, .32, { turn: [.6, .4, .6], round: 5 })) }).only({ rank: 3 }, () => { f.on(TAIL).ball(paint(0xdcff5a, LAMP), [.27, .95, 0], [.08, .06, .08], { round: 8 }) })
  },
}
const diggerB: Crawler = { bite: 'sweep', high: .58, head: [.74, .0, 0], tail: [-.66, .02, 0], jaw: [.26, -.02, .16], stride: 1.3, lift: .14, flat: .34, legs: [{ at: [.4, -.06, .34], foot: [.76, .72], a: .42, b: .52 }, { at: [0, -.08, .36], foot: [0, .8], a: .42, b: .52 }, { at: [-.4, -.06, .34], foot: [-.72, .72], a: .42, b: .52 }] }
const digger: Model = {
  rig: crawler(diggerB), leaving: 'melt',
  build(f) {
    legs(f, diggerB, rust, .11, 2)
    f.on(BODY).ball(under, [0, -.02, 0], [.74, .32, .42]); for (let k = 0; k < 4; k++) f.ball(k % 2 ? plate : rust, [.42 - k * .32, .04, 0], [.27, .36 - Math.abs(k - 1.5) * .03, .46 - Math.abs(k - 1.5) * .04], { from: .48, round: 14 })
    // Ridges like a drill all along the back, spades instead of jaws.
    f.middle(() => { for (let k = 0; k < 5; k++) f.rod(bone, [.5 - k * .26, .34 - Math.abs(k - 2) * .02, 0], .07, 0, .24, { turn: [0, .7, 0], round: 5 }) })
    f.on(SNOUT).turned(rust, [-.05, 0, 0], [[.3, 0], [.27, .16], [.16, .3], [.02, .38]], { turn: [0, -Math.PI / 2, 0], round: 12 }).middle(() => { for (let k = 0; k < 3; k++) f.hoop(bone, [.06 + k * .1, 0, 0], .28 - k * .06, .025, { turn: [0, .16, Math.PI / 2], round: 12 }) }); eyes(f, .1, .17, .2, .045)
    f.both(s => f.on(JAW[s]).plate(bone, [0, 0, 0], [[-.1, -.1], [.2, -.14], [.52, -.02], [.6, .1], [.3, .12], [-.08, .12]], .09, { sharp: true, turn: [0, 0, 1.35] })); f.on(TAIL).bent(rust, [[0, 0, 0], [-.24, .02, 0], [-.46, .12, 0]], [.24, .15, .02], { round: 8 })
    f.only({ gear: 1 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [.34 - k * .34, .1, .42], .055, 0, .26, { turn: [0, .4, 1.3], round: 5 }) }) }).only({ rank: 2 }, () => { f.on(SNOUT).ball(acid, [.34, 0, 0], [.07, .07, .07], { round: 8 }) })
  },
}
const stagB: Crawler = { bite: 'sweep', size: 1.85, high: .98, head: [.86, .08, 0], tail: [-.92, .04, 0], jaw: [.34, .04, .22], stride: 1.9, lift: .24, bob: .02, flat: .46, legs: [{ at: [.46, -.14, .46], foot: [.92, 1.06], a: .66, b: .96 }, { at: [0, -.16, .52], foot: [.02, 1.22], a: .66, b: .96 }, { at: [-.5, -.14, .46], foot: [-.94, 1.08], a: .66, b: .96 }] }
const stag: Model = {
  rig: crawler(stagB), leaving: 'melt', edge: [[JAW[0], [.3, .1, 0], [1.2, .2, -.1]], [JAW[1], [.3, .1, 0], [1.2, .2, .1]]],
  build(f) {
    legs(f, stagB, shell, .15, 3)
    f.on(BODY).ball(under, [0, -.06, 0], [1.0, .34, .6]).both(() => f.ball(shell, [-.24, -.02, .06], [.92, .72, .72], { from: .5, round: 20 })).both(() => f.cap(plate, [-.24, -.02, .06], [.92, .72, .72], .78, { round: 20 })); seam(f, [-.24, -.02, 0], [.92, .75, 0], -.92, .6, .035); f.ball(shell, [.56, .04, 0], [.42, .52, .68], { from: .44, round: 16 }).middle(() => f.both(() => f.ball(acid, [.5, .3, .56], [.1, .08, .08], { round: 8 })))
    f.on(SNOUT).ball(shell, [.12, .02, 0], [.42, .26, .5], { round: 14 }).both(() => f.rod(bone, [.1, .2, .26], .08, 0, .34, { turn: [.5, -.4, .4], round: 6 })); eyes(f, .36, .14, .36, .075); feelers(f, .6, .16)
    // Antlers for jaws.
    f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.34, .02, .24], [.76, .08, .26], [1.12, .14, .06], [1.3, .18, -.1]], [.14, .13, .1, .07, .012], { round: 8 }).bent(bone, [[.5, .05, .24], [.66, .06, .06], [.7, .07, -.06]], [.07, .05, .01], { round: 6 }).bent(bone, [[.98, .12, .14], [1.02, .2, -.02]], [.06, .01], { round: 5 }).middle(() => f.bent(plate, [[.05, .1, .02], [.36, .13, .25], [.66, .17, .26]], [.05, .06, .02], { round: 6 })))
    f.on(TAIL).ball(belly, [-.06, -.06, 0], [.3, .24, .42]).fine(() => f.both(() => f.ball(acid, [-.22, -.04, .16], [.07, .07, .07], { round: 7 })))
    f.only({ gear: 1 }, () => { f.on(BODY).both(() => { for (let k = 0; k < 4; k++) f.rod(bone, [.5 - k * .34, .46 - (k === 3 ? .1 : 0), .5], .08, 0, .42, { turn: [0, .3, .8], round: 6 }) }) }).only({ gear: 2 }, () => { f.on(SNOUT).bent(bone, [[.2, .24, 0], [.36, .5, 0], [.6, .66, 0]], [.1, .07, .01], { round: 6 }) })
  },
}
const broodB: Crawler = { bite: 'heave', high: .8, head: [.78, .3, 0], tail: [-.42, .04, 0], jaw: [.16, -.08, .08], stride: 1.1, lift: .14, bob: .03, flat: .5, legs: [{ at: [.52, -.1, .3], foot: [.82, .82], a: .54, b: .74 }, { at: [.2, -.12, .36], foot: [.24, .98], a: .54, b: .74 }, { at: [-.14, -.12, .36], foot: [-.34, .98], a: .54, b: .74 }] }
const brood: Model = {
  rig: crawler(broodB), leaving: 'melt', muzzle: [[SNOUT, [.3, 0, 0]]],
  build(f) {
    legs(f, broodB, shell, .085)
    f.on(BODY).ball(shell, [.2, .06, 0], [.56, .32, .38]).cap(plate, [.2, .06, 0], [.56, .32, .38], .74).bent(shell, [[.5, .12, 0], [.7, .26, 0], [.8, .32, 0]], [.22, .17, .12], { round: 8 })
    // A long sac full of eggs that one can see through the skin.
    f.on(TAIL).ball(belly, [-.62, .0, 0], [.92, .52, .56], { round: 18 }); bands(f, shell, -.62, 0, [.92, .53, .56], 5)
    f.middle(() => { for (let k = 0; k < 9; k++) { const x = -.1 - (k % 5) * .26, a = (k % 2 ? 1 : -1) * (.45 + (k * .37 % .5)); f.ball(acid, [x, Math.cos(a) * .47 * Math.sqrt(1 - ((x + .62) / .95) ** 2), Math.sin(a) * .52 * Math.sqrt(1 - ((x + .62) / .95) ** 2)], [.13, .11, .11], { round: 8 }) } })
    f.ball(shell, [-1.5, -.06, 0], [.16, .16, .18]).both(() => f.ball(acid, [-1.3, -.16, .16], [.12, .1, .1], { round: 8 }))
    // A crown on a small head: she is the mother of them all.
    f.on(SNOUT).ball(shell, [.08, .02, 0], [.22, .17, .19]); for (let k = -2; k <= 2; k++) f.rod(k ? bone : plate, [-.02, .12, k * .07], .035, 0, .36 - Math.abs(k) * .05, { turn: [0, .5, k * .3], round: 5 }); eyes(f, .22, .08, .1, .045); f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.1, -.02, .03], [.17, 0, -.03]], [.04, .028, .005], { round: 5 })); feelers(f, .4)
    f.both(s => f.on(WING[s]).plate(film, [-.1, .1, 0], [[0, 0], [-.3, .12], [-.8, .05], [-.7, -.08], [-.2, -.08]], .016, { turn: [.3, .3, 1.1] })); f.only({ gear: 2 }, () => { f.on(TAIL).both(() => { for (let k = 0; k < 3; k++) f.rod(bone, [-.2 - k * .4, .36, .3], .06, 0, .3, { turn: [0, .4, .8], round: 5 }) }) })
  },
}
const larvaB: Crawler = { bite: 'bite', high: .24, head: [.2, .02, 0], tail: [-.18, 0, 0], jaw: [.08, -.02, .04], stride: .7, lift: .1, bob: .03, flat: .14, legs: [{ at: [.08, -.04, .08], foot: [.2, .26], a: .16, b: .24 }, { at: [-.1, -.04, .08], foot: [-.2, .26], a: .16, b: .24 }] }
const larva: Model = {
  rig: crawler(larvaB), leaving: 'melt',
  build(f) {
    legs(f, larvaB, under, .03)
    f.on(BODY).ball(belly, [0, 0, 0], [.19, .12, .13], { round: 9 }).cap(plate, [0, 0, 0], [.19, .12, .13], .68, { round: 10 }); f.on(TAIL).ball(belly, [-.06, 0, 0], [.15, .1, .11], { round: 8 }).ball(acid, [-.17, .02, 0], [.07, .06, .06], { round: 7 })
    f.on(SNOUT).ball(rust, [.03, .01, 0], [.1, .09, .1], { round: 9 }); eyes(f, .09, .05, .05, .026); f.both(s => f.on(JAW[s]).bent(bone, [[0, 0, 0], [.07, 0, .02], [.11, 0, -.02]], [.02, .014, .003], { round: 4 }))
  },
}
const wasp: Model = {
  rig: flyer({ wing: { at: [.04, .1, .08], mid: [0, 0, .34], beat: .75, often: 5, held: .35 }, tail: [-.12, .02, 0], head: [.26, .04, 0], sting: true }), leaving: 'melt', muzzle: [[STERN, [-.34, -.52, 0]]],
  build(f) {
    f.on(HULK).ball(rust, [.04, 0, 0], [.2, .15, .15]).cap(plate, [.04, 0, 0], [.2, .15, .15], .7).fine(() => f.both(() => { for (let k = 0; k < 3; k++) f.bent(under, [[.1 - k * .09, -.1, .06], [.12 - k * .12, -.24, .16], [.02 - k * .12, -.36, .13]], [.02, .016, .005], { round: 4 }) }))
    f.on(NOSE).ball(rust, [.02, 0, 0], [.13, .11, .12]).both(() => f.ball(eye, [.07, .04, .07], [.05, .06, .04], { round: 7 })).fine(() => f.both(() => f.bent(under, [[.08, .08, .03], [.2, .16, .07], [.3, .12, .1]], [.012, .01, .004], { round: 4 }))).both(() => f.bent(bone, [[.1, -.04, .04], [.17, -.08, .02]], [.02, .004], { round: 4 }))
    // Striped, bent under the body, with a sting at the end.
    f.on(STERN).bent(rust, [[0, 0, 0], [-.2, -.02, 0], [-.38, -.14, 0], [-.42, -.34, 0]], [.05, .15, .15, .07], { round: 10 }).middle(() => { f.ball(plate, [-.21, -.02, 0], [.05, .158, .155], { round: 10 }).ball(plate, [-.37, -.14, 0], [.09, .12, .152], { round: 10 }) }).ball(acid, [-.42, -.3, 0], [.07, .07, .07], { round: 8 }).rod(bone, [-.42, -.32, 0], .026, 0, .24, { turn: [0, 2.85, 0], round: 5 })
    f.both(s => { f.on(PINION[s]).plate(film, [0, 0, .17], [[-.1, -.18], [.07, -.18], [.1, .18], [-.12, .18]], .01, { turn: [0, 0, Math.PI / 2] }); f.on(PINION_TIP[s]).plate(film, [0, 0, .17], [[-.12, -.18], [.1, -.18], [.06, .12], [-.04, .22], [-.14, .1]], .01, { turn: [0, 0, Math.PI / 2] }) }); f.only({ gear: 2 }, () => { f.on(HULK).both(() => f.rod(bone, [0, .1, .08], .03, 0, .18, { turn: [0, .5, .5], round: 5 })) })
  },
}
export const SWARM: Record<string, Model> = { stinger, shellback, popper, rhino, mantis, bloater, digger, stag, brood, wasp, larva }
