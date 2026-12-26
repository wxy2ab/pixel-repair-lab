// The small people by the wayside. The armies are none of their business: they fell trees, stalk deer, pick herbs, dig for treasure and
// push carts. Each knows the one motion he does all day long, and one for the pause after it.
import { figure, GOBLIN } from '../figure'
import type { Kin } from '../kin'
import { ARM, type Build, CHEST, clamp, FOOT, free, HAND, HEAD, HIPS, JAW, LEG, lerp, OFF, onOff, onProp, type Own, type Owns, PACK, PROP, put, SHIN, TAIL, track, wave } from '../moves'
import * as w from '../wear'
import type { Smith, Tailor } from '../wear'
import { AHEAD, fair, limbs, PI } from './tack'
import * as parts from './peopleParts'

const MAN = { hip: .5, thigh: .24, shin: .225, shoulder: [0, .27, .175], neck: [.01, .335, 0] } as const
const steel = w.metal(0x9aa3ad), dull = w.iron(0x6d7278), hide = w.leather(0x6d4a2f), boots = w.leather(0x4a382b), linen = w.cloth(0xb9ab8e), hose = w.cloth(0x5d5348), oak = w.pole(0x8a6640), straw = w.thatch(0xc3a25e), wicker = w.thatch(0xa98350, 0xc4a06a)
const flower = (f: Smith, look: w.Paint, at: w.Vec, r: number) => { f.around(5, r * .9, ([x, , z]) => f.blade(look, [at[0], at[1], at[2]], [at[0] + x * 1.9, at[1] + r * .7, at[2] + z * 1.9], r * .75, .6)); f.ball(w.plain(0xd9b25a), [at[0], at[1] + r * .25, at[2]], [r * .42, r * .32, r * .42], { round: 5 }) }

