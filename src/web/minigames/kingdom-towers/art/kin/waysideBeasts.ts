// The animals by the wayside: a stag that is always just out of reach, goats, penguins in a queue, frogs and what they have for dinner.
import type { Creature, Habits } from '../creatures'
import { figure } from '../figure'
import type { Kin } from '../kin'
import { ARM, Body, type Build, CHEST, FOOT, free, HAND, HEAD, HIPS, JAW, LEG, loop, type Own, put, type Rig, SHIN, turn, wave } from '../moves'
import { beast } from '../pelt'
import * as w from '../wear'
import type { Smith } from '../wear'
import { hocks } from './tricksKit'

const { PI, sin, cos, max } = Math
const hoof = w.plain(0x33291f), black = w.plain(0x1b1714), wet = w.lamp(0x2a1f18)

// ---- the stag ----------------------------------------------------------------------------------------------------------------------
const DEER: Creature = { high: .66, long: .5, neck: { at: [.13, .09, 0], parts: 2, long: .18, up: 1 }, tail: { at: [-.21, .08, 0], parts: 1, long: .1, up: -.25 }, front: { at: [.02, -.07, .08], foot: [.52, .09], a: .29, b: .29, c: .07 }, hind: { at: [-.05, -.04, .085], foot: [-.09, .09], a: .29, b: .28, c: .15 }, gait: 'trot', blows: ['butt', 'rear'], cast: 'howl' }
const DEER_WAYS: Habits = {
  // Down among the grass, and up again for a look round.
  channel: { frames: 60, seconds: 4.6, way: (s, t) => { const down = t < .7 ? Math.min(1, Math.min(t / .1, (.7 - t) / .1)) : 0, k = down * down * (3 - 2 * down), nip = max(0, wave(t * 9)); s.neck[1] = -1.62 * k + .12 * (1 - k); s.body[4] = -.13 * k; s.bend[1] = -.16 * k; s.head[1] = .12 * k - nip * .06 * k; s.jaw = .05 + nip * .3 * k; s.neck[0] = wave(t) * .25; s.head[0] = (1 - k) * wave(t * 2.5) * .5; s.tail = [wave(t * 7) * .5 * (1 - k) + wave(t * 2) * .1, .1, 0]; s.feet[0][0] += .1 * k; s.feet[1][0] -= .06 * k } },
  // Something is wrong with that bush.
  guard: { frames: 24, seconds: 1.2, way: (s, t) => { s.neck[1] = .3; s.head[1] = .06; s.head[0] = wave(t) * .06; s.body[1] = .02; s.tail = [0, -.6, 0]; const f = s.feet[0]; f[1] = max(0, wave(t)) * .14; f[3] = -max(0, wave(t)) * .5; s.jaw = 0 } },
}
const deer = beast('deer', DEER, t => {
  const { f, b } = t, coat = w.fur(0x9a6c42, 0xb08656), dark = w.fur(0x6a4a30), pale = w.fur(0xd9c8a8), antler = w.bone(0xb39a72)
  t.trunk(coat, [.125, .1], [.12, .1], [.15, .115], { brisket: .17, rump: .2 }).neck(coat, .1, .062, { sink: .1 }); hocks(t, 'front', coat, [.056, .031, .022], 'hoof', { shin: dark, foot: hoof }); hocks(t, 'hind', coat, [.085, .036, .024], 'hoof', { shin: dark, foot: hoof })
  t.on(0, () => { f.ball(pale, [.2, -.075, 0], [.3, .05, .07], { round: 9 }); f.ball(pale, [-.165, .0, 0], [.065, .1, .085], { round: 9 }); f.fine(() => f.both(() => { for (let k = 0; k < 7; k++) f.ball(pale, [-.06 + k * .062, .075 + (k % 2) * .025, .082 - (k % 2) * .02], [.013, .011, .008], { round: 5 }) })) })
  t.on(b.CHEST, () => f.ball(pale, [.12, -.07, 0], [.08, .085, .07], { round: 8 })); t.tail(pale, .04, .024, (_, l) => f.keep(() => f.ball(pale, [-l * .5, 0, 0], [.07, .036, .036], { round: 7 })))
  t.on(b.NECK[0], () => f.middle(() => f.tufts(dark, [.06, -.05, 0], .06, 7, .08, { droop: .9, wide: 1, turn: [0, PI / 2, 0] })))
  t.on(b.HEAD, () => {
    f.mark('mouth', [.24, -.06, 0]); f.loft(coat, [0, 0, 0], [[-.07, .01, .07, .06], [.02, .015, .078, .068], [.13, -.03, .05, .044], [.215, -.052, .034, .036]], { round: 10 }); f.ball(black, [.228, -.046, 0], [.022, .02, .026], { round: 7 }); f.ball(pale, [.17, -.072, 0], [.05, .02, .034], { round: 7 })
    f.both(() => { f.ball(wet, [.075, .035, .056], [.017, .019, .012], { round: 6 }); f.keep(() => f.horn(coat, [[-.02, .05, .05], [-.05, .09, .12], [-.07, .1, .19]], .036, { round: 6, flat: .5 })) })
    // A crown with four points to each side.
    f.keep(() => f.both(() => { f.bent(antler, [[-.02, .075, .028], [-.08, .2, .07], [-.12, .34, .15], [-.05, .47, .2]], [.018, .016, .013, .005], { round: 6 }); f.middle(() => { f.bent(antler, [[-.03, .11, .036], [.05, .17, .06], [.09, .24, .07]], [.012, .009, .004], { round: 5 }); f.bent(antler, [[-.09, .23, .085], [-.01, .29, .12], [.03, .37, .13]], [.012, .009, .004], { round: 5 }); f.bent(antler, [[-.12, .34, .15], [-.19, .42, .17], [-.2, .49, .18]], [.011, .008, .004], { round: 5 }) }) }))
  }).on(b.JAW, () => f.loft(pale, [0, 0, 0], [[-.01, -.05, .026, .04], [.1, -.075, .018, .03], [.19, -.082, .012, .022]], { round: 7 }))
}, DEER_WAYS)

