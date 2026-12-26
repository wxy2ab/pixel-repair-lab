// Chapter eight. The warden of the obelisks has stood before the same door for three thousand years; when somebody breaks him, the sun
// machine he was guarding wakes up and wears his face.
import type { Kin } from '../kin'
import { type Build, CHEST, clamp, ease, HAND_L, HAND_R, HEAD, HIPS, JAW, lerp, OFF, PROP, type Quat, SHIN, step, STRIKE, turn, wave } from '../moves'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { brawn } from './bossBody'
import { brushed, edge, fang, glare, type Lump, mould, speck, type Stroke, two } from './bossFlesh'
import { blow, boss, CAP, giant, onOff, onProp, spell, type Stand, swell, tread } from './bossKit'
import { line, lordFrame } from './lordFrame'
import { Loom, pin, sail, skirt, solids, strand } from './loom'

const PI = Math.PI, { sin, cos } = Math
const lapis = w.rock(0x3c4454, 0x4f596d), lapisDark = w.rock(0x2b323f), sand = w.rock(0xb39a6c, 0xc6b084), basalt = w.rock(0x2b2a33), sun = w.metal(0x9e7b40, 0xbf9b5a), sunOld = w.iron(0x7b5f38), beam = w.lamp(0xcb9640), hot = w.lamp(0xf0d486), jade = w.lamp(0x41706b), jadeStone = w.gem(0x4f9f95)

// ---- what both of them have ---------------------------------------------------------------------------------------------
/** A square piece of stone with a rim of gold around its upper edge. */
const slab = (f: Smith, look: w.Paint, y: number, wide: number, high: number, up = 1, rim?: w.Paint) => { f.block(look, [0, y, 0], [wide, high, wide], { taper: [up, up], edge: .1 }); if (rim) f.block(rim, [0, y + high / 2, 0], [wide * up + .05, .035, wide * up + .05], { edge: .2 }) }
const GLYPHS: readonly (readonly [number, number, number, number])[] = [[0, .05, .1, .018], [-.03, 0, .035, .05], [.035, .0, .03, .035], [0, -.05, .09, .016]]
/** Signs cut into a wall that looks ahead, with light in them. */
const signs = (f: Smith, look: w.Paint, size: number) => { for (const [z, y, a, b] of GLYPHS) f.block(look, [0, y * size, z * size], [.012, b * size, a * size], { edge: 0 }) }