// ---- the woodcutter ------------------------------------------------------------------------------------------------------------
/** In from the side, stuck for a moment, and worked loose again. The blade falls at .5. */
const chop: Own = { frames: 28, seconds: 1.15, from: 'set', way: (s, t) => {
  const [x, y, z, yaw, pitch] = track(t, [[0, [.42, -.52, .75, .55, .3]], [.3, [-.28, .02, 1.75, 2.15, .55], 'o'], [.39, [-.32, .04, 1.8, 2.25, .58]], [.5, [.64, -.44, .3, .06, -.05], 'i'], [.66, [.63, -.43, .3, .08, -.04]], [.77, [.5, -.5, .42, .28, .04], 'o'], [1, [.42, -.52, .75, .55, .3]]])
  const [hx, hy, turned, bent] = track(t, [[0, [0, -.08, .4, -.08]], [.37, [-.14, -.05, 1.3, .06], 'o'], [.5, [.17, -.2, -.1, -.3], 'i'], [.67, [.16, -.2, -.08, -.28]], [1, [0, -.08, .4, -.08]]])
  put(s.prop, [x, y, z, yaw, pitch, 1.45]); s.lh = onProp([-.25, 0, 0]); s.hips[0] += hx; s.hips[1] += hy; s.hips[3] += turned * .3; s.chest[0] = turned * .75; s.chest[1] = bent; s.head[0] = -turned * .75
  put(s.right, [-.32, 0, .46, t > .42 && t < .7 ? -.35 : 0, .5]); put(s.left, [.36, 0, -.36, 0, -.1]); if (t > .5 && t < .66) { s.chest[2] += Math.sin(t * 160) * .02; s.jaw = .3 }
} }
/** The axe stands on its head, and the sleeve goes over the brow. */
const breather: Own = { frames: 52, seconds: 2.6, way: (s, t) => {
  const up = clamp(Math.min(t / .14, (.72 - t) / .12)), k = up * up * (3 - 2 * up), wipe = Math.sin(clamp((t - .12) / .5) * PI * 4)
  put(s.prop, [.42, -.52, 1.6, 0, -1.52, 0]); s.lh = free([lerp(.04, .5, k), lerp(-.66, .66, k), lerp(-1.4, -.15 + wipe * .5, k)]); s.lp = [-.2, -.3, -1]
  s.hips[1] -= .03 - wave(t * 2) * .012; s.hips[2] += .06; s.hips[5] += .05; s.chest[1] = .1 * k; s.chest[2] = -.06; s.head[1] = .2 * k; s.head[0] = wipe * .12 * k; put(s.left, [.16, 0, -.42, 0, -.3])
} }
/** Straight down on the log that stands on the block; it is in two at .5. */
const cleave: Own = { frames: 30, seconds: 1.2, from: 'set', loop: false, way: (s, t) => {
  const [x, y, z, pitch] = track(t, [[0, [.42, -.46, .5, .35]], [.3, [-.1, .72, .42, 2.2], 'o'], [.4, [-.13, .75, .42, 2.28]], [.5, [.72, -.5, .22, -.16], 'i'], [.68, [.71, -.49, .22, -.14]], [1, [.42, -.46, .5, .35]]])
  const [hx, hy, bent] = track(t, [[0, [0, -.06, -.05]], [.34, [-.08, .05, .3], 'o'], [.5, [.1, -.2, -.42], 'i'], [.68, [.1, -.19, -.4]], [1, [0, -.06, -.05]]]); put(s.prop, [x, y, z, 0, pitch, 0]); s.lh = onProp([-.22, 0, 0]); s.hips[0] += hx; s.hips[1] += hy; s.chest[1] = bent; s.chest[0] = .1; put(s.right, [-.3, 0, .44, 0, .4]); put(s.left, [.3, 0, -.38, 0, -.1]); if (t > .46 && t < .6) s.jaw = .4
} }
/** A log from the ground on to the block. It leaves the hand at .78. */
const serve: Own = { frames: 34, seconds: 1.1, loop: false, way: (s, t) => {
  const down = track(t, [[0, [0]], [.3, [1], 'o'], [.42, [1]], [.7, [.25], 'o'], [.84, [.25]], [1, [0]]])[0], lift = clamp((t - .4) / .34); put(s.prop, [.1, -.6, 1.15, .2, .55, 0]); s.rh = onProp([-.1, 0, 0])
  s.hips[1] -= .26 * down; s.hips[0] -= .12 * down; s.chest[1] = -.8 * down; s.chest[0] = .45 * down * (1 - lift); s.head[1] = .15 * down; s.lh = free([lerp(.55, .95, lift), lerp(-1.45, -.55, lift), lerp(-.75, -.1, lift)]); s.lp = [-.3, .1, -1]; put(s.left, [.24, 0, -.36, 0, -.2]); put(s.right, [-.2, 0, .4, 0, .4])
} }
const woodcutter = figure('woodcutter', { ...MAN, carry: 'great', grip: -.25, shoulder: [0, .28, .195] }, t => {
  const { f } = t, shirt = w.cloth(0x8c4a38), dark = w.cloth(0x5c3029), face = w.skin(w.TAN), beard = w.fur(0x7a4a2c)
  limbs(t, { arm: shirt, hand: hide, leg: hose, boot: boots, r: .062, q: .08 }).torso(shirt, { fat: .1 }).human(face, { beard }).beard(beard, .17, .115)
  // Broad braces, checks on the shirt, a woollen cap pulled down over the ears.
  t.on(CHEST, () => { f.both(() => f.bent(hide, [[.135, .0, .07], [.165, .12, .085], [.08, .285, .085], [-.09, .27, .08], [-.15, .1, .075], [-.13, .0, .07]], .017, { round: 5, flat: .5 })); f.fine(() => { for (const y of [.06, .15, .23]) f.hoop(dark, [0, y, 0], .152, .006, { round: 14 }) }) })
  t.on(HIPS, () => { f.turned(hose, [0, 0, 0], [[.15, -.12], [.158, -.03], [.14, .05]], { round: 11, wide: 1.2 }) }).belt(hide).on(HEAD, () => { f.ball(w.cloth(0x59676e), [-.014, .2, 0], [.184, .19, .176], { round: 12, from: .5, turn: [0, .16, 0] }); f.hoop(w.cloth(0x75848a), [-.01, .225, 0], .172, .026, { round: 12, turn: [0, .16, 0], tall: 1.4 }); f.ball(w.fur(0xa9a08c), [-.04, .405, 0], [.045, .04, .045], { round: 7 }) })
  t.axe(steel, { long: .52, size: 1.15, from: -.42 }); f.middle(() => t.on(HIPS, () => f.at([-.05, -.03, .19], [0, -1.35, 0], () => { f.pipe(oak, [-.05, 0, 0], .012, .012, .2, 5); f.plate(dull, [.17, -.02, 0], [[-.02, .02], [.035, .03], [.045, -.06], [-.02, -.045]], .014, { edge: .2 }) })))
}, 1.06, { work: chop, channel: breather, cast: serve, hit: cleave })