// ---- goats ---------------------------------------------------------------------------------------------------------------------------
const GOAT: Creature = { high: .5, long: .4, neck: { at: [.12, .08, 0], parts: 1, long: .2, up: .85 }, tail: { at: [-.2, .07, 0], parts: 1, long: .09, up: .9 }, front: { at: [.02, -.05, .085], foot: [.42, .1], a: .2, b: .21, c: .07 }, hind: { at: [-.03, -.03, .085], foot: [-.06, .1], a: .21, b: .2, c: .12 }, gait: 'trot', blows: ['rear', 'butt', 'gore'], cast: 'howl' }
const GOAT_WAYS: Habits = {
  channel: { frames: 40, seconds: 2.4, way: (s, t) => { const nip = max(0, wave(t * 6)); s.neck[1] = -1.5 + wave(t) * .06; s.body[4] = -.12; s.bend[1] = -.18; s.head[1] = .1 - nip * .08; s.jaw = .05 + nip * .35; s.neck[0] = wave(t) * .22; s.tail = [wave(t * 5) * .5, 0, 0]; s.feet[0][0] += .07 } },
  // Horn to horn, and not an inch will be given.
  guard: { frames: 18, seconds: .5, way: (s, t) => { const push = wave(t), quick = wave(t * 3); s.body[0] = .06 + push * .05; s.body[1] = -.1 + quick * .015; s.body[4] = -.12; s.bend[1] = -.1; s.neck[1] = -.95 + push * .05; s.head[1] = -.52; s.head[2] = push * .14; s.body[3] = push * .06; s.tail = [quick * .3, -.5, 0]; s.feet[2][0] -= .13; s.feet[3][0] -= .05; s.feet[2][3] = s.feet[3][3] = .25; s.feet[0][0] += .05 } },
  // From up here one can see everything.
  shout: { frames: 30, seconds: 1.3, loop: false, way: (s, t) => { const up = sin(Math.min(1, t * 1.15) * PI); s.neck[1] = .3 * up; s.head[1] = .5 * up + wave(t * 9) * .05 * up; s.jaw = .8 * up; s.tail = [wave(t * 6) * .4, -.3, 0] } },
}
const goat = (name: string, kid: boolean) => beast(name, kid ? { ...GOAT, high: .43, long: .31, neck: { at: [.1, .07, 0], parts: 1, long: .14, up: .95 }, front: { at: [.01, -.04, .07], foot: [.32, .08], a: .18, b: .18, c: .06 }, hind: { at: [-.03, -.02, .07], foot: [-.05, .08], a: .18, b: .18, c: .11 }, gait: 'hop' } : GOAT, t => {
  const { f, b } = t, coat = kid ? w.fur(0xc6b398, 0xd8cab2) : w.fur(0x9a8468, 0xb29c7e), dusk = w.fur(kid ? 0x8a745c : 0x5e4a38), pale = w.fur(0xd9cfbc), hornc = w.bone(0x6e5c46), k = kid ? .82 : 1
  t.trunk(coat, [.13 * k, .115 * k], [.145 * k, .125 * k], [.155 * k, .125 * k], { brisket: .16 * k, rump: .2 * k }).neck(coat, .11 * k, .078 * k, { sink: .1 }); hocks(t, 'front', coat, [.06 * k, .036, .027], 'hoof', { shin: dusk, foot: hoof }); hocks(t, 'hind', coat, [.084 * k, .04, .029], 'hoof', { shin: dusk, foot: hoof })
  t.on(0, () => { f.ball(pale, [.17, -.09 * k, 0], [.24 * k, .055, .08], { round: 9 }); f.keep(() => f.bent(dusk, [[-.19 * k, .055 * k, 0], [-.08 * k, .108 * k, 0], [.12 * k, .124 * k, 0], [.36 * k, .13 * k, 0]], .03, { round: 6, flat: 1.3 })) }); t.tail(dusk, .034, .02, (_, l) => f.keep(() => f.tufts(dusk, [-l * .4, 0, 0], .03, 5, .09, { turn: [0, PI / 2, 0], droop: .4, wide: 1.2 })))
  const big = kid ? 1.02 : 1
  t.on(b.HEAD, () => f.at([0, 0, 0], [0, 0, 0], () => {
    f.mark('mouth', [.21 * big, -.08, 0]).mark('horns', [.0, .16, 0]); f.loft(coat, [0, 0, 0], [[-.07, .01, .08 * big, .068 * big], [.02, .015, .09 * big, .078 * big], [.13, -.042, .06, .05], [.205, -.07, .036, .038]], { round: 10 }); f.ball(black, [.213, -.064, 0], [.02, .018, .026], { round: 7 }); f.ball(pale, [.13, -.02, 0], [.075, .042, .03], { round: 7 })
    f.both(() => { f.ball(w.lamp(0xb08a48), [.08, .036, .06], [.015, .017, .01], { round: 6 }); f.fine(() => f.ball(black, [.085, .035, .067], [.011, .006, .006], { round: 5 })); f.keep(() => f.horn(coat, [[-.03, .025, .06], [-.05, .02, .13], [-.06, -.01, .18]], .034, { round: 6, flat: .5 })) })
    if (kid) f.keep(() => f.both(() => f.horn(hornc, [[-.0, .08, .034], [-.015, .125, .042]], .018, { round: 5 })))
    else f.keep(() => f.both(() => { f.horn(hornc, [[.01, .075, .036], [-.02, .22, .06], [-.14, .33, .09], [-.28, .33, .11], [-.36, .24, .12]], .044, { round: 8 }); f.middle(() => { const way: [number, number, number][] = [[.01, .075, .036], [-.02, .22, .06], [-.14, .33, .09], [-.28, .33, .11]]; for (let q = 0; q < 7; q++) { const u = .35 + q * .36, n = Math.floor(u), v = u - n, a = way[n], c = way[n + 1], tilt = Math.atan2(-(c[0] - a[0]), c[1] - a[1]); f.ball(hornc, [a[0] + (c[0] - a[0]) * v + cos(tilt) * .02, a[1] + (c[1] - a[1]) * v + sin(tilt) * .02, a[2] + (c[2] - a[2]) * v], [.034 - q * .003, .012, .036 - q * .0035], { round: 7, turn: [0, tilt, 0] }) } }) }))
  })).on(b.JAW, () => { f.loft(coat, [0, 0, 0], [[-.01, -.06, .03, .046], [.1, -.09, .02, .034], [.18, -.1, .013, .026]], { round: 7 }); if (!kid) f.keep(() => f.horn(pale, [[.12, -.1, 0], [.115, -.19, 0], [.085, -.27, 0]], .036, { round: 5 })) })
}, GOAT_WAYS)

