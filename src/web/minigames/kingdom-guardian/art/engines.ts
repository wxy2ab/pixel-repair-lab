// Whatever rolls or floats: the horde's siege engines and its airship, and the kingdom's balloons. A wheel turns as far as the road
// it covers, and every engine has one thing that strikes: a trunk on chains, a long arm, or somebody on the roof with a fire pot.
import { EMBER, paint, type Paint, type Vec } from '../../interstellar-defense/art/forge'
import { Pose, track, turn, wave } from '../../interstellar-defense/art/pose'
import { CONTACT as C, STROKES } from '../arms'
import { bits, loop, once, type Rig } from './moves'
import type { Smith } from './smith'
import { BLACK, BONE, BRASS, BROWN, DARK, GOLD, HORN, INK, IRON, IVORY, lamp, leather, LINEN, loose, type Model, OAK, panel, plain, skin, skull, star, STEEL, team, wood } from './wear'

const RUST = team(), BLUE = team(), FIRE = paint(0xff7a2a, EMBER, .2), OLD = wood(0x6b4a30), HIDE = leather(0x6a4630), PATCH = leather(0x86603f), ROPE = plain(0xb79f70, .2), POWDER = plain(0x2c2628, .5), GLOW = lamp(0xffb050)
/** Where an engine is in its work: how far the wheels have turned, whether it rolls, and its strike: down to -1 while it is wound up, 1 as it is let go. */
interface Work { t: number; roll: number; moving: number; strike: number; loaded: boolean }
interface Machine { bones: number; upper: readonly number[]; circle: number; high: number; beat?: number; falls?: 'belly'; pose(p: Pose, w: Work): void }
function machine({ bones, upper, circle, high, beat, falls, pose }: Machine): Rig {
  const at = (w: Work) => { const p = new Pose(bones); pose(p, w); return p }
  const rest = loop(24, t => at({ t, roll: 0, moving: 0, strike: 0, loaded: true })), go = loop(24, t => at({ t, roll: t * Math.PI * 2, moving: 1, strike: 0, loaded: true }))
  const strike = once(26, t => { const [k] = track(t, [[0, [0]], [C * .85, [-1]], [C, [1], 'i'], [C + .16, [.7], 'o'], [1, [0]]]); return at({ t: 0, roll: 0, moving: 0, strike: k, loaded: t < C || t > .9 }) })
  const clips: Rig['clips'] = { idle: rest, ready: rest, walk: go, run: go, charge: go, fly: once(1, () => at({ t: 0, roll: 0, moving: 0, strike: 0, loaded: false })) }; clips.reel = clips.limp = clips.prone = clips.fly
  for (const name of STROKES) clips[name] = strike
  return { bones, upper: bits(...upper), waist: [0, 0, 0], walk: circle, run: circle, size: 1, middle: high, flat: high * .4, falls: falls ?? 'side', beat: beat ? [beat, beat] : undefined, clips }
}
/** Four wheels, on bones 1 to 4. */
const rolling = (p: Pose, roll: number, x: readonly number[], z: number, r: number) => { [[x[0], z], [x[0], -z], [x[1], z], [x[1], -z]].forEach(([a, b], k) => { p.put(1 + k, [a, r, b], turn(0, -roll)) }) }
/** The frame shakes on a bad road. */
const shaken = (p: Pose, { t, moving, strike }: Work, high = 0) => { p.put(0, [-strike * .03, high + moving * Math.abs(wave(t * 3)) * .02, 0], turn(0, moving * wave(t * 2) * .012 - strike * .01, moving * wave(t * 3, .2) * .01)) }

