// Two crowned heads: the fat king of the rats from below the mill with his court around him, and the lord of the dead, who has not
// touched the ground for a thousand years.
import type { Kin } from '../kin'
import { ARM, type Body, type Build, CHEST, type ClipName, HAND, HEAD, HIPS, JAW, LEG, OFF, PROP, turn, wave } from '../moves'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { brawn, clawed, coronet, PI, skullFace, strap, tooth, trophy } from './bossBody'
import { curve, edge, eye, fang, horned, laid, type Lump, mould, rise, shaggy, skinOf, speck, type Stroke, two } from './bossFlesh'
import { act, BELLY, blow, boss, CAP, comesOff, free, giant, joins, onProp, spell, type Stand, swell, tread, whirl } from './bossKit'
import { Loom, pin, sail, skirt, solids, tongues, weave } from './loom'
import { standing } from './peopleParts'
import { cog, flames } from './regalia'
import { sized } from './tack'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number) => Math.max(0, Math.min(1, v)), TAU = PI * 2
type Prop = Stand['prop']
const gold = w.metal(0x8f7440, 0xab8d52), rosy = w.skin(0xb18a80, 0xc09a8e)

// ---- his court -----------------------------------------------------------------------------------------------------
/** A rat is two of its legs long. Bones: body, head, two of the tail, four legs. */
interface Rat { at: Vec; yaw: number; size: number; shift: number; /** Where it runs when it is over. */ flee: readonly [number, number]; /** Sits on somebody instead of on the ground. */ on?: number }
const RAT = 8
const court = (rats: readonly Rat[]) => (pose: Body, first: number, t: number, clip: ClipName) => rats.forEach((r, i) => {
  const b = first + i * RAT, s = r.size, u = (t + r.shift) % 1, runs = clip === 'walk' || clip === 'run', dies = clip.startsWith('die'); let [x, y, z] = r.at, yaw = r.yaw, pitch = 0, swing = 0, pace = 0, look = wave(t * 2, r.shift) * .3, nose = wave(t * 9 + r.shift) * .08, here = 1
  if (runs) { pace = (t * (clip === 'run' ? 5 : 4) + r.shift) * TAU; swing = .95; y += Math.abs(Math.sin(pace)) * .12 * s; pitch = Math.sin(pace) * .14; x += wave(t + r.shift) * .05; z += wave(t, r.shift) * .025; yaw = r.yaw * .2 + wave(t + r.shift) * .14; look = wave(t + r.shift) * .3 }
  else if (dies) { const v = clamp((t - .16 - r.shift * .1) / .6); if (v > 0) { pace = t * 60; swing = 1; const far = v * 1.5; x += r.flee[0] * far; z += r.flee[1] * far; yaw = Math.atan2(r.flee[1], r.flee[0]); y += Math.abs(Math.sin(pace * .5)) * .1 * s; here = 1 - clamp((v - .8) / .2) } }
  else if (clip === 'idle' || clip === 'guard' || clip === 'stun') { pitch = swell(u, .34, .4, .62, .68) * 1.0; look += swell(u, .7, .75, .9, .96) * .8 }
  else if (clip === 'cast' || clip === 'shout' || clip === 'channel' || clip === 'cheer') { pitch = (clip === 'channel' ? 1 : swell(t, .08 + r.shift * .1, .2 + r.shift * .1, .8, .95)) * 1.05; nose = .3 + wave(t * 11 + r.shift) * .15; y += Math.max(0, wave(t * 6 + r.shift)) * .05 * s }
  else if (clip === 'rise') { const v = clamp((t - r.shift * .25) / .3); y -= (1 - v) * .5 * s; pitch = (1 - v) * .8 }
  else { const k = Math.exp(-Math.abs(t - .42) * 9); x += k * .2; y += k * .1 * (r.on === undefined ? 1 : 0); pitch = k * .5 - Math.max(0, t - .45) * .2 * k; nose = k * .5 }
  const high = .3 * s * (1 - .1 * pitch) + pitch * .06 * s, a = pose
  if (r.on === undefined) a.put(b, [x, y + high, z], turn(yaw, pitch)); else { const v = dies ? clamp((t - .16) / .25) : 0, [px, py, pz] = pose.spot(r.on, r.at); if (v) a.put(b, [lerp(px, x, v), Math.max(high, lerp(py, high, v * v)), lerp(pz, z, v)], turn(yaw, 0)); else a.hang(b, r.on, [r.at[0], r.at[1] + high, r.at[2]], turn(yaw, pitch * .8)) }
  a.hang(b + 1, b, [.34 * s, .08 * s, 0], turn(look, nose - pitch * .75)); a.hang(b + 2, b, [-.42 * s, -.02 * s, 0], turn(wave(t * 2, r.shift) * .4, pitch * .9 + .12)); a.hang(b + 3, b + 2, [-.4 * s, 0, 0], turn(wave(t * 2, r.shift + .2) * .6, -.1))
  for (let q = 0; q < 4; q++) { const front = q < 2, side = q % 2 ? -1 : 1; a.hang(b + 4 + q, b, [(front ? .22 : -.2) * s, -.06 * s, .14 * s * side], turn(0, swing * Math.sin(pace + (front ? 0 : 1.9) + (q % 2 ? .7 : 0)) - (front ? pitch * .5 : pitch))) }
  for (let q = 0; q < RAT; q++) a.s[b + q] = here
})
function ratling(f: Smith, first: number, s: number, fur: w.Paint, k: number) {
  const n = (v: Vec): Vec => [v[0] * s, v[1] * s, v[2] * s]
  f.on(first); mould(f, fur, [{ at: n([-.17, .0, 0]), r: n([.29, .23, .22]) }, { at: n([.16, -.01, 0]), r: n([.22, .18, .16]) }], { from: n([-.1, 0, 0]), to: n([.08, 0, 0]), rings: 5, round: 7, soft: .1 * s, stroke: (_, o) => o[1] < -.4 ? [0x9d8b78, .6] : speck(_[0], _[1], _[2], .1 * s) > .3 ? .8 : undefined })
  f.on(first + 1); mould(f, fur, [{ at: n([.05, .02, 0]), r: n([.16, .13, .13]) }, { at: n([.12, .0, 0]), r: .09 * s, to: n([.32, -.05, 0]), end: .035 * s }], { from: n([.08, 0, 0]), rings: 4, round: 7, soft: .06 * s, stroke: p => p[0] > .3 * s ? [0xb18a80, .9] : undefined })
  f.both(side => { f.middle(() => fang(f, rosy, n([.0, .1, .08]), n([-.03, .27, .17 + (k + side) % 2 * .02]), .075 * s, { sides: 5, flat: .3, by: n([-.01, .19, .15]), thick: 1.1, up: [1, 0, .3] })); f.fine(() => fang(f, w.plain(0x1b1512), n([.15, .06, .06]), n([.19, .075, .1]), .032 * s, { sides: 5 })) })
  f.on(first + 2); f.bent(rosy, [n([.02, 0, 0]), n([-.2, -.02, 0]), n([-.41, 0, 0])], [.045 * s, .034 * s, .026 * s], { round: 4 }); f.on(first + 3); f.bent(rosy, [n([.02, 0, 0]), n([-.24, 0, .03]), n([-.46, .03, 0])], [.026 * s, .018 * s, .006 * s], { round: 3 })
  for (let q = 0; q < 4; q++) { f.on(first + 4 + q); const front = q < 2; fang(f, front ? fur : fur, n([0, .02, 0]), n([.1, -.24, 0]), (front ? .06 : .09) * s, { sides: 4, by: n([front ? .03 : -.07, -.14, 0]), thick: .7 }); f.middle(() => fang(f, rosy, n([.0, -.225, 0]), n([.16, -.235, 0]), .035 * s, { sides: 3, flat: .5, up: [0, 1, 0] })) }
}