// ---- penguins ----------------------------------------------------------------------------------------------------------------------------
/** From one foot to the other with stiff wings, as if the floor were hot. */
const waddle: Own = { frames: 26, seconds: .75, from: 'walk', way: (s, t) => { const beat = wave(t, .1); s.hips[2] += beat * .16; s.hips[5] = -beat * .2; s.chest[2] = beat * .05; s.chest[1] = 0; s.head[2] = beat * .14; s.rh = free([-.12, -.72, 1.0 + beat * .25]); s.lh = free([-.12, -.72, -1.0 + beat * .25]) } }
const stand: Own = { frames: 44, seconds: 3.2, way: (s, t) => { s.rh = free([-.08, -.9, .42]); s.lh = free([-.08, -.9, -.42]); s.head[0] = wave(t) * .7; s.head[2] = wave(t * 2) * .12; s.chest[1] = 0; s.hips[5] = wave(t) * .03; s.hips[1] += wave(t * 2) * .01 } }
/** At the edge: a look down, wings out, a look back at those who are pushing. */
const courage: Own = { frames: 24, seconds: .7, way: (s, t) => { const flap = wave(t * 2); s.rh = free([-.1, -.3 + flap * .45, 1.25]); s.lh = free([-.1, -.3 + flap * .45, -1.25]); s.chest[1] = -.28; s.head[1] = -.5; s.head[0] = wave(t) * .15; s.hips[1] -= .06 + max(0, wave(t)) * .05; s.jaw = .3 } }
/** Like a cork, or like an arrow: wings along the sides, feet for a rudder. */
const dart: Own = { frames: 20, seconds: .6, way: (s, t) => { const beat = wave(t); s.rh = free([-.75, -.62, .42 + beat * .2]); s.lh = free([-.75, -.62, -.42 - beat * .2]); s.chest[1] = 0; s.head[1] = .75; put(s.right, [-.3 + beat * .06, .16, .1, .9, 0]); put(s.left, [-.3 - beat * .06, .16, -.1, .9, 0]) } }
/** Water out of the feathers. */
const shake: Own = { frames: 20, seconds: .45, way: (s, t) => { const q = wave(t * 3); s.hips[3] = q * .22; s.chest[0] = q * .3; s.head[0] = -q * .5; s.head[1] = .1; s.rh = free([0, -.45, 1.1 + q * .2]); s.lh = free([0, -.45, -1.1 + q * .2]); s.tail[0] = -q } }
const penguin = (name: string, chick: boolean) => figure(name, { hip: .155, wide: .062, thigh: .06, shin: .055, ankle: .035, waist: .06, shoulder: [0, .235, .142], neck: [.01, .335, 0], arm: .035, fore: .25, carry: 'fists', gait: 'scuttle', tail: [-.1, .02, 0] } satisfies Build, t => {
  const { f } = t, back = w.plain(chick ? 0x7f868c : 0x323b45), front = w.plain(chick ? 0xb4b7b8 : 0xe2e2da), foot = w.plain(0xb8783a), warm = w.plain(chick ? 0xa9adb0 : 0xd0a04a), face = chick ? w.plain(0xdedcd4) : back
  // An egg with a white shirt front.
  t.on(HIPS, () => f.keep(() => f.horn(back, [[-.09, .02, 0], [-.17, -.05, 0], [-.21, -.12, 0]], .05, { round: 6, flat: .6 })))
  t.on(CHEST, () => {
    const egg = (look: w.Paint, rings: [number, number, number, number][]) => f.loft(look, [0, 0, 0], rings, { round: 15, turn: [0, PI / 2, 0] })
    egg(back, [[-.185, 0, .05, .06], [-.14, 0, .125, .135], [-.03, 0, .172, .182], [.1, .004, .162, .168], [.21, .01, .12, .128], [.3, .012, .088, .092], [.36, .01, .06, .06]]); egg(front, [[-.17, -.03, .05, .05], [-.12, -.036, .112, .112], [-.02, -.042, .152, .156], [.1, -.036, .148, .146], [.2, -.026, .108, .112]]); egg(warm, [[.17, -.028, .115, .114], [.23, -.022, .098, .098], [.29, -.012, .078, .078]])
  })
  t.on(HEAD, () => {
    f.mark('mouth', [.2, .09, 0]); f.ball(face, [.0, .1, 0], [.112, .108, .108], { round: 13 }); if (!chick) f.both(() => f.ball(warm, [-.005, .085, .083], [.05, .05, .032], { round: 9 })); else { f.ball(back, [-.03, .115, 0], [.1, .108, .106], { round: 11 }); f.tufts(back, [-.02, .2, 0], .03, 5, .06, { droop: -.1, wide: .8 }) }
    f.horn(w.plain(0x33302e), [[.09, .1, 0], [.17, .1, 0], [.225, .075, 0]], .032, { round: 7, flat: .8 }); f.both(() => { f.ball(w.lamp(0xd9d0c0), [.082, .13, .052], [.017, .019, .014], { round: 7 }); f.ball(black, [.094, .13, .057], [.01, .012, .008], { round: 5 }) })
  }).on(JAW, () => f.horn(w.plain(0xb8743a), [[.08, .08, 0], [.15, .07, 0], [.195, .06, 0]], .022, { round: 6, flat: .6 }))
  t.pair(ARM, () => f.ball(back, [0, -.01, 0], [.05, .045, .035], { round: 8 })).pair(HAND, () => f.keep(() => f.loft(back, [0, 0, 0], [[-.02, 0, .035, .022], [.05, 0, .056, .022], [.15, 0, .05, .016], [.22, 0, .032, .011], [.25, 0, .012, .006]], { turn: [0, -PI / 2, 0], round: 9 })))
  t.pair(LEG, () => f.ball(back, [0, -.02, 0], [.062, .06, .058], { round: 8 })).pair(SHIN, () => f.rod(foot, [0, -.06, 0], .02, .022, .07, { round: 6 }))
  t.pair(FOOT, () => { f.loft(foot, [0, -.02, 0], [[-.03, 0, .016, .024], [.05, -.004, .014, .05], [.115, -.008, .008, .066]], { round: 8 }); f.middle(() => { for (const z of [-1, 0, 1]) f.horn(black, [[.105, -.008, z * .036], [.135, -.014, z * .042]], .008, { round: 4 }) }) })
}, 1, { walk: waddle, run: waddle, idle: stand, guard: courage, air: dart, cheer: shake })

