// Two with too many of something. The hydra, of which somebody once cut off a head and has been sorry ever since, and the child of
// a kraken, which has come up the river because it was hungry.
import type { Model } from '../../scene/cast'
import { creature, type Creature } from '../creatures'
import type { Kin } from '../kin'
import { type ClipName, type Key, STRIKE, times, track, turn, wave } from '../moves'
import { Tamer } from '../pelt'
import * as w from '../wear'
import type { Smith, Vec } from '../wear'
import { ink, MUSCLES, PI, sole, tooth } from './bossBody'
import { bands, barnacle, bead, brushed, cup, cut, eye, fang, fleck, horned, laid, leaflet, type Lump, mould, rise, skinOf, speck, type Stroke, teeth, two } from './bossFlesh'
import { also, bends, between, limber, row, strung, swell } from './bossKit'
import { Loom } from './loom'
import { sized } from './tack'

const clamp = (v: number) => Math.max(0, Math.min(1, v)), TAU = PI * 2, lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Drawn back, landed, through it, home again. */
const beat = (stance: readonly number[], back: readonly number[], land: readonly number[], after: readonly number[], late = 0): Key[] => [[0, stance], [.27 + late, back.map((v, k) => stance[k] + (v - stance[k]) * .93), 'o'], [.38 + late, back], [STRIKE + late, land, 'i'], [.55 + late, after, 'o'], [.72 + late * .5, after], [1, stance]]