// ---- the warden ---------------------------------------------------------------------------------------------------------
const WD: Build = { carry: 'sword', hip: .9, wide: .135, thigh: .42, shin: .42, ankle: .1, waist: .15, shoulder: [0, .36, .35], neck: [.03, .43, 0], arm: .37, fore: .34, hunch: .04, feet: [.38, .32] }
type Six = Stand['prop']
const LOW: Six = [.34, -.6, 1.4, .12, -.42, 0], HIGH: Six = [.52, -.06, 1.3, -.15, 1.0, 0], POST: Six = [.5, -.5, -1.45, 0, PI / 2, 0], WARD: Six = [.66, -.3, -1.15, .55, 1.2, 0]
const wardenRig = giant(WD, {
  lie: [.3, .24], pace: { long: .92, high: .3, sway: .05, roll: .045, twist: .14, lean: .03, nod: .02, sink: .05 },
  rest: (s, t) => { s.prop = [...LOW]; s.prop[1] += wave(t, .1) * .015; s.rh = onProp(); s.off = [...POST]; s.lh = onOff(); s.head[1] = .03 }, ready: (s, t) => { s.prop = [...HIGH]; s.prop[4] += wave(t) * .06; s.rh = onProp(); s.off = [...WARD]; s.off[1] += wave(t, .2) * .03; s.lh = onOff(); s.chest[0] = .14 },
  // For a long time he is only a statue. Then he knocks on the ground, once, and something below answers.
  idle: (s, t) => { const up = swell(t, .5, .62, .655, .685), look = swell(t, .12, .2, .4, .48); s.off[1] += .2 * up; s.head[0] = .5 * look; s.head[1] -= .16 * swell(t, .66, .7, .8, .95); s.chest[1] += .03 * up },
  walk: (s, t) => { const [x, y] = step(t, .92, .22, .66); s.off[0] = .56 + x; s.off[1] = -.5 + y; s.off[4] = PI / 2 - x * .2; s.head[1] += .03 }, run: s => { s.prop = [-.12, .0, 1.4, .3, 2.0, 0]; s.off = [.52, -.35, -1.4, .15, .6, 0]; s.head[1] += .1 },
  acts: {
    hit: blow({ prop: [HIGH, [-.32, .78, 1.2, .45, 2.45, 0], [1.02, -.16, .4, -.1, -.22, 0], [.72, -.66, -.35, -.55, -.5, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.18, .04, .04, .32, .08, 0], [.38, -.18, 0, -.22, -.06, 0], [.36, -.2, -.03, -.36, -.05, 0]], chest: [[.14, 0, 0], [.55, .24, .05], [-.3, -.28, 0], [-.52, -.34, -.04]], head: [[0, 0, 0], [-.35, .02, 0], [.1, .1, 0], [.25, .14, 0]] }, (s, t) => tread(s, t, { long: .5, high: .26 })),
    // The sign of life, used as a hammer.
    hit2: blow({ off: [WARD, [-.2, .62, -1.25, -.3, 2.25, 0], [.92, -.12, -.35, .08, -.24, 0], [.82, -.42, -.1, .22, -.42, 0]], prop: [HIGH, [.45, -.15, 1.3, .2, .7, 0], [-.2, -.4, 1.6, .7, .5, 0], [-.25, -.45, 1.6, .8, .4, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.18, .04, -.04, -.32, .08, 0], [.38, -.2, 0, .22, -.08, 0], [.34, -.24, 0, .3, -.08, 0]], chest: [[.14, 0, 0], [-.5, .24, -.05], [.32, -.34, 0], [.42, -.4, 0]], head: [[0, 0, 0], [.3, .02, 0], [-.1, .14, 0], [-.18, .18, 0]] }, (s, t) => tread(s, t, { long: .46, high: .24, right: false })),
    // He bows. What he carries on his back comes over his shoulders and stands in the ground before him, stone by stone.
    hit3: blow({ prop: [HIGH, [-.1, -.35, 1.5, .8, .6, 0], [-.35, -.3, 1.6, 2.2, .3, 0], [-.35, -.35, 1.6, 2.3, .2, 0]], off: [WARD, [.4, -.2, -1.4, .1, 1.4, 0], [-.3, -.3, -1.6, -2.2, .3, 0], [-.3, -.35, -1.6, -2.3, .2, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.16, .02, 0, 0, .12, 0], [.16, -.3, 0, 0, -.2, 0], [.16, -.32, 0, 0, -.22, 0]], chest: [[.14, 0, 0], [0, .26, 0], [0, -.62, 0], [0, -.66, 0]], head: [[0, 0, 0], [0, .2, 0], [0, .3, 0], [0, .36, 0]] }),
    // The stones rise, and where the staff comes down they come down with it, one for every side of the sky.
    cast: spell({ off: [WARD, [.62, -.12, -.5, 0, PI / 2, 0], [.6, .38, -.55, 0, PI / 2, 0], [.68, -.24, -.4, 0, PI / 2, 0], [.68, -.26, -.4, 0, PI / 2, 0]], prop: [HIGH, [.15, -.62, 1.35, .5, -.5, 0], [-.05, .82, 1.3, .3, 1.75, 0], [.2, -.5, 1.7, 1.1, -.1, 0], [.15, -.55, 1.7, 1.2, -.15, 0]], hips: [[0, 0, 0, 0, 0, 0], [0, -.34, 0, 0, -.06, 0], [-.05, .1, 0, 0, .06, 0], [.08, -.24, 0, 0, -.08, 0], [.08, -.26, 0, 0, -.08, 0]], chest: [[.14, 0, 0], [0, -.3, 0], [0, .26, 0], [0, -.16, 0], [0, -.14, 0]], head: [[0, 0, 0], [0, -.35, 0], [0, .4, 0], [0, .06, 0], [0, .12, 0]] }),
    channel: (s, t) => { s.off = [.68, -.44, -.35, 0, PI / 2, 0]; s.prop = [.6, -.3, .5, -.7, 1.1, 0]; s.chest = [0, -.04 + .03 * wave(t), 0]; s.head = [0, .22 + .04 * wave(t), 0]; s.hips[1] -= .08 },
  },
})
const temple = new Loom(wardenRig), slats = temple.net({ on: HIPS, across: 10, down: 2, ring: true, stiff: [.22, .05], over: solids(WD, 1.2).legs, off: .05, at: skirt(.2, .33, .4, { wide: 1.2, top: .0 }) }), whip = temple.net({ on: HIPS, across: 1, down: 5, stiff: [.12, .02], over: solids(WD, 1.2).legs, off: .1, at: (_, v) => [-.24 - .14 * sin(Math.min(1, v * 2) * PI / 2), .02 - .72 * v, .02] })
/** Where the four stones stand on his back, base first, and how far they lean out. */
const PACKED = [[-.25, -.16, .125, .1], [-.25, -.16, -.125, -.1], [-.24, -.2, .34, .4], [-.24, -.2, -.34, -.4]] as const, mixed = (a: Quat, b: Quat, t: number): Quat => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * t), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l] }
/** A stone leaves him at `a`, is where it wants to be from `b` until `c`, and home again at `d`. */
const away = (t: number, a: number, b: number, c: number, d: number) => t < b ? clamp((t - a) / (b - a)) : t < c ? 1 : 1 - ease(clamp((t - c) / (d - c)))
const TRIPS: Partial<Record<string, (t: number, k: number) => readonly [much: number, arch: number, at: Vec, way: Quat]>> = {
  hit3: (t, k) => [away(t, .12 + .03 * k, STRIKE + .03 * k, .68 + .02 * k, .95), .95, [.95 + .34 * k, -.09, k % 2 ? -.2 : .2], turn(.4 * k, -.08, k % 2 ? -.1 : .1)],
  cast: (t, k) => { const a = k * PI / 2, drop = clamp((t - .45) / .07) ** 2; return [away(t, .06, .4, .8, .98), .2 * (1 - drop), [cos(a) * lerp(.8, 1.15, drop), lerp(1.5 + .04 * wave(t * 4, k * .25), -.07, drop), sin(a) * lerp(.8, 1.15, drop)], turn(a + (1 - drop) * t * 8, 0)] },
  channel: (t, k) => { const a = (k + t) * PI / 2; return [1, 0, [cos(a) * 1.05, .3 + .07 * wave(t, k * .5), sin(a) * 1.05], turn(a, 0)] },
}
const LIE: readonly (readonly [Vec, Quat])[] = [[[-.75, .1, .85], turn(.4, -1.5)], [[-1.0, .1, -.6], turn(2.5, -1.52)], [[.35, .1, 1.25], turn(-1.2, -1.5)], [[.5, .1, -1.2], turn(1.4, -1.53)]]
for (const name of ['die', 'die2', 'die3']) TRIPS[name] = (t, k) => { const u = clamp((t - .1 - .05 * k) / .4); return [u, .35 + .1 * Math.abs(sin(clamp((u - .8) * 5) * PI)), ...LIE[k]] }
TRIPS.rise = (t, k) => [1 - ease(clamp((t - .4 - .07 * k) / .3)), .5, ...LIE[k]]
const stones = temple.mover(4, true, (pose, first, t, clip) => {
  const knock = clip === 'idle' ? .05 * Math.abs(sin(clamp((t - .68) / .14) * PI)) : clip === 'walk' || clip === 'run' ? .015 * wave(t * 2, .1) : 0
  PACKED.forEach(([x, y, z, over], k) => { const bone = first + k, trip = TRIPS[clip]?.(t, k); pose.hang(bone, CHEST, [x, y + knock * (k % 2 ? 1 : .6), z], turn(0, .13, over)); if (!trip || !trip[0]) return; const [much, arch, at, way] = trip, p = pose.spot(bone, [0, 0, 0]), q = pose.turned(bone), u = ease(much); pose.put(bone, [lerp(p[0], at[0], u), lerp(p[1], at[1], much > .5 ? 1 - (1 - much) ** 2 * 2 : u) + arch * 4 * much * (1 - much), lerp(p[2], at[2], u)], mixed(q, way, u)) })
})
/** One of the four. The writing on it is older than the door. */
function stone(f: Smith) {
  const e = f.far ? 0 : .1; f.block(sand, [0, .035, 0], [.225, .07, .225], { edge: e }).block(lapis, [0, .45, 0], [.195, .78, .195], { taper: [.74, .74], edge: e * .6 }).block(sun, [0, .85, 0], [.17, .045, .17], { edge: 0 }).block(sun, [0, .955, 0], [.146, .17, .146], { taper: [.1, .1], edge: 0 }); f.keep(() => f.gem(hot, [0, 1.03, 0], .03, .11, { sides: 4 }))
  f.middle(() => { f.block(sun, [0, .12, 0], [.21, .03, .21], { edge: 0 }); for (const [a, many] of [[PI, 5], [PI / 2, 3], [-PI / 2, 3]] as const) f.at([0, .45, 0], [a, 0, 0], () => { for (let i = 0; i < many; i++) { const y = -.24 + i * .5 / (many - 1), r = .0975 - (y + .39) / .78 * .0255; f.block(jade, [r, y, i % 2 ? .012 : -.01], [.012, i % 3 === 1 ? .06 : .022, i % 3 === 1 ? .022 : .075], { edge: 0 }) } }) })
}
const veins: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .12); return s > .5 ? [0x55535f, .5] : s < -.45 ? .7 : n[1] > .6 ? 1.15 : undefined }, statue = w.rock(0x45434d, 0x585661), STRIPES = [sun, lapis] as const
const SNOUT: Lump[] = [{ at: [-.01, .2, 0], r: [.165, .16, .145] }, { at: [.1, .255, 0], r: [.1, .06, .105] }, { at: [.15, .165, 0], r: .088, to: [.43, .1, 0], end: .046 }, two({ at: [.06, .14, .07], r: [.1, .085, .065] }), { at: [-.03, .04, 0], r: [.11, .13, .11] }]
const RIBS: Lump[] = [{ at: [-.01, .2, 0], r: [.2, .24, .27] }, two({ at: [.1, .25, .13], r: [.11, .11, .13] }), { at: [.01, .0, 0], r: [.145, .16, .18] }, two({ at: [-.02, .34, .24], r: [.12, .1, .13] })]
const warden: Kin[string] = boss('lord08a', WD, temple.rig(), t => {
  const { f, l } = t, many = (a: number, b: number, c: number) => [a, b, c][f.far] ?? c
  brawn(t, { arm: statue, nail: sun, r: .125, q: .1, R: .165, Q: .12, stroke: veins, feet: 'claws', claw: .1, long: .3, less: .72 })
  t.on(HIPS, () => {
    f.ball(statue, [0, -.02, 0], [.18, .15, .2], { round: many(10, 8, 6) }); sail(f, w.cloth(0x3a3730), slats, { folds: 0, across: 12, down: 2 })
    // A kilt of stone tablets. One hears him before one sees him.
    for (let k = 0; k < 10; k++) pin(f, slats, k / 10, .5, () => { const front = !k, tall = front ? .47 : .37, wide = front ? .2 : .19; f.block(front ? lapis : k % 2 ? sand : lapis, [.02, front ? -.04 : 0, 0], [.04, tall, wide], { taper: [1, front ? .9 : .74], edge: f.far ? 0 : .14 }); f.block(sun, [.022, (front ? -.04 : 0) - tall / 2, 0], [.055, .035, wide + .02], { edge: 0 }); f.fine(() => { if (front) for (const [y, a, b] of [[.1, .1, .02], [.05, .02, .07], [-.02, .09, .02], [-.09, .06, .05], [-.16, .1, .02]] as const) f.block(jade, [.042, y, 0], [.012, b, a], { edge: 0 }); else f.block(k % 2 ? sunOld : jade, [.042, -.03, 0], [.012, .11, .025], { edge: 0 }).block(k % 2 ? sunOld : jade, [.042, .06, 0], [.012, .025, .08], { edge: 0 }) }) })
    f.turned(sun, [0, .03, 0], [[.2, -.06], [.225, -.045], [.225, .045], [.195, .06]], { round: many(15, 10, 7), wide: 1.18, crease: 3 }); f.at([.225, .03, 0], () => { f.ball(jadeStone, [0, 0, 0], [.035, .07, .06], { round: 9 }); f.middle(() => { f.ball(sun, [.01, .075, 0], [.03, .03, .035], { round: 7 }); f.both(() => f.bent(sun, [[0, .02, .05], [.01, .055, .13], [-.03, .02, .2]], [.02, .024, .006], { round: 5 })) }) })
    strand(f, statue, whip, 0, .022, { flat: 1, parts: 6, tip: .7, belly: 0 }); pin(f, whip, 0, .97, () => { f.turned(sun, [0, .03, 0], [[.03, -.02], [.034, .02]], { round: 6 }); fang(f, statue, [0, .02, 0], [0, -.16, 0], .042, { sides: 5 }) })
  })
  t.on(CHEST, () => {
    mould(f, statue, RIBS, { from: [0, .0, 0], to: [0, .34, 0], rings: 9, round: 14, soft: .06, front: .5, stroke: veins }); f.turned(sun, [0, -.09, 0], [[.15, -.03], [.165, -.02], [.165, .02], [.15, .03]], { round: many(12, 9, 7), wide: 1.2, crease: 3 })
    ;([[sun, .285, .175], [lapis, .25, .222], [sand, .21, .262], [sun, .165, .3], [lapis, .13, .335]] as const).forEach(([look, r, y]) => f.turned(look, [.0, y, 0], [[r * 1.02, -.032], [r * .84, .032]], { round: many(16, 11, 8), wide: 1.3, crease: 3, turn: [0, .16, 0] })); f.middle(() => { for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.6; f.at([cos(a) * .295, .135 - .05 * cos(a), sin(a) * .375], [a, 0, 0], () => f.gem(k % 2 ? jadeStone : sun, [0, -.012, 0], .022, .06, { sides: 4, foot: .5, tip: .4 })) } })
    f.at([.275, .07, 0], [0, -.05, 0], () => { f.keep(() => f.gem(beam, [0, -.06, 0], .045, .13, { sides: 6, tip: .4, foot: .4 })); edge(f, sun, [-.01, .0, 0], .062, .016, { round: 10, turn: [0, PI / 2, 0] }) }); f.mark('glow', [.32, .08, 0])
    // Three thousand years have left their marks. In the cracks there is still some of the sun.
    f.middle(() => { for (const [a, b, r] of [[[.16, .01, -.06], [.135, -.08, -.1], .012], [[.135, -.08, -.1], [.145, -.1, -.03], .008], [[-.02, .13, -.275], [.06, .02, -.23], .012], [[.06, .02, -.23], [.03, -.06, -.2], .009], [[-.04, .06, .235], [.05, -.03, .205], .01]] as const) fang(f, beam, a as unknown as Vec, b as unknown as Vec, r, { sides: 4 }); f.at([.165, -.01, .03], [0, .12, 0], () => signs(f, jade, .8)) })
    f.block(sunOld, [-.23, .08, 0], [.05, .1, .62], { edge: .2 }); f.middle(() => f.block(sunOld, [-.21, .28, 0], [.05, .07, .4], { edge: .2 }))
  })
  for (let k = 0; k < 4; k++) { f.on(stones + k); stone(f) }
  t.on(HEAD, () => {
    mould(f, statue, SNOUT, { from: [-.03, .19, 0], to: [.38, .11, 0], rings: 11, round: 13, soft: .035, caps: [.12, .06], stroke: veins }); f.ball(sun, [.468, .118, 0], [.035, .03, .036], { round: 8 }); f.middle(() => { f.bent(sun, [[.44, .15, 0], [.3, .2, 0], [.18, .275, 0]], [.01, .016, .02], { round: 5 }); f.both(() => { f.bent(sun, [[.2, .215, .085], [.13, .275, .115], [.03, .275, .15]], [.014, .02, .006], { round: 5 }); f.bent(sun, [[.18, .175, .085], [.12, .155, .115], [.05, .19, .15]], [.012, .015, .005], { round: 5 }); f.bent(sun, [[.14, .16, .11], [.13, .1, .1], [.17, .075, .08]], [.012, .01, .004], { round: 4 }) }) })
    f.both(() => { glare(f, [.145, .212, .098], .052, beam, hot, .55); f.keep(() => fang(f, statue, [-.04, .3, .085], [-.1, .8, .17], .092, { sides: 7, flat: .5, up: [1, 0, 0], by: [-.03, .56, .15] })); fang(f, sun, [.0, .36, .1], [-.075, .74, .16], .055, { sides: 5, flat: .4, up: [1, 0, 0], by: [.0, .55, .148] }) })
    const brim: readonly (readonly [y: number, r: number, wide: number, open: number])[] = [[.4, .08, 1.05, 1], [.36, .135, 1.08, 1], [.31, .172, 1.08, .9], [.25, .19, 1.12, .7], [.18, .205, 1.18, .66], [.1, .217, 1.28, .645], [.02, .228, 1.36, .635], [-.07, .236, 1.38, .62], [-.16, .24, 1.36, .6]], hem = ([y, r, wide, open]: typeof brim[number], u: number): Vec => { const a = u * PI * open; return [-.05 - cos(a) * r, y + .02 * cos(a), sin(a) * r * wide] }
    for (let k = 1; k < brim.length; k++) f.sheet(STRIPES[k % 2], [brim[k - 1], brim[k]].map(row => (f.far > 1 ? [-1, -.5, 0, .5, 1] : f.far ? [-1, -.75, -.35, 0, .35, .75, 1] : [-1, -.8, -.55, -.2, .2, .55, .8, 1]).map(u => hem(row, u))), .014); f.both(() => f.bent(sun, brim.slice(2).map(row => hem(row, 1.01)), .016, { round: 5 }))
    f.both(() => { for (let k = 0; k < 5; k++) f.block(STRIPES[k % 2], [.075 + k * .012, -.13 - k * .055, .2 - k * .012], [.035, .058, .1 - k * .006], { edge: 0, turn: [.3, .12, 0] }) }); f.turned(sun, [-.03, .285, 0], [[.175, -.024], [.195, -.012], [.192, .014], [.17, .024]], { round: many(14, 10, 7), wide: 1.02, crease: 3, turn: [0, .1, 0] })
    f.block(sand, [-.05, .405, 0], [.17, .035, .17], { edge: 0 }); f.block(sun, [-.05, .5, 0], [.145, .16, .145], { taper: [.12, .12], edge: 0 }); f.keep(() => f.gem(hot, [-.05, .55, 0], .032, .13, { sides: 5 })); f.at([.155, .325, 0], [0, .3, 0], () => { f.ball(jadeStone, [0, 0, 0], [.024, .042, .036], { round: 7 }); f.middle(() => f.ball(beam, [.004, .05, 0], [.02, .026, .026], { round: 7 })) }); f.mark('top', [-.05, .72, 0])
  })
  t.on(JAW, () => { fang(f, statue, [.08, .075, 0], [.41, .05, 0], .062, { sides: 7, flat: .7 }); f.fine(() => f.both(() => { for (let k = 0; k < 3; k++) fang(f, w.bone(0xcfc3a2), [.26 + k * .05, .075, .035 - k * .004], [.265 + k * .05, .115, .035 - k * .004], .011, { sides: 4 }) })); f.mark('mouth', [.44, .08, 0]) })
  // On each shoulder a roof with two steps, cut from the same quarry as the door.
  t.pair(CAP, () => { f.at([0, .04, .05], [0, 0, .24], () => { const e = f.far ? 0 : .12; f.block(sand, [0, -.01, 0], [.33, .09, .3], { taper: [.9, .9], edge: e }).block(sun, [0, -.06, 0], [.36, .035, .33], { edge: 0 }).block(lapis, [0, .075, -.01], [.25, .09, .22], { taper: [.88, .88], edge: e }).block(sun, [0, .125, -.01], [.24, .02, .21], { edge: 0 }); f.keep(() => f.gem(jade, [0, .12, -.01], .04, .1, { sides: 4, foot: 0 })); f.fine(() => { for (let k = -2; k <= 2; k++) f.block(sunOld, [k * .055, -.012, .142], [.018, k % 2 ? .055 : .035, .02], { edge: 0 }) }) }) })
  t.pair([HAND_R, HAND_L], () => { f.turned(sun, [0, -l.fore * .55, 0], [[.085, -.11], [.105, -.1], [.128, .08], [.115, .1]], { round: many(11, 9, 7), crease: 3 }); f.middle(() => { for (const y of [-.05, .035]) f.rod(lapis, [0, -l.fore * .55 + y - .02, 0], .118 + y * .11, .122 + y * .11, .038, { round: 10, open: true }) }) })
  t.pair(SHIN, () => { f.turned(sun, [.005, -l.shin * .5, 0], [[.1, -.17], [.115, -.15], [.14, .08], [.125, .16], [.08, .19]], { round: many(11, 9, 7), crease: .8 }); f.middle(() => { f.at([.125, -l.shin * .5 + .02, 0], [0, .1, 0], () => signs(f, jade, .9)); f.rod(lapis, [.005, -l.shin * .5 - .14, 0], .122, .126, .04, { round: 10, open: true }) }) })
  t.on(PROP, () => {
    f.rod(w.leather(0x5c3129), [-.17, 0, 0], .026, .028, .32, { round: 7, turn: [0, -PI / 2, 0] }); f.gem(jadeStone, [-.2, 0, 0], .042, .1, { sides: 5, foot: .5, turn: [0, PI / 2, 0] }); f.block(sun, [.16, 0, 0], [.055, .17, .09], { edge: .25 })
    const B = 1.22, blade: readonly (readonly [number, number])[] = [[.13, -.04], [.4, -.045], [.52, -.15], [.7, -.235], [.88, -.215], [1.03, -.1], [1.1, .06], [.99, -.02], [.86, -.1], [.72, -.105], [.6, -.045], [.52, .04], [.13, .04]]; f.plate(sun, [0, 0, 0], blade.map(([x, y]): [number, number] => [x * B, y * B]), .045, { sharp: true, edge: .3 }); f.keep(() => f.plate(jade, [0, 0, 0], ([[.5, -.13], [.52, -.165], [.7, -.255], [.89, -.232], [1.045, -.11], [1.12, .08], [1.03, -.075], [.875, -.19], [.7, -.21]] as const).map(([x, y]): [number, number] => [x * B, y * B]), .028, { sharp: true })); f.fine(() => { for (let k = 0; k < 4; k++) f.block(jade, [.24 + k * .07, 0, 0], [k % 2 ? .012 : .035, .035, .052], { edge: 0 }) }); f.mark('base', [.4, 0, 0]).mark('tip', [1.3, -.05, 0])
  })
  t.on(OFF, () => {
    f.rod(sunOld, [-1.0, 0, 0], .03, .03, 1.86, { round: 7, turn: [0, -PI / 2, 0] }); f.middle(() => { for (const x of [-.8, -.55, .3, .55]) f.rod(lapis, [x, 0, 0], .036, .036, .1, { round: 7, turn: [0, -PI / 2, 0], open: true }) }); f.gem(w.gem(0x8a4a36), [-1.0, 0, 0], .05, .12, { sides: 5, tip: .4, foot: .5, turn: [0, PI / 2, 0] })
    f.block(sun, [.88, 0, 0], [.1, .09, .46], { edge: f.far ? 0 : .2 }); f.both(() => f.block(sun, [.88, 0, .25], [.14, .11, .05], { edge: 0 })); f.keep(() => { f.at([1.13, 0, 0], () => { f.hoop(sun, [0, 0, 0], .155, .04, { round: many(14, 10, 8), tall: 1.3 }); f.ball(beam, [0, 0, 0], [.07, .06, .07], { round: 9 }) }) }); f.mark('muzzle', [1.13, 0, 0]).mark('tip', [1.32, 0, 0]).mark('base', [.7, 0, 0])
  })
})