// ---- the hunter and what he misses ------------------------------------------------------------------------------------------------
/** Low behind the bush, with an eye over its edge. */
const lurk: Own = { frames: 40, seconds: 2.2, way: (s, t) => {
  s.hips[1] -= .36; s.hips[0] -= .06; s.chest[1] = -.42; s.chest[0] = .35 + wave(t) * .06; s.head[1] = .3 + wave(t * 2) * .04; s.head[0] = -.1 + wave(t, .2) * .25; put(s.off, [.66, -.62, -.5, .15, wave(t) * .02, 1.1]); s.lh = onOff(); s.rh = free([.42, -.75 + wave(t * 2) * .02, .7]); put(s.right, [-.62, 0, .38, -.7, .5]); put(s.left, [.42, 0, -.34, 0, -.1])
} }
/** He stamps his foot and has a word with the arrow. */
const vexed: Own = { frames: 24, seconds: .9, way: (s, t) => {
  const stamp = Math.max(0, wave(t)), shake = wave(t * 3); s.hips[1] -= .05 - stamp * .03; put(s.left, [.26, stamp * .22, -.36, -stamp * .3, -.2]); put(s.right, [-.12, 0, .36, 0, .4]); s.rh = free([.42 + shake * .06, .55 + shake * .16, .9]); s.rp = [-.4, -.5, .9]
  put(s.off, [.2, -.8, -1.25, .2, -.9, .4]); s.lh = onOff(); s.chest[1] = .06; s.chest[0] = -.2 + shake * .05; s.head[1] = -.08 + shake * .08; s.head[2] = wave(t * 2) * .1; s.jaw = .35 + .35 * Math.abs(shake)
} }
const hunter = figure('hunter', { ...MAN, carry: 'bow', gait: 'sneak', train: [0, -.27, 0] }, t => {
  const { f } = t, coat = w.cloth(0x5d6a4c), suede = w.leather(0x86633f)
  limbs(t, { arm: coat, fore: suede, hand: hide, leg: hose, boot: suede, tall: .8 }).torso(coat); fair(t, w.skin(w.TAN), { hair: w.plain(0x5e4631) })
  t.tunic(coat, { long: .15, belt: hide, trim: suede }).hair(w.fur(0x5e4631), 'short').hood(w.cloth(0x4b5540), { open: true, peak: .12 }).cape(w.cloth(0x4b5540), { wide: .32, long: .26 }).quiver(hide, w.cloth(0xb09a72)).strap(suede)
  t.bow(w.wood(0x7a5630), { size: 1.08 }).on(HEAD, () => { f.blade(w.feather(0xa8643c), [-.04, .3, .13], [-.3, .43, .17], .05, .5) }); f.middle(() => t.on(HIPS, () => { f.at([.02, -.06, -.2], [0, -1.3, 0], () => { f.pipe(hide, [-.02, 0, 0], .02, .014, .2, 6); f.pipe(w.bone(0xc9b78f), [-.1, 0, 0], .015, .013, .08, 6) }) }))
}, 1, { guard: lurk, channel: vexed })