function wheel(f: Smith, bone: number, r: number, side: 1 | -1, spike: Paint | null, look: Paint = OLD) {
  f.on(bone).at([0, 0, 0], [0, 0, Math.PI / 2 * side], () => {
    f.turned(look, [0, -.07, 0], [[r * .72, 0], [r * .96, 0], [r * .96, .14], [r * .72, .14], [r * .72, 0]], { round: 18, crease: .4 }); f.hoop(IRON, [0, 0, 0], r, .035, { round: 18, tall: 1.9 }); f.rod(look, [0, -.09, 0], r * .24, r * .24, .2, { round: 10 }); f.rod(IRON, [0, .06, 0], r * .17, r * .12, .1, { round: 9 }); if (spike) f.rod(spike, [0, .14, 0], r * .12, .002, .24, { round: 7 })
    for (let k = 0; k < 6; k++) f.at([0, 0, 0], [k / 6 * Math.PI * 2, 0, 0], () => { f.block(look, [r * .48, 0, 0], [r * .56, .07, .075], { edge: .2 }) }); f.fine(() => { for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; f.ball(IRON, [Math.cos(a) * r * .84, .075, Math.sin(a) * r * .84], [.022, .014, .022], { round: 6 }) } })
  })
}
/** Somebody small who works on it: legs and body on one bone, the arm that throws on another one. */
function crew(f: Smith, bone: number, [x, y, z]: Vec, yaw: number, { arm, tone = 0x9a6a50, cloth = RUST, kind = 'imp' }: { arm?: number; tone?: number; cloth?: Paint; kind?: 'imp' | 'man' } = {}) {
  const s = skin(tone); f.on(bone).at([x, y, z], [yaw, 0, 0], () => {
    f.both(() => { f.rod(leather(0x4a3426), [0, 0, .07], .05, .055, .2, { round: 7 }); f.ball(DARK, [.03, .02, .07], [.075, .035, .048], { round: 7 }) }); f.turned(cloth, [0, .16, 0], [[.13, 0], [.14, .06], [.13, .2], [.06, .29]], { round: 11, wide: 1.15 }); f.hoop(DARK, [0, .22, 0], .14, .02, { round: 11 })
    f.at([.03, .48, 0], () => {
      f.ball(s, [0, 0, 0], [.135, .125, .13], { round: 12 }); f.both(() => { f.ball(kind === 'man' ? INK : lamp(0xffb14a), [.118, .015, .05], [.02, .024, .022], { round: 7 }); if (kind === 'imp') f.at([0, .0, .11], [.3, 0, 1], () => { f.plate(s, [0, 0, 0], [[.04, -.02], [.01, .1], [-.05, .19], [-.04, -.01]], .02, { sharp: true }) }) })
      if (kind === 'imp') { f.ball(IRON, [-.01, .03, 0], [.14, .13, .136], { round: 11, from: .5, turn: [0, .15, 0] }); f.middle(() => { f.rod(BONE, [0, .13, 0], .024, .001, .09, { round: 5 }); f.both(() => { f.rod(BONE, [.11, -.05, .035], .012, .001, .05, { round: 5 }) }) }) } else { f.turned(STEEL, [0, .045, 0], [[.2, -.01], [.2, .004], [.135, .03], [.12, .09], [0, .13]], { round: 13 }); f.hoop(GOLD, [0, .072, 0], .135, .01, { round: 12 }) }
    })
    f.rod(s, [.06, .22, -.17], .034, .04, .19, { round: 7, turn: [0, .5, .5] }); if (arm === undefined) f.rod(s, [.1, .2, .18], .034, .04, .2, { round: 7, turn: [0, .5, -.5] })
  })
  // The arm hangs on its own bone, straight up from the shoulder.
  if (arm !== undefined) { f.on(arm).rod(s, [0, 0, 0], .042, .036, .26, { round: 7 }); f.ball(s, [0, .28, 0], [.045, .05, .045], { round: 7 }) }
}
const bomb = (f: Smith, at: Vec, r: number, spark = GLOW) => { f.ball(POWDER, at, [r, r, r], { round: 10 }); f.middle(() => { f.hoop(IRON, at, r, r * .12, { round: 11 }); f.rod(IRON, [at[0], at[1] + r * .9, at[2]], r * .3, r * .26, r * .28, { round: 7 }); f.ball(spark, [at[0], at[1] + r * 1.35, at[2]], [r * .24, r * .3, r * .24], { round: 6 }) }) }
const flag = (f: Smith, [x, y, z]: Vec, tall: number, look: Paint, mark: Paint, wide = .5) => { f.rod(OAK, [x, y, z], .026, .02, tall, { round: 6 }); f.ball(mark, [x, y + tall, z], [.045, .05, .045], { round: 7 }); f.hung(y + tall - .02, () => { f.plate(loose(look), [x - .02, y + tall - .06, z], [[0, 0], [-wide, -.05], [-wide * .74, -wide * .3], [-wide, -wide * .56], [0, -wide * .58]], .016) }) }