// ---- the king of the rats ------------------------------------------------------------------------------------------
const RK: Build = { carry: 'club', hip: .42, wide: .13, thigh: .2, shin: .17, ankle: .07, waist: .12, shoulder: [.05, .3, .26], neck: [.18, .275, 0], arm: .21, fore: .2, hunch: .2, feet: [.44, .3] }
const READY: Prop = [.6, -.34, .98, .2, 1.1, 0], paw: Vec = [.62, -.42, -.75], spins = whirl(RK)
const ratRig = giant(RK, {
  fat: 1.2, lie: [.26, .24], pace: { long: .95, sway: .16, roll: .14, twist: .2, lean: .05, sink: .06 },
  rest: (s, t) => { s.prop = [.62, -.86, 1.36, 0, PI / 2 + .02, 0]; s.rh = onProp(); s.lh = free([.4, -.62, -1.05]); s.lp = [-.4, -.8, -.5]; s.jaw = .06 + .04 * wave(t * 3) },
  ready: (s, t) => { s.prop = [...READY] as Prop; s.prop[4] += wave(t) * .07; s.prop[1] += wave(t, .1) * .03; s.rh = onProp(); s.lh = free([paw[0], paw[1] + wave(t, .5) * .05, paw[2]]); s.jaw = .22 },
  // His nose is never still, and there are fleas behind his ear.
  idle: (s, t) => { const k = swell(t, .5, .57, .74, .82), itch = wave(t * 22) * k; s.head[1] += wave(t * 11) * .03; s.head[0] += wave(t * 5) * .05 * (1 - k) - .3 * k; s.head[2] = -.42 * k; s.chest[2] -= .1 * k; s.lh = free([lerp(.4, .5, k) + itch * .03, lerp(-.62, .42, k) + itch * .07, lerp(-1.05, -.72, k)]); s.lp = [-.4, -.8 + .5 * k, -.5 - .6 * k]; s.jaw += .3 * k },
  walk: (s, t) => { s.head[1] += wave(t * 4) * .03; s.head[0] += wave(t * 2, .1) * .06 },
  acts: {
    hit: blow({ prop: [READY, [-.35, .95, .8, .2, 2.5, 0], [1.3, -.72, .25, 0, -.4, 0], [1.22, -1.2, .2, 0, -.55, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.34, .12, .05, .35, .14, 0], [.6, -.24, 0, -.15, -.16, 0], [.62, -.46, 0, -.2, -.22, 0]], chest: [[.1, 0, 0], [.35, .45, .06], [-.1, -.32, 0], [-.15, -.52, 0]], head: [[0, 0, 0], [0, .2, 0], [0, .1, 0], [0, .3, 0]], jaw: [[.2], [.5], [1], [.6]] }, (s, t) => { joins(s, -.17, swell(t, .07, .22, .7, .92)); tread(s, t, { long: .7, high: .42 }) }),
    // Around he goes, and the tail comes after him like a whip.
    hit2: act({ prop: [[0, READY], [.3, [.7, -.5, 1.3, 0, .5, 0], 'o'], [.7, [.7, -.4, 1.5, 0, .2, 0]], [1, READY]], hips: [[0, [0, 0, 0, 0, 0, 0]], [.3, [-.05, -.22, 0, 0, 0, 0], 'o'], [.45, [.1, .06, 0, 0, .1, .05], 'i'], [.6, [0, -.1, 0, 0, 0, -.05]], [.78, [0, -.24, 0, 0, 0, 0]], [1, [0, 0, 0, 0, 0, 0]]], chest: [[0, [.1, 0, 0]], [.3, [-.4, -.15, 0], 'o'], [.45, [.3, .1, 0]], [.72, [.1, -.1, 0]], [1, [.1, 0, 0]]], lh: [[0, paw], [.3, [.4, -.3, -.9]], [.45, [.3, -.1, -1.9]], [.72, [.5, -.3, -1.2]], [1, paw]], jaw: [[0, [.2]], [.4, [1]], [.7, [.6]], [1, [.2]]], tail: [[0, [0, 0, 0]], [.36, [.3, .2, 0]], [.45, [-.5, .5, 0]], [.7, [0, .2, 0]], [1, [0, 0, 0]]] }, (s, t) => { const u = clamp((t - .3) / .4); spins(s, t < .3 ? -.75 * Math.sin(t / .3 * PI / 2) : -.75 + (TAU + .75) * (1 - (1 - u) ** 2.1)) }),
    // Teeth that have gone through oak.
    hit3: blow({ prop: [READY, [-.1, -.2, 1.5, .4, 1.9, 0], [-.3, -.1, 1.6, .5, 2.2, 0], [.2, -.3, 1.3, .3, 1.6, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.36, -.24, 0, 0, .1, 0], [.95, -.02, 0, 0, -.3, 0], [.85, -.2, 0, 0, -.26, 0]], chest: [[.1, 0, 0], [0, .36, 0], [0, -.2, 0], [0, -.3, 0]], head: [[0, 0, 0], [0, .3, 0], [0, .22, 0], [.3, -.1, .2]], lh: [paw, [.2, -.2, -1.3], [.9, -.3, -.7], [.7, -.5, -.7]], jaw: [[.2], [1.25], [.9], [.02]] }, (s, t) => { if (t > .47 && t < .75) { s.head[0] += wave(t * 14) * .22; s.head[2] += wave(t * 14, .2) * .2 } tread(s, t, { long: .95, high: .4 }) }),
    // He calls all of his children by name.
    cast: spell({ prop: [READY, [.75, -.6, .7, 0, 1.4, 0], [.2, .85, .95, 0, 1.62, 0], [.72, -.62, .75, 0, 1.57, 0], [.72, -.82, .75, 0, 1.57, 0]], hips: [[0, 0, 0, 0, 0, 0], [.05, -.3, 0, 0, -.1, 0], [-.12, .16, 0, 0, .14, 0], [.12, -.2, 0, 0, -.08, 0], [.1, -.3, 0, 0, -.06, 0]], chest: [[.1, 0, 0], [0, -.3, 0], [0, .4, 0], [0, -.16, 0], [0, -.2, 0]], head: [[0, 0, 0], [0, -.2, 0], [0, .5, 0], [0, .1, 0], [0, .1, 0]], lh: [paw, [.6, -.5, -.3], [.1, .6, -1.5], [.7, -.3, -1.3], [.6, -.4, -1.2]], jaw: [[.2], [.05], [1.1], [.8], [.4]] }, (s, t) => { if (t > .2 && t < .5) s.head[2] += wave(t * 12) * .06 }),
    channel: [(s, t) => { const a = wave(t); s.hips[1] += -.2 + a * .04; s.chest[1] = .1 + a * .05; s.head[1] = .4 + a * .06; s.head[0] = wave(t * 2) * .15; s.jaw = .8 + .2 * wave(t * 6); s.prop = [.75, .1 + a * .06, 0, t * TAU, PI / 2, 0]; s.rh = onProp([-.04, 0, 0]); s.lh = onProp([-.16, 0, 0]) }, 34, 1.7],
  },
})
const rk = solids(RK, 1.4), palace = new Loom(ratRig)
const ermine = palace.net({ on: CHEST, across: 7, down: 5, stiff: [.12, .015], over: [...rk.legs, [CHEST, [-.03, .2, -.08], HIPS, [-.02, -.03, 0], .25], [CHEST, [-.03, .2, .08], HIPS, [-.02, -.03, 0], .25]], off: .03, way: [-1, 0, 0], at: (u, v) => [-.2 - .13 * Math.sin(Math.min(1, v * 1.5) * 1.57) - .1 * v + .16 * u * u, .32 - .72 * v, u * (.27 + .11 * v)] })
const TAIL: Vec[] = [[-.17, -.06, 0], [-.31, -.2, .02], [-.42, -.33, .07], [-.49, -.37, .17], [-.47, -.37, .29], [-.38, -.36, .4], [-.28, -.33, .48], [-.23, -.22, .53], [-.27, -.1, .53], [-.35, -.05, .5]]
const whip = palace.net({ on: HIPS, across: 1, down: 9, stiff: [.75, .3], at: (_, v) => TAIL[Math.round(v * 9)] })
const RATS: readonly Rat[] = [{ at: [.42, 0, -.36], yaw: .15, size: .3, shift: 0, flee: [1, -.7] }, { at: [-.02, 0, -.5], yaw: -.5, size: .27, shift: .37, flee: [-.3, -1.1] }, { at: [.3, 0, .52], yaw: .4, size: .25, shift: .7, flee: [.5, 1.1] }, { at: [-.09, .37, -.17], yaw: -.35, size: .25, shift: .2, flee: [-.9, -.6], on: CHEST }]
const rats = palace.mover(RATS.length * RAT, false, court(RATS))
const furs = [0x75675a, 0x665a4f, 0x877868].map(c => w.matt(c)), pelt = w.skin(0x7f7064, 0x93836f), royal = w.cloth(0x4b3d56, 0x5e4d69), snow = w.matt(0xc9bfa9), soot = w.matt(0x2c2624), brown = (k: number) => furs[(k * 5 + (k >> 2)) % 3]
/** Darker along the back, pale on the belly, bald and dirty here and there. */
const mousy: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .05), pale = rise(n[0], .25, .8); return pale > .05 ? [0xb3a48d, pale * .75] : s > .35 ? [0x9a8a76, (s - .35) * 1.4] : s < -.4 ? .8 : undefined }
const ratModel = boss('ratking', RK, palace.rig(), t => {
  const { f, l } = t, belly: Lump[] = [{ at: [.03, -.03, 0], r: [.24, .25, .265] }, { at: [.1, -.1, 0], r: [.2, .19, .225] }, two({ at: [-.06, -.1, .12], r: [.15, .16, .13] })]
  t.on(HIPS, () => mould(f, pelt, [{ at: [-.02, -.02, 0], r: [.17, .13, .19] }], { from: [0, 0, 0], rings: 4, round: 10, stroke: mousy }))
  t.on(BELLY, () => {
    mould(f, pelt, belly, { from: [.02, -.04, 0], rings: 12, round: 18, front: .3, soft: .06, fold: .04, stroke: mousy }); shaggy(f, brown, skinOf(belly, { from: [.02, -.04, 0], soft: .06 }), { from: .3, to: .82, rows: 4, many: 9, left: .2, right: .8, long: .135, wide: .039, way: [-.2, -1, 0], off: .35, seed: 4, shade: .84 })
    f.fine(() => { fang(f, w.plain(0x57473c), [.292, -.1, 0], [.302, -.1, 0], .014, { sides: 5 }) })
    // A belt that has long given up, with a cheese and the keys of every larder in the country.
    const line = laid(belly, .06, Array.from({ length: f.far ? 10 : 18 }, (_, k): Vec => { const a = k / (f.far ? 10 : 18) * TAU, c = Math.cos(a); return [c * .28, -.17 - c * .05, Math.sin(a) * .28] }), .008); f.bent(strap, [...line, line[0]], .024, { round: 5, flat: .5 })
    const buckle = laid(belly, .06, [[.3, -.22, 0]], .02)[0]; f.at(buckle, [0, -.35, 0], () => { f.plate(gold, [0, 0, 0], [[-.05, -.055], [.05, -.055], [.05, .055], [-.05, .055]].map(([a, b]) => [a, b] as [number, number]), .03, { turn: [PI / 2, 0, 0], edge: .3 }); f.middle(() => fang(f, w.gem(0x6a4a7c), [.01, 0, 0], [.035, 0, 0], .034, { sides: 6 })) })
    f.middle(() => { const at = laid(belly, .06, [[.1, -.22, .26]], .03)[0]; f.at([at[0], at[1] - .1, at[2]], [.4, 0, 0], () => { f.plate(w.matt(0xc09a4c), [0, 0, 0], [[-.07, -.045], [.08, -.045], [-.07, .05]], .075, { edge: .12 }); f.fine(() => { for (const [x, y, r] of [[-.03, -.01, .016], [.02, -.025, .012]] as const) fang(f, w.plain(0x7d5f2a), [x, y, .036], [x, y, .042], r, { sides: 6 }) }) }) })
    f.fine(() => { const at = laid(belly, .06, [[.12, -.22, -.26]], .02)[0]; edge(f, gold, [at[0], at[1] - .04, at[2] - .01], .034, .006, { round: 9, turn: [0, .2, PI / 2] }); for (let k = -1; k < 2; k++) f.at([at[0] + k * .012, at[1] - .07, at[2] - .015], [0, 0, k * .3], () => { f.rod(w.iron(0x6b6f74), [0, -.09, 0], .006, .006, .09, { round: 4 }); f.block(w.iron(0x6b6f74), [.013, -.08, 0], [.024, .02, .006], { edge: 0 }) }) })
  })
  const chest: Lump[] = [{ at: [.0, .13, 0], r: [.17, .2, .215] }, { at: [-.09, .22, 0], r: [.16, .18, .19] }, two({ at: [.0, .27, .14], r: [.11, .1, .125] }), { at: [.05, .24, 0], r: .135, to: [.18, .27, 0], end: .105 }]
  t.on(CHEST, () => {
    mould(f, pelt, chest, { from: [-.02, .1, 0], to: [.0, .22, 0], rings: 9, round: 15, soft: .06, stroke: mousy, part: [.1, 1] })
    // White fur with black tips, and the chain of the mill: its smallest wheel.
    const ruff = skinOf([{ at: [.02, .27, 0], r: [.22, .1, .27] }], { from: [.02, .27, 0] }); shaggy(f, k => k % 7 === 3 ? soot : snow, ruff, { from: .42, to: .84, rows: 3, many: 15, long: .11, wide: .034, way: p => [p[0] * 2, -.7, p[2] * 2], off: .42, closed: true, seed: 8, shade: .78 })
    const path = laid([...chest, ...belly.map((b): Lump => ({ ...b, at: [b.at[0], b.at[1] - .02, b.at[2]] }))], .06, [[.05, .26, .24], [.2, .18, .2], [.27, .06, .11], [.29, .0, 0], [.27, .06, -.11], [.2, .18, -.2], [.05, .26, -.24]], .02); { const beads = curve(path, f.far ? 6 : 26); f.bent(gold, beads, beads.map((_, k) => k % 2 ? .015 : .007), { round: 4 }) } f.at([path[3][0] + .012, path[3][1] - .03, 0], [0, -.15, 0], () => { f.plate(gold, [0, 0, 0], cog(.082, 8, .22, f.far > 0), .024, { turn: [PI / 2, 0, 0], edge: .15 }); f.middle(() => { fang(f, w.gem(0x7a4f5c), [.01, 0, 0], [.036, 0, 0], .038, { sides: 7 }) }) })
  })
  t.on(HEAD, () => {
    const head: Lump[] = [{ at: [-.01, .15, 0], r: [.135, .12, .118] }, { at: [.08, .13, 0], r: .088, to: [.265, .083, 0], end: .046 }, two({ at: [.05, .09, .07], r: [.09, .065, .05] }), two({ at: [.105, .195, .02], r: .024, to: [.035, .23, .085], end: .022, k: .025 }), two({ at: [.2, .07, .032], r: [.07, .034, .028], k: .03 }), two(cut2([.1, .165, .078]))]
    mould(f, pelt, head, { from: [.02, .135, 0], to: [.14, .11, 0], rings: 15, round: 16, caps: [.3, .26], side: [0, 1, 0], soft: .035, fold: .03, dark: .6, stroke: (p, n) => { const pale = rise(-n[1], .1, .7) * rise(p[0], -.02, .1), s = speck(p[0], p[1], p[2], .035); return p[0] > .295 ? [0xb18a80, .8] : pale > .06 ? [0xb7a892, pale * .8] : s > .3 ? 1.14 : s < -.35 ? .82 : undefined } })
    shaggy(f, brown, skinOf(head, { from: [.02, .135, 0], to: [.14, .11, 0], caps: [.3, .26], side: [0, 1, 0], soft: .035 }), { from: .1, to: .38, rows: 3, many: 12, long: .075, wide: .022, way: [-1, -.25, 0], off: .4, seed: 12, shade: .84, closed: false })
    f.ball(rosy, [.302, .1, 0], [.032, .028, .036], { round: 8 }); f.fine(() => f.both(() => fang(f, w.plain(0x4b332e), [.318, .098, .016], [.334, .096, .018], .009, { sides: 4 })))
    f.both(side => { eye(f, [.092, .172, .072], .027, { iris: w.lamp(0xa8662a), white: w.plain(0x33211b), lid: w.skin(0x5f5247), top: .38, low: .2, mean: .6, to: [.34, .05], slit: 1.4 }); fang(f, tooth, [.27, .07, .015], [.262, -.03, .013], .021, { sides: 4, flat: .6, up: [1, 0, 0] })
      // One ear has been in a trap.
      const ear: [number, number][] = side ? [[-.05, -.03], [.05, -.02], [.078, .06], [.05, .12], [.03, .09], [.0, .13], [-.05, .11], [-.075, .04]] : [[-.05, -.03], [.05, -.02], [.08, .05], [.06, .12], [.0, .145], [-.055, .115], [-.078, .04]]; f.at([-.03, .22, .1], [.42, .3, .45], () => { f.plate(pelt, [0, .03, 0], ear, .022, { turn: [PI / 2 - .25, 0, 0], edge: .4 }); f.middle(() => f.plate(rosy, [.012, .032, 0], ear.map(([a, b]) => [a * .74, b * .78 + .008]), .012, { turn: [PI / 2 - .25, 0, 0], edge: .3 })) })
      f.fine(() => { for (let k = 0; k < 3; k++) f.bent(w.plain(0xcfc6b2), [[.255, .085 - k * .01, .035], [.235, .09 - k * .025, .13], [.19 - k * .02, .075 - k * .045, .22]], [.0035, .0028, .001], { round: 3 }) })
    })
    f.at([-.035, .245, .012], [0, .1, .16], () => coronet(f, gold, w.gem(0x74508a), .092, { many: 7, tall: .15, cap: w.cloth(0x5a3440), stones: 3, bent: 2 })); f.mark('muzzle', [.33, .07, 0]).mark('mouth', [.29, .05, 0]).mark('glow', [.11, .175, 0]).mark('top', [-.02, .46, 0])
  }).on(JAW, () => { mould(f, pelt, [{ at: [.07, .028, 0], r: [.11, .042, .07] }, { at: [.19, .04, 0], r: [.075, .026, .036] }], { from: [.08, .03, 0], to: [.16, .035, 0], rings: 7, round: 10, side: [0, 1, 0], stroke: (_, n) => n[1] < 0 ? [0xb7a892, .6] : [0x6d3c3a, .8] }); f.ball(w.skin(0x9c5f5c), [.17, .058, 0], [.075, .012, .024], { round: 6, turn: [0, .1, 0] }); f.both(() => fang(f, tooth, [.247, .05, .011], [.262, .105, .01], .014, { sides: 4 })) })
  brawn(t, { arm: pelt, hand: rosy, leg: pelt, foot: rosy, r: .082, q: .07, h: .068, R: .12, Q: .08, less: .76, hands: ['fist', 'claws'], claw: .07, feet: 'claws', long: .27, broad: .085, nail: w.bone(0x6d5c4a), stroke: mousy })
  t.pair(ARM, () => shaggy(f, brown, skinOf([{ at: [0, 0, 0], r: .085, to: [0, -l.arm, 0], end: .07 }], { from: [0, 0, 0], to: [0, -l.arm, 0] }), { from: .3, to: .85, rows: 3, many: 8, long: .085, wide: .025, off: .4, seed: 6, shade: .84 }))
  t.pair(HAND, (_, side) => { f.turned(gold, [0, -l.fore * .82, 0], [[.052, -.02], [.066, -.016], [.066, .016], [.052, .02]], { round: 10, crease: 3 }); shaggy(f, brown, skinOf([{ at: [0, 0, 0], r: .07, to: [0, -l.fore, 0], end: .05 }], { from: [0, 0, 0], to: [0, -l.fore, 0] }), { from: .2, to: .66, rows: 2, many: 8, long: .07, wide: .02, off: .4, seed: 7, shade: .84 }); if (side) f.fine(() => edge(f, gold, [.015, -l.fore - .1, .01], .023, .008, { round: 7, turn: [0, .0, .1] })) })
  t.pair(LEG, () => shaggy(f, brown, skinOf([{ at: [.01, 0, 0], r: .125, to: [0, -l.thigh, 0], end: .1 }], { from: [0, 0, 0], to: [0, -l.thigh, 0] }), { from: .35, to: .85, rows: 2, many: 8, long: .09, wide: .028, off: .35, seed: 9, shade: .84 }))
  t.on(CHEST, () => sail(f, royal, ermine, { folds: 4, deep: .024, across: 14, down: 8, rim: gold, wide: .05, sides: .05, lining: w.cloth(0x6d4a40), hem: u => .06 * Math.cos(u * 9) + .03 }))
  pin(f, ermine, 0, .46, () => f.at([0, 0, 0], [PI / 2, 0, 0], () => { coronetSign(f) }), .03)
  f.on(HIPS); weave(f, whip, () => horned(f, rosy, TAIL, .042, { many: 17, round: 7, ribs: .07, root: 0x7d6457, tip: 0xc4a89c, blunt: .62 }))
  RATS.forEach((r, i) => ratling(f, rats + i * RAT, r.size, w.matt([0x5b4f46, 0x776859, 0x463e3a, 0x8b7c69][i]), i))
  // A sceptre he took from a statue, whose hand is still on it.
  t.on(PROP, () => {
    f.mark('base', [.1, 0, 0]).mark('tip', [.62, 0, 0]); f.bent(gold, [[-.42, 0, 0], [-.2, 0, 0], [0, 0, 0], [.2, 0, 0], [.42, 0, 0]], [.02, .024, .022, .024, .02], { round: 7 }); for (const x of [-.4, -.13, .13, .3]) f.middle(() => f.turned(gold, [x, 0, 0], [[.022, -.018], [.038, 0], [.022, .018]], { round: 8, turn: [0, -PI / 2, 0], crease: 3 }))
    const stone = w.rock(0x8b877d); f.at([.17, 0, 0], [PI, 0, PI / 2], () => f.middle(() => { f.block(stone, [0, 0, .0], [.09, .055, .06], { edge: .3 }); for (let k = 0; k < 4; k++) f.bent(stone, [[-.034 + k * .023, .02, .03], [-.034 + k * .023, .05, 0], [-.034 + k * .023, .03, -.03]], .011, { round: 4 }) }))
    f.around(5, .06, ([, y, z], _, k) => { const a = k / 5 * TAU, c = Math.cos(a), s = Math.sin(a); fang(f, gold, [.4, c * .022, s * .022], [.6, c * .045, s * .045], .02, { sides: 5, by: [.49, c * .085, s * .085], thick: .85 }) }); f.gem(w.gem(0x7d5a92), [.45, 0, 0], .052, .15, { sides: 7, turn: [0, -PI / 2, 0], tip: .4, foot: .3 }); f.gem(w.lamp(0x9878a8), [.47, 0, 0], .03, .1, { sides: 5, turn: [0, -PI / 2, 0], tip: .45, foot: .35 }); f.mark('spark', [.62, 0, 0])
  })
})
function cut2(at: Vec): Lump { return { at, r: [.04, .028, .03], k: .02, cut: true } }
/** Sewn onto the back of his mantle: a crown over two crossed tails. */
function coronetSign(f: Smith) { f.plate(gold, [0, .02, 0], [[-.1, 0], [-.12, .13], [-.06, .07], [0, .16], [.06, .07], [.12, .13], [.1, 0]], .03, { edge: .1 }); f.middle(() => { for (const s of [1, -1]) f.bent(gold, [[-.12 * s, -.16, 0], [-.04 * s, -.1, .012], [.05 * s, -.07, .012], [.12 * s, -.03, 0]], [.006, .013, .013, .006], { round: 4 }) }) }