// ---- the herbalist -----------------------------------------------------------------------------------------------------------
/** Down to the stems, a cut, and over the shoulder into the basket. The sickle cuts at .4. */
const pick: Own = { frames: 44, seconds: 1.9, loop: false, way: (s, t) => {
  const down = track(t, [[0, [0]], [.26, [1], 'o'], [.46, [1]], [.68, [0], 'o'], [1, [0]]])[0], away = track(t, [[0, [0]], [.5, [0]], [.7, [1], 'o'], [.8, [1]], [1, [0]]])[0], cut = Math.sin(clamp((t - .32) / .14) * PI)
  s.hips[1] -= .3 * down; s.hips[0] -= .16 * down; s.chest[1] = -.85 * down + .1 * away; s.chest[0] = -.2 * down - .35 * away; s.head[1] = .2 * down; s.head[0] = -.3 * away; put(s.right, [lerp(-.1, -.3, down), 0, .34, 0, .3]); put(s.left, [lerp(.1, .3, down), 0, -.34, 0, -.2])
  put(s.prop, [lerp(.12, .98, down) - cut * .1, lerp(-.82, -1.42, down), lerp(1.3, .75 - cut * .9, down), lerp(.1, -.9 - cut * .9, down), lerp(.2, -.35, down), 1.2 * down])
  s.lh = free([lerp(lerp(.08, 1.05, down), -.55, away), lerp(lerp(-.86, -1.36, down), .62, away), lerp(lerp(-1.25, .05, down), -.75, away)]); if (away > .1) s.lp = [.6, .5, -.7]
  if (t > .4 && t < .74) { const at = s.lh.at; put(s.off, [at[0], at[1], at[2], .3, 1.3 - away * 2.6, 0]); s.lh = onOff() }
} }
const herbalist = figure('herbalist', { ...MAN, carry: 'tool', train: undefined }, t => {
  const { f } = t, dress = w.cloth(0x7b6a86), apron = w.cloth(0xc4b79c), face = w.skin(w.PALE), hair = w.fur(0x8a5a38)
  limbs(t, { arm: linen, hand: face, leg: dress, boot: boots, r: .05 }).torso(dress); fair(t, face, { hair: w.plain(0x7a5236) })
  t.robe(dress, { long: .4, flare: 1.75, sash: hide }).hair(hair, 'braid').hat(straw, 'straw', w.cloth(0x8f5b4a))
  t.on(HIPS, () => f.sheet(apron, [0, .33, .66, 1].map(v => [-1, -.4, .4, 1].map(u => [.142 + v * .115 - Math.abs(u) * (.035 + v * .03), .05 - v * .33, u * (.085 + v * .055)] as w.Vec)), .01)).on(CHEST, () => f.middle(() => f.plate(apron, [.142, .1, 0], [[-.07, -.1], [.07, -.1], [.055, .1], [-.055, .1]], .012, { turn: [PI / 2, 0, 0], edge: 0 })))
  // A basket as wide as her back, already half full.
  t.on(PACK, () => { f.turned(wicker, [-.12, -.32, 0], [[0, 0], [.1, 0], [.15, .28], [.16, .3], [.14, .3], [.12, .25], [0, .25]], { round: 11 }); f.hoop(wicker, [-.12, -.03, 0], .155, .016, { round: 12 }); f.fine(() => { f.hoop(w.wood(0x7c5c38), [-.12, -.18, 0], .135, .008, { round: 12 }); f.hoop(w.wood(0x7c5c38), [-.12, -.1, 0], .146, .008, { round: 12 }) }); f.both(() => f.bent(hide, [[-.02, -.26, .1], [.07, -.12, .12], [.05, .06, .1], [-.05, -.02, .1]], .012, { round: 5 }))
    f.keep(() => { flower(f, w.plain(0xa86a8a), [-.13, .0, .06], .05); flower(f, w.plain(0xc99a48), [-.18, .0, -.03], .05); flower(f, w.plain(0x7f8fb8), [-.07, .0, -.05], .045); for (let k = 0; k < 6; k++) f.blade(w.leaf(0x66803f, 0x8fa052), [-.12, -.05, 0], [-.12 + Math.cos(k) * .17, .06 + (k % 2) * .05, Math.sin(k) * .17], .05, .5) }) })
  t.on(PROP, () => { f.pipe(w.oak, [-.05, 0, 0], .015, .015, .15, 6); f.bent(steel, [[.1, 0, 0], [.17, -.05, 0], [.27, -.05, 0], [.33, .03, 0], [.32, .1, 0]], [.012, .018, .018, .012, .003], { round: 5, flat: .35 }) })
  t.on(OFF, () => { for (let k = 0; k < 4; k++) f.blade(w.leaf(0x66803f, 0x8fa052), [-.02, 0, 0], [.2, .03 * (k - 1.5), .04 * (k % 2 ? 1 : -1)], .03, .5); flower(f, w.plain(0xa86a8a), [.2, .02, .02], .05); flower(f, w.plain(0xc99a48), [.17, -.03, -.03], .045) })
}, .95, { hit: pick })