// ---- battering ram -------------------------------------------------------------------------------------
const RAM = { x: [1.02, -1.02], z: .86, r: .42, sling: [.85, -.85] }
const ram: Model = {
  rig: machine({ bones: 8, upper: [5, 6, 7], circle: RAM.r * Math.PI * 2, high: .9, pose(p, w) {
    shaken(p, w); rolling(p, w.roll, RAM.x, RAM.z, RAM.r); const far = (w.strike < 0 ? w.strike * .62 : w.strike * .95) + w.moving * wave(w.t) * .04, lift = 1.02 - Math.sqrt(Math.max(.05, 1.04 - far * far * .8))
    p.hang(5, 0, [far, .84 + lift, 0], turn(0, w.strike * .03)); RAM.sling.forEach((x, k) => { p.hang(6 + k, 0, [x, 1.78, 0], turn(0, Math.asin(Math.max(-.9, Math.min(.9, far / 1.02))))) })
  } }), chips: 'wood', loot: ['plank', 'wheel', 'wheel', 'plank', 'horned', 'plate'], breaks: true,
  build(f_) {
    const f = f_ as Smith; RAM.x.forEach((_, k) => { wheel(f, 1 + k * 2, RAM.r, 1, BONE); wheel(f, 2 + k * 2, RAM.r, -1, BONE) })
    f.on(0); f.both(() => { f.block(OAK, [.05, .52, .62], [3.1, .16, .16], { edge: .2 }); for (const x of [-1.3, 0, 1.4]) f.bent(OAK, [[x, .55, .66], [x, 1.25, .42], [x, 1.86, .02]], [.075, .07, .065], { round: 7 }) }); for (const x of [-1.35, -.1, 1.35]) f.block(OLD, [x, .5, 0], [.16, .13, 1.3], { edge: .2 }); for (const x of RAM.x) f.at([x, RAM.r, 0], [Math.PI / 2, 0, 0], () => { f.pipe(IRON, [-.86, 0, 0], .05, .05, 1.72, 8) }); f.pipe(OAK, [-1.6, 1.88, 0], .08, .08, 3.4, 8)
    // Hides and iron over the heads of whoever pushes, patched again and again.
    f.both(s => { for (let k = 0; k < 4; k++) f.at([-1.2 + k * .82, 1.42 + (k % 2) * .025, .53], [0, 0, .8], () => { const iron = (k + s) % 2 === 0; f.block(iron ? IRON : k % 2 ? HIDE : PATCH, [0, 0, 0], [.86, .06, 1.36], { edge: .25 }); f.middle(() => { if (iron) { for (const x of [-.36, .36]) for (const z of [-.55, 0, .55]) f.ball(BLACK, [x, .035, z], [.035, .025, .035], { round: 6 }); f.rod(BONE, [0, .02, .1], .06, .002, .3, { round: 7 }) } else { f.block(PATCH, [.12, .034, .22], [.36, .02, .36], { edge: .2, turn: [.3, 0, 0] }); f.block(HIDE, [-.16, .034, -.3], [.3, .02, .28], { edge: .2, turn: [-.2, 0, 0] }) } }); f.fine(() => { for (let q = 0; q < 6; q++) f.block(ROPE, [.42, .04, -.55 + q * .22], [.09, .016, .02], { turn: [.5, 0, 0] }) }) }) })
    f.both(() => { f.at([.05, .74, .74], [0, 0, 0], () => { for (const x of [-1.05, -.35, .35, 1.05]) f.at([x, 0, 0], [0, 0, Math.PI / 2], () => { f.turned(x < 0 ? OLD : RUST, [0, 0, 0], [[.3, 0], [.3, .03], [.12, .07], [0, .08]], { round: 14 }); f.hoop(IRON, [0, .015, 0], .3, .024, { round: 14 }); f.rod(BONE, [0, .06, 0], .05, .002, .16, { round: 6 }) }) }) }); skull(f, BONE, [1.92, 1.72, 0], 1.7, GLOW); f.both(() => { f.bent(HORN, [[1.86, 1.85, .22], [1.8, 1.98, .5], [1.9, 2.18, .66], [2.02, 2.34, .62]], [.09, .075, .045, .004], { round: 8 }) })
    flag(f, [-1.5, 1.86, .1], 1.05, RUST, BONE, .62); RAM.sling.forEach((_, k) => { f.on(6 + k).both(() => { f.rod(IRON, [0, -.98, .14], .022, .022, .98, { round: 5 }); f.middle(() => { for (let q = 0; q < 6; q++) f.ball(IRON, [0, -.12 - q * .15, .14], [.034, .05, .034], { round: 6 }) }) }) })
    f.on(5).pipe(OLD, [-1.7, 0, 0], .19, .22, 3.7, 12); f.middle(() => { for (const x of [-1.5, -.8, 0, .8, 1.5]) f.at([x, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(IRON, [0, 0, 0], .215, .03, { round: 13 }) }) })
    f.block(IRON, [2.18, 0, 0], [.7, .52, .5], { edge: .35, taper: [.8, .8] }); f.block(BLACK, [2.56, -.06, 0], [.34, .34, .36], { edge: .4 }); f.rod(STEEL, [2.68, -.04, 0], .13, .02, .36, { round: 8, turn: [0, -Math.PI / 2, 0] }); f.both(() => { f.bent(HORN, Array.from({ length: 10 }, (_, k): Vec => { const a = 1.2 + k * .62, r = .31 - k * .014; return [2.02 + Math.cos(a) * r, .02 + Math.sin(a) * r, .2 + Math.min(.36, k * .07)] }), Array.from({ length: 10 }, (_, k) => k ? .13 - k * .0133 : .05), { round: 9 }); f.ball(GLOW, [2.38, .15, .2], [.07, .05, .05], { round: 8 }) })
  },
}

