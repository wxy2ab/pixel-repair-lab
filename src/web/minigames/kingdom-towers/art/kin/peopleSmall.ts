// The small ones that come in crowds: goblins with what they have picked up on the way, goblins with pikes, imps that somebody
// throws, gremlins full of sparks. No two of them side by side wear the same.
import { figure, GOBLIN } from '../figure'
import type { Kin } from '../kin'
import type { Build } from '../moves'
import * as w from '../wear'
import { ARM, band, cap, CHEST, comb, gilt, gob, grade, HAND, HEAD, hipsOf, HIPS, ink, instead, JAW, limbs, neck, PACK, pennon, PI, PROP, rope, sack, shape, sized, some, tail, talons } from './peopleParts'

const green = w.skin(0x868a56), jerkin = w.leather(0x77543a), patch = [w.leather(0x9a7a50), w.leather(0x5a4436)] as const, iron = w.iron(0x6c7178), rusty = w.iron(0x83604a), team = w.dyed(0xffffff), padded = w.cloth(0xa08a62), straps = w.leather(0x54402f)
const SMALL: Partial<Build> = { hip: .34, wide: .075, thigh: .17, shin: .15, ankle: .055, waist: .08, shoulder: [0, .2, .14], neck: [.03, .235, 0], arm: .19, fore: .22, hunch: .3 }