// ---- the treasure hunter ---------------------------------------------------------------------------------------------------------
/** In with the blade and a foot on it, and the earth goes over the shoulder. In at .3, off it flies at .72. */
const dig: Own = { frames: 34, seconds: 1.5, from: 'set', way: (s, t) => {
  const [x, y, z, yaw, pitch, roll] = track(t, [[0, [.32, -.2, .55, .1, -.55, 0]], [.16, [.3, .1, .55, .1, -.95, 0], 'o'], [.3, [.5, -.34, .5, 0, -1.18, 0], 'i'], [.42, [.5, -.36, .5, 0, -1.15, 0]], [.56, [.4, -.72, .5, .1, -.35, 0]], [.72, [.3, -.12, .1, -1.5, .3, .1], 'o'], [.8, [.28, -.12, .05, -1.6, .34, .9]], [1, [.32, -.2, .55, .1, -.55, 0]]])
  const [hy, turned, bent, foot] = track(t, [[0, [-.08, .15, -.15, 0]], [.18, [.0, .15, .0, 0]], [.3, [-.16, .1, -.42, 1], 'i'], [.42, [-.18, .1, -.45, 1]], [.56, [-.24, .15, -.5, 0]], [.74, [-.08, -.75, .02, 0], 'o'], [1, [-.08, .15, -.15, 0]]])
  put(s.prop, [x, y, z, yaw, pitch, roll]); s.lh = onProp([.36, 0, 0]); s.hips[1] += hy; s.hips[3] += turned * .3; s.chest[0] = turned; s.chest[1] = bent; s.head[0] = -turned * .5; put(s.right, [-.3, 0, .42, 0, .4]); put(s.left, [.3 + foot * .16, foot * .17, -.34 + foot * .16, -foot * .2, -.1])
} }
/** Something down there is not a stone: he bends right over it. */
const peer: Own = { frames: 30, seconds: 1.4, way: (s, t) => {
  s.hips[1] -= .2; s.hips[0] -= .12; s.chest[1] = -.85 + wave(t) * .04; s.chest[0] = wave(t, .2) * .18; s.head[1] = -.1; s.head[0] = wave(t, .2) * .35; put(s.prop, [.72, -.55, 1.9, 0, -1.35, 0]); s.rh = onProp([.02, 0, 0]); s.lh = free([.42, -1.35, -.95]); put(s.left, [.4, 0, -.42, 0, -.1]); put(s.right, [-.34, 0, .42, 0, .5]); s.jaw = .3
} }
const prospector = figure('prospector', { ...MAN, hip: .45, thigh: .215, shin: .205, carry: 'great', grip: .36, shoulder: [0, .27, .185] }, t => {
  const { f } = t, coat = w.leather(0x7d6142), face = w.skin(0xc99a74), beard = w.fur(0xb3a88f), vest = w.cloth(0x6a5a78)
  limbs(t, { arm: linen, hand: hide, leg: hose, boot: boots, r: .058, q: .08 }).torso(vest, { fat: .1 }).human(face, { beard }).beard(beard, .24, .12).tunic(vest, { long: .1, belt: hide })
  // A hat that has seen every desert, with a candle on it.
  t.on(HEAD, () => { f.turned(coat, [-.01, .24, 0], [[0, .16], [.1, .16], [.135, .1], [.15, .015], [.27, -.02], [.285, -.045], [.262, -.036], [.15, -.004], [0, -.004]], { round: 14, turn: [.0, .1, .08] }); f.hoop(vest, [-.008, .27, 0], .148, .014, { round: 12, turn: [0, .1, .08], tall: 1.5 }); f.keep(() => { f.rod(w.plain(0xd9ceb4), [.11, .32, 0], .022, .02, .08, { round: 6 }); f.mark('flame', [.11, .43, 0]); f.ball(w.lamp(0xe0b060), [.11, .425, 0], [.012, .026, .012], { round: 5 }) }) })
  t.on(PACK, () => { f.block(coat, [-.1, -.13, 0], [.17, .24, .27], { edge: .28, taper: [.85, .9] }); f.rod(w.cloth(0x8c8468), [-.1, .04, -.18], .055, .055, .36, { round: 8, turn: [0, 0, PI / 2] }); f.middle(() => { f.at([-.12, -.1, .2], [0, 1.2, 0], () => { f.pipe(w.paper(0xc9b78a), [-.16, 0, 0], .03, .03, .34, 7); f.hoop(vest, [0, 0, 0], .033, .008, { round: 7, turn: AHEAD }) }); f.turned(dull, [-.2, -.16, -.09], [[.0, 0], [.05, .01], [.055, .05], [.052, .05], [0, .02]], { round: 8, turn: [0, 0, 1.2] }) }) })
  t.on(PROP, () => { f.mark('tip', [.8, 0, 0]); f.pipe(oak, [-.2, 0, 0], .017, .017, .74, 6); f.pipe(oak, [-.2, 0, 0], .02, .02, .02, 5); f.rod(oak, [-.2, 0, -.06], .014, .014, .12, { round: 5, turn: [0, 0, PI / 2] }); f.plate(dull, [.66, 0, 0], [[-.15, -.075], [-.14, .075], [.05, .08], [.17, 0], [.05, -.08]], .016, { edge: .25, turn: [0, 0, PI / 2] }) })
}, 1.02, { work: dig, channel: peer })