// ---- siege wagon ---------------------------------------------------------------------------------------
const WAGON = { x: [1.15, -1.15], z: 1.06, r: .46 }, THROWERS: readonly [Vec, number][] = [[[.62, 1.98, .32], .1], [[-.5, 1.98, -.34], -.15]]
const wagon: Model = {
  rig: machine({ bones: 11, upper: [5, 6, 7, 8, 9, 10], circle: WAGON.r * Math.PI * 2, high: 1.1, pose(p, w) {
    shaken(p, w); rolling(p, w.roll, WAGON.x, WAGON.z, WAGON.r); const k = w.strike
    THROWERS.forEach(([at, yaw], i) => { const b = 5 + i * 3; p.hang(b, 0, [at[0], at[1] + Math.abs(wave(w.t, i * .4)) * .02 - Math.max(0, -k) * .05, at[2]], turn(yaw, -k * .24)); p.hang(b + 1, b, [.02, .36, .17], turn(0, .25 - (k < 0 ? k * -1.5 * -1 : k * 1.7))); if (w.loaded) p.hang(b + 2, b + 1, [0, .36, 0], turn(0, 0)); else p.put(b + 2, [0, -60, 0]) })
  } }), chips: 'wood', loot: ['plank', 'wheel', 'plate', 'wheel', 'round', 'plank', 'ember'], breaks: true,
  build(f_) {
    const f = f_ as Smith; WAGON.x.forEach((_, k) => { wheel(f, 1 + k * 2, WAGON.r, 1, IRON); wheel(f, 2 + k * 2, WAGON.r, -1, IRON) })
    f.on(0).block(OLD, [0, .62, 0], [3.5, .2, 1.7], { edge: .15 }); f.both(() => { for (let k = 0; k < 7; k++) f.block(k % 2 ? OAK : OLD, [-1.5 + k * .5, 1.24, .87 - (k % 2) * .015], [.48, 1.12, .09], { edge: .15 }); f.block(IRON, [0, .8, .93], [3.5, .12, .05], { edge: .2 }); f.block(IRON, [0, 1.68, .93], [3.5, .12, .05], { edge: .2 }); f.fine(() => { for (let k = 0; k < 12; k++) for (const y of [.8, 1.68]) f.ball(BLACK, [-1.6 + k * .29, y, .96], [.03, .03, .02], { round: 6 }) }); f.middle(() => { for (const x of [-1, -.0, 1]) { f.block(INK, [x, 1.42, .92], [.24, .13, .06]); f.block(GLOW, [x, 1.42, .905], [.2, .09, .06]) } }); for (const x of [-1.25, -.5, .25, 1]) f.at([x, 1.12, .96], [0, 0, Math.PI / 2], () => { f.turned(x === .25 || x === -1.25 ? RUST : OLD, [0, 0, 0], [[.25, 0], [.25, .03], [.1, .07], [0, .08]], { round: 13 }); f.hoop(IRON, [0, .015, 0], .25, .022, { round: 13 }); f.ball(IRON, [0, .07, 0], [.07, .05, .07], { round: 8 }) }) })
    for (const x of [-1.74, 1.74]) f.block(OAK, [x, 1.2, 0], [.09, 1.1, 1.66], { edge: .15 }); f.block(IRON, [0, 1.84, 0], [3.6, .1, 2.0], { edge: .2 }); f.middle(() => { for (const x of [-1.2, -.4, .4, 1.2]) f.block(BLACK, [x, 1.9, 0], [.1, .03, 2.0], { edge: .2 }) }); f.both(() => { for (let k = 0; k < 6; k++) f.block(k % 2 ? OAK : IRON, [-1.5 + k * .6, 2.05, .95], [.36, .34, .08], { edge: .2 }); f.middle(() => { for (const x of [-1.2, -.6, 0, .6, 1.2]) f.rod(BONE, [x, 1.98, .98], .04, .002, .34, { round: 6, turn: [0, 0, .9] }) }) })
    // The prow: a boar's head of iron with stakes all around.
    f.block(IRON, [1.98, .98, 0], [.5, .62, .9], { edge: .3, taper: [.8, .8] }); f.block(BLACK, [2.3, .86, 0], [.36, .34, .46], { edge: .35 }); f.both(() => { f.bent(HORN, [[2.1, .74, .26], [2.42, .68, .42], [2.6, .94, .44], [2.54, 1.2, .38]], [.08, .07, .045, .004], { round: 8 }); f.ball(GLOW, [2.2, 1.12, .24], [.06, .045, .05], { round: 8 }); f.rod(OAK, [1.76, .74, .66], .06, .004, .72, { round: 7, turn: [.25, -1.3, 0] }); f.rod(OAK, [1.76, 1.2, .74], .06, .004, .66, { round: 7, turn: [.35, -1.2, 0] }) }); f.middle(() => { f.both(() => { f.ball(INK, [2.49, .88, .08], [.03, .04, .04], { round: 7 }) }) })
    f.at([-1.3, 1.9, .5], () => { f.turned(IRON, [0, 0, 0], [[.12, 0], [.2, .1], [.22, .22], [.18, .22]], { round: 12 }); f.ball(FIRE, [0, .24, 0], [.17, .14, .17], { round: 9 }) }); f.middle(() => { for (const [x, z] of [[.05, .55], [.2, .42], [1.3, -.5], [1.42, -.3]]) f.turned(PATCH, [x, 1.9, z], [[.05, 0], [.1, .07], [.08, .15], [.05, .18]], { round: 9 }) }); flag(f, [-1.62, 1.88, -.6], 1.15, RUST, BONE, .66); flag(f, [-1.62, 1.88, .82], 1, RUST, BONE, .56); f.hung(1.6, () => { f.both(() => { f.plate(loose(RUST), [-.12, 1.66, .985], [[-.18, 0], [.18, 0], [.18, -.62], [0, -.78], [-.18, -.62]], .02); f.middle(() => { f.plate(loose(BONE), [-.12, 1.3, 1], star(5, .13, .055), .02) }) }) })
    THROWERS.forEach((_, i) => { const b = 5 + i * 3; crew(f, b, [0, 0, 0], 0, { arm: b + 1 }); f.on(b + 2).turned(PATCH, [0, -.08, 0], [[.06, 0], [.12, .08], [.1, .17], [.06, .2]], { round: 10 }); f.ball(FIRE, [0, .13, 0], [.08, .09, .08], { round: 7 }) })
  },
}