// ---- the hydra -------------------------------------------------------------------------------------------------------
const HYDRA: Creature = { high: .56, long: .5, neck: { at: [.1, .05, 0], parts: 1, long: .04, up: .2 }, tail: { at: [-.26, .0, 0], parts: 7, long: .118, up: -.06 }, front: { at: [.02, -.08, .2], foot: [.56, .32], a: .22, b: .2, c: .1 }, hind: { at: [-.06, -.05, .21], foot: [-.1, .33], a: .24, b: .2, c: .13 }, gait: 'lumber', blows: ['butt', 'butt', 'tail'], cast: 'howl' }
const { rig: trunkRig, bones: B } = creature(HYDRA), swamp = new Loom(trunkRig), PART = .215, JOINTS = 5
/** Where a neck grows, how far it is turned aside, how steep it rises, how much it bows, and its size. The last two share one stump. */
const NECKS = [{ at: [.07, .13, 0], yaw: 0, up: 1.88, bow: .345, size: 1.04 }, { at: [.05, .07, .17], yaw: .98, up: 1.5, bow: .33, size: .97 }, { at: [.05, .07, -.17], yaw: -.94, up: 1.42, bow: .315, size: .97 }, { at: [-.07, .2, .1], yaw: .5, up: 1.85, bow: .26, size: .66 }, { at: [-.07, .2, .1], yaw: -.75, up: 2.1, bow: .3, size: .62 }] as const
interface Neck { lift: number; bow: number; aside: number; nod: number; look: number; jaw: number }
/** What the necks do: `u` draws one back (below 0) or throws it ahead (up to 1). */
const thrust = (n: Neck, u: number) => { if (u > 0) { n.lift -= u * 1.38; n.bow -= u * .2 } else { n.lift -= u * .32; n.bow -= u * .16 } }
function necks(i: number, t: number, clip: ClipName): Neck {
  const own = i * .31, a = wave(t + own), n: Neck = { lift: a * .05, bow: wave(t + own, .2) * .025, aside: wave(t + own, .35) * .07, nod: wave(t * 2 + own) * .05, look: 0, jaw: .1 + Math.max(0, wave(t * 2, own)) * .12 }, big = i < 3
  const bite = (late: number) => { const [u, jaw, nod] = track(t, beat([0, .25, 0], [-1, .6, .1], [1, 1, -.12], [.86, 0, .05], late)); thrust(n, u); n.jaw = t > STRIKE + late && t < .66 + late ? Math.max(0, 1 - (t - STRIKE - late) * 16) : jaw; n.nod = nod; if (t > .52 + late && t < .76) n.look = Math.sin((t - .52) * 46) * .35 }
  if (clip === 'idle') { n.look = track((t + own * 1.7) % 1, [[0, [0]], [.12, [.5]], [.36, [.5]], [.46, [-.5]], [.72, [-.4]], [.84, [0]], [1, [0]]])[0] * (big ? 1 : 1.4); if (i === 1 || i === 2) { const k = swell(t, .52, .57, .62, .72); n.look += (i === 1 ? -1 : .8) * k; n.jaw += k * .8; thrust(n, (i === 1 ? .22 : -.4) * k) } }
  else if (clip === 'guard') { n.lift += .06; n.bow += .05; n.jaw = .3 + a * .12; n.aside *= 1.6 }
  else if (clip === 'walk') { n.nod += wave(t * 2, .1) * .06; n.lift -= .06 - wave(t * 2, own) * .04 } else if (clip === 'run') { n.lift -= .85; n.bow -= .13; n.jaw = .6 }
  else if (clip === 'hit') { if (!i) bite(0); else thrust(n, track(t, beat([0], [-.4], [.25], [.15]))[0]) }
  else if (clip === 'hit2') { if (i === 1) bite(-.04); else if (i === 2) bite(.05); else if (!big) bite(i === 3 ? .02 : .08); else thrust(n, track(t, beat([0], [.2], [-.5], [-.4]))[0]) }
  else if (clip === 'hit3') { const [u, s] = track(t, beat([0, 0], [-.3, .3], [-.5, -.5], [-.3, -.6])); thrust(n, u); n.look = s; n.jaw = .6 }
  else if (clip === 'cast' || clip === 'channel') { const [u, up, jaw] = clip === 'channel' ? [0, .7 + a * .1, .7] : track(t, [[0, [0, 0, .1]], [.3, [-.5, 1, .2], 'o'], [.41, [-.7, 1.1, .3]], [STRIKE + .02, [.62, 0, 1], 'i'], [.86, [.62, 0, 1]], [1, [0, 0, .1]]]); thrust(n, u); n.lift += up * .16; n.bow -= up * .13; n.aside *= 1 + up; n.jaw = jaw; if (t > STRIKE && clip === 'cast') { n.look = Math.sin((t - STRIKE) / .4 * TAU + i) * .3; n.nod -= .1 } }
  else if (clip === 'shout' || clip === 'cheer') { const k = clip === 'cheer' ? 1 : swell(t, .08 + i * .03, .3 + i * .02, .8, 1); n.lift += .1 * k; n.bow -= .1 * k; n.nod += .55 * k + wave(t * 11, own) * .04 * k; n.jaw = k; n.aside += wave(t * 5, own) * .05 * k }
  else if (clip === 'hurt') { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2); n.lift += .3 * k; n.look = (i % 2 ? .8 : -.8) * k; n.jaw = k }
  else if (clip === 'stun') { n.lift -= .8 + a * .1; n.bow += .02; n.aside = wave(t + own) * .16; n.nod = -.4 + wave(t * 2 + own) * .2; n.look = wave(t + own, .2) * .6; n.jaw = .6 }
  else if (clip === 'air') { n.aside = wave(t * 2 + own) * .3; n.lift += wave(t + own) * .4; n.jaw = 1 }
  else if (clip === 'rise') { const k = 1 - swell(t, .1 + i * .07, .34 + i * .07, 2, 3); n.lift -= 1.95 * k; n.nod -= .4 * k; const r = swell(t, .66, .76, .88, 1); n.nod += .5 * r; n.jaw = Math.max(n.jaw * (1 - k), r) }
  else if (clip.startsWith('die')) { const k = clamp((t - .1 - i * .035) / .5), f = Math.sin(clamp(t / .32) * PI); n.lift += f * .3 - k * k * (1.95 + (i % 3) * .2); n.aside = wave(t * 2, own) * .2 * (1 - k) + (i % 2 ? .14 : -.12) * k; n.nod = f * .5 - k * .2; n.look = (i % 2 ? .5 : -.5) * k; n.jaw = .8 - .3 * k }
  return n
}
const NECK = JOINTS + 2, chains = swamp.mover(NECKS.length * NECK, false, (pose, first, t, clip) => {
  const chest = clip.startsWith('die') ? between(pose.turned(B.CHEST), turn(0), clamp(t * 1.8)) : pose.turned(B.CHEST)
  NECKS.forEach(({ at, yaw, up, bow, size }, i) => {
    const n = necks(i, t, clip), bones = row(first + i * NECK, JOINTS), small = i > 2 ? .4 : 1, [p, q] = limber(pose, bones, PART * size, [pose.spot(B.CHEST, at as unknown as Vec), chest], k => k ? turn(n.aside + (k > 2 ? n.look * .08 : 0), -(bow + n.bow) * (k > 2 ? 1.12 : 1)) : times(turn(yaw * (i > 2 ? .4 : 1)), turn(i > 2 ? yaw * .6 : 0, up + n.lift * (i > 2 ? .8 : 1))), k => .1 * size - k * .008)
    // The head looks where it likes, not where its neck points.
    const d = pose.turned(B.BODY), level = times(d, turn(yaw * .45 * small + n.look, n.nod - .06)), mix = q.reduce((s, v, k) => s + v * level[k], 0) < 0 ? -1 : 1, l = q.map((v, k) => v * .22 * mix + level[k] * .78), r = Math.hypot(...l), head = l.map(v => v / r) as unknown as typeof q
    pose.put(bones[JOINTS - 1] + 1, [p[0], Math.max(.07 * size, p[1]), p[2]], head); pose.hang(bones[JOINTS - 1] + 2, bones[JOINTS - 1] + 1, [0, 0, 0], turn(0, -n.jaw * .62))
  })
})
const hydraRig = swamp.rig()
const green = w.scale(0x616b52, 0x7a8364), pale = w.skin(0xc4b388, 0xb09d74), purple = w.leather(0x5a4d5e, 0x6d5f70), maw = w.skin(0x7a4744), amber = w.lamp(0xc99a4a), dim = w.scale(0x4c5645, 0x5a6551), slate = w.bone(0x746a68, 0x8f857d), tongue = w.skin(0x8a5650)
/** Dark along the back, blotched on its sides, pale below. */
const bog: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .07); return n[1] < -.5 ? [0xa99a76, rise(-n[1], .5, .85)] : n[1] > .45 ? [0x424b3c, (n[1] - .45) * 1.1] : s > .25 ? [0x4c5645, (s - .25) * 1.4] : s < -.35 ? [0x8a9074, (-s - .35) * 1.2] : undefined }
const headOf = (f: Smith, first: number, s: number, i: number) => {
  const at = (x: number, y: number, z: number): Vec => [x * s, y * s, z * s], small = i > 2, skull: Lump[] = [{ at: at(-.01, .02, 0), r: at(.115, .078, .092) }, { at: at(.06, .01, 0), r: .068 * s, to: at(.27, -.02, 0), end: .043 * s }, two({ at: at(.09, .072, .05), r: at(.07, .022, .024), turn: [-.2, -.12, 0] }), two({ at: at(.285, .008, .026), r: at(.03, .024, .02) }), two({ at: at(-.02, -.01, .068), r: at(.075, .055, .036) }), two(cut({ at: at(.105, .044, .082), r: at(.034, .02, .022), k: .008 }))]
  f.on(first); mould(f, green, skull, { from: at(-.03, .01, 0), to: at(.24, -.012, 0), rings: small ? 7 : 10, round: small ? 8 : 12, caps: [.2, .16], soft: .03 * s, fold: .025, stroke: bog }); f.both(() => { bead(f, at(.112, .048, .072), .029 * s, amber, dim, { to: .62 }); horned(f, slate, [at(-.04, .07, .055), at(-.15, .14, .085), at(-.29, .15, .08), at(-.36, .1, .07)], .034 * s, { many: small ? 5 : 7, round: small ? 5 : 6, ribs: .12, tip: 0xb9ae98 }); f.middle(() => { fang(f, slate, at(-.05, -.0, .09), at(-.17, .0, .15), .024 * s, { sides: 5, by: at(-.1, -.01, .13) }); fang(f, ink, at(.3, .012, .032), at(.306, .012, .046), .011 * s, { sides: 5 }) }) })
  // A frill that stands up behind its cheeks.
  if (!small) f.middle(() => f.both(() => { f.sheet(purple, [[at(-.05, .07, .06), at(-.06, .02, .09), at(-.05, -.04, .08)], [at(-.19, .13, .13), at(-.2, .02, .17), at(-.17, -.08, .14)]], .006 * s); f.fine(() => { for (const [y, z, u, v] of [[.07, .06, .15, .14], [-.04, .08, -.1, .15]]) f.bent(green, [at(-.05, y, z), at(-.21, u, v)], [.012 * s, .004 * s], { round: 4 }) }) }))
  teeth(f, tooth, at(.275, -.035, 0), [.2 * s, .044 * s], small ? 6 : 10, .036 * s, { down: true, seed: 3 + i, spread: 1.35, thick: .011 * s }); f.both(() => fang(f, tooth, at(.25, -.035, .036), at(.262, -.12, .036), .014 * s, { sides: 4, by: at(.268, -.08, .038) }))
  f.on(first + 1); mould(f, green, [{ at: at(-.02, -.045, 0), r: at(.07, .036, .075) }, { at: at(.02, -.055, 0), r: .044 * s, to: at(.25, -.058, 0), end: .027 * s }], { from: at(0, -.05, 0), to: at(.22, -.057, 0), rings: small ? 5 : 7, round: small ? 7 : 9, soft: .03 * s, stroke: bog }); f.ball(maw, at(.1, -.034, 0), at(.14, .016, .04), { round: 5 }); f.middle(() => { f.bent(tongue, [at(.02, -.02, 0), at(.16, -.005, 0), at(.29, -.02, 0)], [.018 * s, .016 * s, .009 * s], { round: 5, flat: .5 }); for (const z of [-1, 1]) f.bent(tongue, [at(.28, -.02, 0), at(.36, -.025, .025 * z)], [.008 * s, .002 * s], { round: 3 }) })
  teeth(f, tooth, at(.25, -.04, 0), [.19 * s, .032 * s], small ? 5 : 8, .03 * s, { seed: 9 + i, spread: 1.3, thick: .01 * s }); if (!small) f.on(first).mark('mouth', at(.28, -.04, 0)).mark('muzzle', at(.32, -.04, 0)).mark('tip', at(.3, -.04, 0)).mark('base', at(0, 0, 0)).mark('glow', at(.12, .045, 0)); if (!i) f.mark('top', at(0, .2, 0))
}
const hydra: Model = { name: 'hydra', rig: hydraRig, build: f => {
  const t = new Tamer(f, HYDRA, B), back: Lump[] = [{ at: [-.08, .0, 0], r: [.27, .23, .25] }, { at: [.2, .0, 0], r: .22, to: [.45, .02, 0], end: .23 }, two({ at: [-.08, -.02, .15], r: [.16, .16, .11] })], front: Lump[] = [{ at: [-.14, -.01, 0], r: [.27, .23, .24] }, { at: [.05, .01, 0], r: [.2, .2, .23] }, two({ at: [.05, .06, .15], r: [.155, .16, .13] }), { at: [.08, .12, 0], r: [.15, .15, .13] }, two({ at: [.0, -.08, .17], r: [.11, .12, .09] })]
  t.on(0, () => { mould(f, green, back, { from: [-.12, .0, 0], to: [.4, .01, 0], rings: 9, round: 15, caps: [.3, .1], soft: .09, stroke: bog }) }); t.on(B.CHEST, () => { mould(f, green, front, { from: [-.16, .0, 0], to: [.06, .03, 0], rings: 8, round: 15, caps: [.16, .34], soft: .08, stroke: (p, n) => n[0] > .35 && p[0] > .08 ? [0xb7a67c, rise(n[0], .35, .75) * .85] : bog(p, n) }) })
  // Horny plates under the belly, spines along the back, and water weeds that it has not noticed for years.
  t.on(0, () => f.at([0, .0, 0], () => bands(f, pale, x => .226 - Math.abs(x - .08) * .05, -.28, .42, 6, { half: .95, lift: .014, wide: .98 })))
  const spine = (x: number, y: number, h: number, on: number) => { f.on(on); leaflet(f, purple, [x + .04, y - .02, 0], [x - .08, y + h, 0], h * .3, [0, 0, 1], { bend: .02, at: .3, shade: .8 }); f.fine(() => fang(f, slate, [x + .045, y - .03, 0], [x - .085, y + h * 1.04, 0], .016, { sides: 4, by: [x + .01, y + h * .5, 0] })) }
  for (let k = 0; k < 4; k++) spine(-.26 + k * .14, .2 + Math.sin(k + .5) * .02, .12 + k * .015, 0); spine(-.08, .22, .16, B.CHEST); f.on(0); f.fine(() => { for (let k = 0; k < 9; k++) { const u = k * 2.4, x = -.2 + (k % 5) * .11, z = Math.sin(u) * .2; leaflet(f, w.matt(0x6f6d45, 0x807c52), [x, .15, z], [x - .1, .06 - (k % 3) * .03, z * 1.5], .02, [0, 1, z], { bend: .3 }) } })
  // An arrow and a broken lance: people have tried.
  f.fine(() => { f.on(B.CHEST).bent(w.pole(0x7d6446), [[-.12, .16, -.14], [-.2, .3, -.26], [-.24, .37, -.32]], .012, { round: 5 }); f.on(0).bent(w.pole(0x7d6446), [[.1, .14, .16], [.06, .27, .24]], .009, { round: 4 }); leaflet(f, w.cloth(0x8a8272), [.075, .22, .21], [.03, .33, .28], .03, [1, 0, 0]) })
  strung(f, B.TAIL.map(b => b), -HYDRA.tail!.long, () => { const L = HYDRA.tail!.long, n = f.far > 1 ? 6 : f.far ? 8 : 13, rings = Array.from({ length: n + 1 }, (_, k) => { const u = k / n, r = .17 * (1 - u) ** .8 + .012; return [-u * L * 7.3 + .06, 0, r * .92, r] as const }); brushed(f, bog, () => f.loft(green, [0, 0, 0], [...rings].reverse(), { round: 11 })) }); B.TAIL.forEach((b, k) => { if (k < 6) spine(-.05, .13 * (1 - k / 7) ** .8 + .005, .13 - k * .014, b) })
  f.on(B.TAIL[6]); f.middle(() => { for (const [y, z] of [[.05, .1], [.05, -.1], [.12, 0]]) fang(f, slate, [-.08, 0, 0], [-.22, y, z], .022, { sides: 5 }) })
  // Its necks, and the stump out of which two new ones have grown.
  NECKS.forEach(({ size: s }, i) => {
    const first = chains + i * NECK, bones = row(first, JOINTS), L = PART * s, small = i > 2, r0 = small ? .082 : .122 * s, r1 = small ? .05 : .072 * s
    strung(f, bones, L, () => {
      const n = f.far > 1 ? 5 : f.far ? 6 : 9, rings = Array.from({ length: n + 1 }, (_, k) => { const u = k / n, r = r0 + (r1 - r0) * rise(u, 0, .8) + (u > .92 ? .006 : 0); return [-.07 + u * (L * JOINTS + .09), 0, r, r * .96] as const }); brushed(f, bog, () => f.loft(green, [0, 0, 0], rings, { round: small ? 8 : 10 }))
      bands(f, pale, x => r0 + (r1 - r0) * rise((x + .07) / (L * JOINTS + .09), 0, .8), -.02, L * JOINTS, small ? 7 : 10, { half: 1.02, lift: .01, wide: .96, round: small ? 3 : 4 })
    })
    bones.forEach((b, k) => { if (small ? k % 2 : 1) spine(L * .3, (r0 + (r1 - r0) * rise((k + .3) / JOINTS, 0, .8)) * .94, (small ? .06 : .1) * (1 - k * .08), b) }); headOf(f, first + JOINTS, s * (small ? 1.3 : 1.28), i)
  })
  f.on(B.CHEST); mould(f, green, [{ at: [-.04, .12, .1], r: .1, to: [-.045, .25, .105], end: .115 }], { from: [-.04, .12, .1], to: [-.045, .25, .105], rings: 6, round: 11, stroke: (p, n) => n[1] > .5 ? [0x8a5a52, .8] : bog(p, n) }); f.fine(() => { for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; fang(f, w.skin(0x9a6a5e), [-.045 + Math.cos(a) * .1, .27, .105 + Math.sin(a) * .1], [-.045 + Math.cos(a) * .13, .315 + (k % 2) * .02, .105 + Math.sin(a) * .13], .024, { sides: 4 }) } })
  for (const [own, hind] of [[B.FRONT, false], [B.HIND, true]] as const) { const leg = hind ? HYDRA.hind! : HYDRA.front!, r = hind ? .125 : .115; t.pair([own[0][0], own[1][0]], () => mould(f, green, MUSCLES.thigh(r, leg.a, r * .74), { from: [0, 0, 0], to: [0, -leg.a, 0], rings: 5, round: 10, soft: .04, stroke: bog })); t.pair([own[0][1], own[1][1]], () => { mould(f, green, MUSCLES.shin(r * .8, leg.b), { from: [0, 0, 0], to: [0, -leg.b, 0], rings: 5, round: 9, soft: .03, stroke: bog }); f.middle(() => fang(f, purple, [hind ? .06 : -.06, -.02, 0], [hind ? .13 : -.15, .05, 0], .03, { sides: 4, flat: .5 })) }); const x = leg.c * (hind ? .42 : .12), y = -leg.c * (hind ? .9 : .98); t.pair([own[0][2], own[1][2]], () => { f.at([x * .7, 0, 0], () => sole(f, green, 'claws', -y, { long: .19, broad: .105, neck: .066, claws: slate, claw: .075, toes: 3, stroke: bog })) }) }
} }