// ---- goblins of the pit ------------------------------------------------------------------------------------------------------------
/** The pick comes down on the lode at .5 and springs back. */
const hew: Own = { frames: 24, seconds: .9, from: 'set', way: (s, t) => {
  const [x, y, z, pitch] = track(t, [[0, [.36, -.34, .7, .7]], [.32, [-.18, .75, .55, 2.35], 'o'], [.4, [-.2, .77, .55, 2.4]], [.5, [.78, -.1, .2, -.16], 'i'], [.58, [.72, .06, .24, .24], 'o'], [.68, [.74, -.04, .24, .04]], [1, [.36, -.34, .7, .7]]])
  const [hx, hy, bent] = track(t, [[0, [0, -.1, -.05]], [.36, [-.1, .06, .36], 'o'], [.5, [.14, -.24, -.5], 'i'], [.66, [.12, -.2, -.42]], [1, [0, -.1, -.05]]]); put(s.prop, [x, y, z, 0, pitch, 0]); s.lh = onProp([-.2, 0, 0]); s.hips[0] += hx; s.hips[1] += hy; s.chest[1] = bent; s.chest[0] = .12; put(s.right, [-.42, 0, .5, 0, .5]); put(s.left, [.36, 0, -.42, 0, -.1]); s.jaw = t > .46 && t < .6 ? .7 : .15
} }
/** Both hands on the rim of the cart, and all his weight behind them. */
const shove: Own = { frames: 24, seconds: .9, from: 'walk', way: (s, t) => { s.chest[1] = -.52 + wave(t * 2) * .05; s.hips[4] -= .16; s.hips[1] -= .1; s.head[1] = .5; s.rh = free([.92, -.42, .82]); s.lh = free([.92, -.42, -.82]); s.jaw = .3 + .2 * Math.max(0, wave(t * 2)) } }
const goblin = (name: string, tools: (t: Tailor) => void, build: Partial<Build>, own: Owns) => figure(name, { ...GOBLIN, carry: 'fists', gait: 'scuttle', shoulder: [0, .21, .15], hunch: .24, ...build }, t => {
  const { f } = t, green = w.skin(0x868a56), jerkin = w.leather(0x77543a), iron = w.iron(0x74797e), r = parts.hipsOf(t)
  parts.limbs(t, { arm: green, leg: w.cloth(0x5f5546), shin: green, bare: true, toes: true }); parts.neck(t, green); parts.gob(t, green); t.tunic(jerkin, { long: .1, flare: 1.32 })
  t.on(CHEST, () => f.ball(jerkin, [r * .42, .03, 0], [r * .98, .12, r * 1.15], { round: 9 })).on(HIPS, () => parts.band(f, w.black, [0, .03, 0], r * 1.04, .05, { wide: 1.3 }))
  // A pot for a helmet, and a candle stuck on it in its own wax.
  t.on(HEAD, () => { f.turned(iron, [0, .165, 0], [[.19, 0], [.198, .06], [.165, .15], [0, .18]], { round: 11 }); f.hoop(w.iron(0x83604a), [0, .172, 0], .193, .016, { round: 12 }); f.keep(() => { f.turned(w.plain(0xd9ceb4), [.13, .26, 0], [[.045, 0], [.024, .02], [.022, .08], [0, .085]], { round: 6 }); f.mark('flame', [.13, .375, 0]); f.ball(w.lamp(0xe0b060), [.13, .372, 0], [.012, .028, .012], { round: 5 }) }) })
  f.sorts([0, 2], () => t.scarf(w.cloth(0x8c4a38))); f.sorts([1, 3], () => t.scarf(w.cloth(0x59676e))); f.sorts([4], () => t.on(PACK, () => parts.sack(f, w.cloth(0xac9870), [-.1, -.1, .02], .12))); tools(t)
}, 1.02, own)
const miner = goblin('miner:goblin', t => t.on(PROP, () => { const { f } = t; f.mark('tip', [.46, -.24, 0]); f.pipe(oak, [-.26, 0, 0], .018, .017, .74, 6); f.bent(dull, [[.36, -.27, 0], [.44, -.14, 0], [.47, 0, 0], [.44, .12, 0], [.37, .23, 0]], [.006, .022, .03, .022, .006], { round: 6, flat: .8 }) }), { carry: 'great', grip: -.2 }, { work: hew })
const carter = goblin('carter', () => {}, {}, { walk: shove })