// ---- catapult ------------------------------------------------------------------------------------------
const CAT = { x: [.86, -.86], z: .9, r: .4 }
const catapult: Model = {
  rig: machine({ bones: 11, upper: [5, 6, 7, 8, 9, 10], circle: CAT.r * Math.PI * 2, high: .9, pose(p, w) {
    shaken(p, w); rolling(p, w.roll, CAT.x, CAT.z, CAT.r); const k = w.strike, a = k < 0 ? 2.72 + k * -.12 : 2.72 - k * 1.5
    p.hang(5, 0, [.18, .74, 0], turn(0, a)); if (w.loaded) p.hang(6, 5, [1.72, .13, 0]); else p.put(6, [0, -60, 0])
    // Two of them turn the winch, all the harder while it is being wound.
    const pull = wave(w.t * 2) * .5 + Math.min(0, k) * wave(-k * 3) * .4; for (const s of [0, 1]) { const z = s ? -1 : 1, b = 7 + s * 2; p.hang(b, 0, [-1.12, .62, .5 * z], turn(-.25 * z, -.1 + pull * .12)); p.hang(b + 1, b, [.02, .36, .17], turn(0, -.9 + pull * .5)) }
  } }), chips: 'wood', loot: ['plank', 'wheel', 'plank', 'wheel', 'stone', 'plank'], breaks: true,
  build(f_) {
    const f = f_ as Smith; CAT.x.forEach((_, k) => { wheel(f, 1 + k * 2, CAT.r, 1, null); wheel(f, 2 + k * 2, CAT.r, -1, null) })
    f.on(0).both(() => { f.block(OAK, [-.08, .56, .56], [2.9, .2, .18], { edge: .2 }); f.bent(OAK, [[.9, .6, .56], [.62, 1.3, .5], [.42, 1.98, .46]], [.1, .09, .085], { round: 7 }); f.bent(OAK, [[-.32, .6, .56], [.06, 1.3, .5], [.3, 1.98, .46]], [.1, .09, .085], { round: 7 }); f.middle(() => { f.block(IRON, [.36, 1.96, .46], [.26, .18, .2], { edge: .3 }); for (const [x, y] of [[.72, 1.05], [-.1, 1.05]]) f.at([x, y, .53], [0, x > 0 ? -.35 : .35, 0], () => { f.hoop(ROPE, [0, 0, 0], .105, .03, { round: 9 }) }) }) })
    for (const x of [-1.45, -.7, 1.3]) f.block(OLD, [x, .52, 0], [.17, .16, 1.24], { edge: .2 }); f.block(OLD, [-1.1, .6, 0], [.9, .06, 1.2], { edge: .15 }); f.at([.36, 2, 0], [Math.PI / 2, 0, 0], () => { f.pipe(OAK, [-.56, 0, 0], .09, .09, 1.12, 9); f.pipe(HIDE, [-.26, 0, 0], .15, .15, .52, 10) }); for (const x of CAT.x) f.at([x, CAT.r, 0], [Math.PI / 2, 0, 0], () => { f.pipe(IRON, [-.9, 0, 0], .05, .05, 1.8, 8) })
    // Ropes twisted until they scream: that is where the force comes from.
    f.at([.18, .74, 0], [Math.PI / 2, 0, 0], () => { f.pipe(ROPE, [-.54, 0, 0], .17, .13, .4, 11); f.pipe(ROPE, [.14, 0, 0], .13, .17, .4, 11); f.middle(() => { for (const x of [-.48, -.36, -.24, .24, .36, .48]) f.at([x, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(DARK, [0, 0, 0], .16, .016, { round: 11 }) }) }) }); f.at([-.78, .74, 0], [Math.PI / 2, 0, 0], () => { f.pipe(OAK, [-.6, 0, 0], .09, .09, 1.2, 9); f.pipe(ROPE, [-.2, 0, 0], .125, .125, .4, 10); f.middle(() => { for (const x of [-.62, .6]) for (const a of [0, 1.57]) f.at([x, 0, 0], [0, 0, a], () => { f.rod(IRON, [0, -.24, 0], .02, .02, .48, { round: 6 }) }) }) })
    f.both(() => { f.rod(OAK, [1.36, .55, .4], .065, .004, .8, { round: 7, turn: [.2, -1.05, 0] }); f.rod(OAK, [1.36, .5, .02], .055, .004, .74, { round: 7, turn: [.08, -1.2, 0] }) }); skull(f, BONE, [1.44, .78, 0], 1.05, GLOW); for (const [x, y, z, k] of [[-1.36, .78, .1, .15], [-1.3, .77, -.22, .14], [-1.38, .98, -.06, .13]]) f.rock(plain(0x7d7770, .15), [x, y, z], [k, k, k], Math.round(k * 900 + x * 10), { rough: .14 }); flag(f, [.36, 2.06, .5], .8, RUST, BONE, .5); flag(f, [.36, 2.06, -.5], .8, RUST, BONE, .5)
    f.on(5).block(OAK, [.72, 0, 0], [1.9, .15, .17], { edge: .25, taper: [1, .8] }); f.middle(() => { for (const x of [.2, .7, 1.2]) f.block(IRON, [x, 0, 0], [.09, .18, .2], { edge: .2 }) }); f.at([1.72, .05, 0], [0, 0, 0], () => { f.turned(IRON, [0, 0, 0], [[.08, -.02], [.24, .04], [.3, .16], [.27, .16], [.2, .06]], { round: 14 }) })
    f.on(6).rock(plain(0x857d74, .15), [0, .06, 0], [.23, .22, .23], 91, { rough: .14 }); f.middle(() => { f.ball(FIRE, [.02, .1, 0], [.16, .17, .16], { round: 8 }) }); for (const s of [0, 1]) crew(f, 7 + s * 2, [0, 0, 0], 0, { arm: 8 + s * 2, tone: s ? 0x8d5b48 : 0x9a6a50 })
  },
}

