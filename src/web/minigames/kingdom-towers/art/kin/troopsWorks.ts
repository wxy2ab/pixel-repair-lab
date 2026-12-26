// What the kingdom's workshops send out: airships with their bombs, and the turret an engineer puts up in the middle of a fight.
import type { Model } from '../../scene/cast'
import { gadget, kick, sway, swell } from '../gadget'
import type { Kin } from '../kin'
import * as w from '../wear'
import type { Paint, Smith, Vec } from '../wear'
import { AHEAD, BLUE, cross, pennant, PI, sides } from './tack'

const { brass, cloth, copper, dyed, glass, gold, iron, lamp, leather, metal, oak, plain, skin, steel } = w
const deck = w.wood(0x8a643e, 0xa27a4e), plank = w.wood(0x6a4a30), rope = leather(0xb89c6c), shell = iron(0x3b3e47), dark = plain(0x1d1a1c), cream = cloth(0xcfc5ae)

// ---- airships ------------------------------------------------------------------------------------------------------------------
/** A bomb with its nose down: `r` is how fat it is. */
const bomb = (f: Smith, at: Vec, r: number, look: Paint = shell, trim: Paint = brass) => f.at(at, () => {
  f.turned(look, [0, 0, 0], [[0, -r * 1.25], [r * .62, -r * .95], [r, -r * .2], [r * .92, r * .45], [r * .42, r * 1.1], [r * .3, r * 1.3]], { round: 10 }); f.hoop(trim, [0, -r * .2, 0], r * 1.01, r * .09, { round: 10 })
  for (const a of [0, PI / 2]) f.at([0, r * 1.25, 0], [a, 0, 0], () => f.plate(trim, [0, 0, 0], [[-r * .75, r * .5], [-r * .3, -r * .3], [r * .3, -r * .3], [r * .75, r * .5]], r * .1))
})
/** Somebody at the rail: cap, goggles and a scarf in the wind. */
const mate = (f: Smith, at: Vec, coat: Paint, yaw = 0) => f.at(at, [yaw, 0, 0], () => {
  const s = skin(w.TAN); f.turned(coat, [0, 0, 0], [[.085, 0], [.1, .1], [.085, .2], [.04, .25]], { round: 9, wide: 1.25 }); f.ball(s, [.012, .335, 0], [.082, .092, .08], { round: 9 }); f.ball(leather(0x6a4630), [-.004, .355, 0], [.092, .09, .09], { round: 9, from: .46, turn: [0, .25, 0] })
  f.middle(() => { f.hoop(brass, [.0, .355, 0], .088, .012, { round: 9, turn: [0, .1, 0] }); sides(f, z => f.ball(glass(0xbcd6e2), [.078, .35, .035 * z], [.016, .024, .026], { round: 6 })) }); f.hoop(BLUE, [0, .25, 0], .062, .026, { round: 8 }); f.blade(BLUE, [-.05, .25, .02], [-.3, .28, .07], .06, .5)
  sides(f, z => f.bent(coat, [[0, .19, .09 * z], [.08, .1, .15 * z], [.17, .13, .12 * z]], [.034, .03, .026], { round: 6 })); f.middle(() => f.ball(s, [.02, .33, 0], [.1, .03, .03], { round: 6 }))
})
interface Craft { a?: Paint; b?: Paint; rib?: Paint; kind?: 'bombers' | 'fleet' | 'storm' }
const airship = (name: string, { a = BLUE, b = cream, rib = brass, kind }: Craft = {}): Model => {
  // Bones: 1 and 2 the propellers, 3 the rudder, 4 the bomb, 5 the flame, 6 the drum of rope.
  const lean = kind === 'fleet', fat = lean ? .82 : 1, L = lean ? 1.14 : 1, high = 1.42, W = .52
  const drop = (t: number) => { if (t < .42) return { y: Math.sin(t * 60) * .006 * (t / .42) }; if (t < .62) { const u = (t - .42) / .2; return { y: -u * u * 1.4, size: Math.max(.001, 1 - u ** 3) } } const u = Math.min(1, Math.max(0, (t - .7) / .26)); return { y: (1 - u) * .16, size: Math.max(.001, u) } }
  const rig = gadget([
    { at: [-.36, .3, W], idle: t => ({ roll: t * PI * 2 * 5 }) }, { at: [-.36, .3, -W], idle: t => ({ roll: -t * PI * 2 * 5 }) }, { at: [-.93 * L, high, 0], idle: t => ({ yaw: sway(t, .2) }) },
    { at: [.02, -.06, 0], fire: drop }, { at: [-.1, .66, 0], idle: t => ({ size: 1 + sway(t, .16, 0, 9) + sway(t, .09, .3, 5) }), fire: t => ({ size: swell(t, .5) }) }, { at: [-.3, .36, 0], idle: t => ({ pitch: t * PI * 2 }) },
  ], { upper: [4], waist: 0, frames: 90, middle: .9 })
  return { name, rig, tall: 2.3, fine: .6, build: f => {
    // The envelope: broad bands, a brass nose, ribs where they meet.
    const at = (x: number) => { const u = Math.min(1, Math.abs(x) / (x > 0 ? 1.04 : 1.1)); return Math.sqrt(Math.max(0, 1 - u ** 2.3)) * .64 * fat }, cuts = [-1.0, -.82, -.52, -.18, .18, .52, .8, 1.0], band = (f: Smith, look: Paint, k: number, by: number) => { const x0 = cuts[k], x1 = cuts[k + 1], xm = (x0 + x1) / 2; f.loft(look, [0, 0, 0], [x0, xm, x1].map(x => [x * L, 0, at(x) * by, at(x) * 1.03 * by]), { round: 16 }) }
    f.on(0); f.at([0, high, 0], () => {
      for (let k = 0; k < cuts.length - 1; k++) band(f, k % 2 ? a : b, k, 1)
      f.loft(rib, [0, 0, 0], [[.945 * L, 0, at(.945) * 1.05, at(.945) * 1.08], [.985 * L, 0, at(.985) * 1.1, at(.985) * 1.12], [1.05 * L, 0, .15 * fat, .15 * fat], [1.13 * L, 0, .05, .05]], { round: 16 }); f.middle(() => { for (const x of [-.52, -.18, .18, .52]) f.hoop(rib, [x * L, 0, 0], at(x) * 1.025, .014, { round: 16, turn: AHEAD }) })
      // Fins: two to the sides, one below. The rudder above them moves.
      for (const roll of [0, PI, -PI / 2]) f.at([-.86 * L, 0, 0], [0, 0, roll], () => { f.plate(a, [0, 0, 0], [[.22, .18], [-.02, .5], [-.3, .54], [-.24, .1]], .03, { turn: [0, 0, PI / 2] }); f.bent(rib, [[.22, 0, .18], [-.02, 0, .5], [-.3, 0, .54]], .017, { round: 5 }) })
      f.both(() => f.at([.0, .04, at(0) * 1.03], [-PI / 2, 0, .06], () => { f.hoop(rib, [.0, 0, 0], .2, .02, { round: 14, turn: AHEAD }); f.ball(kind === 'storm' ? dyed(0xb8b8b8) : b, [-.006, 0, 0], [.02, .19, .19], { round: 12 }); f.at([.012, 0, 0], () => cross(f, kind === 'storm' ? rib : a, .72, [.42, .34])) }))
    })
    // The boat below it, with a keel, a rail and ropes.
    f.loft(deck, [0, .2, 0], [[-.62, .1, .05, .1], [-.5, .03, .14, .2], [-.1, -.01, .19, .26], [.32, .02, .17, .2], [.62, .14, .05, .04]], { round: 10 }); f.block(plank, [-.04, .335, 0], [.92, .03, .4], { edge: .3, taper: [.9, .8] }); f.bent(plank, [[-.6, .24, 0], [-.3, .02, 0], [.2, .02, 0], [.62, .3, 0], [.72, .46, 0]], [.02, .03, .03, .03, .02], { round: 5 })
    f.both(() => { f.bent(rib, [[-.52, .46, .16], [-.1, .44, .25], [.32, .46, .19], [.6, .52, .04]], .017, { round: 5 }); for (const x of [-.44, -.1, .26]) { const z = x === -.1 ? .25 : .2; f.rod(plank, [x, .3, z], .014, .014, .16, { round: 5 }); f.bent(rope, [[x, .46, z], [x * 1.5, .92, at(x * 1.6) * .82]], .012, { round: 4 }) } })
    // A boiler with its pipe, and the flame that keeps all this in the air.
    f.rod(copper, [-.42, .35, 0], .1, .095, .24, { round: 10 }); f.ball(copper, [-.42, .59, 0], [.095, .06, .095], { round: 10, from: .5 }); f.hoop(rib, [-.42, .47, 0], .1, .014, { round: 10 }); f.bent(rib, [[-.42, .62, 0], [-.4, .72, 0], [-.3, .74, 0], [-.18, .66, 0], [-.1, .62, 0]], .022, { round: 6 }); f.turned(rib, [-.1, .56, 0], [[.03, 0], [.075, .06], [.08, .1]], { round: 9 })
    f.both(() => { f.pipe(plank, [-.36, .3, .18], .024, .02, .001, 5); f.at([-.36, .3, .16], [-PI / 2, 0, 0], () => f.pipe(rib, [0, 0, 0], .024, .02, W - .16, 6)) })
    mate(f, [.24, .34, .02], leather(0x7a5434)); f.sorts([1, 3, 4], () => mate(f, [-.16, .34, -.12], dyed(0xcfcfcf), 1.2))
    f.on(5).gem(lamp(0xd8903a), [0, .02, 0], .055, .26, { sides: 6, foot: .4 }).gem(lamp(0xf0cc78), [0, .02, 0], .03, .15, { sides: 5, foot: .4 }).mark('glow', [0, .1, 0])
    f.on(6).rod(rope, [0, 0, 0], .05, .05, .1, { round: 8, turn: [0, 0, PI / 2] })
    for (const k of [1, 2]) f.on(k).ball(rib, [.03, 0, 0], [.05, .038, .038], { round: 7 }).around(3, .1, (_, angle) => f.at([0, 0, 0], [0, 0, angle], () => { f.plate(kind === 'storm' ? copper : deck, [.0, 0, 0], [[-.02, .02], [-.052, .2], [.0, .27], [.045, .2], [.02, .02]], .014, { turn: [PI / 2 - .5, 0, 0] }); }))
    f.on(3).plate(a, [0, 0, 0], [[.1, .16], [-.04, .52], [-.34, .56], [-.3, .06], [-.1, .04]], .028).bent(rib, [[.1, .16, 0], [-.04, .52, 0], [-.34, .56, 0]], .016, { round: 5 })
    // What it carries.
    f.on(4).mark('muzzle', [0, -.2, 0]); if (kind === 'storm') { f.ball(glass(0x9ab8dc), [0, -.1, 0], [.15, .15, .15], { round: 11 }); f.gem(lamp(0xa9c4e8), [0, -.22, 0], .05, .24, { sides: 5 }); for (const roll of [0, PI / 2]) f.hoop(copper, [0, -.1, 0], .155, .012, { round: 12, turn: [roll, PI / 2, 0] }); f.rod(copper, [0, -.33, 0], .004, .02, .09, { round: 5 }) } else { bomb(f, [0, -.1, 0], kind === 'bombers' ? .165 : lean ? .11 : .135); f.middle(() => { f.ball(kind === 'bombers' ? cloth(0x9a4a34) : BLUE, [0, -.1, 0], [.139, .03, .139], { round: 10 }) }) }
    f.on(0).both(() => f.bent(rib, [[.02, .06, .06], [.02, -.02, .16], [.02, -.12, .15]], .014, { round: 5 }))
    if (kind === 'bombers') { f.both(() => { for (const x of [-.26, .3]) { bomb(f, [x, -.02, .24], .095); f.rod(rib, [x, .08, .24], .012, .012, .14, { round: 5 }) } }); f.at([0, high, 0], () => { band(f, metal(0x6b727c), 5, 1.035); band(f, metal(0x6b727c), 1, 1.035); f.middle(() => { for (const x of [.54, .78, -.8, -.54]) f.hoop(rib, [x * L, 0, 0], at(x) * 1.05, .018, { round: 16, turn: AHEAD }) }) }) }
    if (lean) f.both(() => { f.bent(deck, [[.1, .42, .24], [.0, .56, .7], [-.12, .72, 1.1]], [.022, .018, .01], { round: 5 }); f.sheet(cloth(0xc4bba6), [[[.1, .43, .26], [-.16, .4, .26], [-.42, .4, .28]], [[.02, .56, .66], [-.24, .5, .64], [-.46, .47, .58]], [[-.1, .71, 1.06], [-.24, .66, 1.0], [-.38, .62, .9]]], .01) })
    if (kind === 'storm') { f.at([0, high, 0], () => { for (const x of [-.35, .0, .35]) f.hoop(copper, [x, 0, 0], at(x) * 1.09, .024, { round: 16, turn: AHEAD }); for (const x of [-.35, 0, .35]) { f.rod(copper, [x, at(x), 0], .02, .006, .26, { round: 5 }); f.ball(lamp(0xa9c4e8), [x, at(x) + .28, 0], [.036, .036, .036], { round: 7 }) } }) }
    // It grows with its tower: more bombs, armour and a figurehead, gold, then flags and a lookout on top.
    if (kind !== 'bombers') f.rank(1, () => f.both(() => { for (const x of [-.22, .26]) { bomb(f, [x, .0, .25], .075); f.rod(rib, [x, .08, .25], .01, .01, .12, { round: 5 }) } }))
    f.rank(2, () => { f.at([0, high, 0], () => { band(f, metal(0x8f98a3), 6, 1.045); f.loft(gold, [0, 0, 0], [[.93 * L, 0, at(.93) * 1.09, at(.93) * 1.12], [.985 * L, 0, at(.985) * 1.18, at(.985) * 1.2], [1.06 * L, 0, .17 * fat, .17 * fat], [1.18 * L, 0, .03, .03]], { round: 16 }); f.hoop(gold, [.8 * L, 0, 0], at(.8) * 1.06, .02, { round: 16, turn: AHEAD }) }); f.bent(gold, [[.66, .42, 0], [.78, .6, 0], [.92, .62, 0], [1.0, .54, 0]], [.05, .06, .05, .012], { round: 7 }); f.both(() => { f.blade(gold, [.8, .6, .03], [.6, .78, .2], .12, .5); f.blade(gold, [.76, .54, .04], [.56, .6, .24], .1, .5) }) })
    f.rank(3, () => { f.at([0, high, 0], () => { f.bent(gold, [[.9 * L, at(.9), 0], [.5 * L, at(.5) + .05, 0], [0, at(0) + .06, 0], [-.5 * L, at(.52) + .05, 0]], [.01, .03, .034, .012], { round: 5 }); for (let k = 0; k < 5; k++) { const x = -.42 + k * .21; f.blade(gold, [x * L, at(x) * .99, 0], [(x - .12) * L, at(x) + .2, 0], .13, .4) } }) })
    f.rank(4, () => { f.at([0, high, 0], () => { f.turned(deck, [.1, at(.1) + .02, 0], [[.1, 0], [.14, .12]], { round: 9 }); mate(f, [.1, at(.1) + .04, 0], BLUE); pennant(f, oak, BLUE, [-.62 * L, at(.62) - .04, 0], .5, [.3, .46], gold, .2) }); f.both(() => f.drape(BLUE, [-.06, .42, .27], .5, .3, { turn: [PI / 2, 0, 0], folds: 2, deep: .02, tails: 4 })) })
  } }
}
/** What falls from it, by itself. */
const falling: Model = { name: 'balloon:bomb', rig: gadget([], { middle: 0 }), tall: .5, build: f => { bomb(f, [0, 0, 0], .16); f.mark('glow', [0, .28, 0]); f.middle(() => f.ball(BLUE, [0, 0, 0], [.165, .034, .165], { round: 10 })) } }