// ---- frogs --------------------------------------------------------------------------------------------------------------------------------------
const FROG: Creature = { high: .12, long: .15, neck: { at: [.05, .02, 0], parts: 1, long: .035, up: .3 }, front: { at: [.02, -.03, .075], foot: [.21, .115], a: .085, b: .085, c: .035 }, hind: { at: [-.05, -.02, .07], foot: [-.02, .165], a: .15, b: .15, c: .11 }, gait: 'hop', blows: ['bite'], cast: 'bite' }
const FROG_WAYS: Habits = {
  idle: { frames: 36, seconds: 2.6, way: (s, t) => { const pump = wave(t * 7); s.body[4] = .2; s.body[1] = pump * .015; s.head[1] = .02 + pump * .02; s.jaw = 0; s.head[0] = Math.sin(t * PI * 2) > .7 ? .2 : 0 } },
  // As long as it can make itself.
  leap: { frames: 18, seconds: .5, loop: false, way: (s, t) => { const out = sin(Math.min(1, t * 1.25) * PI), tuck = max(0, (t - .55) / .45); s.body[4] = .55 * cos(t * PI); s.jaw = .1; for (const k of [2, 3]) { const f = s.feet[k]; f[0] -= .3 * out; f[1] += .03 * out + .05 * tuck; f[2] *= 1 - .45 * out; f[3] = -.9 * out } for (const k of [0, 1]) { const f = s.feet[k]; f[0] += .06 * tuck - .05 * out; f[1] += .06 * out; f[2] *= 1 - .2 * out; f[3] = -.4 * out } } },
  // Ribbit.
  shout: { frames: 20, seconds: .55, loop: false, way: (s, t) => { const k = sin(t * PI); s.body[4] = .2 + .16 * k; s.head[1] = .3 * k; s.jaw = .25 * k; s.body[1] = .1 * k } },
  cast: { frames: 14, seconds: .4, loop: false, way: (s, t) => { const k = sin(Math.min(1, t * 1.1) * PI); s.body[4] = .2 + .3 * k; s.body[1] = .25 * k; s.head[1] = .2 * k; s.jaw = 1.2 * k } },
}
const frog = beast('frog', FROG, t => {
  const { f, b } = t, skin = w.scale(0x74824a, 0x8f9a5c), spots = w.scale(0x4f5a34), belly = w.scale(0xc9bd8c), eye = w.lamp(0xd9a63e)
  t.on(0, () => { f.loft(skin, [0, 0, 0], [[-.12, -.005, .035, .045], [-.05, .012, .075, .092], [.05, .02, .085, .108], [.15, .012, .07, .1]], { round: 11 }); f.ball(belly, [.05, -.025, 0], [.13, .055, .088], { round: 9 }); f.middle(() => { for (const [x, z, r] of [[-.04, .035, .026], [.04, -.045, .03], [.09, .04, .022], [-.06, -.03, .02]]) f.ball(spots, [x, .09 - Math.abs(x) * .16, z], [r, .012, r * .9], { round: 6 }) }) })
  t.on(b.HEAD, () => { f.mark('mouth', [.09, -.005, 0]); f.loft(skin, [0, 0, 0], [[-.07, .0, .062, .1], [.02, .0, .055, .1], [.08, -.006, .03, .062]], { round: 11 }); f.keep(() => f.both(() => { f.ball(skin, [.005, .055, .062], [.036, .036, .034], { round: 8 }); f.ball(eye, [.014, .06, .072], [.028, .028, .026], { round: 8 }); f.ball(black, [.03, .062, .083], [.013, .009, .014], { round: 6 }) })) })
  t.on(b.JAW, () => { f.loft(belly, [0, 0, 0], [[-.05, -.028, .035, .09], [.03, -.028, .026, .082], [.078, -.022, .012, .05]], { round: 9 }) })
  const limb = (own: readonly (readonly number[])[], a: number, b_: number, c: number, r: number, big: number) => { t.pair([own[0][0], own[1][0]], () => f.turned(skin, [0, 0, 0], [[r * .62, -a], [r * 1.15, -a * .45], [r * .8, 0], [0, r * .6]], { round: 7 })); t.pair([own[0][1], own[1][1]], () => f.turned(skin, [0, 0, 0], [[r * .42, -b_], [r * .72, -b_ * .4], [r * .66, 0], [0, r * .5]], { round: 7 })); t.pair([own[0][2], own[1][2]], () => { f.keep(() => { for (const z of [-1, 0, 1]) { f.horn(skin, [[0, -c * .5, 0], [c * .5, -c * .86, z * big * .5], [c * .5 + big, -c * .95, z * big]], .013, { round: 5 }); f.middle(() => f.ball(skin, [c * .5 + big, -c * .95, z * big], [.014, .008, .014], { round: 5 })) } }) }) }
  limb(b.HIND, .15, .15, .11, .042, .055); limb(b.FRONT, .085, .085, .035, .026, .032)
}, FROG_WAYS)