// ---- airship -------------------------------------------------------------------------------------------
const airship: Model = {
  rig: machine({ bones: 5, upper: [], circle: 1.4, high: 1.5, beat: .5, falls: 'belly', pose(p, { t, moving, strike }) {
    p.put(0, [0, wave(t) * .07 + strike * .04, 0], turn(0, wave(t, .2) * .03 - moving * .03, wave(t, .1) * .035)); for (const s of [0, 1]) p.hang(1 + s, 0, [-1.12, .86, .74 * (s ? -1 : 1)], turn(0, 0, t * Math.PI * 2 * 5 * (s ? -1 : 1))); p.hang(3, 0, [-1.62, 2.02, 0], turn(wave(t, .3) * .3)); p.hang(4, 0, [.86, .66, .0], turn(wave(t) * .4, 0))
  } }), chips: 'wood', loot: ['plank', 'plate', 'ember', 'plank', 'gear', 'horned'],
  build(f_) {
    const f = f_ as Smith, SKIN_ = leather(0x8a5a40), DARKER = leather(0x6b4432), WHITE = plain(0xe8dcc0, .25)
    f.on(0).ball(SKIN_, [0, 2.02, 0], [1.72, .74, .78], { round: 22 }); for (const [x, r] of [[-1.25, .52], [-.65, .7], [0, .765], [.65, .7], [1.2, .55]]) f.at([x, 2.02, 0], [0, -Math.PI / 2, 0], () => { f.hoop(x === 0 ? IRON : DARKER, [0, 0, 0], r, .045, { round: 20 }) }); f.both(() => { f.middle(() => { for (const y of [-.3, .3]) f.bent(ROPE, [[-1.5, 2.02 + y * .5, .3], [-.8, 2.02 + y, .66], [0, 2.02 + y * 1.1, .74], [.8, 2.02 + y, .66], [1.5, 2.02 + y * .5, .3]], .018, { round: 5 }) }) })
    // A face to frighten whoever looks up: teeth, and eyes that burn.
    f.both(() => { f.at([1.17, 2.33, .43], [.55, .2, -.55], () => { f.ball(WHITE, [0, 0, 0], [.09, .16, .2], { round: 11 }); f.ball(GLOW, [.06, -.01, -.03], [.05, .09, .1], { round: 9 }); f.ball(INK, [.1, -.01, -.03], [.02, .06, .035], { round: 7 }); f.block(IRON, [.05, .15, .0], [.12, .06, .46], { edge: .3, turn: [0, 0, -.35] }) }); f.bent(HORN, [[.86, 2.52, .36], [.94, 2.84, .62], [1.14, 3.1, .66], [1.36, 3.18, .6]], [.11, .09, .055, .004], { round: 9 }) })
    for (let k = -4; k <= 4; k++) { const a = k * .27, x = 1.67 * Math.cos(a), z = .755 * Math.sin(a); f.at([x, 1.86 + Math.abs(k) * .012, z], [Math.atan2(Math.sin(a) / .755, Math.cos(a) / 1.67), 0, 0], () => { panel(f, WHITE, [0, 0, 0], [[-.085, .06], [.085, .06], [.07, 0], [0, k % 2 ? -.2 : -.15], [-.07, 0]], .05, { edge: .012 }) }) }
    f.middle(() => { for (let k = 0; k < 6; k++) f.at([.9 - k * .42, 2.72 - Math.abs(k - 2) * .035, 0], [0, .3, 0], () => { f.rod(IRON, [0, 0, 0], .07, .002, .26, { round: 7 }) }) })
    for (const [turn_, y] of [[0, .62], [1.35, 0], [-1.35, 0]] as const) f.at([-1.4, 2.02, 0], [0, 0, turn_], () => { f.plate(RUST, [0, 0, 0], [[.5, .4], [-.14, .98 + y * .1], [-.42, .9], [-.3, .3]], .05); f.middle(() => { f.bent(IRON, [[.46, .42, 0], [-.14, 1, 0], [-.42, .92, 0]], .03, { round: 6 }) }) })
    // The boat.
    f.at([0, .62, 0], () => { f.block(OAK, [0, .06, 0], [1.9, .4, .74], { edge: .3, taper: [1.12, 1.2] }); f.block(OLD, [0, -.16, 0], [1.5, .14, .5], { edge: .35 }); f.block(IRON, [0, .28, 0], [2.16, .06, .92], { edge: .3 }); f.both(() => { f.middle(() => { for (const x of [-.62, -.1, .42]) { f.block(INK, [x, .08, .4], [.2, .17, .06]); f.block(GLOW, [x, .08, .392], [.15, .12, .06]) } }); f.at([.72, .12, .36], [.25, 0, 0], () => { f.pipe(IRON, [0, 0, 0], .09, .075, .42, 9); f.middle(() => { f.at([.4, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(BRASS, [0, 0, 0], .08, .022, { round: 9 }) }) }) }); for (const x of [-.8, .0, .8]) f.bent(ROPE, [[x, .28, .42], [x * 1.05, .7, .54], [x * 1.1, 1.02, .5]], .02, { round: 5 }) }); f.block(IRON, [1.14, .1, 0], [.36, .26, .4], { edge: .35, taper: [.6, .6] }) })
    f.both(() => { f.at([-1.0, .86, .62], [0, 0, 0], () => { f.pipe(IRON, [-.24, 0, .06], .13, .11, .5, 10); f.block(OAK, [0, 0, -.12], [.12, .08, .32], { edge: .2 }) }) }); f.rod(IRON, [-.62, .88, 0], .1, .09, .42, { round: 9 }); f.ball(FIRE, [-.62, 1.32, 0], [.09, .08, .09], { round: 7 }); f.both(() => { for (const x of [-.42, .02, .46]) bomb(f, [x, .3, .16], .145) }); flag(f, [-.98, .9, .0], .5, RUST, BONE, .4); f.hung(.9, () => { f.both(() => { f.plate(loose(RUST), [.12, .92, .47], [[-.2, 0], [.2, 0], [.2, -.36], [0, -.5], [-.2, -.36]], .018); f.middle(() => { f.plate(loose(BONE), [.12, .72, .485], star(5, .11, .045), .018) }) }) })
    for (const s of [0, 1]) { f.on(1 + s); for (const a of [0, 2.09, 4.19]) f.at([-.3, 0, 0], [0, 0, a], () => { f.plate(BRASS, [0, 0, 0], [[-.03, .04], [.03, .04], [.05, .42], [-.05, .4]], .11, { edge: .2, turn: [.5, 0, 0] }) }); f.ball(IRON, [-.3, 0, 0], [.1, .07, .07], { round: 8 }) }
    f.on(3).plate(RUST, [0, 0, 0], [[0, .3], [-.44, .42], [-.5, -.36], [0, -.26]], .04); f.middle(() => { f.block(IRON, [-.02, .02, 0], [.05, .62, .06], { edge: .2 }) }); crew(f, 4, [0, 0, 0], 0, {}); f.on(4).at([.05, .52, 0], () => { f.middle(() => { f.at([.12, .02, 0], [0, -Math.PI / 2, 0], () => { f.both(() => { f.hoop(BRASS, [0, 0, .052], .036, .012, { round: 9 }) }) }) }) })
  },
}