// ---- the engineer's turret ---------------------------------------------------------------------------------------------------------
/** Bones: 1 the head, 2 and 3 its barrels, 4 the drum, 5 the ring of teeth it turns on. */
const gunturret: Model = { name: 'gunturret', tall: 1.2, fine: .8, rig: gadget([
  { at: [0, .85, 0], idle: t => ({ yaw: sway(t, .07), pitch: sway(t, .02, .3) }), fire: t => ({ pitch: kick(t, .0, .05) }) }, { on: 1, at: [.16, .04, .075], fire: t => ({ x: kick(t, .02, -.13) }) }, { on: 1, at: [.16, .04, -.075], fire: t => ({ x: kick(Math.max(0, t - .06), .02, -.13) * (t > .94 ? (1 - t) / .06 : 1) }) },
  { on: 1, at: [-.02, .02, -.24], fire: t => ({ pitch: -Math.min(1, Math.max(0, (t - .45) / .4)) * PI / 3 }) }, { at: [0, .69, 0], idle: t => ({ yaw: t * PI * 2 }) },
], { upper: [1, 2, 3, 4], waist: .85, frames: 120, middle: .8 }), build: f => {
  const cast = iron(0x4c515a), plate = metal(0x828b97), eye = lamp(0x8fc0ea)
  // Three splayed legs with claws in the ground, a pedestal, a box of cartridges.
  f.on(0).turned(cast, [0, 0, 0], [[.3, .02], [.31, .1], [.2, .16], [.15, .34], [.17, .52], [.25, .6], [.25, .66]], { round: 13, crease: 1 }).hoop(brass, [0, .12, 0], .3, .022, { round: 13 }).hoop(brass, [0, .62, 0], .255, .02, { round: 13 })
  f.around(3, 1, (_, a) => f.at([0, 0, 0], [a, 0, 0], () => { f.bent(plate, [[.12, .46, 0], [.36, .42, 0], [.56, .1, 0]], [.05, .056, .046], { round: 7 }); f.ball(brass, [.36, .42, 0], [.068, .068, .068], { round: 8 }); f.block(cast, [.58, .04, 0], [.2, .08, .2], { edge: .3, taper: [.6, .7] }); f.middle(() => { for (const s of [-1, 1]) f.horn(cast, [[.62, .05, s * .07], [.71, .01, s * .1]], .03, { round: 5 }); f.bent(brass, [[.16, .22, 0], [.34, .28, 0], [.47, .22, 0]], .018, { round: 5 }) }) }))
  f.at([-.36, 0, .3], [.5, 0, 0], () => { f.block(deck, [0, .12, 0], [.26, .22, .2], { edge: .06 }); f.block(plate, [0, .12, 0], [.275, .035, .215], { edge: 0 }); f.middle(() => { for (let k = 0; k < 4; k++) f.rod(brass, [-.08 + k * .053, .22, .0], .02, .008, .07, { round: 6 }) }) }); f.middle(() => f.bent(brass, [[-.3, .24, .24], [-.26, .5, .3], [-.16, .74, .28], [-.06, .86, .22]], .026, { round: 5, flat: .5 }))
  f.on(5).hoop(steel, [0, 0, 0], .2, .03, { round: 14 }).around(10, .22, ([x, , z], a) => f.at([x, 0, z], [a, 0, 0], () => f.block(steel, [0, 0, 0], [.06, .05, .05], { edge: .1 })))
  // The head: a riveted housing behind a blue shield, one eye, a drum of shot.
  f.on(1).block(plate, [-.03, .04, 0], [.34, .24, .3], { edge: .2, taper: [.84, .84] }).rod(brass, [0, -.12, 0], .12, .1, .06, { round: 11 }).block(brass, [-.03, -.06, 0], [.36, .035, .32], { edge: .2 })
  f.at([.19, .06, 0], [0, .12, 0], () => { f.plate(BLUE, [0, 0, 0], [[-.27, .12], [-.2, .2], [.2, .2], [.27, .12], [.25, -.1], [.12, -.18], [-.12, -.18], [-.25, -.1]], .035, { turn: [PI / 2, 0, 0], edge: .2 }); f.bent(brass, [[.02, -.1, .25], [.02, .12, .27], [.02, .2, .2], [.02, .2, -.2], [.02, .12, -.27], [.02, -.1, -.25]], .014, { round: 5 }); f.at([.022, .12, 0], () => cross(f, brass, .34)) })
  f.rod(brass, [.02, .2, 0], .055, .06, .09, { round: 9 }).ball(eye, [.075, .245, 0], [.022, .034, .034], { round: 8 }).mark('glow', [.08, .245, 0]).ball(plate, [.02, .29, 0], [.064, .03, .064], { round: 9, from: .5 })
  f.rod(copper, [-.2, .0, .1], .045, .045, .2, { round: 8 }).ball(copper, [-.2, .2, .1], [.045, .03, .045], { round: 8, from: .5 }); f.middle(() => { f.ball(cream, [-.205, .1, -.05], [.012, .05, .05], { round: 8 }); f.hoop(brass, [-.212, .1, -.05], .05, .01, { round: 9, turn: AHEAD }); f.studs(brass, [.06, .15, .12], [-.15, .15, .12], 3, .014); f.studs(brass, [.06, .15, -.12], [-.15, .15, -.12], 3, .014) })
  for (const k of [2, 3]) { f.on(k).pipe(cast, [0, 0, 0], .038, .032, .48, 9).pipe(brass, [.42, 0, 0], .05, .05, .06, 9).ball(dark, [.482, 0, 0], [.006, .024, .024], { round: 6 }); f.middle(() => { for (const x of [.12, .2, .28]) f.hoop(cast, [x, 0, 0], .042, .012, { round: 8, turn: AHEAD }) }) } f.on(2).mark('muzzle', [.52, 0, -.075])
  f.on(4).rod(cast, [0, 0, -.05], .13, .13, .1, { round: 12, turn: [0, 0, PI / 2] }).hoop(brass, [0, 0, -.052], .13, .014, { round: 12, turn: [0, 0, PI / 2] }).hoop(brass, [0, 0, .052], .13, .014, { round: 12, turn: [0, 0, PI / 2] }); f.around(6, .08, ([x, , z]) => f.ball(brass, [x, z, -.055], [.024, .024, .014], { round: 6 }))
  f.rank(1, () => { for (const k of [2, 3]) f.on(k).pipe(cast, [0, -.085, 0], .03, .026, .4, 8).pipe(brass, [.35, -.085, 0], .038, .038, .05, 8) }); f.rank(2, () => f.on(1).both(() => { f.at([.12, .04, .3], [.75, 0, 0], () => { f.plate(BLUE, [0, 0, 0], [[-.13, .14], [.1, .17], [.13, -.1], [-.13, -.14]], .03, { turn: [PI / 2, 0, 0], edge: .2 }) }) }))
  f.rank(3, () => { f.on(1).block(cast, [-.12, .26, 0], [.24, .12, .3], { edge: .15 }); for (const z of [-.09, 0, .09]) { f.pipe(plate, [-.26, .27, z], .038, .038, .3, 8); f.horn(gold, [[.03, .27, z], [.13, .27, z]], .034, { round: 6 }) } }); f.rank(4, () => pennant(f.on(0), oak, BLUE, [-.18, .5, -.2], .8, [.2, .34], gold, .1))
} }

const balloon = airship('balloon')
export const WORKS: Kin = {
  balloon, airship: balloon, 'balloon:bombers': airship('balloon:bombers', { a: dyed(0x9a9a9a), b: leather(0xa58a62), rib: iron(0x6a6f78), kind: 'bombers' }), 'balloon:fleet': airship('balloon:fleet', { kind: 'fleet' }),
  'balloon:storm': airship('balloon:storm', { a: dyed(0x8c8c8c), b: cloth(0x8f9bb0), rib: copper, kind: 'storm' }), 'balloon:bomb': falling, gunturret,
}