// ---- the lord of the dead ------------------------------------------------------------------------------------------
const LI: Build = { carry: 'staff', hip: .62, wide: .07, thigh: .2, shin: .2, ankle: .05, waist: .1, shoulder: [0, .27, .185], neck: [.035, .295, 0], arm: .24, fore: .23, hunch: .1, feet: [.1, .04] }
const STAFF: Prop = [.4, -.26, 1.9, 0, PI / 2 - .06, 0], BOOK: Prop = [.6, -.26, -1.1, .12, .55, 0], under: Vec = [.53, -.52, -1.4]
const lichRig = comesOff(giant(LI, {
  floats: true, lie: [.12, .12],
  rest: (s, t) => { s.prop = [.34, -.32, 2.0, -.1, PI / 2, 0]; s.prop[1] += wave(t, .1) * .03; s.rh = onProp(); s.off = [...BOOK] as Prop; s.off[1] += wave(t, .3) * .05; s.lh = free([under[0], under[1] + wave(t, .25) * .04, under[2]]) },
  ready: (s, t) => { s.prop = [...STAFF] as Prop; s.prop[1] += wave(t, .1) * .04; s.prop[4] += wave(t) * .04; s.rh = onProp(); s.off = [...BOOK] as Prop; s.off[1] += .1 + wave(t, .3) * .05; s.lh = free([under[0], under[1] + .1 + wave(t, .25) * .04, under[2]]); s.jaw = .15 },
  // He has not finished his book yet. Every now and then he turns a page.
  idle: (s, t) => { const k = swell(t, .5, .58, .72, .8), over = clamp((t - .58) / .12); s.head[0] = s.head[0] * .4 - .16; s.head[1] -= .16; s.lh = free([lerp(under[0], .72, k), lerp(under[1], -.05, k), lerp(under[2], lerp(-.55, -1.35, over), k)]); s.jaw = .06 + .05 * wave(t * 6) },
  // He leans into the wind that nobody else feels.
  walk: (s, t) => { s.hips[4] -= .16; s.chest[1] -= .08 + wave(t) * .03; s.head[1] += .16; s.hips[2] += wave(t) * .06; s.hips[5] += wave(t, .1) * .05 }, run: (s, t) => { s.hips[4] -= .4; s.chest[1] -= .1; s.head[1] += .34; s.jaw = .7 + wave(t * 3) * .2; s.prop[4] -= .5 },
  acts: {
    hit: blow({ prop: [STAFF, [-.12, .12, 1.8, .25, 2.35, 0], [1.02, .0, .8, 0, .2, 0], [.96, -.08, .85, 0, .1, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.3, .1, 0, .3, .12, 0], [.4, -.04, 0, -.18, -.18, 0], [.34, -.06, 0, -.14, -.12, 0]], chest: [[.05, 0, 0], [.55, .2, .05], [-.4, -.22, 0], [-.35, -.2, 0]], head: [[0, 0, 0], [0, .1, 0], [0, .08, 0], [0, .05, 0]], jaw: [[.15], [.3], [1], [.5]] }),
    // Five cold fingers.
    hit2: blow({ lh: [under, [-.35, .7, -1.9], [1.1, .02, -.2], [.8, -.35, .7]], off: [BOOK, [.45, .2, -2.6, .5, .6, 0], [.4, .25, -2.8, .7, .6, 0], [.5, .15, -2.3, .5, .6, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.25, .12, 0, -.4, .1, 0], [.5, -.05, 0, .3, -.2, 0], [.42, -.1, 0, .4, -.16, 0]], chest: [[.05, 0, 0], [-.6, .25, 0], [.35, -.25, 0], [.7, -.3, 0]], jaw: [[.15], [.5], [1], [.6]] }),
    hit3: blow({ prop: [STAFF, [.55, .62, 1.0, 0, 1.57, 0], [.62, -.42, .95, 0, 1.57, 0], [.62, -.5, .95, 0, 1.57, 0]], hips: [[0, 0, 0, 0, 0, 0], [-.05, .5, 0, 0, .1, 0], [.12, -.3, 0, 0, -.12, 0], [.12, -.36, 0, 0, -.14, 0]], chest: [[.05, 0, 0], [0, .3, 0], [0, -.25, 0], [0, -.32, 0]], jaw: [[.15], [.5], [1], [.5]] }, (s, t) => joins(s, -.14, swell(t, .08, .22, .7, .92))),
    // The book opens, the staff drinks, and then there is a word.
    cast: spell({ prop: [STAFF, [.5, -.3, 1.2, 0, 1.5, 0], [.12, .82, 1.5, 0, 1.57, 0], [1.05, .3, .8, 0, .5, 0], [.95, .02, .9, 0, .3, 0]], off: [BOOK, [.75, -.2, -.5, .1, .6, 0], [.72, .42, -.7, .2, 1.0, 0], [.8, .3, -1.2, .3, .9, 0], [.8, -.1, -1.1, .2, .6, 0]], lh: [under, [.6, -.4, -.8], [.35, .85, -1.7], [1.05, .1, -.7], [.8, -.25, -1.0]], hips: [[0, 0, 0, 0, 0, 0], [.02, -.2, 0, 0, -.12, 0], [-.18, .62, 0, 0, .16, 0], [.35, .2, 0, 0, -.2, 0], [.3, .05, 0, 0, -.16, 0]], chest: [[.05, 0, 0], [0, -.3, 0], [0, .35, 0], [0, -.25, 0], [0, -.25, 0]], head: [[0, 0, 0], [0, -.15, 0], [0, .3, 0], [0, .1, 0], [0, .1, 0]], jaw: [[.15], [.1], [1], [1.1], [.5]] }),
    // Nobody who hears him laugh wants to know what was funny.
    shout: [(s, t) => { const k = swell(t, .1, .3, .78, .96), ha = wave(t * 7); s.hips[1] += .25 * k + ha * .03 * k; s.chest[1] = .34 * k + ha * .05 * k; s.head[1] = .4 * k + ha * .08 * k; s.jaw = k * (.65 + .5 * ha); s.shrug[0] += .06 * k * ha; s.shrug[1] += .06 * k * ha; s.lh = free([lerp(under[0], .1, k), lerp(under[1], .25, k), lerp(under[2], -2.2, k)]); s.off[1] += .3 * k; s.prop[2] += .5 * k; s.prop[1] += .3 * k }, 44, 1.8],
    channel: [(s, t) => { const a = wave(t); s.hips[1] += .42 + a * .06; s.chest[1] = .2 + a * .05; s.head[1] = .25 + a * .05; s.jaw = .5 + .2 * wave(t * 5); s.prop = [.85, .15 + a * .05, .0, t * TAU, PI / 2, 0]; s.rh = free([.55, .05 + a * .06, 1.1]); s.lh = free([.55, .05 + a * .06, -1.1]); s.off = [.3, .55 + a * .06, -2.2, .6, .8, 0] }, 34, 1.7],
    // Out of the ground he comes, crown first.
    rise: [(s, t) => { const k = 1 - (1 - clamp(t / .62)) ** 2, up = swell(t, .56, .72, .86, 1); s.hips[1] += (k - 1) * 2.9 + .3 * up; s.chest[1] = -.35 * (1 - k) + .3 * up; s.head[1] = -.4 * (1 - k) + .35 * up; s.jaw = up; s.lh = free([lerp(under[0], .1, up), lerp(lerp(-.1, under[1], k), .5, up), lerp(under[2], -2, up)]); s.prop[1] += .3 * up + (1 - k) * .3; s.off[1] += (1 - k) * .5 }, 46, 1.9],
    // The light goes out, and a heap of cloth sinks down with nobody in it.
    die: [(s, t) => { const k = clamp((t - .12) / .5), e = k * k * (3 - 2 * k), low = -(.62 - .1) / .4, wob = Math.sin(clamp(t / .3) * PI); s.hips[1] = lerp(.16, low, e); s.hips[0] = wob * -.2; s.hips[4] = wob * .1 - e * .25; s.chest[1] = wob * .3 - e * 1.05; s.head[1] = wob * .5 - e * .4; s.jaw = .8; s.right = [-.1, .1 * (1 - e), .3, -1.2, .4]; s.left = [.1, .1 * (1 - e), -.3, -1.2, -.4]; s.rh = free([lerp(.4, .5, e), lerp(-.1, .1, e), lerp(1.5, 1.4, e)]); s.lh = free([lerp(.5, .35, e), lerp(.2, .05, e), lerp(-1.4, -1.6, e)]); s.prop = [lerp(.4, .7, e), lerp(-.2, .24, e), lerp(1.75, 2.1, e), lerp(0, .5, e), lerp(1.5, 0, e * e), lerp(0, 1.5, e)]; s.off = [lerp(.78, 1.0, e), lerp(-.1, .24, e * e), lerp(-.95, -2.0, e), .6 * e, .55 * (1 - e), .1] }, 50, 1.9],
  },
}), ['die', 'die2'], [HEAD, JAW], .34, [.52, .1, .16], turn(.5, -.2, .75))
const li = solids(LI, .7), crypt = new Loom(lichRig, { idle: t => [-.5 + .3 * wave(t), .25, .3 * wave(t, .2)], guard: t => [-.6 + .3 * wave(t), .3, .3 * wave(t, .2)], cast: t => [-.8, t > .1 && t < .5 ? 3 : .2, .6 * wave(t * 3)], channel: t => [-.4, 2.6, .9 * wave(t * 2)] })
const robe = crypt.net({ on: HIPS, across: 10, down: 5, ring: true, stiff: [.16, .04], over: li.legs, off: .02, drag: 2.6, at: skirt(.115, .245, .6, { top: .05, wide: 1.12, back: .06 }) })
const shroud = crypt.net({ on: CHEST, across: 7, down: 5, stiff: [.14, .015], over: [[CHEST, [0, .2, -.06], HIPS, [-.02, -.05, 0], .15], [CHEST, [0, .2, .06], HIPS, [-.02, -.05, 0], .15], [HIPS, [-.02, -.05, 0], HIPS, [-.06, -.5, 0], .19]], off: .025, way: [-1, 0, 0], at: (u, v) => [-.13 - .1 * Math.sin(Math.min(1, v * 1.5) * 1.57) - .05 * v + .1 * u * u, .3 - .86 * v, u * (.21 + .12 * v)] })
const stole = crypt.net({ on: HIPS, across: 3, down: 4, stiff: [.1, .02], over: li.legs, off: .05, way: [1, 0, 0], at: (u, v) => [.135 + .09 * v ** .8 - .01 * u * u, .04 - .5 * v, u * (.06 + .015 * v)] })
const sleeve = (side: 0 | 1) => crypt.net({ on: HAND[side], across: 8, down: 3, ring: true, stiff: [.3, .05], drag: 3, at: (u, v) => { const a = u * TAU, r = .052 + .062 * v; return [Math.cos(a) * r + .035 * v, -.02 - .19 * v, Math.sin(a) * r] } }), cuffs = [sleeve(0), sleeve(1)] as const
/** The page that is just being turned, and the wheel of thorns behind his head. */
const leaf = crypt.mover(1, true, (pose, first, t, clip) => { const k = clip === 'idle' ? clamp((t - .58) / .13) : clip === 'cast' ? (t * 7) % 1 : clip === 'channel' ? (t * 5) % 1 : 0; pose.hang(first, OFF, [0, .016, 0], turn(0, 0, 1.45 - 2.9 * k)) })
const wheel = crypt.mover(1, true, (pose, first, t, clip) => { const turns = clip === 'cast' ? 3 * t * t : clip === 'channel' ? t : clip === 'idle' ? t / 3 : clip.startsWith('hit') ? t / 3 : clip === 'shout' ? t * 2 / 3 : t / 3; pose.hang(first, CHEST, [-.13, .5, 0], turn(0, .12, turns * TAU)); if (clip.startsWith('die')) { const k = clamp((t - .2) / .3); pose.hang(first, CHEST, [-.13 - k * .2, .5, 0], turn(0, .12 + k * 1.2, t)) } })
const bony = w.bone(0xb9ad8c, 0xcdc2a2), aged: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .03); return n[1] < -.4 ? .72 : s > .3 ? 1.12 : s < -.3 ? [0x8d7f60, .5] : undefined }
const dusk = w.cloth(0x4a4157, 0x5b506b), night = w.cloth(0x2d2934, 0x3a3543), dull = w.cloth(0x7d6a44), wisp = w.lamp(0x7f8fc4), core = w.lamp(0xb9c4e6)
const lichModel = boss('lich', LI, crypt.rig(), t => {
  const { f, l } = t
  t.on(HIPS, () => {
    sail(f, night, robe, { folds: 7, deep: .018, across: 18, down: 6, hem: tongues(8, .1, true, .14) }); sail(f, dusk, robe, { folds: 6, deep: .024, across: 18, down: 6, to: .84, hem: tongues(6, .1, true, .1), rim: gold, wide: .04, lift: .02, lining: night })
    f.on(HIPS); f.turned(gold, [0, .06, 0], [[.112, -.034], [.13, -.026], [.13, .026], [.112, .034]], { round: 14, wide: 1.12, crease: 3 }); f.middle(() => f.around(9, .13, ([x, , z], _, k) => { if (k) fang(f, k % 2 ? wisp : gold, [x, .06, z * 1.12], [x * 1.12, .06, z * 1.25], .015, { sides: 5 }) })); f.at([.135, .055, 0], () => trophy(f, .048, { eye: wisp, look: gold }))
    f.ball(w.lamp(0x4e5788), [-.04, -.42, 0], [.1, .07, .1], { round: 7 }); flames(f, wisp, [-.05, -.5, 0], .22, 5); f.mark('ghost', [-.05, -.52, 0]).mark('ghost2', [-.12, -.46, .06])
  })
  t.on(HIPS, () => { sail(f, dull, stole, { folds: 1, deep: .008, across: 6, down: 6, hem: u => .12 * Math.abs(u), rim: gold, wide: .07, sides: .1, lining: night }) }); for (const [v, r] of [[.3, .03], [.6, .034]] as const) pin(f, stole, 0, v, () => f.at([0, 0, 0], [PI / 2, 0, 0], () => f.plate(night, [0, 0, 0], [[0, -r * 1.5], [r, 0], [0, r * 1.5], [-r, 0]], .008, { edge: 0 })), .01)
  t.on(CHEST, () => {
    // Under the shroud there is only a cage of ribs, and what beats in it is not a heart.
    f.ball(w.plain(0x17141c), [-.03, .14, 0], [.085, .17, .1], { round: 9 }); f.gem(wisp, [.055, .1, 0], .036, .11, { sides: 6, tip: .5, foot: .4 }); f.gem(core, [.075, .125, 0], .02, .06, { sides: 5, tip: .5, foot: .4 }); f.mark('glow2', [.1, .15, 0])
    f.bent(bony, [[.12, .235, 0], [.135, .17, 0], [.125, .09, 0]], [.018, .017, .008], { round: 5, flat: .6 }); f.bent(bony, [[-.05, -.08, 0], [-.075, .04, 0], [-.09, .16, 0], [-.05, .3, 0]], .024, { round: 6 })
    f.both(() => { for (let k = 0; k < 5; k++) { const y = .235 - k * .048, d = 1 - k * .06; f.bent(bony, [[-.09, y + .03, .012], [-.06, y + .025, .1 * d], [.03, y + .0, .128 * d], [.1 * d, y - .024, .075 * d], [k < 3 ? .132 : .115, y - .03, k < 3 ? .012 : .04]], [.011, .012, .012, .011, .008], { round: 4 }) } f.bent(bony, [[.1, .27, .012], [.06, .29, .08], [.0, .285, .16]], [.014, .012, .014], { round: 5 }) })
    // The collar of a prince, and shoulders that were in fashion when the sea was still a wood.
    standing(f, dusk, w.cloth(0x6a5670), [-.0, .24, 0], { low: .11, high: .23, tall: .24, open: 2.1, tip: .1 }); f.middle(() => { const n = 8, rim = Array.from({ length: n + 1 }, (_, i): Vec => { const u = i / n * 2 - 1, a = u * 2.1; return [-Math.cos(a) * .232, .24 + .24 + .1 * u * u, Math.sin(a) * .232] }); f.bent(gold, rim, .011, { round: 4 }) })
    sail(f, dusk, shroud, { folds: 5, deep: .024, across: 14, down: 8, hem: tongues(6, .1, false, .14), rim: gold, wide: .035, sides: .05, lining: night, lift: .006 }); f.on(CHEST)
  })
  pin(f, shroud, 0, .4, () => f.at([0, 0, 0], [PI / 2, 0, 0], () => { f.plate(gold, [0, 0, 0], Array.from({ length: 16 }, (_, k): [number, number] => { const a = k / 16 * TAU, r = k % 2 ? .065 : k % 4 ? .1 : .14; return [Math.cos(a) * r, Math.sin(a) * r] }), .03, { edge: .1 }); f.middle(() => f.plate(night, [0, 0, .004], Array.from({ length: 8 }, (_, k): [number, number] => [Math.cos(k * PI / 4) * .042, Math.sin(k * PI / 4) * .042]), .032, { edge: 0 })) }), .022)
  t.pair(CAP, () => { f.at([0, .02, .01], [0, 0, .32], () => { for (const [k, r] of [[0, .15], [1, .12], [2, .088]] as const) { f.turned(k % 2 ? night : dusk, [0, .01 + k * .042, 0], [[r * 1.02, -.05], [r * .86, .0], [r * .3, .045], [0, .055]], { round: 11 }); f.middle(() => edge(f, gold, [0, -.038 + k * .042, 0], r * 1.0, .009, { round: 11 })) } fang(f, gold, [0, .13, 0], [.0, .26, .03], .03, { sides: 6 }); f.middle(() => fang(f, wisp, [0, .1, .0], [0, .17, .045], .03, { sides: 6 })) }) })
  skullFace(t, bony, wisp, core, aged)
  t.on(HEAD, () => { f.at([-.02, .232, 0], [0, .06, 0], () => coronet(f, gold, w.gem(0x66749c), .118, { many: 9, tall: .17, flare: 1.18, band: .05, wide: .93, stones: 3 })); f.mark('mouth', [.13, .05, 0]).mark('glow', [.12, .155, 0]).mark('top', [0, .5, 0]) })
  // A wheel of thorns turns behind him like a black sun.
  f.on(wheel); f.turned(gold, [0, 0, 0], [[.232, -.012], [.262, -.012], [.262, .012], [.232, .012]], { round: 20, turn: [0, PI / 2, 0], crease: 3 }); f.around(9, 1, ([a, , b], _, k) => { fang(f, gold, [0, a * .25, b * .25], [0, a * (k % 3 ? .36 : .47), b * (k % 3 ? .36 : .47)], k % 3 ? .02 : .03, { sides: 4 }); f.fine(() => { if (k % 3 === 0) fang(f, wisp, [.0, a * .247, b * .247], [.03, a * .247, b * .247], .02, { sides: 5 }) }) })
  t.pair(ARM, () => { f.turned(dusk, [0, 0, 0], [[.05, -l.arm - .02], [.062, -l.arm * .7], [.078, -l.arm * .3], [.07, .02], [.0, .06]], { round: 10 }) })
  t.pair(HAND, (_, side) => { f.bent(bony, [[.012, .01, .01], [.016, -.1, .014], [.008, -l.fore, .008]], [.02, .013, .018], { round: 5 }); f.middle(() => f.bent(bony, [[-.012, .0, -.01], [-.018, -.1, -.014], [-.008, -l.fore, -.008]], [.014, .011, .014], { round: 4 })); f.at([0, -l.fore, 0], () => clawed(f, bony, .05, side ? .055 : .03, w.bone(0x6f6450), { thin: .62, bend: side ? .6 : 2.2 })); sail(f, dusk, cuffs[side], { folds: 4, deep: .008, across: 11, down: 4, rim: gold, wide: .12, lining: night, hem: u => .16 * (.5 - .5 * Math.cos(u * TAU)) - .1 }) })
  // Black wood that grew over a grave.
  t.on(PROP, () => {
    const wood = w.wood(0x3b322e, 0x4a3f39); f.mark('base', [.2, 0, 0]).mark('tip', [.72, 0, 0]).mark('muzzle', [.62, 0, 0]).mark('spark', [.56, 0, 0]); f.bent(wood, [[-.7, 0, 0], [-.5, .008, .006], [-.3, -.008, 0], [-.1, .006, -.006], [.1, 0, .006], [.28, -.006, 0], [.42, 0, 0]], [.012, .021, .019, .023, .021, .024, .026], { round: 7 }); f.gem(gold, [-.665, 0, 0], .022, .1, { sides: 5, turn: [0, PI / 2, 0] }); for (const x of [-.16, .15, .38]) f.turned(gold, [x, 0, 0], [[.022, -.022], [.034, 0], [.022, .022]], { round: 8, turn: [0, -PI / 2, 0], crease: 3 })
    for (const s of [1, -1]) { horned(f, w.bone(0x4c443a), [[.4, .02 * s, 0], [.46, .115 * s, 0], [.57, .15 * s, 0], [.68, .1 * s, 0], [.73, .03 * s, 0]], .028, { many: 9, round: 6, ribs: .1, tip: 0xb4a684 }); f.middle(() => fang(f, w.bone(0x4c443a), [.5, .13 * s, 0], [.5, .22 * s, 0], .016, { sides: 4 })) } f.gem(wisp, [.5, 0, 0], .05, .15, { sides: 6, turn: [0, -PI / 2, 0], tip: .4, foot: .35 }); f.gem(core, [.52, 0, 0], .028, .1, { sides: 5, turn: [0, -PI / 2, 0], tip: .5, foot: .4 })
    for (const s of [1, -1]) f.at([.41, 0, s * .03], [s * PI / 2, 0, 0], () => trophy(f, .034, { eye: wisp, jaw: false, crack: false, look: bony }))
  })
  // The book. It lies open with its back along the way ahead.
  t.on(OFF, () => {
    const skinny = w.leather(0x4b3530), page = w.paper(0xb3a27c); f.both(() => { f.at([0, 0, 0], [0, 0, -.2], () => { f.block(skinny, [0, -.004, .092], [.24, .014, .18], { edge: .1 }); f.loft(page, [0, .012, .0], [[-.108, .0, .02, .0], [.108, .0, .02, .0]], { round: 4 }); f.block(page, [0, .014, .084], [.216, .026, .158], { edge: .12 }); f.fine(() => { for (let k = 0; k < 5; k++) f.block(w.plain(0x5c4c40), [.075 - k * .036, .0285, .084], [.008, .002, .11 - k % 2 * .03], { edge: 0 }); fang(f, gold, [.112, 0, .176], [.135, 0, .19], .02, { sides: 4 }); fang(f, gold, [-.112, 0, .176], [-.135, 0, .19], .02, { sides: 4 }) }) }) }); f.bent(skinny, [[-.12, -.012, 0], [.12, -.012, 0]], .02, { round: 6 }); f.middle(() => { f.gem(wisp, [.03, .03, .08], .014, .02, { sides: 5 }) })
  })
  f.on(leaf); f.sheet(w.paper(0xc0b08a), [0, 1, 2, 3].map(k => [-.1, .1].map((x): Vec => [x, k * .048, -Math.sin(k / 3 * PI) * .016])), .002)
})

export const CROWNED: Kin = { ratking: sized(ratModel, 1.79), lich: sized(lichModel, 1.44) }