// ---- the kingdom's balloon -----------------------------------------------------------------------------
const balloon: Model = {
  rig: machine({ bones: 3, upper: [], circle: 1, high: .8, beat: .42, falls: 'belly', pose(p, { t, moving, strike }) { p.put(0, [0, wave(t) * .05, 0], turn(0, -moving * .05 + wave(t, .2) * .03, wave(t, .1) * .05)); p.hang(1, 0, [0, .56, 0], turn(wave(t, .3) * .1, wave(t, .4) * .07 + strike * .1, wave(t) * .07)); p.hang(2, 1, [.02, -.4, 0], turn(wave(t) * .7, 0)) } }), chips: 'cloth', loot: ['plank', 'ember', 'hat', 'plank'],
  build(f_) {
    const f = f_ as Smith, IVORY_ = team(0xffffff), white = { ...IVORY, gloss: .1 }, plated = f.calling === 2, kegs = f.calling === 1, trim = f.gear > 1 ? GOLD : BRASS
    f.at([0, .27, 0], () => {
      f.on(0).turned(BLUE, [0, .62, 0], [[.12, 0], [.24, .12], [.42, .34], [.5, .56], [.46, .78], [.3, .94], [0, 1.0]], { round: 22 }); for (let k = 0; k < 6; k++) f.at([0, .62, 0], [k / 6 * Math.PI * 2, 0, 0], () => { f.bent(white, [[.235, .1, 0], [.425, .33, 0], [.503, .56, 0], [.462, .78, 0], [.3, .94, 0], [.03, 1.0, 0]], [.05, .085, .1, .09, .06, .02], { round: 6, flat: .18, up: [1, 0, 0] }) }); f.hoop(trim, [0, 1.16, 0], .502, .024, { round: 22 }); f.hoop(trim, [0, .63, 0], .13, .02, { round: 14 }); f.gem(trim, [0, 1.6, 0], .035, .16)
      f.at([.5, 1.2, 0], () => { panel(f, trim, [0, 0, 0], star(4, .2, .07), .024); f.middle(() => { f.gem(gemBlue, [.016, 0, 0], .045, .1, { turn: [0, -Math.PI / 2, 0] }) }) }); f.middle(() => { for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2; f.bent(ROPE, [[Math.cos(a) * .505, 1.16, Math.sin(a) * .505], [Math.cos(a) * .4, .86, Math.sin(a) * .4], [Math.cos(a) * .19, .13, Math.sin(a) * .19]], .008, { round: 4 }) } }); f.hung(1.12, () => { for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; f.at([Math.cos(a) * .505, 1.14, Math.sin(a) * .505], [a, 0, 0], () => { panel(f, loose(k % 2 ? IVORY_ : BLUE), [0, 0, 0], [[-.12, 0], [.12, 0], [0, -.17]], .012) }) } })
      if (plated) { f.both(() => { for (const a of [.75, 2.3]) f.at([0, .62, 0], [a, 0, 0], () => { f.bent(STEEL, [[.36, .24, 0], [.53, .56, 0], [.47, .84, 0]], [.09, .16, .1], { round: 7, flat: .16, up: [1, 0, 0] }); for (const [r, y] of [[.44, .34], [.55, .56], [.51, .76]]) f.ball(GOLD, [r, y, 0], [.025, .025, .025], { round: 6 }) }) }); f.at([0, 1.5, 0], () => { f.ball(STEEL, [0, 0, 0], [.34, .15, .34], { round: 16, from: .5 }) }) }
    })
    f.ball(FIRE, [0, .92, 0], [.07, .1, .07], { round: 7 }); f.rod(BRASS, [0, .78, 0], .05, .035, .1, { round: 8 }); f.on(1).turned(wood(0xb58a54), [0, -.42, 0], [[0, 0], [.17, 0], [.2, .12], [.215, .24], [.19, .24]], { round: 14 }); for (const y of [-.36, -.28]) f.middle(() => { f.hoop(BROWN, [0, y, 0], .196, .012, { round: 14 }) }); f.hoop(trim, [0, -.18, 0], .21, .024, { round: 14 }); f.hung(-.2 + .2, () => { for (let k = 0; k < 4; k++) f.at([Math.cos(k * 1.57 + .78) * .222, -.19, Math.sin(k * 1.57 + .78) * .222], [k * 1.57 + .78, 0, 0], () => { panel(f, loose(BLUE), [0, 0, 0], [[-.07, 0], [.07, 0], [.07, -.13], [0, -.18], [-.07, -.13]], .012) }) })
    const many = kegs ? 6 : 4; for (let k = 0; k < many; k++) { const a = k / many * Math.PI * 2 + .4, x = Math.cos(a) * .27, z = Math.sin(a) * .27; if (kegs) { f.at([x, -.52, z], () => { f.turned(OAK, [0, 0, 0], [[0, 0], [.055, 0], [.075, .09], [.055, .18], [0, .18]], { round: 9 }); f.middle(() => { f.hoop(IRON, [0, .05, 0], .07, .01, { round: 9 }); f.hoop(IRON, [0, .13, 0], .07, .01, { round: 9 }) }); f.ball(GLOW, [0, .22, 0], [.02, .03, .02], { round: 6 }) }) } else bomb(f, [x, -.38, z], .075) }
    f.middle(() => { for (const a of [2.4, 4.0]) f.ball(LINEN, [Math.cos(a) * .24, -.3, Math.sin(a) * .24], [.05, .08, .05], { round: 7 }) }); crew(f, 2, [0, 0, 0], 0, { tone: 0xf2b78f, cloth: BLUE, kind: 'man' }); f.on(2).at([.13, .47, .03], [0, -.05, 0], () => { f.middle(() => { f.pipe(BRASS, [0, 0, 0], .028, .04, .2, 8) }) })
  },
}
const gemBlue = lamp(0x8fd0ff)
export const ENGINES = { ram, wagon, catapult, airship, balloon }