// ---- the machine ------------------------------------------------------------------------------------------------
const FAR = 1.17, PYLONS = { pylonfr: [1, 1], pylonfl: [1, -1], pylonbr: [-1, 1], pylonbl: [-1, -1] } as const, MID = 1.54
const machine = lordFrame('lord08b', {
  joints: ['root', 'iris', 'halo', 'pylonfr', 'pylonfl', 'pylonbr', 'pylonbl'], middle: 1.6, waist: 1.2, stride: 1.6, mirrored: true, spins: { halo: { turns: 1, axis: 'y' } },
  moves: (j, { time, walk, stride, wind, attack, cast, release }) => {
    const hover = .06 + .07 * sin(time * 2.9), lean = -.1 * stride
    if (j === 'root') return line([0, 1.2, 0], [.12 * wind - .22 * attack, lean + .1 * wind - .14 * attack - .1 * release, .04 * sin(walk) * stride], [.12 * attack - .1 * wind, hover - .1 * release, 0])
    if (j === 'iris') return line([0, 1.6, 0], [.2 * sin(time * 2) * (1 - cast), lean * .5 + .16 * wind - .2 * attack + .25 * cast - .5 * release, 0], [.1 * attack - .06 * wind, hover * 1.2 + .42 * cast - .12 * release, 0])
    if (j === 'halo') return line([0, 1.5, 0], [0, .1 * sin(time * 3) + lean, .09 * sin(time * 2.3)], [0, hover + .75 * cast + .1 * release, 0])
    const [x, z] = PYLONS[j as keyof typeof PYLONS], fist = x > 0 && z > 0, open = .42 * cast - .3 * release, own = .1 * sin(time * 3 + x + 2 * z)
    // One of them comes down like a hammer, the one beside it is held up as a guard.
    if (fist) return line([x * FAR, MID, z * FAR], [-.3 * wind + .5 * attack + .5 * cast, lean + .75 * wind - 1.95 * attack - .34 * cast + .5 * release, .3 * cast - .35 * release], [open + .9 * attack - .5 * wind, .1 + own + .62 * wind - .62 * attack + .5 * cast - .12 * release, open - .5 * attack])
    return line([x * FAR, MID, z * FAR], [.5 * cast, lean - x * (.34 * cast - .5 * release) + (x > 0 ? .3 * wind : -.2 * attack), z * (.3 * cast - .35 * release)], [x * open + (x > 0 ? .2 * wind - .15 * attack : -.12 * wind), .1 + own + .5 * cast - .12 * release + (x > 0 ? .12 * wind : .1 * attack), z * open])
  },
  ends: { root: { to: [-.1, .62, 0], lie: [.35, -.16, .3] }, iris: { to: [.95, .42, -.35], lie: [-.4, -1.25, .3], at: .22 }, halo: { to: [-.35, .95, .1], lie: [.4, .1, -.42], at: .16 }, pylonfr: { to: [1.55, .24, 1.35], lie: [.5, -1.52, .2], at: .1 }, pylonfl: { to: [.7, .24, -1.75], lie: [-1.2, -1.55, 0], at: .2 }, pylonbr: { to: [-.75, .24, 1.85], lie: [1.9, -1.55, .3], at: .28 }, pylonbl: { to: [-1.75, .24, -1.0], lie: [-2.5, -1.55, 0], at: .14 } },
})
function pylon(f: Smith, broken: number) {
  f.block(sunOld, [0, .43, 0], [.05, .56, .05], { taper: [8.4, 8.4], edge: 0 }).block(sand, [0, .79, 0], [.54, .17, .54], { taper: [.94, .94] }).block(sun, [0, .885, 0], [.56, .035, .56], { edge: .2 })
  brushed(f, p => speck(p[0], p[1], p[2], .16) > .3 ? 1.18 : undefined, () => f.block(lapis, [0, 1.5, 0], [.46, 1.22, .46], { taper: [.72, .72], edge: .07 }))
  // What the light has to say, on every side but the inner one.
  f.middle(() => { for (const [a, k] of [[0, 1], [PI / 2, 0], [-PI / 2, 0]] as const) f.at([0, 1.5, 0], [a, 0, 0], () => { for (let i = 0; i < 4; i++) { const y = -.42 + i * .27, r = .23 - (y + .61) / 1.22 * .064; f.at([r + .002, y, 0], [0, .053, 0], () => { if (k || i % 2) signs(f, jade, 1.5 - i * .14) }) } }) })
  f.block(sun, [0, 1.13, 0], [.475, .06, .475], { edge: .2 }).block(sun, [0, 2.1, 0], [.4, .075, .4], { edge: .2 }); f.fine(() => { for (const a of [0, 1, 2, 3]) f.at([0, 2.1, 0], [a * PI / 2, 0, 0], () => fang(f, jadeStone, [.195, 0, 0], [.235, 0, 0], .034, { sides: 6 })) })
  f.block(sun, [0, 2.33, 0], [.36, .4, .36], { taper: [.12, .12], edge: .05 }); f.keep(() => f.gem(hot, [0, 2.5, 0], .058, .24, { sides: 5 })); f.mark('tip', [0, 2.62, 0]).mark('base', [0, 1.4, 0])
  if (broken) f.middle(() => { f.at([.2 * broken, 1.86, .17], [.4, 0, .2], () => f.rock(lapisDark, [0, 0, 0], [.075, .13, .07], 5 + broken, { rough: .3 })); f.rock(sand, [-.22, .8, .22 * broken], [.1, .1, .09], 9, { rough: .35 }) })
}
const zenith = { name: 'lord08b', rig: machine.rig, build: (f: Smith) => {
  const on = (j: string, work: () => void) => machine.on(f, j, work)
  on('root', () => {
    // An upside down temple.
    slab(f, lapis, .8, 1.42, .2, 1.08, sun); slab(f, sand, .62, 1.12, .17, 1.12); slab(f, lapisDark, .47, .82, .15, 1.1, sunOld); slab(f, sand, .33, .5, .13, 1.2)
    f.block(sunOld, [0, .17, 0], [.06, .26, .06], { taper: [5, 5], edge: 0 }); f.keep(() => f.gem(beam, [0, -.02, 0], .085, .24, { sides: 5 }))
    slab(f, sand, 1.0, 1.66, .2, .97, sun); slab(f, basalt, 1.13, 1.5, .1, .96); slab(f, sand, 1.25, 1.26, .14, .94); slab(f, lapis, 1.38, 1.02, .14, .92, sun)
    // The frieze: a procession of small signs around the edge, and a scarab of stone on each side.
    f.fine(() => { for (let a = 0; a < 4; a++) f.at([0, 1.0, 0], [a * PI / 2, 0, 0], () => { for (let k = 0; k < 6; k++) { if (a === 0 && (k === 2 || k === 3)) continue; f.at([.829, -.005, -.66 + k * .264], () => signs(f, k % 2 ? jade : sunOld, 1.15)) } }) })
    for (const x of [1, -1]) for (const z of [1, -1]) { f.block(sun, [x * .8, 1.0, z * .8], [.2, .26, .2], { edge: .16 }); f.at([x * .86, 1.0, z * .86], [Math.atan2(z, x), 0, 0], () => f.gem(jadeStone, [.02, -.1, 0], .07, .2, { sides: 5 })); f.middle(() => fang(f, sun, [x * .8, 1.12, z * .8], [x * .97, 1.36, z * .97], .07, { sides: 4, by: [x * .92, 1.22, z * .92] })) }
    // Hanging lamps under the edge.
    f.middle(() => { for (const x of [1, -1]) for (const z of [1, -1]) { f.rod(sunOld, [x * .62, .5, z * .62], .012, .012, .22, { round: 4, open: true }); f.gem(jade, [x * .62, .38, z * .62], .045, .15, { sides: 5 }) } })
    f.at([.84, 1.0, 0], () => { f.ball(jadeStone, [0, .0, 0], [.05, .085, .12], { round: 10 }); f.fine(() => { f.ball(sun, [.03, .085, 0], [.05, .05, .05], { round: 8 }); f.both(() => { f.bent(sun, [[.0, .03, .1], [.02, .06, .19], [0, -.02, .27]], [.018, .016, .008], { round: 4 }); f.bent(sun, [[.0, -.03, .1], [.02, -.06, .19], [0, -.1, .22]], [.018, .014, .006], { round: 4 }) }) }) })
  })
  on('iris', () => {
    // The point of a pyramid with the face of the warden on it, and of his two eyes only one is left.
    f.block(lapis, [0, 1.82, 0], [1.02, .68, 1.02], { taper: [.56, .56], edge: .06 }); slab(f, sun, 1.5, 1.06, .07); f.block(sun, [0, 2.18, 0], [.62, .07, .62], { edge: .2 }); f.block(sun, [0, 2.46, 0], [.54, .52, .54], { taper: [.08, .08], edge: .05 })
    f.both(() => { for (const x of [1, -1]) f.bent(sun, [[x * .515, 1.5, .515], [x * .29, 2.17, .29]], .03, { round: 5 }) })
    f.both(() => { f.keep(() => fang(f, basalt, [.0, 2.1, .36], [-.16, 3.0, .56], .17, { sides: 7, flat: .5, up: [1, 0, 0], by: [.0, 2.6, .55] })); fang(f, sun, [.07, 2.2, .4], [-.12, 2.9, .55], .1, { sides: 5, flat: .4, up: [1, 0, 0], by: [.06, 2.58, .545] }) })
    f.keep(() => f.gem(beam, [0, 2.8, 0], .13, .5, { sides: 6 })); f.fine(() => f.around(4, .2, ([x, , z], yaw) => f.at([x, 2.98, z], [yaw, 0, 0], () => fang(f, sun, [0, -.05, 0], [.05, .16, 0], .03, { sides: 4, by: [.06, .03, 0] }))))
    // The striped cloth of his helmet, now of stone, falls to both sides of it.
    f.both(() => { for (let k = 0; k < 7; k++) { const u = k / 6, y = 2.2 - u * .86, z = .3 + .3 * sin(min1(u * 1.5) * PI / 2), x = .46 + .2 * u - .1 * u * u; f.block(k % 2 ? sun : lapis, [x, y, z], [.17, .13, .2 + .05 * u], { edge: .2, turn: [-.16, .2 - .2 * u, 0] }) } })
    f.at([.42, 1.9, 0], [0, .33, 0], () => {
      f.plate(basalt, [.035, .02, 0], [[-.31, .0], [-.1, .19], [.12, .185], [.3, .02], [.1, -.15], [-.12, -.15]], .05, { turn: [PI / 2, 0, 0], edge: .3 })
      f.ball(w.plain(0xe0cf9c), [.045, .02, 0], [.085, .15, .185], { round: 14 }); f.keep(() => f.ball(beam, [.085, .02, 0], [.075, .115, .115], { round: 12 })); f.ball(hot, [.118, .02, 0], [.05, .07, .07], { round: 9 }); f.ball(basalt, [.142, .02, 0], [.034, .072, .02], { round: 7 })
      // Lids, the brow and the tear of the falcon.
      f.bent(sun, [[.05, .02, -.33], [.1, .17, -.16], [.12, .205, 0], [.1, .17, .16], [.05, .02, .33]], [.02, .04, .046, .04, .02], { round: 6 }); f.bent(sun, [[.05, .02, -.33], [.1, -.13, -.13], [.12, -.155, 0], [.1, -.13, .13], [.05, .02, .33]], [.014, .026, .03, .026, .014], { round: 5 })
      f.both(() => { f.bent(sun, [[.06, .24, .04], [.09, .33, .2], [.02, .31, .4], [-.06, .24, .5]], [.03, .045, .034, .008], { round: 5, flat: .6 }); f.middle(() => { f.bent(sun, [[.09, -.14, .12], [.1, -.27, .14], [.1, -.33, .22]], [.024, .02, .006], { round: 5 }); f.bent(sun, [[.09, -.12, .2], [.08, -.18, .34], [.1, -.14, .4]], [.02, .016, .006], { round: 5 }) }) })
      // Under it what is left of a muzzle, and above it both his ears.
      f.at([.06, -.2, 0], [0, -.33, 0], () => { fang(f, basalt, [-.1, .02, 0], [.36, -.13, 0], .15, { sides: 8, flat: .72 }); f.ball(sun, [.33, -.115, 0], [.045, .04, .045], { round: 7 }); f.middle(() => f.bent(sun, [[.3, -.07, 0], [.14, .02, 0], [.03, .1, 0]], [.012, .02, .026], { round: 5 })) })
    }); f.mark('muzzle', [.66, 1.95, 0]).mark('mouth', [.66, 1.95, 0]).mark('glow', [0, 3.02, 0]).mark('top', [0, 3.1, 0])
  })
  on('halo', () => {
    f.turned(sun, [0, 1.5, 0], [[.93, -.045], [1.0, -.05], [1.03, 0], [1.0, .05], [.93, .045], [.93, -.045]], { round: 26, crease: .5 }); f.middle(() => f.turned(basalt, [0, 1.5, 0], [[.9, -.03], [.935, -.03], [.935, .03], [.9, .03]], { round: 26 }))
    for (let k = 0; k < 12; k++) f.at([0, 1.5, 0], [k * PI / 6, 0, 0], () => { const big = k % 3 === 0, long = big ? .3 : k % 3 === 1 ? .2 : .2; f.plate(big ? beam : sun, [1.02, 0, 0], [[0, -.06], [long * .45, -.045], [long, 0], [long * .45, .045], [0, .06]], .045, { turn: [0, 0, PI / 2], edge: .2 }); if (!big) f.fine(() => f.ball(jadeStone, [.965, .052, 0], [.03, .018, .03], { round: 6 })) })
  })
  for (const [j, [x, z]] of Object.entries(PYLONS)) on(j, () => f.at([x * FAR, 0, z * FAR], [Math.atan2(z, x), 0, 0], () => pylon(f, x > 0 ? z > 0 ? 1 : 0 : z > 0 ? 0 : -1)))
} }
function min1(v: number) { return Math.min(1, v) }

export const LORDS_H: Kin = { lord08a: warden, lord08b: zenith }