// ---- monkeys ---------------------------------------------------------------------------------------------------------------------------
/** By one hand from a branch. The hand is GRIP above the ground its feet would stand on. */
export const GRIP = .985
const dangle: Own = { frames: 40, seconds: 2.7, way: (s, t) => { s.rh = free([.04, 1.0, .3]); s.rp = [-.3, 0, 1]; s.lh = free([.32 + wave(t * 3) * .05, -.52 + wave(t * 3, .25) * .08, -.35]); s.chest[1] = .32; s.chest[2] = -.12; s.head[1] = -.1; s.head[0] = wave(t) * .5; put(s.right, [.1 + wave(t) * .14, .34 + wave(t, .1) * .06, .34, -.6, .3]); put(s.left, [-.14 - wave(t, .15) * .16, .22, -.36, -.8, -.3]); s.tail[1] = .5 + wave(t) * .3; s.tail[0] = wave(t, .2) * .5; s.prop[1] = -60 } }
const nibble: Own = { frames: 26, seconds: 1.1, way: (s, t) => { const bite = Math.max(0, wave(t * 3)); s.hips[1] -= .4; s.chest[1] = -.02; put(s.prop, [.52 - bite * .1, .12 + bite * .07, .1, -.5, 1.0, 0]); s.rh = onProp(); s.lh = onProp([.05, -.03, -.03]); s.head[1] = -.12 + bite * .16; s.jaw = .75 * Math.max(0, wave(t * 3, .1)); put(s.right, [.1, 0, .72, 0, .7]); put(s.left, [.1, 0, -.72, 0, -.7]); s.tail[0] = wave(t) * .5; s.tail[1] = .3 } }
const wavers: Own = { frames: 22, seconds: .8, way: (s, t) => { s.hips[1] += Math.max(0, wave(t * 2)) * .14 - .06; s.rh = free([.2, .92, .9 + wave(t * 2) * .5]); s.lh = free([.2, .92, -.9 + wave(t * 2) * .5]); s.rp = [-.2, 0, 1]; s.lp = [-.2, 0, -1]; s.chest[1] = .3; s.head[1] = .35; s.jaw = .4 + .3 * wave(t * 2); s.tail[0] = wave(t) * .7; s.tail[1] = .4 } }
/** Both hands up, eyes on the banana. */
const reach: Own = { frames: 6, seconds: .5, way: s => { s.rh = free([.34, .94, .34]); s.lh = free([.34, .94, -.34]); s.chest[1] = .35; s.head[1] = .5; s.jaw = .6; s.hips[1] -= .02; s.tail[1] = .5 } }
const monkey = (name: string, carry: Build['carry']) => figure(name, { hip: .3, wide: .068, thigh: .155, shin: .145, ankle: .05, waist: .07, shoulder: [0, .195, .115], neck: [.05, .215, 0], arm: .2, fore: .22, hunch: .36, tail: [-.08, .0, 0], carry, gait: 'scuttle' }, t => {
  const { f } = t, coat = w.fur(0x7c5738), light = w.fur(0xb08e66), face = w.skin(0xc59c7a)
  parts.limbs(t, { arm: coat, hand: face, leg: coat, foot: face, r: .042, R: .056, bare: true, toes: true }); t.torso(coat, { fat: .08 }).on(CHEST, () => f.ball(light, [.05, .06, 0], [.075, .11, .085], { round: 10 }))
  t.on(HEAD, () => {
    f.ball(coat, [-.01, .15, 0], [.135, .138, .132], { round: 13 }); f.ball(face, [.065, .165, 0], [.078, .075, .092], { round: 11 }); f.ball(face, [.09, .09, 0], [.07, .055, .066], { round: 10 }); f.both(() => { f.ball(face, [-.015, .16, .145], [.022, .056, .048], { round: 9 }); f.ball(coat, [-.03, .16, .128], [.024, .06, .04], { round: 8 }); f.ball(w.plain(0x241a14), [.136, .175, .036], [.013, .02, .016], { round: 7 }) })
    f.tufts(coat, [-.03, .27, 0], .05, 6, .08, { droop: -.1, wide: .8 }); f.fine(() => f.both(() => { f.ball(w.plain(0x3a2a22), [.158, .11, .014], [.006, .006, .007], { round: 5 }); f.ball(coat, [.12, .212, .036], [.016, .011, .03], { round: 5 }) }))
  }).on(JAW, () => f.ball(face, [.075, .045, 0], [.055, .024, .05], { round: 8 }))
  // The tail does what it likes.
  t.on(TAIL, () => f.keep(() => f.bent(coat, [[.03, .02, 0], [-.12, -.04, .01], [-.26, .04, .03], [-.33, .2, .03], [-.28, .34, .0], [-.17, .36, -.03]], [.03, .027, .024, .022, .019, .014], { round: 6 })))
  t.on(PROP, () => bananas(f, 1))
}, .92, { channel: dangle, guard: nibble, cheer: wavers, shout: reach })
/** One, or a hand of them. */
export const bananas = (f: Smith, many: number) => { const peel = w.plain(0xd9b344, 0xe6c866); for (let k = 0; k < many; k++) f.at([0, 0, (k - (many - 1) / 2) * .045], [(k - (many - 1) / 2) * .35, 0, 0], () => { f.bent(peel, [[-.1, .035, 0], [-.05, -.005, 0], [.03, -.012, 0], [.1, .03, 0]], [.013, .027, .027, .009], { round: 6 }); f.ball(w.plain(0x5a4426), [.106, .035, 0], [.011, .011, .011], { round: 4 }) }) }