// ---- the child of a kraken -----------------------------------------------------------------------------------------------
const KRAKEN: Creature = { high: .66, long: .08, neck: { at: [.12, -.14, 0], parts: 1, long: .04, up: 0 }, gait: 'lumber', blows: ['rear', 'butt', 'rear'], cast: 'howl' }
const { rig: sackRig, bones: K } = creature(KRAKEN), deepSea = new Loom(also(sackRig, { die2: (pose, t) => bends(pose, [0, 1, ...K.NECK, K.HEAD, K.JAW], turn(0, .9 * clamp(t * 1.4) ** 2)) }))
const LEGS = 8, PARTS = 9, LEN = .128, ARMS = 2, ARM_PARTS = 11, ARM_LEN = .152, ROOTS = Array.from({ length: LEGS }, (_, k) => (k + .5) / LEGS * TAU)
/** Out of the body in an arch, down to the ground, and there each of them ends in a coil. The four in front are its hands as well. */
const suckers = deepSea.mover(LEGS * PARTS, false, (pose, first, t, clip) => {
  const dies = clip.startsWith('die') ? clamp(t * 1.6) : 0, q = between(pose.turned(0), turn(0), dies)
  ROOTS.forEach((a, i) => {
    const side = Math.sin(a) > 0 ? 1 : -1, own = i * .37, go = clip === 'walk' || clip === 'run', phase = (t + (i % 2) * .5 + Math.abs(Math.sin(a)) * .12) % 1, lifted = go ? Math.sin(clamp((phase - .55) / .45) * PI) : 0, swing = go ? (phase < .55 ? .5 - phase / .55 : -.5 + (phase - .55) / .45) * (clip === 'run' ? 1.05 : .75) : 0, ahead = Math.cos(a)
    const all = clip === 'cast' ? swell(t, .1, .38, .43, .5) : clip === 'shout' ? swell(t, .1, .3, .8, 1) : clip === 'channel' ? .5 + .1 * wave(t, own) : clip === 'cheer' ? .8 : clip === 'air' ? 1 : clip === 'rise' ? swell(t, .5, .62, .8, .95) : clip === 'hurt' ? Math.exp(-t * 5) * .5 : 0, up = clip === 'air' ? all : all * clamp(ahead * 1.1 - .05), curl = 1 - dies * .75, tight = 1.05 - Math.abs(ahead) * .25
    limber(pose, row(first + i * PARTS, PARTS), LEN, [pose.spot(0, [Math.cos(a) * .15, -.16, Math.sin(a) * .18]), q], k => k === 0 ? times(turn(a - swing * side * .75), turn(0, .12 * (1 - dies) + lifted * .45 + up * .7 + wave(t, own) * .05)) : k < 4 ? turn(wave(t, own + k * .12) * .05, (k === 2 ? -.52 : -.38) + up * .42) : turn(side * tight * (.1 + (k - 3) * .085) * curl + wave(t, own - k * .12) * .13 * (1 - dies), (k > 6 ? .07 : .02) * curl + up * .26 + lifted * .1), k => .085 - k * .0075)
  })
})
/** Two long arms with clubs: root aside, root up, how much the lower half bends, how much the upper one, and how far it all turns aside. Every joint is a little later than the one before it, like a whip. */
const arms = deepSea.mover(ARMS * ARM_PARTS, false, (pose, first, t0, clip) => {
  const q = clip.startsWith('die') ? between(pose.turned(0), turn(0), clamp(t0 * 1.6)) : pose.turned(0), rest: readonly number[] = [.98, 1.4, -.07, -.4, 0], high: readonly number[] = [.5, 1.95, .04, .1, 0], slam: readonly number[] = [.1, -.16, -.05, .02, 0], after: readonly number[] = [.12, -.34, -.03, .04, 0], once_ = /hit|cast|shout|hurt|rise|die/.test(clip)
  const pull = (s: number, t: number): number[] => {
    const late = -.03 + s * .04
    if (clip === 'hit') return track(t, s ? beat(rest, [1.1, 1.5, -.05, -.5, 0], [1.3, 1.2, -.1, -.4, 0], [1.2, 1.2, -.1, -.4, 0], -.03) : beat(rest, high, slam, after, -.03)); if (clip === 'hit2') return track(t, s ? beat(rest, [1.85, .3, .03, .06, -.1], [.0, .04, .02, .02, .1], [-.75, .0, .0, .06, .22], -.03) : beat(rest, [1.1, 1.5, -.05, -.5, 0], [1.4, 1.3, -.1, -.4, 0], [1.3, 1.3, -.1, -.4, 0], -.03))
    if (clip === 'hit3') return track(t, beat(rest, high, slam, after, late)); if (clip === 'cast') return track(t, [[0, rest], [.32, [.95, 1.7, .02, .12, 0], 'o'], [.42, [1, 1.75, .03, .14, 0]], [.5, [1.25, .85, .0, .16, 0], 'i'], [.82, [1.25, .8, .0, .18, 0]], [1, rest]])
    if (clip === 'shout' || clip === 'cheer' || clip === 'channel' || clip === 'air') { const k = clip === 'shout' ? swell(t, .1, .3, .82, 1) : 1; return rest.map((r, i) => lerp(r, [1.05, 1.6, -.02, .2, 0][i], k)) } if (clip === 'stun') return [.9, .7, -.24, -.2, 0]; if (clip === 'run') return [.55, 1.2, -.16, -.24, 0]
    if (clip === 'rise') { const k = 1 - swell(t, .12, .5, 2, 3), r = swell(t, .6, .72, .88, 1); return rest.map((x, i) => lerp(lerp(x, high[i], r), [.5, -.6, -.1, .05, 0][i], k)) }
    if (clip === 'hurt') { const k = Math.exp(-t * 4) * Math.min(1, t * 9); return rest.map((x, i) => lerp(x, [1.3, 1.9, .06, -.1, 0][i], k)) } if (clip.startsWith('die')) { const k = clamp(t * 1.5) ** 2; return rest.map((x, i) => lerp(x + (i === 1 ? Math.sin(clamp(t * 3) * PI) * .5 : 0), [.7, -.8, -.12, .04, 0][i], k)) } return [...rest]
  }
  const wide = clip === 'shout' || clip === 'channel' || clip === 'cheer' ? 2 : clip.startsWith('die') ? 1 - clamp(t0 * 1.5) : 1
  for (const s of [0, 1] as const) { const z = s ? -1 : 1; limber(pose, row(first + s * ARM_PARTS, ARM_PARTS), ARM_LEN, [pose.spot(0, [.07, -.09, .23 * z]), q], k => { const t = once_ ? Math.max(0, t0 - k * .006) : t0, [aside, up, bow, tip, turned] = pull(s, t); return k ? turn(turned * z + wave(t0, s * .4 - k * .08) * .045 * wide, lerp(bow, tip * 1.12, clamp((k - 2.5) / 3)) + wave(t0, s * .3 - k * .1) * .04 * wide) : times(turn(aside * z), turn(0, up)) }, k => .075 - k * .004) }
})
const skinK = w.skin(0x5d7a80, 0x76928f), dark = w.skin(0x3f5159), under = w.skin(0xc4a894, 0xb59683), finned = w.leather(0x6a5f70, 0x837588), glowing = w.lamp(0x5f9ea6), gold = w.lamp(0xd3a44c), yolk = w.skin(0xc9a45f), shellK = w.bone(0xa79c88, 0xc0b6a0), beak = w.bone(0x3b3330, 0x5d5046), rope_ = w.matt(0x9a8a66, 0xb3a37c), spotted = w.skin(0x33454f, 0x40545c)
const blot: Stroke = (p, n) => { const s = speck(p[0], p[1], p[2], .17), q = speck(p[2] + 4, p[0], p[1], .12); return n[1] < -.4 ? [0xb39a86, rise(-n[1], .4, .85) * .85] : s > .15 ? [0x44606a, (s - .15) * 1.3] : q > .2 ? [0x92a596, (q - .2) * 1.1] : n[1] > .6 ? .92 : undefined }
const kraken: Model = { name: 'krakenspawn', rig: deepSea.rig(), build: f => {
  const sack: Lump[] = [{ at: [-.12, .37, 0], r: [.33, .33, .34], turn: [0, .3, 0] }, { at: [-.3, .52, 0], r: [.2, .2, .22] }, { at: [.04, .06, 0], r: [.25, .22, .27] }, two({ at: [.13, .15, .15], r: [.13, .13, .12], k: .06 }), two({ at: [.2, .29, .13], r: .05, to: [.03, .39, .23], end: .04, k: .05 }), { at: [.12, -.1, 0], r: [.14, .13, .16] }, { at: [-.03, -.12, 0], r: [.23, .15, .24] }, two(cut({ at: [.265, .18, .185], r: [.07, .08, .078], k: .03 })), { at: [.2, .3, 0], r: [.05, .12, .06] }, two({ at: [.12, .02, .2], r: [.09, .05, .07], k: .05 })]
  const wrap = { from: [.02, -.08, 0] as Vec, to: [-.22, .47, 0] as Vec, rings: 18, round: 23, front: .42, soft: .08, stroke: blot, fold: .06, dark: .55 }, on = (path: Vec[], lift: number) => laid(sack, .08, path, lift), look = skinOf(sack, wrap)
  f.on(0); mould(f, skinK, sack, wrap)
  // Large, old, clever eyes: they have seen every ship that did not come home.
  f.both(() => { eye(f, [.208, .178, .168], .082, { iris: gold, white: yolk, slit: 1.3, lid: dark, top: .24, low: .1, mean: .42, to: [.36, -.02] }); f.fine(() => { for (let k = 0; k < 4; k++) f.bent(dark, on([[.27 - k * .012, .06 - k * .022, .13 + k * .01], [.22 - k * .02, .03 - k * .022, .23], [.12 - k * .02, .04 - k * .016, .29]], .002), [.003, .009, .002], { round: 3 }) }) })
  // Spots, barnacles, lights from the deep, and fins with ribs.
  f.middle(() => { for (const [k, x, y, z, r] of [[1, -.02, .66, .1, .07], [2, .1, .5, -.1, .055], [3, -.2, .5, .3, .075], [4, -.3, .36, -.28, .08], [5, -.44, .5, .06, .07], [6, -.08, .4, -.33, .06], [7, -.38, .3, .14, .065], [8, .0, .56, -.22, .05], [9, -.26, .7, -.06, .07], [10, .06, .3, .3, .045], [11, -.4, .62, -.14, .05], [12, .14, .42, .12, .04]] as const) { const out = look.out([x, y, z]); fleck(f, spotted, on, [x, y, z], out, r * 1.12, { seed: k, long: 1.25, rim: 1.72, sides: 9 }) } })
  f.fine(() => { for (const [x, y, z, n] of [[-.1, .62, .22, 4], [-.36, .28, -.2, 5], [.07, .47, -.18, 3]] as const) for (let k = 0; k < n; k++) { const a = k * 2.3, [p] = on([[x + Math.cos(a) * .04 * (k > 0 ? 1 : 0), y + Math.sin(a) * .045, z + Math.sin(a * 1.7) * .03]], -.004), o = look.out(p), h = .035 - k * .004; barnacle(f, shellK, p, o, h * 1.1) } })
  f.both(() => { const fin = [0, .2, .4, .6, .8, 1].map((u): Vec[] => { const y = .27 + u * .5, x = -.16 - u * .14, z = .32 - Math.max(0, u - .35) * .24, l = .27 * Math.sin((u * .82 + .14) * PI) + .02; return [[x, y, z - .03], [x - l * .4, y + l * .14, z + l * .55], [x - l * .85, y + l * .12, z + l * (.98 + (Math.round(u * 5) % 2) * .14)]] }); f.sheet(finned, fin, .008); f.middle(() => fin.slice(0, 5).forEach(r => { f.bent(dark, r, [.018, .012, .003], { round: 4 }) })); f.fine(() => fin.slice(0, 5).forEach(r => f.ball(glowing, [r[2][0], r[2][1], r[2][2]], [.016, .016, .016], { round: 5 }))) })
  f.fine(() => f.both(() => { for (let k = 0; k < 5; k++) { const [p] = on([[.19 - k * .055, .345 + k * .03, .1 + k * .045]], .0), o = look.out(p), h = .011 + (k % 2) * .004; fang(f, glowing, p, [p[0] + o[0] * h, p[1] + o[1] * h, p[2] + o[2] * h], h * 1.35, { sides: 6 }) } }))
  // An old harpoon with a piece of its rope, and the net of the last boat that wanted to catch it.
  f.middle(() => { f.bent(w.pole(0x7a6248), [[-.26, .52, -.13], [-.42, .68, -.3], [-.52, .78, -.41]], .016, { round: 5 }); f.fine(() => f.bent(rope_, [[-.5, .76, -.39], [-.56, .6, -.42], [-.52, .46, -.4], [-.56, .36, -.42]], [.012, .011, .01, .006], { round: 4 })) })
  f.fine(() => { const at = (u: number, v: number): Vec => [-.14 - Math.cos(u) * .34, .82 - v * .46, Math.sin(u) * .36]; for (let k = 0; k < 5; k++) { const a = -.55 + k * .42; for (const way of [-1, 1]) f.bent(rope_, on([0, .33, .66, 1].map(v => at(a + way * v * .42, v * (.8 + (k % 2) * .2))), .008), .0055, { round: 3 }) } f.bent(rope_, on([-1.1, -.4, .3, 1, 1.6].map(u => at(u, .06)), .01), .01, { round: 4 }); for (const [u, v] of [[-.9, .1], [.75, .12], [.1, .98]]) { const [p] = on([at(u, v)], .03); f.ball(w.wood(0x8f6f4c, 0xa5845c), p, [.036, .042, .036], { round: 7 }) } })
  // The beak, in the middle of short feelers.
  f.on(K.HEAD); horned(f, beak, [[-.06, .07, 0], [.1, .1, 0], [.2, .035, 0], [.205, -.075, 0]], .1, { many: 7, round: 9, ribs: .04, blunt: .6, tip: 0x8a7560 }); f.both(() => { for (let k = 0; k < (f.far ? 2 : 4); k++) { const z = .075 + k * .036, x = .1 - k * .035, l = 1 - (k % 2) * .25; f.bent(k % 2 ? skinK : dark, [[x - .06, .07, z * .8], [x + .05, .05, z * 1.15], [x + .07, -.07 * l, z * 1.4], [x + .04, -.17 * l, z * 1.55], [x + .08, -.21 * l, z * 1.8]], [.032, .03, .024, .015, .004], { round: 5 }) } }); f.mark('mouth', [.18, -.05, 0]).mark('muzzle', [.26, -.05, 0]); f.on(K.JAW); horned(f, beak, [[-.05, -.05, 0], [.07, -.115, 0], [.15, -.085, 0], [.16, -.025, 0]], .078, { many: 5, round: 8, ribs: .04, blunt: .6 })
  f.on(0).mark('glow', [.29, .18, 0]).mark('top', [-.2, .85, 0])
  ROOTS.forEach((_, i) => strung(f, row(suckers + i * PARTS, PARTS), LEN, () => feeler(f, LEN * PARTS * 1.05, .1, 5)))
  for (const s of [0, 1]) { const bones = row(arms + s * ARM_PARTS, ARM_PARTS); strung(f, bones, ARM_LEN, () => feeler(f, ARM_LEN * ARM_PARTS * 1.05, .082, 9, .75)); f.on(bones[ARM_PARTS - 1]).mark(s ? 'tip2' : 'tip', [.1, 0, 0]); f.on(bones[5]).mark(s ? 'base2' : 'base', [0, 0, 0]) }
} }
/** A tentacle along +x: bright below, with two rows of suckers. `club` makes it broad once more before its tip. */
function feeler(f: Smith, long: number, r: number, many: number, club = 0) {
  const n = f.far > 1 ? 6 : f.far ? 10 : 18, thick = (u: number) => r * (1 - u) ** .8 + .006 + club * r * Math.exp(-(((u - .85) / .085) ** 2)); brushed(f, blot, () => f.loft(skinK, [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => { const u = k / n, q = thick(u); return [-.03 + u * long, 0, q * (1 - club * .3 * rise(u, .6, .8)), q] as const }), { round: 8 }))
  f.fine(() => { for (let k = 0; k < many; k++) { const u = club ? k < 3 ? .3 + k * .14 : .68 + (k - 3) * .05 : .16 + .74 * k / many, q = thick(u) * (1 - club * .3 * rise(u, .6, .8)); for (const z of [-1, 1]) cup(f, under, [u * long, -q * .84, z * thick(u) * .46], [0, -1, z * .5], thick(u) * .36) } })
}
export const MANY: Kin = { hydra: sized(hydra, 1.48), krakenspawn: sized(kraken, 1.55) }