export const SMALL_FOLK: Kin = {
  grunt: sized(figure('grunt', { carry: 'club', gait: 'scuttle', ...GOBLIN }, t => {
    const { f } = t, r = hipsOf(t)
    limbs(t, { arm: green, leg: w.cloth(0x6b5744), shin: green, bare: true, toes: true }); neck(t, green); gob(t, green)
    t.tunic(jerkin, { long: .1, flare: 1.36 }).on(CHEST, () => {
      f.ball(jerkin, [r * .42, .03, 0], [r * .98, .12, r * 1.18], { round: 9 }); f.block(patch[0], [-r * 1.0, .1, .05], [.03, .12, .11], { edge: .1, turn: [0, .1, .2] }); f.middle(() => f.block(patch[1], [r * 1.12, .12, -.075], [.03, .1, .09], { edge: .1, turn: [.45, 0, -.2] }))
      f.fine(() => { for (let k = 0; k < 4; k++) f.rod(rope, [-r * 1.17, .05 + k * .034, .002], .005, .005, .03, { round: 3, turn: [0, 0, PI / 2] }) })
      // The colour of his side: a cloth around the neck, and one that hangs from the belt.
      band(f, team, [.012, .225, 0], .082, .09, { round: 9, thick: .04 }); f.plate(team, [-r * 1.02, .2, 0], [[-.1, .03], [.1, .03], [0, -.12]], .03, { turn: [PI / 2, 0, 0] })
    }).on(HIPS, () => { band(f, w.black, [0, .03, 0], r * 1.04, .055, { wide: 1.3 }); f.block(rusty, [r * 1.16, .03, 0], [.022, .06, .07], { edge: .25 }); for (const x of [1, -1]) f.plate(team, [r * 1.36 * x, -.07, 0], [[-.07, .1], [.07, .1], [.05, -.1], [.0, -.06], [-.055, -.115]], .02, { turn: [PI / 2, 0, .0] }) })
    // Whatever they could find for their heads.
    some(t, [0], () => t.on(HEAD, () => { f.turned(iron, [0, .165, 0], [[.19, 0], [.198, .1], [.17, .17], [0, .19]], { round: 11 }); band(f, rusty, [0, .175, 0], .19, .035); f.bent(rusty, [[-.18, .27, 0], [-.3, .3, 0], [-.4, .28, 0]], [.018, .014, .02], { round: 5 }) }))
    some(t, [1], () => t.hat(team, 'bandana')); some(t, [2], () => comb(t, w.fur(0x4a3226)))
    some(t, [3], () => t.on(HEAD, () => { cap(f, w.leather(0x5c4332)); band(f, rusty, [0, .185, 0], .178, .035); f.horn(iron, [[0, .35, 0], [-.01, .47, 0]], .036, { round: 5 }) }))
    some(t, [4], () => t.on(HEAD, () => { const c = w.cloth(0x6a6250); f.ball(c, [-.022, .175, 0], [.196, .208, .192], { round: 11, from: .32, turn: [0, .75, 0] }); f.horn(c, [[-.09, .32, 0], [-.2, .42, 0], [-.4, .32, 0]], .1) }))
    // And their loot, or a bed for the night.
    some(t, [0, 3], () => t.on(PACK, () => sack(f, w.cloth(0xac9870), [-.1, -.1, .02], .125)))
    some(t, [1, 4], () => t.on(PACK, () => { f.rod(w.fur(0x8a6a48), [-.07, .0, -.17], .06, .06, .34, { round: 7, turn: [0, 0, PI / 2] }); f.block(w.leather(0x6a4a32), [-.06, -.12, 0], [.11, .17, .2], { edge: .25 }) }))
    some(t, [2], () => t.on(PACK, () => { f.turned(w.wood(0x8a6844), [-.05, -.08, 0], [[.17, -.01], [.17, .015], [.05, .05], [0, .055]], { round: 11, turn: [0, PI / 2, 0] }); band(f, rusty, [-.055, -.08, 0], .165, .035, { turn: [0, PI / 2, 0] }) }))
    some(t, [0], () => t.on(PROP, () => { f.mark('base', [.2, 0, 0]).mark('tip', [.46, 0, 0]); f.turned(w.wood(0x86663f), [-.12, 0, 0], [[.022, 0], [.026, .2], [.06, .4], [.078, .5], [.05, .58], [0, .59]], { round: 8, turn: [0, -PI / 2, 0] }); f.middle(() => { for (let k = 0; k < 4; k++) { const a = k * 2.2, x = .3 + (k % 2) * .08; f.horn(iron, [[x, Math.cos(a) * .05, Math.sin(a) * .05], [x + .008, Math.cos(a) * .12, Math.sin(a) * .12]], .02, { round: 4 }) } }) }))
    instead(t, [1, 4], () => t.sword(rusty, { kind: 'cleaver', long: .36, wide: .062, guard: w.oak })); instead(t, [2], () => t.on(PROP, () => { const b = w.bone(0xd4c8a4); f.pipe(b, [-.12, 0, 0], .026, .032, .48, 6); f.both(() => f.ball(b, [.38, 0, .036], [.052, .052, .052], { round: 7 })) })); instead(t, [3], () => t.axe(iron, { long: .36, size: .95, from: -.1 }))
    grade(t, 1, () => t.on(ARM[0], () => { f.ball(iron, [0, .02, .02], [.115, .1, .115], { round: 8, from: .42, turn: [0, 0, .3] }); f.horn(rusty, [[0, .09, .06], [0, .19, .13]], .034, { round: 5 }) }))
    grade(t, 2, () => t.on(HEAD, () => f.both(() => f.horn(w.ivory, [[0, .25, .13], [.05, .33, .3], [.13, .47, .32]], .044, { round: 6 })))); grade(t, 3, () => { pennon(t, team); t.on(HEAD, () => band(f, gilt, [0, .2, 0], .19, .05)) })
  }, 1.04), .69, 'load'),

  pikeling: sized(figure('pikeling', { carry: 'pike', gait: 'march', ...GOBLIN, shoulder: [0, .22, .175], hunch: .16, grip: -.24 }, t => {
    const { f } = t, r = hipsOf(t) * .87, sand = w.skin(0x94905c), straw = w.thatch(0xa8935f, 0xbdac7c)
    limbs(t, { arm: padded, fore: straps, hand: sand, leg: w.cloth(0x7a6a50), foot: w.leather(0x4a3a2e), R: .07 }); neck(t, sand); gob(t, sand, { ears: .8, nose: .8, bite: 3 })
    // A quilted coat, one half in the colour of his side, and a small shield on the back.
    t.tunic(padded, { long: .15, flare: 1.4 }).on(CHEST, () => { f.plate(team, [r * 1.12, .1, .07], [[-.06, -.13], [.055, -.13], [.06, .09], [-.02, .13], [-.055, .11]], .05, { turn: [PI / 2 - .4, 0, 0] }) }).on(HIPS, () => { band(f, w.black, [0, .03, 0], r * 1.16, .05, { wide: 1.3 }); f.plate(team, [r * 1.4, -.06, .06], [[-.065, .09], [.065, .09], [.075, -.085], [-.07, -.085]], .03, { turn: [PI / 2, 0, -.35] }) })
    t.on(PACK, () => { f.turned(w.team(0xffffff), [-.035, -.09, 0], [[.17, -.01], [.175, .012], [.06, .045], [0, .06]], { round: 11, turn: [0, PI / 2, 0] }); band(f, iron, [-.045, -.09, 0], .165, .035, { turn: [0, PI / 2, 0] }); f.ball(iron, [-.095, -.09, 0], [.03, .05, .05], { round: 7 }) })
    some(t, [0, 3], () => t.on(HEAD, () => { f.turned(straw, [0, .24, 0], [[.262, -.05], [.266, -.035], [.15, .07], [0, .17]], { round: 13 }); band(f, team, [0, .305, 0], .152, .035) }))
    some(t, [1, 4], () => t.on(HEAD, () => f.turned(iron, [0, .2, 0], [[.18, .0], [.248, -.045], [.252, -.03], [.18, .04], [.13, .13], [0, .17]], { round: 13 }))); some(t, [2], () => t.hat(team, 'bandana'))
    // Whoever had no pike took what stood in the barn.
    const pole = () => t.on(PROP, () => { f.pipe(w.oak, [-.32, 0, .02], .021, .019, 1.62, 6) }), point = (work: () => void) => t.on(PROP, () => { f.at([1.3, 0, .02], work) })
    pole(); t.on(PROP, () => { f.mark('base', [1.1, 0, .02]).mark('tip', [1.56, 0, .02]) }); some(t, [0, 1, 3], () => point(() => { f.plate(w.steel, [0, 0, 0], [[-.06, -.022], [.02, -.045], [.27, 0], [.02, .045], [-.06, .022]], .03, { sharp: true }); f.block(w.brass, [-.05, 0, 0], [.05, .05, .05], { edge: .2 }) }))
    some(t, [2], () => point(() => { f.plate(iron, [0, 0, 0], [[.0, -.022], [.22, 0], [.0, .022]], .03, { sharp: true }); f.horn(iron, [[.0, 0, 0], [.08, -.12, 0], [-.02, -.19, 0], [-.12, -.13, 0]], .028) })); some(t, [4], () => point(() => { f.block(rusty, [.0, 0, 0], [.03, .2, .03], { edge: .2 }); for (const y of [-.09, 0, .09]) f.horn(rusty, [[0, y, 0], [.12, y * 1.1, 0], [.25, y * .9, 0]], .017, { round: 5 }) }))
    grade(t, 1, () => t.pair(ARM, () => f.ball(iron, [0, .012, .012], [.1, .09, .1], { round: 8, from: .42, turn: [0, 0, .3] }))); grade(t, 2, () => t.on(HEAD, () => { const c = w.cloth(0xe0d8c4); f.blade(c, [-.02, .29, .13], [-.3, .5, .18], .06, .55); f.blade(c, [-.03, .29, .11], [-.36, .4, .16], .055, .55) }))
    grade(t, 3, () => { point(() => f.plate(team, [-.14, 0, 0], [[0, .02], [.02, .24], [-.13, .36], [-.12, .25], [-.24, .27], [-.2, .02]], .016)); t.on(CHEST, () => band(f, gilt, [.0, t.l.shoulder[1] * 1.02, 0], .1, .05)) })
  }), .69, 'load'),

  imp: sized(figure('imp', { carry: 'claws', gait: 'scuttle', ...SMALL }, t => {
    const { f } = t, s = w.skin(0x94604a, 0x84523f), dusk = w.skin(0x5a3c36), belly = w.skin(0xb58a66)
    limbs(t, { arm: s, fore: s, hand: dusk, leg: s, shin: s, foot: dusk, r: .046, R: .062, toes: true, bare: true, big: 1.1 }); talons(t, w.bone(0x4a3c36), .09, .05)
    t.on(HIPS, () => { f.ball(w.leather(0x6a4c38), [0, .01, 0], [.108, .09, .125], { round: 9 }) }).on(CHEST, () => { f.turned(s, [0, 0, 0], [[.075, -.08], [.1, .02], [.105, .12], [.085, .19], [.05, .24]], { round: 9, wide: 1.25 }); f.ball(belly, [.035, .03, 0], [.09, .085, .1], { round: 8 }) }); gob(t, s, { ears: .95, nose: .55, kind: 'point', eye: w.lamp(0xe8b84c), bite: 6 }); t.horns(w.bone(0x4c403a), 'demon', .62)
    // What he is thrown in: a harness with a ring to grab, and a scarf that shows how fast he is.
    t.on(CHEST, () => { for (const a of [.5, -.5]) band(f, straps, [0, .1, 0], .118, .055, { turn: [0, 0, a], wide: 1.12 }); band(f, team, [.012, .205, 0], .07, .09, { round: 9, thick: .042 }) }).on(PACK, () => { f.hoop(iron, [-.045, -.02, 0], .05, .012, { round: 8, turn: [0, 1.2, 0] }); f.drape(team, [-.03, .045, .03], .1, .36, { folds: 1, tails: 1, deep: .02 }) })
    // Wings too small to fly with.
    t.on(PACK, () => f.both(() => { f.at([-.02, -.03, .06], [.45, 0, .1], () => { f.plate(w.leather(0x74463a), [0, 0, 0], [[0, -.04], [.02, .05], [.15, .22], [.23, .17], [.31, .05], [.23, .035], [.18, -.07], [.11, -.02], [.05, -.1]], .014, { turn: [PI / 2, 0, 0] }); f.bent(dusk, [[0, 0, .01], [0, .07, .05], [0, .23, .15], [0, .18, .24]], [.018, .015, .013, .006], { round: 5 }) }) }))
    tail(t, s, [[.02, 0, 0], [-.11, -.05, 0], [-.23, .0, 0], [-.3, .13, 0], [-.27, .26, 0]], .034, (g, [x, y, z]) => g.plate(dusk, [x, y - .02, z], [[-.06, 0], [0, .025], [.06, 0], [.0, .12]], .03))
    some(t, [0, 3], () => t.on(HEAD, () => { f.ball(straps, [-.012, .178, 0], [.178, .178, .184], { round: 10, from: .5, turn: [0, .25, 0] }); f.both(() => { band(f, w.brass, [.15, .262, .062], .034, .03, { round: 8, turn: [0, -1.25, 0] }); f.ball(w.glass(0x8aa0a8), [.143, .262, .062], [.02, .034, .034], { round: 6 }) }) }))
    some(t, [1], () => comb(t, w.fur(0x3a2622), { high: .14 })); some(t, [2], () => t.on(HEAD, () => { band(f, w.cloth(0xcfc3a8), [0, .235, 0], .168, .07, { turn: [0, .1, .25] }); f.blade(w.cloth(0xcfc3a8), [-.16, .23, .05], [-.32, .14, .1], .04) }))
    some(t, [4], () => t.on(HEAD, () => f.tufts(w.fur(0x3a2622), [-.03, .25, 0], .09, 9, .16, { droop: -.35, wide: .9 })))
    grade(t, 1, () => t.pair(HAND, () => f.turned(iron, [0, 0, 0], [[.05, -.2], [.058, -.14], [.05, -.08]], { round: 7 }))); grade(t, 2, () => t.on(HEAD, () => f.both(() => f.horn(w.bone(0xd8ccaa), [[.02, .27, .1], [.06, .37, .2], [.16, .43, .22]], .038, { round: 5 }))))
    grade(t, 3, () => { t.pair(HAND, () => band(f, gilt, [0, -.06, 0], .044, .045, { round: 7 })); pennon(t, team, { tall: .5, wide: .13, long: .2 }) })
  }), .56),

  gremlin: sized(figure('gremlin', { carry: 'tool', gait: 'scuttle', ...SMALL, hunch: .22 }, t => {
    const { f } = t, s = w.fur(0x7d8794), pale = w.fur(0xc4b89e), wool = w.fur(0x59626e), wire = w.metal(0xa86c48), spark = w.lamp(0xe4c668), inner = w.skin(0xb08c7e)
    limbs(t, { arm: s, hand: wool, leg: s, foot: wool, r: .047, R: .064, big: 1.25, toes: true })
    t.on(HIPS, () => f.ball(s, [0, .01, 0], [.1, .095, .12], { round: 8 })).on(CHEST, () => { f.turned(s, [0, 0, 0], [[.08, -.08], [.11, .02], [.108, .11], [.08, .19], [.05, .24]], { round: 9, wide: 1.2 }); f.ball(pale, [.045, .04, 0], [.085, .1, .1], { round: 8 }) })
    // A round head that is mostly ears and eyes.
    t.on(HEAD, () => {
      shape(f, s, [[-.14, .165, .07, .08], [-.05, .17, .135, .15], [.05, .165, .13, .158], [.12, .15, .085, .115]], 10); f.ball(pale, [.09, .112, 0], [.082, .062, .098], { round: 8 }); f.ball(ink, [.168, .138, 0], [.018, .016, .026], { round: 5 })
      f.both(() => {
        f.ball(w.plain(0xe4dcc6), [.112, .195, .068], [.045, .055, .052], { round: 8 }); f.ball(ink, [.148, .195, .07], [.018, .03, .02], { round: 5 })
        f.at([-.01, .19, .12], [.35, 0, .12], () => { f.plate(s, [0, 0, 0], [[-.02, -.05], [.1, -.07], [.24, -.04], [.42, .1], [.3, .15], [.16, .14], [.02, .07]], .026, { turn: [PI / 2, 0, 0], edge: .5 }); f.middle(() => f.plate(inner, [.014, 0, 0], [[.03, -.025], [.12, -.04], [.23, -.012], [.35, .085], [.24, .115], [.1, .08]], .014, { turn: [PI / 2, 0, 0] })) })
      })
    }).on(JAW, () => f.ball(pale, [.07, .068, 0], [.08, .04, .085], { round: 7 }))
    // A coil on the back, and hair that has touched it.
    t.on(PACK, () => { f.block(w.leather(0x5a4634), [-.055, -.1, 0], [.09, .16, .17], { edge: .2 }); f.turned(wire, [-.08, -.03, 0], [[.03, 0], [.075, .02], [.03, .04], [.065, .062], [.026, .084], [.052, .106], [.02, .128], [.016, .17]], { round: 9 }); f.ball(spark, [-.08, .165, 0], [.042, .042, .042], { round: 7 }); f.mark('glow', [-.08, .165, 0]) }).on(CHEST, () => { band(f, team, [.01, .2, 0], .066, .09, { round: 9, thick: .042 }); band(f, straps, [0, .08, 0], .114, .06, { turn: [0, 0, .55], wide: 1.12 }) })
    some(t, [0, 1, 3], () => t.on(HEAD, () => { for (let k = 0; k < 5; k++) { const a = (k - 2) * .42; f.blade(wool, [-.02, .28, Math.sin(a) * .05], [-.05 - (k % 2) * .03, .28 + Math.cos(a) * .2, Math.sin(a) * .22], .05, .35) } }))
    some(t, [1], () => t.on(HEAD, () => { band(f, straps, [0, .255, 0], .148, .03, { turn: [0, .1, 0] }); f.both(() => { band(f, w.brass, [.128, .275, .055], .032, .03, { round: 8, turn: [0, -1.05, 0] }); f.ball(w.glass(0xa8b4a0), [.12, .275, .055], [.02, .034, .034], { round: 6 }) }) }))
    some(t, [2], () => t.on(HEAD, () => { f.turned(wire, [-.01, .215, 0], [[.168, 0], [.165, .05], [.09, .12], [.03, .13], [.02, .18], [0, .19]], { round: 10 }); f.ball(spark, [-.01, .42, 0], [.03, .03, .03], { round: 5 }) }))
    some(t, [4], () => t.on(HEAD, () => { f.block(w.dark, [.13, .225, 0], [.09, .17, .2], { edge: .22, turn: [0, .55, 0] }); f.block(ink, [.162, .25, 0], [.05, .045, .13], { edge: .1, turn: [0, .55, 0] }); band(f, straps, [0, .25, 0], .15, .03, { round: 9 }) }))
    // A spanner, a fork that hums, a hammer.
    t.on(PROP, () => { f.mark('base', [.12, 0, 0]).mark('tip', [.38, 0, 0]) }); some(t, [0, 3], () => t.on(PROP, () => { f.pipe(w.dark, [-.07, 0, 0], .018, .02, .34, 6); f.plate(w.dark, [.3, 0, 0], [[-.06, -.025], [-.01, -.06], [.07, -.065], [.08, -.03], [.03, -.02], [.03, .02], [.08, .03], [.07, .065], [-.01, .06], [-.06, .025]], .035) }))
    some(t, [1, 4], () => t.on(PROP, () => { f.pipe(w.oak, [-.07, 0, 0], .018, .018, .22, 6); for (const y of [-1, 1]) f.bent(wire, [[.14, 0, 0], [.18, .045 * y, 0], [.38, .045 * y, 0]], .014, { round: 5 }); f.ball(spark, [.39, 0, 0], [.03, .024, .03], { round: 5 }) })); some(t, [2], () => t.on(PROP, () => { f.pipe(w.oak, [-.08, 0, 0], .016, .016, .38, 6); f.block(w.dark, [.31, 0, 0], [.08, .17, .08], { edge: .15 }) }))
    grade(t, 1, () => t.pair(ARM, () => f.ball(wire, [0, .02, .012], [.095, .085, .095], { round: 8, from: .45, turn: [0, 0, .3] }))); grade(t, 2, () => t.on(PACK, () => f.both(() => { f.rod(w.dark, [-.07, .0, .07], .012, .01, .24, { round: 5, turn: [0, 0, .55] }); f.ball(spark, [-.07, .21, .2], [.03, .03, .03], { round: 5 }) })))
    grade(t, 3, () => { t.on(HEAD, () => f.both(() => f.hoop(gilt, [-.1, .25, .4], .045, .014, { round: 7, turn: [.3, 0, 1.2] }))); pennon(t, team, { tall: .55, wide: .14, long: .22, z: -.08, lean: -.12 }) })
  }), .55, 'load'),
}