// ---- spirits of the stones ----------------------------------------------------------------------------------------------------------------
/** From one foot to the other, and the arms to the sky. Two steps to a round. */
const dance: Own = { frames: 36, seconds: 1.75, way: (s, t) => { const beat = wave(t), hop = Math.abs(beat), up = Math.max(0, beat), down = Math.max(0, -beat); s.hips[1] += hop * .3 - .12; s.hips[2] += beat * .16; s.hips[5] = -beat * .16; s.chest[2] = beat * .22; s.chest[0] = wave(t, .25) * .3; put(s.right, [0, down * .7, .62, 0, .5]); put(s.left, [0, up * .7, -.62, 0, -.5]); s.rh = free([.18, lerp(-.2, .95, up), 1.25]); s.lh = free([.18, lerp(-.2, .95, down), -1.25]); s.head[2] = -beat * .2; s.head[1] = .15 } }
/** A stranger! At once there is nothing here but a mossy stone. */
const fold: Own = { frames: 10, seconds: .3, loop: false, way: (s, t) => { const u = t * t * (3 - 2 * t); s.hips[1] = lerp(-.1, -.92, u); s.chest[1] = lerp(0, -.5, u); s.head[1] = lerp(0, -.95, u); s.head[0] = .12 * u; s.rh = free([lerp(.5, .42, u), lerp(-.18, -.72, u), lerp(1, .62, u)]); s.lh = free([lerp(.62, .36, u), lerp(-.12, -.78, u), -lerp(1, .66, u)]); put(s.right, [.05, 0, .6, 0, .4]); put(s.left, [.05, 0, -.6, 0, -.4]) } }
const rockspirit = figure('rockspirit', { hip: .24, wide: .115, thigh: .1, shin: .1, ankle: .055, waist: .05, shoulder: [.01, .19, .215], neck: [.05, .215, 0], arm: .16, fore: .19, carry: 'fists', gait: 'stomp' }, t => {
  const { f } = t, stone = w.rock(0x7d7c72, 0xa09e90), dark = w.rock(0x5f5f58, 0x86857a), moss = w.leaf(0x66794a, 0x8c9a5c), eye = w.lamp(0xe0a850)
  t.on(HIPS, () => f.rock(dark, [0, 0, 0], [.17, .12, .19], 4)).on(CHEST, () => { f.rock(stone, [-.01, .1, 0], [.21, .2, .235], 11, { rough: .14 }); f.middle(() => { f.rock(dark, [.17, .05, .05], [.06, .06, .07], 6, { fine: 0 }); f.fine(() => f.bent(w.lamp(0xb98a48), [[.2, .15, -.07], [.215, .11, -.045], [.205, .07, -.075], [.21, .02, -.05]], .008, { round: 4 })) }) })
  t.on(HEAD, () => { f.rock(stone, [.0, .085, 0], [.145, .12, .15], 21, { rough: .12 }); f.block(dark, [.115, .135, 0], [.06, .035, .2], { edge: .3, turn: [0, -.15, 0] }); f.keep(() => f.both(() => f.ball(eye, [.138, .095, .052], [.016, .021, .024], { round: 6 }))); f.middle(() => f.block(dark, [.125, .03, 0], [.05, .018, .1], { edge: .2 })) })
  // Moss on every head, and something grows out of it.
  t.on(HEAD, () => { f.ball(moss, [-.02, .11, 0], [.15, .115, .155], { round: 9, from: .62 }); f.tufts(moss, [-.02, .2, 0], .06, 7, .07, { droop: .0, wide: .9 }) }).on(PACK, () => f.middle(() => f.ball(moss, [-.02, -.02, 0], [.13, .14, .19], { round: 8 })))
  f.sorts([0, 3], () => t.on(HEAD, () => f.keep(() => { f.bent(w.bone(0xd9ccb0), [[-.02, .2, .03], [-.03, .3, .035]], .015, { round: 5 }); f.ball(w.plain(0xa84f3c), [-.03, .3, .035], [.055, .04, .055], { round: 9, from: .45 }) }))); f.sorts([1, 4], () => t.on(HEAD, () => f.keep(() => { for (let k = 0; k < 4; k++) f.blade(w.leaf(0x6d8246, 0x9aa75e), [-.02, .2, 0], [-.02 + Math.cos(k * 1.6) * .1, .36, Math.sin(k * 1.6) * .1], .04, .5) }))); f.sorts([2], () => t.on(HEAD, () => f.keep(() => { f.bent(w.plain(0x66803f), [[0, .2, 0], [.01, .31, 0]], .008, { round: 4 }); flower(f, w.plain(0xc9b8d8), [.01, .31, 0], .05) })))
  t.pair(ARM, () => { f.rock(stone, [0, .0, .02], [.1, .1, .1], 31, { fine: 0 }); f.rock(dark, [0, -.1, 0], [.062, .085, .062], 33, { fine: 0 }) }).pair(HAND, () => { f.rock(stone, [0, -.07, 0], [.07, .1, .07], 35, { fine: 0 }); f.rock(stone, [.015, -.2, 0], [.105, .1, .1], 37, { rough: .16 }) })
  t.pair(LEG, () => f.rock(dark, [0, -.05, 0], [.075, .085, .08], 41, { fine: 0 })).pair(SHIN, () => f.rock(dark, [0, -.05, 0], [.07, .08, .075], 43, { fine: 0 })).pair(FOOT, () => f.rock(stone, [.035, -.02, 0], [.12, .055, .09], 45, { fine: 0 }))
}, 1.1, { work: dance, die: fold })

export const WAYSIDE_FOLK: Kin = { woodcutter, hunter, herbalist, prospector, 'miner:goblin': miner, carter, monkey: monkey('monkey', 'fists'), 'monkey:thrower': monkey('monkey:thrower', 'throw'), rockspirit }