// ---- what flies -------------------------------------------------------------------------------------------------------------------------------------
/** A body and a pair of wings that open and close. */
const fluttering = (much: number): Rig => ({ bones: 3, upper: new Set(), waist: 0, stride: 1, runs: 1, middle: .0, clips: { idle: loop(12, t => { const p = new Body(3), a = .25 + wave(t) * much; p.put(0, [0, -wave(t) * .02, 0], turn(0, .2)); p.hang(1, 0, [0, .01, .008], turn(0, 0, -a)); p.hang(2, 0, [0, .01, -.008], turn(0, 0, a)); return p }) } })
const butterfly = { name: 'butterfly', rig: fluttering(1.05), coarse: 1 as const, build: (f: Smith) => {
  f.on(0); f.rod(w.fur(0x3a2c24), [-.05, 0, 0], .007, .009, .1, { round: 5, turn: [0, 0, -PI / 2] }); const wing = (side: 1 | -1) => { f.keep(() => { f.sheet(w.plain(0xd0843e, 0xe0a456), [[[.005, 0, 0], [-.005, 0, 0]], [[.075, 0, side * .06], [-.02, 0, side * .06]], [[.09, 0, side * .115], [.0, 0, side * .12]]], .004); f.sheet(w.plain(0xb86a34, 0xd0843e), [[[0, 0, 0], [-.012, 0, 0]], [[.0, 0, side * .06], [-.075, 0, side * .05]], [[-.02, 0, side * .1], [-.08, 0, side * .085]]], .004) }); f.fine(() => f.ball(w.plain(0x3a2c24), [.076, .003, side * .104], [.016, .002, .014], { round: 6 })) }
  f.on(1); wing(1); f.on(2); wing(-1)
} }
const fly = { name: 'gnat', rig: fluttering(.9), coarse: 1 as const, build: (f: Smith) => { f.on(0); f.keep(() => { f.ball(w.plain(0x2a3038), [0, 0, 0], [.034, .024, .024], { round: 7 }); f.ball(w.plain(0x7a3a30), [.03, .006, 0], [.014, .016, .02], { round: 5 }) }); for (const [b, side] of [[1, 1], [2, -1]] as const) { f.on(b); f.keep(() => f.sheet(w.glass(0xc9d4da), [[[.01, 0, 0], [-.006, 0, 0]], [[.012, 0, side * .04], [-.03, 0, side * .036]], [[-.004, 0, side * .07], [-.034, 0, side * .06]]], .003)) } } }

export const WAYSIDE_BEASTS: Kin = { deer, goat: goat('goat', false), kid: goat('kid', true), penguin: penguin('penguin', false), 'penguin:chick': penguin('penguin:chick', true), frog, butterfly, gnat: fly }
